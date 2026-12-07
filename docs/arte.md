# Guía de arte: RoboCell Tycoon 2.5D

Define cómo se ve el simulador. Se define una vez y se respeta.
Reglas de juego: `docs/GDD.md`. Modelo formal: `docs/modelo/`.

## 1. Lienzo y rejilla

| Parámetro | Valor |
|---|---|
| Tamaño del juego | 960 × 540 px lógicos; el canvas se dibuja a 1920 × 1080 (zoom 2 en las cámaras, GDD 18.11) |
| Escala | FIT (se ajusta a la ventana y conserva la proporción) |
| Rejilla | Isométrica 2:1, celdas de 64 × 32 px |
| Planta | 12 × 10 celdas (gx = 0..11, gy = 0..9) |
| Orden de profundidad | Por (x + y) de la celda: más grande se dibuja encima |
| Luz | Desde arriba a la izquierda, en todos los objetos |

**Conversión de celda a pantalla** (vértice superior de la celda):

- x = 448 + (gx − gy) × 32
- y = 90 + (gx + gy) × 16

La planta ocupa 704 × 352 px, centrada en x = 480, entre y = 90 y y = 442.
Las zonas de HUD quedan fuera: arriba 0 a 56 px, abajo desde 450 px.

## 2. Paleta (14 colores)

| N.º | Uso | Color |
|---|---|---|
| 1 | Estado: operación | `#2e9e5b` |
| 2 | Estado: espera | `#e0b21b` |
| 3 | Estado: fallo | `#d64545` |
| 4 | Estado: mantenimiento | `#3b7dd8` |
| 5 | Token Mesa_libre (tablero café) | `#b07a3c` |
| 6 | Token Robot (engranaje naranja) | `#f08a24` |
| 7 | Token AGV (rombo azul) | `#3fa7d6` |
| 8 | Token Celda_libre (llave dorada) | `#d4af37` |
| 9 | Suelo | `#2b323c` |
| 10 | Muros | `#4a5360` |
| 11 | Cuerpo de máquinas | `#8794a3` |
| 12 | Bandas y rutas de AGV | `#566170` |
| 13 | Panel del HUD | `#161b22` |
| 14 | Texto del HUD | `#e8edf2` |

Reglas:

- Para sombras y caras laterales se oscurece el color base (cara izquierda −20 %, cara derecha −35 %).
  Las caras superiores usan el color base. Esto da la luz desde arriba a la izquierda.
- El azul de mantenimiento (`#3b7dd8`) y el azul del AGV (`#3fa7d6`) se parecen. Se distinguen por la forma:
  el AGV es un rombo; el mantenimiento es un halo circular.
- No se añaden colores fuera de esta tabla sin actualizarla.

## 3. Planta: distribución en la rejilla

Celdas (gx, gy). Mapa de arriba hacia abajo por gy; de izquierda a derecha por gx.

```
gy\gx  0  1  2  3  4  5  6  7  8  9  10 11
 0     .  .  .  .  .  .  .  .  .  .  .  .
 1     .  .  .  .  .  .  .  .  .  .  D1 .
 2     .  .  .  C1 .  .  .  .  .  .  .  .
 3     .  .  .  .  .  .  .  .  S1 .  .  .
 4     .  .  .  .  .  B  .  M  .  .  .  .
 5     .  .  .  .  .  .  .  .  S2 .  .  .
 6     .  .  .  C2 .  .  .  .  .  .  .  .
 7     .  .  .  .  .  .  .  .  .  .  .  .
 8     .  .  .  .  .  .  .  .  .  .  D2 .
 9     .  .  .  .  .  .  .  .  .  .  .  .
```

| Símbolo | Objeto | Celda |
|---|---|---|
| C1 | CNC 1 | (3, 2) |
| C2 | CNC 2 | (3, 6) |
| B | Brazo (base) | (5, 4) |
| M | Mesa de descarga | (7, 4) |
| S1 | Estación del AGV1 | (8, 3) |
| S2 | Estación del AGV2 | (8, 5) |
| D1 | Depósito del AGV1 (estado Libre) | (10, 1) |
| D2 | Depósito del AGV2 (estado Libre) | (10, 8) |

Muros: borde de la planta, 24 px de alto, color de muros. Las bandas son líneas de 8 px de ancho en el suelo.

## 4. Máquinas

Todas se dibujan en código (formas isométricas). Misma escala y misma luz.

| Máquina | Forma | Tamaño | Detalle |
|---|---|---|---|
| CNC | Prisma con cara frontal de ventana | 1 × 1 celda, 40 px de alto | Husillo visible sobre la ventana |
| Brazo | Base cilíndrica y dos segmentos articulados | 1 × 1 celda, 56 px de alto | Pinza al final; el mandril se ve abierto o cerrado |
| Mesa | Plataforma plana | 1 × 1 celda, 12 px de alto | Tablero café `#b07a3c` |
| AGV | Plataforma baja con luz superior | 0,8 × 0,8 celda, 14 px de alto | Rombo azul `#3fa7d6` en el techo |

## 5. Estados: color e ícono

Cada estado de cada autómata tiene un **color** (los 4 colores fijos) y un **ícono** sobre la máquina.
Ícono de 16 × 16 px, centrado 8 px sobre la máquina.

### CNC (5 estados)

| Estado | Color | Ícono |
|---|---|---|
| Libre | Espera `#e0b21b` | Círculo vacío |
| Cargado | Espera `#e0b21b` | Pieza (caja) |
| Fresando | Operación `#2e9e5b` | **Chispas** (3 puntos que saltan) |
| Terminado | Espera `#e0b21b` | Marca de verificación |
| Falla | Fallo `#d64545` | **Rayo y humo** (humo gris que sube) |

Mientras la consola de reparación está abierta, la CNC lleva un halo de mantenimiento `#3b7dd8`.

### Brazo (4 estados)

| Estado | Color | Ícono |
|---|---|---|
| Reposo | Espera `#e0b21b` | Casa |
| Moviendo | Operación `#2e9e5b` | Flechas dobles |
| Mandril_Cerrado | Operación `#2e9e5b` | Pinza cerrada |
| Mandril_Abierto | Espera `#e0b21b` | Pinza abierta |

### AGV (4 estados)

| Estado | Color | Ícono |
|---|---|---|
| Libre | Espera `#e0b21b` | Círculo vacío |
| Viajando | Operación `#2e9e5b` | Flecha |
| Esperando | Espera `#e0b21b` | Reloj de arena |
| Descargando | Operación `#2e9e5b` | Caja bajando |

