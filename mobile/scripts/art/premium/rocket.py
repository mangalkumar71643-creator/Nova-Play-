"""Rocket: a heavy launcher with two boosters, and its launch complex at night. Metres; the rocket stands on y = 0.
python3 rocket.py [fly pad logo]"""
from kit import *

BOX = (-6.6, -1.6, 6.6, 43.4)
N = 16


def rocket(lit=False):
    white = striped([(-5, '#eef1fb'), (20.2, '#c4127f'), (21.5, '#eef1fb'), (22.6, '#17141f'), (25.6, '#eef1fb'), (29.3, '#3d1a9e'), (30.1, '#eef1fb')], -5, 50, rough_=.22, name='core')
    bands = striped([(-5, '#eef1fb'), (3.1, '#17141f'), (3.9, '#eef1fb'), (14.6, '#3d1a9e'), (15.3, '#eef1fb'), (16.2, '#c4127f')], -5, 50, rough_=.22, name='side')
    mag, dark, steel, au = paint('#c4127f', .2, deep='#3a0426', ao=1.2), paint('#17141f', .45, .3), metal('#7f8899', .3, '#20242e', .8), golden(.18, 1.)
    fair = [(1.9, 30.4), (1.92, 31.), (2.34, 32.2), (2.36, 35.4)] + [(2.36 * math.sqrt(max(0., 1 - ((y - 35.4) / 6.9) ** 2.1)), y) for y in np.linspace(35.9, 42.25, 15)] + [(0., 42.3)]
    parts = [turned([(1.5, 1.9), (1.9, 2.1), (1.9, 12), (1.9, 30.4)], white), turned(fair, striped([(0, '#eef1fb'), (36.6, '#eef1fb'), (37.6, '#c4127f')], 0, 50, rough_=.2, name='fairing')),
             ring(1.93, .13, au, (0, 22.5, 0)), ring(1.93, .13, au, (0, 25.6, 0)), ring(2.38, .09, au, (0, 35.4, 0)), ring(2.02, .07, au, (0, 37.6, 0)), turned([(.0, 43.3), (.05, 43.2), (.10, 42.3), (.3, 42.05)], au)]
    bell = [(.30, 1.9), (.36, 1.5), (.52, .9), (.70, .3), (.78, -.05), (.74, -.05), (.64, .35), (.45, .95), (.0, 1.4)]
    hot = light('#ffb45a', 7.)
    for x, z in ((0, 0), (-.95, .25), (.95, .25), (-.5, -.9), (.5, -.9)):
        parts += [turned([(r, y + .2) for r, y in bell], steel, (x, 0, z), n=40)] + ([turned([(0, .7), (.5, .7)], hot, (x, 0, z), n=24)] if lit else [])
    parts += [turned([(1.55, .9), (1.62, 2.1)], dark, n=64)]
    for s in (-1, 1):
        b = [turned([(1.0, 1.1), (1.24, 1.5), (1.24, 16.3)], bands, n=64), turned([(1.24, 16.2)] + [(1.24 * (1 - ((y - 16.2) / 5.5) ** 1.75), y) for y in np.linspace(16.8, 21.5, 12)] + [(.0, 21.7)], mag, n=64),
             ring(1.26, .10, au, (0, 16.2, 0), n=64), ring(1.26, .07, au, (0, 1.6, 0), n=64), turned([(r * 1.25, y * 1.1) for r, y in bell], steel, n=48), turned([(1.0, .7), (1.06, 1.2)], dark, n=48)]
        if lit:
            b.append(turned([(0, .6), (.66, .6)], hot, n=24))
        # a swept fin with a gold edge
        for a in ((0, 62, -62) if s > 0 else (180, 118, 242)):
            f = group([slab([(1.1, 6.4), (2.05, 4.3), (2.95, 1.9), (3.0, .55), (2.5, .5), (1.9, 1.5), (1.1, 2.0)], -.12, .12, mag, .08), tube([(1.16, 6.4, 0), (2.08, 4.3, 0), (3.0, 1.9, 0), (3.03, .55, 0)], .10, au, 10)], turn=(0, a, 0))
            b.append(f)
        # a grid fin near its top
        g = [block(-.62, 17.0, .0, .62, 18.1, .12, dark, .03)] + [block(-.62 + .31 * i - .03, 17.0, .1, -.62 + .31 * i + .03, 18.1, .26, steel) for i in range(5)] + [block(-.62, 17.0 + .27 * i - .03, .1, .62, 17.0 + .27 * i + .03, .26, steel) for i in range(5)]
        b.append(group(g, (0, -2.4, 1.16), (-8, 0, 0)))
        parts.append(group(b, (3.22 * s, 0, 0)))
        for y in (4.2, 13.2):
            parts += [tube([(1.7 * s, y, .5), (2.3 * s, y + .25, .5)], .13, steel, 10), tube([(1.7 * s, y, -.5), (2.3 * s, y + .25, -.5)], .13, steel, 10)]
    # a cable duct, hatches, a row of windows and the star
    parts += [block(-.16, 3.2, 1.84, .16, 19.6, 2.06, dark, .05), block(.62, 26.3, 1.62, 1.1, 28.6, 1.86, paint('#d7dcec', .3), .06)]
    win = glass('#06243e', glow='#5fdcff', k=1.5)
    for i, y in enumerate((31.9, 33.1, 34.3)):
        parts += [group([ring(.34, .09, au, axis='Z', n=40), ball((0, 0, -.02), (.33, .33, .1), win, seg=24)], (0, y, 2.2 if i == 0 else 2.34))]
    star = [(math.sin(math.pi * i / 5) * (1.0 if i % 2 == 0 else .42), math.cos(math.pi * i / 5) * (1.0 if i % 2 == 0 else .42)) for i in range(10)]
    parts.append(group([slab(star, -.05, .12, au, .05)], (0, 28., 1.9), (0, 0, 0), .85))
    return group(parts, name='rocket')


