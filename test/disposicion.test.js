// Disposición del HUD (docs/arte.md, sección 8). Error real encontrado en la revisión: el botón "?" se había puesto en (144, 52) y
// tapaba el título del Inspector y el cuadro del tutorial. Esta prueba evita que vuelva a pasar: nada se encima y todo cabe.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ZONAS, BOTONES, BOTON_TACTIL, ANCHO_LOGICO, ALTO_LOGICO, PANEL_MAQUINA, RADAR_JUEGO, barraTeclas, VISTA_INICIAL } from '../src/disposicion.js';

const todos = [
  ...Object.entries(ZONAS).map(([nombre, r]) => ({ nombre: `zona ${nombre}`, ...r })),
  ...Object.entries(BOTONES).map(([nombre, r]) => ({ nombre: `botón ${nombre}`, ...r })),
];
const seEncima = (a, b) => a.x < b.x + b.ancho && b.x < a.x + a.ancho && a.y < b.y + b.alto && b.y < a.y + a.alto;

test('todas las zonas y botones caben en el lienzo de 960 x 540', () => {
  for (const r of todos) {
    assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.ancho <= ANCHO_LOGICO && r.y + r.alto <= ALTO_LOGICO, `${r.nombre} se sale del lienzo`);
  }
});

test('ninguna zona ni botón se encima con otro', () => {
  for (let i = 0; i < todos.length; i++) {
    for (let j = i + 1; j < todos.length; j++) {
      assert.ok(!seEncima(todos[i], todos[j]), `${todos[i].nombre} se encima con ${todos[j].nombre}`);
    }
  }
});

test('todos los botones miden al menos 44 px (mínimo táctil) en cada lado', () => {
  for (const [nombre, b] of Object.entries(BOTONES)) {
    assert.ok(b.ancho >= BOTON_TACTIL && b.alto >= BOTON_TACTIL, `${nombre} mide ${b.ancho}x${b.alto}`);
  }
});

test('los botones de la barra superior no tapan los paneles que se abren debajo (que empiezan en y = 52)', () => {
  for (const nombre of ['pantalla', 'ayuda', 'silencio', 'vel1', 'vel2', 'vel4', 'vel8', 'pausa', 'modo']) {
    assert.ok(BOTONES[nombre].y + BOTONES[nombre].alto <= 52, `${nombre} baja de la barra superior`);
  }
});

test('Inspector a pantalla completa: sus zonas caben en 960 x 540 y no se enciman (18.21)', async () => {
  const { ZONAS_INSPECTOR, TABLAS_INSPECTOR } = await import('../src/disposicion.js');
  const zonas = Object.entries(ZONAS_INSPECTOR).map(([nombre, r]) => ({ nombre, ...r }));
  for (const r of zonas) assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.ancho <= ANCHO_LOGICO && r.y + r.alto <= ALTO_LOGICO, `${r.nombre} se sale`);
  for (let i = 0; i < zonas.length; i++) for (let j = i + 1; j < zonas.length; j++) assert.ok(!seEncima(zonas[i], zonas[j]), `${zonas[i].nombre} con ${zonas[j].nombre}`);
  // Las 3 tablas con 10 lugares (con el Controlador) y 8 transiciones caben en la zona de arriba.
  const t = TABLAS_INSPECTOR;
  const z = ZONAS_INSPECTOR.tablas;
  assert.ok(t.etiqueta + 3 * 10 * t.celda + 2 * t.hueco <= z.ancho, 'las tablas no caben a lo ancho');
  assert.ok(t.cabecera + 8 * t.alto <= z.alto, 'las tablas no caben a lo alto');
  // Abajo: ecuación a la izquierda y «Probar disparo» a la derecha, lado a lado.
  assert.ok(ZONAS_INSPECTOR.ecuacion.x + ZONAS_INSPECTOR.ecuacion.ancho < ZONAS_INSPECTOR.probar.x);
  assert.ok(ZONAS_INSPECTOR.tablas.y + ZONAS_INSPECTOR.tablas.alto < ZONAS_INSPECTOR.ecuacion.y);
});

