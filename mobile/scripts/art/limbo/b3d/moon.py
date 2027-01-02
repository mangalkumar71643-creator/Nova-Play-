"""The moon the rocket stands on, with its launch pad and tower, by sunlight (moon) and with the engine's fire on it (moon-lit), and the two
planets in the sky.   python3 moon.py [moon moon-lit ringed red]"""
import cv2
from kit import *

BOX = (-396, -150, 396, 236)
PAD = 91.                                                   # the pad's radius
rnd = np.random.RandomState(11)


def fbm(shape, cell, octaves, gain=.5, seed=0):
    """Smooth noise, -1 ... 1; `cell` is the size of its largest patches in samples."""
    r, out, a = np.random.RandomState(seed), np.zeros(shape, np.float32), 1.
    for o in range(octaves):
        c = max(2., cell / 2**o)
        g = r.uniform(-1, 1, (int(shape[0] / c) + 4, int(shape[1] / c) + 4)).astype(np.float32)
        big = cv2.resize(g, None, fx=c, fy=c, interpolation=cv2.INTER_CUBIC)
        oy, ox = int(c), int(c)
        out += a * big[oy:oy + shape[0], ox:ox + shape[1]]
        a *= gain
    return out / (1 / (1 - gain) * .6)


def terrain():
    """Height over the ground plane: a round little world, hills at the back, craters of every size, flat round the pad."""
    x, z = np.linspace(-560, 560, 620), np.linspace(-980, 345, 740)
    X, Z = np.meshgrid(x, z)
    r = np.hypot(X, Z)
    away = np.clip((r - 105) / 170, 0, 1)
    away = away * away * (3 - 2 * away)
    back = np.clip((-Z - 120) / 620, 0, 1)
    ridge = 1 - np.abs(fbm(X.shape, 150, 5, .5, 3))
    Y = -r**2 / 5200 + away * (9 * fbm(X.shape, 90, 6, .5, 1) + back * (62 * ridge**2 - 18))
    spots = [(-212, 96, 62), (236, 150, 46), (-120, 208, 34), (150, -150, 50), (-300, -140, 74), (330, -60, 44), (60, 226, 30), (-330, 190, 40), (-170, -60, 26), (210, 30, 20)]
    for _ in range(330):
        a = 5.5 * rnd.pareto(1.5) + 4
        spots.append((rnd.uniform(-540, 540), rnd.uniform(-820, 330), min(a, 46)))
    for cx, cz, R in spots:
        if math.hypot(cx, cz) < PAD + R * 1.25:
            continue
        d = np.hypot(X - cx, Z - cz) / R
        d *= 1 + .07 * np.sin(5 * np.arctan2(Z - cz, X - cx) + cx)
        Y += R * np.where(d < 1, -.30 * (1 - d**2) ** .8, 0) + R * .085 * np.exp(-((d - 1.02) / .17) ** 2)
    Y += away * .8 * fbm(X.shape, 7, 3, .6, 8)
    return X, Y, Z


def dust():
    """Moon dust: blue-grey, paler on the rims, grain and small stones."""
    m = Mat('dust', '#7785a8', .95, 0., Specular_IOR_Level=.15)
    geo = m.node('ShaderNodeNewGeometry')
    a = m.node('ShaderNodeTexNoise', Scale=.022, Detail=9., Roughness=.66)
    b = m.node('ShaderNodeTexNoise', Scale=.42, Detail=6., Roughness=.7)
    v = m.node('ShaderNodeTexVoronoi', Scale=.11)
    for n in (a, b, v):
        m.link(geo.outputs['Position'], n.inputs['Vector'])
    c = m.ramp(a.outputs[0], [(.32, '#55628a'), (.5, '#7d8bb0'), (.68, '#a9b6d6')])
    p = m.ramp(geo.outputs['Pointiness'], [(.45, '#6a6f86'), (.52, '#ffffff')])
    m.link(m.mul(c.outputs[0], p.outputs[0], fac=.7), m.b.inputs['Base Color'])
    h = m.node('ShaderNodeMath', operation='MULTIPLY_ADD')
    m.link(v.outputs['Distance'], h.inputs[0])
    h.inputs[1].default_value = -.35
    m.link(b.outputs[0], h.inputs[2])
    bp = m.node('ShaderNodeBump', Strength=.6, Distance=1.8)
    m.link(h.outputs[0], bp.inputs['Height'])
    m.link(bp.outputs[0], m.b.inputs['Normal'])
    return m.m


