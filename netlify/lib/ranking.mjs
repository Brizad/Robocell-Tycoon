// Ranking público (tabla de puntajes mundial). Lógica pura del servidor: validación, límites de lo posible según el GDD,
// orden, recortes y respuestas. Las rutas están en netlify/functions/estadisticas.mjs (la misma función del contador).
//
//   POST   /api/puntaje   {apodo, puntaje, turno (1-3), piezas, duracion (s de simulación), id (de la partida, aleatorio)}
//   GET    /api/ranking   top 10 histórico, top 10 de los últimos 7 días y las últimas 10 partidas publicadas
//   DELETE /api/puntaje   moderación: cabecera «x-admin-key: <ADMIN_KEY>» y cuerpo {apodo, fecha?}
//
// Se guarda SOLO {apodo, puntaje, turno, piezas, fecha}. Para cumplir «un envío por partida» se guarda además, en una clave
// aparte y vacía, el resumen SHA-256 del id de la partida (un número aleatorio que no identifica a nadie). La IP nunca se guarda.
// No cambia reglas, modelos, puntaje ni el log del juego: solo comprueba que el puntaje enviado sea posible.

import { createHash, timingSafeEqual } from 'node:crypto';
import { esGroseria } from './groserias.mjs';

export const SERVICIO_RANKING = 'robocell-ranking';
export const CLAVE_RANKING = 'ranking';
export const PREFIJO_PARTIDA = 'partidas/';
export const MAX_APODO = 16;
export const MAX_GUARDADOS = 1000; // los más bajos y viejos se recortan; el top nunca se pierde
export const SEMANA_MS = 7 * 86400_000;
export const DURACION_MAXIMA = 6 * 3600; // s de simulación: 6 h de partida (120 turnos perdidos) es más que de sobra

/**
 * Turnos de la Fase 2 tal como los juega el juego (src/config.js: TURNOS_FASE2 y PUNTOS / PUNTOS_FASE2; una prueba comprueba
 * que no se desincronicen). duracion en s; minGanar = mitad del tiempo en que el jugador simulado «experto» (0,8 s por decisión)
 * cumplió la meta en docs/datos/balance_fase2.json (88,6 / 111,2 / 152,8 s), redondeada hacia abajo.
 */
export const TURNOS_RANKING = [
  { meta: 6, duracion: 180, intervaloPedidos: 25, parejas: 0, minGanar: 44 },
  { meta: 8, duracion: 180, intervaloPedidos: 20, parejas: 0, minGanar: 55 },
  { meta: 9, duracion: 180, intervaloPedidos: 18, parejas: 4, minGanar: 76 },
];
export const PUNTOS_RANKING = { pieza: 100, cicloAGV: 40, reparacion: 50, radarVerde: 25, enfriamientoRadar: 20, preventivo: 30, dimensionado: 25 };

/** Entregas de metal que pueden llegar en un turno: una cada `intervalo` s antes del final, más las parejas. */
export function entregasMaximas(t) {
  const n = Math.floor((t.duracion - 1) / t.intervaloPedidos);
  return n + (t.parejas ? Math.floor(n / t.parejas) : 0);
}

/**
 * Máximo razonable de UN intento de turno (cota generosa, documentada en el GDD 19.20): todas las piezas de la meta (el turno
 * termina al cumplirla), un ciclo de carrito por cada entrega posible, una reparación y un cambio preventivo por cada fresado
 * (meta + 2, por si alguno se pierde), el premio del radar cada 20 s y el bono de repuestos bien dimensionados.
 */
export function maximoTurno(t) {
  const P = PUNTOS_RANKING;
  return t.meta * P.pieza + entregasMaximas(t) * P.cicloAGV + (t.meta + 2) * (P.reparacion + P.preventivo)
    + Math.ceil(t.duracion / P.enfriamientoRadar) * P.radarVerde + P.dimensionado;
}

