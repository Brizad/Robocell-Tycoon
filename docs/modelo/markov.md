# Modelo estocástico: Cadena de Markov del desgaste de la herramienta CNC

Fase 2 (Laboratorio 2). Escrito con la habilidad `ingeniero-estocastico` a partir de `analisis/resultados_python.json`,
que genera `analisis/markov_validacion.py` con la ficha **D.2** del Anexo D de la guía. Los valores se copian sin cambiar.
Este documento manda sobre el GDD en todo lo que sea la cadena, igual que `automatas.md` y `petri.md` en la Fase 1.

Reproducir: `analisis/.venv/Scripts/python analisis/markov_validacion.py` (desde la raíz). El programa **falla** si algún
valor se aparta de la ficha.

## 1. La cadena

| Elemento | Valor |
|---|---|
| Nombre | `Herramienta_CNC` (una instancia por CNC: CNC 1 y CNC 2) |
| Estados | Nueva, Desgaste_Medio, Alerta_Vibracion, Ruptura (en el código y el log sin tilde: `Alerta_Vibracion`) |
| Paso k | **1 paso = 1 ciclo de fresado de 10 s de simulación** (`PASO_K_MS = 10000`) |
| π^(0) | (1; 0; 0; 0): toda herramienta empieza Nueva |
| Semilla | `SEMILLA_MARKOV = 2026` (la misma del GDD, sección 6) |
| Tipo | Ergódica (irreducible y aperiódica). Para la vida útil se analiza la versión con Ruptura absorbente (sección 6) |

### 1.1 Estados, significado y efecto en el juego

| Estado | Significado | Efecto en el juego |
|---|---|---|
| **Nueva** | Herramienta recién puesta, sin desgaste | Ninguno. Color verde e ícono de herramienta entera (`docs/arte.md`, sección 13) |
| **Desgaste_Medio** | Filo gastado, todavía corta bien | Aviso visual. Desde aquí ya puede romperse (p = 0,03) |
| **Alerta_Vibracion** | La herramienta vibra: aviso de rotura cercana | Ícono de vibración y glow. Es el momento del **cambio preventivo** (sección 8) |
| **Ruptura** | La herramienta se rompe | Dispara `falla_husillo` (uc) en el autómata de esa CNC: Fresando → Falla. La consola de reparación H C T C R sigue siendo obligatoria. Tras la ruptura se cambia la herramienta y vuelve a Nueva |

### 1.2 Matriz P y justificación de cada fila

| Desde \ Hacia | Nueva | Desgaste_Medio | Alerta_Vibracion | Ruptura | Suma |
|---|---|---|---|---|---|
| **Nueva** | 0,85 | 0,15 | 0 | 0 | 1 |
| **Desgaste_Medio** | 0 | 0,80 | 0,17 | 0,03 | 1 |
| **Alerta_Vibracion** | 0 | 0 | 0,70 | 0,30 | 1 |
| **Ruptura** | 1 | 0 | 0 | 0 | 1 |

- **Nueva:** una herramienta nueva aguanta en promedio 1/0,15 ≈ 6,7 fresados antes de mostrar desgaste; nunca se rompe sin pasar por el desgaste.
- **Desgaste_Medio:** el desgaste avanza despacio (dura 1/0,20 = 5 fresados); casi siempre avisa con vibración (0,17) y rara vez se rompe de golpe (0,03).
- **Alerta_Vibracion:** la vibración es el último aviso: cada fresado tiene 30 % de romperla; dura en promedio 1/0,30 ≈ 3,3 fresados.
- **Ruptura:** tras la rotura se cambia la herramienta (reparación de la Fase 1), así que el paso siguiente empieza Nueva con certeza.

Origen de los valores: ficha D.2 de la guía (propuesta base del docente). El equipo no los cambió.
Verificación: ningún valor negativo y cada fila suma 1 (comprobado con tolerancia 1e-12).

## 2. Chapman-Kolmogorov

