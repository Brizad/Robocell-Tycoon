// Sprites de las máquinas (docs/arte.md, sección 16): fresadora, brazo, carrito y mesa, generados con IA con fondo transparente
// (public/img/). Solo son la piel: el estado lo sigue diciendo el autómata y se dibuja ENCIMA con código (luces, brillo, pinza…).
// Si una imagen no carga, la entidad usa el dibujo en código de siempre. Phaser llega por CDN (objeto global, nunca import).

/** Rutas relativas (sirven en Netlify, en el ZIP y en una carpeta cualquiera). */
export const SPRITES = {
  fresadora: 'img/fresadora.webp',
  brazo: 'img/brazo.webp',
  carrito: 'img/carrito.webp',
  mesa: 'img/mesa.webp',
};

/**
 * Medidas de cada sprite en píxeles del archivo. `apoyo` es el punto que va en el centro de la celda, en el suelo; `escala`
 * lleva el sprite a la rejilla isométrica (una celda mide 64 px de ancho).
 */
export const MEDIDAS = {
  fresadora: {
    apoyo: { x: 262, y: 436 },
    escala: 0.21,
    // Torre de luz (de arriba abajo: rojo, amarillo, verde) y ventana del frente.
    luces: { fallo: { x: 339, y: 56 }, espera: { x: 339, y: 79 }, operacion: { x: 339, y: 102 } },
    radioLuz: 11,
    ventana: [[207, 238], [341, 238], [341, 390], [207, 390]],
    husillo: { x: 268, y: 338 },
    humo: { x: 226, y: 96 },
    techo: { x: 262, y: 70 }, // arriba al centro (burbujas e íconos)
    silueta: [[339, 40], [452, 150], [452, 335], [440, 445], [185, 500], [80, 435], [80, 190], [140, 105]],
  },
  brazo: {
    apoyo: { x: 215, y: 392 },
    escala: 0.23,
    pivote: { x: 215, y: 328 }, // el brazo gira y se voltea alrededor de este punto (sobre la base)
    corteBase: 318, // la base es la parte de abajo de esta fila
    corteBrazo: 336, // el brazo es la parte de arriba de esta fila (el traslape tapa la costura)
    torreta: [165, 265], // en el traslape solo queda la torreta del brazo
    pinza: [[364, 100], [470, 100], [470, 270], [336, 270], [336, 222], [364, 204]], // se borra: la pinza se dibuja en código
    muneca: { x: 352, y: 168 }, // de aquí sale la pinza
    silueta: [[175, 40], [365, 110], [365, 230], [300, 330], [300, 425], [130, 425], [110, 110]],
  },
  carrito: {
    apoyo: { x: 282, y: 352 },
    escala: 0.15,
    caja: [[126, 100], [300, 0], [444, 78], [432, 192], [250, 274], [142, 218]],
    cubierta: [[134, 208], [298, 126], [440, 186], [264, 278]],
    silueta: [[300, 5], [450, 80], [455, 300], [300, 420], [105, 340], [100, 220], [130, 100]],
  },
  mesa: {
    apoyo: { x: 254, y: 360 },
    escala: 0.15,
    silueta: [[360, 5], [505, 100], [495, 330], [160, 470], [10, 380], [5, 180]],
  },
};

const CONTORNO = 0x1a1206;

/** Pide los sprites al cargador (en preload). Un error no detiene el juego: la textura simplemente no existe. */
export function cargarSprites(escena) {
  for (const [clave, ruta] of Object.entries(SPRITES)) escena.load.image(`sprite_${clave}`, ruta);
}

export const haySprite = (escena, clave) => escena.textures.exists(`sprite_${clave}`);

/** Lienzo del tamaño del sprite con una copia (las texturas derivadas comparten coordenadas con la original). */
function lienzo(escena, clave, fuente, dibujar) {
  if (escena.textures.exists(clave)) return true;
  if (!escena.textures.exists(fuente)) return false;
  try {
    const img = escena.textures.get(fuente).getSourceImage();
    const t = escena.textures.createCanvas(clave, img.width, img.height);
    const ctx = t.getContext();
    ctx.drawImage(img, 0, 0);
    dibujar(ctx, img);
    t.refresh();
    return true;
  } catch {
    return false;
  }
}

