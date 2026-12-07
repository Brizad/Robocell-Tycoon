// Revisión funcional y visual de los controles paso a paso (docs/GDD.md, sección 18.20) con Edge sin ventana (CDP):
// intro y cuenta 3, 2, 1, barra de control (teclas, un evento por pulsación), colores verde/gris/rojo, panel con pestañas,
// Reparar y consola, entregas de metal, resultados con estrellas y tutorial.
// Pulido final (sección 18.21): nombre del jugador al entrar, tooltips de 2 líneas en botones rojos y grises (mouse sí, tecla no,
// táctil al mantener 0,5 s), Inspector a pantalla completa (oculta barra, fichas y tutorial), logros clicables con su ficha y
// «Mejores puntajes» guardados por jugador con «Borrar puntajes» y confirmación dentro del juego.
// Las capturas quedan en tmp-capturas/. Uso: node scripts/juego-navegador.mjs <puerto web>
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const web = process.argv[2]; const P = 9300 + Math.floor(Math.random() * 400);
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
const edge = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${P}`, '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--window-size=1280,720', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', `--user-data-dir=${fs.mkdtempSync(path.join(os.tmpdir(), 'jg-'))}`, 'about:blank'], { stdio: 'ignore' });
const sl = (ms) => new Promise((r) => setTimeout(r, ms)); await sl(3000);
setTimeout(() => { console.log('TIEMPO AGOTADO'); edge.kill(); process.exit(2); }, 600000);
const t = (await (await fetch(`http://127.0.0.1:${P}/json`)).json()).find((x) => x.type === 'page');
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let n = 0; const pend = {}; const errs = [];
const ajenos = new Set(); const ctxs = {};
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.method === 'Runtime.executionContextCreated') { const c = m.params.context; ctxs[c.id] = `${c.origin}|${c.name}|${c.auxData?.type}`; if (String(c.origin).startsWith('chrome-extension') || c.auxData?.type === 'isolated') ajenos.add(c.id); } if (m.id && pend[m.id]) pend[m.id](m.result ?? m.error); if (m.method === 'Runtime.exceptionThrown' && !ajenos.has(m.params.exceptionDetails.executionContextId) && !JSON.stringify(m.params).includes('extension')) errs.push((ajenos.has(m.params.exceptionDetails.executionContextId) ? 'AJENO ' : 'PROPIO ') + ctxs[m.params.exceptionDetails.executionContextId] + ' ' + '[tras: ' + ultima.slice(0, 160) + '] ' + (m.params.exceptionDetails.exception?.description ?? '') + ' | ' + JSON.stringify(m.params.exceptionDetails.stackTrace ?? {}).slice(0, 900)); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errs.push('consola: ' + JSON.stringify(m.params.args).slice(0, 300)); };
const send = (method, params = {}) => Promise.race([new Promise((r) => { pend[++n] = r; ws.send(JSON.stringify({ id: n, method, params })); }), sl(20000).then(() => ({}))]);
let ultima = ''; const ev = async (x) => { ultima = x; const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) console.log('  excepción al evaluar:', x.slice(0, 80), r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result?.value; };
await send('Runtime.enable'); await send('Page.enable'); await send('Page.setDownloadBehavior', { behavior: 'deny' }); await send('Page.addScriptToEvaluateOnNewDocument', { source: `addEventListener('unhandledrejection', function (e) { try { sessionStorage.setItem('rej', (sessionStorage.getItem('rej') || '') + ' ## ' + String(e.reason && e.reason.stack || e.reason)); } catch (_) {} });` }); await send('Emulation.setFocusEmulationEnabled', { enabled: true });
const VK = { ArrowRight: 39, ArrowLeft: 37, KeyN: 78, KeyY: 89, KeyU: 85, KeyK: 75, KeyI: 73, Backspace: 8, Digit1: 49, Digit2: 50, Digit4: 52, Digit8: 56, KeyS: 83, Space: 32, KeyQ: 81, KeyW: 87, KeyZ: 90, KeyX: 88, KeyA: 65, KeyD: 68, KeyE: 69, KeyF: 70, KeyG: 71, KeyV: 86, KeyL: 76, Tab: 9, KeyM: 77, Escape: 27, KeyH: 72, KeyC: 67, KeyT: 84, KeyR: 82, KeyB: 66, KeyO: 79, Enter: 13, F1: 112, Slash: 191 };
// Edge sin GPU dibuja a pocos cuadros por segundo: en vez de esperar un tiempo fijo, se esperan cuadros del juego.
const cuadros = async (k = 3) => { const f0 = (await ev('window.juego ? window.juego.loop.frame : -1')) ?? -1; for (let i = 0; i < 100; i++) { await sl(100); if (((await ev('window.juego ? window.juego.loop.frame : -1')) ?? -1) >= f0 + k) return; } };
const tecla = async (key, code) => { for (const tp of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type: tp, key, code, windowsVirtualKeyCode: VK[code], text: tp === 'keyDown' && key.length === 1 ? key : undefined }); await cuadros(3); };
fs.mkdirSync('tmp-capturas', { recursive: true });
const foto = async (nombre) => { for (let i = 0; i < 3; i++) { const s = await send('Page.captureScreenshot', { format: 'png' }); if (s.data) { fs.writeFileSync(`tmp-capturas/j_${nombre}.png`, Buffer.from(s.data, 'base64')); return; } await send('Page.bringToFront'); } console.log('  sin captura:', nombre); };
const esperar = async (cond, ms = 30000) => { for (let t = 0; t < ms; t += 250) { if (await ev(cond)) return true; await sl(250); } return false; };
const J = "window.juego.scene.getScene";
const filas = []; const ok = (nombre, cond, dato = '') => { filas.push(`${cond ? 'ok   ' : 'FALLA'} ${nombre} ${dato}`); console.log(filas.at(-1)); };
const correr = async (s) => { await ev(`(()=>{const P=${J}('Planta');const c=P.celda;if(c.deadlock||c.terminado)return;P.reloj.reanudar();for(let i=0;i<${Math.round(s * 10) + 1}&&!c.deadlock&&!c.terminado;i++){P.reloj.avanzar(0.1);}if(!c.deadlock&&!c.terminado)P.reloj.pausar();})()`); await cuadros(3); };
const abrir = async (url, portada = false) => { await ev('window.__vieja = true'); await send('Page.navigate', { url: `http://localhost:${web}/${url}` }); for (let i = 0; i < 40; i++) { await sl(1000); if (await ev(`!window.__vieja && !!(window.juego&&${J}('Titulo')?.scene.isActive())`)) break; } await sl(800); if (!portada) { await ev(`${J}('Titulo')._fase==='portada'&&${J}('Titulo')._mostrarMenu(true)`); await cuadros(3); } }; // la portada «Presiona cualquier tecla» se prueba en la sección 0
// Sección 19.17: cada tecla tiene el color de su grupo; su estado (verde = se puede, gris, rojo) queda en `tipo`.
const color = (id) => ev(`${J}('HUDGeneral').controles['${id}'].tipo`);
const VERDE = 'verde', GRIS = 'gris', ROJO = 'rojo';
const ROJO_MODAL = 0xd64545;
const cnt = (m) => ev(`${J}('Planta').celda.bitacora.filter(e=>e.tipo==='automata'${m ? `&&e.maquina==='${m}'` : ''}).length`);
const bit = () => ev(`JSON.stringify(${J}('Planta').celda.bitacora.filter(e=>e.tipo==='automata').map(e=>e.maquina+'.'+e.evento))`);
const estado = (m) => ev(`${J}('Planta').celda.estado('${m}')`);

