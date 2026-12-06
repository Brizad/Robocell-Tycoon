// Modelos formales para el navegador. Vite incluye los JSON de src/sed/modelos/ en el paquete.
// Los genera scripts/exportar-modelos.mjs (npm run modelos) a partir de modelos/.

import cnc from './sed/modelos/cnc.json';
import brazo from './sed/modelos/brazo.json';
import agv from './sed/modelos/agv.json';
import red from './sed/modelos/red_agv.json';
import redCorregida from './sed/modelos/red_agv_corregida.json';
import supervisor from './sed/modelos/supervisor.json';
import reparacion from './sed/modelos/reparacion_dfa.json';
import herramientaCnc from './sed/modelos/markov/herramienta_cnc.json';
import redRepuestos from './sed/modelos/red_repuestos.json';

/** Modelos de la red original (la que usa el juego sin el Controlador de celda). */
export const MODELOS = { cnc, brazo, agv, red, redCorregida, supervisor, reparacion };

/** Misma celda con la red corregida (Celda_libre), para cuando se compre el Controlador de celda. */
export const MODELOS_CORREGIDOS = { ...MODELOS, red: redCorregida };

/** Fase 2: cadena de Markov de la herramienta de cada CNC (ficha D.2) y red de repuestos (dimensionamiento, guía 5.7.4). */
export const MARKOV = { herramienta: herramientaCnc, redRepuestos };
