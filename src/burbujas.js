// Burbujas de la partida en Modo juego (docs/GDD.md, sección 19.17): sobre cada máquina, un ícono y un texto corto de lo que
// pasa o de lo que necesita («Falta bloque», «Fresando», «Pieza lista», «¡Dañada! R», «Vibra: V», «Espera robot»…).
// Solo LEE la Celda: no cambia reglas ni estados. Sin Phaser ni DOM (se prueba en Node). En Modo análisis no se usan: quedan los
// íconos de estado de siempre.

import { describir, progresoFresado } from './sed/controles.js';
import { etiquetasEntregas } from './textos.js';

const TRANSICION_ESPERA = { AGV1: 't1b', AGV2: 't2b' }; // iniciar descarga: la que espera un carrito en su estación

/**
 * Qué dice la burbuja de una máquina ahora, o null si no hace falta decir nada (brazo en reposo, carrito sin entrega).
 * @param {import('./sed/celda.js').Celda} celda
 * @param {'CNC1'|'CNC2'|'BRAZO'|'AGV1'|'AGV2'} id
 * @returns {{icono:string, texto:string, tono:'normal'|'fallo'|'alerta'|'listo', progreso?:number}|null}
 */
export function burbuja(celda, id) {
  const q = celda.estado(id);
  if (id.startsWith('CNC')) {
    const n = id.slice(3);
    const herramienta = celda.herramientas?.estado(id);
    if (q === 'Falla') return { icono: '⚠️', texto: `¡Dañada! ${tecla(celda, 'reparar', 'R')}`, tono: 'fallo' };
    if (q === 'Fresando') return { icono: '⚙️', texto: 'Fresando', tono: 'normal', progreso: progresoFresado(celda, id).fraccion };
    if (herramienta === 'Ruptura') return { icono: '🔧', texto: `¡Rota! ${tecla(celda, `herr${n}`, 'V')}`, tono: 'fallo' };
    if (herramienta === 'Alerta_Vibracion') return { icono: '🔧', texto: `Vibra: ${tecla(celda, `herr${n}`, 'V')}`, tono: 'alerta' };
    if (q === 'Terminado') return { icono: '✅', texto: 'Pieza lista', tono: 'listo' };
    if (q === 'Cargado') {
      const d = describir(celda, `fresar${n}`);
      return d.tipo === 'verde' ? { icono: '▶️', texto: `Fresar: ${d.tecla}`, tono: 'normal' } : { icono: '📦', texto: 'Bloque dentro', tono: 'normal' };
    }
    return { icono: '✋', texto: 'Falta bloque', tono: 'normal' };
  }
  if (id === 'BRAZO') {
    if (q === 'Moviendo') return { icono: '➡️', texto: 'En camino', tono: 'normal' };
    if (q === 'Mandril_Abierto') return { icono: '✋', texto: 'Pinza abierta', tono: 'normal' };
    if (q === 'Mandril_Cerrado') return { icono: '✊', texto: 'Pinza cerrada', tono: 'normal' };
    return null;
  }
  // Carritos.
  if (q === 'Viajando') return { icono: '🚚', texto: 'En camino', tono: 'normal' };
  if (q === 'Descargando') return { icono: '📦', texto: 'Descargando', tono: 'normal' };
  if (q === 'Esperando') {
    const faltan = celda.faltantes(TRANSICION_ESPERA[id]);
    const robot = faltan.some((f) => f.startsWith('Robot'));
    const mesa = faltan.some((f) => f.startsWith('Mesa'));
    const texto = robot && mesa ? 'Espera robot y mesa' : mesa ? 'Espera mesa' : robot ? 'Espera robot' : 'Esperando';
    return { icono: '⏳', texto, tono: 'alerta' };
  }
  // Libre en su base: si trae una entrega de metal, hay que atenderlo con su tecla.
  const estados = { AGV1: celda.estado('AGV1'), AGV2: celda.estado('AGV2') };
  const trae = etiquetasEntregas(celda.pedidos ?? [], estados).some((e) => e.agv === id && e.texto.endsWith('trae metal'));
  return trae ? { icono: '📦', texto: `¡Metal! ${tecla(celda, `agv${id.slice(3)}`, '')}`.trim(), tono: 'listo' } : null;
}

/** Tecla del verbo (la misma de la barra); si el verbo no existe en esta partida, la de respaldo. */
function tecla(celda, id, respaldo) {
  try {
    return describir(celda, id).tecla ?? respaldo;
  } catch {
    return respaldo;
  }
}
