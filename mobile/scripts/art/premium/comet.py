"""The fire round a flying ball: it wraps the ball and streams away below it. The film repeats without a seam. (Like Limbo's flame, by noise.)
python3 comet.py   -> GG_TMP/comet-NN.png"""
import os
import sys
import cv2
import numpy as np
from PIL import Image
sys.path[:0] = [os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'limbo', 'b3d')]
from fire import edge, hot, over  # noqa: E402

TMP = os.environ.get('GG_TMP', '/tmp/premium-b3d')
N, W, H = 12, 260, 560                                              # pictures; their size
CX, CY, R = 130., 104., 66.                                         # the ball in them
P = 640                                                             # rows the tongues travel in one round


def film():
    rnd = np.random.RandomState(8)

    def loop(cell, octaves, gain=.55, long=1.9):
        o, a = np.zeros((P, W), np.float32), 1.
        for k in range(octaves):
            c = cell / 2**k
            r, q = max(2, round(P / (c * long))), int(W / c) + 3
            g = rnd.uniform(-1, 1, (r, q)).astype(np.float32)
            g = np.concatenate([g[-2:], g, g[:3]])
            X, Y = np.meshgrid(np.arange(W) / c + 1, np.arange(P) * r / P + 2)
            o += a * cv2.remap(g, X.astype(np.float32), Y.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
            a *= gain
        return o
    bend, tear, fine = loop(84, 3), loop(52, 4, .58, 2.4), loop(21, 3, .55, 2.2)
    at = lambda f, s: np.roll(f, int(round(s)) % P, 0)[:H]
    y = np.arange(H, dtype=np.float32)[:, None]
    x = np.arange(W, dtype=np.float32)[None] - CX + .5
    dy = y - CY
    for i in range(N):
        s = i / N * P
        down = np.clip(dy / (H - CY), 0, 1)                          # 0 at the ball's middle, 1 at the tip
        d = 30 * down ** .9 * at(bend, s) + 9 * down ** .5 * at(fine, 2 * s)
        # half the width of the fire: round the ball above, a long tongue below
        over_ = np.sqrt(np.clip(1 - (dy / (R * 1.28)) ** 2, 0, 1)) * R * 1.28
        tail = (R * 1.28) * (1 - down ** 1.12) ** .92 * (1 + .10 * np.sin(np.pi * np.clip(down * 1.6, 0, 1)))
        half = np.where(dy < 0, over_, tail) + 1e-3
        r = np.abs(x + d) / half
        k = at(tear, s) * .62 + at(fine, 2 * s) * .38
        body = np.clip(1.20 - r ** 2.1 - .62 * down ** 1.4 + k * (.26 + .95 * down ** .7), 0, 1.35)
        ring = np.exp(-((np.hypot(x, dy) - R * .98) / (R * .17)) ** 2) * (.9 + .3 * k)          # brightest where it leaves the ball
        q = np.clip(dy / R + 1, 0, 1)
        core = np.exp(-((np.abs(x + d * .6) / (R * .74 * (1 - .8 * down) + 2)) ** 2)) * np.clip(1 - down * 1.55, 0, 1) * q * q * (3 - 2 * q)
        t = np.clip(body * (.72 - .20 * down) + .34 * core + .36 * np.clip(ring, 0, 1), 0, 1)
        a = np.clip(body * 1.75, 0, 1) ** 1.2
        g = cv2.GaussianBlur(a.astype(np.float32), (0, 0), 17) * .55
        pic = np.zeros((H, W, 4), np.float32)
        over(pic, np.array([1., .38, .06], np.float32) * g[..., None], g)
        over(pic, hot(t) * a[..., None], a.astype(np.float32))
        # sparks that are left behind
        q = np.random.RandomState(3)
        sp = np.zeros((H, W), np.float32)
        for _ in range(26):
            x0, y0, v, life = q.uniform(-.9, .9) * R, q.uniform(0, 1), q.uniform(.7, 1.1), q.uniform(.5, 1)
            u = (y0 + i / N) % 1
            yy = CY + R * .4 + u * (H - CY) * v
            xx = CX + x0 * (1 + .9 * u) + 7 * np.sin(9 * u + x0)
            if u < life:
                cv2.line(sp, (int(xx * 16), int(yy * 16)), (int((xx + x0 * .03) * 16), int((yy + 7) * 16)), float(1 - (u / life) ** 2), 1, cv2.LINE_AA, 4)
        halo = np.minimum(cv2.GaussianBlur(sp, (0, 0), 3) * 1.7, .6)
        over(pic, np.array([1., .5, .12], np.float32) * halo[..., None], halo)
        over(pic, np.array([1., .93, .7], np.float32) * sp[..., None], sp)
        out = cv2.GaussianBlur(pic, (0, 0), .55) * edge(H, W, .06)[..., None]
        al = np.clip(out[..., 3:], 0, 1)
        c = np.where(al > 1e-3, out[..., :3] / np.maximum(al, 1e-3), 0)
        Image.fromarray((np.clip(np.concatenate([c, al], -1), 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(TMP, f'comet-{i:02d}.png'))
    print('comet', N, 'pictures of', (W, H))


if __name__ == '__main__':
    film()
