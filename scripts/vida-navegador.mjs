// Vida de videojuego en el navegador (docs/GDD.md, sección 19.15) con Edge sin ventana (CDP), contra el servidor de desarrollo:
//   - Portada: la imagen de la fábrica, el logo y «Presiona cualquier tecla»; una tecla real pasa al menú y pide el nombre.
//   - Créditos (R): integrantes, curso, universidad, año y «Imágenes de título, personaje y máquinas generadas con IA».
//   - Historia (la primera vez por jugador): texto letra por letra, Espacio completa y avanza, la cara cambia, Esc salta.
//   - Tarjeta de misión: hora del turno, meta y frase de Rocío; Esc la salta y el reloj corre.
//   - Rocío en la partida: solo en Modo juego, 3 s en pantalla; «quedan 30 s»; música más rápida al final y callada con N.
//   - Resultados: confeti y estrellas al ganar, consejo al perder, pantalla final tras el turno 3 y Esc al título.
//   - Sin imágenes (bloqueadas): el juego sigue igual, sin errores.
// Uso: node scripts/vida-navegador.mjs <puerto>   (capturas en docs/capturas/vida_*.png)
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const web = process.argv[2] ?? '5199'; const P = 9300 + Math.floor(Math.random() * 150);
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
const edge = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${P}`, '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--window-size=960,540', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', `--user-data-dir=${fs.mkdtempSync(path.join(os.tmpdir(), 'md-'))}`, 'about:blank'], { stdio: 'ignore' });
const sl = (ms) => new Promise((r) => setTimeout(r, ms)); await sl(3000);
setTimeout(() => { console.log('TIEMPO AGOTADO'); edge.kill(); process.exit(2); }, 600000);
const t = (await (await fetch(`http://127.0.0.1:${P}/json`)).json()).find((x) => x.type === 'page');
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let n = 0; const pend = {}; const errs = []; const ajenos = new Set();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.method === 'Runtime.executionContextCreated') { const c = m.params.context; if (String(c.origin).startsWith('chrome-extension') || c.auxData?.type === 'isolated') ajenos.add(c.id); }
  if (m.id && pend[m.id]) pend[m.id](m.result ?? m.error);
  if (m.method === 'Runtime.exceptionThrown' && !ajenos.has(m.params.exceptionDetails.executionContextId) && !JSON.stringify(m.params).includes('extension')) errs.push((m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text ?? '').slice(0, 400));
};
const send = (method, params = {}) => Promise.race([new Promise((r) => { pend[++n] = r; ws.send(JSON.stringify({ id: n, method, params })); }), sl(30000).then(() => ({}))]);
const ev = async (x) => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) console.log('  excepción:', x.slice(0, 90), r.exceptionDetails.exception?.description?.slice(0, 200)); return r.result?.value; };
await send('Runtime.enable'); await send('Page.enable'); await send('Emulation.setFocusEmulationEnabled', { enabled: true });
await send('Page.setDownloadBehavior', { behavior: 'deny' });
const cuadros = async (k = 3) => { const f0 = (await ev('window.juego ? window.juego.loop.frame : -1')) ?? -1; for (let i = 0; i < 100; i++) { await sl(100); if (((await ev('window.juego ? window.juego.loop.frame : -1')) ?? -1) >= f0 + k) return; } };
const J = "window.juego.scene.getScene";
const filas = []; const ok = (nombre, cond, dato = '') => { filas.push(`${cond ? 'ok   ' : 'FALLA'} ${nombre} ${dato}`); console.log(filas.at(-1)); };
const foto = async (nombre) => { await cuadros(4); const s = await send('Page.captureScreenshot', { format: 'png' }); if (s.data) fs.writeFileSync(`docs/capturas/vida_${nombre}.png`, Buffer.from(s.data, 'base64')); };
const VK = { o: 79, m: 77, e: 69, l: 76, i: 73, n: 78, x: 88, r: 82, h: 72, ' ': 32, Escape: 27, Enter: 13 };
const tecla = async (key) => { for (const tp of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type: tp, key, code: key === ' ' ? 'Space' : key.length === 1 ? `Key${key.toUpperCase()}` : key, windowsVirtualKeyCode: VK[key], text: tp === 'keyDown' && key.length === 1 ? key : undefined }); await cuadros(3); };
const tamano = async (ancho, alto, movil = false) => {
  await send('Emulation.setDeviceMetricsOverride', { width: ancho, height: alto, deviceScaleFactor: 1, mobile: movil, screenOrientation: { type: 'landscapePrimary', angle: 90 } });
  await send('Emulation.setTouchEmulationEnabled', { enabled: movil, maxTouchPoints: movil ? 5 : 0 });
  await sl(600);
};
// La página anterior queda marcada: así no se confunde su título con el de la página nueva.
const abrir = async (q = '?efectos=0') => { await ev('window.__vieja = true'); await send('Page.navigate', { url: `http://localhost:${web}/${q}` }); for (let i = 0; i < 40; i++) { await sl(800); if (await ev(`!window.__vieja && !!(window.juego&&${J}('Titulo')?.scene.isActive())`)) break; } await sl(900); };

