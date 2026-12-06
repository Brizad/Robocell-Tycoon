// Cadena de Markov en tiempo discreto (Fase 2, guía del Laboratorio 2, sección 5.6). Sin motor gráfico ni DOM: se prueba con Node.
// ESTRUCTURA VACÍA: los métodos se programan en la sección 5.7.1 con la habilidad `ingeniero-estocastico`, a partir de
// src/sed/modelos/markov/*.json y de los valores de referencia de analisis/resultados_python.json (docs/modelo/markov.md).
//
// Notación fija: P = [p_ij] estocástica por filas; pi^(n) = pi^(0) · P^n (vector fila); estado estacionario pi = pi · P con
// suma 1; absorción con la forma canónica [[Q, R], [0, I]], N = (I − Q)^-1, t = N·1, B = N·R; estimador p_ij = n_ij / n_i.
// Todo el azar sale del generador con semilla (src/sed/aleatorio.js); nunca de Math.random().

const PENDIENTE = (metodo) => new Error(`CadenaMarkov.${metodo}: pendiente (sección 5.7.1 de la guía)`);

export class CadenaMarkov {
  /**
   * @param {{nombre:string, estados:string[], pi0:number[], P:number[][], absorbentes?:string[], pasoMs:number,
   *          eventosFase1?:Object<string,string>}} json Cadena tal como está en src/sed/modelos/markov/<nombre>.json.
   * @param {{siguiente:()=>number}} rng Generador con semilla (crearAleatorio de src/sed/aleatorio.js).
   */
  constructor(json, rng) {
    this.json = json;
    this.rng = rng;
    this.nombre = json?.nombre ?? '';
    this.estados = json?.estados ?? [];
  }

  /** Estado actual (nombre, tal como en la ficha). */
  get estado() {
    throw PENDIENTE('estado');
  }

  /** Número de pasos dados desde pi^(0). */
  get k() {
    throw PENDIENTE('k');
  }

  /** Lista de estados visitados, desde el inicial: [{k, estado}]. */
  get historial() {
    throw PENDIENTE('historial');
  }

  /**
   * Da un paso: toma la fila del estado actual de P y un u ~ U(0, 1) del generador (transformada inversa).
   * @returns {{k:number, desde:string, hacia:string, eventoFase1:string|null}} eventoFase1: el evento no controlable que dispara
   *   el estado nuevo (por ejemplo «falla_husillo» al entrar en Ruptura), o null.
   */
  paso() {
    throw PENDIENTE('paso');
  }

  /** P^n (n entero ≥ 0). @returns {number[][]} */
  matrizPotencia(_n) {
    throw PENDIENTE('matrizPotencia');
  }

  /** pi^(n) = pi^(0) · P^n. Sin pi0 se usa el del JSON. @returns {number[]} */
  distribucion(_n, _pi0) {
    throw PENDIENTE('distribucion');
  }

  /** Estado estacionario: pi = pi · P con suma 1 (solo si la cadena es ergódica). @returns {number[]} */
  estacionaria() {
    throw PENDIENTE('estacionaria');
  }

  /** Clases comunicantes, tipo (recurrente, transitorio o absorbente) y periodo de cada estado. */
  clasificar() {
    throw PENDIENTE('clasificar');
  }

  /** Versión absorbente: {N, t, B} con N = (I − Q)^-1, t = N·1 y B = N·R. */
  absorcion() {
    throw PENDIENTE('absorcion');
  }

  /** P estimada con las transiciones observadas en la partida: p_ij = n_ij / n_i. @returns {number[][]} */
  matrizEstimada() {
    throw PENDIENTE('matrizEstimada');
  }

  /** Prueba chi-cuadrado de las transiciones observadas frente a P (alfa = 0,05): {estadistico, gl, valorP, rechaza}. */
  chiCuadrado() {
    throw PENDIENTE('chiCuadrado');
  }
}
