// Juego más claro en el navegador (docs/GDD.md, sección 19.16) con Edge sin ventana (CDP), contra el servidor de desarrollo:
//   - Menú: solo JUGAR, TUTORIAL y MÁS; ↑ ↓ (o W S) mueven el foco, Enter elige, Esc vuelve; «👤 nombre ▾», récord = tabla,
//     Rocío saluda sin tapar MÁS y no queda la línea de atajos.
//   - «Cómo jugar» (3 pestañas) antes del turno 1: Tu fábrica, Misión y teclas, Colores y teoría; fábrica desenfocada detrás.
//   - Nombres sencillos en Modo juego (barra, panel, etiqueta al pasar el mouse) y técnicos en Modo análisis; el log no cambia.
//   - Tutorial: presentación de la fábrica (Fresadora 2, Fresadora 1, Brazo, Mesa, Carritos); Espacio avanza y Esc salta.
//   - Celular: el menú cabe y se puede tocar.
// Uso: node scripts/claro-navegador.mjs <puerto>   (capturas en docs/capturas/claro_*.png)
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
const foto = async (nombre) => { await cuadros(4); const s = await send('Page.captureScreenshot', { format: 'png' }); if (s.data) fs.writeFileSync(`docs/capturas/claro_${nombre}.png`, Buffer.from(s.data, 'base64')); };
const VK = { ArrowRight: 39, ArrowLeft: 37, ArrowUp: 38, ArrowDown: 40, w: 87, s: 83, t: 84, c: 67, z: 90, a: 65, d: 68, f: 70, g: 71, v: 86, o: 79, m: 77, e: 69, l: 76, i: 73, n: 78, x: 88, r: 82, h: 72, ' ': 32, Escape: 27, Enter: 13 };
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

const raton = async (x, y) => { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await cuadros(3); };
const T = `${J}('Titulo')`;
// Sin ?intro=0 sale primero la portada: una tecla pasa al menú (Esc, que en el menú no hace nada más).
const alMenu = async () => { for (let i = 0; i < 6 && (await ev(`${T}._fase`)) !== 'menu'; i++) { await esperar(`${T}._fase==='portada'`, 5000); await tecla('Escape'); await esperar(`${T}._fase==='menu'`, 5000); } await sl(800); };

