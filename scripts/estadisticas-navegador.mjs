// Contador público en el navegador (Edge sin ventana, CDP), contra el build (dist/) servido de dos formas:
//   A. Con /api: la función netlify/functions/estadisticas.mjs conectada a un almacén EN MEMORIA, sembrado con 30 días de datos
//      SIMULADOS (solo para la prueba y las capturas; no son datos reales). Comprueba la insignia del menú, que la visita se cuenta
//      una sola vez por día (al recargar no se repite), el panel MÁS → Estadísticas (totales, gráfica, año, actividad, nota),
//      que empezar un turno envía «partida_iniciada» y que los cuerpos enviados no llevan el nombre del jugador.
//   B. Sin /api (como el ZIP en un servidor estático): 404 en /api, el contador queda apagado, la insignia no sale, el panel
//      muestra el aviso y el juego empieza igual, sin excepciones.
// Uso: npm run build && node scripts/estadisticas-navegador.mjs   (capturas en docs/capturas/contador_*.png)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { crearManejador, aplicarEvento, Rafagas } from '../netlify/functions/estadisticas.mjs';

const DIST = path.resolve('dist');
if (!fs.existsSync(path.join(DIST, 'index.html'))) { console.log('Falta dist/: ejecuta npm run build'); process.exit(1); }

// Almacén en memoria con la interfaz de Netlify Blobs.
class Almacen {
  constructor() { this.valor = null; this.etag = 0; }
  async get() { return this.valor ? structuredClone(this.valor) : null; }
  async getWithMetadata() { return this.valor ? { data: structuredClone(this.valor), etag: String(this.etag) } : null; }
  async setJSON(_k, v, { onlyIfMatch, onlyIfNew } = {}) {
    if ((onlyIfNew && this.valor) || (onlyIfMatch && onlyIfMatch !== String(this.etag))) return { modified: false };
    this.valor = JSON.parse(JSON.stringify(v));
    return { modified: true, etag: String(++this.etag) };
  }
}
const almacen = new Almacen();
// Siembra: 30 días SIMULADOS con un patrón fijo (para ver la gráfica con barras), más algo de actividad reciente.
{
  let d = null;
  const ahora = Date.now();
  for (let i = 29; i >= 1; i--) {
    const t = ahora - i * 86400_000;
    const visitas = [2, 5, 3, 8, 4, 1, 0, 6, 9, 7][i % 10];
    const partidas = visitas === 0 ? 0 : visitas + (i % 3);
    for (let k = 0; k < visitas; k++) d = aplicarEvento(d, { tipo: 'visita', turno: null, cantidad: 1 }, t);
    for (let k = 0; k < partidas; k++) d = aplicarEvento(d, { tipo: 'partida_iniciada', turno: 1 + (k % 3), cantidad: 1 }, t);
    if (partidas > 2) d = aplicarEvento(d, { tipo: 'turno_ganado', turno: 1, cantidad: 1 }, t);
    if (i % 4 === 0) d = aplicarEvento(d, { tipo: 'deadlock', turno: 2, cantidad: 1 }, t);
    d = aplicarEvento(d, { tipo: 'pieza', turno: null, cantidad: 3 + (i % 5) }, t);
  }
  const recientes = [['tutorial_completo', null, 50], ['log_exportado', null, 40], ['turno_perdido', 3, 31], ['pieza', null, 22], ['deadlock', 2, 18], ['turno_ganado', 2, 9], ['partida_iniciada', 3, 5]];
  for (const [tipo, turno, minutos] of recientes) d = aplicarEvento(d, { tipo, turno, cantidad: tipo === 'pieza' ? 4 : 1 }, ahora - minutos * 60_000);
  almacen.valor = d;
}
const VISITAS_SEMBRADAS = almacen.valor.totales.visita;
const recibidos = []; // cuerpos de POST /api/evento tal como llegaron
const manejar = crearManejador({ obtenerAlmacen: () => almacen, rafagas: new Rafagas() });