def lamp(at, r, color, k):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=8, radius=r, location=at)
    m = Mat('lamp', color, .4)
    m.b.inputs['Emission Color'].default_value, m.b.inputs['Emission Strength'].default_value = (*rgb(color), 1), k
    bpy.context.object.data.materials.append(m.m)


def rod(a, b, r, mat):
    a, b = mathutils.Vector(a), mathutils.Vector(b)
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=r, depth=(b - a).length, location=(a + b) / 2)
    o = bpy.context.object
    o.rotation_euler = (b - a).to_track_quat('Z', 'Y').to_euler()
    o.data.materials.append(mat)
    bpy.ops.object.shade_smooth()


def pad():
    """A round steel deck: gold rim, warning stripes, a blast grate under the engine, lamps all round."""
    au = warm_gold('au', .24)
    steel, dark = Mat('deck', '#3a445f', .42, .85), Mat('dark', '#131826', .5, .7).m
    geo = steel.node('ShaderNodeNewGeometry')
    nz = steel.node('ShaderNodeTexNoise', Scale=.09, Detail=7., Roughness=.7)
    steel.link(geo.outputs['Position'], nz.inputs['Vector'])
    rr = steel.node('ShaderNodeMapRange', From_Min=.3, From_Max=.7, To_Min=.28, To_Max=.6)
    steel.link(nz.outputs[0], rr.inputs[0])
    steel.link(rr.outputs[0], steel.b.inputs['Roughness'])
    steel = steel.m
    lathe([(104, -14), (101, -3), (97, -2.4), (95, 1.2), (PAD + 1, 1.8)], dark, n=160, axis='Y')
    lathe([(PAD + 1.6, .6), (PAD + 1.6, 3.), (PAD - .6, 3.8), (PAD - 2.8, 3.)], au, n=200, axis='Y')
    lathe([(PAD - 2.6, 2.6), (74, 2.9), (73.6, 2.3), (72.6, 2.3), (72.2, 2.9), (52.4, 3.), (52., 2.3), (51., 2.3), (50.6, 3.), (30, 3.)], steel, n=200, axis='Y')
    lathe([(30, 3.), (29, 3.8), (27.4, 3.8), (26.6, 2.6)], au, n=120, axis='Y')
    lathe([(26.8, 2.2), (0, 2.2)], dark, n=80, axis='Y')
    for i in range(-5, 6):
        w = math.sqrt(26.2**2 - (i * 4.6) ** 2)
        rod((-w, 2.9, i * 4.6), (w, 2.9, i * 4.6), .8, steel)
    warn, black = Mat('warn', '#ffb300', .45, 0.).m, Mat('blk', '#0b0d14', .5, 0.).m
    n = 48
    for i in range(n):                                      # slanted stripes
        q = [(r * math.sin(a), 3.1, r * math.cos(a)) for r, a in ((76.5, 2 * math.pi * i / n), (86, 2 * math.pi * (i + .55) / n), (86, 2 * math.pi * (i + 1.05) / n), (76.5, 2 * math.pi * (i + .5) / n))]
        mesh('s', q, [(0, 1, 2, 3)], warn)
    lathe([(86.6, 3.02), (76, 3.02)], black, n=160, axis='Y')
    for i in range(20):
        a = 2 * math.pi * (i + .5) / 20
        lamp((98 * math.sin(a), 1.4, 98 * math.cos(a)), 1.9, '#4ad8ff' if i % 2 else '#ffb648', 14)
    return au, steel, dark


