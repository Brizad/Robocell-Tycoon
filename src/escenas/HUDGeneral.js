// HUD de partida (escena superpuesta, no la afecta el zoom de la planta). Zonas de docs/GDD.md, sección 14, y docs/arte.md, sección 8:
//   Arriba izquierda  x 8–200,  y 8–48     Reloj del turno (s restantes), número de turno y velocidad actual
//   Arriba centro     x 438–630, y 8–48    Puntaje y barra de objetivo: "Piezas 2/5", progreso y tiempo restante
//   Arriba derecha    x 760–952, y 8–48    Radar del Árbol de Cobertura (calculado por la Celda con explorar(red, M, 1))
//   Abajo izquierda   x 8–360,  y 450–532  Fichas por lugar (p1..p9, y p10 con el Controlador)
//   Fase 2 (guía 5.6): «k = n» en el panel del turno, botón x8 y, en x 364–420, los botones «Markov» (M) y «Log» (E)
//   Abajo derecha     x 540–952, y 450–532 Alertas (las dibuja Alertas.js en la planta)
// Además, los botones táctiles (velocidad, pausa e inspector) en los huecos de arriba y la BARRA DE CONTROL fija (sección 18.20):
// los 7 botones del brazo (y 400–446, a la izquierda), «Fresar» de cada CNC (a la derecha) y, en el hueco de abajo entre las
// fichas y las alertas, «Atender AGV 1», «Atender AGV 2» y «Controlador de celda». Cada botón (y su tecla) dispara UN evento.
// No hay textos de ayuda fijos: las explicaciones salen solo al pasar el mouse o tocar un botón.
// Modos de vista (docs/GDD.md, sección 19.13; tecla O y botón «Modo análisis (O)» / «Modo juego (O)» bajo el radar): en Modo juego
// se esconden el panel de fichas p1–p10, el contador k, el indicador de Markov, los nombres del radar (M0, M1…) y los botones
// Markov, Log, Insp. y Red; el radar queda como un solo círculo de color. Las teclas M, I, E, L y B funcionan en los dos modos.

import { COLORES, TEXTO_HEX, PUNTOS, VELOCIDADES, UMBRAL_AVISO, PASOS_AVISO } from '../config.js';
import { nombreMarcado } from '../sed/cobertura.js';
import { dibujarFicha } from '../arte/tokens.js';
import { ACCIONES } from '../entrada/gestorEntrada.js';
import { Alertas } from '../entidades/Alertas.js';
import { camaraLogica } from './camara.js';
import { avisoTurno, tarjetaTurno, TIP_RADAR, etiquetasEntregas, cuentaEntrega, horaTurno, fraseMision, ROCIO, horaDelDia, relojMinutos } from '../textos.js';
import { Comentarista, DURA_ROCIO_MS } from '../rocio.js';
import { retrato } from './personaje.js';
import { rocioCircular, globoCaricatura, texturaCircular } from './botonJuego.js';
import { crearTecla, panelCaricatura } from './teclaJuego.js';
import { VERBOS, PREVENTIVOS, CONTEXTUALES, BARRA, resolver, describir, progresoFresado, textoTooltip, textoTooltipJuego } from '../sed/controles.js';
import { Siglas, entregaJuego, rotuloBoton } from '../nombres.js';
import { MODO_ANALISIS, textoBotonModo, TIP_MODO, TIP_RADAR_JUEGO } from '../vista.js';
import { dibujarHerramienta, colorHerramienta } from '../arte/herramienta.js';
import { aspectoDe } from '../arte/estados.js';
import { resaltable } from './resaltar.js';
import { alMantener } from './mantener.js';
import { ZONAS, BOTONES, BOTON_TACTIL, BOTON_DE_VERBO, LISTA_LOG, MENU_EXPORTAR, RADAR_JUEGO, MISION, ROCIO_JUEGO, TONO_TECLA, barraTeclas } from '../disposicion.js';
import { exportarCSV } from '../telemetria/exportarCSV.js';
import { exportarXES } from '../telemetria/exportarXES.js';
import { descargar, nombreArchivo } from '../telemetria/descarga.js';
import { contarEvento } from '../contadorPublico.js';

const ANCHO_HUD = 960;
/** Textura circular de la cara de Rocío (feliz o preocupada) para su marco dorado; null si no hay imagen. */
const texturaCara = (escena, animo, radio) => texturaCircular(escena, animo === 'preocupada' ? 'rocio_preocupada' : 'rocio_feliz', radio);
/** Milisegundos que la tarjeta de misión se lee antes de la cuenta 3, 2, 1. */
export const MS_LECTURA_MISION = 2200;
const NIVELES = { verde: COLORES.operacion, amarillo: COLORES.espera, rojo: COLORES.fallo };
const ESTILO = (extra = {}) => ({ fontFamily: 'Arial', fontSize: '11px', color: TEXTO_HEX.texto, ...extra });

export class HUDGeneral extends Phaser.Scene {
  constructor() {
    super('HUDGeneral');
  }

  create() {
    camaraLogica(this);
    this.planta = this.scene.get('Planta');
    this.celda = this.planta.celda;
    this.partida = this.planta.partida;
    this.rects = []; // zonas que bloquean el clic hacia la planta
    this._sobre = null;
    this._claves = {};

    this._fondo();
    this._relojTurno();
    // Las alertas viven en esta escena (la de más arriba): ningún panel las tapa (docs/GDD.md, sección 18.3).
    this.siglas = new Siglas(); // Modo juego: «Fresadora (CNC)» y «Carrito (AGV)» con la sigla solo la primera vez (19.16)
    this.alertas = new Alertas(this, this.celda, () => this.planta.modoVista);
    this._zona(ZONAS.alertas);
    this._puntaje();
    this._tarjetasPedidos();
    this._radar();
    this._panelFichas();
    this._botonesTactiles();
    this._botonModo();
    this._barraControl();
    this._contadorLog();
    this._menuExportar();
    this._tooltip();
    this._avisoLogro();
    this._tarjetaInicio();
    this._rocioEnJuego();
    this._logros = [];
    this._bajaLogro = (logro) => this._logros.push(logro);
    this.planta.events.on('logro', this._bajaLogro);
    this.destacarTutorial = null; // botón del HUD que señala el tutorial (se ve aunque el modo lo esconda)
    this._claveVista = '';
    this._alModo = () => {
      this._sobre = null;
      if (this.enAnalisis) this._callarRocio(); // Rocío solo habla en Modo juego
    };
    this.planta.events.on('modoVista', this._alModo);
    this._aplicarVista();
    this.events.on('shutdown', () => {
      this.planta.events.off('logro', this._bajaLogro);
      this.planta.events.off('modoVista', this._alModo);
      this.alertas.destruir();
    });
  }

  /** Con el Inspector abierto esta escena se oculta y no recibe clics (docs/GDD.md, sección 18.21); vuelve al cerrarlo. */
  modoInspector(ocultar) {
    this.scene.setVisible(!ocultar);
    if (this.input) this.input.enabled = !ocultar;
    if (ocultar) this._sobre = null;
    this.scene.get('HUDMaquina')?.input && (this.scene.get('HUDMaquina').input.enabled = !ocultar);
  }

  /** Verdadero si el punto cae sobre el HUD (el clic no llega a la planta). */
  contiene(x, y) {
    return this.rects.some((r) => (!r.activa || r.activa()) && x >= r.x && x <= r.x + r.ancho && y >= r.y && y <= r.y + r.alto);
  }

  /** Modo análisis: se ve todo el HUD que pide la guía (docs/GDD.md, sección 19.13). */
  get enAnalisis() {
    return this.planta.modoVista === MODO_ANALISIS;
  }

  _zona(r) {
    this.rects.push(r);
  }

  _fondo() {
    // Sección 19.17: paneles redondeados con contorno grueso y sombra, como los del menú.
    const g = this.add.graphics();
    panelCaricatura(g, ZONAS.reloj.x, ZONAS.reloj.y, ZONAS.reloj.ancho, ZONAS.reloj.alto);
    panelCaricatura(g, BOTONES.pausa.x - 4, 2, BOTONES.vel8.x + BOTON_TACTIL + 4 - (BOTONES.pausa.x - 4), 50);
    panelCaricatura(g, ZONAS.puntaje.x, ZONAS.puntaje.y, ZONAS.puntaje.ancho, ZONAS.puntaje.alto);
    panelCaricatura(g, ZONAS.radar.x, ZONAS.radar.y, BOTONES.modo.x + BOTONES.modo.ancho - ZONAS.radar.x, ZONAS.radar.alto);
    for (const z of [ZONAS.reloj, ZONAS.puntaje]) this._zona(z);
    // El radar cambia con el modo de vista: en Modo juego es solo la luz.
    this.fondoRadar = { completo: this.add.graphics(), juego: this.add.graphics() };
    this._zona({ ...ZONAS.radar, activa: () => this.enAnalisis });
    this._zona({ ...RADAR_JUEGO, activa: () => !this.enAnalisis });
    // Modo análisis: panel de las fichas, entre la planta y la barra de teclas.
    this.fondoFichas = this.add.graphics();
    panelCaricatura(this.fondoFichas, ZONAS.fichas.x, ZONAS.fichas.y, ZONAS.fichas.ancho, ZONAS.fichas.alto, { radio: 8 });
    this._zona({ ...ZONAS.fichas, activa: () => this.enAnalisis });
  }

