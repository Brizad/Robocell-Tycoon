// Ventanas dentro del juego (docs/GDD.md, sección 18.21): ficha de un logro, confirmación y campo para el nombre del jugador.
// No se usan alert, confirm ni prompt del navegador. Todas son contenedores de Phaser con un velo que no deja pasar los clics.

import { COLORES, TEXTO_HEX, ANCHO, ALTO, RES } from '../config.js';
import { resaltable } from './resaltar.js';
import { fechaCorta, MAX_NOMBRE } from '../guardado.js';

const PROFUNDIDAD = 500;
const ESTILO = (extra = {}) => ({ fontFamily: 'Arial', fontSize: '13px', color: TEXTO_HEX.texto, ...extra });

/**
 * Ventana base: velo oscuro, marco centrado y botón X. Esc o la X la cierran (si `cerrable`).
 * @returns {{caja:Phaser.GameObjects.Container, x:number, y:number, ancho:number, alto:number, cerrar:()=>void}}
 */
function ventana(escena, ancho, alto, { color = COLORES.banda, cerrable = true, alCerrar, esc = true } = {}) {
  const x = Math.round((ANCHO - ancho) / 2);
  const y = Math.round((ALTO - alto) / 2);
  const caja = escena.add.container(0, 0).setDepth(PROFUNDIDAD);
  const velo = escena.add.rectangle(0, 0, ANCHO, ALTO, 0x000000, 0.65).setOrigin(0).setInteractive();
  const marco = escena.add.graphics();
  marco.fillStyle(COLORES.panel, 1);
  marco.fillRoundedRect(x, y, ancho, alto, 8);
  marco.lineStyle(3, color, 1);
  marco.strokeRoundedRect(x, y, ancho, alto, 8);
  // El marco también atrapa el clic (para que no cierre la ventana al tocar dentro).
  const fondo = escena.add.rectangle(x, y, ancho, alto, 0x000000, 0).setOrigin(0).setInteractive();
  caja.add([velo, marco, fondo]);
  let abierta = true;
  const teclaEsc = () => cerrable && cerrar();
  const cerrar = () => {
    if (!abierta) return;
    abierta = false;
    escena.input.keyboard?.off('keydown-ESC', teclaEsc);
    caja.destroy();
    alCerrar?.();
  };
  if (cerrable) {
    velo.on('pointerup', cerrar);
    const x0 = escena.add.text(x + ancho - 12, y + 8, 'X', ESTILO({ fontSize: '18px', fontStyle: 'bold', padding: { x: 10, y: 6 } })).setOrigin(1, 0).setInteractive({ useHandCursor: true });
    x0.on('pointerover', () => x0.setColor(TEXTO_HEX.espera));
    x0.on('pointerout', () => x0.setColor(TEXTO_HEX.texto));
    x0.on('pointerup', cerrar);
    caja.add(x0);
    if (esc) escena.input.keyboard?.on('keydown-ESC', teclaEsc); // con esc: false, Esc lo atiende la escena
  }
  escena.events.once('shutdown', () => abierta && cerrar());
  return { caja, x, y, ancho, alto, cerrar, abierta: () => abierta };
}

/** Botón rectangular de 44 px de alto (táctil) dentro de una ventana. */
function boton(escena, caja, x, y, ancho, etiqueta, color, accion, alto = 44) {
  const rect = resaltable(escena.add.rectangle(x, y, ancho, alto, color).setOrigin(0).setInteractive({ useHandCursor: true }));
  const t = escena.add.text(x + ancho / 2, y + alto / 2, etiqueta, ESTILO({ fontSize: '14px', fontStyle: 'bold' })).setOrigin(0.5);
  rect.on('pointerup', accion);
  caja.add([rect, t]);
  rect.etiqueta = t;
  return rect;
}

/**
 * Ficha de un logro: nombre, qué significa, cómo se gana (en palabras simples) y si ya está ganado (con fecha) o bloqueado.
 * @param {object} logro Un elemento de LOGROS.
 * @param {{ganado:boolean, fecha?:string, progreso?:string, alCerrar?:()=>void}} estado
 */