P^(m+n) = P^m · P^n se verificó para (m, n) = (2, 3), (1, 4), (5, 5), (3, 7) y (10, 10). La diferencia máxima entre las dos
matrices es menor que 1e-12 en todos los casos (`resultados_python.json`, clave `chapman_kolmogorov`).

## 3. Análisis transitorio desde una herramienta Nueva

π^(n) = π^(0) · P^n, con π^(0) = (1; 0; 0; 0).

| n | Nueva | Desgaste_Medio | Alerta_Vibracion | Ruptura |
|---|---|---|---|---|
| 1 | 0,8500 | 0,1500 | 0,0000 | 0,0000 |
| 2 | 0,7225 | 0,2475 | 0,0255 | 0,0045 |
| 3 | 0,6186 | 0,3064 | 0,0599 | 0,0151 |
| **5** | **0,4869** | **0,3515** | **0,1233** | **0,0383** |
| 10 | 0,4174 | 0,3345 | 0,1839 | 0,0642 |
| 20 | 0,4303 | 0,3222 | 0,1829 | 0,0646 |

Hacia el paso 20 la distribución ya es prácticamente la estacionaria. Figura: `analisis/salidas/transitorio.png`.

## 4. Clasificación de los estados

| Estado | Clase | Tipo | Periodo |
|---|---|---|---|
| Nueva | C1 = {Nueva, Desgaste_Medio, Alerta_Vibracion, Ruptura} | Recurrente | 1 |
| Desgaste_Medio | C1 | Recurrente | 1 |
| Alerta_Vibracion | C1 | Recurrente | 1 |
| Ruptura | C1 | Recurrente | 1 |

- **Irreducible:** una sola clase, porque Ruptura regresa a Nueva y desde Nueva se llega a todos.
- **Aperiódica:** Nueva tiene bucle (p = 0,85), así que su periodo es 1 y, por ser una sola clase, todos tienen periodo 1.
- **Ergódica:** irreducible y aperiódica. Existe un único π independiente de π^(0).

Diagrama de transición: `analisis/salidas/diagrama_transiciones.png`. Matriz como mapa de calor: `analisis/salidas/matriz_P.png`.

## 5. Estado estacionario

π = π · P, Σ π_j = 1 (resuelto como sistema lineal (Pᵀ − I) πᵀ = 0 con la suma 1).

| | Nueva | Desgaste_Medio | Alerta_Vibracion | Ruptura |
|---|---|---|---|---|
| π | **0,4301** | **0,3226** | **0,1828** | **0,0645** |
| Retorno medio 1/π_j (pasos) | 2,325 | 3,100 | 5,471 | **15,5** |
| Retorno medio (s de simulación) | 23,3 | 31,0 | 54,7 | 155 |

Valores exactos: π = (40/93; 30/93; 17/93; 6/93).

**Lectura en el juego.** A largo plazo una herramienta pasa el 6,45 % de los fresados entrando en Ruptura: una ruptura cada
15,5 fresados (155 s de fresado continuo). Con las **2 CNC** fresando sin parar, en promedio 2 × 0,0645 = **0,129** herramientas
están en Ruptura en cada paso, es decir, una ruptura cada 7,75 pasos (77,5 s) en la celda. Un turno de 180 s tiene 18 pasos, así
que con las 2 CNC fresando todo el turno se esperan unas 2,3 rupturas por turno. Con eso se dimensiona el mantenimiento
(sección 8 del GDD, «Fase 2»).

## 6. Vida útil: la misma cadena con Ruptura absorbente

Para saber cuánto dura una herramienta nueva se hace absorbente a Ruptura (fila Ruptura = (0; 0; 0; 1)). Forma canónica con
transitorios T = {Nueva, Desgaste_Medio, Alerta_Vibracion} y absorbente {Ruptura}:

Q (entre transitorios) y R (hacia Ruptura):

