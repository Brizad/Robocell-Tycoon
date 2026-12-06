// Panel de Markov (Fase 2, guía del Laboratorio 2, sección 5.6; diseño en docs/arte.md, sección 13.4, y GDD, sección 19.7).
// Escena superpuesta de 640 x 400 px que se abre y se cierra con M (o el botón «Markov») y NO pausa la simulación.
// En la sección 5.6 está VACÍO: las pestañas se programan en las secciones 5.7.3 y 5.7.4. No cambia reglas ni modelo.

import { COLORES, TEXTO_HEX } from '../config.js';
import { camaraLogica } from './camara.js';

export const PANEL_MARKOV = { x: 160, y: 70, ancho: 640, alto: 400 };
const PESTANAS = ['Matriz', 'Transitorio', 'Chapman-Kolmogorov', 'Largo plazo', 'Datos de la partida'];
const ESTILO = (extra = {}) => ({ fontFamily: 'Arial', fontSize: '12px', color: TEXTO_HEX.texto, ...extra });

export class PanelMarkov extends Phaser.Scene {
  constructor() {
    super('PanelMarkov');
    this.abierto = false;
  }

  create() {
    camaraLogica(this);
    this.planta = this.scene.get('Planta');
    this.abierto = true;
    const { x, y, ancho, alto } = PANEL_MARKOV;

    // El fondo atrapa los clics dentro del panel; fuera de él la planta sigue respondiendo.
    this.add.rectangle(x, y, ancho, alto, COLORES.panel, 1).setOrigin(0).setInteractive();
    const marco = this.add.graphics();
    marco.lineStyle(2, COLORES.mantenimiento, 1);
    marco.strokeRect(x, y, ancho, alto);
    this.add.text(x + 14, y + 8, 'Cadena de Markov · Herramienta CNC', ESTILO({ fontSize: '16px', fontStyle: 'bold' }));

    // Botón X de 44 px (mínimo táctil).
    const cerrar = this.add.rectangle(x + ancho - 46, y + 2, 44, 44, COLORES.banda, 0).setOrigin(0).setInteractive({ useHandCursor: true });
    const tx = this.add.text(x + ancho - 24, y + 24, 'X', ESTILO({ fontSize: '18px', fontStyle: 'bold' })).setOrigin(0.5);
    cerrar.on('pointerover', () => tx.setColor(TEXTO_HEX.espera));
    cerrar.on('pointerout', () => tx.setColor(TEXTO_HEX.texto));
    cerrar.on('pointerup', () => this.cerrar());

    // Pestañas (todavía sin contenido).
    let px = x + 10;
    for (const nombre of PESTANAS) {
      const t = this.add.text(px + 8, y + 52, nombre, ESTILO({ fontSize: '11px', color: '#8794a3' })).setDepth(1);
      const w = t.width + 16;
      this.add.rectangle(px, y + 46, w, 26, COLORES.banda, 0.45).setOrigin(0);
      px += w + 4;
    }

    this.add
      .text(x + ancho / 2, y + alto / 2 - 10, 'Panel vacío: las pestañas se programan en la sección 5.7.3 de la guía.', ESTILO({ color: '#8794a3' }))
      .setOrigin(0.5);
    this.txtK = this.add.text(x + ancho / 2, y + alto / 2 + 14, '', ESTILO({ fontStyle: 'bold', color: TEXTO_HEX.espera })).setOrigin(0.5);
    this.add.text(x + ancho / 2, y + alto - 16, 'M o Esc: cerrar · la simulación sigue corriendo', ESTILO({ fontSize: '11px', color: '#8794a3' })).setOrigin(0.5);

    this.events.once('shutdown', () => (this.abierto = false));
  }

  update() {
    this.txtK?.setText(`Paso k = ${this.planta.markov?.k ?? 0}`);
  }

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
