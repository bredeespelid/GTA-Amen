"""Bygger figurene i figurer/ av Microsoft Rocketbox (MIT, https://github.com/microsoft/Microsoft-Rocketbox).

Bruk: python3 bygg.py <raw> <tex> <tex2> <npm> <ut> [id ...]
  raw   JSON fra fbx.mjs, én per figur      tex   teksturene som PNG (1024), en mappe per figur
  tex2  hodefarge i 2048 for hovedpersonene  npm   mappe med node_modules/meshoptimizer
Hoder og kropper lages hver for seg. Alle menn har samme skjelett, og alle kvinner, så hode og klær kan byttes fritt.
"""
import gzip, json, os, struct, subprocess, sys, tempfile, numpy as np
from PIL import Image, ImageDraw, ImageFilter
raw, tex, tex2, npm, ut = sys.argv[1:6]; bare = set(sys.argv[6:]); HER = os.path.dirname(os.path.abspath(__file__)); os.makedirs(ut, exist_ok=True)

# ---------- Hva som lages ----------
# hode: (kilde, størrelse, hårtype, skjeggfarge finnes)
HODER = {
    'jonas': ('Male_Adult_06', 1536), 'lydia': ('Female_Adult_08', 1536), 'bodil': ('Business_Female_02', 1024), 'mammon': ('Business_Male_03', 1024), 'verge': ('Male_Adult_14', 512),
    'm1': ('Male_Adult_02', 512), 'm2': ('Male_Adult_16', 512), 'm3': ('Male_Adult_20', 512), 'm4': ('Male_Adult_12', 512), 'm5': ('Business_Male_05', 512), 'm6': ('Business_Male_04', 512), 'm7': ('Male_Adult_03', 512), 'm8': ('Male_Adult_05', 512), 'm9': ('Male_Adult_04', 512), 'm10': ('Male_Adult_10', 512),
    'f1': ('Female_Adult_01', 512), 'f2': ('Female_Adult_02', 512), 'f3': ('Female_Adult_14', 512), 'f4': ('Female_Adult_05', 512), 'f5': ('Female_Adult_17', 512), 'f6': ('Female_Adult_15', 512), 'f7': ('Business_Female_01', 512), 'f8': ('Female_Adult_11', 512), 'f9': ('Female_Adult_07', 512),
}
# kropp: kilde, størrelse, hvor huden kan være bar (a: armer, b: bein, t: bringe), lik: plagg nummer to på overkroppen («inni») finnes ved farge
KROPPER = {
    'mgenser': dict(k='Male_Adult_02', s=1024), 'mhette': dict(k='Male_Adult_20', s=768, bar='a'), 'mjakke': dict(k='Male_Adult_10', s=768), 'mdongeri': dict(k='Male_Adult_12', s=768, inni=(235, 235, 235)), 'mdress': dict(k='Business_Male_02', s=768, inni=(205, 200, 190)),
    'mvest': dict(k='Business_Male_04', s=768, erme=1), 'mtskjorte': dict(k='Male_Adult_16', s=768, bar='a'), 'mkjole': dict(k='Male_Adult_15', s=768), 'mtweed': dict(k='Male_Adult_03', s=512, inni=(95, 25, 35)), 'mvams': dict(k='Male_Adult_05', s=512, erme=1), 'mskjorte': dict(k='Male_Adult_08', s=512, bar='a'),
    'fgenser': dict(k='Female_Adult_02', s=1024, bein='Female_Adult_08'), 'fskjort': dict(k='Female_Adult_02', s=768, bar='b'), 'fhette': dict(k='Female_Adult_12', s=768, bar='bt', bein='Female_Adult_08'), 'fjakke': dict(k='Female_Adult_04', s=768, bar='t', stovel=38), 'fdrakt': dict(k='Business_Female_02', s=768, bar='b', inni=(190, 185, 180), bein='Business_Female_03'), 'fsommer': dict(k='Female_Adult_17', s=768, bar='abt', bein='Female_Adult_02'), 'fdress': dict(k='Business_Female_04', s=512, bar='t'),
    'ftskjorte': dict(k='Female_Adult_17', s=768, bar='at'), 'fcardigan': dict(k='Female_Adult_14', s=512), 'fbluse': dict(k='Female_Adult_15', s=768, bar='bt', stovel=43), 'fskjorte': dict(k='Female_Adult_01', s=512, bar='at'), 'fkjole': dict(k='Female_Adult_11', s=512, bar='bt', stovel=43, kant=64), 'fblazer': dict(k='Business_Female_02', s=512, inni=(190, 185, 180)),
}
MORF = {'blunk': ['AK_09', 'AK_10'], 'smil': ['AK_44', 'AK_45'], 'sur': ['AK_30', 'AK_31'], 'kjeve': ['AK_25'], 'o': ['AA_VI_13'], 'bred': ['AA_VI_11'], 'opp': ['AK_03'], 'ned': ['AK_01', 'AK_02'], 'ytre': ['AK_04', 'AK_05'], 'vid': ['AK_21', 'AK_22'], 'knip': ['AK_19', 'AK_20', 'AK_07', 'AK_08'], 'lepper': ['AA_VI_01']}

