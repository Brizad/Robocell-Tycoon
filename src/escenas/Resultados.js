// Resultados del turno (GDD, secciones 4.3 y 11): piezas, fallas reparadas, intentos bloqueados, pedidos vencidos,
// deadlocks evitados y puntaje. Botón "Siguiente turno" si se ganó, "Reintentar" si se perdió y, tras ganar el
// turno 3, la pantalla de victoria de la partida. Es una escena superpuesta: la simulación ya está detenida.
// Fase 2 (guía 5.7.7): columna derecha con los casos cerrados, el tiempo medio de ciclo, las frecuencias de cada estado de la
// herramienta frente a π y botones para exportar el log; los 10 logros (L7 a L10 incluidos).
// Vida de videojuego (sección 19.15): las estrellas entran una por una con sonido; al ganar, confeti y la Ing. Rocío feliz
// felicita; al perder, Rocío preocupada da un consejo según lo que más falló. Tras ganar el turno 3, «Ver el final» abre la
// pantalla final. Esc salta las animaciones.
// Ranking público: al final de la partida (victoria del turno 3 o un turno perdido; nunca en el tutorial) aparece «🌍 Publicar mi
// puntaje», solo si el ranking responde. Solo se publica si el jugador lo pulsa (apodo editable, una vez por partida).

import { COLORES, TEXTO_HEX, ANCHO, TURNOS, COLORES_HERRAMIENTA } from '../config.js';
import { LOGROS_TODOS as LOGROS } from '../sed/logros.js';
import { Partida } from '../sed/partida.js';
import { camaraLogica } from './camara.js';
import { Siglas, HERRAMIENTA_JUEGO } from '../nombres.js';
import { estrellas, felicitacion, consejoDerrota } from '../textos.js';
import { retrato, globo, confeti } from './personaje.js';
import { resaltable } from './resaltar.js';
import { fichaLogro, publicarPuntaje } from './ventanas.js';
import { ranking, limpiarApodo, apodoSugerido, idPartidaAleatorio, datosPublicacion } from '../rankingPublico.js';
import { datosJugador } from '../guardado.js';

const PANEL = { ancho: 920, alto: 494 };
const IZQ = 600; // ancho de la columna de la Fase 1; a la derecha, la de la Fase 2
const num = (x, d = 3) => x.toFixed(d).replace('.', ',');

export class Resultados extends Phaser.Scene {
  constructor() {
    super('Resultados');
  }

