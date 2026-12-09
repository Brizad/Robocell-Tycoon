# RoboCell Tycoon 2.5D

Simulador-juego isométrico en el navegador de una **celda de manufactura** con 2 CNC, 1 brazo robótico y 2 AGV. El jugador es el jefe
de turno: decide cuándo disparar cada evento controlable. Las máquinas se gobiernan con **autómatas** (con un supervisor que impide un
estado prohibido) y los recursos compartidos (la mesa de descarga y el brazo) con una **red de Petri** que puede caer en **deadlock**.
El radar del árbol de cobertura avisa antes de que ocurra.

Proyecto 2 de la guía *Laboratorio 1: Sistemas de Eventos Discretos con Phaser, Autómatas y Redes de Petri* (FLA-23 v.00),
Modelado Discreto, Corte 3.

**Integrantes:** Brian Acevedo, Brayan Amado y Manuel Carvajal · Modelado y Simulación de SED · Universidad de Pamplona · 2026.

**Imágenes generadas con IA** (en `public/img/`): la fábrica del título, la Ing. Rocío y los sprites de las máquinas (fresadora,
brazo, carrito y mesa). Los estados de las máquinas (luces, pinza, chispas, burbujas), el piso y el HUD se dibujan en código; la
música y los sonidos se sintetizan con Web Audio.

**Jugar en línea (Netlify):** https://flourishing-caramel-127c26.netlify.app

## Tecnología

Phaser 4.2.1 (por CDN, no se instala con npm), Vite y JavaScript. Mouse, teclado y táctil. Phaser se carga desde
`https://cdn.jsdelivr.net/npm/phaser@4.2.1/dist/phaser.min.js`, así que hace falta conexión a internet para jugar.

## Cómo ejecutar

Requisitos: Node.js 20.19 o más nuevo y npm. Python 3 solo para empaquetar el ZIP.

```bash
npm install            # instala Vite y @netlify/blobs (Phaser llega por CDN)
npm run dev            # servidor de desarrollo: http://localhost:5173
npm test               # pruebas del núcleo y del juego (node --test)
npm run build          # compila a dist/
npm run preview        # sirve dist/: http://localhost:4173
npm run pruebas        # conformidad modelo–juego y criterios del GDD
npm run modelos        # regenera src/sed/modelos/*.json desde modelos/
npm run empaquetar     # build + entrega/Grupo2_RoboCell_Fase2.zip (index.html en la raíz, máximo 5 MB)
node scripts/balance.mjs                 # mide el balance de los 3 turnos con el piloto (docs/datos/balance.json)
node scripts/azar-navegador.mjs juego 120 4   # clics y teclas al azar en Edge sin ventana (modos: juego, tutorial, flujos, galeria)
node scripts/movil-navegador.mjs         # tamaños de celular: sin scroll, aviso de girar, toques y pellizco
node scripts/juego-navegador.mjs 5173    # recorrido de los controles paso a paso, la barra, la consola, las entregas y el tutorial
node scripts/claro-navegador.mjs 5199    # menú con teclado, «Cómo jugar», nombres sencillos, etiqueta y presentación del tutorial
node scripts/costo-cuadro.mjs 5173       # costo de JS por cuadro (los fps reales se leen con F1)
node scripts/revisar-tildes.mjs          # busca palabras sin tilde en los textos del juego
node scripts/estadisticas-navegador.mjs  # contador público: el build con la función (almacén en memoria) y sin /api
node scripts/ranking-navegador.mjs       # ranking público: récord mundial, MÁS → Ranking y «Publicar mi puntaje», con y sin /api
```

Los scripts del navegador necesitan `npm run dev` abierto en el puerto 5199 (`npx vite --port 5199`; otro puerto se pasa como
argumento) y Microsoft Edge instalado.

La tecla **F** (fuerza una falla del husillo para probar la consola de reparación) solo existe con `npm run dev`.

## Cómo se juega

