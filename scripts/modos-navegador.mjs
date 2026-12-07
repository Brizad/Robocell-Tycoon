// Modos de vista en el navegador (docs/GDD.md, sección 19.13) con Edge sin ventana (CDP), contra el servidor de desarrollo:
//   - La partida empieza en Modo juego: sin fichas p1–p10, sin k, radar de un solo círculo, sin Markov, Log, Insp. ni Red, y en el
//     mapa solo CNC 1, CNC 2, Brazo y Mesa (lo demás sale al pasar el mouse).
//   - O (tecla real) y el botón «Modo análisis (O)» / «Modo juego (O)» cambian de modo; en Modo análisis se ve todo el HUD de la guía.
//   - M, I, E y L funcionan en los dos modos.
//   - Alertas y tooltips: frase simple en Modo juego, razón formal en Modo análisis.
//   - Se recuerda el último modo del jugador; el tutorial empieza en Modo juego, señala Markov y Log y termina con «Presiona O».
//   - Las reglas no cambian: el mismo turno con el piloto da el mismo puntaje y el mismo log en los dos modos.
//   - Celular (844 × 390): el botón del modo responde al toque.
// Uso: node scripts/modos-navegador.mjs <puerto>   (capturas en docs/capturas/modos_*.png)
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
const foto = async (nombre) => { await cuadros(4); const s = await send('Page.captureScreenshot', { format: 'png' }); if (s.data) fs.writeFileSync(`docs/capturas/modos_${nombre}.png`, Buffer.from(s.data, 'base64')); };
const VK = { o: 79, m: 77, e: 69, l: 76, i: 73, Escape: 27 };
const tecla = async (key) => { for (const tp of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type: tp, key, code: key.length === 1 ? `Key${key.toUpperCase()}` : key, windowsVirtualKeyCode: VK[key], text: tp === 'keyDown' && key.length === 1 ? key : undefined }); await cuadros(3); };
const tamano = async (ancho, alto, movil = false) => {
  await send('Emulation.setDeviceMetricsOverride', { width: ancho, height: alto, deviceScaleFactor: 1, mobile: movil, screenOrientation: { type: 'landscapePrimary', angle: 90 } });
  await send('Emulation.setTouchEmulationEnabled', { enabled: movil, maxTouchPoints: movil ? 5 : 0 });
  await sl(600);
};
const abrir = async () => { await send('Page.navigate', { url: `http://localhost:${web}/?intro=0&efectos=0` }); for (let i = 0; i < 40; i++) { await sl(800); if (await ev(`!!(window.juego&&${J}('Titulo')?.scene.isActive())`)) break; } await sl(600); };
const iniciar = async (tutorial = false) => {
  await ev(`${J}('Titulo')._iniciar(${tutorial})`);
  for (let i = 0; i < 40; i++) { await sl(500); if (await ev(`${J}('Planta').scene.isActive() && !!${J}('Planta').celda && ${J}('HUDGeneral').scene.isActive()`)) break; }
  await sl(1500); await ev(`${J}('Planta').reloj.pausar()`); await cuadros(3);
};
const modo = () => ev(`${J}('Planta').modoVista`);
// Qué se ve del HUD y del mapa en este momento.
const VISTA = `(()=>{const H=${J}('HUDGeneral');const P=${J}('Planta');
  const textosMapa=P.children.list.filter(o=>o.type==='Text'&&o.visible&&o.text&&o.depth<500).map(o=>o.text);
  return {k:H.txtK.visible,fichas:H.fichasG.visible&&H.fichasTextos.some(t=>t.visible),radarNombre:H.radarNombres.some(t=>t.visible),radarMini:H.radarMini.visible,
    markov:H.botonMarkov.rect.visible,log:H.botonLog.rect.visible,insp:H.botonInspector.rect.visible,red:H.botonRed.rect.visible,
    indicador:!!H.indicadorMarkov?.g.visible,boton:H.botonModo.rect.visible,textoBoton:H.botonModo.texto.text,
    mapa:[...new Set(textosMapa)].sort()};})()`;

