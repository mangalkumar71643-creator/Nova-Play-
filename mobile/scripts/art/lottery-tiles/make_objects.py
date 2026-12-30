"""The 3D balls and dice of the lottery tiles (Win Go, K3, 5D), modelled and rendered here with Blender's Python module:

    pip install bpy numpy pillow
    python3 make_objects.py [wingo|k3|fived] [out folder]     # objects-*.webp, transparent; then: node ../build.js lottery-tiles
"""
import math, os, sys
import bpy, mathutils
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, '..', '..', '..', 'assets', 'fonts', 'Montserrat_800ExtraBold.ttf')
which = sys.argv[1]
OUT = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else HERE
TMP = os.environ.get('TMPDIR', '/tmp')
W, H = 960, 660          # the picture; one unit of the scene is 100 pixels

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def link(name, data):
    o = bpy.data.objects.new(name, data)
    scene.collection.objects.link(o)
    return o


def material(name, rough=.14, coat=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = .04
    return m, m.node_tree, b


def ball_picture(name, color, text, disc=.60):
    """What the ball shows from its front: its colour, a white disc with a thin ring, the number."""
    n = 1200
    im = Image.new('RGB', (n, n), color)
    d = ImageDraw.Draw(im)
    c = n / 2
    r = disc * c
    d.ellipse([c - r, c - r, c + r, c + r], fill=(252, 252, 250))
    q = r * .90
    d.ellipse([c - q, c - q, c + q, c + q], outline=color, width=int(r * .035))
    size = int(r * (1.42 if len(text) == 1 else 1.0))
    f = ImageFont.truetype(FONT, size)
    x0, y0, x1, y1 = d.textbbox((0, 0), text, font=f)
    d.text((c - (x0 + x1) / 2, c - (y0 + y1) / 2), text, font=f, fill=tuple(int(v * .86) for v in color))
    p = os.path.join(TMP, f'ball-{which}-{name}.png')
    im.save(p)
    return p


def ball(name, color, text, at, radius, turn=(0, 0, 0)):
    """turn: degrees; x tips the number up (+) or down, y rolls it, z looks to the left (-) or right."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=160, ring_count=80, radius=1)
    o = bpy.context.object
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    o.location, o.scale = at, (radius,) * 3
    o.rotation_euler = [math.radians(a) for a in turn]
    m, nt, b = material(name)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    comb = nt.nodes.new('ShaderNodeCombineXYZ')
    img = nt.nodes.new('ShaderNodeTexImage')
    img.image = bpy.data.images.load(ball_picture(name, color, text))
    img.extension = 'EXTEND'
    nt.links.new(tc.outputs['Object'], sep.inputs[0])
    for axis, slot in (('X', 0), ('Z', 1)):
        k = nt.nodes.new('ShaderNodeMath'); k.operation = 'MULTIPLY_ADD'
        k.inputs[1].default_value = .4985; k.inputs[2].default_value = .5
        nt.links.new(sep.outputs[axis], k.inputs[0]); nt.links.new(k.outputs[0], comb.inputs[slot])
    nt.links.new(comb.outputs[0], img.inputs[0])
    # The back has no number: the front picture is only used where the surface faces forward (-Y).
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    front = nt.nodes.new('ShaderNodeMath'); front.operation = 'LESS_THAN'; front.inputs[1].default_value = 0
    nt.links.new(sep.outputs['Y'], front.inputs[0]); nt.links.new(front.outputs[0], mix.inputs['Factor'])
    mix.inputs[6].default_value = (*[(v / 255) ** 2.2 for v in color], 1)
    nt.links.new(img.outputs[0], mix.inputs[7]); nt.links.new(mix.outputs[2], b.inputs['Base Color'])
    o.data.materials.append(m)
    return o


PIPS = {1: [(0, 0)], 2: [(-1, 1), (1, -1)], 3: [(-1, 1), (0, 0), (1, -1)], 4: [(-1, -1), (-1, 1), (1, -1), (1, 1)],
        5: [(-1, -1), (-1, 1), (0, 0), (1, -1), (1, 1)], 6: [(-1, -1), (-1, 0), (-1, 1), (1, -1), (1, 0), (1, 1)]}


def die(name, front, top, right, at, half, turn):
    """A white die with round corners and hollowed red dots; opposite faces add up to 7."""
    n, soft = 230, .27
    faces = [((0, -1, 0), (1, 0, 0), (0, 0, 1), front), ((0, 1, 0), (-1, 0, 0), (0, 0, 1), 7 - front),
             ((0, 0, 1), (1, 0, 0), (0, 1, 0), top), ((0, 0, -1), (1, 0, 0), (0, -1, 0), 7 - top),
             ((1, 0, 0), (0, 1, 0), (0, 0, 1), right), ((-1, 0, 0), (0, -1, 0), (0, 0, 1), 7 - right)]
    g = np.linspace(-1, 1, n)
    u, v = np.meshgrid(g, g)
    V, C, F = [], [], []
    for nrm, au, av, count in faces:
        nrm, au, av = (np.array(a, float) for a in (nrm, au, av))
        p = nrm + u[..., None] * au + v[..., None] * av
        inner = np.clip(p, -(1 - soft), 1 - soft)
        d = p - inner
        d /= np.maximum(np.linalg.norm(d, axis=-1, keepdims=True), 1e-9)
        p = inner + soft * d
        s = p @ au, p @ av
        size, gap = (.30, 0) if count == 1 else (.185, .47)
        red = np.zeros_like(u)
        for a, b in PIPS[count]:
            r = np.hypot(s[0] - a * gap, s[1] - b * gap) / size
            p = p - nrm * (np.clip(1 - r ** 2, 0, 1) ** .75 * size * .26)[..., None]
            red = np.maximum(red, np.clip((1.0 - r) / .05, 0, 1))
        base = sum(len(a) for a in V)
        V.append(p.reshape(-1, 3)); C.append(red.reshape(-1))
        i = np.arange(n * n).reshape(n, n)
        F.append(base + np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4))
    V, C, F = np.concatenate(V), np.concatenate(C), np.concatenate(F)
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel())
    me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel().astype(np.int32))
    me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 4, dtype=np.int32))
    me.update(calc_edges=True)
    me.polygons.foreach_set('use_smooth', [True] * len(F))
    at_ = me.attributes.new('red', 'FLOAT', 'POINT'); at_.data.foreach_set('value', C.astype(np.float32))
    o = link(name, me)
    o.location, o.scale = at, (half,) * 3
    o.rotation_euler = [math.radians(a) for a in turn]
    m, nt, b = material(name, rough=.22, coat=.8)
    a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'red'
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    mix.inputs[6].default_value = (.97, .97, .965, 1); mix.inputs[7].default_value = (.80, .004, .010, 1)
    nt.links.new(a.outputs['Fac'], mix.inputs['Factor']); nt.links.new(mix.outputs[2], b.inputs['Base Color'])
    me.materials.append(m)
    return o


def ring(at, radius, thick, turn, color):
    bpy.ops.mesh.primitive_torus_add(major_radius=radius, minor_radius=thick, major_segments=220, minor_segments=24)
    o = bpy.context.object
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    o.location = at; o.rotation_euler = [math.radians(a) for a in turn]
    m, nt, b = material('ring', rough=.18, coat=.5)
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Metallic'].default_value = 1
    o.data.materials.append(m)


def light(at, size, power, color=(1, 1, 1)):
    l = bpy.data.lights.new('l', 'AREA'); l.energy, l.size, l.color = power, size, color
    o = link('l', l); o.location = at
    o.rotation_euler = (mathutils.Vector((0, 0, 0)) - o.location).to_track_quat('-Z', 'Y').to_euler()


GREEN, RED, VIOLET, BLUE = (30, 190, 70), (232, 14, 32), (118, 26, 204), (14, 84, 226)
if which == 'wingo':
    ball('red', RED, '8', (0.05, 0, .35), 2.12, (-6, 4, 6))
    ball('green', GREEN, '3', (-2.95, -.5, -.95), 1.38, (4, -6, -10))
    ball('violet', VIOLET, '5', (2.55, -1.2, -1.50), 1.42, (6, 7, 12))
elif which == 'k3':
    die('back', 3, 6, 5, (-1.95, 1.2, 1.15), 1.05, (24, -14, 34))
    die('right', 6, 2, 4, (2.15, .6, .75), 1.02, (22, 16, -38))
    die('front', 5, 1, 3, (.05, -1.2, -1.15), 1.38, (27, 4, -28))
else:
    ball('blue', BLUE, '5D', (.15, 0, .05), 2.05, (-4, -4, 4))
    ring((.15, 0, .05), 3.30, .13, (15, -15, 0), (1.0, .66, .16))
    ball('violet', VIOLET, '7', (-2.75, .9, 1.75), 1.16, (-6, -7, -10))
    ball('red', RED, '2', (2.75, -1.6, -1.70), 1.22, (6, 7, 12))

light((-3.5, -4.5, 11), 5, 2100)
light((-4, -16, 1), 1.2, 900)
light((7, -5, 3), 3, 260, (.86, 1, .92))
light((2, 6, 7), 5, 800)
light((0, -6, -7), 5, 130, (.75, 1, .85))
w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (.80, .92, .86, 1)
w.node_tree.nodes['Background'].inputs[1].default_value = .24

cam = link('cam', bpy.data.cameras.new('cam')); scene.camera = cam
cam.location = (0, -30, 0); cam.rotation_euler = (math.pi / 2, 0, 0)
cam.data.sensor_fit = 'HORIZONTAL'; cam.data.angle_x = 2 * math.atan(W / 200 / 30)
r = scene.render
r.engine = 'CYCLES'; scene.cycles.samples = int(os.environ.get('SAMPLES', 64)); scene.cycles.use_denoising = True
r.film_transparent = True; r.resolution_x, r.resolution_y = W, H
r.resolution_percentage = int(os.environ.get('PCT', 100))
r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'Standard'
if os.environ.get('THREADS'): r.threads_mode = 'FIXED'; r.threads = int(os.environ['THREADS'])
r.filepath = os.path.join(TMP, f'objects-{which}.png')
bpy.ops.render.render(write_still=True)
Image.open(r.filepath).save(os.path.join(OUT, f'objects-{which}.webp'), quality=94, alpha_quality=100, method=6)
