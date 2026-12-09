// Contador PÚBLICO de visitas y partidas (pedido del docente: medir el uso del juego en el portafolio a corto y largo plazo).
// Netlify Function (formato v2) que guarda los contadores en Netlify Blobs. Se despliega sola con cada push (netlify.toml).
//
//   POST /api/evento        cuerpo JSON {"tipo": "...", "turno"?: 1-3, "cantidad"?: 1-50 (solo «pieza»)}
//   GET  /api/estadisticas  totales, últimos 30 días, resumen del año actual y actividad reciente
//
// Privacidad: solo se guardan el tipo de evento, la hora y el turno (1-3). Sin nombres, sin datos personales y sin IP: la IP solo
// se usa, convertida en un resumen SHA-256 y en la memoria de la función (nunca en Blobs), para frenar ráfagas repetidas.
// No toca reglas, modelos, puntaje ni el Event Log del juego.
//
// La misma función atiende el RANKING PÚBLICO (lógica en netlify/lib/ranking.mjs):
//   POST   /api/puntaje   publica {apodo, puntaje, turno, piezas, duracion, id}; responde el puesto
//   GET    /api/ranking   top 10 histórico, top 10 de los últimos 7 días y las últimas 10 publicadas
//   DELETE /api/puntaje   moderación con la cabecera «x-admin-key» = variable de entorno ADMIN_KEY de Netlify

import { createHash } from 'node:crypto';
import {
  validarPuntaje, agregarPuntaje, resumirRanking, borrarPuntajes, claveCorrecta, clavePartida, limpiarApodo, rankingVacio,
  CLAVE_RANKING,
} from '../lib/ranking.mjs';

/** Lista cerrada de eventos: cualquier otro tipo se rechaza. */
export const TIPOS = ['visita', 'partida_iniciada', 'turno_ganado', 'turno_perdido', 'deadlock', 'pieza', 'tutorial_completo', 'log_exportado'];
export const MAX_CUERPO = 256; // bytes: {"tipo":"tutorial_completo","turno":3,"cantidad":50} mide ~55
export const MAX_RECIENTES = 20;
export const MAX_PIEZAS = 50; // piezas que el juego junta en un solo envío
export const DIAS_GUARDADOS = 400; // conteos por día (los meses se guardan siempre)
export const SERVICIO = 'robocell-estadisticas';
export const CLAVE = 'contadores';
export const ALMACEN = 'robocell-estadisticas';
/** Colombia (UTC-5, sin horario de verano): el «día» y el «mes» de los conteos. */
export const DESFASE_HORAS = -5;

const CAMPOS = new Set(['tipo', 'turno', 'cantidad']);
const CON_TURNO = new Set(['partida_iniciada', 'turno_ganado', 'turno_perdido', 'deadlock']);

/** Día (AAAA-MM-DD), mes (AAAA-MM) y año (AAAA) de un instante, en la hora de Colombia. */
export function fechaLocal(ms) {
  const iso = new Date(ms + DESFASE_HORAS * 3600_000).toISOString();
  return { dia: iso.slice(0, 10), mes: iso.slice(0, 7), anio: iso.slice(0, 4) };
}

/** Contadores vacíos (uno por tipo). */
export const ceros = () => Object.fromEntries(TIPOS.map((t) => [t, 0]));

export const datosVacios = () => ({ version: 1, totales: ceros(), dias: {}, meses: {}, recientes: [] });

const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

/**
 * Valida el cuerpo de POST /api/evento (texto crudo).
 * @returns {{ok:true, evento:{tipo:string, turno:number|null, cantidad:number}} | {ok:false, estado:number, error:string}}
 */
export function validarEvento(texto) {
  if (typeof texto !== 'string' || texto.length === 0) return { ok: false, estado: 400, error: 'cuerpo vacío' };
  if (new TextEncoder().encode(texto).length > MAX_CUERPO) return { ok: false, estado: 413, error: 'cuerpo demasiado grande' };
  let c;
  try {
    c = JSON.parse(texto);
  } catch {
    return { ok: false, estado: 400, error: 'JSON inválido' };
  }
  if (!c || typeof c !== 'object' || Array.isArray(c)) return { ok: false, estado: 400, error: 'se esperaba un objeto' };
  if (Object.keys(c).some((k) => !CAMPOS.has(k))) return { ok: false, estado: 400, error: 'campo no permitido' };
  if (!TIPOS.includes(c.tipo)) return { ok: false, estado: 400, error: 'tipo no permitido' };
  let turno = null;
  if (c.turno !== undefined) {
    if (!CON_TURNO.has(c.tipo) || !entero(c.turno, 1, 3)) return { ok: false, estado: 400, error: 'turno inválido' };
    turno = c.turno;
  }
  let cantidad = 1;
  if (c.cantidad !== undefined) {
    if (c.tipo !== 'pieza' || !entero(c.cantidad, 1, MAX_PIEZAS)) return { ok: false, estado: 400, error: 'cantidad inválida' };
    cantidad = c.cantidad;
  }
  return { ok: true, evento: { tipo: c.tipo, turno, cantidad } };
}

