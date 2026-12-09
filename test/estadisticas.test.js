// Contador público (netlify/functions/estadisticas.mjs): eventos válidos e inválidos, conteo por día y por mes, actividad reciente
// sin datos personales, freno de ráfagas y escritura condicional. Con un almacenamiento simulado (la interfaz de Netlify Blobs).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  crearManejador, validarEvento, aplicarEvento, resumir, fechaLocal, Rafagas, registrar, TIPOS, MAX_RECIENTES, MAX_CUERPO, CLAVE, SERVICIO, config,
} from '../netlify/functions/estadisticas.mjs';

/** Almacén en memoria con ETag, como Netlify Blobs (get, getWithMetadata y setJSON con onlyIfMatch / onlyIfNew). */
class AlmacenSimulado {
  constructor() {
    this.datos = new Map();
    this.version = 0;
    this.escrituras = 0;
  }
  async get(clave) {
    const e = this.datos.get(clave);
    return e ? structuredClone(e.valor) : null;
  }
  async getWithMetadata(clave) {
    const e = this.datos.get(clave);
    return e ? { data: structuredClone(e.valor), etag: e.etag, metadata: {} } : null;
  }
  async setJSON(clave, valor, { onlyIfMatch, onlyIfNew } = {}) {
    const e = this.datos.get(clave);
    if (onlyIfNew && e) return { modified: false };
    if (onlyIfMatch && (!e || e.etag !== onlyIfMatch)) return { modified: false };
    const etag = `"${++this.version}"`;
    this.datos.set(clave, { valor: JSON.parse(JSON.stringify(valor)), etag });
    this.escrituras++;
    return { modified: true, etag };
  }
}

// 9 de diciembre de 2026, 15:00 en Colombia (20:00 UTC).
const T0 = Date.UTC(2026, 11, 9, 20, 0, 0);
const DIA = 86400_000;

function servidor({ ahora = () => T0, rafagas = new Rafagas() } = {}) {
  const almacen = new AlmacenSimulado();
  const manejar = crearManejador({ obtenerAlmacen: () => almacen, ahora, rafagas });
  const post = (cuerpo, ip = '1.1.1.1') => manejar(new Request('https://robocell.example/api/evento', {
    method: 'POST', body: typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo), headers: { 'content-type': 'application/json' },
  }), { ip });
  const get = async () => (await manejar(new Request('https://robocell.example/api/estadisticas'), {})).json();
  return { almacen, manejar, post, get };
}

test('las rutas de la función: contador (/api/evento, /api/estadisticas) y ranking (/api/puntaje, /api/ranking)', () => {
  assert.deepEqual(config.path, ['/api/evento', '/api/estadisticas', '/api/puntaje', '/api/ranking']);
});

test('los 8 tipos de la lista cerrada se aceptan', () => {
  assert.deepEqual(TIPOS, ['visita', 'partida_iniciada', 'turno_ganado', 'turno_perdido', 'deadlock', 'pieza', 'tutorial_completo', 'log_exportado']);
  for (const tipo of TIPOS) assert.equal(validarEvento(JSON.stringify({ tipo })).ok, true, tipo);
  assert.deepEqual(validarEvento('{"tipo":"turno_ganado","turno":2}').evento, { tipo: 'turno_ganado', turno: 2, cantidad: 1 });
  assert.deepEqual(validarEvento('{"tipo":"pieza","cantidad":7}').evento, { tipo: 'pieza', turno: null, cantidad: 7 });
});

test('se rechaza todo lo demás: otro tipo, campos extra (nombres), turno o cantidad fuera de rango, JSON roto y cuerpo grande', () => {
  const malos = [
    '', 'nada', '[]', 'null', '"visita"', '{}', '{"tipo":"hackeo"}', '{"tipo":"VISITA"}', '{"tipo":"visita","nombre":"Ana"}',
    '{"tipo":"visita","ip":"1.2.3.4"}', '{"tipo":"turno_ganado","turno":4}', '{"tipo":"turno_ganado","turno":0}',
    '{"tipo":"turno_ganado","turno":"2"}', '{"tipo":"visita","turno":1}', '{"tipo":"pieza","cantidad":51}', '{"tipo":"pieza","cantidad":0}',
    '{"tipo":"pieza","cantidad":1.5}', '{"tipo":"visita","cantidad":3}', '{"tipo":["visita"]}', '{"tipo":"__proto__"}',
    JSON.stringify({ tipo: 'visita', relleno: 'x'.repeat(MAX_CUERPO) }),
  ];
  for (const m of malos) assert.equal(validarEvento(m).ok, false, m);
  assert.equal(validarEvento('x'.repeat(MAX_CUERPO + 1)).estado, 413);
});

