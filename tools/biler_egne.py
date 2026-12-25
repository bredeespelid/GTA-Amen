# Karosserier vi har laget selv, for biltypene der det ikke finnes en åpen modell uten bilmerke.
# Hver bil er en glatt form satt sammen av kurver (side, bredde, nese), og detaljene males på formen: vinduer, fuger, lister.
# Lykter, speil, støtfangere og håndtak er egne deler. Krever numpy, scikit-image og scipy.
import numpy as np
from PIL import Image, ImageFilter
from scipy.interpolate import PchipInterpolator, RegularGridInterpolator
from scipy.ndimage import map_coordinates
from skimage.measure import marching_cubes

def kurve(*p): p = sorted(p); f = PchipInterpolator([a for a, _ in p], [b for _, b in p]); lo, hi = p[0][0], p[-1][0]; return lambda z: f(np.clip(z, lo, hi))
def smax(a, b, k): h = np.maximum(k - np.abs(a - b), 0); return np.maximum(a, b) + h * h / (4 * k)
smin = lambda a, b, k: -smax(-a, -b, k)
def under(y, f, z): e = .01; s = (f(z + e) - f(z - e)) / (2 * e); return (y - f(z)) / np.sqrt(1 + np.minimum(s * s, 9)) # avstand til en kurve
def oval(x, y, z, c, r): q = np.sqrt(((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2); return (q - 1) * min(r)

# ---------- Små deler ----------
def del_(v, n, farge, k, rolle='trim', s=1): return dict(role=rolle, v=v, n=n, c=np.tile([*np.sqrt(farge), 1.], (len(v), 1)), k=np.tile(np.array(k, float), (len(v), 1)), s=np.full((len(v), 1), s))
def kule(c, r, farge, k, e=1, m=(20, 12), rot=None, **o): # rund (e=1) til avrundet boks (e=.2)
    a, b = np.meshgrid(np.linspace(-np.pi, np.pi, m[0] + 1), np.linspace(-np.pi / 2, np.pi / 2, m[1] + 1)); p = lambda q, e: np.sign(q) * np.abs(q) ** e
    f = lambda e: np.stack([p(np.cos(b), e) * p(np.cos(a), e), p(np.sin(b), e), p(np.cos(b), e) * p(np.sin(a), e)], -1)
    v = f(e) * r; n = f(2 - e) / np.array(r); n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9; return gitter(v, n, c, farge, k, rot, **o)
def gitter(v, n, c, farge, k, rot=None, **o):
    if rot is not None: v = v @ rot.T; n = n @ rot.T
    q = lambda A: np.stack([A[:-1, :-1], A[1:, :-1], A[1:, 1:], A[:-1, :-1], A[1:, 1:], A[:-1, 1:]], 2).reshape(-1, 3); v = q(v) + np.array(c); n = q(n); t = v.reshape(-1, 3, 3); g = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); A = np.linalg.norm(g, axis=1); m = n.reshape(-1, 3, 3).mean(1); snu = (g * m).sum(1) < 0; N = n.reshape(-1, 3, 3)
    t = np.where(snu[:, None, None], t[:, ::-1], t); N = np.where(snu[:, None, None], N[:, ::-1], N); ok = A > 1e-9; return del_(t[ok].reshape(-1, 3), N[ok].reshape(-1, 3), farge, k, **o)
def rør(P, r, farge, k, m=8, flat=1., **o): # rør langs punkter. flat < 1 gjør det til en list
    P = np.array(P, float); t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); opp = np.array([0, 1., 0]) if np.abs(t[:, 1]).mean() < .8 else np.array([0, 0, 1.]); s = np.cross(t, opp); s /= np.linalg.norm(s, axis=1, keepdims=True); u = np.cross(s, t); a = np.linspace(0, 2 * np.pi, m + 1)
    n = np.cos(a)[None, :, None] * s[:, None] / flat + np.sin(a)[None, :, None] * u[:, None]; n /= np.linalg.norm(n, axis=-1, keepdims=True); v = P[:, None] + r * (np.cos(a)[None, :, None] * s[:, None] * flat + np.sin(a)[None, :, None] * u[:, None])
    return gitter(v, n, (0, 0, 0), farge, k, **o)
rotx = lambda a: np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]]); roty = lambda a: np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
KROM, SVART, GUMMI, LYKT, BAK, RAV = ((.78, .79, .81), (0, 0, .07, 1)), ((.012, .012, .014), (0, 0, .3, .1)), ((.015, .015, .016), (0, 0, .75, 0)), ((.95, .95, .9), (0, 1, .06, .1)), ((.55, .012, .015), (0, 1, .1, 0)), ((.8, .28, .02), (0, .25, .1, 0))
speil = lambda D, f: D + [dict(d, v=d['v'] * (-1, 1, 1), n=d['n'] * (-1, 1, 1)) if 0 else _vend(d) for d in D] if f else D
def _vend(d): r = lambda a: (a.reshape(-1, 3, a.shape[1])[:, ::-1]).reshape(-1, a.shape[1]); return dict(d, v=r(d['v'] * (-1, 1, 1)), n=r(d['n'] * (-1, 1, 1)), **({'uv': r(d['uv'])} if 'uv' in d else {}))

