// Presentación de la fábrica al empezar el tutorial (docs/GDD.md, sección 19.16, punto D). La cámara de la planta se acerca a
// cada máquina en orden (fresadora 2, fresadora 1, brazo, mesa y carritos) con un aro que la resalta, y la Ing. Rocío la
// presenta en una frase. Espacio, Enter o clic avanzan; Esc salta. Mientras dura, el reloj está en pausa, el HUD y el cuadro del
// tutorial se esconden y ninguna tecla dispara eventos (Planta.juegoActivo). Solo mueve la cámara: no toca el modelo.

import { POSICIONES, ALTOS, ANCHO, ALTO } from '../config.js';
import { PRESENTACION } from '../textos.js';
import { aPantalla } from '../iso/proyeccion.js';
import { camaraLogica } from './camara.js';
import { rocioCircular, globoCaricatura, placaTitulo, AMARILLO, CONTORNO } from './botonJuego.js';

/** Zoom de la cámara para cada parada (las máquinas grandes, menos). */
const ZOOM = { CNC2: 1.9, CNC1: 1.9, BRAZO: 1.8, MESA: 2, AGV: 1.35 };
/** Radio del aro que resalta cada parada (en píxeles del mundo). */
const ARO = { CNC2: 42, CNC1: 42, BRAZO: 38, MESA: 30, AGV: 22 };
/** Punto de la pantalla (lógica) donde queda la máquina: un poco arriba del centro, sobre el globo de Rocío. */
const FOCO = { x: 480, y: 214 };
const MS_VIAJE = 650;

export class Presentacion extends Phaser.Scene {
  constructor() {
    super('Presentacion');
  }

