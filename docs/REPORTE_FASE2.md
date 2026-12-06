# Reporte de la noche: Fase 2 de RoboCell Tycoon

Trabajo hecho solo, sin preguntar, con el Prompt 34 (`PROMPTS.md`). Rama `fase2`; un commit por sección de la guía y push tras cada
uno. Cada decisión que no estaba en la guía ni en el GDD quedó en `docs/decisiones_por_confirmar.md` (F2-A1 a F2-A32).

> **Aviso de GitHub:** al hacer push, GitHub responde que el repositorio se movió a `https://github.com/Brizad/Robocell-Tycoon.git`.
> El push funciona por la redirección, pero conviene actualizar el remoto:
> `git remote set-url origin https://github.com/Brizad/Robocell-Tycoon.git`.

## 1. Qué quedó hecho, por sección de la guía

| Sección | Qué pide | Estado | Commit | Dónde verlo |
|---|---|---|---|---|
| Decisiones F2-1 a F2-9 | Responder las preguntas abiertas antes de programar | ✅ | `33d3d75` | `docs/decisiones_por_confirmar.md` |
| 5.7.1 | Núcleo estocástico: cadena, P^n, π, clases, absorción, chi-cuadrado, generador con semilla | ✅ | `1cd7428` | `src/sed/markov.js`, `test/markov.test.js` |
| 5.7.2 | Reloj discreto y entidades estocásticas: la Ruptura dispara `falla_husillo` por δ | ✅ | `cd25ed8` | `src/sed/herramientas.js`, `src/entidades/EntidadCNC.js` |
| 5.7.3 | Panel de Markov (M): matriz, transitorio, Chapman-Kolmogorov | ✅ | `c674af7` | `src/escenas/PanelMarkov.js` |
| 5.7.4 | Estado estacionario, vida útil y dimensionamiento de repuestos | ✅ | `54698a2` | pestañas «Largo plazo» y «Datos de la partida» |
| 5.7.5 | Registrador del Event Log (caso = pieza) | ✅ | `4ceb102` | `src/telemetria/registrador.js` |
| 5.7.6 | Exportación CSV y XES (E) y modo rápido de 300 casos | ✅ | `14b034b` | `src/telemetria/exportar*.js` |
| 5.7.7 | HUD, 4 logros nuevos, resultados de la Fase 2 | ✅ | `2733461`, `4ae650f` | `src/escenas/HUDGeneral.js`, `Resultados.js` |
| 5.8 | Pulido: mapa de calor (H), animaciones, sonidos, nada encimado | ✅ | `1056ff5` | `docs/capturas/fase2_58_*` |
| 5.9 | Minería de procesos: descubrimiento, conformidad, desempeño, mejora | ✅ (con PM4Py; ProM y Disco ❌) | `b1b1225` | `analisis/mineria.py`, `mineria.ipynb`, `analisis/salidas/` |
| 5.10 | Pruebas: criterios, 1000 pasos frente a π, 3 trazas, celular, fps, pruebas de la Fase 1 | ✅ (playtest ❌) | «Correcciones del playtest de la Fase 2» | `docs/informe.md` parte 6, `scripts/validar-fase2.mjs` |
| 5.11 | npm test, build, preview y ZIP de máximo 5 MB con la descarga del log | ✅ (aula virtual ❌) | «Despliegue y documentación de la Fase 2» | `entrega/Grupo2_RoboCell_Fase2.zip`, `scripts/zip-navegador.mjs` |
| Documentos | README, PROMPTS (Prompt 34), GDD 19, markov.md, log.md, informe (5.2, 5.9, 5.10, postmortem 5.14) | ✅ | ídem | |
| Fusión | fase2 → main y push (Netlify) | ✅ | merge de `fase2` en `main` | `git log main` |

## 2. Pruebas

| Prueba | Resultado |
|---|---|
| `npm test` | 213 de 213 |
| `npm run pruebas` | 68 comparaciones modelo–juego sin diferencias; 16 de 16 criterios del GDD |
| `node scripts/markov-vs-python.mjs` | La cadena del juego coincide con Python (error menor que 1e-6) |
| `node scripts/validar-fase2.mjs` | Todo ok: 1000 y 10 000 pasos con chi-cuadrado, misma semilla = mismo log, 300 casos y 1958 eventos, fidelidad de 3 casos |
| `node scripts/markov-navegador.mjs` | 32 ok, 0 errores de página |
| `node scripts/movil-navegador.mjs` | 67 ok, 0 errores (incluye el bloque táctil de la Fase 2 a 844 × 390) |
| `node scripts/juego-navegador.mjs` (Fase 1 y tutorial) | 85 ok, 0 errores de página |
| `node scripts/solapes-navegador.mjs` | 72 ok, nada encimado (tras acortar 2 textos de la Fase 2) |
| `node scripts/zip-navegador.mjs` | 8 ok: el ZIP (0,085 MB) carga, Phaser por CDN, sin 404 ni errores, CSV y XES llegan a la carpeta de descargas |
| `npm run build` y `npm run preview` | `dist/` de 0,28 MB; `index.html` y el bundle responden 200 |

## 3. Números clave

