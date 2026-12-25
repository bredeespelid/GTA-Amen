# Bygger bilfilene i biler/ fra åpne modeller. Se biler/KILDER.md.
# python3 -I tools/biler.py <mappe med glb-filer> <ut-mappe> [biltype ...]   (krever numpy, pillow og meshoptimizer)
import sys, os, io, pickle, json, struct, gzip, ctypes as ct
import numpy as np
from PIL import Image, ImageDraw, ImageFont
SRC, UT = sys.argv[1], sys.argv[2]
sys.path[:0] = [p for p in os.environ.get('PYLIB', '').split(':') if p]
import meshoptimizer as mo
from meshoptimizer._loader import lib as mlib
mlib.meshopt_simplifyWithAttributes.argtypes = [ct.c_void_p, ct.c_void_p, ct.c_size_t, ct.c_void_p, ct.c_size_t, ct.c_size_t, ct.c_void_p, ct.c_size_t, ct.c_void_p, ct.c_size_t, ct.c_void_p, ct.c_size_t, ct.c_float, ct.c_uint, ct.c_void_p]; mlib.meshopt_simplifyWithAttributes.restype = ct.c_size_t

# Målene er de samme som i src/cars.js: lengde, bredde, høyde og akselavstand
T = dict(valfart=(4.7, 1.78, 1.46), frelsevogn=(4.5, 1.86, 2.02), testament=(4.8, 1.92, 1.4), bobla=(3.9, 1.6, 1.44), buss=(7.6, 2.2, 2.75), lam=(4.5, 2.02, 1.12), kalv=(5, 2.05, 1.72), apostel=(4.9, 1.96, 1.32), noah=(5.3, 2.14, 2.12), seraf=(4.6, 2.08, 1.08), verge=(4.8, 1.86, 1.48))
# Roller: paint = lakk, trim = resten av utsiden, int = innsiden, glass, mirk = mørk rute uten innside, head/tail/amber = lys, wheel og skip tas ut, plate = skiltet byttes med vårt eget
O = lambda role, **k: dict(role=role, **k)
Z80 = lambda wheel: None
SPEC = {
 'valfart': dict(f='aa0bec', m={0: O('paint'), 1: O('glass'), 2: O('trim'), 3: O('lys'), 4: O('int', mul=1.9), 5: O('plate'), 6: O('wheel'), 7: O('wheel'), 8: O('skip')}, skip='Engine|Hood_inner|Trunkdoor_inner|Trunkdoor_card|pusher', skilt='VF 24077'),
 'verge': dict(f='e2678d', m={0: O('trim'), 1: O('lys'), 2: O('paint'), 3: O('glass'), 4: O('int', mul=1.4), 5: O('wheel'), 6: O('skip'), 7: O('plate')}, skip='Engine|Hood_inner|Trunk_door_inner|gearknob', skilt='KV 11007', ut=.04),
 'noah': dict(f='20f9af', only='Pickup Body|Wheel_E', bare=1, m={22: O('paint', maske=1), 23: O('glass', a=.8), 24: O('lys'), 21: O('wheel')}, skilt='NO 40404', ys=(.62, .72)),
 'kalv': dict(f='20f9af', only='SUV Body|Wheel_E', bare=1, m={34: O('paint', maske=3), 35: O('glass', a=.8), 36: O('lys'), 33: O('wheel')}, wheel='Wheel_E', skilt='GULL 12', snu=1, ys=(.42, .72)),
 'apostel': dict(f='20f9af', only='Coupe Body|Wheel_F', m={5: O('paint', maske=2), 6: O('glass', a=.72), 7: O('lys'), 8: O('wheel')}, skilt='AP 12121', ys=(.36, .62)),
 'buss': dict(f='14fe03', m={0: O('skip'), 1: O('trim', col=(.012, .012, .012), ro=.7), 2: O('trim', col=(.7, .72, .74), ro=.2, me=1), 3: O('wheel'), 4: O('wheel'), 5: O('glass'), 6: O('skip'), 7: O('trim', col=(.3, .33, .35), ro=.3, me=.7), 8: O('trim', col=(.03, .03, .03), ro=.4), 9: O('trim', col=(.03, .03, .032), ro=.7), 10: O('int', col=(.45, .03, .12), ro=.8), 11: O('paint'), 12: O('int', col=(.16, .16, .17), ro=.7), 13: O('trim', col=(.02, .02, .02), ro=.2), 14: O('tail'), 15: O('tail'), 16: O('head'), 17: O('trim', col=(.86, .5, .08), ro=.3), 18: O('trim', col=(.62, .035, .15), ro=.3), 19: O('int', col=(.25, .13, .05), ro=.6)}, skilt='MB 77777', tak=1, fwd=1, ys=(.45, .62)),
 'lam': dict(f='cc', m={0: O('trim', col=(.02, .02, .022), ro=.6), 1: O('glass'), 2: O('trim', col=(.012, .012, .013), ro=.55), 3: O('int', col=(.03, .03, .033), ro=.55), 4: O('int', col=(.02, .02, .02), ro=.8), 5: O('int', col=(.4, .4, .42), ro=.4, me=1), 6: O('int', col=(.5, .1, .16), ro=.5), 7: O('int', col=(.03, .03, .03), ro=.5), 8: O('int', col=(.01, .03, .05), ro=.3), 9: O('plate'), 10: O('trim', col=(.03, .03, .034), ro=.28, me=.8), 11: O('paint'), 12: O('amber'), 13: O('tail'), 14: O('head'), 15: O('trim', col=(.8, .8, .82), ro=.05, me=1), **{i: O('wheel') for i in range(16, 22)}, 28: O('int', col=(.03, .03, .033), ro=.6)}, skip='Engine|Axles|Pedal|Emblem|HoodInterior|HoodUnder|InteriorCage|InteriorRearPanels|InteriorDoor.0[3-6]', skilt='LAM 1', fwd=1, n=30000),
 'seraf': dict(f='090898', m={0: O('trim', col=(.01, .01, .012), ro=.6), 1: O('paint'), 2: O('mirk'), 3: O('head', col=(.5, .58, .66), ro=.06), 4: O('trim', col=(.014, .014, .018), ro=.32, me=.3), 5: O('tail'), 6: O('skip'), 7: O('trim', col=(.75, .77, .8), ro=.08, me=1), 8: O('tail'), 9: O('wheel'), 10: O('wheel')}, skilt='777', fwd=1, n=26000),
}
ROLE = dict(trim=(0, 0, .55, 0), int=(0, 0, .8, 0), head=(0, 1, .08, .2), tail=(0, 1, .12, 0), amber=(0, .25, .12, 0), mirk=(0, 0, .04, .55), lys=(0, 1, .07, 0), glass=(0, 0, .04, .4), paint=(1, 0, .3, .2))
COL = dict(trim=(.03, .03, .03), int=(.04, .04, .04), head=(.95, .95, .9), tail=(.55, .012, .015), amber=(.8, .28, .02), mirk=(.006, .008, .011), lys=(1, 1, 1), glass=(.03, .04, .045), paint=(1, 1, 1))

