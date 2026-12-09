# PROMPTS.md

Prompts usados con el agente (Claude Code) durante el proyecto, en orden. Para cada uno se indica si **funcionó** o si **hubo que corregirlo**.
Se extrajeron del historial de la conversación. Los textos son los que escribió el equipo (algunos se pegaron desde la guía del laboratorio).

Resumen: prompts 1 a 8 de la guía = preparar carpeta, tres habilidades, modelo formal, GDD y arte, base común y núcleo formal; prompts 9 a 15 = planta, HUD, consola, supervisor, red de Petri, inspector y radar, HUD de partida; después, mejoras de jugabilidad y cierre del proyecto (pulido, pruebas y entrega, prompts 16 y 17 de la guía).

| N.º | Resultado | Qué pasó |
|---|---|---|
| 1 | Funcionó | Saludo inicial: el agente listó la carpeta y los archivos. |
| 2 | Funcionó | Repetido tras iniciar sesión. |
| 3 | Funcionó | Contexto del proyecto: proyecto 2 de la guía, que sigue los prompts 1 a 8. |
| 4 | Funcionó | Primera habilidad (disenador-simuladores-sed) con el contenido exacto de la guía. |
| 5 | Funcionó | Respuesta a una pregunta del agente: `docs/modelo/` se crea más adelante. |
| 6 | Funcionó | Habilidad director-arte-isometrico. |
| 7 | Funcionó | Lectura de las tres habilidades y creación de las carpetas `docs/`, `docs/modelo/` y `referencias/`. |
| 8 | Funcionó | Modelo formal en Markdown (`automatas.md` y `petri.md`) verificado con un script contra `modelos/`. |
| 9 | Funcionó | Se confirmaron los invariantes T. GDD v1.0 y guía de arte. |
| 10 | Se corrigió | El GDD cambió una decisión: el bloqueo por Celda_libre NO cuenta como "intento bloqueado" (aviso sin puntos). |
| 11 | Funcionó | Núcleo formal en `src/sed/` con 58 pruebas. Más tarde se encontró un error de transcripción en `petri.md` (M7) y se corrigió. |
| 12 | Funcionó | Planta isométrica y entidades; demostración a x4 durante 2 minutos sin errores. |
| 13 | Se corrigió | HUD de máquina. Hizo falta ampliar el panel y corregir el glow (una línea verde atravesaba la pantalla: el filtro no tenía margen). |
| 14 | Funcionó | Mejoras del HUD pedidas tras la prueba del equipo: sección "Brazo en esta CNC", explicaciones en gris y "Brazo en camino…". |
| 15 | Se corrigió | Incluye el prompt 11 (consola de reparación). Más tarde se detectó que teclear rápido repetía símbolos y se corrigió en el cierre. |
| 16 | Funcionó | Supervisor por CNC, penalización de −15, temblor de cámara y pestaña "Composición". |
| 17 | Funcionó | Red de Petri conectada con la planta: fichas por la estación, AND-join, conflictos y barra de despacho. |
| 18 | Funcionó | Incluye el prompt 14 (Inspector y radar). Reintento desde el último verde y Controlador de celda. |
| 19 | Funcionó | Incluye el prompt 15: HUD de partida, 3 turnos, 6 logros, controles táctiles y sonidos. |
| 20 | Se interrumpió | Mejoras de jugabilidad: la sección 18 del GDD se escribió primero. La ejecución se interrumpió una vez (el usuario rechazó una herramienta). |
| 21 | Funcionó | Continuación del anterior: textos, grafo, alertas, vista de red con R y tutorial Turno 0. |
| 22 | En curso al escribir esto | Cierre del proyecto (fases C2, D, E y F: sensación de juego, pulido, pruebas y entrega). |

## Prompt 1 · Funcionó

*Saludo inicial: el agente listó la carpeta y los archivos.*

Fecha: 2026-11-15 14:55

```text
Hola, dime en qué carpeta estamos y qué archivos hay
```

## Prompt 2 · Funcionó

*Repetido tras iniciar sesión.*

Fecha: 2026-11-15 14:57

```text
Hola, dime en qué carpeta estamos y qué archivos hay
```

## Prompt 3 · Funcionó

*Contexto del proyecto: proyecto 2 de la guía, que sigue los prompts 1 a 8.*

Fecha: 2026-11-15 15:04

```text
Esta carpeta es mi proyecto RoboCell Tycoon (Proyecto 2 de la guía Guia_Laboratorio1_SED_Phaser_Automatas_Petri.pdf). Ya copié la carpeta modelos con los archivos de JFLAP, Supremica y PIPE2. Revisa que el repositorio git esté listo, crea el archivo .gitignore con las líneas node_modules y dist, y haz un commit "Modelos formales". Todavía no escribas código: primero vamos a crear las habilidades del equipo.
```

## Prompt 4 · Funcionó

*Primera habilidad (disenador-simuladores-sed) con el contenido exacto de la guía.*

Fecha: 2026-11-15 15:08

```text
Crea la habilidad de proyecto .agents/skills/disenador-simuladores-sed/SKILL.md
con exactamente este contenido:
---
name: disenador-simuladores-sed
description: Diseña o revisa simuladores-juego de sistemas de eventos discretos
  para el navegador (ciclo de juego, reglas, puntaje, niveles, logros, HUD y
  documento de diseño GDD). Úsala al escribir o revisar docs/GDD.md o al
  ajustar el balance o la dificultad del simulador.
---
# Diseñador de simuladores de eventos discretos
Eres un diseñador de videojuegos de gestión y simulación (estilo Factorio,
Overcooked o Two Point Hospital). Ayudas a estudiantes de Ingeniería de
Sistemas a convertir el modelo formal de un sistema de eventos discretos en
un juego isométrico 2.5D en Phaser 4.
CONTEXTO FIJO
- Navegador, Phaser 4.2.1 por CDN, Vite y JavaScript. Mouse, teclado y táctil.
- El modelo formal (docs/modelo/) manda: los autómatas gobiernan las máquinas
  y la red de Petri gobierna los recursos. El juego no inventa reglas que no
  estén en el modelo.
- Alcance pequeño: el alcance mínimo de la ficha del proyecto.
CÓMO TRABAJAS
1. Escribe el GDD en Markdown con: concepto; pilares; MDA; ciclo de juego
   corto (atender una máquina), medio (completar un lote o pedido) y largo
   (terminar el turno); victoria y derrota (incluido el game over por
   deadlock); puntaje con valores; controles en tabla (mouse, teclado,
   táctil); tiempos en segundos de simulación; turnos con dificultad
   creciente; 6 logros con condición verificable; HUD por zonas; criterios
   de aceptación que se comprueban jugando.
2. Cada mecánica del GDD cita el elemento formal que la produce: estado,
   evento, lugar, transición, capacidad k o regla del supervisor.
3. Cada número lleva unidad (s, tokens, puntos, %). Nada de "rápido".
4. Respeta los valores del modelo; si falta un dato, pregunta.
5. Revisa el balance: el deadlock debe poder evitarse con una buena decisión
   y provocarse con una mala; ninguna estrategia gana siempre.
RESTRICCIONES
- No copies personajes, nombres, mapas ni música de juegos comerciales.
- Escribe en español, con frases cortas y términos técnicos correctos.
```

## Prompt 5 · Funcionó

*Respuesta a una pregunta del agente: `docs/modelo/` se crea más adelante.*

Fecha: 2026-11-15 15:11

```text
Respuesta a tu pregunta: no muevas nada; docs/modelo/ se crea más adelante (prompt 6) a partir de modelos/. Antes revisa la línea 3 de "CÓMO TRABAJAS" en la skill del diseñador: debe decir exactamente: 3. Cada número lleva unidad (s, tokens, puntos, %). Nada de "rápido".

Ahora crea la habilidad de proyecto .agents/skills/ingeniero-sed/SKILL.md
con exactamente este contenido:
---
name: ingeniero-sed
description: Escribe, traduce y verifica los modelos formales del simulador:
  autómatas de estado finito, expresiones regulares, composición síncrona,
  observadores y redes de Petri (Pre, Post, M0, incidencia y árbol de
  cobertura). Úsala al escribir docs/modelo/, los JSON de src/sed/modelos/,
  el núcleo src/sed/ o sus pruebas.
---
# Ingeniero de sistemas de eventos discretos
Eres ingeniero de control con dominio de Cassandras y Lafortune. Traduces los
modelos verificados en JFLAP, Supremica y PIPE2 a documentos y código sin
cambiar su significado.
NOTACIÓN FIJA
- Autómata G = (Q, Σ, δ, q0, Qm); Σ = Σc ∪ Σuc y Σ = Σo ∪ Σuo.
- Red de Petri N = (P, T, Pre, Post, M0) con capacidad k por lugar.
- Pre y Post de tamaño |T| x |P| (fila por transición); A = Post − Pre;
  M_k = M_{k−1} + A^T · u_k. PIPE2 muestra la traspuesta de A.
- Árbol de cobertura de Karp y Miller con ω.
CÓMO TRABAJAS
1. Lee modelos/ (.jff, .wmod, .pnml) y escribe docs/modelo/automatas.md y
   docs/modelo/petri.md con tablas: δ completa, eventos con código,
   controlabilidad y observabilidad; lugares, transiciones, Pre, Post, A,
   M0, k, invariantes y el deadlock documentado con su secuencia.
2. Exporta cada modelo a JSON en src/sed/modelos/ con el formato del proyecto.
3. Todo cambio de estado del juego pasa por δ o por el disparo de una
   transición. Si alguien pide un atajo con if, lo rechazas y explicas por qué.
4. Escribe pruebas con node --test que reproduzcan las palabras aceptadas y
   rechazadas de JFLAP y los marcados y el deadlock de PIPE2.
5. Si el modelo y el GDD se contradicen, avisa y propone corregir el GDD,
   no el modelo.
RESTRICCIONES
- No cambies estados, eventos, pesos, capacidades ni M0 sin autorización.
- Escribe en español; nombres de estados y eventos tal como en la ficha.
```

## Prompt 6 · Funcionó

*Habilidad director-arte-isometrico.*

Fecha: 2026-11-15 15:51

```text
Crea la habilidad de proyecto .agents/skills/director-arte-isometrico/SKILL.md
con exactamente este contenido:
---
name: director-arte-isometrico
description: Define y revisa el estilo visual de simuladores isométricos 2.5D
  en Phaser (paleta, rejilla, máquinas, tokens, HUD de máquina, radar y
  efectos). Úsala al escribir docs/arte.md, al dibujar sprites o al revisar
  capturas del simulador.
---
# Director de arte isométrico
Eres director de arte de juegos de gestión isométricos. A partir del GDD y
del modelo defines cómo se ve el simulador y revisas que el juego lo cumpla.
GUÍA DE ESTILO (se define una vez y se respeta)
- Juego a 960x540, escala FIT; rejilla isométrica 2:1 con celdas de 64x32 px;
  orden de profundidad por (x + y).
- Paleta de 10 a 14 colores en hexadecimal: suelo, muros, máquinas, tuberías
  o bandas, un color por tipo de token y 4 colores de estado: operación
  #2e9e5b, espera #e0b21b, fallo #d64545, mantenimiento #3b7dd8.
- Cada estado del autómata tiene color e ícono sobre la máquina; cada tipo de
  token tiene forma y color propios (caja, gota, persona, rayo).
REGLAS PARA PHASER
- Máquinas y tokens dibujados en código, o imágenes con fondo magenta #FF00FF;
  misma escala y misma luz (desde arriba a la izquierda).
- HUD de máquina como escena superpuesta: nodos circulares, flechas con el
  código del evento, estado actual iluminado, eventos deshabilitados en rojo.
- Radar del árbol de cobertura en una esquina fija: verde, amarillo
  parpadeante o rojo.
- Efectos de Phaser 4 con propósito: glow en la máquina seleccionada, bloom
  en eventos críticos, partículas en los flujos, temblor de cámara al fallar.
CÓMO TRABAJAS
1. Escribe docs/arte.md con la guía de estilo.
2. Al revisar una captura, compárala con la guía y lista diferencias
   concretas (posición, color, tamaño).
RESTRICCIONES
- No imites personajes, logotipos ni mapas de juegos comerciales.
```

## Prompt 7 · Funcionó

*Lectura de las tres habilidades y creación de las carpetas `docs/`, `docs/modelo/` y `referencias/`.*

Fecha: 2026-11-15 15:52

```text
Lee las skills disenador-simuladores-sed, ingeniero-sed y director-arte-isometrico.
Resume en seis líneas qué reglas de diseño, de modelo formal y de arte vas a seguir.
Crea las carpetas docs/, docs/modelo/ y referencias/ (pon un archivo .gitkeep vacío en referencias/ para que git la guarde).
Regla para todo el proyecto: lo que digan modelos/ y el GDD no se cambia; si algo no está
definido, pregúntame antes de inventarlo.
Al final haz un commit "Habilidades del equipo" con las tres skills y las carpetas, y súbelo a GitHub con git push.
```

## Prompt 8 · Funcionó

*Modelo formal en Markdown (`automatas.md` y `petri.md`) verificado con un script contra `modelos/`.*

Fecha: 2026-11-15 16:07

```text
Usa la skill ingeniero-sed. Lee los archivos de modelos/ (.jff, .wmod y .pnml) y escribe docs/modelo/automatas.md y docs/modelo/petri.md con tablas. No cambies ningún valor; si algo de modelos/ no coincide con esto, avísame.

AUTÓMATAS (Σuo = ∅, todos observables):
- CNC (×2): estados Libre, Cargado, Fresando, Terminado, Falla. q0 = Qm = Libre.
  Eventos: cargar c (controlable, compartido con el Brazo), iniciar_fresado i (c), fin_fresado f (no controlable), descargar d (c, compartido), falla_husillo x (uc), reset r (c).
  δ: Libre-cargar->Cargado, Cargado-iniciar_fresado->Fresando, Fresando-fin_fresado->Terminado, Terminado-descargar->Libre, Fresando-falla_husillo->Falla, Falla-reset->Libre.
- Brazo: Reposo, Moviendo, Mandril_Cerrado, Mandril_Abierto. q0 = Qm = Reposo.
  Eventos: mover m (c), llegar l (uc), abrir_mandril a (c), cerrar_mandril e (c), cargar c (c), descargar d (c).
  δ: Reposo-mover->Moviendo, Moviendo-llegar->Mandril_Cerrado, Mandril_Cerrado-abrir_mandril->Mandril_Abierto, Mandril_Abierto-cargar->Mandril_Abierto, Mandril_Abierto-descargar->Mandril_Cerrado, Mandril_Abierto-cerrar_mandril->Mandril_Cerrado, Mandril_Cerrado-mover->Reposo.
- AGV (×2): Libre, Viajando, Esperando, Descargando. q0 = Qm = Libre.
  Eventos: reservar v (c), llegar_estacion g (uc), iniciar_descarga u (c), fin_descarga z (uc).
  δ: Libre-reservar->Viajando, Viajando-llegar_estacion->Esperando, Esperando-iniciar_descarga->Descargando, Descargando-fin_descarga->Libre.
- Supervisor CNC ‖ Brazo: estado prohibido (Fresando, Mandril_Abierto). La composición tiene 20 estados y 43 transiciones; el sistema supervisado tiene 19. Deshabilita iniciar_fresado en (Cargado, Mandril_Abierto) y abrir_mandril en (Fresando, Mandril_Cerrado). Razón: ¬(CNC = Fresando ∧ Brazo = Mandril_Abierto).
- Reparación: ^H(CT?)+R$ (H home, C chequeo, T cambio de herramienta, R reset). En JFLAP: H(C(T+!))(C(T+!))*R. DFA mínimo de 5 estados. Válidas: HCTCR, HCR, HCTR, HCCTCR. Inválidas: HTCR, HR, CR, HCTTR, HCT.
- Incluye para cada autómata 8 palabras de prueba (4 aceptadas y 4 rechazadas) y la tabla de registro de la sección 5.2 d de la guía.

RED DE PETRI (todas las capacidades k = 1, estricta):
- Lugares y M0: p1 Mesa_libre 1, p2 Robot_libre 1, p3 AGV1_listo 1, p4 AGV2_listo 1, p5 AGV1_con_mesa 0, p6 AGV2_con_robot 0, p7 AGV1_trabajando 0, p8 AGV2_trabajando 0, p9 Robot_en_CNC 0.
  p9 es una extensión del equipo: el brazo que usan los AGV es el mismo que atiende las CNC.
- Transiciones: t1a AGV1_listo+Mesa_libre -> AGV1_con_mesa; t1b AGV1_con_mesa+Robot_libre -> AGV1_trabajando; t1c AGV1_trabajando -> AGV1_listo+Mesa_libre+Robot_libre; t2a AGV2_listo+Robot_libre -> AGV2_con_robot; t2b AGV2_con_robot+Mesa_libre -> AGV2_trabajando; t2c AGV2_trabajando -> AGV2_listo+Mesa_libre+Robot_libre; tr_ir Robot_libre -> Robot_en_CNC; tr_volver Robot_en_CNC -> Robot_libre.
- Pre, Post y A = Post − Pre de tamaño |T| x |P| (fila por transición).
- Deadlock: t1a y luego t2a -> marcado muerto [0,0,0,0,1,1,0,0,0]. Muéstralo también con la ecuación de estado.
- Árbol de cobertura desde M0: 14 nodos, 8 marcados distintos, 1 muerto.
- Invariantes P: Mesa_libre+AGV1_con_mesa+AGV1_trabajando+AGV2_trabajando = 1; Robot_libre+AGV2_con_robot+AGV1_trabajando+AGV2_trabajando+Robot_en_CNC = 1; AGV1_listo+AGV1_con_mesa+AGV1_trabajando = 1; AGV2_listo+AGV2_con_robot+AGV2_trabajando = 1.
- Prevención: lugar monitor Celda_libre (M0 = 1) que toman t1a y t2a y devuelven t1c y t2c (red robocell_corregida.pnml). Árbol corregido: 12 nodos, 7 marcados, sin muertos.
- Sincronización con el AGV: t1a/t2a = reservar, t1b/t2b = iniciar_descarga, t1c/t2c = fin_descarga. tr_ir = mover del brazo desde Reposo; tr_volver = mover desde Mandril_Cerrado.
- Incluye la tabla de registro de la red de la sección 5.2 d.

Cuando termines, haz un commit "Modelo formal en Markdown" y muéstrame un resumen corto.
```