  create() {
    camaraLogica(this);
    // Guía 5.8: transición de barrido (wipe) de izquierda a derecha al abrir Resultados.
    const cortina = this.add.rectangle(0, 0, ANCHO, 540, COLORES.panel).setOrigin(0).setDepth(1000);
    this.cortina = cortina;
    this.tweens.add({ targets: cortina, x: ANCHO, duration: 450, ease: 'Cubic.easeInOut', onComplete: () => cortina.destroy() });
    this.sonidos = this.registry.get('sonidos');
    const planta = this.scene.get('Planta');
    this.planta = planta;
    this.abierto = true;
    const partida = planta.partida;
    const celda = planta.celda;
    const r = celda.resumen();
    const victoria = r.resultado === 'victoria';
    const final = victoria && partida.esUltimo;
    const x0 = (ANCHO - PANEL.ancho) / 2;
    const y0 = 23;

    const velo = this.add.rectangle(0, 0, ANCHO, 540, 0x000000, 0.6).setOrigin(0).setInteractive();
    velo.on('pointerup', () => {});
    const marco = this.add.graphics();
    marco.fillStyle(COLORES.panel, 0.98);
    marco.fillRect(x0, y0, PANEL.ancho, PANEL.alto);
    marco.lineStyle(3, victoria ? COLORES.operacion : COLORES.fallo, 1);
    marco.strokeRect(x0, y0, PANEL.ancho, PANEL.alto);

    const texto = (x, y, t, estilo = {}) =>
      this.add.text(x0 + x, y0 + y, t, { fontFamily: 'Arial', fontSize: '13px', color: TEXTO_HEX.texto, ...estilo });

    const titulo = final
      ? '¡Victoria de la partida!'
      : victoria
        ? `Turno ${partida.turno + 1} ganado`
        : celda.deadlock
          ? `Turno ${partida.turno + 1} perdido`
          : `Turno ${partida.turno + 1} perdido: se acabó el tiempo`;
    texto(20, 14, titulo, { fontSize: '24px', fontStyle: 'bold', color: victoria ? TEXTO_HEX.operacion : TEXTO_HEX.fallo });
    // Estrellas del turno (1 a 3 según las piezas sobre la meta): entran una por una con un rebote y un sonido.
    const n = estrellas(r);
    this.estrellasG = [];
    for (let i = 0; i < 3; i++) {
      const g = this.add.graphics({ x: x0 + IZQ - 130 + i * 44, y: y0 + 34 });
      const puntos = [];
      for (let k = 0; k < 10; k++) {
        const ang = (-90 + k * 36) * (Math.PI / 180);
        const radio = k % 2 === 0 ? 18 : 8;
        puntos.push({ x: Math.cos(ang) * radio, y: Math.sin(ang) * radio });
      }
      g.fillStyle(i < n ? COLORES.celda : COLORES.banda, i < n ? 1 : 0.5);
      g.fillPoints(puntos, true);
      g.lineStyle(1.5, COLORES.texto, i < n ? 0.9 : 0.3);
      g.strokePoints(puntos, true);
      if (i < n) {
        g.setScale(0);
        this.estrellasG.push(g);
        this.tweens.add({ targets: g, scale: 1, delay: 450 + i * 380, duration: 380, ease: 'Back.easeOut', onStart: () => this.sonidos?.estrella(i) });
      }
    }
    // Resumen de la meta; la frase la dice la Ing. Rocío (arriba a la derecha).
    texto(20, 50, victoria ? `Meta cumplida: ${r.piezas} de ${r.meta} piezas en ${Math.round(r.tiempo)} s.` : `Meta: ${r.piezas} de ${r.meta} piezas en ${Math.round(r.tiempo)} s.`, { fontSize: '13px', color: '#8794a3' });
    this._rocio(r, victoria, final, x0, y0);
    if (victoria) this.time.delayedCall(350, () => { this.confeti = confeti(this, { cantidad: final ? 90 : 60 }); });
    this.input.keyboard?.on('keydown-ESC', () => this._saltarAnimaciones());

    const filas = [
      ['Piezas descargadas', `${r.piezas} / ${r.meta}`],
      ['Fallas reparadas', `${r.fallasReparadas} de ${r.fallas}`],
      ['Intentos bloqueados por el supervisor', String(r.intentosBloqueados)],
      ['Entregas de metal perdidas', String(r.pedidosVencidos)],
      ['Deadlocks evitados (radar de amarillo a verde)', String(r.deadlocksEvitados)],
      ['Deadlocks sufridos', String(r.deadlocks)],
      ['Entregas de metal recibidas', String(r.ciclosAGV)],
      ['Puntaje de este turno', `${r.puntajeTurno >= 0 ? '+' : ''}${r.puntajeTurno}`],
      ['Puntaje total', String(r.puntaje)],
    ];
    filas.forEach(([nombre, valor], i) => {
      const y = 84 + i * 22;
      const destacado = i >= filas.length - 2;
      texto(24, y, nombre, { fontStyle: destacado ? 'bold' : 'normal' });
      texto(IZQ - 24, y, valor, { fontStyle: 'bold', fontSize: destacado ? '15px' : '13px' }).setOrigin(1, 0);
    });

    this._columnaFase2(texto, x0, y0);

    // Logros: los 10, con los ganados en este turno resaltados. Cada uno es clicable y abre su ficha.
    const nuevos = planta.logrosDelTurno ?? [];
    const progreso = Object.fromEntries((planta.logros?.progreso?.(true) ?? []).map((p) => [p.id, p.texto]));
    const guardados = datosJugador(planta.jugador).logros;
    const tieneLogro = (id) => partida.logros.ganados.has(id) || id in guardados;
    texto(24, 286, `Logros de ${planta.jugador} (${LOGROS.filter((l) => tieneLogro(l.id)).length} de ${LOGROS.length}) · toca uno para ver su ficha`, { fontStyle: 'bold', color: TEXTO_HEX.espera });
    LOGROS.forEach((l, i) => {
      const ganado = tieneLogro(l.id);
      const nuevo = nuevos.includes(l.id);
      const x = 20 + (i % 2) * 284;
      const y = 306 + Math.floor(i / 2) * 25;
      const zona = resaltable(this.add.rectangle(x0 + x, y0 + y, 278, 23, ganado ? 0x3a2f10 : 0x0d1117).setOrigin(0).setInteractive({ useHandCursor: true }), [1, ganado ? 0xd4af37 : COLORES.banda, 0.8]);
      zona.on('pointerup', () => {
        if (this._ficha) return;
        this._ficha = fichaLogro(this, l, { ganado, fecha: guardados[l.id], progreso: progreso[l.id], alCerrar: () => { this._ficha = null; } });
      });
      texto(x + 8, y + 5, `${ganado ? '★' : '☆'} ${l.nombre}${nuevo ? '  (nuevo)' : ''}`, {
        fontSize: '12px', color: ganado ? '#d4af37' : '#8794a3', fontStyle: nuevo ? 'bold' : 'normal',
      });
    });

    // Botones.
    const boton = (x, ancho, etiqueta, color, accion) => {
      const rect = resaltable(this.add.rectangle(x0 + x, y0 + 440, ancho, 46, color).setOrigin(0).setInteractive({ useHandCursor: true }));
      this.add.text(x0 + x + ancho / 2, y0 + 463, etiqueta, { fontFamily: 'Arial', fontSize: '14px', fontStyle: 'bold', color: TEXTO_HEX.texto }).setOrigin(0.5);
      rect.on('pointerup', accion);
    };
    if (final) boton(20, 270, '¡Ver el final!', COLORES.operacion, () => this._final(r));
    else if (victoria) boton(20, 270, `Siguiente turno (${partida.turno + 2} de ${TURNOS.length})`, COLORES.operacion, () => {
      partida.siguienteTurno();
      this._reiniciar(false);
    });
    else boton(20, 270, 'Reintentar', COLORES.mantenimiento, () => this._reiniciar(false));
    if (!victoria) boton(300, 300, 'Reiniciar la partida', COLORES.banda, () => this._reiniciar(true));
    if (!partida.tutorial && (final || !victoria)) this._botonPublicar(x0, y0, partida, r);
  }

