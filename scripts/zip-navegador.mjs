// Prueba del ZIP de entrega de la Fase 2 (guía del Laboratorio 2, sección 5.11): descomprime entrega/Grupo2_RoboCell_Fase2.zip en
// una carpeta temporal, la sirve como archivos estáticos (como la previsualización del aula virtual), abre el juego en Edge sin
// ventana y comprueba que carga sin errores ni 404, que Phaser llega por CDN y que el log se DESCARGA de verdad (CSV y XES llegan a
// la carpeta de descargas). Uso: node scripts/zip-navegador.mjs   (necesita Python para descomprimir y Microsoft Edge)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';

const ZIP = 'entrega/Grupo2_RoboCell_Fase2.zip';
if (!fs.existsSync(ZIP)) { console.log(`Falta ${ZIP}: ejecuta npm run empaquetar`); process.exit(1); }
const mb = fs.statSync(ZIP).size / 1048576;
const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'zip-'));
const descargas = fs.mkdtempSync(path.join(os.tmpdir(), 'desc-'));
execFileSync('python', ['-c', 'import sys,zipfile;zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])', ZIP, raiz]);

// Servidor estático mínimo; anota cada respuesta 404.
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const faltan = [];
const servidor = http.createServer((q, r) => {
  const ruta = path.join(raiz, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!ruta.startsWith(raiz) || !fs.existsSync(ruta)) { faltan.push(q.url); r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': TIPOS[path.extname(ruta)] ?? 'application/octet-stream' });
  fs.createReadStream(ruta).pipe(r);
});
await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
const web = servidor.address().port;

const P = 9800 + Math.floor(Math.random() * 150);
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
const edge = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${P}`, '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--window-size=1280,720', `--user-data-dir=${fs.mkdtempSync(path.join(os.tmpdir(), 'zp-'))}`, 'about:blank'], { stdio: 'ignore' });
const sl = (ms) => new Promise((r) => setTimeout(r, ms)); await sl(3000);
const salir = (codigo) => { edge.kill(); servidor.close(); process.exit(codigo); };
setTimeout(() => { console.log('TIEMPO AGOTADO'); salir(2); }, 300000);
const t = (await (await fetch(`http://127.0.0.1:${P}/json`)).json()).find((x) => x.type === 'page');
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let n = 0; const pend = {}; const errs = []; const ajenos = new Set(); const malas = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.method === 'Runtime.executionContextCreated') { const c = m.params.context; if (String(c.origin).startsWith('chrome-extension') || c.auxData?.type === 'isolated') ajenos.add(c.id); }
  if (m.id && pend[m.id]) pend[m.id](m.result ?? m.error);
  if (m.method === 'Runtime.exceptionThrown' && !ajenos.has(m.params.exceptionDetails.executionContextId) && !JSON.stringify(m.params).includes('extension')) errs.push((m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text ?? '').slice(0, 400));
  if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) malas.push(`${m.params.response.status} ${m.params.response.url}`);
};
const send = (method, params = {}) => Promise.race([new Promise((r) => { pend[++n] = r; ws.send(JSON.stringify({ id: n, method, params })); }), sl(30000).then(() => ({}))]);
const ev = async (x) => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) console.log('  excepción:', x.slice(0, 80), r.exceptionDetails.exception?.description?.slice(0, 200)); return r.result?.value; };
await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable'); await send('Emulation.setFocusEmulationEnabled', { enabled: true });
await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: descargas });
const cuadros = async (k = 3) => { const f0 = (await ev('window.juego ? window.juego.loop.frame : -1')) ?? -1; for (let i = 0; i < 100; i++) { await sl(100); if (((await ev('window.juego ? window.juego.loop.frame : -1')) ?? -1) >= f0 + k) return; } };
const J = 'window.juego.scene.getScene';
const filas = []; const ok = (nombre, cond, dato = '') => { filas.push(`${cond ? 'ok   ' : 'FALLA'} ${nombre} ${dato}`); console.log(filas.at(-1)); };
const archivos = () => fs.readdirSync(descargas).filter((f) => !f.endsWith('.crdownload') && !f.endsWith('.tmp'));
const esperarArchivo = async (ext) => { for (let i = 0; i < 60; i++) { const f = archivos().find((x) => x.endsWith(ext)); if (f) return f; await sl(250); } return null; };

ok('5.11: el ZIP pesa menos de 5 MB y tiene index.html en la raíz', mb < 5 && fs.existsSync(path.join(raiz, 'index.html')), `${mb.toFixed(3)} MB`);
// Jugador guardado antes de cargar el juego (como si ya hubiera escrito su nombre), para ir directo al título.
await send('Page.navigate', { url: `http://127.0.0.1:${web}/` }); await sl(1500);
await ev(`localStorage.setItem('robocell-tycoon-2.5d', JSON.stringify({version:2,ultimo:'Prueba',jugadores:{Prueba:{mejorPuntaje:0,logros:{}}},puntajes:[]}))`);
await send('Page.navigate', { url: `http://127.0.0.1:${web}/?intro=0&efectos=0` });
for (let i = 0; i < 60; i++) { await sl(1000); if (await ev(`!!(window.juego&&${J}('Titulo')?.scene.isActive())`)) break; }
ok('5.11: el juego carga desde el ZIP (Phaser por CDN) y muestra el título', await ev(`typeof Phaser==='object'&&!!${J}('Titulo')?.scene.isActive()`), await ev(`Phaser.VERSION`));