const titulo = (x) => ev(`${J}('Titulo').${x}`);
const activa = (k) => ev(`${J}('${k}').scene.isActive()`);
const esperar = async (cond, ms = 30000) => { for (let t = 0; t < ms; t += 250) { if (await ev(cond)) return true; await sl(250); } return false; };

// ---- 0. Sin imágenes (primero, con el navegador recién abierto) ----
const errsAntes = errs.length;
await send('Network.enable');
await send('Network.setBlockedURLs', { urls: ['*fondo_inicio.webp', '*rocio_feliz.webp', '*rocio_preocupada.webp'] });
await tamano(960, 540);
await abrir('?efectos=0');
ok('sin imágenes: la portada sale igual (sin fondo)', (await titulo('_fase')) === 'portada' && !(await ev(`!!${J}('Titulo').fondo`)) && !(await ev(`${J}('Titulo').textures.exists('fondo_inicio')`)));
await foto('sin_imagenes_portada');
await ev(`import('/src/guardado.js').then(g=>{g.fijarJugador('Sinimg');g.marcarHistoria('Sinimg');return 1})`);
await ev(`${J}('Titulo')._mostrarMenu(true)`); await cuadros(3);
await ev(`${J}('Titulo')._verHistoria()`);
ok('sin imágenes: la historia dibuja a Rocío con formas', await esperar(`${J}('Historia').scene.isActive()`));
await sl(1500); await foto('sin_imagenes_historia');
await tecla('Escape'); await esperar(`${J}('Titulo').scene.isActive()`);
await ev(`${J}('Titulo')._iniciar(false)`); await esperar(`${J}('Planta').scene.isActive() && ${J}('HUDGeneral').scene.isActive()`); await sl(1200);
ok('sin imágenes: la partida empieza con la tarjeta de misión', await ev(`!!${J}('HUDGeneral').tarjetaMision`));
ok('sin imágenes: ningún error de JavaScript', errs.length === errsAntes, errs.slice(errsAntes, errsAntes + 2).join(' | '));
await send('Network.setBlockedURLs', { urls: [] });

await ev('localStorage.clear()');

// ---- 1. Portada ----
await abrir();
ok('las 3 imágenes cargaron (rutas relativas img/…)', await ev(`['fondo_inicio','rocio_feliz','rocio_preocupada'].every(k=>${J}('Titulo').textures.exists(k))`));
ok('portada: fondo animado, logo y «Presiona cualquier tecla»', (await titulo('_fase')) === 'portada' && (await ev(`!!${J}('Titulo').fondo`)) && (await titulo('txtPresiona.texto.text')) === 'Presiona cualquier tecla');
ok('portada: el menú está oculto', await ev(`${J}('Titulo').objetosMenu.every(o=>!o.visible)`));
await sl(1600); await foto('portada');
await tecla('x');
ok('una tecla cualquiera pasa al menú y pide el nombre', await esperar(`!!document.getElementById('campo-nombre')`) && (await titulo('_fase')) === 'menu');
await ev(`(()=>{const c=document.getElementById('campo-nombre');c.value='Vida';c.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));})()`);
await cuadros(4);
ok('menú (19.16): el jugador arriba a la derecha y solo JUGAR, TUTORIAL y MÁS; en MÁS, Controles, Logros, Mejores puntajes, Créditos, Ver historia y Generar log', (await titulo('txtJugador.text')) === '👤 Vida ▾' && (await ev(`${J}('Titulo').botones.map(b=>b.texto.text).join('|')`)) === '▶ JUGAR|TUTORIAL|MÁS ▾' && /^Controles\|Logros\|Mejores puntajes\|Créditos\|Ver historia\|Generar log \(300 casos\)\|/.test(await ev(`${J}('Titulo').botonesMas.map(b=>b.texto.text).join('|')`)));
await foto('menu');
await tecla('r');
const cred = await ev(`${J}('Titulo').panelCreditos.list.filter(o=>o.type==='Text').map(o=>o.text).join(' | ')`);
ok('R abre los créditos con integrantes, curso, universidad, año y la nota de IA', (await titulo('panelCreditos.visible')) && ['Brian Acevedo', 'Brayan Amado', 'Manuel Carvajal', 'Modelado y Simulación de SED', 'Universidad de Pamplona · 2026', 'Imágenes de título, personaje y máquinas generadas con IA'].every((x) => cred.includes(x)), cred);
await foto('creditos');
await tecla('Escape');
ok('Esc cierra los créditos', !(await titulo('panelCreditos.visible')));