// ---------- Jugador nuevo: Modo juego ----------
await tamano(960, 540);
await abrir();
await ev(`import('/src/guardado.js').then((g)=>{g.fijarJugador('Modos');return 1})`);
await abrir();
await iniciar();
ok('la partida empieza en Modo juego', (await modo()) === 'juego');
let v = await ev(VISTA);
ok('Modo juego: sin panel de fichas p1–p10, sin k ni indicador de Markov', !v.fichas && !v.k && !v.indicador);
ok('Modo juego: el radar es un solo círculo (sin M0, M1… ni el mini-grafo)', !v.radarNombre && !v.radarMini);
ok('Modo juego: sin los botones Markov, Log, Insp. y Red', !v.markov && !v.log && !v.insp && !v.red);
ok('Modo juego: el botón dice «Modo análisis (O)»', v.boton && v.textoBoton.replace('\n', ' ') === 'Modo análisis (O)', JSON.stringify(v.textoBoton));
const soloCuatro = v.mapa.filter((x) => !/^[+−-]?\d/.test(x)); // fuera de números flotantes (+100) y cuentas
ok('Modo juego: en el mapa solo las etiquetas Fresadora 1, Fresadora 2, Brazo, Mesa, Carrito 1 y Carrito 2 (nombres sencillos, 19.16 y 19.17)', ['Brazo', 'Carrito 1', 'Carrito 2', 'Fresadora 1', 'Fresadora 2', 'Mesa'].every((x) => soloCuatro.includes(x)) && !soloCuatro.some((x) => /^(AGV \d|S\d|D\d|Entrada|Piezas terminadas|\d+\/\d+)$/.test(x)), soloCuatro.join(', '));
await foto('juego');
// Pasar el mouse por un rótulo escondido lo muestra (S1).
const s1 = await ev(`(()=>{const P=${J}('Planta');const t=P.tecnicos.find(o=>o.type==='Text'&&o.text==='S1');P.etiquetas.mover(t.x,t.y+t.height/2);return P.etiquetas.texto.visible?P.etiquetas.texto.text:''})()`);
ok('Modo juego: al pasar el mouse, el rótulo escondido S1 aparece', s1 === 'S1', s1);
const mesa = await ev(`(()=>{const P=${J}('Planta');const l=P.fichas.lugares.find(x=>x.nombre==='Robot_libre');const p=P.fichas.ancla(l);P.etiquetas.mover(p.x,p.y);return P.etiquetas.texto.text})()`);
ok('Modo juego: la etiqueta de un lugar dice solo el sitio (sin p2 ni m/k)', mesa === 'Robot', mesa);
await ev(`${J}('Planta').etiquetas._ocultar()`);

// ---------- M, I, E y L en Modo juego ----------
await tecla('m'); ok('Modo juego: M abre el panel de Markov', await ev(`${J}('PanelMarkov').abierto`)); await tecla('m');
await tecla('e'); ok('Modo juego: E abre el menú de exportar', await ev(`${J}('HUDGeneral').menuExportarAbierto`)); await foto('juego_menu_log'); await tecla('e');
await tecla('l'); ok('Modo juego: L abre la lista del log', await ev(`${J}('HUDGeneral').listaLogAbierta`)); await tecla('l');
await tecla('i'); ok('Modo juego: I abre el Inspector', await ev(`${J}('Inspector').abierto`)); await tecla('Escape'); await cuadros(3);
ok('el Inspector se cierra y el modo sigue igual', !(await ev(`${J}('Inspector').abierto`)) && (await modo()) === 'juego');

// ---------- Alertas y tooltips ----------
await ev(`(()=>{const P=${J}('Planta');P.reloj.reanudar();P.pulsarControl('ir1');for(let i=0;i<5;i++)P.reloj.avanzar(0.5);P.pulsarControl('abrir');P.pulsarControl('meter');P.reloj.pausar();return 1})()`); await cuadros(3);
await ev(`${J}('HUDGeneral').pulsarControl('fresar1','puntero')`); await cuadros(3);
const alertaJuego = await ev(`${J}('HUDGeneral').alertas.textos.map(t=>t.text).filter(Boolean).join(' | ')`);
ok('Modo juego: la alerta del supervisor es una frase simple', /Fresar bloqueado: cierra la pinza/.test(alertaJuego) && !/¬|∧/.test(alertaJuego), alertaJuego);
const tipJuego = await ev(`(()=>{const H=${J}('HUDGeneral');H.controles.fresar1.rect.emit('pointerover',{wasTouch:false});return H._sobre?.texto})()`);
ok('Modo juego: el tooltip del botón rojo es una línea sin fórmula, con el nombre sencillo', /^No puedes fresar: la pinza está abierta dentro de la Fresadora 1( \(CNC\))?\.$/.test(tipJuego), tipJuego);
await ev(`${J}('HUDGeneral').controles.fresar1.rect.emit('pointerout')`);
await foto('juego_alerta');