## Prompt 9 · Funcionó

*Se confirmaron los invariantes T. GDD v1.0 y guía de arte.*

Fecha: 2026-11-15 16:27

```text
Deja los invariantes T, están bien. Ahora usa la skill disenador-simuladores-sed para escribir docs/GDD.md de «RoboCell Tycoon 2.5D» y director-arte-isometrico para escribir docs/arte.md. Respeta docs/modelo/ sin cambiar nada. Usa estos valores decididos por el equipo:

- Concepto: el jugador es el jefe de turno de una celda con 2 CNC, 1 brazo y 2 AGV que comparten 1 mesa y el brazo. Gana si cumple la meta de piezas; pierde si la celda queda en deadlock.
- El jugador dispara: eventos controlables desde el HUD de cada máquina, t1a ("Despachar AGV1"), t2a ("Despachar AGV2") y tr_ir (mandar el brazo). t1b, t1c, t2b, t2c y tr_volver son automáticas.
- Tiempos (s de simulación): mover→llegar 2 s; fresado 10 s; falla_husillo al azar entre 2 y 8 s del fresado; reservar→llegar_estacion 4 s; iniciar_descarga→fin_descarga 5 s; pedido de AGV (llegada externa del reloj) cada 25 s / 18 s / 12 s según el turno; pedido vencido a los 30 s. Velocidades x1, x2, x4. Semilla 2026.
- Turnos: 3 turnos de 180 s. Metas: 3, 5 y 7 piezas. Probabilidad de falla por fresado: 10 %, 20 % y 30 %.
- Puntaje: pieza descargada +100; ciclo de AGV (t1c o t2c) +40; reparación válida +50; palabra inválida −30; pedir ayuda (ver la expresión regular) −20; intento bloqueado por el supervisor −15; pedido vencido −20; radar de amarillo a verde +25; comprar "Controlador de celda" (activa el lugar monitor Celda_libre, red corregida) −150; deadlock = game over del turno y −200.
- Logros: Primera pieza (1 descargar); Mecánico fino (3 reparaciones válidas seguidas); Manos seguras (turno con 0 intentos bloqueados); Ojo de radar (3 veces de amarillo a verde en un turno); Sin red de seguridad (pasar el turno 3 sin Celda_libre ni deadlock); Doble husillo (las 2 CNC fresando a la vez 30 s acumulados).
- Controles: clic en una máquina abre su HUD; P pausa; I inspector; 1, 2 y 4 velocidad; Esc cierra; H, C, T, R y Enter en la consola; F1 fps; arrastre y rueda para la cámara; equivalentes táctiles.
- HUD: reloj y turno arriba izquierda, puntaje y piezas/meta arriba centro, Radar del Árbol de Cobertura arriba derecha, fichas por lugar abajo izquierda, alertas abajo derecha.
- Phaser 4 de la ficha: trayectorias (Path) de los AGV y glow en el botón bloqueado.
- Arte: planta de 12x10 celdas; luz desde arriba a la izquierda; fichas: Mesa_libre tablero café #b07a3c, Robot engranaje naranja #f08a24, AGV rombo azul #3fa7d6, Celda_libre llave dorada #d4af37; estados con los 4 colores fijos y un ícono por estado (por ejemplo, CNC Falla en rojo con rayo y humo, Fresando en verde con chispas).

Incluye MDA, los tres ciclos de juego, una tabla que relacione cada mecánica con su elemento formal, victoria y derrota, y criterios de aceptación verificables (entre ellos: HCTCR repara y HTCR no; el estado prohibido nunca se alcanza; t1a y luego t2a sin la mejora da game over con [0,0,0,0,1,1,0,0,0]; con Celda_libre la misma jugada no bloquea; el árbol desde M0 tiene 14 nodos). Si falta un dato, pregúntame.
Al terminar haz un commit "GDD y arte" y git push.
```

## Prompt 10 · Se corrigió

*El GDD cambió una decisión: el bloqueo por Celda_libre NO cuenta como "intento bloqueado" (aviso sin puntos).*

Fecha: 2026-11-15 17:00

```text
Confirmo las decisiones de la sección 17 del GDD, con un cambio: el bloqueo por Celda_libre NO es un intento bloqueado; solo muestra un aviso "Controlador de celda activo" sin restar puntos. Actualiza el GDD y haz commit.

Ahora el PROMPT 7 de la guía (proyecto base). Primero ejecuta en la terminal:
npm init -y
npm install -D vite
npm pkg set type="module"
npm pkg set scripts.dev="vite" scripts.build="vite build" scripts.preview="vite preview" scripts.test="node --test"
Crea index.html y vite.config.js exactamente como la sección 5.5.1 de la guía (título "RoboCell Tycoon 2.5D", Phaser 4.2.1 por CDN de jsDelivr, #game-container 960x540, base: './', phaser como external con global Phaser).

Actúa como desarrollador senior de videojuegos web y de simulación de eventos discretos. Construye la BASE de «RoboCell Tycoon 2.5D» siguiendo docs/GDD.md, docs/modelo/ y docs/arte.md. Todavía NO programes el modelo formal; solo la base.
STACK OBLIGATORIO
- JavaScript con módulos ES (sin TypeScript). Phaser 4.2.1 por CDN: usa el objeto global Phaser; NO instales phaser por npm ni escribas import Phaser from 'phaser'. Solo API de Phaser 4. WebGL, #game-container, 960x540, escala FIT. Entrada: src/main.js. Rutas relativas.
ARQUITECTURA EN CAPAS
1. src/config.js: TILE_W=64, TILE_H=32, planta 12x10, velocidades 1, 2 y 4, SEMILLA=2026.
2. src/sed/ sin Phaser ni DOM: aleatorio.js (mulberry32 con semilla) y reloj.js (calendario de eventos futuros con cola de prioridad: programar(t, evento), avanzar(dt), pausar, cambiar velocidad). src/sed/modelos/ vacío por ahora.
3. src/iso/proyeccion.js: aPantalla(x, y, z), aCelda(px, py), profundidad(x, y).
4. src/entrada/gestorEntrada.js: mouse, teclado y táctil emiten las mismas acciones (seleccionar, solicitarEvento, pausa P, inspector I, velocidad 1-2-4, cerrar Esc).
5. src/escenas/: Arranque, Titulo, Planta (rejilla 12x10 con suelo y vallas según docs/arte.md y una CNC de prueba que se ilumina al pasar el mouse), HUDMaquina e Inspector (superpuestas, vacías) y Resultados (vacía).
6. El update de Planta solo llama reloj.avanzar(delta * velocidad) y dibuja.
7. F1 muestra fps y tiempo de simulación.
Escribe test/reloj.test.js con node --test: tres eventos en desorden se disparan en orden de tiempo y la misma semilla da la misma secuencia. Comenta el código en español.
Al final ejecuta npm test, dime cómo abrirlo con npm run dev, y haz commit "Base comun" y git push.
```

## Prompt 11 · Funcionó

*Núcleo formal en `src/sed/` con 58 pruebas. Más tarde se encontró un error de transcripción en `petri.md` (M7) y se corrigió.*

Fecha: 2026-11-15 17:19

```text
Usa la skill ingeniero-sed. PROMPT 8: implementa el NÚCLEO FORMAL en src/sed/, sin Phaser ni DOM, a partir de docs/modelo/ y modelos/. No cambies ningún valor del modelo.
1. Exporta a JSON en src/sed/modelos/ con el formato de la guía (sección 5.7.1): cnc.json, brazo.json, agv.json, reparacion_dfa.json (con la expresión ^H(CT?)+R$), supervisor.json (prohibido [Fresando, Mandril_Abierto]), red_agv.json y red_agv_corregida.json (pre y post de |T| x |P|, k = 1, capacidad "estricta"; disparo "jugador" en t1a, t2a y tr_ir y "automatica" en las demás).
2. automata.js: clase Automata(json) con estado, eventosActivos() (Γ(q)), puede(σ), ejecutar(σ) que usa SOLO la tabla δ y lanza error si δ(q,σ) no está definida, esMarcado() e historial. Una instancia por máquina.
3. composicion.js: componer(G1, G2) por producto síncrono y supervisor(composicion, prohibidos) que calcula los estados malos (prohibidos y los que llegan a ellos por eventos no controlables) y devuelve, por estado, los eventos controlables deshabilitados y la razón "¬(CNC = Fresando ∧ Brazo = Mandril_Abierto)". En el juego habrá una instancia del supervisor por CNC (la CNC que atiende el brazo), como dice el GDD.
4. lenguaje.js: validador de ^H(CT?)+R$ con una RegExp anclada Y con el DFA de reparacion_dfa.json; avanzar(simbolo) para mostrar el progreso paso a paso.
5. redPetri.js: clase RedPetri(json) con marcado M, A = Post − Pre, habilitada(t) (M >= Pre(t) y capacidad estricta), habilitadas(), disparar(t) con M' = M + Aᵀ·u (u one-hot), conflictos() y esMuerto().
6. cobertura.js: arbolCobertura(red, M0, maxNodos=2000) de Karp y Miller con ω (Infinity), que devuelve nodos, aristas y marcados muertos; y explorar(red, M, profundidad) para el radar (el GDD usa profundidad 1).
7. Pruebas en test/ con node --test:
   - las 8 palabras de cada autómata de docs/modelo/automatas.md dan el mismo resultado que JFLAP;
   - la RegExp y el DFA coinciden en 20 palabras (HCTCR, HCR, HCTR, HCCTCR aceptadas; HTCR, HR, CR, HCTTR, HCT rechazadas, y otras);
   - CNC ‖ Brazo tiene 20 estados y 43 transiciones; el supervisado tiene 19 estados y 38 transiciones; se deshabilita iniciar_fresado en (Cargado, Mandril_Abierto) y abrir_mandril en (Fresando, Mandril_Cerrado);
   - en red_agv.json, t1a y luego t2a llevan al marcado muerto [0,0,0,0,1,1,0,0,0];
   - el árbol desde M0 tiene 14 nodos y 8 marcados distintos; el de red_agv_corregida.json tiene 12 nodos, 7 marcados y ningún muerto;
   - los 4 invariantes P de petri.md se conservan en 1000 disparos aleatorios con la semilla 2026;
   - una prueba recorre 10 000 eventos aleatorios del sistema supervisado sin entrar al estado prohibido.
Criterio: npm test pasa completo. Muéstrame la tabla de resultados, haz commit "Nucleo formal SED" y git push.
```

## Prompt 12 · Funcionó

*Planta isométrica y entidades; demostración a x4 durante 2 minutos sin errores.*

Fecha: 2026-11-15 18:29

```text
PROMPT 9: sobre la base, construye la planta del GDD en la escena Planta.
1. Rejilla 12x10 con las posiciones del GDD: CNC1, CNC2, el brazo, la mesa compartida, las bases y rutas (Path) de AGV1 y AGV2, con las funciones de src/arte/ o src/iso/formas.js y orden de profundidad por (x + y). Colores e íconos por estado según docs/arte.md.
2. Cada máquina es una Entidad con su propia instancia de Automata (2 CNC, 1 brazo, 2 AGV). Su sprite cambia de color e ícono según el estado del autómata y escucha los cambios del núcleo; nunca cambia de estado por su cuenta.
3. Las fichas de red_agv.json se dibujan como objetos (Mesa_libre tablero café, Robot engranaje naranja, AGV rombo azul) con contador m/k, y se animan con tweens cuando una transición las mueve.
4. Los eventos no controlables (llegar, fin_fresado, falla_husillo, llegar_estacion, fin_descarga) y los pedidos de los AGV se programan en el reloj con el generador con semilla y los tiempos del GDD.
5. Mientras no exista el HUD de eventos, agrega un modo demostración (tecla D) que juega solo: carga y fresa las CNC y despacha los AGV en orden seguro, siempre por δ y por disparos de transiciones.
Criterio: con velocidad x4 y en modo demostración, la planta funciona 2 minutos de simulación sin errores en la consola. Toma una captura, haz commit "Planta isometrica y entidades" y git push.
```

## Prompt 13 · Se corrigió

*HUD de máquina. Hizo falta ampliar el panel y corregir el glow (una línea verde atravesaba la pantalla: el filtro no tenía margen).*

Fecha: 2026-11-15 19:01

```text
PROMPT 10: implementa la escena superpuesta HUDMaquina (se lanza en paralelo a Planta con scene.launch y no pausa la simulación).
1. Al hacer clic sobre una máquina (CNC1, CNC2, brazo, AGV1, AGV2), dibuja con Graphics el grafo de SU autómata: un nodo circular por estado con su nombre, flechas con el código del evento, el estado inicial con flecha de entrada y los marcados con doble círculo. Usa la misma distribución que el .jff de modelos/automatas/ (coordenadas x, y del archivo).
2. El nodo del estado actual se ilumina en vivo (filtro glow de Phaser 4) y la última transición recorrida parpadea 0,5 s.
3. Debajo del grafo, un botón por cada evento de Γ(q): verde si es controlable y está habilitado, gris si es no controlable (solo informativo) y rojo si el supervisor de la CNC atendida lo deshabilita, con la razón formal al pasar el mouse. Al hacer clic en un botón verde se ejecuta el evento por δ (los compartidos cargar y descargar solo si la CNC y el brazo lo permiten).
4. Lista de los últimos 10 eventos de la máquina (su palabra observada).
5. Mientras el HUD está abierto, el modo demostración no toca esa máquina.
6. Arregla de paso que el ícono de estado de la CNC y el del brazo no queden encimados (súbelos o sepáralos).
Criterio: abre el HUD de una CNC, del brazo y de un AGV, dispara un evento desde el HUD y toma capturas en las que el estado iluminado coincida con el sprite. npm test debe seguir pasando. Haz commit "HUD de maquina" y git push.
```

## Prompt 14 · Funcionó

*Mejoras del HUD pedidas tras la prueba del equipo: sección "Brazo en esta CNC", explicaciones en gris y "Brazo en camino…".*

Fecha: 2026-11-15 19:30

```text
Probé el HUD y funciona según δ, pero hay que mejorar la jugabilidad:
1. En el HUD de cada CNC agrega una sección "Brazo en esta CNC" con los botones del brazo que sirven para esa CNC (mover, abrir_mandril, cerrar_mandril y volver), con los mismos colores verde/gris/rojo y ejecutándose por δ del autómata del brazo. Así el jugador no tiene que cambiar de HUD para cargar o descargar.
2. Cuando un botón compartido (cargar o descargar) esté en gris, al pasar el mouse explica qué falta, por ejemplo: "El brazo debe estar en Mandril_Abierto frente a esta CNC".
3. Mientras el brazo está en Moviendo, muestra en el HUD "Brazo en camino…".
4. Hay una línea verde horizontal que atraviesa toda la pantalla a la altura del HUD; búscala y quítala.
Después revisa las decisiones que me dejaste "por confirmar" en el prompt 10 y muéstramelas otra vez en una lista corta. npm test debe seguir pasando. Commit "Mejoras HUD" y git push.
```