  create() {
    camaraLogica(this);
    this.planta = this.scene.get('Planta');
    this.abierto = true;
    this.indice = -1;
    this.sonidos = this.planta.sonidos;
    const reloj = this.planta.reloj;
    this._pausaPrevia = reloj.enPausa;
    reloj.pausar();
    // El HUD y el cuadro del tutorial se esconden: solo la fábrica, Rocío y el aro.
    this._ocultas = ['HUDGeneral', 'HUDMaquina', 'Tutorial'].filter((k) => this.scene.get(k)?.sys.isActive() && this.scene.get(k).sys.settings.visible);
    for (const k of this._ocultas) this.scene.setVisible(false, k);
    this._vistaPrevia = { ...this.planta.vista };

    // Franjas de cine arriba y abajo.
    const franjas = this.add.graphics();
    franjas.fillStyle(0x000000, 0.75).fillRect(0, 0, ANCHO, 46).fillRect(0, ALTO - 112, ANCHO, 112);
    // Todo clic avanza (y no llega a la planta).
    const zona = this.add.rectangle(0, 0, ANCHO, ALTO, 0, 0).setOrigin(0).setInteractive();
    zona.on('pointerup', () => this.avanzar());

    this.placa = placaTitulo(this, ANCHO / 2, 24, PRESENTACION[0].titulo, { tamano: 20, alto: 34 });
    this.rocio = rocioCircular(this, 78, ALTO - 58, 44, 'feliz');
    this.globo = globoCaricatura(this, 140, ALTO - 96, 560, '', { cola: 'izquierda', tamano: 17, abajo: false });
    this.txtNumero = this.add.text(ANCHO - 24, ALTO - 84, '', { fontFamily: 'Arial', fontSize: '13px', fontStyle: 'bold', color: '#ffc12e' }).setOrigin(1, 0.5);
    this.add.text(ANCHO - 24, ALTO - 30, 'Espacio o clic: siguiente   ·   Esc: saltar', { fontFamily: 'Arial', fontSize: '13px', color: '#9aa6b5' }).setOrigin(1, 0.5);

    // Aro que late alrededor de la máquina (en la planta, para que siga a la cámara).
    this.aro = this.planta.add.graphics().setDepth(5000);
    this.latido = { k: 0 };
    this.tweens.add({ targets: this.latido, k: 1, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    this.input.keyboard?.on('keydown-SPACE', () => this.avanzar());
    this.input.keyboard?.on('keydown-ENTER', () => this.avanzar());
    this.input.keyboard?.on('keydown-ESC', () => this.terminar());
    this.events.once('shutdown', () => {
      this.abierto = false;
      this.aro?.destroy();
      this.input.keyboard?.removeAllListeners();
    });
    this.cameras.main.fadeIn(250);
    this._paso(0);
  }

  /** Centro (en el mundo) de cada parada. Los carritos: el punto medio de los dos. */
  centro(id) {
    if (id === 'AGV') {
      const agvs = this.planta.entidades.filter((e) => e.id.startsWith('AGV'));
      const ps = agvs.map((e) => aPantalla(e.fx, e.fy, ALTOS.AGV / 2));
      return { x: ps.reduce((s, p) => s + p.x, 0) / ps.length, y: ps.reduce((s, p) => s + p.y, 0) / ps.length, puntos: ps };
    }
    const p = POSICIONES[id];
    const alto = id === 'MESA' ? ALTOS.MESA : id === 'BRAZO' ? ALTOS.BRAZO : ALTOS.CNC;
    const c = aPantalla(p.x + 0.5, p.y + 0.5, alto / 2);
    return { x: c.x, y: c.y, puntos: [c] };
  }

  _paso(i) {
    this.indice = i;
    const parada = PRESENTACION[i];
    const c = this.centro(parada.id);
    this.parada = { ...parada, ...c };
    // Vista de la planta: la máquina queda en FOCO con el zoom de la parada (sin el límite del arrastre).
    const zoom = ZOOM[parada.id];
    const destino = { zoom, sx: c.x - ANCHO / 2 - (FOCO.x - ANCHO / 2) / zoom, sy: c.y - 270 - (FOCO.y - 270) / zoom };
    this.tweens.killTweensOf(this.planta.vista);
    this.tweens.add({ targets: this.planta.vista, ...destino, duration: MS_VIAJE, ease: 'Cubic.easeInOut', onUpdate: () => this.planta._aplicarVista() });
    this.placa.fijar(parada.titulo);
    this.globo.fijar(parada.texto);
    this.txtNumero.setText(`${i + 1} / ${PRESENTACION.length}`);
    this.tweens.add({ targets: this.rocio, y: ALTO - 66, duration: 110, yoyo: true, ease: 'Quad.easeOut' });
    this.sonidos?.voz?.();
  }

  update() {
    // Aro que late alrededor de la parada actual.
    const g = this.aro;
    if (!g || !this.parada) return;
    g.clear();
    const r = ARO[this.parada.id] * (1 + 0.12 * this.latido.k);
    for (const p of this.parada.puntos) {
      g.lineStyle(7, CONTORNO, 0.6).strokeEllipse(p.x, p.y, r * 2, r * 1.25);
      g.lineStyle(3.5, AMARILLO, 0.6 + 0.4 * this.latido.k).strokeEllipse(p.x, p.y, r * 2, r * 1.25);
    }
  }

  /** Espacio, Enter o clic: siguiente máquina (o termina). */
  avanzar() {
    if (!this.abierto) return;
    if (this.indice + 1 < PRESENTACION.length) return this._paso(this.indice + 1);
    this.terminar();
  }

  /** Fin (o Esc): la cámara vuelve a la vista de siempre, reaparecen el HUD y el tutorial, y el reloj sigue. */
  terminar() {
    if (!this.abierto) return;
    this.abierto = false;
    this.aro?.clear();
    this.planta.partida.presentacionVista = true;
    this.tweens.killTweensOf(this.planta.vista);
    const vista = this.planta.vista;
    // El tween de vuelta lo lleva la planta (esta escena se detiene ya).
    const previa = { ...this._vistaPrevia };
    this.planta.tweens.add({
      targets: vista, ...previa, duration: 450, ease: 'Cubic.easeInOut', onUpdate: () => this.planta._aplicarVista(),
      onComplete: () => { Object.assign(vista, previa); this.planta._aplicarVista(); }, // exacta (el tween deja decimales sueltos)
    });
    for (const k of this._ocultas) this.scene.setVisible(true, k);
    if (!this._pausaPrevia) this.planta.reloj.reanudar();
    this.scene.stop();
  }

  contiene() {
    return this.abierto;
  }
}