| | Nueva | Desgaste_Medio | Alerta_Vibracion | R (Ruptura) |
|---|---|---|---|---|
| Nueva | 0,85 | 0,15 | 0 | 0 |
| Desgaste_Medio | 0 | 0,80 | 0,17 | 0,03 |
| Alerta_Vibracion | 0 | 0 | 0,70 | 0,30 |

Matriz fundamental N = (I − Q)⁻¹ (visitas esperadas a cada transitorio antes de romperse):

| Desde \ Visitas a | Nueva | Desgaste_Medio | Alerta_Vibracion | t = N·1 (pasos) | B = N·R |
|---|---|---|---|---|---|
| **Nueva** | 6,6667 | 5,0000 | 2,8333 | **14,5** | 1 |
| Desgaste_Medio | 0 | 5,0000 | 2,8333 | 7,8333 | 1 |
| Alerta_Vibracion | 0 | 0 | 3,3333 | 3,3333 | 1 |

- **Vida media de una herramienta nueva: t = 14,5 pasos = 145 s de fresado.** B = 1: toda herramienta termina rompiéndose si
  no se cambia antes.
- Clasificación de esta versión: Nueva, Desgaste_Medio y Alerta_Vibracion son transitorios (cada uno su propia clase, porque no
  se vuelve atrás); Ruptura es absorbente.

Probabilidad de haberse roto dentro de n pasos, P(Ruptura en n) = [π^(0) · P_abs^n]_Ruptura:

| n | 1 | 3 | 5 | **10** | 14 | 15 | **20** | 30 |
|---|---|---|---|---|---|---|---|---|
| P(Ruptura en n) | 0 | 0,0196 | 0,0851 | **0,3648** | 0,5842 | 0,6305 | **0,8052** | 0,9535 |

Figura: `analisis/salidas/absorcion_vida_util.png`.

**Riesgo a 1, 3 y 5 pasos según el estado actual** (lo que mostrará el panel de Markov, guía 5.7.3):

| Estado actual | P(Ruptura en 1) | P(Ruptura en 3) | P(Ruptura en 5) |
|---|---|---|---|
| Nueva | 0 | 0,0196 | 0,0851 |
| Desgaste_Medio | 0,03 | 0,2007 | 0,4010 |
| Alerta_Vibracion | 0,30 | 0,6570 | 0,8319 |

## 7. Simulación con semilla y validación estadística

10 000 pasos con `numpy.random.default_rng(2026)`, desde Nueva.

| Estado | π teórico | Frecuencia en 10 000 pasos | Diferencia |
|---|---|---|---|
| Nueva | 0,4301 | 0,4405 | 0,0104 |
| Desgaste_Medio | 0,3226 | 0,3206 | 0,0020 |
| Alerta_Vibracion | 0,1828 | 0,1734 | 0,0094 |
| Ruptura | 0,0645 | 0,0655 | 0,0010 |

- Diferencia máxima: **0,0104** (menor que 0,02, la tolerancia de las pruebas del juego).
- P estimada p̂_ij = n_ij / n_i: Nueva (0,8511; 0,1489; 0; 0) · Desgaste_Medio (0; 0,7956; 0,1704; 0,0340) ·
  Alerta_Vibracion (0; 0; 0,6851; 0,3149) · Ruptura (1; 0; 0; 0).
- Prueba chi-cuadrado de las transiciones frente a P (solo celdas con p_ij > 0): χ² = **3,667** con **4** grados de libertad,
  valor p = **0,453**. Con α = 0,05 **no se rechaza** P.
- El juego usa su propio generador (mulberry32 de `src/sed/aleatorio.js`), no el de NumPy: la secuencia no será la misma, por eso
  las pruebas de JavaScript comparan las frecuencias con tolerancia 0,02 y los valores analíticos con 1e-6.

Figura: `analisis/salidas/estacionario_vs_simulacion.png`.

## 8. Vínculo con la Fase 1 y decisión del jugador

