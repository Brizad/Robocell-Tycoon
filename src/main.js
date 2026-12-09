// Punto de entrada. Phaser 4.2.1 llega por CDN (objeto global Phaser); no se importa desde npm.

import { ANCHO, ALTO, RES } from './config.js';
import { Arranque } from './escenas/Arranque.js';
import { Titulo } from './escenas/Titulo.js';
import { Planta } from './escenas/Planta.js';
import { HUDMaquina } from './escenas/HUDMaquina.js';
import { Inspector } from './escenas/Inspector.js';
import { HUDGeneral } from './escenas/HUDGeneral.js';
import { GameOver } from './escenas/GameOver.js';
import { Tutorial } from './escenas/Tutorial.js';
import { Presentacion } from './escenas/Presentacion.js';
import { Resultados } from './escenas/Resultados.js';
import { MenuPausa } from './escenas/MenuPausa.js';
import { Ayuda } from './escenas/Ayuda.js';
import { PanelMarkov } from './escenas/PanelMarkov.js';
import { Historia } from './escenas/Historia.js';
import { Final } from './escenas/Final.js';
import { contador } from './contadorPublico.js';
import { ranking } from './rankingPublico.js';

// Textos nítidos al agrandar: resolución del texto = densidad de pantalla (mínimo 2).
const RESOLUCION_TEXTO = RES;
const crearTexto = Phaser.GameObjects.GameObjectFactory.prototype.text;
Phaser.GameObjects.GameObjectFactory.prototype.text = function (x, y, texto, estilo) {
  return crearTexto.call(this, x, y, texto, { resolution: RESOLUCION_TEXTO, ...estilo });
};

const configuracion = {
  type: Phaser.WEBGL, // WebGL: necesario para los filtros de Phaser 4
  width: ANCHO * RES,
  height: ALTO * RES,
  render: { antialias: true, roundPixels: false },
  parent: 'game-container',
  backgroundColor: '#000000',
  scale: {
    mode: Phaser.Scale.FIT, // se ajusta a la ventana conservando la proporción
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  // El orden importa: las escenas de la derecha se dibujan encima (HUD e Inspector sobre la planta).
  scene: [Arranque, Titulo, Historia, Final, Planta, HUDMaquina, Inspector, HUDGeneral, PanelMarkov, Tutorial, Presentacion, GameOver, Resultados, MenuPausa, Ayuda],
};

// Se deja accesible para las pruebas en el navegador (consola y scripts de verificación).
window.juego = new Phaser.Game(configuracion);

// Contador público de visitas y partidas (anónimo, en segundo plano). Sin /api (ZIP, npm run dev o sin red) queda apagado en
// silencio y el juego sigue igual.
window.contadorPublico = contador; // para las pruebas en el navegador
contador.iniciar().catch(() => {});
// Ranking público (récord mundial en el menú, MÁS → Ranking y «Publicar mi puntaje»): igual, oculto si no hay /api.
window.rankingPublico = ranking;
ranking.iniciar().catch(() => {});

// En el celular, al girar o al mostrarse/ocultarse la barra del navegador, el área visible cambia sin que siempre
// llegue un «resize» a tiempo: se vuelve a ajustar el juego para que entre completo (en PC no cambia nada).
const reajustar = () => setTimeout(() => window.juego.scale.refresh(), 150);
window.addEventListener('orientationchange', reajustar);
window.visualViewport?.addEventListener('resize', reajustar);
