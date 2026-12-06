// Ícono de la herramienta de cada CNC (Fase 2, docs/arte.md 13.2): círculo de 20 px del color del estado con borde blanco de
// 1,5 px y una fresa dibujada con Graphics. Solo dibuja: el estado lo decide la cadena de Markov (src/sed/herramientas.js).

import { COLORES, COLORES_HERRAMIENTA } from '../config.js';

const TINTA = COLORES.panel; // la fresa se dibuja oscura: se lee sobre los 4 colores de estado

/** Mezcla dos colores 0xRRGGBB (k = 0 → a, k = 1 → b). */
export function mezclar(a, b, k) {
  const c = (x, s) => (x >> s) & 0xff;
  const m = (s) => Math.round(c(a, s) + (c(b, s) - c(a, s)) * k);
  return (m(16) << 16) | (m(8) << 8) | m(0);
}

/** Color de un estado de la herramienta. */
export const colorHerramienta = (estado) => COLORES_HERRAMIENTA[estado] ?? COLORES.maquina;

/**
 * Dibuja el ícono de la herramienta centrado en (x, y).
 * @param {Phaser.GameObjects.Graphics} g
 * @param {string} estado Nueva | Desgaste_Medio | Alerta_Vibracion | Ruptura
 * @param {number} t Tiempo en s (para las ondas de la vibración).
 * @param {number} [color] Color de fondo (el del estado, o el de la transición de 300 ms).
 * @param {number} [escala] 1 = círculo de 20 px.
 */
export function dibujarHerramienta(g, estado, x, y, t = 0, color = colorHerramienta(estado), escala = 1) {
  const r = 10 * escala;
  g.fillStyle(color, 1);
  g.fillCircle(x, y, r);
  g.lineStyle(1.5, 0xffffff, 1);
  g.strokeCircle(x, y, r);
  const u = escala;
  g.fillStyle(TINTA, 1);
  g.lineStyle(1.2 * u, TINTA, 1);
  const barra = (dx, y0, y1) => g.fillRect(x + dx - 1.5 * u, y + y0 * u, 3 * u, (y1 - y0) * u);
  const punta = (dx) => g.fillTriangle(x + dx - 1.5 * u, y + 4 * u, x + dx + 1.5 * u, y + 4 * u, x + dx, y + 7 * u);
  const filo = (dx, yy) => g.lineBetween(x + dx - 2.5 * u, y + yy * u + 1.5 * u, x + dx + 2.5 * u, y + yy * u - 1.5 * u);
  switch (estado) {
    case 'Nueva':
      barra(0, -6, 4); punta(0); filo(0, -3); filo(0, 0);
      break;
    case 'Desgaste_Medio':
      barra(0, -6, 3); filo(0, -2);
      break;
    case 'Alerta_Vibracion': {
      barra(0, -6, 4); punta(0); filo(0, -2);
      const o = Math.sin(t * Math.PI * 2 * 6) * 1.5 * u; // ondas que oscilan ±1,5 px a 6 Hz
      g.lineStyle(1.2 * u, TINTA, 1);
      for (const lado of [-1, 1]) {
        for (const d of [4.5, 7]) {
          g.beginPath();
          g.arc(x + lado * (d * u + o * 0.5), y, 2 * u, lado > 0 ? -0.9 : Math.PI - 0.9, lado > 0 ? 0.9 : Math.PI + 0.9);
          g.strokePath();
        }
      }
      break;
    }
    case 'Ruptura':
      // Fresa partida: dos mitades desplazadas 2 px con un zigzag entre ellas.
      g.fillRect(x - 2.5 * u, y - 6 * u, 3 * u, 4.5 * u);
      g.fillRect(x - 0.5 * u, y + 0.5 * u, 3 * u, 4.5 * u);
      g.beginPath();
      g.moveTo(x - 4 * u, y - 0.5 * u);
      g.lineTo(x - 1.5 * u, y - 1.8 * u);
      g.lineTo(x + 0.5 * u, y + 0.6 * u);
      g.lineTo(x + 2.5 * u, y - 0.8 * u);
      g.lineTo(x + 4 * u, y + 0.4 * u);
      g.strokePath();
      break;
    default:
      g.fillCircle(x, y, 2 * u);
  }
}
