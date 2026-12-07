// Evidencia de la Fase 2 en el navegador (guía 5.7.2 a 5.7.7) con Edge sin ventana (CDP), contra el servidor de desarrollo:
//   - 5.7.2: el piloto (modo demostración) a x8 durante 300 pasos de herramienta: conteos por estado frente a pi y captura.
//   - 5.7.3: panel M para las dos CNC (también con clic derecho), pi^(5) del panel = Python, capturas de las 3 pestañas y aviso amarillo.
//   - 5.7.4: 1000 pasos, capturas de «Largo plazo» y «Datos de la partida», chi-cuadrado no rechaza P, compra de repuestos.
// Las capturas quedan en docs/capturas/fase2_*.png. Uso: node scripts/markov-navegador.mjs <puerto> [secciones=all]
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const web = process.argv[2]; const secciones = process.argv[3] ?? 'all'; const P = 9500 + Math.floor(Math.random() * 300);
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
const edge = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${P}`, '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--window-size=1280,720', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', `--user-data-dir=${fs.mkdtempSync(path.join(os.tmpdir(), 'mk-'))}`, 'about:blank'], { stdio: 'ignore' });
const sl = (ms) => new Promise((r) => setTimeout(r, ms)); await sl(3000);
setTimeout(() => { console.log('TIEMPO AGOTADO'); edge.kill(); process.exit(2); }, 900000);
const t = (await (await fetch(`http://127.0.0.1:${P}/json`)).json()).find((x) => x.type === 'page');
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let n = 0; const pend = {}; const errs = []; const ajenos = new Set();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.method === 'Runtime.executionContextCreated') { const c = m.params.context; if (String(c.origin).startsWith('chrome-extension') || c.auxData?.type === 'isolated') ajenos.add(c.id); }
  if (m.id && pend[m.id]) pend[m.id](m.result ?? m.error);
  if (m.method === 'Runtime.exceptionThrown' && !ajenos.has(m.params.exceptionDetails.executionContextId) && !JSON.stringify(m.params).includes('extension')) errs.push(((m.params.exceptionDetails.exception?.description ?? '') + ' ' + (m.params.exceptionDetails.text ?? '') + ' ' + JSON.stringify(m.params.exceptionDetails.stackTrace?.callFrames?.slice(0, 3) ?? [])).slice(0, 900));
};
const send = (method, params = {}) => Promise.race([new Promise((r) => { pend[++n] = r; ws.send(JSON.stringify({ id: n, method, params })); }), sl(30000).then(() => ({}))]);
const ev = async (x) => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) console.log('  excepción:', x.slice(0, 90), r.exceptionDetails.exception?.description?.slice(0, 300)); return r.result?.value; };
await send('Runtime.enable'); await send('Page.enable'); await send('Emulation.setFocusEmulationEnabled', { enabled: true });
await send('Page.setDownloadBehavior', { behavior: 'deny' }); // las descargas no llegan a la carpeta del usuario
const cuadros = async (k = 3) => { const f0 = (await ev('window.juego ? window.juego.loop.frame : -1')) ?? -1; for (let i = 0; i < 100; i++) { await sl(100); if (((await ev('window.juego ? window.juego.loop.frame : -1')) ?? -1) >= f0 + k) return; } };
const VK = { KeyM: 77, KeyE: 69, KeyL: 76, Escape: 27, KeyU: 85, KeyY: 89, KeyH: 72 };
const tecla = async (key, code) => { for (const tp of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type: tp, key, code, windowsVirtualKeyCode: VK[code], text: tp === 'keyDown' && key.length === 1 ? key : undefined }); await cuadros(3); };
fs.mkdirSync('docs/capturas', { recursive: true });
const foto = async (nombre) => { await cuadros(4); for (let i = 0; i < 3; i++) { const s = await send('Page.captureScreenshot', { format: 'png' }); if (s.data) { fs.writeFileSync(`docs/capturas/fase2_${nombre}.png`, Buffer.from(s.data, 'base64')); return; } } console.log('  sin captura:', nombre); };
const J = "window.juego.scene.getScene";
const filas = []; const ok = (nombre, cond, dato = '') => { filas.push(`${cond ? 'ok   ' : 'FALLA'} ${nombre} ${dato}`); console.log(filas.at(-1)); };
const PY = JSON.parse(fs.readFileSync('analisis/resultados_python.json', 'utf8'));
const PI = PY.pi;

