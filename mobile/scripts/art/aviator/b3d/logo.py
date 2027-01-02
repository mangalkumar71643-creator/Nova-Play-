"""The game's name in red enamel on gold, with the gold wings and the star of the game's tile (our own letters, not another maker's script).
python3 logo.py"""
from plane import *  # noqa: F401,F403

FONT = os.path.join(HERE, '..', '..', '..', 'fonts', 'full', 'Montserrat_800ExtraBold_Italic.ttf')


def word(size, mat, z, depth, bevel, offset=0.):
    from lib3d import text
    return text('AVIATOR', FONT, size, mat, at=(0, 0, z), depth=depth, bevel=bevel, spacing=1.0, align='LEFT', res=8, offset=offset)


def slab(pts, z, d, mat, bevel=.5):
    n = len(pts)
    v = [(x, y, z) for x, y in pts] + [(x, y, z + d) for x, y in pts]
    f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = mesh('slab', v, f, mat)
    b = o.modifiers.new('b', 'BEVEL')
    b.width, b.segments = bevel, 4
    return o


def wings_of_gold(x, y, au, red, k=1.):
    """Three feathers to each side of a star."""
    for s in (-1, 1):
        for i, (r0, r1, a0, t) in enumerate(((7., 27., 8, 4.6), (6.6, 22., -8, 4.2), (6., 17., -24, 3.8))):
            a = math.radians(a0)
            u, v = np.array([math.cos(a), math.sin(a)]), np.array([-math.sin(a), math.cos(a)])
            p = [u * r0 - v * t * .32, u * (r0 * .5 + r1 * .5) - v * t * .50, u * r1 * .93 - v * t * .30, u * r1 + v * t * .30, u * (r0 * .45 + r1 * .55) + v * t * .50, u * r0 + v * t * .42]
            p = [(x + s * q[0] * k, y + q[1] * k) for q in p]
            slab(p if s > 0 else p[::-1], 1.2 + i * .9, 2.2, au, .55)
    st = []
    for i in range(10):
        r = (7.6 if i % 2 == 0 else 3.3) * k
        a = math.pi / 2 + i * math.pi / 5
        st.append((x + r * math.cos(a), y + r * math.sin(a)))
    slab(st, 3.2, 3.2, red, .7)


if __name__ == '__main__':
    fresh()
    red = Mat('red', '#e0102c', .2, 0., Coat_Weight=1., Coat_Roughness=.03, Specular_IOR_Level=.6, Emission_Color='#a00014', Emission_Strength=.12).m
    au = Mat('au', '#ffcb4a', .18, 1., Emission_Color='#c27a10', Emission_Strength=.22).m
    word(40, au, 0., 2.2, .5, offset=.85)
    word(40, red, 1.4, 3.2, .7)
    wings_of_gold(-27., .5, au, red, .92)
    world((('#1a0c06', .0), ('#5a3a1c', .42), ('#ffe2b0', .64), ('#ffffff', 1.)), .85)
    area((-40, 230, 150), 90, 620000, '#fff2dc', (70, 4, 0))
    area((200, -90, 160), 120, 110000, '#ff9a7a', (70, 0, 0))
    bpy.context.view_layer.update()
    V = np.vstack([np.array([o.matrix_world @ mathutils.Vector(c) for c in o.bound_box]) for o in bpy.data.objects if o.type in ('MESH', 'FONT', 'CURVE')])
    lo, hi = V.min(0)[:2] - 1.5, V.max(0)[:2] + 1.5
    print('logo', (hi - lo).round(1))
    at = (*((lo + hi) / 2), 0.)
    w, h = hi - lo
    camera((-w / 2, -h / 2, w / 2, h / 2), 480 / w, 'logo', int(os.environ.get('SAMPLES', 96)), far=900., elev=0., at=at)
