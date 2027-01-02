"""Small things that come by in the crash games, one picture each (birds and jellyfish: short films).
python3 things.py station satellite rocks balloon birds lamp dial whale jelly shoal boat pylon"""
from kit import *

SPACE = [(0., '#03040c'), (.40, '#0a1030'), (.52, '#3f6fd8'), (.60, '#dff0ff'), (.68, '#35509c'), (1., '#0a0f2c')]
DAY = [(0., '#3b6ea8'), (.45, '#8ec2ee'), (.52, '#ffffff'), (.64, '#a8d6f8'), (1., '#3f86d8')]
DUSK = [(0., '#4a2038'), (.44, '#a8503e'), (.52, '#ffc678'), (.62, '#ff9a5a'), (1., '#5a4a92')]
SEA = [(0., '#03283a'), (.40, '#0a5a72'), (.56, '#6fe0e6'), (.70, '#d8fff6'), (1., '#ffffff')]


def cells(w, h, nx, ny, at=(0, 0, 0), turn=(0, 0, 0)):
    """A solar panel: blue cells in a silver frame."""
    fr, cell = metal('#cdd5e4', .25, '#3a4050', .2), glass('#1a48c8', .10, glow='#1f55e0', k=.35)
    P = [block(-w / 2, -h / 2, -.03, w / 2, h / 2, .0, fr, .01)]
    for i in range(nx):
        for j in range(ny):
            a, b = w / nx, h / ny
            P.append(block(-w / 2 + i * a + .05, -h / 2 + j * b + .05, .0, -w / 2 + (i + 1) * a - .05, -h / 2 + (j + 1) * b - .05, .03, cell, .005))
    return group(P, at, turn)


def space_light():
    sky(SPACE, .75)
    sun((-.55, .75, .7), 3.6, '#fff4e2', 2.)
    sun((.9, .1, -.55), 2.4, '#5aa0ff', 6.)
    sun((-.8, -.5, -.3), .9, '#b07cff', 8.)


def station():
    fresh()
    space_light()
    white, steel, foil, dark = paint('#eef1f7', .35, .6, '#7c88a8', .6), metal('#c6cede', .22, '#3a4050', .5), metal('#ffb52e', .3, '#6a3200', .6, 'foil', .5, 5., .05), paint('#20242f', .4, .6)
    P = [turned([(0, -4.2), (.7, -4.2), (1.25, -3.6), (1.25, -1.1), (1.05, -.9), (1.05, .9), (1.25, 1.1), (1.25, 3.4), (.8, 4.0), (0, 4.0)], white, (0, 0, 0), 'X', 48)]
    for x in (-3.5, -1.2, 1.2, 3.3):
        P.append(ring(1.27, .07, steel, (x, 0, 0), 'X', 48))
    for s in (-1, 1):
        P.append(turned([(0, 0), (.95, 0), (.95, 2.6), (.6, 3.0), (0, 3.0)], foil if s < 0 else white, (0, s * 1.0, 0), 'Y', 40))
        if s < 0:
            P[-1].rotation_euler = (0, 0, math.pi)
        P.append(tube([(0, 0, 0), (9.5 * s, 0, 0)], .13, steel, 10, fine=1))
        for q in (-1, 1):
            P.append(cells(5.4, 2.5, 8, 3, (7.4 * s, 1.65 * q, .1), (-14, 0, 0)))
        for k in range(3):
            P.append(ball((1.7 * s * (k - .3) * .8, .55, 1.16 - .1 * k), .16, light('#ffe2a0', 5.), seg=12))
    P.append(turned([(0, .0), (1.2, .5), (1.4, .75), (1.2, .62), (0, .12)], steel, (2.3, 2.6, 1.0), 'Z', 40))
    P.append(tube([(2.3, 1.2, .6), (2.3, 2.6, 1.0)], .08, steel, 8, fine=1))
    P.append(ball((-4.3, 0, 0), .5, dark, seg=24))
    group(P, (0, 0, 0), (18, -24, 12))
    view('station', (-11, -6, 11, 6), 20, far=90)


