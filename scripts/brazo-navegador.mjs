// Brazo animado y panel lateral (docs/GDD.md, sección 19.18) en el navegador, con Edge sin ventana (CDP) contra el servidor de
// desarrollo. UNA sola prueba a la vez (Edge sin ventana usa mucha memoria).
//   - Brazo: base del sprite y brazo dibujado con código; una pieza completa (ir, abrir, meter, cerrar, fresar, ir, abrir, sacar),
//     muestreada cada 0,05 s de simulación: el brazo nunca toca la etiqueta de ninguna máquina; el viaje dura brazoLlegar s del
//     reloj de simulación, se congela en pausa y dura lo mismo a x4; el orden de profundidad (fresadoras detrás, mesa delante);
//     en Modo juego no quedan fichas ni círculos de la red sobre la planta.
//   - Panel lateral del autómata (clic en una máquina): ver la segunda parte del archivo.
// Uso: node scripts/brazo-navegador.mjs <puerto>   (capturas en docs/capturas/brazo_*.png)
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
const foto = async (nombre) => { await cuadros(4); const s = await send('Page.captureScreenshot', { format: 'png' }); if (s.data) fs.writeFileSync(`docs/capturas/brazo_${nombre}.png`, Buffer.from(s.data, 'base64')); };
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


const errores = () => errs;
await tamano(960, 540);
await abrir('?efectos=0&intro=0');
await ev(`import('/src/guardado.js').then(g=>{g.fijarJugador('Ana');g.marcarHistoria('Ana');return 1})`);
await abrir('?efectos=0&intro=0');
await ev(`${J}('Titulo')._iniciar(false)`);
await esperar(`${J}('Planta').scene.isActive() && ${J}('HUDGeneral').scene.isActive()`);
await sl(1500);
await tecla('Escape');
await esperar(`!${J}('HUDGeneral').enCuenta`, 15000);
await ev(`${J}('Planta').reloj.pausar()`);
await ev(`${J}('Planta').fijarModoVista('juego')`); await cuadros(3);

// ---- Brazo ----
ok('el brazo usa la base del sprite y dibuja el brazo con código (sin la imagen vieja del brazo)', await ev(`(()=>{const b=${J}('Planta').entidades.find(e=>e.id==='BRAZO');return !!b.spBase&&!b.spBrazo&&!${J}('Planta').textures.exists('sprite_brazo_brazo')&&b.segmentosEnPantalla().length===3})()`));
ok('Modo juego: ninguna ficha ni círculo de la red de Petri sobre la planta', await ev(`${J}('Planta').fichas.lugares.every(l=>!l.g.visible&&!l.contador.visible&&!(l.rotulo&&l.rotulo.visible))`));
await ev(`${J}('Planta').fijarModoVista('analisis')`); await cuadros(3);
ok('Modo análisis: las fichas de la red vuelven', await ev(`${J}('Planta').fichas.lugares.every(l=>l.g.visible)`));
await ev(`${J}('Planta').fijarModoVista('juego')`); await cuadros(3);
ok('profundidad: fresadoras detrás del brazo y mesa delante', await ev(`(()=>{const P=${J}('Planta');const e=(id)=>P.entidades.find(q=>q.id===id).cuerpo.depth;const b=e('BRAZO');const mesa=P.escenario.mesa.img.depth;const base=P.entidades.find(q=>q.id==='BRAZO').spBase.img.depth;return e('CNC1')<base&&e('CNC2')<base&&base<b&&b<mesa})()`));

