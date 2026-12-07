// Diagrama ordenado de un autómata para el panel de la máquina (docs/GDD.md, sección 19.18). Sin Phaser ni DOM: se prueba con Node.
//  - Capas de izquierda a derecha con la misma lógica del .jff: cada x distinta de las posiciones del .jff es una capa (columna) y
//    cada y distinta es una fila (mismo orden que en el .jff; parejas en el panel lateral, proporcionales en el de abajo).
//  - Nodos grandes redondeados con el nombre DENTRO (Mandril_Cerrado → «Mandril / Cerrado»).
//  - Flechas curvas: las transiciones en sentidos opuestos entre los mismos estados se curvan cada una hacia su lado; las del mismo
//    sentido se juntan en una sola flecha con varias etiquetas (e · cerrar_mandril y d · descargar); si una recta pasaría por
//    otro nodo, se curva hacia el lado libre. Las autotransiciones son un bucle hacia el lado con más espacio.
//  - Cada etiqueta se busca a lo largo de su flecha hasta que no toca ningún nodo ni otra etiqueta y queda dentro del área.
// `revisarDiagrama` devuelve los choques que queden (la prueba exige cero).

const RADIO_NODO = 12; // px de las esquinas redondeadas
const ALTO_LINEA = 13;
const SEP = 3; // px mínimos entre dos etiquetas
const SEP_NODO = 4; // px mínimos entre una etiqueta y la caja de un nodo (su contorno negro ocupa 3)

/** Medida aproximada de un texto en Arial (negrita ≈ 0,6 del tamaño por letra). En el navegador se usa la medida real. */
export function medidaAproximada(texto, tamano = 10, negrita = true) {
  const lineas = String(texto).split('\n');
  const ancho = Math.max(...lineas.map((l) => l.length)) * tamano * (negrita ? 0.6 : 0.55);
  return { w: ancho, h: lineas.length * Math.round(tamano * 1.25) };
}

/** Nombre del estado en el nodo: cada «_» es un salto de línea. */
export const nombreNodo = (estado) => estado.split('_').join('\n');

/** Etiqueta de un evento: «código · nombre». */
const rotuloEvento = (ev) => `${ev.codigo} · ${ev.id}`;

const cruza = (a, b, sep = 0) => a.x < b.x + b.w + sep && b.x < a.x + a.w + sep && a.y < b.y + b.h + sep && b.y < a.y + a.h + sep;
const dentroDe = (c, area) => c.x >= area.x && c.y >= area.y && c.x + c.w <= area.x + area.ancho && c.y + c.h <= area.y + area.alto;

/** Punto del borde del rectángulo `r` (centro cx, cy) en la dirección del punto p. */
function borde(r, p) {
  const dx = p.x - r.cx;
  const dy = p.y - r.cy;
  if (!dx && !dy) return { x: r.cx, y: r.cy };
  const k = Math.min(Math.abs(r.w / 2 / (dx || 1e-9)), Math.abs(r.h / 2 / (dy || 1e-9)));
  return { x: r.cx + dx * k, y: r.cy + dy * k };
}

/** Distancia de un punto a un rectángulo {x, y, w, h} (0 si está dentro). */
function distanciaCaja(p, c) {
  const dx = Math.max(c.x - p.x, 0, p.x - (c.x + c.w));
  const dy = Math.max(c.y - p.y, 0, p.y - (c.y + c.h));
  return Math.hypot(dx, dy);
}

/** Puntos de una Bézier cuadrática. */
function bezier(a, c, b, n = 24) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    pts.push({ x: (1 - s) ** 2 * a.x + 2 * (1 - s) * s * c.x + s ** 2 * b.x, y: (1 - s) ** 2 * a.y + 2 * (1 - s) * s * c.y + s ** 2 * b.y });
  }
  return pts;
}

/** Triángulo de la punta de flecha en `fin`, apuntando desde `desde`. */
export function puntaFlecha(desde, fin, largo = 9, abre = 0.45) {
  const a = Math.atan2(fin.y - desde.y, fin.x - desde.x);
  const p = (ang) => ({ x: fin.x + Math.cos(ang) * largo, y: fin.y + Math.sin(ang) * largo });
  return [fin, p(a + Math.PI - abre), p(a + Math.PI + abre)];
}

/**
 * Calcula el diagrama.
 * @param {object} modelo autómata (estados, inicial, marcados, posiciones del .jff, eventos, transiciones)
 * @param {{x:number,y:number,ancho:number,alto:number}} area donde se dibuja
 * @param {object} [medir] { nodo(texto) → {w,h}, etiqueta(texto) → {w,h} } (medidas reales en el navegador)
 */
