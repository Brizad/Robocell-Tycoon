// Fase 2, guía 5.7.2: la cadena de la herramienta de cada CNC dentro de la celda (falla por Ruptura, cambio preventivo, repuestos).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Celda } from '../src/sed/celda.js';
import { Reloj } from '../src/sed/reloj.js';
import { Piloto } from '../src/sed/piloto.js';
import { Herramientas } from '../src/sed/herramientas.js';
import { describir, ejecutar, PREVENTIVOS, VERBOS, verbosFase2De } from '../src/sed/controles.js';
import { crearAleatorio } from '../src/sed/aleatorio.js';
import { SEMILLA, TURNOS_FASE2, TURNOS, PUNTOS_FASE2, REPUESTOS_INICIALES } from '../src/config.js';
import { Partida } from '../src/sed/partida.js';
import { cargarModelo } from './ayudas.js';

const modelos = () => ({
  cnc: cargarModelo('cnc.json'), brazo: cargarModelo('brazo.json'), agv: cargarModelo('agv.json'),
  red: cargarModelo('red_agv.json'), redCorregida: cargarModelo('red_agv_corregida.json'),
  supervisor: cargarModelo('supervisor.json'), reparacion: cargarModelo('reparacion_dfa.json'),
});
const CADENA = cargarModelo('markov/herramienta_cnc.json');
const RED_REP = cargarModelo('red_repuestos.json');
const PI = [0.4301, 0.3226, 0.1828, 0.0645];

function nueva({ turno = { ...TURNOS_FASE2[1], meta: 1e9, duracion: 1e9 }, ...h } = {}) {
  const reloj = new Reloj();
  const herramientas = new Herramientas({ json: CADENA, redRepuestos: RED_REP, repuestos: REPUESTOS_INICIALES, ...h });
  const celda = new Celda({ modelos: modelos(), reloj, aleatorio: crearAleatorio(SEMILLA), turno, herramientas });
  celda.arrancar();
  return { reloj, celda, herramientas };
}

/** Deja la CNC 1 en Cargado (brazo: ir, llegar, abrir, cargar, cerrar). */
function cargarCNC1(celda, reloj) {
  for (const [id] of [['ir1'], ['espera'], ['abrir'], ['meter'], ['cerrar']]) {
    if (id === 'espera') reloj.avanzar(2);
    else assert.equal(ejecutar(celda, id).ok, true, id);
  }
  assert.equal(celda.estado('CNC1'), 'Cargado');
}

test('Fase 2: TURNOS_FASE2 reemplaza probFalla por la cadena y la Fase 1 queda igual', () => {
  assert.deepEqual(TURNOS_FASE2.map((t) => t.probFalla), [0, 0, 0]);
  assert.deepEqual(TURNOS_FASE2.map((t) => t.meta), [6, 8, 9]);
  assert.deepEqual(TURNOS.map((t) => t.meta), [6, 8, 8]);
  assert.equal(new Partida().parametros, TURNOS_FASE2[0]);
  assert.equal(new Partida({ markov: false }).parametros, TURNOS[0]);
});

test('un fresado = un paso de la cadena: la falla del husillo ocurre exactamente cuando el paso cae en Ruptura', () => {
  const { reloj, celda, herramientas } = nueva();
  const piloto = new Piloto(celda, { periodo: 0.8 });
  piloto.activar();
  const fallas = [];
  const rupturas = [];
  celda.alCambiar((e) => {
    if (e.tipo === 'automata' && e.evento === 'falla_husillo') fallas.push(`${e.maquina}@${e.t}`);
    if (e.tipo === 'markov' && e.hacia === 'Ruptura') rupturas.push(`${e.maquina}@${e.t}`);
  });
  reloj.avanzar(3000);
  assert.ok(herramientas.pasos > 200, `pasos: ${herramientas.pasos}`);
  assert.ok(rupturas.length > 5);
  assert.deepEqual(fallas, rupturas); // misma CNC y mismo instante
  assert.equal(celda.estadisticas.fallas, herramientas.contadores.rupturas);
  // Cada fresado iniciado dio (o dará) un paso.
  const inicios = celda.bitacora.filter((e) => e.tipo === 'automata' && e.evento === 'iniciar_fresado').length;
  const enCurso = ['CNC1', 'CNC2'].filter((c) => celda.estado(c) === 'Fresando').length;
  assert.equal(herramientas.pasos, inicios - enCurso);
});

