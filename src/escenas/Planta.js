// Escena principal: la planta isométrica de 12 x 10 celdas (docs/arte.md).
// El update solo avanza el reloj y dibuja. No hay reglas de juego aquí.

import { COLORES, TEXTO_HEX, ANCHO, RES, PLANTA, ALTOS, POSICIONES, RUTAS_AGV, SEMILLA, TURNOS, VELOCIDADES, REPUESTOS_INICIALES } from '../config.js';
import { aPantalla } from '../iso/proyeccion.js';
import { oscurecer, aclarar, puntoEnPoligono } from '../iso/formas.js';
import { GestorEntrada, ACCIONES } from '../entrada/gestorEntrada.js';
import { MODELOS, MARKOV } from '../modelos.js';
import { Herramientas } from '../sed/herramientas.js';
import { Registrador } from '../telemetria/registrador.js';
import { MapaCalor } from '../entidades/MapaCalor.js';
import { ESTADOS_TUTORIAL } from '../sed/tutorial.js';
import { Celda } from '../sed/celda.js';
import { Piloto } from '../sed/piloto.js';
import { ejecutar } from '../sed/controles.js';
import { Racha } from '../sed/racha.js';
import { crearAleatorio } from '../sed/aleatorio.js';
import { MotorEstocastico } from '../sed/estocastico.js';
import { Rotulos } from '../entidades/Rotulos.js';
import { Escenario } from '../entidades/Escenario.js';
import { EntidadCNC } from '../entidades/EntidadCNC.js';
import { EntidadBrazo } from '../entidades/EntidadBrazo.js';
import { EntidadAGV } from '../entidades/EntidadAGV.js';
import { FichasPlanta } from '../entidades/FichasPlanta.js';
import { Estaciones } from '../entidades/Estaciones.js';
import { Etiquetas } from '../entidades/Etiquetas.js';
import { VistaRed } from '../entidades/VistaRed.js';
import { Piezas } from '../entidades/Piezas.js';
import { Efectos } from '../entidades/Efectos.js';
import { Burbujas } from '../entidades/Burbujas.js';
import { Logros } from '../sed/logros.js';
import { camaraLogica } from './camara.js';
import { alternarPantallaCompleta } from '../pantalla.js';
import { guardarLogros, registrarPuntaje, jugadorActual, modoVistaGuardado, guardarModoVista } from '../guardado.js';
import { MODO_ANALISIS, modoInicial, otroModo } from '../vista.js';
import { DESCRIPCION_MAQUINA } from '../textos.js';
import { etiquetaMaquina } from '../nombres.js';
import { prepararSprites } from '../arte/sprites.js';
import { VISTA_INICIAL, VISTA_CON_PANEL } from '../disposicion.js';
import { contador, contarEvento } from '../contadorPublico.js';

const ALTO_MURO = ALTOS.MURO; // px (docs/arte.md, sección 3)
const ZOOM_MIN = 0.8;
const ZOOM_MAX = 2;
const DESPLAZAMIENTO_MAX = 240; // px de cámara desde el centro

export class Planta extends Phaser.Scene {
  constructor() {
    super('Planta');
  }

  /** Verdadero en Modo análisis (se ve todo el HUD que pide la guía). */
  get enAnalisis() {
    return this.modoVista === MODO_ANALISIS;
  }

  /** Rótulos técnicos del mapa (S1, D1, Entrada…): visibles en Modo análisis; en Modo juego salen al pasar el mouse (Etiquetas). */
  registrarTecnico(...objetos) {
    for (const o of objetos) {
      if (!o) continue;
      this.tecnicos.push(o);
      o.setVisible(this.enAnalisis);
    }
  }

  alternarModoVista() {
    this.fijarModoVista(otroModo(this.modoVista));
  }

  /** Cambia el modo de vista, lo recuerda para el jugador (localStorage, sin errores si falla) y avisa a los HUD. */
  fijarModoVista(modo) {
    if (modo === this.modoVista) return;
    this.modoVista = modo;
    this.partida.modoVista = modo;
    guardarModoVista(this.jugador, modo);
    this._aplicarModoVista();
    this.events.emit('modoVista', modo);
  }

  _aplicarModoVista() {
    const a = this.enAnalisis;
    for (const o of this.tecnicos) if (o.active) o.setVisible(a);
    this.fichas?.marcarSucio?.();
    if (this.rotulos) this.rotulos._clave = '';
    this.estaciones?.refrescar?.();
  }