// ---------- O (tecla real): Modo análisis ----------
await tecla('o');
ok('la tecla O pasa a Modo análisis', (await modo()) === 'analisis');
v = await ev(VISTA);
ok('Modo análisis: panel de fichas, k, indicador, radar con nombres y mini-grafo', v.fichas && v.k && v.indicador && v.radarNombre && v.radarMini);
ok('Modo análisis: botones Markov, Log, Insp. y Red', v.markov && v.log && v.insp && v.red);
ok('Modo análisis: el botón dice «Modo juego (O)»', v.textoBoton.replace('\n', ' ') === 'Modo juego (O)');
ok('Modo análisis: en el mapa vuelven los nombres técnicos (CNC 1, Brazo), AGV 1, S1, D1, Entrada y los m/k', ['CNC 1', 'CNC 2', 'Brazo', 'AGV 1', 'AGV 2', 'S1', 'D1', 'Entrada', 'Piezas terminadas'].every((x) => v.mapa.includes(x)) && v.mapa.some((x) => /^\d\/\d$/.test(x)), v.mapa.join(', '));
const alertaAnalisis = await ev(`${J}('HUDGeneral').alertas.textos.map(t=>t.text).filter(Boolean).join(' | ')`);
ok('Modo análisis: la misma alerta muestra la razón formal del supervisor', /Bloqueado: ¬\(CNC = Fresando ∧ Brazo = Mandril_Abierto\)/.test(alertaAnalisis), alertaAnalisis);
const tipAnalisis = await ev(`(()=>{const H=${J}('HUDGeneral');H.controles.fresar1.rect.emit('pointerover',{wasTouch:false});return H._sobre?.texto})()`);
ok('Modo análisis: el tooltip tiene la frase simple y la razón formal', (tipAnalisis ?? '').split('\n').length === 2 && /¬/.test(tipAnalisis));
await ev(`${J}('HUDGeneral').controles.fresar1.rect.emit('pointerout')`);
await foto('analisis');
// El botón también cambia de modo.
await ev(`${J}('HUDGeneral').botonModo.rect.emit('pointerup')`); await cuadros(3);
ok('el botón «Modo juego (O)» vuelve a Modo juego', (await modo()) === 'juego');
await ev(`${J}('HUDGeneral').botonModo.rect.emit('pointerup')`); await cuadros(3);
ok('y el botón «Modo análisis (O)» otra vez a Modo análisis', (await modo()) === 'analisis');
// Panel lateral de una máquina (sección 19.18): el botón del modo sigue arriba a la derecha y ni la placa ni la X lo tocan.
await ev(`(()=>{const h=${J}('HUDMaquina');h.abrir('CNC2','CNC 2');return 1})()`); await cuadros(4);
const lado = await ev(`JSON.stringify({x:${J}('HUDGeneral').botonModo.rect.x,abajo:${J}('HUDGeneral').botonModo.rect.y+${J}('HUDGeneral').botonModo.alto,panel:${J}('HUDMaquina').caja})`);
const L = JSON.parse(lado);
ok('el botón del modo queda arriba a la derecha y el panel (con su placa y su X) empieza debajo', L.x === 862 && L.abajo < L.panel.y, lado);
await foto('analisis_panel');
await ev(`${J}('HUDMaquina').cerrar()`); await cuadros(2);

// ---------- Se recuerda el último modo ----------
await abrir();
await iniciar();
ok('al volver a jugar, el jugador sigue en su último modo (Modo análisis)', (await modo()) === 'analisis');
ok('el modo queda guardado en localStorage por jugador', (await ev(`JSON.parse(localStorage.getItem('robocell-tycoon-2.5d')).jugadores.Modos.modoVista`)) === 'analisis');

