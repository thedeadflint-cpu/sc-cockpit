"""Der Kampfanzug über dem Körper: eigener Entwurf dieses Projekts, kein Vorbild aus dem Spiel, aus einem Film oder von Dritten.

Jede Platte ist eine Schale über dem geglätteten Körper, begrenzt durch ein Vieleck in der Ansicht von vorn. Maße in Dezimetern:
x nach rechts im Bild (das ist die linke Körperseite), y nach oben, die Sohlen stehen bei y = -8,33. Körperteile: 1 Kopf, 2 Torso,
3 linker Arm, 4 rechter Arm, 5 linkes Bein, 6 rechtes Bein. Wer die Rüstung ändern will, ändert hier die Vielecke und Stärken."""

import numpy as np

from baukasten import Szene, ellipsoid, hoch, karten, rbox, sd_poly, smax, smin


def spiegel(p):
    """Vieleck an der Körpermitte spiegeln."""
    return [(-x, y) for x, y in p][::-1]


def beid(p):
    """Halbes Vieleck (x >= 0, von oben Mitte nach unten Mitte) zum ganzen ergänzen."""
    return list(p) + [(-x, y) for x, y in p[::-1] if abs(x) > 1e-9]


def glied(A, B, pts):
    """Punkte (s, u) entlang der Achse von A nach B: s von 0 bis 1 längs, u quer nach außen (dm)."""
    A = np.array(A[:2], float)
    B = np.array(B[:2], float)
    e = B - A
    L = np.linalg.norm(e)
    e /= L
    n = np.array([-e[1], e[0]])
    if n[0] < 0:
        n = -n
    return [tuple(A + s * L * e + u * n) for s, u in pts]


def kreis(c, r, n=6, dreh=30):
    """Regelmäßiges Vieleck mit n Ecken um c."""
    return [(c[0] + r * np.cos(a), c[1] + r * np.sin(a)) for a in np.deg2rad(np.arange(dreh, dreh + 360, 360 / n))]


ARM = [(1.22, 5.95), (3.6, 6.2), (3.6, -1.6), (2.02, -1.6), (1.98, 0.9), (1.6, 2.9), (1.5, 4.72)]