  create() {
    camaraLogica(this);
    // Vista de la planta en coordenadas lógicas (zoom alrededor del centro de 960x540); _aplicarVista la pasa a la cámara real.
    // Sección 19.17: la cámara empieza un poco más cerca (sin piso vacío y sin cortar ninguna máquina, el HUD ni la barra).
    this.vista = { ...VISTA_INICIAL };
    // Servicios creados en Arranque.
    this.reloj = this.registry.get('reloj');
    this.reloj.reiniciar();
    this.aleatorio = this.registry.get('aleatorio');
    this.partida = this.registry.get('partida'); // turno actual, puntaje acumulado y logros
    this.jugador = jugadorActual() ?? 'Jugador'; // jugador que eligió en el título (GDD 18.21)
    // Modo de vista (GDD 19.13): Modo juego al empezar (el tutorial siempre); si el jugador ya eligió, su último modo.
    this.modoVista = modoInicial({ tutorial: this.partida.tutorial, partida: this.partida.modoVista, guardado: modoVistaGuardado(this.jugador) });
    this.tecnicos = []; // rótulos del mapa que en Modo juego salen solo al pasar el mouse
    this.sonidos = this.registry.get('sonidos');
    if (this.partida.rngInicio !== null) {
      // Reintento del turno: la misma semilla y el estado del generador del inicio del turno (GDD, sección 17).
      this.aleatorio.restaurarEstado(this.partida.rngInicio);
    } else {
      if (this.partida.turno === 0) this.aleatorio.restaurarEstado(SEMILLA); // la partida siempre empieza igual
      this.partida.rngInicio = this.aleatorio.obtenerEstado();
    }

    this.cameras.main.setBackgroundColor(COLORES.panel);
    this.cameras.main.fadeIn(350, 22, 27, 34); // transición desde el título o los resultados
    this._aplicarVista();
    this._dibujarSuelo();
    this._dibujarMuros();
    this._crearCelda();
    // Contador público (anónimo, en segundo plano): empezar un turno cuenta como una partida. El tutorial no.
    if (!this.partida.tutorial) contarEvento('partida_iniciada', { turno: this.partida.turno + 1 });
    this._crearTextos();

    // Entrada unificada: mouse, teclado y táctil emiten las mismas acciones.
    this.entrada = new GestorEntrada(this);
    this._conectarAcciones();

    // Escenas superpuestas. Al reiniciar la planta (otro turno) todavía hay una parada en cola de la partida anterior:
    // se vuelve a pedir la parada y luego el lanzamiento, así quedan siempre recién creadas.
    for (const clave of ['HUDMaquina', 'Inspector', 'HUDGeneral', ...(this.partida.tutorial ? ['Tutorial'] : [])]) {
      this.scene.stop(clave);
      this.scene.launch(clave);
    }

    // Intro «Cómo jugar» (6 líneas) antes del turno 1, una sola vez por partida. Con ?intro=0 en la dirección no salen ni la intro
    // ni la cuenta 3, 2, 1 (pruebas automáticas).
    const sinIntro = new URLSearchParams(globalThis.location?.search ?? '').get('intro') === '0';
    this.scene.stop('Ayuda');
    if (!this.partida.tutorial && this.partida.turno === 0 && !this.partida.introVista && !sinIntro) {
      this.partida.introVista = true;
      this.scene.launch('Ayuda', { inicio: true });
    }
    // Tutorial (sección 19.16, punto D): primero la presentación de la fábrica, máquina por máquina, una vez por partida.
    this.scene.stop('Presentacion');
    if (this.partida.tutorial && !this.partida.presentacionVista && !sinIntro) this.scene.launch('Presentacion');

    this.events.once('shutdown', () => {
      this.piloto.desactivar();
      this.markov.detener();
      this.entidades.forEach((e) => e.destruir());
      this.fichas.destruir();
      this.estaciones.destruir();
      this.etiquetas.destruir();
      this.vistaRed.destruir();
      this.piezas.destruir();
      this.efectos.destruir();
      this.rotulos.destruir();
      this.burbujas.destruir();
      this.racha.destruir();
      this.sonidos.zumbido(false);
      this.sonidos.ambiente(false);
      this.sonidos.musica(false);
      this._bajaTemblor();
      this.logros.detener();
      contador.vaciarPiezas(); // las piezas que quedaban por enviar al contador público
      this.scene.stop('Resultados');
      this.scene.stop('GameOver');
      this.scene.stop('MenuPausa');
      this.scene.stop('Ayuda');
      this.events.off('ayuda');
      this.entrada.destruir();
      this.scene.stop('HUDMaquina');
      this.scene.stop('Inspector');
      this.scene.stop('HUDGeneral');
      this.scene.stop('Tutorial');
      this.scene.stop('PanelMarkov');
    });
  }

  /** Por cuadro: avanza el reloj y dibuja. Nada más. */
  update(_tiempo, delta) {
    // delta llega en ms; se limita para no dar un salto enorme al volver a la pestaña.
    const dt = Math.min(delta, 100) / 1000;
    this._vigilarFps(dt);
    this.reloj.avanzar(dt * this.reloj.velocidad);
    this._dibujar();
    this.mapaCalor?.actualizar();
    this._etiquetaJuego();
  }

  /**
   * Modo juego (sección 19.16, punto E): etiqueta corta sobre la máquina bajo el mouse, con su nombre sencillo y qué hace
   * («Fresadora 2 · corta el metal · herramienta: Gastada»). Solo con el mouse: con teclas no sale nada.
   */
  _etiquetaJuego() {
    const id = this.enAnalisis ? null : this._sobreId;
    if (!id) {
      this.txtEtiqueta?.setVisible(false);
      return;
    }
    if (!this.txtEtiqueta) {
      this.txtEtiqueta = this.add
        .text(0, 0, '', { fontFamily: 'Arial', fontSize: '11px', fontStyle: 'bold', color: '#1a1206', backgroundColor: '#ffc12e', padding: { x: 7, y: 4 } })
        .setOrigin(0.5, 1)
        .setDepth(4500);
    }
    const texto = this._textoEtiqueta(id);
    let p;
    const ent = this.entidades.find((q) => q.id === id);
    if (ent?.puntoBurbuja && this.spritesListos?.[id.startsWith('CNC') ? 'fresadora' : id.startsWith('AGV') ? 'carrito' : 'brazo']) {
      // Sección 19.17: en el sitio de la burbuja de la máquina (mientras el mouse está encima, la burbuja se esconde).
      const q = ent.puntoBurbuja();
      p = { x: q.x, y: q.y - 4 };
    } else if (id.startsWith('AGV')) {
      const e = this.entidades.find((q) => q.id === id);
      p = aPantalla(e.fx, e.fy, ALTOS.AGV + 30);
    } else {
      const q = POSICIONES[id];
      p = aPantalla(q.x + 0.5, q.y + 0.5, (id === 'BRAZO' ? ALTOS.BRAZO : ALTOS.CNC) + 40);
    }
    if (this.txtEtiqueta.text !== texto) this.txtEtiqueta.setText(texto);
    // Dentro de la pantalla: si la etiqueta se saldría por un lado, se corre. Bordes visibles a partir de la vista
    // (pantalla = (mundo − sx − 480)·zoom + 480).
    const { zoom, sx } = this.vista;
    const medio = this.txtEtiqueta.width / 2 / zoom;
    const izq = -480 / zoom + 480 + sx + medio + 4;
    const der = 480 / zoom + 480 + sx - medio - 4;
    this.txtEtiqueta.setPosition(Phaser.Math.Clamp(p.x, izq, der), p.y).setScale(1 / this.vista.zoom).setVisible(true);
  }