/** Suma el evento a los totales, al día, al mes y a la actividad reciente. Devuelve datos nuevos (no modifica los de entrada). */
export function aplicarEvento(datos, evento, ahora) {
  const d = structuredClone(datos ?? datosVacios());
  d.totales = { ...ceros(), ...d.totales };
  d.dias ??= {};
  d.meses ??= {};
  d.recientes ??= [];
  const { dia, mes } = fechaLocal(ahora);
  const sumar = (obj) => {
    obj[evento.tipo] = (obj[evento.tipo] ?? 0) + evento.cantidad;
  };
  sumar(d.totales);
  sumar((d.dias[dia] ??= {}));
  sumar((d.meses[mes] ??= {}));
  const actividad = { tipo: evento.tipo, t: ahora };
  if (evento.turno) actividad.turno = evento.turno;
  if (evento.cantidad > 1) actividad.cantidad = evento.cantidad;
  d.recientes = [actividad, ...d.recientes].slice(0, MAX_RECIENTES);
  // Solo los últimos DIAS_GUARDADOS días (el blob no crece sin fin; los meses quedan para el largo plazo).
  const dias = Object.keys(d.dias).sort();
  for (const viejo of dias.slice(0, Math.max(0, dias.length - DIAS_GUARDADOS))) delete d.dias[viejo];
  return d;
}

/** Respuesta de GET /api/estadisticas: totales, últimos 30 días (del más viejo a hoy), el año actual y la actividad reciente. */
export function resumir(datos, ahora) {
  const d = datos ?? datosVacios();
  const { anio } = fechaLocal(ahora);
  const ultimos30 = [];
  for (let i = 29; i >= 0; i--) {
    const { dia } = fechaLocal(ahora - i * 86400_000);
    ultimos30.push({ dia, ...ceros(), ...(d.dias?.[dia] ?? {}) });
  }
  const delAnio = ceros();
  for (const [mes, conteos] of Object.entries(d.meses ?? {})) {
    if (!mes.startsWith(`${anio}-`)) continue;
    for (const t of TIPOS) delAnio[t] += conteos[t] ?? 0;
  }
  return {
    servicio: SERVICIO,
    version: 1,
    generado: ahora,
    totales: { ...ceros(), ...(d.totales ?? {}) },
    ultimos30,
    anio: { anio: Number(anio), ...delAnio },
    recientes: (d.recientes ?? []).slice(0, MAX_RECIENTES),
  };
}

/**
 * Freno de ráfagas en memoria (por instancia de la función; nada se guarda en Blobs). La clave es un resumen SHA-256 de la IP:
 * el mismo tipo de evento desde la misma IP cuenta como mucho una vez cada `intervaloMs` («visita», una vez por minuto), y cada
 * IP tiene un tope de `maximo` eventos por `ventanaMs`.
 */
export class Rafagas {
  constructor({ intervaloMs = 2000, intervaloVisitaMs = 60_000, maximo = 120, ventanaMs = 10 * 60_000 } = {}) {
    Object.assign(this, { intervaloMs, intervaloVisitaMs, maximo, ventanaMs });
    this.ultimo = new Map(); // `${ip}|${tipo}` -> ms
    this.cuenta = new Map(); // ip -> {desde, n}
  }

  static resumen(ip) {
    return createHash('sha256').update(`robocell|${ip ?? 'sin-ip'}`).digest('hex').slice(0, 24);
  }