// ---- 0. Jugador (18.21, punto 4): la primera vez se pide el nombre dentro del juego ----
await abrir('?efectos=0', true);
// Sección 19.15: primero la portada (fondo, logo y «Presiona cualquier tecla»); el nombre se pide al pasar al menú.
ok('portada: «Presiona cualquier tecla», todavía sin pedir el nombre', (await ev(`${J}('Titulo')._fase`)) === 'portada' && !(await ev(`!!document.getElementById('campo-nombre')`)));
await tecla('x', 'KeyX'); for (let i = 0; i < 20 && !(await ev(`!!document.getElementById('campo-nombre')`)); i++) await sl(200);
ok('la primera vez el título pide el nombre (campo de texto real)', await ev(`!!document.getElementById('campo-nombre') && !!${J}('Titulo')._modal`));
await foto('00_nombre');
await ev(`document.getElementById('campo-nombre').focus()`);
await tecla('Enter', 'Enter');
ok('un nombre vacío no se acepta', await ev(`!!document.getElementById('campo-nombre')`));
for (const [k, c] of [['T', 'KeyT'], ['a', 'KeyA'], ['n', 'KeyN'], ['i', 'KeyI'], ['a', 'KeyA']]) await tecla(k, c);
ok('las teclas del campo no llegan a los atajos del título (la T no abre el tutorial)', (await ev(`document.getElementById('campo-nombre').value`)) === 'Tania' && !(await ev(`${J}('Planta').scene.isActive()`)));
await tecla('Enter', 'Enter'); await cuadros(3);
ok('Enter acepta: el título dice «👤 Tania ▾» (toca para cambiar de jugador)', (await ev(`${J}('Titulo').txtJugador.text`)) === '👤 Tania ▾' && (await ev(`${J}('Titulo').botonCambiar.input?.enabled`)) === true && !(await ev(`!!document.getElementById('campo-nombre')`)));
await abrir('?efectos=0');
ok('recuerda el último jugador al volver a entrar', (await ev(`${J}('Titulo').txtJugador.text`)) === '👤 Tania ▾' && !(await ev(`!!document.getElementById('campo-nombre')`)));
await foto('00_titulo');
// Este recorrido prueba el HUD completo de la guía: Tania juega en Modo análisis (la vista por defecto es Modo juego, GDD 19.13;
// los dos modos se prueban en scripts/modos-navegador.mjs). El tutorial empieza igual en Modo juego.
await ev(`import('/src/guardado.js').then((g)=>g.guardarModoVista('Tania','analisis'))`);