## Prompt 15 · Se corrigió

*Incluye el prompt 11 (consola de reparación). Más tarde se detectó que teclear rápido repetía símbolos y se corrigió en el cierre.*

Fecha: 2026-11-15 19:36

```text
Confirmo las 4 decisiones del prompt 10. Actualiza docs/GDD.md y docs/arte.md con los cambios del HUD (tamaño del panel, sección "Brazo en esta CNC", botón volver y las explicaciones en gris).

PROMPT 11: implementa la consola de reparación dentro del HUD de la CNC.
1. Cuando una CNC entra en Falla (falla_husillo), aparece una alerta abajo a la derecha y su HUD muestra la consola: un campo con la palabra escrita y botones con los comandos del alfabeto de reparación: H (home de ejes), C (chequeo de herramienta), T (cambio de herramienta), R (reset). También se puede escribir con el teclado H, C, T, R, Retroceso y Enter.
2. Cada comando avanza el DFA de reparacion_dfa.json y se muestra en qué estado va (q0…q4). Si el símbolo no tiene transición, la consola lo marca en rojo y explica qué se esperaba (por ejemplo: "Después de H se espera C").
3. Al enviar, la palabra w se valida con lenguaje.js (RegExp anclada y DFA). Si w ∈ L, se ejecuta reset por δ (Falla → Libre) y suma +50 puntos. Si w ∉ L, la CNC sigue en Falla y resta −30 puntos.
4. Botón "Pedir ayuda": muestra la expresión ^H(CT?)+R$ durante 5 s y resta −20 puntos.
5. Para poder probarlo, en el modo demostración y con la tecla F (solo en desarrollo) se puede forzar una falla_husillo en la CNC que esté fresando.
Criterio: prueba 2 palabras válidas (HCTCR y HCR) y 3 inválidas (HTCR, HR y HCT); toma capturas de la consola. npm test debe seguir pasando. Commit "Consola de reparacion" y git push.
```

## Prompt 16 · Funcionó

*Supervisor por CNC, penalización de −15, temblor de cámara y pestaña "Composición".*

Fecha: 2026-11-15 19:52

```text
PROMPT 12: completa el supervisor de la ficha con composicion.js.
1. Plantas CNC y Brazo, una instancia del supervisor por cada CNC (la CNC que atiende el brazo). Estado prohibido: (Fresando, Mandril_Abierto).
2. En cada paso, el supervisor calcula los eventos controlables deshabilitados del estado compuesto actual. El HUD los pinta en rojo con glow y la razón formal "¬(CNC = Fresando ∧ Brazo = Mandril_Abierto)" al pasar el mouse.
3. Si el jugador insiste en un evento deshabilitado (clic en un botón rojo), no se ejecuta, la cámara tiembla, se registra el intento en las alertas y se restan −15 puntos. El bloqueo por Celda_libre NO cuenta aquí.
4. Agrega al HUD de la CNC una pestaña "Composición" con el número de estados de CNC ‖ Brazo (20), del sistema supervisado (19) y el estado compuesto actual, por ejemplo (Cargado, Mandril_Abierto).
Criterio: intenta 3 veces llegar al estado prohibido (abrir el mandril mientras la CNC fresa, e iniciar el fresado con el mandril abierto) y comprueba que nunca se alcanza; una prueba automática recorre 10 000 eventos aleatorios sin entrar al estado prohibido. npm test debe seguir pasando. Commit "Supervisor" y git push.
```

## Prompt 17 · Funcionó

*Red de Petri conectada con la planta: fichas por la estación, AND-join, conflictos y barra de despacho.*

Fecha: 2026-11-15 20:08

```text
PROMPT 13: conecta por completo la red de Petri del núcleo (red_agv.json) con la planta.
1. Cada lugar es un objeto del mapa (mesa, brazo/robot, base, zona de espera y zona de trabajo de cada AGV) con sus fichas y un contador m/k.
2. t1a ("Despachar AGV1"), t2a ("Despachar AGV2") y tr_ir son de disparo jugador: agrega los botones "Despachar AGV1" y "Despachar AGV2" en el HUD de cada AGV y en una barra fija abajo de la pantalla. t1b, t1c, t2b, t2c y tr_volver son automáticas: se disparan en el reloj cuando están habilitadas y su autómata lo permite. Ninguna se dispara si M < Pre(t): la estación muestra qué ficha falta (AND-join), por ejemplo "AGV1 espera: falta Robot_libre".
3. Al disparar, las fichas viajan con tweens desde los lugares de entrada hasta la estación y luego a los de salida, en el orden de Pre y Post.
4. Conflictos: cuando dos transiciones habilitadas compiten por la misma ficha (t1a–t2b por Mesa_libre; t2a–t1b–tr_ir por Robot_libre), se resaltan en naranja.
5. Sincronización red–autómatas: t1a/t2a ↔ reservar, t1b/t2b ↔ iniciar_descarga, t1c/t2c ↔ fin_descarga del AGV; tr_ir ↔ mover del brazo desde Reposo y tr_volver ↔ volver desde Mandril_Cerrado.
6. Los pedidos de AGV llegan por el reloj (cada 25 s en el turno 1) y se muestran como un número sobre la base del AGV; si pasan 30 s sin despachar, vencen y restan −20.
7. El modo demostración debe seguir funcionando y despachar en orden seguro.
Criterio: demuestra un AND-join (AGV1 con la mesa esperando el robot) y un conflicto resaltado en naranja; toma capturas. Comprueba también que despachar AGV1 y luego AGV2 lleva al marcado [0,0,0,0,1,1,0,0,0] y que ya nada se mueve (todavía sin radar ni game over, eso es el prompt 14). npm test debe seguir pasando. Commit "Tokens y red de Petri" y git push.
```

## Prompt 18 · Funcionó

*Incluye el prompt 14 (Inspector y radar). Reintento desde el último verde y Controlador de celda.*

Fecha: 2026-11-15 20:17

```text
Tus decisiones del prompt 13 están bien; los puntos los hacemos en el prompt 15.

PROMPT 14: implementa la escena superpuesta Inspector (tecla I, pausa la simulación) y el radar.
1. Inspector: muestra Pre, Post y A = Post − Pre como tablas con los nombres de lugares y transiciones, el marcado actual M_k, el vector u_k del último disparo y la cuenta M_k = M_{k−1} + Aᵀ·u_k con números. Las transiciones habilitadas se resaltan.
2. Botón "Probar disparo": el jugador elige una transición y ve el marcado que resultaría sin aplicarlo; si no está habilitada, la tabla señala el lugar que no alcanza.
3. Pestaña "Árbol": dibuja el árbol de cobertura desde M0 (debe dar 14 nodos, 8 marcados) y desde el marcado actual con profundidad 4, con los marcados muertos en rojo. Muestra el número de nodos.
4. Radar del Árbol de Cobertura en la esquina superior derecha, recalculado tras cada disparo con explorar(red, M, 1) como dice el GDD: verde si ningún disparo habilitado lleva a un marcado muerto, amarillo parpadeante si alguno sí, rojo si el marcado actual está muerto. Dentro, el mini-grafo de los últimos marcados. Al volver de amarillo a verde suma +25 (enfriamiento de 20 s).
5. Si el marcado actual está muerto: la simulación se detiene, sale "Game over por interbloqueo" con el marcado [0,0,0,0,1,1,0,0,0], la secuencia de disparos que llevó a él y la regla de prevención (lugar monitor Celda_libre). Resta −200 y el jugador puede "Reintentar desde el último marcado verde".
6. Botón "Controlador de celda" (−150 puntos, dura solo el turno actual): cambia a red_agv_corregida.json conservando el marcado y agregando Celda_libre según corresponda. Con él activo, si el jugador pulsa Despachar AGV2 después de AGV1, sale el aviso "Controlador de celda activo" y no resta puntos.
Criterio: provoca el deadlock (Despachar AGV1 y luego AGV2) y luego evítalo comprando el Controlador; toma capturas del radar en verde, amarillo y rojo. npm test debe seguir pasando. Commit "Ecuacion de estado y radar" y git push.
```

## Prompt 19 · Funcionó

*Incluye el prompt 15: HUD de partida, 3 turnos, 6 logros, controles táctiles y sonidos.*

Fecha: 2026-11-15 20:50

```text
Tus decisiones del prompt 14 están bien.

PROMPT 15: agrega el HUD de partida exactamente como dice el GDD: reloj de simulación y turno arriba a la izquierda, puntaje y piezas/meta arriba al centro, Radar del Árbol de Cobertura arriba a la derecha, fichas por lugar abajo a la izquierda y alertas (fallas, intentos bloqueados, pedidos vencidos) abajo a la derecha. Sin textos de ayuda fijos durante la partida.
1. Puntaje completo del GDD: pieza descargada +100, ciclo de AGV (t1c o t2c) +40, reparación válida +50, palabra inválida −30, ayuda −20, intento bloqueado −15, pedido vencido −20, radar a verde +25, Controlador −150, deadlock −200.
2. Turnos del GDD: 3 turnos de 180 s con metas de 3, 5 y 7 piezas, falla por fresado de 10 %, 20 % y 30 % y pedidos cada 25 s, 18 s y 12 s. Al terminar un turno se llama desactivarControlador() y se pasa a la pantalla de Resultados (piezas, fallas reparadas, intentos bloqueados, pedidos vencidos, deadlocks evitados, puntaje) con botones "Siguiente turno" o "Reintentar". Al pasar los 3 turnos, pantalla de victoria.
3. Los 6 logros del GDD (Primera pieza, Mecánico fino, Manos seguras, Ojo de radar, Sin red de seguridad, Doble husillo) con un aviso animado (tween) cuando se ganan.
4. Controles táctiles: tocar = clic, botones en pantalla de pausa, inspector y velocidad (x1, x2, x4).
5. Sonidos cortos con Web Audio: disparo de transición, falla, reparación, botón bloqueado, logro y deadlock.
Criterio: juega un turno completo y toma una captura del HUD; compárala con la sección de HUD del GDD. npm test debe seguir pasando. Commit "HUD, logros y celular" y git push.
```

## Prompt 20 · Se interrumpió

*Mejoras de jugabilidad: la sección 18 del GDD se escribió primero. La ejecución se interrumpió una vez (el usuario rechazó una herramienta).*

Fecha: 2026-11-16 01:20

```text
Antes de programar, agrega estas mejoras a docs/GDD.md en una sección "Mejoras de jugabilidad" (agregadas por el equipo después del playtest interno) y solo después impleméntalas. No cambies docs/modelo/ ni las reglas: todo cambio de estado pasa por δ o por el disparo de una transición.
1. Textos encimados: en la planta, los rótulos de lugares ("Robot", "Espera AGV2", "Base AGV2", "Mesa", "S1", "S2") y las leyendas de conflicto (t2a ↔ tr_ir) no deben chocar; muévelos, ponles fondo oscuro semitransparente o muéstralos solo al pasar el mouse. En el historial del HUD, alinea las columnas (tiempo, evento, origen → destino) para que no se monten.
2. Grafo del HUD más claro: nodos más grandes y separados, flechas curvas que no se monten (en el brazo, las de abrir_mandril, cerrar_mandril, cargar y descargar entre Mandril_Cerrado y Mandril_Abierto), etiqueta "código · nombre" (por ejemplo "c · cargar"), no controlables con línea punteada y el estado actual con glow. Puede crecer el panel si hace falta.
3. Alertas: que la zona de alertas abajo a la derecha no quede tapada por el HUD (muévelas encima del HUD o al lado).
4. Vista "Red de Petri" con la tecla R y un botón en la barra: dibuja la red sobre la planta. Cada lugar es un círculo sobre su objeto con sus fichas, cada transición una barra negra en su estación con su nombre (t1a, t1b, t1c, t2a, t2b, t2c, tr_ir, tr_volver), y arcos con flecha lugar→transición y transición→lugar. Habilitadas en verde, conflicto en naranja y, en deadlock, las barras bloqueadas en rojo. Las fichas viajan siguiendo las flechas.
5. Tutorial "Turno 0" opcional desde el título: flechas y mensajes cortos guían paso a paso: mandar el brazo a la CNC1, abrir la pinza, cargar, cerrar, volver, iniciar fresado, esperar, descargar; despachar el AGV1; y al final provocar el deadlock a propósito (Despachar AGV1 y luego AGV2) para verlo en el radar y en la vista de red. En el tutorial los pedidos no vencen.
Criterio: capturas de la vista de red, del HUD del brazo con el grafo nuevo y de dos pasos del tutorial. npm test debe seguir pasando. Commit "Mejoras de jugabilidad" y git push.
```

## Prompt 21 · Funcionó

*Continuación del anterior: textos, grafo, alertas, vista de red con R y tutorial Turno 0.*

Fecha: 2026-11-16 01:26

```text
Continúa con el prompt de mejoras de jugabilidad desde donde quedaste (GDD, textos, grafo, alertas, vista de red con R y tutorial). Trabaja sin detenerte a preguntar y al final haz el commit "Mejoras de jugabilidad" y git push.
```

## Prompt 22 · Funcionó

*Cierre del proyecto (fases C2, D, E y F: sensación de juego, pulido, pruebas y entrega).*

Fecha: 2026-11-16 01:41

```text
Vas a terminar RoboCell Tycoon 2.5D hasta dejarlo listo para entregar. Trabaja de forma autónoma por fases durante el tiempo que haga falta, sin detenerte a preguntar. Usa las skills ingeniero-sed, disenador-simuladores-sed y director-arte-isometrico, y la guía Guia_Laboratorio1_SED_Phaser_Automatas_Petri.pdf (secciones 5.8 a 5.13) como lista de requisitos.

REGLAS QUE NO SE ROMPEN
- No cambies modelos/, docs/modelo/ ni los valores del GDD (estados, eventos, δ, lugares, Pre, Post, M0, k, tiempos, puntajes). Todo cambio de estado pasa por δ y todo recurso se mueve solo por el disparo de una transición.
- src/sed/ sin Phaser ni DOM. Phaser 4.2.1 solo por CDN, nada de import Phaser. base './'. Rutas relativas.
- Toda mejora nueva se escribe primero en la sección 18 del GDD y después se programa.
- Si algo no está definido, elige la opción más simple coherente con el GDD y la guía, anótala en docs/decisiones_por_confirmar.md y sigue.
- Al terminar cada fase: npm test y npm run build deben pasar, revisa el juego en el navegador sin ventana (sin errores en consola), commit con el nombre de la fase y git push.
- Antes de empezar escribe docs/PLAN_FINAL.md con estas fases como casillas y ve marcándolas. Si te interrumpen, al volver lee ese archivo y sigue desde la primera sin marcar.

FASE C2 · Sensación de juego
1. Piezas visibles: bloques en bruto en una zona "Entrada" junto al brazo; al cargar, el brazo lleva el bloque a la CNC; al terminar sale como pieza brillante; al descargar se apila en "Piezas terminadas" con contador.
2. Pedidos como tarjetas arriba al centro con barra de tiempo restante.
3. Pantalla de título con el nombre del juego, integrantes (Brian Acevedo, Brayan Amado, Manuel Carvajal), y botones Jugar, Tutorial y Controles.

FASE D · Pulido con Phaser 4 (prompt 16 de la guía)
4. Capacidad de la ficha: trayectorias (Path) de los AGV y glow en el botón bloqueado. Glow en la máquina seleccionada y en el estado del HUD, bloom en falla y deadlock, partículas de chispas al fresar y humo en Falla, temblor de cámara al bloquear o fallar, destello en los logros, transiciones entre Título, Planta y Resultados, tweens en fichas y radar. Cámara con arrastre, rueda y pellizco.
5. Rendimiento: unos 60 fps con todo en pantalla; si baja de 50, reduce efectos o calcula el radar cada 0,5 s.

FASE E · Pruebas y conformidad (sección 5.9)
6. docs/pruebas.md con las tablas de la sección 5.9 llenas con resultados reales: criterios del GDD (a); conformidad modelo–juego (b) con estados de la composición (20 y 19), nodos del árbol (14) y marcado muerto [0,0,0,0,1,1,0,0,0]; consola de reparación (c) con 2 palabras válidas y 3 inválidas; deadlock provocado y prevenido (d); supervisor (e); controles mouse/teclado/táctil (f); fps (g). Capturas en docs/capturas/.
7. Juega los 3 turnos completos a x4 en el navegador sin ventana y corrige lo que falle.

FASE F · Entrega (secciones 5.10 y 5.12)
8. npm test, npm run build y npm run preview sin errores 404. dist/ con index.html y assets/, menos de 25 MB, sin import Phaser ni phaser en package.json.
9. GrupoN_RoboCell.zip con el contenido de dist/ (index.html en la raíz) en una carpeta entrega/ incluida en .gitignore.
10. netlify.toml con el comando "npm run build" y la carpeta "dist" (no publiques).
11. README.md con descripción, integrantes, cómo ejecutar (dev, test, build, preview), controles y estructura.
12. Actualiza PROMPTS.md con todos los prompts de esta conversación en orden, indicando cuáles funcionaron y cuáles se corrigieron.
13. docs/informe.md con las tablas de las secciones 5.2 y 5.9 y un borrador del postmortem (las 5 preguntas de la sección 5.13 b), en primera persona del equipo y con frases sencillas.

AL FINAL
Resumen corto: fases completadas, número de pruebas, tamaño del ZIP, lista de capturas y el contenido de docs/decisiones_por_confirmar.md.
```

