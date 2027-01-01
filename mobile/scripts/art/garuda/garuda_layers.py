"""Garuda Gold: parts the owner's golden Garuda (owner-garuda-source.jpg, his own picture on black) into the layers that the app moves
(src/screens/garuda/GarudaScene.tsx): the body, the head and two wings, each wing cut into rings round its shoulder so it can bend.

The line between body and wings is drawn by hand below (in the pixels of two 4x enlargements, L and R). Under the body the wings go on:
the feathers are mirrored at the body's edge, in its shade, so no gap shows when a wing turns. Neighbouring rings share a soft seam.

usage: python3 scripts/art/garuda/garuda_layers.py      writes assets/garuda/parts/*.webp, garuda/garudaParts.ts and (GG_TMP) hero.png
"""
import json
import math
import os
import numpy as np
import cv2
from PIL import Image
from scipy import ndimage as ndi

HERE = os.path.dirname(os.path.abspath(__file__))
MOBILE = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
OUT = os.path.join(MOBILE, 'assets', 'garuda', 'parts')
TS = os.path.join(MOBILE, 'src', 'screens', 'garuda', 'garudaParts.ts')
TMP = os.environ.get('GG_TMP', '/tmp/garuda-b3d')
os.makedirs(OUT, exist_ok=True)
os.makedirs(TMP, exist_ok=True)

UNIT = 366 / 1107          # machine units per pixel: the wings span 366 of the machine's 412 units
Q = 86
im = cv2.imread(os.path.join(HERE, 'owner-garuda-source.jpg'))
H, W = im.shape[:2]


def L(x, y):
    return (330 + x / 4, 330 + y / 4)


def R(x, y):
    return (600 + x / 4, 330 + y / 4)


def spline(p, n=12):
    p = np.array(p, float)
    q = np.vstack([p[0] * 2 - p[1], p, p[-1] * 2 - p[-2]])
    o = []
    for i in range(1, len(q) - 2):
        a, b, c, d = q[i - 1], q[i], q[i + 1], q[i + 2]
        for t in np.linspace(0, 1, n, endpoint=False):
            o.append(.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3))
    o.append(p[-1])
    return np.array(o)


# from the neck down the collar, the shoulder's ornament, the shoulder, the arm band and the arm
LEFT = [L(*p) for p in [(850, 262), (800, 318), (772, 352), (740, 384), (700, 400), (645, 404), (605, 380), (568, 338), (560, 380), (556, 430), (572, 470), (578, 486), (556, 508), (532, 548), (512, 596), (499, 646), (493, 700), (490, 742), (470, 770), (446, 802), (422, 842), (417, 872), (426, 910), (434, 944), (424, 984), (414, 1006), (392, 1038), (364, 1072), (340, 1110)]]
RIGHT = [R(*p) for p in [(196, 262), (255, 302), (318, 338), (372, 362), (430, 372), (500, 370), (560, 345), (600, 312), (621, 284), (617, 330), (602, 380), (576, 425), (556, 446), (600, 440), (640, 470), (669, 520), (689, 580), (700, 645), (705, 692), (716, 700), (746, 742), (788, 790), (803, 842), (796, 892), (791, 940), (776, 978), (792, 1004), (814, 1050), (826, 1070), (842, 1110)]]
PIVOT_L, PIVOT_R = (522., 418.), (708., 424.)                       # the shoulders
EDGE = [0, 112, 150, 188, 226, 262, 296, 330, 364, 396, 428, 460, 492, 524, 600]   # where the rings part (pixels from the shoulder)
REACH = 548.                                                        # the longest feather
SEAM = 13.

P = im[:, :, ::-1].astype(np.float32)
m = P.max(axis=2)
yy, xx = np.mgrid[0:H, 0:W]

