// Pruebas de la sección 5.10 de la guía (Fase 2) que se pueden reproducir sin navegador, con el mismo núcleo del juego:
//   b) 1000 pasos de la herramienta DENTRO del juego (las 2 CNC, semilla del GDD) frente a π y prueba chi-cuadrado frente a P;
//      también 10 000 pasos y la cadena sola (scripts/markov-vs-python.mjs) como referencia.
//   a) La misma semilla produce el mismo log (dos generaciones, CSV y XES idénticos byte a byte).
//   a) El log tiene al menos 200 casos completos y 1000 eventos.
//   c) Fidelidad: cada Cargar_CNC, Fresar y Descargar_CNC del CSV corresponde, en orden, a los eventos que ejecutó el autómata de su
//      CNC (lo que muestra el historial del HUD de la máquina), y 3 casos se comparan uno por uno.
// Uso: node scripts/validar-fase2.mjs  →  docs/datos/validacion_fase2.json
import fs from 'node:fs';
import crypto from 'node:crypto';
import { GeneradorLog } from '../src/telemetria/generarLog.js';
import { exportarCSV } from '../src/telemetria/exportarCSV.js';
import { exportarXES } from '../src/telemetria/exportarXES.js';
import { SEMILLA, SEMILLA_MARKOV } from '../src/config.js';

const M = (f) => JSON.parse(fs.readFileSync(new URL(`../src/sed/modelos/${f}`, import.meta.url), 'utf8'));
const modelos = { cnc: M('cnc.json'), brazo: M('brazo.json'), agv: M('agv.json'), red: M('red_agv.json'), redCorregida: M('red_agv_corregida.json'), supervisor: M('supervisor.json'), reparacion: M('reparacion_dfa.json') };
const cadena = M('markov/herramienta_cnc.json');
const PY = JSON.parse(fs.readFileSync(new URL('../analisis/resultados_python.json', import.meta.url), 'utf8'));
const nuevo = (o = {}) => new GeneradorLog({ modelos, cadena, redRepuestos: M('red_repuestos.json'), casos: 300, ...o });
const f4 = (x) => x.toFixed(4).replace('.', ',');
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const salida = { semilla: SEMILLA, semillaMarkov: SEMILLA_MARKOV };
let fallas = 0;
const revisar = (ok, texto) => { console.log(`${ok ? 'ok   ' : 'FALLA'} ${texto}`); if (!ok) fallas++; };

// ---------------------------------------------------------------------------------------------------------------------------
// b) Validación estadística: pasos de la herramienta en el juego
// ---------------------------------------------------------------------------------------------------------------------------
function pasosEnJuego(pasos) {
  const g = nuevo({ casos: 1e9 });
  while (g.herramientas.cadenaConjunta().transiciones < pasos) g.avanzar(5);
  const c = g.herramientas.cadenaConjunta();
  const frec = c.frecuencias();
  const chi = c.chiCuadrado();
  return {
    pasos: c.transiciones,
    segundosDeJuego: g.segundos,
    estados: cadena.estados,
    pi: PY.pi,
    frecuencias: frec,
    diferencias: frec.map((x, i) => x - PY.pi[i]),
    dentro002: frec.map((x, i) => Math.abs(x - PY.pi[i]) <= 0.02),
    conteos: c.conteos,
    Pestimada: c.matrizEstimada(),
    chi,
  };
}
console.log('\n=== b) 1000 y 10 000 pasos de la herramienta dentro del juego (2 CNC, semilla del GDD) ===');
salida.pasos = [pasosEnJuego(1000), pasosEnJuego(10000)];
for (const s of salida.pasos) {
  console.log(`\n${s.pasos} transiciones (${s.segundosDeJuego} s de juego):`);
  console.log('Estado | π teórico | Frecuencia observada | Diferencia | ¿Dentro de 0,02?');
  s.estados.forEach((e, i) => console.log(`${e} | ${f4(s.pi[i])} | ${f4(s.frecuencias[i])} | ${s.diferencias[i] >= 0 ? '+' : ''}${f4(s.diferencias[i])} | ${s.dentro002[i] ? 'sí' : 'no'}`));
  console.log(`χ² = ${f4(s.chi.estadistico)} · gl = ${s.chi.gl} · p = ${f4(s.chi.valorP)} · imposibles = ${s.chi.imposibles} · ${s.chi.rechaza ? 'se rechaza P' : 'no se rechaza P'} (α = 0,05)`);
}
revisar(!salida.pasos[0].chi.rechaza, 'La P estimada tras 1000 pasos del juego pasa la prueba chi-cuadrado (α = 0,05)');
revisar(!salida.pasos[1].chi.rechaza && salida.pasos[1].dentro002.every(Boolean), 'Con 10 000 pasos no se rechaza P y todas las frecuencias quedan a 0,02 de π');
revisar(salida.pasos.every((s) => s.chi.imposibles === 0), 'Ninguna transición observada tiene p_ij = 0');

