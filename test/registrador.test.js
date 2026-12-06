// Fase 2, guía 5.7.5: el registrador del Event Log (docs/log.md) con la celda real, el piloto y las cadenas de Markov.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Celda } from '../src/sed/celda.js';
import { Reloj } from '../src/sed/reloj.js';
import { Piloto } from '../src/sed/piloto.js';
import { Herramientas } from '../src/sed/herramientas.js';
import { Registrador, COLUMNAS, ACTIVIDADES, DESECHAR } from '../src/telemetria/registrador.js';
import { ejecutar } from '../src/sed/controles.js';
import { crearAleatorio } from '../src/sed/aleatorio.js';
import { SEMILLA, TURNOS_FASE2, FECHA_BASE_LOG } from '../src/config.js';
import { cargarModelo } from './ayudas.js';

const modelos = () => ({
  cnc: cargarModelo('cnc.json'), brazo: cargarModelo('brazo.json'), agv: cargarModelo('agv.json'),
  red: cargarModelo('red_agv.json'), redCorregida: cargarModelo('red_agv_corregida.json'),
  supervisor: cargarModelo('supervisor.json'), reparacion: cargarModelo('reparacion_dfa.json'),
});
const CADENA = cargarModelo('markov/herramienta_cnc.json');
const RED_REP = cargarModelo('red_repuestos.json');

function nueva({ numero = 2, turno = { ...TURNOS_FASE2[1], meta: 1e9, duracion: 1e9 }, registrador = new Registrador({ semilla: SEMILLA }), herramientas = null, reloj = new Reloj() } = {}) {
  const h = herramientas ?? new Herramientas({ json: CADENA, redRepuestos: RED_REP, repuestos: Infinity });
  const celda = new Celda({ modelos: modelos(), reloj, aleatorio: crearAleatorio(SEMILLA), turno, herramientas: h });
  registrador.vigilar(celda, { turno: numero });
  celda.arrancar();
  return { reloj, celda, registrador, herramientas: h };
}

const trazas = (reg) => {
  const m = new Map();
  for (const e of reg.eventosCrudos()) {
    if (!m.has(e.caso)) m.set(e.caso, []);
    m.get(e.caso).push(e);
  }
  return m;
};

test('un caso simulado de principio a fin produce las actividades del modelo normativo en orden', () => {
  const { reloj, celda, registrador } = nueva();
  new Piloto(celda, { periodo: 0.8 }).activar();
  reloj.avanzar(600);
  const casos = registrador.casos;
  const completo = casos.find((c) => c.resultado === 'terminada' && c.chasis && c.rupturas === 0);
  assert.ok(completo, 'hay al menos un caso con chasis terminado sin rupturas');
  assert.deepEqual(trazas(registrador).get(completo.id).map((e) => e.actividad), ACTIVIDADES);
  // Sin chasis la traza empieza en Cargar_CNC (desvío válido de docs/log.md).
  const sin = casos.find((c) => c.resultado === 'terminada' && !c.chasis && c.rupturas === 0);
  if (sin) assert.deepEqual(trazas(registrador).get(sin.id).map((e) => e.actividad), ACTIVIDADES.slice(2));
  assert.deepEqual(Object.keys(registrador.eventos[0]), COLUMNAS);
});

