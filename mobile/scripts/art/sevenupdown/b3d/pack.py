"""Turns the renders (PNGs in GG_TMP) into assets/sevenupdown/*.webp, paints the cloth boxes, and writes the paths of the dice for the app
(src/screens/sevenupdown/moves.ts).   python3 pack.py [names]"""
import cv2
from PIL import Image, ImageDraw, ImageFont
from kit import *

ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'sevenupdown')
os.makedirs(OUT, exist_ok=True)
SLAB = os.path.join(HERE, '..', 'AlfaSlabOne.ttf')
JOBS, total = {}, 0


def job(f):
    JOBS[f.__name__.strip('_')] = f
    return f


def save(name, im, q=84, aq=86):
    global total
    f = os.path.join(OUT, name + '.webp')
    im.save(f, 'WEBP', quality=q, alpha_quality=aq, method=6)
    total += os.path.getsize(f)
    print(f'{name:12s} {im.width}x{im.height} {os.path.getsize(f) / 1024:6.1f} KB')


def arr(name):
    return np.asarray(Image.open(os.path.join(TMP, name + '.png')).convert('RGBA')).astype(np.float32) / 255


def img(a):
    return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))


def sheet(names, cols):
    a = [arr(n) for n in names]
    h, w = a[0].shape[:2]
    rows = math.ceil(len(a) / cols)
    out = np.zeros((rows * h, cols * w, 4), np.float32)
    for i, p in enumerate(a):
        out[i // cols * h:(i // cols + 1) * h, i % cols * w:(i % cols + 1) * w] = p
    return out


def noise(h, w, seed, sizes=((1.2, 1.), (3., .6), (9., .5))):
    r, out = np.random.RandomState(seed), np.zeros((h, w), np.float32)
    for s, k in sizes:
        g = r.normal(0, 1, (int(h / s) + 3, int(w / s) + 3)).astype(np.float32)
        out += k * cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC)
    return out / out.std()


LOOP_COLS, LAND_COLS = 8, 8          # (no sheet wider than 2048: old phones cannot draw it)


@job
def films():
    m = load_moves()
    for i in (0, 1):
        save(f'loop{i}', img(sheet([f'loop_{i}_{f:02d}' for f in range(m['loop']['n'])], LOOP_COLS)), 78, 80)
        for v in range(1, 7):
            save(f'land{i}_{v}', img(sheet([f'land_{i}_{v}_{f:02d}' for f in range(m['land']['n'])], LAND_COLS)), 78, 80)
            save(f'rest{i}_{v}', img(arr(f'rest_{i}_{v}')), 88, 92)


@job
def shades():
    """The shadows on the cloth (alpha kept whole: with fewer steps the soft shadows show rings)."""
    m = load_moves()
    for kind, cols in (('loop', LOOP_COLS), ('land', LAND_COLS), ('rest', 1)):
        a = arr('shade_rest') if kind == 'rest' else sheet([f'shade_{kind}_{f:02d}' for f in range(m[kind]['n'])], cols)
        a[..., :3] = (.01, .07, .02)
        a[..., 3] = np.clip(cv2.GaussianBlur(a[..., 3], (0, 0), 1.) * 1.15, 0, 1)
        save(f'shade_{kind}', img(a), 40, 100)


@job
def table():
    save('table', img(arr('table')).convert('RGB'), 82)


@job
def dome():
    a = arr('dome_back')
    h, w = a.shape[:2]
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    k = np.minimum.reduce([x, y, w - 1 - x, h - 1 - y]) / (w * .11)       # its shadow ends softly before the edge of the picture
    a[..., 3] *= np.clip(k, 0, 1) ** 1.5 * (1 - np.clip(1 - k, 0, 1) ** 2)
    save('dome_back', img(a), 88, 90)
    f, g = arr('dome_front'), arr('dome_front_k')           # what it covers; what it throws back, seen on black
    lit = g[..., :3]
    al = np.clip(np.maximum(f[..., 3], lit.max(-1)), 1e-4, 1)
    save('dome_front', img(np.dstack([lit / al[..., None], al])), 88, 92)


