// Diagrama ordenado del panel de la máquina (docs/GDD.md, sección 19.18): capas como en el .jff y ninguna etiqueta que toque a otra
// ni a un nodo, en el panel lateral (322 x 228) y en el de abajo del celular (560 x 172). En el navegador se repite con las medidas
// reales de los textos (scripts/brazo-navegador.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { disponerDiagrama, revisarDiagrama, nombreNodo } from '../src/diagrama.js';
import { AREAS_DIAGRAMA } from '../src/disposicion.js';

const modelo = (n) => JSON.parse(readFileSync(new URL(`../src/sed/modelos/${n}.json`, import.meta.url), 'utf8'));
const MODELOS = { brazo: modelo('brazo'), cnc: modelo('cnc'), agv: modelo('agv') };

for (const [nombre, m] of Object.entries(MODELOS)) {
  for (const [lado, area] of Object.entries(AREAS_DIAGRAMA)) {
    test(`${nombre} (${lado}): ninguna etiqueta toca a otra ni a un nodo, y todo cabe en el área`, () => {
      const d = disponerDiagrama(m, area);
      assert.deepEqual(revisarDiagrama(d), []);
    });
  }

  test(`${nombre}: capas de izquierda a derecha como en el .jff y filas en el mismo orden`, () => {
    const d = disponerDiagrama(m, AREAS_DIAGRAMA.lado);
    for (const a of m.estados) {
      for (const b of m.estados) {
        const [xa, ya] = m.posiciones[a];
        const [xb, yb] = m.posiciones[b];
        if (xa < xb) assert.ok(d.nodos[a].cx < d.nodos[b].cx, `${a} va a la izquierda de ${b}`);
        if (xa === xb) assert.equal(d.nodos[a].cx, d.nodos[b].cx, `${a} y ${b} en la misma capa`);
        if (ya < yb) assert.ok(d.nodos[a].cy < d.nodos[b].cy, `${a} va arriba de ${b}`);
      }
    }
  });

  test(`${nombre}: cada transición tiene su flecha y su etiqueta «código · evento»; inicial con flecha de entrada`, () => {
    const d = disponerDiagrama(m, AREAS_DIAGRAMA.lado);
    for (const [de, ev, a] of m.transiciones) {
      const ar = d.aristas.find((x) => x.de === de && x.a === a && x.eventos.includes(ev));
      assert.ok(ar, `${de} --${ev}--> ${a}`);
      const codigo = m.eventos.find((e) => e.id === ev).codigo;
      assert.ok(ar.texto.split('\n').includes(`${codigo} · ${ev}`));
      assert.equal(ar.controlable, m.eventos.find((e) => e.id === ev).controlable, 'no controlable → línea punteada');
    }
    const ini = d.nodos[m.inicial];
    assert.ok(d.entrada.hasta.x <= ini.x && d.entrada.desde.x < d.entrada.hasta.x && d.entrada.hasta.y === ini.cy);
    assert.ok(Object.values(d.nodos).every((n) => n.marcado === m.marcados.includes(n.estado)));
    // El nombre va DENTRO del nodo (Mandril_Cerrado → dos líneas).
    assert.ok(Object.values(d.nodos).every((n) => n.texto === nombreNodo(n.estado)));
  });
}

test('brazo: e · cerrar_mandril y d · descargar comparten flecha; a · abrir_mandril va por la curva del otro lado', () => {
  const d = disponerDiagrama(MODELOS.brazo, AREAS_DIAGRAMA.lado);
  const juntas = d.aristas.find((a) => a.de === 'Mandril_Abierto' && a.a === 'Mandril_Cerrado');
  assert.deepEqual([...juntas.eventos].sort(), ['cerrar_mandril', 'descargar']);
  const abrir = d.aristas.find((a) => a.eventos.includes('abrir_mandril'));
  assert.ok(Math.sign(juntas.desp) !== 0 && abrir.desp !== 0, 'las dos están curvas');
  const medio = (a) => a.puntos[12].x;
  assert.notEqual(Math.round(medio(juntas)), Math.round(medio(abrir)), 'no se enciman');
  assert.ok(d.aristas.some((a) => a.bucle && a.eventos.includes('cargar')), 'cargar es un bucle');
});
