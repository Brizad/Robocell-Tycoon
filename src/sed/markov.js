// Cadena de Markov en tiempo discreto (Fase 2, guía del Laboratorio 2, sección 5.7.1). Sin motor gráfico ni DOM: se prueba con Node.
// Traduce docs/modelo/markov.md y analisis/resultados_python.json sin cambiar su significado (habilidad `ingeniero-estocastico`).
//
// Notación fija: P = [p_ij] estocástica por filas; pi^(n) = pi^(0) · P^n (vector fila); estado estacionario pi = pi · P con
// suma 1; absorción con la forma canónica [[Q, R], [0, I]], N = (I − Q)^-1, t = N·1, B = N·R; estimador p_ij = n_ij / n_i.
// Todo el azar sale del generador con semilla (src/sed/aleatorio.js); nunca de Math.random().

const TOLERANCIA_FILA = 1e-9;

// ---- Álgebra lineal pequeña (matrices como arreglos de filas) ----

export const identidad = (n) => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));

export function multiplicar(A, B) {
  const n = A.length, m = B[0].length, p = B.length;
  const C = Array.from({ length: n }, () => new Array(m).fill(0));
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < p; k++) {
      const a = A[i][k];
      if (a === 0) continue;
      for (let j = 0; j < m; j++) C[i][j] += a * B[k][j];
    }
  }
  return C;
}

/** Vector fila por matriz. */
export const vectorPorMatriz = (v, M) => M[0].map((_, j) => v.reduce((s, vi, i) => s + vi * M[i][j], 0));

/** A^n por cuadrados sucesivos (n entero ≥ 0). */
export function potencia(A, n) {
  if (!Number.isInteger(n) || n < 0) throw new Error(`La potencia debe ser un entero ≥ 0 (llegó ${n})`);
  let resultado = identidad(A.length);
  let base = A.map((f) => [...f]);
  let e = n;
  while (e > 0) {
    if (e & 1) resultado = multiplicar(resultado, base);
    base = multiplicar(base, base);
    e >>= 1;
  }
  return resultado;
}

/** Resuelve A·x = b por eliminación gaussiana con pivoteo parcial. Devuelve null si A es singular. */
export function resolver(A, b) {
  const n = A.length;
  const M = A.map((fila, i) => [...fila, b[i]]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    if (Math.abs(M[piv][c]) < 1e-12) return null;
    [M[c], M[piv]] = [M[piv], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      if (f === 0) continue;
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((fila, i) => fila[n] / fila[i]);
}

/** Inversa por Gauss-Jordan. Devuelve null si la matriz es singular. */
export function inversa(A) {
  const n = A.length;
  const cols = identidad(n).map((e) => resolver(A, e.map((_, i) => e[i])));
  if (cols.some((c) => c === null)) return null;
  // cols[j] es la columna j de la inversa.
  return Array.from({ length: n }, (_, i) => cols.map((c) => c[i]));
}

const mcd = (a, b) => (b === 0 ? Math.abs(a) : mcd(b, a % b));

// ---- Distribución chi-cuadrado: valor p = Q(gl/2, x/2) (función gamma incompleta regularizada superior) ----

function lnGamma(x) {
  const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  let y = x;
  const tmp = x + 5.5 - (x + 0.5) * Math.log(x + 5.5);
  let ser = 1.000000000190015;
  for (const ci of c) ser += ci / ++y;
  return -tmp + Math.log((2.5066282746310005 * ser) / x);
}

function gammaQ(a, x) {
  if (x <= 0) return 1;
  if (x < a + 1) {
    // Serie para P(a, x); Q = 1 − P.
    let sum = 1 / a, del = sum, ap = a;
    for (let i = 0; i < 500; i++) {
      ap += 1;
      del *= x / ap;
      sum += del;
      if (Math.abs(del) < Math.abs(sum) * 1e-15) break;
    }
    return 1 - sum * Math.exp(-x + a * Math.log(x) - lnGamma(a));
  }
  // Fracción continua de Lentz para Q(a, x).
  let b = x + 1 - a, c = 1e300, d = 1 / b, h = d;
  for (let i = 1; i < 500; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < 1e-300) d = 1e-300;
    c = b + an / c;
    if (Math.abs(c) < 1e-300) c = 1e-300;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-15) break;
  }
  return Math.exp(-x + a * Math.log(x) - lnGamma(a)) * h;
}

