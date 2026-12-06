# analisis/modelo_normativo.py — Workflow Net normativa de RoboCell Tycoon (guía 5.9 a, punto 3; ficha D.2; docs/log.md sección 4).
#
# Secuencia ideal: Recibir_chasis → Transportar_AGV → Cargar_CNC → Fresar → Descargar_CNC → Inspeccionar → Despachar.
# Un lugar inicial (inicio), uno final (fin) y una transición por actividad con el nombre EXACTO del log. Se genera con PM4Py en
# vez de dibujarla a mano en PIPE2 o WoPeD (decisión F2-A24): el archivo es reproducible y se puede abrir en WoPeD o PIPE2.
# Uso: python analisis/modelo_normativo.py  →  analisis/modelo_normativo.pnml
from pathlib import Path

from pm4py.objects.petri_net.obj import PetriNet, Marking
from pm4py.objects.petri_net.utils import petri_utils
import pm4py

ACTIVIDADES = ["Recibir_chasis", "Transportar_AGV", "Cargar_CNC", "Fresar", "Descargar_CNC", "Inspeccionar", "Despachar"]
SALIDA = Path(__file__).with_name("modelo_normativo.pnml")


def construir():
    red = PetriNet("RoboCell normativo (ficha D.2)")
    lugares = [PetriNet.Place("inicio")]
    for i in range(1, len(ACTIVIDADES)):
        lugares.append(PetriNet.Place(f"p{i}_tras_{ACTIVIDADES[i - 1]}"))
    lugares.append(PetriNet.Place("fin"))
    for p in lugares:
        red.places.add(p)
    for i, act in enumerate(ACTIVIDADES):
        t = PetriNet.Transition(f"t_{act}", act)
        red.transitions.add(t)
        petri_utils.add_arc_from_to(lugares[i], t, red)
        petri_utils.add_arc_from_to(t, lugares[i + 1], red)
    im, fm = Marking(), Marking()
    im[lugares[0]] = 1
    fm[lugares[-1]] = 1
    return red, im, fm


if __name__ == "__main__":
    red, im, fm = construir()
    pm4py.write_pnml(red, im, fm, str(SALIDA))
    # Comprobación: es una Workflow Net sólida (un camino del inicio al fin).
    from pm4py.algo.analysis.woflan import algorithm as woflan
    solida = woflan.apply(red, im, fm, parameters={"print_diagnostics": False, "return_asap_when_not_sound": True})
    print(f"{SALIDA.name}: {len(red.places)} lugares, {len(red.transitions)} transiciones, {len(red.arcs)} arcos · sólida: {solida}")
