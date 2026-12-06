// Modos de vista (docs/GDD.md, sección 19.13): solo cambian lo que se ve. Estas pruebas fijan el modo inicial, el guardado por
// jugador (aunque el almacenamiento falle), las alertas en los dos modos y que el Modo juego no muestre fórmulas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MODO_JUEGO, MODO_ANALISIS, modoInicial, otroModo, textoBotonModo, modoValido, ROTULOS_SIEMPRE } from '../src/vista.js';
import { modoVistaGuardado, guardarModoVista, fijarJugador, datosJugador, registrarPuntaje } from '../src/guardado.js';
import { textoAlerta, ATAJOS, CONTROLES, introLineas } from '../src/textos.js';
import { describir, ejecutar, textoTooltip, textoTooltipJuego } from '../src/sed/controles.js';
import { PASOS } from '../src/sed/tutorial.js';
import { Celda } from '../src/sed/celda.js';
import { Reloj } from '../src/sed/reloj.js';
import { Partida } from '../src/sed/partida.js';
import { crearAleatorio } from '../src/sed/aleatorio.js';
import { SEMILLA } from '../src/config.js';
import { cargarModelo } from './ayudas.js';

function almacenFalso(inicial = {}) {
  const datos = { ...inicial };
  return { datos, getItem: (k) => datos[k] ?? null, setItem: (k, v) => { datos[k] = String(v); } };
}
const almacenRoto = () => ({ getItem: () => { throw new Error('bloqueado'); }, setItem: () => { throw new Error('lleno'); } });