def satellite():
    fresh()
    space_light()
    foil, steel, white = metal('#ffb52e', .28, '#6a3200', .6, 'foil', .9, 4., .08), metal('#c6cede', .22, '#3a4050', .5), paint('#eef1f7', .35, .6)
    P = [block(-.9, -1.1, -.9, .9, 1.1, .9, foil, .08, 3), turned([(0, .1), (1.3, .6), (1.55, .9), (1.3, .75), (0, .2)], white, (0, 1.1, .3), 'Y', 44), tube([(0, 1.2, .3), (0, 2.5, .3)], .05, steel, 8, fine=1), ball((0, 2.55, .3), .12, light('#ff4030', 7.), seg=12)]
    for s in (-1, 1):
        P += [tube([(0, 0, 0), (1.9 * s, 0, 0)], .08, steel, 8, fine=1), cells(3.6, 1.7, 6, 3, (3.6 * s, 0, 0), (-10, 0, 0))]
    P += [block(-.5, -.6, .9, .5, .2, 1.0, paint('#20242f', .4), .05), ball((.3, .7, .95), .12, light('#4be06a', 5.), seg=10)]
    group(P, (0, 0, 0), (16, 26, -18))
    view('satellite', (-5.6, -3.4, 5.6, 3.4), 24, far=50)


def rocks():
    from scipy.ndimage import map_coordinates
    for k, tone in enumerate((('#8a7f86', '#b3a69c'), ('#7c7f92', '#a6acc0'))):
        if not wanted(f'rock{k}'):
            continue
        fresh()
        space_light()
        o = ball((0, 0, 0), 1, rough(tone[0], .95, .5, 2.2, None, 1., 'rock', tone[1]), seg=140)
        v = np.empty(len(o.data.vertices) * 3, np.float32)
        o.data.vertices.foreach_get('co', v)
        v = v.reshape(-1, 3)
        g = np.random.RandomState(5 + k)
        d = v / np.linalg.norm(v, axis=1, keepdims=True)
        r = np.ones(len(d))
        for f, a in ((1.2, .30), (2.4, .16), (5., .07), (11., .03)):
            N = g.uniform(-1, 1, (16, 16, 16))
            r += a * map_coordinates(N, ((d * f + 20.3) % 15).T, order=1, mode='wrap')
        for _ in range(16):
            c = g.normal(0, 1, 3)
            c /= np.linalg.norm(c)
            R = g.uniform(.12, .42)
            a = np.arccos(np.clip(d @ c, -1, 1)) / R
            r += np.where(a < 1, (a * a - 1) * .22 * R, 0) + .07 * R * np.exp(-((a - 1.05) / .2) ** 2)
        o.data.vertices.foreach_set('co', (d * r[:, None] * (1.15, .88, 1.)).astype(np.float32).ravel())
        view(f'rock{k}', (-1.6, -1.4, 1.6, 1.4), 52, far=12)


def balloon():
    fresh()
    sky(DUSK, .7)
    sun((.75, .42, .55), 3.6, '#ffdca0', 3.)
    sun((-.7, .2, .3), .7, '#8a7aff', 20.)
    silk = Mat('silk', '#ffffff', .5, 0.)
    geo = silk.node('ShaderNodeNewGeometry')
    sep = silk.node('ShaderNodeSeparateXYZ')
    silk.link(geo.outputs['Position'], sep.inputs[0])
    at = silk.node('ShaderNodeMath', operation='ARCTAN2')
    silk.link(sep.outputs['X'], at.inputs[0])
    silk.link(sep.outputs['Z'], at.inputs[1])
    mu = silk.node('ShaderNodeMath', operation='MULTIPLY_ADD')
    silk.link(at.outputs[0], mu.inputs[0])
    mu.inputs[1].default_value, mu.inputs[2].default_value = 16 / (2 * math.pi), 20
    fr = silk.node('ShaderNodeMath', operation='FRACT')
    dv = silk.node('ShaderNodeMath', operation='DIVIDE')
    silk.link(mu.outputs[0], dv.inputs[0])
    dv.inputs[1].default_value = 4
    silk.link(dv.outputs[0], fr.inputs[0])
    r = silk.ramp(fr.outputs[0], [(0, '#e8402c'), (.25, '#ffd24a'), (.5, '#2aa6b8'), (.75, '#fff0d8')])
    r.color_ramp.interpolation = 'CONSTANT'
    silk.link(r.outputs[0], silk.b.inputs['Base Color'])
    prof = [(.55, -5.4), (1.2, -4.2), (3.1, -1.6), (4.3, .9), (4.6, 2.6), (4.1, 4.5), (2.8, 5.9), (1.2, 6.6), (0, 6.75)]
    from scipy.interpolate import PchipInterpolator
    q = np.linspace(0, 1, 60)
    rr = PchipInterpolator(np.linspace(0, 1, len(prof)), [p[0] for p in prof])(q)
    yy = PchipInterpolator(np.linspace(0, 1, len(prof)), [p[1] for p in prof])(q)
    a = np.linspace(0, 2 * math.pi, 192, endpoint=False)
    bulge = 1 + .035 * np.abs(np.sin(a * 8))
    grid(np.stack([rr[:, None] * bulge * np.sin(a), np.repeat(yy[:, None], 192, 1), rr[:, None] * bulge * np.cos(a)], -1), silk.m, (False, True), True)
    wick, rope = rough('#a8713c', .7, .3, 6., '#3a2010', 1.), paint('#5a3a24', .6)
    block(-.85, -8.6, -.85, .85, -7.3, .85, wick, .12, 3)
    for x in (-.75, .75):
        for z in (-.75, .75):
            tube([(x, -7.4, z), (x * .75, -5.2, z * .75)], .04, rope, 6, fine=1)
    ball((0, -6.4, 0), (.3, .55, .3), light('#ffb03a', 8.), seg=16)
    view('balloon', (-5, -8.9, 5, 7.1), 15, far=70, az=10, el=-4)