/** Valor p de la prueba chi-cuadrado: P(X² ≥ x) con gl grados de libertad. */
export const valorPChi2 = (x, gl) => (gl <= 0 ? 1 : Math.min(1, Math.max(0, gammaQ(gl / 2, x / 2))));

// ---- Validación ----

/** Lanza un error si P no es cuadrada, tiene negativos o alguna fila no suma 1 (tolerancia 1e-9). */
export function validarEstocastica(P, nombre = 'P') {
  const n = P.length;
  P.forEach((fila, i) => {
    if (fila.length !== n) throw new Error(`${nombre}: la fila ${i} tiene ${fila.length} columnas y debe tener ${n}`);
    if (fila.some((p) => !(p >= 0))) throw new Error(`${nombre}: la fila ${i} tiene una probabilidad negativa o inválida`);
    const suma = fila.reduce((a, b) => a + b, 0);
    if (Math.abs(suma - 1) > TOLERANCIA_FILA) throw new Error(`${nombre}: la fila ${i} suma ${suma}, no 1`);
  });
}

// ---- La cadena ----

export class CadenaMarkov {
  /**
   * @param {{nombre:string, estados:string[], pi0:number[], P:number[][], absorbentes?:string[], pasoMs?:number,
   *          eventosFase1?:Object<string,string>, franjas?:{desde:number, P:number[][]}[]}} json
   *   Cadena tal como está en src/sed/modelos/markov/<nombre>.json. franjas: P por tramos de k (opcional).
   * @param {{siguiente:()=>number}|(() => number)} rng Generador con semilla (crearAleatorio de src/sed/aleatorio.js).
   * @param {{estadoInicial?:string}} [opciones] estadoInicial: empezar en un estado dado en lugar de muestrear pi^(0).
   */
  constructor(json, rng, opciones = {}) {
    this.json = json;
    this.nombre = json.nombre;
    this.estados = [...json.estados];
    this.n = this.estados.length;
    this.P = json.P.map((f) => [...f]);
    validarEstocastica(this.P, `${this.nombre}.P`);
    this.franjas = (json.franjas ?? []).map((f) => ({ desde: f.desde, P: f.P.map((r) => [...r]) }));
    this.franjas.forEach((f, i) => validarEstocastica(f.P, `${this.nombre}.franjas[${i}].P`));
    this.pi0 = [...json.pi0];
    if (this.pi0.length !== this.n || Math.abs(this.pi0.reduce((a, b) => a + b, 0) - 1) > TOLERANCIA_FILA) {
      throw new Error(`${this.nombre}: pi0 debe tener ${this.n} valores que sumen 1`);
    }
    this.absorbentes = [...(json.absorbentes ?? [])];
    this.pasoMs = json.pasoMs ?? 10000;
    this.eventosFase1 = { ...(json.eventosFase1 ?? {}) };
    this.rng = rng;
    this._k = 0;
    this.conteos = Array.from({ length: this.n }, () => new Array(this.n).fill(0)); // n_ij (solo pasos sorteados)
    this.visitas = new Array(this.n).fill(0); // veces en cada estado después de cada paso
    this.forzados = 0; // pasos impuestos por una decisión del jugador (no cuentan en n_ij)
    const inicial = opciones.estadoInicial ?? this._muestrear(this.pi0);
    this._i = this.indice(inicial);
    this._historial = [{ k: 0, estado: this.estado }];
  }

  // ---- Estado ----

  /** Índice de un estado por su nombre (o el mismo número). */
  indice(estado) {
    const i = typeof estado === 'number' ? estado : this.estados.indexOf(estado);
    if (i < 0 || i >= this.n) throw new Error(`${this.nombre}: estado desconocido ${estado}`);
    return i;
  }

  /** Estado actual (nombre, tal como en la ficha). */
  get estado() {
    return this.estados[this._i];
  }

  /** Número de pasos dados desde pi^(0). */
  get k() {
    return this._k;
  }

  /** Últimos estados visitados: [{k, estado, forzado?}] (se guardan los últimos 500). */
  get historial() {
    return this._historial;
  }