export function fichaLogro(escena, logro, { ganado, fecha = '', progreso = '', alCerrar, esc = true } = {}) {
  const v = ventana(escena, 560, 320, { color: ganado ? 0xd4af37 : COLORES.banda, alCerrar, esc });
  const { caja, x, y, ancho } = v;
  // Cada bloque va debajo del anterior (según su alto real): un texto largo nunca se encima con el siguiente.
  let cursor = y + 16;
  const t = (texto, estilo, despues = 4) => {
    const o = escena.add.text(x + 20, cursor, texto, ESTILO({ wordWrap: { width: ancho - 40 }, lineSpacing: 3, ...estilo }));
    caja.add(o);
    cursor += o.height + despues;
    return o;
  };
  t(`${ganado ? '★' : '☆'}  ${logro.nombre}`, { fontSize: '22px', fontStyle: 'bold', color: ganado ? '#d4af37' : TEXTO_HEX.texto }, 12);
  t('Qué significa', { fontSize: '12px', fontStyle: 'bold', color: TEXTO_HEX.espera }, 2);
  t(logro.significa ?? logro.descripcion, { fontSize: '14px' }, 10);
  t('Cómo se gana', { fontSize: '12px', fontStyle: 'bold', color: TEXTO_HEX.espera }, 2);
  t(`${logro.nombre}: ${(logro.comoSeGana ?? logro.descripcion).replace(/^./, (c) => c.toLowerCase())}`, { fontSize: '14px' }, 14);
  const estado = ganado
    ? `Ganado${fecha ? ` el ${fechaCorta(fecha)}` : ''}`
    : `Bloqueado: todavía no lo ganas${progreso ? ` (${progreso})` : ''}`;
  t(estado, { fontSize: '15px', fontStyle: 'bold', color: ganado ? TEXTO_HEX.operacion : '#8794a3' });
  boton(escena, caja, x + ancho / 2 - 70, Math.max(y + 240, cursor + 6), 140, 'Cerrar', COLORES.banda, v.cerrar);
  return v;
}

/** Confirmación dentro del juego (no se usa confirm del navegador). */
export function confirmar(escena, pregunta, alAceptar, { si = 'Sí, borrar', no = 'Cancelar', alCerrar } = {}) {
  const v = ventana(escena, 440, 180, { color: COLORES.fallo, alCerrar });
  const { caja, x, y, ancho } = v;
  caja.add(escena.add.text(x + ancho / 2, y + 50, pregunta, ESTILO({ fontSize: '15px', fontStyle: 'bold', align: 'center', wordWrap: { width: ancho - 60 } })).setOrigin(0.5));
  boton(escena, caja, x + 30, y + 110, 170, si, COLORES.fallo, () => { v.cerrar(); alAceptar(); });
  boton(escena, caja, x + ancho - 200, y + 110, 170, no, COLORES.banda, v.cerrar);
  return v;
}

/**
 * Campo de texto HTML real (para que salga el teclado del celular) colocado sobre un recuadro dibujado en el lienzo; se recoloca
 * al cambiar el tamaño de la ventana. Sus teclas no llegan a los atajos del juego.
 * @returns {{elemento:()=>HTMLInputElement|null, quitar:()=>void}}
 */
function campoTexto(escena, caj, { inicial = '', maxLength = MAX_NOMBRE, etiqueta, id, alEnter, alEscape, alEscribir }) {
  const doc = globalThis.document;
  const lienzo = escena.game.canvas;
  let campo = null;
  function colocar() {
    if (!campo) return;
    const r = lienzo.getBoundingClientRect();
    const k = r.width / (ANCHO * RES) * RES; // píxeles de pantalla por píxel lógico
    Object.assign(campo.style, {
      left: `${r.left + caj.x * k}px`, top: `${r.top + caj.y * k}px`, width: `${caj.ancho * k}px`, height: `${caj.alto * k}px`,
      fontSize: `${Math.max(16, 20 * k)}px`, // 16 px o más: así iOS no hace zoom al enfocar
    });
  }
  const quitar = () => {
    globalThis.removeEventListener?.('resize', colocar);
    campo?.remove();
    campo = null;
  };
  if (doc && lienzo) {
    campo = doc.createElement('input');
    campo.type = 'text';
    campo.maxLength = maxLength;
    campo.value = inicial;
    campo.autocomplete = 'off';
    campo.spellcheck = false;
    campo.setAttribute('aria-label', etiqueta);
    campo.id = id;
    Object.assign(campo.style, {
      position: 'fixed', zIndex: 5, background: 'transparent', border: 'none', outline: 'none', color: '#e6edf3',
      fontFamily: 'Arial, sans-serif', fontWeight: 'bold', padding: '0 10px', margin: 0, userSelect: 'text', webkitUserSelect: 'text',
    });
    // Las teclas del campo no llegan a los atajos del juego (T, C, Enter del título; las teclas de la planta).
    campo.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') alEnter?.();
      if (e.key === 'Escape') alEscape?.();
    });
    campo.addEventListener('keyup', (e) => e.stopPropagation());
    campo.addEventListener('input', () => alEscribir?.());
    doc.body.appendChild(campo);
    colocar();
    globalThis.addEventListener?.('resize', colocar);
    setTimeout(() => campo?.focus(), 50);
  }
  return { elemento: () => campo, quitar };
}