  permitir(ip, tipo, ahora) {
    const k = Rafagas.resumen(ip);
    if (this.ultimo.size > 5000) this._limpiar(ahora);
    const clave = `${k}|${tipo}`;
    const espera = tipo === 'visita' ? this.intervaloVisitaMs : this.intervaloMs;
    const antes = this.ultimo.get(clave);
    if (antes !== undefined && ahora - antes < espera) return false;
    const c = this.cuenta.get(k);
    if (c && ahora - c.desde < this.ventanaMs) {
      if (c.n >= this.maximo) return false;
      c.n++;
    } else this.cuenta.set(k, { desde: ahora, n: 1 });
    this.ultimo.set(clave, ahora);
    return true;
  }

  _limpiar(ahora) {
    for (const [k, t] of this.ultimo) if (ahora - t > this.intervaloVisitaMs) this.ultimo.delete(k);
    for (const [k, c] of this.cuenta) if (ahora - c.desde > this.ventanaMs) this.cuenta.delete(k);
  }
}

const json = (estado, cuerpo, extra = {}) =>
  new Response(JSON.stringify(cuerpo), { status: estado, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra } });

/**
 * Lee, suma y escribe con escritura condicional (ETag) para no perder conteos cuando llegan dos eventos a la vez.
 * `almacen` tiene la interfaz de Netlify Blobs: getWithMetadata(clave, {type:'json'}) y setJSON(clave, datos, {onlyIfMatch|onlyIfNew}).
 */
export async function actualizarJSON(almacen, clave, cambiar, intentos = 6) {
  for (let i = 0; i < intentos; i++) {
    const actual = await almacen.getWithMetadata(clave, { type: 'json' });
    const r = cambiar(actual?.data ?? null);
    const condicion = actual ? { onlyIfMatch: actual.etag } : { onlyIfNew: true };
    const w = await almacen.setJSON(clave, r.datos, condicion);
    if (w?.modified !== false) return r;
  }
  throw new Error('no se pudo guardar (demasiadas escrituras a la vez)');
}

export async function registrar(almacen, evento, ahora, intentos = 6) {
  return (await actualizarJSON(almacen, CLAVE, (d) => ({ datos: aplicarEvento(d, evento, ahora) }), intentos)).datos;
}

/** Cabecera de la clave de moderación: «x-admin-key: …» o «Authorization: Bearer …». */
function claveEnviada(req) {
  return req.headers.get('x-admin-key') ?? req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
}

/** Lee el cuerpo JSON con un tope de bytes. Devuelve {ok, cuerpo} o {ok:false, estado, error}. */
async function leerJSON(req, maximo) {
  if (Number(req.headers.get('content-length') ?? 0) > maximo) return { ok: false, estado: 413, error: 'cuerpo demasiado grande' };
  const texto = await req.text();
  if (new TextEncoder().encode(texto).length > maximo) return { ok: false, estado: 413, error: 'cuerpo demasiado grande' };
  try {
    return { ok: true, cuerpo: JSON.parse(texto) };
  } catch {
    return { ok: false, estado: 400, error: 'JSON inválido' };
  }
}

export const MAX_CUERPO_PUNTAJE = 512;

/** Clave de moderación desde la variable de entorno ADMIN_KEY (panel de Netlify). */
export function claveAdminEntorno() {
  return globalThis.Netlify?.env?.get?.('ADMIN_KEY') ?? globalThis.process?.env?.ADMIN_KEY ?? '';
}

/**
 * Crea el manejador HTTP. `obtenerAlmacen` devuelve el almacén (Netlify Blobs en producción, uno simulado en las pruebas).
 * @param {{obtenerAlmacen:()=>Promise<any>|any, ahora?:()=>number, rafagas?:Rafagas}} op
 */