# ---------- Fra form til bil ----------
KART = dict(side=(0, 0, 1024, 440), topp=(0, 448, 1024, 208), foran=(1024, 0, 216, 440), bak=(1248, 0, 216, 440)) # hvor i bildet
class Form:
    def __init__(s, felt, L, W, H, hjul, d=.0165, lommer=True):
        s.L, s.W, s.H, s.hjul = L, W, H, hjul; s.x = np.arange(0, W / 2 + .12, d); s.y = np.arange(.02, H + .1, d); s.z = np.arange(-L / 2 - .12, L / 2 + .12, d); X, Y, Z = np.meshgrid(s.x, s.y, s.z, indexing='ij'); F = felt(X, Y, Z)
        if lommer:
            R = hjul['r'] + .055
            for z in (hjul['f'], hjul['b']): q = np.hypot(Y - hjul['r'], Z - z) - R; q = np.where(Y < hjul['r'], np.maximum(np.abs(Z - z) - R, Y - hjul['r']), q); F = smax(F, -np.maximum(q, W / 2 - .34 - X), .02)
        s.F = F; s.d = d; s.ytre = {}
        for navn, ax, snu in (('side', 0, 1), ('topp', 1, 1), ('foran', 2, 1), ('bak', 2, 0)): # dybdekart sett utenfra
            G = np.moveaxis(F, ax, 0); g = [s.x, s.y, s.z][ax]
            if snu: G = G[::-1]; g = g[::-1]
            inn = G < 0; i = np.argmax(inn, 0); har = inn.any(0); i1 = np.maximum(i, 1); a = np.take_along_axis(G, i1[None], 0)[0]; b = np.take_along_axis(G, i1[None] - 1, 0)[0]; t = np.clip(b / (b - a + 1e-9), 0, 1); s.ytre[navn] = np.where(har, g[i1 - 1] + (g[i1] - g[i1 - 1]) * t, np.nan)
    def dybde(s, navn, a, b): # side: (y, z) -> x, topp: (x, z) -> y, foran og bak: (x, y) -> z
        g = dict(side=(s.y, s.z), topp=(s.x, s.z), foran=(s.x, s.y), bak=(s.x, s.y))[navn]; m = s.ytre[navn]; m = np.where(np.isnan(m), np.nanmin(m) if navn != 'bak' else np.nanmax(m), m); a, b = np.broadcast_arrays(np.atleast_1d(np.asarray(a, float)), np.atleast_1d(np.asarray(b, float))); r = map_coordinates(m, [(a - g[0][0]) / s.d, (b - g[1][0]) / s.d], order=1, mode='nearest'); return r
    def bilde(s, mal, A):
        for navn, (px, py, w, h) in KART.items():
            S = 3; u, v = np.meshgrid((np.arange(w * S) + .5) / (w * S), (np.arange(h * S) + .5) / (h * S)); hl, H = s.L / 2 + .1, s.H + .08
            if navn == 'side': z = u * 2 * hl - hl; y = (1 - v) * H; x = s.dybde('side', y, z)
            elif navn == 'topp': z = u * 2 * hl - hl; x = v * (s.W / 2 + .1); y = s.dybde('topp', x, z)
            else: x = u * (s.W / 2 + .1); y = (1 - v) * H; z = s.dybde(navn, x, y)
            c = mal(navn, x, y, z).reshape(h, S, w, S, 4).mean((1, 3)); A.paste(Image.fromarray(c.clip(0, 255).astype(np.uint8), 'RGBA'), (px, py))
    def uv(s, navn, v):
        px, py, w, h = KART[navn]; hl, H = s.L / 2 + .1, s.H + .08; x, y, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]
        a, b = dict(side=((z + hl) / 2 / hl, 1 - y / H), topp=((z + hl) / 2 / hl, x / (s.W / 2 + .1)), foran=(x / (s.W / 2 + .1), 1 - y / H), bak=(x / (s.W / 2 + .1), 1 - y / H))[navn]; return np.stack([(px + np.clip(a * w, .6, w - .6)) / 1536, (py + np.clip(b * h, .6, h - .6)) / 1024], 1)
    def mesh(s, A, inne, glans=(1, 0, .05, .25)):
        v, f, _, _ = marching_cubes(s.F, 0, spacing=(s.d,) * 3); G = np.gradient(s.F, s.d); n = np.stack([map_coordinates(g, (v / s.d).T, order=1) for g in G], 1); n[v[:, 0] < 1e-4, 0] = .03; n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; v = v + (s.x[0], s.y[0], s.z[0]); t = v[f]; g = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); m = n[f].mean(1)
        if ((g * m).sum(1)).mean() < 0: f = f[:, ::-1]
        t = v[f]; N = n[f]; m = N.mean(1); c = t.mean(1); lomme = np.zeros(len(f), bool)
        for z in (s.hjul['f'], s.hjul['b']): q = np.hypot(c[:, 1] - s.hjul['r'], c[:, 2] - z) < s.hjul['r'] + .066; ned = (m[:, 1] * (s.hjul['r'] - c[:, 1]) + m[:, 2] * (z - c[:, 2])) > .02; lomme |= (np.abs(c[:, 2] - z) < s.hjul['r'] + .066) & (c[:, 1] < s.hjul['r'] * 2 + .07) & (c[:, 0] < s.W / 2 - .03) & (ned | q) & (m[:, 0] < .97)
        bunn = (m[:, 1] < -.75) & (c[:, 1] < .5) & ~lomme; ax = np.argmax(np.abs(m) * (1, 1, 1.0), 1); Q = []; B = np.asarray(A).astype(float); glass = np.zeros(len(f), bool)
        for navn, valg in (('side', ax == 0), ('topp', ax == 1), ('foran', (ax == 2) & (m[:, 2] > 0)), ('bak', (ax == 2) & (m[:, 2] <= 0))):
            q = valg & ~lomme & ~bunn; u = s.uv(navn, c); k = B[np.minimum((u[:, 1] * 1024).astype(int), 1023), np.minimum((u[:, 0] * 1536).astype(int), 1535)]; g = q & (np.abs(k[:, :3] - RUTE).max(1) < 1.5) & (k[:, 3] < 3) & (c[:, 1] < s.H - .07); q &= ~g; glass |= g
            w = t[q].reshape(-1, 3); Q.append(dict(del_(w, N[q].reshape(-1, 3), (1, 1, 1), glans, 'paint'), uv=s.uv(navn, w)))
        Q.append(dict(del_(t[glass].reshape(-1, 3), N[glass].reshape(-1, 3), (.02, .028, .03), (0, 0, .04, .4), 'glass'))); Q[-1]['c'][:, 3] = .5
        q = ~glass & ~lomme & ~bunn & (c[:, 1] > inne[0]) & (c[:, 2] > inne[1] - .2) & (c[:, 2] < inne[2]); i, j = t[q] - N[q] * .03, -N[q]; Q.append(del_(i[:, ::-1].reshape(-1, 3), j[:, ::-1].reshape(-1, 3), (.10, .095, .09), (0, 0, .9, 0), 'int', 0)) # innsiden av karosseriet
        q = lomme | bunn; Q.append(del_(t[q].reshape(-1, 3), N[q].reshape(-1, 3), *GUMMI, s=0)); return Q
