// Brazo robot (docs/arte.md, sección 17; docs/GDD.md, sección 19.18). De brazo.webp solo se usa la BASE (las franjas negras y
// amarillas); el brazo articulado se dibuja con código en el mismo estilo caricatura: naranja con sombra más oscura, contorno negro
// grueso y articulaciones circulares grises. Hombro, codo (antebrazo telescópico) y pinza de 2 dedos, sobre una torreta que gira.
// Todo sale de los eventos reales del autómata del brazo y se anima con el reloj de simulación (respeta la pausa y la velocidad):
//  - mover (Reposo → Moviendo) y llegar: la base gira y los segmentos se estiran hasta la puerta de la fresadora atendida; el
//    viaje dura exactamente brazoLlegar s de simulación (lo que dura Moviendo en el modelo).
//  - abrir_mandril / cerrar_mandril: los dedos se abren o se cierran.
//  - cargar: un bloque gris vuela de la Entrada a la pinza y la pinza lo mete por la puerta de la fresadora.
//  - descargar: la pinza entra, toma la pieza terminada y la saca; vuelve con ella y la suelta hacia «Piezas terminadas».
//  - mover desde Mandril_Cerrado (vuelta a Reposo, tr_volver, 0 s en el modelo): se recoge a su pose inicial en 0,6 s, después
//    de terminar lo que estaba haciendo la pinza.
// Mientras un AGV descarga (tiene la mesa y el robot) el brazo se inclina hacia la mesa: es solo visual (el autómata sigue en
// Reposo; la ficha Robot_libre la tiene el AGV). Nada de esto cambia el estado: solo lee la Celda.

import { COLORES, POSICIONES, ALTOS, TIEMPOS } from '../config.js';
import { aPantalla } from '../iso/proyeccion.js';
import { oscurecer, dibujarCilindro } from '../iso/formas.js';
import { Entidad, valorAnimado, suave } from './Entidad.js';
import { MEDIDAS, imagenConContorno, siluetaSprite, dibujarSombra } from '../arte/sprites.js';
import { VOLTEAR_CNC } from './EntidadCNC.js';
import { BRAZO, proyectar, mezclarPose, diferenciaAngulo, geometriaBrazo, poseHacia, puntaPinza, COREOGRAFIA, empujeEn } from '../arte/brazoPose.js';

const NARANJA = 0xff8a1f;
const NARANJA_SOMBRA = 0xc65f08;
const NARANJA_LUZ = 0xffb562;
const GRIS = 0x8a94a3;
const GRIS_CLARO = 0xb9c2ce;
const NEGRO = 0x1a1206;
const AMARILLO = 0xffc12e;

const VUELTA = 0.6; // s de simulación que dura el regreso a Reposo (tr_volver dura 0 s en el modelo)
const PINZA = 0.3; // s de simulación que tardan los dedos en abrirse o cerrarse
const EMPUJE = 16; // px de mundo que la pinza entra por la puerta
const ELEVAR = 22; // px que sube la muñeca a mitad de un giro grande
const RAD = Math.PI / 180;
const REPOSO = { psi: -20, R: 30, Z: 34, cabeceo: 8 }; // recogido, mirando a la derecha (como el sprite original)
// Giro hacia cada fresadora: la CNC 1 está detrás (el brazo sube casi derecho) y la CNC 2 a la izquierda.
const GIRO = { CNC1: -138, CNC2: 135 };

