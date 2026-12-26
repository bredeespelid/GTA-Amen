# Artene: kroppsform, ledd og farger. Mål i meter, y opp, z framover. Bare venstre side (pluss x) beskrives, resten speiles. Se dyr.py.
import numpy as np
from dyr import BI, NB, PELS, Form, fbm, stoy, njit, prange
V = np.array
@njit(cache=True, parallel=True)
def nf(X, fx, fy, fz, o):
    r = np.empty(len(X))
    for i in prange(len(X)): r[i] = fbm(abs(X[i, 0]) * fx + 3.1, X[i, 1] * fy, X[i, 2] * fz, o)
    return r
@njit(cache=True, parallel=True)
def haar(X, f, l): # striper langs pelsen
    r = np.empty(len(X))
    for i in prange(len(X)):
        s = 0.
        for k in range(9): t = (k - 4) * l / 4; s += stoy(abs(X[i, 0]) * f, (X[i, 1] - .5 * t) * f, (X[i, 2] - .87 * t) * f)
        r[i] = s / 9
    return r
S = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def flekk(X, c, r, m=.6): d = np.linalg.norm((np.abs(X) * [1, 0, 0] + X * [0, 1, 1] - V(c)) / V(r, float), axis=1); return 1 - S(m, 1, d) # mykt område
def bl(a, b, m): return a + (V(b) - a) * np.clip(m, 0, 1)[:, None]
def ben(w, *n): return sum(w[:, BI[k]] for k in n)
LEGG = lambda w: ben(w, 'fV2', 'fV3', 'fV4', 'bV2', 'bV3', 'bV4', 'fH2', 'fH3', 'fH4', 'bH2', 'bH3', 'bH4')

# Et bein: ledd ovenfra og ned, med (bredde, framover, bakover) i hvert ledd og midt på leggene. p: 'f' foran eller 'b' bak.
def bein(F, p, L, R, k=.05, kn=.012, pels=0., bul=(1., .4, 0., 0.)):
    b = [p + 'V' + str(i) for i in (1, 2, 3, 4)]; F.ledd[p] = L
    for i in range(3):
        a, c = V(L[i], float), V(L[i + 1], float); P = [[*(a + (c - a) * t), *r] for t, r in R[i]]
        F.ror([b[i]] * len(P), P, k if i == 0 else kn, pels=pels * (1 if i == 0 else .5 if i == 1 else .2), bul=bul[i])
def klover(F, p, c, r, k=.012, vri=.0, gap=.52): # to klover ved siden av hverandre, og biklover bak
    x, y, z = c; w, h, l = r
    F.kule(p + 'V4', (x + w * gap, y, z), (w * .55, h * 1.15, l), k, side=(1, 0, -.12)); F.kule(p + 'V4', (x - w * gap, y, z), (w * .55, h * 1.15, l), k, side=(1, 0, .12))

# Liggende stilling: forbeina brettes under brystet og bakbeina langs magen. ned: hvor mye kroppen senkes
def LIGG(ned, f=(.35, -1.75, 2.5, .6), b=(-.75, 1.75, -2.3, .5)): return dict(ned=ned, b={BI[p + h + str(i + 1)]: [v, 0, 0] for p, L in (('f', f), ('b', b)) for h in 'VH' for i, v in enumerate(L)})

