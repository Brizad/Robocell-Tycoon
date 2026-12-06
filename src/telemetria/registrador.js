// Registrador del Event Log (Fase 2, guía del Laboratorio 2, secciones 5.6 y 5.7.5). Sin motor gráfico ni DOM: se prueba con Node.
// ESTRUCTURA VACÍA: se programa en la sección 5.7.5 con la habilidad `analista-procesos`, cuando el equipo cierre las preguntas
// de docs/log.md (sección 8). Escucha los eventos del núcleo (Celda.alCambiar), nunca las escenas.
//
// Esquema fijo de cada fila: Case_ID, Activity, Timestamp_Inicio, Timestamp_Fin, Resource_ID, Markov_State, Lifecycle.
// Marcas ISO 8601 = FECHA_BASE_LOG + tiempo de simulación (src/config.js); nunca la hora real del computador.

import { FECHA_BASE_LOG } from '../config.js';

const PENDIENTE = (metodo) => new Error(`Registrador.${metodo}: pendiente (sección 5.7.5 de la guía)`);

/** Columnas del log, en orden (CSV y tabla del informe). */
export const COLUMNAS = ['Case_ID', 'Activity', 'Timestamp_Inicio', 'Timestamp_Fin', 'Resource_ID', 'Markov_State', 'Lifecycle'];

export class Registrador {
  /**
   * @param {{fechaBase?:string, semilla?:number}} [opciones]
   */
  constructor({ fechaBase = FECHA_BASE_LOG, semilla = null } = {}) {
    this.fechaBase = fechaBase;
    this.semilla = semilla;
  }

  /**
   * Se conecta a la Celda (y a las cadenas de Markov) para registrar las actividades de docs/log.md.
   * @param {import('../sed/celda.js').Celda} _celda
   * @returns {() => void} Función para desconectarse.
   */
  vigilar(_celda) {
    throw PENDIENTE('vigilar');
  }

  /** Marca ISO 8601 (con milisegundos) del tiempo de simulación t (s) acumulado en la partida. */
  marca(_t) {
    throw PENDIENTE('marca');
  }

  /** Filas del log: [{Case_ID, Activity, Timestamp_Inicio, Timestamp_Fin, Resource_ID, Markov_State, Lifecycle}]. */
  get eventos() {
    throw PENDIENTE('eventos');
  }

  /** Casos: [{id, resultado: 'terminada'|'desechada'|'incompleta', atributos}]. */
  get casos() {
    throw PENDIENTE('casos');
  }

  /** Cuenta para el HUD: {abiertos, cerrados, eventos}. */
  get resumen() {
    throw PENDIENTE('resumen');
  }

  /** Cierra los casos abiertos como «incompleta» (fin del turno, interbloqueo o reintento). */
  cerrarAbiertos(_motivo) {
    throw PENDIENTE('cerrarAbiertos');
  }

  /** Últimos n eventos (lista del HUD). */
  ultimos(_n = 10) {
    throw PENDIENTE('ultimos');
  }
}
