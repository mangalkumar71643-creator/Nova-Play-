"""The world behind the Garuda: a dusk sky, two temple towers, a stone balustrade, ruins with ivy at the sides and the branches that
hang in from the corners. The parts are rendered one by one (python3 scene.py temples wall ruins leaf); pack.py lays them together."""
import random
import sys
from lib3d import *

W, H = 412, 400            # the picture's bottom is the top of the name plate
Y0 = -H / 2                # its bottom line in world units


def empty(loc=(0, 0, 0), rot=(0, 0, 0)):
    e = link(bpy.data.objects.new('e', None))
    e.location, e.rotation_euler = loc, rot
    return e


class Group:
    """Pieces that turn together."""

    def __init__(self, loc, ry=0.):
        self.e = empty(loc, (0, ry, 0))

    def add(self, o):
        o.parent = self.e
        return o

    def box(self, *a, **k):
        return self.add(box(*a, **k))

    def dome(self, x, y, z, r, h, mat, n=24):
        prof = [(r * .78, 0), (r, h * .16), (r * 1.02, h * .34), (r * .86, h * .58), (r * .52, h * .78), (r * .22, h * .88), (r * .26, h * .93), (r * .10, h * 1.0), (0.001, h * 1.16)]
        return self.add(lathe(prof, mat, (x, y, z), n, 'Y'))


def tower(x, base, s, ry, mat, dark, tiers=8, w0=88.):
    """A stepped temple tower: storeys with pillars, a niche and a cornice, little shrines on every ledge, a crown with finials."""
    g = Group((x, Y0 + base, 0), ry)
    y, w, d = 0., w0 * s, 54. * s
    for t in range(tiers):
        h = (15.5 - t * .95) * s
        iw, idp = w * .86, d * .86
        g.box(-w / 2, y, w / 2, y + h * .16, -d / 2, d / 2, mat, bevel=.5 * s, seg=2)                       # the plinth
        g.box(-iw / 2, y + h * .16, iw / 2, y + h * .74, -idp / 2, idp / 2, mat, bevel=.3 * s, seg=1)        # the wall
        n = max(4, int(iw / (6.2 * s)))
        for i in range(n + 1):                                                                            # half pillars, front and side
            px = -iw / 2 + iw * i / n
            g.box(px - .75 * s, y + h * .16, px + .75 * s, y + h * .74, idp / 2, idp / 2 + 1.1 * s, mat, bevel=.2 * s, seg=1)
        for sx in (-1, 1):
            for i in range(4):
                pz = -idp / 2 + idp * (i + .5) / 4
                g.box(sx * iw / 2 - .8 * s, y + h * .16, sx * iw / 2 + .8 * s, y + h * .74, pz - .8 * s, pz + .8 * s, mat, bevel=.2 * s, seg=1)
        nw = iw * .24                                                                                     # the niche in the middle
        g.box(-nw / 2, y + h * .10, nw / 2, y + h * .86, idp / 2, idp / 2 + 2.6 * s, mat, bevel=.4 * s, seg=2)
        g.box(-nw * .27, y + h * .16, nw * .27, y + h * .64, idp / 2 + 2.0 * s, idp / 2 + 2.75 * s, dark, bevel=.25 * s, seg=2)
        g.dome(0, y + h * .80, idp / 2 + 1.0 * s, nw * .46, h * .48, mat, 16)
        g.box(-w / 2 - 1.2 * s, y + h * .74, w / 2 + 1.2 * s, y + h * .86, -d / 2 - 1.2 * s, d / 2 + 1.2 * s, mat, bevel=.55 * s, seg=3)   # the cornice
        g.box(-w / 2, y + h * .86, w / 2, y + h * .94, -d / 2, d / 2, mat, bevel=.3 * s, seg=2)
        nx = w * .885
        m = max(5, int(w / (8.6 * s))) | 1                                                                 # the shrines on the ledge
        for i in range(m):
            sxp = -w / 2 + w * (i + .5) / m
            if abs(sxp) < nw * .5:
                continue
            a = w / m * .34
            g.box(sxp - a, y + h * .92, sxp + a, y + h * 1.16, d / 2 - 2.6 * s, d / 2 - .2 * s, mat, bevel=.2 * s, seg=1)
            g.dome(sxp, y + h * 1.14, d / 2 - 1.4 * s, a * .92, h * .30, mat, 12)
        y += h * .94
        w, d = nx, d * .885
    g.box(-w * .40, y, w * .40, y + 5 * s, -d * .4, d * .4, mat, bevel=.5 * s)
    g.dome(0, y + 4.5 * s, 0, w * .44, 19 * s, mat, 48)
    for dx in (-1, 1):
        g.dome(dx * w * .40, y + 3 * s, d * .2, w * .12, 9 * s, mat, 16)
    return g


