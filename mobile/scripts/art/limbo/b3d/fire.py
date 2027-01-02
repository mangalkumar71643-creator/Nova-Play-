"""Fire, smoke and the explosion of Limbo: gas that really flows. Each film is a small flow simulation (the gas carries its heat and its smoke
along, hot gas spreads, whirls stay alive, the ground stops it), run in several layers one behind the other and lit like a cloud.
python3 fire.py [flame launch boom]   writes the sheets to GG_TMP"""
import os
import sys
import cv2
import numpy as np
from scipy.fft import dctn, idctn

TMP = os.environ.get('GG_TMP', '/tmp/limbo-b3d')
cv2.setNumThreads(2)


def noise(shape, cell, octaves, rnd, gain=.5):
    out, a = np.zeros(shape, np.float32), 1.
    for o in range(octaves):
        c = max(2., cell / 2**o)
        g = rnd.uniform(-1, 1, (int(shape[0] / c) + 4, int(shape[1] / c) + 4)).astype(np.float32)
        b = cv2.resize(g, None, fx=c, fy=c, interpolation=cv2.INTER_CUBIC)
        out += a * b[int(c):int(c) + shape[0], int(c):int(c) + shape[1]]
        a *= gain
    return out


class Gas:
    """Gas in a box of h x w cells (row 0 on top) with solid walls; u, v = cells a step to the right and down."""

    def __init__(self, h, w):
        self.h, self.w = h, w
        self.u = np.zeros((h, w), np.float32)
        self.v = np.zeros((h, w), np.float32)
        self.q = {}                                         # what it carries: heat, smoke ...
        self.X, self.Y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
        kx, ky = np.pi * np.arange(w) / w, np.pi * np.arange(h) / h
        k = 2 * np.cos(kx)[None] + 2 * np.cos(ky)[:, None] - 4
        k[0, 0] = 1
        self.k = k.astype(np.float32)

    def carry(self, f, cubic=False, back=1.):
        x, y = (self.X - self.u * back).astype(np.float32), (self.Y - self.v * back).astype(np.float32)
        return cv2.remap(f.astype(np.float32), x, y, cv2.INTER_CUBIC if cubic else cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)

    def step(self, swell=None, whirl=.25, drag=.996):
        """One step; `swell` is how fast the gas expands at each place."""
        u, v = self.carry(self.u), self.carry(self.v)
        for n, f in self.q.items():
            self.q[n] = np.clip(self.carry(f, True), 0, 4)
        # keep the whirls alive
        c = cv2.Sobel(v, cv2.CV_32F, 1, 0, ksize=3) / 8 - cv2.Sobel(u, cv2.CV_32F, 0, 1, ksize=3) / 8
        m = cv2.GaussianBlur(np.abs(c), (0, 0), 1.2)
        gx, gy = cv2.Sobel(m, cv2.CV_32F, 1, 0, ksize=3), cv2.Sobel(m, cv2.CV_32F, 0, 1, ksize=3)
        n = np.sqrt(gx * gx + gy * gy) + 1e-4
        u += whirl * (gy / n) * c * 2
        v -= whirl * (gx / n) * c * 2
        # no gas is lost: take out the part of the flow that piles it up
        d = np.zeros_like(u)
        d[:, 1:-1] += (u[:, 2:] - u[:, :-2]) / 2
        d[1:-1] += (v[2:] - v[:-2]) / 2
        if swell is not None:
            d -= swell
        p = idctn(dctn(d, type=2, workers=2) / self.k, type=2, workers=2)
        u[:, 1:-1] -= (p[:, 2:] - p[:, :-2]) / 2
        v[1:-1] -= (p[2:] - p[:-2]) / 2
        self.u, self.v = u * drag, v * drag


STOPS = np.array([0., .12, .26, .42, .60, .80, 1.])
RAMP = np.array([[40, 6, 2], [110, 18, 4], [214, 52, 6], [255, 112, 14], [255, 178, 40], [255, 232, 130], [255, 255, 236]], np.float32) / 255


def hot(t):
    """The colour of glowing gas."""
    return np.stack([np.interp(t, STOPS, RAMP[:, k]) for k in range(3)], -1).astype(np.float32)