def male(x): # start: lakk overalt. Fire kanaler, der alfa er lakk
    C = np.empty(x.shape + (4,)); C[:] = (232, 232, 232, 255); return C
def legg(C, d, farge, lakk=0): C[d < 0] = (*farge, lakk * 255) # d < 0 er innenfor
fuge = lambda C, d, b=.0045: C.__setitem__(np.abs(d) < b, (46, 46, 46, 255))
def boks2(a, b, c, r, e=.03): return smax(np.abs(a - c[0]) - r[0], np.abs(b - c[1]) - r[1], e)
RUTE, LIST, KROMF = (9, 11, 14), (14, 14, 15), (205, 208, 212)

def interiør(y, z0, z1, rader, bredde, tak): # golv, dashbord, ratt og seter. y er setehøyden
    M = ((.045, .043, .042), (0, 0, .85, 0)); S = ((.11, .085, .065), (0, 0, .75, 0)); D = [kule((0, y - .16, (z0 + z1) / 2), (bredde, .03, (z1 - z0) / 2), *M, e=.2, m=(8, 6), rolle='int', s=0), kule((0, y + .16, z1 - .02), (bredde, .13, .16), *M, e=.4, m=(16, 8), rolle='int', s=0)]
    for z in rader: D += [kule((.38, y - .06, z), (.23, .08, .24), *S, e=.4, m=(14, 8), rolle='int', s=0), kule((.38, y + .22, z - .24), (.22, .30, .07), *S, e=.4, m=(14, 8), rot=rotx(-.15), rolle='int', s=0), kule((.38, min(y + .60, tak), z - .31), (.12, .08, .045), *S, e=.6, m=(10, 6), rolle='int', s=0)]
    return D
def ratt(y, z): a = np.linspace(0, 2 * np.pi, 21); P = np.stack([np.cos(a) * .18, np.sin(a) * .18, 0 * a], 1) @ rotx(-.45).T + (.38, y, z); M = ((.02, .02, .022), (0, 0, .5, 0)); return [rør(P, .014, *M, m=6, rolle='int', s=0), kule((.38, y, z + .01), (.16, .028, .012), *M, e=.6, m=(8, 6), rolle='int', s=0), rør([(.38, y, z), (.38, y - .14, z + .25)], .02, *M, m=6, rolle='int', s=0)]
def ferdig(form, mal, deler, skilt, tekst, skilt_y, inne, n=21000):
    A = Image.new('RGBA', (1536, 1024), (0, 0, 0, 255)); A.paste((255, 255, 255, 255), (1024, 448, 1536, 1024)); A.paste(skilt(tekst), (1024, 960)); A.paste((255, 255, 255, 255), (1334, 960, 1398, 1024)); form.bilde(mal, A); hvit = (1366 / 1536, 992 / 1024)
    Q = form.mesh(A, inne) + deler + interiør(inne[3], inne[1], inne[2], inne[4], inne[5], form.H - .2); Q = Q + [_vend(q) for q in Q] + ratt(inne[3] + .36, inne[2] - .26)
    for q in Q: q.setdefault('uv', np.tile(hvit, (len(q['v']), 1)))
    for e, y in ((1, skilt_y[0]), (-1, skilt_y[1])):
        z = float(np.max(form.dybde('foran' if e > 0 else 'bak', [0, 0, .24, .24], [y - .05, y + .05, y, y]) * e)) * e + e * (.012 if len(skilt_y) < 3 else skilt_y[2]); w, h = .26, .0555; i = [0, 1, 2, 0, 2, 3]; v = np.array([[-w * e, y - h, z], [w * e, y - h, z], [w * e, y + h, z], [-w * e, y + h, z]])[i]; u = np.array([[0, 64], [300, 64], [300, 0], [0, 0]])[i] + (1024, 960)
        Q.append(dict(del_(v, np.tile([0, 0, float(e)], (6, 1)), (1, 1, 1), (0, .06, .4, 0)), uv=u / (1536, 1024)))
    return Q, A, dict(form.hjul), n

