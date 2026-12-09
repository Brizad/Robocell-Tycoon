// Ranking público (tabla de puntajes mundial). El servidor está en netlify/functions/estadisticas.mjs y netlify/lib/ranking.mjs.
// Solo se publica si el jugador pulsa «Publicar mi puntaje» al final de una partida (nunca en el tutorial). Se envían apodo,
// puntaje, turno alcanzado, piezas, duración (s de simulación) y un id de partida aleatorio; el servidor guarda solo apodo,
// puntaje, turno, piezas y fecha. Sin /api (ZIP, npm run dev o sin red) el ranking queda oculto, sin errores.
// No toca reglas, modelos, puntaje ni el log: solo lee la Partida al terminar.

import { servicioPermitido, pedirConEspera, almacenLocal } from './contadorPublico.js';
import { crearAleatorio } from './sed/aleatorio.js';

export const SERVICIO_RANKING = 'robocell-ranking';
export const CLAVE_APODOS = 'robocell-ranking-apodos'; // apodos que publicó este navegador (para resaltarlos en el ranking)
export const MAX_APODO = 16;

/** Apodo limpio (igual que el servidor): 1 a 16 letras, números, espacio o guion; null si no cumple. */
export function limpiarApodo(apodo) {
  if (typeof apodo !== 'string') return null;
  const a = apodo.normalize('NFC').replace(/\s+/g, ' ').trim();
  const largo = [...a].length;
  if (largo < 1 || largo > MAX_APODO) return null;
  if (!/^[\p{L}\p{N} -]+$/u.test(a) || !/[\p{L}\p{N}]/u.test(a)) return null;
  return a;
}

/** Apodo inicial a partir del nombre del jugador: quita lo que no se permite (la grosería la revisa solo el servidor). */
export function apodoSugerido(nombre) {
  const a = String(nombre ?? '').normalize('NFC').replace(/[^\p{L}\p{N} -]/gu, '').replace(/\s+/g, ' ').trim();
  return [...a].slice(0, MAX_APODO).join('').trim();
}

