# Event Log de RoboCell Tycoon (Fase 2)

Escrito con la habilidad `analista-procesos`. Define qué registra cada partida, cómo se exporta en CSV y XES (guía 5.7.5 y 5.7.6) y
cómo se analiza con PM4Py, ProM o Disco (guía 5.9). Análisis principal del proyecto: **Conformance Checking** (ficha D.2 y
documento de revisión del docente, sección 3.2).

> **Estado: decidido por el equipo** (respuestas a F2-1, F2-2 y F2-3 en `docs/decisiones_por_confirmar.md`). La red de Petri y los
> autómatas de la Fase 1 **no cambian**: todo lo que no existe en el modelo (la cola de chasis, la inspección y el despacho, el
> retrabajo) vive solo en la telemetría (`src/telemetria/registrador.js`) y se arma con los eventos que el núcleo ya produce.

## 1. Esquema fijo del log

| Columna | Contenido |
|---|---|
| Case_ID | `PZA-0001`, `PZA-0002`… en el orden en que se crean los casos (único en toda la partida) |
| Activity | Nombre exacto de la sección 3 |
| Timestamp_Inicio / Timestamp_Fin | ISO 8601 con milisegundos: `FECHA_BASE_LOG` (`2026-01-01T06:00:00.000Z`) + tiempo de simulación acumulado. Nunca la hora del computador |
| Resource_ID | `CNC_1`, `CNC_2`, `Brazo`, `AGV_1`, `AGV_2`, `Inspector` |
| Markov_State | Estado de la herramienta (`Herramienta_CNC`) de la CNC del caso al **terminar** la actividad (`docs/modelo/markov.md`) |
| Lifecycle | `complete` en el CSV (una fila por actividad, con sus dos marcas). En el XES cada actividad da dos eventos: `start` y `complete` |

Atributos de caso (XES y lista del juego): `turno` (franja: 1, 2 o 3), `semilla`, `cnc`, `resultado` (`terminada`, `desechada` o
`incompleta`) y `chasis` (sí o no).

**Tiempo a lo largo de la partida.** El reloj de la Fase 1 vuelve a 0 en cada turno y vuelve atrás al reintentar desde el último
marcado verde. El registrador suma un desfase para que las marcas siempre crezcan: marca = `FECHA_BASE_LOG` + (desfase + t del
reloj). Al empezar un turno el desfase suma lo que duró el anterior; al reintentar suma el tiempo que se perdió.

## 2. El caso: la pieza (PZA-0001)

- **Chasis (decisión F2-1).** Cada entrega de metal que un AGV termina de descargar (`z` fin_descarga, transición t1c o t2c) deja un
  **chasis** en una cola FIFO de la telemetría. No hay log aparte de los AGV.
- **Se crea** cuando el brazo mete un bloque en una CNC (`c` cargar). Si esa CNC tiene una pieza en **retrabajo**, la carga es de esa
  pieza (no se crea caso nuevo). Si no, se crea un caso nuevo que toma el chasis más antiguo de la cola: su traza empieza con
  `Recibir_chasis` y `Transportar_AGV` con los tiempos reales de esa entrega. Sin chasis en la cola, la traza empieza en
  `Cargar_CNC` (**desvío válido**: el juego no ata los bloques a las entregas).
- **Termina** en `Despachar` (pieza terminada) o en `Desechar_pieza` (segunda ruptura de la misma pieza).
- Los casos abiertos al terminar el turno, al caer en interbloqueo o al reintentar se cierran como `incompleta`.

## 3. Actividades y su evento en el juego

Todas salen de eventos del núcleo (δ de los autómatas, disparos de la red y pasos de la cadena), nunca de las escenas.

| Actividad (nombre exacto) | Inicio | Fin | Recurso |
|---|---|---|---|
| `Recibir_chasis` | Llegada de la entrega de metal atendida (aviso del AGV) | El mismo instante (actividad instantánea) | AGV_1 / AGV_2 |
| `Transportar_AGV` | `v` reservar (t1a / t2a) | `z` fin_descarga (t1c / t2c): viaje de 4 s, espera de mesa y robot, descarga de 5 s | AGV_1 / AGV_2 |
| `Cargar_CNC` | `m` (tr_ir) del brazo hacia esa CNC | `c` cargar (CNC: Libre → Cargado) | Brazo |
| `Fresar` | `i` iniciar_fresado (Cargado → Fresando) | `f` fin_fresado o `x` falla_husillo | CNC_1 / CNC_2 |
| `Descargar_CNC` | `m` (tr_ir) del brazo hacia la CNC con la pieza terminada | `d` descargar (Terminado → Libre) | Brazo |
| `Inspeccionar` | Al descargar (o cuando el inspector se libera) | 3 s después | Inspector |
| `Despachar` | Al terminar la inspección | 2 s después. **Actividad final** | Inspector |
| `Desechar_pieza` | `x` falla_husillo por segunda vez en la misma pieza | `r` reset (Falla → Libre). **Final alternativa** | CNC_1 / CNC_2 |