def lamps(fire=0.):
    sky(NIGHT, .55)
    studio(21, (0, 20, 0), key='#fff0dc', rim='#54a8ff', rim2='#ff4fc0', fill='#b9a8ff', k=.9, kr=1.25)
    if fire:
        area((0, -14, 9), 9, 60000 * fire, '#ff8a2a', to=(0, 12, 0), glossy=False)


def fly():
    """The launcher in flight: it sways a little round its length, again and again; `stand` is the same one on the pad."""
    fresh()
    g = rocket(False)
    lamps()
    view('rocket-stand', BOX, 11, far=420, at=(0, 0, 0), el=2)
    fresh()
    g = rocket(True)
    lamps(1.)
    for i in range(N):
        a = 2 * math.pi * i / N
        g.rotation_euler = (math.radians(-9 + 2.2 * math.cos(a)), math.radians(15 * math.sin(a)), 0)
        view(f'rocket-{i:02d}', BOX, 9, far=420, at=(0, 0, 0), el=2)


def lattice(x, z, w, h, mat, step=4., r=.16, base=0.):
    """A steel mast of four posts and crossed braces."""
    out = []
    c = [(x - w / 2, z - w / 2), (x + w / 2, z - w / 2), (x + w / 2, z + w / 2), (x - w / 2, z + w / 2)]
    for a, b in c:
        out.append(tube([(a, base, b), (a, base + h, b)], r, mat, 8, fine=1))
    n = int(round(h / step))
    for k in range(n):
        y0, y1 = base + h * k / n, base + h * (k + 1) / n
        for i in range(4):
            (a, b), (d, e) = c[i], c[(i + 1) % 4]
            out.append(tube([(a, y0, b), (d, y1, e)] if (k + i) % 2 else [(d, y0, e), (a, y1, b)], r * .6, mat, 6, fine=1))
            out.append(tube([(a, y1, b), (d, y1, e)], r * .7, mat, 6, fine=1))
    return out


