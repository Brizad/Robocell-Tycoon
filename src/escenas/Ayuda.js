// «Cómo jugar» (docs/GDD.md, secciones 18.13, 18.19 y 19.16; mockup_tu_fabrica.png y mockup_como_jugar.png). Panel con borde
// dorado sobre la fábrica desenfocada, la placa del título arriba («¿QUÉ HAY EN TU FÁBRICA?» o «CÓMO JUGAR») y 3 pestañas:
//  1 · Tu fábrica: 4 tarjetas con un recorte de la imagen de la fábrica (fresadora, brazo, carrito y mesa) y una frase sencilla;
//      la franja morada de la herramienta con sus 4 estados (Nueva, Gastada, Vibra, Rota) y Rocío.
//  2 · Misión y teclas: 4 tarjetas con ícono, el teclado de 3 filas coloreado por grupo con su leyenda, «Una pieza» tecla por
//      tecla, los atajos y el botón «¡A JUGAR!».
//  3 · Colores y teoría: los colores del supervisor y del radar, y las teclas de la teoría (O, M, I, B, E, L, H).
// Sale antes del turno 1 y con «?» (o desde el menú de pausa). Mientras está abierta (si no viene del menú) la simulación queda
// en pausa. «Siguiente ▶», las pestañas, ← → y Enter la recorren; Esc o «?» la cierran.

import { COLORES, COLORES_HERRAMIENTA, TEXTO_HEX, TURNOS, ANCHO, ALTO } from '../config.js';
import {
  TARJETAS_FABRICA, FRANJA_HERRAMIENTA, ESTADOS_HERRAMIENTA_JUEGO, tarjetasMision, TECLADO_JUEGO, GRUPOS_TECLADO, UNA_PIEZA, ATAJOS_JUEGO,
  COLORES_BOTONES, COLORES_RADAR, TEORIA, EQUIVALENCIAS, ROCIO_COMO_JUGAR,
} from '../textos.js';
import { COMO_JUGAR as D, RECORTES_FABRICA } from '../disposicion.js';
import { camaraLogica } from './camara.js';
import { botonCaricatura, placaTitulo, rocioCircular, globoCaricatura, CONTORNO, CONTORNO_HEX, AMARILLO, AMARILLO_HEX, TONOS } from './botonJuego.js';

/** Las 3 pestañas: clave, rótulo y la placa del título. */
export const PESTANAS = [
  { clave: 'fabrica', rotulo: '1 · Tu fábrica', placa: '¿QUÉ HAY EN TU FÁBRICA?' },
  { clave: 'juego', rotulo: '2 · Misión y teclas', placa: 'CÓMO JUGAR' },
  { clave: 'teoria', rotulo: '3 · Colores y teoría', placa: 'CÓMO JUGAR' },
];

/** Color de cada grupo de teclas. */
const TONO_GRUPO = { brazo: 'naranja', fresadora: 'verde', carrito: 'azul', herramienta: 'morado', sistema: 'gris' };
const TARJETA = 0x1f2836;
const TEXTO_CLARO = '#e8edf2';
const GRIS = '#9aa6b5';

export class Ayuda extends Phaser.Scene {
  constructor() {
    super('Ayuda');
  }

