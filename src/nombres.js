// Nombres sencillos para el jugador (docs/GDD.md, sección 19.16). En Modo juego, los textos que lee el jugador (barra, tooltips,
// alertas, Rocío, tutorial, resultados) dicen Fresadora (CNC), Brazo robot, Carrito (AGV), Mesa y Herramienta, y los estados de
// la herramienta son Nueva, Gastada, Vibra y Rota. La sigla va solo la primera vez en cada pantalla.
// En Modo análisis (O), el panel de la máquina (pestaña Autómata), Markov, el Inspector y el Event Log conservan los nombres
// técnicos (CNC, AGV, Desgaste_Medio, Alerta_Vibracion, Ruptura...). Nada de esto cambia el log: solo es lo que se ve.
// Sin Phaser ni DOM: se prueba con Node.

import { COLORES_HERRAMIENTA } from './config.js';

/** Nombre sencillo de cada máquina. */
export const NOMBRE_JUEGO = { CNC1: 'Fresadora 1', CNC2: 'Fresadora 2', BRAZO: 'Brazo robot', AGV1: 'Carrito 1', AGV2: 'Carrito 2', MESA: 'Mesa' };

/** Sigla técnica de cada nombre sencillo (va en pequeño o entre paréntesis, solo la primera vez en cada pantalla). */
export const SIGLA = { fresadora: 'CNC', carrito: 'AGV' };

/** Estado de la herramienta para el jugador (la cadena de Markov usa los nombres técnicos). */
export const HERRAMIENTA_JUEGO = { Nueva: 'Nueva', Desgaste_Medio: 'Gastada', Alerta_Vibracion: 'Vibra', Ruptura: 'Rota' };

/** Color de cada estado de la herramienta en las etiquetas: los mismos de la planta (verde, amarillo, naranja y magenta). */
export const COLOR_HERRAMIENTA_JUEGO = COLORES_HERRAMIENTA;

/** Qué hace cada máquina, en una frase corta (etiqueta al pasar el mouse en Modo juego). */
export const QUE_HACE = {
  CNC1: 'corta el metal',
  CNC2: 'corta el metal',
  BRAZO: 'mete el bloque y saca la pieza',
  AGV1: 'trae metal a la mesa',
  AGV2: 'trae metal a la mesa',
  MESA: 'aquí los carritos dejan el metal',
};

/** Estado de una máquina en palabras del jugador (lo que se ve en la etiqueta del mouse). */
const ESTADO_JUEGO = {
  Libre: 'vacía', Cargado: 'con un bloque', Fresando: 'fresando', Terminado: 'pieza lista', Falla: '¡averiada!',
  Reposo: 'en reposo', Moviendo: 'en camino', Mandril_Cerrado: 'pinza cerrada', Mandril_Abierto: 'pinza abierta',
};
const ESTADO_CARRITO = { Libre: 'en su depósito', Viajando: 'en camino', Esperando: 'esperando la mesa y el brazo', Descargando: 'descargando' };

// Reglas en orden: primero lo más específico (con número o artículo plural), luego lo general.
const REGLAS = [
  // Estados de la herramienta (la frase «en Alerta_Vibracion» se lee mejor como «cuando vibra»).
  [/\ben Alerta_Vibracion\b/g, 'cuando vibra'],
  [/\bAlerta de vibración\b/g, 'Vibra'],
  [/\bAlerta_Vibracion\b/g, 'Vibra'],
  [/\bDesgaste(?:_| )[Mm]edio\b/g, 'Gastada'],
  [/\bde Ruptura\b/g, 'de que se rompa'],
  [/\ben Ruptura\b/g, 'rota'],
  [/\bRuptura\b/g, 'Rota'],
  [/\b(está|estar|quede) en Falla\b/g, '$1 averiada'],
  // Máquinas con número: «CNC 1», «CNC1», «AGV 2»...
  [/\bCNC ?([12])\b/g, 'Fresadora $1'],
  [/\bAGV ?([12])\b/g, 'Carrito $1'],
  // Plurales y genéricos.
  [/\b(las|Las|dos|2|tus|Tus|ambas) CNC\b/g, '$1 fresadoras'],
  [/\b(los|Los|dos|2|tus|Tus|ambos) AGV\b/g, '$1 carritos'],
  [/\bCNC\b/g, 'fresadora'],
  [/\bAGV\b/g, 'carrito'],
  [/\b(fresadora|Fresadora [12]) en Falla\b/g, '$1 averiada'],
  // «el brazo» a secas se entiende; el rótulo «Brazo» de la planta pasa a «Brazo robot» en NOMBRE_JUEGO.
];

/**
 * Pasa un texto técnico a nombres sencillos: CNC → fresadora, AGV → carrito, Alerta_Vibracion → Vibra...
 * Los nombres con número («Fresadora 1», «Carrito 2») van con mayúscula, como «CNC 1».
 * @param {string} texto
 * @returns {string}
 */
export function sencillo(texto) {
  if (typeof texto !== 'string' || !texto) return texto ?? '';
  let t = texto;
  for (const [patron, cambio] of REGLAS) t = t.replace(patron, cambio);
  // Mayúscula al empezar una frase con el nombre genérico.
  return t.replace(/(^|[.!?¡¿]\s+|\n)(fresadora|carrito)/g, (_, a, b) => a + b[0].toUpperCase() + b.slice(1));
}

