"""The football, turning once round in 16 pictures: python3 -I ball.py -> PH_TMP/ball/NN.png"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy
import stage as S

OUT = f'{S.TMP}/ball'
os.makedirs(OUT, exist_ok=True)
s = S.clear()
g = (1 + 5 ** .5) / 2
five = np.array([v for a in (-1, 1) for b in (-g, g) for v in ((0, a, b), (a, b, 0), (b, 0, a))], float)
five /= np.linalg.norm(five[0])
six = np.array([a + b + c for i, a in enumerate(five) for j, b in enumerate(five[:i]) for c in five[:j] if a @ b > .4 and b @ c > .4 and a @ c > .4])
six /= np.linalg.norm(six, axis=1, keepdims=True)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=7, radius=1)
o = bpy.context.object
n = len(o.data.vertices)
v = np.empty(n * 3, np.float32)
o.data.vertices.foreach_get('co', v)
v = v.reshape(-1, 3).astype(float)
# which panel a point lies on, and how far it is from the seam
d5, d6 = np.arccos(np.clip(v @ five.T, -1, 1)), np.arccos(np.clip(v @ six.T, -1, 1))
a5, two6 = d5.min(1), np.sort(d6, 1)[:, :2]
black = (a5 - .345 * 1.0) - (two6[:, 0] - .395) * 0
pent = d5.min(1) * 1.155 < two6[:, 0]
seam = np.minimum(np.abs(d5.min(1) * 1.155 - two6[:, 0]), np.where(pent, 9, two6[:, 1] - two6[:, 0]))
depth = np.exp(-(seam / .022) ** 2)
v *= (1 - .028 * depth + .006 * np.clip(seam / .2, 0, 1))[:, None]
o.data.vertices.foreach_set('co', v.astype(np.float32).ravel())
c = np.where(pent[:, None], [.014, .015, .02], [.86, .87, .88]) * (1 - .75 * depth)[:, None]
a = o.data.attributes.new('tint', 'FLOAT_COLOR', 'POINT')
a.data.foreach_set('color', np.concatenate([c, np.ones((n, 1))], 1).astype(np.float32).ravel())
bpy.ops.object.shade_smooth()
o.data.materials.append(S.material('ball', rough=.32, attr='tint', coat=.35))
cam = bpy.data.cameras.new('cam')
q = bpy.data.objects.new('cam', cam)
s.collection.objects.link(q)
q.location, q.rotation_euler, cam.lens, cam.sensor_width = (0, -30, 4), (np.pi / 2 - np.arctan2(4, 30), 0, 0), 36 * 30.27 / 2.1, 36
s.camera = q
s.render.resolution_x = s.render.resolution_y = 224
S.floodlights(s, (0, 0, 0))
for l in bpy.data.lights:
    l.energy *= .9
from mathutils import Matrix
tilt = Matrix.Rotation(.45, 4, 'Z') @ Matrix.Rotation(.2, 4, 'Y')
for i in range(16):
    o.matrix_world = Matrix.Rotation(.12, 4, 'Y') @ Matrix.Rotation(-2 * np.pi * i / 16, 4, 'X') @ tilt      # over the top, away from us
    S.shoot(s, f'{OUT}/{i:02d}.png', 48)
print('done ball')
