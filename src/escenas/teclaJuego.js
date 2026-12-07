// Teclas caricatura del HUD de la partida (docs/GDD.md, sección 19.17; mockup_partida.png): contorno grueso #1a1206, sombra abajo,
// cara con bisel (clara arriba, oscura abajo) y, si lleva, la letra de su tecla en una esquinita oscura. Al pulsarla la cara baja
// sobre su sombra (se hunde). El color sale de TONOS (botonJuego.js): brazo naranja, fresadoras verde, carritos azul, herramienta
// morado, sistema gris; gris apagado cuando no se puede usar y rojo cuando el supervisor la bloquea. Solo interfaz.

import { CONTORNO, TONOS } from './botonJuego.js';

const HUNDE = 3; // px que baja la cara al pulsar (y alto de la sombra)
const RADIO = 8;

/**
 * Crea una tecla con su esquina de arriba a la izquierda en (x, y).
 * La zona de clic (`rect`) es un rectángulo transparente aparte, en coordenadas de la pantalla: sus eventos y su `visible` son los
 * de la tecla. Lo visible va en `caja` (contenedor): `cara` es lo que se hunde.
 * @param {Phaser.Scene} escena
 * @param {{x:number, y:number, ancho:number, alto:number, tono?:string, texto?:string, letra?:string, fuente?:string,
 *   alinear?:'centro'|'izquierda', profundidad?:number}} op
 */
export function crearTecla(escena, op) {
  const { x, y, ancho, alto, tono = 'gris', texto = '', letra = '', fuente = '10px', alinear = 'centro' } = op;
  const caja = escena.add.container(x, y);
  const sombra = escena.add.graphics();
  const cara = escena.add.container(0, 0);
  const fondo = escena.add.graphics();
  const extra = escena.add.graphics(); // dibujos propios de la tecla (luz, barra de progreso, ícono)
  const conLetra = letra !== '';
  const t = escena.add
    .text(alinear === 'centro' ? ancho / 2 : 7, alinear === 'centro' ? (alto - HUNDE) / 2 + (conLetra ? 6 : 0) : 17, texto, {
      fontFamily: 'Arial', fontSize: fuente, fontStyle: 'bold', color: '#ffffff', align: alinear === 'centro' ? 'center' : 'left',
      stroke: '#1a1206', strokeThickness: 3, lineSpacing: -3,
    })
    .setOrigin(alinear === 'centro' ? 0.5 : 0, alinear === 'centro' ? 0.5 : 0);
  const chip = escena.add.graphics();
  const tLetra = escena.add.text(10, 9, letra, { fontFamily: 'Arial', fontSize: '10px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
  if (conLetra) {
    chip.fillStyle(CONTORNO, 0.78).fillRoundedRect(3, 2, 14, 14, 4);
  }
  tLetra.setVisible(conLetra);
  cara.add([fondo, extra, chip, t, tLetra]);
  caja.add([sombra, cara]);
  if (op.profundidad !== undefined) caja.setDepth(op.profundidad);
  const rect = escena.add.rectangle(x, y, ancho, alto, 0xffffff, 0).setOrigin(0).setInteractive({ useHandCursor: true });
  if (op.profundidad !== undefined) rect.setDepth(op.profundidad + 1);

  const k = {
    caja, cara, fondo, extra, rect, texto: t, letra: tLetra, chip, x, y, ancho, alto, tono, apagada: false, abajo: false,
    /** Redibuja la cara con otro tono (apagada: gris con el texto atenuado). */
    setTono(nuevo, apagada = false) {
      if (nuevo === k.tono && apagada === k.apagada && k._dibujada) return k;
      k.tono = nuevo;
      k.apagada = apagada;
      k._dibujada = true;
      const [claro, oscuro] = TONOS[nuevo] ?? TONOS.gris;
      const h = alto - HUNDE;
      sombra.clear();
      sombra.fillStyle(CONTORNO, 1).fillRoundedRect(0, HUNDE, ancho, h, RADIO);
      fondo.clear();
      fondo.fillStyle(CONTORNO, 1).fillRoundedRect(0, 0, ancho, h, RADIO);
      fondo.fillStyle(oscuro, 1).fillRoundedRect(2, 2, ancho - 4, h - 4, RADIO - 2);
      fondo.fillStyle(claro, 1).fillRoundedRect(2, 2, ancho - 4, h - 8, RADIO - 2);
      fondo.fillStyle(0xffffff, apagada ? 0.08 : 0.25).fillRoundedRect(6, 4, ancho - 12, 4, 2);
      if (apagada) fondo.fillStyle(0x161b22, 0.35).fillRoundedRect(2, 2, ancho - 4, h - 4, RADIO - 2);
      t.setAlpha(apagada ? 0.55 : 1);
      tLetra.setAlpha(apagada ? 0.6 : 1);
      return k;
    },
    /** La cara baja sobre su sombra mientras se pulsa. */
    hundir(abajo) {
      k.abajo = abajo;
      cara.setY(abajo ? HUNDE : 0);
      return k;
    },
    setVisible(v) {
      caja.setVisible(v);
      rect.setVisible(v);
      if (rect.input) rect.input.enabled = v;
      return k;
    },
    setPosition(nx, ny) {
      k.x = nx;
      k.y = ny;
      caja.setPosition(nx, ny);
      rect.setPosition(nx, ny);
      return k;
    },
  };
  k.setTono(tono);
  return k;
}

/**
 * Panel redondeado del HUD con contorno grueso y sombra, como los del menú (fondo azul noche).
 * @param {Phaser.GameObjects.Graphics} g
 */
export function panelCaricatura(g, x, y, ancho, alto, { radio = 10, fondo = 0x1d2430, alfa = 0.96 } = {}) {
  g.fillStyle(0x000000, 0.35).fillRoundedRect(x, y + 4, ancho, alto, radio);
  g.fillStyle(CONTORNO, 1).fillRoundedRect(x - 2, y - 2, ancho + 4, alto + 4, radio + 2);
  g.fillStyle(fondo, alfa).fillRoundedRect(x, y, ancho, alto, radio);
  g.fillStyle(0xffffff, 0.05).fillRoundedRect(x + 4, y + 3, ancho - 8, 5, 3);
}
