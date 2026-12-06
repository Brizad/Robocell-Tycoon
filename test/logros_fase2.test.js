// Fase 2, guía 5.7.7: logros L7 a L10 (GDD 19.10), puntaje por repuestos bien dimensionados y conteos acumulados en la partida.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Celda } from '../src/sed/celda.js';
import { Reloj } from '../src/sed/reloj.js';
import { Piloto } from '../src/sed/piloto.js';
import { Herramientas } from '../src/sed/herramientas.js';
import { Logros, LOGROS, LOGROS_FASE2, LOGROS_TODOS, logrosPersistentes } from '../src/sed/logros.js';
import { crearAleatorio } from '../src/sed/aleatorio.js';
import { SEMILLA, TURNOS_FASE2, PUNTOS_FASE2 } from '../src/config.js';
import { cargarModelo } from './ayudas.js';

const modelos = () => ({
  cnc: cargarModelo('cnc.json'), brazo: cargarModelo('brazo.json'), agv: cargarModelo('agv.json'),
  red: cargarModelo('red_agv.json'), redCorregida: cargarModelo('red_agv_corregida.json'),
  supervisor: cargarModelo('supervisor.json'), reparacion: cargarModelo('reparacion_dfa.json'),
});
const CADENA = cargarModelo('markov/herramienta_cnc.json');
const RED_REP = cargarModelo('red_repuestos.json');

function nueva({ turno = { ...TURNOS_FASE2[1], meta: 1e9, duracion: 1e9 }, persistente = logrosPersistentes(), indice = 1, ...h } = {}) {
  const reloj = new Reloj();
  const herramientas = new Herramientas({ json: CADENA, redRepuestos: RED_REP, repuestos: Infinity, ...h });
  const celda = new Celda({ modelos: modelos(), reloj, aleatorio: crearAleatorio(SEMILLA), turno, herramientas });
  const ganados = [];
  const logros = new Logros(persistente, indice, (l) => ganados.push(l.id));
  logros.vigilar(celda);
  celda.arrancar();
  return { reloj, celda, herramientas, logros, ganados };
}

test('hay 10 logros: los 6 de la Fase 1 sin cambios y L7 a L10', () => {
  assert.equal(LOGROS.length, 6);
  assert.equal(LOGROS_FASE2.length, 4);
  assert.deepEqual(LOGROS_TODOS.map((l) => l.id).slice(6), ['mantenimiento_a_tiempo', 'cero_rupturas', 'fiel_a_p', 'analista']);
  const { logros } = nueva();
  assert.equal(logros.progreso().length, 6);
  assert.equal(logros.progreso(true).length, 10);
  assert.ok(logros.progreso(true).every((l) => typeof l.texto === 'string' && l.comoSeGana));
});

test('L7 «Mantenimiento a tiempo»: 3 cambios preventivos en Alerta_Vibracion en un turno', () => {
  const { reloj, celda, ganados } = nueva();
  new Piloto(celda, { preventivo: true }).activar();
  for (let i = 0; i < 400 && !ganados.includes('mantenimiento_a_tiempo'); i++) reloj.avanzar(5);
  assert.ok(celda.herramientas.contadores.preventivos >= 3);
  assert.ok(ganados.includes('mantenimiento_a_tiempo'));
});

test('L8 «Cero rupturas»: se gana al ganar un turno sin Ruptura y no si hubo una', () => {
  const sin = nueva({ turno: { ...TURNOS_FASE2[0], meta: 1 } });
  new Piloto(sin.celda).activar();
  sin.reloj.avanzar(120);
  assert.equal(sin.celda.resultado, 'victoria');
  assert.equal(sin.herramientas.contadores.rupturas, 0);
  assert.ok(sin.ganados.includes('cero_rupturas'));
  const con = nueva({ turno: { ...TURNOS_FASE2[0], meta: 3 } });
  new Piloto(con.celda).activar();
  con.reloj.avanzar(20);
  con.celda.forzarFalla();
  con.reloj.avanzar(170);
  assert.ok(!con.ganados.includes('cero_rupturas'));
});

test('L9 «Fiel a P»: con 100 pasos o más y chi-cuadrado sin rechazar', () => {
  const { reloj, celda, ganados, herramientas } = nueva();
  new Piloto(celda).activar();
  for (let i = 0; i < 600 && herramientas.pasos < 99; i++) reloj.avanzar(5);
  assert.ok(!ganados.includes('fiel_a_p'), 'antes de 100 pasos no se gana');
  for (let i = 0; i < 200 && !ganados.includes('fiel_a_p'); i++) reloj.avanzar(5);
  assert.ok(herramientas.pasos >= 100);
  assert.equal(herramientas.cadenaConjunta().chiCuadrado().rechaza, false);
  assert.ok(ganados.includes('fiel_a_p'));
});

test('L10 «Analista»: exportar con 200 casos cerrados o más', () => {
  const { logros, ganados } = nueva();
  logros.alExportar(199);
  assert.ok(!ganados.includes('analista'));
  logros.alExportar(200);
  assert.ok(ganados.includes('analista'));
});

test('+25 por repuestos bien dimensionados: sin emergencias y con 1 repuesto o menos al terminar', () => {
  const bien = nueva({ repuestos: 1, turno: { ...TURNOS_FASE2[0], meta: 1e9, duracion: 30 } });
  const p0 = [];
  bien.celda.alCambiar((e) => e.tipo === 'puntos' && p0.push(e.motivo));
  bien.reloj.avanzar(31);
  assert.ok(p0.includes('repuestos bien dimensionados'));
  const sobra = nueva({ repuestos: 3, turno: { ...TURNOS_FASE2[0], meta: 1e9, duracion: 30 } });
  const p1 = [];
  sobra.celda.alCambiar((e) => e.tipo === 'puntos' && p1.push(e.motivo));
  sobra.reloj.avanzar(31);
  assert.ok(!p1.includes('repuestos bien dimensionados'));
  assert.equal(PUNTOS_FASE2.dimensionado, 25);
});

test('los conteos de la cadena pasan al turno siguiente (Datos de la partida y L9 cuentan toda la partida)', () => {
  const a = nueva();
  new Piloto(a.celda).activar();
  a.reloj.avanzar(300);
  const cont = a.herramientas.continuacion();
  const b = new Herramientas({ json: CADENA, redRepuestos: RED_REP, ...cont });
  assert.equal(b.pasos, a.herramientas.pasos);
  assert.deepEqual(b.cadenas.CNC1.conteos, a.herramientas.cadenas.CNC1.conteos);
  assert.deepEqual(b.frecuencias(), a.herramientas.frecuencias());
});