test('POST válido suma; POST inválido responde 400 y no escribe nada', async () => {
  const s = servidor();
  let r = await s.post({ tipo: 'hackeo' });
  assert.equal(r.status, 400);
  r = await s.post('{"tipo":"visita","nombre":"Ana"}');
  assert.equal(r.status, 400);
  assert.equal(s.almacen.escrituras, 0);
  r = await s.post({ tipo: 'visita' });
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { contado: true, tipo: 'visita', total: 1 });
  assert.equal(s.almacen.escrituras, 1);
});

test('métodos y rutas equivocados: 405 y 404', async () => {
  const s = servidor();
  assert.equal((await s.manejar(new Request('https://x/api/evento'))).status, 405);
  assert.equal((await s.manejar(new Request('https://x/api/estadisticas', { method: 'POST', body: '{}' }))).status, 405);
  assert.equal((await s.manejar(new Request('https://x/api/otra'))).status, 404);
  const grande = await s.manejar(new Request('https://x/api/evento', { method: 'POST', body: 'x'.repeat(2000), headers: { 'content-length': '2000' } }), {});
  assert.equal(grande.status, 413);
});

test('el día y el mes se cuentan en la hora de Colombia (UTC-5)', () => {
  assert.deepEqual(fechaLocal(T0), { dia: '2026-12-09', mes: '2026-12', anio: '2026' });
  // 1 de enero de 2027 a las 03:00 UTC todavía es 31 de diciembre de 2026 en Colombia.
  assert.deepEqual(fechaLocal(Date.UTC(2027, 0, 1, 3)), { dia: '2026-12-31', mes: '2026-12', anio: '2026' });
  assert.deepEqual(fechaLocal(Date.UTC(2027, 0, 1, 5)), { dia: '2027-01-01', mes: '2027-01', anio: '2027' });
});

test('conteo por día y por mes: totales históricos, cada día por separado y el mes suma sus días', async () => {
  let ahora = T0;
  const s = servidor({ ahora: () => ahora, rafagas: new Rafagas({ intervaloMs: 0, intervaloVisitaMs: 0 }) });
  // Hoy: 2 visitas, 1 partida y 5 piezas en un envío; ayer: 1 visita; el mes pasado: 1 visita y 1 deadlock.
  await s.post({ tipo: 'visita' }, 'a');
  await s.post({ tipo: 'visita' }, 'b');
  await s.post({ tipo: 'partida_iniciada', turno: 1 });
  await s.post({ tipo: 'pieza', cantidad: 5 });
  ahora = T0 - DIA;
  await s.post({ tipo: 'visita' }, 'c');
  ahora = Date.UTC(2026, 10, 15, 15);
  await s.post({ tipo: 'visita' }, 'd');
  await s.post({ tipo: 'deadlock', turno: 2 });
  const d = s.almacen.datos.get(CLAVE).valor;
  assert.equal(d.totales.visita, 4);
  assert.equal(d.totales.pieza, 5);
  assert.equal(d.dias['2026-12-09'].visita, 2);
  assert.equal(d.dias['2026-12-08'].visita, 1);
  assert.equal(d.dias['2026-11-15'].visita, 1);
  assert.equal(d.meses['2026-12'].visita, 3);
  assert.equal(d.meses['2026-11'].visita, 1);
  assert.equal(d.meses['2026-11'].deadlock, 1);

  ahora = T0;
  const r = await s.get();
  assert.equal(r.servicio, SERVICIO);
  assert.equal(r.totales.visita, 4);
  assert.equal(r.ultimos30.length, 30);
  assert.equal(r.ultimos30.at(-1).dia, '2026-12-09');
  assert.equal(r.ultimos30.at(-1).visita, 2);
  assert.equal(r.ultimos30.at(-2).visita, 1);
  assert.equal(r.ultimos30[0].dia, '2026-11-10');
  assert.equal(r.ultimos30.find((x) => x.dia === '2026-11-15').visita, 1);
  assert.deepEqual(r.anio, { anio: 2026, visita: 4, partida_iniciada: 1, turno_ganado: 0, turno_perdido: 0, deadlock: 1, pieza: 5, tutorial_completo: 0, log_exportado: 0 });
});

test('el resumen del año solo suma los meses del año actual', () => {
  let d = aplicarEvento(null, { tipo: 'turno_ganado', turno: 1, cantidad: 1 }, Date.UTC(2025, 5, 1));
  d = aplicarEvento(d, { tipo: 'turno_ganado', turno: 3, cantidad: 1 }, T0);
  const r = resumir(d, T0);
  assert.equal(r.totales.turno_ganado, 2);
  assert.equal(r.anio.turno_ganado, 1);
  assert.equal(resumir(d, Date.UTC(2025, 6, 1)).anio.turno_ganado, 1);
});

