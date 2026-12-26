# Lager tekstur/natur.jpg (blader, kvister, bark og blomster, farge øverst og maske under) og tekstur/ute.jpg (seks overflater, samme oppsett som hus1.jpg).
# Alt er satt sammen av enkeltblader og bark fra Poly Haven (CC0). Bruk: python3 natur.py <mappe med dl/ og tx/> <ut-mappe>
import sys, math, random, numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter
from scipy import ndimage
IN, UT = sys.argv[1:3]; random.seed(7); np.random.seed(7); R = random.random
def ark(n, d='Diffuse', a='Alpha'): return np.dstack([np.asarray(Image.open(f'{IN}/dl/{n}{d}.jpg').convert('RGB').resize((1024, 1024))), np.asarray(Image.open(f'{IN}/dl/{n}{a}.png').convert('L').resize((1024, 1024)))])
def bit(A, x, y, tol=100): # klipper ut det sammenhengende bladet som ligger over punktet
    L, n = ndimage.label(ndimage.binary_opening(A[..., 3] > tol, iterations=1)); k = L[y, x]
    if not k: ys, xs = np.nonzero(L); i = np.argmin((ys - y) ** 2 + (xs - x) ** 2); k = L[ys[i], xs[i]]
    m = ndimage.binary_dilation(L == k, iterations=2); ys, xs = np.nonzero(m); b = A.copy(); b[..., 3] = np.where(m, b[..., 3], 0); return Image.fromarray(b[ys.min():ys.max() + 1, xs.min():xs.max() + 1], 'RGBA')