# ---------- Testament S: lav og glatt elbil ----------
def testament(skilt):
    L, W, H = 4.8, 1.92, 1.4; hj = dict(r=.36, x=.955, f=1.47, b=-1.45); h = L / 2
    kr = kurve((-2.5, .93), (-2.3, .99), (-1.7, .985), (-.6, .93), (.6, .91), (1.3, .86), (1.9, .765), (2.25, .69), (2.5, .62)); tk = kurve((-2.45, .9), (-2.05, 1.03), (-1.4, 1.235), (-.7, 1.37), (-.1, 1.4), (.35, 1.36), (.8, 1.17), (1.35, .87), (1.7, .7)); bred = kurve((-2.4, .84), (-1.5, .955), (0, .94), (1.5, .95), (2.1, .88), (2.4, .74)); bu = kurve((-2.4, .36), (-1.9, .2), (0, .17), (1.9, .18), (2.4, .24))
    def felt(x, y, z):
        hd = lambda c: np.hypot(y - hj['r'], z - c) - hj['r'] - .09; w = bred(z) - .10 * np.clip((y - .62) / .4, 0, 1) ** 2 - .07 * np.clip((.5 - y) / .33, 0, 1) ** 2 - .018 * np.exp(-((y - .47) / .1) ** 2) * (np.abs(z) < 1.05) + .02 * (np.exp(-(hd(hj['f']) / .1) ** 2) + np.exp(-(hd(hj['b']) / .1) ** 2))
        kropp = smax(smax(under(y, kr, z), bu(z) - y, .08), x - w, .1); nese = z - (h - .16 * x ** 2 - .16 * x ** 4 - .30 * np.maximum(y - .5, 0) ** 1.5 - .22 * np.maximum(.42 - y, 0)); hekk = -z - (h - .1 * x ** 2 - .2 * x ** 4 + .05 - .12 * np.abs(y - .92) - .25 * np.maximum(.5 - y, 0)); kropp = smax(kropp, smax(nese, hekk, .05), .11)
        tak = smax(under(y, tk, z), x - (.83 - .52 * np.maximum(y - .88, 0) - .16 * np.maximum(-z - .8, 0) ** 1.6), .13); tak = smax(tak, smax(.6 - y, np.maximum(z - 1.6, -z - 2.2), .02), .05); f = smin(kropp, tak, .07)
        return smin(f, smax(np.abs(y - 1.0) - .006, smax(np.abs(z + 2.2 + .12 * x * x) - .05, x - .66, .04), .015), .06) # lita leppe bak
    F = Form(felt, L, W, H, hj)
    def mal(k, x, y, z):
        C = male(x); b = kr(z) + .035
        if k == 'side':
            t = tk(z) - .115; d = smax(smax(b - y, y - t, .02), smax(z - 1.02, -1.78 - z, .04), .06); d = np.maximum(d, (np.where(z > 0, .02, .02)) - np.abs(z + .16 + .12 * (y - b))); legg(C, smax(smax(b - y - .014, y - t - .014, .02), smax(z - 1.05, -1.82 - z, .04), .06), LIST); legg(C, d, RUTE)
            for c0, lo in ((1.02, .3), (-.2, .3)): fuge(C, np.where((y > lo) & (y < b), z - c0 - .1 * np.maximum(.55 - y, 0) + .12 * np.maximum(y - .7, 0), 9))
            fuge(C, np.where((y > .3) & (y < b), np.where(y > .72, z + 1.18 + .5 * (y - .72), np.hypot(y - .36, z + 1.45) - .45), 9)); fuge(C, np.where((z < 1.04) & (z > -1.0), y - .3, 9))
            legg(C, np.maximum(np.abs(y - .235) - .035, np.abs(z) - 1.02), LIST); fuge(C, np.where((z > 1.9) & (y < .68), z - 1.98 + .3 * (y - .5), 9)); legg(C, np.where(z > 1, np.hypot(y - .7, z - 1.16) - .0, 9), LIST); fuge(C, np.where((z < -1.9) & (y < .9), z + 2.02, 9)); legg(C, np.abs(np.hypot((z + 1.62) / 1.2, y - .78) - .07) - .0035, (46, 46, 46), 1)
        if k in ('topp', 'foran'):
            t = z > 0; d = smax(smax(.92 - y, y - 1.34, .03), x - .73 + .52 * np.maximum(y - .88, 0), .08); legg(C, np.where(t & (z < 1.45), d - .02, 9), LIST); legg(C, np.where(t & (z < 1.45), d, 9), RUTE); g = smax(np.abs(z + .32) - .52, x - .56, .1); legg(C, np.where(y > 1.25, g, 9), (16, 18, 22))
            fuge(C, np.where((z > 1.2) & (z < 2.13) & (y < .95), x - (.74 - .1 * (z - 1.2)), 9)); fuge(C, np.where((x < .66) & (y < .8), z - 2.13 + .12 * x * x, 9))
        if k == 'foran':
            legg(C, smax(np.abs(y - .3) - .05, x - .62, .05), LIST); legg(C, smax(np.abs(y - .37 + .1 * (x - .72)) - .09, np.abs(x - .74) - .035, .03), LIST); fuge(C, np.where(x < .7, y - .47, 9), .003)
        if k in ('bak', 'topp'):
            d = smax(smax(1.05 - y, y - 1.33, .03), x - .60 + .52 * np.maximum(y - .95, 0), .08); d = np.where(z < -.9, d, 9); legg(C, d - .02, LIST); legg(C, d, RUTE)
        if k == 'bak': legg(C, smax(np.abs(y - .33) - .09, x - .66, .05), LIST); fuge(C, np.where((y > .6) & (y < .97), x - .68, 9)); fuge(C, np.where(x < .68, y - .6, 9))
        return C
    fr = lambda x, y, u=.004: (x, y, F.dybde('foran', x, y)[0] + u); ba = lambda x, y, u=.004: (x, y, F.dybde('bak', x, y)[0] - u); xs = np.linspace(.0, .7, 16); D = []
    D += [rør([fr(x, .555 - .01 * x) for x in xs], .009, *LYKT, flat=.8), rør([fr(x, .522 - .01 * x, 0) for x in np.linspace(.34, .7, 10)], .02, *SVART, flat=.5)] # tynn lyslist tvers over nesen
    D += [kule(fr(x, .522 - .01 * x, -.002), (.032, .013, .02), *LYKT, e=.5) for x in (.42, .51, .60)]
    D += [rør([ba(x, .85 - .02 * x) for x in np.linspace(0, .72, 16)], .014, *BAK, flat=.8), rør([ba(x, .82 - .02 * x, 0) for x in np.linspace(.46, .72, 8)], .018, *BAK, flat=.6)]
    sx = lambda y, z: F.dybde('side', y, z)[0]; D += [kule((sx(.8, z) + .001, .80, z), (.008, .012, .085), (.5, .5, .5), (1, 0, .3, .2), e=.4) for z in (.02, -1.0)] # håndtak
    D += [kule((1.0, .985, .82), (.1, .058, .05), (.8, .8, .8), (1, 0, .3, .2), e=.6, m=(18, 10)), kule((1.0, .985, .775), (.085, .045, .012), *KROM, e=.5), kule((.89, .95, .84), (.07, .018, .03), *SVART, e=.6)]
    return ferdig(F, mal, D, skilt, 'EL 33316', (.42, .7), (.55, -1.9, 1.05, .42, (.1, -.8), .72))