// Medición: distancia de cada segmento del brazo (con su contorno) a la caja de cada etiqueta de máquina.
const MEDIR = `(()=>{const P=${J}('Planta');const b=P.entidades.find(e=>e.id==='BRAZO');const cajas=['CNC1','CNC2','BRAZO','MESA','AGV1','AGV2'].map(id=>[id,P.rotulos.caja(id)]).filter(x=>x[1]);
  let peor={d:Infinity};for(const [a,c,w] of b.segmentosEnPantalla()){for(let i=0;i<=24;i++){const s=i/24;const x=a.x+(c.x-a.x)*s,y=a.y+(c.y-a.y)*s;for(const [id,k] of cajas){const dx=Math.max(k.x-x,0,x-(k.x+k.ancho)),dy=Math.max(k.y-y,0,y-(k.y+k.alto));const d=Math.hypot(dx,dy)-(w/2+3);if(d<peor.d)peor={d,id,x:Math.round(x),y:Math.round(y)};}}}return peor;})()`;
let peor = { d: Infinity };
const paso = async (s) => { const n = Math.round(s / 0.05); for (let i = 0; i < n; i++) { await ev(`(()=>{const P=${J}('Planta');P.reloj.reanudar();P.reloj.avanzar(0.05);P.reloj.pausar();P._dibujar();})()`); const m = await ev(MEDIR); if (m && m.d < peor.d) peor = m; } };
const pulsar = (id) => ev(`${J}('Planta').pulsarControl('${id}')`);
await foto('reposo');
await pulsar('ir2');
const t0 = await ev(`${J}('Planta').reloj.ahora`);
await paso(1); await foto('girando');
// Pausa: la pose no cambia aunque pase tiempo real.
const pose = `JSON.stringify(${J}('Planta').entidades.find(e=>e.id==='BRAZO').segmentosEnPantalla().map(s=>[Math.round(s[1].x),Math.round(s[1].y)]))`;
const p1 = await ev(pose); await sl(800); await cuadros(5);
ok('en pausa el brazo se queda quieto', (await ev(pose)) === p1);
await paso(1.05);
const llego = await ev(`(()=>{const P=${J}('Planta');const b=P.entidades.find(e=>e.id==='BRAZO');return {estado:P.celda.estado('BRAZO'),t:P.reloj.ahora,fin:b.trayecto.t0+b.trayecto.dur,dur:b.trayecto.dur}})()`);
ok('el viaje dura lo que dura Moviendo en el reloj de simulación (2 s)', Math.abs(llego.dur - 2) < 1e-9 && Math.abs(llego.fin - (t0 + 2)) < 1e-6 && llego.estado === 'Mandril_Cerrado', JSON.stringify(llego));
await foto('puerta_fresadora2');
await pulsar('abrir'); await paso(0.4); await foto('pinza_abierta');
ok('abrir_mandril: los dedos se abren', await ev(`${J}('Planta').entidades.find(e=>e.id==='BRAZO').pinza.hasta===1`));
await pulsar('pieza'); await paso(0.2); await foto('bloque_volando');
ok('cargar: el bloque gris viaja hacia la pinza', await ev(`(()=>{const b=${J}('Planta').entidades.find(e=>e.id==='BRAZO');return b.accion?.tipo==='cargar'})()`));
await paso(0.3); await foto('bloque_entrando');
ok('cargar: el bloque va en la pinza y la pinza entra por la puerta', await ev(`${J}('Planta').entidades.find(e=>e.id==='BRAZO').carga==='bloque'`));
await paso(0.6);
ok('el bloque quedó dentro de la fresadora (la Entrada se rellena)', await ev(`${J}('Planta').piezas.llegando.CNC2===0`));
await pulsar('cerrar'); await paso(0.3); await foto('pinza_cerrada');
await paso(0.8); await foto('de_vuelta');
await pulsar('fresar2');
await pulsar('ir1'); await paso(2.1); await foto('puerta_fresadora1');
await pulsar('volver'); await paso(1);
// Velocidad x4: el viaje dura los mismos 2 s de simulación.
await ev(`${J}('Planta').reloj.cambiarVelocidad(4)`);
await pulsar('ir1'); const t1 = await ev(`${J}('Planta').reloj.ahora`);
const dur4 = await ev(`(()=>{const b=${J}('Planta').entidades.find(e=>e.id==='BRAZO');b.actualizar(${J}('Planta').reloj.ahora);return b.trayecto.dur})()`);
ok('a x4 el viaje sigue durando 2 s de simulación', Math.abs(dur4 - 2) < 1e-9, `(${dur4})`);
await paso(2.1); await pulsar('volver'); await paso(1);
await ev(`${J}('Planta').reloj.cambiarVelocidad(1)`);
await pulsar('agv1'); await paso(5.5); await foto('hacia_la_mesa');
await paso(5);
await pulsar('ir2'); await paso(2.1); await pulsar('abrir'); await paso(0.4);
ok('la Fresadora 2 terminó su pieza', (await ev(`${J}('Planta').celda.estado('CNC2')`)) === 'Terminado');
await pulsar('pieza'); await paso(0.45); await foto('toma_la_pieza');
ok('descargar: la pinza toma la pieza (ya no está en la ventana)', await ev(`(()=>{const P=${J}('Planta');const b=P.entidades.find(e=>e.id==='BRAZO');return b.carga==='pieza'&&!P.piezas.retenida.CNC2})()`));
await paso(0.7); await foto('vuelve_con_la_pieza');
await paso(0.8);
ok('de vuelta en reposo suelta la pieza hacia «Piezas terminadas»', await ev(`(()=>{const P=${J}('Planta');const b=P.entidades.find(e=>e.id==='BRAZO');return b.carga===null&&(P.piezas.vuelosActivos.size>0||P.piezas.mostradas===1)})()`));
ok('en todo el ciclo el brazo nunca toca la etiqueta de una máquina', peor.d > 1, JSON.stringify(peor));
// Lo mismo en Modo análisis (etiquetas técnicas, más chicas).
await ev(`${J}('Planta').fijarModoVista('analisis')`); await cuadros(3);
peor = { d: Infinity };
await pulsar('ir1'); await paso(2.1); await pulsar('volver'); await paso(0.8); await pulsar('ir2'); await paso(2.1); await pulsar('volver'); await paso(0.8);
ok('Modo análisis: el brazo tampoco toca las etiquetas', peor.d > 1, JSON.stringify(peor));
await ev(`${J}('Planta').fijarModoVista('juego')`); await cuadros(3);
// ---- Segunda parte: el panel del autómata (clic en una máquina) ----
//   - Panel lateral a la derecha (36 % del ancho, de bajo el HUD a sobre la barra) que entra deslizándose; la cámara se corre para
//     que la fábrica completa (máquinas, nombres y carritos) quede a su izquierda; Esc, la X o un clic fuera lo cierran y la cámara
//     vuelve a donde estaba.
//   - Diagrama con los textos REALES: ninguna etiqueta toca a otra ni a un nodo, todo dentro de su área y cada nombre dentro de su
//     nodo; leyenda, teclas e historial sin encimarse; ningún texto del HUD de la partida queda bajo el panel.
//   - Lo mismo para la fresadora, el carrito y el brazo, en Modo juego y en Modo análisis, y en el celular con el panel abajo.
const REVISAR = `(()=>{
  const P=${J}('Planta'), H=${J}('HUDMaquina'), G=${J}('HUDGeneral');
  const mal=[];
  const toca=(a,b,s=0)=>a.x<b.x+b.ancho+s&&b.x<a.x+a.ancho+s&&a.y<b.y+b.alto+s&&b.y<a.y+a.alto+s;
  const dentro=(a,b,s=0)=>a.x>=b.x-s&&a.y>=b.y-s&&a.x+a.ancho<=b.x+b.ancho+s&&a.y+a.alto<=b.y+b.alto+s;
  const caja=(t)=>({x:t.x-(t.originX||0)*t.width,y:t.y-(t.originY||0)*t.height,ancho:t.width,alto:t.height});
  const d=H.diagrama, L=H.L;
  const nodos=Object.values(d.nodos);
  const etq=d.aristas.map(a=>({...caja(a.textoObj),q:a.texto.split(String.fromCharCode(10)).join(' / ')}));
  for(const e of etq){
    if(!dentro(e,L.grafo))mal.push('etiqueta fuera del diagrama: '+e.q);
    for(const n of nodos)if(toca(e,{x:n.x-3,y:n.y-3,ancho:n.w+6,alto:n.h+6},1))mal.push('«'+e.q+'» toca el nodo '+n.estado);
  }
  for(let i=0;i<etq.length;i++)for(let j=i+1;j<etq.length;j++)if(toca(etq[i],etq[j],1))mal.push('«'+etq[i].q+'» toca «'+etq[j].q+'»');
  for(const n of nodos){const t=caja(n.textoObj);if(!dentro(t,{x:n.x,y:n.y,ancho:n.w,alto:n.h}))mal.push('el nombre no cabe en el nodo '+n.estado);}
  // Leyenda, teclas e historial: cada uno en su sitio, sin encimarse, dentro del panel.
  const ley=caja(H.leyenda), interior={x:6,y:6,ancho:H.panel.ancho-12,alto:H.panel.alto-12};
  const teclas=H.botones.map(b=>({x:b.tecla.x,y:b.tecla.y,ancho:b.tecla.ancho,alto:b.tecla.alto,q:b.texto.text}));
  const hist={x:L.historial.x,y:L.historial.y,ancho:L.historial.ancho,alto:L.historial.alto};
  if(!dentro(ley,interior))mal.push('la leyenda se sale del panel');
  for(const k of teclas){
    if(!dentro(k,interior))mal.push('tecla fuera del panel: '+k.q);
    if(toca(k,ley)||toca(k,hist)||toca(k,L.grafo))mal.push('la tecla «'+k.q+'» se encima con la leyenda, el historial o el diagrama');
    const tt=H.botones.find(b=>b.texto.text===k.q).texto;if(tt.width>k.ancho-4)mal.push('el texto no cabe en la tecla «'+k.q+'»');
  }
  if(toca(ley,hist)||toca(ley,L.grafo)&&H.lado==='lado')mal.push('la leyenda se encima');
  if(!dentro(hist,interior))mal.push('el historial se sale del panel');
  for(const t of [H.cabeceraLista,...H.columnas.flatMap(c=>[c.t,c.c,c.f])])if(t.visible&&t.text&&!dentro(caja(t),hist,1))mal.push('el historial se sale de su recuadro: '+t.text.slice(0,30));
  // La placa del título y las pestañas no se enciman con la X.
  const xr={x:H.panel.ancho-39,y:-8,ancho:34,alto:34};
  const placa={x:10,y:-8,ancho:H.titulo.width+(H.tituloSigla.width+6)+36,alto:30};
  // Nada del panel (ni la placa ni la X) sube sobre el HUD de arriba, que llega a y 50.
  if(H.panel.y-8<52&&H.lado==='lado')mal.push('la placa o la X tocan el HUD de arriba');
  if(toca(placa,xr))mal.push('la placa del título toca la X');
  // Ningún texto del HUD de la partida bajo el panel.
  const visibleTodo=(o)=>{for(let p=o;p;p=p.parentContainer)if(!p.visible||p.alpha===0)return false;return true;};
  const panel=H.caja;
  const textos=[];const juntar=(lista)=>lista.forEach(o=>{if(o.list)juntar(o.list);else if(o.type==='Text')textos.push(o);});
  juntar(G.children.list);
  for(const t of textos)if(visibleTodo(t)&&t.text&&t.text.trim()){const b=t.getBounds();if(toca({x:b.x,y:b.y,ancho:b.width,alto:b.height},panel))mal.push('texto del HUD bajo el panel: '+t.text.slice(0,30));}
  // La fábrica completa (máquinas, nombres, recorridos de los carritos) en la parte libre de la pantalla.
  const c=P.cajaFabrica();const a=P.aPantallaLogica(c.x,c.y),b=P.aPantallaLogica(c.x+c.ancho,c.y+c.alto);
  const libre=${'{'}lado:{x:8,y:56,ancho:${'598'}-8,alto:486-56},abajo:{x:8,y:56,ancho:944,alto:290-56}${'}'}[H.lado];
  const vista={x:a.x,y:a.y,ancho:b.x-a.x,alto:b.y-a.y};
  if(!dentro(vista,libre,1))mal.push('la fábrica no cabe a la vista: '+JSON.stringify(vista));
  for(const e of P.entidades)for(const p of e.silueta){const q=P.aPantallaLogica(p.x,p.y);if(toca({x:q.x,y:q.y,ancho:0,alto:0},panel,-1)){mal.push('la máquina '+e.id+' queda bajo el panel');break;}}
  for(const id of ['CNC1','CNC2','BRAZO','MESA','AGV1','AGV2']){const r=P.rotulos.caja(id);if(!r)continue;const q=P.aPantallaLogica(r.x,r.y);if(toca({x:q.x,y:q.y,ancho:r.ancho*P.vista.zoom,alto:r.alto*P.vista.zoom},panel))mal.push('el nombre de '+id+' queda bajo el panel');}
  return {mal,etiquetas:etq.length,teclas:teclas.map(k=>k.q),panel,zoom:P.vista.zoom};
})()`;
const abrirMaquina = async (id) => {
  await ev(`(()=>{const P=${J}('Planta');const m=P.entidades.find(e=>e.id==='${id}');${J}('HUDMaquina').abrir(m.id,m.nombre);return 1})()`);
  await esperar(`(()=>{const h=${J}('HUDMaquina');return h.abierto&&h.maquinaId==='${id}'&&!h._sucia&&h.botones.length>0})()`, 5000);
};
// Espera a que la cámara y el panel dejen de moverse (en Edge sin ventana los cuadros son lentos y un tween de 260 ms tarda más).
const quieta = async () => { await esperar(`(()=>{const P=${J}('Planta'),H=${J}('HUDMaquina');return !P._tweenVista?.isPlaying()&&H.tweens.getTweensOf(H.contenedor).length===0})()`, 8000); await cuadros(3); };
const vistaAhora = () => ev(`JSON.stringify(${J}('Planta').vista)`);
const mismaVista = async (antes) => { const a = JSON.parse(antes); const b = JSON.parse(await vistaAhora()); return ['zoom', 'sx', 'sy'].every((k) => Math.abs(a[k] - b[k]) < 1e-6); };

