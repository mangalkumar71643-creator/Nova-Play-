"""The stadium: python3 -I scene.py far | pitch | goal | net   -> PH_TMP/scene/*.png   (pack.py puts them together)

far    the stand with its people, the boards, the night                    pitch  the grass with its lines
goal   posts and bar                                                       net    the net at rest, and pushed out where the ball hits it (net rest: only the first)
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy
from PIL import Image, ImageDraw, ImageFont
import stage as S
import poses as P
import body as B

OUT = f'{S.TMP}/scene'
os.makedirs(OUT, exist_ok=True)
PX = 1080
rng = np.random.default_rng(int(os.environ.get('PH_SEED', 7)))
NAME = os.environ.get('PH_BOARD', 'PENALTY HERO')                    # what the boards say (Goal Rush uses the same stadium)
what = sys.argv[1]
s = S.clear()
S.camera(s, PX)


def curves(name, pts, radius, mat):
    """Thin threads: pts = (threads, points of each, 3)."""
    n, m, _ = pts.shape
    h = bpy.data.hair_curves.new(name)
    h.add_curves([m] * n)
    h.attributes['position'].data.foreach_set('vector', pts.astype(np.float32).ravel())
    r = h.attributes.new('radius', 'FLOAT', 'POINT')
    r.data.foreach_set('value', np.broadcast_to(radius, (n, m)).astype(np.float32).ravel())
    o = bpy.data.objects.new(name, h)
    s.collection.objects.link(o)
    h.materials.append(mat)
    return o


def sky(colour, power):
    w = bpy.data.worlds.new('w')
    s.world = w
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value, bg.inputs[1].default_value = (*colour, 1), power


def suns(power):
    for x, y, z, k in ((-10, 14, 13, 1.1), (10, 14, 13, 1.1), (-9, -16, 12, .8), (9, -16, 12, .8)):
        l = bpy.data.lights.new('sun', 'SUN')
        l.energy, l.angle, l.color = power * k, .05, (1, .98, .93)
        o = bpy.data.objects.new('sun', l)
        from mathutils import Vector
        o.rotation_euler = (-Vector((x, y, z))).to_track_quat('-Z', 'Y').to_euler()
        s.collection.objects.link(o)


def fan(name, body, pose, woman=False):
    """One of the crowd as a single mesh: skin, shirt, trousers, hair."""
    pieces, seen = B.dress(body, False, False)
    R, at = body.pose(pose)
    v, f, slot = [], [], []
    skin = body.skin(body.v, body.w, R, at)
    hc = body.v[body.share('head') > .9].mean(0)
    leg = body.share('thigh', 'calf', 'foot', 'ball', 'pelvis') > .5
    d = body.v - hc
    front = -d[:, 1] / np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-6)
    hair = (d[:, 2] > np.interp(front, *S.HAIRLINE)) & (body.share('head', 'neck') > .5)
    n = B.normals(skin, body.faces)
    skin = skin + n * (hair * .014)[:, None] + n * (leg * .012)[:, None]
    v.append(skin)
    for face, ok, g in zip(body.faces, seen, body.group):
        if ok or leg[face].all():
            f.append(face)
            slot.append(3 if hair[face].all() else 2 if leg[face].all() else 0)
    c = pieces['shirt']
    k = len(skin)
    v.append(body.skin(c.rest, c.weights, R, at))
    f += [[q + k for q in face] for face in c.faces]
    slot += [1] * len(c.faces)
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(q) for q in np.concatenate(v)], [], f)
    me.polygons.foreach_set('use_smooth', [True] * len(f))
    me.polygons.foreach_set('material_index', slot)
    return me


def by_chance(name, colours, rough):
    """A material whose colour is drawn by lot for each person."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    p = next(q for q in t.nodes if q.type == 'BSDF_PRINCIPLED')
    i, r = t.nodes.new('ShaderNodeObjectInfo'), t.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.interpolation = 'CONSTANT'
    e = r.color_ramp.elements
    while len(e) < len(colours):
        e.new(1)
    for k, c in enumerate(colours):
        e[k].position, e[k].color = k / len(colours), (*c, 1)
    mul = t.nodes.new('ShaderNodeMath')
    mul.operation = 'FRACT'
    a = t.nodes.new('ShaderNodeMath')
    a.operation = 'MULTIPLY'
    a.inputs[1].default_value = {'skin': 7.3, 'shirt': 1, 'trousers': 13.7, 'hair': 23.1}[name]
    t.links.new(i.outputs['Random'], a.inputs[0])
    t.links.new(a.outputs[0], mul.inputs[0])
    t.links.new(mul.outputs[0], r.inputs[0])
    t.links.new(r.outputs[0], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = rough
    return m


def glow(name, image=None, colour=(1, 1, 1), power=1.):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    p = next(q for q in t.nodes if q.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = (0, 0, 0, 1)
    p.inputs['Emission Strength'].default_value = power
    p.inputs['Emission Color'].default_value = (*colour, 1)
    if image:
        n = t.nodes.new('ShaderNodeTexImage')
        n.image = image
        t.links.new(n.outputs[0], p.inputs['Emission Color'])
    return m


def sheet(name, corners, mat):
    me = bpy.data.meshes.new(name)
    me.from_pydata(corners, [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name='uv')
    uv.data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1])
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    s.collection.objects.link(o)
    return o


if what == 'far':
    s.render.film_transparent = False
    sky((.010, .018, .055), 2.4)
    suns(1.9)
    men = [B.Body(1.8, .4, (.3, .35, .35)), B.Body(1.72, .2, (.5, .3, .2))]
    base = dict(P.READY, pelvis_turn=(0, 2, 0), spine=(0, 2, 0), pelvis=(0, 0, .93), foot_l=(.13, 0, .08), foot_r=(-.13, 0, .08), look=(0, -1, -.15), curl=25, spread=4)
    up = dict(elbow_l=(1, -.2, 0), elbow_r=(-1, -.2, 0), fingers_l=(.1, -.1, 1), fingers_r=(-.1, -.1, 1))
    down = dict(hand_l=(.30, -.05, .88), hand_r=(-.30, -.05, .88), fingers_l=(0, 0, -1), fingers_r=(0, 0, -1), palm_l=(-1, 0, 0), palm_r=(1, 0, 0), elbow_l=(.5, 1, 0), elbow_r=(-.5, 1, 0))
    acts = [
        dict(up, hand_l=(.34, -.10, 1.92), hand_r=(-.34, -.10, 1.92)),
        dict(up, hand_l=(.22, -.16, 1.96), hand_r=(-.42, -.12, 1.80), pelvis_turn=(4, 2, 12)),
        dict(down, **{k: v for k, v in up.items() if k.endswith('_l')}, hand_l=(.26, -.14, 1.95)),
        dict(hand_l=(.07, -.36, 1.28), hand_r=(-.07, -.36, 1.28), fingers_l=(-.2, -.4, .9), fingers_r=(.2, -.4, .9), palm_l=(-1, 0, 0), palm_r=(1, 0, 0), elbow_l=(.8, .3, -1), elbow_r=(-.8, .3, -1)),
        dict(up, hand_l=(.17, -.10, 1.66), hand_r=(-.17, -.10, 1.66), fingers_l=(-.7, 0, .5), fingers_r=(.7, 0, .5), palm_l=(-.3, 0, -1), palm_r=(.3, 0, -1)),
        down,
        dict(down, **{k: v for k, v in up.items() if k.endswith('_r')}, hand_r=(-.3, -.1, 1.93)),
    ]
    mats = [
        by_chance('skin', [(.30, .15, .08), (.22, .10, .05), (.40, .22, .13), (.16, .07, .035), (.34, .18, .10)], .5),
        by_chance('shirt', [(.02, .07, .55), (.02, .07, .55), (.65, .03, .03), (.75, .75, .78), (.85, .50, .03), (.02, .07, .55), (.03, .35, .10), (.10, .02, .22), (.75, .75, .78), (.80, .18, .02), (.04, .04, .05), (.05, .35, .65)], .7),
        by_chance('trousers', [(.02, .03, .08), (.03, .03, .035), (.10, .08, .06)], .8),
        by_chance('hair', [(.008, .006, .005), (.015, .009, .006), (.008, .006, .005), (.05, .02, .01)], .5),
    ]
    people = []
    for i, a in enumerate(acts):
        for j, m in enumerate(men):
            me = fan(f'fan{i}{j}', m, {**base, **a})
            for q in mats:
                me.materials.append(q)
            people.append(me)
    concrete = S.material('step', (.05, .055, .075), .8)
    rows = 7
    for r in range(rows):
        y, z = 9.2 + r * .78, 1.0 + r * .42
        half = .5 * (y + S.FAR) / S.F * 1.12
        me = bpy.data.meshes.new('step')
        me.from_pydata([(-half, y - .39, z - .4), (half, y - .39, z - .4), (half, y - .39, z), (-half, y - .39, z), (half, y + .39, z), (-half, y + .39, z)], [], [(0, 1, 2, 3), (3, 2, 4, 5)])
        me.materials.append(concrete)
        s.collection.objects.link(bpy.data.objects.new('step', me))
        n = int(2 * half / .56)
        for k in range(n):
            if rng.random() < .04:
                continue
            o = bpy.data.objects.new('fan', people[rng.choice(len(people), p=np.repeat([.17, .11, .15, .22, .07, .13, .15], 2) / 2)])
            o.location = (-half + (k + .5 + (r % 2) * .5) * .56 + rng.normal(0, .04), y + rng.normal(0, .05), z)
            o.rotation_euler = (0, 0, rng.normal(0, .22))
            q = rng.uniform(.92, 1.06)
            o.scale = (q, q, q)
            s.collection.objects.link(o)
    top = 1.0 + rows * .42
    yb = 9.2 + rows * .78
    half = 9
    sheet('wall', [(-half, yb, top - .5), (half, yb, top - .5), (half, yb, top + 2.0), (-half, yb, top + 2.0)], S.material('wall', (.02, .035, .12), .7))
    sheet('ribbon', [(-half, yb - .05, top + 1.72), (half, yb - .05, top + 1.72), (half, yb - .05, top + 1.98), (-half, yb - .05, top + 1.98)], glow('band', colour=(.08, .25, 1.), power=.9))
    # boards with lights
    w, h = 4200, 200
    im = Image.new('RGB', (w, h), (5, 10, 46))
    d = ImageDraw.Draw(im)
    f = ImageFont.truetype(S.FONT, 132)
    for i in range(w):
        t = i / w
        d.line([(i, 0), (i, h)], fill=(int(6 + 22 * (1 + np.sin(t * 9)) / 2), 12, int(56 + 46 * (1 + np.cos(t * 7)) / 2)))
    x = w / 2
    d.text((x, h / 2 - 4), NAME, font=f, fill=(255, 255, 255), anchor='mm')
    for side in (-1, 1):
        d.text((x + side * 820, h / 2 - 4), 'NOVAPLAY', font=f, fill=(255, 200, 40), anchor='mm')
        d.text((x + side * 1640, h / 2 - 4), NAME, font=f, fill=(255, 255, 255), anchor='mm')
    sheet('board', [(-10.5, 6, .02), (10.5, 6, .02), (10.5, 6, 1.02), (-10.5, 6, 1.02)], glow('led', S.picture(im, 'board'), power=.85))
    sheet('track', [(-12, 6, 0), (12, 6, 0), (12, 9, 0), (-12, 9, 0)], S.material('track', (.03, .035, .05), .7))
    sheet('grass', [(-12, -20, 0), (12, -20, 0), (12, 6, 0), (-12, 6, 0)], S.material('g', (.02, .09, .02), .9))
    S.shoot(s, f'{OUT}/far.png', 96)

if what == 'pitch':
    s.render.film_transparent = True
    sky((.25, .34, .55), .45)
    suns(1.15)

    def turf(name, k):
        """Green in bands as the mower left it, white where the lines are."""
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        t = m.node_tree
        N, L = t.nodes.new, t.links.new
        p = next(q for q in t.nodes if q.type == 'BSDF_PRINCIPLED')
        p.inputs['Roughness'].default_value = .55
        c, sep = N('ShaderNodeTexCoord'), N('ShaderNodeSeparateXYZ')
        L(c.outputs['Object'], sep.inputs[0])

        def calc(op, a, b=None, c2=None):
            q = N('ShaderNodeMath')
            q.operation = op
            for i, v in enumerate((a, b, c2)):
                if v is None:
                    continue
                if isinstance(v, (int, float)):
                    q.inputs[i].default_value = v
                else:
                    L(v, q.inputs[i])
            return q.outputs[0]
        x, y = sep.outputs['X'], sep.outputs['Y']
        band = calc('GREATER_THAN', calc('SINE', calc('MULTIPLY', calc('ADD', y, 1.1), np.pi / 2.2)), 0)
        noise = N('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 1.4
        noise.inputs['Detail'].default_value = 6
        L(c.outputs['Object'], noise.inputs['Vector'])
        mix = N('ShaderNodeMix')
        mix.data_type = 'RGBA'
        mix.inputs['A'].default_value, mix.inputs['B'].default_value = (.030 * k, .135 * k, .016 * k, 1), (.070 * k, .245 * k, .030 * k, 1)
        L(calc('ADD', calc('MULTIPLY', band, .62), calc('MULTIPLY', noise.outputs[0], .40)), mix.inputs['Factor'])
        line = calc('LESS_THAN', calc('ABSOLUTE', y), .075)
        line = calc('MAXIMUM', line, calc('LESS_THAN', calc('ABSOLUTE', calc('ADD', y, 5.5)), .06))
        spot = calc('LESS_THAN', calc('SQRT', calc('ADD', calc('MULTIPLY', x, x), calc('POWER', calc('ADD', y, 11), 2))), .15)
        line = calc('MAXIMUM', line, spot)
        white = N('ShaderNodeMix')
        white.data_type = 'RGBA'
        white.inputs['B'].default_value = (.82, .86, .82, 1)
        L(mix.outputs['Result'], white.inputs['A'])
        L(calc('MULTIPLY', line, .93), white.inputs['Factor'])
        L(white.outputs['Result'], p.inputs['Base Color'])
        return m
    sheet('ground', [(-16, -16, 0), (16, -16, 0), (16, 6, 0), (-16, 6, 0)], turf('soil', .55))
    roots = []
    for y0 in np.arange(-13.6, 6, .7):
        d = y0 + S.FAR
        half = .5 * d / S.F * 1.06
        n = int(2 * half * .7 * 5200 * (10.4 / d) ** 2.2)
        roots.append(np.stack([rng.uniform(-half, half, n), y0 + rng.uniform(0, .7, n), np.zeros(n)], 1))
    r = np.concatenate(roots)
    d = r[:, 1] + S.FAR
    size = .030 * rng.uniform(.6, 1.25, len(r)) * (1 + (d - 10) * .012)
    way = np.where(np.sin((r[:, 1] + 1.1) * np.pi / 2.2) > 0, 1, -1)
    lean = np.stack([rng.normal(0, .5, len(r)), way * .55 + rng.normal(0, .4, len(r)), np.ones(len(r))], 1)
    tip = r + lean * size[:, None]
    mid = r + (lean * [.35, .35, .62]) * size[:, None]
    thick = .0016 * (d / 10.4) ** 1.15
    curves('grass', np.stack([r, mid, tip], 1), np.stack([thick, thick * .8, thick * .15], 1), turf('blade', 1.0))
    print('blades', len(r))
    S.shoot(s, f'{OUT}/pitch.png', 80)

W2, H2, TOPD, BOTD = S.GOAL_W / 2, S.GOAL_H, .95, 1.9


def net_lines(hit=None, push=0.):
    """All threads of the net: back (sloping), top, two sides. hit = the point of the back the ball runs into."""
    g = .125
    lines = []
    fine = 90

    def back(x, t):                                                  # t = 0 at the top edge, 1 on the ground
        return np.stack([x, TOPD + (BOTD - TOPD) * t ** 1.25, H2 * (1 - t)], -1)
    for x in np.arange(-W2, W2 + .01, g):
        t = np.linspace(0, 1, fine)
        lines.append(back(np.full(fine, x), t))
        lines.append(np.stack([np.full(fine, x), np.linspace(.03, TOPD, fine), np.full(fine, H2) - .10 * np.sin(np.pi * t)], -1))
    for t in np.arange(0, 1.001, g / H2):
        lines.append(back(np.linspace(-W2, W2, fine), np.full(fine, t)))
    for y in np.arange(.05, TOPD, g):
        lines.append(np.stack([np.linspace(-W2, W2, fine), np.full(fine, y), np.full(fine, H2 - .10 * np.sin(np.pi * y / TOPD))], -1))
    for side in (-1, 1):
        for z in np.arange(0, H2, g):
            deep = TOPD + (BOTD - TOPD) * (1 - z / H2) ** 1.25
            lines.append(np.stack([np.full(fine, side * W2), np.linspace(.03, deep, fine), np.full(fine, z)], -1))
        for y in np.arange(.1, BOTD, g):
            high = H2 if y < TOPD else H2 * (1 - ((y - TOPD) / (BOTD - TOPD)) ** .8)
            lines.append(np.stack([np.full(fine, side * W2), np.full(fine, y), np.linspace(0, high, fine)], -1))
    a = np.array(lines)
    wind = np.sin(a[..., 0] * 2.3 + a[..., 2] * 1.7) * .03 + np.sin(a[..., 0] * 5.1 - a[..., 2] * 3.1) * .012
    loose = np.clip(a[..., 1] / TOPD, 0, 1) * np.clip(a[..., 2] / .4, 0, 1)
    a[..., 1] += wind * loose
    if hit is not None:
        d = a - hit
        r = np.sqrt(d[..., 0] ** 2 + d[..., 2] ** 2)
        k = push * loose * np.exp(-(r / .75) ** 2)
        a[..., 0] -= d[..., 0] * .42 * k                             # threads gather round the ball
        a[..., 2] -= d[..., 2] * .42 * k
        a[..., 1] += .85 * k
        a[..., 2] += .05 * push * loose * np.sin(r * 7 - push * 3) * np.exp(-r / 1.1)
    return a


HITS = [np.array([x, 1.2, z]) for z in (1.95, .65) for x in (-2.44, 0, 2.44)]
if what == 'net':
    sky((.6, .68, .8), .8)
    suns(.9)
    m = S.material('thread', (.9, .92, .95), .6)
    o = None
    for name, hit, push in [('rest', None, 0)] + [(f'{z}-{k}', HITS[z], p) for z in range(6) for k, p in enumerate((.45, 1., .6))] * (len(sys.argv) < 3):
        if o:
            bpy.data.objects.remove(o)
        o = curves('net', net_lines(hit, push), .0062, m)
        S.shoot(s, f'{OUT}/net-{name}.png', 48)

if what == 'goal':
    sky((.35, .42, .55), .7)
    suns(.95)
    m = S.material('post', (.92, .93, .95), .28, coat=.4)

    def pipe(a, b, r, mat):
        from mathutils import Vector
        a, b = Vector(a), Vector(b)
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=r, depth=(b - a).length, location=(a + b) / 2, rotation=(b - a).to_track_quat('Z', 'Y').to_euler())
        o = bpy.context.object
        o.data.materials.append(mat)
        bpy.ops.object.shade_smooth()
    R = .068
    for k in (-1, 1):
        pipe((k * (W2 + R), 0, -.02), (k * (W2 + R), 0, H2 + 2 * R), R, m)
    pipe((-W2 - 2 * R, 0, H2 + R), (W2 + 2 * R, 0, H2 + R), R, m)
    grey = S.material('stay', (.55, .58, .62), .4)
    for k in (-1, 1):
        pipe((k * W2, 0, H2), (k * W2, TOPD, H2), .018, grey)
        pipe((k * W2, TOPD, H2), (k * W2, BOTD, 0), .018, grey)
    S.shoot(s, f'{OUT}/goal.png', 64)
print('done', what)