def lys(im, f, g=(1, 1, 1)): a = np.asarray(im).astype(float); a[..., :3] = np.clip(a[..., :3] * f * np.array(g), 0, 255); return Image.fromarray(a.astype(np.uint8), 'RGBA')
def lim(W, im, x, y, lengde, vinkel, f=1, g=(1, 1, 1), smal=1): # festepunktet nederst på bildet i (x, y). vinkel 0: rett opp, med klokka
    s = lengde / im.height; q = lys(im, f, g).resize((max(2, int(im.width * s * smal)), max(2, int(lengde))), Image.LANCZOS); D = int(lengde * 2.3); T = Image.new('RGBA', (D, D)); T.paste(q, (D // 2 - q.width // 2, D // 2 - q.height)); T = T.rotate(-vinkel, Image.BICUBIC); W.alpha_composite(T, (0, 0)) if False else W.paste(Image.alpha_composite(W.crop((int(x) - D // 2, int(y) - D // 2, int(x) - D // 2 + D, int(y) - D // 2 + D)), T), (int(x) - D // 2, int(y) - D // 2))
def strek(W, p, b0, b1, c):
    d = ImageDraw.Draw(W); n = len(p) - 1
    for i in range(n): t = i / n; w = b0 + (b1 - b0) * t; d.line([p[i], p[i + 1]], fill=c, width=max(1, int(round(w)))); d.ellipse([p[i][0] - w / 2, p[i][1] - w / 2, p[i][0] + w / 2, p[i][1] + w / 2], fill=c)
def ny(w, h): return Image.new('RGBA', (w * 2, h * 2))
def tett(W, w, h): # farge under gjennomsiktige piksler, så kantene ikke blir mørke når bildet krympes
    a = np.asarray(W).astype(float); al = a[..., 3:] / 255; c = a[..., :3] * al; w0 = al.copy(); ut = np.zeros_like(c); fyll = np.zeros_like(al)
    for s in (0, 2, 5, 12, 40): q = np.dstack([ndimage.gaussian_filter(c[..., i], s) for i in range(3)]) if s else c; v = ndimage.gaussian_filter(w0[..., 0], s)[..., None] if s else w0; ok = (fyll < 1) & (v > .02); ut = np.where(ok, q / np.maximum(v, 1e-4), ut); fyll = np.where(ok, 1, fyll)
    m = (c.sum((0, 1)) / max(al.sum(), 1)); ut = np.where(fyll < 1, m, ut); return Image.fromarray(np.clip(ut, 0, 255).astype(np.uint8)).resize((w, h), Image.LANCZOS), Image.fromarray(a[..., 3].astype(np.uint8)).resize((w, h), Image.LANCZOS)

F = ark('fir_tree_01.', 'twig_diff', 'twig_alpha'); G1 = [bit(F, *p) for p in [(485, 700), (810, 740), (308, 210), (825, 260)]]
S = ark('shrub_01.'); S[860:, :, 3] = 0; S[680:, 660:, 3] = 0; S[:150, 190:430, 3] = 0; lauv = [bit(S, *p) for p in [(570, 160), (340, 560), (837, 560), (820, 220)]]
T = ark('island_tree_01.', 'leaves_diff', 'leaves_alpha'); busk = [bit(T, *p) for p in [(268, 200), (600, 192), (97, 814), (282, 794), (500, 794)]]
def gran(w=512, h=512): # en hel grangrein sett ovenfra, festet nederst
    W = ny(w, h); X = w; B = 2 * h - 18; H = 2 * h - 40; pts = [(X + math.sin(t * 5) * 6, B - t * H * .93) for t in np.linspace(0, 1, 20)]; strek(W, pts, 15, 4, (70, 52, 36, 255))
    for lag in (0, 1):
        for i in range(17):
            t = .05 + i / 17 * .86 + (0.02 if lag else 0); s = -1 if (i + lag) % 2 else 1; L = (1 - t) ** .75 * w * .95 + 70; f = (.95 if lag == 0 else 1.45) * (.85 + .3 * R()); lim(W, G1[int(R() * 2)], X, B - t * H * .93, L, s * (58 - 14 * t + R() * 10), f, (1.0, 1.12, 1.0), .82)
    lim(W, G1[0], X, B - H * .72, H * .27, 0, 1.5, (1, 1.12, 1)); return W
def klase(w, h, blad, n, L, f, g, form, bark=(74, 56, 42, 255), kvister=9):
    W = ny(w, h); X = w; B = 2 * h - 10; P = []
    for k in range(kvister):
        a = (k / (kvister - 1) - .5) * form; l = (h * 2 - 90) * (.62 + .3 * math.cos(a) + .06 * R()); p = [(X + math.sin(a * t) * l * t, B - math.cos(a * t * .8) * l * t) for t in np.linspace(0, 1, 12)]; strek(W, p, 9, 2, bark); P += [(p[j][0], p[j][1], math.degrees(a * j / 11 * 1.1), j / 11) for j in range(2, 12)]
    P = [P[int(R() * len(P))] for _ in range(n)]; 
    for i, (x, y, a, t) in enumerate(P):
        l = L * (.7 + .5 * R()); v = a + (R() - .5) * 190; x += (R() - .5) * 24; y += (R() - .5) * 24; m = l * 1.05
        x = min(max(x, m), 2 * w - m); y = min(max(y, m), 2 * h - m * .3); lim(W, blad[int(R() * len(blad))], x, y, l, v, f * (.55 + .75 * i / n) * (.88 + .24 * R()), (g[0] * (.92 + .16 * R()), g[1], g[2]))
    return W
def kvist(w=256, h=512): # nakne, tynne bjørkekvister som henger
    W = ny(w, h)
    def gren(x, y, a, L, b, d):
        p = [(x, y)]; n = 14
        for i in range(n): a += (R() - .5) * .16 - a * (.12 if d > 2 else .015); x += math.sin(a) * L / n; y -= math.cos(a) * L / n; p.append((x, y))
        c = int(62 + 24 * R()); strek(W, p, b, max(2.2, b * .4), (c + 14, c - 4, c - 8, 255))
        if d:
            for i in range(3 if d > 1 else 4, n, 2 if d > 1 else 3): s = 1 if (i // (2 if d > 1 else 3)) % 2 else -1; gren(*p[i], a + s * (.42 + .35 * R()), L * (.56 - .024 * i + .1 * R()), max(2.4, b * .55), d - 1)
    gren(w, 2 * h - 6, 0, 2 * h * .92, 9, 3); return W
def palme(w=512, h=192):
    W = ny(w, h); d = ImageDraw.Draw(W); Y = h
    for lag in (0, 1):
        for i in range(74):
            t = .1 + i / 74 * .88; x = t * 2 * w * .95; s = 1 if i % 2 else -1; L = h * (1.0 * math.sin(min(1, t * 1.5 + .18) * math.pi * .5) * (1 - t ** 5 * .75)); a = math.radians(62 - 38 * t + R() * 8); ex = min(x + math.cos(a) * L * 1.1, 2 * w - 6); ey = Y + s * math.sin(a) * L * .95; mx, my = x + (ex - x) * .45, Y + (ey - Y) * .5; q = 5.5 + 3 * (1 - t); c = (.72 if lag == 0 else 1) * (.8 + .4 * R()); col = (int(84 * c), int(118 * c), int(48 * c), 255)
            d.polygon([(x - q * .4, Y), (mx - q, my), (ex, ey), (mx + q, my), (x + q * .8, Y)], fill=col); d.line([(x, Y), (mx, my), (ex, ey)], fill=(int(120 * c), int(150 * c), int(72 * c), 255), width=2)
    strek(W, [(6 + t * 2 * w * .95, Y) for t in np.linspace(0, 1, 30)], 15, 3, (142, 140, 78, 255)); return W
def gress(w=256, h=192):
    A = ark('grass_medium_02.'); b = [bit(A, *p) for p in [(30, 500), (170, 500), (360, 640), (700, 600), (930, 500)]]; W = ny(w, h)
    for i in range(58): x = 2 * w * (.14 + .72 * R()); lim(W, b[int(R() * 5)], x, 2 * h - 2, (2 * h - 20) * (.45 + .5 * R()) * (1 - .5 * abs(x / w - 1)), (x / w - 1) * 38 + (R() - .5) * 30, .75 + .7 * R(), (.86, 1.08, .8), 1.5)
    return W
def blomst(im, w=128): # hvite kronblad som kan farges i spillet, gult i midten
    a = np.asarray(im).astype(float); n = im.width; y, x = np.mgrid[0:im.height, 0:im.width]; r = np.hypot(x - im.width / 2, y - im.height / 2) / (n / 2); L = a[..., 0]; k = (r > .33)[..., None]; hv = np.repeat((L / 255 * .5 + .5)[..., None] * 250, 3, 2); a[..., :3] = np.where(k, hv, a[..., :3] * [1.25, 1.1, .8]); q = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA'); W = ny(w, w); q.thumbnail((w * 2 - 14, w * 2 - 14)); q = q.resize((w * 2 - 14, w * 2 - 14), Image.LANCZOS); W.alpha_composite(q, (7, 7)); return W
def bregne(w=512, h=128): A = ark('fern_02.'); W = ny(w, h); q = bit(A, 390, 400).rotate(-90, expand=True).resize((2 * w - 8, 2 * h - 12), Image.LANCZOS); W.alpha_composite(q, (4, 6)); return W
def bark(n, f=1, g=(1, 1, 1), kontr=1):
    d = np.asarray(Image.open(f'{IN}/tx/{n}.d.jpg').convert('RGB').resize((512, 512), Image.LANCZOS)).astype(float); m = np.dstack([ndimage.gaussian_filter(d[..., i], 60, mode='wrap') for i in range(3)]); d = (d / m - 1) * kontr * m.mean((0, 1)) + m.mean((0, 1)); return Image.fromarray(np.clip(d * f * np.array(g), 0, 255).astype(np.uint8)).resize((256, 256), Image.LANCZOS)
def bjork():
    a = np.asarray(bark('bark_willow_02', 1, (1, 1, 1), .5)).astype(float); L = a.mean(2, keepdims=True); a = 214 + (L - L.mean()) * .75 + np.array([4, 0, -8]); im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).resize((512, 512)); d = ImageDraw.Draw(im)
    for _ in range(150): x, y, l = R() * 512, R() * 512, 10 + R() ** 2 * 90; b = 1 + int(R() * 4); c = int(40 + 70 * R()); [d.ellipse([x + o, y, x + o + l, y + b], fill=(c + 8, c, c - 4)) for o in (-512, 0)]
    for _ in range(9): x, y, l = R() * 512, 40 + R() * 430, 24 + R() * 40; [d.ellipse([x + o + l * a - 7 * q, y + 9 * b - 5 * q, x + o + l * a + 9 * q, y + 9 * b + 4 * q], fill=(48, 43, 41)) for a, b, q in [(R(), R() - .5, .5 + R()) for _ in range(9)] for o in (-512, 0)]
    return im.filter(ImageFilter.GaussianBlur(.8)).resize((256, 256), Image.LANCZOS)
FA = Image.new('RGB', (1024, 1280), (90, 100, 70)); MA = Image.new('L', (1024, 1024), 0)
gz = ark('flower_gazania.'); ur = ark('flower_ursinia.')
for W, x, y, w, h in [(klase(512, 512, lauv, 250, 150, .82, (.80, 1.0, .72), 2.3), 0, 0, 512, 512), (gran(), 512, 0, 512, 512), (kvist(), 0, 512, 256, 512), (klase(256, 256, busk, 300, 84, 1.15, (.92, 1.12, .9), 3.0, kvister=11), 256, 512, 256, 256), (klase(256, 256, lauv, 120, 62, .95, (.95, 1, .7), 1.7, (70, 50, 44, 255), 8), 256, 768, 256, 256), (palme(), 512, 512, 512, 192), (gress(), 512, 704, 256, 192), (blomst(bit(gz, 190, 830)), 768, 704, 128, 128), (blomst(bit(ur, 640, 340)), 896, 704, 128, 128), (bregne(), 512, 896, 512, 128)]:
    c, m = tett(W, w, h); FA.paste(c, (x, y)); MA.paste(m, (x, y))
for i, b in enumerate([bark('pine_bark', .85, (.95, 1, 1.05), 1.1), bark('bark_brown_02', 1.0, (1.06, 1, .95), 1.1), bjork(), bark('palm_tree_bark', .9, (1.05, 1, .9), .8)]): FA.paste(b, (i * 256, 1024))
W = Image.new('RGB', (1024, 2304)); W.paste(FA, (0, 0)); W.paste(Image.merge('RGB', [MA] * 3), (0, 1280)); W.save(f'{UT}/natur.jpg', quality=80, optimize=True)

N = 512
def plan(navn): # som i teksturer.py
    def jevn(a): d = np.asarray(Image.fromarray(a.astype(np.uint8)).resize((N * 2, N * 2), Image.LANCZOS), float); return d, ndimage.gaussian_filter(d, 120, mode='wrap')
    def liten(a): return Image.fromarray((np.clip(a, .02, .98) * 255).astype(np.uint8)).resize((N, N), Image.LANCZOS)
    im = Image.open(f'{IN}/tx/{navn}.d.jpg'); d, t = jevn(np.asarray(im.convert('L'))); a = d / t; a = (a - a.mean()) / a.std(); r, g, _ = Image.open(f'{IN}/tx/{navn}.n.jpg').convert('RGB').resize((N, N), Image.LANCZOS).split(); c = np.asarray(im.convert('RGB'), float); s, _ = jevn((c.max(2) - c.min(2)) / (c.max(2) + 8) * 255); s = (s - s.mean()) / max(s.std(), 14); return [liten(.5 + a * .13), r, g, liten(.5 + s * .16)]
L = ['coast_sand_01', 'weathered_brown_planks', 'rock_face_03', 'cobblestone_floor_08', 'forrest_ground_01', 'hessian_230']; W = Image.new('L', (N * 4, N * len(L)))
for j, n in enumerate(L):
    for i, p in enumerate(plan(n)): W.paste(p, (i * N, j * N))
W.save(f'{UT}/ute.jpg', quality=70, optimize=True)
