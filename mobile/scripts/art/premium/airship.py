"""Airship: a steam-age ship of the air. Metres; the nose points to +x, y up, z to the viewer.
python3 airship.py [fly]   12 pictures; the propellers turn"""
from kit import *

WINE, CREAM = '#a3202e', '#f6e2b4'


def envelope(L, R):
    """Radius along the ship: blunt nose, long tail."""
    u = np.linspace(0, 1, 60)
    r = R * np.clip(1 - np.abs((u - .58) / np.where(u > .58, .42, .58)) ** np.where(u > .58, 2.5, 2.1), 0, 1) ** .62
    return -L * .56 + L * u, r


def ship(spin=0., flap=0.):
    brass, wood, dark = golden(.24, .5, '#f2b544', '#5a2c06', .10), rough('#7a3c1c', .5, .25, 2.4, '#2a0f06', .6), metal('#4a4038', .4, '#120c08', .4)
    rope, glow = rough('#c9a574', .9, .2, 12.), light('#ffcf6a', 6.)
    L, R, n = 38., 6.0, 16
    x, r = envelope(L, R)
    P = []
    # cloth between the ribs, every second one wine red
    for g in range(n):
        a = np.linspace(2 * math.pi * g / n, 2 * math.pi * (g + 1) / n, 9)
        puff = 1 + .020 * np.sin(np.linspace(0, math.pi, 9))
        rr = r[:, None] * puff[None]
        m = Mat(f'cloth{g}', WINE if g % 2 else CREAM, .55, 0., Sheen_Weight=.3)
        nn = m.node('ShaderNodeAmbientOcclusion', samples=4, Distance=1.2)
        m.link(m.ramp(nn.outputs['AO'], [(.2, '#3a0a10' if g % 2 else '#8a5a2a'), (.8, WINE if g % 2 else CREAM)]).outputs[0], m.b.inputs['Base Color'])
        P.append(grid(np.stack([np.repeat(x[:, None], 9, 1), rr * np.cos(a), rr * np.sin(a)], -1), m.m, name='gore'))
        k = slice(1, -1)
        P.append(tube(np.stack([x[k][::4], r[k][::4] * math.cos(a[0]) * 1.004, r[k][::4] * math.sin(a[0]) * 1.004], 1), .05, brass, 8, fine=3))
    for i, wide in ((8, .11), (18, .16), (30, .16), (42, .16), (52, .11)):       # hoops
        P.append(ring(r[i] * 1.018, wide, brass, (x[i], 0, 0), 'X', 120, .55))
    P.append(turned([(0, 0), (.25, -.1), (.7, -.55), (1.5, -1.5), (1.6, -1.6), (1.5, -1.62), (0, -1.2)], brass, (x[-1] + .12, 0, 0), 'X', 64))
    P.append(tube([(x[-1], 0, 0), (x[-1] + 2.4, 0, 0)], [.16, .03], brass, 12, fine=1))
    P.append(turned([(0, 0), (.3, .1), (.9, .8), (1.0, 1.0), (.9, 1.02), (0, .8)], brass, (x[0] - .05, 0, 0), 'X', 48))
    # fins of cloth in brass frames
    for a in (0, 90, 180, 270):
        o = [slab([(-20.6, 2.0), (-14.2, 4.1), (-16.2, 7.4), (-21.6, 7.0)], -.10, .10, paint(WINE, .5, .2, '#3a0a10', .5), .06, 2)]
        for p, q in (((-20.6, 2.0), (-21.6, 7.0)), ((-21.6, 7.0), (-16.2, 7.4)), ((-16.2, 7.4), (-14.2, 4.1)), ((-18.0, 3.0), (-18.9, 7.2))):
            o.append(tube([(*p, 0), (*q, 0)], .13, brass, 10, fine=1))
        P.append(group(o, (0, 0, 0), (a + (0 if a % 180 else 0), 0, 0)))
    # the gondola: a wooden hull with lit windows, a railing and a lantern
    hull = [(-6.4, -7.9, .2, .5, .3, 3), (-5.4, -8.0, 1.1, 1.1, 1.0, 3.4), (-2, -8.05, 1.5, 1.25, 1.35, 3.6), (2.6, -8.0, 1.45, 1.25, 1.35, 3.4), (5.2, -7.8, .9, 1.1, 1.0, 2.8), (7.0, -7.45, .12, .55, .3, 2.2)]
    P.append(loft(hull, wood, 72, 'X', fine=10))
    for y, k in ((-7.05, 1.0), (-8.55, 1.0)):
        for s in (-1, 1):
            P.append(tube([(-5.2, y, 1.06 * s), (-2, y - .03, 1.50 * s), (2.6, y, 1.46 * s), (5.1, y + .12, .90 * s), (6.6, y + .35, .18 * s)], .09, brass, 10))
    for s in (-1, 1):
        for i, px in enumerate(np.linspace(-3.9, 3.5, 7)):
            z = np.interp(px, [-5.4, -4.2, -3.2, -2, 2.6, 3.6, 5.2], [1.14, 1.34, 1.47, 1.54, 1.50, 1.40, .98])
            P.append(slab(rounded(px - .42, -8.28, px + .42, -7.38, .36), (z - .05) * s - .04, (z - .05) * s + .06, glow, .0))
            P.append(tube([(px + .46 * math.cos(t), -7.83 + .50 * math.sin(t), z * s + .05 * s) for t in np.linspace(0, 2 * math.pi, 15)], .065, brass, 8, fine=2))
            P.append(tube([(px, -8.28, z * s + .06 * s), (px, -7.38, z * s + .06 * s)], .03, brass, 6, fine=1))
    P.append(loft([(-5.7, -6.7, .9, .14, .12, 4), (-2, -6.68, 1.35, .16, .12, 4), (2.6, -6.66, 1.3, .16, .12, 4), (5.4, -6.55, .8, .14, .12, 4)], paint('#5a1a1c', .45, .5), 48, 'X'))
    P.append(ball((7.5, -7.35, 0), .34, glow, seg=24))
    for a in range(4):
        t = a * math.pi / 2
        P.append(tube([(7.5, -6.9, 0), (7.5 + .42 * math.cos(t), -7.35, .42 * math.sin(t)), (7.5, -7.8, 0)], .035, brass, 6))
    # ropes
    for s in (-1, 1):
        for a, b in ((-5.0, -11.), (-3.0, -6.), (-1., -2.2), (1.2, 2.2), (3.2, 6.), (4.8, 10.)):
            rr = np.interp(b, x, r)
            P.append(tube([(a, -6.9, 1.2 * s * (1 - abs(a) * .05)), (b, -rr * .80, rr * .60 * s)], .045, rope, 6, fine=1))
    # engines on arms, each with a propeller
    for s in (-1, 1):
        for ex, ey in ((-6.6, -6.6), (3.4, -5.6)):
            P.append(tube([(ex + .4, -6.9 if ex < 0 else -6.6, 1.2 * s), (ex + .2, ey, 3.5 * s)], .14, brass, 10, fine=1))
            P.append(loft([(ex - 1.5, ey, .30, .3, .3, 2), (ex - .9, ey, .58, .58, .58, 2), (ex + .6, ey, .64, .64, .64, 2), (ex + 1.4, ey, .34, .34, .34, 2)], dark, 36, 'X'))
            P[-1].location.z = 3.6 * s
            for q in (-.7, 0, .7):
                P.append(ring(.63, .055, brass, (ex + q * .8, ey, 3.6 * s), 'X', 40))
            P.append(tube([(ex + .2, ey + .6, 3.6 * s), (ex + .2, ey + 1.1, 3.6 * s), (ex - .4, ey + 1.5, 3.6 * s)], .13, dark, 10))
            blades = [ball((0, 0, 0), (.3, .22, .22), brass, seg=20)]
            for k in range(4):
                b = loft([(.1, 0, .09, .05, .05, 2), (.8, 0, .24, .045, .045, 2), (1.7, 0, .20, .035, .035, 2), (2.0, 0, .06, .02, .02, 2)], wood, 16, 'Y')
                b.rotation_euler = (0, math.radians(28), 0)
                blades.append(group([b], (0, 0, 0), (90 * k, 0, 0)))
            P.append(group(blades, (ex - 1.75, ey, 3.6 * s), (spin, 0, 0)))
    # the flag at the tail
    f = np.zeros((9, 22, 3))
    for i in range(9):
        for j in range(22):
            f[i, j] = (x[0] - 1.25 - j * .24, 2.6 - i * .30 + .10 * math.sin(j * .55 - flap), .35 * math.sin(j * .5 - flap) * j / 22)
    P.append(grid(f, paint('#ffc21a', .5, .2), name='flag'))
    P.append(tube([(x[0] + .6, .2, 0), (x[0] - 1.15, .0, 0)], .09, brass, 8, fine=1))
    P.append(tube([(x[0] - 1.15, -.5, 0), (x[0] - 1.15, 3.0, 0)], .07, brass, 8, fine=1))
    P.append(ball((x[0] - 1.15, 3.05, 0), .14, brass, seg=16))
    return group([p for p in P if p.parent is None], name='ship')


DUSK = [(0., '#4a2038'), (.40, '#a8503e'), (.50, '#ffc678'), (.60, '#ff9a5a'), (.78, '#8a5a92'), (1., '#4a4a92')]


def fly():
    n = 12
    for i in range(n):
        if not wanted(f'airship-{i:02d}'):
            continue
        fresh()
        sky(DUSK, .75)
        sun((.75, .35, .62), 3.4, '#ffdca0', 3.)
        sun((-.8, .5, -.4), 1.6, '#ff7a5a', 10.)
        ship(spin=90. * i / n, flap=2 * math.pi * i / n)
        view(f'airship-{i:02d}', (-25.6, -10.4, 20.6, 8.4), 8, az=17, el=-3, far=110, bounces=5)


if __name__ == '__main__':
    run({'fly': fly})