  /** @param {{inicio?:boolean, pestana?:string}} [datos] inicio: es la intro de antes del turno 1. */
  create(datos = {}) {
    camaraLogica(this);
    this.planta = this.scene.get('Planta');
    this.abierto = true;
    this.inicio = !!datos.inicio;
    const reloj = this.planta.reloj;
    this._pausaPrevia = reloj.enPausa;
    reloj.pausar();
    this._desenfocar(true);

    const velo = this.add.rectangle(0, 0, ANCHO, ALTO, 0x05070a, 0.55).setOrigin(0).setInteractive();
    velo.on('pointerup', () => {});
    // Panel con borde dorado grueso y contorno oscuro.
    const p = D.panel;
    const marco = this.add.graphics();
    marco.fillStyle(CONTORNO, 0.6).fillRoundedRect(p.x - 2, p.y + 6, p.ancho + 4, p.alto + 4, 22);
    marco.fillStyle(CONTORNO, 1).fillRoundedRect(p.x - 6, p.y - 6, p.ancho + 12, p.alto + 12, 24);
    marco.fillStyle(AMARILLO, 1).fillRoundedRect(p.x - 3, p.y - 3, p.ancho + 6, p.alto + 6, 22);
    marco.fillStyle(CONTORNO, 1).fillRoundedRect(p.x + 3, p.y + 3, p.ancho - 6, p.alto - 6, 18);
    marco.fillStyle(0x172030, 1).fillRoundedRect(p.x + 6, p.y + 6, p.ancho - 12, p.alto - 12, 16);
    this.placa = placaTitulo(this, D.placa.cx, D.placa.cy, PESTANAS[0].placa, { tamano: 24, alto: 40 });

    this.paginas = {};
    this.botonesPagina = {}; // botones caricatura de cada página (para Enter)
    for (const { clave } of PESTANAS) this.paginas[clave] = this.add.container(0, 0);
    this._pestanas();
    this._paginaFabrica(this.paginas.fabrica);
    this._paginaJuego(this.paginas.juego);
    this._paginaTeoria(this.paginas.teoria);

    // ← → cambian de pestaña; Enter pulsa el botón principal de la pestaña (Siguiente o ¡A JUGAR!).
    const indice = () => PESTANAS.findIndex((x) => x.clave === this.pagina);
    this.input.keyboard?.on('keydown-RIGHT', () => this._mostrar(PESTANAS[Math.min(PESTANAS.length - 1, indice() + 1)].clave, true));
    this.input.keyboard?.on('keydown-LEFT', () => this._mostrar(PESTANAS[Math.max(0, indice() - 1)].clave, true));
    this.input.keyboard?.on('keydown-ENTER', () => this.botonesPagina[this.pagina]?.activar());
    const inicial = datos.pestana ?? (this.inicio ? 'fabrica' : this.registry.get('pestanaAyuda') ?? 'fabrica');
    this._mostrar(inicial);
    this.events.once('shutdown', () => {
      this.abierto = false;
      this._desenfocar(false);
      this.input.keyboard?.removeAllListeners();
    });
  }

  /** Desenfoca la fábrica y el HUD detrás del panel (filtro de cámara de Phaser 4); sin filtros, queda solo el velo oscuro. */
  _desenfocar(si) {
    const escenas = ['Planta', 'HUDGeneral', 'HUDMaquina', 'Tutorial'];
    if (si) {
      this._filtros = [];
      for (const k of escenas) {
        try {
          const esc = this.scene.get(k);
          if (!esc?.sys.isActive()) continue;
          const lista = esc.cameras.main.filters?.internal;
          const f = lista?.addBlur?.(1, 2, 2, 1.4);
          if (f) this._filtros.push([lista, f]);
        } catch {
          // sin filtros (renderer Canvas): no pasa nada
        }
      }
      return;
    }
    for (const [lista, f] of this._filtros ?? []) {
      try {
        if (lista.remove) lista.remove(f);
        else f.destroy?.();
      } catch {
        // la cámara ya no existe (la planta se reinició)
      }
    }
    this._filtros = [];
  }

  _texto(capa, x, y, t, estilo = {}) {
    const o = this.add.text(x, y, t, { fontFamily: 'Arial', fontSize: '13px', color: TEXTO_CLARO, ...estilo });
    capa.add(o);
    return o;
  }

  /** Tarjeta oscura con contorno grueso y sombra. */
  _tarjeta(capa, x, y, ancho, alto, color = TARJETA, borde = CONTORNO) {
    const g = this.add.graphics();
    g.fillStyle(CONTORNO, 0.55).fillRoundedRect(x, y + 5, ancho, alto, 12);
    g.fillStyle(borde, 1).fillRoundedRect(x - 3, y - 3, ancho + 6, alto + 6, 14);
    g.fillStyle(color, 1).fillRoundedRect(x, y, ancho, alto, 12);
    capa.add(g);
    return g;
  }

  /** Las 3 pestañas: la activa en dorado. */
  _pestanas() {
    const t = D.pestanas;
    this.pestanas = {};
    let x = t.x;
    PESTANAS.forEach(({ clave, rotulo }, i) => {
      const ancho = t.anchos[i];
      const g = this.add.graphics();
      const txt = this.add.text(x + ancho / 2, t.y + t.alto / 2, rotulo, { fontFamily: 'Arial', fontSize: '15px', fontStyle: 'bold', color: TEXTO_CLARO }).setOrigin(0.5);
      const zona = this.add.rectangle(x - 3, t.y - 7, ancho + 6, t.alto + 14, 0, 0).setOrigin(0).setInteractive({ useHandCursor: true });
      zona.on('pointerup', () => this._mostrar(clave, true));
      zona.on('pointerover', () => { if (this.pagina !== clave) txt.setColor(AMARILLO_HEX); });
      zona.on('pointerout', () => this._pintarPestanas());
      this.pestanas[clave] = { g, txt, x, ancho };
      x += ancho + t.hueco;
    });
  }