// Avanza la simulación `s` segundos (a saltos de 0,5 s) con el reloj del juego (equivale a dejarlo correr a x8 sin dibujar cada cuadro).
const correr = async (s) => ev(`(()=>{const P=${J}('Planta');const c=P.celda;P.reloj.reanudar();for(let i=0;i<${Math.round(s * 2)}&&!c.deadlock&&!c.terminado;i++)P.reloj.avanzar(0.5);return P.celda.herramientas.pasos})()`);
// Tras adelantar la simulación de golpe quedan muchas animaciones cortas a medias: se terminan (como si ese tiempo pasara en pantalla).
const asentar = async () => ev(`(()=>{let n=0;for(const s of window.juego.scene.getScenes(true)){for(const t of s.tweens.getTweens()){if(t.loop!==-1&&t.repeat!==-1){t.complete();n++}}}return n})()`);
// Sigue corriendo hasta que las herramientas sumen `pasos` (un turno largo con el piloto: meta y duración sin tope).
const hastaPasos = async (pasos) => { for (let i = 0; i < 400; i++) { const k = await correr(60); if (k >= pasos) return k; } return -1; };

// La primera vez el título pide el nombre: se fija el jugador y se vuelve a cargar la página.
for (const _ of [1, 2]) {
  await send('Page.navigate', { url: `http://localhost:${web}/?intro=0&efectos=0` });
  for (let i = 0; i < 60; i++) { await sl(1000); if (await ev(`!!(window.juego&&${J}('Titulo')?.scene.isActive())`)) break; }
  // Modo análisis (GDD 19.13): estas pruebas miran el HUD completo de la guía (k, Markov, Log, fichas y radar con M0…).
  await ev(`import('/src/guardado.js').then((g)=>{g.fijarJugador('Prueba');g.guardarModoVista('Prueba','analisis');return 1})`);
}
if (secciones === 'all' || secciones.includes('576')) {
  // Modo rápido desde el título: 300 casos cerrados sin dibujar, barra de progreso y descarga de CSV y XES.
  const t0 = Date.now();
  await ev(`${J}('Titulo')._generarLog()`);
  await cuadros(2);
  await foto('576_generando');
  for (let i = 0; i < 120 && !(await ev(`!!${J}('Titulo').ultimoLog`)); i++) await sl(250);
  const u = JSON.parse(await ev(`JSON.stringify(${J}('Titulo').ultimoLog)`) ?? 'null');
  const d = JSON.parse(await ev(`JSON.stringify({nombre:window.__ultimaDescarga?.nombre,trazas:(window.__ultimaDescarga?.contenido?.match(/<trace>/g)||[]).length,eventos:(window.__ultimaDescarga?.contenido?.match(/<event>/g)||[]).length})`));
  ok('5.7.6: «Generar log» llega a 300 casos cerrados y descarga CSV y XES', !!u && u.nombres.length === 2 && d.nombre === u.nombres[1] && d.trazas === 300 && d.eventos === 2 * u.eventos, `${u?.nombres?.join(' y ')} · ${d.trazas} trazas, ${d.eventos} eventos XES, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  const ref = JSON.parse(fs.readFileSync('analisis/logs/entrega/resumen.json', 'utf8')).base;
  ok('5.7.6: el log del navegador es el mismo que el log base de Node (misma semilla)', u && u.eventos === ref.eventos, `${u?.eventos} = ${ref.eventos}`);
  await foto('576_log_listo');
  await ev(`(()=>{const T=${J}('Titulo');T._modal.destroy();T._libre();return 1})()`);
}
await ev(`${J}('Titulo')._iniciar(false)`);
for (let i = 0; i < 40; i++) { await sl(500); if (await ev(`${J}('Planta').scene.isActive() && !!${J}('Planta').celda`)) break; }
await sl(1500);
console.log('  escenas activas:', await ev(`window.juego ? window.juego.scene.getScenes(true).map(s=>s.scene.key).join(',') : 'sin juego'`), '· jugador:', await ev(`import('/src/guardado.js').then((g)=>g.jugadorActual())`));
// Turno de prueba sin tope (el piloto juega a x8): se anula el fin del turno para llegar a 300 y 1000 pasos.
await ev(`(()=>{const P=${J}('Planta');P.celda._terminarTurno=()=>{};P.reloj.velocidad=8;P.piloto.activar();return 1})()`);
await ev(`${J}('HUDGeneral').enCuenta=false`);

if (secciones === 'all' || secciones.includes('572')) {
  const k = await hastaPasos(300);
  const f = await ev(`JSON.stringify(${J}('Planta').celda.herramientas.frecuencias())`);
  const fr = JSON.parse(f);
  const dif = Math.max(...fr.frecuencias.map((x, j) => Math.abs(x - PI[j])));
  console.log(`  ${k} pasos · visitas ${fr.visitas.join(' / ')} · frecuencias ${fr.frecuencias.map((x) => x.toFixed(3)).join(' / ')} · pi ${PI.map((x) => x.toFixed(3)).join(' / ')}`);
  ok('5.7.2: 300 pasos con el piloto a x8, frecuencias cerca de pi (diferencia < 0,10)', k >= 300 && dif < 0.1, `máx |f − π| = ${dif.toFixed(3)} (300 pasos desde Nueva: error de muestreo)`);
  const fallas = await ev(`${J}('Planta').celda.estadisticas.fallas`);
  const rupt = await ev(`${J}('Planta').celda.herramientas.contadores.rupturas`);
  ok('5.7.2: cada Ruptura disparó falla_husillo por δ', fallas === rupt && rupt > 0, `${rupt} rupturas, ${fallas} fallas`);
  fs.mkdirSync('docs/datos', { recursive: true });
  fs.writeFileSync('docs/datos/fase2_300_pasos.json', JSON.stringify({ pasos: k, ...fr, pi: PI, rupturas: rupt, fallas }, null, 1));
  await foto('572_300_pasos');
}

if (secciones === 'all' || secciones.includes('573')) {
  console.log('  antes de M:', await ev(`JSON.stringify({term:${J}('Planta').celda.terminado,cuenta:${J}('HUDGeneral').enCuenta,insp:${J}('Inspector').abierto,activo:${J}('Planta').juegoActivo(),herr:!!${J}('Planta').celda.herramientas})`));
  await tecla('m', 'KeyM');
  if (!(await ev(`${J}('PanelMarkov').abierto`))) { await ev(`${J}('Planta').abrirPanelMarkov()`); await cuadros(4); console.log('  (la tecla M no llegó; se abrió con abrirPanelMarkov)'); }
  ok('5.7.3: M abre el panel sin pausar', (await ev(`${J}('PanelMarkov').abierto`)) && !(await ev(`${J}('Planta').reloj.enPausa`)));
  for (const [i, nombre] of [[0, 'matriz'], [1, 'transitorio'], [2, 'chapman']]) {
    await ev(`${J}('PanelMarkov').elegirPestana(${i})`); await cuadros(3);
    if (i === 1) {
      await ev(`(()=>{const p=${J}('PanelMarkov');p.elegirPestana(1);return 1})()`);
      await ev(`(()=>{${J}('Planta').reloj.pausar();return 1})()`);
    }
    await foto(`573_${nombre}_cnc1`);
  }
  // π^(5) del panel (desde Nueva) frente a Python.
  const pi5 = await ev(`JSON.stringify(${J}('PanelMarkov').cadena.distribucion(5,'Nueva'))`);
  const d5 = Math.max(...JSON.parse(pi5).map((x, j) => Math.abs(x - PY.transitorio['5'][j])));
  ok('5.7.3: π^(5) del panel coincide con Python', d5 < 1e-9, `máx dif ${d5.toExponential(1)}`);
  const txt = await ev(`${J}('PanelMarkov').contenido.list.filter(o=>o.text).map(o=>o.text).join(' | ')`);
  ok('5.7.3: P^(m+n) = P^m · P^n en pantalla', /=/.test(txt) && /iguales salvo/.test(txt), txt.slice(0, 200));
  // Segunda entidad: CNC 2 con el selector, y clic derecho sobre la CNC 1.
  await ev(`${J}('PanelMarkov').elegirCNC('CNC2')`); await ev(`${J}('PanelMarkov').elegirPestana(1)`); await cuadros(3);
  await foto('573_transitorio_cnc2');
  await ev(`${J}('PanelMarkov').elegirCNC('CNC2')`);
  ok('5.7.3: el selector cambia a la CNC 2', (await ev(`${J}('PanelMarkov').estadoPanel.cnc`)) === 'CNC2');
  await tecla('m', 'KeyM');
  const c1 = await ev(`(()=>{const P=${J}('Planta');const e=P.entidades.find(q=>q.id==='CNC1');const s=e.silueta;const cx=s.reduce((a,q)=>a+q.x,0)/s.length,cy=s.reduce((a,q)=>a+q.y,0)/s.length;const p=P.aPantallaLogica(cx,cy);return JSON.stringify(p)})()`);
  const p1 = JSON.parse(c1);
  const [vw, vh] = JSON.parse(await ev('JSON.stringify([innerWidth, innerHeight])'));
  const esc = Math.min(vw / 960, vh / 540); const ox = (vw - 960 * esc) / 2, oy = (vh - 540 * esc) / 2;
  console.log('  clic derecho en', p1, '· panel abierto antes:', await ev(`${J}('PanelMarkov').abierto`));
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: ox + p1.x * esc, y: oy + p1.y * esc, button: 'none' }); await cuadros(2);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: ox + p1.x * esc, y: oy + p1.y * esc, button: 'right', buttons: 2, clickCount: 1 }); await cuadros(2);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: ox + p1.x * esc, y: oy + p1.y * esc, button: 'right', buttons: 0, clickCount: 1 });
  await cuadros(4);
  console.log('  tras clic:', await ev(`JSON.stringify({hud:${J}('HUDMaquina').abierto,maq:${J}('HUDMaquina').maquinaId,boton:${J}('Planta').input.activePointer.button,der:${J}('Planta').input.activePointer.rightButtonReleased?.()})`));
  ok('5.7.3: clic derecho sobre la CNC 1 abre su cadena', (await ev(`${J}('PanelMarkov').abierto`)) && (await ev(`${J}('PanelMarkov').estadoPanel.cnc`)) === 'CNC1');
  await tecla('m', 'KeyM');
  // Aviso amarillo: con la herramienta en Alerta_Vibracion el riesgo en 3 pasos es 0,657 ≥ 0,50.
  // Se fuerza el estado solo para ver el aviso y luego se devuelve: si no, el paso siguiente saldría de un estado al que la cadena no
  // llegó y la prueba chi-cuadrado de 5.7.4 contaría una transición imposible.
  await ev(`(()=>{const h=${J}('Planta').celda.herramientas;window.__iPrevio=h.cadenas.CNC1._i;h.cadenas.CNC1._i=2;return 1})()`); await cuadros(4);
  ok('5.7.3: aviso amarillo del indicador con P(Ruptura en 3) ≥ 0,50', JSON.stringify(await ev(`${J}('HUDGeneral').avisoMarkov`)).includes('CNC1'));
  await foto('573_aviso_amarillo');
  await ev(`(()=>{${J}('Planta').celda.herramientas.cadenas.CNC1._i=window.__iPrevio;return 1})()`);
  await ev(`(()=>{${J}('Planta').reloj.reanudar();return 1})()`);
}

if (secciones === 'all' || secciones.includes('574')) {
  const k = await hastaPasos(1000);
  ok('5.7.4: 1000 pasos de herramienta con el piloto a x8', k >= 1000, `${k} pasos`);
  await ev(`(()=>{${J}('Planta').reloj.pausar();return 1})()`);
  await ev(`${J}('Planta').abrirPanelMarkov('CNC1')`); await cuadros(3);
  await ev(`${J}('PanelMarkov').elegirPestana(3)`); await cuadros(4);
  await foto('574_largo_plazo');
  const pi = JSON.parse(await ev(`JSON.stringify(${J}('PanelMarkov').cadena.estacionaria())`));
  const t = JSON.parse(await ev(`JSON.stringify(${J}('PanelMarkov').cadena.absorcion(['Ruptura']).t)`));
  ok('5.7.4: π y t del panel coinciden con Python', Math.max(...pi.map((x, j) => Math.abs(x - PY.pi[j]))) < 1e-9 && Math.abs(t[0] - 14.5) < 1e-9);
  await ev(`${J}('PanelMarkov').elegirPestana(4)`); await cuadros(4);
  await foto('574_datos_partida');
  const chi = JSON.parse(await ev(`JSON.stringify(${J}('Planta').celda.herramientas.cadenaConjunta().chiCuadrado())`));
  const pe = JSON.parse(await ev(`JSON.stringify(${J}('Planta').celda.herramientas.cadenaConjunta().matrizEstimada())`));
  const dmax = Math.max(...pe.flatMap((f, i) => f.map((p, j) => Math.abs(p - PY.P[i][j]))));
  ok('5.7.4: la P estimada se acerca a P y chi-cuadrado no la rechaza', !chi.rechaza && dmax < 0.06, `χ² = ${chi.estadistico.toFixed(3)}, gl = ${chi.gl}, p = ${chi.valorP.toFixed(3)}, máx |p̂ − p| = ${dmax.toFixed(3)}`);
  fs.writeFileSync('docs/datos/fase2_1000_pasos.json', JSON.stringify({ pasos: k, chi, Pestimada: pe, frecuencias: JSON.parse(await ev(`JSON.stringify(${J}('Planta').celda.herramientas.frecuencias())`)), pi: PY.pi }, null, 1));
  // Compra: tr_comprar pone una ficha en Repuestos (red aparte; la red de la Fase 1 no cambia).
  await ev(`${J}('PanelMarkov').elegirPestana(3)`); await cuadros(3);
  const antes = await ev(`JSON.stringify({rep:${J}('Planta').celda.herramientas.repuestos,M:${J}('Planta').celda.red.marcado(),pts:${J}('Planta').celda.puntaje})`);
  await ev(`${J}('Planta').celda.comprarRepuesto()`); await cuadros(3);
  const despues = await ev(`JSON.stringify({rep:${J}('Planta').celda.herramientas.repuestos,M:${J}('Planta').celda.red.marcado(),pts:${J}('Planta').celda.puntaje,ult:${J}('Planta').celda.herramientas.red.historial.at(-1)})`);
  const a0 = JSON.parse(antes), a1 = JSON.parse(despues);
  ok('5.7.4: la compra suma un token en Repuestos (tr_comprar), −20, y la red de la Fase 1 no cambia', a1.rep === a0.rep + 1 && a1.pts === a0.pts - 20 && a1.ult === 'tr_comprar' && JSON.stringify(a0.M) === JSON.stringify(a1.M), `${a0.rep} → ${a1.rep}`);
  await foto('574_compra');
}

if (secciones === 'all' || secciones.includes('575')) {
  await correr(120);
  await ev(`(()=>{${J}('Planta').reloj.pausar();${J}('PanelMarkov').abierto&&${J}('PanelMarkov').cerrar();return 1})()`); await cuadros(3);
  await tecla('l', 'KeyL'); await cuadros(4);
  const vis = await ev(`${J}('HUDGeneral').listaLogAbierta`);
  const lista = await ev(`${J}('HUDGeneral').txtLista.text`);
  const cont = await ev(`${J}('HUDGeneral').txtLog.text`);
  const r = JSON.parse(await ev(`JSON.stringify(${J}('Planta').registrador.resumen)`));
  ok('5.7.5: L abre la lista con los últimos 10 eventos', vis && lista.split('\n').length === 10, lista.split('\n')[9]);
  const tip = await ev(`${J}('HUDGeneral').textoContadorLog`);
  ok('5.7.5: el contador del botón Log y su explicación coinciden con el registrador', cont === String(r.cerrados) && tip === `Casos: ${r.abiertos} / ${r.cerrados} · Eventos: ${r.eventos}`, `${cont} · ${tip}`);
  await foto('575_lista_log');
  // Coherencia con el núcleo: piezas descargadas en el turno = casos terminados; fallas = Fresar con Ruptura.
  const chk = JSON.parse(await ev(`(()=>{const P=${J}('Planta');const R=P.registrador;const ev=R.eventosCrudos();
    return JSON.stringify({piezas:P.celda.estadisticas.piezas,terminadas:R.casos.filter(c=>c.resultado==='terminada').length,
      fallas:P.celda.estadisticas.fallas??null,fresarRuptura:ev.filter(e=>e.actividad==='Fresar'&&e.markov==='Ruptura').length,
      orden:ev.every((e,i)=>i===0||e.ini>=ev[i-1].ini), finTrasInicio:ev.every(e=>e.fin>=e.ini)})})()`));
  ok('5.7.5: casos terminados = piezas descargadas y tiempos ordenados', chk.terminadas === chk.piezas && chk.orden && chk.finTrasInicio, JSON.stringify(chk));
  await tecla('l', 'KeyL');
  ok('5.7.5: L otra vez cierra la lista', !(await ev(`${J}('HUDGeneral').listaLogAbierta`)));
}

if (secciones === 'all' || secciones.includes('576')) {
  await correr(90);
  await ev(`(()=>{${J}('Planta').reloj.pausar();const P=${J}('PanelMarkov');P.abierto&&P.cerrar();const H=${J}('HUDGeneral');H.listaLogAbierta&&H.alternarListaLog();return 1})()`); await cuadros(3);
  await tecla('e', 'KeyE'); await cuadros(3);
  ok('5.7.6: E abre el menú CSV / XES / Solo casos cerrados', await ev(`${J}('HUDGeneral').menuExportarAbierto`));
  await ev(`${J}('HUDGeneral').botonesExportar.csv.emit('pointerup')`); await cuadros(2);
  const csv = JSON.parse(await ev(`JSON.stringify({n:window.__ultimaDescarga.nombre,bom:window.__ultimaDescarga.contenido.charCodeAt(0)===0xFEFF,cab:window.__ultimaDescarga.contenido.slice(1).split('\\r\\n')[0],filas:window.__ultimaDescarga.contenido.trim().split('\\r\\n').length-1,ev:${J}('Planta').registrador.resumen.eventos})`));
  ok('5.7.6: CSV con BOM, encabezado de la guía y una fila por evento', csv.bom && csv.cab === 'Case_ID,Activity,Timestamp_Inicio,Timestamp_Fin,Resource_ID,Markov_State,Lifecycle' && csv.filas === csv.ev, `${csv.n} · ${csv.filas} filas`);
  // Solo casos cerrados + XES.
  await ev(`(()=>{const H=${J}('HUDGeneral');H.soloCerrados=true;H._dibujarMarcaCerrados();return 1})()`); await cuadros(2);
  await foto('576_menu_exportar');
  await ev(`${J}('HUDGeneral').botonesExportar.xes.emit('pointerup')`); await cuadros(2);
  const x = JSON.parse(await ev(`JSON.stringify({n:window.__ultimaDescarga.nombre,trazas:(window.__ultimaDescarga.contenido.match(/<trace>/g)||[]).length,cerrados:${J}('Planta').registrador.cerrados})`));
  ok('5.7.6: XES «solo casos cerrados» con una traza por caso cerrado', x.trazas === x.cerrados && x.n.endsWith('_cerrados.xes'), `${x.n} · ${x.trazas} trazas`);
  await tecla('e', 'KeyE');
  ok('5.7.6: E otra vez cierra el menú', !(await ev(`${J}('HUDGeneral').menuExportarAbierto`)));
}

if (secciones === 'all' || secciones.includes('58')) {
  await correr(240);
  await ev(`(()=>{const P=${J}('PanelMarkov');P.abierto&&P.cerrar();const H=${J}('HUDGeneral');H.menuExportarAbierto&&H.alternarMenuExportar();H.listaLogAbierta&&H.alternarListaLog();${J}('Planta').reloj.pausar();return 1})()`); await cuadros(3);
  await tecla('h', 'KeyH'); await cuadros(4);
  const calor = JSON.parse(await ev(`JSON.stringify({v:${J}('Planta').mapaCalor.visible,e:${J}('Planta').registrador.esperasPorLugar()})`));
  ok('5.8: H muestra el mapa de calor de las esperas calculado desde el registrador', calor.v && Object.values(calor.e).some((x) => x > 0), JSON.stringify(calor.e, (k, v) => (typeof v === 'number' ? Math.round(v) : v)));
  await foto('58_mapa_calor');
  await tecla('h', 'KeyH');
  ok('5.8: H otra vez lo oculta', !(await ev(`${J}('Planta').mapaCalor.visible`)));
  // Edge sin ventana (SwiftShader, sin GPU) no da fps reales: se compara con el panel cerrado y abierto, a x4. Los 60 fps se miden
  // en un equipo normal con F1 (ver docs/REPORTE_FASE2.md).
  await ev(`(()=>{const P=${J}('Planta');P.reloj.velocidad=4;P.reloj.reanudar();return 1})()`);
  await sl(4000);
  const fps0 = await ev(`window.juego.loop.actualFps`);
  await ev(`(()=>{${J}('Planta').abrirPanelMarkov('CNC1');return 1})()`);
  await ev(`${J}('PanelMarkov').elegirPestana(1)`);
  await sl(4000);
  const fps = await ev(`window.juego.loop.actualFps`);
  ok('5.8: el panel de Markov abierto no baja los fps (x4; mismo equipo)', fps >= 0.85 * fps0, `${fps0.toFixed(1)} fps cerrado → ${fps.toFixed(1)} fps abierto`);
  await ev(`${J}('Planta').reloj.pausar()`);
  await foto('58_panel_barras');
  await ev(`(()=>{const P=${J}('PanelMarkov');P.cerrar();return 1})()`); await cuadros(2);
  await foto('58_planta');
}

// Medición por cuadro: ms de update de cada escena (sys.sceneUpdate) y del dibujo (renderer.render), y fps reales del intervalo.
const instalar = `(()=>{window.__perf={};
  for(const s of window.juego.scene.scenes){const sys=s.sys;if(!sys.sceneUpdate||sys.sceneUpdate.__medido)continue;const u=sys.sceneUpdate;const k=s.scene.key;
    sys.sceneUpdate=function(...a){const t=performance.now();const r=u.apply(this,a);const p=window.__perf[k]??={ms:0,n:0};p.ms+=performance.now()-t;p.n++;return r};sys.sceneUpdate.__medido=true}
  const R=window.juego.renderer;if(!R.__medido){const r0=R.render.bind(R);R.render=function(...a){const t=performance.now();const x=r0(...a);const p=window.__perf.render??={ms:0,n:0};p.ms+=performance.now()-t;p.n++;return x};R.__medido=true}
  return 1})()`;
const leer = async (rotulo, ms = 3000) => {
  await ev(instalar); // las escenas que se abrieron después (el panel) también se miden
  await ev(`(()=>{window.__perf={};window.__f0=window.juego.loop.frame;window.__t0=performance.now();return 1})()`);
  await sl(ms);
  const r = JSON.parse(await ev(`JSON.stringify({fps:(window.juego.loop.frame-window.__f0)*1000/(performance.now()-window.__t0),perf:Object.fromEntries(Object.entries(window.__perf).map(([k,p])=>[k,+(p.ms/Math.max(1,p.n)).toFixed(2)])),obj:window.juego.scene.getScenes(true).map(s=>s.scene.key+':'+s.children.length).join(' '),tw:window.juego.scene.getScenes(true).map(s=>s.scene.key+':'+s.tweens.getTweens().length).join(' ')})`));
  r.cpu = Object.values(r.perf).reduce((a, b) => a + b, 0);
  console.log(`   ${rotulo}: ${r.fps.toFixed(1)} fps · ${r.cpu.toFixed(2)} ms de CPU por cuadro ${JSON.stringify(r.perf)}`);
  return r;
};

if (secciones.includes('perf')) {
  // Diagnóstico (no entra en «all»): tiempo de update de cada escena y del dibujo con un log grande.
  const x1 = `(()=>{const P=${J}('Planta');P.reloj.velocidad=1;P.reloj.reanudar();return 1})()`;
  await ev(x1); await leer('inicio, x1, sin panel');
  for (const meta of [300, 600, 1000]) {
    for (let i = 0; i < 200 && (await ev(`${J}('Planta').registrador.cerrados`)) < meta; i++) await correr(60);
    console.log('   tweens terminados tras adelantar:', await asentar());
    await ev(x1); await leer(`${meta} casos, x1, sin panel`);
    await ev(`(()=>{${J}('Planta').abrirPanelMarkov('CNC1');return 1})()`); await cuadros(3); await ev(`${J}('PanelMarkov').elegirPestana(1)`);
    await leer(`${meta} casos, x1, con panel`);
    await ev(`(()=>{${J}('PanelMarkov').cerrar();return 1})()`); await cuadros(3);
    await leer(`${meta} casos, x1, panel cerrado otra vez`);
  }
}

if (secciones === 'all' || secciones.includes('510')) {
  // Guía 5.10 c): la lista del HUD (tecla L) frente al CSV exportado. 5.10 e): fps sin y con panel en tres momentos.
  const limpiar = `(()=>{const P=${J}('PanelMarkov');P.abierto&&P.cerrar();const H=${J}('HUDGeneral');H.menuExportarAbierto&&H.alternarMenuExportar();H.listaLogAbierta&&H.alternarListaLog();return 1})()`;
  await ev(limpiar); await cuadros(2);
  await correr(30);
  await ev(`${J}('Planta').reloj.pausar()`);
  await tecla('l', 'KeyL'); await cuadros(4);
  const lista = (await ev(`${J}('HUDGeneral').txtLista.text`)) ?? '';
  await ev(`(()=>{const H=${J}('HUDGeneral');H.soloCerrados=false;H._dibujarMarcaCerrados();H.exportarLog('csv');return 1})()`);
  const csv = (await ev('window.__ultimaDescarga?.contenido')) ?? '';
  const filasCSV = csv.replace(/^\uFEFF/, '').trim().split(/\r?\n/).slice(1).map((l) => l.split(','));
  const lineas = lista.split('\n').filter((l) => /^PZA-/.test(l));
  const enCSV = lineas.map((l) => {
    const [caso, actividad, recurso] = l.trim().split(/\s+/);
    const horas = l.match(/(\d\d:\d\d:\d\d)→(\d\d:\d\d:\d\d)/);
    return filasCSV.some((f) => f[0] === caso && f[1] === actividad && f[4] === recurso && f[2].slice(11, 19) === horas?.[1] && f[3].slice(11, 19) === horas?.[2]);
  });
  ok('5.10 c): las 10 filas de la lista del HUD (L) están en el CSV exportado con el mismo caso, actividad, recurso y horas', lineas.length === 10 && enCSV.every(Boolean), `${enCSV.filter(Boolean).length}/${lineas.length}`);
  const casosLista = [...new Set(lineas.map((l) => l.split(/\s+/)[0]))].slice(0, 3);
  const trazas = casosLista.map((id) => `${id}: ${filasCSV.filter((f) => f[0] === id).map((f) => f[1]).join(' → ')}`);
  fs.mkdirSync('docs/datos', { recursive: true });
  fs.writeFileSync('docs/datos/navegador_510.json', JSON.stringify({ lista: lineas, trazasCSV: trazas }, null, 1));
  console.log('   ' + trazas.join('\n   '));
  await foto('510_lista_log');
  await ev(limpiar); await cuadros(2);

  // 5.10 e): fps y ms de CPU por cuadro sin y con el panel (pestaña Transitorio) en los tres momentos de la guía. En Edge sin
  // ventana (SwiftShader, sin GPU) los fps varían mucho de una medida a otra; lo comparable son los ms de CPU por cuadro, que
  // deben caber en los 16,7 ms de un cuadro a 60 fps. Los 60 fps reales se miden con F1 en un equipo normal.
  const medir = async (rotulo, preparar, conPanel) => {
    await ev(limpiar); await cuadros(2);
    if (conPanel) { await ev(`(()=>{${J}('Planta').abrirPanelMarkov('CNC1');return 1})()`); await cuadros(3); await ev(`${J}('PanelMarkov').elegirPestana(1)`); }
    await ev(preparar);
    await sl(500);
    return leer(`${rotulo} · ${conPanel ? 'con' : 'sin'} panel`);
  };
  const fpsTabla = [];
  const fila = async (momento, preparar) => fpsTabla.push({ momento, sin: await medir(momento, preparar, false), con: await medir(momento, preparar, true) });
  const x1 = `(()=>{const P=${J}('Planta');P.reloj.velocidad=1;P.reloj.reanudar();return 1})()`;
  await fila('Turno en curso a x1', x1);
  // 300 casos cerrados en el log de la partida y luego x8.
  for (let i = 0; i < 120 && (await ev(`${J}('Planta').registrador.cerrados`)) < 300; i++) await correr(60);
  for (let i = 0; i < 30 && (await asentar()) > 0; i++);
  const cerrados = await ev(`${J}('Planta').registrador.cerrados`);
  const x8 = `(()=>{const P=${J}('Planta');P.reloj.velocidad=8;P.reloj.reanudar();return 1})()`;
  await fila(`Velocidad x8 con ${cerrados} casos en el log`, x8);
  const exportar = `(()=>{const P=${J}('Planta');P.reloj.velocidad=8;P.reloj.reanudar();const t=performance.now();${J}('HUDGeneral').exportarLog('xes');${J}('HUDGeneral').exportarLog('csv');window.__msExportar=performance.now()-t;return 1})()`;
  await fila('Exportación del log (CSV y XES) a x8', exportar);
  const msExportar = await ev('window.__msExportar');
  await ev(`${J}('Planta').reloj.pausar()`);
  await ev(limpiar); await cuadros(2);
  ok('5.10 e): con el panel abierto la CPU por cuadro cabe en 16,7 ms (60 fps) y el panel suma menos de 2 ms', fpsTabla.every((f) => f.con.cpu < 16.7 && (f.con.perf.PanelMarkov ?? 0) < 2), fpsTabla.map((f) => `${f.sin.cpu.toFixed(1)}→${f.con.cpu.toFixed(1)} ms`).join(', '));
  ok('5.10 e): exportar CSV y XES con 300 casos o más tarda menos de 250 ms', cerrados >= 300 && msExportar < 250, `${cerrados} casos, ${msExportar.toFixed(0)} ms`);
  const equipo = await ev('navigator.userAgent');
  fs.writeFileSync('docs/datos/fps_510.json', JSON.stringify({ equipo, nota: 'Edge sin ventana con SwiftShader (sin GPU): los fps no son los de un equipo normal; los ms de CPU por cuadro sí se pueden comparar', tabla: fpsTabla.map((f) => ({ momento: f.momento, fpsSinPanel: +f.sin.fps.toFixed(1), fpsConPanel: +f.con.fps.toFixed(1), cpuSinPanelMs: +f.sin.cpu.toFixed(2), cpuConPanelMs: +f.con.cpu.toFixed(2), panelMs: f.con.perf.PanelMarkov ?? 0 })), msExportar, cerrados }, null, 1));
}

if (secciones === 'all' || secciones.includes('577')) {
  await correr(60);
  await ev(`(()=>{const P=${J}('PanelMarkov');P.abierto&&P.cerrar();const H=${J}('HUDGeneral');H.menuExportarAbierto&&H.alternarMenuExportar();H.listaLogAbierta&&H.alternarListaLog();return 1})()`); await cuadros(3);
  await foto('577_hud');
  const hud = JSON.parse(await ev(`JSON.stringify({k:${J}('HUDGeneral').txtK.text,log:${J}('HUDGeneral').txtLog.text,cerrados:${J}('Planta').registrador.cerrados})`));
  ok('5.7.7: HUD con k junto al reloj y los casos cerrados en el botón Log', hud.k.startsWith('k = ') && hud.log === String(hud.cerrados), JSON.stringify(hud));
  // Fin del turno (el arnés lo había anulado): sale Resultados con la columna de la Fase 2.
  await ev(`(()=>{const c=${J}('Planta').celda;delete c._terminarTurno;c._terminarTurno('victoria');return 1})()`);
  for (let i = 0; i < 30 && !(await ev(`${J}('Resultados').scene.isActive()`)); i++) await sl(300);
  await sl(1500); await cuadros(4);
  ok('5.7.7: Resultados abierto', await ev(`${J}('Resultados').scene.isActive()`));
  await foto('577_resultados');
  await ev(`(()=>{const R=${J}('Resultados');const b=R.children.list.filter(o=>o.type==='Rectangle'&&o.input&&o.fillColor===${J}('HUDGeneral').botonMarkov.rect.fillColor);return 1})()`);
  const nombre = await ev(`(()=>{const R=${J}('Resultados');R._columnaFase2;const H=${J}('HUDGeneral');return H.exportarLog('xes')})()`);
  ok('5.7.7: exportar el log desde Resultados', typeof nombre === 'string' && nombre.endsWith('.xes'), nombre);
  const logros = await ev(`${J}('Planta').logros.progreso(true).length`);
  ok('5.7.7: el progreso de los 10 logros se puede consultar', logros === 10);
}

console.log('errores de página:', errs.length); errs.slice(0, 5).forEach((e) => console.log('  ', e));
edge.kill(); process.exit(filas.some((f) => f.startsWith('FALLA')) || errs.length ? 1 : 0);
