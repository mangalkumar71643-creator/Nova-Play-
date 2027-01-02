"""Night Racer: a sports car of our own design, seen from behind. Metres; x to the right, y up, its tail to the viewer (+z).
python3 car.py [drive]   16 pictures: it leans and shakes a little; the wheels turn"""
from kit import *

BODY = '#ffb400'


def rim(x, y, z, r, turn):
    """A wheel: tyre, rim with ten spokes, brake disc with a red clamp."""
    tyre, alloy, disc = rough('#101116', .75, .25, 30.), metal('#c8cdd8', .2, '#2a2c33', .05), metal('#7c818c', .35)
    c = [turned([(r * .66, -.15), (r * .9, -.155), (r * .98, -.12), (r, -.06), (r, .06), (r * .98, .12), (r * .9, .155), (r * .66, .15), (r * .64, 0)], tyre, axis='X', n=72)]
    for k in range(4):                                     # grooves round the tyre
        c.append(ring(r * .995, .009, paint('#050507', .8, 0.), (-.09 + .06 * k, 0, 0), 'X', 60))
    c.append(turned([(r * .58, -.13), (r * .68, -.14), (r * .68, .14), (r * .58, .13)], alloy, axis='X', n=60))
    for k in range(10):
        a = 2 * math.pi * k / 10
        c.append(tube([(.10 * (1 if x > 0 else -1), 0, 0), (.12 * (1 if x > 0 else -1), math.cos(a) * r * .62, math.sin(a) * r * .62)], .018, alloy, 8, fine=1))
    c.append(turned([(0, -.02), (r * .5, -.02), (r * .5, .02), (0, .02)], disc, axis='X', n=40))
    g = group(c, (x, y, z), (turn, 0, 0))
    return g