  _pintarPestanas() {
    const t = D.pestanas;
    for (const [clave, { g, txt, x, ancho }] of Object.entries(this.pestanas)) {
      const activa = clave === this.pagina;
      g.clear();
      g.fillStyle(CONTORNO, 1).fillRoundedRect(x - 3, t.y - 3, ancho + 6, t.alto + 6, 10);
      g.fillStyle(activa ? AMARILLO : 0x243042, 1).fillRoundedRect(x, t.y, ancho, t.alto, 8);
      txt.setColor(activa ? CONTORNO_HEX : TEXTO_CLARO);
    }
  }

  // ---- Pestaña 1 · Tu fábrica ----

  _paginaFabrica(capa) {
    const z = D.tarjetasFabrica;
    // Fotogramas recortados de la imagen de la fábrica (una vez por juego). Sin la imagen, cada tarjeta lleva un ícono.
    const hayFondo = this.textures.exists('fondo_inicio');
    const imgAncho = z.ancho - 8;
    if (hayFondo) {
      const tex = this.textures.get('fondo_inicio');
      for (const [id, [x, y, w, h]] of Object.entries(RECORTES_FABRICA)) {
        if (tex.has(`recorte_${id}`)) continue;
        // Mismo aspecto que el hueco de la tarjeta: se recorta un poco el lado que sobra (centrado).
        const r = imgAncho / z.altoImagen;
        let [cw, ch] = [w, h];
        if (w / h > r) cw = Math.round(h * r);
        else ch = Math.round(w / r);
        tex.add(`recorte_${id}`, 0, x + Math.round((w - cw) / 2), y + Math.round((h - ch) / 2), cw, ch);
      }
    }
    const ICONO = { fresadora: '⚙️', brazo: '🦾', carrito: '🚚', mesa: '🧰' };
    this.tarjetasFabrica = [];
    TARJETAS_FABRICA.forEach((t, i) => {
      const x = z.x + i * (z.ancho + z.hueco);
      this._tarjeta(capa, x, z.y, z.ancho, z.alto);
      // Imagen (o ícono) arriba.
      if (hayFondo) capa.add(this.add.image(x + 4 + imgAncho / 2, z.y + 4 + z.altoImagen / 2, 'fondo_inicio', `recorte_${t.id}`).setDisplaySize(imgAncho, z.altoImagen));
      else this._texto(capa, x + z.ancho / 2, z.y + 4 + z.altoImagen / 2, ICONO[t.id], { fontSize: '48px' }).setOrigin(0.5);
      const linea = this.add.graphics().fillStyle(CONTORNO, 1).fillRect(x, z.y + 4 + z.altoImagen, z.ancho, 3);
      capa.add(linea);
      // Nombre con la sigla en pequeño y la frase.
      const nombre = this._texto(capa, x + 12, z.y + z.altoImagen + 14, t.nombre, { fontSize: '19px', fontStyle: 'bold', color: AMARILLO_HEX });
      if (t.sigla) this._texto(capa, nombre.x + nombre.width + 5, nombre.y + 6, `(${t.sigla})`, { fontSize: '11px', fontStyle: 'bold', color: GRIS });
      const frase = this._texto(capa, x + 12, z.y + z.altoImagen + 42, t.texto, { fontSize: '13px', wordWrap: { width: z.ancho - 24 }, lineSpacing: 3 });
      this.tarjetasFabrica.push({ x, y: z.y, ancho: z.ancho, alto: z.alto, textos: [nombre, frase] });
    });
    // Franja morada de la herramienta con sus 4 estados.
    const h = D.herramienta;
    this._tarjeta(capa, h.x, h.y, h.ancho, h.alto, 0x2b2040);
    this._texto(capa, h.x + 40, h.y + h.alto / 2, '🔧', { fontSize: '38px' }).setOrigin(0.5);
    this._texto(capa, h.x + 80, h.y + 10, 'Herramienta', { fontSize: '19px', fontStyle: 'bold', color: '#d6a4ff' });
    this._texto(capa, h.x + 80, h.y + 36, FRANJA_HERRAMIENTA, { fontSize: '13px', wordWrap: { width: h.ancho - 96 } });
    let cx = h.x + 80;
    this.etiquetasHerramienta = [];
    for (const [rotulo, tecnico] of ESTADOS_HERRAMIENTA_JUEGO) {
      const txt = this.add.text(0, 0, rotulo, { fontFamily: 'Arial', fontSize: '13px', fontStyle: 'bold', color: tecnico === 'Desgaste_Medio' ? CONTORNO_HEX : '#ffffff' });
      const ancho = txt.width + 22;
      const g = this.add.graphics();
      g.fillStyle(CONTORNO, 1).fillRoundedRect(cx - 2, h.y + 62, ancho + 4, 26, 8);
      g.fillStyle(COLORES_HERRAMIENTA[tecnico], 1).fillRoundedRect(cx, h.y + 64, ancho, 22, 7);
      txt.setPosition(cx + 11, h.y + 66);
      capa.add([g, txt]);
      this.etiquetasHerramienta.push({ x: cx, y: h.y + 64, ancho, alto: 22, texto: txt });
      cx += ancho + 10;
    }
    // Rocío y su frase; «Siguiente ▶».
    capa.add(rocioCircular(this, D.rocio1.cx, D.rocio1.cy, D.rocio1.radio, 'feliz'));
    const g1 = D.globo1;
    capa.add(globoCaricatura(this, g1.x, g1.y, g1.ancho, ROCIO_COMO_JUGAR[0], { cola: 'ninguna', tamano: 13, abajo: false }));
    const s = D.siguiente;
    this.botonesPagina.fabrica = this._botonEnCapa(capa, s, 'Siguiente ▶', 'azul', () => this._mostrar('juego', true), 19);
  }