  // ---- Event Log (guía 5.7.5): contador bajo el radar y lista de los últimos 10 eventos (tecla L) ----

  _contadorLog() {
    // El contador va dentro del botón «Log» (docs/arte.md 13.3): «Log» y debajo los casos cerrados; el detalle, al pasar el mouse.
    const b = BOTONES.log;
    this.botonLog.texto.setY(13);
    this.txtLog = this.add.text(b.ancho / 2, 29, '0', ESTILO({ fontSize: '9px', fontStyle: 'bold', color: '#ffffff' })).setOrigin(0.5);
    this.botonLog.cara.add(this.txtLog);
    // Lista (oculta hasta pulsar L).
    const L = LISTA_LOG;
    this.listaLog = this.add.container(0, 0).setDepth(60).setVisible(false);
    const g = this.add.graphics();
    g.fillStyle(COLORES.panel, 0.95).fillRect(L.x, L.y, L.ancho, L.alto);
    g.lineStyle(1, COLORES.mantenimiento, 1).strokeRect(L.x, L.y, L.ancho, L.alto);
    this.txtListaTitulo = this.add.text(L.x + 8, L.y + 5, 'Últimos 10 eventos del log', ESTILO({ fontStyle: 'bold' }));
    const cerrar = this.add.text(L.x + L.ancho - 8, L.y + 6, 'L o Esc: cerrar', ESTILO({ fontSize: '9px', color: '#8b949e' })).setOrigin(1, 0);
    this.txtLista = this.add.text(L.x + 8, L.y + 24, '', { fontFamily: 'Consolas, monospace', fontSize: '10px', color: TEXTO_HEX.texto, lineSpacing: 4 });
    this.listaLog.add([g, this.txtListaTitulo, cerrar, this.txtLista]);
    this._firmaLista = '';
  }

  /** Menú de la tecla E (guía 5.7.6): CSV, XES y «Solo casos cerrados». Botones de 44 px de alto para el dedo. */
  _menuExportar() {
    const M = MENU_EXPORTAR;
    this.soloCerrados = false;
    this.menuExportar = this.add.container(0, 0).setDepth(60).setVisible(false);
    const g = this.add.graphics();
    g.fillStyle(COLORES.panel, 0.97).fillRect(M.x, M.y, M.ancho, M.alto);
    g.lineStyle(2, COLORES.mantenimiento, 1).strokeRect(M.x, M.y, M.ancho, M.alto);
    const titulo = this.add.text(M.x + 8, M.y + 6, 'Exportar Event Log', ESTILO({ fontStyle: 'bold' }));
    const ayuda = this.add.text(M.x + M.ancho - 8, M.y + 7, 'E o Esc: cerrar', ESTILO({ fontSize: '9px', color: '#8b949e' })).setOrigin(1, 0);
    // Casilla «Solo casos cerrados».
    const caja = this.add.rectangle(M.x + 8, M.y + 26, M.ancho - 16, 32, COLORES.banda).setOrigin(0).setInteractive({ useHandCursor: true });
    this.marcaCerrados = this.add.graphics();
    const txtCaja = this.add.text(M.x + 36, M.y + 42, 'Solo casos cerrados', ESTILO({ fontSize: '12px' })).setOrigin(0, 0.5);
    caja.on('pointerup', () => { this.soloCerrados = !this.soloCerrados; this._dibujarMarcaCerrados(); this.planta.sonidos.clic(); });
    const hijos = [g, titulo, ayuda, caja, this.marcaCerrados, txtCaja];
    this.botonesExportar = {};
    [['csv', 'CSV (Excel)'], ['xes', 'XES (PM4Py)']].forEach(([formato, etiqueta], i) => {
      const x = M.x + 8 + i * 114;
      const r = this.add.rectangle(x, M.y + 64, 106, 44, COLORES.operacion).setOrigin(0).setInteractive({ useHandCursor: true });
      resaltable(r, [2, COLORES.texto, 0.5]);
      const t = this.add.text(x + 53, M.y + 86, etiqueta, ESTILO({ fontSize: '12px', fontStyle: 'bold' })).setOrigin(0.5);
      r.on('pointerup', () => this.exportarLog(formato));
      hijos.push(r, t);
      this.botonesExportar[formato] = r;
    });
    // Últimos eventos (lo mismo que la tecla L): cierra el menú y abre la lista.
    const rl = this.add.rectangle(M.x + 8, M.y + 114, M.ancho - 16, 38, COLORES.banda).setOrigin(0).setInteractive({ useHandCursor: true });
    resaltable(rl, [2, COLORES.texto, 0.5]);
    const tl = this.add.text(M.x + M.ancho / 2, M.y + 133, 'Ver últimos 10 eventos (L)', ESTILO({ fontSize: '12px' })).setOrigin(0.5);
    rl.on('pointerup', () => {
      this.alternarMenuExportar();
      if (!this.listaLogAbierta) this.alternarListaLog();
    });
    hijos.push(rl, tl);
    this.botonesExportar.lista = rl;
    this.menuExportar.add(hijos);
    this._dibujarMarcaCerrados();
  }

  _dibujarMarcaCerrados() {
    const M = MENU_EXPORTAR;
    const g = this.marcaCerrados.clear();
    g.lineStyle(2, COLORES.texto, 1).strokeRect(M.x + 14, M.y + 34, 16, 16);
    if (this.soloCerrados) g.lineStyle(3, COLORES.operacion, 1).lineBetween(M.x + 17, M.y + 42, M.x + 21, M.y + 47).lineBetween(M.x + 21, M.y + 47, M.x + 28, M.y + 37);
  }

  get menuExportarAbierto() {
    return this.menuExportar?.visible ?? false;
  }

  /** Tecla E, botón Log o Esc: abre o cierra el menú de exportación. */
  alternarMenuExportar() {
    const ver = !this.menuExportar.visible;
    this.menuExportar.setVisible(ver);
    if (ver) {
      this._zonaMenu = { ...MENU_EXPORTAR };
      this._zona(this._zonaMenu);
    } else {
      this.rects = this.rects.filter((r) => r !== this._zonaMenu);
    }
    this.planta.sonidos?.clic?.();
  }

  /** Descarga el log de la partida en CSV o XES (guía 5.7.6). */
  exportarLog(formato) {
    const reg = this.planta.registrador;
    if (!reg) return null;
    const op = { soloCerrados: this.soloCerrados };
    const contenido = formato === 'csv' ? exportarCSV(reg, op) : exportarXES(reg, op);
    const nombre = nombreArchivo(reg, formato, this.soloCerrados ? '_cerrados' : '');
    descargar(nombre, contenido, formato === 'csv' ? 'text/csv' : 'application/xml');
    this.planta.exportaciones = (this.planta.exportaciones ?? 0) + 1;
    contarEvento('log_exportado'); // contador público (anónimo, en segundo plano)
    const casos = new Set(reg.filas(op).map((f) => f.Case_ID)).size;
    this.planta.logros?.alExportar?.(reg.cerrados); // L10 «Analista»: 200 casos cerrados o más
    this.alertas.avisar(`Log exportado: ${nombre} (${casos} casos)`, 'operacion');
    this.planta.sonidos.clic();
    return nombre;
  }

  /** Texto del contador: «Casos: abiertos / cerrados · Eventos: n» (guía 5.7.5). */
  get textoContadorLog() {
    const r = this.planta.registrador?.resumen ?? { abiertos: 0, cerrados: 0, eventos: 0 };
    return `Casos: ${r.abiertos} / ${r.cerrados} · Eventos: ${r.eventos}`;
  }

  get listaLogAbierta() {
    return this.listaLog?.visible ?? false;
  }

  /** Tecla L, clic en el contador o Esc: abre o cierra la lista de los últimos eventos. */
  alternarListaLog() {
    const ver = !this.listaLog.visible;
    if (ver) this.scene.get('HUDMaquina')?.cerrar?.(); // el panel lateral ocupa el mismo sitio (sección 19.18)
    this.listaLog.setVisible(ver);
    if (ver) {
      this._zonaLista = { ...LISTA_LOG };
      this._zona(this._zonaLista);
      this._firmaLista = '';
    } else {
      this.rects = this.rects.filter((r) => r !== this._zonaLista);
    }
    this.planta.sonidos?.clic?.();
  }

  _dibujarLog() {
    const reg = this.planta.registrador;
    if (!reg) return;
    const r = reg.resumen;
    this.txtLog.setText(String(r.cerrados));
    if (!this.listaLog.visible) return;
    const firma = String(r.eventos);
    if (firma === this._firmaLista) return;
    this._firmaLista = firma;
    const filas = reg.ultimos(10);
    const hora = (iso) => iso.slice(11, 19);
    this.txtLista.setText(filas.length === 0 ? 'Todavía no hay eventos: carga una CNC.' : filas.map((e) =>
      `${e.caso} ${e.actividad.padEnd(15)} ${e.recurso.padEnd(9)} ${e.markov.slice(0, 8).padEnd(8)} ${hora(e.inicio)}→${hora(e.finMarca)}`).join('\n'));
  }

