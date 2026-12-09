// Disposición del HUD general (docs/arte.md, sección 8): zonas y botones de la barra, en píxeles lógicos de 960 x 540.
// Sin Phaser: la prueba test/disposicion.test.js comprueba que nada se encima, que todo cabe y que los botones miden al menos 44 px.

export const ANCHO_LOGICO = 960;
export const ALTO_LOGICO = 540;
export const BOTON_TACTIL = 44; // mínimo táctil

// Vista de la planta al empezar (sección 19.17): un poco más cerca y bajada, para que la fábrica llene el hueco entre el HUD de
// arriba y la barra de teclas de abajo sin cortar ninguna máquina. pantalla = (mundo − s − centro) · zoom + centro.
export const VISTA_INICIAL = { zoom: 1.1, sx: 0, sy: -28 };

// Sección 19.17 (mockup_partida.png): arriba, 4 paneles redondeados (turno y reloj; pausa, sonido, ayuda, pantalla completa y
// velocidades; puntaje y piezas; radar y «Análisis (O)»). Abajo, la barra de teclas centrada (igual en los dos modos). Entre la
// planta y la barra, en y 396–486: Rocío (Modo juego) o las fichas, Markov, Log, Insp. y Red (Modo análisis), y las alertas.
export const ZONAS = {
  reloj: { x: 8, y: 4, ancho: 140, alto: 46 },
  puntaje: { x: 532, y: 4, ancho: 180, alto: 46 }, // ★ puntaje, «Piezas 2/6» y la barra de la meta
  radar: { x: 718, y: 4, ancho: 138, alto: 46 }, // la luz del radar (y, en Modo análisis, los últimos marcados)
  fichas: { x: 124, y: 400, ancho: 352, alto: 82 }, // Modo análisis: 10 lugares de 34 px, a la derecha de Markov, Log, Insp. y Red
  alertas: { x: 570, y: 400, ancho: 382, alto: 82 }, // a la derecha del Carrito 2 (en su base, abajo al centro de la planta)
  tarjetas: { x: 300, y: 52, ancho: 366, alto: 34 }, // 3 tarjetas de 118 px
};

const boton = (x, y, ancho = BOTON_TACTIL, alto = BOTON_TACTIL) => ({ x, y, ancho, alto });

/** Barra de teclas (sección 19.17): grupos de izquierda a derecha como en la pantalla, centrada abajo. */
export const BARRA_TECLAS = { y: 490, alto: 44, hueco: 4, huecoGrupo: 12 };
export const GRUPOS_BARRA = [
  // Brazo (naranja). Orden de la pantalla (sección 19.14): la Fresadora 2 (a la izquierda en la planta) antes que la 1.
  [['ir2', 62], ['ir1', 62], ['abrir', 62], ['pieza', 62], ['cerrar', 62], ['volver', 62]],
  // Fresadoras (verde) y, junto a cada una, su herramienta (morado, tecla V).
  [['fresar2', 74], ['herr2', 44], ['fresar1', 74], ['herr1', 44]],
  // Carritos (azul).
  [['despachoAGV2', 64], ['despachoAGV1', 64]],
  // Sistema (gris): el Controlador de celda.
  [['controlador', 84]],
];
/** Color de cada tecla según su grupo. */
export const TONO_TECLA = {
  ir2: 'naranja', ir1: 'naranja', abrir: 'naranja', pieza: 'naranja', cerrar: 'naranja', volver: 'naranja',
  fresar2: 'verde', fresar1: 'verde', herr2: 'morado', herr1: 'morado', despachoAGV2: 'azul', despachoAGV1: 'azul', controlador: 'gris',
};

/**
 * Posición de cada tecla de la barra, centrada en los 960 px. `incluir(clave)` deja fuera las que no hay en esta partida (sin
 * cadenas de Markov no hay teclas de herramienta) y el resto se vuelve a centrar.
 * @returns {Record<string, {x:number, y:number, ancho:number, alto:number}>}
 */
export function barraTeclas(incluir = () => true) {
  const B = BARRA_TECLAS;
  const grupos = GRUPOS_BARRA.map((g) => g.filter(([clave]) => incluir(clave))).filter((g) => g.length);
  const anchoGrupo = (g) => g.reduce((s, [, w]) => s + w, 0) + (g.length - 1) * B.hueco;
  const total = grupos.reduce((s, g) => s + anchoGrupo(g), 0) + (grupos.length - 1) * B.huecoGrupo;
  let x = Math.round((ANCHO_LOGICO - total) / 2);
  const r = {};
  grupos.forEach((g, i) => {
    if (i > 0) x += B.huecoGrupo;
    g.forEach(([clave, w], j) => {
      if (j > 0) x += B.hueco;
      r[clave] = { x, y: B.y, ancho: w, alto: B.alto };
      x += w;
    });
  });
  return r;
}

