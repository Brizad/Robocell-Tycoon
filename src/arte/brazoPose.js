// Cinemática del brazo robot (docs/arte.md, sección 17; docs/GDD.md, sección 19.18). Sin Phaser ni DOM: se prueba con Node.
// El brazo es un modelo 3D muy simple proyectado a la vista isométrica 2:1:
//  - la base gira (ψ, en grados, ángulo en el plano del suelo: 0 = hacia +x de la rejilla, 90 = hacia +y);
//  - el hombro, el codo y la muñeca están en el plano vertical que apunta a ψ (codo siempre hacia arriba);
//  - el antebrazo es telescópico: se estira (ext) cuando el destino queda lejos;
//  - la pinza (2 dedos) sigue la dirección ψ con una inclinación (cabeceo, en grados; positivo = hacia abajo).
// Medidas en «px de mundo»: el alto z en píxeles de pantalla y lo horizontal con CELDA px por celda de la rejilla.

export const BRAZO = {
  hombro: 15, // px sobre el suelo: arriba de la base
  L1: 46, // brazo (hombro → codo)
  L2: 40, // antebrazo recogido (codo → muñeca)
  extMax: 28, // lo más que se estira el antebrazo
  dedo: 13, // largo de cada dedo de la pinza
  celda: 45, // px de mundo por celda (así el brazo mide lo mismo de lado que de frente)
  holgura: 0.94, // el brazo se estira antes de quedar recto del todo (siempre se ve el codo)
};

const RAD = Math.PI / 180;

/** Vector de pantalla de un desplazamiento de mundo: h px horizontales hacia ψ y z px hacia arriba. */
export function proyectar(h, psi, z = 0) {
  const c = Math.cos(psi * RAD);
  const s = Math.sin(psi * RAD);
  const k = h / BRAZO.celda; // en celdas
  return { x: 32 * k * (c - s), y: 16 * k * (c + s) - z };
}

/** Ángulo de b respecto de a por el camino más corto (grados, en (−180, 180]). */
export function diferenciaAngulo(a, b) {
  let d = (((b - a) % 360) + 540) % 360 - 180;
  if (d === -180) d = 180;
  return d;
}

/** Mezcla de dos poses (k de 0 a 1). El giro va por el camino más corto. */
export function mezclarPose(a, b, k) {
  const m = (x, y) => x + (y - x) * k;
  return {
    psi: a.psi + diferenciaAngulo(a.psi, b.psi) * k,
    R: m(a.R, b.R),
    Z: m(a.Z, b.Z),
    cabeceo: m(a.cabeceo ?? 0, b.cabeceo ?? 0),
  };
}

/**
 * Codo por cinemática inversa de 2 segmentos (codo arriba) para una muñeca a R px horizontales y Z px sobre el hombro.
 * Si la muñeca queda lejos, el antebrazo se estira; si aun así no llega, se queda en lo más lejos posible.
 * @returns {{codo:{r:number,z:number}, muneca:{r:number,z:number}, ext:number}} en el plano del brazo
 */
export function resolverPlano(R, Z) {
  const { L1, L2, extMax, holgura } = BRAZO;
  let d = Math.hypot(R, Z);
  const ext = Math.max(0, Math.min(extMax, d - (L1 + L2) * holgura));
  const L2e = L2 + ext;
  let r = R;
  let z = Z;
  const max = (L1 + L2e) * 0.999;
  const min = Math.abs(L1 - L2e) + 2;
  if (d > max || d < min) {
    const f = (d > max ? max : min) / (d || 1);
    r = d ? R * f : min;
    z = d ? Z * f : 0;
    d = Math.hypot(r, z);
  }
  const a = Math.atan2(z, r);
  const b = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2e * L2e) / (2 * L1 * d))));
  return { codo: { r: L1 * Math.cos(a + b), z: L1 * Math.sin(a + b) }, muneca: { r, z }, ext };
}

/**
 * Geometría en pantalla para una pose, con la base del brazo (centro de la celda, en el suelo) en `base`.
 * `empuje` alarga el alcance a lo largo de la pinza (meter el bloque o sacar la pieza por la puerta de la fresadora).
 */