// Dejar la escena con algo de historia: el brazo ya abrió la pinza frente a la Fresadora 2.
await ev(`${J}('Planta').reloj.pausar()`);
await pulsar('ir2'); await paso(2.1); await pulsar('abrir'); await paso(0.4);
const vistaInicial = await vistaAhora();
await ev(`(()=>{const P=${J}('Planta');const m=P.entidades.find(e=>e.id==='BRAZO');${J}('HUDMaquina').abrir(m.id,m.nombre);return 1})()`);
const xEntrando = await ev(`${J}('HUDMaquina').contenedor.x`);
await quieta();
const caja = await ev(`JSON.stringify(${J}('HUDMaquina').caja)`);
const cj = JSON.parse(caja);
ok('panel lateral a la derecha: 36 % del ancho, de bajo el HUD a sobre la barra de teclas', cj.x + cj.ancho === 952 && Math.abs(cj.ancho / 960 - 0.36) < 0.005 && cj.y >= 52 && cj.y + cj.alto <= 490, caja);
const xFinal = await ev(`${J}('HUDMaquina').contenedor.x`);
ok('el panel entra deslizándose desde la derecha', xEntrando > 700 && Math.abs(xFinal - 606) < 0.5, `(x al abrir ${Math.round(xEntrando)}, al final ${xFinal})`);
ok('título en la placa: nombre sencillo y técnico («Brazo robot · Brazo»)', (await ev(`${J}('HUDMaquina').titulo.text + ' ' + ${J}('HUDMaquina').tituloSigla.text`)) === 'Brazo robot · Brazo');
ok('pestañas Autómata, Acciones y Composición', (await ev(`Object.values(${J}('HUDMaquina').pestanas).filter(p=>p.t.visible).map(p=>p.t.text).join('|')`)) === 'Autómata|Acciones|Composición');
ok('el estado actual es Mandril_Abierto (glow verde) y la palabra del historial es «m l a»', (await ev(`${J}('HUDMaquina')._estadoNodo`)) === 'Mandril_Abierto' && (await ev(`${J}('HUDMaquina').cabeceraLista.text`)).endsWith('m l a'));
const verdes = await ev(`JSON.stringify(${J}('HUDMaquina').botones.map(b=>[b.texto.text,b.d.tipo]))`);
ok('teclas de eventos: Meter bloque y Cerrar pinza en verde, Sacar pieza en gris', verdes === JSON.stringify([['Meter bloque', 'verde'], ['Sacar pieza', 'gris'], ['Cerrar pinza', 'verde']]), verdes);
for (const id of ['BRAZO', 'CNC2', 'AGV1', 'CNC1', 'AGV2']) {
  await abrirMaquina(id); await quieta();
  const r = await ev(REVISAR);
  ok(`panel de ${id} (Modo juego): nada encimado y la fábrica completa a la izquierda`, r && r.mal.length === 0, JSON.stringify(r?.mal?.length ? r.mal.slice(0, 4) : { etiquetas: r?.etiquetas, zoom: r?.zoom }));
  if (id === 'BRAZO') await foto('panel_brazo');
  if (id === 'CNC2') await foto('panel_fresadora');
  if (id === 'AGV1') await foto('panel_carrito');
}
// Tooltip de una tecla gris: la razón al pasar el mouse.
await abrirMaquina('BRAZO'); await sl(400);
await ev(`(()=>{const h=${J}('HUDMaquina');const b=h.botones.find(x=>x.d.tipo==='gris');b.rect.emit('pointerover',{wasTouch:false});})()`); await cuadros(2);
ok('al pasar el mouse por una tecla gris sale la razón', (await ev(`${J}('HUDMaquina').tip.visible && ${J}('HUDMaquina').tip.text.length > 10`)) === true, JSON.stringify(await ev(`[${J}('HUDMaquina').maquinaId, ${J}('HUDMaquina').tip.text]`)));
await ev(`(()=>{const h=${J}('HUDMaquina');h.botones.forEach(b=>b.rect.emit('pointerout'));})()`);
// Modo análisis: las teclas dicen «código · evento».
await ev(`${J}('Planta').fijarModoVista('analisis')`); await cuadros(4);
await abrirMaquina('CNC2'); await quieta();
const ra = await ev(REVISAR);
ok('panel de CNC2 (Modo análisis): teclas «c · cargar» y nada encimado', ra && ra.mal.length === 0 && ra.teclas.includes('c · cargar'), JSON.stringify(ra?.mal?.length ? ra.mal.slice(0, 4) : ra?.teclas));
await ev(`${J}('Planta').fijarModoVista('juego')`); await cuadros(4);
// Cierre: Esc, la X y un clic fuera; la cámara vuelve.
await abrirMaquina('BRAZO'); await quieta();
await tecla('Escape'); await quieta();
ok('Esc cierra el panel y la cámara vuelve a su sitio', (await ev(`${J}('HUDMaquina').abierto`)) === false && (await mismaVista(vistaInicial)) && (await ev(`${J}('HUDMaquina').contenedor.visible`)) === false && !(await activa('MenuPausa')), await vistaAhora());
await abrirMaquina('CNC1'); await quieta();
await ev(`${J}('HUDMaquina').cerrarBoton.emit('pointerup')`); await quieta();
ok('la X cierra el panel y la cámara vuelve', (await ev(`${J}('HUDMaquina').abierto`)) === false && (await mismaVista(vistaInicial)));
await abrirMaquina('AGV1'); await quieta();
const suelo = await ev(`JSON.stringify(${J}('Planta').aPantallaLogica(448 + (6 - 0) * 32, 90 + (6 + 0) * 16))`);
const s = JSON.parse(suelo);
const escala = await ev(`window.juego.canvas.getBoundingClientRect().width / 960`);
const rect = JSON.parse(await ev(`JSON.stringify(window.juego.canvas.getBoundingClientRect())`));
for (const tp of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type: tp, x: rect.left + s.x * escala, y: rect.top + s.y * escala, button: 'left', clickCount: 1 });
await quieta();
ok('un clic fuera (en el piso de la planta) cierra el panel y la cámara vuelve', (await ev(`${J}('HUDMaquina').abierto`)) === false && (await mismaVista(vistaInicial)), suelo);
// Abrir la lista del log cierra el panel (ocupan el mismo sitio) y con el panel abierto las alertas se esconden.
await abrirMaquina('CNC2'); await sl(400); await cuadros(2);
ok('con el panel abierto las alertas se esconden', (await ev(`${J}('HUDGeneral').alertas.oculta`)) === true);
await ev(`${J}('HUDGeneral').alternarListaLog()`); await sl(400); await cuadros(2);
ok('abrir la lista del log cierra el panel', (await ev(`${J}('HUDMaquina').abierto`)) === false && (await ev(`${J}('HUDGeneral').listaLogAbierta`)) === true);
await ev(`${J}('HUDGeneral').alternarListaLog()`); await sl(400); await cuadros(2);
ok('al cerrarlo las alertas vuelven', (await ev(`${J}('HUDGeneral').alertas.oculta`)) === false);