def car(turn=0.):
    coat = Mat('coat', BODY, .2, .35, Coat_Weight=1., Coat_Roughness=.02)
    n = coat.node('ShaderNodeAmbientOcclusion', samples=4, Distance=.12)
    coat.link(coat.ramp(n.outputs['AO'], [(.2, '#5a2600'), (.75, BODY)]).outputs[0], coat.b.inputs['Base Color'])
    coat = coat.m
    black, carbon, steel = paint('#0b0c11', .18, 1.), paint('#15171f', .42, .6), metal('#b9c0cc', .2)
    red, hot, white = light('#ff0a1e', 2.3), light('#ff8a2a', 2.6), light('#eaf6ff', 6.)
    P = []
    # the body: round hips over the wheels, a waist between
    P.append(loft([(2.24, .66, .80, .12, .20, 5), (2.16, .66, .90, .20, .26, 5), (1.9, .64, .97, .27, .30, 4.6), (1.35, .62, 1.01, .31, .34, 4.2), (.7, .58, .95, .28, .34, 4.2), (-.3, .56, .92, .24, .33, 4.2),
                   (-1.3, .55, 1.0, .25, .33, 4.2), (-1.9, .50, .95, .17, .28, 4.2), (-2.3, .44, .70, .08, .2, 4)], coat, 96, 'Z', fine=8))
    for s in (-1, 1):                                       # hips
        P.append(loft([(2.05, .74, .10, .10, .2, 2.4), (1.7, .80, .21, .17, .3, 2.4), (1.3, .80, .25, .21, .3, 2.4), (.75, .74, .19, .17, .3, 2.4), (.2, .68, .07, .07, .2, 2.4)], coat, 32, 'Z'))
        P[-1].location.x = .78 * s
        P.append(loft([(-.8, .66, .07, .07, .2, 2.4), (-1.3, .72, .20, .15, .3, 2.4), (-1.9, .60, .12, .10, .3, 2.4)], coat, 32, 'Z'))
        P[-1].location.x = .78 * s
        # side intake
        P.append(block(.90 * s - .05, .46, .55, .90 * s + .05, .74, 1.0, black, .03))
        # mirrors
        P.append(group([ball((0, 0, 0), (.11, .07, .08), coat, seg=24), tube([(-.07 * s, -.03, 0), (-.20 * s, -.09, .02)], .018, black, 8, fine=1)], (.98 * s, .98, -.55)))
    # cabin: glass with a coloured roof
    P.append(loft([(1.60, .86, .48, .02, .1, 2.8), (1.2, .88, .60, .17, .1, 3.), (.7, .88, .68, .31, .1, 3.), (.15, .88, .70, .385, .1, 3.), (-.35, .88, .68, .36, .1, 3.), (-.9, .84, .64, .16, .1, 3.), (-1.35, .78, .5, .02, .1, 3.)], glass('#0a0d18', .03), 64, 'Z', fine=8))
    P.append(loft([(.72, 1.20, .50, .012, .03, 3.), (.45, 1.24, .545, .022, .03, 3.), (.1, 1.258, .55, .022, .03, 3.), (-.3, 1.235, .535, .022, .03, 3.), (-.42, 1.21, .50, .014, .03, 3.)], coat, 40, 'Z'))
    for s in (-1, 1):                                       # pillars behind the doors
        P.append(tube([(.56 * s, 1.20, .5), (.66 * s, 1.04, 1.0), (.66 * s, .90, 1.55)], [.05, .065, .05], coat, 14))
    # louvres over the engine
    for k in range(5):
        z, y = 1.02 + .15 * k, 1.085 - .035 * k - .007 * k * k
        P.append(block(-.44 + .018 * k, y, z, .44 - .018 * k, y + .022, z + .10, black, .008))
    # the wing
    w = [loft([(-.98, 0, .18, .022, .012, 2.4), (-.5, .03, .20, .026, .014, 2.4), (.5, .03, .20, .026, .014, 2.4), (.98, 0, .18, .022, .012, 2.4)], carbon, 30, 'X')]
    for s in (-1, 1):
        w.append(slab([(-.24, -.09), (.20, -.09), (.22, .07), (-.10, .10), (-.22, .03)], .975 * s - .012, .975 * s + .012, coat, .008, 2))
        w[-1].rotation_euler = (0, math.radians(90), 0)
        w[-1].location = (0, 0, 0)
    P.append(group(w, (0, 1.22, 2.02), (-8, 0, 0)))
    for s in (-1, 1):
        P.append(tube([(.46 * s, .88, 1.85), (.47 * s, 1.06, 1.93), (.47 * s, 1.20, 2.0)], .024, black, 10, fine=2))
    P.append(block(-.60, 1.208, 2.19, .60, 1.222, 2.20, red, .0))
    # the tail: black panel, bar of light with four rings
    P.append(slab(rounded(-.84, .60, .84, .82, .08), 2.20, 2.262, black, .03, 3))
    P.append(slab(rounded(-.79, .745, .79, .775, .012), 2.262, 2.276, red, .004, 1))
    for s in (-1, 1):
        for x in (.66, .44):
            P.append(ring(.062, .0125, red, (x * s, .688, 2.268), 'Z', 48))
            P.append(ball((x * s, .688, 2.262), (.022, .022, .01), light('#ff3a2a', 2.4), seg=16))
    P.append(slab(rounded(-.25, .615, .25, .725, .02), 2.262, 2.27, paint('#f4f6fa', .35), .004, 1))
    P.append(text('NOVA 7', BOLD, .105, paint('#12141c', .4, 0.), (0, .668, 2.272), .002, .0005, spacing=1.06))
    # bumper, diffuser with fins, exhausts
    P.append(slab(rounded(-.88, .26, .88, .55, .09), 2.12, 2.236, coat, .05, 3))
    P.append(slab([(-.62, .18), (.62, .18), (.55, .44), (-.55, .44)], 2.16, 2.256, carbon, .02, 2))
    for k in range(-3, 4):
        P.append(block(.155 * k - .009, .13, 1.85, .155 * k + .009, .33, 2.30, black, .005, 1))
    for s in (-1, 1):
        P.append(turned([(.050, 0), (.078, 0), (.082, .02), (.078, .12), (.052, .12), (.048, .03)], steel, (.115 * s, .485, 2.19), 'Z', 48))
        P.append(turned([(0, 0), (.05, 0)], hot, (.115 * s, .485, 2.225), 'Z', 32))
        P.append(slab(rounded(.735 * s - .10, .33, .735 * s + .10, .395, .02), 2.226, 2.25, black, .006, 1))
        P.append(block(.735 * s - .075, .352, 2.245, .735 * s + .075, .368, 2.258, red, .0))
    # light under the car
    P.append(block(-.80, .165, -1.6, .80, .172, 1.9, light('#22e6ff', 7.), .0))
    still = [p for p in P if p.parent is None]
    wheels = [rim(x, .345, z, .345, turn) for x in (-.90, .90) for z in (1.35, -1.35)]
    return group(still, name='body'), wheels


CITY = [(0., '#0c0718'), (.38, '#2b1150'), (.49, '#ff4fb4'), (.53, '#8ad8ff'), (.62, '#2a2470'), (.80, '#0e1238'), (1., '#26306e')]


def light_up():
    sky(CITY, .8)
    area((-2.2, 3.4, 5.2), 2.2, 330, '#fff3dc', to=(0, .7, 1.5))
    area((2.9, 2.4, 4.6), 1.5, 190, '#fff0e0', to=(0, .6, 1.5))
    area((0, 4.2, -3.5), 2.4, 260, '#7fb0ff', to=(0, .9, 0))
    area((-4.0, 1.2, -1.0), 1.2, 120, '#ff3fa8', to=(0, .6, 0))
    area((4.0, 1.2, -1.0), 1.2, 120, '#2fd8ff', to=(0, .6, 0))


def drive():
    n = 12
    for i in range(n):
        if not wanted(f'car-{i:02d}'):
            continue
        fresh()
        light_up()
        t = 2 * math.pi * i / n
        b, _ = car(turn=-36. * i / n)
        b.rotation_euler = (math.radians(.35 * math.sin(2 * t)), 0, math.radians(.55 * math.sin(t)))
        b.location = (0, .008 * math.sin(3 * t), 0)
        view(f'car-{i:02d}', (-1.22, -.06, 1.22, 1.52), 130, az=0, el=8.5, far=7.5, at=(0, 0, 1.6), bounces=5)


if __name__ == '__main__':
    run({'drive': drive})
