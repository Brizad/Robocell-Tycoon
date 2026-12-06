// Panel de Markov (Fase 2, guía del Laboratorio 2, secciones 5.7.3 y 5.7.4; diseño en docs/arte.md 13.4 y GDD 19.7).
// Escena superpuesta de 640 x 400 px que se abre y se cierra con M (o el botón «Markov», o clic derecho sobre una CNC) y NO pausa
// la simulación. Solo LEE la cadena (src/sed/markov.js): todas las cuentas salen del núcleo, aquí solo se dibujan.

import { COLORES, TEXTO_HEX, UMBRAL_AVISO, PASOS_AVISO } from '../config.js';
import { camaraLogica } from './camara.js';
import { colorHerramienta, mezclar } from '../arte/herramienta.js';
import { resaltable } from './resaltar.js';
import { conclusionChi2 } from '../sed/markov.js';

export const PANEL_MARKOV = { x: 160, y: 70, ancho: 640, alto: 400 };
const PESTANAS = ['Matriz', 'Transitorio', 'Chapman-Kolmogorov', 'Largo plazo', 'Datos de la partida'];
const ESTILO = (extra = {}) => ({ fontFamily: 'Arial', fontSize: '12px', color: TEXTO_HEX.texto, ...extra });
const GRIS = '#8794a3';
const ESCALA = [0x1f2733, 0x7fb2ff]; // mapa de calor de una sola tinta (docs/arte.md 13.4)
const CORTO = { Nueva: 'Nueva', Desgaste_Medio: 'Desgaste', Alerta_Vibracion: 'Alerta', Ruptura: 'Ruptura' };

/** Número con coma decimal (como en la ficha y el informe). */
export const num = (x, d = 4) => (Number.isFinite(x) ? x.toFixed(d).replace('.', ',').replace(/^-(0,0+)$/, '$1') : '∞');
const vec = (v, d = 4) => `(${v.map((x) => num(x, d)).join('; ')})`;

/** Rayas a 45° dentro de un rectángulo (textura de la barra observada, docs/arte.md 13.4). */
function rayar(g, rx, ry, rw, rh, paso = 5) {
  g.lineStyle(1, COLORES.panel, 0.7);
  for (let k = -rh; k < rw; k += paso) {
    const s0 = Math.max(0, -k), s1 = Math.min(rh, rw - k);
    if (s1 > s0) g.lineBetween(rx + k + s0, ry + rh - s0, rx + k + s1, ry + rh - s1);
  }
}

// Lo que el panel recuerda entre aperturas (pestaña, CNC y deslizadores).
const memoria = { pestana: 0, cnc: 'CNC1', n: 3, desde: 'actual', m: 2, nCK: 3, conjunta: true };

export class PanelMarkov extends Phaser.Scene {
  constructor() {
    super('PanelMarkov');
    this.abierto = false;
  }