# ---------- Skjelett ----------
BEIN = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LEye', 'REye']
for s in 'LR': BEIN += [f'{s}_Clavicle', f'{s}_UpperArm', f'{s}_Forearm', f'{s}_Hand', f'{s}_Finger0', f'{s}_Finger01', f'{s}_Finger1', f'{s}_Finger11', f'{s}_Finger3', f'{s}_Finger31']
for s in 'LR': BEIN += [f'{s}_Thigh', f'{s}_Calf', f'{s}_Foot', f'{s}_Toe0']
NR = {n: i for i, n in enumerate(BEIN)}
def bein(n):
    n = n.replace('Bip01_', '').replace('Bip01', 'Pelvis')
    if n in NR: return NR[n]
    if '_Finger' in n:
        s, f = n.split('_Finger'); return NR[s + '_Finger' + ({'0': '01', '1': '11'}.get(f[0], '31') if len(f) > 1 else {'0': '0', '1': '1'}.get(f, '3'))]
    return NR['Head']

def les(navn):
    d = json.load(open(f'{raw}/{navn}.json')); q = lambda k, n: np.array(d[k], float).reshape(-1, n); kart = np.array([bein(b['name']) for b in d['bones']])
    si, sw = kart[q('si', 4).astype(int)], q('sw', 4); W = np.zeros((len(si), len(BEIN)))
    for i in range(4): np.add.at(W, (np.arange(len(si)), si[:, i]), sw[:, i])
    m = [x.split('_', 1)[1] for x in d['mats']]; ledd = np.zeros((len(BEIN), 3))
    for b in reversed(d['bones']):
        n = b['name'].replace('Bip01_', '')
        if n in NR: ledd[NR[n]] = b['p']
    return dict(p=q('pos', 3), n=q('nor', 3), uv=np.clip(q('uv', 2), 0, 1), W=W, mat=np.array([m[i] for i in d['mat']]), morf=d['morph'], ledd=ledd)

def bilde(navn, t, s=None):
    p = f'{tex}/{navn}/{t}.png'
    if not os.path.exists(p): return None
    im = Image.open(p); return im if s is None or im.size[0] == s else im.resize((s, s), Image.LANCZOS)
arr = lambda im: np.asarray(im.convert('RGB'), float) / 255
lum = lambda a: a @ [.3, .59, .11]
lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
def skriv(a, fil, q=82): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('uint8')).save(f'{ut}/{fil}.webp', quality=q, method=6)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def sløy(a, r): return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)), float) / 255

