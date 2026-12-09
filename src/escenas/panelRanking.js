// MÁS → «Ranking» (ranking público): pestañas Histórico / Esta semana / Recientes en el estilo caricatura del menú, medallas
// 🥇🥈🥉 para los 3 primeros y los apodos de este navegador resaltados. Solo se abre si el ranking respondió (si no, el botón
// ni siquiera aparece en MÁS). Solo interfaz: no toca el juego.

import { ANCHO, ALTO } from '../config.js';
import { PANEL_RANKING as P } from '../disposicion.js';
import { CONTORNO, CONTORNO_HEX, AMARILLO, AMARILLO_HEX, botonCaricatura, placaTitulo } from './botonJuego.js';
import { numero, diaCorto } from './panelEstadisticas.js';
import { haceCuanto } from '../contadorPublico.js';

const GRIS = '#9aa6b5';
export const PESTANAS = [
  { id: 'historico', nombre: 'Histórico', vacio: 'Todavía no hay puntajes publicados.' },
  { id: 'semana', nombre: 'Esta semana', vacio: 'Nadie ha publicado esta semana.' },
  { id: 'recientes', nombre: 'Recientes', vacio: 'Todavía no hay puntajes publicados.' },
];
export const MEDALLAS = ['🥇', '🥈', '🥉'];

/** ¿Es uno de mis apodos? (sin importar mayúsculas). */
export const esPropio = (apodo, propios) => propios.some((p) => p.toLowerCase() === String(apodo).toLowerCase());

/** Filas listas para dibujar (puras, se prueban sin Phaser). En «Recientes» el puesto es el orden de llegada y la fecha, «hace…». */
export function filasRanking(datos, pestana, propios, ahora = Date.now()) {
  const lista = datos?.[pestana] ?? [];
  return lista.slice(0, 10).map((p, i) => ({
    puesto: pestana === 'recientes' ? `${i + 1}.` : (MEDALLAS[i] ?? `${i + 1}.`),
    medalla: pestana !== 'recientes' && i < 3,
    apodo: p.apodo,
    puntaje: numero(p.puntaje),
    turno: `${p.turno} de 3`,
    piezas: String(p.piezas),
    cuando: pestana === 'recientes' ? haceCuanto(Date.parse(p.fecha), ahora) : diaCorto(String(p.fecha).slice(0, 10)),
    propio: esPropio(p.apodo, propios),
  }));
}

export class PanelRanking {
  /**
   * @param {Phaser.Scene} escena
   * @param {{alCerrar:Function, propios:()=>string[]}} op
   */
  constructor(escena, { alCerrar, propios }) {
    this.escena = escena;
    this.propios = propios;
    this.pestana = 'historico';
    const e = escena;
    this.contenedor = e.add.container(0, 0).setVisible(false).setDepth(10);
    const velo = e.add.rectangle(0, 0, ANCHO, ALTO, 0x000000, 0.72).setOrigin(0).setInteractive();
    velo.on('pointerup', () => alCerrar());
    const z = P.panel;
    const marco = e.add.graphics();
    marco.fillStyle(CONTORNO, 0.6).fillRoundedRect(z.x + 3, z.y + 8, z.ancho, z.alto, 16);
    marco.fillStyle(CONTORNO, 1).fillRoundedRect(z.x - 4, z.y - 4, z.ancho + 8, z.alto + 8, 18);
    marco.fillStyle(0x161b22, 0.98).fillRoundedRect(z.x, z.y, z.ancho, z.alto, 14);
    marco.lineStyle(3, AMARILLO, 1).strokeRoundedRect(z.x + 4, z.y + 4, z.ancho - 8, z.alto - 8, 12);
    const atrapa = e.add.rectangle(z.x, z.y, z.ancho, z.alto, 0, 0).setOrigin(0).setInteractive();
    const placa = placaTitulo(e, ANCHO / 2, z.y + 6, '🏆 RANKING MUNDIAL', { tamano: 22, alto: 40 });
    // Pestañas: botones caricatura, dorado la elegida y gris las otras (cada pestaña tiene los dos y se muestra uno).
    const t = P.pestanas;
    const pestana = (p, i, tono) => botonCaricatura(e, {
      x: t.x + i * (t.ancho + t.hueco) + t.ancho / 2, y: t.y + t.alto / 2, ancho: t.ancho, alto: t.alto, texto: p.nombre,
      tono, tamano: 16, radio: 10, accion: () => this.elegir(p.id),
    });
    this.botonesPestana = PESTANAS.map((p, i) => ({ activa: pestana(p, i, 'dorado'), inactiva: pestana(p, i, 'gris') }));
    this.dibujo = e.add.graphics();
    this.filas = e.add.container(0, 0);
    this.nota = e.add.text(P.nota.x, P.nota.y, 'Tus apodos salen resaltados. Publica tu puntaje al terminar una partida (no en el tutorial).\nEl ranking es público: solo guarda apodo, puntaje, turno, piezas y fecha.', {
      fontFamily: 'Arial', fontSize: '12px', color: GRIS, lineSpacing: 3, wordWrap: { width: P.nota.ancho },
    });
    const c = P.cerrar;
    this.cerrar = botonCaricatura(e, { x: c.x + c.ancho / 2, y: c.y + c.alto / 2, ancho: c.ancho, alto: c.alto, texto: 'Cerrar', tono: 'gris', tamano: 18, accion: () => alCerrar() });
    this.contenedor.add([velo, marco, atrapa, this.dibujo, this.filas, this.nota, ...this.botonesPestana.flatMap((b) => [b.activa.contenedor, b.inactiva.contenedor]), this.cerrar.contenedor, placa]);
    // ← → cambian de pestaña.
    this._tecla = (ev) => {
      if (!this.visible || escena._modal) return;
      const i = PESTANAS.findIndex((p) => p.id === this.pestana);
      if (ev.code === 'ArrowRight' || ev.code === 'KeyD') this.elegir(PESTANAS[(i + 1) % 3].id);
      if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') this.elegir(PESTANAS[(i + 2) % 3].id);
    };
    e.input.keyboard?.on('keydown', this._tecla);
  }

