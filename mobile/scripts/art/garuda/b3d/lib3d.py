"""Blender scene helpers for the Garuda Gold art. One Blender unit is one unit of the 412-wide machine: x goes right, y goes up, z comes
out of the screen; the camera looks straight at it, so a piece lands on exactly the pixels the game's layout gives it."""
import math
import os
import bpy
import mathutils
import numpy as np

TMP = os.environ.get('GG_TMP', '/tmp/garuda-b3d')
os.makedirs(TMP, exist_ok=True)
THREADS = int(os.environ.get('THREADS', 4))


def rgb(hexa, k=1.0):
    """#rrggbb as linear light."""
    h = hexa.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((v / 12.92) if v <= .04045 else ((v + .055) / 1.055) ** 2.4) * k for v in c)


def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene


def link(o):
    bpy.context.scene.collection.objects.link(o)
    return o


class Mat:
    """A Principled material with handy sockets."""

    def __init__(self, name, color=None, rough=.4, metal=0., **kw):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.t = self.m.node_tree
        self.b = self.t.nodes['Principled BSDF']
        if color is not None:
            self.b.inputs['Base Color'].default_value = (*(rgb(color) if isinstance(color, str) else color), 1)
        self.b.inputs['Roughness'].default_value = rough
        self.b.inputs['Metallic'].default_value = metal
        for k, v in kw.items():
            self.b.inputs[k.replace('_', ' ')].default_value = (*rgb(v), 1) if isinstance(v, str) else v

    def node(self, kind, **kw):
        n = self.t.nodes.new(kind)
        for k, v in kw.items():
            if hasattr(n, k):
                setattr(n, k, v)
            else:
                n.inputs[k.replace('_', ' ')].default_value = v
        return n

    def link(self, a, b):
        self.t.links.new(a, b)

    def ramp(self, src, stops):
        r = self.t.nodes.new('ShaderNodeValToRGB')
        e = r.color_ramp.elements
        while len(e) > 2:
            e.remove(e[-1])
        for i, (p, c) in enumerate(stops):
            if i >= 2:
                e.new(p)
            e[i].position = p
            e[i].color = (*(rgb(c) if isinstance(c, str) else c), 1)
        self.link(src, r.inputs[0])
        return r

    def mul(self, a, b, kind='MULTIPLY', fac=1.0):
        n = self.t.nodes.new('ShaderNodeMix')
        n.data_type, n.blend_type = 'RGBA', kind
        n.inputs[0].default_value = fac
        self.link(a, n.inputs[6])
        self.link(b, n.inputs[7])
        return n.outputs[2]


def gold(name='gold', light='#ffd45a', ground='#f2a51e', deep='#5a2400', rough=.22, grain=.04, ao=2.0, lift=False):
    """Polished old gold: bright on the raised parts, orange on the ground, brown in the hollows."""
    m = Mat(name, light, rough, 1.0)
    n = m.node('ShaderNodeAmbientOcclusion', samples=4, Distance=ao)
    col = m.ramp(n.outputs['AO'], [(.30, deep), (.52, '#a8580a'), (.86, '#ffffff')])
    if lift:
        at = m.t.nodes.new('ShaderNodeAttribute')
        at.attribute_name = 'lift'
        base = m.ramp(at.outputs['Fac'], [(.05, ground), (.75, light)])
        c = m.mul(base.outputs[0], col.outputs[0])
    else:
        mx = m.t.nodes.new('ShaderNodeRGB')
        mx.outputs[0].default_value = (*rgb(light), 1)
        c = m.mul(mx.outputs[0], col.outputs[0])
    m.link(c, m.b.inputs['Base Color'])
    if grain:
        tc = m.node('ShaderNodeTexCoord')
        nz = m.node('ShaderNodeTexNoise', Scale=.8, Detail=6., Roughness=.62)
        m.link(tc.outputs['Object'], nz.inputs['Vector'])
        bp = m.node('ShaderNodeBump', Strength=grain, Distance=.35)
        m.link(nz.outputs[0], bp.inputs['Height'])
        m.link(bp.outputs[0], m.b.inputs['Normal'])
        rr = m.node('ShaderNodeMapRange', From_Min=.3, From_Max=.7, To_Min=rough * .75, To_Max=rough * 1.35)
        m.link(nz.outputs[0], rr.inputs[0])
        m.link(rr.outputs[0], m.b.inputs['Roughness'])
    return m.m