test('menú principal (19.16): logo, 3 botones, jugador, récord, Rocío y su globo no se enciman y caben en 960 x 540', async () => {
  const { MENU_TITULO: M } = await import('../src/disposicion.js');
  // Cada botón crece un 8 % con el foco y lleva 4 px de contorno y 7 de sombra: se comparan con ese margen.
  const conMargen = (r, k = 0.08) => ({ x: r.x - r.ancho * k / 2 - 4, y: r.y - r.alto * k / 2 - 4, ancho: r.ancho * (1 + k) + 8, alto: r.alto * (1 + k) + 12 });
  const cajas = { logo: M.logo, jugar: conMargen(M.jugar), tutorial: conMargen(M.tutorial), mas: conMargen(M.mas), jugador: M.jugador, record: M.record, rocio: M.rocio, globo: M.globo };
  const nombres = Object.keys(cajas);
  for (let i = 0; i < nombres.length; i++) {
    const r = cajas[nombres[i]];
    assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.ancho <= ANCHO_LOGICO && r.y + r.alto <= ALTO_LOGICO, `${nombres[i]} se sale`);
    for (let j = i + 1; j < nombres.length; j++) assert.ok(!seEncima(r, cajas[nombres[j]]), `${nombres[i]} y ${nombres[j]} se enciman`);
  }
  // JUGAR es el más grande y los 3 van centrados.
  assert.ok(M.jugar.ancho > M.tutorial.ancho && M.jugar.alto > M.tutorial.alto);
  for (const b of [M.jugar, M.tutorial, M.mas]) assert.equal(b.x + b.ancho / 2, ANCHO_LOGICO / 2);
  // El submenú (8 botones, con «Estadísticas») cabe bajo el logo y no toca a Rocío ni al récord; cada botón mide al menos 34 px.
  const s = M.submenu;
  const col = { x: s.x, y: s.y, ancho: s.ancho, alto: (s.filas - 1) * s.paso + s.alto };
  assert.ok(col.y >= M.logo.y + M.logo.alto && col.y + col.alto <= ALTO_LOGICO - 20);
  assert.ok(!seEncima(col, M.rocio) && !seEncima(col, M.record) && !seEncima(col, M.jugador));
  assert.ok(s.alto + 8 >= BOTON_TACTIL - 2 && s.paso > s.alto);
});

test('insignias públicas (contador y récord mundial): abajo, una sobre otra, sin tapar el récord, Rocío, su globo ni los botones', async () => {
  const { MENU_TITULO: M } = await import('../src/disposicion.js');
  // El récord local puede crecer con su texto hasta unos 210 px; Rocío con su marco; el globo; los 3 botones con el foco.
  const record = { ...M.record, ancho: 210 };
  const rocio = { x: M.rocio.cx - M.rocio.radio - 6, y: M.rocio.cy - M.rocio.radio - 6, ancho: 2 * M.rocio.radio + 12, alto: 2 * M.rocio.radio + 12 };
  const masFoco = { x: M.mas.x - 14, y: M.mas.y - 6, ancho: M.mas.ancho + 28, alto: M.mas.alto + 20 };
  for (const [nombreI, i] of Object.entries({ contador: M.estadisticas, mundial: M.mundial })) {
    assert.ok(i.y + i.alto <= ALTO_LOGICO - 8 && i.y >= ALTO_LOGICO / 2, `${nombreI}: va abajo y cabe`);
    for (const [nombre, r] of Object.entries({ record, rocio, globo: M.globo, jugar: M.jugar, tutorial: M.tutorial, mas: masFoco })) {
      assert.ok(!seEncima(i, r), `la insignia ${nombreI} se encima con ${nombre}`);
    }
  }
  assert.ok(!seEncima(M.estadisticas, M.mundial) && M.mundial.y < M.estadisticas.y, 'el récord mundial va justo encima del contador');
  // Con MÁS abierto (9 botones) las dos se esconden, igual que el globo de Rocío: la columna puede bajar hasta ellas.
  const s = M.submenu;
  assert.equal(s.filas, 9);
  assert.ok(s.paso >= s.alto + 6, 'los botones de MÁS no se tocan');
});

