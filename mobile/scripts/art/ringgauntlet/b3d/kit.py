"""What the 3D pieces of Ring Gauntlet share: the sizes of the board (380 x 380 units, centre 0,0, y up), its colours and its materials.
The app draws the numbers and lights the segments with the same sizes (src/screens/ring/board.ts)."""
import os
import sys
os.environ.setdefault('GG_TMP', '/tmp/ring-b3d')
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', 'garuda', 'b3d'))
from lib3d import *  # noqa: E402,F403
from lib3d import Mat, area, bpy, field, fresh, gold, lathe, link, math, mathutils, mesh, np, rgb, shot, text, world, TMP  # noqa: E402

SERIF = os.path.join(HERE, '..', '..', 'garuda', 'b3d', 'fonts', 'CinzelDecorative-Black.ttf')
SANS = os.path.join(HERE, '..', '..', '..', 'fonts', 'full', 'Montserrat_900Black.ttf')
# radius in / out and the number of segments; they fill clockwise from 12 o'clock
RINGS = {'s': (142, 177, 7), 't': (101, 135, 5), 'c': (62, 94, 3)}
GEM = {'s': ('#c04a00', '#ffa51a', '#ffe08a'), 't': ('#00702c', '#14e062', '#a8ffc8'), 'c': ('#0038b8', '#1e9bff', '#b4e6ff'), 'out': ('#90000f', '#ff1f3a', '#ffb0ba')}


def polar(r, deg):
    a = math.radians(deg)
    return r * math.sin(a), r * math.cos(a)


def solid(name, pts, z0, z1, mat, bevel=1.2, seg=4):
    """A flat outline raised to a slab with soft edges."""
    n = len(pts)
    v = [(x, y, z0) for x, y in pts] + [(x, y, z1) for x, y in pts]
    f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = mesh(name, v, f, mat)
    b = o.modifiers.new('b', 'BEVEL')
    b.width, b.segments, b.limit_method, b.angle_limit = bevel, seg, 'ANGLE', math.radians(40)
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    w = o.modifiers.new('n', 'WEIGHTED_NORMAL')
    w.keep_sharp = False
    return o


def sector(r0, r1, a0, a1, gap=0., step=1.2):
    """The outline of a piece of a ring; `gap` units are left free on each side."""
    g0, g1 = math.degrees(gap / r0), math.degrees(gap / r1)
    n = max(4, int((a1 - a0) / step))
    out = [polar(r1, a) for a in np.linspace(a0 + g1, a1 - g1, n)]
    return out + [polar(r0, a) for a in np.linspace(a1 - g0, a0 + g0, n)]


def jet(name='jet', color='#0b0b10', rough=.16):
    return Mat(name, color, rough, 0., Coat_Weight=1., Coat_Roughness=.05, Specular_IOR_Level=.7).m


def brushed(name='brushed', color='#15151b', rough=.42):
    """Dark metal turned on a lathe: fine rings round the centre."""
    m = Mat(name, color, rough, .9)
    geo = m.node('ShaderNodeNewGeometry')
    ln = m.node('ShaderNodeVectorMath', operation='LENGTH')
    m.link(geo.outputs['Position'], ln.inputs[0])
    nz = m.node('ShaderNodeTexNoise', noise_dimensions='1D', Scale=3.2, Detail=3.)
    m.link(ln.outputs['Value'], nz.inputs['W'])
    bp = m.node('ShaderNodeBump', Strength=.18, Distance=.3)
    m.link(nz.outputs[0], bp.inputs['Height'])
    m.link(bp.outputs[0], m.b.inputs['Normal'])
    return m.m


def yellow(name='yellow', rough=.2):
    """Polished gold that stays bright in the grooves."""
    m = Mat(name, '#ffcb5c', rough, 1.)
    n = m.node('ShaderNodeAmbientOcclusion', samples=4, Distance=1.2)
    r = m.ramp(n.outputs['AO'], [(.2, '#8a4a0a'), (.75, '#ffd064')])
    m.link(r.outputs[0], m.b.inputs['Base Color'])
    return m.m


def cut_gem(name, r0, r1, a0, a1, mat, z=1., gap=2.5, cols=None, seed=1):
    """A segment cut like a row of baguette stones: two slopes and a table, each in facets; `tone` gives every facet its own light."""
    w = r1 - r0
    rows = [(0., z), (.05, z + 5.6), (.24, z + 8.4), (.76, z + 8.4), (.95, z + 5.6), (1., z)]
    cols = cols or max(4, round((a1 - a0) / 360 * 2 * math.pi * (r0 + r1) / 2 / 13))
    rnd = np.random.RandomState(seed)
    v, f, tone = [], [], []
    def edge(r, k):
        g = math.degrees(gap / r)
        return a0 + g + (a1 - a0 - 2 * g) * k
    sub = 6
    for c in range(cols):
        for (t0, z0), (t1, z1) in zip(rows, rows[1:]):
            tilt = rnd.uniform(-.5, .5)
            shade = 1. + rnd.uniform(-.13, .13)
            b = len(v)
            for i in range(sub + 1):
                k = (c + i / sub) / cols
                # the facet leans a little to one side, so neighbours catch the light differently
                lean = tilt * (i / sub - .5) if 0 < t0 < .9 else 0
                for t, zz in ((t0, z0), (t1, z1)):
                    r = r0 + w * t
                    v.append((*polar(r, edge(r, k)), zz + lean))
            for i in range(sub):
                f.append((b + 2 * i, b + 2 * i + 1, b + 2 * i + 3, b + 2 * i + 2))
                tone.append(shade)
    # both ends
    for k in (0., 1.):
        b = len(v)
        for t, zz in rows:
            r = r0 + w * t
            v.append((*polar(r, edge(r, k)), zz))
        f.append(tuple(range(b, b + len(rows))))
        tone.append(.8)
    o = mesh(name, v, f, mat)
    bpy.context.view_layer.objects.active = o
    o.data.attributes.new('tone', 'FLOAT', 'FACE').data.foreach_set('value', np.array(tone, np.float32))
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    return o


