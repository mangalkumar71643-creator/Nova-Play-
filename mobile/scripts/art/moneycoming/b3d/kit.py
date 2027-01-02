"""What the 3D pieces of Money Coming share: a gold slot machine with a great wheel on top. One unit is one point of the 412-wide machine;
in a picture x goes right, y goes up and z comes towards the player, who looks straight at it. The app puts the pictures together with the
same sizes (src/screens/moneycoming/art.ts)."""
import os
import sys
os.environ.setdefault('GG_TMP', '/tmp/moneycoming-b3d')
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', 'garuda', 'b3d'))
from lib3d import *  # noqa: E402,F403
from lib3d import Mat, TMP, area, box, bpy, field, fresh, gold, lathe, link, math, mathutils, mesh, np, rgb, shot, text, world  # noqa: E402
from relief import Paint, corner, curve  # noqa: E402,F401

SC, SM = float(os.environ.get('SCALE', 3)), int(os.environ.get('SAMPLES', 72))
LILITA = os.path.join(HERE, '..', '..', 'garuda', 'b3d', 'fonts', 'LilitaOne-Regular.ttf')
SLAB = os.path.join(HERE, 'fonts', 'AlfaSlabOne-Regular.ttf')
SANS = os.path.join(HERE, '..', '..', '..', 'fonts', 'full', 'Montserrat_700Bold.ttf')    # it has the rupee sign; in a heavier one its bars run together

WHEEL = [2, 5, 3, 2, 8, 3, 2, 5, 8, 3, 2, 5, 3, 20, 2, 5, 3, 2, 8, 8]                       # moneyComingService.ts, clockwise from the top
HOLE, RING = 120., 141.                                     # the wheel's ring: inside and outside
HUB = 31.


def polar(r, deg):
    """Clockwise from 12 o'clock."""
    a = math.radians(deg)
    return r * math.sin(a), r * math.cos(a)


def stage(k=1.0, warm=1.0):
    """Long soft lamps over a dark room: gold gets its bright edges and deep hollows from it."""
    world((('#150602', 0.), ('#5a2a0c', .40), ('#e8a850', .52), ('#ffe6b0', .66), ('#fffaf0', 1.)), .74 * k)
    area((-150, 230, 260), 170, 820000 * k, '#fff0d6', size_y=70)
    area((230, 60, 210), 70, 300000 * k * warm, '#ffcf90', size_y=190)
    area((0, -240, 170), 220, 130000 * k, '#ff9a50', size_y=50)


def even(k=1.0):
    """The same light from all round: for what turns on the screen, so that no highlight goes round with it."""
    world((('#ffffff', 0.), ('#ffffff', 1.)), 1.)
    w = bpy.context.scene.world.node_tree
    sep = next(n for n in w.nodes if n.type == 'SEPXYZ')
    mp = next(n for n in w.nodes if n.type == 'MAP_RANGE')
    w.links.new(sep.outputs['Z'], mp.inputs[0])             # light and dark by height over the picture, not by its up and down
    r = next(n for n in w.nodes if n.type == 'VALTORGB').color_ramp.elements
    for e, (p, c) in zip(r, ((0., '#2a1204'), (1., '#fff2d8'))):
        e.position, e.color = p, (*rgb(c), 1)
    for p, c in ((.55, '#b87828'), (.74, '#fff0cc'), (.90, '#d8a860')):
        n = r.new(p)
        n.color = (*rgb(c), 1)
    w.nodes['Background'].inputs[1].default_value = .95 * k
    for i in range(8):
        x, y = polar(210, i * 45 + 22.5)
        area((x, y, 190), 90, 120000 * k, '#fff2dc')


def bright(name='bright', light='#ffd468', rough=.2, ao=1.6, deep='#7a3c06'):
    """Polished gold that stays warm in its grooves."""
    m = Mat(name, light, rough, 1.)
    n = m.node('ShaderNodeAmbientOcclusion', samples=4, Distance=ao)
    r = m.ramp(n.outputs['AO'], [(.2, deep), (.72, light)])
    m.link(r.outputs[0], m.b.inputs['Base Color'])
    return m.m


