# Informe de RoboCell Tycoon 2.5D

**Equipo:** Brian Acevedo, Brayan Amado y Manuel Carvajal. **Proyecto 2** de la guía *Laboratorio 1: Sistemas de Eventos Discretos con
Phaser, Autómatas y Redes de Petri* (FLA-23 v.00). Repositorio: https://github.com/Brizad/CORTE-3-JUEGO
Juego publicado: https://flourishing-caramel-127c26.netlify.app

Este informe reúne las tablas de la sección 5.2 (modelo formal verificado) y de la sección 5.9 (pruebas) y el postmortem de la
sección 5.13 b. Los números salen de `npm run pruebas` y de las pruebas en el navegador guardadas en `docs/datos/`.

> Aviso: JFLAP, Supremica y PIPE2 no se pudieron abrir en el entorno de trabajo automático. En las tablas, la columna del
> "software académico" se calculó con un lector propio de los archivos `.jff` y `.pnml` (`scripts/pruebas-modelo.mjs`).
> Antes de entregar hay que confirmar cada dato con una captura del programa correspondiente.
> **Por completar:** capturas de JFLAP, de Supremica y de los análisis de PIPE2 (Incidence & Marking, State Space, Coverability
> Graph e Invariant Analysis). En las tablas, donde dice «software académico» el dato es del lector propio hasta que esté la captura.

**Leyenda:** «por completar» = dato que no se puede llenar desde el entorno de trabajo (requiere el programa académico, un teléfono
real o el playtest con otro equipo). No se inventó ningún dato.

---

# Parte 1. Modelo formal verificado (sección 5.2)

## 1.1 Autómatas (registro del modelo verificado)

| Autómata | Códigos de eventos | uc (no controlables) | uo (no observables) | q0 | Qm | N.º de estados | ¿Determinista? | Archivo | ¿Coincide el juego? |
|---|---|---|---|---|---|---|---|---|---|
| CNC | c, d, f, i, r, x | f, x | ninguno | Libre | Libre | 5 | sí | modelos/automatas/CNC.jff | sí |
| Brazo | a, c, d, e, l, m | l | ninguno | Reposo | Reposo | 4 | sí | modelos/automatas/Brazo.jff | sí |
| AGV | g, u, v, z | g, z | ninguno | Libre | Libre | 4 | sí | modelos/automatas/AGV.jff | sí |
| Reparación (DFA mínimo) | C, H, R, T | — | ninguno | q0 | q4 | 5 | sí | modelos/automatas/Reparacion_DFA.jff | sí |

Todos los eventos son observables (Σuo = ∅), por eso no hay autómata observador. En todas las máquinas q0 = Qm.

## 1.2 Palabras de prueba (8 o más por autómata)

| Autómata | Palabra | Resultado en JFLAP (.jff) | Resultado en el juego | ¿Coincide? |
|---|---|---|---|---|
| CNC | `ε` | acepta, estado Libre | acepta, estado Libre | sí |
| CNC | `cifd` | acepta, estado Libre | acepta, estado Libre | sí |
| CNC | `cixr` | acepta, estado Libre | acepta, estado Libre | sí |
| CNC | `cifdcifd` | acepta, estado Libre | acepta, estado Libre | sí |
| CNC | `cixrcifd` | acepta, estado Libre | acepta, estado Libre | sí |
| CNC | `ci` | rechaza, estado Fresando | rechaza, estado Fresando | sí |
| CNC | `cif` | rechaza, estado Terminado | rechaza, estado Terminado | sí |
| CNC | `ifd` | rechaza (paso sin definir) | rechaza (paso sin definir) | sí |
| CNC | `cc` | rechaza (paso sin definir) | rechaza (paso sin definir) | sí |
| CNC | `cifdd` | rechaza (paso sin definir) | rechaza (paso sin definir) | sí |
| Brazo | `ε` | acepta, estado Reposo | acepta, estado Reposo | sí |
| Brazo | `mlm` | acepta, estado Reposo | acepta, estado Reposo | sí |
| Brazo | `mlaedm` | rechaza (paso sin definir) | rechaza (paso sin definir) | sí |
| Brazo | `mlacedm` | rechaza (paso sin definir) | rechaza (paso sin definir) | sí |
| Brazo | `mlaedmmlm` | rechaza (paso sin definir) | rechaza (paso sin definir) | sí |
| Brazo | `ml` | rechaza, estado Mandril_Cerrado | rechaza, estado Mandril_Cerrado | sí |
| Brazo | `mla` | rechaza, estado Mandril_Abierto | rechaza, estado Mandril_Abierto | sí |
| Brazo | `mlace` | rechaza, estado Mandril_Cerrado | rechaza, estado Mandril_Cerrado | sí |
| Brazo | `ma` | rechaza (paso sin definir) | rechaza (paso sin definir) | sí |
| Brazo | `mm` | rechaza (paso sin definir) | rechaza (paso sin definir) | sí |
| AGV | `ε` | acepta, estado Libre | acepta, estado Libre | sí |
| AGV | `vguz` | acepta, estado Libre | acepta, estado Libre | sí |
| AGV | `vguzvguz` | acepta, estado Libre | acepta, estado Libre | sí |
| AGV | `v` | rechaza, estado Viajando | rechaza, estado Viajando | sí |
| AGV | `vg` | rechaza, estado Esperando | rechaza, estado Esperando | sí |
| AGV | `vgu` | rechaza, estado Descargando | rechaza, estado Descargando | sí |
| AGV | `gu` | rechaza (paso sin definir) | rechaza (paso sin definir) | sí |
| AGV | `vv` | rechaza (paso sin definir) | rechaza (paso sin definir) | sí |
| AGV | `vguzv` | rechaza, estado Viajando | rechaza, estado Viajando | sí |
| AGV | `z` | rechaza (paso sin definir) | rechaza (paso sin definir) | sí |

## 1.3 Lenguaje de reparación

Expresión regular de la ficha: `^H(CT?)+R$`; en JFLAP: `H(C(T+!))(C(T+!))*R`, convertida a NFA, a DFA y minimizada (DFA mínimo de 5 estados).

| Palabra | JFLAP (DFA mínimo) | RegExp anclada | Núcleo del juego | ¿Coinciden? |
|---|---|---|---|---|
| `HCTCR` | acepta | acepta | acepta | sí |
| `HCR` | acepta | acepta | acepta | sí |
| `HCTR` | acepta | acepta | acepta | sí |
| `HCCTCR` | acepta | acepta | acepta | sí |
| `HTCR` | rechaza | rechaza | rechaza | sí |
| `HR` | rechaza | rechaza | rechaza | sí |
| `HCT` | rechaza | rechaza | rechaza | sí |
| `CR` | rechaza | rechaza | rechaza | sí |
| `HCTTR` | rechaza | rechaza | rechaza | sí |
| `HCRR` | rechaza | rechaza | rechaza | sí |

## 1.4 Composición y supervisor (Supremica)

Captura de Supremica (Synchronize, Verify y Synthesize): **por completar**.

| Dato | Software académico (cálculo independiente sobre los .jff) | Juego | ¿Coincide? |
|---|---|---|---|
| N.º de estados de CNC ‖ Brazo | 20 | 20 | sí |
| N.º de transiciones de CNC ‖ Brazo | 43 | 43 | sí |
| N.º de estados del sistema supervisado | 19 | 19 | sí |
| N.º de transiciones del sistema supervisado | 38 | 38 | sí |
| Eventos controlables que deshabilita | a en (Fresando, Mandril_Cerrado); i en (Cargado, Mandril_Abierto) | 2 (iniciar_fresado y abrir_mandril) | sí |

Regla del supervisor: ¬(CNC = Fresando ∧ Brazo = Mandril_Abierto). Deshabilita `iniciar_fresado` en (Cargado, Mandril_Abierto) y
`abrir_mandril` en (Fresando, Mandril_Cerrado): esos son los botones que el juego muestra en rojo.

## 1.5 Red de Petri (PIPE2)

Capturas de PIPE2 (Incidence & Marking, State Space Analysis, Coverability Graph e Invariant Analysis): **por completar**.

| Propiedad | Software académico (cálculo propio sobre el .pnml) | Juego | ¿Coincide? |
|---|---|---|---|
| N.º de lugares y de transiciones | 9 y 8 | 9 y 8 | sí |
| Marcado inicial M0 | [1,1,1,1,0,0,0,0,0] | [1,1,1,1,0,0,0,0,0] | sí |
| Capacidad k por lugar | 1 (todos) | 1 (todos) | sí |
| Marcados alcanzables distintos | 8 | 8 | sí |
| N.º de nodos del árbol de cobertura desde M0 | 14 | 14 | sí |
| Marcado muerto (deadlock) | [0,0,0,0,1,1,0,0,0] | [0,0,0,0,1,1,0,0,0] | sí |
| Secuencia más corta al deadlock | t1a → t2a | t1a y t2a (en cualquier orden) | sí |
| ¿Acotada y segura (1-acotada)? | sí: ningún marcado supera k = 1 | sí (sin ω) | sí |
| Invariantes P (cada suma vale 1 en todo marcado alcanzable) | IP1 a IP4 se conservan | se comprueban en test/redPetri.test.js | sí |
| Red corregida (Celda_libre): nodos / marcados / muertos | 12 / 7 / 0 | 12 / 7 / 0 | sí |