  /** «🌍 Publicar mi puntaje» abajo a la derecha (bajo los botones del log). Oculto hasta que el ranking responda. */
  _botonPublicar(x0, y0, partida, r) {
    const X = x0 + IZQ + 10;
    const Y = y0 + 440;
    const W = PANEL.ancho - IZQ - 26;
    const H = 46;
    const c = this.add.container(0, 0).setVisible(false);
    const rect = resaltable(this.add.rectangle(X, Y, W, H, 0xd4af37).setOrigin(0).setInteractive({ useHandCursor: true }));
    const t1 = this.add.text(X + W / 2, Y + 15, '🌍 Publicar mi puntaje', { fontFamily: 'Arial', fontSize: '15px', fontStyle: 'bold', color: '#1a1206' }).setOrigin(0.5);
    const t2 = this.add.text(X + W / 2, Y + 34, 'Tu apodo y tu puntaje serán públicos', { fontFamily: 'Arial', fontSize: '10px', color: '#3a2f10' }).setOrigin(0.5);
    c.add([rect, t1, t2]);
    this.botonPublicar = { contenedor: c, rect, texto: t1, nota: t2 };
    const marcar = (pub) => {
      t1.setText(`🌍 Publicado · puesto ${pub.puesto}`).setColor('#ffc12e');
      t2.setText(`como «${pub.apodo}»`).setColor('#d4af37');
      rect.setFillStyle(0x3a2f10).disableInteractive();
    };
    if (partida.publicacion) marcar(partida.publicacion); // ya se publicó esta partida (por ejemplo, antes de reintentar)
    rect.on('pointerup', () => this._abrirPublicar(partida, r, marcar));
    ranking.cargar().then(() => {
      if (this.abierto && c.active) c.setVisible(ranking.disponible === true);
    });
  }