def sun(rot, power, color, soft=8.):
    l = bpy.data.lights.new('sun', 'SUN')
    l.energy, l.color, l.angle = power, rgb(color), math.radians(soft)
    o = link(bpy.data.objects.new('sun', l))
    o.rotation_euler = tuple(math.radians(v) for v in rot)


def dusk(strength=.6):
    world((('#ff8a3c', 0), ('#ff9a52', .40), ('#a04a78', .56), ('#3a3488', 1.)), strength)


def temples():
    fresh()
    m = stone('far', '#c47a5c', '#7a4038', .09, .35, ao=5.)
    dk = Mat('dark', '#2a1018', .9).m
    tower(-118, 46, 1.02, math.radians(20), m, dk, 9)
    tower(118, 46, 1.02, math.radians(-20), m, dk, 9)
    # low walls that tie them to the balustrade
    for sx in (-1, 1):
        box(sx * 150 - 70, Y0 + 30, sx * 150 + 70, Y0 + 52, -30, -20, m, bevel=1)
    sun((-62, 26, 0), 2.6, '#ffb070', 12)      # the low sun behind and between them
    sun((-20, -40, 0), .9, '#ff9a7a', 20)
    sun((70, 0, 0), .35, '#8a7ae0', 40)
    dusk(.75)
    shot('temples', W, H, SC, SM, view='Standard')


def baluster(x, y, s, mat, z=0.):
    prof = [(1.9, 0), (2.0, .9), (1.1, 1.5), (1.15, 2.2), (2.1, 4.2), (2.35, 6.4), (1.9, 9.0), (1.05, 12.6), (.95, 14.4), (1.55, 15.2), (1.0, 16.0), (1.0, 16.9), (1.9, 17.6), (1.9, 18.6)]
    return lathe([(r * s, h * s) for r, h in prof], mat, (x, y, z), 28, 'Y')


def wall():
    fresh()
    m = stone('wall', '#a8705a', '#5c3430', .07, .5, ao=6., moss='#4a5a2a')
    y = Y0 - 4
    box(-230, y, 230, y + 13, -6, 7, m, bevel=1.0)
    box(-230, y + 12.5, 230, y + 16, -5, 9, m, bevel=1.1)
    x = -206.
    i = 0
    while x < 210:
        if i % 9 == 0:
            box(x - 7, y + 10, x + 7, y + 43, -7, 10, m, bevel=1.1)
            box(x - 8.6, y + 41, x + 8.6, y + 45.5, -8, 12, m, bevel=1.2)
            box(x - 4.4, y + 17, x + 4.4, y + 37, 9, 11.2, m, bevel=.8)
            box(x - 7.6, y + 45, x + 7.6, y + 47.5, -7, 10.5, m, bevel=1.0)
        else:
            baluster(x, y + 15.8, 1.14, m, 1.5)
        x += 7.64
        i += 1
    box(-230, y + 36.6, 230, y + 41.5, -6, 9, m, bevel=1.3)
    sun((-50, 20, 0), 1.9, '#ffb878', 10)
    sun((36, -24, 0), .9, '#c8a8d8', 30)
    dusk(.55)
    shot('wall', W, H, SC, SM)


def leaf_mesh(kind, r):
    """A folded, curled leaf along +y from the origin, 1 unit long."""
    n = 7
    wid = {0: .30, 1: .42, 2: .36}[kind]
    v, f = [], []
    for i in range(n):
        t = i / (n - 1)
        w = wid * math.sin(math.pi * min(1, t * .93 + .05) ** (.62 if kind != 1 else .5)) * (1 if i < n - 1 else .02)
        z = -.18 * t * t + .06 * math.sin(t * 5 + r)
        v += [(-w, t, z + .10 * w * 3), (0, t, z), (w, t, z + .10 * w * 3)]
    for i in range(n - 1):
        a = i * 3
        f += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
    me = bpy.data.meshes.new('leaf')
    me.from_pydata(v, [], f)
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return me