@job
def numbers():
    for n in ('down', 'seven', 'up'):
        save('num_' + n, img(arr('num_' + n)), 90, 95)
    a = arr('num_small')
    h, w = a.shape[0] // 2, a.shape[1] // 6
    for i, n in enumerate(range(2, 13)):
        save(f'n{n}', img(a[i // 6 * h:(i // 6 + 1) * h, i % 6 * w:(i % 6 + 1) * w]), 90, 95)


@job
def pieces():
    for v in (0, 1, 5, 10, 50, 100, 500):
        save(f'chip{v}', img(arr(f'chip_{v}')), 88, 92)
    for n in ('btn_again', 'btn_double', 'btn_undo', 'btn_clear', 'arch', 'clock', 'medal_down', 'medal_seven', 'medal_up', 'plate'):
        save(n, img(arr(n)), 88, 92)
    save('bar', img(arr('bar')).convert('RGB'), 84)


@job
def cloth():
    """The three large boxes and the cloth under the board."""
    px = 3
    for name, w, word, top, low in (('box_down', 140, 'DOWN', (48, 186, 44), (14, 122, 24)), ('box_seven', 104, 'LUCKY', (28, 152, 232), (6, 96, 172)), ('box_up', 140, 'UP', (250, 78, 60), (190, 22, 22))):
        W, H = w * px, 128 * px
        y, x = np.mgrid[0:H, 0:W].astype(np.float32)
        t = (y / H)[..., None]
        c = np.array(top, np.float32) * (1 - t) + np.array(low, np.float32) * t
        c *= 1 + .05 * noise(H, W, 5)[..., None]
        v = np.hypot((x / W - .5) * 1.5, (y / H - .42) * 1.5)
        c *= np.clip(1.12 - .42 * v**2, 0, 1.12)[..., None]
        im = Image.fromarray(np.clip(c, 0, 255).astype(np.uint8)).convert('RGBA')
        size = 10
        while ImageFont.truetype(SLAB, size + 1).getlength(word) < W * .9 and size < 50 * px:
            size += 1
        f = ImageFont.truetype(SLAB, size)
        ink = Image.new('L', (W, H))
        ImageDraw.Draw(ink).text((W / 2, H - 27 * px), word, 255, f, 'mm')
        k = np.asarray(ink).astype(np.float32) / 255
        down, up = np.roll(k, 2, 0), np.roll(k, -2, 0)
        a = np.asarray(im).astype(np.float32)
        a[..., :3] = a[..., :3] * (1 - .20 * np.clip(up - k, 0, 1))[..., None]                       # pressed into the cloth: dark above, light below
        a[..., :3] += (255 - a[..., :3]) * (.17 * k + .22 * np.clip(down - k, 0, 1))[..., None]
        # the frame: a fine gold line inside a dark one, round corners
        m = Image.new('L', (W * 2, H * 2))
        ImageDraw.Draw(m).rounded_rectangle((0, 0, W * 2 - 1, H * 2 - 1), 7 * px * 2, 255)
        r = Image.new('L', (W * 2, H * 2))
        ImageDraw.Draw(r).rounded_rectangle((2, 2, W * 2 - 3, H * 2 - 3), 7 * px * 2, 0, 255, int(1.5 * px * 2))
        g = Image.new('L', (W * 2, H * 2))
        ImageDraw.Draw(g).rounded_rectangle((9, 9, W * 2 - 10, H * 2 - 10), 6 * px * 2, 0, 255, int(.8 * px * 2))
        m, r, g = (np.asarray(q.resize((W, H), Image.LANCZOS)).astype(np.float32) / 255 for q in (m, r, g))
        gold = np.array([255, 226, 140], np.float32) * (1 - .35 * t) + np.array([0, 0, 0], np.float32)
        a[..., :3] = a[..., :3] * (1 - r[..., None]) + gold * r[..., None]
        a[..., :3] *= (1 - .45 * g)[..., None]
        a[..., 3] = 255 * m
        save(name, img(a / 255), 88, 92)
    W, H = 412, 440
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    t = (y / H)[..., None]
    c = np.array([4, 150, 102], np.float32) * (1 - t) + np.array([0, 88, 58], np.float32) * t
    c *= (1 + .035 * noise(H, W, 8))[..., None]
    c *= np.clip(1.08 - .32 * np.hypot(x / W - .5, (y / H - .35) * .9)**2, 0, 1.1)[..., None]
    save('felt', img(c / 255), 80)


@job
def moves():
    m = load_moves()
    sub = m['sub']

    def way(kind):
        out = []
        for d in m[kind]['dice']:
            p = project(np.array(d['p'])[::sub])
            out.append('{ x: [%s], y: [%s] }' % tuple(', '.join(f'{v:.1f}'.rstrip('0').rstrip('.') for v in q) for q in (p[0], -p[1])))
        return ',\n    '.join(out)
    touch = min(t for d in m['land']['dice'] for t in d['touch'] if t > .4)
    ts = f"""// Made by scripts/art/sevenupdown/b3d/pack.py. Do not edit.
/** Where the two dice are in every picture of a film: units from the middle of the cloth in the dome, x to the right, y down. */
export const FPS = {FPS};
export const LOOP = {{
  n: {m['loop']['n']},
  cols: {LOOP_COLS},
  way: [
    {way('loop')},
  ],
}};
export const LAND = {{
  n: {m['land']['n']},
  cols: {LAND_COLS},
  /** Seconds after the start of the last throw when the first die is heard on the cloth. */
  heard: {touch:.2f},
  way: [
    {way('land')},
  ],
}};
"""
    f = os.path.join(ROOT, 'src', 'screens', 'sevenupdown', 'moves.ts')
    os.makedirs(os.path.dirname(f), exist_ok=True)
    open(f, 'w').write(ts)
    print('moves.ts', len(ts))


if __name__ == '__main__':
    for n in sys.argv[1:] or JOBS:
        JOBS[n]()
    print(f'{total / 1024:.0f} KB')
