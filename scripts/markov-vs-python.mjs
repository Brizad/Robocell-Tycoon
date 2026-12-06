// Tabla de la guía 5.7.1: resultados de src/sed/markov.js contra analisis/resultados_python.json (ficha D.2).
// Además simula 1000 y 10 000 pasos con la semilla del GDD (guía 5.10 b). Uso: node scripts/markov-vs-python.mjs
import fs from 'node:fs';
import { CadenaMarkov } from '../src/sed/markov.js';
import { crearAleatorio } from '../src/sed/aleatorio.js';
import { SEMILLA_MARKOV } from '../src/config.js';

const PY = JSON.parse(fs.readFileSync(new URL('../analisis/resultados_python.json', import.meta.url), 'utf8'));
const JSONC = JSON.parse(fs.readFileSync(new URL('../src/sed/modelos/markov/herramienta_cnc.json', import.meta.url), 'utf8'));
const c = new CadenaMarkov(JSONC, crearAleatorio(SEMILLA_MARKOV));
const f4 = (x) => x.toFixed(4);
const v4 = (v) => `(${v.map(f4).join('; ')})`;
const filas = [];
const fila = (valor, js, py) => {
  const ok = Math.max(...[].concat(js).map((x, i) => Math.abs(x - [].concat(py)[i]))) < 1e-6;
  filas.push({ valor, js: Array.isArray(js) ? v4(js) : f4(js), python: Array.isArray(py) ? v4(py) : f4(py), coincide: ok });
};
fila('pi^(5) desde Nueva', c.distribucion(5), PY.transitorio['5']);
fila('pi^(10) desde Nueva', c.distribucion(10), PY.transitorio['10']);
fila('pi (estacionario)', c.estacionaria(), PY.pi);
fila('Retorno medio 1/pi', c.retornoMedio(), PY.retorno_medio);
const a = c.absorcion(['Ruptura']);
fila('t = N·1 (Ruptura absorbente)', a.t, PY.absorcion_ruptura.t);
fila('B = N·R', a.B.map((r) => r[0]), PY.absorcion_ruptura.B.map((r) => r[0]));
fila('P(Ruptura en 10)', c.probLlegarEn(10, 'Ruptura', 'Nueva'), PY.absorcion_ruptura.P_ruptura_en_n['10']);
fila('P(Ruptura en 20)', c.probLlegarEn(20, 'Ruptura', 'Nueva'), PY.absorcion_ruptura.P_ruptura_en_n['20']);
fila('máx |P^5 − P^2·P^3|', c.chapmanKolmogorov(2, 3).maxDiferencia, 0);

const simular = (pasos) => {
  const s = new CadenaMarkov(JSONC, crearAleatorio(SEMILLA_MARKOV));
  for (let i = 0; i < pasos; i++) s.paso();
  const chi = s.chiCuadrado();
  return { pasos, frecuencias: s.frecuencias(), diferencias: s.frecuencias().map((x, j) => x - PY.pi[j]), conteos: s.conteos, Pestimada: s.matrizEstimada(), chi };
};
const sim = [simular(1000), simular(10000)];

console.log('Valor | JavaScript | Python | ¿Coincide?');
for (const f of filas) console.log(`${f.valor} | ${f.js} | ${f.python} | ${f.coincide ? 'sí' : 'NO'}`);
for (const s of sim) {
  console.log(`\n${s.pasos} pasos (semilla ${SEMILLA_MARKOV}): frecuencias ${v4(s.frecuencias)} · máx. diferencia con pi ${f4(Math.max(...s.diferencias.map(Math.abs)))}`);
  console.log(`  chi² = ${s.chi.estadistico.toFixed(3)} · gl = ${s.chi.gl} · p = ${s.chi.valorP.toFixed(3)} · ${s.chi.rechaza ? 'rechaza' : 'no rechaza'} P`);
}
fs.mkdirSync('docs/datos', { recursive: true });
fs.writeFileSync('docs/datos/markov_js_vs_python.json', JSON.stringify({ semilla: SEMILLA_MARKOV, tabla: filas, simulaciones: sim }, null, 1));
if (filas.some((f) => !f.coincide)) process.exit(1);