# ---------- Salig Boble: liten, rund og med løse skjermer ----------
def bobla(skilt):
    L, W, H = 3.9, 1.6, 1.44; hj = dict(r=.335, x=.79, f=1.2, b=-1.13); h = L / 2
    sk = kurve((-1.93, .5), (-1.86, .72), (-1.6, .97), (-1.25, 1.16), (-.8, 1.34), (-.2, 1.43), (.1, 1.44), (.4, 1.39), (.62, 1.22), (.84, .98), (1.1, .905), (1.45, .82), (1.72, .66), (1.86, .45))
    def felt(x, y, z):
        w = .66 - .10 * np.clip((y - .9) / .5, 0, 1.4) ** 1.6 - .05 * np.clip((.5 - y) / .3, 0, 1) - .16 * np.clip((z - .75) / 1.1, 0, 1) ** 1.6 - .2 * np.clip((-z - .8) / 1.1, 0, 1) ** 1.8
        k = smax(smax(under(y, sk, z), .24 - y, .06), x - w, .17); k = smax(k, smax(z - 1.86, -z - 1.93, .02), .08)
        def skjerm(c, r1, r2, lo): d = np.hypot((z - c) / r1, (y - lo) / r2); d = (d - 1) * min(r1, r2); return smax(smax(d, np.abs(x - .60) - .205, .13), .27 - y, .03)
        f = skjerm(hj['f'] + .05, .56, .50, .30); b = skjerm(hj['b'] - .05, .56, .52, .30); trinn = smax(smax(np.abs(y - .29) - .025, np.abs(x - .66) - .12, .02), np.abs(z) - .85, .05)
        return smin(smin(k, smin(f, b, .02), .045), trinn, .03)
    F = Form(felt, L, W, H, hj)
    def mal(k, x, y, z):
        C = male(x); s = sk(z)
        if k == 'side':
            d = smax(smax(.965 - y, y - np.minimum(s - .12, 1.3), .06), smax(z - (.66 - .9 * (y - .97)), -1.2 - z + .3 * (y - .97), .06), .06); legg(C, d - .02, KROMF); d = np.maximum(d, .03 - np.abs(z + .42)); legg(C, d - .006, LIST); legg(C, np.maximum(d, .032 - np.abs(z + .42)), RUTE)
            ut = np.hypot((z - hj['f'] - .05) / .56, (y - .3) / .5) > 1.03; fuge(C, np.where((y > .33) & (y < 1.36) & ut, z - .74 + .75 * np.maximum(y - .95, 0), 9)); fuge(C, np.where((y > .33) & (y < 1.34), z + .42, 9)); legg(C, np.where((z < 1.55) & (z > -1.35), np.abs(y - .885) - .008, 9), KROMF)
        if k in ('foran', 'topp'):
            d = smax(smax(1.03 - y, y - 1.31, .05), x - .50 + .22 * np.maximum(y - .98, 0), .1); d = np.where((z > .2) & (z < .95), d, 9); legg(C, d - .025, KROMF); legg(C, d - .01, LIST); legg(C, d, RUTE); fuge(C, np.where((z > .97) & (y > .42), x - np.interp(y, [.45, .55, .72, .92], [.2, .3, .41, .46]), 9)); legg(C, np.where((z > .95), np.maximum(x - .006, .5 - y), 9), KROMF)
        if k in ('bak', 'topp'):
            d = smax(smax(1.02 - y, y - 1.27, .06), x - .34, .1); d = np.where(z < -.6, d, 9); legg(C, d - .022, KROMF); legg(C, d - .008, LIST); legg(C, d, RUTE)
        if k == 'bak':
            fuge(C, np.where((y < .97) & (y > .42), x - (.40 - .9 * np.maximum(y - .82, 0)), 9)); fuge(C, np.where(x < .27, y - .97, 9))
            for i in range(4): legg(C, smax(np.abs(y - .925 + i * .03) - .006, x - .2, .01), LIST)
        return C
    X = lambda y, z: F.dybde('side', y, z)[0]; Z = lambda x, y: F.dybde('foran', x, y)[0]; Zb = lambda x, y: F.dybde('bak', x, y)[0]; D = []
    zl = Z(.60, .66) - .045; D += [kule((.60, .665, zl), (.108, .108, .10), *KROM, m=(24, 14)), kule((.60, .667, zl + .025), (.092, .092, .098), *LYKT, m=(24, 14)), kule((.60, .815, 1.33), (.028, .022, .06), *RAV)] # runde lykter på skjermene
    D += [kule((.62, .62, Zb(.62, .62) + .02), (.06, .085, .05), *KROM), kule((.62, .625, Zb(.62, .62) + .008), (.048, .072, .05), *BAK)]
    for e, z0, y in ((1, 1.93, .42), (-1, -1.93, .43)): # støtfangere i krom med horn
        xs = np.linspace(0, .78, 16); D += [rør([(x, y, z0 + e * (.035 - .16 * x ** 3)) for x in xs], .038, *KROM, flat=.45), kule((.78, y, z0 + e * -.05), (.02, .037, .035), *KROM), kule((.3, y + .01, z0 + e * .045), (.024, .075, .025), *KROM, e=.7), kule((.34, y, z0 - e * .12), (.02, .02, .12), *SVART)]
    D += [kule((X(.84, -.27) + .018, .84, -.27), (.012, .012, .065), *KROM, e=.6), kule((.83, 1.04, .74), (.028, .06, .07), *KROM), rør([(.66, .96, .76), (.74, .98, .75), (.81, 1.03, .745)], .009, *KROM, m=6)]
    D += [kule((.17, .30, -1.93), (.025, .025, .09), *KROM), rør([(.12, 1.0, .885), (.3, 1.13, .74)], .006, *SVART, m=5), kule((.0, .93, 1.0), (.0001, .0001, .0001), *SVART, m=(3, 2))]
    return ferdig(F, mal, D, skilt, 'BO 1974', (.44, .76, .02), (.6, -1.1, .66, .5, (-.1, -.75), .55))

