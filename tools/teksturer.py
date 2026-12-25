# Pakker teksturer fra Poly Haven (CC0): lyshet, og retningen på overflaten i x og y, som tre gråbilder under hverandre.
# Bruk: python3 teksturer.py <mappe med navn.d.jpg og navn.n.jpg i 1k> <ut-mappe>
import sys, numpy as np
from PIL import Image, ImageFilter
IN, UT = sys.argv[1:3]; N = 512
for ut, navn in dict(asfalt='asphalt_04', fortau='concrete_pavement', sno='snow_01', tegl='red_brick_03', puss='painted_plaster_wall', gress='sparse_grass').items():
    d = Image.open(f'{IN}/{navn}.d.jpg').convert('L').resize((N * 2, N * 2), Image.LANCZOS); a = np.asarray(d, float); t = np.asarray(Image.fromarray(np.tile(np.asarray(d), (3, 3))).filter(ImageFilter.GaussianBlur(150)), float)[N * 2:N * 4, N * 2:N * 4]
    a = a / t; a = (a - a.mean()) / a.std(); a = np.clip(.5 + a * .13, .02, .98) * 255; L = Image.fromarray(a.astype(np.uint8)).resize((N, N), Image.LANCZOS); n = Image.open(f'{IN}/{navn}.n.jpg').convert('RGB').resize((N, N), Image.LANCZOS); r, g, _ = n.split()
    W = Image.new('L', (N, N * 3)); [W.paste(p, (0, i * N)) for i, p in enumerate((L, r, g))]; W.save(f'{UT}/{ut}.jpg', quality=78, optimize=True)
