"""What the 3D pieces of the premium games share. x goes right, y goes up, z comes out of the screen; a piece is seen by view() from the front,
turned by az (round y) and el (from above). Renders go to GG_TMP; pack.py writes the pictures of the app.
Environment: GG_TMP, SCALE (1 = as in the app), SAMPLES, THREADS, ONLY (names of the pictures to make, with commas)."""
import os
import sys
os.environ.setdefault('GG_TMP', '/tmp/premium-b3d')
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, '..', 'garuda', 'b3d')]
from lib3d import Mat, THREADS, TMP, area, bpy, fresh, lathe, link, math, mathutils, mesh, np, rgb, text, world  # noqa: E402,F401
from scipy.ndimage import gaussian_filter  # noqa: E402,F401

SC, SM = float(os.environ.get('SCALE', 1)), int(os.environ.get('SAMPLES', 64))
ONLY = [n for n in os.environ.get('ONLY', '').split(',') if n]
BOLD = os.path.join(HERE, '..', '..', 'fonts', 'full', 'Montserrat_900Black.ttf')
V = mathutils.Vector


def wanted(name):
    return not ONLY or any(name == n or (n.endswith('*') and name.startswith(n[:-1])) for n in ONLY)


def run(jobs):
    for n in sys.argv[1:] or list(jobs):
        jobs[n]()


# ---- light and camera ----
def sky(stops, k=.5, axis='Y'):
    """What everything mirrors, from below to above: [(place 0..1, colour)]."""
    w = bpy.data.worlds.new('w')
    bpy.context.scene.world = w
    w.use_nodes = True
    t = w.node_tree
    tc, sep, mp, r = (t.nodes.new(n) for n in ('ShaderNodeTexCoord', 'ShaderNodeSeparateXYZ', 'ShaderNodeMapRange', 'ShaderNodeValToRGB'))
    mp.inputs['From Min'].default_value, mp.inputs['From Max'].default_value = -1, 1
    e = r.color_ramp.elements
    for i, (p, c) in enumerate(stops):
        if i >= 2:
            e.new(p)
        e[i].position, e[i].color = p, (*rgb(c), 1)
    t.links.new(tc.outputs['Generated'], sep.inputs[0])
    t.links.new(sep.outputs[axis], mp.inputs[0])
    t.links.new(mp.outputs[0], r.inputs[0])
    t.links.new(r.outputs[0], t.nodes['Background'].inputs[0])
    t.nodes['Background'].inputs[1].default_value = k


NIGHT = [(0., '#05060f'), (.45, '#0d1430'), (.66, '#33508c'), (1., '#a9c0f0')]
WARM = [(0., '#1c0f08'), (.44, '#7a4a22'), (.60, '#ffd29a'), (1., '#fff4de')]
STUDIO = [(0., '#16181f'), (.42, '#4a5060'), (.60, '#c8d0e0'), (1., '#ffffff')]


def sun(d, k, color='#ffffff', soft=3.):
    l = bpy.data.lights.new('sun', 'SUN')
    l.energy, l.angle, l.color = k, math.radians(soft), rgb(color)
    o = link(bpy.data.objects.new('sun', l))
    o.rotation_euler = V(d).to_track_quat('Z', 'Y').to_euler()
    return o


def studio(R, at=(0, 0, 0), key='#fff2dc', rim='#6aa6ff', rim2='#b07cff', fill='#a8c0ff', k=1., kf=1., kr=1.):
    """A key lamp from the upper left, two coloured ones from behind, a weak one from the front. R = half the size of the thing."""
    c = V(at)
    f = lambda d: c + V(d) * R
    area(f((-2.2, 2.5, 2.6)), 1.3 * R, 190 * R * R * k, key, to=c)
    area(f((2.4, 1.7, -2.0)), 1.6 * R, 210 * R * R * kr, rim, to=c)
    area(f((-2.5, .6, -1.9)), 1.4 * R, 110 * R * R * kr, rim2, to=c)
    area(f((1.6, .2, 3.4)), 2.4 * R, 36 * R * R * kf, fill, to=c, glossy=False)


