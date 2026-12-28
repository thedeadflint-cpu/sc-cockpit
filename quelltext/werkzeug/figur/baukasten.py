"""Baukasten für den Kampfanzug: Abstandsfelder auf einem Gitter, Platten als Schalen über dem Körper, Ansicht von vorn.

Ein Feld ist innen negativ und außen positiv, in Dezimetern. Die Szene sammelt alle Bauteile in einem Feld und merkt sich je
Zelle, welches Bauteil dort vorn liegt. Für die feine Zeichnung hält sie zusätzlich je Bauteil eine glatte Karte der Tiefe und
die Grenze als Vieleck fest."""

import numpy as np
from scipy import ndimage as ndi


class Szene:
    """Alle Bauteile über dem Körper: F ist das gemeinsame Feld, ID die Kennung des Bauteils je Zelle, B das Feld des Körpers."""

    def __init__(s, sd_body, grid):
        s.X0, s.Y0, s.Z0, s.h = [float(v) for v in grid]
        s.B = sd_body
        s.nx, s.ny, s.nz = sd_body.shape
        s.x = s.X0 + (np.arange(s.nx) + 0.5) * s.h
        s.y = s.Y0 + (np.arange(s.ny) + 0.5) * s.h
        s.z = s.Z0 + (np.arange(s.nz) + 0.5) * s.h
        s.F = np.full(sd_body.shape, 9.0, dtype=np.float32)
        s.ID = np.zeros(sd_body.shape, dtype=np.int16)
        s.namen = {0: "leer"}
        s.teil = {}
        s.art = {}
        s._glatt = {}

    def glatt(s, sigma_dm):
        """Feld des Körpers, geglättet (für harte Schalen ohne Einzelheiten der Anatomie)."""
        k = round(sigma_dm, 3)
        if k not in s._glatt:
            s._glatt[k] = ndi.gaussian_filter(s.B, sigma_dm / s.h) if sigma_dm > 0 else s.B
        return s._glatt[k]

    def box(s, x0, x1, y0, y1, z0=None, z1=None, rand=0.0):
        """Ausschnitt des Gitters, der den Quader samt Rand deckt (Maße in Dezimetern)."""
        z0 = s.z[0] if z0 is None else z0
        z1 = s.z[-1] if z1 is None else z1
        i0 = max(int(np.floor((x0 - rand - s.X0) / s.h)), 0)
        i1 = min(int(np.ceil((x1 + rand - s.X0) / s.h)), s.nx)
        j0 = max(int(np.floor((y0 - rand - s.Y0) / s.h)), 0)
        j1 = min(int(np.ceil((y1 + rand - s.Y0) / s.h)), s.ny)
        k0 = max(int(np.floor((z0 - rand - s.Z0) / s.h)), 0)
        k1 = min(int(np.ceil((z1 + rand - s.Z0) / s.h)), s.nz)
        return (slice(i0, i1), slice(j0, j1), slice(k0, k1))

    def koord(s, sl):
        """x, y und z der Zellmitten im Ausschnitt, so geformt, dass sie sich zu einem Feld verrechnen lassen."""
        return s.x[sl[0]][:, None, None], s.y[sl[1]][None, :, None], s.z[sl[2]][None, None, :]

    def neu_id(s, name, teil, art):
        """Neue Kennung für ein Bauteil: sein Name, sein Körperteil (1 bis 6) und seine Art (bestimmt die Helligkeit)."""
        i = len(s.namen)
        s.namen[i] = name
        s.teil[i] = teil
        s.art[i] = art
        return i

    def setze(s, sl, d, i, k=0.0):
        """Vereinigung: d (Teilfeld) in die Szene. k>0: weiche Vereinigung."""
        f = s.F[sl]
        if k > 0:
            hh = np.clip(0.5 + 0.5 * (f - d) / k, 0, 1)
            neu = f * (1 - hh) + d * hh - k * hh * (1 - hh)
            m = d < f
            s.ID[sl][m] = i
            s.F[sl] = neu
        else:
            m = d < f
            f[m] = d[m]
            s.ID[sl][m] = i

    def schneide(s, sl, d):
        """Abziehen: Szene minus Körper d (d < 0 innen)."""
        f = s.F[sl]
        np.maximum(f, -d, out=f)


def sd_poly(px, py, pts):
    """Abstand zu einem Vieleck in der Ebene, innen negativ. px und py spannen das Raster auf (x[:, None], y[None, :])."""
    pts = np.asarray(pts, dtype=np.float64)
    n = len(pts)
    X = px + 0 * py
    Y = py + 0 * px
    d = np.full(X.shape, 1e18)
    s = np.ones(X.shape)
    for a in range(n):
        vi = pts[a]
        vj = pts[a - 1]
        ex, ey = vj[0] - vi[0], vj[1] - vi[1]
        wx = X - vi[0]
        wy = Y - vi[1]
        t = np.clip((wx * ex + wy * ey) / (ex * ex + ey * ey + 1e-30), 0, 1)
        bx = wx - ex * t
        by = wy - ey * t
        d = np.minimum(d, bx * bx + by * by)
        c1 = Y >= vi[1]
        c2 = Y < vj[1]
        c3 = ex * wy > ey * wx
        flip = (c1 & c2 & c3) | ((~c1) & (~c2) & (~c3))
        s = np.where(flip, -s, s)
    return (s * np.sqrt(d)).astype(np.float32)


