"""The name, the panel between the wheel and the reels, the great green button (and its red twin), its arrow, and a gold coin.
python3 signs.py [logo panel spin stop arrow coin x2 x3 x5 x8 x20 ...]"""
from kit import *
from buttons import d_auto, d_bet, d_turbo, sign  # noqa: E402  (Garuda Gold's signs)


def logo():
    """MONEY COMING, bent like the foot of the wheel: gold letters on ruby and gold."""
    fresh()
    w, h = 330, 72
    c = bpy.data.curves.new('bow', 'CURVE')
    c.dimensions = '2D'
    sp = c.splines.new('POLY')
    R = 640.
    pts = [(R * math.sin(a), R - R * math.cos(a)) for a in np.linspace(-.30, .30, 90)]
    sp.points.add(len(pts) - 1)
    for p, (x, y) in zip(sp.points, pts):
        p.co = (x, y, 0, 1)
    bow = link(bpy.data.objects.new('bow', c))
    bow.hide_render = True
    size = 46
    face = shaded('face', [(.0, '#c86400'), (.28, '#ffa910'), (.52, '#ffd84a'), (.74, '#fff8cf'), (1., '#ffe588')], -15, 24, .15, .5, .46)
    ruby = enamel('ruby', '#c40018', rough=.1, glow=.16)
    rim = bright('rim', '#ffd25c', .15, 1.6)
    dark = Mat('dark', '#240004', .5).m
    for mat, off, z, d, b in ((dark, 4.4, 0., 1.0, .5), (rim, 3.5, 2.6, 1.2, .8), (ruby, 2.1, 5.4, .9, .4), (face, 0., 8.4, 1.5, 1.0)):
        o = text('MONEY COMING', LILITA, size, mat, (0, 0, z), d, b, spacing=1.06, offset=off)
        o.data.follow_curve = bow
        o.data.align_x = 'CENTER'
    # Blender starts the text at the middle of the line when it is centred; set the whole name in the middle of the picture
    bpy.context.view_layer.update()
    fs = [o for o in bpy.context.scene.objects if o.type == 'FONT']
    p = [o.matrix_world @ mathutils.Vector(q) for o in fs for q in o.bound_box]
    x0, x1, y0, y1 = min(v.x for v in p), max(v.x for v in p), min(v.y for v in p), max(v.y for v in p)
    print('logo', x0, x1, y0, y1)
    k = min((w - 4) / (x1 - x0), (h - 4) / (y1 - y0), 1.)
    top = bpy.data.objects.new('all', None)
    link(top)
    for o in fs:
        o.parent = top
    top.scale = (k, k, 1)
    top.location = (-(x0 + x1) / 2 * k, -(y0 + y1) / 2 * k, 0)
    stage(1.05)
    shot('logo', w, h, SC, SM)


def panel():
    """412 x 92 units: a board of ruby leather in gold, a black glass for the words on top and a long bed for the five badges below."""
    fresh()
    w, h = 412, 92
    g = bright(light='#ffdb70', deep='#7a3804', rough=.17)
    line = [(-199, 39), (-199, -39), (199, -39), (199, 39)]
    dense = []
    for p, q in zip(line, line[1:] + line[:1]):
        k = max(1, int(math.dist(p, q) / 5))
        dense += [(p[0] + (q[0] - p[0]) * i / k, p[1] + (q[1] - p[1]) * i / k) for i in range(k)]
    prof = [(-6.4, -6), (-6.4, 3), (-5.4, 6), (-3.4, 7), (-1.6, 5.6), (-.6, 6.6), (1.6, 9.8), (3.6, 9.6), (5.2, 6.4), (5.8, 3), (5.8, -8)]
    sweep('frame', dense, prof, g, 2., closed=True)
    # leather with a small woven pattern
    px = 3
    X, Y = np.meshgrid(np.linspace(-w / 2, w / 2, w * px), np.linspace(h / 2, -h / 2, h * px))
    z = 1.3 * (np.abs(np.sin(math.pi * (X + Y) / 9.)) * np.abs(np.sin(math.pi * (X - Y) / 9.))) ** .5 - 3.2
    lea = Mat('leather', '#8a0a14', .42, 0., Coat_Weight=.4, Coat_Roughness=.3)
    ao = lea.node('ShaderNodeAmbientOcclusion', samples=4, Distance=4.)
    rp = lea.ramp(ao.outputs['AO'], [(.3, '#260004'), (.95, '#a8101c')])
    lea.link(rp.outputs[0], lea.b.inputs['Base Color'])
    keep = Paint(w, h, px).rect(6, 6, w - 6, h - 6).mask() > .5
    field(z, w, h, lea.m, name='leather', keep=keep)
    for (x0, y0, x1, y1, notch), mat in (((-176, 2, 176, 32.5, 6), Mat('glass', '#060102', .5, 0., Specular_IOR_Level=.12).m), ((-176, -33.5, 176, -3, 6), Mat('bed', '#2a0306', .5, 0., Specular_IOR_Level=.15).m)):
        pts = plaque(x0, y0, x1, y1, notch)
        slab('plate', pts, -3, 1.4, mat, .4, 2)
        sweep('edge', pts, [(-1.9, -2), (-1.9, 2.4), (-1.0, 3.9), (0, 4.4), (1.0, 3.9), (1.9, 2.4), (1.9, -2)], g, 0., closed=True)
        for sx in (x0, x1):
            for sy in (y0, y1):
                balls([(sx, sy)], 2.3, 2.6, g)
        for s, x in ((-1, x0), (1, x1)):                    # a small ruby at both ends
            y = (y0 + y1) / 2
            lathe([(4.2, 0), (4.0, 3.6), (2.9, 5.0), (2.2, 4.2)], g, (x + s * 8.5, y, 0), 40)
            balls([(x + s * 8.5, y)], 2.5, 3.2, enamel('r', '#d8001c', rough=.06, glow=.2), .8)
    stage(1.1)
    shot('panel', w, h, SC, SM)