def birds():
    """A gull beating its wings, from the side and a little below: 8 pictures."""
    for i in range(8):
        if not wanted(f'bird-{i}'):
            continue
        fresh()
        sky(DUSK, .7)
        sun((.6, .7, .5), 3., '#ffe8c0', 3.)
        m, dk = paint('#f4f0ea', .6, 0., '#7a6a7a', .6), paint('#3a3440', .6)
        t = 2 * math.pi * i / 8
        loft([(-1.5, 0, .03, .03, .03, 2), (-1.1, 0, .12, .10, .10, 2), (0, 0, .26, .24, .26, 2), (.8, .02, .20, .20, .20, 2), (1.15, .06, .15, .15, .14, 2), (1.35, .05, .04, .04, .04, 2)], m, 24, 'X')
        tube([(1.32, .05, 0), (1.55, .0, 0)], [.05, .01], paint('#ffb02a', .4), 8, fine=1)
        a1, a2 = .55 * math.sin(t) + .18, .55 * math.sin(t - .9) - .12
        for s in (-1, 1):
            rows = []
            for u in np.linspace(0, 1, 15):
                r = 3.2 * u
                y = math.sin(a1) * min(r, 1.5) + (math.sin(a1 + a2) * (r - 1.5) if r > 1.5 else 0)
                z = math.cos(a1) * min(r, 1.5) + (math.cos(a1 + a2) * (r - 1.5) if r > 1.5 else 0)
                c = .52 * (1 - u ** 2.4) + .05
                x = .30 - .25 * u - .35 * u * u
                rows.append([(x + c * .5, y, s * (z + .1)), (x, y + .06, s * (z + .1)), (x - c, y - .03, s * (z + .1))])
            o = grid(rows, m, name='wing')
            k = o.modifiers.new('s', 'SOLIDIFY')
            k.thickness = .035
            tip = grid([[(p[0], p[1] + .012, p[2]) for p in row] for row in rows[11:]], dk)
            k = tip.modifiers.new('s', 'SOLIDIFY')
            k.thickness = .07
        view(f'bird-{i}', (-3.1, -2.4, 3.1, 2.6), 15, far=40, az=-38, el=-10, samples=min(SM, 24))


