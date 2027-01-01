"""The 3D number balls and clocks of the Win Go screen (TRX Win Go uses the balls too), modelled and rendered here with Blender's Python module:

    pip install bpy numpy pillow
    python3 make_balls.py [out folder]      # default: assets/wingo (ball-0..9, ball-house, clock-on, clock-off)
"""
import math, os, sys
import bpy, mathutils
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, '..', '..', '..', 'assets')
FONT = os.path.join(ASSETS, 'fonts', 'Montserrat_800ExtraBold.ttf')
OUT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(ASSETS, 'wingo')
TMP = os.environ.get('TMPDIR', '/tmp')
ONLY = os.environ.get('ONLY', '').split(',') if os.environ.get('ONLY') else None
SIZE = 176               # pixels of a finished picture (a ball is at most 56 wide on a phone)
GREEN, RED, VIOLET, GOLD = (22, 176, 92), (240, 44, 60), (150, 62, 236), (244, 160, 20)
os.makedirs(OUT, exist_ok=True)


def colors(n):
    return [RED, VIOLET] if n == 0 else [GREEN, VIOLET] if n == 5 else [RED] if n % 2 == 0 else [GREEN]


def split(n, cols):
    """A picture of the ball's colour; 0 and 5 are parted across the corner, the second colour at the lower right."""
    im = Image.new('RGB', (n, n), cols[0])
    if len(cols) > 1:
        ImageDraw.Draw(im).polygon([(n, 0), (n, n), (0, n)], fill=cols[1])
    return im


def ball_picture(name, cols, text):
    n = 1400
    im = split(n, cols)
    dark = split(n, [tuple(int(v * .86) for v in c) for c in cols])
    c, r = n / 2, .635 * n / 2
    d = ImageDraw.Draw(im)
    d.ellipse([c - r, c - r, c + r, c + r], fill=(253, 253, 252))
    ring = Image.new('L', (n, n), 0)
    q = r * .90
    ImageDraw.Draw(ring).ellipse([c - q, c - q, c + q, c + q], outline=255, width=int(r * .036))
    im.paste(im if len(cols) == 1 else split(n, cols), (0, 0), ring) if len(cols) > 1 else d.ellipse([c - q, c - q, c + q, c + q], outline=cols[0], width=int(r * .036))
    mark = Image.new('L', (n, n), 0)
    m = ImageDraw.Draw(mark)
    if text is None:     # the House ball: a star
        R = r * .66
        m.polygon([(c + (R if k % 2 == 0 else R * .44) * math.cos(-math.pi / 2 + k * math.pi / 5), c + R * .06 + (R if k % 2 == 0 else R * .44) * math.sin(-math.pi / 2 + k * math.pi / 5)) for k in range(10)], fill=255)
    else:
        f = ImageFont.truetype(FONT, int(r * 1.46))
        x0, y0, x1, y1 = m.textbbox((0, 0), text, font=f)
        m.text((c - (x0 + x1) / 2, c - (y0 + y1) / 2), text, font=f, fill=255)
    im.paste(dark, (0, 0), mark)
    p = os.path.join(TMP, f'wgball-{name}.png')
    im.save(p)
    return p


def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene


def material(name, color=None, rough=.14, coat=1.0, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = .04
    b.inputs['Metallic'].default_value = metal
    if color:
        b.inputs['Base Color'].default_value = (*[(v / 255) ** 2.2 for v in color], 1)
    return m, m.node_tree, b


def smooth(o, m):
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    o.data.materials.append(m)
    return o


def light(scene, at, size, power, color=(1, 1, 1), shine=True):
    l = bpy.data.lights.new('l', 'AREA'); l.energy, l.size, l.color = power, size, color
    o = bpy.data.objects.new('l', l); scene.collection.objects.link(o); o.location = at
    o.visible_glossy = shine     # False: it lights the piece but is not mirrored in it (no white patch over the number)
    o.rotation_euler = (mathutils.Vector((0, 0, 0)) - o.location).to_track_quat('-Z', 'Y').to_euler()


def render(scene, name, half=1.03, world=.55):
    w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = world
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam); scene.camera = cam
    cam.location = (0, -12, 0); cam.rotation_euler = (math.pi / 2, 0, 0)
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = half * 2
    r = scene.render
    r.engine = 'CYCLES'; scene.cycles.samples = int(os.environ.get('SAMPLES', 96)); scene.cycles.use_denoising = True
    r.film_transparent = True; r.resolution_x = r.resolution_y = SIZE * 2
    r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'Standard'
    r.threads_mode = 'FIXED'; r.threads = int(os.environ.get('THREADS', 4))
    r.filepath = os.path.join(TMP, f'wg-{name}.png')
    bpy.ops.render.render(write_still=True)
    Image.open(r.filepath).resize((SIZE, SIZE), Image.LANCZOS).save(os.path.join(OUT, f'{name}.webp'), quality=86, alpha_quality=95, method=6)


