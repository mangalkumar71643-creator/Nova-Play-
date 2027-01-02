"""Turns the renders (PNGs in GG_TMP) into assets/aviator/*.webp and paints the sky, the stars, the light rays, the clouds and the red trail.
python3 pack.py [names]"""
import math
import os
import sys
import cv2
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
TMP = os.environ.get('GG_TMP', '/tmp/aviator-b3d')
OUT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..', 'assets', 'aviator'))
os.makedirs(OUT, exist_ok=True)
JOBS, total = {}, 0


def job(f):
    JOBS[f.__name__.strip('_')] = f
    return f


def save(name, a, q=84, aq=100):
    global total
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
    f = os.path.join(OUT, name + '.webp')
    im.save(f, 'WEBP', quality=q, alpha_quality=aq, method=6)
    total += os.path.getsize(f)
    print(f'{name:9s} {im.width}x{im.height} {os.path.getsize(f) / 1024:6.1f} KB')


def arr(name):
    return np.asarray(Image.open(os.path.join(TMP, name + '.png')).convert('RGBA')).astype(np.float32) / 255


def hexa(c):
    return np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255


def ramp(t, stops):
    """A colour for every t from [(place, '#rrggbb'), ...]."""
    p, c = [s[0] for s in stops], np.array([hexa(s[1]) for s in stops])
    return np.stack([np.interp(t, p, c[:, k]) for k in range(3)], -1).astype(np.float32)