export const BOTONES = {
  // Arriba: un panel con pausa, sonido, ayuda, pantalla completa y las 4 velocidades (Fase 2: x8).
  pausa: boton(156, 4),
  silencio: boton(202, 4),
  ayuda: boton(248, 4),
  pantalla: boton(294, 4),
  vel1: boton(340, 4),
  vel2: boton(386, 4),
  vel4: boton(432, 4),
  vel8: boton(478, 4), // Fase 2 (guía 5.6)
  // Modos de vista (19.13): «Análisis (O)» / «Juego (O)», arriba a la derecha junto al radar, siempre visible.
  modo: boton(862, 4, 90, 46),
  // Modo análisis, entre la planta y la barra: Markov (M) y Log (E) (guía 5.6, docs/arte.md 13.3), Inspector (I) y Red (B).
  // Modo análisis: en el borde izquierdo, fuera del panel de Markov (x 160–800, y 70–470), que así no tapa «Markov» ni «Log».
  markov: boton(8, 396, 54, 44),
  log: boton(8, 442, 54, 44),
  inspector: boton(66, 396, 54, 44),
  red: boton(66, 442, 54, 44),
  // Barra de teclas (docs/GDD.md, secciones 18.20 y 19.17): un botón (y una tecla) por evento del autómata.
  // «Meter o sacar» (D) es un solo botón: dice «Meter bloque» o «Sacar pieza» según el estado de la CNC.
  ...barraTeclas(),
};

// Radar en Modo juego: solo la luz (el resto del panel queda libre).
export const RADAR_JUEGO = { x: 718, y: 4, ancho: 46, alto: 46 };

// Botón de la barra de control de cada verbo (ids de src/sed/controles.js).
export const BOTON_DE_VERBO = {
  ir1: 'ir1', ir2: 'ir2', abrir: 'abrir', pieza: 'pieza', cerrar: 'cerrar', volver: 'volver',
  fresar1: 'fresar1', fresar2: 'fresar2', agv1: 'despachoAGV1', agv2: 'despachoAGV2', herr1: 'herr1', herr2: 'herr2',
};

// Panel de la máquina seleccionada (HUDMaquina).
// Lista de los últimos 10 eventos del log (tecla L, decisión F2-6), a la derecha, bajo el aviso de logro.
export const LISTA_LOG = { x: 560, y: 112, ancho: 392, alto: 196 }; // bajo el aviso de logro (y 50–107)
// Menú «Exportar Event Log» (tecla E, guía 5.7.6): encima del botón Log, sin tapar la barra de control (y 400). La fila de abajo
// abre la lista de los últimos eventos, que en un celular no tiene tecla L (guía 5.10 d; decisión F2-A28).
export const MENU_EXPORTAR = { x: 8, y: 230, ancho: 236, alto: 160 };

// Sección 19.18: PANEL LATERAL a la derecha, el 36 % del ancho (346 px), de bajo el HUD de arriba (y 60) hasta sobre la barra de
// teclas (y 486): la barra queda a la vista. La placa del título y la X sobresalen 8 px por arriba (y 52, justo bajo el HUD,
// que llega a y 50).
// En el celular el panel va ABAJO, a todo el ancho (tapa la barra de teclas mientras está abierto: lleva sus propias teclas).
export const PANEL_MAQUINA = { x: 606, y: 60, ancho: 346, alto: 426 };
export const PANEL_MAQUINA_ABAJO = { x: 8, y: 300, ancho: 944, alto: 236 };
// Área del diagrama del autómata dentro de cada panel (coordenadas del panel).
export const AREAS_DIAGRAMA = {
  lado: { x: 12, y: 58, ancho: 322, alto: 228 },
  abajo: { x: 12, y: 58, ancho: 560, alto: 172 },
};
// Interior de cada panel: pestañas, cuerpo (Acciones, Composición y la consola usan todo), leyenda, teclas de eventos e historial.
export const INTERIOR_PANEL = {
  lado: {
    cuerpo: { x: 12, y: 58, ancho: 322, alto: 360 },
    grafo: AREAS_DIAGRAMA.lado,
    leyenda: { x: 12, y: 289 },
    teclas: { x: 12, y: 304, ancho: 322 },
    historial: { x: 12, y: 356, ancho: 322, alto: 62 },
  },
  abajo: {
    cuerpo: { x: 12, y: 58, ancho: 920, alto: 172 },
    grafo: AREAS_DIAGRAMA.abajo,
    leyenda: { x: 584, y: 106 },
    teclas: { x: 584, y: 58, ancho: 348 },
    historial: { x: 584, y: 122, ancho: 348, alto: 108 },
  },
};
/** Zona que la cámara deja libre para la fábrica mientras el panel está abierto (para correrla a la izquierda o hacia arriba). */
export const VISTA_CON_PANEL = {
  lado: { x: 8, y: 58, ancho: PANEL_MAQUINA.x - 16, alto: 486 - 58 },
  abajo: { x: 8, y: 56, ancho: 944, alto: PANEL_MAQUINA_ABAJO.y - 10 - 56 },
};