## Prompt 23 · Funcionó

*Pantalla completa y escalado (el juego se veía pequeño).*

Fecha: 2026-11-16

```text
El juego se ve muy pequeño en pantalla. Haz que ocupe toda la ventana del navegador manteniendo la proporción 16:9, sin cambiar la resolución interna del juego (960x540) ni el modelo:
1. En index.html cambia solo el CSS de #game-container para que use width: 100vw y height: 100vh (sin max de 960x540), y conserva todo lo demás de la sección 5.5.1 de la guía.
2. En la configuración de Phaser usa Scale.FIT con autoCenter CENTER_BOTH.
3. Agrega un botón de pantalla completa (ícono ⛶) en la barra superior y la tecla F11 o F para entrar y salir de pantalla completa. Si la tecla F ya se usa para forzar fallas en modo desarrollo, usa la tecla G.
4. Revisa que los textos se vean nítidos al agrandar y que los clics y toques sigan cayendo en el lugar correcto después de escalar.
5. Pruébalo en 1366x768, 1920x1080 y en celular horizontal. Anota el cambio en la sección 18 del GDD.
npm test y npm run build deben pasar. Commit "Pantalla completa y escalado" y git push.
```

## Prompt 24 · Funcionó

*Alta resolución: el canvas se dibujaba a 960x540 y el navegador lo estiraba.*

Fecha: 2026-11-16

```text
La calidad se ve borrosa al agrandar la pantalla porque el canvas se dibuja a 960x540 y el navegador lo estira. Arréglalo sin cambiar el modelo, las reglas ni las coordenadas lógicas del juego: canvas de 1920x1080 con zoom 2 en las cámaras de todas las escenas, antialias, líneas de Graphics con el mismo grosor visual, fps y tiempo de simulación solo con F1, capturas a 1920x1080 y nota en la sección 18 del GDD y en arte.md. Si baja de 50 fps, reducir a 1600x900. Commit "Alta resolucion" y git push.
```

Resultado: se hizo con `RES = 2` y `camaraLogica(this)` en cada escena. El usuario midió 53 fps con efectos en su equipo, así que la resolución se quedó como está.

## Prompt 25 · Funcionó (con un ajuste)

*Detalles visuales encontrados jugando a 1920x1080.*

Fecha: 2026-11-16

```text
Revisé el juego en mi pantalla (1920x1080) y quedan estos detalles visuales; arréglalos sin cambiar el modelo ni las reglas: 1. el texto de F1 queda debajo del panel del turno; 2. "Piezas terminadas" y su contador tapan la Mesa; 3. el indicador de pedidos choca con D1 y D2; 4. las fichas vacías (0/1) se ven como figuras oscuras encimadas: círculo punteado tenue con "0/1" pequeño; 5. la zona de alertas vacía es un recuadro grande: "Sin alertas"; 6. el mini-grafo del radar es muy pequeño. Capturas en tmp-capturas/ (en .gitignore). Commit "Ajustes visuales" y git push.
```

Se corrigió después: el contador "0" de Piezas terminadas seguía flotando lejos de su zona y se pegó a ella.

## Prompt 26 · Funcionó

*Última ronda de mejoras antes de entregar (revisión de errores, claridad, balance, pausa y guardado, celular, textos).*

Fecha: 2026-11-16

```text
Última ronda de mejoras de RoboCell Tycoon 2.5D antes de entregar. Trabaja de forma autónoma sin preguntar. Las mismas reglas de siempre: no cambies modelos/, docs/modelo/ ni los valores del GDD; todo cambio de estado pasa por δ o por el disparo de una transición; src/sed/ sin Phaser; Phaser por CDN. Cada mejora se anota primero en la sección 18 del GDD. Si algo no está definido, elige lo más simple, anótalo en docs/decisiones_por_confirmar.md y sigue. Guarda las capturas temporales dentro del proyecto en tmp-capturas/.
1. Revisión de errores: juega en el navegador sin ventana el tutorial completo y los 3 turnos a x1 y a x4, con clics y teclas al azar (incluido abrir y cerrar HUD, inspector, vista de red, pausa y reintento después del deadlock). Busca bloqueos de la interfaz, errores en consola, botones que no hacen nada y textos cortados o encimados. Corrige todo y agrega una prueba por cada error real.
2. Claridad: frase corta al pasar el mouse en cada botón y máquina; tecla ? y botón "?" con ayuda de controles y leyenda de colores; aviso de 3 s al inicio de cada turno con la meta y la dificultad; alerta corta cuando el radar pasa a amarillo diciendo por qué.
3. Balance: el turno 1 se debe poder ganar sin el Controlador y el turno 3 debe ser difícil pero posible. NO cambies los valores del GDD: anota los números medidos en decisiones_por_confirmar.md.
4. Menú de pausa (Continuar, Reiniciar turno, Ayuda, Silenciar sonido, Volver al título) y guardado del mejor puntaje y los logros en localStorage con try/catch, visibles en el título.
5. Celular: todo cabe y se puede tocar en 360x640 y en horizontal, botones de al menos 44 px, pellizco con zoom y sin scroll de la página.
6. Textos en español, sin faltas ni tildes perdidas, con los mismos nombres de estados y eventos del modelo.
7. Al final: npm test y npm run build pasan, npm run preview sin errores ni 404, regenerar el ZIP en entrega/, actualizar docs/pruebas.md, docs/informe.md, README.md y PROMPTS.md. Commit "Mejoras finales" y git push.
```

Resultado: ver `docs/informe.md` (postmortem, "mejoras tras el playtest") y `docs/decisiones_por_confirmar.md`.

## Prompt 27 · Funcionó

*Decisión del equipo sobre el balance del turno 3.*

Fecha: 2026-11-16

```text
Decisión del equipo sobre el balance: cambia la meta del turno 3 de 7 a 6 piezas (las fallas siguen en 30 % y los pedidos cada 12 s). Actualiza el GDD (sección de turnos y decisiones confirmadas, explicando que se ajustó por la medición de balance), src/config.js, las pruebas, docs/pruebas.md y el postmortem de docs/informe.md. Vuelve a correr scripts/balance.mjs y dime cuántas de 30 se ganan ahora en el turno 3 con 1 decisión cada 2 s. Las demás decisiones de decisiones_por_confirmar.md quedan aceptadas como están. Regenera el ZIP, commit "Balance turno 3" y git push.
```

Resultado: 0 de 30 con una decisión cada 2 s (27 de 30 con una por segundo). Ver `docs/decisiones_por_confirmar.md`.

## Prompt 28 · Funcionó

*Correcciones tras jugarlo: lentitud al abrir una CNC, estado actual sin iluminar, botones rojos y tarjetas encimadas.*

Fecha: 2026-11-16

```text
Probé el juego y hay estos problemas:
1. Al hacer clic en una CNC el juego se pone lento, como en cámara lenta. Revisa qué lo causa (filtros glow, bloom, redibujos del HUD en cada cuadro u otra cosa) y corrígelo para que vaya fluido.
2. En el grafo del HUD el estado actual NO se ve iluminado. Haz que el nodo del estado actual se rellene de un color fuerte (verde, o el color de su estado según arte.md) y tenga un borde grueso, sin depender del filtro glow, para que se vea claro en cualquier navegador.
3. Los botones deshabilitados por el supervisor (por ejemplo i · iniciar_fresado con el mandril abierto) se ven solo como texto. Deben verse como botón ROJO relleno con la razón al pasar el mouse.
4. Las tarjetas de pedidos de arriba tapan el título del HUD (CNC 1, Autómata, Composición). Muévelas para que no choquen.
Pruébalo en el navegador, npm test y npm run build deben pasar. Commit "Correcciones de jugabilidad" y git push.
```

Resultado: la causa eran los filtros glow; se quitaron (GDD 18.17).

## Prompt 29 · Funcionó

*Parpadeo de la última transición (guía 5.7.3, punto 2) sin filtros.*

Fecha: 2026-11-16

```text
La guía (sección 5.7.3, punto 2) pide que la última transición recorrida parpadee en el grafo del HUD, y ahora no se ve. Arréglalo sin filtros glow (para no volver a poner lento el juego), solo con dibujo plano y tweens:
1. Cuando ocurre un evento en una máquina, en su grafo la flecha recorrida y su etiqueta se pintan de AMARILLO grueso y parpadean durante 3 segundos (unos 6 parpadeos), y el nodo de destino hace un pulso de tamaño. Después del parpadeo, el estado actual queda relleno fijo. Si mientras parpadea ocurre otro evento, el parpadeo nuevo reemplaza al anterior.
2. El botón que el jugador presionó destella en amarillo un momento al hacer clic.
3. En la planta, la máquina que cambió de estado muestra un destello amarillo breve en su contorno.
4. Funciona igual en el HUD de la CNC, del brazo y del AGV, y también con los eventos no controlables que pasan solos (llegar, fin_fresado, falla_husillo).
Anota en la sección 18 del GDD que el equipo decidió 3 s en lugar de los 0,5 s de la guía para que se note mejor al jugar y en la sustentación.
Pruébalo en el navegador, npm test y npm run build deben pasar. Commit "Parpadeo de transiciones" y git push.
```

Resultado: GDD 18.18.

## Prompt 30 · Reemplazado por el 31

*Una primera versión del pedido «que se sienta como un juego» (acciones con macros, atajos 1, 2 y Espacio). El equipo la cambió en el prompt 31:
las macros contradicen la guía (cada botón dispara un evento). Qué se hizo y qué se deshizo: GDD 18.19 (parcial) y 18.20.*

## Prompt 31 · Funcionó (con decisiones anotadas)

*Juego de coordinación y velocidad: controles paso a paso, entregas de metal y dificultad.*

Fecha: 2026-11-17

```text
El juego es de COORDINACIÓN Y VELOCIDAD: el jugador opera el brazo entre 2 CNC paso a paso, fresa, repara y atiende los AGV sin trabar la celda.
Quiero que se sienta como un videojuego y que sea DIFÍCIL: el público son adultos que juegan videojuegos.
REGLAS QUE NO SE TOCAN: autómatas, red de Petri, JSON de src/sed/, δ, supervisor, valores de puntaje del GDD §9, radar, inspector y posiciones del HUD del GDD §12. Cada botón y cada tecla dispara UN solo evento del autómata.
1. Quitar macros. 2. Panel de máquina en «Autómata» con segunda pestaña «Acciones»; Tab cambia. 3. Barra de control fija abajo al centro (brazo Z X A C D E V; CNC F y G con luz y progreso, «Reparar» en Falla; AGV Q y W y Controlador); 1, 2 y 4 solo velocidad.
4. AGV = entregas de metal sin cambiar la red (tarjeta "AGV 1 trae metal · 12 s", caja que baja a la mesa, textos nuevos; nada de «cliente» ni «pedido»).
5. Sensación de videojuego (cuenta 3, 2, 1, objetivo, feedback, textos flotantes, racha visual, sonido, estrellas y frase del jefe). 6. Ayuda justa (intro de 6 líneas, etiquetas, pistas solo en el tutorial, tooltip del radar). 7. Dificultad calibrada con scripts/balance.mjs: experto 0,8 s gana los 3 turnos con poco margen, bueno 1,2 s gana el 1 y el 2, lento 2 s gana el 1 justo y pierde el 2; 20 semillas; tabla en el GDD. 8. Cierre: npm test, build, recorrido del navegador, nada superpuesto. Commit "Controles paso a paso, entregas de metal y dificultad" y push.
```

Resultado: GDD 18.20, `docs/decisiones_por_confirmar.md` (filas 24 a 30) y `docs/pruebas.md`, literal j. Decisiones que el pedido no definía: las teclas
de pantalla completa (L), demostración (F2) y forzar falla (F3); a qué AGV se atribuye cada entrega; las estrellas.

## Prompt 32 · Funcionó

*Último pulido: razón de los botones bloqueados, Inspector ordenado, logros que se pueden tocar, jugadores y mejores puntajes, y revisión final de solapes.*

Fecha: 2026-11-17

```text
Contexto: RoboCell Tycoon 2.5D (Phaser 4 por CDN + Vite). Lee docs/GDD.md (§18 incluido) antes de empezar. Este es el ÚLTIMO pulido del juego.
REGLAS QUE NO SE TOCAN (lo exige la guía): autómatas, red de Petri, JSON de src/sed/, δ, supervisor, valores de puntaje del GDD §9, radar,
posiciones del HUD del GDD §12 y los controles paso a paso (un botón o tecla = un evento). Todo en español.
1. RAZÓN DE LOS BOTONES BLOQUEADOS (guía p. 20, punto 3): con el MOUSE sobre un botón rojo o gris (barra de control y panel de máquina), tooltip
   en 2 líneas: primero en palabras simples ("No puedes fresar: la pinza está abierta dentro de la CNC") y debajo la razón formal
   ("¬(CNC = Fresando ∧ Brazo = Mandril_Abierto)"). Con TECLA no sale ningún tooltip ni ventana: solo el temblor, el sonido y el −15 si es rojo.
   En táctil: mantener presionado 0,5 s muestra el tooltip.
2. INSPECTOR ORDENADO (tecla I): oculta la barra de control, las fichas, la caja del tutorial y sus flechas (vuelven al cerrar); usa toda la
   pantalla en 2 zonas sin solapes (arriba Pre, Post y A; abajo a la izquierda la ecuación de estado y a la derecha "Probar disparo"); letra
   legible a 960×540 (si no cabe, pestañas); si el tutorial pide abrir el Inspector, su texto va como una línea pequeña arriba.
3. LOGROS QUE SE PUEDEN TOCAR: en el botón "Logros" y en los resultados cada logro abre su ficha: nombre, qué significa, cómo se gana (en
   palabras simples) y si ya está ganado (con fecha) o bloqueado.
4. JUGADORES Y MEJORES PUNTAJES (local, sin servidor): nombre al entrar (máx. 16, sin vacío), recordar el último ("Jugador: Ana · Cambiar
   jugador"), logros y progreso por jugador, tabla "Mejores puntajes" (top 10: nombre, puntaje, turno y fecha) al terminar la partida
   (victoria, derrota o game over), localStorage con try/catch (si falla, el juego sigue sin guardar y sin errores) y "Borrar puntajes" con
   confirmación dentro del juego (sin alert ni confirm).
5. REVISIÓN FINAL DE SOLAPES en todas las escenas, con y sin tutorial, a 960×540 y en celular (360×640 y 844×390); capturas en
   docs/capturas/final_*.png.
6. CIERRE: npm test, npm run build, npm run pruebas y scripts/juego-navegador.mjs con los puntos 1 a 4; GDD §18 y PROMPTS.md; ZIP de entrega/;
   commit "Pulido final: tooltips, inspector, logros y puntajes" y push.
```

Resultado: GDD 18.21. Archivos nuevos: `src/escenas/ventanas.js` (ficha de logro, confirmación y campo del nombre), `src/escenas/mantener.js`
(mantener presionado con el reloj real), `scripts/solapes-navegador.mjs` (revisión de solapes con capturas `final_*`). Decisiones que el pedido
no definía: el Inspector cupo en una sola pestaña «Matrices» (no hizo falta «Ecuación» aparte); una partida ocupa una sola fila de la tabla
(reintentar la actualiza); «Borrar puntajes» conserva los logros; el guardado viejo (sin jugadores) pasa al jugador «Jugador»; con táctil, soltar
después de ver el tooltip no pulsa el botón. Arreglo aparte: `test/modelos.test.js` fallaba en Windows por los saltos de línea CRLF de Git (los
JSON no se tocaron).


# Fase 2 (Laboratorio 2): Cadenas de Markov y minería de procesos