  // ---- Dibujo estático ----

  /**
   * Piso de fábrica (sección 19.17): baldosas en damero con bisel (luz arriba a la izquierda, sombra abajo), una luz cálida en el
   * centro de la celda y el borde amarillo de la planta. Se dibuja una sola vez.
   */
  _dibujarSuelo() {
    const g = this.add.graphics().setDepth(0);
    const claro = aclarar(COLORES.suelo, 0.04);
    const oscuro = oscurecer(COLORES.suelo, 0.1);
    for (let gx = 0; gx < PLANTA.columnas; gx++) {
      for (let gy = 0; gy < PLANTA.filas; gy++) {
        const rombo = [aPantalla(gx, gy), aPantalla(gx + 1, gy), aPantalla(gx + 1, gy + 1), aPantalla(gx, gy + 1)];
        g.fillStyle((gx + gy) % 2 === 0 ? claro : oscuro, 1);
        g.fillPoints(rombo, true);
        // Bisel: dos bordes claros (arriba) y dos oscuros (abajo), un poco hacia adentro.
        const d = 0.06;
        const [a, b, c, e] = [aPantalla(gx + d, gy + d), aPantalla(gx + 1 - d, gy + d), aPantalla(gx + 1 - d, gy + 1 - d), aPantalla(gx + d, gy + 1 - d)];
        g.lineStyle(1, aclarar(COLORES.suelo, 0.22), 0.55);
        g.strokePoints([e, a, b], false);
        g.lineStyle(1.5, oscurecer(COLORES.suelo, 0.45), 0.8);
        g.strokePoints([b, c, e], false);
        // Junta entre baldosas.
        g.lineStyle(1, oscurecer(COLORES.suelo, 0.55), 1);
        g.strokePoints(rombo, true);
      }
    }
    // Luz cálida que cae sobre la celda de trabajo (elipses 2:1 cada vez más chicas y más claras).
    const centro = aPantalla(5.6, 4.6);
    for (let i = 6; i >= 1; i--) {
      g.fillStyle(0xffb347, 0.022);
      g.fillEllipse(centro.x, centro.y, 120 * i, 60 * i);
    }
    // Borde amarillo de la planta.
    const borde = [aPantalla(0, 0), aPantalla(PLANTA.columnas, 0), aPantalla(PLANTA.columnas, PLANTA.filas), aPantalla(0, PLANTA.filas)];
    g.lineStyle(4, oscurecer(COLORES.espera, 0.3), 1);
    g.strokePoints(borde, true);
    g.lineStyle(2, 0xffc12e, 1);
    g.strokePoints(borde, true);
  }

  /** Muros de 24 px en los dos bordes del fondo (gy = 0 y gx = 0). */
  _dibujarMuros() {
    const g = this.add.graphics().setDepth(1);
    const sube = (p) => ({ x: p.x, y: p.y - ALTO_MURO });
    // Borde de atrás a la derecha: su cara visible mira hacia adelante-izquierda (−20 %).
    g.fillStyle(oscurecer(COLORES.muro, 0.2), 1);
    for (let gx = 0; gx < PLANTA.columnas; gx++) {
      const a = aPantalla(gx, 0);
      const b = aPantalla(gx + 1, 0);
      g.fillPoints([a, b, sube(b), sube(a)], true);
    }
    // Borde de atrás a la izquierda: su cara visible mira hacia adelante-derecha (−35 %).
    g.fillStyle(oscurecer(COLORES.muro, 0.35), 1);
    for (let gy = 0; gy < PLANTA.filas; gy++) {
      const a = aPantalla(0, gy);
      const b = aPantalla(0, gy + 1);
      g.fillPoints([a, b, sube(b), sube(a)], true);
    }
    // Borde superior de los muros con la luz de arriba.
    g.lineStyle(2, aclarar(COLORES.muro, 0.2), 1);
    g.strokePoints(
      [aPantalla(PLANTA.columnas, 0), aPantalla(0, 0), aPantalla(0, PLANTA.filas)].map(sube),
      false,
    );
  }

  // ---- Celda: núcleo formal y entidades ----

  /** Crea el núcleo (2 CNC, 1 brazo, 2 AGV y la red de Petri) y la parte visible de cada máquina. */
  /**
   * Fase 2 (guía 5.7.2): las cadenas de Markov de las herramientas. Conservan su estado de un turno al siguiente (decisión F2-A5);
   * al reintentar un turno vuelven a como estaban al empezarlo. El tutorial usa las suyas (CNC 2 en Alerta_Vibracion para practicar).
   */
  _crearHerramientas() {
    const p = this.partida;
    if (!p.markov && !p.tutorial) return null;
    const base = { json: MARKOV.herramienta, redRepuestos: MARKOV.redRepuestos, repuestos: REPUESTOS_INICIALES };
    if (p.tutorial) return new Herramientas({ ...base, estados: ESTADOS_TUTORIAL });
    if (p.herramientasInicio === undefined) p.herramientasInicio = p.herramientas; // null en el turno 1: herramientas nuevas
    return new Herramientas({ ...base, ...(p.herramientasInicio ?? {}) });
  }

