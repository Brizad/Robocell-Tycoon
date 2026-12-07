// Rótulos de la planta (docs/GDD.md, sección 18.19):
//  - Nombres fijos de las máquinas: "CNC 1", "CNC 2", "Brazo", "Mesa", "AGV 1" y "AGV 2" (el del AGV lo sigue por su ruta). En Modo
//    juego (sección 19.17) son etiquetas oscuras con contorno bajo cada máquina: Fresadora 1, Fresadora 2, Brazo, Mesa, Carrito 1 y 2.
//  - Textos flotantes en el sitio del evento: "+100 pieza", "+40 metal", "−15 bloqueado", "−20 entrega perdida". Suben y se
//    desvanecen con un tween.
// Solo muestran lo que ya pasó en el modelo: no cambian reglas ni puntajes.

import { COLORES, TEXTO_HEX, POSICIONES, ALTOS } from '../config.js';
import { aPantalla } from '../iso/proyeccion.js';
import { etiquetaPuntos } from '../textos.js';
import { NOMBRE_JUEGO } from '../nombres.js';

const PROFUNDIDAD = 420;
const NOMBRES = { CNC1: 'CNC 1', CNC2: 'CNC 2', BRAZO: 'Brazo', MESA: 'Mesa', AGV1: 'AGV 1', AGV2: 'AGV 2' };
// Modo juego: el nombre sencillo y corto que pide la sección 19.17 («Brazo», no «Brazo robot»: la etiqueta va bajo la máquina).
const NOMBRES_JUEGO = { ...NOMBRE_JUEGO, BRAZO: 'Brazo' };
// Distancia (px) del punto de apoyo de cada sprite al borde de arriba de su etiqueta.
const BAJO = { CNC: 16, BRAZO: 12, MESA: 18, AGV: 12 };
// La Fresadora 1 está justo detrás del brazo. Sección 19.18: el brazo animado barre todo lo que hay debajo y a la izquierda de ella
// (la puerta de la Fresadora 1, el giro hacia la Fresadora 2 y su puerta), así que su etiqueta va a su DERECHA, a media altura,
// donde el brazo nunca llega (lo comprueba scripts/brazo-navegador.mjs).
const CORRER = { CNC1: { x: 92, y: -52 } };
const sumar = (p, dy) => ({ x: p.x, y: p.y + dy });
const SIN_MAQUINA = aPantalla(9.5, 4.5, 30); // puntos que no son de una máquina (pedido vencido, deadlock): entre las dos estaciones

export class Rotulos {
  /**
   * @param {Phaser.Scene} escena
   * @param {import('../sed/celda.js').Celda} celda
   * @param {() => object[]} entidades Función que devuelve las entidades de las máquinas.
   */
  constructor(escena, celda, entidades) {
    this.escena = escena;
    this.celda = celda;
    this.entidades = entidades;
    this.fondo = escena.add.graphics().setDepth(PROFUNDIDAD);
    this.textos = {};
    for (const [id, nombre] of Object.entries(NOMBRES)) {
      this.textos[id] = escena.add
        .text(0, 0, nombre, { fontFamily: 'Arial', fontSize: '10px', fontStyle: 'bold', color: TEXTO_HEX.texto })
        .setOrigin(0.5, 0)
        .setDepth(PROFUNDIDAD + 1);
    }
    this._clave = '';
    this._flotantes = new Set();
    this._ultimoFlotante = { t: -Infinity, n: 0 };
    this._baja = celda.alCambiar((e) => {
      if (e.tipo === 'puntos' && e.puntos !== 0) this._puntos(e);
    });
  }

  /** Dónde va el nombre de cada máquina (punto de arriba y al centro del rótulo). */
  _posicion(id, analisis) {
    if (id === 'MESA') {
      const p = POSICIONES.MESA;
      return this.escena.spritesListos?.mesa ? sumar(aPantalla(p.x + 0.5, p.y + 0.5), BAJO.MESA) : aPantalla(p.x + 0.5, p.y + 1.05);
    }
    if (id.startsWith('CNC')) {
      const p = POSICIONES[id];
      if (!this.escena.spritesListos?.fresadora) return aPantalla(p.x + 0.5, p.y + 1.05);
      const c = sumar(aPantalla(p.x + 0.5, p.y + 0.5), BAJO.CNC);
      return { x: c.x + (CORRER[id]?.x ?? 0), y: c.y + (CORRER[id]?.y ?? 0) };
    }
    if (id === 'BRAZO') {
      const c = aPantalla(POSICIONES.BRAZO.x + 0.5, POSICIONES.BRAZO.y + 0.5);
      return { x: c.x, y: c.y + (this.escena.spritesListos?.brazo ? BAJO.BRAZO : 9) };
    }
    // AGV: en Modo juego bajo el carrito; en Modo análisis a su derecha (debajo va «Espera el robot» de las estaciones).
    const e = this.entidades().find((q) => q.id === id);
    if (!analisis && e.base) return sumar(e.base, BAJO.AGV);
    const c = aPantalla(e.fx, e.fy, ALTOS.AGV);
    return { x: c.x + 30, y: c.y - 6 };
  }