  /** @param {{cnc?:string}} [datos] cnc: entidad elegida (clic derecho sobre esa CNC). */
  create(datos = {}) {
    camaraLogica(this);
    this.planta = this.scene.get('Planta');
    this.celda = this.planta.celda;
    this.herramientas = this.celda.herramientas;
    if (datos.cnc) memoria.cnc = datos.cnc;
    this.abierto = true;
    const { x, y, ancho, alto } = PANEL_MARKOV;

    // El fondo atrapa los clics dentro del panel; fuera de él la planta sigue respondiendo.
    this.add.rectangle(x, y, ancho, alto, COLORES.panel, 1).setOrigin(0).setInteractive();
    const marco = this.add.graphics();
    marco.lineStyle(2, COLORES.mantenimiento, 1);
    marco.strokeRect(x, y, ancho, alto);
    this.add.text(x + 14, y + 8, 'Cadena de Markov · Herramienta CNC', ESTILO({ fontSize: '16px', fontStyle: 'bold' }));
    this.txtSub = this.add.text(x + 14, y + 28, '', ESTILO({ fontSize: '10px', color: GRIS }));

    // Selector de entidad: una cadena por CNC (botones de 44 px de alto).
    this.selector = {};
    ['CNC1', 'CNC2'].forEach((cnc, i) => {
      const bx = x + 392 + i * 98;
      const r = this.add.rectangle(bx, y + 2, 94, 40, COLORES.banda).setOrigin(0).setInteractive({ useHandCursor: true });
      resaltable(r, [2, COLORES.texto, 0.4]);
      const t = this.add.text(bx + 47, y + 22, `CNC ${i + 1}`, ESTILO({ fontStyle: 'bold' })).setOrigin(0.5);
      r.on('pointerup', () => this.elegirCNC(cnc));
      this.selector[cnc] = { r, t };
    });

    // Botón X de 44 px (mínimo táctil).
    const cerrar = this.add.rectangle(x + ancho - 46, y + 2, 44, 44, COLORES.banda, 0).setOrigin(0).setInteractive({ useHandCursor: true });
    const tx = this.add.text(x + ancho - 24, y + 24, 'X', ESTILO({ fontSize: '18px', fontStyle: 'bold' })).setOrigin(0.5);
    cerrar.on('pointerover', () => tx.setColor(TEXTO_HEX.espera));
    cerrar.on('pointerout', () => tx.setColor(TEXTO_HEX.texto));
    cerrar.on('pointerup', () => this.cerrar());

    // Pestañas: la activa en azul mantenimiento, las demás en banda.
    this.pestanas = [];
    let px = x + 10;
    PESTANAS.forEach((nombre, i) => {
      const t = this.add.text(px + 9, y + 54, nombre, ESTILO({ fontSize: '11px', fontStyle: 'bold' })).setDepth(1);
      const w = t.width + 18;
      const r = this.add.rectangle(px, y + 46, w, 28, COLORES.banda).setOrigin(0).setInteractive({ useHandCursor: true });
      resaltable(r, [1, COLORES.texto, 0.3]);
      r.on('pointerup', () => this.elegirPestana(i));
      this.pestanas.push({ r, t });
      px += w + 4;
    });

    this.contenido = this.add.container(0, 0);
    this.dinamico = this.add.graphics(); // lo que se mueve en cada cuadro (resaltado del estado actual)
    this.add.text(x + ancho / 2, y + alto - 14, 'M o Esc: cerrar · clic derecho en una CNC: su cadena · la simulación sigue corriendo', ESTILO({ fontSize: '10px', color: GRIS })).setOrigin(0.5);
    this._firma = '';
    this.events.once('shutdown', () => (this.abierto = false));
  }

  get cadena() {
    return this.herramientas?.cadenas[memoria.cnc] ?? null;
  }

  elegirCNC(cnc) {
    memoria.cnc = cnc;
    this._firma = '';
  }

  elegirPestana(i) {
    memoria.pestana = i;
    this._firma = '';
  }

  /** Para las pruebas en el navegador: pestaña activa y CNC. */
  get estadoPanel() {
    return { pestana: PESTANAS[memoria.pestana], cnc: memoria.cnc, n: memoria.n, m: memoria.m, nCK: memoria.nCK, desde: memoria.desde };
  }

  update() {
    if (!this.cadena) return;
    const c = this.cadena;
    const k = this.planta.markov?.k ?? 0;
    this.txtSub.setText(`${memoria.cnc === 'CNC1' ? 'CNC 1' : 'CNC 2'} · herramienta en ${c.estado} · pasos: ${c.k} · reloj k = ${k}`);
    for (const [cnc, s] of Object.entries(this.selector)) s.r.setFillStyle(cnc === memoria.cnc ? COLORES.mantenimiento : COLORES.banda);
    this.pestanas.forEach((p, i) => p.r.setFillStyle(i === memoria.pestana ? COLORES.mantenimiento : COLORES.banda));
    // Se redibuja solo si algo cambió (estado de la cadena, pestaña, CNC, deslizadores o datos de la partida).
    const firma = [memoria.pestana, memoria.cnc, c.estado, c.k, memoria.n, memoria.desde, memoria.m, memoria.nCK, memoria.conjunta, this.herramientas.repuestos, this.herramientas.pasos].join('|');
    if (firma === this._firma) return;
    this._firma = firma;
    this._tweenBarras?.remove();
    this._tweenBarras = null;
    this.contenido.removeAll(true);
    this.dinamico.clear();
    [this._matriz, this._transitorio, this._chapman, this._largoPlazo, this._datos][memoria.pestana].call(this);
  }

  // ---- Ayudas de dibujo ----

  _t(x, y, texto, estilo = {}, origen = [0, 0]) {
    const t = this.add.text(x, y, texto, ESTILO(estilo)).setOrigin(...origen);
    this.contenido.add(t);
    return t;
  }