**Agente usado: Claude Code (no Antigravity).** La guía del Laboratorio 2 está escrita para Antigravity, pero el equipo siguió
trabajando con Claude Code, como en la Fase 1. Las habilidades usan el mismo formato (`.agents/skills/<nombre>/SKILL.md`, que la guía
dice que también leen Claude Code, Codex, Cursor y Kiro). Los prompts de la guía se adaptaron a ese agente; el texto de cada uno se
copia tal como se envió. Trabajo en la rama `fase2`.

| N.º | Resultado | Qué pasó |
|---|---|---|
| 33 | Funcionó (con preguntas al equipo) | Secciones 5.2 a 5.6 de la guía: Python, habilidades, modelo, log, GDD, arte, entorno y base de la Fase 2 |
| 34 | Funcionó (con decisiones anotadas) | Secciones 5.7 a 5.11 y 5.13: mecánicas, telemetría, pulido, minería de procesos, pruebas y entrega, trabajando solo toda la noche |

## Prompt 33 · Funcionó (con preguntas al equipo)

*Fase 2, secciones 5.2 a 5.6: validación en Python, habilidades 4 y 5, `markov.md`, `log.md`, GDD 19, arte, entorno y base.*

Fecha: 2026-12-05

```text
Empezamos la FASE 2 de RoboCell Tycoon (Laboratorio 2: Cadenas de Markov y
Minería de Procesos). Lee COMPLETOS estos 4 PDF del docente antes de hacer nada:
C:\Users\braya\OneDrive\9. NOVENO SEMESTRE\MODELADO DISCRETO\CORTE 3\GUIAS MEJORA DEL JUEGO LAB 2\
 - Guia_Laboratorio2_SED_Phaser_Markov_ProcessMining.pdf (la guía; nuestra
   ficha es la D.2, página 36)
 - Lab2_Mineria_Procesos_Detalle_y_Revision.pdf (sección 3.2 y hallazgo H2)
 - Lab2_Mineria_Procesos_Notas_Estudiantes.pdf
 - Lab2_Mineria_Procesos_Proyectos.pdf
Usamos Claude Code en lugar de Antigravity (anótalo en PROMPTS.md).

REGLA DE ORO: la Fase 1 debe quedar intacta (autómatas, red de Petri, supervisor,
controles paso a paso, puntaje, tutorial). npm test debe seguir pasando.

En este prompt haz SOLO las secciones 5.2 a 5.6 de la guía (nada de mecánicas aún):

1. Rama: crea la rama fase2 desde main.
2. Sección 5.2 (Python): crea analisis/ con .venv, requirements.txt (numpy,
   pm4py, pandas, matplotlib, scipy) y markov_validacion.py que, con la P de la
   ficha D.2, verifique filas que suman 1, Chapman-Kolmogorov, clases y periodo,
   π, tiempos de retorno, la versión con Ruptura absorbente (t = 14,5;
   P(Ruptura en 10) = 0,3648 y en 20 = 0,8052) y guarde resultados_python.json y
   las figuras en analisis/salidas/. Los números deben coincidir con la ficha.
3. Diseño del log (5.2): caso = pieza (PZA-0001), actividades y modelo normativo
   de la ficha D.2, recursos CNC_1, CNC_2, Brazo, AGV_1, AGV_2, Inspector.
   OJO: en nuestro juego el AGV trae metal y no está ligado a una pieza, y no
   existen Inspeccionar ni Despachar. Propón cómo mapear cada actividad del log a
   lo que pasa en el juego SIN cambiar la red de Petri ni los autómatas, y
   pregúntame antes de decidir lo que no esté claro.
4. Sección 5.3: crea las 2 skills nuevas (ingeniero estocástico y analista de
   procesos) en .agents/skills/, actualiza docs/GDD.md y crea
   docs/modelo/markov.md y docs/log.md.
5. Sección 5.4: hoja de arte de la Fase 2 en docs/arte.md (estados de la
   herramienta con color e ícono, panel de Markov).
6. Sección 5.6 (prompt base): estructura vacía de src/sed/markov.js,
   src/telemetria/, escena PanelMarkov, contador k en el HUD, velocidad x8.
   CHOQUE DE TECLAS: la guía exige M = panel de Markov y E = exportar log. Mueve
   nuestro "silenciar" de M a N y "cerrar pinza" de E a S, y actualiza barra,
   tutorial, ayuda y GDD.
7. Hallazgo H2 (batería del AGV): NO la implementes; anótala como pendiente de
   decisión del docente en docs/decisiones_por_confirmar.md.

Al terminar: npm test, un commit por sección como dice la guía, push de la rama
fase2, y un resumen corto en español de lo que hiciste y lo que me preguntas.
```

Resultado: rama `fase2` con un commit por sección (5.2, 5.3, 5.4, 5.5 y 5.6). `analisis/markov_validacion.py` reproduce todos los
valores de la ficha D.2 (π, retorno 15,5, t = 14,5, 0,3648 y 0,8052) y falla si alguno no coincide. Habilidades
`ingeniero-estocastico` y `analista-procesos` con el texto exacto de la guía. `docs/modelo/markov.md`, `docs/log.md` (propuesta de
mapeo con preguntas abiertas), GDD sección 19, `docs/arte.md` sección 13 y `docs/decisiones_por_confirmar.md` («Fase 2», con el
hallazgo H2 pendiente del docente). Decisiones que el pedido no definía y que quedaron como preguntas: F2-1 a F2-9 de
`docs/decisiones_por_confirmar.md`.

## Prompt 34 · Funcionó (con decisiones anotadas)

*Fase 2, secciones 5.7 a 5.11 y 5.13: decisiones F2-1 a F2-9, mecánicas de Markov, registrador y exportación del log, pulido,
minería de procesos, pruebas, entrega y reporte. El agente trabajó solo, sin preguntar, y anotó cada decisión.*

Fecha: 2026-12-05 y 2026-12-06

```text
FASE 2 COMPLETA DE ROBOCELL TYCOON (rama fase2). Vas a trabajar SOLO toda la
noche: NO te detengas a preguntarme. Cuando algo no esté claro, toma la decisión
más fiel a la guía, anótala en docs/decisiones_por_confirmar.md y sigue.

Fuente de verdad (léela de nuevo si hace falta):
C:\Users\braya\OneDrive\9. NOVENO SEMESTRE\MODELADO DISCRETO\CORTE 3\GUIAS MEJORA DEL JUEGO LAB 2\
Guia_Laboratorio2_SED_Phaser_Markov_ProcessMining.pdf (secciones 5.7 a 5.11,
ficha D.2 en la página 36) y los otros 3 PDF de esa carpeta.

REGLAS FIJAS
- La Fase 1 queda intacta: autómatas, red de Petri original, supervisor,
  controles paso a paso (un botón o tecla = un evento), radar, inspector,
  tutorial y puntaje. Las pruebas de la Fase 1 deben seguir pasando.
- src/sed/ sin Phaser ni DOM. Ningún Math.random() en src/: todo con el
  generador con semilla.
- Todo en español. Un commit por sección de la guía. Push a fase2 tras cada commit.

A. DECISIONES (respuestas a F2-1 a F2-9; actualiza docs/log.md, GDD y decisiones)
1. Log: el caso es la PIEZA (ficha D.2), no hay log aparte del AGV. Cada entrega
   de metal deja un "chasis" en una cola FIFO de telemetría (no cambia la red).
   Al cargar una CNC, la pieza toma el chasis más antiguo y su traza empieza con
   Recibir_chasis y Transportar_AGV (Resource_ID AGV_1/AGV_2, tiempos reales).
   Sin chasis en cola, la pieza empieza en Cargar_CNC (desvío válido).
2. Inspeccionar (Inspector, 3 s) y Despachar (2 s) son pasos AUTOMÁTICOS tras
   Descargar_CNC, con una mesa de inspección y animación. Solo telemetría; la
   pieza cuenta para la meta al descargarse, como hoy.
3. Tras Ruptura la pieza va a retrabajo: la próxima carga de esa CNC la toma
   primero y se fresa de nuevo (Fresar repetido). Si la misma pieza sufre otra
   Ruptura: Desechar_pieza.
4. La cadena de cada CNC avanza 1 paso por fresado (1 paso = 1 ciclo de 10 s).
   Si el paso cae en Ruptura, se dispara falla_husillo por δ durante ese
   fresado. El contador k del HUD cuenta pasos de 10 s; acláralo en el GDD.
5. La cadena REEMPLAZA las fallas por porcentaje de los turnos. Rebalancea con
   scripts/balance.mjs (metas o AGV) para que siga siendo exigente pero
   ganable, y anótalo.
6. Pantalla completa pasa a K; L abre la lista del log.
7. Se acepta el reloj de simulación en lugar de Phaser.Time.TimerEvent;
   justifícalo en el informe.
8. Aceptados: aviso amarillo con P(Ruptura en 3 pasos) >= 0,50, +30/-10 por el
   cambio preventivo y los logros L7 a L10.

B. MECÁNICAS (guía 5.7.1 a 5.7.7, con cada criterio ☐ de la guía cumplido)
1. 5.7.1 markov.js completo: paso con semilla, π^(n) = π^(0)·P^n, P^n,
   estacionaria, clases y periodo, absorción (N, t, B), P estimada por conteos y
   chi-cuadrado. JSON en src/sed/modelos/markov/. Pruebas contra
   analisis/resultados_python.json (4 decimales).
2. 5.7.2 Cada CNC muestra el estado de su herramienta con el color e ícono de
   docs/arte.md. Ruptura dispara falla_husillo por δ (la consola HCTCR sigue
   siendo obligatoria). Cambio preventivo: botón en la barra de cada CNC y en su
   panel (elige teclas libres y anótalas), habilitado solo en Alerta_Vibracion:
   la herramienta pasa a Nueva al siguiente paso y no se pierde la pieza.
   Prueba: en 300 pasos los conteos se parecen a π.
3. 5.7.3 Panel de Markov (M), pestaña transitoria: π^(n) para el n que elija el
   jugador, mapa de calor de P^n con números legibles, comprobación en pantalla
   de P^(m+n) = P^m · P^n y el aviso amarillo del punto A8.
4. 5.7.4 Pestaña estacionaria: π, tiempos de retorno, clasificación, versión
   absorbente (t = 14,5), P estimada de la partida vs P teórica y chi-cuadrado.
   Haz el "dimensionamiento" que pide la guía para RoboCell (por ejemplo,
   herramientas de repuesto según π) y que la compra afecte los recursos de la
   Fase 1 como dice el criterio, SIN romper la red original ni sus pruebas.
5. 5.7.5 Registrador con las columnas que pide la guía (Case_ID único,
   Activity, Timestamp_Inicio, Timestamp_Fin, Resource_ID, Markov_State y la que
   falte para las 7), tiempos del reloj de simulación + FECHA_BASE_LOG.
6. 5.7.6 Botón y tecla E: descarga CSV y XES (IEEE 1849) desde el navegador,
   en Netlify y en el ZIP. Lista del log con L. Modo rápido: 300 casos cerrados
   con la semilla del GDD.
7. 5.7.7 HUD en las posiciones del GDD, 4 logros nuevos con aviso animado y
   pantalla de resultados con tiempo de ciclo y frecuencias.
8. 5.8 Pulido: ícono de vibración, glow en Alerta_Vibracion y chispas en
   Ruptura. Nada encimado (corre el script de solapes).
9. Tutorial: agrega pocos pasos cortos para el estado de la herramienta, el
   cambio preventivo, el panel M y exportar con E.

C. MINERÍA DE PROCESOS (guía 5.9, análisis principal: Conformance)
1. Script Node que use el mismo núcleo sin Phaser para generar el log BASE
   (300 casos, semilla del GDD) y el log MEJORADO (misma semilla, con cambio
   preventivo en Alerta_Vibracion), en CSV y XES, en analisis/logs/entrega/.
2. analisis/modelo_normativo.pnml: Workflow Net con el orden ideal de la ficha.
3. analisis/mineria.py (y mineria.ipynb si puedes): descubrimiento (Alpha,
   Heuristic, Inductive), conformidad (token replay: fitness y precisión;
   alineamientos con 3 casos desviados explicados), desempeño (cuello de
   botella, recurso más cargado, tiempo de ciclo) y mejora base vs mejorado con
   un número. Responde las preguntas guía de la ficha D.2 (porcentaje de piezas
   que repiten Fresar vs 6,45 %; desvíos por bloqueos AGV–robot). Figuras en
   analisis/salidas/ y resultados en analisis/salidas/mineria_resultados.json.
4. Graphviz: intenta instalarlo (winget install graphviz). Si no se puede, no
   te bloquees: guarda los modelos en PNML/texto y dibuja con matplotlib.

D. PRUEBAS Y ENTREGA (guía 5.10, 5.11 y 5.13)
1. Tabla de criterios de 5.10, log de 1000 pasos vs π, 3 trazas del CSV vs el
   historial del HUD, celular, fps y las pruebas de navegador existentes.
2. npm test, npm run build, npm run preview y genera
   entrega/Grupo2_RoboCell_Fase2.zip (contenido de dist/, index.html en la
   raíz, MÁXIMO 5 MB porque Moodle lo limita) con la descarga del log funcionando.
3. Actualiza README, PROMPTS.md (este prompt incluido), docs/GDD.md,
   docs/modelo/markov.md, docs/log.md y docs/informe.md con las tablas de 5.2,
   5.9 y 5.10 (postmortem 5.14 con "por completar" donde falte la opinión del
   equipo, sin inventar).
4. Si TODO pasa (pruebas, build y navegador), fusiona fase2 en main y haz push
   (Netlify se actualiza solo). Si algo crítico falla, NO fusiones.

E. AL TERMINAR
Escribe docs/REPORTE_FASE2.md: qué quedó hecho por sección de la guía (✅/❌),
números clave (π, fitness, precisión, cuello de botella, mejora), decisiones
tomadas solo, qué falta y qué debo revisar yo al despertar.
```

Resultado: un commit por sección de la guía en la rama `fase2` (5.7.1 a 5.7.7, 5.8, 5.9 y 5.10), con push tras cada uno. Cadena de
Markov por CNC con el panel M (cinco pestañas), cambio preventivo (Y y U), red de repuestos aparte, registrador del Event Log
(caso = pieza) con exportación CSV y XES (E), lista del log (L), modo rápido de 300 casos en el título, mapa de calor (H), 4
logros nuevos y columna de la Fase 2 en Resultados. Minería en `analisis/mineria.py` y `mineria.ipynb`: fitness 0,951 (tokens) y
0,945 (alineamientos), precisión 1,000, cuello de botella Descargar_CNC (el brazo), 6,67 % de piezas que repiten Fresar frente a
π_Ruptura = 6,45 %, y la mejora preventiva baja el retrabajo un 90 %. Graphviz no se pudo instalar (pide permisos de administrador):
las figuras se dibujaron con matplotlib. Decisiones F2-A1 a F2-A32 en `docs/decisiones_por_confirmar.md`; resumen y pendientes en
`docs/REPORTE_FASE2.md`.

## Prompt 35 · Funcionó (con decisiones anotadas)

*Modo juego y Modo análisis: dos vistas del mismo juego (tecla O). El Modo análisis muestra el HUD que exige la guía; el Modo juego
esconde la teoría. No cambian reglas, modelos, puntaje, controles ni el log.*

Fecha: 2026-12-06

```text
Objetivo: que RoboCell se sienta como un JUEGO sin perder nada de lo que exige
la guía. Agrega 2 modos de vista que se cambian con la tecla O y con un botón
siempre visible arriba ("Modo análisis (O)" / "Modo juego (O)").
NO cambies reglas, modelos (autómatas, red de Petri, Markov), puntaje, controles
ni el registro del log. Solo cambia qué se ve. Todo en español.

1. MODO JUEGO (por defecto al empezar una partida)
   - Se ve: la fábrica con sus animaciones, reloj y turno, puntaje y barra de
     meta, tarjetas de entregas de metal, barra de control, el ícono y color
     del estado de la herramienta sobre cada CNC, y las alertas.
   - El radar queda como un solo círculo de color (verde/amarillo/rojo) sin los
     cuadritos M0, M1... ni textos técnicos.
   - Las fichas siguen moviéndose sobre el mapa, pero se oculta el panel de
     fichas p1–p10 y el contador k.
   - Las alertas usan solo frases simples ("La herramienta de la CNC 1 vibra:
     cámbiala con <tecla>", "Fresar bloqueado: cierra la pinza"), sin fórmulas.
   - Menos texto encima del mapa: etiquetas solo al pasar el mouse, salvo
     CNC 1, CNC 2, Brazo y Mesa.

2. MODO ANÁLISIS (tecla O)
   - Se ve TODO lo que hay hoy, en las posiciones del GDD: panel de fichas
     p1–p10 con m/k, radar completo con M0, M1..., contador k, botones Markov y
     Log, alertas con la razón formal.
   - Las teclas M (panel de Markov), I (inspector), E (exportar) y L (lista del
     log) funcionan en LOS DOS modos; al usarlas desde Modo juego se abren normal.

3. TUTORIAL Y AYUDA
   - El tutorial empieza en Modo juego y al final tiene un paso corto: "Presiona
     O para ver la teoría (red de Petri, radar y Markov)".
   - La ayuda (?) y la intro "Cómo jugar" mencionan la tecla O.
   - Recuerda el último modo elegido por jugador (localStorage con try/catch).

4. REVISIÓN
   - Nada encimado en los dos modos a 960×540 y en celular (script de solapes).
   - En celular agrega el botón del modo también.
   - Actualiza los scripts de navegador para probar ambos modos.
   - npm test, npm run build, anota en docs/GDD.md (§18/§19) y en PROMPTS.md
     que el Modo análisis muestra el HUD que exige la guía, regenera el ZIP de
     la Fase 2, commit "Modo juego y modo analisis" y push a main.
```

