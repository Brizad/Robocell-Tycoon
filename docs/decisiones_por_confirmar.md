# Decisiones por confirmar

Cosas que el GDD, el modelo y la guía no definen y que se resolvieron con la opción más simple y coherente. **Estado: el equipo aceptó todas las decisiones de esta lista tal como están** (decisión del 2026-11-16) y resolvió el balance del turno 3 (ver el final).
Cada una dice dónde se aplicó.

| N.º | Decisión | Dónde |
|---|---|---|
| 1 | Las piezas (bloques en bruto, pieza brillante, pila de terminadas) son solo una capa visual. No tienen estado propio: salen de los estados de las CNC y de los eventos `cargar` y `descargar`. La "Entrada" se rellena sola (los bloques en bruto no se acaban) | `src/entidades/Piezas.js`, GDD 18.6 |
| 2 | "Entrada" está en la celda (6, 5) y "Piezas terminadas" en la celda (6, 0), lejos de la mesa y de S1/S2 | `src/entidades/Piezas.js` |
| 3 | Las tarjetas de pedidos muestran hasta 3 pedidos (los más antiguos) y un "+n" si hay más | `src/escenas/HUDGeneral.js`, GDD 18.7 |
| 4 | En la pantalla de título solo "Jugar" (o Enter) inicia la partida; antes bastaba un clic en cualquier lugar | `src/escenas/Titulo.js`, GDD 18.8 |
| 5 | Phaser 4.2.1 no trae un filtro "Bloom" suelto: se arma con la acción `Phaser.Actions.AddEffectBloom` sobre la cámara y solo existe durante el pulso (0,7 s en una falla, 0,9 s en un deadlock) | `src/entidades/Efectos.js` |
| 6 | Los filtros de Phaser (glow, bloom) se crean solo cuando se necesitan: un filtro encendido en cada cuadro costaba unos 25 fps en el equipo de prueba | `src/entidades/Efectos.js`, `src/entidades/Piezas.js` |
| 7 | Modo reducido automático: si el juego baja de 50 fps durante 4 s seguidos, se apagan partículas, bloom y glow de las piezas. `?efectos=0` lo activa desde el inicio y `?auto=0` desactiva la vigilancia (para medir) | `src/escenas/Planta.js` |
| 8 | El radar se sigue calculando tras cada disparo (cuesta menos de 1 ms), no cada 0,5 s | `src/sed/celda.js` |
| 9 | Se agregó `<link rel="icon" href="data:,">` a `index.html` para que el navegador no pida `favicon.ico` (daba un 404 en la consola) | `index.html` |
| 10 | Los resultados "del software académico" (JFLAP, Supremica, PIPE2) se calcularon con un lector propio de los .jff y .pnml (`scripts/pruebas-modelo.mjs`), porque esos programas no se pueden abrir desde el entorno automático. El equipo debe confirmarlos con una captura de cada programa | `docs/pruebas.md` |
| 11 | El arrastre y el pellizco táctiles no se pudieron verificar en el navegador sin ventana (los toques sueltos sí). Hay que probarlos en un teléfono o una tableta | `docs/pruebas.md`, literal f |
| 12 | El playtest con otro equipo (literal h) queda pendiente | `docs/pruebas.md`, literal h |
| 13 | Phaser puede entregar el mismo evento de teclado varias veces en equipos lentos (se vio al escribir H, C, T, R rápido): cada evento se atiende una sola vez | `src/escenas/HUDMaquina.js`, `src/entrada/gestorEntrada.js` |
| 14 | "Desborde" no se usa en este proyecto (todos los lugares tienen k = 1 estricta), por eso la fila de la guía se marca "n/a" | `docs/pruebas.md` |
| 15 | Se agregó "Reiniciar turno" al menú de pausa: repite el mismo turno con la misma semilla y conserva el puntaje que se tenía al empezar el turno (igual que "Reintentar" de la pantalla de resultados) | `src/escenas/MenuPausa.js`, GDD 18.14 |
| 16 | El menú de pausa reemplaza al texto "PAUSA" suelto: P y el botón de pausa abren el menú (que detiene el reloj). El Inspector sigue pausando por su cuenta | `src/escenas/Planta.js`, GDD 18.14 |
| 17 | El mejor puntaje es el puntaje total acumulado al terminar cada turno (no solo el de la partida completa); los logros se unen sin repetirse. El tutorial no guarda. Clave `robocell-tycoon-2.5d` | `src/guardado.js`, GDD 18.14 |
| 18 | La pantalla completa usa la API del navegador sobre `#game-container` (no `scale.toggleFullscreen` de Phaser): el de Phaser lanzaba "HierarchyRequestError" al pulsar G varias veces y "not granted" si el navegador negaba el permiso | `src/pantalla.js`, `test/pantalla.test.js` |
| 19 | El aviso de 3 s al empezar el turno no pausa la simulación (el reloj corre desde el segundo 0) y se desvanece solo | `src/escenas/HUDGeneral.js`, GDD 18.13 |
| 20 | La alerta del radar amarillo usa el primer marcado muerto alcanzable en un paso: "si despachas AGV2 ahora, la celda se bloquea". Si el camino no es t1a ni t2a, nombra la transición | `src/textos.js` |
| 21 | **Celular:** en vertical (360 x 640) el juego de 16:9 quedaría con botones de 16 px, así que se muestra "Gira el teléfono a horizontal para jugar". En horizontal los botones miden 44 px lógicos, que en pantalla son 29 px en 640 x 360 y 35 px en 932 x 430; llegar a 44 px reales exigiría rediseñar la barra (botones de 66 px lógicos). Pendiente de decidir por el equipo | `index.html`, `docs/pruebas.md` literal i |
| 22 | La velocidad se muestra como "Vel. x1" (antes "Velocidad x1") para que quepa con los botones ⛶ y ? en el panel del turno; los botones siguen diciendo "Velocidad de la simulación x1 (tecla 1)" al pasar el mouse | `src/escenas/HUDGeneral.js` |
| 23 | El botón de despacho del Controlador pasó de 40 a 44 px de alto (ahora llega justo al borde inferior, y = 540) para cumplir el mínimo táctil | `src/disposicion.js` |
| 24 | **Teclas del juego (pedido del equipo):** Z, X, A, C, D, E, V para el brazo, F y G para las CNC y Q y W para los AGV; 1, 2 y 4 quedan solo para la velocidad. Para liberar letras: **pantalla completa pasó a L, el modo demostración a F2 y forzar una falla (solo desarrollo) a F3**. Los botones x1, x2 y x4 siguen igual | `src/entrada/gestorEntrada.js`, GDD 13 y 18.20 |
| 25 | **A qué AGV se atribuye cada entrega:** el modelo no ata una entrega a un AGV (la más antigua la atiende el primer AGV que termina). Para decir "AGV 1 trae metal · 12 s" se rotulan primero los AGV que ya están en camino ("AGV 2 en camino") y luego los libres; si sobran entregas, "Metal en cola". Colores de la cuenta: verde más de la mitad del plazo, amarillo hasta un sexto, rojo después | `src/textos.js` (`etiquetasEntregas`, `cuentaEntrega`) |
| 26 | **Los valores de dificultad cambiaron** (la guía no los fija): metas 6, 8 y 8; fallas 10, 15 y 20 %; entregas cada 25, 20 y 18 s; plazo de 30 s (20 s en el turno 3) y, en el turno 3, una entrega extra 2 s después de cada cuarta. Calibrado con `scripts/balance.mjs` (tabla en GDD 18.20). Los puntajes no cambian | `src/config.js`, `src/sed/celda.js` |
| 27 | **El plazo y las parejas son parámetros del turno** (`plazoEntrega`, `parejas`): el reloj de la Celda los usa para programar las llegadas y los vencimientos; el motivo del puntaje ahora se llama "entrega perdida" (el valor, −20, es el mismo) | `src/sed/celda.js` |
| 28 | **La intro «Cómo jugar» y la cuenta 3, 2, 1** salen una vez por partida antes del turno 1 (la cuenta, en todos los turnos; no en el tutorial). Con `?intro=0` en la dirección no salen (pruebas automáticas) | `src/escenas/Planta.js`, `HUDGeneral.js` |
| 29 | **Estrellas:** 3 si se cumplió la meta, 2 si se hizo la mitad o más de las piezas y 1 si menos. **Racha:** solo visual; se reinicia con un intento bloqueado, una palabra inválida, una entrega perdida o un interbloqueo | `src/textos.js`, `src/sed/racha.js` |
| 30 | **El brazo girado hacia la mesa** mientras un AGV descarga es solo visual: el autómata del brazo sigue en Reposo (la ficha Robot_libre la tiene el AGV) | `src/entidades/EntidadBrazo.js` |

