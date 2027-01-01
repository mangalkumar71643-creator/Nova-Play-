"""The stone and gold of the Garuda Gold machine, in units of the 412-wide machine:
  title   412 x 46   the carved beam with the name in gold
  lamp-off / lamp-on  100 x 36   the NUDGE lamp at its right end
  frame   412 x 240  the pillars round the reels (see-through openings), gold trim, the ledge below
  reels   294 x 228  what is behind the three reels;  mult 76 x 228  the red column of the multiplier reel
  window  86 x 56    the gold frame of the coin that counts
  deck    412 x 330  the temple steps under the controls (the top line joins the ledge; the foot runs out of the screen)
python3 machine.py [names]"""
import sys
from relief import *
from lib3d import *
from gems import *
from symbols import light, HERE

SERIF = os.path.join(HERE, 'fonts', 'CinzelDecorative-Black.ttf')
# openings of the frame: its own y runs down from the top of the picture, the reels begin 6 units down
RX0, RX1, MX0, MX1, RY0, RY1 = 16, 310, 320, 396, 6, 234


def sandstone(name='sand', light_='#b47c58', dark='#6a3e2a', **k):
    k = dict(dict(scale=.075, bump=.55, ao=5.), **k)
    return stone(name, light_, dark, **k)


def warm(k=1.0):
    """The evening light on the stone: warm from the upper left, a cool breath from the right."""
    world((('#1a0c08', 0), ('#7a4a2c', .45), ('#c8906a', .6), ('#ffe2c0', 1.)), .62 * k)
    area((-160, 190, 170), 120, 620000 * k, '#ffe6c4')
    area((230, 60, 120), 80, 90000 * k, '#b8a0e8')


def up(y, h):
    """A y that runs down from the top of an h-high picture, as the world's y."""
    return h / 2 - y


def title():
    fresh()
    W, H = 412, 46
    px = 8
    P = Paint(W, H, px).rect(0, 0, W, 6.4)
    z = P.bevel(7.0, 2.0)
    z = np.maximum(z, Paint(W, H, px).rect(0, 7.2, W, 9.4).round(4.8, 1.0))
    z = np.maximum(z, Paint(W, H, px).rect(0, 39.2, W, 46).bevel(7.0, 2.0))
    z = np.maximum(z, Paint(W, H, px).rect(0, 36.4, W, 38.4).round(4.8, 1.0))
    # the field: lotus petals side by side, carved flat
    P = Paint(W, H, px)
    for i in range(0, 23):
        x = 9 + i * 18
        for r, w in ((11.5, 1.1), (7.6, .9)):
            pts = [(x - r * .72 + r * .72 * 2 * t, 35.6 - r * 2.0 * math.sin(math.pi * t) ** .62) for t in np.linspace(0, 1, 24)]
            P.line(pts, w)
        P.circle(x, 29.5, 1.5)
        P.circle(x + 9, 13.2, 1.0)
    z = np.maximum(z, 1.6 + P.round(1.5, .55))
    field(z, W, H, sandstone('beam', '#8e5c44', '#4e2c22', bump=.45, ao=4.))
    g = gold('thin', '#ffcf5a', rough=.2, grain=0)
    for y in (6.9, 38.9):
        box(-W / 2 - 2, up(y + .55, H), W / 2 + 2, up(y - .55, H), 4, 6.4, g, bevel=.4, seg=3)
    # the name: small capitals, two tall initials, a gem set in each A
    gm = Mat('name', '#ffd24a', .15, .9)
    geo = gm.node('ShaderNodeNewGeometry'); sep = gm.node('ShaderNodeSeparateXYZ')
    gm.link(geo.outputs['Position'], sep.inputs[0])
    mr = gm.node('ShaderNodeMapRange', From_Min=-12., From_Max=13.)
    gm.link(sep.outputs['Y'], mr.inputs[0])
    rp = gm.ramp(mr.outputs[0], [(.0, '#d87400'), (.36, '#ffb41a'), (.62, '#ffe05a'), (1., '#fff9c8')])
    gm.link(rp.outputs[0], gm.b.inputs['Base Color']); gm.link(rp.outputs[0], gm.b.inputs['Emission Color'])
    gm.b.inputs['Emission Strength'].default_value = .34
    edge = Mat('edge', '#3c1402', .35, 0., Coat_Weight=.4).m
    side = gold('side', '#e89a28', deep='#4a1c02', rough=.25, grain=0)
    cx = -40
    for mat, off, zz, d, b in ((edge, 1.35, 5.2, 1.0, .35), (side, .55, 7.2, 1.3, .35), (gm.m, .0, 9.6, .7, .55)):
        o = text('GaruDa GolD', SERIF, 33, mat, (cx, up(23.2, H), zz), d, b, spacing=1.0, offset=off, name='n%d' % zz)
        o.scale = (1.0, 1.06, 1)
    light(.95)
    area((-160, 120, 170), 140, 620000, '#ffe6c4', glossy=False)
    area((140, 120, 170), 120, 260000, '#ffd8b0', glossy=False)
    shot('title', W, H, SC, SM)