def view(name, box, px, az=0., el=0., far=0., at=(0, 0, 0), samples=None, clear=True, tone='Khronos PBR Neutral', exposure=0., bounces=6, denoise=True, look=None, roll=0.):
    """Renders the window box = (left, bottom, right, top), in units of the plane through `at` that faces the camera, at px pixels a unit
    (times SCALE). far = how far away the camera stands; 0: everything is seen straight on, without perspective."""
    if not wanted(name):
        return None
    s = bpy.context.scene
    cam = s.camera or link(bpy.data.objects.new('cam', bpy.data.cameras.new('cam')))
    s.camera = cam
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    R = mathutils.Matrix.Rotation(math.radians(az), 4, 'Y') @ mathutils.Matrix.Rotation(-math.radians(el), 4, 'X') @ mathutils.Matrix.Rotation(math.radians(roll), 4, 'Z')
    d, c = far or 60 * max(w, h), cam.data
    cam.matrix_world = mathutils.Matrix.Translation(V(at)) @ R @ mathutils.Matrix.Translation((0, 0, d))
    c.clip_start, c.clip_end, c.sensor_fit, c.sensor_width = d / 400, d * 40, 'HORIZONTAL', 36.
    if far:
        c.type, c.lens = 'PERSP', 36. * d / w
    else:
        c.type, c.ortho_scale = 'ORTHO', w
    c.shift_x, c.shift_y = (x0 + x1) / 2 / w, (y0 + y1) / 2 / w
    r, k = s.render, s.cycles
    r.engine = 'CYCLES'
    k.samples, k.use_denoising, k.max_bounces = samples or SM, denoise, bounces
    k.transmission_bounces, k.glossy_bounces, k.diffuse_bounces, k.transparent_max_bounces = bounces, 4, 3, 12
    k.sample_clamp_indirect, k.caustics_reflective, k.caustics_refractive = 5, False, False
    r.film_transparent = clear
    r.resolution_x, r.resolution_y, r.resolution_percentage = max(4, int(round(w * px * SC))), max(4, int(round(h * px * SC))), 100
    r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = 'PNG', 'RGBA', '8'
    s.view_settings.view_transform, s.view_settings.exposure = tone, exposure
    if look:
        s.view_settings.look = look
    r.threads_mode, r.threads = 'FIXED', THREADS
    r.filepath = os.path.join(TMP, f'{name}.png')
    bpy.ops.render.render(write_still=True)
    return r.filepath


# ---- stuff ----
def paint(color, rough=.28, coat=1., deep=None, ao=0., metal=0., name='paint', glow=0., spec=.5):
    """Lacquer. With `deep` the hollows take that colour (ao = how wide a hollow is)."""
    m = Mat(name, color, rough, metal, Coat_Weight=coat, Coat_Roughness=.05, Specular_IOR_Level=spec)
    if deep:
        n = m.node('ShaderNodeAmbientOcclusion', samples=4, Distance=ao or 1.)
        m.link(m.ramp(n.outputs['AO'], [(.2, deep), (.78, color)]).outputs[0], m.b.inputs['Base Color'])
    if glow:
        m.b.inputs['Emission Color'].default_value, m.b.inputs['Emission Strength'].default_value = (*(rgb(color) if isinstance(color, str) else color), 1), glow
    return m.m


