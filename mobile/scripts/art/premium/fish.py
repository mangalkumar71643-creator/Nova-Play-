"""Big Catch: a big-mouth bass. Decimetres; its mouth points to +x, y up, its left side to the viewer.
python3 fish.py [swim]   12 pictures of it swimming hard, the lure in its jaw
python3 fish.py free      the same without the lure, calmer (it has not bitten yet)
python3 fish.py lure      the lure alone, hanging from its line"""
from kit import *


def scales(name, lo, hi):
    """Dark green back, a golden green side with a dark band, a white belly; rows of scales."""
    m = Mat(name, '#7a9a2a', .22, .15, Coat_Weight=1., Coat_Roughness=.06)
    at = m.t.nodes.new('ShaderNodeAttribute')
    at.attribute_name = 'skin'                              # x = along (0 tail .. 1 nose), y = up (-1 .. 1)
    sep = m.node('ShaderNodeSeparateXYZ')
    m.link(at.outputs['Vector'], sep.inputs[0])
    mr = m.node('ShaderNodeMapRange', From_Min=-1., From_Max=1.)
    nz = m.node('ShaderNodeTexNoise', Scale=5., Detail=6., Roughness=.7)
    m.link(at.outputs['Vector'], nz.inputs['Vector'])
    ad = m.node('ShaderNodeMath', operation='MULTIPLY_ADD')
    m.link(nz.outputs[0], ad.inputs[0])
    ad.inputs[1].default_value = .30
    su = m.node('ShaderNodeMath', operation='SUBTRACT')
    m.link(sep.outputs['Y'], su.inputs[0])
    su.inputs[1].default_value = .15
    m.link(su.outputs[0], ad.inputs[2])
    m.link(ad.outputs[0], mr.inputs[0])
    col = m.ramp(mr.outputs[0], [(.0, '#fff8e0'), (.26, '#f4eec2'), (.40, '#c9cf5a'), (.50, '#4a6a14'), (.56, '#2c4a0c'), (.62, '#8fae2a'), (.76, '#4f7d1a'), (1., '#1c3d0c')]).outputs[0]
    vec = m.node('ShaderNodeVectorMath', operation='MULTIPLY')
    m.link(at.outputs['Vector'], vec.inputs[0])
    vec.inputs[1].default_value = (46, 15, 1)
    vo = m.node('ShaderNodeTexVoronoi', feature='F1', Scale=1., Randomness=.25)
    m.link(vec.outputs[0], vo.inputs['Vector'])
    c = m.mul(col, m.ramp(vo.outputs['Distance'], [(.15, '#ffffff'), (.62, '#8d8d86')]).outputs[0])
    m.link(c, m.b.inputs['Base Color'])
    bp = m.node('ShaderNodeBump', Strength=.45, Distance=.04, invert=True)
    m.link(vo.outputs['Distance'], bp.inputs['Height'])
    m.link(bp.outputs[0], m.b.inputs['Normal'])
    return m.m


def fin(pts, root, n, mat, t=.03, ragged=.06, name='fin'):
    """A fin: rays from a root line (n of them) to an edge; pts, root = lines of places."""
    a, b = np.array(root, float), np.array(pts, float)
    u = np.linspace(0, 1, n * 3 + 1)
    A = np.stack([np.interp(u, np.linspace(0, 1, len(a)), a[:, k]) for k in range(3)], 1)
    B = np.stack([np.interp(u, np.linspace(0, 1, len(b)), b[:, k]) for k in range(3)], 1)
    ray = np.cos(u * n * 2 * np.pi)
    v = np.linspace(0, 1, 9)
    P = A[None] + (B - A)[None] * (v[:, None, None] * (1 - ragged * (1 - ray)[None, :, None] / 2 * v[:, None, None] ** 3))
    P[..., 2] += t * ray[None] * (1 - v[:, None] * .6)
    o = grid(P, mat, name=name)
    s = o.modifiers.new('s', 'SOLIDIFY')
    s.thickness, s.offset = t, 0
    return o


