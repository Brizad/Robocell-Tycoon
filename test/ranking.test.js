// Ranking público (netlify/lib/ranking.mjs y las rutas en netlify/functions/estadisticas.mjs) con un almacén simulado:
// envíos válidos, apodo grosero, puntaje imposible, envío repetido, ráfagas, borrado con y sin clave, y que solo se guarden
// apodo, puntaje, turno, piezas y fecha.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { crearManejador, Rafagas } from '../netlify/functions/estadisticas.mjs';
import {
  validarPuntaje, limitesPartida, maximoTurno, entregasMaximas, limpiarApodo, agregarPuntaje, resumirRanking, TURNOS_RANKING,
  PUNTOS_RANKING, MAX_GUARDADOS, CLAVE_RANKING, SERVICIO_RANKING, clavePartida,
} from '../netlify/lib/ranking.mjs';
import { esGroseria } from '../netlify/lib/groserias.mjs';
import { TURNOS_FASE2, PUNTOS, PUNTOS_FASE2, ENFRIAMIENTO_RADAR } from '../src/config.js';

class AlmacenSimulado {
  constructor() { this.datos = new Map(); this.v = 0; }
  async get(k) { const e = this.datos.get(k); return e ? structuredClone(e.valor) : null; }
  async getWithMetadata(k) { const e = this.datos.get(k); return e ? { data: structuredClone(e.valor), etag: e.etag } : null; }
  async setJSON(k, valor, { onlyIfMatch, onlyIfNew } = {}) {
    const e = this.datos.get(k);
    if ((onlyIfNew && e) || (onlyIfMatch && (!e || e.etag !== onlyIfMatch))) return { modified: false };
    this.datos.set(k, { valor: JSON.parse(JSON.stringify(valor)), etag: String(++this.v) });
    return { modified: true };
  }
}

const T0 = Date.UTC(2026, 11, 9, 20);
const DIA = 86400_000;
let contadorId = 0;
const nuevoId = () => `partida${String(++contadorId).padStart(12, '0')}abc`;
// Partida que ganó los 3 turnos: 6 + 8 + 9 piezas en 400 s de simulación.
const valida = (extra = {}) => ({ apodo: 'Ana', puntaje: 3000, turno: 3, piezas: 23, duracion: 400, id: nuevoId(), ...extra });

function servidor({ ahora = () => T0, clave = 'clave-secreta-de-prueba', rafagasPuntaje = new Rafagas({ intervaloMs: 0, maximo: 1000 }), rafagasAdmin } = {}) {
  const almacen = new AlmacenSimulado();
  const manejar = crearManejador({ obtenerAlmacen: () => almacen, ahora, rafagasPuntaje, ...(rafagasAdmin ? { rafagasAdmin } : {}), claveAdmin: () => clave });
  const pedir = async (ruta, { metodo = 'GET', cuerpo, cabeceras = {}, ip = '10.0.0.1' } = {}) => {
    const r = await manejar(new Request(`https://robocell.example${ruta}`, {
      method: metodo, headers: { 'content-type': 'application/json', ...cabeceras },
      body: cuerpo === undefined ? undefined : typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo),
    }), { ip });
    return { estado: r.status, cuerpo: await r.json() };
  };
  return {
    almacen,
    publicar: (c, ip) => pedir('/api/puntaje', { metodo: 'POST', cuerpo: c, ip }),
    ranking: async () => (await pedir('/api/ranking')).cuerpo,
    borrar: (c, cabeceras, ip) => pedir('/api/puntaje', { metodo: 'DELETE', cuerpo: c, cabeceras, ip }),
    guardados: () => almacen.datos.get(CLAVE_RANKING)?.valor.puntajes ?? [],
  };
}