Regla de prevención: el lugar monitor **Celda_libre** (p10, k = 1). t1a y t2a toman su ficha y t1c y t2c la devuelven. Invariante
IP5: Celda_libre + p5 + p6 + p7 + p8 = 1. Con él, el árbol tiene 12 nodos y 7 marcados y ningún marcado muerto. El detalle de las
matrices Pre, Post e incidencia y de los invariantes P y T está en `docs/modelo/petri.md`.

---

# Parte 2. Pruebas (sección 5.9)

Resultados reales de RoboCell Tycoon 2.5D. Cada tabla dice cómo se obtuvo el dato. Capturas en `docs/capturas/`.

**Cómo repetir las pruebas**

- `npm test`: pruebas del núcleo y del juego (Node, `node --test`).
- `npm run pruebas`: conformidad modelo–juego (`scripts/pruebas-modelo.mjs`) y criterios del GDD (`scripts/pruebas-gdd.mjs`).
- Las pruebas en el navegador (HUD, consola, deadlock, supervisor, controles, fps y los 3 turnos) se hicieron con Edge sin ventana y
  quedaron guardadas en `docs/datos/` (`navegador.json`, `fps.json`, `tres_turnos.json`).

**Límites que conviene decir con claridad**

- JFLAP, Supremica y PIPE2 no se pueden abrir desde el entorno de trabajo automático. Los resultados "del software académico" se calcularon
  con un **lector propio de los archivos .jff y .pnml** (independiente del exportador que usa el juego). El equipo debe confirmarlos
  con una captura de cada programa antes de entregar el informe.
- La prueba táctil se hizo con eventos de toque emulados en un navegador sin ventana, no en un teléfono real.
- El playtest con otro equipo (literal h) todavía no se ha hecho.

---

## 2.a) Criterios del GDD

### a.1 Criterios de la guía

| Criterio de aceptación | Cómo se prueba | ¿Cumple? | Observación |
|---|---|---|---|
| El color e ícono de cada máquina coinciden con el estado de su autómata | HUD de 3 máquinas en momentos distintos | sí | CNC1 en Fresando: operacion y chispas; BRAZO en Moviendo: operacion y flechas; AGV1 en Viajando: operacion y flecha; AGV1 en Esperando: espera y relojArena (según docs/arte.md, sección 5) |
| El grafo del HUD es igual al de JFLAP | HUD de CNC1, brazo y AGV1 contra los .jff | sí | Mismas aristas (código y extremos) y mismas coordenadas: CNC 6/6, Brazo 7/7, AGV 4/4. El nodo iluminado coincide con el estado del autómata (Fresando, Mandril_Cerrado, Esperando) |
| Ninguna máquina cambia de estado sin un evento | Historial de cada autómata contra la bitácora de eventos tras 40 s de demostración a x4 | sí | CNC1: 7 eventos; CNC2: 5 eventos; BRAZO: 32 eventos; AGV1: 4 eventos; AGV2: 0 eventos; en cada una la cadena origen → destino es continua y termina en el estado actual |
| La consola repara con palabras de L y rechaza las demás | Tabla del literal c | sí | 4 válidas reparan (+50) y 4 inválidas no (−30) |
| El supervisor nunca deja alcanzar el estado prohibido | Tabla del literal e | sí | Tres intentos de iniciar el fresado con el mandril abierto y uno de abrirlo con la CNC fresando: ninguno se ejecutó |
| Ninguna transición se dispara sin sus tokens de entrada | Intentar disparar una estación incompleta | sí | AGV2 con el robot ocupado: `{"ok":false,"motivo":"recurso"}` y el marcado no cambió; ver también `test/redPetri.test.js` (disparar lanza un error si M < Pre y el test de capacidad k) |
| El desborde de un lugar con capacidad "desborde" penaliza | No aplica: todos los lugares de este proyecto tienen capacidad estricta k = 1 | n/a | La capacidad "desborde" está implementada y probada en `test/redPetri.test.js` pero la ficha no la usa |
| El radar pasa por verde, amarillo y rojo; el deadlock termina la partida | Tabla del literal d | sí | verde → amarillo → rojo; el reloj se detuvo y salió "Game over por interbloqueo" |
| El inspector calcula bien M_k = M_{k−1} + Aᵀ·u_k | 3 disparos a mano (t1a, tr_ir, tr_volver) | sí | Marcado a mano [0,1,0,1,1,0,0,0,0] = marcado del juego [0,1,0,1,1,0,0,0,0]; el inspector muestra: "k = 3   u_k = [0, 0, 0, 0, 0, 0, 0, 1]ᵀ  (dispara tr_volver) M_k = M_{k−1} + Aᵀ·u_k" |
| HUD completo en las zonas del GDD y 6 logros con aviso | Comparar con la sección 14 del GDD | sí | Captura `docs/capturas/hud_partida_turno1.png`. En los 3 turnos a x4 salieron 5 de los 6 logros con su aviso; Doble husillo se comprueba en `test/turnos.test.js` |

### a.2 Criterios CA del GDD (sección 16) comprobados con el núcleo

Tabla de `npm run pruebas` con la versión final (copiada de `docs/pruebas_gdd_generado.md`; los valores de fallas y entregas son los de GDD 18.20).

| N.º | Criterio | Cómo se prueba | Observado | ¿Cumple? |
|---|---|---|---|---|
| CA-04 | El estado prohibido nunca se alcanza | i con el mandril abierto y a con la CNC fresando | i: supervisor; a: supervisor; CNC = Fresando, Brazo = Mandril_Cerrado | sí |
| CA-05 | Cada intento bloqueado resta 15 puntos | Dos intentos bloqueados | puntaje -30 (−30 de dos intentos; la pieza aún no se descarga) | sí |
| CA-06 | Despachar AGV1 y AGV2 lleva a game over con [0,0,0,0,1,1,0,0,0] y −200 | Dos despachos seguidos en M0 | M = [0,0,0,0,1,1,0,0,0], deadlock = true, puntaje = -200 | sí |
| CA-07 | Con el Controlador, t2a no se dispara tras t1a, hay aviso y no se restan puntos | Comprar, despachar AGV1 y AGV2 | motivo = celda; puntaje antes -150 y después -150; deadlock = false | sí |
| CA-08 | Árbol de cobertura: 14 nodos, 8 marcados, 1 muerto; con el Controlador 12, 7 y 0 | arbolCobertura desde M0 en las dos redes | original 14 / 8 / 1; corregida 12 / 7 / 0 | sí |
| CA-09 | Radar: verde en M0, amarillo en M1/M2 y rojo en el marcado muerto | Despachar AGV1, esperar t1b, y provocar el deadlock | colores: verde → amarillo → verde → rojo | sí |
| CA-10 | De amarillo a verde suma +25 | Despachar AGV1 y esperar t1b | puntaje tras volver a verde = 25 | sí |
| CA-11 | Tiempos: brazo 2 s, fresado 10 s, viaje del AGV 4 s, descarga 5 s | Medir con el reloj a velocidad x1 | brazo 2 s, fresado 10 s, viaje 4 s, descarga 5 s | sí |
| CA-12 | Falla entre 2 y 8 s después de i; con la semilla 2026 la secuencia siempre es la misma | Dos corridas de 120 s con la semilla 2026 y una con otra | misma semilla: idéntica; otra semilla: distinta | sí |
| CA-12b | El instante de la falla es uniforme entre 2 s y 8 s | 200 fallas con semillas distintas | mínimo 2.00 s, máximo 7.98 s | sí |
| CA-13 | Probabilidad de falla 10 %, 15 % y 20 % por turno (GDD 18.20) | 1000 fresados por turno | turno 1: 10.6 %; turno 2: 15.2 %; turno 3: 19.3 % | sí |
| CA-14 | Entregas de metal cada 25, 20 y 18 s (turno 3 con parejas); una sin atender se pierde a los 30 s (20 s en el turno 3) con −20 | Contar entregas en 179 s y esperar un vencimiento por turno | entregas por turno: 7, 8, 11; la primera se pierde a los 55, 50, 38 s, puntaje -20 | sí |
| CA-16 | Un AGV no descarga sin la mesa y el brazo (AND-join) | AGV1 llega con el brazo fuera | AGV1 = Esperando; falta: Robot_libre; t1b habilitada = false | sí |
| CA-17 | El puntaje de cada acción coincide con la sección 8 | Ejecutar cada acción | pieza +100; ayuda -20; Controlador -150; palabra inválida -30; reparación válida +50; ciclo de AGV +40, bloqueo −15, pedido vencido −20, radar +25 y deadlock −200 (ver CA-05, CA-06, CA-10, CA-14 y tests) | sí |
| CA-19 | Las velocidades y la pausa no cambian el resultado del turno | Misma partida con pasos de reloj de 0,05 s, 0,25 s y 1 s | resultados idénticos | sí |
| CA-23 | El Controlador no se compra en el marcado muerto y se pierde al terminar el turno | Intentar comprarlo en deadlock; terminar un turno con Controlador | en deadlock: deadlock; desactivarControlador() devuelve la red original (ver tests/turnos.test.js) | sí |