  // ---- Arriba izquierda: reloj, turno y velocidad ----

  _relojTurno() {
    const z = ZONAS.reloj;
    // Sección 19.17: «TURNO 1 · 06:00» (la hora del día avanza con el turno) y el tiempo como reloj «⏱ 2:36».
    this.txtTurno = this.add.text(z.x + 10, z.y + 5, '', ESTILO({ fontStyle: 'bold', color: '#ffc12e' }));
    this.txtTiempo = this.add.text(z.x + 10, z.y + 19, '', ESTILO({ fontSize: '19px', fontStyle: 'bold' }));
    // La velocidad ya la dicen las teclas x1…x8 y la pausa su tecla: el texto queda oculto (se sigue actualizando).
    this.txtVelocidad = this.add.text(z.x + 8, z.y + 28, '', ESTILO({ fontSize: '9px', color: '#8794a3' })).setVisible(false);
    // Fase 2: paso k de las cadenas de Markov, a la derecha del reloj (docs/arte.md, sección 13.3). Solo en Modo análisis.
    this.txtK = this.add.text(z.x + z.ancho - 7, z.y + 22, '', ESTILO({ fontSize: '10px', fontStyle: 'bold', color: TEXTO_HEX.espera })).setOrigin(1, 0);
    // Fase 2 (guía 5.7.3, punto 5): indicador de Markov, un cuadro de 12 px por CNC con el color de su herramienta. Parpadea en
    // amarillo a 2 Hz si P(Ruptura en 3 pasos) ≥ umbral del GDD. Va en la línea de la velocidad (en la del turno no cabe
    // con «Turno 0 · tutorial»). Clic: abre el panel de Markov en esa CNC.
    this.indicadorMarkov = null;
    if (this.celda.herramientas) {
      const g = this.add.graphics().setDepth(5);
      const cuadros = ['CNC1', 'CNC2'].map((cnc, i) => {
        const r = { x: z.x + z.ancho - 34 + i * 14, y: z.y + 7, ancho: 11, alto: 11, cnc };
        const zona = this.add.rectangle(r.x - 2, r.y - 2, 16, 16, 0, 0.001).setOrigin(0).setInteractive({ useHandCursor: true });
        zona.on('pointerover', () => { this._sobre = { texto: this._tipMarkov(cnc) }; });
        zona.on('pointerout', () => { this._sobre = null; });
        zona.on('pointerup', () => {
          const panel = this.scene.get('PanelMarkov');
          if (panel.abierto) panel.elegirCNC(cnc);
          else this.planta.abrirPanelMarkov?.(cnc);
        });
        r.zona = zona;
        return r;
      });
      this.indicadorMarkov = { g, cuadros };
    }
    // F1: fps y tiempo de simulación, debajo del panel del turno y solo mientras está activo.
    this.txtFps = this.add
      .text(8, 104, '', ESTILO({ fontSize: '11px', color: TEXTO_HEX.espera, backgroundColor: 'rgba(22,27,34,0.8)', padding: { x: 5, y: 3 } }))
      .setDepth(50)
      .setVisible(false);
  }

  // ---- Arriba centro: puntaje y piezas / meta ----

  _puntaje() {
    const z = ZONAS.puntaje;
    // Sección 19.17: ★ y el puntaje en una columna; a la derecha «Piezas 2/6», la barra de la meta (con brillo) y el tiempo o la racha.
    this.add.text(z.x + 26, z.y + 4, '★', ESTILO({ fontSize: '14px', color: '#ffc12e' })).setOrigin(0.5, 0);
    this.txtPuntaje = this.add.text(z.x + 26, z.y + 20, '', ESTILO({ fontSize: '17px', fontStyle: 'bold', color: '#ffc12e' })).setOrigin(0.5, 0);
    this.txtPiezas = this.add.text(z.x + 58, z.y + 4, '', ESTILO({ fontSize: '13px', fontStyle: 'bold' }));
    this.txtResta = this.add.text(z.x + z.ancho - 8, z.y + 33, '', ESTILO({ fontSize: '9px' })).setOrigin(1, 0);
    this.barraObjetivo = this.add.graphics();
    this._claveObjetivo = '';
  }

  _dibujarObjetivo() {
    const c = this.celda;
    const z = ZONAS.puntaje;
    const tutorial = this.partida.tutorial;
    const piezas = c.estadisticas.piezas;
    const meta = tutorial ? Math.max(1, piezas) : c.turno.meta;
    const clave = `${piezas}|${meta}`;
    if (clave === this._claveObjetivo) return;
    this._claveObjetivo = clave;
    const g = this.barraObjetivo;
    const [x, y, ancho, alto] = [z.x + 58, z.y + 21, z.ancho - 66, 10];
    g.clear();
    g.lineStyle(1, COLORES.banda, 1);
    g.lineBetween(z.x + 52, z.y + 6, z.x + 52, z.y + z.alto - 6);
    // Barra redondeada: fondo oscuro, relleno naranja (dorado al cumplir la meta) con un brillo arriba y una marca por pieza.
    g.fillStyle(0x0d1117, 1).fillRoundedRect(x - 1, y - 1, ancho + 2, alto + 2, 5);
    const k = Math.min(1, piezas / meta);
    if (k > 0) {
      g.fillStyle(piezas >= meta ? 0xffd463 : 0xffaa45, 1).fillRoundedRect(x, y, Math.max(alto, ancho * k), alto, 4);
      g.fillStyle(0xffffff, 0.45).fillRoundedRect(x + 2, y + 1, Math.max(alto - 4, ancho * k - 4), 3, 2);
    }
    g.lineStyle(1, 0x0d1117, 0.8);
    for (let i = 1; i < meta; i++) g.lineBetween(x + (ancho * i) / meta, y, x + (ancho * i) / meta, y + alto); // una división por pieza
  }

  // ---- Arriba al centro, debajo del puntaje: entregas de metal como tarjetas con cuenta regresiva (docs/GDD.md, secciones 18.7 y 18.20) ----

  _tarjetasPedidos() {
    this.tarjetas = [0, 1, 2].map((i) => {
      const x = ZONAS.tarjetas.x + i * 122;
      return {
        x, g: this.add.graphics(),
        titulo: this.add.text(x + 59, 56, '', ESTILO({ fontSize: '10px', fontStyle: 'bold' })).setOrigin(0.5, 0),
        clave: '',
      };
    });
    this.masPedidos = this.add.text(ZONAS.tarjetas.x + ZONAS.tarjetas.ancho + 4, 62, '', ESTILO({ fontSize: '11px', fontStyle: 'bold', color: TEXTO_HEX.espera }));
    // Contenedor: se desplaza hacia el lado libre cuando el HUD de una máquina está abierto (no tapa su título ni sus pestañas).
    this.contTarjetas = this.add.container(0, 0, [...this.tarjetas.flatMap((t) => [t.g, t.titulo]), this.masPedidos]);
    this._zona(ZONAS.tarjetas);
  }

  _dibujarTarjetas() {
    const c = this.celda;
    const ahora = c.reloj.ahora;
    const vence = c.turno.pedidosVencen !== false;
    const limite = c.plazoEntrega;
    const lista = c.pedidos.slice(0, 3);
    // "AGV 1 trae metal · 12 s": qué AGV atender y cuánto le queda a la entrega (verde > amarillo > rojo).
    const rotulos = etiquetasEntregas(lista, { AGV1: c.estado('AGV1'), AGV2: c.estado('AGV2') });
    this.tarjetas.forEach((t, i) => {
      const p = lista[i];
      const cuenta = p ? cuentaEntrega(p, ahora, limite, vence) : null;
      const rotulo = p ? (this.enAnalisis ? rotulos[i].texto : entregaJuego(rotulos[i])) : '';
      const clave = p ? `${p.id}|${rotulo}|${cuenta.texto}|${Math.round(cuenta.fraccion * 40)}` : '-';
      if (clave === t.clave) return;
      t.clave = clave;
      const g = t.g;
      g.clear();
      if (!p) {
        t.titulo.setText('');
        return;
      }
      const color = COLORES[cuenta.nivel];
      g.fillStyle(COLORES.panel, 0.9);
      g.fillRoundedRect(t.x, 52, 118, 34, 4);
      g.lineStyle(1.5, color, 1);
      g.strokeRoundedRect(t.x, 52, 118, 34, 4);
      // Barra del tiempo que le queda a la entrega.
      g.fillStyle(COLORES.banda, 0.8);
      g.fillRect(t.x + 6, 74, 106, 7);
      g.fillStyle(color, 1);
      g.fillRect(t.x + 6, 74, 106 * Math.max(0.02, cuenta.fraccion), 7);
      t.titulo.setText(`${rotulo} · ${cuenta.texto}`).setColor(cuenta.nivel === 'fallo' ? TEXTO_HEX.fallo : cuenta.nivel === 'espera' ? TEXTO_HEX.espera : TEXTO_HEX.texto);
    });
    this.masPedidos.setText(c.pedidos.length > 3 ? `+${c.pedidos.length - 3}` : '');
  }

