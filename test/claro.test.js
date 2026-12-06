// Juego más claro (docs/GDD.md, sección 19.16): nombres sencillos en Modo juego, «Cómo jugar» en 3 pestañas, el récord del
// título que sale de la misma tabla, la presentación del tutorial y la etiqueta de cada máquina. Nada de esto cambia reglas,
// modelos, puntaje, teclas ni el log.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Celda } from '../src/sed/celda.js';
import { Reloj } from '../src/sed/reloj.js';
import { Herramientas } from '../src/sed/herramientas.js';
import { crearAleatorio } from '../src/sed/aleatorio.js';
import { SEMILLA, TURNOS_FASE2, REPUESTOS_INICIALES, COLORES_HERRAMIENTA } from '../src/config.js';
import { TECLAS_VERBO, describir, ejecutar, textoTooltip, textoTooltipJuego } from '../src/sed/controles.js';
import {
  sencillo, Siglas, NOMBRE_JUEGO, HERRAMIENTA_JUEGO, COLOR_HERRAMIENTA_JUEGO, etiquetaMaquina, rotuloBoton, entregaJuego, nombreConSigla,
} from '../src/nombres.js';
import {
  TECLADO, TECLADO_JUEGO, GRUPOS_TECLADO, UNA_PIEZA, TARJETAS_FABRICA, ESTADOS_HERRAMIENTA_JUEGO, tarjetasMision, PRESENTACION, TEORIA, ATAJOS_JUEGO,
  historia, textoAlerta,
} from '../src/textos.js';
import { registrarPuntaje, recordJugador, borrarPuntajes, datosJugador, mejoresPuntajes } from '../src/guardado.js';
import { cargarModelo } from './ayudas.js';

const modelos = () => ({
  cnc: cargarModelo('cnc.json'), brazo: cargarModelo('brazo.json'), agv: cargarModelo('agv.json'),
  red: cargarModelo('red_agv.json'), redCorregida: cargarModelo('red_agv_corregida.json'),
  supervisor: cargarModelo('supervisor.json'), reparacion: cargarModelo('reparacion_dfa.json'),
});
function nueva() {
  const reloj = new Reloj();
  const herramientas = new Herramientas({ json: cargarModelo('markov/herramienta_cnc.json'), redRepuestos: cargarModelo('red_repuestos.json'), repuestos: REPUESTOS_INICIALES });
  const celda = new Celda({ modelos: modelos(), reloj, aleatorio: crearAleatorio(SEMILLA), turno: { ...TURNOS_FASE2[0], meta: 1e9, duracion: 1e9 }, herramientas });
  celda.arrancar();
  return { reloj, celda };
}
function almacenFalso() {
  const datos = {};
  return { getItem: (k) => datos[k] ?? null, setItem: (k, v) => { datos[k] = String(v); } };
}

test('nombres sencillos: CNC → Fresadora, AGV → Carrito, estados de la herramienta → Nueva, Gastada, Vibra, Rota', () => {
  assert.deepEqual(NOMBRE_JUEGO, { CNC1: 'Fresadora 1', CNC2: 'Fresadora 2', BRAZO: 'Brazo robot', AGV1: 'Carrito 1', AGV2: 'Carrito 2', MESA: 'Mesa' });
  assert.deepEqual(HERRAMIENTA_JUEGO, { Nueva: 'Nueva', Desgaste_Medio: 'Gastada', Alerta_Vibracion: 'Vibra', Ruptura: 'Rota' });
  assert.equal(sencillo('La CNC 1 se averió.'), 'La Fresadora 1 se averió.');
  assert.equal(sencillo('Si atiendes el AGV 2 ahora, la celda se traba.'), 'Si atiendes el Carrito 2 ahora, la celda se traba.');
  assert.equal(sencillo('Mantén las dos CNC fresando. Atiende los AGV a tiempo.'), 'Mantén las dos fresadoras fresando. Atiende los carritos a tiempo.');
  assert.equal(sencillo('Solo se cambia en Alerta_Vibracion (naranja).'), 'Solo se cambia cuando vibra (naranja).');
  assert.equal(sencillo('herramienta: Desgaste_Medio'), 'herramienta: Gastada');
  assert.equal(sencillo('Ninguna CNC está en Falla.'), 'Ninguna fresadora está averiada.');
  assert.equal(sencillo('CNC: fresa.'), 'Fresadora: fresa.'); // mayúscula al empezar
  // Los colores de las etiquetas son los mismos de la planta.
  assert.equal(COLOR_HERRAMIENTA_JUEGO, COLORES_HERRAMIENTA);
  assert.deepEqual(ESTADOS_HERRAMIENTA_JUEGO.map(([r, t]) => [r, HERRAMIENTA_JUEGO[t]]), ESTADOS_HERRAMIENTA_JUEGO.map(([r]) => [r, r]));
});

