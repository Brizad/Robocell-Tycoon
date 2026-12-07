// Partes fijas de la planta que no tienen autómata: rutas y bases de los AGV, y la mesa de descarga.
// docs/arte.md, secciones 3, 4 y 9.1.

import { COLORES, TEXTO_HEX, POSICIONES, RUTAS_AGV, ALTOS } from '../config.js';
import { aPantalla } from '../iso/proyeccion.js';
import { oscurecer, puntosPrisma, dibujarPrisma } from '../iso/formas.js';
import { ANCLAS, ZONAS } from './FichasPlanta.js';
import { MEDIDAS, imagenConContorno, dibujarSombra } from '../arte/sprites.js';

const ANCHO_RUTA = 8; // px (docs/arte.md, sección 3)
const AMARILLO = 0xffc12e;
const NEGRO = 0x1a1206;
const PASO_FLECHAS = 34; // px entre flechas de la ruta
const VELOCIDAD_FLECHAS = 18; // px por segundo de simulación (se frenan en pausa)

export class Escenario {
  constructor(escena) {
    this.escena = escena;
    this._rutas();
    this._franjas();
    this._bases();
    this._mesa();
    this._zonas();
  }

  /**
   * Rutas de los carritos (sección 19.17): banda oscura con una línea punteada amarilla encima y flechas «›» que avanzan del
   * depósito a la estación (las anima actualizar()).
   */
  _rutas() {
    const g = this.escena.add.graphics().setDepth(2);
    this.tramos = [];
    for (const ruta of Object.values(RUTAS_AGV)) {
      const puntos = ruta.map(([x, y]) => aPantalla(x + 0.5, y + 0.5));
      g.lineStyle(ANCHO_RUTA + 4, oscurecer(COLORES.banda, 0.35), 1);
      g.strokePoints(puntos, false, false);
      g.lineStyle(ANCHO_RUTA, COLORES.banda, 1);
      g.strokePoints(puntos, false, false);
      for (let i = 1; i < puntos.length; i++) {
        const a = puntos[i - 1];
        const b = puntos[i];
        const largo = Math.hypot(b.x - a.x, b.y - a.y);
        this.tramos.push({ a, b, largo, dir: { x: (b.x - a.x) / largo, y: (b.y - a.y) / largo } });
        // Guiones amarillos de 8 px cada 14 px.
        g.lineStyle(2.5, AMARILLO, 0.9);
        for (let d = 4; d < largo - 4; d += 14) {
          const f = Math.min(largo - 4, d + 8);
          g.lineBetween(a.x + (b.x - a.x) * (d / largo), a.y + (b.y - a.y) * (d / largo), a.x + (b.x - a.x) * (f / largo), a.y + (b.y - a.y) * (f / largo));
        }
      }
    }
    this.flechas = this.escena.add.graphics().setDepth(2.5);
  }

  /** Por cuadro: las flechas de la ruta avanzan con el reloj de simulación. */
  actualizar(t) {
    const g = this.flechas;
    g.clear();
    const desfase = (t * VELOCIDAD_FLECHAS) % PASO_FLECHAS;
    for (const tr of this.tramos) {
      for (let d = desfase; d < tr.largo - 6; d += PASO_FLECHAS) {
        if (d < 6) continue;
        const c = { x: tr.a.x + tr.dir.x * d, y: tr.a.y + tr.dir.y * d };
        const n = { x: -tr.dir.y, y: tr.dir.x };
        const atras = { x: c.x - tr.dir.x * 5, y: c.y - tr.dir.y * 5 };
        g.lineStyle(4, NEGRO, 0.7);
        g.strokePoints([{ x: atras.x + n.x * 4, y: atras.y + n.y * 4 }, c, { x: atras.x - n.x * 4, y: atras.y - n.y * 4 }], false);
        g.lineStyle(2, AMARILLO, 1);
        g.strokePoints([{ x: atras.x + n.x * 4, y: atras.y + n.y * 4 }, c, { x: atras.x - n.x * 4, y: atras.y - n.y * 4 }], false);
      }
    }
  }