  // ---- Arriba derecha: radar ----

  _radar() {
    const z = ZONAS.radar;
    this.radarG = this.add.graphics();
    // Modo análisis: los últimos 3 marcados (el de la derecha es el actual) y, debajo, «Radar: verde».
    this.radarNombre = this.add.text(z.x + 48, z.y + 2, '', ESTILO({ fontSize: '20px', fontStyle: 'bold' })).setVisible(false);
    this.radarTitulo = this.add.text(z.x + 92, z.y + 32, 'Radar', ESTILO({ fontSize: '9px', color: '#8794a3' })).setOrigin(0.5, 0);
    this.radarUltimos = this.add.text(0, 0, '', ESTILO({ fontSize: '8px' })).setVisible(false);
    // Al pasar el mouse (o tocar): qué significa el nombre del marcado y cada color. En Modo juego, solo la luz y una frase.
    const zona = this.add.rectangle(z.x, z.y, z.ancho, z.alto, 0x000000, 0).setOrigin(0).setInteractive({ useHandCursor: true });
    this.zonaRadar = zona;
    zona.on('pointerover', (p) => {
      if (!this.enAnalisis) { this._sobre = { texto: TIP_RADAR_JUEGO, hasta: p?.wasTouch ? this.time.now + 4000 : undefined }; return; }
      const h = this.celda.historialMarcados;
      const nombre = (h.length ? nombreMarcado(h[h.length - 1].M) : null) ?? 'M0';
      this._sobre = { texto: TIP_RADAR.replace('M6', nombre), hasta: p?.wasTouch ? this.time.now + 4000 : undefined };
    });
    zona.on('pointerout', () => { this._sobre = null; });
    this.radarMini = this.add.graphics();
    this.radarNombres = [];
    this._claveRadar = '';
  }

  // ---- Abajo izquierda: fichas por lugar ----

  _panelFichas() {
    const z = ZONAS.fichas;
    this.fichasG = this.add.graphics();
    this.celdasFichas = [];
    this._lugaresMostrados = 0;
    this.fichasTextos = [];
    this._zonaFichas = z;
  }

  /** Reconstruye las celdas si cambió la cantidad de lugares (con el Controlador hay p10). */
  _armarFichas() {
    const z = this._zonaFichas;
    this.fichasTextos.forEach((t) => t.destroy());
    this.celdasFichas.forEach((c) => c.zona.destroy());
    this.fichasTextos = [];
    this.celdasFichas = [];
    const lugares = this.celda.red.lugares;
    const ancho = Math.floor((z.ancho - 4) / 10); // 10 lugares (con el Controlador) caben en la zona: 34 px cada uno
    lugares.forEach((l, j) => {
      const x = z.x + 2 + j * ancho;
      this.fichasTextos.push(this.add.text(x + ancho / 2, z.y + 4, l.id, ESTILO({ fontSize: '9px', color: '#8794a3' })).setOrigin(0.5, 0));
      const contador = this.add.text(x + ancho / 2, z.y + 58, '', ESTILO({ fontSize: '11px', fontStyle: 'bold' })).setOrigin(0.5, 0);
      const nombre = this.add.text(x + ancho / 2, z.y + 70, l.nombre.replace(/_/g, ' ').slice(0, 9), ESTILO({ fontSize: '7px', color: '#8794a3' })).setOrigin(0.5, 0);
      this.fichasTextos.push(contador, nombre);
      const zona = this.add.rectangle(x, z.y, ancho, z.alto, 0xffffff, 0).setOrigin(0).setInteractive();
      zona.on('pointerover', (p) => { this._sobre = { texto: `${l.id} ${l.nombre}: ${this.celda.red.M[j]} de ${l.k} ficha${l.k === 1 ? '' : 's'}`, hasta: p?.wasTouch ? this.time.now + 2500 : undefined }; });
      zona.on('pointerout', () => { this._sobre = null; });
      this.celdasFichas.push({ j, x: x + ancho / 2, contador, zona, nombre: l.nombre });
    });
    this._lugaresMostrados = lugares.length;
  }

  _dibujarFichas() {
    const red = this.celda.red;
    if (this._lugaresMostrados !== red.lugares.length) this._armarFichas();
    const g = this.fichasG;
    g.clear();
    const z = this._zonaFichas;
    for (const c of this.celdasFichas) {
      const m = red.M[c.j];
      // Cada ficha con su forma y color (docs/arte.md, sección 6): 14 px de alto en este panel.
      dibujarFicha(g, c.nombre, c.x, z.y + 38, m > 0 ? 1 : 0.22, 0.7);
      c.contador.setText(`${m}/${red.lugares[c.j].k}`).setColor(m > 0 ? TEXTO_HEX.texto : '#566170');
    }
  }

  // ---- Botones táctiles: velocidad, pausa e inspector ----

  _boton(x, y, ancho, alto, etiqueta, accion, tip, opciones = {}) {
    // Sección 19.17: tecla caricatura (contorno grueso, sombra abajo, se hunde al pulsar).
    const k = crearTecla(this, { x, y, ancho, alto, tono: opciones.tono ?? 'gris', texto: etiqueta, fuente: opciones.fuente ?? '12px' });
    const { rect } = k;
    resaltable(rect, [2, 0xffc12e, 0]); // borde amarillo con el puntero encima
    // Con el mouse la explicación dura mientras el puntero está encima; con un toque desaparece sola a los 2,5 s.
    rect.on('pointerover', (p) => { this._sobre = { texto: typeof tip === 'function' ? tip() : tip, hasta: p?.wasTouch ? this.time.now + 2500 : undefined }; });
    rect.on('pointerout', () => { this._sobre = null; k.hundir(false); });
    rect.on('pointerdown', () => k.hundir(true));
    rect.on('pointerup', () => { k.hundir(false); this.planta.sonidos.clic(); accion(); });
    const zona = opciones.zona ?? { x, y, ancho, alto };
    if (opciones.activa) zona.activa = opciones.activa;
    this._zona(zona);
    return k;
  }

  /** Muestra u oculta un botón entero (su cara, su texto y su zona de clic). */
  _verBoton(b, v) {
    if (b.caja.visible !== v || b.rect.visible !== v) b.setVisible(v);
  }

  _botonesTactiles() {
    const emitir = (accion, datos) => () => this.planta.entrada.emisor.emit(accion, datos);
    this.botonesVelocidad = {};
    VELOCIDADES.forEach((v) => {
      const b = BOTONES[`vel${v}`];
      this.botonesVelocidad[v] = this._boton(b.x, b.y, BOTON_TACTIL, BOTON_TACTIL, `x${v}`, emitir(ACCIONES.VELOCIDAD, { valor: v }), `Velocidad de la simulación x${v} (tecla ${v})`, { fuente: '14px' });
    });
    // Sección 19.17: íconos en vez de palabras (⏸ ▶, 🔊 🔇, ?, ⛶).
    this.botonPausa = this._boton(BOTONES.pausa.x, BOTONES.pausa.y, BOTON_TACTIL, BOTON_TACTIL, '⏸', emitir(ACCIONES.PAUSA), 'Pausa y menú (P o Espacio): continuar, reiniciar el turno, ayuda, sonido y título', { fuente: '18px' });
    this.botonInspector = this._boton(BOTONES.inspector.x, BOTONES.inspector.y, BOTONES.inspector.ancho, BOTONES.inspector.alto, 'Insp.', emitir(ACCIONES.INSPECTOR), 'Inspector (I): ecuación de estado y árbol de cobertura; pausa la simulación', { fuente: '11px', activa: () => this.enAnalisis });
    this.botonRed = this._boton(BOTONES.red.x, BOTONES.red.y, BOTONES.red.ancho, BOTONES.red.alto, 'Red', emitir(ACCIONES.RED_PETRI), 'Red de Petri (B): muestra las fichas y las transiciones sobre la planta', { fuente: '11px', activa: () => this.enAnalisis });
    this.botonAyuda = this._boton(BOTONES.ayuda.x, BOTONES.ayuda.y, BOTON_TACTIL, BOTON_TACTIL, '?', emitir(ACCIONES.AYUDA), 'Ayuda: cómo se juega, atajos, controles y colores (?)', { fuente: '22px' });
    this.botonSilencio = this._boton(BOTONES.silencio.x, BOTONES.silencio.y, BOTON_TACTIL, BOTON_TACTIL, '🔊', emitir(ACCIONES.SILENCIO), () => (this.planta.sonidos.silenciado ? 'Activar el sonido (N)' : 'Silenciar el sonido (N)'), { fuente: '17px' });
    this.botonPantalla = this._boton(BOTONES.pantalla.x, BOTONES.pantalla.y, BOTON_TACTIL, BOTON_TACTIL, '⛶', emitir(ACCIONES.PANTALLA_COMPLETA), 'Pantalla completa (K)', { fuente: '22px' });
    // Fase 2: panel de Markov (M, no pausa) y exportar el Event Log (E: menú CSV / XES, guía 5.7.6).
    const { markov, log } = BOTONES;
    this.botonMarkov = this._boton(markov.x, markov.y, markov.ancho, markov.alto, 'Markov', emitir(ACCIONES.PANEL_MARKOV), 'Panel de Markov (M): la cadena de desgaste de la herramienta. No pausa la simulación', { fuente: '10px', tono: 'morado', activa: () => this._seVe('markov') });
    this.botonLog = this._boton(log.x, log.y, log.ancho, log.alto, 'Log', emitir(ACCIONES.EXPORTAR_LOG), () => `${this.textoContadorLog}. E: exportar CSV o XES · L: últimos 10 eventos`, { fuente: '11px', activa: () => this._seVe('log') });
  }

