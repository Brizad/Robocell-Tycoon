// Botones de videojuego en estilo caricatura retro (docs/arte.md, sección 15): contorno grueso #1a1206, sombra abajo, cuerpo con
// bisel (claro arriba, oscuro abajo) y texto blanco con contorno. Con el mouse o con las flechas / W-S se agrandan y brillan con
// un sonido; Enter (o Espacio) los activa; con el dedo basta un toque. Solo es interfaz: no toca reglas, modelos ni el log.

export const CONTORNO = 0x1a1206;
export const CONTORNO_HEX = '#1a1206';
export const AMARILLO = 0xffc12e;
export const AMARILLO_HEX = '#ffc12e';

/** Colores de cada botón: [claro (arriba), oscuro (abajo)]. */
export const TONOS = {
  verde: [0x52d97c, 0x22a04e],
  azul: [0x5aa6f5, 0x2c66cc],
  naranja: [0xffaa45, 0xe2711c],
  gris: [0x8a94a3, 0x535c6b],
  morado: [0xb67af2, 0x7b3cc0],
  dorado: [0xffd463, 0xf0a020],
  rojo: [0xf06a6a, 0xb83232],
};

/**
 * Crea un botón caricatura centrado en (x, y).
 * @param {Phaser.Scene} escena
 * @param {{x:number, y:number, ancho:number, alto:number, texto:string, tono?:string, accion?:Function, tamano?:number,
 *   pulso?:boolean, radio?:number, colorTexto?:string, profundidad?:number}} op
 * @returns {{contenedor:Phaser.GameObjects.Container, texto:Phaser.GameObjects.Text, zona:Phaser.GameObjects.Rectangle,
 *   setFoco:(f:boolean, sonar?:boolean)=>void, activar:()=>void, setVisible:(v:boolean)=>void, ancho:number, alto:number,
 *   x:number, y:number, foco:boolean}}
 */