  _abrirPublicar(partida, r, marcar) {
    if (this._ficha || this.ventanaRanking || partida.publicacion) return;
    partida.idRanking ??= idPartidaAleatorio(); // una sola publicación por partida (el servidor rechaza el mismo id)
    this.ventanaRanking = publicarPuntaje(this, {
      inicial: ranking.apodosPropios()[0] ?? apodoSugerido(this.planta.jugador),
      puntaje: r.puntaje,
      turno: partida.turno + 1,
      limpiar: limpiarApodo,
      enviar: (apodo) => ranking.publicar(datosPublicacion(partida, r, apodo)),
      alPublicar: (res, apodo) => {
        partida.publicacion = { puesto: res.puesto, apodo };
        marcar(partida.publicacion);
      },
      alCerrar: () => { this.ventanaRanking = null; },
    });
  }

  /** Columna de la Fase 2: Event Log de la partida, herramientas del turno y frecuencias frente a π. */
  _columnaFase2(texto, x0, y0) {
    const planta = this.planta;
    const h = planta.celda.herramientas;
    const reg = planta.registrador;
    const X = IZQ + 10;
    const g = this.add.graphics();
    g.lineStyle(1, COLORES.banda, 1).lineBetween(x0 + IZQ, y0 + 84, x0 + IZQ, y0 + 424);
    texto(X, 84, 'Fase 2 · Herramientas y Event Log', { fontStyle: 'bold', color: TEXTO_HEX.espera });
    if (!h || !reg) {
      texto(X, 108, 'Sin cadena de Markov en esta partida.', { color: '#8794a3' });
      return;
    }
    const ciclos = reg.tiemposDeCiclo();
    const medio = ciclos.length ? ciclos.reduce((s, c) => s + c.ciclo, 0) / ciclos.length : 0;
    const r = reg.resumen;
    const c = h.contadores;
    const filas = [
      ['Casos cerrados (partida)', `${r.cerrados}`],
      ['Casos abiertos o incompletos', `${reg.casos.length - r.cerrados}`],
      ['Tiempo medio de ciclo', ciclos.length ? `${num(medio, 1)} s` : '—'],
      ['Eventos del log', `${r.eventos}`],
      [this.planta.enAnalisis ? 'Rupturas de herramienta' : 'Herramientas rotas', `${c.rupturas}`],
      ['Cambios preventivos', `${c.preventivos}`],
      ['Repuestos: comprados · emergencias', `${c.comprados} · ${c.emergencias}`],
    ];
    filas.forEach(([n, v], i) => {
      texto(X, 106 + i * 19, n, { fontSize: '12px' });
      texto(PANEL.ancho - 16, 106 + i * 19, v, { fontSize: '12px', fontStyle: 'bold' }).setOrigin(1, 0);
    });
    // Frecuencia observada de cada estado (las 2 CNC, toda la partida) frente a π.
    const f = h.frecuencias();
    const pi = h.cadenas[h.cncs[0]].estacionaria();
    texto(X, 246, `Frecuencia observada frente a π (${f.total} pasos)`, { fontSize: '12px', fontStyle: 'bold' });
    const escala = 150 / 0.6;
    const barras = this.add.graphics();
    h.json.estados.forEach((e, j) => {
      const y = y0 + 266 + j * 26;
      const bx = x0 + X + 92;
      // Modo juego: Nueva, Gastada, Vibra, Rota (sección 19.16); Modo análisis: el estado de la cadena.
      const nombreEstado = this.planta.enAnalisis ? e.replace('_', ' ').replace('Vibracion', 'vibración') : HERRAMIENTA_JUEGO[e] ?? e;
      texto(X, 266 + j * 26 + 3, nombreEstado, { fontSize: '10px', color: '#8794a3' });
      barras.fillStyle(COLORES_HERRAMIENTA[e], 1).fillRect(bx, y + 2, Math.min(150, f.frecuencias[j] * escala), 9);
      barras.lineStyle(1, COLORES.texto, 0.9).strokeRect(bx, y + 12, Math.min(150, pi[j] * escala), 5);
      texto(X + 92 + 156, 266 + j * 26 + 1, `${num(f.frecuencias[j])} / ${num(pi[j])}`, { fontSize: '10px' });
    });
    texto(X, 372, 'Barra llena: observado · borde: π', { fontSize: '9px', color: '#8794a3' });
    // Exportar el log de la partida (mismo menú que la tecla E).
    const hud = this.planta.scene.get('HUDGeneral');
    [['csv', 'Exportar CSV'], ['xes', 'Exportar XES']].forEach(([formato, etiqueta], i) => {
      const bx = x0 + X + i * 146;
      const rect = resaltable(this.add.rectangle(bx, y0 + 384, 138, 44, COLORES.mantenimiento).setOrigin(0).setInteractive({ useHandCursor: true }));
      this.add.text(bx + 69, y0 + 406, etiqueta, { fontFamily: 'Arial', fontSize: '13px', fontStyle: 'bold', color: TEXTO_HEX.texto }).setOrigin(0.5);
      rect.on('pointerup', () => { this.ultimaExportacion = hud?.exportarLog(formato); });
    });
  }