def les(fil):
    b = open(os.path.join(SRC, fil + '.glb'), 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[20 + n + 8:]
    CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4)
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = np.dtype(CT[a['componentType']]); c = NC[a['type']]; st = v.get('byteStride') or t.itemsize * c; o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        r = np.frombuffer(B, np.uint8, count=st * (a['count'] - 1) + t.itemsize * c, offset=o); r = np.lib.stride_tricks.as_strided(r, (a['count'], t.itemsize * c), (st, 1)).copy().view(t).reshape(a['count'], c)
        return r / np.iinfo(t).max if a.get('normalized') else r
    def img(i):
        v = j['bufferViews'][j['images'][i]['bufferView']]; o = v.get('byteOffset', 0); return Image.open(io.BytesIO(B[o:o + v['byteLength']]))
    def mat(n):
        if 'matrix' in n: return np.array(n['matrix']).reshape(4, 4).T
        M = np.eye(4); x, y, z, w = n.get('rotation', (0, 0, 0, 1)); s = n.get('scale', (1, 1, 1))
        M[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * s; M[:3, 3] = n.get('translation', (0, 0, 0)); return M
    P = []
    def gå(i, M, navn):
        n = j['nodes'][i]; M = M @ mat(n); navn = n.get('name') or navn
        if 'mesh' in n:
            for p in j['meshes'][n['mesh']]['primitives']:
                A = p['attributes']; v = acc(A['POSITION']).astype(float); q = acc(A['NORMAL']).astype(float) if 'NORMAL' in A else None; ix = acc(p['indices']).ravel().astype(np.int64) if 'indices' in p else np.arange(len(v))
                L = M[:3, :3]; v = v @ L.T + M[:3, 3]; N = np.linalg.inv(L); q = q @ N if q is not None else np.zeros_like(v); q /= np.linalg.norm(q, axis=1, keepdims=True) + 1e-12
                if np.linalg.det(L) < 0: ix = ix.reshape(-1, 3)[:, ::-1].ravel()
                uv = acc(A['TEXCOORD_0']).astype(float) if 'TEXCOORD_0' in A else np.zeros((len(v), 2)); P.append(dict(navn=navn, m=p.get('material', -1), v=v, n=q, uv=uv, ix=ix))
        for c in n.get('children', []): gå(c, M, navn)
    for r in j['scenes'][j.get('scene', 0)]['nodes']: gå(r, np.eye(4), '')
    return j, P, img

import re
def orient(P, S, t):
    L, W, H = T[t]; wb = L * .29
    w = np.vstack([p['v'][p['ix']] for p in P if p['role'] == 'wheel']); c = (w.min(0) + w.max(0)) / 2
    # hjørnene: de fire hjulene, og retningen fra dem
    for _ in range(2):
        q = w - c; ang = 0
        d = q[:, [0, 2]]; far = d[np.argmax((d ** 2).sum(1))]
    lo, hi = None, None
    # finn dreiningen som gjør at hjulene ligger i et rektangel (minste areal)
    best = None
    for a in np.radians(np.arange(0, 180, .5)):
        ca, sa = np.cos(a), np.sin(a); x = d[:, 0] * ca - d[:, 1] * sa; z = d[:, 0] * sa + d[:, 1] * ca; ar = np.ptp(x) * np.ptp(z)
        if np.ptp(z) > np.ptp(x) and (best is None or ar < best[0]): best = (ar, a, (x.min() + x.max()) / 2, (z.min() + z.max()) / 2)
    a = best[1]; R = np.array([[np.cos(a), 0, -np.sin(a)], [0, 1, 0], [np.sin(a), 0, np.cos(a)]])
    cc = c + np.array([best[2] * np.cos(a) + best[3] * np.sin(a), 0, -best[2] * np.sin(a) + best[3] * np.cos(a)])
    for p in P: p['v'] = (p['v'] - cc) @ R.T; p['n'] = p['n'] @ R.T
    if 'fwd' in S and abs(np.sin(a)) < .3 and np.cos(a) * S['fwd'] < 0 or 'fwd' not in S and front(P) < 0:
        for p in P: p['v'][:, [0, 2]] *= -1; p['n'][:, [0, 2]] *= -1
    if S.get('snu'):
        for p in P: p['v'][:, [0, 2]] *= -1; p['n'][:, [0, 2]] *= -1
    w = np.vstack([p['v'][p['ix']] for p in P if p['role'] == 'wheel']); F = w[w[:, 2] > 0]; B = w[w[:, 2] < 0]; zf = (F[:, 2].min() + F[:, 2].max()) / 2; zb = (B[:, 2].min() + B[:, 2].max()) / 2
    r = np.ptp(F[:, 1]) / 2; g = w[:, 1].min(); xo = np.abs(w[:, 0]).max()
    sk = np.vstack([p['v'][p['ix']] for p in P if p['role'] in ('paint',)]); al = np.vstack([p['v'][p['ix']] for p in P if p['role'] in ('paint', 'trim', 'lys', 'head', 'tail')])
    hw = np.percentile(np.abs(sk[:, 0]), 99) if S.get('hw') is None else S['hw']; top = np.percentile(sk[:, 1], 99.9) - g
    z0, z1 = np.percentile(al[:, 2], .1), np.percentile(al[:, 2], 99.9); sx = (W / 2 + .03) / hw; sy = H / top; h = L / 2 + .06
    # lengden fordeles slik at hjulbuene forblir runde og resten strekkes like mye
    q = 1.35 * r; Z = [z0, max(zb - q, z0 + .02 * (z1 - z0)), zb + q, zf - q, min(zf + q, z1 - .02 * (z1 - z0)), z1]; bue = (Z[2] - Z[1]) + (Z[4] - Z[3]); k = (2 * h - bue * sy) / (z1 - z0 - bue); ut = [-h]
    for i, s in enumerate([k, sy, k, sy, k]): ut.append(ut[-1] + (Z[i + 1] - Z[i]) * s)
    zm = lambda z: np.interp(z, Z, ut); print(f'  {t}: skala x {sx:.3f} y {sy:.3f} z {k:.3f}  hjul r {r * sy:.3f} x {xo * sx:.3f} foran {zm(zf):.3f} bak {zm(zb):.3f} (fysikk {wb:.3f})')
    for p in P:
        v = p['v']; v[:, 1] = (v[:, 1] - g) * sy; v[:, 0] *= sx; v[:, 2] = zm(v[:, 2]); n = p['n']; n[:, 0] /= sx; n[:, 1] /= sy; n[:, 2] /= k; n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    return dict(r=round(r * sy, 4), x=round(xo * sx, 4), f=round(float(zm(zf)), 4), b=round(float(zm(zb)), 4))
def front(P):
    h = [p['v'][p['ix']][:, 2].mean() for p in P if p['role'] == 'head' or (p['role'] == 'lys' and re.search('head(l|_)', p['navn'], re.I))]
    return np.mean(h) if h else 1

def normaler(p):
    if np.abs(p['n']).sum() > 1: return
    a, b, c = (p['v'][p['ix'][i::3]] for i in range(3)); n = np.cross(b - a, c - a); N = np.zeros_like(p['v'])
    for i in range(3): np.add.at(N, p['ix'][i::3], n)
    p['n'] = N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)