def metal(color='#9aa3b4', rough=.28, deep=None, ao=1., name='metal', bump=0., scale=3., glow=0.):
    m = Mat(name, color, rough, 1.)
    if deep:
        n = m.node('ShaderNodeAmbientOcclusion', samples=4, Distance=ao)
        m.link(m.ramp(n.outputs['AO'], [(.2, deep), (.74, color)]).outputs[0], m.b.inputs['Base Color'])
    if bump:
        nz = m.node('ShaderNodeTexNoise', Scale=scale, Detail=6.)
        tc = m.node('ShaderNodeTexCoord')
        m.link(tc.outputs['Object'], nz.inputs['Vector'])
        bp = m.node('ShaderNodeBump', Strength=bump, Distance=.1)
        m.link(nz.outputs[0], bp.inputs['Height'])
        m.link(bp.outputs[0], m.b.inputs['Normal'])
    if glow:
        m.b.inputs['Emission Color'].default_value, m.b.inputs['Emission Strength'].default_value = (*rgb(color), 1), glow
    return m.m


def golden(rough=.2, ao=1., light='#ffcf52', deep='#7a3c06', glow=.14, name='gold'):
    """Gold that keeps its warm colour where it mirrors a dark room."""
    m = Mat(name, light, rough, 1.)
    n = m.node('ShaderNodeAmbientOcclusion', samples=4, Distance=ao)
    m.link(m.ramp(n.outputs['AO'], [(.2, deep), (.72, light)]).outputs[0], m.b.inputs['Base Color'])
    m.b.inputs['Emission Color'].default_value, m.b.inputs['Emission Strength'].default_value = (*rgb('#c87a12'), 1), glow
    return m.m


def light(color, k=4., name='light'):
    m = Mat(name, color, .5)
    m.b.inputs['Emission Color'].default_value, m.b.inputs['Emission Strength'].default_value = (*(rgb(color) if isinstance(color, str) else color), 1), k
    return m.m


def rough(color, r=.8, grain=.3, scale=8., deep=None, ao=1., name='rough', light_=None):
    """Cloth, rubber, skin, leaves: no shine, a little grain."""
    m = Mat(name, color, r, 0., Specular_IOR_Level=.25)
    c = None
    tc, nz = m.node('ShaderNodeTexCoord'), m.node('ShaderNodeTexNoise', Scale=scale, Detail=5., Roughness=.65)
    m.link(tc.outputs['Object'], nz.inputs['Vector'])
    k = rgb(color) if isinstance(color, str) else color
    c = m.ramp(nz.outputs[0], [(.3, tuple(v * .72 for v in k)), (.7, light_ or tuple(min(1, v * 1.18) for v in k))]).outputs[0]
    if deep:
        n = m.node('ShaderNodeAmbientOcclusion', samples=4, Distance=ao)
        c = m.mul(c, m.ramp(n.outputs['AO'], [(.2, deep), (.8, '#ffffff')]).outputs[0])
    m.link(c, m.b.inputs['Base Color'])
    if grain:
        bp = m.node('ShaderNodeBump', Strength=grain, Distance=.4 / scale)
        m.link(nz.outputs[0], bp.inputs['Height'])
        m.link(bp.outputs[0], m.b.inputs['Normal'])
    return m.m


def striped(stops, lo, hi, axis='Y', rough_=.28, metal_=0., coat=1., name='striped', smooth_=False, glow=0.):
    """Paint in bands along an axis of the piece's own space: stops = [(place, colour)] in its units; each colour runs up to the next place."""
    m = Mat(name, '#ffffff', rough_, metal_, Coat_Weight=coat, Coat_Roughness=.05)
    tc, sep, mr = m.node('ShaderNodeTexCoord'), m.node('ShaderNodeSeparateXYZ'), m.node('ShaderNodeMapRange', From_Min=lo, From_Max=hi)
    m.link(tc.outputs['Object'], sep.inputs[0])
    m.link(sep.outputs[axis], mr.inputs[0])
    rp = m.ramp(mr.outputs[0], [((p - lo) / (hi - lo), c) for p, c in stops])
    if not smooth_:
        rp.color_ramp.interpolation = 'CONSTANT'
    m.link(rp.outputs[0], m.b.inputs['Base Color'])
    if glow:
        m.link(rp.outputs[0], m.b.inputs['Emission Color'])
        m.b.inputs['Emission Strength'].default_value = glow
    return m.m