def pad():
    """The launch complex: platform, service tower with its arms, masts, tanks, hangar, wet concrete that mirrors the lamps."""
    fresh()
    steel, red, dark = paint('#aab4cc', .4, .5, '#333a52', 1.), paint('#d8364e', .4, .4, '#3a0810', 1.2), paint('#1e2130', .5, .2)
    con = Mat('concrete', '#4b4f62', .5)
    geo = con.node('ShaderNodeNewGeometry')
    a, b = con.node('ShaderNodeTexNoise', Scale=.022, Detail=4.), con.node('ShaderNodeTexNoise', Scale=.9, Detail=4.)
    for t in (a, b):
        con.link(geo.outputs['Position'], t.inputs['Vector'])
    con.link(con.mul(con.ramp(a.outputs[0], [(.35, '#1d2030'), (.66, '#3b4056')]).outputs[0], con.ramp(b.outputs[0], [(.3, '#a8a8b4'), (.7, '#ffffff')]).outputs[0]), con.b.inputs['Base Color'])
    con.link(con.ramp(a.outputs[0], [(.38, (.12,) * 3), (.62, (.34,) * 3)]).outputs[0], con.b.inputs['Roughness'])
    mesh('ground', [(-400, 0, 60), (400, 0, 60), (400, 0, -900), (-400, 0, -900)], [(0, 1, 2, 3)], con.m)
    # painted rings and lines
    line = light('#ffd36a', .35)
    for r in (20., 27.):
        o = turned([(r, .03), (r + .5, .03)], line, n=120)
    white = light('#e8ecff', 2.6)
    # the platform
    st = striped([(-1, '#f0b400')] + [(-1 + k * 1.0, '#f0b400' if k % 2 == 0 else '#15151c') for k in range(1, 24)], -12, 12, 'X', .5, name='haz')
    for o in (block(-10, 0, -9, 10, 3.6, 9, dark, .25), block(-10.4, 3.6, -9.4, 10.4, 4.3, 9.4, steel, .15), block(-10.45, 3.7, 9.35, 10.45, 4.2, 9.5, st)):
        pass
    for x in (-8, -4.8, 4.8, 8):
        block(x - .28, .2, 8.9, x + .28, 3.5, 9.25, steel, .05)
    block(-3.4, .1, 8.8, 3.4, 3.2, 9.15, light('#ff7a2a', 1.5), .1)
    for x in np.linspace(-9.6, 9.6, 9):
        ball((x, 4.55, 9.1), .22, light('#7fe3ff', 9.), seg=12)
    for s in (-1, 1):                                       # hold-down arms
        block(5.3 * s - .5, 4.2, -.8, 5.3 * s + .5, 6.4, .8, red, .1)
    # the tower
    lattice(-11.5, -3, 5., 50., red, 4.2, .2, 4.)
    for y in (12, 20.5, 29, 37.3, 45.7):
        block(-14.3, y, -5.8, -8.7, y + .3, -.2, steel, .05)
        for x in (-13.8, -11.5, -9.2):
            ball((x, y + .7, -.1), .24, white, seg=10)
    for y, l in ((16.4, 5.2), (27.2, 5.6), (38.1, 5.4)):
        o = lattice(0, 0, 1.3, l, steel, 1.5, .09)
        g = group(o, (-9., y, -2.4), (0, 0, -90))
    o = lattice(-11.5, -3, 1.6, 12., red, 2.2, .1, 54.)
    ball((-11.5, 66.3, -3), .5, light('#ff3040', 14.), seg=16)
    # masts, lamps on poles
    for x, z, h in ((-42, -40, 62), (41, -36, 58)):
        lattice(x, z, 2.4, h, steel, 4., .12)
        ball((x, h + .6, z), .5, light('#ff3040', 14.), seg=12)
    for x, z in ((-29, 6), (29, 4), (-52, -14), (53, -20)):
        tube([(x, 0, z), (x, 17, z)], .22, steel, 8, fine=1)
        s = -1 if x > 0 else 1
        for i in range(2):
            for j in range(3):
                group([block(-.55, -.42, -.2, .55, .42, .2, dark, .05), block(-.46, -.34, .2, .46, .34, .26, light('#fff3d8', 16.))], (x + s * .5 + (j - 1) * 1.25, 17.4 + i * 1.0, z + .2), (-12, 24 * s, 0))
        area((x + 2 * s, 17, z + 2), 3, 5200, '#ffe9c4', to=(0, 6, 0), glossy=False)
    # tanks, pipes, the hangar
    wh = paint('#dfe5f6', .3, 1., '#5a6384', 3.)
    for x, z, r in ((27, -22, 6.4), (43, -12, 4.6)):
        ball((x, r + 2.2, z), r, wh, seg=64)
        ring(r * 1.005, .16, steel, (x, r + 2.2, z))
        for k in range(6):
            an = k * math.pi / 3 + .3
            tube([(x + math.cos(an) * r * .9, 0, z + math.sin(an) * r * .9), (x + math.cos(an) * r * .86, r + .6, z + math.sin(an) * r * .86)], .2, steel, 8, fine=1)
    for z in (-8, -9.2):
        tube([(10, 1.6, z), (24, 1.6, z), (40, 1.6, z)], .28, steel, 10, fine=1)
    hull, rib = paint('#434b70', .5, .2, '#181d34', 4.), paint('#2b3152', .5, .2)
    block(-76, 0, -150, -22, 27, -110, hull, .8)
    for k in range(13):                                     # ribs, a door with a seam of light, lamps along the eaves
        block(-75.5 + k * 4.4, 0, -110, -74.9 + k * 4.4, 26.4, -109.2, rib, .1)
    block(-63, 0, -109.4, -36, 21, -108.8, paint('#59618a', .5, .2), .2)
    block(-50.0, 0, -108.8, -48.9, 20.6, -108.5, light('#ffcf86', 5.))
    for k in range(6):
        block(-62 + k * 4.5, 1, -108.8, -61.7 + k * 4.5, 20, -108.6, rib)
        ball((-74 + k * 10, 28.2, -109), .55, light('#9fd0ff', 9.), seg=10)
    block(-77, 27, -151, -21, 28.2, -109, rib, .3)
    block(36, 0, -190, 92, 16, -150, paint('#343a58', .6, .1, '#141829', 4.), .6)
    for k in range(9):
        block(39 + k * 5.8, 9.5, -149.9, 42.6 + k * 5.8, 11.6, -149.5, light('#ffd9a0', 1.6))
    sky([(0., '#05060f'), (.485, '#1c1638'), (.505, '#ff9a5a'), (.53, '#b0488c'), (.60, '#3a3080'), (1., '#14143c')], 1.)
    sun((-.5, .9, .8), 2.2, '#b9c4ff', 8)
    area((-14, 24, 40), 14, 42000, '#ffe6c0', to=(-4, 20, 0), glossy=False)
    area((60, 50, -60), 60, 60000, '#ff4fb0', to=(0, 15, 0), glossy=False)
    area((-70, 40, -50), 50, 40000, '#5a7cff', to=(0, 15, 0), glossy=False)
    view('rocket-pad', (-60, -16, 60, 74), 6.9, far=230, at=(0, 0, 0), el=5.5)


def logo():
    fresh()
    sky(STUDIO, .55)
    studio(40, (0, 0, 0), k=.8)
    face('ROCKET', 30, PINK, shear=.18, spacing=1.06)
    view('rocket-logo', (-78, -18, 78, 18), 4)


if __name__ == '__main__':
    run({'fly': fly, 'pad': pad, 'logo': logo})
