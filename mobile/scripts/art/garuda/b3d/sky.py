"""The dusk sky and the finished backdrop of Garuda Gold (scene.webp), laid together from scene.py's parts."""
import os
import sys
import numpy as np
import cv2
from PIL import Image, ImageFilter

TMP = os.environ.get('GG_TMP', '/tmp/garuda-b3d')
W, H = 412, 400
TOP = '#17163f'


def hexc(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)


def noise(w, h, fx, fy, octaves, seed, warp=0.):
    """Smooth cloud noise, stretched by fx / fy cells over the picture, 0..1."""
    r = np.random.RandomState(seed)
    o = np.zeros((h, w), np.float32)
    k = 1.
    for i in range(octaves):
        g = r.rand(int(fy * 2 ** i) + 3, int(fx * 2 ** i) + 3).astype(np.float32)
        o += cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC) * k
        k *= .52
    o -= o.min()
    return o / o.max()


def sky(s):
    w, h = int(W * s), int(H * s)
    t = np.linspace(0, 1, h)[:, None]
    stops = [(0, '#1b1a4e'), (.22, '#2c2468'), (.42, '#4d2c78'), (.56, '#7d3377'), (.68, '#b9465f'), (.78, '#e8743f'), (.87, '#fca53a'), (.94, '#ffd06a'), (1, '#ffc060')]
    p = [a for a, _ in stops]
    c = np.array([hexc(b) for _, b in stops])
    img = np.stack([np.interp(t[:, 0], p, c[:, i]) for i in range(3)], -1)[:, None, :].repeat(w, 1)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    # the sun's glow low in the middle, behind the Garuda
    d = np.hypot((xx - w / 2) / (w * .46), (yy - h * .84) / (h * .30))
    g = np.clip(1 - d, 0, 1)[..., None] ** 1.6
    img = img + (hexc('#ffe9a0') - img) * g * .62
    # thin streaks of cloud, lit from below
    n = noise(w, h, 3.2, 20, 5, 5)
    n2 = noise(w, h, 2.2, 11, 5, 9)
    band = np.exp(-((yy / h - .52) / .20) ** 2)
    a = np.clip((n * .6 + n2 * .5 - .60) * 3.0, 0, 1) * band
    warm = np.clip((yy / h - .30) / .42, 0, 1)[..., None]
    col = hexc('#8a5aa8') * (1 - warm) + hexc('#ff9c6a') * warm
    img = img + (col - img) * a[..., None] * .55
    dark = np.clip((noise(w, h, 2.6, 9, 5, 21) - .55) * 3, 0, 1) * np.exp(-((yy / h - .30) / .22) ** 2)
    img = img * (1 - .30 * dark[..., None])
    # a few first stars
    r = np.random.RandomState(3)
    for _ in range(46):
        x, y, q = r.randint(4, w - 4), int(r.rand() ** 1.5 * h * .46) + 2, r.uniform(.25, .9)
        rad = s * r.uniform(.22, .5)
        m = np.exp(-((xx[y - 4:y + 5, x - 4:x + 5] - x) ** 2 + (yy[y - 4:y + 5, x - 4:x + 5] - y) ** 2) / (2 * rad * rad)) if 4 <= y < h - 5 else None
        if m is not None:
            img[y - 4:y + 5, x - 4:x + 5] += (255 - img[y - 4:y + 5, x - 4:x + 5]) * (m * q * (1 - y / h * 1.6))[..., None]
    return np.clip(img, 0, 255)


def over(base, im, tint=None, haze=None, k=0.):
    """Lays a cut-out over the sky; haze blends its colours towards `haze` by k (k may be a picture)."""
    a = np.asarray(im).astype(np.float32)
    rgb, al = a[..., :3], a[..., 3:] / 255
    if haze is not None:
        q = k if np.isscalar(k) else k[..., None]
        rgb = rgb + (haze - rgb) * q
    if tint is not None:
        rgb = rgb * tint
    return base * (1 - al) + np.clip(rgb, 0, 255) * al


def scene(s):
    T = lambda n: Image.open(os.path.join(TMP, n + '.png')).convert('RGBA').resize((int(W * s), int(H * s)), Image.LANCZOS)
    b = sky(s)
    h, w = b.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    u = yy / h
    # the towers stand in warm haze that thickens to the ground
    hz = np.clip((u - .50) / .42, 0, 1) ** 1.3 * .34 + .15
    near = np.clip(1 - np.abs(xx / w - .5) / .42, 0, 1) * .18
    b = over(b, T('temples'), haze=hexc('#ffb877') * (1 - .35 * (1 - u))[..., None] + 0, k=np.clip(hz + near, 0, .7), tint=np.array([1.0, .96, 1.02]))
    # mist over the ground between the towers and the balustrade
    n = noise(w, h, 4, 6, 4, 2)
    m = np.exp(-((u - .875) / .055) ** 2) * (.45 + .55 * n)
    b = b + (hexc('#ffd6a0') - b) * (m * .46)[..., None]
    b = over(b, T('wall'), haze=hexc('#8a4a58'), k=.10)
    b = over(b, T('ruins'), haze=hexc('#2c1c48'), k=.12)
    # the foot of the picture goes dark under the name plate; the corners too
    b = b * (1 - .42 * np.clip((u - .93) / .07, 0, 1))[..., None]
    v = np.clip(np.hypot((xx / w - .5) / .62, (u - .62) / .80) - .62, 0, 1)
    b = b * (1 - .55 * v)[..., None] + hexc('#120a2c') * (.20 * v)[..., None]
    # the top runs into one colour: the app goes on with it above the picture (SKY in GarudaScene.tsx)
    t = np.clip(1 - u / .09, 0, 1)[..., None] ** .8
    b = b * (1 - t) + hexc(TOP) * t
    return Image.fromarray(np.clip(b, 0, 255).astype(np.uint8))


if __name__ == '__main__':
    scene(float(sys.argv[2])).save(sys.argv[1])
