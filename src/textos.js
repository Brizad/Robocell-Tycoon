// Textos del juego (docs/GDD.md, secciones 18.13, 18.19 y 18.20). Sin Phaser ni DOM: se prueban con Node.
// Los AGV traen ENTREGAS DE METAL: ningún texto visible usa las palabras "pedido" ni "cliente".

// Tabla de controles (docs/GDD.md, sección 13): acción, mouse y teclado, táctil.
// Las teclas siguen el ORDEN DE LA PANTALLA (sección 19.14): la CNC 2 y el AGV 2 están a la izquierda en la planta.
export const CONTROLES = [
  ['Brazo: ir a CNC 2 o CNC 1', 'Z y X', 'Botones de la barra'],
  ['Brazo: abrir y cerrar la pinza', 'A y S', 'Botones de la barra'],
  ['Brazo: meter bloque o sacar pieza (según la CNC)', 'D', 'Botón «Meter / Sacar» de la barra'],
  ['Brazo: volver a reposo', 'C', 'Botón de la barra'],
  ['Fresar en CNC 2 o CNC 1', 'F y G', 'Botones de la barra'],
  ['Reparar: abre la consola de la CNC en Falla', 'R', 'Botón «Reparar» (el de «Fresar»)'],
  ['Cambiar la herramienta (Fase 2)', 'V', 'Botón de la herramienta de cada CNC'],
  ['Atender AGV 2 o AGV 1', 'Q y W', 'Botones de la barra'],
  ['Abrir el panel de una máquina (autómata)', 'Clic en la máquina', 'Toque en la máquina'],
  ['Cambiar entre «Autómata» y «Acciones»', 'Tab', 'Pestañas del panel'],
  ['Consola de reparación', 'H, C, T, R, Retroceso y Enter', 'Botones de comandos'],
  ['Velocidad x1, x2, x4 y x8', '1, 2, 4 y 8', 'Botones x1, x2, x4, x8'],
  ['Pausa y menú, y ayuda', 'P o Espacio, y ?', 'Botones de pausa y "?"'],
  ['Markov, exportar, lista, calor y modo de vista', 'M, E, L, H y O', 'Botones «Markov», «Log» y «Modo»'],
  ['Inspector y vista de la red de Petri', 'I y B', 'Botones "Insp." y "Red"'],
  ['Mover y acercar la cámara', 'Arrastrar y rueda', 'Arrastrar y pellizco'],
  ['Silenciar, pantalla completa, fps y cerrar panel', 'N, K, F1 y Esc', 'Altavoz, ⛶ y botón X'],
];

// Leyenda de colores: [color, significado]. El color se pinta con la paleta de config.js (clave de COLORES).
export const LEYENDA = [
  ['operacion', 'Verde: en marcha (la CNC fresa, el brazo se mueve, el AGV viaja) o botón que se puede pulsar.'],
  ['banda', 'Gris: botón que ahora no se puede pulsar o evento no controlable (el mensaje dice por qué).'],
  ['fallo', 'Rojo: falla del husillo, o botón que el supervisor bloquea (pulsarlo resta 15 puntos).'],
  ['robot', 'Naranja: la ficha del robot, o dos transiciones que compiten por la misma ficha (conflicto).'],
  ['espera', 'Amarillo: la máquina espera (libre, cargada, mandril abierto o AGV esperando).'],
  ['mantenimiento', 'Azul: consola de reparación abierta o botón activo en el panel.'],
];

export const LEYENDA_RADAR = [
  ['operacion', 'Radar verde: atender un AGV no lleva al bloqueo.'],
  ['espera', 'Radar amarillo (parpadea): un solo movimiento más lleva al bloqueo; la alerta dice cuál evitar.'],
  ['fallo', 'Radar rojo: interbloqueo. Termina el turno con −200 puntos.'],
];

