"""Turns the renders (PNGs in GG_TMP) into assets/moneycoming/*.webp, and paints what is only light: the mosaic wall with its twinkling tiles,
the lit bulbs round the wheel, the gloss and the winning wedge on it, the shade of the reels.   python3 pack.py [names]"""
import sys
from PIL import Image, ImageEnhance, ImageFilter
import cv2
import math
import os
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
TMP = os.environ.get('GG_TMP', '/tmp/moneycoming-b3d')
OUT = os.path.join(os.path.abspath(os.path.join(HERE, '..', '..', '..', '..')), 'assets', 'moneycoming')
os.makedirs(OUT, exist_ok=True)
HOLE, RING, HUB = 120., 141., 31.
ONLY = set(sys.argv[1:])
total = 0


def save(name, im, q=84, a=88):
    global total
    f = os.path.join(OUT, name + '.webp')
    im.save(f, 'WEBP', quality=q, alpha_quality=a, method=6)
    total += os.path.getsize(f)
    print(f'{name:10s} {im.width}x{im.height} {os.path.getsize(f) / 1024:6.1f} KB')


def png(name):
    return Image.open(os.path.join(TMP, name + '.png')).convert('RGBA')


def smaller(im, size):
    a = np.asarray(im).astype(np.float32) / 255
    a = a.copy()
    a[..., :3] *= a[..., 3:]
    a = cv2.resize(a, size, interpolation=cv2.INTER_AREA)
    a[..., :3] /= np.maximum(a[..., 3:], 1e-4)
    return Image.fromarray(np.clip(a * 255 + .5, 0, 255).astype(np.uint8), 'RGBA')


def livelier(im, colour=1.12, light=1.06, contrast=1.04):
    """A little more colour and light, the alpha as it is."""
    a = im.getchannel('A')
    c = ImageEnhance.Contrast(ImageEnhance.Brightness(ImageEnhance.Color(im.convert('RGB')).enhance(colour)).enhance(light)).enhance(contrast)
    c.putalpha(a)
    return c


def render(name, w, h, k, out=None, q=84, **up):
    """A render of w x h units at k pixels a unit."""
    if ONLY and (out or name) not in ONLY:
        return
    im = png(name)
    size = (round(w * k), round(h * k))
    if im.size != size:
        im = smaller(im, size)
    save(out or name, livelier(im, **up), q)


def painted(name):
    return not ONLY or name in ONLY


def white(a, colour=(255, 255, 255)):
    """An alpha map (0 to 1) as a picture of one colour."""
    h, w = a.shape
    o = np.zeros((h, w, 4), np.uint8)
    o[..., :3] = colour
    o[..., 3] = np.clip(a * 255 + .5, 0, 255)
    return Image.fromarray(o, 'RGBA')


# ---- the renders
render('top', 412, 336, 2.6, q=82)
render('disc', 244, 244, 3, q=84, colour=1.22, light=1.10, contrast=1.06)
render('hub', 72, 72, 3)
render('hand', 60, 66, 3)
if painted('logo'):
    # the outlines of the letters have a few needles at the sharp corners of the M: what is thinner than 9 pixels goes
    im = livelier(smaller(png('logo'), (990, 216)))
    a = np.asarray(im.getchannel('A'))
    im.putalpha(Image.fromarray(np.minimum(a, cv2.morphologyEx(a, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))))))
    save('logo', im)
for n in (2, 3, 5, 8, 20):
    render(f'x{n}', 150, 90, 2.6)
render('panel', 412, 92, 2.6, q=80)
render('drums', 370, 102, 2.2, q=80)
render('frame', 412, 132, 2.6, q=82)
for n in ('1', '5', '10', '0', '00'):
    render('n' + n, 88, 62, 2.6, q=82, colour=1.10)
for n in ('2x', '5x', '10x', 'respin', 'wheel'):
    render('b' + n, 84, 62, 2.6, q=82, colour=1.12)
render('arrow', 76, 76, 2.6)
for n in ('bet', 'auto', 'auto-on', 'turbo', 'turbo-on'):
    render(n, 56, 56, 3, 'btn-' + n)