## 6. Tokens (fichas de la red de Petri)

Cada tipo de token tiene forma y color propios. Se dibujan 14 px de alto en el panel de fichas
y 20 px sobre la planta.

| Token | Lugar(es) | Forma | Color |
|---|---|---|---|
| Mesa | p1 Mesa_libre | Tablero (rectángulo con patas) | `#b07a3c` |
| Robot | p2 Robot_libre | Engranaje | `#f08a24` |
| AGV | p3 AGV1_listo, p4 AGV2_listo | Rombo | `#3fa7d6` |
| Celda | p10 Celda_libre | Llave | `#d4af37` |

Lugares combinados (se componen con los tokens base, sin colores nuevos):

| Lugar | Composición |
|---|---|
| p5 AGV1_con_mesa | Rombo azul con un tablero café pequeño en la esquina; etiqueta "1" |
| p6 AGV2_con_robot | Rombo azul con un engranaje naranja pequeño; etiqueta "2" |
| p7 AGV1_trabajando | Rombo azul con tablero y engranaje; etiqueta "1" |
| p8 AGV2_trabajando | Rombo azul con tablero y engranaje; etiqueta "2" |
| p9 Robot_en_CNC | Engranaje naranja con una CNC pequeña |

Los flujos entre lugares se animan con partículas del color del token. Un token que cambia de lugar
viaja en una línea corta entre los dos lugares del panel (0,3 s).

### 6.1 Ubicación de las fichas en la planta

Cada lugar flota sobre el objeto que representa y muestra su contador m/k debajo.
Las ubicaciones fueron elegidas por el equipo (opción "sobre el objeto que representan").

| Lugar | Celda (gx, gy) | Altura |
|---|---|---|
| p1 Mesa_libre | (7, 4), sobre la mesa | 28 px |
| p2 Robot_libre | (5, 5), junto a la base del brazo | 10 px |
| p3 AGV1_listo | (11, 1), junto a D1 | 10 px |
| p4 AGV2_listo | (11, 8), junto a D2 | 10 px |
| p5 AGV1_con_mesa | (8, 2), junto a S1 | 10 px |
| p7 AGV1_trabajando | (9, 2), junto a S1 | 10 px |
| p6 AGV2_con_robot | (8, 6), junto a S2 | 10 px |
| p8 AGV2_trabajando | (9, 6), junto a S2 | 10 px |
| p9 Robot_en_CNC | (4, 2) junto a CNC 1 o (4, 6) junto a CNC 2, según la CNC atendida; en reposo (4, 4) | 10 px |
| p10 Celda_libre | (6, 2) (solo con el Controlador de celda) | 10 px |

Un lugar vacío se dibuja como contorno tenue con el contador 0/k. Cuando se dispara una transición,
cada ficha consumida viaja al lugar donde se produce otra, con un tween de 0,3 s (dividido por la velocidad).

### 6.2 Red de Petri sobre la planta

- **Zonas del mapa:** cada lugar tiene su objeto o zona: la mesa (Mesa_libre), el brazo y la zona "Robot" (Robot_libre), la
  base, la zona de espera y la zona de trabajo de cada AGV. Las zonas son baldosas de la rejilla con su rótulo de 8 px.
- **Vuelo de fichas:** al disparar una transición, cada ficha de entrada viaja (tween de 0,3 s, dividido por la velocidad) a la
  estación de la transición, en el orden de Pre (p1, p2, …); cuando llegaron todas, las fichas de salida parten de la estación en
  el orden de Post. Estaciones: t1a, t1b y t1c en S1; t2a, t2b y t2c en S2; tr_ir y tr_volver en el brazo.
- **Conflictos:** cuando dos o más transiciones habilitadas comparten un lugar de entrada, ese lugar se rodea con un anillo
  naranja (robot `#f08a24`) que pulsa, y debajo se lee la lista de transiciones, por ejemplo "t1b ↔ t2a ↔ tr_ir".
- **AND-join:** si un AGV espera en su estación y la transición no está habilitada, la estación muestra
  "AGV1 espera: falta Robot_libre" (amarillo de espera).
- **Pedidos:** un círculo con el número de pedidos pendientes sobre la fila libre junto a cada base (D1 y D2). Pasa a rojo
  si algún pedido ya venció (30 s).

## 7. HUD de máquina (escena superpuesta)

- Panel `#161b22` al 90 % de opacidad, 300 × 220 px, anclado a la derecha de la máquina seleccionada.
- **Nodos circulares** de 36 px por estado, con el nombre debajo (fuente de 10 px).
- **Flechas** entre nodos con el **código del evento** (c, i, f, d, x, r, m, l, a, e, v, g, u, z).
- **Estado actual iluminado:** nodo relleno con su color de estado y borde blanco.
- **Eventos controlables habilitados:** botón con el color de operación.
- **Eventos deshabilitados por el supervisor:** botón **rojo `#d64545`**, con **glow** de Phaser 4 que pulsa.
- **Eventos que ahora no se pueden ejecutar** (falta el brazo, un recurso o la palabra de reparación): botón gris sin glow,
  con la explicación al pasar el mouse. Solo hay botón para los eventos de Γ(q).
- **Eventos no controlables:** botón gris solo informativo (por ejemplo `f` y `x` con la CNC fresando).
- Botones táctiles de 44 × 44 px como mínimo.

**Tamaño real (confirmado por el equipo):** el panel mide 460 × 392 px (ancho ampliado en docs/GDD.md, sección 18.2; la altura no pasa de y = 448 para no tapar las alertas) y se coloca junto a la máquina
(a la derecha, o a la izquierda si la máquina está en la mitad derecha de la pantalla). Con 300 × 220 px no cabían
el grafo, los botones de 44 px y los últimos 10 eventos. El grafo usa las coordenadas x, y del .jff escaladas al panel
(170 px de alto en las CNC, 228 px en las demás). Nodos de 44 px; flechas curvas con la etiqueta "código · nombre"; los eventos no
controlables van con línea punteada. Entre el mismo par de estados cada transición usa su propia curva (a ambos lados del eje) y las
flechas simples eligen la curvatura que las deja lejos de los demás nodos. El historial va en dos columnas de 5 filas alineadas
(tiempo, código, origen → destino).

Distribución del panel de una CNC, de arriba hacia abajo:

