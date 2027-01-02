"""What the 3D pieces of Treasure Dig share: a beach seen from above at a slant, in the evening sun. One unit is one point of the 412-wide
screen. On the ground x goes right, y goes away from the player (up in the picture) and z goes up; the camera looks down at TILT degrees
from far away, so every piece looks the same wherever the app puts it (src/screens/treasuredig/art.ts)."""
import os
import sys
os.environ.setdefault('GG_TMP', '/tmp/treasuredig-b3d')
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', 'garuda', 'b3d'))
from lib3d import *  # noqa: E402,F403
from lib3d import Mat, THREADS, TMP, area, bpy, fresh, link, math, mathutils, mesh, np, rgb, text, world  # noqa: E402
from scipy.ndimage import gaussian_filter  # noqa: E402

SC, SM = float(os.environ.get('SCALE', 3)), int(os.environ.get('SAMPLES', 64))
FONT = os.path.join(HERE, 'fonts', 'Skranji-Bold.ttf')
SANS = os.path.join(HERE, '..', '..', '..', 'fonts', 'full', 'Montserrat_700Bold.ttf')    # has the rupee sign
TILT = 48.
SIN, COS = math.sin(math.radians(TILT)), math.cos(math.radians(TILT))


def seen(x, y, z=0.):
    """Where a place is seen in the picture (y up)."""
    return x, y * SIN + z * COS


def away(py, z=0.):
    """How far away the place lies that is seen at height py of the picture."""
    return (py - z * COS) / SIN


# ---- light ----
def evening(k=1., fill=1., front=.35, az=158., el=45., warm=True):
    """A low warm sun from the left and a little behind, blue sky light in the shadows. `front` adds a soft lamp from the player's side.
    With `warm` what shines mirrors a golden evening instead of the blue sky (gold would turn green)."""
    l = bpy.data.lights.new('sun', 'SUN')
    l.energy, l.angle, l.color = 4.5 * k, math.radians(2.4), rgb('#ffe2ba')
    o = link(bpy.data.objects.new('sun', l))
    a, e = math.radians(az), math.radians(el)
    d = mathutils.Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))      # towards the sun
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    w = bpy.data.worlds.new('w')
    bpy.context.scene.world = w
    w.use_nodes = True
    t = w.node_tree
    tc, sep = t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeSeparateXYZ')
    mp, r = t.nodes.new('ShaderNodeMapRange'), t.nodes.new('ShaderNodeValToRGB')
    mp.inputs['From Min'].default_value, mp.inputs['From Max'].default_value = -1, 1
    e = r.color_ramp.elements
    for i, (p, c) in enumerate(((0., '#6a4a2c'), (.49, '#b98a58'), (.53, '#ffd7a0'), (.66, '#b9d6ee'), (1., '#5c9fe0'))):
        if i >= 2:
            e.new(p)
        e[i].position, e[i].color = p, (*rgb(c), 1)
    t.links.new(tc.outputs['Generated'], sep.inputs[0])
    t.links.new(sep.outputs['Z'], mp.inputs[0])
    t.links.new(mp.outputs[0], r.inputs[0])
    out = r.outputs[0]
    if warm:
        g = t.nodes.new('ShaderNodeValToRGB')
        e = g.color_ramp.elements
        for i, (p, c) in enumerate(((0., '#3c1c08'), (.47, '#9a5a1e'), (.54, '#ffcf86'), (.70, '#fff3da'), (1., '#ffdf9e'))):
            if i >= 2:
                e.new(p)
            e[i].position, e[i].color = p, (*rgb(c), 1)
        t.links.new(mp.outputs[0], g.inputs[0])
        lp, mx = t.nodes.new('ShaderNodeLightPath'), t.nodes.new('ShaderNodeMix')
        mx.data_type = 'RGBA'
        t.links.new(lp.outputs['Is Glossy Ray'], mx.inputs[0])
        t.links.new(r.outputs[0], mx.inputs[6])
        t.links.new(g.outputs[0], mx.inputs[7])
        out = mx.outputs[2]
    t.links.new(out, t.nodes['Background'].inputs[0])
    t.nodes['Background'].inputs[1].default_value = .92 * fill
    if front:
        f = bpy.data.lights.new('front', 'SUN')
        f.energy, f.angle, f.color = 1.5 * front, math.radians(40), rgb('#fff1dc')
        q = link(bpy.data.objects.new('front', f))
        q.rotation_euler = mathutils.Vector((.25, -.75, .62)).to_track_quat('Z', 'Y').to_euler()
    return o


