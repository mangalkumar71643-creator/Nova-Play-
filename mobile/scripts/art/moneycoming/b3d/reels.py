"""The reels of Money Coming (in the 412-wide machine): three drums of green glass and one of gold behind a carved gold frame, the gold figures
that run on the green ones and the badges of the special reel.   python3 reels.py [drums frame 1 5 10 0 00 2x 5x 10x respin wheel]"""
from kit import *

WIN = (21, 391, 102)                                        # the window: left, right, high
GREEN = ((21, 108), (111, 198), (201, 288))
SPECIAL = (307, 391)
PILLAR = (290, 305)
W, H = 412, 132                                             # the frame's picture


def drum(x0, x1, mat, r=64.):
    """A cylinder that lies across; its front touches z = 0."""
    n = 160
    v, f = [], []
    for x in (x0, x1):
        for i in range(n):
            a = 2 * math.pi * i / n
            v.append((x - 206, r * math.sin(a), r * math.cos(a) - r))
    for i in range(n):
        j = (i + 1) % n
        f.append((i, j, n + j, n + i))
    return mesh('drum', v, f, mat, True)


def drums():
    """What stands still behind the figures: the drums turn, but plain glass shows nothing of that."""
    fresh()
    green = Mat('green', '#078a36', .42, 0., Coat_Weight=.8, Coat_Roughness=.24, Specular_IOR_Level=.5)
    satin = Mat('satin', '#ffd684', .40, 1.)
    edge = bright('edge', '#ffd468', .2)
    for x0, x1 in GREEN:
        drum(x0 + 1.4, x1 - 1.4, green.m)
        drum(x0, x0 + 1.7, edge, 65.2)
        drum(x1 - 1.7, x1, edge, 65.2)
    drum(SPECIAL[0] + 1.4, SPECIAL[1] - 1.4, satin.m)
    drum(SPECIAL[0], SPECIAL[0] + 1.7, edge, 65.2)
    drum(SPECIAL[1] - 1.7, SPECIAL[1], edge, 65.2)
    box(-206, -80, 206, 80, -90, -66, Mat('back', '#020302', .8).m, 0)
    world((('#0a0804', 0.), ('#3a3020', .40), ('#c8c0a8', .56), ('#ffffff', .70), ('#8a8470', .84), ('#14120c', 1.)), .62)
    area((0, 130, 260), 440, 1000000, '#ffffff', size_y=110)
    area((0, -170, 200), 440, 120000, '#ffe0a0', size_y=60)
    x0, x1, h = WIN
    shot('drums', x1 - x0, h, SC, SM)


def frame():
    fresh()
    g = bright(light='#ffdb70', deep='#7a3804', rough=.17)
    x0, x1, h = WIN
    a, b = (x1 - x0) / 2, h / 2
    m = 6.6                                                 # the moulding's middle, out from the window
    line = []
    for cx, cy, a0 in ((a + m - 5, b + m - 5, 0), (-a - m + 5, b + m - 5, 90), (-a - m + 5, -b - m + 5, 180), (a + m - 5, -b - m + 5, 270)):
        line += [(cx + 5 * math.cos(math.radians(a0 + 9 * i)), cy + 5 * math.sin(math.radians(a0 + 9 * i))) for i in range(11)]
    dense = []
    for p, q in zip(line, line[1:] + line[:1]):
        k = max(1, int(math.dist(p, q) / 4))
        dense += [(p[0] + (q[0] - p[0]) * i / k, p[1] + (q[1] - p[1]) * i / k) for i in range(k)]
    prof = [(7.2, -6), (7.2, 2.5), (6.2, 5.2), (4.6, 5.6), (3.6, 4.6), (2.6, 7.0), (.4, 10.0), (-2.4, 10.4), (-4.4, 8.0), (-5.2, 5.2), (-6.2, 4.6), (-7.0, 2.0), (-7.0, -8)]
    sweep('frame', dense, prof, g, 2., closed=True)
    balls(along([(x * 1. + (0), y) for x, y in offset(dense + dense[:1], -4.9)], 4.6)[:-1], 1.15, 7.2, g)
    # the pillar before the special reel
    c0, c1 = PILLAR[0] - 206 - .5, PILLAR[1] - 206 + .5
    mid = (c0 + c1) / 2
    sweep('pillar', [(mid, -b - 3), (mid, b + 3)], [(7.6, -8), (7.6, 1), (6.6, 4.4), (4.6, 5.0), (3.6, 4.0), (2.2, 7.0), (0, 8.4), (-2.2, 7.0), (-3.6, 4.0), (-4.6, 5.0), (-6.6, 4.4), (-7.6, 1), (-7.6, -8)], g, 0.)
    red = enamel('red', '#c8001c', rough=.06, glow=.16)
    for y in (-27, 27):
        lathe([(5.6, 4), (5.4, 7.4), (4.2, 9.0), (3.2, 8.0)], g, (mid, y, 0), 48)
        balls([(mid, y)], 3.5, 7.0, red, .8)
    lathe([(7.4, 4), (7.2, 8.4), (5.8, 10.4), (4.6, 9.0)], g, (mid, 0, 0), 60)
    balls([(mid, 0)], 4.9, 8.0, red, .8)
    # the four corners: carved leaves
    P = Paint(W, H)
    for x, sx in ((206 - a - 12.5, 1), (206 + a + 12.5, -1)):
        for y, sy in ((H / 2 - b - 12.5, 1), (H / 2 + b + 12.5, -1)):
            corner(P, x, y, sx, sy, 1.55)
    field(P.round(3.6, 2.2) + 11.2, W, H, g, name='corners', keep=P.mask() > .06)
    # the line that counts: a ruby arrow on each side
    for s in (1, -1):
        x = s * (a + 4.6)
        slab('mark', [(x + s * 7.6, 8.4), (x - s * 6.6, 0), (x + s * 7.6, -8.4)][::s], 8, 13.4, g, 1.1, 4)
        slab('stone', [(x + s * 5.4, 4.9), (x - s * 2.8, 0), (x + s * 5.4, -4.9)][::s], 13, 15.6, red, 1.3, 4)
    stage(1.15)
    shot('frame', W, H, SC, SM)