0. **Pestañas (GDD 18.20):** «Autómata» (la que abre) y «Acciones». En «Acciones» cada evento de la máquina es un botón de 46 px de alto con
   ícono, verbo, código del evento, la tecla en una esquinita y su color (verde, gris o rojo con la razón al pasar el mouse); en las CNC, el
   botón «Fresar» lleva la barra de progreso del fresado; en Falla va la consola de reparación. Debajo, el historial de eventos en letra de
   ancho fijo. Todo lo clicable se resalta con borde amarillo `#e0b21b` de 3 px y cursor de mano. Lo que sigue describe la pestaña «Autómata».
1. Título, pestañas **Autómata**, **Acciones** y **Composición** (esta solo en las CNC), aviso "Brazo en camino…" (verde, arriba a la derecha, solo
   con el brazo en Moviendo) y botón X. La pestaña Composición reemplaza el cuerpo del panel con las cifras 20 / 19 y el estado
   compuesto actual en 20 px (espera `#e0b21b`; rojo si fuera el estado prohibido).
2. Grafo del autómata. Estado actual: nodo relleno con su color, borde claro de 5 px y halo plano (sin filtros, GDD 18.17). Última
   transición: flecha y etiqueta en amarillo grueso que parpadean 3 s (GDD 18.18).
