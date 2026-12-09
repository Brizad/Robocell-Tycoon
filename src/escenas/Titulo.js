// Pantalla de título (docs/GDD.md, secciones 18.8, 18.21, 19.15 y 19.16). Primero la portada: la fábrica (imagen generada con
// IA) con zoom lento, chispas y luces, el logo «ROBOCELL TYCOON» en estilo caricatura y «Presiona cualquier tecla». Luego el menú
// principal (mockup_menu.png): la fábrica completa y con vida, con un degradado suave en los bordes; el logo arriba al centro;
// solo 3 botones centrados («▶ JUGAR», «TUTORIAL» y «MÁS ▾» con su submenú); el jugador arriba a la derecha («👤 nombre ▾»); la
// insignia «🏆 Récord» abajo a la izquierda y la Ing. Rocío en un marco circular dorado abajo a la derecha, con su saludo.
// MÁS ▾: Controles, Logros, Mejores puntajes (top 10 y «Borrar puntajes»), Créditos, Ver historia, Generar log (300 casos) y
// Estadísticas (contador público anónimo: totales, 30 días, el año y la actividad reciente). Abajo, la insignia «🌍 N partidas ·
// M visitas» (solo si el servidor del contador responde: desde el ZIP o sin red no sale).
// Ranking público: MÁS → Ranking (Histórico / Esta semana / Recientes) y, sobre la insignia del contador, «🏆 Récord mundial:
// apodo · puntaje». Los dos solo aparecen si el ranking responde.
// Mouse o flechas / W-S mueven el foco (el botón se agranda, brilla y suena); Enter lo activa; Esc vuelve.
// Al entrar por primera vez pide el nombre (máx. 16 caracteres, sin vacío) y recuerda el último.
// Fase 2 (guía 5.7.6): «Generar log» corre solo el núcleo, sin dibujar, hasta 300 casos cerrados y descarga CSV y XES.

import { COLORES, TEXTO_HEX, ANCHO, ALTO } from '../config.js';
import { resaltable } from './resaltar.js';
import { LOGROS_TODOS as LOGROS, LOGROS_FASE2 } from '../sed/logros.js';
import { CONTROLES, CREDITOS } from '../textos.js';
import {
  jugadorActual, fijarJugador, datosJugador, mejoresPuntajes, borrarPuntajes, validarNombre, fechaCorta, guardarLogros, historiaVista,
  recordJugador,
} from '../guardado.js';
import { fondoAnimado, textoCaricatura, retrato } from './personaje.js';
import { botonCaricatura, MenuNavegable, rocioCircular, globoCaricatura, CONTORNO, AMARILLO, AMARILLO_HEX } from './botonJuego.js';
import { empezarPartida } from './Historia.js';
import { Siglas } from '../nombres.js';
import { camaraLogica } from './camara.js';
import { MENU_TITULO as M } from '../disposicion.js';
import { fichaLogro, confirmar, pedirNombre } from './ventanas.js';
import { MODELOS, MARKOV } from '../modelos.js';
import { GeneradorLog } from '../telemetria/generarLog.js';
import { exportarCSV } from '../telemetria/exportarCSV.js';
import { exportarXES } from '../telemetria/exportarXES.js';
import { descargar, nombreArchivo } from '../telemetria/descarga.js';
import { contador, contarEvento } from '../contadorPublico.js';
import { PanelEstadisticas, numero } from './panelEstadisticas.js';
import { ranking } from '../rankingPublico.js';
import { PanelRanking } from './panelRanking.js';

/** Casos cerrados del modo rápido (guía 5.7.6: 300 por defecto). */
export const CASOS_LOG = 300;

export const INTEGRANTES = CREDITOS.integrantes;
const SIN_INTRO = () => new URLSearchParams(globalThis.location?.search ?? '').get('intro') === '0'; // pruebas automáticas

const GRIS = '#8794a3';
const centro = (caja) => ({ x: caja.x + caja.ancho / 2, y: caja.y + caja.alto / 2 });

/** Saludo de Rocío en el menú. */
export const saludoRocio = (nombre) => `¡Hola, ${nombre || 'jefe'}! ¿Listo para el turno?`;

export class Titulo extends Phaser.Scene {
  constructor() {
    super('Titulo');
  }

  create() {
    camaraLogica(this);
    this.cameras.main.setBackgroundColor(COLORES.panel);
    this.cameras.main.fadeIn(350, 22, 27, 34);
    this._ya = false;
    this._modal = null;
    this.submenu = false;
    this.sonidos = this.registry.get('sonidos');
    // Fondo (imagen con zoom lento, chispas y luces) y un degradado suave en los bordes (sin paneles oscuros).
    this.fondo = fondoAnimado(this);
    this.velo = this._degradadoBordes().setAlpha(0);
    this.logo = this._logo();
    // El menú se arma completo y queda oculto durante la portada.
    const antes = new Set(this.children.list);
    this._menu();
    this.objetosMenu = this.children.list.filter((o) => !antes.has(o) && o.visible);
    // Portada «Presiona cualquier tecla»: solo la primera vez que se abre el juego (al volver de una partida va directo al menú).
    // Con ?intro=0 (pruebas automáticas) tampoco sale.
    if (this.registry.get('portadaVista') || SIN_INTRO()) this._mostrarMenu(true);
    else this._portada();
    this.events.once('shutdown', () => this.input.keyboard?.removeAllListeners());
    // Contador público: la insignia y el panel se actualizan cuando llegan datos (y se deja de escuchar al salir).
    const dejar = contador.alCambiar(() => {
      this._refrescarInsignia();
      if (this.panelEstadisticas?.visible) this._dibujarEstadisticas();
    });
    this.events.once('shutdown', dejar);
    // Ranking público: el récord mundial, el botón de MÁS y el panel se actualizan cuando llegan datos.
    const dejarRanking = ranking.alCambiar(() => {
      this._refrescarInsignia();
      if (this.submenu) this._colocarSubmenu();
      if (this.panelRanking?.visible) this._dibujarRanking();
    });
    this.events.once('shutdown', () => {
      dejarRanking();
      this.panelRanking?.destruir();
    });
  }

