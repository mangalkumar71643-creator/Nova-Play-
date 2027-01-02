"""Cosmonaut: a space walker with a jet pack. Decimetres; he faces the viewer (+z), y is up, his left hand at +x.
python3 astronaut.py [fly stand]   16 pictures of the flight (he turns a little from side to side), and standing on the moon"""
from kit import *

SUIT = '#eef1f7'


def joint(points, radii, mat, band, rings=(), **k):
    """A limb of the suit with rubber rings at its joints."""
    out = [tube(points, radii, mat, 30, **k)]
    for at, r, d in rings:
        o = ring(r, .22, band, axis='Y', n=40)
        o.location, o.rotation_euler = at, V(d).to_track_quat('Y', 'Z').to_euler()
        out.append(o)
    return out


def man(pose, flame=0.):
    cloth = paint(SUIT, .58, .15, '#7c88a8', 1.1, name='cloth')
    red, blue, dark = paint('#ff4b2b', .32, .8, '#7a1206', .5), paint('#2b6cff', .3, .9, '#0a1f6a', .5), paint('#20242f', .4, .6)
    metal_, brass = metal('#c6cede', .22, '#3a4050', .5), golden(.2, .4)
    grey = rough('#8f98ab', .6, .25, 4., '#2c3140', .6)
    P = []
    # trunk: a round, full suit
    P.append(loft([(-3.3, .0, 2.0, 1.6, 1.6, 2.3), (-2.4, .05, 2.45, 1.95, 1.9, 2.4), (-.8, .1, 2.45, 2.0, 1.95, 2.4), (1.0, .1, 2.75, 2.15, 2.0, 2.5), (2.4, .05, 2.65, 2.0, 1.9, 2.4), (3.3, 0, 1.9, 1.6, 1.6, 2.2)], cloth, 64, 'Y', fine=8))
    P.append(ring(2.42, .24, red, (0, -1.7, .03), 'Y', 80, 1.))
    P[-1].scale = (1.02, 1, .82)
    P.append(ring(1.78, .26, metal_, (0, 3.35, 0), 'Y', 80))
    # chest box with lamps and a dial, hoses
    P.append(slab(rounded(-1.15, -.35, 1.15, 1.25, .25), 1.75, 2.75, paint('#dfe4ee', .3, .8, '#6a7388', .4), .14, 4))
    P.append(slab(rounded(-.95, .62, .1, 1.08, .1), 2.75, 2.82, light('#36e0ff', 2.2), .02, 2))
    for i, c in enumerate(('#ff3b30', '#ffc21a', '#4be06a')):
        P.append(ball((.38 + .28 * i, .85, 2.78), .10, light(c, 3.), seg=16))
    P.append(turned([(0, .12), (.30, .12), (.34, .08), (.34, 0)], dark, (-.55, .12, 2.74), 'Z', 32))
    P.append(tube([(-.55, .12, 2.9), (-.38, .28, 2.9)], .03, light('#ff5a3a', 3.), 6, fine=1))
    for i in range(3):
        P.append(block(.15 + .32 * i, -.05, 2.72, .36 + .32 * i, .28, 2.84, (red, blue, brass)[i], .03))
    for s in (-1, 1):
        P.append(tube([(.85 * s, -.2, 2.5), (1.5 * s, -.9, 2.7), (2.2 * s, -.4, 1.9), (2.4 * s, .8, .6), (2.1 * s, 1.5, -1.2)], .17, grey, 12))
    # helmet: white shell, golden visor, lamps, ear pieces
    hy = 5.35
    P.append(ball((0, hy, -.12), (2.55, 2.45, 2.45), paint('#f6f8fc', .16, 1., '#8a94aa', .5), seg=72))
    vis = Mat('visor', '#ffb23a', .05, 1., Coat_Weight=1., Coat_Roughness=.01)
    vis.link(vis.ramp(vis.node('ShaderNodeLayerWeight', Blend=.35).outputs['Facing'], [(.0, '#ff9a1e'), (.55, '#c2520a'), (1., '#3a1204')]).outputs[0], vis.b.inputs['Base Color'])
    o = ball((0, hy - .05, .52), (2.24, 1.95, 2.06), vis.m, seg=72)
    P.append(o)
    rimpts = [(2.16 * math.cos(a), hy - .08 + 1.82 * math.sin(a), .52 + .95 * math.cos(a) ** 2 * 0 + .74 * (1 - abs(math.cos(a)) ** 2.2)) for a in np.linspace(0, 2 * math.pi, 49)]
    P.append(tube(rimpts, .17, metal_, 12, fine=2, caps=False))
    for s in (-1, 1):
        P.append(turned([(0, .42), (.5, .42), (.62, .3), (.62, 0)], red, (2.4 * s, hy + .1, -.1), 'X', 40))
        P[-1].rotation_euler = (0, 0, -math.pi / 2 * s)
        P.append(tube([(1.55 * s, hy + 1.75, .9), (1.6 * s, hy + 1.85, 1.35)], .30, dark, 20, fine=1))
        P.append(ball((1.61 * s, hy + 1.87, 1.5), (.24, .24, .1), light('#eaf7ff', 9.), seg=20))
    P.append(tube([(-2.2, hy + 1.3, -.8), (-2.5, hy + 3.0, -.9)], [.09, .05], metal_, 10, fine=1))
    P.append(ball((-2.5, hy + 3.1, -.9), .16, light('#ff4030', 6.), seg=16))
    # jet pack
    P.append(slab(rounded(-2.1, -2.6, 2.1, 3.3, .6), -3.9, -1.7, paint('#d3d9e6', .28, .9, '#4a5368', .5), .3, 5))
    P.append(slab(rounded(-1.6, .9, 1.6, 2.9, .4), -4.15, -3.85, blue, .1, 4))
    for s in (-1, 1):
        P.append(tube([(2.75 * s, 2.9, -2.7), (2.75 * s, -1.4, -2.7)], .82, red, 40, fine=4))
        for y in (2.2, -.7):
            P.append(ring(.84, .10, metal_, (2.75 * s, y, -2.7), 'Y', 48))
        P.append(turned([(.42, 0), (.55, -.15), (.72, -1.0), (.86, -1.75), (.78, -1.75), (.5, -.6), (0, -.4)], metal('#6b7180', .3, '#14161c', .4), (2.75 * s, -1.75, -2.7), 'Y', 48))
        P.append(turned([(0, 0), (.66, 0)], light('#8fe4ff' if flame else '#1a2230', flame or .3), (2.75 * s, -3.1, -2.7), 'Y', 32))
        P.append(tube([(2.0 * s, 1.9, 1.3), (2.3 * s, 3.0, .2), (1.7 * s, 2.6, -1.8)], .22, dark, 12, squash=(1., .5)))
    # the star on his arm, stripes
    for name, sh, el, ha, hd in (('l', *pose['arm_l']), ('r', *pose['arm_r'])):
        s = 1 if name == 'l' else -1
        P += joint([sh, tuple((np.array(sh) + el) / 2), el, tuple((np.array(el) + ha) / 2), ha], [1.18, 1.14, 1.02, .98, .82], cloth, grey,
                   [(tuple(np.array(sh) * .45 + np.array(el) * .55), 1.13, np.array(el) - sh), (tuple(np.array(el) * .35 + np.array(ha) * .65), .93, np.array(ha) - el)])
        d = (np.array(ha) - el) / np.linalg.norm(np.array(ha) - el)
        o = turned([(.80, 0), (.98, .05), (.98, .42), (.80, .46)], red, axis='Y', n=40)
        o.location, o.rotation_euler = tuple(np.array(ha) - d * .25), V(d).to_track_quat('Y', 'Z').to_euler()
        P.append(o)
        # the glove: a mitten of four fingers and a thumb
        hd = np.array(hd, float)
        hd /= np.linalg.norm(hd)
        c = np.array(ha) + d * .75
        side = np.cross(hd, d)
        side /= np.linalg.norm(side) + 1e-9
        P.append(ball(tuple(c), (.86, .80, .80), grey, seg=32))
        for k in range(4):
            b = c + side * (.55 - .37 * k) + d * .35
            P.append(tube([tuple(b), tuple(b + d * .55 + hd * .20), tuple(b + d * .62 + hd * .72), tuple(b + d * .18 + hd * .98)], [.27, .27, .25, .21], grey, 14))
        P.append(tube([tuple(c + side * .6), tuple(c + side * .95 + d * .35 + hd * .4), tuple(c + side * .55 + d * .6 + hd * .95)], [.29, .28, .22], grey, 14))
    for name, hip, kn, an, toe in (('l', *pose['leg_l']), ('r', *pose['leg_r'])):
        hip, kn, an, toe = (np.array(v, float) for v in (hip, kn, an, toe))
        P += joint([tuple(hip), tuple((hip + kn) / 2), tuple(kn), tuple((kn + an) / 2), tuple(an)], [1.42, 1.38, 1.22, 1.18, 1.05], cloth, grey, [(tuple(hip * .25 + kn * .75), 1.26, kn - hip), (tuple(kn * .7 + an * .3), 1.22, an - kn)])
        d = (an - kn) / np.linalg.norm(an - kn)
        o = turned([(1.0, 0), (1.2, .06), (1.2, .5), (1.02, .56)], blue, axis='Y', n=40)
        o.location, o.rotation_euler = tuple(an - d * .55), V(d).to_track_quat('Y', 'Z').to_euler()
        P.append(o)
        toe /= np.linalg.norm(toe)
        sole = an + d * .9
        P.append(tube([tuple(an - d * .1), tuple(an + d * .5)], [1.05, 1.12], grey, 24, fine=2))
        P.append(tube([tuple(sole - toe * .55), tuple(sole + toe * .5), tuple(sole + toe * 1.55)], [1.02, 1.08, .88], paint('#e9edf5', .34, .8, '#7a849a', .5), 28, squash=(1., .84), up=tuple(d)))
        P.append(tube([tuple(sole + d * .62 - toe * .75), tuple(sole + d * .66 + toe * .5), tuple(sole + d * .60 + toe * 1.75)], [.98, 1.04, .84], dark, 28, squash=(1.03, .42), up=tuple(d)))
    return group([p for p in P if p.parent is None], name='man')


