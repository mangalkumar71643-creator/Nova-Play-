"""The two dice.   python3 dice.py <what> [from to]
  loop            the tumbling, both dice, one picture a frame: loop_<die>_<frame>.png
  land <value>    the last throw, ending with <value> on top: land_<die>_<value>_<frame>.png
  rest            both dice lying still, every value, sharp: rest_<die>_<value>.png
  shade           the shadows on the cloth, both dice together: shade_loop_<frame>.png, shade_land_<frame>.png
Each flying die is rendered in its own small window (CELL units) that goes with it; the app moves that window along the same path."""
from kit import *
from lib3d import Mat, area, bpy, fresh, link, mathutils, mesh, rgb
from scipy.spatial.transform import Rotation as Ro

FACES = {1: (0, 0, 1), 6: (0, 0, -1), 2: (1, 0, 0), 5: (-1, 0, 0), 3: (0, 1, 0), 4: (0, -1, 0)}
PIPS = {1: [(0, 0)], 2: [(-1, 1), (1, -1)], 3: [(-1, 1), (0, 0), (1, -1)], 4: [(-1, 1), (1, 1), (-1, -1), (1, -1)],
        5: [(-1, 1), (1, 1), (0, 0), (-1, -1), (1, -1)], 6: [(-1, 1), (-1, 0), (-1, -1), (1, 1), (1, 0), (1, -1)]}
SIZE = {1: (6.9, 2.3), 2: (4.5, 1.7), 3: (4.5, 1.7), 4: (4.6, 1.7), 5: (4.3, 1.65), 6: (4.1, 1.6)}   # how wide, how deep


def die():
    """A die with real hollows for its spots; 1 and 4 are red."""
    white = Mat('ivory', '#f3f2ee', .2, 0., Coat_Weight=.55, Coat_Roughness=.06, Subsurface_Weight=.12, Subsurface_Scale=3.).m
    black = Mat('ink', '#0b0b0d', .24, 0., Coat_Weight=.4).m
    red = Mat('red', '#c40a12', .22, 0., Coat_Weight=.4).m
    bpy.ops.mesh.primitive_cube_add(size=S)
    o = bpy.context.object
    b = o.modifiers.new('b', 'BEVEL')
    b.width, b.segments, b.limit_method, b.profile = R, 7, 'NONE', .5
    bpy.ops.object.modifier_apply(modifier='b')
    o.data.materials.append(white)
    cut = []
    for n, nrm in FACES.items():
        nrm = np.array(nrm, float)
        u = np.array([0., 1, 0]) if abs(nrm[0]) else np.array([1., 0, 0])
        v = np.cross(nrm, u)
        wide, deep = SIZE[n]
        rho = (wide * wide + deep * deep) / (2 * deep)
        for a, c in PIPS[n]:
            at = nrm * (S / 2 + rho - deep) + u * a * 10.6 + v * c * 10.6
            bpy.ops.mesh.primitive_uv_sphere_add(segments=30, ring_count=16, radius=rho, location=at)
            s = bpy.context.object
            s.data.materials.append(red if n in (1, 4) else black)
            cut.append(s)
    for s in cut:
        s.select_set(True)
    bpy.context.view_layer.objects.active = cut[0]
    bpy.ops.object.join()
    c = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    m = o.modifiers.new('c', 'BOOLEAN')
    m.operation, m.object, m.solver = 'DIFFERENCE', c, 'EXACT'
    m.material_mode = 'TRANSFER'
    bpy.ops.object.modifier_apply(modifier='c')
    bpy.data.objects.remove(c)
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.shade_smooth()
    o.data.set_sharp_from_angle(angle=math.radians(24))
    w = o.modifiers.new('w', 'WEIGHTED_NORMAL')
    w.keep_sharp, w.weight = True, 100
    o.rotation_mode = 'QUATERNION'
    return o


def room(cloth=True):
    """The light over the table: one big soft lamp above, a smaller one from the left front, a cool edge from behind; the cloth throws green light up."""
    w = bpy.data.worlds.new('w')
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs[0].default_value, bg.inputs[1].default_value = (*rgb('#d3d8d8'), 1), .36
    area((-60, -40, 420), 300, 2.15e6, '#fff6e6', (0, 0, 0))
    area((-300, -380, 230), 190, 1.75e6, '#ffffff', (0, 0, 20))
    area((260, 240, 200), 130, 9.0e5, '#dff0ff', (0, 0, 20))
    if cloth:
        m = Mat('cloth', '#3c7546', .9)
        n = 64
        v = [(0, 0, 0)] + [(GLASS * math.cos(2 * math.pi * i / n), GLASS * math.sin(2 * math.pi * i / n), 0) for i in range(n)]
        o = mesh('cloth', v, [(0, i + 1, (i + 1) % n + 1) for i in range(n)], m.m)
        o.visible_camera = False
        return o


