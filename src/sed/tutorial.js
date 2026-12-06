// Tutorial "Turno 0" (docs/GDD.md, sección 18.5): pasos guiados. Cada paso avanza cuando el ESTADO del modelo cumple su condición
// (no cuando se hace clic): así la guía nunca se adelanta a lo que de verdad pasó en los autómatas y en la red.
// Sin motor gráfico ni DOM.

/**
 * Cada paso pide UN botón (un evento del autómata) con una frase corta. Las pistas del siguiente paso solo existen aquí, en el tutorial.
 * objetivo: qué señala la flecha. {tipo:'barra', clave} (botón de la barra de control: id del verbo de src/sed/controles.js) |
 *           {tipo:'maquina', id} | {tipo:'hud', clave} (botón «markov» o «log» del HUD, Fase 2) | {tipo:'ninguno'}.
 * evento: [máquina, evento]: el paso se cumple cuando ese evento ocurre en el modelo DESPUÉS del paso anterior (se consulta la
 *   bitácora de la Celda en orden; así un jugador rápido no se salta pasos y la guía puede avanzar varios de golpe).
 * hecho(celda, ctx): condición por estado, para los pasos sin evento. ctx = {hud: id de la máquina con el HUD abierto o null,
 *   panelMarkov: el panel de Markov está abierto, exportado: veces que se descargó el Event Log}.
 * minimo: milisegundos que el mensaje se queda aunque la condición ya se cumpla (para pasos que solo informan).
 */
import { teclaDe as T } from './controles.js';

/** Fase 2: estado inicial de las herramientas en el tutorial (la de la CNC 2 en Alerta_Vibracion para practicar el cambio). */
export const ESTADOS_TUTORIAL = { CNC1: 'Nueva', CNC2: 'Alerta_Vibracion' };

export const PASOS = [
  { id: 'ir', mensaje: `Manda el brazo a la CNC 1: pulsa «Ir a CNC 1» (tecla ${T('ir1')}).`, objetivo: { tipo: 'barra', clave: 'ir1' }, evento: ['BRAZO', 'mover'] },
  { id: 'llegar', mensaje: 'El brazo viaja 2 s. Espera a que llegue.', objetivo: { tipo: 'ninguno' }, evento: ['BRAZO', 'llegar'] },
  { id: 'abrir', mensaje: `Abre la pinza (${T('abrir')}).`, objetivo: { tipo: 'barra', clave: 'abrir' }, evento: ['BRAZO', 'abrir_mandril'] },
  { id: 'meter', mensaje: `Mete el bloque (${T('pieza')}).`, objetivo: { tipo: 'barra', clave: 'pieza' }, evento: ['CNC1', 'cargar'] },
  { id: 'cerrar', mensaje: `Cierra la pinza (${T('cerrar')}). El brazo vuelve solo a reposo.`, objetivo: { tipo: 'barra', clave: 'cerrar' }, evento: ['BRAZO', 'cerrar_mandril'] },
  { id: 'fresar', mensaje: `Fresa en la CNC 1 (${T('fresar1')}).`, objetivo: { tipo: 'barra', clave: 'fresar1' }, evento: ['CNC1', 'iniciar_fresado'] },
  { id: 'panel', mensaje: 'Mientras fresa (10 s), haz clic en la CNC 1: su panel muestra el autómata.', objetivo: { tipo: 'maquina', id: 'CNC1' }, hecho: (c, x) => x.hud === 'CNC1' || c.estado('CNC1') !== 'Fresando' },
  { id: 'esperar', mensaje: 'Espera a que termine de fresar. El nodo iluminado es el estado actual.', objetivo: { tipo: 'ninguno' }, evento: ['CNC1', 'fin_fresado'] },
  { id: 'ir2', mensaje: `Pieza lista. Manda el brazo otra vez a la CNC 1 (${T('ir1')}).`, objetivo: { tipo: 'barra', clave: 'ir1' }, evento: ['BRAZO', 'mover'] },
  { id: 'abrir2', mensaje: `Cuando llegue, abre la pinza (${T('abrir')}).`, objetivo: { tipo: 'barra', clave: 'abrir' }, evento: ['BRAZO', 'abrir_mandril'] },
  { id: 'sacar', mensaje: `Saca la pieza (${T('pieza')}). ¡Son 100 puntos!`, objetivo: { tipo: 'barra', clave: 'pieza' }, evento: ['CNC1', 'descargar'] },
  // Fase 2 (guía 5.8): estado de la herramienta, cambio preventivo, panel de Markov y exportación del log. En el tutorial la
  // herramienta de la CNC 2 empieza en Alerta_Vibracion para practicar el cambio.
  { id: 'herramienta', mensaje: 'Fase 2: el círculo junto a cada CNC es su herramienta. La de la CNC 2 vibra (naranja).', objetivo: { tipo: 'maquina', id: 'CNC2' }, minimo: 3500, hecho: () => true },
  { id: 'preventivo', mensaje: `Cámbiala antes de que se rompa: «Herramienta» de la CNC 2 (${T('herr')}). +30 puntos.`, objetivo: { tipo: 'barra', clave: 'herr2' }, hecho: (c) => c.bitacora.some((e) => e.tipo === 'preventivo') },
  { id: 'markov', mensaje: 'Pulsa M: el panel de Markov muestra la matriz P y el riesgo de Ruptura.', objetivo: { tipo: 'hud', clave: 'markov' }, hecho: (c, x) => !!x.panelMarkov },
  { id: 'exportar', mensaje: 'Pulsa E y elige CSV o XES: descarga el Event Log de la partida.', objetivo: { tipo: 'hud', clave: 'log' }, hecho: (c, x) => (x.exportado ?? 0) > 0 },
  { id: 'agv', mensaje: `Llegó metal. Atiende el AGV 1 (${T('agv1')}).`, objetivo: { tipo: 'barra', clave: 'agv1' }, evento: ['AGV1', 'reservar'] },
  { id: 'ciclo', mensaje: 'El AGV descarga con la mesa y el robot. Mira el radar: amarillo y otra vez verde.', objetivo: { tipo: 'ninguno' }, evento: ['AGV1', 'fin_descarga'] },
  { id: 'deadlock1', mensaje: `Ahora traba la celda a propósito. Atiende el AGV 1 (${T('agv1')})…`, objetivo: { tipo: 'barra', clave: 'agv1' }, evento: ['AGV1', 'reservar'] },
  { id: 'deadlock2', mensaje: `…y sin esperar, atiende el AGV 2 (${T('agv2')}). Cada uno toma un recurso.`, objetivo: { tipo: 'barra', clave: 'agv2' }, hecho: (c) => c.deadlock },
  // Último paso (GDD 19.13): el tutorial se juega en Modo juego; al final invita a ver la teoría con O.
  { id: 'fin', mensaje: '¡Celda trabada! Radar en rojo. Presiona O para ver la teoría (red de Petri, radar y Markov).', objetivo: { tipo: 'ninguno' }, hecho: () => false },
];

