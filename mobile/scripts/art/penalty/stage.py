"""The camera of the game, the floodlights, and a footballer in Blender. All pictures are made through this one camera, so they fit.

The picture is 1 wide and 1.02 high. The camera stands 24 m in front of the goal, 3 m up, and looks straight ahead:
    x = .5 + F * X / (Y + 24)      y = HORIZON + F * (3 - Z) / (Y + 24)
"""
import os
import struct
import sys
import numpy as np
import bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import body as B

TMP = os.environ.get('PH_TMP', '/tmp/ph')
FAR, UP, GOAL_W, GOAL_H = 24., 3., 7.32, 2.6
F = .84 * FAR / GOAL_W
LINE = .612
HORIZON = LINE - F * UP / FAR
HIGH = 1.02
FONT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'garuda', 'b3d', 'fonts', 'LilitaOne-Regular.ttf')


def screen(p):
    p = np.asarray(p, float)
    d = p[..., 1] + FAR
    return np.stack([.5 + F * p[..., 0] / d, HORIZON + F * (UP - p[..., 2]) / d], -1)


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.use_denoising = True
    s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.use_adaptive_sampling = True
    s.cycles.max_bounces = 5
    s.render.film_transparent = True
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    s.render.use_persistent_data = True
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Punchy'
    s.view_settings.exposure = -.45
    return s


def camera(s, px):
    c = bpy.data.cameras.new('cam')
    o = bpy.data.objects.new('cam', c)
    s.collection.objects.link(o)
    o.location = (0, -FAR, UP)
    o.rotation_euler = (np.pi / 2, 0, 0)
    c.sensor_fit = 'HORIZONTAL'
    c.sensor_width = 36
    c.lens = F * 36
    c.shift_y = -(HIGH / 2 - HORIZON)
    c.clip_end = 400
    s.camera = o
    s.render.resolution_x = px
    s.render.resolution_y = round(px * HIGH)
    s.render.resolution_percentage = 100
    return o


def lamp(s, name, at, to, size, watt, colour=(1, 1, 1)):
    l = bpy.data.lights.new(name, 'AREA')
    l.energy, l.size, l.color = watt, size, colour
    o = bpy.data.objects.new(name, l)
    s.collection.objects.link(o)
    o.location = at
    from mathutils import Vector
    o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    return o