# ---------- Frelsevogn: folkevognbuss i to farger ----------
def frelsevogn(skilt):
    L, W, H = 4.5, 1.86, 2.02; hj = dict(r=.35, x=.905, f=1.25, b=-1.2); h = L / 2; B = 1.13
    tk = kurve((-2.4, 1.72), (-2.2, 1.86), (-1.7, 1.985), (-.5, 2.02), (1.2, 2.01), (1.75, 1.93), (2.05, 1.76), (2.3, 1.5))
    def felt(x, y, z):
        w = .925 - .02 * np.clip((.6 - y) / .4, 0, 1) - .22 * np.clip((y - B) / .9, 0, 1) ** 1.7 + .012 * np.exp(-((y - B + .02) / .03) ** 2)
        n = h + .03 - .13 * np.clip(x, 0, 1) ** 2 - .16 * x ** 4 - .42 * np.clip(y - B, 0, 1) ** 1.35 - .10 * np.clip((.75 - y) / .5, 0, 1) ** 2 + .012 * np.exp(-((y - B + .02) / .03) ** 2); b = h + .02 - .06 * x ** 2 - .10 * x ** 4 - .2 * np.clip(y - B, 0, 1) ** 1.6 - .05 * np.clip((.6 - y) / .4, 0, 1)
        f = smax(smax(under(y, tk, z), .25 - y, .08), x - w, .20); return smax(f, smax(z - n, -z - b, .02), .20)
    F = Form(felt, L, W, H, hj); HV = (236, 232, 220)
    def mal(k, x, y, z):
        C = male(x); legg(C, B - y, HV); legg(C, np.abs(y - B + .012) - .013, KROMF); R = 1.66
        if k == 'side':
            for a, b in ((1.30, 1.86), (.22, 1.18), (-.86, .10), (-1.90, -.98)):
                d = smax(np.abs(z - (a + b) / 2) - (b - a) / 2, np.abs(y - (B + .1 + R) / 2) - (R - B - .1) / 2, .09); legg(C, d - .022, KROMF); legg(C, d - .01, LIST); legg(C, d, RUTE)
            for a in (1.24, .16): fuge(C, np.where((y > .4) & (y < 1.74), z - a, 9))
            fuge(C, np.where((y > .4) & (y < 1.74), z + .92, 9)); fuge(C, np.where((z > -.92) & (z < 1.24), np.abs(y - 1.07) - .67, 9)); fuge(C, np.where((z > 1.24) & (z < 1.95) & (y > .75), y - 1.74, 9)); fuge(C, np.where((y > .72) & (y < 1.7), z - 1.93, 9)); legg(C, np.where((z < 1.24) & (z > -2.0), np.abs(y - .98) - .004, 9), (46, 46, 46), 1)
            for i in range(9): legg(C, smax(np.abs(z + 1.35 + i * .06) - .014, np.abs(y - 1.78) - .055, .01), LIST) # luftinntak
        if k in ('foran', 'topp'):
            d = smax(np.abs(x - .40) - .34, np.abs(y - 1.44) - .235, .1); d = np.where(z > .5, d, 9); legg(C, d - .028, KROMF); legg(C, d - .012, LIST); legg(C, d, RUTE)
        if k == 'foran':
            for i in range(5): legg(C, smax(np.abs(y - .70 - i * .045) - .012, x - .36, .015), LIST if i % 2 else KROMF)
        if k in ('bak', 'topp'):
            d = smax(x - .55, np.abs(y - 1.46) - .21, .1); d = np.where(z < -.5, d, 9); legg(C, d - .024, KROMF); legg(C, d - .01, LIST); legg(C, d, RUTE)
        if k == 'bak': fuge(C, np.where((y > .62) & (y < 1.76), x - .66, 9)); fuge(C, np.where(x < .66, np.abs(y - 1.19) - .57, 9)); fuge(C, np.where(x < .66, y - 1.08, 9))
        return C
    X = lambda y, z: F.dybde('side', y, z)[0]; Z = lambda x, y: F.dybde('foran', x, y)[0]; Zb = lambda x, y: F.dybde('bak', x, y)[0]; D = []; zl = Z(.63, .80)
    D += [kule((.63, .80, zl - .01), (.125, .125, .05), *KROM, m=(26, 12)), kule((.63, .80, zl + .01), (.105, .105, .05), *LYKT, m=(26, 12)), kule((.68, 1.0, Z(.68, 1.0)), (.05, .028, .02), *RAV)]
    D += [kule((.76, .84, Zb(.76, .84) + .004), (.05, .105, .03), *KROM, e=.7), kule((.76, .84, Zb(.76, .84) - .006), (.04, .092, .03), *BAK, e=.7)]
    for e, z0, y in ((1, 2.28, .46), (-1, -2.27, .46)):
        xs = np.linspace(0, .9, 18); D += [rør([(x, y, z0 + e * (.045 - .24 * x ** 4)) for x in xs], .055, *KROM, flat=.4), kule((.9, y, z0 + e * -.12), (.03, .054, .06), *KROM, e=.8), kule((.4, y, z0 - e * .08), (.03, .03, .1), *SVART)]
    D += [kule((X(1.0, z) + .018, 1.0, z), (.012, .013, .07), *KROM, e=.6) for z in (1.12, -.72)] + [kule((1.05, 1.36, 1.93), (.045, .1, .02), *KROM, e=.7), rør([(.9, 1.2, 1.85), (1.0, 1.24, 1.9), (1.05, 1.28, 1.92)], .009, *KROM, m=6), kule((X(.78, -1.9) + .002, .8, -1.95), (.006, .055, .055), (.6, .6, .6), (1, 0, .3, .2))]
    D += [rør([(.12, 1.18, Z(.12, 1.18) + .012), (.42, 1.33, Z(.42, 1.33) + .012)], .006, *SVART, m=5)]
    for z in (.95, -.05, -1.05): D += [rør([(x, 2.045 + .01 * (1 - x), z) for x in np.linspace(0, .62, 4)], .014, *KROM, m=6), rør([(.62, 2.05, z), (.68, 1.99, z), (.70, 1.9, z)], .012, *KROM, m=6)] # takstativ
    D += [rør([(x, 2.065, z) for z in np.linspace(-1.15, 1.05, 4)], .012, *KROM, m=6) for x in (.15, .4, .62)]
    return ferdig(F, mal, D, skilt, 'FV 3160', (.62, .66, .02), (.75, -2.0, 1.9, .86, (1.1, .1, -.9), .76))

