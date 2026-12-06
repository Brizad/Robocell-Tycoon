// Teclas en el orden de la pantalla (docs/GDD.md, sección 19.14): lo que está a la izquierda en la planta va a la izquierda en el
// teclado, las teclas que exige la guía no se mueven y cada tecla sigue disparando UN solo evento.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Celda } from '../src/sed/celda.js';
import { Reloj } from '../src/sed/reloj.js';
import { Piloto } from '../src/sed/piloto.js';
import { Herramientas } from '../src/sed/herramientas.js';
import { crearAleatorio } from '../src/sed/aleatorio.js';
import { SEMILLA, TURNOS_FASE2, REPUESTOS_INICIALES, POSICIONES, RUTAS_AGV } from '../src/config.js';
import { aPantalla } from '../src/iso/proyeccion.js';
import { BOTONES, BOTON_DE_VERBO } from '../src/disposicion.js';
import { TECLAS_VERBO, BARRA, CNC_EN_PANTALLA, VERBOS, PREVENTIVOS, CONTEXTUALES, describir, ejecutar, resolver, teclaDe } from '../src/sed/controles.js';
import { TECLADO, ATAJOS, CONTROLES, introLineas } from '../src/textos.js';
import { PASOS } from '../src/sed/tutorial.js';
import { cargarModelo } from './ayudas.js';

const modelos = () => ({
  cnc: cargarModelo('cnc.json'), brazo: cargarModelo('brazo.json'), agv: cargarModelo('agv.json'),
  red: cargarModelo('red_agv.json'), redCorregida: cargarModelo('red_agv_corregida.json'),
  supervisor: cargarModelo('supervisor.json'), reparacion: cargarModelo('reparacion_dfa.json'),
});
function nueva(estados) {
  const reloj = new Reloj();
  const herramientas = new Herramientas({ json: cargarModelo('markov/herramienta_cnc.json'), redRepuestos: cargarModelo('red_repuestos.json'), repuestos: REPUESTOS_INICIALES, ...(estados ? { estados } : {}) });
  const celda = new Celda({ modelos: modelos(), reloj, aleatorio: crearAleatorio(SEMILLA), turno: { ...TURNOS_FASE2[1], meta: 1e9, duracion: 1e9 }, herramientas });
  celda.arrancar();
  const automatas = () => celda.bitacora.filter((e) => e.tipo === 'automata' || e.tipo === 'preventivo').map((e) => `${e.maquina ?? e.cnc}.${e.evento ?? 'preventivo'}`);
  return { reloj, celda, herramientas, automatas };
}
/** Lleva un bloque a la CNC y la pone a fresar (con la pinza cerrada y el brazo de vuelta). */
function fresarEn(celda, reloj, n) {
  for (const id of [`ir${n}`, 'espera', 'abrir', 'pieza', 'cerrar', 'espera', `fresar${n}`]) {
    if (id === 'espera') reloj.avanzar(2.1);
    else assert.equal(ejecutar(celda, id).ok, true, id);
  }
}

test('las posiciones del código: la CNC 2 y el AGV 2 están a la IZQUIERDA en la pantalla', () => {
  const x = (p) => aPantalla(p.x, p.y).x;
  assert.ok(x(POSICIONES.CNC2) < x(POSICIONES.CNC1), 'CNC 2 a la izquierda de la CNC 1');
  for (const i of [0, RUTAS_AGV.AGV1.length - 1]) assert.ok(aPantalla(...RUTAS_AGV.AGV2[i]).x < aPantalla(...RUTAS_AGV.AGV1[i]).x, 'AGV 2 a la izquierda');
  assert.deepEqual(CNC_EN_PANTALLA, ['CNC2', 'CNC1']);
});