export class EntidadBrazo extends Entidad {
  constructor(escena, celda, id = 'BRAZO') {
    super(escena, celda, id, 'BRAZO');
    this.pos = POSICIONES.BRAZO;
    this.base = aPantalla(this.pos.x + 0.5, this.pos.y + 0.5);
    this.puertas = { CNC1: this._poseFresadora('CNC1'), CNC2: this._poseFresadora('CNC2') };
    this.poseMesa = poseHacia({ x: this.base.x + 40, y: this.base.y - 30 }, this.base, 0, { cabeceo: 40 });
    // Trayecto actual entre dos poses (s de simulación). `hacia` puede ser 'CNC' (se resuelve con la CNC atendida).
    this.trayecto = { desde: REPOSO, hasta: REPOSO, t0: 0, dur: 0 };
    this.pinza = { desde: 0, hasta: 0, t0: 0, dur: 0 }; // 0 = cerrada, 1 = abierta
    this.mesa = { desde: 0, hasta: 0, t0: 0, dur: 0 }; // 0 = normal, 1 = inclinado hacia la mesa
    this.accion = null; // { tipo: 'cargar'|'descargar', cnc, t0, avisos }
    this.carga = null; // lo que lleva en la pinza: 'bloque' o 'pieza'
    this.cargaCnc = null;
    this.objetivo = null; // última CNC atendida
    this._ida = null; // mover recién pedido: la CNC atendida se lee en el siguiente cuadro (la Celda la fija después del evento)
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
    this.sombra = escena.add.graphics().setDepth(4);
    dibujarSombra(this.sombra, this.base.x, this.base.y + 1, 48);
    if (escena.spritesListos?.brazo) this._crearBase();
  }

  /** Base de brazo.webp (solo la parte de las franjas, recortada) con su contorno de selección. */
  _crearBase() {
    const m = MEDIDAS.brazo;
    this.med = m;
    this.spBase = imagenConContorno(this.escena, 'sprite_brazo_base', 'contorno_brazo_base', m.apoyo, m.escala);
    this.spBase.img.setPosition(this.base.x, this.base.y).setDepth(this.cuerpo.depth - 0.1);
    this.resaltes = [this.spBase];
    this.silueta = siluetaSprite(m, this.base);
  }

  /** Pose con la punta de la pinza en la puerta (ventana) de la fresadora, del lado que mira al brazo. */
  _poseFresadora(cnc) {
    const p = POSICIONES[cnc];
    const c = aPantalla(p.x + 0.5, p.y + 0.5);
    const m = MEDIDAS.fresadora;
    let ventana;
    if (this.escena.spritesListos?.fresadora) {
      const vx = m.ventana.reduce((s, q) => s + q[0], 0) / m.ventana.length;
      const vy = m.ventana.reduce((s, q) => s + q[1], 0) / m.ventana.length;
      ventana = { x: c.x + (vx - m.apoyo.x) * m.escala * (VOLTEAR_CNC[cnc] ? -1 : 1), y: c.y + (vy - m.apoyo.y) * m.escala };
    } else ventana = aPantalla(p.x + 0.72, p.y + 0.72, 20);
    // La punta queda en el borde de la ventana más cercano al brazo (la pinza «entra» con el empuje).
    const psi = GIRO[cnc];
    const g = proyectar(1, psi, 0);
    const largo = Math.hypot(g.x, g.y);
    const dir = { x: g.x / largo, y: g.y / largo };
    const dedo = Math.max(6, BRAZO.dedo * largo);
    const borde = cnc === 'CNC2' ? 12 : 6;
    const punta = { x: ventana.x - dir.x * borde, y: ventana.y - dir.y * borde };
    return poseHacia({ x: punta.x - dir.x * dedo, y: punta.y - dir.y * dedo }, this.base, psi, { Z: 30 });
  }

  /** Punta de la colita de la burbuja: a la derecha del brazo, sobre la mesa (no tapa la pinza ni la etiqueta de la Fresadora 1). */
  puntoBurbuja() {
    return { x: this.base.x + 95, y: this.base.y - 30 };
  }

  // ---- Eventos del autómata ----