test('actividad reciente: las últimas 20, la más nueva primero, solo tipo, hora y turno (sin nombres ni IP)', () => {
  let d = null;
  for (let i = 0; i < 25; i++) d = aplicarEvento(d, { tipo: i % 2 ? 'turno_ganado' : 'visita', turno: i % 2 ? 2 : null, cantidad: 1 }, T0 + i * 1000);
  assert.equal(d.recientes.length, MAX_RECIENTES);
  assert.deepEqual(d.recientes[0], { tipo: 'visita', t: T0 + 24000 });
  assert.deepEqual(d.recientes[1], { tipo: 'turno_ganado', t: T0 + 23000, turno: 2 });
  for (const a of d.recientes) assert.deepEqual(Object.keys(a).filter((k) => !['tipo', 't', 'turno'].includes(k)), []);
  assert.ok(!JSON.stringify(d).includes('1.1.1.1'));
});

test('no se guarda la IP en el almacén', async () => {
  const s = servidor();
  await s.post({ tipo: 'visita' }, '203.0.113.77');
  await s.post({ tipo: 'log_exportado' }, '203.0.113.77');
  const texto = JSON.stringify([...s.almacen.datos.values()]);
  assert.ok(!texto.includes('203.0.113'));
  assert.ok(!texto.includes(Rafagas.resumen('203.0.113.77')));
});

test('solo se guardan los últimos 400 días; los meses quedan', () => {
  let d = null;
  for (let i = 0; i < 410; i++) d = aplicarEvento(d, { tipo: 'visita', turno: null, cantidad: 1 }, T0 - (409 - i) * DIA);
  assert.equal(Object.keys(d.dias).length, 400);
  assert.equal(d.totales.visita, 410);
  assert.equal(Object.values(d.meses).reduce((a, m) => a + m.visita, 0), 410);
});

test('ráfagas: el mismo evento desde la misma IP en 2 s no cuenta otra vez; la visita, una por minuto; otra IP sí cuenta', async () => {
  let ahora = T0;
  const s = servidor({ ahora: () => ahora });
  assert.equal((await s.post({ tipo: 'turno_ganado', turno: 1 })).status, 200);
  assert.equal((await s.post({ tipo: 'turno_ganado', turno: 1 })).status, 429);
  assert.equal((await s.post({ tipo: 'turno_ganado', turno: 1 }, '2.2.2.2')).status, 200);
  assert.equal((await s.post({ tipo: 'deadlock' })).status, 200); // otro tipo
  ahora += 2500;
  assert.equal((await s.post({ tipo: 'turno_ganado', turno: 2 })).status, 200);
  assert.equal((await s.post({ tipo: 'visita' })).status, 200);
  ahora += 30_000;
  assert.equal((await s.post({ tipo: 'visita' })).status, 429);
  ahora += 31_000;
  assert.equal((await s.post({ tipo: 'visita' })).status, 200);
  assert.equal((await s.get()).totales.turno_ganado, 3);
});

test('ráfagas: tope de eventos por IP en la ventana de 10 minutos', () => {
  const r = new Rafagas({ intervaloMs: 0, maximo: 5 });
  const permitidos = Array.from({ length: 8 }, (_, i) => r.permitir('9.9.9.9', 'pieza', T0 + i)).filter(Boolean).length;
  assert.equal(permitidos, 5);
  assert.equal(r.permitir('9.9.9.9', 'pieza', T0 + 10 * 60_000 + 1), true);
});

test('escritura condicional: si otro evento escribió en medio, se reintenta y no se pierde ningún conteo', async () => {
  const almacen = new AlmacenSimulado();
  // Simula una carrera: la primera escritura de cada evento encuentra un ETag viejo.
  const original = almacen.setJSON.bind(almacen);
  let choques = 0;
  almacen.setJSON = async (clave, valor, op) => {
    if (choques < 3 && op.onlyIfMatch) {
      choques++;
      await original(clave, almacen.datos.get(clave).valor, { onlyIfMatch: almacen.datos.get(clave).etag }); // «otro» escribió
      return { modified: false };
    }
    return original(clave, valor, op);
  };
  for (let i = 0; i < 4; i++) await registrar(almacen, { tipo: 'visita', turno: null, cantidad: 1 }, T0);
  assert.equal(choques, 3);
  assert.equal(almacen.datos.get(CLAVE).valor.totales.visita, 4);
});

test('GET sin datos todavía: todo en cero, 30 días y sin actividad', async () => {
  const r = await servidor().get();
  assert.equal(r.servicio, SERVICIO);
  assert.equal(r.totales.visita, 0);
  assert.equal(r.ultimos30.length, 30);
  assert.deepEqual(r.recientes, []);
});

test('si el almacén falla, responde 500 sin romperse', async () => {
  const manejar = crearManejador({ obtenerAlmacen: () => { throw new Error('sin Blobs'); } });
  const original = console.error;
  console.error = () => {};
  try {
    const r = await manejar(new Request('https://x/api/estadisticas'));
    assert.equal(r.status, 500);
  } finally {
    console.error = original;
  }
});
