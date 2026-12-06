// Simulación acelerada (Fase 2, guía del Laboratorio 2, sección 5.7.6, y logs de la sección 5.9). Sin motor gráfico ni DOM: corre
// solo el núcleo (Celda, reloj, piloto y cadenas de Markov) hasta N casos cerrados y deja el Event Log en un Registrador.
// La usan la opción «Generar log» del título (por tramos, con barra de progreso) y scripts/generar-logs.mjs (Node).
//
// Decisión F2-A10: un turno de producción continuo con los parámetros del turno 2 sin meta ni límite de tiempo, el piloto
// automático del GDD (sección 15: una acción por segundo) y repuestos sin límite. Si cae en interbloqueo reintenta desde el
// último marcado verde, como haría el jugador. «Mejorado» = la misma política con el cambio preventivo en Alerta_Vibracion.

import { Celda } from '../sed/celda.js';
import { Reloj } from '../sed/reloj.js';
import { Piloto } from '../sed/piloto.js';
import { Herramientas } from '../sed/herramientas.js';
import { crearAleatorio } from '../sed/aleatorio.js';
import { SEMILLA, SEMILLA_MARKOV, TURNOS_FASE2 } from '../config.js';
import { Registrador } from './registrador.js';

export class GeneradorLog {
  /**
   * @param {object} o
   * @param {object} o.modelos Modelos de la Fase 1 (src/modelos.js MODELOS).
   * @param {object} o.cadena Cadena de la herramienta (herramienta_cnc.json).
   * @param {object} [o.redRepuestos] Red de repuestos.
   * @param {number} [o.casos] Casos cerrados que se quieren (300 por defecto).
   * @param {boolean} [o.preventivo] Política mejorada: cambio preventivo en Alerta_Vibracion.
   * @param {number} [o.semilla] Semilla de la Fase 1 (la de las cadenas es SEMILLA_MARKOV).
   */
  constructor({ modelos, cadena, redRepuestos = null, casos = 300, preventivo = false, semilla = SEMILLA, semillaMarkov = SEMILLA_MARKOV }) {
    this.objetivo = casos;
    this.preventivo = preventivo;
    this.reloj = new Reloj();
    this.herramientas = new Herramientas({ json: cadena, redRepuestos, semilla: semillaMarkov, repuestos: Infinity });
    const turno = { ...TURNOS_FASE2[1], meta: 1e9, duracion: 1e9 };
    this.celda = new Celda({ modelos, reloj: this.reloj, aleatorio: crearAleatorio(semilla), turno, herramientas: this.herramientas });
    this.registrador = new Registrador({ semilla });
    this.registrador.vigilar(this.celda, { turno: 2 });
    this.celda.arrancar();
    this.piloto = new Piloto(this.celda, { preventivo });
    this.piloto.activar();
    this.reintentos = 0;
    this.segundos = 0;
  }

  get cerrados() {
    return this.registrador.cerrados;
  }

  get terminado() {
    return this.cerrados >= this.objetivo;
  }

  /** Avanza hasta `segundos` de simulación (se detiene antes si ya hay N casos cerrados). @returns {number} fracción 0–1. */
  avanzar(segundos = 60) {
    for (let s = 0; s < segundos && !this.terminado; s += 0.5) {
      this.reloj.avanzar(0.5);
      this.segundos += 0.5;
      if (this.celda.deadlock) {
        this.reintentos++;
        if (!this.celda.reintentarDesdeVerde()) throw new Error('Generar log: interbloqueo sin marcado verde');
        this.piloto.reprogramar();
      }
      if (this.segundos > 1e6) throw new Error('Generar log: no se llega a los casos indicados');
    }
    return Math.min(1, this.cerrados / this.objetivo);
  }

  /** Corre todo de una vez (Node). */
  completar() {
    while (!this.terminado) this.avanzar(600);
    return this;
  }

  /** Opciones de exportación para quedarse con los N primeros casos cerrados (exactamente N trazas). */
  get opcionesExportar() {
    return { soloCerrados: true, maxCasos: this.objetivo };
  }

  resumen() {
    const r = this.registrador;
    const ciclo = r.tiemposDeCiclo();
    return {
      casos: this.objetivo,
      preventivo: this.preventivo,
      segundos: this.segundos,
      reintentos: this.reintentos,
      eventos: r.filas(this.opcionesExportar).length,
      cicloMedio: ciclo.reduce((s, c) => s + c.ciclo, 0) / Math.max(1, ciclo.length),
      herramientas: this.herramientas.resumen(),
    };
  }
}
