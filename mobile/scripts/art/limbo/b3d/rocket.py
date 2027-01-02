"""The rocket: pearl enamel, crimson lacquer, gold rings, lit portholes, four fins it stands on. It looks the same after a quarter turn, so a
few pictures of its roll make an endless one.
python3 rocket.py stand            the rocket on its pad, engine off
python3 rocket.py bits             pieces that fly off when it bursts: the nose, a fin, the middle
python3 rocket.py fly [n ...]      the film of the flight: first it tips away from us (0-7), then it rolls (8-19, a quarter turn)"""
from kit import *

PROFILE = [(1.70, 1.30), (2.5, 1.53), (3.6, 1.77), (4.8, 1.89), (6.0, 1.85), (7.1, 1.68), (8.15, 1.42), (8.9, 1.20), (9.6, .93), (10.2, .63), (10.65, .36), (10.95, .16)]
TIP, ROLL = 8, 12                                           # pictures of the tipping and of the roll
LEAN = 31.                                                  # how far it has tipped in the flight (degrees)


def radius(y):
    """The body's radius at a height (metres): a smooth curve through PROFILE."""
    Y, R = np.array(PROFILE).T
    d = np.gradient(R, Y)
    i = int(np.clip(np.searchsorted(Y, y) - 1, 0, len(Y) - 2))
    h = Y[i + 1] - Y[i]
    t = (y - Y[i]) / h
    return (2 * t**3 - 3 * t**2 + 1) * R[i] + (t**3 - 2 * t**2 + t) * h * d[i] + (-2 * t**3 + 3 * t**2) * R[i + 1] + (t**3 - t**2) * h * d[i + 1]


def shell(y0, y1, mat, out=0., n=40, grooves=()):
    """A piece of the body's skin between two heights, `out` metres proud of it, with fine joints."""
    pts = []
    for y in np.linspace(y0, y1, n):
        pts.append((radius(y) + out, y))
    for g in grooves:
        pts += [(radius(g) + out + d, g + e) for e, d in ((-.035, 0.), (-.012, -.03), (.012, -.03), (.035, 0.))]
    pts.sort(key=lambda p: p[1])
    if out:
        pts = [(radius(y0), y0)] + pts + [(radius(y1), y1)]
    return lathe([(r * M, y * M) for r, y in pts], mat, n=160, axis='Y')


def ring(y, r, t, mat, n=160, squash=1.):
    """A round band at a height: r its radius, t its thickness."""
    return lathe([((r + t * math.cos(a)) * M, (y + t * squash * math.sin(a)) * M) for a in np.linspace(-math.pi / 2, math.pi / 2, 13)], mat, n=n, axis='Y')


def on_skin(o, y, turn, lift=0.):
    """Puts a piece made round the z axis on the body, facing outwards."""
    slope = math.atan2(radius(y - .05) - radius(y + .05), .1)
    r = radius(y) + lift
    o.matrix_world = mathutils.Matrix.Rotation(math.radians(turn), 4, 'Y') @ mathutils.Matrix.Translation((0, y * M, r * M)) @ mathutils.Matrix.Rotation(-slope, 4, 'X')
    return o


def enamel(name, color, rough=.2, deep=None):
    """Thick lacquer: fine seams from top to bottom, a little dirt in the joints, a hard clear coat."""
    m = Mat(name, color, rough, 0., Coat_Weight=1., Coat_Roughness=.04, Specular_IOR_Level=.6)
    n = m.node('ShaderNodeAmbientOcclusion', samples=4, Distance=6.)
    r = m.ramp(n.outputs['AO'], [(.25, deep or '#8c93a8'), (.8, '#ffffff')])
    c = m.t.nodes.new('ShaderNodeRGB')
    c.outputs[0].default_value = (*rgb(color), 1)
    m.link(m.mul(c.outputs[0], r.outputs[0]), m.b.inputs['Base Color'])
    return m.m


def glass(name='glass'):
    """A lit window: bright in the middle, deep blue at the edge, with the sky's reflection."""
    m = Mat(name, '#0a4a8a', .06, 0., Coat_Weight=1., Coat_Roughness=.02)
    tc = m.node('ShaderNodeTexCoord')
    ln = m.node('ShaderNodeVectorMath', operation='LENGTH')
    m.link(tc.outputs['Object'], ln.inputs[0])
    mr = m.node('ShaderNodeMapRange', From_Min=0., From_Max=.62 * M)
    m.link(ln.outputs['Value'], mr.inputs[0])
    rp = m.ramp(mr.outputs[0], [(0., '#d6fbff'), (.35, '#55dcff'), (.8, '#0a78e0'), (1., '#04306e')])
    m.link(rp.outputs[0], m.b.inputs['Emission Color'])
    m.b.inputs['Emission Strength'].default_value = .95
    return m.m


