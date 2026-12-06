// Historia de introducción (docs/GDD.md, sección 19.15): la Ing. Rocío, jefa de planta, entra deslizándose y cuenta en 5 frases
// de qué se trata la celda. El texto sale letra por letra con una voz suave y la cara cambia entre feliz y preocupada.
// Sale sola la primera vez de cada jugador (al pulsar Jugar o Tutorial); después, con el botón «Ver historia» del título.
// Espacio, Enter o clic: completa la frase o pasa a la siguiente. Esc: salta toda la historia.

import { COLORES, TEXTO_HEX, ANCHO, ALTO } from '../config.js';
import { Partida } from '../sed/partida.js';
import { camaraLogica } from './camara.js';
import { fondoAnimado, retrato } from './personaje.js';
import { historia, ROCIO } from '../textos.js';
import { jugadorActual, marcarHistoria } from '../guardado.js';
import { Siglas } from '../nombres.js';

/** Milisegundos por letra del texto. */
export const MS_POR_LETRA = 28;

/** Empieza una partida nueva (normal o tutorial) y abre la planta. La usan el título y el final de la historia. */
export function empezarPartida(escena, tutorial) {
  escena.registry.set('partida', new Partida({ tutorial }));
  escena.scene.start('Planta');
}

const CAJA = { x: 400, y: 292, ancho: 530, alto: 168 };

export class Historia extends Phaser.Scene {
  constructor() {
    super('Historia');
  }

  /** @param {{siguiente?: 'jugar'|'tutorial'|null}} datos Qué viene después: la partida, el tutorial o el título. */
  create(datos = {}) {
    camaraLogica(this);
    this.cameras.main.setBackgroundColor(COLORES.panel);
    this.cameras.main.fadeIn(350, 22, 27, 34);
    this.siguiente = datos.siguiente ?? null;
    this.sonidos = this.registry.get('sonidos');
    this.jugador = jugadorActual() ?? '';
    // Nombres sencillos (sección 19.16): «2 fresadoras (CNC)», «Los carritos (AGV)»: la sigla solo la primera vez.
    const siglas = new Siglas();
    this.lineas = historia(this.jugador).map((l) => ({ ...l, texto: siglas.texto(l.texto) }));
    this.indice = -1;
    this.terminada = false;

    fondoAnimado(this, { oscuro: 0.55 });
    // Rocío entra deslizándose desde la izquierda.
    this.rocio = retrato(this, -400, 96, 330, this.lineas[0].animo);
    this.tweens.add({ targets: this.rocio, x: 34, duration: 650, ease: 'Back.easeOut' });

    // Cuadro de diálogo con el nombre de Rocío y el número de frase.
    const g = this.add.graphics();
    g.fillStyle(COLORES.panel, 0.95).fillRoundedRect(CAJA.x, CAJA.y, CAJA.ancho, CAJA.alto, 10);
    g.lineStyle(3, COLORES.celda, 1).strokeRoundedRect(CAJA.x, CAJA.y, CAJA.ancho, CAJA.alto, 10);
    g.fillStyle(COLORES.celda, 1).fillRoundedRect(CAJA.x + 18, CAJA.y - 16, 150, 30, 6);
    this.add.text(CAJA.x + 93, CAJA.y - 1, ROCIO, { fontFamily: 'Arial', fontSize: '16px', fontStyle: 'bold', color: '#1a1006' }).setOrigin(0.5);
    this.txtNumero = this.add.text(CAJA.x + CAJA.ancho - 14, CAJA.y + 10, '', { fontFamily: 'Arial', fontSize: '12px', color: '#8794a3' }).setOrigin(1, 0);
    this.txt = this.add.text(CAJA.x + 22, CAJA.y + 30, '', {
      fontFamily: 'Arial', fontSize: '21px', fontStyle: 'bold', color: TEXTO_HEX.texto, wordWrap: { width: CAJA.ancho - 44 }, lineSpacing: 6,
    });
    // Flechita que late cuando la frase ya está completa.
    this.flecha = this.add.text(CAJA.x + CAJA.ancho - 18, CAJA.y + CAJA.alto - 12, '▼', { fontFamily: 'Arial', fontSize: '16px', color: TEXTO_HEX.espera }).setOrigin(1, 1).setVisible(false);
    this.tweens.add({ targets: this.flecha, y: CAJA.y + CAJA.alto - 6, duration: 380, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.add.text(ANCHO - 30, ALTO - 30, 'Espacio o clic: siguiente   ·   Esc: saltar la historia', { fontFamily: 'Arial', fontSize: '13px', color: '#8794a3' }).setOrigin(1, 0.5);

    this.input.keyboard?.on('keydown-SPACE', () => this.avanzar());
    this.input.keyboard?.on('keydown-ENTER', () => this.avanzar());
    this.input.keyboard?.on('keydown-ESC', () => this.terminar());
    this.input.on('pointerup', () => this.avanzar());
    this.events.once('shutdown', () => this.input.keyboard?.removeAllListeners());
    this.time.delayedCall(450, () => this._linea(0));
  }

  /** Muestra la frase i letra por letra (con la voz) y pone la cara que le toca. */
  _linea(i) {
    this.indice = i;
    const { animo, texto } = this.lineas[i];
    this.rocio.setAnimo(animo);
    // Un saltito al cambiar de frase.
    this.tweens.add({ targets: this.rocio, y: 88, duration: 110, yoyo: true, ease: 'Quad.easeOut' });
    this.txtNumero.setText(`${i + 1} / ${this.lineas.length}`);
    this.flecha.setVisible(false);
    this.completo = texto;
    this.letras = 0;
    this.txt.setText('');
    this.escribiendo?.remove();
    this.escribiendo = this.time.addEvent({
      delay: MS_POR_LETRA,
      repeat: texto.length - 1,
      callback: () => {
        this.letras++;
        this.txt.setText(texto.slice(0, this.letras));
        const letra = texto[this.letras - 1];
        if (this.letras % 2 === 1 && /\p{L}/u.test(letra)) this.sonidos?.voz();
        if (this.letras >= texto.length) this._fraseCompleta();
      },
    });
  }

  _fraseCompleta() {
    this.escribiendo?.remove();
    this.escribiendo = null;
    this.txt.setText(this.completo);
    this.flecha.setVisible(true);
  }

  /** Espacio, Enter o clic: si la frase se está escribiendo, la completa; si no, pasa a la siguiente (o termina). */
  avanzar() {
    if (this.terminada || this.indice < 0) return;
    if (this.escribiendo) return this._fraseCompleta();
    if (this.indice + 1 < this.lineas.length) return this._linea(this.indice + 1);
    this.terminar();
  }

  /** Fin (o Esc): queda anotado que el jugador ya la vio y sigue con la partida, el tutorial o el título. */
  terminar() {
    if (this.terminada) return;
    this.terminada = true;
    this.escribiendo?.remove();
    if (this.jugador) marcarHistoria(this.jugador);
    this.tweens.add({ targets: this.rocio, x: -420, duration: 350, ease: 'Back.easeIn' });
    this.cameras.main.fadeOut(400, 22, 27, 34);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      if (this.siguiente) empezarPartida(this, this.siguiente === 'tutorial');
      else this.scene.start('Titulo');
    });
  }
}