/**
 * Lleva la cuenta de las siglas ya mostradas en una pantalla: la primera vez que un texto nombra una fresadora o un carrito, se le
 * agrega la sigla entre paréntesis («Fresadora 1 (CNC)»); las siguientes veces, no. Una instancia por pantalla.
 */
export class Siglas {
  constructor() {
    this.vistas = new Set();
  }

  /** Marca una sigla como ya mostrada (por ejemplo, cuando la pantalla la pone en pequeño junto a un título). */
  marcar(clave) {
    this.vistas.add(clave);
  }

  /** Texto técnico → sencillo, con la sigla la primera vez en esta pantalla. */
  texto(texto) {
    let t = sencillo(texto);
    for (const [palabra, sigla] of Object.entries(SIGLA)) {
      if (this.vistas.has(palabra)) continue;
      const re = new RegExp(`\\b(${palabra}s?)( [12])?\\b`, 'i');
      const m = re.exec(t);
      if (!m) continue;
      // Si el texto ya trae la sigla («Fresadora (CNC)»), no se repite.
      const fin = m.index + m[0].length;
      if (!t.slice(fin).startsWith(` (${sigla})`)) t = `${t.slice(0, fin)} (${sigla})${t.slice(fin)}`;
      this.vistas.add(palabra);
    }
    return t;
  }
}

/** Nombre sencillo con su sigla aparte (para poner la sigla en pequeño): { nombre: 'Fresadora', sigla: 'CNC' }. */
export function nombreConSigla(id) {
  const nombre = NOMBRE_JUEGO[id] ?? id;
  const sigla = id.startsWith('CNC') ? SIGLA.fresadora : id.startsWith('AGV') ? SIGLA.carrito : '';
  return { nombre, sigla };
}

/**
 * Etiqueta corta al pasar el mouse por una máquina en Modo juego (sección 19.16, punto E):
 * «Fresadora 2 · corta el metal y hace la pieza · herramienta: Gastada».
 * @param {string} id CNC1, CNC2, BRAZO, AGV1, AGV2 o MESA.
 * @param {{estado?:string, herramienta?:string}} [datos] Estado del autómata y de la herramienta (Fase 2), si hay.
 */
export function etiquetaMaquina(id, { estado, herramienta } = {}) {
  const partes = [NOMBRE_JUEGO[id] ?? id, QUE_HACE[id] ?? ''];
  if (id.startsWith('AGV')) partes.push(ESTADO_CARRITO[estado] ?? '');
  else if (id.startsWith('CNC')) {
    if (estado === 'Falla') partes.push(ESTADO_JUEGO.Falla);
    if (herramienta) partes.push(`herramienta: ${HERRAMIENTA_JUEGO[herramienta] ?? herramienta}`);
    else if (estado && estado !== 'Falla') partes.push(ESTADO_JUEGO[estado] ?? '');
  } else if (estado) partes.push(ESTADO_JUEGO[estado] ?? '');
  return partes.filter(Boolean).join(' · ');
}

/**
 * Rótulo de un botón de la barra de control. Modo análisis: los de siempre («Ir a\nCNC 2», «CNC 1 · Fresar»). Modo juego:
 * nombres sencillos («Ir a\nFresadora 2», «Fresar 1», «Atender\nCarrito 2»). El evento que dispara cada botón no cambia.
 * @param {string} id Id del verbo de la barra (src/sed/controles.js).
 * @param {{verbo?:string, fresando?:boolean, real?:string}} d Lo que devuelve describir() (o al menos el verbo).
 */
export function rotuloBoton(id, d = {}, analisis = false) {
  const n = id.slice(-1);
  if (id.startsWith('fresar')) {
    const verbo = d.fresando ? 'Fresando' : d.verbo ?? 'Fresar';
    return analisis ? `CNC ${n} · ${verbo}` : `${verbo} ${n}`;
  }
  if (id === 'pieza') return d.real === 'sacar' ? 'Sacar\npieza' : 'Meter\nbloque';
  const fijos = {
    abrir: 'Abrir\npinza', cerrar: 'Cerrar\npinza', volver: 'Volver',
    ir1: analisis ? 'Ir a\nCNC 1' : 'Ir a\nFresadora 1', ir2: analisis ? 'Ir a\nCNC 2' : 'Ir a\nFresadora 2',
    agv1: analisis ? 'Atender\nAGV 1' : 'Atender\nCarrito 1', agv2: analisis ? 'Atender\nAGV 2' : 'Atender\nCarrito 2',
  };
  return fijos[id] ?? '';
}

/**
 * Rótulo corto de una entrega de metal en Modo juego (la tarjeta mide 118 px): «¡Carrito 1!» (está libre: atiéndelo),
 * «Carrito 2 viene» (ya salió) o «Metal en cola». En Modo análisis se usa el de siempre («AGV 1 trae metal»).
 * @param {{agv:string|null, texto:string}} e Una etiqueta de etiquetasEntregas().
 */
export function entregaJuego(e) {
  if (!e?.agv) return e?.texto ?? '';
  const n = e.agv.slice(3);
  return e.texto.endsWith('en camino') ? `Carrito ${n} viene` : `¡Carrito ${n}!`;
}
