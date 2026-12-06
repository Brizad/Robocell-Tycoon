// Exportación del Event Log a CSV (Fase 2, guía del Laboratorio 2, sección 5.7.6). Sin motor gráfico ni DOM: se prueba con Node.
// UTF-8 con BOM (para que Excel lea las tildes), separador coma, encabezado fijo y una fila por actividad con las 7 columnas de
// COLUMNAS; un texto con coma, comillas o salto de línea va entre comillas (RFC 4180). Fin de línea CRLF, como espera Excel.

import { COLUMNAS } from './registrador.js';

const BOM = '\uFEFF';

/** Celda CSV: entre comillas solo si hace falta, con las comillas internas duplicadas. */
export function celdaCSV(valor) {
  const t = String(valor ?? '');
  return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

/**
 * @param {import('./registrador.js').Registrador} registrador
 * @param {{soloCerrados?:boolean, bom?:boolean}} [opciones] soloCerrados: deja fuera los casos incompletos y los abiertos.
 * @returns {string} Texto CSV.
 */
export function exportarCSV(registrador, { soloCerrados = false, bom = true } = {}) {
  const filas = registrador.filas({ soloCerrados });
  const lineas = [COLUMNAS.join(','), ...filas.map((f) => COLUMNAS.map((c) => celdaCSV(f[c])).join(','))];
  return (bom ? BOM : '') + lineas.join('\r\n') + '\r\n';
}
