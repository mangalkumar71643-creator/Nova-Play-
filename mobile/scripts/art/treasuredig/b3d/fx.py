"""The soft things, drawn straight into pixels: the wash that runs up the sand and back, the crests that roll in, glitter on the water, and
the light, smoke and sparks round a find.  python3 fx.py"""
from kit import *
from beach import UP, W as BW, shore
from PIL import Image


def save(name, rgbv, a):
    """Straight colours and their cover, 0..1."""
    im = np.concatenate([np.clip(rgbv, 0, 1), np.clip(a, 0, 1)[..., None]], -1)
    Image.fromarray((im * 255 + .5).astype(np.uint8), 'RGBA').save(os.path.join(TMP, f'{name}.png'))


def hexa(c):
    c = c.lstrip('#')
    return np.array([int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def lace(shape, size, seed, thin):
    return np.exp(-(noise(shape, size, seed, 2) / thin) ** 2)


K = 2.                                                      # pixels a unit for what lies on the water
WASH = (BW, 150.)                                           # its top edge lies at y = 210
CREST = (BW, 84.)


def wash():
    """Thin water with a lacy edge: its lower border runs along the shore. Two of them, so that no wave is like the last."""
    for k, seed in enumerate((41, 57)):
        h, w = int(WASH[1] * K), int(WASH[0] * K)
        x = (np.arange(w) + .5) / K - BW / 2
        y = 210 - (np.arange(h) + .5) / K                   # picture coordinates of the beach: the strip from y = 210 down to 60
        X, Y = np.meshgrid(x, y)
        wob = gaussian_filter(np.random.default_rng(seed).standard_normal(w + 200), 26)[100:-100]
        wob = wob / wob.std() * 3.4
        d = Y - (shore(x) - 20 + wob)[None]                 # how far inside the water
        inn = smooth(-.6, .8, d)
        la, la2 = lace((h, w), 9, seed, .30), lace((h, w), 17, seed + 1, .22)
        foam = np.exp(-((d - 2.2) / 2.3) ** 2) + .80 * la * (1 - smooth(3, 22, d)) * smooth(0, 2, d) + .5 * la2 * (1 - smooth(12, 46, d)) * smooth(2, 8, d)
        foam = np.clip(foam, 0, 1)
        body = .30 * (1 - smooth(26, 74, d))                # the thin water itself
        a = inn * np.clip(body + foam * .95, 0, 1)
        col = hexa('#bff4ea') * (1 - foam[..., None]) + foam[..., None]
        shade = .22 * np.exp(-((d + 1.6) / 1.5) ** 2) * (1 - inn)                                             # its little shadow on the sand
        save(f'wash{k}', np.where((inn > .02)[..., None], col, hexa('#5a3a1c')), np.maximum(a, shade))


def crest():
    """A roller far out: light water behind a broken white line that follows the bay."""
    h, w = int(CREST[1] * K), int(CREST[0] * K)
    x, y = (np.arange(w) + .5) / K - BW / 2, CREST[1] / 2 - (np.arange(h) + .5) / K
    X, Y = np.meshgrid(x, y)
    bow = .5 * (shore(x) - 117)
    wob = gaussian_filter(np.random.default_rng(3).standard_normal(w + 200), 40)[100:-100]
    d = Y - (bow - 24 + wob / wob.std() * 3)[None]
    some = smooth(-.55, .8, noise((h, w), 90, 8, 1))
    la = lace((h, w), 8, 5, .34)
    line = np.exp(-(d / 1.9) ** 2) * (.45 + .55 * some)
    spill = la * np.where(d > 0, np.exp(-d / 9), 0) * some * .85
    light = .26 * np.where(d > 0, np.exp(-(d / 17) ** 2), np.exp(-(d / 3) ** 2))
    dark = .20 * np.where(d < 0, np.exp(-((d + 5) / 4.5) ** 2), 0)
    foam = np.clip(line + spill, 0, 1)
    edge = smooth(0, 60, BW / 2 - np.abs(X))
    a = np.clip(foam + light, 0, 1) * (.35 + .65 * edge)
    col = hexa('#8ff2ea') * (1 - foam[..., None]) + foam[..., None]
    save('crest', np.where((dark > a)[..., None], hexa('#06608a'), col), np.maximum(a, dark))


def glints():
    """Sunlight that twinkles on the waves: two sets that take turns."""
    for k, seed in enumerate((5, 6)):
        g = np.random.default_rng(seed)
        w, h = int(BW * K), int(240 * K)
        A = np.zeros((h, w))
        for _ in range(230):
            x, y = g.uniform(0, w), h * g.uniform(0, 1)
            lim = (UP - shore(x / K - BW / 2) - 12) * K
            if y > lim:
                continue
            near = math.exp(-((x / K - 170) / 130) ** 2)    # most of them under the sun
            if g.uniform() > .30 + .7 * near:
                continue
            r, s = g.uniform(1.4, 4.2) * K, g.uniform(.45, 1)
            x0, x1, y0, y1 = int(max(0, x - 2 * r)), int(min(w, x + 2 * r)), int(max(0, y - r)), int(min(h, y + r))
            yy, xx = np.mgrid[y0:y1, x0:x1]
            dx, dy = (xx - x) / r, (yy - y) / r
            A[y0:y1, x0:x1] = np.maximum(A[y0:y1, x0:x1], s * np.maximum(np.exp(-(dx * 1.1) ** 2 - (dy * 7) ** 2), .8 * np.exp(-(dx * 6) ** 2 - (dy * 2.6) ** 2)))
        save(f'glint{k}', np.broadcast_to(hexa('#fffbe0'), (h, w, 3)), A)


def polar_(n):
    y, x = np.mgrid[0:n, 0:n]
    x, y = (x + .5) / n * 2 - 1, 1 - (y + .5) / n * 2
    return np.hypot(x, y), np.arctan2(y, x), x, y


def lights():
    r, a, x, y = polar_(256)
    q = np.exp(-(r / .40) ** 2) * (1 - smooth(.7, 1, r))
    save('glow', hexa('#ffb82e') * (1 - q[..., None]) + hexa('#fff6d0') * q[..., None], np.clip(.95 * np.exp(-(r / .42) ** 2) + .16 * (1 - r), 0, 1) * (1 - smooth(.72, 1, r)))
    r, a, x, y = polar_(512)
    g = np.random.default_rng(2)
    v = np.zeros_like(r)
    for i in range(16):
        c, wd, s = 2 * math.pi * i / 16 + g.uniform(-.06, .06), g.uniform(.05, .11), g.uniform(.5, 1)
        d = np.abs((a - c + math.pi) % (2 * math.pi) - math.pi)
        v += s * np.exp(-(d / wd) ** 2)
    v = np.clip(v, 0, 1) * smooth(.05, .22, r) * (1 - smooth(.30, 1, r)) ** 1.1
    save('rays', np.broadcast_to(hexa('#ffe489'), (512, 512, 3)), v * .9)
    r, a, x, y = polar_(96)
    s = np.exp(-(np.abs(x) * 20) ** 1.25) * np.exp(-(np.abs(y) * 2.5) ** 1.6) + np.exp(-(np.abs(y) * 20) ** 1.25) * np.exp(-(np.abs(x) * 2.5) ** 1.6)
    save('spark', np.broadcast_to(hexa('#fffdee'), (96, 96, 3)), np.clip(s + np.exp(-(r / .11) ** 2) + .25 * np.exp(-(r / .34) ** 2), 0, 1) * (1 - smooth(.85, 1, r)))
    n = 192
    r, a, x, y = polar_(n)                                  # dust
    t = noise((n, n), 15, 6, 3)
    body = np.clip(1 - smooth(.30, .92, r + .13 * t), 0, 1)
    lit = np.clip(.5 + .22 * t + .34 * (y * .7 - x * .5), 0, 1)
    save('puff', hexa('#c9975c') * (1 - lit[..., None]) + hexa('#fff0d0') * lit[..., None], body * .78)
    r, a, x, y = polar_(128)                                # a soft shadow
    save('blob', np.broadcast_to(hexa('#2c1606'), (128, 128, 3)), .62 * (1 - smooth(.1, 1, r)) ** 1.5)


if __name__ == '__main__':
    run({'wash': wash, 'crest': crest, 'glints': glints, 'lights': lights})