test('MÁS → Ranking: pestañas, tabla de 10 filas, nota y Cerrar caben en el panel y no se enciman', async () => {
  const { PANEL_RANKING: P } = await import('../src/disposicion.js');
  const p = P.panel;
  const t = P.pestanas;
  const pestanas = [0, 1, 2].map((i) => ({ x: t.x + i * (t.ancho + t.hueco) - 4, y: t.y - 4, ancho: t.ancho + 8, alto: t.alto + 20 }));
  assert.ok(Math.abs(t.x + (3 * t.ancho + 2 * t.hueco) / 2 - ANCHO_LOGICO / 2) <= 1, 'pestañas centradas');
  assert.ok(P.tabla.cabecera + 10 * P.tabla.fila <= P.tabla.alto, 'caben 10 filas');
  const cajas = [...pestanas, { ...P.tabla, alto: P.tabla.alto + 6 }, P.nota, P.cerrar];
  for (const r of cajas) assert.ok(r.x >= p.x && r.y >= p.y + 24 && r.x + r.ancho <= p.x + p.ancho && r.y + r.alto <= p.y + p.alto, JSON.stringify(r));
  for (let a = 0; a < cajas.length; a++) for (let b = a + 1; b < cajas.length; b++) assert.ok(!seEncima(cajas[a], cajas[b]), `${a} y ${b}`);
});

test('MÁS → Estadísticas: las cajas del panel caben dentro de él y no se enciman', async () => {
  const { PANEL_ESTADISTICAS: P } = await import('../src/disposicion.js');
  const p = P.panel;
  assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.ancho <= ANCHO_LOGICO && p.y + p.alto <= ALTO_LOGICO);
  // Cada tarjeta lleva 3 px de contorno y 5 de sombra.
  const cajas = Object.entries(P).filter(([n]) => n !== 'panel').map(([nombre, r]) => ({ nombre, x: r.x - 3, y: r.y - 3, ancho: r.ancho + 6, alto: r.alto + 9 }));
  for (const r of cajas) assert.ok(r.x >= p.x && r.y >= p.y + 24 && r.x + r.ancho <= p.x + p.ancho && r.y + r.alto <= p.y + p.alto, `${r.nombre} se sale`);
  for (let a = 0; a < cajas.length; a++) for (let b = a + 1; b < cajas.length; b++) assert.ok(!seEncima(cajas[a], cajas[b]), `${cajas[a].nombre} y ${cajas[b].nombre}`);
  assert.ok(P.cerrar.alto >= BOTON_TACTIL && P.cerrar.ancho >= BOTON_TACTIL);
});

test('«Cómo jugar» (19.16): pestañas, tarjetas, teclado, Rocío y botones dentro del panel y sin encimarse', async () => {
  const { COMO_JUGAR: D, RECORTES_FABRICA } = await import('../src/disposicion.js');
  const p = D.panel;
  const dentro = (r, n) => assert.ok(r.x >= p.x && r.y >= p.y && r.x + r.ancho <= p.x + p.ancho && r.y + r.alto <= p.y + p.alto, `${n} se sale del panel`);
  const fila = (z, n) => Array.from({ length: n }, (_, i) => ({ x: z.x + i * (z.ancho + z.hueco), y: z.y, ancho: z.ancho, alto: z.alto }));
  const circulo = (c) => ({ x: c.cx - c.radio - 6, y: c.cy - c.radio - 6, ancho: 2 * c.radio + 12, alto: 2 * c.radio + 12 });
  const pestanas = D.pestanas.anchos.reduce((a, w) => { const x = a.length ? a.at(-1).x + a.at(-1).ancho + D.pestanas.hueco : D.pestanas.x; return [...a, { x, y: D.pestanas.y, ancho: w, alto: D.pestanas.alto }]; }, []);
  // Pestaña 1.
  const t = D.teclado;
  const teclas = [4, 5, 4].flatMap((n, i) => Array.from({ length: n }, (_, j) => ({ x: t.x + i * t.desplazamiento + j * (t.tecla + t.hueco), y: t.y + i * (t.alto + t.hueco), ancho: t.tecla, alto: t.alto })));
  const paginas = {
    fabrica: [...fila(D.tarjetasFabrica, 4), D.herramienta, circulo(D.rocio1), D.globo1, D.siguiente],
    juego: [...fila(D.tarjetasMision, 4), ...teclas, { x: D.leyenda.x, y: D.leyenda.y, ancho: D.leyenda.ancho, alto: 5 * D.leyenda.fila }, circulo(D.rocio2), D.globo2, D.unaPieza, D.atajos, D.aJugar, D.siguiente2],
    teoria: [D.colores, D.teoria, D.aJugar],
  };
  for (const [nombre, cajas] of Object.entries(paginas)) {
    const todas = [...pestanas, ...cajas];
    todas.forEach((r, i) => {
      dentro(r, `${nombre}[${i}]`);
      for (let j = i + 1; j < todas.length; j++) assert.ok(!seEncima(r, todas[j]), `${nombre}: ${i} y ${j} se enciman`);
    });
  }
  // Las teclas miden al menos 44 px de alto (táctil) y los recortes de la fábrica caben en la imagen de 1920 x 1081.
  assert.ok(t.alto >= BOTON_TACTIL && t.tecla >= BOTON_TACTIL);
  for (const [id, [x, y, w, h]] of Object.entries(RECORTES_FABRICA)) assert.ok(x >= 0 && y >= 0 && x + w <= 1920 && y + h <= 1081 && w / h > 1.3 && w / h < 1.7, id);
});