def skilt(tekst):
    I = Image.new('RGBA', (300, 64), (240, 240, 238, 255)); d = ImageDraw.Draw(I); d.rectangle((0, 0, 26, 63), fill=(20, 60, 150, 255)); d.rectangle((0, 0, 299, 63), outline=(30, 30, 30, 255), width=3)
    f = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'; F = ImageFont.truetype(f, 46) if os.path.exists(f) else ImageFont.load_default(46); w = d.textlength(tekst, F); d.text((28 + (270 - w) / 2, 4), tekst, (15, 15, 18, 255), F); d.text((5, 34), 'N', (255, 255, 255, 255), ImageFont.truetype(f, 20) if os.path.exists(f) else None); return I

def hent(t):
    S = SPEC[t]; j, P, img = les(S['f']); Q = []
    if S.get('only'): P = [p for p in P if re.search(S['only'], p['navn'])]
    for p in P:
        o = S['m'].get(p['m'], O('skip' if S.get('bare') else 'trim')); p['o'] = o; p['role'] = o['role']
        if S.get('wheel') and o['role'] != 'skip' and re.search(S['wheel'], p['navn'], re.I): p['role'] = 'wheel'
        elif S.get('skip') and re.search(S['skip'], p['navn']): p['role'] = 'skip'
    P = [p for p in P if p['role'] != 'skip']; hjul = orient(P, S, t); [normaler(p) for p in P]
    M = j.get('materials', []); tex = lambda x: j['textures'][x['index']]['source'] if x else None; pb = lambda m: M[m].get('pbrMetallicRoughness', {})
    brukt = {}
    for p in P:
        if p['role'] in ('wheel', 'plate', 'glass', 'mirk') or 'col' in p['o']: continue
        k = tex(pb(p['m']).get('baseColorTexture'))
        if k is not None: brukt.setdefault(k, [0, p])[0] += len(p['ix']) * (3 if p['role'] in ('trim', 'paint') else 1) if p['role'] != 'lys' else 1
    rekke = sorted(brukt, key=lambda k: -brukt[k][0])
    if rekke: A = Image.new('RGBA', (1536, 1024), (0, 0, 0, 255)); plass = [(0, 0, 1024, 1024), (1024, 0, 512, 512), (1024, 512, 512, 448)]; px, py = 1024, 960
    else: A = Image.new('RGBA', (512, 64), (255, 255, 255, 255)); plass = []; px = py = 0
    A.paste(skilt(S['skilt']), (px, py)); A.paste((255, 255, 255, 255), (px + 310, py, px + 374, py + 64)); W, H = A.size; hvit = ((px + 342) / W, (py + 32) / H); mr = {}
    for k, (x, y, w, h) in zip(rekke, plass):
        I = img(k).convert('RGB').resize((w, h), Image.LANCZOS)
        if brukt[k][1]['o'].get('maske'):
            kn = brukt[k][1]['o']['maske']; a = np.asarray(I).astype(float); mx = a.max(2)
            # hvor bildet har lakkfarge: 0-2 = kanalen lakken har, 3 = grå lakk. Den innbakte skyggen lysnes, for spillet lager sin egen.
            mask = np.clip((mx - 2) / 3, 0, 1) * np.clip((62 - mx) / 14, 0, 1) if kn == 3 else np.clip(((a[:, :, kn] - np.median(a, 2)) / (mx + 1) - .3) / .25, 0, 1) * np.clip((mx - 8) / 8, 0, 1)
            lys = np.clip((mx / np.percentile(mx[mask > .9], 75)) ** (.45 if kn < 3 else .22), .0, 1.06) * 236
            c = a * (1 - mask[..., None]) + lys[..., None] * mask[..., None]; I = Image.fromarray(np.dstack([c, mask * 255]).clip(0, 255).astype(np.uint8), 'RGBA')
        A.paste(I, (x, y))
    print('   bilder', len(rekke), [brukt[k][1]['navn'] for k in rekke])
    pl = []
    for p in P:
        ro = p['role']
        if ro == 'wheel': continue
        if ro == 'plate': pl.append(p['v'][p['ix']]); continue
        ix = p['ix']; v = p['v'][ix]; n = p['n'][ix]; m = pb(p['m']); f = m.get('baseColorFactor', (1, 1, 1, 1)); k = tex(m.get('baseColorTexture')); K = np.array(ROLE[ro], float); C = np.array(COL[ro], float); a = 1.
        uv = np.tile(hvit, (len(v), 1)); Kv = np.tile(K, (len(v), 1))
        if ro == 'glass': a = p['o'].get('a', .5)
        if k in rekke[:3] and 'col' not in p['o'] and ro not in ('glass', 'mirk'):
            x, y, w, h = plass[rekke.index(k)]; u = p['uv'][ix].reshape(-1, 3, 2); u = u - np.floor(u.mean(1, keepdims=True)); u = np.clip(u.reshape(-1, 2), 1.5 / w, 1 - 1.5 / w); uv = (u * (w, h) + (x, y)) / (W, H); C = np.array(f[:3]) if ro not in ('lys', 'paint') else np.ones(3); C = np.clip(C * p['o'].get('mul', 1), 0, 1)
            if ro in ('trim', 'int'):
                Kv[:, 2] = m.get('roughnessFactor', 1); Kv[:, 3] = m.get('metallicFactor', 1); q = tex(m.get('metallicRoughnessTexture'))
                if q is not None:
                    if q not in mr: mr[q] = np.asarray(img(q).convert('RGB').resize((128, 128), Image.BOX)) / 255
                    c = u.reshape(-1, 3, 2).mean(1).repeat(3, 0); c = (c * 127.99).astype(int); Kv[:, 2] *= mr[q][c[:, 1], c[:, 0], 1]; Kv[:, 3] *= mr[q][c[:, 1], c[:, 0], 2]
                elif 'metallicFactor' not in m or 'metallicRoughnessTexture' not in m: Kv[:, 3] = 0; Kv[:, 2] = max(.4, m.get('roughnessFactor', .5))
            if ro == 'lys': # samme bilde har hvite, røde og gule glass: bare forlykter og baklys lyser fullt
                Kv[:, 1] = np.where(np.abs(v[:, 2]) > T[t][0] * .36, .9, .1); C = np.ones(3) * 1.0
        if 'col' in p['o']: C = np.array(p['o']['col'], float)
        if 'ro' in p['o']: Kv[:, 2] = p['o']['ro']
        if 'me' in p['o']: Kv[:, 3] = p['o']['me']
        elif 'col' in p['o'] and ro in ('trim', 'int'): Kv[:, 3] = 0
        flagg = 0 if ro == 'int' else 1
        if ro in ('glass', 'mirk') and S.get('utover'): # ruter der noen flater vender feil vei
            q = v.reshape(-1, 3, 3); g = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); feil = (g * (q.mean(1) - (0, T[t][2] * .55, 0))).sum(1) < 0; v = v.reshape(-1, 3, 3).copy(); nn = n.reshape(-1, 3, 3).copy(); v[feil] = v[feil][:, ::-1]; nn[feil] = nn[feil][:, ::-1]; v = v.reshape(-1, 3); nn = nn.reshape(-1, 3); s_ = np.sign((nn * (v - (0, T[t][2] * .55, 0))).sum(1))[:, None]; n = nn * np.where(s_ == 0, 1, s_)
        Q.append(dict(role=ro, v=v, n=n, uv=uv, c=np.tile([*np.sqrt(np.clip(C, 0, 1)), a], (len(v), 1)), k=Kv, s=np.full((len(v), 1), flagg)))
    for d in biler_egne.ansikt(t, np.vstack([q['v'] for q in Q if q['role'] not in ('int', 'glass')]).reshape(-1, 3, 3)): Q.append(dict(d, uv=np.tile(hvit, (len(d['v']), 1))))
    # vårt eget skilt, foran og bak
    al = np.vstack([q['v'] for q in Q]); L = T[t][0]
    for e in (1, -1):
        s = [q for q in pl if q[:, 2].mean() * e > 0]
        if s: s = np.vstack(s); y = (s[:, 1].min() + s[:, 1].max()) / 2; z = e * np.abs(s[:, 2]).max() + e * S.get('ut', .012)
        else: y = S.get('ys', (.45, .6))[0 if e > 0 else 1]; q = al[(np.abs(al[:, 0]) < .35) & (np.abs(al[:, 1] - y) < .16)]; z = (q[:, 2].max() if e > 0 else q[:, 2].min()) + e * .012
        if t == 'seraf' and e > 0: continue
        w, h = .26, .0555; v = np.array([[-w * e, y - h, z], [w * e, y - h, z], [w * e, y + h, z], [-w * e, y + h, z]])[[0, 1, 2, 0, 2, 3]]; u = np.array([[0, 64], [300, 64], [300, 0], [0, 0]])[[0, 1, 2, 0, 2, 3]] + (px, py)
        Q.append(dict(role='trim', v=v, n=np.tile([0, 0, e], (6, 1)).astype(float), uv=u / (W, H), c=np.ones((6, 4)), k=np.tile([0, .06, .4, 0], (6, 1)), s=np.ones((6, 1))))
    return Q, A, hjul, S.get('n', 22000)

