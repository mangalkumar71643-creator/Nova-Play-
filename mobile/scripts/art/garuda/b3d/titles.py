"""The big-win titles of Garuda Gold (350 x 91 units): thick gold letters on a red and gold edge.   python3 titles.py [big mega super]"""
import sys
from relief import *
from lib3d import *
from gems import *
from symbols import light, HERE

W, H = 350, 91
SERIF = os.path.join(HERE, 'fonts', 'CinzelDecorative-Black.ttf')
WORDS = {'big': ('BIG WIN', 74), 'mega': ('MEGA WIN', 62), 'super': ('SUPER WIN', 57)}


def title(key):
    fresh()
    s, size = WORDS[key]
    face = Mat('face', '#ffd24a', .14, .9)
    geo = face.node('ShaderNodeNewGeometry')
    sep = face.node('ShaderNodeSeparateXYZ')
    face.link(geo.outputs['Position'], sep.inputs[0])
    mr = face.node('ShaderNodeMapRange', From_Min=-size * .36, From_Max=size * .36)
    face.link(sep.outputs['Y'], mr.inputs[0])
    rp = face.ramp(mr.outputs[0], [(.0, '#d06a00'), (.34, '#ffae12'), (.56, '#ffdc50'), (1., '#fffbd8')])
    face.link(rp.outputs[0], face.b.inputs['Base Color'])
    face.link(rp.outputs[0], face.b.inputs['Emission Color'])
    face.b.inputs['Emission Strength'].default_value = .36
    red = Mat('red', '#a80018', .18, 0., Coat_Weight=1.)
    red.b.inputs['Emission Color'].default_value = (*rgb('#e00822'), 1)
    red.b.inputs['Emission Strength'].default_value = .25
    k = size / 74
    for mat, off, z, d, b in ((Mat('dark', '#2a0206', .4).m, 5.0 * k, 0., 1.5, .5), (gold('rim', '#ffc94a', rough=.16, grain=0, ao=2.), 3.9 * k, 3., 1.3, .9), (red.m, 2.3 * k, 6.2, 1.0, .5), (face.m, 0., 9.6, 1.8, 1.25)):
        o = text(s, SERIF, size, mat, (0, 0, z), d, b, spacing=1.05, offset=off)
        o.scale = (1., 1.08, 1)
    # set in the middle, whatever the swashes of the letters do, and never wider than the picture
    bpy.context.view_layer.update()
    os_ = [o for o in bpy.context.scene.objects if o.type == 'FONT']
    xs = [(o.matrix_world @ mathutils.Vector(c)) for o in os_ for c in o.bound_box]
    x0, x1, y0, y1 = min(v.x for v in xs), max(v.x for v in xs), min(v.y for v in xs), max(v.y for v in xs)
    f = min(1., (W - 4) / (x1 - x0), (H - 4) / (y1 - y0))
    for o in os_:
        o.scale = (f, 1.08 * f, 1)
        o.location.x, o.location.y = -(x0 + x1) / 2 * f, -(y0 + y1) / 2 * f
    light(.95)
    area((-120, 120, 170), 130, 420000, '#fff0d8', glossy=False)
    shot('win-' + key, W, H, SC, SM)


if __name__ == '__main__':
    SC, SM = float(os.environ.get('SCALE', 4)), int(os.environ.get('SAMPLES', 30))
    for n in sys.argv[1:] or WORDS:
        title(n)