// ---- 2. Historia (primera vez de «Vida») ----
await tecla('Enter');
ok('Jugar la primera vez abre la historia', await esperar(`${J}('Historia').scene.isActive()`));
await sl(700);
const H = `${J}('Historia')`;
ok('frase 1 con el nombre, letra por letra', (await ev(`${H}.completo`)) === '¡Bienvenido, Vida! Hoy eres el jefe de turno de la celda RoboCell.' && (await ev(`${H}.txt.text.length < ${H}.completo.length`)));
await tecla(' ');
ok('Espacio completa la frase', (await ev(`${H}.txt.text`)) === (await ev(`${H}.completo`)));
await foto('historia_feliz');
await tecla(' '); await tecla(' '); await tecla(' ');
ok('frase 3: Rocío preocupada', (await ev(`${H}.indice`)) === 2 && (await ev(`${H}.rocio.animo`)) === 'preocupada');
await sl(2500); await foto('historia_preocupada');
await tecla('Escape');
ok('Esc salta la historia, queda anotada y empieza la partida', await esperar(`${J}('Planta').scene.isActive() && ${J}('Ayuda').scene.isActive()`) && (await ev(`import('/src/guardado.js').then(g=>g.historiaVista('Vida'))`)));

// ---- 3. Tarjeta de misión ----
await sl(800); await tecla('Escape');
ok('al cerrar «Cómo jugar», la tarjeta de misión: 06:00, meta y frase de Rocío', await esperar(`${J}('HUDGeneral').tarjetaMision?.list.some(o=>o.text==='06:00 · Turno de la mañana')`) && (await ev(`${J}('HUDGeneral').tarjetaMision.list.some(o=>o.text&&o.text.startsWith('Ing. Rocío: «'))`)) && (await ev(`${J}('Planta').reloj.enPausa`)));
await sl(900); await foto('mision');
await tecla('Escape');
ok('Esc salta la tarjeta y la cuenta: el reloj corre', await esperar(`!${J}('HUDGeneral').enCuenta && !${J}('Planta').reloj.enPausa`, 4000));
await ev(`${J}('Planta').reloj.pausar()`);

// ---- 4. Rocío y música en la partida ----
const HG = `${J}('HUDGeneral')`;
ok('Modo juego por defecto', (await ev(`${J}('Planta').modoVista`)) === 'juego');
await ev(`${J}('Planta').reloj.reanudar()`);
await ev(`${HG}._decirRocio(${HG}.comentarista.evento({tipo:'markov',maquina:'CNC2',desde:'Desgaste_Medio',hacia:'Alerta_Vibracion'}, ${HG}.time.now))`);
await sl(600);
ok('herramienta que vibra: Rocío preocupada abajo a la izquierda', (await ev(`${HG}.rocioJuego.caja.visible`)) && (await ev(`${HG}.rocioJuego.foto.animo`)) === 'preocupada' && (await ev(`${HG}.rocioJuego.globo.texto.text`)).includes('vibra'));
await foto('rocio_juego');
ok('la música suena en Modo juego', await esperar(`!!${J}('Planta').sonidos._musica`, 3000));
ok('a los 3 s Rocío se va', await esperar(`!${HG}.rocioJuego.caja.visible`, 30000)); // margen: en Edge sin ventana el juego corre a pocos fps
await tecla('o');
ok('en Modo análisis no hay música', await esperar(`${J}('Planta').sonidos._musica === null`, 3000));
await ev(`${HG}.comentarista._ultima = -1e9`);
await ev(`${HG}._decirRocio(${HG}.comentarista.evento({tipo:'radar',anterior:'amarillo',nivel:'verde'}, ${HG}.time.now))`); await cuadros(3);
ok('en Modo análisis Rocío no habla', !(await ev(`${HG}.rocioJuego.caja.visible`)));
await tecla('o');
// Últimos 30 s.
// Adelantar el reloj de golpe deja muchas animaciones a medias: se completan para que el navegador no se frene.
await ev(`(()=>{const P=${J}('Planta');P.reloj.avanzar(P.celda.turno.duracion-28-P.reloj.ahora);for(const k of ['Planta','HUDGeneral','HUDMaquina'])${J}(k).tweens.getTweens().forEach(t=>{if(t.loop!==-1&&t.repeat!==-1)t.complete()});${HG}.comentarista._ultima=-1e9})()`);
ok('últimos 30 s: Rocío avisa y la música va más rápida', await esperar(`${HG}.rocioJuego.frase?.clave==='ultimos30'`, 10000) && (await esperar(`${J}('Planta').sonidos._musica?.rapida===true`, 3000)));
await foto('rocio_30s');
await tecla('n');
ok('N calla la música', await esperar(`${J}('Planta').sonidos._musica === null`, 2000));
await tecla('n');