def vev(Q): # slår sammen like hjørner
    a = np.hstack([np.vstack([q[k] for q in Q]) for k in ('v', 'n', 'uv', 'c', 'k', 's')]) + 0.; # + 0. gjør -0 til 0, ellers sprekker bilen på midten
    key = np.round(a * np.array([2000] * 3 + [40] * 3 + [2048] * 2 + [255] * 4 + [60] * 4 + [1])).astype(np.int32)
    _, i, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); return a[i], inv.ravel().astype(np.uint32)
def kutt(a, ix, mål, feil=.02):
    d = np.zeros(len(ix), np.uint32); tri = a[ix].reshape(-1, 3, a.shape[1]); 
    if len(ix) // 3 > mål:
        at = np.ascontiguousarray(np.hstack([a[:, 3:6], a[:, 8:11], a[:, 12:14]]).astype(np.float32)); n = mo.simplify_with_attributes(d, ix, np.ascontiguousarray(a[:, :3].astype(np.float32)), at, np.array([.35] * 3 + [.25] * 3 + [.5] * 2, np.float32), target_index_count=mål * 3, target_error=feil); ix = d[:n].copy()
    ix = ix.reshape(-1, 3); ix = ix[(ix[:, 0] != ix[:, 1]) & (ix[:, 1] != ix[:, 2]) & (ix[:, 0] != ix[:, 2])].ravel(); u, inv = np.unique(ix, return_inverse=True); return a[u], inv.astype(np.uint32)