// Log desde el título: modo rápido de 300 casos, descarga real del CSV y del XES.
await ev(`${J}('Titulo')._generarLog()`);
for (let i = 0; i < 160 && !(await ev(`!!${J}('Titulo').ultimoLog`)); i++) await sl(250);
const csv = await esperarArchivo('.csv'); const xes = await esperarArchivo('.xes');
const txtCsv = csv ? fs.readFileSync(path.join(descargas, csv), 'utf8') : '';
const txtXes = xes ? fs.readFileSync(path.join(descargas, xes), 'utf8') : '';
const casos = new Set(txtCsv.replace(/^\uFEFF/, '').trim().split(/\r?\n/).slice(1).map((l) => l.split(',')[0])).size;
ok('5.11: «Generar log» descarga el CSV a la carpeta de descargas', !!csv && txtCsv.startsWith('\uFEFFCase_ID,Activity'), `${csv} · ${casos} casos`);
ok('5.11: y también el XES, con una traza por caso', !!xes && (txtXes.match(/<trace>/g) || []).length === 300, `${xes} · ${(txtXes.match(/<trace>/g) || []).length} trazas`);
const ref = fs.readFileSync('analisis/logs/entrega/base.csv', 'utf8');
ok('5.11: el CSV descargado desde el ZIP es idéntico al log base de Node', txtCsv === ref, `${txtCsv.length} = ${ref.length} caracteres`);

// Log de una partida: E abre el menú y «CSV» descarga.
// Página nueva para la partida (como un jugador que vuelve a entrar).
await send('Page.navigate', { url: `http://127.0.0.1:${web}/?intro=0&efectos=0` });
for (let i = 0; i < 60; i++) { await sl(1000); if (await ev(`!!(window.juego&&${J}('Titulo')?.scene.isActive())`)) break; }
await ev(`${J}('Titulo')._iniciar(false)`);
for (let i = 0; i < 40; i++) { await sl(500); if (await ev(`${J}('Planta').scene.isActive() && !!${J}('Planta').celda`)) break; }
await ev(`(()=>{const P=${J}('Planta');P.reloj.reanudar();P.piloto.activar();for(let i=0;i<120;i++)P.reloj.avanzar(0.5);P.reloj.pausar();return 1})()`);
await cuadros(3);
// Con el mismo nombre que el CSV del título, Edge sobrescribe el archivo: se detecta por la fecha de modificación.
const hora = (f) => fs.statSync(path.join(descargas, f)).mtimeMs;
const antes = new Map(archivos().map((f) => [f, hora(f)]));
await ev(`${J}('HUDGeneral').alternarMenuExportar()`); await cuadros(2);
await ev(`${J}('HUDGeneral').botonesExportar.csv.emit('pointerup')`);
let nuevo = null; for (let i = 0; i < 40 && !nuevo; i++) { await sl(250); nuevo = archivos().find((f) => f.endsWith('.csv') && antes.get(f) !== hora(f)); }
const eventos = await ev(`${J}('Planta').registrador.resumen.eventos`);
const lineas = nuevo ? fs.readFileSync(path.join(descargas, nuevo), 'utf8').trim().split(/\r?\n/).length - 1 : -1;
ok('5.11: en una partida, el botón CSV del menú Log descarga el log con una fila por evento', !!nuevo && lineas === eventos && eventos > 0, `${nuevo} · ${lineas} filas`);

ok('5.11: sin errores de JavaScript', errs.length === 0, errs.join(' | '));
// Contador público: el ZIP no trae /api, así que su único 404 esperado es GET /api/estadisticas (y nada se envía después).
const deApi = (u) => /\/api\//.test(u);
ok('contador público: sin /api queda apagado, sin insignia y sin enviar eventos', (await ev('window.contadorPublico.disponible')) === false
  && (await ev('window.contadorPublico.datos === null')) && ![...faltan, ...malas].some((u) => /\/api\/evento/.test(u)), [...faltan, ...malas].filter(deApi).join(' '));
ok('5.11: sin respuestas 404 ni otros errores de red (fuera de /api)', faltan.filter((u) => !deApi(u)).length === 0 && malas.filter((u) => !deApi(u)).length === 0, [...faltan, ...malas].join(' '));
fs.writeFileSync('docs/datos/zip_511.json', JSON.stringify({ zip: ZIP, mb: +mb.toFixed(3), filas }, null, 1));
salir(filas.some((f) => f.startsWith('FALLA')) ? 1 : 0);
