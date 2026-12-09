// Contador público de visitas y partidas (pedido del docente; el servidor está en netlify/functions/estadisticas.mjs).
// Todo en segundo plano y anónimo: solo se envía el tipo de evento y, si aplica, el turno (1-3). Nunca el nombre del jugador.
// Si no hay red, si se juega desde el ZIP (file:// o un servidor sin /api) o con «npm run dev», el contador queda apagado en
// silencio: no se envía nada más, no se muestra y el juego sigue igual. Primero se pide GET /api/estadisticas; solo si responde
// el servicio del juego se envían eventos (así nunca se le manda nada a un servidor ajeno). No toca reglas, modelos, puntaje ni log.

export const TIPOS_EVENTO = ['visita', 'partida_iniciada', 'turno_ganado', 'turno_perdido', 'deadlock', 'pieza', 'tutorial_completo', 'log_exportado'];
export const SERVICIO = 'robocell-estadisticas';
export const CLAVE_VISITA = 'robocell-contador-visita'; // localStorage: día (AAAA-MM-DD) de la última visita contada
export const RAFAGA_MS = 3000; // el mismo evento repetido antes de esto no se envía otra vez
export const PIEZAS_CADA_MS = 20000; // las piezas se juntan y se envían en un solo evento
export const MAX_PIEZAS = 50;
export const ESPERA_MS = 6000;

/**
 * ¿Se puede hablar con /api? Solo en http(s), con fetch y sin «?contador=0» en la dirección (ni el parámetro extra que se pase,
 * por ejemplo «ranking»). Lo usan el contador y el ranking público.
 */
export function servicioPermitido(ubicacion, fetch, ...parametros) {
  const p = ubicacion?.protocol;
  if (p !== 'http:' && p !== 'https:') return false;
  if (typeof fetch !== 'function') return false;
  const q = new URLSearchParams(ubicacion?.search ?? '');
  return ['contador', ...parametros].every((k) => q.get(k) !== '0');
}

/** fetch con tiempo máximo de espera (6 s) y sin caché. */
export async function pedirConEspera(fetch, url, opciones = {}, temporizador = { set: (f, ms) => setTimeout(f, ms), clear: (id) => clearTimeout(id) }) {
  const control = typeof AbortController === 'function' ? new AbortController() : null;
  const id = control ? temporizador.set(() => control.abort(), ESPERA_MS) : null;
  try {
    return await fetch(url, { ...opciones, signal: control?.signal, cache: 'no-store' });
  } finally {
    if (id !== null) temporizador.clear(id);
  }
}

