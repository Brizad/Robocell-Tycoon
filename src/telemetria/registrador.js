// Registrador del Event Log (Fase 2, guía del Laboratorio 2, sección 5.7.5; reglas en docs/log.md). Sin motor gráfico ni DOM:
// se prueba con Node. Escucha SOLO los eventos del núcleo (Celda.alCambiar: δ de los autómatas, disparos de la red y pasos de
// las cadenas), nunca las escenas: lo que el log registra es lo que el modelo hizo.
//
// Esquema fijo de cada fila: Case_ID, Activity, Timestamp_Inicio, Timestamp_Fin, Resource_ID, Markov_State, Lifecycle.
// Marcas ISO 8601 = FECHA_BASE_LOG + tiempo de simulación acumulado en la partida; nunca la hora real del computador.
//
// Decisiones del equipo (docs/decisiones_por_confirmar.md, F2-1 a F2-3):
//   - El caso es la PIEZA (PZA-0001). Cada entrega de metal descargada (z) deja un chasis en una cola FIFO; al cargar una CNC
//     la pieza toma el chasis más antiguo (Recibir_chasis y Transportar_AGV con los tiempos reales de esa entrega). Sin chasis,
//     la traza empieza en Cargar_CNC (desvío válido).
//   - Inspeccionar (3 s) y Despachar (2 s): pasos automáticos tras Descargar_CNC con un solo inspector (si está ocupado, espera).
//   - Ruptura durante el fresado: la pieza queda en retrabajo en esa CNC y la próxima carga la toma primero (Fresar repetido).
//     Segunda ruptura de la misma pieza: Desechar_pieza (de x a r).

import { FECHA_BASE_LOG, TIEMPOS_LOG } from '../config.js';

/** Columnas del log, en orden (CSV y tabla del informe). */
export const COLUMNAS = ['Case_ID', 'Activity', 'Timestamp_Inicio', 'Timestamp_Fin', 'Resource_ID', 'Markov_State', 'Lifecycle'];

/** Actividades en el orden del modelo normativo (ficha D.2) y la final alternativa. */
export const ACTIVIDADES = ['Recibir_chasis', 'Transportar_AGV', 'Cargar_CNC', 'Fresar', 'Descargar_CNC', 'Inspeccionar', 'Despachar'];
export const DESECHAR = 'Desechar_pieza';

const RECURSO = { CNC1: 'CNC_1', CNC2: 'CNC_2', AGV1: 'AGV_1', AGV2: 'AGV_2', BRAZO: 'Brazo' };
const SIN_CADENA = 'Sin_cadena';

/** Hasta dónde llegó el reloj del turno que termina (si la Celda reinició el reloj, lo último que vio el registrador). */
const celdaAnteriorAhora = (celda) => celda?.reloj?.ahora ?? 0;

export class Registrador {
  /**
   * @param {{fechaBase?:string, semilla?:number|null, tiempos?:{inspeccionar:number, despachar:number}}} [opciones]
   */
  constructor({ fechaBase = FECHA_BASE_LOG, semilla = null, tiempos = TIEMPOS_LOG } = {}) {
    this.fechaBase = fechaBase;
    this._base = Date.parse(fechaBase);
    if (!Number.isFinite(this._base)) throw new Error(`Fecha base inválida: ${fechaBase}`);
    this.semilla = semilla;
    this.tiempos = tiempos;
    this._eventos = []; // {caso, actividad, ini, fin, recurso, markov, seq} con tiempos absolutos en s
    this._casos = []; // {id, turno, cnc, chasis, resultado, rupturas, abierto, ...}
    this._seq = 0;
    this.desfase = 0; // s de simulación acumulados antes del turno (y del reintento) actual
    this._tUltimo = 0; // mayor t (del turno) visto en el turno actual
    this._inspectorLibre = 0; // instante absoluto en que el inspector queda libre
    this._maxFin = 0; // mayor Timestamp_Fin registrado (absoluto)
    this._celda = null;
    this._baja = null;
    this.turno = 0;
    this._estadoTurno();
  }