/** Una frase corta de lo que hace cada máquina (se muestra al pasar el mouse o al tocar). */
export const DESCRIPCION_MAQUINA = {
  CNC1: 'CNC 1: fresa los bloques (10 s). Clic para ver su autómata. Fresar: tecla G.',
  CNC2: 'CNC 2: fresa los bloques (10 s). Clic para ver su autómata. Fresar: tecla F.',
  BRAZO: 'Brazo robótico: mete los bloques y saca las piezas de las CNC, un paso a la vez.',
  AGV1: 'AGV 1: trae metal. Para descargarlo necesita la MESA y el ROBOT al mismo tiempo.',
  AGV2: 'AGV 2: trae metal. Para descargarlo necesita la MESA y el ROBOT al mismo tiempo.',
};

/** Intro «Cómo jugar» (6 líneas como máximo, con las teclas): se muestra antes del turno 1 y con el botón «?». */
export function introLineas(meta = 6) {
  return [
    `Eres el jefe de turno: fabrica ${meta} piezas antes de 180 s.`,
    'Mueve el brazo a una CNC (Z, X), abre la pinza (A), mete el bloque (D), cierra (S) y fresa (F, G).',
    'Si una CNC falla, pulsa R y escribe H C T C R. Las teclas siguen la pantalla: lo de la izquierda, a la izquierda.',
    'Los AGV traen metal: necesitan la mesa y el robot. Atiéndelos a tiempo (Q, W).',
    'Si atiendes los 2 AGV a la vez, cada uno toma un recurso y la celda se traba.',
    'Radar: verde = bien, amarillo = cuidado, rojo = trabado. Con O ves la teoría (red de Petri, radar y Markov).',
  ];
}

/**
 * Dibujo del teclado de la ayuda («Cómo jugar»): las 3 filas de letras, de izquierda a derecha, con lo que hace cada tecla.
 * Mismo orden que la pantalla: CNC 2 y AGV 2 (a la izquierda en la planta) van a la izquierda. E es exportar el log (guía 5.6).
 */
export const TECLADO = [
  [['Q', 'Atender AGV 2'], ['W', 'Atender AGV 1'], ['E', 'Exportar log'], ['R', 'Reparar']],
  [['A', 'Abrir pinza'], ['S', 'Cerrar pinza'], ['D', 'Meter o sacar'], ['F', 'Fresar CNC 2'], ['G', 'Fresar CNC 1']],
  [['Z', 'Ir a CNC 2'], ['X', 'Ir a CNC 1'], ['C', 'Volver'], ['V', 'Herramienta']],
];

/** Las demás teclas, junto al dibujo del teclado en el botón «?». */
export const ATAJOS = [
  ['Espacio · P', 'pausa y menú'],
  ['1 · 2 · 4 · 8', 'velocidad x1 · x2 · x4 · x8'],
  ['M · L · H', 'Markov · lista del log · calor'],
  ['I · B', 'inspector · red de Petri'],
  ['O · N · K', 'modo juego o análisis · silencio · pantalla'],
  ['? · Esc', 'ayuda · cerrar'],
];

/** Texto del radar al pasar el mouse. */
export const TIP_RADAR = 'M6 = foto actual de las fichas. Verde: seguro. Amarillo: si atiendes otro AGV ahora, te trabas. Rojo: trabado.';

/** Qué espera un AGV en su estación, según las fichas que faltan para iniciar la descarga. */
export function textoEsperaAGV(faltan = []) {
  const robot = faltan.some((f) => f.startsWith('Robot'));
  const mesa = faltan.some((f) => f.startsWith('Mesa'));
  if (robot && mesa) return 'Espera el robot y la mesa';
  if (robot) return 'Espera el robot';
  if (mesa) return 'Espera la mesa';
  return '';
}

/**
 * Rótulo de cada entrega de metal pendiente: "AGV 1 trae metal" (el AGV está libre y hay que atenderlo), "AGV 2 en camino" (ya
 * salió) o "Metal en cola" (hay más entregas que AGV). El modelo no ata una entrega a un AGV: la más antigua la atiende el primer
 * AGV que termina, así que primero van los que ya están en camino y luego los libres.
 * @param {object[]} entregas Entregas pendientes, de la más antigua a la más nueva.
 * @param {{AGV1:string, AGV2:string}} estados Estado del autómata de cada AGV.
 * @returns {{agv:string|null, texto:string}[]}
 */