  /** P vigente en el paso k (la de la franja que empieza en el mayor `desde` ≤ k; sin franjas, P). */
  matrizVigente(k = this._k) {
    let P = this.P;
    for (const f of this.franjas) if (k >= f.desde) P = f.P;
    return P;
  }

  _u() {
    const u = typeof this.rng === 'function' ? this.rng() : this.rng.siguiente();
    if (!(u >= 0 && u < 1)) throw new Error(`${this.nombre}: el generador devolvió ${u}, fuera de [0, 1)`);
    return u;
  }

  /** Transformada inversa: el primer j con u < p_0 + … + p_j. */
  _muestrear(fila) {
    const u = this._u();
    let acumulada = 0;
    for (let j = 0; j < fila.length; j++) {
      acumulada += fila[j];
      if (u < acumulada && fila[j] > 0) return j;
    }
    // Por redondeo (u muy cerca de 1): el último estado con probabilidad positiva.
    for (let j = fila.length - 1; j >= 0; j--) if (fila[j] > 0) return j;
    return 0;
  }

  _registrar(desde, hacia, forzado) {
    this._k += 1;
    this._i = hacia;
    this.visitas[hacia] += 1;
    if (forzado) this.forzados += 1;
    else this.conteos[desde][hacia] += 1;
    this._historial.push(forzado ? { k: this._k, estado: this.estados[hacia], forzado: true } : { k: this._k, estado: this.estados[hacia] });
    if (this._historial.length > 500) this._historial.shift();
    return { k: this._k, desde: this.estados[desde], hacia: this.estados[hacia], eventoFase1: this.eventosFase1[this.estados[hacia]] ?? null, forzado: !!forzado };
  }

  /**
   * Da un paso: toma la fila del estado actual de la P vigente y un u ~ U(0, 1) del generador (transformada inversa).
   * @returns {{k:number, desde:string, hacia:string, eventoFase1:string|null, forzado:boolean}} eventoFase1: el evento no
   *   controlable de la Fase 1 que dispara el estado nuevo (por ejemplo «falla_husillo» al entrar en Ruptura), o null.
   */
  paso() {
    return this.aplicar(this.sortear());
  }

  /**
   * Sortea el siguiente estado SIN cambiar la cadena (el juego sortea al iniciar el fresado y aplica el paso al terminarlo).
   * @returns {{desde:number, hacia:number}} Índices.
   */
  sortear() {
    const desde = this._i;
    return { desde, hacia: this._muestrear(this.matrizVigente(this._k)[desde]) };
  }

  /** Aplica un paso ya sorteado con sortear() (o impuesto, con forzado = true). */
  aplicar({ hacia, forzado = false }) {
    return this._registrar(this._i, typeof hacia === 'number' ? hacia : this.indice(hacia), forzado);
  }

  /**
   * Paso impuesto por una decisión del jugador (cambio preventivo: la herramienta pasa a Nueva). No usa el generador ni entra en
   * los conteos n_ij, porque no es una transición de P.
   */
  forzar(estado) {
    return this._registrar(this._i, this.indice(estado), true);
  }

  /** Copia del estado interno (para «Reintentar desde el último marcado verde»). El generador se guarda aparte. */
  capturar() {
    return { i: this._i, k: this._k, conteos: this.conteos.map((f) => [...f]), visitas: [...this.visitas], forzados: this.forzados, historial: this._historial.map((h) => ({ ...h })) };
  }

  restaurar(c) {
    this._i = c.i;
    this._k = c.k;
    this.conteos = c.conteos.map((f) => [...f]);
    this.visitas = [...c.visitas];
    this.forzados = c.forzados;
    this._historial = c.historial.map((h) => ({ ...h }));
  }

  // ---- Análisis transitorio (Chapman-Kolmogorov) ----

  /** P^n (n entero ≥ 0). @returns {number[][]} */
  matrizPotencia(n, P = this.P) {
    return potencia(P, n);
  }

  /** pi^(n) = pi^(0) · P^n. pi0 puede ser un vector o el nombre de un estado (vector one-hot). Sin pi0, el del JSON. */
  distribucion(n, pi0 = this.pi0, P = this.P) {
    const v = typeof pi0 === 'string' || typeof pi0 === 'number' ? this.estados.map((_, j) => (j === this.indice(pi0) ? 1 : 0)) : pi0;
    return vectorPorMatriz(v, potencia(P, n));
  }