# ---------- Nett ----------
def pakk(D, del_, felt, meta, fil):
    """Slår sammen like punkter, lager to detaljnivåer og skriver en gzip-fil: lengde, JSON, så tallrekkene."""
    p, n, uv, W = D['p'], D['n'], D['uv'], D['W']; topp = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, topp, 1); w /= w.sum(1, keepdims=True); w8 = np.floor(w * 255 + .5).astype(int); w8[:, 0] += 255 - w8.sum(1)
    M = felt.get('morf'); nk = np.round(n * 40).astype(int)
    key = np.concatenate([np.round(p * 200).astype(int), nk, np.round(uv * 4096).astype(int), del_[:, None]], 1); _, forste, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); idx = inv.reshape(-1, 3); idx = idx[(idx[:, 0] != idx[:, 1]) & (idx[:, 1] != idx[:, 2]) & (idx[:, 0] != idx[:, 2])]
    f = forste; jobb = [dict(pos=(p[f] / 100).ravel().tolist(), nor=n[f].ravel().tolist(), uv=uv[f].ravel().tolist(), idx=idx.ravel().tolist(), mal=int(len(idx) * meta.pop('lod', .33)))]
    with tempfile.TemporaryDirectory() as t: json.dump(jobb, open(f'{t}/a.json', 'w')); subprocess.run(['node', f'{HER}/lod.mjs', npm, f'{t}/a.json', f'{t}/b.json'], check=True); lod = np.array(json.load(open(f'{t}/b.json'))[0])
    R = [('pos', np.round((p[f] - [0, 90, 0]) * 300).astype('<i2')), ('uv', np.round(uv[f] * 65535).astype('<u2')), ('i0', idx.ravel().astype('<u2')), ('i1', lod.astype('<u2')), ('nor', np.round(n[f] * 127).astype('i1')), ('del', del_[f].astype('u1')), ('si', topp[f].astype('u1')), ('sw', w8[f].astype('u1'))]
    if M is not None: R.insert(4, ('morf', np.round(np.stack([m[f] for m in M]) * 1000).clip(-32767, 32767).astype('<i2')))
    b, tab = b'', {}
    for k, a in R: tab[k] = [len(b), int(a.size), a.dtype.str]; b += a.tobytes(); b += b'\0' * (-len(b) % 4)
    h = json.dumps(dict(n=len(f), tab=tab, **meta), separators=(',', ':')).encode(); h += b' ' * (-(len(h) + 4) % 4)
    open(f'{ut}/{fil}.geo', 'wb').write(gzip.compress(struct.pack('<I', len(h)) + h + b, 9, mtime=0)); return len(f), len(idx), len(lod) // 3

def raster(uv, verdi, s):  # maler en verdi per trekant i teksturrommet
    im = Image.new('L', (s, s), 0); d = ImageDraw.Draw(im)
    for t, v in zip(uv.reshape(-1, 3, 2), verdi):
        if v: d.polygon([(a * s, (1 - b) * s) for a, b in t], fill=int(v), outline=int(v))
    return np.asarray(im)

def normal_spek(navn, t, s):  # normal i rødt og grønt, glans i blått
    n, sp = bilde(navn, t + '_normal', s), bilde(navn, t + '_specular', s); a = arr(n) if n else np.full((s, s, 3), .5); a = a.copy(); a[..., 2] = lum(arr(sp)) if sp else .2; return a

# ---------- Hoder ----------
RODBLOND = np.array([[.10, .045, .02], [.42, .235, .10], [.80, .55, .30], [1, .84, .60]])
def rampe(l, R): x = np.clip(l, 0, 1) * (len(R) - 1); i = np.minimum(x.astype(int), len(R) - 2); f = (x - i)[..., None]; return R[i] * (1 - f) + R[i + 1] * f
def haarmaske(a):  # hår: mørkere og mindre rødt enn huden
    l, r = lum(a), a[..., 0] - a[..., 2]; return l, r