  _dibujarTactiles() {
    const r = this.celda.reloj;
    for (const [v, b] of Object.entries(this.botonesVelocidad)) {
      b.activo = r.velocidad === Number(v);
      b.setTono(b.activo ? 'verde' : 'gris');
    }
    this.botonMarkov.setTono(this.scene.get('PanelMarkov')?.abierto ? 'azul' : 'morado');
    // Pausa: ⏸ mientras corre; ▶ (y amarilla) en pausa.
    this.botonPausa.setTono(r.enPausa ? 'dorado' : 'gris');
    const icono = r.enPausa ? '▶' : '⏸';
    if (this.botonPausa.texto.text !== icono) this.botonPausa.texto.setText(icono);
    const mudo = this.planta.sonidos.silenciado;
    if (mudo !== this._mudo) {
      this._mudo = mudo;
      this.botonSilencio.texto.setText(mudo ? '🔇' : '🔊');
      this.botonSilencio.setTono(mudo ? 'rojo' : 'gris');
    }
    this.botonInspector.setTono(this.scene.get('Inspector')?.abierto ? 'azul' : 'gris');
    this.botonRed.setTono(this.planta.vistaRed?.activa ? 'azul' : 'gris');
  }

  // ---- Barra de control fija: un botón (y una tecla) por evento del autómata ----

  _barraControl() {
    this.controles = {};
    // De izquierda a derecha como en la pantalla (sección 19.14), centrada abajo (19.17). Fase 2: junto a cada «Fresar», su
    // herramienta (V). Sin cadenas de Markov no hay teclas de herramienta y la barra se vuelve a centrar.
    const porId = new Map([...VERBOS, ...PREVENTIVOS, ...CONTEXTUALES].map((v) => [v.id, v]));
    const verbos = BARRA.filter((id) => this.celda.herramientas || !id.startsWith('herr')).map((id) => porId.get(id));
    const claves = new Set(verbos.map((v) => BOTON_DE_VERBO[v.id]));
    const lugar = barraTeclas((clave) => claves.has(clave) || clave === 'controlador');
    for (const v of verbos) {
      const clave = BOTON_DE_VERBO[v.id];
      const { x, y, ancho, alto } = lugar[clave];
      const cnc = v.id.startsWith('fresar');
      const herr = v.id.startsWith('herr');
      const k = crearTecla(this, {
        x, y, ancho, alto, tono: TONO_TECLA[clave], letra: v.tecla, alinear: herr ? 'centro' : 'izquierda', fuente: cnc ? '11px' : '10px',
        texto: herr ? '' : rotuloBoton(v.id, { verbo: v.verbo }, this.enAnalisis),
      });
      resaltable(k.rect, [2, 0xffc12e, 0]);
      const b = Object.assign(k, { id: v.id, clave, tecla: k.letra, cnc, herr, firma: '', tipo: 'gris' });
      const rect = k.rect;
      // Mouse: al pasar por encima sale el tooltip (en rojo o gris, la razón en 2 líneas: simple y formal).
      // Táctil: mantener presionado 0,5 s muestra el tooltip y al soltar no dispara el evento.
      rect.on('pointerdown', (p) => {
        this._hundir(b, true);
        b.largo?.remove();
        b.tipLargo = false;
        if (p?.wasTouch) {
          b.largo = alMantener(this, () => {
            b.tipLargo = true;
            this._sobre = { texto: this._tipControl(describir(this.celda, v.id)), hasta: this.time.now + 3500 };
          });
        }
      });
      rect.on('pointerup', () => {
        this._hundir(b, false);
        b.largo?.remove();
        if (b.tipLargo) { b.tipLargo = false; return; }
        this.pulsarControl(v.id, 'puntero');
      });
      rect.on('pointerout', () => { this._hundir(b, false); b.largo?.remove(); if (!b.tipLargo) this._sobre = null; });
      rect.on('pointerover', (p) => { if (!p?.wasTouch) this._sobre = { texto: this._tipControl(describir(this.celda, v.id)) }; });
      this._zona({ x, y, ancho, alto });
      this.controles[v.id] = b;
    }
    // Controlador de celda (compra, no es un evento del autómata): tecla gris de sistema, al final de la barra.
    const { x, y, ancho, alto } = lugar.controlador;
    const b = this._boton(x, y, ancho, alto, 'Controlador\nde celda (−150)', () => this._comprarControlador(), () => this._explicarControlador(), { fuente: '9px' });
    this.controlador = Object.assign(b, { clave: '' });
  }

  /** La tecla se hunde mientras está pulsada. */
  _hundir(b, abajo) {
    b.hundir(abajo);
  }

  /**
   * Pulsa un control (clic, toque o tecla): pide SU evento a la Celda por medio de la planta y da la respuesta visual.
   * @returns {object|null} resultado de ejecutar el verbo, o null si el juego no acepta controles ahora.
   */
  pulsarControl(id, origen = 'tecla') {
    // Las teclas R y V eligen su botón según el estado (R: «Reparar» de la CNC en Falla; V: la herramienta que toca).
    const b = this.controles[id] ?? this.controles[resolver(this.celda, id)];
    const r = this.planta.pulsarControl(id);
    if (!b || !r) return r;
    this._hundir(b, true);
    this.time.delayedCall(110, () => this._hundir(b, false));
    // Con TECLA no sale ningún tooltip (no se frena el ritmo): solo el temblor, el sonido y el −15 si es rojo.
    // Con el mouse, el tooltip de 2 líneas sigue a la vista.
    if (origen !== 'tecla' && !r.ok && !r.reparar) this._sobre = { texto: this._tipControl(r), hasta: this.time.now + 3000 };
    return r;
  }

  /** Texto del indicador de Markov al pasar el mouse: "CNC 1 · herramienta: Desgaste_Medio · riesgo en 3 pasos 0,20". */
  _tipMarkov(cnc) {
    const h = this.celda.herramientas;
    const r = h.riesgo(cnc, PASOS_AVISO);
    const aviso = r >= UMBRAL_AVISO ? ' · ¡riesgo alto: cambia la herramienta!' : '';
    return `${cnc === 'CNC1' ? 'CNC 1' : 'CNC 2'} · herramienta: ${h.estado(cnc)} · riesgo en ${PASOS_AVISO} pasos ${r.toFixed(2).replace('.', ',')}${aviso}`;
  }

  /** ¿Alguna herramienta llega al umbral del aviso? (lo leen las pruebas y el sonido). */
  get avisoMarkov() {
    const h = this.celda.herramientas;
    return h ? ['CNC1', 'CNC2'].filter((c) => h.riesgo(c, PASOS_AVISO) >= UMBRAL_AVISO) : [];
  }

  _dibujarIndicadorMarkov() {
    const ind = this.indicadorMarkov;
    if (!ind) return;
    const h = this.celda.herramientas;
    const g = ind.g;
    g.clear();
    const encendido = Math.floor(this.time.now / 250) % 2 === 0; // 2 Hz: 250 ms encendido y 250 ms apagado
    for (const r of ind.cuadros) {
      const estado = h.estado(r.cnc);
      const alerta = h.riesgo(r.cnc, PASOS_AVISO) >= UMBRAL_AVISO;
      g.fillStyle(alerta && encendido ? COLORES.espera : colorHerramienta(estado), 1);
      g.fillRect(r.x, r.y, r.ancho, r.alto);
      g.lineStyle(1, COLORES.texto, 0.9).strokeRect(r.x, r.y, r.ancho, r.alto);
      // Ícono reducido: la fresa (rota en Ruptura).
      g.fillStyle(COLORES.panel, 1);
      if (estado === 'Ruptura') { g.fillRect(r.x + 4, r.y + 2, 2, 3); g.fillRect(r.x + 6, r.y + 7, 2, 3); }
      else g.fillRect(r.x + 5, r.y + 2, 2, estado === 'Desgaste_Medio' ? 6 : 8);
    }
  }

  /** Fase 2: posición (centro de arriba) del botón «Markov» o «Log». Lo usa la flecha del tutorial. */
  posicionBoton(clave) {
    const b = BOTONES[clave];
    return b ? { x: b.x + b.ancho / 2, y: b.y } : null;
  }

  /** Posición en pantalla (centro de arriba) del botón de un verbo. Lo usa la flecha del tutorial. */
  posicionControl(id) {
    const b = this.controles?.[id];
    return b ? { x: b.x + b.ancho / 2, y: b.y } : null;
  }

