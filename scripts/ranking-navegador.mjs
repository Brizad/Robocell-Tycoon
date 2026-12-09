// Ranking público en el navegador (Edge sin ventana, CDP), contra el build (dist/) servido de dos formas:
//   A. Con /api: la función netlify/functions/estadisticas.mjs con un almacén EN MEMORIA sembrado con puntajes SIMULADOS (solo
//      para la prueba y las capturas). Comprueba el récord mundial del menú, MÁS → Ranking (pestañas, medallas, semana sin los
//      viejos), el botón «Publicar mi puntaje» al perder un turno, el apodo ya escrito y editable, el rechazo de un apodo grosero
//      sin guardar nada, «¡Quedaste en el puesto N!», que solo viajan los 6 campos y se guardan 5, que la misma partida no se
//      publica dos veces y que el apodo propio sale resaltado.
//   B. Sin /api (como el ZIP en un servidor estático): sin récord mundial, sin «Ranking» en MÁS y sin botón en Resultados.
// Uso: npm run build && node scripts/ranking-navegador.mjs   (capturas en docs/capturas/ranking_*.png)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { crearManejador, Rafagas } from '../netlify/functions/estadisticas.mjs';
import { agregarPuntaje, CLAVE_RANKING } from '../netlify/lib/ranking.mjs';

const DIST = path.resolve('dist');
if (!fs.existsSync(path.join(DIST, 'index.html'))) { console.log('Falta dist/: ejecuta npm run build'); process.exit(1); }

class Almacen {
  constructor() { this.m = new Map(); this.v = 0; }
  async get(k) { const e = this.m.get(k); return e ? structuredClone(e.valor) : null; }
  async getWithMetadata(k) { const e = this.m.get(k); return e ? { data: structuredClone(e.valor), etag: e.etag } : null; }
  async setJSON(k, valor, { onlyIfMatch, onlyIfNew } = {}) {
    const e = this.m.get(k);
    if ((onlyIfNew && e) || (onlyIfMatch && (!e || e.etag !== onlyIfMatch))) return { modified: false };
    this.m.set(k, { valor: JSON.parse(JSON.stringify(valor)), etag: String(++this.v) });
    return { modified: true };
  }
}
const almacen = new Almacen();
// Siembra SIMULADA: 6 puntajes de hace 20 días (los más altos) y 6 de esta semana.
{
  let d = null;
  const ahora = Date.now();
  const viejos = [['Turbo', 5200, 3, 27], ['Fresa', 4800, 3, 25], ['Ingeniera', 4400, 3, 24], ['Petri', 4100, 3, 23], ['Markov', 3900, 3, 23], ['Lola', 3500, 3, 23]];
  const nuevos = [['Camilo', 3300, 3, 23], ['Sofi', 2900, 3, 23], ['Juanes', 2100, 2, 13], ['Vale', 1600, 2, 11], ['Tato', 900, 1, 5], ['Mia', 450, 1, 3]];
  viejos.forEach(([apodo, puntaje, turno, piezas], i) => { d = agregarPuntaje(d, { apodo, puntaje, turno, piezas }, ahora - 20 * 86400_000 + i * 60_000).datos; });
  nuevos.forEach(([apodo, puntaje, turno, piezas], i) => { d = agregarPuntaje(d, { apodo, puntaje, turno, piezas }, ahora - (6 - i) * 7 * 3600_000).datos; });
  await almacen.setJSON(CLAVE_RANKING, d);
}
const recibidos = [];
const manejar = crearManejador({ obtenerAlmacen: () => almacen, rafagasPuntaje: new Rafagas({ intervaloMs: 0, maximo: 100 }), claveAdmin: () => '' });

