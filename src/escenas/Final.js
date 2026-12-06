// Pantalla final (docs/GDD.md, sección 19.15): al ganar el turno 3. «¡Turno completo!» en estilo caricatura, confeti, la
// Ing. Rocío feliz, el puntaje final y los créditos. Botones «Jugar de nuevo» y «Volver al título»; Esc vuelve al título.

import { COLORES, TEXTO_HEX, ANCHO, ALTO } from '../config.js';
import { camaraLogica } from './camara.js';
import { resaltable } from './resaltar.js';
import { fondoAnimado, textoCaricatura, retrato, globo, confeti } from './personaje.js';
import { felicitacion, CREDITOS, ROCIO } from '../textos.js';
import { empezarPartida } from './Historia.js';

const GRIS = '#8794a3';

export class Final extends Phaser.Scene {
  constructor() {
    super('Final');
  }

  /** @param {{puntaje?:number, jugador?:string}} datos */
  create(datos = {}) {
    camaraLogica(this);
    this.cameras.main.setBackgroundColor(COLORES.panel);
    this.cameras.main.fadeIn(400, 22, 27, 34);
    this._saliendo = false;
    this.sonidos = this.registry.get('sonidos');
    this.sonidos?.fanfarria();
    fondoAnimado(this, { oscuro: 0.6 });
    confeti(this, { cantidad: 80, repetir: true, profundidad: -5 }); // detrás de los paneles: nunca tapa un texto

    const titulo = textoCaricatura(this, ANCHO / 2, -80, '¡Turno completo!', 56);
    this.titulo = titulo;
    this.tweens.add({ targets: titulo, y: 70, duration: 900, ease: 'Bounce.easeOut', delay: 200 });

    // Panel del centro (felicitación y puntaje) para que se lea sobre la imagen.
    this.add.graphics().fillStyle(COLORES.panel, 0.88).fillRoundedRect(292, 136, 334, 236, 8);
    // Rocío feliz y su felicitación.
    const foto = retrato(this, -280, 136, 230, 'feliz');
    this.tweens.add({ targets: foto, x: 40, duration: 650, delay: 350, ease: 'Back.easeOut' });
    const g = globo(this, 306, 146, 300, 88, { borde: COLORES.operacion, tamano: 15 });
    g.texto.setText(felicitacion({}, datos.jugador, true));
    g.setAlpha(0);
    this.tweens.add({ targets: g, alpha: 1, delay: 900, duration: 300 });
    this.fraseRocio = g.texto.text;
    this.add.text(306, 244, `${ROCIO} · jefa de planta`, { fontFamily: 'Arial', fontSize: '11px', color: GRIS });
    this.add.text(306, 276, 'Puntaje final', { fontFamily: 'Arial', fontSize: '13px', fontStyle: 'bold', color: GRIS });
    this.txtPuntaje = this.add.text(306, 294, String(datos.puntaje ?? 0), { fontFamily: 'Arial', fontSize: '44px', fontStyle: 'bold', color: '#d4af37' });

    // Créditos a la derecha.
    const cx = 640, cy = 136, cw = 290, ch = 270;
    const marco = this.add.graphics();
    marco.fillStyle(COLORES.panel, 0.92).fillRoundedRect(cx, cy, cw, ch, 8);
    marco.lineStyle(2, COLORES.celda, 1).strokeRoundedRect(cx, cy, cw, ch, 8);
    const t = (y, texto, estilo = {}) => this.add.text(cx + 16, cy + y, texto, { fontFamily: 'Arial', fontSize: '13px', color: TEXTO_HEX.texto, wordWrap: { width: cw - 32 }, ...estilo });
    t(12, 'Créditos', { fontSize: '18px', fontStyle: 'bold', color: '#d4af37' });
    t(44, CREDITOS.integrantes.join('\n'), { fontSize: '15px', fontStyle: 'bold', lineSpacing: 3 });
    t(118, `${CREDITOS.curso}\n${CREDITOS.universidad} · ${CREDITOS.anio}`, { lineSpacing: 2 });
    t(166, CREDITOS.imagenes, { fontSize: '11px', color: GRIS });
    t(200, CREDITOS.sonido, { fontSize: '11px', color: GRIS });

    // Botones.
    const boton = (x, ancho, etiqueta, color, accion) => {
      const rect = resaltable(this.add.rectangle(x, 432, ancho, 46, color).setOrigin(0).setInteractive({ useHandCursor: true }));
      this.add.text(x + ancho / 2, 455, etiqueta, { fontFamily: 'Arial', fontSize: '16px', fontStyle: 'bold', color: TEXTO_HEX.texto }).setOrigin(0.5);
      rect.on('pointerup', accion);
      return rect;
    };
    this.botonJugar = boton(270, 200, 'Jugar de nuevo', COLORES.operacion, () => this._salir(true));
    this.botonTitulo = boton(490, 200, 'Volver al título', COLORES.banda, () => this._salir(false));
    this.add.text(ANCHO / 2, ALTO - 22, 'Esc: volver al título', { fontFamily: 'Arial', fontSize: '12px', color: GRIS }).setOrigin(0.5);
    this.input.keyboard?.on('keydown-ESC', () => this._salir(false));
    this.events.once('shutdown', () => this.input.keyboard?.removeAllListeners());
  }

  _salir(jugar) {
    if (this._saliendo) return;
    this._saliendo = true;
    this.cameras.main.fadeOut(300, 22, 27, 34);
    this.cameras.main.once('camerafadeoutcomplete', () => (jugar ? empezarPartida(this, false) : this.scene.start('Titulo')));
  }
}