/** Id de partida aleatorio (32 caracteres hexadecimales). No identifica a nadie: solo evita publicar dos veces la misma partida. */
export function idPartidaAleatorio(cripto = globalThis.crypto) {
  const bytes = new Uint8Array(16);
  if (cripto?.getRandomValues) cripto.getRandomValues(bytes);
  else {
    const g = crearAleatorio(Date.now() >>> 0); // generador con semilla, como en el resto del juego (guía 5.7.1)
    for (let i = 0; i < bytes.length; i++) bytes[i] = g.enteroEntre(0, 255);
  }
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Lo que se envía al publicar: el puntaje total, el turno al que llegó, las piezas y los segundos de simulación de TODOS los
 * intentos de la partida (Partida.historial).
 */
export function datosPublicacion(partida, resumen, apodo) {
  const h = partida.historial ?? [];
  return {
    apodo,
    puntaje: Math.round(resumen.puntaje),
    turno: partida.turno + 1,
    piezas: h.reduce((s, x) => s + (x.piezas ?? 0), 0),
    duracion: Math.max(1, Math.round(h.reduce((s, x) => s + (x.tiempo ?? 0), 0))),
    id: partida.idRanking,
  };
}

/** Mensaje para el jugador según el motivo que devolvió el servidor. */
export function mensajeError(motivo) {
  return {
    groseria: 'Ese apodo no está permitido. Prueba con otro.',
    apodo: 'El apodo debe tener de 1 a 16 letras, números, espacios o guiones.',
    repetido: 'Esta partida ya se publicó.',
    rafaga: 'Espera unos segundos y vuelve a intentarlo.',
    imposible: 'El ranking no aceptó este puntaje.',
  }[motivo] ?? 'No hay conexión con el ranking. Inténtalo más tarde.';
}

export function respuestaRankingValida(d) {
  return !!d && typeof d === 'object' && d.servicio === SERVICIO_RANKING
    && ['historico', 'semana', 'recientes'].every((k) => Array.isArray(d[k]));
}

export class RankingPublico {
  /** Mismas dependencias que ContadorPublico (fetch, almacen, ubicacion, ahora, temporizador, base) para las pruebas. */
  constructor(op = {}) {
    this.fetch = op.fetch ?? globalThis.fetch?.bind(globalThis);
    this.almacen = op.almacen === undefined ? almacenLocal() : op.almacen;
    this.ubicacion = op.ubicacion ?? globalThis.location ?? { protocol: 'file:' };
    this.base = op.base ?? '/api';
    this.temporizador = op.temporizador;
    /** null: no se sabe; true: el ranking respondió; false: oculto (sin /api, ZIP, dev, sin red). */
    this.disponible = null;
    this.datos = null;
    this._oyentes = new Set();
  }

  get permitido() {
    return servicioPermitido(this.ubicacion, this.fetch, 'ranking');
  }

  alCambiar(f) {
    this._oyentes.add(f);
    return () => this._oyentes.delete(f);
  }

  _avisar() {
    for (const f of this._oyentes) {
      try {
        f(this.datos);
      } catch {
        // un oyente roto no detiene a los demás
      }
    }
  }

  _pedir(ruta, opciones) {
    return pedirConEspera(this.fetch, `${this.base}${ruta}`, opciones, this.temporizador);
  }

  /** GET /api/ranking. Devuelve los datos o null (y oculta el ranking si el servicio no existe). Nunca lanza. */
  async cargar() {
    if (!this.permitido) return this._apagar();
    try {
      const r = await this._pedir('/ranking', { headers: { accept: 'application/json' } });
      if (!r?.ok || !String(r.headers?.get?.('content-type') ?? '').includes('json')) return this._apagar();
      const d = await r.json();
      if (!respuestaRankingValida(d)) return this._apagar();
      this.datos = d;
      this.disponible = true;
      this._avisar();
      return d;
    } catch {
      return this._apagar();
    }
  }

  iniciar() {
    this._carga ??= this.cargar();
    return this._carga;
  }

  _apagar() {
    if (this.disponible !== true) this.disponible = false;
    this._avisar();
    return null;
  }

  /** Apodos que este navegador publicó (para resaltarlos). */
  apodosPropios() {
    try {
      const l = JSON.parse(this.almacen?.getItem(CLAVE_APODOS) ?? '[]');
      return Array.isArray(l) ? l.filter((x) => typeof x === 'string') : [];
    } catch {
      return [];
    }
  }

  _recordarApodo(apodo) {
    try {
      const l = [apodo, ...this.apodosPropios().filter((x) => x.toLowerCase() !== apodo.toLowerCase())].slice(0, 5);
      this.almacen?.setItem(CLAVE_APODOS, JSON.stringify(l));
    } catch {
      // sin localStorage: solo no se resalta
    }
  }

  /**
   * POST /api/puntaje. Nunca lanza.
   * @returns {Promise<{ok:true, puesto:number, total:number} | {ok:false, motivo:string, error:string}>}
   */
  async publicar(cuerpo) {
    const fallo = (motivo) => ({ ok: false, motivo, error: mensajeError(motivo) });
    if (!this.permitido || this.disponible === false) return fallo('sin_servicio');
    const apodo = limpiarApodo(cuerpo?.apodo);
    if (!apodo) return fallo('apodo');
    try {
      const r = await this._pedir('/puntaje', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...cuerpo, apodo }) });
      let d = null;
      try {
        d = await r.json();
      } catch {
        // respuesta que no es JSON
      }
      if (r?.ok && d?.publicado) {
        this._recordarApodo(apodo);
        this.cargar(); // la tabla y el récord mundial se actualizan en segundo plano
        return { ok: true, puesto: d.puesto, total: d.total };
      }
      return fallo(d?.motivo ?? (r?.status === 429 ? 'rafaga' : 'red'));
    } catch {
      return fallo('red');
    }
  }
}

/** El ranking del juego (uno solo para todas las escenas). */
export const ranking = new RankingPublico();