for n in ('spin', 'stop'):
    if painted(n):
        im = livelier(smaller(png(n), (300, 315)))
        # the gleam of the lamp on the glass: a soft crescent under the upper edge
        y, x = np.mgrid[0:315, 0:300].astype(np.float32)
        u, v = (x - 150) / 91, (y - 101) / 50
        d = np.sqrt(u * u + v * v)
        a = np.clip((1 - d) / .10, 0, 1) * np.clip(1 - (v + 1) / 1.45, 0, 1) ** 1.5 * .62
        im.alpha_composite(white(cv2.GaussianBlur(a, (0, 0), 1.6)))
        save(n, im)
if painted('coin'):
    save('coin', livelier(smaller(png('coin'), (100, 100)), 1.1, 1.10), 84)

# ---- the wall: old rose and ruby glass tiles, each a little different, darker to the edges
T, COLS, ROWS = 27, 20, 46                                  # a tile's size in pixels, tiles across and down
W, H = T * COLS, T * ROWS
rng = np.random.default_rng(7)
if painted('wall') or painted('lights-a') or painted('lights-b'):
    tone = .55 + .45 * rng.random((ROWS, COLS))
    wall = np.zeros((H, W, 3), np.float32)
    y, x = np.mgrid[0:T, 0:T].astype(np.float32) / (T - 1)
    edge = np.clip(np.minimum(np.minimum(x, 1 - x), np.minimum(y, 1 - y)) / .10, 0, 1)
    face = (.80 + .34 * (1 - y) * (1 - .4 * x)) * (.30 + .70 * edge)
    bevel = np.clip(1 - y / .16, 0, 1) * .30 + np.clip(1 - x / .14, 0, 1) * .12
    a, b = np.array([86, 14, 10], np.float32), np.array([168, 34, 20], np.float32)
    for r in range(ROWS):
        for c in range(COLS):
            m = tone[r, c]
            col = a * (1 - m) + b * m
            wall[r * T:(r + 1) * T, c * T:(c + 1) * T] = col * face[..., None] + np.array([255, 150, 90]) * (bevel * m * .5)[..., None]
    Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
    glow = np.exp(-(((X - W / 2) / (W * .62)) ** 2 + ((Y - H * .36) / (H * .36)) ** 2))
    wall *= (.34 + .92 * glow)[..., None]
    wall += (glow ** 2)[..., None] * np.array([34, 9, 2])
    if painted('wall'):
        save('wall', Image.fromarray(np.clip(wall, 0, 255).astype(np.uint8)), 76)
    for name, seed in (('lights-a', 3), ('lights-b', 11)):
        if not painted(name):
            continue
        r2 = np.random.default_rng(seed)
        lit = np.zeros((H, W), np.float32)
        for _ in range(46):
            r, c = r2.integers(0, ROWS), r2.integers(0, COLS)
            k = .35 + .65 * r2.random()
            lit[r * T + 2:(r + 1) * T - 2, c * T + 2:(c + 1) * T - 2] = k * (.55 + .45 * (1 - y[2:-2, 2:-2]))
        soft = cv2.GaussianBlur(lit, (0, 0), 9) * .9 + lit * .78
        save(name, white(np.clip(soft, 0, 1) * .62, (255, 186, 120)), 70, 70)