export function etiquetasEntregas(entregas, estados) {
  const agvs = ['AGV1', 'AGV2'];
  const orden = [
    ...agvs.filter((a) => estados[a] !== 'Libre').map((a) => [a, 'en camino']),
    ...agvs.filter((a) => estados[a] === 'Libre').map((a) => [a, 'trae metal']),
  ];
  return entregas.map((_, i) => (orden[i] ? { agv: orden[i][0], texto: `AGV ${orden[i][0].slice(3)} ${orden[i][1]}` } : { agv: null, texto: 'Metal en cola' }));
}

/**
 * Cuenta regresiva de una entrega: segundos que le quedan y su color (verde > amarillo > rojo).
 * @returns {{resto:number, fraccion:number, nivel:'operacion'|'espera'|'fallo'|'mantenimiento', texto:string}}
 */
export function cuentaEntrega(entrega, ahora, plazo, vence = true) {
  if (!vence) return { resto: Infinity, fraccion: 1, nivel: 'mantenimiento', texto: 'sin plazo' };
  const resto = Math.max(0, plazo - (ahora - entrega.t));
  const fraccion = resto / plazo;
  const nivel = entrega.vencido ? 'fallo' : fraccion > 1 / 2 ? 'operacion' : fraccion > 1 / 6 ? 'espera' : 'fallo';
  return { resto, fraccion, nivel, texto: entrega.vencido ? 'perdida' : `${Math.ceil(resto)} s` };
}

// Texto flotante de cada cambio de puntaje, según el motivo que da la Celda (los valores son los del GDD, sección 8).
const ETIQUETA_PUNTOS = {
  'pieza descargada': 'pieza',
  'ciclo de AGV': 'metal',
  'reparación válida': 'reparada',
  'intento bloqueado por el supervisor': 'bloqueado',
  'entrega perdida': 'entrega perdida',
  'palabra de reparación inválida': 'palabra inválida',
  'ayuda de reparación': 'ayuda',
  'radar de amarillo a verde': 'radar en verde',
  'Controlador de celda': 'controlador',
  deadlock: 'celda trabada',
  // Fase 2
  'cambio preventivo de herramienta': 'cambio preventivo',
  'herramienta de emergencia (sin repuesto)': 'sin repuesto',
  'compra de repuesto': 'repuesto',
  'repuestos bien dimensionados': 'almacén justo',
};

/** Nombre legible de un estado de la herramienta (con tilde, como en la ficha D.2). */
export const NOMBRE_ESTADO_HERRAMIENTA = { Nueva: 'Nueva', Desgaste_Medio: 'Desgaste medio', Alerta_Vibracion: 'Alerta de vibración', Ruptura: 'Ruptura' };

/** "+100 pieza", "+40 metal", "−15 bloqueado", "−20 entrega perdida"... */
export function etiquetaPuntos(puntos, motivo) {
  const signo = puntos > 0 ? '+' : '−';
  return `${signo}${Math.abs(puntos)} ${ETIQUETA_PUNTOS[motivo] ?? motivo}`;
}

/** Motivo de un cambio de puntaje tal como se lee en la zona de alertas. */
export const motivoLegible = (motivo) => (motivo === 'ciclo de AGV' ? 'metal descargado' : motivo);

/** Estrellas del turno (1 a 3) según las piezas sobre la meta: 3 si se cumplió, 2 con la mitad o más, 1 con menos. */
export function estrellas(r) {
  if (r.resultado === 'victoria' || r.piezas >= r.meta) return 3;
  return r.piezas * 2 >= r.meta ? 2 : 1;
}

/** Frase corta del jefe de planta al terminar el turno. */
export function fraseJefe(r) {
  if (r.resultado === 'victoria') return '¡Turno cumplido!';
  if (r.deadlocks > 0) return 'La celda se trabó: mira el radar antes de atender el segundo AGV.';
  const faltan = Math.max(0, r.meta - r.piezas);
  const piezas = faltan === 1 ? 'Faltó 1 pieza' : `Faltaron ${faltan} piezas`;
  if (r.pedidosVencidos > 0) return `${piezas}: atiende el metal a tiempo.`;
  if (r.fallas > r.fallasReparadas) return `${piezas}: repara las fallas más rápido.`;
  return `${piezas}: mantén las dos CNC fresando todo el tiempo.`;
}