const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' };
function servidor(conApi) {
  return http.createServer(async (q, r) => {
    const url = new URL(q.url, 'http://x');
    if (url.pathname.startsWith('/api/')) {
      if (!conApi) { r.writeHead(404, { 'content-type': 'text/html' }); r.end('<h1>404</h1>'); return; }
      const trozos = [];
      for await (const t of q) trozos.push(t);
      const cuerpo = Buffer.concat(trozos).toString('utf8');
      if (q.method === 'POST') recibidos.push(cuerpo);
      const res = await manejar(new Request(`http://x${q.url}`, { method: q.method, headers: q.headers, body: q.method === 'POST' ? cuerpo : undefined }), { ip: '127.0.0.1' });
      r.writeHead(res.status, Object.fromEntries(res.headers));
      r.end(await res.text());
      return;
    }
    const ruta = path.join(DIST, decodeURIComponent(url.pathname).replace(/\/$/, '/index.html'));
    if (!ruta.startsWith(DIST) || !fs.existsSync(ruta)) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': TIPOS[path.extname(ruta)] ?? 'application/octet-stream' });
    fs.createReadStream(ruta).pipe(r);
  });
}
const conApi = servidor(true);
const sinApi = servidor(false);
await new Promise((ok) => conApi.listen(0, '127.0.0.1', ok));
await new Promise((ok) => sinApi.listen(0, '127.0.0.1', ok));
const WEB_A = `http://127.0.0.1:${conApi.address().port}`;
const WEB_B = `http://127.0.0.1:${sinApi.address().port}`;

