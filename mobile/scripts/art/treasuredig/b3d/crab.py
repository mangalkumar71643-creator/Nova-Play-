"""The crab that guards the sand: it stands on z = 0, looks at the player and snaps with its claws. FRAMES poses make one round."""
from kit import *

W, H, FRAMES = 110., 92., 12
MID = 0., 30.                                               # the middle of the picture (picture, y up); the crab's feet stand at 0


def red():
    m = Mat('red', '#ee2e1a', .26, 0., Coat_Weight=.7, Coat_Roughness=.1, Specular_IOR_Level=.5)
    geo, sep = m.node('ShaderNodeNewGeometry'), m.node('ShaderNodeSeparateXYZ')
    m.link(geo.outputs['Normal'], sep.inputs[0])
    c = m.ramp(sep.outputs['Z'], [(.0, '#b80f0c'), (.55, '#ee2c18'), (1., '#ff6a34')]).outputs[0]
    tc = m.node('ShaderNodeTexCoord')
    v = m.node('ShaderNodeTexNoise', Scale=.30, Detail=2., Roughness=.5)
    m.link(tc.outputs['Object'], v.inputs['Vector'])
    oc = m.node('ShaderNodeAmbientOcclusion', samples=4, Distance=5.)
    c = m.mul(c, m.ramp(oc.outputs['AO'], [(.15, '#5a0808'), (.75, '#ffffff')]).outputs[0])
    m.link(c, m.b.inputs['Base Color'])
    return m.m


def claw(side, open_, mats):
    """A pincer with its wrist at 0, pointing up; `open_` in degrees."""
    r, cream = mats
    s = side
    parts = [ball((0, 0, 9.5), (9.4, 6.4, 10.4), r)]
    out = [(4.6 * s, 0, 13), (8.4 * s, -.3, 19), (8.2 * s, -.6, 25), (5.0 * s, -.9, 30), (1.2 * s, -1, 32.6)]
    parts.append(tube(out, [5.6, 5.6, 4.7, 3.1, .9], r, squash=(1., .86)))
    for z, x in ((18, 2.9), (21.6, 3.5), (25, 3.5), (28, 2.6)):
        parts.append(ball((x * s, -1.2, z), (1.5, 1.5, 1.3), cream, seg=16))
    inn = [(0, 0, 0), (-3.8 * s, -.3, 5.4), (-4.4 * s, -.6, 11), (-2.0 * s, -.9, 16), (1.6 * s, -1, 18.4)]
    f = [tube(inn, [4.9, 4.7, 3.9, 2.6, .8], r, squash=(1., .86))]
    for z, x in ((6, 1.1), (9.6, .1), (13, .5)):
        f.append(ball((x * s, -1.2, z), (1.4, 1.4, 1.2), cream, seg=16))
    parts.append(group(f, at=(-4.6 * s, 0, 13.2), turn=(0, math.radians(-open_ * s), 0)))
    return parts