**Inspección y despacho (decisión F2-2).** Son pasos automáticos de la telemetría con una mesa de inspección dibujada junto a la
salida de piezas (un solo inspector: si está ocupado, la pieza espera). La pieza cuenta para la meta al descargarse, como en la Fase 1.

**Retrabajo (decisión F2-3).** Si la herramienta entra en Ruptura durante el fresado (`x`), la pieza no se pierde: queda en retrabajo
en esa CNC y la próxima carga de esa CNC la toma primero (otra vez `Cargar_CNC` y `Fresar`: **Fresar repetido**). Si la misma pieza
sufre otra ruptura, se desecha (`Desechar_pieza`).

Entre el fin de una actividad y el inicio de la siguiente el caso **espera** (por ejemplo, el chasis en la cola o la pieza terminada
mientras el brazo atiende otra cosa o un AGV tiene `Robot_libre`). Esa espera es la que mide el análisis de desempeño.

## 4. Modelo normativo

Secuencia ideal de la ficha D.2, como Workflow Net con un lugar inicial y uno final (`analisis/modelo_normativo.pnml`):

```
Recibir_chasis → Transportar_AGV → Cargar_CNC → Fresar → Descargar_CNC → Inspeccionar → Despachar
```

Desvíos esperados y su causa en el juego:

| Desvío | Causa |
|---|---|
| Falta `Recibir_chasis` y `Transportar_AGV` (la traza empieza en `Cargar_CNC`) | Se cargó un bloque sin chasis en la cola: los AGV traen metal más despacio de lo que fresan las 2 CNC, o el jugador no atendió las entregas (bloqueos AGV–robot, entregas perdidas) |
| `Cargar_CNC → Fresar` repetidos | Ruptura de la herramienta (Markov) durante el primer fresado |
| `Desechar_pieza` en lugar de `Descargar_CNC → Inspeccionar → Despachar` | Segunda ruptura en la misma pieza |

## 5. Recursos

| Recurso | Qué es en el juego | Actividades |
|---|---|---|
| `CNC_1`, `CNC_2` | Las dos fresadoras (autómata CNC ×2) | Fresar, Desechar_pieza |
| `Brazo` | El robot (autómata Brazo, ficha `Robot_libre`) | Cargar_CNC, Descargar_CNC |
| `AGV_1`, `AGV_2` | Carritos que traen el metal (autómata AGV ×2, transiciones t1a…t2c) | Recibir_chasis, Transportar_AGV |
| `Inspector` | Mesa de inspección de la telemetría (no existe en la red ni en los autómatas) | Inspeccionar, Despachar |

## 6. Markov_State que se registra

El estado de la herramienta de la CNC del caso **al terminar** cada actividad. Para `Recibir_chasis` y `Transportar_AGV`, que ocurren
antes de saber a qué CNC va el chasis, se usa el estado que tenía en ese instante la herramienta de la CNC que después lo carga
(el núcleo guarda el historial de estados con su tiempo). En el XES cada evento `start` y `complete` lleva su propio `markov:state`.

## 7. Tabla del log para el informe (sección 5.2 e)

| Elemento del log | Definición en el proyecto |
|---|---|
| Case_ID | Pieza o chasis, `PZA-0001`: desde que llega su entrega de metal (o desde que se carga, si no hubo chasis) hasta que se despacha o se desecha |
| Actividades (en orden normativo) | Recibir_chasis → Transportar_AGV → Cargar_CNC → Fresar → Descargar_CNC → Inspeccionar → Despachar. Desvíos: Fresar repetido, Desechar_pieza, sin chasis |
| Resource_ID | CNC_1, CNC_2, Brazo, AGV_1, AGV_2, Inspector |
| Markov_State que se registra | Estado de `Herramienta_CNC` de la CNC del caso al terminar el evento |
| Modelo normativo (BPMN o Workflow Net) | Workflow Net secuencial de 7 transiciones (`analisis/modelo_normativo.pnml`) |