def lag_hode(id, src, s):
    D = les(src); h = np.isin(D['mat'], ['head', 'opacity', 'glasses']); f2 = f'{tex2}/{src}.png'
    col = arr((Image.open(f2) if os.path.exists(f2) else bilde(src, 'head_color')).convert('RGB').resize((s, s), Image.LANCZOS)); op = bilde(src, 'opacity_color', 1024 if s > 600 else 512); y, x = np.mgrid[0:s, 0:s] / s
    H = arr(op) if op else None; A = np.asarray(op.convert('RGBA'), float)[..., 3] / 255 if op else None
    p, uv, W, mat = D['p'], D['uv'], D['W'], D['mat']; oye = W[:, NR['LEye']] + W[:, NR['REye']] > .5
    # Hudfargen måles på kinnene, hårfargen i hårkortene.
    kinn = col[int(.33 * s):int(.38 * s), int(.40 * s):int(.44 * s)].reshape(-1, 3); hud = np.median(kinn, 0); hf = (H[A > .7].mean(0) if A is not None and (A > .7).sum() > 200 else col[int(.02 * s):int(.12 * s), int(.2 * s):int(.32 * s)].reshape(-1, 3).mean(0))
    if id == 'jonas':
        f3 = arr(Image.open(f'{tex2}/Male_Adult_05.png').convert('RGB').resize((s, s), Image.LANCZOS)); l = lum(col)
        # Kjedet males bort med huden rett over.
        for yy in range(int(.585 * s), int(.75 * s)):
            col[yy] = col[2 * int(.585 * s) - yy - 1 if 2 * int(.585 * s) - yy - 1 > .44 * s else int(.45 * s)]
        # Hår og bryn: samme lys og skygge, men rødblondt.
        hudl = sm(.30, .46, sløy(l, s / 300)); rund = np.clip(sm(.27, .34, np.abs(x - .5)) + sm(.17, .11, y), 0, 1); mh = np.clip(rund * (1 - sm(.36, .46, y)) * (1 - hudl * sm(.35, .30, np.abs(x - .5)) * .9), 0, 1)
        ore = np.exp(-(((np.abs(x - .5) - .248) / .034) ** 2 + ((y - .35) / .075) ** 2) ** 2); mh *= 1 - ore; mh = np.maximum(mh, sm(.05, .02, np.abs(np.abs(x - .5) - .185)) * sm(.24, .28, y) * sm(.43, .38, y) * sm(.52, .40, l) * .85)
        mork = sm(.47, .33, sløy(l, s / 200)); mh = np.maximum(mh, mork * (1 - ore) * np.maximum(sm(.125, .15, np.abs(x - .5)) * sm(.45, .42, y), sm(.34, .40, np.abs(x - .5)) * sm(.76, .72, y)))
        bryn = np.exp(-(((np.abs(x - .5) - .062) / .042) ** 2 + ((y - .252) / .014) ** 2) ** 2) * sm(.62, .42, l); ny = rampe(np.clip(l * 1.75 + .05, 0, .74), RODBLOND); m = np.clip(np.maximum(mh, bryn * .8), 0, 1)[..., None]; col = col * (1 - m) + ny * m
        # Skjegget hentes fra en figur med samme ansiktsmal, og farges rødblondt.
        bl = lum(f3); lo = sløy(bl, s / 90); X, Y = np.abs(x - .5) / .5, y; ytre = sm(.44, .37, X); linje = np.interp(X, [0, .10, .15, .21, .30, .36, .40], [.368, .370, .398, .428, .402, .345, .318]) + .004 * np.sin(x * 170) + .003 * np.sin(x * 61); under = sm(.565, .50, Y + .22 * X * X); sk = ytre * sm(linje - .016, linje + .026, Y) * under
        munn = np.exp(-((X / .104) ** 2 + ((Y - .408) / .0155) ** 2) ** 2); nese = np.exp(-((X / .13) ** 2 + ((Y - .335) / .030) ** 2) ** 3); sk = np.clip(sk * (1 - munn) * (1 - nese), 0, 1); tet = np.clip(.62 + (bl - lo) * 3.2, 0, 1); beard = rampe(np.clip(.44 + (bl - lo) * 1.9 - .12 * sm(.40, .5, Y), 0, 1), RODBLOND * [.92, .84, .78]); m = (sk * (.55 + .45 * tet))[..., None] * .95; col = col * (1 - m) + beard * m
        H = rampe(np.clip(lum(H) * 1.7 + .04, 0, 1), RODBLOND); hf = H[A > .7].mean(0); meta_sk = sk
    if id == 'lydia':  # brune øyne, litt varmere lepper
        r = np.hypot(x - .262, y - .930); iris = sm(.0205, .0175, r) * sm(.006, .009, r); l = lum(col); col = col * (1 - iris[..., None]) + np.clip(l[..., None] * np.array([.95, .60, .38]), 0, 1) * iris[..., None]; lep = np.exp(-(((x - .5) / .062) ** 2 + ((y - .405) / .02) ** 2) ** 2) * sm(.08, .2, col[..., 0] - col[..., 1]); col = col * (1 - lep[..., None] * .35 * np.array([.15, 1, .7])); ro = np.exp(-(((x - .5) / .075) ** 2 + ((y - .345) / .035) ** 2))[..., None] * .55; g = hud / lum(hud) * lum(col)[..., None]; col = col * (1 - ro) + g * ro
    if id == 'bodil':  # hvitt hår
        l, X = lum(col), np.abs(x - .5); flate = np.where(y < .39, ((X / (.165 + .06 * sm(.22, .33, y))) ** 3 + (np.maximum(0, .39 - y) / .25) ** 3), X / .30 - (y > .5) * 9); m = sm(.93, 1.07, flate) * (y < .60)
        m = np.maximum(m, sm(0, .012, y - .61 - .20 * np.maximum(0, 1 - X / .35)) * (x > .14) * ((x > .335) | (y < .83)))[..., None]
        ore = np.exp(-(((X - .245) / .035) ** 2 + ((y - .36) / .06) ** 2) ** 2)[..., None]; m = m * (1 - ore); hv = np.clip(l * 1.25 + .16, 0, 1)[..., None] * np.array([1, .985, .95]); col = col * (1 - m) + hv * m; lep = np.exp(-(((x - .5) / .07) ** 2 + ((y - .405) / .026) ** 2) ** 2)[..., None]; g = lum(col)[..., None]; col = col * (1 - lep * .45) + (g * [1.15, .92, .9]) * lep * .45; H = np.clip(lum(H) * 1.25 + .16, 0, 1)[..., None] * np.array([1, .985, .95]); hf = H[A > .7].mean(0)
    skriv(col, f'h-{id}', 86 if s > 600 else 80); skriv(normal_spek(src, 'head', min(1024, s) // (1 if s > 1100 else 2 if s > 600 else 1)), f'h-{id}-n', 80)
    if H is not None:
        l = lum(H) / max(.05, lum(hf)) * .5; g = np.stack([l, A, np.zeros_like(l)], -1); skriv(g, f'h-{id}-h', 80)
    # Deler: 0 hud, 1 hårkort og vipper, 2 øyne, 3 halshud (kan klippes under kragen), 4 hår modellert i hodet, 5 briller
    opq = mat == 'opacity'; d = np.where(opq, 1, np.where(mat == 'glasses', 5, np.where(oye, 2, 0)))
    c = p.reshape(-1, 3, 3).mean(1); u = uv.reshape(-1, 3, 2).mean(1); px = col[np.clip(((1 - u[:, 1]) * s).astype(int), 0, s - 1), np.clip((u[:, 0] * s).astype(int), 0, s - 1)]; dist = np.abs(px / max(.05, px.max()) - hud / hud.max()).sum(1); mork = np.linalg.norm(px - hud, axis=1)
    kvinne = src.split('_')[1] == 'Female' or src.startswith('Female'); hals = 147 if kvinne else 156; hudtri = (u[:, 1] > .2) & ((1 - u[:, 1]) > .40) & ((1 - u[:, 1]) < .81); T3 = np.repeat(hudtri & (c[:, 1] < hals), 3) & (d == 0); d[T3] = 3
    # Hår som er modellert i hodet: utenfor ansiktsflaten og nærmere hårfargen enn hudfargen.
    hh = (np.linalg.norm(px - hf, axis=1) < np.linalg.norm(px - hud, axis=1)) & (np.abs(u[:, 0] - .5) + np.maximum(0, .2 - (1 - u[:, 1])) > .12) ; d[np.repeat(hh, 3) & (d == 0)] = 4
    # Forlenget hals under kragen, så det aldri blir hull mellom hode og klær
    sel = np.where((d == 3) | (d == 0))[0]; tri = sel.reshape(-1, 3) if len(sel) % 3 == 0 else np.where(((d == 3) | (d == 0)).reshape(-1, 3).all(1))[0][:, None] * 3 + [0, 1, 2]; kk = {}; ids = np.array([kk.setdefault(tuple(np.round(q * 50).astype(int)), len(kk)) for q in p]); kant = {}
    for t in tri:
        for a, b in ((0, 1), (1, 2), (2, 0)): kant.setdefault(tuple(sorted((ids[t[a]], ids[t[b]]))), []).append((t[a], t[b]))
    alle = {}
    for t in ids[np.where(h & (d != 1) & (d != 5))[0]].reshape(-1, 3):  # kanter mot håret er ikke åpne
        for a, b in ((0, 1), (1, 2), (2, 0)): k_ = tuple(sorted((t[a], t[b]))); alle[k_] = alle.get(k_, 0) + 1
    kant = {k_: e for k_, e in kant.items() if alle.get(k_) == 1}
    ny = []; akse = (D['ledd'][NR['Neck']] + D['ledd'][NR['Spine2']]) / 2
    for e in kant.values():
        if len(e) != 1 or p[list(e[0]), 1].max() > hals + 1.5 or c[e[0][0] // 3, 1] > hals + 2: continue
        a, b = e[0]; ned = []
        for i in (a, b): q = p[i] - akse; r = np.hypot(q[0], q[2]) + 1e-6; ned.append(p[i] + [q[0] / r * 1.6, -6, q[2] / r * 1.6])
        ny += [(b, None), (a, None), (a, ned[0]), (b, None), (a, ned[0]), (b, ned[1])]
    if ny:
        j = np.array([q[0] for q in ny]); P = np.array([p[i] if q is None else q for i, q in ny]); WW = D['W'][j].copy()
        for r, (i, q) in enumerate(ny):
            if q is not None: WW[r] = 0; WW[r, NR['Spine2']] = 1
        E = {k: np.concatenate([D[k][h], v]) for k, v in dict(p=P, n=D['n'][j], uv=uv[j], W=WW).items()}; d2 = np.concatenate([d[h], np.full(len(j), 3)]); opph = np.concatenate([np.where(h)[0], np.where([q is None for _, q in ny], j, -1)])
    else: E = {k: D[k][h] for k in ('p', 'n', 'uv', 'W')}; d2 = d[h]; opph = np.where(h)[0]
    morf = []
    for k, L in MORF.items():
        m = np.zeros((len(p) + 1, 3))
        for q in L:
            key = [z for z in D['morf'] if z.startswith(q)][0]; v = np.array(D['morf'][key], float).reshape(-1, 4)
            if len(v): m[v[:, 0].astype(int)] += v[:, 1:]
        morf.append(m[opph])
    # Skjegg som skall utenpå huden: korte hårstrå i tre lag gir dybde i kanten
    meta = dict(hud=[round(float(v), 4) for v in lin(hud)], haar=[round(float(v), 4) for v in lin(hf)], kvinne=bool(kvinne), kort=H is not None, morf=list(MORF), lod=.42 if s > 600 else .34)
    r = pakk(E, d2, dict(morf=morf), meta, f'h-{id}'); print('hode', id, src, r, 'hud', np.round(hud * 255), 'hår', np.round(np.array(hf) * 255), [int((d2 == i).sum() // 3) for i in range(6)])

# ---------- Kropper ----------
def lag_kropp(id, k, s, bar='', inni=None, erme=0, bein=None, stovel=0, kant=0):
    D = les(k); sel = D['mat'] == 'body'; E = {q: D[q][sel] for q in ('p', 'n', 'uv', 'W')}; col, nor = arr(bilde(k, 'body_color', s)), normal_spek(k, 'body', s // 2); G = lambda W: dict(hand=W[:, [i for n, i in NR.items() if 'Hand' in n or 'Finger' in n]].sum(1), arm=W[:, [NR['L_Forearm'], NR['R_Forearm']]].sum(1), over=W[:, [NR['L_UpperArm'], NR['R_UpperArm']]].sum(1), laar=W[:, [NR['L_Thigh'], NR['R_Thigh']]].sum(1), legg=W[:, [NR['L_Calf'], NR['R_Calf']]].sum(1), fot=W[:, [NR[q] for q in ('L_Foot', 'R_Foot', 'L_Toe0', 'R_Toe0')]].sum(1))
    def klasse(E):  # øyer i teksturen → 12 hånd, 9 arm, 8 overkropp, 10 bein, 11 sko
        t = len(E['p']) // 3; key = np.round(np.concatenate([E['p'] * 50, E['uv'] * 2048], 1)).astype(int); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel().reshape(-1, 3); par = np.arange(inv.max() + 1)
        def rot(a):
            while par[a] != a: par[a] = par[par[a]]; a = par[a]
            return a
        for a, b, c in inv: par[rot(b)] = rot(a); par[rot(c)] = rot(a)
        oy = np.array([rot(a) for a in inv[:, 0]]); g = {q: v.reshape(-1, 3).mean(1) for q, v in G(E['W']).items()}; y = E['p'][:, 1].reshape(-1, 3).mean(1); r = np.zeros(t, int)
        for o in np.unique(oy):
            m = oy == o; v = {q: g[q][m].mean() for q in g}; Y = y[m].mean()
            r[m] = 12 if v['hand'] > .6 else 11 if v['fot'] > .55 or Y < 11 else 10 if v['laar'] + v['legg'] > .55 or (Y < 88 and v['arm'] + v['over'] + v['hand'] < .3) else 9 if v['arm'] + v['over'] + v['hand'] > .6 else 8
        # Overkropp og armer i samme øy: del etter leddene.
        a = (g['arm'] + g['over'] + g['hand'] > .5) & (r == 8); r[a] = 9; h = (g['hand'] > .7) & (r == 9); r[h & np.isin(oy, np.unique(oy[r == 12]))] = 12; b = (r == 10) & (g['fot'] > .75) & (y < 9); r[b] = 11
        if stovel: r[(r == 10) & (y < stovel)] = 11
        return r
    r = klasse(E)
    if bein:  # over- og underdel fra to figurer, samme skjelett
        D2 = les(bein); s2 = D2['mat'] == 'body'; F = {q: D2[q][s2] for q in ('p', 'n', 'uv', 'W')}; r2 = klasse(F); a, b = np.repeat(np.isin(r, [8, 9, 12]), 3), np.repeat(np.isin(r2, [10, 11]), 3); c2, n2 = arr(bilde(bein, 'body_color', s)), normal_spek(bein, 'body', s // 2)
        # Beina legges i egen plass til høyre i en dobbelt så bred tekstur.
        hy = F['p'][:, 1]; F['p'][:, [0, 2]] *= 1 - .06 * sm(82, 90, hy)[:, None]; w = s; U = E['uv'].copy(); U[:, 0] *= .5; V = F['uv'].copy(); V[:, 0] = .5 + V[:, 0] * .5; E = {q: np.concatenate([E[q][a], F[q][b]]) for q in ('p', 'n', 'W')} | {'uv': np.concatenate([U[a], V[b]])}; r = np.concatenate([r[a[::3]], r2[b[::3]]]); col = np.concatenate([col, c2], 1); nor = np.concatenate([nor, n2], 1)
    hS, wS = col.shape[:2]; uv = E['uv']; ras = lambda v: np.asarray(Image.fromarray(raster2(uv, v, wS, hS)))
    def raster2(uv, v, w, h):
        im = Image.new('L', (w, h), 0); dr = ImageDraw.Draw(im)
        for t, q in zip(uv.reshape(-1, 3, 2), v):
            if q: dr.polygon([(a * w, (1 - b) * h) for a, b in t], fill=int(q), outline=int(q))
        return np.asarray(im)
    R = raster2(uv, r, wS, hS)
    for _ in range(26): R = np.where(R == 0, np.asarray(Image.fromarray(R).filter(ImageFilter.MaxFilter(3))), R)  # ut over sømmene, så fargen ikke lyser gjennom
    l = lum(col); hand = np.median(col[R == 12], 0); kr = lambda a: a / (a.sum(-1, keepdims=True) + .03); hudlik = sm(.115, .055, np.abs(kr(col) - kr(hand)).sum(-1)) * sm(.22, .34, l) * sm(1.0, .9, l); hudlik = sløy(hudlik, s / 340)
    bh = np.zeros_like(l); bh[R == 12] = 1
    p3 = E['p'].reshape(-1, 3, 3).mean(1)
    if 'a' in bar: bh = np.maximum(bh, hudlik * (R == 9))
    if 'b' in bar: bh = np.maximum(bh, hudlik * (R == 10))
    if kant: bh = np.maximum(bh, (raster2(uv, 255 * (p3[:, 1] < kant), wS, hS) > 0) * (R == 10))
    if 't' in bar: bh = np.maximum(bh, hudlik * (R == 8) * sløy((raster2(uv, 255 * ((p3[:, 1] > 126) & (np.abs(p3[:, 0]) < 12)), wS, hS) > 0) * 1., s / 200))
    # Masker: rødt ytterplagg, grønt innerplagg (skjorte, slips), blått bukse/skjørt, rødt+blått sko. Ermer på vest regnes som innerplagg.
    topp_ = np.isin(R, [8, 9]) * (1 - bh); inn = np.zeros_like(l)
    if inni is not None: inn = topp_ * sm(.30, .16, np.abs(col - np.array(inni) / 255).sum(-1) / 1.6)
    lukk = lambda m, r: np.asarray(Image.fromarray((np.clip(m, 0, 1) * 255).astype('uint8')).filter(ImageFilter.MaxFilter(r)).filter(ImageFilter.MinFilter(r)).filter(ImageFilter.MinFilter(9)).filter(ImageFilter.MaxFilter(9)), float) / 255
    if k == 'Male_Adult_03': inn = topp_ * lukk(sm(.10, .16, sløy(col[..., 0], 2) - sløy(col[..., 1], 2)), 11) * (R == 8)  # rød genser under tweeden
    if k == 'Male_Adult_12': inn = topp_ * lukk(sm(.05, .01, sløy(col[..., 2], 2) - sløy(col[..., 0], 2)) * sm(.42, .54, sløy(l, 2)), 25) * (R == 8)  # hvit T-skjorte under dongerien
    if k == 'Female_Adult_02': inn = topp_ * sm(.002, .016, sløy(col[..., 2], 3.5) - sløy(col[..., 0], 3.5))  # lyseblå skjorte under genseren
    if erme: inn = topp_ * (R == 9)
    inn = sløy(inn, s / 500); topp_ = np.clip(topp_ - inn, 0, 1); buk, sko = (R == 10) * (1 - bh), (R == 11) * 1.; mk = np.stack([np.maximum(topp_, sko), inn, np.maximum(buk, sko)], -1)
    snitt = lambda m: float(lin(np.array(np.median(l[m > .6]) if (m > .6).any() else .5))); L = [snitt(topp_), snitt(inn), snitt(buk), snitt(sko)]; farge = [np.median(col[m > .6], 0) if (m > .6).any() else np.array([.5] * 3) for m in (topp_, inn, buk, sko)]
    if id == 'mtskjorte':  # trykket på brystet dempes
        m = topp_ * sm(.10, .03, np.abs(np.linspace(0, 1, wS)[None] - .5) - .12) * sm(.62, .66, np.linspace(0, 1, hS)[:, None]); g = sløy(l, s / 60); base = np.median(col[topp_ > .6], 0); col = col * (1 - m[..., None]) + (base * (.25 * g / np.median(l[topp_ > .6]) + .75)[..., None]) * m[..., None]
    skriv(col, f'k-{id}', 80); skriv(nor, f'k-{id}-n', 76); Image.fromarray((mk * 255).astype('uint8')).resize((wS // 3, hS // 3), Image.BILINEAR).save(f'{ut}/k-{id}-m.webp', quality=70, method=6)
    p = E['p']; d = np.repeat(r, 3); kv = k.split('_')[1] == 'Female' or k.startswith('Female'); akse = np.array([0, 0, -5.5 if kv else 0.]); hoy = []
    for a in range(36):  # kragens høyde rundt halsen
        v = np.arctan2(p[:, 0], p[:, 2] - akse[2]); w = np.abs(np.angle(np.exp(1j * (v - a * np.pi / 18)))) < .13; m = w & (np.hypot(p[:, 0], p[:, 2] - akse[2]) < 13) & (d == 8); hoy.append(round(float(p[m, 1].max()), 1) if m.any() else 0)
    meta = dict(hud=[round(float(v), 4) for v in lin(hand)], lys=[round(v, 4) for v in L], farge=[int(round(c[0] * 255)) << 16 | int(round(c[1] * 255)) << 8 | int(round(c[2] * 255)) for c in farge], krage=hoy, kvinne=kv, ledd=np.round(D['ledd'], 2).ravel().tolist())
    q = pakk(E, d, {}, meta, f'k-{id}'); print('kropp', id, k, q, 'krage', min(hoy), max(hoy), ['%06x' % f for f in meta['farge']], [int((r == i).sum()) for i in range(8, 13)])

def samle(fil):
    """Samler nettet og bildene i én fil: lengden på hodet, JSON med [start, lengde], så delene etter hverandre."""
    D = [(n, f'{ut}/{fil}{e}') for n, e in (('geo', '.geo'), ('farge', '.webp'), ('normal', '-n.webp'), ('ekstra', '-h.webp'), ('ekstra', '-m.webp'))]; b, h = b'', {}
    for n, f in D:
        if os.path.exists(f): d = open(f, 'rb').read(); h[n] = [len(b), len(d)]; b += d; os.remove(f)
    j = json.dumps(h, separators=(',', ':')).encode(); open(f'{ut}/{fil}.bin', 'wb').write(struct.pack('<I', len(j)) + j + b)

for i, a in HODER.items():
    if not bare or i in bare: lag_hode(i, *a); samle(f'h-{i}')
for i, a in KROPPER.items():
    if not bare or i in bare: lag_kropp(i, **a); samle(f'k-{i}')
