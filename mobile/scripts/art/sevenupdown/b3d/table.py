"""The table and the glass dome.   python3 table.py [table back front] [px a unit]"""
from kit import *
from lib3d import Mat, area, bpy, fresh, gold, lathe, link, mathutils, mesh, rgb, text

FONT = os.environ.get('SLAB', os.path.join(HERE, '..', 'AlfaSlabOne.ttf'))
LOW = -17.                                                  # the big cloth, on which the black ring stands
BIG, BACK = 455., -275.                                     # the round table: its radius, and where its middle is
TABLE_BOX = (-330, -190, 330, 330)
DOME_BOX = (-130, -108, 130, 152)


def tube(profile, mat, at=(0, 0, 0), a0=0., a1=2 * math.pi, n=240):
    """A turned piece with the way along it and across it as its uv, so wood grain can run along."""
    v, f, uv = [], [], []
    run = [0.]
    for p, q in zip(profile, profile[1:]):
        run.append(run[-1] + math.dist(p, q))
    for (r, z) in profile:
        for i in range(n + 1):
            a = a0 + (a1 - a0) * i / n
            v.append((r * math.cos(a) + at[0], r * math.sin(a) + at[1], z + at[2]))
    for k in range(len(profile) - 1):
        for i in range(n):
            a = k * (n + 1) + i
            f.append((a, a + 1, a + n + 2, a + n + 1))
            r = (profile[k][0] + profile[k + 1][0]) / 2
            s = r * (a1 - a0) / n
            uv += [(i * s, run[k]), ((i + 1) * s, run[k]), ((i + 1) * s, run[k + 1]), (i * s, run[k + 1])]
    o = mesh('tube', v, f, mat, True)
    lay = o.data.uv_layers.new(name='uv')
    for l, p in zip(lay.data, uv):
        l.uv = p
    return o


