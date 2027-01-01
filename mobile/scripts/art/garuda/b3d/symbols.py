"""The tiles of reels 1-3 (98 x 76 units each): ruby, sapphire and emerald in embossed gold, the letters A K Q J in gold and enamel on
carved stone. Rendered with Blender:  python3 symbols.py [ruby sapphire ...]   (PNGs in GG_TMP; pack.py makes the game's WEBPs)."""
import sys
from relief import *
from lib3d import *
from gems import *

W, H = 98, 76
CX, CY = W / 2, H / 2
HERE = os.path.dirname(os.path.abspath(__file__))


def ngon(r, n, rot=0., cx=CX, cy=CY, sx=1.):
    return [(cx + sx * r * math.sin(rot + 2 * math.pi * i / n), cy - r * math.cos(rot + 2 * math.pi * i / n)) for i in range(n)]


def light(k=1.0):
    world((('#2a1004', 0), ('#a05a18', .40), ('#ffd488', .505), ('#ffe9b8', .62), ('#fffaf0', 1.)), 1.0 * k)
    area((-75, 85, 110), 95, 190000 * k, '#fff4e0')
    area((75, 30, 80), 40, 22000 * k, '#ffd090')
    area((0, -85, 70), 60, 13000 * k, '#ffa850')


def plate(hide, top=0., frame=True, corners=1.02):
    """The gold plate with its rim and the four corner ornaments; `hide` keeps the ornaments off the middle."""
    P = Paint(W, H).rect(1.2, 1.2, W - 1.2, H - 1.2, 2.4)
    z = P.bevel(3.2, 1.7)
    P = Paint(W, H).rect(1.2, 1.2, W - 1.2, H - 1.2, 2.4).rect(4.9, 4.9, W - 4.9, H - 4.9, 1.3, 0)
    rim = P.round(2.4, 1.85)
    P = Paint(W, H).rect(6.0, 6.0, W - 6.0, H - 6.0, 1.0).rect(6.8, 6.8, W - 6.8, H - 6.8, .8, 0)
    rim = np.maximum(rim, P.round(.7, .4))
    P = Paint(W, H)
    if corners:
        for x, sx in ((7.4, 1), (W - 7.4, -1)):
            for y, sy in ((7.4, 1), (H - 7.4, -1)):
                corner(P, x, y, sx, sy, corners)
    orn = P.round(2.2, 1.15) * (1 - hide.mask())
    up = np.maximum(rim, orn)
    return z + up, np.clip(up / 1.3, 0, 1)


def gem_tile(name, kind, n, ring_out, ring_in, keys, r, color, turn=0., **kw):
    fresh()
    shape = (lambda P, q, v=255: P.circle(CX, CY, q, v)) if kind == 'round' else (lambda P, q, v=255: P.poly(ngon(q, keys, math.pi / keys if keys != 6 else 0), v))
    z, lift = plate(shape(Paint(W, H), ring_out + 1.2))
    P = Paint(W, H)
    shape(P, ring_out), shape(P, ring_out - 1.9, 0), shape(P, ring_in + 3.0), shape(P, ring_in, 0)
    ring = P.round(2.8, 1.25)
    P = Paint(W, H)
    shape(P, ring_out - .6), shape(P, ring_in + .6, 0)
    band = P.bevel(1.0, .5)
    key = 0
    if kind == 'round':
        key = meander(Paint(W, H), CX, CY, ring_in + 3.9, 26, ring_out - ring_in - 6.9, .9).round(1.15, .45)
    else:                                   # beads along the sides
        P = Paint(W, H)
        pts = ngon((ring_out + ring_in + 1.1) / 2, keys, math.pi / keys if keys != 6 else 0)
        for a, b in zip(pts, pts[1:] + pts[:1]):
            L = math.dist(a, b)
            m = max(3, int(L / 2.9))
            for i in range(m):
                t = (i + .5) / m
                P.circle(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 1.02)
        key = P.round(1.5, 1.0)
    z = z + np.maximum(ring, band + key)
    lift = np.maximum(lift, np.clip(np.maximum(ring, band + key) / 1.6, 0, 1))
    hole = shape(Paint(W, H), ring_in + .2).mask()
    z = z * (1 - hole) + hole * -20
    field(z, W, H, gold('tile', lift=True), lift=lift)
    gem(kind if kind == 'round' else {8: 'oct', 6: 'hex', 4: 'sq'}[keys], color, r, (0, 0, 4.2), n=n, turn=turn, **kw)
    light()


