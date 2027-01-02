"""Painting tools of the premium games (no Blender needed): turning renders into pictures of the app, skies, clouds, lights, and words with
thick shiny edges. A colour picture is a float array h x w x 4 from 0 to 1; colours are written '#rrggbb'."""
import math
import os
import sys
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
TMP = os.environ.get('GG_TMP', '/tmp/premium-b3d')
ASSETS = os.path.abspath(os.path.join(HERE, '..', '..', '..', 'assets'))
FONTS = os.path.join(HERE, '..', '..', 'fonts', 'full')
BLACK = os.path.join(FONTS, 'Montserrat_900Black.ttf')
JOBS, total = {}, 0


def job(f):
    """A picture (or a few) to be painted: python3 pack_x.py [names, or the beginnings of names]"""
    JOBS[f.__name__.strip('_')] = f
    return f


def paint_all():
    want = sys.argv[1:]
    for name, f in JOBS.items():
        if not want or any(name == w or name.startswith(w) for w in want):
            f()
    print(f'{total / 1024:.0f} KB')


def save(path, a, q=82, aq=90):
    """a -> assets/<path>.webp (rows and columns as they are)."""
    global total
    if isinstance(a, np.ndarray):
        a = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
    f = os.path.join(ASSETS, path + '.webp')
    os.makedirs(os.path.dirname(f), exist_ok=True)
    a.save(f, 'WEBP', quality=q, alpha_quality=aq, method=6)
    total += os.path.getsize(f)
    print(f'{path:24s} {a.width}x{a.height} {os.path.getsize(f) / 1024:6.1f} KB')


def arr(name, folder=None):
    """A render, as an array; `folder` under GG_TMP's parent if it lies in another one."""
    d = TMP if folder is None else os.path.join(os.path.dirname(TMP), folder)
    return np.asarray(Image.open(os.path.join(d, name + '.png')).convert('RGBA')).astype(np.float32) / 255


def small(a, w, h=None):
    """Made smaller, with clean edges."""
    w = int(round(w))
    h = int(round(a.shape[0] * w / a.shape[1])) if h is None else int(round(h))
    if a.shape[2] == 3:
        return cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA if w < a.shape[1] else cv2.INTER_CUBIC)
    a = a.copy()
    a[..., :3] *= a[..., 3:]
    a = np.clip(cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA if w < a.shape[1] else cv2.INTER_CUBIC), 0, 1)
    a[..., :3] /= np.maximum(a[..., 3:], 1e-4)
    return a


def box_of(a, room=0, least=.02):
    """Where something is to be seen: (left, top, right, bottom)."""
    al = a[..., 3] > least
    ys, xs = np.nonzero(al.any(1))[0], np.nonzero(al.any(0))[0]
    h, w = al.shape
    return max(0, xs[0] - room), max(0, ys[0] - room), min(w, xs[-1] + 1 + room), min(h, ys[-1] + 1 + room)


def cut(a, b):
    l, t, r, d = b
    return a[t:d, l:r]


