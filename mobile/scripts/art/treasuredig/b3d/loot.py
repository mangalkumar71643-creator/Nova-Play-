"""What lies under the sand: gold pieces, a pearl in its shell, cut stones, a crown, the treasure chest (its lid opens in LID steps); and
the gold piece that turns while it falls."""
from kit import *

W, H, MID = 96., 84., (0., 20.)                             # the small finds; they stand on z = 0 round the middle
CW, CH, CMID = 200., 190., (0., 62.)                        # the chest
LID = (0., 7., 22., 43., 66., 87., 103., 99.)


def star(r, z, mat, k=.44, h=.5, n=5):
    v, f = [(0, 0, z + h * 1.9)], []
    for i in range(2 * n):
        a = math.pi * i / n + math.pi / 2
        q = r if i % 2 == 0 else r * k
        v.append((q * math.cos(a), q * math.sin(a), z))
    f = [(0, 1 + i, 1 + (i + 1) % (2 * n)) for i in range(2 * n)]
    return mesh('star', v, f, mat)


def piece(r, g, deep):
    """A gold piece lying flat, both sides struck with a star."""
    t = r * .13
    P = [lathe([(0, t * .62), (r * .70, t * .62), (r * .74, t * .9), (r * .80, t * .9), (r * .83, t * .62), (r * .87, t * .66), (r * .90, t * 1.15), (r * .97, t * 1.15), (r, t * .8),
                (r, -t * .8), (r * .97, -t * 1.15), (r * .90, -t * 1.15), (r * .87, -t * .66), (r * .83, -t * .62), (r * .80, -t * .9), (r * .74, -t * .9), (r * .70, -t * .62), (0, -t * .62)], g, n=72)]
    P.append(star(r * .58, t * .6, g, h=t * .45))
    b = star(r * .58, t * .6, g, h=t * .45)
    b.rotation_euler = (math.pi, 0, 0)
    P.append(b)
    return P


def one(r, g):
    """One mesh of a gold piece, to be used many times."""
    P = piece(r, g, None)
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for o in P:
        o.select_set(True)
    bpy.context.view_layer.objects.active = P[0]
    bpy.ops.object.join()
    o = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    me = o.data
    bpy.data.objects.remove(o)
    return me


def strew(me, places):
    out = []
    for at, turn in places:
        o = link(bpy.data.objects.new('piece', me))
        o.location, o.rotation_euler = at, turn
        out.append(o)
    return out


def dome(n, a, b, h, seed, tilt=.5):
    """Places over a dome of a x b and the height h: each piece leans the way the heap falls off."""
    g = np.random.default_rng(seed)
    out = []
    for i in range(n):
        r, w = math.sqrt(g.uniform(0, 1)), g.uniform(0, 2 * math.pi)
        x, y = a * r * math.cos(w), b * r * math.sin(w)
        z = h * (1 - r ** 2) * .9 + g.uniform(-.9, 1.3)
        nx, ny = 2 * h * x / a ** 2 * .8 + g.normal(0, tilt * .55), 2 * h * y / b ** 2 * .8 + g.normal(0, tilt * .55)
        q = mathutils.Vector((nx, ny, 1)).to_track_quat('Z', 'Y').to_euler()
        out.append(((x, y, z), tuple(q)))
    return out


def coins():
    g = polish('gold', '#ffc93e', .2)
    me = one(9.6, g)
    strew(me, dome(34, 21, 17, 15, 8, .45))
    strew(me, [((-20, -11, 1.4), (.1, .05, 0)), ((21, -9, 1.6), (.05, -.14, 1)), ((4, -17, 1.4), (.06, .03, 2)), ((-7, -13.5, 9.4), (1.05, .25, .3)), ((9.5, -7.5, 15.6), (.95, -.35, 1.2)), ((-3, 2, 19), (.45, .2, .5))])