// ---------------------------------------------------------------------------------------------------------------------------
// a) Misma semilla → mismo log; tamaño del log
// ---------------------------------------------------------------------------------------------------------------------------
console.log('\n=== a) Reproducibilidad y tamaño del log (300 casos, política del GDD) ===');
const g1 = nuevo().completar();
const g2 = nuevo().completar();
const op = g1.opcionesExportar;
const csv1 = exportarCSV(g1.registrador, op), csv2 = exportarCSV(g2.registrador, op);
const xes1 = exportarXES(g1.registrador, op), xes2 = exportarXES(g2.registrador, op);
const entrega = fs.readFileSync(new URL('../analisis/logs/entrega/base.csv', import.meta.url), 'utf8');
salida.reproducible = { csv: [sha(csv1), sha(csv2)], xes: [sha(xes1), sha(xes2)], igualAEntrega: csv1 === entrega };
revisar(csv1 === csv2 && xes1 === xes2, `Dos generaciones con la semilla ${SEMILLA} dan el mismo CSV (${sha(csv1)}) y el mismo XES (${sha(xes1)})`);
revisar(csv1 === entrega, 'Y coinciden byte a byte con analisis/logs/entrega/base.csv');
const filas = g1.registrador.filas(op);
const casos = new Set(filas.map((f) => f.Case_ID));
const completos = g1.registrador.casos.filter((c) => casos.has(c.id) && c.resultado === 'terminada').length;
salida.tamano = { casos: casos.size, completos, eventos: filas.length, eventosXES: filas.length * 2 };
revisar(completos >= 200 && filas.length >= 1000, `El log tiene ${completos} casos completos (≥ 200) y ${filas.length} eventos (≥ 1000; ${filas.length * 2} en el XES con inicio y fin)`);