const poligono = (ctx, puntos) => {
  ctx.beginPath();
  puntos.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
};

/**
 * Anillo blanco alrededor de la silueta de una textura (se tiñe con setTint): el contorno de selección o el brillo de la alerta.
 * `grosor` en píxeles del archivo; con `suave` el anillo se desvanece hacia afuera.
 */
function anillo(escena, clave, fuente, grosor, suave = false) {
  if (escena.textures.exists(clave)) return true;
  if (!escena.textures.exists(fuente)) return false;
  try {
    const img = escena.textures.get(fuente).getSourceImage();
    const t = escena.textures.createCanvas(clave, img.width + 2 * grosor, img.height + 2 * grosor);
    const ctx = t.getContext();
    const radios = suave ? [grosor, grosor * 0.7, grosor * 0.4] : [grosor, grosor * 0.5];
    for (const r of radios) {
      ctx.globalAlpha = suave ? 0.4 : 1;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        ctx.drawImage(img, grosor + Math.cos(a) * r, grosor + Math.sin(a) * r);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, t.width, t.height);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.drawImage(img, grosor, grosor);
    ctx.globalCompositeOperation = 'source-over';
    t.refresh();
    t.grosor = grosor;
    return true;
  } catch {
    return false;
  }
}

/**
 * Crea una sola vez las texturas derivadas: el brazo sin la pinza y su base por separado, el carrito vacío y su caja, y los
 * contornos. Devuelve qué sprites se pueden usar.
 */
export function prepararSprites(escena) {
  const listo = {};
  const b = MEDIDAS.brazo;
  listo.brazo =
    haySprite(escena, 'brazo') &&
    lienzo(escena, 'sprite_brazo_base', 'sprite_brazo', (ctx, img) => ctx.clearRect(0, 0, img.width, b.corteBase)) &&
    lienzo(escena, 'sprite_brazo_brazo', 'sprite_brazo', (ctx, img) => {
      ctx.clearRect(0, b.corteBrazo, img.width, img.height);
      ctx.clearRect(0, b.corteBase, b.torreta[0], b.corteBrazo - b.corteBase);
      ctx.clearRect(b.torreta[1], b.corteBase, img.width, b.corteBrazo - b.corteBase);
      ctx.globalCompositeOperation = 'destination-out';
      poligono(ctx, b.pinza);
      ctx.fill();
    });
  const c = MEDIDAS.carrito;
  listo.carrito =
    haySprite(escena, 'carrito') &&
    lienzo(escena, 'sprite_carrito_vacio', 'sprite_carrito', (ctx) => {
      ctx.globalCompositeOperation = 'destination-out';
      poligono(ctx, c.caja);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      // Cubierta plana del chasis donde iba la caja.
      poligono(ctx, c.cubierta);
      ctx.fillStyle = '#4a505c';
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#1a1206';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(160, 212);
      ctx.lineTo(298, 144);
      ctx.lineTo(414, 194);
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#6e7682';
      ctx.stroke();
    }) &&
    lienzo(escena, 'sprite_carrito_caja', 'sprite_carrito', (ctx) => {
      ctx.globalCompositeOperation = 'destination-in';
      poligono(ctx, c.caja);
      ctx.fill();
    });
  listo.fresadora = haySprite(escena, 'fresadora');
  listo.mesa = haySprite(escena, 'mesa');
  // Contornos de unos 3 px en pantalla (y el brillo suave de la alerta de vibración, de unos 8 px).
  const grosor = (clave) => Math.round(3 / MEDIDAS[clave].escala);
  if (listo.fresadora) {
    anillo(escena, 'contorno_fresadora', 'sprite_fresadora', grosor('fresadora'));
    anillo(escena, 'brillo_fresadora', 'sprite_fresadora', Math.round(8 / MEDIDAS.fresadora.escala), true);
  }
  if (listo.brazo) {
    anillo(escena, 'contorno_brazo_base', 'sprite_brazo_base', grosor('brazo'));
    anillo(escena, 'contorno_brazo_brazo', 'sprite_brazo_brazo', grosor('brazo'));
  }
  if (listo.carrito) {
    anillo(escena, 'contorno_carrito', 'sprite_carrito', grosor('carrito'));
    anillo(escena, 'contorno_carrito_vacio', 'sprite_carrito_vacio', grosor('carrito'));
  }
  if (listo.mesa) anillo(escena, 'contorno_mesa', 'sprite_mesa', grosor('mesa'));
  return listo;
}

