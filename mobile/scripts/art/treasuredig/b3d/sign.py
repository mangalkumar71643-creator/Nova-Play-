"""What hangs and stands before the player: the sign with the game's name, the little board under it, the words of the ends, the wooden
panel with its tags, plates and buttons."""
from kit import *


def planks(seed=0, light='#c08244', dark='#5f3315'):
    return wood(f'p{seed}', light, dark, .045, 0, .62, seed, .5)


def show(name, w, h, mid=(0, 0), view='Khronos PBR Neutral'):
    shot(name, w, h, SC, SM, center=mid, view=view, bounces=5)


def sign():
    """236 x 104; the ropes run out of it at the top."""
    fresh()
    frontal()
    g = polish('gold', '#ffc640', .22)
    for s in (-1, 1):
        rope([(86 * s, 80, 0), (87 * s, 50, 0), (88 * s, 20, 0), (88 * s, -4, 0)], 2.3)
        rope([(44 * s, 4, -2), (45 * s, -12, -2), (45 * s, -38, -2)], 2.1)
    slab('p1', torn(-112, -6, 112, 36, 3, 4.6), 2, 10, planks(1), 1.3)
    slab('p2', torn(-66, -46, 66, -9.5, 8, 4.2), 1, 9, planks(5, '#b4763a'), 1.3)
    for s in (-1, 1):
        rope([(88 * s, 37.5, 9), (88 * s, 36, 12.4), (88 * s, 15, 12.9), (88 * s, -5, 12.4), (88 * s, -7.5, 9)], 2.0)
        nail(103 * s, 27, 10, 2.1, g)
        nail(103 * s, 3, 10, 2.1, g)
        nail(58 * s, -28, 9, 2.0, g)
    letters('TREASURE', 39, (0, 14.4), 11.5, spacing=1.03, sx=1.0)
    letters('DIG', 37, (0, -28.2), 10.5, spacing=1.08)
    show('sign', 240, 124, (0, 10))


def board():
    """216 x 34: the little board with the state of the game; the app writes on it."""
    fresh()
    frontal()
    g = polish('gold', '#ffc640', .22)
    for s in (-1, 1):
        rope([(52 * s, 30, -1), (52 * s, 18, -1), (52 * s, 4, -1)], 1.8)
    slab('p', torn(-106, -13.5, 106, 12.5, 21, 3.4, 6), 0, 6, planks(9, '#8a552a', '#3c1e0c'), 1.1)
    for s in (-1, 1):
        nail(99 * s, 7, 6, 1.5, g)
        nail(99 * s, -8, 6, 1.5, g)
    show('board', 220, 42, (0, 4))


def word(name, s, size, w, stops=GOLD_TEXT, spacing=1.04):
    def go():
        fresh()
        frontal(1.05)
        letters(s, size, (0, 0), 0, stops, spacing, 2.0)
        show(name, w, size * 1.34)
    return go


PANEL = 480., 232.


def panel():
    """Dark planks with a rope along the top; the app's controls stand on it."""
    fresh()
    frontal(.72)
    w, h = PANEL
    top = h / 2 - 9
    n = 5
    hh = (h + 6) / n
    box(-w, -h, w, top - 2, -9, -5.6, Mat('back', '#140803', .9).m, 0)
    for i in range(n):
        y1 = top - i * hh
        slab('p', torn(-w / 2 - 12, y1 - hh + .9, w / 2 + 12, y1, 40 + i, 1), -6, 0 + (i % 2) * .6, planks(30 + i, '#7c4a24', '#331808'), 1.1)
    rope([(x, top + 1.5 + 1.1 * math.sin(x / 31), 3.2) for x in np.linspace(-w / 2 - 14, w / 2 + 14, 40)], 4.4)
    show('panel', w, h)