def step(t, a, b):
    t = np.clip((t - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def noise(h, w, cx, cy, seed):
    """Smooth noise from -1 to 1 that goes round its left and right edges: cx cells across, cy down."""
    g = np.random.RandomState(seed).uniform(-1, 1, (cy + 4, cx)).astype(np.float32)
    g = np.c_[g[:, -3:], g, g[:, :3]]
    x = (np.arange(w, dtype=np.float32) + .5) / w * cx + 2.5
    y = (np.arange(h, dtype=np.float32) + .5) / h * cy + 1.
    return cv2.remap(g, *np.meshgrid(x, y), cv2.INTER_CUBIC)


def fbm(h, w, cx, cy, octaves, seed, gain=.5, billow=False):
    out, a, s = np.zeros((h, w), np.float32), 1., 0.
    for o in range(octaves):
        n = noise(h, w, cx * 2**o, max(2, int(cy * 2**o)), seed + o * 17)
        out += a * (1 - 2 * np.abs(n) if billow else n)
        s += a
        a *= gain
    return out / s


def stars(h, w, n, seed, big=1.5, wrap=False):
    """Light of stars, and its colour."""
    r, a = np.random.RandomState(seed), np.zeros((h, w, 3), np.float32)
    yy, xx = np.mgrid[-9:10, -9:10].astype(np.float32)
    for _ in range(n):
        x, y, s = r.uniform(0, w), r.uniform(0, h), .42 + big * r.uniform() ** 7
        b = (.25 + .75 * r.uniform() ** 2) * min(1., .55 + s * .4)
        ix, iy = int(x), int(y)
        d2 = (xx - (x - ix)) ** 2 + (yy - (y - iy)) ** 2
        k = b * (np.exp(-d2 / (2 * s * s * .55)) + .16 * np.exp(-d2 / (2 * (s * 3.2) ** 2)))
        c = np.array([(1., .93, .84), (.84, .91, 1.), (1., 1., 1.)][r.randint(3)], np.float32)
        for (j, i), v in np.ndenumerate(k):
            if v < .004:
                continue
            p, q = iy + j - 9, ix + i - 9
            if wrap:
                p, q = p % h, q % w
            elif not (0 <= p < h and 0 <= q < w):
                continue
            a[p, q] += v * c
    return a


@job
def sky():
    """The night behind everything: deep blue above, a warm band of light low down, a moon high on the right."""
    w, h = 960, 640
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    u, v = x / w, y / h
    a = ramp(v, [(0, '#05060f'), (.35, '#0a0d20'), (.68, '#161334'), (.88, '#2b1538'), (1, '#3a1733')])
    a += np.exp(-(((u + .02) / .55) ** 2 + ((v - 1.02) / .62) ** 2))[..., None] * hexa('#5c1226') * .75
    a += (np.exp(-(((u - .80) / .34) ** 2 + ((v - .20) / .42) ** 2)) * .20)[..., None] * hexa('#5068c8')
    haze = fbm(h, w, 4, 3, 5, 5)
    a *= 1 + .16 * haze[..., None]
    a += stars(h, w, 190, 3, 1.1) * (1 - step(v, .35, .85))[..., None] * .62
    cx, cy, R = .835 * w, .215 * h, 47.                      # the moon
    dx, dy = (x - cx) / R, (y - cy) / R
    d = np.hypot(dx, dy)
    z = np.sqrt(np.clip(1 - d * d, 0, 1))
    sea = fbm(h, w, 26, 17, 5, 71)
    face = .80 + .15 * z + .17 * np.clip(sea, -.8, .5)
    r = np.random.RandomState(12)
    for _ in range(46):
        px, py, s = r.uniform(-.85, .85), r.uniform(-.85, .85), r.uniform(.03, .13) * (1 if r.uniform() < .8 else 1.7)
        q = np.hypot(dx - px, dy - py) / s
        face += .11 * np.exp(-((q - 1) / .28) ** 2) * np.where(dx - px + dy - py > 0, 1, -.6) - .05 * (q < .8)
    lit = step(dx * .80 - dy * .60 + 1.15, 0, .9)
    m = np.clip((1 - d) * R / 1.3 + .5, 0, 1)[..., None]
    col = hexa('#dfe6ff') * (face * (.25 + .75 * lit))[..., None]
    a = a * (1 - m) + col * m * .93
    a += (np.exp(-np.clip(d - 1, 0, 9) / .42) * .30 + np.exp(-np.clip(d - 1, 0, 9) / 1.5) * .15)[..., None] * hexa('#93aaff') * (1 - m)
    edge = 1 - .30 * step(np.hypot((u - .5) / .75, (v - .5) / .8), .55, 1.05)
    save('sky', a * edge[..., None], 88)


@job
def stars_():
    """Stars that pass by in the flight: a tile that fits itself on every side."""
    a = stars(512, 512, 52, 9, 1.0, wrap=True)
    al = np.clip(a.max(-1), 0, 1)
    save('stars', np.dstack([a / np.maximum(al, 1e-3)[..., None], al]), 76)


@job
def rays():
    """Beams of light that come out of the middle; the app turns them round the corner the plane starts from."""
    n = 1024
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    x, y = (x + .5) / n * 2 - 1, (y + .5) / n * 2 - 1
    r, a = np.hypot(x, y), np.arctan2(y, x)
    rs, f = np.random.RandomState(4), 0.
    for k, g in ((17, .55), (23, .6), (31, .6), (44, .55), (58, .35), (73, .25)):
        f = f + g * np.cos(k * a + rs.uniform(0, 6.28))
    beam = step(f, -.35, 1.45)
    fine = .5 + .5 * np.cos(36 * a)
    al = (.72 * beam + .28 * step(fine, .35, .65)) * (1 - step(r, .30, 1.)) ** 1.1 * step(r, .0, .10)
    al = al * .50
    col = ramp(r, [(0, '#ff8a86'), (.16, '#c08cf0'), (.42, '#8a9cff'), (1, '#7f9cff')])
    save('rays', np.dstack([col, al]), 70)


@job
def glows():
    """The light behind the number: blue below 2x, violet from 2x, magenta from 10x, red when the plane has gone."""
    w, h = 384, 256
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.hypot((x + .5) / w * 2 - 1, (y + .5) / h * 2 - 1)
    al = np.clip(1 - d, 0, 1) ** 1.9
    al = al + np.random.RandomState(0).uniform(-.5, .5, al.shape) / 255 * 1.6 * (al > .004)   # no rings in the soft light
    for n, c, k in (('blue', '#1f8dff', .62), ('violet', '#8b3dff', .72), ('pink', '#ff2fb9', .72), ('red', '#ff1f3a', .55)):
        save('glow-' + n, np.dstack([np.broadcast_to(hexa(c), (h, w, 3)), al * k]), 60)


def cloud(w, h, cells, top, seed, light, dark, rim, soft):
    """A bank of moonlit cloud along the lower edge, seen from above it; it fits itself left and right."""
    y = np.linspace(0, 1, h, dtype=np.float32)[:, None] * np.ones((1, w), np.float32)
    big = fbm(h, w, cells, 2, 2, seed + 1)
    bil = fbm(h, w, cells * 2, 3, 4, seed + 2, .50) * .75 + fbm(h, w, cells * 2, 3, 3, seed + 3, .5, billow=True) * .25
    line = noise(1, w, cells, 2, seed + 9)[0] * .55 + noise(1, w, cells * 2, 2, seed + 10)[0] * .30
    den = (y - top - line[None] * .20) * 2.4 + big * .22 + bil * .62
    den = cv2.GaussianBlur(np.c_[den, den, den], (0, 0), 1.3)[:, w:2 * w]
    al = step(den, 0, soft)

    def sh(k):                                              # how much cloud lies towards the moon
        M = np.float32([[1, 0, -k * .7], [0, 1, k]])
        return cv2.warpAffine(np.c_[den, den, den], M, (3 * w, h), borderMode=cv2.BORDER_REPLICATE)[:, w:2 * w]
    thick = np.clip(sh(7), 0, 1) * .45 + np.clip(sh(20), 0, 1.4) * .40 + np.clip(sh(44), 0, 1.8) * .25
    lit = np.clip(1.06 - thick * .95, 0, 1) ** 1.3
    lit = np.clip(lit * .9 + np.clip((den - sh(6)) * 2.2, -.5, .6) * .5 * al, 0, 1)
    c = hexa(dark) * (1 - lit[..., None]) + hexa(light) * lit[..., None]
    c += hexa(rim) * (step(lit, .5, 1.) * .30)[..., None]
    c *= (1 - .45 * step(y, .55, 1.))[..., None]
    return np.dstack([np.clip(c, 0, 1), np.clip(al, 0, 1)])


@job
def clouds():
    a = cloud(1280, 190, 5, .42, 40, '#8f9be0', '#171a3e', '#6c6fd0', .42)
    a[..., 3] *= .85
    twice = lambda m: np.tile(m, (1, 2, 1))                 # two times side by side: with one picture no seam can show in the app
    save('cloud-far', twice(a), 80, 92)
    save('cloud-near', twice(cloud(1280, 230, 4, .48, 77, '#b9b6f2', '#1a1438', '#d28ac8', .50)), 82, 92)


def along(t):
    """The shape of the flight: how high the plane is (0-1) when it has gone t of its way to the right. The app uses the same numbers."""
    return t ** 1.9


TRAIL = dict(w=900, h=520, m=40)                            # the way's box in pixels and the room round it for the glow


@job
def trail():
    """The red trail: a hot line with a glow, the air below it filled with light."""
    w, h, m = TRAIL['w'], TRAIL['h'], TRAIL['m']
    W, H = w + 2 * m, h + 2 * m
    S = 2
    t = np.linspace(0, 1, 500)
    pts = np.stack([(m + t * w) * S, (m + h - along(t) * h) * S], 1).astype(np.float32)
    def line(t0, t1):
        a = np.zeros((H * S, W * S), np.uint8)
        k = [int(v * 499) for v in np.linspace(0, 1, 250)]
        for i, j in zip(k[:-1], k[1:]):
            cv2.line(a, tuple((pts[i] * 16).astype(int).tolist()), tuple((pts[j] * 16).astype(int).tolist()), 255, int(round((t0 + (t1 - t0) * t[i]) * S)), cv2.LINE_AA, 4)
        return cv2.resize(a, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    core, body = line(2., 4.2), line(5., 11.)
    near, far = cv2.GaussianBlur(line(8., 16.), (0, 0), 7), cv2.GaussianBlur(line(12., 26.), (0, 0), 17)
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    u = np.clip((x - m) / w, 0, 1)
    top = m + h - along(u) * h
    below = np.clip((y - top) / 1.6 + .5, 0, 1) * (x >= m - 1) * (y < m + h)
    depth = np.clip((y - top) / np.maximum(along(u) * h, 1), 0, 1)
    fill = below * (.52 - .36 * depth ** .8) * (.55 + .45 * u)
    comb = .5 + .5 * np.cos((x - m) / w * 2 * np.pi * 30)    # fine upright threads of light in it
    fill *= 1 + .10 * comb * (1 - depth)
    layers = [(fill, ramp(depth, [(0, '#f5153a'), (.5, '#b00a2c'), (1, '#5f0620')])), (far * .55, np.broadcast_to(hexa('#ff0f35'), (H, W, 3))),
              (near * .62, np.broadcast_to(hexa('#ff2a4a'), (H, W, 3))), (body, np.broadcast_to(hexa('#ff1f41'), (H, W, 3))), (core, np.broadcast_to(hexa('#ffd9d4'), (H, W, 3)))]
    a, c = np.zeros((H, W), np.float32), np.zeros((H, W, 3), np.float32)
    for k, col in layers:
        k = np.clip(k, 0, 1)
        c = c * (1 - k)[..., None] + col * k[..., None]
        a = a + k * (1 - a)
    save('trail', np.dstack([c / np.maximum(a, 1e-3)[..., None], a]), 88)


def sheet(name, n, cols, q):
    f = [arr(f'{name}{i:02d}') for i in range(n)]
    h, w = f[0].shape[:2]
    rows = -(-n // cols)
    a = np.zeros((rows * h, cols * w, 4), np.float32)
    for i, p in enumerate(f):
        a[i // cols * h:(i // cols + 1) * h, i % cols * w:(i % cols + 1) * w] = p
    save({'fly': 'plane', 'away': 'away'}[name], a, q, 92)


@job
def film():
    sheet('fly', 48, 5, 84)


@job
def away():
    sheet('away', 20, 5, 80)


@job
def logo():
    """The name: lighter above, deeper below, with a fine gloss."""
    a = arr('logo')
    h, w = a.shape[:2]
    y = np.linspace(0, 1, h, dtype=np.float32)[:, None, None]
    red = np.clip((a[..., 0:1] - a[..., 1:2]) * 2.2 - .6, 0, 1)
    k = 1.22 - .62 * step(y, .15, .95)
    a[..., :3] = a[..., :3] * (1 + (k - 1) * red) + red * np.exp(-((y - .30) / .085) ** 2) * .17
    save('logo', a, 90)


@job
def engine():
    """The engine and the propeller from the front; the app turns the propeller, its gold nose with it."""
    def over(a, b):
        k = b[..., 3:] + a[..., 3:] * (1 - b[..., 3:])
        return np.dstack([(b[..., :3] * b[..., 3:] + a[..., :3] * a[..., 3:] * (1 - b[..., 3:])) / np.maximum(k, 1e-4), k])
    nose = arr('nose')
    save('engine', nose[75:345, 75:345], 88)
    save('propeller', over(arr('blades'), arr('cap')), 88)


@job
def disc():
    """The propeller in the flight: a blurred disc."""
    sys.path.insert(0, HERE)
    from plane import prop_disc
    d = prop_disc()
    d[..., :3] = np.where(d[..., :3] <= .0031308, d[..., :3] * 12.92, 1.055 * np.power(np.maximum(d[..., :3], 1e-6), 1 / 2.4) - .055)
    save('disc', cv2.resize(d, (320, 320), interpolation=cv2.INTER_AREA), 84)


@job
def digits():
    for n in ('white', 'red'):
        a = arr('num-' + n)
        core = cv2.morphologyEx(a[..., 3], cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11)))   # thin spikes at the letters' corners go
        a[..., 3] = np.minimum(a[..., 3], cv2.GaussianBlur(cv2.dilate(core, np.ones((5, 5), np.uint8)), (0, 0), .8))
        for i in range(13):                                  # every sign exactly in the middle of its cell
            c = a[:, i * 125:i * 125 + 125]
            xs = np.where(c[..., 3].max(0) > .3)[0]
            a[:, i * 125:i * 125 + 125] = np.roll(c, round(62 - (xs[0] + xs[-1]) / 2), 1)
        save('num-' + n, a, 86, 92)


@job
def way():
    """What the app has to know about the films: src/screens/aviator/way.ts."""
    import json
    w = json.load(open(os.path.join(HERE, 'way.json')))
    a, b = np.array(w['disc'])
    U, s, _ = np.linalg.svd(np.array([[a[0], -b[0]], [-a[1], b[1]]]))    # the disc lies flat on the picture as an ellipse
    hub, tail = np.array(w['hub']), np.array(w['tail'])
    num = lambda q, n=3: '[' + ', '.join(f'{round(float(v), n) + 0:g}' for v in q) + ']'              # noqa: E731
    idx = list(range(0, w['film'] + 1, 4))
    f = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..', 'src', 'screens', 'aviator', 'way.ts'))
    os.makedirs(os.path.dirname(f), exist_ok=True)
    open(f, 'w').write(f"""/* Made by scripts/art/aviator/b3d (plane.py way, pack.py way): where things are in the plane's pictures. Metres, x to the right, y up. */
/** The window of each film: left, bottom, right, top. */
export const FLY = {{ box: {num(w['box'])}, n: {w['film']}, cols: 5 }};
export const AWAY = {{ box: {num(w['abox'])}, n: {w['away']}, cols: 5 }};
/** The tail, where the red trail begins. */
export const TAIL = {num(tail.mean(0))};
/** The middle of the propeller in every fourth picture of the flight. */
export const HUB = {{
  at: {num(idx)},
  x: {num(hub[[i % w['film'] for i in idx], 0])},
  y: {num(hub[[i % w['film'] for i in idx], 1])},
}};
/** The round disc of the propeller is seen as an ellipse: half its length, half its width, and how far it is turned. */
export const DISC = {{ long: {s[0]:.3f}, wide: {s[1]:.3f}, turn: '{math.degrees(math.atan2(U[1, 0], U[0, 0])):.1f}deg' }};
""")
    print('way.ts')


if __name__ == '__main__':
    for n in sys.argv[1:] or JOBS:
        JOBS[n.strip('_')]()
    print(f'{total / 1024:.0f} KB')