def stone(name='stone', light='#a8745a', dark='#4b2b20', scale=.06, bump=.55, moss=None, ao=6., rough=.82):
    """Old sandstone: patches of light and dark, fine grain, hairline cracks, dirt in the corners."""
    m = Mat(name, light, rough)
    geo = m.node('ShaderNodeNewGeometry')
    big = m.node('ShaderNodeTexNoise', Scale=scale, Detail=8., Roughness=.62)
    fine = m.node('ShaderNodeTexNoise', Scale=scale * 14, Detail=5., Roughness=.7)
    crack = m.node('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE', Scale=scale * .9)
    warp = m.node('ShaderNodeVectorMath', operation='MULTIPLY_ADD')
    warp.inputs[1].default_value = (9, 9, 9)
    for t in (big, fine):
        m.link(geo.outputs['Position'], t.inputs['Vector'])
    m.link(big.outputs['Color'], warp.inputs[0])
    m.link(geo.outputs['Position'], warp.inputs[2])
    m.link(warp.outputs[0], crack.inputs['Vector'])
    col = m.ramp(big.outputs[0], [(.30, dark), (.70, light)])
    line = m.ramp(crack.outputs['Distance'], [(.0, '#5a4a40'), (.02, '#ffffff')])
    c = m.mul(col.outputs[0], line.outputs[0], fac=.5)
    g = m.ramp(fine.outputs[0], [(.3, '#8a8a8a'), (.72, '#ffffff')])
    c = m.mul(c, g.outputs[0])
    oc = m.node('ShaderNodeAmbientOcclusion', samples=4, Distance=ao)
    d = m.ramp(oc.outputs['AO'], [(.25, '#3a2418'), (.85, '#ffffff')])
    c = m.mul(c, d.outputs[0])
    if moss:
        sep = m.node('ShaderNodeSeparateXYZ')
        m.link(geo.outputs['Normal'], sep.inputs[0])
        up = m.ramp(sep.outputs['Y'], [(.35, '#000000'), (.85, '#ffffff')])
        mn = m.ramp(big.outputs[0], [(.42, '#000000'), (.58, '#ffffff')])
        f = m.mul(up.outputs[0], mn.outputs[0])
        mx = m.t.nodes.new('ShaderNodeMix')
        mx.data_type = 'RGBA'
        m.link(f, mx.inputs[0])
        m.link(c, mx.inputs[6])
        mx.inputs[7].default_value = (*rgb(moss), 1)
        c = mx.outputs[2]
    m.link(c, m.b.inputs['Base Color'])
    h = m.node('ShaderNodeMath', operation='MULTIPLY_ADD')
    m.link(fine.outputs[0], h.inputs[0])
    h.inputs[1].default_value = .5
    m.link(big.outputs[0], h.inputs[2])
    bp = m.node('ShaderNodeBump', Strength=bump, Distance=1.2)
    m.link(h.outputs[0], bp.inputs['Height'])
    m.link(bp.outputs[0], m.b.inputs['Normal'])
    return m.m


def mesh(name, verts, faces, mat=None, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    me.update()
    o = link(bpy.data.objects.new(name, me))
    if mat:
        me.materials.append(mat)
    if smooth:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return o


def field(z, w, h, mat, at=(0, 0, 0), name='field', lift=None, keep=None):
    """A height field of w x h units (row 0 at the top) as a mesh centred on `at`."""
    rows, cols = z.shape
    xs = np.linspace(-w / 2, w / 2, cols)
    ys = np.linspace(h / 2, -h / 2, rows)
    X, Y = np.meshgrid(xs, ys)
    co = np.stack([X + at[0], Y + at[1], z + at[2]], -1).reshape(-1, 3).astype(np.float32)
    i = np.arange((rows - 1) * (cols - 1)).reshape(rows - 1, cols - 1)
    r, c = np.divmod(i.ravel(), cols - 1)
    a = r * cols + c
    f = np.stack([a + cols, a + cols + 1, a + 1, a], -1).astype(np.int32)
    if keep is not None:                                    # only where the mask says so (a frame has a real hole)
        f = f[keep.astype(bool).ravel()[f].any(1)]
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(co))
    me.vertices.foreach_set('co', co.ravel())
    me.loops.add(f.size)
    me.loops.foreach_set('vertex_index', f.ravel())
    me.polygons.add(len(f))
    me.polygons.foreach_set('loop_start', np.arange(0, f.size, 4, dtype=np.int32))
    me.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
    me.update(calc_edges=True)
    if lift is not None:
        me.attributes.new('lift', 'FLOAT', 'POINT').data.foreach_set('value', np.clip(lift, 0, 1).astype(np.float32).ravel())
    me.materials.append(mat)
    return link(bpy.data.objects.new(name, me))