| Qué | Valor |
|---|---|
| π (Nueva; Desgaste_Medio; Alerta_Vibracion; Ruptura) | (0,4301; 0,3226; 0,1828; 0,0645) |
| Vida útil de una herramienta nueva | 14,5 fresados (145 s); una Ruptura cada 15,5 fresados por CNC |
| Repuestos recomendados | 3 por turno (2,32 rupturas esperadas por turno) |
| 1000 pasos en el navegador | Las 4 frecuencias a 0,02 de π; χ² = 7,28, p = 0,122 (no se rechaza P) |
| 1000 pasos en Node | Solo Ruptura a 0,02 (máx. 0,07); χ² = 6,26, p = 0,180 (no se rechaza P); con 10 000 pasos, máx. 0,011 |
| Log de entrega | 300 casos, 1958 eventos (3916 en el XES), semilla 2026, reproducible byte a byte |
| Fitness | 0,951 por tokens y 0,945 por alineamientos |
| Precisión | 1,000 |
| Casos con desvío | 106 de 300 (35,3 %): 86 sin chasis, 15 con Fresar repetido, 5 con los dos |
| Cuello de botella | Descargar_CNC (21,2 min de espera total); recurso más cargado: el Brazo (32,1 min) |
| Piezas que repiten Fresar | 6,67 % (20 de 300) frente a π_Ruptura = 6,45 % |
| Mejora (cambio preventivo en Alerta_Vibracion) | Retrabajo de 20 a 2 piezas (−90 %), casos por turno +5,0 %, ciclo −2,8 %, pero la espera en Descargar_CNC sube un 15,8 % |
| Rendimiento (Edge sin GPU) | Unos 2 ms de CPU por cuadro con el panel abierto (el panel suma 0,1 a 0,2 ms); exportar 300 casos tarda 21 ms |
| ZIP del juego | 0,085 MB (límite 5 MB) |

## 4. Decisiones que tomé solo (revisar)

Todas están en `docs/decisiones_por_confirmar.md`, sección «Fase 2». Las que más cambian el juego o la nota:

- **F2-A1 y F2-A2:** el paso de la cadena se sortea al iniciar el fresado y se aplica al terminar; tras una Ruptura el siguiente
  fresado pasa a Nueva (fila de P).
- **F2-A3 y F2-A4:** el cambio preventivo (Y y U) solo se habilita en Alerta_Vibracion, así que el −10 nunca ocurre.
- **F2-A7 y F2-A21:** repuestos en una red de Petri aparte (la de la Fase 1 no cambia); +25 si el almacén quedó justo.
- **F2-A11:** meta del turno 3 de 8 a 9 piezas en la Fase 2, para que no quede fácil sin la falla por turno.
- **F2-A22:** 10 logros (6 de la Fase 1 y 4 nuevos).
- **F2-A24 y F2-A25:** modelo normativo construido con PM4Py y figuras con matplotlib (Graphviz pide permisos de administrador).
- **F2-A26:** los logs de entrega van en `analisis/logs/entrega/`.
- **F2-A28:** botón «Ver últimos 10 eventos» en el menú Log para el celular (no hay tecla L).
- **F2-A29:** el rendimiento se juzga por ms de CPU por cuadro, porque Edge sin GPU no da fps reales.
- **F2-A30:** una sola etiqueta «Herramienta: …» viva por CNC (se apilaban al adelantar el reloj).
- **F2-A31:** con 1000 pasos no se cambió la matriz ni la semilla aunque en Node tres frecuencias pasen de 0,02.
- **F2-A32:** `npm run empaquetar` ahora hace los ZIP de la Fase 2; los de la Fase 1 ya no se generan.

Correcciones en las pruebas de la Fase 1 (no en el juego): en `juego-navegador.mjs` el rectángulo de un logro ahora mide 278 (antes
286, por la columna de la Fase 2) y el tooltip táctil se lee un par de cuadros después. En `src/textos.js` se acortaron 2 textos de
la Fase 2 que se encimaban en «Controles» y en la ayuda.

## 5. Qué falta (lo tiene que hacer el equipo)

- [ ] **60 fps reales:** abrir el juego en un equipo normal, pulsar F1 y anotar los fps al inicio, a x8 con 300 casos y al exportar
  (fila «por completar» del informe 6.e).
- [ ] **Celular real:** probar M, el deslizador, «Ver últimos 10 eventos» y la descarga del CSV en un teléfono (solo se probó con
  toques emulados).
- [ ] **ProM o Disco:** abrir `analisis/logs/entrega/base.xes` y repetir el Inductive Visual Miner o la Heuristics Net (fila del
  informe 5.b).
- [ ] **Graphviz (opcional):** si se instala `dot`, `python analisis/mineria.py` vuelve a dibujar con PM4Py.
- [ ] **Playtest de la Fase 2** con otro equipo (informe 6.f).
- [ ] **Subir el ZIP** `entrega/Grupo2_RoboCell_Fase2.zip` al aula virtual y anotar el enlace de previsualización (informe parte 7).
- [ ] **Postmortem:** completar las opiniones marcadas «por completar» en el informe (parte 8).
- [ ] **Video** de la Fase 2, si la guía lo pide en la entrega.
- [ ] La habilidad del director de arte no estuvo disponible como herramienta en esta sesión: el arte se hizo siguiendo
  `docs/arte.md` sección 13 a mano.

## 6. Qué revisar al despertar

1. Leer las decisiones F2-A1 a F2-A32 y cambiar las que no les gusten (sobre todo F2-A11, meta 9, y F2-A21, +25).
2. Jugar un turno con M abierto y exportar con E; abrir el CSV en Excel (lleva BOM para las tildes).
3. Mirar `analisis/mineria.ipynb` y las figuras de `analisis/salidas/` (hechas con matplotlib, no con Graphviz).
4. Revisar en `docs/informe.md` las partes 4 a 8, sobre todo las respuestas de la ficha D.2 (5.e) y la comparación base frente a
   mejorado (5.d).
5. Actualizar el remoto de git a `Brizad/Robocell-Tycoon` (ver el aviso de arriba).
6. Comprobar que Netlify publicó la versión de `main` (https://flourishing-caramel-127c26.netlify.app).