def snap(name, w, h, center=(0, 0), scale=None, samples=None, clear=True, view='Khronos PBR Neutral', exposure=0., bounces=6, denoise=True, border=None):
    """Renders the w x h units of the picture round `center` (picture coordinates, y up)."""
    s = bpy.context.scene
    scale, samples = scale or SC, samples or SM
    cam = s.camera or link(bpy.data.objects.new('cam', bpy.data.cameras.new('cam')))
    s.camera = cam
    cam.rotation_euler = (math.radians(90 - TILT), 0, 0)
    look = mathutils.Vector((center[0], center[1] * SIN, center[1] * COS))                          # the point of the picture's plane
    cam.location = look + mathutils.Vector((0, -COS, SIN)) * 900
    cam.data.type, cam.data.ortho_scale, cam.data.clip_end = 'ORTHO', max(w, h), 2600
    r, c = s.render, s.cycles
    r.engine = 'CYCLES'
    c.samples, c.use_denoising, c.max_bounces = samples, denoise, bounces
    c.transmission_bounces, c.glossy_bounces, c.diffuse_bounces, c.transparent_max_bounces = bounces, 4, 3, 12
    c.sample_clamp_indirect = 5
    c.caustics_reflective = c.caustics_refractive = False
    r.film_transparent = clear
    r.resolution_x, r.resolution_y, r.resolution_percentage = int(round(w * scale)), int(round(h * scale)), 100
    r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = 'PNG', 'RGBA', '8'
    s.view_settings.view_transform, s.view_settings.exposure = view, exposure
    r.threads_mode, r.threads = 'FIXED', THREADS
    r.filepath = os.path.join(TMP, f'{name}.png')
    bpy.ops.render.render(write_still=True)
    return r.filepath


# ---- shapes ----
def noise(shape, size, seed, octaves=3):
    """Smooth random hills about 0, `size` samples wide."""
    g = np.random.default_rng(seed)
    out = np.zeros(shape)
    for i in range(octaves):
        s = size / 2 ** i
        n = gaussian_filter(g.standard_normal(shape), s, mode='wrap' if i == 0 else 'nearest')
        out += n / (n.std() + 1e-9) * .5 ** i
    return out / out.std()


def relief(z, xs, ys, mat, name='relief', **attrs):
    """A height field over the ground: z[row, col] at (xs[col], ys[row]); further arrays become attributes of the same name."""
    rows, cols = z.shape
    X, Y = np.meshgrid(xs, ys)
    co = np.stack([X, Y, z], -1).reshape(-1, 3).astype(np.float32)
    i = np.arange((rows - 1) * (cols - 1))
    r, c = np.divmod(i, cols - 1)
    a = r * cols + c
    up = ys[1] > ys[0]
    f = (np.stack([a, a + 1, a + cols + 1, a + cols], -1) if up else np.stack([a + cols, a + cols + 1, a + 1, a], -1)).astype(np.int32)
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(co))
    me.vertices.foreach_set('co', co.ravel())
    me.loops.add(f.size)
    me.loops.foreach_set('vertex_index', f.ravel())
    me.polygons.add(len(f))
    me.polygons.foreach_set('loop_start', np.arange(0, f.size, 4, dtype=np.int32))
    me.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
    me.update(calc_edges=True)
    for k, v in attrs.items():
        me.attributes.new(k, 'FLOAT', 'POINT').data.foreach_set('value', np.asarray(v, np.float32).ravel())
    me.materials.append(mat)
    return link(bpy.data.objects.new(name, me))


def attribute(m, name):
    n = m.node('ShaderNodeAttribute')
    n.attribute_name = name
    return n.outputs['Fac']