/**
 * Límites de una partida que llegó al turno `turno` en `duracion` s de simulación (suma de los intentos).
 * - Los turnos anteriores se ganaron: al menos sus metas en piezas y su tiempo mínimo realista.
 * - Cada turno perdido dura 180 s, así que caben como mucho floor(duracion / 180) intentos de más, cada uno con el máximo de
 *   ese turno (reintentar conserva el puntaje, regla del GDD) y con meta − 1 piezas (si no, se habría ganado).
 */
export function limitesPartida(turno, duracion) {
  const jugados = TURNOS_RANKING.slice(0, turno);
  const ultimo = jugados.at(-1);
  const extra = Math.floor(duracion / ultimo.duracion);
  return {
    minDuracion: jugados.reduce((s, t) => s + t.minGanar, 0),
    minPiezas: jugados.slice(0, -1).reduce((s, t) => s + t.meta, 0),
    // + 1 por turno ganado: dos piezas pueden terminar en el mismo instante del reloj en que se cumple la meta.
    maxPiezas: jugados.reduce((s, t) => s + t.meta + 1, 0) + extra * (ultimo.meta - 1),
    maxPuntaje: jugados.reduce((s, t) => s + maximoTurno(t), 0) + extra * maximoTurno(ultimo),
    minPuntaje: -99999,
  };
}

/** Apodo limpio (NFC, espacios juntos, sin espacios a los lados) o null si no cumple: 1 a 16 letras, números, espacio o guion. */
export function limpiarApodo(apodo) {
  if (typeof apodo !== 'string') return null;
  const a = apodo.normalize('NFC').replace(/\s+/g, ' ').trim();
  const largo = [...a].length;
  if (largo < 1 || largo > MAX_APODO) return null;
  if (!/^[\p{L}\p{N} -]+$/u.test(a) || !/[\p{L}\p{N}]/u.test(a)) return null;
  return a;
}

const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const CAMPOS = new Set(['apodo', 'puntaje', 'turno', 'piezas', 'duracion', 'id']);

/**
 * Valida POST /api/puntaje (el cuerpo ya parseado).
 * @returns {{ok:true, apodo:string, puntaje:number, turno:number, piezas:number, duracion:number, id:string} |
 *   {ok:false, estado:number, motivo:string, error:string}}
 */
export function validarPuntaje(c) {
  const mal = (motivo, error, estado = 400) => ({ ok: false, estado, motivo, error });
  if (!c || typeof c !== 'object' || Array.isArray(c)) return mal('formato', 'se esperaba un objeto');
  if (Object.keys(c).some((k) => !CAMPOS.has(k))) return mal('formato', 'campo no permitido');
  const apodo = limpiarApodo(c.apodo);
  if (!apodo) return mal('apodo', 'el apodo debe tener de 1 a 16 letras, números, espacios o guiones');
  if (esGroseria(apodo)) return mal('groseria', 'ese apodo no está permitido');
  if (typeof c.id !== 'string' || !/^[A-Za-z0-9_-]{16,64}$/.test(c.id)) return mal('formato', 'id de partida inválido');
  if (!entero(c.turno, 1, TURNOS_RANKING.length)) return mal('imposible', 'turno inválido');
  if (!entero(c.duracion, 1, DURACION_MAXIMA)) return mal('imposible', 'duración inválida');
  if (!Number.isInteger(c.piezas) || !Number.isInteger(c.puntaje)) return mal('imposible', 'puntaje o piezas inválidos');
  const l = limitesPartida(c.turno, c.duracion);
  if (c.duracion < l.minDuracion) return mal('imposible', 'la partida duró demasiado poco para ese turno');
  if (c.piezas < l.minPiezas || c.piezas > l.maxPiezas) return mal('imposible', 'esas piezas no son posibles en ese turno');
  if (c.puntaje < l.minPuntaje || c.puntaje > l.maxPuntaje) return mal('imposible', 'ese puntaje no es posible en ese turno');
  return { ok: true, apodo, puntaje: c.puntaje, turno: c.turno, piezas: c.piezas, duracion: c.duracion, id: c.id };
}