Cumplen 16 de 16. Los demás criterios (CA-01 a CA-03, CA-18, CA-20 a CA-22) se comprueban en las tablas de arriba y de los literales c y f, y con `npm test`.

### a.3 Tres turnos completos a velocidad x4 (demostración, Edge sin ventana)

| Turno | Resultado | Piezas / meta | Fallas (reparadas) | Intentos bloqueados | Pedidos vencidos | Deadlocks evitados | Puntaje del turno | Tiempo (s) | Logros nuevos |
|---|---|---|---|---|---|---|---|---|---|
| 1 | victoria | 3 / 3 | 0 (0) | 0 | 0 | 1 | 365 | 47.1 | primera_pieza, manos_seguras |
| 2 | victoria | 5 / 5 | 3 (3) | 0 | 0 | 7 | 950 | 106.5 | ojo_de_radar, mecanico_fino |
| 3 | victoria | 7 / 7 | 3 (3) | 0 | 0 | 16 | 1545 | 169.7 | sin_red_de_seguridad |

Puntaje total: 2860. Sin errores en la consola del navegador. Capturas: `docs/capturas/pruebas_resultados_turno1.png`, `..._turno2.png` y `..._turno3.png`.
**Por completar:** repetir esta corrida con la versión final (metas 6, 8 y 8, GDD 18.20); la tabla de arriba es de una versión anterior
(metas 3, 5 y 7). Para la versión final hay medición con jugadores simulados en la tabla de dificultad de GDD 18.20 (`scripts/balance.mjs`).
**Nota (balance):** esta corrida es anterior al ajuste de balance y se hizo con la meta del turno 3 en 7 piezas (por eso dice 7 / 7). El equipo bajó esa meta a 6 piezas (GDD, sección 17, decisión 14); con la meta nueva el turno 3 se midió con `scripts/balance.mjs`: el piloto gana 27 de 30 con una decisión por segundo y 0 de 30 con una cada 2 s (`docs/datos/balance.json`).


---

## 2.b) Conformidad entre el modelo y el juego

Resultado del cálculo independiente sobre los archivos de `modelos/` contra el núcleo del juego (68 comparaciones, 0 diferencias).

### b.1 Secuencias de eventos o de disparos

| Secuencia | Resultado en JFLAP o PIPE2 (estado o marcado) | Resultado en el juego | ¿Coincide? |
|---|---|---|---|
| CNC: `cifd` | Libre | Libre | sí |
| CNC: `cixr` | Libre | Libre | sí |
| CNC: `cif` | Terminado | Terminado | sí |
| Brazo: `mlaedm` | null | null | sí |
| Brazo: `mlace` | Mandril_Cerrado | Mandril_Cerrado | sí |
| AGV: `vguz` | Libre | Libre | sí |
| Disparos: t1a → t2a | [0,0,0,0,1,1,0,0,0] | [0,0,0,0,1,1,0,0,0] | sí |
| Disparos: t1a → t1b → t1c | [1,1,1,1,0,0,0,0,0] | [1,1,1,1,0,0,0,0,0] | sí |
| Disparos: tr_ir → t1a | [0,0,0,1,1,0,0,0,1] | [0,0,0,1,1,0,0,0,1] | sí |

Total de comparaciones: 68. Diferencias: 0.

### b.2 Datos de la composición y de la red

| Dato | Software académico (cálculo independiente sobre los .jff) | Juego | ¿Coincide? |
|---|---|---|---|
| N.º de estados de CNC ‖ Brazo | 20 | 20 | sí |
| N.º de transiciones de CNC ‖ Brazo | 43 | 43 | sí |
| N.º de estados del sistema supervisado | 19 | 19 | sí |
| N.º de transiciones del sistema supervisado | 38 | 38 | sí |
| Eventos controlables que deshabilita | a en (Fresando, Mandril_Cerrado); i en (Cargado, Mandril_Abierto) | 2 (iniciar_fresado y abrir_mandril) | sí |

| Propiedad | Software académico (cálculo propio sobre el .pnml) | Juego | ¿Coincide? |
|---|---|---|---|
| N.º de lugares y de transiciones | 9 y 8 | 9 y 8 | sí |
| Marcado inicial M0 | [1,1,1,1,0,0,0,0,0] | [1,1,1,1,0,0,0,0,0] | sí |
| Capacidad k por lugar | 1 (todos) | 1 (todos) | sí |
| Marcados alcanzables distintos | 8 | 8 | sí |
| N.º de nodos del árbol de cobertura desde M0 | 14 | 14 | sí |
| Marcado muerto (deadlock) | [0,0,0,0,1,1,0,0,0] | [0,0,0,0,1,1,0,0,0] | sí |
| Secuencia más corta al deadlock | t1a → t2a | t1a y t2a (en cualquier orden) | sí |
| ¿Acotada y segura (1-acotada)? | sí: ningún marcado supera k = 1 | sí (sin ω) | sí |
| Invariantes P (cada suma vale 1 en todo marcado alcanzable) | IP1 a IP4 se conservan | se comprueban en test/redPetri.test.js | sí |
| Red corregida (Celda_libre): nodos / marcados / muertos | 12 / 7 / 0 | 12 / 7 / 0 | sí |

### b.3 Palabras de prueba por máquina

| Autómata | Palabra | Resultado en JFLAP (.jff) | Resultado en el juego | ¿Coincide? |
|---|---|---|---|---|
| CNC | `ε` | acepta, estado Libre | acepta, estado Libre | sí |
| CNC | `cifd` | acepta, estado Libre | acepta, estado Libre | sí |
| CNC | `cixr` | acepta, estado Libre | acepta, estado Libre | sí |
| CNC | `cifdcifd` | acepta, estado Libre | acepta, estado Libre | sí |
| CNC | `cixrcifd` | acepta, estado Libre | acepta, estado Libre | sí |
| CNC | `ci` | rechaza, estado Fresando | rechaza, estado Fresando | sí |
| CNC | `cif` | rechaza, estado Terminado | rechaza, estado Terminado | sí |
| CNC | `ifd` | rechaza (paso sin definir) | rechaza (paso sin definir) | sí |
| CNC | `cc` | rechaza (paso sin definir) | rechaza (paso sin definir) | sí |
| CNC | `cifdd` | rechaza (paso sin definir) | rechaza (paso sin definir) | sí |
| Brazo | `ε` | acepta, estado Reposo | acepta, estado Reposo | sí |
| Brazo | `mlm` | acepta, estado Reposo | acepta, estado Reposo | sí |
| Brazo | `mlaedm` | rechaza (paso sin definir) | rechaza (paso sin definir) | sí |
| Brazo | `mlacedm` | rechaza (paso sin definir) | rechaza (paso sin definir) | sí |
| Brazo | `mlaedmmlm` | rechaza (paso sin definir) | rechaza (paso sin definir) | sí |
| Brazo | `ml` | rechaza, estado Mandril_Cerrado | rechaza, estado Mandril_Cerrado | sí |
| Brazo | `mla` | rechaza, estado Mandril_Abierto | rechaza, estado Mandril_Abierto | sí |
| Brazo | `mlace` | rechaza, estado Mandril_Cerrado | rechaza, estado Mandril_Cerrado | sí |
| Brazo | `ma` | rechaza (paso sin definir) | rechaza (paso sin definir) | sí |
| Brazo | `mm` | rechaza (paso sin definir) | rechaza (paso sin definir) | sí |
| AGV | `ε` | acepta, estado Libre | acepta, estado Libre | sí |
| AGV | `vguz` | acepta, estado Libre | acepta, estado Libre | sí |
| AGV | `vguzvguz` | acepta, estado Libre | acepta, estado Libre | sí |
| AGV | `v` | rechaza, estado Viajando | rechaza, estado Viajando | sí |
| AGV | `vg` | rechaza, estado Esperando | rechaza, estado Esperando | sí |
| AGV | `vgu` | rechaza, estado Descargando | rechaza, estado Descargando | sí |
| AGV | `gu` | rechaza (paso sin definir) | rechaza (paso sin definir) | sí |
| AGV | `vv` | rechaza (paso sin definir) | rechaza (paso sin definir) | sí |
| AGV | `vguzv` | rechaza, estado Viajando | rechaza, estado Viajando | sí |
| AGV | `z` | rechaza (paso sin definir) | rechaza (paso sin definir) | sí |

---

## 2.c) Consola de reparación

Se escribió cada palabra con el teclado en el HUD de la CNC1 en Falla y se pulsó Enter. Capturas: `pruebas_consola_HCTCR.png` y `pruebas_consola_HTCR.png`.