  _g() {
    const g = this.add.graphics();
    this.contenido.add(g);
    return g;
  }

  /** Botón pequeño (44 × 30 px de área) con texto. */
  _boton(x, y, w, texto, accion, activo = true) {
    const r = this.add.rectangle(x, y, w, 30, activo ? COLORES.banda : COLORES.panel).setOrigin(0).setStrokeStyle(1, COLORES.texto, 0.4);
    if (activo) {
      r.setInteractive({ useHandCursor: true });
      resaltable(r, [1, COLORES.texto, 0.4]);
      r.on('pointerup', accion);
    }
    this.contenido.add(r);
    this._t(x + w / 2, y + 15, texto, { fontStyle: 'bold', color: activo ? TEXTO_HEX.texto : GRIS }, [0.5, 0.5]);
    return r;
  }

  /** Matriz 4 × 4 con mapa de calor (valor a `dec` decimales, texto oscuro sobre celdas claras). */
  _mapaCalor(M, x0, y0, cw, ch, dec, { etiquetas = true, filaActual = -1, fuente = 12 } = {}) {
    const c = this.cadena;
    const g = this._g();
    if (etiquetas) {
      c.estados.forEach((e, j) => {
        this._t(x0 + j * cw + cw / 2, y0 - 16, CORTO[e], { fontSize: '10px', color: GRIS }, [0.5, 0]);
        g.fillStyle(colorHerramienta(e), 1).fillRect(x0 - 112, y0 + j * ch + ch / 2 - 5, 10, 10);
        this._t(x0 - 98, y0 + j * ch + ch / 2, CORTO[e], { fontSize: '11px' }, [0, 0.5]);
      });
    }
    M.forEach((fila, i) => fila.forEach((p, j) => {
      g.fillStyle(mezclar(ESCALA[0], ESCALA[1], Math.min(1, Math.max(0, p))), 1);
      g.fillRect(x0 + j * cw + 1, y0 + i * ch + 1, cw - 2, ch - 2); // 2 px de separación entre celdas
      this._t(x0 + j * cw + cw / 2, y0 + i * ch + ch / 2, num(p, dec), { fontSize: `${fuente}px`, fontStyle: 'bold', color: p >= 0.5 ? '#161b22' : TEXTO_HEX.texto }, [0.5, 0.5]);
    }));
    if (filaActual >= 0) {
      g.lineStyle(2, colorHerramienta(c.estados[filaActual]), 1);
      g.strokeRect(x0, y0 + filaActual * ch, cw * M.length, ch);
    }
    return g;
  }

  // ---- Pestaña «Matriz» ----

  _matriz() {
    const c = this.cadena;
    const { x, y } = PANEL_MARKOV;
    const i = c.indice(c.estado);
    this._t(x + 20, y + 84, 'Matriz de transición P (fila: estado ahora · columna: estado en el paso siguiente)', { fontSize: '11px', color: GRIS });
    this._mapaCalor(c.matrizVigente(), x + 140, y + 124, 64, 40, 2, { filaActual: i });
    const dx = x + 420;
    this._t(dx, y + 108, 'Cómo se lee', { fontStyle: 'bold' });
    this._t(dx, y + 126, [
      '1 paso = 1 ciclo de fresado (10 s).',
      'Cada fila suma 1.',
      `Fila resaltada: estado actual (${c.estado}).`,
      '',
      'Ruptura → falla_husillo (Fase 1): la CNC',
      'pasa a Falla por δ y hay que repararla',
      'con H C T C R.',
      '',
      c.franjas.length ? `Franjas: la P cambia en k = ${c.franjas.map((f) => f.desde).join(', ')}.` : 'Sin franjas: la misma P todo el turno.',
    ].join('\n'), { fontSize: '11px', lineSpacing: 3, wordWrap: { width: 200 } });
    // Leyenda de la escala.
    const g = this._g();
    for (let s = 0; s <= 20; s++) {
      g.fillStyle(mezclar(ESCALA[0], ESCALA[1], s / 20), 1).fillRect(x + 140 + s * 12.8, y + 300, 12.8, 10);
    }
    this._t(x + 140, y + 314, '0', { fontSize: '10px', color: GRIS });
    this._t(x + 396, y + 314, '1', { fontSize: '10px', color: GRIS }, [1, 0]);
    this._t(x + 268, y + 314, 'probabilidad', { fontSize: '10px', color: GRIS }, [0.5, 0]);
  }