// Fórmulas y nombres técnicos que el Modo juego no debe mostrar.
const FORMAL = /δ|Σ|¬|∧|Pre\b|Post\b|M\(p|\bp\d+\b|marcado|transición|Markov_State|Alerta_Vibracion|DEADLOCK|t\d[abc]\b/;

test('Modo juego por defecto; el tutorial siempre empieza en Modo juego; si no, manda la partida y luego lo guardado', () => {
  assert.equal(modoInicial(), MODO_JUEGO);
  assert.equal(modoInicial({ guardado: MODO_ANALISIS }), MODO_ANALISIS);
  assert.equal(modoInicial({ tutorial: true, guardado: MODO_ANALISIS }), MODO_JUEGO);
  assert.equal(modoInicial({ partida: MODO_JUEGO, guardado: MODO_ANALISIS }), MODO_JUEGO); // de un turno al siguiente
  assert.equal(modoInicial({ tutorial: true, partida: MODO_ANALISIS }), MODO_ANALISIS); // O dentro del tutorial (reintento)
  assert.equal(modoInicial({ guardado: 'otra cosa' }), MODO_JUEGO);
  assert.equal(otroModo(MODO_JUEGO), MODO_ANALISIS);
  assert.equal(otroModo(MODO_ANALISIS), MODO_JUEGO);
  assert.equal(textoBotonModo(MODO_JUEGO), 'Modo análisis (O)');
  assert.equal(textoBotonModo(MODO_ANALISIS), 'Modo juego (O)');
  assert.equal(modoValido('x'), null);
  assert.deepEqual(ROTULOS_SIEMPRE, ['CNC 1', 'CNC 2', 'Brazo', 'Mesa']);
});

test('el último modo se recuerda POR jugador y no cambia sus logros ni su puntaje', () => {
  const a = almacenFalso();
  fijarJugador('Ana', a);
  fijarJugador('Luis', a);
  assert.equal(modoVistaGuardado('Ana', a), null);
  registrarPuntaje({ id: 'x', nombre: 'Ana', puntaje: 300, turno: 1 }, a);
  assert.equal(guardarModoVista('Ana', MODO_ANALISIS, a), true);
  assert.equal(modoVistaGuardado('Ana', a), MODO_ANALISIS);
  assert.equal(modoVistaGuardado('Luis', a), null);
  assert.equal(datosJugador('Ana', a).mejorPuntaje, 300);
  guardarModoVista('Ana', MODO_JUEGO, a);
  assert.equal(modoVistaGuardado('Ana', a), MODO_JUEGO);
  assert.equal(guardarModoVista('Ana', 'raro', a), false);
});

test('con el almacenamiento bloqueado o lleno el modo no lanza errores y vale durante la sesión', () => {
  const a = almacenRoto();
  assert.doesNotThrow(() => guardarModoVista('Eva', MODO_ANALISIS, a));
  assert.equal(modoVistaGuardado('Eva', a), MODO_ANALISIS);
  assert.doesNotThrow(() => modoVistaGuardado('Nadie', null));
  assert.equal(modoVistaGuardado('Nadie', null), null);
});

test('la ayuda, la tabla de controles y la intro «Cómo jugar» mencionan la tecla O', () => {
  assert.ok(ATAJOS.some(([t, que]) => t.includes('O') && /modo/.test(que)));
  assert.ok(CONTROLES.some(([que, teclas]) => /modo/.test(que) && teclas.includes('O')));
  assert.ok(introLineas(6).some((l) => l.includes('Con O ves la teoría')));
  assert.ok(introLineas(6).length <= 6);
  assert.ok(CONTROLES.length <= 17);
});

test('el tutorial termina con el paso corto de la tecla O', () => {
  assert.match(PASOS.at(-1).mensaje, /Presiona O para ver la teoría \(red de Petri, radar y Markov\)/);
});

const modelos = () => ({
  cnc: cargarModelo('cnc.json'), brazo: cargarModelo('brazo.json'), agv: cargarModelo('agv.json'),
  red: cargarModelo('red_agv.json'), redCorregida: cargarModelo('red_agv_corregida.json'),
  supervisor: cargarModelo('supervisor.json'), reparacion: cargarModelo('reparacion_dfa.json'),
});

test('alertas: frase simple en Modo juego y razón formal en Modo análisis (mismos eventos)', () => {
  const celda = { razonSupervisor: '¬(CNC = Fresando ∧ Brazo = Mandril_Abierto)', radar: { muertosAlcanzables: [{ camino: ['t2a'] }] } };
  const sup = textoAlerta({ tipo: 'rechazo', motivo: 'supervisor', maquina: 'CNC1', evento: 'iniciar_fresado', cnc: 'CNC1' }, celda);
  assert.equal(sup.juego, 'Fresar bloqueado: cierra la pinza (está abierta dentro de la CNC 1).');
  assert.equal(sup.analisis, 'Bloqueado: ¬(CNC = Fresando ∧ Brazo = Mandril_Abierto)');
  const vib = textoAlerta({ tipo: 'markov', maquina: 'CNC2', desde: 'Desgaste_Medio', hacia: 'Alerta_Vibracion' }, celda);
  assert.equal(vib.juego, 'La herramienta de la CNC 2 vibra: cámbiala con U.');
  assert.match(vib.analisis, /Desgaste_Medio → Alerta_Vibracion/);
  assert.equal(textoAlerta({ tipo: 'markov', maquina: 'CNC1', desde: 'Alerta_Vibracion', hacia: 'Alerta_Vibracion' }, celda), null);
  const radar = textoAlerta({ tipo: 'radar', nivel: 'amarillo', anterior: 'verde' }, celda);
  assert.equal(radar.juego, 'Cuidado: si atiendes el AGV 2 ahora, la celda se traba.');
  const eventos = [
    { tipo: 'automata', maquina: 'CNC1', evento: 'falla_husillo' },
    { tipo: 'puntos', maquina: 'CNC1', puntos: 100, motivo: 'pieza descargada' },
    { tipo: 'rechazo', motivo: 'celda' },
    { tipo: 'rechazo', motivo: 'supervisor', maquina: 'BRAZO', evento: 'abrir_mandril', cnc: 'CNC2' },
    { tipo: 'radar', nivel: 'amarillo', anterior: 'verde' },
    { tipo: 'deadlock' },
    { tipo: 'markov', maquina: 'CNC1', desde: 'Nueva', hacia: 'Alerta_Vibracion' },
  ];
  for (const e of eventos) {
    const a = textoAlerta(e, celda);
    assert.ok(a && a.juego && a.analisis, e.tipo);
    assert.ok(!FORMAL.test(a.juego), `Modo juego con fórmula: ${a.juego}`);
  }
  assert.match(textoAlerta({ tipo: 'deadlock' }, celda).analisis, /DEADLOCK/);
  assert.equal(textoAlerta({ tipo: 'disparo' }, celda), null);
});

test('tooltips de la barra en Modo juego: sin δ, eventos ni marcados; en Modo análisis siguen con la razón formal', () => {
  const reloj = new Reloj();
  const celda = new Celda({ modelos: modelos(), reloj, aleatorio: crearAleatorio(SEMILLA), turno: new Partida({ tutorial: true }).parametros });
  celda.arrancar();
  const ids = ['ir1', 'ir2', 'abrir', 'meter', 'sacar', 'cerrar', 'volver', 'fresar1', 'fresar2', 'agv1', 'agv2'];
  const revisar = () => {
    for (const id of ids) {
      const d = describir(celda, id);
      assert.ok(!FORMAL.test(textoTooltipJuego(d)), `${id}: ${textoTooltipJuego(d)}`);
      assert.ok(textoTooltip(d).length >= textoTooltipJuego(d).length);
    }
  };
  revisar();
  ejecutar(celda, 'ir1');
  reloj.avanzar(2);
  ejecutar(celda, 'abrir');
  assert.equal(textoTooltipJuego(describir(celda, 'meter')), 'Meter bloque (C).');
  ejecutar(celda, 'meter');
  revisar(); // bloque dentro y pinza abierta: «Fresar» está en rojo (supervisor)
  assert.equal(textoTooltipJuego(describir(celda, 'fresar1')), 'No puedes fresar: la pinza está abierta dentro de la CNC 1.');
  assert.match(textoTooltip(describir(celda, 'fresar1')), /¬\(CNC = Fresando/);
});
