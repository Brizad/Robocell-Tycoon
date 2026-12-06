// Descarga de un archivo desde el navegador (Fase 2, guía del Laboratorio 2, sección 5.7.6): Blob y un enlace temporal, sin
// servidor. Única pieza de la telemetría que usa el DOM: el registrador y los exportadores no lo tocan.

/** Proyecto en el nombre de los archivos. */
export const PROYECTO = 'robocell';

/**
 * Nombre <proyecto>_semilla<S>_<fecha>.<ext> (guía 5.7.6). La fecha es la del log (FECHA_BASE_LOG + tiempo simulado del último
 * evento), no la del computador: la misma semilla da el mismo nombre (decisión F2-A18).
 */
export function nombreArchivo(registrador, extension, sufijo = '') {
  const ultimo = registrador.eventosCrudos().at(-1);
  const fecha = registrador.marca(ultimo ? ultimo.fin : 0).slice(0, 10);
  return `${PROYECTO}_semilla${registrador.semilla ?? 'x'}_${fecha}${sufijo}.${extension}`;
}

/**
 * @param {string} nombre Nombre del archivo, por ejemplo «robocell_semilla2026_2026-01-01.xes».
 * @param {string} contenido Texto del archivo.
 * @param {string} [tipo] Tipo MIME (text/csv o application/xml).
 */
export function descargar(nombre, contenido, tipo = 'text/plain') {
  const blob = new Blob([contenido], { type: `${tipo};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  // Para las pruebas en el navegador: el último archivo «descargado».
  window.__ultimaDescarga = { nombre, tipo, largo: contenido.length, contenido: contenido.length < 2e6 ? contenido : null };
}