  // ---- Pestaña 2 · Misión y teclas ----

  _paginaJuego(capa) {
    const celda = this.planta.celda;
    const tutorial = this.planta.partida.tutorial;
    const meta = tutorial ? TURNOS[0].meta : celda.turno.meta;
    const duracion = tutorial ? TURNOS[0].duracion : celda.turno.duracion;
    const z = D.tarjetasMision;
    this.tarjetasMision = [];
    tarjetasMision(meta, duracion, tutorial).forEach((t, i) => {
      const x = z.x + i * (z.ancho + z.hueco);
      this._tarjeta(capa, x, z.y, z.ancho, z.alto);
      const icono = this._texto(capa, x + 12, z.y + 8, t.icono, { fontSize: '24px' });
      const titulo = this._texto(capa, x + 48, z.y + 12, t.titulo, { fontSize: '17px', fontStyle: 'bold', color: AMARILLO_HEX });
      const texto = this._texto(capa, x + 12, z.y + 44, t.texto, { fontSize: '13px', wordWrap: { width: z.ancho - 24 }, lineSpacing: 3 });
      this.tarjetasMision.push({ x, y: z.y, ancho: z.ancho, alto: z.alto, textos: [icono, titulo, texto] });
    });
    this.teclas = this._teclado(capa);
    // Leyenda de colores.
    const l = D.leyenda;
    GRUPOS_TECLADO.forEach(([grupo, nombre], i) => {
      const y = l.y + i * l.fila;
      const g = this.add.graphics();
      g.fillStyle(CONTORNO, 1).fillRoundedRect(l.x - 2, y - 2, 22, 22, 5);
      g.fillStyle(TONOS[TONO_GRUPO[grupo]][0], 1).fillRoundedRect(l.x, y, 18, 18, 4);
      capa.add(g);
      this._texto(capa, l.x + 28, y + 1, nombre, { fontSize: '15px', fontStyle: 'bold' });
    });
    // Rocío.
    capa.add(rocioCircular(this, D.rocio2.cx, D.rocio2.cy, D.rocio2.radio, 'feliz'));
    const g2 = D.globo2;
    capa.add(globoCaricatura(this, g2.x, g2.y, g2.ancho, ROCIO_COMO_JUGAR[1], { cola: 'ninguna', tamano: 14, abajo: false }));
    // Una pieza, tecla por tecla.
    const u = D.unaPieza;
    const rotulo = this._texto(capa, u.x, u.y + 5, 'Una pieza:', { fontSize: '17px', fontStyle: 'bold' });
    let x = u.x + rotulo.width + 12;
    const grupoDe = Object.fromEntries(TECLADO_JUEGO.flat().map(([t, , gr]) => [t, gr]));
    UNA_PIEZA.forEach((letra, i) => {
      this._chipTecla(capa, x, u.y + 2, letra, TONO_GRUPO[grupoDe[letra]]);
      x += 30;
      if (i < UNA_PIEZA.length - 1) {
        this._texto(capa, x + 4, u.y + 5, '→', { fontSize: '17px', fontStyle: 'bold' });
        x += 26;
      }
    });
    this.txtUnaPieza = { x: u.x, y: u.y, ancho: x - u.x, alto: u.alto };
    this._texto(capa, D.atajos.x, D.atajos.y, ATAJOS_JUEGO, { fontSize: '13px', color: GRIS });
    this.botonesPagina.juego = this._botonEnCapa(capa, D.aJugar, '¡A JUGAR!', 'verde', () => this.cerrar(), 28, true);
    this._botonEnCapa(capa, D.siguiente2, 'Siguiente ▶', 'azul', () => this._mostrar('teoria', true), 16);
  }