def floodlights(s, at=(0, 0, 1)):
    """Two banks behind the goal (the bright rims), two behind the camera, night sky above, light off the grass below."""
    x, y, z = at
    for k in (-1, 1):
        lamp(s, f'back{k}', (x + k * 11, y + 9, 12), (x, y, z), 3.5, 5200, (.86, .93, 1))
        lamp(s, f'front{k}', (x + k * 8, y - 14, 8.5), (x, y, z), 4, 6200, (1, .97, .92))
    w = bpy.data.worlds.new('w')
    s.world = w
    w.use_nodes = True
    t = w.node_tree
    bg = next(n for n in t.nodes if n.type == 'BACKGROUND')
    geo, sep, ramp = t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeSeparateXYZ'), t.nodes.new('ShaderNodeValToRGB')
    t.links.new(geo.outputs['Generated'], sep.inputs[0])
    m = t.nodes.new('ShaderNodeMath')
    m.operation = 'MULTIPLY_ADD'
    m.inputs[1].default_value = .5
    m.inputs[2].default_value = .5
    t.links.new(sep.outputs['Z'], m.inputs[0])
    t.links.new(m.outputs[0], ramp.inputs[0])
    e = ramp.color_ramp.elements
    e[0].color, e[1].color = (.05, .16, .05, 1), (.10, .13, .22, 1)
    e[0].position, e[1].position = .44, .56
    t.links.new(ramp.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = 1.5


def material(name, colour=(.8, .8, .8), rough=.6, image=None, bump=0, scale=60, sss=0, sheen=0, attr=None, metal=0, coat=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    p = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = (*colour, 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    p.inputs['Coat Weight'].default_value = coat
    if sss:
        p.inputs['Subsurface Weight'].default_value = sss
        p.inputs['Subsurface Radius'].default_value = (.012, .005, .003)
        p.inputs['Subsurface Scale'].default_value = 1
    if sheen:
        p.inputs['Sheen Weight'].default_value = sheen
        p.inputs['Sheen Roughness'].default_value = .5
    if image is not None:
        n = t.nodes.new('ShaderNodeTexImage')
        n.image = image
        t.links.new(n.outputs[0], p.inputs['Base Color'])
    if attr:
        n = t.nodes.new('ShaderNodeAttribute')
        n.attribute_name = attr
        t.links.new(n.outputs[0], p.inputs['Base Color'])
    if bump:
        n, b = t.nodes.new('ShaderNodeTexNoise'), t.nodes.new('ShaderNodeBump')
        a = t.nodes.new('ShaderNodeAttribute')
        a.attribute_name = 'rest'
        t.links.new(a.outputs['Vector'], n.inputs['Vector'])
        n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = 3
        b.inputs['Strength'].default_value = bump
        b.inputs['Distance'].default_value = .01
        t.links.new(n.outputs[0], b.inputs['Height'])
        t.links.new(b.outputs[0], p.inputs['Normal'])
    return m


def mesh(s, name, v, faces, mat, rest=None, smooth=True, sub=1):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(p) for p in v], [], faces)
    me.polygons.foreach_set('use_smooth', [smooth] * len(faces))
    r = me.attributes.new('rest', 'FLOAT_VECTOR', 'POINT')
    r.data.foreach_set('vector', np.asarray(v if rest is None else rest, np.float32).ravel())
    o = bpy.data.objects.new(name, me)
    s.collection.objects.link(o)
    for m in (mat if isinstance(mat, list) else [mat]):
        me.materials.append(m)
    if sub:
        d = o.modifiers.new('sub', 'SUBSURF')
        d.levels = d.render_levels = sub
    return o


def picture(im, name):
    f = os.path.join(TMP, name + '.png')
    im.convert('RGB').save(f)
    return bpy.data.images.load(f, check_existing=False)


PX = 1000                                                            # pixels a metre on the painted shirt
WIDE, TOP = .95, 2.0


def shirt_uv(o, rest, faces):
    """Front and back of the shirt are painted as they are seen from the front and from behind, side by side in one picture."""
    n = B.normals(rest, faces)
    uv = o.data.uv_layers.new(name='paint')
    out = []
    for f in faces:
        behind = n[f][:, 1].mean() > 0
        for q in f:
            x, z = rest[q, 0], rest[q, 2]
            out += [.5 + (WIDE - x) / (4 * WIDE) if behind else (x + WIDE) / (4 * WIDE), z / TOP]
    uv.data.foreach_set('uv', out)


def paint(kind, height):
    w, h = int(2 * WIDE * PX), int(TOP * PX)
    im = Image.new('RGB', (2 * w, h))
    d = ImageDraw.Draw(im)
    k = height / 1.88

    def y(z):
        return h - z * k * PX
    for side in (0, 1):
        x0 = side * w
        mid = x0 + w / 2
        if kind == 'keeper':
            d.rectangle([x0, 0, x0 + w, h], fill=(176, 236, 10))
            for i in range(46):                                      # a faint print that gets denser downwards
                z = 1.5 - i * .02
                r = int(3 + i * .30)
                for j in range(-16, 17):
                    cx = mid + (j + (i % 2) / 2) * 34
                    d.polygon([(cx, y(z) - r), (cx + r, y(z)), (cx, y(z) + r), (cx - r, y(z))], fill=(128, 196, 0))
            for s in (-1, 1):                                        # dark sides, dark stripe on the shoulder
                d.polygon([(mid + s * 190, y(1.33)), (mid + s * 128, y(1.0)), (mid + s * 150, y(.80)), (mid + s * 232, y(.80)), (mid + s * 232, y(1.33))], fill=(16, 20, 28))
                d.line([(mid + s * 60, y(1.60)), (mid + s * 210, y(1.535))], fill=(16, 20, 28), width=26)
            if not side:
                d.regular_polygon((mid + 82, y(1.385), 27), 6, fill=(16, 20, 28))
                d.regular_polygon((mid + 82, y(1.385), 17), 6, fill=(255, 205, 60))
        else:
            for i in range(w):                                       # blue with tone-on-tone stripes
                c = (24, 70, 224) if (i // 62) % 2 else (18, 52, 190)
                d.line([(x0 + i, 0), (x0 + i, h)], fill=c)
            for s in (-1, 1):
                d.polygon([(mid + s * 205, y(1.33)), (mid + s * 175, y(.80)), (mid + s * 330, y(.80)), (mid + s * 330, y(1.33))], fill=(255, 205, 60))
            f1, f2 = ImageFont.truetype(FONT, 78), ImageFont.truetype(FONT, 270)
            if side:
                d.text((mid, y(1.475)), 'NOVA', font=f1, fill=(255, 255, 255), anchor='mm', spacing=8)
                d.text((mid, y(1.285)), '10', font=f2, fill=(255, 255, 255), anchor='mm')
    return im


HAIRLINE = [-1, -.5, 0, .35, .8, 1], [-.034, -.022, .036, .060, .094, .098]   # how high it lies, from the nape to the forehead


class Player:
    def __init__(self, s, kind):
        self.kind = kind
        k = kind == 'keeper'
        b = self.body = B.Body(height=1.93 if k else 1.84, muscle=.55 if k else .65, race=(.5, .3, .2) if k else (.35, .25, .4))
        self.pieces, seen = B.dress(b, k, k)
        skin = (.40, .20, .115) if k else (.30, .145, .078)
        faces = [f for f, q in zip(b.faces, seen) if q]
        ids = np.unique(np.concatenate([np.array(f) for f in faces]))
        at = {v: i for i, v in enumerate(ids)}
        self.ids = ids
        v = b.v[ids]
        self.skin = mesh(s, 'skin', v, [[at[q] for q in f] for f in faces], material('skin', skin, .46, sss=.25, attr='tint', bump=.12, scale=300), sub=1)
        tint = np.tile(np.array([*skin, 1.]), (len(ids), 1))
        hair = np.array([.020, .013, .009])
        for side in 'lr':
            e = b.v[np.unique(np.concatenate([np.array(f) for f, g in zip(b.faces, b.group) if g == f'helper-{side}-eye']))]
            c = e.mean(0)
            r = (e.max(0) - e.min(0))[2] / 2
            d = v - c
            ball = np.linalg.norm(d, axis=1) < r * 1.02
            eye = np.isin(ids, np.unique(np.concatenate([np.array(f) for f, g in zip(b.faces, b.group) if g == f'helper-{side}-eye']))) & ball
            tint[eye, :3] = (.72, .72, .70)
            tint[eye & (np.hypot(d[:, 0], d[:, 2]) < r * .55) & (d[:, 1] < 0), :3] = (.02, .012, .008)
            brow = (np.abs(d[:, 0]) < .024) & (np.abs(d[:, 2] - .0225 + 6 * d[:, 0] ** 2) < .0048) & (d[:, 1] < .012) & ~eye
            tint[brow, :3] = hair * 2
        hc = self.hc = b.v[b.share('head') > .9].mean(0)
        d = v - hc                                                   # under the hair the skin is dark
        front = -d[:, 1] / np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-6)
        over = np.clip((d[:, 2] - np.interp(front, *HAIRLINE)) / np.interp(front, [.2, .6], [.085, .025]), 0, 1)[:, None] * (b.share('head', 'neck')[ids] > .5)[:, None]
        tint[:, :3] = tint[:, :3] * (1 - over) + hair * 1.5 * over
        jaw = (v[:, 2] < hc[2] - .035) & (v[:, 2] > hc[2] - .125) & (v[:, 1] < hc[1] + .02) & (b.share('neck', 'head')[ids] > .8)
        tint[jaw, :3] *= .72                                         # a day's beard
        a = self.skin.data.attributes.new('tint', 'FLOAT_COLOR', 'POINT')
        a.data.foreach_set('color', tint.astype(np.float32).ravel())
        self._hair(s, b, hair)
        look = {
            'shirt': dict(image=picture(paint(kind, b.height), f'paint-{kind}'), rough=.62, sheen=.25, bump=.5, scale=26),
            'shorts': dict(colour=(.012, .015, .022) if k else (.85, .86, .9), rough=.62, sheen=.3, bump=.5, scale=26),
            'sock': dict(colour=(.42, .78, .01) if k else (.86, .87, .9), rough=.85, sheen=.2, bump=.3, scale=120),
            'boot': dict(colour=(.012, .012, .016) if k else (.95, .22, .02), rough=.32, coat=.5),
            'glove': dict(colour=(.9, .9, .92), rough=.5, bump=.3, scale=90),
        }
        self.cloth = {}
        for name, c in self.pieces.items():
            o = mesh(s, name, c.rest, c.faces, material(name, **look[name]), sub=1)
            if name == 'shirt':
                shirt_uv(o, c.rest, c.faces)
            if name == 'boot':                                       # a light sole
                o.data.materials.append(material('sole', (.8, .8, .8) if k else (.9, .9, .9), .5))
                for poly, f in zip(o.data.polygons, c.faces):
                    poly.material_index = int(c.sole[f].all())
            self.cloth[name] = o
        if k:                                                        # orange palms and a black strap
            c = self.pieces['glove']
            g = self.cloth['glove'].data
            g.materials.append(material('palm', (1, .22, .01), .6, bump=.3, scale=120))
            g.materials.append(material('strap', (.02, .02, .025), .5))
            n = c.normal
            for poly, f in zip(g.polygons, c.faces):
                side = 'l' if c.rest[f][:, 0].mean() > 0 else 'r'
                d0 = b.tail[f'hand_{side}'] - b.head[f'hand_{side}']
                palm = B.unit(np.cross(b.head[f'index_01_{side}'] - b.head[f'pinky_01_{side}'], d0)) * (1 if side == 'l' else -1)
                poly.material_index = 2 if c.masks['t_fore'][f].mean() < 1.06 else 1 if n[f].mean(0) @ palm > .25 else 0

    def _hair(self, s, b, colour):
        rng = np.random.default_rng(3)
        hc = self.hc
        faces = [f for f, g in zip(b.faces, b.group) if g == 'body' and np.linalg.norm(b.v[f].mean(0) - hc) < .2]
        tri = np.array([t for f in faces for t in ((f[0], f[1], f[2]), (f[0], f[2], f[3]))])
        p = b.v[tri]
        area = np.linalg.norm(np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]), axis=1)
        pick = rng.choice(len(tri), 42000, p=area / area.sum())
        u = rng.random((len(pick), 2))
        u = np.where(u.sum(1, keepdims=True) > 1, 1 - u, u)
        q = p[pick, 0] + u[:, :1] * (p[pick, 1] - p[pick, 0]) + u[:, 1:] * (p[pick, 2] - p[pick, 0])
        n = B.unit(np.cross(p[pick, 1] - p[pick, 0], p[pick, 2] - p[pick, 0]))
        d = q - hc
        front = -d[:, 1] / np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-6)
        line = np.interp(front, *HAIRLINE)
        over = d[:, 2] - line
        ok = (over > rng.random(len(q)) * np.interp(front, [.2, .6], [.085, .02])) & (np.abs(d[:, 0]) < .1) & (b.w[tri[pick, 0]] @ np.array([x.startswith(('head', 'neck')) for x in b.bones]) > .5)
        q, n, over = q[ok], n[ok], over[ok]
        long = np.clip(.0015 + over * np.interp(front, [.2, .6], [.13, .25])[ok], .0015, .017) * rng.uniform(.75, 1.15, len(q))
        lay = B.unit(n + np.array([.2, .9, .1]) + rng.normal(0, .22, q.shape))
        pts = np.stack([q - n * .002, q + n * (long * .5)[:, None], q + lay * long[:, None] * .9 + n * (long * .15)[:, None]], 1)
        self.hair_rest = pts.reshape(-1, 3)
        h = bpy.data.hair_curves.new('hair')
        h.add_curves([3] * len(pts))
        h.attributes['position'].data.foreach_set('vector', self.hair_rest.astype(np.float32).ravel())
        r = h.attributes.new('radius', 'FLOAT', 'POINT')
        r.data.foreach_set('value', np.tile([.0011, .0010, .0003], len(pts)).astype(np.float32))
        o = bpy.data.objects.new('hair', h)
        s.collection.objects.link(o)
        h.materials.append(material('hair', tuple(colour), .42))
        self.hair = h

    def set(self, p, cloth=None):
        """Takes up pose p. `cloth` = places worked out by the cloth simulation, by piece."""
        b = self.body
        R, at = b.pose(p)
        put(self.skin, b.skin(b.v[self.ids], b.w[self.ids], R, at))
        for name, c in self.pieces.items():
            put(self.cloth[name], cloth[name] if cloth and name in cloth else self.hang(name, R, at))
        x = (self.hair_rest - b.head['head']) @ R['head'].T + at['head']
        self.hair.attributes['position'].data.foreach_set('vector', x.astype(np.float32).ravel())
        self.hair.update_tag()
        return R, at

    def simulate(self, s, film, length, tag, fps=60):
        """Real cloth: the shirt and the shorts hang on the body, fall into folds and lag behind when he moves. After this, step through the
        frames one by one with s.frame_set(); frame 30 is moment 0 of the film."""
        b = self.body
        last = 30 + round(length * fps)
        faces = [f for f, g in zip(b.faces, b.group) if g == 'body']
        self.solid = mesh(s, 'solid', b.v, faces, material('solid'), sub=0)
        self.solid.hide_render = True
        c = self.solid.modifiers.new('hit', 'COLLISION')
        self.solid.collision.thickness_outer = .004
        self.solid.collision.cloth_friction = 12
        s.render.fps = fps
        s.frame_start, s.frame_end = 1, last
        for name in ('shirt', 'shorts'):
            o, p = self.cloth[name], self.pieces[name]
            z, m = p.rest[:, 2], p.masks
            if name == 'shirt':
                collar = np.clip((z - b.head['neck_01'][2] + .10) / .06, 0, 1) * (m['limb'] < .6)
                cuff = np.clip((m['t_fore'] - .80) / .08, 0, 1) * (m['limb'] > .5) if self.kind == 'keeper' else np.zeros(len(z))
                hold = np.maximum(np.maximum(collar, cuff), np.where(m['limb'] > .5, .30, np.interp(z, [b.head['thigh_l'][2] - .06, b.head['thigh_l'][2] + .06], [.34, .20])))
            else:
                hold = np.maximum(np.clip((z - b.head['spine_01'][2] + .05) / .05, 0, 1), .22)
            g = o.vertex_groups.new(name='hold')
            for i, w in enumerate(hold):
                g.add([i], float(w), 'REPLACE')
            k = o.modifiers.new('cloth', 'CLOTH')
            q = k.settings
            q.quality = 7
            q.mass = .22
            q.tension_stiffness = q.compression_stiffness = 14
            q.shear_stiffness = 6
            q.bending_stiffness = .06
            q.tension_damping = q.compression_damping = 4
            q.air_damping = 1.2
            q.vertex_group_mass = 'hold'
            q.pin_stiffness = 22
            q.shrink_min = -.08 if name == 'shirt' else -.05        # more cloth than body: folds
            k.collision_settings.collision_quality = 3
            k.collision_settings.distance_min = .005
            k.point_cache.frame_start, k.point_cache.frame_end = 1, last
            d = o.modifiers.new('fine', 'SUBSURF')
            d.levels = d.render_levels = 1

        places = {'solid': [], 'shirt': [], 'shorts': []}            # where the bones carry everything, frame by frame, for all modifiers to read
        for f in range(1, last + 1):
            t = (f - 30) / fps
            pose = film(t)
            R, at = b.pose(pose)
            if f < 16:                                               # out of the model's own stance into the first pose
                k = (f - 1) / 15
                k = k * k * (3 - 2 * k)
                R = {q: blend_turn(k, R[q]) for q in R}
                at = self._walk(R, k, pose)
            places['solid'].append(b.skin(b.v, b.w, R, at))
            for n in ('shirt', 'shorts'):
                places[n].append(self.hang(n, R, at))
        for n, o in (('solid', self.solid), ('shirt', self.cloth['shirt']), ('shorts', self.cloth['shorts'])):
            file = os.path.join(TMP, f'{tag}-{n}.pc2')
            x = np.array(places[n], np.float32)
            with open(file, 'wb') as h:
                h.write(struct.pack('<12siiffi', b'POINTCACHE2\0', 1, x.shape[1], 1., 1., len(x)))
                h.write(x.tobytes())
            m = o.modifiers.new('bones', 'MESH_CACHE')
            m.cache_format, m.filepath, m.interpolation, m.frame_start = 'PC2', file, 'NONE', 1
            o.modifiers.move(len(o.modifiers) - 1, 0)

    def tuck(self, s):
        """After a frame of the simulation: the shirt falls over the shorts. Wherever they come through it, they are pushed back under it."""
        from mathutils.bvhtree import BVHTree
        now = bpy.context.evaluated_depsgraph_get()
        o = self.cloth['shorts'].evaluated_get(now)
        me = o.to_mesh()
        x = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get('co', x)
        x = x.reshape(-1, 3).astype(float)
        if not hasattr(self, 'seen'):                                # what the picture shows in place of the simulated ones
            self.seen = bpy.data.objects.new('shorts-seen', bpy.data.meshes.new_from_object(o))
            s.collection.objects.link(self.seen)
            self.cloth['shorts'].hide_render = True
        o.to_mesh_clear()
        o = self.cloth['shirt'].evaluated_get(now)
        me = o.to_mesh()
        tree = BVHTree.FromPolygons([tuple(v.co) for v in me.vertices], [tuple(p.vertices) for p in me.polygons])
        o.to_mesh_clear()
        push = np.zeros(len(x))
        way = np.zeros_like(x)
        for i, p in enumerate(x):
            q, n, _, far = tree.find_nearest(p, .05)
            if q is None:
                continue
            d = p - np.array(q)
            out = d @ np.array(n)
            if far > 1e-4 and abs(out) / far < .8:                   # beside the hem, not under it
                continue
            if out > -.008:
                push[i], way[i] = out + .008, n
        put(self.seen, x - way * push[:, None])

    def _walk(self, R, k, pose):
        b, at = self.body, {}
        at['pelvis'] = (1 - k) * b.head['pelvis'] + k * np.array(pose['pelvis'])
        at['Root'] = at['pelvis'] * [1, 1, 0]
        for q in b.bones:
            if q not in at:
                a = b.parent[q]
                at[q] = at[a] + R[a] @ (b.head[q] - b.head[a])
        return at

    def wear(self, p):
        """Everything but the simulated cloth takes up pose p."""
        b = self.body
        R, at = b.pose(p)
        put(self.skin, b.skin(b.v[self.ids], b.w[self.ids], R, at))
        for name, c in self.pieces.items():
            if name not in ('shirt', 'shorts'):
                put(self.cloth[name], self.hang(name, R, at))
        x = (self.hair_rest - b.head['head']) @ R['head'].T + at['head']
        self.hair.attributes['position'].data.foreach_set('vector', x.astype(np.float32).ravel())
        self.hair.update_tag()

    def hang(self, name, R, at):
        """The piece as the bones carry it, its folds at the joints eased out."""
        c = self.pieces[name]
        x = self.body.skin(c.rest, c.weights, R, at)
        if name in ('shirt', 'shorts'):
            if not hasattr(c, 'delta'):
                c.base = c.smooth(c.rest, 10)
                c.delta = np.einsum('nji,nj->ni', axes(c, c.base), c.rest - c.base)
            y = c.smooth(x, 10)
            x = y + np.einsum('nij,nj->ni', axes(c, y), c.delta)
        return x


def blend_turn(k, R):
    from scipy.spatial.transform import Rotation as Q
    return Q.from_rotvec(Q.from_matrix(R).as_rotvec() * k).as_matrix()


def axes(c, x):
    n = B.normals(x, c.faces)
    if not hasattr(c, 'nb'):
        c.nb = np.array([c.lap[i].indices[0] if c.lap[i].nnz else i for i in range(len(x))])
    t = x[c.nb] - x
    t = B.unit(t - n * (t * n).sum(1, keepdims=True))
    return np.stack([t, np.cross(n, t), n], 2)


def put(o, v):
    o.data.vertices.foreach_set('co', np.asarray(v, np.float32).ravel())
    o.data.update()


def crop(s, box):
    """Only this part of the picture is made: (left, top, right, bottom) in pixels."""
    w, h = s.render.resolution_x, s.render.resolution_y
    r = s.render
    r.use_border = r.use_crop_to_border = True
    r.border_min_x, r.border_max_x = box[0] / w, box[2] / w
    r.border_min_y, r.border_max_y = 1 - box[3] / h, 1 - box[1] / h


def shoot(s, file, samples):
    s.cycles.samples = samples
    s.render.filepath = file
    bpy.ops.render.render(write_still=True)
