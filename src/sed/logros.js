// Los 6 logros del GDD (sección 12) y los 4 de la Fase 2 (GDD 19.10, L7 a L10). Cada uno tiene una condición verificable que se
// comprueba con los eventos de la Celda (L10, con la exportación del log).
// Sin motor gráfico ni DOM. El estado que dura toda la partida (logros ganados y racha de reparaciones) vive en `persistente`.

export const LOGROS = [
  {
    id: 'primera_pieza', nombre: 'Primera pieza', descripcion: 'Descarga tu primera pieza (evento d de una CNC).',
    significa: 'Completaste el ciclo de una CNC: meter el bloque, fresar y sacar la pieza terminada.',
    comoSeGana: 'Saca una pieza terminada de cualquier CNC (botón «Sacar pieza», tecla D).',
  },
  {
    id: 'mecanico_fino', nombre: 'Mecánico fino', descripcion: '3 reparaciones válidas seguidas, sin ninguna palabra inválida entre ellas.',
    significa: 'Sabes reparar una CNC en Falla escribiendo una palabra del lenguaje de reparación.',
    comoSeGana: 'Repara 3 fallas seguidas con palabras válidas (por ejemplo H C T C R) sin equivocarte entre una y otra.',
  },
  {
    id: 'manos_seguras', nombre: 'Manos seguras', descripcion: 'Termina un turno ganado con 0 intentos bloqueados por el supervisor.',
    significa: 'Jugaste un turno entero sin pedirle al supervisor nada prohibido.',
    comoSeGana: 'Gana un turno sin pulsar ni una vez un botón rojo.',
  },
  {
    id: 'ojo_de_radar', nombre: 'Ojo de radar', descripcion: '3 cambios del radar de amarillo a verde dentro de un mismo turno.',
    significa: 'Viste el peligro de interbloqueo a tiempo y lo evitaste.',
    comoSeGana: 'En un mismo turno, haz que el radar pase de amarillo a verde 3 veces (sin llegar a rojo).',
  },
  {
    id: 'sin_red_de_seguridad', nombre: 'Sin red de seguridad', descripcion: 'Gana el turno 3 sin comprar el Controlador de celda y sin deadlock.',
    significa: 'Terminaste la partida evitando el interbloqueo solo con tu cabeza.',
    comoSeGana: 'Gana el turno 3 sin comprar el Controlador de celda y sin que la celda se trabe.',
  },
  {
    id: 'doble_husillo', nombre: 'Doble husillo', descripcion: 'Las 2 CNC en Fresando a la vez, 30 s acumulados en un turno.',
    significa: 'Mantuviste las dos máquinas trabajando en paralelo.',
    comoSeGana: 'Ten las 2 CNC fresando al mismo tiempo durante 30 s en total (en un mismo turno).',
  },
];

/** Logros de la Fase 2 (GDD 19.10). La lista de la Fase 1 no cambia (la fija test/turnos.test.js). */
export const LOGROS_FASE2 = [
  {
    id: 'mantenimiento_a_tiempo', nombre: 'Mantenimiento a tiempo', descripcion: '3 cambios preventivos en Alerta_Vibracion en un mismo turno.',
    significa: 'Leíste la cadena de Markov y cambiaste la herramienta antes de que se rompiera.',
    comoSeGana: 'En un mismo turno, cambia 3 veces una herramienta en Alerta de vibración (tecla V o el botón de la herramienta).',
  },
  {
    id: 'cero_rupturas', nombre: 'Cero rupturas', descripcion: 'Gana un turno sin que ninguna herramienta entre en Ruptura.',
    significa: 'Ninguna herramienta llegó al estado peligroso en todo el turno.',
    comoSeGana: 'Cumple la meta de un turno sin ninguna Ruptura: vigila el aviso amarillo y cambia a tiempo.',
  },
  {
    id: 'fiel_a_p', nombre: 'Fiel a P', descripcion: 'Con 100 pasos o más en la partida, la prueba chi-cuadrado no rechaza P (α = 0,05).',
    significa: 'Lo que pasó en tu partida es compatible con la matriz P de la ficha D.2.',
    comoSeGana: 'Juega hasta sumar 100 pasos de herramienta (las 2 CNC) con «Datos de la partida» sin rechazar P.',
  },
  {
    id: 'analista', nombre: 'Analista', descripcion: 'Exporta un Event Log con 200 casos cerrados o más.',
    significa: 'Tienes un log suficiente para descubrir el proceso con minería de procesos.',
    comoSeGana: 'Exporta el log (E) con 200 casos cerrados o más, o usa «Generar log» en el título.',
  },
];

/** Los 10 logros (Fase 1 y Fase 2), en el orden en que se muestran. */
export const LOGROS_TODOS = [...LOGROS, ...LOGROS_FASE2];

/** Casos cerrados que pide el logro Analista y pasos que pide Fiel a P. */
export const CASOS_ANALISTA = 200;
export const PASOS_FIEL_A_P = 100;
export const PREVENTIVOS_A_TIEMPO = 3;

const SEGUNDOS_DOBLE_HUSILLO = 30;

/** Estado que se conserva entre turnos. */
export function logrosPersistentes() {
  return { ganados: new Set(), racha: 0 };
}

export class Logros {
  /**
   * @param {object} persistente Resultado de logrosPersistentes() (se comparte entre turnos).
   * @param {number} indiceTurno 0, 1 o 2.
   * @param {(logro:object)=>void} alGanar Se llama una vez por cada logro nuevo.
   */
  constructor(persistente, indiceTurno, alGanar) {
    this.p = persistente;
    this.indiceTurno = indiceTurno;
    this.alGanar = alGanar;
    // Estado del turno actual.
    this.radarVerdes = 0;
    this.controladorComprado = false;
    this.deadlocks = 0;
    this.dobleAcumulado = 0; // s con las 2 CNC fresando
    this.preventivos = 0; // Fase 2: cambios preventivos en Alerta_Vibracion en este turno
    this.rupturas = 0; // Fase 2: entradas en Ruptura en este turno
    this._dobleDesde = null;
    this._baja = null;
  }

