"""Puts the renders together for the app: assets/penalty/*.webp and src/screens/penalty/penaltyParts.ts.   python3 -I pack.py"""
import glob
import json
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import poses as P
import stage as S

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
OUT, TS = f'{ROOT}/assets/penalty', f'{ROOT}/src/screens/penalty/penaltyParts.ts'
os.makedirs(OUT, exist_ok=True)
os.makedirs(os.path.dirname(TS), exist_ok=True)
total = 0
SCENE_ONLY = 'scene' in sys.argv          # python3 -I pack.py scene: a quick look at the stadium, nothing else is written


def save(name, im, q=82):
    global total
    f = f'{OUT}/{name}.webp'
    im.save(f, 'WEBP', quality=q, alpha_quality=88, method=6)
    total += os.path.getsize(f)
    print(f'{name:12s} {im.width}x{im.height} {os.path.getsize(f) / 1024:6.1f} KB')


def grade(a, sat=1.22, contrast=1.10, light=1.05):
    """Colour and punch for the players. a = floats 0..1, rgb first."""
    c = a[..., :3]
    grey = c @ np.array([.3, .59, .11])
    c = grey[..., None] + (c - grey[..., None]) * sat
    c = (c - .42) * contrast + .42
    a[..., :3] = np.clip(c * light, 0, 1)
    return a


def rgba(f):
    return np.asarray(Image.open(f).convert('RGBA')).astype(np.float32) / 255


def over(back, a):
    return back * (1 - a[..., 3:]) + a[..., :3] * a[..., 3:]