## Balance medido y decisión del equipo

`node scripts/balance.mjs` simula cada turno con el piloto automático (que nunca compra el Controlador) tomando una decisión cada *p*
segundos de simulación (un jugador rápido decide cada 1 s, el supuesto del GDD sección 15; uno tranquilo, cada 2 a 4 s), con 30 semillas
distintas por casilla. Datos completos en `docs/datos/balance.json`.

**Decisión del equipo (2026-11-16): la meta del turno 3 baja de 7 a 6 piezas.** Las fallas (30 %) y los pedidos (cada 12 s) no cambian.
Quedó escrito en el GDD (secciones 7, 15 y 17, decisión 14), en `src/config.js` y en las pruebas.

| Turno | Meta | p = 1 s | p = 2 s | p = 3 s | p = 4 s | p = 6 s |
|---|---|---|---|---|---|---|
| 1 (10 % fallas, pedidos cada 25 s) | 3 piezas | 30/30 | 30/30 | 30/30 | 29/30 | 0/30 |
| 2 (20 % fallas, pedidos cada 18 s) | 5 piezas | 30/30 | 29/30 | 7/30 | 0/30 | 0/30 |
| 3 antes (30 % fallas, pedidos cada 12 s) | 7 piezas | 21/30 | 0/30 | 0/30 | 0/30 | 0/30 |
| **3 ahora** (30 % fallas, pedidos cada 12 s) | **6 piezas** | 27/30 | 0/30 | 0/30 | 0/30 | 0/30 |

(victorias de 30 partidas por casilla; la fila "3 antes" es la medición con la meta de 7, guardada para comparar)

Medición adicional del turno 3 con 6 piezas (30 partidas): una decisión cada 1,25 s gana 19/30, cada 1,5 s gana 15/30 y cada 1,75 s gana 0/30.

- **Turno 1 se puede ganar sin el Controlador:** gana el 100 % con una decisión cada 1 a 3 s y termina en unos 40 a 100 s de los 180 s.
  Solo se pierde si el jugador decide más lento que cada 4 s. Para quien juega rápido es **fácil**; no se tocó.