// ---- 1. Menú principal: récord = tabla, Rocío saluda, teclado ----
await tamano(960, 540);
await abrir('?efectos=0&intro=0');
await ev(`import('/src/guardado.js').then(g=>{g.fijarJugador('Clara');g.marcarHistoria('Clara');g.registrarPuntaje({id:'c1',nombre:'Clara',puntaje:-175,turno:1});return 1})`);
await abrir('?efectos=0&intro=0');
await esperar(`${T}._fase==='menu'`, 15000); await sl(800);
ok('menú: solo JUGAR, TUTORIAL y MÁS; JUGAR es el más grande', (await ev(`${T}.botones.map(b=>b.texto.text).join('|')`)) === '▶ JUGAR|TUTORIAL|MÁS ▾' && (await ev(`${T}.botonJugar.ancho > ${T}.botonTutorial.ancho && ${T}.botonJugar.alto > ${T}.botonTutorial.alto`)));
ok('menú: «👤 Clara ▾» arriba a la derecha', (await ev(`${T}.txtJugador.text`)) === '👤 Clara ▾');
ok('récord del título = el de la tabla (−175, no 100 ni 0)', (await ev(`${T}.txtRecord.text`)) === '🏆 Récord: -175', await ev(`${T}.txtRecord.text`));
ok('Rocío saluda: «¡Hola, Clara! ¿Listo para el turno?»', (await ev(`${T}.globo.texto.text`)) === '¡Hola, Clara! ¿Listo para el turno?');
ok('el globo de Rocío no tapa MÁS', await ev(`(()=>{const a=${T}.globo.getBounds();const m=${T}.botonMas.contenedor.getBounds();return a.x>m.right||a.right<m.x||a.y>m.bottom||a.bottom<m.y})()`));
ok('sin la línea de atajos', !(await ev(`${T}.children.list.some(o=>o.type==='Text'&&o.visible&&/Atajos|T: tutorial|G: generar/.test(o.text))`)));
await foto('menu');
ok('JUGAR empieza con el foco (más grande)', (await ev(`${T}.navPrincipal.indice`)) === 0 && (await ev(`${T}.botonJugar.contenedor.scale`)) > 1.02);
await tecla('ArrowDown'); await esperar(`${T}.navPrincipal.indice===1`, 10000);
ok('↓ pasa el foco a TUTORIAL', (await ev(`${T}.navPrincipal.indice`)) === 1 && (await ev(`${T}.botonTutorial.contenedor.scale`)) > 1.02);
await tecla('s'); await esperar(`${T}.navPrincipal.indice===2`, 10000);
ok('S pasa el foco a MÁS', (await ev(`${T}.navPrincipal.indice`)) === 2);
await tecla('Enter'); await esperar(`${T}.submenu===true`, 10000);
ok('Enter en MÁS abre el submenú con Controles, Logros, Mejores puntajes, Créditos, Ver historia, Generar log y Estadísticas', (await ev(`${T}.submenu`)) === true && (await ev(`${T}.botones.map(b=>b.texto.text).join('|')`)) === 'Controles|Logros|Mejores puntajes|Créditos|Ver historia|Generar log (300 casos)|Ranking|Estadísticas|◀ Volver');
await sl(600); await foto('mas');
await tecla('ArrowDown'); await tecla('ArrowDown'); await esperar(`${T}.navMas.indice===2`, 10000);
ok('↓ ↓ llega a «Mejores puntajes»', (await ev(`${T}.navMas.indice`)) === 2);
await tecla('Enter'); await esperar(`${T}.panelPuntajes.visible`, 10000);
ok('Enter abre «Mejores puntajes» con la tabla y «Borrar puntajes»', (await ev(`${T}.panelPuntajes.visible`)) && (await ev(`${T}.botonBorrar.visible !== false`)));
ok('la tabla y el récord dicen lo mismo', (await ev(`${T}.filasPuntajes.list.filter(o=>o.type==='Text').map(o=>o.text).slice(0,3).join('|')`)) === '1|Clara|-175');
await foto('puntajes');
await tecla('Escape'); await esperar(`!${T}.panelPuntajes.visible`, 10000);
ok('Esc cierra la tabla y deja el submenú', !(await ev(`${T}.panelPuntajes.visible`)) && (await ev(`${T}.submenu`)) === true);
await tecla('Escape'); await esperar(`${T}.submenu===false`, 10000);
ok('Esc otra vez vuelve a los 3 botones con el foco en MÁS', (await ev(`${T}.submenu`)) === false && (await ev(`${T}.navPrincipal.indice`)) === 2);
await tecla('w'); await tecla('w'); await esperar(`${T}.navPrincipal.indice===0`, 10000);
ok('W sube el foco hasta JUGAR', (await ev(`${T}.navPrincipal.indice`)) === 0);

// ---- 2. «Cómo jugar» antes del turno 1 (sin ?intro=0) ----
await abrir('?efectos=0');
await alMenu();
await tecla('Enter'); // JUGAR con el foco
ok('Enter en JUGAR empieza la partida y sale «Cómo jugar» en «1 · Tu fábrica»', (await esperar(`${J}('Ayuda').scene.isActive()`, 30000)) && (await ev(`${J}('Ayuda').pagina`)) === 'fabrica');
await sl(800);
ok('Tu fábrica: 4 tarjetas con recorte (fresadora, brazo, carrito, mesa) y Nueva, Gastada, Vibra, Rota', (await ev(`${J}('Ayuda').tarjetasFabrica.map(t=>t.textos[0].text).join()`)) === 'Fresadora,Brazo robot,Carrito,Mesa' && (await ev(`${J}('Ayuda').etiquetasHerramienta.map(e=>e.texto.text).join()`)) === 'Nueva,Gastada,Vibra,Rota', await ev(`${J}('Ayuda').tarjetasFabrica.map(t=>t.textos[0].text).join()`));
ok('la fábrica se ve desenfocada detrás', (await ev(`(${J}('Ayuda')._filtros||[]).length`)) >= 1);
await foto('fabrica');
await tecla('Enter');
ok('Enter («Siguiente ▶») pasa a «2 · Misión y teclas»', await esperar(`${J}('Ayuda').pagina==='juego'`, 10000));
await foto('mision_teclas');
await tecla('ArrowRight');
ok('→ pasa a «3 · Colores y teoría»', await esperar(`${J}('Ayuda').pagina==='teoria'`, 10000));
await foto('teoria');
await tecla('ArrowLeft'); await tecla('ArrowLeft');
ok('← ← vuelve a «1 · Tu fábrica»', await esperar(`${J}('Ayuda').pagina==='fabrica'`, 10000));
await tecla('Escape');
ok('Esc cierra «Cómo jugar» y quita el desenfoque', (await esperar(`!${J}('Ayuda').scene.isActive()`, 10000)) && (await ev(`${J}('Planta').cameras.main.filters.internal.getActive?.().length ?? 0`)) === 0);
await tecla('Escape'); // salta la tarjeta de misión
await esperar(`!${J}('HUDGeneral').enCuenta`, 8000);
await ev(`${J}('Planta').reloj.pausar()`);