export function botonCaricatura(escena, op) {
  const { x, y, ancho, alto, texto, tono = 'verde', accion = () => {}, tamano = 20, pulso = false, radio = 12, colorTexto = '#ffffff' } = op;
  const [claro, oscuro] = TONOS[tono] ?? TONOS.verde;
  const c = escena.add.container(x, y);
  if (op.profundidad !== undefined) c.setDepth(op.profundidad);
  const interior = escena.add.container(0, 0);
  // Brillo de foco: aros suaves alrededor (sin filtros: barato en cualquier equipo).
  const brillo = escena.add.graphics();
  for (let i = 4; i >= 1; i--) {
    brillo.fillStyle(i > 2 ? AMARILLO : claro, 0.1 + (4 - i) * 0.05);
    brillo.fillRoundedRect(-ancho / 2 - i * 5, -alto / 2 - i * 5, ancho + i * 10, alto + i * 10 + 6, radio + i * 5);
  }
  brillo.setAlpha(0);
  const g = escena.add.graphics();
  // Sombra abajo, contorno grueso, cuerpo oscuro (el bisel de abajo) y la cara clara encima.
  g.fillStyle(CONTORNO, 0.55).fillRoundedRect(-ancho / 2 - 1, -alto / 2 + 7, ancho + 2, alto + 2, radio + 2);
  g.fillStyle(CONTORNO, 1).fillRoundedRect(-ancho / 2 - 4, -alto / 2 - 4, ancho + 8, alto + 8, radio + 4);
  g.fillStyle(oscuro, 1).fillRoundedRect(-ancho / 2, -alto / 2, ancho, alto, radio);
  g.fillStyle(claro, 1).fillRoundedRect(-ancho / 2, -alto / 2, ancho, alto - Math.max(5, alto * 0.12), radio);
  g.fillStyle(0xffffff, 0.22).fillRoundedRect(-ancho / 2 + 8, -alto / 2 + 4, ancho - 16, Math.max(5, alto * 0.18), Math.min(radio, 6));
  const t = escena.add.text(0, -Math.max(2, alto * 0.05), texto, {
    fontFamily: 'Arial Black, Arial', fontSize: `${tamano}px`, fontStyle: 'bold', color: colorTexto, align: 'center',
    stroke: CONTORNO_HEX, strokeThickness: Math.max(3, Math.round(tamano / 4.5)),
    shadow: { offsetX: 0, offsetY: 2, color: CONTORNO_HEX, blur: 0, fill: true, stroke: true },
  }).setOrigin(0.5);
  const zona = escena.add.rectangle(0, 0, ancho + 8, alto + 8, 0xffffff, 0).setInteractive({ useHandCursor: true });
  interior.add([brillo, g, t]);
  c.add([interior, zona]);
  if (pulso) escena.tweens.add({ targets: interior, scale: 1.04, duration: 760, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

  const b = {
    contenedor: c, texto: t, zona, ancho, alto, x, y, foco: false, deshabilitado: false,
    alEnfocar: null, // la navegación pone aquí quién la avisa cuando el mouse entra
    setFoco(f, sonar = false) {
      if (f === b.foco) return;
      b.foco = f;
      escena.tweens.killTweensOf(brillo);
      escena.tweens.add({ targets: c, scale: f ? 1.08 : 1, duration: 140, ease: f ? 'Back.easeOut' : 'Quad.easeOut' });
      if (f) {
        brillo.setAlpha(0.6);
        escena.tweens.add({ targets: brillo, alpha: 1, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      } else escena.tweens.add({ targets: brillo, alpha: 0, duration: 140 });
      if (f && sonar) escena.registry.get('sonidos')?.foco?.();
    },
    activar() {
      if (!c.visible || b.deshabilitado) return;
      escena.registry.get('sonidos')?.clic?.();
      escena.tweens.add({ targets: interior, scaleX: 0.94, scaleY: 0.94, duration: 70, yoyo: true });
      accion();
    },
    setVisible(v) {
      c.setVisible(v);
      zona.input && (zona.input.enabled = v);
      if (!v) b.setFoco(false);
      return b;
    },
    setTexto(s) {
      t.setText(s);
      return b;
    },
  };
  zona.on('pointerover', (p) => { if (!p?.wasTouch) b.alEnfocar ? b.alEnfocar(b) : b.setFoco(true, true); });
  zona.on('pointerout', () => { if (!b.alEnfocar) b.setFoco(false); });
  zona.on('pointerdown', () => escena.tweens.add({ targets: interior, scaleX: 0.95, scaleY: 0.95, duration: 60 }));
  zona.on('pointerup', () => {
    escena.tweens.add({ targets: interior, scaleX: 1, scaleY: 1, duration: 80 });
    b.activar();
  });
  return b;
}

/**
 * Navegación de un menú vertical: flechas arriba/abajo o W/S mueven el foco (con sonido), Enter o Espacio activan el botón
 * enfocado, y el mouse enfoca el botón que toca. Varias navegaciones pueden convivir: solo responde la que está activa.
 */
export class MenuNavegable {
  /**
   * @param {Phaser.Scene} escena
   * @param {ReturnType<typeof botonCaricatura>[]} botones De arriba a abajo.
   * @param {{activo?:() => boolean, inicial?:number}} [op]
   */
  constructor(escena, botones, { activo = () => true, inicial = 0 } = {}) {
    this.escena = escena;
    this.botones = botones;
    this.activo = activo;
    this.indice = -1;
    for (const b of botones) b.alEnfocar = (x) => this.activo() && this.enfocar(this.botones.indexOf(x), true);
    this.enfocar(inicial, false);
    this._tecla = (e) => {
      // Una tecla la atiende un solo menú: Enter en «MÁS» abre el submenú, y esa misma pulsación no debe elegir además su
      // primer botón (el submenú escucha el mismo teclado y ya está activo cuando le llega el evento).
      if (!this.activo() || e._menuAtendido) return;
      const k = e.code;
      if (k === 'ArrowUp' || k === 'KeyW') this.mover(-1);
      else if (k === 'ArrowDown' || k === 'KeyS') this.mover(1);
      else if (k === 'Enter' || k === 'NumpadEnter' || k === 'Space') this.activar();
      else return;
      e._menuAtendido = true;
    };
    escena.input.keyboard?.on('keydown', this._tecla);
  }

  /** Botones que se pueden elegir ahora (visibles). */
  get visibles() {
    return this.botones.filter((b) => b.contenedor.visible && !b.deshabilitado);
  }

  enfocar(i, sonar = false) {
    if (i < 0 || i >= this.botones.length) return;
    if (i !== this.indice) this.botones.forEach((b, k) => b.setFoco(k === i, sonar && k === i));
    this.indice = i;
  }

  mover(d) {
    const vis = this.visibles;
    if (!vis.length) return;
    const actual = vis.indexOf(this.botones[this.indice]);
    const sig = vis[(actual + d + vis.length) % vis.length];
    this.enfocar(this.botones.indexOf(sig), true);
  }

  activar() {
    this.botones[this.indice]?.activar();
  }

  /** Quita el foco de todos (al ocultar el menú); `enfocar` lo devuelve. */
  soltar() {
    this.botones.forEach((b) => b.setFoco(false));
    this.indice = -1;
  }

  destruir() {
    this.escena.input.keyboard?.off('keydown', this._tecla);
  }
}

/**
 * Placa de título dorada («CÓMO JUGAR», «¿QUÉ HAY EN TU FÁBRICA?»): centrada en x, con contorno grueso y sombra.
 * @returns {Phaser.GameObjects.Container & {texto:Phaser.GameObjects.Text, fijar:(s:string)=>void}}
 */
export function placaTitulo(escena, x, y, texto, { tamano = 26, alto = 44 } = {}) {
  const c = escena.add.container(x, y);
  const g = escena.add.graphics();
  const t = escena.add.text(0, -1, texto, {
    fontFamily: 'Arial Black, Arial', fontSize: `${tamano}px`, fontStyle: 'bold', color: CONTORNO_HEX, align: 'center',
  }).setOrigin(0.5);
  c.add([g, t]);
  c.texto = t;
  c.fijar = (s) => {
    t.setText(s);
    const ancho = t.width + 56;
    g.clear();
    g.fillStyle(CONTORNO, 0.6).fillRoundedRect(-ancho / 2, -alto / 2 + 6, ancho, alto, 12);
    g.fillStyle(CONTORNO, 1).fillRoundedRect(-ancho / 2 - 4, -alto / 2 - 4, ancho + 8, alto + 8, 14);
    g.fillStyle(0xf0a020, 1).fillRoundedRect(-ancho / 2, -alto / 2, ancho, alto, 11);
    g.fillStyle(0xffd463, 1).fillRoundedRect(-ancho / 2, -alto / 2, ancho, alto - 7, 11);
    c.ancho = ancho + 8;
  };
  c.fijar(texto);
  return c;
}

/**
 * Textura circular de una imagen (la cara de Rocío): se dibuja una vez en un canvas con un recorte redondo. Así no hace falta
 * una máscara (en Phaser 4 las máscaras son filtros). Devuelve la clave de la textura, o null si la imagen no cargó.
 */
export function texturaCircular(escena, clave, radio) {
  const nueva = `${clave}_circulo_${Math.round(radio)}`;
  if (escena.textures.exists(nueva)) return nueva;
  if (!escena.textures.exists(clave)) return null;
  try {
    const img = escena.textures.get(clave).getSourceImage();
    const lado = Math.round(radio * 2) * 2; // al doble de resolución (el lienzo lógico es 960 x 540, la cámara dibuja a 2x)
    const lienzo = escena.textures.createCanvas(nueva, lado, lado);
    const ctx = lienzo.getContext();
    ctx.save();
    ctx.beginPath();
    ctx.arc(lado / 2, lado / 2, lado / 2, 0, Math.PI * 2);
    ctx.clip();
    // La imagen (768 x 702) se recorta a la cara y los hombros: un poco más ancha que el círculo y bajada un poco.
    const ancho = lado * 1.12;
    const alto = (ancho * img.height) / img.width;
    ctx.drawImage(img, (lado - ancho) / 2, lado * 0.06 + (lado - alto) / 2, ancho, alto);
    ctx.restore();
    lienzo.refresh();
    return nueva;
  } catch {
    return null;
  }
}

/** Rocío en un marco circular dorado (su imagen tiene fondo oscuro). Sin la imagen, un círculo con su silueta dibujada. */
export function rocioCircular(escena, x, y, radio, animo = 'feliz') {
  const c = escena.add.container(x, y);
  const g = escena.add.graphics();
  g.fillStyle(CONTORNO, 0.55).fillCircle(0, 5, radio + 6);
  g.fillStyle(CONTORNO, 1).fillCircle(0, 0, radio + 6);
  g.fillStyle(AMARILLO, 1).fillCircle(0, 0, radio + 3);
  g.fillStyle(0x0d1117, 1).fillCircle(0, 0, radio - 1);
  c.add(g);
  const clave = animo === 'preocupada' ? 'rocio_preocupada' : 'rocio_feliz';
  const circulo = texturaCircular(escena, clave, radio - 1);
  if (circulo) {
    c.imagen = escena.add.image(0, 0, circulo).setDisplaySize((radio - 1) * 2, (radio - 1) * 2);
    c.add(c.imagen);
  } else {
    // Silueta: casco amarillo y cara.
    const s = escena.add.graphics();
    s.fillStyle(0xf2c9a0, 1).fillCircle(0, radio * 0.12, radio * 0.45);
    s.fillStyle(AMARILLO, 1).fillEllipse(0, -radio * 0.3, radio * 1.05, radio * 0.55);
    s.fillStyle(0x2c3e66, 1).fillRect(-radio * 0.55, radio * 0.55, radio * 1.1, radio * 0.4);
    c.add(s);
  }
  c.radio = radio;
  return c;
}

/**
 * Globo de diálogo blanco con contorno oscuro y una colita hacia un lado ('derecha' o 'izquierda' apunta a Rocío).
 * El alto se ajusta al texto (máximo `lineas`).
 */
export function globoCaricatura(escena, x, y, ancho, texto, { cola = 'derecha', tamano = 15, abajo = true } = {}) {
  const c = escena.add.container(x, y);
  const g = escena.add.graphics();
  const t = escena.add.text(14, 10, '', {
    fontFamily: 'Arial', fontSize: `${tamano}px`, fontStyle: 'bold', color: CONTORNO_HEX, wordWrap: { width: ancho - 28 }, lineSpacing: 2,
  });
  c.add([g, t]);
  c.texto = t;
  c.fijar = (s) => {
    t.setText(s);
    const alto = Math.ceil(t.height + 20);
    g.clear();
    g.fillStyle(CONTORNO, 1).fillRoundedRect(-3, -3, ancho + 6, alto + 6, 14);
    g.fillStyle(0xffffff, 1).fillRoundedRect(0, 0, ancho, alto, 12);
    const cy = Math.min(alto - 14, alto / 2);
    if (cola === 'derecha') {
      g.fillStyle(CONTORNO, 1).fillTriangle(ancho, cy - 11, ancho + 15, cy, ancho, cy + 11);
      g.fillStyle(0xffffff, 1).fillTriangle(ancho - 2, cy - 7, ancho + 9, cy, ancho - 2, cy + 7);
    } else if (cola === 'izquierda') {
      g.fillStyle(CONTORNO, 1).fillTriangle(0, cy - 11, -15, cy, 0, cy + 11);
      g.fillStyle(0xffffff, 1).fillTriangle(2, cy - 7, -9, cy, 2, cy + 7);
    }
    c.alto = alto;
    // abajo: el globo crece hacia arriba (su borde de abajo queda en y).
    if (abajo) c.y = y - alto;
  };
  c.ancho = ancho;
  c.fijar(texto);
  return c;
}