const P = 9500 + Math.floor(Math.random() * 150);
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
const edge = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${P}`, '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--window-size=960,540', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', `--user-data-dir=${fs.mkdtempSync(path.join(os.tmpdir(), 'ce-'))}`, 'about:blank'], { stdio: 'ignore' });
const sl = (ms) => new Promise((r) => setTimeout(r, ms)); await sl(3000);
const salir = (codigo) => { edge.kill(); conApi.close(); sinApi.close(); process.exit(codigo); };
setTimeout(() => { console.log('TIEMPO AGOTADO'); salir(2); }, 400000);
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
const cuadros = async (k = 3) => { const f0 = (await ev('window.juego ? window.juego.loop.frame : -1')) ?? -1; for (let i = 0; i < 100; i++) { await sl(100); if (((await ev('window.juego ? window.juego.loop.frame : -1')) ?? -1) >= f0 + k) return; } };
const esperar = async (cond, ms = 30000) => { for (let i = 0; i < ms; i += 250) { if (await ev(cond)) return true; await sl(250); } return false; };
const foto = async (nombre) => { await cuadros(5); const s = await send('Page.captureScreenshot', { format: 'png' }); if (s.data) fs.writeFileSync(`docs/capturas/contador_${nombre}.png`, Buffer.from(s.data, 'base64')); };
const J = 'window.juego.scene.getScene';
const T = `${J}('Titulo')`;
const filas = []; const ok = (nombre, cond, dato = '') => { filas.push(`${cond ? 'ok   ' : 'FALLA'} ${nombre} ${dato}`); console.log(filas.at(-1)); };

/** Abre el juego en `web` con el jugador «Prueba» ya guardado (sin la ventana del nombre). */
async function abrir(web, limpiar = true) {
  await ev('window.__vieja = true');
  await send('Page.navigate', { url: `${web}/?intro=0&efectos=0` });
  await esperar('!window.__vieja');
  if (limpiar) {
    await ev(`localStorage.setItem('robocell-tycoon-2.5d', JSON.stringify({version:2,ultimo:'Prueba',jugadores:{Prueba:{mejorPuntaje:0,logros:{},historiaVista:true}},puntajes:[]}))`);
    await ev('window.__vieja = true');
    await send('Page.reload');
    await esperar('!window.__vieja');
  }
  return esperar(`!!(window.juego && ${T}?.scene.isActive() && ${T}._fase === 'menu')`, 60000);
}

// ---------------- A. Con /api ----------------
console.log(`A. Con /api (${WEB_A})`);
await send('Page.navigate', { url: `${WEB_A}/?contador=0` }); await sl(1000); // abre el origen para poder limpiar localStorage
await ev('localStorage.clear()');
ok('A: el juego carga y muestra el menú', await abrir(WEB_A));
ok('A: el contador encuentra el servicio', await esperar('window.contadorPublico.disponible === true', 20000));
ok('A: la insignia del menú se ve con partidas y visitas', await esperar(`${T}.insigniaMundo.visible && /^🌍 \\d[\\d.]* partidas · \\d[\\d.]* visitas$/.test(${T}.txtMundo.text)`, 15000), await ev(`${T}.txtMundo.text`));
await sl(1500);
// Se mira lo que CONTÓ el servidor: si la página se recarga antes de que termine el primer envío, el navegador puede repetirlo
// (la marca del día se escribe al confirmarse) y el freno de ráfagas del servidor lo rechaza.
const contadas = () => almacen.valor.totales.visita - VISITAS_SEMBRADAS;
const visitasA = contadas();
ok('A: la visita se cuenta una vez', visitasA === 1, `(${visitasA}; envíos ${recibidos.filter((c) => JSON.parse(c).tipo === 'visita').length})`);
ok('A: la marca del día queda en localStorage', /^\d{4}-\d{2}-\d{2}$/.test(await ev(`localStorage.getItem('robocell-contador-visita')`) ?? ''));
const caja = await ev(`(()=>{const c=${T}.insigniaMundo;const b=c.getBounds();return {x:b.x,y:b.y,w:b.width,h:b.height}})()`);
ok('A: la insignia queda abajo, sin tapar el récord, el globo ni Rocío', caja && caja.y > 480 && caja.x >= 220 && caja.x + caja.w <= 478, JSON.stringify(caja));
await foto('menu');

// MÁS → Estadísticas.
await ev(`${T}._verSubmenu(true)`); await cuadros(10);
ok('A: MÁS tiene el botón «Estadísticas»', await ev(`${T}.botonesMas.map(b=>b.texto.text).includes('Estadísticas')`), await ev(`${T}.botonesMas.map(b=>b.texto.text).join(' | ')`));
await foto('submenu');
await ev(`${T}.botonesMas.find(b=>b.texto.text==='Estadísticas').activar()`);
ok('A: el panel se abre con datos', await esperar(`${T}.panelEstadisticas.visible && ${T}.panelEstadisticas.estado === 'listo'`, 15000));
const textos = await ev(`${T}.panelEstadisticas.textos.list.map(o=>o.text ?? o.texto?.text ?? '').join(' | ')`);
ok('A: totales, gráfica de 30 días, resumen del año y actividad', /PARTIDAS JUGADAS/.test(textos) && /VISITAS/.test(textos) && /Últimos 30 días/.test(textos) && /Resumen \d{4}/.test(textos) && /Turnos ganados/.test(textos) && /Logs exportados/.test(textos) && /Actividad reciente/.test(textos));
ok('A: 30 barras en la gráfica', (await ev(`${T}.panelEstadisticas.geoGrafica.barras.length`)) === 30);
ok('A: actividad como «hace 5 min · alguien …»', /hace \d+ min \| · alguien (empezó|ganó|perdió)/.test(textos), (textos.match(/hace[^|]*\| · [^|]*/) ?? [''])[0]);
ok('A: la nota de privacidad', (await ev(`${T}.panelEstadisticas.nota.text`)).startsWith('Contamos partidas de forma anónima para medir el uso del juego.'));
// Ayuda al pasar el mouse sobre la barra de hoy.
// Coordenadas lógicas (960 x 540) → píxeles de la página (el lienzo se escala para caber en la ventana).
const hoy = await ev(`(()=>{const g=${T}.panelEstadisticas.geoGrafica;const b=g.barras.at(-1);const r=window.juego.canvas.getBoundingClientRect();return {x:r.left+b.cx*r.width/960,y:r.top+(g.base-20)*r.height/540}})()`);
await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: hoy.x - 30, y: hoy.y }); await cuadros(3);
await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: hoy.x, y: hoy.y });
ok('A: al pasar el mouse por una barra sale su día', await esperar(`${T}.panelEstadisticas.globo.visible && /partida/.test(${T}.panelEstadisticas.globoTexto.text)`, 15000), await ev(`${T}.panelEstadisticas.globoTexto.text`));
await foto('estadisticas');
await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
ok('A: Esc cierra el panel', await esperar(`!${T}.panelEstadisticas.visible`, 10000));

// Recargar el mismo día: no se cuenta otra visita.
ok('A: al recargar vuelve el menú', await abrir(WEB_A, false));
await esperar('window.contadorPublico.disponible === true', 20000); await sl(1500);
const visitasA2 = contadas();
ok('A: recargar el mismo día no cuenta otra visita', visitasA2 === 1, `(${visitasA2})`);

// Empezar el turno 1: «partida_iniciada» con turno 1.
await ev(`${T}._iniciar(false)`);
ok('A: el turno empieza', await esperar(`${J}('Planta')?.scene.isActive() && !!${J}('Planta').celda`, 60000));
for (let i = 0; i < 40 && !recibidos.includes('{"tipo":"partida_iniciada","turno":1}'); i++) await sl(250);
ok('A: se envía «partida_iniciada» del turno 1', recibidos.includes('{"tipo":"partida_iniciada","turno":1}'), recibidos.join(' '));
ok('A: ningún envío lleva el nombre del jugador ni campos extra', recibidos.every((c) => !c.includes('Prueba') && Object.keys(JSON.parse(c)).every((k) => ['tipo', 'turno', 'cantidad'].includes(k))));
ok('A: nada quedó guardado con nombre o IP', !JSON.stringify(almacen.valor).includes('Prueba') && !JSON.stringify(almacen.valor).includes('127.0.0.1'));

// ---------------- B. Sin /api ----------------
console.log(`B. Sin /api (${WEB_B})`);
const antes = recibidos.length;
await send('Page.navigate', { url: `${WEB_B}/?contador=0` }); await sl(1000);
await ev('localStorage.clear()');
ok('B: el juego carga y muestra el menú', await abrir(WEB_B));
ok('B: el contador queda apagado', await esperar('window.contadorPublico.disponible === false', 20000));
await cuadros(10);
ok('B: la insignia no se muestra', !(await ev(`${T}.insigniaMundo.visible`)));
await ev(`${T}._verSubmenu(true)`); await cuadros(6);
await ev(`${T}.botonesMas.find(b=>b.texto.text==='Estadísticas').activar()`);
ok('B: «Estadísticas» muestra el aviso sin contador', await esperar(`${T}.panelEstadisticas.visible && ${T}.panelEstadisticas.estado === 'sin_servicio'`, 10000));
await foto('sin_servidor');
await ev(`${T}._verEstadisticas(false)`); await ev(`${T}._verSubmenu(false)`);
await ev(`${T}._iniciar(false)`);
ok('B: el turno empieza igual', await esperar(`${J}('Planta')?.scene.isActive() && !!${J}('Planta').celda`, 60000));
await cuadros(20);
ok('B: no se envió ningún evento', recibidos.length === antes);
ok('sin excepciones en las dos pruebas', errs.length === 0, errs.join(' / ').slice(0, 300));

fs.writeFileSync('docs/datos/contador_navegador.json', JSON.stringify({ fecha: new Date().toISOString().slice(0, 10), filas, enviados: recibidos }, null, 1));
const fallas = filas.filter((f) => f.startsWith('FALLA')).length;
console.log(fallas ? `${fallas} FALLAS` : 'TODO OK');
salir(fallas ? 1 : 0);
