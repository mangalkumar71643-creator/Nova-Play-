"""The coins of the multiplier reel (56 x 52 units each): a cut stone in a beaded gold rim with the number standing on it in gold, and the
violet NUDGE plate; and the plain gold piece that rains on a big win.  python3 coins.py [1 2 ... 500 nudge piece]"""
import sys
from relief import *
from lib3d import *
from gems import *
from symbols import light

W, H = 56, 52
HERE = os.path.dirname(os.path.abspath(__file__))
NUM = os.path.join(HERE, 'fonts', 'LilitaOne-Regular.ttf')
STONE = {1: 'topaz', 2: 'emerald', 3: 'sapphire', 5: 'amethyst', 10: 'ruby', 15: 'aqua', 20: 'rose', 25: 'topaz', 50: 'ruby'}
RAINBOW = ['ruby', 'topaz', 'emerald', 'aqua', 'sapphire', 'amethyst', 'rose', 'ruby']


def rim(r, n, mat):
    lathe([(r - 2.6, 1.2), (r - 2.5, 2.3), (r - 2.0, 2.9), (r - 1.2, 3.1), (r - .4, 2.8), (r, 2.0), (r + .15, .8), (r, -.6), (r - 1, -1.2)], mat, n=180)
    for i in range(n):
        a = 2 * math.pi * i / n
        o = bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=.82, location=((r - 1.15) * math.cos(a), (r - 1.15) * math.sin(a), 3.0))
        bpy.context.object.data.materials.append(mat)
        bpy.context.object.data.polygons.foreach_set('use_smooth', [True] * len(bpy.context.object.data.polygons))


def number(s, size, y=-.3, sx=1.0):
    """Raised gold figures with a dark brown edge round them."""
    edge = Mat('edge', '#3a0e02', .35, 0., Coat_Weight=.5)
    gm = Mat('num', '#ffd24a', .16, .85)                                  # gold that is light at the top and deep at the foot
    geo = gm.node('ShaderNodeNewGeometry')
    sep = gm.node('ShaderNodeSeparateXYZ')
    gm.link(geo.outputs['Position'], sep.inputs[0])
    mr = gm.node('ShaderNodeMapRange', From_Min=y - size * .40, From_Max=y + size * .40)
    gm.link(sep.outputs['Y'], mr.inputs[0])
    rp = gm.ramp(mr.outputs[0], [(.0, '#e07c00'), (.38, '#ffb81c'), (.62, '#ffe05a'), (1., '#fff8c0')])
    gm.link(rp.outputs[0], gm.b.inputs['Base Color'])
    gm.link(rp.outputs[0], gm.b.inputs['Emission Color'])
    gm.b.inputs['Emission Strength'].default_value = .42
    g = gm.m
    for mat, off, z, d, b, nm in ((edge.m, 1.15, 7.0, .9, .35, 'e'), (g, .0, 8.6, .9, .62, 'g')):
        o = text(s, NUM, size, mat, (0, y, z), d, b, spacing=1.02, name=nm, offset=off)
        o.scale = (sx, 1.08, 1)


def coin(x):
    fresh()
    R = 23.4 if x >= 50 else 22.4
    bronze = x == 1
    g = gold('rim', '#f0a860' if bronze else '#ffd257', deep='#4a1c04', rough=.2, grain=0, ao=1.4)
    rim(R, 44, g)
    col = RAINBOW if x >= 100 else ('#c8743a', '#b86028', '#ffd8a8', '#4a1c06') if bronze else STONE[x]
    if bronze:
        GEM['bronze'] = col
        col = 'bronze'
    gem('round', col, R - 2.4, (0, 0, 1.4), n=10 if x >= 50 else 8, crown=.20, table=.50, mid=.78, seed=x + 2, glow=.92 if x >= 50 else .8)
    s = f'{x}x'
    number(s, {2: 29, 3: 25.5, 4: 23.0}[len(s)], sx={2: 1.0, 3: 1.0, 4: .98}[len(s)])
    light(.95)


def nudge():
    """The NUDGE plate: violet stone, step-cut, in a gold frame with pointed ends."""
    fresh()
    g = gold('frame', '#ffd257', rough=.2, grain=0, ao=1.4)
    def ring(k):
        pts = []
        for i in range(120):
            a = 2 * math.pi * i / 120
            c, s = math.cos(a), math.sin(a)
            pts.append((27.0 * k * math.copysign(abs(c) ** .62, c), 20.5 * k * math.copysign(abs(s) ** .70, s)))
        return pts
    V, F = [], []
    prof = [(.86, 1.0), (.865, 2.4), (.90, 3.1), (.945, 3.2), (.985, 2.7), (1., 1.6), (.99, -.4)]
    for k, z in prof:
        V += [(x, y, z) for x, y in ring(k)]
    for q in range(len(prof) - 1):
        for i in range(120):
            a, b = q * 120 + i, q * 120 + (i + 1) % 120
            F.append((a, b, b + 120, a + 120))
    mesh('frame', V, F, g, True)
    gem('super', ['amethyst', 'rose', 'amethyst', 'rose', 'amethyst', 'amethyst'], 23.5, (0, 0, 1.2), n=12, sx=1.0, sy=.759, crown=.16, table=.62, mid=.84, glow=.75, seed=5)
    number('NUDGE', 15.2, sx=1.0)
    light(.95)


def piece():
    """A plain gold piece with a sun struck on it: the coins that rain on a big win."""
    fresh()
    g = gold('piece', '#ffd257', deep='#7a3206', rough=.2, grain=0, ao=1.3)
    lathe([(0, 1.0), (14.6, 1.0), (15.4, 1.3), (16.0, 2.1), (17.0, 2.4), (18.0, 2.1), (18.8, 2.7), (20.2, 3.4), (21.6, 3.2), (22.5, 2.2), (22.6, .6), (22.0, -1.0)], g, n=200)
    for i in range(36):
        a = 2 * math.pi * i / 36
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=8, radius=.72, location=(17.1 * math.cos(a), 17.1 * math.sin(a), 2.5))
        bpy.context.object.data.materials.append(g)
        bpy.context.object.data.polygons.foreach_set('use_smooth', [True] * len(bpy.context.object.data.polygons))
    tips = 8
    V = [(0, 0, 5.0)]
    for i in range(tips * 2):
        a, r = math.pi * i / tips + math.pi / 2, 5.6 if i % 2 else 13.2
        V.append((r * math.cos(a), r * math.sin(a), 1.1))
    mesh('sun', V, [(0, 1 + i, 1 + (i + 1) % (tips * 2)) for i in range(tips * 2)], g, False)
    light(.95)


if __name__ == '__main__':
    scale, samples = float(os.environ.get('SCALE', 6)), int(os.environ.get('SAMPLES', 48))
    for n in sys.argv[1:] or ['1', '2', '3', '5', '10', '15', '20', '25', '50', '100', '500', 'nudge', 'piece']:
        if n == 'piece':
            piece()
            shot('coin-piece', 48, 48, scale, samples)
            continue
        nudge() if n == 'nudge' else coin(int(n.lstrip('x')))
        shot('coin-' + (n if n == 'nudge' else 'x' + n.lstrip('x')), W, H, scale, samples)
