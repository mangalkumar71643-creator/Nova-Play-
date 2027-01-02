"""The signs of the big number in one row: pearl while the plane flies, ruby when it has gone.   python3 digits.py"""
import importlib.util
import os
import sys
HERE = os.path.dirname(os.path.abspath(__file__))
LIMBO = os.path.join(HERE, '..', '..', 'limbo', 'b3d')
sys.path.insert(0, LIMBO)
spec = importlib.util.spec_from_file_location('limboextras', os.path.join(LIMBO, 'extras.py'))
x = importlib.util.module_from_spec(spec)
spec.loader.exec_module(x)

GLYPHS, CELL, TALL = '0123456789.,x', 50., 78.
LOOKS = {'num-white': ([(0., '#aab6d8'), (.30, '#dfe6fb'), (.52, '#ffffff'), (1., '#ffffff')], .55),
         'num-red': ([(0., '#8e0014'), (.40, '#f0142f'), (.58, '#ff6a5e'), (1., '#ffd0c4')], .6)}

if __name__ == '__main__':
    for name, (stops, k) in LOOKS.items():
        x.fresh()
        face = x.tone('face', stops, -24., 24., rough=.14, k=k)
        back = x.ring.jet('back', '#05060f', .3)
        for i, c in enumerate(GLYPHS):
            at = (i - (len(GLYPHS) - 1) / 2) * CELL
            made = [x.text(c, x.SANS, 62 if c != 'x' else 58, m, (at, 0, z), d, b, offset=off) for m, off, z, d, b in ((back, 1.9, 0., 3., .9), (face, 0., 5., 2.4, 1.1))]
            x.bpy.context.view_layer.update()
            box = [(o.matrix_world @ x.mathutils.Vector(v)).x for o in made for v in o.bound_box]
            k = min(1., (CELL - 1.) / (max(box) - min(box)))
            for o in made:
                o.scale.x *= k
                o.location.x = at + (o.location.x - (max(box) + min(box)) / 2) * k
        x.stage(1.1)
        x.shot(name, CELL * len(GLYPHS), TALL, 2.5, int(os.environ.get('SAMPLES', 64)))