def baue(d):
    """Baut die Szene aus dem Feld des Körpers (koerperfeld.py): Unterzeug, Platten, Helm, Rucksack, Taschen und Felder."""
    S = Szene(d["sd"], d["grid"])
    lm = dict(zip(d["lm_names"], d["lm"]))
    S.feld_von = {}
    S.schichten = []
    S.felder = []
    SH = lm["upperarm01.L/head"]
    EL = lm["lowerarm01.L/head"]
    WR = lm["wrist.L/head"]
    HIP = lm["upperleg01.L/head"]
    KN = lm["lowerleg01.L/head"]
    AN = lm["foot.L/head"]
    X = S.x[:, None]
    Y = S.y[None, :]
    sdArm = {1: sd_poly(X, Y, ARM)}
    sdArm[-1] = sdArm[1][::-1, :]
    armL = sdArm[1] < 0
    armR = sdArm[-1] < 0
    beinL = (X >= 0) & (Y < -0.32 + np.clip(X, 0, 9) / 1.95 * 1.42) & ~armL
    beinR = (X < 0) & (Y < -0.32 + np.clip(-X, 0, 9) / 1.95 * 1.42) & ~armR
    kopf = (Y > 5.98) & (np.abs(X) < 1.2)
    teil2 = np.full((S.nx, S.ny), 2, dtype=np.int8)
    teil2[kopf] = 1
    teil2[armL] = 3
    teil2[armR] = 4
    teil2[beinL] = 5
    teil2[beinR] = 6
    S.teil2 = teil2
    alle = (slice(0, S.nx), slice(0, S.ny), slice(0, S.nz))
    # ---------- Unterzeug: der Körper selbst, leicht geglättet und 3 mm aufgedickt
    U = S.glatt(0.05) - 0.03
    S.F[:] = U
    zU, mU = karten(U, S.z, S.h)
    for t, name in ((1, "Kopf"), (2, "Torso"), (3, "ArmL"), (4, "ArmR"), (5, "BeinL"), (6, "BeinR")):
        i = S.neu_id("Unterzeug " + name, t, "stoff")
        S.ID[np.broadcast_to((teil2 == t)[:, :, None], S.ID.shape)] = i
        S.schichten.append(dict(id=i, sl=alle, z=zU, m=mU, poly=None, teilreg=t))

    def platte(name, teil, poly, t, sig=0.10, k=0.035, art="platte", zmin=None, arme=False):
        """Platte als Schale: der Körper, um sig geglättet und um t aufgedickt, innerhalb des Vielecks poly. k rundet die Kante.
        Platten an Torso und Beinen enden an den Armen, Platten der Arme (arme=True) bleiben in der Fläche ihres Arms."""
        P = np.array(poly)
        sl = S.box(P[:, 0].min(), P[:, 0].max(), P[:, 1].min(), P[:, 1].max(), zmin, None, rand=0.12)
        x, y, z = S.koord(sl)
        G = S.glatt(sig)[sl] - t
        R = sd_poly(x[:, :, 0], y[:, :, 0], poly)
        reg = None
        if not arme and teil in (2, 5, 6):
            R = np.maximum(R, np.maximum(-sdArm[1][sl[0], sl[1]], -sdArm[-1][sl[0], sl[1]]))
            reg = "ohneArme"
        if arme and teil in (3, 4):
            R = np.maximum(R, sdArm[1 if teil == 3 else -1][sl[0], sl[1]])
            reg = "armL" if teil == 3 else "armR"
        dd = smax(G, R[:, :, None] + 0 * G, k)
        i = S.neu_id(name, teil, art)
        S.setze(sl, dd, i)
        zz, mm = karten(G, S.z[sl[2]], S.h)
        S.schichten.append(dict(id=i, sl=sl, z=zz, m=mm, poly=list(poly), reg=reg))
        return i

    def koerper(name, teil, fn, bb, art="platte", k=0.0):
        """Frei geformtes Bauteil: fn(x, y, z, Ausschnitt) gibt sein Feld im Quader bb (x von, bis, y von, bis, dazu wahlweise z)."""
        sl = S.box(*bb, rand=0.08)
        x, y, z = S.koord(sl)
        dd = fn(x, y, z, sl).astype(np.float32)
        i = S.neu_id(name, teil, art)
        S.setze(sl, dd, i, k)
        zz, mm = karten(dd, S.z[sl[2]], S.h)
        S.schichten.append(dict(id=i, sl=sl, z=zz, m=mm, poly=None))
        return i

    def male(name, teil, poly, basis, art="platte", zmin=None):
        """Feld auf einer vorhandenen Fläche: nur die Kennung ändert sich (feine Linie am Rand)."""
        P = np.array(poly)
        sl = S.box(P[:, 0].min(), P[:, 0].max(), P[:, 1].min(), P[:, 1].max(), zmin, None, rand=0.02)
        x, y, z = S.koord(sl)
        R = sd_poly(x[:, :, 0], y[:, :, 0], poly) < 0
        i = S.neu_id(name, teil, art)
        b = [int(v) for v in np.atleast_1d(basis)]
        m = np.isin(S.ID[sl], b) & R[:, :, None]
        S.ID[sl][m] = i
        S.feld_von[i] = b[0]
        S.felder.append(dict(id=i, poly=list(poly), basis=b))
        return i

    seite = lambda sg, p: p if sg > 0 else spiegel(p)
    SG = ((1, "L", 3, 5), (-1, "R", 4, 6))

    # ======================= RUCKSACK
    koerper(
        "Rucksack",
        2,
        lambda x, y, z, sl: rbox(x, y, z, (0, 5.30, -1.02), (1.04, 1.20, 0.55), 0.22),
        (-1.04, 1.04, 4.0, 6.6, -1.6, -0.4),
        art="rucksack",
    )

    # ======================= TORSO
    brust = beid([(0, 5.50), (0.60, 5.60), (1.16, 5.46), (1.44, 5.05), (1.50, 4.45), (1.38, 3.92), (1.02, 3.58), (0.40, 3.46), (0, 3.50)])
    ib = platte("Brustplatte", 2, brust, 0.20, sig=0.14, k=0.05)
    platte("Halsberge", 2, beid([(0, 5.74), (0.56, 5.84), (1.20, 5.62), (1.10, 5.20), (0.46, 5.02), (0, 5.08)]), 0.26, sig=0.14, k=0.05)
    iu = male("Brust unten", 2, beid([(0, 3.92), (0.55, 3.98), (1.05, 4.16), (1.46, 4.02), (1.02, 3.52), (0.4, 3.40), (0, 3.44)]), ib)
    ist = male("Brustbein", 2, [(-0.17, 5.10), (0.17, 5.10), (0.21, 3.96), (-0.21, 3.96)], ib)
    male("Kern", 2, kreis((0, 4.52), 0.24), [ist, ib, iu], art="kern")
    for sg, nm, _, _ in SG:
        male("Brustfeld " + nm, 2, seite(sg, [(0.42, 4.86), (1.22, 4.98), (1.30, 4.40), (0.50, 4.26)]), ib)
    for n, (ya, yb, wa, wb) in enumerate([(3.36, 2.98, 1.02, 0.98), (2.90, 2.52, 0.95, 0.93), (2.44, 2.06, 0.92, 0.98)]):
        platte(f"Bauchlamelle {n+1}", 2, beid([(0, ya), (wa, ya - 0.04), (wb, yb + 0.03), (0, yb)]), 0.13 - 0.01 * n, sig=0.10, k=0.04)
    for sg, nm, _, _ in SG:
        platte("Flanke " + nm, 2, seite(sg, [(1.10, 3.50), (1.50, 3.80), (1.52, 2.9), (1.40, 2.1), (1.06, 2.1), (1.03, 2.9)]), 0.13, sig=0.10, k=0.04)
    platte("Gürtel", 2, [(-2.2, 1.98), (2.2, 1.98), (2.2, 1.56), (-2.2, 1.56)], 0.17, sig=0.12, k=0.03)
    koerper(
        "Schnalle",
        2,
        lambda x, y, z, sl: smax(rbox(x, y, z, (0, 1.77, 0.0), (0.30, 0.19, 9), 0.06), S.glatt(0.12)[sl] - 0.23, 0.02),
        (-0.30, 0.30, 1.58, 1.96),
    )
    platte("Schritt", 2, beid([(0, 1.48), (0.60, 1.48), (0.52, 0.62), (0.25, -0.05), (0, -0.22)]), 0.15, sig=0.10, k=0.04)
    for sg, nm, _, _ in SG:
        platte("Hüftplatte " + nm, 2, seite(sg, [(0.72, 1.48), (1.86, 1.48), (1.98, 0.72), (1.25, 0.10), (0.66, 0.70)]), 0.11, sig=0.12, k=0.04)
        koerper(
            "Tasche " + nm,
            2,
            lambda x, y, z, sl, sg=sg: rbox(x, y, z, (1.36 * sg, 1.36, 1.22), (0.27, 0.38, 0.24), 0.07),
            (1.36 * sg - 0.3, 1.36 * sg + 0.3, 0.95, 1.76, 0.8, 1.6),
            art="tasche",
        )

    # ======================= HELM
    def helm(x, y, z, sl):
        e = ellipsoid(x, y, z, (0, 7.56, 0.62), (1.00, 1.22, 1.30))
        j = rbox(x, y, z, (0, 6.86, 0.95), (0.54, 0.50, 0.80), 0.30)
        hh = smin(e, j, 0.25)
        hh = smin(hh, rbox(x, y, z, (0, 8.66, 0.55), (0.09, 0.20, 0.85), 0.08), 0.10)
        for sg in (1, -1):
            hh = smin(hh, ellipsoid(x, y, z, (1.00 * sg, 7.36, 0.50), (0.17, 0.34, 0.36)), 0.04)
        return hh

    ih = koerper("Helm", 1, helm, (-1.25, 1.25, 6.25, 9.0))
    koerper("Kragen", 1, lambda x, y, z, sl: ellipsoid(x, y, z, (0, 6.06, 0.45), (0.92, 0.27, 1.02)), (-1.0, 1.0, 5.75, 6.4))
    vis = beid([(0, 8.00), (0.52, 7.98), (0.80, 7.84), (0.86, 7.52), (0.62, 7.26), (0, 7.22)])
    P = np.array(vis)
    sl = S.box(P[:, 0].min(), P[:, 0].max(), P[:, 1].min(), P[:, 1].max(), 0.7, None, rand=0.06)
    x, y, z = S.koord(sl)
    Rv = sd_poly(x[:, :, 0], y[:, :, 0], vis)[:, :, None]
    f = S.F[sl]
    S.F[sl] = np.maximum(f, np.minimum(-Rv, f + 0.05))
    male("Visier", 1, vis, ih, art="visier", zmin=0.7)
    im = male("Maske", 1, beid([(0, 7.14), (0.50, 7.18), (0.68, 6.94), (0.44, 6.46), (0, 6.40)]), ih, zmin=0.7)
    male("Stirn", 1, beid([(0, 8.50), (0.40, 8.44), (0.50, 8.10), (0, 8.10)]), ih, zmin=0.7)
    for sg, nm, _, _ in SG:
        for n in range(3):
            yy = 6.98 - 0.13 * n
            male(
                f"Luftschlitz {nm}{n}",
                1,
                seite(sg, [(0.16, yy), (0.44 - 0.04 * n, yy + 0.02), (0.43 - 0.04 * n, yy - 0.05), (0.16, yy - 0.06)]),
                im,
                zmin=0.7,
            )

    # ======================= ARME
    for sg, nm, ta, tb in SG:
        m = np.array([sg, 1, 1.0])
        sh = SH * m
        el = EL * m
        wr = WR * m

        def pg(A, B, pts, sg=sg):
            return seite(sg, glied((abs(A[0]), A[1]), (abs(B[0]), B[1]), pts))

        isk = platte(
            "Schulterkappe " + nm,
            ta,
            seite(sg, [(1.26, 5.88), (1.80, 5.96), (2.44, 5.72), (2.76, 5.15), (2.72, 4.74), (1.62, 4.64), (1.40, 5.10)]),
            0.22,
            sig=0.16,
            k=0.05,
            arme=True,
        )
        male("Schulterfeld " + nm, ta, seite(sg, [(1.72, 5.70), (2.36, 5.52), (2.56, 5.10), (2.52, 4.92), (1.80, 4.86)]), isk)
        platte("Schulterlamelle " + nm, ta, seite(sg, [(1.66, 4.57), (2.74, 4.67), (2.68, 4.22), (1.76, 4.10)]), 0.15, sig=0.12, arme=True)
        platte(
            "Oberarmplatte " + nm, ta, pg(sh, el, [(0.50, -0.20), (0.50, 0.75), (0.82, 0.66), (0.84, 0.20), (0.78, -0.26)]), 0.11, sig=0.08, arme=True
        )
        platte("Ellbogen " + nm, ta, seite(sg, [(2.00, 3.30), (2.64, 3.36), (2.74, 2.88), (2.58, 2.50), (2.06, 2.58)]), 0.16, sig=0.09, arme=True)
        ias = platte("Armschiene " + nm, ta, pg(el, wr, [(0.24, -0.75), (0.22, 0.75), (0.92, 0.62), (0.92, -0.62)]), 0.12, sig=0.08, arme=True)
        if sg < 0:
            male("Armschienenfeld " + nm, ta, pg(el, wr, [(0.34, -0.16), (0.34, 0.22), (0.84, 0.18), (0.84, -0.12)]), ias)
        platte("Stulpe " + nm, ta, pg(el, wr, [(0.95, -0.62), (0.95, 0.62), (1.07, 0.60), (1.07, -0.60)]), 0.085, sig=0.05, arme=True)
        platte(
            "Handschuh " + nm,
            ta,
            pg(el, wr, [(1.09, -0.9), (1.09, 0.9), (1.95, 0.9), (1.95, -0.9)]),
            0.03,
            sig=0.0,
            k=0.02,
            art="handschuh",
            arme=True,
        )
    platte(
        "Armgerät",
        3,
        glied((EL[0], EL[1]), (WR[0], WR[1]), [(0.52, -0.24), (0.52, 0.30), (0.86, 0.26), (0.86, -0.20)]),
        0.18,
        sig=0.08,
        art="geraet",
        arme=True,
    )

    # ======================= BEINE
    for sg, nm, ta, tb in SG:
        m = np.array([sg, 1, 1.0])
        hip = HIP * m
        kn = KN * m
        an = AN * m

        def pg(A, B, pts, sg=sg):
            return seite(sg, glied((abs(A[0]), A[1]), (abs(B[0]), B[1]), pts))

        io = platte(
            "Oberschenkelplatte " + nm,
            tb,
            pg(hip, kn, [(0.21, -0.66), (0.15, 1.00), (0.50, 0.98), (0.78, 0.70), (0.815, -0.15), (0.72, -0.60)]),
            0.15,
            sig=0.12,
        )
        male("Oberschenkel unten " + nm, tb, pg(hip, kn, [(0.60, -0.9), (0.56, 1.1), (0.9, 1.1), (0.9, -0.9)]), io)
        if sg > 0:
            male("Oberschenkelfeld " + nm, tb, pg(hip, kn, [(0.27, -0.30), (0.24, 0.62), (0.50, 0.62), (0.53, -0.30)]), io)
        ik = platte(
            "Knie " + nm,
            tb,
            seite(sg, [(1.02, -3.14), (1.76, -3.14), (1.97, -3.64), (1.78, -4.28), (1.02, -4.28), (0.83, -3.64)]),
            0.20,
            sig=0.12,
            zmin=0.2,
        )
        male("Kniefeld " + nm, tb, seite(sg, [(1.14, -3.34), (1.64, -3.34), (1.76, -3.66), (1.64, -4.08), (1.14, -4.08), (1.03, -3.66)]), ik)
        platte("Knielamelle " + nm, tb, seite(sg, [(1.00, -4.35), (1.84, -4.35), (1.76, -4.60), (1.10, -4.60)]), 0.16, sig=0.10, zmin=0.2)
        ibs = platte(
            "Beinschiene " + nm,
            tb,
            pg(kn, an, [(0.26, -0.50), (0.25, 0.66), (0.45, 0.70), (0.895, 0.46), (0.905, -0.40), (0.5, -0.54)]),
            0.14,
            sig=0.10,
        )
        male("Schienbeingrat " + nm, tb, pg(kn, an, [(0.27, -0.11), (0.27, 0.13), (0.89, 0.10), (0.89, -0.08)]), ibs)
        platte("Knöchelring " + nm, tb, pg(kn, an, [(0.915, -0.7), (0.915, 0.7), (0.965, 0.7), (0.965, -0.7)]), 0.17, sig=0.10)
        ist_ = platte("Stiefel " + nm, tb, pg(kn, an, [(0.975, -1.0), (0.975, 1.0), (1.4, 1.0), (1.4, -1.0)]), 0.10, sig=0.09, art="stiefel")
        male(
            "Stiefelkappe " + nm,
            tb,
            seite(sg, [(an[0] * sg - 0.6, -7.92), (an[0] * sg + 0.6, -7.92), (an[0] * sg + 0.6, -8.4), (an[0] * sg - 0.6, -8.4)]),
            ist_,
            art="stiefel",
        )
        koerper(
            "Sohle " + nm,
            tb,
            lambda x, y, z, sl: np.maximum(np.maximum(S.glatt(0.09)[sl] - 0.15, y + 8.04 + 0 * x + 0 * z), -(y + 8.33) + 0 * x + 0 * z),
            (an[0] - 0.9, an[0] + 0.9, -8.42, -7.96),
            art="sohle",
        )
    hp = glied((HIP[0], HIP[1]), (KN[0], KN[1]), [(0.40, 1.02)])[0]
    koerper(
        "Holster",
        6,
        lambda x, y, z, sl: rbox(x, y, z, (-hp[0], hp[1], 0.55), (0.20, 0.72, 0.34), 0.08),
        (-hp[0] - 0.3, -hp[0] + 0.3, hp[1] - 0.8, hp[1] + 0.8, 0.1, 1.0),
        art="tasche",
    )
    for n, sv in enumerate((0.30, 0.47)):
        platte(
            f"Holsterriemen {n+1}",
            6,
            spiegel(glied((HIP[0], HIP[1]), (KN[0], KN[1]), [(sv, -0.82), (sv, 1.02), (sv + 0.035, 1.02), (sv + 0.035, -0.82)])),
            0.19,
            sig=0.12,
            art="tasche",
        )
    return S