  /** Caja (fondo incluido) del rótulo de una máquina en coordenadas del mundo, o null si no se ve. */
  caja(id) {
    const t = this.textos[id];
    if (!t?.visible) return null;
    const analisis = this.escena.enAnalisis !== false;
    const p = this._posicion(id, analisis);
    return analisis
      ? { x: p.x - t.width / 2 - 4, y: p.y, ancho: t.width + 8, alto: t.height + 4 }
      : { x: p.x - t.width / 2 - 8.5, y: p.y - 1.5, ancho: t.width + 17, alto: t.height + 9 };
  }

  /** Por cuadro: coloca los rótulos (solo redibuja el fondo cuando algún AGV se movió). */
  actualizar() {
    // Con la vista de la red de Petri activa los nombres se esconden: allí mandan los rótulos de lugares y transiciones.
    const visible = !this.escena.vistaRed?.activa;
    const analisis = this.escena.enAnalisis !== false;
    const pos = Object.keys(NOMBRES).map((id) => [id, this._posicion(id, analisis)]);
    const clave = `${visible}|${analisis}|` + pos.map(([, p]) => `${Math.round(p.x)},${Math.round(p.y)}`).join('|');
    if (clave === this._clave) return;
    this._clave = clave;
    const f = this.fondo;
    f.clear();
    for (const [id, p] of pos) {
      const t = this.textos[id];
      const nombre = analisis ? NOMBRES[id] : NOMBRES_JUEGO[id];
      if (t.text !== nombre) t.setText(nombre);
      t.setVisible(visible);
      if (!visible) continue;
      if (analisis) {
        t.setFontSize(10).setPosition(p.x, p.y + 2);
        f.fillStyle(COLORES.panel, 0.7);
        f.fillRoundedRect(p.x - t.width / 2 - 4, p.y, t.width + 8, t.height + 4, 3);
      } else {
        // Etiqueta caricatura: fondo casi negro, contorno oscuro grueso y sombra abajo.
        t.setFontSize(11).setPosition(p.x, p.y + 3);
        const [x, y, w, h] = [p.x - t.width / 2 - 7, p.y, t.width + 14, t.height + 6];
        f.fillStyle(0x000000, 0.35).fillRoundedRect(x, y + 2, w, h, h / 2);
        f.fillStyle(0x1a1206, 1).fillRoundedRect(x - 1.5, y - 1.5, w + 3, h + 3, (h + 3) / 2);
        f.fillStyle(0x242a33, 0.95).fillRoundedRect(x, y, w, h, h / 2);
      }
    }
  }

  /** Texto de puntos en el sitio del evento: "+100 pieza" en verde, "−20 entrega perdida" en rojo. */
  _puntos(e) {
    const ent = e.maquina ? this.entidades().find((q) => q.id === e.maquina) : null;
    const base = ent?.silueta?.length ? { x: ent.silueta.reduce((a, q) => a + q.x, 0) / ent.silueta.length, y: Math.min(...ent.silueta.map((q) => q.y)) - 26 } : SIN_MAQUINA;
    const texto = etiquetaPuntos(e.puntos, e.motivo);
    // Varios textos casi a la vez (por ejemplo −200 y −20): se apilan para que no se tapen.
    const ahora = this.escena.time.now;
    const u = this._ultimoFlotante;
    u.n = ahora - u.t < 600 ? u.n + 1 : 0;
    u.t = ahora;
    this.flotar(texto, base.x, base.y - u.n * 16, e.puntos > 0 ? TEXTO_HEX.operacion : TEXTO_HEX.fallo);
  }

  /** Texto que sube 34 px y se desvanece en 1,4 s. */
  flotar(texto, x, y, color) {
    const t = this.escena.add
      .text(x, y, texto, { fontFamily: 'Arial', fontSize: '15px', fontStyle: 'bold', color, stroke: '#161b22', strokeThickness: 4 })
      .setOrigin(0.5, 1)
      .setDepth(PROFUNDIDAD + 30);
    this._flotantes.add(t);
    this.escena.tweens.add({
      targets: t, y: y - 34, alpha: { from: 1, to: 0 }, duration: 1400, ease: 'Cubic.easeIn',
      onComplete: () => { this._flotantes.delete(t); t.destroy(); },
    });
  }

  destruir() {
    this._baja();
    this.fondo.destroy();
    for (const t of Object.values(this.textos)) t.destroy();
    for (const t of this._flotantes) t.destroy();
    this._flotantes.clear();
  }
}