// ---------- Las reglas no cambian: el mismo turno con el piloto en los dos modos ----------
const turno = async () => {
  await ev(`(()=>{const P=${J}('Planta');P.reloj.velocidad=8;P.piloto.activar();P.reloj.reanudar();for(let i=0;i<240&&!P.celda.terminado&&!P.celda.deadlock;i++)P.reloj.avanzar(0.5);P.reloj.pausar();return 1})()`);
  return JSON.parse(await ev(`JSON.stringify({puntaje:${J}('Planta').celda.puntaje,piezas:${J}('Planta').celda.estadisticas.piezas,eventos:${J}('Planta').registrador.resumen.eventos,k:${J}('Planta').markov.k,log:${J}('Planta').registrador.eventosCrudos().map(e=>[e.caso,e.actividad,e.recurso,e.markov].join(',')).join('|')})`));
};
const enAnalisis = await turno();
await abrir();
await ev(`import('/src/guardado.js').then((g)=>{g.guardarModoVista('Modos','juego');return 1})`);
await abrir();
await iniciar();
ok('(control) esta vez la partida está en Modo juego', (await modo()) === 'juego');
const enJuego = await turno();
// Se comparan caso, actividad, recurso y estado de Markov de cada evento (no las horas: antes de pausar, el reloj corre unos
// milisegundos de tiempo real que cambian de una carga a otra).
const resumen = (r) => `${r.puntaje} puntos, ${r.piezas} piezas, ${r.eventos} eventos, k = ${r.k}`;
ok('las reglas no cambian: mismo puntaje, piezas, paso k y la misma secuencia del log en los dos modos', JSON.stringify(enJuego) === JSON.stringify(enAnalisis), `${resumen(enJuego)} = ${resumen(enAnalisis)}`);

// ---------- Tutorial ----------
await ev(`import('/src/guardado.js').then((g)=>{g.guardarModoVista('Modos','analisis');return 1})`);
await abrir();
await iniciar(true);
ok('el tutorial empieza en Modo juego aunque el jugador eligió Modo análisis', (await modo()) === 'juego');
await ev(`(()=>{const T=${J}('Tutorial');T.guia.irA('markov',T.celda,T.time.now);return 1})()`); await cuadros(4);
ok('tutorial en Modo juego: el paso «Pulsa M» muestra y señala el botón Markov', (await ev(`${J}('HUDGeneral').botonMarkov.rect.visible && ${J}('Tutorial').flecha.visible`)));
await foto('tutorial_markov');
await ev(`(()=>{const T=${J}('Tutorial');T.guia.irA('exportar',T.celda,T.time.now);return 1})()`); await cuadros(4);
ok('tutorial en Modo juego: el paso «Pulsa E» muestra el botón Log (y Markov se vuelve a esconder)', (await ev(`${J}('HUDGeneral').botonLog.rect.visible && !${J}('HUDGeneral').botonMarkov.rect.visible`)));
await ev(`(()=>{const T=${J}('Tutorial');T.guia.irA('fin',T.celda,T.time.now);return 1})()`); await cuadros(4);
const fin = await ev(`${J}('Tutorial').texto.text`);
ok('el último paso del tutorial invita a presionar O', /Presiona O para ver la teoría \(red de Petri, radar y Markov\)/.test(fin), fin);
await foto('tutorial_fin');
await tecla('o');
ok('en el tutorial, O pasa a Modo análisis', (await modo()) === 'analisis');

// ---------- Celular ----------
await tamano(844, 390, true);
await ev(`import('/src/guardado.js').then((g)=>{g.guardarModoVista('Modos','juego');return 1})`);
await abrir();
await iniciar();
ok('celular: el botón del modo se ve en Modo juego', await ev(`${J}('HUDGeneral').botonModo.rect.visible`));
await ev(`${J}('HUDGeneral').botonModo.rect.emit('pointerup', {wasTouch:true})`); await cuadros(3);
ok('celular: tocar el botón pasa a Modo análisis', (await modo()) === 'analisis');
await foto('movil_analisis');
await ev(`${J}('HUDGeneral').botonModo.rect.emit('pointerup', {wasTouch:true})`); await cuadros(3);
ok('celular: tocarlo otra vez vuelve a Modo juego', (await modo()) === 'juego');
await foto('movil_juego');

ok('sin errores de JavaScript', errs.length === 0, errs.slice(0, 3).join(' | '));
fs.writeFileSync('docs/datos/modos_navegador.json', JSON.stringify({ filas, errores: errs.length }, null, 1));
edge.kill();
process.exit(filas.some((f) => f.startsWith('FALLA')) ? 1 : 0);
