"""The wheel of Money Coming: the disc that turns (20 fields), the coin in its middle and the hand over it.   python3 wheel.py [disc hub hand]"""
from kit import *

R = 122.                                                    # a little of it goes under the ring


def disc():
    fresh()
    g = bright(light='#ffcf5e')
    mats = {'green': enamel('green', '#08a03a', '#013c13', HUB, 112, glow=.14), 'gold': enamel('cream', '#ffd65c', '#c47408', HUB, 112, rough=.2, glow=.26), 'red': enamel('red', '#e8061e', '#560008', HUB, 112, glow=.20)}
    n = len(WHEEL)
    step = 360 / n
    for i, x in enumerate(WHEEL):
        kind = 'red' if x == 20 else 'green' if i % 2 == 0 else 'gold'
        # each field is a shallow shell: it rises a little to its middle
        v, f = [], []
        cols, rows = 10, 14
        for c in range(cols + 1):
            for r in range(rows + 1):
                q = HUB - 2 + (116.5 - HUB + 2) * r / rows
                t = c / cols
                v.append((*polar(q, (i - .5 + t) * step), 1.6 * math.sin(math.pi * t) ** .7 + .2))
        for c in range(cols):
            for r in range(rows):
                k = c * (rows + 1) + r
                f.append((k, k + 1, k + rows + 2, k + rows + 1))
        mesh(f'field{i}', v, f, mats[kind], True)
        a = (i - .5) * step
        b = box(HUB - 2, -.75, 116.5, .75, 1.0, 3.1, g, .45, 3, rot=0)
        b.location = (*polar((116.5 + HUB - 2) / 2, a), 0)
        b.rotation_euler = (0, 0, math.radians(90 - a))
        s = f'{x}x'
        size, sx = (25, .94) if x < 10 else (23.5, .74)
        y = 96.5
        m = {'green': enamel(f't{i}', '#fff0b4', rough=.2, glow=.42), 'gold': Mat(f't{i}', '#00330f', .7, 0., Specular_IOR_Level=.1).m, 'red': enamel(f't{i}', '#ffdf5a', rough=.2, glow=.46)}[kind]
        under = Mat(f'u{i}', '#012a0e' if kind == 'green' else '#8a4a00' if kind == 'gold' else '#3a0006', .4).m
        for mat, off, z, d in ((under, .9, 2.6, .5), (m, 0., 3.5, .7))[1 if kind == 'gold' else 0:]:
            o = text(s, LILITA, size, mat, (*polar(y, i * step), z), d, .32, offset=off, spacing=.98)
            o.rotation_euler = (0, 0, -math.radians(i * step))
            o.scale = (sx, 1.06, 1)
    # the rim with its pins, and the turned rings round the middle
    lathe([(115.4, 1), (116, 3.6), (117.4, 4.6), (119, 4.2), (120.4, 3.2), (R, 3.0), (R, -3)], g, n=240)
    balls([polar(113.2, (i + .5) * step) for i in range(n)], 2.5, 3.2, g)
    lathe([(HUB - 4, 2.0), (HUB + 3.5, 2.6), (HUB + 5.5, 4.6), (HUB + 7.5, 4.8), (HUB + 9, 2.6), (HUB + 9.4, .4)], g, n=200)
    balls([polar(HUB + 12.6, i * 9) for i in range(40)], 1.25, 1.9, g)
    even(.60)
    shot('disc', R * 2, R * 2, SC * 1.1, SM)


def rupee(size, mat, z, d=1.0, b=.5, y=0., off=0.):
    return text('₹', SANS, size, mat, (0, y, z), d, b, offset=off)