  // ---- Pestaña «Transitorio» ----

  _transitorio() {
    const c = this.cadena;
    const { x, y } = PANEL_MARKOV;
    const n = memoria.n;
    const desde = memoria.desde === 'actual' ? c.estado : 'Nueva';
    const dist = c.distribucion(n, desde);
    // Barras de π^(n): escala fija de 0 a 1 con líneas en 0,25, 0,5, 0,75 y 1.
    const bx = x + 50, base = y + 262, h = 150, bw = 56, sep = 14;
    const g = this._g();
    g.lineStyle(1, COLORES.banda, 0.5);
    for (const q of [0.25, 0.5, 0.75, 1]) {
      g.lineBetween(bx - 6, base - q * h, bx + 4 * (bw + sep), base - q * h);
      this._t(bx - 10, base - q * h, num(q, 2), { fontSize: '9px', color: GRIS }, [1, 0.5]);
    }
    // Guía 5.8: las barras crecen con un tween desde los valores anteriores (al mover n o al llegar un paso nuevo).
    const previa = this._barrasPrev?.length === dist.length ? this._barrasPrev : dist.map(() => 0);
    this._barrasPrev = dist;
    const gb = this._g();
    const valores = dist.map((p, j) => {
      this._t(bx + j * (bw + sep) + bw / 2, base + 4, CORTO[c.estados[j]], { fontSize: '10px', color: GRIS }, [0.5, 0]);
      return this._t(bx + j * (bw + sep) + bw / 2, base - 14, '', { fontSize: '11px', fontStyle: 'bold' }, [0.5, 0]);
    });
    const dibujarBarras = (k) => {
      gb.clear();
      dist.forEach((p, j) => {
        const v = previa[j] + (p - previa[j]) * k;
        const hx = bx + j * (bw + sep);
        const alto = Math.max(0, v * h);
        gb.fillStyle(colorHerramienta(c.estados[j]), 1);
        if (alto > 4) gb.fillRoundedRect(hx, base - alto, bw, alto, { tl: 4, tr: 4, bl: 0, br: 0 });
        else if (alto > 0) gb.fillRect(hx, base - alto, bw, alto);
        valores[j].setText(num(v, 4)).setY(base - alto - 14);
      });
    };
    dibujarBarras(0);
    this._tweenBarras = this.tweens.addCounter({ from: 0, to: 1, duration: 320, ease: 'Cubic.easeOut', onUpdate: (tw) => dibujarBarras(tw.getValue()) });
    g.lineStyle(1, COLORES.texto, 0.6).lineBetween(bx - 6, base, bx + 4 * (bw + sep), base);
    this._t(x + 20, y + 84, `π^(${n}) = π^(0) · P^${n} con π^(0) en ${desde} (vector con un 1 en ese estado)`, { fontSize: '11px', color: GRIS });

    // Deslizador de n = 0..10 (pista de 300 px, botón de 20 px, área táctil de 44 px).
    const sx = x + 50, sy = y + 312, largo = 240;
    const pista = this._g();
    pista.fillStyle(COLORES.banda, 1).fillRoundedRect(sx, sy - 3, largo, 6, 3);
    pista.fillStyle(COLORES.mantenimiento, 1).fillCircle(sx + (n / 10) * largo, sy, 10);
    for (let q = 0; q <= 10; q++) this._t(sx + (q / 10) * largo, sy + 12, String(q), { fontSize: '9px', color: q === n ? TEXTO_HEX.espera : GRIS }, [0.5, 0]);
    const zona = this.add.rectangle(sx - 12, sy - 22, largo + 24, 44, 0x000000, 0.001).setOrigin(0).setInteractive({ useHandCursor: true, draggable: false });
    const mover = (p) => {
      if (!p.isDown) return;
      const lx = p.worldX; // la cámara lógica ya convierte a coordenadas de 960 x 540
      const v = Math.round(((lx - sx) / largo) * 10);
      memoria.n = Math.max(0, Math.min(10, v));
    };
    zona.on('pointerdown', mover);
    zona.on('pointermove', mover);
    this.contenido.add(zona);
    this._t(sx - 14, sy - 30, 'n', { fontStyle: 'bold', color: GRIS });
    this._boton(sx + largo + 22, sy - 15, 44, '−', () => { memoria.n = Math.max(0, memoria.n - 1); });
    this._boton(sx + largo + 70, sy - 15, 44, '+', () => { memoria.n = Math.min(10, memoria.n + 1); });

    // π^(0): estado actual o Nueva (para comparar con Python).
    const rx = x + 430;
    this._boton(rx, y + 96, 92, 'Desde actual', () => { memoria.desde = 'actual'; }, memoria.desde !== 'actual');
    this._boton(rx + 98, y + 96, 92, 'Desde Nueva', () => { memoria.desde = 'Nueva'; }, memoria.desde !== 'Nueva');
    const py = c.json.referenciaPython?.pi5;
    if (py) {
      this._t(rx, y + 132, 'π^(5) desde Nueva', { fontSize: '10px', color: GRIS });
      this._t(rx, y + 144, `JS: ${vec(c.distribucion(5, 'Nueva'))}`, { fontSize: '10px' });
      this._t(rx, y + 157, `Python: ${vec(py)}`, { fontSize: '10px' });
    }

    // Riesgo de Ruptura en 1, 3 y 5 pasos desde el estado actual (en amarillo si llega al umbral del GDD).
    this._t(rx, y + 182, `Riesgo de Ruptura desde ${c.estado}`, { fontSize: '11px', fontStyle: 'bold' });
    [1, 3, 5].forEach((pasos, i) => {
      const r = c.probLlegarEn(pasos, 'Ruptura');
      const yy = y + 202 + i * 38;
      this._t(rx, yy + 8, `${pasos} ${pasos === 1 ? 'paso' : 'pasos'}`, { fontSize: '11px', color: GRIS });
      this._t(rx + 64, yy, num(r, 2), { fontSize: '28px', fontStyle: 'bold', color: r >= UMBRAL_AVISO ? TEXTO_HEX.espera : TEXTO_HEX.texto });
    });
    this._t(rx, y + 318, `Aviso amarillo del HUD: riesgo en ${PASOS_AVISO} pasos ≥ ${num(UMBRAL_AVISO, 2)}`, { fontSize: '9px', color: GRIS });
  }

