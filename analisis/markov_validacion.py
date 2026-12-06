# analisis/markov_validacion.py -- validación de la Cadena de Markov de RoboCell Tycoon (ficha D.2 de la guía del Laboratorio 2)
#
# Cadena: desgaste de la herramienta de cada CNC. 1 paso k = 1 ciclo de fresado de 10 s. pi^(0) = (1, 0, 0, 0).
# Se ejecuta desde la raíz del proyecto:  analisis/.venv/Scripts/python analisis/markov_validacion.py
# Guarda analisis/resultados_python.json (referencia para las pruebas del juego) y las figuras en analisis/salidas/.
#
# Verifica, en este orden:
#   1. P es estocástica (sin negativos y cada fila suma 1).
#   2. Chapman-Kolmogorov: P^(m+n) = P^m · P^n.
#   3. Análisis transitorio: pi^(n) = pi^(0) · P^n.
#   4. Clases que se comunican, recurrente / transitorio / absorbente y periodo de cada estado.
#   5. Estado estacionario pi = pi · P y tiempos medios de retorno 1/pi_j.
#   6. Versión con Ruptura absorbente (vida útil): N = (I - Q)^-1, t = N·1, B = N·R y P(Ruptura en n pasos).
#   7. Simulación de 10 000 pasos con semilla, frecuencias, P estimada y prueba chi-cuadrado.
#   8. Comparación con los valores de referencia de la ficha D.2 (el programa falla si no coinciden).
import json
from math import gcd
from pathlib import Path

import numpy as np
from scipy import stats

AQUI = Path(__file__).resolve().parent
SALIDAS = AQUI / "salidas"
SALIDAS.mkdir(exist_ok=True)

# ---- Ficha D.2 (se copia sin cambiar) ----
ESTADOS = ["Nueva", "Desgaste_Medio", "Alerta_Vibracion", "Ruptura"]
P = np.array([[0.85, 0.15, 0.00, 0.00],
              [0.00, 0.80, 0.17, 0.03],
              [0.00, 0.00, 0.70, 0.30],
              [1.00, 0.00, 0.00, 0.00]])
PI0 = np.array([1.0, 0.0, 0.0, 0.0])
PASO_S = 10  # 1 paso k = 1 ciclo de fresado de 10 s de simulación
ABSORBENTES = []  # la cadena del juego es ergódica: Ruptura vuelve a Nueva (cambio de herramienta)
RUPTURA = ESTADOS.index("Ruptura")
SEMILLA, PASOS = 2026, 10_000
TOL = 1e-12

# Valores de referencia de la ficha D.2 (4 decimales; t y el retorno con 1 decimal).
FICHA = {
    "pi": [0.4301, 0.3226, 0.1828, 0.0645],
    "retorno_ruptura": 15.5,
    "t_nueva": 14.5,
    "P_ruptura_10": 0.3648,
    "P_ruptura_20": 0.8052,
}

# ---- 1. P estocástica ----
assert P.shape == (4, 4)
assert np.all(P >= 0), "P tiene valores negativos"
assert np.allclose(P.sum(axis=1), 1, atol=TOL), f"una fila de P no suma 1: {P.sum(axis=1)}"
assert abs(PI0.sum() - 1) < TOL

# ---- 2. Chapman-Kolmogorov ----
potencia = lambda M, n: np.linalg.matrix_power(M, n)
chapman = []
for m, n in [(2, 3), (1, 4), (5, 5), (3, 7), (10, 10)]:
    izq, der = potencia(P, m + n), potencia(P, m) @ potencia(P, n)
    dif = float(np.abs(izq - der).max())
    assert dif < 1e-12, f"Chapman-Kolmogorov falla con m={m}, n={n}"
    chapman.append({"m": m, "n": n, "max_diferencia": dif})

# ---- 3. Análisis transitorio ----
transitorio = {n: (PI0 @ potencia(P, n)).tolist() for n in (1, 2, 3, 5, 10, 20)}
serie_transitoria = [(PI0 @ potencia(P, n)).tolist() for n in range(0, 41)]


