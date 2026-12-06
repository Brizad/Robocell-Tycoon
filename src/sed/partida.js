// Partida: 3 turnos de 180 s con metas, probabilidades de falla y pedidos crecientes (GDD, secciones 6 y 7).
// Guarda lo que dura toda la partida: turno actual, puntaje acumulado, logros y el estado del generador al empezar el turno.
// Sin motor gráfico ni DOM.

import { TURNOS, TURNOS_FASE2, TURNO_0 } from '../config.js';
import { logrosPersistentes } from './logros.js';

export class Partida {
  /**
   * @param {{tutorial?:boolean, markov?:boolean}} [opciones] tutorial: el Turno 0 (sin tiempo, sin meta, pedidos que no vencen).
   *   markov (Fase 2, por defecto sí): la falla la decide la cadena de la herramienta y los turnos son TURNOS_FASE2.
   */
  constructor({ tutorial = false, markov = true } = {}) {
    this.tutorial = tutorial;
    this.markov = markov;
    this.herramientas = null; // Fase 2: estado de las herramientas y del generador de la cadena al terminar el turno anterior
    this.herramientasInicio = undefined; // ... y al empezar el turno actual (para reintentar el turno igual; undefined = sin fijar)
    this.turno = 0; // índice del turno actual (0, 1 o 2)
    this.puntaje = 0; // puntaje acumulado al empezar el turno actual
    this.logros = logrosPersistentes();
    this.rngInicio = null; // estado del generador al empezar el turno (para reintentar con la misma semilla)
    this.historial = []; // resumen de cada turno jugado
    this.registrador = null; // Fase 2 (guía 5.7.5): Event Log de toda la partida (src/telemetria/registrador.js), lo crea Planta
    this.modoVista = null; // 'juego' o 'analisis' elegido con O en esta partida (solo cambia lo que se ve; src/vista.js)
  }

  /** Parámetros del turno actual. */
  get parametros() {
    if (this.tutorial) return TURNO_0;
    return (this.markov ? TURNOS_FASE2 : TURNOS)[this.turno];
  }

  get esUltimo() {
    return this.turno === TURNOS.length - 1;
  }

  /**
   * Registra el final de un turno.
   * @param {object} resumen Resultado de Celda.resumen().
   */
  terminarTurno(resumen) {
    this.puntaje = resumen.puntaje;
    this.historial.push({ turno: this.turno + 1, ...resumen });
  }

  /** Pasa al turno siguiente (después de ganar). El generador sigue donde quedó. */
  siguienteTurno() {
    if (this.esUltimo) return false;
    this.turno++;
    this.rngInicio = null;
    this.herramientasInicio = undefined;
    return true;
  }

  /** Reintenta el turno: se conserva el puntaje (incluido lo perdido) y se restaura el generador del inicio del turno. */
  reintentarTurno() {
    // rngInicio se conserva: Planta lo restaura al crear la celda.
  }
}