  alCambiarEstado(e) {
    super.alCambiarEstado(e);
    const t = e.t ?? this.celda.reloj.ahora;
    if (e.evento === 'mover' && e.de === 'Reposo') {
      if (this.carga === 'pieza') this._soltarPieza(t); // aún traía una pieza: la suelta ya
      this._ida = { t0: t, dur: this.celda.tiempos?.brazoLlegar ?? TIEMPOS.brazoLlegar, desde: this._poseSin(t) };
    } else if (e.evento === 'mover') {
      // Vuelta a Reposo: después de que los dedos y la pinza terminen lo que hacían.
      const fin = Math.max(t, this.pinza.t0 + this.pinza.dur, this.accion ? this.accion.t0 + COREOGRAFIA[this.accion.tipo].fin : t);
      this._ida = null;
      this.trayecto = { desde: this._poseSin(t), hasta: REPOSO, t0: fin, dur: VUELTA };
    } else if (e.evento === 'llegar') {
      this._resolverIda();
    } else if (e.evento === 'abrir_mandril') {
      this.pinza = { desde: valorAnimado(this.pinza, t), hasta: 1, t0: t, dur: PINZA };
    } else if (e.evento === 'cerrar_mandril') {
      this.pinza = { desde: valorAnimado(this.pinza, t), hasta: 0, t0: t, dur: PINZA };
    } else if (e.evento === 'cargar' || e.evento === 'descargar') {
      this._terminarAccion(); // si quedaba una a medias (a x8), se completa ya
      this.accion = { tipo: e.evento, cnc: this.celda.atendida ?? this.objetivo, t0: t, avisos: new Set() };
      if (e.evento === 'descargar') {
        // Los dedos siguen abiertos hasta tomar la pieza y se cierran sobre ella.
        const c = COREOGRAFIA.descargar.cierra;
        this.pinza = { desde: 1, hasta: 0, t0: t + c[0], dur: c[1] - c[0] };
      }
    }
  }

  alRestaurar() {
    super.alRestaurar();
    const t = this.celda.reloj.ahora;
    const q = this.automata.estado;
    if (this.celda.atendida) this.objetivo = this.celda.atendida;
    this.accion = null;
    this.carga = null;
    this._ida = null;
    const puerta = this.objetivo ? this.puertas[this.objetivo] : REPOSO;
    if (q === 'Reposo') this.trayecto = { desde: REPOSO, hasta: REPOSO, t0: t, dur: 0 };
    else if (q === 'Moviendo') this.trayecto = { desde: REPOSO, hasta: puerta, t0: t, dur: this.celda.tiempos?.brazoLlegar ?? TIEMPOS.brazoLlegar };
    else this.trayecto = { desde: puerta, hasta: puerta, t0: t, dur: 0 };
    const abierta = q === 'Mandril_Abierto' ? 1 : 0;
    this.pinza = { desde: abierta, hasta: abierta, t0: t, dur: 0 };
  }

  /** El mover hacia una CNC ya tiene destino (la Celda fijó la CNC atendida): empieza el viaje desde la pose actual. */
  _resolverIda() {
    const ida = this._ida;
    if (!ida || !this.celda.atendida) return;
    this._ida = null;
    this.objetivo = this.celda.atendida;
    this.trayecto = { desde: ida.desde, hasta: this.puertas[this.objetivo], t0: ida.t0, dur: ida.dur };
  }

  /** Pose del trayecto en el instante t (sin la inclinación hacia la mesa). Antes de t0 sigue en `desde`. */
  _poseSin(t) {
    const tr = this.trayecto;
    if (tr.dur <= 0) return t >= tr.t0 ? tr.hasta : tr.desde;
    const k = Math.max(0, Math.min(1, (t - tr.t0) / tr.dur));
    const p = mezclarPose(tr.desde, tr.hasta, suave(k));
    // En un giro grande que pasa por delante (el brazo mira al espectador) la muñeca sube a mitad de camino: así no baja hasta
    // la etiqueta «Brazo». Hacia el fondo no sube (ahí está la etiqueta de la Fresadora 1).
    const giro = Math.min(1, Math.abs(diferenciaAngulo(tr.desde.psi, tr.hasta.psi)) / 90);
    const frente = Math.max(0, Math.cos(p.psi * RAD) + Math.sin(p.psi * RAD)) / Math.SQRT2;
    return { ...p, Z: p.Z + ELEVAR * giro * frente * Math.sin(Math.PI * k) };
  }

  /** Pose completa en t: el trayecto y, si un AGV descarga, la inclinación hacia la mesa. */
  pose(t) {
    let p = this._poseSin(t);
    const rm = suave(valorAnimado(this.mesa, t));
    if (rm > 0) p = mezclarPose(p, this.poseMesa, rm);
    return p;
  }

  // ---- Cargar y descargar: avisos a las piezas visibles ----