def lamp():
    """A street lamp of Night Racer's road (the right side; the app turns it round for the left)."""
    fresh()
    sky(NIGHT, .6)
    area((-3, 5, 6), 3, 500, '#9fc4ff', to=(0, 4, 0))
    steel = metal('#8d97ab', .35, '#2a2e3a', .3)
    tube([(0, 0, 0), (0, 3.6, 0), (0, 7.2, 0), (-.12, 7.9, 0), (-.5, 8.45, 0), (-1.1, 8.75, 0), (-2.4, 8.85, 0)], [.13, .115, .10, .095, .09, .08, .07], steel, 14, fine=1)
    turned([(0, 0), (.34, 0), (.26, .5), (.14, .7), (0, .7)], steel, (0, 0, 0), n=24)
    slab(rounded(-3.5, -.17, -2.1, .17, .15), -.08, .1, paint('#22252e', .4, .6), .04, 3).location = (0, 8.86, 0)
    block(-3.42, 8.62, -.14, -2.2, 8.72, .16, light('#bfeaff', 16.), .03)
    for y, c in ((2.0, '#ff2fa0'), (2.35, '#22e6ff')):
        ring(.15, .05, light(c, 6.), (0, y, 0), 'Y', 24)
    view('lamp', (-3.8, 0, .6, 9.3), 34, far=60, az=-8)


def pylon():
    """A neon arrow board beside the road."""
    fresh()
    sky(NIGHT, .6)
    area((-3, 5, 8), 3, 500, '#9fc4ff', to=(0, 2, 0))
    dark, steel = paint('#15172c', .35, .7), metal('#8d97ab', .35, '#2a2e3a', .3)
    for x in (-2.2, 2.2):
        tube([(x, 0, 0), (x, 1.6, 0)], .12, steel, 10, fine=1)
    slab(rounded(-3.3, 1.3, 3.3, 4.0, .25), -.15, .15, dark, .06, 3)
    for i in range(3):
        x = -2.2 + 1.75 * i
        slab([(x, 1.75), (x + .55, 1.75), (x + 1.35, 2.65), (x + .55, 3.55), (x, 3.55), (x + .8, 2.65)], .15, .26, light(('#ff2fa0', '#ff6ac0', '#ffc2e6')[i], 4.5), .0)
    view('pylon', (-3.6, 0, 3.6, 4.2), 30, far=60)


def dial():
    """The speedometer without its needle; the needle on its own (pointing up, its axle in the middle)."""
    fresh()
    sky(NIGHT, .8)
    studio(1.2, k=1., kr=1.)
    slab([(math.cos(t), math.sin(t)) for t in np.linspace(0, 2 * math.pi, 97)[:-1]], -.10, .0, paint('#0b0d1c', .35, .6), .03, 3)
    ring(.985, .055, metal('#aeb8d0', .2, '#20242e', .3), (0, 0, .02), 'Z', 96)
    ring(.90, .018, light('#22e6ff', 4.), (0, 0, .02), 'Z', 96)
    n = 33
    for i in range(n):
        a = math.radians(225 - 270 * i / (n - 1))
        big = i % 4 == 0
        c, s = math.cos(a), math.sin(a)
        hot = i >= 25
        tube([(c * (.70 if big else .76), s * (.70 if big else .76), .02), (c * .84, s * .84, .02)], .016 if big else .009, light('#ff3050' if hot else '#eaf4ff', 4. if hot else 2.4), 6, fine=1)
        if big:
            text(str(i * 10), BOLD, .125, light('#ff5a70' if hot else '#dbe8ff', 2.), (c * .555, s * .555, .02), .01, .0)
    view('dial', (-1.08, -1.08, 1.08, 1.08), 110)
    if wanted('needle'):
        fresh()
        sky(NIGHT, .8)
        studio(1.2, k=1., kr=1.)
        slab([(-.045, -.16), (.045, -.16), (.014, .80), (-.014, .80)], .05, .10, light('#ff2f46', 3.4), .012)
        turned([(0, .17), (.10, .17), (.13, .12), (.13, .04), (0, .04)], metal('#aeb8d0', .25, '#20242e', .3), (0, 0, 0), 'Z', 48)
        view('needle', (-.2, -1.08, .2, 1.08), 110)


