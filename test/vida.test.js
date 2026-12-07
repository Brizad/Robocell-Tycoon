// Vida de videojuego (docs/GDD.md, sección 19.15): historia de la Ing. Rocío, misiones, frases en la partida, consejos al perder,
// créditos, música e imágenes. Nada de esto cambia reglas, modelos, puntaje ni el log.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  historia, horaTurno, HORAS_TURNO, fraseMision, FRASES_ROCIO, felicitacion, consejoDerrota, CREDITOS, ROCIO,
} from '../src/textos.js';
import { Comentarista, ESPERA_ROCIO_MS, DURA_ROCIO_MS } from '../src/rocio.js';
import { historiaVista, marcarHistoria, fijarJugador, datosJugador, CLAVE_GUARDADO } from '../src/guardado.js';
import { Sonidos, TEMPO, TEMPO_RAPIDO } from '../src/audio/sonidos.js';
import { TURNOS_FASE2, TURNOS } from '../src/config.js';
import { ZONAS, BOTONES, MISION, ROCIO_JUEGO, PANEL_MAQUINA, ANCHO_LOGICO, ALTO_LOGICO } from '../src/disposicion.js';

const almacenFalso = () => {
  const datos = {};
  return { datos, getItem: (k) => datos[k] ?? null, setItem: (k, v) => { datos[k] = String(v); } };
};

test('la historia: 5 frases de Rocío con el nombre del jugador y su ánimo (feliz o preocupada)', () => {
  const h = historia('Tania');
  assert.deepEqual(h.map((l) => l.animo), ['feliz', 'feliz', 'preocupada', 'preocupada', 'feliz']);
  assert.deepEqual(h.map((l) => l.texto), [
    '¡Bienvenido, Tania! Hoy eres el jefe de turno de la celda RoboCell.',
    'Tenemos 2 CNC y un solo brazo robot. Tú decides cada movimiento.',
    'Los AGV traen metal… pero si los mandas mal, la celda se traba.',
    'Y ojo con las herramientas: se gastan y pueden romperse.',
    '¿Listo? ¡A producir!',
  ]);
  assert.equal(ROCIO, 'Ing. Rocío');
});

test('la tarjeta de misión: hora de cada turno y una frase de Rocío que sale de los parámetros del turno', () => {
  assert.deepEqual(HORAS_TURNO, ['06:00 · Turno de la mañana', '14:00 · Turno de la tarde', '22:00 · Turno de la noche']);
  assert.equal(horaTurno(0), HORAS_TURNO[0]);
  assert.equal(horaTurno(2), HORAS_TURNO[2]);
  assert.equal(horaTurno(7), HORAS_TURNO[2]);
  for (const lista of [TURNOS, TURNOS_FASE2]) {
    lista.forEach((t, i) => {
      const f = fraseMision(t, i);
      assert.ok(['feliz', 'preocupada'].includes(f.animo));
      assert.ok(f.texto.length > 20 && f.texto.length < 130, f.texto);
    });
  }
  assert.ok(fraseMision(TURNOS_FASE2[0], 0).texto.includes(`${TURNOS_FASE2[0].intervaloPedidos} s`));
  assert.ok(fraseMision(TURNOS_FASE2[1], 1).texto.includes(`meta sube a ${TURNOS_FASE2[1].meta}`));
  assert.ok(fraseMision(TURNOS_FASE2[1], 1).texto.includes('herramienta')); // con la cadena de Markov
  assert.ok(fraseMision(TURNOS[1], 1).texto.includes('fallas')); // sin la cadena (Fase 1)
  assert.ok(fraseMision(TURNOS_FASE2[2], 2).texto.includes(`${TURNOS_FASE2[2].plazoEntrega} s`));
});

const pieza = { tipo: 'puntos', motivo: 'pieza descargada', puntos: 100 };
const vibra = { tipo: 'markov', maquina: 'CNC2', desde: 'Desgaste_Medio', hacia: 'Alerta_Vibracion' };
const verde = { tipo: 'radar', anterior: 'amarillo', nivel: 'verde' };

test('Rocío en la partida: los 4 momentos clave con su ánimo; 3 s en pantalla y máximo una frase cada 20 s', () => {
  assert.equal(ESPERA_ROCIO_MS, 20000);
  assert.equal(DURA_ROCIO_MS, 3000);
  const c = new Comentarista();
  assert.deepEqual(c.evento(pieza, 1000), { clave: 'primeraPieza', ...FRASES_ROCIO.primeraPieza });
  assert.equal(FRASES_ROCIO.primeraPieza.animo, 'feliz');
  assert.equal(c.evento(vibra, 5000), null); // menos de 20 s después
  assert.equal(c.evento(vibra, 21000).clave, 'vibracion');
  assert.equal(FRASES_ROCIO.vibracion.animo, 'preocupada');
  assert.ok(FRASES_ROCIO.vibracion.texto.includes('V'));
  assert.equal(c.evento(verde, 41000).clave, 'deadlockEvitado');
  assert.equal(FRASES_ROCIO.deadlockEvitado.animo, 'feliz');
  assert.equal(c.evento(pieza, 90000), null); // solo la PRIMERA pieza
  // Otros eventos no son momentos clave.
  assert.equal(c.evento({ tipo: 'disparo' }, 200000), null);
  assert.equal(c.evento({ ...vibra, desde: 'Alerta_Vibracion' }, 200000), null);
  assert.equal(c.evento({ tipo: 'radar', anterior: 'verde', nivel: 'amarillo' }, 200000), null);
});