# ---- the lit bulbs: two pictures that take turns. 300 x 300 units round the wheel's middle
K = 2
if painted('bulbs-a') or painted('bulbs-b'):
    S = 300 * K
    y, x = np.mgrid[0:S, 0:S].astype(np.float32)
    for name, first in (('bulbs-a', 0), ('bulbs-b', 1)):
        o = np.zeros((S, S, 4), np.float32)
        for i in range(first, 24, 2):
            t = math.radians(i * 15 + 7.5)
            r = (HOLE + RING) / 2 + .1
            cx, cy = S / 2 + r * K * math.sin(t), S / 2 - r * K * math.cos(t)
            d = np.hypot(x - cx, y - cy) / K
            core = np.clip((4.3 - d) / .8, 0, 1)
            halo = np.exp(-(d / 6.4) ** 2) * .85 + np.exp(-(d / 13.) ** 2) * .28
            al = np.maximum(core, halo)
            col = np.stack([np.full_like(d, 255), 214 + 41 * np.clip(1 - d / 5, 0, 1), 110 + 120 * np.clip(1 - d / 4.4, 0, 1)], -1)
            keep = al > o[..., 3]
            o[..., :3][keep] = col[keep]
            o[..., 3] = np.maximum(o[..., 3], al)
        o[..., 3] *= 255
        save(name, Image.fromarray(np.clip(o, 0, 255).astype(np.uint8), 'RGBA'), 76, 80)

# ---- what lies still over the turning disc (244 units): the shadow of its ring, a soft light from above
if painted('gloss'):
    S = 244 * 2
    y, x = np.mgrid[0:S, 0:S].astype(np.float32)
    u, v = (x - S / 2) / 2, (y - S / 2) / 2
    d = np.hypot(u, v)
    inside = np.clip((121 - d) / .8, 0, 1)
    dark = (np.clip((np.hypot(u, v - 7) - 100) / 22, 0, 1) ** 1.6 * .62 + np.clip((HUB + 15 - np.hypot(u, v - 2)) / 12, 0, 1) * .42) * inside
    light = np.exp(-((u + 30) / 78) ** 2 - ((v + 78) / 42) ** 2) * .26 * inside
    a = np.clip(dark + light, 0, 1)
    o = np.zeros((S, S, 4), np.float32)
    o[..., :3] = (255 * light / np.maximum(a, 1e-4))[..., None]
    o[..., 3] = a * 255
    save('gloss', Image.fromarray(np.clip(o, 0, 255).astype(np.uint8), 'RGBA'), 76, 82)

# ---- the wedge that won: it lies on the disc and turns with it (244 units, the wedge at the top)
if painted('wedge'):
    S = 244 * 2
    y, x = np.mgrid[0:S, 0:S].astype(np.float32)
    u, v = (x - S / 2) / 2, (S / 2 - y) / 2
    d, t = np.hypot(u, v), np.degrees(np.arctan2(u, v))
    side = np.minimum(t + 9, 9 - t) * np.pi / 180 * d                      # how far in from its two long sides
    body = np.clip(side / 1.2, 0, 1) * np.clip((d - HUB - 9) / 1.2, 0, 1) * np.clip((115 - d) / 1.2, 0, 1)
    rim = body * np.clip(1 - side / 5.5, 0, 1) * .95
    out = np.exp(-np.maximum(0, -side) / 4.5) * (d > HUB + 5) * (d < 117) * (np.abs(t) < 30) * .7
    a = np.maximum(body * .34 + rim * .7, np.where(side < 0, out, 0))
    save('wedge', white(cv2.GaussianBlur(a.astype(np.float32), (0, 0), 1.2), (255, 244, 176)), 76, 82)

# ---- the shade of the reels: the drums curve away at the top and the foot of the window (370 x 102 units)
if painted('shade'):
    h = 204
    v = np.abs(np.linspace(-1, 1, h, dtype=np.float32))
    a = np.clip((v - .30) / .70, 0, 1) ** 1.7 * .86
    save('shade', white(np.repeat(a[:, None], 24, 1), (0, 8, 2)), 80, 90)

# ---- the light on the line that won (370 x 80 units), behind the figures
if painted('band'):
    h, w = 120, 372
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    v = (y - (h - 1) / 2) / (h / 2)
    a = np.where(np.abs(v) < .62, .10 + .55 * (np.abs(v) / .62) ** 5, 0) + np.exp(-((np.abs(v) - .64) / .05) ** 2) * .95 + np.exp(-((np.abs(v) - .64) / .17) ** 2) * .30
    a *= np.clip(np.minimum(x, w - 1 - x) / 10, 0, 1)
    save('band', white(a, (255, 205, 60)), 76, 82)

print(f'total {total / 1024:.0f} KB')
