"""The pieces of the board: gold numbers, chips, round buttons, the arch behind the chip, the wooden bar, the ring of the clock, the medals
and the winner's plate.   python3 parts.py [names] [px a unit]   Seen straight from the front; one unit is one point of the 412-wide screen."""
import importlib.util
from kit import *
from lib3d import Mat, area, bpy, fresh, gold, lathe, link, mesh, rgb, shot, text, world
spec = importlib.util.spec_from_file_location('ringkit', os.path.join(HERE, '..', '..', 'ringgauntlet', 'b3d', 'kit.py'))
ring = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ring)
solid, jet, yellow = ring.solid, ring.jet, ring.yellow
SLAB, SANS = os.path.join(HERE, '..', 'AlfaSlabOne.ttf'), ring.SANS
ICONS = os.path.join(HERE, '..', '..', '..', '..', 'node_modules', '@expo', 'vector-icons', 'build', 'vendor', 'react-native-vector-icons', 'Fonts', 'MaterialCommunityIcons.ttf')
CHIPS = {1: ('#5c6b82', '#2e3747'), 5: ('#d3222a', '#7a0a10'), 10: ('#0f9a45', '#035020'), 50: ('#1d5fe0', '#0a2c80'), 100: ('#26262c', '#09090c'), 500: ('#8126c4', '#42086c')}


def studio(k=1.):
    """A dark room with a wide warm lamp above: gold gets a bright top and a deep foot."""
    world((('#120903', 0.), ('#4a2b10', .46), ('#ffd99a', .66), ('#fffaf0', 1.)), .62 * k)
    area((-60, 190, 210), 210, 620000 * k, '#fff3dc', size_y=90)
    area((140, -120, 190), 130, 150000 * k, '#ffe2b8')


def cut(w, h, r, n=12):
    """The outline of a rounded plate."""
    out = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        out += [(cx + r * math.cos(math.radians(a0 + 90 * i / n)), cy + r * math.sin(math.radians(a0 + 90 * i / n))) for i in range(n + 1)]
    return out


