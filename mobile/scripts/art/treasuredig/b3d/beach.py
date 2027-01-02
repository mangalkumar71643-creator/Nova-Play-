"""The beach behind the game: a bay with turquoise water, wet and dry sand, shells; two palms (trunk, and a crown in three layers that sway
against each other) and the shadow they throw on the sand."""
from kit import *

W, H = 520., 740.                                           # the picture; the board's top lies TOP below its top edge
UP, TOP = 360., 290.                                        # its top edge (y up, as everywhere here) and the board's top below that
MIDY = UP - H / 2
LEFT, RIGHT = (-202., 198.), (199., 206.)                   # where the crowns are seen
CROWN = 250., 220.                                          # the picture of one crown


def shore(px):
    """The water's edge: where it is seen at px (y up from the picture's middle)."""
    return 117 + 64 * np.abs(px / 222) ** 2.7 + 4.5 * np.sin(px / 41 + 1.1) + 2.2 * np.sin(px / 15.)


def scallop(x, y, r, turn, tone, z=.5):
    """A ribbed fan shell lying on the sand."""
    n, k = 72, 14
    v = [(0, 0, 0)]
    for j in range(1, k + 1):
        q = j / k
        for i in range(n + 1):
            a = math.radians(-66 + 132 * i / n)
            rib = math.cos(i / n * math.pi * 2 * 9)
            rr = r * q * (1 + .03 * rib * q)
            v.append((rr * math.sin(a), rr * math.cos(a) * 1.04, r * (.34 * math.sin(math.pi * q ** .8) * math.cos(a * 1.1) + .035 * rib * q)))
    f = [(0, 1 + i, 2 + i) for i in range(n)]
    for j in range(k - 1):
        for i in range(n):
            a = 1 + j * (n + 1) + i
            f.append((a, a + n + 1, a + n + 2, a + 1))
    m = Mat('shell', tone, .38, 0., Coat_Weight=.35)
    o = mesh('shell', v, f, m.m, True)
    o.location, o.rotation_euler = (x, y, z), (.1, -.06, turn)
    return o


def starfish(x, y, r, turn, tone='#e8703c'):
    n, k = 160, 16
    v = [(0, 0, r * .24)]
    for j in range(1, k + 1):
        q = j / k
        for i in range(n):
            a = 2 * math.pi * i / n
            arm = .36 + .64 * (math.cos(2.5 * a) ** 2) ** 1.25
            rr = r * q * arm
            v.append((rr * math.cos(a), rr * math.sin(a), r * .24 * (1 - q ** 1.9) * (.55 + .45 * arm) + .05 * r * (1 - q) * math.cos(40 * a * q)))
    f = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
    for j in range(k - 1):
        for i in range(n):
            a, b = 1 + j * n + i, 1 + j * n + (i + 1) % n
            f.append((a, a + n, b + n, b))
    m = Mat('star', tone, .7)
    nz = m.node('ShaderNodeTexVoronoi', Scale=1.3)
    tc = m.node('ShaderNodeTexCoord')
    m.link(tc.outputs['Object'], nz.inputs['Vector'])
    m.link(m.ramp(nz.outputs['Distance'], [(.1, '#ffd0a0'), (.34, tone)]).outputs[0], m.b.inputs['Base Color'])
    bp = m.node('ShaderNodeBump', Strength=.5, Distance=.8)
    m.link(nz.outputs['Distance'], bp.inputs['Height'])
    m.link(bp.outputs[0], m.b.inputs['Normal'])
    o = mesh('star', v, f, m.m, True)
    o.location, o.rotation_euler = (x, y, .2), (0, 0, turn)
    return o


