// Herramientas de las CNC (Fase 2, guía 5.7.2): una instancia de CadenaMarkov por CNC (ficha D.2) y la red de repuestos
// (dimensionamiento, guía 5.7.4). Sin motor gráfico ni DOM: se prueba con Node.
//
// Reglas (docs/modelo/markov.md y docs/decisiones_por_confirmar.md, F2-4 y F2-A1 a F2-A7):
//   - 1 paso de la cadena = 1 ciclo de fresado de 10 s. El paso se SORTEA al iniciar el fresado (orden fijo: el de los
//     eventos, así la semilla reproduce la partida) y se APLICA al terminar el ciclo (f) o al romperse (x).
//   - Si el paso cae en Ruptura, la Celda dispara falla_husillo (uc) por δ durante ese fresado.
//   - Cambio preventivo (controlable, solo en Alerta_Vibracion y con la CNC sin fresar): el siguiente paso de esa cadena es
//     Nueva sin sortear y no se pierde la pieza. Consume una ficha de Repuestos.
//   - Tras una Ruptura la reparación (r) cambia la herramienta: consume una ficha de Repuestos (o, sin repuesto, es de emergencia).

import { CadenaMarkov } from './markov.js';
import { RedPetri } from './redPetri.js';
import { crearAleatorio } from './aleatorio.js';
import { SEMILLA_MARKOV } from '../config.js';

const TRANSICION_CAMBIO = { CNC1: 'tr_cambio1', CNC2: 'tr_cambio2' };

export class Herramientas {
  /**
   * @param {object} opciones
   * @param {object} opciones.json Cadena (src/sed/modelos/markov/herramienta_cnc.json).
   * @param {object} [opciones.redRepuestos] Red de repuestos (src/sed/modelos/red_repuestos.json).
   * @param {string[]} [opciones.cncs] Ids de las CNC.
   * @param {number} [opciones.semilla] Semilla del generador de las cadenas (SEMILLA_MARKOV).
   * @param {number} [opciones.rngEstado] Estado del generador para continuar una partida (turno siguiente).
   * @param {Object<string,string>} [opciones.estados] Estado inicial de cada herramienta (por defecto se muestrea pi^(0)).
   * @param {number} [opciones.repuestos] Fichas iniciales de Repuestos (por defecto las del JSON). Infinity = sin límite.
   * @param {object} [opciones.acumulados] Conteos n_ij, visitas y pasos de los turnos anteriores (Datos de la partida y logro L9).
   */
  constructor({ json, redRepuestos = null, cncs = ['CNC1', 'CNC2'], semilla = SEMILLA_MARKOV, rngEstado = null, estados = {}, repuestos = null, acumulados = null }) {
    this.json = json;
    this.cncs = [...cncs];
    this.rng = crearAleatorio(semilla);
    if (rngEstado !== null && rngEstado !== undefined) this.rng.restaurarEstado(rngEstado);
    this.cadenas = {};
    for (const cnc of this.cncs) this.cadenas[cnc] = new CadenaMarkov(json, this.rng, { estadoInicial: estados[cnc] });
    if (acumulados) {
      for (const cnc of this.cncs) {
        const a = acumulados[cnc];
        if (!a) continue;
        const c = this.cadenas[cnc];
        c.conteos = a.conteos.map((f) => [...f]);
        c.visitas = [...a.visitas];
        c._k = a.k;
        c.forzados = a.forzados ?? 0;
      }
    }
    this.peligroso = json.peligroso ?? 'Ruptura';
    this.pendiente = Object.fromEntries(this.cncs.map((c) => [c, null])); // paso sorteado del fresado en curso
    this.cambio = Object.fromEntries(this.cncs.map((c) => [c, false])); // cambio preventivo programado
    this.linea = Object.fromEntries(this.cncs.map((c) => [c, [{ t: 0, estado: this.cadenas[c].estado }]])); // estado en el tiempo
    this.ilimitados = repuestos === Infinity;
    this.red = redRepuestos ? new RedPetri(redRepuestos) : null;
    if (this.red && repuestos !== null && !this.ilimitados) this.red.reiniciar([repuestos]);
    this.contadores = { rupturas: 0, preventivos: 0, emergencias: 0, comprados: 0, pasos: 0 };
  }

  // ---- Consultas ----

  estado(cnc) {
    return this.cadenas[cnc].estado;
  }

