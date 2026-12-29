"""Aus Körper und Kampfanzug die Zeichnung für das Programm: Linien, Flächen der Körperteile und Helligkeit.

Die Szene (ruestung.baue) wird von vorn angesehen. Eine feine Karte hält je Bildpunkt fest, welches Bauteil dort vorn liegt
(0,67 mm je Punkt bei 2 mm Maschenweite). Ihre Grenzen werden zu geglätteten Linien: Gewicht 3 ist der Umriss, 2 eine
Plattenkante, 1 ein aufgemaltes Feld. Die Helligkeit entsteht aus Licht, Kanten und Fugen und wird ein kleines Graubild.
Das Ergebnis ist die Tabelle quelltext/ui/figur.json, deren Form quelltext/ui/figur.js beschreibt."""

import base64
import io
import json

import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from skimage import measure

import ruestung
from baukasten import ansicht

HINWEIS = (
    "Figur unter „Zu Fuß“ (ui/figur.js): Vorderansicht als flache Zeichnung. b Breite und Höhe, boden Höhe der Standfläche, "
    "anker Bezugspunkte der Beschriftungen, l Linien [Gewicht, Körperteil, Punkte], t Flächen der Körperteile, ton Helligkeit als Graubild. "
    "Punkte sind x,y-Paare als Differenzen zum Punkt davor, 200 Einheiten je Dezimeter, Ursprung oben links. Herkunft: lizenzen/FIGUR.txt."
)

# Bezugspunkte der Beschriftungen in Dezimetern (x nach rechts im Bild, y nach oben, Boden bei -8,33). Die Körperteile nutzen
# Klassik und Leitstand, die Plätze der Rüstung nutzt Typ-79-C (dort stehen alle Beschriftungen rechts der Figur).
ANKER = {
    "kopf": (0.80, 7.95),
    "torso": (-0.62, 4.62),
    "armR": (-2.36, 1.95),
    "armL": (2.36, 1.95),
    "beinR": (-1.36, -3.70),
    "beinL": (1.36, -3.70),
    "helm": (0.74, 8.10),
    "ruck": (0.86, 6.25),
    "brust": (0.80, 5.05),
    "arme": (2.08, 3.75),
    "unter": (0.73, 0.04),
    "beine": (1.02, -5.15),
}
BODEN = -8.33  # y der Sohlen in Dezimetern


def rdp(P, eps):
    """Linie vereinfachen nach Douglas und Peucker: Punkte näher als eps an der Sehne fallen weg."""
    if len(P) < 3:
        return P
    keep = np.zeros(len(P), bool)
    keep[0] = keep[-1] = True
    st = [(0, len(P) - 1)]
    while st:
        a, b = st.pop()
        if b <= a + 1:
            continue
        ab = P[b] - P[a]
        L = np.hypot(*ab)
        q = P[a + 1 : b] - P[a]
        dist = np.abs(q[:, 0] * ab[1] - q[:, 1] * ab[0]) / L if L > 1e-12 else np.hypot(q[:, 0], q[:, 1])
        i = int(np.argmax(dist))
        if dist[i] > eps:
            k = a + 1 + i
            keep[k] = True
            st.append((a, k))
            st.append((k, b))
    return P[keep]


