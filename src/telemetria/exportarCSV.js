// Exportación del Event Log a CSV (Fase 2, guía del Laboratorio 2, sección 5.7.6). Sin motor gráfico ni DOM: se prueba con Node.
// ESTRUCTURA VACÍA: se programa en la sección 5.7.6. Debe abrir en Excel y en PM4Py: UTF-8, separador coma, una fila por
// actividad con las 7 columnas de COLUMNAS (src/telemetria/registrador.js) y comillas solo donde haga falta.

/**
 * @param {import('./registrador.js').Registrador} _registrador
 * @param {{soloCerrados?:boolean}} [_opciones] soloCerrados: deja fuera los casos incompletos.
 * @returns {string} Texto CSV.
 */
export function exportarCSV(_registrador, _opciones = {}) {
  throw new Error('exportarCSV: pendiente (sección 5.7.6 de la guía)');
}