def leaf_mat(cols):
    m = Mat('leaf', '#3a6a2a', .42, 0., Coat_Weight=.25, Coat_Roughness=.25)
    inf = m.node('ShaderNodeObjectInfo')
    r = m.ramp(inf.outputs['Random'], [(i / (len(cols) - 1), c) for i, c in enumerate(cols)])
    m.link(r.outputs[0], m.b.inputs['Base Color'])
    tr = m.node('ShaderNodeBsdfTranslucent')
    m.link(r.outputs[0], tr.inputs[0])
    mix = m.node('ShaderNodeMixShader')
    mix.inputs[0].default_value = .35
    m.link(m.b.outputs[0], mix.inputs[1])
    m.link(tr.outputs[0], mix.inputs[2])
    out = [n for n in m.t.nodes if n.type == 'OUTPUT_MATERIAL'][0]
    m.link(mix.outputs[0], out.inputs[0])
    return m.m


def put_leaf(meshes, at, ang, size, rng, tilt=.9):
    o = link(bpy.data.objects.new('leaf', rng.choice(meshes)))
    o.location = at
    o.scale = (size, size, size)
    o.rotation_euler = (rng.uniform(-tilt, tilt), rng.uniform(-tilt, tilt), ang)
    return o


def branch(meshes, pts, rng, size, twig, every=3.2, spread=.9, z=0.):
    """A hanging branch through the points with leaves to both sides."""
    from relief import curve
    p = curve(pts, 30)
    c = bpy.data.curves.new('twig', 'CURVE')
    c.dimensions, c.bevel_depth = '3D', .42
    sp = c.splines.new('POLY')
    sp.points.add(len(p) - 1)
    for i, (x, y) in enumerate(p):
        sp.points[i].co = (x, y, z + math.sin(i * .2) * 1.5, 1)
        sp.points[i].radius = 1.7 - 1.3 * i / len(p)
    o = link(bpy.data.objects.new('twig', c))
    c.materials.append(twig)
    acc, side = 0., 1
    for i in range(1, len(p)):
        dx, dy = p[i] - p[i - 1]
        acc += math.hypot(dx, dy)
        if acc >= every:
            acc = 0
            side = -side
            a = math.atan2(dy, dx) - math.pi / 2
            t = i / len(p)
            put_leaf(meshes, (p[i][0], p[i][1], z + rng.uniform(-2, 4)), a + side * spread * rng.uniform(.6, 1.25), size * rng.uniform(.75, 1.2) * (1.1 - .35 * t), rng)
    put_leaf(meshes, (p[-1][0], p[-1][1], z + 2), math.atan2(p[-1][1] - p[-4][1], p[-1][0] - p[-4][0]) - math.pi / 2, size, rng, .3)


