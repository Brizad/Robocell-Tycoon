// Configuración global del juego. Sin dependencias: se puede importar desde Node y desde el navegador.
// Valores tomados de docs/arte.md y docs/GDD.md.

// Lienzo del juego (px). La escala FIT lo ajusta a la ventana.
export const ANCHO = 960;
export const ALTO = 540;

// Resolución de dibujo: el canvas mide ANCHO*RES x ALTO*RES y cada cámara usa zoom RES, de modo que todo el código
// sigue usando coordenadas lógicas de 960x540 pero se dibuja nítido al agrandar.
export const RES = 2;

// Rejilla isométrica 2:1: cada celda mide 64 x 32 px.
export const TILE_W = 64;
export const TILE_H = 32;

// Planta de 12 columnas (gx = 0..11) por 10 filas (gy = 0..9).
export const PLANTA = { columnas: 12, filas: 10 };

// Vértice superior de la celda (0, 0) en pantalla. La planta queda centrada en x = 480.
export const ORIGEN = { x: 448, y: 90 };

// Velocidades de simulación permitidas (teclas 1, 2, 4 y 8 y botones x1, x2, x4 y x8). La x8 es de la Fase 2 (guía 5.6).
export const VELOCIDADES = [1, 2, 4, 8];

// Semilla del generador pseudoaleatorio (docs/GDD.md, sección 6).
export const SEMILLA = 2026;

// ---- Fase 2: Cadenas de Markov y Event Log (docs/modelo/markov.md, docs/log.md y GDD, sección 19) ----
// Paso k de la cadena: 1 paso = 1 ciclo de fresado de 10 s de simulación (ficha D.2). En ms, como pide la guía (5.6).
export const PASO_K_MS = 10000;
// Semilla de las cadenas de Markov (la misma del juego, GDD sección 6).
export const SEMILLA_MARKOV = 2026;
// Fecha base de las marcas de tiempo del Event Log: marca = FECHA_BASE_LOG + tiempo de simulación (nunca la hora del computador).
export const FECHA_BASE_LOG = '2026-01-01T06:00:00Z';
// Aviso amarillo del indicador de Markov: P(Ruptura en PASOS_AVISO pasos) ≥ UMBRAL_AVISO (decisión F2-8).
export const UMBRAL_AVISO = 0.5;
export const PASOS_AVISO = 3;
// Repuestos de herramienta al empezar cada turno (lugar Repuestos de red_repuestos.json, decisión F2-A7).
export const REPUESTOS_INICIALES = 2;
// Puntaje de la Fase 2 (GDD 19.4). El −10 no puede ocurrir mientras el cambio solo se habilite en Alerta_Vibracion (F2-A4).
export const PUNTOS_FASE2 = {
  preventivo: 30,
  preventivoInnecesario: -10,
  repuesto: -20,
  emergencia: -40,
  dimensionado: 25, // fin del turno sin reparaciones de emergencia y con 1 repuesto o menos sin usar (decisión F2-A21)
};
// Colores de la herramienta (docs/arte.md 13.1): verde y amarillo de la paleta y los dos colores nuevos 15 y 16.
export const COLORES_HERRAMIENTA = {
  Nueva: 0x2e9e5b,
  Desgaste_Medio: 0xe0b21b,
  Alerta_Vibracion: 0xd9621a,
  Ruptura: 0xc03ba0,
};
// Tiempos de la telemetría (decisión F2-2): inspección y despacho, en s de simulación.
export const TIEMPOS_LOG = { inspeccionar: 3, despachar: 2 };

// Paleta de 14 colores (docs/arte.md, sección 2). No se añaden colores fuera de esta tabla.
export const COLORES = {
  operacion: 0x2e9e5b,
  espera: 0xe0b21b,
  fallo: 0xd64545,
  mantenimiento: 0x3b7dd8,
  mesa: 0xb07a3c,
  robot: 0xf08a24,
  agv: 0x3fa7d6,
  celda: 0xd4af37,
  suelo: 0x2b323c,
  muro: 0x4a5360,
  maquina: 0x8794a3,
  banda: 0x566170,
  panel: 0x161b22,
  texto: 0xe8edf2,
};

// Misma paleta en texto "#rrggbb" para los textos de Phaser.
export const TEXTO_HEX = {
  texto: '#e8edf2',
  espera: '#e0b21b',
  fallo: '#d64545',
  operacion: '#2e9e5b',
};