/** Clave aparte que marca un id de partida ya publicado (solo su resumen SHA-256, sin datos). */
export const clavePartida = (id) => `${PREFIJO_PARTIDA}${createHash('sha256').update(`robocell-partida|${id}`).digest('hex')}`;

/** Mayor puntaje primero; a igual puntaje, el que llegó antes. */
export const ordenRanking = (a, b) => b.puntaje - a.puntaje || a.fecha.localeCompare(b.fecha);

export const rankingVacio = () => ({ version: 1, puntajes: [] });

/** Agrega una entrada (solo los 5 campos permitidos) y recorta: si pasa de MAX_GUARDADOS, salen las más bajas de más de 7 días. */
export function agregarPuntaje(datos, entrada, ahora) {
  const d = { version: 1, puntajes: [...(datos?.puntajes ?? [])] };
  const nueva = { apodo: entrada.apodo, puntaje: entrada.puntaje, turno: entrada.turno, piezas: entrada.piezas, fecha: new Date(ahora).toISOString() };
  d.puntajes.push(nueva);
  if (d.puntajes.length > MAX_GUARDADOS) {
    const limite = new Date(ahora - SEMANA_MS).toISOString();
    const recientes = [...d.puntajes].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 10);
    const proteger = new Set([...recientes, ...d.puntajes.filter((p) => p.fecha >= limite)]);
    const recortables = d.puntajes.filter((p) => !proteger.has(p)).sort(ordenRanking);
    let sobran = d.puntajes.length - MAX_GUARDADOS;
    const fuera = new Set();
    for (let i = recortables.length - 1; i >= 0 && sobran > 0; i--, sobran--) fuera.add(recortables[i]);
    d.puntajes = d.puntajes.filter((p) => !fuera.has(p));
    // Si aún sobran (más de 1000 en una semana), salen los más bajos.
    if (d.puntajes.length > MAX_GUARDADOS) d.puntajes = [...d.puntajes].sort(ordenRanking).slice(0, MAX_GUARDADOS);
  }
  // Los empates (mismo puntaje y misma hora) cuentan delante: la nueva llegó al final.
  const puesto = 1 + d.puntajes.filter((p) => p !== nueva && ordenRanking(p, nueva) <= 0).length;
  return { datos: d, entrada: nueva, puesto, total: d.puntajes.length };
}

/** Respuesta de GET /api/ranking. */
export function resumirRanking(datos, ahora) {
  const lista = datos?.puntajes ?? [];
  const limite = new Date(ahora - SEMANA_MS).toISOString();
  const limpia = (p) => ({ apodo: p.apodo, puntaje: p.puntaje, turno: p.turno, piezas: p.piezas, fecha: p.fecha });
  return {
    servicio: SERVICIO_RANKING,
    version: 1,
    generado: ahora,
    total: lista.length,
    historico: [...lista].sort(ordenRanking).slice(0, 10).map(limpia),
    semana: lista.filter((p) => p.fecha >= limite).sort(ordenRanking).slice(0, 10).map(limpia),
    recientes: [...lista].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 10).map(limpia),
  };
}

/** Borrado de moderación: por apodo (todas sus entradas) o por apodo y fecha (una). Devuelve los datos nuevos y cuántas salieron. */
export function borrarPuntajes(datos, { apodo, fecha }) {
  const lista = datos?.puntajes ?? [];
  const igual = (p) => p.apodo.toLowerCase() === apodo.toLowerCase() && (!fecha || p.fecha === fecha);
  const quedan = lista.filter((p) => !igual(p));
  return { datos: { version: 1, puntajes: quedan }, borrados: lista.length - quedan.length };
}

/** Compara la clave de moderación en tiempo constante (sobre resúmenes SHA-256). Sin ADMIN_KEY configurada, nunca. */
export function claveCorrecta(enviada, configurada) {
  if (!configurada || typeof enviada !== 'string' || !enviada) return false;
  const h = (s) => createHash('sha256').update(s).digest();
  return timingSafeEqual(h(enviada), h(configurada));
}