const NOMBRE_AGV = { t1a: 'AGV 1', t2a: 'AGV 2' };

/** Tarjeta de inicio del turno: "TURNO 1 · Meta 6 piezas · 180 s". */
export function tarjetaTurno(parametros, indice) {
  const piezas = parametros.meta === 1 ? '1 pieza' : `${parametros.meta} piezas`;
  return `TURNO ${indice + 1} · Meta ${piezas} · ${parametros.duracion} s`;
}

/** Segunda línea de la tarjeta de inicio: la dificultad del turno. */
export function avisoTurno(parametros, indice, tutorial = false) {
  if (tutorial) return 'Turno 0 (tutorial): sin límite de tiempo, sin meta y sin fallas. Sigue las pistas.';
  const plazo = parametros.plazoEntrega ?? 30;
  const pareja = parametros.parejas ? ', a veces 2 juntas' : '';
  // Fase 2: la falla la decide la cadena de Markov de la herramienta (probFalla = 0 en TURNOS_FASE2).
  const fallas = parametros.markov ? 'Fallas: desgaste de la herramienta (Markov)' : `Fallas ${Math.round(parametros.probFalla * 100)} %`;
  return `${fallas} · metal cada ${parametros.intervaloPedidos} s${pareja} · plazo ${plazo} s`;
}

/**
 * Por qué el radar pasó a amarillo: a partir de los marcados muertos alcanzables en un paso.
 * @param {{muertosAlcanzables:{camino:string[]}[]}} radar
 */
export function razonRadarAmarillo(radar) {
  const t = radar?.muertosAlcanzables?.[0]?.camino?.[0];
  if (!t) return 'Radar amarillo: un movimiento más puede trabar la celda.';
  const agv = NOMBRE_AGV[t];
  if (agv) return `Radar amarillo: si atiendes el ${agv} ahora, la celda se traba.`;
  return `Radar amarillo: si se dispara ${t} ahora, la celda se traba.`;
}

// ---- Alertas en los dos modos de vista (docs/GDD.md, sección 19.13) ----

const NOMBRE_MAQUINA = { CNC1: 'CNC 1', CNC2: 'CNC 2', BRAZO: 'brazo', AGV1: 'AGV 1', AGV2: 'AGV 2' };
const TECLA_HERRAMIENTA = { CNC1: 'V', CNC2: 'V' }; // V: la herramienta que vibra (sección 19.14)

/** Frase simple de un rechazo del supervisor según el evento que se pidió (Modo juego: sin fórmulas). */
function bloqueoSimple(evento, cnc) {
  const n = NOMBRE_MAQUINA[cnc] ?? 'la CNC';
  if (evento === 'iniciar_fresado') return `Fresar bloqueado: cierra la pinza (está abierta dentro de la ${n}).`;
  if (evento === 'abrir_mandril') return `No abras la pinza: la ${n} está fresando.`;
  return `Bloqueado: la ${n} fresaría con la pinza abierta dentro.`;
}

/**
 * Texto de la alerta de un evento de la Celda en los dos modos: {juego, analisis, color} o null si el evento no tiene alerta.
 * Modo juego: frases simples. Modo análisis: la razón formal (supervisor, marcado, paso de la cadena).
 * @param {object} e Evento de Celda.alCambiar.
 * @param {{razonSupervisor?:string, radar?:object}} celda
 */
