# analisis/mineria.py — Discovery, Conformance y Performance del Event Log de RoboCell Tycoon (guía 5.9; ficha D.2; docs/log.md).
#
# Parte del programa de la guía y lo adapta a docs/log.md:
#   - Carga el CSV del simulador (una fila por actividad, Timestamp_Inicio y Timestamp_Fin).
#   - Descubre con DFG, Alpha Miner, Heuristic Miner (red causal) e Inductive Miner (Process Tree, BPMN y Workflow Net).
#   - Conformidad contra analisis/modelo_normativo.pnml: fitness por tokens y por alineamientos, precisión, y 3 casos con desvío
#     explicados con su causa en el juego.
#   - Desempeño: servicio y espera por actividad, cuello de botella, recurso más cargado y tiempo de ciclo.
#   - Preguntas de la ficha D.2 y comparación log base frente a log mejorado (misma semilla).
# Las figuras van a analisis/salidas/ (con Graphviz si está instalado; si no, con matplotlib y networkx: decisión F2-A25) y los
# números a analisis/salidas/mineria_resultados.json.
#
# Uso: python analisis/mineria.py [base.csv] [mejorado.csv]
#      (por defecto analisis/logs/entrega/base.csv y analisis/logs/entrega/mejorado.csv, generados con
#       node scripts/generar-logs.mjs)
import json
import shutil
import sys
import warnings
from collections import Counter
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import pandas as pd  # noqa: E402

warnings.filterwarnings("ignore")
import pm4py  # noqa: E402

RAIZ = Path(__file__).resolve().parent
BASE = Path(sys.argv[1]) if len(sys.argv) > 1 else RAIZ / "logs" / "entrega" / "base.csv"
MEJORADO = Path(sys.argv[2]) if len(sys.argv) > 2 else RAIZ / "logs" / "entrega" / "mejorado.csv"
NORMATIVO = RAIZ / "modelo_normativo.pnml"
OUT = RAIZ / "salidas"
OUT.mkdir(exist_ok=True)

NORMA = ["Recibir_chasis", "Transportar_AGV", "Cargar_CNC", "Fresar", "Descargar_CNC", "Inspeccionar", "Despachar"]
ORDEN = NORMA + ["Desechar_pieza"]
PI_RUPTURA = 0.0645  # ficha D.2
VIAJE_NOMINAL_S = 9  # Transportar_AGV sin esperas: viaje de 4 s + descarga de 5 s
GRAPHVIZ = shutil.which("dot") is not None

COLOR = {"lugar": "#ffffff", "trans": "#cfe2ff", "silenciosa": "#30363d", "inicio": "#2e9e5b", "fin": "#c0392b", "op": "#e0b21b"}


# ---------------------------------------------------------------------------------------------------------------------------
# Carga
# ---------------------------------------------------------------------------------------------------------------------------

def cargar(ruta):
    df = pd.read_csv(ruta, encoding="utf-8-sig")
    df["Timestamp_Inicio"] = pd.to_datetime(df["Timestamp_Inicio"], utc=True)
    df["Timestamp_Fin"] = pd.to_datetime(df["Timestamp_Fin"], utc=True)
    log = pm4py.format_dataframe(df, case_id="Case_ID", activity_key="Activity", timestamp_key="Timestamp_Fin",
                                 start_timestamp_key="Timestamp_Inicio")
    log = log.rename(columns={"Resource_ID": "org:resource"})
    return log


# ---------------------------------------------------------------------------------------------------------------------------
# Dibujo sin Graphviz (matplotlib): capas por distancia desde el inicio, arcos hacia atrás curvos
# ---------------------------------------------------------------------------------------------------------------------------

def _capas(nodos, arcos, fuentes, prioridad=None):
    """Capa de cada nodo: camino más largo desde las fuentes sin contar los arcos que cierran ciclos."""
    sucesores = {n: [] for n in nodos}
    for a, b, *_ in arcos:
        if a in sucesores and b in sucesores:
            sucesores[a].append(b)
    # Arcos de retroceso con una DFS (cierran ciclos).
    atras, estado = set(), {}

    def dfs(u):
        estado[u] = 1
        for v in sucesores[u]:
            if estado.get(v) == 1:
                atras.add((u, v))
            elif v not in estado:
                dfs(v)
        estado[u] = 2

    for f in list(fuentes) + list(nodos):
        if f not in estado:
            dfs(f)
    capa = {n: 0 for n in nodos}
    for _ in range(len(nodos)):
        cambio = False
        for a, b, *_ in arcos:
            if a in capa and b in capa and (a, b) not in atras and a != b and capa[b] < capa[a] + 1:
                capa[b] = capa[a] + 1
                cambio = True
        if not cambio:
            break
    if prioridad:
        for n in nodos:
            if n in prioridad:
                capa[n] = max(capa[n], 0)
    return capa, atras