def torus(R, r, mat, z=0., at=(0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=180, minor_segments=20, location=(*at, z))
    o = bpy.context.object
    o.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    return o


def tone(name, stops, y0, y1, glow=.5, rough=.22):
    """A colour that runs from the foot (y0) to the top (y1) and shines a little by itself, under a clear coat."""
    m = Mat(name, '#ffffff', rough, 0., Coat_Weight=.8, Coat_Roughness=.06)
    geo, sep = m.node('ShaderNodeNewGeometry'), m.node('ShaderNodeSeparateXYZ')
    m.link(geo.outputs['Position'], sep.inputs[0])
    mr = m.node('ShaderNodeMapRange', From_Min=y0, From_Max=y1)
    m.link(sep.outputs['Y'], mr.inputs[0])
    r = m.ramp(mr.outputs[0], stops)
    m.link(r.outputs[0], m.b.inputs['Base Color'])
    m.link(r.outputs[0], m.b.inputs['Emission Color'])
    m.b.inputs['Emission Strength'].default_value = glow
    return m.m


def raised(body, size, at=(0, 0), face=None, edge='#3a1a02', k=1.):
    """A gold number standing on a dark foot."""
    text(body, SLAB, size, Mat('foot', edge, .5).m, (*at, 0.), .6 * k, .5 * k, offset=1.5 * k)
    text(body, SLAB, size, gold('rim', '#ffc64a', rough=.2, grain=0., ao=2.2), (*at, 1.6 * k), 1.2 * k, .9 * k, offset=.5 * k)
    text(body, SLAB, size, face, (*at, 3.4 * k), 1.0 * k, .5 * k, offset=-.5 * k)


def big(px):
    """2-6, 7 and 8-12 for the three large boxes."""
    for name, body, w in (('num_down', '2-6', 104), ('num_seven', '7', 60), ('num_up', '8-12', 128)):
        fresh()
        studio()
        z = 54 if name == 'num_seven' else 46
        raised(body, z, face=tone('face', [(0., '#d98d16'), (.34, '#ffc63a'), (.60, '#ffe79a'), (1., '#fffbe6')], -z * .36, z * .36))
        shot(name, w, 56, px, 64)


def small(px):
    """The numbers of the grid, one picture, cut apart when packed."""
    fresh()
    studio()
    for i, n in enumerate(range(2, 13)):
        y = 20 - 40 * (i // 6)
        raised(str(n), 29, ((i % 6 - 2.5) * 60, y), tone(f'pale{i // 6}', [(0., '#ffcf58'), (.5, '#ffeeb4'), (1., '#ffffff')], y - 10.5, y + 10.5, .55), '#04301c', .62)
    shot('num_small', 360, 80, px, 64)


def chip(face, side, body, size, dash='#f4f0e4', ink='#0c0d11'):
    """A clay chip: eight light bars on the edge, a fine ring, a pale middle with its number."""
    col, pale = Mat('clay', face, .34, 0., Coat_Weight=.5, Coat_Roughness=.12).m, Mat('pale', dash, .36, 0., Coat_Weight=.5, Coat_Roughness=.12).m
    dk = Mat('dk', side, .4).m
    lathe([(0, 2.4), (23.2, 2.4), (24, 3.1), (24.6, 4.4), (34.2, 4.4), (35.4, 4.0), (36, 2.9), (36, -3.4), (34.5, -4.4)], col, n=128)
    for i in range(8):
        a0, a1 = math.radians(45 * i - 9.5), math.radians(45 * i + 9.5)
        v, f = [], []
        for j in range(9):
            a = a0 + (a1 - a0) * j / 8
            for r, z in ((26.2, 4.62), (34.1, 4.62), (35.55, 4.15), (36.2, 2.95), (36.2, -3.4)):
                v.append((r * math.cos(a), r * math.sin(a), z))
        for j in range(8):
            f += [(j * 5 + q, j * 5 + q + 1, j * 5 + q + 6, j * 5 + q + 5) for q in range(4)]
        mesh('bar', v, f, pale, True)
    torus(25.2, .55, pale, 4.5)
    lathe([(0, 2.9), (21.4, 2.9), (22.2, 2.6), (22.6, 2.2)], pale, n=128)
    torus(22.9, .8, dk, 2.7)
    if body:
        text(body, SLAB, size, Mat('ink', ink, .6, 0., Specular_IOR_Level=.2).m, (0, -.4, 3.1), .25, .12)


def chips(px):
    for v, (a, b) in list(CHIPS.items()) + [(0, ('#1b2027', '#08090c'))]:
        fresh()
        world((('#3a3f46', 0.), ('#9aa4ac', .5), ('#ffffff', 1.)), .62)
        area((-90, 150, 210), 170, 560000, '#fffaf0')
        chip(a, b, str(v) if v else '', {1: 34, 2: 27, 3: 20}[len(str(v))])
        for o in list(bpy.context.scene.collection.objects):
            if o.type != 'LIGHT':
                o.rotation_euler = (math.radians(-16), 0, 0)
        shot(f'chip_{v}', 76, 76, px, 64)


def buttons(px):
    """again, double, undo, clear: white signs on dark green glass."""
    for name, sign, ink in (('again', chr(0xF044E), '#f4fff8'), ('double', 'x2', '#f4fff8'), ('undo', chr(0xF054D), '#f4fff8'), ('clear', chr(0xF1398), '#ff3b30')):
        fresh()
        world((('#020503', 0.), ('#0c2a1b', .5), ('#7fc9a0', .7), ('#ffffff', 1.)), .6)
        area((-40, 130, 130), 120, 210000, '#eafff3', size_y=40)
        lathe([(0, 1.2), (24.6, .6), (25.6, 1.0)], Mat('glass', '#04301f', .18, 0., Coat_Weight=1., Coat_Roughness=.04).m, n=128)
        lathe([(25.2, .4), (25.8, 2.4), (27.2, 3.3), (28.5, 2.5), (29, .2)], Mat('rim', '#0d7048', .24, .35, Coat_Weight=1., Coat_Roughness=.05).m, n=128)
        m = Mat('ink', ink, .4, 0., Emission_Color=ink, Emission_Strength=.55).m
        if name == 'double':
            text('\u00d72', SANS, 23, m, (0, 4.4, 2.), .3, .2)
        else:
            text(sign, ICONS, 27 if name != 'clear' else 26, m, (0, 5.2, 2.), .3, .15)
        text(name, os.path.join(os.path.dirname(SANS), 'Montserrat_700Bold.ttf'), 8.6, Mat('w', '#e6f6ec', .5, 0., Emission_Color='#e6f6ec', Emission_Strength=.5).m, (0, -14.2, 2.), .1, .03)
        shot(f'btn_{name}', 60, 60, px, 64)


def arch(px):
    """The golden arch the chosen chip stands in."""
    fresh()
    studio(.9)
    w, h = 84, 92

    def line(d, top=0.):
        r = w / 2 - d
        return [(r, -h / 2)] + [(r * math.cos(math.radians(a)), h / 2 - w / 2 + r * math.sin(math.radians(a)) * 1.0) for a in range(0, 181, 4)] + [(-r, -h / 2)]
    solid('back', line(3), -4, 0, Mat('velvet', '#04452a', .9, 0., Specular_IOR_Level=0.).m, .5)
    for d, t, z, m in ((1.6, 1.7, 1.5, gold('au', '#ffd060', rough=.2, grain=0., ao=3.)), (6.4, .55, .6, gold('au2', '#ffd98a', rough=.25, grain=0., ao=3.))):
        c = bpy.data.curves.new('a', 'CURVE')
        c.dimensions, c.bevel_depth, c.bevel_resolution = '3D', t, 6
        sp = c.splines.new('POLY')
        pts = line(d)
        sp.points.add(len(pts) - 1)
        for p, (x, y) in zip(sp.points, pts):
            p.co = (x, y, z, 1)
        o = link(bpy.data.objects.new('a', c))
        c.materials.append(m)
    shot('arch', w + 4, h, px, 64)


def bar(px):
    """The wooden strip between the table and the boxes."""
    from table import wood
    fresh()
    studio(.8)
    m = wood('bar', '#6a2f12', '#260c04', .018, .30, .24, False)
    solid('bar', [(-230, -15), (230, -15), (230, 15), (-230, 15)], -4, 2, m, 2.2)
    for y in (-15.4, 15.4):
        bpy.ops.mesh.primitive_cylinder_add(radius=1.15, depth=470, location=(0, y, 1.4), rotation=(0, math.pi / 2, 0))
        bpy.context.object.data.materials.append(gold('au', '#ffcf66', rough=.22, grain=0., ao=3.))
        bpy.ops.object.shade_smooth()
    shot('bar', 412, 34, px, 64, clear=False)


def clock(px):
    """The ring round the seconds that are left."""
    fresh()
    studio()
    lathe([(0, -2), (24, -2), (25.4, .4)], Mat('dark', '#220804', .9, 0., Specular_IOR_Level=0.).m, n=128)
    torus(33.0, 2.1, gold('au', '#ffc24a', rough=.2, grain=0., ao=3.), 0)
    lathe([(25.0, .2), (26.2, 1.5), (30.6, 1.5), (31.6, .2)], Mat('groove', '#3a0b06', .35).m, n=128)
    torus(25.2, .8, gold('au2', '#ffd98a', rough=.22, grain=0., ao=3.), .8)
    shot('clock', 74, 74, px, 64)


def medals(px):
    for name, a, b in (('down', '#15a046', '#04461c'), ('seven', '#1b7be0', '#062f6a'), ('up', '#e02a26', '#6d0607')):
        fresh()
        studio()
        lathe([(0, 2.6), (18, 2.0), (22.6, .2)], Mat('enamel', a, .2, 0., Coat_Weight=1., Coat_Roughness=.03).m, n=128)
        torus(24.0, 2.6, gold('au', '#ffcf5c', rough=.18, grain=0., ao=3.), 0)
        torus(20.9, .5, gold('au2', '#ffe09a', rough=.2, grain=0., ao=3.), 1.6)
        for i in range(36):
            x, y = 24.0 * math.cos(i * math.pi / 18), 24.0 * math.sin(i * math.pi / 18)
            bpy.ops.mesh.primitive_uv_sphere_add(radius=.95, segments=16, ring_count=8, location=(x, y, 2.5))
            bpy.context.object.data.materials.append(bpy.data.materials['au2'])
            bpy.ops.object.shade_smooth()
        shot(f'medal_{name}', 56, 56, px, 64)


def plate(px):
    """Behind "YOU WIN"."""
    fresh()
    studio(.95)
    w, h = 236, 92
    solid('velvet', cut(w - 6, h - 6, 16), -4, 0, Mat('velvet', '#5c0a10', .9, 0., Specular_IOR_Level=0.).m, 1.)
    for d, t, m in ((3.2, 2.5, gold('au', '#ffcf5c', rough=.18, grain=0., ao=3.)), (10.5, .6, gold('au2', '#ffe09a', rough=.22, grain=0., ao=3.))):
        c = bpy.data.curves.new('a', 'CURVE')
        c.dimensions, c.bevel_depth, c.bevel_resolution = '3D', t, 6
        pts = cut(w - 2 * d, h - 2 * d, 18 - d * .6)
        sp = c.splines.new('POLY')
        sp.points.add(len(pts) - 1)
        sp.use_cyclic_u = True
        for p, (x, y) in zip(sp.points, pts):
            p.co = (x, y, 1.2, 1)
        link(bpy.data.objects.new('a', c))
        c.materials.append(m)
    shot('plate', w + 2, h + 2, px, 64)


if __name__ == '__main__':
    names = [a for a in sys.argv[1:] if not a.replace('.', '').isdigit()] or ['big', 'small', 'chips', 'buttons', 'arch', 'bar', 'clock', 'medals', 'plate']
    px = [float(a) for a in sys.argv[1:] if a.replace('.', '').isdigit()]
    for n in names:
        globals()[n](px[0] if px else 3.2)
        print('made', n, flush=True)
