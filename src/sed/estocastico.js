// Reloj discreto de la Fase 2 (guía del Laboratorio 2, sección 5.6): cuenta el paso k de las cadenas de Markov.
// Sin motor gráfico ni DOM: se prueba con Node.
//
// La guía propone un temporizador del motor gráfico en la escena Planta. Aquí el paso k se programa en el RELOJ DE SIMULACIÓN del
// núcleo (src/sed/reloj.js), el mismo de la Fase 1: así respeta la pausa y las velocidades 1, 2, 4 y 8 sin código aparte, no
// depende de los fps, vuelve atrás con «Reintentar desde el último marcado verde» y funciona sin dibujar (lo necesita la
// simulación acelerada de la sección 5.7.6). Decisión por confirmar: docs/decisiones_por_confirmar.md, F2-7.
//
// k cuenta los pasos desde el inicio del turno (el reloj de simulación vuelve a 0 en cada turno).

import { PASO_K_MS } from '../config.js';

export class MotorEstocastico {
  /**
   * @param {{reloj:import('./reloj.js').Reloj, pasoMs?:number, alPaso?:(k:number, eventos:any[])=>void}} opciones
   *   alPaso: aviso opcional tras cada paso (HUD, registrador).
   */
  constructor({ reloj, pasoMs = PASO_K_MS, alPaso = null }) {
    this.reloj = reloj;
    this.pasoS = pasoMs / 1000;
    this.alPaso = alPaso;
    this.k = 0;
    this.cadenas = []; // CadenaMarkov de cada CNC (sección 5.7.2)
    this._id = null;
  }

  /** Empieza a contar desde el tiempo actual del reloj: k = pasos completos ya transcurridos. */
  arrancar() {
    this.detener();
    this.k = Math.floor(this.reloj.ahora / this.pasoS + 1e-9);
    this._programar();
  }

  /** Deja de contar (no cambia k). */
  detener() {
    if (this._id !== null) this.reloj.cancelar(this._id);
    this._id = null;
  }

  /**
   * Tras «Reintentar desde el último marcado verde» el reloj vuelve atrás y su calendario se vacía: se recalcula k con el
   * tiempo restaurado y se programa el siguiente paso. (En 5.7.2 también se restaurarán los estados de las cadenas.)
   */
  restaurar() {
    this._id = null; // el calendario ya se vació
    this.arrancar();
  }

  /**
   * Un paso k de todas las cadenas. VACÍO en la sección 5.6: en la 5.7.2 avanza cada cadena y entrega a la Celda, por δ, los
   * eventos no controlables que disparen (Ruptura → falla_husillo; si la CNC no fresa, queda pendiente).
   * @param {number} _k Número del paso que acaba de cumplirse.
   * @returns {any[]} Eventos de la Fase 1 que dispararon las cadenas (por ahora ninguno).
   */
  pasoMarkov(_k) {
    return [];
  }

  // ---- Interno ----

  _programar() {
    this._id = this.reloj.programar((this.k + 1) * this.pasoS, () => {
      this._id = null;
      this.k += 1;
      const eventos = this.pasoMarkov(this.k);
      this.alPaso?.(this.k, eventos);
      this._programar();
    });
  }
}