- **Turno 2** es exigente pero justo: con decisiones cada 2 s gana casi siempre y con cada 3 s solo gana una de cada cuatro partidas.
- **Turno 3 con 6 piezas:** sigue siendo difícil pero posible. El piloto gana 27/30 con una decisión por segundo y 15 de 30 con una cada 1,5 s;
  con una decisión cada 2 s **no gana ninguna (0/30)**: el cambio de meta ayuda a quien decide rápido, pero no a quien decide cada 2 s o
  más (en esa casilla el piloto llega a 3,4 de 6 piezas). Si el equipo quiere que el turno 3 sea ganable a un clic cada 2 s habría que bajar
  también la probabilidad de falla o la meta (no se hizo: la decisión del equipo fue solo la meta a 6).
- Límite de la medición: el piloto trabaja con una acción a la vez y repara con una palabra fija; un jugador humano puede paralelizar mejor
  las dos CNC, de modo que los números del piloto son una cota pesimista para el humano.

## Fase 2 (Laboratorio 2): pendientes de decisión

Nada de esta lista está programado. Cada fila dice quién decide y qué se hizo mientras tanto.

### Pendiente del docente

| N.º | Tema | Detalle | Qué se hizo mientras tanto |
|---|---|---|---|
| F2-H2 | **Hallazgo H2: batería del AGV** | El documento de revisión del docente (`Lab2_Mineria_Procesos_Detalle_y_Revision.pdf`, sección 4.3, hallazgo H2) señala que la tabla 5.1 de la guía describe la evaluación U4 de RoboCell como «Desgaste de herramienta CNC (…) y batería de AGV», pero la ficha D.2 solo define la cadena de desgaste: no hay estados, matriz ni valores de referencia para la batería. Opciones del documento: agregar la cadena de batería a D.2 con su P y su clasificación, o quitar «y batería de AGV» de la tabla 5.1. **La decisión corresponde al docente.** | **No se implementa.** Solo existe la cadena `Herramienta_CNC` (`docs/modelo/markov.md`). Si el docente agrega la cadena, se formula y valida primero en `analisis/markov_validacion.py` (sección 5.2) y después se programa |

### Decididas por el equipo (prompt 34)

| N.º | Pregunta | Decisión | Dónde se aplica |
|---|---|---|---|
| F2-1 | ¿Cómo aparece el AGV en el log? | El caso es la PIEZA; no hay log aparte. Cada entrega descargada deja un chasis en una cola FIFO de la telemetría; al cargar una CNC la pieza toma el chasis más antiguo y su traza empieza con Recibir_chasis y Transportar_AGV (AGV_1 o AGV_2, tiempos reales). Sin chasis, empieza en Cargar_CNC (desvío válido) | `docs/log.md`, `src/telemetria/registrador.js` |
| F2-2 | Inspeccionar y Despachar | Pasos automáticos tras Descargar_CNC (Inspector, 3 s y 2 s) con una mesa de inspección animada. Solo telemetría: la pieza cuenta para la meta al descargarse | `docs/log.md`, `src/entidades/Piezas.js` |
| F2-3 | La pieza tras una Ruptura | Retrabajo: la próxima carga de esa CNC la toma primero y se fresa otra vez (Fresar repetido). Si sufre otra Ruptura: Desechar_pieza | `docs/log.md` |
| F2-4 | ¿Cuándo avanza k? | La cadena de cada CNC avanza 1 paso por fresado (1 paso = 1 ciclo de 10 s). Si el paso cae en Ruptura, falla_husillo se dispara por δ durante ese fresado. El contador k del HUD cuenta pasos de 10 s de simulación | `docs/modelo/markov.md`, GDD 19 |
| F2-5 | ¿La cadena reemplaza la probabilidad de falla por turno? | Sí. Se rebalancea con `scripts/balance.mjs` | `src/config.js` (`TURNOS_FASE2`), GDD 19 |
| F2-6 | Tecla L | Pantalla completa pasa a K; L abre la lista del log | `src/entrada/gestorEntrada.js` |
| F2-7 | Reloj del paso k | Se acepta el reloj de simulación en lugar del temporizador de Phaser; se justifica en el informe | `src/sed/estocastico.js`, `docs/informe.md` |
| F2-8 | Valores que la ficha no fija | Aceptados: aviso amarillo con P(Ruptura en 3 pasos) ≥ 0,50, +30 y −10 por el cambio preventivo y los logros L7 a L10 | `src/config.js`, GDD 19 |
| F2-9 | Colores de los estados | Los de `docs/arte.md` 13 | `src/arte/herramienta.js` |

### Decisiones que tomó el agente sin preguntar (prompt 34, trabajo nocturno): revisar

Se eligió lo más fiel a la guía y a la ficha D.2. Cada fila dice qué se hizo; si el equipo no está de acuerdo, se cambia en el lugar
indicado.