Resultado: tecla **O** y botón «Modo análisis (O)» / «Modo juego (O)» bajo el radar (también en el celular). **El Modo análisis
muestra el HUD que exige la guía**, en las posiciones del GDD (§14, §18 y §19.6): fichas p1–p10 con m/k, radar completo con M0, M1…,
contador k, indicador y botones Markov y Log, Insp. y Red, rótulos y contadores del mapa, y alertas con la razón formal. El Modo
juego (por defecto) deja la fábrica, el reloj, el puntaje, las tarjetas, la barra de control, el ícono de la herramienta y las
alertas en frases simples; el radar es un solo círculo y los rótulos que no son CNC 1, CNC 2, Brazo y Mesa salen al pasar el mouse.
M, I, E y L funcionan en los dos modos. El tutorial empieza en Modo juego y su último paso dice «Presiona O para ver la teoría»;
la ayuda, la intro y la tabla de controles mencionan O; el último modo se guarda por jugador. `scripts/modos-navegador.mjs` juega el
mismo turno con el piloto en los dos modos y da el mismo puntaje, el mismo paso k y la misma secuencia del log. Sin solapes en los
dos modos a 960 × 540 y a 844 × 390. Detalle en `docs/GDD.md` §19.13; decisiones MV-1 a MV-7 en `docs/decisiones_por_confirmar.md`.

## Prompt 36 · Funcionó (con decisiones anotadas)

*Teclas en el orden de la pantalla: lo que está a la izquierda en la planta va a la izquierda en el teclado. No se mueven las teclas
de la guía ni cambian las reglas, los modelos, el puntaje o el log.*

Fecha: 2026-12-06

```text
Reordena las teclas para que sean cómodas y sigan el ORDEN DE LA PANTALLA (lo que
está a la izquierda en pantalla va a la izquierda en el teclado). En pantalla la
CNC 2 está a la izquierda y la CNC 1 a la derecha; el AGV 2 a la izquierda y el
AGV 1 a la derecha. Verifica esas posiciones en el código antes de asignar.

NO muevas las teclas que exige la guía: 1, 2, 4, 8, P, I, M, E, L, F1, Esc, y
H C T R + Enter dentro de la consola de reparación. No cambies reglas, modelos,
puntaje ni el log. Cada tecla sigue disparando UN solo evento.

Nueva distribución:
- Fila de arriba: Q = atender AGV 2, W = atender AGV 1, E = exportar (guía),
  R = abrir la consola de la CNC que esté en Falla (si hay 2, la de la
  izquierda primero; dentro de la consola R sigue siendo "reset").
- Fila del medio: A = abrir pinza, S = cerrar pinza, D = meter o sacar según
  el estado (dispara cargar si la CNC está Libre o descargar si está
  Terminado; nunca están las dos habilitadas a la vez, así que sigue siendo un
  solo evento), F = fresar CNC 2, G = fresar CNC 1.
- Fila de abajo: Z = ir a CNC 2, X = ir a CNC 1, C = volver a reposo,
  V = cambio preventivo de la herramienta (de la CNC frente a la que está el
  brazo; si el brazo está en reposo, la que esté en Alerta_Vibracion, izquierda
  primero).
- Espacio = pausa (además de P). O = cambiar de modo. N = silenciar.
  K = pantalla completa.
- En la barra de control, ordena los botones también de izquierda a derecha
  como en pantalla (CNC 2 antes que CNC 1, AGV 2 antes que AGV 1) y muestra la
  tecla en cada botón.

Actualiza: barra de control, tooltips, tutorial, ayuda (?), "Cómo jugar",
controles en el GDD y README. Agrega en la ayuda un dibujo simple del teclado
con las 3 filas. Corre npm test y los scripts de navegador (tutorial, solapes,
teclas al azar), regenera el ZIP de la Fase 2, commit "Teclas en orden de
pantalla" y push.
```

Resultado: posiciones verificadas en el código (CNC 2 en x = 352 y CNC 1 en x = 480; AGV 2 en x 512–544 y AGV 1 en x 608–736) y
nueva distribución Q W E R · A S D F G · Z X C V, más Espacio (pausa), O, N y K. D elige «Meter bloque» o «Sacar pieza» según la CNC
(un solo evento: nunca están los dos habilitados, comprobado con 300 s del piloto); V cambia la herramienta de la CNC que atiende el
brazo o, en reposo, la que vibra (CNC 2 primero); R abre la consola de la CNC en Falla (CNC 2 primero). La vista de la red de Petri
pasó de R a **B** (decisión TK-1). La barra va de izquierda a derecha como la pantalla, con un solo botón «Meter / Sacar», y cada
botón muestra su tecla. La ayuda (?) tiene un dibujo del teclado con las 3 filas. El tutorial toma las teclas de
`src/sed/controles.js`. Pruebas: `npm test` (230, con `test/teclas.test.js`), `juego-navegador` (teclas reales y el tutorial
completo), solapes en 960 × 540 y en el celular, teclas al azar (juego, tutorial y flujos) y modos: sin fallas; el turno del piloto da
el mismo puntaje y el mismo log que antes. Detalle en `docs/GDD.md` §19.14; decisiones TK-1 a TK-6 en
`docs/decisiones_por_confirmar.md`.

## Prompt 37 · Funcionó (con decisiones anotadas)

*Vida de videojuego: portada con la fábrica y el logo, la Ing. Rocío (historia, misiones, frases en la partida y resultados),
música sintetizada y pantalla final, sin cambiar reglas, modelos, puntaje, controles ni el log.*

Fecha: 2026-12-06

```text
Objetivo: darle VIDA de videojuego a RoboCell sin cambiar reglas, modelos
(autómatas, red de Petri, Markov), puntaje, controles ni el log. Todo en español.

IMÁGENES (ya están en public/img/, generadas con IA por el equipo, estilo
caricatura retro):
- fondo_inicio.webp (1920×1081): fábrica isométrica para la pantalla de título.
- rocio_feliz.webp y rocio_preocupada.webp (768×702): la jefa de planta,
  "Ing. Rocío", para los diálogos.
Cárgalas con rutas relativas (base './') para que funcionen en Netlify y en el
ZIP. Úsalas SOLO en título, historia, misiones, diálogos y resultados; la
partida sigue dibujada en código. Si una imagen no carga, el juego sigue sin ella.
Anota en GDD, README y créditos: "Imágenes de título y personaje generadas con IA".

1. PANTALLA DE TÍTULO
   - fondo_inicio.webp a pantalla completa con un leve zoom lento, partículas
     de chispas y luces que parpadean encima.
   - Logo "ROBOCELL TYCOON" grande, en el espacio libre de arriba, con brillo y
     un leve rebote, en el mismo estilo caricatura (contorno grueso oscuro,
     amarillo y naranja). Texto parpadeante "Presiona cualquier tecla".
   - Luego: nombre del jugador, mejores puntajes y botones Jugar, Tutorial,
     Controles y Créditos (Brian Acevedo, Brayan Amado, Manuel Carvajal ·
     Modelado y Simulación de SED · Universidad de Pamplona · 2026).

2. HISTORIA DE INTRODUCCIÓN (solo la primera vez por jugador; luego un botón
   "Ver historia"; Espacio o clic avanza, Esc salta)
   - Rocío entra deslizándose desde un lado, con cuadro de diálogo y texto
     letra por letra con un sonido suave. Cambia entre feliz y preocupada según
     la frase. Usa el nombre del jugador:
     (feliz) "¡Bienvenido, <nombre>! Hoy eres el jefe de turno de la celda RoboCell."
     (feliz) "Tenemos 2 CNC y un solo brazo robot. Tú decides cada movimiento."
     (preocupada) "Los AGV traen metal… pero si los mandas mal, la celda se traba."
     (preocupada) "Y ojo con las herramientas: se gastan y pueden romperse."
     (feliz) "¿Listo? ¡A producir!"

3. MISIÓN ANTES DE CADA TURNO
   - Tarjeta animada con la hora ("06:00 · Turno de la mañana", "14:00 · Turno
     de la tarde", "22:00 · Turno de la noche"), la meta y una frase corta de
     Rocío sobre el reto del turno. Luego la cuenta 3, 2, 1, ¡Ya! que ya existe.

4. DURANTE LA PARTIDA (solo en Modo juego, nunca en Modo análisis)
   - Rocío aparece pequeña en una esquina libre con frases cortas en momentos
     clave: primera pieza (feliz), herramienta en Alerta_Vibracion
     (preocupada), deadlock evitado (feliz), últimos 30 s (preocupada).
     Máximo una cada 20 s, 3 s en pantalla, sin tapar HUD, botones ni alertas.
   - Música de fondo sintetizada con Web Audio (loop sencillo tipo retro), más
     rápida en los últimos 30 s. Se silencia con N junto con todo lo demás.

5. FIN DE TURNO
   - Victoria: confeti, estrellas que aparecen una por una con sonido, y Rocío
     feliz felicitando.
   - Derrota: Rocío preocupada con un consejo según lo que más falló (entregas
     vencidas, fallas, bloqueos o herramientas rotas).
   - Al ganar el turno 3: pantalla final "¡Turno completo!" con los créditos.

6. CIERRE
   Todo se puede saltar con Esc. Mantén ~60 fps. Nada encimado a 960×540 ni en
   celular. Actualiza tutorial, GDD (§18/§19), arte.md y PROMPTS.md. npm test,
   scripts de navegador, regenera el ZIP de la Fase 2 (comprueba que incluye
   img/ y pesa menos de 5 MB), commit "Vida de videojuego" y push.
```

Resultado: las 3 imágenes se cargan en `Arranque` con rutas relativas (`img/…`) y, si alguna falla, el juego sigue (fondo liso y
Rocío dibujada con formas; probado bloqueando las imágenes). El título empieza con una portada (fábrica con zoom lento, chispas, luces
que parpadean, logo «ROBOCELL TYCOON» caricatura con brillo y rebote, y «Presiona cualquier tecla»); luego el menú con el jugador,
los mejores puntajes y Jugar, Tutorial, Controles, Créditos, Logros, Ver historia y Generar log. La historia de 5 frases (letra por
letra, con voz suave y cambio de cara) sale la primera vez de cada jugador. Cada turno abre con una tarjeta de misión (06:00, 14:00 o
22:00, meta y una frase de Rocío) antes de la cuenta. En Modo juego Rocío habla en los 4 momentos clave (como máximo una frase cada 20 s,
3 s en pantalla, abajo a la izquierda) y suena una música retro que acelera en los últimos 30 s y se calla con N. Los resultados
traen confeti y estrellas con sonido al ganar y el consejo de Rocío al perder; tras el turno 3, la pantalla final «¡Turno completo!»
con los créditos. Todo se salta con Esc. Pruebas: `npm test` (240, con `test/vida.test.js`), `scripts/vida-navegador.mjs` (recorrido
completo con teclas reales), solapes en 960 × 540 y en el celular, y los scripts de juego, teclas al azar, modos y celular. Detalle
en `docs/GDD.md` §19.15 y `docs/arte.md` §14; decisiones VJ-1 a VJ-10 en `docs/decisiones_por_confirmar.md`.

## Prompt 38 · Funcionó (con decisiones anotadas)

*Juego más claro: menú de 3 botones como el mockup, «Cómo jugar» con «Tu fábrica», nombres sencillos en Modo juego, presentación de
la fábrica en el tutorial y etiqueta al pasar el mouse, sin cambiar reglas, modelos, puntaje, teclas ni el log.*

Fecha: 2026-12-06

```text
Rediseño para que RoboCell se vea y se entienda como VIDEOJUEGO, siguiendo los
mockups adjuntos (mockup_menu.png, mockup_tu_fabrica.png, mockup_como_jugar.png).
No cambies reglas, modelos (autómatas, red de Petri, Markov), puntaje, teclas ni
el log. Todo en español. Estilo: caricatura retro como fondo_inicio.webp
(contornos gruesos #1a1206, sombras abajo, amarillo #ffc12e y naranja), botones
que se agrandan y brillan con mouse o flechas/W-S + Enter, con sonido, y táctil.

A. NOMBRES SENCILLOS PARA EL JUGADOR
- En Modo juego, en todos los textos del jugador (barra, tooltips, alertas,
  Rocío, tutorial, resultados): Fresadora (CNC), Brazo robot, Carrito (AGV),
  Mesa, Herramienta. La sigla va en pequeño solo la primera vez en cada pantalla.
  Estados de la herramienta para el jugador: Nueva, Gastada, Vibra, Rota.
- En Modo análisis (O), en el panel de máquina (pestaña Autómata), Markov,
  inspector y el log se mantienen los nombres técnicos (CNC, AGV,
  Desgaste_Medio, Alerta_Vibracion, Ruptura...). El log NO cambia.

B. MENÚ PRINCIPAL (mockup_menu.png)
1. Sin paneles oscuros: fondo_inicio.webp completo y con vida (zoom lento,
   chispas, luces) con un degradado suave en los bordes.
2. Logo arriba al centro. Solo 3 botones centrados: "▶ JUGAR" (el más grande,
   verde, pulso suave), "TUTORIAL" (azul) y "MÁS ▾" (naranja) con submenú:
   Controles, Logros, Mejores puntajes, Créditos, Ver historia, Generar log
   (300 casos). Esc vuelve.
3. "👤 <nombre> ▾" pequeño arriba a la derecha para cambiar de jugador.
4. Insignia "🏆 Récord: <mejor>" abajo a la izquierda. Tabla top 10 y "Borrar
   puntajes" solo en MÁS → Mejores puntajes.
5. Rocío feliz en MARCO CIRCULAR dorado abajo a la derecha (su imagen tiene
   fondo oscuro) con globo a su izquierda "¡Hola, <nombre>! ¿Listo para el
   turno?", sin tapar MÁS.
6. Quita la línea de atajos del menú.
7. BUG: "Tu mejor puntaje" dice 100 pero la tabla muestra -175 como el mejor.
   Récord y tabla del mismo dato; el tutorial NO cuenta para los puntajes.

C. CÓMO JUGAR (botón ? y antes del turno 1), 3 pestañas
- Placa "CÓMO JUGAR" / "¿QUÉ HAY EN TU FÁBRICA?" arriba, panel con borde
  dorado y la fábrica desenfocada detrás. Botón "Siguiente ▶" entre pestañas.
1. "1 · Tu fábrica" (mockup_tu_fabrica.png): 4 tarjetas con un RECORTE de
   fondo_inicio.webp de cada máquina (fresadora, brazo, carrito, mesa) y una
   frase sencilla; debajo una franja morada "Herramienta: se gasta con cada
   pieza; si vibra, cámbiala con V" con las 4 etiquetas de colores Nueva,
   Gastada, Vibra, Rota. Rocío: "¡Conoce tu equipo antes de empezar!".
2. "2 · Misión y teclas" (mockup_como_jugar.png): 4 tarjetas con ícono (meta,
   brazo, si algo falla R + HCTCR, carritos de a uno), teclado de 3 filas
   coloreado por grupo (brazo naranja A S D Z X C, fresadoras verde F G,
   carritos azul Q W, herramienta morado V, sistema gris E R) con leyenda,
   "Una pieza: Z → A → D → S → C → F", línea "Espacio pausa · 1 2 4 8
   velocidad · O ver la teoría · Esc cerrar" y botón grande "¡A JUGAR!".
3. "3 · Colores y teoría": lo técnico (verde/gris/rojo del supervisor, radar,
   red de Petri, Markov M, inspector I, log E/L, calor H, red B).
- Ningún texto se sale de su tecla o tarjeta.

D. TUTORIAL: PRESENTACIÓN DE LA FÁBRICA
Al empezar el tutorial, la cámara se acerca a cada máquina en orden (fresadora
2, fresadora 1, brazo, mesa, carritos) con un resaltado y Rocío la presenta en
una frase ("Esta es una fresadora: aquí se hace la pieza"). Espacio avanza,
Esc salta.

E. AL PASAR EL MOUSE POR UNA MÁQUINA (Modo juego)
Etiqueta corta con el nombre sencillo y qué hace, por ejemplo "Fresadora 2 ·
corta el metal · herramienta: Gastada". Con teclas no sale nada (velocidad).

F. CIERRE
Nada encimado a 960×540 ni en celular. npm test, scripts de navegador
(actualiza coordenadas y textos), regenera el ZIP de la Fase 2, anota en GDD y
PROMPTS.md, commit "Juego mas claro: menu, fabrica y tutorial" y push.
```

