// Cliente del ranking público (src/rankingPublico.js) y filas del panel (src/escenas/panelRanking.js): sin /api queda oculto y
// nunca lanza; al publicar envía solo los 6 campos; el apodo se valida igual que en el servidor; medallas y apodos propios.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RankingPublico, limpiarApodo, apodoSugerido, datosPublicacion, idPartidaAleatorio, mensajeError, CLAVE_APODOS,
} from '../src/rankingPublico.js';
import { limpiarApodo as limpiarServidor, validarPuntaje } from '../netlify/lib/ranking.mjs';

const RANKING = {
  servicio: 'robocell-ranking', version: 1, total: 4,
  historico: [
    { apodo: 'Beto', puntaje: 4200, turno: 3, piezas: 25, fecha: '2026-12-01T10:00:00.000Z' },
    { apodo: 'Ana', puntaje: 3000, turno: 3, piezas: 23, fecha: '2026-12-08T10:00:00.000Z' },
    { apodo: 'Caro', puntaje: 1500, turno: 2, piezas: 10, fecha: '2026-12-09T10:00:00.000Z' },
    { apodo: 'Dani', puntaje: -120, turno: 1, piezas: 1, fecha: '2026-12-09T19:55:00.000Z' },
  ],
  semana: [], recientes: [],
};
RANKING.semana = RANKING.historico.slice(1);
RANKING.recientes = [...RANKING.historico].reverse();