| N.º | Tema | Qué se decidió | Por qué |
|---|---|---|---|
| F2-A1 | Momento del cambio de estado | La cadena muestrea el paso al **iniciar** el fresado (orden fijo, reproducible con la semilla) y el nuevo estado se **aplica** al terminar el ciclo (`f`) o en el instante de la ruptura (`x`). Mientras fresa, el ícono muestra el estado con que empezó | El paso es el ciclo de fresado completo; así la ruptura ocurre «durante ese fresado» |
| F2-A2 | Después de una Ruptura | El estado sigue en Ruptura hasta el siguiente fresado de esa CNC, cuyo paso es Ruptura → Nueva (p = 1, fila de P). Así la fracción de fresados que terminan en Ruptura es exactamente π_Ruptura | Respeta P sin pasos extra; el panel lo muestra |
| F2-A3 | Cambio preventivo | Solo en Alerta_Vibracion y con la CNC sin fresar. Teclas **Y** (CNC 1) y **U** (CNC 2), botón en la barra junto a «Fresar» y en la pestaña «Acciones» del panel de la CNC. Programa el cambio: el siguiente paso de esa cadena es Nueva sin sortear y la pieza no se pierde. Ese paso forzado no entra en el conteo n_ij (no es una transición de P) | Ficha D.2: «la herramienta pasa a Nueva al siguiente paso y no se pierde la pieza» |
| F2-A4 | Puntaje −10 | Como el botón solo se habilita en Alerta_Vibracion, el −10 (cambio en Nueva o Desgaste_Medio) no puede ocurrir. Queda en `PUNTOS_FASE2` por si se habilita después | Decisión 8 del equipo y decisión A2 del prompt 34 se contradicen; se respetó «habilitado solo en Alerta_Vibracion» |
| F2-A5 | Estado de las herramientas entre turnos | Se conserva durante la partida (son las mismas herramientas); el turno 1 empieza con π^(0) = Nueva. El tutorial usa su propia cadena | Con herramientas nuevas en cada turno casi no habría rupturas (P(Ruptura en 5) = 0,085) |
| F2-A6 | Semilla de la cadena | Generador aparte con `SEMILLA_MARKOV` (2026) para las cadenas; el de la Fase 1 sigue decidiendo el instante de la falla (2 a 8 s) | La secuencia de estados no depende de los otros sorteos |
| F2-A7 | Dimensionamiento | Herramientas de repuesto: lugar `Repuestos` de una red de mantenimiento aparte (`src/sed/modelos/red_repuestos.json`) que se compone con la de la Fase 1 por los eventos compartidos (reset y cambio preventivo). Cada turno empieza con 2; comprar uno cuesta 20 puntos; cada cambio de herramienta consume uno; sin repuesto, la reparación sigue funcionando (Fase 1 intacta) pero cuesta −40 (herramienta de emergencia) y el cambio preventivo queda gris | Guía 5.7.4: «la compra se refleja en la red de Petri como tokens de recurso», sin tocar la red original ni sus pruebas |
| F2-A8 | Lifecycle en el CSV | Una fila por actividad con `complete` (las dos marcas en la misma fila); el XES lleva `start` y `complete` | Columnas fijas de la guía 5.7.6 |
| F2-A9 | Inspección fuera del turno | Si el turno termina justo al descargar (meta cumplida), la inspección y el despacho de esa pieza se registran igual con sus 3 s y 2 s | Son pasos automáticos que no dependen del jugador |
| F2-A10 | Modo rápido | Un turno de producción continuo con los parámetros del turno 2 sin meta, el piloto automático del modo demostración y repuestos sin límite, hasta 300 casos cerrados | Guía 5.7.6: «política automática del GDD» |
| F2-A11 | Rebalanceo (F2-5) | `TURNOS` de la Fase 1 no cambia (lo fija `test/turnos.test.js`). El juego usa `TURNOS_FASE2`: igual, con `probFalla` 0 y **meta 9 en el turno 3**. Medido con `node scripts/balance.mjs 20 --markov`: el jugador «bueno» gana el turno 3 13/20 veces (como en la Fase 1); con meta 8 ganaba 19/20 | La cadena rompe el 6,45 % de los fresados a largo plazo, menos que el 10–20 % de la Fase 1 |
| F2-A12 | Tutorial | 4 pasos nuevos (20 en total): mirar la herramienta, cambio preventivo (U), panel M y exportar (E). En el tutorial la herramienta de la CNC 2 empieza en Alerta_Vibracion y la de la CNC 1 en Nueva (su primer fresado no puede romperse) | Guía 5.8: «pasos cortos para el estado de la herramienta, el cambio preventivo, el panel M y exportar con E» |
| F2-A13 | Botones de la barra | «Fresar» de cada CNC pasa de 174 a 124 px y a su derecha queda el botón de la herramienta (46 × 46 px, tecla en la esquina). La tabla de controles del título une «Cerrar un panel (Esc)» con la fila de silencio y pantalla completa para dejar sitio a «Y y U» (sigue en 17 filas) | Sin solapes y con áreas táctiles de 44 px |
| F2-A14 | Indicador de Markov en el HUD | Los dos cuadritos de la herramienta van en la línea de la velocidad (x 94–120, y 36) y no en la del turno como dice `docs/arte.md`: allí chocan con «Turno 0 · tutorial». El texto `k = …` sube a y 21 | Mismo dato, sin encimarse |
| F2-A15 | Piezas dentro de una CNC al reintentar | Los casos abiertos se cierran como `incompleta` (docs/log.md). La pieza que sigue físicamente en una CNC recibe un caso nuevo sin chasis ni `Cargar_CNC`: su traza empieza en `Fresar` o en `Descargar_CNC` (desvío visible en la conformidad) | Si no, esa pieza se despacharía sin dejar rastro en el log |
| F2-A16 | Un log por partida | El registrador vive en la `Partida`: junta los 3 turnos, los reintentos y las repeticiones de un turno (los intentos fallidos también son proceso). El tiempo nunca retrocede: cada turno o reintento empieza después de lo último registrado. El tutorial lleva su propio log | La guía pide un log de la partida con marcas crecientes |
| F2-A17 | Contador y lista del log | Como dice docs/arte.md 13.3: el botón «Log» muestra «Log» y debajo los casos cerrados (9 px); al pasar el mouse, «Casos: abiertos / cerrados · Eventos: n». La tecla L abre la lista de los últimos 10 eventos (x 560, y 112, bajo el aviso de logro); L o Esc la cierran | Guía 5.7.5 y decisión F2-6 |
| F2-A18 | Nombre de los archivos | `robocell_semilla<S>_<fecha>.csv` / `.xes`, con la fecha **del log** (FECHA_BASE_LOG más el tiempo simulado), no la del computador; «Solo casos cerrados» agrega `_cerrados`. Ej.: `robocell_semilla2026_2026-01-01.xes` | La misma semilla da el mismo archivo y el mismo nombre |
| F2-A19 | Menú E y tutorial | E (o el botón Log) abre un menú encima del botón con «Solo casos cerrados» (casilla) y dos botones de 44 px: CSV y XES. E o Esc lo cierran. El paso «exportar» del tutorial se cumple al descargar un archivo, no al abrir el menú | Guía 5.7.6, punto 3 |
| F2-A20 | Modo rápido en el navegador | «Generar log (300 casos)» en el título (tecla G): corre el núcleo por tramos de ~12 ms en cada cuadro con barra de progreso y descarga CSV y XES de los 300 primeros casos cerrados. Da exactamente el mismo log que `node scripts/generar-logs.mjs` (log base) | Guía 5.7.6, punto 4 |
| F2-A21 | «Recursos bien dimensionados» (guía 5.7.7) | **+25** al terminar el turno si no hubo reparación de emergencia y queda 1 repuesto o menos sin usar (`PUNTOS_FASE2.dimensionado`). Con la compra a −20 y la emergencia a −40, premia comprar lo justo (la calculadora recomienda 3 por turno) | El GDD 19.9 no trae un valor para este criterio |
| F2-A22 | Logros, Resultados y sonidos | Los 6 logros de la Fase 1 quedan en `LOGROS` (su prueba exige 6); L7 a L10 van en `LOGROS_FASE2` y la interfaz muestra `LOGROS_TODOS` (título en dos columnas, Resultados en 2 × 5). Los conteos de la cadena pasan de un turno al siguiente para que L9 y «Datos de la partida» cuenten toda la partida. «Generar log» en el título da L10. Resultados mide 920 px: a la derecha, casos cerrados, ciclo medio, eventos, rupturas, preventivos, repuestos, frecuencias frente a π y «Exportar CSV / XES». Sonidos nuevos: tres pitidos al entrar en Alerta_Vibracion, golpe metálico en Ruptura y dos chasquidos al cambiar la herramienta | Guía 5.7.7 y GDD 19.10 |
| F2-A23 | Pulido (guía 5.8) | Mapa de calor con **H** (sin chocar con la palabra H C T C R: con la consola abierta H no abre el mapa): tiñe Mesa, CNC 1, CNC 2, S1 y S2 de amarillo a rojo con la espera acumulada del log (`Registrador.esperasPorLugar`); la cola del inspector va en la leyenda porque no tiene casilla en el piso. Bloom de 450 ms al entrar en Alerta_Vibracion y de 700 ms con temblor leve en Ruptura; barras de π^(n) con tween de 320 ms; barrido de 450 ms al abrir Resultados. Los fps se comparan con el panel cerrado y abierto en Edge sin ventana (sin GPU no da fps reales): **los 60 fps hay que confirmarlos con F1 en un equipo normal** | Guía 5.8 y la nota de pruebas del navegador |
| F2-A24 | Modelo normativo | `analisis/modelo_normativo.pnml` se genera con PM4Py (`python analisis/modelo_normativo.py`) en vez de dibujarlo a mano en PIPE2 o WoPeD: Workflow Net secuencial de 8 lugares y 7 transiciones con los nombres exactos del log, comprobada sólida con Woflan. Se puede abrir en WoPeD o PIPE2 | Guía 5.9 a), punto 3 |
| F2-A25 | Figuras sin Graphviz | `winget install graphviz` falló (sin instalador para el usuario; el de máquina pide UAC). `analisis/mineria.py` usa `pm4py.save_vis_*` si encuentra `dot` y, si no, dibuja DFG, Alpha, red causal, Process Tree, BPMN y Workflow Net con matplotlib (mismo contenido, otro trazado). Con Graphviz instalado basta volver a ejecutar el script | Guía 5.9 c) |
| F2-A26 | Ruta de los logs | Los logs de entrega van en `analisis/logs/entrega/base.csv` y `mejorado.csv` (y `.xes`), no en `analisis/logs/base.csv`: `analisis/logs/` queda para los logs que se descarguen del navegador. `python analisis/mineria.py` los toma por defecto; también acepta las rutas como argumentos, como en la guía | Guía 5.9 b) y e), punto 10 |
| F2-A27 | Respuestas de la ficha D.2 | «Piezas que repiten Fresar» = casos con más de un `Fresar` (20 de 300 = 6,67 %), comparado con π_Ruptura = 6,45 % y con la fracción de fresados que acaban en Ruptura (20 de 320 = 6,25 %). Los bloqueos AGV–robot no rompen el orden de la traza (0 reintentos en los 300 casos): se ven como casos **sin chasis** (91, traza desde `Cargar_CNC`) y como espera de `Transportar_AGV` sobre los 9 s nominales | Ficha D.2, pregunta guía |
| F2-A28 | Últimos eventos en el celular | La guía 5.10 d) pide un botón en pantalla para la lista del log (L), y en el celular no hay tecla. El menú del botón Log (E) suma una tercera fila «Ver últimos 10 eventos (L)» que cierra el menú y abre la lista; el menú crece hacia arriba (y 236–396) para no tapar la barra de control | `src/escenas/HUDGeneral.js`, `src/disposicion.js` (`MENU_EXPORTAR`) |
| F2-A29 | Rendimiento medido sin GPU | En Edge sin ventana (SwiftShader) los fps cambian de 13 a 30 entre medidas iguales. La prueba de 5.10 e) compara además los **ms de CPU por cuadro** (update de cada escena y dibujo): con el panel abierto quedan en unos 2 ms (el panel suma 0,1 a 0,2 ms), muy por debajo de los 16,7 ms de 60 fps. Los 60 fps reales se deben medir con F1 en un equipo normal | `scripts/markov-navegador.mjs` (sección 510), `docs/datos/fps_510.json` |
| F2-A30 | Etiqueta de la herramienta | Al adelantar mucho el reloj de golpe (pruebas), cada paso creaba su etiqueta «Herramienta: …» con un tween y se apilaban miles. Ahora cada CNC tiene una sola etiqueta viva: la nueva reemplaza a la anterior. En el juego normal no cambia nada | `src/entidades/EntidadCNC.js` |
| F2-A31 | Frecuencias con 1000 pasos | Con 1000 pasos en la corrida de Node (`validar-fase2.mjs`) solo Ruptura queda a 0,02 de π (la máxima diferencia es 0,07 en Nueva; en la partida del navegador, 1003 pasos, quedan las cuatro), aunque la chi-cuadrado de las transiciones no rechaza P (p = 0,18). No se cambió la matriz ni la semilla: se informa también la corrida de 10 000 pasos (diferencia máxima 0,011) | `docs/modelo/markov.md` §12, informe 6.b |
| F2-A32 | ZIP de la Fase 2 | `npm run empaquetar` deja `Grupo2_RoboCell_Fase2.zip` (dist/, máximo **5 MB** por Moodle) y `Grupo2_RoboCell_Fase2_completo.zip` (proyecto con `analisis/` sin `.venv`). Los ZIP de la Fase 1 ya no se generan | `scripts/empaquetar.py` |