Resultado:

- **A.** `src/nombres.js` (sin Phaser) convierte los textos al dibujarlos: Fresadora 1 / 2, Brazo robot, Carrito 1 / 2, Mesa y Nueva,
  Gastada, Vibra, Rota, con la sigla solo la primera vez en cada pantalla. Cubre la barra («Ir a Fresadora 2», «Fresar 2» con
  «FRESADORA 2» encima, «Atender Carrito 1»), tooltips, alertas, entregas («¡Carrito 1!»), mapa, panel de máquina («Fresadora 1
  (CNC)»), Rocío, misión, historia, tutorial y resultados. Modo análisis, Markov, inspector y log siguen técnicos: el núcleo y la
  telemetría no importan los nombres sencillos (se prueba).
- **B.** Menú como el mockup: fondo completo con degradado en los bordes, logo, ▶ JUGAR (verde, con pulso), TUTORIAL y MÁS ▾ con su
  submenú (y «◀ Volver»), «👤 nombre ▾», «🏆 Récord» y Rocío en marco circular dorado con su saludo, sin tapar MÁS. Flechas o W S y
  Enter mueven el foco (el botón crece, brilla y suena); Esc vuelve. **Bug del récord:** el dato viejo empezaba en 0 y solo subía;
  ahora el récord sale de la misma tabla (−175 en el caso del pedido) y el tutorial no se registra.
- **C.** «Cómo jugar» en 3 pestañas con la fábrica desenfocada detrás: Tu fábrica (4 recortes de `fondo_inicio.webp`, franja morada de
  la herramienta, Rocío), Misión y teclas (4 tarjetas, teclado de 3 filas por colores con leyenda, «Una pieza», atajos y ¡A JUGAR!) y
  Colores y teoría. Los rótulos se achican hasta caber en su tecla.
- **D.** Presentación de la fábrica al empezar el tutorial (Fresadora 2, Fresadora 1, Brazo robot, Mesa, Carritos) con zoom, aro
  dorado y una frase de Rocío; Espacio, Enter o clic avanza y Esc salta. El reloj espera y la vista vuelve sola.
- **E.** En Modo juego, al pasar el mouse por una máquina, etiqueta amarilla sobre ella: «Fresadora 2 · corta el metal · herramienta:
  Gastada». Con teclas no sale; en Modo análisis queda la frase de siempre.
- **Arreglo encontrado al probar:** Enter en «MÁS» abría el submenú y esa misma pulsación elegía «Controles». Ahora cada tecla la
  atiende un solo menú.
- **Pruebas:** `npm test` 251 de 251 (nuevo `test/claro.test.js`), `claro-navegador.mjs` 44 de 44 (nuevo), `solapes-navegador.mjs`
  131 de 131, `juego-navegador.mjs` 97 bien, `vida-navegador.mjs` 38 de 38, `modos-navegador.mjs` 38 de 38, `markov-navegador.mjs`
  32 de 32, `movil-navegador.mjs` 67 bien y `azar-navegador.mjs` (juego y tutorial) sin errores ni atascos. Costo por cuadro: 0,18 ms
  (0,81 ms con el panel abierto).

Decisiones (CJ-1 a CJ-10 en `docs/decisiones_por_confirmar.md`):

- **«Una pieza» sin la C:** el mockup dice Z → A → D → S → C → F, pero tras cerrar la pinza (S) el brazo vuelve solo, así que la C
  quedaría gris. Se muestra **Z → A → D → S → F**, que se ejecuta en el modelo en las pruebas.
- Los atajos del menú siguen funcionando aunque ya no se listan; el submenú lleva «◀ Volver» para el celular.
- El panel de máquina corre sus pestañas a la derecha (x 150) para que quepa «Fresadora 1 (CNC)».
- Las entregas dicen «¡Carrito 1!» o «Carrito 2 viene» porque «Carrito 1 trae metal · 12 s» no cabe en la tarjeta.

## Prompt 39 · Funcionó (con decisiones anotadas)

*Partida estilo juego: sprites de las máquinas generados con IA, piso de fábrica, burbujas, barra de teclas caricatura, HUD en
paneles redondeados y Rocío en su marco dorado, sin cambiar reglas, modelos, puntaje, teclas ni el log.*

Fecha: 2026-12-06

```text
Objetivo: que la PARTIDA se vea como videojuego, en el mismo estilo caricatura
retro del menú. No cambies reglas, modelos (autómatas, red de Petri, Markov),
puntaje, teclas ni el log. Todo en español.

REFERENCIA VISUAL: ABRE Y MIRA la imagen docs/mockups/mockup_partida.png antes
de empezar y úsala como guía: sprites con sombra, etiquetas oscuras con nombre
sencillo bajo cada máquina, burbujas blancas con contorno grueso arriba,
franjas de seguridad alrededor del brazo, ruta punteada amarilla de los
carritos, HUD redondeado y barra de teclas de colores centrada abajo. (En
docs/mockups/ también están los ejemplos del menú y de Cómo jugar, por si sirven
para mantener el mismo estilo.)

SPRITES NUEVOS (en public/img/, generados con IA, fondo transparente):
fresadora.webp, brazo.webp, carrito.webp, mesa.webp. Cárgalos con rutas
relativas. Si alguno no carga, se usa el dibujo en código de hoy.

1. MÁQUINAS CON SPRITES
   - Reemplaza las cajas grises por los sprites, a escala de la rejilla
     isométrica, con sombra y el orden de profundidad correcto. La fresadora
     mira a la izquierda: usa flipX donde haga falta para que las 2 miren
     hacia el brazo.
   - Los estados se dibujan ENCIMA con código, no con otras imágenes: color de
     la torre de luz de la fresadora (verde Libre/Fresando, amarillo
     Cargado/Terminado, rojo Falla), brillo en la ventana y chispas al fresar,
     humo y parpadeo rojo en Falla, glow amarillo en Alerta_Vibracion.
   - El brazo rota o se inclina hacia la fresadora que atiende (tween), y la
     pinza se dibuja abierta o cerrada encima según el estado.
   - Carritos: el sprite viaja por la ruta girando según la dirección; la caja
     de metal se oculta cuando la descargan.
   - Etiqueta oscura con el nombre sencillo bajo cada máquina (Fresadora 1,
     Fresadora 2, Brazo, Mesa, Carrito 1, Carrito 2).
   - Selección: contorno brillante amarillo al pasar el mouse o seleccionar.

2. PISO DE FÁBRICA
   Baldosas con textura y bordes, franjas amarillas y negras de seguridad
   alrededor del brazo y de cada fresadora, la ruta de los carritos punteada
   en amarillo con flechas animadas, borde amarillo de la planta y algo de luz
   cálida. Acerca un poco la cámara para que no sobre piso vacío, sin cortar
   nada.

3. BURBUJAS EN VEZ DE CÍRCULOS
   Cambia los íconos de círculos amarillos (◎) por burbujas blancas con
   contorno grueso sobre cada máquina, con un ícono y texto corto de lo que
   pasa o necesita: "Falta bloque", "Fresando" con barra de progreso, "Pieza
   lista", "¡Dañada! R", "Vibra: V", "Espera robot" o "Espera mesa". En Modo
   análisis se mantienen los textos técnicos.

4. BARRA DE CONTROL TIPO TECLAS (centrada abajo)
   Botones con forma de tecla caricatura (contorno grueso, sombra abajo, se
   hunden al pulsar), coloreados por grupo: brazo naranja, fresadoras verde,
   carritos azul, herramienta morado, sistema gris. Grises cuando no se pueden
   usar, rojo cuando el supervisor bloquea. Tecla visible en la esquina de
   cada botón.

5. HUD SUPERIOR
   Paneles redondeados con contorno grueso y sombra, como el menú; íconos en
   vez de palabras donde se pueda (⏸, 🔊, ?, ⛶), turno con la hora del día,
   tiempo como reloj, puntaje con estrella, barra de piezas con brillo, radar
   como una luz y el botón "Análisis (O)".

6. ROCÍO
   Sus frases durante la partida salen en el marco circular dorado abajo a la
   izquierda con su globo, sin tapar la barra de teclas.

7. CIERRE
   ~60 fps (mide ms por cuadro). Nada encimado a 960×540 ni en celular, en
   Modo juego y Modo análisis. Las pruebas de la Fase 1 y 2 deben seguir
   pasando (el modelo no cambia). Actualiza arte.md, GDD y PROMPTS.md (sprites
   generados con IA), regenera el ZIP de la Fase 2 (menos de 5 MB), commit
   "Partida estilo juego" y push.
```

Resultado:

- **Sprites generados con IA** (`public/img/fresadora.webp`, `brazo.webp`, `carrito.webp`, `mesa.webp`, 30–42 KB cada uno), cargados
  con rutas relativas desde `src/arte/sprites.js`; sin imagen, cada máquina usa su dibujo en código. Los estados se dibujan encima:
  torre de luz, ventana que brilla, chispas, humo y parpadeo rojo en Falla, halo amarillo en Alerta_Vibracion. El brazo se parte en
  base y brazo, gira hacia la fresadora que atiende o la mesa, y su pinza de dos dedos se abre y cierra en código. El carrito se voltea
  según su dirección y su caja vuela a la mesa al descargar. Etiquetas oscuras con el nombre sencillo y contorno amarillo al pasar el
  mouse o seleccionar.
- **Piso:** baldosas con bisel, franjas de seguridad alrededor del brazo y de cada fresadora, ruta punteada amarilla con flechas que
  avanzan, borde amarillo y luz cálida; zoom inicial 1,1.
- **Burbujas** (`src/burbujas.js`, sin Phaser, solo lee la Celda): «Falta bloque», «Fresando» con barra, «Pieza lista», «¡Dañada! R»,
  «Vibra: V», «Espera robot», «Espera mesa», «En camino»… En Modo análisis quedan los íconos técnicos.
- **Barra de teclas** centrada abajo (`src/escenas/teclaJuego.js`): teclas caricatura que se hunden, por grupo de color, grises si no
  se pueden usar, rojas si el supervisor bloquea, con la letra en la esquina.
- **HUD de arriba:** paneles redondeados, «TURNO 1 · 06:10», «⏱ 2:53», ⏸ 🔊 ? ⛶ x1–x8, ★ puntaje, barra de piezas con brillo, radar
  como una luz y «Modo análisis (O)» fijo arriba a la derecha. **Rocío** habla abajo a la izquierda en su marco dorado con su globo.
- **Modo análisis:** las teclas Markov, Log, Insp. y Red pasaron al borde izquierdo porque el panel de Markov las tapaba en el celular.
- **Arreglos encontrados al probar:** Rocío en la partida no recordaba su ánimo; la vista no volvía exacta tras la presentación
  (`sy` −27,99999); la prueba de Markov dejaba la herramienta forzada en Alerta_Vibracion y la chi-cuadrado contaba una transición
  imposible (el modelo no cambió).
- **Pruebas** (navegador una por una, por falta de memoria del equipo): `npm test` 257 de 257 (nueva `test/partida.test.js`),
  `npm run pruebas` 68 comparaciones sin diferencias y 16 de 16 criterios, `solapes` 131 de 131, `juego` 97 bien, `claro` 44 de 44,
  `vida` 38 de 38, `modos` 38 de 38, `movil` 67 bien, `azar juego` sin errores ni atascos, `azar tutorial` sin errores (un «QUIETO» en
  el game over por pocas acciones al azar; el botón funciona), `markov` 31 de 32: **pendiente** la comparación de fps con el panel
  abierto, que falló con el Edge sin ventana a 1 fps (en ms de CPU el panel suma ~1 ms; en la corrida anterior pasó). Costo por
  cuadro: 0,27 ms en la partida, 0,40 ms con una falla.

Decisiones (PJ-1 a PJ-9 en `docs/decisiones_por_confirmar.md`):

- **La Fresadora 1 se voltea** (no la 2): en el sprite la ventana mira al frente-derecha; así las dos miran al brazo.
- **El brazo se parte en base y brazo** para poder girarlo hacia cada fresadora; la pinza se borra de la imagen y se dibuja en código.
- **Contorno amarillo como textura** hecha una vez, no como filtro de brillo (los filtros costaban varios ms por cuadro).
- **Hora del día:** cada turno es una jornada de 8 h desde las 06:00 (14:00, 22:00), escalada a la duración real del turno.
- **Botón del modo fijo** arriba a la derecha; las fichas y las alertas suben sobre la barra de teclas.
- Se versionan los sprites (`public/img/*.webp`, generados con IA) y `docs/mockups/` (revierte CJ-11); los mockups siguen fuera del ZIP.


## Prompt 40 · Funcionó (con decisiones anotadas; 1 prueba de navegador pendiente por memoria)

*Brazo animado de verdad (dibujado con código y ligado a los eventos del autómata) y panel lateral del autómata con el diagrama
ordenado, sin cambiar reglas, modelos, puntaje, teclas ni el log.*

Fecha: 2026-12-07

```text
Dos mejoras visuales. No cambies reglas, modelos (autómatas, red de Petri, Markov), puntaje, teclas ni el log. Todo en español.

1. BRAZO ANIMADO DE VERDAD
Hoy el brazo es un sprite fijo: no gira, no se estira y la pinza no cambia.
- Usa de brazo.webp SOLO la base (la parte con franjas negras y amarillas, recortada) y dibuja con código, en el MISMO estilo caricatura del sprite (naranja #ff8a1f con sombra más oscura, contorno negro grueso, articulaciones circulares grises), el brazo articulado: hombro, codo y pinza de 2 dedos.
- Animaciones con tweens ligadas a los eventos reales del autómata: mover/llegar: gira la base y estira los segmentos hasta la puerta de la fresadora destino (Ir a CNC 2 o CNC 1); abrir/cerrar_mandril: los dedos se abren o se cierran; cargar: un bloque gris viaja en la pinza hacia adentro de la fresadora; descargar: la pieza terminada sale en la pinza; volver (Reposo): se recoge a su posición inicial. Durante Moviendo, el movimiento dura lo que dura en el reloj de simulación (respeta pausa y velocidades).
- Que nunca atraviese ni tape la etiqueta de la fresadora, y que el orden de profundidad sea correcto.
- Quita los restos de los íconos viejos (círculos ◎ y el ícono amarillo junto al brazo) si todavía aparecen en Modo juego.

2. PANEL DEL AUTÓMATA (clic en una máquina)
- Que sea un PANEL LATERAL a la derecha (unos 36 % del ancho, alto completo bajo el HUD), que entra deslizándose. Mientras está abierto, la cámara del juego se corre a la izquierda para que la fábrica se siga viendo completa y no quede nada importante debajo del panel. Esc, X o clic fuera lo cierra y la cámara vuelve.
- Mismo estilo caricatura del menú: borde dorado grueso, título en placa amarilla con el nombre sencillo y el técnico ("Brazo robot · Brazo"), pestañas Autómata / Acciones / Composición.
- Diagrama ORDENADO: estados en una distribución por capas de izquierda a derecha (igual de lógica que el .jff), nodos grandes redondeados con el nombre DENTRO o debajo sin cruzarse con flechas, flechas curvas que no se enciman, etiqueta de cada evento sobre un fondito oscuro para que se lea, estado inicial con flecha de entrada, estados marcados con doble borde, estado actual con glow verde, eventos no controlables con línea punteada. Comprueba que ninguna etiqueta toque a otra ni a un nodo.
- Debajo, los botones de eventos como teclas de colores (verde se puede, gris no, rojo bloqueado con razón al pasar el mouse) y el historial compacto de los últimos eventos.
- Lo mismo para fresadoras y carritos. En celular el panel ocupa la parte de abajo en vez del lado.

3. CIERRE
Nada encimado a 960×540 ni en celular. npm test (las pruebas de la Fase 1 y 2 deben seguir pasando), corre los scripts de navegador UNO POR UNO para no quedarte sin memoria, regenera el ZIP de la Fase 2, actualiza arte.md, GDD y PROMPTS.md, commit "Brazo animado y panel lateral" y push.
```

