// Gestor de entrada: mouse, teclado y táctil emiten las mismas acciones.
// Las demás capas escuchan acciones y nunca leen el dispositivo directamente.

import { RES, VELOCIDADES } from '../config.js';
import { TECLAS_VERBO } from '../sed/controles.js';

// Tecla de cada verbo de la barra de control, en el orden de la pantalla (docs/GDD.md, sección 19.14): z → 'ir2' (CNC 2, a la
// izquierda), x → 'ir1', d → 'pieza' (meter o sacar), v → 'herr' (herramienta), r → 'reparar'... Ver src/sed/controles.js.
const TECLA_VERBO = new Map(Object.entries(TECLAS_VERBO));

/** Nombres de las acciones que emite el gestor. */
export const ACCIONES = {
  SELECCIONAR: 'seleccionar', // clic o toque: {x, y} en coordenadas de pantalla del juego
  SOLICITAR_EVENTO: 'solicitarEvento', // {codigo, origen}: un botón del HUD pide un evento
  PAUSA: 'pausa', // teclas P y Espacio
  INSPECTOR: 'inspector', // tecla I
  VELOCIDAD: 'velocidad', // teclas 1, 2, 4 y 8 y botones x1, x2, x4 y x8: {valor}
  CONTROL: 'control', // teclas Q, W, R, A, S, D, F, G, Z, X, C y V: {id, tecla: true, letra}: UN evento por tecla (R abre la consola)
  PESTANA: 'pestana', // tecla Tab: «Autómata» <-> «Acciones»
  CERRAR: 'cerrar', // tecla Esc
  FPS: 'fps', // tecla F1
  FORZAR_FALLA: 'forzarFalla', // tecla F3: solo en desarrollo, fuerza falla_husillo en la CNC que fresa
  AYUDA: 'ayuda', // tecla ?: controles y leyenda de colores
  PANTALLA_COMPLETA: 'pantallaCompleta', // tecla K: entra o sale de pantalla completa (F y G son «Fresar»; L es la lista del log)
  RED_PETRI: 'redPetri', // tecla B: vista de la red de Petri sobre la planta (R es «Reparar» desde la sección 19.14)
  SILENCIO: 'silencio', // tecla N: activa o desactiva los sonidos (era M; M es el panel de Markov en la Fase 2)
  PANEL_MARKOV: 'panelMarkov', // tecla M: abre o cierra el panel de Markov (Fase 2, guía 5.6)
  EXPORTAR_LOG: 'exportarLog', // tecla E: exporta el Event Log (Fase 2, guía 5.6; «Cerrar pinza» pasó a S)
  LISTA_LOG: 'listaLog', // tecla L: lista de los últimos eventos del log (Fase 2, guía 5.7.5; decisión F2-6)
  MAPA_CALOR: 'mapaCalor', // tecla H: mapa de calor de las esperas sobre el piso (Fase 2, guía 5.8)
  MODO_VISTA: 'modoVista', // tecla O: Modo juego <-> Modo análisis (solo cambia lo que se ve; docs/GDD.md, sección 19.13)
  DEMO: 'demo', // tecla F2: modo demostración (el piloto juega solo); D es «Meter o sacar»
  PUNTERO: 'puntero', // el puntero se mueve: {x, y}
  ARRASTRE: 'arrastre', // arrastre con mouse o un dedo: {dx, dy}
  ZOOM: 'zoom', // rueda o pellizco: {factor}
};

// Distancia (px) a partir de la cual un gesto cuenta como arrastre y no como clic.
const UMBRAL_ARRASTRE = 6;

export class GestorEntrada {
  /**
   * @param {Phaser.Scene} escena Escena cuya entrada se escucha (la planta).
   */
  constructor(escena) {
    this.escena = escena;
    this.emisor = new Phaser.Events.EventEmitter();
    this._gesto = null; // {x0, y0, xa, ya, movido}
    this._distanciaPellizco = 0;
    this._activo = true;
    this._atendidas = new WeakSet();
    this._conectar();
  }

  /** Suscribe una función a una acción. */
  on(accion, fn, contexto) {
    this.emisor.on(accion, fn, contexto);
    return this;
  }

  /** Los botones del HUD llaman a este método: equivale a una acción de entrada. */
  solicitarEvento(codigo, origen) {
    this.emisor.emit(ACCIONES.SOLICITAR_EVENTO, { codigo, origen });
  }

  /** Desconecta todo. Se llama al cerrar la escena. */
  destruir() {
    const input = this.escena.input;
    input.off('pointerdown', this._alPulsar, this);
    input.off('pointermove', this._alMover, this);
    input.off('pointerup', this._alSoltar, this);
    input.off('pointerupoutside', this._alSoltar, this);
    input.off('wheel', this._alRueda, this);
    input.keyboard?.off('keydown', this._alTecla, this);
    this.emisor.removeAllListeners();
    this._activo = false;
  }

  // ---- Interno ----

