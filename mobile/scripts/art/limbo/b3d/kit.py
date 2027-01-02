"""What the 3D pieces of Limbo share. One unit is one point of the 412-wide screen; x goes right, y goes up, z comes out of the screen.
The rocket stands at 0,0 on its pad and is 200 units tall. Every piece is seen by the same camera, so the pictures fit together."""
import os
import sys
os.environ.setdefault('GG_TMP', '/tmp/limbo-b3d')
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', 'garuda', 'b3d'))
from lib3d import Mat, area, bpy, field, fresh, gold, lathe, link, math, mathutils, mesh, np, rgb, text, THREADS, TMP  # noqa: E402,F401

SANS = os.path.join(HERE, '..', '..', '..', 'fonts', 'full', 'Montserrat_900Black.ttf')
M = 18.2                                                    # units a metre of the rocket (it is 11 m tall)
FAR = 620.                                                  # the camera stands this far away ...
EYE = 165.                                                  # ... and this high above the pad


def parent(objs, name='group'):
    e = link(bpy.data.objects.new(name, None))
    for o in objs:
        if o.parent is None:
            o.parent = e
    return e


def sky(stops=(('#05070f', 0.), ('#0b1530', .45), ('#2d4a86', .68), ('#9db8ee', 1.)), k=.42):
    """What lacquer and metal mirror: dark space below, a pale blue light above."""
    from lib3d import world
    world(stops, k)


def warm_gold(name='au', rough=.16):
    """Polished gold that keeps its warm colour where it mirrors dark space."""
    m = gold(name, '#ffd060', rough=rough, grain=0., ao=3.)
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Emission Color'].default_value, b.inputs['Emission Strength'].default_value = (*rgb('#c87a12'), 1), .2
    return m


def film(name, box, scale, samples=64, view='Standard', exposure=0., clear=True, look=None, at=(0, 100., 0), eye=EYE, far=FAR, denoise=True, volume=None):
    """Renders the rectangle box = (x0, y0, x1, y1) (units of the plane z = 0, seen from the camera) at `scale` pixels a unit."""
    s = bpy.context.scene
    cam = s.camera or link(bpy.data.objects.new('cam', bpy.data.cameras.new('cam')))
    s.camera = cam
    cam.location = (0, eye, far)
    d = mathutils.Vector(at) - cam.location
    cam.rotation_euler = (math.atan2(d.y, -d.z), 0, 0)
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    c = cam.data
    c.type, c.sensor_fit, c.sensor_width, c.clip_end = 'PERSP', 'HORIZONTAL', 36., 9000.
    c.lens = 36. * d.length / w
    c.shift_x, c.shift_y = (x0 + x1) / 2 / w, ((y0 + y1) / 2 - at[1]) / w
    r = s.render
    r.engine = 'CYCLES'
    k = s.cycles
    k.samples, k.use_denoising, k.max_bounces = samples, denoise, 8
    k.transmission_bounces, k.glossy_bounces, k.diffuse_bounces, k.volume_bounces = 8, 5, 3, 2
    k.sample_clamp_indirect = 6
    k.caustics_reflective = k.caustics_refractive = False
    if volume:
        k.volume_step_rate, k.volume_max_steps = volume, 256
    r.film_transparent = clear
    r.resolution_x, r.resolution_y, r.resolution_percentage = int(round(w * scale)), int(round(h * scale)), 100
    r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = 'PNG', 'RGBA', '8'
    s.view_settings.view_transform, s.view_settings.exposure = view, exposure
    if look:
        s.view_settings.look = look
    r.threads_mode, r.threads = 'FIXED', THREADS
    r.filepath = os.path.join(TMP, f'{name}.png')
    bpy.ops.render.render(write_still=True)
    return r.filepath