/** Día local AAAA-MM-DD. */
export function diaLocal(fecha = new Date()) {
  const d = (n) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${d(fecha.getMonth() + 1)}-${d(fecha.getDate())}`;
}

/** «hace 5 min», «hace 2 h», «hace 3 días»… */
export function haceCuanto(t, ahora = Date.now()) {
  const s = Math.max(0, Math.round((ahora - t) / 1000));
  if (s < 60) return 'hace un momento';
  const m = Math.round(s / 60);
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? 'hace 1 día' : `hace ${d} días`;
}

/** Frase de la actividad reciente: «alguien ganó el turno 2». */
export function textoActividad(a) {
  const turno = a.turno ? ` ${a.turno}` : '';
  switch (a.tipo) {
    case 'visita': return 'alguien abrió el juego';
    case 'partida_iniciada': return `alguien empezó el turno${turno}`;
    case 'turno_ganado': return `alguien ganó el turno${turno}`;
    case 'turno_perdido': return `alguien perdió el turno${turno}`;
    case 'deadlock': return `alguien cayó en un deadlock${a.turno ? ` en el turno ${a.turno}` : ''}`;
    case 'pieza': return a.cantidad > 1 ? `alguien terminó ${a.cantidad} piezas` : 'alguien terminó una pieza';
    case 'tutorial_completo': return 'alguien completó el tutorial';
    case 'log_exportado': return 'alguien exportó un Event Log';
    default: return 'actividad';
  }
}

/** ¿La respuesta del servidor tiene la forma esperada? (en «npm run dev» o un servidor estático llega HTML o un 404). */
export function respuestaValida(d) {
  return !!d && typeof d === 'object' && d.servicio === SERVICIO && !!d.totales && typeof d.totales === 'object'
    && Array.isArray(d.ultimos30) && Array.isArray(d.recientes) && !!d.anio && typeof d.anio === 'object';
}

export function almacenLocal() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export class ContadorPublico {
  /**
   * @param {{fetch?:Function, almacen?:Storage|null, ubicacion?:{protocol:string, search?:string}, ahora?:()=>number,
   *   base?:string, temporizador?:{set:Function, clear:Function}}} op
   */
  constructor(op = {}) {
    this.fetch = op.fetch ?? globalThis.fetch?.bind(globalThis);
    this.almacen = op.almacen === undefined ? almacenLocal() : op.almacen;
    this.ubicacion = op.ubicacion ?? globalThis.location ?? { protocol: 'file:' };
    this.ahora = op.ahora ?? (() => Date.now());
    this.base = op.base ?? '/api';
    this.temporizador = op.temporizador ?? { set: (f, ms) => setTimeout(f, ms), clear: (id) => clearTimeout(id) };
    /** null: todavía no se sabe; true: el servicio respondió; false: apagado (sin red, ZIP, dev). */
    this.disponible = null;
    this.datos = null;
    this.pendientes = []; // eventos que esperan a saber si el servicio existe
    this.ultimoEnvio = new Map(); // `${tipo}|${turno}` -> ms (freno de ráfagas)
    this.piezas = 0;
    this._relojPiezas = null;
    this._oyentes = new Set();
    this._carga = null;
  }

  /** ¿Se puede siquiera intentar? Solo en http(s), con fetch y sin ?contador=0. */
  get permitido() {
    return servicioPermitido(this.ubicacion, this.fetch);
  }

  /** Avisa cuando cambian los datos (para la insignia del menú y el panel). Devuelve la función para dejar de escuchar. */
  alCambiar(f) {
    this._oyentes.add(f);
    return () => this._oyentes.delete(f);
  }

  _avisar() {
    for (const f of this._oyentes) {
      try {
        f(this.datos);
      } catch {
        // un oyente roto (escena cerrada) no detiene a los demás
      }
    }
  }

  _pedir(ruta, opciones = {}) {
    return pedirConEspera(this.fetch, `${this.base}${ruta}`, opciones, this.temporizador);
  }

  /** GET /api/estadisticas. Devuelve los datos o null (y apaga el contador si el servicio no existe). Nunca lanza. */
  async cargar() {
    if (!this.permitido || this.disponible === false) return this._apagar();
    try {
      const r = await this._pedir('/estadisticas', { headers: { accept: 'application/json' } });
      if (!r?.ok || !String(r.headers?.get?.('content-type') ?? '').includes('json')) return this._apagar();
      const d = await r.json();
      if (!respuestaValida(d)) return this._apagar();
      this.datos = d;
      this.disponible = true;
      this._avisar();
      this._vaciarPendientes();
      return d;
    } catch {
      return this._apagar();
    }
  }

  /** Primera carga (una sola vez aunque se llame varias). */
  iniciar() {
    this._carga ??= this.cargar();
    this.contarVisita();
    return this._carga;
  }

  _apagar() {
    if (this.disponible !== true) {
      this.disponible = false;
      this.pendientes = [];
    }
    return null;
  }

  /**
   * Una visita por navegador por día: la marca (el día) se guarda en localStorage cuando el servidor la contó, así una visita
   * que no llegó (sin red) se vuelve a intentar en la próxima carga. Sin localStorage, una vez por carga de la página.
   */
  contarVisita() {
    if (!this.permitido || this.disponible === false) return false;
    try {
      if (this.almacen?.getItem(CLAVE_VISITA) === diaLocal(new Date(this.ahora()))) return false;
    } catch {
      // modo privado o almacenamiento bloqueado: se cuenta igual
    }
    if (this._visitaEnviada) return false;
    this._visitaEnviada = true;
    this.contar('visita');
    return true;
  }

  /**
   * Cuenta un evento (en segundo plano). Los repetidos en ráfaga (mismo tipo y turno en menos de 3 s) se descartan aquí.
   * @param {string} tipo uno de TIPOS_EVENTO
   * @param {{turno?:number}} [extra]
   */
  contar(tipo, extra = {}) {
    if (!TIPOS_EVENTO.includes(tipo) || this.disponible === false || !this.permitido) return false;
    const turno = Number.isInteger(extra.turno) && extra.turno >= 1 && extra.turno <= 3 ? extra.turno : undefined;
    if (tipo === 'pieza') return this._sumarPieza();
    const clave = `${tipo}|${turno ?? ''}`;
    const t = this.ahora();
    if (t - (this.ultimoEnvio.get(clave) ?? -Infinity) < RAFAGA_MS) return false;
    this.ultimoEnvio.set(clave, t);
    this._encolar(turno ? { tipo, turno } : { tipo });
    return true;
  }

  /** Las piezas se juntan: un envío cada 20 s como mucho (o al terminar el turno, con vaciarPiezas). */
  _sumarPieza() {
    this.piezas++;
    if (this.piezas >= MAX_PIEZAS) this.vaciarPiezas();
    else this._relojPiezas ??= this.temporizador.set(() => this.vaciarPiezas(), PIEZAS_CADA_MS);
    return true;
  }

  vaciarPiezas() {
    if (this._relojPiezas !== null) this.temporizador.clear(this._relojPiezas);
    this._relojPiezas = null;
    const n = Math.min(this.piezas, MAX_PIEZAS);
    this.piezas = 0;
    if (n > 0 && this.disponible !== false) this._encolar(n > 1 ? { tipo: 'pieza', cantidad: n } : { tipo: 'pieza' });
  }

  _encolar(cuerpo) {
    if (this.disponible === true) this._enviar(cuerpo);
    else if (this.disponible === null && this.pendientes.length < 20) this.pendientes.push(cuerpo);
  }

  _vaciarPendientes() {
    const lista = this.pendientes;
    this.pendientes = [];
    for (const c of lista) this._enviar(c);
  }

  async _enviar(cuerpo) {
    try {
      const r = await this._pedir('/evento', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), keepalive: true });
      if (cuerpo.tipo === 'visita' && (r?.ok || r?.status === 429)) { // 429: el servidor ya la había contado hace un momento
        try {
          this.almacen?.setItem(CLAVE_VISITA, diaLocal(new Date(this.ahora())));
        } catch {
          // sin localStorage: no pasa nada
        }
      }
      if (!r?.ok || !this.datos) return;
      // Se refleja al instante en la insignia (sin volver a pedir todo).
      const n = cuerpo.cantidad ?? 1;
      this.datos.totales[cuerpo.tipo] = (this.datos.totales[cuerpo.tipo] ?? 0) + n;
      if (this.datos.anio) this.datos.anio[cuerpo.tipo] = (this.datos.anio[cuerpo.tipo] ?? 0) + n;
      const hoy = this.datos.ultimos30?.at(-1);
      if (hoy) hoy[cuerpo.tipo] = (hoy[cuerpo.tipo] ?? 0) + n;
      this.datos.recientes = [{ tipo: cuerpo.tipo, t: this.ahora(), ...(cuerpo.turno ? { turno: cuerpo.turno } : {}), ...(n > 1 ? { cantidad: n } : {}) }, ...this.datos.recientes].slice(0, 20);
      this._avisar();
    } catch {
      // sin red: el evento se pierde en silencio
    }
  }
}

/** El contador del juego (uno solo para todas las escenas). */
export const contador = new ContadorPublico();

/** Atajo para las escenas: nunca lanza. */
export function contarEvento(tipo, extra) {
  try {
    return contador.contar(tipo, extra);
  } catch {
    return false;
  }
}
