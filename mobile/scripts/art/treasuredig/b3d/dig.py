"""The dig site: sand heaps, the hole a heap turns into, and the front edge of the hole that a find comes up behind."""
from kit import *

W, H = 116., 100.                                           # one patch of sand, in the picture
SEEDS = (11, 23, 37, 58)


def patch(seed, t):
    """The height of the sand, and how damp it is: a heap (t = 0) that turns into a hole with a wall round it (t = 1)."""
    step = .5
    xs, ys = np.arange(-W / 2 - 8, W / 2 + 8, step), np.arange(-H / 2 / SIN - 10, H / 2 / SIN + 10, step)
    X, Y = np.meshgrid(xs, ys)
    sh = X.shape
    lump, grain, warp = noise(sh, 14, seed), noise(sh, 5, seed + 1, 2), noise(sh, 30, seed + 2, 2)
    r = np.hypot(X, Y * 1.0) * (1 + .045 * warp)
    heap = 35 * (1 - smooth(0, 41, r)) ** .95 - 2.6 * np.exp(-(r / 8) ** 2)
    heap += (1.5 * lump + .55 * grain) * smooth(0, 9, heap)
    wall = 8.2 * np.exp(-((r - 31) / 7.2) ** 2) * (1 + .22 * lump)
    pit = -15 * (1 - smooth(9, 27, r))
    hole = wall + pit + (.9 * lump * smooth(44, 30, r) + .45 * grain) * .8
    z = heap * (1 - t) + hole * t + .22 * lump
    damp = np.clip(smooth(2., -8., z) * t * 1.05, 0, 1)
    front = smooth(29.4, 31.2, r) * smooth(-2, -9, Y)       # the wall on the player's side
    return xs, ys, z, damp, front


def light():
    """The sun lower than on the open beach: the heaps stand out by their lit side and the shadow they throw. (pack.py brings the sand
    round them back to the colour of the beach.)"""
    evening(1.15, fill=.8, front=.25, az=150., el=30., warm=False)


def heaps():
    for i, seed in enumerate(SEEDS):
        fresh()
        light()
        xs, ys, z, d, f = patch(seed, 0.)
        relief(z, xs, ys, sand(damp=True), damp=d)
        snap(f'heap{i}', W, H, clear=False)


HOLES = (('half0', 71, .42), ('half1', 72, .74), ('hole0', 73, 1.), ('hole1', 91, 1.))


def holes():
    for name, seed, t in HOLES:
        fresh()
        light()
        xs, ys, z, d, f = patch(seed, t)
        relief(z, xs, ys, sand(damp=True), damp=d)
        snap(name, W, H, clear=False)


def rims():
    """The wall in front of a hole on its own: what comes out of the hole is drawn behind it."""
    for name, seed, t in HOLES[1:]:
        fresh()
        light()
        xs, ys, z, d, f = patch(seed, t)
        m = sand(damp=True)
        n = m.node_tree.nodes.new('ShaderNodeAttribute')
        n.attribute_name = 'front'
        m.node_tree.links.new(n.outputs['Fac'], m.node_tree.nodes['Principled BSDF'].inputs['Alpha'])
        relief(z, xs, ys, m, damp=d, front=f)
        snap(name.replace('hole', 'rim').replace('half1', 'rim2'), W, H)


def plain():
    fresh()
    light()
    xs, ys, z, d, f = patch(5, 0.)
    relief(z * 0 + noise(z.shape, 14, 5) * .22, xs, ys, sand(damp=True), damp=d * 0)
    snap('plain', W, H, clear=False)


if __name__ == '__main__':
    run({'heaps': heaps, 'holes': holes, 'rims': rims, 'plain': plain})