// Celular (844 × 390, táctil): el panel va abajo, a todo el ancho, y la fábrica queda arriba.
await tamano(844, 390, true);
await abrir('?efectos=0&intro=0&panel=abajo');
await ev(`${J}('Titulo')._iniciar(false)`);
await esperar(`${J}('Planta').scene.isActive() && ${J}('HUDGeneral').scene.isActive()`);
await sl(1500); await tecla('Escape');
await esperar(`!${J}('HUDGeneral').enCuenta`, 15000);
await ev(`${J}('Planta').reloj.pausar()`); await ev(`${J}('Planta').fijarModoVista('juego')`); await cuadros(3);
const vistaCel = await vistaAhora();
for (const id of ['BRAZO', 'CNC1', 'AGV2']) {
  await abrirMaquina(id); await quieta();
  const r = await ev(REVISAR);
  const cajaCel = r?.panel ?? {};
  ok(`celular, panel de ${id}: abajo a todo el ancho, nada encimado y la fábrica arriba`, r && r.mal.length === 0 && cajaCel.y >= 280 && cajaCel.ancho > 900, JSON.stringify(r?.mal?.length ? r.mal.slice(0, 4) : { panel: cajaCel, zoom: r?.zoom }));
  if (id === 'BRAZO') await foto('panel_celular');
}
await tecla('Escape'); await quieta();
ok('celular: Esc cierra el panel de abajo y la cámara vuelve', (await ev(`${J}('HUDMaquina').abierto`)) === false && (await mismaVista(vistaCel)));
await tamano(960, 540);

console.log('errores de página:', errs.length); errs.slice(0, 5).forEach((e) => console.log('  ', e));
edge.kill();
process.exit(filas.some((f) => f.startsWith('FALLA')) || errs.length ? 1 : 0);
