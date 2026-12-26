# Fra form til nett: forenkling, utbretting, vekter, innbrente bilder og pakking. Kalles fra dyr.py.
import gzip, io, json, os, struct
import meshoptimizer as mo, numpy as np, xatlas
from numba import njit, prange
from PIL import Image
from scipy.ndimage import distance_transform_edt
from skimage.measure import marching_cubes
from dyr import BEIN, FAR, BI, NB, MAL, UT, arter, felter, normaler, oyepunkt, skygge, vekter
RES, STRIPE = 512, .9 # øverste tidel av bildet er til øye og horn
PAKKER = dict(gard=['sau', 'gris', 'esel', 'katt', 'maake'], vill=['love', 'sjiraff', 'elefant', 'elg', 'pingvin'])

def tettere(X, info): # hodet får flere trekanter og mer plass i bildet
    Y = X.copy()
    for c, r, f in info.get('tett', []): d = X - np.array(c); q = (d * d).sum(1) / (r * r); Y = Y + d * ((f - 1) * np.exp(-q))[:, None]
    return Y
def forenkle(X, I, n):
    o = np.zeros(len(I), np.uint32); k = mo.simplify(o, np.ascontiguousarray(I, np.uint32), np.ascontiguousarray(X, np.float32), target_index_count=n * 3, target_error=.5); return o[:k].astype(np.int64)
def tett(X, I, *A): u, inv = np.unique(I, return_inverse=True); return (X[u], inv.reshape(I.shape), *[a[u] for a in A])
def form_nett(F, f, info):
    B = f[2]; g = B[f[1][:, 3] > 0]; h = info.get('rute', .006); lo = (g[:, :3] - g[:, 3:]).min(0) - 2 * h; hi = (g[:, :3] + g[:, 3:]).max(0) + 2 * h; lo[0] = 0; lo[1] = -2.5 * h; n = np.ceil((hi - lo) / h).astype(int) + 1; ax = [lo[i] + h * np.arange(n[i]) for i in range(3)]
    # Først grovt, så fint bare der flaten er
    q = 4; gr = np.stack(np.meshgrid(*[a[::q] for a in ax], indexing='ij'), -1); D = felter(gr.reshape(-1, 3), *f, -1, False).reshape(gr.shape[:3]); V = np.repeat(np.repeat(np.repeat(D, q, 0), q, 1), q, 2)[:n[0], :n[1], :n[2]].copy(); N = np.abs(V) < h * q * 2.2 + .03; ix = np.argwhere(N); V[N] = felter(ix * h + lo, *f, info['flate'], False)
    v, t, _, _ = marching_cubes(V, 0.); v = v * h + lo; return v, t.reshape(-1)