def fan(r, turn, tone, inner, deep=.42, ribs=11):
    """Half an oyster: a ribbed bowl with its hinge at 0, opening upwards."""
    n, k = 110, 26
    v = [(0, 0, 0)]
    for j in range(1, k + 1):
        q = j / k
        for i in range(n + 1):
            a = math.radians(-74 + 148 * i / n)
            rib = math.cos(i / n * math.pi * 2 * ribs)
            rr = r * q * (1 + .035 * rib * q ** 2) * (1 - .05 * abs(a))
            bowl = -deep * r * math.sin(math.pi * min(1, q * .94) ** .9) * math.cos(a * .95)
            v.append((rr * math.sin(a), rr * math.cos(a), bowl + .035 * r * rib * q + .12 * r * q ** 5))
    f = [(0, 1 + i, 2 + i) for i in range(n)]
    for j in range(k - 1):
        for i in range(n):
            a = 1 + j * (n + 1) + i
            f.append((a, a + n + 1, a + n + 2, a + 1))
    m = Mat('shell', tone, .34, 0., Coat_Weight=.5)
    at = m.node('ShaderNodeNewGeometry')
    mx = m.t.nodes.new('ShaderNodeMix')
    mx.data_type = 'RGBA'
    m.link(at.outputs['Backfacing'], mx.inputs[0])
    mx.inputs[6].default_value, mx.inputs[7].default_value = (*rgb(inner), 1), (*rgb(tone), 1)
    m.link(mx.outputs[2], m.b.inputs['Base Color'])
    o = mesh('fan', v, f, m.m, True)
    o.rotation_euler = turn
    s = o.modifiers.new('s', 'SOLIDIFY')
    s.thickness, s.offset = 1.3, 0
    return o


def pearl():
    low = fan(30, (0, 0, math.pi), '#e0603e', '#f7a890')
    low.location = (0, 13, 13)
    up = fan(31, (math.radians(76), 0, 0), '#e0603e', '#fbb8a2', deep=.34)
    up.location = (0, 13, 12)
    up.scale = (1, 1, -1)
    m = Mat('pearl', '#fff6f2', .14, 0., Coat_Weight=1., Coat_Roughness=.03, Emission_Color='#ffe2ea', Emission_Strength=.06)
    lw = m.node('ShaderNodeLayerWeight', Blend=.35)
    m.link(m.ramp(lw.outputs['Facing'], [(0., '#f4ecea'), (.5, '#e6ccd6'), (1., '#a08cc8')]).outputs[0], m.b.inputs['Base Color'])
    ball((0, -3.5, 14.5), 10.6, m.m, seg=96)
    for x, y, r in ((-14, -6, 4.0), (13, -8, 3.4)):
        ball((x, y, 8.6), r, m.m, seg=48)


STONES = {  # deep, body, light, flash
    'ruby': ('#50000c', '#d80424', '#ff3a4c', '#ffc8cc'),
    'emerald': ('#003c1c', '#02a040', '#2ce878', '#ccffdc'),
    'diamond': ('#1060a8', '#38a8f0', '#a8e2ff', '#ffffff'),
    'violet': ('#2a0058', '#8414ec', '#bc6cff', '#f0dcff'),
}


def brilliant(kind, r, at, turn, n=8, sx=1., table=.60, crown=.34, pav=.86, seed=2):
    """A cut stone with its point down: every facet has its own light, as in a real one."""
    V, F = [], []

    def put(rad, z, off):
        s = len(V)
        V.extend([(rad * math.cos(2 * math.pi * (i + off) / n) * sx, rad * math.sin(2 * math.pi * (i + off) / n), z) for i in range(n)])
        return [s + i for i in range(n)]
    t, q, g0 = put(table, crown, 0), put(.86, crown * .52, .5), put(1., .03, 0)
    g1, lo, p = put(1., -.03, 0), put(.56, -.03 - pav * .5, .5), len(V)
    V.append((0, 0, -.03 - pav))
    w, mid = put(.60 * table, crown, .5), len(V)                                          # the facets below are seen through the table
    V.append((0, 0, crown))
    for i in range(n):
        j = (i + 1) % n
        F += [(t[i], w[i], t[j]), (w[i - 1], w[i], t[i]), (mid, w[i - 1], w[i])]
        F += [(t[i], q[i], t[j]), (t[i], g0[i], q[i]), (q[i], g0[j], t[j]), (q[i], g0[i], g0[j]), (g0[i], g1[i], g1[j], g0[j])]
        F += [(g1[i], lo[i], g1[j]), (lo[i], lo[j], g1[j]), (lo[i], p, lo[j])]
    deep, body, light, flash = STONES[kind]
    m = Mat(kind, body, .05, 0., Coat_Weight=.35, Coat_Roughness=.01, Specular_IOR_Level=.4)
    tone = attribute(m, 'tone')
    c = m.ramp(tone, [(0., deep), (.45, body), (.80, light), (1., flash)]).outputs[0]
    dim = m.t.nodes.new('ShaderNodeRGB')
    dim.outputs[0].default_value = (.16, .16, .16, 1)
    m.link(m.mul(c, dim.outputs[0]), m.b.inputs['Base Color'])
    m.link(c, m.b.inputs['Emission Color'])
    m.b.inputs['Emission Strength'].default_value = .86
    o = tidy(mesh('stone', [tuple(r * q for q in v) for v in V], F, m.m))
    b = o.modifiers.new('b', 'BEVEL')
    b.width, b.segments, b.limit_method = r * .012, 2, 'NONE'
    rnd = np.random.default_rng(seed)
    o.location, o.rotation_euler = at, turn
    bpy.context.view_layer.update()
    R = np.array(o.matrix_world.to_3x3())
    L = np.array([-.55, -.25, .80])
    tn = []
    for q in o.data.polygons:
        nn = R @ np.array(q.normal)
        tn.append(np.clip(.34 + .42 * float(nn @ L) + rnd.uniform(-.28, .28), .02, 1))
    o.data.attributes.new('tone', 'FLOAT', 'FACE').data.foreach_set('value', np.asarray(tn, np.float32))
    return o