1. En el título: primero la portada (**Presiona cualquier tecla**); luego tres botones: **▶ JUGAR**, **TUTORIAL** (Turno 0: primero
   Rocío te presenta cada máquina y luego va paso a paso) y **MÁS** (Controles, Logros, Mejores puntajes, Créditos, Ver historia y
   Generar log). Se eligen con el mouse, tocando o con las flechas (o W S) y Enter; Esc vuelve. La primera vez, la **Ing. Rocío**, jefa
   de planta, cuenta la historia (Espacio avanza, Esc salta) y antes de cada turno da la misión. El título muestra tu récord (el mismo
   de la tabla; el tutorial no cuenta). En **Modo juego** las máquinas se llaman **Fresadora** (CNC), **Brazo robot**, **Carrito** (AGV)
   y **Mesa**, y la herramienta está **Nueva, Gastada, Vibra** o **Rota**; con **O** (Modo análisis) vuelven los nombres técnicos.
2. **Opera el brazo paso a paso** con la barra de abajo (cada botón y cada tecla dispara UN evento del autómata): **Ir a CNC 2** (Z) o
   **Ir a CNC 1** (X), **Abrir pinza** (A), **Meter bloque** (D), **Cerrar pinza** (S; el brazo vuelve solo), y luego **Fresar** (F la
   CNC 2, G la CNC 1). Para descargar: ir (Z o X), abrir (A) y **Sacar pieza** (D), que suma +100. Verde = se puede, gris = ahora no (al pasar el mouse dice
   por qué), rojo = lo bloquea el supervisor (−15 puntos si insistes).
3. Haz clic en una máquina para ver su **autómata**: grafo, estado iluminado, botones de cada evento y los últimos eventos. **Tab** cambia
   a la pestaña «Acciones», con los mismos eventos como botones grandes.
4. Los AGV traen **metal**: atiéndelos con **Q** y **W** antes de que venza la entrega (30 s; 20 s en el turno 3). **Nunca atiendas los dos
   a la vez**: cada uno toma un recurso y espera el otro (deadlock). El radar pasa a amarillo cuando hay peligro. El **Controlador de celda**
   (−150) lo evita.
5. Si una CNC falla, su botón dice **Reparar**: escribe en su consola una palabra del lenguaje `^H(CT?)+R$` (por ejemplo `HCTCR`) y pulsa Enter.
6. Son 3 turnos de 180 s con metas de 6, 8 y 9 piezas (en la Fase 1 eran 6, 8 y 8). Hay 10 logros (6 de la Fase 1 y 4 de la Fase 2). Cada turno empieza con una tarjeta y la cuenta 3, 2, 1, ¡Ya!,
   y si el radar se pone amarillo la zona de alertas dice qué AGV no atender. Con **?** se abre «Cómo jugar» en cualquier momento (3 pestañas: Tu fábrica, Misión y teclas, Colores y teoría).
7. En el celular, usa el teléfono en horizontal (en vertical aparece un aviso para girarlo). El pellizco acerca y aleja la planta.

## Controles

Las teclas siguen el **orden de la pantalla**: la CNC 2 y el AGV 2 están a la izquierda en la planta, así que sus teclas van a la
izquierda (Z, F, Q). Filas: **Q W E R** · **A S D F G** · **Z X C V** (dibujo en la ayuda **?** y en `docs/GDD.md` §19.14).

