#!/usr/bin/env python3
"""
Turns the 3D renders (scene.py: the man at the table with a clear background, and the glossy floor) into the loading
screen's pictures in assets/bootwall:
  scene.webp   1240 x 900, clear above the floor: the floor with the wall's reflection, the neon line at the wall's foot, the man
  top.webp / top2.webp   1240 x 460: the LED ceiling and the neon line over the wall (two light patterns that change over)
  smoke.webp   one soft puff of cigar smoke
  logo.webp    our logo (the "N" in its ring over NOVA PLAY) without its black square, for the LED ceiling

  python3 mobile/scripts/bootwall/make-scene.py <render_a.png> <render_f.png>
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

OUT = Path(__file__).resolve().parent.parent.parent / "assets" / "bootwall"
W, R, HALF = 1240, 1500.0, 498.0                       # the wall is a cylinder of radius R, HALF = half its height
ROW0 = 160                                             # the render's row that becomes row 0 of scene.webp
FOOT = 62                                              # scene.webp's row where the wall ends (at the middle)

def lin(a, lo, hi): return np.clip((a - lo) / (hi - lo), 0, 1)
def sag(x): return HALF * (np.sqrt(1 + ((x - W / 2) / R) ** 2) - 1)      # the wall is taller towards the sides

def neon(h, line, spread):
    """A glowing red line along y = line(x), as (rgb, alpha) that fades out to the sides."""
    ys, xs = np.mgrid[0:h, 0:W].astype(float); d = np.abs(ys - line(xs)); side = np.clip(1 - (np.abs(xs - W / 2) / 600) ** 3, 0, 1)
    core = np.exp(-(d / 1.7) ** 2) * side; glow = np.exp(-d / spread) * side * .62; wide = np.exp(-d / (spread * 4)) * side * .22
    rgb = np.stack([255 * np.ones_like(d), 40 + 190 * core, 58 + 165 * core], -1); return rgb, np.clip(core + glow + wide, 0, 1)

def over(rgb, a, rgb2, a2):
    o = a2 + a * (1 - a2); return np.where(o[..., None] > 0, (rgb2 * a2[..., None] + rgb * (a * (1 - a2))[..., None]) / np.maximum(o, 1e-6)[..., None], 0), o

def grade(rgb, gamma=1.18, sat=1.22, gain=1.10):
    x = np.clip(rgb / 255 * gain, 0, 1) ** gamma; x = x * x * (3 - 2 * x) * .45 + x * .55
    g = (x @ [.3, .59, .11])[..., None]; return np.clip(g + (x - g) * sat, 0, 1) * 255

def scene(fa, ff):
    man = Image.open(fa).convert("RGBA"); fl = Image.open(ff).convert("RGBA").resize(man.size, Image.LANCZOS)
    H = 900; box = (0, ROW0, W, ROW0 + H)
    a = np.asarray(man.crop(box)).astype(float); ma = a[..., 3] / 255; m = grade(a[..., :3])
    ys, xs = np.mgrid[0:H, 0:W].astype(float)
    # the light falls off towards the chair's foot and the sides
    m = m * (1 - .97 * lin(ys, 600, 850) ** 1.1)[..., None] * (1 - .45 * lin(np.abs(xs - W / 2), 330, 640) ** 1.4)[..., None]
    # floor: the wall's reflection, blurred (the wall moves, the reflection only shimmers), darker towards us
    f = Image.new("RGB", (W, H)); f.paste(fl.convert("RGB").crop((0, 183, W, 183 + H - 20)), (0, 20)); f.paste(fl.convert("RGB").crop((0, 183, W, 184)).resize((W, 20)), (0, 0))
    blur = np.asarray(f.filter(ImageFilter.BoxBlur(38)).filter(ImageFilter.GaussianBlur(26))).astype(float); fine = np.asarray(f.filter(ImageFilter.GaussianBlur(9))).astype(float)
    b = grade(blur * .78 + fine * .22, 1.35, 1.25, .95) * np.array([1.0, .50, .62]) + np.array([26, 2, 9])
    b *= (1 - .55 * lin(ys, FOOT, 240) - .45 * lin(ys, 300, 620)).clip(0, 1)[..., None] * (1 - .55 * lin(np.abs(xs - W / 2), 300, 620))[..., None]
    line = lambda x: FOOT + sag(x)
    fa_ = lin(ys, line(xs) - 1, line(xs) + 1); rgb, al = b, fa_
    n, na = neon(H, lambda x: line(x) + 3, 11); rgb, al = over(rgb, al, n, na * .95)
    # a dark edge round the man so that he stands off the bright wall
    sh = np.asarray(Image.fromarray((ma * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(14))).astype(float) / 255
    rgb, al = over(rgb, al, np.zeros_like(rgb), np.clip(sh, 0, 1) * .55); rgb, al = over(rgb, al, m, ma)
    al = np.maximum(al, lin(ys, 500, 560))
    im = Image.fromarray(np.dstack([rgb, al * 255]).clip(0, 255).astype("uint8"), "RGBA"); im.save(OUT / "scene.webp", quality=80, alpha_quality=88, method=6); return im

def top(seed, name):
    H = 460; rng = np.random.default_rng(seed); c, g = 18, 3.4; n_x, n_y = W // c + 1, H // c
    ys, xs = np.mgrid[0:H, 0:W].astype(float); ix, iy = (xs // c).astype(int), (ys // c).astype(int).clip(0, n_y)
    base = rng.random((n_y + 1, n_x)) ** 2.6 * .55 + .07; hot = rng.random((n_y + 1, n_x)) > .955; base[hot] = 1.0
    fall = np.linspace(0, 1, n_y + 1)[:, None] ** 2.1; cx = 1 - np.abs(np.linspace(-1, 1, n_x))[None] ** 2.4 * .8
    v = (base * fall * cx)[iy, ix]; u, w = xs % c, ys % c; cell = lin(np.minimum(np.minimum(u, c - u), np.minimum(w, c - w)), g / 2 - .6, g / 2 + .8)
    rgb = np.stack([v * 215, v * 14, v * 62], -1) * cell[..., None]
    glow = np.exp(-((ys - H) / 170) ** 2) * np.exp(-((xs - W / 2) / 420) ** 2); rgb += glow[..., None] * np.array([92, 4, 26])
    line = lambda x: H - 14 - sag(x); al = np.ones((H, W)); n, na = neon(H, line, 11)
    rgb, al = over(rgb.clip(0, 255), lin(line(xs) - ys, -2, 2), n, na)
    im = Image.fromarray(np.dstack([rgb, al * 255]).clip(0, 255).astype("uint8"), "RGBA"); im.save(OUT / name, quality=66, alpha_quality=80, method=6); return im

def smoke():
    N = 192; rng = np.random.default_rng(8); ys, xs = np.mgrid[0:N, 0:N].astype(float) / N
    def noise(k):
        g = rng.random((k + 1, k + 1)).astype("float32"); return np.asarray(Image.fromarray(g).resize((N, N), Image.BICUBIC))
    w1, w2 = noise(4) - .5, noise(5) - .5
    body = np.clip(1 - np.hypot(xs - .5 + w1 * .22, ys - .5 + w2 * .22) / .46, 0, 1) ** .8
    # fine curling threads inside the puff
    t = np.sin((xs * 3.1 + ys * 1.2 + w1 * 2.2 + (noise(8) - .5) * .8) * 2 * np.pi); v = body * (.42 + .58 * np.clip(1 - np.abs(t) * 1.1, 0, 1) ** 1.2)
    v *= np.clip(1 - np.hypot(xs - .5, ys - .5) / .5, 0, 1) ** .5
    v = np.asarray(Image.fromarray((v / v.max() * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(1.6))).astype(float)
    Image.fromarray(np.dstack([np.full((N, N), 236), np.full((N, N), 222), np.full((N, N), 226), v * .8]).astype("uint8"), "RGBA").save(OUT / "smoke.webp", quality=80, alpha_quality=100, method=6)

def logo():
    im = Image.open(OUT.parent / "brand" / "novaplay-logo.png").convert("RGB"); w, h = im.size
    a = np.asarray(im.crop((int(w * .26), int(h * .27), int(w * .75), int(h * .82)))).astype(float); hi = a.max(-1)
    al = np.clip((hi - 34) / 90, 0, 1); rgb = np.clip(a / np.maximum(al, .05)[..., None], 0, 255); rgb = np.where(hi[..., None] > 124, a, rgb)
    g = Image.fromarray(np.dstack([rgb, al * 255]).astype("uint8"), "RGBA"); g = g.crop(g.getchannel("A").point(lambda v: 255 if v > 60 else 0).getbbox())
    k = 320 / g.width; g = g.resize((320, round(g.height * k)), Image.LANCZOS); g.save(OUT / "logo.webp", quality=82, alpha_quality=90, method=6); print("logo", g.size)

logo(); scene(sys.argv[1], sys.argv[2]); top(5, "top.webp"); top(11, "top2.webp"); smoke()
for f in sorted(OUT.glob("*.webp")): print(f.name, f.stat().st_size // 1024, "KB", end="  ")
print("\ntotal", sum(f.stat().st_size for f in OUT.glob("*.webp")) // 1024, "KB")