test('la sigla va solo la primera vez en cada pantalla (una instancia de Siglas por pantalla)', () => {
  const s = new Siglas();
  assert.equal(s.texto('La CNC 1 se averió.'), 'La Fresadora 1 (CNC) se averió.');
  assert.equal(s.texto('La CNC 2 fresa.'), 'La Fresadora 2 fresa.');
  assert.equal(s.texto('Atiende el AGV 1.'), 'Atiende el Carrito 1 (AGV).');
  assert.equal(s.texto('Atiende los AGV.'), 'Atiende los carritos.');
  // Otra pantalla, otra cuenta.
  assert.equal(new Siglas().texto('Tenemos 2 CNC y un solo brazo robot.'), 'Tenemos 2 fresadoras (CNC) y un solo brazo robot.');
  // Si la pantalla ya puso la sigla en pequeño (título del panel), no se repite.
  const panel = new Siglas();
  panel.marcar('fresadora');
  assert.equal(panel.texto('La CNC 1 fresa.'), 'La Fresadora 1 fresa.');
  assert.deepEqual(nombreConSigla('AGV2'), { nombre: 'Carrito 2', sigla: 'AGV' });
});

test('historia y alertas en Modo juego: nombres sencillos; en Modo análisis la alerta conserva los técnicos', () => {
  const s = new Siglas();
  const lineas = historia('Ana').map((l) => s.texto(l.texto));
  assert.ok(lineas.some((l) => l.includes('2 fresadoras (CNC)')));
  assert.ok(lineas.some((l) => l.startsWith('Los carritos (AGV) traen metal')));
  assert.ok(!lineas.join(' ').match(/\bCNC\b(?!\))|\bAGV\b(?!\))/), 'sin siglas sueltas fuera del paréntesis');
  const a = textoAlerta({ tipo: 'markov', maquina: 'CNC1', desde: 'Desgaste_Medio', hacia: 'Alerta_Vibracion' });
  assert.match(new Siglas().texto(a.juego), /Fresadora 1 \(CNC\) vibra/);
  assert.match(a.analisis, /CNC1: herramienta Desgaste_Medio → Alerta_Vibracion/); // análisis: igual que antes
});

