// Base de la Fase 2 (guía del Laboratorio 2, sección 5.6): reloj discreto del paso k, velocidad x8 y estructuras vacías.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Reloj } from '../src/sed/reloj.js';
import { MotorEstocastico } from '../src/sed/estocastico.js';
import { CadenaMarkov } from '../src/sed/markov.js';
import { COLUMNAS, Registrador } from '../src/telemetria/registrador.js';
import { VELOCIDADES, PASO_K_MS, SEMILLA_MARKOV, FECHA_BASE_LOG } from '../src/config.js';

test('constantes de la Fase 2: paso de 10 s, semilla 2026, fecha base fija y velocidad x8', () => {
  assert.equal(PASO_K_MS, 10000);
  assert.equal(SEMILLA_MARKOV, 2026);
  assert.equal(FECHA_BASE_LOG, '2026-01-01T06:00:00Z');
  assert.deepEqual(VELOCIDADES, [1, 2, 4, 8]);
  const r = new Reloj({ velocidades: VELOCIDADES });
  assert.ok(r.cambiarVelocidad(8));
  assert.equal(r.velocidad, 8);
});

test('k avanza 1 cada 10 s de simulación y llama a pasoMarkov(k) con el número del paso', () => {
  const reloj = new Reloj();
  const vistos = [];
  const m = new MotorEstocastico({ reloj, alPaso: (k) => vistos.push([k, reloj.ahora]) });
  m.arrancar();
  assert.equal(m.k, 0);
  reloj.avanzar(9.99);
  assert.equal(m.k, 0);
  reloj.avanzar(0.01);
  assert.equal(m.k, 1);
  reloj.avanzar(35);
  assert.equal(m.k, 4);
  assert.deepEqual(vistos.map((v) => v[0]), [1, 2, 3, 4]);
  assert.deepEqual(vistos.slice(0, 3).map((v) => v[1]), [10, 20, 30]);
  assert.deepEqual(m.pasoMarkov(5), []); // en la sección 5.6 no dispara ningún evento
});

test('en pausa k no avanza; la velocidad solo cambia el ritmo en tiempo real, no los pasos por segundo de simulación', () => {
  const reloj = new Reloj({ velocidades: VELOCIDADES });
  const m = new MotorEstocastico({ reloj });
  m.arrancar();
  reloj.pausar();
  reloj.avanzar(100);
  assert.equal(m.k, 0);
  reloj.reanudar();
  // Planta.update avanza dt_real · velocidad: 1,25 s reales a x8 = 10 s de simulación = 1 paso.
  reloj.cambiarVelocidad(8);
  reloj.avanzar(1.25 * reloj.velocidad);
  assert.equal(m.k, 1);
  reloj.cambiarVelocidad(1);
  reloj.avanzar(1.25 * reloj.velocidad);
  assert.equal(m.k, 1);
});

test('tras reintentar (el reloj vuelve atrás y vacía el calendario) k se recalcula con el tiempo restaurado', () => {
  const reloj = new Reloj();
  const m = new MotorEstocastico({ reloj });
  m.arrancar();
  reloj.avanzar(57);
  assert.equal(m.k, 5);
  reloj.reiniciar(); // como Celda.reintentarDesdeVerde
  reloj.ahora = 23;
  m.restaurar();
  assert.equal(m.k, 2);
  reloj.avanzar(7);
  assert.equal(m.k, 3);
  m.detener();
  reloj.avanzar(100);
  assert.equal(m.k, 3);
});

test('estructuras vacías: CadenaMarkov guarda su JSON y avisa qué sección la programa; el log tiene las 7 columnas fijas', () => {
  const c = new CadenaMarkov({ nombre: 'Herramienta_CNC', estados: ['Nueva', 'Desgaste_Medio', 'Alerta_Vibracion', 'Ruptura'] }, null);
  assert.equal(c.nombre, 'Herramienta_CNC');
  assert.equal(c.estados.length, 4);
  for (const metodo of ['paso', 'matrizPotencia', 'distribucion', 'estacionaria', 'clasificar', 'absorcion', 'matrizEstimada', 'chiCuadrado']) {
    assert.throws(() => c[metodo](1), /5\.7\.1/, metodo);
  }
  assert.deepEqual(COLUMNAS, ['Case_ID', 'Activity', 'Timestamp_Inicio', 'Timestamp_Fin', 'Resource_ID', 'Markov_State', 'Lifecycle']);
  assert.equal(new Registrador().fechaBase, FECHA_BASE_LOG);
});