test('en 300 pasos (semilla del GDD) los conteos de cada estado se parecen a pi y chi-cuadrado no rechaza P', () => {
  const { reloj, herramientas, celda } = nueva({ repuestos: Infinity });
  new Piloto(celda, { periodo: 0.8 }).activar();
  while (herramientas.pasos < 300) reloj.avanzar(10);
  const { frecuencias, total } = herramientas.frecuencias();
  assert.ok(total >= 300);
  frecuencias.forEach((f, j) => assert.ok(Math.abs(f - PI[j]) < 0.08, `estado ${j}: ${f.toFixed(3)} vs ${PI[j]}`));
  for (const c of ['CNC1', 'CNC2']) assert.equal(herramientas.cadenas[c].chiCuadrado().imposibles, 0);
});

test('cambio preventivo: solo en Alerta_Vibracion y sin fresar; la herramienta pasa a Nueva en el siguiente paso y la pieza no se pierde', () => {
  const { reloj, celda, herramientas } = nueva({ estados: { CNC1: 'Desgaste_Medio', CNC2: 'Nueva' } });
  assert.equal(describir(celda, 'herr1').tipo, 'gris');
  assert.match(describir(celda, 'herr1').tip, /Alerta_Vibracion/);
  assert.equal(celda.cambioPreventivo('CNC1').motivo, 'estado');

  const h = new Herramientas({ json: CADENA, redRepuestos: RED_REP, repuestos: 2, estados: { CNC1: 'Alerta_Vibracion' } });
  const reloj2 = new Reloj();
  const c2 = new Celda({ modelos: modelos(), reloj: reloj2, aleatorio: crearAleatorio(SEMILLA), turno: { ...TURNOS_FASE2[0], meta: 1e9, duracion: 1e9 }, herramientas: h });
  c2.arrancar();
  assert.equal(describir(c2, 'herr1').tipo, 'verde');
  const antes = c2.puntaje;
  assert.equal(ejecutar(c2, 'herr1').ok, true);
  assert.equal(c2.puntaje - antes, PUNTOS_FASE2.preventivo);
  assert.equal(h.repuestos, 1);
  assert.equal(describir(c2, 'herr1').tipo, 'gris'); // ya programado
  assert.equal(c2.cambioPreventivo('CNC1').motivo, 'programado');
  // El siguiente fresado no falla y termina con la herramienta Nueva.
  cargarCNC1(c2, reloj2);
  assert.equal(ejecutar(c2, 'fresar1').ok, true);
  assert.equal(c2.cambioPreventivo('CNC2').motivo, 'estado');
  reloj2.avanzar(10);
  assert.equal(c2.estado('CNC1'), 'Terminado');
  assert.equal(h.estado('CNC1'), 'Nueva');
  const ultimo = c2.bitacora.filter((e) => e.tipo === 'markov').at(-1);
  assert.deepEqual([ultimo.desde, ultimo.hacia, ultimo.forzado], ['Alerta_Vibracion', 'Nueva', true]);
  assert.equal(h.cadenas.CNC1.transiciones, 0); // el paso forzado no cuenta como transición de P
  void reloj; void herramientas;
});

test('la reparación tras una Ruptura gasta un repuesto; sin repuesto es de emergencia (−40) y la Fase 1 sigue igual', () => {
  const { reloj, celda, herramientas } = nueva({ repuestos: 1 });
  cargarCNC1(celda, reloj);
  ejecutar(celda, 'fresar1');
  assert.equal(celda.forzarFalla(), 'CNC1');
  assert.equal(herramientas.estado('CNC1'), 'Ruptura');
  assert.equal(celda.estado('CNC1'), 'Falla');
  assert.equal(describir(celda, 'fresar1').tipo, 'reparar');
  celda.solicitar('CNC1', 'reset', { palabra: 'HCTCR' });
  assert.equal(celda.estado('CNC1'), 'Libre');
  assert.equal(herramientas.repuestos, 0);
  // Segunda ruptura sin repuesto.
  ejecutar(celda, 'ir1'); reloj.avanzar(2); ejecutar(celda, 'abrir'); ejecutar(celda, 'meter'); ejecutar(celda, 'cerrar');
  ejecutar(celda, 'fresar1');
  celda.forzarFalla();
  const antes = celda.puntaje;
  celda.solicitar('CNC1', 'reset', { palabra: 'HCTCR' });
  assert.equal(celda.puntaje - antes, 50 + PUNTOS_FASE2.emergencia);
  assert.equal(herramientas.contadores.emergencias, 1);
  assert.equal(celda.bitacora.filter((e) => e.tipo === 'repuestos').at(-1).motivo, 'emergencia');
});