def fin(turn, lac, au, steel):
    """A swept fin with a gold edge and a foot."""
    lead = [(1.72, 4.55), (2.05, 4.05), (2.45, 3.35), (2.83, 2.5), (3.10, 1.6), (3.22, .8), (3.24, .30)]
    back = [(2.84, .30), (2.66, .92), (2.36, 1.42), (1.96, 1.78), (1.36, 2.02)]
    def smooth(p, n=36):
        p = np.array(p)
        t = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
        q = np.linspace(0, t[-1], n)
        return np.stack([np.interp(q, t, np.convolve(np.r_[p[0, k], p[:, k], p[-1, k]], [.18, .64, .18], 'same')[1:-1] if k < 2 else 0) for k in (0, 1)], 1)
    L, B = smooth(lead), smooth(back, 24)
    pts = np.r_[[(1.2, 4.55)], L, B, [(1.0, 2.02)]]
    n, t = len(pts), .15
    v = [(x * M, y * M, s * t * M) for s in (-1, 1) for x, y in pts]
    f = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
    o = mesh('fin', v, f, lac)
    b = o.modifiers.new('b', 'BEVEL')
    b.width, b.segments, b.limit_method, b.angle_limit = 1.6, 5, 'ANGLE', math.radians(40)
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    o.modifiers.new('n', 'WEIGHTED_NORMAL').keep_sharp = False
    c = bpy.data.curves.new('edge', 'CURVE')
    c.dimensions, c.bevel_depth, c.bevel_resolution = '3D', .105 * M, 6
    s = c.splines.new('POLY')
    s.points.add(len(L) - 1)
    for p, (x, y) in zip(s.points, L):
        p.co = (x * M, y * M, 0, 1)
    c.materials.append(au)
    e = link(bpy.data.objects.new('edge', c))
    foot = lathe([(0, .30 * M), (.20 * M, .30 * M), (.24 * M, .18 * M), (.42 * M, .14 * M), (.45 * M, .06 * M), (.42 * M, 0), (0, 0)], steel, at=(3.04 * M, 0, 0), n=48, axis='Y')
    g = parent([o, e, foot], 'finset')
    g.rotation_euler = (0, math.radians(turn), 0)
    return g


def rocket(lit=False):
    """The whole rocket; returns the empty that holds it (its foot at 0,0,0)."""
    white = enamel('white', '#eef2fb')
    red = enamel('red', '#b80016', .2, '#30000a')
    navy = enamel('navy', '#16245e', .18, '#050a20')
    au = warm_gold()
    steel = Mat('steel', '#7d8494', .3, 1.).m
    dark = Mat('dark', '#1c1f29', .38, .9).m
    parts = [shell(1.70, 8.15, white, n=70, grooves=(2.35, 4.25, 7.25)), shell(8.15, 10.95, red, n=40, grooves=(9.25,))]
    parts += [shell(2.62, 3.34, navy, .012), ring(2.62, radius(2.62) + .015, .035, au), ring(3.34, radius(3.34) + .015, .035, au)]
    parts += [ring(8.15, radius(8.15) + .03, .13, au, squash=1.25), ring(1.70, 1.30, .14, au, squash=1.1)]
    parts.append(lathe([(r * M, y * M) for r, y in ((0, 11.72), (.03, 11.7), (.05, 11.35), (.10, 11.12), (.17, 11.0), (.20, 10.92), (.17, 10.84), (.1, 10.82))], au, n=48, axis='Y'))
    # the engine: a dark collar and a bell
    parts.append(lathe([(r * M, y * M) for r, y in ((1.28, 1.70), (1.24, 1.5), (1.0, 1.42), (.6, 1.4))], dark, n=120, axis='Y'))
    bell = [(.60, 1.42), (.64, 1.25), (.76, 1.02), (.93, .76), (1.04, .58), (1.06, .52), (1.02, .50), (.97, .56), (.86, .78), (.70, 1.02), (.56, 1.25), (.0, 1.3)]
    parts.append(lathe([(r * M, y * M) for r, y in bell], steel, n=140, axis='Y'))
    for y, r in ((1.12, .71), (.86, .87)):
        parts.append(ring(y, r, .035, dark, n=120))
    if lit:
        hot = Mat('hot', '#ffb040', .5)
        hot.b.inputs['Emission Color'].default_value = (*rgb('#ffb45a'), 1)
        hot.b.inputs['Emission Strength'].default_value = 9.
        parts.append(lathe([(0, 1.0 * M), (.66 * M, 1.0 * M)], hot.m, n=64, axis='Y'))
    # portholes and rivets, the same on all four sides
    win = glass()
    for q in range(4):
        for y, r in ((6.25, .60), (4.72, .33)):
            p = parent([lathe([((r + a) * M, b * M) for a, b in ((.20, -.16), (.20, .02), (.15, .09), (.06, .11), (0., .05), (-.02, -.06))], au, n=72),
                        lathe([((r + .0) * M, .0), (r * .93 * M, .02 * M), (r * .7 * M, .07 * M), (r * .4 * M, .10 * M), (0, .115 * M)], win, n=64)], 'port')
            parts.append(on_skin(p, y, q * 90))
    dots = []
    for y in (2.0, 3.85, 7.6, 8.62):
        for i in range(40):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=.045 * M)
            o = bpy.context.object
            o.data.materials.append(steel)
            bpy.ops.object.shade_smooth()
            dots.append(on_skin(o, y, i * 9 + 4.5))
    parts += dots
    parts += [fin(q * 90, red, au, steel) for q in range(4)]
    return parent(parts, 'rocket')


