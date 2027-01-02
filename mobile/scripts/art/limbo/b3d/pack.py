"""Turns the renders and films (PNGs in GG_TMP) into assets/limbo/*.webp and paints the sky, the stars, the streaks of the flight and the lights.
python3 pack.py [names]"""
import os
import sys
import cv2
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
TMP = os.environ.get('GG_TMP', '/tmp/limbo-b3d')
OUT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..', 'assets', 'limbo'))
os.makedirs(OUT, exist_ok=True)
JOBS, total = {}, 0


def job(f):
    JOBS[f.__name__.strip('_')] = f
    return f


def save(name, im, q=84, aq=86):
    global total
    f = os.path.join(OUT, name + '.webp')
    im.save(f, 'WEBP', quality=q, alpha_quality=aq, method=6)
    total += os.path.getsize(f)
    print(f'{name:8s} {im.width}x{im.height} {os.path.getsize(f) / 1024:6.1f} KB')


def arr(name):
    return np.asarray(Image.open(os.path.join(TMP, name + '.png')).convert('RGBA')).astype(np.float32) / 255


def img(a):
    return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))


def smaller(a, size):
    a = a.copy()
    a[..., :3] *= a[..., 3:]
    a = cv2.resize(a, size, interpolation=cv2.INTER_AREA)
    a[..., :3] /= np.maximum(a[..., 3:], 1e-4)
    return a


def hexa(c):
    return np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255


def fbm(h, w, cell, octaves, seed, gain=.55):
    r, out, a = np.random.RandomState(seed), np.zeros((h, w), np.float32), 1.
    for o in range(octaves):
        c = max(2., cell / 2**o)
        g = r.uniform(-1, 1, (int(h / c) + 4, int(w / c) + 4)).astype(np.float32)
        out += a * cv2.resize(g, None, fx=c, fy=c, interpolation=cv2.INTER_CUBIC)[int(c):int(c) + h, int(c):int(c) + w]
        a *= gain
    return out


def put_stars(a, n, seed, big, top=1., wrap=True):
    """Stars with a soft light round them, drawn as light (premultiplied white-blue) into a; they go round the lower edge."""
    h, w = a.shape[:2]
    r = np.random.RandomState(seed)
    for i in range(n):
        x, y, s = r.uniform(0, w), r.uniform(0, h * top), big * (r.pareto(2.6) + .5)
        s = min(s, big * 3.4)
        R = int(s * 5) + 3
        col = np.array([[.78, .88, 1.], [1., 1., 1.], [1., .92, .78]], np.float32)[r.choice(3, p=(.45, .4, .15))]
        b = r.uniform(.35, 1.)
        yy, xx = np.mgrid[-R:R + 1, -R:R + 1]
        d = np.hypot(xx - (x % 1), yy - (y % 1))
        g = b * (np.exp(-(d / (.62 * s)) ** 2) + .20 * np.exp(-d / (1.5 * s)) * np.clip(1 - d / R, 0, 1))
        if s > big * 2.2:                                   # the brightest ones have a cross of light
            for p, q in ((xx, yy), (yy, xx)):
                g = g + b * .5 * np.exp(-np.abs(p - 0) / (2.0 * s)) * np.exp(-((q - 0) / (.30 * s)) ** 2) * np.clip(1 - np.abs(p) / R, 0, 1)
        for dy in (0, -h, h) if wrap else (0,):
            X, Y = xx + int(x), yy + int(y) + dy
            ok = (X >= 0) & (X < w) & (Y >= 0) & (Y < h)
            a[Y[ok], X[ok]] += g[ok][:, None] * (np.r_[col, 1.] if a.shape[2] == 4 else col)