def grov(a, ix, mål): # når flatene er for oppdelt til å forenkles pent: slå sammen punkter og prøv igjen
    for d in (.004, .008, .015, .025):
        q = np.round(np.hstack([a[:, :3] / d, a[:, 3:6] * 1.4, a[:, 8:11] * 6, a[:, 12:14] * 4])).astype(np.int32); _, f, inv = np.unique(q, axis=0, return_index=True, return_inverse=True); b, i = kutt(a[f], inv.ravel()[ix].astype(np.uint32), mål, .3)
        if len(i) < mål * 3.3: break
    return b, i
def orden(a, ix): # god rekkefølge både for skjermkortet og for pakkingen
    d = np.zeros_like(ix); mo.optimize_vertex_cache(d, ix, vertex_count=len(a)); seen = np.full(len(a), -1); _, f = np.unique(d, return_index=True); o = d[np.sort(f)]; seen[o] = np.arange(len(o)); return a[o], seen[d].astype(np.uint32)
def skriv(deler, meta):
    H = dict(meta, deler=[]); D = []
    for navn, a, ix in deler:
        lo, hi = a[:, :3].min(0), a[:, :3].max(0); p = np.round((a[:, :3] - lo) / (hi - lo) * 16383).astype(np.int32); n = len(a); dl = lambda x: np.diff(x, axis=0, prepend=np.zeros((1, x.shape[1]), x.dtype))
        def bytes16(x): x = x.astype(np.uint16) if x.dtype != np.uint16 else x; b = x.T.copy().view(np.uint8); return b[:, 0::2].tobytes() + b[:, 1::2].tobytes()
        zz = lambda x: ((x << 1) ^ (x >> 31)).astype(np.uint16)
        i = ix.astype(np.int64); top = -1; kode = np.zeros(len(i), np.int64); m = np.maximum.accumulate(np.concatenate([[-1], i[:-1]])); kode = m + 1 - i # avstand til høyeste hjørne så langt
        D += [bytes16(zz(dl(p))), np.round(a[:, 3:6] * 127).astype(np.int8).T.tobytes(), bytes16(zz(dl(np.round(a[:, 6:8] * 16383).astype(np.int32)))), np.round(a[:, 8:12] * 255).clip(0, 255).astype(np.uint8).T.tobytes(), np.round(a[:, 12:16] * 255).clip(0, 255).astype(np.uint8).T.tobytes(), np.round(a[:, 16:17] * 255).astype(np.uint8).T.tobytes(), bytes16(kode.astype(np.uint16)[:, None])]
        assert n < 65536; H['deler'].append(dict(navn=navn, n=n, i=len(ix), lo=[round(float(x), 5) for x in lo], hi=[round(float(x), 5) for x in hi]))
    h = json.dumps(H, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); raw = struct.pack('<I', len(h)) + h + b''.join(D); return gzip.compress(raw, 9, mtime=0)