test('los turnos y puntos del ranking son los del juego (src/config.js)', () => {
  assert.equal(TURNOS_RANKING.length, TURNOS_FASE2.length);
  TURNOS_RANKING.forEach((t, i) => {
    const j = TURNOS_FASE2[i];
    assert.equal(t.meta, j.meta, `meta del turno ${i + 1}`);
    assert.equal(t.duracion, j.duracion);
    assert.equal(t.intervaloPedidos, j.intervaloPedidos);
    assert.equal(t.parejas, j.parejas ?? 0);
  });
  assert.equal(PUNTOS_RANKING.pieza, PUNTOS.pieza);
  assert.equal(PUNTOS_RANKING.cicloAGV, PUNTOS.cicloAGV);
  assert.equal(PUNTOS_RANKING.reparacion, PUNTOS.reparacion);
  assert.equal(PUNTOS_RANKING.radarVerde, PUNTOS.radarVerde);
  assert.equal(PUNTOS_RANKING.enfriamientoRadar, ENFRIAMIENTO_RADAR);
  assert.equal(PUNTOS_RANKING.preventivo, PUNTOS_FASE2.preventivo);
  assert.equal(PUNTOS_RANKING.dimensionado, PUNTOS_FASE2.dimensionado);
});

test('máximo razonable por turno (GDD 19.20): 1770, 2170 y 2470, por encima de lo que logra el jugador simulado experto', () => {
  assert.deepEqual(TURNOS_RANKING.map(entregasMaximas), [7, 8, 11]);
  assert.deepEqual(TURNOS_RANKING.map(maximoTurno), [1770, 2170, 2470]);
  // docs/datos/balance_fase2.json: turnos completos de 180 s (sin parar en la meta), con más piezas que la meta.
  const balance = JSON.parse(fs.readFileSync(new URL('../docs/datos/balance_fase2.json', import.meta.url), 'utf8'));
  for (const b of balance) assert.ok(b.puntaje <= maximoTurno(TURNOS_RANKING[b.turno - 1]), `${b.jugador} turno ${b.turno}: ${b.puntaje}`);
  for (const b of balance.filter((x) => x.tiempoAlGanar > 0)) assert.ok(b.tiempoAlGanar >= TURNOS_RANKING[b.turno - 1].minGanar * 2, 'el mínimo es la mitad del experto');
});

test('límites de una partida: duración mínima, piezas de los turnos ganados y turnos perdidos de más', () => {
  assert.deepEqual(limitesPartida(1, 60), { minDuracion: 44, minPiezas: 0, maxPiezas: 7, maxPuntaje: 1770, minPuntaje: -99999 });
  const l3 = limitesPartida(3, 400); // 2 intentos de 180 s de más caben en 400 s
  assert.equal(l3.minDuracion, 44 + 55 + 76);
  assert.equal(l3.minPiezas, 6 + 8);
  assert.equal(l3.maxPiezas, 7 + 9 + 10 + 2 * 8);
  assert.equal(l3.maxPuntaje, 1770 + 2170 + 2470 + 2 * 2470);
});

test('envío válido: se acepta y el apodo se limpia', () => {
  const v = validarPuntaje(valida({ apodo: '  José   Pérez-2 ' }));
  assert.equal(v.ok, true);
  assert.equal(v.apodo, 'José Pérez-2');
  for (const a of ['Ana', 'Ñandú', 'x', 'Equipo 2', 'a-b', '1234567890123456']) assert.equal(limpiarApodo(a), a, a);
  for (const a of ['', '   ', '-', 'Ana!', 'a_b', '<script>', '12345678901234567', 'Ana.Pérez', 'emoji😀']) assert.equal(limpiarApodo(a), null, a);
});

test('apodo grosero: se rechaza (también con números, mayúsculas, separadores o letras repetidas) y los nombres normales pasan', () => {
  for (const a of ['puta', 'Hijueputa', 'mi3rda', 'P-U-T-A', 'pendejo123', 'MALPARIDO', 'Puuuta', 'h1jueput4', 'gonorrea', 'coño']) {
    assert.equal(esGroseria(a), true, a);
    assert.equal(validarPuntaje(valida({ apodo: a })).motivo, 'groseria', a);
  }
  for (const a of ['Computadora', 'Penélope', 'Maricela', 'Cono', 'Forrest', 'Disputas', 'Brayan', 'Zorro', 'Pepe', 'Ana-Pérez 2']) {
    assert.equal(esGroseria(a), false, a);
  }
});

