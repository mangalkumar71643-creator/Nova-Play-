"""The head of the machine, 412 x 336 units: a gold arch over green quilted leather and the ring the wheel turns in, with sockets for 24
bulbs (the lit bulbs are painted in pack.py).   python3 top.py [top]"""
from kit import *

W, H = 412, 336
CX, CY = 0., H / 2 - 168.                                   # the wheel's middle
HALF = [(206, 16), (252, 20), (297, 36), (335, 67), (360, 111), (373, 165), (380, 220), (386, 274), (396, 322), (402, 342)]


def arch():
    """The line of the arch from its left foot over the top to the right foot."""
    right = curve([(x - W / 2, H / 2 - y) for x, y in HALF], 40)
    left = right[::-1] * np.array([-1, 1])
    return np.vstack([left[:-1], right])


def top():
    fresh()
    g = bright(light='#ffdb70', deep='#7a3804', rough=.17)
    line = arch()                                           # it runs from left to right, so + across is outside
    prof = [(-11.5, -6), (-11.5, 3), (-10.6, 6.0), (-8.6, 7.6), (-6.4, 6.6), (-5.2, 4.4), (-4.2, 5.2), (-2.4, 9.6), (.6, 13.0), (4.0, 14.2), (7.2, 12.6), (9.4, 8.6), (10.2, 4.6), (11.4, 4.2), (12.6, 3.0), (12.9, 0), (12.9, -8)]
    sweep('arch', line, prof, g, 2.)
    balls(along(offset(line, -14.6), 5.1), 1.75, 3.2, g)
    # a thin red line in the hollow of the moulding
    sweep('line', offset(line, -5.2), [(-.9, 4.6), (0, 5.7), (.9, 4.6)], enamel('red', '#c00018', glow=.12), 2.)

    # the quilted leather: soft cushions between crossing seams, a gold stud on every crossing
    px = 3
    xs = np.linspace(-W / 2, W / 2, W * px)
    ys = np.linspace(H / 2, -H / 2, H * px)
    X, Y = np.meshgrid(xs, ys)
    a, b = 27., 31.
    u, v = X / a + (Y - CY) / b, X / a - (Y - CY) / b
    cushion = np.abs(np.sin(math.pi * u / 2 + math.pi / 2)) * np.abs(np.sin(math.pi * v / 2 + math.pi / 2))
    z = 8.5 * cushion ** .42 - 15.
    inside = Paint(W, H, px).poly([(x + W / 2, H / 2 - y) for x, y in line] + [(W, H + 8), (0, H + 8)])
    leather = Mat('leather', '#0c8f3c', .36, 0., Coat_Weight=.45, Coat_Roughness=.28, Specular_IOR_Level=.5)
    ao = leather.node('ShaderNodeAmbientOcclusion', samples=4, Distance=9.)
    rp = leather.ramp(ao.outputs['AO'], [(.25, '#011a09'), (.60, '#04602a'), (.95, '#0ea548')])
    leather.link(rp.outputs[0], leather.b.inputs['Base Color'])
    nz = leather.node('ShaderNodeTexNoise', Scale=1.6, Detail=4.)
    tc = leather.node('ShaderNodeTexCoord')
    leather.link(tc.outputs['Object'], nz.inputs['Vector'])
    bp = leather.node('ShaderNodeBump', Strength=.10, Distance=.3)
    leather.link(nz.outputs[0], bp.inputs['Height'])
    leather.link(bp.outputs[0], leather.b.inputs['Normal'])
    hole = Paint(W, H, px).circle(W / 2, 168, RING - 4)
    field(z, W, H, leather.m, name='quilt', keep=(inside.mask() > .5) & (hole.mask() < .5))
    studs = []
    for i in range(-16, 17):
        for j in range(-16, 17):
            x, y = (i + j) * a / 2 * 1., (i - j) * b / 2 + CY   # both seams meet where u and v are odd
            if (i % 2 == 0) or (j % 2 == 0):
                continue
            studs.append((x, y))
    poly = inside.mask()
    ok = [(x, y) for x, y in studs if math.hypot(x - CX, y - CY) > RING + 5 and abs(x) < W / 2 - 2 and abs(y) < H / 2 - 1 and poly[int((H / 2 - y) * px), int((x + W / 2) * px)] > .5 and np.min(np.hypot(*(line - (x, y)).T)) > 17]
    balls(ok, 2.5, -9.5, g, .7)

    # the ring of the wheel
    lathe([(HOLE - .6, -4), (HOLE - .6, 4), (HOLE + .2, 8), (HOLE + 1.8, 9.6), (HOLE + 3.4, 8.8), (HOLE + 4.6, 6.4), (HOLE + 5., 5.2)], g, (CX, CY, 0), 260)
    lathe([(HOLE + 4.4, 4.8), (HOLE + 7, 5.4), (RING - 7, 5.4), (RING - 4.6, 4.8)], enamel('ring', '#067a30', rough=.1), (CX, CY, 0), 260)
    lathe([(RING - 5., 5.2), (RING - 4.4, 7.6), (RING - 2.4, 9.8), (RING - .2, 9.4), (RING + 1.2, 6.6), (RING + 1.8, 2), (RING + 1.8, -14)], g, (CX, CY, 0), 260)
    mid = (HOLE + RING) / 2 + .1
    glass = Mat('glass', '#fff0c0', .12, 0., Coat_Weight=1.)
    glass.b.inputs['Emission Color'].default_value = (*rgb('#ffb648'), 1)
    glass.b.inputs['Emission Strength'].default_value = .55
    for i in range(24):
        x, y = polar(mid, i * 15 + 7.5)
        lathe([(5.9, 5.0), (5.7, 6.8), (4.9, 7.6), (4.2, 7.0), (4.0, 5.6)], g, (CX + x, CY + y, 0), 40)
        balls([(CX + x, CY + y)], 4.0, 5.8, glass.m, .8)
        x, y = polar(mid, i * 15)
        balls([(CX + x, CY + y)], 1.5, 5.6, g)
    stage(1.18)
    shot('top', W, H, SC, SM)


if __name__ == '__main__':
    main({'top': top})