### Modos de vista: Modo juego y Modo análisis (prompt 35, GDD 19.13): revisar

| N.º | Tema | Qué se decidió | Por qué |
|---|---|---|---|
| MV-1 | Lugar del botón del modo | Bajo el radar (66 × 44 px en x 886–952, y 52–96). Con el panel de una máquina a la derecha pasa a x 422–488 y las tarjetas de entregas se corren a la izquierda | En la barra superior no quedaba sitio (el radar completo ocupa x 770–952). Así el botón siempre se ve y nunca tapa el título ni la X del panel |
| MV-2 | Paso final del tutorial | El paso «fin» (celda trabada) ahora termina con «Presiona O para ver la teoría (red de Petri, radar y Markov)» en vez de agregar un paso 21 | El tutorial sigue con 20 pasos y la frase sale justo cuando el radar se pone rojo, que es cuando la teoría explica lo que pasó |
| MV-3 | Botones Markov y Log en el tutorial | En Modo juego esos botones no se ven, pero en los pasos «Pulsa M» y «Pulsa E» aparecen (con la flecha) | En el celular no hay teclas: sin el botón no se podría terminar el paso |
| MV-4 | Tooltips en Modo juego | Los botones de la barra muestran solo la frase simple («No puedes fresar: …», «Meter bloque (C).»); la razón formal queda en Modo análisis | La consigna pide «solo frases simples» en Modo juego |
| MV-5 | Rótulos al pasar el mouse | En Modo juego AGV 1, AGV 2, S1, S2, D1, D2, Entrada y Piezas terminadas se esconden y aparecen al pasar el mouse (o al tocar); la etiqueta de cada lugar dice solo el sitio, sin pN ni m/k | La consigna deja fijos solo CNC 1, CNC 2, Brazo y Mesa |
| MV-6 | Entre turnos y por jugador | El modo se guarda por jugador (`modoVista` en localStorage, con try/catch) y se conserva entre turnos; el tutorial empieza siempre en Modo juego (si se pulsa O dentro del tutorial y se reintenta, se respeta) | La consigna pide recordar el último modo, y que el tutorial empiece en Modo juego |
| MV-7 | Pruebas de navegador antiguas | `juego-`, `markov-` y `movil-navegador.mjs` fijan Modo análisis al empezar, porque revisan el HUD completo de la guía; `modos-navegador.mjs` prueba los dos modos | Así siguen probando lo mismo que antes |

