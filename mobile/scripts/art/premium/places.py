"""Places the crash games begin in. Metres; x right, y up, the viewer on the +z side.
python3 places.py airfield | moonland | oldcity | nightcity | arch | gantry | mast"""
from kit import *
from rocket import lattice


def rnd(seed):
    return np.random.RandomState(seed)


def windows(name, wall, lit, cw=3.2, ch=3.4, share=.55, k=3., rough_=.5, warm=None, fx=(.2, .8), fy=(.22, .72)):
    """A wall with rows of windows, some of them lit."""
    m = Mat(name, wall, rough_, 0.)
    geo, info = m.node('ShaderNodeNewGeometry'), m.node('ShaderNodeObjectInfo')
    p, n = m.node('ShaderNodeSeparateXYZ'), m.node('ShaderNodeSeparateXYZ')
    m.link(geo.outputs['Position'], p.inputs[0])
    m.link(geo.outputs['Normal'], n.inputs[0])

    def mt(op, a, b=None, c=None):
        q = m.node('ShaderNodeMath', operation=op)
        for i, v in enumerate((a, b, c)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                q.inputs[i].default_value = v
            else:
                m.link(v, q.inputs[i])
        return q.outputs[0]
    front = mt('GREATER_THAN', mt('ABSOLUTE', n.outputs['Z']), .7)
    u = mt('ADD', mt('MULTIPLY', p.outputs['X'], front), mt('MULTIPLY', p.outputs['Z'], mt('SUBTRACT', 1., front)))
    u, v = mt('DIVIDE', u, cw), mt('DIVIDE', p.outputs['Y'], ch)
    cu, cv = mt('FLOOR', u), mt('FLOOR', v)
    fu, fv = mt('FRACT', u), mt('FRACT', v)
    inside = mt('MULTIPLY', mt('MULTIPLY', mt('GREATER_THAN', fu, fx[0]), mt('LESS_THAN', fu, fx[1])), mt('MULTIPLY', mt('GREATER_THAN', fv, fy[0]), mt('LESS_THAN', fv, fy[1])))
    side = mt('LESS_THAN', mt('ABSOLUTE', n.outputs['Y']), .5)
    vec = m.node('ShaderNodeCombineXYZ')
    m.link(mt('ADD', cu, mt('MULTIPLY', front, 37.)), vec.inputs[0])
    m.link(cv, vec.inputs[1])
    m.link(mt('MULTIPLY', info.outputs['Random'], 991.), vec.inputs[2])
    wn = m.node('ShaderNodeTexWhiteNoise')
    wn.noise_dimensions = '3D'
    m.link(vec.outputs[0], wn.inputs['Vector'])
    on = mt('GREATER_THAN', wn.outputs['Value'], 1 - share)
    sepc = m.node('ShaderNodeSeparateColor')
    m.link(wn.outputs['Color'], sepc.inputs[0])
    col = m.ramp(sepc.outputs[1], [(i / max(1, len(lit) - 1), c) for i, c in enumerate(lit)])
    col.color_ramp.interpolation = 'CONSTANT' if len(lit) > 2 else 'LINEAR'
    m.link(col.outputs[0], m.b.inputs['Emission Color'])
    glow = mt('MULTIPLY', mt('MULTIPLY', mt('MULTIPLY', inside, side), on), mt('MULTIPLY_ADD', sepc.outputs[2], k, k * .35))
    m.link(glow, m.b.inputs['Emission Strength'])
    dark = m.ramp(mt('MULTIPLY', inside, side), [(0, wall), (1, '#0a0d18')])
    m.link(dark.outputs[0], m.b.inputs['Base Color'])
    return m.m


def leafy(h, seed, at, mats, lean=.12):
    """A palm tree."""
    g = rnd(seed)
    trunk, leaf = mats
    top = np.array([lean * h, h, 0])
    P = [tube([(0, 0, 0), (lean * h * .25, h * .35, 0), (lean * h * .6, h * .7, 0), tuple(top)], [h * .034, h * .026, h * .022, h * .019], trunk, 10, fine=3)]
    for i in range(13):
        a, ri = 2 * math.pi * i / 13 + g.uniform(-.1, .1), g.uniform(.1, .9)
        L = h * g.uniform(.42, .52)
        t = np.linspace(0, 1, 12)
        r = L * t
        y = L * (ri * .95 * t - (1.05 + .25 * ri) * t ** 2.2)
        w = h * .052 * np.sin(math.pi * np.clip(t * .92 + .06, 0, 1)) ** .7
        mid = np.stack([np.cos(a) * r, y, np.sin(a) * r], 1) + top
        side = np.array([-math.sin(a), 0, math.cos(a)])
        G = np.stack([mid + side * w[:, None] - [0, 0, 0] - np.array([0, 1, 0]) * (w * .7)[:, None], mid, mid - side * w[:, None] - np.array([0, 1, 0]) * (w * .7)[:, None]], 1)
        P.append(grid(G, leaf, name='leaf'))
    return group(P, at)


def airfield():
    """Tower, hangars, terminal and palms beside the runway, by day."""
    fresh()
    sky([(0., '#6f8f4a'), (.47, '#a8bf8a'), (.52, '#f6fbff'), (.62, '#a8d6f8'), (1., '#3f86d8')], .8)
    sun((-.45, .8, .6), 3.6, '#fff0d6', 2.)
    white, red, blue, conc = paint('#f3f5f8', .5, .2, '#8b95a8', 3.), paint('#e8402c', .4, .4, '#5a120a', 2.), paint('#2c62c8', .4, .4, '#0c1e4a', 2.), paint('#c8ccd4', .8, 0., '#6a7080', 4.)
    win, steel = glass('#1a3c5e', .05), metal('#aab2c0', .35, '#4a5160', 1.)
    # the tower
    turned([(5.2, 0), (4.4, 3), (3.1, 12), (3.0, 27), (5.2, 31), (6.6, 32.2), (6.6, 33.2), (0, 33.2)], white, (-96, 0, -42), n=48)
    turned([(5.9, 33.2), (7.2, 38.6), (0, 38.6)], win, (-96, 0, -42), n=10)
    turned([(7.5, 38.6), (7.6, 39.2), (5.0, 40.8), (0, 41.2)], red, (-96, 0, -42), n=48)
    for y in (14, 19, 24):
        ring(3.08, .28, red, (-96, y, -42), n=48)
    tube([(-96, 41, -42), (-96, 51, -42)], .18, steel, 8, fine=1)
    tube([(-98.5, 41, -42), (-98.5, 46, -42)], .12, steel, 8, fine=1)
    ball((-96, 51.2, -42), .6, light('#ff3a2a', 8.), seg=16)
    # the terminal
    block(-84, 0, -58, -28, 9, -40, white, .4)
    block(-82, 1.5, -40.2, -30, 7, -39.6, win, .1)
    for x in np.linspace(-82, -30, 14):
        block(x - .25, 1.2, -40, x + .25, 7.4, -39.3, white, .05)
    o = loft([(-87, 9.2, 11, 1.2, .8, 3), (-56, 9.6, 11.5, 2.8, .8, 3), (-25, 9.2, 11, 1.2, .8, 3)], blue, 40, 'X')
    o.location.z = -49
    text('NOVA AIRPORT', BOLD, 4.2, red, (-56, 14.6, -38.4), .3, .05, spacing=1.05)
    # hangars with round roofs, open doors
    for i, (x, c) in enumerate(((6, red), (48, blue), (90, red))):
        w, a = 18., np.linspace(0, math.pi, 25)
        arc = [(x + w * math.cos(t), 4 + 11.5 * math.sin(t) ** .9) for t in a]
        slab([(x + w, 0)] + arc + [(x - w, 0)], -78, -46, white, .4)
        slab([(x + w + .5, 0)] + [(x + (w + .5) * math.cos(t), 4 + 12.2 * math.sin(t) ** .9) for t in a] + [(x - w - .5, 0)], -46.1, -45.2, c, .1)
        slab([(x + w - 2, 0)] + [(x + (w - 2) * math.cos(t), 3 + 9.6 * math.sin(t) ** .9) for t in a] + [(x - w + 2, 0)], -45.9, -44.9, paint('#2a3040', .7, 0.), .1)
        for q in np.linspace(-.6, .6, 4):
            block(x + w * q - .3, .2, -45.2, x + w * q + .3, 9, -44.7, steel, .05)
        text(str(i + 1), BOLD, 3.4, white, (x, 13.1, -44.9), .2, .04)
    # palms, a windsock, lamps, a tanker
    mats = (rough('#8a6a48', .9, .4, 1.), rough('#2f7a2c', .6, .2, .6, '#0e3210', 2.))
    g = rnd(5)
    for i, x in enumerate((-146, -136, -121, -112, -20, -13, 27, 69, 112, 121, 133, 144)):
        leafy(g.uniform(12, 19), i, (x, 0, g.uniform(-64, -36)), mats, g.uniform(-.14, .16))
    for i in range(40):
        ball((g.uniform(-150, 150), .6, g.uniform(-60, -48)), (g.uniform(1.4, 3.), g.uniform(1., 2.), 1.5), mats[1], seg=12)
    tube([(118, 0, -22), (118, 11, -22)], .2, white, 8, fine=1)
    cone = [(118, 11, -22), (121, 10.9, -22), (125, 10.3, -22)]
    tube(cone, [1.1, .9, .5], striped([(117, '#ff5a1e'), (119.5, '#ffffff'), (121.5, '#ff5a1e'), (123.5, '#ffffff')], 117, 126, 'X', .7), 16)
    tube([(-10, 2.4, -26), (4, 2.4, -26)], 1.9, white, 24, fine=2)
    block(4.2, .8, -27.8, 8, 4.2, -24.2, red, .3)
    block(6.6, 2.4, -27.6, 8.1, 3.9, -24.3, win, .1)
    for x in (-8, 1, 6.4):
        turned([(0, -2.1), (1, -2.1), (1, 2.1), (0, 2.1)], paint('#15171c', .8, 0.), (x, 1, -26), 'Z', 24)
    # grass, apron
    mesh('grass', [(-600, 0, 30), (600, 0, 30), (600, 0, -900), (-600, 0, -900)], [(0, 1, 2, 3)], rough('#7fae4a', .95, .2, .08, None, 1., 'grass', '#a4cc62'))
    mesh('apron', [(-100, .05, -16), (112, .05, -16), (116, .05, -46), (-100, .05, -46)], [(0, 1, 2, 3)], rough('#9aa0aa', .9, .1, .1))
    view('airfield', (-150, -7, 150, 54), 3.3, far=520, el=2.6, samples=SM)


def moonland():
    """The plain on the moon: craters, rocks, a landing craft of gold foil, a flag."""
    fresh()
    sky([(0., '#04050c'), (.5, '#0a0e20'), (.7, '#16245a'), (1., '#04050c')], .5)
    sun((-.82, .42, .30), 4.2, '#fff6e6', 1.)
    sun((.5, .7, .6), .35, '#5a8cff', 30.)
    g = rnd(3)
    a, b = 420, 1100
    X, Z = np.meshgrid(np.linspace(-90, 90, b), np.linspace(-150, 14, a))
    from hills import ridged
    H = gaussian_filter(g.normal(0, 1, (a, b)), 2) * .25 + gaussian_filter(g.normal(0, 1, (a, b)), 14) * 2.4
    for i in range(150):
        r = 1.1 * g.pareto(1.5) + .5
        r = min(r, 11)
        cx, cz = g.uniform(-90, 90), g.uniform(-140, 8)
        if abs(cx) < 15 and cz > -14:
            r = min(r, 1.2)
        d = np.hypot(X - cx, Z - cz) / r
        H += np.where(d < 1, (d * d - 1) * .30 * r, 0) + .16 * r * np.exp(-((d - 1.05) / .22) ** 2)
    M = ridged(a, b, 7, 3, 6, 9) * np.clip((-Z - 92) / 30, 0, 1) * 20
    flat_ = np.exp(-((X / 13) ** 2 + ((Z + 1) / 9) ** 2) ** 2)
    H = H * (1 - flat_ * .9) + M
    H -= H[int(a * .91), b // 2]
    dust = rough('#8d8f9c', .97, .35, 1.4, None, 1., 'dust', '#b4b6c2')
    near = 70                                                                   # the same ground goes on towards us, below the picture's edge
    grid(np.stack([np.pad(X, ((0, near), (0, 0)), 'edge'), np.pad(H, ((0, near), (0, 0)), 'reflect'), np.r_[Z, Z[-1:] + 164 / (a - 1) * np.arange(1, near + 1)[:, None]]], -1), dust, name='moon')
    for i in range(70):
        x, z, r = g.uniform(-60, 60), g.uniform(-60, 9), .25 + .5 * g.pareto(2.4)
        if abs(x) < 8 and z > -8:
            continue
        r = min(r, 2.6)
        o = ball((x, H[int((z + 150) / 164 * (a - 1)), int((x + 90) / 180 * (b - 1))] + r * .25, z), (r, r * g.uniform(.6, .9), r), dust, seg=14, turn=(g.uniform(0, 3), g.uniform(0, 3), 0))
        v = np.empty(len(o.data.vertices) * 3, np.float32)
        o.data.vertices.foreach_get('co', v)
        v = v.reshape(-1, 3) * (1 + .22 * g.normal(0, 1, (len(v) // 3, 1)))
        o.data.vertices.foreach_set('co', v.ravel())
    # the landing craft
    foil, grey, dark, steel = metal('#ffb52e', .26, '#6a3200', .6, 'foil', .9, 5., .10), paint('#dfe3ec', .4, .4, '#5a6072', .6), paint('#22252e', .5, .3), metal('#c8cedb', .25, '#3a3f4c', .3)
    P = []
    oct_ = lambda r, t=22.5: [(r * math.cos(math.radians(t + 45 * k)), r * math.sin(math.radians(t + 45 * k))) for k in range(8)]
    o = slab(oct_(4.4), 0, 2.7, foil, .15)
    o.rotation_euler, o.location = (math.radians(-90), 0, 0), (0, 2.5, 0)
    P.append(o)
    o = slab(oct_(3.0), 0, .5, dark, .1)
    o.rotation_euler, o.location = (math.radians(-90), 0, 0), (0, 5.2, 0)
    P.append(o)
    P.append(ball((0, 7.3, .2), (2.7, 2.2, 2.4), grey, seg=40))
    P.append(block(-1.6, 5.7, .6, 1.6, 8.6, 2.7, grey, .5, 4))
    for s in (-1, 1):
        P.append(slab([(s * .45 - .5, 7.3), (s * .45 + .5, 7.3), (s * .45 + .35, 8.1), (s * .45 - .35, 8.1)], 2.65, 2.78, glass('#0c2038', .03, glow='#5fd0ff', k=.5), .04))
        P.append(ball((3.0 * s, 7.0, -.3), (1.0, 1.25, 1.0), foil, seg=28))
        P.append(turned([(.2, 0), (.5, -.9), (.45, -.9), (0, -.1)], dark, (2.9 * s, 6.0, 1.3), n=24))
    P.append(tube([(0, 9.3, 0), (0, 11.4, 0)], .06, steel, 8, fine=1))
    P.append(turned([(0, 0), (.9, .35), (1.05, .5), (.9, .42), (0, .1)], steel, (1.1, 10.1, .2), 'Z', 32))
    P.append(tube([(1.1, 9.0, 0), (1.1, 10.1, .2)], .05, steel, 8, fine=1))
    P.append(ball((0, 11.5, 0), .16, light('#ff4030', 9.), seg=12))
    P.append(turned([(.5, 2.5), (1.3, 1.0), (1.2, 1.0), (.3, 2.4)], dark, n=40))
    for k in range(4):
        t = math.radians(45 + 90 * k)
        c, s = math.cos(t), math.sin(t)
        P.append(tube([(4.2 * c, 4.6, 4.2 * s), (6.6 * c, .5, 6.6 * s)], .17, foil, 12, fine=1))
        P.append(tube([(3.6 * c, 2.7, 3.6 * s), (6.2 * c, 1.2, 6.2 * s)], .10, steel, 8, fine=1))
        P.append(turned([(0, .0), (.95, .0), (1.0, .2), (.3, .45), (0, .45)], foil, (6.6 * c, .15, 6.6 * s), n=32))
    for k in range(7):
        P.append(tube([(-.55, .9 + .55 * k, 5.9 - .25 * k), (.55, .9 + .55 * k, 5.9 - .25 * k)], .05, steel, 6, fine=1))
    for q in (-.55, .55):
        P.append(tube([(q, .4, 6.1), (q, 5.0, 4.1)], .07, steel, 8, fine=1))
    group(P, (-21, .1, -17), (0, 24, 0), 1.22)
    # the flag
    tube([(13.5, -.3, -5), (13.5, 7.4, -5)], .09, steel, 8, fine=1)
    f = np.array([[(13.6 + 4.6 * u, 7.2 - 2.8 * v + .06 * math.sin(7 * u), -5 + .22 * math.sin(7.5 * u + .6 * v)) for u in np.linspace(0, 1, 30)] for v in np.linspace(0, 1, 12)])
    grid(f, paint('#f43b6a', .6, .1), name='flag')
    star = [(15.9 + math.sin(math.pi * i / 5) * (1. if i % 2 == 0 else .42), 5.8 + math.cos(math.pi * i / 5) * (1. if i % 2 == 0 else .42)) for i in range(10)]
    slab(star, -4.66, -4.60, paint('#ffffff', .5, 0.), 0)
    view('moonland', (-30, -6.2, 30, 15.5), 17, far=70, el=4.5, at=(0, 0, 0), samples=SM)


def oldcity():
    """The roofs of an old town in the last light, in two layers; the left end of each fits its right one."""
    town('oldcity-far', (0, 1))
    town('oldcity-near', (2, 3))


def town(name, rows):
    if not wanted(name):
        return
    fresh()
    sky([(0., '#3a1a34'), (.44, '#9a4f5a'), (.52, '#ffc890'), (.62, '#ffa070'), (1., '#6a5ab0')], .8)
    sun((.85, .36, .50), 3.5, '#ffd6a0', 2.)
    sun((-.6, .6, .5), .6, '#9a8aff', 20.)
    g = rnd(12)
    W = 300.
    warm = ['#ffcf7a', '#ffb04a', '#ffe0a0']
    for row, (z, h0, h1, n, tone) in enumerate(((-150, 34, 72, 17, ('#b9929c', '#a87f90', '#c4a4aa')), (-95, 22, 46, 19, ('#dba88c', '#e8c39c', '#c48f7c')), (-45, 12, 30, 22, ('#eecb9e', '#dc9c78', '#f2dcb4')), (-8, 7, 17, 24, ('#cf8f6a', '#e6b684', '#b97a5a')))):
        if row not in rows:
            g = rnd(40 + row)
            continue
        g = rnd(50 + row)
        walls = [windows(f'w{row}{i}', c, warm, 3.0, 4.0, .34, 2.4, .85, fx=(.30, .70), fy=(.20, .74)) for i, c in enumerate(tone)]
        roofs = [paint(c, .7, .1, '#2a0d10', 2.) for c in (('#7a5272', '#8a5468', '#64607e') if row == 0 else ('#bb4a30', '#8f3a34', '#52708a', '#c8643a'))]
        copper, stone_ = metal('#5aa58c', .5, '#1c3a34', 2.), paint('#d0a884', .8, 0., '#5a3a3a', 2.)
        x, k = 0., 0
        while x < W - 4:
            w = g.uniform(.72, 1.25) * W / n
            w = min(w, W - x)
            h = g.uniform(h0, h1)
            kind = g.choice(['gable', 'gable', 'hip', 'dome', 'spire', 'flat'])
            at = [x + off * W - W / 2 for off in (-1, 0, 1)]
            d = w * .9
            for cx in at:
                if cx + w < -W * .78 or cx > W * .78:
                    continue
                m = walls[k % 3]
                P = [block(cx + .2, -14, z - d, cx + w - .2, h, z, m, 0)]
                mid, e = cx + w / 2, .7
                P.append(block(cx - .2, h - .5, z - d - .3, cx + w + .2, h + .2, z + .3, stone_, .05))
                rf = roofs[k % len(roofs)]
                if kind == 'gable':
                    rh = w * .52
                    v = [(cx - e, h, z + e), (cx + w + e, h, z + e), (mid, h + rh, z + e), (cx - e, h, z - d - e), (cx + w + e, h, z - d - e), (mid, h + rh, z - d - e)]
                    P.append(tidy(mesh('roof', v, [(0, 1, 2), (3, 5, 4), (0, 2, 5, 3), (1, 4, 5, 2)], rf)))
                    P.append(slab([(mid - w * .30, h + .3), (mid + w * .30, h + .3), (mid, h + rh * .72)], z + e - .1, z + e + .15, m, 0))
                elif kind == 'hip':
                    rh = w * .42
                    v = [(cx - e, h, z + e), (cx + w + e, h, z + e), (cx + w + e, h, z - d - e), (cx - e, h, z - d - e), (cx + w * .28, h + rh, z - d / 2), (cx + w * .72, h + rh, z - d / 2)]
                    P.append(tidy(mesh('roof', v, [(0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4)], rf)))
                elif kind == 'dome':
                    r = w * .36
                    P += [turned([(r, 0), (r, r * .5), (r * 1.08, r * .55), (r * 1.08, r * .62)] + [(r * math.cos(t), r * .62 + r * 1.1 * math.sin(t)) for t in np.linspace(0, math.pi / 2, 14)], copper, (mid, h, z - d / 2), n=40),
                          turned([(r * .16, 0), (r * .16, r * .4), (r * .05, r * .6), (0, r * 1.2)], copper, (mid, h + r * 1.68, z - d / 2), n=20)]
                elif kind == 'spire':
                    r = w * .22
                    P += [block(mid - r, h, z - d / 2 - r, mid + r, h + r * 3, z - d / 2 + r, m, 0), turned([(r * 1.35, 0), (r * .7, r * 1.8), (0, r * 6.)], rf, (mid, h + r * 3, z - d / 2), n=8)]
                for c in range(2):
                    px = cx + w * (.2 + .6 * c)
                    P.append(block(px - .6, h, z - d * .4 - .6, px + .6, h + w * .42, z - d * .4 + .6, stone_, .05))
                for p in P[:1]:
                    p.pass_index = k
            x += w
            k += 1
    # the clock tower
    for cx in (-62 - W, -62, -62 + W) if 0 in rows else ():
        m = windows('tower', '#b07a58', warm, 2.6, 4.2, .5, 2.6, .8)
        block(cx - 7, -10, -74, cx + 7, 62, -60, m, .2)
        block(cx - 8, 60, -75, cx + 8, 63, -59, stone_, .2)
        block(cx - 6.4, 63, -73.4, cx + 6.4, 78, -60.6, paint('#c99068', .7, 0., '#5a3030', 2.), .3)
        turned([(5.4, 0), (5.4, .5), (4.9, .6), (4.9, .3)], golden(.25, .5), (cx, 70.5, -60.6), 'Z', 64)
        turned([(0, .35), (4.9, .35)], light('#fff0c0', 2.2), (cx, 70.5, -60.6), 'Z', 64)
        for a, l in ((40, 2.7), (-65, 4.0)):
            t = math.radians(90 - a)
            tube([(cx, 70.5, -60.1), (cx + l * math.cos(t), 70.5 + l * math.sin(t), -60.1)], .26, paint('#1c1014', .5), 8, fine=1)
        for k in range(12):
            t = math.pi * k / 6
            ball((cx + 4.2 * math.cos(t), 70.5 + 4.2 * math.sin(t), -60.2), .28, paint('#1c1014', .5), seg=10)
        v = [(cx - 8, 78, -59), (cx + 8, 78, -59), (cx + 8, 78, -75), (cx - 8, 78, -75), (cx, 100, -67)]
        tidy(mesh('roof', v, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], copper))
        tube([(cx, 99, -67), (cx, 108, -67)], [.35, .08], golden(.2), 8, fine=1)
    view(name, (-W / 2, -9, W / 2, 112) if 0 in rows else (-W / 2, -9, W / 2, 62), 4.4, el=7, samples=SM, bounces=4)


def nightcity():
    """Towers with neon at the end of the road."""
    fresh()
    sky([(0., '#0a0618'), (.46, '#3a1458'), (.52, '#a03a8a'), (.60, '#2a1a5a'), (1., '#070a20')], .55)
    sun((-.5, .6, .6), .7, '#8a7aff', 10.)
    sun((.8, .25, .5), .6, '#ff5ab0', 10.)
    g = rnd(8)
    lit = [['#7fd8ff', '#bfeaff', '#4aa0ff'], ['#ffd27a', '#ffb04a', '#fff0c8'], ['#ff8ad0', '#ffb0e0', '#c86aff']]
    for row, (z, h0, h1, n, wall) in enumerate(((-420, 90, 260, 34, '#1a1c44'), (-260, 60, 180, 26, '#14163a'), (-120, 30, 105, 24, '#0e1030'))):
        mats = [windows(f'n{row}{i}', wall, lit[i], 4.6, 4.4, .46, 1.9 if row else 1.2, .35, fx=(.16, .84), fy=(.25, .75)) for i in range(3)]
        edge = [light(c, 5. if row else 3.) for c in ('#25e2ff', '#ff3fa8', '#a45cff', '#ffc23a')]
        for i in range(n):
            x = -480 + 960 * (i + g.uniform(.1, .9)) / n
            near = math.exp(-(x / 190) ** 2)
            w, h = g.uniform(16, 34), g.uniform(h0, h1) * (.55 + .65 * near)
            d = g.uniform(14, 26)
            block(x - w / 2, -20, z - d, x + w / 2, h, z, mats[i % 3], 0)
            e = edge[g.randint(4)]
            r = g.uniform()
            if r < .34:
                for q in (-1, 1):
                    block(x + q * w / 2 - .5, 4, z, x + q * w / 2 + .5, h, z + .8, e, 0)
            elif r < .6:
                for y in np.linspace(h * .5, h, 4):
                    block(x - w / 2, y - .6, z, x + w / 2, y + .6, z + .8, e, 0)
            if g.uniform() < .5:
                w2 = w * .6
                block(x - w2 / 2, h, z - d * .8, x + w2 / 2, h * 1.16, z - d * .2, mats[(i + 1) % 3], 0)
                tube([(x, h * 1.16, z - d / 2), (x, h * 1.16 + 22, z - d / 2)], .7, paint('#2a2c50', .5), 6, fine=1)
                ball((x, h * 1.16 + 23, z - d / 2), 1.7, light('#ff3a4a', 9.), seg=10)
    sign = lambda s, x, y, z, size, c, up=False: text('\n'.join(s) if up else s, BOLD, size, light(c, 5.), (x, y, z), 1., .1, spacing=1.05)
    for s, x, y, z, size, c in (('NOVA', -148, 58, -119, 21, '#ff3fa8'), ('777', 128, 66, -119, 24, '#ffc23a'), ('PLAY', 262, 44, -119, 18, '#25e2ff'), ('WIN', -300, 46, -119, 20, '#8affa0')):
        block(x - size * 1.75, y - size * .62, z - 3, x + size * 1.75, y + size * .62, z - .6, paint('#0a0a1e', .4, .6), 1.)
        sign(s, x, y, z, size, c)
    view('nightcity', (-480, -4, 480, 300), 1.3, far=2600, el=1.5, samples=SM, bounces=4)


def arch():
    """A gate of light over the road."""
    fresh()
    sky(NIGHT, .5)
    area((0, 6, 9), 5, 900, '#9fb8ff', to=(0, 3, 0))
    steel = paint('#1b1d36', .3, .8, '#05060f', .5)
    for s in (-1, 1):
        slab([(7.2 * s, 0), (8.5 * s, 0), (8.5 * s, 6.2), (6.6 * s, 8.6), (5.3 * s, 8.6), (7.2 * s, 5.9)][::s], -.5, .5, steel, .12)
        slab([(7.45 * s, .2), (7.62 * s, .2), (7.62 * s, 6.02), (5.8 * s, 8.3), (5.6 * s, 8.3), (7.45 * s, 5.95)][::s], .5, .62, light('#22e6ff', 5.), 0)
        slab([(8.1 * s, .2), (8.24 * s, .2), (8.24 * s, 6.15), (6.5 * s, 8.35), (6.34 * s, 8.35), (8.1 * s, 6.1)][::s], .5, .62, light('#ff2fa0', 5.), 0)
        for y in np.linspace(1., 5.2, 5):
            block(7.66 * s - .0, y, .5, 8.06 * s, y + .14, .58, light('#ffffff', 2.), 0) if s > 0 else block(8.06 * s, y, .5, 7.66 * s, y + .14, .58, light('#ffffff', 2.), 0)
    block(-6.2, 8.1, -.5, 6.2, 9.9, .5, steel, .12)
    block(-5.8, 8.24, .5, 5.8, 8.38, .62, light('#22e6ff', 5.), 0)
    block(-5.8, 9.62, .5, 5.8, 9.76, .62, light('#ff2fa0', 5.), 0)
    text('NOVA  GP', BOLD, 1.02, light('#ffffff', 3.), (0, 9.0, .6), .04, .01, spacing=1.15)
    view('arch', (-9, -.1, 9, 10.2), 31, samples=SM)


def gantry():
    """The bridge with the five start lights."""
    fresh()
    sky(NIGHT, .6)
    area((-3, 5, 8), 4, 700, '#cfe0ff', to=(0, 1, 0))
    dark, steel = paint('#15171f', .35, .7), metal('#8d97ab', .35, '#2a2e3a', .3)
    for y in (2.75, 3.7):
        tube([(-9, y, 0), (9, y, 0)], .11, steel, 10, fine=1)
    for i in range(18):
        x = -9 + i
        tube([(x, 2.75, 0), (x + .5, 3.7, 0), (x + 1, 2.75, 0)], .055, steel, 8, fine=1)
    for i in range(5):
        x = -4.2 + 2.1 * i
        slab(rounded(x - .82, .35, x + .82, 2.55, .22), -.4, .4, dark, .08, 3)
        tube([(x, 2.5, 0), (x, 2.8, 0)], .12, steel, 8, fine=1)
        for y in (.95, 1.93):
            turned([(.40, 0), (.47, .1), (.47, .34), (.41, .34), (.40, .1)], dark, (x, y, .4), 'Z', 36)
            turned([(0, .06), (.40, .06)], glass('#3a0a10', .12), (x, y, .4), 'Z', 36)
    view('gantry', (-5.6, .2, 5.6, 3.95), 44, samples=SM)


def mast():
    """The tower an airship is tied to."""
    fresh()
    sky([(0., '#4a2038'), (.44, '#a8503e'), (.52, '#ffc678'), (.62, '#ff9a5a'), (1., '#5a4a92')], .7)
    sun((.75, .35, .62), 3.4, '#ffdca0', 3.)
    iron, brass, wood = paint('#5a3a30', .5, .3, '#1a0c08', .8), golden(.25, .6, '#f2b544', '#5a2c06', .08), rough('#7a4a2a', .7, .2, 2., '#2a1408', .8)
    lattice(0, 0, 9, 22, iron, 5.5, .30)
    lattice(0, 0, 6, 20, iron, 5., .26, 22)
    lattice(0, 0, 3.6, 12, iron, 4., .22, 42)
    for y, r in ((22, 6.6), (42, 5.4), (54, 4.4)):
        turned([(0, -.5), (r, -.5), (r, .2), (0, .2)], wood, (0, y, 0), n=40)
        ring(r, .16, brass, (0, y + 1.5, 0), n=60)
        ring(r + .05, .22, brass, (0, y, 0), n=60)
        for k in range(16):
            a = 2 * math.pi * k / 16
            tube([(r * math.cos(a), y, r * math.sin(a)), (r * math.cos(a), y + 1.5, r * math.sin(a))], .09, brass, 6, fine=1)
            if k % 4 == 1:
                ball((r * math.cos(a), y + 2.0, r * math.sin(a)), .36, light('#ffcf6a', 7.), seg=14)
    turned([(2.0, 0), (2.0, 4.6), (2.5, 4.8), (2.5, 5.1), (1.2, 6.6), (.3, 7.4), (.1, 10.5), (0, 10.6)], brass, (0, 54.2, 0), n=40)
    for k in range(6):
        a = 2 * math.pi * k / 6 + .3
        block(2.0 * math.cos(a) - .5, 55.2, 2.0 * math.sin(a) - .2, 2.0 * math.cos(a) + .5, 57.8, 2.0 * math.sin(a) + .3, light('#ffcf6a', 4.), .1)
    tube([(2, 58.0, 0), (7.6, 59.0, 0)], [.35, .2], brass, 12, fine=1)
    view('mast', (-8, 0, 9.5, 66), 9, el=-4, far=180, at=(0, 0, 0), samples=SM)


if __name__ == '__main__':
    run({'airfield': airfield, 'moonland': moonland, 'oldcity': oldcity, 'nightcity': nightcity, 'arch': arch, 'gantry': gantry, 'mast': mast})