test('puntaje, piezas o duración imposibles para ese turno: se rechazan', () => {
  const casos = [
    { puntaje: 1771, turno: 1, piezas: 3, duracion: 100 }, // más que el máximo de un solo turno 1
    { puntaje: 6411, turno: 3, piezas: 23, duracion: 179 }, // 1770 + 2170 + 2470 + 1: sin tiempo para turnos de más
    { puntaje: 1000, turno: 2, piezas: 3, duracion: 300 }, // llegó al turno 2 sin las 6 piezas del turno 1
    { puntaje: 1000, turno: 1, piezas: 8, duracion: 100 }, // 8 piezas en un intento del turno 1 (meta 6)
    { puntaje: 500, turno: 3, piezas: 23, duracion: 120 }, // menos que el mínimo realista (175 s)
    { puntaje: 500, turno: 4, piezas: 23, duracion: 500 },
    { puntaje: 500, turno: 0, piezas: 0, duracion: 500 },
    { puntaje: 500.5, turno: 1, piezas: 3, duracion: 100 },
    { puntaje: 500, turno: 1, piezas: 3, duracion: 99999 }, // más de 6 h de simulación
    { puntaje: -100000, turno: 1, piezas: 0, duracion: 180 },
  ];
  for (const c of casos) assert.equal(validarPuntaje(valida(c)).ok, false, JSON.stringify(c));
  assert.equal(validarPuntaje(valida({ puntaje: 6410, turno: 3, piezas: 26, duracion: 179 })).ok, true, 'justo en el máximo');
  assert.equal(validarPuntaje(valida({ puntaje: -350, turno: 1, piezas: 2, duracion: 180 })).ok, true, 'un puntaje negativo real también vale');
});

test('formato: campos extra, id de partida inválido o cuerpo grande se rechazan', async () => {
  assert.equal(validarPuntaje({ ...valida(), ip: '1.2.3.4' }).ok, false);
  assert.equal(validarPuntaje({ ...valida(), email: 'a@b.c' }).ok, false);
  assert.equal(validarPuntaje(valida({ id: 'corto' })).ok, false);
  assert.equal(validarPuntaje(valida({ id: 'x'.repeat(65) })).ok, false);
  assert.equal(validarPuntaje(null).ok, false);
  assert.equal(validarPuntaje([]).ok, false);
  const s = servidor();
  assert.equal((await s.publicar('no es json')).estado, 400);
  assert.equal((await s.publicar(JSON.stringify({ ...valida(), apodo: 'a'.repeat(600) }))).estado, 413);
  assert.deepEqual(s.guardados(), []);
});

test('POST /api/puntaje válido: responde el puesto y guarda SOLO apodo, puntaje, turno, piezas y fecha', async () => {
  const s = servidor();
  let r = await s.publicar(valida({ apodo: 'Ana', puntaje: 3000 }));
  assert.equal(r.estado, 200);
  assert.equal(r.cuerpo.publicado, true);
  assert.equal(r.cuerpo.puesto, 1);
  r = await s.publicar(valida({ apodo: 'Beto', puntaje: 4000 }));
  assert.equal(r.cuerpo.puesto, 1);
  r = await s.publicar(valida({ apodo: 'Caro', puntaje: 2000 }));
  assert.equal(r.cuerpo.puesto, 3);
  assert.equal(r.cuerpo.total, 3);
  r = await s.publicar(valida({ apodo: 'Dani', puntaje: 3000 })); // empate con Ana: queda después (llegó más tarde)
  assert.equal(r.cuerpo.puesto, 3);
  for (const p of s.guardados()) assert.deepEqual(Object.keys(p).sort(), ['apodo', 'fecha', 'piezas', 'puntaje', 'turno']);
  const todo = JSON.stringify([...s.almacen.datos.entries()]);
  assert.ok(!todo.includes('10.0.0.1'), 'sin IP');
  assert.ok(!todo.includes('partida0000'), 'sin el id de la partida (solo su resumen, en una clave aparte)');
  assert.ok(!todo.includes('"duracion"'), 'sin la duración');
});