| Acción | Mouse y teclado | Táctil |
|---|---|---|
| Brazo: ir a CNC 2 / CNC 1 | **Z** / **X** | Botones de la barra |
| Brazo: abrir pinza / cerrar pinza | **A** / **S** | Botones de la barra |
| Brazo: meter bloque (CNC Libre) o sacar pieza (CNC Terminado) | **D** | Botón «Meter / Sacar» de la barra |
| Brazo: volver a reposo | **C** | Botón de la barra |
| Fresar en CNC 2 / CNC 1 | **F** / **G** | Botones de la barra |
| Reparar: abre la consola de la CNC en Falla | **R** | Botón «Reparar» (el de «Fresar») |
| Atender AGV 2 / AGV 1 | **Q** / **W** | Botones de la barra |
| Ver el autómata de una máquina | Clic en la máquina | Toque en la máquina |
| Cambiar entre «Autómata» y «Acciones» | **Tab** | Pestañas del panel |
| Pausa y menú (Continuar, Reiniciar turno, Ayuda, Sonido, Título) | **P** o **Espacio** | Botón de pausa |
| Ayuda: cómo jugar, teclas, controles y colores | **?** | Botón "?" |
| Inspector (ecuación de estado y árbol de cobertura) | **I** | Botón "Insp." |
| Vista de la red de Petri | **B** | Botón "Red" |
| Velocidad x1, x2, x4 y x8 | **1**, **2**, **4**, **8** | Botones x1, x2, x4, x8 |
| Consola de reparación | **H**, **C**, **T**, **R**, Retroceso, Enter | Botones de comandos |
| Cerrar un panel | **Esc** | Botón X |
| Mover y acercar la cámara | Arrastrar y rueda | Arrastrar y pellizco |
| Pantalla completa | **K** (en la Fase 1 era L) | Botón ⛶ |
| Silenciar, fps y demostración | **N**, **F1**, **F2** | Botón del altavoz |
| Panel de Markov (no pausa; Fase 2) | **M** o clic derecho en una CNC | Botón «Markov» |
| Cambio preventivo de la herramienta, solo en Alerta_Vibracion (Fase 2) | **V** (la CNC que atiende el brazo; en reposo, la que vibra) | Botón de la herramienta junto a «Fresar» |
| Exportar el Event Log en CSV o XES (Fase 2) | **E** | Botón «Log» |
| Últimos 10 eventos del log (Fase 2) | **L** | Menú del botón «Log» → «Ver últimos 10 eventos» |
| Mapa de calor de las esperas (Fase 2) | **H** | — |
| Generar un log de 300 casos (título, Fase 2) | **G** | Botón «Generar log (300 casos)» |
| Modo juego / Modo análisis (solo cambia lo que se ve; el Modo análisis muestra el HUD de la guía) | **O** | Botón «Modo análisis (O)» / «Modo juego (O)» bajo el radar |

## Estructura

```
index.html, vite.config.js        Phaser por CDN y base './'
modelos/                          Archivos del software académico: .jff (JFLAP), .wmod (Supremica) y .pnml (PIPE2)
docs/
  GDD.md                          Documento de diseño del juego (sección 18: mejoras de jugabilidad)
  arte.md                         Guía de arte
  modelo/                         Modelo formal en Markdown (automatas.md y petri.md): manda sobre el GDD
  pruebas.md, informe.md          Pruebas de la guía 5.9 y el informe con el postmortem
  PLAN_FINAL.md, decisiones_por_confirmar.md
  capturas/                       Capturas de las pruebas y de las funciones
.agents/skills/                   Las 5 habilidades del agente (diseñador, ingeniero SED, director de arte, ingeniero estocástico y analista de procesos)
src/sed/                          Núcleo formal SIN Phaser ni DOM: Automata, composición y supervisor, RedPetri,
                                  árbol de cobertura, Celda (sincroniza todo), consola de reparación, logros, tutorial
src/sed/modelos/                  JSON que salen de modelos/ (los importa el navegador); markov/ tiene la cadena de la Fase 2
src/sed/markov.js, herramientas.js   Cadena de Markov (P^n, π, clases, absorción, chi-cuadrado) y las herramientas de las CNC (Fase 2)
src/telemetria/                   Registrador del Event Log, exportadores CSV y XES, descarga y modo rápido (Fase 2)
analisis/                         Python de la Fase 2: validación de la cadena, minería de procesos, logs de entrega y figuras
src/entidades/, src/escenas/      Parte visible con Phaser: máquinas, fichas, vista de red, HUD, inspector, resultados, menú de pausa y ayuda
src/textos.js, src/guardado.js    Textos de ayuda (controles, leyenda, aviso de turno) y guardado local (sin Phaser)
src/disposicion.js, src/pantalla.js   Zonas y botones del HUD (con prueba de que no se encimen) y pantalla completa
src/arte/, src/iso/               Íconos, fichas y proyección isométrica 2:1
src/audio/                        Sonidos con Web Audio
src/contadorPublico.js            Contador público anónimo (cliente): visitas y partidas en segundo plano; sin /api se apaga
src/rankingPublico.js             Ranking público (cliente): récord mundial, MÁS → Ranking y «Publicar mi puntaje»; sin /api se oculta
netlify/functions/estadisticas.mjs   Función de Netlify: contador (/api/evento, /api/estadisticas) y ranking (/api/puntaje, /api/ranking)
netlify/lib/                      Lógica del ranking (validación y máximos posibles) y el filtro de groserías (solo en el servidor)
test/                             Pruebas del núcleo (`npm test`)
scripts/                          Exportar modelos, pruebas de conformidad, balance, pruebas en el navegador y empaquetado
tmp-capturas/                     Capturas temporales de las pruebas (ignorada por git)
PROMPTS.md                        Prompts usados, en orden, y cuáles hubo que corregir
```