def fein(S, U=3):
    """Feine Vorderansicht: Kennung je Bildpunkt aus den Schichten (Grenzen exakt als Vielecke). Gibt (ID, Tiefe, x-Vektor, y-Vektor)."""
    nx, ny = S.nx * U, S.ny * U
    hf = S.h / U
    xf = S.X0 + (np.arange(nx) + 0.5) * hf
    yf = S.Y0 + (np.arange(ny) + 0.5) * hf
    Z = np.full((nx, ny), -99.0, dtype=np.float32)
    I = np.zeros((nx, ny), dtype=np.int16)
    # Zuordnung zu den Körperteilen, fein
    Xf = xf[:, None]
    Yf = yf[None, :]
    aL = sd_poly(Xf, Yf, ARM) < 0
    aR = sd_poly(Xf, Yf, spiegel(ARM)) < 0
    bL = (Xf >= 0) & (Yf < -0.32 + np.clip(Xf, 0, 9) / 1.95 * 1.42) & ~aL
    bR = (Xf < 0) & (Yf < -0.32 + np.clip(-Xf, 0, 9) / 1.95 * 1.42) & ~aR
    t2 = np.full((nx, ny), 2, dtype=np.int8)
    t2[(Yf > 5.98) & (np.abs(Xf) < 1.2)] = 1
    t2[aL] = 3
    t2[aR] = 4
    t2[bL] = 5
    t2[bR] = 6
    for L in S.schichten:
        sl = L["sl"]
        sx = slice(sl[0].start * U, sl[0].stop * U)
        sy = slice(sl[1].start * U, sl[1].stop * U)
        z = hoch(L["z"], U)
        m = hoch(L["m"], U, fill_nan=False)
        mask = m < 0
        if L.get("poly") is not None:
            mask &= sd_poly(xf[sx][:, None], yf[sy][None, :], L["poly"]) < 0
        r = L.get("reg")
        if r == "ohneArme":
            mask &= ~(aL[sx, sy] | aR[sx, sy])
        elif r == "armL":
            mask &= aL[sx, sy]
        elif r == "armR":
            mask &= aR[sx, sy]
        if L.get("teilreg"):
            mask &= t2[sx, sy] == L["teilreg"]
        zz = Z[sx, sy]
        up = mask & (z > zz)
        zz[up] = z[up]
        I[sx, sy][up] = L["id"]
    for Fd in S.felder:
        P = np.array(Fd["poly"])
        i0 = max(int((P[:, 0].min() - S.X0) / hf) - 1, 0)
        i1 = min(int((P[:, 0].max() - S.X0) / hf) + 2, nx)
        j0 = max(int((P[:, 1].min() - S.Y0) / hf) - 1, 0)
        j1 = min(int((P[:, 1].max() - S.Y0) / hf) + 2, ny)
        R = sd_poly(xf[i0:i1][:, None], yf[j0:j1][None, :], Fd["poly"]) < 0
        sub = I[i0:i1, j0:j1]
        sub[R & np.isin(sub, Fd["basis"])] = Fd["id"]
    tf = lambda a: np.swapaxes(a, 0, 1)[::-1]
    return tf(I), tf(Z), xf, yf[::-1]