  /**
   * Por cuadro: tono de cada tecla (el de su grupo si se puede; gris apagado si no; rojo si el supervisor la bloquea; dorado si es
   * «Reparar»), y en las de las fresadoras la luz del estado y la barra del fresado.
   */
  _dibujarControles() {
    const c = this.celda;
    for (const b of Object.values(this.controles)) {
      const d = describir(c, b.id);
      const firma = `${d.tipo}|${d.verbo}|${!!d.fresando}|${d.real ?? ''}|${this.enAnalisis}`;
      if (firma !== b.firma) {
        b.firma = firma;
        b.tipo = d.tipo;
        const tono = d.tipo === 'rojo' ? 'rojo' : d.tipo === 'reparar' ? 'dorado' : TONO_TECLA[b.clave];
        b.setTono(d.tipo === 'gris' ? (d.fresando ? tono : 'gris') : tono, d.tipo === 'gris' && !d.fresando);
        if (!b.herr) {
          b.texto.setText(rotuloBoton(b.id, d, this.enAnalisis));
          // Que el rótulo quepa en la tecla: 1 línea de 11 px (fresar) o 2 líneas de 10 px; si no cabe, más chico.
          b.texto.setFontSize(b.cnc ? 11 : 10);
          for (let f = 9; f >= 8 && (b.texto.width > b.ancho - 9 || b.texto.y + b.texto.height > b.alto - 4); f--) b.texto.setFontSize(f);
        }
      }
      if (b.herr) {
        // Ícono de la herramienta de esa CNC (mismo dibujo que en la planta).
        const estado = c.herramientas.estado(`CNC${b.id.slice(4)}`);
        b.extra.clear();
        dibujarHerramienta(b.extra, estado, b.ancho / 2 + 3, b.alto / 2 + 3, this.time.now / 1000, colorHerramienta(estado), 1.05);
        continue;
      }
      if (!b.cnc) continue;
      // Luz con el color del estado de la CNC (esquina de arriba a la derecha) y barra de progreso del fresado (abajo).
      const cnc = `CNC${b.id.slice(6)}`;
      const q = c.estado(cnc);
      const g = b.extra;
      g.clear();
      g.fillStyle(0x1a1206, 1).fillCircle(b.ancho - 10, 10, 6);
      g.fillStyle(aspectoDe('CNC', q).color, 1).fillCircle(b.ancho - 10, 10, 4.5);
      const { fraccion } = progresoFresado(c, cnc);
      const [bx, by, bw] = [6, b.alto - 15, b.ancho - 12];
      g.fillStyle(0x1a1206, 0.75).fillRoundedRect(bx, by, bw, 6, 3);
      const k = q === 'Terminado' ? 1 : fraccion;
      if (k > 0) g.fillStyle(q === 'Terminado' ? 0xffd463 : 0xffffff, 1).fillRoundedRect(bx, by, Math.max(6, bw * k), 6, 3);
    }
  }

  _explicarControlador() {
    const c = this.celda;
    if (c.controlador) return 'Controlador de celda activo: Celda_libre deja pasar a un solo AGV a la vez. Dura solo este turno.';
    if (c.deadlock) return 'No se puede comprar en el marcado muerto.';
    return `Controlador de celda: agrega el lugar monitor Celda_libre (p10). Cuesta ${PUNTOS.controlador} puntos y dura solo este turno.`;
  }

  _comprarControlador() {
    if (!this.planta.juegoActivo()) return;
    const r = this.celda.comprarControlador();
    if (!r.ok) this._sobre = { texto: this._explicarControlador(), hasta: this.time.now + 3000 };
  }

  _dibujarDespacho() {
    const c = this.celda;
    const b = this.controlador;
    const posible = !c.controlador && !c.deadlock && !c.terminado;
    const estado = `${posible}|${c.controlador}`;
    if (estado === b.clave) return;
    b.clave = estado;
    b.setTono(c.controlador ? 'azul' : 'gris', !posible && !c.controlador);
    b.texto.setText(c.controlador ? 'Controlador\nactivo' : 'Controlador\nde celda (−150)');
  }

  // ---- Explicación al pasar el mouse (no hay textos fijos) ----

  /** Muestra una frase corta unos segundos (toque sobre una máquina). */
  explicar(texto) {
    if (texto) this._sobre = { texto, hasta: this.time.now + 2500 };
  }

  _tooltip() {
    this.tip = this.add
      .text(8, 386, '', {
        fontFamily: 'Arial', fontSize: '11px', color: TEXTO_HEX.texto, backgroundColor: '#161b22', padding: { x: 8, y: 5 }, wordWrap: { width: 560 },
      })
      .setOrigin(0, 1)
      .setDepth(50)
      .setVisible(false);
  }

  // ---- Inicio del turno: tarjeta animada "TURNO 1 · Meta N piezas · 180 s" con cuenta 3, 2, 1, ¡Ya! ----

  _tarjetaInicio() {
    const tutorial = this.partida.tutorial;
    const sinCuenta = new URLSearchParams(globalThis.location?.search ?? '').get('intro') === '0'; // pruebas automáticas
    this.enCuenta = false;
    if (tutorial || sinCuenta) {
      // Tutorial (o pruebas): solo un aviso de 3 s, sin detener el reloj.
      const texto = tutorial ? avisoTurno(this.celda.turno, this.partida.turno, true) : tarjetaTurno(this.celda.turno, this.partida.turno);
      const t = this.add
        .text(480, 150, texto, { fontFamily: 'Arial', fontSize: '16px', fontStyle: 'bold', color: TEXTO_HEX.texto, backgroundColor: 'rgba(22,27,34,0.92)', padding: { x: 14, y: 8 }, align: 'center', wordWrap: { width: 700 } })
        .setOrigin(0.5)
        .setDepth(70);
      this.tweens.add({ targets: t, alpha: 0, delay: 2600, duration: 400, onComplete: () => t.destroy() });
      return;
    }
    this._tarjetaMision();
  }

