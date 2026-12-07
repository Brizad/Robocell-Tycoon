// HUD de máquina (guía, p. 20; docs/GDD.md, sección 19.18): escena superpuesta que se lanza en paralelo a Planta (no pausa la
// simulación). Es un PANEL LATERAL a la derecha (36 % del ancho, de bajo el HUD a sobre la barra de teclas) que entra deslizándose;
// mientras está abierto la cámara de la planta se corre a la izquierda. En el celular va abajo, a todo el ancho. Esc, la X o un clic
// fuera (en el piso de la planta) lo cierran y la cámara vuelve.
// Estilo caricatura del menú: borde dorado grueso, placa amarilla con el nombre sencillo y el técnico («Brazo robot · Brazo») y
// las pestañas:
//  - «Autómata» (la que abre): el diagrama ORDENADO del autómata (src/diagrama.js: capas como en el .jff, nodos redondeados con el
//    nombre dentro, flechas curvas, etiquetas sobre un fondito oscuro, inicial con flecha de entrada, marcados con doble borde,
//    estado actual con glow verde, no controlables punteadas), debajo un botón-tecla por cada evento de Γ(q) (verde se puede, gris
//    no, rojo bloqueado con la razón al pasar el mouse) y el historial compacto de los últimos eventos.
//  - «Acciones»: los mismos eventos de ESA máquina como botones grandes con ícono y verbo de juego. Con la CNC en Falla, aquí va la
//    consola de reparación.
//  - «Composición» (fresadoras y brazo): CNC ‖ Brazo, el sistema supervisado y el estado compuesto actual.
// En el panel de una CNC no hay botones del brazo, y en el del brazo no hay botones de las CNC (salvo los eventos compartidos c y d).
// Cada botón dispara UN solo evento: se lo pide a la Celda (δ, supervisor y red de Petri). Nada cambia de estado aquí.

import { COLORES, TEXTO_HEX } from '../config.js';
import { aspectoDe } from '../arte/estados.js';
import { MODELOS } from '../modelos.js';
import { ConsolaReparacion, COMANDOS } from '../sed/consola.js';
import { EXPRESION_TEXTO } from '../sed/lenguaje.js';
import { claveDe } from '../sed/composicion.js';
import { camaraLogica } from './camara.js';
import { PANEL_MAQUINA, PANEL_MAQUINA_ABAJO, INTERIOR_PANEL } from '../disposicion.js';
import { resaltable } from './resaltar.js';
import { alMantener } from './mantener.js';
import { crearTecla } from './teclaJuego.js';
import { verbosDe, verbosFase2De, describir, progresoFresado, razones, textoTooltip, textoTooltipJuego } from '../sed/controles.js';
import { NOMBRE_JUEGO, Siglas } from '../nombres.js';
import { dibujarHerramienta, colorHerramienta } from '../arte/herramienta.js';
import { disponerDiagrama, puntaFlecha } from '../diagrama.js';
import { esCelular } from '../pantalla.js';

const CONTORNO = 0x1a1206;
const DORADO = 0xffc12e;
const FONDO = 0x1d2430;
const VERDE = 0x2e9e5b;
const VERDE_CLARO = 0x7ee2a0;
const LINEA = 0xc9d1d9;
const NODO = 0x2a3442;
const RADIO_NODO = 12;
const BOTON = { alto: 44, hueco: 6 }; // táctil: 44 px como mínimo
const PARPADEO = 3; // s (reloj real) que parpadea la última transición: decisión del equipo (la guía dice 0,5 s), docs/GDD.md 18.18
const PERIODO_PARPADEO = 0.5; // 3 s / 0,5 s = 6 parpadeos
const DESTELLO_BOTON = 0.45; // s que destella en amarillo el botón pulsado
const ENTRADA_MS = 260; // ms que tarda el panel en entrar deslizándose
const HEX = (c) => `#${c.toString(16).padStart(6, '0')}`;
const ACC = { alto: 40, hueco: 6 }; // botones grandes de la pestaña «Acciones»
const NOMBRE_MAQUINA = { CNC1: 'CNC 1', CNC2: 'CNC 2', BRAZO: 'Brazo', AGV1: 'AGV 1', AGV2: 'AGV 2' };
const QUE_HACE = {
  CNC: 'Fresa los bloques (10 s). El brazo mete el bloque y saca la pieza.',
  BRAZO: 'Mete los bloques y saca las piezas de las CNC, un paso a la vez.',
  AGV: 'Trae metal. Para descargarlo necesita la MESA y el ROBOT al mismo tiempo.',
};
const COLOR_VERBO = { verde: COLORES.operacion, gris: COLORES.banda, rojo: COLORES.fallo, reparar: COLORES.mantenimiento };
const TONO_BOTON = { verde: 'verde', gris: 'gris', rojo: 'rojo' };
const PESTANAS = [['automata', 'Autómata', 74], ['acciones', 'Acciones', 68], ['composicion', 'Composición', 92]];
const LEYENDA = '— controlable   - - - pasa solo   ➜ inicial   ◎ marcado   ● actual';

const MODELO_DE = { CNC: MODELOS.cnc, BRAZO: MODELOS.brazo, AGV: MODELOS.agv };
const tipoDe = (id) => id.replace(/\d$/, '');

/** Verbo de juego de cada evento (lo que dice la tecla en Modo juego, como en el mockup; en Modo análisis, «código · evento»). */
function verboDe(d) {
  const ev = d.evento ?? d.etiqueta.split(' · ')[1];
  if (ev === 'mover') return d.opciones?.objetivo === 'CNC2' ? 'Ir a CNC 2' : 'Ir a CNC 1';
  return {
    volver: 'Volver', abrir_mandril: 'Abrir pinza', cerrar_mandril: 'Cerrar pinza', cargar: 'Meter bloque', descargar: 'Sacar pieza',
    iniciar_fresado: 'Fresar', reset: 'Reparar', reservar: 'Atender', llegar: 'Llega (solo)', fin_fresado: 'Termina (solo)',
    falla_husillo: 'Se daña (solo)', llegar_estacion: 'Llega (solo)', iniciar_descarga: 'Descarga (solo)', fin_descarga: 'Vacío (solo)',
  }[ev] ?? d.etiqueta;
}

/** Tecla de la barra que dispara cada evento (la letra va en la esquinita del botón). */
function teclaDe(id, d) {
  if (d.evento === 'mover') return d.opciones?.objetivo === 'CNC2' ? 'Z' : 'X';
  if (d.evento === 'volver') return 'C';
  if (d.evento === 'abrir_mandril') return 'A';
  if (d.evento === 'cerrar_mandril') return 'S';
  if (d.evento === 'cargar' || d.evento === 'descargar') return 'D';
  if (d.evento === 'iniciar_fresado') return d.maquina === 'CNC2' ? 'F' : 'G';
  if (d.evento === 'reservar') return d.maquina === 'AGV2' ? 'Q' : 'W';
  if (d.consola) return 'R';
  return '';
}

export class HUDMaquina extends Phaser.Scene {
  constructor() {
    super('HUDMaquina');
  }