def whale():
    fresh()
    sky(SEA, .5)
    sun((-.1, 1., .35), 3.0, '#d8ffff', 8.)
    sun((.4, -.4, .8), .35, '#3fc8e0', 30.)
    sk = Mat('skin', '#35587a', .45, .2)
    geo = sk.node('ShaderNodeNewGeometry')
    sep = sk.node('ShaderNodeSeparateXYZ')
    sk.link(geo.outputs['Position'], sep.inputs[0])
    nz = sk.node('ShaderNodeTexNoise', Scale=.9, Detail=5.)
    sk.link(geo.outputs['Position'], nz.inputs['Vector'])
    ad = sk.node('ShaderNodeMath', operation='MULTIPLY_ADD')
    sk.link(nz.outputs[0], ad.inputs[0])
    ad.inputs[1].default_value = 1.1
    sk.link(sep.outputs['Y'], ad.inputs[2])
    sk.link(sk.ramp(ad.outputs[0], [(.0, '#cfe4ea'), (.10, '#9fc0cc'), (.30, '#3b6588'), (1., '#23405e')]).outputs[0], sk.b.inputs['Base Color'])
    m = sk.m
    loft([(-8.6, .7, .25, .2, .2, 2), (-7, .5, .55, .6, .5, 2), (-4, .2, 1.3, 1.4, 1.2, 2), (0, .0, 2.1, 1.9, 2.0, 2), (3.5, -.1, 2.1, 1.7, 2.1, 2.1), (6.2, -.3, 1.6, 1.2, 1.7, 2.2), (8.0, -.5, .9, .7, 1.0, 2.1), (8.7, -.6, .25, .25, .3, 2)], m, 64, 'X', fine=10)
    for k in range(7):                                    # the folds of its throat
        z = 1.95 - .18 * k
        tube([(8.0 - .2 * k, -1.0 - .09 * k, .75 + .1 * (3 - abs(3 - k))), (5, -1.25 - .12 * k, 1.66 - .12 * k), (1, -1.2 - .12 * k, 1.86 - .18 * k), (-1.5, -.9 - .1 * k, 1.5 - .16 * k)], .035, paint('#35587a', .6), 6)
    tube([(8.2, -.75, .55), (6.6, -.72, 1.45), (4.9, -.45, 1.95)], .05, paint('#1c3348', .6), 8)
    ball((4.6, -.25, 2.0), .13, paint('#05080c', .1, 1.), seg=16)
    ball((4.64, -.21, 2.1), .035, light('#ffffff', 2.), seg=8)
    grid([[(2.6 - 2.2 * u - .3 * v + .9 * v * (1 - u), -1.1 - 2.6 * u - .2 * v, 1.9 + 2.3 * u) for v in (-.6, 0, .6)] for u in np.linspace(0, 1, 10)], m).modifiers.new('s', 'SOLIDIFY').thickness = .22
    for s in (-1, 1):
        grid([[(-8.3 - 1.5 * u - (.9 - .7 * u) * (v - .5), .75 + .5 * u * u, s * 2.7 * u) for v in (0, .5, 1)] for u in np.linspace(0, 1, 12)], m).modifiers.new('s', 'SOLIDIFY').thickness = .16
    slab([(-4.2, 1.3), (-3.1, 1.5), (-4.4, 2.2)], -.08, .08, m, .04)
    view('whale', (-10.6, -4.6, 9.2, 3.2), 18, far=60, az=-16, el=4)


def jelly():
    """A glowing jellyfish, pulsing: 8 pictures."""
    for i in range(8):
        if not wanted(f'jelly-{i}'):
            continue
        fresh()
        sky([(0., '#020818'), (.5, '#0a2450'), (1., '#2a5aa0')], .5)
        sun((-.3, 1, .4), 1.1, '#9fe8ff', 20.)
        t = 2 * math.pi * i / 8
        p = .5 + .5 * math.sin(t)
        gl = Mat('bell', '#ff6ad0', .12, 0., Coat_Weight=1., Transmission_Weight=.75, IOR=1.1)
        fac = gl.node('ShaderNodeLayerWeight', Blend=.45)
        gl.link(gl.ramp(fac.outputs['Facing'], [(0, '#7a2a9a'), (.6, '#ff5ad0'), (1, '#ffd0f4')]).outputs[0], gl.b.inputs['Emission Color'])
        gl.b.inputs['Emission Strength'].default_value = 1.1
        R, H = 1.25 - .28 * p, 1.05 + .22 * p
        prof = [(R * math.sin(a), H * math.cos(a)) for a in np.linspace(.0, 1.72, 22)] + [(R * .90, -.22), (R * .55, .05), (0, .30)]
        turned([(max(r, 0), y) for r, y in prof][::-1], gl.m, n=64)
        ball((0, .42, 0), (.45, .30, .45), light('#fff0a0', 3.), seg=24)
        for k in range(16):
            a = 2 * math.pi * k / 16
            L = 3.0 + .5 * math.sin(k * 2.7)
            q = np.linspace(0, 1, 9)
            tube([(R * .93 * math.cos(a) * (1 - .25 * u) + .13 * math.sin(t - 5 * u + k), -.15 - L * u, R * .93 * math.sin(a) * (1 - .25 * u)) for u in q], [.035] + [.02] * 7 + [.008], light('#ff8ae0', 2.4), 6, fine=2)
        for k in range(4):
            a = 2 * math.pi * k / 4 + .4
            tube([(.28 * math.cos(a) + .16 * math.sin(t - 4 * u + k), -.1 - 2.1 * u, .28 * math.sin(a)) for u in np.linspace(0, 1, 8)], [.14, .16, .15, .13, .11, .09, .06, .02], light('#c46aff', 1.6), 10, fine=2)
        view(f'jelly-{i}', (-1.7, -4.0, 1.7, 1.5), 30, far=20, el=8, samples=min(SM, 28))