def gem(key, k=1.0, mid=None, half=18., name=None):
    """Lit glass. With `mid` (a radius) it is brightest along the middle of a segment and deeper in colour towards its edges."""
    deep, main, pale = GEM[key]
    m = Mat(name or 'gem-' + key, main, .1, 0., Coat_Weight=1., Coat_Roughness=.03)
    if mid is None:
        m.b.inputs['Emission Color'].default_value = (*rgb(main), 1)
    else:
        geo = m.node('ShaderNodeNewGeometry')
        flat = m.node('ShaderNodeVectorMath', operation='MULTIPLY')
        flat.inputs[1].default_value = (1, 1, 0)
        m.link(geo.outputs['Position'], flat.inputs[0])
        ln = m.node('ShaderNodeVectorMath', operation='LENGTH')
        m.link(flat.outputs[0], ln.inputs[0])
        d = m.node('ShaderNodeMath', operation='SUBTRACT')
        m.link(ln.outputs['Value'], d.inputs[0])
        d.inputs[1].default_value = mid
        ab = m.node('ShaderNodeMath', operation='ABSOLUTE')
        m.link(d.outputs[0], ab.inputs[0])
        mr = m.node('ShaderNodeMapRange', From_Min=0., From_Max=half)
        m.link(ab.outputs[0], mr.inputs[0])
        rp = m.ramp(mr.outputs[0], [(0., pale), (.55, main), (.80, main), (1., deep)])
        at = m.t.nodes.new('ShaderNodeAttribute')
        at.attribute_name = 'tone'
        c = m.mul(rp.outputs[0], at.outputs['Fac'])
        m.link(c, m.b.inputs['Emission Color'])
        m.link(c, m.b.inputs['Base Color'])
    m.b.inputs['Emission Strength'].default_value = k
    return m.m


def jewel(key, k=.16, name=None):
    """A polished stone in its own colour: it glows a little, but the light and the shade on it show its shape."""
    deep, main, pale = GEM[key]
    m = Mat(name or 'jewel-' + key, main, .12, 0., Coat_Weight=1., Coat_Roughness=.02, Specular_IOR_Level=.8)
    lw = m.node('ShaderNodeLayerWeight', Blend=.42)
    rp = m.ramp(lw.outputs['Facing'], [(0., main), (.5, main), (1., deep)])
    m.link(rp.outputs[0], m.b.inputs['Base Color'])
    m.link(rp.outputs[0], m.b.inputs['Emission Color'])
    m.b.inputs['Emission Strength'].default_value = k
    return m.m


def stage(k=1.0, cool=1.0):
    """A dark room with long soft lights: what makes black lacquer and gold look expensive."""
    world((('#020203', 0.), ('#080706', .54), ('#6a5030', .70), ('#fff0d2', 1.)), .42 * k)
    area((-150, 210, 230), 150, 900000 * k, '#ffe6bd', size_y=60)
    area((210, 60, 200), 60, 380000 * k, '#ffd9a0', size_y=170)
    area((-40, -230, 190), 200, 190000 * k * cool, '#9db6ff', size_y=50)


def outline_of(kind, r, n=40):
    """The sign of a ring as a closed line: circle, triangle or square with rounded corners, r = how far it reaches."""
    if kind == 'c':
        return [polar(r, a) for a in np.linspace(0, 360, 96, endpoint=False)]
    if kind == 't':
        corners, rc = [polar(r * 1.12, a) for a in (0, 120, 240)], r * .17
        corners = [(x, y - r * .2) for x, y in corners]
    else:
        q = r * .88
        corners, rc = [(-q, q), (q, q), (q, -q), (-q, -q)], r * .2
    out, m = [], len(corners)
    for i, c in enumerate(corners):
        p, c, nx = (np.array(corners[(i + k) % m], float) for k in (-1, 0, 1))
        u, w = (p - c) / np.linalg.norm(p - c), (nx - c) / np.linalg.norm(nx - c)
        half = math.acos(np.clip(u @ w, -1, 1)) / 2
        d = rc / math.tan(half)
        a, b = c + u * d, c + w * d
        mid = c + (u + w) / np.linalg.norm(u + w) * (rc / math.sin(half))
        va, vb = a - mid, b - mid
        ang = math.acos(np.clip((va @ vb) / rc / rc, -1, 1))
        for t in np.linspace(0, 1, n // 3):
            out.append(tuple(mid + (va * math.sin((1 - t) * ang) + vb * math.sin(t * ang)) / math.sin(ang)))
    return out


def tube(name, pts, w, mat, z=0., flat=1.0, parent=None):
    """A closed line as a round bar of thickness 2 x w."""
    c = bpy.data.curves.new(name, 'CURVE')
    c.dimensions, c.bevel_depth, c.bevel_resolution = '3D', w, 8
    s = c.splines.new('POLY')
    s.points.add(len(pts) - 1)
    for p, (x, y) in zip(s.points, pts):
        p.co = (x, y, 0, 1)
    s.use_cyclic_u = True
    o = link(bpy.data.objects.new(name, c))
    c.materials.append(mat)
    o.location, o.scale = (0, 0, z), (1, 1, flat)
    if parent:
        o.parent = parent
    return o