// ---- 1. Intro «Cómo jugar» y cuenta 3, 2, 1, ¡Ya! ----
await abrir('?efectos=0');
await ev(`${J}('Titulo')._iniciar(false)`); for (let i = 0; i < 20 && !(await ev(`${J}('Historia').scene.isActive()`)); i++) await sl(300);
ok('la primera vez de Tania sale la historia de la Ing. Rocío (sección 19.15)', await ev(`${J}('Historia').scene.isActive()`));
await sl(1200); await tecla('Escape', 'Escape');
for (let i = 0; i < 40; i++) { await sl(500); if (await ev(`${J}('Planta').scene.isActive() && ${J}('Ayuda').scene.isActive()`)) break; } await sl(1500);
ok('Esc salta la historia y queda anotada para Tania', await ev(`import('/src/guardado.js').then(g=>g.historiaVista('Tania'))`));
ok('la intro sale antes del turno 1 y pausa el reloj', await ev(`${J}('Ayuda').scene.isActive() && ${J}('Planta').reloj.enPausa`));
ok('«Cómo jugar» empieza en «1 · Tu fábrica» con las 4 máquinas y las 4 etiquetas de la herramienta (19.16)', (await ev(`${J}('Ayuda').pagina`)) === 'fabrica' && (await ev(`${J}('Ayuda').tarjetasFabrica.length`)) === 4 && (await ev(`${J}('Ayuda').etiquetasHerramienta.map(e=>e.texto.text).join()`)) === 'Nueva,Gastada,Vibra,Rota');
await foto('01_intro');
await tecla('ArrowRight', 'ArrowRight'); await cuadros(3);
ok('→ pasa a «2 · Misión y teclas»: 13 teclas, «Una pieza» y H C T C R', (await ev(`${J}('Ayuda').pagina`)) === 'juego' && (await ev(`${J}('Ayuda').teclas.length`)) === 13 && (await ev(`${J}('Ayuda').paginas.juego.list.filter(o=>o.type==='Text').map(o=>o.text).join(' ')`)).includes('Una pieza') && (await ev(`${J}('Ayuda').paginas.juego.list.some(o=>o.text&&o.text.includes('H C T C R'))`)));
await foto('02_controles');
await tecla('Escape', 'Escape'); await cuadros(3);
ok('Esc cierra la intro; la cuenta 3, 2, 1 mantiene el reloj detenido', await ev(`!${J}('Ayuda').scene.isActive() && ${J}('HUDGeneral').enCuenta && ${J}('Planta').reloj.enPausa`));
await foto('03_cuenta');
await tecla('z', 'KeyZ'); await cuadros(2);
ok('durante la cuenta las teclas no disparan eventos', (await cnt()) === 0);
for (let i = 0; i < 180; i++) { await sl(500); if (!(await ev(`${J}('HUDGeneral').enCuenta`))) break; } // sin GPU la cuenta puede tardar mucho más de 4 s
ok('al terminar la cuenta el reloj corre', await ev(`!${J}('HUDGeneral').enCuenta && !${J}('Planta').reloj.enPausa`));
await ev(`${J}('Planta').reloj.pausar()`); // desde aquí el reloj lo mueve la prueba, para que sea repetible
await foto('04_planta');

// ---- 2. Barra de control: colores y rótulos ----
ok('en el reposo: «Ir a CNC» y «Atender AGV» en verde; el resto en gris', (await Promise.all(['ir1', 'ir2', 'agv1', 'agv2'].map(color))).every((c) => c === VERDE) && (await Promise.all(['abrir', 'pieza', 'cerrar', 'volver', 'fresar1', 'fresar2'].map(color))).every((c) => c === GRIS));
// Sección 19.14: la barra va de izquierda a derecha como la pantalla (CNC 2 y AGV 2 primero) y cada botón muestra su tecla.
ok('cada botón muestra su tecla en una esquinita, en el orden de la pantalla', (await ev(`Object.values(${J}('HUDGeneral').controles).map(b=>b.tecla.text).join('')`)) === 'ZXADSCQWFVGV', await ev(`Object.values(${J}('HUDGeneral').controles).map(b=>b.tecla.text).join('')`));
ok('la CNC 2 y el AGV 2 están a la izquierda en la pantalla y en la barra', await ev(`(()=>{const P=${J}('Planta');const H=${J}('HUDGeneral');const e=(id)=>P.entidades.find(m=>m.id===id);const x=(id)=>{const s=e(id).silueta;const m=s.reduce((t,q)=>t+q.x,0)/s.length;return P.aPantallaLogica(m,0).x};return x('CNC2')<x('CNC1')&&x('AGV2')<x('AGV1')&&H.controles.fresar2.x<H.controles.fresar1.x&&H.controles.agv2.x<H.controles.agv1.x&&H.controles.ir2.x<H.controles.ir1.x})()`));

