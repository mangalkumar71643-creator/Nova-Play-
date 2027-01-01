"""Turns the renders (PNGs in GG_TMP) into the pictures of the game: assets/garuda/*.webp at 3 pixels a unit, together with the lights that
are only painted (halo, rays, eye glow, sparkle, ember, the shine on a winning tile).   python3 pack.py [names]"""
import os
import sys
import numpy as np
import cv2
from PIL import Image, ImageFilter
from sky import scene, TMP

OUT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', '..', 'assets', 'garuda'))
SYM, COIN = (98, 76), (56, 52)
PIECES = {  # file: (render, size in units, pixels a unit, quality)
    **{f'sym-{n}': (f'sym-{n}', SYM, 3, 84) for n in ('wild', 'ruby', 'sapphire', 'emerald', 'a', 'k', 'q', 'j')},
    **{f'coin-{n}': (f'coin-{n}', COIN, 3, 84) for n in ('x1', 'x2', 'x3', 'x5', 'x10', 'x15', 'x20', 'x25', 'x50', 'x100', 'x500', 'nudge')},
    'coin-piece': ('coin-piece', (32, 32), 3, 84),
    **{n: (n, (104, 104), 3, 84) for n in ('spin', 'spin-arrow', 'spin-arrow-lit')},
    **{n: (n, (56, 56), 3, 84) for n in ('btn-bet', 'btn-auto', 'btn-auto-on', 'btn-turbo', 'btn-turbo-on', 'btn-info')},
    **{n: (n, (74, 52), 3, 84) for n in ('ex-off', 'ex-on')},
    'title': ('title', (412, 46), 3, 86),
    **{f'win-{n}': (f'win-{n}', (350, 91), 2.6, 82) for n in ('big', 'mega', 'super')},
    'nudge-off': ('lamp-off', (100, 38), 3, 84),
    'nudge-on': ('lamp-on', (100, 38), 3, 84),
    'frame': ('frame', (412, 240), 3, 84),
    'mult-window': ('window', (88, 58), 3, 84),
    'reels-bg': ('reels', (294, 228), 1.5, 80),
    'mult-bg': ('mult', (76, 228), 2.5, 80),
    'deck': ('deck', (412, 330), 2.6, 78),
    'leaf-l': ('leaf-l', (150, 130), 2.6, 82),
    'leaf-r': ('leaf-r', (150, 130), 2.6, 82),
}


def save(name, im, q=84):
    f = os.path.join(OUT, name + '.webp')
    im.save(f, 'WEBP', quality=q, alpha_quality=90, method=6)
    print(f'{name:16s} {im.width}x{im.height} {os.path.getsize(f) / 1024:6.1f} KB')


def shrink(im, size):
    """Smaller without dark edges: colours are weighted by their alpha."""
    a = np.asarray(im.convert('RGBA')).astype(np.float32) / 255
    a[..., :3] *= a[..., 3:]
    a = cv2.resize(a, size, interpolation=cv2.INTER_AREA)
    al = a[..., 3:]
    a[..., :3] = np.where(al > 1e-4, a[..., :3] / np.maximum(al, 1e-4), 0)
    return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA')


def grade(name, im):
    """A last touch of colour for some pieces."""
    a = np.asarray(im).astype(np.float32)
    if name == 'leaf-r':
        a = a[:, ::-1]
    if name.startswith('leaf'):                                       # in the shade, with a breath of the evening's violet
        a[..., :3] = a[..., :3] * np.array([.80, .86, .96]) + np.array([4, 2, 14])
    if name == 'deck':                                                # goes down into the dark
        t = np.linspace(0, 1, a.shape[0])[:, None, None]
        a[..., :3] *= 1.02 - .62 * np.clip(t, 0, 1) ** .8
    if name in ('title', 'frame'):
        a[..., :3] = np.clip(a[..., :3] * 1.08, 0, 255)
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA')
    return glint(im, name) if name in ('sym-ruby', 'sym-sapphire', 'sym-emerald') else im


def glint(im, name):
    """The flash of light on a cut gem: a soft gloss over its upper left and two small stars."""
    W, H = im.size
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32) / 3
    cx, cy = 49, 38
    a = np.asarray(im).astype(np.float32)
    face = np.hypot(xx - cx, yy - cy) < {'sym-ruby': 23.2, 'sym-sapphire': 23.4, 'sym-emerald': 21.5}[name]
    g = np.exp(-(((xx - cx + 7) * .8 + (yy - cy + 9) * .6) / 5.0) ** 2 - (((xx - cx + 7) * -.6 + (yy - cy + 9) * .8) / 12.0) ** 2) * .30
    for x, y, r in ((cx - 10.5, cy - 11.5, 8.0), (cx + 11.5, cy + 8.5, 4.6)):
        u, v = np.abs(xx - x), np.abs(yy - y)
        for p_, q_ in ((u, v), (v, u)):
            g += np.exp(-(p_ / (r * .055)) ** 2) * np.clip(1 - q_ / r, 0, 1) ** 2
        g += np.exp(-(np.hypot(u, v) / (r * .17)) ** 2) * .9
    g = np.clip(g, 0, 1) * face
    a[..., :3] += (255 - a[..., :3]) * g[..., None]
    return Image.fromarray(np.clip(a + .5, 0, 255).astype(np.uint8), 'RGBA')


def rgba(color, alpha):
    """color: (r, g, b) or a picture; alpha 0..1"""
    h, w = alpha.shape
    o = np.zeros((h, w, 4), np.float32)
    o[..., :3] = color
    o[..., 3] = np.clip(alpha, 0, 1) * 255
    return Image.fromarray(np.clip(o + .5, 0, 255).astype(np.uint8), 'RGBA')


