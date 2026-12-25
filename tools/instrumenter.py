# Lager musikk/*.mp3 av innspilte lyder fra VSCO 2 Community Edition (CC0, github.com/sgossner/VSCO-2-CE).
# Bruk: python3 instrumenter.py <mappe med stryk/ orgel/ trompet/ horn/ piano/ harpe/> <ut-mappe>. Tonehøyden måles, for navnene bruker ulik oktavtelling.
import sys, os, re, json, subprocess, numpy as np
SR = 32000; IN, UT = sys.argv[1:3]; os.makedirs(UT, exist_ok=True); N = 'C C# D D# E F F# G G# A A# B'.split()
SEK = dict(stryk=6.5, orgel=5, trompet=3.2, horn=4, piano=4, harpe=3); VIL = dict(stryk=range(36, 90, 4), orgel=range(31, 97, 4), trompet=range(55, 86, 5), horn=range(36, 73, 6), piano=range(29, 97, 6), harpe=range(36, 100, 6))
def les(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
def f0(x):
    e = np.abs(x); i = int(np.argmax(e > e.max() * .3)) + SR // 5; y = x[i:i + 8192].astype(float); y = y - y.mean(); n = 2048 * 2; d = np.array([np.sum((y[:n] - y[k:k + n]) ** 2) for k in range(1, 1300)]); c = d * np.arange(1, 1300) / np.cumsum(d)
    lo = SR // 2600; ok = np.where(c[lo:] < .12)[0]; k = lo + (ok[0] if len(ok) else int(np.argmin(c[lo:])))
    while k + 1 < len(c) and c[k + 1] < c[k]: k += 1
    a, b, g = c[k - 1], c[k], c[min(k + 1, len(c) - 1)]; p = k + 1 + (.5 * (a - g) / (a - 2 * b + g) if a - 2 * b + g else 0); return SR / p, float(b)
ut = {}
for g in SEK:
    L = []
    for f in sorted(os.listdir(f'{IN}/{g}')):
        x = les(f'{IN}/{g}/{f}'); hz, feil = f0(x); m = 69 + 12 * np.log2(hz / 440); q = re.search(r'_([A-G]#?)(\d)_', f); p = re.search(r'rr1_(\d{3})', f)
        if p: m0 = 21 + 2 * int(p[1]); m = m0 + (m - m0 if abs(m - m0) < .6 else 0)
        elif q: k = N.index(q[1]); r = min((k + 12 * o for o in range(1, 10)), key=lambda v: abs(v - m)); m = m if abs(m - r) < .6 else None
        elif feil > .2: m = None
        if m is None: print('  hopper over', g, f, round(hz), round(feil, 2)); continue
        L.append((m, f, x))
    ut[g] = []; brukt = set()
    for v in VIL[g]:
        m, f, x = min(L, key=lambda t: abs(t[0] - v))
        if f in brukt or abs(m - v) > 4: continue
        brukt.add(f); e = np.abs(x); i = max(0, int(np.argmax(e > e.max() * .04)) - 60); y = x[i:i + int(SR * SEK[g])].copy(); r = np.sqrt(np.mean(y[:SR * 2] ** 2)); y *= .14 / r; pk = np.abs(y).max(); y *= min(1, .95 / pk); n = SR // 2; y[-n:] *= np.linspace(1, 0, n) ** 2
        navn = f'{g}{round(m)}'; subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '56k', f'{UT}/{navn}.mp3'], input=y.astype(np.float32).tobytes(), check=True); ut[g].append([navn, round(float(m), 2), round(len(y) / SR, 2)])
    print(g, [(a, b) for a, b, _ in ut[g]])
json.dump(ut, open(f'{UT}/index.json', 'w'), separators=(',', ':'))
