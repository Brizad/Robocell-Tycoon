// Zona de alertas del HUD general: abajo a la derecha, sobre la barra de teclas (ZONAS.alertas; docs/arte.md, secciones 8 y 16).
// Muestra los últimos avisos del núcleo (falla del husillo, puntos de la reparación, ayuda...). Cada aviso guarda dos textos: el
// simple (Modo juego) y el formal (Modo análisis); se dibuja el del modo actual (docs/GDD.md, sección 19.13).

import { TEXTO_HEX } from '../config.js';
import { textoAlerta } from '../textos.js';
import { MODO_ANALISIS } from '../vista.js';
import { ZONAS } from '../disposicion.js';

const ZONA = ZONAS.alertas;
const LINEAS = 4;
const DURACION = 9000; // ms de reloj de pared que dura cada aviso en pantalla

export class Alertas {
  /**
   * @param {Phaser.Scene} escena
   * @param {import('../sed/celda.js').Celda} celda
   * @param {() => string} [modo] Modo de vista actual ('juego' o 'analisis').
   */
  constructor(escena, celda, modo = () => MODO_ANALISIS) {
    this.escena = escena;
    this.celda = celda;
    this.modo = modo;
    this.avisos = []; // {texto, color, hasta}
    this.fondo = escena.add.graphics().setDepth(90).setScrollFactor(0);
    this.textos = [];
    for (let i = 0; i < LINEAS; i++) {
      this.textos.push(
        escena.add
          .text(ZONA.x + 8, ZONA.y + 5 + i * 19, '', { fontFamily: 'Arial', fontSize: '12px', color: TEXTO_HEX.texto })
          .setDepth(91)
          .setScrollFactor(0),
      );
    }
    this.vacio = escena.add
      .text(ZONA.x + 8, ZONA.y + ZONA.alto - 20, 'Sin alertas', { fontFamily: 'Arial', fontSize: '11px', color: '#566170' })
      .setDepth(91)
      .setScrollFactor(0);
    this._lineas = -1;
    this._baja = celda.alCambiar((e) => this._alEvento(e));
  }

  /** Agrega un aviso. texto: una frase (igual en los dos modos) o {juego, analisis}. color: 'texto', 'espera', 'fallo' u 'operacion'. */
  avisar(texto, color = 'texto') {
    const textos = typeof texto === 'string' ? { juego: texto, analisis: texto } : texto;
    this.avisos.push({ textos, color: TEXTO_HEX[color] ?? TEXTO_HEX.texto, hasta: this.escena.time.now + DURACION });
    if (this.avisos.length > LINEAS) this.avisos.shift();
  }

  _alEvento(e) {
    const a = textoAlerta(e, this.celda);
    if (a) this.avisar(a, a.color);
  }

  /**
   * Sección 19.18: mientras el panel de una máquina está abierto, las alertas quedarían debajo de él (misma esquina). Se esconden
   * y vuelven al cerrarlo; los avisos siguen corriendo su tiempo.
   */
  setOculta(v) {
    if (v === !!this.oculta) return;
    this.oculta = v;
    this._lineas = -1;
    this.fondo.setVisible(!v);
    this.textos.forEach((t) => t.setVisible(!v));
    if (v) this.vacio.setVisible(false);
  }

  /** Por cuadro: quita los avisos vencidos y dibuja el resto. */
  actualizar() {
    const ahora = this.escena.time.now;
    this.avisos = this.avisos.filter((a) => a.hasta > ahora);
    if (this.oculta) return;
    const clave = this.modo() === MODO_ANALISIS ? 'analisis' : 'juego';
    this._ajustarFondo(this.avisos.length, clave);
    this.textos.forEach((t, i) => {
      const a = this.avisos[i];
      // Modo juego (sección 19.16): nombres sencillos, con la sigla solo la primera vez en la pantalla (la del HUD).
      if (a && clave === 'juego') a.sencillo ??= this.escena.siglas ? this.escena.siglas.texto(a.textos.juego) : a.textos.juego;
      const nuevo = a ? (clave === 'juego' ? a.sencillo : a.textos.analisis) : '';
      if (t.text !== nuevo) {
        // Una línea larga baja a 11 px para no salirse de la zona de alertas.
        t.setFontSize(12).setText(nuevo);
        if (t.width > ZONA.ancho - 16) t.setFontSize(11);
      }
      if (a) t.setColor(a.color);
    });
  }

  /** Sin avisos la zona es un recuadro pequeño con "Sin alertas"; con avisos crece lo justo hacia arriba. */
  _ajustarFondo(n, modo = 'analisis') {
    if (`${n}|${modo}` === this._lineas) return;
    this._lineas = `${n}|${modo}`;
    const alto = n === 0 ? 24 : 10 + n * 19;
    const ancho = n === 0 ? 90 : ZONA.ancho;
    const y0 = ZONA.y + ZONA.alto - alto;
    this.fondo.clear();
    // Sección 19.17: en Modo juego, sin avisos no se dibuja nada (la planta queda libre); con avisos, un panel redondeado.
    const vacioOculto = n === 0 && modo === 'juego';
    if (!vacioOculto) {
      this.fondo.fillStyle(0x000000, 0.3).fillRoundedRect(ZONA.x, y0 + 3, ancho, alto, 8);
      this.fondo.fillStyle(0x1a1206, 1).fillRoundedRect(ZONA.x - 2, y0 - 2, ancho + 4, alto + 4, 9);
      this.fondo.fillStyle(0x1d2430, n === 0 ? 0.7 : 0.95).fillRoundedRect(ZONA.x, y0, ancho, alto, 8);
    }
    this.vacio.setVisible(n === 0 && !vacioOculto).setPosition(ZONA.x + 8, y0 + 5);
    this.textos.forEach((t, i) => t.setPosition(ZONA.x + 8, y0 + 5 + i * 19));
  }

  destruir() {
    this._baja();
    this.fondo.destroy();
    this.vacio.destroy();
    this.textos.forEach((t) => t.destroy());
  }
}