test('distribución pedida: Q W E R · A S D F G · Z X C V, lo de la izquierda a la izquierda', () => {
  assert.deepEqual(TECLAS_VERBO, { q: 'agv2', w: 'agv1', r: 'reparar', a: 'abrir', s: 'cerrar', d: 'pieza', f: 'fresar2', g: 'fresar1', z: 'ir2', x: 'ir1', c: 'volver', v: 'herr' });
  // El dibujo del teclado de la ayuda dice lo mismo (más la E, exportar el log, que es de la guía).
  const dibujo = Object.fromEntries(TECLADO.flat().map(([t, que]) => [t.toLowerCase(), que]));
  assert.deepEqual(Object.keys(dibujo).sort(), [...Object.keys(TECLAS_VERBO), 'e'].sort());
  assert.deepEqual(TECLADO.map((f) => f.map((t) => t[0]).join('')), ['QWER', 'ASDFG', 'ZXCV']);
  assert.match(dibujo.z, /CNC 2/); assert.match(dibujo.x, /CNC 1/); assert.match(dibujo.f, /CNC 2/); assert.match(dibujo.g, /CNC 1/);
  assert.match(dibujo.q, /AGV 2/); assert.match(dibujo.w, /AGV 1/);
  for (const v of [...VERBOS, ...PREVENTIVOS, ...CONTEXTUALES]) if (TECLAS_VERBO[v.tecla.toLowerCase()] === v.id) assert.equal(teclaDe(v.id), v.tecla);
});

test('las teclas de la guía no se mueven: 1, 2, 4, 8, P, I, M, E, L no son controles; Espacio también pausa', () => {
  for (const k of ['1', '2', '4', '8', 'p', 'i', 'm', 'e', 'l', 'o', 'n', 'k', 'h', 'b', 't', ' ']) assert.equal(TECLAS_VERBO[k], undefined, k);
  const todo = ATAJOS.map((a) => a.join(' ')).join(' | ');
  for (const t of ['Espacio · P', '1 · 2 · 4 · 8', 'M · L · H', 'I · B', 'O · N · K', '? · Esc']) assert.ok(todo.includes(t), t);
  assert.ok(CONTROLES.some(([q, t]) => /Consola/.test(q) && t === 'H, C, T, R, Retroceso y Enter'));
});

test('la barra va de izquierda a derecha como la pantalla (CNC 2 antes que CNC 1, AGV 2 antes que AGV 1) y cada botón tiene tecla', () => {
  const caja = (id) => BOTONES[BOTON_DE_VERBO[id]];
  const filas = [['ir2', 'ir1', 'abrir', 'pieza', 'cerrar', 'volver'], ['fresar2', 'herr2', 'fresar1', 'herr1'], ['agv2', 'agv1']];
  for (const fila of filas) {
    for (let i = 1; i < fila.length; i++) assert.ok(caja(fila[i - 1]).x + caja(fila[i - 1]).ancho <= caja(fila[i]).x, `${fila[i - 1]} antes que ${fila[i]}`);
  }
  assert.deepEqual([...BARRA].sort(), filas.flat().sort());
  const porId = new Map([...VERBOS, ...PREVENTIVOS, ...CONTEXTUALES].map((v) => [v.id, v]));
  for (const id of BARRA) assert.match(porId.get(id).tecla, /^[A-Z]$/, id);
});

test('D: «Meter bloque» con la CNC Libre y «Sacar pieza» con la CNC Terminado; UN evento por pulsación', () => {
  const { reloj, celda, automatas } = nueva();
  assert.equal(describir(celda, 'pieza').tipo, 'gris'); // el brazo no está en ninguna CNC
  ejecutar(celda, 'ir1'); reloj.avanzar(2.1); ejecutar(celda, 'abrir');
  assert.equal(resolver(celda, 'pieza'), 'meter');
  assert.equal(describir(celda, 'pieza').verbo, 'Meter bloque');
  let n = automatas().length;
  assert.equal(ejecutar(celda, 'pieza').ok, true);
  assert.deepEqual(automatas().slice(n), ['CNC1.cargar', 'BRAZO.cargar']);
  ejecutar(celda, 'cerrar'); reloj.avanzar(2.1); ejecutar(celda, 'fresar1'); reloj.avanzar(10.5);
  assert.equal(celda.estado('CNC1'), 'Terminado');
  ejecutar(celda, 'ir1'); reloj.avanzar(2.1); ejecutar(celda, 'abrir');
  assert.equal(resolver(celda, 'pieza'), 'sacar');
  assert.equal(describir(celda, 'pieza').verbo, 'Sacar pieza');
  n = automatas().length;
  assert.equal(ejecutar(celda, 'pieza').ok, true);
  assert.deepEqual(automatas().slice(n).filter((e) => /cargar|descargar/.test(e)), ['CNC1.descargar', 'BRAZO.descargar']);
});