def glass(color='#0a2a4a', rough_=.04, name='glass', glow=None, k=.5):
    m = Mat(name, color, rough_, 0., Coat_Weight=1., Coat_Roughness=.02, Specular_IOR_Level=.9)
    if glow:
        m.b.inputs['Emission Color'].default_value, m.b.inputs['Emission Strength'].default_value = (*rgb(glow), 1), k
    return m.m


# ---- shapes ----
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


def tube(points, radii, mat, n=22, name='tube', squash=(1., 1.), up=(0, 0, 1), caps=True, fine=8):
    """A round limb along a line of places, its thickness running from one radius to the next."""
    from scipy.interpolate import CubicSpline
    P = np.asarray(points, float)
    R = np.asarray([radii] * len(P) if np.isscalar(radii) else radii, float)
    t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    q = np.linspace(0, t[-1], fine * (len(P) - 1) + 1)
    c = CubicSpline(t, P)(q) if len(P) > 2 else np.stack([np.interp(q, t, P[:, i]) for i in range(3)], 1)
    r = np.interp(q, t, R)
    d = np.gradient(c, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    u = np.asarray(up, float)
    if abs(d @ u).max() > .97:
        u = np.array([.31, .17, .93]) if abs(u[2]) < .5 else np.array([.13, .95, .28])
    a = np.cross(d, u)
    a /= np.linalg.norm(a, axis=1, keepdims=True) + 1e-9
    b = np.cross(a, d)
    if caps:
        e = np.array([.0, .5, .8, .95])
        c = np.r_[c[:1] - d[:1] * (r[0] * np.sqrt(1 - e ** 2))[:, None], c, (c[-1:] + d[-1:] * (r[-1] * np.sqrt(1 - e ** 2))[:, None])[::-1]]
        a, b = np.r_[np.repeat(a[:1], 4, 0), a, np.repeat(a[-1:], 4, 0)], np.r_[np.repeat(b[:1], 4, 0), b, np.repeat(b[-1:], 4, 0)]
        r = np.r_[r[0] * e + 1e-4, r, r[-1] * e[::-1] + 1e-4]
    w = 2 * np.pi * np.arange(n) / n
    v = (c[:, None] + a[:, None] * (r[:, None] * np.cos(w))[..., None] * squash[0] + b[:, None] * (r[:, None] * np.sin(w))[..., None] * squash[1]).reshape(-1, 3)
    k = len(c)
    f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(k - 1) for j in range(n)]
    f += [tuple(range(n))[::-1], tuple(range((k - 1) * n, k * n))]
    return tidy(mesh(name, v, f, mat, True))


def grid(P, mat, closed=(False, False), caps=False, name='grid', smooth=True):
    """A skin over rows of points P[row, column, 3]; closed = whether it joins up (down the rows, along the columns)."""
    P = np.asarray(P, float)
    a, b = P.shape[:2]
    f = []
    for i in range(a if closed[0] else a - 1):
        for j in range(b if closed[1] else b - 1):
            f.append((i * b + j, i * b + (j + 1) % b, ((i + 1) % a) * b + (j + 1) % b, ((i + 1) % a) * b + j))
    if caps:
        f += [tuple(range(b))[::-1], tuple((a - 1) * b + j for j in range(b))]
    return tidy(mesh(name, P.reshape(-1, 3), f, mat, smooth))