# ---- films ----
parts = []
for (kind, move) in {} if SCENE_ONLY else P.FILMS:
    j = json.load(open(f'{S.TMP}/film/{kind}-{move}.json'))
    px, pics = j['px'], j['pictures']
    ims, rel = [], []
    for i, p in enumerate(pics):
        a = rgba(f'{S.TMP}/film/{kind}-{move}-{i:02d}.png')
        ys, xs = np.where(a[..., 3] > .02)
        ax, ay = round(p['pelvis'][0] * px), round(p['pelvis'][1] * px)
        ims.append((a, p['box'][0] - ax, p['box'][1] - ay, ax, ay))
        rel.append((xs.min() + p['box'][0] - ax, ys.min() + p['box'][1] - ay, xs.max() + 1 + p['box'][0] - ax, ys.max() + 1 + p['box'][1] - ay))
    rel = np.array(rel)
    l, t, r, b = rel[:, 0].min() - 3, rel[:, 1].min() - 3, rel[:, 2].max() + 3, rel[:, 3].max() + 3
    w, h = int(r - l), int(b - t)
    cols = min(len(pics), 2040 // w)
    rows = -(-len(pics) // cols)
    sheet = np.zeros((rows * h, cols * w, 4), np.float32)
    for i, (a, bx, by, _, _) in enumerate(ims):
        x, y = int(bx - l), int(by - t)
        cell = np.zeros((h, w, 4), np.float32)
        x0, y0 = max(0, x), max(0, y)
        x1, y1 = min(w, x + a.shape[1]), min(h, y + a.shape[0])
        cell[y0:y1, x0:x1] = a[y0 - y:y1 - y, x0 - x:x1 - x]
        sheet[i // cols * h:(i // cols + 1) * h, i % cols * w:(i % cols + 1) * w] = cell
    sheet = grade(sheet)
    name = f'{kind}-{move}'
    save(name, Image.fromarray((np.clip(sheet, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA'))
    n = lambda v: round(float(v), 4)
    first = P.FILMS[kind, move]
    parts.append(dict(name=name, at=[n(v) for v in first], x=[n((q[3] + l) / px) for q in ims], y=[n((q[4] + t) / px) for q in ims], w=n(w / px), h=n(h / px), cols=cols, rows=rows,
                      foot=[[n(c) for c in p['foot']] for p in pics], up=[n(p['up']) for p in pics]))

# ---- the stadium ----
SC = f'{S.TMP}/scene'
far = rgba(f'{SC}/far.png')[..., :3]
H, W = far.shape[:2]
far = cv2.GaussianBlur(far, (0, 0), 1.7)
far = grade(far, 1.2, 1.05, 1.35)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32) / W
bloom = cv2.GaussianBlur(np.clip(far - .55, 0, 1), (0, 0), 14)
far = far + bloom * .5
# the floodlights in the upper corners, and their haze
lamps = np.zeros((H, W), np.float32)
for cx in (.055, .945):
    for r in range(3):
        for c in range(5):
            x, y = (cx + (c - 2) * .0165) * W, (.032 + r * .0165) * W
            cv2.circle(lamps, (round(x * 16), round(y * 16)), round(5.4 * 16), 1., -1, cv2.LINE_AA, 4)
    far *= 1 - .9 * np.exp(-(np.maximum(0, np.abs(xx - cx) - .045) / .004) ** 2 - (np.maximum(0, np.abs(yy - .048) - .030) / .004) ** 2)[..., None] * .8
glow = sum(k * cv2.GaussianBlur(lamps, (0, 0), s) for k, s in ((1.2, 6), (1.6, 22), (2.6, 70)))
streak = cv2.GaussianBlur(lamps, (0, 0), sigmaX=46, sigmaY=1.4) * 1.3
far = 1 - (1 - np.clip(far, 0, 1)) * (1 - np.clip((lamps * 1.0 + glow + streak)[..., None] * np.array([.86, .93, 1.]), 0, 1))
pitch = rgba(f'{SC}/pitch.png')
pitch[..., :3] = np.clip(pitch[..., :3] * 2.0, 0, 1) ** .92
pitch = grade(pitch, 1.12, 1.06, .96)
pool = np.exp(-((xx - .5) / .55) ** 2 - ((yy - .78) / .34) ** 2)[..., None]
pitch[..., :3] = np.clip(pitch[..., :3] * (.72 + .48 * pool), 0, 1)
goal, rest = rgba(f'{SC}/goal.png'), rgba(f'{SC}/net-rest.png')
goal[..., :3] = np.clip(goal[..., :3] * 1.42, 0, 1)
back = over(far, pitch)
# a soft shade inside the goal, so that the net and the keeper stand out
x0, y0 = S.screen([-S.GOAL_W / 2, 1, S.GOAL_H])
x1, y1 = S.screen([S.GOAL_W / 2, 1, 0])
inside = ((xx > x0) & (xx < x1) & (yy > y0) & (yy < y1)).astype(np.float32)
inside = cv2.GaussianBlur(inside, (0, 0), 7)[..., None]
back = back * (1 - .30 * inside)


def whole(net):
    a = over(over(back, net), goal)
    v = 1 - .34 * np.clip(np.hypot((xx - .5) / .72, (yy - .52) / .74) - .55, 0, 1)[..., None] ** 1.5
    return np.clip(a * v, 0, 1)


def to8(a):
    return (a * 255 + .5).astype(np.uint8)


calm = whole(rest)
save('stadium', Image.fromarray(to8(calm)), 80)
nets = []
if SCENE_ONLY:
    sys.exit()
for z in range(6):
    pics = [whole(rgba(f'{SC}/net-{z}-{k}.png')) for k in range(3)]
    d = np.max([np.abs(p - calm).max(-1) for p in pics], 0)
    d = cv2.GaussianBlur(d, (0, 0), 3)
    ys, xs = np.where(d > .035)
    l, t, r, b = max(0, xs.min() - 6), max(0, ys.min() - 6), min(W, xs.max() + 7), min(H, ys.max() + 7)
    # fades into the picture below at its rim
    edge = np.zeros((b - t, r - l), np.float32)
    edge[6:-6, 6:-6] = 1
    edge = cv2.GaussianBlur(edge, (0, 0), 2.5)
    row = np.concatenate([np.dstack([p[t:b, l:r], edge]) for p in pics], 1)
    im = Image.fromarray(to8(np.clip(row, 0, 1)), 'RGBA')
    im = im.resize((round(im.width * .8 / 3) * 3, round(im.height * .8)), Image.LANCZOS)
    save(f'net-{z}', im, 74)
    nets.append([round(float(v) / W, 4) for v in (l, t, r - l, b - t)])

# ---- ball and shadow ----
n = 104
sheet = Image.new('RGBA', (4 * n, 4 * n))
for i in range(16):
    a = grade(rgba(f'{S.TMP}/ball/{i:02d}.png'), 1, 1.05, 1.22)
    sheet.paste(Image.fromarray(to8(a), 'RGBA').resize((n - 4, n - 4), Image.LANCZOS), (i % 4 * n + 2, i // 4 * n + 2))
save('ball', sheet, 86)
y, x = np.mgrid[-1:1:64j, -1:1:192j]
a = np.zeros((64, 192, 4), np.float32)
a[..., 3] = np.clip(1 - np.hypot(x, y), 0, 1) ** 1.1 * .9
save('shadow', Image.fromarray(to8(a), 'RGBA'), 80)

# ---- where the ball is while he holds it ----
catch = {}
for move in ('mid-high', 'mid-low'):
    at, end = P.film(P.KEEPER[move])
    rows = []
    for t in np.arange(.5, end + .001, .07):
        p = at(t)
        mid = sum(np.array(p[f'hand_{s}']) + .13 * np.array(p[f'fingers_{s}']) / np.linalg.norm(p[f'fingers_{s}']) for s in 'lr') / 2
        rows.append([round(float(v), 3) for v in (t, mid[0], mid[1] - .12, mid[2])])
    catch[move] = rows

with open(TS, 'w') as f:
    f.write('// Written by scripts/art/penalty/pack.py. Everything is measured in widths of the stadium picture; film times are seconds (a round of `ready`: 0..1).\n\n')
    f.write('export interface Film {\n  img: number;\n  /** The moment each picture appears, and where its upper left corner lies. */\n  at: readonly number[];\n  x: readonly number[];\n  y: readonly number[];\n'
            '  w: number;\n  h: number;\n  cols: number;\n  rows: number;\n  /** The ground under him, and how high his hips are (metres). */\n  foot: readonly (readonly number[])[];\n  up: readonly number[];\n}\n\n')
    f.write(f'/** The camera: {S.FAR:g} m in front of the goal, {S.UP:g} m up. */\nexport const CAMERA = {{ far: {S.FAR:g}, up: {S.UP:g}, lens: {S.F:.4f}, horizon: {S.HORIZON:.4f} }};\n')
    f.write(f'export const HIGH = {S.HIGH};\n')
    gx, gy = S.screen([-S.GOAL_W / 2, 0, S.GOAL_H])
    f.write(f'/** The goal mouth: left, top, width, height. */\nexport const GOAL = [{gx:.4f}, {gy:.4f}, {2 * (.5 - gx):.4f}, {S.LINE - gy:.4f}] as const;\n\n')
    f.write('export const FILMS = {\n')
    for p in parts:
        name = p.pop('name')
        f.write(f"  '{name}': {{\n    img: require('../../../assets/penalty/{name}.webp'),\n" + ''.join(f'    {k}: {json.dumps(v)},\n' for k, v in p.items()) + '  },\n')
    f.write('} satisfies Record<string, Film>;\n\n')
    f.write('/** The net pushed out behind each zone, three pictures side by side: left, top, width, height. */\nexport const NETS: readonly { img: number; box: readonly number[] }[] = [\n')
    for z, b in enumerate(nets):
        f.write(f"  {{ img: require('../../../assets/penalty/net-{z}.webp'), box: {json.dumps(b)} }},\n")
    f.write('];\n\n/** Where the ball is while the keeper holds it: seconds after the kick, x, y, z in metres. */\n')
    f.write(f"export const CATCH = {{ high: {json.dumps(catch['mid-high'])}, low: {json.dumps(catch['mid-low'])} }};\n")
print(f'total {total / 1024:.0f} KB')
