"""The coin in the well: gold with a black face, and on it a circle, a triangle, a square, OUT, or nothing but a star (the blank).
It is drawn in 7 positions of half a turn, so the app can flip it from any sign to any other (RingCoin.tsx).
python3 coin.py [c t s out blank]   -> coin-<sign>-<0..6>, 108 x 108 units each"""
from kit import *

SIGNS = ('c', 't', 's', 'out', 'blank')
STEPS = 7
R, T = 49., 5.2


def star(r0, r1, n=5):
    return [polar(r0 if i % 2 == 0 else r1, 180 / n * i) for i in range(2 * n)]


def coin(sign, turns):
    fresh()
    au, black = yellow('au', .17), jet('face', '#08080c', .2)
    hub = link(bpy.data.objects.new('hub', None))

    def own(o):
        o.parent = hub
        return o
    for s in (1, -1):                                       # both faces: a thick edge, a beaded rim, a black field
        own(lathe([(r, z * s) for r, z in ((R, 0.), (R, T - 1.4), (R - 1., T - .2), (R - 2.6, T + .5), (R - 4.6, T + .2), (R - 5.6, T - 1.1), (R - 6.2, T - 1.6))], au, n=200))
        own(lathe([(r, z * s) for r, z in ((R - 6., T - 1.6), (.001, T - 1.6))], black, n=160))
        own(lathe([(r, z * s) for r, z in ((R - 11.4, T - 1.6), (R - 11.2, T - .6), (R - 10.4, T - .2), (R - 9.6, T - .6), (R - 9.4, T - 1.6))], au, n=160))
    for i in range(72):                                     # the milled edge
        x, y = polar(R - .1, i * 5)
        own(solid('mill', [(x - .7, y - .7), (x + .7, y - .7), (x + .7, y + .7), (x - .7, y + .7)], -T + 1.6, T - 1.6, au, .2, 1))
    for i in range(36):
        x, y = polar(R - 7.9, i * 10)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=8, radius=.95, location=(x, y, T - 1.2))
        o = bpy.context.object
        o.data.materials.append(au)
        bpy.ops.object.shade_smooth()
        own(o)
    z = T + 1.2
    if sign in 'cts':
        pts = outline_of(sign, 23.)
        own(tube('bed', pts, 7.2, au, T - 1., .62))
        own(tube('sign', pts, 5.2, jewel(sign, .26), z + 1.4, 1.))
    elif sign == 'out':
        bed = own(text('OUT', SANS, 27, au, (0, 0, T - .4), 1.1, .9, spacing=1.08, offset=1.3))
        top = own(text('OUT', SANS, 27, jewel('out', .34), (0, 0, z + 1.2), 1., .8, spacing=1.08))
        for o in (bed, top):
            o.scale = (1.14, 1.62, 1)
    else:
        own(solid('star', star(13.5, 5.8), T - 1.6, T + 1., Mat('dull', '#a88a58', .3, 1.).m, .7, 3))
        for a in range(0, 360, 30):
            x, y = polar(26, a + 15)
            own(lathe([(.001, .8), (1., .6), (1.5, 0.)], Mat('dull2', '#a88a58', .3, 1.).m, (x, y, T - 1.6), n=20))
    stage(1.5, .12)                                          # hardly any blue: a tilted face would mirror it
    area((0, 40, 260), 90, 240000, '#fff4dc', glossy=False)
    for k in turns:
        hub.rotation_euler = (math.radians((k - 3) * 180 / STEPS), 0, 0)
        shot(f'coin-{sign}-{k}', 108, 108, SC, SM)


if __name__ == '__main__':
    SC, SM = 256 / 108, int(os.environ.get('SAMPLES', 40))
    turns = [int(x) for x in os.environ.get('TURNS', '0,1,2,3,4,5,6').split(',')]
    for n in sys.argv[1:] or SIGNS:
        coin(n, turns)
