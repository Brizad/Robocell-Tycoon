// Cliente del contador público (src/contadorPublico.js) y la gráfica del panel «Estadísticas» (src/escenas/panelEstadisticas.js).
// Lo importante: sin /api (ZIP, npm run dev, sin red) nunca lanza, no envía nada más y queda apagado; con el servicio, cuenta
// una visita por navegador por día, frena ráfagas, junta las piezas y nunca envía el nombre del jugador.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ContadorPublico, haceCuanto, textoActividad, respuestaValida, diaLocal, CLAVE_VISITA, TIPOS_EVENTO, MAX_PIEZAS } from '../src/contadorPublico.js';
import { TIPOS } from '../netlify/functions/estadisticas.mjs';

const T0 = new Date(2026, 11, 9, 15, 0, 0).getTime();

const estadisticas = (extra = {}) => ({
  servicio: 'robocell-estadisticas', version: 1, generado: T0,
  totales: { visita: 10, partida_iniciada: 4 }, ultimos30: [{ dia: '2026-12-09', visita: 1, partida_iniciada: 1 }],
  anio: { anio: 2026, visita: 10, partida_iniciada: 4 }, recientes: [], ...extra,
});

const respuesta = (cuerpo, { estado = 200, tipo = 'application/json' } = {}) => ({
  ok: estado >= 200 && estado < 300, status: estado, headers: { get: (h) => (h.toLowerCase() === 'content-type' ? tipo : null) },
  json: async () => (typeof cuerpo === 'string' ? JSON.parse(cuerpo) : cuerpo),
});

