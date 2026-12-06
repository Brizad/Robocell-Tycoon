// Fase 2, guía 5.7.6: exportación del Event Log a CSV y XES y simulación acelerada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { exportarCSV, celdaCSV } from '../src/telemetria/exportarCSV.js';
import { exportarXES, escaparXML } from '../src/telemetria/exportarXES.js';
import { GeneradorLog } from '../src/telemetria/generarLog.js';
import { COLUMNAS } from '../src/telemetria/registrador.js';
import { cargarModelo } from './ayudas.js';

const modelos = () => ({
  cnc: cargarModelo('cnc.json'), brazo: cargarModelo('brazo.json'), agv: cargarModelo('agv.json'),
  red: cargarModelo('red_agv.json'), redCorregida: cargarModelo('red_agv_corregida.json'),
  supervisor: cargarModelo('supervisor.json'), reparacion: cargarModelo('reparacion_dfa.json'),
});
const generar = (casos, preventivo = false) =>
  new GeneradorLog({ modelos: modelos(), cadena: cargarModelo('markov/herramienta_cnc.json'), redRepuestos: cargarModelo('red_repuestos.json'), casos, preventivo }).completar();

/** Comprueba que un XML está bien formado (etiquetas balanceadas, atributos entre comillas) y cuenta elementos. */
function analizarXML(xml) {
  const pila = [];
  const cuenta = {};
  const cuerpo = xml.replace(/^\uFEFF?<\?xml[^?]*\?>\s*/, '');
  const re = /<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[\w:.-]+="[^"<]*")*)\s*(\/?)>|([^<]+)|(<)/g;
  let m;
  while ((m = re.exec(cuerpo))) {
    if (m[6]) throw new Error(`«<» suelto en ${m.index}`);
    if (m[5] !== undefined) {
      if (/&(?!amp;|lt;|gt;|quot;|apos;)/.test(m[5])) throw new Error('& sin escapar');
      if (m[5].trim() && pila.length === 0) throw new Error('texto fuera de la raíz');
      continue;
    }
    const [, cierre, nombre, , vacio] = m;
    if (cierre) {
      if (pila.pop() !== nombre) throw new Error(`</${nombre}> no cierra lo abierto`);
    } else {
      cuenta[nombre] = (cuenta[nombre] ?? 0) + 1;
      if (!vacio) pila.push(nombre);
    }
  }
  if (pila.length) throw new Error(`sin cerrar: ${pila.join(', ')}`);
  return cuenta;
}

test('el XES de 5 casos es XML válido y tiene 5 trazas (guía 5.7.6, punto 5)', () => {
  const g = generar(5);
  const xml = exportarXES(g.registrador, g.opcionesExportar);
  const c = analizarXML(xml);
  assert.equal(c.log, 1);
  assert.equal(c.trace, 5);
  assert.equal(c.extension, 4);
  const filas = g.registrador.filas(g.opcionesExportar);
  assert.equal(c.event, filas.length * 2, 'un evento start y uno complete por actividad');
  for (const ext of ['concept', 'time', 'org', 'lifecycle']) assert.match(xml, new RegExp(`prefix="${ext}"`));
  assert.match(xml, /key="lifecycle:transition" value="start"/);
  assert.match(xml, /key="markov:state" value="(Nueva|Desgaste_Medio|Alerta_Vibracion|Ruptura)"/);
  assert.match(xml, /<date key="time:timestamp" value="2026-01-01T\d{2}:\d{2}:\d{2}\.\d{3}Z"\/>/);
});

test('CSV: BOM, encabezado de la guía, una fila por actividad y comillas solo donde hace falta', () => {
  const g = generar(5);
  const csv = exportarCSV(g.registrador, g.opcionesExportar);
  assert.ok(csv.startsWith('\uFEFF'));
  const lineas = csv.slice(1).trimEnd().split('\r\n');
  assert.equal(lineas[0], 'Case_ID,Activity,Timestamp_Inicio,Timestamp_Fin,Resource_ID,Markov_State,Lifecycle');
  assert.equal(lineas.length - 1, g.registrador.filas(g.opcionesExportar).length);
  assert.ok(lineas.slice(1).every((l) => l.split(',').length === COLUMNAS.length));
  assert.equal(celdaCSV('a,b'), '"a,b"');
  assert.equal(celdaCSV('di "hola"'), '"di ""hola"""');
  assert.equal(celdaCSV('PZA-0001'), 'PZA-0001');
  assert.equal(escaparXML('a<b & "c"'), 'a&lt;b &amp; &quot;c&quot;');
});

test('modo rápido: 300 casos cerrados exactos, misma semilla = mismo log; Fresar repetido cerca de π_Ruptura', () => {
  const a = generar(300);
  const b = generar(300);
  const xa = exportarXES(a.registrador, a.opcionesExportar);
  assert.equal(xa, exportarXES(b.registrador, b.opcionesExportar), 'reproducible');
  assert.equal(analizarXML(xa).trace, 300);
  const casos = new Set(a.registrador.filas(a.opcionesExportar).map((f) => f.Case_ID));
  assert.equal(casos.size, 300);
  const fresar = a.registrador.filas(a.opcionesExportar).filter((f) => f.Activity === 'Fresar');
  const rupturas = fresar.filter((f) => f.Markov_State === 'Ruptura').length / fresar.length;
  assert.ok(Math.abs(rupturas - 0.0645) < 0.03, `fracción de fresados con Ruptura ${rupturas}`);
});

test('el log mejorado (cambio preventivo) tiene menos Fresar repetidos que el base con la misma semilla', () => {
  const base = generar(300, false);
  const mejor = generar(300, true);
  const repetidos = (g) => g.registrador.filas(g.opcionesExportar).filter((f) => f.Activity === 'Fresar').length - 300;
  assert.ok(repetidos(mejor) < repetidos(base), `${repetidos(mejor)} < ${repetidos(base)}`);
  assert.ok(mejor.herramientas.contadores.preventivos > 0);
});
