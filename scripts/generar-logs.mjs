// Genera los dos Event Logs de la sección 5.9 con la misma semilla (2026): el BASE (política automática del GDD) y el MEJORADO
// (la misma política con el cambio preventivo de la herramienta en Alerta_Vibracion). Usa el mismo núcleo que el modo rápido del
// título (src/telemetria/generarLog.js). Uso: node scripts/generar-logs.mjs [casos]  (300 por defecto)
// Salida: analisis/logs/entrega/{base,mejorado}.{csv,xes} y resumen.json.
import fs from 'node:fs';
import { GeneradorLog } from '../src/telemetria/generarLog.js';
import { exportarCSV } from '../src/telemetria/exportarCSV.js';
import { exportarXES } from '../src/telemetria/exportarXES.js';

const casos = Number(process.argv[2] ?? 300);
const M = (f) => JSON.parse(fs.readFileSync(new URL(`../src/sed/modelos/${f}`, import.meta.url), 'utf8'));
const modelos = { cnc: M('cnc.json'), brazo: M('brazo.json'), agv: M('agv.json'), red: M('red_agv.json'), redCorregida: M('red_agv_corregida.json'), supervisor: M('supervisor.json'), reparacion: M('reparacion_dfa.json') };
const dir = new URL('../analisis/logs/entrega/', import.meta.url);
fs.mkdirSync(dir, { recursive: true });
const resumen = {};
for (const [nombre, preventivo] of [['base', false], ['mejorado', true]]) {
  const g = new GeneradorLog({ modelos, cadena: M('markov/herramienta_cnc.json'), redRepuestos: M('red_repuestos.json'), casos, preventivo }).completar();
  const op = g.opcionesExportar;
  fs.writeFileSync(new URL(`${nombre}.csv`, dir), exportarCSV(g.registrador, op));
  fs.writeFileSync(new URL(`${nombre}.xes`, dir), exportarXES(g.registrador, { ...op, nombre: `RoboCell Tycoon · log ${nombre}` }));
  const filas = g.registrador.filas(op);
  const ids = new Set(filas.map((f) => f.Case_ID));
  const tc = g.registrador.tiemposDeCiclo().filter((c) => ids.has(c.id));
  const fresar = filas.filter((f) => f.Activity === 'Fresar');
  const r = g.herramientas.resumen();
  resumen[nombre] = {
    politica: preventivo ? 'GDD + cambio preventivo en Alerta_Vibracion' : 'política automática del GDD (piloto)',
    casos: ids.size,
    eventos: filas.length,
    eventosXES: filas.length * 2,
    segundosSimulados: g.segundos,
    reintentos: g.reintentos,
    cicloMedio: +(tc.reduce((s, c) => s + c.ciclo, 0) / tc.length).toFixed(3),
    fresados: fresar.length,
    fresarRepetido: fresar.length - ids.size,
    casosConFresarRepetido: new Set(fresar.filter((f) => f.Markov_State === 'Ruptura').map((f) => f.Case_ID)).size,
    desechadas: g.registrador.casos.filter((c) => ids.has(c.id) && c.resultado === 'desechada').length,
    rupturas: r.rupturas,
    preventivos: r.preventivos,
    frecuenciasMarkov: r.frecuencias,
  };
  console.log(nombre, JSON.stringify(resumen[nombre]));
}
fs.writeFileSync(new URL('resumen.json', dir), JSON.stringify(resumen, null, 2) + '\n');