def button(name, main_, deep, pale):
    """A thick round button of glass on a gold foot, seen a little from below its edge. 120 x 126 units."""
    fresh()
    w, h = 120, 126
    top = bpy.data.objects.new('all', None)
    link(top)
    before = set(bpy.context.scene.objects)
    g = bright(light='#ffd566', deep='#7a3804', rough=.16)
    lathe([(50, -14), (54, -12), (56, -6), (56, 2), (54.6, 6.5), (51.5, 8.6), (48.6, 7.4), (47.4, 5.0)], g, n=220)
    balls([polar(51.6, i * 7.5) for i in range(48)], 1.7, 7.9, g)
    lathe([(47.6, 4.5), (46.6, 7.4), (45.2, 8.2), (43.8, 6.5), (43.6, 2)], g, n=220)
    m = Mat('glass', main_, .22, 0., Coat_Weight=.7, Coat_Roughness=.16, Specular_IOR_Level=.5)
    tc = m.node('ShaderNodeTexCoord')
    flat = m.node('ShaderNodeVectorMath', operation='MULTIPLY_ADD')
    flat.inputs[1].default_value, flat.inputs[2].default_value = (1, 1, 0), (0, 9, 0)
    m.link(tc.outputs['Object'], flat.inputs[0])
    ln = m.node('ShaderNodeVectorMath', operation='LENGTH')
    m.link(flat.outputs[0], ln.inputs[0])
    mr = m.node('ShaderNodeMapRange', From_Min=0, From_Max=54)
    m.link(ln.outputs['Value'], mr.inputs[0])
    rp = m.ramp(mr.outputs[0], [(0., pale), (.52, main_), (1., deep)])
    m.link(rp.outputs[0], m.b.inputs['Base Color'])
    m.link(rp.outputs[0], m.b.inputs['Emission Color'])
    m.b.inputs['Emission Strength'].default_value = .20
    dome = [(44, 3), (44, 9), (43, 13.4), (40.6, 16.8), (37, 18.8)] + [(36 * q, 19.1 + 2.6 * (1 - q * q)) for q in np.linspace(1, .001, 14)]
    lathe(dome, m.m, n=220)
    # a shallow groove where the arrow runs
    lathe([(34.4, 19.4), (33.6, 20.1), (32.8, 19.6)], Mat('ring', deep, .2, 0., Coat_Weight=1.).m, n=200)
    lathe([(21.4, 20.9), (20.6, 21.6), (19.8, 21.2)], Mat('ring2', deep, .2, 0., Coat_Weight=1.).m, n=200)
    for o in set(bpy.context.scene.objects) - before:
        o.parent = top
    top.rotation_euler = (math.radians(-21), 0, 0)
    top.location = (0, 2, 0)
    stage(1.0)
    shot(name, w, h, SC, SM)


def arrow():
    """The arrow on the button, 76 x 76 units, face on: the app lays it down and turns it."""
    fresh()
    w = 76
    P = Paint(w, w)
    c, r = w / 2, 27.
    for a0, a1 in ((-66, 56), (114, 236)):
        q = [(c + r * math.sin(math.radians(a)), c - r * math.cos(math.radians(a))) for a in np.linspace(a0, a1, 70)]
        P.line(q, 5.0)
        P.circle(*q[0], 2.5)
        a = math.radians(a1)
        (x, y), t, n = q[-1], (math.cos(a), math.sin(a)), (math.sin(a), -math.cos(a))
        P.poly([(x + n[0] * 7, y + n[1] * 7), (x - n[0] * 7, y - n[1] * 7), (x + t[0] * 10.5, y + t[1] * 10.5)])
    m = Mat('gold', '#ffe27a', .18, .6)
    m.b.inputs['Emission Color'].default_value = (*rgb('#ffd75a'), 1)
    m.b.inputs['Emission Strength'].default_value = .40
    field(P.round(3.0, 2.2) + 2, w, w, m.m, name='arrow', keep=P.mask() > .05)
    stage(1.)
    shot('arrow', w, w, SC, SM)