export class GuiaTutorial {
  constructor() {
    this.indice = 0;
    this._desde = null; // ms en que se mostró el paso actual
    this._cursor = 0; // posición de la bitácora ya consumida
    this._inicios = [{ indice: 0, t: 0 }]; // segundo de simulación en que empezó cada paso (para retomar tras un reintento)
  }

  get paso() {
    return PASOS[this.indice];
  }

  get terminado() {
    return this.paso.id === 'fin';
  }

  /** ¿Se cumple el paso actual? Devuelve la posición de la bitácora que consumió (o la última consumida), o -2 si no se cumple. */
  _cumple(celda, ctx) {
    const p = this.paso;
    if (p.evento) {
      const [maquina, evento] = p.evento;
      const bit = celda.bitacora;
      for (let i = this._cursor; i < bit.length; i++) {
        if (bit[i].tipo === 'automata' && bit[i].maquina === maquina && bit[i].evento === evento) return i;
      }
      return -2;
    }
    return p.hecho(celda, ctx) ? this._cursor - 1 : -2;
  }

  /**
   * Avanza los pasos cuya condición ya se cumplió (respetando el tiempo mínimo de los pasos informativos).
   * @returns {number} cuántos pasos avanzó.
   */
  avanzar(celda, ctx, ahoraMs = 0) {
    if (this._desde === null) this._desde = ahoraMs;
    let n = 0;
    while (this.indice < PASOS.length - 1) {
      const p = this.paso;
      const donde = this._cumple(celda, ctx);
      if (donde === -2) break;
      if (ahoraMs - this._desde < (p.minimo ?? 0)) break;
      this._cursor = Math.max(this._cursor, donde + 1);
      this.indice++;
      this._desde = ahoraMs;
      this._inicios.push({ indice: this.indice, t: celda.reloj?.ahora ?? 0 });
      n++;
    }
    return n;
  }

  /**
   * Retoma la guía después de «Reintentar desde el último marcado verde» (game over por interbloqueo).
   * Si el paso pedía provocar el deadlock (la guía ya está en «fin»), sigue con el paso siguiente: se queda en «fin».
   * Si el deadlock fue sin querer, vuelve al paso que estaba activo en el segundo `tVerde` del marcado restaurado.
   * Lo ocurrido antes del reintento no cuenta para los pasos.
   * @returns {string} id del paso en que queda la guía.
   */
  trasReintentar(tVerde, celda, ahoraMs = 0) {
    if (!this.terminado) {
      const previos = this._inicios.filter((x) => x.t <= tVerde);
      const destino = previos.length ? previos[previos.length - 1].indice : 0;
      this._inicios = this._inicios.filter((x) => x.t <= tVerde);
      this.indice = destino;
    }
    this._desde = ahoraMs;
    this._cursor = celda.bitacora.length;
    return this.paso.id;
  }

  /** Vuelve a un paso por su id (por ejemplo, para reintentar el final); lo ya ocurrido no cuenta. */
  irA(id, celda, ahoraMs = 0) {
    const i = PASOS.findIndex((p) => p.id === id);
    if (i < 0) return;
    this.indice = i;
    this._desde = ahoraMs;
    this._cursor = celda.bitacora.length;
  }
}