def arc(cx, cz, r, a0, a1, n=14):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cz + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def wood(name, light, dark, along=.012, across=.34, rough=.22, uv=True, planks=None):
    """Polished wood: long streaks of light and dark under lacquer."""
    m = Mat(name, light, rough, 0., Coat_Weight=.8, Coat_Roughness=.06)
    tc = m.node('ShaderNodeTexCoord')
    mp = m.node('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (along, across, 1) if uv else (along, across, across)
    m.link(tc.outputs['UV' if uv else 'Object'], mp.inputs['Vector'])
    nz = m.node('ShaderNodeTexNoise', Scale=1., Detail=9., Roughness=.64, Distortion=.9)
    m.link(mp.outputs[0], nz.inputs['Vector'])
    c = m.ramp(nz.outputs[0], [(.30, dark), (.52, light), (.72, dark)])
    col = c.outputs[0]
    if planks:
        sep = m.node('ShaderNodeSeparateXYZ')
        m.link(tc.outputs['Object'], sep.inputs[0])
        md = m.node('ShaderNodeMath', operation='PINGPONG')
        m.link(sep.outputs['Y'], md.inputs[0])
        md.inputs[1].default_value = planks / 2
        r = m.ramp(md.outputs[0], [(0., '#050201'), (.045, '#ffffff')])
        col = m.mul(col, r.outputs[0])
    m.link(col, m.b.inputs['Base Color'])
    return m.m


def felt(name, stops, mid=(0, 0), reach=300., grain=.5, glow=0.):
    """Cloth: lighter in the middle, darker to the sides, with a fine nap."""
    m = Mat(name, '#ffffff', .94, 0., Sheen_Weight=.25, Sheen_Roughness=.5)
    geo = m.node('ShaderNodeNewGeometry')
    sub = m.node('ShaderNodeVectorMath', operation='SUBTRACT')
    sub.inputs[1].default_value = (*mid, 0)
    m.link(geo.outputs['Position'], sub.inputs[0])
    flat = m.node('ShaderNodeVectorMath', operation='MULTIPLY')
    flat.inputs[1].default_value = (1, 1, 0)
    m.link(sub.outputs[0], flat.inputs[0])
    ln = m.node('ShaderNodeVectorMath', operation='LENGTH')
    m.link(flat.outputs[0], ln.inputs[0])
    mr = m.node('ShaderNodeMapRange', From_Min=0., From_Max=reach)
    m.link(ln.outputs['Value'], mr.inputs[0])
    r = m.ramp(mr.outputs[0], stops)
    nz = m.node('ShaderNodeTexNoise', Scale=.55, Detail=4., Roughness=.75)
    m.link(geo.outputs['Position'], nz.inputs['Vector'])
    g = m.ramp(nz.outputs[0], [(.28, tuple([1 - .42 * grain] * 3)), (.72, (1., 1., 1.))])
    c = m.mul(r.outputs[0], g.outputs[0])
    m.link(c, m.b.inputs['Base Color'])
    if glow:
        m.link(c, m.b.inputs['Emission Color'])
        m.b.inputs['Emission Strength'].default_value = glow
    bp = m.node('ShaderNodeBump', Strength=.35 * grain, Distance=.5)
    m.link(nz.outputs[0], bp.inputs['Height'])
    m.link(bp.outputs[0], m.b.inputs['Normal'])
    return m.m


def light(k=1., black=False):
    w = bpy.data.worlds.new('w')
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs[0].default_value, bg.inputs[1].default_value = (*rgb('#b9c4c8'), 1), .20 * k
    if black:                                               # black behind the piece, but it still mirrors the grey room
        t = w.node_tree
        lp, mu = t.nodes.new('ShaderNodeLightPath'), t.nodes.new('ShaderNodeMath')
        mu.operation = 'MULTIPLY_ADD'
        t.links.new(lp.outputs['Is Camera Ray'], mu.inputs[0])
        mu.inputs[1].default_value, mu.inputs[2].default_value = -.20 * k, .20 * k
        t.links.new(mu.outputs[0], bg.inputs[1])
    area((-60, -40, 420), 300, 2.5e6 * k, '#fff2dc', (0, 0, 0), glossy=False)
    area((-300, -380, 230), 190, 1.1e6 * k, '#ffffff', (0, 0, 20), glossy=False)


def windows(k=1.):
    """What glass and lacquer mirror: two tall soft lamps in front, one wide behind."""
    for at, sx, sy, p in (((-400, 150, 330), 64, 210, 9.0e5), ((175, -50, 430), 52, 150, 6.0e5), ((-250, -330, 260), 46, 190, 3.6e5), ((330, 60, 210), 50, 200, 2.6e5), ((0, 420, 330), 420, 60, 3.6e5)):
        o = area(at, sx, p * k, '#ffffff', (0, 0, 60), size_y=sy)
        o.visible_diffuse = False


def table(px):
    fresh()
    light(1.)
    cloth = felt('cloth', [(0., '#0a8f5a'), (.30, '#046a41'), (.68, '#024027'), (1., '#012a1a')], (0, -30), 400., .5)
    n = 256
    mesh('cloth', [(0, BACK, LOW)] + [(BIG * math.cos(2 * math.pi * i / n), BACK + BIG * math.sin(2 * math.pi * i / n), LOW) for i in range(n)], [(0, i + 1, (i + 1) % n + 1) for i in range(n)], cloth)
    a0, a1 = math.radians(20), math.radians(160)
    rail = [(BIG - 2, LOW - 4)] + arc(BIG + 21, LOW + 9, 22, 180, 42, 20) + arc(BIG + 30, LOW + 2, 24, 46, -40, 10)
    tube(rail, wood('rail', '#7c3d12', '#2f1004', .011, .22, .2), (0, BACK, 0), a0, a1)
    tube(arc(BIG + .5, LOW + 1.4, 2.1, 200, -20, 10), gold('brass', '#ffcf66', rough=.2, grain=0., ao=3.), (0, BACK, 0), a0, a1)
    fl = mesh('floor', [(-900, -100, LOW - 40), (900, -100, LOW - 40), (900, 900, LOW - 40), (-900, 900, LOW - 40)], [(0, 1, 2, 3)], wood('floor', '#3a1209', '#150502', .006, .09, .34, False, 62.))
    fl.visible_shadow = False
    area((0, 330, 260), 260, 1.3e6, '#ffd9a8', (0, 330, -40), glossy=False)
    # the name, pressed into the cloth along the rail
    dark = Mat('press', '#01301d', .95).m
    lite = Mat('edge', '#12935c', .95).m
    for mat, dx, dz in ((lite, .9, .10), (dark, 0., .25)):
        word, R0 = '7 UP DOWN', BIG - 74
        w = {'7': .74, 'U': .80, 'P': .74, 'D': .80, 'O': .80, 'W': 1.08, 'N': .86, ' ': .42}
        size = 62.
        tot = sum(w[c] for c in word) * size
        at = -tot / 2
        for c in word:
            at += w[c] * size / 2
            if c != ' ':
                a = math.pi / 2 - at / R0
                o = text(c, FONT, size, mat, (R0 * math.cos(a) + dx, BACK + R0 * math.sin(a) - dx, LOW + dz), .02, 0.)
                o.rotation_euler = (0, 0, a - math.pi / 2)
            at += w[c] * size / 2
        for s in (-1, 1):                                   # a fine line with a diamond at each end
            for rr, t in ((R0 + 34, 1.2), (R0 - 34, 1.2)):
                o = tube([(rr - t, 0), (rr + t, 0)], mat, (dx, BACK - dx, LOW + dz), math.radians(56), math.radians(124), 120)
            a = math.pi / 2 - s * (tot / 2 + 30) / R0
            x, y = R0 * math.cos(a) + dx, BACK + R0 * math.sin(a) - dx
            mesh('dia', [(x - 15, y, LOW + dz), (x, y - 13, LOW + dz), (x + 15, y, LOW + dz), (x, y + 13, LOW + dz)], [(0, 1, 2, 3)], mat)
    return film('table', TABLE_BOX, px, 64, clear=False)


def ring():
    """The black lacquer foot with one fine gold line, and the bright cloth inside."""
    jet = Mat('jet', '#050506', .12, 0., Coat_Weight=1., Coat_Roughness=.03).m
    prof = [(GLASS - .5, -3), (GLASS + .5, 2.2)] + arc(GLASS + 5, 2.4, 4.4, 170, 20, 8) + [(GLASS + 11, 1.2)] + arc(GLASS + 19, -1.5, 8.5, 150, 30, 12) + arc(GLASS + 26, -11, 7.4, 62, -58, 14) + [(GLASS + 27, LOW)]
    tube(prof, jet, n=256)
    tube(arc(GLASS + 11.4, 1.5, 1.0, 180, 0, 8), gold('line', '#ffcf66', rough=.18, grain=0., ao=2.), n=256)
    n = 128
    mesh('in', [(0, 0, 0)] + [((GLASS + .5) * math.cos(2 * math.pi * i / n), (GLASS + .5) * math.sin(2 * math.pi * i / n), 0) for i in range(n)], [(0, i + 1, (i + 1) % n + 1) for i in range(n)],
         felt('in', [(0., '#63d84a'), (.42, '#35b23c'), (.78, '#127a2c'), (1., '#063c19')], (0, -6), 84., .5, .16))


def glass(front):
    """Thin dark glass: nearly clear in the middle, smoky at its edge, bright only where it mirrors a lamp. Only its near or only its far half is drawn."""
    m = bpy.data.materials.new('glass')
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    N, L = t.nodes.new, t.links.new
    geo, lw, fr = N('ShaderNodeNewGeometry'), N('ShaderNodeLayerWeight'), N('ShaderNodeFresnel')
    lw.inputs['Blend'].default_value, fr.inputs['IOR'].default_value = .30, 1.42
    clear, shine, smoke = N('ShaderNodeBsdfTransparent'), N('ShaderNodeBsdfGlossy'), N('ShaderNodeEmission')
    shine.inputs['Roughness'].default_value = .035
    smoke.inputs[0].default_value, smoke.inputs[1].default_value = (*rgb('#4c5a58'), 1), .5
    pw = N('ShaderNodeMath')
    pw.operation = 'POWER'
    L(lw.outputs['Facing'], pw.inputs[0])
    pw.inputs[1].default_value = 2.5
    sc = N('ShaderNodeMath')
    sc.operation = 'MULTIPLY_ADD'
    L(pw.outputs[0], sc.inputs[0])
    sc.inputs[1].default_value, sc.inputs[2].default_value = (.74, .015) if front else (.52, .05)
    a, b, c = N('ShaderNodeMixShader'), N('ShaderNodeMixShader'), N('ShaderNodeMixShader')
    L(sc.outputs[0], a.inputs[0])
    L(clear.outputs[0], a.inputs[1])
    L(smoke.outputs[0], a.inputs[2])
    weak = N('ShaderNodeMath')                              # the far half mirrors only a little, so the table can be seen through it
    weak.operation = 'MULTIPLY'
    L(fr.outputs[0], weak.inputs[0])
    weak.inputs[1].default_value = 1. if front else .45
    L(weak.outputs[0], b.inputs[0])
    L(a.outputs[0], b.inputs[1])
    L(shine.outputs[0], b.inputs[2])
    L(geo.outputs['Backfacing'], c.inputs[0])
    L((b if front else clear).outputs[0], c.inputs[1])
    L((clear if front else b).outputs[0], c.inputs[2])
    L(c.outputs[0], N('ShaderNodeOutputMaterial').inputs[0])
    r = GLASS + 2
    top, n = TUBE + GLASS + 2, 2.7                         # a smooth bell
    pts = []
    for i in range(61):
        a = math.pi / 2 * i / 60
        pts.append((r * max(1e-4, math.cos(a)) ** (2 / n), 2 + (top - 2) * math.sin(a) ** (2 / n)))
    o = tube(pts, m, n=220)
    o.visible_shadow = False
    return o


def back(px):
    fresh()
    light(1.)
    windows()
    ring()
    glass(False)
    n = 64
    o = mesh('catch', [(-400, -400, LOW), (400, -400, LOW), (400, 400, LOW), (-400, 400, LOW)], [(0, 1, 2, 3)], Mat('c', '#0c7a4a', .9).m)
    o.is_shadow_catcher = True
    return film('dome_back', DOME_BOX, px, 96)


def front(px):
    """Twice: once for what it covers, once on black for the light it throws back (stronger than its cover, so a picture with alpha alone would lose it)."""
    for name, black in (('dome_front', False), ('dome_front_k', True)):
        fresh()
        light(1., black)
        windows()
        glass(True)
        f = film(name, DOME_BOX, px, 128, clear=not black)
    return f


if __name__ == '__main__':
    what = [a for a in sys.argv[1:] if not a.replace('.', '').isdigit()] or ['table', 'back', 'front']
    k = [float(a) for a in sys.argv[1:] if a.replace('.', '').isdigit()]
    for w in what:
        print(globals()[w](k[0] if k else {'table': 1.7, 'back': 3., 'front': 3.}[w]), flush=True)
