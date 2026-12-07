// Pantalla completa (docs/GDD.md, sección 18.10). Se usa la API del navegador directamente sobre #game-container:
// el método de Phaser crea un contenedor extra y lanza errores sin capturar si el navegador niega el permiso.

/** Entra o sale de pantalla completa. Nunca lanza: si el navegador no lo permite, no pasa nada. */
export function alternarPantallaCompleta() {
  try {
    const doc = globalThis.document;
    if (!doc) return;
    const quitar = (promesa) => promesa?.catch?.(() => {});
    if (doc.fullscreenElement) quitar(doc.exitFullscreen?.());
    else quitar((doc.getElementById('game-container') ?? doc.documentElement).requestFullscreen?.());
  } catch {
    /* sin pantalla completa */
  }
}

/**
 * ¿Celular? (sección 19.18: el panel de la máquina va abajo en vez del lado). Pantalla táctil de dedo (pointer: coarse) y el lado
 * corto de la pantalla de 600 px o menos. Con ?panel=abajo o ?panel=lado en la dirección se fuerza (pruebas).
 */
export function esCelular() {
  try {
    const forzado = new URLSearchParams(globalThis.location?.search ?? '').get('panel');
    if (forzado === 'abajo') return true;
    if (forzado === 'lado') return false;
    const dedo = !!globalThis.matchMedia?.('(pointer: coarse)').matches;
    const s = globalThis.screen;
    return dedo && !!s && Math.min(s.width, s.height) <= 600;
  } catch {
    return false;
  }
}
