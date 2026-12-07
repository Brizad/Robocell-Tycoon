// Brazo: base cilíndrica y dos segmentos articulados con una pinza. 56 px de alto en reposo.
// La pinza se abre o se cierra según el estado del autómata, y el brazo se extiende hacia la CNC atendida.
// Los movimientos se calculan con el reloj de simulación: duran lo mismo a x1, x2 y x4, y se frenan en pausa.
// Mientras un AGV descarga su metal (tiene la mesa y el robot), el brazo se ve girado hacia la mesa: es solo visual, el autómata
// del brazo sigue en Reposo (la ficha Robot_libre la tiene el AGV).

import { COLORES, POSICIONES, ALTOS, TIEMPOS } from '../config.js';
import { aPantalla } from '../iso/proyeccion.js';
import { oscurecer, aclarar, dibujarCilindro } from '../iso/formas.js';
import { Entidad, valorAnimado, suave } from './Entidad.js';
import { MEDIDAS, imagenConContorno, puntoSprite, siluetaSprite, dibujarSombra } from '../arte/sprites.js';

// Sprite (sección 19.17): el brazo es una imagen plana, así que «girar» es voltearlo y achicarlo a lo ancho (escala X de 1 a −1
// pasa por 0, como una vuelta sobre su eje) y se inclina un poco hacia arriba o hacia abajo según dónde esté lo que atiende.
const REPOSO = { k: 0.8, angulo: -4 };
const LARGO_PINZA = 10; // px de cada dedo de la pinza (dibujada en código)

const ALTO_BASE = 14; // px: la base cilíndrica
const ALCANCE_CELDAS = 0.9; // el brazo llega hasta nueve décimos del camino a la CNC
const ALTURA_ALCANCE = 48; // px sobre el suelo con el brazo extendido (la pinza queda sobre la CNC)
const VUELTA = 0.5; // s de simulación que dura la animación de regreso (tr_volver dura 0 s en el modelo)
const PINZA = 0.3; // s de simulación que tarda la pinza en abrirse o cerrarse

export class EntidadBrazo extends Entidad {
  constructor(escena, celda, id = 'BRAZO') {
    super(escena, celda, id, 'BRAZO');
    this.pos = POSICIONES.BRAZO;
    this.alcance = { desde: 0, hasta: 0, t0: 0, dur: 0 }; // 0 = en reposo, 1 = extendido
    this.pinza = { desde: 0, hasta: 0, t0: 0, dur: 0 }; // 0 = cerrada, 1 = abierta
    this.objetivo = null; // última CNC atendida
    this.mesa = { desde: 0, hasta: 0, t0: 0, dur: 0 }; // 0 = normal, 1 = extendido hacia la mesa (un AGV descarga)
    this._bajaAGV = celda.alCambiar((e) => {
      if (e.tipo === 'automata' && e.evento === 'iniciar_descarga') this.mesa = { desde: valorAnimado(this.mesa, e.t), hasta: 1, t0: e.t, dur: 1 };
      else if (e.tipo === 'automata' && e.evento === 'fin_descarga') this.mesa = { desde: valorAnimado(this.mesa, e.t), hasta: 0, t0: e.t, dur: 0.6 };
      else if (e.tipo === 'restaurado') {
        const k = ['AGV1', 'AGV2'].some((a) => celda.estado(a) === 'Descargando') ? 1 : 0;
        this.mesa = { desde: k, hasta: k, t0: celda.reloj.ahora, dur: 0 };
      }
    });
    this.fijarProfundidad(this.pos.x + this.pos.y + 0.5);
    this.silueta = this._silueta();
    if (escena.spritesListos?.brazo) this._crearSprite();
  }