const respuesta = (cuerpo, { estado = 200, tipo = 'application/json' } = {}) => ({
  ok: estado >= 200 && estado < 300, status: estado, headers: { get: (h) => (h.toLowerCase() === 'content-type' ? tipo : null) },
  json: async () => (typeof cuerpo === 'string' ? JSON.parse(cuerpo) : cuerpo),
});
class Almacen {
  constructor() { this.m = new Map(); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
}

function crear({ servidor = () => respuesta(RANKING), alPublicar = () => respuesta({ publicado: true, puesto: 2, total: 5 }), protocolo = 'https:', search = '' } = {}) {
  const enviados = [];
  const pedidos = [];
  const fetch = async (url, op = {}) => {
    pedidos.push(url);
    if (op.method === 'POST') {
      enviados.push(JSON.parse(op.body));
      return alPublicar(JSON.parse(op.body));
    }
    return servidor(url);
  };
  const r = new RankingPublico({ fetch, almacen: new Almacen(), ubicacion: { protocol: protocolo, search } });
  return { r, enviados, pedidos };
}

const partida = () => ({
  turno: 2, idRanking: 'a'.repeat(32),
  historial: [{ turno: 1, piezas: 6, tiempo: 95.4 }, { turno: 2, piezas: 8, tiempo: 130.2 }, { turno: 3, piezas: 5, tiempo: 180 }],
});

test('el apodo se valida igual en el juego y en el servidor', () => {
  for (const a of ['Ana', '  José   Pérez-2 ', 'Ñandú', '', '   ', 'Ana!', 'a_b', '12345678901234567', '<b>', 'x-y z', '😀']) {
    assert.equal(limpiarApodo(a), limpiarServidor(a), JSON.stringify(a));
  }
  assert.equal(apodoSugerido('Ana_María!!'), 'AnaMaría');
  assert.equal(apodoSugerido('Un nombre muy muy largo'), 'Un nombre muy mu');
  assert.equal(apodoSugerido(null), '');
});

test('datos que se publican: puntaje, turno alcanzado, piezas y segundos de TODOS los intentos, y el id de la partida', () => {
  const d = datosPublicacion(partida(), { puntaje: 2350 }, 'Ana');
  assert.deepEqual(d, { apodo: 'Ana', puntaje: 2350, turno: 3, piezas: 19, duracion: 406, id: 'a'.repeat(32) });
  assert.equal(validarPuntaje(d).ok, true, 'una partida real pasa la validación del servidor');
});

test('id de partida aleatorio: 32 hexadecimales, distintos, y aceptados por el servidor', () => {
  const a = idPartidaAleatorio();
  const b = idPartidaAleatorio();
  assert.match(a, /^[0-9a-f]{32}$/);
  assert.notEqual(a, b);
  assert.match(idPartidaAleatorio(null), /^[0-9a-f]{32}$/); // sin crypto: generador con semilla
});

test('sin /api (ZIP, npm run dev, 404, otro JSON o sin red): oculto, sin lanzar y sin publicar', async () => {
  for (const op of [
    { protocolo: 'file:' },
    { search: '?ranking=0' },
    { search: '?contador=0' },
    { servidor: () => respuesta('<!doctype html>', { tipo: 'text/html' }) },
    { servidor: () => respuesta({ error: 'no' }, { estado: 404 }) },
    { servidor: () => respuesta({ servicio: 'otro' }) },
    { servidor: () => { throw new TypeError('Failed to fetch'); } },
  ]) {
    const { r, enviados } = crear(op);
    assert.equal(await r.cargar(), null);
    assert.equal(r.disponible, false);
    const p = await r.publicar(datosPublicacion(partida(), { puntaje: 100 }, 'Ana'));
    assert.equal(p.ok, false);
    assert.deepEqual(enviados, []);
  }
});

test('con el servicio: carga la tabla y publica solo los 6 campos; recuerda el apodo para resaltarlo', async () => {
  const { r, enviados } = crear();
  assert.equal((await r.cargar()).historico[0].apodo, 'Beto');
  assert.equal(r.disponible, true);
  const p = await r.publicar(datosPublicacion(partida(), { puntaje: 2350 }, '  Ana  '));
  assert.deepEqual(p, { ok: true, puesto: 2, total: 5 });
  assert.deepEqual(Object.keys(enviados[0]).sort(), ['apodo', 'duracion', 'id', 'piezas', 'puntaje', 'turno']);
  assert.equal(enviados[0].apodo, 'Ana');
  assert.deepEqual(r.apodosPropios(), ['Ana']);
  assert.ok(r.almacen.getItem(CLAVE_APODOS).includes('Ana'));
});

test('errores del servidor llegan como mensajes para el jugador (sin mostrar la lista de groserías)', async () => {
  for (const [estado, cuerpo, motivo] of [
    [400, { publicado: false, motivo: 'groseria' }, 'groseria'],
    [400, { publicado: false, motivo: 'imposible' }, 'imposible'],
    [409, { publicado: false, motivo: 'repetido' }, 'repetido'],
    [429, { publicado: false, motivo: 'rafaga' }, 'rafaga'],
    [500, 'no es json', 'red'],
  ]) {
    const { r } = crear({ alPublicar: () => ({ ...respuesta(cuerpo, { estado }), json: async () => (typeof cuerpo === 'string' ? JSON.parse(cuerpo) : cuerpo) }) });
    await r.cargar();
    const p = await r.publicar(datosPublicacion(partida(), { puntaje: 100 }, 'Ana'));
    assert.equal(p.ok, false);
    assert.equal(p.motivo, motivo);
    assert.equal(p.error, mensajeError(motivo));
  }
  assert.equal(mensajeError('groseria'), 'Ese apodo no está permitido. Prueba con otro.');
  // Un apodo inválido ni siquiera se envía.
  const { r, enviados } = crear();
  await r.cargar();
  assert.equal((await r.publicar({ ...datosPublicacion(partida(), { puntaje: 1 }, 'x'), apodo: 'Ana!' })).motivo, 'apodo');
  assert.deepEqual(enviados, []);
});

test('filas del panel: medallas para los 3 primeros, número para el resto, «hace…» en Recientes y mis apodos resaltados', async () => {
  globalThis.Phaser ??= { Scene: class {} };
  const { filasRanking, MEDALLAS } = await import('../src/escenas/panelRanking.js');
  const ahora = Date.parse('2026-12-09T20:00:00.000Z');
  const h = filasRanking(RANKING, 'historico', ['ana'], ahora);
  assert.deepEqual(h.map((f) => f.puesto), [...MEDALLAS, '4.']);
  assert.deepEqual(h.map((f) => f.propio), [false, true, false, false]);
  assert.equal(h[0].puntaje, '4.200');
  assert.equal(h[3].puntaje, '-120');
  assert.equal(h[0].cuando, '1 dic');
  const rec = filasRanking(RANKING, 'recientes', [], ahora);
  assert.deepEqual(rec.map((f) => f.puesto), ['1.', '2.', '3.', '4.']);
  assert.equal(rec[0].cuando, 'hace 5 min');
  assert.deepEqual(filasRanking(null, 'semana', []), []);
});