  get visible() {
    return this.contenedor.visible;
  }

  setVisible(ver) {
    this.contenedor.setVisible(ver);
    return this;
  }

  elegir(id) {
    if (this.pestana !== id) this.escena.registry.get('sonidos')?.clic?.();
    this.pestana = id;
    this.dibujar(this.datos, this.estado);
  }

  /** Redibuja la pestaña elegida. `estado`: 'listo' o 'cargando'. */
  dibujar(datos, estado = 'listo') {
    this.datos = datos;
    this.estado = estado;
    const e = this.escena;
    PESTANAS.forEach((p, i) => {
      const b = this.botonesPestana[i];
      const activa = p.id === this.pestana;
      b.activa.setVisible(activa);
      b.inactiva.setVisible(!activa);
    });
    const g = this.dibujo.clear();
    this.filas.removeAll(true);
    // Subrayado dorado bajo la pestaña elegida.
    const t = P.pestanas;
    const k = PESTANAS.findIndex((p) => p.id === this.pestana);
    g.fillStyle(AMARILLO, 1).fillRoundedRect(t.x + k * (t.ancho + t.hueco) + 16, t.y + t.alto + 8, t.ancho - 32, 5, 2);
    const z = P.tabla;
    g.fillStyle(CONTORNO, 0.5).fillRoundedRect(z.x + 2, z.y + 5, z.ancho, z.alto, 12);
    g.fillStyle(CONTORNO, 1).fillRoundedRect(z.x - 3, z.y - 3, z.ancho + 6, z.alto + 6, 14);
    g.fillStyle(0x1c232d, 1).fillRoundedRect(z.x, z.y, z.ancho, z.alto, 11);
    const texto = (x, y, s, estilo = {}) => {
      const o = e.add.text(x, y, s, { fontFamily: 'Arial', fontSize: '14px', color: '#dfe6ee', ...estilo });
      this.filas.add(o);
      return o;
    };
    if (estado !== 'listo' || !datos) {
      texto(z.x + z.ancho / 2, z.y + z.alto / 2, 'Cargando el ranking…', { fontSize: '16px' }).setOrigin(0.5);
      return;
    }
    const recientes = this.pestana === 'recientes';
    const C = [z.x + 18, z.x + 82, z.x + 450, z.x + 520, z.x + 610, z.x + 690]; // puesto, apodo, puntaje (derecha), turno, piezas, fecha
    ['#', 'Apodo', 'Puntaje', 'Turno', 'Piezas', recientes ? 'Cuándo' : 'Fecha'].forEach((s, i) => {
      texto(C[i], z.y + 8, s, { fontSize: '12px', fontStyle: 'bold', color: GRIS }).setOrigin(i === 2 ? 1 : 0, 0);
    });
    const filas = filasRanking(datos, this.pestana, this.propios());
    this.ultimasFilas = filas;
    if (filas.length === 0) {
      const vacio = PESTANAS.find((p) => p.id === this.pestana).vacio;
      texto(z.x + z.ancho / 2, z.y + 170, `${vacio}\n¡Termina una partida y publica el tuyo!`, { fontSize: '15px', color: GRIS, align: 'center' }).setOrigin(0.5);
      return;
    }
    filas.forEach((f, i) => {
      const y = z.y + z.cabecera + 6 + i * z.fila;
      if (f.propio) {
        g.fillStyle(0x3a2f10, 1).fillRoundedRect(z.x + 8, y - 3, z.ancho - 16, z.fila - 3, 8);
        g.lineStyle(2, AMARILLO, 1).strokeRoundedRect(z.x + 8, y - 3, z.ancho - 16, z.fila - 3, 8);
      } else if (i % 2 === 0) g.fillStyle(0xffffff, 0.04).fillRoundedRect(z.x + 8, y - 3, z.ancho - 16, z.fila - 3, 8);
      const fuerte = { fontStyle: 'bold', color: f.propio ? AMARILLO_HEX : '#ffffff' };
      texto(C[0], y + (f.medalla ? -2 : 2), f.puesto, f.medalla ? { fontSize: '20px' } : { fontSize: '14px', fontStyle: 'bold', color: GRIS });
      texto(C[1], y + 2, f.propio ? `${f.apodo}  ← tú` : f.apodo, { fontSize: '15px', ...fuerte });
      texto(C[2], y + 1, f.puntaje, { fontSize: '16px', ...fuerte, stroke: CONTORNO_HEX, strokeThickness: 3 }).setOrigin(1, 0);
      texto(C[3], y + 3, f.turno, { fontSize: '13px' });
      texto(C[4], y + 3, f.piezas, { fontSize: '13px' });
      texto(C[5], y + 3, f.cuando, { fontSize: '13px', color: GRIS });
    });
  }

  destruir() {
    this.escena.input.keyboard?.off('keydown', this._tecla);
  }
}