  /** Avanza la coreografía de la acción en curso y avisa a Piezas una sola vez por paso. */
  _avanzarAccion(t) {
    const a = this.accion;
    if (!a) return 0;
    const s = t - a.t0;
    const c = COREOGRAFIA[a.tipo];
    const piezas = this.escena.piezas;
    const una = (clave, f) => { if (!a.avisos.has(clave)) { a.avisos.add(clave); f(); } };
    if (a.tipo === 'cargar') {
      this.carga = s < c.suelta ? 'bloque' : null;
      this.cargaCnc = a.cnc;
      if (s >= c.suelta) una('dentro', () => piezas?.bloqueDentro?.(a.cnc));
    } else {
      if (s >= c.toma) {
        una('toma', () => piezas?.tomarPieza?.(a.cnc));
        this.carga = 'pieza';
        this.cargaCnc = a.cnc;
      }
    }
    if (s >= c.fin) {
      this._terminarAccion();
      return 0;
    }
    return empujeEn(a.tipo, s);
  }

  /** Completa la acción en curso (los avisos que falten salen ya). */
  _terminarAccion() {
    const a = this.accion;
    if (!a) return;
    const piezas = this.escena.piezas;
    if (a.tipo === 'cargar') {
      if (!a.avisos.has('dentro')) piezas?.bloqueDentro?.(a.cnc);
      this.carga = null;
    } else if (!a.avisos.has('toma')) {
      piezas?.tomarPieza?.(a.cnc);
      this.carga = 'pieza';
      this.cargaCnc = a.cnc;
    }
    this.accion = null;
  }

  /** De vuelta en reposo (o si sale hacia otra CNC): la pieza vuela de la pinza a «Piezas terminadas». */
  _soltarPieza(t) {
    const g = geometriaBrazo(this.pose(t), this.base);
    this.carga = null;
    this.escena.piezas?.soltarPieza?.(puntaPinza(g));
  }

  /** Dónde está el bloque que vuela de la Entrada a la pinza (0–0,35 s de cargar), o null. */
  _bloqueEnVuelo(t, geo) {
    const a = this.accion;
    if (!a || a.tipo !== 'cargar') return null;
    const k = (t - a.t0) / COREOGRAFIA.cargar.vuelo;
    if (k >= 1 || k < 0) return null;
    const desde = this.escena.piezas?.puntoEntrada?.() ?? aPantalla(6.5, 5.5, 8);
    const hasta = puntaPinza(geo);
    const s = suave(k);
    return { x: desde.x + (hasta.x - desde.x) * s, y: desde.y + (hasta.y - desde.y) * s - 26 * Math.sin(Math.PI * s) };
  }

  // ---- Dibujo ----

  actualizar(t) {
    if (this.celda.atendida) this.objetivo = this.celda.atendida;
    if (this._ida && this.celda.atendida) this._resolverIda();
    const empuje = this._avanzarAccion(t) * EMPUJE;
    // Ya en reposo con la pieza: la suelta.
    if (this.carga === 'pieza' && !this.accion && this.automata.estado === 'Reposo' && t >= this.trayecto.t0 + this.trayecto.dur) {
      this._soltarPieza(t);
    }
    const geo = geometriaBrazo(this.pose(t), this.base, empuje);
    this._geo = geo;
    const g = this.cuerpo;
    g.clear();
    const alfa = this.alfaResalte();
    if (!this.spBase) dibujarCilindro(g, this.pos.x + 0.5, this.pos.y + 0.5, 0.3, 14, oscurecer(GRIS, 0.15));
    this._torreta(g, geo, alfa);
    // Si el brazo apunta hacia el fondo (detrás de la torreta en pantalla) se dibuja igual: la torreta queda abajo.
    this._segmento(g, geo.hombro, geo.codo, 13, alfa);
    this._articulacion(g, geo.hombro, 8, alfa);
    this._segmento(g, geo.codo, geo.manga, 10, alfa);
    if (geo.ext > 0.5) this._varilla(g, geo.manga, geo.muneca, alfa);
    this._articulacion(g, geo.codo, 7, alfa);
    // Lo que lleva la pinza (entre los dedos) y luego los dedos encima.
    const abre = suave(valorAnimado(this.pinza, t));
    if (this.carga) this._carga(g, puntaPinza(geo, 0.62), this.carga, t);
    this._pinza(g, geo, abre, alfa);
    const vuelo = this._bloqueEnVuelo(t, geo);
    if (vuelo) this._carga(g, vuelo, 'bloque', t);
    this._estadoDibujado = this.automata.estado;
    this.sucia = false;
    this.redibujarIcono(t);
    this.actualizarResalte();
  }