test('barra de control: Modo juego con nombres sencillos, Modo análisis igual que antes; los botones disparan el mismo evento', () => {
  assert.equal(rotuloBoton('ir2', {}, false), 'Ir a\nFresadora 2');
  assert.equal(rotuloBoton('ir2', {}, true), 'Ir a\nCNC 2');
  assert.equal(rotuloBoton('agv1', {}, false), 'Atender\nCarrito 1');
  assert.equal(rotuloBoton('agv1', {}, true), 'Atender\nAGV 1');
  assert.equal(rotuloBoton('fresar1', { verbo: 'Fresar' }, false), 'Fresar 1');
  assert.equal(rotuloBoton('fresar2', { verbo: 'Reparar' }, true), 'CNC 2 · Reparar');
  assert.equal(rotuloBoton('fresar2', { verbo: 'Fresar', fresando: true }, false), 'Fresando 2');
  assert.equal(rotuloBoton('pieza', { real: 'sacar' }, false), 'Sacar\npieza');
  // Las entregas: rótulo corto (la tarjeta mide 118 px).
  assert.equal(entregaJuego({ agv: 'AGV1', texto: 'AGV 1 trae metal' }), '¡Carrito 1!');
  assert.equal(entregaJuego({ agv: 'AGV2', texto: 'AGV 2 en camino' }), 'Carrito 2 viene');
  assert.equal(entregaJuego({ agv: null, texto: 'Metal en cola' }), 'Metal en cola');
  // El tooltip de Modo análisis no cambia (2 líneas con la razón formal); el de Modo juego, convertido, no lleva δ.
  const { celda } = nueva();
  const d = describir(celda, 'abrir');
  assert.match(textoTooltip(d), /δ_Brazo/);
  assert.doesNotMatch(new Siglas().texto(textoTooltipJuego(d)), /δ|CNC(?!\))|AGV(?!\))/);
});

test('«Cómo jugar»: el teclado de 3 filas dice las mismas teclas que el juego, con un grupo y un color por tecla', () => {
  assert.deepEqual(TECLADO_JUEGO.map((f) => f.map((t) => t[0])), TECLADO.map((f) => f.map((t) => t[0])));
  const grupoEsperado = { agv2: 'carrito', agv1: 'carrito', reparar: 'sistema', abrir: 'brazo', cerrar: 'brazo', pieza: 'brazo', fresar2: 'fresadora', fresar1: 'fresadora', ir2: 'brazo', ir1: 'brazo', volver: 'brazo', herr: 'herramienta' };
  const grupos = new Set(GRUPOS_TECLADO.map((g) => g[0]));
  for (const [letra, que, grupo] of TECLADO_JUEGO.flat()) {
    assert.ok(grupos.has(grupo), letra);
    const verbo = TECLAS_VERBO[letra.toLowerCase()];
    if (verbo) assert.equal(grupo, grupoEsperado[verbo], `${letra}: ${que}`);
    else assert.equal(letra, 'E'); // E: exportar el log (sistema)
    for (const linea of que.split('\n')) assert.ok(linea.length <= 12, `«${linea}» no cabe en la tecla`);
  }
  // Las 4 tarjetas de la fábrica y las 4 de la misión; la meta sale del turno.
  assert.deepEqual(TARJETAS_FABRICA.map((t) => t.nombre), ['Fresadora', 'Brazo robot', 'Carrito', 'Mesa']);
  assert.deepEqual(TARJETAS_FABRICA.map((t) => t.sigla), ['CNC', '', 'AGV', '']);
  assert.equal(tarjetasMision(6, 180)[0].texto, 'Haz 6 piezas antes de 180 s.');
  assert.match(tarjetasMision(6, 180).map((t) => t.texto).join(' '), /R y escribe\nH C T C R/);
  assert.deepEqual(TEORIA.map((t) => t[0]), ['O', 'M', 'I', 'B', 'E', 'L', 'H']);
  assert.match(ATAJOS_JUEGO, /Espacio pausa · 1 2 4 8 velocidad · O ver la teoría · Esc cerrar/);
});

test('«Una pieza: Z → A → D → S → F» funciona en el modelo, y una C después de S quedaría gris (el brazo vuelve solo)', () => {
  const { celda, reloj } = nueva();
  const pasos = UNA_PIEZA.map((l) => TECLAS_VERBO[l.toLowerCase()]);
  assert.deepEqual(pasos, ['ir2', 'abrir', 'pieza', 'cerrar', 'fresar2']);
  for (const id of pasos) {
    if (id === 'abrir') reloj.avanzar(2.1); // el brazo tarda 2 s en llegar
    if (id === 'fresar2') assert.equal(describir(celda, 'volver').tipo, 'gris', 'C tras S: el brazo ya volvió solo');
    assert.equal(ejecutar(celda, id).ok, true, id);
  }
  assert.equal(celda.estado('CNC2'), 'Fresando');
});