def shoal():
    """Little silver fish swimming together."""
    fresh()
    sky(SEA, .6)
    sun((-.1, 1., .42), 3.2, '#f2ffe8', 6.)
    g = np.random.RandomState(4)
    back = striped([(-1, '#e8f4ff'), (-.02, '#e8f4ff'), (.05, '#ffcf3a'), (.12, '#2a8ad8')], -1, 1, 'Y', .2)
    eye = paint('#06080c', .1, 1.)
    for i in range(26):
        x, y, z = g.normal(0, 3.3), g.normal(0, 1.25), g.uniform(-3, 2)
        s = g.uniform(.7, 1.1)
        b = [loft([(-.95, 0, .02, .08, .08, 2), (-.6, 0, .07, .13, .12, 2), (0, 0, .15, .30, .28, 2), (.55, 0, .13, .22, .22, 2), (.85, 0, .05, .07, .07, 2)], back, 20, 'X'),
             slab([(-.9, .02), (-1.35, .32), (-1.22, 0), (-1.35, -.32), (-.9, -.02)], -.015, .015, back, 0), slab([(-.2, .27), (.25, .28), (-.25, .48)], -.01, .01, back, 0), ball((.6, .06, .10), .05, eye, seg=10)]
        group(b, (x, y, z), (0, g.uniform(-22, 22), g.uniform(-12, 8)), s)
    view('shoal', (-8, -3.6, 8, 3.6), 24, far=50)