// ---- 3. Un botón = un evento ----
await tecla('x', 'KeyX'); await cuadros(3);
ok('X («Ir a CNC 1») dispara UN evento: m · mover (el brazo sale)', (await bit()) === '["BRAZO.mover"]', await bit());
await foto('05_brazo_en_camino');
await correr(2); await cuadros(2);
ok('l · llegar lo dispara el reloj (no hay macros)', (await bit()) === '["BRAZO.mover","BRAZO.llegar"]');
ok('con el brazo en una CNC Libre el botón D dice «Meter bloque»', (await ev(`${J}('HUDGeneral').controles.pieza.texto.text`)) === 'Meter\nbloque');
await tecla('a', 'KeyA'); await cuadros(2);
await tecla('d', 'KeyD'); await cuadros(2);
ok('A y D: abrir pinza y meter bloque (c compartido; D con la CNC Libre = cargar)', (await bit()) === '["BRAZO.mover","BRAZO.llegar","BRAZO.abrir_mandril","CNC1.cargar","BRAZO.cargar"]', await bit());
ok('con la pinza abierta, «Fresar» de la CNC 1 está en ROJO', (await color('fresar1')) === ROJO);
await foto('06_fresar_rojo');
// Punto 1: tooltip de 2 líneas con el MOUSE encima del botón rojo (primero en palabras simples, debajo la razón formal).
await ev(`${J}('HUDGeneral').controles.fresar1.rect.emit('pointerover', {wasTouch:false})`); await cuadros(3);
ok('mouse sobre el rojo: «No puedes fresar: la pinza está abierta dentro de la CNC 1» y debajo ¬(CNC = Fresando ∧ Brazo = Mandril_Abierto)', /^No puedes fresar: la pinza está abierta dentro de la CNC 1\.\n¬\(CNC = Fresando ∧ Brazo = Mandril_Abierto\)/.test(await ev(`${J}('HUDGeneral').tip.visible && ${J}('HUDGeneral').tip.text`)));
await foto('06b_tooltip_rojo');
await ev(`${J}('HUDGeneral').controles.fresar1.rect.emit('pointerout')`); await cuadros(2);
await ev(`${J}('HUDGeneral').controles.pieza.rect.emit('pointerover', {wasTouch:false})`); await cuadros(3);
ok('mouse sobre un gris: también 2 líneas (simple y δ)', /^No puedes meter el bloque: .*\nδ_CNC\(Cargado, c\)/.test(await ev(`${J}('HUDGeneral').tip.text`)), await ev(`${J}('HUDGeneral').tip.text`));
await ev(`${J}('HUDGeneral').controles.pieza.rect.emit('pointerout')`); await cuadros(2);
const p0 = await ev(`${J}('Planta').celda.puntaje`);
await tecla('g', 'KeyG'); await cuadros(2);
ok('intentar el rojo resta 15 y no cambia el estado', (await ev(`${J}('Planta').celda.puntaje`)) === p0 - 15 && (await estado('CNC1')) === 'Cargado');
ok('con TECLA no sale ningún tooltip ni ventana (solo temblor, sonido y −15)', !(await ev(`${J}('HUDGeneral').tip.visible`)) && !(await ev(`${J}('HUDMaquina').abierto`)));
// Con el mouse, pulsar el rojo sí deja ver la razón.
await ev(`${J}('HUDGeneral').controles.fresar1.rect.emit('pointerup', {wasTouch:false})`); await cuadros(3);
ok('con CLIC en el rojo la razón queda a la vista (y también resta 15)', (await ev(`${J}('HUDGeneral').tip.text`)).startsWith('No puedes fresar') && (await ev(`${J}('Planta').celda.puntaje`)) === p0 - 30);
await ev(`${J}('HUDGeneral').controles.fresar1.rect.emit('pointerout')`);
// Táctil: mantener 0,5 s muestra el tooltip y al soltar no dispara el evento.
await ev(`${J}('HUDGeneral').controles.fresar1.rect.emit('pointerdown', {wasTouch:true})`);
for (let i = 0; i < 40 && !(await ev(`${J}('HUDGeneral').controles.fresar1.tipLargo`)); i++) await sl(250);
await cuadros(3); // el tooltip se escribe en el update del cuadro siguiente
{ const r = JSON.parse(await ev(`JSON.stringify({largo:${J}('HUDGeneral').controles.fresar1.tipLargo,texto:${J}('HUDGeneral').tip.text})`));
  ok('táctil: mantener presionado 0,5 s muestra el tooltip', r.largo && r.texto.startsWith('No puedes fresar'), r.largo ? '' : 'no llegó a 0,5 s presionado'); }
await ev(`${J}('HUDGeneral').controles.fresar1.rect.emit('pointerup', {wasTouch:true})`); await cuadros(2);
ok('táctil: al soltar después de mantener no se pulsa (no resta otros 15)', (await ev(`${J}('Planta').celda.puntaje`)) === p0 - 30);
await ev(`${J}('HUDGeneral').controles.fresar1.rect.emit('pointerout')`);
await tecla('s', 'KeyS'); await cuadros(2);
await tecla('g', 'KeyG'); await cuadros(3);
ok('S cierra (y el brazo vuelve solo) y G fresa en la CNC 1', (await estado('CNC1')) === 'Fresando' && (await estado('BRAZO')) === 'Reposo');
await correr(3); await cuadros(2);
await foto('07_fresando');
ok('«Fresar» de la CNC 1 queda gris con «Fresando»', (await color('fresar1')) === GRIS && (await ev(`${J}('HUDGeneral').controles.fresar1.texto.text`)).includes('Fresando'));