def rim(pts, z, t, mat, name='rim'):
    """A raised edge along a closed outline."""
    p = np.array(pts)
    d = np.roll(p, -1, 0) - np.roll(p, 1, 0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    nrm = np.stack([d[:, 1], -d[:, 0]], 1)
    prof = [(-t, -2.), (-t, .5), (-t * .55, 1.5), (0, 1.9), (t * .55, 1.5), (t, .5), (t, -3.)]
    v = [(*(p[i] + nrm[i] * u), z + h) for i in range(len(p)) for u, h in prof]
    m, n = len(prof), len(p)
    f = [(i * m + k, ((i + 1) % n) * m + k, ((i + 1) % n) * m + k + 1, i * m + k + 1) for i in range(n) for k in range(m - 1)]
    return tidy(mesh(name, v, f, mat, True))


def face(name, color, deep, rough=.18, glow=.1, h=30.):
    """Enamel that is lighter at its head."""
    return shaded(name, [(0., deep), (.52, color), (1., tuple(min(1, 1.5 * v + .03) for v in rgb(color)))], -h / 2, h / 2, rough, 0., glow)


def plate(name, w, h, r, mat, rim_light='#ffc640', dome=2.4, t=2.1, extra=None, lit=1.):
    """A plate with a metal edge: tags, mode plates, buttons."""
    fresh()
    frontal(lit)
    mat = mat()
    g = polish('rim', rim_light, .2)
    pts = rounded(-w / 2 + 2.6, -h / 2 + 2.8, w / 2 - 2.6, h / 2 - 2.2, r)
    slab('under', [(x, y - 1.4) for x, y in pts], -5, -1.5, Mat('under', '#2a1206', .6).m, .8)
    slab('face', pts, -3, dome - 1, mat, dome * .8, 5)
    rim(pts, dome - .9, t, g)
    if extra:
        extra(g)
    show(name, w, h)


def tags():
    plate('tag0', 64, 42, 7, lambda: planks(61, '#70421f', '#2e1508'), '#a8702c', t=1.5)
    plate('tag1', 64, 42, 7, lambda: face('gold', '#f0a820', '#b86808', .3, .12, 42), '#ffd25a', t=1.9)
    plate('tag2', 64, 42, 7, lambda: face('sea', '#1490b4', '#0a4e78', .2, .16, 42), '#ffd25a', t=2.2)


def modes():
    plate('mode0', 124, 48, 9, lambda: planks(63, '#70421f', '#2e1508'), '#a8702c', t=1.6)
    plate('mode1', 124, 48, 9, lambda: face('sea', '#1490b4', '#0a4e78', .2, .16, 48), '#ffd25a', t=2.5)


def bet():
    plate('bet', 164, 58, 11, lambda: Mat('hollow', '#20100a', .5).m, '#c98c34', dome=.6, t=1.9)


def rounds():
    fresh()
    frontal()
    g = polish('rim', '#ffc640', .2)
    ring = lambda r, n=96: [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n)) for i in range(n)]
    slab('under', [(x, y - 1.3) for x, y in ring(19.4)], -4, -1, Mat('under', '#2a1206', .6).m, .8)
    lathe([(0, 4.2), (8, 3.9), (14, 2.6), (17.6, .6), (18.4, -2)], planks(70, '#a8682f', '#4c260f'), n=96)
    rim(ring(18.6), 1.2, 2.0, g)
    show('round', 44, 44)


def buttons():
    def dig(_):
        letters('DIG', 41, (18, .6), 2.4, [(.0, '#7a1c02'), (.5, '#b83a08'), (1., '#e8701c')], 1.12, 1.7, rim='#fff0b4')
        import shovel
        P = shovel.shovel(0)
        o = group(P)
        o.matrix_world = mathutils.Matrix.Translation((-66, -17, 8)) @ mathutils.Matrix.Rotation(math.radians(-38), 4, 'Z') @ mathutils.Matrix.Rotation(math.radians(-90), 4, 'X') @ mathutils.Matrix.Scale(.44, 4)
    plate('btn-dig', 218, 62, 15, lambda: face('gold', '#ffb010', '#cc6400', .2, .22, 62), '#ffe07a', dome=4.2, t=2.7, extra=dig)
    plate('btn-cash', 218, 62, 15, lambda: face('green', '#1fae3e', '#0a6a1e', .2, .16, 62), '#ffd95e', dome=4.2, t=2.7, extra=lambda _: letters('CASH OUT', 20, (0, 13.6), 2.4, [(.0, '#ffd23c'), (.5, '#fff0a0'), (1., '#ffffff')], 1.06, 1.1, rim='#063a10'))
    plate('btn-wait', 218, 62, 15, lambda: planks(64, '#7c4c26', '#3a1c0a'), '#a8702c', dome=3.2, t=2.0, extra=lambda _: letters('PICK A MOUND', 24, (0, .4), 1.6, [(.0, '#e0b060'), (1., '#fff0c4')], 1.04, 1.1))


JOBS = {
    'sign': sign, 'board': board, 'panel': panel, 'tags': tags, 'modes': modes, 'bet': bet, 'round': rounds, 'buttons': buttons,
    'w-crab': word('w-crab', 'CRAB!', 58, 200, RED_TEXT, 1.08), 'w-cash': word('w-cash', 'CASHED OUT!', 46, 320), 'w-clear': word('w-clear', 'ISLAND CLEARED!', 42, 372),
    'w-max': word('w-max', 'MAX WIN!', 54, 276),
}

if __name__ == '__main__':
    run(JOBS)