  _crearCelda() {
    this.herramientas = this._crearHerramientas();
    this.celda = new Celda({
      herramientas: this.herramientas,
      modelos: MODELOS,
      reloj: this.reloj,
      aleatorio: this.aleatorio,
      turno: this.partida.parametros, // meta, probabilidad de falla y pedidos del turno
      puntajeInicial: this.partida.puntaje,
    });
    // Fase 2 (guía 5.7.5): el Event Log sigue toda la partida (turnos, reintentos y repeticiones); el tutorial lleva el suyo.
    this.partida.registrador ??= new Registrador({ semilla: SEMILLA });
    this.registrador = this.partida.registrador;
    this.registrador.vigilar(this.celda, { turno: this.partida.tutorial ? 0 : this.partida.turno + 1 });
    // Logros del GDD: se vigilan con los eventos de la Celda y avisan con un tween en el HUD.
    this.logrosDelTurno = [];
    this.logros = new Logros(this.partida.logros, this.partida.turno, (logro) => {
      if (this.partida.tutorial) return; // el tutorial no guarda logros
      this.logrosDelTurno.push(logro.id);
      guardarLogros(this.jugador, [logro.id]); // logros POR jugador, con la fecha en que se ganaron
      this.events.emit('logro', logro);
      this.sonidos.logro();
      this.cameras.main.flash(320, 212, 175, 55); // destello dorado al ganar un logro
    });
    this.logros.vigilar(this.celda);
    this.celda.arrancar(); // programa los pedidos de AGV y el fin del turno en el reloj
    // Fase 2: reloj discreto del paso k (cada PASO_K_MS de simulación). En la sección 5.6 solo cuenta k (src/sed/estocastico.js).
    this.markov = new MotorEstocastico({ reloj: this.reloj });
    this.markov.arrancar();
    this.piloto = new Piloto(this.celda);
    this.racha = new Racha(this.celda); // piezas seguidas sin errores: solo visual, no cambia el puntaje (sección 18.20)
    this.spritesListos = prepararSprites(this); // sección 19.17: fresadora, brazo, carrito y mesa (si cargaron)
    this.escenario = new Escenario(this);
    this.entidades = [
      new EntidadCNC(this, this.celda, 'CNC1'),
      new EntidadCNC(this, this.celda, 'CNC2'),
      new EntidadBrazo(this, this.celda, 'BRAZO'),
      new EntidadAGV(this, this.celda, 'AGV1'),
      new EntidadAGV(this, this.celda, 'AGV2'),
    ];
    this.fichas = new FichasPlanta(this, this.celda);
    this.estaciones = new Estaciones(this, this.celda);
    this.etiquetas = new Etiquetas(this, this.celda, () => this.fichas);
    this.vistaRed = new VistaRed(this, this.celda, () => this.fichas);
    this.mapaCalor = new MapaCalor(this, () => this.registrador); // tecla H (guía 5.8)
    this.piezas = new Piezas(this, this.celda, () => this.entidades);
    this.efectos = new Efectos(this, this.celda, () => this.entidades);
    this.piezas.efectos = this.efectos;
    this.rotulos = new Rotulos(this, this.celda, () => this.entidades);
    this.burbujas = new Burbujas(this, this.celda, () => this.entidades); // Modo juego (sección 19.17)
    this._lento = 0; // segundos seguidos por debajo de 50 fps
    // Insistir en un botón rojo (evento que el supervisor deshabilita): la cámara tiembla 0,3 s (docs/arte.md, sección 9).
    this._bajaTemblor = this.celda.alCambiar((e) => {
      if (e.tipo === 'rechazo' && e.motivo === 'supervisor') this.cameras.main.shake(300, 0.004);
      // Falla del husillo: la cámara tiembla y la pantalla brilla un instante (bloom).
      if (e.tipo === 'automata' && e.evento === 'falla_husillo') {
        this.cameras.main.shake(300, 0.006);
        this.efectos.pulsoBloom();
      }
      // Interbloqueo: el radar se pone rojo, la cámara tiembla y sale el game over (la simulación ya está detenida).
      if (e.tipo === 'deadlock') {
        this.cameras.main.shake(300, 0.006);
        this.efectos.pulsoBloom(900);
        // En el tutorial no hay game over: el Tutorial explica el interbloqueo y se abre la vista de la red.
        if (this.partida.tutorial) {
          this.scene.get('HUDMaquina').cerrar?.(); // el panel taparía la vista de la red
          this.vistaRed.activar();
          this.scene.launch('GameOver'); // mismos botones que en los turnos, más «Saltar al Turno 1»
        }
        else {
          this._guardarPuntaje(this.celda.puntaje); // game over: también cuenta para "Mejores puntajes"
          this.scene.launch('GameOver');
        }
      }
      // Controlador de celda: la red tiene un lugar más, se rehacen las fichas.
      if (e.tipo === 'controlador') {
        this.fichas.destruir();
        this.fichas = new FichasPlanta(this, this.celda);
      }
      // Fase 2 (guía 5.8): bloom breve al entrar en un estado peligroso de la herramienta y temblor leve en la Ruptura.
      if (e.tipo === 'markov' && e.hacia !== e.desde && (e.hacia === 'Alerta_Vibracion' || e.hacia === 'Ruptura')) {
        this.efectos.pulsoBloom(e.hacia === 'Ruptura' ? 700 : 450);
        if (e.hacia === 'Ruptura') this.cameras.main.shake(250, 0.004);
      }
      if (e.tipo === 'restaurado') {
        this.piloto.reprogramar();
        this.markov.restaurar(); // el reloj volvió atrás: k se recalcula y se programa el siguiente paso
      }
      // Fin del turno (meta cumplida o se acabó el tiempo): resultados.
      if (e.tipo === 'finTurno') {
        this.scene.get('HUDMaquina').cerrar?.();
        this.scene.stop('PanelMarkov');
        this.scene.get('Inspector').cerrar?.();
        this.scene.stop('GameOver');
        this.partida.terminarTurno(e.resumen);
        if (this.herramientas && !this.partida.tutorial) this.partida.herramientas = this.herramientas.continuacion();
        this._guardarPuntaje(e.resumen.puntaje); // victoria o derrota: "Mejores puntajes"
        this.scene.launch('Resultados');
      }
      this._contarPublico(e);
      this._sonar(e);
    });
  }

