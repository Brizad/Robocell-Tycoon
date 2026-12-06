// Piezas visuales de la «vida de videojuego» (docs/GDD.md, sección 19.15; docs/arte.md, sección 12): las 3 imágenes generadas
// con IA (fondo del título y la Ing. Rocío feliz o preocupada), el retrato de Rocío con su marco, el logo caricatura, el fondo
// animado del título y el confeti. Las imágenes se usan SOLO en título, historia, misiones, diálogos y resultados; la partida
// sigue dibujada en código. Si una imagen no carga, todo funciona igual: el fondo queda liso y Rocío se dibuja con formas simples.

import { COLORES, TEXTO_HEX, ANCHO, ALTO } from '../config.js';
import { crearAleatorio } from '../sed/aleatorio.js';

/** Claves de textura y rutas RELATIVAS (base './' de Vite): sirven en Netlify, en un servidor local y dentro del ZIP. */
export const IMAGENES = {
  fondo_inicio: 'img/fondo_inicio.webp',
  rocio_feliz: 'img/rocio_feliz.webp',
  rocio_preocupada: 'img/rocio_preocupada.webp',
};
const PROPORCION_ROCIO = 768 / 702; // ancho / alto de los retratos
const FONDO_RETRATO = 0x10141e; // el mismo azul noche del fondo de las imágenes
const DORADO = 0xd4af37;

/** Pide las imágenes al cargador de la escena (en preload). Un error no detiene el juego: la textura simplemente no existe. */
export function cargarImagenes(escena) {
  escena.load.on('loaderror', (archivo) => {
    escena.registry.set('imagenesFallidas', [...(escena.registry.get('imagenesFallidas') ?? []), archivo?.key]);
  });
  for (const [clave, ruta] of Object.entries(IMAGENES)) escena.load.image(clave, ruta);
}

export const hayImagen = (escena, clave) => escena.textures.exists(clave);

/**
 * Retrato de Rocío con marco (esquina superior izquierda en x, y). `setAnimo('feliz'|'preocupada')` cambia la cara con un
 * fundido corto. Sin imágenes se dibuja una silueta simple (casco amarillo y overol azul).
 * @returns {Phaser.GameObjects.Container & {setAnimo:(animo:string, inmediato?:boolean)=>void, ancho:number, alto:number}}
 */
export function retrato(escena, x, y, alto, animo = 'feliz', { borde = DORADO } = {}) {
  const ancho = Math.round(alto * PROPORCION_ROCIO);
  const c = escena.add.container(x, y);
  const marco = escena.add.graphics();
  marco.fillStyle(FONDO_RETRATO, 1).fillRoundedRect(0, 0, ancho, alto, 8);
  c.add(marco);
  const caras = {};
  for (const a of ['feliz', 'preocupada']) {
    const clave = `rocio_${a}`;
    const img = hayImagen(escena, clave) ? escena.add.image(0, 0, clave).setOrigin(0).setDisplaySize(ancho, alto) : silueta(escena, ancho, alto, a);
    img.setAlpha(a === animo ? 1 : 0);
    caras[a] = img;
    c.add(img);
  }
  const borde2 = escena.add.graphics();
  borde2.lineStyle(Math.max(2, Math.round(alto / 60)), borde, 1).strokeRoundedRect(0, 0, ancho, alto, 8);
  c.add(borde2);
  c.ancho = ancho;
  c.alto = alto;
  c.animo = animo;
  c.setAnimo = (nuevo, inmediato = false) => {
    if (!caras[nuevo] || nuevo === c.animo) return;
    c.animo = nuevo;
    for (const [a, img] of Object.entries(caras)) {
      escena.tweens.killTweensOf(img);
      if (inmediato) img.setAlpha(a === nuevo ? 1 : 0);
      else escena.tweens.add({ targets: img, alpha: a === nuevo ? 1 : 0, duration: 180 });
    }
  };
  return c;
}