  // ---- Tiempo ----

  /** Tiempo absoluto (s desde FECHA_BASE_LOG) de un t del turno actual. */
  abs(t) {
    return this.desfase + t;
  }

  /** Marca ISO 8601 (con milisegundos) de un tiempo absoluto en s. */
  marca(tAbs) {
    return new Date(this._base + Math.round(tAbs * 1000)).toISOString();
  }

  // ---- Conexión con el núcleo ----

  /**
   * Se conecta a la Celda de un turno. La misma instancia sigue toda la partida: al cambiar de turno el tiempo sigue creciendo.
   * @param {import('../sed/celda.js').Celda} celda
   * @param {{turno?:number}} [opciones] turno: número de turno (franja) que se guarda como atributo de los casos.
   * @returns {() => void} Función para desconectarse.
   */
  vigilar(celda, { turno = 1 } = {}) {
    if (this._celda) {
      // Turno nuevo (o el mismo turno otra vez): lo que quedó abierto se cierra y el reloj del log sigue adelante.
      this.cerrarAbiertos('incompleta');
      this.desfase = Math.max(this.desfase + Math.max(this._tUltimo, celdaAnteriorAhora(this._celda)), this._maxFin);
      this._baja?.();
    }
    this._celda = celda;
    this.turno = turno;
    this._tUltimo = celda.reloj.ahora;
    this._estadoTurno();
    this._baja = celda.alCambiar((e) => this._alEvento(e));
    return () => this.desconectar();
  }

  desconectar() {
    this._baja?.();
    this._baja = null;
  }

  /** Estado por turno: cola de chasis, viajes de los AGV, piezas en cada CNC y retrabajos. */
  _estadoTurno() {
    this._chasis = []; // FIFO de chasis: {agv, recibir, inicio, fin}
    this._viaje = { AGV1: null, AGV2: null }; // inicio (absoluto) del viaje en curso de cada AGV
    this._ir = null; // inicio (absoluto) del último tr_ir del brazo
    this._enCNC = { CNC1: null, CNC2: null }; // caso cargado en cada CNC
    this._retrabajo = { CNC1: null, CNC2: null }; // caso que espera volver a fresarse en esa CNC
    this._desechar = {}; // caso con su segunda ruptura en cada CNC: se desecha al repararla (r)
  }

  /**
   * Tras reintentar, las piezas que siguen dentro de una CNC reciben un caso nuevo (sin chasis ni Cargar_CNC: su traza empieza
   * en Fresar o en Descargar_CNC, un desvío que se ve en la conformidad). Decisión F2-A14.
   */
  _retomar(t) {
    for (const cnc of ['CNC1', 'CNC2']) {
      const q = this._celda.estado(cnc);
      if (q !== 'Cargado' && q !== 'Fresando' && q !== 'Terminado') continue;
      const caso = this._nuevoCaso(cnc);
      if (q === 'Fresando') caso.fresarInicio = this.abs(t);
      this._enCNC[cnc] = caso;
    }
  }

  _markov(cnc, tTurno = null) {
    const h = this._celda?.herramientas;
    if (!h || !cnc) return SIN_CADENA;
    return tTurno === null ? h.estado(cnc) : h.estadoEn(cnc, tTurno);
  }

  _registrar(caso, actividad, ini, fin, recurso, markov) {
    if (fin < ini) throw new Error(`${caso.id} ${actividad}: Timestamp_Fin antes que Timestamp_Inicio`);
    this._eventos.push({ caso: caso.id, actividad, ini, fin, recurso, markov, seq: this._seq++ });
    this._maxFin = Math.max(this._maxFin, fin);
    caso.ultimo = fin;
  }