  /** Contador público (anónimo, en segundo plano; nunca cambia el juego): piezas, deadlocks y turnos ganados o perdidos. */
  _contarPublico(e) {
    if (this.partida.tutorial) return;
    const turno = this.partida.turno + 1;
    if (e.tipo === 'puntos' && e.motivo === 'pieza descargada') contarEvento('pieza');
    else if (e.tipo === 'deadlock') contarEvento('deadlock', { turno });
    else if (e.tipo === 'finTurno') {
      contador.vaciarPiezas();
      contarEvento(e.resultado === 'victoria' ? 'turno_ganado' : 'turno_perdido', { turno });
    }
  }

  /** Guarda el resultado de la partida en "Mejores puntajes" (una fila por partida: reintentar la actualiza). Nunca en el tutorial. */
  _guardarPuntaje(puntaje) {
    if (this.partida.tutorial) return;
    // Identificador de la fila de «Mejores puntajes» (no afecta a la partida). Sin Math.random(): generador con semilla (guía 5.7.1).
    this.partida.idGuardado ??= `${Date.now().toString(36)}-${crearAleatorio(Date.now() >>> 0).enteroEntre(0, 1e6).toString(36)}`;
    registrarPuntaje({ id: this.partida.idGuardado, nombre: this.jugador, puntaje, turno: this.partida.turno + 1 });
  }

  // ---- Textos de depuración ----

  _crearTextos() {
    const estilo = { fontFamily: 'Arial', fontSize: '12px', color: TEXTO_HEX.texto };
    this.textoPausa = this.add
      .text(ANCHO / 2, 70, 'PAUSA', { fontFamily: 'Arial', fontSize: '28px', fontStyle: 'bold', color: TEXTO_HEX.espera })
      .setOrigin(0.5)
      .setDepth(100)
      .setScrollFactor(0)
      .setVisible(false);
    this.textoDemo = this.add
      .text(ANCHO / 2, 98, '', { fontFamily: 'Arial', fontSize: '10px', fontStyle: 'bold', color: TEXTO_HEX.operacion })
      .setOrigin(0.5)
      .setDepth(100)
      .setScrollFactor(0);
  }

  /** Si el juego baja de 50 fps durante 4 s seguidos, se reducen los efectos (partículas, bloom y glow de piezas). */
  _vigilarFps(dt) {
    if (this.efectos.reducido || new URLSearchParams(globalThis.location?.search ?? '').get('auto') === '0') return;
    this._lento = this.game.loop.actualFps < 50 ? this._lento + dt : 0;
    if (this._lento > 4) this.efectos.reducir();
  }

  /** Redibuja las entidades y las fichas, y actualiza los textos. */
  _dibujar() {
    const r = this.reloj;
    for (const e of this.entidades) e.actualizar(r.ahora);
    this.escenario.actualizar(r.ahora);
    this.fichas.actualizar();
    this.estaciones.actualizar();
    this.vistaRed.actualizar();
    const hud = this.scene.get('HUDMaquina');
    this.efectos.actualizar(hud.abierto ? hud.maquinaId : null); // glow en la máquina seleccionada
    this.piezas.actualizar();
    this.rotulos.actualizar();
    this.burbujas.actualizar();
    // Zumbido de fresado mientras alguna CNC fresa y la simulación corre.
    this.sonidos.zumbido(!this.reloj.enPausa && ['CNC1', 'CNC2'].some((id) => this.celda.estado(id) === 'Fresando'));
    // Zumbido de fábrica de fondo, muy suave, mientras el turno corre.
    this.sonidos.ambiente(!this.reloj.enPausa && !this.celda.terminado && !this.celda.deadlock);
    // Música de fondo (sección 19.15): solo en Modo juego y con el turno corriendo; más rápida en los últimos 30 s.
    const corre = !this.reloj.enPausa && !this.celda.terminado && !this.celda.deadlock;
    this.sonidos.musica(corre && !this.enAnalisis, !this.partida.tutorial && this.celda.turno.duracion - this.reloj.ahora <= 30);
    // Etiqueta pequeña de la demostración (el puntaje, el reloj y lo demás los muestra el HUD de partida).
    this.textoDemo.setText(this.piloto.activo ? 'DEMO' : '');
    this.textoPausa.setVisible(false); // la pausa la anuncian el menú de pausa y el HUD ("· pausa")
    const fps = this.scene.get('HUDGeneral')?.txtFps;
    if (fps?.visible) fps.setText(`FPS: ${Math.round(this.game.loop.actualFps)}   t simulación: ${r.ahora.toFixed(1)} s`);
  }

  /** Sonidos cortos: disparo de transición, falla, reparación, botón bloqueado y deadlock (el del logro suena al ganarlo). */
  _sonar(e) {
    const s = this.sonidos;
    if (e.tipo === 'disparo') s.disparo();
    else if (e.tipo === 'automata' && e.evento === 'falla_husillo') s.falla();
    else if (e.tipo === 'reparacion' && e.valida) s.reparacion();
    else if (e.tipo === 'rechazo' && e.motivo === 'supervisor') s.bloqueado();
    else if (e.tipo === 'deadlock') s.deadlock();
    else if (e.tipo === 'automata' && e.evento === 'fin_fresado') s.ding();
    // Fase 2 (guía 5.7.7): cambios de estado peligrosos de la herramienta y cambio de herramienta.
    else if (e.tipo === 'markov' && e.hacia === 'Alerta_Vibracion' && e.desde !== 'Alerta_Vibracion') s.alerta();
    else if (e.tipo === 'markov' && e.hacia === 'Ruptura') s.ruptura();
    else if (e.tipo === 'preventivo') s.cambioHerramienta();
    else if (e.tipo === 'finTurno' && !this.partida.tutorial) (e.resultado === 'victoria' ? s.fanfarria() : s.derrota());
  }

