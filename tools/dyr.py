# Lager dyrene i dyr/: hvert dyr er en glatt form satt sammen av rør og ellipsoider (avstandsfunksjoner), se tools/dyr_arter.py.
# Formen gjøres om til et nett (marching cubes), forenkles, og de fine detaljene (ull, rynker, muskler, øyelokk) brennes inn i små bilder.
# Bare halve dyret lagres. Den andre halvdelen speiles når spillet laster det.
#   python3 tools/dyr.py se sau 1.2      tegner arten fra tre sider (prove.jpg i arbeidsmappa)
#   python3 tools/dyr.py bygg sau        nett og bilder for én art, i arbeidsmappa
#   python3 tools/dyr.py pakk            samler artene i dyr/*.bin
# Krever numpy, scipy, scikit-image, numba, xatlas, meshoptimizer og pillow. Arbeidsmappa settes med DYR_UT.
import gzip, io, json, os, struct, sys
import numpy as np
from numba import njit, prange
from PIL import Image

UT = os.environ.get('DYR_UT', '/tmp/dyr'); os.makedirs(UT, exist_ok=True)
HER = os.path.dirname(os.path.abspath(__file__)); MAL = os.path.join(HER, '..', 'dyr')
BEIN = ['rot', 'rygg', 'bryst', 'hals1', 'hals2', 'hode', 'kjeve', 'oreV', 'oreH', 'hale1', 'hale2', 'hale3', 'fV1', 'fV2', 'fV3', 'fV4', 'fH1', 'fH2', 'fH3', 'fH4', 'bV1', 'bV2', 'bV3', 'bV4', 'bH1', 'bH2', 'bH3', 'bH4', 's1', 's2', 's3', 's4', 's5']
FAR = [-1, 0, 1, 2, 3, 4, 5, 5, 5, 0, 9, 10, 2, 12, 13, 14, 2, 16, 17, 18, 0, 20, 21, 22, 0, 24, 25, 26, 5, 28, 29, 30, 31]
BI = {n: i for i, n in enumerate(BEIN)}; NB = len(BEIN); PELS = np.array([0., -.5, -.87])

# ---------- Formene ----------
# Et rør går gjennom punktene (x, y, z, bredde, opp, ned) og kan ha ulikt ben for hvert punkt. For et ben som går nedover er «opp» framover.
class Form:
    def __init__(s): s.seg = []; s.prim = []; s.ledd = {}; s.oye = None; s.krok = []
    def _prim(s, seg, k, tegn, pels, bul): s.prim.append([len(s.seg), len(s.seg) + len(seg), k, tegn, pels, bul]); s.seg += seg
    def ror(s, ben, P, k=.03, tegn=1, pels=0., bul=0., side=(1, 0, 0), del_=9):
        P = np.array([list(p) + [p[4]] if len(p) == 5 else ([*p[:4], p[3], p[3]] if len(p) == 4 else list(p)) for p in P], float); n = len(P); ben = [ben] * n if isinstance(ben, str) else ben; Q = []
        T = np.zeros_like(P); T[1:-1] = (P[2:] - P[:-2]) / 2; T[0] = P[1] - P[0]; T[-1] = P[-1] - P[-2]
        for i in range(n - 1):
            for j in range(del_ + (i == n - 2)): t = j / del_; Q.append((P[i] * (2 * t**3 - 3 * t**2 + 1) + T[i] * (t**3 - 2 * t**2 + t) + P[i + 1] * (3 * t**2 - 2 * t**3) + T[i + 1] * (t**3 - t**2), i, t))
        seg = []
        for (a, i, t), (b, i2, t2) in zip(Q, Q[1:]):
            d = b[:3] - a[:3]; l = np.array(side, float); d /= np.linalg.norm(d) + 1e-9; l -= d * (l @ d); l /= np.linalg.norm(l) + 1e-9; t2 = 1. if i2 > i else t2
            seg.append([*a[:3], *b[:3], *np.maximum(a[3:], .001), *np.maximum(b[3:], .001), *l, BI[ben[i]], BI[ben[i + 1]], t, t2])
        s._prim(seg, k, tegn, pels, bul)
    def kule(s, ben, c, r, k=.03, tegn=1, pels=0., bul=0., akse=(0, 0, 1), side=(1, 0, 0)): # r: (bredde, høyde, lengde langs aksen)
        r = np.broadcast_to(np.array(r, float), 3); a = np.array(akse, float); a /= np.linalg.norm(a); l = np.array(side, float); l -= a * (l @ a); l /= np.linalg.norm(l)
        s._prim([[*c, *(-a * 1e-4 + c), r[0], r[1], r[1], r[2], 0, 0, *l, BI[ben], -1, 0, 0]], k, tegn, pels, bul)
    def ferdig(s): return np.array(s.seg, float), np.array(s.prim, float), kasser(np.array(s.seg, float), np.array(s.prim, float))