  _nuevoCaso(cnc) {
    const caso = {
      id: `PZA-${String(this._casos.length + 1).padStart(4, '0')}`,
      turno: this.turno, semilla: this.semilla, cnc, chasis: false, resultado: null, rupturas: 0, abierto: true,
      fresarInicio: null, desechoInicio: null, ultimo: 0,
    };
    this._casos.push(caso);
    return caso;
  }

  _cerrar(caso, resultado) {
    caso.abierto = false;
    caso.resultado = resultado;
    caso.orden = this._cierres = (this._cierres ?? 0) + 1;
  }

  /** Atiende un evento del núcleo. */
  _alEvento(e) {
    const t = e.t ?? this._celda.reloj.ahora;
    if (e.tipo === 'restaurado') {
      // Reintento desde el último marcado verde: el reloj del turno volvió atrás; el del log sigue adelante.
      this.cerrarAbiertos('incompleta');
      // El desfase nuevo deja el instante t del turno después de todo lo ya registrado (incluidas inspecciones en curso).
      this.desfase = Math.max(this.desfase + this._tUltimo, this._maxFin) - t;
      this._tUltimo = t;
      this._estadoTurno();
      this._retomar(t);
      return;
    }
    this._tUltimo = Math.max(this._tUltimo, t);
    if (e.tipo === 'finTurno' || e.tipo === 'deadlock') {
      this.cerrarAbiertos('incompleta');
      return;
    }
    if (e.tipo === 'pedidoAtendido') {
      const v = this._viaje[e.agv];
      const fin = this.abs(t);
      const inicio = v ?? fin;
      const llegada = e.pedido ? this.abs(e.pedido.t) : inicio;
      this._chasis.push({ agv: e.agv, recibir: Math.min(llegada, inicio), inicio, fin });
      this._viaje[e.agv] = null;
      return;
    }
    if (e.tipo !== 'automata') return;
    const ahora = this.abs(t);
    const m = e.maquina;
    if (m === 'AGV1' || m === 'AGV2') {
      if (e.evento === 'reservar') this._viaje[m] = ahora;
      // fin_descarga se emite antes de atender la entrega: si no hay ninguna pendiente (el AGV salió sin pedido), no llegará
      // pedidoAtendido y el chasis se registra aquí, con Recibir_chasis al salir el AGV.
      if (e.evento === 'fin_descarga' && this._celda.pedidos.length === 0) {
        const inicio = this._viaje[m] ?? ahora;
        this._chasis.push({ agv: m, recibir: inicio, inicio, fin: ahora });
        this._viaje[m] = null;
      }
      return;
    }
    if (m === 'BRAZO') {
      if (e.evento === 'mover' && e.de === 'Reposo') this._ir = ahora; // tr_ir: empieza a ir a una CNC
      return;
    }
    // CNC
    const cnc = m;
    const recurso = RECURSO[cnc];
    switch (e.evento) {
      case 'cargar': {
        let caso = this._retrabajo[cnc];
        if (caso) {
          this._retrabajo[cnc] = null;
        } else {
          caso = this._nuevoCaso(cnc);
          const ch = this._chasis.shift();
          if (ch) {
            caso.chasis = true;
            const rel = (x) => x - this.desfase;
            this._registrar(caso, 'Recibir_chasis', ch.recibir, ch.recibir, RECURSO[ch.agv], this._markov(cnc, rel(ch.recibir)));
            this._registrar(caso, 'Transportar_AGV', ch.inicio, ch.fin, RECURSO[ch.agv], this._markov(cnc, rel(ch.fin)));
          }
        }
        this._registrar(caso, 'Cargar_CNC', Math.min(this._ir ?? ahora, ahora), ahora, RECURSO.BRAZO, this._markov(cnc));
        this._enCNC[cnc] = caso;
        break;
      }
      case 'iniciar_fresado': {
        const caso = this._enCNC[cnc];
        if (caso) caso.fresarInicio = ahora;
        break;
      }
      case 'fin_fresado': {
        const caso = this._enCNC[cnc];
        if (caso) this._registrar(caso, 'Fresar', caso.fresarInicio ?? ahora, ahora, recurso, this._markov(cnc));
        break;
      }
      case 'falla_husillo': {
        const caso = this._enCNC[cnc];
        if (!caso) break;
        this._registrar(caso, 'Fresar', caso.fresarInicio ?? ahora, ahora, recurso, this._markov(cnc));
        caso.rupturas++;
        this._enCNC[cnc] = null;
        if (caso.rupturas >= 2) caso.desechoInicio = ahora; // se desecha al reparar la CNC (r)
        else this._retrabajo[cnc] = caso; // vuelve a fresarse en la próxima carga de esta CNC
        if (caso.rupturas >= 2) this._desechar[cnc] = caso;
        break;
      }
      case 'reset': {
        const caso = this._desechar[cnc];
        if (caso) {
          this._registrar(caso, DESECHAR, caso.desechoInicio, ahora, recurso, this._markov(cnc));
          this._cerrar(caso, 'desechada');
          delete this._desechar[cnc];
        }
        break;
      }
      case 'descargar': {
        const caso = this._enCNC[cnc];
        if (!caso) break;
        this._enCNC[cnc] = null;
        this._registrar(caso, 'Descargar_CNC', Math.min(this._ir ?? ahora, ahora), ahora, RECURSO.BRAZO, this._markov(cnc));
        // Inspección y despacho (un solo inspector): pasos automáticos de la telemetría.
        const ini = Math.max(ahora, this._inspectorLibre);
        const finI = ini + this.tiempos.inspeccionar;
        const finD = finI + this.tiempos.despachar;
        this._inspectorLibre = finD;
        const estado = this._markov(cnc);
        this._registrar(caso, 'Inspeccionar', ini, finI, 'Inspector', estado);
        this._registrar(caso, 'Despachar', finI, finD, 'Inspector', estado);
        caso.inspeccion = { ini, finI, finD };
        this._cerrar(caso, 'terminada');
        break;
      }
      default:
        break;
    }
  }