| Palabra ingresada | ¿Pertenece a L según JFLAP? | Resultado en el juego (reparó o no) | Estado final de la máquina | Puntos |
|---|---|---|---|---|
| `HCTCR` | sí | reparó | Libre | +50 |
| `HCR` | sí | reparó | Libre | +50 |
| `HCTR` | sí | reparó | Libre | +50 |
| `HCCTCR` | sí | reparó | Libre | +50 |
| `HTCR` | no | no reparó (la consola se borra) | Falla | -30 |
| `HR` | no | no reparó (la consola se borra) | Falla | -30 |
| `HCT` | no | no reparó (la consola se borra) | Falla | -30 |
| `HCTTR` | no | no reparó (la consola se borra) | Falla | -30 |

---

## 2.d) Deadlock: provocar y prevenir

| Prueba | Secuencia de decisiones del jugador | Color del radar antes del final | Resultado |
|---|---|---|---|
| Provocar el deadlock de la ficha | Despachar AGV1 y, sin esperar, Despachar AGV2 (botones de la barra) | verde → amarillo → rojo | Marcado muerto [0,0,0,0,1,1,0,0,0], reloj detenido, "Game over por interbloqueo" y -200 puntos. Captura `pruebas_deadlock_game_over.png` |
| Repetir aplicando la regla de prevención | "Reintentar y comprar el Controlador de celda"; luego Despachar AGV1 y Despachar AGV2 | verde → verde → verde | t2a no se dispara (aviso "Controlador de celda activo"), marcado [0,1,0,1,1,0,0,0,0,0], sin deadlock, sin restar puntos por el aviso; AGV1 terminó su ciclo (1 ciclo) y el radar sigue en verde. Captura `pruebas_controlador_previene.png` |
| Llegar a amarillo y salir a verde con una buena decisión | Despachar solo el AGV1 y esperar a que t1b se dispare | verde → amarillo → verde | +25 puntos (puntaje 25). Capturas `pruebas_radar_amarillo.png` y `pruebas_radar_verde.png` |

---

## 2.e) Supervisor

Con el HUD de la CNC1 abierto y haciendo clic en los botones en rojo.

| Intento o evento no observable | Lo esperado según el modelo | Lo que pasó en el juego | ¿Cumple? |
|---|---|---|---|
| Iniciar el fresado con el mandril abierto (clic en el botón rojo i), 3 veces | `i` está deshabilitado en (Cargado, Mandril_Abierto); no se ejecuta y cada intento resta 15 | Estado (CNC · Brazo · puntos · bloqueos): antes "Cargado · Mandril_Abierto · 0 · 0", tras el 1.º "Cargado · Mandril_Abierto · -15 · 1", tras el 3.º "Cargado · Mandril_Abierto · -45 · 3" | sí |
| Abrir el mandril con la CNC fresando (clic en el botón rojo a) | `a` está deshabilitado en (Fresando, Mandril_Cerrado) | antes "Fresando · Mandril_Cerrado · -45 · 3", después "Fresando · Mandril_Cerrado · -60 · 4" | sí |
| Despachar el AGV2 con el robot ocupado (estación incompleta, AND-join) | No se dispara sin la ficha Robot_libre (no es un intento bloqueado: no resta puntos) | {"ok":false,"motivo":"recurso"}; 1,0,1,1,0,0,0,0,1 falta: Robot_libre | sí |

El proyecto no tiene eventos no observables (Σuo = ∅), por eso no hay autómata observador. Capturas: `pruebas_supervisor_boton_rojo.png` y `pruebas_supervisor_abrir_con_cnc_fresando.png`.

---

## 2.f) Controles alternos

| Acción | Mouse y teclado | ¿Funciona? | Táctil | ¿Funciona? |
|---|---|---|---|---|
| Seleccionar máquina y abrir HUD | Clic | sí | Tocar | sí |
| Disparar evento o transición | Clic en el botón | sí | Tocar el botón | sí |
| Escribir en la consola de reparación | Teclado (H, C, T, R, Retroceso, Enter) | sí | Botones de comandos (se tocó H, C, R y Enviar: palabra "HCR", CNC Libre) | sí |
| Pausa e inspector | P, I | sí | Botones en pantalla | sí |
| Velocidad de simulación | 1, 2, 4 (GDD 18.20; `scripts/juego-navegador.mjs`: la tecla 4 pone x4) | sí | Botón de velocidad (x4: 4) | sí |
| Mover la cámara | Arrastre | sí | Arrastre con un dedo | **sin verificar** (ver nota) |
| Acercar la cámara | Rueda | sí | Pellizco con dos dedos | **sin verificar** (ver nota) |

**Por completar:** probar arrastre y pellizco en un teléfono o tableta real.
Nota: en el navegador sin ventana, los eventos de toque de *movimiento* (arrastre y pellizco) no llegan a Phaser con la emulación disponible (los toques sueltos sí). El arrastre y el pellizco están implementados (dos punteros, ver `src/entrada/gestorEntrada.js`), pero hay que probarlos en un teléfono o una tableta antes de entregar.

---

## 2.g) Rendimiento

Medido con `juego.loop.actualFps` (promedio de 8 muestras). Equipo de prueba: Windows 11, Microsoft Edge sin ventana con render por software (SwiftShader, sin GPU). Es un caso mucho más lento que un computador con GPU.

| Momento | fps sin efectos | fps con efectos | Equipo y navegador |
|---|---|---|---|
| Inicio del turno | 53 | 60 | Edge sin ventana, render por software |
| Hora pico a velocidad x4 | 53 | 55 | Edge sin ventana, render por software |
| Inspector abierto con el árbol de cobertura | 43 | 22 | Edge sin ventana, render por software |
| Los 3 momentos en un equipo con GPU (tecla F1) | por completar | por completar | por completar |

"Sin efectos" es `?efectos=0`: sin partículas, bloom ni glow. Si el juego baja de 50 fps durante 4 s seguidos, el modo reducido se activa solo (docs/decisiones_por_confirmar.md, n.º 7). El radar se calcula en menos de 1 ms por disparo, así que no hizo falta calcularlo cada 0,5 s.

---

## 2.h) Prueba de juego con otro equipo (playtest)

**Por completar.** Requiere que otro equipo juegue un turno sin explicaciones. Preguntas para después de jugar: ¿entendieron por qué un botón estaba en rojo?, ¿vieron venir el deadlock en el radar?, ¿qué fue lo más difícil? y ¿qué cambiarían?

| Observación del otro equipo | Cambio realizado | Sección a la que se regresó |
|---|---|---|
| por completar | por completar | por completar |


---

## 2.i) Mejoras tras el playtest (revisión final)

Resultados reales de la última ronda (GDD 18.10 a 18.16). Los scripts están en `scripts/` y los datos en `docs/datos/`.

| Prueba | Cómo se hizo | Resultado |
|---|---|---|
| Clics y teclas al azar, 3 turnos a x4 y a x2 | `scripts/azar-navegador.mjs juego` (Edge sin ventana, 120 a 360 s, con el piloto y el reloj adelantado) | Sin excepciones, sin interfaz bloqueada, los 3 turnos llegan a resultados |
| Tutorial completo | `scripts/azar-navegador.mjs tutorial`: los 11 eventos de los pasos y luego clics al azar | Llega al paso "fin" con la red abierta |
| Flujos con clics y teclas reales | `scripts/azar-navegador.mjs flujos` | 16 de 16: game over y reintento (con y sin Controlador), menú de pausa, ayuda, sonido, reiniciar turno, F1 y volver al título |
| Celular | `scripts/movil-navegador.mjs` (emulación móvil con toques) en 360 x 640, 640 x 360, 800 x 360 y 844 x 390 | Sin scroll de la página; aviso de girar en vertical; toque, arrastre y pellizco funcionan; botones de 44 px lógicos = 29 a 32 px en pantalla (decisión n.º 21) |
| Balance de los 3 turnos | `scripts/balance.mjs` (30 semillas, 5 ritmos de decisión) | Turno 1 ganable sin el Controlador. El turno 3 con 7 piezas solo se ganaba a 1 s por decisión (21/30), así que el equipo bajó la meta a 6: ahora gana 27/30 a 1 s, 15/30 a 1,5 s y 0/30 a 2 s (ver `docs/decisiones_por_confirmar.md`) |
| Textos en español | `scripts/revisar-tildes.mjs` y lectura de las pantallas | Sin palabras sin tilde (queda 1 falso positivo del buscador en una cadena anidada) |
| Pruebas del núcleo y del juego | `npm test` | 137 pruebas, todas pasan (17 nuevas: guardado, textos, pantalla completa y disposición del HUD) |
| Revisión final de solapes (GDD 18.21) | `scripts/solapes-navegador.mjs`: todas las escenas, con y sin tutorial, a 960 x 540, 844 x 390 y 360 x 640 | Ningún texto se sale ni se encima; capturas `docs/capturas/final_*.png` y resultado en `docs/capturas/final_revision.txt` |
| Pruebas al cerrar la entrega | `npm test`, `npm run pruebas` y `scripts/juego-navegador.mjs` | 161 pruebas pasan; 68 comparaciones modelo–juego sin diferencias; 16 de 16 criterios CA; el recorrido en el navegador pasa sin errores |
| ZIP del aula virtual | `entrega/Grupo2_RoboCell.zip` descomprimido y servido con `python -m http.server` en Edge | Arranca sin errores. Con doble clic (`file://`) **no** arranca: el navegador bloquea el script de tipo módulo que genera Vite (hay que abrirlo con un servidor o en la previsualización del aula) |

