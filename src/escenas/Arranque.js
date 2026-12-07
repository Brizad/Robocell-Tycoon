// Escena de arranque: carga las 3 imágenes del título y de la Ing. Rocío y los 4 sprites de las máquinas, crea los servicios compartidos (reloj y aleatorio)
// y pasa al título. Las imágenes (generadas con IA) se usan en el título, la historia, las misiones, los diálogos y los
// resultados (docs/GDD.md, sección 19.15) y, desde la sección 19.17, como piel de las máquinas en la partida. Si una no carga, el juego sigue sin ella.

import { COLORES, TEXTO_HEX, ANCHO, ALTO, SEMILLA, VELOCIDADES } from '../config.js';
import { Reloj } from '../sed/reloj.js';
import { crearAleatorio } from '../sed/aleatorio.js';
import { Partida } from '../sed/partida.js';
import { Sonidos } from '../audio/sonidos.js';
import { camaraLogica } from './camara.js';
import { cargarImagenes } from './personaje.js';
import { cargarSprites } from '../arte/sprites.js';

export class Arranque extends Phaser.Scene {
  constructor() {
    super('Arranque');
  }

  preload() {
    camaraLogica(this);
    this.cameras.main.setBackgroundColor(COLORES.panel);
    const texto = this.add.text(ANCHO / 2, ALTO / 2 - 18, 'Cargando…', { fontFamily: 'Arial', fontSize: '20px', color: TEXTO_HEX.texto }).setOrigin(0.5);
    const barra = this.add.rectangle(ANCHO / 2 - 120, ALTO / 2 + 14, 0, 8, COLORES.celda).setOrigin(0, 0.5);
    this.add.rectangle(ANCHO / 2, ALTO / 2 + 14, 240, 8).setStrokeStyle(1, COLORES.banda);
    this.load.on('progress', (f) => { barra.width = 240 * f; });
    this.load.once('complete', () => texto.setText('¡Listo!'));
    cargarImagenes(this);
    cargarSprites(this); // fresadora, brazo, carrito y mesa (sección 16 de docs/arte.md)
  }

  create() {
    // Servicios compartidos por todas las escenas (se guardan en el registro del juego).
    this.registry.set('reloj', new Reloj({ velocidades: VELOCIDADES }));
    this.registry.set('aleatorio', crearAleatorio(SEMILLA));
    this.registry.set('partida', new Partida()); // turno, puntaje acumulado y logros de toda la partida
    this.registry.set('sonidos', new Sonidos());
    this.scene.start('Titulo');
  }
}
