// Exportación del Event Log a XES (IEEE 1849) (Fase 2, guía del Laboratorio 2, sección 5.7.6). Sin motor gráfico ni DOM.
// ESTRUCTURA VACÍA: se programa en la sección 5.7.6. Extensiones concept, time, org y lifecycle: cada traza es un caso
// (concept:name = Case_ID) y cada actividad da dos eventos (lifecycle:transition start y complete) con time:timestamp,
// org:resource y el atributo markov:state.

/**
 * @param {import('./registrador.js').Registrador} _registrador
 * @param {{soloCerrados?:boolean}} [_opciones]
 * @returns {string} Documento XES (XML).
 */
export function exportarXES(_registrador, _opciones = {}) {
  throw new Error('exportarXES: pendiente (sección 5.7.6 de la guía)');
}