test('récord del título = la tabla «Mejores puntajes» (antes decía 100 con −175 en la tabla); el tutorial no cuenta', () => {
  const a = almacenFalso();
  assert.equal(recordJugador('Brayan', a), null); // nunca jugó
  registrarPuntaje({ id: 'p1', nombre: 'Brayan', puntaje: -175, turno: 1 }, a);
  assert.equal(recordJugador('Brayan', a), -175);
  assert.equal(mejoresPuntajes(a)[0].puntaje, -175);
  assert.equal(datosJugador('Brayan', a).mejorPuntaje, 0); // el dato viejo (empieza en 0 y no baja): ya no se muestra
  registrarPuntaje({ id: 'p2', nombre: 'Brayan', puntaje: 340, turno: 2 }, a);
  assert.equal(recordJugador('Brayan', a), 340);
  // Fuera del top 10 (otros mejores): queda su récord guardado, no 0.
  for (let i = 0; i < 10; i++) registrarPuntaje({ id: `o${i}`, nombre: `Otro${i}`, puntaje: 1000 + i, turno: 3 }, a);
  assert.ok(!mejoresPuntajes(a).some((p) => p.nombre === 'Brayan'));
  assert.equal(recordJugador('Brayan', a), 340);
  borrarPuntajes(a);
  assert.equal(recordJugador('Brayan', a), null);
  // El tutorial nunca se registra: Planta._guardarPuntaje sale antes si la partida es el tutorial.
  const planta = fs.readFileSync(new URL('../src/escenas/Planta.js', import.meta.url), 'utf8');
  assert.match(planta, /_guardarPuntaje\(puntaje\) \{\s+if \(this\.partida\.tutorial\) return;/);
});

test('etiqueta al pasar el mouse (Modo juego): nombre sencillo, qué hace y la herramienta', () => {
  assert.equal(etiquetaMaquina('CNC2', { estado: 'Libre', herramienta: 'Desgaste_Medio' }), 'Fresadora 2 · corta el metal · herramienta: Gastada');
  assert.equal(etiquetaMaquina('CNC1', { estado: 'Falla', herramienta: 'Nueva' }), 'Fresadora 1 · corta el metal · ¡averiada! · herramienta: Nueva');
  assert.equal(etiquetaMaquina('AGV1', { estado: 'Viajando' }), 'Carrito 1 · trae metal a la mesa · en camino');
  assert.match(etiquetaMaquina('BRAZO', { estado: 'Reposo' }), /^Brazo robot · mete el bloque y saca la pieza/);
});

test('presentación del tutorial: fresadora 2, fresadora 1, brazo, mesa y carritos, una frase de Rocío cada una', () => {
  assert.deepEqual(PRESENTACION.map((p) => p.id), ['CNC2', 'CNC1', 'BRAZO', 'MESA', 'AGV']);
  assert.match(PRESENTACION[0].texto, /fresadora.*aquí se hace la pieza/i);
  for (const p of PRESENTACION) assert.ok(p.texto.length <= 80, p.id);
});

test('el log no cambia: la telemetría y el núcleo no usan los nombres sencillos', () => {
  const carpetas = ['src/telemetria', 'src/sed'];
  for (const c of carpetas) {
    for (const f of fs.readdirSync(c).filter((x) => x.endsWith('.js'))) {
      const texto = fs.readFileSync(`${c}/${f}`, 'utf8');
      assert.ok(!texto.includes('nombres.js'), `${c}/${f} importa los nombres sencillos`);
    }
  }
  // src/nombres.js no usa Phaser ni el DOM, y no usa Math.random.
  const n = fs.readFileSync('src/nombres.js', 'utf8');
  assert.ok(!/Phaser\.|import .*phaser|document\.|window\.|Math\.random/.test(n));
});