def tower(au, steel, dark, cx=132., cz=-58., w=13., top=196.):
    """The service tower behind the rocket, with an arm, a red beacon and floodlights."""
    iron = Mat('iron', '#5b688c', .4, .7).m
    c = [(cx + a * w, cz + b * w) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    step = 24.5
    for x, z in c:
        rod((x, -8, z), (x, top, z), 1.5, iron)
    for k in range(int(top / step) + 1):
        y = k * step
        for i in range(4):
            (x0, z0), (x1, z1) = c[i], c[(i + 1) % 4]
            rod((x0, y, z0), (x1, y, z1), .8, iron)
            if y + step <= top + 1:
                rod((x0, y, z0), (x1, y + step, z1), .6, iron)
    from lib3d import box
    for y in (top, 122.):
        b = box(cx - w - 3, y - 1.2, cx + w + 3, y + 1.6, cz - w - 3, cz + w + 3, steel, .5)
    for y0 in (126., 132.):                                 # the arm
        for s in (-4, 4):
            rod((cx - w, y0, cz + s), (62, y0, -14 + s), .9, iron)
    for t in np.linspace(0, 1, 8):
        x, z = cx - w + (62 - cx + w) * t, cz + (-14 - cz) * t
        rod((x, 126, z - 4), (x, 132, z + 4), .5, iron)
    lamp((62, 129, -14), 2.2, '#4ad8ff', 10)
    rod((cx, top, cz), (cx, top + 20, cz), .8, iron)
    lamp((cx, top + 21, cz), 2.6, '#ff2a3c', 16)
    for s in (-1, 1):
        lamp((cx + s * w, top + 3, cz + w), 2., '#ffe9b8', 14)
    lamp((cx - w, 74, cz + w), 1.5, '#ffb648', 12)


def moon(lit=False):
    fresh()
    X, Y, Z = terrain()
    rows, cols = X.shape
    o = field(np.zeros(X.shape), 1, 1, dust())
    o.data.vertices.foreach_set('co', np.stack([X, Y, Z], -1).reshape(-1, 3).astype(np.float32).ravel())
    o.data.flip_normals()
    o.data.update()
    stone = dust()
    for i in range(150):                                    # loose stones
        a, r = rnd.uniform(0, 2 * math.pi), 118 + 300 * rnd.uniform() ** 1.4
        x, z = r * math.cos(a), r * math.sin(a) * .9
        if z > 330:
            continue
        y = Y[np.searchsorted(Z[:, 0], z) - 1, np.searchsorted(X[0], x) - 1]
        s = 1.2 + 5.5 * rnd.uniform() ** 4
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=s, location=(x, y + s * .3, z), rotation=rnd.uniform(0, 6, 3))
        k = bpy.context.object
        k.scale = rnd.uniform(.7, 1.3, 3)
        k.data.vertices.foreach_set('co', (np.array([v.co for v in k.data.vertices]) * (1 + rnd.uniform(-.2, .2, (len(k.data.vertices), 1)))).ravel())
        k.data.materials.append(stone)
    tower(*pad())
    sky(k=.30)
    sun = bpy.data.lights.new('sun', 'SUN')
    sun.energy, sun.angle, sun.color = 5.2, math.radians(1.2), rgb('#eaf0ff')
    s = link(bpy.data.objects.new('sun', sun))
    s.rotation_euler = mathutils.Vector((.86, -.42, .26)).to_track_quat('-Z', 'Y').to_euler()   # from the left, a little behind us
    area((420, 260, -520), 420, 9000000, '#3f86ff', to=(0, 0, -100), glossy=False)
    if lit:
        area((0, 26, 0), 34, 760000, '#ff7a1e', to=(0, 0, 0))
        for a in range(4):
            area((46 * math.cos(a * math.pi / 2), 22, 46 * math.sin(a * math.pi / 2)), 30, 420000, '#ff8a2a', to=(300 * math.cos(a * math.pi / 2), 0, 300 * math.sin(a * math.pi / 2)), glossy=False)
    film('moon-lit' if lit else 'moon', BOX, SC, SM, view='Filmic', look='Medium High Contrast', exposure=.25)


def ball(R, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=160, ring_count=90, radius=R)
    o = bpy.context.object
    o.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    return o


def rim(m, color, k=1., blend=.35):
    """Thin air round a planet, lit from behind."""
    lw = m.node('ShaderNodeLayerWeight', Blend=blend)
    r = m.ramp(lw.outputs['Facing'], [(.45, '#000000'), (1., color)])
    m.link(r.outputs[0], m.b.inputs['Emission Color'])
    m.b.inputs['Emission Strength'].default_value = k


