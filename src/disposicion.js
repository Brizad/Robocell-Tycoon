// Disposición del HUD general (docs/arte.md, sección 8): zonas y botones de la barra, en píxeles lógicos de 960 x 540.
// Sin Phaser: la prueba test/disposicion.test.js comprueba que nada se encima, que todo cabe y que los botones miden al menos 44 px.

export const ANCHO_LOGICO = 960;
export const ALTO_LOGICO = 540;
export const BOTON_TACTIL = 44; // mínimo táctil

export const ZONAS = {
  reloj: { x: 8, y: 8, ancho: 116, alto: 40 },
  puntaje: { x: 438, y: 8, ancho: 192, alto: 40 }, // puntaje y barra de objetivo (piezas, progreso y tiempo); Fase 2: deja sitio a x8
  radar: { x: 770, y: 8, ancho: 182, alto: 40 },
  fichas: { x: 8, y: 450, ancho: 352, alto: 82 }, // Fase 2: 10 lugares de 34 px; a su derecha, los botones Markov y Log
  alertas: { x: 540, y: 450, ancho: 412, alto: 82 },
  tarjetas: { x: 300, y: 52, ancho: 366, alto: 34 }, // 3 tarjetas de 118 px
};

const boton = (x, y, ancho = BOTON_TACTIL, alto = BOTON_TACTIL) => ({ x, y, ancho, alto });

export const BOTONES = {
  pantalla: boton(126, 4),
  ayuda: boton(170, 4),
  silencio: boton(214, 4),
  vel1: boton(258, 4),
  vel2: boton(302, 4),
  vel4: boton(346, 4),
  vel8: boton(390, 4), // Fase 2 (guía 5.6)
  pausa: boton(634, 4),
  inspector: boton(678, 4),
  red: boton(722, 4),
  // Orden de la pantalla (sección 19.14): el AGV 2 (a la izquierda en la planta) antes que el AGV 1.
  despachoAGV2: boton(424, 450, 54, 44),
  despachoAGV1: boton(482, 450, 54, 44),
  controlador: boton(424, 496, 112, 44),
  // Fase 2 (guía 5.6, docs/arte.md 13.3): panel de Markov (M) y exportar el Event Log (E), entre las fichas y los AGV.
  markov: boton(364, 450, 56, 44),
  log: boton(364, 496, 56, 44),
  // Barra de control fija (docs/GDD.md, sección 18.20), en y 400–446, justo encima de las fichas y las alertas:
  // el brazo a la izquierda (6 botones), las dos CNC a la derecha y los AGV en el centro de abajo (los 3 de arriba).
  // En el hueco del medio (x 428–596) se sigue viendo la punta de la planta con la base del AGV 2.
  // Orden de la pantalla (sección 19.14): la CNC 2 (a la izquierda en la planta) antes que la CNC 1. «Meter o sacar» (D) es un
  // solo botón: dice «Meter bloque» o «Sacar pieza» según el estado de la CNC.
  ir2: boton(8, 400, 66, 46),
  ir1: boton(78, 400, 66, 46),
  abrir: boton(148, 400, 66, 46),
  pieza: boton(218, 400, 66, 46),
  cerrar: boton(288, 400, 66, 46),
  volver: boton(358, 400, 66, 46),
  // Fase 2 (guía 5.7.2): cada «Fresar» cede 50 px al botón del cambio preventivo de su herramienta (tecla V).
  fresar2: boton(600, 400, 124, 46),
  herr2: boton(728, 400, 46, 46),
  fresar1: boton(778, 400, 124, 46),
  herr1: boton(906, 400, 46, 46),
  // Modos de vista (docs/GDD.md, sección 19.13): «Modo análisis (O)» / «Modo juego (O)», bajo el radar y siempre visible.
  modo: boton(886, 52, 66, 44),
};

// Radar en Modo juego: solo el círculo de color (el resto de la zona del radar queda libre).
export const RADAR_JUEGO = { x: 770, y: 8, ancho: 40, alto: 40 };
// Con el panel de una máquina a la derecha (x 492–952) el botón del modo pasa a su izquierda, entre el cuadro del tutorial
// (x 8–418) y el panel. Las tarjetas de entregas se corren a x 30–396 (y «+n» a x 400–416) para dejarle sitio.
export const BOTON_MODO_ALTERNO = { x: 422, y: 52 };

// Botón de la barra de control de cada verbo (ids de src/sed/controles.js).
export const BOTON_DE_VERBO = {
  ir1: 'ir1', ir2: 'ir2', abrir: 'abrir', pieza: 'pieza', cerrar: 'cerrar', volver: 'volver',
  fresar1: 'fresar1', fresar2: 'fresar2', agv1: 'despachoAGV1', agv2: 'despachoAGV2', herr1: 'herr1', herr2: 'herr2',
};

// Panel de la máquina seleccionada (HUDMaquina): a la izquierda o a la derecha, de y = 56 a y = 396. No tapa la barra de control.
// Lista de los últimos 10 eventos del log (tecla L, decisión F2-6), a la derecha, bajo el aviso de logro.
export const LISTA_LOG = { x: 560, y: 112, ancho: 392, alto: 196 }; // bajo el aviso de logro (y 50–107)
// Menú «Exportar Event Log» (tecla E, guía 5.7.6): encima del botón Log, sin tapar la barra de control (y 400). La fila de abajo
// abre la lista de los últimos eventos, que en un celular no tiene tecla L (guía 5.10 d; decisión F2-A28).
export const MENU_EXPORTAR = { x: 364, y: 236, ancho: 236, alto: 160 };

export const PANEL_MAQUINA = { y: 56, alto: 340, ancho: 460, xIzquierda: 8, xDerecha: 492 };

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
export const ROCIO_JUEGO = { x: 12, y: 456, ancho: 344, alto: 72 };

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
  submenu: { x: 335, y: 150, ancho: 290, alto: 34, paso: 45, filas: 7 },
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
