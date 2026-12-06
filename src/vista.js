// Modos de vista (docs/GDD.md, sección 19.13): «Modo juego» y «Modo análisis». Solo cambian QUÉ SE VE: las reglas, los modelos
// (autómatas, red de Petri y cadenas de Markov), el puntaje, los controles y el Event Log son los mismos en los dos.
//  - Modo juego (por defecto): la fábrica, el reloj, el puntaje, las entregas, la barra de control, la herramienta de cada CNC,
//    el radar como un solo círculo de color y alertas con frases simples.
//  - Modo análisis (tecla O): todo el HUD que pide la guía (fichas p1–p10 con m/k, radar con M0, M1…, contador k, botones
//    Markov y Log, Inspector y Red) y alertas con la razón formal.
// Sin Phaser ni DOM: se prueba con Node.

export const MODO_JUEGO = 'juego';
export const MODO_ANALISIS = 'analisis';

/** Normaliza un valor guardado: 'analisis' o 'juego' (cualquier otra cosa es null). */
export function modoValido(m) {
  return m === MODO_ANALISIS || m === MODO_JUEGO ? m : null;
}

export const otroModo = (m) => (m === MODO_ANALISIS ? MODO_JUEGO : MODO_ANALISIS);

/**
 * Modo con que empieza la planta. El tutorial siempre empieza en Modo juego. Si no, manda el que ya se eligió en esta partida
 * (al pasar de un turno al siguiente) y luego el último que eligió el jugador (guardado); sin nada, Modo juego.
 */
export function modoInicial({ tutorial = false, partida = null, guardado = null } = {}) {
  if (tutorial && !modoValido(partida)) return MODO_JUEGO;
  return modoValido(partida) ?? modoValido(guardado) ?? MODO_JUEGO;
}

/** Texto del botón: dice a qué modo se pasa al pulsarlo. */
export const textoBotonModo = (m) => (m === MODO_ANALISIS ? 'Modo juego (O)' : 'Modo análisis (O)');

/** Explicación del botón (al pasar el mouse o al tocarlo). */
export const TIP_MODO = {
  [MODO_JUEGO]: 'O: Modo análisis. Muestra la teoría: fichas p1–p10 (m/k), radar con M0, M1…, paso k, Markov, Log, Inspector y Red.',
  [MODO_ANALISIS]: 'O: Modo juego. Solo la fábrica, el puntaje y las entregas. Las reglas y el log no cambian.',
};

/** Rótulos del mapa que se ven siempre; los demás, en Modo juego, salen solo al pasar el mouse. */
export const ROTULOS_SIEMPRE = ['CNC 1', 'CNC 2', 'Brazo', 'Mesa'];

/** Radar en Modo juego: solo el color, con una frase sin marcados. */
export const TIP_RADAR_JUEGO = 'Radar. Verde: todo bien. Amarillo: cuidado, atender otro AGV ahora traba la celda. Rojo: celda trabada.';
