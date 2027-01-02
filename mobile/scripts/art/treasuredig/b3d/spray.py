"""Sand that flies when the shovel throws: FRAMES pictures of one burst out of the heap's middle; and crumbs, a few grains on their own."""
from kit import *

W, H, FRAMES = 168., 150., 12
MID = -6., 42.


def grains(n=2600, seed=4):
    g = np.random.default_rng(seed)
    a = g.uniform(0, 2 * np.pi, n)
    up = 30 + 185 * g.uniform(0, 1, n) ** 1.25                # units a second
    out = np.abs(g.normal(0, 62, n)) + 10
    v = np.stack([np.cos(a) * out - 16, np.sin(a) * out * .8, up], 1)
    p = np.stack([g.normal(0, 7.5, n), g.normal(0, 6, n), g.uniform(-3, 8, n)], 1)
    r = np.clip(g.gamma(2., .42, n) + .34, .34, 3.1)
    late = g.uniform(0, .09, n)
    return p, v, r, late, g.uniform(0, 6.28, (n, 3))


def burst():
    import bmesh
    me = bpy.data.meshes.new('i')
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1)
    bm.verts.ensure_lookup_table()
    I = np.array([v.co for v in bm.verts])
    T = np.array([[v.index for v in f.verts] for f in bm.faces])
    bm.free()
    p, v, r, late, _ = grains()
    lump = np.random.default_rng(9).uniform(.72, 1.25, (len(p), len(I), 1))
    for i in [int(x) for x in os.environ.get('ONLY', ','.join(map(str, range(FRAMES)))).split(',')]:
        fresh()
        evening(1., front=.8)
        t = np.maximum(0, (i + .6) * .058 - late)[:, None]
        drag = (1 - np.exp(-1.25 * t)) / 1.25
        q = p + v * drag + np.array([0, 0, -1]) * 300 * t ** 2 / 2
        on = (q[:, 2] > -1) & (t[:, 0] > 0)
        fade = 1 - .5 * smooth(.45, .72, t[:, 0])
        C = (q[on][:, None] + I[None] * lump[on] * (r[on] * fade[on])[:, None, None]).reshape(-1, 3)
        F = (T[None] + (np.arange(on.sum()) * len(I))[:, None, None]).reshape(-1, 3)
        mesh('grains', C, F, sand('grain'), True)
        snap(f'spray{i}', W, H, MID)


if __name__ == '__main__':
    run({'burst': burst})