  /**
   * Teclado de 3 filas (Q W E R, A S D F G y Z X C V), corridas como en un teclado real, con el color de su grupo.
   * @returns {{letra:string, x:number, y:number, ancho:number, alto:number, textos:Phaser.GameObjects.Text[]}[]} cajas (para la prueba)
   */
  _teclado(capa) {
    const t = D.teclado;
    const cajas = [];
    TECLADO_JUEGO.forEach((fila, i) => {
      const fy = t.y + i * (t.alto + t.hueco);
      fila.forEach(([letra, que, grupo], j) => {
        const fx = t.x + i * t.desplazamiento + j * (t.tecla + t.hueco);
        const [claro, oscuro] = TONOS[TONO_GRUPO[grupo]];
        const g = this.add.graphics();
        g.fillStyle(CONTORNO, 0.55).fillRoundedRect(fx, fy + 5, t.tecla, t.alto, 9);
        g.fillStyle(CONTORNO, 1).fillRoundedRect(fx - 3, fy - 3, t.tecla + 6, t.alto + 6, 11);
        g.fillStyle(oscuro, 1).fillRoundedRect(fx, fy, t.tecla, t.alto, 9);
        g.fillStyle(claro, 1).fillRoundedRect(fx, fy, t.tecla, t.alto - 5, 9);
        capa.add(g);
        const l = this._texto(capa, fx + 7, fy + 2, letra, { fontSize: '19px', fontStyle: 'bold', color: '#ffffff', stroke: CONTORNO_HEX, strokeThickness: 3 });
        const dos = que.includes('\n');
        const q = this._texto(capa, fx + 5, fy + (dos ? 25 : 33), que, {
          fontSize: dos ? '10px' : '11px', fontStyle: 'bold', color: '#ffffff', stroke: CONTORNO_HEX, strokeThickness: 2, lineSpacing: -2,
        });
        // Ningún rótulo se sale de su tecla («Herramienta»): se achica hasta caber.
        for (let tam = dos ? 10 : 11; q.width > t.tecla - 7 && tam > 8; ) q.setFontSize(--tam);
        cajas.push({ letra, x: fx, y: fy, ancho: t.tecla, alto: t.alto, textos: [l, q] });
      });
    });
    return cajas;
  }

  /** Tecla pequeña (en «Una pieza» y en la teoría). */
  _chipTecla(capa, x, y, letra, tono = 'gris') {
    const [claro, oscuro] = TONOS[tono];
    const g = this.add.graphics();
    g.fillStyle(CONTORNO, 1).fillRoundedRect(x - 2, y - 2, 28, 28, 7);
    g.fillStyle(oscuro, 1).fillRoundedRect(x, y, 24, 24, 6);
    g.fillStyle(claro, 1).fillRoundedRect(x, y, 24, 20, 6);
    capa.add(g);
    this._texto(capa, x + 12, y + 11, letra, { fontSize: '15px', fontStyle: 'bold', color: '#ffffff', stroke: CONTORNO_HEX, strokeThickness: 3 }).setOrigin(0.5);
  }

  // ---- Pestaña 3 · Colores y teoría ----