export function disponerDiagrama(modelo, area, medir = {}) {
  const mNodo = medir.nodo ?? ((t) => medidaAproximada(t, 11));
  const mEtiqueta = medir.etiqueta ?? ((t) => { const m = medidaAproximada(t, 9); return { w: m.w + 8, h: m.h + 4 }; });
  const eventos = new Map(modelo.eventos.map((e) => [e.id, e]));

  // ---- Nodos: capas por la x del .jff, altura por la y del .jff ----
  const xs = [...new Set(modelo.estados.map((e) => modelo.posiciones[e][0]))].sort((a, b) => a - b);
  // Filas: cada y distinta del .jff es una fila, en el mismo orden y repartidas parejo (así las diagonales tienen sitio).
  const filas = [...new Set(modelo.estados.map((e) => modelo.posiciones[e][1]))].sort((a, b) => a - b);
  const ancha = area.ancho >= 2.5 * area.alto;
  const tam = Object.fromEntries(modelo.estados.map((e) => {
    const m = mNodo(nombreNodo(e));
    return [e, { w: Math.max(58, Math.ceil(m.w) + 14), h: Math.max(28, Math.ceil(m.h) + 12) }];
  }));
  const anchoCapa = xs.map((x) => Math.max(...modelo.estados.filter((e) => modelo.posiciones[e][0] === x).map((e) => tam[e].w)));
  const altoMax = Math.max(...modelo.estados.map((e) => tam[e].h));
  const izq = area.x + 26 + anchoCapa[0] / 2; // sitio para la flecha de entrada del estado inicial
  const der = area.x + area.ancho - 16 - anchoCapa[anchoCapa.length - 1] / 2; // un poco de sitio para las etiquetas de la derecha
  const arriba = area.y + 8 + altoMax / 2;
  const abajo = area.y + area.alto - 8 - altoMax / 2;
  const nodos = {};
  for (const e of modelo.estados) {
    const [x, y] = modelo.posiciones[e];
    const capa = xs.indexOf(x);
    const cx = xs.length > 1 ? izq + ((der - izq) * capa) / (xs.length - 1) : (izq + der) / 2;
    // Área alta (panel lateral): filas parejas. Área baja y ancha (panel de abajo del celular): la altura proporcional del .jff,
    // que deja más sitio entre las filas que más lo necesitan.
    const k = filas.length < 2 ? 0.5 : ancha ? (y - filas[0]) / (filas[filas.length - 1] - filas[0]) : filas.indexOf(y) / (filas.length - 1);
    const cy = arriba + (abajo - arriba) * k;
    const { w, h } = tam[e];
    nodos[e] = { estado: e, texto: nombreNodo(e), cx, cy, w, h, x: cx - w / 2, y: cy - h / 2, capa, inicial: e === modelo.inicial, marcado: modelo.marcados.includes(e) };
  }
  const cajasNodo = Object.values(nodos);

  // ---- Aristas: las del mismo par y sentido (y misma controlabilidad) se juntan ----
  const grupos = new Map();
  for (const [de, ev, a] of modelo.transiciones) {
    const info = eventos.get(ev);
    const k = `${de}|${a}|${info.controlable}`;
    if (!grupos.has(k)) grupos.set(k, { de, a, controlable: info.controlable, eventos: [] });
    grupos.get(k).eventos.push(info);
  }
  const aristas = [];
  for (const g of grupos.values()) {
    const p = nodos[g.de];
    const q = nodos[g.a];
    const arista = { de: g.de, a: g.a, eventos: g.eventos.map((e) => e.id), controlable: g.controlable, texto: g.eventos.map(rotuloEvento).join('\n') };
    if (g.de === g.a) {
      // Bucle hacia el lado con más espacio (lejos de los otros nodos y del borde del área).
      const lados = [['izquierda', -1, 0], ['abajo', 0, 1], ['arriba', 0, -1], ['derecha', 1, 0]];
      let mejor = null;
      for (const [nombre, dx, dy] of lados) {
        const punto = { x: p.cx + dx * (p.w / 2 + 26), y: p.cy + dy * (p.h / 2 + 26) };
        const libre = Math.min(
          ...cajasNodo.filter((n) => n !== p).map((n) => distanciaCaja(punto, n)),
          punto.x - area.x, area.x + area.ancho - punto.x, punto.y - area.y, area.y + area.alto - punto.y,
        );
        if (!mejor || libre > mejor.libre + 0.5) mejor = { nombre, dx, dy, libre };
      }
      const r = 11;
      const ancla = { x: p.cx + mejor.dx * (p.w / 2), y: p.cy + mejor.dy * (p.h / 2) };
      const centro = { x: ancla.x + mejor.dx * (r + 2), y: ancla.y + mejor.dy * (r + 2) };
      const base = Math.atan2(-mejor.dy, -mejor.dx);
      const puntos = [];
      for (let i = 0; i <= 24; i++) {
        const ang = base + 0.75 + ((2 * Math.PI - 1.5) * i) / 24;
        puntos.push({ x: centro.x + Math.cos(ang) * r, y: centro.y + Math.sin(ang) * r });
      }
      aristas.push({ ...arista, bucle: mejor.nombre, puntos, flecha: puntaFlecha(puntos[21], puntos[24], 8), preferido: { x: centro.x + mejor.dx * (r + 4), y: centro.y + mejor.dy * (r + 4) }, lado: { x: mejor.dx, y: mejor.dy } });
      continue;
    }
    const dx = q.cx - p.cx;
    const dy = q.cy - p.cy;
    const largo = Math.hypot(dx, dy) || 1;
    let normal = { x: -dy / largo, y: dx / largo };
    const medio = { x: (p.cx + q.cx) / 2, y: (p.cy + q.cy) / 2 };
    let desp = 0;
    const opuesta = grupos.has(`${g.a}|${g.de}|true`) || grupos.has(`${g.a}|${g.de}|false`);
    if (opuesta) {
      // Cada sentido hacia su lado. La flecha con la etiqueta más larga va del lado que mira al centro del área (más sitio).
      desp = Math.min(22, largo * 0.16);
      const otra = grupos.get(`${g.a}|${g.de}|true`) ?? grupos.get(`${g.a}|${g.de}|false`);
      const largoTexto = (gr) => Math.max(...gr.eventos.map((e) => rotuloEvento(e).length)) + gr.eventos.length * 0.5;
      const centro = { x: area.x + area.ancho / 2, y: area.y + area.alto / 2 };
      const haciaCentro = (normal.x * (centro.x - medio.x) + normal.y * (centro.y - medio.y)) > 0;
      const mia = largoTexto(g) > largoTexto(otra) || (largoTexto(g) === largoTexto(otra) && g.de < g.a);
      if (mia !== haciaCentro) desp = -desp;
    } else {
      // ¿La recta pasa cerca de otro nodo? Entonces se curva hacia el lado más libre.
      const otros = cajasNodo.filter((n) => n !== p && n !== q);
      const cercania = (d) => {
        const pts = bezier(p, { x: medio.x + normal.x * d * 2, y: medio.y + normal.y * d * 2 }, q, 16);
        return Math.min(Infinity, ...pts.flatMap((pt) => otros.map((n) => distanciaCaja(pt, n))));
      };
      if (cercania(0) < 14) {
        let mejor = { d: 0, c: cercania(0) };
        for (const d of [-20, 20, -32, 32, -46, 46]) {
          const c = cercania(d);
          if (c > mejor.c + 0.5) mejor = { d, c };
        }
        desp = mejor.d;
      }
    }
    const control = { x: medio.x + normal.x * desp * 2, y: medio.y + normal.y * desp * 2 };
    const inicio = borde(p, control);
    const fin = borde(q, control);
    const puntos = bezier(inicio, control, fin);
    if (desp < 0) normal = { x: -normal.x, y: -normal.y };
    aristas.push({ ...arista, puntos, flecha: puntaFlecha(puntos[20], fin, 9), preferido: puntos[12], lado: desp ? normal : null, desp });
  }

  // ---- Flecha de entrada del estado inicial ----
  const ini = nodos[modelo.inicial];
  const entrada = { desde: { x: ini.x - 22, y: ini.cy }, hasta: { x: ini.x - 1, y: ini.cy } };

  // ---- Etiquetas: la primera posición libre a lo largo de la flecha ----
  const colocadas = [];
  const fijas = cajasNodo.map((n) => ({ x: n.x, y: n.y, w: n.w, h: n.h }));
  fijas.push({ x: entrada.desde.x, y: entrada.desde.y - 5, w: entrada.hasta.x - entrada.desde.x, h: 10 });
  // Primero las de las aristas más largas (tienen más sitio) y los bucles al final.
  const orden = [...aristas].sort((a, b) => (a.bucle ? 1 : 0) - (b.bucle ? 1 : 0) || b.puntos.length - a.puntos.length);
  for (const ar of orden) {
    const m = mEtiqueta(ar.texto);
    const w = Math.ceil(m.w);
    const h = Math.ceil(m.h);
    const candidatos = [];
    if (ar.bucle) {
      for (const d of [0, 6, 12, 20, 30]) {
        const c = { x: ar.preferido.x + ar.lado.x * (d + w / 2), y: ar.preferido.y + ar.lado.y * (d + h / 2) };
        candidatos.push(c, { x: c.x, y: c.y - 14 }, { x: c.x, y: c.y + 14 }, { x: c.x + 16, y: c.y }, { x: c.x - 16, y: c.y });
      }
    } else {
      // Sobre su propia flecha (el fondo oscuro tapa la línea, como en el mockup) y, si no cabe, justo a un lado.
      const n = ar.puntos.length - 1;
      const posiciones = [0.5, 0.42, 0.58, 0.34, 0.66, 0.27, 0.73];
      const normalEn = (i) => {
        const sig = ar.puntos[Math.min(n, i + 1)];
        const ant = ar.puntos[Math.max(0, i - 1)];
        const tl = Math.hypot(sig.x - ant.x, sig.y - ant.y) || 1;
        let nv = { x: -(sig.y - ant.y) / tl, y: (sig.x - ant.x) / tl };
        if (ar.lado && nv.x * ar.lado.x + nv.y * ar.lado.y < 0) nv = { x: -nv.x, y: -nv.y };
        return nv;
      };
      for (const s of posiciones) candidatos.push(ar.puntos[Math.round(s * n)]);
      for (const signo of [1, -1]) {
        for (const s of posiciones) {
          const i = Math.round(s * n);
          const pt = ar.puntos[i];
          const nv = normalEn(i);
          const k = signo * ((Math.abs(nv.x) * w + Math.abs(nv.y) * h) / 2 + 3);
          candidatos.push({ x: pt.x + nv.x * k, y: pt.y + nv.y * k });
        }
      }
    }
    // Último recurso: una rejilla alrededor del punto preferido, de lo más cerca a lo más lejos (la etiqueta queda junto a su flecha).
    const centro = ar.bucle ? ar.preferido : ar.puntos[Math.round(ar.puntos.length / 2)];
    const rejilla = [];
    for (let dx = -72; dx <= 72; dx += 6) for (let dy = -48; dy <= 48; dy += 4) rejilla.push({ x: centro.x + dx, y: centro.y + dy, d: Math.hypot(dx / 1.5, dy) });
    rejilla.sort((p1, p2) => p1.d - p2.d);
    candidatos.push(...rejilla);
    let elegido = null;
    let menosMalo = null;
    let libreQueTapa = null;
    for (const c of candidatos) {
      const caja = { x: Math.round(c.x - w / 2), y: Math.round(c.y - h / 2), w, h };
      const choques = fijas.filter((f) => cruza(caja, f, SEP_NODO)).length + colocadas.filter((f) => cruza(caja, f, SEP)).length + (dentroDe(caja, area) ? 0 : 1);
      // Mejor si no tapa otras flechas (las etiquetas llevan fondo oscuro: tapar un trozo de otra flecha se permite, pero se evita).
      const tapa = aristas.filter((o) => o !== ar).reduce((s, o) => s + o.puntos.filter((pt) => pt.x > caja.x && pt.x < caja.x + w && pt.y > caja.y && pt.y < caja.y + h).length, 0);
      if (choques === 0 && tapa === 0) { elegido = caja; break; }
      if (choques === 0 && (!libreQueTapa || tapa < libreQueTapa.tapa)) libreQueTapa = { caja, tapa };
      const puntaje = choques * 100 + tapa;
      if (!menosMalo || puntaje < menosMalo.puntaje) menosMalo = { caja, puntaje };
    }
    // Sin un sitio perfecto: uno libre aunque tape un trozo de otra flecha (la etiqueta lleva fondo) y, si no hay, el menos malo.
    ar.etiqueta = elegido ?? libreQueTapa?.caja ?? menosMalo.caja;
    colocadas.push(ar.etiqueta);
  }
  return { area, nodos, aristas, entrada, inicial: modelo.inicial };
}