# ---------- Vår egen front og hekk på de åpne modellene ----------
def stråle(tri, e): # hvor langt ut flaten går i (x, y), forover (e=1) eller bakover (e=-1)
    A, B, C = tri[:, 0], tri[:, 1], tri[:, 2]; d = (B[:, 1] - C[:, 1]) * (A[:, 0] - C[:, 0]) + (C[:, 0] - B[:, 0]) * (A[:, 1] - C[:, 1]); ok = np.abs(d) > 1e-9; A, B, C, d = A[ok], B[ok], C[ok], d[ok]
    def f(x, y):
        u = ((B[:, 1] - C[:, 1]) * (x - C[:, 0]) + (C[:, 0] - B[:, 0]) * (y - C[:, 1])) / d; v = ((C[:, 1] - A[:, 1]) * (x - C[:, 0]) + (A[:, 0] - C[:, 0]) * (y - C[:, 1])) / d; i = (u >= 0) & (v >= 0) & (u + v <= 1); z = (u * A[:, 2] + v * B[:, 2] + (1 - u - v) * C[:, 2])[i] * e; return z.max() * e if len(z) else np.nan
    return f
def felt(f, x, y, e, ut, farge, k, m=(18, 6), rolle='trim'): # plate som følger karosseriet, litt utenfor det. Dybden jevnes så gamle spalter ikke synes
    X = np.linspace(*x, m[0] + 1); Y = np.linspace(*y, m[1] + 1); Z = np.array([[f(a, b) for b in Y] for a in X]) * e; M = np.nanmax(Z, 1); M = np.where(np.isnan(M), np.nanmin(M), M); P = np.polynomial.Polynomial.fit(X, M, 4)(X); fall = np.nanmedian(Z - Z[:, :1], 0); fall = np.linspace(0, np.nan_to_num(fall[-1]), len(Y)); Z = P[:, None] + np.minimum(fall, 0) - min(fall[-1], 0) * 0; Z = Z + np.nanmax(np.nan_to_num(np.array([[f(a, b) for b in Y] for a in X]) * e - Z, nan=-9)) * .6 + ut
    v = np.stack([np.repeat(X[:, None], len(Y), 1), np.repeat(Y[None], len(X), 0), Z * e], -1); n = np.cross(np.gradient(v, axis=1), np.gradient(v, axis=0)); n /= np.linalg.norm(n, axis=-1, keepdims=True); n *= np.sign((n[..., 2:] * e)); kant = v.copy(); kant[..., 2] -= e * .09
    D = [gitter(v, n, (0, 0, 0), farge, k, rolle=rolle)]
    for a, b, nn in ((v[:, 0], kant[:, 0], (0, -1, 0)), (v[:, -1], kant[:, -1], (0, 1, 0)), (v[0], kant[0], (-1, 0, 0)), (v[-1], kant[-1], (1, 0, 0))): q = np.stack([a, b], 1); D.append(gitter(q, np.broadcast_to(np.array(nn, float), q.shape).copy(), (0, 0, 0), farge, k, rolle=rolle))
    return D, lambda x, y_: (x, y_, e * float(np.interp(x, X, [np.interp(y_, Y, r) for r in Z])))