def ruins():
    fresh()
    rng = random.Random(7)
    m = stone('ruin', '#9a6a58', '#4a2a2c', .08, .8, ao=6., moss='#56682c')
    for sx in (-1, 1):
        # a broken pillar of rough blocks that grows wider to the foot, and a fallen slab against it
        y = Y0 - 4
        for k, (wd, h) in enumerate([(44, 20), (37, 17), (40, 6), (31, 19), (29, 17), (33, 5), (26, 18), (23, 14), (27, 5), (20, 12)] if sx < 0 else [(40, 18), (36, 19), (41, 6), (30, 16), (30, 18), (34, 5), (24, 15), (22, 9)]):
            x1 = 206 - rng.uniform(0, 1.5)
            o = box(sx * x1 if sx < 0 else x1 - wd, y, -x1 + wd if sx < 0 else x1, y + h - .5, -9 + rng.uniform(-1, 1), 12 + rng.uniform(-1.5, 2.5), m, bevel=1.5, seg=4, rot=rng.uniform(-.018, .018))
            sub = o.modifiers.new('s', 'SUBSURF')
            sub.subdivision_type, sub.levels, sub.render_levels = 'SIMPLE', 4, 4
            tx = bpy.data.textures.new('t', 'CLOUDS')
            tx.noise_scale, tx.noise_depth = 5.5, 3
            dp = o.modifiers.new('d', 'DISPLACE')
            dp.texture, dp.strength, dp.mid_level, dp.texture_coords = tx, 2.4, .5, 'GLOBAL'
            y += h
        o = box(sx * 150 - 24, Y0 - 12, sx * 150 + 24, Y0 + 2, 8, 22, m, bevel=2, seg=4, rot=-sx * .5)
        o.location = (sx * 163, Y0 + 11, 0)
        sub = o.modifiers.new('s', 'SUBSURF'); sub.subdivision_type, sub.levels, sub.render_levels = 'SIMPLE', 4, 4
        dp = o.modifiers.new('d', 'DISPLACE'); dp.texture, dp.strength, dp.mid_level, dp.texture_coords = tx, 3., .5, 'GLOBAL'
    ms = [leaf_mesh(1, 0), leaf_mesh(1, 2), leaf_mesh(2, 1)]
    lm = leaf_mat(['#2c5a26', '#4a7a2c', '#2f6a3a', '#6a8a2e', '#8a8a30'])
    for q in ms:
        q.materials.append(lm)
    tw = Mat('twig', '#3a2416', .8).m
    for sx in (-1, 1):
        for k in range(9):
            x = sx * rng.uniform(172, 206)
            y = Y0 + rng.uniform(78, 128 if sx < 0 else 108)
            L = rng.uniform(26, 62)
            branch(ms, [(x, y), (x - sx * rng.uniform(2, 9), y - L * .3), (x - sx * rng.uniform(4, 15), y - L * .66), (x - sx * rng.uniform(0, 16), y - L)], rng, 5.6, tw, 2.5, 1.1, z=17)
        for k in range(46):
            put_leaf(ms, (sx * rng.uniform(176, 206), Y0 + rng.uniform(0, 130 if sx < 0 else 104), 16 + rng.uniform(-1, 3)), rng.uniform(0, 6.3), rng.uniform(4, 7), rng)
    sun((-46, 28, 0), 2.6, '#ffb070', 8)
    sun((-46, -28, 0), 2.6, '#ffb070', 8)
    sun((40, 0, 0), .8, '#a898e0', 30)
    dusk(.42)
    shot('ruins', W, H, SC, SM)


def leaf():
    """The branches in the upper corners: one picture for each side, 150 x 130 units, hung from its outer upper corner."""
    for side, seed in (('l', 4), ('r', 11)):
        fresh()
        rng = random.Random(seed)
        ms = [leaf_mesh(0, 0), leaf_mesh(1, 1), leaf_mesh(2, 2)]
        lm = leaf_mat(['#1c4a22', '#2c6a2a', '#1f5a34', '#4a7a2a', '#7a8a30'])
        for q in ms:
            q.materials.append(lm)
        tw = Mat('twig', '#2c1a10', .8).m
        ox, oy = -75, 65
        for k in range(15):
            a = math.radians(rng.uniform(-88, -4))
            L = rng.uniform(56, 128) * (.72 if a < -1.0 else 1.)
            x0, y0 = ox + rng.uniform(-8, 16), oy + rng.uniform(-10, 8)
            drop = rng.uniform(8, 26)
            pts = [(x0, y0), (x0 + math.cos(a) * L * .4, y0 + math.sin(a) * L * .4 + 3), (x0 + math.cos(a) * L * .75, y0 + math.sin(a) * L * .7 - drop * .3), (x0 + math.cos(a) * L, y0 + math.sin(a) * L * .9 - drop)]
            branch(ms, pts, rng, 11.5, tw, 3.4, 1.0, z=rng.uniform(-14, 14))
        sun((-50, 34, 0), 3.4, '#ffc080', 8)
        sun((30, -20, 0), 1.0, '#9a90e0', 30)
        dusk(.38)
        p = shot('leaf-' + side, 150, 130, SC, SM)


if __name__ == '__main__':
    SC, SM = float(os.environ.get('SCALE', 3)), int(os.environ.get('SAMPLES', 64))
    for n in sys.argv[1:] or ['temples', 'wall', 'ruins', 'leaf']:
        globals()[n]()