const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' };
function servidor(conApi) {
  return http.createServer(async (q, r) => {
    const url = new URL(q.url, 'http://x');
    if (url.pathname.startsWith('/api/')) {
      if (!conApi) { r.writeHead(404, { 'content-type': 'text/html' }); r.end('<h1>404</h1>'); return; }
      const trozos = [];
      for await (const t of q) trozos.push(t);
      const cuerpo = Buffer.concat(trozos).toString('utf8');
      if (q.method === 'POST' && url.pathname === '/api/puntaje') recibidos.push(cuerpo);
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

const P = 9650 + Math.floor(Math.random() * 150);
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
const edge = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${P}`, '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--window-size=960,540', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', `--user-data-dir=${fs.mkdtempSync(path.join(os.tmpdir(), 'rk-'))}`, 'about:blank'], { stdio: 'ignore' });
const sl = (ms) => new Promise((r) => setTimeout(r, ms)); await sl(3000);
const salir = (codigo) => { edge.kill(); conApi.close(); sinApi.close(); process.exit(codigo); };
setTimeout(() => { console.log('TIEMPO AGOTADO'); salir(2); }, 600000);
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
const foto = async (nombre) => { await cuadros(5); const s = await send('Page.captureScreenshot', { format: 'png' }); if (s.data) fs.writeFileSync(`docs/capturas/ranking_${nombre}.png`, Buffer.from(s.data, 'base64')); };
const J = 'window.juego.scene.getScene';
const T = `${J}('Titulo')`;
const R = `${J}('Resultados')`;
const filas = []; const ok = (nombre, cond, dato = '') => { filas.push(`${cond ? 'ok   ' : 'FALLA'} ${nombre} ${dato}`); console.log(filas.at(-1)); };

async function abrir(web, limpiar = true) {
  await ev('window.__vieja = true');
  await send('Page.navigate', { url: `${web}/?intro=0&efectos=0` });
  await esperar('!window.__vieja');
  if (limpiar) {
    await ev(`localStorage.clear(); localStorage.setItem('robocell-tycoon-2.5d', JSON.stringify({version:2,ultimo:'Prueba',jugadores:{Prueba:{mejorPuntaje:0,logros:{},historia:true}},puntajes:[]}))`);
    await ev('window.__vieja = true');
    await send('Page.reload');
    await esperar('!window.__vieja');
  }
  return esperar(`!!(window.juego && ${T}?.scene.isActive() && ${T}._fase === 'menu')`, 60000);
}

/** Empieza el turno 1 y lo deja terminar por tiempo sin jugar (turno perdido: fin de la partida si no se reintenta). */
async function perderTurno() {
  await ev(`${T}._iniciar(false)`);
  if (!(await esperar(`${J}('Planta')?.scene.isActive() && !!${J}('Planta').celda`, 60000))) return false;
  await ev(`(()=>{const P=${J}('Planta');P.reloj.reanudar();for(let i=0;i<380&&!P.celda.terminado;i++)P.reloj.avanzar(0.5);return 1})()`);
  await ev(`(()=>{for(const s of window.juego.scene.scenes)for(const tw of s.tweens?.getTweens?.()??[])try{if(!tw.delay)tw.complete()}catch{}return 1})()`);
  return esperar(`${R}?.scene.isActive() && !!${R}.botonPublicar`, 60000);
}

// ---------------- A. Con /api ----------------
console.log(`A. Con /api (${WEB_A})`);
await send('Page.navigate', { url: `${WEB_A}/?contador=0` }); await sl(800);
ok('A: el juego carga y muestra el menú', await abrir(WEB_A));
ok('A: el ranking responde', await esperar('window.rankingPublico.disponible === true', 20000));
ok('A: «🏆 Récord mundial: Turbo · 5.200» sobre la insignia del contador', await esperar(`${T}.insigniaRecordMundial.visible && ${T}.txtRecordMundial.text === '🏆 Récord mundial: Turbo · 5.200'`, 15000), await ev(`${T}.txtRecordMundial.text`));
const cajaR = await ev(`(()=>{const b=${T}.insigniaRecordMundial.getBounds();return {x:b.x,y:b.y,w:b.width,h:b.height}})()`);
ok('A: la insignia queda abajo, entre el récord y el globo de Rocío', cajaR.y > 450 && cajaR.x >= 220 && cajaR.x + cajaR.w <= 478, JSON.stringify(cajaR));
await cuadros(20); await foto('menu');
await ev(`${T}._verSubmenu(true)`); await cuadros(10);
const visibles = await ev(`${T}.botonesMas.filter(b=>b.contenedor.visible).map(b=>b.texto.text).join(' | ')`);
ok('A: MÁS muestra «Ranking» (9 botones) y esconde las insignias de abajo', /Ranking \| Estadísticas/.test(visibles) && visibles.split(' | ').length === 9 && !(await ev(`${T}.insigniaRecordMundial.visible`)), visibles);
ok('A: los 9 botones de MÁS no se tocan', await ev(`(()=>{const b=${T}.botonesMas.filter(x=>x.contenedor.visible);return b.every((x,i)=>i===0||x.contenedor.y-b[i-1].contenedor.y>=b[i-1].alto+6)})()`));
await foto('mas');
await ev(`${T}.botonesMas.find(b=>b.texto.text==='Ranking').activar()`);
ok('A: MÁS → Ranking abre la pestaña Histórico con el top 10', await esperar(`${T}.panelRanking.visible && ${T}.panelRanking.estado==='listo' && ${T}.panelRanking.ultimasFilas?.length===10`, 15000));
ok('A: medallas 🥇🥈🥉 para los 3 primeros', await ev(`${T}.panelRanking.ultimasFilas.slice(0,4).map(f=>f.puesto).join('')`) === '🥇🥈🥉4.');
await foto('historico');
await ev(`${T}.panelRanking.botonesPestana[1].inactiva.activar()`); await cuadros(4);
ok('A: «Esta semana» deja fuera los de hace 20 días', await ev(`${T}.panelRanking.pestana==='semana' && ${T}.panelRanking.ultimasFilas.length===6 && ${T}.panelRanking.ultimasFilas[0].apodo==='Camilo'`));
await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
ok('A: → pasa a «Recientes» (el más nuevo primero, con «hace…»)', await esperar(`${T}.panelRanking.pestana==='recientes' && ${T}.panelRanking.ultimasFilas[0].apodo==='Mia' && /^hace /.test(${T}.panelRanking.ultimasFilas[0].cuando)`, 10000));
await ev(`${T}._verRanking(false)`); await ev(`${T}._verSubmenu(false)`);

// Fin de la partida: turno 1 perdido por tiempo.
ok('A: al perder el turno, Resultados muestra «🌍 Publicar mi puntaje»', await perderTurno() && await esperar(`${R}.botonPublicar.contenedor.visible`, 15000), await ev(`${R}.botonPublicar?.texto.text`));
ok('A: con la nota «Tu apodo y tu puntaje serán públicos»', (await ev(`${R}.botonPublicar.nota.text`)) === 'Tu apodo y tu puntaje serán públicos');
await foto('resultados');
ok('A: nada se publica sin pulsar el botón', recibidos.length === 0);
await ev(`${R}.botonPublicar.rect.emit('pointerup')`);
ok('A: la ventana trae el apodo del jugador ya escrito', await esperar(`document.getElementById('campo-apodo')?.value === 'Prueba'`, 10000));
await foto('publicar');
// Apodo grosero: el servidor lo rechaza, el juego lo dice y no se guarda nada.
await ev(`document.getElementById('campo-apodo').value = 'malparido'`);
await ev(`${R}.ventanaRanking.publicar()`);
const textosVentana = () => ev(`${R}.ventanaRanking ? ${R}.ventanaRanking.caja.list.filter(o=>o.type==='Text').map(o=>o.text).join(' | ') : ''`);
ok('A: apodo grosero → «Ese apodo no está permitido» y no se guarda', /Ese apodo no está permitido/.test(await textosVentana()) && (await almacen.get(CLAVE_RANKING)).puntajes.length === 12);
ok('A: el juego no incluye la lista de groserías', !fs.readdirSync(path.join(DIST, 'assets')).some((f) => /malparid|hijueput/.test(fs.readFileSync(path.join(DIST, 'assets', f), 'latin1'))));
// Apodo válido (editado).
await ev(`document.getElementById('campo-apodo').value = 'Ana Prueba'`);
await ev(`${R}.ventanaRanking.publicar()`);
ok('A: «¡Quedaste en el puesto N!»', await esperar(`/¡Quedaste en el puesto \\d+!/.test(${R}.ventanaRanking?.caja.list.filter(o=>o.type==='Text').map(o=>o.text).join(' ') ?? '')`, 15000), (await textosVentana()).split(' | ').find((s) => s.startsWith('¡Quedaste')));
const enviado = JSON.parse(recibidos.at(-1));
ok('A: viajan solo apodo, puntaje, turno, piezas, duración e id', JSON.stringify(Object.keys(enviado).sort()) === '["apodo","duracion","id","piezas","puntaje","turno"]' && enviado.apodo === 'Ana Prueba' && enviado.turno === 1 && enviado.duracion === 180, JSON.stringify(enviado));
const guardado = (await almacen.get(CLAVE_RANKING)).puntajes.find((p) => p.apodo === 'Ana Prueba');
ok('A: se guardan solo apodo, puntaje, turno, piezas y fecha', !!guardado && JSON.stringify(Object.keys(guardado).sort()) === '["apodo","fecha","piezas","puntaje","turno"]', JSON.stringify(guardado));
await foto('puesto');
await ev(`${R}.ventanaRanking.cerrar()`); await cuadros(3);
ok('A: el botón queda como «Publicado · puesto N» y ya no se puede pulsar', /Publicado · puesto \d+/.test(await ev(`${R}.botonPublicar.texto.text`)) && !(await ev(`!!${R}.botonPublicar.rect.input?.enabled`)));
const repetido = await fetch(`${WEB_A}/api/puntaje`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: recibidos.at(-1) });
ok('A: la misma partida no se puede publicar dos veces (409)', repetido.status === 409);

// Vuelta al menú: el apodo propio sale resaltado en Recientes.
ok('A: al volver al menú', await abrir(WEB_A, false));
await esperar('window.rankingPublico.disponible === true', 15000);
await ev(`${T}._verSubmenu(true)`); await cuadros(4);
await ev(`${T}.botonesMas.find(b=>b.texto.text==='Ranking').activar()`);
await esperar(`${T}.panelRanking.estado==='listo'`, 10000);
await ev(`${T}.panelRanking.elegir('recientes')`); await cuadros(4);
ok('A: mi apodo sale resaltado («← tú») en Recientes', await ev(`${T}.panelRanking.ultimasFilas[0].apodo==='Ana Prueba' && ${T}.panelRanking.ultimasFilas[0].propio`));
ok('A: ningún texto de la tabla se sale de ella', await ev(`${T}.panelRanking.filas.list.every(o=>o.getBounds().right <= 64 + 832 - 4)`));
await foto('recientes');
ok('A: sin excepciones', errs.length === 0, errs.join(' / ').slice(0, 300));

// ---------------- B. Sin /api ----------------
console.log(`B. Sin /api (${WEB_B})`);
const antes = recibidos.length;
await send('Page.navigate', { url: `${WEB_B}/?contador=0` }); await sl(800);
ok('B: el juego carga y muestra el menú', await abrir(WEB_B));
ok('B: el ranking queda oculto', await esperar('window.rankingPublico.disponible === false', 20000));
await cuadros(6);
ok('B: sin «Récord mundial» en el menú', !(await ev(`${T}.insigniaRecordMundial.visible`)));
await ev(`${T}._verSubmenu(true)`); await cuadros(6);
const visiblesB = await ev(`${T}.botonesMas.filter(b=>b.contenedor.visible).map(b=>b.texto.text).join(' | ')`);
ok('B: MÁS sin «Ranking» (8 botones, sin huecos)', !visiblesB.includes('Ranking') && visiblesB.split(' | ').length === 8 && await ev(`(()=>{const b=${T}.botonesMas.filter(x=>x.contenedor.visible);return b.every((x,i)=>i===0||Math.abs(x.contenedor.y-b[i-1].contenedor.y-40)<1)})()`), visiblesB);
await ev(`${T}._verSubmenu(false)`);
ok('B: al perder el turno no aparece el botón de publicar', await perderTurno() && (await sl(2500), !(await ev(`${R}.botonPublicar.contenedor.visible`))));
await foto('sin_servidor');
ok('B: no se envió nada', recibidos.length === antes);
ok('sin excepciones en las dos pruebas', errs.length === 0, errs.join(' / ').slice(0, 300));

fs.writeFileSync('docs/datos/ranking_navegador.json', JSON.stringify({ fecha: new Date().toISOString().slice(0, 10), filas }, null, 1));
const fallas = filas.filter((f) => f.startsWith('FALLA')).length;
console.log(fallas ? `${fallas} FALLAS` : 'TODO OK');
salir(fallas ? 1 : 0);