def label(i, value, end):
    """How the painted die sits in the moving cube so that `value` is on top when it lies still (`end` = the cube's last pose)."""
    up = end.inv().apply([0, 0, 1])
    up = np.round(up)
    best = None
    for q in Ro.create_group('O'):
        if np.abs(q.apply(FACES[value]) - up).max() > .01:
            continue
        seen = sorted(((-(end * q).apply(n)[1], k) for k, n in FACES.items() if k not in (value, 7 - value)), reverse=True)[:2]
        sides = [k for _, k in seen]
        good = (sum(k in (1, 4) for k in sides) == 1) * 10 + (sides[0] in (1, 4)) * (2 if i == 0 else -2)
        if best is None or good > best[0]:
            best = (good, q, sides)
    return best[1]


def animate(o, d, q0, n):
    """Poses at every half frame, so the blur of the picture is the true blur of the movement."""
    sub = MOV['sub']
    last = None
    for k in range(0, n * sub + 1, sub // 2):
        f = k / sub
        q = (Ro.from_quat(d['q'][k]) * q0).as_quat()
        q = np.array([q[3], *q[:3]])
        if last is not None and last @ q < 0:
            q = -q
        last = q
        o.location, o.rotation_quaternion = d['p'][k], q
        o.keyframe_insert('location', frame=f)
        o.keyframe_insert('rotation_quaternion', frame=f)
    act = o.animation_data.action
    curves = act.fcurves if hasattr(act, 'fcurves') else [c for l in act.layers for s in l.strips for b in s.channelbags for c in b.fcurves]
    for c in curves:
        for p in c.keyframe_points:
            p.interpolation = 'LINEAR'


def window(p):
    x, y, _ = project(p)
    return (x - CELL / 2, y - CELL / 2, x + CELL / 2, y + CELL / 2)


MOV = load_moves()
LOOK = {0: 5, 1: 3}                                         # the painted number of the tumbling dice, as if it ended on this one
SCALE, SHARP, SHADE = 2.5, 3.5, 1.0
SHADE_BOX = (-92, -58, 92, 62)


def fly(kind, i, q0, name, a, b, samples):
    fresh()
    room()
    o = die()
    d = MOV[kind]['dice'][i]
    n = MOV[kind]['n']
    animate(o, d, q0, n)
    bpy.context.scene.render.fps = FPS
    for f in range(a, min(b, n)):
        film(f'{name}_{f:02d}', window(d['p'][f * MOV['sub']]), SCALE, samples, blur=.5, frame=f)


def shade(kind, a, b):
    fresh()
    c = room()
    c.visible_camera, c.is_shadow_catcher = True, True
    c.scale = (1.04, 1.04, 1)
    base = die()
    for i in (0, 1):
        o = base if i == 0 else link(bpy.data.objects.new('d2', base.data))
        o.rotation_mode = 'QUATERNION'
        o.visible_camera = False
        animate(o, MOV[kind]['dice'][i], Ro.identity(), MOV[kind]['n'])
    for f in range(a, min(b, MOV[kind]['n'])):
        film(f'shade_{kind}_{f:02d}', SHADE_BOX, SHADE, 48, blur=.5, frame=f)
    if kind == 'land' and b > MOV[kind]['n']:                # and once more, sharp, for the dice lying still
        film('shade_rest', SHADE_BOX, 2.5, 160, frame=MOV[kind]['n'])


if __name__ == '__main__':
    what = sys.argv[1]
    ends = [Ro.from_quat(MOV['land']['dice'][i]['q'][-1]) for i in (0, 1)]
    if what == 'loop':
        i, a, b = int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4])
        fly('loop', i, label(i, LOOK[i], Ro.from_quat(MOV['loop']['dice'][i]['q'][-1])), f'loop_{i}', a, b, 30)
    elif what == 'land':
        i, v, a, b = (int(x) for x in sys.argv[2:6])
        fly('land', i, label(i, v, ends[i]), f'land_{i}_{v}', a, b, 30)
    elif what == 'rest':
        fresh()
        room()
        o = die()
        for i in (0, 1):
            for v in range(1, 7):
                q = (ends[i] * label(i, v, ends[i])).as_quat()
                o.location, o.rotation_quaternion = MOV['land']['dice'][i]['p'][-1], (q[3], *q[:3])
                film(f'rest_{i}_{v}', window(o.location), SHARP, 96)
    elif what == 'shade':
        shade(sys.argv[2], int(sys.argv[3]), int(sys.argv[4]))