  /** Diferencia máxima entre P^(m+n) y P^m · P^n (Chapman-Kolmogorov). */
  chapmanKolmogorov(m, n) {
    const izq = potencia(this.P, m + n);
    const der = multiplicar(potencia(this.P, m), potencia(this.P, n));
    let max = 0;
    for (let i = 0; i < this.n; i++) for (let j = 0; j < this.n; j++) max = Math.max(max, Math.abs(izq[i][j] - der[i][j]));
    return { Pmn: izq, PmPn: der, maxDiferencia: max };
  }

  // ---- Largo plazo ----

  /** Estado estacionario: pi = pi · P con suma 1 (eliminación gaussiana). Devuelve null si no es único. */
  estacionaria(P = this.P) {
    const n = this.n;
    // (Pᵀ − I) piᵀ = 0, cambiando la última ecuación por la suma = 1.
    const A = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => P[j][i] - (i === j ? 1 : 0)));
    A[n - 1] = new Array(n).fill(1);
    const b = new Array(n).fill(0);
    b[n - 1] = 1;
    const pi = resolver(A, b);
    if (!pi) return null;
    return pi.map((x) => (Math.abs(x) < 1e-15 ? 0 : x));
  }

  /** Tiempo medio de retorno 1/pi_j (pasos). */
  retornoMedio() {
    const pi = this.estacionaria();
    return pi ? pi.map((x) => (x > 0 ? 1 / x : Infinity)) : null;
  }

  /** Clases comunicantes, tipo (recurrente, transitorio o absorbente) y periodo de cada estado. */
  clasificar(P = this.P) {
    const n = this.n;
    // Alcanzabilidad (cierre transitivo de Warshall).
    const R = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => i === j || P[i][j] > 0));
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) if (R[i][k]) for (let j = 0; j < n; j++) if (R[k][j]) R[i][j] = true;
    const claseDe = new Array(n).fill(-1);
    const clases = [];
    for (let i = 0; i < n; i++) {
      if (claseDe[i] >= 0) continue;
      const c = [];
      for (let j = 0; j < n; j++) if (R[i][j] && R[j][i]) { claseDe[j] = clases.length; c.push(j); }
      clases.push(c);
    }
    // Una clase es recurrente si es cerrada (en una cadena finita): ningún arco sale de ella.
    const cerrada = clases.map((c) => c.every((i) => P[i].every((p, j) => p === 0 || c.includes(j))));
    // Periodo de la clase: mcd de (nivel[u] + 1 − nivel[v]) sobre los arcos u → v de la clase (niveles por BFS).
    const periodoClase = clases.map((c) => {
      const nivel = new Map([[c[0], 0]]);
      const cola = [c[0]];
      while (cola.length) {
        const u = cola.shift();
        for (const v of c) if (P[u][v] > 0 && !nivel.has(v)) { nivel.set(v, nivel.get(u) + 1); cola.push(v); }
      }
      let g = 0;
      for (const u of c) for (const v of c) if (P[u][v] > 0) g = mcd(g, nivel.get(u) + 1 - nivel.get(v));
      return g; // 0 si la clase no tiene ningún ciclo (estado transitorio sin bucle)
    });
    const estados = this.estados.map((nombre, i) => {
      const c = claseDe[i];
      const tipo = P[i][i] === 1 ? 'absorbente' : cerrada[c] ? 'recurrente' : 'transitorio';
      return { estado: nombre, clase: c + 1, tipo, periodo: periodoClase[c] || null };
    });
    const irreducible = clases.length === 1;
    return {
      clases: clases.map((c) => c.map((i) => this.estados[i])),
      estados,
      irreducible,
      ergodica: irreducible && periodoClase[0] === 1,
      absorbente: estados.some((e) => e.tipo === 'absorbente'),
    };
  }

  /** P con los estados dados convertidos en absorbentes (fila = e_j). Sin argumento, los absorbentes del JSON. */
  versionAbsorbente(absorbentes = this.absorbentes) {
    const abs = absorbentes.map((e) => this.indice(e));
    return this.P.map((fila, i) => (abs.includes(i) ? fila.map((_, j) => (j === i ? 1 : 0)) : [...fila]));
  }

  /**
   * Análisis de absorción. Sin argumento usa los absorbentes del JSON; con ['Ruptura'] analiza la vida útil (Ruptura absorbente).
   * @returns {{transitorios:string[], absorbentes:string[], Q:number[][], R:number[][], N:number[][], t:number[], B:number[][]}|null}
   */
  absorcion(absorbentes = this.absorbentes) {
    if (!absorbentes.length) return null;
    const Pa = this.versionAbsorbente(absorbentes);
    const ia = absorbentes.map((e) => this.indice(e));
    const it = this.estados.map((_, i) => i).filter((i) => !ia.includes(i));
    const Q = it.map((i) => it.map((j) => Pa[i][j]));
    const R = it.map((i) => ia.map((j) => Pa[i][j]));
    const IQ = Q.map((fila, i) => fila.map((q, j) => (i === j ? 1 : 0) - q));
    const N = inversa(IQ);
    if (!N) return null;
    const t = N.map((fila) => fila.reduce((a, b) => a + b, 0));
    const B = multiplicar(N, R);
    return { transitorios: it.map((i) => this.estados[i]), absorbentes: ia.map((i) => this.estados[i]), Q, R, N, t, B };
  }

  /**
   * Probabilidad de haber llegado al estado `destino` dentro de los próximos n pasos, desde `desde` (o el estado actual):
   * [e_desde · P_abs^n]_destino con `destino` absorbente. Es el «riesgo» del panel (1, 3 y 5 pasos).
   */
  probLlegarEn(n, destino, desde = this.estado) {
    const Pa = this.versionAbsorbente([destino]);
    return this.distribucion(n, desde, Pa)[this.indice(destino)];
  }

  // ---- Datos de la partida ----

  /** P estimada con las transiciones observadas: p_ij = n_ij / n_i (fila null si n_i = 0). */
  matrizEstimada() {
    return this.conteos.map((fila) => {
      const ni = fila.reduce((a, b) => a + b, 0);
      return ni ? fila.map((x) => x / ni) : null;
    });
  }

  /** Transiciones observadas (pasos sorteados). */
  get transiciones() {
    return this.conteos.reduce((s, f) => s + f.reduce((a, b) => a + b, 0), 0);
  }

  /** Frecuencia de cada estado tras los pasos dados (visitas / pasos). */
  frecuencias() {
    const total = this.visitas.reduce((a, b) => a + b, 0);
    return this.visitas.map((v) => (total ? v / total : 0));
  }

  /**
   * Prueba chi-cuadrado de las transiciones observadas frente a P (alfa = 0,05): suma sobre las celdas con p_ij > 0 de las filas
   * con datos de (n_ij − n_i·p_ij)² / (n_i·p_ij). Grados de libertad: por fila, (celdas con p_ij > 0) − 1. Una transición con
   * p_ij = 0 observada rechaza P de inmediato.
   */
  chiCuadrado(alfa = 0.05) {
    let estadistico = 0, gl = 0, imposibles = 0;
    this.conteos.forEach((fila, i) => {
      const ni = fila.reduce((a, b) => a + b, 0);
      if (!ni) return;
      const positivas = this.P[i].filter((p) => p > 0).length;
      gl += positivas - 1;
      fila.forEach((nij, j) => {
        const p = this.P[i][j];
        if (p > 0) estadistico += (nij - ni * p) ** 2 / (ni * p);
        else if (nij > 0) imposibles += nij;
      });
    });
    const valorP = imposibles ? 0 : valorPChi2(estadistico, gl);
    const rechaza = imposibles > 0 || valorP < alfa;
    return { estadistico, gl, valorP, rechaza, alfa, imposibles, transiciones: this.transiciones };
  }
}

/** Frase corta con la conclusión de la prueba chi-cuadrado (para el panel y el informe). */
export function conclusionChi2(r) {
  if (!r.transiciones) return 'Todavía no hay transiciones observadas.';
  if (r.imposibles) return `Se observaron ${r.imposibles} transiciones que P no permite: se rechaza P.`;
  const p = r.valorP.toFixed(3).replace('.', ',');
  return r.rechaza
    ? `Con α = 0,05 se rechaza P (valor p = ${p}): las transiciones no siguen la matriz.`
    : `Con α = 0,05 no se rechaza P (valor p = ${p}): las transiciones observadas son compatibles con la matriz.`;
}