// ---- 3. Nombres sencillos (Modo juego) y técnicos (Modo análisis), etiqueta al pasar el mouse ----
const HG = `${J}('HUDGeneral')`;
const barra = () => ev(`['ir2','ir1','agv2','agv1','fresar2','fresar1'].map(k=>${HG}.controles[k].texto.text.replace(/\\n/g,' ')).join('|')`);
ok('Modo juego: la barra dice Fresadora y Carrito', (await barra()) === 'Ir a Fresadora 2|Ir a Fresadora 1|Atender Carrito 2|Atender Carrito 1|Fresar 2|Fresar 1', await barra());
const pos = JSON.parse(await ev(`(async()=>{const {aPantalla}=await import('/src/iso/proyeccion.js');const {POSICIONES,ALTOS}=await import('/src/config.js');const m=aPantalla(POSICIONES.CNC2.x+0.5,POSICIONES.CNC2.y+0.5,ALTOS.CNC/2);const P=window.juego.scene.getScene('Planta');return JSON.stringify({...P.aPantallaLogica(m.x,m.y),mundo:m})})()`));
await raton(Math.round(pos.x), Math.round(pos.y)); await sl(400);
const etiqueta = await ev(`(()=>{const t=${J}('Planta').txtEtiqueta;return t&&t.visible?t.text:null})()`);
ok('mouse sobre la Fresadora 2: «Fresadora 2 · corta el metal · herramienta: …»', /^Fresadora 2 · corta el metal · herramienta: (Nueva|Gastada|Vibra|Rota)$/.test(etiqueta ?? ''), etiqueta);
ok('la etiqueta queda sobre la máquina', await ev(`(()=>{const t=${J}('Planta').txtEtiqueta;const b=t.getBounds();return Math.abs((b.x+b.width/2)-${pos.mundo.x})<40&&b.bottom<${pos.mundo.y}})()`)); // coordenadas del mundo (la vista tiene zoom)
await foto('etiqueta');
await raton(905, 300); await sl(300); // piso vacío a la derecha (arriba, en (480, 20), ahora está la tecla x8 del HUD)
ok('al salir de la máquina la etiqueta se va', !(await ev(`${J}('Planta').txtEtiqueta?.visible`)));
await tecla('z'); await sl(300);
ok('con teclas no sale ninguna etiqueta', !(await ev(`${J}('Planta').txtEtiqueta?.visible`)));
await ev(`${J}('HUDMaquina').abrir('CNC1','CNC 1')`); await cuadros(3);
ok('panel en Modo juego: «Fresadora 1» con el nombre técnico en pequeño (sección 19.18: «Fresadora 1 · CNC 1»)', (await ev(`${J}('HUDMaquina').titulo.text`)) === 'Fresadora 1' && (await ev(`${J}('HUDMaquina').tituloSigla.text`)) === '· CNC 1');
await tecla('o'); await esperar(`${J}('Planta').enAnalisis`, 10000); await cuadros(4);
ok('Modo análisis (O): barra, panel y mapa con los nombres técnicos', (await barra()) === 'Ir a CNC 2|Ir a CNC 1|Atender AGV 2|Atender AGV 1|CNC 2 · Fresar|CNC 1 · Fresar' && (await ev(`${J}('HUDMaquina').titulo.text`)) === 'CNC 1' && (await ev(`${J}('HUDMaquina').tituloSigla.text`)) === '· Fresadora 1', await barra());
await raton(Math.round(pos.x), Math.round(pos.y)); await sl(400);
ok('Modo análisis: sin etiqueta amarilla (queda la frase de siempre)', !(await ev(`${J}('Planta').txtEtiqueta?.visible`)));
ok('el log no cambia: sus eventos siguen con CNC2, Brazo y AGV', await ev(`(()=>{const f=${J}('Planta').registrador.filas();return Array.isArray(f)&&!/Fresadora|Carrito|Gastada|Vibra/.test(JSON.stringify(f))})()`));
await ev(`${J}('HUDMaquina').cerrar()`);
await tecla('o'); await sl(300);