- **Ruptura → `falla_husillo` (uc)** en el autómata de la CNC dueña de la herramienta. El evento pasa por δ: solo existe en
  Fresando (Fresando → Falla). Como la cadena solo avanza mientras la CNC fresa (decisión F2-4), el paso se **sortea al iniciar** el
  fresado y se **aplica al terminar** (`fin_fresado`) o al romperse (`falla_husillo`, en un instante del ciclo): la Ruptura nunca
  cae con la CNC parada. La reparación sigue siendo la consola H C T C R (DFA de la Fase 1) y el evento `r`, que cambia la
  herramienta (vuelve a Nueva) y consume una ficha de Repuestos.
- La cadena **no** cambia estados del autómata por fuera de δ ni toca la red de Petri (la red de la Fase 1 modela los AGV, la mesa
  y el robot; la herramienta no tiene lugar en ella).
- **Decisión del jugador (controlable):** cambio preventivo en Alerta_Vibracion. La herramienta pasa a Nueva en el paso siguiente y
  no se pierde la pieza (ficha D.2). Se programa en 5.7.2; es una acción del jugador, no una fila nueva de P.

### 8.1 Formato JSON previsto (se crea en 5.7.1)

`src/sed/modelos/markov/herramienta_cnc.json`, con el formato de la guía (5.7.1):

```json
{
  "nombre": "Herramienta_CNC",
  "estados": ["Nueva", "Desgaste_Medio", "Alerta_Vibracion", "Ruptura"],
  "pi0": [1, 0, 0, 0],
  "P": [[0.85, 0.15, 0.00, 0.00],
        [0.00, 0.80, 0.17, 0.03],
        [0.00, 0.00, 0.70, 0.30],
        [1.00, 0.00, 0.00, 0.00]],
  "absorbentes": [],
  "pasoMs": 10000,
  "eventosFase1": { "Ruptura": "falla_husillo" }
}
```

## 9. Registro del modelo validado (tabla de la sección 5.2 e)

| Cadena | Estados | Paso k (tiempo de juego) | π^(0) | ¿Ergódica o absorbente? | Clases y periodo | Archivo |
|---|---|---|---|---|---|---|
| Herramienta_CNC (×2) | Nueva, Desgaste_Medio, Alerta_Vibracion, Ruptura | 1 fresado = 10 s | (1; 0; 0; 0) | Ergódica (versión absorbente para la vida útil) | 1 clase, periodo 1 | `analisis/markov_validacion.py` |

| Resultado | Valor en Python | Interpretación en el juego |
|---|---|---|
| π^(5) desde π^(0) | (0,4869; 0,3515; 0,1233; 0,0383) | Tras 5 fresados (50 s) una herramienta nueva tiene 3,8 % de estar rota en ese paso |
| π (estado estacionario) | (0,4301; 0,3226; 0,1828; 0,0645) | 6,45 % de los fresados terminan en Ruptura a largo plazo |
| t (pasos hasta la absorción) | 14,5 desde Nueva | Una herramienta nueva dura en promedio 145 s de fresado |
| Tiempo medio de retorno | 15,5 pasos a Ruptura | Una ruptura cada 155 s de fresado por CNC |
| Matriz B | (1; 1; 1) | Sin cambio preventivo toda herramienta termina rota |
| Frecuencias empíricas en 10 000 pasos | (0,4405; 0,3206; 0,1734; 0,0655) | La simulación con semilla reproduce π |
| Diferencia máxima entre frecuencias y π | 0,0104 | Menor que 0,02 |

La tabla del Event Log (Case_ID, actividades, recursos, Markov_State y modelo normativo) está en `docs/log.md`.

## 10. Decisiones tomadas al programar la cadena

Las preguntas que la ficha no resolvía se decidieron así (detalle en `docs/decisiones_por_confirmar.md`, Fase 2):

1. **¿Cuándo avanza k? (F2-4)** Opción B: la cadena de cada CNC avanza **1 paso por fresado** (1 paso = 1 ciclo de 10 s). El
   contador k del HUD cuenta pasos de 10 s de fresado; la herramienta no se desgasta con la CNC parada.
