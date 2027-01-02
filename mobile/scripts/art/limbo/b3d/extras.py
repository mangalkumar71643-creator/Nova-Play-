"""The game's name, the round button, the green BET button and the coins.   python3 extras.py [logo round bet coins digits]"""
import importlib.util
from kit import *
from lib3d import shot
spec = importlib.util.spec_from_file_location('ringkit', os.path.join(HERE, '..', '..', 'ringgauntlet', 'b3d', 'kit.py'))
ring = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ring)
solid, yellow, stage = ring.solid, ring.yellow, ring.stage


def calm(k=1.25):
    """The same room as `stage` without its small side light, whose reflection would stand beside the sign on a button."""
    ring.world((('#020203', 0.), ('#080706', .54), ('#6a5030', .70), ('#fff0d2', 1.)), .5 * k)
    area((-20, 230, 220), 260, 900000 * k, '#ffe9c8', size_y=46)
    area((0, -230, 190), 230, 230000 * k, '#9db6ff', size_y=50)


def tone(name, stops, y0, y1, rough=.16, k=.5, metal=0.):
    """A colour that runs from the foot (y0) to the top (y1) and shines a little by itself."""
    m = Mat(name, '#ffffff', rough, metal, Coat_Weight=1., Coat_Roughness=.03)
    geo = m.node('ShaderNodeNewGeometry')
    sep = m.node('ShaderNodeSeparateXYZ')
    m.link(geo.outputs['Position'], sep.inputs[0])
    mr = m.node('ShaderNodeMapRange', From_Min=y0, From_Max=y1)
    m.link(sep.outputs['Y'], mr.inputs[0])
    rp = m.ramp(mr.outputs[0], stops)
    m.link(rp.outputs[0], m.b.inputs['Base Color'])
    m.link(rp.outputs[0], m.b.inputs['Emission Color'])
    m.b.inputs['Emission Strength'].default_value = k
    return m.m


def capsule(w, h, r=None, n=28):
    """The outline of a pill w x h."""
    r = r or h / 2
    out = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        out += [(cx + r * math.cos(math.radians(a0 + 90 * i / n)), cy + r * math.sin(math.radians(a0 + 90 * i / n))) for i in range(n + 1)]
    return out


def dome(w, h, z0, rise, mat, steps=18, edge=.0):
    """A pill-shaped cushion of glass."""
    v, f, rows = [], [], []
    for i in range(steps + 1):
        a = math.pi / 2 * i / steps
        d = h / 2 * (1 - math.cos(a)) * .98
        rows.append([(x, y, z0 + rise * math.sin(a)) for x, y in capsule(w - 2 * d, h - 2 * d)])
    n = len(rows[0])
    for r in rows:
        v += r
    for i in range(steps):
        for j in range(n):
            f.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    f.append(tuple(range(steps * n, steps * n + n)))
    return mesh('dome', v, f, mat, True)


def logo():
    """LIMBO in ice and gold; a golden planet ring goes round the O."""
    fresh()
    ice = tone('ice', [(0., '#0b4fd0'), (.40, '#22a6ff'), (.52, '#b9f0ff'), (1., '#ffffff')], -22., 22., k=.55)
    made = []
    for mat, off, z, d, b in ((ring.jet('back', '#04060f', .25), 3.2, 0., 2., 1.), (yellow('rim', .2), 2.1, 4., 1.2, .7), (ring.jet('in', '#04122e', .3), 1.1, 6.5, .8, .3), (ice, 0., 8.6, 1.6, .9)):
        made.append(text('LIMBO', SANS, 62, mat, (0, 0, z), d, b, spacing=1.06, offset=off))
    bpy.context.view_layer.update()
    xs = [(o.matrix_world @ mathutils.Vector(c)) for o in made for c in o.bound_box]
    x0, x1, y0, y1 = min(v.x for v in xs), max(v.x for v in xs), min(v.y for v in xs), max(v.y for v in xs)
    fx, fy = 226 / (x1 - x0), 56 / (y1 - y0)
    for o in made:
        o.scale = (fx, fy, 1)
        o.location.x, o.location.y = -(x0 + x1) / 2 * fx, -(y0 + y1) / 2 * fy
    cx = 113 - 29.5                                          # the middle of the O
    for R, t in ((44, 1.9), (49.5, .8)):
        bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=t, major_segments=160, minor_segments=16, location=(cx, 0, 9))
        o = bpy.context.object
        o.scale = (1, 1, 1)
        o.rotation_euler = (math.radians(-73), math.radians(20), 0)
        o.data.materials.append(yellow('ring', .18))
        bpy.ops.object.shade_smooth()
    stage(1.25)
    shot('logo', 288, 84, 3.2, SM)