## Reglas de diseño

- El **modelo formal manda**: lo que digan `modelos/` y `docs/modelo/` no se cambia desde el juego.
- Todo cambio de estado de una máquina pasa por **δ** (`Automata.ejecutar`) y todo recurso se mueve solo por el **disparo de una transición**
  (`RedPetri.disparar`). Las animaciones solo muestran lo que ya pasó en el núcleo.
- Si el GDD no define algo, se elige la opción más simple y se anota en `docs/decisiones_por_confirmar.md`.

## Entrega

`npm run empaquetar` hace el build y deja en `entrega/` (carpeta ignorada por git):

- `Grupo2_RoboCell_Fase2.zip`: contenido de `dist/` con `index.html` en la raíz, para el aula virtual. El script falla si pasa de
  **5 MB** (límite de Moodle; la guía permite 25 MB). La descarga del log (CSV y XES) funciona dentro del ZIP: no necesita servidor.
- `Grupo2_RoboCell_Fase2_completo.zip`: `modelos/`, `.agents/skills/`, `docs/`, `src/`, `test/`, `scripts/`, `analisis/` (sin
  `.venv`), `netlify/`, `README.md`, `PROMPTS.md`, `package.json`, `index.html` y los archivos para volver a construirlo (`package-lock.json`,
  `vite.config.js`, `netlify.toml`). Sin `node_modules`, `dist` ni `docs/mockups/`. Máximo 25 MB: **solo dentro de este ZIP** las
  capturas PNG de `docs/capturas/` van como JPG de calidad 85, con el mismo nombre y carpeta (extensión `.jpg`), y si aun así pasara
  de 25 MB, también al 75 % de su tamaño. Las del repositorio siguen en PNG. Última regeneración (2026-12-09, ranking): 223 capturas en JPG a
  su tamaño original, **19,7 MB**; el ZIP del juego, 0,49 MB.

El ZIP del juego se abre con un servidor local (por ejemplo `python -m http.server` dentro de la carpeta descomprimida) o en la
previsualización del aula virtual. Con doble clic (`file://`) el navegador bloquea el script de tipo módulo que genera Vite.

Versión publicada: https://flourishing-caramel-127c26.netlify.app (`netlify.toml`: comando `npm run build`, carpeta `dist` y la
función del contador en `netlify/functions/`).

## Contador público de visitas y partidas

Pedido del docente para medir el uso del juego en el portafolio (GDD, sección 19.19). Es **anónimo**: solo se guardan el tipo de
evento, la hora y el turno (1-3); nunca el nombre del jugador ni la IP. No cambia reglas, modelos, puntaje ni el Event Log.

- **Servidor:** `netlify/functions/estadisticas.mjs` (Netlify Functions + Netlify Blobs, gratis). `POST /api/evento` acepta solo
  `visita`, `partida_iniciada`, `turno_ganado`, `turno_perdido`, `deadlock`, `pieza`, `tutorial_completo` y `log_exportado`;
  `GET /api/estadisticas` da totales, los últimos 30 días, el año actual y las últimas 20 actividades. Guarda totales, conteos por
  día (AAAA-MM-DD, hora de Colombia) y por mes. Frena ráfagas por IP solo en memoria.