  _crearSprite() {
    const m = MEDIDAS.brazo;
    const e = this.escena;
    this.med = m;
    this.base = aPantalla(this.pos.x + 0.5, this.pos.y + 0.5);
    this.sombra = e.add.graphics().setDepth(4);
    dibujarSombra(this.sombra, this.base.x, this.base.y + 1, 48);
    const prof = this.cuerpo.depth - 0.1;
    this.spBase = imagenConContorno(e, 'sprite_brazo_base', 'contorno_brazo_base', m.apoyo, m.escala);
    this.spBase.img.setPosition(this.base.x, this.base.y).setDepth(prof);
    this.pivote = puntoSprite(m, this.base, m.pivote.x, m.pivote.y);
    this.spBrazo = imagenConContorno(e, 'sprite_brazo_brazo', 'contorno_brazo_brazo', m.pivote, m.escala);
    this.spBrazo.img.setPosition(this.pivote.x, this.pivote.y).setDepth(prof + 0.03);
    this.resaltes = [this.spBase, this.spBrazo];
    this.silueta = siluetaSprite(m, this.base);
  }

  /** Punta de la colita de la burbuja: arriba a la derecha del brazo (no tapa a la fresadora 1, que está detrás). */
  puntoBurbuja() {
    return this.spBrazo ? { x: this.base.x + 70, y: this.base.y - 48 } : this.puntoIcono();
  }

  /** Pose hacia un punto de la pantalla: voltear (k < 0) si queda a la izquierda, achicar si queda arriba o abajo, inclinar. */
  _pose(destino) {
    const dx = destino.x - this.base.x;
    const dy = destino.y - this.base.y;
    const largo = Math.hypot(dx, dy) || 1;
    const lado = dx < 0 ? -1 : 1;
    const k = lado * Math.max(0.42, Math.abs(dx) / largo);
    const inclinacion = Math.max(-22, Math.min(22, (Math.atan2(dy, Math.abs(dx)) * 180) / Math.PI * 0.45));
    return { k, angulo: lado * inclinacion };
  }

  /** Dibujo con sprites: pose del brazo, pinza abierta o cerrada encima y la muñeca para las piezas que vuelan. */
  _actualizarSprite(t) {
    if (this.celda.atendida) this.objetivo = this.celda.atendida;
    const m = this.med;
    const r = suave(valorAnimado(this.alcance, t));
    const rm = suave(valorAnimado(this.mesa, t));
    let pose = REPOSO;
    const mezcla = (a, b, k) => ({ k: a.k + (b.k - a.k) * k, angulo: a.angulo + (b.angulo - a.angulo) * k });
    if (this.objetivo && r > 0) {
      const o = POSICIONES[this.objetivo];
      pose = mezcla(pose, this._pose(aPantalla(o.x + 0.5, o.y + 0.5)), r);
    }
    if (rm > 0) pose = mezcla(pose, this._pose(aPantalla(POSICIONES.MESA.x + 0.5, POSICIONES.MESA.y + 0.5)), rm);
    // Que nunca quede de canto del todo (escala 0): se ve una franja mínima.
    const k = Math.abs(pose.k) < 0.12 ? Math.sign(pose.k || 1) * 0.12 : pose.k;
    const img = this.spBrazo.img;
    img.setScale(m.escala * k, m.escala).setAngle(pose.angulo);
    // Muñeca en el mundo: vector del pivote a la muñeca, escalado y girado como la imagen.
    const a = (pose.angulo * Math.PI) / 180;
    const vx = (m.muneca.x - m.pivote.x) * m.escala * k;
    const vy = (m.muneca.y - m.pivote.y) * m.escala;
    const w = { x: this.pivote.x + vx * Math.cos(a) - vy * Math.sin(a), y: this.pivote.y + vx * Math.sin(a) + vy * Math.cos(a) };
    // Pinza: dos dedos hacia afuera (hacia donde mira el brazo), más cortos si el brazo está de canto.
    const lado = Math.sign(k);
    const largo = LARGO_PINZA * (0.55 + 0.45 * Math.abs(k));
    const dir = { x: Math.cos(a) * lado, y: Math.sin(a) * lado };
    const nor = { x: -dir.y, y: dir.x };
    const abre = 1.6 + 4.2 * suave(valorAnimado(this.pinza, t));
    const g = this.cuerpo;
    g.clear();
    g.fillStyle(0x1a1206, 1).fillCircle(w.x, w.y, 4.4);
    g.fillStyle(0x8a94a3, 1).fillCircle(w.x, w.y, 3);
    for (const s of [-1, 1]) {
      const raiz = { x: w.x + nor.x * s * 2, y: w.y + nor.y * s * 2 };
      const codo = { x: raiz.x + dir.x * largo * 0.45 + nor.x * s * abre, y: raiz.y + dir.y * largo * 0.45 + nor.y * s * abre };
      const punta = { x: codo.x + dir.x * largo * 0.55 - nor.x * s * abre * 0.35, y: codo.y + dir.y * largo * 0.55 - nor.y * s * abre * 0.35 };
      g.lineStyle(4.5, 0x1a1206, 1).lineBetween(raiz.x, raiz.y, codo.x, codo.y).lineBetween(codo.x, codo.y, punta.x, punta.y);
      g.lineStyle(2.5, this.hover ? 0xc9d1d9 : 0x9aa4b2, 1).lineBetween(raiz.x, raiz.y, codo.x, codo.y).lineBetween(codo.x, codo.y, punta.x, punta.y);
    }
    this._muneca = { x: w.x + dir.x * largo, y: w.y + dir.y * largo };
    this._estadoDibujado = this.automata.estado;
    this.sucia = false;
    this.redibujarIcono(t);
    this.actualizarResalte();
  }