  // ---- Acciones de entrada ----

  _conectarAcciones() {
    const e = this.entrada;
    const hud = () => this.scene.get('HUDMaquina');
    const inspector = () => this.scene.get('Inspector');

    // P y el botón de pausa abren o cierran el menú de pausa (que detiene el reloj mientras está abierto).
    e.on(ACCIONES.PAUSA, () => {
      // El Inspector pausa por su cuenta y tras un deadlock o el fin del turno la simulación queda detenida.
      if (this.celda.deadlock || this.celda.terminado || this.scene.get('Inspector').abierto || this.scene.get('HUDGeneral')?.enCuenta) return;
      if (this.scene.get('Presentacion')?.abierto) return; // durante la presentación del tutorial, Espacio avanza
      const menu = this.scene.get('MenuPausa');
      if (menu.scene.isActive()) menu.cerrar();
      else if (!this.scene.get('Ayuda').scene.isActive()) this.scene.launch('MenuPausa');
    });
    // ? abre o cierra la ayuda (con la simulación en pausa mientras está abierta).
    const alternarAyuda = () => {
      const ayuda = this.scene.get('Ayuda');
      if (ayuda.scene.isActive()) ayuda.cerrar();
      else if (this.scene.get('HUDGeneral')?.enCuenta || this.scene.get('Presentacion')?.abierto) return; // ni en la cuenta ni en la presentación
      else if (!this.scene.get('Inspector').abierto && !this.celda.deadlock && !this.celda.terminado) this.scene.launch('Ayuda', {});
      else if (this.celda.deadlock || this.celda.terminado) this.scene.launch('Ayuda', {}); // la simulación ya está detenida
    };
    e.on(ACCIONES.AYUDA, alternarAyuda);
    this.events.on('ayuda', alternarAyuda);
    e.on(ACCIONES.VELOCIDAD, ({ valor }) => this.reloj.cambiarVelocidad(valor));
    // Barra de control: cada tecla (Q, W, R, A, S, D, F, G, Z, X, C, V) dispara UN evento del autómata, igual que su botón.
    e.on(ACCIONES.CONTROL, ({ id, letra }) => {
      // Con la consola de reparación abierta, H, C, T y R son símbolos de la palabra (C no es «Volver» ni R «Reparar»).
      if (letra && 'hctr'.includes(letra) && hud().consolaAbierta) return;
      this.scene.get('HUDGeneral')?.pulsarControl?.(id);
    });
    e.on(ACCIONES.PESTANA, () => {
      if (hud().abierto) hud().alternarPestana();
    });
    e.on(ACCIONES.FPS, () => {
      const fps = this.scene.get('HUDGeneral')?.txtFps;
      fps?.setVisible(!fps.visible);
    });
    e.on(ACCIONES.DEMO, () => {
      if (!this.partida.tutorial) this.piloto.alternar();
    });
    // Solo en desarrollo (npm run dev): fuerza una falla_husillo para probar la consola de reparación.
    e.on(ACCIONES.FORZAR_FALLA, () => {
      if (!import.meta.env?.DEV) return;
      if (!this.celda.forzarFalla()) this.scene.get('HUDGeneral').alertas?.avisar('Tecla F3: no hay ninguna CNC fresando.', 'espera');
    });
    e.on(ACCIONES.INSPECTOR, () => {
      if (!this.celda.terminado && !this.scene.get('HUDGeneral')?.enCuenta) inspector().alternar?.();
    });
    e.on(ACCIONES.PANTALLA_COMPLETA, () => alternarPantallaCompleta());
    // Fase 2 (guía 5.6): M abre o cierra el panel de Markov (no pausa) y E exporta el Event Log.
    e.on(ACCIONES.PANEL_MARKOV, () => {
      const panel = this.scene.get('PanelMarkov');
      if (panel.abierto) return panel.cerrar();
      this.abrirPanelMarkov();
    });
    e.on(ACCIONES.LISTA_LOG, () => {
      // Sección 5.7.5: lista de los últimos eventos del log (decisión F2-6).
      this.scene.get('HUDGeneral')?.alternarListaLog?.();
    });
    e.on(ACCIONES.EXPORTAR_LOG, () => {
      // Sección 5.7.6: menú CSV / XES / «Solo casos cerrados» (la descarga la cuenta HUDGeneral.exportarLog).
      this.scene.get('HUDGeneral')?.alternarMenuExportar?.();
    });
    e.on(ACCIONES.SILENCIO, () => {
      // N o el botón del altavoz. Al volver a activar el sonido suena un clic para confirmarlo.
      if (!this.sonidos.alternarSilencio()) this.sonidos.clic();
    });
    e.on(ACCIONES.RED_PETRI, () => {
      // Tecla B o botón «Red» (R es «Reparar» y, con la consola abierta, el comando de reset).
      this.vistaRed.alternar();
    });
    // Tecla O (GDD 19.13): Modo juego <-> Modo análisis. Solo cambia lo que se ve.
    e.on(ACCIONES.MODO_VISTA, () => this.alternarModoVista());
    e.on(ACCIONES.MAPA_CALOR, () => {
      // Con la consola de reparación abierta, H es una letra de la palabra (H C T C R): no abre el mapa.
      if (hud().consolaAbierta) return;
      this.mapaCalor.alternar();
    });
    e.on(ACCIONES.CERRAR, () => {
      // Esc cierra primero la ayuda, luego el menú de pausa y por último los paneles.
      const ayuda = this.scene.get('Ayuda');
      const menu = this.scene.get('MenuPausa');
      if (ayuda.scene.isActive()) return ayuda.cerrar();
      if (menu.scene.isActive()) return menu.cerrar();
      if (this.scene.get('PanelMarkov').abierto) return this.scene.get('PanelMarkov').cerrar();
      if (this.scene.get('HUDGeneral')?.menuExportarAbierto) return this.scene.get('HUDGeneral').alternarMenuExportar();
      if (this.scene.get('HUDGeneral')?.listaLogAbierta) return this.scene.get('HUDGeneral').alternarListaLog();
      if (inspector().cerrarFicha?.()) return; // Esc con la ficha de un logro abierta: cierra solo la ficha
      hud().cerrar?.();
      inspector().cerrar?.();
    });
    e.on(ACCIONES.SOLICITAR_EVENTO, (datos) => {
      // Todavía no hay modelo formal: solo se registra la solicitud.
      console.debug('[entrada] solicitarEvento', datos);
    });

    // Pasar el mouse sobre una máquina la ilumina.
    e.on(ACCIONES.PUNTERO, ({ x, y }) => {
      const mundo = this.cameras.main.getWorldPoint(x * RES, y * RES);
      let sobreAlguna = false;
      const bajo = this._entidadEn(mundo.x, mundo.y);
      const hud0 = this.scene.get('HUDGeneral');
      const sobre = bajo && !this._bajoPanel(x, y) ? bajo : null;
      // Modo análisis: la frase de siempre abajo; Modo juego: la etiqueta sobre la máquina (sección 19.16, punto E).
      if (hud0) hud0.sobreMaquina = sobre && this.enAnalisis ? DESCRIPCION_MAQUINA[sobre.id] ?? null : null;
      this._sobreId = sobre?.id ?? null;
      this.etiquetas.mover(mundo.x, mundo.y, this._bajoPanel(x, y) || !!bajo);
      for (const m of this.entidades) {
        const dentro = !this._bajoPanel(x, y) && m === bajo;
        if (dentro !== m.hover) {
          m.hover = dentro;
          m.sucia = true;
        }
        sobreAlguna = sobreAlguna || dentro;
      }
      this.input.setDefaultCursor(sobreAlguna ? 'pointer' : 'default');
    });

    // Clic o toque: abre el HUD de la máquina bajo el puntero.
    e.on(ACCIONES.SELECCIONAR, ({ x, y, derecho }) => {
      if (this._bajoPanel(x, y)) return;
      const mundo = this.cameras.main.getWorldPoint(x * RES, y * RES);
      const m = this._entidadEn(mundo.x, mundo.y);
      // Fase 2: clic derecho sobre una CNC abre el panel de Markov con la cadena de su herramienta.
      if (derecho) {
        if (m?.id.startsWith('CNC')) this.abrirPanelMarkov(m.id);
        return;
      }
      if (m) this.scene.get('PanelMarkov').cerrar?.(); // el panel de la máquina ocuparía el mismo sitio
      if (!m) this.etiquetas.tocar(mundo.x, mundo.y); // toque sobre un lugar: muestra su etiqueta unos segundos
      else this.scene.get('HUDGeneral')?.explicar?.(this.enAnalisis ? DESCRIPCION_MAQUINA[m.id] : this._textoEtiqueta(m.id)); // toque: su frase unos segundos
      if (m) this.sonidos.clic();
      if (m) hud().abrir?.(m.id, m.nombre);
      else hud().cerrar?.();
    });

    // Cámara: arrastre y rueda o pellizco.
    e.on(ACCIONES.ARRASTRE, ({ dx, dy }) => {
      const v = this.vista;
      v.sx = Phaser.Math.Clamp(v.sx - dx / v.zoom, -DESPLAZAMIENTO_MAX, DESPLAZAMIENTO_MAX);
      v.sy = Phaser.Math.Clamp(v.sy - dy / v.zoom, -DESPLAZAMIENTO_MAX, DESPLAZAMIENTO_MAX);
      this._aplicarVista();
    });
    e.on(ACCIONES.ZOOM, ({ factor }) => {
      this.vista.zoom = Phaser.Math.Clamp(this.vista.zoom * factor, ZOOM_MIN, ZOOM_MAX);
      this._aplicarVista();
    });
  }

