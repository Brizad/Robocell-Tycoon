// Mapa de calor de las esperas (Fase 2, guía 5.8, tecla H): sobre el piso isométrico, cada estación se tiñe de amarillo a rojo
// según el tiempo de espera acumulado que mide el Event Log (Registrador.esperasPorLugar). Solo lee el log: no cambia el modelo.

import { POSICIONES, COLORES, TEXTO_HEX } from '../config.js';
import { aPantalla } from '../iso/proyeccion.js';
import { mezclar } from '../arte/herramienta.js';

const AMARILLO = 0xe0b21b;
const ROJO = 0xc0392b;
const NOMBRE = { MESA: 'Mesa', CNC1: 'CNC 1', CNC2: 'CNC 2', S1: 'S1', S2: 'S2' };

export class MapaCalor {
  /**
   * @param {Phaser.Scene} escena Planta.
   * @param {() => import('../telemetria/registrador.js').Registrador} registrador
   */
  constructor(escena, registrador) {
    this.escena = escena;
    this.registrador = registrador;
    this.visible = false;
    this.g = escena.add.graphics().setDepth(4).setVisible(false); // encima del piso (2 y 3), debajo de las máquinas
    this.textos = Object.keys(NOMBRE).map((lugar) => {
      const { x, y } = POSICIONES[lugar];
      const c = aPantalla(x + 0.5, y + 0.5);
      return { lugar, t: escena.add.text(c.x, c.y, '', { fontFamily: 'Arial', fontSize: '10px', fontStyle: 'bold', color: TEXTO_HEX.texto, backgroundColor: '#161b22cc', padding: { x: 3, y: 1 } }).setOrigin(0.5).setDepth(1500).setVisible(false) };
    });
    this.leyenda = escena.add.text(8, 92, '', { fontFamily: 'Arial', fontSize: '11px', color: TEXTO_HEX.texto, backgroundColor: '#161b22dd', padding: { x: 6, y: 4 } })
      .setScrollFactor(0).setDepth(1500).setVisible(false);
    this._ultimo = -1;
  }

  alternar() {
    this.visible = !this.visible;
    this.g.setVisible(this.visible);
    this.leyenda.setVisible(this.visible);
    this.textos.forEach(({ t }) => t.setVisible(this.visible));
    this._ultimo = -1;
    if (this.visible) this.actualizar();
    return this.visible;
  }

  /** Redibuja si el log cambió (se llama en cada cuadro de la Planta). */
  actualizar() {
    if (!this.visible) return;
    const reg = this.registrador();
    if (!reg) return;
    const n = reg.resumen.eventos;
    if (n === this._ultimo) return;
    this._ultimo = n;
    const esperas = reg.esperasPorLugar();
    const max = Math.max(1, ...Object.keys(NOMBRE).map((l) => esperas[l] ?? 0));
    const g = this.g.clear();
    for (const { lugar, t } of this.textos) {
      const v = esperas[lugar] ?? 0;
      const k = v / max;
      const { x, y } = POSICIONES[lugar];
      const p = [aPantalla(x, y), aPantalla(x + 1, y), aPantalla(x + 1, y + 1), aPantalla(x, y + 1)];
      g.fillStyle(mezclar(AMARILLO, ROJO, k), 0.2 + 0.55 * k).fillPoints(p, true);
      g.lineStyle(2, mezclar(AMARILLO, ROJO, k), 0.9).strokePoints(p, true);
      t.setText(`${NOMBRE[lugar]}: ${Math.round(v)} s`);
    }
    this.leyenda.setText([
      'Mapa de calor (H): espera acumulada en el log',
      `Inspección (cola del inspector): ${Math.round(esperas.INSPECCION ?? 0)} s`,
      'Amarillo: poca espera · rojo: la mayor',
    ].join('\n'));
  }

  destruir() {
    this.g.destroy();
    this.leyenda.destroy();
    this.textos.forEach(({ t }) => t.destroy());
  }
}