def loft(stations, mat, n=56, axis='X', caps=True, name='loft', fine=6, smooth=True, out=0.):
    """A body along an axis. Station: (place, middle height, half width, up, down, squareness 2..6)."""
    from scipy.interpolate import PchipInterpolator
    S = np.array(stations, float)
    S = S[np.argsort(S[:, 0])]
    q = np.unique(np.concatenate([np.linspace(a, b, fine + 1) for a, b in zip(S[:-1, 0], S[1:, 0])]))
    F = [PchipInterpolator(S[:, 0], S[:, k])(q) for k in range(1, 6)]
    w = 2 * np.pi * np.arange(n) / n
    c, s = np.cos(w), np.sin(w)
    rows = []
    for x, m, hw, u, d, e in zip(q, *F):
        p = 2. / e
        y = np.sign(c) * abs(c) ** p * (hw + out)
        z = np.sign(s) * abs(s) ** p * np.where(s > 0, u + out, d + out) + m
        o = np.full(n, x)
        rows.append({'X': np.stack([o, z, y], 1), 'Y': np.stack([y, o, z], 1), 'Z': np.stack([y, z, o], 1)}[axis])
    return grid(np.array(rows), mat, (False, True), caps, name, smooth)


def group(parts, at=(0, 0, 0), turn=(0, 0, 0), scale=(1, 1, 1), name='group'):
    """Holds parts together, so that they move as one. turn in degrees."""
    e = link(bpy.data.objects.new(name, None))
    for o in parts:
        if o is not None and o.parent is None:
            o.parent = e
    e.location, e.rotation_euler = at, tuple(math.radians(a) for a in turn)
    e.scale = (scale,) * 3 if np.isscalar(scale) else scale
    return e


def slab(pts, z0, z1, mat, bevel=1.2, seg=4, name='slab'):
    """A flat outline (x, y) raised to a slab with soft edges."""
    n = len(pts)
    v = [(x, y, z0) for x, y in pts] + [(x, y, z1) for x, y in pts]
    f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return soft(tidy(mesh(name, v, f, mat)), bevel, seg)


def soft(o, bevel, seg=4, angle=40):
    """Rounds the edges of a piece."""
    if bevel:
        b = o.modifiers.new('b', 'BEVEL')
        b.width, b.segments, b.limit_method, b.angle_limit = bevel, seg, 'ANGLE', math.radians(angle)
        o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
        o.modifiers.new('n', 'WEIGHTED_NORMAL').keep_sharp = False
    return o