test('Rocío: la primera pieza cuenta aunque justo no pueda hablar; «quedan 30 s» una vez y espera su turno', () => {
  const c = new Comentarista();
  assert.equal(c.evento(vibra, 0).clave, 'vibracion');
  assert.equal(c.evento(pieza, 5000), null); // en espera: no se dice
  assert.equal(c.evento(pieza, 60000), null); // y la segunda pieza ya no es «la primera»
  const d = new Comentarista();
  assert.equal(d.tiempo(45, 0), null); // aún no son los últimos 30 s
  d.evento(vibra, 1000);
  assert.equal(d.tiempo(30, 5000), null); // hay otra frase hace menos de 20 s
  assert.equal(d.tiempo(25, 21000).clave, 'ultimos30'); // en cuanto se puede
  assert.equal(FRASES_ROCIO.ultimos30.animo, 'preocupada');
  assert.equal(d.tiempo(20, 60000), null); // una sola vez
  const e = new Comentarista();
  e.evento(vibra, 0);
  assert.equal(e.tiempo(9, 30000), null); // con menos de 10 s ya no
});

test('consejo de Rocío al perder: según lo que más falló (bloqueos, herramientas rotas, fallas o entregas vencidas)', () => {
  const r = { pedidosVencidos: 0, fallas: 0, intentosBloqueados: 0, deadlocks: 0 };
  assert.equal(consejoDerrota(r).motivo, 'ritmo');
  assert.equal(consejoDerrota({ ...r, pedidosVencidos: 3 }).motivo, 'vencidas');
  assert.ok(consejoDerrota({ ...r, pedidosVencidos: 3 }).texto.startsWith('Se vencieron 3 entregas'));
  assert.ok(consejoDerrota({ ...r, pedidosVencidos: 1 }).texto.startsWith('Se venció 1 entrega'));
  assert.equal(consejoDerrota({ ...r, fallas: 2, pedidosVencidos: 1 }).motivo, 'fallas');
  assert.equal(consejoDerrota({ ...r, fallas: 2 }, 3).motivo, 'rotas');
  assert.ok(consejoDerrota({ ...r }, 1).texto.includes('rompió 1 herramienta'));
  assert.equal(consejoDerrota({ ...r, intentosBloqueados: 4, fallas: 2 }).motivo, 'bloqueos');
  assert.ok(consejoDerrota({ ...r, deadlocks: 1 }).texto.includes('radar'));
  // Empate: gana el primero de la lista de prioridad (bloqueos, rotas, fallas, vencidas).
  assert.equal(consejoDerrota({ ...r, fallas: 2, pedidosVencidos: 2 }).motivo, 'fallas');
  assert.equal(consejoDerrota({ ...r, fallas: 2 }, 2).motivo, 'rotas');
  assert.ok(felicitacion({ piezas: 6, meta: 6 }, 'Ana').includes('Ana'));
  assert.ok(felicitacion({}, 'Ana', true).includes('3 turnos'));
});

test('créditos: integrantes, curso, universidad, año y la nota de las imágenes generadas con IA', () => {
  assert.deepEqual(CREDITOS.integrantes, ['Brian Acevedo', 'Brayan Amado', 'Manuel Carvajal']);
  assert.equal(CREDITOS.curso, 'Modelado y Simulación de SED');
  assert.equal(CREDITOS.universidad, 'Universidad de Pamplona');
  assert.equal(CREDITOS.anio, 2026);
  assert.equal(CREDITOS.imagenes, 'Imágenes de título, personaje y máquinas generadas con IA');
});

test('la historia sale una sola vez POR jugador (queda guardado) y sin almacenamiento no lanza errores', () => {
  const a = almacenFalso();
  fijarJugador('Ana', a);
  assert.equal(historiaVista('Ana', a), false);
  assert.equal(marcarHistoria('Ana', a), true);
  assert.equal(historiaVista('Ana', a), true);
  assert.equal(historiaVista('Luis', a), false); // otro jugador la ve otra vez
  assert.equal(JSON.parse(a.datos[CLAVE_GUARDADO]).jugadores.Ana.historia, true);
  assert.equal(datosJugador('Ana', a).mejorPuntaje, 0); // no toca el resto
  assert.equal(marcarHistoria('', a), false);
  const roto = { getItem: () => { throw new Error('bloqueado'); }, setItem: () => { throw new Error('lleno'); } };
  assert.doesNotThrow(() => marcarHistoria('Bea', roto));
  assert.equal(historiaVista('Bea', roto), true); // vale durante la sesión
});

