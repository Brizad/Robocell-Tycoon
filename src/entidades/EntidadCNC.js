// CNC: prisma de 1 x 1 celda y 40 px de alto, con ventana en la cara frontal y husillo arriba.
// El color del estado se ve en la ventana; el ícono del estado flota sobre la máquina.
// Al empezar a fresar la puerta se cierra sobre la ventana (y se abre al terminar o fallar): solo muestra el estado del autómata.
// Fase 2 (docs/arte.md 13.2 y guía 5.8): a la derecha del ícono de estado, el círculo de la herramienta (cadena de Markov) con
// tween de color de 300 ms y etiqueta flotante al cambiar, halo naranja en Alerta_Vibracion y chispas magenta en Ruptura.

import { COLORES, POSICIONES, ALTOS } from '../config.js';
import { aPantalla } from '../iso/proyeccion.js';
import { oscurecer, aclarar, puntosPrisma, dibujarPrisma, siluetaPrisma } from '../iso/formas.js';
import { Entidad, valorAnimado, suave } from './Entidad.js';
import { dibujarHerramienta, colorHerramienta, mezclar } from '../arte/herramienta.js';
import { NOMBRE_ESTADO_HERRAMIENTA } from '../textos.js';

const TWEEN_COLOR_MS = 300;
const ETIQUETA_MS = 1200;
const GLOW_ENTRADA_MS = 600;
// Centro del círculo de la herramienta respecto al ícono de estado: 26 px a la derecha y 8 px más arriba (no lo tapa).
export const DESPLAZAMIENTO_HERRAMIENTA = { x: 26, y: -8 };

const PUERTA = 0.4; // s de simulación que tarda la puerta en cerrarse o abrirse

export class EntidadCNC extends Entidad {
  constructor(escena, celda, id) {
    super(escena, celda, id, 'CNC');
    this.pos = POSICIONES[id];
    this.pr = puntosPrisma(this.pos.x, this.pos.y, 1, 1, ALTOS.CNC);
    this.silueta = siluetaPrisma(this.pr);
    this.fijarProfundidad(this.pos.x + this.pos.y);
    this.puerta = { desde: 0, hasta: 0, t0: 0, dur: 0 }; // 0 = abierta, 1 = cerrada
    // Fase 2: herramienta de esta CNC (si la partida usa la cadena).
    const h = celda.herramientas;
    this.herr = h ? { estado: h.estado(id), color0: colorHerramienta(h.estado(id)), cambio: -Infinity } : null;
    this._bajaHerr = h ? celda.alCambiar((e) => {
      if (e.tipo === 'markov' && e.maquina === id) this._cambioHerramienta(e.hacia);
      if (e.tipo === 'restaurado') this._cambioHerramienta(h.estado(id), false);
    }) : () => {};
  }

  /** La cadena cambió el estado de la herramienta: tween de color, etiqueta flotante y efectos (solo muestran el modelo). */
  _cambioHerramienta(estado, efectos = true) {
    const ahora = this.escena.time.now;
    this.herr.color0 = this._colorHerramienta(ahora);
    const anterior = this.herr.estado;
    this.herr.estado = estado;
    this.herr.cambio = ahora;
    if (!efectos || anterior === estado) return;
    const { x, y } = this.puntoHerramienta();
    this._etiquetaHerramienta(estado, x, y);
    if (estado === 'Ruptura') this._chispasRuptura(x, y);
  }

  _colorHerramienta(ahora) {
    const k = Math.min(1, (ahora - this.herr.cambio) / TWEEN_COLOR_MS);
    return mezclar(this.herr.color0, colorHerramienta(this.herr.estado), k);
  }

  /** Etiqueta de 1,2 s sobre la CNC: "Herramienta: Alerta de vibración" (11 px, fondo del panel al 85 %). */
  _etiquetaHerramienta(estado, x, y) {
    // Una sola etiqueta viva por CNC: la nueva reemplaza a la anterior (si el reloj avanza muchos pasos de golpe no se apilan).
    if (this._etiqueta?.active) {
      this.escena.tweens.killTweensOf(this._etiqueta);
      this._etiqueta.destroy();
    }
    const t = (this._etiqueta = this.escena.add
      .text(x, y - 16, `Herramienta: ${NOMBRE_ESTADO_HERRAMIENTA[estado] ?? estado}`, {
        fontFamily: 'Arial', fontSize: '11px', color: '#ffffff', backgroundColor: 'rgba(22,27,34,0.85)', padding: { x: 4, y: 2 },
      })
      .setOrigin(0.5, 1)
      .setDepth(430));
    this.escena.tweens.add({ targets: t, y: y - 30, alpha: { from: 1, to: 0 }, delay: ETIQUETA_MS * 0.5, duration: ETIQUETA_MS * 0.5, onComplete: () => t.destroy() });
  }

  /** Chispas magenta durante 1 s al romperse la herramienta (la cámara ya tiembla con la falla del husillo). */
  _chispasRuptura(x, y) {
    if (this.escena.efectos?.reducido || !this.escena.textures.exists('punto')) return;
    const p = this.escena.add.particles(x, y, 'punto', {
      speed: { min: 50, max: 140 }, angle: { min: 0, max: 360 }, lifespan: { min: 250, max: 600 }, gravityY: 200,
      scale: { start: 0.45, end: 0 }, alpha: { start: 1, end: 0 }, tint: colorHerramienta('Ruptura'), blendMode: 'ADD',
      frequency: 40, quantity: 3,
    }).setDepth(431);
    this.escena.time.delayedCall(1000, () => p.stop());
    this.escena.time.delayedCall(1700, () => p.destroy());
  }