def sand(name='sand', damp=False):
    """Golden beach sand. With `damp` the attribute of that name (0..1) makes it darker and wet."""
    m = Mat(name, '#e8bf80', .92, 0., Specular_IOR_Level=.25)
    geo = m.node('ShaderNodeNewGeometry')
    big = m.node('ShaderNodeTexNoise', Scale=.021, Detail=4., Roughness=.55)
    mid = m.node('ShaderNodeTexNoise', Scale=.16, Detail=5., Roughness=.62)
    fine = m.node('ShaderNodeTexNoise', Scale=1.05, Detail=3., Roughness=.75)
    for n in (big, mid, fine):
        m.link(geo.outputs['Position'], n.inputs['Vector'])
    c = m.ramp(big.outputs[0], [(.34, '#f0cf98'), (.66, '#fbe2b4')]).outputs[0]
    c = m.mul(c, m.ramp(mid.outputs[0], [(.30, '#e9e0d3'), (.68, '#ffffff')]).outputs[0])
    c = m.mul(c, m.ramp(fine.outputs[0], [(.28, '#bda07c'), (.44, '#f4ecdf'), (.70, '#ffffff'), (.80, '#fff8e8')]).outputs[0], fac=.75)
    if damp:
        d = attribute(m, 'damp')
        wet = m.mul(c, m.ramp(d, [(0., '#ffffff'), (1., '#9a7a58')]).outputs[0])
        c = wet
        rr = m.node('ShaderNodeMapRange', To_Min=.92, To_Max=.34)
        m.link(d, rr.inputs[0])
        m.link(rr.outputs[0], m.b.inputs['Roughness'])
    m.link(c, m.b.inputs['Base Color'])
    h = m.node('ShaderNodeMath', operation='MULTIPLY_ADD')
    m.link(mid.outputs[0], h.inputs[0])
    h.inputs[1].default_value = 1.4
    m.link(fine.outputs[0], h.inputs[2])
    bp = m.node('ShaderNodeBump', Strength=.62, Distance=.9)
    m.link(h.outputs[0], bp.inputs['Height'])
    m.link(bp.outputs[0], m.b.inputs['Normal'])
    return m.m


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def run(jobs):
    for n in sys.argv[1:] or list(jobs):
        jobs[n]()


# ---- bodies ----
def tube(points, radii, mat, n=22, name='tube', squash=(1., 1.), up=(0, 1, 0), caps=True, fine=8):
    """A round limb along a line of places, its thickness running from one radius to the next."""
    from scipy.interpolate import CubicSpline
    P, R = np.asarray(points, float), np.asarray(radii, float)
    t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    q = np.linspace(0, t[-1], fine * (len(P) - 1) + 1)
    c, r = (CubicSpline(t, P)(q) if len(P) > 2 else np.stack([np.interp(q, t, P[:, i]) for i in range(3)], 1)), np.interp(q, t, R)
    d = np.gradient(c, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    a = np.cross(d, np.asarray(up, float))
    a /= np.linalg.norm(a, axis=1, keepdims=True) + 1e-9
    b = np.cross(a, d)
    if caps:                                                # round ends
        e = np.array([.0, .5, .8, .95])
        c = np.r_[c[:1] - d[:1] * (r[0] * np.sqrt(1 - e ** 2))[:, None], c, (c[-1:] + d[-1:] * (r[-1] * np.sqrt(1 - e ** 2))[:, None])[::-1]]
        a, b = np.r_[np.repeat(a[:1], 4, 0), a, np.repeat(a[-1:], 4, 0)], np.r_[np.repeat(b[:1], 4, 0), b, np.repeat(b[-1:], 4, 0)]
        r = np.r_[r[0] * e + 1e-3, r, r[-1] * e[::-1] + 1e-3]
    w = 2 * np.pi * np.arange(n) / n
    v = (c[:, None] + a[:, None] * (r[:, None] * np.cos(w))[..., None] * squash[0] + b[:, None] * (r[:, None] * np.sin(w))[..., None] * squash[1]).reshape(-1, 3)
    k = len(c)
    f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(k - 1) for j in range(n)]
    f += [tuple(range(n))[::-1], tuple(range((k - 1) * n, k * n))]
    return tidy(mesh(name, v, f, mat, True))


def tidy(o):
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    return o


def ball(at, r, mat, name='ball', turn=(0, 0, 0), seg=48):
    import bmesh
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=1)
    bm.to_mesh(me)
    bm.free()
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.materials.append(mat)
    o = link(bpy.data.objects.new(name, me))
    o.location, o.scale, o.rotation_euler = at, (r, r, r) if np.isscalar(r) else r, turn
    return o