  /** Cierra los casos abiertos como «incompleta» (fin del turno, interbloqueo o reintento) y vacía la cola de chasis. */
  cerrarAbiertos(motivo = 'incompleta') {
    for (const c of this._casos) if (c.abierto) this._cerrar(c, motivo);
    this._estadoTurno();
  }

  // ---- Consultas ----

  /** Eventos internos ordenados por inicio (y orden de llegada): {caso, actividad, ini, fin, recurso, markov}. */
  eventosCrudos({ soloCerrados = false, maxCasos = Infinity } = {}) {
    // soloCerrados: solo casos terminados o desechados; maxCasos: los primeros que se cerraron (el modo rápido pide exactamente N).
    const cerrados = this._casos.filter((c) => c.resultado === 'terminada' || c.resultado === 'desechada').sort((a, b) => a.orden - b.orden);
    const validos = soloCerrados ? new Set(cerrados.slice(0, maxCasos).map((c) => c.id)) : null;
    return this._eventos
      .filter((e) => !validos || validos.has(e.caso))
      .slice()
      .sort((a, b) => a.ini - b.ini || a.fin - b.fin || a.seq - b.seq);
  }

  /** Filas del log con las 7 columnas: [{Case_ID, Activity, Timestamp_Inicio, Timestamp_Fin, Resource_ID, Markov_State, Lifecycle}]. */
  filas(opciones = {}) {
    return this.eventosCrudos(opciones).map((e) => ({
      Case_ID: e.caso,
      Activity: e.actividad,
      Timestamp_Inicio: this.marca(e.ini),
      Timestamp_Fin: this.marca(e.fin),
      Resource_ID: e.recurso,
      Markov_State: e.markov,
      Lifecycle: 'complete',
    }));
  }

  /** Todas las filas del log (incluidos los casos incompletos). */
  get eventos() {
    return this.filas();
  }