def ruby():
    brilliant('ruby', 30, (0, 0, 25), (math.radians(-10), math.radians(-12), .2), n=8, seed=5)


def emerald():
    brilliant('emerald', 28, (0, 0, 25), (math.radians(-9), math.radians(11), .39), n=8, sx=1.16, table=.70, crown=.30, pav=.78, seed=9)


def diamond():
    brilliant('diamond', 32, (0, 0, 27), (math.radians(-11), math.radians(-7), .1), n=10, table=.56, seed=12)


def crown(at=(0, 0, 0), k=1., g=None):
    g = g or polish('crown', '#ffc838', .18)
    P = []
    n, pts = 210, 7
    lo, hi = [], []
    v, f = [], []
    rad = lambda z: 19.5 + .17 * z
    levels = 10
    for side in (0, 1):
        for i in range(n):
            a = 2 * math.pi * i / n
            u = (i * pts / n) % 1
            top = 11.5 + 17 * (1 - abs(2 * u - 1)) ** 1.25
            for j in range(levels + 1):
                z = top * j / levels
                r = rad(z) - 1.7 * side
                v.append((r * math.sin(a), -r * math.cos(a), z))
    m = n * (levels + 1)
    for i in range(n):
        q = (i + 1) % n
        for j in range(levels):
            a, b = i * (levels + 1) + j, q * (levels + 1) + j
            f += [(a, b, b + 1, a + 1), (m + a, m + a + 1, m + b + 1, m + b)]
        a, b = i * (levels + 1) + levels, q * (levels + 1) + levels
        f.append((a, b, m + b, m + a))
    P.append(tidy(mesh('crown', v, f, g, True)))
    for z, q in ((.8, 1.7), (9.2, 1.25)):
        r = rad(z)
        P.append(lathe([(r - 1, z - q), (r + .3, z - q * .9), (r + 1.3, z), (r + .3, z + q * .9), (r - 1, z + q)], g, n=140))
    red, green, blue = (Mat(c, c, .05, 0., Coat_Weight=1., Emission_Color=c, Emission_Strength=.35).m for c in ('#e8102c', '#0cb850', '#1c7cf4'))
    for i in range(pts):
        a = 2 * math.pi * (i + .5) / pts
        r = rad(28.5)
        P.append(ball((r * math.sin(a), -r * math.cos(a), 30.6), 2.9, g, seg=32))
        P.append(ball(((rad(15) + .4) * math.sin(a), -(rad(15) + .4) * math.cos(a), 15.6), (2.5, 1.5, 3.2), red, turn=(0, 0, a), seg=24))
        b = 2 * math.pi * i / pts
        P.append(ball(((rad(5) + .5) * math.sin(b), -(rad(5) + .5) * math.cos(b), 5), (2.7, 1.4, 2.3), (green, blue)[i % 2], turn=(0, 0, b), seg=24))
        P.append(ball(((rad(5) + .5) * math.sin(a), -(rad(5) + .5) * math.cos(a), 5), (2.1, 1.3, 1.9), red, turn=(0, 0, a), seg=24))
    velvet = Mat('velvet', '#9a0418', .85, 0., Sheen_Weight=.4).m
    P.append(ball((0, 0, 3), (19.4, 19.4, 13), velvet, seg=64))
    return group(P, at=at, turn=(math.radians(-8), 0, .18), scale=(k, k, k))


# ---- the chest ----
X, Y, Z = 40., 27., 35.                                     # half its width, half its depth, the height of its box