/** Choques que quedaron: etiqueta con nodo, etiqueta con etiqueta, nodo con nodo, o algo fuera del área. */
export function revisarDiagrama(d) {
  const problemas = [];
  const nodos = Object.values(d.nodos);
  const etiquetas = d.aristas.map((a) => ({ ...a.etiqueta, nombre: a.texto.replace(/\n/g, ' / ') }));
  for (const e of etiquetas) {
    if (!dentroDe(e, d.area)) problemas.push(`etiqueta fuera del área: ${e.nombre}`);
    for (const n of nodos) if (cruza(e, n, SEP_NODO)) problemas.push(`etiqueta «${e.nombre}» toca el nodo ${n.estado}`);
  }
  for (let i = 0; i < etiquetas.length; i++) {
    for (let j = i + 1; j < etiquetas.length; j++) if (cruza(etiquetas[i], etiquetas[j], 1)) problemas.push(`etiquetas «${etiquetas[i].nombre}» y «${etiquetas[j].nombre}» se tocan`);
  }
  for (let i = 0; i < nodos.length; i++) {
    if (!dentroDe(nodos[i], d.area)) problemas.push(`nodo fuera del área: ${nodos[i].estado}`);
    for (let j = i + 1; j < nodos.length; j++) if (cruza(nodos[i], nodos[j], 4)) problemas.push(`nodos ${nodos[i].estado} y ${nodos[j].estado} se tocan`);
  }
  return problemas;
}

export { RADIO_NODO, ALTO_LINEA };