// ---- 5. Resultados ----
await ev(`${J}('Planta').celda._terminarTurno('victoria')`);
ok('victoria: resultados con confeti, 3 estrellas y Rocío feliz', await esperar(`${J}('Resultados').scene.isActive()`) && (await esperar(`!!${J}('Resultados').confeti`, 10000)) && (await ev(`${J}('Resultados').estrellasG.length`)) === 3 && (await ev(`${J}('Resultados').fraseRocio`)).startsWith('¡Excelente, Vida!'));
await sl(1400); await foto('victoria');
await tecla('Escape');
ok('Esc salta las animaciones (estrellas en su sitio)', await ev(`${J}('Resultados').estrellasG.every(g=>g.scale===1) && !${J}('Resultados').confeti`));
await ev(`${J}('Resultados').children.list.find(o=>o.type==='Rectangle'&&o.input&&o.width===270).emit('pointerup')`);
ok('siguiente turno: misión de las 14:00', await esperar(`${J}('HUDGeneral').scene.isActive() && ${J}('HUDGeneral').tarjetaMision?.active && ${J}('HUDGeneral').tarjetaMision.list.some(o=>o.text==='14:00 · Turno de la tarde')`));
await sl(1200); await tecla('Escape'); await esperar(`!${J}('HUDGeneral').enCuenta`, 4000);
await ev(`(()=>{const c=${J}('Planta').celda;c.estadisticas.pedidosVencidos=3;c._terminarTurno('tiempo')})()`);
ok('derrota: Rocío preocupada con el consejo de lo que más falló', await esperar(`${J}('Resultados').scene.isActive()`) && (await ev(`${J}('Resultados').fraseRocio`)).startsWith('Se vencieron 3 entregas'), await ev(`${J}('Resultados').fraseRocio`));
await sl(1400); await foto('derrota');
// Final: turno 3 ganado.
await ev(`(()=>{const P=${J}('Planta');P.partida.turno=2;${J}('Resultados').scene.stop();P.scene.restart()})()`);
await esperar(`${J}('HUDGeneral').scene.isActive() && !!${J}('HUDGeneral').tarjetaMision?.active`);
ok('turno 3: misión de las 22:00', await esperar(`!!${J}('HUDGeneral').tarjetaMision?.active && ${J}('HUDGeneral').tarjetaMision.list.some(o=>o.text==='22:00 · Turno de la noche')`, 15000)); // la tarjeta anterior puede seguir viva unos cuadros
await sl(1200); await foto('mision_noche'); await tecla('Escape'); await esperar(`!${J}('HUDGeneral').enCuenta`, 4000);
await ev(`${J}('Planta').celda._terminarTurno('victoria')`);
await esperar(`${J}('Resultados').scene.isActive()`);
await sl(600);
ok('turno 3 ganado: botón «¡Ver el final!»', await ev(`${J}('Resultados').children.list.some(o=>o.text==='¡Ver el final!')`));
await ev(`${J}('Resultados').children.list.find(o=>o.type==='Rectangle'&&o.input&&o.width===270).emit('pointerup')`);
ok('pantalla final «¡Turno completo!» con Rocío, puntaje y créditos', await esperar(`${J}('Final').scene.isActive()`) && !(await activa('Planta')) && (await ev(`${J}('Final').titulo.texto.text`)) === '¡Turno completo!' && (await ev(`${J}('Final').fraseRocio`)).includes('Vida') && (await ev(`${J}('Final').children.list.filter(o=>o.type==='Text').map(o=>o.text).join(' ')`)).includes('Universidad de Pamplona · 2026'));
await sl(1800); await foto('final');
await tecla('Escape');
ok('Esc en el final vuelve al título (directo al menú)', await esperar(`${J}('Titulo').scene.isActive() && ${J}('Titulo')._fase==='menu'`));

// ---- 6. Segunda vez: sin historia; «Ver historia» la repite ----
await ev(`${J}('Titulo')._iniciar(false)`);
ok('la segunda vez Jugar va directo a la partida', await esperar(`${J}('Planta').scene.isActive()`) && !(await activa('Historia')));
await ev(`${J}('Planta').scene.start('Titulo')`); await esperar(`${J}('Titulo').scene.isActive()`); await sl(500);
await tecla('h');
ok('H («Ver historia») la vuelve a mostrar', await esperar(`${J}('Historia').scene.isActive()`));
await tecla('Escape');
ok('al saltarla se vuelve al título', await esperar(`${J}('Titulo').scene.isActive()`));

ok('sin errores de JavaScript', errs.length === 0, errs.slice(0, 3).join(' | '));
fs.writeFileSync('docs/datos/vida_navegador.json', JSON.stringify({ filas, errores: errs.length }, null, 1));
edge.kill();
process.exit(filas.some((f) => f.startsWith('FALLA')) ? 1 : 0);