def membrane(name, c1, c2):
    m = Mat(name, c1, .3, 0., Coat_Weight=.6)
    tc = m.node('ShaderNodeNewGeometry')
    nz = m.node('ShaderNodeTexNoise', Scale=1.4, Detail=4.)
    m.link(tc.outputs['Position'], nz.inputs['Vector'])
    m.link(m.ramp(nz.outputs[0], [(.35, c1), (.65, c2)]).outputs[0], m.b.inputs['Base Color'])
    m.b.inputs['Subsurface Weight'].default_value = .2
    m.b.inputs['Emission Strength'].default_value = .12
    m.b.inputs['Emission Color'].default_value = (*rgb(c2), 1)
    return m.m


def lure_parts():
    steel = metal('#e8edf6', .12)
    lure = [loft([(-1.0, 0, .04, .04, .04, 2), (-.5, 0, .20, .24, .22, 2), (.2, 0, .24, .28, .26, 2), (.75, 0, .14, .16, .16, 2), (.95, 0, .03, .03, .03, 2)], striped([(-1, '#ff3b1e'), (-.1, '#ff3b1e'), (-.05, '#ffffff'), (.25, '#ffffff'), (.3, '#ff3b1e')], -1, 1, 'X', .12), 32, 'X')]
    lure += [ball((.55, .08, .17), (.08, .08, .04), paint('#101010', .1), seg=12), tube([(-.95, 0, 0), (-1.2, -.05, 0)], .03, steel, 8, fine=1)]
    for a in (0, 120, 240):
        lure.append(group([tube([(0, 0, 0), (0, -.55, 0), (.16, -.78, 0), (.34, -.62, 0), (.33, -.42, 0)], .035, steel, 8)], (.1, -.24, 0), (0, a, 0)))
    return lure