// Ubicación de las máquinas en la rejilla (docs/arte.md, sección 3).
export const POSICIONES = {
  CNC1: { x: 3, y: 2 },
  CNC2: { x: 3, y: 6 },
  BRAZO: { x: 5, y: 4 },
  MESA: { x: 7, y: 4 },
  S1: { x: 8, y: 3 },
  S2: { x: 8, y: 5 },
  D1: { x: 10, y: 1 },
  D2: { x: 10, y: 8 },
};

// Rutas de los AGV (docs/arte.md, sección 9.1): waypoints en celdas, del depósito a la estación.
export const RUTAS_AGV = {
  AGV1: [[10, 1], [10, 3], [8, 3]],
  AGV2: [[10, 8], [10, 5], [8, 5]],
};

// Alto de cada objeto en píxeles (docs/arte.md, sección 4).
export const ALTOS = { CNC: 40, BRAZO: 56, MESA: 12, AGV: 14, MURO: 24 };

// Tiempos del GDD (sección 6), en segundos de simulación.
export const TIEMPOS = {
  brazoLlegar: 2, // mover -> llegar
  fresado: 10, // iniciar_fresado -> fin_fresado
  fallaMin: 2, // falla_husillo: mínimo después de iniciar_fresado
  fallaMax: 8, // falla_husillo: máximo después de iniciar_fresado
  agvViaje: 4, // reservar -> llegar_estacion
  agvDescarga: 5, // iniciar_descarga -> fin_descarga
  pedidoVence: 30, // un pedido sin atender vence a los 30 s
};

// Turnos (GDD, secciones 6.1, 7 y 18.20). Tiempos en s; probFalla es una probabilidad (0 a 1).
// intervaloPedidos: cada cuánto llega una entrega de metal. plazoEntrega: s para atenderla antes de perderla (por defecto 30).
// parejas: cada cuántas entregas llega otra 2 s después (tienta a atender los dos AGV a la vez).
// Calibrado con scripts/balance.mjs (jugadores paso a paso a 0,8, 1,2 y 2 s por decisión, 20 semillas).
export const TURNOS = [
  { duracion: 180, meta: 6, probFalla: 0.1, intervaloPedidos: 25 },
  { duracion: 180, meta: 8, probFalla: 0.15, intervaloPedidos: 20 },
  { duracion: 180, meta: 8, probFalla: 0.2, intervaloPedidos: 18, plazoEntrega: 20, parejas: 4 },
];

// Fase 2 (decisión F2-5): la cadena de la herramienta REEMPLAZA a probFalla. TURNOS no cambia (lo fija una prueba de la Fase 1);
// estos son los turnos que usa el juego con la cadena, rebalanceados con `node scripts/balance.mjs 20 --markov`
// (docs/datos/balance_fase2.json). La cadena rompe el 6,45 % de los fresados a largo plazo (pi_Ruptura), menos que el 10–20 %
// de la Fase 1, y el turno 3 quedaba fácil (jugador «bueno» 19/20). Con meta 9 en el turno 3 vuelve al 13/20 de la Fase 1;
// los turnos 1 y 2 quedan como estaban (20/20 y 20/20 frente a 20/20 y 19/20).
export const TURNOS_FASE2 = TURNOS.map((t, i) => ({ ...t, probFalla: 0, markov: true, ...(i === 2 ? { meta: 9 } : {}) }));

// Turno 0 (tutorial, docs/GDD.md sección 18.5): sin límite de tiempo, sin meta, sin fallas y con pedidos que no vencen.
export const TURNO_0 = { duracion: 1e9, meta: 1e9, probFalla: 0, intervaloPedidos: 25, pedidosVencen: false };

// Puntaje del GDD (sección 8), en puntos. Los negativos restan.
export const PUNTOS = {
  pieza: 100,
  cicloAGV: 40,
  reparacion: 50,
  palabraInvalida: -30,
  ayuda: -20,
  intentoBloqueado: -15,
  pedidoVencido: -20,
  radarVerde: 25,
  controlador: -150,
  deadlock: -200,
};

// Segundos de simulación que se muestra la expresión regular tras "Pedir ayuda" (GDD, sección 8).
export const DURACION_AYUDA = 5;

// Enfriamiento del premio del radar de amarillo a verde (GDD, sección 8), en s de simulación.
export const ENFRIAMIENTO_RADAR = 20;