def ball(name, cols, text):
    scene = fresh()
    bpy.ops.mesh.primitive_uv_sphere_add(segments=200, ring_count=100, radius=1)
    o = bpy.context.object
    m, nt, b = material(name, rough=.16)
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); comb = nt.nodes.new('ShaderNodeCombineXYZ')
    img = nt.nodes.new('ShaderNodeTexImage'); img.image = bpy.data.images.load(ball_picture(name, cols, text)); img.extension = 'EXTEND'
    nt.links.new(tc.outputs['Object'], sep.inputs[0])
    for axis, slot in (('X', 0), ('Z', 1)):
        k = nt.nodes.new('ShaderNodeMath'); k.operation = 'MULTIPLY_ADD'; k.inputs[1].default_value = .4985; k.inputs[2].default_value = .5
        nt.links.new(sep.outputs[axis], k.inputs[0]); nt.links.new(k.outputs[0], comb.inputs[slot])
    nt.links.new(comb.outputs[0], img.inputs[0]); nt.links.new(img.outputs[0], b.inputs['Base Color'])
    smooth(o, m)
    light(scene, (-3.0, -.7, 6.2), 3.0, 420)         # the key: a soft window at the top left, mirrored outside the white disc
    light(scene, (-2.5, -10, 5), 4, 1120, shine=False)
    light(scene, (4.2, -.4, -4.6), 1.8, 60)          # a rim of light low on the right
    render(scene, name, world=.20)


def clock(name, face, rim, hand):
    scene = fresh()
    flat = (math.pi / 2, 0, 0)
    bpy.ops.mesh.primitive_cylinder_add(vertices=200, radius=.86, depth=.16, rotation=flat, location=(0, .06, 0))
    o = bpy.context.object; o.data.materials.append(material('face', face, .45, .3)[0])
    white = material('rim', rim, .22, 1.0)[0]
    bpy.ops.mesh.primitive_torus_add(major_radius=.84, minor_radius=.155, major_segments=220, minor_segments=40, rotation=flat, location=(0, -.02, 0)); smooth(bpy.context.object, white)
    tick = material('tick', (255, 255, 255), .3, .5)[0]
    for k in range(12):
        a = k * math.pi / 6; big = k % 3 == 0
        bpy.ops.mesh.primitive_cube_add(size=1, location=(.585 * math.sin(a), -.03, .585 * math.cos(a)), rotation=(0, a, 0), scale=(.05 if big else .028, .03, .13 if big else .07))
        bpy.context.object.data.materials.append(tick)
    ink = material('hand', hand, .3, .8)[0]
    def needle(angle, length, wide, back=.10, y=-.08):
        a = math.radians(angle); mid = (length - back) / 2
        bpy.ops.mesh.primitive_cube_add(size=1, location=(mid * math.sin(a), y, mid * math.cos(a)), rotation=(0, a, 0), scale=(wide, .05, length + back))
        b = bpy.context.object.modifiers.new('b', 'BEVEL'); b.width = .02; b.segments = 3
        bpy.context.object.data.materials.append(ink)
    needle(308, .36, .085); needle(52, .50, .068, y=-.11); needle(180, .50, .032, y=-.14)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=60, ring_count=30, radius=.085, location=(0, -.16, 0)); smooth(bpy.context.object, white)
    light(scene, (-4.0, -2.6, 5.5), 2.0, 330)
    light(scene, (-3, -9, 6), 4, 520, shine=False)
    light(scene, (4.2, -1, -4.4), 1.6, 50)
    render(scene, name, 1.02, .22)


jobs = {f'ball-{n}': (lambda n=n: ball(f'ball-{n}', colors(n), str(n))) for n in range(10)}
jobs['ball-house'] = lambda: ball('ball-house', [GOLD], None)
jobs['clock-on'] = lambda: clock('clock-on', (52, 178, 98), (214, 246, 226), (6, 62, 34))
jobs['clock-off'] = lambda: clock('clock-off', (150, 154, 158), (222, 224, 227), (62, 66, 70))
for name, job in jobs.items():
    if ONLY is None or name in ONLY:
        job()