  /** ¿El juego acepta controles ahora? No durante la cuenta inicial, la pausa, la ayuda, el inspector, el interbloqueo ni tras el fin del turno. */
  juegoActivo() {
    const c = this.celda;
    if (c.terminado || c.deadlock || this.scene.get('HUDGeneral')?.enCuenta || this.scene.get('Presentacion')?.abierto) return false;
    return !['Ayuda', 'MenuPausa'].some((k) => this.scene.get(k).scene.isActive()) && !this.scene.get('Inspector').abierto;
  }

  /**
   * Un control de la barra (o de la pestaña «Acciones»): pide a la Celda UN evento del autómata. «Reparar» no dispara nada:
   * abre el panel de la CNC con la consola H C T C R.
   * @returns {object|null} resultado de ejecutar el verbo, o null si ahora no se aceptan controles.
   */
  /** Abre el panel de Markov (Fase 2), opcionalmente en la cadena de una CNC. No pausa la simulación. */
  abrirPanelMarkov(cnc) {
    const panel = this.scene.get('PanelMarkov');
    if (!this.celda.herramientas) return;
    if (panel.abierto) return cnc ? panel.elegirCNC(cnc) : undefined;
    if (this.celda.terminado || this.scene.get('HUDGeneral')?.enCuenta || this.scene.get('Inspector').abierto) return;
    this.scene.get('HUDMaquina').cerrar?.();
    this.scene.launch('PanelMarkov', cnc ? { cnc } : {});
  }

