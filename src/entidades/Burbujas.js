// Burbujas sobre las máquinas en Modo juego (docs/GDD.md, sección 19.17; mockup_partida.png): globo blanco con contorno grueso,
// sombra abajo y una colita hacia la máquina, con un ícono y un texto corto («Falta bloque», «Fresando» con su barra…).
// Reemplazan a los discos de estado (◎) en Modo juego; en Modo análisis no se ven y quedan los íconos de siempre.
// El texto lo decide src/burbujas.js (sin Phaser); aquí solo se dibuja y solo cuando cambia.

import { burbuja } from '../burbujas.js';

const PROFUNDIDAD = 440;
const CONTORNO = 0x1a1206;
const FONDO = { normal: 0xffffff, listo: 0xfff4cc, alerta: 0xf3e6ff, fallo: 0xffe0dc };
const ALTO = 22;
const ALTO_BARRA = 7;

// Dónde va cada burbuja respecto al punto de su ícono (la punta de la colita).
const DESPLAZAMIENTO = { CNC1: { x: 0, y: 0 }, CNC2: { x: 0, y: 0 }, BRAZO: { x: 0, y: 0 }, AGV1: { x: 0, y: 0 }, AGV2: { x: 0, y: 0 } };

export class Burbujas {
  /**
   * @param {Phaser.Scene} escena La planta.
   * @param {import('../sed/celda.js').Celda} celda
   * @param {() => object[]} entidades
   */
  constructor(escena, celda, entidades) {
    this.escena = escena;
    this.celda = celda;
    this.entidades = entidades;
    this.items = {};
    for (const id of ['CNC1', 'CNC2', 'BRAZO', 'AGV1', 'AGV2']) {
      const caja = escena.add.container(0, 0).setDepth(PROFUNDIDAD).setVisible(false);
      const g = escena.add.graphics();
      const texto = escena.add.text(0, 0, '', { fontFamily: 'Arial', fontSize: '11px', fontStyle: 'bold', color: '#1a1206' }).setOrigin(0.5, 0.5);
      caja.add([g, texto]);
      this.items[id] = { caja, g, texto, clave: '' };
    }
  }

  /** Por cuadro: contenido (solo se redibuja si cambia) y posición (los carritos se mueven). */
  actualizar() {
    const juego = this.escena.enAnalisis === false && !this.escena.vistaRed?.activa;
    const sobre = this.escena._sobreId; // la máquina bajo el mouse ya muestra su etiqueta: su burbuja se esconde
    for (const [id, it] of Object.entries(this.items)) {
      const b = juego && id !== sobre ? burbuja(this.celda, id) : null;
      if (!b) {
        it.caja.setVisible(false);
        it.clave = '';
        continue;
      }
      const progreso = b.progreso === undefined ? -1 : Math.round(b.progreso * 30);
      const clave = `${b.icono}|${b.texto}|${b.tono}|${progreso}`;
      if (clave !== it.clave) {
        it.clave = clave;
        this._dibujar(it, b);
      }
      const ent = this.entidades().find((e) => e.id === id);
      const p = ent.puntoBurbuja?.() ?? ent.puntoIcono();
      const d = DESPLAZAMIENTO[id];
      it.caja.setPosition(Math.round(p.x + d.x), Math.round(p.y + d.y)).setVisible(true);
    }
  }

  /** Globo con la colita abajo en (0, 0): el texto y, si fresa, la barra de progreso. */
  _dibujar(it, b) {
    const { g, texto } = it;
    texto.setText(`${b.icono} ${b.texto}`);
    const conBarra = b.progreso !== undefined;
    const ancho = Math.max(64, Math.ceil(texto.width) + 18);
    const alto = ALTO + (conBarra ? ALTO_BARRA + 3 : 0);
    const x = -ancho / 2;
    const y = -alto - 7;
    g.clear();
    // Sombra, contorno grueso, cuerpo y colita.
    g.fillStyle(0x000000, 0.3).fillRoundedRect(x, y + 3, ancho, alto, 9);
    g.fillStyle(CONTORNO, 1).fillRoundedRect(x - 2.5, y - 2.5, ancho + 5, alto + 5, 11);
    g.fillStyle(CONTORNO, 1).fillTriangle(-7, y + alto, 7, y + alto, 0, 0);
    const fondo = FONDO[b.tono] ?? FONDO.normal;
    g.fillStyle(fondo, 1).fillRoundedRect(x, y, ancho, alto, 9);
    g.fillStyle(fondo, 1).fillTriangle(-4, y + alto - 1, 4, y + alto - 1, 0, -4);
    texto.setPosition(0, y + ALTO / 2 + 0.5);
    if (conBarra) {
      const [bx, by, bw] = [x + 8, y + ALTO - 2, ancho - 16];
      g.fillStyle(0xd9dee5, 1).fillRoundedRect(bx, by, bw, ALTO_BARRA, 3);
      g.fillStyle(0x2e9e5b, 1).fillRoundedRect(bx, by, Math.max(ALTO_BARRA, bw * b.progreso), ALTO_BARRA, 3);
    }
  }

  destruir() {
    for (const it of Object.values(this.items)) it.caja.destroy();
  }
}