def dibujar_grafo(nodos, arcos, ruta, titulo, fuentes=(), forma=None, color=None, etiqueta=None, ancho=None):
    """nodos: lista de ids; arcos: (a, b, texto); forma[n]: 'circulo', 'caja', 'rombo' o 'barra'."""
    forma = forma or {}
    color = color or {}
    etiqueta = etiqueta or {}
    capa, atras = _capas(nodos, arcos, fuentes)
    por_capa = {}
    for n in nodos:
        por_capa.setdefault(capa[n], []).append(n)
    pos = {}
    for c, lista in por_capa.items():
        lista.sort(key=lambda n: (ORDEN.index(etiqueta.get(n, n)) if etiqueta.get(n, n) in ORDEN else 99, str(n)))
        for i, n in enumerate(lista):
            pos[n] = (c * 2.7, (i - (len(lista) - 1) / 2) * 1.5)
    ncapas = max(capa.values()) + 1 if capa else 1
    fig, ax = plt.subplots(figsize=(ancho or max(8, ncapas * 2.0), max(3.5, 1.4 * max(len(v) for v in por_capa.values()) + 1.5)))
    def medio(n):
        f = forma.get(n, "caja")
        if f == "circulo":
            return 0.3, 0.3
        if f == "rombo":
            return 0.4, 0.4
        if f == "barra":
            return 0.14, 0.34
        return max(1.5, 0.11 * len(etiqueta.get(n, str(n))) + 0.3) / 2 + 0.03, 0.33

    def borde(n, dx, dy):
        hw, hh = medio(n)
        if dx == 0 and dy == 0:
            return 0, 0
        t = min(hw / abs(dx) if dx else 1e9, hh / abs(dy) if dy else 1e9)
        return dx * t, dy * t

    for a, b, texto in arcos:
        if a not in pos or b not in pos:
            continue
        (x1, y1), (x2, y2) = pos[a], pos[b]
        if a == b:
            ax.annotate("", xy=(x1 + 0.25, y1 + 0.35), xytext=(x1 - 0.25, y1 + 0.35),
                        arrowprops=dict(arrowstyle="-|>", color="#555", lw=1.1, connectionstyle="arc3,rad=-1.6"))
            if texto:
                ax.text(x1, y1 + 0.85, texto, ha="center", fontsize=7, color="#a33")
            continue
        atras_ = (a, b) in atras or x2 <= x1
        salto = not atras_ and abs(y2 - y1) < 1e-9 and abs(capa[b] - capa[a]) > 1  # pasa por encima de otros nodos de la fila
        rad = 0.45 if atras_ else (0.3 if salto else 0.0)
        dx, dy = x2 - x1, y2 - y1
        if rad:
            # Sale y entra por arriba (retroceso) o por abajo (salto hacia adelante).
            s_ = 1 if atras_ else -1
            ha, hb = medio(a)[1], medio(b)[1]
            p1, p2 = (x1, y1 + s_ * ha), (x2, y2 + s_ * hb)
        else:
            ox1, oy1 = borde(a, dx, dy)
            ox2, oy2 = borde(b, -dx, -dy)
            p1, p2 = (x1 + ox1, y1 + oy1), (x2 + ox2, y2 + oy2)
        col = "#a33" if atras_ else ("#2f5f8a" if salto else "#555")
        ax.annotate("", xy=p2, xytext=p1,
                    arrowprops=dict(arrowstyle="-|>", color=col, lw=1.1, shrinkA=0, shrinkB=0, mutation_scale=12,
                                    connectionstyle=f"arc3,rad={rad}"))
        if texto:
            # Punto medio de la curva arc3: el medio de la cuerda más la mitad del desvío del punto de control.
            ddx, ddy = p2[0] - p1[0], p2[1] - p1[1]
            mx = (p1[0] + p2[0]) / 2 + 0.5 * rad * ddy
            my = (p1[1] + p2[1]) / 2 - 0.5 * rad * ddx + (0 if rad else 0.14)
            ax.text(mx, my, texto, ha="center", va="center", fontsize=7, color=col,
                    bbox=dict(boxstyle="round,pad=0.1", fc="white", ec="none", alpha=0.85))
    for n, (x, y) in pos.items():
        f = forma.get(n, "caja")
        texto = etiqueta.get(n, str(n))
        if f == "circulo":
            ax.add_patch(plt.Circle((x, y), 0.28, fc=color.get(n, COLOR["lugar"]), ec="#222", lw=1.2, zorder=3))
            if texto:
                ax.text(x, y - 0.5, texto, ha="center", va="top", fontsize=6.5, color="#444")
        elif f == "barra":
            ax.add_patch(plt.Rectangle((x - 0.12, y - 0.32), 0.24, 0.64, fc=COLOR["silenciosa"], ec="#222", zorder=3))
        elif f == "rombo":
            ax.add_patch(plt.Polygon([(x, y + 0.38), (x + 0.38, y), (x, y - 0.38), (x - 0.38, y)], fc=color.get(n, COLOR["op"]), ec="#222", zorder=3))
            ax.text(x, y, texto, ha="center", va="center", fontsize=8, fontweight="bold", zorder=4)
        else:
            w = max(1.5, 0.11 * len(texto) + 0.3)
            ax.add_patch(plt.Rectangle((x - w / 2, y - 0.3), w, 0.6, fc=color.get(n, COLOR["trans"]), ec="#222", lw=1.1, zorder=3))
            ax.text(x, y, texto, ha="center", va="center", fontsize=7.5, zorder=4)
    xs = [p[0] for p in pos.values()] or [0]
    ys = [p[1] for p in pos.values()] or [0]
    ax.set_xlim(min(xs) - 1.3, max(xs) + 1.3)
    alto_extra = 0.35 * (max(xs) - min(xs)) / 2 + 0.6 if any(True for _ in arcos) else 1.4
    ax.set_ylim(min(ys) - min(alto_extra, 3.2), max(ys) + min(alto_extra, 3.2))
    ax.set_aspect("equal")
    ax.axis("off")
    ax.set_title(titulo, fontsize=11)
    fig.tight_layout()
    fig.savefig(ruta, dpi=130)
    plt.close(fig)