def lamp(on):
    fresh()
    W, H = 100, 38
    z = Paint(W, H).rect(.6, .6, W - .6, H - .6, 2.4).bevel(4.0, 1.6)
    P = Paint(W, H).rect(.6, .6, W - .6, H - .6, 2.4).rect(6.4, 6.4, W - 6.4, H - 6.4, 2., 0)
    rim = P.round(3.0, 2.6)
    boss = 0
    P = Paint(W, H)
    for x in (6.4, W - 6.4):
        for y in (6.4, H - 6.4):
            P.rect(x - 5.6, y - 5.6, x + 5.6, y + 5.6, 2.2)
    boss = P.bevel(5.2, 1.8)
    P = Paint(W, H)
    for x in (6.4, W - 6.4):
        for y in (6.4, H - 6.4):
            P.circle(x, y, 2.5)
    boss = boss + P.round(1.6, 1.8)
    mid = Paint(W, H).rect(8.4, 8.4, W - 8.4, H - 8.4, 1.4).mask()
    z = np.maximum(z + rim, boss) - mid * 2.2
    field(z, W, H, sandstone('lamp', '#a8745a', '#5e3628'))
    if on:
        p = Mat('glass', '#c0106a', .12, 0., Coat_Weight=1.)
        p.b.inputs['Emission Color'].default_value = (*rgb('#ff1e8a'), 1)
        p.b.inputs['Emission Strength'].default_value = 1.15
        box(-W / 2 + 9, -H / 2 + 9, W / 2 - 9, H / 2 - 9, 1.0, 2.6, p.m, bevel=.8)
    else:
        p = Mat('glass', '#4a2a22', .5, 0., Coat_Weight=.5, Coat_Roughness=.3)
        box(-W / 2 + 9, -H / 2 + 9, W / 2 - 9, H / 2 - 9, 1.0, 2.6, p.m, bevel=.8)
    f = os.path.join(HERE, 'fonts', 'LilitaOne-Regular.ttf')
    if on:
        m = Mat('t', '#fff2b0', .2, 0.)
        m.b.inputs['Emission Color'].default_value = (*rgb('#ffe98a'), 1)
        m.b.inputs['Emission Strength'].default_value = 1.5
        text('NUDGE', f, 19, Mat('e', '#5a0030', .4).m, (0, -.2, 3.0), .6, .3, offset=1.1, spacing=1.06)
        text('NUDGE', f, 19, m.m, (0, -.2, 4.4), .5, .4, spacing=1.06)
        area((0, 0, 60), 60, 26000, '#ff80c0')
    else:
        text('NUDGE', f, 19, Mat('t', '#8a5a48', .5, 0., Coat_Weight=.3).m, (0, -.2, 2.9), .5, .35, spacing=1.06)
    warm(1.3)
    area((-60, 70, 110), 90, 130000, '#ffe6c4', glossy=False)
    shot('lamp-on' if on else 'lamp-off', W, H, SC, SM)