export function crearManejador({
  obtenerAlmacen, ahora = Date.now, rafagas = new Rafagas(),
  // Ranking: una publicación cada 15 s por IP y como mucho 10 en 10 minutos; la moderación, 20 intentos en 10 minutos.
  rafagasPuntaje = new Rafagas({ intervaloMs: 15_000, maximo: 10 }),
  rafagasAdmin = new Rafagas({ intervaloMs: 0, maximo: 20 }),
  claveAdmin = claveAdminEntorno,
}) {
  return async (req, context = {}) => {
    const ruta = new URL(req.url).pathname.replace(/\/+$/, '');
    const ipDe = () => context.ip ?? req.headers.get('x-nf-client-connection-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
    try {
      if (ruta.endsWith('/ranking')) {
        if (req.method !== 'GET') return json(405, { error: 'usa GET' }, { allow: 'GET' });
        const datos = await (await obtenerAlmacen()).get(CLAVE_RANKING, { type: 'json' });
        return json(200, resumirRanking(datos, ahora()));
      }
      if (ruta.endsWith('/puntaje') && req.method === 'POST') {
        const l = await leerJSON(req, MAX_CUERPO_PUNTAJE);
        if (!l.ok) return json(l.estado, { publicado: false, motivo: 'formato', error: l.error });
        const v = validarPuntaje(l.cuerpo);
        if (!v.ok) return json(v.estado, { publicado: false, motivo: v.motivo, error: v.error });
        const t = ahora();
        if (!rafagasPuntaje.permitir(ipDe(), 'puntaje', t)) return json(429, { publicado: false, motivo: 'rafaga', error: 'espera un momento antes de publicar otra vez' });
        const almacen = await obtenerAlmacen();
        // Un solo envío por id de partida: la marca se crea solo si no existía (atómico en Blobs).
        const marca = await almacen.setJSON(clavePartida(v.id), {}, { onlyIfNew: true });
        if (marca?.modified === false) return json(409, { publicado: false, motivo: 'repetido', error: 'esta partida ya se publicó' });
        const r = await actualizarJSON(almacen, CLAVE_RANKING, (d) => agregarPuntaje(d ?? rankingVacio(), v, t));
        return json(200, { publicado: true, puesto: r.puesto, total: r.total, entrada: r.entrada });
      }
      if (ruta.endsWith('/puntaje') && req.method === 'DELETE') {
        if (!rafagasAdmin.permitir(ipDe(), 'admin', ahora())) return json(429, { error: 'demasiados intentos' });
        const configurada = claveAdmin();
        if (!configurada) return json(503, { error: 'moderación no configurada: falta la variable de entorno ADMIN_KEY' });
        const enviada = claveEnviada(req);
        if (!enviada) return json(401, { error: 'falta la clave de moderación (cabecera x-admin-key)' });
        if (!claveCorrecta(enviada, configurada)) return json(403, { error: 'clave de moderación incorrecta' });
        const l = await leerJSON(req, MAX_CUERPO_PUNTAJE);
        if (!l.ok) return json(l.estado, { error: l.error });
        const apodo = limpiarApodo(l.cuerpo?.apodo);
        const fecha = l.cuerpo?.fecha;
        if (!apodo || (fecha !== undefined && typeof fecha !== 'string')) return json(400, { error: 'indica {"apodo": "...", "fecha"?: "..."}' });
        const r = await actualizarJSON(await obtenerAlmacen(), CLAVE_RANKING, (d) => borrarPuntajes(d ?? rankingVacio(), { apodo, fecha }));
        return json(200, { borrados: r.borrados });
      }
      if (ruta.endsWith('/puntaje')) return json(405, { error: 'usa POST o DELETE' }, { allow: 'POST, DELETE' });
      if (ruta.endsWith('/estadisticas')) {
        if (req.method !== 'GET') return json(405, { error: 'usa GET' }, { allow: 'GET' });
        const almacen = await obtenerAlmacen();
        const datos = await almacen.get(CLAVE, { type: 'json' });
        return json(200, resumir(datos, ahora()));
      }
      if (ruta.endsWith('/evento')) {
        if (req.method !== 'POST') return json(405, { error: 'usa POST' }, { allow: 'POST' });
        const largo = Number(req.headers.get('content-length') ?? 0);
        if (largo > MAX_CUERPO) return json(413, { error: 'cuerpo demasiado grande' });
        const v = validarEvento(await req.text());
        if (!v.ok) return json(v.estado, { error: v.error });
        const t = ahora();
        const ip = context.ip ?? req.headers.get('x-nf-client-connection-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
        if (!rafagas.permitir(ip, v.evento.tipo, t)) return json(429, { contado: false, error: 'evento repetido en ráfaga' });
        const datos = await registrar(await obtenerAlmacen(), v.evento, t);
        return json(200, { contado: true, tipo: v.evento.tipo, total: datos.totales[v.evento.tipo] });
      }
      return json(404, { error: 'ruta desconocida' });
    } catch (e) {
      console.error('[estadisticas]', e?.message ?? e);
      return json(500, { error: 'error interno' });
    }
  };
}

const manejador = crearManejador({
  obtenerAlmacen: async () => {
    const { getStore } = await import('@netlify/blobs');
    return getStore({ name: ALMACEN, consistency: 'strong' });
  },
});

export default manejador;

export const config = { path: ['/api/evento', '/api/estadisticas', '/api/puntaje', '/api/ranking'] };