  _paginaTeoria(capa) {
    const izq = D.colores;
    this._tarjeta(capa, izq.x, izq.y, izq.ancho, izq.alto);
    let y = izq.y + 12;
    this._texto(capa, izq.x + 16, y, 'Colores de los botones', { fontSize: '17px', fontStyle: 'bold', color: AMARILLO_HEX });
    y += 32;
    const fila = (x0, ancho) => ([clave, frase]) => {
      const g = this.add.graphics();
      g.fillStyle(CONTORNO, 1).fillRoundedRect(x0 - 2, y - 2, 22, 22, 5);
      g.fillStyle(COLORES[clave], 1).fillRoundedRect(x0, y, 18, 18, 4);
      capa.add(g);
      const t = this._texto(capa, x0 + 30, y + 1, frase, { fontSize: '13px', wordWrap: { width: ancho - 46 } });
      y += Math.max(28, t.height + 10);
    };
    COLORES_BOTONES.forEach(fila(izq.x + 16, izq.ancho - 16));
    y += 6;
    this._texto(capa, izq.x + 16, y, 'Radar (arriba a la derecha)', { fontSize: '17px', fontStyle: 'bold', color: AMARILLO_HEX });
    y += 32;
    COLORES_RADAR.forEach(fila(izq.x + 16, izq.ancho - 16));

    const der = D.teoria;
    this._tarjeta(capa, der.x, der.y, der.ancho, der.alto);
    y = der.y + 12;
    this._texto(capa, der.x + 16, y, 'La teoría detrás (tecla O)', { fontSize: '17px', fontStyle: 'bold', color: AMARILLO_HEX });
    y += 32;
    for (const [letra, que] of TEORIA) {
      this._chipTecla(capa, der.x + 16, y - 3, letra, 'gris');
      const t = this._texto(capa, der.x + 52, y, que, { fontSize: '13px', wordWrap: { width: der.ancho - 68 } });
      y += Math.max(33, t.height + 16);
    }
    this._texto(capa, izq.x, izq.y + izq.alto + 16, EQUIVALENCIAS, { fontSize: '12px', color: GRIS, wordWrap: { width: D.aJugar.x - izq.x - 96 } });
    capa.add(rocioCircular(this, D.aJugar.x - 46, D.aJugar.y + D.aJugar.alto / 2, 26, 'feliz'));
    this.botonesPagina.teoria = this._botonEnCapa(capa, D.aJugar, '¡A JUGAR!', 'verde', () => this.cerrar(), 28, true);
  }

  /** Botón caricatura dentro de una página (caja con x, y arriba a la izquierda). */
  _botonEnCapa(capa, caja, texto, tono, accion, tamano = 18, pulso = false) {
    const b = botonCaricatura(this, { x: caja.x + caja.ancho / 2, y: caja.y + caja.alto / 2, ancho: caja.ancho, alto: caja.alto, texto, tono, accion, tamano, pulso });
    capa.add(b.contenedor);
    return b;
  }

  _mostrar(pagina, sonar = false) {
    if (!this.paginas[pagina]) pagina = 'fabrica';
    if (sonar && pagina !== this.pagina) this.planta.sonidos?.foco?.();
    this.pagina = pagina;
    this.registry.set('pestanaAyuda', pagina);
    for (const [clave, capa] of Object.entries(this.paginas)) capa.setVisible(clave === pagina);
    this.placa.fijar(PESTANAS.find((x) => x.clave === pagina).placa);
    this._pintarPestanas();
    // Solo el botón principal de la pestaña visible queda enfocado (Enter lo pulsa).
    for (const [clave, b] of Object.entries(this.botonesPagina)) b.setFoco(clave === pagina);
  }

  contiene() {
    return this.abierto;
  }

  /** Cierra la ayuda y devuelve la simulación a como estaba. */
  cerrar() {
    if (!this.abierto) return;
    this.abierto = false;
    this._desenfocar(false);
    const c = this.planta.celda;
    const menu = this.scene.get('MenuPausa');
    const desdeMenu = menu?.scene.isActive() && menu.abierto;
    const enCuenta = this.scene.get('HUDGeneral')?.enCuenta; // la cuenta 3, 2, 1 reanuda el reloj al terminar
    if (!this._pausaPrevia && !desdeMenu && !enCuenta && !c.deadlock && !c.terminado) this.planta.reloj.reanudar();
    this.scene.stop('Ayuda');
  }
}