test('envío repetido (mismo id de partida): 409 y no se guarda dos veces', async () => {
  const s = servidor();
  const c = valida();
  assert.equal((await s.publicar(c)).estado, 200);
  const otra = await s.publicar({ ...c, apodo: 'Otro', puntaje: 100 });
  assert.equal(otra.estado, 409);
  assert.equal(otra.cuerpo.motivo, 'repetido');
  assert.equal(s.guardados().length, 1);
  assert.ok(s.almacen.datos.has(clavePartida(c.id)));
});

test('apodo grosero y puntaje imposible por la API: 400 con su motivo y nada guardado', async () => {
  const s = servidor();
  const g = await s.publicar(valida({ apodo: 'malparido' }));
  assert.equal(g.estado, 400);
  assert.equal(g.cuerpo.motivo, 'groseria');
  assert.ok(!JSON.stringify(g.cuerpo).includes('malparid'), 'la respuesta no repite la lista');
  const i = await s.publicar(valida({ puntaje: 999999 }));
  assert.equal(i.estado, 400);
  assert.equal(i.cuerpo.motivo, 'imposible');
  assert.deepEqual(s.guardados(), []);
});

test('ráfagas: una publicación cada 15 s por IP y como mucho 10 en 10 minutos; otra IP sí puede', async () => {
  let ahora = T0;
  const s = servidor({ ahora: () => ahora, rafagasPuntaje: new Rafagas({ intervaloMs: 15_000, maximo: 10 }) });
  assert.equal((await s.publicar(valida(), '1.1.1.1')).estado, 200);
  const r = await s.publicar(valida(), '1.1.1.1');
  assert.equal(r.estado, 429);
  assert.equal(r.cuerpo.motivo, 'rafaga');
  assert.equal((await s.publicar(valida(), '2.2.2.2')).estado, 200);
  let aceptadas = 1;
  for (let k = 0; k < 15; k++) {
    ahora += 16_000;
    if ((await s.publicar(valida(), '1.1.1.1')).estado === 200) aceptadas++;
  }
  assert.equal(aceptadas, 10);
});

test('GET /api/ranking: top 10 histórico, top 10 de los últimos 7 días y las últimas 10', async () => {
  let ahora = T0 - 20 * DIA;
  const s = servidor({ ahora: () => ahora });
  // 12 viejos (hace 20 días, puntajes altos) y 12 de esta semana.
  for (let i = 0; i < 12; i++) await s.publicar(valida({ apodo: `Viejo ${i}`, puntaje: 5000 + i }));
  for (let i = 0; i < 12; i++) {
    ahora = T0 - (12 - i) * 3600_000;
    await s.publicar(valida({ apodo: `Nuevo ${i}`, puntaje: 1000 + i * 10 }));
  }
  ahora = T0;
  const r = await s.ranking();
  assert.equal(r.servicio, SERVICIO_RANKING);
  assert.equal(r.total, 24);
  assert.equal(r.historico.length, 10);
  assert.equal(r.historico[0].apodo, 'Viejo 11');
  assert.ok(r.historico.every((p, i) => i === 0 || r.historico[i - 1].puntaje >= p.puntaje));
  assert.equal(r.semana.length, 10);
  assert.ok(r.semana.every((p) => p.apodo.startsWith('Nuevo')));
  assert.equal(r.semana[0].apodo, 'Nuevo 11');
  assert.equal(r.recientes.length, 10);
  assert.equal(r.recientes[0].apodo, 'Nuevo 11');
  for (const lista of [r.historico, r.semana, r.recientes]) for (const p of lista) assert.deepEqual(Object.keys(p).sort(), ['apodo', 'fecha', 'piezas', 'puntaje', 'turno']);
});