def round_():
    """A round button of deep blue glass in a gold rim (64 x 64); the app draws the sign on it."""
    fresh()
    au = yellow('au', .16)
    lathe([(30.6, -2.), (31., 2.), (30., 4.6), (28., 5.8), (26.2, 5.2), (25.4, 3.)], au, n=200)
    lathe([(25.8, 2.6), (24.8, 3.6), (23.8, 2.8)], ring.jet('gap', '#03060f', .2), n=160)
    g = tone('blue', [(0., '#1f63ff'), (.45, '#123a9e'), (1., '#0a1f5c')], -24., 24., .1, .5)
    lathe([(24.2, 2.)] + [(24. * math.cos(a), 2. + 7. * math.sin(a)) for a in np.linspace(0, math.pi / 2, 28)], g, n=180)
    calm(1.25)
    shot('round', 64, 64, 3.2, SM)


def bet():
    """The long green button, 264 x 72: emerald glass in a gold rim. The app stretches only its middle."""
    fresh()
    au = yellow('au', .16)
    W, H = 256., 64.
    prof = [(0., -2.), (-.4, 2.), (.7, 4.8), (2.6, 6.), (4.4, 5.2), (5.2, 3.)]
    v, f = [], []
    for d, z in prof:
        v += [(x, y, z) for x, y in capsule(W - 2 * d, H - 2 * d)]
    n = len(capsule(W, H))
    for i in range(len(prof) - 1):
        for j in range(n):
            f.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    mesh('rim', v, f, au, True)
    solid('bed', capsule(W - 9, H - 9), 0., 3., ring.jet('gap', '#021006', .2), .4, 2)
    g = tone('green', [(0., '#37e03a'), (.30, '#14a81e'), (.62, '#0a7a1a'), (1., '#1fb52c')], -26., 26., .1, .62)
    dome(W - 14, H - 14, 2., 9., g)
    calm(1.25)
    shot('bet', 264, 72, 3., SM)


def coins():
    """Three small piles of gold coins."""
    fresh()
    au = warm_gold('au', .2)
    rnd = np.random.RandomState(4)
    for x, z, n in ((-9.5, -2., 4), (9.5, -4., 6), (1., 9., 3)):
        for i in range(n):
            a, b = rnd.uniform(-.5, .5, 2)
            o = lathe([(0, 2.6), (6.2, 2.6), (6.8, 3.1), (8.0, 3.2), (8.5, 2.7), (8.5, .5), (8.0, 0), (0, 0)], au, at=(x + a, -13 + i * 3.35, z + b), n=72, axis='Y')
    sky(k=.9)
    area((-60, 120, 130), 70, 260000, '#ffe9bd')
    area((90, 40, 60), 60, 90000, '#ffb45a')
    film('coins', (-21, -19, 21, 17), 3.4, SM, at=(0, 0, 0), eye=130, far=260)


GLYPHS = '0123456789.,x'
CELL, TALL = 50, 78                                          # every sign stands in the middle of a cell of this size


def digits():
    """The signs of the big number in one row: ice while it climbs, emerald for a win, ruby for a loss."""
    looks = {'num-ice': [(0., '#1566e8'), (.42, '#4bb8ff'), (.55, '#d9f6ff'), (1., '#ffffff')],
             'num-win': [(0., '#04913f'), (.42, '#17d367'), (.55, '#b6ffca'), (1., '#f4fff0')],
             'num-lose': [(0., '#9c0016'), (.42, '#f2203a'), (.55, '#ffb3a8'), (1., '#fff1ea')]}
    for name, stops in looks.items():
        fresh()
        face = tone('face', stops, -25., 25., k=.6)
        back, rim = ring.jet('back', '#03050d', .25), yellow('rim', .2)
        for i, c in enumerate(GLYPHS):
            x = (i - (len(GLYPHS) - 1) / 2) * CELL
            made = [text(c, SANS, 62 if c != 'x' else 60, m, (x, 0, z), d, b, offset=off) for m, off, z, d, b in ((back, 2.5, 0., 2., .9), (rim, 1.5, 4., 1.2, .6), (face, 0., 6.6, 1.6, .9))]
            bpy.context.view_layer.update()
            box = [(o.matrix_world @ mathutils.Vector(k)).x for o in made for k in o.bound_box]
            w = max(box) - min(box)
            for o in made:                                   # the middle of the cell, never wider than it
                k = min(1., (CELL - 1.) / w)
                o.scale.x *= k
                o.location.x = x + (o.location.x - (max(box) + min(box)) / 2) * k
        for o in bpy.context.scene.objects:                  # all on one line: the foot of the 0 is the foot of every sign
            if o.type in ('FONT', 'MESH'):
                o.location.y -= 0
        stage(1.25)
        shot(name, CELL * len(GLYPHS), TALL, 2.5, SM)


if __name__ == '__main__':
    SM = int(os.environ.get('SAMPLES', 64))
    for n in sys.argv[1:] or ('logo', 'round', 'bet', 'coins', 'digits'):
        {'logo': logo, 'round': round_, 'bet': bet, 'coins': coins, 'digits': digits}[n]()