  pulsarControl(id, contexto = {}) {
    if (!this.juegoActivo()) return null;
    const r = ejecutar(this.celda, id, contexto);
    this.sonidos.clic();
    if (r.reparar) {
      const m = this.entidades.find((q) => q.id === r.reparar);
      this.scene.get('HUDMaquina').abrir(m.id, m.nombre, { consola: true });
    }
    return r;
  }

  /** Texto de la etiqueta de Modo juego de una máquina (también al tocarla). */
  _textoEtiqueta(id) {
    const c = this.celda;
    return etiquetaMaquina(id, { estado: c.estado(id), herramienta: id.startsWith('CNC') ? c.herramientas?.estado(id) : undefined });
  }

  /**
   * Caja (en el mundo) de lo importante de la fábrica: las máquinas con sus nombres, el recorrido de los carritos y un margen para
   * las burbujas. Es lo que debe seguir a la vista con el panel de una máquina abierto (sección 19.18).
   */
  cajaFabrica() {
    const xs = [];
    const ys = [];
    const sumar = (x, y) => { xs.push(x); ys.push(y); };
    for (const e of this.entidades) if (!e.id.startsWith('AGV')) for (const p of e.silueta) sumar(p.x, p.y);
    for (const ruta of Object.values(RUTAS_AGV)) for (const [cx, cy] of ruta) { const p = aPantalla(cx, cy, 0); sumar(p.x - 34, p.y + 18); sumar(p.x + 34, p.y - 44); }
    for (const id of ['CNC1', 'CNC2', 'BRAZO', 'MESA', 'AGV1', 'AGV2']) {
      const c = this.rotulos?.caja(id);
      if (c) { sumar(c.x, c.y); sumar(c.x + c.ancho, c.y + c.alto); }
    }
    const m = 18;
    const x0 = Math.min(...xs) - m;
    const y0 = Math.min(...ys) - m - 22; // las burbujas salen por arriba
    return { x: x0, y: y0, ancho: Math.max(...xs) + m - x0, alto: Math.max(...ys) + m - y0 };
  }

  /**
   * Panel de una máquina abierto: la cámara se corre (y se aleja si hace falta) para que la fábrica completa quepa en la parte
   * libre de la pantalla (a la izquierda del panel lateral, o arriba del de abajo). Guarda la vista para devolverla al cerrar.
   */
  enfocarPanel(lado) {
    // Si la cámara todavía vuelve de un panel anterior, lo que se guarda es adonde iba (no un punto a medio camino).
    if (!this._vistaAntesPanel) this._vistaAntesPanel = { ...(this._volviendo ?? this.vista) };
    this._volviendo = null;
    const libre = VISTA_CON_PANEL[lado];
    const c = this.cajaFabrica();
    const zoom = Math.min(this._vistaAntesPanel.zoom, libre.ancho / c.ancho, libre.alto / c.alto);
    // pantalla = (mundo − s − centro)·zoom + centro  →  s = mundo − centro − (pantalla − centro)/zoom
    const sx = c.x + c.ancho / 2 - ANCHO / 2 - (libre.x + libre.ancho / 2 - ANCHO / 2) / zoom;
    const sy = c.y + c.alto / 2 - 270 - (libre.y + libre.alto / 2 - 270) / zoom;
    this._moverVista({ zoom, sx, sy });
  }

  /** Panel cerrado: la cámara vuelve a donde estaba. */
  soltarPanel() {
    if (!this._vistaAntesPanel) return;
    const v = this._vistaAntesPanel;
    this._vistaAntesPanel = null;
    this._volviendo = v;
    this._moverVista(v, () => { this._volviendo = null; });
  }

  /** Lleva la vista a otra (zoom y desplazamiento) con un tween corto. */
  _moverVista(hasta, alTerminar) {
    this._tweenVista?.remove();
    const desde = { ...this.vista };
    this._tweenVista = this.tweens.addCounter({
      from: 0, to: 1, duration: 260, ease: 'Cubic.easeOut',
      onUpdate: (tw) => {
        const k = tw.getValue();
        for (const q of ['zoom', 'sx', 'sy']) this.vista[q] = desde[q] + (hasta[q] - desde[q]) * k;
        this._aplicarVista();
      },
      onComplete: () => alTerminar?.(),
    });
  }

  /** Pasa la vista lógica (zoom en torno al centro de 960x540) a la cámara de alta resolución (origen arriba a la izquierda). */
  _aplicarVista() {
    const { zoom, sx, sy } = this.vista;
    const cam = this.cameras.main;
    cam.setZoom(zoom * RES);
    cam.setScroll(sx + ANCHO / 2 - ANCHO / 2 / zoom, sy + 270 - 270 / zoom);
  }

  /** Posición en la pantalla lógica (960x540) de un punto del mundo. */
  aPantallaLogica(x, y) {
    const { zoom, sx, sy } = this.vista;
    return { x: (x - sx - ANCHO / 2) * zoom + ANCHO / 2, y: (y - sy - 270) * zoom + 270 };
  }

  /** La entidad bajo un punto del mundo (la de adelante si se solapan), o undefined. */
  _entidadEn(x, y) {
    return this.entidades
      .filter((e) => puntoEnPoligono(x, y, e.silueta))
      .sort((a, b) => b.cuerpo.depth - a.cuerpo.depth)[0];
  }

  /** Verdadero si el punto cae sobre un panel superpuesto abierto (el clic no llega a la planta). */
  _bajoPanel(x, y) {
    return ['Presentacion', 'Ayuda', 'MenuPausa', 'HUDMaquina', 'Inspector', 'HUDGeneral', 'PanelMarkov', 'Tutorial', 'GameOver', 'Resultados'].some((c) => this.scene.get(c)?.contiene?.(x, y));
  }
}