@job
def space():
    """The sky behind everything, 412 x 880: deep blue, clouds of violet and blue light, far stars, a green-blue glow low down."""
    w, h = 824, 1760
    y = np.linspace(0, 1, h)[:, None]
    stops = [(0, '#060a20'), (.30, '#0b1638'), (.52, '#122a5e'), (.72, '#14507f'), (.86, '#0e3a63'), (1, '#081a36')]
    a = np.stack([np.interp(y, [s for s, _ in stops], [hexa(c)[k] for _, c in stops]) for k in range(3)], -1) * np.ones((1, w, 1))
    a = a.astype(np.float32)
    wx, wy = fbm(h, w, 420, 3, 5) * 90, fbm(h, w, 420, 3, 6) * 90
    X, Y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    for seed, col, k, ymid, yr in ((1, '#7a35c8', .46, .24, .22), (2, '#2c74ff', .42, .44, .28), (3, '#18c8d8', .30, .66, .16), (4, '#d23a9a', .22, .33, .14)):
        n = cv2.remap(fbm(h, w, 300, 6, seed), X + wx, Y + wy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
        m = np.clip(n * .8 + .1, 0, 1) ** 1.5 * np.exp(-((y - ymid) / yr) ** 2)
        a += m[..., None] * hexa(col) * k
    a *= 1 - .22 * np.clip(fbm(h, w, 190, 5, 9), 0, 1)[..., None]
    put_stars(a, 620, 21, .62, .80, False)
    a += (np.random.RandomState(1).uniform(-.5, .5, a.shape) / 255 * 1.6).astype(np.float32)   # no bands in the dark blue
    save('space', img(a), 80)


@job
def stars():
    """The near stars on nothing, 412 x 640; the app lets them run down, the lower edge joins the upper one."""
    a = np.zeros((1280, 824, 4), np.float32)
    put_stars(a, 120, 33, 1.25)
    a[..., 3] = np.clip(a[..., 3], 0, 1)
    a[..., :3] = np.clip(a[..., :3] / np.maximum(a[..., 3:], 1e-3), 0, 1)
    save('stars', img(a), 82, 80)


@job
def streaks():
    """Light drawn out by speed, 412 x 640, endless from top to bottom; the bright end is below."""
    h, w = 960, 618
    a = np.zeros((h, w, 4), np.float32)
    r = np.random.RandomState(8)
    for i in range(74):
        x, y, n = r.uniform(4, w - 4), r.uniform(0, h), int(r.uniform(90, 360))
        b, s = r.uniform(.22, .85), r.uniform(.55, 1.25)
        t = np.linspace(0, 1, n)
        g = b * t**2.2 * np.clip((1 - t) * 24, 0, 1)
        xx = np.arange(int(x) - 4, int(x) + 5)
        p = np.exp(-((xx - x) / s) ** 2)
        c = np.array([.72, .88, 1.]) if r.uniform() < .8 else np.array([1., .9, .74])
        rows = (int(y) + np.arange(n)) % h
        ok = (xx >= 0) & (xx < w)
        v = (g[:, None] * p[None])[:, ok]
        a[np.ix_(rows, xx[ok])] += v[..., None] * np.r_[c, 1.]
    a[..., 3] = np.clip(a[..., 3], 0, 1)
    a[..., :3] = np.clip(a[..., :3] / np.maximum(a[..., 3:], 1e-3), 0, 1)
    save('streaks', img(a), 76, 76)


@job
def lights():
    """A soft round light, the rays behind a win and a spark; white, the app gives them their colour."""
    S = 256
    yy, xx = np.mgrid[:S, :S] - (S - 1) / 2
    d = np.hypot(xx, yy) / (S / 2)
    g = np.clip(1 - d, 0, 1) ** 2.1
    save('glow', img(np.dstack([np.ones((S, S, 3)), g])), 60, 90)
    S = 640
    yy, xx = np.mgrid[:S, :S] - (S - 1) / 2
    d, t = np.hypot(xx, yy) / (S / 2), np.arctan2(yy, xx)
    r = np.random.RandomState(2)
    n = 20
    ray = np.zeros((S, S))
    for i in range(n):
        a0, wd, L = 2 * np.pi * (i + r.uniform(-.18, .18)) / n, r.uniform(.05, .105), r.uniform(.72, 1.)
        q = np.abs((t - a0 + np.pi) % (2 * np.pi) - np.pi)
        ray = np.maximum(ray, np.clip(1 - q / wd, 0, 1) ** .8 * np.clip(1 - d / L, 0, 1) ** 1.25 * r.uniform(.6, 1.))
    a = np.clip(ray * .9 + .55 * np.clip(1 - d * 1.9, 0, 1) ** 2, 0, 1)
    save('rays', img(np.dstack([np.ones((S, S)), np.ones((S, S)) * .93, np.ones((S, S)) * .72, a])), 60, 84)
    S = 72
    yy, xx = np.mgrid[:S, :S] - (S - 1) / 2
    d = np.hypot(xx, yy) / (S / 2)
    a = np.exp(-(d / .16) ** 2)
    for p, q in ((xx, yy), (yy, xx)):
        a = np.maximum(a, np.clip(1 - np.abs(p) / (S / 2), 0, 1) ** 1.6 * np.exp(-((q / (S * .035 * (1.15 - np.abs(p) / (S / 2)) + .3)) ** 2)))
    col = np.ones((S, S, 1)) * np.array([1., .97, .84])
    save('spark', img(np.dstack([col, np.clip(a, 0, 1)])), 70, 90)


@job
def planets():
    save('ringed', img(arr('ringed')), 84)
    save('red', img(arr('red')), 84)


@job
def moon():
    """The ground by sunlight, and the part that the engine's fire lights up, which fades into the first one all round."""
    a, b = arr('moon'), arr('moon-lit')
    save('moon', img(a), 82)
    d = cv2.GaussianBlur(np.abs(b[..., :3] - a[..., :3]).max(-1) * a[..., 3], (0, 0), 9)
    m = np.clip((d - .035) / .11, 0, 1)
    m = m * m * (3 - 2 * m)
    ys, xs = np.where(m > .02)
    x0, x1, y0, y1 = xs.min() // 4 * 4, xs.max() + 1, ys.min() // 4 * 4, ys.max() + 1
    c = b[y0:y1, x0:x1].copy()
    c[..., 3] *= m[y0:y1, x0:x1]
    save('fire-lit', img(c), 80)
    S = a.shape[1] / 792
    print('   box of fire-lit in units (x0, y0, x1, y1):', [round(v, 1) for v in (-396 + x0 / S, 236 - y1 / S, -396 + x1 / S, 236 - y0 / S)])


@job
def rocket():
    save('rocket', img(arr('rk-stand')), 88, 92)
    W, H, C = 340, 500, 6
    o = np.zeros((4 * H, C * W, 4), np.float32)
    for i in range(20):
        o[i // C * H:(i // C + 1) * H, i % C * W:(i % C + 1) * W] = smaller(arr(f'rk-{i:02d}'), (W, H))
    save('flight', img(o), 82, 84)
    for n in ('nose', 'fin', 'hull'):
        save('bit-' + n, img(arr('bit-' + n)), 82)


@job
def films():
    save('flame', img(arr('flame')), 76, 76)
    save('launch', img(arr('launch')), 74, 74)
    save('boom', img(arr('boom')), 74, 76)


@job
def buttons():
    a = arr('logo')
    save('logo', img(smaller(a, (round(a.shape[1] * .86), round(a.shape[0] * .86)))), 88, 92)
    save('round', img(arr('round')), 86, 90)
    b = arr('bet')                                           # left end, the middle (the app stretches it a little), right end
    h, w = b.shape[:2]
    white = np.clip(np.minimum(b[..., 0], b[..., 2]) - .14, 0, 1)      # the long reflections run behind the words: only a hint of them stays
    glass = np.zeros_like(white)
    glass[round(h * .19):round(h * .85), round(h * .3):w - round(h * .3)] = 1      # (not the gold rim)
    white *= glass
    b[..., :3] = np.clip(b[..., :3] - white[..., None] * np.array([.90, .16, .90]), 0, 1)
    e = round(h * .62)
    save('bet-l', img(b[:, :e]), 88, 92)
    save('bet-m', img(b[:, e:w - e]), 88, 92)
    save('bet-r', img(b[:, w - e:]), 88, 92)
    c = arr('coins')
    save('coins', img(c), 86, 90)
    r = b.copy()                                             # STOP: the green glass turned red, the gold rim stays
    k = np.clip((b[..., 1] - b[..., 0] * 1.05) / .12, 0, 1)[..., None]
    r[..., :3] = b[..., :3] * (1 - k) + np.stack([b[..., 1] * 1.12, b[..., 0] * .55, b[..., 2] * .9 + b[..., 1] * .06], -1) * k
    for n, x0, x1 in (('l', 0, e), ('m', e, w - e), ('r', w - e, w)):
        save('stop-' + n, img(r[:, x0:x1]), 88, 92)
    o = arr('round')                                         # switched on: amber instead of blue
    k = np.clip((o[..., 2] - o[..., 0] * 1.05) / .12, 0, 1)[..., None]
    o[..., :3] = o[..., :3] * (1 - k) + np.stack([o[..., 2] * 1.06, o[..., 2] * .36 + o[..., 1] * .62, o[..., 0] * .5], -1) * k
    save('round-on', img(o), 86, 90)


@job
def digits():
    for n in ('ice', 'win', 'lose'):
        a = arr('num-' + n)
        core = cv2.morphologyEx(a[..., 3], cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11)))   # thin spikes at the letters' corners go
        keep = cv2.GaussianBlur(cv2.dilate(core, np.ones((5, 5), np.uint8)), (0, 0), .8)
        a[..., 3] = np.minimum(a[..., 3], keep)
        for i in range(13):                                  # every sign exactly in the middle of its cell
            c = a[:, i * 125:i * 125 + 125]
            xs = np.where(c[..., 3].max(0) > .3)[0]
            a[:, i * 125:i * 125 + 125] = np.roll(c, round(62 - (xs[0] + xs[-1]) / 2), 1)
        save('num-' + n, img(a), 84, 90)


if __name__ == '__main__':
    for n in sys.argv[1:] or JOBS:
        JOBS[n]()
    print(f'{total / 1024:.0f} KB')