// Inspector a pantalla completa (docs/GDD.md, sección 18.21): pestaña «Matrices» en 2 zonas sin solapes.
// Arriba las tablas Pre, Post y A; abajo a la izquierda la ecuación de estado y abajo a la derecha «Probar disparo».
export const ZONAS_INSPECTOR = {
  cabecera: { x: 0, y: 0, ancho: ANCHO_LOGICO, alto: 30 },
  tutorial: { x: 12, y: 31, ancho: ANCHO_LOGICO - 24, alto: 14 }, // línea pequeña del tutorial (si hay)
  tablas: { x: 12, y: 46, ancho: ANCHO_LOGICO - 24, alto: 254 },
  ecuacion: { x: 12, y: 306, ancho: 462, alto: 226 },
  probar: { x: 486, y: 306, ancho: 462, alto: 226 },
};
// Medidas de las tablas del Inspector: con 10 lugares (p10 con el Controlador) y 8 transiciones deben caber en la zona «tablas».
export const TABLAS_INSPECTOR = { celda: 24, alto: 17, etiqueta: 172, hueco: 14, cabecera: 100 };

// Vida de videojuego (sección 19.15): tarjeta de misión del inicio del turno (centrada, bajo las tarjetas de pedidos y sobre la
// barra de control) y la Ing. Rocío en la partida (abajo a la izquierda: en Modo juego ahí no hay nada; las fichas solo salen en
// Modo análisis, y los botones Markov y Log empiezan en x 364).
export const MISION = { y: 214, ancho: 600, alto: 226 };
export const ROCIO_JUEGO = { x: 10, y: 404, ancho: 350, alto: 78 }; // sección 19.17: círculo dorado y globo, sobre la barra de teclas

// Menú principal (docs/GDD.md, sección 19.16; mockup_menu.png): la fábrica completa detrás, el logo arriba al centro, 3 botones
// centrados (JUGAR, TUTORIAL y MÁS), el jugador arriba a la derecha, el récord abajo a la izquierda y Rocío en un círculo dorado
// abajo a la derecha con su globo a la izquierda. MÁS cambia los 3 botones por su submenú (7 botones) en la misma columna.
// Cajas en píxeles lógicos (x, y arriba a la izquierda) para la prueba de solapes; los botones se dibujan centrados en su caja.
export const MENU_TITULO = {
  logo: { x: 300, y: 18, ancho: 360, alto: 118, cx: 480, cy: 78, escala: 0.8 },
  jugar: { x: 330, y: 202, ancho: 300, alto: 70 },
  tutorial: { x: 355, y: 296, ancho: 250, alto: 50 },
  mas: { x: 355, y: 366, ancho: 250, alto: 50 },
  jugador: { x: 776, y: 12, ancho: 172, alto: 36 }, // el chip crece hacia la izquierda desde x + ancho
  record: { x: 16, y: 482, ancho: 200, alto: 42 },
  rocio: { x: 808, y: 392, ancho: 132, alto: 132, cx: 874, cy: 458, radio: 60 },
  globo: { x: 478, y: 428, ancho: 314, alto: 62 }, // crece hacia arriba desde y + alto; la cola apunta a Rocío
  // MÁS: hasta 9 botones (Ranking solo si el ranking público responde). Mientras está abierto se esconden el globo de Rocío y
  // las dos insignias de abajo, que quedan bajo la columna.
  submenu: { x: 335, y: 146, ancho: 290, alto: 34, paso: 40, filas: 9 },
  // Insignias públicas abajo, entre el récord y el globo de Rocío: «🏆 Récord mundial: apodo · puntaje» y, debajo,
  // «🌍 N partidas · M visitas».
  mundial: { x: 228, y: 461, ancho: 244, alto: 28 },
  estadisticas: { x: 228, y: 494, ancho: 244, alto: 28 },
};