export function textoAlerta(e, celda = {}) {
  const n = NOMBRE_MAQUINA[e.maquina] ?? e.maquina;
  if (e.tipo === 'automata' && e.evento === 'falla_husillo') {
    const texto = `${e.maquina}: falla del husillo. Pulsa «Reparar» y escribe H C T C R.`;
    return { juego: `La ${n} se averió: pulsa «Reparar» y escribe H C T C R.`, analisis: texto, color: 'fallo' };
  }
  if (e.tipo === 'puntos') {
    const signo = e.puntos > 0 ? '+' : '';
    const texto = `${e.maquina ? `${e.maquina}: ` : ''}${signo}${e.puntos} puntos (${motivoLegible(e.motivo)})`;
    return { juego: texto.replace(/^(CNC|AGV)(\d)/, '$1 $2'), analisis: texto, color: e.puntos > 0 ? 'operacion' : 'espera' };
  }
  if (e.tipo === 'rechazo' && e.motivo === 'celda') {
    return { juego: 'Espera: el otro AGV está en la celda (Controlador).', analisis: 'Controlador de celda activo', color: 'espera' };
  }
  if (e.tipo === 'rechazo' && e.motivo === 'supervisor') {
    return { juego: bloqueoSimple(e.evento, e.cnc ?? e.maquina), analisis: `Bloqueado: ${celda.razonSupervisor}`, color: 'fallo' };
  }
  if (e.tipo === 'radar' && e.nivel === 'amarillo' && e.anterior !== 'amarillo') {
    const formal = razonRadarAmarillo(celda.radar);
    return { juego: formal.replace('Radar amarillo: ', 'Cuidado: '), analisis: formal, color: 'espera' };
  }
  if (e.tipo === 'deadlock') {
    return { juego: '¡La celda se trabó! Ya no se puede mover nada.', analisis: 'DEADLOCK: ninguna transición está habilitada.', color: 'fallo' };
  }
  // Fase 2: la herramienta entra en Alerta_Vibracion (el cambio preventivo solo se puede en ese estado).
  if (e.tipo === 'markov' && e.hacia === 'Alerta_Vibracion' && e.desde !== 'Alerta_Vibracion' && TECLA_HERRAMIENTA[e.maquina]) {
    const tecla = TECLA_HERRAMIENTA[e.maquina];
    return {
      juego: `La herramienta de la ${n} vibra: cámbiala con ${tecla}.`,
      analisis: `${e.maquina}: herramienta ${e.desde} → Alerta_Vibracion. Cambio preventivo: ${tecla} (+30).`,
      color: 'espera',
    };
  }
  return null;
}

// ---- Vida de videojuego (docs/GDD.md, sección 19.15): la Ing. Rocío, las misiones de cada turno y los créditos ----
// Solo textos: ninguno cambia reglas, modelos, puntaje ni el log.

export const ROCIO = 'Ing. Rocío';

/** Historia de introducción: 5 frases de Rocío con su ánimo ('feliz' o 'preocupada'). Usa el nombre del jugador. */
export function historia(nombre) {
  const n = nombre || 'jefe';
  return [
    { animo: 'feliz', texto: `¡Bienvenido, ${n}! Hoy eres el jefe de turno de la celda RoboCell.` },
    { animo: 'feliz', texto: 'Tenemos 2 CNC y un solo brazo robot. Tú decides cada movimiento.' },
    { animo: 'preocupada', texto: 'Los AGV traen metal… pero si los mandas mal, la celda se traba.' },
    { animo: 'preocupada', texto: 'Y ojo con las herramientas: se gastan y pueden romperse.' },
    { animo: 'feliz', texto: '¿Listo? ¡A producir!' },
  ];
}

/** Hora de cada turno en la tarjeta de misión. */
export const HORAS_TURNO = ['06:00 · Turno de la mañana', '14:00 · Turno de la tarde', '22:00 · Turno de la noche'];

export function horaTurno(indice) {
  return HORAS_TURNO[Math.max(0, Math.min(HORAS_TURNO.length - 1, indice))];
}

/** Frase de Rocío sobre el reto del turno (tarjeta de misión). Sale de los parámetros del turno: si cambian, cambia la frase. */
export function fraseMision(parametros, indice) {
  if (parametros.parejas) {
    return { animo: 'preocupada', texto: `De noche el metal llega de a 2 y solo hay ${parametros.plazoEntrega ?? 30} s para recibirlo. ¡Mira el radar antes de atender el segundo AGV!` };
  }
  if (indice === 0) {
    return { animo: 'feliz', texto: `Empezamos suave: llega metal cada ${parametros.intervaloPedidos} s. Mantén las dos CNC fresando.` };
  }
  const extra = parametros.markov ? 'Cambia la herramienta cuando vibre.' : 'Repara rápido las fallas.';
  return { animo: 'preocupada', texto: `Esta tarde el metal llega cada ${parametros.intervaloPedidos} s y la meta sube a ${parametros.meta}. ${extra}` };
}