  /** Empieza a vigilar la Celda. */
  vigilar(celda) {
    this.celda = celda;
    this._baja = celda.alCambiar((e) => this._evento(e));
  }

  detener() {
    this._baja?.();
    this._baja = null;
  }

  _ganar(id) {
    if (this.p.ganados.has(id)) return;
    this.p.ganados.add(id);
    this.alGanar(LOGROS_TODOS.find((l) => l.id === id));
  }

  _evento(e) {
    const c = this.celda;
    switch (e.tipo) {
      case 'automata':
        if (e.maquina.startsWith('CNC') && e.evento === 'descargar') this._ganar('primera_pieza');
        this._actualizarDoble(e.t);
        break;
      case 'reparacion':
        if (e.valida) {
          this.p.racha++;
          if (this.p.racha >= 3) this._ganar('mecanico_fino');
        } else this.p.racha = 0;
        break;
      case 'radar':
        if (e.anterior === 'amarillo' && e.nivel === 'verde') {
          this.radarVerdes++;
          if (this.radarVerdes >= 3) this._ganar('ojo_de_radar');
        }
        break;
      case 'controlador':
        if (e.activo) this.controladorComprado = true;
        break;
      case 'deadlock':
        this.deadlocks++;
        break;
      case 'preventivo':
        if (e.estado === 'Alerta_Vibracion' && ++this.preventivos >= PREVENTIVOS_A_TIEMPO) this._ganar('mantenimiento_a_tiempo');
        break;
      case 'markov':
        if (e.hacia === 'Ruptura') this.rupturas++;
        this._revisarFielAP();
        break;
      case 'finTurno':
        if (e.resultado === 'victoria') {
          if (c.estadisticas.bloqueos === 0) this._ganar('manos_seguras');
          if (this.indiceTurno === 2 && !this.controladorComprado && this.deadlocks === 0) this._ganar('sin_red_de_seguridad');
          if (c.herramientas && this.rupturas === 0) this._ganar('cero_rupturas');
        }
        break;
      default:
    }
  }

  /** L9: con 100 pasos o más (las 2 CNC, toda la partida), la prueba chi-cuadrado no rechaza P. */
  _revisarFielAP() {
    const h = this.celda.herramientas;
    if (!h || this.p.ganados.has('fiel_a_p') || h.pasos < PASOS_FIEL_A_P) return;
    if (!h.cadenaConjunta().chiCuadrado().rechaza) this._ganar('fiel_a_p');
  }

  /** L10: se llama al exportar el log (HUD) con los casos cerrados que lleva el archivo. */
  alExportar(casosCerrados) {
    if (casosCerrados >= CASOS_ANALISTA) this._ganar('analista');
  }

  /** Acumula los segundos con las 2 CNC fresando a la vez. */
  _actualizarDoble(t) {
    const c = this.celda;
    const ambas = c.estado('CNC1') === 'Fresando' && c.estado('CNC2') === 'Fresando';
    if (ambas && this._dobleDesde === null) this._dobleDesde = t;
    else if (!ambas && this._dobleDesde !== null) {
      this.dobleAcumulado += t - this._dobleDesde;
      this._dobleDesde = null;
    }
    if (this.dobleAcumulado >= SEGUNDOS_DOBLE_HUSILLO) this._ganar('doble_husillo');
  }

  /** Progreso de cada logro (para el Inspector). todos: también los 4 de la Fase 2. */
  progreso(todos = false) {
    const doble = Math.min(SEGUNDOS_DOBLE_HUSILLO, this.dobleAcumulado + (this._dobleDesde !== null ? this.celda.reloj.ahora - this._dobleDesde : 0));
    const texto = {
      primera_pieza: this.p.ganados.has('primera_pieza') ? 'conseguido' : 'ninguna pieza descargada todavía',
      mecanico_fino: `racha de reparaciones válidas: ${Math.min(3, this.p.racha)} / 3`,
      manos_seguras: `intentos bloqueados en este turno: ${this.celda.estadisticas.bloqueos}`,
      ojo_de_radar: `amarillo a verde en este turno: ${Math.min(3, this.radarVerdes)} / 3`,
      sin_red_de_seguridad: `turno ${this.indiceTurno + 1}${this.controladorComprado ? ', Controlador comprado' : ''}${this.deadlocks ? `, ${this.deadlocks} deadlock` : ''}`,
      doble_husillo: `${doble.toFixed(0)} / ${SEGUNDOS_DOBLE_HUSILLO} s con las 2 CNC fresando`,
      mantenimiento_a_tiempo: `cambios preventivos a tiempo en este turno: ${Math.min(PREVENTIVOS_A_TIEMPO, this.preventivos)} / ${PREVENTIVOS_A_TIEMPO}`,
      cero_rupturas: `rupturas en este turno: ${this.rupturas}`,
      fiel_a_p: `pasos de herramienta en la partida: ${Math.min(PASOS_FIEL_A_P, this.celda.herramientas?.pasos ?? 0)} / ${PASOS_FIEL_A_P}`,
      analista: `exporta el log con ${CASOS_ANALISTA} casos cerrados o más`,
    };
    return (todos ? LOGROS_TODOS : LOGROS).map((l) => ({ ...l, ganado: this.p.ganados.has(l.id), texto: texto[l.id] }));
  }
}