  /** Estado que tenía la herramienta de una CNC en el instante t (s de simulación del turno). */
  estadoEn(cnc, t) {
    const l = this.linea[cnc];
    let e = l[0].estado;
    for (const x of l) {
      if (x.t <= t) e = x.estado;
      else break;
    }
    return e;
  }

  /** Probabilidad de entrar en el estado peligroso en los próximos n pasos, desde el estado actual de esa CNC. */
  riesgo(cnc, n) {
    return this.cadenas[cnc].probLlegarEn(n, this.peligroso);
  }

  /** Fichas en el lugar Repuestos (Infinity en el modo rápido). */
  get repuestos() {
    if (this.ilimitados) return Infinity;
    return this.red ? this.red.fichas('Repuestos') : Infinity;
  }

  /** Pasos dados por todas las herramientas. */
  get pasos() {
    return this.cncs.reduce((s, c) => s + this.cadenas[c].k, 0);
  }

  /** Visitas a cada estado sumando las dos CNC y su frecuencia. */
  frecuencias() {
    const n = this.json.estados.length;
    const v = new Array(n).fill(0);
    for (const c of this.cncs) this.cadenas[c].visitas.forEach((x, j) => { v[j] += x; });
    const total = v.reduce((a, b) => a + b, 0);
    return { visitas: v, frecuencias: v.map((x) => (total ? x / total : 0)), total };
  }

