// Núcleo estocástico (guía 5.7.1): la cadena de la ficha D.2 en JavaScript contra analisis/resultados_python.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CadenaMarkov, multiplicar, potencia, valorPChi2, validarEstocastica, conclusionChi2 } from '../src/sed/markov.js';
import { crearAleatorio } from '../src/sed/aleatorio.js';
import { SEMILLA_MARKOV } from '../src/config.js';
import { cargarModelo } from './ayudas.js';

const PY = JSON.parse(fs.readFileSync(new URL('../analisis/resultados_python.json', import.meta.url), 'utf8'));
const JSON_CADENA = cargarModelo('markov/herramienta_cnc.json');
const nueva = (semilla = SEMILLA_MARKOV) => new CadenaMarkov(JSON_CADENA, crearAleatorio(semilla));
const TOL = 1e-6;
const cerca = (a, b, tol = TOL, que = '') => assert.ok(Math.abs(a - b) <= tol, `${que} ${a} vs ${b}`);
const cercaVec = (a, b, tol = TOL, que = '') => a.forEach((x, i) => cerca(x, b[i], tol, `${que}[${i}]`));

test('el JSON de la cadena es el de la ficha D.2 y el de Python', () => {
  assert.deepEqual(JSON_CADENA.estados, PY.estados);
  assert.deepEqual(JSON_CADENA.P, PY.P);
  assert.deepEqual(JSON_CADENA.pi0, PY.pi0);
  assert.equal(JSON_CADENA.pasoMs, PY.paso_s * 1000);
  assert.deepEqual(JSON_CADENA.eventosFase1, PY.eventosFase1);
  JSON_CADENA.referenciaPython.pi5.forEach((x, j) => assert.ok(Math.abs(x - PY.transitorio['5'][j]) < 1e-9)); // la que muestra el panel
});

test('valida que P sea estocástica (cada fila suma 1 con tolerancia 1e-9)', () => {
  assert.throws(() => validarEstocastica([[0.5, 0.4], [0, 1]]), /suma/);
  assert.throws(() => validarEstocastica([[1.1, -0.1], [0, 1]]), /negativa/);
  assert.throws(() => new CadenaMarkov({ ...JSON_CADENA, P: [[0.85, 0.15, 0, 0], [0, 0.8, 0.17, 0.03], [0, 0, 0.7, 0.3], [0.9, 0, 0, 0]] }, crearAleatorio(1)), /suma/);
  assert.doesNotThrow(() => validarEstocastica(JSON_CADENA.P));
});

test('Chapman-Kolmogorov: P^5 = P^2 · P^3 (y los demás pares de Python)', () => {
  const c = nueva();
  const P5 = c.matrizPotencia(5);
  const P2P3 = multiplicar(potencia(c.P, 2), potencia(c.P, 3));
  P5.forEach((fila, i) => cercaVec(fila, P2P3[i], 1e-12, 'P^5'));
  for (const { m, n } of PY.chapman_kolmogorov) assert.ok(c.chapmanKolmogorov(m, n).maxDiferencia < 1e-12, `${m}+${n}`);
});

test('distribucion(n) = pi^(0) · P^n igual a Python para n = 1, 2, 3, 5, 10 y 20', () => {
  const c = nueva();
  for (const [n, esperado] of Object.entries(PY.transitorio)) cercaVec(c.distribucion(Number(n)), esperado, TOL, `pi^(${n})`);
});

test('estacionaria(), tiempos de retorno y clasificación iguales a Python', () => {
  const c = nueva();
  cercaVec(c.estacionaria(), PY.pi, TOL, 'pi');
  cercaVec(c.retornoMedio(), PY.retorno_medio, TOL, 'retorno');
  const k = c.clasificar();
  assert.deepEqual(k.clases, PY.clasificacion.clases);
  for (const e of k.estados) {
    assert.equal(e.tipo, PY.clasificacion.tipo[e.estado]);
    assert.equal(e.periodo, PY.clasificacion.periodo[e.estado]);
  }
  assert.equal(k.irreducible, true);
  assert.equal(k.ergodica, true);
});

test('absorción con Ruptura absorbente: N, t = 14,5 y B iguales a Python; P(Ruptura en 10) = 0,3648 y en 20 = 0,8052', () => {
  const c = nueva();
  const a = c.absorcion(['Ruptura']);
  const py = PY.absorcion_ruptura;
  assert.deepEqual(a.transitorios, py.transitorios);
  a.N.forEach((fila, i) => cercaVec(fila, py.N[i], TOL, 'N'));
  cercaVec(a.t, py.t, TOL, 't');
  a.B.forEach((fila, i) => cercaVec(fila, py.B[i], TOL, 'B'));
  for (const [n, p] of Object.entries(py.P_ruptura_en_n)) cerca(c.probLlegarEn(Number(n), 'Ruptura', 'Nueva'), p, TOL, `P(Ruptura en ${n})`);
  assert.equal(c.probLlegarEn(10, 'Ruptura', 'Nueva').toFixed(4), '0.3648');
  assert.equal(c.probLlegarEn(20, 'Ruptura', 'Nueva').toFixed(4), '0.8052');
  // Clasificación de la versión absorbente: tres transitorios en clases propias y Ruptura absorbente.
  const k = c.clasificar(c.versionAbsorbente(['Ruptura']));
  assert.deepEqual(k.estados.map((e) => e.tipo), ['transitorio', 'transitorio', 'transitorio', 'absorbente']);
  assert.equal(k.clases.length, 4);
  assert.equal(c.absorcion(), null); // la cadena del juego es ergódica: sin absorbentes en el JSON
});