# ---- 4. Clasificación de estados ----
def clasificar(M):
    """Clases que se comunican (por alcanzabilidad), tipo de cada estado y periodo (mcd de los n con p_ii^(n) > 0)."""
    k = len(M)
    alcanza = (M > 0).astype(int) | np.eye(k, dtype=int)
    for _ in range(k):  # cierre transitivo
        alcanza = ((alcanza @ alcanza) > 0).astype(int)
    clases, vistos = [], set()
    for i in range(k):
        if i in vistos:
            continue
        clase = [j for j in range(k) if alcanza[i, j] and alcanza[j, i]]
        vistos.update(clase)
        clases.append(clase)
    tipo = {}
    for clase in clases:
        cerrada = all(not (M[i, j] > 0) for i in clase for j in range(k) if j not in clase)
        for i in clase:
            tipo[i] = "absorbente" if M[i, i] == 1 else ("recurrente" if cerrada else "transitorio")
    periodo = {}
    for i in range(k):
        g, Mn = 0, np.eye(k)
        for n in range(1, 4 * k + 1):
            Mn = Mn @ M
            if Mn[i, i] > 0:
                g = gcd(g, n)
        periodo[i] = g
    return clases, tipo, periodo


clases, tipo, periodo = clasificar(P)
irreducible = len(clases) == 1
aperiodica = all(periodo[i] == 1 for i in range(len(P)))
ergodica = irreducible and aperiodica
assert ergodica, "la ficha dice que la cadena es ergódica"

# ---- 5. Estado estacionario ----
n_est = len(P)
A = np.vstack([P.T - np.eye(n_est), np.ones(n_est)])
b = np.r_[np.zeros(n_est), 1.0]
pi = np.linalg.lstsq(A, b, rcond=None)[0]
assert np.allclose(pi @ P, pi, atol=1e-12) and abs(pi.sum() - 1) < 1e-12
retorno = 1 / pi

# ---- 6. Vida útil: misma cadena con Ruptura absorbente ----
P_abs = P.copy()
P_abs[RUPTURA] = 0.0
P_abs[RUPTURA, RUPTURA] = 1.0
T = [i for i in range(len(P)) if i != RUPTURA]
Q, R = P_abs[np.ix_(T, T)], P_abs[np.ix_(T, [RUPTURA])]
N = np.linalg.inv(np.eye(len(T)) - Q)
t = N.sum(axis=1)
B = N @ R
P_ruptura_en = {n: float((PI0 @ potencia(P_abs, n))[RUPTURA]) for n in range(0, 41)}
clases_abs, tipo_abs, periodo_abs = clasificar(P_abs)

# ---- 7. Simulación con semilla ----
rng = np.random.default_rng(SEMILLA)
x, visitas, conteo = 0, np.zeros(len(P)), np.zeros_like(P)
for _ in range(PASOS):
    y = rng.choice(len(P), p=P[x])
    conteo[x, y] += 1
    visitas[y] += 1
    x = y
frecuencias = visitas / PASOS
P_est = conteo / conteo.sum(axis=1, keepdims=True).clip(min=1)
max_dif_pi = float(np.abs(frecuencias - pi).max())

# Prueba chi-cuadrado de las transiciones observadas frente a P (solo celdas con p_ij > 0).
n_i = conteo.sum(axis=1)
esperadas = n_i[:, None] * P
celdas = P > 0
chi2 = float((((conteo - esperadas) ** 2 / np.where(celdas, esperadas, 1))[celdas]).sum())
gl = int(sum(max(int(celdas[i].sum()) - 1, 0) for i in range(len(P))))
valor_p = float(stats.chi2.sf(chi2, gl))

# ---- 8. Comparación con la ficha D.2 ----
comparacion = [
    ("pi_Nueva", pi[0], FICHA["pi"][0], 5e-5),
    ("pi_Desgaste_Medio", pi[1], FICHA["pi"][1], 5e-5),
    ("pi_Alerta_Vibracion", pi[2], FICHA["pi"][2], 5e-5),
    ("pi_Ruptura", pi[3], FICHA["pi"][3], 5e-5),
    ("retorno_Ruptura (pasos)", retorno[RUPTURA], FICHA["retorno_ruptura"], 5e-2),
    ("t desde Nueva (pasos)", t[0], FICHA["t_nueva"], 5e-2),
    ("P(Ruptura en 10 pasos)", P_ruptura_en[10], FICHA["P_ruptura_10"], 5e-5),
    ("P(Ruptura en 20 pasos)", P_ruptura_en[20], FICHA["P_ruptura_20"], 5e-5),
]
for nombre, python, ficha, tol in comparacion:
    assert abs(python - ficha) <= tol, f"{nombre}: Python {python:.6f} y la ficha {ficha}"