def dibujar_dfg(dfg, ini, fin, ruta, titulo, formato=lambda v: str(v)):
    acts = sorted({a for a, _ in dfg} | {b for _, b in dfg} | set(ini) | set(fin), key=lambda a: ORDEN.index(a) if a in ORDEN else 99)
    nodos = ["▶"] + acts + ["■"]
    arcos = [("▶", a, formato(v)) for a, v in ini.items()] + [(a, b, formato(v)) for (a, b), v in dfg.items()] + [(a, "■", formato(v)) for a, v in fin.items()]
    dibujar_grafo(nodos, arcos, ruta, titulo, fuentes=["▶"], forma={"▶": "circulo", "■": "circulo"},
                  color={"▶": COLOR["inicio"], "■": COLOR["fin"]}, etiqueta={"▶": "inicio", "■": "fin"})


def dibujar_petri(net, im, fm, ruta, titulo):
    nodos, arcos, forma, color, etiqueta = [], [], {}, {}, {}
    for p in net.places:
        nodos.append(p)
        forma[p] = "circulo"
        etiqueta[p] = ""
        if p in im:
            color[p] = COLOR["inicio"]
        if p in fm:
            color[p] = COLOR["fin"]
    for t in net.transitions:
        nodos.append(t)
        if t.label is None:
            forma[t] = "barra"
        else:
            etiqueta[t] = t.label
    for a in net.arcs:
        arcos.append((a.source, a.target, ""))
    dibujar_grafo(nodos, arcos, ruta, titulo, fuentes=list(im.keys()), forma=forma, color=color, etiqueta=etiqueta)


def dibujar_arbol(arbol, ruta, titulo):
    """Process Tree: operadores (→ secuencia, × elección, ∧ paralelo, ↺ ciclo) arriba y hojas abajo."""
    simbolo = {"->": "→", "X": "×", "+": "∧", "*": "↺", "O": "∨"}
    pos, nodos, aristas, hojas = {}, [], [], [0]

    def recorrer(n, prof):
        i = len(nodos)
        nodos.append(n)
        hijos = [recorrer(h, prof + 1) for h in n.children]
        if not hijos:
            x = hojas[0]
            hojas[0] += 1
        else:
            x = sum(pos[h][0] for h in hijos) / len(hijos)
        pos[i] = (x, -prof * 1.3)
        for h in hijos:
            aristas.append((i, h))
        return i

    recorrer(arbol, 0)
    pos = {i: (x * 1.9, y) for i, (x, y) in pos.items()}
    fig, ax = plt.subplots(figsize=(max(8, hojas[0] * 1.9), 2 + 1.3 * (1 + max(-p[1] for p in pos.values()) / 1.3)))
    for a, b in aristas:
        ax.plot([pos[a][0], pos[b][0]], [pos[a][1], pos[b][1]], color="#555", lw=1, zorder=1)
    for i, n in enumerate(nodos):
        x, y = pos[i]
        if n.operator is not None:
            ax.add_patch(plt.Circle((x, y), 0.32, fc=COLOR["op"], ec="#222", zorder=3))
            ax.text(x, y, simbolo.get(str(n.operator), str(n.operator)), ha="center", va="center", fontsize=12, zorder=4)
        else:
            texto = n.label if n.label else "τ"
            w = max(0.6, 0.11 * len(texto) + 0.3)
            ax.add_patch(plt.Rectangle((x - w / 2, y - 0.25), w, 0.5, fc=COLOR["trans"] if n.label else COLOR["silenciosa"], ec="#222", zorder=3))
            ax.text(x, y, texto, ha="center", va="center", fontsize=7, color="#000" if n.label else "#fff", zorder=4)
    ax.set_aspect("equal")
    ax.axis("off")
    ax.autoscale_view()
    ax.margins(0.08)
    ax.set_title(titulo, fontsize=11)
    fig.tight_layout()
    fig.savefig(ruta, dpi=130)
    plt.close(fig)