  // ---- Pestaña «Chapman-Kolmogorov» ----

  _chapman() {
    const c = this.cadena;
    const { x, y } = PANEL_MARKOV;
    const { m, nCK: n } = memoria;
    const ck = c.chapmanKolmogorov(m, n);
    this._t(x + 20, y + 84, 'Ecuación de Chapman-Kolmogorov: P^(m+n) = P^m · P^n (ir en m+n pasos = ir en m y luego en n)', { fontSize: '11px', color: GRIS });
    // Selectores de m y n.
    const fila = (yy, nombre, valor, set) => {
      this._t(x + 24, yy + 15, nombre, { fontStyle: 'bold' }, [0, 0.5]);
      this._boton(x + 44, yy, 44, '−', () => set(Math.max(1, valor - 1)));
      this._t(x + 112, yy + 15, String(valor), { fontSize: '16px', fontStyle: 'bold', color: TEXTO_HEX.espera }, [0.5, 0.5]);
      this._boton(x + 136, yy, 44, '+', () => set(Math.min(10, valor + 1)));
    };
    fila(y + 104, 'm', m, (v) => { memoria.m = v; });
    fila(y + 140, 'n', n, (v) => { memoria.nCK = v; });
    this._t(x + 24, y + 190, `m + n = ${m + n}`, { fontSize: '11px', color: GRIS });

    const cw = 52, ch = 30;
    const x1 = x + 214, x2 = x + 454, y0 = y + 140;
    this._t(x1 + 2 * cw, y0 - 34, `P^(${m + n})`, { fontStyle: 'bold' }, [0.5, 0]);
    this._t(x2 + 2 * cw, y0 - 34, `P^${m} · P^${n}`, { fontStyle: 'bold' }, [0.5, 0]);
    this._mapaCalor(ck.Pmn, x1, y0, cw, ch, 4, { etiquetas: false, fuente: 10 });
    this._mapaCalor(ck.PmPn, x2, y0, cw, ch, 4, { etiquetas: false, fuente: 10 });
    // Nombres de las filas a la izquierda de la primera matriz (iniciales).
    c.estados.forEach((e, i) => this._t(x1 - 6, y0 + i * ch + ch / 2, CORTO[e].slice(0, 3), { fontSize: '9px', color: GRIS }, [1, 0.5]));
    const iguales = ck.maxDiferencia < 1e-9;
    this._t((x1 + 4 * cw + x2) / 2, y0 + 2 * ch, iguales ? '=' : '≠', { fontSize: '32px', fontStyle: 'bold', color: iguales ? TEXTO_HEX.operacion : TEXTO_HEX.fallo }, [0.5, 0.5]);
    this._t(x + 214, y0 + 4 * ch + 16, `Diferencia máxima: ${ck.maxDiferencia.toExponential(1).replace('.', ',')}${iguales ? ' (iguales salvo el redondeo)' : ''}`, { fontSize: '11px', color: iguales ? TEXTO_HEX.operacion : TEXTO_HEX.fallo });
    this._t(x + 214, y0 + 4 * ch + 34, 'Cada celda (i, j): probabilidad de ir del estado i al j en ese número de pasos.', { fontSize: '10px', color: GRIS });
  }