# sh, el, ha = shoulder, elbow, wrist; then the way the palm faces. hip, knee, ankle; then the way the toes point
FLY = dict(arm_r=((-2.55, 2.3, 0), (-4.3, 4.3, .6), (-3.9, 7.5, 1.2), (.1, .2, 1)), arm_l=((2.55, 2.1, 0), (4.5, .4, .3), (4.9, -2.3, 1.3), (-.4, -.2, 1)),
           leg_r=((-1.25, -3.1, 0), (-1.75, -6.3, 1.5), (-1.9, -9.0, -.6), (-.1, -.75, .65)), leg_l=((1.25, -3.1, 0), (1.85, -6.6, .7), (2.1, -9.5, -1.3), (.1, -.8, .6)))
STAND = dict(arm_r=((-2.55, 2.2, 0), (-4.3, .5, .3), (-4.5, -2.0, 1.2), (.4, -.2, 1)), arm_l=((2.55, 2.3, 0), (4.6, 3.2, .5), (5.0, 6.0, 1.1), (-.1, .2, 1)),
             leg_r=((-1.25, -3.1, 0), (-1.75, -6.3, .55), (-1.95, -9.3, 0), (-.22, 0, 1)), leg_l=((1.25, -3.1, 0), (1.75, -6.3, .55), (1.95, -9.3, 0), (.22, 0, 1)))