def bits():
    """The pieces it bursts into, each in a picture of 120 x 120 units."""
    for name, turn in (('nose', (.5, 0, -.7)), ('fin', (.2, -.5, .5)), ('hull', (-.5, .3, .6))):
        fresh()
        white, red, au = enamel('white', '#eef2fb'), enamel('red', '#b80016', .2, '#30000a'), warm_gold()
        steel, dark = Mat('steel', '#7d8494', .3, 1.).m, Mat('dark', '#15171f', .6, .6).m
        if name == 'nose':
            p = [shell(8.15, 10.95, red, n=40, grooves=(9.25,)), ring(8.15, radius(8.15) + .03, .13, au, squash=1.25),
                 lathe([(0, 8.3 * M), (1.3 * M, 8.1 * M)], dark, n=80, axis='Y')]
            mid = (0, 9.4 * M, 0)
        elif name == 'fin':
            p, mid = [fin(0, red, au, steel)], (2.3 * M, 2.2 * M, 0)
        else:
            win = glass()
            p = [shell(4.0, 7.1, white, n=40, grooves=(4.25, 6.9)), lathe([(0, 6.7 * M), (1.66 * M, 7.05 * M)], dark, n=90, axis='Y'), lathe([(1.8 * M, 4.05 * M), (0, 4.4 * M)], dark, n=90, axis='Y')]
            for q in range(4):
                o = parent([lathe([((.6 + a) * M, b * M) for a, b in ((.20, -.16), (.20, .02), (.15, .09), (.06, .11), (0., .05), (-.02, -.06))], au, n=72),
                            lathe([(.6 * M, 0), (.42 * M, .07 * M), (0, .115 * M)], win, n=64)], 'port')
                p.append(on_skin(o, 5.6, q * 90))
            mid = (0, 5.55 * M, 0)
        g = parent(p)
        g.matrix_world = mathutils.Euler(turn).to_matrix().to_4x4() @ mathutils.Matrix.Translation([-c for c in mid])
        sky()
        area((-330, 320, 420), 130, 2600000, '#ffe2b8')
        area((0, -300, 200), 200, 1800000, '#ff8a2a')
        area((360, 160, -240), 220, 2600000, '#5c9dff')
        film('bit-' + name, (-60, -60, 60, 60), 1.5, SM, at=(0, 0, 0), eye=0)


def lights(fire=0.):
    """A white sun from the upper left, blue light from space behind it on the right; `fire` is the light of its own flame."""
    sky()
    area((-360, 400, 380), 130, 3300000, '#fff3e0', to=(0, 110, 0))
    area((360, 260, -240), 220, 2600000, '#5c9dff', to=(0, 110, 0))
    area((-300, 60, -260), 160, 900000, '#8a6bff', to=(0, 110, 0))
    area((260, 120, 460), 200, 300000, '#8fb6ff', to=(0, 100, 0), glossy=False)
    if fire:
        area((0, -70, 40), 90, 1500000 * fire, '#ff8a2a', to=(0, 60, 0), glossy=False)


def pose(g, lean, roll):
    """Tips the rocket away from us round its middle and turns it about its own axis."""
    c = mathutils.Matrix.Translation((0, 100, 0))
    g.matrix_world = c @ mathutils.Matrix.Rotation(-math.radians(lean), 4, 'X') @ mathutils.Matrix.Rotation(math.radians(roll), 4, 'Y') @ c.inverted()


if __name__ == '__main__':
    SC, SM = float(os.environ.get('SCALE', 2.2)), int(os.environ.get('SAMPLES', 64))
    what = sys.argv[1] if len(sys.argv) > 1 else 'stand'
    if what == 'bits':
        bits()
        sys.exit()
    fresh()
    g = rocket(what == 'fly')
    if what == 'stand':
        lights()
        film('rk-stand', (-85, -18, 85, 232), SC, SM)
    else:
        lights(1.)
        for k in [int(a) for a in sys.argv[2:]] or range(TIP + ROLL):
            u = min(1., k / TIP)
            pose(g, LEAN * u * u * (3 - 2 * u), (k - TIP) * 90. / ROLL if k > TIP else 0.)
            film(f'rk-{k:02d}', (-85, -18, 85, 232), SC, SM, at=(0, 100., 0), eye=EYE - 65 * u)