  // ---- Pestaña «Largo plazo» (sección 5.7.4) ----

  _largoPlazo() {
    const c = this.cadena;
    const h = this.herramientas;
    const { x, y } = PANEL_MARKOV;
    const pi = c.estacionaria();
    const ret = c.retornoMedio();
    const clas = c.clasificar();
    // Clasificación de estados.
    this._t(x + 20, y + 82, 'Clasificación de estados', { fontStyle: 'bold' });
    const cols = [x + 20, x + 118, x + 158, x + 238];
    ['Estado', 'Clase', 'Tipo', 'Periodo'].forEach((e, k) => this._t(cols[k], y + 100, e, { fontSize: '10px', color: GRIS }));
    clas.estados.forEach((e, i) => {
      const yy = y + 116 + i * 17;
      const g = this._g();
      g.fillStyle(colorHerramienta(e.estado), 1).fillRect(cols[0], yy + 2, 9, 9);
      this._t(cols[0] + 13, yy, CORTO[e.estado], { fontSize: '11px' });
      this._t(cols[1] + 8, yy, String(e.clase), { fontSize: '11px' });
      this._t(cols[2], yy, e.tipo, { fontSize: '11px' });
      this._t(cols[3] + 14, yy, String(e.periodo ?? '—'), { fontSize: '11px' });
    });
    this._t(x + 20, y + 186, clas.ergodica ? 'Una sola clase, recurrente y aperiódica: la cadena es ERGÓDICA\n(existe π y no depende del estado inicial).' : 'La cadena no es ergódica.', { fontSize: '10px', color: TEXTO_HEX.operacion, lineSpacing: 2 });
    // Versión absorbente (vida útil de una herramienta nueva).
    const a = c.absorcion([c.json.peligroso ?? 'Ruptura']);
    if (a) {
      this._t(x + 20, y + 222, 'Vida útil (Ruptura absorbente): N = (I − Q)⁻¹', { fontSize: '11px', fontStyle: 'bold' });
      a.N.forEach((fila, i) => this._t(x + 20, y + 240 + i * 14, `${CORTO[a.transitorios[i]].padEnd(9)} ${fila.map((v) => num(v, 2).padStart(5)).join('  ')}`, { fontSize: '10px', fontFamily: 'Consolas, monospace' }));
      this._t(x + 20, y + 286, `t = N·1 = ${vec(a.t, 2)} pasos · B = ${vec(a.B.map((r) => r[0]), 0)}`, { fontSize: '10px' });
      this._t(x + 20, y + 300, `Una herramienta nueva dura ${num(a.t[0], 1)} fresados en promedio (${num(a.t[0] * 10, 0)} s).`, { fontSize: '10px', color: GRIS });
      this._t(x + 20, y + 314, `P(Ruptura en 10) = ${num(c.probLlegarEn(10, 'Ruptura', 'Nueva'), 4)} · en 20 = ${num(c.probLlegarEn(20, 'Ruptura', 'Nueva'), 4)}`, { fontSize: '10px', color: GRIS });
    }

    // Barras agrupadas: π teórico (relleno) contra frecuencia observada (mismo color, 45 % y rayado).
    const fr = h.frecuencias();
    const bx = x + 350, base = y + 246, alto = 110, grupo = 64, bw = 24;
    const g = this._g();
    this._t(bx - 10, y + 82, 'π teórico y frecuencia observada', { fontSize: '11px', fontStyle: 'bold' });
    this._t(bx - 10, y + 96, `(las 2 CNC, ${fr.total} pasos)`, { fontSize: '9px', color: GRIS });
    g.lineStyle(1, COLORES.banda, 0.5);
    for (const q of [0.25, 0.5]) g.lineBetween(bx - 4, base - q * alto * 2, bx + 4 * grupo, base - q * alto * 2);
    pi.forEach((p, j) => {
      const e = c.estados[j];
      const col = colorHerramienta(e);
      const gx = bx + j * grupo;
      const h1 = Math.min(alto, p * alto * 2), h2 = Math.min(alto, fr.frecuencias[j] * alto * 2);
      g.fillStyle(col, 1).fillRect(gx, base - h1, bw, h1);
      g.fillStyle(col, 0.45).fillRect(gx + bw + 2, base - h2, bw, h2);
      rayar(g, gx + bw + 2, base - h2, bw, h2); // rayado diagonal de la barra observada
      this._t(gx + bw / 2, base - h1 - 12, num(p, 3), { fontSize: '9px' }, [0.5, 0]);
      this._t(gx + bw * 1.5 + 2, base - h2 - 24, num(fr.frecuencias[j], 3), { fontSize: '9px', color: GRIS }, [0.5, 0]);
      this._t(gx + bw + 1, base + 4, CORTO[e], { fontSize: '9px', color: GRIS }, [0.5, 0]);
      this._t(gx + bw + 1, base + 16, `1/π = ${num(ret[j], 2)}`, { fontSize: '9px' }, [0.5, 0]);
    });
    g.lineStyle(1, COLORES.texto, 0.6).lineBetween(bx - 4, base, bx + 4 * grupo, base);
    this._t(bx - 10, base + 30, 'Relleno: π · claro rayado: observado · 1/π: pasos medios para volver', { fontSize: '9px', color: GRIS });

    // Calculadora de dimensionamiento (GDD 19.8): repuestos de herramienta.
    const d = h.dimensionamiento();
    const cy = y + 284, cx = x + 336, cw = 292;
    const caja = this._g();
    caja.lineStyle(1, COLORES.mantenimiento, 0.8).strokeRect(cx, cy - 4, cw, 92);
    this._t(cx + 8, cy, 'Dimensionamiento: repuestos de herramienta', { fontSize: '11px', fontStyle: 'bold' });
    this._t(cx + 8, cy + 16, [
      `${d.cncs} CNC × π_Ruptura = ${num(d.rotasPorPaso, 3)} rotas en promedio por paso`,
      `${d.fresadosPorTurno} fresados/turno × ${num(d.piRuptura, 4)} = ${num(d.rupturasPorTurno, 2)} rupturas → recomendados: ${d.recomendados}`,
    ].join('\n'), { fontSize: '9px', lineSpacing: 2 });
    const quedan = h.repuestos;
    this._t(cx + 8, cy + 50, `Almacén (Repuestos): ${quedan === Infinity ? '∞' : quedan}`, { fontSize: '11px', fontStyle: 'bold', color: quedan < d.recomendados ? TEXTO_HEX.espera : TEXTO_HEX.operacion });
    this._boton(cx + cw - 104, cy + 42, 96, 'Comprar −20', () => {
      const r = this.celda.comprarRepuesto();
      if (!r.ok) this.planta.scene.get('HUDGeneral')?.alertas?.avisar(r.motivo === 'almacen_lleno' ? 'El almacén de repuestos está lleno (9).' : 'Ahora no se puede comprar.', 'espera');
      this._firma = '';
    }, quedan !== Infinity && !this.celda.terminado);
    this._t(cx + 8, cy + 74, 'Comprar dispara tr_comprar: +1 ficha en Repuestos.', { fontSize: '9px', color: GRIS });
  }