/** Recuadro oscuro con borde donde va un campo de texto. */
function recuadroCampo(escena, caja, caj, color = COLORES.espera) {
  const borde = escena.add.graphics();
  borde.fillStyle(0x0d1117, 1).fillRect(caj.x, caj.y, caj.ancho, caj.alto);
  borde.lineStyle(2, color, 1).strokeRect(caj.x, caj.y, caj.ancho, caj.alto);
  caja.add(borde);
  return borde;
}

/**
 * Pide el nombre del jugador con un campo de texto real (para que salga el teclado del celular), dibujado sobre el lienzo.
 * Máximo 16 caracteres y sin vacío. Enter o «Entrar» aceptan; Esc o la X cancelan solo si `cancelable`.
 * @param {(nombre:string)=>void} alAceptar Recibe el nombre ya validado por `validar`.
 * @param {{inicial?:string, cancelable?:boolean, validar:(s:string)=>string|null}} opciones
 */
export function pedirNombre(escena, alAceptar, { inicial = '', cancelable = false, validar, alCerrar }) {
  let campo = null;
  const v = ventana(escena, 480, 236, { color: COLORES.operacion, cerrable: cancelable, alCerrar: () => { campo?.quitar(); alCerrar?.(); } });
  const { caja, x, y, ancho } = v;
  caja.add(escena.add.text(x + 24, y + 18, '¿Cómo te llamas?', ESTILO({ fontSize: '22px', fontStyle: 'bold' })));
  caja.add(escena.add.text(x + 24, y + 52, `Tu nombre sale en «Mejores puntajes» y guarda tus logros (máx. ${MAX_NOMBRE} caracteres).`, ESTILO({ fontSize: '12px', color: '#8794a3', wordWrap: { width: ancho - 48 } })));
  const caj = { x: x + 24, y: y + 84, ancho: ancho - 48, alto: 44 };
  recuadroCampo(escena, caja, caj);
  const error = escena.add.text(x + 24, y + 134, '', ESTILO({ fontSize: '12px', fontStyle: 'bold', color: TEXTO_HEX.fallo }));
  caja.add(error);
  const aceptar = () => {
    const nombre = validar(campo?.elemento()?.value ?? '');
    if (!nombre) {
      error.setText('Escribe un nombre (de 1 a 16 caracteres).');
      campo?.elemento()?.focus();
      return;
    }
    v.cerrar();
    alAceptar(nombre);
  };
  boton(escena, caja, x + ancho / 2 - 80, y + 168, 160, 'Entrar', COLORES.operacion, aceptar);
  campo = campoTexto(escena, caj, {
    inicial, etiqueta: 'Nombre del jugador', id: 'campo-nombre', alEnter: aceptar, alEscape: () => cancelable && v.cerrar(), alEscribir: () => error.setText(''),
  });
  return { ...v, campo: () => campo?.elemento() ?? null, aceptar };
}

/**
 * Ranking público: «Publicar mi puntaje». Apodo ya escrito y editable, el aviso «Tu apodo y tu puntaje serán públicos» y los
 * botones Publicar / Cancelar. Solo se envía al pulsar Publicar; al terminar dice «¡Quedaste en el puesto N!».
 * @param {{inicial:string, puntaje:number, turno:number, limpiar:(s:string)=>string|null,
 *   enviar:(apodo:string)=>Promise<{ok:boolean, puesto?:number, total?:number, error?:string}>, alPublicar?:Function, alCerrar?:Function}} op
 */