def lag(t):
    print(t); Q, A, hjul, mål = KODE[t]() if t in KODE else hent(t); ut = [q for q in Q if q['role'] != 'glass']; gl = [q for q in Q if q['role'] == 'glass']
    # høydeprofil midt på og ute på siden, til striper, vinger og pynt
    al = [q for q in Q if q['role'] in ('paint', 'mirk', 'glass', *(['trim'] if t == 'buss' else []))]; tri = np.vstack([q['v'] for q in al]).reshape(-1, 3, 3); g = np.random.default_rng(1).random((24, 3)); g = -np.log(g); g /= g.sum(1, keepdims=True); pk = np.einsum('kc,tcx->tkx', g, tri).reshape(-1, 3); h = T[t][0] / 2; st = np.linspace(-h, h, 41)
    def prof(lo, hi): r = [pk[(np.abs(pk[:, 2] - z) < .09) & (np.abs(pk[:, 0]) >= lo) & (np.abs(pk[:, 0]) < hi)][:, 1] for z in st]; r = np.array([x.max() if len(x) else 0 for x in r]); v = lambda f, r: np.array([f(r[max(0, i - 3):i + 4]) for i in range(41)]); return [round(float(x), 3) for x in np.maximum(r, v(np.min, v(np.max, r)))] # hull i takstriper tettes
    meta = dict(hjul=hjul, topp=prof(0, .25), side=prof(.45, .7)); lys = np.vstack([q['v'][q['k'][:, 1] > .5] for q in Q] + [np.zeros((0, 3))]); lys = lys[lys[:, 2] > h * .7]; meta['lampe'] = round(float(np.median(lys[:, 1])), 3) if len(lys) else None
    a, i = vev(ut); a, i = kutt(a, i, mål); b, k = vev(gl) if gl else (None, None); D = [('kropp', *orden(a, i))]
    if gl: b, k = kutt(b, k, 1400); D.append(('glass', *orden(b, k)))
    g1 = skriv(D, meta)
    # avstandsutgaven: alt i ett, uten innside, med mørke ruter
    F = [q for q in Q if q['role'] != 'int']
    for q in F:
        if q['role'] == 'glass': q['c'] = np.tile([*np.sqrt(COL['mirk']), 1], (len(q['v']), 1)); q['k'] = np.tile(ROLE['mirk'], (len(q['v']), 1)).astype(float)
    # karosseri, lister og lykter forenkles hver for seg, ellers er lyktene og skiltet det første som forsvinner
    def enkel(R, mål):
        if not R: return None
        c, l = vev(R); c, l = kutt(c, l, mål, .2); return (c, l) if len(l) < mål * 4 else grov(c, l, mål)
    lykt = lambda q: q['k'][:, 1].max() > .02; hud = lambda q: q['role'] in ('paint', 'mirk', 'glass') and not lykt(q); G = [g for g in (enkel([q for q in F if hud(q)], 1500), enkel([q for q in F if not hud(q) and not lykt(q)], 700), enkel([q for q in F if lykt(q)], 450)) if g]
    c = np.vstack([g[0] for g in G]); l = np.concatenate([g[1] + sum(len(h[0]) for h in G[:i]) for i, g in enumerate(G)]).astype(np.uint32); g2 = skriv([('kropp', *orden(c, l))], meta)
    def webp(A, q): f = io.BytesIO(); A.save(f, 'webp', quality=q, alpha_quality=80, method=6, exact=True); return f.getvalue()
    b1 = webp(A, 84); l3 = (A.width // 3, A.height // 3); b2 = webp(Image.merge('RGBA', [k.resize(l3, Image.LANCZOS) for k in A.split()]) if A.width > 600 else A, 78) # kanal for kanal, ellers forsvinner fargen der det ikke er lakk
    print(f'   nær {len(i) // 3}+{len(k) // 3 if gl else 0} trekanter {len(g1) // 1024} kB, fjern {len(l) // 3} trekanter {len(g2) // 1024} kB, bilde {len(b1) // 1024}+{len(b2) // 1024} kB', meta['lampe']); return g1, b1, g2, b2
def pakk(navn, deler): # samme oppsett som figurer/: lengde, innholdsliste og så delene
    h, o = {}, 0
    for k, d in deler.items(): h[k] = [o, len(d)]; o += len(d)
    j = json.dumps(h, separators=(',', ':')).encode(); s = f'{UT}/{navn}.bin'; open(s, 'wb').write(struct.pack('<I', len(j)) + j + b''.join(deler.values())); print(s, os.path.getsize(s) // 1024, 'kB')
PAKKER = dict(hverdag=['valfart', 'verge'], stille=['testament', 'bobla'], stor=['frelsevogn', 'buss'], tung=['noah', 'kalv', 'apostel'], super=['lam', 'seraf'])
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import biler_egne
KODE = {k: (lambda f=f: f(skilt)) for k, f in biler_egne.EGNE.items()}
if __name__ == '__main__':
    os.makedirs(UT, exist_ok=True); L = {}
    for navn, typer in PAKKER.items():
        D = {}
        for t in typer:
            if t not in SPEC and t not in KODE: continue
            c = f'{UT}/{t}.mellom'; bygg = not sys.argv[3:] or t in sys.argv[3:] or not os.path.exists(c)
            if bygg: pickle.dump(lag(t), open(c, 'wb'))
            D[t + '.geo'], D[t + '.bilde'], L[t + '.geo'], L[t + '.bilde'] = pickle.load(open(c, 'rb'))
        pakk(navn, D)
    pakk('lett', L)