def ringed():
    """A gas giant in blue and violet with golden rings."""
    fresh()
    m = Mat('gas', '#3b5bd0', .75)
    tc = m.node('ShaderNodeTexCoord')
    w = m.node('ShaderNodeTexNoise', Scale=.022, Detail=6., Roughness=.56)
    m.link(tc.outputs['Object'], w.inputs['Vector'])
    sep = m.node('ShaderNodeSeparateXYZ')
    m.link(tc.outputs['Object'], sep.inputs[0])
    add = m.node('ShaderNodeMath', operation='MULTIPLY_ADD')
    m.link(w.outputs[0], add.inputs[0])
    add.inputs[1].default_value = 17.
    m.link(sep.outputs['Z'], add.inputs[2])
    b = m.node('ShaderNodeTexNoise', noise_dimensions='1D', Scale=.085, Detail=4., Roughness=.66)
    m.link(add.outputs[0], b.inputs['W'])
    c = m.ramp(b.outputs[0], [(.28, '#1b2a8c'), (.42, '#3f6bea'), (.5, '#9fc2ff'), (.58, '#6a58e6'), (.74, '#2b1f86')])
    m.link(c.outputs[0], m.b.inputs['Base Color'])
    rim(m, '#4aa8ff', .8)
    o = ball(58., m.m)
    r = Mat('rings', '#ffd9a0', .6)
    tc = r.node('ShaderNodeTexCoord')
    ln = r.node('ShaderNodeVectorMath', operation='LENGTH')
    r.link(tc.outputs['Object'], ln.inputs[0])
    n = r.node('ShaderNodeTexNoise', noise_dimensions='1D', Scale=.16, Detail=6., Roughness=.75)
    r.link(ln.outputs['Value'], n.inputs['W'])
    col = r.ramp(n.outputs[0], [(.3, '#8a5a2a'), (.5, '#ffcf8a'), (.7, '#fff2d6')])
    r.link(col.outputs[0], r.b.inputs['Base Color'])
    r.link(col.outputs[0], r.b.inputs['Emission Color'])
    r.b.inputs['Emission Strength'].default_value = .18
    a = r.ramp(n.outputs[0], [(.34, '#101010'), (.52, '#f0f0f0')])
    r.link(a.outputs[0], r.b.inputs['Alpha'])
    d = []
    for r0, r1 in ((74, 92), (95, 118)):
        k = lathe([(r0, 0), (r1, 0)], r.m, n=220, axis='Z')
        d.append(k)
    g = parent([o] + d)
    g.rotation_euler = (math.radians(-74), math.radians(20), 0)
    sky(k=.12)
    area((-420, 240, 340), 60, 6200000, '#fff2dc')
    area((400, -60, -300), 200, 2200000, '#5f7bff')
    film('ringed', (-128, -76, 128, 76), 2.4, SM, at=(0, 0, 0), eye=0, far=900)


def red():
    """A small rust-red moon with craters."""
    fresh()
    m = Mat('rust', '#c2512c', .9)
    tc = m.node('ShaderNodeTexCoord')
    a = m.node('ShaderNodeTexNoise', Scale=.07, Detail=8., Roughness=.66)
    v = m.node('ShaderNodeTexVoronoi', Scale=.075, feature='SMOOTH_F1')
    for n in (a, v):
        m.link(tc.outputs['Object'], n.inputs['Vector'])
    c = m.ramp(a.outputs[0], [(.34, '#5a1a14'), (.52, '#c2512c'), (.7, '#ffae6a')])
    m.link(c.outputs[0], m.b.inputs['Base Color'])
    h = m.ramp(v.outputs['Distance'], [(.12, '#000000'), (.34, '#ffffff'), (.42, '#b0b0b0')])
    bp = m.node('ShaderNodeBump', Strength=.8, Distance=3.)
    m.link(h.outputs[0], bp.inputs['Height'])
    m.link(bp.outputs[0], m.b.inputs['Normal'])
    rim(m, '#ff7a3c', .5)
    ball(30., m.m)
    sky(k=.1)
    area((-420, 240, 300), 50, 6600000, '#fff0dc')
    film('red', (-33, -33, 33, 33), 2.8, SM, at=(0, 0, 0), eye=0, far=900)


if __name__ == '__main__':
    SC, SM = float(os.environ.get('SCALE', 2.)), int(os.environ.get('SAMPLES', 64))
    for n in sys.argv[1:] or ('moon', 'moon-lit', 'ringed', 'red'):
        rnd = np.random.RandomState(11)
        {'moon': moon, 'moon-lit': lambda: moon(True), 'ringed': ringed, 'red': red}[n]()
