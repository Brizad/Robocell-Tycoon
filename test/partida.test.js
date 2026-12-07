// Partida estilo juego (docs/GDD.md, sección 19.17): burbujas que solo LEEN el modelo, sprites con rutas relativas y livianos.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Celda } from '../src/sed/celda.js';
import { ejecutar } from '../src/sed/controles.js';
import { Reloj } from '../src/sed/reloj.js';
import { crearAleatorio } from '../src/sed/aleatorio.js';
import { SEMILLA, TURNOS } from '../src/config.js';
import { burbuja } from '../src/burbujas.js';
import { SPRITES, MEDIDAS } from '../src/arte/sprites.js';
import { horaDelDia, relojMinutos } from '../src/textos.js';
import { cargarModelo } from './ayudas.js';

const modelos = () => ({
  cnc: cargarModelo('cnc.json'), brazo: cargarModelo('brazo.json'), agv: cargarModelo('agv.json'),
  red: cargarModelo('red_agv.json'), redCorregida: cargarModelo('red_agv_corregida.json'),
  supervisor: cargarModelo('supervisor.json'), reparacion: cargarModelo('reparacion_dfa.json'),
});

function nueva(extra = {}) {
  const reloj = new Reloj();
  const celda = new Celda({ modelos: modelos(), reloj, aleatorio: crearAleatorio(SEMILLA), turno: { ...TURNOS[0], meta: 999, duracion: 100000, probFalla: 0, ...extra } });
  celda.arrancar();
  return { reloj, celda };
}

test('burbujas: «Falta bloque», el brazo en camino, «Fresando» con barra, «Pieza lista» y «¡Dañada! R», siguiendo al autómata', () => {
  const { reloj, celda } = nueva({ intervaloPedidos: 1e6 });
  assert.equal(burbuja(celda, 'CNC1').texto, 'Falta bloque');
  assert.equal(burbuja(celda, 'BRAZO'), null, 'brazo en reposo: sin burbuja');
  ejecutar(celda, 'ir1');
  assert.equal(burbuja(celda, 'BRAZO').texto, 'En camino');
  reloj.avanzar(2);
  ejecutar(celda, 'abrir');
  assert.equal(burbuja(celda, 'BRAZO').texto, 'Pinza abierta');
  ejecutar(celda, 'meter');
  ejecutar(celda, 'cerrar');
  ejecutar(celda, 'fresar1');
  const b = burbuja(celda, 'CNC1');
  assert.equal(b.texto, 'Fresando');
  assert.ok(b.progreso >= 0 && b.progreso <= 1);
  reloj.avanzar(1);
  assert.ok(burbuja(celda, 'CNC1').progreso > b.progreso, 'la barra avanza');
  reloj.avanzar(15);
  assert.equal(celda.estado('CNC1'), 'Terminado');
  assert.deepEqual(burbuja(celda, 'CNC1'), { icono: '✅', texto: 'Pieza lista', tono: 'listo' });
  const { celda: c2, reloj: r2 } = nueva({ intervaloPedidos: 1e6 });
  ejecutar(c2, 'ir1'); r2.avanzar(2);
  for (const id of ['abrir', 'meter', 'cerrar', 'fresar1']) ejecutar(c2, id);
  r2.avanzar(1);
  c2.forzarFalla();
  assert.equal(c2.estado('CNC1'), 'Falla');
  assert.deepEqual(burbuja(c2, 'CNC1'), { icono: '⚠️', texto: '¡Dañada! R', tono: 'fallo' });
});

test('burbujas: el carrito que espera dice qué le falta, y leerlas no cambia el modelo (ni el log)', () => {
  const { reloj, celda } = nueva();
  const antes = JSON.stringify({ e: ['CNC1', 'CNC2', 'BRAZO', 'AGV1', 'AGV2'].map((id) => celda.estado(id)), n: celda.bitacora.length, p: celda.puntaje });
  for (const id of ['CNC1', 'CNC2', 'BRAZO', 'AGV1', 'AGV2']) burbuja(celda, id);
  assert.equal(JSON.stringify({ e: ['CNC1', 'CNC2', 'BRAZO', 'AGV1', 'AGV2'].map((id) => celda.estado(id)), n: celda.bitacora.length, p: celda.puntaje }), antes);
  ejecutar(celda, 'ir1'); // el brazo se va: el robot no está libre para atender al carrito
  ejecutar(celda, 'agv1');
  for (let i = 0; i < 200 && celda.estado('AGV1') === 'Viajando'; i++) reloj.avanzar(0.2);
  if (celda.estado('AGV1') === 'Esperando') assert.match(burbuja(celda, 'AGV1').texto, /^Espera (robot|mesa|robot y mesa)$/);
  else assert.ok(['Descargando', 'Libre'].includes(celda.estado('AGV1')));
  // src/burbujas.js no usa Phaser, DOM ni azar.
  const fuente = fs.readFileSync('src/burbujas.js', 'utf8');
  assert.ok(!/Phaser\.|document\.|window\.|Math\.random/.test(fuente));
});

test('sprites: 4 imágenes webp en public/img con rutas relativas, de menos de 400 KB, y sus medidas dentro de la imagen', () => {
  assert.deepEqual(Object.keys(SPRITES).sort(), ['brazo', 'carrito', 'fresadora', 'mesa']);
  for (const [clave, ruta] of Object.entries(SPRITES)) {
    assert.ok(!ruta.startsWith('/') && !/^https?:/.test(ruta), `${clave}: ruta relativa`);
    const archivo = `public/${ruta}`;
    assert.ok(fs.existsSync(archivo), archivo);
    assert.ok(fs.statSync(archivo).size < 400 * 1024, `${archivo} pesa menos de 400 KB`);
    const m = MEDIDAS[clave];
    assert.ok(m.apoyo && m.escala > 0 && m.escala < 1 && m.silueta.length >= 3, clave);
  }
});

test('HUD: la hora del día avanza con el turno y el tiempo se muestra como reloj', () => {
  assert.equal(horaDelDia(0, 0, 180), '06:00');
  assert.equal(horaDelDia(1, 0, 180), '14:00');
  assert.equal(relojMinutos(156), '2:36');
  assert.equal(relojMinutos(5), '0:05');
});