def bass(lured=True):
    sk = scales('scales', 0, 1)
    P = []
    # along: x, middle, half width, up, down
    S = np.array([(-4.6, .10, .10, .50, .46), (-4.0, .08, .18, .52, .48), (-3.0, .08, .34, .74, .66), (-1.5, .04, .66, 1.28, 1.18), (.4, 0, .92, 1.70, 1.66), (2.0, 0, .98, 1.62, 1.70), (3.2, -.02, .90, 1.32, 1.42), (4.2, -.06, .70, .96, 1.02), (5.0, -.12, .50, .64, .74), (5.5, -.16, .32, .36, .50)])
    from scipy.interpolate import PchipInterpolator
    q = np.linspace(S[0, 0], S[-1, 0], 90)
    F = [PchipInterpolator(S[:, 0], S[:, k])(q) for k in range(1, 5)]
    w = np.linspace(0, 2 * np.pi, 72, endpoint=False)
    rows, attr = [], []
    for x, m, hw, u, d in zip(q, *F):
        c, s = np.cos(w), np.sin(w)
        y = np.where(s > 0, u * np.abs(s) ** .95, -d * np.abs(s) ** .95) + m
        z = hw * np.sign(c) * np.abs(c) ** .92
        # the mouth stands open: the upper and lower jaw part
        rows.append(np.stack([np.full_like(w, x), y, z], 1))
        attr.append(np.stack([np.full_like(w, (x + 4.6) / 10.1), np.where(s > 0, s, s), np.zeros_like(w)], 1))
    G, At = np.array(rows), np.array(attr)
    body = grid(G, sk, (False, True), True, 'body')
    a = body.data.attributes.new('skin', 'FLOAT_VECTOR', 'POINT')
    a.data.foreach_set('vector', At.reshape(-1, 3).astype(np.float32).ravel())
    P.append(body)
    jaw = scales('jaw', 0, 1)
    dark, lip, maw = paint('#1a0a08', .6, .2), paint('#9ab04a', .3, .8, '#3c4a10', .15), paint('#d8605a', .4, .7, '#5a120e', .3)
    # the open mouth: a deep throat with lips, the lower jaw hanging
    lipu = [(5.15, .32, .0)]
    upper = [(4.35, .10, .74), (5.05, .20, .60), (5.62, .28, .36), (5.86, .31, 0), (5.62, .28, -.36), (5.05, .20, -.60), (4.35, .10, -.74)]
    lower = [(4.35, .10, .74), (5.02, -.62, .66), (5.60, -1.02, .42), (5.86, -1.12, 0), (5.60, -1.02, -.42), (5.02, -.62, -.66), (4.35, .10, -.74)]
    u = np.linspace(0, 1, 60)
    from scipy.interpolate import CubicSpline
    f = lambda L: CubicSpline(np.linspace(0, 1, len(L)), np.array(L))(u)
    U, L = f(upper), f(lower)
    top = f([(3.9, .62, .70), (4.7, .58, .62), (5.3, .50, .42), (5.62, .47, 0), (5.3, .50, -.42), (4.7, .58, -.62), (3.9, .62, -.70)])
    under = f([(3.7, -.95, .72), (4.6, -1.25, .62), (5.25, -1.42, .36), (5.5, -1.46, 0), (5.25, -1.42, -.36), (4.6, -1.25, -.62), (3.7, -.95, -.72)])
    for X, Y, sg in ((top, U, 1), (under, L, -1)):
        K = np.array([X + (Y - X) * t + np.array([.10 * math.sin(math.pi * t), .05 * sg * math.sin(math.pi * t), 0]) for t in np.linspace(0, 1, 10)])
        o = grid(K, jaw, name='jaw')
        a = o.data.attributes.new('skin', 'FLOAT_VECTOR', 'POINT')
        yy = np.linspace(.75, .30, 10) if sg > 0 else np.linspace(-.9, -.35, 10)
        a.data.foreach_set('vector', np.stack([np.tile(np.linspace(.9, 1, 60), 10), np.repeat(yy, 60), np.zeros(600)], 1).astype(np.float32).ravel())
        P.append(o)
        P.append(tube(Y[::4], .085, lip, 12, fine=2))
    throat = (3.9, -.25, 0)
    K = np.array([np.r_[U, L[::-1]] * (1 - t) + np.array([5.1 - 1.6 * t, -.30, 0]) * t + 0 * t for t in np.linspace(0, .86, 9)])
    P.append(grid(K, maw, (False, True), True, 'maw'))
    # gill cover, eye
    for s in (-1, 1):
        g = [(2.75 + .30 * math.cos(t), .05 + 1.12 * math.sin(t), (.915 - .13 * math.sin(t) ** 2 * 1.5) * s) for t in np.linspace(math.radians(118), math.radians(242), 14)]
        P.append(tube(g, [.02] * 2 + [.05] * 10 + [.02] * 2, paint('#2f4a10', .4, .8, '#141f06', .2), 10, fine=2))
        P.append(ball((4.12, .46, .645 * s), (.27, .27, .14), paint('#e8b21e', .12, 1., glow=.25), seg=32))
        P.append(ball((4.14, .46, .745 * s), (.155, .165, .06), paint('#08080a', .05, 1.), seg=24))
        P.append(ball((4.20, .53, .800 * s), (.04, .04, .015), light('#ffffff', 3.), seg=12))
    m1, m2 = membrane('m1', '#6f8f20', '#b9c44a'), membrane('m2', '#8a7a20', '#e0b84a')
    P.append(fin([(1.9, 1.9, 0), (1.5, 2.75, 0), (.6, 2.95, 0), (-.5, 2.5, 0), (-1.0, 1.55, 0)], [(2.0, 1.52, 0), (.4, 1.62, 0), (-1.0, 1.28, 0)], 9, m1, .05, .22))
    P.append(fin([(-.95, 1.5, 0), (-1.6, 2.65, 0), (-2.6, 2.35, 0), (-3.3, 1.35, 0), (-3.25, .9, 0)], [(-1.0, 1.30, 0), (-2.2, .98, 0), (-3.2, .68, 0)], 11, m1, .05, .08))
    P.append(fin([(-1.35, -1.1, 0), (-1.9, -2.2, 0), (-2.7, -2.0, 0), (-3.1, -.95, 0)], [(-1.3, -1.14, 0), (-2.2, -.86, 0), (-3.1, -.58, 0)], 9, m2, .05, .10))
    P.append(fin([(-5.5, 2.0, 0), (-6.6, 2.05, 0), (-6.35, .9, 0), (-6.0, .05, 0), (-6.35, -.85, 0), (-6.6, -2.0, 0), (-5.5, -1.9, 0)], [(-4.35, .58, 0), (-4.62, .3, 0), (-4.68, .03, 0), (-4.62, -.25, 0), (-4.35, -.42, 0)], 17, m1, .06, .05))
    for s in (-1, 1):
        P.append(fin([(2.1, .05, 1.15 * s), (.9, .1, 2.0 * s), (.35, -.45, 2.1 * s), (.6, -.95, 1.6 * s), (1.5, -.95, .95 * s)], [(2.35, -.25, .84 * s), (2.3, -.55, .84 * s), (2.2, -.8, .78 * s)], 9, m2, .03, .07))
        P.append(fin([(1.3, -1.9, .75 * s), (.4, -2.3, .9 * s), (.1, -1.75, .6 * s)], [(1.6, -1.42, .36 * s), (1.2, -1.45, .34 * s), (.8, -1.42, .3 * s)], 7, m2, .03, .07))
    # the lure in the corner of its mouth
    if lured:
        P.append(group(lure_parts(), (5.65, -.42, .42), (10, 30, 64)))
    return [p for p in P]


