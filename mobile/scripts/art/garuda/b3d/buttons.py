"""The round buttons of Garuda Gold, struck like old coins: copper discs with the sign raised in gold.
  spin, spin-arrow, spin-arrow-lit 104 x 104, btn-bet, btn-auto, btn-auto-on, btn-turbo, btn-turbo-on, btn-info 56 x 56, ex-off / ex-on 72 x 50
python3 buttons.py [names]"""
import sys
from relief import *
from lib3d import *
from gems import *
from symbols import light, HERE

LILITA = os.path.join(HERE, 'fonts', 'LilitaOne-Regular.ttf')


def copper(name='copper', light_='#d08a5c', deep='#4a2010', rough=.34):
    return gold(name, light_, deep=deep, rough=rough, grain=.10, ao=2.4)


def disc(W, r, mat, edge, rope=0):
    """A coin of radius r: a raised rim, a shallow bowl, a rope round the edge."""
    prof = [(0.001, 2.2), (r * .55, 2.3), (r * .76, 2.9), (r * .80, 3.3), (r * .82, 4.6), (r * .86, 5.3), (r * .90, 5.1), (r * .925, 3.6), (r * .94, 3.4)]
    lathe(prof, mat, n=200)
    lathe([(r * .935, 3.0), (r * .95, 4.4), (r * .975, 4.7), (r * 1.0, 3.6), (r * 1.005, 1.5), (r * .99, -2)], edge, n=200)
    if rope:
        for i in range(rope):
            a = 2 * math.pi * i / rope
            bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=10, radius=1, location=(math.cos(a) * r * .972, math.sin(a) * r * .972, 4.3), rotation=(0, 0, a + .72), scale=(r * .021, r * .046, r * .022))
            o = bpy.context.object
            o.data.materials.append(edge)
            o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))


def sign(P, W, mat, at=(0, 0), h=2.0, w=1.0, z=2.0):
    """A painted mask as a raised sign on the disc."""
    q = P.round(h, w)
    m = P.mask()
    field(q + z, P.w, P.h, mat, (at[0], at[1], 0), name='sign', keep=m > .05)


def glowing(name, color, k):
    m = Mat(name, color, .16, .75)
    m.b.inputs['Emission Color'].default_value = (*rgb(color), 1)
    m.b.inputs['Emission Strength'].default_value = k
    return m.m


def arrow_ring(P, cx, cy, r, w, a0, a1, head):
    """A circular arrow, clockwise from a0 to a1 degrees (0 = up), with its head at a1."""
    pts = [(cx + r * math.sin(math.radians(a)), cy - r * math.cos(math.radians(a))) for a in np.linspace(a0, a1, 90)]
    P.line(pts, w)
    P.circle(*pts[0], w / 2)
    a = math.radians(a1)
    px, py = pts[-1]
    tx, ty = math.cos(a), math.sin(a)          # the way it runs
    nx, ny = math.sin(a), -math.cos(a)
    P.poly([(px + nx * head, py + ny * head), (px - nx * head, py - ny * head), (px + tx * head * 1.35, py + ty * head * 1.35)])
    return P


def spin_disc():
    """The big copper coin with the ruby in its middle; the golden arrow is a picture of its own, so it can run round while the reels turn."""
    fresh()
    W = 104
    disc(W, 49, copper(), copper('edge', '#e09a64', rough=.28), 64)
    P = Paint(W, W)                                                         # the groove the arrow runs in
    P.circle(W / 2, W / 2, 33.2).circle(W / 2, W / 2, 21.8, 0)
    q = P.bevel(.9, 1.0)
    field(2.55 - q, W, W, copper('groove', '#a8683e'), name='groove', keep=P.mask() > .5)
    rg = gold('ring', '#ffcf55', rough=.18, grain=0)
    lathe([(15.2, 9.6), (15.7, 11.4), (16.9, 12.4), (18.3, 11.6), (19.0, 9.0), (19.2, 2.0)], rg, n=140)
    for i in range(28):
        a = 2 * math.pi * i / 28
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=8, radius=.85, location=(math.cos(a) * 17.0, math.sin(a) * 17.0, 12.2))
        bpy.context.object.data.materials.append(rg)
        bpy.context.object.data.polygons.foreach_set('use_smooth', [True] * len(bpy.context.object.data.polygons))
    gem('round', 'ruby', 15.8, (0, 0, 10.4), n=8, glow=1.05, crown=.24, table=.54, mid=.80)
    light(.9)
    shot('spin', W, W, SC, SM)


def spin_arrow(lit):
    fresh()
    W = 104
    g = glowing('g', '#ffc81e', .42) if lit else gold('g', '#ffd34e', deep='#7a3a04', rough=.16, grain=0)
    sign(arrow_ring(Paint(W, W), W / 2, W / 2, 27.5, 7.6, -128, 128, 9.6), W, g, h=3.4, w=2.6, z=2.6)
    light(.9)
    shot('spin-arrow-lit' if lit else 'spin-arrow', W, W, SC, SM)


def button(name, draw, on=False, letter=None):
    fresh()
    W = 56
    c = copper('copper', '#e8a050' if on else '#c8845a')
    disc(W, 26, c, copper('edge', '#ffc860' if on else '#dc9866', rough=.26), 44)
    g = glowing('g', '#ffd84a', .46) if on else gold('g', '#ffd34e', deep='#7a3a04', rough=.16, grain=0)
    if draw:
        P = Paint(W, W)
        draw(P, W / 2)
        sign(P, W, g, h=2.2, w=1.3, z=2.0)
    if letter:
        letter(g)
    light(.92)
    if on:
        area((0, 0, 40), 50, 7000, '#ffd060', glossy=False)
    shot(name, W, W, SC, SM)