def group(parts, at=(0, 0, 0), turn=(0, 0, 0), scale=(1, 1, 1), name='group', pivot=None):
    """Holds parts together, so that they move as one."""
    e = link(bpy.data.objects.new(name, None))
    for o in parts:
        if o.parent is None:
            o.parent = e
    e.location, e.rotation_euler, e.scale = at, turn, scale
    return e


def polish(name='gold', light='#ffcf52', rough=.22, deep='#7a3c06', ao=2.4):
    m = Mat(name, light, rough, 1.)
    n = m.node('ShaderNodeAmbientOcclusion', samples=4, Distance=ao)
    m.link(m.ramp(n.outputs['AO'], [(.2, deep), (.72, light)]).outputs[0], m.b.inputs['Base Color'])
    return m.m


def wood(name='wood', light='#b8783c', dark='#5a2e12', scale=.05, along=0, rough=.6, seed=0., bump=.35):
    """Old planks: long dark streaks along the axis `along`."""
    m = Mat(name, light, rough)
    tc = m.node('ShaderNodeTexCoord')
    mp = m.node('ShaderNodeMapping')
    s = [scale * 9] * 3
    s[along] = scale * .7
    mp.inputs['Scale'].default_value, mp.inputs['Location'].default_value = s, (seed * 7.3, seed * 3.1, seed)
    m.link(tc.outputs['Object'], mp.inputs[0])
    a = m.node('ShaderNodeTexNoise', Scale=1., Detail=6., Roughness=.62, Distortion=1.1)
    b = m.node('ShaderNodeTexNoise', Scale=4.2, Detail=3., Roughness=.6)
    for n in (a, b):
        m.link(mp.outputs[0], n.inputs['Vector'])
    c = m.ramp(a.outputs[0], [(.28, dark), (.5, light), (.74, tuple(min(1, 1.3 * v) for v in rgb(light)))]).outputs[0]
    c = m.mul(c, m.ramp(b.outputs[0], [(.32, '#8a7466'), (.6, '#ffffff')]).outputs[0], fac=.7)
    oc = m.node('ShaderNodeAmbientOcclusion', samples=4, Distance=3.)
    c = m.mul(c, m.ramp(oc.outputs['AO'], [(.2, '#4a2c18'), (.8, '#ffffff')]).outputs[0])
    m.link(c, m.b.inputs['Base Color'])
    bp = m.node('ShaderNodeBump', Strength=bump, Distance=.8)
    m.link(a.outputs[0], bp.inputs['Height'])
    m.link(bp.outputs[0], m.b.inputs['Normal'])
    return m.m


# ---- flat pieces, seen from the front (x right, y up, z to the player) ----
def frontal(k=1.):
    """The evening sun on what hangs or stands before the player: from the upper left, warm."""
    world((('#2a1206', 0.), ('#8a5020', .40), ('#ffcf86', .56), ('#fff0d0', .74), ('#ffe6b8', 1.)), .62 * k)
    l = bpy.data.lights.new('sun', 'SUN')
    l.energy, l.angle, l.color = 3.1 * k, math.radians(5), rgb('#ffe2b8')
    o = link(bpy.data.objects.new('sun', l))
    o.rotation_euler = mathutils.Vector((-.52, .62, .78)).to_track_quat('Z', 'Y').to_euler()
    area((-120, 200, 240), 150, 260000 * k, '#fff0d6', size_y=60)


def slab(name, pts, z0, z1, mat, bevel=1.2, seg=4):
    """A flat outline raised to a slab with soft edges."""
    n = len(pts)
    v = [(x, y, z0) for x, y in pts] + [(x, y, z1) for x, y in pts]
    f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = tidy(mesh(name, v, f, mat))
    if bevel:
        b = o.modifiers.new('b', 'BEVEL')
        b.width, b.segments, b.limit_method, b.angle_limit = bevel, seg, 'ANGLE', math.radians(40)
        o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
        w = o.modifiers.new('n', 'WEIGHTED_NORMAL')
        w.keep_sharp = False
    return o