def figure(s):
    """One of the figures on the green reels, 88 x 62 units."""
    fresh()
    w, h = 88, 62
    size, sx = (76, 1.0) if len(s) == 1 else (76, .78)
    face = shaded('face', [(.0, '#b85a00'), (.26, '#f59a0c'), (.50, '#ffd040'), (.66, '#fff7cc'), (.80, '#ffe27a'), (1., '#ffb81e')], -25, 25, .2, .45, .50)
    side = bright('side', '#e89a20', .25, 1.2, '#5a2400')
    dark = Mat('dark', '#1c0c00', .5).m
    for mat, off, z, d, b in ((dark, 1.7, .0, .6, .3), (side, .9, 2.2, 1.2, .5), (face, .0, 4.6, 1.2, 1.0)):
        o = text(s, SLAB, size, mat, (0, 0, z), d, b, offset=off, spacing=.97)
        o.scale = (sx, 1.0, 1)
    bpy.context.view_layer.update()
    fs = [o for o in bpy.context.scene.objects if o.type == 'FONT']
    pts = [o.matrix_world @ mathutils.Vector(c) for o in fs for c in o.bound_box]
    cx, cy = (min(p.x for p in pts) + max(p.x for p in pts)) / 2, (min(p.y for p in pts) + max(p.y for p in pts)) / 2
    for o in fs:
        o.location.x, o.location.y = -cx, -cy
    stage(1.1)
    shot('n' + s, w, h, SC, SM)


OVAL = {'2x': ('#067a30', '#02401a'), '5x': ('#7a12d8', '#34046a'), '10x': ('#d00820', '#58000c'), 'respin': ('#0a5ce8', '#03246a')}