test('botón del modo de vista (19.13 y 19.17): arriba a la derecha junto al radar, que el panel de una máquina (y ≥ 56) nunca tapa', () => {
  const b = BOTONES.modo;
  assert.ok(b.y + b.alto <= PANEL_MAQUINA.y - 8, 'el panel de la máquina (con su placa y su X, que suben 8 px) no tapa el botón');
  assert.ok(b.x >= ZONAS.radar.x + ZONAS.radar.ancho && b.x + b.ancho <= ANCHO_LOGICO, 'va a la derecha del radar');
  assert.ok(RADAR_JUEGO.x >= ZONAS.radar.x && RADAR_JUEGO.x + RADAR_JUEGO.ancho <= ZONAS.radar.x + ZONAS.radar.ancho && RADAR_JUEGO.y + RADAR_JUEGO.alto <= 52, 'la luz del radar cabe en su panel');
});

test('barra de teclas (19.17): sin las teclas de herramienta (sin Markov) se vuelve a centrar y nada se encima', () => {
  const sin = barraTeclas((c) => !c.startsWith('herr'));
  const lista = Object.values(sin).sort((a, b) => a.x - b.x);
  assert.equal(lista.length, 11);
  for (let i = 1; i < lista.length; i++) assert.ok(lista[i].x >= lista[i - 1].x + lista[i - 1].ancho);
  assert.ok(Math.abs(lista[0].x - (ANCHO_LOGICO - lista.at(-1).x - lista.at(-1).ancho)) <= 1);
});

test('vista inicial de la planta (19.17): un poco más cerca y la fábrica entre el HUD de arriba y la barra de teclas', () => {
  const { zoom, sx, sy } = VISTA_INICIAL;
  assert.ok(zoom > 1 && zoom <= 1.2);
  const aPantalla = (x, y) => ({ x: (x - sx - 480) * zoom + 480, y: (y - sy - 270) * zoom + 270 });
  // Las máquinas del mundo (en px de la planta sin zoom) van de la torre de la Fresadora 1 (y ≈ 100) a la etiqueta del Carrito 2
  // en su base (y ≈ 420); de izquierda a derecha, de x ≈ 128 a 832 (las esquinas del piso).
  assert.ok(aPantalla(0, 100).y >= 86, 'la Fresadora 1 queda bajo las tarjetas de entregas');
  assert.ok(aPantalla(0, 420).y <= BOTONES.ir2.y, 'el Carrito 2 queda sobre la barra de teclas');
  assert.ok(aPantalla(128, 0).x >= 0 && aPantalla(832, 0).x <= ANCHO_LOGICO, 'el piso cabe a lo ancho');
});

test('panel lateral de la máquina (19.18): a la derecha, 36 % del ancho, bajo el HUD de arriba y sobre la barra de teclas', () => {
  const p = PANEL_MAQUINA;
  assert.ok(Math.abs(p.ancho / ANCHO_LOGICO - 0.36) < 0.005 && p.x + p.ancho === ANCHO_LOGICO - 8);
  const arriba = Object.entries(BOTONES).filter(([, b]) => b.y < 100).map(([, b]) => b.y + b.alto);
  for (const z of [ZONAS.radar, ...arriba.map((y) => ({ y, alto: 0 }))]) assert.ok((z.y + z.alto) <= p.y - 8, 'el HUD de arriba queda a la vista');
  assert.ok(p.y + p.alto <= barraTeclas(() => true).controlador.y, 'la barra de teclas queda a la vista');
});