/** Frases cortas de Rocío durante la partida (solo en Modo juego), una por momento clave. */
export const FRASES_ROCIO = {
  primeraPieza: { animo: 'feliz', texto: '¡Primera pieza lista! Así se hace.' },
  vibracion: { animo: 'preocupada', texto: `¡Esa herramienta vibra! Cámbiala con ${TECLA_HERRAMIENTA.CNC1} antes de que se rompa.` },
  deadlockEvitado: { animo: 'feliz', texto: '¡Bien visto! Esquivaste el bloqueo.' },
  ultimos30: { animo: 'preocupada', texto: '¡Quedan 30 segundos! Saca las piezas que estén listas.' },
};

/** Felicitación de Rocío al ganar un turno (o la partida). */
export function felicitacion(r, nombre, final = false) {
  const n = nombre || 'jefe';
  if (final) return `¡Lo lograste, ${n}! Los 3 turnos cumplidos: la celda es tuya.`;
  return `¡Excelente, ${n}! ${r.piezas} de ${r.meta} piezas: meta cumplida.`;
}

/**
 * Consejo de Rocío al perder un turno, según lo que más falló: entregas vencidas, fallas, bloqueos (intentos bloqueados y
 * deadlocks) o herramientas rotas. Con un empate gana el primero de esa lista de prioridad: bloqueos, rotas, fallas, vencidas.
 * @param {{pedidosVencidos:number, fallas:number, intentosBloqueados:number, deadlocks:number}} r Resumen del turno.
 * @param {number} rupturas Herramientas rotas en el turno (Fase 2; 0 sin cadena de Markov).
 * @returns {{motivo:'bloqueos'|'rotas'|'fallas'|'vencidas'|'ritmo', texto:string}}
 */
export function consejoDerrota(r, rupturas = 0) {
  const veces = (n, uno, varios) => (n === 1 ? `1 ${uno}` : `${n} ${varios}`);
  const bloqueos = (r.deadlocks ?? 0) + (r.intentosBloqueados ?? 0);
  const candidatos = [
    ['bloqueos', bloqueos],
    ['rotas', rupturas],
    ['fallas', r.fallas ?? 0],
    ['vencidas', r.pedidosVencidos ?? 0],
  ];
  const [motivo, n] = candidatos.reduce((mejor, c) => (c[1] > mejor[1] ? c : mejor), ['ritmo', 0]);
  const textos = {
    bloqueos: r.deadlocks > 0
      ? `La celda se trabó. Mira el radar: si está amarillo, no atiendas el segundo AGV.`
      : `${veces(n, 'intento bloqueado', 'intentos bloqueados')}. Antes de pulsar, mira que el botón esté verde.`,
    rotas: `Se ${n === 1 ? 'rompió 1 herramienta' : `rompieron ${n} herramientas`}. Cámbialas con ${TECLA_HERRAMIENTA.CNC1} cuando vibren.`,
    fallas: `${veces(n, 'falla', 'fallas')} en las CNC. Repáralas rápido: R abre la consola.`,
    vencidas: `Se ${n === 1 ? 'venció 1 entrega' : `vencieron ${n} entregas`} de metal. Atiende los AGV a tiempo con Q y W.`,
    ritmo: 'Te faltó ritmo. Mantén las dos CNC fresando todo el tiempo.',
  };
  return { motivo, texto: textos[motivo] };
}

/** Créditos (pantalla de título y pantalla final). */
export const CREDITOS = {
  integrantes: ['Brian Acevedo', 'Brayan Amado', 'Manuel Carvajal'],
  curso: 'Modelado y Simulación de SED',
  universidad: 'Universidad de Pamplona',
  anio: 2026,
  imagenes: 'Imágenes de título y personaje generadas con IA',
  sonido: 'Música y sonidos sintetizados con Web Audio · Motor Phaser 4',
};
