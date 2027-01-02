"""Turns the renders (PNGs in GG_TMP) into assets/ringgauntlet/*.webp: the empty board, each lit segment cut out with its light round it, the
coin's sheet, the buttons, the name, the hall, and the lights that are only painted. It writes the place of every segment's picture into
src/screens/ring/board.ts.   python3 pack.py"""
import re
from PIL import Image, ImageFilter
import cv2
from kit import GEM, HERE, RINGS, TMP, math, np, os, sector

APP = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
OUT = os.path.join(APP, 'assets', 'ringgauntlet')
os.makedirs(OUT, exist_ok=True)
total = 0


def save(name, im, q=84):
    global total
    f = os.path.join(OUT, name + '.webp')
    im.save(f, 'WEBP', quality=q, alpha_quality=88, method=6)
    total += os.path.getsize(f)
    print(f'{name:10s} {im.width}x{im.height} {os.path.getsize(f) / 1024:6.1f} KB')


def png(name):
    return Image.open(os.path.join(TMP, name + '.png')).convert('RGBA')


def arr(im):
    return np.asarray(im).astype(np.float32)


def img(a):
    return Image.fromarray(np.clip(a + .5, 0, 255).astype(np.uint8), 'RGBA')


def smaller(im, size):
    a = arr(im) / 255
    a[..., :3] *= a[..., 3:]
    a = cv2.resize(a, size, interpolation=cv2.INTER_AREA)
    a[..., :3] /= np.maximum(a[..., 3:], 1e-4)
    return img(a * 255)


def hexa(c):
    return np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], np.float32)


S = 3                                                       # pixels a unit
off, on = png('board-off'), png('board-on')
assert off.size == (380 * S, 380 * S), off.size
# the lamps' reflections on the dark glass are held down, so that the numbers on it stay easy to read
B = arr(off)
glass = np.zeros((380 * S, 380 * S), np.uint8)
for r0, r1, n in RINGS.values():
    cv2.circle(glass, (190 * S, 190 * S), round((r1 - .9) * S), 255, -1, cv2.LINE_AA)
    cv2.circle(glass, (190 * S, 190 * S), round((r0 + .9) * S), 0, -1, cv2.LINE_AA)
    for a in range(n):
        t = np.radians(360 / n * a)
        cv2.line(glass, tuple(np.round(190 * S + np.array([np.sin(t), -np.cos(t)]) * r0 * S).astype(int).tolist()),
                 tuple(np.round(190 * S + np.array([np.sin(t), -np.cos(t)]) * r1 * S).astype(int).tolist()), 0, round(3.4 * S), cv2.LINE_AA)
for r0, r1, n in RINGS.values():                            # not on the three badges at 12 o'clock
    cv2.circle(glass, (190 * S, round((190 - (r0 + r1) / 2) * S)), 13 * S, 0, -1, cv2.LINE_AA)
glass = (glass.astype(np.float32) / 255)[..., None]
lum = B[..., :3].max(-1, keepdims=True)
held = np.where(lum > 52, 52 + (lum - 52) * .24, lum)
B[..., :3] *= 1 - glass + glass * held / np.maximum(lum, 1)
save('board', img(B), 86)