Referencia visual que dejó el equipo: `docs/mockups/mockup_panel_lateral.png`.

Resultado:

- **Brazo** (`src/arte/brazoPose.js`, `src/entidades/EntidadBrazo.js`): de `brazo.webp` queda solo la base; torreta, hombro, codo,
  antebrazo telescópico y pinza de 2 dedos se dibujan con código (naranja `#ff8a1f`, sombra `#c65f08`, contorno negro, articulaciones
  grises). `mover` gira y estira el brazo hasta la puerta de la fresadora en los 2 s de Moviendo del reloj de simulación (pausa y
  x1–x8 respetadas); abrir y cerrar mueven los dedos; `cargar` lleva un bloque gris en la pinza hasta dentro; `descargar` saca la
  pieza dorada de la ventana; la vuelta a Reposo lo recoge y suelta la pieza hacia «Piezas terminadas». La etiqueta de la Fresadora 1
  pasó a su derecha para que el brazo nunca la toque. En Modo juego ya no se dibujan las fichas ni los círculos de la red.
- **Panel lateral** (`src/escenas/HUDMaquina.js`, `src/diagrama.js`): x 606–952, y 60–486, entra deslizándose y la cámara de la
  planta se corre para dejar la fábrica completa a su izquierda (Esc, X o clic en el piso lo cierran y la cámara vuelve). Placa
  amarilla, X roja, pestañas, diagrama por capas con etiquetas sobre fondo oscuro que no tocan nada (medidas reales en el navegador),
  inicial, marcados, actual con glow verde y no controlables punteadas, teclas de eventos y el historial con la palabra observada.
  En el celular el panel va abajo, a todo el ancho.
- **Pruebas** (navegador una por una): `npm test` 271 de 271 (nueva `test/diagrama.test.js`), `npm run pruebas` 68 comparaciones sin
  diferencias y 16 de 16 criterios, `brazo` 39 de 39 (nuevo), `solapes` 131 de 131, `claro` 44 de 44, `vida` 38 de 38 (en la segunda
  corrida), `modos` 38 de 38, `movil` 67 bien, `azar juego` y `azar tutorial` sin errores ni atascos, `markov` 31 de 32 (la
  comparación de fps de siempre, con el Edge a 1–2 fps). **Pendiente:** `juego` fue detenida por falta de memoria del equipo tras 11
  comprobaciones bien; no se volvió a lanzar (se corrió aparte en el Prompt 41: 97 de 97).
- **Arreglos encontrados al probar:** el medidor de textos no contaba el relleno del fondito de las etiquetas; la cámara guardaba un
  punto a medio camino al reabrir el panel; la placa y la X tapaban «quedan 146 s» del HUD de arriba.

Decisiones (BP-1 a BP-9 en `docs/decisiones_por_confirmar.md`):

- Del sprite del brazo queda solo la base (revierte PJ-2).
- La etiqueta «Fresadora 1» pasa a la derecha de su máquina; la muñeca se levanta un poco al girar de frente.
- Volver, abrir, cerrar, meter y sacar duran 0,6 / 0,3 / 0,3 / 1 / 0,85 s de simulación: solo animación, el modelo no cambia.
- Con el panel abierto las alertas se esconden; en el celular la barra de teclas se esconde bajo el panel de abajo.
- La placa dice «Fresadora 1 · CNC 1» en Modo juego y «CNC 1 · Fresadora 1» en Modo análisis; las teclas del panel dicen el verbo en
  Modo juego y «c · cargar» en Modo análisis.


## Prompt 41 · Funcionó (con un ajuste a la prueba)

*La prueba de navegador `juego`, pendiente del Prompt 40, corrida sola con los demás programas cerrados.*

Fecha: 2026-12-07

```text
Ya cerré programas. Corre la prueba de navegador "juego" sola. Si pasa, anota el
resultado en pruebas.md y PROMPTS.md, commit "Prueba juego" y push. Si se vuelve
a detener por memoria, déjala anotada como pendiente y no insistas.
```

Seguimiento (Claude Code preguntó qué hacer con 2 fallas de espera; el usuario eligió la opción 1: ajustar las esperas en
`scripts/juego-navegador.mjs` como en `claro-navegador`, correrla otra vez sola y, si pasa, anotar, commit y push):

```text
1
```

Resultado:

- Esta vez no se detuvo por memoria. La primera corrida llegó al final con **95 de 97** y 0 errores de página. Fallaron las dos
  comprobaciones que leen el zoom de la cámara en la presentación del tutorial. Leía el zoom una sola vez, antes de que terminara el
  viaje de 650 ms, y esperaba la vuelta solo 8 s, con el Edge sin ventana a pocos cuadros por segundo. El código del juego no cambió:
  la presentación y la vista inicial siguen como cuando la prueba pasó 97 de 97.
- Ajuste en `scripts/juego-navegador.mjs`: ahora espera la llegada de la cámara hasta 15 s y la vuelta hasta 20 s, igual que
  `claro-navegador`. La segunda corrida, sola, pasó **97 de 97, 0 errores de página**. Anotado en `docs/pruebas.md`, sección m).

## Prompt 42 · Funcionó (con decisiones anotadas)

*Contador público y anónimo de visitas y partidas, pedido por el docente para medir el impacto del juego en el portafolio, sin
cambiar reglas, modelos, puntaje ni el log.*

Fecha: 2026-12-09

```text
El docente pidió agregar un contador PÚBLICO de visitas y partidas para medir
el impacto del juego en el portafolio (corto y largo plazo), con actividad
reciente y resumen anual. No cambies reglas, modelos, puntaje ni el log.
Todo en español.

1. BACKEND (gratis, en el mismo Netlify)
   - Crea netlify/functions/estadisticas.mjs (Netlify Functions) que guarde
     los contadores con Netlify Blobs (@netlify/blobs). Configura
     netlify.toml para que se despliegue solo con el push.
   - POST /api/evento con un tipo de una lista cerrada: visita,
     partida_iniciada, turno_ganado, turno_perdido, deadlock, pieza,
     tutorial_completo, log_exportado. Rechaza todo lo demás.
   - Guarda totales históricos, conteos por día (AAAA-MM-DD) y por mes, y las
     últimas 20 actividades (solo tipo y hora, SIN nombres ni datos
     personales, sin IP guardada).
   - GET /api/estadisticas devuelve: totales, últimos 30 días, resumen del
     año actual y actividad reciente.
   - Anti-abuso básico: valida el cuerpo, limita el tamaño y no cuentes más
     de una "visita" por navegador por día (marca en localStorage) ni eventos
     repetidos en ráfaga.

2. EN EL JUEGO
   - Al abrir el juego se cuenta una visita; al empezar un turno, una partida;
     y los demás eventos cuando ocurren. Todo en segundo plano: si falla la
     red o se juega desde el ZIP sin servidor, el juego sigue igual, sin
     errores y sin mostrar el contador.
   - Menú principal: insignia pequeña "🌍 N partidas · M visitas" (abajo, sin
     tapar nada).
   - MÁS → "Estadísticas": totales grandes, gráfica de barras de los últimos
     30 días (dibujada en el mismo estilo caricatura), resumen del año
     (partidas, turnos ganados, piezas, deadlocks, logs exportados) y lista de
     actividad reciente ("hace 5 min · alguien ganó el turno 2").
   - Texto pequeño: "Contamos partidas de forma anónima para medir el uso del
     juego."

3. PRUEBAS Y CIERRE
   - Pruebas de la función (eventos válidos e inválidos, conteo por día y
     mes) con un almacenamiento simulado, más npm test completo.
   - Que el juego no se rompa si /api no existe (ZIP y npm run dev).
   - Explícame en el resumen si tengo que activar algo en el panel de Netlify.
   - Actualiza GDD, README y PROMPTS.md, regenera el ZIP de la Fase 2,
     commit "Contador publico de partidas" y push.
```

Resultado:

- **Función** (`netlify/functions/estadisticas.mjs`, rutas en `export const config`): lista cerrada de 8 tipos; `turno` (1-3) y
  `cantidad` (1-50, solo piezas) opcionales; cualquier otro campo, tipo o cuerpo de más de 256 bytes se rechaza. Un blob con totales,
  días (hora de Colombia, últimos 400), meses y las últimas 20 actividades (tipo, hora y turno). Escritura condicional con ETag para
  no perder conteos. Ráfagas frenadas en memoria con un resumen SHA-256 de la IP, que nunca se guarda. `netlify.toml` declara la
  carpeta de funciones; `@netlify/blobs` pasó a `dependencies`.
- **Juego** (`src/contadorPublico.js`): primero `GET /api/estadisticas` y solo si responde el servicio del juego se envían eventos
  (en el ZIP, `npm run dev` o sin red queda apagado en silencio). Visita una vez por navegador por día; partida al empezar cada
  turno; turno ganado o perdido, deadlock, piezas (juntas), tutorial completo y log exportado (E, botón Log y «Generar log»).
- **Menú:** insignia «🌍 N partidas · M visitas» abajo y **MÁS → Estadísticas** (`src/escenas/panelEstadisticas.js`): totales,
  gráfica caricatura de 30 días con ayuda al pasar el mouse, resumen del año, actividad reciente y la nota anónima.
- **Pruebas:** `npm test` 302 de 302 (16 de la función con almacén simulado, 13 del cliente y la gráfica, 2 de disposición),
  `npm run pruebas` 68 sin diferencias y 16 de 16, `estadisticas-navegador` 27 de 27 (nuevo: con `/api` y sin `/api`),
  `zip-navegador` 9 de 9, `claro` 44 de 44, `solapes` 131 de 131 y `vida` sin fallas (estas tres contra `npm run dev`).
  Detalle en `docs/pruebas.md`, sección n).

Decisiones:

- Empezar el tutorial no cuenta como partida, y en el tutorial solo se cuenta `tutorial_completo` (sus piezas y su deadlock
  provocado no entran en las estadísticas).
- Las piezas se juntan en un envío cada 20 s o al terminar el turno (con `cantidad`), para no mandar una petición por pieza a x8.
- La marca diaria de la visita se escribe cuando el servidor la contó (si no hubo red, se reintenta en la próxima carga).
- El día y el mes se cuentan en hora de Colombia (UTC-5); los días se guardan 400 días y los meses para siempre.
- «Estadísticas» va al final de MÁS (antes de «◀ Volver») para no mover los atajos de los demás botones; la columna pasó de 45 a
  42 px por fila para que la insignia quepa debajo.
- La gráfica muestra visitas (azul) y partidas (verde) lado a lado; el resumen del año usa los meses del año actual.

## Prompt 43 · Funcionó (con decisiones anotadas; 1 prueba de navegador pendiente por memoria)

*Ranking público (tabla de puntajes mundial) en la misma función de Netlify del contador, sin cambiar reglas, modelos, puntaje ni
el log.*

Fecha: 2026-12-09

```text
Agrega una TABLA DE PUNTAJES PÚBLICA (ranking global) usando la misma función
de Netlify del contador (netlify/functions/ y Netlify Blobs). No cambies
reglas, modelos, puntaje ni el log. Todo en español.

1. SERVIDOR
   - POST /api/puntaje con: apodo, puntaje, turno alcanzado (1-3),
     piezas, duración en segundos y un id de partida aleatorio.
   - Validaciones: apodo de 1 a 16 caracteres (letras, números, espacio,
     guion), filtro de groserías en español (lista básica, sin mostrar la
     lista en el juego), puntaje y piezas dentro de lo que es posible en ese
     turno según el GDD (calcula un máximo razonable y documéntalo),
     duración mínima realista, un solo envío por id de partida y límite de
     ráfagas por IP (la IP solo cifrada en memoria, NUNCA guardada).
   - Guarda solo: apodo, puntaje, turno, piezas, fecha. Nada más.
   - GET /api/ranking devuelve: top 10 histórico, top 10 de los últimos 7
     días y últimas 10 partidas publicadas.
   - Borrado de moderación: DELETE /api/puntaje con una clave secreta que se
     lea de una variable de entorno de Netlify (ADMIN_KEY). Explícame en el
     resumen cómo crear esa variable en el panel de Netlify y cómo borrar un
     puntaje.

2. EN EL JUEGO
   - En la pantalla de resultados (fin de partida, NO en el tutorial): botón
     "Publicar mi puntaje", con el apodo del jugador ya escrito y editable, y
     texto pequeño "Tu apodo y tu puntaje serán públicos". Solo se publica si
     el jugador lo pulsa. Al publicar: "¡Quedaste en el puesto N!".
   - MÁS → "Ranking": pestañas Histórico / Esta semana / Recientes, en el
     estilo caricatura del menú, con medallas 🥇🥈🥉 para los 3 primeros y tu
     apodo resaltado si aparece.
   - En el menú principal, junto a la insignia del contador, una línea corta
     "🏆 Récord mundial: <apodo> · <puntaje>".
   - La tabla local de "Mejores puntajes" de cada dispositivo se queda como
     está.
   - Si /api no responde (ZIP, npm run dev, sin red), se ocultan el botón y
     el ranking sin errores.

3. PRUEBAS Y CIERRE
   - Pruebas de la función: envíos válidos, apodo grosero, puntaje
     imposible, envío repetido, ráfagas, borrado con y sin clave.
   - Prueba de navegador con /api simulado y sin /api.
   - npm test completo, actualiza GDD, README y PROMPTS.md, regenera el ZIP
     de la Fase 2, commit "Ranking publico" y push.
```

Resultado:

- **Servidor:** rutas `/api/puntaje` (POST y DELETE) y `/api/ranking` en `netlify/functions/estadisticas.mjs`; lógica en
  `netlify/lib/ranking.mjs` y el filtro de groserías en `netlify/lib/groserias.mjs` (solo servidor; una prueba comprueba que nada
  de `src/` la contenga y la de navegador, que no esté en el build). Máximo razonable por intento de turno: 1770, 2170 y 2470;
  duración mínima 44, 55 y 76 s por turno ganado (detalle y fórmula en el GDD 19.20). Un envío por id (marca atómica con su resumen
  SHA-256), ráfagas por IP (15 s y 10 cada 10 min) y moderación con `ADMIN_KEY` (503 / 401 / 403 / 429).
- **Juego:** «🌍 Publicar mi puntaje» en Resultados al final de la partida (`src/rankingPublico.js`, ventana en
  `src/escenas/ventanas.js`), MÁS → Ranking (`src/escenas/panelRanking.js`) y «🏆 Récord mundial» sobre la insignia del contador.
  Sin /api todo queda oculto y MÁS vuelve a 8 botones sin huecos.
- **Pruebas:** `npm test` 327 de 327, `npm run pruebas` sin diferencias, `ranking-navegador` 32 de 32 (nuevo, con y sin /api),
  `estadisticas` 27 de 27, `zip` 9 de 9, `claro` 44 de 44 y `solapes` 130 de 131 (la portada del celular, intermitente).
  **Pendiente:** `vida`, detenida por falta de memoria del equipo. Detalle en `docs/pruebas.md`, sección o).

Decisiones:

- «Fin de partida» = ganar el turno 3 o perder un turno (después de un turno ganado la partida sigue, así que no sale el botón).
  Una publicación por partida: si después de publicar se reintenta, el botón queda «Publicado · puesto N»; «Reiniciar la partida»
  crea otra partida con otro id.
- `duracion` son los segundos de simulación de todos los intentos (no el tiempo real, que cambia con la pausa y x1–x8).
- Se aceptan puntajes negativos reales (desde −99 999): perder con penalizaciones también es una partida.
- Para «un envío por id» se guarda, en una clave aparte y vacía, el resumen SHA-256 del id de la partida (aleatorio, no identifica
  a nadie); las entradas del ranking siguen teniendo solo los 5 campos.
- El apodo inicial es el último publicado en ese navegador o el nombre del jugador sin los caracteres no permitidos. Se resaltan
  los apodos publicados desde ese navegador y el nombre del jugador actual.
- MÁS pasa a 9 botones (filas de 40 px desde y = 146); mientras está abierto se esconden las dos insignias de abajo.
- Se guardan hasta 1000 puntajes: si sobran, salen los más bajos de más de 7 días (el top y los de la semana se conservan).
- La prueba del contador ahora mira las visitas que contó el servidor: al recargar muy rápido el navegador puede reenviar la visita
  (la marca del día se escribe al confirmarse) y el freno de ráfagas del servidor la rechaza.