def polar(n):
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    c = (n - 1) / 2
    return np.hypot(xx - c, yy - c) / c, np.arctan2(yy - c, xx - c), xx - c, yy - c


def halo():
    r, _, _, _ = polar(300)
    k = np.clip(1 - r, 0, 1)
    c = np.array([255, 150, 40]) + (np.array([255, 236, 170]) - np.array([255, 150, 40])) * (k ** 1.5)[..., None]
    return rgba(c, k ** 1.9 * .95)


def rays():
    r, a, _, _ = polar(460)
    rnd = np.random.RandomState(4)
    n = 22
    b = np.zeros_like(r)
    for i in range(n):
        a0, w, h = 2 * np.pi * (i + rnd.uniform(-.25, .25)) / n, rnd.uniform(.035, .10), rnd.uniform(.5, 1)
        d = np.abs((a - a0 + np.pi) % (2 * np.pi) - np.pi)
        b += np.exp(-(d / w) ** 2) * h
    k = np.clip(1 - r, 0, 1) ** 1.25 * np.clip(r / .10, 0, 1)
    return rgba((255, 214, 120), np.clip(b, 0, 1) * k * .62)


def eye():
    r, _, x, y = polar(96)
    c = np.array([255, 70, 0]) + (np.array([255, 236, 150]) - np.array([255, 70, 0])) * (np.clip(1 - r * 2.2, 0, 1))[..., None]
    k = np.clip(1 - r, 0, 1)
    flare = np.exp(-(y / 2.4) ** 2) * np.clip(1 - np.abs(x) / 47, 0, 1) ** 1.6 * .55
    return rgba(c, k ** 2.2 * .95 + flare)


def spark():
    r, _, x, y = polar(96)
    s = sum(np.exp(-(p / 1.5) ** 2) * np.clip(1 - np.abs(q) / 46, 0, 1) ** 2.2 for p, q in ((x, y), (y, x)))
    u, v = (x + y) / 1.414, (x - y) / 1.414
    s += .5 * sum(np.exp(-(p / 1.3) ** 2) * np.clip(1 - np.abs(q) / 22, 0, 1) ** 2.2 for p, q in ((u, v), (v, u)))
    core = np.clip(1 - r * 3.4, 0, 1) ** 1.5
    c = np.array([255, 226, 140]) + (255 - np.array([255, 226, 140])) * np.clip(s + core, 0, 1)[..., None]
    return rgba(c, s + core + .30 * np.clip(1 - r * 1.5, 0, 1) ** 2)


def ember():
    r, _, _, _ = polar(40)
    c = np.array([255, 110, 10]) + (np.array([255, 244, 190]) - np.array([255, 110, 10])) * (np.clip(1 - r * 1.8, 0, 1))[..., None]
    return rgba(c, np.clip(1 - r, 0, 1) ** 1.8 + np.clip(1 - r * 2.6, 0, 1))


def shade():
    """The soft dark under the words on the steps."""
    yy, xx = np.mgrid[0:40, 0:280].astype(np.float32)
    r = np.hypot((xx - 139.5) / 140, (yy - 19.5) / 20)
    return rgba((8, 2, 0), np.clip(1 - r, 0, 1) ** .8 * .82)


def hit():
    """The light round a winning tile (110 x 88 units over a 98 x 76 tile)."""
    s, w, h = 2.5, 110, 88
    W, H = int(w * s), int(h * s)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32) / s
    dx, dy = np.maximum(np.abs(xx - w / 2) - 49 + 4, 0), np.maximum(np.abs(yy - h / 2) - 38 + 4, 0)
    d = np.hypot(dx, dy) - 4                                         # distance to the tile's edge: outside > 0
    inside = np.minimum(49 - np.abs(xx - w / 2), 38 - np.abs(yy - h / 2))
    d = np.where(inside > 4, -inside, d)
    line = np.exp(-((d + 1.2) / 1.25) ** 2)
    glow = np.where(d > -1.2, np.clip(1 - (d + 1.2) / 6.6, 0, 1) ** 2 * .85, np.clip(1 - (-1.2 - d) / 9, 0, 1) ** 2 * .55)
    c = np.array([255, 176, 30]) + (np.array([255, 252, 220]) - np.array([255, 176, 30])) * line[..., None]
    return rgba(c, line + glow)


def backdrop(sc):
    """What fills the screen beside the machine on wide screens: the scene, blurred and dark."""
    a = sc.convert('RGB').resize((206, 200), Image.LANCZOS).filter(ImageFilter.GaussianBlur(7))
    b = np.asarray(a).astype(np.float32) * .46 + np.array([8, 4, 14])
    d = np.linspace(0, 1, 130)[:, None, None]
    foot = (b[-1:] * (1 - d) + np.array([20, 8, 6]) * d)
    return Image.fromarray(np.clip(np.vstack([b, foot]), 0, 255).astype(np.uint8))


if __name__ == '__main__':
    names = sys.argv[1:]
    want = lambda n: not names or n in names
    for n, (src, (w, h), s, q) in PIECES.items():
        if want(n):
            f = os.path.join(TMP, src + '.png')
            if not os.path.exists(f):
                print('no render yet:', n)
                continue
            save(n, grade(n, shrink(Image.open(f), (round(w * s), round(h * s)))), q)
    for n, f in dict(halo=halo, rays=rays, eye=eye, spark=spark, ember=ember, hit=hit, shade=shade).items():
        if want(n):
            save(n, f(), 80)
    if want('scene') or want('bg'):
        sc = scene(3)
        save('scene', sc, 82)
        save('bg', backdrop(sc), 70)
