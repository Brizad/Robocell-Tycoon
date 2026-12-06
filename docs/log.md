# Event Log de RoboCell Tycoon (Fase 2)

Escrito con la habilidad `analista-procesos`. Define qué se registra de cada partida, para exportarlo en CSV y XES (guía 5.7.5 y
5.7.6) y analizarlo con PM4Py, ProM o Disco (guía 5.9). Análisis principal del proyecto: **Conformance Checking** (ficha D.2 y
documento de revisión del docente, sección 3.2).

> **Estado: PROPUESTA, pendiente de confirmar por el equipo.** La ficha D.2 describe un proceso (AGV que transporta el chasis,
> inspección y despacho) que el simulador de la Fase 1 no tiene. Aquí se propone cómo leer cada actividad en los eventos que el
> juego ya produce, **sin cambiar la red de Petri ni los autómatas**. Las preguntas abiertas están en la sección 8 y en
> `docs/decisiones_por_confirmar.md` (Fase 2). El registrador (5.7.5) no se programa hasta cerrarlas.

## 1. Esquema fijo del log

| Columna | Contenido |
|---|---|
| Case_ID | `PZA-0001`, `PZA-0002`… en el orden en que se crean los casos |
| Activity | Nombre exacto de la sección 3 |
| Timestamp_Inicio / Timestamp_Fin | ISO 8601 con milisegundos: `FECHA_BASE_LOG` (`2026-01-01T06:00:00.000Z`) + tiempo de simulación. Nunca la hora del computador |
| Resource_ID | `CNC_1`, `CNC_2`, `Brazo`, `AGV_1`, `AGV_2`, `Inspector` |
| Markov_State | Estado de la cadena `Herramienta_CNC` de la CNC del caso en el instante del evento (`docs/modelo/markov.md`) |
| Lifecycle | `start` o `complete` (en el CSV una fila por actividad con las dos marcas; en el XES dos eventos) |

Atributos de caso: `turno` (1, 2 o 3), `semilla`, `cnc` (la CNC donde se fresó) y `resultado` (`terminada`, `desechada` o
`incompleta`).

**Tiempo a lo largo de la partida.** El reloj de la Fase 1 vuelve a 0 en cada turno. Para que las marcas sean crecientes, el
registrador suma el tiempo de los turnos anteriores: marca = `FECHA_BASE_LOG` + (tiempo acumulado de la partida + t del turno).

## 2. El caso: la pieza (PZA-0001)

- **Se crea** cuando el brazo mete un bloque en bruto en una CNC (evento `c` cargar, compartido CNC y Brazo). Es el primer
  momento en que el modelo sabe que existe una pieza: los bloques de la Entrada son infinitos y solo visuales (decisión 1 de la
  Fase 1), y la CNC pasa de Libre a Cargado. Su primera actividad, `Recibir_chasis`, lleva como inicio el `m` que ya había mandado
  el brazo a esa CNC (sección 8.5).
- **Termina** en una actividad final: `Descargar_CNC` (pieza terminada) o `Desechar_pieza` (la herramienta se rompió).
- Los casos abiertos al terminar el turno (por tiempo, por meta cumplida o por interbloqueo) se marcan `resultado = incompleta`.

## 3. Actividades y su evento en el juego

Todas salen de eventos del núcleo (δ de los autómatas y disparos de la red), nunca de las escenas.