test('los tiempos son crecientes y ningún evento termina antes de empezar; marcas ISO desde FECHA_BASE_LOG', () => {
  const { reloj, celda, registrador } = nueva();
  new Piloto(celda, { periodo: 0.8 }).activar();
  reloj.avanzar(900);
  const filas = registrador.eventos;
  assert.ok(filas.length > 50);
  for (const f of filas) {
    assert.match(f.Timestamp_Inicio, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    assert.ok(f.Timestamp_Fin >= f.Timestamp_Inicio, `${f.Case_ID} ${f.Activity}`);
    assert.equal(f.Lifecycle, 'complete');
  }
  for (let i = 1; i < filas.length; i++) assert.ok(filas[i].Timestamp_Inicio >= filas[i - 1].Timestamp_Inicio);
  // Dentro de cada caso, cada actividad empieza cuando (o después de que) termina la anterior.
  for (const [id, tr] of trazas(registrador)) for (let i = 1; i < tr.length; i++) assert.ok(tr[i].ini >= tr[i - 1].fin - 1e-9, `${id}: ${tr[i - 1].actividad} → ${tr[i].actividad}`);
  assert.ok(filas[0].Timestamp_Inicio >= new Date(FECHA_BASE_LOG).toISOString());
  assert.ok(filas.every((f) => f.Timestamp_Inicio.startsWith('2026-01-01')));
  // Case_ID únicos y legibles.
  assert.ok(registrador.casos.every((c, i) => c.id === `PZA-${String(i + 1).padStart(4, '0')}`));
  // Markov_State: un estado de la cadena.
  assert.ok(filas.every((f) => CADENA.estados.includes(f.Markov_State)));
  // Recursos del log.
  assert.deepEqual([...new Set(filas.map((f) => f.Resource_ID))].sort(), ['AGV_1', 'AGV_2', 'Brazo', 'CNC_1', 'CNC_2', 'Inspector']);
});

test('retrabajo: tras una Ruptura la misma pieza se vuelve a cargar y fresar; con la segunda se desecha', () => {
  const { reloj, celda, registrador } = nueva();
  const ciclo = () => { ejecutar(celda, 'ir1'); reloj.avanzar(2); ejecutar(celda, 'abrir'); ejecutar(celda, 'meter'); ejecutar(celda, 'cerrar'); ejecutar(celda, 'fresar1'); reloj.avanzar(1); };
  ciclo();
  celda.forzarFalla();
  celda.solicitar('CNC1', 'reset', { palabra: 'HCTCR' });
  assert.equal(registrador.casos.length, 1);
  ciclo();
  assert.equal(registrador.casos.length, 1, 'la recarga es la misma pieza (retrabajo)');
  celda.forzarFalla();
  celda.solicitar('CNC1', 'reset', { palabra: 'HCTCR' });
  const [c] = registrador.casos;
  assert.equal(c.resultado, 'desechada');
  assert.deepEqual(trazas(registrador).get(c.id).map((e) => e.actividad), ['Cargar_CNC', 'Fresar', 'Cargar_CNC', 'Fresar', DESECHAR]);
  assert.equal(trazas(registrador).get(c.id).at(-1).recurso, 'CNC_1');
  assert.equal(trazas(registrador).get(c.id)[1].markov, 'Ruptura');
  // Una sola ruptura y luego un fresado bueno: Fresar repetido y la pieza termina.
  ciclo();
  celda.forzarFalla();
  celda.solicitar('CNC1', 'reset', { palabra: 'HCTCR' });
  ciclo();
  reloj.avanzar(10);
  ejecutar(celda, 'ir1'); reloj.avanzar(2); ejecutar(celda, 'abrir'); ejecutar(celda, 'sacar');
  const d = registrador.casos[1];
  assert.equal(d.resultado, 'terminada');
  assert.deepEqual(trazas(registrador).get(d.id).map((e) => e.actividad), ['Cargar_CNC', 'Fresar', 'Cargar_CNC', 'Fresar', 'Descargar_CNC', 'Inspeccionar', 'Despachar']);
});

test('un solo inspector: dos piezas descargadas casi juntas se inspeccionan una detrás de otra (3 s y 2 s)', () => {
  const { reloj, celda, registrador } = nueva();
  new Piloto(celda, { periodo: 0.5 }).activar();
  reloj.avanzar(1200);
  const insp = registrador.eventosCrudos().filter((e) => e.recurso === 'Inspector').sort((a, b) => a.ini - b.ini);
  for (let i = 1; i < insp.length; i++) assert.ok(insp[i].ini >= insp[i - 1].fin - 1e-9, 'el inspector no hace dos cosas a la vez');
  for (const e of insp) assert.equal(+(e.fin - e.ini).toFixed(6), e.actividad === 'Inspeccionar' ? 3 : 2);
});

test('el tiempo del log sigue creciendo entre turnos y tras reintentar desde el último marcado verde', () => {
  const registrador = new Registrador({ semilla: SEMILLA });
  const reloj = new Reloj();
  const a = nueva({ numero: 1, registrador, reloj, turno: { ...TURNOS_FASE2[0] } });
  new Piloto(a.celda).activar();
  reloj.avanzar(100);
  const ultimoA = Math.max(...registrador.eventosCrudos().map((e) => e.fin));
  // Reintento: el reloj vuelve atrás, el log no; lo que estaba abierto queda incompleto y las piezas en las CNC siguen con caso nuevo.
  const incompletas = () => registrador.casos.filter((c) => c.resultado === 'incompleta').length;
  const antes = incompletas() + registrador.resumen.abiertos; // en el turno 1 puede haber caído antes en interbloqueo
  assert.ok(a.celda.reintentarDesdeVerde());
  assert.equal(incompletas(), antes);
  reloj.avanzar(50);
  const nuevos = registrador.eventosCrudos().filter((e) => e.seq > 0 && e.ini >= ultimoA - 1e-9);
  assert.ok(nuevos.length > 0, 'hay eventos después del reintento y empiezan después de lo ya registrado');
  // Turno siguiente con otra Celda y el reloj otra vez en 0.
  const fin1 = Math.max(...registrador.eventosCrudos().map((e) => e.fin));
  reloj.reiniciar();
  const b = nueva({ numero: 2, registrador, reloj, turno: { ...TURNOS_FASE2[1] } });
  new Piloto(b.celda).activar();
  reloj.avanzar(80);
  const delTurno2 = registrador.eventosCrudos().filter((e) => registrador.casos.find((c) => c.id === e.caso)?.turno === 2 && e.ini > 0);
  assert.ok(delTurno2.length > 0);
  assert.ok(Math.min(...delTurno2.map((e) => e.ini)) >= fin1 - 1e-9, 'el turno 2 empieza después de lo último del turno 1');
  const filas = registrador.eventos;
  for (let i = 1; i < filas.length; i++) assert.ok(filas[i].Timestamp_Inicio >= filas[i - 1].Timestamp_Inicio);
});

test('resumen del HUD y lista de los últimos 10 eventos', () => {
  const { reloj, celda, registrador } = nueva();
  new Piloto(celda).activar();
  reloj.avanzar(200);
  const r = registrador.resumen;
  assert.equal(r.eventos, registrador.eventos.length);
  assert.equal(r.abiertos + r.cerrados <= registrador.casos.length, true);
  assert.equal(registrador.ultimos(10).length, 10);
  assert.ok(registrador.tiemposDeCiclo().every((c) => c.ciclo > 0));
});

test('mapa de calor (guía 5.8): las esperas por lugar salen del log y no son negativas', () => {
  const { reloj, celda, registrador } = nueva();
  new Piloto(celda).activar();
  reloj.avanzar(600);
  const esp = registrador.esperasPorLugar();
  assert.deepEqual(Object.keys(esp).sort(), ['CNC1', 'CNC2', 'INSPECCION', 'MESA', 'S1', 'S2']);
  assert.ok(Object.values(esp).every((v) => v >= 0));
  assert.ok(esp.CNC1 + esp.CNC2 + esp.MESA > 0, 'con el piloto hay esperas en las máquinas o en la mesa');
});
