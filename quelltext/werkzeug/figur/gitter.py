"""Gitter des Grundkörpers lesen (Wavefront OBJ): Punkte und Flächen je Gruppe."""

import collections

import numpy as np


def lade_obj(pfad):
    """Gibt die Punkte (n × 3) und die Flächen je Gruppe zurück. Eine Fläche ist eine Liste von Punktnummern ab 0."""
    V = []
    gruppen = collections.OrderedDict()
    cur = None
    with open(pfad) as f:
        for line in f:
            if line.startswith("v "):
                V.append([float(x) for x in line.split()[1:4]])
            elif line.startswith("g "):
                cur = line.split()[1]
                gruppen.setdefault(cur, [])
            elif line.startswith("f "):
                gruppen[cur].append([int(t.split("/")[0]) - 1 for t in line.split()[1:]])
    return np.array(V, dtype=np.float64), gruppen


def dreiecke(flaechen):
    """Zerlegt Vielecke in Dreiecke (Fächer vom ersten Punkt aus)."""
    T = []
    for f in flaechen:
        for i in range(1, len(f) - 1):
            T.append((f[0], f[i], f[i + 1]))
    return np.array(T, dtype=np.int64)