| Actividad (nombre exacto) | Inicio | Fin | Recurso | ¿En el juego? |
|---|---|---|---|---|
| `Recibir_chasis` | `m` (tr_ir) del brazo hacia la CNC Libre que luego se carga | `l` llegar (2 s después) | Brazo | Sí: el brazo trae el bloque de la Entrada |
| `Transportar_AGV` | — | — | AGV_1 / AGV_2 | **No ligado a la pieza.** El AGV trae metal a la mesa; no lleva piezas (ver 8.1) |
| `Cargar_CNC` | `a` abrir_mandril frente a la CNC | `c` cargar (CNC: Libre → Cargado) | Brazo | Sí |
| `Fresar` | `i` iniciar_fresado (Cargado → Fresando) | `f` fin_fresado (→ Terminado) o `x` falla_husillo (→ Falla) | CNC_1 / CNC_2 | Sí |
| `Descargar_CNC` | `m` (tr_ir) del brazo hacia la CNC en Terminado | `d` descargar (Terminado → Libre) | Brazo | Sí. **Actividad final** |
| `Inspeccionar` | — | — | Inspector | **No existe** (ver 8.2) |
| `Despachar` | — | — | — | **No existe** (ver 8.2) |
| `Desechar_pieza` | `x` falla_husillo (Fresando → Falla) | `r` reset con la palabra válida (Falla → Libre) | CNC_1 / CNC_2 | Sí: tras `c i x r` la CNC queda Libre y el bloque se pierde. **Actividad final alternativa** |

Entre el fin de una actividad y el inicio de la siguiente el caso **espera**: por ejemplo, de `f` a la salida del brazo hacia la
CNC (espera del brazo, que puede estar ocupado con la otra CNC o con un AGV que tiene la ficha `Robot_libre`). Esa espera es la que
mide el análisis de desempeño.

## 4. Modelo normativo

El proceso ideal de una pieza ya está en el **autómata de la CNC** de la Fase 1 (`CNC.jff`): ciclo normal `c i f d` y ciclo con
falla `c i x r`. La red de Petri de la Fase 1 (`robocell.pnml`) modela los AGV, la mesa y el robot, no las piezas, así que no sirve
sola como modelo normativo de este caso.

Secuencia normativa propuesta (Workflow Net con un lugar inicial y uno final):

```
Recibir_chasis → Cargar_CNC → Fresar → Descargar_CNC
```

- Una traza que termina en `Desechar_pieza` es un **desvío** (ruta alternativa que el modelo normativo no tiene). Es el desvío que
  produce la Ruptura de la cadena de Markov.
- `analisis/modelo_normativo.pnml` se dibuja en la sección 5.9 a partir de esta secuencia (PIPE2 o WoPeD) con una transición por
  actividad y el mismo nombre del log.

Relación con Markov que se quiere medir (pregunta guía de la ficha): el porcentaje de piezas desechadas debería acercarse a la
probabilidad de que la herramienta entre en Ruptura durante un fresado (π_Ruptura = 0,0645 a largo plazo) y quedar por debajo si
el jugador hace el cambio preventivo en Alerta_Vibracion.

## 5. Recursos

| Recurso | Qué es en el juego | Actividades |
|---|---|---|
| `CNC_1`, `CNC_2` | Las dos fresadoras (autómata CNC ×2) | Fresar, Desechar_pieza |
| `Brazo` | El robot (autómata Brazo, ficha `Robot_libre`) | Recibir_chasis, Cargar_CNC, Descargar_CNC |
| `AGV_1`, `AGV_2` | Carritos que traen metal (autómata AGV ×2, transiciones t1a…t2c) | Ver 8.1 |
| `Inspector` | No existe en el juego | Ver 8.2 |

## 6. Markov_State que se registra

En cada evento se guarda el estado de la herramienta de la CNC del caso **en ese instante** (Nueva, Desgaste_Medio,
Alerta_Vibracion o Ruptura). En el CSV, que tiene una fila por actividad, va el estado al terminar la actividad; en el XES cada
evento `start` y `complete` lleva el suyo (`markov:state`). Así se puede filtrar por estado (por ejemplo, cuánto espera una pieza
cuando la herramienta está en Alerta_Vibracion).

## 7. Tabla del log para el informe (sección 5.2 e)

