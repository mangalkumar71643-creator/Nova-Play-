"""The board: black lacquer and gold, three tracks of segments round the well.   python3 board.py [off] [on]
  board-off: as it stands empty;  board-on: every segment lit (pack.py cuts the lit segments out of it, one picture each)"""
from kit import *


def badge(kind, r):
    """The sign of a ring at 12 o'clock, where its segments begin."""
    x, y = polar(r, 0)
    g, j = yellow('bg', .16), jet('bj')
    lathe([(.001, 15.4), (7.6, 15.4), (8.2, 16.), (8.4, 17.), (9.4, 17.6), (10.6, 17.2), (11.4, 15.6), (11.6, 9.)], g, (x, y, 0), n=72)
    lathe([(.001, 15.7), (7.9, 15.7)], j, (x, y, 0), n=72)
    o = tube('b' + kind, outline_of(kind, 4.5), 1.15, gem(kind, 1.5, name='badge' + kind), 16.4)
    o.location.x, o.location.y = x, y + (.4 if kind == 't' else 0)


def board(on):
    fresh()
    au, dark, black = yellow(), brushed(), jet()
    # the bezel: a black lacquered band between two gold beads
    lathe([(176.5, 5.), (178.2, 10.4), (179.6, 11.4), (181., 10.6), (181.6, 9.)], au, n=300)
    lathe([(181.4, 9.), (182.6, 10.2), (185., 10.8), (187., 10.)], black, n=300)
    lathe([(186.6, 9.), (187.4, 11.4), (188.6, 11.8), (189.6, 10.4), (190., 7.), (189.4, -4.)], au, n=300)
    for i in range(36):                                     # gold studs in the band
        if i % 12 == 0:
            continue
        x, y = polar(184.2, i * 10)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=1.35, location=(x, y, 10.6))
        bpy.context.object.data.materials.append(au)
        bpy.ops.object.shade_smooth()
    # the floor of the tracks
    lathe([(50., 1.), (177., 1.)], dark, n=300)
    # the gold rings between them
    for r0, r1 in ((136.4, 140.6), (95.4, 99.6)):
        m = (r0 + r1) / 2
        lathe([(r0, 1.), (r0 + .3, 8.2), (m - .7, 9.8), (m + .7, 9.8), (r1 - .3, 8.2), (r1, 1.)], au, n=300)
    # the well
    lathe([(60.6, 1.), (60.2, 9.), (59., 11.6), (57.4, 12.2), (55.8, 11.2), (54.8, 7.), (54.2, -10.)], au, n=300)
    lathe([(54.4, -10.), (.001, -10.)], jet('pit', '#050507', .3), n=120)
    for key, (r0, r1, n) in RINGS.items():
        mid, half = (r0 + r1) / 2, (r1 - r0) / 2
        main = GEM[key][1]
        lit = gem(key, .78, mid, half)
        glass = Mat('off' + key, tuple(.006 + .012 * v for v in rgb(main)), .22, 0., Coat_Weight=1., Coat_Roughness=.20, Specular_IOR_Level=.8)
        for i in range(n):
            a0, a1 = 360 / n * i, 360 / n * (i + 1)
            cut_gem(f'{key}{i}', r0 + .9, r1 - .9, a0, a1, lit if on else glass.m, seed=ord(key) * 10 + i)
            solid(f'{key}line{i}', sector(r0 + .1, r1 - .1, a0, a1, 1.5), 1., 4.4, au, .5, 2)
            # a gold bar between two segments
            x0, y0 = polar(mid, a0)
            bpy.ops.mesh.primitive_cube_add(size=1, location=(x0, y0, 5.), rotation=(0, 0, -math.radians(a0)), scale=(2.5, 2 * half + 1, 9.))
            o = bpy.context.object
            o.data.materials.append(au)
            b = o.modifiers.new('b', 'BEVEL')
            b.width, b.segments = .28, 3
        badge(key, mid)
    stage(.9 if on else 1.7)
    shot('board-on' if on else 'board-off', 380, 380, SC, SM)


if __name__ == '__main__':
    SC, SM = float(os.environ.get('SCALE', 3)), int(os.environ.get('SAMPLES', 48))
    for n in sys.argv[1:] or ('off', 'on'):
        board(n == 'on')