  /** Centro del círculo de la herramienta en pantalla. */
  puntoHerramienta() {
    const p = this.puntoIcono();
    return { x: p.x + DESPLAZAMIENTO_HERRAMIENTA.x, y: p.y + DESPLAZAMIENTO_HERRAMIENTA.y };
  }

  redibujarIcono(t) {
    super.redibujarIcono(t);
    if (!this.herr) return;
    const g = this.iconos;
    const { x, y } = this.puntoHerramienta();
    const ahora = this.escena.time.now;
    const estado = this.herr.estado;
    if (estado === 'Alerta_Vibracion') {
      // Glow: halo naranja que late (y uno más grande los primeros 0,6 s tras entrar en Alerta).
      const late = 0.25 + 0.2 * Math.sin(ahora / 1000 * Math.PI * 2 * 1.5);
      g.fillStyle(colorHerramienta(estado), late);
      g.fillCircle(x, y, 14);
      const k = (ahora - this.herr.cambio) / GLOW_ENTRADA_MS;
      if (k >= 0 && k < 1) {
        g.lineStyle(3, colorHerramienta(estado), 1 - k);
        g.strokeCircle(x, y, 12 + 10 * k);
      }
    }
    // Las ondas de la vibración se mueven con el tiempo real (se ven aunque la simulación esté en pausa).
    dibujarHerramienta(g, estado, x, y, ahora / 1000, this._colorHerramienta(ahora));
  }

  destruir() {
    this._bajaHerr();
    super.destruir();
  }

  alCambiarEstado(e) {
    super.alCambiarEstado(e);
    if (e.a === 'Fresando' || e.de === 'Fresando') {
      this.puerta = { desde: valorAnimado(this.puerta, e.t), hasta: e.a === 'Fresando' ? 1 : 0, t0: e.t, dur: PUERTA };
    }
  }

  alRestaurar() {
    super.alRestaurar();
    const k = this.automata.estado === 'Fresando' ? 1 : 0;
    this.puerta = { desde: k, hasta: k, t0: this.celda.reloj.ahora, dur: 0 };
  }

  actualizar(t) {
    if (t < this.puerta.t0 + this.puerta.dur + 0.05) this.sucia = true; // la puerta se está moviendo
    super.actualizar(t);
  }

  dibujarCuerpo(t = 0) {
    const g = this.cuerpo;
    const pr = this.pr;
    g.clear();
    dibujarPrisma(g, pr, this.hover ? aclarar(COLORES.maquina, 0.2) : COLORES.maquina);

    // Ventana en la cara izquierda (interpolación entre D, C, Dt y Ct).
    const punto = (u, v) => ({
      x: pr.D.x + (pr.C.x - pr.D.x) * u + (pr.Dt.x - pr.D.x) * v,
      y: pr.D.y + (pr.C.y - pr.D.y) * u + (pr.Dt.y - pr.D.y) * v,
    });
    const ventana = [punto(0.2, 0.3), punto(0.8, 0.3), punto(0.8, 0.75), punto(0.2, 0.75)];
    g.fillStyle(oscurecer(COLORES.maquina, 0.6), 1);
    g.fillPoints(ventana, true);
    // Interior de la ventana con el color del estado.
    const interior = [punto(0.26, 0.36), punto(0.74, 0.36), punto(0.74, 0.69), punto(0.26, 0.69)];
    g.fillStyle(this.aspecto.color, 0.9);
    g.fillPoints(interior, true);
    // Puerta corrediza: cubre la ventana de izquierda a derecha y deja una mirilla con el color del estado.
    const k = suave(valorAnimado(this.puerta, t));
    if (k > 0.02) {
      const u1 = 0.2 + 0.6 * k;
      g.fillStyle(aclarar(COLORES.maquina, 0.12), 1);
      g.fillPoints([punto(0.2, 0.3), punto(u1, 0.3), punto(u1, 0.75), punto(0.2, 0.75)], true);
      g.lineStyle(1.5, oscurecer(COLORES.maquina, 0.5), 1);
      g.strokePoints([punto(0.2, 0.3), punto(u1, 0.3), punto(u1, 0.75), punto(0.2, 0.75)], true);
      if (k > 0.6) {
        g.fillStyle(this.aspecto.color, 1);
        g.fillPoints([punto(0.38, 0.44), punto(0.62, 0.44), punto(0.62, 0.62), punto(0.38, 0.62)], true);
      }
    }

    // Husillo: prisma pequeño sobre la cara superior.
    const h = puntosPrisma(this.pos.x + 0.375, this.pos.y + 0.375, 0.25, 0.25, 14);
    const arriba = Object.fromEntries(Object.entries(h).map(([k, p]) => [k, { x: p.x, y: p.y - ALTOS.CNC }]));
    dibujarPrisma(g, arriba, oscurecer(COLORES.maquina, 0.3));

    if (this.hover) {
      g.lineStyle(2, COLORES.espera, 0.9);
      g.strokePoints(this.silueta, true);
    }
  }

  puntoIcono() {
    // El ícono mide 16 px y queda centrado 8 px sobre la máquina (docs/arte.md, sección 5).
    const c = aPantalla(this.pos.x + 0.5, this.pos.y + 0.5);
    return { x: c.x, y: c.y - ALTOS.CNC - 8 - 14 - 8 };
  }
}