  alCambiarEstado(e) {
    super.alCambiarEstado(e);
    const ahora = e.t;
    if (e.evento === 'mover') {
      const desde = valorAnimado(this.alcance, ahora);
      if (e.de === 'Reposo') this.alcance = { desde, hasta: 1, t0: ahora, dur: TIEMPOS.brazoLlegar };
      else this.alcance = { desde, hasta: 0, t0: ahora, dur: VUELTA };
    }
    if (e.a === 'Mandril_Abierto' || e.de === 'Mandril_Abierto') {
      const desde = valorAnimado(this.pinza, ahora);
      this.pinza = { desde, hasta: e.a === 'Mandril_Abierto' ? 1 : 0, t0: ahora, dur: PINZA };
    }
  }

  alRestaurar() {
    super.alRestaurar();
    const t = this.celda.reloj.ahora;
    const q = this.automata.estado;
    if (this.celda.atendida) this.objetivo = this.celda.atendida;
    if (q === 'Reposo') this.alcance = { desde: 0, hasta: 0, t0: t, dur: 0 };
    else if (q === 'Moviendo') this.alcance = { desde: 0, hasta: 1, t0: t, dur: TIEMPOS.brazoLlegar };
    else this.alcance = { desde: 1, hasta: 1, t0: t, dur: 0 };
    const abierta = q === 'Mandril_Abierto' ? 1 : 0;
    this.pinza = { desde: abierta, hasta: abierta, t0: t, dur: 0 };
  }

  /** Geometría del brazo en pantalla para el instante t: hombro, codo y muñeca. */
  _geometria(t) {
    if (this.celda.atendida) this.objetivo = this.celda.atendida;
    const r = suave(valorAnimado(this.alcance, t));
    const centro = { x: this.pos.x + 0.5, y: this.pos.y + 0.5 };
    const hombro = aPantalla(centro.x, centro.y, ALTO_BASE);
    const reposo = aPantalla(centro.x, centro.y, ALTOS.BRAZO);
    let muneca = reposo;
    if (this.objetivo) {
      const o = POSICIONES[this.objetivo];
      const fin = aPantalla(
        centro.x + (o.x + 0.5 - centro.x) * ALCANCE_CELDAS,
        centro.y + (o.y + 0.5 - centro.y) * ALCANCE_CELDAS,
        ALTURA_ALCANCE,
      );
      muneca = { x: reposo.x + (fin.x - reposo.x) * r, y: reposo.y + (fin.y - reposo.y) * r };
    }
    // Un AGV descarga: la muñeca va hacia la mesa.
    const rm = suave(valorAnimado(this.mesa, t));
    if (rm > 0) {
      const m = POSICIONES.MESA;
      const finMesa = aPantalla(centro.x + (m.x + 0.5 - centro.x) * 0.8, centro.y + (m.y + 0.5 - centro.y) * 0.8, 40);
      muneca = { x: muneca.x + (finMesa.x - muneca.x) * rm, y: muneca.y + (finMesa.y - muneca.y) * rm };
    }
    const codo = {
      x: (hombro.x + muneca.x) / 2,
      y: (hombro.y + muneca.y) / 2 - 12 * Math.sin(Math.PI * Math.max(r, rm)),
    };
    return { hombro, codo, muneca };
  }