assert max_dif_pi < 0.02, f"las frecuencias de {PASOS} pasos se alejan de pi en {max_dif_pi:.4f}"

resultado = {
    "cadena": "Herramienta_CNC",
    "ficha": "D.2",
    "estados": ESTADOS,
    "P": P.tolist(),
    "pi0": PI0.tolist(),
    "paso_s": PASO_S,
    "absorbentes": ABSORBENTES,
    "eventosFase1": {"Ruptura": "falla_husillo"},
    "chapman_kolmogorov": chapman,
    "transitorio": transitorio,
    "clasificacion": {
        "clases": [[ESTADOS[i] for i in c] for c in clases],
        "tipo": {ESTADOS[i]: tipo[i] for i in range(len(P))},
        "periodo": {ESTADOS[i]: periodo[i] for i in range(len(P))},
        "irreducible": irreducible,
        "aperiodica": aperiodica,
        "ergodica": ergodica,
    },
    "pi": pi.tolist(),
    "retorno_medio": retorno.tolist(),
    "absorcion_ruptura": {
        "nota": "Vida útil de una herramienta nueva: la misma P con la fila Ruptura = (0; 0; 0; 1).",
        "transitorios": [ESTADOS[i] for i in T],
        "absorbentes": ["Ruptura"],
        "clases": [[ESTADOS[i] for i in c] for c in clases_abs],
        "tipo": {ESTADOS[i]: tipo_abs[i] for i in range(len(P))},
        "Q": Q.tolist(),
        "R": R.tolist(),
        "N": N.tolist(),
        "t": t.tolist(),
        "B": B.tolist(),
        "P_ruptura_en_n": {str(n): v for n, v in P_ruptura_en.items()},
    },
    "simulacion": {
        "semilla": SEMILLA,
        "pasos": PASOS,
        "generador": "numpy.random.default_rng (PCG64); el juego usa otro generador, así que se compara con tolerancia 0,02",
        "conteos": conteo.astype(int).tolist(),
        "max_diferencia_frecuencia_pi": max_dif_pi,
        "chi_cuadrado": {"estadistico": chi2, "grados_libertad": gl, "valor_p": valor_p,
                         "rechaza_P_con_alfa_0_05": valor_p < 0.05},
    },
    "frecuencias": frecuencias.tolist(),
    "P_estimada": P_est.tolist(),
    "comparacion_ficha": [{"valor": nmb, "python": float(py), "ficha": fi, "coincide": True} for nmb, py, fi, _ in comparacion],
}
with open(AQUI / "resultados_python.json", "w", encoding="utf-8") as f:
    json.dump(resultado, f, indent=2, ensure_ascii=False)

# ---- Figuras (matplotlib, fondo blanco para el informe) ----
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyArrowPatch

# Colores de los estados (docs/arte.md, sección 13): de menor a mayor riesgo. Cada estado lleva siempre su nombre.
COLOR = ["#2e9e5b", "#e0b21b", "#d9621a", "#c03ba0"]
TINTA, GRIS, REJILLA = "#1f2328", "#57606a", "#d0d7de"
NOMBRE = ["Nueva", "Desgaste_Medio", "Alerta_Vibración", "Ruptura"]
plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 10, "axes.edgecolor": REJILLA, "axes.labelcolor": TINTA,
                     "xtick.color": GRIS, "ytick.color": GRIS, "axes.titlecolor": TINTA, "axes.spines.top": False,
                     "axes.spines.right": False})


def guardar(fig, nombre):
    fig.savefig(SALIDAS / nombre, dpi=160, bbox_inches="tight", facecolor="white")
    plt.close(fig)