def kasser(S, P):
    B = np.zeros((len(P), 4))
    for i, p in enumerate(P):
        q = S[int(p[0]):int(p[1])]; e = np.concatenate([q[:, :3], q[:, 3:6]]); r = np.concatenate([q[:, 6:9].max(1), np.where(q[:, 16] < 0, q[:, 6:10].max(1), q[:, 9:12].max(1))]); c = (e.min(0) + e.max(0)) / 2; B[i, :3] = c; B[i, 3] = (np.linalg.norm(e - c, axis=1) + r).max()
    return B

@njit(cache=True, fastmath=True)
def seg_d(s, x, y, z): # avstand til ett ledd i et rør (eller en ellipsoide), og hvor langs det
    ex, ey, ez = s[3] - s[0], s[4] - s[1], s[5] - s[2]; l2 = ex * ex + ey * ey + ez * ez; px, py, pz = x - s[0], y - s[1], z - s[2]; kule = s[16] < 0; t = 0. if kule else min(1., max(0., (px * ex + py * ey + pz * ez) / l2)); L = np.sqrt(l2); dx, dy, dz = ex / L, ey / L, ez / L
    if kule: dx, dy, dz = -dx, -dy, -dz
    vx, vy, vz = px - ex * t, py - ey * t, pz - ez * t; lx, ly, lz = s[12], s[13], s[14]; ux, uy, uz = dy * lz - dz * ly, dz * lx - dx * lz, dx * ly - dy * lx
    u = vx * lx + vy * ly + vz * lz; h = vx * ux + vy * uy + vz * uz; w = vx * dx + vy * dy + vz * dz
    if kule: rl, rh, rw = s[6], s[7], s[9]
    else: rl = s[6] + (s[9] - s[6]) * t; rh = (s[7] + (s[10] - s[7]) * t) if h > 0 else (s[8] + (s[11] - s[8]) * t); rw = min(rl, rh)
    a, b, c = u / rl, h / rh, w / rw; k0 = np.sqrt(a * a + b * b + c * c); a /= rl; b /= rh; c /= rw; k1 = np.sqrt(a * a + b * b + c * c)
    return (k0 * (k0 - 1) / k1 if k0 > .02 else -min(rl, rh, rw)), t

@njit(cache=True, fastmath=True)
def h3(i, j, k): n = (i * 374761393 + j * 668265263 + k * 1274126177) & 0xffffffff; n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff; return ((n ^ (n >> 16)) & 0xffffff) / 16777215.
@njit(cache=True, fastmath=True)
def stoy(x, y, z):
    i, j, k = int(np.floor(x)), int(np.floor(y)), int(np.floor(z)); a, b, c = x - i, y - j, z - k; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c); r = 0.
    for q in range(8): e, f, g = q & 1, (q >> 1) & 1, q >> 2; r += h3(i + e, j + f, k + g) * (a if e else 1 - a) * (b if f else 1 - b) * (c if g else 1 - c)
    return r * 2 - 1
@njit(cache=True, fastmath=True)
def fbm(x, y, z, o): 
    r = 0.; a = .5
    for _ in range(o): r += a * stoy(x, y, z); x, y, z, a = x * 2.03 + 7.1, y * 2.03 + 3.7, z * 2.03 + 1.3, a * .5
    return r
@njit(cache=True, fastmath=True)
def celle(x, y, z): # avstand til nærmeste og nest nærmeste frø
    i, j, k = int(np.floor(x)), int(np.floor(y)), int(np.floor(z)); f1 = 9.; f2 = 9.; h = 0.
    for a in range(i - 1, i + 2):
        for b in range(j - 1, j + 2):
            for c in range(k - 1, k + 2):
                d = (a + h3(a, b, c) - x) ** 2 + (b + h3(a + 31, b, c) - y) ** 2 + (c + h3(a, b + 57, c) - z) ** 2
                if d < f1: f2 = f1; f1 = d; h = h3(a, b, c + 91)
                elif d < f2: f2 = d
    return np.sqrt(f1), np.sqrt(f2), h