def crab(i=0, n=FRAMES):
    """The pose i of n."""
    u = i / n
    beat = lambda p: max(0., math.sin(2 * math.pi * (u - p))) ** .7                       # one snap a round for each claw
    shut = lambda p: 33 * (1 - min(1., 1.35 * beat(p)))
    r = red()
    cream = Mat('cream', '#ffe2bc', .4).m
    belly = Mat('belly', '#ffb27a', .4, 0., Coat_Weight=.3).m
    white = Mat('white', '#ffffff', .12, 0., Coat_Weight=1., Coat_Roughness=.02, Emission_Color='#ffffff', Emission_Strength=.16).m
    dark = Mat('dark', '#120606', .08, 0., Coat_Weight=1.).m
    iris = Mat('iris', '#7a3a10', .2, 0., Coat_Weight=1.).m
    mouth = Mat('mouth', '#4a0606', .5).m
    P = []
    body = ball((0, 0, 0), (26, 17.5, 15.2), r, seg=96)
    co = np.empty(len(body.data.vertices) * 3, np.float32)
    body.data.vertices.foreach_get('co', co)
    v = co.reshape(-1, 3)
    v[:, 2] *= np.where(v[:, 2] < 0, .86, 1)                 # flatter below, wider at the shoulders
    v[:, 0] *= 1 + .10 * np.clip(v[:, 2], -1, 1) * (1 - np.clip(v[:, 2], 0, 1))
    body.data.vertices.foreach_set('co', v.ravel())
    P.append(body)
    P.append(ball((0, -2.6, -5.2), (20, 15.2, 9.4), belly, seg=64))
    for s in (-1, 1):                                       # the horns along the edge of the shell
        for a, rr in ((16, 2.4), (-3, 2.7), (-22, 2.3)):
            w = math.radians(a)
            x, y = 25.6 * math.cos(w), 17 * math.sin(w) + 2
            P.append(tube([(x * s * .94, y * .94, 1.4), (x * s * 1.10, y * 1.08, 3.6)], [rr, .5], r, n=14))
    for x, y, q in ((0, 4, 2.5), (-9, 6, 1.9), (9, 6, 1.9), (-15.5, 2, 1.5), (15.5, 2, 1.5), (-4.6, 10, 1.5), (4.6, 10, 1.5)):
        z = 15.2 * math.sqrt(max(0, 1 - (x / 26) ** 2 - (y / 17.5) ** 2))
        P.append(ball((x, y, z - .3), (q, q, q * .5), Mat('spot', '#ff9a5a', .3, 0., Coat_Weight=.6).m, seg=20))
    look = .9 * math.sin(2 * math.pi * u)
    for s in (-1, 1):                                       # eyes on stalks
        P.append(tube([(7.4 * s, -6, 9), (9.0 * s, -8.4, 17), (9.8 * s, -9, 23)], [3.4, 2.8, 3.2], r, n=18))
        e = np.array([10.0 * s, -9.6, 27.0])
        P.append(ball(tuple(e), 8.3, white))
        d = np.array([-.20 * s + .05 * look, -.84, .34])
        d /= np.linalg.norm(d)
        turn = mathutils.Vector(d).to_track_quat('Z', 'Y').to_euler()
        P.append(ball(tuple(e + d * 6.0), (5.0, 5.0, 2.9), iris, turn=turn, seg=32))
        P.append(ball(tuple(e + d * 7.3), (3.3, 3.3, 2.2), dark, turn=turn, seg=32))
        P.append(ball(tuple(e + d * 8.6 + np.array([-1.5, 0, 1.9])), 1.15, white, seg=16))
        lid = ball(tuple(e), 8.95, r, seg=48)               # a lid that gives it a cheeky look
        import bmesh
        bm = bmesh.new()
        bm.from_mesh(lid.data)
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, .34), plane_no=(0, 0, 1), clear_inner=True)
        bm.to_mesh(lid.data)
        bm.free()
        lid.rotation_euler = (math.radians(4), math.radians(-19 * s), 0)
        P.append(lid)
    # a wide open grin with two teeth
    g = []
    for k in range(25):
        a = math.radians(-62 + 124 * k / 24)
        g.append((10.6 * math.sin(a), 0, -8.6 * math.cos(a) + 8.6))
    top = [(x, 0, 5.2 - .035 * x * x * .5) for x, _, _ in g][::-1]
    face = lambda x, z: -math.sqrt(max(0, 1 - (x / 26) ** 2 - ((z - 0) / 15.2) ** 2)) * 17.5 - 1.1
    ring = [(x, face(x, z), z) for x, _, z in g + top]
    c = (0, face(0, 2.6) - .2, 2.6)
    P.append(mesh('mouth', [c, *ring], [(0, 1 + j, 1 + (j + 1) % len(ring)) for j in range(len(ring))], mouth, True))
    P.append(tube([(x, y - .3, z) for x, y, z in ring[:25:3]], [.5, .8, .9, .9, .9, .9, .9, .8, .5][:len(ring[:25:3])], r, n=10))
    for s in (-1, 1):
        P.append(box(2.5 * s - 2.1, face(2.5 * s, 3.6) - .9, 2.5 * s + 2.1, face(2.5 * s, 3.6) + 1, 1.5, 5.0, white, .7))
    # arms and pincers
    for s, p in ((-1, .0), (1, .5)):
        b = beat(p)
        sh, el, wr = (19 * s, -5, 1), (35 * s, -9, 2 + 2 * b), (39.5 * s, -11 - 2 * b, 15 + 3.4 * b)
        P.append(tube([sh, tuple((np.array(sh) + el) / 2 + (0, 0, 2.4)), el], [5.2, 4.4, 5.0], r))
        P.append(tube([el, tuple((np.array(el) + wr) / 2 + (1.6 * s, 0, 0)), wr], [4.9, 4.3, 4.0], r))
        P.append(group(claw(s, shut(p), (r, cream)), at=wr, turn=(math.radians(-7), math.radians((-9 + 7 * b) * s), 0), scale=(1.06, 1.06, 1.06)))
    # legs: out, up and down to the sand
    for s in (-1, 1):
        for j, (y0, x1, y1, x2, y2) in enumerate(((-4, 31, -12, 37, -20), (2, 36, 2, 45, -3), (8, 33, 16, 41, 20))):
            k = 1.6 * math.sin(2 * math.pi * (u * 2 + j / 3 + (s > 0) * .5))
            P.append(tube([(19 * s, y0, -5), ((19 + x1) / 2 * s, (y0 + y1) / 2, 2.2 + k * .5), (x1 * s, y1, 1.6 + k), (x2 * s, y2, -12 + k), ((x2 + .6) * s, y2 - 1, -19 + k)], [3.7, 3.4, 3.1, 1.9, .6], r, n=16))
    hop = .9 * math.sin(4 * math.pi * u)
    return group(P, at=(0, 2, 20 + hop), turn=(math.radians(-27), math.radians(2.2 * math.sin(2 * math.pi * u)), 0), scale=(1 - .006 * hop, 1, 1 + .012 * hop), name='crab')


def frames():
    for i in [int(x) for x in os.environ.get('ONLY', ','.join(map(str, range(FRAMES)))).split(',')]:
        fresh()
        evening(.82, front=1.5, fill=1.1)
        crab(i)
        snap(f'crab{i}', W, H, MID)


if __name__ == '__main__':
    run({'frames': frames})