  _conectar() {
    const input = this.escena.input;
    input.addPointer(2); // permite hasta 3 punteros para el pellizco
    input.mouse?.disableContextMenu(); // el clic derecho es del juego (panel de Markov de una CNC)
    input.on('pointerdown', this._alPulsar, this);
    input.on('pointermove', this._alMover, this);
    input.on('pointerup', this._alSoltar, this);
    input.on('pointerupoutside', this._alSoltar, this);
    input.on('wheel', this._alRueda, this);
    input.keyboard?.on('keydown', this._alTecla, this);
  }

  _emitir(accion, datos) {
    if (this._activo) this.emisor.emit(accion, datos);
  }

  _alPulsar(p) {
    const x = p.x / RES, y = p.y / RES;
    this._gesto = { x0: x, y0: y, xa: x, ya: y, movido: false };
  }

  _alMover(p) {
    this._emitir(ACCIONES.PUNTERO, { x: p.x / RES, y: p.y / RES });
    const input = this.escena.input;
    const p1 = input.pointer1;
    const p2 = input.pointer2;

    // Pellizco con dos dedos: acerca o aleja.
    if (p1?.isDown && p2?.isDown) {
      const d = Math.hypot(p1.x - p2.x, p1.y - p2.y);
      if (this._distanciaPellizco > 0 && d > 0) {
        this._emitir(ACCIONES.ZOOM, { factor: d / this._distanciaPellizco });
      }
      this._distanciaPellizco = d;
      if (this._gesto) this._gesto.movido = true;
      return;
    }
    this._distanciaPellizco = 0;

    // Arrastre con el botón izquierdo o con un dedo.
    if (p.isDown && this._gesto) {
      const g = this._gesto;
      const px = p.x / RES, py = p.y / RES;
      if (!g.movido && Math.hypot(px - g.x0, py - g.y0) > UMBRAL_ARRASTRE) g.movido = true;
      if (g.movido) this._emitir(ACCIONES.ARRASTRE, { dx: px - g.xa, dy: py - g.ya });
      g.xa = px;
      g.ya = py;
    }
  }

  _alSoltar(p) {
    const g = this._gesto;
    this._gesto = null;
    this._distanciaPellizco = 0;
    // Clic derecho (Fase 2, guía 5.7.3): abre el panel de Markov de la máquina de debajo.
    if (g && !g.movido) this._emitir(ACCIONES.SELECCIONAR, { x: p.x / RES, y: p.y / RES, derecho: p.button === 2 });
  }

  _alRueda(_puntero, _objetos, _dx, dy) {
    this._emitir(ACCIONES.ZOOM, { factor: dy > 0 ? 0.9 : 1.1 });
  }

  _alTecla(evento) {
    // Cada tecla se atiende una sola vez aunque Phaser entregue el mismo evento varias veces (equipos lentos).
    if (this._atendidas.has(evento)) return;
    this._atendidas.add(evento);
    const tecla = evento.key;
    const k = tecla.length === 1 ? tecla.toLowerCase() : tecla;
    if (evento.ctrlKey || evento.metaKey || evento.altKey) return; // atajos del navegador
    if (k === 'p') this._emitir(ACCIONES.PAUSA);
    else if (k === ' ') {
      evento.preventDefault(); // el Espacio no desplaza la página
      if (!evento.repeat) this._emitir(ACCIONES.PAUSA);
    } else if (k === 'i') this._emitir(ACCIONES.INSPECTOR);
    else if (k === 'b') this._emitir(ACCIONES.RED_PETRI);
    else if (k === 'n') this._emitir(ACCIONES.SILENCIO);
    else if (k === 'm') this._emitir(ACCIONES.PANEL_MARKOV);
    else if (k === 'e') this._emitir(ACCIONES.EXPORTAR_LOG);
    else if (k === '?') this._emitir(ACCIONES.AYUDA);
    else if (k === 'k') this._emitir(ACCIONES.PANTALLA_COMPLETA);
    else if (k === 'l') this._emitir(ACCIONES.LISTA_LOG);
    else if (k === 'h') this._emitir(ACCIONES.MAPA_CALOR);
    else if (k === 'o') this._emitir(ACCIONES.MODO_VISTA);
    else if (k === 'Escape') this._emitir(ACCIONES.CERRAR);
    else if (k === 'F1') {
      evento.preventDefault(); // evita la ayuda del navegador
      this._emitir(ACCIONES.FPS);
    } else if (k === 'F2') {
      evento.preventDefault();
      this._emitir(ACCIONES.DEMO);
    } else if (k === 'F3') {
      evento.preventDefault();
      this._emitir(ACCIONES.FORZAR_FALLA);
    } else if (k === 'Tab') {
      evento.preventDefault(); // el Tab no pasa el foco a otro elemento de la página
      this._emitir(ACCIONES.PESTANA);
    } else if (tecla.length === 1 && VELOCIDADES.includes(Number(tecla))) this._emitir(ACCIONES.VELOCIDAD, { valor: Number(tecla) });
    else if (TECLA_VERBO.has(k)) {
      if (evento.repeat) return; // mantener la tecla pulsada no repite el evento
      this._emitir(ACCIONES.CONTROL, { id: TECLA_VERBO.get(k), tecla: true, letra: k });
    }
  }
}
