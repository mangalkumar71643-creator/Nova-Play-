"""The shovel: comes down into the heap, levers, throws the sand to the left and goes up again. FRAMES pictures make one stroke; what is
under the sand is left out of the picture."""
from kit import *
from dig import patch

W, H, FRAMES = 136., 136., 12
MID = 20., 44.                                              # the middle of the picture; the heap's middle lies at 0
# the blade's tip (x, y, z), the handle's lean to the right (degrees, 0 = upright), its lean towards the player, sand on the blade, the twist
POSES = [
    ((6, 0, 50), 24, 14, 0, 0), ((1, 0, 30), 20, 16, 0, 0), ((-2, 0, 4), 17, 18, 0, 0), ((-4, 0, -7), 19, 18, 0, 0),
    ((-6, 0, -9), 32, 16, 0, 4), ((-10, 0, -4), 47, 12, .5, 8), ((-14, 0, 8), 56, 8, 1, 4), ((-17, 0, 24), 53, 8, 1, -14),
    ((-20, 0, 38), 40, 10, .8, -46), ((-14, 0, 50), 28, 12, .15, -64), ((-4, 0, 56), 25, 13, 0, -34), ((3, 0, 55), 25, 14, 0, -10),
]


def shovel(load):
    """Tip at 0, handle along z, the blade's hollow to the player."""
    steel = Mat('steel', '#dfe8f0', .30, .5, Coat_Weight=.4, Coat_Roughness=.12)
    oc = steel.node('ShaderNodeAmbientOcclusion', samples=4, Distance=3.)
    steel.link(steel.ramp(oc.outputs['AO'], [(.15, '#5c6a78'), (.75, '#eef4fa')]).outputs[0], steel.b.inputs['Base Color'])
    g, w = polish(), wood('handle', '#c9853e', '#6a3512', .22, 2)
    red = Mat('grip', '#d8261a', .3, 0., Coat_Weight=.7).m
    P = []
    n, k = 40, 44
    top, v, f = 37., [], []
    for side in (0, 1):
        for i in range(k + 1):
            q = i / k
            z = top * q
            half = 15.2 * (1 - (1 - min(1, q / .62)) ** 2.1) ** .62 * (1 - .10 * smooth(.7, 1., q)) + .02
            for j in range(n + 1):
                x = -half + 2 * half * j / n
                dish = -5.2 * (1 - (x / 15.4) ** 2) * (1 - .35 * (1 - q)) + 2.6 * (1 - q) ** 2
                v.append((x, -dish - 3.4 + (1.3 if side else 0) + 2.2 * smooth(.9, 1, q), z))
    m = (k + 1) * (n + 1)
    for side in (0, 1):
        for i in range(k):
            for j in range(n):
                a = side * m + i * (n + 1) + j
                f.append((a, a + 1, a + n + 2, a + n + 1))
    edge = [j for j in range(n + 1)] + [i * (n + 1) + n for i in range(1, k + 1)] + [k * (n + 1) + j for j in range(n - 1, -1, -1)] + [i * (n + 1) for i in range(k - 1, 0, -1)]
    f += [(a, b, b + m, a + m) for a, b in zip(edge, edge[1:] + edge[:1])]
    P.append(tidy(mesh('blade', v, f, steel.m, True)))
    P.append(tube([(-13, 1.6, top + .2), (13, 1.6, top + .2)], [1.5, 1.5], steel.m, n=12))
    P.append(tube([(0, 2.4, top - 15), (0, 1.8, top - 2), (0, 1, top + 9)], [1.6, 3.9, 4.0], steel.m))
    P.append(lathe([(4.0, 0), (4.9, .6), (4.9, 3.4), (4.0, 4)], g, at=(0, 1, top + 7), n=40))
    P.append(tube([(0, 1, top + 6), (0, 1, top + 30), (0, 1, top + 54)], [3.3, 3.0, 3.2], w))
    P.append(lathe([(3.3, 0), (4.3, .6), (4.3, 3.4), (3.3, 4)], g, at=(0, 1, top + 51), n=40))
    a = [(0, 1, top + 53)]
    for s in (-1, 1):
        P.append(tube([(0, 1, top + 53), (6.4 * s, 1, top + 58), (8.8 * s, 1, top + 66)], [3.0, 2.5, 2.5], w))
    P.append(tube([(-9.6, 1, top + 67), (9.6, 1, top + 67)], [3.3, 3.3], red))
    if load:
        g2 = np.random.default_rng(3)
        m = sand('load')
        for i in range(70):
            x, q = g2.uniform(-1, 1), g2.uniform(0, 1)
            deep = (1 - x * x) * math.sin(math.pi * (.12 + .8 * q))
            P.append(ball((x * 11, 2.4 - 7.5 * load * deep * g2.uniform(.5, 1), 6 + 25 * q), g2.uniform(1.6, 3.8) * (.55 + .45 * load), m, seg=14, turn=tuple(g2.uniform(0, 3, 3))))
    return P


def frames():
    for i in [int(x) for x in os.environ.get('ONLY', ','.join(map(str, range(FRAMES)))).split(',')]:
        fresh()
        evening(.95, front=1.0)
        tip, lean, fore, load, twist = POSES[i]
        o = group(shovel(load))
        o.rotation_mode = 'XYZ'
        q = mathutils.Matrix.Rotation(math.radians(lean), 4, 'Y') @ mathutils.Matrix.Rotation(math.radians(fore), 4, 'X') @ mathutils.Matrix.Rotation(math.radians(twist), 4, 'Z')
        o.matrix_world = mathutils.Matrix.Translation(tip) @ q @ mathutils.Matrix.Scale(1.16, 4)
        bpy.context.view_layer.update()
        xs, ys, z, _, _ = patch(11, .25)
        hide = Mat('hide')
        h = hide.t.nodes.new('ShaderNodeHoldout')
        hide.link(h.outputs[0], hide.t.nodes['Material Output'].inputs['Surface'])
        relief(z - .5, xs, ys, hide.m)
        snap(f'shovel{i}', W, H, MID)


if __name__ == '__main__':
    run({'frames': frames})