  _tarjetaMision() {
    // Tarjeta de misión (sección 19.15): la hora del turno, la meta, la dificultad y una frase de la Ing. Rocío; se lee unos 2 s
    // y luego la cuenta 3, 2, 1, ¡Ya!. El reloj de simulación espera a que termine (el tiempo del turno no corre todavía).
    // Esc salta la tarjeta y la cuenta.
    this.enCuenta = true;
    const reloj = this.celda.reloj;
    reloj.pausar();
    const W = MISION.ancho, H = MISION.alto;
    const caja = this.add.container(ANCHO_HUD / 2, MISION.y).setDepth(80);
    this.tarjetaMision = caja;
    const fondo = this.add.graphics();
    fondo.fillStyle(COLORES.panel, 0.97).fillRoundedRect(-W / 2, -H / 2, W, H, 12);
    fondo.lineStyle(3, COLORES.celda, 1).strokeRoundedRect(-W / 2, -H / 2, W, H, 12);
    const mision = fraseMision(this.celda.turno, this.partida.turno);
    const foto = retrato(this, -W / 2 + 16, -H / 2 + 16, 116, mision.animo);
    const X = -W / 2 + 16 + foto.ancho + 18;
    const ancho = W / 2 - 16 - X;
    const hora = this.add.text(X, -H / 2 + 14, horaTurno(this.partida.turno), ESTILO({ fontSize: '20px', fontStyle: 'bold', color: '#d4af37' }));
    const titulo = this.add.text(X, -H / 2 + 44, tarjetaTurno(this.celda.turno, this.partida.turno), ESTILO({ fontSize: '17px', fontStyle: 'bold' }));
    const detalle = this.add.text(X, -H / 2 + 70, avisoTurno(this.celda.turno, this.partida.turno), ESTILO({ fontSize: '11px', color: '#8794a3', wordWrap: { width: ancho } }));
    const frase = this.add.text(X, detalle.y + detalle.height + 8, `${ROCIO}: «${this.siglas.texto(mision.texto)}»`, ESTILO({ fontSize: '13px', fontStyle: 'bold', color: TEXTO_HEX.espera, wordWrap: { width: ancho }, lineSpacing: 2 }));
    const numero = this.add.text(0, H / 2 - 40, '', ESTILO({ fontSize: '50px', fontStyle: 'bold', color: '#d4af37' })).setOrigin(0.5);
    const saltar = this.add.text(W / 2 - 12, H / 2 - 10, 'Esc: saltar', ESTILO({ fontSize: '10px', color: '#8794a3' })).setOrigin(1, 1);
    caja.add([fondo, foto, hora, titulo, detalle, frase, numero, saltar]);
    caja.setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: caja, scale: 1, alpha: 1, duration: 320, ease: 'Back.easeOut' });
    // Rocío entra con un saltito.
    foto.y += 20;
    this.tweens.add({ targets: foto, y: foto.y - 20, duration: 420, delay: 200, ease: 'Back.easeOut' });
    const pasos = ['3', '2', '1', '¡Ya!'];
    let i = -1;
    let fin = false;
    let armado = false;
    const ayudaAbierta = () => this.scene.get('Ayuda').scene.isActive(); // con la intro «Cómo jugar» abierta, la tarjeta espera
    const terminar = () => {
      if (fin) return;
      fin = true;
      this.enCuenta = false;
      this.input.keyboard?.off('keydown-ESC', saltarCuenta);
      if (!this.celda.terminado && !this.celda.deadlock) reloj.reanudar();
      this.tweens.add({ targets: caja, alpha: 0, scale: 1.15, duration: 260, onComplete: () => caja.destroy() });
    };
    const siguiente = () => {
      if (fin) return;
      if (ayudaAbierta()) return this.time.delayedCall(200, siguiente);
      i++;
      if (i >= pasos.length) return terminar();
      numero.setText(pasos[i]).setScale(1.7);
      this.tweens.add({ targets: numero, scale: 1, duration: 260, ease: 'Cubic.easeOut' });
      if (i === pasos.length - 1) this.planta.sonidos.ding();
      else this.planta.sonidos.tic();
      this.time.delayedCall(i === pasos.length - 1 ? 450 : 750, siguiente);
    };
    const leer = () => {
      if (fin) return;
      if (ayudaAbierta()) return this.time.delayedCall(200, leer);
      this.time.delayedCall(150, () => { armado = true; }); // la Esc que cerró la intro no salta también la tarjeta
      this.time.delayedCall(MS_LECTURA_MISION, siguiente);
    };
    /** Termina la tarjeta y la cuenta ya (Esc, o las pruebas automáticas). */
    this.saltarMision = () => {
      if (fin) return;
      this.planta.sonidos.ding();
      terminar();
    };
    const saltarCuenta = () => armado && this.saltarMision();
    this.input.keyboard?.on('keydown-ESC', saltarCuenta);
    this.time.delayedCall(300, leer);
  }

  // ---- La Ing. Rocío durante la partida (sección 19.15): solo en Modo juego, abajo a la izquierda (donde en Modo análisis
  // van las fichas), sin tapar el HUD, los botones ni las alertas. Una frase como máximo cada 20 s, 3 s en pantalla. ----

  _rocioEnJuego() {
    this.comentarista = new Comentarista();
    const z = ROCIO_JUEGO;
    // Sección 19.17: Rocío en su marco circular dorado (como en el menú) y su globo blanco a la derecha, sobre la barra de teclas.
    const caja = this.add.container(z.x, z.y).setDepth(45).setVisible(false);
    const radio = 30;
    const cy = z.alto / 2;
    const marco = rocioCircular(this, radio + 6, cy, radio, 'feliz');
    const g = globoCaricatura(this, 2 * radio + 24, 0, z.ancho - 2 * radio - 30, '', { cola: 'izquierda', tamano: 12, abajo: false });
    caja.add([marco, g]);
    // Las 2 caras (feliz y preocupada) se cambian con setAnimo, como el retrato de siempre.
    const foto = {
      animo: 'feliz',
      setAnimo: (animo) => {
        foto.animo = animo;
        const clave = texturaCara(this, animo, radio - 1);
        if (clave && marco.imagen) marco.imagen.setTexture(clave);
      },
    };
    this.rocioJuego = { caja, foto, globo: g, marco, frase: null };
    this._bajaRocio = this.celda.alCambiar((e) => this._decirRocio(this.comentarista.evento(e, this.time.now)));
    this.events.once('shutdown', () => this._bajaRocio());
  }

  /** Rocío puede hablar: turno normal en Modo juego, corriendo, sin la tarjeta de misión ni el Inspector. */
  get rocioPuede() {
    const c = this.celda;
    return !this.partida.tutorial && !this.enAnalisis && !this.enCuenta && !c.terminado && !c.deadlock && !c.reloj.enPausa && !this.scene.get('Inspector')?.abierto;
  }

  _decirRocio(frase) {
    if (!frase || !this.rocioPuede) return;
    const r = this.rocioJuego;
    r.frase = frase;
    r.foto.setAnimo(frase.animo, true);
    r.globo.fijar(this.siglas.texto(frase.texto));
    r.globo.y = (ROCIO_JUEGO.alto - r.globo.alto) / 2; // centrado junto al círculo
    this.tweens.killTweensOf(r.caja);
    r.caja.setVisible(true).setAlpha(0).setX(ROCIO_JUEGO.x - 24);
    this.tweens.add({ targets: r.caja, alpha: 1, x: ROCIO_JUEGO.x, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({ targets: r.caja, alpha: 0, delay: DURA_ROCIO_MS - 250, duration: 250, onComplete: () => this._callarRocio() });
  }

  _callarRocio() {
    const r = this.rocioJuego;
    if (!r) return;
    this.tweens.killTweensOf(r.caja);
    r.caja.setVisible(false);
    r.frase = null;
  }

  // ---- Aviso animado de logro (tween) ----

  _avisoLogro() {
    this.avisoL = this.add.container(480, -80).setDepth(60).setVisible(false); // fuera de la pantalla y oculto hasta que se gana un logro
    const fondo = this.add.graphics();
    fondo.fillStyle(COLORES.panel, 0.96);
    fondo.fillRoundedRect(-210, 0, 420, 62, 8);
    fondo.lineStyle(3, COLORES.celda, 1);
    fondo.strokeRoundedRect(-210, 0, 420, 62, 8);
    // Estrella dorada.
    const estrella = [];
    for (let i = 0; i < 10; i++) {
      const ang = (-90 + i * 36) * (Math.PI / 180);
      const r = i % 2 === 0 ? 16 : 7;
      estrella.push({ x: -180 + Math.cos(ang) * r, y: 31 + Math.sin(ang) * r });
    }
    fondo.fillStyle(COLORES.celda, 1);
    fondo.fillPoints(estrella, true);
    this.avisoTitulo = this.add.text(-150, 6, 'Logro desbloqueado', ESTILO({ fontSize: '10px', fontStyle: 'bold', color: '#d4af37' }));
    this.avisoNombre = this.add.text(-150, 20, '', ESTILO({ fontSize: '16px', fontStyle: 'bold' }));
    this.avisoDesc = this.add.text(-150, 42, '', ESTILO({ fontSize: '10px', color: '#8794a3', wordWrap: { width: 350 } }));
    this.avisoL.add([fondo, this.avisoTitulo, this.avisoNombre, this.avisoDesc]);
    this._mostrando = false;
  }

  /** Muestra el siguiente logro de la cola: entra con un rebote, se queda 3 s y sale. */
  _siguienteLogro() {
    const logro = this._logros.shift();
    if (!logro) return;
    this._mostrando = true;
    this.avisoNombre.setText(logro.nombre);
    this.avisoDesc.setText(logro.descripcion);
    this.avisoL.setPosition(480, -80).setScale(0.7).setAlpha(1).setVisible(true);
    this.tweens.add({
      targets: this.avisoL,
      y: 58,
      scale: 1,
      duration: 450,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.tweens.add({
          targets: this.avisoL,
          y: -80,
          alpha: 0,
          delay: 3000,
          duration: 350,
          ease: 'Sine.easeIn',
          onComplete: () => {
            this._mostrando = false;
            this.avisoL.setVisible(false);
          },
        });
      },
    });
  }

  // ---- Por cuadro ----

  // ---- Modos de vista (docs/GDD.md, sección 19.13) ----

  /** Botón «Análisis (O)» / «Juego (O)»: arriba a la derecha junto al radar (sección 19.17), siempre visible (también en el celular). */
  _botonModo() {
    const b = BOTONES.modo;
    this.zonaModo = { x: b.x, y: b.y, ancho: b.ancho, alto: b.alto };
    this.botonModo = this._boton(b.x, b.y, b.ancho, b.alto, '', () => this.planta.alternarModoVista(), () => TIP_MODO[this.planta.modoVista], { fuente: '11px', tono: 'azul', zona: this.zonaModo });
    this.botonModo.texto.setAlign('center');
  }

  /** ¿Se ve el botón «markov» o «log»? En Modo análisis siempre; en Modo juego solo si el tutorial lo señala. */
  _seVe(clave) {
    return this.enAnalisis || this.destacarTutorial === clave;
  }

  /** Tooltip de un botón de la barra: en Modo juego solo la frase simple; en Modo análisis, también la razón formal. */
  _tipControl(d) {
    return this.enAnalisis ? textoTooltip(d) : this.siglas.texto(textoTooltipJuego(d));
  }

  /** Muestra u oculta lo que depende del modo (solo cuando cambia algo). */
  _aplicarVista() {
    const a = this.enAnalisis;
    const markov = this._seVe('markov');
    const log = this._seVe('log');
    const clave = `${a}|${markov}|${log}|${this.celdasFichas?.length ?? 0}|${this.radarNombres?.length ?? 0}`;
    if (clave === this._claveVista) return;
    this._claveVista = clave;
    const ver = (objs, v) => objs.forEach((o) => o?.setVisible(v));
    ver([this.txtK, this.radarTitulo, this.radarMini, this.fondoRadar.completo, this.fondoFichas, this.fichasG], a);
    ver(this.radarNombres, a);
    ver(this.fichasTextos, a);
    ver((this.celdasFichas ?? []).map((c) => c.zona), a);
    this.fondoRadar.juego.setVisible(!a);
    if (this.indicadorMarkov) {
      this.indicadorMarkov.g.setVisible(a);
      ver(this.indicadorMarkov.cuadros.map((r) => r.zona), a);
    }
    this._verBoton(this.botonInspector, a);
    this._verBoton(this.botonRed, a);
    this._verBoton(this.botonMarkov, markov);
    this._verBoton(this.botonLog, log);
    // Zona del radar que responde al mouse: entera en Modo análisis, solo la luz en Modo juego.
    const r = a ? ZONAS.radar : RADAR_JUEGO;
    this.zonaRadar.setPosition(r.x, r.y).setSize(r.ancho, r.alto);
    this.zonaRadar.input?.hitArea?.setSize(r.ancho, r.alto);
    // «Análisis (O)» en Modo juego (azul) y «Juego (O)» en Modo análisis (verde).
    this.botonModo.texto.setText(textoBotonModo(this.planta.modoVista).replace('Modo ', 'Modo\n'));
    this.botonModo.setTono(a ? 'verde' : 'azul');
  }

  update() {
    const c = this.celda;
    const r = c.reloj;
    const restante = Math.max(0, Math.ceil(c.turno.duracion - r.ahora));
    const tutorial = this.partida.tutorial;
    // Sección 19.17: «TURNO 1 · 06:00» con la hora del día que avanza con el turno.
    this.txtTurno.setText(tutorial ? 'TUTORIAL' : `TURNO ${this.partida.turno + 1} · ${horaDelDia(this.partida.turno, r.ahora, c.turno.duracion)}`);
    // El tutorial no tiene límite de tiempo: se muestra el tiempo transcurrido.
    // En los últimos 30 s el reloj se pone rojo y parpadea (2 veces por segundo).
    const apuro = !tutorial && restante <= 30 && !c.terminado;
    const visible = !apuro || r.enPausa || Math.floor(this.time.now / 250) % 2 === 0;
    const tiempo = `⏱ ${relojMinutos(tutorial ? r.ahora : restante)}`;
    this.txtTiempo.setText(tiempo).setColor(apuro ? TEXTO_HEX.fallo : TEXTO_HEX.texto).setAlpha(visible ? 1 : 0.25);
    // A la derecha de "Piezas 2/N": la racha (solo visual) si la hay; si no, el tiempo que queda.
    const racha = this.planta.racha;
    if (racha.texto) {
      this.txtResta.setText(racha.texto).setColor('#d4af37').setFontStyle('bold').setAlpha(1);
      if (racha.n !== this._rachaVista) {
        this.txtResta.setScale(1.6);
        this.tweens.add({ targets: this.txtResta, scale: 1, duration: 350, ease: 'Back.easeOut' }); // salta al subir
      }
    } else {
      this.txtResta.setText(tutorial ? 'sin límite' : `quedan ${restante} s`).setColor(apuro ? TEXTO_HEX.fallo : '#8b949e').setFontStyle('normal').setAlpha(visible ? 1 : 0.25);
    }
    this._rachaVista = racha.n;
    // Rocío: «¡Quedan 30 segundos!» una vez por turno (solo en Modo juego).
    if (!tutorial && this.rocioPuede) this._decirRocio(this.comentarista.tiempo(restante, this.time.now));
    if (this.rocioJuego?.frase && !this.rocioPuede) this._callarRocio();
    // Últimos 30 s: un tic por segundo.
    if (apuro && !r.enPausa && restante !== this._ultimoTic) {
      this._ultimoTic = restante;
      this.planta.sonidos.tic();
    }
    this.txtVelocidad.setText(`Vel. x${r.velocidad}${r.enPausa ? ' · pausa' : ''}`);
    this.txtK.setText(`k = ${this.planta.markov?.k ?? 0}`);
    if (this.enAnalisis) this._dibujarIndicadorMarkov();
    this.txtPuntaje.setText(String(c.puntaje)).setColor(c.puntaje < 0 ? TEXTO_HEX.fallo : '#ffc12e');
    this.txtPiezas.setText(tutorial ? `Piezas ${c.estadisticas.piezas}` : `Piezas ${c.estadisticas.piezas}/${c.turno.meta}`);
    this._dibujarObjetivo();

    // Sección 19.18: con el panel de una máquina abierto, las alertas (en su misma esquina) se esconden hasta cerrarlo.
    const hud = this.scene.get('HUDMaquina');
    this.alertas.setOculta(!!hud?.abierto);
    // En el celular el panel va abajo y tapa la barra de teclas (trae sus propias teclas): la barra se esconde mientras tanto.
    const tapada = !!hud?.abierto && hud.lado === 'abajo';
    if (tapada !== !!this._barraTapada) {
      this._barraTapada = tapada;
      for (const b of [...Object.values(this.controles), this.controlador]) this._verBoton(b, !tapada);
    }
    this.alertas.actualizar();
    this._dibujarTarjetas();
    // Con el panel lateral abierto (x 606..952) las tarjetas van a la izquierda; con el de abajo (celular) se quedan donde están.
    // En el tutorial el cuadro de la guía ocupa arriba a la izquierda (x 8..418, y 56..126): las tarjetas lo esquivan.
    const derecha = hud?.abierto && hud.lado === 'lado';
    this.contTarjetas.x = derecha ? -270 : tutorial ? 130 : 0;
    this._aplicarVista();
    this.contTarjetas.y = tutorial && derecha ? 82 : 0;
    if (this.enAnalisis) this._dibujarFichas();
    this._dibujarTactiles();
    this._dibujarControles();
    this._dibujarDespacho();
    this._dibujarRadar();
    this._dibujarLog();

    // Explicación solo mientras el puntero está sobre algo (o unos segundos tras un rechazo).
    let sobre = this._sobre && (!this._sobre.hasta || this._sobre.hasta > this.time.now) ? this._sobre.texto : '';
    if (!sobre && this.sobreMaquina) sobre = this.sobreMaquina; // frase de la máquina bajo el puntero
    this.tip.setText(sobre).setVisible(sobre !== '');
    if (!this._mostrando && this._logros.length > 0) this._siguienteLogro();
  }

  /** Radar: círculo de 32 px (verde fijo, amarillo a 2 Hz, rojo fijo) y el mini-grafo de los últimos marcados. */
  _dibujarRadar() {
    const z = ZONAS.radar;
    const c = this.celda;
    const nivel = c.radar.nivel;
    const parpadeo = nivel === 'amarillo' ? Math.floor(this.time.now / 250) % 2 === 0 : true; // 2 Hz
    const cx = z.x + 23;
    const cy = z.y + z.alto / 2;
    const g = this.radarG;
    g.clear();
    // Al cambiar de color, el círculo "late" con un tween.
    if (nivel !== this._nivelRadar) {
      if (this._nivelRadar !== undefined) {
        this.radarEscala = { k: 1 };
        this.tweens.add({ targets: this.radarEscala, k: 1.4, duration: 170, yoyo: true, ease: 'Sine.easeOut' });
      }
      this._nivelRadar = nivel;
    }
    const escala = this.radarEscala?.k ?? 1;
    // Sección 19.17: el radar es una luz (halo, contorno grueso y un brillo arriba).
    const color = NIVELES[nivel];
    g.fillStyle(color, parpadeo ? 0.3 : 0.1).fillCircle(cx, cy, 19 * escala);
    g.fillStyle(0x1a1206, 1).fillCircle(cx, cy, 16 * escala);
    g.fillStyle(color, parpadeo ? 1 : 0.3).fillCircle(cx, cy, 13 * escala);
    g.fillStyle(0xffffff, parpadeo ? 0.45 : 0.15).fillCircle(cx - 4 * escala, cy - 5 * escala, 4 * escala);
    this.radarTitulo.setText(`Radar: ${nivel}`);
    const ahoraM = c.historialMarcados[c.historialMarcados.length - 1];
    this.radarNombre.setText(ahoraM ? (nombreMarcado(ahoraM.M) ?? '·') : '');

    const ultimos = c.historialMarcados.slice(-3);
    const clave = ultimos.map((h) => `${h.M.join('')}${h.nivel}`).join('|');
    if (clave === this._claveRadar) return;
    this._claveRadar = clave;
    this.radarNombres.forEach((t) => t.destroy());
    this.radarNombres = [];
    const m = this.radarMini;
    m.clear();
    const x0 = z.x + 66;
    const paso = 26;
    ultimos.forEach((h, i) => {
      const x = x0 + i * paso;
      const y = z.y + 17;
      if (i > 0) {
        m.fillStyle(COLORES.maquina, 1);
        m.fillTriangle(x - 11, y, x - 14, y - 3, x - 14, y + 3);
      }
      m.fillStyle(NIVELES[h.nivel], 1);
      m.fillRoundedRect(x - 11, y - 8, 22, 16, 4);
      if (i === ultimos.length - 1) {
        m.lineStyle(2, COLORES.texto, 1);
        m.strokeRoundedRect(x - 11, y - 8, 22, 16, 4);
      }
      this.radarNombres.push(this.add.text(x, y, nombreMarcado(h.M) ?? '·', { fontFamily: 'Arial', fontSize: '9px', fontStyle: 'bold', color: '#161b22' }).setOrigin(0.5).setVisible(this.enAnalisis));
    });
  }
}