2. **Fallas de la Fase 1 (F2-5 y F2-A11).** La cadena **reemplaza** la probabilidad de falla por turno: el juego usa
   `TURNOS_FASE2` (igual que `TURNOS`, con `probFalla` 0 y meta 9 en el turno 3). `TURNOS` no cambia, así que las pruebas de la
   Fase 1 siguen pasando.
3. **Math.random().** Ya no hay ninguno en `src/`: el identificador de «Mejores puntajes» también sale del generador con semilla.
4. **Cambio preventivo (ficha D.2).** Solo en Alerta_Vibracion y con la CNC sin fresar: el paso siguiente es Nueva **sin
   sortear** (paso forzado: cuenta en k pero no en los conteos n_ij de la prueba chi-cuadrado) y no se pierde la pieza.
   +30 puntos y una ficha de Repuestos. El −10 de F2-8 (cambio innecesario) queda en `PUNTOS_FASE2`, pero no se alcanza: el
   botón solo se habilita en Alerta_Vibracion. Aviso amarillo del HUD con P(Ruptura en 3 pasos) ≥ 0,50 (F2-8).

## 11. Dimensionamiento de repuestos (guía 5.7.4)

Con π_Ruptura = 0,0645 y 2 CNC que fresan unas 18 veces cada una por turno (36 pasos), se esperan **36 · 0,0645 = 2,32
rupturas por turno**; la ocupación media es 2 · 0,0645 = 0,13 herramientas rotas por paso. La calculadora del panel («Largo
plazo») recomienda **3 repuestos por turno** (techo de 2,32). La compra («Comprar −20») suma una ficha en el lugar Repuestos de
`red_repuestos.json` (transición `tr_comprar`); la red de la Fase 1 (`red_agv.json`) no cambia. Sin repuesto, la reparación es de
emergencia (−40). Se premia comprar lo justo: +25 si no hubo emergencias y sobra 1 repuesto o menos (F2-A21).

## 12. Validación dentro del juego (guía 5.7 y 5.10 b)

`node scripts/validar-fase2.mjs` corre el núcleo del juego (Celda, piloto y las 2 cadenas, semilla 2026) hasta 1000 y 10 000
transiciones de herramienta y compara con π y con P (`docs/datos/validacion_fase2.json`):

| Transiciones | Frecuencias (Nueva; Desgaste; Alerta; Ruptura) | Máx. \|f − π\| | χ² (gl = 4) | Valor p | Conclusión (α = 0,05) |
|---|---|---|---|---|---|
| 1000 | (0,3600; 0,3550; 0,2180; 0,0670) | 0,0701 | 6,264 | 0,180 | No se rechaza P |
| 10 000 | (0,4357; 0,3113; 0,1861; 0,0669) | 0,0113 | 5,122 | 0,275 | No se rechaza P |
| 1003 en el navegador (`markov-navegador.mjs`) | (0,4227; 0,3190; 0,1894; 0,0688) | 0,0074 | 7,284 | 0,122 | No se rechaza P |

En la corrida de Node, con 1000 pasos solo Ruptura queda a 0,02 de π (en la del navegador, con otra secuencia de decisiones del
piloto, quedan las cuatro): los pasos de una cadena están correlacionados (una herramienta pasa varios
pasos seguidos en el mismo estado) y las 2 empiezan en Nueva, así que 1000 pasos son pocos para las frecuencias. La prueba que
manda es la chi-cuadrado de las **transiciones**, que no rechaza P; con 10 000 pasos las cuatro frecuencias quedan a 0,02 de π.
Además, ninguna transición observada tiene p_ij = 0. La cadena sola (`node scripts/markov-vs-python.mjs`) coincide con Python
en π^(5), π^(10), π, 1/π, t, B, P(Ruptura en 10) y en 20 con error menor que 1e-6.