  // ---- Pestaña «Datos de la partida» (sección 5.7.4) ----

  _datos() {
    const h = this.herramientas;
    const c = memoria.conjunta === false ? this.cadena : h.cadenaConjunta();
    const { x, y } = PANEL_MARKOV;
    const Pe = c.matrizEstimada();
    this._boton(x + 420, y + 80, 96, 'Esta CNC', () => { memoria.conjunta = false; }, memoria.conjunta !== false ? true : false);
    this._boton(x + 522, y + 80, 96, 'Las dos CNC', () => { memoria.conjunta = true; }, memoria.conjunta === false);
    this._t(x + 20, y + 84, `P estimada: p̂_ij = n_ij / n_i (${memoria.conjunta === false ? memoria.cnc.replace('CNC', 'CNC ') : 'las dos CNC'})`, { fontStyle: 'bold' });
    this._t(x + 20, y + 264, 'Entre paréntesis: p̂ − p (verde si |p̂ − p| < 0,05). Los cambios preventivos no cuentan: no son pasos de P.', { fontSize: '9px', color: GRIS });
    const x0 = x + 130, y0 = y + 128, cw = 92, ch = 32;
    c.estados.forEach((e, j) => this._t(x0 + j * cw + cw / 2, y0 - 16, CORTO[e], { fontSize: '10px', color: GRIS }, [0.5, 0]));
    this._t(x0 + 4 * cw + 30, y0 - 16, 'n_i', { fontSize: '10px', color: GRIS }, [0.5, 0]);
    const g = this._g();
    c.estados.forEach((e, i) => {
      const yy = y0 + i * ch;
      g.fillStyle(colorHerramienta(e), 1).fillRect(x + 20, yy + ch / 2 - 5, 10, 10);
      this._t(x + 34, yy + ch / 2, CORTO[e], { fontSize: '11px' }, [0, 0.5]);
      const ni = c.conteos[i].reduce((a, b) => a + b, 0);
      this._t(x0 + 4 * cw + 30, yy + ch / 2, String(ni), { fontSize: '11px', fontStyle: 'bold' }, [0.5, 0.5]);
      c.estados.forEach((_, j) => {
        const p = c.P[i][j];
        const ph = Pe[i] ? Pe[i][j] : null;
        g.fillStyle(mezclar(ESCALA[0], ESCALA[1], ph ?? 0), 1).fillRect(x0 + j * cw + 1, yy + 1, cw - 2, ch - 2);
        if (ph === null) { this._t(x0 + j * cw + cw / 2, yy + ch / 2, '—', { color: GRIS }, [0.5, 0.5]); return; }
        const dif = ph - p;
        const oscuro = ph >= 0.5;
        this._t(x0 + j * cw + cw / 2 - 2, yy + ch / 2, num(ph, 3), { fontSize: '11px', fontStyle: 'bold', color: oscuro ? '#161b22' : TEXTO_HEX.texto }, [1, 0.5]);
        this._t(x0 + j * cw + cw / 2 + 2, yy + ch / 2, `(${dif >= 0 ? '+' : ''}${num(dif, 3)})`, { fontSize: '9px', color: Math.abs(dif) < 0.05 ? (oscuro ? '#1b5e35' : TEXTO_HEX.operacion) : TEXTO_HEX.espera }, [0, 0.5]);
      });
    });
    // Prueba chi-cuadrado.
    const r = c.chiCuadrado();
    const cy = y + 280;
    const caja = this._g();
    caja.lineStyle(1, r.rechaza ? COLORES.fallo : COLORES.operacion, 0.9).strokeRect(x + 20, cy, 600, 76);
    this._t(x + 30, cy + 6, `Prueba chi-cuadrado (α = 0,05) con ${r.transiciones} transiciones observadas`, { fontSize: '11px', fontStyle: 'bold' });
    this._t(x + 30, cy + 24, `χ² = ${num(r.estadistico, 3)}   ·   grados de libertad = ${r.gl}   ·   valor p = ${num(r.valorP, 3)}`, { fontSize: '13px', fontStyle: 'bold', color: TEXTO_HEX.espera });
    this._t(x + 30, cy + 46, conclusionChi2(r), { fontSize: '11px', color: r.rechaza ? TEXTO_HEX.fallo : TEXTO_HEX.operacion, wordWrap: { width: 580 } });
  }

  // ---- Escena ----

  /** Verdadero si el punto cae sobre el panel (el clic no llega a la planta). */
  contiene(px, py) {
    if (!this.abierto) return false;
    const { x, y, ancho, alto } = PANEL_MARKOV;
    return px >= x && px <= x + ancho && py >= y && py <= y + alto;
  }

  cerrar() {
    if (this.abierto) this.scene.stop();
  }
}
