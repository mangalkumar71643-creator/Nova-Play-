"""Cut gems for Garuda Gold: real facets in real glass over a bright bed, so they sparkle like the real thing."""
import math
import numpy as np
from lib3d import *

GEM = {  # body colour, its bright facets, the sparkle, the deep facets
    'ruby': ('#ff1a3c', '#ff1838', '#ffc4cc', '#58000e'),
    'sapphire': ('#1c6cff', '#0a5cff', '#c4e4ff', '#021058'),
    'emerald': ('#12d868', '#06c455', '#ccffdf', '#013a16'),
    'amethyst': ('#a83cff', '#9a22ff', '#ecd0ff', '#2a0258'),
    'topaz': ('#ffae10', '#ff9a00', '#fff2c8', '#6a2c00'),
    'aqua': ('#1cd4f4', '#06bfe4', '#d8fbff', '#02405c'),
    'rose': ('#ff3cac', '#ff2198', '#ffd8ee', '#5c0238'),
}


def outline(kind, n=16):
    """The girdle as `n` points on a unit circle or polygon."""
    out = []
    for i in range(n):
        a = 2 * math.pi * i / n
        if kind == 'super':                                                 # a cushion, like the NUDGE plate's frame
            c, s = math.sin(a), math.cos(a)
            out.append((math.copysign(abs(c) ** .62, c), math.copysign(abs(s) ** .70, s)))
            continue
        if kind == 'round':
            r = 1.
        else:
            k = {'oct': 8, 'hex': 6, 'sq': 4}[kind]
            s = math.pi / k
            r = math.cos(s) / math.cos(((a + (s if kind != 'hex' else 0)) % (2 * s)) - s)
        out.append((math.sin(a) * r, math.cos(a) * r))
    return out


def cut(kind, n, table=.56, mid=.80, crown=.34, pav=.62):
    """A faceted stone: a flat table, two rings of crown facets, the girdle and a pointed pavilion with a star in it."""
    g = outline(kind, n * 2)
    V, F = [], []

    def ring(scale, z, turn):
        s = len(V)
        for i in range(n):
            x, y = g[(2 * i + turn) % (2 * n)]
            V.append((x * scale, y * scale, z))
        return s
    t = ring(table, crown, 0)
    m = ring(mid, crown * .58, 1)
    e = len(V)
    for x, y in g:
        V.append((x, y, 0.))
    F.append([t + i for i in range(n)][::-1])
    for i in range(n):
        j = (i + 1) % n
        F.append([t + i, t + j, m + i])                                   # star facets
        F.append([t + j, m + j, e + (2 * i + 2) % (2 * n), m + i])        # kites
        F.append([m + i, e + (2 * i + 2) % (2 * n), e + (2 * i + 1) % (2 * n)])
        F.append([m + i, e + (2 * i + 1) % (2 * n), e + (2 * i) % (2 * n)])
    low = len(V)
    for x, y in g:
        V.append((x, y, -.05))
    for i in range(2 * n):
        j = (i + 1) % (2 * n)
        F.append([e + i, e + j, low + j, low + i])
    p = len(V)
    for i in range(n):
        x, y = g[(2 * i + 1) % (2 * n)]
        V.append((x * .42, y * .42, -.05 - pav * .62))
    c = len(V)
    V.append((0, 0, -.05 - pav))
    for i in range(n):
        j = (i + 1) % n
        F.append([low + 2 * i, low + 2 * i + 1, p + i])
        F.append([low + 2 * i + 1, low + (2 * i + 2) % (2 * n), p + i])
        F.append([low + (2 * i + 2) % (2 * n), p + j, p + i])
        F.append([p + i, p + j, c])
    return V, F


def gem(kind, color, r, at, n=8, sx=1., sy=1., turn=0., ior=1.34, glow=1.0, table=.58, mid=.82, crown=.30, seed=3, flash=.07):
    """The stone of radius r at `at` (its girdle): a clear cut crown over a star of bright and dark facets that shines by itself.
    `color` is a name of GEM, or a list of names that share the star out between them (a rainbow stone)."""
    names = color if isinstance(color, (list, tuple)) else [color]
    body = '#fff4f0' if len(names) > 1 else GEM[names[0]][0]
    V, F = cut(kind, n, table, mid, crown, .3)
    ca, sa = math.cos(turn), math.sin(turn)
    put = lambda x, y, z: ((x * ca - y * sa) * r * sx + at[0], (x * sa + y * ca) * r * sy + at[1], z * r + at[2])
    V = [put(x, y, z) for x, y, z in V]
    m = Mat('gem', tuple(.22 + .78 * v for v in rgb(body)), .0, 0., IOR=ior, Transmission_Weight=1., Specular_IOR_Level=.38)
    o = mesh('gem', V, F, m.m)
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    # the star under it: three rings of facets, each with its own light
    g = outline(kind, n * 2)
    L = [(1., -.06), (.72, -.27), (.40, -.41), (.0, -.46)]
    verts, faces, cols = [], [], []
    for s, z in L[:3]:
        for x, y in g:
            verts.append(put(x * s * .985, y * s * .985, z))
    verts.append(put(0, 0, L[3][1]))
    N = 2 * n
    rnd = np.random.RandomState(seed)

    def tone(a, k, q, deep=0.):
        """Light from the upper left: facets that face it are bright, the others deep; neighbours alternate; a few flash."""
        _, bed, lit, dark = GEM[names[int(q * len(names)) % len(names)]]
        hot, mid_c, low = np.array(rgb(lit)), np.array(rgb(bed)), np.array(rgb(dark))
        f = min(1., max(0., .5 + .42 * math.cos(a + math.pi * .25) + k - deep + rnd.uniform(-.16, .16)))
        if rnd.rand() < flash:
            f = 1.
        return low + (mid_c - low) * min(1, f * 1.45) + (hot - mid_c) * max(0, (f - .62) / .38) ** 1.3
    for i in range(N):
        j = (i + 1) % N
        am = 2 * math.pi * (i + .5) / N
        alt = .27 if i % 2 == 0 else -.25
        s = (i + .5) / N
        faces.append((i, j, N + j)); cols.append(tone(am + math.pi, alt, s, .20))
        faces.append((i, N + j, N + i)); cols.append(tone(am + math.pi, -alt * .8, s, .10))
        faces.append((N + i, N + j, 2 * N + j)); cols.append(tone(am, alt * .9, s))
        faces.append((N + i, 2 * N + j, 2 * N + i)); cols.append(tone(am, -alt, s, -.04))
        faces.append((2 * N + i, 2 * N + j, 3 * N)); cols.append(tone(am + .8, alt + .26, s))
    bedm = Mat('bed', '#000000', .25)
    at_ = bedm.t.nodes.new('ShaderNodeAttribute')
    at_.attribute_name = 'tone'
    bedm.link(at_.outputs['Color'], bedm.b.inputs['Emission Color'])
    bedm.link(at_.outputs['Color'], bedm.b.inputs['Base Color'])
    bedm.b.inputs['Emission Strength'].default_value = glow
    b = mesh('bed', verts, faces, bedm.m)
    b.data.polygons.foreach_set('use_smooth', [False] * len(b.data.polygons))
    at_l = b.data.attributes.new('tone', 'FLOAT_COLOR', 'FACE')
    at_l.data.foreach_set('color', np.hstack([np.array(cols), np.ones((len(cols), 1))]).astype(np.float32).ravel())
    return o