# ---- 1. the figure out of its black background: the dark that reaches in from the edges, and the black seen through the figure
LO, HI, CORE, MIN_HOLE = 10., 60., 14., 120
lab, n = ndi.label(m < HI)
edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
area = ndi.sum(m < CORE, lab, index=np.arange(1, n + 1))
bg = np.isin(lab, list(edge | {i + 1 for i, a in enumerate(area) if a >= MIN_HOLE}))
al = np.where(bg, np.clip((m - LO) / (HI - LO), 0, 1), 1.)
sky = ndi.distance_transform_edt(~(bg & (m < 26)))                  # how far from the open sky
rel = m / np.maximum(ndi.maximum_filter(cv2.GaussianBlur(m, (0, 0), .7), 5), 40)     # how much of an edge pixel he covers: its light against the light just inside
soft = np.clip((rel - .12) / .76, 0, 1)
al = np.where((sky < 4.5) & ~(bg & (m < LO)), np.minimum(1, np.maximum(soft, np.clip((sky - 2.3) / 2.2, 0, 1))), al)   # the painted dark outline comes off
al = np.where(bg & (m < 20), 0, al)
C = np.clip(np.where(al[..., None] > 0, P / np.maximum(al[..., None], .25), 0), 0, 255)
labA, nA = ndi.label(al > .04)
ar = ndi.sum(np.ones_like(al), labA, index=np.arange(1, nA + 1))
keep = labA == (int(np.argmax(ar)) + 1)                             # only the figure (the mark in the picture's corner goes)
keep = ndi.binary_fill_holes(keep) | (ndi.binary_dilation(keep, iterations=2) & (al > 0))
al = np.where(keep, al, 0)
core = (al > .96) & (cv2.GaussianBlur(m, (0, 0), .8) > 70)          # along the outline the colour beside it runs on (no dark line, no dark fringe)
far, (jy, jx) = ndi.distance_transform_edt(~core, return_indices=True)
rim = (far > 0) & ((sky < 7) | (al < .96))
C = np.where(rim[..., None], C[jy, jx], C)