/** Rocío dibujada con formas (si la imagen no cargó): casco, cara, ojos y boca según el ánimo. */
function silueta(escena, ancho, alto, animo) {
  const g = escena.add.graphics();
  const cx = ancho / 2;
  const r = alto * 0.22;
  g.fillStyle(COLORES.mantenimiento, 1).fillRoundedRect(cx - r * 1.6, alto * 0.7, r * 3.2, alto * 0.3, 10); // overol
  g.fillStyle(COLORES.texto, 1).fillCircle(cx, alto * 0.5, r); // cara
  g.fillStyle(COLORES.espera, 1).fillEllipse(cx, alto * 0.33, r * 2.4, r * 1.2); // casco
  g.fillStyle(COLORES.panel, 1);
  g.fillCircle(cx - r * 0.35, alto * 0.5, r * 0.1).fillCircle(cx + r * 0.35, alto * 0.5, r * 0.1); // ojos
  g.lineStyle(Math.max(2, r * 0.08), COLORES.panel, 1);
  g.beginPath();
  if (animo === 'feliz') g.arc(cx, alto * 0.56, r * 0.35, 0.2, Math.PI - 0.2, false);
  else g.arc(cx, alto * 0.66, r * 0.3, Math.PI + 0.3, -0.3, false);
  g.strokePath();
  return g;
}

/**
 * Texto en estilo caricatura: contorno grueso oscuro, relleno en degradado (amarillo a naranja) y sombra. Con `brillo`, una
 * copia borrosa detrás que late (glow).
 */