test('comprar repuestos dispara tr_comprar de la red de repuestos (−20) y respeta la capacidad', () => {
  const { celda, herramientas } = nueva({ repuestos: 8 });
  assert.equal(celda.comprarRepuesto().ok, true);
  assert.equal(herramientas.repuestos, 9);
  assert.equal(celda.puntaje, PUNTOS_FASE2.repuesto);
  assert.equal(celda.comprarRepuesto().motivo, 'almacen_lleno'); // k = 9
  assert.equal(herramientas.red.historial.at(-1), 'tr_comprar');
});

test('reintentar desde el último marcado verde restaura también las cadenas (misma secuencia de estados)', () => {
  const { reloj, celda, herramientas } = nueva();
  new Piloto(celda, { periodo: 0.8 }).activar();
  reloj.avanzar(120);
  const snap = celda.ultimoVerde;
  assert.ok(snap.herramientas);
  const pasosSnap = snap.herramientas.cadenas.CNC1.k + snap.herramientas.cadenas.CNC2.k;
  celda.reintentarDesdeVerde();
  assert.equal(herramientas.pasos, pasosSnap);
});

test('la tecla V del cambio preventivo (los dos botones) está en una lista aparte y no choca con la Fase 1', () => {
  assert.deepEqual(PREVENTIVOS.map((p) => p.tecla), ['V', 'V']);
  const teclas = new Set(VERBOS.map((v) => v.tecla));
  for (const p of PREVENTIVOS) assert.equal(teclas.has(p.tecla), false);
  assert.deepEqual(verbosFase2De('CNC2'), ['herr2']);
  assert.deepEqual(verbosFase2De('BRAZO'), []);
});

test('la herramienta conserva su estado de un turno al siguiente (continuacion)', () => {
  const { reloj, celda, herramientas } = nueva();
  new Piloto(celda).activar();
  reloj.avanzar(200);
  const cont = herramientas.continuacion();
  const h2 = new Herramientas({ json: CADENA, redRepuestos: RED_REP, ...cont });
  assert.equal(h2.estado('CNC1'), herramientas.estado('CNC1'));
  assert.equal(h2.estado('CNC2'), herramientas.estado('CNC2'));
  assert.equal(h2.rng.obtenerEstado(), herramientas.rng.obtenerEstado());
});

test('dimensionamiento (guía 5.7.4): 2 CNC × π_Ruptura = 0,129 rotas por paso; 36 fresados por turno → 2,32 rupturas, 3 repuestos', () => {
  const h = new Herramientas({ json: CADENA, redRepuestos: RED_REP });
  const d = h.dimensionamiento();
  assert.equal(d.rotasPorPaso.toFixed(3), '0.129');
  assert.equal(d.fresadosPorTurno, 36);
  assert.equal(d.rupturasPorTurno.toFixed(2), '2.32');
  assert.equal(d.recomendados, 3);
});

test('la cadena conjunta suma los conteos de las dos CNC sin usar el generador', () => {
  const { reloj, celda, herramientas } = nueva({ repuestos: Infinity });
  new Piloto(celda, { periodo: 0.8 }).activar();
  reloj.avanzar(600);
  const rng = herramientas.rng.obtenerEstado();
  const c = herramientas.cadenaConjunta();
  assert.equal(herramientas.rng.obtenerEstado(), rng);
  assert.equal(c.transiciones, herramientas.cadenas.CNC1.transiciones + herramientas.cadenas.CNC2.transiciones);
  assert.equal(c.chiCuadrado().imposibles, 0);
});