def hub():
    """The coin in the middle; it stands still, so the light on it may come from one side."""
    fresh()
    g = bright(rough=.17)
    r = HUB + 3
    lathe([(r, -4), (r, 4), (r - .8, 7.0), (r - 2.8, 8.8), (r - 5., 8.2), (r - 6.2, 5.6), (r - 6.6, 4.6)], g, n=180)
    lathe([(r - 6.2, 4.4), (r - 9.8, 5.0), (r - 10.2, 4.6)], enamel('g', '#08903a', rough=.1), n=180)
    balls([polar(r - 8.3, i * 15) for i in range(24)], 1.1, 4.9, g)
    lathe([(r - 10., 4.2), (r - 10.6, 6.4), (r - 11.6, 7.0), (r - 12.6, 6.0), (r - 13., 4.4)], g, n=180)
    lathe([(r - 12.6, 4.4), (r * .3, 5.6), (0.01, 5.9)], enamel('deep', '#046a28', '#0aa244', 0, r - 12, rough=.08, glow=.10), n=180)
    edge = Mat('e', '#3a1a00', .4, .6).m
    rupee(46, edge, 6.0, .6, .2, -.5, .55)
    rupee(47, shaded('r', GOLD_TEXT, -13, 13, .14, .6, .50), 7.4, 1.0, .35, -.5)
    stage(.95)
    shot('hub', r * 2 + 4, r * 2 + 4, SC, SM)


def hand():
    """The hand at the top: a cut ruby in gold that points down at the field that counts."""
    fresh()
    W, H = 60, 66
    g = bright(rough=.16)
    shape = [(-23, 17), (-15, 27), (15, 27), (23, 17), (0, -28)]
    slab('back', [(x * 1.0, y * 1.0) for x, y in shape], -3, 3.6, g, 1.8, 5)
    inner = [(x * .74, y * .74 + 1.2) for x, y in shape]
    o = [(x, y, 3.2) for x, y in inner]
    m = [(x * .55, y * .55 + 3.0, 8.6) for x, y in inner]
    ruby = Mat('ruby', '#c00018', .05, 0., Coat_Weight=1., Coat_Roughness=.02, Specular_IOR_Level=.9)
    at = ruby.t.nodes.new('ShaderNodeAttribute')
    at.attribute_name = 'tone'
    ruby.link(at.outputs['Color'], ruby.b.inputs['Base Color'])
    ruby.link(at.outputs['Color'], ruby.b.inputs['Emission Color'])
    ruby.b.inputs['Emission Strength'].default_value = .38
    n = len(inner)
    v, f, tone = o + m, [], []
    for i in range(n):
        j = (i + 1) % n
        k = len(v)
        v.append(tuple((np.array(o[i]) + o[j] + m[i] + m[j]) / 4 + (0, 0, 1.0)))
        t = (.55, 1.25, .72, .38, .95)[i % 5]
        for a, b, q in ((i, j, t), (j, n + j, t * .7), (n + j, n + i, t * 1.25), (n + i, i, t * .85)):
            f.append((a, b, k))
            tone.append(q)
    c = len(v)
    v.append((0, 3.6, 9.2))
    for i in range(n):
        f.append((n + i, n + (i + 1) % n, c))
        tone.append((1.0, 1.5, 1.1, .6, .8)[i % 5])
    gem = mesh('gem', v, f, ruby.m)
    base = np.array(rgb('#d80020'))
    col = np.array([[*(np.minimum(1, base * q + max(0, q - 1) * .30)), 1] for q in tone], np.float32)
    gem.data.attributes.new('tone', 'FLOAT_COLOR', 'FACE').data.foreach_set('color', col.ravel())
    line = [(x * .80, y * .80 + .9) for x, y in shape]
    balls(along(line + line[:1], 3.4)[:-1], 1.25, 4.4, g)
    # a small crown of three balls on top
    for x, y, r in ((-9, 29.5, 2.6), (0, 30.5, 3.2), (9, 29.5, 2.6)):
        balls([(x, y)], r, 2.4, g)
    stage(1.)
    shot('hand', W, H, SC, SM)


if __name__ == '__main__':
    main({'disc': disc, 'hub': hub, 'hand': hand})