@njit(cache=True)
def fyll(uv, T, W, H): # hvilken trekant hver piksel hører til
    R = np.full((H, W), -1); Q = np.zeros((H, W, 3))
    for i in range(len(T)):
        a, b, c = uv[T[i, 0]], uv[T[i, 1]], uv[T[i, 2]]; d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-12: continue
        x0, x1 = min(a[0], b[0], c[0]), max(a[0], b[0], c[0]); y0, y1 = min(a[1], b[1], c[1]), max(a[1], b[1], c[1])
        for y in range(max(0, int(y0 - 1)), min(H, int(y1) + 2)):
            for x in range(max(0, int(x0 - 1)), min(W, int(x1) + 2)):
                px, py = x + .5, y + .5; v = ((px - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (py - a[1])) / d; w = ((b[0] - a[0]) * (py - a[1]) - (px - a[0]) * (b[1] - a[1])) / d; u = 1 - v - w; m = min(u, v, w)
                if m > -.02 or (m > -.35 and R[y, x] < 0 and abs(d) > 4): R[y, x] = i; Q[y, x] = (u, v, w)
    return R, Q
def horn_nett(H, tile): # rør med riller. H: punkter (x, y, z, r). tile: plass i bildet
    P = np.array(H, float); s = np.linspace(0, len(P) - 1, 26); P = np.stack([np.interp(s, range(len(P)), P[:, i]) for i in range(4)], 1); P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4; T = np.gradient(P[:, :3], axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); m = 9; V, N, U, I = [], [], [], []; r0 = np.array([0., 1, 0])
    for i in range(len(P)):
        a = np.cross(T[i], r0); a /= np.linalg.norm(a) + 1e-9; b = np.cross(T[i], a); r0 = -b
        for j in range(m + 1): q = 2 * np.pi * j / m; n = a * np.cos(q) + b * np.sin(q); V.append(P[i, :3] + n * P[i, 3] * (1 + .07 * (i % 2))); N.append(n); U.append([tile[0] + tile[2] * j / m, tile[1] + tile[3] * i / (len(P) - 1)])
    k = m + 1
    for i in range(len(P) - 1):
        for j in range(m): a = i * k + j; I += [a, a + 1, a + k, a + 1, a + k + 1, a + k]
    return np.array(V), np.array(N), np.array(U), np.array(I)
def oye_nett(c, r, ut, tile):
    fr = np.array([0, 1., 0]); a = np.cross(fr, ut); a /= np.linalg.norm(a); b = np.cross(ut, a); V, U, I = [], [], []; m, k = 12, 5
    for i in range(k + 1):
        for j in range(m + 1): t = i / k * 1.75; q = 2 * np.pi * j / m; V.append(ut * np.cos(t) + (a * np.cos(q) + b * np.sin(q)) * np.sin(t)); s = min(t / 1.5, 1) * .47; U.append([tile[0] + tile[2] * (.5 + s * np.cos(q)), tile[1] + tile[3] * (.5 - s * np.sin(q))])
    for i in range(k):
        for j in range(m): p = i * (m + 1) + j; I += ([p, p + m + 1, p + m + 2] if i else []) + [p, p + m + 2, p + 1] if i else [p, p + m + 1, p + m + 2]
    return np.array(V) * r + c, np.array(V), np.array(U), np.array(I)
def bygg(navn):
    F, info = arter()[navn](); f = F.ferdig(); m = info['flate']; X, I = form_nett(F, f, info); print(navn, 'grovt nett', len(I) // 3)
    X, I = tett(X, I); W = tettere(X, info); I = forenkle(W, I, info.get('tri', 2300)); X, I, W = tett(X, I, W); X[X[:, 0] < 1e-5, 0] = 0
    for _ in range(2): X = X - normaler(X, f, m, False, .003) * (np.clip(felter(X, *f, m, False), -.004, .004))[:, None] * (X[:, :1] > 0)
    X[:, 1] = np.maximum(X[:, 1], 0); A = xatlas.Atlas(); A.add_mesh(W.astype(np.float32), I.reshape(-1, 3).astype(np.uint32)); co = xatlas.ChartOptions(); co.max_iterations = 4; co.normal_deviation_weight = info.get('vik', 1.); co.max_cost = info.get('kost', 12.); po = xatlas.PackOptions(); po.resolution = RES; po.padding = 5; po.bruteForce = True; A.generate(co, po)
    vm, ti, uv = A[0]; X = X[vm]; I = ti.reshape(-1).astype(np.int64); k = np.unique(I, return_index=True)[1]; I0 = I; uv = uv * [1, STRIPE]; Wt = tettere(X, info)
    N = normaler(X, f, m, False, .008 * info.get('skala', 1)); N[X[:, 0] == 0, 0] = 0; N /= np.linalg.norm(N, axis=1, keepdims=True); w = vekter(X, *f); print('  punkter', len(X), 'trekanter (halv)', len(I) // 3, 'fliker', A.chart_count, 'utnyttet %.2f' % A.utilization)
    # Bildene regnes ut i dobbel størrelse
    R = RES * 2; tr, Q = fyll(uv * R, I.reshape(-1, 3), R, R); ys, xs = np.where(tr >= 0); T = I.reshape(-1, 3)[tr[ys, xs]]; q = Q[ys, xs][:, :, None]; P0 = (X[T] * q).sum(1); N0 = (N[T] * q).sum(1); N0 /= np.linalg.norm(N0, axis=1, keepdims=True); P = P0.copy(); e = .0016 * info.get('skala', 1); mx = .03 * info.get('skala', 1)
    s = np.zeros(len(P))
    for _ in range(5): d = felter(P, *f, m, True); s = np.clip(s - d * .85, -mx, mx); P = P0 + N0 * s[:, None]
    n = normaler(P, f, m, True, e); n = np.where((n * N0).sum(1, keepdims=True) > .15, n, N0); ao = skygge(P, n, f, info.get('skala', 1)); wp = vekter(P, *f); farge, gl = info['mal'](P, n, wp, ao, F)
    # Tangentene er de samme som three.js regner ut fra uv i shaderen
    a, b, c = X[T[:, 0]], X[T[:, 1]], X[T[:, 2]]; ua, ub, uc = uv[T[:, 0]], uv[T[:, 1]], uv[T[:, 2]]; D = (ub[:, 0] - ua[:, 0]) * (uc[:, 1] - ua[:, 1]) - (uc[:, 0] - ua[:, 0]) * (ub[:, 1] - ua[:, 1]); D = np.where(abs(D) < 1e-12, 1e-12, D)[:, None]
    tu = ((b - a) * (uc[:, 1:] - ua[:, 1:]) - (c - a) * (ub[:, 1:] - ua[:, 1:])) / D; tv = ((c - a) * (ub[:, :1] - ua[:, :1]) - (b - a) * (uc[:, :1] - ua[:, :1])) / D; dot = lambda p, q: (p * q).sum(1); g = lambda t: t - N0 * dot(t, N0)[:, None]; tu, tv = g(tu), g(tv)
    A1, B1, C1 = dot(tu, tu), dot(tu, tv), dot(tv, tv); d2 = np.maximum(A1 * C1 - B1 * B1, 1e-14)[:, None]; gu = (tu * C1[:, None] - tv * B1[:, None]) / d2; gv = (tv * A1[:, None] - tu * B1[:, None]) / d2; l = np.sqrt(np.maximum(dot(gu, gu), dot(gv, gv)))[:, None] + 1e-9; gu /= l; gv /= l # hvilken vei u og v vokser
    A1, B1, C1 = dot(gu, gu), dot(gu, gv), dot(gv, gv); d2 = np.maximum(A1 * C1 - B1 * B1, .08); nu, nv = dot(n, gu), dot(n, gv); z = np.maximum(dot(n, N0), .15); x, y = (nu * C1 - nv * B1) / d2 / z, (nv * A1 - nu * B1) / d2 / z; l = np.sqrt(1 + x * x + y * y); x /= l; y /= l
    K = np.zeros((R, R, 7), np.float32); K[ys, xs] = np.column_stack([np.clip(farge, 0, 1), x * .5 + .5, y * .5 + .5, ao, np.clip(gl, 0, 1)]); ds, ix = distance_transform_edt(tr < 0, return_indices=True); K = np.where((tr < 0)[..., None], K[ix[0], ix[1]], K); u = (1 - np.clip(1 - (ds - 16) / 14, 0, 1))[..., None]; K = K * (1 - u) + K[tr >= 0].mean(0) * u; K[:, :, 3:5][int(R * STRIPE) + 2:] = .5
    # Øyet og hornet i stripa øverst
    y0 = int(R * STRIPE) + 6; t = R - y0 - 6; gy, gx = np.mgrid[0:t, 0:t] / (t - 1) * 2 - 1; r = np.hypot(gx, gy) / .94; iris = np.array(info.get('oye', (.12, .07, .04))); st = np.array(Image.fromarray((np.random.default_rng(3).random((1, 90)) * 255).astype(np.uint8)).resize((360, 1), 3))[0] / 255.; v = ((np.degrees(np.arctan2(gy, gx)) + 360) % 360).astype(int) % 360; c = iris * (.7 + .6 * st[v] * np.clip(r * 1.5, 0, 1))[..., None] * (1.15 - .5 * np.clip(r / .75, 0, 1) ** 4)[..., None]; pu = info.get('pupill', 'rund'); pr = np.hypot(gx / (.40 if pu == 'liggende' else .13 if pu == 'staaende' else .3), gy / (.17 if pu == 'liggende' else .42 if pu == 'staaende' else .3)); sm = lambda a, b, q: np.clip((q - a) / (b - a), 0, 1)[..., None]
    c = c * sm(.85, 1.1, pr) + .012 * (1 - sm(.85, 1.1, pr)); kant = info.get('hvitt', (.09, .06, .05)); c = c * (1 - sm(.74, .82, r)) + np.array(kant) * sm(.74, .82, r); K[y0:y0 + t, 6:6 + t, :3] = c; K[y0:y0 + t, 6:6 + t, 3:] = [.5, .5, 1, 1]; TO = [6 / R, y0 / R, t / R, t / R]; x1 = 6 + t + 12
    gy, gx = np.mgrid[0:t, 0:t] / (t - 1); hc = np.array(info.get('hornfarge', (.42, .34, .25))) * (1.0 - .45 * gy[..., None] ** 2 + .25 * np.sin(gy * 26 * np.pi)[..., None] * (1 - gy[..., None]) + .1 * (np.random.default_rng(5).random((t, t))[..., None] - .5)); K[y0:y0 + t, x1:x1 + t, :3] = np.clip(hc, 0, 1); K[y0:y0 + t, x1:x1 + t, 3:] = [.5, .5, 1, .25]; TH = [x1 / R, y0 / R, t / R, t / R]
    K = K.reshape(RES, 2, RES, 2, 7).mean((1, 3)); K8 = (np.clip(K, 0, 1) * 255 + .5).astype(np.uint8); Image.fromarray(K8[..., :3]).save(f'{UT}/{navn}-farge.png'); Image.fromarray(np.concatenate([K8[..., i] for i in (3, 4, 5, 6)], 0)).save(f'{UT}/{navn}-lag.png')
    # Vektene: fire ben per punkt. Midt på dyret må høyre og venstre være like, så der tar kroppen over for beina.
    B = w[:, :NB].copy(); lem = [i for i, n in enumerate(BEIN) if n[:2] in ('fV', 'bV')]; mf = 1 - np.clip(X[:, 0] / (.05 * info.get('skala', 1)), 0, 1)
    for i in lem: q = B[:, i] * mf; B[:, i] -= q; B[:, BI['bryst'] if BEIN[i][0] == 'f' else BI['rot']] += q
    q = B[:, BI['oreV']] * mf; B[:, BI['oreV']] -= q; B[:, BI['hode']] += q
    lod = [I, forenkle(Wt, I, int(info.get('tri', 2300) * .4)), None]; lod[2] = forenkle(Wt, lod[1], int(info.get('tri', 2300) * .13)); VX, VN, VU, VB, VP = [X], [N], [uv], [B], [w[:, -1]]; antall = len(X)
    def til(V, N, U, I, b): nonlocal antall; VX.append(V); VN.append(N); VU.append(U); q = np.zeros((len(V), NB)); q[:, BI[b]] = 1; VB.append(q); VP.append(np.zeros(len(V))); I = I + antall; antall += len(V); return I
    ek, er = oyepunkt(F, f); ut = normaler(ek[None] + [[er, 0, 0]], f, -1, False, .01)[0]; ut = ut + np.array(info.get('blikk', (.0, .0, .12))); ut /= np.linalg.norm(ut); oi = til(*oye_nett(ek, er, ut, TO), 'hode'); g8 = oye_nett(ek, er, ut, TO); lod = [np.concatenate([l, oi]) for l in lod[:2]] + [lod[2]]
    hi = til(*horn_nett(F.horn, TH), 'hode') if getattr(F, 'horn', None) else np.zeros(0, int); lod.append(hi)
    # Rekkefølgen gjør at tallene pakkes godt
    X, N, U, B, P = map(np.concatenate, (VX, VN, VU, VB, VP)); alle = np.concatenate(lod); u, fi = np.unique(alle, return_index=True); o = u[np.argsort(fi)]; ny = np.zeros(len(X), int); ny[o] = np.arange(len(o)); X, N, U, B, P = X[o], N[o], U[o], B[o], P[o]; lod = [ny[l] for l in lod]
    J = np.argsort(-B, 1)[:, :4]; G = np.take_along_axis(B, J, 1); G /= G.sum(1, keepdims=True); G8 = np.floor(G * 255).astype(int); G8[:, 0] += 255 - G8.sum(1); J[G8 == 0] = 0
    L = np.zeros((NB, 3)); D = F.ledd
    for k in ('rot', 'rygg', 'bryst', 'hals1', 'hals2', 'hode', 'kjeve'): L[BI[k]] = D[k]
    L[BI['oreV']] = D['ore']
    for i, p in enumerate(D['hale']): L[BI['hale%d' % (i + 1)]] = p
    for p in 'fb':
        for i in range(4): L[BI[f'{p}V{i + 1}']] = D[p][i]
    for i, p in enumerate(D.get('snabel', [])): L[BI['s%d' % (i + 1)]] = p
    for i, n in enumerate(BEIN):
        if n[-1] == 'H' or n[1:2] == 'H': L[i] = L[BI[n.replace('H', 'V')]] * [-1, 1, 1]
    en = info.get('enhet', 1); X, L, spiss = X * en, L * en, [v * en for v in D['f'][-1] + D['b'][-1]]; lo, hi2 = X.min(0), X.max(0); zz = lambda v: np.where(v < 0, -2 * v - 1, 2 * v).astype(np.uint32); u16 = lambda a: (a & 255).astype(np.uint8).tobytes() + (a >> 8).astype(np.uint8).tobytes(); de = lambda v: u16(zz(np.diff(v.astype(np.int64), prepend=0)))
    meta = dict(n=len(X), lo=lo.tolist(), hi=hi2.tolist(), i=[len(l) for l in lod], ledd=[round(float(v), 4) for v in L.reshape(-1)], pels=info.get('pels', .02), tane=[round(float(v), 4) for v in spiss], **info.get('meta', {})); hd = json.dumps(meta, separators=(',', ':')).encode(); hd += b' ' * (-len(hd) % 4)
    raa = struct.pack('<I', len(hd)) + hd + b''.join(de(np.round((X[:, i] - lo[i]) / (hi2[i] - lo[i]) * 16383)) for i in range(3)) + b''.join((np.round(N[:, i] * 127).astype(np.int64) & 255).astype(np.uint8).tobytes() for i in range(3)) + b''.join(de(np.round(U[:, i] * 16383)) for i in range(2)) + b''.join(J[:, i].astype(np.uint8).tobytes() for i in range(4)) + b''.join(G8[:, i].astype(np.uint8).tobytes() for i in range(4)) + (np.clip(P, 0, 1) * 255).astype(np.uint8).tobytes() + b''.join(de(l) for l in lod)
    open(f'{UT}/{navn}.geo', 'wb').write(gzip.compress(raa, 9, mtime=0)); print('  ferdig', len(X), 'punkter,', [2 * len(l) // 3 for l in lod], 'trekanter hele dyret,', os.path.getsize(f'{UT}/{navn}.geo') // 1024, 'KB')
def bilde(p, q, k=RES): b = io.BytesIO(); i = Image.open(p); (i if k == RES else i.resize((k, k * i.height // i.width), 3)).save(b, 'WEBP', quality=q, method=6); return b.getvalue()
def fliser(): # det fine strøket som gjentas over hele dyret: pels, ull og hud
    n = 256; r = np.random.default_rng(7); fr = lambda a: np.real(np.fft.ifft2(a)); ky, kx = np.meshgrid(np.fft.fftfreq(n) * n, np.fft.fftfreq(n) * n, indexing='ij'); W = np.fft.fft2(r.random((n, n)) - .5); W2 = np.fft.fft2(r.random((n, n)) - .5); no = lambda a: np.clip((a - a.mean()) / a.std() * .19 + .5, 0, 1)
    pels = no(fr(W * np.exp(-(ky / 9) ** 2 - (kx / 62) ** 2) * (np.hypot(kx, ky) > 3)) + .5 * fr(W2 * np.exp(-(ky / 5) ** 2 - (kx / 26) ** 2) * (np.hypot(kx, ky) > 3)))
    def cel(m, s): p = np.random.default_rng(s).random((m, 2)) * n; yy, xx = np.mgrid[0:n, 0:n]; d = np.stack([np.hypot((xx - a + n / 2) % n - n / 2, (yy - b + n / 2) % n - n / 2) for a, b in p]); d.sort(0); return d
    d = cel(190, 1); q = d[0] + 2.2 * no(fr(W2 * np.exp(-((ky ** 2 + kx ** 2) / 12 ** 2)))) * 4; ull = no(-.55 * d[0] + 1.5 * np.cos(q * .95) + 16 * fr(W * np.exp(-((ky ** 2 + kx ** 2) / 40 ** 2)))); d = cel(420, 2); hud = no(np.minimum(d[1] - d[0], 3.) + 6 * fr(W * np.exp(-((ky ** 2 + kx ** 2) / 14 ** 2))))
    b = io.BytesIO(); Image.fromarray((np.concatenate([pels, ull, hud]) * 255).astype(np.uint8)).save(b, 'WEBP', quality=78, method=6); return b.getvalue()
def pakk():
    os.makedirs(MAL, exist_ok=True); A = arter()
    for p, L in PAKKER.items():
        D = {}
        for n in L:
            if not os.path.exists(f'{UT}/{n}.geo'): print('mangler', n); continue
            _, info = A[n](); D[n + '.geo'] = open(f'{UT}/{n}.geo', 'rb').read(); k = info.get('bilde', RES); D[n + '.farge'] = bilde(f'{UT}/{n}-farge.png', info.get('q', 80), k); D[n + '.lag'] = bilde(f'{UT}/{n}-lag.png', info.get('ql', 74), k)
        if p == 'gard': D['fliser'] = fliser()
        if not D: continue
        h, o = {}, 0
        for k, b in D.items(): h[k] = [o, len(b)]; o += len(b)
        hd = json.dumps(h, separators=(',', ':')).encode(); open(f'{MAL}/{p}.bin', 'wb').write(struct.pack('<I', len(hd)) + hd + b''.join(D.values())); print(p, os.path.getsize(f'{MAL}/{p}.bin') // 1024, 'KB', {k: len(b) // 1024 for k, b in D.items()})
def kjor(a):
    if a[0] == 'bygg': [bygg(n) for n in a[1:] if n != 'pakk']
    if a[0] == 'pakk' or a[-1] == 'pakk': pakk()