def shade(d, toward, depth=34, k=.055, soft=2.2):
    """How much light reaches each place of a cloud of density d from the side `toward` (x, y; y down), and how it turns to that light."""
    acc, s = np.zeros_like(d), d
    for i in range(1, 6):                                   # smoke between here and the light, looked at in doubling steps
        st = depth / 31 * 2 ** (i - 1)
        M = np.float32([[1, 0, -toward[0] * st], [0, 1, -toward[1] * st]])
        acc += st * cv2.warpAffine(cv2.GaussianBlur(d, (0, 0), .6 + st * .4), M, d.shape[::-1])
    b = cv2.GaussianBlur(np.minimum(d, 1.6), (0, 0), soft)
    gx, gy = cv2.Sobel(b, cv2.CV_32F, 1, 0, ksize=3), cv2.Sobel(b, cv2.CV_32F, 0, 1, ksize=3)
    turn = -(gx * toward[0] + gy * toward[1]) * 1.1
    return np.exp(-k * acc), np.clip(turn, -.6, .6)


def over(dst, rgb, a):
    """Lays a layer on top (colour premultiplied)."""
    dst[..., :3] = dst[..., :3] * (1 - a[..., None]) + rgb
    dst[..., 3] = dst[..., 3] * (1 - a) + a


def sheet(name, frames, cols):
    """Writes the pictures of a film row by row into one picture."""
    h, w = frames[0].shape[:2]
    rows = -(-len(frames) // cols)
    out = np.zeros((rows * h, cols * w, 4), np.float32)
    for i, f in enumerate(frames):
        a = np.clip(f[..., 3:], 0, 1)
        c = np.where(a > 1e-3, f[..., :3] / np.maximum(a, 1e-3), 0)
        out[i // cols * h:(i // cols + 1) * h, i % cols * w:(i % cols + 1) * w] = np.concatenate([np.clip(c, 0, 1), a], -1)
    o = (out * 255 + .5).astype(np.uint8)
    cv2.imwrite(os.path.join(TMP, name + '.png'), cv2.cvtColor(o, cv2.COLOR_RGBA2BGRA))
    print(name, len(frames), 'pictures of', (w, h), '->', o.shape[:2][::-1])


def edge(h, w, m=.10, bottom=True):
    """Fades out towards the picture's edges, so that nothing is ever cut off."""
    x = np.clip(np.minimum(np.arange(w), np.arange(w)[::-1]) / (m * w), 0, 1)
    y = np.clip(np.arange(h) / (m * h), 0, 1) * (np.clip(np.arange(h)[::-1] / (m * h), 0, 1) if bottom else 1)
    e = (x * x * (3 - 2 * x))[None] * (y * y * (3 - 2 * y))[:, None]
    return e.astype(np.float32)


def boom(n=20, size=400):
    """The explosion: balls of burning gas burst out of the rocket, tear open, cool from white to dark red and leave smoke; sparks fly."""
    S, layers, sub, K = size, [], 2, 6
    for L in range(K):
        rnd = np.random.RandomState(60 + L)
        g = Gas(S, S)
        heat, smoke = np.zeros((S, S), np.float32), np.zeros((S, S), np.float32)
        far = .050 + .030 * (K - 1 - L) / K                 # the layers at the back reach further out
        for k in range(5 + 2 * (L < K - 2)):                # each layer is a handful of fire balls with their own speed
            a, r = rnd.uniform(0, 2 * np.pi), S * far * rnd.uniform(.15, 1.25)
            x, y, R = S / 2 + r * np.cos(a), S / 2 + r * np.sin(a), S * rnd.uniform(.026, .058)
            d = np.hypot(g.X - x, g.Y - y) / R
            b = np.clip(1.25 - d + .34 * noise((S, S), 16, 3, rnd), 0, 1).astype(np.float32)
            heat, smoke = np.maximum(heat, b * rnd.uniform(.95, 1.6)), np.maximum(smoke, b)
            p = np.exp(-d**2 / 2.6) * rnd.uniform(8., 19.)
            g.u += (np.cos(a) * p).astype(np.float32)
            g.v += (np.sin(a) * p - .8 * np.exp(-d**2 / 2)).astype(np.float32)
        mix = .5 + .5 * np.clip(noise((S, S), 22, 4, rnd) * 1.25, -1, 1)
        g.q = {'heat': heat, 'smoke': smoke, 'mix': mix.astype(np.float32)}
        fr = []
        for i in range(n * sub):
            q = g.q
            sm = np.minimum(q['smoke'], 1)
            swell = .225 * np.clip(q['heat'], 0, 1.3) * np.exp(-i / 7.)
            g.u += .42 * noise((S, S), 22, 3, rnd) * sm
            g.v += .42 * noise((S, S), 22, 3, rnd) * sm - .035 * np.minimum(q['heat'], 1)
            g.step(swell, whirl=.6, drag=.955)
            q = g.q
            t, m = q['heat'], q['mix']
            cool = (.010 + .050 * t**2) * (.45 + 1.9 * m)
            q['smoke'] = np.clip(q['smoke'] + 1.2 * np.minimum(cool, .08) * (t > .06), 0, 1.9) * (.993 if i < 14 else .972)
            q['heat'] = np.maximum(t - cool, 0) * .987
            if i % sub == 0:
                fr.append([q[k].copy() for k in ('heat', 'smoke', 'mix')])
        layers.append(fr)
    rnd = np.random.RandomState(3)
    sp = [(rnd.uniform(0, 2 * np.pi), rnd.uniform(.16, .50), rnd.uniform(.5, 1.), rnd.uniform(.8, 2.0)) for _ in range(46)]
    E, out = edge(S, S, .06), []
    yy, xx = np.mgrid[:S, :S]
    rr = np.hypot(xx - S / 2, yy - S / 2) / S
    for i in range(n):
        u = i / (n - 1)
        pic = np.zeros((S, S, 4), np.float32)
        ring = np.exp(-((rr - (.06 + .42 * (1 - (1 - u) ** 2.6))) / (.006 + .020 * u)) ** 2) * max(0, 1 - u * 2.1) * .55
        over(pic, np.array([.72, .88, 1.], np.float32) * ring[..., None].astype(np.float32), ring.astype(np.float32))
        air = np.clip(sum(cv2.GaussianBlur(np.minimum(layers[L][i][0], 1), (0, 0), 27) for L in range(K)) * .50, 0, .70) * (1 - u) ** .7
        over(pic, np.array([1., .42, .08], np.float32) * air[..., None], air)
        for L, deg, big in [(L, 137., 1.17) for L in range(K)] + [(L, 0., 1.) for L in range(1, K)]:   # the same gas turned round fills the ball up
            T = cv2.getRotationMatrix2D((S / 2, S / 2), deg, big)
            t, s, m = [cv2.GaussianBlur(cv2.warpAffine(f, T, (S, S), flags=cv2.INTER_CUBIC) if deg else f, (0, 0), .75) for f in layers[L][i]]
            lit, turn = shade(s, (-.6, -.8), 26, .05, 1.8)
            glow = cv2.GaussianBlur(np.minimum(t, 1), (0, 0), 11)
            base = np.array([.33, .29, .36], np.float32) * (.16 + 1.05 * lit * (1 + 1.1 * turn))[..., None]
            base += np.array([1., .36, .07], np.float32) * (glow * .8)[..., None]
            a = np.clip(s * 1.1, 0, 1) ** 1.2 * (1 - np.clip((u - .50) / .50, 0, 1) ** 1.2)
            over(pic, np.clip(base, 0, 1) * a[..., None], a)
            tt = np.clip(t * (1.5 - .78 * m) + .11 * turn * (t > .05), 0, 1)
            fa = np.clip(tt * 2.6, 0, 1) ** 1.35 * (1 - np.clip((u - .68) / .32, 0, 1))
            over(pic, hot(tt) * fa[..., None], fa)
        sparks = np.zeros((S, S), np.float32)
        for a, far, life, w in sp:
            k = u / life
            if k < 1:
                r1, r0 = [far * S * (1 - (1 - min(1, max(0, q))) ** 2.2) for q in (k + .05, k - .05)]
                P = [(int(16 * (S / 2 + r * np.cos(a))), int(16 * (S / 2 + r * np.sin(a) + 14 * k * k))) for r in (r0, r1)]
                cv2.line(sparks, P[0], P[1], float(1 - k**2), 1 if w * (1 - .5 * k) < 1.5 else 2, cv2.LINE_AA, 4)
        halo = np.minimum(cv2.GaussianBlur(sparks, (0, 0), 3.2) * 1.6, .6)
        over(pic, np.array([1., .5, .12], np.float32) * halo[..., None], halo)
        over(pic, np.array([1., .92, .68], np.float32) * sparks[..., None], sparks)
        fl = (np.exp(-(rr / (.13 + .16 * u)) ** 2) * max(0, 1 - u * 6)).astype(np.float32)
        over(pic, np.array([1., .98, .9], np.float32) * fl[..., None], fl)
        out.append(cv2.GaussianBlur(pic, (0, 0), .45) * E[..., None])
    sheet('boom', out, 5)
    return out


def launch(n=15, W=616, H=262):
    """The engine fires at the pad: a jet comes down in the middle, the floor turns it aside and it rolls away to both sides."""
    layers = []
    h, w = 300, 860
    ox = (w - W) // 2
    for L in range(3):
        rnd = np.random.RandomState(7 + L)
        g = Gas(h, w)
        g.q = {'heat': np.zeros((h, w), np.float32), 'smoke': np.zeros((h, w), np.float32)}
        cx, fr = w / 2, []
        for i in range(n * 5):
            on = np.clip(i / 6, 0, 1) * np.clip(1 - (i - 46) / 12, 0, 1)
            jet = np.exp(-((g.X - cx) / (17 + 2.5 * L)) ** 2) * (g.Y > h - 118) * (g.Y < h - 40)
            g.v = g.v * (1 - .85 * jet * on) + 12.5 * jet * on
            side = np.exp(-((g.Y - (h - 20)) / 15) ** 2) * (np.abs(g.X - cx) < 62)
            g.u += on * side * np.sign(g.X - cx) * (2.1 + .5 * L)
            k = .34 * noise((h, w), 30, 3, rnd)
            sm = np.minimum(g.q['smoke'], 1)
            g.u += k * sm
            g.v += .34 * noise((h, w), 30, 3, rnd) * sm - .085 * np.minimum(g.q['heat'], 1) - .022 * sm
            g.q['heat'] = np.maximum(g.q['heat'], jet * on * (1.12 + .2 * noise((h, w), 12, 2, rnd)).astype(np.float32))
            g.q['smoke'] = np.maximum(g.q['smoke'], (jet * on * .85 + side * on * .8 * np.clip(.75 + .6 * noise((h, w), 16, 3, rnd), 0, 1)).astype(np.float32))
            g.step(.05 * np.minimum(g.q['heat'], 1) + .022 * side * on, whirl=.5, drag=.985)
            t = g.q['heat']
            g.q['heat'] = np.maximum(t - .012 - .045 * t**2, 0)
            g.q['smoke'] *= .9945
            if i % 5 == 4:
                fr.append((g.q['heat'].copy(), g.q['smoke'].copy()))
        layers.append(fr)
    out, lo = [], 62                                        # rows of the picture in front of the jet
    E = edge(H, W, .09)
    X = np.arange(W, dtype=np.float32) - W / 2 + .5
    up = np.arange(H - lo, dtype=np.float32)[::-1, None]    # height over the floor
    bare = 1 - np.exp(-((X / 46) ** 4))[None] * np.clip((up - 12) / 22, 0, 1)
    def near(f):
        c = 17                                              # the cloud hardly touches the floor: its lowest rows are left out
        m = cv2.resize(f[:-c][::-1][:int((lo + c) * 2.)], (W, lo + c), interpolation=cv2.INTER_AREA)
        f = np.concatenate([f[:-c], m])
        k = 1 + .07 * (L - 1)                               # the layers differ a little in width and height
        return cv2.warpAffine(f, np.float32([[k, 0, W / 2 * (1 - k)], [0, 1, 8 * (L - 1)]]), (W, H))
    fall = np.concatenate([np.ones(H - lo), np.linspace(1, .55, lo)]).astype(np.float32)[:, None]
    for i in range(n):
        u = i / (n - 1)
        pic = np.zeros((H, W, 4), np.float32)
        for L in range(3):
            t, s = [near(f[h - (H - lo):h, ox:ox + W] * bare) for f in layers[L][i]]
            s = np.maximum(s, np.clip(t * 1.3, 0, 1))
            inner = t * np.exp(-(np.abs(X) / 190) ** 3)[None]
            t = t * np.exp(-(np.abs(X) / (84 + 10 * L)) ** 2.4)[None].astype(np.float32)
            lit, turn = shade(s, (-.62, -.78), 40, .038)
            glow = cv2.GaussianBlur(np.minimum(t, 1), (0, 0), 24) * .75 + cv2.GaussianBlur(np.minimum(inner, 1), (0, 0), 9) * .34 * (.35 + .65 * (1 - lit))
            base = np.array([.80, .85, 1.], np.float32) * ((.30 + .80 * lit * (1 + .8 * turn)) * fall)[..., None]
            base = base * (1 - .5 * np.clip(glow * 2, 0, 1))[..., None] + np.array([1., .46, .12], np.float32) * (glow * 1.5)[..., None]
            a = np.clip(s * 1.15, 0, 1) ** 1.1 * .93 * (1 - np.clip((u - .5) / .5, 0, 1) ** 1.3)
            over(pic, np.clip(base, 0, 1) * a[..., None], a)
            tt = np.clip(t, 0, 1)
            fa = np.clip(tt * 2.2, 0, 1) ** 1.4 * (1 - np.clip((u - .5) / .3, 0, 1))
            over(pic, hot(tt) * fa[..., None], fa)
        out.append(cv2.GaussianBlur(pic, (0, 0), .8) * E[..., None])
    sheet('launch', out, 3)
    return out


def flame(n=12, W=200, H=420):
    """The engine's jet in the flight: a white core in an orange sheath that tears into tongues. It repeats without a seam."""
    P = 420                                                 # rows the tongues travel in one round
    rnd = np.random.RandomState(5)
    def loop(cell, octaves, gain=.55):
        """Noise that repeats after P rows."""
        o, a = np.zeros((P, W), np.float32), 1.
        for k in range(octaves):
            c = cell / 2**k
            r, q = max(2, round(P / (c * 1.9))), int(W / c) + 3
            g = rnd.uniform(-1, 1, (r, q)).astype(np.float32)
            g = np.concatenate([g[-2:], g, g[:3]])
            X, Y = np.meshgrid(np.arange(W) / c + 1, np.arange(P) * r / P + 2)
            o += a * cv2.remap(g, X.astype(np.float32), Y.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
            a *= gain
        return o
    bend, tear, fine = loop(64, 3), loop(40, 4), loop(17, 3)
    at = lambda f, s: np.roll(f, int(round(s)) % P, 0)[:H]
    y = (np.arange(H, dtype=np.float32) / H)[:, None]
    x = np.arange(W, dtype=np.float32)[None] - W / 2 + .5
    out = []
    for i in range(n):
        s = i / n * P
        d = 21 * y**.9 * at(bend, s) + 7 * y * at(fine, 2 * s)
        wide = 27 + 34 * np.maximum(np.sin(np.pi * np.clip(y * 1.05 + .10, 0, 1)), 0) ** .9 - 25 * y
        r = np.abs(x + d) / wide
        k = at(tear, s) * .62 + at(fine, 2 * s) * .38
        body = np.clip(1.16 - r**1.7 - .98 * y**1.5 + k * (.14 + .95 * y), 0, 1.3)
        core = np.exp(-((np.abs(x + d * .5) / (13 * (1 - .75 * y) + 1)) ** 2)) * np.clip(1 - y * 1.75, 0, 1)
        t = np.clip(body * (.80 - .22 * y) + .72 * core, 0, 1)
        a = np.clip(body * 1.9, 0, 1) ** 1.15
        # shock diamonds near the nozzle
        t = np.clip(t + .16 * core * np.cos(y * 46) ** 2, 0, 1)
        g = cv2.GaussianBlur(a, (0, 0), 15) * .55
        pic = np.zeros((H, W, 4), np.float32)
        over(pic, np.array([1., .40, .08], np.float32) * g[..., None], g)
        over(pic, hot(t) * a[..., None], a)
        q = np.sqrt(np.clip(1 - np.clip((17 - np.arange(H)) / 17, 0, 1) ** 2, 0, 1))[:, None]
        top = np.clip((q * 33 - np.abs(x)) / 5 + np.clip(np.arange(H) - 12, 0, 120)[:, None] / 2.5, 0, 1).astype(np.float32)
        out.append(cv2.GaussianBlur(pic, (0, 0), .6) * (top * edge(H, W, .08)[H // 2][None] * np.clip(np.arange(H)[::-1] / 30, 0, 1)[:, None].astype(np.float32))[..., None])
    sheet('flame', out, 6)
    return out


if __name__ == '__main__':
    for k in sys.argv[1:] or ('flame', 'launch', 'boom'):
        {'flame': flame, 'launch': launch, 'boom': boom}[k]()