// ---- 4. Panel de máquina: pestañas ----
await ev(`${J}('HUDMaquina').abrir('CNC1','CNC 1')`); await cuadros(3);
ok('el panel abre en la pestaña «Autómata» con el grafo y sus botones', await ev(`(()=>{const h=${J}('HUDMaquina');return h.abierto&&h._pestana==='automata'&&h.botones.length>=1})()`));
ok('el panel de la CNC no tiene botones del brazo', await ev(`${J}('HUDMaquina').botones.every(b=>!/mover|abrir|cerrar|volver/.test(b.d.etiqueta))`), await ev(`JSON.stringify(${J}('HUDMaquina').botones.map(b=>b.d.etiqueta))`));
await foto('08_panel_automata');
await tecla('Tab', 'Tab'); await cuadros(3);
ok('Tab pasa a «Acciones» con 4 botones: Meter bloque, Fresar, Sacar pieza y Herramienta (Fase 2)', (await ev(`(()=>{const h=${J}('HUDMaquina');return h._pestana==='acciones'&&h.botonesAcc.map(b=>b.d.verbo).join()})()`)) === 'Meter bloque,Fresar,Sacar pieza,Herramienta');
await foto('09_panel_acciones');
await tecla('Tab', 'Tab'); await cuadros(2);
ok('Tab otra vez vuelve a «Autómata»', (await ev(`${J}('HUDMaquina')._pestana`)) === 'automata');
// Punto 1 en el panel: botón gris del autómata con la razón en 2 líneas.
await ev(`(()=>{const h=${J}('HUDMaquina');const b=h.botones.find(x=>x.d.tipo==='gris');b.rect.emit('pointerover',{wasTouch:false});})()`); await cuadros(2);
ok('panel: el botón gris explica en 2 líneas', (await ev(`${J}('HUDMaquina').tip.text`)).split('\n').length === 2, await ev(`${J}('HUDMaquina').tip.text`));
await ev(`${J}('HUDMaquina').cerrar()`);

// ---- 4b. Inspector a pantalla completa (punto 2) ----
await tecla('i', 'KeyI'); await cuadros(3);
ok('Inspector: ocupa toda la pantalla y oculta la barra de control y las fichas', (await ev(`${J}('Inspector').abierto && ${J}('Inspector').contiene(5,535) && ${J}('Inspector').contiene(955,5)`)) && !(await ev(`${J}('HUDGeneral').sys.settings.visible`)));
await ev(`(()=>{const i=${J}('Inspector');i.seleccion='t2b';i.probar=true;i._reconstruir();})()`); await cuadros(3);
await foto('09b_inspector');
const nInsp = await cnt(); await tecla('z', 'KeyZ');
ok('con el Inspector abierto las teclas de la barra no hacen nada', (await cnt()) === nInsp);
await tecla('i', 'KeyI'); await cuadros(3);
ok('al cerrar el Inspector vuelven la barra y las fichas', !(await ev(`${J}('Inspector').abierto`)) && (await ev(`${J}('HUDGeneral').sys.settings.visible`)));

// ---- 5. Pieza, falla y consola ----
await correr(8); await cuadros(2);
ok('la CNC 1 terminó de fresar', (await estado('CNC1')) === 'Terminado');
for (const [k, c] of [['x', 'KeyX'], ['a', 'KeyA']]) { await tecla(k, c); if (k === 'x') await correr(2); await cuadros(2); }
ok('con la CNC Terminado el botón D dice «Sacar pieza»', (await ev(`${J}('HUDGeneral').controles.pieza.texto.text`)) === 'Sacar\npieza');
await tecla('d', 'KeyD'); await cuadros(2);
ok('X, A, D: sacar la pieza (d compartido; D con la CNC Terminado = descargar) suma una pieza', (await estado('CNC1')) === 'Libre' && (await ev(`${J}('Planta').celda.estadisticas.piezas`)) === 1, await bit());
await foto('10_pieza');
await tecla('z', 'KeyZ'); await correr(2); await tecla('a', 'KeyA'); await tecla('d', 'KeyD'); await tecla('s', 'KeyS'); await tecla('f', 'KeyF'); await cuadros(3);
ok('Z A D S F: la CNC 2 (a la izquierda) fresa', (await estado('CNC2')) === 'Fresando');
await ev(`${J}('Planta').celda.forzarFalla()`); await cuadros(4);
ok('en Falla el botón dice «Reparar»', (await ev(`${J}('HUDGeneral').controles.fresar2.texto.text`)).includes('Reparar'));
await foto('11_reparar');
const n0 = await cnt();
await tecla('r', 'KeyR'); await cuadros(4);
ok('R abre la consola de la CNC en Falla y no dispara ningún evento', (await ev(`(()=>{const h=${J}('HUDMaquina');return h.abierto&&h.maquinaId==='CNC2'&&h.consolaAbierta})()`)) && (await cnt()) === n0);
for (const [k, c] of [['h', 'KeyH'], ['c', 'KeyC'], ['t', 'KeyT'], ['c', 'KeyC'], ['r', 'KeyR']]) await tecla(k, c);
ok('con la consola abierta, C y R son símbolos (no «Volver» ni «Reparar»)', (await ev(`${J}('HUDMaquina').consola.palabra`)) === 'HCTCR' && !(await ev(`${J}('Planta').vistaRed.activa`)));
await foto('12_consola');
await tecla('Enter', 'Enter'); await cuadros(3);
ok('H C T C R + Enter repara la CNC 2', (await estado('CNC2')) === 'Libre');
await ev(`${J}('HUDMaquina').cerrar()`);

