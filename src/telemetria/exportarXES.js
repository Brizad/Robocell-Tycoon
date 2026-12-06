// Exportación del Event Log a XES (IEEE 1849-2016) (Fase 2, guía del Laboratorio 2, sección 5.7.6). Sin motor gráfico ni DOM.
// Extensiones Concept, Time, Organizational y Lifecycle. Una <trace> por caso (concept:name = Case_ID, más los atributos del caso)
// y dos <event> por actividad: start (Timestamp_Inicio) y complete (Timestamp_Fin), con concept:name, time:timestamp,
// org:resource, lifecycle:transition y markov:state.

/** Escapa un texto para un atributo XML. */
export function escaparXML(t) {
  return String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

const cadena = (clave, valor) => `<string key="${clave}" value="${escaparXML(valor)}"/>`;
const fecha = (clave, valor) => `<date key="${clave}" value="${valor}"/>`;

/**
 * @param {import('./registrador.js').Registrador} registrador
 * @param {{soloCerrados?:boolean, nombre?:string}} [opciones]
 * @returns {string} Documento XES (XML).
 */
export function exportarXES(registrador, { soloCerrados = false, nombre = 'RoboCell Tycoon' } = {}) {
  const filas = registrador.filas({ soloCerrados });
  const atributos = new Map(registrador.casos.map((c) => [c.id, c]));
  const porCaso = new Map();
  for (const f of filas) {
    if (!porCaso.has(f.Case_ID)) porCaso.set(f.Case_ID, []);
    porCaso.get(f.Case_ID).push(f);
  }
  const L = [];
  L.push('<?xml version="1.0" encoding="UTF-8"?>');
  L.push('<log xes.version="1849-2016" xes.features="nested-attributes" xmlns="http://www.xes-standard.org/">');
  L.push('  <extension name="Concept" prefix="concept" uri="http://www.xes-standard.org/concept.xesext"/>');
  L.push('  <extension name="Time" prefix="time" uri="http://www.xes-standard.org/time.xesext"/>');
  L.push('  <extension name="Organizational" prefix="org" uri="http://www.xes-standard.org/org.xesext"/>');
  L.push('  <extension name="Lifecycle" prefix="lifecycle" uri="http://www.xes-standard.org/lifecycle.xesext"/>');
  L.push(`  <global scope="trace">${cadena('concept:name', '__INVALID__')}</global>`);
  L.push(`  <global scope="event">${cadena('concept:name', '__INVALID__')}${fecha('time:timestamp', '1970-01-01T00:00:00.000Z')}${cadena('lifecycle:transition', 'complete')}${cadena('org:resource', '__INVALID__')}${cadena('markov:state', '__INVALID__')}</global>`);
  L.push('  <classifier name="Activity" keys="concept:name"/>');
  L.push('  <classifier name="Activity_Lifecycle" keys="concept:name lifecycle:transition"/>');
  L.push(`  ${cadena('concept:name', nombre)}`);
  if (registrador.semilla !== null && registrador.semilla !== undefined) L.push(`  <int key="semilla" value="${registrador.semilla}"/>`);
  for (const [id, eventos] of porCaso) {
    const c = atributos.get(id) ?? {};
    L.push('  <trace>');
    L.push(`    ${cadena('concept:name', id)}`);
    if (c.resultado) L.push(`    ${cadena('resultado', c.resultado)}`);
    if (c.turno !== undefined) L.push(`    <int key="turno" value="${c.turno}"/>`);
    if (c.cnc) L.push(`    ${cadena('cnc', c.cnc)}`);
    L.push(`    <boolean key="chasis" value="${c.chasis ? 'true' : 'false'}"/>`);
    for (const e of eventos) {
      for (const [transicion, marca] of [['start', e.Timestamp_Inicio], ['complete', e.Timestamp_Fin]]) {
        L.push(`    <event>${cadena('concept:name', e.Activity)}${fecha('time:timestamp', marca)}${cadena('org:resource', e.Resource_ID)}${cadena('lifecycle:transition', transicion)}${cadena('markov:state', e.Markov_State)}</event>`);
      }
    }
    L.push('  </trace>');
  }
  L.push('</log>');
  return L.join('\n') + '\n';
}