def stone(x, y, r, seed, tone='#8d8378', z=0., flat=.7):
    import bmesh
    g = np.random.default_rng(seed)
    me = bpy.data.meshes.new('stone')
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=5 if r > 8 else 3, radius=1)
    ks = g.normal(size=(9, 3)) * np.array([1.2, 1.7, 2.6] * 3)[:, None]
    ph = g.uniform(0, 6.28, 9)
    for w in bm.verts:
        p = np.array(w.co)
        d = 1 + sum(.085 / (1 + .5 * (i // 3)) * math.sin(float(ks[i] @ p) + ph[i]) for i in range(9))
        w.co = mathutils.Vector(p * d * r * np.array([1, .86, flat]))
    bm.to_mesh(me)
    bm.free()
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    m = Mat('stone', tone, .62)
    tc = m.node('ShaderNodeTexCoord')
    nz = m.node('ShaderNodeTexNoise', Scale=.35 if r > 8 else .9, Detail=7., Roughness=.66)
    m.link(tc.outputs['Object'], nz.inputs['Vector'])
    m.link(m.ramp(nz.outputs[0], [(.32, '#4a423c'), (.68, tone)]).outputs[0], m.b.inputs['Base Color'])
    bp = m.node('ShaderNodeBump', Strength=.7, Distance=1.)
    m.link(nz.outputs[0], bp.inputs['Height'])
    m.link(bp.outputs[0], m.b.inputs['Normal'])
    me.materials.append(m.m)
    o = link(bpy.data.objects.new('stone', me))
    o.location, o.rotation_euler = (x, y, z), (0, 0, g.uniform(0, 6.28))
    return o


ROCKS = ((-226, 262, 24, 3), (-196, 284, 15, 4), (222, 246, 20, 5), (196, 272, 13, 6), (232, 282, 24, 8))


def water():
    """The sea: what a place is like follows from how far it is from the edge."""
    step = .8
    xs = np.arange(-W / 2 - 6, W / 2 + 6, step)
    ys = np.arange(away(70), away(UP + 8), step)
    X, Y = np.meshgrid(xs, ys)
    sh = X.shape
    d = Y * SIN - shore(X)
    n1, n2, n3, n4 = noise(sh, 26, 3, 2), noise(sh, 7, 5, 3), noise(sh, 3, 9, 2), noise(sh, 46, 12, 2)
    far = smooth(0, 60, d)
    swell = np.sin(2 * np.pi * (d + 7 * n1) / 33)
    z = -.4 + far * (1.15 * swell + .55 * n2 + .24 * n3) + .1 * n3
    # a net of light on the shallow ground, lace of foam along the edge and on the crests
    net = np.exp(-(n2 / .2) ** 2) * .6 + np.exp(-((noise(sh, 9, 21, 2)) / .16) ** 2) * .5
    net *= smooth(2, 18, d) * (1 - smooth(60, 190, d))
    lace = np.exp(-(noise(sh, 4.2, 31, 2) / .34) ** 2)
    edge = np.exp(-((d - 1.5) / 2.2) ** 2) + .75 * lace * (1 - smooth(4, 24, d)) * smooth(-2, 2, d)
    crest = sum(a * np.exp(-((d - c - 4 * n1) / 4.2) ** 2) * smooth(-.1, .9, n4 + b) * lace for c, a, b in ((44, 1., .1), (84, .8, -.1), (128, .6, -.3)))
    foam = edge + crest
    for x, y, r, _ in ROCKS:
        q = np.hypot(X - x, (Y - away(y)) * 1.1) / r
        foam = foam + np.exp(-((q - 1.08) / .12) ** 2) * (.5 + .5 * lace) + .4 * lace * np.exp(-((q - 1.3) / .22) ** 2)
    m = Mat('sea', '#1fb4c2', .14, 0., IOR=1.33, Specular_IOR_Level=.55)
    dep = attribute(m, 'deep')
    col = m.ramp(dep, [(0., '#d4f6e6'), (.07, '#9cecdc'), (.22, '#3fd0cf'), (.48, '#119fbd'), (.80, '#0b74a6'), (1., '#0a5f95')]).outputs[0]
    lit = m.ramp(attribute(m, 'net'), [(0., '#000000'), (1., '#a8ffe8')]).outputs[0]
    col = m.mul(col, lit, 'ADD', .30)
    white = m.t.nodes.new('ShaderNodeMix')
    white.data_type = 'RGBA'
    m.link(attribute(m, 'foam'), white.inputs[0])
    m.link(col, white.inputs[6])
    white.inputs[7].default_value = (*rgb('#ffffff'), 1)
    m.link(white.outputs[2], m.b.inputs['Base Color'])
    m.link(attribute(m, 'solid'), m.b.inputs['Alpha'])
    rr = m.node('ShaderNodeMapRange', To_Min=.14, To_Max=.8)
    m.link(attribute(m, 'foam'), rr.inputs[0])
    m.link(rr.outputs[0], m.b.inputs['Roughness'])
    foam = np.clip(foam, 0, 1)
    solid = np.clip(.05 + .62 * smooth(0, 26, d) + .33 * smooth(20, 90, d), 0, 1)
    relief(z, xs, ys, m.m, 'sea', deep=np.clip(d / 190, 0, 1), net=net, foam=foam, solid=np.clip(np.maximum(solid, foam), 0, 1) * (d > -2.5))


def beach():
    fresh()
    evening(warm=False)
    step = 1.
    xs, ys = np.arange(-W / 2 - 12, W / 2 + 12, step), np.arange(away(UP - H - 12), away(UP + 30), step)
    X, Y = np.meshgrid(xs, ys)
    d = Y * SIN - shore(X)
    lump, big, wind = noise(X.shape, 11, 7), noise(X.shape, 60, 8, 2), noise(X.shape, 22, 9, 2)
    dry = smooth(8, -46, d)
    z = .3 * lump + .9 * big * dry + .32 * np.sin((Y + 5 * wind + X * .18) / 4.6) * dry * smooth(-.2, 1.1, big)
    z = z - 13 * (1 - np.exp(-np.maximum(d, 0) / 46)) + 1.2 * dry - .6
    damp = smooth(-34 + 7 * wind, -8 + 4 * wind, d)
    relief(z, xs, ys, sand(damp=True), damp=damp)
    water()
    for x, y, r, s in ROCKS:
        stone(x, away(y), r, s, '#9a8a78')
    at = lambda px, top: (px - 206, away(320 - top))                    # from the left and the top of a 412-wide screen
    for px, top, r, turn, tone in ((18, 344, 11, .5, '#f6c9b4'), (397, 318, 9, -.9, '#f3e2cf'), (204, 246, 6.5, 2.4, '#f4b8a4'), (112, 590, 11, 1.2, '#f6d8c0'), (402, 478, 11, .2, '#f0b6a2'), (322, 618, 9, 2.0, '#f6c9b4'), (-22, 470, 11, 1.9, '#f0b6a2'), (436, 560, 11, -.4, '#f6d8c0')):
        scallop(*at(px, top), r, turn, tone)
    for px, top, r, turn, tone in ((395, 400, 12, .3, '#e8643a'), (15, 492, 13, 1.1, '#f08a3c'), (300, 242, 8.5, .8, '#ea7444'), (214, 640, 11, .5, '#e8643a'), (442, 388, 12, .9, '#f08a3c'), (-30, 330, 11, .2, '#e8643a')):
        starfish(*at(px, top), r, turn, tone)
    g = np.random.default_rng(4)
    for i in range(70):
        x, top = g.uniform(-50, 462), g.uniform(212, 690)
        stone(*at(x, top), g.uniform(.7, 2.1), 100 + i, g.choice(['#a08c76', '#c9b89e', '#7f7368', '#e6dccb']))
    for crown, seed, lean in ((LEFT, 3, -26), (RIGHT, 8, 30)):
        palm(crown, seed, lean, crowns=False)
    snap('beach', W, H, (0, MIDY), clear=False)


# ---- palms ----
def leaf():
    m = Mat('leaf', '#3f8f2c', .42, 0., Specular_IOR_Level=.5)
    tip = attribute(m, 'tip')
    c = m.ramp(tip, [(0., '#2c6e22'), (.55, '#4fa032'), (1., '#a9c84a')]).outputs[0]
    m.link(c, m.b.inputs['Base Color'])
    tr = m.t.nodes.new('ShaderNodeBsdfTranslucent')
    m.link(m.mul(c, m.ramp(tip, [(0., '#d8ff8a'), (1., '#ffffaa')]).outputs[0], fac=.5), tr.inputs['Color'])
    mx = m.t.nodes.new('ShaderNodeMixShader')
    mx.inputs[0].default_value = .34
    out = m.t.nodes['Material Output']
    m.link(m.b.outputs[0], mx.inputs[1])
    m.link(tr.outputs[0], mx.inputs[2])
    m.link(mx.outputs[0], out.inputs['Surface'])
    return m.m


def frond(az, length, rise, droop, seed, mat):
    """One leaf of the palm: a rib that bends under its weight, with a comb of narrow blades on either side."""
    g = np.random.default_rng(seed)
    n = 46
    s = np.linspace(0, 1, n)
    ang = rise - (rise + droop) * s ** 1.25
    dh, dz = np.cos(ang), np.sin(ang)
    hx = np.r_[0, np.cumsum((dh[1:] + dh[:-1]) / 2)] * length / (n - 1)
    hz = np.r_[0, np.cumsum((dz[1:] + dz[:-1]) / 2)] * length / (n - 1)
    bend = g.uniform(-.16, .16)
    a = az + bend * s
    P = np.stack([np.cos(a) * hx, np.sin(a) * hx, hz], 1)
    T = np.gradient(P, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    S = np.cross(T, [0, 0, 1.])
    S /= np.linalg.norm(S, axis=1, keepdims=True)
    N = np.cross(S, T)
    v, f, tip = [], [], []
    for i in range(3, n):
        q = s[i]
        ln = length * .36 * math.sin(math.pi * min(1, .16 + .80 * q)) ** .7 * g.uniform(.86, 1.08)
        for side in (-1, 1):
            out = math.radians(62 - 34 * q + g.uniform(-5, 5))
            base = len(v)
            for k in range(6):
                u = k / 5
                away_ = S[i] * side * math.sin(out) + T[i] * math.cos(out) + N[i] * .16
                p = P[i] + away_ * ln * u + np.array([0, 0, -1]) * ln * .46 * u ** 2
                wide = (.95 + 1.35 * (1 - q)) * (1 - u) ** .7 * (.55 + .9 * min(1, u * 5)) + .05
                cross = T[i] * math.sin(out) * wide - S[i] * side * math.cos(out) * wide
                v += [p - cross, p + N[i] * .35 * wide, p + cross]
                tip += [.25 + .5 * u + .25 * q] * 3
                if k:
                    b = base + 3 * k
                    f += [(b - 3, b, b + 1, b - 2), (b - 2, b + 1, b + 2, b - 1)]
    for i in range(n):                                      # the rib
        r = 1.5 * (1 - q * .0) * (1 - s[i]) + .35
        for j in range(5):
            w = 2 * math.pi * j / 5
            v.append(P[i] + S[i] * r * math.cos(w) + N[i] * r * math.sin(w))
            tip.append(.95)
    b0 = len(v) - 5 * n
    for i in range(n - 1):
        for j in range(5):
            f.append((b0 + i * 5 + j, b0 + i * 5 + (j + 1) % 5, b0 + (i + 1) * 5 + (j + 1) % 5, b0 + (i + 1) * 5 + j))
    o = mesh('frond', v, f, mat, True)
    o.data.attributes.new('tip', 'FLOAT', 'POINT').data.foreach_set('value', np.asarray(tip, np.float32))
    return o


HIGH = 150.


def spot(crown):
    """The place of a crown in the world."""
    return crown[0], away(crown[1], HIGH), HIGH


def palm(crown, seed, lean, crowns=True, wood_=True):
    """Three sets of fronds (each all round the crown; the first hangs lowest), the nuts, and the trunk."""
    g = np.random.default_rng(seed)
    m = leaf()
    x, y, z = spot(crown)
    sets = [[], [], []]
    n = 21
    for i in range(n if crowns else 0):
        ring = i % 3
        az = 2 * math.pi * i / n + g.uniform(-.1, .1)
        o = frond(az, g.uniform(84, 98) * (1 if ring else .82), (.28, .62, .98)[ring], (1.12, .86, .55)[ring], seed * 100 + i, m)
        o.location = (x, y, z)
        sets[ring].append(o)
    if not wood_:
        return sets, [], None
    nut = Mat('nut', '#7a4a20', .5)
    nuts = []
    for i in range(4):
        a = -1.9 + i * .75
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=6.2, location=(x + 7 * math.cos(a), y + 7 * math.sin(a), z - 8))
        q = bpy.context.object
        q.data.materials.append(nut.m)
        q.data.polygons.foreach_set('use_smooth', [True] * len(q.data.polygons))
        nuts.append(q)
    k, r = 90, 20
    v, f = [], []
    for i in range(k + 1):
        u = i / k
        c = np.array([x + lean * (1 - u) ** 1.7, y - 6 * (1 - u), z * u])
        rad = 8.6 - 3.4 * u + 2.6 * (1 - u) ** 8 + .55 * (abs((u * 24) % 1 - .5) * 2)
        for j in range(r):
            a = 2 * math.pi * j / r
            v.append(c + np.array([rad * math.cos(a), rad * math.sin(a), 0]))
    for i in range(k):
        for j in range(r):
            f.append((i * r + j, i * r + (j + 1) % r, (i + 1) * r + (j + 1) % r, (i + 1) * r + j))
    b = Mat('bark', '#9c7a56', .85)
    geo = b.node('ShaderNodeNewGeometry')
    nz = b.node('ShaderNodeTexNoise', Scale=.35, Detail=6., Roughness=.7)
    b.link(geo.outputs['Position'], nz.inputs['Vector'])
    b.link(b.ramp(nz.outputs[0], [(.3, '#6a4a30'), (.7, '#c09a70')]).outputs[0], b.b.inputs['Base Color'])
    trunk = mesh('trunk', v, f, b.m, True)
    return sets, nuts, trunk


def palms():
    """Each crown in two layers; what is not seen still throws its shadow on them."""
    for side, crown, seed, lean in (('l', LEFT, 3, -26), ('r', RIGHT, 8, 30)):
        for k in range(2):
            fresh()
            evening(front=.5)
            sets, _, _ = palm(crown, seed, lean, wood_=False)
            show = sets[0] if k == 0 else sets[1] + sets[2]
            for o in sets[0] + sets[1] + sets[2]:
                o.visible_camera = o in show
            snap(f'palm-{side}{k}', *CROWN, center=crown, bounces=4)


SHADE = (520., 420., 10.)                                   # the size of the shadow's picture and the height of its middle


def shade():
    """What the crowns take from the sunlight on the sand."""
    fresh()
    evening(front=0, fill=.001)
    for crown, seed, lean in ((LEFT, 3, -26), (RIGHT, 8, 30)):
        sets, _, _ = palm(crown, seed, lean, wood_=False)
        for o in sets[0] + sets[1] + sets[2]:
            o.visible_camera = False
    xs, ys = np.linspace(-320, 320, 3), np.linspace(away(-340), away(340), 3)
    relief(np.zeros((3, 3)), xs, ys, Mat('floor', '#ffffff', 1.).m)
    snap('shade', SHADE[0], SHADE[1], center=(0, SHADE[2]), clear=False, bounces=1, scale=1.)


if __name__ == '__main__':
    run({'beach': beach, 'palms': palms, 'shade': shade})
