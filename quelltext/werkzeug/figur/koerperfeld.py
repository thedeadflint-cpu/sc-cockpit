"""Körper als Abstandsfeld auf einem Gitter: innen negativ, außen positiv, in Dezimetern.

Das Gitter des Körpers wird entlang z durchzählt (gerade Zahl von Flächen davor: außen, ungerade: innen), kleine Fehler werden
geschlossen, dann kommt der Abstand zur Oberfläche dazu. Auf diesem Feld sitzt später der Kampfanzug (ruestung.py)."""

import numpy as np
from scipy import ndimage as ndi

from gitter import dreiecke

# Raum um die Figur in Dezimetern: x von, bis, y von, bis, z von, bis
RAUM = (-3.7, 3.7, -8.7, 9.3, -2.4, 2.8)


def voxelize(V, T, x0, y0, z0, h, nx, ny, nz):
    """Gitterzelle (i, j, k) hat den Mittelpunkt (x0 + (i + .5) h, y0 + (j + .5) h, z0 + (k + .5) h). Gibt je Zelle an, ob sie innen liegt."""
    P = np.stack([(V[:, 0] - x0) / h - 0.5 + 1e-4, (V[:, 1] - y0) / h - 0.5 + 2e-4, (V[:, 2] - z0) / h - 0.5], 1)  # in Koordinaten der Zellmitten
    A = P[T[:, 0]]
    B = P[T[:, 1]]
    C = P[T[:, 2]]
    mn = np.ceil(np.minimum(np.minimum(A, B), C)[:, :2]).astype(int)
    mx = np.floor(np.maximum(np.maximum(A, B), C)[:, :2]).astype(int)
    cnt = np.zeros((nx, ny, nz + 1), dtype=np.int16)
    II = []
    JJ = []
    KK = []
    for i in range(len(T)):
        xa = max(mn[i, 0], 0)
        xb = min(mx[i, 0], nx - 1)
        ya = max(mn[i, 1], 0)
        yb = min(mx[i, 1], ny - 1)
        if xa > xb or ya > yb:
            continue
        ax, ay, az = A[i]
        bx, by, bz = B[i]
        cx, cy, cz = C[i]
        den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(den) < 1e-14:
            continue
        X, Y = np.meshgrid(np.arange(xa, xb + 1), np.arange(ya, yb + 1), indexing="ij")
        w0 = ((by - cy) * (X - cx) + (cx - bx) * (Y - cy)) / den
        w1 = ((cy - ay) * (X - cx) + (ax - cx) * (Y - cy)) / den
        w2 = 1 - w0 - w1
        m = (w0 >= 0) & (w1 >= 0) & (w2 >= 0)
        if not m.any():
            continue
        z = (w0 * az + w1 * bz + w2 * cz)[m]
        k = np.clip(np.ceil(z).astype(int), 0, nz)
        II.append(X[m])
        JJ.append(Y[m])
        KK.append(k)
    II = np.concatenate(II)
    JJ = np.concatenate(JJ)
    KK = np.concatenate(KK)
    np.add.at(cnt, (II, JJ, KK), 1)
    inside = (np.cumsum(cnt, axis=2)[:, :, :nz] % 2) == 1
    return inside


def sdf_from_mask(inside, h, sigma=1.0):
    """Abstand zur Oberfläche mit Vorzeichen, leicht geglättet (sigma in Zellen)."""
    do = ndi.distance_transform_edt(~inside).astype(np.float32)
    di = ndi.distance_transform_edt(inside).astype(np.float32)
    sd = do - di
    sd = np.where(sd > 0, sd - 0.5, sd + 0.5) * h
    if sigma > 0:
        sd = ndi.gaussian_filter(sd, sigma)
    return sd.astype(np.float32)


def koerperfeld(P, LM, G, h=0.02):
    """Aus den Punkten in Haltung (haltung.py) das Feld des Körpers mit der Maschenweite h. Gibt Feld, Raster und Gelenkpunkte so
    zurück, wie ruestung.baue sie erwartet."""
    T = dreiecke(G["body"])
    X0, X1, Y0, Y1, Z0, Z1 = RAUM
    nx = int(round((X1 - X0) / h))
    ny = int(round((Y1 - Y0) / h))
    nz = int(round((Z1 - Z0) / h))
    ins = voxelize(P, T, X0, Y0, Z0, h, nx, ny, nz)
    ins = ndi.binary_closing(ins, iterations=1) | ins  # kleine Fehler schließen
    sd = sdf_from_mask(ins, h, sigma=1.0)
    return dict(sd=sd, grid=np.array([X0, Y0, Z0, h]), lm_names=np.array(list(LM.keys())), lm=np.array(list(LM.values())))