def dibujar_bpmn(bpmn, ruta, titulo):
    nodos, arcos, forma, color, etiqueta = [], [], {}, {}, {}
    for n in bpmn.get_nodes():
        tipo = type(n).__name__
        nodos.append(n)
        if "Gateway" in tipo:
            forma[n] = "rombo"
            etiqueta[n] = "+" if "Parallel" in tipo else ("O" if "Inclusive" in tipo else "×")
        elif "Event" in tipo:
            forma[n] = "circulo"
            color[n] = COLOR["inicio"] if "Start" in tipo else COLOR["fin"]
            etiqueta[n] = ""
        else:
            etiqueta[n] = n.get_name()
    for f in bpmn.get_flows():
        arcos.append((f.get_source(), f.get_target(), ""))
    fuentes = [n for n in nodos if "Start" in type(n).__name__]
    dibujar_grafo(nodos, arcos, ruta, titulo, fuentes=fuentes, forma=forma, color=color, etiqueta=etiqueta)


def dibujar_heuristica(heu, ruta, titulo):
    """Red causal del Heuristic Miner de PM4Py (dependencia ≥ 0,9; los bucles de longitud 2 salen con su propia medida)."""
    nodos_h = heu.nodes
    acts = sorted(nodos_h, key=lambda a: ORDEN.index(a) if a in ORDEN else 99)
    arcos = []
    for a, nodo in nodos_h.items():
        for destino, aristas in nodo.output_connections.items():
            for e in aristas:
                texto = f"{e.dependency_value:.2f} ({e.dfg_value})" if e.dependency_value else f"bucle de 2 ({e.dfg_value})"
                arcos.append((a, destino.node_name, texto))
    ini = heu.start_activities[0] if heu.start_activities else {}
    fin = heu.end_activities[0] if heu.end_activities else {}
    nodos = ["▶"] + acts + ["■"]
    todos = [("▶", a, str(v)) for a, v in ini.items()] + arcos + [(a, "■", str(v)) for a, v in fin.items()]
    dibujar_grafo(nodos, todos, ruta, titulo, fuentes=["▶"], forma={"▶": "circulo", "■": "circulo"},
                  color={"▶": COLOR["inicio"], "■": COLOR["fin"]},
                  etiqueta={**{a: f"{a} ({nodos_h[a].node_occ})" for a in acts}, "▶": "inicio", "■": "fin"})
    return len(acts), len(arcos)


# ---------------------------------------------------------------------------------------------------------------------------
# Análisis de un log
# ---------------------------------------------------------------------------------------------------------------------------

def causa_desvio(traza, movimientos):
    """Causa en el juego de un desvío (docs/log.md, sección 4)."""
    acts = [e["concept:name"] for e in traza]
    estados = [e.get("Markov_State") for e in traza]
    causas = []
    if acts and acts[0] == "Cargar_CNC":
        causas.append("sin chasis (decisión del jugador y ritmo de los AGV): el brazo cargó un bloque cuando la cola de chasis estaba "
                      "vacía, porque los AGV traen metal más despacio de lo que fresan las 2 CNC o porque una entrega se atendió tarde "
                      "(bloqueo AGV–robot de la Fase 1); faltan Recibir_chasis y Transportar_AGV (docs/log.md, sección 4)")
    if acts.count("Fresar") > 1:
        i = acts.index("Fresar")
        causas.append(f"Fresar repetido: el primer fresado terminó con la herramienta en {estados[i]} (falla_husillo por δ); "
                      "la pieza quedó en retrabajo y se volvió a cargar y fresar (estado de Markov)")
    if "Desechar_pieza" in acts:
        causas.append("Desechar_pieza: segunda Ruptura de la misma pieza (estado de Markov)")
    if acts and acts[0] in ("Fresar", "Descargar_CNC"):
        causas.append("caso retomado tras reintentar desde el último marcado verde (decisión F2-A15)")
    return "; ".join(causas) or "otro"