// ---- 6. Entregas de metal ----
await correr(30); await cuadros(3);
const tarjeta = await ev(`${J}('HUDGeneral').tarjetas[0].titulo.text`);
ok('la tarjeta dice «AGV 1 trae metal · N s» (sin la palabra pedido)', /^AGV 1 trae metal · \d+ s$/.test(tarjeta), tarjeta);
await foto('13_entrega');
await tecla('w', 'KeyW'); await cuadros(3);
ok('W atiende el AGV 1 (v · reservar; el AGV 1 está a la derecha)', (await estado('AGV1')) === 'Viajando');
await correr(2); await cuadros(2);
await foto('14_agv_con_caja');
await correr(2.2); await cuadros(2);
ok('al llegar, el AGV espera o descarga con la mesa y el robot', ['Esperando', 'Descargando'].includes(await estado('AGV1')));
await correr(2); await cuadros(2);
await foto('15_descarga_caja_en_mesa');
await correr(6); await cuadros(2);

// ---- 7. Velocidad, silencio y fin del turno ----
await tecla('4', 'Digit4'); await cuadros(2);
ok('las teclas 1, 2 y 4 son solo velocidad (4 = x4)', (await ev(`${J}('Planta').reloj.velocidad`)) === 4);
await tecla('8', 'Digit8'); await cuadros(2);
ok('Fase 2: la tecla 8 pone x8 y el botón x8 se pinta de verde', (await ev(`${J}('Planta').reloj.velocidad`)) === 8 && (await ev(`${J}('HUDGeneral').botonesVelocidad[8].activo`)) === true && (await ev(`${J}('HUDGeneral').botonesVelocidad[8].tono`)) === 'verde');
await tecla('1', 'Digit1');
await tecla('n', 'KeyN'); await cuadros(2);
ok('N silencia (Fase 2: antes era M)', await ev(`${J}('Planta').sonidos.silenciado`));
await tecla('n', 'KeyN');
// Sección 19.14: Espacio también pausa (como P) y vuelve a continuar.
await tecla(' ', 'Space'); await sl(600); await cuadros(3);
ok('Espacio abre el menú de pausa (igual que P)', await ev(`${J}('MenuPausa').scene.isActive()`));
await tecla(' ', 'Space'); await sl(600); await cuadros(3);
ok('Espacio otra vez lo cierra', !(await ev(`${J}('MenuPausa').scene.isActive()`)));
// ---- 7b. Fase 2 (guía 5.6): contador k, panel de Markov (M) y exportar el log (E) ----
{
  const k0 = await ev(`${J}('Planta').markov.k`);
  const t0 = await ev(`${J}('Planta').reloj.ahora`);
  ok('k = floor(t / 10) y el HUD lo muestra junto al reloj', k0 === Math.floor(t0 / 10) && (await ev(`${J}('HUDGeneral').txtK.text`)) === `k = ${k0}`, `(k = ${k0}, t = ${t0.toFixed(1)})`);
  await ev(`${J}('Planta').reloj.pausar()`); await ev(`${J}('Planta').reloj.avanzar(30)`);
  ok('en pausa k no avanza', (await ev(`${J}('Planta').markov.k`)) === k0);
  await correr(10);
  ok('10 s de simulación después k sube 1', (await ev(`${J}('Planta').markov.k`)) === k0 + 1);
  await ev(`${J}('Planta').reloj.reanudar()`);
  await tecla('m', 'KeyM'); await cuadros(3);
  ok('M abre el panel de Markov (640 x 400) sin pausar la simulación ni silenciar', (await ev(`${J}('PanelMarkov').abierto`)) && !(await ev(`${J}('Planta').reloj.enPausa`)) && !(await ev(`${J}('Planta').sonidos.silenciado`)));
  await ev(`${J}('Planta').reloj.pausar()`);
  await foto('16a_panel_markov');
  await tecla('m', 'KeyM'); await cuadros(3);
  ok('M lo cierra', !(await ev(`${J}('PanelMarkov').abierto`)));
  const brazo = await estado('BRAZO');
  await tecla('e', 'KeyE'); await cuadros(2);
  ok('E abre el menú «Exportar Event Log» (CSV, XES, Solo casos cerrados) y no cierra la pinza', (await ev(`${J}('HUDGeneral').menuExportarAbierto`)) && (await estado('BRAZO')) === brazo);
  await tecla('e', 'KeyE'); await cuadros(2);
  ok('E otra vez cierra el menú', !(await ev(`${J}('HUDGeneral').menuExportarAbierto`)));
}
await correr(85); await cuadros(3);
await foto('16_ultimos_30s');
await correr(60); await cuadros(4);
for (let i = 0; i < 30 && !(await ev(`${J}('Resultados').scene.isActive()`)); i++) await sl(500);
ok('al acabarse el tiempo salen los resultados con estrellas y la frase del jefe', await ev(`${J}('Resultados').scene.isActive()`));
await sl(1800);
await foto('17_resultados');
// Punto 3: cada logro de los resultados es clicable y abre su ficha («Primera pieza» se ganó en la sección 5).
await ev(`(()=>{const r=${J}('Resultados');r.children.list.find(o=>o.type==='Rectangle'&&o.input&&o.width===278).emit('pointerup');})()`); await cuadros(3);
const ficha = await ev(`JSON.stringify(${J}('Resultados')._ficha.caja.list.filter(o=>o.type==='Text').map(o=>o.text))`);
ok('resultados: el logro abre su ficha (nombre, qué significa, cómo se gana y «Ganado el …» con fecha)', /Primera pieza/.test(ficha) && /Qué significa/.test(ficha) && /Cómo se gana/.test(ficha) && /Ganado el \d\d\/\d\d\/\d{4}/.test(ficha), ficha);
await foto('17b_ficha_logro');
await ev(`${J}('Resultados')._ficha.cerrar()`); await cuadros(2);
// Punto 4: la partida terminó (derrota por tiempo): su fila está en «Mejores puntajes» con nombre, puntaje, turno y fecha.
const guardado = () => ev(`localStorage.getItem('robocell-tycoon-2.5d')`).then((x) => JSON.parse(x));
const tabla = await guardado();
ok('el resultado se guardó en «Mejores puntajes» y los logros, por jugador', tabla.puntajes.length === 1 && tabla.puntajes[0].nombre === 'Tania' && tabla.puntajes[0].turno === 1 && !!tabla.puntajes[0].fecha && !!tabla.jugadores.Tania.logros.primera_pieza, JSON.stringify(tabla.puntajes));
await abrir('?efectos=0');
ok('el título muestra la fila en la tabla', (await ev(`${J}('Titulo').filasPuntajes.list.filter(o=>o.type==='Text').map(o=>o.text).join(' ')`)).includes('Tania'));
await foto('17c_titulo_con_puntaje');
await tecla('l', 'KeyL'); await cuadros(3);
ok('L abre los logros del jugador', await ev(`${J}('Titulo').panelLogros.visible`));
await ev(`import('/src/sed/logros.js').then(m=>${J}('Titulo')._abrirFicha(m.LOGROS[5]))`); await cuadros(3);
const ficha2 = await ev(`JSON.stringify(${J}('Titulo')._modal.caja.list.filter(o=>o.type==='Text').map(o=>o.text))`);
ok('ficha de «Doble husillo»: cómo se gana en palabras simples y «Bloqueado»', ficha2.includes('Doble husillo: ten las 2 CNC fresando al mismo tiempo durante 30 s en total') && ficha2.includes('Bloqueado'), ficha2);
await foto('17d_ficha_bloqueada');
await tecla('Escape', 'Escape'); await tecla('Escape', 'Escape'); await cuadros(2);
await ev(`${J}('Titulo').botonBorrar.emit('pointerup')`); await cuadros(3);
ok('«Borrar puntajes» pide confirmación dentro del juego', await ev(`!!${J}('Titulo')._modal`));
await foto('17e_confirmar_borrar');
await tecla('Escape', 'Escape'); await cuadros(2);
ok('Cancelar (Esc) no borra', (await guardado()).puntajes.length === 1);
await ev(`${J}('Titulo').botonBorrar.emit('pointerup')`); await cuadros(2);
await ev(`(()=>{const m=${J}('Titulo')._modal.caja;m.list.find(o=>o.type==='Rectangle'&&o.input&&o.fillColor===${ROJO_MODAL}).emit('pointerup');})()`); await cuadros(3);
const trasBorrar = await guardado();
ok('confirmar borra la tabla y conserva los logros', trasBorrar.puntajes.length === 0 && !!trasBorrar.jugadores.Tania.logros.primera_pieza);
// Sin almacenamiento (incógnito o ZIP con bloqueo): el juego funciona igual y no muestra errores.
await ev(`Object.defineProperty(window,'localStorage',{get(){throw new Error('bloqueado')}})`);
await ev(`${J}('Titulo').scene.restart()`); await cuadros(4);
ok('con localStorage bloqueado el título se dibuja sin errores', await ev(`${J}('Titulo').scene.isActive()`));