  /** Torreta naranja sobre la base: un disco que gira con una marca hacia donde mira el brazo. */
  _torreta(g, geo, alfa) {
    const c = { x: this.base.x, y: this.base.y - BRAZO.hombro + 4 };
    const rx = 15;
    const ry = 7.5;
    if (alfa > 0) g.fillStyle(AMARILLO, alfa).fillEllipse(c.x, c.y + 2, rx * 2 + 9, ry * 2 + 13);
    g.fillStyle(NEGRO, 1).fillEllipse(c.x, c.y + 3, rx * 2 + 5, ry * 2 + 10);
    g.fillStyle(NARANJA_SOMBRA, 1).fillRect(c.x - rx, c.y, rx * 2, 6).fillEllipse(c.x, c.y + 6, rx * 2, ry * 2);
    g.fillStyle(NARANJA, 1).fillEllipse(c.x, c.y, rx * 2, ry * 2);
    // Marca del giro: una muesca oscura en el borde del disco, del lado al que apunta el brazo.
    const v = proyectar(1, geo.psi, 0);
    const l = Math.hypot(v.x, v.y) || 1;
    const u = { x: (v.x / l) * rx * 0.78, y: (v.y / l) * ry * 0.78 };
    g.fillStyle(NARANJA_SOMBRA, 1).fillCircle(c.x + u.x, c.y + u.y, 3.2);
    g.fillStyle(NARANJA_LUZ, 0.9).fillEllipse(c.x - u.x * 0.6, c.y - u.y * 0.6 - 1, 9, 3.5);
  }