// ---- 4. Tutorial: presentación de la fábrica (Espacio avanza, Esc salta) ----
await abrir('?efectos=0');
await alMenu();
await tecla('ArrowDown'); await esperar(`${T}.navPrincipal.indice===1`, 10000); await tecla('Enter');
ok('TUTORIAL con el teclado: sale la presentación de la fábrica', await esperar(`${J}('Presentacion').abierto`, 40000));
await sl(1500);
const paradas = [];
for (let i = 0; i < 5; i++) {
  paradas.push(await ev(`${J}('Presentacion').placa.texto.text`));
  if (i === 0) {
    ok('Rocío presenta la fresadora: «Esta es una fresadora (CNC): aquí se hace la pieza.»', (await ev(`${J}('Presentacion').globo.texto.text`)) === 'Esta es una fresadora (CNC): aquí se hace la pieza.');
    ok('la cámara se acerca (zoom > 1.5) y el reloj espera', (await esperar(`${J}('Planta').vista.zoom > 1.5`, 15000)) && (await ev(`${J}('Planta').reloj.enPausa`)));
    ok('durante la presentación el HUD y el tutorial no se ven', !(await ev(`${HG}.sys.isVisible()`)) && !(await ev(`${J}('Tutorial').sys.isVisible()`)));
  }
  await foto(`presentacion_${i + 1}`);
  await tecla(' ');
  if (i < 4) await esperar(`${J}('Presentacion').placa.texto.text!==${JSON.stringify(paradas.at(-1))}`, 10000); else await esperar(`!${J}('Presentacion').abierto`, 10000);
  await sl(900);
}
ok('orden: Fresadora 2, Fresadora 1, Brazo robot, Mesa, Carritos', paradas.join(',') === 'Fresadora 2,Fresadora 1,Brazo robot,Mesa,Carritos', paradas.join(','));
ok('tras la última, Espacio termina', !(await ev(`${J}('Presentacion').abierto`)));
ok('la vista vuelve a la de siempre', await esperar(`(()=>{const v=${J}('Planta').vista;return v.zoom===1.1&&v.sx===0&&v.sy===-28})()`, 20000));
ok('el HUD y el tutorial vuelven y el reloj corre', (await esperar(`${HG}.sys.isVisible()`, 10000)) && (await ev(`${HG}.sys.isVisible() && ${J}('Tutorial').sys.isVisible()`)) && !(await ev(`${J}('Planta').reloj.enPausa`)));
ok('el tutorial habla con nombres sencillos y la sigla la primera vez', /Fresadora 1 \(CNC\)/.test(await ev(`${J}('Tutorial').texto.text`)), await ev(`${J}('Tutorial').texto.text`));
await ev(`${J}('Planta').scene.launch('Presentacion')`); await esperar(`${J}('Presentacion').abierto`); await sl(800);
await tecla('Escape');
ok('Esc salta la presentación sin abrir la pausa', (await esperar(`!${J}('Presentacion').abierto`, 10000)) && !(await ev(`${J}('MenuPausa').scene.isActive()`)));

// ---- 5. Celular (844 x 390, táctil) ----
await tamano(844, 390, true);
await abrir('?efectos=0&intro=0');
await esperar(`${T}._fase==='menu'`, 15000); await sl(800);
ok('celular: el menú cabe y JUGAR mide al menos 44 px reales de alto', await ev(`(()=>{const c=document.querySelector('canvas').getBoundingClientRect();const k=c.height/540;return ${T}.botonJugar.alto*k>=44&&${T}.botonMas.alto*k>=30})()`));
await foto('celular_menu');

console.log('errores', errs);
ok('sin errores de JavaScript', errs.length === 0, errs.slice(0, 3).join(' | '));
console.log(`\n${filas.filter((f) => f.startsWith('ok')).length} de ${filas.length} bien`);
edge.kill(); process.exit(filas.some((f) => f.startsWith('FALLA')) ? 1 : 0);