def d_bet(P, c):
    """A pile of three coins with a plus on the top one."""
    for k, y in enumerate((9.2, 4.2, -.8)):
        pts = [(c + 11.5 * math.cos(t), c + y + 4.3 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 60)]
        P.poly([(x, yy + 1.1) for x, yy in pts], 0)
        P.poly(pts)
        P.poly([(c - 11.5, c + y), (c + 11.5, c + y), (c + 11.5, c + y - 2.4), (c - 11.5, c + y - 2.4)])
        P.poly([(x, yy - 2.4) for x, yy in pts])
    top = [(c + 11.5 * math.cos(t), c - 4.4 + 4.6 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 60)]
    P.poly([(x, y + 1.0) for x, y in top], 0)
    P.poly(top)
    for a, b in ((8.0, 2.7), (2.9, 7.4)):
        P.rect(c - a / 2 - .9, c - 10.3 - b / 2 - .9, c + a / 2 + .9, c - 10.3 + b / 2 + .9, .6, 0)
    P.rect(c - 4.4, c - 11.7, c + 4.4, c - 8.9, .5)
    P.rect(c - 1.4, c - 14.6, c + 1.4, c - 6.0, .5)


def d_auto(P, c):
    arrow_ring(P, c, c, 12.6, 2.9, -62, 74, 4.1)
    arrow_ring(P, c, c, 12.6, 2.9, 118, 254, 4.1)
    P.poly([(c - 3.9, c - 6.2), (c + 6.6, c), (c - 3.9, c + 6.2)])


def d_turbo(P, c):
    P.poly([(c + 3.4, c - 14.5), (c - 9.0, c + 2.2), (c - 1.4, c + 2.2), (c - 4.2, c + 14.6), (c + 9.2, c - 3.4), (c + 1.3, c - 3.4)])


def ex(on):
    """The EX badge: a gold-rimmed disc with EX standing on it and an arrow that climbs out of its side."""
    fresh()
    W, H = 74, 52
    at = (-9, -1)
    r = 22
    m = Mat('face', '#e8480a' if on else '#6a3a24', .22, 0., Coat_Weight=1.)
    if on:
        m.b.inputs['Emission Color'].default_value = (*rgb('#ff5a10'), 1)
        m.b.inputs['Emission Strength'].default_value = .30
    lathe([(0.001, 3.2), (r * .5, 3.0), (r * .86, 1.6)], m.m, (*at, 0), 120)
    rim = gold('rim', '#ffcf55' if on else '#c89a5a', rough=.18, grain=0)
    lathe([(r * .84, 1.2), (r * .87, 3.4), (r * .93, 4.2), (r * .99, 3.2), (r * 1.01, .6), (r, -1)], rim, (*at, 0), 140)
    g = gold('g', '#ffdf66' if on else '#d8b070', rough=.15, grain=0)
    if on:
        g2 = Mat('x', '#ffd84a', .16, .8)
        g2.b.inputs['Emission Color'].default_value = (*rgb('#ffe06a'), 1)
        g2.b.inputs['Emission Strength'].default_value = .30
        g = g2.m
    dark = Mat('edge', '#4a1000' if on else '#2c1408', .4).m
    f = os.path.join(HERE, 'fonts', 'LilitaOne-Regular.ttf')
    for mat, off, z, d, b in ((dark, 1.2, 4.2, .9, .3), (g, 0, 6.0, .9, .6)):
        o = text('EX', f, 25, mat, (at[0] - 1.5, at[1] - .6, z), d, b, offset=off, spacing=1.0)
        o.data.shear = .16
    P = Paint(W, H)
    cx, cy = W / 2, H / 2
    shaft = curve([(cx + 9.5, cy + 17.0), (cx + 17, cy + 10.5), (cx + 20.5, cy + 1.5), (cx + 21.2, cy - 7.5)])
    for big, h_, z, mt in ((1.3, .8, 5.0, dark), (0, 2.0, 6.0, g)):
        P = Paint(W, H)
        for i, (x, y) in enumerate(shaft):
            P.circle(x, y, 1.0 + 2.9 * i / len(shaft) + big)
        P.poly([(cx + 11.0 - big * 1.7, cy - 6.0 + big), (cx + 31.4 + big * 1.7, cy - 6.0 + big), (cx + 21.4, cy - 20.5 - big * 1.8)])
        sign(P, W, mt, h=h_ + 1.0, w=1.5, z=z)
    light(.95)
    shot('ex-on' if on else 'ex-off', W, H, SC, SM)


def info():
    def d_info(P, c):
        P.circle(c, c - 10.2, 3.1)
        P.rect(c - 2.4, c - 4.6, c + 2.4, c + 11.6, .6)
        P.rect(c - 5.0, c - 4.6, c + 1.0, c - 1.9, .6)
        P.rect(c - 5.6, c + 9.0, c + 5.6, c + 11.9, .7)
    button('btn-info', d_info)


if __name__ == '__main__':
    SC, SM = float(os.environ.get('SCALE', 3)), int(os.environ.get('SAMPLES', 64))
    JOBS = {'spin': spin_disc, 'spin-arrow': lambda: spin_arrow(False), 'spin-arrow-lit': lambda: spin_arrow(True), 'btn-bet': lambda: button('btn-bet', d_bet), 'btn-auto': lambda: button('btn-auto', d_auto), 'btn-auto-on': lambda: button('btn-auto-on', d_auto, True),
            'btn-turbo': lambda: button('btn-turbo', d_turbo), 'btn-turbo-on': lambda: button('btn-turbo-on', d_turbo, True), 'btn-info': info, 'ex-off': lambda: ex(False), 'ex-on': lambda: ex(True)}
    for n in sys.argv[1:] or JOBS:
        JOBS[n]()