def rounded(x0, y0, x1, y1, r, n=14):
    out = []
    for cx, cy, a0 in ((x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180), (x1 - r, y0 + r, 270)):
        out += [(cx + r * math.cos(math.radians(a0 + 90 * i / n)), cy + r * math.sin(math.radians(a0 + 90 * i / n))) for i in range(n + 1)]
    return out


def torn(x0, y0, x1, y1, seed, chip=3.4, n=9):
    """The outline of an old plank: nearly straight along its length, broken at its ends."""
    g = np.random.default_rng(seed)
    top = [(x, y1 + g.normal(0, .35)) for x in np.linspace(x1 - 3, x0 + 3, 26)]
    bot = [(x, y0 + g.normal(0, .35)) for x in np.linspace(x0 + 3, x1 - 3, 26)]
    side = lambda x, a, b, s: [(x + s * (g.uniform(0, chip) + (1.4 if i % 2 else 0)), a + (b - a) * (i + .5 + g.uniform(-.25, .25)) / n) for i in range(n)]
    return top + side(x0, y1, y0, 1) + bot + side(x1, y0, y1, -1)


def shaded(name, stops, y0, y1, rough=.16, metal=.9, glow=.34):
    """Metal whose colour goes from the foot (y0) to the head (y1) of a letter."""
    m = Mat(name, '#ffffff', rough, metal)
    geo, sep = m.node('ShaderNodeNewGeometry'), m.node('ShaderNodeSeparateXYZ')
    m.link(geo.outputs['Position'], sep.inputs[0])
    mr = m.node('ShaderNodeMapRange', From_Min=y0, From_Max=y1)
    m.link(sep.outputs['Y'], mr.inputs[0])
    rp = m.ramp(mr.outputs[0], stops)
    m.link(rp.outputs[0], m.b.inputs['Base Color'])
    m.link(rp.outputs[0], m.b.inputs['Emission Color'])
    m.b.inputs['Emission Strength'].default_value = glow
    return m.m


GOLD_TEXT = [(.0, '#d87400'), (.34, '#ffae18'), (.60, '#ffd94e'), (1., '#fff7c4')]
RED_TEXT = [(.0, '#a80804'), (.40, '#f0301c'), (.68, '#ff7a3c'), (1., '#ffd9a0')]


def letters(s, size, at=(0, 0), z=0., stops=GOLD_TEXT, spacing=1.04, edge=1.5, sx=1., rim='#3a1804', font=None, turn=0.):
    """Raised letters with a dark edge round them."""
    x, y = at
    e = text(s, font or FONT, size, Mat('edge', rim, .45, 0., Coat_Weight=.4).m, (x, y, z), 1.2, .5, spacing=spacing, name='e', offset=edge)
    f = text(s, font or FONT, size, shaded('face', stops, y - size * .36, y + size * .36), (x, y, z + 2.4), 1.2, .95, spacing=spacing, name='f')
    for o in (e, f):
        o.scale, o.rotation_euler = (sx, 1, 1), (0, 0, turn)
    return f


def rope(path, r, name='rope', turns=.33, mat=None):
    """Three strands laid round each other along a line of places."""
    from scipy.interpolate import CubicSpline
    m = mat
    if m is None:
        q = Mat('jute', '#dcb272', .9)
        oc = q.node('ShaderNodeAmbientOcclusion', samples=4, Distance=r)
        q.link(q.ramp(oc.outputs['AO'], [(.15, '#6a4420'), (.75, '#e8c286')]).outputs[0], q.b.inputs['Base Color'])
        m = q.m
    P = np.asarray(path, float)
    t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    n = max(12, int(t[-1] / (r * .55)))
    c = CubicSpline(t, P)(np.linspace(0, t[-1], n))
    d = np.gradient(c, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    a = np.cross(d, [0, 0, 1.])
    a /= np.linalg.norm(a, axis=1, keepdims=True) + 1e-9
    b = np.cross(a, d)
    s = np.linspace(0, t[-1], n)
    for k in range(3):
        w = s / r * turns * 2 + 2 * math.pi * k / 3
        tube(c + (a * np.cos(w)[:, None] + b * np.sin(w)[:, None]) * r * .52, [r * .62] * n, m, n=9, name=name, fine=1, up=(0, 0, 1))
    return m


def nail(x, y, z, r, mat):
    return ball((x, y, z), (r, r, r * .6), mat, seg=24)
