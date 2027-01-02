"""What the 3D pieces of 7 Up Down share. The table lies in the plane z = 0 (the green cloth inside the dome): x goes right, y goes away from
the player, z goes up. One unit is one point of the 412-wide screen. Every piece is seen by the same camera, so the pictures fit together."""
import json
import os
import sys
os.environ.setdefault('GG_TMP', '/tmp/sevenupdown-b3d')
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', 'garuda', 'b3d'))
import math  # noqa: E402
import numpy as np  # noqa: E402

TMP = os.environ['GG_TMP']
os.makedirs(TMP, exist_ok=True)
S, R = 44., 7.                                              # a die: its edge, and how round its corners are
GLASS = 80.                                                 # the inside of the dome: an upright tube ...
TUBE = 66.                                                  # ... this high, with half a ball on top
ELEV, DIST, AIM = math.radians(37), 1000., np.array([0., 0., 40.])
FPS = 30
CELL = 92.                                                  # the window round one flying die
REST = [dict(p=(-32.5, 9.), yaw=24.), dict(p=(31., -12.), yaw=-33.)]   # where the two dice lie between the rolls

_f = np.array([0., math.cos(ELEV), -math.sin(ELEV)])
_u = np.array([0., math.sin(ELEV), math.cos(ELEV)])


def project(p):
    """A place on the table -> (x, y, how near) on the picture, in units, y up, 0,0 = the middle of the cloth."""
    d = np.asarray(p, float) - AIM
    deep = d @ _f
    k = DIST / (DIST + deep)
    o = -AIM
    k0 = DIST / (DIST + o @ _f)
    return d[..., 0] * k, (d @ _u) * k - (o @ _u) * k0, deep


OY = project(np.zeros(3))[1] - (-AIM) @ _u * DIST / (DIST + (-AIM) @ _f)   # 0 by definition; kept for the reader
MID = (-AIM) @ _u * DIST / (DIST + (-AIM) @ _f)             # the middle of the cloth in the camera's own plane


def load_moves():
    return json.load(open(os.path.join(HERE, 'moves.json')))


def film(name, box, scale, samples=64, clear=True, view='Standard', look=None, exposure=0., denoise=True, blur=None, frame=None, glass=False):
    """Renders the rectangle box = (x0, y0, x1, y1) of the picture (units, 0,0 = the middle of the cloth) at `scale` pixels a unit."""
    import bpy
    import mathutils
    s = bpy.context.scene
    cam = s.camera or bpy.context.scene.collection.objects.link(bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))) or bpy.data.objects['cam']
    s.camera = cam
    cam.location = mathutils.Vector(tuple(AIM - _f * DIST))
    cam.rotation_euler = (math.pi / 2 - ELEV, 0, 0)
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    c = cam.data
    c.type, c.sensor_fit, c.sensor_width, c.clip_end = 'PERSP', 'HORIZONTAL', 36., 9000.
    c.lens = 36. * DIST / w
    c.shift_x, c.shift_y = (x0 + x1) / 2 / w, ((y0 + y1) / 2 + MID) / w
    r = s.render
    r.engine = 'CYCLES'
    k = s.cycles
    k.samples, k.use_denoising, k.max_bounces = samples, denoise, 8
    k.transmission_bounces, k.glossy_bounces, k.diffuse_bounces, k.transparent_max_bounces = 8, 5, 3, 16
    k.sample_clamp_indirect = 6
    k.caustics_reflective = k.caustics_refractive = False
    r.film_transparent, k.film_transparent_glass = clear, glass
    r.use_persistent_data = True
    r.use_motion_blur = bool(blur)
    if blur:
        r.motion_blur_shutter, r.motion_blur_position = blur, 'START'
    if frame is not None:
        s.frame_set(frame)
    r.resolution_x, r.resolution_y, r.resolution_percentage = int(round(w * scale)), int(round(h * scale)), 100
    r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = 'PNG', 'RGBA', '8'
    s.view_settings.view_transform, s.view_settings.exposure = view, exposure
    if look:
        s.view_settings.look = look
    r.threads_mode, r.threads = 'FIXED', int(os.environ.get('THREADS', 4))
    r.filepath = os.path.join(TMP, f'{name}.png')
    bpy.ops.render.render(write_still=True)
    return r.filepath