// ---- 8. Tutorial: un botón por paso ----
await abrir('?efectos=0');
await ev(`${J}('Titulo')._iniciar(true)`); for (let i = 0; i < 40; i++) { await sl(500); if (await ev(`${J}('Planta').scene.isActive() && ${J}('Tutorial').scene.isActive()`)) break; } await sl(1500);
// Presentación de la fábrica (19.16, punto D): sale sola al empezar el tutorial; Espacio avanza y Esc la salta.
// El viaje de la cámara es un tween (650 ms; 450 ms la vuelta): con el Edge sin ventana a 1–3 fps tarda varios segundos reales,
// así que se espera a que la cámara llegue (como en claro-navegador) en vez de leer el zoom una sola vez.
ok('tutorial: primero la presentación de la fábrica, con la cámara en la Fresadora 2', (await esperar(`${J}('Presentacion').abierto`, 8000)) && (await esperar(`${J}('Planta').vista.zoom > 1.5`, 15000)) && (await ev(`${J}('Presentacion').placa.texto.text`)) === 'Fresadora 2');
await foto('17_presentacion');
await tecla(' ', 'Space'); await sl(1200);
ok('tutorial: Espacio pasa a la Fresadora 1', (await ev(`${J}('Presentacion').placa.texto.text`)) === 'Fresadora 1');
await tecla('Escape', 'Escape');
ok('tutorial: Esc salta la presentación y la vista vuelve', (await esperar(`!${J}('Presentacion').abierto && ${J}('Planta').vista.zoom === 1.1`, 20000)) && !(await ev(`${J}('MenuPausa').scene.isActive()`)));
await ev(`${J}('Planta').reloj.pausar()`);
const paso = () => ev(`${J}('Tutorial').guia.paso.id`);
const llegar = async (id, accion) => { for (let i = 0; i < 14; i++) { if ((await paso()) === id) return true; if (accion && i % 4 === 0) await accion(); await sl(700); } return (await paso()) === id; };
ok('tutorial: sin intro ni cuenta, primer paso «ir»', (await paso()) === 'ir' && !(await ev(`${J}('Ayuda').scene.isActive()`)));
await foto('18_tutorial_ir');
const pulsa = (k, c, seg = 0) => async () => { await tecla(k, c); if (seg) await correr(seg); await cuadros(2); };
ok('tutorial: X → llegar', await llegar('llegar', pulsa('x', 'KeyX')));
await correr(2);
ok('tutorial: A → meter', await llegar('meter', pulsa('a', 'KeyA')));
ok('tutorial: D → cerrar', await llegar('cerrar', pulsa('d', 'KeyD')));
ok('tutorial: S → fresar', await llegar('fresar', pulsa('s', 'KeyS')));
ok('tutorial: G → panel', await llegar('panel', pulsa('g', 'KeyG')));
await foto('19_tutorial_panel');
ok('tutorial: abrir el panel → esperar', await llegar('esperar', async () => { await ev(`${J}('HUDMaquina').abrir('CNC1','CNC 1')`); await cuadros(2); }));
await ev(`${J}('HUDMaquina').cerrar()`);
// Punto 2 con el tutorial: el Inspector oculta la caja y la flecha; su texto queda como una línea pequeña arriba.
await tecla('i', 'KeyI'); await cuadros(3);
ok('tutorial + Inspector: caja y flecha ocultas, el paso va en una línea pequeña arriba', !(await ev(`${J}('Tutorial').sys.settings.visible`)) && (await ev(`${J}('Inspector').lineaTutorial.visible && ${J}('Inspector').lineaTutorial.text.startsWith('Tutorial · ')`)));
await foto('19b_tutorial_inspector');
await tecla('i', 'KeyI'); await cuadros(3);
ok('al cerrar el Inspector vuelve la caja del tutorial', await ev(`${J}('Tutorial').sys.settings.visible`));
ok('tutorial: tras fresar, «ir» otra vez', await llegar('ir2', async () => { await correr(10.5); }));
ok('tutorial: X → abrir2', await llegar('abrir2', pulsa('x', 'KeyX', 2)));
ok('tutorial: A → sacar', await llegar('sacar', pulsa('a', 'KeyA')));
ok('tutorial: D → herramienta (Fase 2)', await llegar('herramienta', pulsa('d', 'KeyD')));
ok('tutorial: la herramienta de la CNC 2 empieza en Alerta_Vibracion', (await ev(`${J}('Planta').celda.herramientas.estado('CNC2')`)) === 'Alerta_Vibracion');
await foto('19c_tutorial_herramienta');
ok('tutorial: tras mirarla → preventivo', await llegar('preventivo', async () => { await sl(1500); await cuadros(3); }));
ok('tutorial: V (cambio preventivo de la herramienta que vibra, +30) → markov', await llegar('markov', pulsa('v', 'KeyV')) && (await ev(`${J}('Planta').celda.herramientas.cambio.CNC2`)) === true);
ok('tutorial: M abre el panel → exportar', await llegar('exportar', pulsa('m', 'KeyM')));
ok('tutorial: E y «CSV» descargan el log → agv', await llegar('agv', async () => { if (!(await ev(`${J}('HUDGeneral').menuExportarAbierto`))) await tecla('e', 'KeyE'); await ev(`${J}('HUDGeneral').botonesExportar.csv.emit('pointerup')`); await cuadros(2); }));
await tecla('e', 'KeyE'); await cuadros(2);
await tecla('m', 'KeyM'); await cuadros(2);
ok('tutorial: W → ciclo', await llegar('ciclo', pulsa('w', 'KeyW')));
ok('tutorial: tras el ciclo → deadlock1', await llegar('deadlock1', async () => { await correr(9.5); }));
ok('tutorial: W → deadlock2', await llegar('deadlock2', pulsa('w', 'KeyW')));
ok('tutorial: Q traba la celda y llega al final', (await llegar('fin', pulsa('q', 'KeyQ'))) && (await ev(`${J}('Planta').celda.deadlock`)));
await foto('20_tutorial_fin');

console.log('rechazos:', await ev("sessionStorage.getItem('rej')"));
console.log('errores de página:', errs.length); errs.slice(0, 4).forEach((e) => console.log(e));
edge.kill(); process.exit(filas.some((f) => f.startsWith('FALLA')) || errs.length ? 1 : 0);