Errores reales encontrados y corregidos (cada uno con su prueba): la pantalla completa lanzaba excepciones al pulsar G varias veces o si
el navegador negaba el permiso (`test/pantalla.test.js`); el botón "?" y el del Controlador no cumplían la disposición del HUD
(`test/disposicion.test.js`).

---

# Parte 3. Postmortem (sección 5.13 b)

## 1. ¿Qué funcionó bien en el modelo formal, el diseño, el arte y el código?

- **Modelo formal:** modelar primero en JFLAP y en PIPE2 y escribir el modelo en Markdown nos dio una especificación clara. Con un script
  que lee los archivos por su cuenta comprobamos 68 datos entre el modelo y el juego y no hubo ninguna diferencia.
- **Diseño:** el GDD citaba en cada mecánica el elemento del modelo que la produce. Eso evitó discutir reglas: si algo no estaba en el
  modelo, no se inventaba.
- **Arte:** dibujar todo en código con una paleta fija de 14 colores mantuvo el estilo y dejó el ZIP en menos de 1 MB.
- **Código:** el núcleo (`src/sed/`) no usa Phaser ni el DOM. Por eso se prueba con Node (120 pruebas al principio, 161 al entregar) y la parte visual solo muestra lo
  que ya pasó. Tener una sola clase (`Celda`) que sincroniza autómatas, red y reloj hizo fácil agregar el radar, el Controlador y el
  tutorial sin tocar las reglas.

## 2. ¿Qué diferencias aparecieron entre el modelo verificado y el juego, y cómo se resolvieron?

- En el documento `petri.md` había un error de transcripción: el marcado M7 estaba escrito con p1 = 1, pero t2b consume `Mesa_libre`.
  Lo vimos al dibujar el árbol (un nodo salía sin nombre). Corregimos el documento; el modelo y la red no cambiaron.
- El modelo dice que `tr_volver` dura 0 s, pero en pantalla el brazo tarda 0,5 s en volver. Lo dejamos como detalle visual y lo anotamos.
- El bloqueo por `Celda_libre` no es un "intento bloqueado" del supervisor: el GDD se corrigió para que solo avise y no reste puntos.
- Al escribir rápido en la consola de reparación, Phaser entregaba varias veces la misma tecla en equipos lentos. Ahora cada tecla se
  atiende una sola vez.

## 3. ¿Qué prompts dieron mejores resultados y cuáles hubo que reescribir? ¿Qué decidió el agente que no estaba en el modelo ni en el GDD?