  /** Degradado suave en los 4 bordes: oscurece las orillas para que se lean el logo, el jugador, el récord y Rocío. */
  _degradadoBordes() {
    const g = this.add.graphics().setDepth(-6);
    const N = 0x0b0e13;
    g.fillGradientStyle(N, N, N, N, 0.78, 0.78, 0, 0).fillRect(0, 0, ANCHO, 150);
    g.fillGradientStyle(N, N, N, N, 0, 0, 0.82, 0.82).fillRect(0, ALTO - 150, ANCHO, 150);
    g.fillGradientStyle(N, N, N, N, 0.6, 0, 0.6, 0).fillRect(0, 0, 170, ALTO);
    g.fillGradientStyle(N, N, N, N, 0, 0.6, 0, 0.6).fillRect(ANCHO - 170, 0, 170, ALTO);
    return g;
  }

  /** Logo «ROBOCELL TYCOON» en estilo caricatura: entra cayendo con rebote y luego flota suave. */
  _logo() {
    const exterior = this.add.container(ANCHO / 2, 86).setDepth(5);
    const interior = this.add.container(0, 0);
    interior.add([textoCaricatura(this, 0, -32, 'ROBOCELL', 66), textoCaricatura(this, 0, 42, 'TYCOON', 40, { arriba: '#ffc04d', abajo: '#ff6a00' })]);
    exterior.add(interior);
    this.tweens.add({ targets: interior, y: -6, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    return exterior;
  }

  _portada() {
    this._fase = 'portada';
    for (const o of this.objetosMenu) o.setVisible(false);
    this.logo.y = -140;
    this.tweens.add({ targets: this.logo, y: 86, duration: 1000, ease: 'Bounce.easeOut', delay: 150 });
    // Franja oscura detrás (se lee sobre el piso de la imagen) y el texto que parpadea.
    this.franjaPresiona = this.add.graphics().setDepth(4);
    this.franjaPresiona.fillStyle(0x000000, 0.55).fillRoundedRect(ANCHO / 2 - 200, 480, 400, 42, 21);
    this.txtPresiona = textoCaricatura(this, ANCHO / 2, 501, 'Presiona cualquier tecla', 24, { arriba: '#ffffff', abajo: '#ffe14d', brillo: false }).setDepth(5);
    this.tweens.add({ targets: this.txtPresiona, alpha: 0.2, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const seguir = () => this._fase === 'portada' && this._mostrarMenu(false);
    this.input.keyboard?.on('keydown', seguir);
    this.input.on('pointerup', seguir);
  }

  /** Pasa de la portada al menú: el logo sube un poco y se achica, los bordes se oscurecen y aparece el menú. */
  _mostrarMenu(inmediato) {
    this.registry.set('portadaVista', true);
    this._fase = 'transicion'; // la misma tecla que cerró la portada no activa un botón del menú
    this._refrescarInsignia();
    const listo = () => {
      this._fase = 'menu';
      if (!jugadorActual()) this._pedirNombre(false); // primera vez: se pide el nombre (sin cancelar)
    };
    for (const o of this.objetosMenu) o.setVisible(true);
    this._actualizarJugador(); // vuelve a mostrar u ocultar lo que depende de los datos
    if (inmediato) {
      this.txtPresiona?.destroy();
      this.franjaPresiona?.destroy();
      this.logo.setPosition(M.logo.cx, M.logo.cy).setScale(M.logo.escala);
      this.velo.setAlpha(1);
      return listo();
    }
    this.sonidos?.clic();
    this.tweens.killTweensOf(this.logo);
    this.txtPresiona?.destroy();
    this.tweens.add({ targets: this.franjaPresiona, alpha: 0, duration: 250, onComplete: () => this.franjaPresiona?.destroy() });
    for (const o of this.objetosMenu) {
      o.setAlpha(0);
      this.tweens.add({ targets: o, alpha: 1, duration: 350, delay: 150 });
    }
    // Rocío entra rebotando desde abajo.
    this.rocio.y = ALTO + 120;
    this.tweens.add({ targets: this.rocio, y: M.rocio.cy, duration: 600, delay: 250, ease: 'Back.easeOut' });
    this.tweens.add({ targets: this.velo, alpha: 1, duration: 400 });
    this.tweens.add({ targets: this.logo, x: M.logo.cx, y: M.logo.cy, scale: M.logo.escala, duration: 450, ease: 'Cubic.easeInOut', onComplete: listo });
  }

  /** ¿El menú acepta botones y teclas? (no en la portada, ni con un panel o una ventana abiertos). */
  libre() {
    return this._fase === 'menu' && !this._modal && !this._paneles().some((p) => p?.visible);
  }

  /** Los paneles que se abren sobre el menú. */
  _paneles() {
    return [this.panel, this.panelLogros, this.panelCreditos, this.panelPuntajes, this.panelEstadisticas, this.panelRanking];
  }

  /** Menú principal: 3 botones, el submenú de MÁS, el jugador, el récord y Rocío. */
  _menu() {
    const boton = (caja, texto, tono, accion, extra = {}) => {
      const c = centro(caja);
      return botonCaricatura(this, { x: c.x, y: c.y, ancho: caja.ancho, alto: caja.alto, texto, tono, accion: () => this.libre() && accion(), ...extra });
    };
    // Los 3 botones del menú principal.
    this.botonJugar = boton(M.jugar, '▶ JUGAR', 'verde', () => this._iniciar(false), { tamano: 34, pulso: true, radio: 16 });
    this.botonTutorial = boton(M.tutorial, 'TUTORIAL', 'azul', () => this._iniciar(true), { tamano: 24 });
    this.botonMas = boton(M.mas, 'MÁS ▾', 'naranja', () => this._verSubmenu(true), { tamano: 24 });
    this.principal = [this.botonJugar, this.botonTutorial, this.botonMas];
    this.navPrincipal = new MenuNavegable(this, this.principal, { activo: () => this.libre() && !this.submenu });

    // Submenú de MÁS: en la misma columna (los 3 botones se esconden). Esc o «◀ Volver» regresan.
    const s = M.submenu;
    const fila = (i) => ({ x: s.x, y: s.y + i * s.paso, ancho: s.ancho, alto: s.alto });
    const opciones = [
      ['Controles', 'gris', () => this._controles(true)],
      ['Logros', 'dorado', () => this._verLogros(true)],
      ['Mejores puntajes', 'dorado', () => this._verPuntajes(true)],
      ['Créditos', 'azul', () => this._creditos(true)],
      ['Ver historia', 'naranja', () => this._verHistoria()],
      [`Generar log (${CASOS_LOG} casos)`, 'morado', () => this._generarLog()],
      ['Ranking', 'dorado', () => this._verRanking(true)],
      ['Estadísticas', 'verde', () => this._verEstadisticas(true)],
      ['◀ Volver', 'gris', () => this._verSubmenu(false)],
    ];
    this.botonesMas = opciones.map(([texto, tono, accion], i) => boton(fila(i), texto, tono, accion, { tamano: 17, radio: 10 }).setVisible(false));
    this.navMas = new MenuNavegable(this, this.botonesMas, { activo: () => this.libre() && this.submenu });
    this.navMas.soltar();
    // Compatibilidad con las pruebas: la lista de los botones que se pueden pulsar ahora.
    this.botones = this.principal;

    this._jugadorChip();
    this._recordInsignia();
    this._rocio();
    this._insigniaMundo();

    this._panelPuntajes();
    this._panel();
    this._panelLogros();
    this._panelCreditos();
    this.panelEstadisticas = new PanelEstadisticas(this, { alCerrar: () => this._verEstadisticas(false) });
    this.panelRanking = new PanelRanking(this, { alCerrar: () => this._verRanking(false), propios: () => [...ranking.apodosPropios(), ...(this.jugador ? [this.jugador] : [])] });
    this._actualizarJugador();
    // Atajos (sin la línea que los listaba, sección 19.16): siguen funcionando para quien los conoce.
    const libre = () => this.libre();
    const sinOtro = (panel) => this._fase === 'menu' && !this._modal && this._paneles().every((p) => p === panel || !p.visible);
    this.input.keyboard?.on('keydown-T', () => libre() && this._iniciar(true));
    this.input.keyboard?.on('keydown-G', () => libre() && this._generarLog());
    this.input.keyboard?.on('keydown-H', () => libre() && this._verHistoria());
    this.input.keyboard?.on('keydown-C', () => sinOtro(this.panel) && this._controles(!this.panel.visible));
    this.input.keyboard?.on('keydown-L', () => sinOtro(this.panelLogros) && this._verLogros(!this.panelLogros.visible));
    this.input.keyboard?.on('keydown-R', () => sinOtro(this.panelCreditos) && this._creditos(!this.panelCreditos.visible));
    this.input.keyboard?.on('keydown-ESC', () => {
      if (this._fase !== 'menu' || this._modal) return;
      const habia = this._paneles().some((p) => p.visible);
      this._controles(false);
      this._verLogros(false);
      this._creditos(false);
      this._verPuntajes(false);
      this._verEstadisticas(false);
      this._verRanking(false);
      if (!habia && this.submenu) this._verSubmenu(false); // Esc en el submenú vuelve a los 3 botones
    });
  }

  /** Muestra el submenú de MÁS (o vuelve a los 3 botones). */
  _verSubmenu(ver) {
    this.submenu = ver;
    for (const b of this.principal) b.setVisible(!ver);
    for (const b of this.botonesMas) b.setVisible(ver);
    this.globo.setVisible(!ver); // el globo de Rocío quedaría bajo la columna del submenú
    this._refrescarInsignia(); // las insignias de abajo también (se esconden mientras MÁS está abierto)
    if (ver) {
      this._colocarSubmenu();
      this.navPrincipal.soltar();
      this.navMas.enfocar(0);
      this.botonesMas.forEach((b, i) => {
        b.contenedor.setAlpha(0).setX(b.x + (i % 2 ? 30 : -30));
        this.tweens.add({ targets: b.contenedor, alpha: 1, x: b.x, duration: 220, delay: i * 30, ease: 'Back.easeOut' });
      });
    } else {
      this.navMas.soltar();
      this.navPrincipal.enfocar(2);
    }
    this.botones = ver ? this.botonesMas : this.principal;
  }

  /** «👤 nombre ▾» arriba a la derecha: abre la ventana para cambiar de jugador. */
  _jugadorChip() {
    const z = M.jugador;
    this.chipJugador = this.add.graphics();
    this.txtJugador = this.add.text(z.x + z.ancho - 14, z.y + z.alto / 2, '', {
      fontFamily: 'Arial', fontSize: '16px', fontStyle: 'bold', color: '#ffffff', stroke: '#1a1206', strokeThickness: 3,
    }).setOrigin(1, 0.5);
    this.botonCambiar = this.add.rectangle(z.x, z.y, z.ancho, z.alto, 0xffffff, 0).setOrigin(0).setInteractive({ useHandCursor: true });
    this.botonCambiar.on('pointerover', () => { this._chipEncima = true; this._dibujarChip(); this.sonidos?.foco?.(); });
    this.botonCambiar.on('pointerout', () => { this._chipEncima = false; this._dibujarChip(); });
    this.botonCambiar.on('pointerup', () => this.libre() && this._pedirNombre(true));
  }

  _dibujarChip() {
    const z = M.jugador;
    const ancho = Math.min(z.ancho, this.txtJugador.width + 28);
    const x = z.x + z.ancho - ancho;
    const g = this.chipJugador.clear();
    g.fillStyle(CONTORNO, 0.85).fillRoundedRect(x, z.y, ancho, z.alto, z.alto / 2);
    g.lineStyle(this._chipEncima ? 3 : 2, AMARILLO, 1).strokeRoundedRect(x, z.y, ancho, z.alto, z.alto / 2);
    this.botonCambiar.setPosition(x, z.y).setSize(ancho, z.alto);
    this.botonCambiar.input?.hitArea.setSize(ancho, z.alto);
  }

  /** Insignia «🏆 Récord: N» abajo a la izquierda (sale de la tabla «Mejores puntajes»: el mismo dato). */
  _recordInsignia() {
    const z = M.record;
    this.insignia = this.add.graphics();
    this.txtRecord = this.add.text(z.x + 16, z.y + z.alto / 2, '', {
      fontFamily: 'Arial', fontSize: '18px', fontStyle: 'bold', color: AMARILLO_HEX, stroke: '#1a1206', strokeThickness: 3,
    }).setOrigin(0, 0.5);
    // Compatibilidad: el resumen del jugador (récord y logros) lo leen las pruebas.
    this.txtResumen = this.txtRecord;
  }

  /** Rocío feliz en su marco circular dorado y el globo con el saludo a su izquierda. */
  _rocio() {
    this.rocio = rocioCircular(this, M.rocio.cx, M.rocio.cy, M.rocio.radio, 'feliz');
    this.tweens.add({ targets: this.rocio, angle: { from: -3, to: 3 }, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.globo = globoCaricatura(this, M.globo.x, M.globo.y + M.globo.alto, M.globo.ancho, saludoRocio(jugadorActual()), { cola: 'derecha' });
  }

  /**
   * Insignia «🌍 N partidas · M visitas» abajo (entre el récord y el globo de Rocío, sin tapar nada). Solo sale si el contador
   * público respondió; tocarla abre «Estadísticas».
   */
  _insigniaMundo() {
    const c = this._insignia(M.estadisticas, 0x5aa6f5, () => this._verEstadisticas(true));
    this.insigniaMundo = c.contenedor;
    this.txtMundo = c.texto;
    this._fijarMundo = c.fijar;
    const r = this._insignia(M.mundial, AMARILLO, () => this._verRanking(true));
    this.insigniaRecordMundial = r.contenedor;
    this.txtRecordMundial = r.texto;
    this._fijarRecordMundial = r.fijar;
  }

  /** Insignia en forma de píldora (contorno oscuro y borde de color) que se ajusta a su texto; tocarla abre su panel. */
  _insignia(z, borde, alTocar) {
    const contenedor = this.add.container(z.x, z.y).setVisible(false);
    const fondo = this.add.graphics();
    const texto = this.add.text(12, z.alto / 2, '', {
      fontFamily: 'Arial', fontSize: '14px', fontStyle: 'bold', color: '#ffffff', stroke: '#1a1206', strokeThickness: 3,
    }).setOrigin(0, 0.5);
    const zona = this.add.rectangle(0, 0, z.ancho, z.alto, 0xffffff, 0).setOrigin(0).setInteractive({ useHandCursor: true });
    zona.on('pointerup', () => this.libre() && alTocar());
    contenedor.add([fondo, texto, zona]);
    const fijar = (s) => {
      texto.setScale(1).setText(s);
      texto.setScale(Math.min(1, (z.ancho - 24) / texto.width));
      const ancho = Math.min(z.ancho, texto.displayWidth + 24);
      fondo.clear();
      fondo.fillStyle(CONTORNO, 0.85).fillRoundedRect(0, 0, ancho, z.alto, z.alto / 2);
      fondo.lineStyle(2, borde, 1).strokeRoundedRect(0, 0, ancho, z.alto, z.alto / 2);
      zona.setSize(ancho, z.alto);
      zona.input?.hitArea.setSize(ancho, z.alto);
    };
    return { contenedor, texto, fijar };
  }

  /** Las dos insignias públicas de abajo: solo con datos, fuera de la portada y con MÁS cerrado (quedarían bajo su columna). */
  _refrescarInsignia() {
    const libre = this._fase !== 'portada' && !this.submenu;
    const d = contador.datos;
    this.insigniaMundo.setVisible(!!d && libre);
    if (d) {
      const p = d.totales.partida_iniciada ?? 0;
      const v = d.totales.visita ?? 0;
      this._fijarMundo(`🌍 ${numero(p)} ${p === 1 ? 'partida' : 'partidas'} · ${numero(v)} ${v === 1 ? 'visita' : 'visitas'}`);
    }
    const r = ranking.disponible === true ? ranking.datos : null;
    this.insigniaRecordMundial.setVisible(!!r && libre);
    if (r) {
      const top = r.historico[0];
      this._fijarRecordMundial(top ? `🏆 Récord mundial: ${top.apodo} · ${numero(top.puntaje)}` : '🏆 Récord mundial: ¡sé el primero!');
    }
  }

  /**
   * Coloca los botones visibles de MÁS uno debajo de otro: «Ranking» solo aparece si el ranking público respondió (desde el
   * ZIP, con npm run dev o sin red no sale y los demás suben).
   */
  _colocarSubmenu() {
    const s = M.submenu;
    let fila = 0;
    for (const b of this.botonesMas) {
      const ver = this.submenu && (b.texto.text !== 'Ranking' || ranking.disponible === true);
      b.setVisible(ver);
      if (!ver) continue;
      b.y = s.y + fila * s.paso + s.alto / 2;
      b.contenedor.setY(b.y);
      fila++;
    }
  }

  /** MÁS → Ranking: abre el panel y pide la tabla al servidor. */
  _verRanking(ver) {
    this.panelRanking.setVisible(ver);
    if (!ver) return;
    this._dibujarRanking();
    ranking.cargar().then(() => this.panelRanking.visible && this._dibujarRanking()).catch(() => {});
  }

  _dibujarRanking() {
    if (ranking.disponible === false) return this._verRanking(false);
    this.panelRanking.dibujar(ranking.datos, ranking.datos ? 'listo' : 'cargando');
  }

  /** MÁS → Estadísticas: abre el panel y pide datos frescos al servidor (si no hay servidor, un aviso). */
  _verEstadisticas(ver) {
    this.panelEstadisticas.setVisible(ver);
    if (!ver) return;
    this._dibujarEstadisticas(contador.datos ? null : 'cargando');
    contador.cargar().then(() => this.panelEstadisticas.visible && this._dibujarEstadisticas()).catch(() => {});
  }

  _dibujarEstadisticas(forzar = null) {
    const estado = forzar ?? (contador.datos ? 'listo' : contador.disponible === false ? 'sin_servicio' : 'cargando');
    this.panelEstadisticas.dibujar(contador.datos, estado);
  }

  /** Créditos: integrantes, curso, universidad y año, y la nota de las imágenes generadas con IA. */
  _panelCreditos() {
    const x0 = 170, y0 = 56, ancho = 620, alto = 428;
    this.panelCreditos = this.add.container(0, 0).setVisible(false).setDepth(10);
    const fondo = this.add.rectangle(0, 0, ANCHO, ALTO, 0x000000, 0.7).setOrigin(0).setInteractive();
    fondo.on('pointerup', () => this._creditos(false));
    const marco = this.add.graphics();
    marco.fillStyle(COLORES.panel, 1).fillRoundedRect(x0, y0, ancho, alto, 8);
    marco.lineStyle(2, 0xd4af37, 1).strokeRoundedRect(x0, y0, ancho, alto, 8);
    const atrapa = this.add.rectangle(x0, y0, ancho, alto, 0, 0).setOrigin(0).setInteractive();
    const foto = retrato(this, x0 + 24, y0 + 64, 170, 'feliz');
    const X = x0 + 24 + foto.ancho + 24;
    const ancho2 = x0 + ancho - 24 - X;
    const e = (y, texto, estilo = {}) => this.add.text(X, y0 + y, texto, { fontFamily: 'Arial', fontSize: '14px', color: TEXTO_HEX.texto, wordWrap: { width: ancho2 }, ...estilo });
    const etiqueta = (y, texto) => e(y, texto, { fontSize: '11px', fontStyle: 'bold', color: GRIS });
    const objetos = [
      fondo, marco, atrapa, foto,
      this.add.text(x0 + 24, y0 + 18, 'Créditos', { fontFamily: 'Arial', fontSize: '22px', fontStyle: 'bold', color: '#d4af37' }),
      etiqueta(64, 'EQUIPO'),
      e(82, CREDITOS.integrantes.join('\n'), { fontSize: '17px', fontStyle: 'bold', lineSpacing: 4 }),
      etiqueta(168, 'CURSO'),
      e(186, `${CREDITOS.curso}\n${CREDITOS.universidad} · ${CREDITOS.anio}`, { lineSpacing: 3 }),
      etiqueta(240, 'ARTE'),
      e(258, `${CREDITOS.imagenes}. Los estados, el piso y el HUD se dibujan en código.`, { fontSize: '13px' }),
      etiqueta(318, 'SONIDO'),
      e(336, CREDITOS.sonido, { fontSize: '13px' }),
    ];
    const cerrar = resaltable(this.add.rectangle(x0 + ancho / 2 - 70, y0 + alto - 58, 140, 44, COLORES.banda).setOrigin(0).setInteractive({ useHandCursor: true }));
    cerrar.on('pointerup', () => this._creditos(false));
    objetos.push(cerrar, this.add.text(x0 + ancho / 2, y0 + alto - 36, 'Cerrar', { fontFamily: 'Arial', fontSize: '14px', fontStyle: 'bold', color: TEXTO_HEX.texto }).setOrigin(0.5));
    this.panelCreditos.add(objetos);
  }

  _creditos(ver) {
    this.panelCreditos.setVisible(ver);
  }

  /** «Ver historia»: la Ing. Rocío cuenta otra vez la introducción y se vuelve al título. */
  _verHistoria() {
    if (this._ya || this._modal) return;
    if (!jugadorActual()) return this._pedirNombre(false);
    this._ya = true;
    this.cameras.main.fadeOut(300, 22, 27, 34);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Historia', { siguiente: null }));
  }

  /** Abre la ventana del nombre. Cancelable solo si ya hay un jugador. */
  _pedirNombre(cancelable) {
    if (this._modal) return;
    this._modal = pedirNombre(this, (nombre) => {
      fijarJugador(nombre);
      this._actualizarJugador();
    }, { inicial: cancelable ? jugadorActual() ?? '' : '', cancelable, validar: validarNombre, alCerrar: () => this._libre() });
  }

  /** Se llama al cerrar cualquier ventana (nombre, confirmación o ficha de logro). */
  _libre() {
    this._modal = null;
  }

  _actualizarJugador() {
    const nombre = jugadorActual();
    this.jugador = nombre;
    this.txtJugador.setText(`👤 ${nombre ?? '—'} ▾`);
    this._dibujarChip();
    const r = recordJugador(nombre ?? '');
    this.txtRecord.setText(`🏆 Récord: ${r ?? '—'}`);
    const z = M.record;
    this.insignia.clear();
    const ancho = Math.max(z.ancho * 0.7, this.txtRecord.width + 32);
    this.insignia.fillStyle(CONTORNO, 0.85).fillRoundedRect(z.x, z.y, ancho, z.alto, 10);
    this.insignia.lineStyle(2, AMARILLO, 1).strokeRoundedRect(z.x, z.y, ancho, z.alto, 10);
    this.globo?.fijar(saludoRocio(nombre));
    this._dibujarPuntajes();
    this._rehacerLogros();
  }

  // ---- Mejores puntajes (top 10), en MÁS → Mejores puntajes ----

  /** Panel con la tabla «Mejores puntajes» (top 10), «Borrar puntajes» y «Cerrar». */
  _panelPuntajes() {
    const z = { x: 220, y: 30, ancho: 520, alto: 480 };
    this._geoPuntajes = z;
    this.panelPuntajes = this.add.container(0, 0).setVisible(false).setDepth(10);
    const fondo = this.add.rectangle(0, 0, ANCHO, ALTO, 0x000000, 0.7).setOrigin(0).setInteractive();
    fondo.on('pointerup', () => this._verPuntajes(false));
    const g = this.add.graphics();
    g.fillStyle(COLORES.panel, 0.97).fillRoundedRect(z.x, z.y, z.ancho, z.alto, 10);
    g.lineStyle(3, AMARILLO, 1).strokeRoundedRect(z.x, z.y, z.ancho, z.alto, 10);
    const atrapa = this.add.rectangle(z.x, z.y, z.ancho, z.alto, 0, 0).setOrigin(0).setInteractive();
    const titulo = this.add.text(z.x + 20, z.y + 14, 'Mejores puntajes', { fontFamily: 'Arial', fontSize: '22px', fontStyle: 'bold', color: AMARILLO_HEX });
    this.COLUMNAS = [z.x + 20, z.x + 52, z.x + 240, z.x + 330, z.x + 400];
    const cabecera = ['#', 'Nombre', 'Puntaje', 'Turno', 'Fecha'].map((c, i) =>
      this.add.text(this.COLUMNAS[i], z.y + 52, c, { fontFamily: 'Arial', fontSize: '12px', fontStyle: 'bold', color: GRIS }));
    this.filasPuntajes = this.add.container(0, 0);
    this.txtSinPuntajes = this.add.text(z.x + z.ancho / 2, z.y + 200, 'Todavía no hay puntajes.\nJuega una partida para entrar en la tabla.\n(El tutorial no cuenta.)', {
      fontFamily: 'Arial', fontSize: '14px', color: GRIS, align: 'center',
    }).setOrigin(0.5);
    // «Borrar puntajes» (con confirmación dentro del juego) y «Cerrar».
    const by = z.y + z.alto - 56;
    const borrar = resaltable(this.add.rectangle(z.x + 20, by, 150, 44, COLORES.panel).setOrigin(0).setInteractive({ useHandCursor: true }), [1, COLORES.fallo, 0.8]);
    const tBorrar = this.add.text(z.x + 95, by + 22, 'Borrar puntajes', { fontFamily: 'Arial', fontSize: '13px', fontStyle: 'bold', color: '#e57373' }).setOrigin(0.5);
    borrar.on('pointerup', () => {
      if (this._modal) return;
      this._modal = confirmar(this, '¿Borrar la tabla de mejores puntajes?\nLos logros de cada jugador se conservan.', () => {
        borrarPuntajes();
        this._actualizarJugador();
      }, { alCerrar: () => this._libre() });
    });
    this.botonBorrar = borrar;
    const cerrar = resaltable(this.add.rectangle(z.x + z.ancho - 160, by, 140, 44, COLORES.banda).setOrigin(0).setInteractive({ useHandCursor: true }));
    cerrar.on('pointerup', () => this._verPuntajes(false));
    const tCerrar = this.add.text(z.x + z.ancho - 90, by + 22, 'Cerrar', { fontFamily: 'Arial', fontSize: '14px', fontStyle: 'bold', color: TEXTO_HEX.texto }).setOrigin(0.5);
    this.panelPuntajes.add([fondo, g, atrapa, titulo, ...cabecera, this.filasPuntajes, this.txtSinPuntajes, borrar, tBorrar, cerrar, tCerrar]);
  }

  _verPuntajes(ver) {
    if (ver) this._dibujarPuntajes();
    this.panelPuntajes.setVisible(ver);
  }

  _dibujarPuntajes() {
    const z = this._geoPuntajes;
    const lista = mejoresPuntajes();
    this.filasPuntajes.removeAll(true);
    this.txtSinPuntajes.setVisible(lista.length === 0);
    lista.forEach((p, i) => {
      const y = z.y + 76 + i * 33;
      const yo = p.nombre === this.jugador;
      if (i % 2 === 0) this.filasPuntajes.add(this.add.rectangle(z.x + 10, y - 6, z.ancho - 20, 30, 0xffffff, 0.04).setOrigin(0));
      const estilo = { fontFamily: 'Arial', fontSize: '14px', fontStyle: yo ? 'bold' : 'normal', color: i === 0 ? AMARILLO_HEX : yo ? TEXTO_HEX.espera : TEXTO_HEX.texto };
      [String(i + 1), p.nombre, String(p.puntaje), `${p.turno} de 3`, fechaCorta(p.fecha)].forEach((v, k) =>
        this.filasPuntajes.add(this.add.text(this.COLUMNAS[k], y, v, estilo)));
    });
  }

  // ---- Logros (cada uno abre su ficha) ----

  _panelLogros() {
    this.panelLogros = this.add.container(0, 0).setVisible(false).setDepth(10);
    const x0 = 160;
    const y0 = 40;
    const ancho = ANCHO - 320;
    const fondo = this.add.rectangle(0, 0, ANCHO, ALTO, 0x000000, 0.7).setOrigin(0).setInteractive();
    fondo.on('pointerup', () => this._verLogros(false));
    const marco = this.add.graphics();
    marco.fillStyle(COLORES.panel, 1).fillRoundedRect(x0, y0, ancho, 460, 8);
    marco.lineStyle(2, 0xd4af37, 1).strokeRoundedRect(x0, y0, ancho, 460, 8);
    const atrapa = this.add.rectangle(x0, y0, ancho, 460, 0, 0).setOrigin(0).setInteractive();
    this.tituloLogros = this.add.text(x0 + 20, y0 + 14, '', { fontFamily: 'Arial', fontSize: '20px', fontStyle: 'bold', color: '#d4af37' });
    const ayuda = this.add.text(x0 + 20, y0 + 44, 'Toca un logro para ver qué significa y cómo se gana.', { fontFamily: 'Arial', fontSize: '12px', color: GRIS });
    this.listaLogros = this.add.container(0, 0);
    const cerrar = resaltable(this.add.rectangle(x0 + ancho / 2 - 70, y0 + 404, 140, 44, COLORES.banda).setOrigin(0).setInteractive({ useHandCursor: true }));
    cerrar.on('pointerup', () => this._verLogros(false));
    const tc = this.add.text(x0 + ancho / 2, y0 + 426, 'Cerrar', { fontFamily: 'Arial', fontSize: '14px', fontStyle: 'bold', color: TEXTO_HEX.texto }).setOrigin(0.5);
    this.panelLogros.add([fondo, marco, atrapa, this.tituloLogros, ayuda, this.listaLogros, cerrar, tc]);
    this._geoLogros = { x0, y0, ancho };
  }

  _rehacerLogros() {
    const { x0, y0, ancho } = this._geoLogros;
    const d = datosJugador(this.jugador ?? '');
    this.listaLogros.removeAll(true);
    const ganados = LOGROS.filter((l) => d.logros[l.id]).length;
    this.tituloLogros.setText(`Logros de ${this.jugador ?? '—'} (${ganados} de ${LOGROS.length})`);
    // Dos columnas: los 6 de la Fase 1 a la izquierda y los 4 de la Fase 2 (L7 a L10) a la derecha.
    const fase2 = new Set(LOGROS_FASE2.map((l) => l.id));
    const colAncho = (ancho - 52) / 2;
    const columnas = [LOGROS.filter((l) => !fase2.has(l.id)), LOGROS.filter((l) => fase2.has(l.id))];
    columnas.forEach((lista, c) => {
      const cx = x0 + 20 + c * (colAncho + 12);
      this.listaLogros.add(this.add.text(cx, y0 + 62, c === 0 ? 'Fase 1' : 'Fase 2 · Markov y Event Log', { fontFamily: 'Arial', fontSize: '11px', fontStyle: 'bold', color: GRIS }));
      lista.forEach((l, i) => {
        const ganado = l.id in d.logros;
        const y = y0 + 78 + i * 53;
        const rect = resaltable(this.add.rectangle(cx, y, colAncho, 48, ganado ? 0x3a2f10 : 0x0d1117).setOrigin(0).setInteractive({ useHandCursor: true }), [1, ganado ? 0xd4af37 : COLORES.banda, 1]);
        rect.on('pointerup', () => this._abrirFicha(l));
        const nombre = this.add.text(cx + 10, y + 5, `${ganado ? '★' : '☆'}  ${l.nombre}`, { fontFamily: 'Arial', fontSize: '13px', fontStyle: 'bold', color: ganado ? '#d4af37' : TEXTO_HEX.texto });
        const desc = this.add.text(cx + 10, y + 24, l.descripcion, { fontFamily: 'Arial', fontSize: '10px', color: GRIS, wordWrap: { width: colAncho - 20 } });
        const estado = this.add.text(cx + colAncho - 8, y + 6, ganado ? 'Ganado' : 'Bloqueado', {
          fontFamily: 'Arial', fontSize: '10px', fontStyle: 'bold', color: ganado ? TEXTO_HEX.operacion : '#566170',
        }).setOrigin(1, 0);
        this.listaLogros.add([rect, nombre, desc, estado]);
      });
    });
  }

  _abrirFicha(l) {
    if (this._modal) return;
    const d = datosJugador(this.jugador ?? '');
    this._modal = fichaLogro(this, l, { ganado: l.id in d.logros, fecha: d.logros[l.id], alCerrar: () => this._libre() });
  }

  _verLogros(ver) {
    if (ver) this._rehacerLogros();
    this.panelLogros.setVisible(ver);
  }

  /** Panel con la tabla de controles (oculto hasta pulsar "Controles"). */
  _panel() {
    const x0 = 110;
    const y0 = 36;
    const ancho = ANCHO - 220;
    this.panel = this.add.container(0, 0).setVisible(false).setDepth(10);
    const fondo = this.add.rectangle(0, 0, ANCHO, ALTO, 0x000000, 0.7).setOrigin(0).setInteractive();
    const marco = this.add.graphics();
    marco.fillStyle(COLORES.panel, 1);
    marco.fillRect(x0, y0, ancho, 468);
    marco.lineStyle(2, COLORES.banda, 1);
    marco.strokeRect(x0, y0, ancho, 468);
    const estilo = (extra = {}) => ({ fontFamily: 'Arial', fontSize: '13px', color: TEXTO_HEX.texto, ...extra });
    const objetos = [fondo, marco, this.add.text(x0 + 16, y0 + 12, 'Controles', estilo({ fontSize: '20px', fontStyle: 'bold' }))];
    ['Acción', 'Mouse y teclado', 'Táctil'].forEach((c, i) => objetos.push(this.add.text(x0 + 16 + [0, 300, 530][i], y0 + 48, c, estilo({ fontStyle: 'bold', color: TEXTO_HEX.espera }))));
    // Nombres sencillos (sección 19.16): «Fresadora (CNC)» y «Carrito (AGV)», con la sigla solo la primera vez.
    const siglas = new Siglas();
    CONTROLES.forEach((fila, r) => fila.forEach((c, i) => objetos.push(this.add.text(x0 + 16 + [0, 300, 530][i], y0 + 72 + r * 20, siglas.texto(c), estilo({ fontSize: '12px' })))));
    const cerrar = resaltable(this.add.rectangle(x0 + ancho / 2, y0 + 442, 140, 34, COLORES.banda).setInteractive({ useHandCursor: true }));
    cerrar.on('pointerup', () => this._controles(false));
    objetos.push(cerrar, this.add.text(x0 + ancho / 2, y0 + 442, 'Cerrar', estilo({ fontStyle: 'bold' })).setOrigin(0.5));
    this.panel.add(objetos);
  }

  _controles(ver) {
    this.panel.setVisible(ver);
  }

  /**
   * Modo rápido (guía 5.7.6): GeneradorLog por tramos de 120 s de simulación en cada cuadro, con barra de progreso; al terminar
   * descarga los dos archivos. Misma semilla = mismo log que scripts/generar-logs.mjs (log base).
   */
  _generarLog() {
    if (this._modal || this._ya) return;
    const W = 520, H = 216, x0 = (ANCHO - W) / 2, y0 = (ALTO - H) / 2;
    const c = this.add.container(0, 0).setDepth(100);
    const velo = this.add.rectangle(0, 0, ANCHO, ALTO, 0x000000, 0.6).setOrigin(0).setInteractive();
    const caja = this.add.rectangle(x0, y0, W, H, COLORES.panel).setOrigin(0).setStrokeStyle(2, COLORES.mantenimiento);
    const titulo = this.add.text(x0 + W / 2, y0 + 22, 'Generando el Event Log (modo rápido)', { fontFamily: 'Arial', fontSize: '16px', fontStyle: 'bold', color: TEXTO_HEX.texto }).setOrigin(0.5);
    const barraFondo = this.add.rectangle(x0 + 30, y0 + 60, W - 60, 20, COLORES.banda).setOrigin(0);
    const barra = this.add.rectangle(x0 + 30, y0 + 60, 0, 20, COLORES.operacion).setOrigin(0);
    const txt = this.add.text(x0 + W / 2, y0 + 118, '', { fontFamily: 'Arial', fontSize: '13px', color: TEXTO_HEX.texto, align: 'center' }).setOrigin(0.5);
    const cerrar = this.add.rectangle(x0 + W / 2, y0 + H - 28, 140, 40, COLORES.banda).setStrokeStyle(2, COLORES.texto, 0.9).setInteractive({ useHandCursor: true }).setVisible(false);
    const txtCerrar = this.add.text(x0 + W / 2, y0 + H - 28, 'Cerrar', { fontFamily: 'Arial', fontSize: '15px', fontStyle: 'bold', color: TEXTO_HEX.texto }).setOrigin(0.5).setVisible(false);
    c.add([velo, caja, titulo, barraFondo, barra, txt, cerrar, txtCerrar]);
    this._modal = c;
    const g = new GeneradorLog({ modelos: MODELOS, cadena: MARKOV.herramienta, redRepuestos: MARKOV.redRepuestos, casos: CASOS_LOG });
    this.generador = g;
    const fin = () => {
      const op = g.opcionesExportar;
      const reg = g.registrador;
      const nombres = [['csv', exportarCSV(reg, op), 'text/csv'], ['xes', exportarXES(reg, op), 'application/xml']].map(([ext, contenido, tipo]) => {
        const nombre = nombreArchivo(reg, ext);
        descargar(nombre, contenido, tipo);
        return nombre;
      });
      const r = g.resumen();
      titulo.setText('Event Log listo');
      txt.setText([`${CASOS_LOG} casos cerrados · ${r.eventos} eventos · ${Math.round(r.segundos)} s simulados`, 'Descargados:', ...nombres].join('\n'));
      this.ultimoLog = { nombres, ...r };
      contarEvento('log_exportado'); // contador público (anónimo, en segundo plano)
      if (this.jugador) {
        guardarLogros(this.jugador, ['analista']); // L10: un log de 300 casos cerrados
        this._actualizarJugador();
      }
      cerrar.setVisible(true);
      txtCerrar.setVisible(true);
    };
    const paso = () => {
      const t0 = performance.now();
      let f = 0;
      while (!g.terminado && performance.now() - t0 < 12) f = g.avanzar(120); // ~12 ms por cuadro: la barra sigue animada
      f = Math.min(1, g.cerrados / CASOS_LOG);
      barra.width = (W - 60) * f;
      txt.setText(`${g.cerrados} de ${CASOS_LOG} casos cerrados · ${g.registrador.resumen.eventos} eventos`);
      if (g.terminado) {
        this.events.off('update', paso);
        fin();
      }
    };
    this.events.on('update', paso);
    cerrar.on('pointerup', () => {
      c.destroy();
      this._libre();
    });
  }

  /**
   * Fundido de salida y paso a la planta (con una Partida nueva: normal o tutorial). La primera vez de cada jugador antes sale
   * la historia de introducción (sección 19.15), que al terminar empieza la partida.
   */
  _iniciar(tutorial) {
    if (this._ya || this._modal) return;
    const jugador = jugadorActual();
    if (!jugador) return this._pedirNombre(false);
    this._ya = true;
    const conHistoria = !historiaVista(jugador) && !SIN_INTRO();
    this.cameras.main.fadeOut(300, 22, 27, 34);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      if (conHistoria) return this.scene.start('Historia', { siguiente: tutorial ? 'tutorial' : 'jugar' });
      empezarPartida(this, tutorial);
    });
  }
}