test('borrado de moderación: sin ADMIN_KEY 503, sin clave 401, clave mala 403, con clave borra (por apodo o por apodo y fecha)', async () => {
  const sinConfig = servidor({ clave: '' });
  assert.equal((await sinConfig.borrar({ apodo: 'Ana' }, { 'x-admin-key': 'algo' })).estado, 503);

  const s = servidor();
  await s.publicar(valida({ apodo: 'Ana', puntaje: 100 }));
  await s.publicar(valida({ apodo: 'ana', puntaje: 200 }));
  await s.publicar(valida({ apodo: 'Beto', puntaje: 300 }));
  assert.equal((await s.borrar({ apodo: 'Ana' })).estado, 401);
  assert.equal((await s.borrar({ apodo: 'Ana' }, { 'x-admin-key': 'otra' })).estado, 403);
  assert.equal(s.guardados().length, 3);
  // Una sola entrada: apodo y fecha (como salen en GET /api/ranking).
  const fecha = s.guardados().find((p) => p.apodo === 'Beto').fecha;
  let r = await s.borrar({ apodo: 'Beto', fecha }, { authorization: 'Bearer clave-secreta-de-prueba' });
  assert.deepEqual([r.estado, r.cuerpo.borrados], [200, 1]);
  // Todas las de un apodo (sin importar mayúsculas).
  r = await s.borrar({ apodo: 'ANA' }, { 'x-admin-key': 'clave-secreta-de-prueba' });
  assert.deepEqual([r.estado, r.cuerpo.borrados], [200, 2]);
  assert.deepEqual(s.guardados(), []);
  assert.equal((await s.borrar({}, { 'x-admin-key': 'clave-secreta-de-prueba' })).estado, 400);
});

test('moderación: demasiados intentos desde una IP responden 429 (contra adivinar la clave)', async () => {
  const s = servidor({ rafagasAdmin: new Rafagas({ intervaloMs: 0, maximo: 3 }) });
  for (let i = 0; i < 3; i++) assert.equal((await s.borrar({ apodo: 'x' }, { 'x-admin-key': `mala${i}` })).estado, 403);
  assert.equal((await s.borrar({ apodo: 'x' }, { 'x-admin-key': 'clave-secreta-de-prueba' })).estado, 429);
});

test('métodos equivocados: 405', async () => {
  const s = servidor();
  const manejar = crearManejador({ obtenerAlmacen: () => s.almacen });
  assert.equal((await manejar(new Request('https://x/api/ranking', { method: 'POST', body: '{}' }))).status, 405);
  assert.equal((await manejar(new Request('https://x/api/puntaje'))).status, 405);
});

test(`se guardan como mucho ${MAX_GUARDADOS} puntajes: salen los más bajos de más de 7 días y el top se conserva`, () => {
  let d = null;
  for (let i = 0; i < MAX_GUARDADOS + 5; i++) d = agregarPuntaje(d, { apodo: `J${i}`, puntaje: i, turno: 1, piezas: 1 }, T0 - 30 * DIA + i).datos;
  const r = agregarPuntaje(d, { apodo: 'Hoy', puntaje: 1, turno: 1, piezas: 1 }, T0);
  assert.equal(r.datos.puntajes.length, MAX_GUARDADOS);
  const res = resumirRanking(r.datos, T0);
  assert.equal(res.historico[0].puntaje, MAX_GUARDADOS + 4);
  assert.equal(res.recientes[0].apodo, 'Hoy');
});

test('la lista de groserías no está en el juego: nada de src/ la importa ni la contiene', () => {
  const archivos = [];
  const recorrer = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) f.isDirectory() ? recorrer(path.join(d, f.name)) : archivos.push(path.join(d, f.name)); };
  recorrer(fileURLToPath(new URL('../src', import.meta.url)));
  for (const f of archivos.filter((x) => /\.(js|json)$/.test(x))) {
    const t = fs.readFileSync(f, 'utf8');
    assert.ok(!t.includes('groserias') && !t.includes('malparid') && !t.includes('hijueput'), f);
  }
});