export function publicarPuntaje(escena, { inicial = '', puntaje, turno, limpiar, enviar, alPublicar, alCerrar }) {
  let campo = null;
  let enviando = false;
  const v = ventana(escena, 500, 290, { color: 0xd4af37, alCerrar: () => { campo?.quitar(); alCerrar?.(); } });
  const { caja, x, y, ancho } = v;
  const titulo = escena.add.text(x + 24, y + 18, '🌍 Publicar en el ranking mundial', ESTILO({ fontSize: '20px', fontStyle: 'bold', color: '#ffc12e' }));
  const datos = escena.add.text(x + 24, y + 52, `Puntaje: ${puntaje} · llegaste al turno ${turno} de 3`, ESTILO({ fontSize: '14px' }));
  const etiqueta = escena.add.text(x + 24, y + 80, 'Tu apodo (de 1 a 16 letras, números, espacios o guiones):', ESTILO({ fontSize: '12px', color: '#8794a3' }));
  const caj = { x: x + 24, y: y + 100, ancho: ancho - 48, alto: 44 };
  const borde = recuadroCampo(escena, caja, caj, 0xd4af37);
  const aviso = escena.add.text(x + 24, y + 150, 'Tu apodo y tu puntaje serán públicos.', ESTILO({ fontSize: '11px', color: '#8794a3' }));
  const error = escena.add.text(x + 24, y + 170, '', ESTILO({ fontSize: '12px', fontStyle: 'bold', color: TEXTO_HEX.fallo, wordWrap: { width: ancho - 48 } }));
  caja.add([titulo, datos, etiqueta, aviso, error]);
  const botones = [];
  const publicar = async () => {
    if (enviando) return;
    const apodo = limpiar(campo?.elemento()?.value ?? inicial);
    if (!apodo) {
      error.setColor(TEXTO_HEX.fallo).setText('El apodo debe tener de 1 a 16 letras, números, espacios o guiones.');
      campo?.elemento()?.focus();
      return;
    }
    enviando = true;
    error.setColor('#8794a3').setText('Publicando…');
    const r = await enviar(apodo);
    if (!v.abierta()) return;
    enviando = false;
    if (!r.ok) {
      error.setColor(TEXTO_HEX.fallo).setText(r.error ?? 'No se pudo publicar.');
      return;
    }
    // Listo: se quita el campo y se muestra el puesto.
    campo?.quitar();
    campo = null;
    for (const o of [etiqueta, borde, aviso, error, ...botones, ...botones.map((b) => b.etiqueta)]) o.destroy();
    v.resultado = r;
    caja.add(escena.add.text(x + ancho / 2, y + 120, `¡Quedaste en el puesto ${r.puesto}!`, ESTILO({ fontSize: '30px', fontStyle: 'bold', color: '#ffc12e', stroke: '#1a1206', strokeThickness: 5 })).setOrigin(0.5));
    caja.add(escena.add.text(x + ancho / 2, y + 162, `de ${r.total} ${r.total === 1 ? 'partida publicada' : 'partidas publicadas'} · como «${apodo}»`, ESTILO({ fontSize: '13px', color: '#8794a3' })).setOrigin(0.5));
    boton(escena, caja, x + ancho / 2 - 70, y + 220, 140, 'Cerrar', COLORES.banda, v.cerrar);
    alPublicar?.(r, apodo);
  };
  botones.push(boton(escena, caja, x + 24, y + 222, 200, 'Publicar', COLORES.operacion, publicar));
  botones.push(boton(escena, caja, x + ancho - 224, y + 222, 200, 'Cancelar', COLORES.banda, () => !enviando && v.cerrar()));
  campo = campoTexto(escena, caj, {
    inicial, maxLength: 16, etiqueta: 'Apodo para el ranking', id: 'campo-apodo', alEnter: publicar, alEscape: () => !enviando && v.cerrar(),
    alEscribir: () => !enviando && error.setText(''),
  });
  return { ...v, campo: () => campo?.elemento() ?? null, publicar };
}