def letter(name, ch, color, dx=0., size=74, dy=0., back='#3a0610'):
    """A big gold letter with an enamel face on a panel of dark lacquer, set in carved stone."""
    fresh()
    z = Paint(W, H).rect(1.4, 1.4, W - 1.4, H - 1.4, 3).bevel(3.4, 1.8)
    panel = Paint(W, H).rect(7.0, 7.0, W - 7.0, H - 7.0, 1.2).mask()
    field(z * (1 - panel), W, H, stone('block', '#c88e62', '#7e4c30', .10, .5, ao=3.))
    frame = Paint(W, H).rect(5.2, 5.2, W - 5.2, H - 5.2, 1.8).rect(7.6, 7.6, W - 7.6, H - 7.6, 1.2, 0)
    field(3.0 + frame.round(1.9, 1.1), W, H, gold('inlay', '#ffd055', rough=.18, grain=0, ao=1.5), name='inlay', keep=frame.mask() > .05)
    # the lacquer: rays cut into it, light in the middle and deep at the edge
    m = Mat('lacquer', back, .38, 0., Specular_IOR_Level=.22, Coat_Weight=.14, Coat_Roughness=.08)
    geo = m.node('ShaderNodeNewGeometry')
    ln = m.node('ShaderNodeVectorMath', operation='LENGTH')
    flat = m.node('ShaderNodeVectorMath', operation='MULTIPLY')
    flat.inputs[1].default_value = (.021, .030, 0)
    m.link(geo.outputs['Position'], flat.inputs[0])
    m.link(flat.outputs[0], ln.inputs[0])
    c = np.array(rgb(back))
    rp = m.ramp(ln.outputs['Value'], [(.0, tuple(np.minimum(c * 3.4 + .010, 1))), (.55, tuple(c)), (1., tuple(c * .28))])
    m.link(rp.outputs[0], m.b.inputs['Base Color'])
    m.link(rp.outputs[0], m.b.inputs['Emission Color'])
    m.b.inputs['Emission Strength'].default_value = .62
    P = Paint(W, H)
    for i in range(24):
        a = 2 * math.pi * (i + .5) / 24
        P.poly([(CX, CY), (CX + 70 * math.cos(a - .055), CY + 70 * math.sin(a - .055)), (CX + 70 * math.cos(a + .055), CY + 70 * math.sin(a + .055))])
    field(1.2 + P.round(.55, 1.1), W, H, m.m, name='lacquer', keep=panel > .02)
    P = Paint(W, H)                          # small gold corners
    for x, sx in ((9.4, 1), (W - 9.4, -1)):
        for y, sy in ((9.4, 1), (H - 9.4, -1)):
            corner(P, x, y, sx, sy, .60)
    field(1.6 + P.round(1.3, .7), W, H, gold('orn', '#e8a83c', rough=.24, grain=0, ao=1.2), name='orn', keep=P.mask() > .12)
    font = os.path.join(HERE, 'fonts', 'CinzelDecorative-Black.ttf')
    g = gold('letter', '#ffdc6a', rough=.15, grain=.0, ao=3.)
    text(ch, font, size, g, (dx, dy, 5.6), 2.2, 1.15, name='l')
    deep, lit = color
    e = Mat('enamel', deep, .07, 0., Specular_IOR_Level=.8, Coat_Weight=.6)     # glass enamel: light at the top, deep at the foot
    geo = e.node('ShaderNodeNewGeometry')
    sep = e.node('ShaderNodeSeparateXYZ')
    e.link(geo.outputs['Position'], sep.inputs[0])
    mr = e.node('ShaderNodeMapRange', From_Min=-25., From_Max=25.)
    e.link(sep.outputs['Y'], mr.inputs[0])
    mid = tuple((x + y) / 2 for x, y in zip(rgb(deep), rgb(lit)))
    rp = e.ramp(mr.outputs[0], [(.05, tuple(.42 * v for v in rgb(deep))), (.45, deep), (.72, mid), (.95, lit)])
    e.link(rp.outputs[0], e.b.inputs['Base Color'])
    e.link(rp.outputs[0], e.b.inputs['Emission Color'])
    e.b.inputs['Emission Strength'].default_value = .38
    text(ch, font, size, e.m, (dx, dy, 8.2), .1, 1.25, name='e', offset=-2.35)
    light(.92)


JOBS = {
    'ruby': lambda: gem_tile('ruby', 'round', 12, 33.6, 23.6, 0, 24.6, 'ruby', table=.52, mid=.78),
    'sapphire': lambda: gem_tile('sapphire', 'step', 12, 34.0, 24.6, 8, 26.0, 'sapphire', table=.56, mid=.80, seed=8),
    'emerald': lambda: gem_tile('emerald', 'step', 12, 35.0, 25.2, 6, 27.0, 'emerald', table=.54, mid=.79, seed=5),
    'a': lambda: letter('a', 'A', ('#c00018', '#ff2040'), dx=-2., back='#4a0812'),
    'k': lambda: letter('k', 'K', ('#0838c8', '#2a78ff'), dx=-3., back='#0a1c52'),
    'q': lambda: letter('q', 'Q', ('#7a10c8', '#b848ff'), dx=-9.5, size=57, dy=4., back='#2c0a50'),
    'j': lambda: letter('j', 'J', ('#028034', '#18d868'), dy=4., back='#06361c'),
}
if __name__ == '__main__':
    scale, samples = float(os.environ.get('SCALE', 6)), int(os.environ.get('SAMPLES', 48))
    for n in sys.argv[1:] or JOBS:
        JOBS[n]()
        shot('sym-' + n, W, H, scale, samples)