### Teclas en el orden de la pantalla (prompt 36, GDD 19.14): revisar

| N.º | Tema | Qué se decidió | Por qué |
|---|---|---|---|
| TK-1 | Vista de la red de Petri | Pasa de R a **B** (R es «Reparar» fuera de la consola) | La consigna no dice dónde va la red. B queda en la fila de abajo, junto a V, y no es letra de la consola (H C T R), así que no hace falta protegerla con la consola abierta |
| TK-2 | Un solo botón «Meter / Sacar» | La barra junta «Meter bloque» y «Sacar pieza» en un botón (D) cuyo rótulo cambia según la CNC; los 6 botones del brazo pasan de 56 a 66 px | Una tecla = un botón. En el panel de cada máquina siguen los dos por separado (los dos con la D) |
| TK-3 | V con el brazo en una CNC sin alerta | V cambia la herramienta de la CNC que atiende el brazo aunque la otra vibre; si la suya no vibra, el botón queda gris y explica por qué | Es lo que pide la consigna («la de la CNC frente a la que está el brazo»). Los dos botones de herramienta de la barra siguen disponibles con el mouse o el dedo |
| TK-4 | R sin ninguna CNC en Falla | R queda gris («Ninguna CNC está en Falla») y no dispara nada | Igual que cualquier botón gris |
| TK-5 | Letras de la consola | Con la consola abierta, C (Volver) y R (Reparar) se ignoran fuera de la consola, como ya pasaba con la C (Meter) y la H (calor) | Dentro de la consola son letras de la palabra (guía) |
| TK-6 | Y y U | Quedan libres | Las dos herramientas van con V |