def chest(lid):
    """The box with its heap of gold; the lid is `lid` degrees open."""
    g = polish('gold', '#ffc640', .22)
    w1, w2 = wood('w1', '#a8602c', '#4a200c', .05, 0, .5, 1), wood('w2', '#94501f', '#3e1a0a', .05, 0, .5, 4)
    dark = Mat('dark', '#1a0a04', .9).m
    rows = 4
    for i in range(rows):
        z0, z1 = Z * i / rows, Z * (i + 1) / rows - .5
        m = (w1, w2)[i % 2]
        for s in (-1, 1):
            box(-X + .8, s * Y - 1.7, X - .8, s * Y + 1.7, z0, z1, m, .5)
            box(s * X - 1.7, -Y + .8, s * X + 1.7, Y - .8, z0, z1, m, .5)
    box(-X + 1, -Y + 1, X - 1, Y - 1, 0, 2, dark, 0)
    for s in (-1, 1):                                       # gold edges, straps and nails
        box(-X - 2.6, s * (Y + .4) - 2.6, X + 2.6, s * (Y + .4) + 2.6, Z - 4.6, Z + .6, g, .9)
        box(s * (X + .4) - 2.6, -Y - 2, s * (X + .4) + 2.6, Y + 2, Z - 4.6, Z + .6, g, .9)
        box(-X - 2.6, s * (Y + .4) - 2.6, X + 2.6, s * (Y + .4) + 2.6, -.4, 4.2, g, .9)
        box(s * (X + .4) - 2.6, -Y - 2, s * (X + .4) + 2.6, Y + 2, -.4, 4.2, g, .9)
        for t in (-1, 1):
            box(s * X - 4.2, t * (Y + .5) - 2.7, s * X + 4.2, t * (Y + .5) + 2.7, 0, Z, g, .9)
            box(s * (X + .5) - 2.7, t * Y - 4.2, s * (X + .5) + 2.7, t * Y + 4.2, 0, Z, g, .9)
        for x in (-19, 19):
            box(x - 3.2, s * (Y + .6) - 2.2, x + 3.2, s * (Y + .6) + 2.2, 0, Z, g, .8)
    for x in (-X, -19, 19, X):
        for z in (8, 17.5, 27):
            ball((x, -Y - 3.2, z), (1.5, 1.1, 1.5), g, seg=20)
    # the lock
    box(-7.5, -Y - 4.0, 7.5, -Y - 1, Z - 17, Z - 1, g, 1.6, 5)
    ball((0, -Y - 4.0, Z - 8), (2.2, 1, 2.2), dark, seg=24)
    box(-1.0, -Y - 4.9, 1.0, -Y - 3.6, Z - 14, Z - 8.4, dark, .3)
    # the lid, made of slats round a half circle, turns on its back edge
    P = []
    n = 10
    R = Y + .2
    for i in range(n):
        a0, a1 = math.pi * i / n, math.pi * (i + 1) / n
        a = (a0 + a1) / 2
        ln = 2 * R * math.sin((a1 - a0) / 2) - .35
        o = box(-X + .8, -1.6, X - .8, 1.6, -ln / 2, ln / 2, (w1, w2)[i % 2], .5)
        o.location = (0, -(R - .2) * math.cos(a), (R - .2) * math.sin(a) * .92)
        o.rotation_euler = (math.pi / 2 - a + math.pi / 2, 0, 0)
        o.rotation_euler = (-(a - math.pi / 2) + math.pi / 2, 0, 0)
        P.append(o)
    arc = [(0, -(R + .9) * math.cos(math.pi * i / 60), (R + .9) * math.sin(math.pi * i / 60) * .92) for i in range(61)]
    for x, half in ((-X, 3.8), (-19, 3.2), (19, 3.2), (X, 3.8)):
        v, f = [], []
        prof = [(-half, -1.6), (-half, 1.1), (-half + .9, 2.0), (half - .9, 2.0), (half, 1.1), (half, -1.6)]
        for _, y, z in arc:
            ln = math.hypot(y, z)
            for u, h in prof:
                v.append((x + u, y * (1 + h / ln), z * (1 + h / ln)))
        for i in range(60):
            for k in range(6):
                a, b = i * 6 + k, i * 6 + (k + 1) % 6
                f.append((a, b, b + 6, a + 6))
        P.append(tidy(mesh('strap', v, f, g, True)))
        for i in (10, 20, 30, 40, 50):
            _, y, z = arc[i]
            P.append(ball((x, y * 1.075, z * 1.075), 1.5, g, seg=20))
    for s in (-1, 1):                                       # its two ends
        v = [(s * (X - 1.2), 0, 0)] + [(s * (X - 1.2), y * .97, z * .97) for _, y, z in arc]
        P.append(mesh('end', v, [(0, i + 1, i + 2) for i in range(60)], w2))
        v = [(s * (X + .6), 0, 0)] + [(s * (X + .6), y * .97, z * .97) for _, y, z in arc]
        P.append(mesh('end', v, [(0, i + 1, i + 2) for i in range(60)], w1))
        P.append(box(-X - 2.6, s * (Y + .4) - 2.6, X + 2.6, s * (Y + .4) + 2.6, .6, 5, g, .9))
        P.append(box(s * (X + .4) - 2.6, -Y - 2, s * (X + .4) + 2.6, Y + 2, .6, 5, g, .9))
    lining = Mat('lining', '#7a0c1c', .8, 0., Sheen_Weight=.8).m
    v = [(x, y * .93, z * .93) for x in (-X + 1.6, X - 1.6) for _, y, z in arc]
    P.append(mesh('lining', v, [(i, i + 1, i + 62, i + 61) for i in range(60)], lining, True))
    P.append(box(-5.4, -Y - 4.4, 5.4, -Y - 2, -6, 7, g, 1.4, 5))
    P.append(ball((0, -Y - 4.8, -2), (2.6, 1.6, 2.6), g, seg=24))
    for o in P:
        o.location = o.location + mathutils.Vector((0, -Y, 0))
    group(P, at=(0, Y, Z + .4), turn=(math.radians(-lid), 0, 0))
    # the gold in it
    if lid > 3:
        me = one(8.2, g)
        for o in strew(me, dome(150, X - 6, Y - 5, 17, 5, .55)):
            o.location.z += Z - 9
        crown((-13, 3, Z + 5), .62, g)
        for kind, r, at, turn in (('ruby', 9.5, (13, -12, Z + 7.5), (.5, .3, .1)), ('diamond', 11.5, (17, 3, Z + 12), (.4, -.4, .4)), ('emerald', 8.5, (-25, -12, Z + 3), (.5, -.3, .8)), ('violet', 8, (29, -9, Z + 2), (.6, .2, .3))):
            brilliant(kind, r, at, turn, seed=int(r * 3))
        pm = Mat('pearl', '#fff4f0', .14, 0., Coat_Weight=1., Emission_Color='#ffe6ea', Emission_Strength=.25).m
        from scipy.interpolate import CubicSpline
        way = np.array([(-8, -4, Z + 9), (2, -14, Z + 7.5), (7, -Y - 3.4, Z + 3), (10, -Y - 6, Z - 7), (16, -Y - 6, Z - 13), (23, -Y - 6, Z - 7), (26, -Y - 3.6, Z + 3), (24, -14, Z + 6)], float)
        c = CubicSpline(np.r_[0, np.cumsum(np.linalg.norm(np.diff(way, axis=0), axis=1))], way)
        for q in np.arange(0, c.x[-1], 4.5):
            ball(tuple(c(q)), 2.35, pm, seg=20)
        l = bpy.data.lights.new('shine', 'POINT')
        l.energy, l.color, l.shadow_soft_size = 52000 * smooth(3, 60, lid), rgb('#ffcf6a'), 8
        o = link(bpy.data.objects.new('shine', l))
        o.location = (0, 4, Z + 26)