test('«Meter bloque» y «Sacar pieza» nunca están habilitados a la vez (300 s de juego del piloto)', () => {
  const { reloj, celda } = nueva();
  new Piloto(celda, { periodo: 0.6 }).activar();
  let vistos = 0;
  for (let t = 0; t < 300 && !celda.deadlock && !celda.terminado; t += 0.2) {
    reloj.avanzar(0.2);
    for (const cnc of ['CNC1', 'CNC2']) {
      const m = describir(celda, 'meter', { cnc }).tipo === 'verde';
      const s = describir(celda, 'sacar', { cnc }).tipo === 'verde';
      assert.ok(!(m && s), `t = ${t}: los dos habilitados en ${cnc}`);
      if (m || s) vistos++;
    }
  }
  assert.ok(vistos > 10, 'el piloto pasó por momentos con D habilitada');
});

test('V: cambia la herramienta de la CNC que atiende el brazo; en reposo, la que vibra (la de la izquierda primero)', () => {
  const ambas = nueva({ CNC1: 'Alerta_Vibracion', CNC2: 'Alerta_Vibracion' });
  assert.equal(resolver(ambas.celda, 'herr'), 'herr2'); // brazo en reposo y las dos vibran: CNC 2 (izquierda)
  assert.equal(describir(ambas.celda, 'herr').tipo, 'verde');
  ejecutar(ambas.celda, 'ir1');
  assert.equal(resolver(ambas.celda, 'herr'), 'herr1'); // el brazo va a la CNC 1: la de la CNC 1
  const una = nueva({ CNC1: 'Alerta_Vibracion', CNC2: 'Nueva' });
  assert.equal(resolver(una.celda, 'herr'), 'herr1');
  const n = una.automatas().length;
  assert.equal(ejecutar(una.celda, 'herr').ok, true);
  assert.equal(una.automatas().length - n, 1, 'un solo evento: cambio_preventivo');
  const ninguna = nueva({ CNC1: 'Nueva', CNC2: 'Desgaste_Medio' });
  const d = describir(ninguna.celda, 'herr');
  assert.equal(d.tipo, 'gris');
  assert.match(d.razon.simple, /Ninguna herramienta vibra/);
});

test('R: abre la consola de la CNC en Falla (si son 2, la de la izquierda); sin Falla queda gris y no dispara nada', () => {
  const { reloj, celda, automatas } = nueva({ CNC1: 'Nueva', CNC2: 'Nueva' });
  assert.equal(describir(celda, 'reparar').tipo, 'gris');
  const n0 = automatas().length;
  assert.equal(ejecutar(celda, 'reparar').ok, false);
  assert.equal(automatas().length, n0);
  fresarEn(celda, reloj, 1);
  assert.equal(celda.forzarFalla(), 'CNC1');
  assert.deepEqual([describir(celda, 'reparar').tipo, ejecutar(celda, 'reparar').reparar], ['reparar', 'CNC1']);
  fresarEn(celda, reloj, 2);
  assert.equal(celda.forzarFalla(), 'CNC2');
  assert.equal(ejecutar(celda, 'reparar').reparar, 'CNC2'); // las dos en Falla: primero la CNC 2 (izquierda)
});

test('tutorial, «Cómo jugar» y tabla de controles usan las teclas nuevas', () => {
  const texto = PASOS.map((p) => p.mensaje).join(' ');
  for (const t of ['«Ir a CNC 1» (tecla X)', 'Mete el bloque (D)', 'Saca la pieza (D)', 'Fresa en la CNC 1 (G)', 'CNC 2 (V)', 'AGV 1 (W)', 'AGV 2 (Q)']) assert.ok(texto.includes(t), t);
  assert.equal(PASOS.find((p) => p.id === 'meter').objetivo.clave, 'pieza');
  assert.ok(introLineas(6).join(' ').includes('pulsa R'));
  assert.ok(CONTROLES.some(([q, t]) => /Reparar/.test(q) && t === 'R'));
  assert.ok(CONTROLES.some(([q, t]) => /red de Petri/.test(q) && t === 'I y B'));
});