# Overflaten: 0 hud og kort pels, 1 ull, 2 elefant, 3 man (totter), 4 fjær. Gir høyden i forhold til bul, stort sett mellom −1 og 1.
@njit(cache=True, fastmath=True)
def flate(m, x, y, z, fin):
    if m == 1:
        q = .25 * fbm(x * 9, y * 9, z * 9, 2); a, b, _ = celle(x * 15 + q, y * 15 + q, z * 15 - q); r = 1.15 - a * 1.5
        if fin: c, d, _ = celle(x * 44 + q * 6, y * 44 - q * 5, z * 44 + q * 4); r += .42 * (1 - c * 1.5) + .12 * stoy(x * 120, y * 120, z * 120)
        return r
    if m == 2:
        r = .5 * fbm(x * 7, y * 7, z * 7, 2)
        if fin: w = fbm(x * 6, y * 6, z * 6, 2); a, b, _ = celle(x * 13 + w, y * 34 + w * 2, z * 15 - w); r += -1.1 * max(0., 1 - (b - a) * 5.) ; c, d, _ = celle(x * 50, y * 62, z * 50); r -= .4 * max(0., 1 - (d - c) * 4)
        return r
    if m == 3:
        w = fbm(x * 5, y * 5, z * 5, 2); s = z * .8 + y * .75; t = z * -.65 + y * .7; a, b, _ = celle(x * 17 + w * 1.6, s * 5 + w, t * 17 - w * 1.6); r = 1 - a * 1.6
        if fin: c, d, _ = celle(x * 52 + w * 5, s * 10 + w * 3, t * 52); r += .5 * (1 - c * 1.6)
        return r
    if m == 4: a, b, _ = celle(x * 30, y * 22 + abs(stoy(x * 30, 0., z * 30)) * .3, z * 30); return .5 - a
    r = .5 * fbm(x * 10, y * 10, z * 10, 2)
    if fin: r += .35 * fbm(x * 60, y * 26, z * 26, 2)
    return r

@njit(cache=True, fastmath=True)
def felt(x, y, z, S, P, B, m, fin, W): # W: vekt for hvert ben (+ pels), eller tom
    x = abs(x); d = 1e3; n = len(P); vil = len(W) > 0; D = np.empty(n) if vil or m >= 0 else np.empty(0); T = np.empty(n) if vil else np.empty(0); I = np.empty(n, np.int64) if vil else np.empty(0, np.int64); full = len(D) > 0
    for i in range(n):
        p = P[i]; cx, cy, cz = x - B[i, 0], y - B[i, 1], z - B[i, 2]; far = np.sqrt(cx * cx + cy * cy + cz * cz) - B[i, 3]; k = p[2]; b = 1e3; bi = 0; bt = 0.
        if full: D[i] = 1e3
        if p[3] > 0 and far > d + k + .02 and far > .02: continue
        if p[3] < 0 and far > k: continue
        for j in range(int(p[0]), int(p[1])):
            q, t = seg_d(S[j], x, y, z)
            if q < b: b = q; bi = j; bt = t
        if full: D[i] = b if p[3] > 0 else 1e3
        if vil: T[i] = bt; I[i] = bi
        h = max(k - abs(d - (b if p[3] > 0 else -b)), 0.)
        if p[3] > 0: d = min(d, b) - h * h / (4 * k + 1e-9)
        else: d = max(d, -b) + h * h / (4 * k + 1e-9)
    if full and (abs(d) < .12 or vil):
        lo = D.min(); s = 0.; bul = 0.; pel = 0.
        for i in range(n):
            if D[i] > 100: continue
            w = np.exp(-(D[i] - lo) / (.25 * P[i, 2] + .004)); s += w; bul += w * P[i, 5]; pel += w * P[i, 4]
            if vil: w2 = np.exp(-(D[i] - lo) / (.45 * P[i, 2] + .006)); g = S[I[i]]; u = g[17] + (g[18] - g[17]) * T[i]; u = u * u * (3 - 2 * u) if g[16] >= 0 else 0.; W[int(g[15])] += w2 * (1 - u); W[int(max(g[16], 0))] += w2 * u
        if vil: W[-1] = pel / s; W[-2] = bul / s
        if m >= 0 and bul > 0: d -= bul / s * flate(m, x, y, z, fin)
    return max(d, -y)
@njit(cache=True, fastmath=True, parallel=True)
def felter(X, S, P, B, m, fin):
    r = np.empty(len(X)); E = np.empty(0)
    for i in prange(len(X)): r[i] = felt(X[i, 0], X[i, 1], X[i, 2], S, P, B, m, fin, E)
    return r
@njit(cache=True, parallel=True)
def vekter(X, S, P, B):
    r = np.zeros((len(X), NB + 2))
    for i in prange(len(X)): felt(X[i, 0], X[i, 1], X[i, 2], S, P, B, -1, False, r[i])
    return r