def pillar(x0, x1, mat, trim, hx):
    """A carved side pillar from the beam to the ledge; `hx` is the side that looks at the reels (1 right, -1 left)."""
    H = 240
    y = lambda v: up(v, H)
    c = (x0 + x1) / 2
    box(x0, y(232), x1, y(8), -6, 5.0, mat, bevel=1.2)
    for a, b, wd, z in ((-2, 4, 1.2, 8.4), (4, 8.5, .3, 7.4), (8.5, 12.5, 1.0, 8.2), (12.5, 15, -.2, 6.8)):        # the capital
        box(x0 - wd, y(b), x1 + wd, y(a), -6, z, mat, bevel=.9)
    for a, b, wd, z in ((217, 220, -.2, 6.8), (220, 224, .8, 8.2), (224, 229, .3, 7.4), (229, 242, 1.2, 9.0)):        # the foot
        box(x0 - wd, y(b), x1 + wd, y(a), -6, z, mat, bevel=.9)
    w = (x1 - x0)
    if w > 11:
        box(x0 + 2.6, y(214), x1 - 2.6, y(18), 4, 6.6, mat, bevel=.8)                                          # the panel on its face
        for v in range(8):                                                                                       # diamonds and beads down the panel
            yy = 29 + v * 24.8
            k = Paint(8, 20, 10)
            k.poly([(4, 1.5), (7.2, 10), (4, 18.5), (.8, 10)]).poly([(4, 4.6), (5.9, 10), (4, 15.4), (2.1, 10)], 0)
            q = k.round(1.3, .8) + Paint(8, 20, 10).circle(4, 10, 1.2).round(1.0, 1.0)
            field(np.where(q > .02, 6.4 + q, 3), 8, 20, trim, (c, y(yy), 0))
    else:
        for v in range(9):
            lathe([(0.001, 2.2), (1.1, 1.9), (1.9, 1.0), (2.1, 0), (2.1, -1)], trim, (c, y(28 + v * 23), 5.0), 32)


def frame():
    fresh()
    W, H = 412, 240
    m = sandstone('pillar', '#a87254', '#5a3424')
    g = gold('trim', '#ffc84e', deep='#5a2804', rough=.2, grain=0, ao=1.6)
    y = lambda v: up(v, H)
    X = lambda v: v - W / 2
    pillar(X(0), X(13.4), m, g, 1)
    pillar(X(398.6), X(412), m, g, -1)
    pillar(X(312.2), X(317.8), m, g, 0)
    box(X(-6), y(7.0), X(418), y(-6), -8, 4.6, m, bevel=.8)                                  # under the beam (in its shade)
    box(X(-6), y(246), X(418), y(235.6), -8, 10, m, bevel=1.4)                               # the ledge the reels stand on
    for a, b in ((RX0, RX1), (MX0, MX1)):                                                    # gold round the openings
        pts = [(X(a) - 1.3, y(RY0) + 1.0), (X(b) + 1.3, y(RY0) + 1.0), (X(b) + 1.3, y(RY1) - 1.0), (X(a) - 1.3, y(RY1) - 1.0)]
        for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
            lo, hi = (min(x0, x1) - 1.3, min(y0, y1) - 1.3), (max(x0, x1) + 1.3, max(y0, y1) + 1.3)
            box(lo[0], lo[1], hi[0], hi[1], 1, 7.6, g, bevel=.9, seg=4)
    warm(1.5)
    area((-160, 120, 170), 140, 600000, '#ffe6c4', glossy=False)
    shot('frame', W, H, SC, SM)


def reels():
    """Dark carved wood behind the tiles, with a groove between two reels."""
    fresh()
    W, H = 294, 228
    z = np.zeros((H * 4, W * 4), np.float32)
    for i in range(3):
        z = np.maximum(z, Paint(W, H, 4).rect(i * 98 + 1.2, -4, i * 98 + 96.8, H + 4, 0).bevel(3.0, 1.2))
    field(z, W, H, sandstone('wood', '#4a2618', '#1e0c08', bump=.3))
    warm(.55)
    shot('reels', W, H, max(1.5, SC * .7), SM, clear=False)