## Vida de videojuego (GDD, sección 19.15)

| N.º | Duda | Decisión | Motivo |
|---|---|---|---|
| VJ-1 | ¿Cuándo sale la portada «Presiona cualquier tecla»? | Al abrir el juego; al volver de una partida se va directo al menú. Con `?intro=0` no sale | Es una portada, no un paso que se repita en cada partida; las pruebas automáticas siguen igual |
| VJ-2 | ¿Cuándo sale la historia la primera vez? | Al pulsar Jugar o Tutorial por primera vez con ese jugador (no al escribir el nombre). Queda `historia: true` en su perfil | Lleva directo a la partida; un jugador nuevo en el mismo navegador la ve otra vez |
| VJ-3 | ¿Qué salta Esc en la tarjeta de misión? | La tarjeta y la cuenta: el reloj arranca de inmediato. El tutorial conserva su aviso corto, sin tarjeta | «Todo se puede saltar con Esc»; el tutorial no tiene hora ni meta |
| VJ-4 | Rocío en el tutorial | No habla durante el tutorial (ya tiene su caja «Ing. Rocío te guía») | Dos guías a la vez se encimarían |
| VJ-5 | Un momento clave cae dentro de los 20 s de la frase anterior | No se dice. La primera pieza cuenta igual (la segunda ya no es «la primera»). «Quedan 30 s» espera mientras queden más de 10 s | El límite de 20 s manda; avisar los 30 s con 5 s ya no sirve |
| VJ-6 | ¿Cuándo suena la música? | Solo en Modo juego, con el turno corriendo: no en pausa, en la cuenta, en los resultados ni en el título | La sección 4 del pedido es «solo en Modo juego»; el título queda con su silencio |
| VJ-7 | ¿Qué son los «bloqueos» del consejo? | Intentos bloqueados por el supervisor más deadlocks; con empate manda bloqueos, luego herramientas rotas, fallas y entregas vencidas | Son las 4 categorías del pedido; la prioridad sigue la gravedad |
| VJ-8 | La frase del jefe de los resultados | La dice ahora Rocío en su globo (felicitación o consejo); `fraseJefe` queda en `src/textos.js` para sus pruebas | La jefa de planta es Rocío; repetir dos frases sería ruido |
| VJ-9 | Botones del título | Jugar, Tutorial, Controles, Créditos, Logros y Ver historia (2 × 3) y Generar log debajo. Teclas: R créditos, H historia | El pedido nombra 4 botones; Logros y Generar log los pide la guía y «Ver historia» el punto 2 |
| VJ-10 | El final tras ganar el turno 3 | «¡Ver el final!» reemplaza «Jugar de nuevo» en esos resultados; «Jugar de nuevo» está en la pantalla final | Una sola pantalla de cierre con los créditos |

## Juego más claro (GDD, sección 19.16)

| N.º | Duda | Decisión | Motivo |
|---|---|---|---|
| CJ-1 | «Una pieza: Z → A → D → S → C → F» del mockup | Se muestra **Z → A → D → S → F**, sin la C | Tras cerrar la pinza (S) el brazo vuelve solo (`tr_volver`), así que C quedaría gris; la secuencia sin C se ejecuta en el modelo en `test/claro.test.js` |
| CJ-2 | ¿Dónde se convierten los nombres? | Al dibujar (`src/nombres.js`); los textos y el núcleo siguen con CNC y AGV | Así el log y Modo análisis no cambian y no hay dos copias de cada texto |
| CJ-3 | «La sigla solo la primera vez en cada pantalla» | Una cuenta por pantalla: título, «Cómo jugar», historia, HUD de la partida (barra, tooltips, alertas y Rocío), panel de máquina, tutorial y resultados | Cada una se lee por separado |
| CJ-4 | ¿El récord con solo partidas negativas? | Muestra el negativo (−175), igual que la tabla; sin partidas, «—» | «Récord y tabla del mismo dato» |
| CJ-5 | Atajos del menú | Se quita la línea pero T, G, H, C, L y R siguen funcionando; W y S mueven el foco | El pedido quita la línea, no las teclas |
| CJ-6 | Submenú de MÁS | Ocupa la columna de los 3 botones (que se esconden) e incluye «◀ Volver» además de Esc | En el celular no hay Esc |
| CJ-7 | Rótulo del botón «Fresar» en Modo juego | «Fresar 2» con «FRESADORA 2» encima (como «BRAZO» sobre los del brazo) | «Fresadora 2 · Fresar» no cabe en 94 px |
| CJ-8 | Entregas de metal en Modo juego | «¡Carrito 1!» (atiéndelo) y «Carrito 2 viene» | «Carrito 1 trae metal · 12 s» no cabe en la tarjeta de 118 px |
| CJ-9 | Pestañas del panel de máquina | Empiezan en x 150 (antes 72) en los dos modos | El título «Fresadora 1 (CNC)» se encimaba con «Autómata» |
| CJ-10 | Presentación del tutorial | Sale una vez por partida al empezar el tutorial; los carritos se presentan juntos, con la cámara entre los dos | El pedido nombra «carritos» como una parada |
| CJ-11 | Mockups y dibujos de máquinas que agregó el equipo (`docs/mockups/`, `public/img/brazo, carrito, fresadora, mesa.webp`) | No se versionan en este commit ni se usan en el código; `docs/mockups/` queda fuera del ZIP completo | Las tarjetas usan recortes de `fondo_inicio.webp`, como pide el punto C; con los mockups el ZIP completo pasaba de 25 MB (27,9) |