// ---------------------------------------------------------------------------------------------------------------------------
// c) Fidelidad del log frente a los autómatas de las CNC
// ---------------------------------------------------------------------------------------------------------------------------
console.log('\n=== c) Fidelidad del CSV frente al historial de los autómatas de las CNC ===');
const g = nuevo();
const vistos = { CNC1: [], CNC2: [] };
g.celda.alCambiar((e) => { if (e.tipo === 'automata' && vistos[e.maquina]) vistos[e.maquina].push({ t: e.t, evento: e.evento, de: e.de, a: e.a }); });
g.completar();
const texto = exportarCSV(g.registrador, { soloCerrados: false }).replace(/^﻿/, '');
const lineas = texto.trim().split(/\r?\n/);
const cab = lineas[0].split(',');
const csv = lineas.slice(1).map((l) => Object.fromEntries(l.split(',').map((v, i) => [cab[i], v])));
const RECURSO = { CNC_1: 'CNC1', CNC_2: 'CNC2' };
const DE_CNC = ['cargar', 'iniciar_fresado', 'fin_fresado', 'falla_husillo', 'descargar'];
const esperado = (f) => (f.Activity === 'Cargar_CNC' ? ['cargar'] : f.Activity === 'Fresar' ? ['iniciar_fresado', f.Markov_State === 'Ruptura' ? 'falla_husillo' : 'fin_fresado'] : f.Activity === 'Descargar_CNC' ? ['descargar'] : []);
const t0 = Date.parse(csv[0].Timestamp_Inicio) - g.registrador.eventosCrudos({ soloCerrados: false })[0].ini * 1000;
const seg = (iso) => (Date.parse(iso) - t0) / 1000;
// Cargar_CNC y Descargar_CNC los hace el Brazo: su CNC es la del Fresar siguiente (cargar) o anterior (descargar) del mismo caso.
const porCaso = {};
csv.forEach((f, i) => { f.orden = i; (porCaso[f.Case_ID] ??= []).push(f); });
for (const filasC of Object.values(porCaso)) {
  filasC.forEach((f, i) => {
    if (f.Activity === 'Fresar') f.cnc = RECURSO[f.Resource_ID];
    else if (f.Activity === 'Cargar_CNC') f.cnc = RECURSO[filasC.slice(i).find((x) => x.Activity === 'Fresar')?.Resource_ID];
    else if (f.Activity === 'Descargar_CNC') f.cnc = RECURSO[filasC.slice(0, i).reverse().find((x) => x.Activity === 'Fresar')?.Resource_ID];
  });
}
salida.fidelidad = {};
for (const cnc of Object.values(RECURSO)) {
  const delLog = csv.filter((f) => f.cnc === cnc).sort((a, b) => seg(a.Timestamp_Inicio) - seg(b.Timestamp_Inicio) || a.orden - b.orden).flatMap(esperado);
  const delAutomata = vistos[cnc].map((x) => x.evento).filter((e) => DE_CNC.includes(e)).slice(0, delLog.length);
  const iguales = delLog.length === delAutomata.length && delLog.every((e, i) => e === delAutomata[i]);
  // Lo que el autómata hizo y el log todavía no cuenta: solo puede ser la pieza que quedó dentro de la CNC al cortar el log.
  const sobrantes = vistos[cnc].map((x) => x.evento).filter((e) => DE_CNC.includes(e)).slice(delLog.length);
  salida.fidelidad[cnc] = { eventosLog: delLog.length, eventosAutomata: delAutomata.length + sobrantes.length, iguales, sobrantes };
  revisar(iguales && sobrantes.length <= 3, `${cnc}: los ${delLog.length} eventos del CSV coinciden en orden con el historial del autómata (sobran al final: ${sobrantes.join(', ') || 'ninguno'})`);
}
// Tres casos uno por uno: con chasis, sin chasis y con Fresar repetido.
const traza = (id) => porCaso[id].map((f) => f.Activity);
const ids = Object.keys(porCaso).filter((id) => g.registrador.casos.find((c) => c.id === id)?.resultado === 'terminada');
const elegidos = [
  ids.find((id) => traza(id)[0] === 'Recibir_chasis' && traza(id).filter((a) => a === 'Fresar').length === 1),
  ids.find((id) => traza(id)[0] === 'Cargar_CNC' && traza(id).filter((a) => a === 'Fresar').length === 1),
  ids.find((id) => traza(id).filter((a) => a === 'Fresar').length > 1),
];
salida.tresCasos = elegidos.map((id) => {
  const filasC = porCaso[id];
  const cnc = filasC.find((f) => f.cnc).cnc;
  const enCnc = filasC.filter((f) => f.cnc === cnc);
  const desde = seg(enCnc[0].Timestamp_Inicio) - 1e-6, hasta = seg(enCnc[enCnc.length - 1].Timestamp_Fin) + 1e-6;
  const observado = vistos[cnc].filter((x) => x.t >= desde && x.t <= hasta && DE_CNC.includes(x.evento));
  const coincide = JSON.stringify(enCnc.flatMap(esperado)) === JSON.stringify(observado.map((x) => x.evento));
  const r = {
    caso: id,
    trazaLog: traza(id).join(' → '),
    cnc,
    observado: observado.map((x) => `${x.evento} (${x.de} → ${x.a}, t = ${x.t.toFixed(1)} s)`).join('; '),
    estadosMarkov: enCnc.filter((f) => f.Activity === 'Fresar').map((f) => f.Markov_State).join(', '),
    coincide,
  };
  revisar(coincide, `${id}: ${r.trazaLog}\n        ${cnc}: ${r.observado}`);
  return r;
});

fs.mkdirSync('docs/datos', { recursive: true });
fs.writeFileSync('docs/datos/validacion_fase2.json', JSON.stringify(salida, null, 1));
console.log(`\n${fallas ? `${fallas} FALLA(S)` : 'Todo ok'} · docs/datos/validacion_fase2.json`);
process.exit(fallas ? 1 : 0);