function contextoFalso() {
  const notas = [];
  class Contexto {
    constructor() { this.currentTime = 0; this.state = 'running'; this.destination = {}; }
    createOscillator() {
      const o = { frequency: { setValueAtTime(f) { o.f = f; }, exponentialRampToValueAtTime() {} }, connect() {}, start(t) { notas.push({ t, f: o.f, tipo: o.type }); }, stop() {} };
      return o;
    }
    createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
  }
  return { Contexto, notas };
}

test('música: loop retro con bajo y arpegio, más rápida en los últimos 30 s y callada con N (silencio)', () => {
  const { Contexto, notas } = contextoFalso();
  const anterior = globalThis.AudioContext;
  globalThis.AudioContext = Contexto;
  try {
    const s = new Sonidos();
    const correr = (segundos, rapida) => {
      const desde = notas.length;
      for (let t = 0; t < segundos; t += 1 / 60) {
        s.ctx && (s.ctx.currentTime += 1 / 60);
        s.musica(true, rapida);
      }
      return notas.slice(desde).filter((n) => n.tipo === 'triangle').length; // notas del bajo: una por negra
    };
    const normal = correr(8, false);
    const rapida = correr(8, true);
    assert.ok(Math.abs(normal - (8 * TEMPO) / 60) <= 2, `bajo a ${TEMPO} bpm: ${normal}`);
    assert.ok(Math.abs(rapida - (8 * TEMPO_RAPIDO) / 60) <= 2, `bajo a ${TEMPO_RAPIDO} bpm: ${rapida}`);
    assert.ok(notas.some((n) => n.tipo === 'square')); // arpegio
    s.alternarSilencio();
    assert.equal(s._musica, null);
    assert.equal(correr(2, false), 0);
    s.alternarSilencio();
    assert.ok(correr(2, false) > 0); // vuelve a sonar
    // Voz de Rocío y estrellas del resultado.
    const n0 = notas.length;
    s.voz();
    s.estrella(0); s.estrella(2);
    assert.ok(notas.length > n0 + 2);
  } finally {
    globalThis.AudioContext = anterior;
  }
});

test('imágenes: rutas relativas (sirven en Netlify y en el ZIP), los 3 archivos existen y pesan poco', () => {
  const IMAGENES = leerImagenes();
  assert.deepEqual(Object.keys(IMAGENES), ['fondo_inicio', 'rocio_feliz', 'rocio_preocupada']);
  for (const ruta of Object.values(IMAGENES)) {
    assert.ok(/^img\/[a-z_]+\.webp$/.test(ruta), `${ruta} debe ser relativa`);
    const archivo = new URL(`../public/${ruta}`, import.meta.url);
    assert.ok(fs.existsSync(archivo), ruta);
    assert.ok(fs.statSync(archivo).size < 400 * 1024, `${ruta} pesa demasiado`);
  }
});

/** Lee IMAGENES del módulo visual sin cargar Phaser (el módulo solo usa Phaser dentro de funciones). */
function leerImagenes() {
  const fuente = fs.readFileSync(new URL('../src/escenas/personaje.js', import.meta.url), 'utf8');
  const bloque = fuente.match(/export const IMAGENES = \{([\s\S]*?)\};/)[1];
  return Object.fromEntries([...bloque.matchAll(/(\w+): '([^']+)'/g)].map((m) => [m[1], m[2]]));
}

test('Rocío en la partida y la tarjeta de misión no tapan el HUD, los botones ni las alertas', () => {
  const dentro = (r) => r.x >= 0 && r.y >= 0 && r.x + r.ancho <= ANCHO_LOGICO && r.y + r.alto <= ALTO_LOGICO;
  const choca = (a, b) => a.x < b.x + b.ancho && b.x < a.x + a.ancho && a.y < b.y + b.alto && b.y < a.y + a.alto;
  const mision = { x: (ANCHO_LOGICO - MISION.ancho) / 2, y: MISION.y - MISION.alto / 2, ancho: MISION.ancho, alto: MISION.alto };
  const rocio = { ...ROCIO_JUEGO };
  assert.ok(dentro(mision) && dentro(rocio));
  // En Modo juego no se ven las fichas (zona de Rocío); todo lo demás del HUD sí cuenta.
  // Tampoco las teclas Markov, Log, Insp. y Red: solo están en Modo análisis, donde Rocío no habla (sección 19.13).
  const hud = { ...ZONAS };
  delete hud.fichas;
  const botones = Object.entries(BOTONES).filter(([nombre]) => !['markov', 'log', 'inspector', 'red'].includes(nombre));
  for (const [nombre, z] of [...Object.entries(hud), ...botones]) {
    assert.ok(!choca(rocio, z), `Rocío tapa ${nombre}`);
    assert.ok(!choca(mision, z), `la misión tapa ${nombre}`);
  }
  const panel = { x: PANEL_MAQUINA.xIzquierda, y: PANEL_MAQUINA.y, ancho: PANEL_MAQUINA.ancho, alto: PANEL_MAQUINA.alto };
  assert.ok(!choca(rocio, panel), 'Rocío tapa el panel de la máquina');
});