  /**
   * Franjas de seguridad amarillas y negras en el suelo: un anillo alrededor del brazo y un marco alrededor de cada fresadora
   * (la zona donde no se camina mientras trabajan).
   */
  _franjas() {
    const g = this.escena.add.graphics().setDepth(3.5);
    const franja = (puntos, cerrado = true) => {
      const lista = cerrado ? [...puntos, puntos[0]] : puntos;
      // Fondo negro y guiones amarillos alternados.
      g.lineStyle(6, NEGRO, 1);
      g.strokePoints(lista, false);
      g.lineStyle(4, AMARILLO, 1);
      for (let i = 1; i < lista.length; i++) {
        const a = lista[i - 1];
        const b = lista[i];
        const largo = Math.hypot(b.x - a.x, b.y - a.y);
        for (let d = 0; d < largo; d += 12) {
          const f = Math.min(largo, d + 6);
          g.lineBetween(a.x + (b.x - a.x) * (d / largo), a.y + (b.y - a.y) * (d / largo), a.x + (b.x - a.x) * (f / largo), a.y + (b.y - a.y) * (f / largo));
        }
      }
    };
    // Anillo alrededor del brazo: un círculo de 0,85 celdas de radio en el suelo (elipse 2:1 en pantalla).
    const c = POSICIONES.BRAZO;
    const anillo = [];
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      anillo.push(aPantalla(c.x + 0.5 + Math.cos(a) * 0.85, c.y + 0.5 + Math.sin(a) * 0.85));
    }
    franja(anillo);
    // Marco alrededor de cada fresadora.
    for (const id of ['CNC1', 'CNC2']) {
      const { x, y } = POSICIONES[id];
      const m = 0.12;
      franja([aPantalla(x - m, y - m), aPantalla(x + 1 + m, y - m), aPantalla(x + 1 + m, y + 1 + m), aPantalla(x - m, y + 1 + m)]);
    }
  }

  /** Depósitos (D1, D2) y estaciones (S1, S2): una baldosa de la celda con su rótulo. */
  _bases() {
    const g = this.escena.add.graphics().setDepth(3);
    const bases = [['D1', POSICIONES.D1], ['D2', POSICIONES.D2], ['S1', POSICIONES.S1], ['S2', POSICIONES.S2]];
    for (const [nombre, { x, y }] of bases) {
      const rombo = [aPantalla(x, y), aPantalla(x + 1, y), aPantalla(x + 1, y + 1), aPantalla(x, y + 1)];
      g.fillStyle(COLORES.banda, 1);
      g.fillPoints(rombo, true);
      g.lineStyle(2, oscurecer(COLORES.banda, 0.35), 1);
      g.strokePoints(rombo, true);
      // El rótulo va bajo la baldosa, en el suelo, sobre un fondo oscuro semitransparente.
      const r = aPantalla(x + 0.5, y + 1.05);
      this._rotulo(r.x, r.y, nombre, true); // en Modo juego solo al pasar el mouse
    }
  }

  /** Rótulo corto con fondo oscuro semitransparente (así no se pierde sobre el suelo ni sobre otros dibujos). */
  _rotulo(x, y, contenido, tecnico = false) {
    const t = this.escena.add
      .text(x, y + 2, contenido, { fontFamily: 'Arial', fontSize: '10px', fontStyle: 'bold', color: TEXTO_HEX.texto })
      .setOrigin(0.5, 0)
      .setDepth(5);
    const fondo = this.escena.add.graphics().setDepth(4);
    fondo.fillStyle(COLORES.panel, 0.7);
    fondo.fillRoundedRect(x - t.width / 2 - 4, y, t.width + 8, t.height + 4, 3);
    if (tecnico) this.escena.registrarTecnico?.(t, fondo);
    return t;
  }

  /** Zonas de los lugares de la red: base, espera y trabajo de cada AGV, y la zona del robot. */
  _zonas() {
    const g = this.escena.add.graphics().setDepth(3);
    for (const [lugar, rotulo] of Object.entries(ZONAS)) {
      const x = Math.floor(ANCLAS[lugar][0]);
      const y = Math.floor(ANCLAS[lugar][1]);
      const rombo = [aPantalla(x, y), aPantalla(x + 1, y), aPantalla(x + 1, y + 1), aPantalla(x, y + 1)];
      g.fillStyle(COLORES.banda, 0.5);
      g.fillPoints(rombo, true);
      g.lineStyle(1.5, oscurecer(COLORES.banda, 0.2), 1);
      g.strokePoints(rombo, true);
      // Sin rótulo fijo: el nombre de la zona sale al pasar el mouse (Etiquetas.js).
      void rotulo;
    }
  }

  /** Mesa de descarga: el sprite (sección 19.17) con su sombra o, sin la imagen, la plataforma plana de 12 px con el tablero café. */
  _mesa() {
    const { x, y } = POSICIONES.MESA;
    if (this.escena.spritesListos?.mesa) {
      const m = MEDIDAS.mesa;
      const base = aPantalla(x + 0.5, y + 0.5);
      const sombra = this.escena.add.graphics().setDepth(4);
      dibujarSombra(sombra, base.x, base.y + 2, 70);
      this.mesa = imagenConContorno(this.escena, 'sprite_mesa', 'contorno_mesa', m.apoyo, m.escala);
      this.mesa.img.setPosition(base.x, base.y).setDepth(10 + x + y + 0.5);
      return;
    }
    const g = this.escena.add.graphics().setDepth(10 + x + y);
    dibujarPrisma(g, puntosPrisma(x, y, 1, 1, ALTOS.MESA), COLORES.mesa);
  }
}