  /** Segmento caricatura: contorno negro grueso, relleno naranja, sombra más oscura abajo y brillo arriba. */
  _segmento(g, a, b, ancho, alfa) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l = Math.hypot(dx, dy) || 1;
    let n = { x: -dy / l, y: dx / l };
    if (n.y < 0) n = { x: -n.x, y: -n.y }; // hacia abajo en pantalla: ahí va la sombra
    const linea = (w, color, k, desp = 0) => {
      const o = { x: n.x * desp, y: n.y * desp };
      g.lineStyle(w, color, k).lineBetween(a.x + o.x, a.y + o.y, b.x + o.x, b.y + o.y);
      g.fillStyle(color, k).fillCircle(a.x + o.x, a.y + o.y, w / 2).fillCircle(b.x + o.x, b.y + o.y, w / 2);
    };
    if (alfa > 0) linea(ancho + 11, AMARILLO, alfa);
    linea(ancho + 6, NEGRO, 1);
    linea(ancho, NARANJA, 1);
    linea(ancho * 0.38, NARANJA_SOMBRA, 1, ancho * 0.3);
    linea(2, NARANJA_LUZ, 0.9, -ancho * 0.24);
  }

  /** Parte del antebrazo que se estira: una varilla gris más delgada. */
  _varilla(g, a, b, alfa) {
    if (alfa > 0) g.lineStyle(14, AMARILLO, alfa).lineBetween(a.x, a.y, b.x, b.y);
    g.lineStyle(9, NEGRO, 1).lineBetween(a.x, a.y, b.x, b.y);
    g.lineStyle(5, GRIS_CLARO, 1).lineBetween(a.x, a.y, b.x, b.y);
  }

  /** Articulación circular gris con contorno negro y un punto oscuro al centro. */
  _articulacion(g, p, r, alfa) {
    if (alfa > 0) g.fillStyle(AMARILLO, alfa).fillCircle(p.x, p.y, r + 5);
    g.fillStyle(NEGRO, 1).fillCircle(p.x, p.y, r + 2.5);
    g.fillStyle(GRIS, 1).fillCircle(p.x, p.y, r);
    g.fillStyle(GRIS_CLARO, 1).fillCircle(p.x - r * 0.3, p.y - r * 0.3, r * 0.35);
    g.fillStyle(0x4a505c, 1).fillCircle(p.x, p.y, r * 0.38);
  }

  /** Muñeca gris y 2 dedos en forma de C que se abren (abre = 1) o se cierran (abre = 0). */
  _pinza(g, geo, abre, alfa) {
    const w = geo.muneca;
    const d = geo.dir;
    const n = geo.normal;
    const fl = geo.largoDedo;
    const dedos = [-1, 1].map((s) => {
      const raiz = { x: w.x + n.x * s * 3, y: w.y + n.y * s * 3 };
      const codo = { x: raiz.x + d.x * fl * 0.45 + n.x * s * (2 + 5 * abre), y: raiz.y + d.y * fl * 0.45 + n.y * s * (2 + 5 * abre) };
      const punta = { x: codo.x + d.x * fl * 0.55 - n.x * s * (1.5 + 2.5 * abre), y: codo.y + d.y * fl * 0.55 - n.y * s * (1.5 + 2.5 * abre) };
      return [raiz, codo, punta];
    });
    const trazo = (ancho, color, k) => {
      for (const [r, c, p] of dedos) {
        g.lineStyle(ancho, color, k).lineBetween(r.x, r.y, c.x, c.y).lineBetween(c.x, c.y, p.x, p.y);
        g.fillStyle(color, k).fillCircle(c.x, c.y, ancho / 2).fillCircle(p.x, p.y, ancho / 2);
      }
    };
    if (alfa > 0) trazo(11, AMARILLO, alfa);
    trazo(6, NEGRO, 1);
    trazo(3.2, this.hover ? GRIS_CLARO : 0x9aa4b2, 1);
    // Muñeca: bloque gris redondeado.
    if (alfa > 0) g.fillStyle(AMARILLO, alfa).fillCircle(w.x, w.y, 10);
    g.fillStyle(NEGRO, 1).fillCircle(w.x, w.y, 7.5);
    g.fillStyle(GRIS, 1).fillCircle(w.x, w.y, 5);
    g.fillStyle(GRIS_CLARO, 1).fillCircle(w.x - 1.5, w.y - 1.5, 1.8);
  }

  /** Bloque gris (en bruto) o pieza dorada que brilla, como un cubito isométrico. */
  _carga(g, p, tipo, t) {
    const lado = 6;
    const alto = 6;
    const color = tipo === 'pieza' ? COLORES.celda : COLORES.banda;
    const x = p.x;
    const y = p.y + alto / 2;
    if (tipo === 'pieza') g.fillStyle(COLORES.celda, 0.25 + 0.15 * Math.sin(t * 9)).fillCircle(x, y - alto / 2, 11);
    g.lineStyle(3, NEGRO, 1);
    const cara = (pts, c) => { g.fillStyle(c, 1).fillPoints(pts, true); g.strokePoints(pts, true); };
    cara([{ x: x - lado, y: y - alto }, { x, y: y - alto + lado / 2 }, { x, y: y + lado / 2 }, { x: x - lado, y }], oscurecer(color, 0.2));
    cara([{ x, y: y - alto + lado / 2 }, { x: x + lado, y: y - alto }, { x: x + lado, y }, { x, y: y + lado / 2 }], oscurecer(color, 0.35));
    cara([{ x, y: y - alto - lado / 2 }, { x: x + lado, y: y - alto }, { x, y: y - alto + lado / 2 }, { x: x - lado, y: y - alto }], color);
  }

  /** Segmentos del brazo en pantalla (para la revisión de que no atraviesa las etiquetas). */
  segmentosEnPantalla() {
    const g = this._geo;
    if (!g) return [];
    const punta = puntaPinza(g, 1);
    return [[g.hombro, g.codo, 13], [g.codo, g.muneca, 10], [g.muneca, punta, 12]];
  }

  destruir() {
    this.spBase?.img.destroy();
    this.spBase?.contorno?.destroy();
    this.sombra?.destroy();
    this._bajaAGV();
    super.destruir();
  }

  /** El ícono queda fijo a un lado de la base, así nunca se encima con el de la CNC que el brazo atiende. */
  puntoIcono() {
    return { x: this.base.x + 30, y: this.base.y - 40 };
  }

  /** Silueta fija para detectar clics: la base y el brazo recogido. */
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