test('riesgo de Ruptura a 1, 3 y 5 pasos desde cada estado (tabla de markov.md, sección 6)', () => {
  const c = nueva();
  const r = (desde) => [1, 3, 5].map((n) => +c.probLlegarEn(n, 'Ruptura', desde).toFixed(4));
  assert.deepEqual(r('Nueva'), [0, 0.0196, 0.0851]);
  assert.deepEqual(r('Desgaste_Medio'), [0.03, 0.2007, 0.401]);
  assert.deepEqual(r('Alerta_Vibracion'), [0.3, 0.657, 0.8319]);
});

test('con la semilla de config.js, 10 000 pasos dan frecuencias a menos de 0,02 de pi y chiCuadrado() no rechaza P', () => {
  const c = nueva();
  for (let i = 0; i < 10000; i++) c.paso();
  assert.equal(c.k, 10000);
  c.frecuencias().forEach((f, j) => assert.ok(Math.abs(f - PY.pi[j]) < 0.02, `${c.estados[j]}: ${f} vs ${PY.pi[j]}`));
  const chi = c.chiCuadrado();
  assert.equal(chi.gl, 4);
  assert.equal(chi.rechaza, false, `chi2 = ${chi.estadistico}, p = ${chi.valorP}`);
  assert.equal(chi.transiciones, 10000);
  const Pe = c.matrizEstimada();
  Pe.forEach((fila, i) => fila.forEach((p, j) => assert.ok(Math.abs(p - c.P[i][j]) < 0.03, `p̂ ${i}${j}`)));
  assert.match(conclusionChi2(chi), /no se rechaza P/);
});

test('la misma semilla repite la misma secuencia; otra semilla da otra', () => {
  const sec = (s) => { const c = nueva(s); return Array.from({ length: 200 }, () => c.paso().hacia).join(','); };
  assert.equal(sec(2026), sec(2026));
  assert.notEqual(sec(2026), sec(7));
});

test('paso() devuelve el evento de la Fase 1 al entrar en Ruptura y forzar() no cuenta como transición de P', () => {
  const c = nueva();
  let visto = null;
  for (let i = 0; i < 400 && !visto; i++) { const p = c.paso(); if (p.hacia === 'Ruptura') visto = p; }
  assert.equal(visto.eventoFase1, 'falla_husillo');
  assert.equal(visto.desde === 'Desgaste_Medio' || visto.desde === 'Alerta_Vibracion', true);
  const antes = c.transiciones;
  const f = c.forzar('Nueva');
  assert.equal(f.forzado, true);
  assert.equal(c.transiciones, antes);
  assert.equal(c.estado, 'Nueva');
  assert.equal(c.chiCuadrado().imposibles, 0);
});

test('capturar() y restaurar() devuelven la cadena al mismo punto', () => {
  const rng = crearAleatorio(5);
  const c = new CadenaMarkov(JSON_CADENA, rng);
  for (let i = 0; i < 30; i++) c.paso();
  const foto = c.capturar();
  const r0 = rng.obtenerEstado();
  const a = Array.from({ length: 20 }, () => c.paso().hacia);
  c.restaurar(foto);
  rng.restaurarEstado(r0);
  assert.deepEqual(Array.from({ length: 20 }, () => c.paso().hacia), a);
});

test('franjas: la P vigente cambia según k', () => {
  const P2 = [[0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1], [1, 0, 0, 0]];
  const c = new CadenaMarkov({ ...JSON_CADENA, franjas: [{ desde: 3, P: P2 }] }, crearAleatorio(1));
  assert.equal(c.matrizVigente(0), c.P);
  assert.equal(c.matrizVigente(3), c.matrizVigente(10));
  while (c.k < 3) c.paso();
  const e = c.estado;
  const siguiente = c.estados[(c.indice(e) + 1) % 4];
  assert.equal(c.paso().hacia, siguiente);
});

test('valor p de chi-cuadrado igual a scipy (3,667 con 4 gl → 0,453)', () => {
  cerca(valorPChi2(PY.simulacion.chi_cuadrado.estadistico, 4), PY.simulacion.chi_cuadrado.valor_p, 1e-6, 'p');
  cerca(valorPChi2(3.841458820694124, 1), 0.05, 1e-6, 'p 1 gl');
  cerca(valorPChi2(18.307038053275146, 10), 0.05, 1e-6, 'p 10 gl');
});

test('no queda ningún Math.random() en src/ (fuera de los comentarios)', () => {
  const revisar = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? revisar(`${dir}/${d.name}`) : d.name.endsWith('.js') ? [`${dir}/${d.name}`] : []));
  const raiz = new URL('../src', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
  for (const archivo of revisar(decodeURIComponent(raiz))) {
    const codigo = fs.readFileSync(archivo, 'utf8').split('\n').filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join('\n');
    assert.ok(!/Math\.random\s*\(/.test(codigo), `${archivo} usa Math.random()`);
  }
});