def smax(a, b, k):
    """Schnitt zweier Felder, mit k gerundet."""
    if k <= 0:
        return np.maximum(a, b)
    hh = np.clip(0.5 - 0.5 * (b - a) / k, 0, 1)
    return b * (1 - hh) + a * hh + k * hh * (1 - hh)


def smin(a, b, k):
    """Vereinigung zweier Felder, mit k gerundet."""
    if k <= 0:
        return np.minimum(a, b)
    hh = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - hh) + a * hh - k * hh * (1 - hh)


def ellipsoid(X, Y, Z, c, r):
    """Feld eines Ellipsoids um c mit den Halbachsen r (genähert)."""
    q = np.sqrt(((X - c[0]) / r[0]) ** 2 + ((Y - c[1]) / r[1]) ** 2 + ((Z - c[2]) / r[2]) ** 2)
    return ((q - 1.0) * min(r)).astype(np.float32)


def rbox(X, Y, Z, c, b, r=0.0):
    """Feld eines Quaders um c mit den halben Kantenlängen b und gerundeten Kanten (Radius r)."""
    qx = np.abs(X - c[0]) - b[0] + r
    qy = np.abs(Y - c[1]) - b[1] + r
    qz = np.abs(Z - c[2]) - b[2] + r
    out = np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qy, 0) ** 2 + np.maximum(qz, 0) ** 2) + np.minimum(np.maximum(qx, np.maximum(qy, qz)), 0) - r
    return out.astype(np.float32)


def ansicht(s, F=None):
    """Ansicht von vorn im Raster des Gitters: Maske, Tiefe der vordersten Fläche, Kennung des Bauteils und Flächennormale je Punkt."""
    F = s.F if F is None else F
    ins = F < 0
    any_ = ins.any(axis=2)
    kr = np.argmax(ins[:, :, ::-1], axis=2)
    k = s.nz - 1 - kr
    k = np.clip(k, 0, s.nz - 2)
    ii, jj = np.meshgrid(np.arange(s.nx), np.arange(s.ny), indexing="ij")
    f0 = F[ii, jj, k]
    f1 = F[ii, jj, k + 1]
    t = np.where(any_, f0 / (f0 - f1 - 1e-9), 0)
    t = np.clip(t, 0, 1)
    zh = s.z[k] + t * s.h
    ids = s.ID[ii, jj, k]

    # Normale aus dem Feld
    def g(ax):
        a = np.roll(F, -1, axis=ax)
        b = np.roll(F, 1, axis=ax)  # grob, Rand egal
        return (a[ii, jj, k] - b[ii, jj, k]) * (1 - t) + (a[ii, jj, k + 1] - b[ii, jj, k + 1]) * t

    n = np.stack([g(0), g(1), g(2)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9
    # als Bild: Zeilen = y absteigend
    tf = lambda a: np.swapaxes(a, 0, 1)[::-1]
    return dict(maske=tf(any_), tiefe=tf(np.where(any_, zh, -9)), id=tf(np.where(any_, ids, 0)), n=tf(n))


# ---- Schichten für die feine Vorderansicht: je Bauteil Tiefe und Rand als glatte Karten (im Raster des Gitters), Grenzen als Vielecke (exakt)
def karten(dd, zvec, h):
    """Aus einem Teilfeld dd(x, y, z): Tiefe der vordersten Fläche und kleinster Feldwert je (x, y)."""
    ins = dd < 0
    any_ = ins.any(axis=2)
    nz = dd.shape[2]
    k = np.clip(nz - 1 - np.argmax(ins[:, :, ::-1], axis=2), 0, nz - 2)
    ii, jj = np.meshgrid(np.arange(dd.shape[0]), np.arange(dd.shape[1]), indexing="ij")
    f0 = dd[ii, jj, k]
    f1 = dd[ii, jj, k + 1]
    t = np.clip(np.where(any_, f0 / (f0 - f1 - 1e-9), 0), 0, 1)
    z = np.where(any_, zvec[k] + t * h, np.nan)
    return z.astype(np.float32), dd.min(axis=2).astype(np.float32)


def hoch(a, U, fill_nan=True):
    """Glatt vergrößern (kubisch). NaN vorher mit dem nächsten gültigen Wert füllen."""
    if fill_nan and np.isnan(a).any():
        bad = np.isnan(a)
        if bad.all():
            return np.full((a.shape[0] * U, a.shape[1] * U), -99.0, dtype=np.float32)
        idx = ndi.distance_transform_edt(bad, return_distances=False, return_indices=True)
        a = a[idx[0], idx[1]]
    return ndi.zoom(a, U, order=3, mode="nearest", grid_mode=True).astype(np.float32)