SPACE = [(0., '#03040c'), (.40, '#0a1030'), (.52, '#3f6fd8'), (.60, '#dff0ff'), (.68, '#35509c'), (1., '#0a0f2c')]


def light_up(moon=False):
    sky(SPACE, .75)
    sun((-.55, .75, .7), 3.3, '#fff4e2', 2.)
    sun((.9, .1, -.55), 2.6, '#5aa0ff', 6.)
    sun((-.8, -.35, -.5), 1.0, '#b07cff', 8.)
    if moon:
        sun((.1, -1, .4), .5, '#c8d0e6', 40.)


def fly():
    fresh()
    light_up()
    g = man(FLY, 9.)
    n = 16
    for i in range(n):
        if not wanted(f'astro-{i:02d}'):
            continue
        a = 2 * math.pi * i / n
        g.rotation_euler = (math.radians(-9 + 4 * math.cos(a)), math.radians(-20 + 17 * math.sin(a)), 0)
        view(f'astro-{i:02d}', (-7.6, -13.3, 7.6, 11.3), 12, el=-4, far=80)


def stand():
    fresh()
    light_up(True)
    g = man(STAND)
    g.rotation_euler = (0, math.radians(-16), 0)
    view('astro-stand', (-7.6, -13.3, 7.6, 11.3), 12, el=2, far=80)


if __name__ == '__main__':
    run({'fly': fly, 'stand': stand})