- **Juego:** al abrirlo cuenta una visita (una por navegador por día), al empezar un turno una partida, y los demás eventos cuando
  ocurren. En el menú sale la insignia «🌍 N partidas · M visitas» y en **MÁS → Estadísticas** los totales, la gráfica de 30 días, el
  resumen del año y la actividad reciente.
- **Sin servidor** (ZIP, `npm run dev`, sin red) el contador se apaga en silencio: no hay insignia, no se envía nada y el juego sigue
  igual. `?contador=0` en la dirección también lo apaga.
- **Netlify:** con el repositorio conectado al sitio, cada push despliega la función; Blobs se activa solo (no hay que crear nada en
  el panel). Si el sitio se publicó arrastrando la carpeta `dist/`, la función no se despliega: hay que conectar el repositorio
  (Site configuration → Build & deploy → Continuous deployment → Link repository) o publicar con `npx netlify-cli deploy --prod`. Los datos se ven en el panel de Netlify en
  *Blobs* (almacén `robocell-estadisticas`) y los registros de la función en *Logs → Functions*.
- **Probar la función en local:** `npm test` (con un almacén simulado) o `node scripts/estadisticas-navegador.mjs` (el build con la
  función real y un almacén en memoria). Con la CLI de Netlify, `npx netlify-cli dev` levanta el juego y `/api` juntos.

## Ranking público (tabla de puntajes mundial)

La misma función de Netlify guarda un ranking mundial (GDD, sección 19.20). No cambia reglas, modelos, puntaje ni el log, y la tabla
local «Mejores puntajes» sigue igual.

- **Publicar:** al terminar una partida (ganar el turno 3 o perder un turno; nunca en el tutorial), Resultados muestra
  **«🌍 Publicar mi puntaje»**. El apodo sale ya escrito y se puede cambiar; solo se publica al pulsar *Publicar* y el juego dice
  «¡Quedaste en el puesto N!». Una vez por partida.
- **Ver:** **MÁS → Ranking** (Histórico / Esta semana / Recientes, medallas 🥇🥈🥉 y tus apodos resaltados) y, en el menú,
  «🏆 Récord mundial: apodo · puntaje».
- **Servidor:** `POST /api/puntaje` valida el apodo (1 a 16 letras, números, espacio o guion, sin groserías), que el puntaje, las
  piezas y la duración sean posibles para el turno alcanzado (máximos en el GDD 19.20), un solo envío por id de partida y ráfagas por
  IP (cifrada en memoria, nunca guardada). Guarda solo apodo, puntaje, turno, piezas y fecha. `GET /api/ranking` da el top 10
  histórico, el de los últimos 7 días y las últimas 10.
- **Sin servidor** (ZIP, `npm run dev`, sin red) el botón, el ranking y el récord mundial no aparecen; el juego sigue igual.

### Moderación: borrar un puntaje