  actualizar(t) {
    if (this.spBrazo) return this._actualizarSprite(t);
    const g = this.cuerpo;
    const { hombro, codo, muneca } = this._geometria(t);
    g.clear();
    const centro = { x: this.pos.x + 0.5, y: this.pos.y + 0.5 };
    dibujarCilindro(g, centro.x, centro.y, 0.3, ALTO_BASE, oscurecer(COLORES.maquina, 0.1));

    const color = this.hover ? aclarar(COLORES.maquina, 0.25) : COLORES.maquina;
    // Segmentos: una sombra más oscura debajo para dar volumen.
    g.lineStyle(8, oscurecer(color, 0.35), 1);
    g.lineBetween(hombro.x, hombro.y + 1.5, codo.x, codo.y + 1.5);
    g.lineBetween(codo.x, codo.y + 1.5, muneca.x, muneca.y + 1.5);
    g.lineStyle(6, color, 1);
    g.lineBetween(hombro.x, hombro.y, codo.x, codo.y);
    g.lineBetween(codo.x, codo.y, muneca.x, muneca.y);
    // Articulaciones.
    g.fillStyle(COLORES.robot, 1);
    for (const j of [hombro, codo, muneca]) g.fillCircle(j.x, j.y, 4);

    // Pinza: dos dedos que se separan al abrir.
    const apertura = 2 + 5 * suave(valorAnimado(this.pinza, t));
    g.lineStyle(3, oscurecer(color, 0.2), 1);
    g.lineBetween(muneca.x - apertura, muneca.y + 1, muneca.x - apertura, muneca.y + 9);
    g.lineBetween(muneca.x + apertura, muneca.y + 1, muneca.x + apertura, muneca.y + 9);

    this._muneca = muneca;
    this._estadoDibujado = this.automata.estado;
    this.sucia = false;
    this.redibujarIcono(t);
  }

  destruir() {
    for (const sp of [this.spBase, this.spBrazo]) {
      sp?.img.destroy();
      sp?.contorno?.destroy();
    }
    this.sombra?.destroy();
    this._bajaAGV();
    super.destruir();
  }

  /** El ícono queda fijo a un lado de la base, así nunca se encima con el de la CNC que el brazo atiende. */
  puntoIcono() {
    if (this.spBrazo) return { x: this.base.x + 30, y: this.base.y - 40 };
    const base = aPantalla(this.pos.x + 0.5, this.pos.y + 0.5, ALTOS.BRAZO);
    return { x: base.x + 26, y: base.y - 4 };
  }

  /** Silueta fija para detectar clics: hexágono alrededor de la base y el brazo en reposo. */
  _silueta() {
    const c = { x: this.pos.x + 0.5, y: this.pos.y + 0.5 };
    return [
      aPantalla(c.x - 0.35, c.y - 0.35, ALTOS.BRAZO + 6),
      aPantalla(c.x + 0.35, c.y - 0.35, ALTOS.BRAZO + 6),
      aPantalla(c.x + 0.35, c.y + 0.35, 0),
      aPantalla(c.x - 0.35, c.y + 0.35, 0),
    ];
  }
}