## 8. Casos borde

- **Reintento tras un interbloqueo:** los casos abiertos se cierran como `incompleta`, el chasis en cola se descarta y el tiempo del
  log sigue creciendo (no se borran eventos ya escritos).
- **Brazo que va y vuelve sin cargar** (`m l m`): no crea caso; `Cargar_CNC` toma como inicio el último `m` hacia esa CNC.
- **Cambio preventivo de herramienta:** no es una actividad de la pieza (no la toca); queda en la bitácora del núcleo y en el
  `Markov_State` de las actividades siguientes (Nueva).
- **Modo rápido** (simulación sin dibujar, guía 5.7.6): mismo registrador; por defecto 300 casos cerrados con la semilla del GDD.

## 9. Logs de entrega y cómo se reproducen

| Archivo | Cómo se genera | Contenido |
|---|---|---|
| `analisis/logs/entrega/base.csv` y `.xes` | `node scripts/generar-logs.mjs` (mismo núcleo que el juego, sin Phaser) | 300 casos cerrados, 1958 eventos (3916 en el XES: inicio y fin), política automática del GDD, semilla 2026 |
| `analisis/logs/entrega/mejorado.csv` y `.xes` | Igual, con el cambio preventivo en Alerta_Vibracion | 300 casos, 1902 eventos, misma semilla |
| `analisis/logs/entrega/resumen.json` | Igual | Eventos, segundos simulados, rupturas, preventivos y frecuencias de la cadena de cada log |
| Log de una partida | Botón **Log** o tecla **E** → CSV o XES (casilla «Solo casos cerrados») | El log de toda la partida (turnos y reintentos, reloj continuo) |
| Log rápido del navegador | Título → **Generar log (300 casos)** (tecla G) | El mismo log base, byte a byte, descargado como CSV y XES |

`node scripts/validar-fase2.mjs` comprueba que dos generaciones con la misma semilla dan el mismo CSV y el mismo XES, que el CSV
de entrega es idéntico al generado y que cada `Cargar_CNC`, `Fresar` y `Descargar_CNC` coincide, en orden, con el historial del
autómata de su CNC (710 eventos en la CNC 1 y 553 en la CNC 2, sin faltantes ni sobrantes).

## 10. Resultados del análisis (guía 5.9; detalle en `docs/informe.md` y `analisis/salidas/mineria_resultados.json`)

- **Descubrimiento:** el Inductive Miner da `→( ×(τ, →(Recibir_chasis, Transportar_AGV)), Cargar_CNC, ↺(Fresar, τ),
  Descargar_CNC, Inspeccionar, Despachar )`: el chasis es opcional y Fresar se puede repetir. Alpha no es sólida (el bucle
  corto Cargar_CNC ↔ Fresar la confunde); Heuristic marca ese bucle de longitud 2 (20 veces).
- **Conformidad (log base):** fitness por tokens 0,951, por alineamientos 0,945, precisión 1,000; 106 de 300 casos (35,3 %)
  se desvían. El desvío más frecuente (86 casos) es **sin chasis**; le siguen Fresar repetido (15) y los dos a la vez (5).
  Ningún desvío contradice el modelo formal de la Fase 1: todos son decisiones del diseño del log (sección 4) o estados de
  Markov, no errores del simulador.
- **Desempeño:** cuello de botella `Descargar_CNC` (21,2 min de espera total: la CNC terminó y espera al brazo); recurso más
  cargado el **Brazo** (32,1 min de servicio); tiempo de ciclo medio 0,64 min (38,7 s).
- **Ficha D.2:** 20 de 300 piezas (6,67 %) repiten Fresar; 20 de 320 fresados (6,25 %) acaban en Ruptura, frente a
  π_Ruptura = 6,45 %. La Ruptura explica 4,58 min, el 9,3 % de la espera total. Los bloqueos AGV–robot no rompen el orden de
  las trazas (0 reintentos): aparecen como casos sin chasis (91) y como espera de `Transportar_AGV` sobre los 9 s nominales
  (104 de 209 transportes, 4,0 min).
- **Mejora:** con el cambio preventivo las piezas que repiten Fresar bajan de 20 a 2 (−90 %), los casos por turno de 180 s
  suben de 12,78 a 13,41 (+5,0 %) y el ciclo medio baja 2,8 %; la espera en Descargar_CNC sube 15,8 % porque el brazo, que es el
  cuello de botella, atiende más piezas.
