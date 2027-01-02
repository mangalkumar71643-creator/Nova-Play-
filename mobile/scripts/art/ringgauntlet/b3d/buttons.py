"""The round button (104 x 104 units) as PLAY and as STOP, the game's name (300 x 96) and the way in to the arena behind the board.
python3 buttons.py [play stop logo hall]"""
from kit import *


def shine(name, y0, y1):
    """Gold that is lit from above: deep at the foot, a bright line in the middle, pale at the top."""
    m = Mat(name, '#ffcf5a', .2, .85)
    geo = m.node('ShaderNodeNewGeometry')
    sep = m.node('ShaderNodeSeparateXYZ')
    m.link(geo.outputs['Position'], sep.inputs[0])
    mr = m.node('ShaderNodeMapRange', From_Min=y0, From_Max=y1)
    m.link(sep.outputs['Y'], mr.inputs[0])
    rp = m.ramp(mr.outputs[0], [(.0, '#e07a00'), (.42, '#ffb81e'), (.5, '#ffe27a'), (1., '#fff6c8')])
    m.link(rp.outputs[0], m.b.inputs['Base Color'])
    m.link(rp.outputs[0], m.b.inputs['Emission Color'])
    m.b.inputs['Emission Strength'].default_value = .5
    return m.m


def play(stop=False):
    fresh()
    au, black = yellow('au', .16), jet('dome', '#0a0a0f', .14)
    lathe([(51., -2.), (51.4, 3.), (50.2, 6.4), (47.6, 8.6), (44.6, 8.2), (42.8, 5.4), (42., 3.)], au, n=220)
    lathe([(42.4, 3.), (41., 4.2), (39.6, 3.4)], black, n=200)
    lathe([(39.8, 3.), (39.2, 6.), (37.8, 7.2), (36.2, 6.4), (35.4, 3.6)], au, n=200)
    lathe([(35.8, 3.4)] + [(35.6 * math.cos(a), 3.4 + 6.5 * math.sin(a)) for a in np.linspace(0, math.pi / 2, 24)], black, n=200)
    for i in range(24):
        x, y = polar(40.9, i * 15)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=1.1, location=(x, y, 4.))
        bpy.context.object.data.materials.append(gem('s', 1.2, name='dot') if i % 2 == 0 else au)
        bpy.ops.object.shade_smooth()
    if stop:
        pts, z = outline_of('s', 15.), 9.
    else:
        q = [(-9.5, 17.), (20.5, 0.), (-9.5, -17.)]
        pts, z = [], 8.6
        for i, c in enumerate(q):                           # a play sign with round corners
            p, c, n = (np.array(q[(i + k) % 3], float) for k in (-1, 0, 1))
            a, b = c + (p - c) / np.linalg.norm(p - c) * 5.5, c + (n - c) / np.linalg.norm(n - c) * 5.5
            pts += [tuple((1 - t) ** 2 * a + 2 * t * (1 - t) * c + t * t * b) for t in np.linspace(0, 1, 9)]
        pts = pts[::-1]
    solid('bed', [(x * 1.13, y * 1.13) for x, y in pts], 4., z + 1.4, Mat('under', '#3a1c00', .3, 1.).m, 1.2, 4)
    face = jewel('out', .3) if stop else shine('sign', -17., 17.)
    solid('sign', pts, 6., z + 5., face, 2.2, 6)
    stage(1.55)
    shot('stop' if stop else 'play', 104, 104, SC, SM)


def logo():
    """RING GAUNTLET on two lines: thick gold letters on black lacquer with a gold edge."""
    fresh()
    for s, size, y, hw in (('RING', 62, 23., 200), ('GAUNTLET', 44, -24., 290)):
        face = shine('face' + s, y - 19., y + 19.)
        made = []
        for mat, off, z, d, b in ((jet('back', '#050506', .25), 3.0, 0., 2., 1.), (yellow('rim', .2), 1.9, 4., 1.2, .7), (jet('in', '#1a0e02', .3), 1.0, 6.5, .8, .3), (face, 0., 8.6, 1.4, .8)):
            made.append(text(s, SANS, size, mat, (0, y, z), d, b, spacing=1.1, offset=off))
        bpy.context.view_layer.update()
        xs = [(o.matrix_world @ mathutils.Vector(c)) for o in made for c in o.bound_box]
        x0, x1, y0, y1 = min(v.x for v in xs), max(v.x for v in xs), min(v.y for v in xs), max(v.y for v in xs)
        fx, fy = hw / (x1 - x0), 49 / (y1 - y0)
        for o in made:
            o.scale = (fx, fy, 1)
            o.location.x, o.location.y = -(x0 + x1) / 2 * fx, y + (y - (y0 + y1) / 2) * fy
    for s in (1, -1):                                       # a gold bar with a stone on each side of RING
        solid('bar', [(s * x, y) for x, y in ((112, 24.2), (138, 23.4), (138, 22.6), (112, 21.8))][::s], 2., 5., yellow('bar'), .3, 2)
        o = tube('dot', outline_of('c' if s < 0 else 's', 3.6), 1.3, jewel('c' if s < 0 else 's', .6), 5.)
        o.location.x, o.location.y = s * 144, 23
    stage(1.3)
    shot('logo', 300, 104, SC, SM)


def hall():
    """Behind the board: a dark hall of black marble with gold lines, lit warmly round the board. 420 x 910 (pack.py adds the shafts of light)."""
    fresh()
    au = yellow('au', .22)
    wall = Mat('wall', '#0e0d12', .26, .1, Coat_Weight=.6, Coat_Roughness=.1)
    nz = wall.node('ShaderNodeTexNoise', Scale=.011, Detail=9., Roughness=.62, Distortion=1.6)
    geo = wall.node('ShaderNodeNewGeometry')
    wall.link(geo.outputs['Position'], nz.inputs['Vector'])
    rp = wall.ramp(nz.outputs[0], [(.35, '#0d0c13'), (.53, '#1b1923'), (.555, '#32281a'), (.58, '#1a1822'), (.8, '#100f16')])
    wall.link(rp.outputs[0], wall.b.inputs['Base Color'])
    for c in range(-3, 4):                                   # tall panels with a fine gold edge
        for r in range(-3, 4):
            x, y = c * 84, r * 196 + (98 if c % 2 else 0)
            q = [(x - 40.6, y - 96.6), (x + 40.6, y - 96.6), (x + 40.6, y + 96.6), (x - 40.6, y + 96.6)]
            solid('p', q, -6., 0., wall.m, 2.4, 3)
            solid('i', [(x + (a - x) * .84, y + (b - y) * .93) for a, b in q], -4., 1.2, wall.m, 1.6, 3)
    solid('back', [(-260, -480), (260, -480), (260, 480), (-260, 480)], -9., -6.6, au, .1, 1)
    world((('#030304', 0.), ('#0a0908', .5), ('#4a3a28', .8), ('#a88a60', 1.)), .4)
    area((0, 620, 260), 330, 5200000, '#ffcf8a', to=(0, 130, 0), size_y=60)
    area((0, 60, 150), 210, 520000, '#ffb45a', glossy=False)
    area((0, -520, 120), 300, 900000, '#7a6aff', to=(0, -250, 0), size_y=40)
    shot('hall', 420, 910, 2., SM, view='Filmic', clear=False)


if __name__ == '__main__':
    SC, SM = float(os.environ.get('SCALE', 3.2)), int(os.environ.get('SAMPLES', 48))
    for n in sys.argv[1:] or ('play', 'stop', 'logo', 'hall'):
        {'play': play, 'stop': lambda: play(True), 'logo': logo, 'hall': hall}[n]()
