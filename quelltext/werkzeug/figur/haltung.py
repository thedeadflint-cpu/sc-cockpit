"""Grundkörper in Haltung bringen: Arme gesenkt, Beine leicht geschlossen, dazu die Statur.

Der Grundkörper steht in der T-Haltung. Sein Skelett dreht hier Schlüsselbein, Ober- und Unterarm, Hand, Oberschenkel und Fuß,
die Gewichte ziehen die Punkte des Gitters mit. Danach werden Schultern und Taille etwas breiter und das Becken etwas schmaler
gestellt (eine neutrale, athletische Form). Maße in Dezimetern: x nach rechts im Bild (linke Körperseite), y nach oben, z zum
Betrachter."""

import json
import re

import numpy as np

from gitter import lade_obj


def rotz(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.0]])


def about(p, R):
    """Drehung R um den Punkt p als 4 × 4-Matrix."""
    M = np.eye(4)
    M[:3, :3] = R
    M[:3, 3] = p - R @ p
    return M


def arc(u, v):
    """Kürzeste Drehung, die Richtung u auf v legt."""
    u = u / np.linalg.norm(u)
    v = v / np.linalg.norm(v)
    ax = np.cross(u, v)
    s_ = np.linalg.norm(ax)
    c = float(u @ v)
    if s_ < 1e-9:
        return np.eye(3)
    ax /= s_
    K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]])
    return np.eye(3) + s_ * K + (1 - c) * K @ K


def ziel(aus, vor):
    """Richtung nach unten, aus Grad nach außen (+x), vor Grad nach vorn (+z)."""
    d = np.deg2rad
    v = np.array([np.tan(d(aus)), -1.0, np.tan(d(vor))])
    return v / np.linalg.norm(v)


def haltung(quelle, OA=(13.0, -1.0), UA=(9.0, 13.0), LEG=2.6, CLAV=3.0, HAND=(4.0, 6.0)):
    """Liest Gitter, Skelett und Gewichte aus dem Ordner quelle. Gibt die Punkte in Haltung, die Gelenkpunkte (Name des Knochens
    mit /head oder /tail) und die Flächen je Gruppe zurück. OA und UA: Ober- und Unterarm (Grad nach außen, Grad nach vorn),
    LEG: Beine nach innen, CLAV: Schlüsselbein nach unten, HAND: Richtung des Mittelfingers."""
    sk = json.load(open(quelle / "default.mhskel"))
    wt = json.load(open(quelle / "default_weights.mhw"))["weights"]
    V, G = lade_obj(quelle / "base.obj")
    J = {k: V[v].mean(0) for k, v in sk["joints"].items()}
    B = sk["bones"]
    head = {b: J[d["head"]] for b, d in B.items()}
    tail = {b: J[d["tail"]] for b, d in B.items()}
    d = np.deg2rad
    loc = {}
    for s, sg in (("L", 1.0), ("R", -1.0)):
        mir = np.array([sg, 1.0, 1.0])
        Rc = rotz(-sg * d(CLAV))
        loc["clavicle." + s] = Rc
        sh = head["upperarm01." + s]
        el = head["lowerarm01." + s]
        wr = head["wrist." + s]
        # Oberarm
        Ru = arc(el - sh, Rc.T @ (ziel(*OA) * mir))
        loc["upperarm01." + s] = Ru
        # Unterarm
        Rf = arc(wr - el, (Rc @ Ru).T @ (ziel(*UA) * mir))
        loc["lowerarm01." + s] = Rf
        # Hand: Richtung des Mittelfingers
        mf = head.get("finger3-1." + s)
        if mf is not None:
            Rh = arc(mf - wr, (Rc @ Ru @ Rf).T @ (ziel(*HAND) * mir))
            loc["wrist." + s] = Rh
        loc["upperleg01." + s] = rotz(-sg * d(LEG))
        loc["foot." + s] = rotz(sg * d(LEG))
    M = {}

    def glob(b):
        if b in M:
            return M[b]
        p = B[b]["parent"]
        Mp = glob(p) if p else np.eye(4)
        m = Mp @ about(head[b], loc[b]) if b in loc else Mp
        M[b] = m
        return m

    for b in B:
        glob(b)
    acc = np.zeros((len(V), 3))
    tot = np.zeros(len(V))
    Vh = np.c_[V, np.ones(len(V))]
    for b, l in wt.items():
        a = np.array(l)
        i = a[:, 0].astype(int)
        w = a[:, 1]
        acc[i] += w[:, None] * (Vh[i] @ M[b].T)[:, :3]
        tot[i] += w
    out = V.copy()
    m = tot > 1e-6
    out[m] = acc[m] / tot[m][:, None]
    # Statur: Schultern und Taille etwas breiter, Becken etwas schmaler. Die Arme wandern mit der Schulter.
    wa = np.zeros(len(V))
    for b, l in wt.items():
        f = 1.0 if re.match(r"(upperarm|lowerarm|wrist|finger|metacarpal|shoulder01)", b) else 0.5 if b.startswith("clavicle") else 0.0
        if f:
            a = np.array(l)
            wa[a[:, 0].astype(int)] += f * a[:, 1]
    wa = np.clip(wa / np.maximum(tot, 1e-6), 0, 1)
    ys = [-9, -3.7, -2.0, -0.5, 1.0, 2.0, 3.0, 4.4, 5.4, 6.0, 9]
    ss = [1, 1, 0.985, 0.965, 0.955, 1.04, 1.10, 1.07, 1.06, 1.0, 1.0]
    sy = np.interp(out[:, 1], ys, ss)
    dsh = (np.interp(head["upperarm01.L"][1], ys, ss) - 1) * head["upperarm01.L"][0]
    out[:, 0] = (1 - wa) * out[:, 0] * sy + wa * (out[:, 0] + np.sign(out[:, 0]) * dsh)
    LM = {}
    for b in B:
        p = B[b]["parent"]
        Mp = M[p] if p else np.eye(4)
        LM[b + "/head"] = (Mp @ np.r_[head[b], 1])[:3]
        LM[b + "/tail"] = (M[b] @ np.r_[tail[b], 1])[:3]
        arm = bool(re.match(r"(upperarm|lowerarm|wrist|finger|metacarpal)", b))
        for k in (b + "/head", b + "/tail"):
            p = LM[k]
            if arm:
                p[0] += np.sign(p[0]) * dsh
            else:
                p[0] *= np.interp(p[1], ys, ss)
    return out, LM, G