def small(name, make):
    def go():
        fresh()
        evening(.9, front=.8, fill=1.)
        make()
        snap(name, W, H, MID)
    return go


def chests():
    for i in [int(x) for x in os.environ.get('ONLY', '0,1,2,3,4,5,6,7').split(',')]:
        fresh()
        evening(.85, front=1.0, fill=1.)
        chest(LID[i])
        snap(f'chest{i}', CW, CH, CMID)


def spin():
    """A gold piece that turns round its upright axis, seen from the front."""
    for i in [int(x) for x in os.environ.get('ONLY', ','.join(map(str, range(12)))).split(',')]:
        fresh()
        world((('#3a1a06', 0.), ('#a8681c', .42), ('#ffe2a0', .6), ('#fffaf0', 1.)), .9)
        area((-60, 90, 120), 60, 90000, '#fff4dc')
        g = polish('gold', '#ffc93e', .2)
        o = link(bpy.data.objects.new('p', one(15, g)))
        o.matrix_world = mathutils.Matrix.Rotation(math.radians(12), 4, 'Z') @ mathutils.Matrix.Rotation(math.pi * i / 12, 4, 'Y')
        shot(f'spin{i}', 36, 36, SC, SM, view='Khronos PBR Neutral')


if __name__ == '__main__':
    run({**{k: small(k, f) for k, f in (('coins', coins), ('pearl', pearl), ('ruby', ruby), ('emerald', emerald), ('diamond', diamond), ('crown', crown))}, 'chests': chests, 'spin': spin})