# 1. Diagrama de transición: un nodo por estado y una flecha por cada p_ij > 0.
fig, ax = plt.subplots(figsize=(8, 4.2))
pos = {0: (0, 1), 1: (3, 1), 2: (6, 1), 3: (3, -0.6)}
for i, (x0, y0) in pos.items():
    ax.add_patch(plt.Circle((x0, y0), 0.55, color=COLOR[i], zorder=3))
    ax.text(x0, y0, NOMBRE[i].replace("_", "\n"), ha="center", va="center", fontsize=8.5, color="white", fontweight="bold", zorder=4)
for i in range(4):
    for j in range(4):
        if P[i, j] <= 0:
            continue
        if i == j:
            x0, y0 = pos[i]
            ax.add_patch(FancyArrowPatch((x0 - 0.3, y0 + 0.47), (x0 + 0.3, y0 + 0.47), connectionstyle="arc3,rad=-1.6",
                                         arrowstyle="-|>", mutation_scale=12, color=GRIS, lw=1.2))
            ax.text(x0, y0 + 1.15, f"{P[i, j]:.2f}", ha="center", fontsize=9, color=TINTA)
            continue
        (x0, y0), (x1, y1) = pos[i], pos[j]
        d = np.hypot(x1 - x0, y1 - y0)
        ux, uy = (x1 - x0) / d, (y1 - y0) / d
        a, z = (x0 + ux * 0.58, y0 + uy * 0.58), (x1 - ux * 0.58, y1 - uy * 0.58)
        rad = 0.25 if (i, j) == (3, 0) else 0.12
        ax.add_patch(FancyArrowPatch(a, z, connectionstyle=f"arc3,rad={rad}", arrowstyle="-|>", mutation_scale=12, color=GRIS, lw=1.2))
        mx, my = (a[0] + z[0]) / 2 - uy * 0.25, (a[1] + z[1]) / 2 + ux * 0.25
        ax.text(mx, my, f"{P[i, j]:.2f}", ha="center", va="center", fontsize=9, color=TINTA,
                bbox={"boxstyle": "round,pad=0.15", "fc": "white", "ec": "none"})
ax.set_xlim(-1, 7)
ax.set_ylim(-1.5, 2.4)
ax.set_aspect("equal")
ax.axis("off")
ax.set_title("Desgaste de la herramienta CNC: una clase, periodo 1 (ergódica)", fontsize=11)
guardar(fig, "diagrama_transiciones.png")

# 2. Matriz P como mapa de calor (una sola tinta, de blanco a azul) con los valores a dos decimales.
fig, ax = plt.subplots(figsize=(5.6, 4.4))
ax.imshow(P, cmap="Blues", vmin=0, vmax=1)
for i in range(4):
    for j in range(4):
        ax.text(j, i, f"{P[i, j]:.2f}", ha="center", va="center", fontsize=11, color="white" if P[i, j] > 0.55 else TINTA)
ax.set_xticks(range(4), NOMBRE, rotation=20, ha="right")
ax.set_yticks(range(4), NOMBRE)
ax.set_xlabel("Estado siguiente j")
ax.set_ylabel("Estado actual i")
ax.set_title("Matriz de transición P (filas suman 1)", fontsize=11)
for s in ax.spines.values():
    s.set_visible(False)
guardar(fig, "matriz_P.png")

# 3. Análisis transitorio pi^(n) = pi^(0) · P^n desde Nueva, con pi como línea de referencia.
serie = np.array(serie_transitoria)
fig, ax = plt.subplots(figsize=(7.5, 4))
for j in range(4):
    ax.plot(range(len(serie)), serie[:, j], color=COLOR[j], lw=2, label=NOMBRE[j])
    ax.axhline(pi[j], color=COLOR[j], lw=0.8, ls=":")
    ax.text(len(serie) - 0.5, serie[-1, j], f" {NOMBRE[j]}  π = {pi[j]:.4f}", va="center", fontsize=8.5, color=TINTA)
ax.set_xlim(0, 40)
ax.set_ylim(0, 1.02)
ax.set_xlabel("Paso n (1 paso = 1 fresado de 10 s)")
ax.set_ylabel("Probabilidad")
ax.grid(axis="y", color=REJILLA, lw=0.6)
ax.legend(loc="upper center", ncol=4, frameon=False, fontsize=8.5, bbox_to_anchor=(0.5, 1.12))
ax.set_title("π^(n) = π^(0)·P^n desde una herramienta Nueva", fontsize=11, pad=24)
guardar(fig, "transitorio.png")