class Almacen {
  constructor() { this.m = new Map(); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
}

/** Temporizador manual (las piezas esperan 20 s). */
const temporizador = () => {
  const pendientes = new Map();
  let id = 0;
  return { pendientes, set: (f, ms) => (pendientes.set(++id, f), id), clear: (i) => pendientes.delete(i), correr: () => { for (const [i, f] of [...pendientes]) { pendientes.delete(i); f(); } } };
};

function crear({ servidor = () => respuesta(estadisticas()), protocolo = 'https:', search = '', ahora = () => T0, almacen = new Almacen() } = {}) {
  const envios = [];
  const pedidos = [];
  const fetch = async (url, op = {}) => {
    pedidos.push(url);
    if (op.method === 'POST') {
      envios.push(JSON.parse(op.body));
      return respuesta({ contado: true });
    }
    return servidor(url, op);
  };
  const reloj = temporizador();
  const c = new ContadorPublico({ fetch, almacen, ubicacion: { protocol: protocolo, search }, ahora, temporizador: reloj });
  return { c, envios, pedidos, almacen, reloj };
}

const esperar = () => new Promise((r) => setTimeout(r, 0));

test('los tipos del cliente son los mismos 8 de la función', () => {
  assert.deepEqual(TIPOS_EVENTO, TIPOS);
});

test('desde el ZIP (file://) no se pide nada, no lanza y queda apagado', async () => {
  const { c, pedidos } = crear({ protocolo: 'file:' });
  assert.equal(await c.iniciar(), null);
  assert.equal(c.contar('partida_iniciada', { turno: 1 }), false);
  c.contar('pieza');
  c.vaciarPiezas();
  assert.deepEqual(pedidos, []);
  assert.equal(c.datos, null);
});

test('con npm run dev (llega el index.html) o un servidor estático (404), se apaga en silencio y no envía eventos', async () => {
  for (const servidor of [
    () => respuesta('<!doctype html><html></html>', { tipo: 'text/html' }),
    () => respuesta({ error: 'no' }, { estado: 404 }),
    () => respuesta({ otra: 'cosa' }), // JSON de otro servicio
    () => { throw new TypeError('Failed to fetch'); }, // sin red
  ]) {
    const { c, envios } = crear({ servidor });
    c.contar('partida_iniciada', { turno: 1 }); // queda en espera hasta saber si el servicio existe
    assert.equal(await c.iniciar(), null);
    assert.equal(c.disponible, false);
    c.contar('turno_ganado', { turno: 1 });
    await esperar();
    assert.deepEqual(envios, []);
  }
});

test('con el servicio: carga los datos, cuenta la visita y envía lo que esperaba', async () => {
  const { c, envios, almacen } = crear();
  let avisos = 0;
  c.alCambiar(() => avisos++);
  c.contar('partida_iniciada', { turno: 1 });
  const d = await c.iniciar();
  assert.equal(d.totales.visita, 10);
  await esperar();
  assert.deepEqual(envios, [{ tipo: 'partida_iniciada', turno: 1 }, { tipo: 'visita' }]);
  // La insignia se actualiza sola al contar (10 + 1 visitas, 4 + 1 partidas).
  assert.equal(c.datos.totales.visita, 11);
  assert.equal(c.datos.totales.partida_iniciada, 5);
  assert.equal(c.datos.recientes[0].tipo, 'visita');
  assert.ok(avisos >= 3);
  assert.equal(almacen.getItem(CLAVE_VISITA), diaLocal(new Date(T0)));
});

test('una visita por navegador por día (marca en localStorage)', async () => {
  const almacen = new Almacen();
  let ahora = T0;
  const a = crear({ almacen, ahora: () => ahora });
  await a.c.iniciar();
  await esperar();
  const b = crear({ almacen, ahora: () => ahora }); // otra carga de la página, el mismo día
  await b.c.iniciar();
  await esperar();
  assert.deepEqual(b.envios, []);
  ahora = T0 + 86400_000; // al día siguiente sí
  const c = crear({ almacen, ahora: () => ahora });
  await c.c.iniciar();
  await esperar();
  assert.deepEqual(c.envios, [{ tipo: 'visita' }]);
});

test('una visita que no llegó (sin red) no deja la marca: se vuelve a intentar en la próxima carga', async () => {
  const almacen = new Almacen();
  const a = crear({ almacen, servidor: () => { throw new TypeError('Failed to fetch'); } });
  await a.c.iniciar();
  assert.equal(almacen.getItem(CLAVE_VISITA), null);
});

test('localStorage bloqueado (modo privado): no lanza y cuenta la visita una vez por carga', async () => {
  const roto = { getItem() { throw new Error('bloqueado'); }, setItem() { throw new Error('bloqueado'); } };
  const { c, envios } = crear({ almacen: roto });
  await c.iniciar();
  c.contarVisita();
  await esperar();
  assert.deepEqual(envios, [{ tipo: 'visita' }]);
});

test('ráfagas: el mismo evento (tipo y turno) en menos de 3 s no se envía otra vez', async () => {
  let ahora = T0;
  const { c, envios, almacen } = crear({ ahora: () => ahora });
  almacen.setItem(CLAVE_VISITA, diaLocal(new Date(T0))); // la visita ya se contó hoy
  await c.iniciar();
  assert.equal(c.contar('turno_ganado', { turno: 1 }), true);
  assert.equal(c.contar('turno_ganado', { turno: 1 }), false);
  assert.equal(c.contar('turno_ganado', { turno: 2 }), true); // otro turno
  ahora += 3500;
  assert.equal(c.contar('turno_ganado', { turno: 1 }), true);
  await esperar();
  assert.equal(envios.length, 3);
});

test('las piezas se juntan en un solo envío (cada 20 s, al terminar el turno o al llegar a 50)', async () => {
  const { c, envios, almacen, reloj } = crear();
  almacen.setItem(CLAVE_VISITA, diaLocal(new Date(T0)));
  await c.iniciar();
  for (let i = 0; i < 7; i++) c.contar('pieza');
  await esperar();
  assert.deepEqual(envios, []);
  reloj.correr(); // pasan los 20 s
  await esperar();
  assert.deepEqual(envios, [{ tipo: 'pieza', cantidad: 7 }]);
  c.contar('pieza');
  c.vaciarPiezas(); // fin del turno
  await esperar();
  assert.deepEqual(envios.at(-1), { tipo: 'pieza' });
  for (let i = 0; i < MAX_PIEZAS + 3; i++) c.contar('pieza');
  await esperar();
  assert.deepEqual(envios.at(-1), { tipo: 'pieza', cantidad: MAX_PIEZAS });
  assert.equal(c.piezas, 3);
});

test('nunca se envían nombres ni campos fuera de la lista: tipos desconocidos se ignoran y el turno se limita a 1-3', async () => {
  const { c, envios, almacen } = crear();
  almacen.setItem(CLAVE_VISITA, diaLocal(new Date(T0)));
  await c.iniciar();
  assert.equal(c.contar('hackeo'), false);
  c.contar('deadlock', { turno: 2, nombre: 'Ana' });
  c.contar('turno_perdido', { turno: 7 });
  await esperar();
  assert.deepEqual(envios, [{ tipo: 'deadlock', turno: 2 }, { tipo: 'turno_perdido' }]);
});

test('?contador=0 en la dirección apaga el contador (pruebas automáticas)', async () => {
  const { c, pedidos } = crear({ search: '?intro=0&contador=0' });
  await c.iniciar();
  assert.deepEqual(pedidos, []);
});

test('textos de la actividad reciente y «hace cuánto»', () => {
  assert.equal(textoActividad({ tipo: 'turno_ganado', turno: 2 }), 'alguien ganó el turno 2');
  assert.equal(textoActividad({ tipo: 'deadlock', turno: 3 }), 'alguien cayó en un deadlock en el turno 3');
  assert.equal(textoActividad({ tipo: 'pieza', cantidad: 6 }), 'alguien terminó 6 piezas');
  assert.equal(textoActividad({ tipo: 'tutorial_completo' }), 'alguien completó el tutorial');
  assert.equal(haceCuanto(T0 - 20_000, T0), 'hace un momento');
  assert.equal(haceCuanto(T0 - 5 * 60_000, T0), 'hace 5 min');
  assert.equal(haceCuanto(T0 - 3 * 3600_000, T0), 'hace 3 h');
  assert.equal(haceCuanto(T0 - 86400_000, T0), 'hace 1 día');
  assert.equal(haceCuanto(T0 - 4 * 86400_000, T0), 'hace 4 días');
  assert.equal(respuestaValida(estadisticas()), true);
  assert.equal(respuestaValida({ servicio: 'robocell-estadisticas' }), false);
});

test('gráfica de 30 días: escala redonda, barras dentro del área, visitas y partidas lado a lado sin encimarse', async () => {
  globalThis.Phaser ??= { Scene: class {} }; // el panel no usa Phaser al importarse, pero sus vecinos sí podrían
  const { barrasEstadisticas, topeEje, diaCorto, numero } = await import('../src/escenas/panelEstadisticas.js');
  assert.deepEqual([0, 1, 3, 7, 10, 11, 48, 120].map(topeEje), [1, 1, 5, 10, 10, 20, 50, 200]);
  assert.equal(diaCorto('2026-12-09'), '9 dic');
  assert.equal(numero(1234567), '1.234.567');
  const dias = Array.from({ length: 30 }, (_, i) => ({ dia: `2026-11-${String(i + 1).padStart(2, '0')}`, visita: i % 5, partida_iniciada: i % 3 }));
  dias[29].visita = 17;
  const area = { x: 100, y: 50, ancho: 300, alto: 150 };
  const g = barrasEstadisticas(dias, area);
  assert.equal(g.tope, 20);
  assert.equal(g.barras.length, 30);
  g.barras.forEach((b, i) => {
    for (const r of [b.visita, b.partida]) {
      assert.ok(r.x >= area.x - 0.001 && r.x + r.ancho <= area.x + area.ancho + 0.001 && r.y >= area.y && r.y + r.alto <= area.y + area.alto + 0.001);
    }
    assert.ok(b.visita.x + b.visita.ancho < b.partida.x, 'visitas a la izquierda, partidas a la derecha');
    if (i > 0) assert.ok(g.barras[i - 1].partida.x + g.barras[i - 1].partida.ancho + 2 < b.visita.x, 'un hueco entre días');
  });
  assert.equal(Math.round(g.barras[29].visita.alto), Math.round((150 * 17) / 20));
  assert.equal(g.barras[0].visita.alto, 0); // día sin visitas: sin barra
  // Con todo en cero no divide entre cero.
  assert.equal(barrasEstadisticas([{ dia: 'x' }], area).barras[0].visita.alto, 0);
});