  /** Rocío arriba a la derecha (sobre la columna de la Fase 2): feliz si se ganó, preocupada con un consejo si se perdió. */
  _rocio(r, victoria, final, x0, y0) {
    const rupturas = this.planta.celda.herramientas?.contadores?.rupturas ?? 0;
    const frase = new Siglas().texto(victoria ? felicitacion(r, this.planta.jugador, final) : consejoDerrota(r, rupturas).texto); // nombres sencillos (19.16)
    this.fraseRocio = frase;
    const X = x0 + IZQ + 14;
    const foto = retrato(this, X, y0 + 10, 64, victoria ? 'feliz' : 'preocupada');
    const g = globo(this, X + foto.ancho + 12, y0 + 10, PANEL.ancho - IZQ - 14 - foto.ancho - 12 - 12, 64, { borde: victoria ? COLORES.operacion : COLORES.espera, tamano: 12 });
    g.texto.setText(frase);
    this.rocio = this.add.container(0, 0, [foto, g]);
    this.rocio.setAlpha(0).setY(-12);
    this.tweens.add({ targets: this.rocio, alpha: 1, y: 0, delay: 500, duration: 350, ease: 'Back.easeOut' });
  }

  /** Esc: todo queda en su sitio de inmediato (cortina, estrellas, Rocío y confeti). */
  _saltarAnimaciones() {
    for (const o of [this.cortina, ...(this.estrellasG ?? []), this.rocio]) if (o) this.tweens.killTweensOf(o);
    this.cortina?.destroy();
    for (const g of this.estrellasG ?? []) g.setScale(1);
    this.rocio?.setAlpha(1).setY(0);
    this.confeti?.destroy();
    this.confeti = null;
  }

  /** Tras ganar el turno 3: pantalla final «¡Turno completo!» con los créditos (la planta se cierra). */
  _final(r) {
    if (!this.abierto) return;
    this.abierto = false;
    const datos = { puntaje: r.puntaje, jugador: this.planta.jugador };
    this.cameras.main.fadeOut(300, 22, 27, 34);
    this.cameras.main.once('camerafadeoutcomplete', () => this.planta.scene.start('Final', datos));
  }

  /** Bloquea todos los clics de abajo mientras la pantalla está abierta. */
  contiene() {
    return this.abierto;
  }

  /** Vuelve a crear la planta: con el turno que dejó la Partida, o con una Partida nueva. */
  _reiniciar(partidaNueva) {
    if (partidaNueva) this.registry.set('partida', new Partida());
    this.abierto = false;
    // Fundido de salida y luego se vuelve a crear la planta (que entra con un fundido).
    this.cameras.main.fadeOut(250, 22, 27, 34);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.stop('Resultados');
      this.planta.scene.restart();
    });
  }
}