def mult():
    """The red column: lacquer with a carved lattice and gold beads."""
    fresh()
    W, H = 76, 228
    P = Paint(W, H)
    for r in range(-1, 12):
        for c in range(-1, 5):
            x, y = 2 + c * 24 + (12 if r % 2 else 0), r * 22.8 + 11.4
            P.line([(x, y - 11.4), (x + 12, y), (x, y + 11.4), (x - 12, y), (x, y - 11.4)], 1.0)
            P.line([(x, y - 7.2), (x + 7.6, y), (x, y + 7.2), (x - 7.6, y), (x, y - 7.2)], .55)
            P.circle(x, y, 1.5)
    m = Mat('red', '#8a0a1c', .32, 0., Coat_Weight=.6, Coat_Roughness=.1)
    oc = m.node('ShaderNodeAmbientOcclusion', samples=4, Distance=2.)
    rp = m.ramp(oc.outputs['AO'], [(.35, '#2a0006'), (.9, '#a00c22')])
    m.link(rp.outputs[0], m.b.inputs['Base Color'])
    field(P.round(1.1, .5), W, H, m.m)
    warm(.85)
    shot('mult', W, H, max(1.5, SC * .7), SM, clear=False)


def window():
    fresh()
    W, H = 88, 58
    P = Paint(W, H).rect(2, 2, W - 2, H - 2, 2.).rect(7.0, 7.0, W - 7.0, H - 7.0, 1.0, 0)
    z = P.round(5.2, 2.6)
    P2 = Paint(W, H)
    for x in np.arange(5.5, W - 4, 3.85):
        P2.circle(x, 4.5, 1.05), P2.circle(x, H - 4.5, 1.05)
    for y in np.arange(8.4, H - 6, 3.75):
        P2.circle(4.5, y, 1.05), P2.circle(W - 4.5, y, 1.05)
    z = z + P2.round(1.3, 1.) + 1
    field(z, W, H, gold('win', '#ffd257', rough=.16, grain=0, ao=1.6), keep=P.mask() > .04)
    for x in (4.5, W - 4.5):
        for y in (4.5, H - 4.5):
            gem('sq', 'ruby', 3.5, (x - W / 2, H / 2 - y, 7.4), n=4, turn=math.pi / 4, crown=.5, glow=1.1)
    for sx in (-1, 1):                                                       # the arrow heads that point at the coin
        v = [(sx * 41.0, 5.2, 6), (sx * 41.0, -5.2, 6), (sx * 33.0, 0, 5.4), (sx * 39.0, 0, 9.6)]
        mesh('arrow', v, [(0, 2, 3), (2, 1, 3), (1, 0, 3)], gold('ar', '#ffe07a', rough=.14, grain=0))
    light(1.0)
    shot('window', W, H, SC, SM)


def deck():
    """Wide temple steps that come towards the player and go down into the dark."""
    fresh()
    W, H = 412, 330
    m = sandstone('step', '#b07654', '#5e3626', scale=.05, bump=.6, ao=9.)
    y = H / 2
    z = 0.
    hs = [9, 13, 16, 20, 24, 29, 34, 40, 46, 54, 64]
    for i, h in enumerate(hs):
        # the lip of a step: a rounded nose, the riser under it in shade
        nose = h * .34
        rng = np.random.RandomState(i)
        x = -W / 2 - 20 - rng.uniform(0, 30)
        while x < W / 2 + 20:
            L = rng.uniform(95, 170)
            box(x + .35, y - nose, x + L - .35, y, z - 30, z + 9 + i * .5, m, bevel=min(2.6, nose * .42), seg=4, rot=rng.uniform(-.0012, .0012))
            x += L
        x = -W / 2 - 20 - rng.uniform(0, 60)
        while x < W / 2 + 20:
            L = rng.uniform(70, 150)
            box(x + .3, y - h, x + L - .3, y - nose + .4, z - 30, z + 3.5 + i * .5, m, bevel=.7, seg=2)
            x += L
        y -= h
        z += 7
    world((('#1a0c08', 0), ('#5a341e', .45), ('#b8805a', .6), ('#ffdcb0', 1.)), .5)
    area((0, 260, 150), 170, 1500000, '#ffdcb0', to=(0, 60, 0))
    area((0, 40, 260), 60, 190000, '#ffb070', to=(0, 90, 0))
    shot('deck', W, H, SC, SM, clear=False, depth=700)


if __name__ == '__main__':
    SC, SM = float(os.environ.get('SCALE', 3)), int(os.environ.get('SAMPLES', 64))
    JOBS = dict(title=title, **{'lamp-off': lambda: lamp(False), 'lamp-on': lambda: lamp(True)}, frame=frame, reels=reels, mult=mult, window=window, deck=deck)
    for n in sys.argv[1:] or JOBS:
        JOBS[n]()
