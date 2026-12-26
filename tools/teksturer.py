# Pakker teksturer fra Poly Haven (CC0): lyshet, og retningen på overflaten i x og y, som gråbilder.
# Bakken og tegl/puss ligger én og én (tre bilder under hverandre). Husene ligger seks og seks i hus1.jpg og hus2.jpg:
# én rad per overflate, med lyshet, x, y og metning ved siden av hverandre. Metningen gjør fugene gråere enn steinen.
# inne.jpg er lagt opp på samme måte, med tolv rader: gulv, møbeltre, lin, fløyel, puss, skinn, stein, damask, gammelt tre, marmor, parkett og rutete ull.
# Bruk: python3 teksturer.py <mappe med navn.d.jpg og navn.n.jpg i 1k> <ut-mappe>
import sys, os, numpy as np
from PIL import Image, ImageFilter
IN, UT = sys.argv[1:3]; N = 512
def jevn(a, r=150): # tar bort store lyse og mørke partier, så gjentakelsen ikke synes
    d = Image.fromarray(a.astype(np.uint8)).resize((N * 2, N * 2), Image.LANCZOS); d = np.asarray(d, float); t = np.asarray(Image.fromarray(np.tile(d, (3, 3)).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), float)[N * 2:N * 4, N * 2:N * 4]; return d, t
def liten(a): return Image.fromarray((np.clip(a, .02, .98) * 255).astype(np.uint8)).resize((N, N), Image.LANCZOS)
def plan(navn, metning=False):
    bilde = Image.open(f'{IN}/{navn}.d.jpg'); d, t = jevn(np.asarray(bilde.convert('L'))); a = d / t; a = (a - a.mean()) / a.std()
    r, g, _ = Image.open(f'{IN}/{navn}.n.jpg').convert('RGB').resize((N, N), Image.LANCZOS).split(); ut = [liten(.5 + a * .13), r, g]
    if metning: c = np.asarray(bilde.convert('RGB'), float); m = (c.max(2) - c.min(2)) / (c.max(2) + 8) * 255; s, _ = jevn(m); s = (s - s.mean()) / max(s.std(), 14); ut.append(liten(.5 + s * .16))
    return ut
for ut, navn in dict(asfalt='asphalt_04', fortau='concrete_pavement', sno='snow_01', tegl='red_brick_03', puss='painted_plaster_wall', gress='sparse_grass').items():
    if not os.path.exists(f'{IN}/{navn}.d.jpg') or os.path.exists(f'{UT}/{ut}.jpg'): continue
    W = Image.new('L', (N, N * 3)); [W.paste(p, (0, i * N)) for i, p in enumerate(plan(navn))]; W.save(f'{UT}/{ut}.jpg', quality=78, optimize=True)
for ut, L in dict(hus1=['brick_wall_10', 'yellow_brick', 'painted_brick', 'grey_plaster', 'weathered_plank_siding', 'concrete_panels'], hus2=['rectangular_facade_tiles', 'roof_slates_02', 'grey_roof_tiles', 'medieval_blocks_03', 'white_sandstone_blocks_02', 'roof_planks']).items():
    if not all(os.path.exists(f'{IN}/{n}.d.jpg') for n in L): continue
    W = Image.new('L', (N * 4, N * len(L))); [W.paste(p, (i * N, j * N)) for j, navn in enumerate(L) for i, p in enumerate(plan(navn, True))]; W.save(f'{UT}/{ut}.jpg', quality=74, optimize=True)
L = ['wood_floor', 'oak_veneer_01', 'rough_linen', 'velour_velvet', 'white_plaster_02', 'brown_leather', 'monastery_stone_floor', 'floral_jacquard', 'fine_grained_wood', 'marble_01', 'herringbone_parquet', 'wool_boucle']
if all(os.path.exists(f'{IN}/{n}.d.jpg') for n in L):
    W = Image.new('L', (N * 4, N * len(L))); [W.paste(p, (i * N, j * N)) for j, navn in enumerate(L) for i, p in enumerate(plan(navn, True))]; W.save(f'{UT}/inne.jpg', quality=66, optimize=True)
