"""Cricket X: the leather ball, and a passenger plane that it meets on its way up.   python3 cricket.py ball | liner"""
from kit import *


def ball_():
    """A red ball with a white seam, turning once round in 12 pictures."""
    fresh()
    sky(NIGHT, .9)
    studio(1.15, key='#fff1dc', rim='#8fb6ff', rim2='#ffb070', k=1.25, kr=1.1)
    red = rough('#b4121a', .34, .16, 9., '#4a0408', .30, 'leather', '#d8242c')
    q = next(n for n in red.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    q.inputs['Coat Weight'].default_value, q.inputs['Coat Roughness'].default_value = .55, .22
    o = ball((0, 0, 0), 1., red, seg=96)
    n = len(o.data.vertices)
    v = np.empty(n * 3, np.float32)
    o.data.vertices.foreach_get('co', v)
    v = v.reshape(-1, 3).astype(float)
    v *= (1 + .012 * np.exp(-(v[:, 1] / .05) ** 2) - .010 * np.exp(-((np.abs(v[:, 1]) - .115) / .02) ** 2))[:, None]
    o.data.vertices.foreach_set('co', v.astype(np.float32).ravel())
    white = paint('#f2ead8', .5, .2)
    P = [o]
    for y in (-.085, -.045, .045, .085):                                        # four rows of stitches, and the cord between them
        m = 84
        for i in range(m):
            a = 2 * math.pi * (i + (.5 if y > 0 else 0)) / m
            r = math.sqrt(1.012 ** 2 - y * y)
            d = .022
            s = .012 * (1 if y > 0 else -1)
            P.append(tube([(r * math.cos(a - d), y - s, r * math.sin(a - d)), ((r + .010) * math.cos(a), y, (r + .010) * math.sin(a)), (r * math.cos(a + d), y + s, r * math.sin(a + d))], .0105, white, 6, fine=1))
    P.append(ring(1.008, .010, paint('#8a0c12', .5, .2), (0, 0, 0), n=96))
    g = group(P)
    for i in range(12):
        g.rotation_mode = 'QUATERNION'
        axis = V((.92, .25, -.3)).normalized()
        g.rotation_quaternion = mathutils.Quaternion(axis, -2 * math.pi * i / 12) @ mathutils.Quaternion((0, 0, 1), math.radians(62))
        view(f'cball-{i:02d}', (-1.05, -1.05, 1.05, 1.05), 100, samples=SM)


def liner():
    """A passenger plane at night, seen a little from below, flying to the right."""
    fresh()
    sky([(0., '#6f86d0'), (.40, '#8ea6e6'), (.56, '#ffe0b0'), (.66, '#b9c8f4'), (1., '#3a4c96')], 1.)
    sun((-.35, .65, .75), 3.2, '#fff0da', 4.)
    sun((.4, -.8, .6), 1.5, '#8fb2ff', 20.)
    white, blue, grey, dark = paint('#eef2fa', .3, .7, '#8c98b8', 2.), paint('#1d52d8', .3, .8, '#0a1c56', 2.), metal('#b6bfce', .3, '#4a5160', .6), paint('#10131c', .4, .5)
    P = []
    xs = [-19.5, -18.5, -16, -12, -8, 6, 11, 14.5, 17, 18.6, 19.4, 19.7]
    rr = [.18, .50, 1.05, 1.75, 2.05, 2.05, 2.05, 1.86, 1.38, .82, .36, .05]
    cy = [1.75, 1.62, 1.15, .45, .08, 0, 0, -.06, -.26, -.42, -.50, -.52]
    G = np.array([[(x, c + r * math.cos(t), r * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 40, endpoint=False)] for x, r, c in zip(xs, rr, cy)])
    P.append(grid(G, white, (False, True), True))
    G2 = np.array([[(x, c + (r + .012) * math.cos(t), (r + .012) * math.sin(t)) for t in np.linspace(math.radians(140), math.radians(220), 24)] for x, r, c in zip(xs, rr, cy)])
    P.append(grid(G2, blue))
    for s in (-1, 1):                                                           # windows, and the cockpit's
        for x in np.arange(-11, 14.2, .78):
            i = np.interp(x, xs, rr)
            P.append(ball((x, .42 + np.interp(x, xs, cy), s * math.sqrt(i * i - .42 ** 2)), (.20, .27, .06), light('#ffe3a0', 3.2), seg=14))
        P.append(ball((17.3, .32, s * .78), (.55, .26, .42), glass('#0a1830', .05), turn=(0, 0, -.35), seg=20))
    for s in (-1, 1):                                                           # wings, engines, tail
        pts = [(5.2, 2.0), (-1.8, 2.0), (-7.6, 17.2), (-5.6, 17.6), (-.2, 7.5)]
        w = slab([(x, z) for x, z in (pts if s > 0 else pts[::-1])], -.16, .16, grey, .14)
        w.rotation_euler, w.scale, w.location = (math.radians(90 - 5 * s if s > 0 else 90 + 5), 0, 0), (1, s, 1), (0, -.7, 0)
        P.append(w)
        P.append(turned([(0, 2.3), (.85, 2.3), (1.05, 1.9), (1.05, -.2), (.70, -2.0), (0, -2.2)], white, (2.4, -2.25, s * 6.2), 'X', 40))
        P.append(turned([(0, 2.34), (.80, 2.34), (.80, 2.2), (0, 2.2)], dark, (2.4, -2.25, s * 6.2), 'X', 40))
        P.append(block(1.2, -1.7, s * 6.2 - .12, 3.4, -.9, s * 6.2 + .12, grey, .05))
        t = slab([(-14.6, 1.1), (-17.9, 1.1), (-19.6, 6.2), (-18.2, 6.3)] if s > 0 else [(-14.6, 1.1), (-17.9, 1.1), (-19.6, 6.2), (-18.2, 6.3)][::-1], -.10, .10, grey, .08)
        t.rotation_euler, t.scale, t.location = (math.radians(90), 0, 0), (1, s, 1), (0, 1.4, 0)
        P.append(t)
        P.append(ball((-6.6, -.7 + .09 * 17, s * 17.3), .26, light('#ff3a2a' if s > 0 else '#3aff6a', 12.), seg=14))
    P.append(slab([(-12.8, 1.6), (-18.2, 2.0), (-20.6, 7.9), (-18.4, 7.9)], -.16, .16, blue, .12))
    P.append(ball((-19.5, 8.0, 0), .2, light('#ffffff', 14.), seg=12))
    group(P, (0, 0, 0), (math.radians(8), math.radians(18), math.radians(7)))
    view('liner', (-22, -9, 22, 13), 11, el=-16, far=140, samples=SM)


run({'ball': ball_, 'liner': liner})