def sau():
    F = Form(); U = .013
    F.ror(['rot', 'rot', 'rygg', 'rygg', 'bryst', 'bryst'], [(0, .60, -.47, .13, .12, .15), (0, .605, -.37, .205, .175, .20), (0, .60, -.15, .245, .205, .235), (0, .59, .07, .24, .205, .24), (0, .60, .26, .195, .20, .205), (0, .635, .40, .125, .15, .15)], .06, pels=1, bul=U)
    F.ror(['bryst', 'hals1', 'hals2', 'hals2'], [(0, .68, .27, .14, .15, .17), (0, .775, .415, .11, .125, .135), (0, .865, .495, .085, .085, .092), (0, .90, .52, .07, .06, .075)], .06, pels=.9, bul=U * .9)
    # Hodet: bredest ved øynene, rett neserygg og smal mule
    F.ror(['hode'] * 6, [(0, .925, .515, .052, .05, .055), (0, .915, .575, .061, .047, .066), (0, .887, .640, .051, .042, .060), (0, .852, .702, .040, .036, .050), (0, .826, .748, .037, .033, .040), (0, .812, .766, .030, .027, .030)], .025)
    F.ror(['kjeve'] * 3, [(0, .865, .60, .044, .03, .035), (0, .825, .680, .032, .02, .026), (0, .795, .740, .027, .018, .020)], .02)
    F.kule('hode', (.040, .862, .605), (.020, .042, .040), .025) # kinn
    F.kule('hode', (.052, .914, .613), (.018, .011, .027), .010) # øyebryn
    F.ror('oreV', [(.050, .935, .525, .012, .018, .018), (.085, .932, .515, .024, .010, .012), (.130, .912, .512, .028, .007, .009), (.172, .885, .518, .008, .004, .004)], .010, side=(0, .35, 1))
    F.kule('oreV', (.118, .925, .528), (.018, .008, .038), .006, -1, akse=(1, -.35, 0), side=(0, .2, 1))
    F.kule('hode', (0, .968, .505), (.058, .034, .058), .045, pels=.8, bul=U) # luggen
    bein(F, 'f', [(.115, .56, .27), (.118, .395, .235), (.112, .215, .262), (.110, .075, .250), (.110, .03, .275)], [[(0, (.085, .11, .11)), (.5, (.068, .085, .085)), (1, (.048, .058, .058))], [(0, (.042, .052, .052)), (.45, (.031, .036, .036)), (.92, (.024, .027, .025)), (1, (.024, .027, .024))], [(0, (.024, .027, .024)), (.2, (.019, .020, .021)), (.8, (.017, .018, .020)), (1, (.021, .022, .023))]], pels=1, bul=(U, U * .55, 0, 0))
    F.ror(['fV3', 'fV4'], [(.110, .075, .250, .020, .021, .022), (.110, .042, .266, .021, .022, .022)], .008); klover(F, 'f', (.110, .026, .278), (.027, .034, .042))
    bein(F, 'b', [(.105, .58, -.30), (.130, .40, -.225), (.118, .235, -.365), (.116, .075, -.335), (.116, .03, -.31)], [[(0, (.10, .15, .14)), (.5, (.088, .115, .13)), (1, (.056, .068, .075))], [(0, (.052, .062, .070)), (.5, (.034, .036, .046)), (.95, (.021, .026, .026)), (1, (.021, .024, .028))], [(0, (.021, .022, .027)), (.2, (.018, .019, .022)), (.8, (.017, .018, .020)), (1, (.020, .022, .023))]], pels=1, bul=(U, U * .6, 0, 0))
    F.ror(['bV3', 'bV4'], [(.116, .075, -.335, .020, .021, .022), (.116, .042, -.319, .021, .022, .022)], .008); klover(F, 'b', (.116, .025, -.307), (.026, .033, .040))
    F.ror(['hale1', 'hale2', 'hale3'], [(0, .67, -.52, .05, .045, .05), (0, .56, -.575, .045, .04, .04), (0, .45, -.575, .025, .03, .025)], .03, pels=1, bul=U)
    F.kule('hode', (.0165, .834, .774), (.005, .009, .008), .005, -1, akse=(.4, 0, 1)) # nesebor
    F.ror('kjeve', [(0, .806, .787, .02, .0025, .0025), (.029, .809, .750, .012, .0025, .0025), (.038, .819, .712, .010, .002, .002)], .004, -1, side=(0, 0, 1)) # munnen
    F.horn = [(.036 + .085 * (1 - np.cos(q * .5)) * .55 + .012 * q, .962 + .062 * np.sin(q + .5) - .032, .500 - .066 * np.cos(q + .5) + .03, .026 * (1 - q / 6.2) + .003) for q in np.linspace(0, 5.2, 16)]
    F.oye = (.898, .618, .0175, .66); F.krok = [BI[n] for n in ('rot', 'rygg', 'bryst')]
    F.ledd.update(rot=(0, .60, -.36), rygg=(0, .62, -.15), bryst=(0, .62, .14), hals1=(0, .68, .32), hals2=(0, .80, .44), hode=(0, .90, .515), kjeve=(0, .87, .57), ore=(.05, .935, .525), hale=[(0, .68, -.50), (0, .56, -.575), (0, .48, -.575)])
    def mal(X, N, w, ao, F, ull=(.88, .81, .68), hud=(.80, .735, .65), mork=0.):
        n = nf(X, 7, 7, 7, 3); f = nf(X, 45, 45, 45, 2); u = S(.12, .5, w[:, -1]); c = np.tile(V(hud, float), (len(X), 1)) * (1 + .10 * haar(X, 130, .03) + .07 * n)[:, None]
        c = bl(c, V(hud) * [.98, .84, .80], flekk(X, (0, .82, .772), (.05, .05, .055)) * .8) # rosa mule
        c = bl(c, (.80, .60, .55), flekk(X, (.115, .922, .53), (.05, .02, .025), .5) * (N[:, 2] > .1) * .8)
        W = V(ull, float) * (1 + .13 * n + .10 * f)[:, None]; W = bl(W, V(ull) * [.80, .70, .55], S(.35, -.45, ao * 2 - 1) * .6 + S(.42, .28, X[:, 1]) * .45 + .25 * S(.1, .5, n)); c = c * (1 - u[:, None]) + W * u[:, None]
        h = S(.054, .046, X[:, 1]) * (LEGG(w) > .3); c = bl(c, (.20, .17, .14), h); g = .05 + .15 * h; ne = flekk(X, (.014, .834, .780), (.012, .013, .02)); c = bl(c, (.40, .25, .23), ne * .8); m = S(.4, .0, np.abs(X[:, 1] - np.interp(X[:, 2], [.71, .787], [.819, .806])) / .008) * (X[:, 2] > .71) * (w[:, BI['kjeve']] + w[:, BI['hode']]); c = bl(c, (.45, .31, .28), m * .5)
        ek = flekk(X, (.05, .897, .619), (.045, .021, .028), .6); c = bl(c, (.16, .12, .10), ek * .85); return c, g + .35 * flekk(X, (0, .82, .79), (.035, .025, .02))
    return F, dict(flate=1, mal=mal, oye=(.36, .25, .11), pupill='liggende', skala=.8, tett=[((0, .87, .63), .2, 2.1)], pels=.024, meta=dict(mule=[.80, .78], ned=.05, skall=1, strok=1, rute=7, hvile=LIGG(.33)))
ARTER = dict(sau=sau)