1. **Crear la clave (una vez):** en [app.netlify.com](https://app.netlify.com), abrir el sitio → **Site configuration → Environment
   variables → Add a variable → Add a single variable**. Key: `ADMIN_KEY`; Value: una clave larga y secreta (por ejemplo, la que da
   `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`); Scopes: al menos *Functions*. Guardar y volver a
   publicar (**Deploys → Trigger deploy → Deploy site**) para que la función la lea. No se escribe en el repositorio.
2. **Ver qué borrar:** abrir `https://flourishing-caramel-127c26.netlify.app/api/ranking`; cada entrada trae `apodo` y `fecha`.
3. **Borrar** (PowerShell; en Git Bash vale el mismo `curl.exe` con `-H` y `-d`):

```powershell
# Todas las entradas de un apodo:
Invoke-RestMethod -Method Delete -Uri https://flourishing-caramel-127c26.netlify.app/api/puntaje `
  -Headers @{ 'x-admin-key' = 'TU_CLAVE' } -ContentType 'application/json' -Body '{"apodo": "Apodo feo"}'
# Solo una (apodo y fecha exactos, como salen en /api/ranking):
Invoke-RestMethod -Method Delete -Uri https://flourishing-caramel-127c26.netlify.app/api/puntaje `
  -Headers @{ 'x-admin-key' = 'TU_CLAVE' } -ContentType 'application/json' -Body '{"apodo": "Ana", "fecha": "2026-12-09T21:13:42.701Z"}'
```

Responde `{"borrados": N}`. Sin `ADMIN_KEY` configurada responde 503; sin clave, 401; con clave equivocada, 403.

## Fase 2: Cadenas de Markov y minería de procesos

Laboratorio 2, ficha D.2. Se construye sobre la Fase 1 sin cambiarla (`npm test` sigue pasando). Cada CNC tiene una herramienta
que se desgasta según una Cadena de Markov (Nueva → Desgaste_Medio → Alerta_Vibracion → Ruptura); la Ruptura dispara la falla del
husillo de la Fase 1 por δ. El panel de Markov (M) muestra P, π^(n), Chapman-Kolmogorov, π, la vida útil y la P estimada de la
partida con su prueba chi-cuadrado. El juego registra un **Event Log** (caso = pieza) y lo descarga en CSV y XES (E).
Documentos: `docs/modelo/markov.md`, `docs/log.md`, GDD sección 19, `docs/arte.md` sección 13, `docs/informe.md` (partes 4 a 8) y
`docs/decisiones_por_confirmar.md` («Fase 2»).

```bash
node scripts/markov-vs-python.mjs        # la cadena del juego frente a analisis/resultados_python.json
node scripts/generar-logs.mjs            # logs base y mejorado (300 casos, semilla 2026) en analisis/logs/entrega/
node scripts/validar-fase2.mjs           # pruebas de 5.10: 1000 pasos frente a π y chi-cuadrado, misma semilla = mismo log, fidelidad
node scripts/markov-navegador.mjs 5199   # panel, log, exportación, HUD, mapa de calor y rendimiento en Edge sin ventana
node scripts/zip-navegador.mjs           # el ZIP de entrega: carga sin 404 y el CSV y el XES llegan a la carpeta de descargas
```

Entorno de análisis (Python 3.11 o superior; solo para formular y analizar, el juego no depende de Python):

```bash
python -m venv analisis/.venv
analisis/.venv/Scripts/python -m pip install -r analisis/requirements.txt   # macOS y Linux: analisis/.venv/bin/python
analisis/.venv/Scripts/python analisis/markov_validacion.py                  # valida la cadena (ficha D.2)
analisis/.venv/Scripts/python analisis/modelo_normativo.py                   # Workflow Net normativa (modelo_normativo.pnml)
analisis/.venv/Scripts/python analisis/mineria.py                            # descubrimiento, conformidad, desempeño y mejora
```

- `markov_validacion.py` verifica P, Chapman-Kolmogorov, clases y periodo, π, la vida útil con Ruptura absorbente y una simulación de
  10 000 pasos con semilla 2026; escribe `analisis/resultados_python.json` y falla si un valor no coincide con la ficha.
- `mineria.py` (y el cuaderno `mineria.ipynb`) analiza `analisis/logs/entrega/base.csv` y `mejorado.csv` (o las rutas que se le
  pasen): Alpha, Heuristic e Inductive Miner, fitness por tokens y alineamientos, precisión, 3 casos desviados explicados, cuello de
  botella, recurso más cargado, tiempo de ciclo, las preguntas de la ficha D.2 y la comparación base frente a mejorado. Figuras en
  `analisis/salidas/` y números en `analisis/salidas/mineria_resultados.json`. Si Graphviz (`dot`) está instalado usa los dibujos
  de PM4Py; si no, dibuja con matplotlib.
- Un log de una partida se descarga con **E** (o el botón Log) y otro de 300 casos con **Generar log** en el título. `analisis/` y
  `.venv` no entran en el ZIP del juego.