def poly(pts, aa=4):
    a = np.zeros((H * aa, W * aa), np.uint8)
    cv2.fillPoly(a, [np.int32(np.array(pts) * aa)], 255)
    return cv2.resize(a, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255


# ---- 2. the body: inside the hand-drawn lines
ls, rs = spline(LEFT), spline(RIGHT)
B = poly([*ls, (330, 622), (330, 880), (930, 880), (930, 622), *rs[::-1], (662, 400), (694, 384), (700, 330), (712, 200), (640, 140), (600, 120), (560, 140), (488, 200), (503, 330), (512, 380)])
# The feathers in the gaps between the arms and the body stay with the body (they would look cut off when the wings turn), and so do
# the pearls and the neck above the hand-drawn line.
B = np.where((xx >= 524) & (xx <= 704) & (yy < 445), 1., B)

# ---- 3. the wings: what is not body, and a little more of them under it
solid = B < .02
good = solid & (al > .97)
d, (iy, ix) = ndi.distance_transform_edt(~good, return_indices=True)
my, mx = np.clip(2 * iy - yy, 0, H - 1), np.clip(2 * ix - xx, 0, W - 1)
ok = good[my, mx] & (d < 30)
sy, sx = np.where(ok, my, iy), np.where(ok, mx, ix)
rr = np.where(xx < 615, np.hypot(xx - PIVOT_L[0], yy - PIVOT_L[1]), np.hypot(xx - PIVOT_R[0], yy - PIVOT_R[1]))
fill = (B >= .02) & (d < 46) & ((al * B) > .5) & (rr < 198) & (yy > 402) & ((xx < 524) | (xx > 704))
lip = (B >= .02) & (d < 5) & ((al * B) > .3) & ~fill & ((xx < 524) | (xx > 704))                 # a lip under the body's edge, so no light shows between the two
fill |= lip
w = fill.astype(np.float32)
F = cv2.GaussianBlur(C[sy, sx] * w[..., None], (0, 0), 1.7) / np.maximum(cv2.GaussianBlur(w, (0, 0), 1.7), 1e-3)[..., None]
shade = (.72 - .16 * np.clip(d / 18, 0, 1))[..., None]                # as dark as the feathers beside the body (below), and darker inwards
wing_rgb = np.where(fill[..., None], F * shade, C)
wing_a = np.where(B < .5, al, 0.)
wing_a = np.where(fill, np.where(lip, 1., np.clip((196 - rr) / 5, 0, 1)), wing_a)
wing_a = np.where(~fill & (B >= .5), 0, wing_a)
# loose threads of the painted outline in the gaps beside the arms come off
ball = np.hypot(*np.mgrid[-4:5, -4:5]) <= 4.2
firm = ndi.binary_dilation(ndi.binary_opening(wing_a > .4, ball), iterations=2)
beside = ndi.distance_transform_edt(B < .5) < 16
wing_a = np.where(beside & (yy > 560) & ~firm, 0, wing_a)
near = ndi.distance_transform_edt(B < .5)                           # the body's shade on the feathers beside it
wing_rgb = np.where(~fill[..., None], wing_rgb * (1 - .28 * np.exp(-near / 9.))[..., None], wing_rgb)

# ---- 4. the head: sharp against the sky, soft where it lies on the chest; the body keeps the neck under it
hm = poly([(500, 395), (506, 330), (488, 200), (560, 140), (600, 120), (640, 140), (712, 200), (697, 330), (690, 385), (664, 400), (652, 424), (640, 440), (622, 452), (604, 456), (588, 452), (570, 442), (556, 425), (546, 406), (530, 396)])
k = np.clip((yy.astype(np.float32) - 396) / 10, 0, 1)
head_a = al * B * (hm * (1 - k) + cv2.GaussianBlur(hm, (0, 0), 3.2) * k)
body_a = al * B * (1 - poly([(480, 100), (720, 100), (720, 401), (664, 401), (648, 408), (556, 408), (545, 401), (480, 401)]))

parts = []


def sm(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def save(name, rgb, a, **more):
    ys, xs = np.where(a > .004)
    x0, x1, y0, y1 = max(xs.min() - 3, 0), min(xs.max() + 4, W), max(ys.min() - 3, 0), min(ys.max() + 4, H)
    A, r = np.clip(a[y0:y1, x0:x1], 0, 1), rgb[y0:y1, x0:x1]
    f = os.path.join(OUT, name + '.webp')
    Image.fromarray(np.dstack([np.clip(r, 0, 255), A * 255]).astype(np.uint8), 'RGBA').save(f, 'WEBP', quality=Q, method=6)
    parts.append(dict(name=name, x=int(x0), y=int(y0), w=int(x1 - x0), h=int(y1 - y0), kb=os.path.getsize(f) / 1024, **more))


for s, (px, py), msk in (('l', PIVOT_L, xx < 615), ('r', PIVOT_R, xx >= 615)):
    r = np.hypot(xx - px, yy - py)
    for i in range(len(EDGE) - 1):
        a = wing_a * msk
        if i > 0:
            a = a * sm((r - (EDGE[i] - SEAM)) / (2 * SEAM))
        if i < len(EDGE) - 2:
            a = a * (1 - sm((r - (EDGE[i + 1] + SEAM - 3)) / 9.))
        save(f'wing-{s}{i}', wing_rgb, a, wing=s, ring=i)
save('body', C, body_a)
save('head', C, head_a)

# ---- 5. the whole figure, for the WILD tile and for checking the seams
whole = Image.new('RGBA', (W, H), (0, 0, 0, 0))
for p in parts:
    whole.alpha_composite(Image.open(os.path.join(OUT, p['name'] + '.webp')).convert('RGBA'), (p['x'], p['y']))
whole.save(os.path.join(TMP, 'hero.png'))

u = lambda v: f'{v * UNIT:.2f}'.rstrip('0').rstrip('.')
pt = lambda p: f'[{u(p[0])}, {u(p[1])}]'
rings = [min(1, ((EDGE[i] + min(EDGE[i + 1], REACH)) / 2) / REACH) if i else 0.06 for i in range(len(EDGE) - 1)]
eyes = [(573.5, 351), (629, 351)]
sparks = [((603, 190), 1.0, .06), ((570, 531), .95, .24), ((563, 692), 1.1, .47), ((786, 540), .8, .66), ((640, 690), .7, .82), ((118, 120), .9, .36), ((1120, 130), .9, .92)]
with open(TS, 'w') as f:
    f.write("// Written by scripts/art/garuda/garuda_layers.py: where each part of the Garuda sits, in units of the 412-wide machine.\n")
    f.write("import type { ImageSourcePropType } from 'react-native';\n\n")
    f.write("export type GarudaPart = { name: string; wing?: 'l' | 'r'; ring: number; img: ImageSourcePropType; x: number; y: number; w: number; h: number };\n\n")
    f.write(f"export const HERO_W = {u(W)};\nexport const HERO_H = {u(H)};\n")
    f.write(f"/** The shoulders, where the wings turn. */\nexport const PIVOT_L = {pt(PIVOT_L)} as const;\nexport const PIVOT_R = {pt(PIVOT_R)} as const;\n")
    f.write(f"/** How far out each ring of a wing lies: 0 the shoulder, 1 the tips. */\nexport const RINGS = [{', '.join(f'{r:.3f}' for r in rings)}];\n")
    f.write(f"export const EYES = [{', '.join(pt(e) for e in eyes)}];\n")
    f.write(f"/** Where his jewels flash: x, y, size, and when (0..1 of the slow clock). */\nexport const SPARKS = [{', '.join(f'[{u(p[0])}, {u(p[1])}, {s}, {t}]' for p, s, t in sparks)}];\n\n")
    f.write('export const PARTS: GarudaPart[] = [\n')
    for p in parts:
        wing = f"wing: '{p['wing']}', " if 'wing' in p else ''
        f.write(f"  {{ name: '{p['name']}', {wing}ring: {p.get('ring', 0)}, img: require('../../../assets/garuda/parts/{p['name']}.webp'), x: {u(p['x'])}, y: {u(p['y'])}, w: {u(p['w'])}, h: {u(p['h'])} }},\n")
    f.write('];\n')
print(f"{len(parts)} parts, {sum(p['kb'] for p in parts):.0f} KB")