def badge(s):
    """A badge of the special reel, 84 x 62 units: an enamel oval in a beaded gold rim."""
    fresh()
    w, h = 84, 62
    g = bright(light='#ffd866', rough=.16)
    a, b = 38.5, 27.5
    color, deep = OVAL[s]
    prof = [(1.0, -3), (1.0, 2.6), (.3, 5.0), (-1.4, 6.0), (-3.2, 5.0), (-4.0, 2.8), (-4.4, 2.2)]
    sweep('rim', oval(a, b), [(-u, z) for u, z in prof], g, 0., closed=True)
    m = enamel('glass', color, rough=.08, glow=.10)
    v, f = [(0, 0, 4.2)], []
    n, rows = 120, 8
    for r in range(1, rows + 1):
        q = r / rows
        for x, y in oval((a - 3.6) * q, (b - 3.6) * q, n):
            v.append((x, y, 4.2 - 2.2 * q * q))
    for i in range(n):
        f.append((0, 1 + i, 1 + (i + 1) % n))
        for r in range(rows - 1):
            k, k2 = 1 + r * n + i, 1 + r * n + (i + 1) % n
            f.append((k, k + n, k2 + n, k2))
    mesh('dome', v, f, m, True)
    balls(along(oval(a - 5.6, b - 5.6) + [oval(a - 5.6, b - 5.6)[0]], 4.4)[:-1], .95, 3.0, g)
    face = shaded('face', GOLD_TEXT, -14, 14, .14, .9, .36)
    dark = Mat('dark', deep, .5).m
    if s == 'respin':
        # an arrow that runs round, and the word
        for a0, a1 in ((-64, 64), (116, 244)):
            pts = [(20.5 * math.sin(math.radians(t)) * 1.38, 20.5 * math.cos(math.radians(t)) * .92) for t in np.linspace(a0, a1, 50)]
            sweep('run', pts, [(2.0, 2), (1.6, 4.4), (0, 5.4), (-1.6, 4.4), (-2.0, 2)], face, 1.4)
            (px, py), (qx, qy) = pts[-1], pts[-4]
            d = np.array([px - qx, py - qy]) / math.hypot(px - qx, py - qy)
            e = np.array([-d[1], d[0]])
            tip = np.array([px, py])
            slab('head', [tuple(tip + e * 4.6), tuple(tip - e * 4.6), tuple(tip + d * 7.0)][::-1], 3.2, 6.6, face, .8, 3)
        size, word, sx = 15.5, 'RESPIN', .92
    else:
        size, word, sx = (36, s, 1.) if len(s) == 2 else (33, s, .84)
    for mat, off, z, d, bv in ((dark, 1.5, 4.0, .7, .3), (face, 0., 6.4, 1.1, .8)):
        o = text(word, LILITA, size, mat, (0, -.3, z), d, bv if len(word) < 4 else bv * .6, offset=off if len(word) < 4 else off * .8, spacing=1.0)
        o.scale = (sx, 1.06, 1)
    stage(1.05)
    shot('b' + s, w, h, SC, SM)


def wheel():
    """The badge that starts the wheel: the wheel itself, small, with its name on a red band."""
    fresh()
    w, h = 84, 62
    g = bright(light='#ffd866', rough=.16)
    r = 28.5
    lathe([(r, -3), (r, 2.4), (r - .8, 5.0), (r - 2.4, 6.0), (r - 4., 4.6), (r - 4.4, 2)], g, n=120)
    cols = ('#0a9a3a', '#ffc846')
    for i in range(12):
        pts = [polar(3, i * 30 - 15)] + [polar(r - 3.6, i * 30 - 15 + 30 * t / 8) for t in range(9)]
        slab('f', pts[::-1], 1.0, 2.6, enamel(f'e{i}', '#e0081e' if i == 2 else cols[i % 2], rough=.1, glow=.12), .3, 2)
    balls([polar(r - 2.3, i * 30) for i in range(12)], 1.25, 5.0, enamel('w', '#fff2c0', glow=.5))
    lathe([(6.2, 2), (5.8, 5.0), (4.0, 6.4), (.01, 6.8)], g, n=60)
    band = [(-39, 8.5), (-34, 0), (-39, -8.5), (39, -8.5), (34, 0), (39, 8.5)]
    slab('gold', band[::-1], 4.0, 8.6, g, 1.0, 4)
    slab('red', [(x * .955, y * .78) for x, y in band][::-1], 8.0, 10.0, enamel('r', '#c00018', rough=.08, glow=.14), .6, 3)
    face = shaded('face', GOLD_TEXT, -6.5, 6.5, .14, .9, .40)
    dark = Mat('dark', '#4a0008', .5).m
    for mat, off, z, d, bv in ((dark, .8, 9.6, .5, .2), (face, 0., 10.8, .7, .4)):
        o = text('WHEEL', LILITA, 17, mat, (0, -.2, z), d, bv, offset=off, spacing=1.03)
        o.scale = (1., 1.04, 1)
    stage(1.05)
    shot('bwheel', w, h, SC, SM)


if __name__ == '__main__':
    JOBS = {'drums': drums, 'frame': frame, 'wheel': wheel}
    for s in ('1', '5', '10', '0', '00'):
        JOBS[s] = lambda s=s: figure(s)
    for s in OVAL:
        JOBS[s] = lambda s=s: badge(s)
    main(JOBS)
