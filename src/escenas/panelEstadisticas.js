// MÁS → «Estadísticas» (contador público, pedido del docente): totales grandes, gráfica de barras de los últimos 30 días en el
// estilo caricatura de los botones (contorno grueso, bisel y sombra), resumen del año y actividad reciente («hace 5 min · alguien
// ganó el turno 2»). Sin servidor (ZIP, npm run dev o sin red) muestra un aviso y nada más. Solo interfaz: no toca el juego.

import { ANCHO, ALTO } from '../config.js';
import { PANEL_ESTADISTICAS as P } from '../disposicion.js';
import { CONTORNO, CONTORNO_HEX, AMARILLO, AMARILLO_HEX, TONOS, botonCaricatura, placaTitulo } from './botonJuego.js';
import { textoCaricatura } from './personaje.js';
import { haceCuanto, textoActividad } from '../contadorPublico.js';

const GRIS = '#9aa6b5';
const FONDO = 0x1c232d;
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const NOTA_ANONIMA = 'Contamos partidas de forma anónima para medir el uso del juego.';

/** 1234 → «1.234». */
export const numero = (n) => Math.round(n ?? 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** «2026-12-09» → «9 dic». */
export function diaCorto(iso) {
  const [, m, d] = String(iso).split('-').map(Number);
  return m >= 1 && m <= 12 ? `${d} ${MESES[m - 1]}` : String(iso);
}

/** Tope «redondo» del eje (1, 2, 5, 10, 20, 50…) que deja ver la barra más alta. */
export function topeEje(maximo) {
  if (!(maximo > 0)) return 1;
  const base = 10 ** Math.floor(Math.log10(maximo));
  return [1, 2, 5, 10].map((k) => k * base).find((v) => v >= maximo);
}

/**
 * Geometría de la gráfica (pura, se prueba sin Phaser): por cada día, dos barras lado a lado con la misma escala, visitas a la
 * izquierda y partidas a la derecha. `area` es el rectángulo donde van las barras (la base es area.y + area.alto).
 */
export function barrasEstadisticas(dias, area) {
  const tope = topeEje(Math.max(0, ...dias.map((d) => Math.max(d.visita ?? 0, d.partida_iniciada ?? 0))));
  const paso = area.ancho / Math.max(1, dias.length);
  const base = area.y + area.alto;
  const ancho = paso * 0.36;
  const barra = (x, valor) => {
    const alto = valor > 0 ? Math.max(3, (area.alto * valor) / tope) : 0;
    return { x, y: base - alto, ancho, alto };
  };
  return {
    tope, paso, base,
    barras: dias.map((d, i) => {
      const cx = area.x + paso * (i + 0.5);
      return {
        dia: d.dia, cx, visitas: d.visita ?? 0, partidas: d.partida_iniciada ?? 0,
        visita: barra(cx - ancho - paso * 0.03, d.visita ?? 0), partida: barra(cx + paso * 0.03, d.partida_iniciada ?? 0),
      };
    }),
  };
}

/** Barra caricatura: sombra, contorno oscuro, cuerpo con bisel (claro arriba e izquierda, oscuro abajo). */
function barraCaricatura(g, r, [claro, oscuro]) {
  if (r.alto <= 0) return;
  g.fillStyle(CONTORNO, 0.45).fillRect(r.x + 2, r.y + 3, r.ancho, r.alto);
  g.fillStyle(CONTORNO, 1).fillRect(r.x - 1.5, r.y - 1.5, r.ancho + 3, r.alto + 1.5);
  g.fillStyle(oscuro, 1).fillRect(r.x, r.y, r.ancho, r.alto);
  g.fillStyle(claro, 1).fillRect(r.x, r.y, Math.max(1, r.ancho * 0.62), r.alto);
  if (r.alto > 4) g.fillStyle(0xffffff, 0.3).fillRect(r.x, r.y, r.ancho, Math.min(3, r.alto / 3));
}

/** Tarjeta con contorno grueso y sombra (las cajas del panel). */
function tarjeta(g, z, color = FONDO, borde = CONTORNO) {
  g.fillStyle(CONTORNO, 0.5).fillRoundedRect(z.x + 2, z.y + 5, z.ancho, z.alto, 12);
  g.fillStyle(borde, 1).fillRoundedRect(z.x - 3, z.y - 3, z.ancho + 6, z.alto + 6, 14);
  g.fillStyle(color, 1).fillRoundedRect(z.x, z.y, z.ancho, z.alto, 11);
}

export class PanelEstadisticas {
  /**
   * @param {Phaser.Scene} escena
   * @param {{alCerrar:Function}} op
   */
  constructor(escena, { alCerrar }) {
    this.escena = escena;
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
    const placa = placaTitulo(e, ANCHO / 2, z.y + 6, '🌍 ESTADÍSTICAS', { tamano: 22, alto: 40 });
    this.dibujo = e.add.graphics();
    this.textos = e.add.container(0, 0);
    this.nota = e.add.text(P.nota.x, P.nota.y, `${NOTA_ANONIMA}\nSolo se guarda el tipo de evento y la hora: sin nombres ni datos personales.`, {
      fontFamily: 'Arial', fontSize: '12px', color: GRIS, lineSpacing: 3, wordWrap: { width: P.nota.ancho },
    });
    const c = P.cerrar;
    this.cerrar = botonCaricatura(e, { x: c.x + c.ancho / 2, y: c.y + c.alto / 2, ancho: c.ancho, alto: c.alto, texto: 'Cerrar', tono: 'gris', tamano: 18, accion: () => alCerrar() });
    // Ayuda al pasar sobre una barra: «9 dic · 3 partidas · 2 visitas».
    this.globo = e.add.container(0, 0).setVisible(false);
    this.globoFondo = e.add.graphics();
    this.globoTexto = e.add.text(0, 0, '', { fontFamily: 'Arial', fontSize: '12px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
    this.globo.add([this.globoFondo, this.globoTexto]);
    this.zonas = e.add.container(0, 0);
    this.contenedor.add([velo, marco, atrapa, this.dibujo, this.textos, this.zonas, this.nota, this.cerrar.contenedor, placa, this.globo]);
  }

  get visible() {
    return this.contenedor.visible;
  }

  setVisible(ver) {
    this.contenedor.setVisible(ver);
    if (!ver) this.globo.setVisible(false);
    return this;
  }

  _texto(x, y, s, estilo = {}) {
    const t = this.escena.add.text(x, y, s, { fontFamily: 'Arial', fontSize: '14px', color: '#ffffff', ...estilo });
    this.textos.add(t);
    return t;
  }

  /**
   * Redibuja con los datos del servidor. `estado`: 'listo' (con datos), 'cargando' o 'sin_servicio'.
   * @param {object|null} datos respuesta de GET /api/estadisticas
   */
  dibujar(datos, estado) {
    const g = this.dibujo.clear();
    this.textos.removeAll(true);
    this.zonas.removeAll(true);
    this.globo.setVisible(false);
    this.estado = estado;
    if (estado !== 'listo' || !datos) {
      const z = P.panel;
      const mensaje = estado === 'cargando'
        ? 'Cargando las estadísticas…'
        : 'Las estadísticas públicas se ven en la versión publicada del juego (con internet).\n\nDesde el ZIP, con «npm run dev» o sin conexión el juego funciona igual, solo que sin contador.';
      this._texto(z.x + z.ancho / 2, z.y + 200, mensaje, { fontSize: '16px', align: 'center', color: '#dfe6ee', wordWrap: { width: 560 }, lineSpacing: 4 }).setOrigin(0.5);
      return;
    }
    const tot = datos.totales ?? {};
    // Totales grandes.
    [[P.partidas, 'PARTIDAS JUGADAS', tot.partida_iniciada, ['#7dffa4', '#22c55e']], [P.visitas, 'VISITAS', tot.visita, ['#9fd0ff', '#3b82f6']]].forEach(([z, rotulo, n, [arriba, abajo]]) => {
      tarjeta(g, z);
      this._texto(z.x + z.ancho / 2, z.y + 16, rotulo, { fontSize: '12px', fontStyle: 'bold', color: GRIS }).setOrigin(0.5);
      const t = textoCaricatura(this.escena, z.x + z.ancho / 2, z.y + 54, numero(n), 38, { arriba, abajo, brillo: false });
      if (t.texto.width > z.ancho - 16) t.setScale((z.ancho - 16) / t.texto.width);
      this.textos.add(t);
    });
    this._grafica(g, datos.ultimos30 ?? []);
    this._anio(g, datos.anio ?? {});
    this._actividad(g, datos.recientes ?? [], datos.generado);
  }

  _grafica(g, dias) {
    const z = P.grafica;
    tarjeta(g, z);
    this._texto(z.x + 14, z.y + 10, 'Últimos 30 días', { fontSize: '15px', fontStyle: 'bold', color: AMARILLO_HEX });
    // Leyenda: visitas (azul, a la izquierda) y partidas (verde, a la derecha).
    const leyenda = (x, tono, s) => {
      g.fillStyle(CONTORNO, 1).fillRect(x - 1.5, z.y + 13.5, 15, 15);
      g.fillStyle(TONOS[tono][0], 1).fillRect(x, z.y + 15, 12, 12);
      this._texto(x + 17, z.y + 13, s, { fontSize: '12px', color: '#dfe6ee' });
    };
    leyenda(z.x + z.ancho - 170, 'azul', 'visitas');
    leyenda(z.x + z.ancho - 90, 'verde', 'partidas');
    const area = { x: z.x + 38, y: z.y + 48, ancho: z.ancho - 52, alto: z.alto - 82 };
    const geo = barrasEstadisticas(dias, area);
    // Rejilla suave: tope y mitad, con su número.
    g.lineStyle(1, 0xffffff, 0.08);
    for (const k of [0.5, 1]) {
      const y = geo.base - area.alto * k;
      g.lineBetween(area.x, y, area.x + area.ancho, y);
      this._texto(area.x - 6, y, numero(geo.tope * k), { fontSize: '11px', color: GRIS }).setOrigin(1, 0.5);
    }
    this._texto(area.x - 6, geo.base, '0', { fontSize: '11px', color: GRIS }).setOrigin(1, 0.5);
    for (const b of geo.barras) {
      barraCaricatura(g, b.visita, TONOS.azul);
      barraCaricatura(g, b.partida, TONOS.verde);
    }
    // Piso de la gráfica con contorno grueso.
    g.fillStyle(CONTORNO, 1).fillRoundedRect(area.x - 4, geo.base, area.ancho + 8, 5, 2);
    // Fechas: cada 7 días y hoy.
    geo.barras.forEach((b, i) => {
      if (i % 7 !== 1 && i !== geo.barras.length - 1) return;
      this._texto(b.cx, geo.base + 9, i === geo.barras.length - 1 ? 'hoy' : diaCorto(b.dia), { fontSize: '11px', color: GRIS }).setOrigin(0.5, 0);
    });
    // Zonas invisibles para la ayuda de cada día.
    for (const b of geo.barras) {
      const zona = this.escena.add.rectangle(b.cx - geo.paso / 2, area.y, geo.paso, area.alto + 4, 0xffffff, 0).setOrigin(0).setInteractive();
      zona.on('pointerover', () => this._ayudaDia(b, area));
      zona.on('pointerout', () => this.globo.setVisible(false));
      this.zonas.add(zona);
    }
    this.geoGrafica = geo;
  }

  _ayudaDia(b, area) {
    const s = `${diaCorto(b.dia)} · ${numero(b.partidas)} ${b.partidas === 1 ? 'partida' : 'partidas'} · ${numero(b.visitas)} ${b.visitas === 1 ? 'visita' : 'visitas'}`;
    this.globoTexto.setText(s);
    const w = this.globoTexto.width + 18;
    const x = Math.min(Math.max(b.cx, area.x + w / 2), area.x + area.ancho - w / 2);
    const y = area.y - 2;
    this.globoFondo.clear().fillStyle(CONTORNO, 0.95).fillRoundedRect(-w / 2, -12, w, 24, 8).lineStyle(2, AMARILLO, 1).strokeRoundedRect(-w / 2, -12, w, 24, 8);
    this.globo.setPosition(x, y).setVisible(true);
  }

  _anio(g, a) {
    const z = P.anio;
    tarjeta(g, z);
    this._texto(z.x + 14, z.y + 10, `Resumen ${a.anio ?? new Date().getFullYear()}`, { fontSize: '15px', fontStyle: 'bold', color: AMARILLO_HEX });
    const filas = [
      ['▶', 'Partidas', a.partida_iniciada],
      ['🏁', 'Turnos ganados', a.turno_ganado],
      ['⚙', 'Piezas fabricadas', a.pieza],
      ['⛔', 'Deadlocks', a.deadlock],
      ['📄', 'Logs exportados', a.log_exportado],
    ];
    filas.forEach(([icono, nombre, n], i) => {
      const y = z.y + 40 + i * 25;
      if (i % 2 === 0) g.fillStyle(0xffffff, 0.04).fillRoundedRect(z.x + 8, y - 3, z.ancho - 16, 24, 6);
      this._texto(z.x + 18, y, `${icono}  ${nombre}`, { fontSize: '14px', color: '#dfe6ee' });
      this._texto(z.x + z.ancho - 18, y, numero(n), { fontSize: '15px', fontStyle: 'bold', color: '#ffffff', stroke: CONTORNO_HEX, strokeThickness: 3 }).setOrigin(1, 0);
    });
  }

  _actividad(g, recientes, generado) {
    const z = P.actividad;
    tarjeta(g, z);
    this._texto(z.x + 14, z.y + 10, 'Actividad reciente', { fontSize: '15px', fontStyle: 'bold', color: AMARILLO_HEX });
    const ahora = Date.now();
    const lista = recientes.slice(0, 7);
    if (lista.length === 0) {
      this._texto(z.x + z.ancho / 2, z.y + 100, 'Todavía no hay actividad.\n¡Juega una partida para estrenar el contador!', { fontSize: '13px', color: GRIS, align: 'center' }).setOrigin(0.5);
      return;
    }
    lista.forEach((a, i) => {
      const y = z.y + 38 + i * 20;
      const hace = this._texto(z.x + 16, y, haceCuanto(a.t, Math.max(ahora, generado ?? 0)), { fontSize: '12px', fontStyle: 'bold', color: AMARILLO_HEX });
      this._texto(hace.x + hace.width + 4, y, `· ${textoActividad(a)}`, { fontSize: '12px', color: '#dfe6ee' });
    });
  }
}