  /** Casos con sus atributos: [{id, turno, semilla, cnc, chasis, resultado}] (resultado null mientras está abierto). */
  get casos() {
    return this._casos.map((c) => ({ id: c.id, turno: c.turno, semilla: c.semilla, cnc: c.cnc, chasis: c.chasis, resultado: c.abierto ? null : c.resultado, rupturas: c.rupturas }));
  }

  /** Casos cerrados: terminados (despachados) o desechados. */
  get cerrados() {
    return this._casos.filter((c) => c.resultado === 'terminada' || c.resultado === 'desechada').length;
  }

  /** Cuenta para el HUD: {abiertos, cerrados, eventos}. */
  get resumen() {
    return { abiertos: this._casos.filter((c) => c.abierto).length, cerrados: this.cerrados, eventos: this._eventos.length };
  }

  /** Últimos n eventos registrados (lista de la tecla L), ordenados por inicio. */
  ultimos(n = 10) {
    return this._eventos.slice(-n).sort((a, b) => a.ini - b.ini || a.seq - b.seq).map((e) => ({ ...e, inicio: this.marca(e.ini), finMarca: this.marca(e.fin) }));
  }

  /** Tiempo de ciclo de cada caso terminado (s): desde su primer evento hasta Despachar. */
  tiemposDeCiclo() {
    const primero = new Map();
    const ultimo = new Map();
    for (const e of this._eventos) {
      primero.set(e.caso, Math.min(primero.get(e.caso) ?? Infinity, e.ini));
      ultimo.set(e.caso, Math.max(ultimo.get(e.caso) ?? -Infinity, e.fin));
    }
    return this._casos.filter((c) => c.resultado === 'terminada').map((c) => ({ id: c.id, ciclo: ultimo.get(c.id) - primero.get(c.id) }));
  }

  /**
   * Espera acumulada (s) por lugar de la planta, para el mapa de calor (guía 5.8, tecla H). Entre el fin de una actividad y el
   * inicio de la siguiente el caso espera en el lugar de la siguiente: MESA (antes de Cargar_CNC), la CNC (antes de Fresar o de
   * Descargar_CNC) e INSPECCION (cola del inspector). Lo que Transportar_AGV dura de más sobre el viaje y la descarga nominales
   * (4 s + 5 s) es la espera del AGV en su estación (S1 o S2).
   */
  esperasPorLugar({ viajeNominal = 9 } = {}) {
    const esperas = { MESA: 0, CNC1: 0, CNC2: 0, S1: 0, S2: 0, INSPECCION: 0 };
    const porCaso = new Map();
    for (const e of this._eventos) {
      if (!porCaso.has(e.caso)) porCaso.set(e.caso, []);
      porCaso.get(e.caso).push(e);
    }
    const cncDe = new Map(this._casos.map((c) => [c.id, c.cnc]));
    for (const [id, lista] of porCaso) {
      lista.sort((a, b) => a.ini - b.ini || a.seq - b.seq);
      lista.forEach((e, i) => {
        if (e.actividad === 'Transportar_AGV') esperas[e.recurso === 'AGV_1' ? 'S1' : 'S2'] += Math.max(0, e.fin - e.ini - viajeNominal);
        if (i === 0) return;
        const espera = Math.max(0, e.ini - lista[i - 1].fin);
        if (e.actividad === 'Cargar_CNC') esperas.MESA += espera;
        else if (e.actividad === 'Fresar' || e.actividad === 'Descargar_CNC') esperas[cncDe.get(id)] += espera;
        else if (e.actividad === 'Inspeccionar') esperas.INSPECCION += espera;
      });
    }
    return esperas;
  }

  /** Frecuencia de cada actividad en el log. */
  frecuenciasActividad() {
    const f = {};
    for (const e of this._eventos) f[e.actividad] = (f[e.actividad] ?? 0) + 1;
    return f;
  }
}