export function geometriaBrazo(pose, base, empuje = 0) {
  const cab = (pose.cabeceo ?? 0) * RAD;
  const R = pose.R + empuje * Math.cos(cab);
  const Z = pose.Z - empuje * Math.sin(cab);
  const { codo, muneca, ext } = resolverPlano(R, Z);
  const enPantalla = (r, z) => {
    const v = proyectar(r, pose.psi, z + BRAZO.hombro);
    return { x: base.x + v.x, y: base.y + v.y };
  };
  const hombro = enPantalla(0, 0);
  const c = enPantalla(codo.r, codo.z);
  const w = enPantalla(muneca.r, muneca.z);
  // Punto donde termina la manga naranja del antebrazo y empieza la parte que se estira (gris).
  const L2e = BRAZO.L2 + ext;
  const f = BRAZO.L2 / L2e;
  const manga = { x: c.x + (w.x - c.x) * f, y: c.y + (w.y - c.y) * f };
  // Dirección de la pinza en pantalla (unitaria) y largo proyectado de los dedos (nunca menos de 6 px: siempre se ve).
  const g = proyectar(Math.cos(cab), pose.psi, -Math.sin(cab));
  const largo = Math.hypot(g.x, g.y) || 1;
  const dir = { x: g.x / largo, y: g.y / largo };
  // Los dedos se abren hacia los lados de la pinza en pantalla (hacia arriba y abajo si la pinza apunta a un lado).
  let n = { x: -dir.y, y: dir.x };
  if (n.y > 0.05 || (Math.abs(n.y) <= 0.05 && n.x < 0)) n = { x: -n.x, y: -n.y };
  return {
    hombro, codo: c, muneca: w, manga, ext, dir, normal: n,
    largoDedo: Math.max(6, BRAZO.dedo * largo),
    // Algo más lejos del espectador → se dibuja antes. Con ψ entre −135° y 45° el brazo mira hacia el fondo.
    psi: pose.psi,
  };
}

/**
 * Pose (ψ y cabeceo fijos) cuya muñeca cae en el punto de pantalla `w`, con el hombro sobre `base`.
 * Si el brazo apunta casi de frente o de espaldas (sin componente horizontal en pantalla), se fija la altura Z.
 */
export function poseHacia(w, base, psi, { cabeceo = 0, Z = 30 } = {}) {
  const v = proyectar(1, psi, 0);
  const sx = w.x - base.x;
  const sy = w.y - (base.y - BRAZO.hombro);
  if (Math.abs(v.x) > 0.3) {
    const R = sx / v.x;
    return { psi, R, Z: -(sy - v.y * R), cabeceo };
  }
  return { psi, R: (sy + Z) / v.y, Z, cabeceo };
}

/** Punta de la pinza (donde va lo que lleva): la muñeca más los dedos. */
export function puntaPinza(geo, fraccion = 0.75) {
  return { x: geo.muneca.x + geo.dir.x * geo.largoDedo * fraccion, y: geo.muneca.y + geo.dir.y * geo.largoDedo * fraccion };
}

/**
 * Coreografía de cargar y descargar (s de simulación desde el evento): cuánto empuja la pinza por la puerta (0 a 1) y qué lleva.
 *  - cargar: el bloque vuela de la Entrada a la pinza (0–0,35 s), la pinza lo mete por la puerta (0,35–0,7 s) y vuelve (0,7–1 s).
 *  - descargar: la pinza entra (0–0,3 s), toma la pieza y se cierra (0,3–0,55 s) y la saca (0,55–0,85 s).
 */
export const COREOGRAFIA = {
  cargar: { fin: 1.0, vuelo: 0.35, entra: [0.35, 0.7], sale: [0.7, 1.0], suelta: 0.66 },
  descargar: { fin: 0.85, entra: [0, 0.3], toma: 0.3, cierra: [0.3, 0.55], sale: [0.55, 0.85] },
};

const tramo = (t, [a, b]) => Math.max(0, Math.min(1, (t - a) / (b - a)));

/** Empuje de la pinza (0 a 1) a los `s` segundos de una acción. */
export function empujeEn(tipo, s) {
  const c = COREOGRAFIA[tipo];
  if (!c || s < 0 || s >= c.fin) return 0;
  return tramo(s, c.entra) - tramo(s, c.sale);
}