export function textoCaricatura(escena, x, y, texto, tamano, { arriba = '#ffe14d', abajo = '#ff8a1f', brillo = true } = {}) {
  const c = escena.add.container(x, y);
  const estilo = { fontFamily: '"Arial Black", Arial, sans-serif', fontSize: `${tamano}px`, fontStyle: 'bold' };
  let halo = null;
  if (brillo) {
    halo = escena.add.text(0, 0, texto, { ...estilo, color: '#ffb000', stroke: '#ff9800', strokeThickness: Math.round(tamano / 3.5) }).setOrigin(0.5);
    halo.setShadow(0, 0, '#ff9800', Math.round(tamano / 2.5), true, true).setAlpha(0.45).setName('halo'); // copia decorativa
    escena.tweens.add({ targets: halo, alpha: 0.9, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    c.add(halo);
  }
  const t = escena.add.text(0, 0, texto, { ...estilo, color: arriba, stroke: '#1a1006', strokeThickness: Math.round(tamano / 5) }).setOrigin(0.5);
  t.setShadow(Math.round(tamano / 14), Math.round(tamano / 11), '#000000', 0, true, true);
  try {
    // Degradado vertical dentro del texto (en el canvas del texto; si el navegador no lo deja, queda el amarillo).
    const g = t.context.createLinearGradient(0, 0, 0, t.height);
    g.addColorStop(0.2, arriba);
    g.addColorStop(0.85, abajo);
    t.setFill(g);
  } catch {
    /* sin degradado */
  }
  c.add(t);
  c.texto = t;
  c.halo = halo;
  return c;
}

/**
 * Fondo animado del título (y de la historia y la pantalla final): la imagen a pantalla completa con un zoom lento, chispas en
 * las dos CNC y luces que parpadean. Las chispas y luces van en el mismo contenedor que la imagen, así siguen el zoom.
 * Sin imagen: solo el color del panel (lo pone la cámara).
 * @returns {Phaser.GameObjects.Container|null}
 */
export function fondoAnimado(escena, { chispas = true, oscuro = 0 } = {}) {
  if (!hayImagen(escena, 'fondo_inicio')) return null;
  const c = escena.add.container(ANCHO / 2, ALTO / 2).setDepth(-10);
  // La imagen es de 1920 x 1081: a 0,5 cubre 960 x 540 (y un poco más con el zoom).
  const img = escena.add.image(0, 0, 'fondo_inicio').setScale(ANCHO / 1920 + 0.002);
  c.add(img);
  // Puntos de la imagen (en coordenadas de 960 x 540, desde el centro): luces naranjas de las CNC, botones rojos y faros de los AGV.
  const p = (x, y) => ({ x: x - ANCHO / 2, y: y - ALTO / 2 });
  const luces = [
    [p(260, 160), COLORES.robot, 1300], [p(698, 160), COLORES.robot, 1700],
    [p(316, 281), COLORES.fallo, 900], [p(782, 319), COLORES.fallo, 1100],
    [p(291, 430), COLORES.espera, 2100], [p(657, 428), COLORES.espera, 1900],
  ];
  for (const [q, color, ms] of luces) {
    const halo = escena.add.circle(q.x, q.y, 11, color, 0.5).setBlendMode('ADD');
    const punto = escena.add.circle(q.x, q.y, 4, color, 1).setBlendMode('ADD');
    c.add([halo, punto]);
    escena.tweens.add({ targets: [halo, punto], alpha: 0.1, duration: ms / 2, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: ms / 3 });
  }
  if (chispas) {
    // Chispas del fresado en la punta de cada husillo: segmentos que saltan y caen, siempre con la misma semilla (sin Math.random).
    const azar = crearAleatorio(2026);
    for (const fuente of [p(216, 288), p(722, 284)]) {
      for (let i = 0; i < 12; i++) {
        const chispa = escena.add.rectangle(fuente.x, fuente.y, 3, 3, i % 3 ? COLORES.espera : COLORES.robot, 1).setBlendMode('ADD');
        c.add(chispa);
        const ang = azar.entre(-Math.PI * 0.95, -Math.PI * 0.05);
        const dist = azar.entre(18, 40);
        escena.tweens.add({
          targets: chispa,
          x: fuente.x + Math.cos(ang) * dist,
          y: fuente.y + Math.sin(ang) * dist * 0.7 + 14,
          alpha: { from: 1, to: 0 },
          scale: { from: 1.3, to: 0.4 },
          duration: azar.entre(380, 700),
          delay: azar.entre(0, 900),
          repeat: -1,
          repeatDelay: azar.entre(100, 500),
          ease: 'Quad.easeOut',
        });
      }
    }
  }
  if (oscuro > 0) c.add(escena.add.rectangle(0, 0, ANCHO + 80, ALTO + 80, 0x000000, oscuro));
  escena.tweens.add({ targets: c, scale: 1.06, duration: 16000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  return c;
}

/**
 * Confeti: rectángulos de colores que caen girando. `repetir` = sigue cayendo (pantalla final). Misma semilla siempre.
 * @returns {Phaser.GameObjects.Container}
 */
export function confeti(escena, { cantidad = 70, repetir = false, profundidad = 900, semilla = 7 } = {}) {
  const c = escena.add.container(0, 0).setDepth(profundidad);
  const azar = crearAleatorio(semilla);
  const colores = [COLORES.celda, COLORES.operacion, COLORES.espera, COLORES.fallo, COLORES.mantenimiento, COLORES.robot, COLORES.agv];
  for (let i = 0; i < cantidad; i++) {
    const x = azar.entre(20, ANCHO - 20);
    const r = escena.add.rectangle(x, azar.entre(-120, -10), azar.entre(5, 9), azar.entre(8, 14), colores[i % colores.length], 1);
    r.setAngle(azar.entre(0, 360));
    c.add(r);
    escena.tweens.add({
      targets: r,
      y: ALTO + 30,
      x: x + azar.entre(-70, 70),
      angle: r.angle + azar.entre(-540, 540),
      duration: azar.entre(1800, 3200),
      delay: azar.entre(0, repetir ? 3000 : 700),
      repeat: repetir ? -1 : 0,
      ease: 'Sine.easeIn',
      onComplete: () => r.destroy(),
    });
  }
  return c;
}

/**
 * Globo de diálogo pequeño (Rocío en la partida y en los resultados): caja redondeada con una punta hacia la izquierda.
 * Devuelve el contenedor y su texto.
 */
export function globo(escena, x, y, ancho, alto, { borde = COLORES.espera, tamano = 13 } = {}) {
  const c = escena.add.container(x, y);
  const g = escena.add.graphics();
  g.fillStyle(COLORES.panel, 0.96).fillRoundedRect(0, 0, ancho, alto, 8);
  g.lineStyle(2, borde, 1).strokeRoundedRect(0, 0, ancho, alto, 8);
  g.fillStyle(COLORES.panel, 0.96).fillTriangle(1, alto / 2 - 7, 1, alto / 2 + 7, -9, alto / 2);
  g.lineStyle(2, borde, 1).lineBetween(0, alto / 2 - 7, -9, alto / 2).lineBetween(-9, alto / 2, 0, alto / 2 + 7);
  const t = escena.add.text(12, alto / 2, '', {
    fontFamily: 'Arial', fontSize: `${tamano}px`, fontStyle: 'bold', color: TEXTO_HEX.texto, wordWrap: { width: ancho - 24 }, lineSpacing: 2,
  }).setOrigin(0, 0.5);
  c.add([g, t]);
  c.texto = t;
  return c;
}