  /**
   * Las dos cadenas juntas (misma P): suma los conteos n_ij y las visitas para estimar P y hacer la prueba chi-cuadrado con más
   * datos (guía 5.7.4). No usa el generador.
   */
  cadenaConjunta() {
    const c = new CadenaMarkov(this.json, () => 0, { estadoInicial: this.json.estados[0] });
    const n = this.json.estados.length;
    c.conteos = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => this.cncs.reduce((s, x) => s + this.cadenas[x].conteos[i][j], 0)));
    c.visitas = Array.from({ length: n }, (_, j) => this.cncs.reduce((s, x) => s + this.cadenas[x].visitas[j], 0));
    c._k = this.pasos;
    return c;
  }

  /**
   * Dimensionamiento (guía 5.7.4, calculadora del GDD 19.8): herramientas rotas esperadas y repuestos recomendados por turno.
   * @param {number} fresadosPorTurno Fresados que se esperan en un turno (por defecto el máximo: 2 CNC × 18 ciclos de 10 s).
   */
  dimensionamiento(fresadosPorTurno = this.cncs.length * 18) {
    const pi = this.cadenas[this.cncs[0]].estacionaria();
    const iR = this.json.estados.indexOf(this.peligroso);
    const iA = this.json.estados.indexOf('Alerta_Vibracion');
    const rotasPorPaso = this.cncs.length * pi[iR];
    const rupturasPorTurno = fresadosPorTurno * pi[iR];
    return {
      piRuptura: pi[iR],
      piAlerta: iA >= 0 ? pi[iA] : 0,
      cncs: this.cncs.length,
      rotasPorPaso, // ocupación esperada: herramientas rotas en promedio en cada paso
      fresadosPorTurno,
      rupturasPorTurno,
      recomendados: Math.ceil(rupturasPorTurno),
    };
  }

  // ---- Fresado ----

  /**
   * Al iniciar un fresado: sortea el paso (o reutiliza el ya sorteado si se está reprogramando tras un reintento).
   * Un cambio preventivo programado se cumple aquí: el paso es Nueva sin sortear.
   * @returns {{hacia:string, forzado:boolean, dt?:number}} dt lo fija la Celda para la falla.
   */
  alIniciarFresado(cnc) {
    if (this.pendiente[cnc]) return this.pendiente[cnc];
    const cad = this.cadenas[cnc];
    let p;
    if (this.cambio[cnc]) {
      this.cambio[cnc] = false;
      p = { hacia: 'Nueva', forzado: true };
    } else {
      const s = cad.sortear();
      p = { hacia: cad.estados[s.hacia], forzado: false };
    }
    this.pendiente[cnc] = p;
    return p;
  }

  /** Al terminar el ciclo (f o x): aplica el paso sorteado. @returns {object} El paso de CadenaMarkov. */
  aplicar(cnc, t) {
    const p = this.pendiente[cnc];
    if (!p) return null;
    this.pendiente[cnc] = null;
    const r = this.cadenas[cnc].aplicar({ hacia: p.hacia, forzado: p.forzado });
    this.contadores.pasos++;
    if (r.hacia === this.peligroso) this.contadores.rupturas++;
    this._anotar(cnc, t);
    return r;
  }

  /** Solo desarrollo (tecla F3): la herramienta se rompe ya (paso impuesto). */
  forzarRuptura(cnc, t) {
    this.pendiente[cnc] = null;
    const r = this.cadenas[cnc].forzar(this.peligroso);
    this.contadores.rupturas++;
    this._anotar(cnc, t);
    return r;
  }

  _anotar(cnc, t) {
    const l = this.linea[cnc];
    l.push({ t, estado: this.cadenas[cnc].estado });
    if (l.length > 400) l.splice(1, l.length - 400);
  }

  // ---- Cambio preventivo y repuestos ----

  /**
   * ¿Se puede hacer el cambio preventivo ahora? null = sí; si no, el motivo:
   * 'estado' (no está en Alerta_Vibracion), 'programado' (ya hay uno), 'sin_repuesto'.
   */
  motivoSinCambio(cnc) {
    if (this.cambio[cnc]) return 'programado';
    if (this.estado(cnc) !== 'Alerta_Vibracion') return 'estado';
    if (this.repuestos < 1) return 'sin_repuesto';
    return null;
  }

  /** Programa el cambio preventivo (la Celda ya comprobó que la CNC no fresa) y consume un repuesto. */
  programarCambio(cnc) {
    this.cambio[cnc] = true;
    this.contadores.preventivos++;
    this._consumir(cnc);
  }

  /** Cambio de herramienta al reparar tras una Ruptura. @returns {boolean} true si había repuesto. */
  cambioTrasRuptura(cnc) {
    if (this.repuestos >= 1) {
      this._consumir(cnc);
      return true;
    }
    this.contadores.emergencias++;
    return false;
  }

  _consumir(cnc) {
    if (this.ilimitados || !this.red) return;
    this.red.disparar(TRANSICION_CAMBIO[cnc]);
  }

  /** Compra un repuesto (transición tr_comprar). @returns {boolean} false si el almacén está lleno. */
  comprar() {
    if (this.ilimitados || !this.red || !this.red.habilitada('tr_comprar')) return false;
    this.red.disparar('tr_comprar');
    this.contadores.comprados++;
    return true;
  }

  // ---- Reintento y partida ----

  capturar() {
    return {
      rng: this.rng.obtenerEstado(),
      cadenas: Object.fromEntries(this.cncs.map((c) => [c, this.cadenas[c].capturar()])),
      pendiente: { ...this.pendiente },
      cambio: { ...this.cambio },
      linea: Object.fromEntries(this.cncs.map((c) => [c, this.linea[c].map((x) => ({ ...x }))])),
      M: this.red ? this.red.marcado() : null,
      contadores: { ...this.contadores },
    };
  }

  restaurar(f) {
    this.rng.restaurarEstado(f.rng);
    for (const c of this.cncs) this.cadenas[c].restaurar(f.cadenas[c]);
    this.pendiente = { ...f.pendiente };
    this.cambio = { ...f.cambio };
    this.linea = Object.fromEntries(this.cncs.map((c) => [c, f.linea[c].map((x) => ({ ...x }))]));
    if (this.red && f.M) this.red.M = [...f.M];
    this.contadores = { ...f.contadores };
  }

  /** Lo que pasa al turno siguiente: el estado de cada herramienta y el generador. */
  continuacion() {
    const acumulados = Object.fromEntries(this.cncs.map((c) => {
      const x = this.cadenas[c];
      return [c, { conteos: x.conteos.map((f) => [...f]), visitas: [...x.visitas], k: x.k, forzados: x.forzados }];
    }));
    return { estados: Object.fromEntries(this.cncs.map((c) => [c, this.estado(c)])), rngEstado: this.rng.obtenerEstado(), acumulados };
  }

  /** Resumen para Resultados y el informe. */
  resumen() {
    const f = this.frecuencias();
    return {
      ...this.contadores,
      repuestos: this.repuestos,
      estados: Object.fromEntries(this.cncs.map((c) => [c, this.estado(c)])),
      visitas: f.visitas,
      frecuencias: f.frecuencias,
      pasosTotales: f.total,
    };
  }
}
