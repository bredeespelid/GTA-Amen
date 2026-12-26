"""Legger et tredje, svært lett detaljnivå (i2) i figurfilene, til folk på avstand og til lav grafikk.
Bruk: python3 fjern.py <npm> <mappe med .bin>     npm: mappe med node_modules/meshoptimizer"""
import gzip, json, os, struct, subprocess, sys, tempfile, glob
import numpy as np
npm, mappe = sys.argv[1:3]; HER = os.path.dirname(os.path.abspath(__file__)); alle = []
def les(b): n = struct.unpack('<I', b[:4])[0]; return json.loads(b[4:4 + n]), b[4 + n:]
for fil in sorted(glob.glob(mappe + '/*.bin')):
    h, d = les(open(fil, 'rb').read()); g, r = les(gzip.decompress(d[h['geo'][0]:sum(h['geo'])])); T = {k: np.frombuffer(r, t, n, o) for k, (o, n, t) in g['tab'].items() if k != 'i2'}; alle.append((fil, h, d, g, T))
jobb = [dict(pos=(T['pos'] / 300).tolist(), nor=(T['nor'] / 127).tolist(), uv=(T['uv'] / 65535).tolist(), idx=T['i1'].tolist(), mal=380 if os.path.basename(f)[0] == 'h' else 620) for f, h, d, g, T in alle]
with tempfile.TemporaryDirectory() as t: json.dump(jobb, open(f'{t}/a.json', 'w')); subprocess.run(['node', f'{HER}/lod.mjs', npm, f'{t}/a.json', f'{t}/b.json', '1'], check=True); lod = json.load(open(f'{t}/b.json'))
for (fil, h, d, g, T), i2 in zip(alle, lod):
    T['i2'] = np.array(i2, '<u2'); r = b''; tab = {}
    for k, a in T.items(): r += b'\0' * (-len(r) % 4); tab[k] = [len(r), len(a), a.dtype.str]; r += a.tobytes()
    g['tab'] = tab; j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-(len(j) + 4) % 4); geo = gzip.compress(struct.pack('<I', len(j)) + j + r, 9, mtime=0)
    ut, nh = b'', {}
    for k, (o, n) in h.items(): q = geo if k == 'geo' else d[o:o + n]; nh[k] = [len(ut), len(q)]; ut += q
    j = json.dumps(nh).encode(); open(fil, 'wb').write(struct.pack('<I', len(j)) + j + ut); print(os.path.basename(fil), len(T['i1']) // 3, '→', len(i2) // 3)