def block(x0, y0, z0, x1, y1, z1, mat, bevel=.0, seg=3, name='block'):
    v = [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
    return soft(tidy(mesh(name, v, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mat)), bevel, seg)


def turned(profile, mat, at=(0, 0, 0), axis='Y', n=96, name='turned'):
    """A turned piece: [(radius, height)] along the axis."""
    o = tidy(lathe(profile, mat, n=n, axis='Y', name=name))
    o.location = at
    o.rotation_euler = {'Y': (0, 0, 0), 'X': (0, 0, -math.pi / 2), 'Z': (math.pi / 2, 0, 0)}[axis]
    return o


def ring(r, t, mat, at=(0, 0, 0), axis='Y', n=96, squash=1.):
    return turned([(r + t * math.cos(a), t * squash * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 17)], mat, at, axis, n, 'ring')


def rounded(x0, y0, x1, y1, r, n=14):
    out = []
    for cx, cy, a0 in ((x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180), (x1 - r, y0 + r, 270)):
        out += [(cx + r * math.cos(math.radians(a0 + 90 * i / n)), cy + r * math.sin(math.radians(a0 + 90 * i / n))) for i in range(n + 1)]
    return out


def copies(make, places):
    """One piece many times: make() builds it, places = [(at, turn in degrees, scale)]."""
    first = make()
    kids = [first] + [c for c in first.children_recursive]
    out = []
    for i, (at, turn, sc) in enumerate(places):
        if i == 0:
            o = first
        else:
            new = {}
            for k in kids:
                c = k.copy()
                link(c)
                new[k] = c
            for k in kids[1:]:
                new[k].parent = new[k.parent]
            o = new[first]
        o.location, o.rotation_euler = at, tuple(math.radians(a) for a in turn)
        o.scale = (sc,) * 3 if np.isscalar(sc) else sc
        out.append(o)
    return out


# ---- words ----
GOLD = [(.0, '#c86400'), (.30, '#ffab16'), (.58, '#ffd94e'), (1., '#fff8cc')]
SILVER = [(.0, '#6f7c9c'), (.34, '#b8c6e4'), (.62, '#eef4ff'), (1., '#ffffff')]
FIRE = [(.0, '#a80804'), (.36, '#f4401c'), (.66, '#ff9a2c'), (1., '#ffe9a0')]
ICE = [(.0, '#0a5cc0'), (.36, '#2aa8ff'), (.66, '#8ee4ff'), (1., '#f4feff')]
PINK = [(.0, '#a0087c'), (.36, '#ff2fa8'), (.66, '#ff86d0'), (1., '#ffe6f6')]
GREEN = [(.0, '#0a7a2c'), (.36, '#22c84e'), (.66, '#8cf08c'), (1., '#f0ffe6')]
VIOLET = [(.0, '#5414b8'), (.36, '#9a4cff'), (.66, '#caa0ff'), (1., '#f6eeff')]


def shaded(stops, y0, y1, rough_=.16, metal_=.9, glow=.34, name='shaded'):
    """Metal whose colour goes from the foot (y0) to the head (y1) of a letter."""
    m = Mat(name, '#ffffff', rough_, metal_)
    geo, sep = m.node('ShaderNodeNewGeometry'), m.node('ShaderNodeSeparateXYZ')
    m.link(geo.outputs['Position'], sep.inputs[0])
    mr = m.node('ShaderNodeMapRange', From_Min=y0, From_Max=y1)
    m.link(sep.outputs['Y'], mr.inputs[0])
    rp = m.ramp(mr.outputs[0], stops)
    m.link(rp.outputs[0], m.b.inputs['Base Color'])
    m.link(rp.outputs[0], m.b.inputs['Emission Color'])
    m.b.inputs['Emission Strength'].default_value = glow
    return m.m


def width_of(o):
    bpy.context.view_layer.update()
    return o.dimensions.x


def letters(s, size, at=(0, 0), z=0., stops=GOLD, spacing=1.04, edge=.05, rim='#2a1004', rim2=None, font=None, turn=0., wide=None, shear=0., depth=.05, bevel=.035):
    """Raised letters with a dark edge round them (and a bright one round that, rim2). Sizes as parts of `size`. wide = the width they must have."""
    x, y = at
    font = font or BOLD
    parts = []
    if rim2:
        parts.append(text(s, font, size, golden(.2, .1 * size) if rim2 == 'gold' else paint(rim2, .3), (x, y, z - .05 * size), depth * size, .012 * size, spacing=spacing, name='g', offset=(edge + .035) * size))
    parts.append(text(s, font, size, paint(rim, .35, .5), (x, y, z), depth * size, .012 * size, spacing=spacing, name='e', offset=edge * size))
    parts.append(text(s, font, size, shaded(stops, y - size * .36, y + size * .36), (x, y, z + .07 * size), depth * size, bevel * size, spacing=spacing, name='f'))
    k = wide / width_of(parts[-1]) if wide else 1.
    for o in parts:
        o.data.shear = shear
        o.scale, o.rotation_euler = (k, 1, 1), (0, 0, turn)
    return parts


def face(s, size, stops=GOLD, at=(0, 0), z=0., spacing=1.04, font=None, turn=0., wide=None, shear=0., depth=.06, bevel=.045, line=.9):
    """The raised letters alone; pack.py lays the dark and the golden edge round them (rimmed). More than one line: split by |."""
    out, rows = [], s.split('|')
    for i, r in enumerate(rows):
        y = at[1] + (len(rows) - 1 - 2 * i) * size * line / 2
        o = text(r, font or BOLD, size, shaded(stops, y - size * .36, y + size * .36), (at[0], y, z), depth * size, bevel * size, spacing=spacing, name='f')
        o.data.shear = shear
        if wide:
            o.scale = (wide / width_of(o), 1, 1)
        o.rotation_euler = (0, 0, turn)
        out.append(o)
    return out