def boat():
    """The fisherman's boat on its water line (y = 0), from the side."""
    fresh()
    sky(DUSK, .8)
    sun((.55, .42, .72), 3.5, '#ffdca0', 3.)
    sun((-.7, .3, .5), .6, '#8a7aff', 20.)
    white, red, wood, steel, blue = paint('#f6efe2', .3, .9, '#8a6a5a', .8), paint('#d8342a', .28, 1., '#5a0c0c', .8), rough('#a8693a', .5, .2, 3., '#3a1c0c', .8), metal('#d5dbe6', .2, '#4a4038', .4), paint('#2a6ac0', .3, .8, '#0c1e4a', .6)
    # hull: stations along x; its upper edge sweeps up to the bow
    xs = np.linspace(-3.6, 4.4, 30)
    rows = []
    for x in xs:
        u = (x + 3.6) / 8.0
        half = 1.35 * (1 - max(0, (u - .45) / .55) ** 2.3) * (.86 + .14 * min(1, u / .2)) + .02
        top = .85 + .75 * max(0, (u - .35) / .65) ** 2
        keel = -.55 + .5 * max(0, (u - .72) / .28) ** 2
        rows.append([(x + .25 * max(0, (u - .9) / .1) * (1 if s else 1), top + (keel - top) * (1 - abs(q)) ** .55 if abs(q) < 1 else top, half * np.sign(q) * abs(q) ** .5) for s, q in ((1, q) for q in np.linspace(-1, 1, 25))])
    hull = grid(rows, striped([(-1, '#c02a22'), (-.02, '#c02a22'), (.03, '#f8f2e6'), (.62, '#f8f2e6'), (.66, '#2a6ac0'), (.86, '#2a6ac0'), (.90, '#f8f2e6')], -1, 2, 'Y', .25), name='hull')
    hull.modifiers.new('s', 'SOLIDIFY').thickness = .07
    for s in (0, -1):
        tube([r[s] for r in rows], .075, wood, 10, fine=1)
    grid([[(x, .48 + .12 * u, z) for z in np.linspace(-1.2 * (1 - u ** 3), 1.2 * (1 - u ** 3), 5)] for x, u in zip(np.linspace(-3.5, 3.8, 12), np.linspace(0, 1, 12))], wood)
    # cabin
    block(.2, .5, -.85, 2.1, 1.75, .85, white, .12, 3)
    slab([(-.05, 1.72), (2.5, 1.72), (2.35, 1.95), (.1, 1.95)], -1.0, 1.0, red, .06)
    for x in (.45, 1.25):
        block(x, 1.05, .84, x + .62, 1.5, .88, glass('#1a3450', .05, glow='#ffdc8a', k=.6), .05)
    tube([(1.1, 1.9, 0), (1.1, 3.1, 0)], .04, steel, 8, fine=1)
    ball((1.1, 3.15, 0), .09, light('#ffe08a', 9.), seg=12)
    slab([(1.12, 2.5), (1.95, 2.72), (1.12, 2.98)], -.01, .01, red, 0)
    block(-3.85, .1, -.3, -3.5, 1.15, .3, paint('#22262e', .35, .8), .08, 3)
    for z in (-.5, .5):
        tube([(-3.1, .5, z), (-3.1, .95, z)], .05, steel, 8, fine=1)
    # the fisherman sits at the stern and holds his rod over the side
    skin, shirt, hat = paint('#c98a5e', .5, .2, '#6a3018', .4), paint('#2f8a7a', .7, 0., '#0c3a30', .5), rough('#e6c680', .8, .2, 8., '#8a6a30', .6)
    jeans, boot = paint('#33507a', .8, 0., '#101e38', .5), paint('#3a2a20', .6)
    M = [block(-2.9, .5, -.45, -2.1, 1.0, .45, wood, .06), loft([(0.95, .0, .36, .30, .26, 2.4), (1.5, 0, .42, .32, .27, 2.4), (1.95, 0, .40, .28, .24, 2.4), (2.15, 0, .18, .16, .16, 2)], shirt, 32, 'Y')]
    M[-1].location = (-2.5, 0, 0)
    M += [ball((-2.46, 2.5, 0), (.25, .29, .24), skin, seg=28), turned([(.58, -.02), (.60, .02), (.30, .10), (.28, .30), (.18, .38), (0, .40)], hat, (-2.47, 2.62, 0), n=36), ball((-2.22, 2.48, 0), (.06, .05, .05), skin, seg=12)]
    M += [ball((-2.28, 2.36, 0), (.14, .11, .17), paint('#e8e0d4', .9), seg=16)]
    for z in (-.2, .2):
        M += [tube([(-2.5, 1.0, z), (-1.85, 1.1, z * 1.1), (-1.75, .62, z * 1.1)], [.19, .17, .13], jeans, 16), tube([(-1.8, .58, z * 1.1), (-1.5, .56, z * 1.1)], [.13, .11], boot, 14, fine=2)]
        M += [tube([(-2.5, 1.95, z * 1.9), (-2.25, 1.55, z * 2.0), (-1.78, 1.62, z * .8 + .1)], [.14, .12, .085], shirt, 16), ball((-1.74, 1.63, z * .8 + .1), .10, skin, seg=16)]
    # the rod bends under the pull; the line goes straight down from its tip
    rod = [(-2.0, 1.45, .1), (-1.55, 1.85, .15), (-.6, 2.85, .9), (.1, 3.35, 1.6), (.75, 3.35, 2.0), (1.15, 2.95, 2.2)]
    tube(rod, [.05, .05, .035, .028, .02, .012], paint('#1a1418', .3, .9), 10, fine=8)
    turned([(0, -.1), (.13, -.1), (.13, .1), (0, .1)], steel, (-1.62, 1.68, .18), 'Z', 24)
    view('boat', (-4.1, -.9, 4.9, 3.9), 40, far=40, el=6, az=-6)


if __name__ == '__main__':
    run({'station': station, 'satellite': satellite, 'rocks': rocks, 'balloon': balloon, 'birds': birds, 'lamp': lamp, 'pylon': pylon, 'dial': dial, 'whale': whale, 'jelly': jelly, 'shoal': shoal, 'boat': boat})