def light_up():
    sky([(0., '#03283a'), (.40, '#0a5a72'), (.56, '#6fe0e6'), (.70, '#d8fff6'), (1., '#ffffff')], .55)
    sun((-.1, 1., .42), 3.4, '#f2ffe8', 6.)
    sun((.5, .35, .9), 1.5, '#fff0c8', 14.)
    sun((-.6, -.5, .4), .7, '#3fc8e0', 25.)


def swim(name='bass', lured=True, hard=1.55, px=17):
    fresh()
    light_up()
    bass(lured)
    objs = [o for o in bpy.data.objects if o.type == 'MESH']
    bpy.context.view_layer.update()
    rest = []
    for o in objs:
        v = np.empty(len(o.data.vertices) * 3, np.float32)
        o.data.vertices.foreach_get('co', v)
        M = np.array(o.matrix_world)
        rest.append((v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3], M))
    n = 12
    for i in range(n):
        if not wanted(f'{name}-{i:02d}'):
            continue
        t = i / n
        for o, (w, M) in zip(objs, rest):
            x = w[:, 0]
            k = np.clip((3.6 - x) / 9.5, 0, 1.2)
            amp = hard * k ** 1.7 + .10
            ph = 2 * np.pi * (t + x / 13.)
            p = w.copy()
            p[:, 2] += amp * np.sin(ph) - .1 * np.sin(2 * np.pi * (t + .3))
            slope = np.gradient(hard * np.clip((3.6 - np.linspace(-7, 6, 200)) / 9.5, 0, 1.2) ** 1.7 + .10) / (13 / 199)
            turn = np.interp(x, np.linspace(-7, 6, 200), slope) * np.sin(ph) + amp * np.cos(ph) * 2 * np.pi / 13.
            p[:, 0] -= w[:, 2] * np.sin(np.arctan(turn)) * .9
            p[:, 1] += .05 * np.sin(4 * np.pi * t + x)
            q = (p - M[:3, 3]) @ np.linalg.inv(M[:3, :3]).T
            o.data.vertices.foreach_set('co', q.astype(np.float32).ravel())
            o.data.update()
        view(f'{name}-{i:02d}', (-7.4, -3.6, 7.0, 3.9), px, az=24, el=5, far=60)


def lure():
    fresh()
    light_up()
    group(lure_parts(), (0, 0, 0), (0, 20, -90))
    view('lure', (-1.25, -1.15, 1.0, 1.35), 50, az=14, el=4, far=30)


if __name__ == '__main__':
    run({'swim': swim, 'free': lambda: swim('free', False, .95, 11), 'lure': lure})