## Partida estilo juego (GDD, sección 19.17)

| N.º | Duda | Decisión | Motivo |
|---|---|---|---|
| PJ-1 | ¿Qué fresadora se voltea? | La **Fresadora 1** (escala x negativa); la 2 queda como viene | En el sprite la ventana mira al frente-derecha: así las dos miran al brazo |
| PJ-2 | Brazo que «rota o se inclina» con una sola imagen | Se parte en base y brazo; el brazo gira y se estira alrededor de un pivote sobre la base, y la pinza (borrada de la imagen) se dibuja con código | Con una imagen fija no se ve a qué fresadora atiende ni si la pinza está abierta |
| PJ-3 | Contorno brillante de selección | Anillo amarillo hecho una vez como textura (no un filtro de brillo) | Los filtros de Phaser 4 costaban varios ms por cuadro con 6 máquinas |
| PJ-4 | Íconos `◎` en Modo juego | Se quitan (los dice la burbuja); en Modo análisis siguen igual | El pedido pide burbujas en vez de círculos y textos técnicos en análisis |
| PJ-5 | Botón del modo | Fijo arriba a la derecha (x 862) | Antes se corría a la izquierda del panel de máquina; el HUD nuevo deja sitio y el panel empieza más abajo |
| PJ-6 | Barra de teclas en una fila | Brazo 6, fresadoras 2 + herramientas 2, carritos 2 y Controlador, centrados; fichas y alertas suben a y 400 | El mockup la pone centrada abajo; las fichas solo se ven en Modo análisis |
| PJ-7 | «Turno con la hora del día» | Cada turno es una jornada de 8 h desde las 06:00 (14:00 y 22:00), escalada a la duración del turno, en pasos de 10 min | El pedido no da horas; el tiempo real del turno sigue en «⏱ m:ss» |
| PJ-8 | Sprites y mockup en el repositorio | Se versionan `public/img/*.webp` (los usa el juego) y los 4 mockups de `docs/mockups/` | Revierte CJ-11: se versionan los sprites y todo `docs/mockups/`; los mockups siguen fuera del ZIP para que quede liviano |
| PJ-9 | Teclas de Modo análisis (Markov, Log, Insp., Red) | En el borde izquierdo (x 8–120, y 396–486) y las fichas a su derecha (x 124–476) | El panel de Markov (x 160–800, y 70–470) tapaba «Markov» y «Log» y en el celular no se podía cerrar con otro toque |

## Brazo animado y panel lateral (GDD, sección 19.18)

| N.º | Duda | Decisión | Motivo |
|---|---|---|---|
| BP-1 | ¿Qué queda del sprite del brazo? | Solo la base con franjas; torreta, segmentos, articulaciones y pinza se dibujan con código | Revierte PJ-2: con el brazo del sprite no se podía estirar ni abrir la pinza |
| BP-2 | La etiqueta «Fresadora 1» quedaba en el camino del brazo hacia la Fresadora 2 | Pasa a la derecha de la Fresadora 1, a media altura | El brazo nunca llega ahí; lo comprueba `brazo-navegador` en todo un ciclo |
| BP-3 | La muñeca rozaba la etiqueta «Brazo» al girar por el frente | Se levanta un poco a mitad del giro, solo cuando mira al jugador | De espaldas el mismo levante tocaba la etiqueta de la Fresadora 1 |
| BP-4 | Duración de los movimientos que no son Moviendo (volver, abrir, cerrar, meter, sacar) | 0,6 s volver, 0,3 s la pinza, 1 s meter y 0,85 s sacar, en el reloj de simulación | El modelo no les da duración (pasan al instante); son solo animación y no frenan los eventos |
| BP-5 | Alertas con el panel abierto | Se esconden mientras el panel está abierto y vuelven al cerrarlo | Ocupan la misma esquina; siguen corriendo su tiempo |
| BP-6 | Zoom de la cámara con el panel abierto | Se aleja solo si la fábrica no cabe a la izquierda del panel (a 960 × 540 cabe con el zoom 1,1); en el celular baja a ~0,6 | «Que la fábrica se siga viendo completa» |
| BP-7 | En el celular el panel de abajo tapa la barra de teclas | La barra se esconde mientras el panel está abierto; el panel trae las teclas de esa máquina | No hay sitio para los dos en 390 px de alto |
| BP-8 | Título de la placa | Modo juego: «Fresadora 1 · CNC 1»; Modo análisis al revés, «CNC 1 · Fresadora 1» | El pedido da «Brazo robot · Brazo»; en análisis manda el nombre técnico (sección 19.16) |
| BP-9 | Texto de las teclas del panel | Modo juego: el verbo («Meter bloque»), como en el mockup; Modo análisis: «c · cargar» | La etiqueta técnica ya está en la flecha del diagrama |