# the lit segments: the cut glass itself, and its light falling on the gold round it
lines = []
NAME = {'c': 'CIRCLE', 't': 'TRIANGLE', 's': 'SQUARE'}
A = arr(on)
for key in 'cts':
    r0, r1, n = RINGS[key]
    lines.append(f"  {NAME[key]}: [")
    for i in range(n):
        pts = np.array([[190 + x, 190 - y] for x, y in sector(r0 + .9, r1 - .9, 360 / n * i, 360 / n * (i + 1), 2.5)]) * S
        m = np.zeros((380 * S, 380 * S), np.uint8)
        cv2.fillPoly(m, [np.round(pts * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
        m = m.astype(np.float32) / 255
        halo = np.clip(cv2.GaussianBlur(m, (0, 0), 4.2 * S) * .9 + cv2.GaussianBlur(m, (0, 0), 1.3 * S) * .35, 0, 1) * .62 * (1 - m)
        glow = hexa(GEM[key][1])
        al = m + halo
        o = np.zeros_like(A)
        o[..., :3] = (A[..., :3] * m[..., None] + glow * halo[..., None]) / np.maximum(al, 1e-4)[..., None]
        o[..., 3] = al * 255
        pad = 9
        x0, y0 = np.floor(pts.min(0) / S - pad).astype(int)
        x1, y1 = np.ceil(pts.max(0) / S + pad).astype(int)
        x0, y0, x1, y1 = max(0, x0), max(0, y0), min(380, x1), min(380, y1)
        name = f'lit-{key}{i + 1}'
        save(name, img(o[y0 * S:y1 * S, x0 * S:x1 * S]), 82)
        lines.append(f"    {{ pic: require('../../../assets/ringgauntlet/{name}.webp'), box: [{x0}, {y0}, {x1 - x0}, {y1 - y0}] }},")
    lines.append('  ],')
f = os.path.join(APP, 'src', 'screens', 'ring', 'board.ts')
s = open(f).read()
head = 'box: [number, number, number, number] }[]> = {\n'
i = s.index(head) + len(head)
s = s[:i] + '\n'.join(lines) + '\n' + s[s.index('};', i):]
open(f, 'w').write(s)

# the coin: 7 positions across, the signs down (the order of RingCoin.tsx)
sheet = Image.new('RGBA', (7 * 256, 5 * 256))
for row, sign in enumerate(('c', 'blank', 't', 'out', 's')):
    for k in range(7):
        sheet.paste(png(f'coin-{sign}-{k}').resize((256, 256), Image.LANCZOS), (k * 256, row * 256))
save('coin', sheet, 82)

for n in ('play', 'stop'):
    save(n, smaller(png(n), (312, 312)), 84)
logo = png('logo')
save('logo', logo.crop(logo.getbbox()).resize((600, round(600 * (logo.getbbox()[3] - logo.getbbox()[1]) / (logo.getbbox()[2] - logo.getbbox()[0]))), Image.LANCZOS), 86)

# the hall: darker to the sides and behind the buttons, shafts of light from above, a warm light behind the board
h = arr(png('hall').resize((720, 1560), Image.LANCZOS))[..., :3]
yy, xx = np.mgrid[0:1560, 0:720].astype(np.float32)
u, v = (xx - 359.5) / 360, yy / 1560
k = .92 * np.exp(-((u / 1.05) ** 2) * 1.1 - ((v - .40) / .36) ** 2) + .16
k *= 1 - .55 * np.clip((v - .66) / .2, 0, 1)
h = h * 1.25 * k[..., None]
for x, a, w, p in ((-.62, .20, .17, .20), (0, 0, .22, .26), (.62, -.20, .17, .20)):
    d = (u - x - a * (v + .05) * 1.5) / (w * (.35 + 1.5 * v))
    h += np.array([255, 196, 120]) * (np.exp(-d * d * 1.6) * np.clip(1 - v / .74, 0, 1) ** 1.5 * p)[..., None]
h += np.array([255, 160, 60]) * (np.exp(-(u / .8) ** 2 - ((v - .42) / .17) ** 2) * .13)[..., None]
h += np.random.RandomState(1).normal(0, 1.1, h.shape[:2])[..., None]                       # no bands in the dark
bg = Image.fromarray(np.clip(h + .5, 0, 255).astype(np.uint8))
bg.save(os.path.join(OUT, 'bg.webp'), 'WEBP', quality=74, method=6)
total += os.path.getsize(os.path.join(OUT, 'bg.webp'))
print('bg', bg.size, os.path.getsize(os.path.join(OUT, 'bg.webp')) // 1024, 'KB')


# ---- lights that are only painted (white: the app gives them their colour) ----
def white(alpha, color=(255, 255, 255)):
    o = np.zeros((*alpha.shape, 4), np.float32)
    o[..., :3] = color
    o[..., 3] = np.clip(alpha, 0, 1) * 255
    return img(o)


def grid(n):
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    c = (n - 1) / 2
    return np.hypot(x - c, y - c) / c, np.arctan2(y - c, x - c), (x - c) / c, (y - c) / c


r, a, x, y = grid(256)
save('glow', white(np.clip(1 - r, 0, 1) ** 1.9), 80)
save('wave', white(np.exp(-((r - .80) / .045) ** 2) + .45 * np.exp(-((r - .74) / .10) ** 2) * (r < .82)), 80)
r, a, x, y = grid(560)
rnd, b = np.random.RandomState(4), 0
for i in range(18):
    a0, w, p = 2 * np.pi * (i + rnd.uniform(-.2, .2)) / 18, rnd.uniform(.05, .12), rnd.uniform(.5, 1)
    b = b + np.exp(-(np.abs((a - a0 + np.pi) % (2 * np.pi) - np.pi) / w) ** 2) * p
save('rays', white(np.clip(b, 0, 1) * np.clip(1 - r, 0, 1) ** 1.1 * .75, (255, 210, 110)), 78)
r, a, x, y = grid(96)
s = np.exp(-(x / .032) ** 2) * np.clip(1 - np.abs(y), 0, 1) ** 2.2 + np.exp(-(y / .032) ** 2) * np.clip(1 - np.abs(x), 0, 1) ** 2.2
core = np.clip(1 - r * 3.2, 0, 1) ** 1.5
save('spark', white(s + core + .3 * np.clip(1 - r * 1.5, 0, 1) ** 2, (255, 236, 176)), 82)
# a light that runs round the gold rim of the board
r, a, x, y = grid(570)
t = (a / np.pi + 1) / 2
run = np.exp(-((t - .5) / .035) ** 2) + .6 * np.exp(-((((t + .5) % 1) - .5) / .025) ** 2)
save('run', white(np.exp(-((r * 190 - 184.6) / 3.0) ** 2) * run, (255, 244, 205)), 80)
print(f'{total / 1024:.0f} KB together')