  create() {
    camaraLogica(this);
    // Encima del HUD de la partida: en el celular el panel tapa la barra de teclas (lleva sus propias teclas).
    this.scene.moveAbove('HUDGeneral');
    this.abierto = false;
    this.maquinaId = null;
    this.celda = null;
    this._bajaCelda = null;
    this.lado = 'lado';
    this.L = INTERIOR_PANEL.lado;
    this.panel = PANEL_MAQUINA;
    this.panelX = PANEL_MAQUINA.x;
    this.contenedor = this.add.container(PANEL_MAQUINA.x, PANEL_MAQUINA.y).setVisible(false);

    // Marco: fondo opaco (la planta no se ve a través), borde dorado grueso y contorno oscuro. Atrapa los clics del panel.
    this.marco = this.add.graphics();
    this.fondoClic = this.add.rectangle(0, 0, 10, 10, 0x000000, 0.001).setOrigin(0).setInteractive();
    // Placa amarilla del título: nombre sencillo y, en pequeño, el técnico («Brazo robot · Brazo»).
    this.placa = this.add.graphics();
    this.titulo = this.add.text(30, 7, '', { fontFamily: 'Arial Black, Arial', fontSize: '15px', fontStyle: 'bold', color: '#1a1206' }).setOrigin(0, 0.5);
    this.tituloSigla = this.add.text(0, 8, '', { fontFamily: 'Arial', fontSize: '11px', fontStyle: 'bold', color: '#5b3d00' }).setOrigin(0, 0.5);
    // X roja (44 px de zona táctil).
    this.gCerrar = this.add.graphics();
    this.cerrarBoton = this.add.rectangle(0, 0, 44, 44, 0x000000, 0.001).setOrigin(0.5).setInteractive({ useHandCursor: true });
    this.txtCerrar = this.add.text(0, 0, '✕', { fontFamily: 'Arial', fontSize: '17px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
    this.cerrarBoton.on('pointerup', () => this.cerrar());
    this.cerrarBoton.on('pointerover', () => this._dibujarCerrar(true));
    this.cerrarBoton.on('pointerout', () => this._dibujarCerrar(false));
    this.aviso = this.add.text(0, 12, '', { fontFamily: 'Arial', fontSize: '10px', fontStyle: 'bold', color: TEXTO_HEX.operacion }).setOrigin(1, 0).setVisible(false);

    // Pestañas: Autómata (diagrama y eventos, la que abre), Acciones (los mismos eventos con verbos de juego) y Composición.
    this._pestana = 'automata';
    this.pestanas = {};
    this.gPestanas = this.add.graphics();
    let x = 12;
    for (const [clave, etiqueta, ancho] of PESTANAS) {
      const rect = resaltable(this.add.rectangle(x, 30, ancho, 22, 0x000000, 0.001).setOrigin(0).setInteractive({ useHandCursor: true }), [0, DORADO, 0]);
      const t = this.add.text(x + ancho / 2, 41, etiqueta, { fontFamily: 'Arial', fontSize: '11px', fontStyle: 'bold', color: TEXTO_HEX.texto }).setOrigin(0.5);
      rect.on('pointerup', () => { this.planta?.sonidos.clic(); this._cambiarPestana(clave); });
      this.pestanas[clave] = { rect, t, etiqueta, x, ancho };
      x += ancho + 6;
    }
    // Capa de la pestaña «Acciones»: estado, un botón grande por evento de la máquina e historial de eventos.
    this.capaAcciones = this.add.container(0, 0);
    this.accEstado = this.add.text(30, 58, '', { fontFamily: 'Arial', fontSize: '13px', fontStyle: 'bold', color: TEXTO_HEX.texto });
    this.accQueHace = this.add.text(12, 76, '', { fontFamily: 'Arial', fontSize: '10px', color: '#8794a3' });
    this.accPunto = this.add.graphics(); // punto con el color del estado
    this.accBoton = this.add.container(0, 0); // botones grandes: se rehacen cuando cambia la acción
    this.accProgreso = this.add.graphics(); // barra del fresado
    this.accCabecera = this.add.text(12, 210, '', { fontFamily: 'Arial', fontSize: '10px', fontStyle: 'bold', color: TEXTO_HEX.espera });
    this.accHistorial = this.add.text(12, 226, '', { fontFamily: 'Courier New, monospace', fontSize: '10px', color: TEXTO_HEX.texto, lineSpacing: 3 });
    this.capaAcciones.add([this.accPunto, this.accEstado, this.accQueHace, this.accBoton, this.accProgreso, this.accCabecera, this.accHistorial]);
    this._firmaAccion = '';
    // Capa de «Composición».
    this.capaComposicion = this.add.container(0, 0).setVisible(false);
    const fuente = { fontFamily: 'Arial', fontSize: '11px', color: TEXTO_HEX.texto, lineSpacing: 4 };
    this.txtCompFijo = this.add.text(12, 58, '', fuente);
    this.txtCompCab = this.add.text(12, 0, '', { fontFamily: 'Arial', fontSize: '10px', fontStyle: 'bold', color: TEXTO_HEX.espera });
    this.txtCompEstado = this.add.text(12, 0, '', { fontFamily: 'Arial', fontSize: '20px', fontStyle: 'bold', color: TEXTO_HEX.espera });
    this.txtCompB = this.add.text(12, 0, '', fuente);
    this.capaComposicion.add([this.txtCompFijo, this.txtCompCab, this.txtCompEstado, this.txtCompB]);

    // Pestaña «Autómata».
    this.gfxFijo = this.add.graphics(); // flechas y nodos
    this.gfxNodo = this.add.graphics(); // estado actual: glow verde
    this.gfxParpadeo = this.add.graphics(); // última transición
    this.gfxDestello = this.add.graphics(); // destello del botón pulsado
    this.capaTextos = this.add.container(0, 0); // nombres de los estados y etiquetas de los eventos
    this.capaBotones = this.add.container(0, 0);
    this.capaConsola = this.add.container(0, 0).setVisible(false);
    this.leyenda = this.add.text(12, 0, LEYENDA, { fontFamily: 'Arial', fontSize: '9px', color: '#8794a3' });
    this.gHistorial = this.add.graphics();
    const colTexto = (extra = {}) => this.add.text(0, 0, '', { fontFamily: 'Arial', fontSize: '10px', color: TEXTO_HEX.texto, lineSpacing: 1, ...extra });
    this.columnas = [{ t: colTexto({ color: '#8794a3' }).setOrigin(1, 0), c: colTexto({ fontStyle: 'bold', color: '#ffc12e' }), f: colTexto() }];
    this.cabeceraLista = this.add.text(12, 0, '', { fontFamily: 'Arial', fontSize: '11px', fontStyle: 'bold', color: '#ffc12e' });
    this.cabeceraBrazo = this.add.text(12, 0, '', { fontFamily: 'Arial', fontSize: '10px' }).setVisible(false); // (sin uso: compatibilidad)
    this.tip = this.add
      .text(8, 0, '', {
        fontFamily: 'Arial', fontSize: '10px', color: TEXTO_HEX.texto, wordWrap: { width: PANEL_MAQUINA.ancho - 28 },
        backgroundColor: '#0b0f14', padding: { x: 6, y: 4 },
      })
      .setOrigin(0, 1)
      .setVisible(false);
    // Medidor (oculto) para que el diagrama use el tamaño real de cada texto.
    this._medidor = this.add.text(0, 0, '', {}).setVisible(false);

    this.contenedor.add([
      this.marco, this.fondoClic, this.gfxFijo, this.gfxNodo, this.gfxParpadeo, this.capaTextos, this.leyenda, this.gHistorial,
      this.capaBotones, this.capaAcciones, this.gfxDestello, this.capaConsola, this.capaComposicion, this.gPestanas,
      ...Object.values(this.pestanas).flatMap((q) => [q.rect, q.t]), this.cabeceraBrazo, this.cabeceraLista,
      ...this.columnas.flatMap((c) => [c.t, c.c, c.f]), this.placa, this.titulo, this.tituloSigla, this.aviso,
      this.gCerrar, this.txtCerrar, this.cerrarBoton, this.tip, this._medidor,
    ]);
    this.botones = [];
    this._firmaBotones = '';
    // Teclado de la consola de reparación (H, C, T, R, Retroceso y Enter).
    this._atendidas = new WeakSet();
    this.input.keyboard.on('keydown', this._alTecla, this);
    this._modoConsola = false;
    this._consolaLista = false;
    this.consola = new ConsolaReparacion(MODELOS.reparacion);
    this.events.on('shutdown', () => {
      this.input.keyboard?.off('keydown', this._alTecla, this);
      this._soltarCelda();
    });
  }

  // ---- Abrir y cerrar ----

  /** Abre el panel para una máquina (CNC1, CNC2, BRAZO, AGV1 o AGV2) en la pestaña «Autómata»; con {consola: true}, en «Acciones». */
  abrir(id, nombre, opciones = {}) {
    const planta = this.scene.get('Planta');
    this._soltarCelda();
    this.celda = planta.celda;
    this.planta = planta;
    this.maquinaId = id;
    this.tipo = tipoDe(id);
    this.modelo = MODELO_DE[this.tipo];
    this.automata = this.celda.automatas[id];
    this._nombreTitulo = nombre;
    // El panel de la lista del log y el menú de exportar ocupan el mismo sitio: se cierran.
    const hudGeneral = this.scene.get('HUDGeneral');
    if (hudGeneral?.listaLogAbierta) hudGeneral.alternarListaLog();
    if (hudGeneral?.menuExportarAbierto) hudGeneral.alternarMenuExportar();
    // Lado: a la derecha, o abajo en el celular.
    const yaAbierto = this.abierto;
    const lado = esCelular() ? 'abajo' : 'lado';
    const cambioLado = lado !== this.lado;
    this.lado = lado;
    this.L = INTERIOR_PANEL[lado];
    this.panel = lado === 'abajo' ? PANEL_MAQUINA_ABAJO : PANEL_MAQUINA;
    this.panelX = this.panel.x;
    this._dibujarMarco();
    this._ponerTitulo();
    this._firmaAccion = '';
    this._reiniciarPestanas(opciones.consola ? 'acciones' : 'automata'); // «Reparar» abre directo la consola

    // Entra deslizándose (desde la derecha, o desde abajo en el celular). Si ya estaba abierto, solo cambia el contenido.
    this.tweens.killTweensOf(this.contenedor);
    this.contenedor.setVisible(true);
    if (!yaAbierto || cambioLado) {
      const desde = lado === 'abajo' ? { x: this.panel.x, y: 540 } : { x: 960, y: this.panel.y };
      this.contenedor.setPosition(desde.x, desde.y);
      this.tweens.add({ targets: this.contenedor, x: this.panel.x, y: this.panel.y, duration: ENTRADA_MS, ease: 'Cubic.easeOut' });
    } else this.contenedor.setPosition(this.panel.x, this.panel.y);
    this.abierto = true;
    planta.enfocarPanel?.(lado); // la cámara se corre para que la fábrica se siga viendo completa

    planta.piloto.bloqueadas.add(id); // el modo demostración no toca esta máquina
    this._modoConsola = false;
    this._consolaLista = false;
    this._mensaje = null;
    this.capaConsola.setVisible(false);
    this._bajaCelda = this.celda.alCambiar((e) => {
      this._sucia = true;
      // Evento de esta máquina (del jugador o automático): parpadea su flecha; el nuevo reemplaza al anterior.
      if (e.tipo === 'automata' && e.maquina === this.maquinaId) this._parpadeo = { de: e.de, evento: e.evento, a: e.a, inicio: this.time.now };
      // Los puntos de esta máquina (reparación válida, palabra inválida, ayuda) se avisan en la consola.
      if (e.tipo === 'puntos' && e.maquina === this.maquinaId) {
        const signo = e.puntos > 0 ? '+' : '';
        this._mensaje = { texto: `${signo}${e.puntos} puntos: ${e.motivo}`, color: e.puntos > 0 ? TEXTO_HEX.operacion : TEXTO_HEX.espera, hasta: this.time.now + 3500 };
      }
    });
    this._parpadeo = null;
    this._destello = null;
    this._dibujarGrafo();
    this._estadoNodo = null;
    this._firmaBotones = '';
    this._sucia = true;
  }

  /** Verdadero si la consola de reparación está a la vista: entonces C, T, H, R y Enter son de la consola. */
  get consolaAbierta() {
    return this.abierto && this._modoConsola && this._pestana === 'acciones';
  }

  /** Cierra el panel: sale deslizándose y la cámara vuelve a su sitio. */
  cerrar() {
    const estaba = this.abierto;
    this._soltarCelda();
    this.abierto = false;
    this.tip?.setVisible(false);
    if (!this.contenedor) return;
    if (estaba) this.planta?.soltarPanel?.();
    this.tweens.killTweensOf(this.contenedor);
    if (!estaba || !this.contenedor.visible) {
      this.contenedor.setVisible(false);
      return;
    }
    const hacia = this.lado === 'abajo' ? { y: 540 } : { x: 960 };
    this.tweens.add({ targets: this.contenedor, ...hacia, duration: 180, ease: 'Cubic.easeIn', onComplete: () => { if (!this.abierto) this.contenedor.setVisible(false); } });
  }

  _soltarCelda() {
    this._bajaCelda?.();
    this._bajaCelda = null;
    this.planta?.piloto?.bloqueadas.delete(this.maquinaId);
  }

  /** Verdadero si el punto (x, y) cae sobre el panel abierto (con la placa del título y la X, que sobresalen 8 px por arriba). */
  contiene(x, y) {
    const c = this.caja;
    return this.abierto && x >= c.x && x <= c.x + c.ancho && y >= c.y && y <= c.y + c.alto;
  }

  /** Caja del panel en la pantalla (para las pruebas de solapes). */
  get caja() {
    return { ...this.panel, y: this.panel.y - 8, alto: this.panel.alto + 8 };
  }

  // ---- Marco, placa, X y pestañas ----

  _dibujarMarco() {
    const { ancho, alto } = this.panel;
    const g = this.marco;
    g.clear();
    g.fillStyle(0x000000, 0.4).fillRoundedRect(-2, 6, ancho + 4, alto, 18);
    g.fillStyle(CONTORNO, 1).fillRoundedRect(-4, -4, ancho + 8, alto + 8, 20);
    g.fillStyle(DORADO, 1).fillRoundedRect(-1, -1, ancho + 2, alto + 2, 18);
    g.fillStyle(CONTORNO, 1).fillRoundedRect(4, 4, ancho - 8, alto - 8, 14);
    g.fillStyle(FONDO, 1).fillRoundedRect(6, 6, ancho - 12, alto - 12, 13);
    this.fondoClic.setSize(ancho, alto);
    if (this.fondoClic.input?.hitArea) this.fondoClic.input.hitArea.setSize(ancho, alto);
    this.cerrarBoton.setPosition(ancho - 22, 9);
    this.txtCerrar.setPosition(ancho - 22, 8);
    this.aviso.setX(ancho - 48);
    this._dibujarCerrar(false);
    this.tip.setPosition(8, alto - 8).setWordWrapWidth(ancho - 28);
    const L = this.L;
    this.leyenda.setPosition(L.leyenda.x, L.leyenda.y);
    const h = L.historial;
    this.gHistorial.clear();
    this.gHistorial.fillStyle(CONTORNO, 1).fillRoundedRect(h.x - 2, h.y - 2, h.ancho + 4, h.alto + 4, 10);
    this.gHistorial.fillStyle(0x121821, 1).fillRoundedRect(h.x, h.y, h.ancho, h.alto, 9);
    this.cabeceraLista.setPosition(h.x + 8, h.y + 4);
  }

  _dibujarCerrar(encima) {
    const g = this.gCerrar;
    const x = this.panel.ancho - 22;
    g.clear();
    g.fillStyle(CONTORNO, 1).fillRoundedRect(x - 17, 9 - 17, 34, 34, 9);
    g.fillStyle(encima ? 0xff7070 : 0xe04848, 1).fillRoundedRect(x - 14, 9 - 14, 28, 28, 7);
    g.fillStyle(0xffffff, 0.25).fillRoundedRect(x - 10, 9 - 12, 20, 4, 2);
  }

  _dibujarPlaca() {
    const w = this.titulo.width + (this.tituloSigla.text ? this.tituloSigla.width + 6 : 0) + 32;
    this.tituloSigla.setX(this.titulo.x + this.titulo.width + 6);
    const g = this.placa;
    g.clear();
    g.fillStyle(CONTORNO, 0.5).fillRoundedRect(12, -2, w, 28, 10);
    g.fillStyle(CONTORNO, 1).fillRoundedRect(10, -8, w + 4, 30, 11);
    g.fillStyle(0xf0a020, 1).fillRoundedRect(13, -5, w - 2, 24, 9);
    g.fillStyle(0xffd463, 1).fillRoundedRect(13, -5, w - 2, 18, 9);
  }

  _estilizarPestanas() {
    const g = this.gPestanas;
    g.clear();
    for (const [clave, p] of Object.entries(this.pestanas)) {
      if (!p.rect.visible) continue;
      const activa = clave === this._pestana;
      g.fillStyle(CONTORNO, 1).fillRoundedRect(p.x - 2, 28, p.ancho + 4, 26, 9);
      g.fillStyle(activa ? DORADO : 0x2a3340, 1).fillRoundedRect(p.x, 30, p.ancho, 22, 8);
      if (activa) g.fillStyle(0xffffff, 0.3).fillRoundedRect(p.x + 4, 32, p.ancho - 8, 4, 2);
      p.t.setColor(activa ? '#1a1206' : TEXTO_HEX.texto);
    }
  }

  // ---- Diagrama ----

  _medir(texto, estilo) {
    // setStyle no aplica el relleno (padding): se pone aparte, para medir la caja que de verdad se dibuja con su fondito.
    this._medidor.setStyle(estilo).setPadding(estilo.padding ?? 0).setText(texto);
    return { w: this._medidor.width, h: this._medidor.height };
  }

  _dibujarGrafo() {
    const g = this.gfxFijo;
    g.clear();
    this.capaTextos.removeAll(true);
    const estiloNodo = { fontFamily: 'Arial', fontSize: '11px', fontStyle: 'bold', color: '#ffffff', align: 'center', lineSpacing: -1 };
    const estiloEtiqueta = { fontFamily: 'Arial', fontSize: '9px', fontStyle: 'bold', color: '#e6edf3', align: 'center', backgroundColor: '#0b0f14', padding: { x: 4, y: 2 }, lineSpacing: -1 };
    const d = disponerDiagrama(this.modelo, this.L.grafo, {
      nodo: (t) => this._medir(t, estiloNodo),
      etiqueta: (t) => this._medir(t, estiloEtiqueta),
    });
    this.diagrama = d;
    this.aristas = d.aristas;

    // Flechas: curvas con punta. Los eventos no controlables («pasa solo») van punteados.
    for (const a of d.aristas) {
      g.lineStyle(2, LINEA, 1);
      this._trazar(g, a.puntos, !a.controlable);
      g.fillStyle(LINEA, 1).fillPoints(a.flecha, true);
    }
    // Estado inicial: flecha de entrada dorada.
    const e = d.entrada;
    g.lineStyle(3, DORADO, 1).lineBetween(e.desde.x, e.desde.y, e.hasta.x - 6, e.hasta.y);
    g.fillStyle(DORADO, 1).fillPoints(puntaFlecha(e.desde, e.hasta, 9, 0.5), true);
    // Nodos: grandes y redondeados, con el nombre dentro. Marcados con doble borde; el inicial con el borde dorado.
    for (const n of Object.values(d.nodos)) {
      g.fillStyle(0x000000, 0.35).fillRoundedRect(n.x, n.y + 3, n.w, n.h, RADIO_NODO);
      g.fillStyle(CONTORNO, 1).fillRoundedRect(n.x - 3, n.y - 3, n.w + 6, n.h + 6, RADIO_NODO + 2);
      g.fillStyle(n.inicial ? DORADO : 0x5b6676, 1).fillRoundedRect(n.x - 1, n.y - 1, n.w + 2, n.h + 2, RADIO_NODO + 1);
      g.fillStyle(NODO, 1).fillRoundedRect(n.x + 1.5, n.y + 1.5, n.w - 3, n.h - 3, RADIO_NODO - 1);
      if (n.marcado) g.lineStyle(1.5, n.inicial ? DORADO : 0xaab4c2, 1).strokeRoundedRect(n.x + 4, n.y + 4, n.w - 8, n.h - 8, RADIO_NODO - 4);
      const t = this.add.text(n.cx, n.cy, n.texto, estiloNodo).setOrigin(0.5);
      this.capaTextos.add(t);
      n.textoObj = t;
    }
    // Etiquetas de los eventos sobre un fondito oscuro (no tocan ningún nodo ni otra etiqueta: lo comprueba la prueba).
    for (const a of d.aristas) {
      const t = this.add.text(a.etiqueta.x, a.etiqueta.y, a.texto, estiloEtiqueta).setOrigin(0, 0);
      this.capaTextos.add(t);
      a.textoObj = t;
    }
  }

  /** Traza una polilínea; punteada: trazos de 5 px con huecos de 4 px a lo largo de la curva. */
  _trazar(g, puntos, punteada) {
    if (!punteada) {
      g.strokePoints(puntos, false);
      return;
    }
    let dibujar = true;
    let resto = 5;
    for (let i = 0; i + 1 < puntos.length; i++) {
      let a = puntos[i];
      const b = puntos[i + 1];
      let largo = Math.hypot(b.x - a.x, b.y - a.y);
      while (largo > 0) {
        const paso = Math.min(resto, largo);
        const k = paso / largo;
        const c = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
        if (dibujar) g.lineBetween(a.x, a.y, c.x, c.y);
        a = c;
        largo -= paso;
        resto -= paso;
        if (resto <= 0) {
          dibujar = !dibujar;
          resto = dibujar ? 5 : 4;
        }
      }
    }
  }

  // ---- Por cuadro ----

  /** ¿La planta está en Modo análisis? (nombres técnicos). En Modo juego, nombres sencillos (sección 19.16). */
  get enAnalisis() {
    return this.planta?.enAnalisis !== false;
  }

  /**
   * Título del panel: la placa dice el nombre sencillo y, en pequeño, el técnico («Fresadora 1 · CNC 1», «Brazo robot · Brazo»);
   * en Modo análisis al revés («CNC 1 · Fresadora 1»). La pestaña «Autómata» conserva siempre los estados técnicos.
   */
  _ponerTitulo() {
    const id = this.maquinaId;
    this._modoTitulo = this.enAnalisis;
    this.siglas = new Siglas();
    if (id.startsWith('CNC')) this.siglas.marcar('fresadora');
    if (id.startsWith('AGV')) this.siglas.marcar('carrito');
    const sencillo = NOMBRE_JUEGO[id] ?? this._nombreTitulo ?? id;
    const tecnico = NOMBRE_MAQUINA[id] ?? id;
    // Modo juego: «Fresadora 1 · CNC 1»; Modo análisis: primero el técnico, «CNC 1 · Fresadora 1».
    this.titulo.setText(this.enAnalisis ? tecnico : sencillo);
    this.tituloSigla.setText(`· ${this.enAnalisis ? sencillo : tecnico}`);
    this.accQueHace.setText(this.enAnalisis ? QUE_HACE[this.tipo] : this.siglas.texto(QUE_HACE[this.tipo])).setWordWrapWidth(this.L.cuerpo.ancho - 20);
    this._dibujarPlaca();
  }

  /** Tooltip de un botón del panel: 2 líneas (análisis) o la frase simple con nombres sencillos (juego). */
  _textoTip(d) {
    return this.enAnalisis ? textoTooltip(d) : this.siglas.texto(textoTooltipJuego(d));
  }

  update() {
    if (!this.abierto) return;
    if (this._modoTitulo !== this.enAnalisis) {
      this._ponerTitulo();
      this._firmaAccion = ''; // los botones de «Acciones» cambian de nombre
    }
    const estado = this.automata.estado;

    // Parpadeo de la última transición (3 s): la flecha y su etiqueta en amarillo grueso y el nodo de destino pulsa.
    const b = this.gfxParpadeo;
    b.clear();
    const pq = this._parpadeo;
    const t = pq ? (this.time.now - pq.inicio) / 1000 : Infinity;
    const activo = t < PARPADEO;
    const encendido = activo && Math.floor(t / (PERIODO_PARPADEO / 2)) % 2 === 0;
    const arista = pq ? this.aristas.find((x) => x.de === pq.de && x.a === pq.a && x.eventos.includes(pq.evento)) : null;
    for (const x of this.aristas) x.textoObj?.setColor(x === arista && encendido ? HEX(COLORES.espera) : '#e6edf3');
    if (arista && encendido && this._pestana === 'automata') {
      b.lineStyle(5, COLORES.espera, 1);
      b.strokePoints(arista.puntos, false);
      b.fillStyle(COLORES.espera, 1).fillPoints(arista.flecha, true);
    }
    // Estado actual: glow verde alrededor y relleno verde; durante el parpadeo pulsa de tamaño.
    const escala = activo ? 1 + 0.12 * Math.abs(Math.sin((Math.PI * t) / PERIODO_PARPADEO)) : 1;
    if (estado !== this._estadoNodo || escala !== this._escalaNodo) {
      this._estadoNodo = estado;
      this._escalaNodo = escala;
      const n = this.diagrama.nodos[estado];
      const g = this.gfxNodo;
      const w = n.w * escala;
      const h = n.h * escala;
      const x = n.cx - w / 2;
      const y = n.cy - h / 2;
      g.clear();
      for (let i = 4; i >= 1; i--) g.fillStyle(VERDE_CLARO, 0.07 * (5 - i)).fillRoundedRect(x - i * 3, y - i * 3, w + i * 6, h + i * 6, RADIO_NODO + i * 3);
      g.fillStyle(CONTORNO, 1).fillRoundedRect(x - 3, y - 3, w + 6, h + 6, RADIO_NODO + 2);
      g.fillStyle(VERDE_CLARO, 1).fillRoundedRect(x - 1, y - 1, w + 2, h + 2, RADIO_NODO + 1);
      g.fillStyle(VERDE, 1).fillRoundedRect(x + 1.5, y + 1.5, w - 3, h - 3, RADIO_NODO - 1);
      if (n.marcado) g.lineStyle(1.5, 0xe8fff0, 1).strokeRoundedRect(x + 4, y + 4, w - 8, h - 8, RADIO_NODO - 4);
    }
    // Destello amarillo del botón pulsado.
    const d = this.gfxDestello;
    d.clear();
    if (this._destello) {
      const k = 1 - (this.time.now - this._destello.inicio) / 1000 / DESTELLO_BOTON;
      if (k > 0) {
        d.fillStyle(COLORES.espera, 0.6 * k);
        d.fillRoundedRect(this._destello.x, this._destello.y, this._destello.ancho, this._destello.alto - 3, 8);
      } else this._destello = null;
    }
    this.aviso.setText('Brazo en camino…').setVisible(this.celda.estado('BRAZO') === 'Moviendo');

    // Los botones y la lista solo se rehacen cuando algo cambió.
    if (this._sucia) {
      this._sucia = false;
      this._actualizarBotones();
      this._actualizarLista();
      this._firmaHistorial = '';
    }
    if (this._pestana !== 'automata') this._listaVisible(false);
    if (this._pestana === 'composicion') {
      this.capaConsola.setVisible(false);
      this._refrescarComposicion();
    }
    if (this._pestana === 'acciones') this._actualizarAcciones();
    if (this.consolaAbierta && this._consolaLista) this._refrescarConsola();
  }

  /** Último evento de esta máquina en la bitácora de la Celda. */
  _ultimoEvento() {
    const bit = this.celda.bitacora;
    for (let i = bit.length - 1; i >= 0; i--) {
      if (bit[i].tipo === 'automata' && bit[i].maquina === this.maquinaId) return bit[i];
    }
    return null;
  }

  // ---- Botones ----

  /** Texto de un aviso cuando el evento no se puede ejecutar y por qué. */
  _explicar(motivo, cnc, falta = []) {
    const c = this.celda;
    if (motivo === 'supervisor') {
      return `Supervisor: ${c.razonSupervisor}. Estado (${c.estado(cnc)}, ${c.estado('BRAZO')}).`;
    }
    if (motivo === 'recurso') {
      return falta.length ? `Falta: ${falta.join(', ')} (la red de Petri no habilita la transición).` : 'Recurso ocupado: la red de Petri no habilita la transición.';
    }
    return 'Ahora no se puede.';
  }

  /** Qué falta para un evento compartido (cargar o descargar) de la CNC `cnc`. */
  _faltaCompartido(cnc, ev) {
    const c = this.celda;
    const brazo = c.estado('BRAZO');
    if (c.atendida !== cnc) {
      return c.atendida
        ? `El brazo atiende a ${c.atendida}, no a esta CNC.`
        : 'El brazo debe estar frente a esta CNC: muévelo con «Ir a CNC» (barra de control).';
    }
    if (brazo !== 'Mandril_Abierto') {
      const extra = brazo === 'Moviendo' ? ' (en camino)' : '';
      return `El brazo debe estar en Mandril_Abierto frente a esta CNC (ahora: ${brazo}${extra}).`;
    }
    const necesita = ev === 'cargar' ? 'Libre' : 'Terminado';
    return `La CNC debe estar en ${necesita} (ahora: ${c.estado(cnc)}).`;
  }

  /** Botones de la máquina: uno por cada evento de Γ(q) de SU autómata (en el panel de una CNC no hay botones del brazo). */
  _describirBotones() {
    const c = this.celda;
    const id = this.maquinaId;
    const principales = [];
    // Convierte el resultado de evaluar() en el tipo de botón y su explicación.
    const segun = (motivo, cnc, ev, falta = []) => {
      if (motivo === null) return { tipo: 'verde', tip: 'Ejecutar el evento (δ)' };
      if (motivo === 'celda') return { tipo: 'gris', tip: 'Controlador de celda activo: Celda_libre no tiene ficha (el otro AGV está en la celda).' };
      if (motivo === 'supervisor' || motivo === 'recurso') return { tipo: motivo === 'supervisor' ? 'rojo' : 'gris', tip: this._explicar(motivo, cnc, falta) };
      if (motivo === 'indefinido' && (ev === 'cargar' || ev === 'descargar')) return { tipo: 'gris', tip: this._faltaCompartido(cnc, ev) };
      return { tipo: 'gris', tip: 'Lo dispara el sistema.' };
    };

    for (const ev of this.automata.eventosActivos()) {
      const info = this.automata.eventos.get(ev);
      const etiqueta = `${info.codigo} · ${ev}`;
      if (!info.controlable) {
        principales.push({ etiqueta, tipo: 'gris', tip: 'No controlable: lo dispara el sistema (solo informativo).' });
      } else if (this.tipo === 'CNC') {
        if (ev === 'reset') {
          principales.push({ etiqueta, tipo: 'gris', consola: true, tip: 'r · reset exige una palabra de L = ^H(CT?)+R$: escríbela en la consola de la pestaña «Acciones» (clic aquí para abrirla).' });
        } else {
          principales.push({ etiqueta, maquina: id, evento: ev, ...segun(c.evaluar(id, ev), id, ev) });
        }
      } else if (this.tipo === 'BRAZO') {
        if (ev === 'mover') {
          if (this.automata.estado === 'Reposo') {
            for (const objetivo of ['CNC1', 'CNC2']) {
              principales.push({ etiqueta: `m → ${objetivo}`, maquina: 'BRAZO', evento: ev, opciones: { objetivo }, ...segun(c.evaluar('BRAZO', ev, { objetivo }), objetivo, ev, c.faltaPara('BRAZO', ev, { objetivo })) });
            }
          } else {
            principales.push({ etiqueta: 'm · volver', maquina: 'BRAZO', evento: 'volver', ...segun(c.evaluar('BRAZO', 'volver'), c.atendida, 'volver') });
          }
        } else if (ev === 'cargar' || ev === 'descargar') {
          const cnc = c.atendida;
          principales.push(cnc
            ? { etiqueta, maquina: cnc, evento: ev, ...segun(c.evaluar(cnc, ev), cnc, ev) }
            : { etiqueta, tipo: 'gris', tip: 'El brazo no atiende a ninguna CNC.' });
        } else {
          principales.push({ etiqueta, maquina: 'BRAZO', evento: ev, ...segun(c.evaluar('BRAZO', ev), c.atendida, ev) });
        }
      } else if (ev === 'reservar') {
        principales.push({ etiqueta: `v · reservar`, maquina: id, evento: ev, ...segun(c.evaluar(id, ev), id, ev, c.faltaPara(id, ev)) });
      } else {
        principales.push({ etiqueta, tipo: 'gris', tip: 'Transición automática de la red: se dispara sola cuando hay mesa y brazo.' });
      }
    }
    // Botones rojos y grises: la razón en 2 líneas (simple y formal) para el tooltip (guía p. 20, punto 3).
    for (const d of principales) {
      if (d.tipo === 'verde' || d.consola || d.razon) continue;
      if (!d.maquina) {
        const ev = d.etiqueta.split(' · ')[1];
        const info = this.automata.eventos.get(ev);
        if (info && !info.controlable) d.razon = razones(c, { evento: ev, motivo: 'no_controlable', codigo: info.codigo });
        else if (ev === 'cargar' || ev === 'descargar') d.razon = razones(c, { evento: ev, motivo: 'sin_cnc' });
        else d.razon = { simple: 'Esto ocurre solo cuando la mesa y el robot están libres; no se pulsa.', formal: 'Transición automática de la red de Petri: no es controlable.' };
        continue;
      }
      let motivo = c.evaluar(d.maquina, d.evento, d.opciones);
      if ((d.evento === 'cargar' || d.evento === 'descargar') && c.atendida !== d.maquina) motivo = c.atendida ? 'otra_cnc' : 'sin_cnc';
      const cnc = d.maquina.startsWith('CNC') ? d.maquina : d.opciones?.objetivo ?? c.atendida;
      d.razon = razones(c, { maquina: d.maquina, evento: d.evento, opciones: d.opciones, motivo, cnc });
    }
    return { principales, brazo: [] };
  }

  /**
   * Tooltip de un botón del panel. Mouse: al pasar por encima. Táctil: mantener presionado 0,5 s (y al soltar no se pulsa).
   * Rojo o gris: la razón en 2 líneas, primero en palabras simples y debajo la formal.
   */
  _conTooltip(rect, d, accion, tecla = null) {
    let largo = null;
    let mostrado = false;
    rect.on('pointerover', (p) => { if (!p?.wasTouch) this._mostrarTip(this._textoTip(d)); });
    rect.on('pointerout', () => { largo?.remove(); tecla?.hundir(false); if (!mostrado) this.tip.setVisible(false); });
    rect.on('pointerdown', (p) => {
      largo?.remove();
      mostrado = false;
      if (d.tipo !== 'gris') tecla?.hundir(true);
      if (p?.wasTouch) largo = alMantener(this, () => { mostrado = true; this._mostrarTip(this._textoTip(d)); });
    });
    rect.on('pointerup', () => {
      largo?.remove();
      tecla?.hundir(false);
      if (mostrado) { mostrado = false; return; }
      accion();
    });
  }

  /** Coloca la fila de botones-tecla de los eventos: verde se puede, gris no, rojo bloqueado (con la razón al pasar el mouse). */
  _colocarFila(lista) {
    const T = this.L.teclas;
    const n = lista.length;
    const ancho = Math.min(112, (T.ancho - (n - 1) * BOTON.hueco) / Math.max(1, n));
    lista.forEach((d, i) => {
      const x = T.x + i * (ancho + BOTON.hueco);
      const letra = teclaDe(this.maquinaId, d);
      const tecla = crearTecla(this, {
        x, y: T.y, ancho, alto: BOTON.alto, tono: TONO_BOTON[d.tipo] ?? 'gris', texto: this.enAnalisis ? d.etiqueta : this.siglas.texto(verboDe(d)), letra,
        fuente: this.enAnalisis ? '10px' : '12px',
      });
      tecla.setTono(TONO_BOTON[d.tipo] ?? 'gris', d.tipo === 'gris');
      tecla.texto.setWordWrapWidth(ancho - 8);
      const rect = tecla.rect;
      rect.input.cursor = d.tipo === 'gris' ? 'default' : 'pointer';
      const boton = { rect, texto: tecla.texto, d, tecla };
      this._conTooltip(rect, d, () => this._pulsar(d, rect), tecla);
      this.capaBotones.add([tecla.caja, rect]);
      this.botones.push(boton);
    });
  }

  _actualizarBotones() {
    // CNC en Falla: la consola de reparación reemplaza a los botones.
    const enFalla = this.tipo === 'CNC' && this.celda.estado(this.maquinaId) === 'Falla';
    if (enFalla !== this._modoConsola) {
      this._modoConsola = enFalla;
      this._firmaBotones = '';
      this.tip.setVisible(false);
    }
    // La consola de reparación va en la pestaña «Acciones» (en «Autómata» el botón r · reset lleva a ella).
    const consola = enFalla && this._pestana === 'acciones';
    this.capaConsola.setVisible(consola);
    if (consola) {
      this.capaBotones.removeAll(true);
      this.botones = [];
      if (!this._consolaLista) this._construirConsola();
      this._claveConsola = '';
      this._refrescarConsola();
      return;
    }
    this._consolaLista = false;
    if (this._pestana !== 'automata') {
      // Los botones de evento solo existen en la pestaña Autómata (en las otras no se ven ni reciben clics).
      this.capaBotones.removeAll(true);
      this.botones = [];
      this._firmaBotones = '';
      return;
    }
    const { principales } = this._describirBotones();
    const firma = JSON.stringify([this.enAnalisis, ...principales.map((d) => [d.etiqueta, d.tipo, d.tip])]);
    if (firma === this._firmaBotones) return;
    this._firmaBotones = firma;
    this.tip.setVisible(false); // los botones se rehicieron: el aviso anterior ya no corresponde
    this.capaBotones.removeAll(true);
    this.botones = [];
    this._colocarFila(principales);
  }

  // ---- Consola de reparación (CNC en Falla) ----

  /** Crea la consola: campo con la palabra, estado del DFA, comandos H C T R y Borrar, Enviar, Ayuda. */
  _construirConsola() {
    this.capaConsola.removeAll(true);
    this.consola.limpiar();
    const C = this.L.cuerpo;
    const dos = C.ancho > 600; // panel de abajo: el campo a la izquierda y los botones a la derecha
    const wCampo = dos ? C.ancho / 2 - 12 : C.ancho;
    const y0 = C.y;
    const texto = (x, y, t, estilo = {}) => {
      const o = this.add.text(x, y, t, { fontFamily: 'Arial', fontSize: '10px', color: TEXTO_HEX.texto, ...estilo });
      this.capaConsola.add(o);
      return o;
    };
    texto(C.x, y0, 'Consola de reparación: la CNC está en Falla', { fontStyle: 'bold', color: TEXTO_HEX.espera });
    const campo = this.add.rectangle(C.x, y0 + 14, wCampo, 28, 0x121821).setOrigin(0).setStrokeStyle(2, COLORES.maquina);
    this.capaConsola.add(campo);
    const mono = { fontFamily: 'Courier New, monospace', fontSize: '18px', fontStyle: 'bold' };
    this.txtPalabra = texto(C.x + 8, y0 + 17, '', mono);
    this.txtMala = texto(C.x + 8, y0 + 17, '', { ...mono, color: TEXTO_HEX.fallo });
    this.txtVacio = texto(C.x + 8, y0 + 21, 'w = escribe H, C, T, R y Enter', { color: '#8794a3' });
    this.txtEstado = texto(C.x, y0 + 46, '', { fontStyle: 'bold', wordWrap: { width: wCampo } });
    this.txtAviso = texto(C.x, y0 + 72, '', { wordWrap: { width: wCampo } });
    this._claveConsola = '';

    const boton = (x, y, ancho, etiqueta, tono, accion, tip) => {
      const tecla = crearTecla(this, { x, y, ancho, alto: BOTON.alto, tono, texto: etiqueta, fuente: '11px' });
      const rect = tecla.rect;
      rect.on('pointerdown', () => tecla.hundir(true));
      rect.on('pointerup', () => { tecla.hundir(false); if (this.consolaAbierta) { this.planta.sonidos.clic(); accion(); this._consolaSucia = true; } });
      rect.on('pointerover', () => this._mostrarTip(tip));
      rect.on('pointerout', () => { tecla.hundir(false); this.tip.setVisible(false); });
      this.capaConsola.add([tecla.caja, rect]);
    };
    const xB = dos ? C.x + C.ancho / 2 + 12 : C.x;
    const wB = dos ? C.ancho / 2 - 12 : C.ancho;
    const fila1 = dos ? y0 + 14 : y0 + 100;
    const w4 = (wB - 3 * BOTON.hueco) / 4;
    [['H', 'home'], ['C', 'chequeo'], ['T', 'cambio'], ['R', 'reset']].forEach(([s, nombre], i) => {
      boton(xB + i * (w4 + BOTON.hueco), fila1, w4, `${s}\n${nombre}`, 'azul', () => this.consola.escribir(s), `${s}: ${COMANDOS[s]}`);
    });
    const fila2 = fila1 + BOTON.alto + 6;
    const w3 = (wB - 2 * BOTON.hueco) / 3;
    boton(xB, fila2, w3, '⌫ Borrar', 'gris', () => this.consola.borrar(), 'Retroceso: quita el último comando');
    boton(xB + w3 + BOTON.hueco, fila2, w3, '↵ Enviar', 'verde', () => this._enviar(), 'Enter: valida la palabra con la RegExp y el DFA');
    boton(xB + 2 * (w3 + BOTON.hueco), fila2, w3, '? Ayuda (−20)', 'dorado', () => this.celda.pedirAyuda(this.maquinaId), 'Muestra la expresión regular 5 s y resta 20 puntos');
    this._finConsola = fila2 + BOTON.alto;
    this._consolaLista = true;
  }

  /** Envía la palabra: si w ∈ L la Celda ejecuta reset por δ (+50); si no, la CNC sigue en Falla (−30). */
  _enviar() {
    const w = this.consola.palabra;
    if (!w) {
      this._mensaje = { texto: 'Escribe una palabra antes de enviar.', color: TEXTO_HEX.espera, hasta: this.time.now + 2500 };
      return;
    }
    this.celda.solicitar(this.maquinaId, 'reset', { palabra: w });
    this.consola.limpiar(); // válida o no, la consola se borra
    this._sucia = true;
  }

  /** Teclado de la consola: H, C, T, R, Retroceso y Enter. */
  _alTecla(evento) {
    // En equipos lentos Phaser puede entregar varias veces el mismo evento de teclado: cada tecla se atiende una sola vez.
    if (this._atendidas.has(evento)) return;
    this._atendidas.add(evento);
    if (!this.consolaAbierta) return;
    const k = evento.key;
    if (k === 'Enter') this._enviar();
    else if (k === 'Backspace') {
      evento.preventDefault();
      this.consola.borrar();
    } else if (k.length === 1 && 'hctrHCTR'.includes(k)) this.consola.escribir(k);
    else return;
    this._consolaSucia = true;
  }

  /** Dibuja la palabra, el estado del DFA y el aviso (error, ayuda, mensaje o lo que se espera). */
  _refrescarConsola() {
    const c = this.consola;
    const ahora = this.celda.reloj.ahora;
    const ayuda = ahora < this.celda.ayudaHasta;
    const mensaje = this._mensaje && this._mensaje.hasta > this.time.now ? this._mensaje : null;
    const clave = [c.palabra, c.fallo?.indice, ayuda ? Math.ceil(this.celda.ayudaHasta - ahora) : '-', mensaje?.texto].join('|');
    if (clave === this._claveConsola) return;
    this._claveConsola = clave;

    // Desde el primer símbolo sin transición, el resto de la palabra se marca en rojo.
    const ok = c.fallo ? c.palabra.slice(0, c.fallo.indice) : c.palabra;
    this.txtPalabra.setText(ok);
    this.txtMala.setText(c.fallo ? c.palabra.slice(c.fallo.indice) : '').setX(this.txtPalabra.x + this.txtPalabra.width);
    this.txtVacio.setVisible(c.palabra === '');
    this.txtEstado
      .setText(c.fallo ? 'DFA: sin transición para ese símbolo ✗' : `DFA: ${c.estado}${c.aceptada ? '  (aceptada ✔)' : ''}   |   siguiente: ${c.esperados.join(', ') || '—'}`)
      .setColor(c.fallo ? TEXTO_HEX.fallo : c.aceptada ? TEXTO_HEX.operacion : TEXTO_HEX.texto);
    this.txtAviso.setY(this.txtEstado.y + this.txtEstado.height + 3);
    if (ayuda) this.txtAviso.setText(`Ayuda: la palabra debe cumplir ${EXPRESION_TEXTO}  (${Math.ceil(this.celda.ayudaHasta - ahora)} s)`).setColor(TEXTO_HEX.espera);
    else if (mensaje) this.txtAviso.setText(mensaje.texto).setColor(mensaje.color);
    else this.txtAviso.setText(c.sugerencia).setColor(c.fallo ? TEXTO_HEX.fallo : TEXTO_HEX.texto);
  }

  // ---- Pestañas ----

  _cambiarPestana(pestana) {
    if (pestana === this._pestana || (pestana === 'composicion' && this.tipo === 'AGV')) return;
    this._pestana = pestana;
    this._aplicarPestana();
  }

  /** Tab: pasa de «Autómata» a «Acciones» y al revés. */
  alternarPestana() {
    this._cambiarPestana(this._pestana === 'automata' ? 'acciones' : 'automata');
  }

  /** Muestra las capas de la pestaña actual y obliga a rehacer botones, consola, lista e historial. */
  _aplicarPestana() {
    const p = this._pestana;
    for (const o of [this.gfxFijo, this.gfxNodo, this.gfxParpadeo, this.capaTextos, this.capaBotones, this.leyenda, this.gHistorial]) o.setVisible(p === 'automata');
    this.capaAcciones.setVisible(p === 'acciones');
    if (p !== 'acciones') {
      // Los botones grandes solo existen en «Acciones» (ocultos seguirían recibiendo el puntero).
      this.accBoton.removeAll(true);
      this.botonesAcc = [];
    }
    this.capaComposicion.setVisible(p === 'composicion');
    this.tip.setVisible(false);
    this._sucia = true;
    this._firmaBotones = '';
    this._firmaAccion = '';
    this._firmaHistorial = '';
    this._consolaLista = false;
    this._claveConsola = '';
    this._claveComp = '';
    this._estilizarPestanas();
  }

  /** Al abrir una máquina: pestaña «Autómata» (o la pedida); «Composición» existe en las fresadoras y en el brazo. */
  _reiniciarPestanas(pestana = 'automata') {
    this._pestana = pestana;
    const conComposicion = this.tipo !== 'AGV';
    this.pestanas.composicion.rect.setVisible(conComposicion);
    this.pestanas.composicion.t.setVisible(conComposicion);
    if (this.pestanas.composicion.rect.input) this.pestanas.composicion.rect.input.enabled = conComposicion;
    this._aplicarPestana();
  }

  // ---- Pestaña «Acciones»: los eventos de la máquina como botones grandes con verbo de juego ----

  /** Ícono sencillo de cada verbo (24 px) con centro en (cx, cy). */
  _iconoVerbo(g, id, cx, cy, color) {
    if (id === 'herr1' || id === 'herr2') {
      const estado = this.celda.herramientas?.estado(`CNC${id.slice(4)}`) ?? 'Nueva';
      return dibujarHerramienta(g, estado, cx, cy, 0, colorHerramienta(estado), 1.2);
    }
    g.lineStyle(3, color, 1);
    g.fillStyle(color, 1);
    const flecha = (dx) => {
      g.lineBetween(cx - 9 * dx, cy, cx + 7 * dx, cy);
      g.fillTriangle(cx + 11 * dx, cy, cx + 3 * dx, cy - 6, cx + 3 * dx, cy + 6);
    };
    if (id === 'ir1' || id === 'ir2') flecha(1);
    else if (id === 'volver') flecha(-1);
    else if (id === 'abrir') {
      g.lineBetween(cx - 9, cy - 8, cx - 9, cy + 8); // dedos separados
      g.lineBetween(cx + 9, cy - 8, cx + 9, cy + 8);
      g.lineBetween(cx - 9, cy - 8, cx + 9, cy - 8);
    } else if (id === 'cerrar') {
      g.lineBetween(cx - 3, cy - 8, cx - 3, cy + 8); // dedos juntos
      g.lineBetween(cx + 3, cy - 8, cx + 3, cy + 8);
      g.lineBetween(cx - 9, cy - 8, cx + 9, cy - 8);
    } else if (id === 'meter') {
      g.fillRect(cx - 6, cy - 2, 12, 10); // bloque que baja
      g.fillTriangle(cx, cy - 4, cx - 6, cy - 11, cx + 6, cy - 11);
    } else if (id === 'sacar') {
      g.fillRect(cx - 6, cy, 12, 10); // pieza que sube
      g.fillTriangle(cx, cy - 12, cx - 6, cy - 4, cx + 6, cy - 4);
    } else if (id.startsWith('fresar')) {
      g.strokeRect(cx - 10, cy - 4, 20, 14); // CNC con husillo
      g.fillRect(cx - 3, cy - 12, 6, 12);
    } else {
      g.strokeRect(cx - 11, cy - 4, 22, 9); // AGV con su caja de metal
      g.fillRect(cx - 5, cy - 11, 10, 7);
      g.fillCircle(cx - 6, cy + 9, 3);
      g.fillCircle(cx + 6, cy + 9, 3);
    }
  }

  /** Clic en un botón grande: UN evento, por la misma vía que la barra de control. */
  _pulsarVerbo(d, rect) {
    if (this._pestana !== 'acciones') return;
    const r = this.planta.pulsarControl(d.id, this.tipo === 'CNC' ? { cnc: this.maquinaId } : {});
    if (!r) return;
    this._destello = { x: rect.x, y: rect.y, ancho: rect.width, alto: rect.height + 3, inicio: this.time.now };
    this._sucia = true;
    if (!r.ok && !r.reparar) this._mostrarTip(this._textoTip(r));
  }

  /** Por cuadro en la pestaña «Acciones»: estado, botones (solo se rehacen si cambiaron), progreso del fresado e historial. */
  _actualizarAcciones() {
    const c = this.celda;
    const id = this.maquinaId;
    const estado = this.automata.estado;
    const consola = this._modoConsola; // CNC en Falla: la consola ocupa el sitio de los botones
    const contexto = this.tipo === 'CNC' ? { cnc: id } : {};
    const C = this.L.cuerpo;
    // Fase 2: en el panel de una CNC, además, el cambio preventivo de su herramienta (guía 5.7.2).
    const ids = c.herramientas ? [...verbosDe(id), ...verbosFase2De(id)] : verbosDe(id);
    const ds = consola ? [] : ids.map((v) => describir(c, v, contexto));
    const ancha = C.ancho > 600;
    const columnas = ancha ? Math.min(3, Math.max(1, ds.length)) : ds.length > 3 ? 2 : 1;
    const ancho = (C.ancho - (columnas - 1) * 8) / columnas;
    const yBotones = C.y + 38;
    const lugar = (i) => ({ x: C.x + (i % columnas) * (ancho + 8), y: yBotones + Math.floor(i / columnas) * (ACC.alto + ACC.hueco) });
    const firma = [estado, consola, ...ds.map((d) => `${d.verbo}|${d.tipo}|${d.tip}`)].join('#');
    if (firma !== this._firmaAccion) {
      this._firmaAccion = firma;
      const color = aspectoDe(this.tipo, estado).color;
      this.accPunto.clear().fillStyle(color, 1).fillCircle(C.x + 7, C.y + 8, 6).lineStyle(1.5, COLORES.texto, 0.9).strokeCircle(C.x + 7, C.y + 8, 6);
      this.accEstado.setPosition(C.x + 18, C.y).setText(`Estado: ${estado.replace(/_/g, ' ')}`);
      this.accQueHace.setPosition(C.x, C.y + 18).setVisible(!consola);
      this.accBoton.removeAll(true);
      this.botonesAcc = [];
      this.tip.setVisible(false);
      ds.forEach((d, i) => {
        const { x, y } = lugar(i);
        const activo = d.tipo !== 'gris';
        const rect = this.add.rectangle(x, y, ancho, ACC.alto, COLOR_VERBO[d.tipo]).setOrigin(0).setInteractive({ useHandCursor: activo });
        resaltable(rect, d.tipo === 'rojo' ? [3, COLORES.texto, 1] : [2, CONTORNO, 1]);
        const tinta = activo ? COLORES.texto : COLORES.maquina;
        const icono = this.add.graphics();
        this._iconoVerbo(icono, d.id, x + 22, y + ACC.alto / 2, tinta);
        const colorTexto = activo ? TEXTO_HEX.texto : '#8794a3';
        const verbo = this.add.text(x + 44, y + 5, this.enAnalisis ? d.verbo : this.siglas.texto(d.verbo), { fontFamily: 'Arial', fontSize: '14px', fontStyle: 'bold', color: colorTexto });
        const evento = this.add.text(x + 44, y + 23, `${d.codigo} · ${d.nombre}`, { fontFamily: 'Arial', fontSize: '9px', color: colorTexto });
        const tecla = this.add.text(x + ancho - 6, y + 4, d.tecla, { fontFamily: 'Arial', fontSize: '10px', fontStyle: 'bold', color: colorTexto, backgroundColor: 'rgba(22,27,34,0.55)', padding: { x: 4, y: 1 } }).setOrigin(1, 0);
        this._conTooltip(rect, d, () => this._pulsarVerbo(d, rect));
        this.accBoton.add([rect, icono, verbo, evento, tecla]);
        this.botonesAcc.push({ rect, d });
      });
    }

    // CNC fresando: barra de progreso dentro del botón «Fresar» (el fin del fresado no es controlable).
    const g = this.accProgreso;
    g.clear();
    const iFresar = ds.findIndex((d) => d.fresando);
    if (iFresar >= 0) {
      const { x, y } = lugar(iFresar);
      const { fraccion } = progresoFresado(c, id);
      g.fillStyle(COLORES.panel, 0.7).fillRect(x + 4, y + ACC.alto - 6, ancho - 8, 4);
      g.fillStyle(COLORES.operacion, 1).fillRect(x + 4, y + ACC.alto - 6, (ancho - 8) * fraccion, 4);
    }

    // Historial: cada evento del autómata de esta máquina, uno por línea (los más nuevos abajo).
    const yH = consola ? (this._finConsola ?? C.y + 200) + 8 : yBotones + Math.ceil(ds.length / columnas) * (ACC.alto + ACC.hueco) + 4;
    const lineas = Math.max(1, Math.floor((C.y + C.alto - (yH + 16)) / 13));
    const firmaH = `${consola}|${yH}|${c.bitacora.length}`;
    if (firmaH !== this._firmaHistorial) {
      this._firmaHistorial = firmaH;
      const filas = c.bitacora.filter((e) => e.tipo === 'automata' && e.maquina === id).slice(-lineas);
      const codigo = new Map(this.modelo.eventos.map((e) => [e.id, e.codigo]));
      const ancho2 = ancha ? C.ancho : C.ancho;
      this.accCabecera.setPosition(C.x, yH).setText(filas.length ? `Últimos ${filas.length} eventos de ${NOMBRE_MAQUINA[id]} (los más nuevos abajo)` : 'Todavía no hay eventos en esta máquina');
      this.accHistorial.setPosition(C.x, yH + 16).setWordWrapWidth(ancho2).setText(
        filas.map((h) => `${h.t.toFixed(1).replace('.', ',').padStart(6)} s  ${codigo.get(h.evento) ?? '?'}  ${h.evento.padEnd(16)} ${h.de} → ${h.a}`).join('\n'),
      );
      // En el panel lateral la línea entera no cabe en 322 px: sin el nombre del evento.
      if (this.accHistorial.width > C.ancho) {
        this.accHistorial.setText(filas.map((h) => `${h.t.toFixed(1).replace('.', ',').padStart(6)} s ${codigo.get(h.evento) ?? '?'} ${h.de} → ${h.a}`).join('\n'));
      }
    }
  }

  /** Pestaña Composición: tamaños de CNC ‖ Brazo y del sistema supervisado, y el estado compuesto actual. */
  _refrescarComposicion() {
    const c = this.celda;
    // En el panel del brazo: la composición con la CNC que atiende (o la CNC 1 si está en reposo).
    const id = this.tipo === 'CNC' ? this.maquinaId : c.atendida ?? 'CNC1';
    const sup = c.supervisores[id];
    const [q, b] = c.estadoCompuesto(id);
    const clave = claveDe([q, b]);
    const atiende = c.atendida === id;
    const deshabilitados = c.deshabilitadosPorSupervisor(id);
    const codigo = new Map([...MODELOS.cnc.eventos, ...MODELOS.brazo.eventos].map((e) => [e.id, e.codigo]));
    const fijo = `CNC ‖ Brazo (planta): ${c.composicion.estados.length} estados, ${c.composicion.transiciones.length} transiciones
Sistema supervisado: ${sup ? sup.estados.length : '-'} estados, ${sup ? sup.transiciones.length : '-'} transiciones
Estado prohibido: (Fresando, Mandril_Abierto)
Regla: ${c.razonSupervisor}`;
    const texto = [
      `Supervisor de ${NOMBRE_MAQUINA[id]}: ${atiende ? `ACTIVO (el brazo atiende a ${id})` : `INACTIVO (el brazo no atiende a ${id}: sin restricción)`}`,
      `¿En el sistema supervisado? ${sup.estados.includes(clave) ? 'sí ✔' : 'no ✗ (estado prohibido: solo ocurre porque el brazo atiende a la otra CNC)'}`,
      `Eventos deshabilitados ahora: ${deshabilitados.length ? deshabilitados.map((d) => `${codigo.get(d.evento)} · ${d.evento}`).join(', ') : 'ninguno'}`,
      `Intentos bloqueados en ${NOMBRE_MAQUINA[id]}: ${sup.bloqueos} (−15 puntos cada uno)`,
    ].join('\n');
    const total = `${id}|${q}|${b}|${texto}`;
    if (total === this._claveComp) return;
    this._claveComp = total;
    // Lateral: todo en una columna; abajo (celular): las cifras a la izquierda y el estado compuesto a la derecha.
    const C = this.L.cuerpo;
    const ancha = C.ancho > 600;
    const w = ancha ? C.ancho / 2 - 12 : C.ancho;
    this.txtCompFijo.setPosition(C.x, C.y).setWordWrapWidth(w).setText(fijo);
    const x2 = ancha ? C.x + C.ancho / 2 + 12 : C.x;
    const y2 = ancha ? C.y : C.y + this.txtCompFijo.height + 10;
    this.txtCompCab.setPosition(x2, y2).setText(`Estado compuesto actual (${NOMBRE_MAQUINA[id]}, Brazo):`);
    this.txtCompEstado.setPosition(x2, y2 + 16).setText(`(${q}, ${b})`).setColor(sup.estados.includes(clave) ? TEXTO_HEX.espera : TEXTO_HEX.fallo);
    this.txtCompB.setPosition(x2, y2 + 46).setWordWrapWidth(w).setText(texto);
  }

  _mostrarTip(texto) {
    this.tip.setText(texto).setVisible(true);
  }

  /** Clic en un botón: pide el evento a la Celda (δ y transición). Gris no hace nada. */
  _pulsar(d, rect) {
    if (this._pestana !== 'automata') return;
    if (d.consola) return this._cambiarPestana('acciones'); // r · reset: la palabra se escribe en la consola
    if (d.tipo === 'gris' || !d.maquina || !this.planta.juegoActivo()) return;
    this.planta.sonidos.clic();
    if (rect) this._destello = { x: rect.x, y: rect.y, ancho: rect.width, alto: rect.height, inicio: this.time.now };
    const r = this.celda.solicitar(d.maquina, d.evento, d.opciones);
    this._sucia = true;
    if (!r.ok) this._mostrarTip(this._textoTip(d));
  }

  // ---- Historial compacto de la pestaña «Autómata» ----

  /** Últimos eventos de la máquina (los más nuevos arriba) y su palabra observada. */
  _actualizarLista() {
    this._listaVisible(this._pestana === 'automata');
    if (this._pestana !== 'automata') return;
    const h = this.L.historial;
    const filasMax = Math.max(1, Math.floor((h.alto - 22) / 12));
    const eventos = this.celda.bitacora.filter((e) => e.tipo === 'automata' && e.maquina === this.maquinaId).slice(-10);
    const codigo = new Map(this.modelo.eventos.map((e) => [e.id, e.codigo]));
    const palabra = eventos.map((e) => codigo.get(e.evento)).join(' ');
    this.cabeceraLista.setText(`Últimos eventos · palabra: ${palabra || '—'}`);
    if (this.cabeceraLista.width > h.ancho - 16) this.cabeceraLista.setText(`Últimos eventos · palabra: …${palabra.slice(-(h.ancho > 340 ? 24 : 14))}`);
    const filas = eventos.slice(-filasMax).reverse().map((e) => ({ t: `${e.t.toFixed(1).replace('.', ',')} s`, c: codigo.get(e.evento), f: `${e.de} → ${e.a}` }));
    const col = this.columnas[0];
    const y = h.y + 20;
    col.t.setPosition(h.x + 44, y).setText(filas.map((r) => r.t).join('\n'));
    col.c.setPosition(h.x + 52, y).setText(filas.map((r) => r.c).join('\n'));
    col.f.setPosition(h.x + 66, y).setText(filas.map((r) => r.f).join('\n'));
  }

  _listaVisible(v) {
    this.cabeceraLista.setVisible(v);
    for (const c of this.columnas) [c.t, c.c, c.f].forEach((o) => o.setVisible(v));
  }
}