# 4. Estado estacionario contra frecuencias de la simulación (10 000 pasos, semilla 2026).
fig, ax = plt.subplots(figsize=(7, 4))
xs = np.arange(4)
ax.bar(xs - 0.2, pi, width=0.38, color=COLOR, edgecolor="white", linewidth=2, label="π teórico")
ax.bar(xs + 0.2, frecuencias, width=0.38, color=COLOR, alpha=0.45, edgecolor="white", linewidth=2, hatch="//",
       label=f"Frecuencia en {PASOS} pasos")
for j in range(4):
    ax.text(xs[j] - 0.2, pi[j] + 0.01, f"{pi[j]:.4f}", ha="center", fontsize=8.5, color=TINTA)
    ax.text(xs[j] + 0.2, frecuencias[j] + 0.01, f"{frecuencias[j]:.4f}", ha="center", fontsize=8.5, color=GRIS)
ax.set_xticks(xs, NOMBRE)
ax.set_ylabel("Fracción del tiempo")
ax.set_ylim(0, 0.5)
ax.grid(axis="y", color=REJILLA, lw=0.6)
ax.set_axisbelow(True)
ax.legend(frameon=False, fontsize=9)
ax.set_title(f"π contra la simulación con semilla {SEMILLA} (diferencia máxima {max_dif_pi:.4f})", fontsize=11)
guardar(fig, "estacionario_vs_simulacion.png")

# 5. Vida útil: P(Ruptura en n pasos) con Ruptura absorbente.
ns = np.arange(0, 41)
ys = np.array([P_ruptura_en[n] for n in ns])
fig, ax = plt.subplots(figsize=(7, 3.8))
ax.plot(ns, ys, color=COLOR[3], lw=2)
for n in (10, 20):
    ax.plot([n], [P_ruptura_en[n]], "o", ms=8, color=COLOR[3], mec="white", mew=2)
    ax.annotate(f"n = {n}: {P_ruptura_en[n]:.4f}", (n, P_ruptura_en[n]), xytext=(-98, 6) if n == 10 else (8, -14),
                textcoords="offset points", fontsize=9, color=TINTA)
ax.axvline(t[0], color=GRIS, lw=1, ls="--")
ax.text(t[0] + 0.4, 0.05, f"vida media t = {t[0]:.1f} pasos", fontsize=9, color=GRIS)
ax.set_xlim(0, 40)
ax.set_ylim(0, 1.02)
ax.set_xlabel("Paso n desde una herramienta Nueva")
ax.set_ylabel("P(Ruptura en n pasos o antes)")
ax.grid(axis="y", color=REJILLA, lw=0.6)
ax.set_title("Vida útil de la herramienta (Ruptura absorbente)", fontsize=11)
guardar(fig, "absorcion_vida_util.png")

# ---- Resumen en consola ----
print("Cadena Herramienta_CNC (ficha D.2) · P estocástica · Chapman-Kolmogorov verificado")
print(f"Clases: {resultado['clasificacion']['clases']} · periodos {list(periodo.values())} · ergódica: {ergodica}")
print("pi^(5) desde Nueva:", np.round(transitorio[5], 4))
print("pi =", np.round(pi, 4), "· retorno =", np.round(retorno, 2))
print(f"Ruptura absorbente: t = {np.round(t, 2)} · P(Ruptura en 10) = {P_ruptura_en[10]:.4f} · en 20 = {P_ruptura_en[20]:.4f}")
print(f"Simulación {PASOS} pasos, semilla {SEMILLA}: frecuencias {np.round(frecuencias, 4)} · dif. máx. {max_dif_pi:.4f}")
print(f"Chi-cuadrado: {chi2:.3f} con {gl} gl, valor p = {valor_p:.3f} ({'rechaza' if valor_p < 0.05 else 'no rechaza'} P con alfa 0,05)")
print("\nComparación con la ficha D.2:")
for nombre, python, ficha, _ in comparacion:
    print(f"  {nombre:<26} Python {python:.4f}   ficha {ficha}   coincide")