LAKK = ((1, 1, 1), (1, 0, .3, .2))
def ansikt(t, tri):
    F, B = stråle(tri, 1), stråle(tri, -1); D = []
    if t == 'kalv': # gullgrill med loddrette spiler, som et gammelt orgel
        p, z = felt(F, (-.56, .56), (.70, 1.03), 1, .012, *SVART); D += p + [rør([z(x, y) for y in np.linspace(.715, 1.015, 5)], .017, *LAKK, rolle='paint') for x in np.linspace(-.5, .5, 13)]; D += [rør([z(x, y) for x in np.linspace(-.56, .56, 16)], .022, *LAKK, rolle='paint') for y in (.70, 1.03)]
        p, z = felt(B, (-.62, .62), (.82, 1.0), -1, .012, *LAKK, rolle='paint'); D += p + [rør([z(x, .82) for x in np.linspace(-.62, .62, 12)], .014, *KROM)]
    if t == 'noah': # tre kraftige bølger
        p, z = felt(F, (-.58, .58), (.76, 1.22), 1, .012, *SVART); D += p + [rør([z(x, y0 + .022 * np.sin(x * 11.4)) for x in np.linspace(-.55, .55, 40)], .026, *LAKK, rolle='paint') for y0 in (.85, .98, 1.11)]
    if t == 'apostel': # smale lykter i en svart front, og sammenhengende baklys
        p, z = felt(F, (-.80, .80), (.52, .70), 1, .012, *SVART); D += p + [rør([z(s * x, .655) for x in np.linspace(.36, .76, 8)], .017, *LYKT) for s in (1, -1)] + [rør([z(s * x, .60) for x in np.linspace(.36, .76, 8)], .010, *RAV) for s in (1, -1)] + [rør([z(x, y) for x in np.linspace(-.3, .3, 8)], .006, *KROM, m=6) for y in (.57, .61, .65)]
        p, z = felt(B, (-.80, .80), (.62, .80), -1, .012, *SVART); D += p + [rør([z(x, y) for x in np.linspace(-.76, .76, 20)], .016, *BAK) for y in (.68, .74)]
    if t == 'verge':
        p, z = felt(F, (-.42, .42), (.60, .76), 1, .012, *SVART); D += p + [rør([z(x, y) for y in np.linspace(.61, .75, 3)], .007, *KROM, m=6) for x in np.linspace(-.39, .39, 21)] + [rør([z(x, y) for x in np.linspace(-.42, .42, 8)], .011, *KROM, m=6) for y in (.60, .76)]
    return D
EGNE = dict(testament=testament, bobla=bobla, frelsevogn=frelsevogn)
