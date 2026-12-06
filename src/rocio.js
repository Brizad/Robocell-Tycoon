// La Ing. Rocío durante la partida (docs/GDD.md, sección 19.15): decide QUÉ frase corta dice y CUÁNDO.
// Solo escucha los eventos de la Celda y el tiempo que queda; no cambia nada del modelo. Sin Phaser: se prueba en Node.
// Momentos clave: primera pieza (feliz), herramienta en Alerta_Vibracion (preocupada), deadlock evitado (feliz) y
// últimos 30 s (preocupada). Máximo una frase cada 20 s; cada una se ve 3 s (la escena la esconde).

import { FRASES_ROCIO } from './textos.js';

export const ESPERA_ROCIO_MS = 20000;
export const DURA_ROCIO_MS = 3000;

export class Comentarista {
  constructor({ espera = ESPERA_ROCIO_MS } = {}) {
    this.espera = espera;
    this._ultima = -Infinity; // ms de la última frase dicha
    this._hubo = new Set(); // momentos de una sola vez que ya pasaron (dichos o no)
  }

  /**
   * Frase para un evento de la Celda, o null (no es un momento clave o no han pasado 20 s desde la anterior).
   * @param {object} e Evento de Celda.alCambiar.
   * @param {number} ahora Tiempo real en ms.
   */
  evento(e, ahora) {
    if (e.tipo === 'puntos' && e.motivo === 'pieza descargada') {
      if (this._hubo.has('primeraPieza')) return null;
      this._hubo.add('primeraPieza'); // solo la primera pieza del turno, aunque esa vez no se pueda decir
      return this._decir('primeraPieza', ahora);
    }
    if (e.tipo === 'markov' && e.hacia === 'Alerta_Vibracion' && e.desde !== 'Alerta_Vibracion') return this._decir('vibracion', ahora);
    if (e.tipo === 'radar' && e.anterior === 'amarillo' && e.nivel === 'verde') return this._decir('deadlockEvitado', ahora);
    return null;
  }

  /**
   * Últimos 30 s: una vez por turno. Si justo hay otra frase en espera, se dice en cuanto se pueda (mientras queden más de 10 s).
   * @param {number} restante Segundos que quedan del turno.
   */
  tiempo(restante, ahora) {
    if (this._hubo.has('ultimos30') || restante > 30 || restante <= 10) return null;
    const f = this._decir('ultimos30', ahora);
    if (f) this._hubo.add('ultimos30');
    return f;
  }

  _decir(clave, ahora) {
    if (ahora - this._ultima < this.espera) return null;
    this._ultima = ahora;
    return { clave, ...FRASES_ROCIO[clave] };
  }
}