- Funcionaron mejor los prompts que pedían un criterio medible y una captura ("abre el HUD de una CNC, del brazo y de un AGV y toma
  capturas en las que el estado iluminado coincida con el sprite").
- Hubo que corregir el HUD de máquina (el panel de la guía era muy pequeño y una línea verde atravesaba la pantalla por un filtro sin
  margen) y la primera versión del tutorial (comprobaba el estado actual y se atascaba si el jugador era rápido; ahora lee la bitácora).
- El agente decidió, y quedó escrito en `docs/decisiones_por_confirmar.md`: dónde van las fichas y las barras de la vista de red, el
  tamaño del panel del HUD, las tarjetas de pedidos y las piezas visibles, y los tiempos solo visuales (por ejemplo, el regreso de
  los AGV al depósito).

## 4. ¿Qué mecánica hizo más visible la teoría para el jugador?

Creemos que el **radar con la vista de la red de Petri**: el jugador ve que, después de despachar el AGV1, el radar se pone amarillo y
que la barra de t2a queda en naranja (conflicto). Cuando provoca el deadlock, las barras se ponen rojas. El **botón rojo del
supervisor** (con la regla al pasar el mouse) y el aviso "AGV1 espera: falta Robot_libre" (AND-join) también hicieron visible la teoría.
Esto hay que confirmarlo con el playtest de otro equipo (literal h, todavía pendiente).

## 5. ¿Qué cambiarían con una semana más? ¿Qué parte del modelo de la Fase 2 del curso ya anticipan?

- Hacer el playtest con otro equipo y probar el arrastre y el pellizco en un teléfono real.
- Reemplazar los dibujos en código por sprites con las imágenes generadas (guía 5.4) y seguir ajustando el balance de los turnos.
- Confirmar los resultados con capturas de JFLAP, Supremica y PIPE2.
- De la Fase 2 ya anticipamos la **síntesis del supervisor** (controlabilidad y no bloqueo), el **análisis de acotación y de invariantes**
  de la red de Petri y el **árbol de cobertura** como herramienta de verificación de deadlock.

## 6. Mejoras tras el playtest (última ronda antes de entregar)

- **Qué hicimos:** revisamos el juego con clics y teclas al azar, agregamos ayuda (tecla ? y botón), frases al pasar el mouse, aviso de turno de
  3 s, alerta del radar amarillo con la razón, menú de pausa y guardado del mejor puntaje y los logros, y probamos en tamaños de celular.
- **Qué aprendimos del modelo y qué cambiamos por ello:** medir el balance con el piloto automático nos mostró que el turno 3 era casi
  imposible para una persona (con 7 piezas el piloto ganaba el 70 % con una decisión por segundo y ninguna partida con una cada 2 s). No
  tocamos los valores del GDD por nuestra cuenta: dejamos los números anotados y el equipo decidió **bajar la meta del turno 3 de 7 a 6
  piezas** (las fallas siguen en 30 % y los pedidos cada 12 s). Con la meta nueva el piloto gana 27 de 30 con una decisión por segundo y
  15 de 30 con una cada 1,5 s, pero **sigue sin ganar ninguna con una decisión cada 2 s**: el ajuste ayuda a quien decide rápido, no a quien
  decide más despacio. Si queremos que el turno 3 se gane a un clic cada 2 s, habrá que bajar también las fallas.
- **Qué falló en las pruebas, y por qué no era el juego:** el navegador sin ventana a veces dejaba la pestaña "oculta" y detenía el dibujado, y
  los eventos de teclado sin código virtual no llegaban a Phaser; eso parecía un bloqueo del juego y no lo era. Aprendimos a revisar
  `document.visibilityState` antes de culpar al código.
- **Qué errores sí eran del juego:** la pantalla completa de Phaser lanzaba excepciones (ahora usamos la API del navegador) y un botón nuevo
  tapaba el título del Inspector (ahora la disposición del HUD tiene una prueba que impide encimes).
- **Pendiente:** en un teléfono horizontal pequeño los botones miden unos 30 px en pantalla; cumplir 44 px reales exige rediseñar la barra.

## 7. Del juego «con macros» a un juego de coordinación y velocidad

- **Qué notamos:** una primera versión con botones «Cargar bloque» y «Sacar pieza» escondía el autómata (un clic disparaba 5 eventos) y el
  juego no pedía coordinar nada. El público (adultos que juegan videojuegos) necesita decisiones rápidas, y la guía exige que cada botón dispare un evento.
- **Qué hicimos sin tocar el modelo:** quitamos las macros; una barra de control fija con un botón y una tecla por evento (Z, X, A, C, D, E, V para el
  brazo; F y G para las CNC; Q y W para los AGV) y el panel de máquina con las pestañas «Autómata» y «Acciones». Los pedidos pasaron a ser
  **entregas de metal** que trae un AGV (caja de metal, plazo con cuenta regresiva) sin cambiar la red. Agregamos cuenta 3, 2, 1, racha visual,
  estrellas, sonidos y animaciones. Detalle en `docs/GDD.md`, sección 18.20.
- **Qué nos enseñó la dificultad:** calibramos con jugadores simulados que operan paso a paso. Fue más útil medir «cuántas piezas haría en 180 s» (el
  margen sobre la meta) que solo contar victorias: con eso ajustamos metas, fallas, frecuencia y plazo de las entregas hasta que el experto gane
  el turno 3 con +1, el bueno lo pierda a veces y el lento pierda el 2. La parte formal ayudó: el radar amarillo es justo la señal de que
  las entregas en pareja tientan al deadlock.
- **Pendiente:** medir los fps con F1 en un equipo real y probar las teclas con otro equipo en el playtest (las letras del juego quitaron la
  pantalla completa a la tecla L y la demostración a F2).


---

# Fase 2 (Laboratorio 2): Cadenas de Markov y minería de procesos

Guía *Laboratorio 2: SED con Phaser, Cadenas de Markov y Process Mining*, ficha **D.2** (RoboCell Tycoon). Rama `fase2`. Las
tablas de esta parte salen de scripts que se pueden repetir:

| Qué | Cómo se repite | Datos |
|---|---|---|
| Valores analíticos de la cadena | `python analisis/markov_validacion.py` | `analisis/resultados_python.json` |
| Cadena del juego frente a Python | `node scripts/markov-vs-python.mjs` | `docs/datos/markov_js_vs_python.json` |
| Logs base y mejorado | `node scripts/generar-logs.mjs` | `analisis/logs/entrega/` |
| Minería de procesos | `python analisis/mineria.py` (o `analisis/mineria.ipynb`) | `analisis/salidas/` |
| Pruebas de 5.10 sin navegador | `node scripts/validar-fase2.mjs` | `docs/datos/validacion_fase2.json` |
| Pruebas en el navegador | `node scripts/markov-navegador.mjs <puerto>`, `movil-navegador.mjs`, `juego-navegador.mjs` | `docs/datos/`, `docs/capturas/fase2_*` |

> Aviso: ProM y Disco no se pudieron abrir en el entorno de trabajo automático y Graphviz no se pudo instalar (pide permisos de
> administrador). Todo el análisis se hizo con PM4Py y las figuras se dibujaron con matplotlib (decisión F2-A25). Las filas que
> piden ProM o Disco quedan **por completar** por el equipo.

# Parte 4. Modelo estocástico validado (sección 5.2 e)

| Cadena | Estados | Paso k (tiempo de juego) | π^(0) | ¿Ergódica o absorbente? | Clases y periodo | Archivo |
|---|---|---|---|---|---|---|
| Herramienta_CNC (una por CNC) | Nueva, Desgaste_Medio, Alerta_Vibracion, Ruptura | 1 fresado = 10 s | (1; 0; 0; 0) | Ergódica (versión absorbente para la vida útil) | 1 clase, periodo 1 | `analisis/markov_validacion.py` |

| Resultado | Valor en Python | Interpretación en el juego |
|---|---|---|
| π^(5) desde π^(0) | (0,4869; 0,3515; 0,1233; 0,0383) | Tras 5 fresados (50 s) una herramienta nueva tiene 3,8 % de estar rota en ese paso |
| π (estado estacionario) | (0,4301; 0,3226; 0,1828; 0,0645) | 6,45 % de los fresados terminan en Ruptura a largo plazo |
| t (pasos hasta la absorción) | 14,5 desde Nueva | Una herramienta nueva dura en promedio 145 s de fresado |
| Tiempo medio de retorno | 15,5 pasos a Ruptura | Una ruptura cada 155 s de fresado por CNC |
| Matriz B | (1; 1; 1) | Sin cambio preventivo toda herramienta termina rota |
| Frecuencias empíricas en 10 000 pasos | (0,4405; 0,3206; 0,1734; 0,0655) | La simulación con semilla reproduce π |
| Diferencia máxima entre frecuencias y π | 0,0104 | Menor que 0,02 |

| Elemento del log | Definición en el proyecto |
|---|---|
| Case_ID | Pieza o chasis, `PZA-0001`: desde que llega su entrega de metal (o desde que se carga, si no hubo chasis) hasta que se despacha o se desecha |
| Actividades (en orden normativo) | Recibir_chasis → Transportar_AGV → Cargar_CNC → Fresar → Descargar_CNC → Inspeccionar → Despachar. Desvíos: Fresar repetido, Desechar_pieza, sin chasis |
| Resource_ID | CNC_1, CNC_2, Brazo, AGV_1, AGV_2, Inspector |
| Markov_State que se registra | Estado de `Herramienta_CNC` de la CNC del caso al terminar el evento |
| Modelo normativo (BPMN o Workflow Net) | Workflow Net secuencial de 7 transiciones (`analisis/modelo_normativo.pnml`, sólida según Woflan) |

**Reloj de simulación en lugar de `Phaser.Time.TimerEvent` (decisión F2-7).** La guía sugiere un temporizador de Phaser para el paso
k. El juego usa su propio reloj de simulación (`src/sed/reloj.js`), el mismo de la Fase 1, por tres razones: (1) el núcleo `src/sed/`
no puede depender de Phaser ni del DOM, y así la cadena se prueba con `node --test`; (2) la velocidad x1 a x8 y la pausa se aplican a
todo (autómatas, red y cadena) con un solo reloj, sin temporizadores que se desincronicen; (3) el modo rápido y
`scripts/generar-logs.mjs` corren el mismo núcleo sin dibujar y dan el mismo log que el navegador, byte a byte. En la pantalla, k
avanza con el reloj del juego igual que lo haría con un `TimerEvent`.

# Parte 5. Minería de procesos (sección 5.9)

## 5.a) Logs analizados

| Log | Casos | Eventos (CSV / XES) | Tiempo simulado | Política |
|---|---|---|---|---|
| `analisis/logs/entrega/base.csv` | 300 | 1958 / 3916 | 4222 s | Piloto automático del GDD (semilla 2026) |
| `analisis/logs/entrega/mejorado.csv` | 300 | 1902 / 3804 | 4022 s | La misma, con el cambio preventivo en Alerta_Vibracion |

Variantes del log base: 194 casos siguen la secuencia normativa completa, 86 empiezan en Cargar_CNC (sin chasis), 15 repiten
Cargar_CNC → Fresar y 5 tienen los dos desvíos.

## 5.b) Descubrimiento (Discovery)

| Algoritmo | Herramienta | N.º de actividades y de arcos | ¿Aparece el retrabajo o el desvío esperado? | Observación |
|---|---|---|---|---|
| DFG | PM4Py | 7 actividades, 10 arcos (con inicio y fin) | Sí: Fresar → Cargar_CNC (20) e inicio → Cargar_CNC (91) | `analisis/salidas/dfg.png` |
| Alpha Miner | PM4Py | 7 transiciones, 7 lugares, 13 arcos | No: no es sólida y no representa el bucle corto | Falla con el ciclo de longitud 2 Cargar_CNC ↔ Fresar, como anticipa la guía (`alpha.png`) |
| Heuristic Miner (red causal) | PM4Py | 7 actividades, 7 arcos con dependencia ≥ 0,9 | Sí: bucle de longitud 2 Fresar → Cargar_CNC (20) | Dependencias de 0,995 a 0,997 en la secuencia principal (`heuristic_causal_net.png`) |
| Inductive Miner (Process Tree y BPMN) | PM4Py | 7 transiciones y 2 silenciosas, 8 lugares, 18 arcos | Sí: `×(τ, →(Recibir_chasis, Transportar_AGV))` y `↺(Fresar, τ)` | Workflow Net sólida (`process_tree.png`, `bpmn.png`, `inductive_petri.png`) |
| Inductive Visual Miner o Heuristics Net | ProM o Disco | **Por completar** | **Por completar** | Repetir en ProM o Disco con el mismo CSV |

Process Tree: `→( ×(τ, →(Recibir_chasis, Transportar_AGV)), Cargar_CNC, ↺(Fresar, τ), Descargar_CNC, Inspeccionar, Despachar )`.

## 5.c) Verificación de conformidad (Conformance)

| Métrica | Valor | Interpretación |
|---|---|---|
| Fitness por replay de tokens | 0,951 (64,7 % de las trazas ajustan) | El log casi siempre cabe en el modelo normativo |
| Fitness por alineamientos | 0,945 | Cada caso desviado necesita entre 2 y 4 movimientos para alinearse |
| Precisión | 1,000 | El modelo normativo es una secuencia: no permite nada que el log no haga |
| Casos con desvío (n y %) | 106 (35,3 %) | 86 sin chasis, 15 con Fresar repetido, 5 con los dos |
| Desvío más frecuente y su causa | Faltan Recibir_chasis y Transportar_AGV (86 casos) | El brazo cargó un bloque con la cola de chasis vacía: los AGV traen metal más despacio de lo que fresan las 2 CNC, o una entrega se atendió tarde (bloqueo AGV–robot de la Fase 1). Es una decisión del diseño del log (F2-1), no un error |

| Case_ID | Traza en el log | Movimiento del diagnóstico | Causa en el juego |
|---|---|---|---|
| PZA-0001 | Cargar_CNC → Fresar → Descargar_CNC → Inspeccionar → Despachar | Solo en el modelo: Recibir_chasis y Transportar_AGV (fitness 0,833) | Sin chasis: es la primera pieza y todavía no había llegado ninguna entrega de metal (decisión del jugador y ritmo de los AGV) |
| PZA-0023 | Recibir_chasis → Transportar_AGV → Cargar_CNC → Fresar → Cargar_CNC → Fresar → Descargar_CNC → Inspeccionar → Despachar | Solo en el log: Cargar_CNC y Fresar (fitness 0,875) | Estado de Markov: el primer fresado terminó en Ruptura (`falla_husillo` por δ a los 4,7 s); tras la reparación la pieza volvió a cargarse y fresarse (retrabajo, F2-3) |
| PZA-0056 | Cargar_CNC → Fresar → Cargar_CNC → Fresar → Descargar_CNC → Inspeccionar → Despachar | Los dos anteriores (fitness 0,714) | Sin chasis y Ruptura en el mismo caso |

Ningún desvío es un error del simulador: todos los permite el modelo formal de la Fase 1 (el brazo puede cargar sin entrega
pendiente y la CNC pasa de Fresando a Falla por δ). No hubo casos con Desechar_pieza en los 300 casos (ninguna pieza sufrió dos
Rupturas).

## 5.d) Desempeño (Performance) y mejora (Enhancement)

| Actividad | Casos | Servicio medio (min) | Espera media (min) | Espera total (min) |
|---|---|---|---|---|
| Descargar_CNC | 300 | 0,052 | 0,071 | **21,183** |
| Cargar_CNC | 300 | 0,051 | 0,050 | 15,883 |
| Fresar | 300 | 0,161 | 0,035 | 11,350 |
| Transportar_AGV | 209 | 0,169 | 0,003 | 0,583 |
| Inspeccionar | 300 | 0,050 | 0,001 | 0,367 |
| Despachar | 300 | 0,033 | 0,000 | 0,000 |
| Recibir_chasis | 209 | 0,000 | 0,000 | 0,000 |

- **Cuello de botella:** Descargar_CNC (21,2 min de espera total): la CNC ya terminó y la pieza espera a que el brazo la saque.
- **Recurso más cargado:** el Brazo (32,1 min de servicio), seguido de AGV_1 (30,3) y CNC_1 (28,8). El brazo atiende las dos CNC y es
  el mismo recurso que causa el bloqueo AGV–robot de la Fase 1.
- **Tiempo de ciclo:** media 0,64 min (38,7 s), máximo 1,33 min.
- **Pregunta 9 (relación con la cadena):** las 20 Rupturas del log base hacen perder **4,58 min** (desde el Fresar roto hasta que la
  pieza vuelve a fresarse: reparación con la consola y recarga), el **9,3 %** de toda la espera del log (49,4 min). En la práctica,
  π_Ruptura = 0,0645 por fresado · 320 fresados ≈ 20,6 rupturas esperadas, y en los casos del log se observaron 20. La espera antes de Fresar (11,4 min)
  la explica sobre todo el brazo, no la herramienta.
- **Mejora propuesta e implementada (punto 10):** cambio preventivo en Alerta_Vibracion (la política del piloto lo hace en cuanto
  la herramienta entra en Alerta). Log `analisis/logs/entrega/mejorado.csv`, misma semilla.

| Indicador | Log base | Log mejorado | Cambio (%) |
|---|---|---|---|
| Tiempo de ciclo medio (min) | 0,644 | 0,626 | −2,8 |
| Espera total en el cuello de botella, Descargar_CNC (min) | 21,183 | 24,533 | +15,8 |
| Casos cerrados en el turno (por 180 s) | 12,78 | 13,41 | +5,0 |
| Fitness contra el modelo normativo (alineamientos) | 0,945 | 0,949 | +0,3 |
| Uso del recurso más cargado, Brazo (min) | 32,13 | 31,35 | −2,4 |
| Piezas que repiten Fresar | 20 | 2 | −90,0 |

La mejora cumple su objetivo con la herramienta (de 20 a 2 piezas con retrabajo) y sube la producción un 5 %, pero no ataca el
cuello de botella: la espera en Descargar_CNC sube porque, sin rupturas, las CNC terminan más piezas y el brazo sigue siendo uno
solo. La siguiente mejora sería de prioridad del brazo (descargar antes de cargar), no de mantenimiento. Figura:
`analisis/salidas/comparacion_base_mejorado.png`.

## 5.e) Preguntas guía de la ficha D.2

- **¿Qué porcentaje de piezas repite Fresar y cuánto se acerca a la probabilidad de Ruptura durante un fresado?** 20 de 300
  piezas (**6,67 %**) en el log base; 20 de 320 fresados (**6,25 %**) terminan en Ruptura. π_Ruptura = **6,45 %**: las dos cifras
  quedan a 0,2 puntos de π. Con el cambio preventivo baja a 0,67 %.
- **¿Qué desvíos causan los bloqueos AGV–robot de la Fase 1?** No rompen el orden de las trazas (no hubo reintentos por
  interbloqueo en los 300 casos), pero se ven de dos formas: casos **sin chasis** (91 de 300 empiezan en Cargar_CNC: el brazo
  estaba libre antes de que llegara metal) y **espera de Transportar_AGV** sobre los 9 s nominales (104 de 209 transportes, 4,0 min
  en total), que es el tiempo que el AGV espera a que el robot lo atienda.

# Parte 6. Pruebas y ajuste (sección 5.10)

## 6.a) Criterios del GDD

| Criterio de aceptación | Cómo se prueba | ¿Cumple? | Observación |
|---|---|---|---|
| La Fase 1 sigue funcionando: autómatas, red de Petri, radar y npm test | `npm test`, `npm run pruebas` y `node scripts/juego-navegador.mjs` | Sí | 213 de 213 pruebas; 68 comparaciones modelo–juego sin diferencias y 16 de 16 criterios del GDD; `juego-navegador.mjs`: 85 comprobaciones de la Fase 1 y del tutorial, 0 errores de página |
| Cada entidad cambia de estado de Markov en cada paso k y se ve en el mapa | 300 pasos con el piloto a x8 (`markov-navegador.mjs`, 5.7.2) | Sí | Color e ícono por estado en cada CNC (`docs/capturas/fase2_572_300_pasos.png`) |
| Los estados de Markov disparan los eventos no controlables de la Fase 1 por δ | Historial del autómata de cada CNC frente al log | Sí | Cada Ruptura de los 300 pasos disparó su `falla_husillo` (mismo número de rupturas y fallas); en `validar-fase2.mjs` los 710 y 553 eventos de las CNC coinciden en orden con el log |
| El panel muestra P, π^(n), π o t iguales a Python | Comparar con `resultados_python.json` | Sí | π^(5) con diferencia 6,9e-18; π, t, N y B iguales (`fase2_573_*`, `fase2_574_largo_plazo.png`) |
| La P estimada pasa la prueba chi-cuadrado | «Datos de la partida» tras 1000 pasos | Sí | En el navegador (1003 pasos de las 2 CNC): χ² = 7,28, gl = 4, p = 0,122 (`docs/datos/fase2_1000_pasos.json`, `fase2_574_datos_partida.png`) |
| La misma semilla produce la misma partida y el mismo log | Generar dos logs y compararlos | Sí | CSV y XES idénticos byte a byte; el log del modo rápido del navegador es igual al de Node (1958 eventos) |
| El CSV y el XES se descargan y cargan en PM4Py, ProM o Disco | Exportar y abrir | Sí en PM4Py; ProM y Disco **por completar** | `pm4py.read_xes` lee 300 trazas y 3916 eventos; el CSV abre con las 7 columnas |
| El log tiene al menos 200 casos completos y 1000 eventos | Contar en PM4Py | Sí | 300 casos completos y 1958 eventos (3916 en el XES) |
| HUD completo en las zonas del GDD y 4 logros nuevos con aviso | Comparar con GDD 19.6 y 19.10 | Sí | `fase2_577_hud.png` y `fase2_577_resultados.png`; logros probados en `test/logros_fase2.test.js` |
| Cambio preventivo solo en Alerta_Vibracion, +30 y sin perder la pieza (GDD 19.9) | `test/herramientas.test.js` y tutorial | Sí | El botón y las teclas Y y U solo se habilitan en Alerta_Vibracion |
| La compra de repuestos usa la red aparte y no cambia la red de la Fase 1 (GDD 19.3) | `markov-navegador.mjs` 5.7.4 | Sí | Repuestos 0 → 1, −20 puntos, marcado de la red de la Fase 1 igual |
| Nada encimado en el HUD (guía 5.8) | `node scripts/solapes-navegador.mjs` | Sí | 72 comprobaciones sin textos encimados (se acortaron 2 textos de la Fase 2 en «Controles» y en la ayuda) |

## 6.b) Validación estadística del motor estocástico

1000 transiciones de las herramientas **dentro del juego** (las 2 CNC, piloto automático, semilla 2026; `validar-fase2.mjs`):

| Estado | π teórico | Frecuencia observada en el juego | Diferencia | ¿Dentro de 0,02? |
|---|---|---|---|---|
| Nueva | 0,4301 | 0,3600 | −0,0701 | No |
| Desgaste_Medio | 0,3226 | 0,3550 | +0,0324 | No |
| Alerta_Vibracion | 0,1828 | 0,2180 | +0,0352 | No |
| Ruptura | 0,0645 | 0,0670 | +0,0025 | Sí |

| Prueba chi-cuadrado | Valor |
|---|---|
| Transiciones observadas | 1000 (sin contar los pasos forzados del cambio preventivo) |
| Estadístico χ² y grados de libertad | 6,264 con 4 gl |
| Valor p | 0,180 |
| Conclusión (α = 0,05) | No se rechaza P: las transiciones del juego siguen la matriz |

En la partida del navegador (`markov-navegador.mjs`, piloto a x8 hasta 1003 pasos de las 2 CNC) las cuatro frecuencias sí quedan a
0,02 de π:

| Estado | π teórico | Frecuencia en el navegador (1003 pasos) | Diferencia | ¿Dentro de 0,02? |
|---|---|---|---|---|
| Nueva | 0,4301 | 0,4227 | −0,0074 | Sí |
| Desgaste_Medio | 0,3226 | 0,3190 | −0,0036 | Sí |
| Alerta_Vibracion | 0,1828 | 0,1894 | +0,0066 | Sí |
| Ruptura | 0,0645 | 0,0688 | +0,0043 | Sí |

Con χ² = 7,28, gl = 4 y p = 0,122 tampoco se rechaza P. En la corrida de Node, con 1000 pasos las frecuencias de tres estados se
alejan más de 0,02 de π: los pasos de una cadena no son independientes (una
herramienta pasa varios pasos seguidos en Desgaste_Medio o Alerta) y las dos empiezan en Nueva, así que 1000 pasos son pocos para
las frecuencias. La prueba sobre las **transiciones** no rechaza P, y con 10 000 pasos las cuatro frecuencias quedan a 0,02 de π
(máximo 0,0113; χ² = 5,12, p = 0,275). No se cambió la matriz ni la semilla (`docs/modelo/markov.md` §12).

## 6.c) Fidelidad del log

Tres casos del CSV de entrega comparados con el historial del autómata de su CNC (lo que muestra la pestaña «Acciones» del HUD de
máquina), con los tiempos del reloj de simulación:

| Case_ID | Traza en el log | Lo que se observó en el juego (autómata de la CNC) | ¿Coincide? |
|---|---|---|---|
| PZA-0004 | Recibir_chasis → Transportar_AGV → Cargar_CNC → Fresar → Descargar_CNC → Inspeccionar → Despachar | CNC 2: cargar (37 s), iniciar_fresado (39 s), fin_fresado (49 s), descargar (56 s); herramienta en Nueva | Sí |
| PZA-0001 | Cargar_CNC → Fresar → Descargar_CNC → Inspeccionar → Despachar | CNC 1: cargar (4 s), iniciar_fresado (6 s), fin_fresado (16 s), descargar (19 s) | Sí (sin chasis: no hubo entrega antes) |
| PZA-0023 | Recibir_chasis → Transportar_AGV → Cargar_CNC → Fresar → Cargar_CNC → Fresar → Descargar_CNC → Inspeccionar → Despachar | CNC 1: cargar (302 s), iniciar_fresado (304 s), falla_husillo (308,7 s, Ruptura), cargar (313 s), iniciar_fresado (315 s), fin_fresado (325 s), descargar (332 s) | Sí (el Fresar repetido tiene causa: Ruptura) |

Además, en el navegador las 10 filas de la lista del HUD (tecla L) aparecen en el CSV exportado en ese momento con el mismo caso,
actividad, recurso y horas (`docs/datos/navegador_510.json`, `docs/capturas/fase2_510_lista_log.png`). Ninguna actividad falta ni
aparece duplicada sin causa.

## 6.d) Prueba de controles alternos

Teclado y mouse con `markov-navegador.mjs`; táctil con eventos de toque emulados en Edge sin ventana a 844 × 390
(`movil-navegador.mjs`, captura `fase2_510_movil_panel.png`). **Falta probarlo en un celular real.**

| Acción | Mouse y teclado | Táctil | ¿Funciona? (sí/no) |
|---|---|---|---|
| Abrir el panel de Markov | M o clic derecho en una CNC | Botón «Markov» (y la X para cerrar) | Sí |
| Cambiar de pestaña y mover n | Clic y deslizador | Tocar la pestaña y arrastrar (n 3 → 8) | Sí |
| Ver los últimos eventos | L | Botón «Ver últimos 10 eventos» del menú Log (nuevo, F2-A28) | Sí |
| Exportar el log | E | Botón «Log» → «CSV» | Sí (descarga `robocell_semilla2026_2026-01-01.csv`) |
| Velocidad de simulación | 1, 2, 4, 8 | Botón x8 | Sí |

## 6.e) Prueba de rendimiento

Edge sin ventana usa SwiftShader (sin GPU) y no llega a 60 fps con ningún juego; por eso se mide además el tiempo de CPU por cuadro
(update de cada escena y dibujo), que sí es comparable. El panel suma entre 0,1 y 0,2 ms por cuadro.

| Momento | fps sin panel | fps con panel abierto | CPU por cuadro (sin / con panel) | Equipo y navegador |
|---|---|---|---|---|
| Inicio del turno (turno en curso a x1) | 19,2 | 20,2 | 2,16 / 1,95 ms | Edge 158 sin ventana, SwiftShader |
| Velocidad x8 con 300 casos en el log | 25,9 | 21,2 | 2,02 / 2,17 ms | Edge 158 sin ventana, SwiftShader |
| Exportación del log (CSV y XES) | 27,3 | 22,9 | 1,92 / 2,11 ms (exportar: 21 ms con 300 casos; 65 ms con 982) | Edge 158 sin ventana, SwiftShader |
| Los tres momentos con F1 en un equipo normal | **Por completar** | **Por completar** | | Equipo del equipo |

Ajuste hecho en esta prueba: al adelantar mucho la simulación de golpe, cada paso de la cadena creaba su etiqueta «Herramienta: …»
y se apilaban miles; ahora cada CNC tiene una sola etiqueta viva (`src/entidades/EntidadCNC.js`).

## 6.f) Prueba de juego con otro equipo (playtest)

| Observación del otro equipo | Cambio realizado | Sección a la que se regresó |
|---|---|---|
| **Por completar** (no se ha hecho el playtest de la Fase 2) | | |

# Parte 7. Despliegue y entrega (sección 5.11)

| Dato | Valor |
|---|---|
| Nombre del archivo ZIP | `entrega/Grupo2_RoboCell_Fase2.zip` |
| Tamaño del archivo ZIP (MB) | 0,085 (2 archivos: `index.html` y `assets/index-*.js`; límite de Moodle: 5 MB) |
| Enlace de previsualización del aula virtual | **Por completar** (lo sube el equipo) |
| Resultado de npm test (pruebas aprobadas / total) | 213 / 213 (y `npm run pruebas`: 68 comparaciones sin diferencias, 16 de 16 criterios) |
| ¿El log se descarga desde la previsualización? | Sí, desde el ZIP descomprimido y servido como archivos estáticos (`node scripts/zip-navegador.mjs`): «Generar log» deja el CSV y el XES en la carpeta de descargas (el CSV es idéntico al log base de Node) y el botón CSV de una partida también descarga. En el aula virtual: **por completar** |
| Lista de 5.5.1 | Phaser por CDN (4.2.1), `base: './'`, sin `import` de Phaser, `dist/` de 0,28 MB, sin 404 en `npm run preview` |

# Parte 8. Postmortem de la Fase 2 (sección 5.14 b)

Las respuestas con datos salen de este informe. Las opiniones del equipo quedan **por completar**: no se inventan.

## 1. ¿Qué funcionó bien en la formulación de la cadena, el diseño del log, el código y el análisis?

- La cadena se validó primero en Python y después el juego reprodujo los mismos números (π, t, B y P(Ruptura en n) con error menor
  que 1e-6), lo que dejó la matriz fuera de discusión al programar.
- Usar la pieza como caso y la cola de chasis (F2-1) permitió un log con la secuencia de la ficha D.2 sin cambiar la red de Petri ni
  los autómatas de la Fase 1.
- El mismo núcleo sin Phaser sirve para jugar, para el modo rápido del navegador y para los logs de Node, que salen idénticos.
- Opinión del equipo: **por completar**.

## 2. ¿Qué diferencias aparecieron entre los números de Python y los del juego, y cómo se resolvieron?

- Los valores analíticos coinciden. Las frecuencias no: Python (NumPy) y el juego (mulberry32) usan generadores distintos, así que
  las secuencias no son las mismas y se comparan con tolerancia.
- Con 1000 pasos dentro del juego las frecuencias se alejan hasta 0,07 de π, aunque la chi-cuadrado no rechaza P. Se resolvió
  midiendo también 10 000 pasos (diferencia máxima 0,011) y explicando la correlación entre pasos; no se tocó la matriz.
- Opinión del equipo: **por completar**.

## 3. ¿Qué mostró el log que no se veía jugando? ¿Qué desvío o cuello de botella fue una sorpresa?

- El 30 % de las piezas (91 de 300) empieza sin chasis: los AGV traen metal más despacio de lo que fresan las dos CNC.
- El cuello de botella es Descargar_CNC por culpa del brazo, no la herramienta: la mejora de mantenimiento redujo el retrabajo un
  90 % pero aumentó la espera en Descargar_CNC.
- Qué les sorprendió: **por completar**.

## 4. ¿Qué prompts dieron mejores resultados y cuáles hubo que reescribir? ¿Qué decidió el agente que no estaba en el modelo ni en el GDD?

- Prompts 33 y 34 de `PROMPTS.md`. Valoración del equipo: **por completar**.
- Decisiones del agente que no estaban en el modelo ni en el GDD: F2-A1 a F2-A28 de `docs/decisiones_por_confirmar.md` (momento del
  paso de la cadena, red de repuestos aparte, +25 por almacén justo, el botón táctil de la lista del log, figuras con matplotlib,
  ruta de los logs de entrega, entre otras).

## 5. ¿La mejora propuesta funcionó? ¿Qué cambiarían si tuvieran una semana más?

- Sí en lo que buscaba: piezas que repiten Fresar de 20 a 2 (−90 %), casos por turno +5,0 % y ciclo medio −2,8 %. No mejoró el
  cuello de botella (el brazo).
- Qué cambiarían: **por completar**.