| Elemento del log | Definición en el proyecto |
|---|---|
| Case_ID | Pieza o chasis, `PZA-0001`: un bloque desde que el brazo lo trae a una CNC hasta que sale terminado o se desecha |
| Actividades (en orden normativo) | Recibir_chasis → Cargar_CNC → Fresar → Descargar_CNC. Desvío: Desechar_pieza |
| Resource_ID | CNC_1, CNC_2, Brazo (AGV_1, AGV_2 e Inspector según la sección 8) |
| Markov_State que se registra | Estado de `Herramienta_CNC` de la CNC del caso al momento del evento |
| Modelo normativo (BPMN o Workflow Net) | Workflow Net secuencial de 4 transiciones, sacada del ciclo normal `c i f d` del autómata CNC |

## 8. Preguntas abiertas (el equipo decide; no se programan sin respuesta)

### 8.1 El AGV no transporta piezas

En la ficha el AGV lleva el chasis a la CNC (`Transportar_AGV`). En nuestro juego el AGV trae **metal a la mesa** y la red de la
Fase 1 no liga ninguna entrega con ninguna pieza (GDD 5.1: «Pedidos independientes de las piezas»). Opciones:

- **A (recomendada):** la traza de la pieza no lleva `Transportar_AGV`. Las entregas de metal van en un **segundo log** (como hace
  MineSafe, ficha D.14) con caso `ENT-0001`: `Llegar_entrega` (llega el aviso) → `Transportar_AGV` (`v` → `g`) →
  `Descargar_AGV` (`u` → `z`, t1b/t2b y t1c/t2c), recurso AGV_1 o AGV_2. Cada ciclo se asigna a la entrega más antigua, como ya hace
  el juego al cerrar el ciclo (decisión 6 del GDD). Los bloqueos AGV–robot se ven en la traza de la pieza como espera antes de
  `Recibir_chasis` o `Descargar_CNC` (el brazo no puede salir mientras un AGV tiene `Robot_libre`).
- **B:** ligar cada entrega de metal con el bloque que se carga después (la primera entrega con el primer bloque…). Es una relación
  que el modelo no tiene: el log la inventaría.
- **C:** dejar los AGV fuera del log.

### 8.2 Inspeccionar y Despachar no existen

- **A (recomendada):** el caso termina en `Descargar_CNC` y el modelo normativo de RoboCell queda con 4 actividades. Se explica en
  el informe que la celda de la Fase 1 no tiene estación de inspección ni de despacho.
- **B:** agregar al juego una estación nueva (Inspector) con su propio autómata. Cambia el modelo y el GDD: habría que validarla
  como en la Fase 1.

### 8.3 ¿Qué pasa con la pieza tras una Ruptura?

- **A (recomendada, es lo que hace el modelo):** `c i x r` deja la CNC Libre sin pieza. El caso termina en `Desechar_pieza` y el
  siguiente bloque es un caso nuevo. El desvío que se mide es «piezas desechadas» frente a la probabilidad de Ruptura.
- **B:** la misma pieza se vuelve a cargar después de la reparación (el registrador asigna el siguiente `c` en esa CNC al caso
  abierto). Aparece `Fresar` repetido, que es el desvío que nombra la ficha, pero el juego tendría que mostrar el bloque volviendo a
  la Entrada (cambio solo visual) y el registrador elegiría qué bloque es cuál.

### 8.4 Reintentos

Tras un interbloqueo el jugador puede reintentar desde el último marcado verde: el reloj vuelve atrás. Propuesta: los casos abiertos
del intento abandonado se cierran como `incompleta` (atributo `intento`) y el tiempo del log sigue creciendo (no se borran eventos:
el analista dice qué se filtra y por qué).

### 8.5 Brazo que va y vuelve sin cargar

Si el brazo sale hacia una CNC Libre y vuelve sin cargar (`m l m`), no se crea ningún caso: `Recibir_chasis` se registra solo cuando
llega el `c` (el inicio es el `m` que ya ocurrió; no se inventa ningún evento).