def analizar(ruta, etiqueta, prefijo=""):
    print(f"\n===== {etiqueta.upper()}: {ruta} =====")
    log = cargar(ruta)
    r = {"log": str(Path(ruta).as_posix()), "casos": int(log["case:concept:name"].nunique()), "eventos": int(len(log))}
    print("Casos:", r["casos"], "· Eventos:", r["eventos"])

    # 1. Variantes
    variantes = pm4py.get_variants(log)
    r["variantes"] = [{"casos": int(n if isinstance(n, int) else len(n)), "traza": " -> ".join(v)}
                      for v, n in sorted(variantes.items(), key=lambda x: -(x[1] if isinstance(x[1], int) else len(x[1])))]
    print("Variantes:", len(variantes))
    for v in r["variantes"][:5]:
        print(f" {v['casos']:4d} casos: {v['traza']}")

    # 2. Descubrimiento
    p = lambda nombre: str(OUT / f"{prefijo}{nombre}")  # noqa: E731
    dfg, ini, fin = pm4py.discover_dfg(log)
    net_a, im_a, fm_a = pm4py.discover_petri_net_alpha(log)
    heu = pm4py.discover_heuristics_net(log, dependency_threshold=0.9)
    arbol = pm4py.discover_process_tree_inductive(log, noise_threshold=0.2)
    bpmn = pm4py.convert_to_bpmn(arbol)
    net_i, im_i, fm_i = pm4py.convert_to_petri_net(arbol)
    pm4py.write_pnml(net_i, im_i, fm_i, p("modelo_descubierto.pnml"))
    if GRAPHVIZ:
        pm4py.save_vis_dfg(dfg, ini, fin, p("dfg.png"))
        pm4py.save_vis_petri_net(net_a, im_a, fm_a, p("alpha.png"))
        pm4py.save_vis_heuristics_net(heu, p("heuristic_causal_net.png"))
        pm4py.save_vis_process_tree(arbol, p("process_tree.png"))
        pm4py.save_vis_bpmn(bpmn, p("bpmn.png"))
        pm4py.save_vis_petri_net(net_i, im_i, fm_i, p("inductive_petri.png"))
        heu_act = len(heu.nodes)
        heu_arcos = sum(len(n.output_connections) for n in heu.nodes.values())
    else:
        dibujar_dfg(dfg, ini, fin, p("dfg.png"), f"DFG ({etiqueta}): frecuencia de cada relación directa")
        dibujar_petri(net_a, im_a, fm_a, p("alpha.png"), f"Alpha Miner ({etiqueta})")
        heu_act, heu_arcos = dibujar_heuristica(heu, p("heuristic_causal_net.png"), f"Heuristic Miner, red causal ({etiqueta}, dependencia ≥ 0,9)")
        dibujar_arbol(arbol, p("process_tree.png"), f"Inductive Miner, Process Tree ({etiqueta}, ruido 0,2)")
        dibujar_bpmn(bpmn, p("bpmn.png"), f"Inductive Miner → BPMN ({etiqueta})")
        dibujar_petri(net_i, im_i, fm_i, p("inductive_petri.png"), f"Inductive Miner → Workflow Net ({etiqueta})")
    acts = {a for a, _ in dfg} | {b for _, b in dfg}
    hay_retrabajo = any(a == "Fresar" and b == "Cargar_CNC" for a, b in dfg)
    r["descubrimiento"] = {
        "DFG": {"actividades": len(acts), "arcos": len(dfg) + len(ini) + len(fin), "retrabajo": hay_retrabajo},
        "Alpha": {"transiciones": len([t for t in net_a.transitions if t.label]), "lugares": len(net_a.places), "arcos": len(net_a.arcs),
                  "solida": bool(pm4py.check_soundness(net_a, im_a, fm_a)[0])},
        "Heuristic": {"actividades": heu_act, "arcos": heu_arcos},
        "Inductive": {"arbol": str(arbol), "transiciones": len([t for t in net_i.transitions if t.label]),
                      "silenciosas": len([t for t in net_i.transitions if not t.label]), "lugares": len(net_i.places), "arcos": len(net_i.arcs),
                      "solida": bool(pm4py.check_soundness(net_i, im_i, fm_i)[0])},
    }
    print("Árbol del Inductive Miner:", arbol)

    # 3. Conformidad contra el modelo normativo
    net_n, im_n, fm_n = pm4py.read_pnml(str(NORMATIVO))
    if not prefijo:
        if GRAPHVIZ:
            pm4py.save_vis_petri_net(net_n, im_n, fm_n, str(OUT / "modelo_normativo.png"))
        else:
            dibujar_petri(net_n, im_n, fm_n, str(OUT / "modelo_normativo.png"), "Modelo normativo (Workflow Net de la ficha D.2)")
    tbr = pm4py.fitness_token_based_replay(log, net_n, im_n, fm_n)
    ali = pm4py.fitness_alignments(log, net_n, im_n, fm_n)
    prec = pm4py.precision_token_based_replay(log, net_n, im_n, fm_n)
    ev = pm4py.convert_to_event_log(log)
    diag = pm4py.conformance_diagnostics_alignments(ev, net_n, im_n, fm_n)
    desviados = [(t, d) for t, d in zip(ev, diag) if d["fitness"] < 1]
    print(f"Fitness (tokens): {tbr['log_fitness']:.3f} · trazas que ajustan: {tbr['perc_fit_traces']:.1f} %")
    print(f"Fitness (alineamientos): {ali['log_fitness']:.3f} · Precisión: {prec:.3f}")
    print("Casos con desvío:", len(desviados), "de", len(diag))
    tipos = Counter()
    ejemplos = {}
    for t, d in desviados:
        movs = [(a, b) for a, b in d["alignment"] if a != b]
        clave = tuple(sorted(set(f"log:{a}" if b == ">>" else f"modelo:{b}" for a, b in movs)))
        tipos[clave] += 1
        ejemplos.setdefault(clave, (t, d, movs))
    casos_explicados = []
    for clave, (t, d, movs) in list(ejemplos.items())[:3]:
        caso = {
            "caso": t.attributes["concept:name"],
            "traza": [e["concept:name"] for e in t],
            "fitness": round(d["fitness"], 4),
            "movimientos": [("solo en el log: " + a) if b == ">>" else ("solo en el modelo: " + b) for a, b in movs],
            "causa": causa_desvio(t, movs),
        }
        casos_explicados.append(caso)
        print(f"  {caso['caso']}: {' -> '.join(caso['traza'])}\n    desvíos: {caso['movimientos']}\n    causa: {caso['causa']}")
    # Si hay menos de 3 tipos distintos, se completan con otros casos del tipo más frecuente.
    for t, d in desviados:
        if len(casos_explicados) >= 3:
            break
        if any(c["caso"] == t.attributes["concept:name"] for c in casos_explicados):
            continue
        movs = [(a, b) for a, b in d["alignment"] if a != b]
        casos_explicados.append({"caso": t.attributes["concept:name"], "traza": [e["concept:name"] for e in t], "fitness": round(d["fitness"], 4),
                                 "movimientos": [("solo en el log: " + a) if b == ">>" else ("solo en el modelo: " + b) for a, b in movs],
                                 "causa": causa_desvio(t, movs)})
    mas_frecuente = tipos.most_common(1)[0] if tipos else ((), 0)
    r["conformidad"] = {
        "fitness_tokens": round(tbr["log_fitness"], 4),
        "trazas_que_ajustan_tokens_pct": round(tbr["perc_fit_traces"], 2),
        "fitness_alineamientos": round(ali["log_fitness"], 4),
        "precision": round(prec, 4),
        "casos_con_desvio": len(desviados),
        "casos_con_desvio_pct": round(100 * len(desviados) / len(diag), 2),
        "tipos_de_desvio": [{"movimientos": list(k), "casos": n} for k, n in tipos.most_common()],
        "desvio_mas_frecuente": {"movimientos": list(mas_frecuente[0]), "casos": mas_frecuente[1],
                                 "causa": causa_desvio(*ejemplos[mas_frecuente[0]][::2]) if mas_frecuente[1] else ""},
        "casos_explicados": casos_explicados,
    }

    # 4. Desempeño
    pdfg, pini, pfin = pm4py.discover_performance_dfg(log)
    if GRAPHVIZ:
        pm4py.save_vis_performance_dfg(pdfg, pini, pfin, p("performance_dfg.png"))
    else:
        media = {k: (v["mean"] if isinstance(v, dict) else v) for k, v in pdfg.items()}
        dibujar_dfg(media, {a: "" for a in pini}, {a: "" for a in pfin}, p("performance_dfg.png"),
                    f"DFG de desempeño ({etiqueta}): tiempo medio entre actividades (s)", formato=lambda v: f"{v:.1f} s" if v != "" else "")
    log = log.sort_values(["case:concept:name", "start_timestamp"])
    log["servicio_min"] = (log["time:timestamp"] - log["start_timestamp"]).dt.total_seconds() / 60
    fin_anterior = log.groupby("case:concept:name")["time:timestamp"].shift()
    log["espera_min"] = (log["start_timestamp"] - fin_anterior).dt.total_seconds().fillna(0).clip(lower=0) / 60
    tabla = log.groupby("concept:name").agg(casos=("case:concept:name", "nunique"), servicio_medio=("servicio_min", "mean"),
                                            espera_media=("espera_min", "mean"), espera_total=("espera_min", "sum"))
    tabla = tabla.sort_values("espera_total", ascending=False).round(3)
    print(tabla)
    print("Cuello de botella:", tabla.index[0])
    ciclo = log.groupby("case:concept:name").agg(ini=("start_timestamp", "min"), fin=("time:timestamp", "max"))
    ciclo_min = (ciclo["fin"] - ciclo["ini"]).dt.total_seconds() / 60
    uso = log.groupby("org:resource")["servicio_min"].sum().sort_values(ascending=False).round(2)
    print(f"Tiempo de ciclo: media {ciclo_min.mean():.2f} min · máximo {ciclo_min.max():.2f} min")
    print("Minutos de servicio por recurso:\n", uso)
    tabla.to_csv(p("desempeno_por_actividad.csv"))
    duracion_min = (log["time:timestamp"].max() - log["start_timestamp"].min()).total_seconds() / 60
    r["desempeno"] = {
        "por_actividad": tabla.reset_index().to_dict(orient="records"),
        "cuello_de_botella": tabla.index[0],
        "espera_cuello_min": round(float(tabla.iloc[0]["espera_total"]), 3),
        "ciclo_medio_min": round(float(ciclo_min.mean()), 3),
        "ciclo_max_min": round(float(ciclo_min.max()), 3),
        "uso_recursos_min": {k: float(v) for k, v in uso.items()},
        "recurso_mas_cargado": uso.index[0],
        "uso_mas_cargado_min": float(uso.iloc[0]),
        "duracion_log_min": round(duracion_min, 3),
        "casos_por_turno_180s": round(r["casos"] / (duracion_min / 3), 3),
    }

    # 5. Preguntas de la ficha D.2 y relación con la cadena de Markov
    fresar = log[log["concept:name"] == "Fresar"]
    por_caso = fresar.groupby("case:concept:name").size()
    repiten = int((por_caso > 1).sum())
    rupturas = int((fresar["Markov_State"] == "Ruptura").sum())
    # Tiempo que explica la Ruptura: desde el Fresar roto hasta que la pieza vuelve a empezar a fresarse (reparación y recarga).
    perdido = 0.0
    for caso, g in fresar.groupby("case:concept:name"):
        g = g.sort_values("start_timestamp")
        if len(g) > 1:
            perdido += (g.iloc[1]["start_timestamp"] - g.iloc[0]["time:timestamp"]).total_seconds() / 60
    espera_fresar = float(tabla.loc["Fresar", "espera_total"]) if "Fresar" in tabla.index else 0.0
    espera_total = float(tabla["espera_total"].sum())
    trans = log[log["concept:name"] == "Transportar_AGV"]
    extra = ((trans["time:timestamp"] - trans["start_timestamp"]).dt.total_seconds() - VIAJE_NOMINAL_S).clip(lower=0)
    sin_chasis = int(sum(1 for t in ev if t[0]["concept:name"] == "Cargar_CNC"))
    r["ficha_D2"] = {
        "piezas_que_repiten_fresar": repiten,
        "pct_repiten_fresar": round(100 * repiten / r["casos"], 2),
        "fresados": int(len(fresar)),
        "fresados_con_ruptura": rupturas,
        "pct_fresados_con_ruptura": round(100 * rupturas / max(1, len(fresar)), 2),
        "pi_ruptura_pct": 100 * PI_RUPTURA,
        "minutos_perdidos_por_ruptura": round(perdido, 3),
        "espera_total_antes_de_fresar_min": round(espera_fresar, 3),
        "espera_total_log_min": round(espera_total, 3),
        "pct_espera_total_explicada_por_ruptura": round(100 * perdido / espera_total, 2) if espera_total else 0,
        "casos_sin_chasis": sin_chasis,
        "transportes": int(len(trans)),
        "transportes_con_espera_agv_robot": int((extra > 0.01).sum()),
        "espera_agv_robot_min": round(float(extra.sum()) / 60, 3),
    }
    d2 = r["ficha_D2"]
    print(f"D.2: {d2['piezas_que_repiten_fresar']} de {r['casos']} piezas repiten Fresar ({d2['pct_repiten_fresar']} %) frente a "
          f"π_Ruptura = {d2['pi_ruptura_pct']:.2f} %; {d2['fresados_con_ruptura']} de {d2['fresados']} fresados terminan en Ruptura "
          f"({d2['pct_fresados_con_ruptura']} %).")
    print(f"D.2: la Ruptura explica {d2['minutos_perdidos_por_ruptura']:.2f} min ({d2['pct_espera_total_explicada_por_ruptura']} % de la "
          f"espera total). Transportes con espera AGV–robot: {d2['transportes_con_espera_agv_robot']} de {d2['transportes']} "
          f"({d2['espera_agv_robot_min']:.2f} min); casos sin chasis: {d2['casos_sin_chasis']}.")
    return r