def enamel(name, color, deep=None, r0=0., r1=100., rough=.14, glow=0.):
    """Glass baked on metal; with `deep` it is darker towards the middle of the wheel."""
    m = Mat(name, color, rough, 0., Coat_Weight=1., Coat_Roughness=.04, Specular_IOR_Level=.55)
    if deep:
        geo = m.node('ShaderNodeNewGeometry')
        flat = m.node('ShaderNodeVectorMath', operation='MULTIPLY')
        flat.inputs[1].default_value = (1, 1, 0)
        m.link(geo.outputs['Position'], flat.inputs[0])
        ln = m.node('ShaderNodeVectorMath', operation='LENGTH')
        m.link(flat.outputs[0], ln.inputs[0])
        mr = m.node('ShaderNodeMapRange', From_Min=r0, From_Max=r1)
        m.link(ln.outputs['Value'], mr.inputs[0])
        rp = m.ramp(mr.outputs[0], [(0., deep), (1., color)])
        m.link(rp.outputs[0], m.b.inputs['Base Color'])
        if glow:
            m.link(rp.outputs[0], m.b.inputs['Emission Color'])
    elif glow:
        m.b.inputs['Emission Color'].default_value = (*rgb(color), 1)
    m.b.inputs['Emission Strength'].default_value = glow
    return m.m


def shaded(name, stops, y0, y1, rough=.16, metal=.9, glow=.34):
    """Metal whose colour goes from the foot (y0) to the head (y1) of a letter."""
    m = Mat(name, '#ffffff', rough, metal)
    geo = m.node('ShaderNodeNewGeometry')
    sep = m.node('ShaderNodeSeparateXYZ')
    m.link(geo.outputs['Position'], sep.inputs[0])
    mr = m.node('ShaderNodeMapRange', From_Min=y0, From_Max=y1)
    m.link(sep.outputs['Y'], mr.inputs[0])
    rp = m.ramp(mr.outputs[0], stops)
    m.link(rp.outputs[0], m.b.inputs['Base Color'])
    m.link(rp.outputs[0], m.b.inputs['Emission Color'])
    m.b.inputs['Emission Strength'].default_value = glow
    return m.m


GOLD_TEXT = [(.0, '#d87400'), (.36, '#ffb01a'), (.60, '#ffdc54'), (1., '#fffad0')]


def sweep(name, path, prof, mat, z=0., closed=False):
    """A moulding: the profile (across, high) drawn along the path; + across is to the left of the way it runs."""
    p = np.asarray(path, float)
    if closed:
        t = np.roll(p, -1, 0) - np.roll(p, 1, 0)
    else:
        t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    nrm = np.stack([-t[:, 1], t[:, 0]], 1)
    n, m = len(p), len(prof)
    v = [(*(p[i] + nrm[i] * u), h + z) for i in range(n) for u, h in prof]
    f = []
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        for k in range(m - 1):
            f.append((i * m + k, j * m + k, j * m + k + 1, i * m + k + 1))
    o = mesh(name, v, f, mat, True)
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    return o


def offset(path, d):
    p = np.asarray(path, float)
    t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    return p + np.stack([-t[:, 1], t[:, 0]], 1) * d


def along(path, gap):
    """Places every `gap` units along a line."""
    p = np.asarray(path, float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    n = max(1, int(round(s[-1] / gap)))
    q = np.linspace(0, s[-1], n + 1)
    return np.stack([np.interp(q, s, p[:, 0]), np.interp(q, s, p[:, 1])], 1)


_ball = {}


def balls(places, r, z, mat, flat=1.0):
    """Many little spheres that share one shape."""
    me = bpy.data.meshes.new('ball')
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=r)
    bm.to_mesh(me)
    bm.free()
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.materials.append(mat)
    for x, y in places:
        o = link(bpy.data.objects.new('ball', me))
        o.location, o.scale = (x, y, z), (1, 1, flat)


def slab(name, pts, z0, z1, mat, bevel=1.2, seg=4):
    """A flat outline raised to a slab with soft edges."""
    n = len(pts)
    v = [(x, y, z0) for x, y in pts] + [(x, y, z1) for x, y in pts]
    f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = mesh(name, v, f, mat)
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    if bevel:
        b = o.modifiers.new('b', 'BEVEL')
        b.width, b.segments, b.limit_method, b.angle_limit = bevel, seg, 'ANGLE', math.radians(40)
        o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
        w = o.modifiers.new('n', 'WEIGHTED_NORMAL')
        w.keep_sharp = False
    return o


def oval(a, b, n=120):
    return [(a * math.cos(2 * math.pi * i / n), b * math.sin(2 * math.pi * i / n)) for i in range(n)]


def plaque(x0, y0, x1, y1, notch, n=8):
    """A rectangle whose corners are scooped out."""
    out = []
    for cx, cy, a0 in ((x1, y1, 180), (x0, y1, 270), (x0, y0, 0), (x1, y0, 90)):
        out += [(cx + notch * math.cos(math.radians(a0 + 90 - 90 * i / n)), cy + notch * math.sin(math.radians(a0 + 90 - 90 * i / n))) for i in range(n + 1)]
    return out


def main(jobs):
    for n in sys.argv[1:] or jobs:
        jobs[n]()