def box(x0, y0, x1, y1, z0, z1, mat, bevel=.6, seg=3, name='box', rot=0):
    me = bpy.data.meshes.new(name)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    v = [(x - cx, y - cy, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
    me.from_pydata(v, [], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    me.materials.append(mat)
    o = link(bpy.data.objects.new(name, me))
    o.location = (cx, cy, 0)
    o.rotation_euler = (0, 0, rot)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL')
        b.width, b.segments, b.limit_method = bevel, seg, 'NONE'
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return o


def lathe(profile, mat, at=(0, 0, 0), n=96, axis='Z', name='lathe', smooth=True):
    """A turned piece: profile of (radius, height); axis Z faces the viewer, Y stands upright."""
    v, f = [], []
    for r, z in profile:
        for i in range(n):
            a = 2 * math.pi * i / n
            x, y = r * math.cos(a), r * math.sin(a)
            v.append((x + at[0], y + at[1], z + at[2]) if axis == 'Z' else (x + at[0], z + at[1], y + at[2]))
    for k in range(len(profile) - 1):
        for i in range(n):
            a, b = k * n + i, k * n + (i + 1) % n
            q = (a, b, b + n, a + n)
            f.append(q if axis == 'Z' else q[::-1])
    o = mesh(name, v, f, mat, smooth)
    return o


def text(body, font, size, mat, at=(0, 0, 0), depth=1.2, bevel=.35, spacing=1.0, align='CENTER', res=6, name='text', offset=0.):
    c = bpy.data.curves.new(name, 'FONT')
    c.body, c.size, c.extrude, c.bevel_depth, c.bevel_resolution = body, size, depth, bevel, 4
    c.font = bpy.data.fonts.load(font, check_existing=True)
    c.align_x, c.align_y, c.space_character, c.resolution_u, c.offset = align, 'CENTER', spacing, res, offset
    o = link(bpy.data.objects.new(name, c))
    o.location = at
    if mat:
        c.materials.append(mat)
    return o


def area(at, size, power, color='#ffffff', to=(0, 0, 0), glossy=True, size_y=None):
    l = bpy.data.lights.new('l', 'AREA')
    l.energy, l.size, l.color = power, size, rgb(color)
    l.shape = 'RECTANGLE' if size_y else 'DISK'
    if size_y:
        l.size_y = size_y
    o = link(bpy.data.objects.new('l', l))
    o.location = at
    o.visible_glossy = glossy
    o.rotation_euler = (mathutils.Vector(to) - o.location).to_track_quat('-Z', 'Y').to_euler()
    return o


def world(stops=(('#1a0c06', .0), ('#5a3216', .42), ('#ffd9a0', .62), ('#fff6e0', 1.)), strength=.6):
    """What the metal mirrors: dark below, warm light above."""
    w = bpy.data.worlds.new('w')
    bpy.context.scene.world = w
    w.use_nodes = True
    t = w.node_tree
    tc = t.nodes.new('ShaderNodeTexCoord')
    sep = t.nodes.new('ShaderNodeSeparateXYZ')
    mp = t.nodes.new('ShaderNodeMapRange')
    mp.inputs['From Min'].default_value, mp.inputs['From Max'].default_value = -1, 1
    r = t.nodes.new('ShaderNodeValToRGB')
    e = r.color_ramp.elements
    for i, (c, p) in enumerate(stops):
        if i >= 2:
            e.new(p)
        e[i].position, e[i].color = p, (*rgb(c), 1)
    t.links.new(tc.outputs['Generated'], sep.inputs[0])
    t.links.new(sep.outputs['Y'], mp.inputs[0])
    t.links.new(mp.outputs[0], r.inputs[0])
    t.links.new(r.outputs[0], t.nodes['Background'].inputs[0])
    t.nodes['Background'].inputs[1].default_value = strength


def shot(name, w, h, scale, samples=64, center=(0, 0), view='Standard', look=None, exposure=0., clear=True, bounces=8, depth=400, denoise=True):
    """Renders the w x h units round `center` at `scale` pixels a unit into TMP/<name>.png and returns the path."""
    s = bpy.context.scene
    cam = link(bpy.data.objects.new('cam', bpy.data.cameras.new('cam')))
    s.camera = cam
    cam.location = (center[0], center[1], depth / 2)
    cam.data.type, cam.data.ortho_scale = 'ORTHO', max(w, h)
    cam.data.clip_end = depth * 2
    r = s.render
    r.engine = 'CYCLES'
    c = s.cycles
    c.samples, c.use_denoising, c.max_bounces = samples, denoise, bounces
    c.transmission_bounces, c.glossy_bounces, c.diffuse_bounces = bounces, min(bounces, 6), 3
    c.sample_clamp_indirect = 6
    c.caustics_reflective = c.caustics_refractive = False
    r.film_transparent = clear
    r.resolution_x, r.resolution_y, r.resolution_percentage = int(round(w * scale)), int(round(h * scale)), 100
    r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = 'PNG', 'RGBA', '8'
    s.view_settings.view_transform, s.view_settings.exposure = view, exposure
    if look:
        s.view_settings.look = look
    r.threads_mode, r.threads = 'FIXED', THREADS
    r.filepath = os.path.join(TMP, f'{name}.png')
    bpy.ops.render.render(write_still=True)
    return r.filepath