def sheet(pics, cols):
    """Pictures of one size in rows of `cols`."""
    h, w, c = pics[0].shape
    rows = math.ceil(len(pics) / cols)
    out = np.zeros((rows * h, cols * w, c), np.float32)
    for i, p in enumerate(pics):
        out[i // cols * h:(i // cols + 1) * h, i % cols * w:(i % cols + 1) * w] = p
    return out


def over(a, b, x=0, y=0, k=1.):
    """b laid on a (both RGBA) with its corner at x, y."""
    h, w = b.shape[:2]
    x, y = int(x), int(y)
    l, t, r, d = max(0, x), max(0, y), min(a.shape[1], x + w), min(a.shape[0], y + h)
    if r <= l or d <= t:
        return a
    s, c = a[t:d, l:r], b[t - y:d - y, l - x:r - x].copy()
    c[..., 3] *= k
    al = c[..., 3:] + s[..., 3:] * (1 - c[..., 3:])
    s[..., :3] = (c[..., :3] * c[..., 3:] + s[..., :3] * s[..., 3:] * (1 - c[..., 3:])) / np.maximum(al, 1e-4)
    s[..., 3:] = al
    return a


# ---------------------------------------------------------------- colours and noise
def hexa(c):
    return np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255


def ramp(t, stops):
    """A colour for every t from [(place, '#rrggbb'), ...]."""
    p, c = [s[0] for s in stops], np.array([hexa(s[1]) for s in stops])
    return np.stack([np.interp(t, p, c[:, k]) for k in range(3)], -1).astype(np.float32)


def step(t, a, b):
    t = np.clip((t - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def grid(h, w):
    """u, v from 0 to 1 and x, y in pixels for every point."""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    return (x + .5) / w, (y + .5) / h, x, y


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


def dither(a, k=1.6, seed=1):
    """No bands in soft dark colours."""
    a[..., :3] += (np.random.RandomState(seed).uniform(-.5, .5, a.shape[:2] + (1,)) / 255 * k).astype(np.float32)
    return a


def put_stars(a, n, seed, big, top=1., wrap=False, k=1.):
    """Stars with a soft light round them, added as light into a (RGB, or RGBA as premultiplied light); `top` = the part of the height they fill."""
    h, w = a.shape[:2]
    r = np.random.RandomState(seed)
    for i in range(n):
        x, y, s = r.uniform(0, w), r.uniform(0, h * top), big * (r.pareto(2.6) + .5)
        s = min(s, big * 3.4)
        R = int(s * 5) + 3
        col = np.array([[.78, .88, 1.], [1., 1., 1.], [1., .92, .78]], np.float32)[r.choice(3, p=(.45, .4, .15))]
        b = k * r.uniform(.35, 1.) * (1 if top >= 1 else 1 - (y / (h * top)) ** 2)
        yy, xx = np.mgrid[-R:R + 1, -R:R + 1]
        d = np.hypot(xx - (x % 1), yy - (y % 1))
        g = b * (np.exp(-(d / (.62 * s)) ** 2) + .20 * np.exp(-d / (1.5 * s)) * np.clip(1 - d / R, 0, 1))
        if s > big * 2.2:                                   # the brightest ones have a cross of light
            for p, q in ((xx, yy), (yy, xx)):
                g = g + b * .5 * np.exp(-np.abs(p) / (2.0 * s)) * np.exp(-(q / (.30 * s)) ** 2) * np.clip(1 - np.abs(p) / R, 0, 1)
        for dy in (0, -h, h) if wrap else (0,):
            X, Y = xx + int(x), yy + int(y) + dy
            ok = (X >= 0) & (X < w) & (Y >= 0) & (Y < h)
            a[Y[ok], X[ok]] += g[ok][:, None] * (np.r_[col, 1.] if a.shape[2] == 4 else col)
    return a


def loose(a):
    """Premultiplied light -> a picture with its own alpha."""
    a = a.copy()
    a[..., 3] = np.clip(a[..., 3], 0, 1)
    a[..., :3] = np.clip(a[..., :3] / np.maximum(a[..., 3:], 1e-3), 0, 1)
    return a


def cloud_bank(w, h, cells, top, seed, light, dark, rim, soft, sun=(-.7, 1)):
    """A bank of cloud along the lower edge, seen from above it; it fits itself left and right."""
    y = np.linspace(0, 1, h, dtype=np.float32)[:, None] * np.ones((1, w), np.float32)
    big = fbm(h, w, cells, 2, 2, seed + 1)
    bil = fbm(h, w, cells * 2, 3, 4, seed + 2, .50) * .75 + fbm(h, w, cells * 2, 3, 3, seed + 3, .5, billow=True) * .25
    line = noise(1, w, cells, 2, seed + 9)[0] * .55 + noise(1, w, cells * 2, 2, seed + 10)[0] * .30
    den = (y - top - line[None] * .20) * 2.4 + big * .22 + bil * .62
    den = cv2.GaussianBlur(np.c_[den, den, den], (0, 0), 1.3)[:, w:2 * w]
    al = step(den, 0, soft)

    def sh(k):                                              # how much cloud lies towards the light
        M = np.float32([[1, 0, k * sun[0]], [0, 1, k * sun[1]]])
        return cv2.warpAffine(np.c_[den, den, den], M, (3 * w, h), borderMode=cv2.BORDER_REPLICATE)[:, w:2 * w]
    thick = np.clip(sh(7), 0, 1) * .45 + np.clip(sh(20), 0, 1.4) * .40 + np.clip(sh(44), 0, 1.8) * .25
    lit = np.clip(1.06 - thick * .95, 0, 1) ** 1.3
    lit = np.clip(lit * .9 + np.clip((den - sh(6)) * 2.2, -.5, .6) * .5 * al, 0, 1)
    c = hexa(dark) * (1 - lit[..., None]) + hexa(light) * lit[..., None]
    c += hexa(rim) * (step(lit, .5, 1.) * .30)[..., None]
    c *= (1 - .45 * step(y, .55, 1.))[..., None]
    return np.dstack([np.clip(c, 0, 1), np.clip(al, 0, 1)])


def noise3(shape, cells, seed, octaves=5, gain=.55):
    """Smooth noise in a block of space, about -1 to 1."""
    from scipy.ndimage import zoom
    r, out, a, s = np.random.RandomState(seed), np.zeros(shape, np.float32), 1., 0.
    for o in range(octaves):
        g = r.uniform(-1, 1, [int(np.ceil(c * 2**o)) + 3 for c in cells]).astype(np.float32)
        z = zoom(g, [n / (m - 2) for n, m in zip(shape, g.shape)], order=1 if o > 2 else 2, prefilter=False)
        out += a * z[:shape[0], :shape[1], :shape[2]]
        s += a
        a *= gain
    return out / s


def puff(w, h, seed, light, dark, rim, sun=(-.6, 1.), lumps=30, flat=.76, thick=10., wisp=1., shade=.075):
    """A cloud of real vapour: a block of space filled with it, the light of the sun (coming from `sun`: across for every step down) dying
    away on its way through, seen from the front."""
    nz = 56
    r = np.random.RandomState(seed)
    Z, Y, X = np.mgrid[0:nz, 0:h, 0:w].astype(np.float32)
    S = np.full((nz, h, w), -1., np.float32)
    for i in range(lumps):
        t = r.uniform(-1, 1)
        R = h * (.11 + .17 * r.uniform() ** 1.6) * (1 - .38 * abs(t))
        cx, cy, cz = w * (.5 + .33 * t), h * flat - R * .62 - r.uniform(0, .24) * h * (1 - abs(t) ** 1.3), nz * r.uniform(.34, .66)
        k = nz / h * 1.5
        d = np.sqrt(((X - cx) / (R * 1.12)) ** 2 + ((Y - cy) / R) ** 2 + ((Z - cz) / (R * k)) ** 2)
        S = np.maximum(S, 1 - d)
    n = noise3((nz, h, w), (3., 4.5, 4.5 * w / h), seed + 3, 5, .62)
    n += .55 * (.5 - np.abs(noise3((nz, h, w), (5., 9., 9. * w / h), seed + 8, 3, .6)) * 2)      # heads of cauliflower
    D = np.clip(S * 1.05 + n * wisp * 1.15 - .02, 0, 1) * np.clip((h * (flat + .05) - Y + n * h * .10) / (h * .12), 0, 1)
    D = np.clip(D * 2.4, 0, 1)
    edge = np.minimum(np.minimum(X, w - 1 - X) / (w * .05), np.minimum(Y, h - 1 - Y) / (h * .05))
    D *= np.clip(edge, 0, 1)
    # the sun's way through it
    acc, T = np.zeros((nz, w), np.float32), np.empty_like(D)
    for y in range(h):
        k = int(round(sun[0] * y)) - int(round(sun[0] * (y - 1)))
        acc = np.roll(acc, -k, 1) * .985 + D[:, y]
        T[:, y] = np.exp(-acc * shade * 210 / h)
    c, al = np.zeros((h, w, 3), np.float32), np.zeros((h, w), np.float32)
    L, K, M = hexa(light), hexa(dark), hexa(rim)
    low = np.clip(Y[0] / (h * flat), 0, 1)
    for z in range(nz):
        a = 1 - np.exp(-D[z] * thick / nz * 2.2)
        t = T[z]
        col = K + (L - K) * np.clip(t * 1.15, 0, 1)[..., None] + (M * np.clip(t * (1 - t) * 4, 0, 1)[..., None]) * .20
        col = col * (1 - .22 * low * (1 - t))[..., None]
        v = a * (1 - al)
        c += col * v[..., None]
        al += v
    c /= np.maximum(al, 1e-4)[..., None]
    return np.dstack([np.clip(c, 0, 1), np.clip(al, 0, 1)]).astype(np.float32)


def glow(w, h, color, k=.7, pow_=1.9):
    u, v, _, _ = grid(h, w)
    d = np.hypot(u * 2 - 1, v * 2 - 1)
    al = np.clip(1 - d, 0, 1) ** pow_
    al = al + np.random.RandomState(0).uniform(-.5, .5, al.shape) / 255 * 1.6 * (al > .004)   # no rings in the soft light
    return np.dstack([np.broadcast_to(hexa(color), (h, w, 3)), al * k])


# ---------------------------------------------------------------- words with thick shiny edges
FILL = {
    'gold': [(0, '#fff8c8'), (.28, '#ffe069'), (.50, '#f9a81c'), (.54, '#d97a08'), (.80, '#ffc23a'), (1, '#fff0a0')],
    'fire': [(0, '#fff6b4'), (.34, '#ffc12c'), (.58, '#ff6a14'), (.82, '#e3200f'), (1, '#a90b1e')],
    'pink': [(0, '#ffe3f6'), (.36, '#ff8ad6'), (.55, '#f0289c'), (.80, '#b60a78'), (1, '#e84fc0')],
    'ice': [(0, '#ffffff'), (.34, '#c9f4ff'), (.54, '#53c4ff'), (.80, '#1b73e0'), (1, '#6fd0ff')],
    'green': [(0, '#f2ffd0'), (.34, '#a6f25a'), (.54, '#3dbf25'), (.80, '#118a1c'), (1, '#7be04c')],
    'violet': [(0, '#f4e6ff'), (.34, '#cf9bff'), (.54, '#8b3df2'), (.80, '#5a17bd'), (1, '#b077ff')],
    'silver': [(0, '#ffffff'), (.34, '#dfe6f2'), (.50, '#a7b3c9'), (.54, '#7e8ba6'), (.80, '#c7d0e0'), (1, '#f6f9ff')],
    'red': [(0, '#ffd6c8'), (.32, '#ff6a5a'), (.55, '#e3182e'), (.82, '#99061c'), (1, '#f04a4a')],
    'white': [(0, '#ffffff'), (.5, '#eef3ff'), (.56, '#c9d3ea'), (1, '#ffffff')],
    'cyan': [(0, '#f0ffff'), (.34, '#9dfcff'), (.54, '#1fd0e6'), (.80, '#0a8fb4'), (1, '#6ff0ff')],
}
RIM = {
    'gold': [(0, '#fff6c0'), (.35, '#ffcf4a'), (.62, '#b56a08'), (.82, '#7c3c02'), (1, '#ffdf80')],
    'silver': [(0, '#ffffff'), (.35, '#cdd6e6'), (.62, '#76819a'), (.82, '#454f66'), (1, '#e6edf8')],
    'copper': [(0, '#ffe6cc'), (.35, '#f0a060'), (.62, '#9a4a1c'), (.82, '#5a240a'), (1, '#ffc08a')],
    'neon': [(0, '#ffffff'), (.35, '#8ff6ff'), (.62, '#1f9ed0'), (.82, '#0c5a90'), (1, '#c8fbff')],
}


def text_mask(s, size, font=BLACK, spacing=0., room=40, shear=0., line=1.0, arch=0.):
    """A word (lines split by |) as a mask, `size` pixels high, letters set one by one; `shear` leans it, `arch` bends it."""
    f = ImageFont.truetype(font, size)
    rows = s.split('|')
    wide = []
    for row in rows:
        wide.append(sum(f.getlength(c) + spacing * size for c in row) - spacing * size)
    w = int(max(wide) + 2 * room + abs(shear) * size * 1.4)
    asc, desc = f.getmetrics()
    lh = int(size * line)
    h = int(2 * room + lh * (len(rows) - 1) + size * .80 + 2)
    im = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(im)
    for i, row in enumerate(rows):
        x = (w - wide[i]) / 2
        y = room + i * lh - (asc - size * .735)
        for j, c in enumerate(row):
            d.text((x, y), c, fill=255, font=f)
            x += f.getlength(c) + spacing * size
            if j + 1 < len(row):                             # the pair's own distance
                x += f.getlength(c + row[j + 1]) - f.getlength(c) - f.getlength(row[j + 1])
    a = np.asarray(im).astype(np.float32) / 255
    if shear or arch:
        u, v, x, y = grid(h, w)
        X = x + (y - h / 2) * shear
        Y = y - arch * size * (1 - (2 * x / w - 1) ** 2) + arch * size * .5 if arch else y
        a = cv2.remap(a, X.astype(np.float32), np.asarray(Y, np.float32), cv2.INTER_LINEAR)
    return a


def bevel(mask, r, soft=1.1):
    """The height of a shape with round edges r wide, and how its surface leans (x right, y down)."""
    d = cv2.distanceTransform((mask > .5).astype(np.uint8), cv2.DIST_L2, 5)
    d = np.maximum(d - .5 + (mask - .5) * (d < 1.5), 0)
    t = np.clip(d / r, 0, 1)
    H = np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)) * r
    H = cv2.GaussianBlur(H, (0, 0), soft)
    gx, gy = cv2.Sobel(H, cv2.CV_32F, 1, 0, ksize=3) / 8, cv2.Sobel(H, cv2.CV_32F, 0, 1, ksize=3) / 8
    n = np.sqrt(gx * gx + gy * gy + 1)
    return H, -gx / n, -gy / n, 1 / n


def shine(nx, ny, nz, L=(-.42, -.68, .60), pw=34):
    """Light and gloss on a surface."""
    L = np.array(L) / np.linalg.norm(L)
    dif = np.clip(nx * L[0] + ny * L[1] + nz * L[2], 0, 1)
    hv = np.array([L[0], L[1], L[2] + 1])
    hv /= np.linalg.norm(hv)
    return dif, np.clip(nx * hv[0] + ny * hv[1] + nz * hv[2], 0, 1) ** pw


def title(s, fill='gold', rim='gold', size=150, font=BLACK, spacing=.0, shear=0., arch=0., line=1.02, edge=.075, dark='#1a0712', thick=.085, out=.05, gloss=.5, shadow=.55, lines=None, mask=None):
    """A word as of cast metal: a round-edged face in the colours `fill`, a dark groove, a thick shiny rim, a dark outline and a shadow.
    The measures are parts of `size`. Returns RGBA, cut to what is there."""
    room = int(size * (edge + thick + out) * 1.3 + size * .16)
    m = text_mask(s, size, font, spacing, room, shear, line, arch) if mask is None else np.pad(mask, room)
    h, w = m.shape
    m = cv2.GaussianBlur(m, (0, 0), .7)
    _, _, x, y = grid(h, w)
    dout = cv2.distanceTransform((m < .5).astype(np.uint8), cv2.DIST_L2, 5)
    dout = np.where(m >= .5, .5 - m, dout - .5 + (.5 - m) * (dout < 1.5))
    e, t, o = size * edge * .42, size * thick, size * out

    def band(r):
        return np.clip(r - dout + .5, 0, 1)
    rows = s.split('|') if mask is None else ['']
    # how high a point stands in its line of letters, 0 above and 1 below
    yy = (y - room) / max(1., size * .74)
    if len(rows) > 1:
        yy = np.mod(y - room, size * line) / (size * .74)
    yy = np.clip(yy, 0, 1)
    F = FILL[fill] if isinstance(fill, str) else fill
    R = RIM[rim] if isinstance(rim, str) else rim
    c = np.zeros((h, w, 3), np.float32)
    a = np.zeros((h, w), np.float32)

    def lay(col, al):
        nonlocal c, a
        A = al + a * (1 - al)
        c = (col * al[..., None] + c * (a * (1 - al))[..., None]) / np.maximum(A, 1e-4)[..., None]
        a = A
    # shadow
    sh = cv2.warpAffine(band(e + t + o), np.float32([[1, 0, 0], [0, 1, size * .055]]), (w, h))
    lay(np.zeros((h, w, 3), np.float32), cv2.GaussianBlur(sh, (0, 0), size * .035) * shadow)
    lay(np.broadcast_to(hexa(dark) * .55, (h, w, 3)).astype(np.float32), band(e + t + o))
    # the rim: a round bar all about the word
    rm = np.clip(band(e + t), 0, 1)
    ring = np.clip(rm - band(e - 1), 0, 1)
    k = np.clip((dout - e) / t, 0, 1)
    H = np.sqrt(np.clip(1 - (2 * k - 1) ** 2, 0, 1)) * t * .55
    H = cv2.GaussianBlur(H, (0, 0), .9)
    gx, gy = cv2.Sobel(H, cv2.CV_32F, 1, 0, ksize=3) / 8, cv2.Sobel(H, cv2.CV_32F, 0, 1, ksize=3) / 8
    n = np.sqrt(gx * gx + gy * gy + 1)
    nx, ny, nz = -gx / n, -gy / n, 1 / n
    dif, spec = shine(nx, ny, nz, pw=22)
    rc = ramp(np.clip(.52 + .62 * ny + .10 * nx, 0, 1), R) * (.52 + .62 * dif)[..., None] + spec[..., None] * .85
    lay(np.clip(rc, 0, 1), rm)
    lay(np.broadcast_to(hexa(dark), (h, w, 3)).astype(np.float32), band(e))
    # the face
    H, nx, ny, nz = bevel(m, size * edge)
    dif, spec = shine(nx, ny, nz)
    fc = ramp(yy, F) * (.50 + .66 * dif)[..., None]
    top = (1 - step(yy, .40, .47)) * step(nz, .55, .95)
    fc = fc + (1 - fc) * (top * .24 * gloss * 2 * (1 - yy))[..., None]
    fc = fc + spec[..., None] * .62
    fc = fc * (1 - .30 * np.clip(ny, 0, 1))[..., None]
    lay(np.clip(fc, 0, 1), np.clip(m, 0, 1))
    out_ = np.dstack([c, a])
    return cut(out_, box_of(out_, 2, .012))


# ---------------------------------------------------------------- worlds in space
def planet(size, tex, light=(-.62, -.45, .64), air=None, night=.03, room=.10, gamma=.9):
    """A ball in space: tex(lon, lat) -> colours for points of its surface (arrays in radians); `air` = the colour of its atmosphere."""
    R = size / 2
    S = int(size * (1 + 2 * room))
    y, x = np.mgrid[0:S, 0:S].astype(np.float32)
    dx, dy = (x + .5 - S / 2) / R, (y + .5 - S / 2) / R
    d = np.hypot(dx, dy)
    z = np.sqrt(np.clip(1 - d * d, 0, 1))
    lat, lon = np.arcsin(np.clip(-dy, -1, 1)), np.arctan2(dx, z)
    L = np.array(light) / np.linalg.norm(light)
    nl = dx * L[0] + dy * L[1] + z * L[2]
    lit = np.clip(step(nl, -.12, .95), 0, 1) ** gamma
    c = tex(lon, lat) * (night + (1 - night) * lit)[..., None]
    al = np.clip((1 - d) * R + .5, 0, 1)
    if air:
        rim = np.clip(d, 0, 1) ** 5 * (.15 + .85 * np.clip(nl + .25, 0, 1))
        c = c + hexa(air) * (rim * .85)[..., None]
        halo = np.exp(-np.clip(d - 1, 0, 9) / .035) * (d >= 1 - .5 / R) * np.clip(.1 + (dx * L[0] + dy * L[1]) + .25, 0, 1) * .8
        out = np.dstack([np.broadcast_to(hexa(air), (S, S, 3)), halo * step(d, 1 + 2 * room, 1.)])
        a = np.dstack([np.clip(c, 0, 1), al])
        return over(out.astype(np.float32).copy(), a)
    return np.dstack([np.clip(c, 0, 1), al]).astype(np.float32)


def on_ball(tex, lon, lat):
    """Looks a map (h x w, going round) up at points of a ball."""
    h, w = tex.shape[:2]
    return cv2.remap(tex, ((lon / (2 * np.pi) % 1) * (w - 1)).astype(np.float32), ((.5 - lat / np.pi) * (h - 1)).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def craters(h, w, n, seed, small_=.008, big=.05):
    """How craters light and darken a surface lit from the upper left."""
    r, a = np.random.RandomState(seed), np.zeros((h, w), np.float32)
    for _ in range(n):
        s = (small_ + (big - small_) * r.uniform() ** 5) * h
        cx, cy = r.uniform(0, w), r.uniform(0, h)
        q = int(s * 1.8) + 2
        yy, xx = np.mgrid[-q:q + 1, -q:q + 1].astype(np.float32)
        d = np.hypot(xx, yy) / s
        side = -(xx * .7 + yy * .7) / (s * np.maximum(d, .2))
        v = .55 * np.exp(-((d - 1) / .20) ** 2) * side - .42 * (d < .92) * side * d - .10 * (d < 1)
        X, Y = (xx + cx).astype(int) % w, np.clip((yy + cy).astype(int), 0, h - 1)
        a[Y, X] += v * r.uniform(.5, 1)
    return a