def normaler(X, f, m=0, fin=False, e=.002):
    g = np.stack([felter(X + np.eye(3)[i] * e, *f, m, fin) - felter(X - np.eye(3)[i] * e, *f, m, fin) for i in range(3)], 1); return g / (np.linalg.norm(g, axis=1, keepdims=True) + 1e-9)
def skygge(X, N, f, s=1.): # kroker blir mørkere
    o = 0
    for h, w in ((.012, 3.), (.035, 1.6), (.09, .9), (.2, .5), (.4, .3)): h *= s; o = o + w * np.clip(1 - felter(X + N * h, *f, -1, False) / h, 0, 1)
    return np.clip(1 - o * .17, 0, 1)
def oyepunkt(F, f): # øyet står i hodet der formen er på høyde y og lengde z
    y, z, r = F.oye[:3]; X = np.stack([np.linspace(0, .6, 1200), np.full(1200, y), np.full(1200, z)], 1); d = felter(X, *f, -1, False); i = np.where(d < 0)[0]; return np.array([X[i[-1], 0] - r * (F.oye[3] if len(F.oye) > 3 else .45), y, z]), r

# ---------- Prøvebilder ----------
@njit(cache=True, fastmath=True, parallel=True)
def straaler(O, D, S, P, B, m, L):
    r = np.full(len(D), -1.); E = np.empty(0)
    for i in prange(len(D)):
        t = 0.
        for _ in range(160):
            q = felt(O[i, 0] + D[i, 0] * t, O[i, 1] + D[i, 1] * t, O[i, 2] + D[i, 2] * t, S, P, B, m, True, E)
            if q < .0008: r[i] = t; break
            t += q * .8
            if t > L: break
    return r
def se(art, hoyde, W=620, sider=((90, 4), (0, 4), (38, 14)), midt=None, ut='prove.jpg'):
    F, info = arter()[art](); f = F.ferdig(); ek, er = oyepunkt(F, f); m = info['flate']; B = []
    for a, e in sider:
        a, e = np.radians(a), np.radians(e); d = -np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)]); r = np.cross(d, [0, 1, 0]); r /= np.linalg.norm(r); u = np.cross(r, d); c = np.array(midt if midt else [0, hoyde * .47, 0]); q = hoyde * .6
        gx, gy = np.meshgrid(np.linspace(-q * 1.12, q * 1.12, W), np.linspace(q, -q, int(W / 1.12))); O = c + gx[..., None] * r + gy[..., None] * u - d * 6 * q; O = O.reshape(-1, 3); D = np.tile(d, (len(O), 1)); t = straaler(O, D, *f, m, 12 * q); h = t > 0
        E = np.full(len(O), 1e9) # øynene
        for s in (-1, 1): oc = O - ek * [s, 1, 1]; b = (oc * d).sum(1); k = b * b - (oc * oc).sum(1) + er * er; te = np.where(k > 0, -b - np.sqrt(np.maximum(k, 0)), 1e9); E = np.minimum(E, te)
        X = O[h] + d * t[h, None]; N = normaler(X, f, m, True, .0025); w = vekter(X, *f); ao = skygge(X, N, f, info.get('skala', 1)); farge, gl = info['mal'](X * [1, 1, 1], N, w, ao, F); L = np.array([.45, .8, .4]); L /= np.linalg.norm(L)
        l = np.clip(N @ L, 0, 1) * 1.0; lys = l[:, None] * np.array([1.1, 1.03, .92]) + (.42 + .3 * N[:, 1:2]) * np.array([.75, .85, 1.]); c3 = np.clip(farge, 0, 1) ** 2.2 * lys * (.35 + .65 * ao[:, None]); hv = L - d; hv /= np.linalg.norm(hv); c3 += (gl[:, None] ** 2) * np.clip(N @ hv, 0, 1)[:, None] ** 60 * .8
        I = np.tile(np.array([.34, .4, .34]), (len(O), 1)); I[h] = np.clip(c3, 0, 1) ** (1 / 2.2); oe = E < np.where(h, t, 1e8); I[oe] = np.array(info.get('oye', (.12, .07, .04))) * .6; B.append(I.reshape(*gx.shape, 3))
    Image.fromarray((np.concatenate(B, 1) * 255).astype(np.uint8)).save(os.path.join(UT, ut), quality=88)
def arter(): sys.path.insert(0, HER); import dyr_arter; return dyr_arter.ARTER
if __name__ == '__main__':
    if sys.argv[1] == 'se': a = sys.argv; se(a[2], float(a[3]), midt=[float(v) for v in a[4].split(',')] if len(a) > 4 else None, ut=a[2] + ('-hode' if len(a) > 4 else '') + '.jpg')
    else: import dyr_nett; dyr_nett.kjor(sys.argv[1:])