3. Botones de los eventos de Γ(q): verde, gris o rojo relleno con borde claro de 3 px (sin glow).
4. Sección **"Brazo en esta CNC"**: cuatro botones de 73 × 44 px: `m · mover`, `a · abrir`, `e · cerrar` y `m · volver`.
   Mismos colores que los demás. En gris, al pasar el mouse explican qué falta (por ejemplo "El brazo debe estar en Mandril_Abierto
   frente a esta CNC"). El panel del brazo, de los AGV y de la CNC en Falla no lleva esta sección.
5. Lista de los últimos 10 eventos (dos columnas de 5) con la palabra observada.
6. Aviso al pasar el mouse sobre un botón: texto de 10 px en la parte baja del panel.

**CNC en Falla:** la consola de reparación reemplaza a los botones y a la lista:

- Campo de 316 × 28 px con la palabra w en fuente monoespaciada de 18 px. Desde el primer símbolo sin transición, la palabra
  se ve en rojo `#d64545`.
- Línea del DFA: "DFA: qN" y los símbolos que pueden seguir; en verde con "(aceptada ✔)" al llegar a q4.
- Línea de aviso (10 px): lo que se espera, el error, el resultado o la ayuda (`^H(CT?)+R$` en espera `#e0b21b`, 5 s).
- Botones H, C, T, R en mantenimiento `#3b7dd8` y, debajo, Borrar (gris), Enviar (operación) y Ayuda −20 (espera).
- Alertas: la zona de abajo a la derecha (sección 8) muestra "CNC1: falla del husillo…" en rojo y los puntos de cada acción.

## 8. HUD general (zonas)

> Desde la sección 16 (Prompt 39) las zonas cambiaron: HUD de arriba en paneles caricatura, barra de teclas centrada abajo
> (y 490–534), fichas y alertas sobre ella (y 400–482) y el botón del modo arriba a la derecha. La tabla de abajo queda como historia.

| Zona | Posición | Contenido |
|---|---|---|
| Arriba izquierda | x 8–124, y 8–48 | Reloj (s restantes; rojo y parpadeando en los últimos 30 s), turno y velocidad. A su derecha, los botones de pantalla completa, ayuda y altavoz (x 126–258) y x1, x2 y x4 (x 258–390) |
| Arriba centro | x 394–630, y 8–48 | Puntaje (18 px; negativo en rojo) y barra de objetivo: "Piezas 2/5", barra de progreso y "quedan N s". Debajo (y 52–86) las tarjetas de pedidos de 118 px: "AGV 1 espera · 12 s". Junto al radar: botones de pausa e inspector (x 634–766) |
| Arriba derecha | x 770–952, y 8–48 | Radar del Árbol de Cobertura |
| Barra de control | y 400–446 | Brazo (6 botones de 66 × 46 px, x 8–424, en el orden de la pantalla: CNC 2 antes que CNC 1; GDD 19.14) a la izquierda y «Fresar» de cada CNC con su herramienta (x 600–952, CNC 2 primero) a la derecha, con la tecla en una esquinita, luz de estado y barra de progreso; en el hueco del medio se ve la punta de la planta. Los AGV (x 424–536) y el Controlador siguen abajo, entre las fichas y las alertas |
| Abajo izquierda | x 8–420, y 450–532 | Fichas por lugar: p1..p9 (y p10), cada una con su forma y color a 14 px, el contador m/k y el nombre del lugar |
| Abajo derecha | x 540–952, y 450–532 | Alertas. En el hueco central (x 424–536) van "Despachar AGV1", "Despachar AGV2" y "Controlador de celda" |

El radar es un círculo de 32 px con su etiqueta y, a su derecha, un mini-grafo con los últimos 5 marcados (cuadros de 22 × 14 px
con el nombre M0…M7, del color del radar en ese marcado, unidos por flechas; el último con borde blanco):

| Estado | Color | Comportamiento |
|---|---|---|
| Verde | `#2e9e5b` | Fijo |
| Amarillo | `#e0b21b` | Parpadea a 2 Hz |
| Rojo | `#d64545` | Fijo, con temblor de cámara al entrar |

## 9. Efectos (Phaser 4)

Cada efecto tiene un propósito. Ninguno es solo decoración.

| Efecto | Dónde | Propósito |
|---|---|---|
| **Glow** | Botón bloqueado por el supervisor | Llamar la atención al evento inhibido |
| Glow | Máquina seleccionada | Mostrar cuál está abierta |
| **Bloom** | Eventos críticos: falla del husillo, deadlock, pieza descargada | Subrayar el cambio importante |
| **Partículas** | Chispas en la CNC Fresando. Humo en la CNC en Falla. Flujo de tokens entre lugares | Mostrar el estado y el flujo |
| **Temblor de cámara** | Al fallar el husillo, al caer en deadlock y al insistir en un botón rojo del supervisor (0,3 s) | Marcar el evento negativo |
| **Path** | Rutas de los AGV | Mover cada AGV por una trayectoria |

### 9.1 Trayectorias de los AGV (Path)

Cada AGV sigue un `Path` de Phaser. Viaja de su depósito a su estación en 4 s (evento `v` a `g`).
Después de la descarga vuelve al depósito.

| AGV | Waypoints (celdas) |
|---|---|
| AGV1 | D1 (10, 1) → (10, 3) → S1 (8, 3) |
| AGV2 | D2 (10, 8) → (10, 5) → S2 (8, 5) |

La velocidad del recorrido se ajusta para que dure exactamente 4 s de simulación, también a x2 y x4.

**Supuestos visuales por confirmar** (el modelo y el GDD no los fijan; no cambian ningún estado ni tiempo):

- El regreso del AGV al depósito tras `z` (fin_descarga) dura 4 s en pantalla (igual que la ida). El autómata ya está en Libre.
- El brazo tarda 0,5 s en regresar a su reposo en pantalla; el modelo dice 0 s (tr_volver). La pinza tarda 0,3 s en abrir o cerrar.

## 10. Reglas de producción

- Máquinas y tokens se dibujan en código. Si se usan imágenes, deben tener **fondo magenta `#FF00FF`**
  (se elimina al cargar), la misma escala y la misma luz.
- No se copian personajes, logotipos, mapas ni música de juegos comerciales.
- Todo color usado debe estar en la tabla de la sección 2.

## 11. Cómo se revisa una captura

1. Comparar con esta guía: rejilla, posiciones, colores, tamaños y zonas de HUD.
2. Listar diferencias concretas con posición, color y tamaño. Ejemplo: "La CNC 2 está en (4, 6); debe estar en (3, 6)".
3. Comprobar que cada estado del autómata muestra su color e ícono, y que el radar coincide con el marcado.

## 12. Mejoras de lectura (docs/GDD.md, sección 18)

- **Rótulos de la planta:** los de las zonas de los lugares salen solo al pasar el mouse o tocar, en una etiqueta con fondo oscuro
  semitransparente (`#161b22` al 85 %) con el nombre, las fichas m/k y las transiciones en conflicto. Los rótulos cortos Mesa, S1, S2,
  D1 y D2 quedan siempre visibles sobre un fondo oscuro semitransparente (70 %).
- **Alertas:** se dibujan en la escena de más arriba (x 540–952, y 450–532); ningún panel las tapa.
- **Vista "Red de Petri"** (tecla B o botón "Red", azul de mantenimiento cuando está activa): la planta se oscurece un 55 %.
  Lugares: círculo de 30 px con borde blanco (con fichas) o gris (vacío) y su identificador (p1…p10) encima. Transiciones: barra de
  34 × 9 px con borde claro y su nombre a la derecha. Arcos con flecha de 1,5 px. Colores de las barras (y de sus arcos): negra
  (no habilitada), verde `#2e9e5b` (habilitada), naranja `#f08a24` (conflicto) y roja `#d64545` (bloqueada en deadlock).
  Posiciones: t1a, t1b y t1c apiladas junto a S1; t2a, t2b y t2c, junto a S2; tr_ir y tr_volver, encima del brazo.
- **Tutorial Turno 0:** caja de mensaje arriba a la izquierda (410 × 70 px) con "ING. ROCÍO TE GUÍA · TURNO 0 · PASO n DE N", una flecha amarilla que rebota
  (tween) sobre el objetivo y, en el último paso, los botones "Reintentar el final" y "Empezar el turno 1".

## 13. Fase 2: estados de la herramienta y panel de Markov

Escrita con `director-arte-isometrico` (guía del Laboratorio 2, sección 5.4). Regla de siempre: un color y un ícono por estado,
todo dibujado en código y legible a 960 × 540. Cadena y valores: `docs/modelo/markov.md`; mecánicas y zonas: GDD, sección 19.

### 13.1 Paleta: dos colores nuevos

La escala de la herramienta va de menor a mayor riesgo. Se reusan verde y amarillo de la sección 2 y se agregan dos colores
(la tabla de la sección 2 queda con 16):

| N.º | Uso | Color |
|---|---|---|
| 15 | Herramienta en Alerta_Vibracion | `#d9621a` (naranja quemado) |
| 16 | Herramienta en Ruptura | `#c03ba0` (magenta) |

- **Por qué no el rojo de fallo para Ruptura:** con `#d64545` junto al naranja la diferencia de color era muy baja (ΔE 7,6 en visión
  normal y 5,5 con deuteranopía; el validador de paletas pide al menos 15 y 8). Con el magenta: ΔE 19,1 entre naranja y amarillo y
  todas las parejas vecinas pasan la prueba de daltonismo y el contraste 3:1 contra el panel `#161b22`. Además separa el estado de la
  **herramienta** (cadena) del estado **Falla de la CNC** (autómata, rojo): la Ruptura dispara la Falla, pero son dos cosas.
- El naranja `#d9621a` es más oscuro y más rojo que el naranja del robot `#f08a24`; además nunca va solo: siempre con su ícono.
- Aviso del validador que se acepta: el amarillo `#e0b21b` (de la Fase 1) queda fuera de la banda de luminosidad. Como cada estado
  lleva siempre ícono y nombre, el color no es la única pista.

### 13.2 Estados de la herramienta: color e ícono

Ícono de 16 × 16 px dentro de un círculo de 20 px con borde blanco de 1,5 px, a la derecha de la CNC (12 px a la derecha y 8 px
más arriba que el ícono de estado del autómata, para no taparlo). Siempre visible durante la partida.

| Estado | Color | Ícono (dibujado con Graphics) | Efecto |
|---|---|---|---|
| Nueva | `#2e9e5b` | Fresa entera: barra vertical de 3 × 11 px con punta en triángulo y 2 rayas diagonales de filo | Ninguno |
| Desgaste_Medio | `#e0b21b` | Misma fresa con la punta recortada (sin triángulo) y una sola raya de filo | Ninguno |
| Alerta_Vibracion | `#d9621a` | Fresa entera con 2 ondas a cada lado (arcos de 4 px) | Ondas que oscilan ±1,5 px a 6 Hz y glow naranja breve al entrar (0,6 s) |
| Ruptura | `#c03ba0` | Fresa partida en dos con un zigzag entre las mitades, desplazadas 2 px | Partículas de chispas (como las del fresado, en magenta) durante 1 s y temblor leve de cámara |

**Al cambiar de estado:** tween de color de 300 ms y etiqueta flotante de 1,2 s sobre la CNC ("Herramienta: Alerta_Vibración"),
texto 11 px blanco sobre fondo `#161b22` al 85 %.

### 13.3 HUD de la Fase 2

| Elemento | Posición | Aspecto |
|---|---|---|
| **k = n** | Panel del turno, línea del reloj, alineado a la derecha (x 76–116, y 23) | 11 px negrita, amarillo `#e0b21b`. Desde 5.6 |
| **Indicador de Markov** (5.7.7) | Panel del turno, línea del turno, a la derecha: 2 cuadros de 12 × 12 px (CNC 1 y CNC 2) en x 94 y 109 | Color del estado de su herramienta con el ícono reducido; parpadea a 2 Hz en amarillo si P(Ruptura en 3 pasos) ≥ umbral del GDD. Al pasar el mouse: "CNC 1 · herramienta: Desgaste_Medio · riesgo en 3 pasos 0,20" |
| **Botón x8** | Barra de arriba, x 390–434 (los demás botones de velocidad no se mueven) | Igual a x1, x2 y x4 |
| **Puntaje** | x 438–630 (antes 394–630) | Puntaje a la izquierda (columna de 52 px) y "Piezas 2/8" con su barra a la derecha. "quedan N s" (o la racha) pasa a la línea de la barra |
| **Botón «Markov» (M)** | x 364–420, y 450–494 | 56 × 44 px, fondo banda `#566170`; azul mantenimiento `#3b7dd8` con el panel abierto. Ícono: 4 cuadritos de mapa de calor de 6 px. Tecla M en la esquinita |
| **Botón «Log» (E)** | x 364–420, y 496–540 | 56 × 44 px. Texto "Log" y debajo el número de casos cerrados (9 px). Al pasar el mouse: "Casos: abiertos / cerrados · Eventos: n" |
| **Fichas por lugar** | x 8–360, y 450–532 (antes hasta 420) | 10 lugares de 34 px (antes 41). Las alertas no cambian (x 540–952): sus avisos más largos no caben en menos ancho |

En la base (sección 5.6) los botones «Markov» y «Log» llevan solo su texto; el ícono de mapa de calor y el contador de casos llegan
con las secciones 5.7.5 y 5.7.7.

**Botón «Exportar Event Log»** (el botón Log y, en 5.7.6, el menú CSV / XES / Solo casos cerrados):

| Estado | Aspecto |
|---|---|
| Reposo | Fondo banda `#566170`, texto `#e8edf2` |
| Al pasar el mouse | Borde amarillo de 2 px (como todos los botones, `resaltable`) |
| Al descargar | Fondo verde `#2e9e5b` 0,6 s con el texto "✓" y vuelve al reposo |

### 13.4 Panel de Markov (escena superpuesta)

- **Tamaño y lugar:** 640 × 400 px, x 160–800, y 70–470. Fondo `#161b22` opaco, borde de 2 px azul mantenimiento `#3b7dd8`.
  No oscurece la planta (no pausa: la simulación se ve correr alrededor).
- **Cabecera (30 px):** título "Cadena de Markov · Herramienta CNC" (16 px negrita), selector "CNC 1 | CNC 2" (botones de 44 px de
  alto) y la X para cerrar.
- **Pestañas (28 px):** Matriz · Transitorio · Chapman-Kolmogorov · Largo plazo · Datos de la partida. Activa en azul mantenimiento,
  las demás en banda `#566170`. Contenido debajo: 620 × 320 px.

| Pestaña | Dibujo |
|---|---|
| **Matriz** | Mapa de calor 4 × 4 de celdas de 64 × 40 px. Escala de una sola tinta, de `#1f2733` (0) a `#7fb2ff` (1), con el valor a **dos decimales** en cada celda (12 px; texto claro sobre celdas oscuras y `#161b22` sobre celdas claras, cuando p ≥ 0,5). Nombres de estado a la izquierda y arriba con su cuadrito de color. La fila del estado actual lleva un borde de 2 px del color de ese estado |
| **Transitorio** | Barras verticales de π^(n), una por estado, del color del estado, con el valor (4 decimales) encima; escala fija 0 a 1 con líneas en 0,25, 0,5, 0,75 y 1. Deslizador de n = 0..10 (pista de 300 px, botón redondo de 20 px, área táctil de 44 px). Debajo, la cuenta escrita: "π^(3) = π^(0) · P^3". A la derecha, en grande (28 px negrita): riesgo de Ruptura en 1, 3 y 5 pasos, en amarillo si supera el umbral |
| **Chapman-Kolmogorov** | Selectores de m y n; dos matrices 4 × 4 lado a lado (P^(m+n) y P^m · P^n, celdas de 52 × 30 px, 4 decimales) y entre ellas un "=" verde cuando coinciden |
| **Largo plazo** | Tabla de clasificación (estado, clase, tipo, periodo) y barras agrupadas: π teórico (relleno) contra frecuencia observada (mismo color, 45 % de opacidad y rayado), con los valores encima; columna con el tiempo medio de retorno 1/π. Abajo, t = 14,5 y P(Ruptura en 10 y 20) de la versión absorbente |
| **Datos de la partida** | Matriz P̂ con el número de transiciones de cada fila, la diferencia con P (verde si < 0,05) y la caja de la prueba χ²: estadístico, grados de libertad, valor p y la conclusión en una frase |

Reglas de las barras: barras de 2 px de separación, extremos redondeados de 4 px apoyados en la base, ejes y rejilla tenues
(`#566170` al 50 %), y el número siempre en el color de texto, no en el de la barra.

### 13.5 Registro de recursos de la Fase 2

| Recurso | Archivo o función | Tamaño (px) | Estados o variantes |
|---|---|---|---|
| Entidad estocástica: herramienta de la CNC 1 y de la CNC 2 | Pendiente (5.4, punto 3): `src/arte/herramienta.js` | 20 × 20 | Nueva, Desgaste_Medio, Alerta_Vibracion, Ruptura |
| Mapa de calor de P | Pendiente: `src/arte/panelMarkov.js` | 256 × 160 (4 × 4 celdas) | Fila actual resaltada |
| Barras de π^(n) y de π contra frecuencias | Pendiente: `src/arte/panelMarkov.js` | 620 × 320 | n = 0..10; teórico y observado |
| Indicador de Markov y contador del log | Pendiente (5.7.7) | 12 × 12 por CNC; botón 56 × 44 | 4 estados más parpadeo amarillo |
| Botón de exportación | `src/escenas/HUDGeneral.js` (desde 5.6) | 56 × 44 | Reposo, mouse encima, al descargar |

La hoja `hoja-arte-fase2.html` con todo lo anterior dibujado (guía 5.4, punto 2) y sus capturas quedan pendientes para cuando se
programen las entidades (5.7.2 y 5.7.3); en esta etapa solo se fijó el diseño.

## 14. Vida de videojuego: imágenes, Ing. Rocío y pantallas (GDD, sección 19.15)

**Imágenes de título y personaje generadas con IA** por el equipo, en estilo caricatura retro (contorno oscuro grueso, colores
planos, fondo azul noche `#10141e`). Son las únicas imágenes del juego y **no** siguen la paleta de 14 colores: son ilustraciones de
las pantallas fuera de la partida. La partida sigue dibujada en código con la paleta de la sección 2.

| Recurso | Archivo | Tamaño | Dónde se usa |
|---|---|---|---|
| Fábrica isométrica | `public/img/fondo_inicio.webp` (158 KB) | 1920 × 1081 (se muestra a 960 × 540) | Portada y menú del título, historia y pantalla final |
| Ing. Rocío feliz | `public/img/rocio_feliz.webp` (52 KB) | 768 × 702 | Historia, misiones, Rocío en la partida, resultados, créditos y final |
| Ing. Rocío preocupada | `public/img/rocio_preocupada.webp` (51 KB) | 768 × 702 | Ídem, cuando la frase es de alerta |

- **Retrato de Rocío** (`retrato` en `src/escenas/personaje.js`): la imagen con su proporción (ancho = 1,094 × alto) sobre un
  rectángulo redondeado de 8 px del mismo azul noche, con un borde dorado `#d4af37`. Las dos caras están una encima de otra y
  cambian con un fundido de 180 ms. Tamaños: 330 px (historia), 230 px (final), 170 px (créditos), 116 px (misión), 72 px (partida) y
  64 px (resultados). Sin imagen: casco amarillo, cara clara, ojos y una boca que sonríe o se preocupa, y el overol azul.
- **Logo** (`textoCaricatura`): «ROBOCELL» a 66 px y «TYCOON» a 40 px, Arial Black; contorno `#1a1006` de tamaño/5, relleno en
  degradado vertical (`#ffe14d` a `#ff8a1f`; TYCOON `#ffc04d` a `#ff6a00`), sombra negra corrida y detrás una copia borrosa naranja
  (`#ff9800`) cuya opacidad late de 0,45 a 0,9 (brillo). Entra cayendo con rebote y flota ±6 px. En el menú queda a la mitad.
- **Portada**: zoom lento de la imagen (1 → 1,06 en 16 s), 24 chispas (amarillo y naranja, mezcla aditiva) en la punta de los
  husillos y 12 luces que parpadean (naranja de las balizas, rojo de los botones y amarillo de los faros). «Presiona cualquier
  tecla» en blanco y amarillo, sobre una franja negra al 55 %, parpadeando cada 650 ms.
- **Menú del título**: desde la sección 15 (GDD 19.16), la imagen completa con un degradado solo en los bordes, sin paneles.
- **Cuadro de diálogo** (historia): 530 × 168 px, `#161b22` al 95 %, borde dorado de 3 px y una pestaña dorada con «Ing. Rocío»; texto
  de 21 px en negrita y un ▼ que late cuando la frase está completa.
- **Globo** (partida y resultados): caja redondeada `#161b22` con borde amarillo (o verde al ganar) y una punta hacia Rocío.
- **Confeti**: rectángulos de 5–9 × 8–14 px con los colores de la paleta, que caen girando (siempre con la misma semilla).
- **Estrellas de los resultados**: entran una por una (cada 380 ms) con rebote y un tono más agudo cada una.

## 15. Juego más claro: menú, «Cómo jugar» y presentación (GDD, sección 19.16)

Mismo estilo que `fondo_inicio.webp`: **caricatura retro** con contorno grueso `#1a1206`, sombra sólida abajo (7 px) y amarillo
`#ffc12e` con naranja. Componentes en `src/escenas/botonJuego.js`:

| Pieza | Aspecto |
|---|---|
| Botón caricatura (`botonCaricatura`) | Rectángulo redondeado con contorno de 4 px, mitad de abajo en el tono oscuro (efecto 3D), sombra de 7 px, brillo blanco arriba al 22 %; texto blanco Arial Black con contorno. Con foco: escala 1,08 y un halo de 4 aros (amarillo y el tono claro) que aparece |
| Tonos | verde `#52d97c`/`#22a04e` (JUGAR, ¡A JUGAR!), azul `#5aa6f5`/`#2c66cc` (TUTORIAL, Siguiente), naranja `#ffaa45`/`#e2711c` (MÁS), gris, morado, dorado y rojo |
| Placa de título (`placaTitulo`) | Naranja `#f0a020` con la cara amarilla, borde `#1a1206` de 4 px, sombra y texto oscuro en negrita: «CÓMO JUGAR», «¿QUÉ HAY EN TU FÁBRICA?», el nombre de cada parada de la presentación |
| Rocío en marco circular (`rocioCircular`) | Recorte circular de su imagen (textura de lienzo, porque en Phaser 4 las máscaras son filtros) con aro dorado de 4 px, contorno oscuro de 3 px y sombra. Menú 60 px de radio, «Cómo jugar» 48–52, presentación 44 |
| Globo (`globoCaricatura`) | Blanco con contorno oscuro de 3 px, punta hacia Rocío y texto oscuro en negrita |
| Insignia de récord y chip del jugador | Píldora oscura al 85 % con borde dorado; 🏆 y 👤 |
| Tarjetas de «Cómo jugar» | Fondo `#1d2533`, contorno oscuro de 3 px y sombra; recorte de la imagen arriba con una línea oscura; nombre en amarillo 19 px y la sigla en gris 11 px |
| Teclas del teclado | 70 × 54 px, cara del tono claro con el canto oscuro abajo; letra 19 px y rótulo 10–11 px (se achica hasta caber) |
| Etiqueta de máquina (Modo juego) | Amarillo `#ffc12e` con texto `#1a1206` en negrita 11 px, sobre la máquina |
| Presentación | Franjas negras al 75 % arriba (46 px) y abajo (112 px) como en el cine, aro dorado elíptico que late alrededor de la máquina |

Los recortes de las tarjetas salen de la misma imagen (`RECORTES_FABRICA`, en píxeles de 1920 × 1081): fresadora (250, 350,
420 × 284), brazo (780, 320, 440 × 297), carrito (380, 690, 310 × 209) y mesa (712, 730, 488 × 330). Sin imagen, cada tarjeta muestra
un ícono grande.

## 16. Partida estilo juego: sprites, piso, burbujas y teclas (GDD, sección 19.17)

Guía visual: `docs/mockups/mockup_partida.png`. Mismo estilo caricatura retro del menú (sección 15): contorno `#1a1206`, sombra
abajo, amarillo `#ffc12e`. **Solo cambia la piel:** los estados los siguen diciendo los autómatas y se dibujan **encima** con código.

### 16.1 Sprites de las máquinas (generados con IA)

Cuatro imágenes nuevas en `public/img/`, **generadas con IA** con fondo transparente, en webp (30–42 KB cada una). Se cargan con
rutas relativas (`src/arte/sprites.js`, `SPRITES`); si una no carga, esa máquina usa el dibujo en código de antes.

| Sprite | Archivo | Escala | Apoyo (px del archivo) | Qué se dibuja encima con código |
|---|---|---|---|---|
| Fresadora | `fresadora.webp` | 0,21 | (262, 436) | Torre de luz (verde Libre/Fresando, amarillo Cargado/Terminado, rojo parpadeando en Falla), brillo de la ventana al fresar, chispas, humo y tinte rojo en Falla, halo amarillo pulsante con la herramienta en Alerta_Vibracion |
| Brazo | `brazo.webp` | 0,23 | (215, 392) | Se parte en base y brazo; el brazo gira alrededor del pivote (215, 328) hacia la fresadora que atiende o la mesa (tween de la pose) y la pinza de dos dedos se dibuja abierta o cerrada según el estado |
| Carrito | `carrito.webp` | 0,15 | (282, 352) | Se voltea según hacia dónde viaja; la caja de metal es una textura aparte que se oculta (y vuela a la mesa) al descargar |
| Mesa | `mesa.webp` | 0,15 | (254, 360) | Nada: es fija |

- La ventana de la fresadora mira al frente-derecha: la **Fresadora 1 se voltea** (escala x negativa alrededor del apoyo) y las dos
  miran al brazo.
- Profundidad isométrica: cada sprite va en `10 + x + y` de su celda (como las cajas de antes); sombra elíptica oscura debajo.
- **Resalte**: contorno amarillo `#ffc12e` (un anillo de 3 px hecho una vez como textura, no un filtro, que es caro) al pasar el
  mouse, al seleccionar y en el destello de un evento.
- Etiqueta oscura bajo cada máquina (Modo juego): píldora `#242a33` con contorno, sombra y texto blanco 11 px: Fresadora 1, Fresadora 2,
  Brazo, Mesa, Carrito 1, Carrito 2. En Modo análisis siguen los nombres técnicos.

### 16.2 Piso de fábrica

| Elemento | Aspecto |
|---|---|
| Baldosas | Tablero de dos grises con bisel (borde claro arriba, oscuro abajo) |
| Franjas de seguridad | Amarillo y negro, en anillo (radio 0,85 celdas) alrededor del brazo y en marco alrededor de cada fresadora |
| Ruta de los carritos | Banda oscura con raya amarilla punteada (8 px cada 14) y flechas `›` que avanzan con el tiempo de la simulación (18 px/s) |
| Borde de la planta | Línea oscura de 4 px y amarilla de 2 px |
| Luz | Dos elipses cálidas muy suaves en el centro de la planta |
| Cámara | `VISTA_INICIAL` = zoom 1,1 y 28 px hacia abajo: menos piso vacío, sin cortar las máquinas |

### 16.3 Burbujas (Modo juego)

En vez de los círculos `◎`: burbuja blanca con contorno de 3 px, sombra y colita hacia la máquina, con un ícono y texto corto
(`src/burbujas.js` decide qué dice; `src/entidades/Burbujas.js` la dibuja). Fondo según el tono: normal blanco, listo `#fff4cc`,
alerta `#f3e6ff`, fallo `#ffe0dc`.

| Máquina | Textos |
|---|---|
| Fresadora | «✋ Falta bloque», «📦 Bloque dentro», «▶️ Fresar: G», «⚙️ Fresando» con barra de progreso, «✅ Pieza lista», «⚠️ ¡Dañada! R», «🔧 Vibra: V», «🔧 ¡Rota! V» |
| Brazo | «➡️ En camino», «✋ Pinza abierta», «✊ Pinza cerrada» (en reposo no hay burbuja) |
| Carrito | «🚚 En camino», «📦 Descargando», «⏳ Espera robot», «⏳ Espera mesa», «📦 ¡Metal! W» |

La burbuja de la máquina bajo el mouse se esconde (ahí sale la etiqueta amarilla). En Modo análisis no hay burbujas: quedan los íconos
técnicos de siempre.

### 16.4 Barra de teclas (abajo, centrada)

Una fila en y 490 (44 px de alto), centrada en los 960 px (`barraTeclas` en `src/disposicion.js`; sin cadenas de Markov se quitan las
teclas de herramienta y se vuelve a centrar). Cada botón es una **tecla caricatura** (`src/escenas/teclaJuego.js`): contorno de 2 px,
sombra de 3 px abajo, cara con bisel y brillo; **se hunde 3 px al pulsar** y la letra va en una esquinita oscura.

| Grupo | Color | Teclas |
|---|---|---|
| Brazo | naranja `#ffaa45` | Z X A D S C |
| Fresadoras | verde `#52d97c` | F G (con luz de estado y barra de progreso) |
| Herramienta | morado | V (con el ícono de la herramienta) |
| Carritos | azul `#5aa6f5` | Q W |
| Sistema | gris | Controlador de celda (−150) |

Gris apagado cuando no se puede usar, **rojo** cuando el supervisor la bloquea, dorado para «Reparar».

### 16.5 HUD de arriba

Paneles redondeados con contorno grueso y sombra (`panelCaricatura`). De izquierda a derecha: **«TURNO 1 · 06:10»** (la hora del día
avanza 8 h por turno) y **«⏱ 2:53»**; teclas ⏸/▶, 🔊/🔇, ?, ⛶, x1 x2 x4 x8 (la velocidad activa en verde, la pausa en dorado);
**★ puntaje** dorado con «Piezas 2/6» y su barra naranja con brillo y una división por pieza; el **radar como una luz** con halo y
brillo (en Modo análisis, a su lado los últimos 3 marcados); y el botón **«Modo análisis (O)»** azul (verde «Modo juego (O)» en
análisis), siempre en x 862.

### 16.6 Rocío en la partida

Sus frases salen abajo a la izquierda (x 10, y 404) en su **marco circular dorado** (radio 30, cara feliz o preocupada) con el globo
blanco a la derecha, sobre la barra de teclas sin taparla. Las alertas van abajo a la derecha (x 570–952), también sobre la barra.


## 17. Brazo animado y panel lateral del autómata (GDD, sección 19.18)

Guía visual del panel: `docs/mockups/mockup_panel_lateral.png`. Mismo estilo caricatura: contorno `#1a1206`, dorado `#ffc12e`.

### 17.1 Brazo articulado dibujado con código

- De `public/img/brazo.webp` se usa **solo la base** (las franjas negras y amarillas): `sprite_brazo_base` se recorta por encima de
  la base y lleva su contorno (`contorno_brazo_base`). El brazo viejo del sprite ya no se carga.
- El brazo se dibuja en `EntidadBrazo` con `Graphics`, en el estilo del sprite: **torreta** naranja con muesca de giro,
  **hombro**, **codo** y **muñeca** como articulaciones grises circulares con contorno negro, **segmentos** naranja `#ff8a1f` con
  sombra `#c65f08` abajo, brillo `#ffb562` y contorno negro grueso (+6 px), antebrazo **telescópico** gris cuando tiene que llegar
  lejos y **pinza de 2 dedos** en C que se abren y se cierran.
- La pose sale de `src/arte/brazoPose.js` (sin Phaser): giro de la base ψ, alcance R, altura Z y cabeceo; cinemática inversa de 2
  eslabones con el codo arriba; proyección isométrica de la rejilla.
- **Eventos reales del autómata** (`alCambiarEstado`): `mover` desde Reposo gira la base y estira el brazo hasta la puerta de la
  fresadora destino durante lo que dura Moviendo **en el reloj de simulación** (respeta pausa y x1–x8); `abrir_mandril` y
  `cerrar_mandril` abren o cierran los dedos (0,3 s); `cargar`: un bloque gris vuela a la pinza y entra por la ventana de la
  fresadora; `descargar`: la pinza entra, toma la pieza dorada de la ventana y sale con ella; `mover` de vuelta (`tr_volver`) lo
  recoge a Reposo y suelta la pieza hacia «Piezas terminadas». Con un carrito en la mesa, el brazo mira a la mesa.
- **Profundidad:** fresadoras detrás, base, brazo y mesa delante. Al girar por el frente la muñeca se levanta un poco (solo de frente
  al jugador) para no rozar la etiqueta «Brazo».
- **Etiquetas:** la de la Fresadora 1 pasó a su derecha, a media altura (`Rotulos.js`, `CORRER`), donde el brazo nunca llega;
  `scripts/brazo-navegador.mjs` muestrea un ciclo completo cada 0,05 s y comprueba que ningún segmento toque ninguna etiqueta.
- **En Modo juego** ya no quedan los círculos ◎ de la red de Petri ni el ícono amarillo junto al brazo (`FichasPlanta.oculta`); en
  Modo análisis y en la vista de la red siguen.

### 17.2 Panel lateral del autómata

- **Dónde:** a la derecha, x 606–952 (346 px = 36 % del ancho), y 60–486: bajo el HUD de arriba y sobre la barra de teclas. La placa
  y la X sobresalen 8 px (desde y 52). Entra deslizándose desde la derecha en 260 ms y sale en 180 ms.
- **Cámara:** al abrirlo la planta se corre (y se aleja si hace falta) para que la fábrica completa (máquinas, nombres, recorridos de
  los carritos y burbujas) quepa en x 8–598; al cerrarlo (Esc, X o clic en el piso) vuelve a donde estaba.
- **Marco:** borde dorado grueso con contorno oscuro y fondo azul noche opaco. **Placa amarilla** con el nombre sencillo y el técnico
  en pequeño («Brazo robot · Brazo»; en Modo análisis «CNC 1 · Fresadora 1»). **X roja** de 44 px de zona táctil.
- **Pestañas** Autómata / Acciones / Composición (dorada la activa; los carritos no tienen Composición).
- **Diagrama ordenado** (`src/diagrama.js`, sin Phaser): capas de izquierda a derecha con las columnas del `.jff` y filas en el
  mismo orden; nodos redondeados con el nombre dentro (Mandril_Cerrado en dos líneas); flechas curvas (las de ida y vuelta se separan,
  las que pasarían junto a un nodo se curvan hacia el lado libre, los bucles van hacia el lado con más sitio); las de la misma pareja
  de estados se juntan en una etiqueta de varias líneas («d · descargar / e · cerrar_mandril»); cada etiqueta sobre un fondito oscuro,
  colocada primero sobre su propia flecha y, si no cabe, en el sitio libre más cercano. El tamaño de cada texto se mide en el navegador.
  **Inicial** con flecha de entrada dorada y borde dorado; **marcados** con doble borde; **estado actual** en verde con glow;
  **no controlables** con línea punteada. La última transición parpadea en amarillo 3 s.
- **Leyenda:** «— controlable · - - - pasa solo · ➜ inicial · ◎ marcado · ● actual».
- **Teclas de eventos** debajo (las de `teclaJuego.js`): verde se puede, gris no, rojo bloqueado por el supervisor; la razón al pasar
  el mouse (o mantener presionado en el celular). En Modo juego dicen el verbo («Meter bloque») y en Modo análisis el evento
  («c · cargar»); la letra de la barra va en la esquina.
- **Historial compacto:** «Últimos eventos · palabra: m l a» y las últimas filas «34,3 s a Mandril_Cerrado → Mandril_Abierto».
- **Con el panel abierto** las alertas (misma esquina) se esconden y las tarjetas de entrega se corren a la izquierda; abrir la lista
  del log lo cierra.
- **Celular:** el panel va **abajo**, a todo el ancho (x 8–952, y 300–536), entra desde abajo y tapa la barra de teclas (que se
  esconde mientras tanto: el panel trae sus teclas). Diagrama a la izquierda (560 × 172); teclas, leyenda e historial a la derecha.
  La cámara deja la fábrica arriba (y 56–290). Se elige con `esCelular()` (pantalla táctil de dedo y lado corto ≤ 600 px; en pruebas,
  `?panel=abajo` o `?panel=lado`).