def coin():
    """A gold piece with the rupee sign, face on and leaning a little: the app turns it over (a mirror does for that)."""
    fresh()
    g = bright(light='#ffe08a', deep='#c87c14', rough=.24, ao=1.)
    top = bpy.data.objects.new('all', None)
    link(top)
    before = set(bpy.context.scene.objects)
    r = 20.5
    lathe([(r, -1.6), (r, 1.9), (r - .6, 2.8), (r - 2.2, 3.1), (r - 3.4, 2.3), (r - 4.0, 1.5), (.01, 1.5)], g, n=160)
    balls([polar(r - 5.4, i * 15) for i in range(24)], .55, 1.6, g)
    edge = Mat('e', '#7a3a00', .5, .3).m
    text('₹', SANS, 38, edge, (0, -.4, 1.7), .4, .15, offset=.5)
    text('₹', SANS, 39, shaded('s', GOLD_TEXT, -11, 11, .2, .5, .45), (0, -.4, 2.8), .7, .3)
    for o in set(bpy.context.scene.objects) - before:
        o.parent = top
    top.rotation_euler = (math.radians(-10), 0, math.radians(9))
    stage(1.3)
    shot('coin', 46, 46, SC, SM)


def times(n):
    """What the wheel stopped on, 150 x 90 units: it springs up over the wheel in the letters of the name."""
    fresh()
    w, h = 150, 90
    face = shaded('face', [(.0, '#c86400'), (.28, '#ffa910'), (.52, '#ffd84a'), (.74, '#fff8cf'), (1., '#ffe588')], -30, 32, .15, .5, .46)
    ruby = enamel('ruby', '#c40018', rough=.1, glow=.16)
    rim = bright('rim', '#ffd25c', .15, 1.6)
    dark = Mat('dark', '#240004', .5).m
    for mat, off, z, d, b in ((dark, 5.6, 0., 1.4, .6), (rim, 4.4, 3.0, 1.6, 1.0), (ruby, 2.6, 6.4, 1.2, .5), (face, 0., 10., 2.0, 1.4)):
        o = text(f'{n}x', LILITA, 84, mat, (0, 0, z), d, b, spacing=1.05, offset=off)
    bpy.context.view_layer.update()
    fs = [o for o in bpy.context.scene.objects if o.type == 'FONT']
    p = [fs[-1].matrix_world @ mathutils.Vector(q) for q in fs[-1].bound_box]
    for o in fs:
        o.location.x, o.location.y = -(min(v.x for v in p) + max(v.x for v in p)) / 2, -(min(v.y for v in p) + max(v.y for v in p)) / 2
    stage(1.05)
    shot(f'x{n}', w, h, SC, SM)


def small(name, draw, on=False):
    """The round side buttons, 56 x 56 units: ruby glass in a beaded gold rim, green and lit while it is on."""
    fresh()
    w = 56
    g = bright(light='#ffd566', deep='#7a3804', rough=.16)
    lathe([(21.2, 2), (21.6, 5.0), (22.8, 6.6), (24.4, 6.2), (25.4, 4.2), (26.2, 1.4), (26.2, -4)], g, n=180)
    balls([polar(23.6, i * 9) for i in range(40)], 1.0, 6.3, g)
    main_, deep = ('#14b84c', '#014a1a') if on else ('#b80a1e', '#3c0006')
    lathe([(21.6, 2.4), (20.4, 3.2), (16, 4.0), (8, 4.6), (.01, 4.8)], enamel('glass', deep, main_, 0, 21, rough=.12, glow=.22 if on else .12), n=180)
    m = Mat('sign', '#ffe27a', .16, .6)
    m.b.inputs['Emission Color'].default_value = (*rgb('#ffd75a'), 1)
    m.b.inputs['Emission Strength'].default_value = .55 if on else .36
    P = Paint(w, w)
    draw(P, w / 2)
    sign(P, w, m.m, h=2.2, w=1.3, z=4.4)
    stage(1.)
    shot(name, w, w, SC, SM)


if __name__ == '__main__':
    main({**{f'x{n}': (lambda n=n: times(n)) for n in (2, 3, 5, 8, 20)}, 'logo': logo, 'panel': panel, 'spin': lambda: button('spin', '#0a9a38', '#013a14', '#1fd05a'), 'stop': lambda: button('stop', '#c40a20', '#400006', '#f02a3c'), 'arrow': arrow, 'coin': coin, 'bet': lambda: small('bet', d_bet), 'auto': lambda: small('auto', d_auto), 'auto-on': lambda: small('auto-on', d_auto, True), 'turbo': lambda: small('turbo', d_turbo), 'turbo-on': lambda: small('turbo-on', d_turbo, True)})