/**
 * Imagen de un sprite con su origen en el punto `ancla` (píxeles del archivo) y su contorno, que la sigue con `sincronizar()`.
 * @returns {{img: Phaser.GameObjects.Image, contorno: Phaser.GameObjects.Image|null, sincronizar: Function, textura: Function}}
 */
export function imagenConContorno(escena, textura, contorno, ancla, escala) {
  const fuente = escena.textures.get(textura).getSourceImage();
  const img = escena.add.image(0, 0, textura).setOrigin(ancla.x / fuente.width, ancla.y / fuente.height).setScale(escala);
  let anillo = null;
  const colocarAnillo = (clave) => {
    if (!clave || !escena.textures.exists(clave)) return;
    const t = escena.textures.get(clave);
    const g = t.grosor ?? Math.round((t.getSourceImage().width - fuente.width) / 2);
    const w = fuente.width + 2 * g;
    const h = fuente.height + 2 * g;
    if (!anillo) anillo = escena.add.image(0, 0, clave).setVisible(false);
    else anillo.setTexture(clave);
    anillo.setOrigin((ancla.x + g) / w, (ancla.y + g) / h);
  };
  colocarAnillo(contorno);
  const r = {
    img,
    get contorno() { return anillo; },
    /** El contorno copia posición, escala, giro y profundidad (un poco encima). */
    sincronizar() {
      if (!anillo) return;
      anillo.setPosition(img.x, img.y).setScale(img.scaleX, img.scaleY).setAngle(img.angle).setDepth(img.depth + 0.02);
    },
    /** Cambia la textura (carrito con o sin caja) sin mover el punto de apoyo. */
    textura(clave, claveContorno) {
      if (img.texture.key === clave) return;
      img.setTexture(clave);
      colocarAnillo(claveContorno);
    },
  };
  return r;
}

/** Solo el anillo de una textura (el brillo de la alerta de vibración), con el mismo punto de apoyo que el sprite. */
export function imagenAnillo(escena, clave, fuente, ancla) {
  const f = escena.textures.get(fuente).getSourceImage();
  const t = escena.textures.get(clave);
  const g = t.grosor ?? Math.round((t.getSourceImage().width - f.width) / 2);
  return escena.add.image(0, 0, clave).setOrigin((ancla.x + g) / (f.width + 2 * g), (ancla.y + g) / (f.height + 2 * g));
}

/** Punto del sprite (píxeles del archivo) en el mundo, para una imagen colocada con su apoyo en `base`. */
export function puntoSprite(med, base, x, y, voltear = false, escala = med.escala) {
  return { x: base.x + (x - med.apoyo.x) * escala * (voltear ? -1 : 1), y: base.y + (y - med.apoyo.y) * escala };
}

/** Silueta para los clics (el primer punto es el de arriba: lo usa la flecha del tutorial). */
export function siluetaSprite(med, base, voltear = false) {
  return med.silueta.map(([x, y]) => puntoSprite(med, base, x, y, voltear));
}

/** Sombra suave en el suelo: elipse oscura aplanada (2:1, como la rejilla). */
export function dibujarSombra(g, x, y, ancho) {
  g.fillStyle(0x000000, 0.18).fillEllipse(x, y, ancho * 1.25, ancho * 0.62);
  g.fillStyle(0x000000, 0.28).fillEllipse(x, y, ancho, ancho * 0.5);
}

export { CONTORNO };