def glaetten(P, n=2, zu=False):
    """Leichtes Glätten einer Punktfolge (gleitendes Mittel), die Enden bleiben."""
    P = P.copy()
    for _ in range(n):
        if zu:
            P = (np.roll(P, 1, 0) + 2 * P + np.roll(P, -1, 0)) / 4
        else:
            Q = P.copy()
            Q[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
            P = Q
    return P


def konturen(mask, sig=1.0, rand=6):
    """Glatte Konturen einer Maske (feines Bild): Punkte (Spalte, Zeile) und die Richtung nach außen je Punkt."""
    rr = np.nonzero(mask.any(1))[0]
    cc = np.nonzero(mask.any(0))[0]
    if len(rr) == 0:
        return []
    r0 = max(rr[0] - rand, 0)
    r1 = min(rr[-1] + rand + 1, mask.shape[0])
    c0 = max(cc[0] - rand, 0)
    c1 = min(cc[-1] + rand + 1, mask.shape[1])
    big = ndi.gaussian_filter(mask[r0:r1, c0:c1].astype(np.float32), sig)
    gy, gx = np.gradient(big)
    out = []
    for c in measure.find_contours(big, 0.5):
        if len(c) < 10:
            continue
        r = c[:, 0]
        q = c[:, 1]
        nx = -ndi.map_coordinates(gx, [r, q], order=1)
        ny = -ndi.map_coordinates(gy, [r, q], order=1)
        nn = np.hypot(nx, ny) + 1e-9
        out.append((np.stack([q + c0, r + r0], 1), np.stack([nx / nn, ny / nn], 1), bool(np.hypot(*(c[0] - c[-1])) < 1.5)))
    return out


def saeubern(I, minpx=45):
    """Winzige Inseln einer Kennung (Tiefenstreit zweier Schichten am Rand) der Umgebung zuschlagen."""
    I = I.copy()
    klein = np.zeros(I.shape, bool)
    for L in np.unique(I):
        if L == 0:
            continue
        lab, n = ndi.label(I == L)
        if n <= 1:
            continue
        gr = np.bincount(lab.ravel())
        weg = np.nonzero(gr < minpx)[0]
        weg = weg[weg > 0]
        if len(weg):
            klein |= np.isin(lab, weg)
    if klein.any():
        idx = ndi.distance_transform_edt(klein, return_distances=False, return_indices=True)
        I[klein] = I[idx[0][klein], idx[1][klein]]
    return I, int(klein.sum())


def vektor(I, teil_von, feld_von, px2x, py2y, eps=0.40):
    """Aus einer feinen Karte der Kennungen: Linien (mit Gewicht und Körperteil) und die Flächen der sechs Körperteile als Vielecke."""
    H, W = I.shape
    linien = []
    labs = [int(l) for l in np.unique(I) if l > 0]
    for L in labs:
        for P, N, zu in konturen(I == L):

            def probe(dd):
                c = np.clip(np.round(P[:, 0] + N[:, 0] * dd).astype(int), 0, W - 1)
                r = np.clip(np.round(P[:, 1] + N[:, 1] * dd).astype(int), 0, H - 1)
                return I[r, c]

            a1 = probe(1.6)
            a2 = probe(2.8)
            nb = np.where(a1 == L, a2, a1)
            n = len(P)
            if n > 12:
                nb2 = nb.copy()
                for i in range(n):
                    w = nb[max(0, i - 3) : i + 4]
                    vals, cnt = np.unique(w, return_counts=True)
                    nb2[i] = vals[np.argmax(cnt)]
                nb = nb2
            keep = nb < L
            if zu:
                ch = np.nonzero((nb != np.roll(nb, 1)))[0]
                if len(ch):
                    s0 = ch[0]
                    P = np.roll(P, -s0, 0)
                    nb = np.roll(nb, -s0)
                    keep = np.roll(keep, -s0)
            i = 0
            while i < n:
                j = i
                while j + 1 < n and nb[j + 1] == nb[i]:
                    j += 1
                if keep[i] and j - i >= 3:
                    ganz = zu and i == 0 and j == n - 1
                    seg = P[i : j + 2] if j + 1 < n else (np.vstack([P[i : j + 1], P[:1]]) if zu else P[i : j + 1])
                    linien.append(dict(a=L, b=int(nb[i]), p=seg, zu=ganz))
                i = j + 1
    out = []
    for l in linien:
        P = glaetten(l["p"], 1, l["zu"])
        P = rdp(P, eps)
        if len(P) < 2:
            continue
        a, b = l["a"], l["b"]
        if b == 0:
            w = 3
        elif (a in feld_von and (feld_von[a] == b or feld_von.get(b) == feld_von[a])) or (b in feld_von and feld_von[b] == a):
            w = 1
        else:
            w = 2
        out.append(dict(w=w, t=teil_von.get(a, 0), u=teil_von.get(b, 0) if b else 0, p=np.stack([px2x(P[:, 0]), py2y(P[:, 1])], 1)))
    teilmap = np.zeros_like(I)
    for L in labs:
        teilmap[I == L] = teil_von[L]
    teile = {}
    for t_ in range(1, 7):
        ringe = []
        for P, N, zu in konturen(teilmap == t_):
            P = rdp(glaetten(P, 1, True), eps)
            if len(P) >= 3:
                ringe.append(np.stack([px2x(P[:, 0]), py2y(P[:, 1])], 1))
        teile[t_] = ringe
    return out, teile, teilmap


def tonwert(S, v):
    """Helligkeit je Bildpunkt: durchscheinend in der Fläche, hell an Kanten und Lichtern."""
    n = v["n"]
    M = v["maske"]
    L = np.array([0.20, 0.62, 0.76])
    L /= np.linalg.norm(L)
    diff = np.clip((n * L).sum(-1), 0, 1)
    rim = (1 - np.clip(n[..., 2], 0, 1)) ** 1.6
    art = np.vectorize(lambda i: S.art.get(i, ""))(v["id"])
    grund = np.where(art == "stoff", 0.07, 0.15)
    grund = np.where(art == "handschuh", 0.13, grund)
    grund = np.where((art == "tasche") | (art == "rucksack") | (art == "sohle"), 0.11, grund)
    t = grund + 0.42 * diff**1.7 + 0.55 * rim
    # Fugen dunkler, Kanten heller: Tiefe gegen geglättete Tiefe
    z = np.nan_to_num(np.where(M, v["tiefe"], np.nan), nan=0.0)
    Mf = M.astype(float)

    def glz(sg):
        return ndi.gaussian_filter(z, sg) / np.maximum(ndi.gaussian_filter(Mf, sg), 1e-3)

    dz = z - glz(2.5)
    t = t * (1 - 0.5 * np.clip(-dz / 0.05, 0, 1)) + 0.20 * np.clip(dz / 0.05, 0, 1)
    # Innenlicht am Umriss
    di = ndi.distance_transform_edt(M)
    t = t + 0.30 * np.exp(-di / 4.0)
    t = np.where(art == "visier", 0.92, t)
    t = np.where(art == "kern", 1.0, t)
    t = np.where(art == "geraet", 0.80, t)
    return np.clip(t, 0, 1) ** 1.5 * M  # steile Kurve: Flächen durchscheinend, Kanten und Lichter hell


def delta(q):
    """x, y, x, y … als Differenzen zum Punkt davor (kleine Zahlen, kurze Datei)."""
    aus = []
    px = py = 0
    for i in range(0, len(q), 2):
        aus += [q[i] - px, q[i + 1] - py]
        px, py = q[i], q[i + 1]
    return aus


def tabelle(M, ton, X0, Y0, h, linien, teile, boden_y, anker, qual=80, hinweis=""):
    """Die Tabelle für das Programm als Text: Linien und Flächen als Differenzen, die Helligkeit als kleines Graubild (WebP).
    M ist die Maske der Figur (Zeilen von oben), ton die Helligkeit gleicher Größe, (X0, Y0, h) das Raster in Dezimetern."""
    H, W = M.shape
    rows = np.nonzero(M.any(1))[0]
    cols = np.nonzero(M.any(0))[0]
    rand = 6
    r0 = max(rows[0] - rand, 0)
    r1 = min(rows[-1] + rand + 1, H)
    c0 = max(cols[0] - rand, 0)
    c1 = min(cols[-1] + rand + 1, W)
    x0 = X0 + c0 * h
    x1 = X0 + c1 * h
    y1 = Y0 + (H - r0) * h
    y0 = Y0 + (H - r1) * h
    idx = ndi.distance_transform_edt(~M, return_distances=False, return_indices=True)
    tb = ton[idx[0], idx[1]][r0:r1, c0:c1]
    im = Image.fromarray((np.clip(tb, 0, 1) * 255).astype(np.uint8))
    buf = io.BytesIO()
    im.save(buf, "WEBP", quality=qual, method=6)
    webp = buf.getvalue()
    Q = 200.0

    def q(P):
        return [int(round(vv)) for xy in P for vv in ((xy[0] - x0) * Q, (y1 - xy[1]) * Q)]

    # Linien nach Gewicht und Teil geordnet, damit der Zeichner sie in wenigen Zügen malt
    L = sorted(linien, key=lambda l: (l["w"], l["t"]))
    data = dict(
        _hinweis=hinweis,
        b=[round((x1 - x0) * Q), round((y1 - y0) * Q)],
        boden=round((y1 - boden_y) * Q),
        anker={k: [int(round((ax - x0) * Q)), int(round((y1 - ay) * Q))] for k, (ax, ay) in anker.items()},
        l=[[l["w"], l["t"], delta(q(l["p"]))] for l in L],
        t={str(k): [delta(q(r)) for r in rr] for k, rr in teile.items()},
        ton="data:image/webp;base64," + base64.b64encode(webp).decode(),
    )
    js = json.dumps(data, separators=(",", ":"), ensure_ascii=False) + "\n"
    zahlen = dict(
        bytes=len(js.encode("utf-8")),
        graubild=len(webp),
        bild=im.size,
        linien=len(linien),
        punkte=sum(len(l["p"]) for l in linien),
        flaechenpunkte=sum(len(r) for rr in teile.values() for r in rr),
    )
    return js, zahlen


def zeichne(d, U=3, melde=print):
    """Vom Feld des Körpers (koerperfeld.py) bis zur fertigen Tabelle. U ist die Verfeinerung der Karte gegenüber dem Gitter."""
    S = ruestung.baue(d)
    melde("Kampfanzug gebaut:", len(S.namen) - 1, "Bauteile")
    v = ansicht(S)
    I = ruestung.fein(S, U)[0]
    I, nk = saeubern(I)
    melde("Feine Karte", I.shape[1], "×", I.shape[0], "Punkte,", nk, "Punkte in winzigen Inseln bereinigt")
    H, W = I.shape
    hf = S.h / U
    linien, teile, _ = vektor(I, S.teil, S.feld_von, lambda c: S.X0 + (c + 0.5) * hf, lambda r: S.Y0 + (H - r - 0.5) * hf)
    ton = tonwert(S, v)
    return tabelle(v["maske"], ton, S.X0, S.Y0, S.h, linien, teile, BODEN, ANKER, hinweis=HINWEIS)