// MÁS → «Ranking» (ranking público): pestañas Histórico / Esta semana / Recientes y la tabla de 10 filas. Píxeles lógicos.
export const PANEL_RANKING = {
  panel: { x: 40, y: 22, ancho: 880, alto: 496 },
  pestanas: { x: 205, y: 62, ancho: 170, alto: 38, hueco: 20 }, // 3 pestañas centradas: 205 + 3 × 170 + 2 × 20 = 755
  tabla: { x: 64, y: 118, ancho: 832, alto: 336, cabecera: 26, fila: 30 },
  nota: { x: 64, y: 466, ancho: 560, alto: 36 },
  cerrar: { x: 756, y: 462, ancho: 140, alto: 44 },
};

// MÁS → «Estadísticas» (contador público): totales, gráfica de 30 días, resumen del año y actividad reciente. Píxeles lógicos.
export const PANEL_ESTADISTICAS = {
  panel: { x: 40, y: 22, ancho: 880, alto: 496 },
  partidas: { x: 64, y: 78, ancho: 212, alto: 90 },
  visitas: { x: 292, y: 78, ancho: 212, alto: 90 },
  grafica: { x: 64, y: 186, ancho: 440, alto: 262 }, // título y leyenda arriba, fechas abajo
  anio: { x: 528, y: 78, ancho: 368, alto: 170 },
  actividad: { x: 528, y: 262, ancho: 368, alto: 186 },
  nota: { x: 64, y: 466, ancho: 560, alto: 36 },
  cerrar: { x: 756, y: 462, ancho: 140, alto: 44 },
};

// «Cómo jugar» (docs/GDD.md, sección 19.16; mockup_como_jugar.png y mockup_tu_fabrica.png): panel con borde dorado, placa del
// título arriba, 3 pestañas y el contenido de cada una. Todo en píxeles lógicos.
export const COMO_JUGAR = {
  panel: { x: 36, y: 26, ancho: 888, alto: 494 },
  placa: { cx: 480, cy: 30 },
  pestanas: { x: 70, y: 64, alto: 30, hueco: 10, anchos: [146, 186, 196] },
  // Pestaña 1 · Tu fábrica: 4 tarjetas (imagen arriba, texto abajo), la franja de la herramienta y Rocío.
  tarjetasFabrica: { x: 70, y: 106, ancho: 192, alto: 226, hueco: 13, altoImagen: 120 },
  herramienta: { x: 70, y: 346, ancho: 596, alto: 96 },
  rocio1: { cx: 834, cy: 392, radio: 52 },
  globo1: { x: 694, y: 452, ancho: 196, alto: 54 },
  siguiente: { x: 70, y: 456, ancho: 150, alto: 44 },
  // Pestaña 2 · Misión y teclas.
  tarjetasMision: { x: 70, y: 104, ancho: 192, alto: 104, hueco: 13 },
  teclado: { x: 70, y: 222, tecla: 70, alto: 54, hueco: 10, desplazamiento: 20 },
  leyenda: { x: 516, y: 226, ancho: 140, fila: 26 },
  rocio2: { cx: 834, cy: 270, radio: 48 },
  globo2: { x: 678, y: 330, ancho: 212, alto: 84 },
  unaPieza: { x: 70, y: 428, ancho: 400, alto: 32 },
  atajos: { x: 70, y: 468, ancho: 400, alto: 18 },
  aJugar: { x: 676, y: 440, ancho: 214, alto: 56 },
  siguiente2: { x: 492, y: 456, ancho: 150, alto: 42 },
  // Pestaña 3 · Colores y teoría: dos columnas.
  colores: { x: 70, y: 106, ancho: 400, alto: 320 },
  teoria: { x: 490, y: 106, ancho: 400, alto: 320 },
};

// Recortes de la imagen de la fábrica (fondo_inicio.webp, 1920 x 1081) para las tarjetas de «Tu fábrica»: [x, y, ancho, alto].
export const RECORTES_FABRICA = {
  fresadora: [250, 350, 420, 284],
  brazo: [780, 320, 440, 297],
  carrito: [380, 690, 310, 209],
  mesa: [712, 730, 488, 330],
};