def comparar(b, m):
    def cambio(x, y):
        return round(100 * (y - x) / x, 2) if x else None
    filas = [
        ("Tiempo de ciclo medio (min)", b["desempeno"]["ciclo_medio_min"], m["desempeno"]["ciclo_medio_min"]),
        (f"Espera total en el cuello de botella del base, {b['desempeno']['cuello_de_botella']} (min)",
         next(x["espera_total"] for x in b["desempeno"]["por_actividad"] if x["concept:name"] == b["desempeno"]["cuello_de_botella"]),
         next((x["espera_total"] for x in m["desempeno"]["por_actividad"] if x["concept:name"] == b["desempeno"]["cuello_de_botella"]), 0)),
        ("Casos cerrados por turno de 180 s", b["desempeno"]["casos_por_turno_180s"], m["desempeno"]["casos_por_turno_180s"]),
        ("Fitness contra el modelo normativo (alineamientos)", b["conformidad"]["fitness_alineamientos"], m["conformidad"]["fitness_alineamientos"]),
        (f"Uso del recurso más cargado del base, {b['desempeno']['recurso_mas_cargado']} (min)", b["desempeno"]["uso_mas_cargado_min"],
         m["desempeno"]["uso_recursos_min"].get(b["desempeno"]["recurso_mas_cargado"], 0)),
        ("Piezas que repiten Fresar", b["ficha_D2"]["piezas_que_repiten_fresar"], m["ficha_D2"]["piezas_que_repiten_fresar"]),
    ]
    tabla = [{"indicador": n, "base": x, "mejorado": y, "cambio_pct": cambio(x, y)} for n, x, y in filas]
    print("\n===== BASE FRENTE A MEJORADO =====")
    for f in tabla:
        print(f"  {f['indicador']}: {f['base']} → {f['mejorado']} ({f['cambio_pct']} %)")
    # Figura de la comparación.
    fig, ax = plt.subplots(figsize=(8.5, 3.6))
    nombres = ["Tiempo de ciclo medio", f"Espera en {b['desempeno']['cuello_de_botella']}", "Casos por turno de 180 s",
               "Fitness (alineamientos)", f"Uso de {b['desempeno']['recurso_mas_cargado']}", "Piezas que repiten Fresar"]
    valores = [f["cambio_pct"] or 0 for f in tabla]
    ax.barh(nombres, valores, color=["#2e9e5b" if (v < 0) != (i in (2, 3)) else "#c0392b" for i, v in enumerate(valores)])
    for i, v in enumerate(valores):
        ax.text(v + (1.5 if v >= 0 else -1.5), i, f"{v:+.1f} %", va="center", ha="left" if v >= 0 else "right", fontsize=8)
    ax.axvline(0, color="#333", lw=0.8)
    ax.set_xlim(min(valores) - 15, max(valores) + 15)
    ax.set_xlabel("Cambio del log mejorado frente al base (%) · verde = mejora, rojo = empeora")
    ax.set_title("Mejora: cambio preventivo en Alerta_Vibracion (misma semilla)", fontsize=10)
    ax.invert_yaxis()
    fig.tight_layout()
    fig.savefig(OUT / "comparacion_base_mejorado.png", dpi=130)
    plt.close(fig)
    return tabla


if __name__ == "__main__":
    print("Graphviz:", "sí (pm4py.save_vis_*)" if GRAPHVIZ else "no; figuras con matplotlib y networkx")
    base = analizar(BASE, "base")
    resultados = {"graphviz": GRAPHVIZ, "base": base}
    if MEJORADO.exists():
        mejor = analizar(MEJORADO, "mejorado", prefijo="mejorado_")
        resultados["mejorado"] = mejor
        resultados["comparacion"] = comparar(base, mejor)
    with open(OUT / "mineria_resultados.json", "w", encoding="utf-8") as f:
        json.dump(resultados, f, ensure_ascii=False, indent=2, default=str)
    print("\nResultados en", (OUT / "mineria_resultados.json").as_posix())
