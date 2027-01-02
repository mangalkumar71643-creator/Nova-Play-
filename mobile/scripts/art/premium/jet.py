"""Sky Jet: a fighter of our own design. Metres; the nose points to +x, y is up, z to the viewer.
python3 jet.py [fly stand]   the film of the flight (a small roll, 16 pictures) and the jet on its wheels"""
from kit import *

WHITE, RED, NAVY = '#f2f5fb', '#ff3a2c', '#12204a'


def flat(pts, t, mat, at=(0, 0, 0), turn=(90, 0, 0), bevel=.06):
    """A wing: its outline lies flat, t thick."""
    o = slab(pts, -t / 2, t / 2, mat, bevel, 3)
    o.location, o.rotation_euler = at, tuple(math.radians(a) for a in turn)
    return o


def skin(name, x0, x1, bands):
    m = striped(bands, x0, x1, 'X', .22, 0., 1., name)
    return m


def jet(wheels=False, lit=0.):
    white = paint(WHITE, .22, 1., '#8893ac', .35)
    red = paint(RED, .22, 1., '#6a0c08', .3)
    navy = paint(NAVY, .25, 1.)
    dark, steel = metal('#3a3f4b', .36, '#0c0d12', .3), metal('#8d95a6', .3, '#2a2d36', .3)
    parts = []
    hull = skin('hull', -9, 9.4, [(-9, WHITE), (-6.6, WHITE), (-6.55, NAVY), (-6.2, NAVY), (-6.19, WHITE), (1.3, WHITE), (1.32, RED), (2.1, RED), (2.12, WHITE), (6.9, WHITE), (6.92, NAVY), (7.2, NAVY), (7.22, '#aab4c6'), (9.4, '#aab4c6')])
    parts.append(loft([(9.4, -.10, .03, .03, .03, 2), (8.8, -.09, .17, .16, .15, 2), (7.6, -.05, .40, .36, .32, 2), (6.0, .02, .64, .58, .48, 2.2), (4.4, .06, .84, .74, .60, 2.6),
                       (2.4, .06, 1.02, .82, .70, 3), (0, .04, 1.22, .80, .74, 3.6), (-3, .02, 1.30, .72, .70, 4), (-6, .02, 1.22, .62, .62, 4), (-8.2, .02, 1.08, .50, .52, 4)], hull, 64, 'X', fine=8))
    # the spine, the canopy
    parts.append(loft([(3.0, .70, .16, .10, .3, 2), (1.6, .78, .34, .26, .3, 2.2), (-1, .72, .36, .22, .3, 2.4), (-4.6, .58, .22, .10, .3, 2.4)], white, 32, 'X'))
    parts.append(loft([(7.1, .36, .05, .03, .2, 2), (6.4, .44, .30, .26, .2, 2), (5.2, .54, .44, .48, .3, 2), (4.0, .64, .44, .46, .3, 2), (2.7, .76, .26, .18, .3, 2)], glass('#1c2c4e', .03, 'canopy', '#3a78ff', .10), 40, 'X', fine=10))
    for x in (5.15, 4.05):
        r = loft([(x - .04, .50, .455, .50, .3, 2), (x + .04, .50, .455, .50, .3, 2)], navy, 40, 'X')
        parts.append(r)
    # the pilot
    parts.append(ball((4.75, .86, 0), .17, paint('#ffffff', .3), seg=24))
    for s in (-1, 1):
        # air intakes, with a dark mouth and a red lip
        parts.append(loft([(3.3, -.14, .44, .50, .46, 5), (2.0, -.14, .50, .56, .50, 5), (-1, -.10, .46, .50, .50, 5), (-4, -.04, .22, .30, .34, 4)], white, 40, 'X', out=0.))
        parts[-1].location.z = 1.22 * s
        o = loft([(3.34, -.14, .46, .52, .48, 5), (3.10, -.14, .475, .535, .49, 5)], red, 40, 'X', caps=False)
        o.location.z = 1.22 * s
        parts.append(o)
        o = loft([(3.36, -.14, .36, .42, .38, 5), (3.35, -.14, .36, .42, .38, 5)], paint('#05060a', .6, 0.), 40, 'X')
        o.location.z = 1.22 * s
        parts.append(o)
        # wings: delta with a clipped tip, red edge, rail with a rocket
        w = [(2.2, 1.35), (-4.9, 1.35), (-5.3, 2.4), (-4.85, 6.0), (-3.35, 6.0)]
        o = flat([(x, z * s) for x, z in w][::s], .17, white, (0, -.06, 0))
        parts.append(o)
        o = flat([(x, z * s) for x, z in [(2.34, 1.35), (1.5, 1.35), (-3.9, 6.04), (-3.25, 6.04)]][::s], .20, red, (0, -.06, 0), bevel=.05)
        parts.append(o)
        o = flat([(x, z * s) for x, z in [(-4.3, 1.5), (-5.02, 1.5), (-5.34, 2.5), (-5.0, 4.3), (-4.5, 4.3)]][::s], .22, navy, (0, -.06, 0), bevel=.04)
        parts.append(o)
        parts.append(tube([(-5.2, -.06, 6.08 * s), (-3.0, -.06, 6.08 * s)], .09, steel, 16, fine=2))
        parts.append(tube([(-5.0, -.27, 6.1 * s), (-2.6, -.27, 6.1 * s), (-2.1, -.27, 6.1 * s)], [.11, .11, .03], paint('#ffffff', .3), 18, fine=3))
        for x in (-4.9, -3.2):
            for a in (0, 90):
                parts.append(group([slab([(x - .18, .05), (x + .18, .05), (x + .02, .34), (x - .18, .34)], -.015, .015, red, .01, 1), slab([(x - .18, -.05), (x + .18, -.05), (x + .02, -.34), (x - .18, -.34)], -.015, .015, red, .01, 1)], (0, -.27, 6.1 * s), (45 + a, 0, 0)))
        # a big rocket under the wing
        parts.append(tube([(-3.2, -.62, 3.4 * s), (.4, -.62, 3.4 * s), (1.2, -.62, 3.4 * s)], [.17, .17, .03], paint('#f6f7fa', .3), 20, fine=3))
        parts.append(block(-2.2, -.62, 3.34 * s - .05, -.6, -.1, 3.34 * s + .11, white, .03))
        # tailplane, fin
        t = [(-5.9, 1.1), (-8.3, 1.1), (-9.2, 3.7), (-8.2, 3.7)]
        parts.append(flat([(x, z * s) for x, z in t][::s], .13, white, (0, .02, 0)))
        parts.append(flat([(x, z * s) for x, z in [(-7.62, 2.9), (-8.95, 2.9), (-9.24, 3.74), (-8.14, 3.74)]][::s], .15, red, (0, .02, 0), bevel=.03))
        fin = [slab([(-4.3, 0), (-7.9, 0), (-8.9, 2.75), (-7.35, 2.75)], -.075, .075, white, .05, 3), slab([(-6.68, 1.95), (-8.61, 1.95), (-8.93, 2.82), (-7.3, 2.82)], -.085, .085, red, .04, 3),
               slab([(-6.1, 1.3), (-8.37, 1.3), (-8.46, 1.55), (-6.32, 1.55)], -.083, .083, navy, .03, 2)]
        parts.append(group(fin, (0, .42, .80 * s), (22 * s, 0, 0)))
        # the engine
        c = []
        prof = [(.36, 0), (.50, .1), (.56, .5), (.50, 1.1), (.44, 1.55), (.38, 1.55), (.34, .9), (.30, .2)]
        c.append(turned([(r, h) for r, h in prof], dark, axis='Y', n=64))
        for k in range(18):
            a = 2 * math.pi * k / 18
            c.append(tube([(math.cos(a) * .575, .45, math.sin(a) * .575), (math.cos(a) * .50, 1.15, math.sin(a) * .50), (math.cos(a) * .445, 1.56, math.sin(a) * .445)], .035, steel, 6, fine=2))
        c.append(turned([(.0, .35), (.33, .35)], light('#ffb04a' if lit else '#3a2018', lit or .4), n=32))
        g = group(c, (-7.9, .0, .56 * s), (0, 0, 90))
        parts.append(g)
    parts.append(tube([(9.3, -.10, 0), (10.3, -.10, 0)], [.03, .012], steel, 8, fine=1))
    # the star on the side
    for s in (-1, 1):
        star = []
        for k in range(10):
            r, a = (.46 if k % 2 == 0 else .20), math.pi / 2 + k * math.pi / 5
            star.append((r * math.cos(a), r * math.sin(a)))
        o = slab(star, -.02, .02, paint('#ffc21a', .25, 1., glow=.2), .01, 1)
        o.location, o.rotation_euler = (-1.2, .18, 1.745 * s), (0, 0 if s > 0 else math.pi, 0)
        parts.append(o)
    if wheels:
        tyre, leg = rough('#15161b', .8, .2, 20.), metal('#c9ced8', .25)
        for x, z, r in ((5.0, 0, .36), (-2.6, 1.75, .48), (-2.6, -1.75, .48)):
            y = -2.0 + r
            parts.append(tube([(x + .1, -.5, z * .9), (x, y, z)], .09, leg, 12, fine=1))
            for dz in ((-.17, .17) if not z else (0,)):
                parts.append(turned([(r * .5, -.13), (r * .92, -.13), (r, -.07), (r, .07), (r * .92, .13), (r * .5, .13)], tyre, (x, y, z + dz), 'Z', 40))
                parts.append(turned([(0, -.10), (r * .52, -.10), (r * .52, .10), (0, .10)], leg, (x, y, z + dz), 'Z', 24))
            parts.append(slab([(x - .5, y + .5), (x + .1, y + .5), (x + .1, -.55), (x - .5, -.55)], z - .03 + (.28 if z > 0 else -.28 if z < 0 else .3), z + .03 + (.28 if z > 0 else -.28 if z < 0 else .3), white, .02, 2))
    return group([p for p in parts if p.parent is None], name='jet')


DAY = [(0., '#3f7fb8'), (.42, '#8fc4ea'), (.52, '#f4fbff'), (.62, '#9fd0f6'), (1., '#2f78d0')]


def light_up():
    sky(DAY, .62)
    sun((-.15, .85, .62), 3.6, '#fff1d8', 3.)
    sun((.9, .25, -.5), 1.3, '#ffd9a8', 12.)


def fly():
    fresh()
    light_up()
    g = jet(lit=14.)
    n = 16
    for i in range(n):
        if not wanted(f'jet-{i:02d}'):
            continue
        a = 2 * math.pi * i / n
        g.rotation_euler = (math.radians(-4 + 8 * math.sin(a)), math.radians(2.5 * math.cos(a)), math.radians(1.2 * math.sin(a + .8)))
        view(f'jet-{i:02d}', (-9.6, -3.7, 9.9, 5.1), 15, az=-27, el=13, far=46, bounces=5)


def stand():
    fresh()
    light_up()
    jet(True)
    view('jet-stand', (-9.6, -3.7, 9.9, 5.1), 15, az=-27, el=13, far=46, bounces=5)


if __name__ == '__main__':
    run({'fly': fly, 'stand': stand})
