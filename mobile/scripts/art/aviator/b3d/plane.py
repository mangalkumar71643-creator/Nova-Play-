"""The red biplane: lacquered fabric, gold trim, a nine-cylinder engine, a pilot with a white scarf. Metres; x = ahead (the nose), y = up,
z = the pilot's right (towards us). It matches the plane on the game's tile.
python3 plane.py still                 one large picture, to look at
python3 plane.py fly [n ...]           the film of the flight: it rocks in the air and the scarf flutters (no propeller: the app turns that)
python3 plane.py away [n ...]          it banks and leaves (with the propeller)
python3 plane.py prop                  the turning propeller as seen from the front: a blurred disc, and the still wooden one
python3 plane.py nose                  the engine from the front"""
import json
import os
import sys
os.environ.setdefault('GG_TMP', '/tmp/aviator-b3d')
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', 'garuda', 'b3d'))
from lib3d import Mat, area, bpy, fresh, gold, lathe, link, math, mathutils, mesh, np, rgb, world, THREADS, TMP  # noqa: E402,F401
from scipy.interpolate import PchipInterpolator  # noqa: E402

FILM, AWAY = 48, 20
YAW, PITCH, ELEV, FAR = 31., 18., 13., 26.                              # the nose turned towards us, the camera a little above, its distance
RED, CREAM = '#c4061c', '#fff1d2'
PIT, DECK = -1.28, .50                                      # the middle of the cockpit, and how high the body's back is there
HUB = (3.02, .0, 0.)                                        # the middle of the propeller
BLADE = 1.34


def smooth(o):
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def grid(name, P, mat, closed=(False, False), caps=False):
    """A skin over P[i][j]."""
    P = np.asarray(P, float)
    n, m = P.shape[:2]
    f = []
    for i in range(n - (0 if closed[0] else 1)):
        for j in range(m - (0 if closed[1] else 1)):
            a, b, c, d = i * m + j, i * m + (j + 1) % m, ((i + 1) % n) * m + (j + 1) % m, ((i + 1) % n) * m + j
            f.append((a, b, c, d))
    if caps:
        f += [tuple(range(m))[::-1], tuple((n - 1) * m + j for j in range(m))]
    o = mesh(name, [tuple(v) for v in P.reshape(-1, 3)], f, mat)
    return smooth(o)


def rod(a, b, r, mat, n=10, flat=1.):
    """A strut from a to b; `flat` < 1 makes it thin across and long along x, like a real one."""
    a, b = np.array(a, float), np.array(b, float)
    d = (b - a) / np.linalg.norm(b - a)
    u = np.array([1., 0, 0]) - d * d[0]
    if np.linalg.norm(u) < .05:
        u = np.array([0, 1., 0]) - d * d[1]
    u /= np.linalg.norm(u)
    v = np.cross(d, u)
    ring = [(math.cos(t) * u + math.sin(t) * v * flat) * r for t in np.linspace(0, 2 * math.pi, n, endpoint=False)]
    return grid('rod', [[a + q for q in ring], [b + q for q in ring]], mat, closed=(False, True), caps=True)


def lacquer(name, color, rough=.24, bump=0., deep='#3a0006'):
    """Doped fabric under a clear coat, darker in the joints; `bump` shows the ribs below it."""
    m = Mat(name, color, rough, 0., Coat_Weight=1., Coat_Roughness=.05, Specular_IOR_Level=.55)
    ao = m.node('ShaderNodeAmbientOcclusion', samples=4, Distance=.5)
    r = m.ramp(ao.outputs['AO'], [(.2, '#6a5050'), (.85, '#ffffff')])
    c = m.t.nodes.new('ShaderNodeRGB')
    c.outputs[0].default_value = (*rgb(color), 1)
    m.link(m.mul(c.outputs[0], r.outputs[0]), m.b.inputs['Base Color'])
    return m


def painted(name, bands, rough=.24, ribs=.35, strength=.5):
    """The wing's paint: bands across the span [(from, colour), ...] by |z| in metres, with the ribs showing through."""
    m = Mat(name, RED, rough, 0., Coat_Weight=1., Coat_Roughness=.05, Specular_IOR_Level=.55)
    tc = m.node('ShaderNodeTexCoord')
    sp = m.node('ShaderNodeSeparateXYZ')
    m.link(tc.outputs['Object'], sp.inputs[0])
    ab = m.node('ShaderNodeMath', operation='ABSOLUTE')
    m.link(sp.outputs['Z'], ab.inputs[0])
    dv = m.node('ShaderNodeMath', operation='DIVIDE')
    dv.inputs[1].default_value = 6.
    m.link(ab.outputs[0], dv.inputs[0])
    rp = m.ramp(dv.outputs[0], [(z / 6, c) for z, c in bands])
    rp.color_ramp.interpolation = 'CONSTANT'
    ao = m.node('ShaderNodeAmbientOcclusion', samples=4, Distance=.5)
    oc = m.ramp(ao.outputs['AO'], [(.2, '#6a5050'), (.85, '#ffffff')])
    m.link(m.mul(rp.outputs[0], oc.outputs[0]), m.b.inputs['Base Color'])
    wv = m.node('ShaderNodeMath', operation='PINGPONG')
    wv.inputs[1].default_value = ribs / 2
    m.link(ab.outputs[0], wv.inputs[0])
    pw = m.node('ShaderNodeMath', operation='POWER')
    dd = m.node('ShaderNodeMath', operation='DIVIDE')
    dd.inputs[1].default_value = ribs / 2
    m.link(wv.outputs[0], dd.inputs[0])
    m.link(dd.outputs[0], pw.inputs[0])
    pw.inputs[1].default_value = 5.
    bp = m.node('ShaderNodeBump', Strength=strength, Distance=.03)
    m.link(pw.outputs[0], bp.inputs['Height'])
    m.link(bp.outputs[0], m.b.inputs['Normal'])
    return m.m


# ------------------------------------------------------------------ the body
ST = np.array([  # x, middle, half width, up, down, squareness
    (2.08, .00, .555, .555, .555, 2.0), (1.70, .00, .560, .565, .580, 2.1), (1.10, .00, .545, .575, .610, 2.3), (.45, .00, .505, .590, .600, 2.4),
    (-.15, .01, .455, .575, .560, 2.4), (-.85, .03, .385, .500, .490, 2.3), (-1.65, .07, .300, .390, .400, 2.2), (-2.5, .11, .205, .280, .300, 2.1),
    (-3.25, .15, .110, .185, .205, 2.0), (-3.72, .18, .040, .110, .120, 2.0)])
ST = ST[::-1]
_F = [PchipInterpolator(ST[:, 0], ST[:, k]) for k in range(1, 6)]


def skin(x, a, out=0.):
    """A place on the body: a = angle round it (0 = the side facing us, 90 = the top)."""
    cy, hw, up, dn, n = (float(f(x)) for f in _F)
    c, s = math.cos(a), math.sin(a)
    h = up if s > 0 else dn
    k = (abs(c) ** n + abs(s) ** n) ** (-1 / n)
    return np.array([x, cy + (h + out) * k * s, (hw + out) * k * c])


def body(red, cream, au, dark, leather):
    X = np.r_[np.linspace(-3.72, -3.2, 10)[:-1], np.linspace(-3.2, 2.08, 70)]
    A = np.linspace(0, 2 * math.pi, 72, endpoint=False)
    out = [grid('body', [[skin(x, a) for a in A] for x in X], red, closed=(False, True), caps=True)]
    for side in (1, -1):                                    # the flash along the side: cream between two gold lines, thinner towards the tail
        def strip(name, lo, hi, mat, d):
            P = []
            for x in np.linspace(-3.3, 2.06, 60):
                t = (x + 3.3) / 5.36
                mid, half = .17 + .10 * (1 - t) ** 2, .035 + .20 * t ** 1.5
                aa = np.linspace(mid + half * lo, mid + half * hi, 7)
                P.append([skin(x, a if side > 0 else math.pi - a, d) for a in aa])
            out.append(grid(name, P if side > 0 else [q[::-1] for q in P], mat))
        strip('flash', -1., 1., cream, .006)
        strip('line', -1.28, -.96, au, .010)
        strip('line', .96, 1.28, au, .010)
    # the cockpit: a padded hole in the top, the windscreen in front of it, the fairing behind the head
    cx = PIT
    rim = []
    for t in np.linspace(0, 2 * math.pi, 48, endpoint=False):
        px, pz = cx + .36 * math.cos(t), .23 * math.sin(t)
        py = skin(px, math.acos(max(-1, min(1, pz / (float(_F[1](px)) + .02)))))[1]
        rim.append((px, py + .02, pz))
    rim = np.array(rim)
    P = []
    for i, c in enumerate(rim):
        ta = rim[(i + 1) % 48] - rim[i - 1]
        ta /= np.linalg.norm(ta)
        u = np.array([0, 1., 0])
        v = np.cross(ta, u)
        P.append([c + .05 * (math.cos(b) * v + math.sin(b) * u) for b in np.linspace(0, 2 * math.pi, 12, endpoint=False)])
    out.append(grid('pad', P, leather, closed=(True, True)))
    out.append(grid('hole', [[c * (1, 1, 1) for c in rim], [(c[0] * .96 + cx * .04, c[1] - .05, c[2] * .9) for c in rim], [(cx, .16, 0)] * 48], dark, closed=(False, True)))
    P = []
    for x in np.linspace(PIT - .38, PIT - 1.75, 24):
        t = (PIT - .38 - x) / 1.37
        h, w = .31 * (1 - t) ** 1.3 * min(1, (t + .05) * 9), .15 * (1 - t) ** .8
        top = skin(x, math.pi / 2)[1] - .04
        P.append([(x, top + h * math.sin(b), w * math.cos(b)) for b in np.linspace(0, math.pi, 16)])
    out.append(grid('fairing', P, red))
    return out


def screen(au):
    g = Mat('glass', '#cfe8ff', .03, 0., Transmission_Weight=1., IOR=1.2, Alpha=.55).m
    P, E = [], []
    for u in np.linspace(-1, 1, 15):
        row = []
        for v in np.linspace(0, 1, 6):
            a = u * 1.05
            r = .30 - .03 * v
            row.append((PIT + .48 + .14 * math.cos(a) - .16 * v, DECK + .01 - .05 * abs(u) ** 2 + .30 * v * (1 - .22 * u * u), r * math.sin(a) * .92))
        P.append(row)
        E.append(row[-1])
    o = [grid('glass', P, g)]
    for a, b in zip(E[:-1], E[1:]):
        o.append(rod(a, b, .016, au, 8))
    for e in (P[0], P[-1]):
        o.append(rod(e[0], e[-1], .016, au, 8))
    return o


# ------------------------------------------------------------------ the wings
def foil(n=26, thick=.115, camber=.045):
    """A wing's section: x from 0 (front) to 1 (back)."""
    t = (1 - np.cos(np.linspace(0, math.pi, n))) / 2
    y = 5 * thick * (.2969 * np.sqrt(t) - .126 * t - .3516 * t**2 + .2843 * t**3 - .1036 * t**4)
    c = 4 * camber * t * (1 - t)
    return np.r_[np.c_[t[::-1], (c + y)[::-1]], np.c_[t[1:-1], (c - y)[1:-1]]]


def wing(x0, y0, half, chord, mat, rise=.02, n=64, tip=.95, root=0., thick=.115):
    """Both halves in one piece: x0 = its front edge, y0 its height; the tips are round."""
    F = foil(thick=thick)
    P = []
    Z = np.r_[-np.cos(np.linspace(0, math.pi / 2, n // 2)) , np.cos(np.linspace(math.pi / 2, 0, n // 2))[1:]] * half
    Z = half * np.sign(Z) * (1 - (1 - np.abs(Z) / half) ** 1.0)
    for z in Z:
        q = max(0., (abs(z) - (half - tip)) / tip)
        k = math.sqrt(max(0., 1 - q**2.3)) if q < 1 else 0.
        c = max(.02, chord * k)
        fx = x0 - chord * (1 - k) * .36
        P.append([(fx - c * u, y0 + rise * abs(z) + v * max(c, .12 * k) * 1. , z) for u, v in F])
    return grid('wing', P, mat, closed=(False, True), caps=True)


def wings(red, au, wood, steel):
    top = painted('top', [(0, RED), (2.55, '#e8a524'), (2.62, CREAM), (3.18, '#e8a524'), (3.25, RED), (3.50, CREAM), (3.72, RED)])
    low = painted('low', [(0, RED), (2.35, '#e8a524'), (2.42, CREAM), (2.95, '#e8a524'), (3.02, RED), (3.24, CREAM), (3.44, RED)])
    o = [wing(1.68, 1.30, 4.45, 1.42, top, .022), wing(1.20, -.40, 4.05, 1.32, low, .040)]
    yt = lambda z: 1.30 + .022 * abs(z) + .02                # noqa: E731
    yl = lambda z: -.40 + .040 * abs(z) + .08                # noqa: E731
    for s in (1, -1):
        z = 2.72 * s
        a, b = (1.45, yt(z), z), (1.02, yl(z), z)
        c, d = (.62, yt(z), z), (.20, yl(z), z)
        for p, q in ((a, b), (c, d), (b, c)):
            o.append(rod(p, q, .055, au, 12, .45))
        zi = .38 * s                                         # the struts that carry the top wing over the body
        for xt, xb in ((1.42, 1.25), (.66, .62)):
            o.append(rod((xt, yt(zi), zi * 1.25), (xb, .48, zi), .042, au, 10, .5))
        o.append(rod((.66, yt(zi), zi * 1.25), (1.25, .48, zi), .034, au, 10, .5))
        zb = .44 * s
        for p, q in (((1.40, yt(z), z), (1.0, -.33, zb)), ((.60, yt(z), z), (.22, -.33, zb)), ((1.05, yl(z), z), (1.40, yt(zi), zi)), ((.22, yl(z), z), (.62, yt(zi), zi))):
            o.append(rod(p, q, .010, steel, 6))
    return o


def tail(red, cream, au):
    def plate(pts, t, mat, axis):
        """A flat piece with soft edges: pts in its plane."""
        p = np.array(pts, float)
        k = np.r_[0, np.cumsum(np.hypot(*np.diff(np.r_[p, p[:1]], axis=0).T))]
        from scipy.interpolate import CubicSpline
        q = CubicSpline(k, np.r_[p, p[:1]], bc_type='periodic')(np.linspace(0, k[-1], 90, endpoint=False))
        c = q.mean(0)
        L = []
        for h, s in ((-1, .0), (-1, .80), (-.72, .93), (0, 1.), (.72, .93), (1, .80), (1, .0)):
            r = c + (q - c) * s
            e = h * t * np.ones(len(r))
            L.append(np.c_[r[:, 0], r[:, 1], e] if axis == 'z' else np.c_[r[:, 0], e, r[:, 1]])
        return grid('plate', L, mat, closed=(False, True))
    o = []
    fin = plate([(-2.72, .36), (-3.02, .80), (-3.36, 1.22), (-3.78, 1.34), (-4.10, 1.08), (-4.16, .62), (-4.02, .18), (-3.84, .02), (-3.4, .18)], .045, red, 'z')
    o.append(fin)
    st = plate([(-2.86, 0), (-2.94, .55), (-3.16, 1.20), (-3.44, 1.52), (-3.80, 1.50), (-3.98, 1.15), (-3.98, .5), (-3.90, 0), (-3.98, -.5), (-3.98, -1.15), (-3.80, -1.50), (-3.44, -1.52), (-3.16, -1.20), (-2.94, -.55)], .035, red, 'y')
    st.location = (0, .22, 0)
    o.append(st)
    for s in (1, -1):                                        # gold bands on the rudder, and a star
        for k, (x0, x1) in enumerate(((-3.99, -3.91), (-3.87, -3.83))):
            P = [[(x, y, s * .050) for y in np.linspace(.30, 1.10 - .12 * k * 0, 8)] for x in (x0, x1)]
            o.append(grid('band', P if s < 0 else P[::-1], au if k == 0 else cream))
        star = []
        for i in range(10):
            r = .20 if i % 2 == 0 else .085
            a = math.pi / 2 + i * math.pi / 5
            star.append((-3.52 + r * math.cos(a), .72 + r * math.sin(a), s * .052))
        v = star + [(-3.52, .72, s * .085)]
        f = [(i, (i + 1) % 10, 10) if s > 0 else ((i + 1) % 10, i, 10) for i in range(10)]
        o.append(mesh('star', v, f, cream))
        o.append(rod((-3.55, 1.02, .03 * s), (-3.5, .26, 1.1 * s), .010, au, 6))
    return o


# ------------------------------------------------------------------ the engine and the wheels
def engine(red, au, steel, dark, cream):
    o = []
    def turn(pts, mat, n=96):
        q = lathe([(r, x) for x, r in pts], mat, n=n, axis='Y')
        q.rotation_euler = (0, 0, -math.pi / 2)
        return smooth(q)
    o.append(turn([(1.92, .57), (2.05, .66), (2.30, .705), (2.50, .705)], red))
    o.append(turn([(2.50, .712), (2.60, .715), (2.70, .700), (2.765, .655), (2.78, .60), (2.765, .55), (2.70, .52), (2.55, .51), (2.2, .52)], au))
    o.append(turn([(2.47, .700), (2.48, .722), (2.53, .722), (2.54, .700)], cream))
    o.append(turn([(2.20, .0), (2.20, .55)], dark))
    o.append(turn([(2.2, .25), (2.58, .24), (2.70, .20), (2.80, .12), (2.84, .0)], steel, 48))
    for i in range(9):
        a = 2 * math.pi * i / 9 + .17
        u = np.array([0, math.cos(a), math.sin(a)])
        c = np.array([2.46, 0, 0])
        o.append(rod(c + u * .18, c + u * .49, .068, dark, 14))
        for k in range(6):
            p = c + u * (.27 + .036 * k)
            o.append(rod(p, p + u * .014, .092, steel, 18))
        for s in (-1, 1):
            w = np.cross(u, (1, 0, 0)) * .05 * s
            o.append(rod(np.array([2.66, 0, 0]) + u * .20 + w * .5, np.array([2.60, 0, 0]) + u * .47 + w, .011, au, 6))
    for s in (1, -1):                                        # the exhaust
        o.append(rod((2.0, -.47, .33 * s), (1.45, -.60, .42 * s), .065, steel, 14))
    for q in o:
        q['part'] = 'engine'
    o.append(turn([(2.78, .0), (2.80, .10), (2.92, .135), (3.02, .135), (3.13, .105), (3.21, .05), (3.235, .0)], au, 48))
    o[-1]['part'] = 'cap'
    return o


def gear(red, au, steel, rubber):
    o = []
    for s in (1, -1):
        hub = np.array([1.52, -1.34, .98 * s])
        def turn(pts, mat):
            q = lathe([(r, h * s) for h, r in pts], mat, n=64, axis='Y')
            q.rotation_euler = (math.pi / 2, 0, 0)
            q.location = tuple(hub)
            return smooth(q)
        t = [(.085 * math.sin(a), .325 + .085 * math.cos(a)) for a in np.linspace(-math.pi * .95, math.pi * .95, 24)]
        o.append(turn(t, rubber))
        o.append(turn([(.075, .0), (.085, .06), (.060, .09), (.035, .24), (.03, .27)], red))
        o.append(turn([(-.075, .0), (-.06, .09), (-.035, .24), (-.03, .27)], red))
        o.append(turn([(.035, .235), (.055, .255), (.035, .275)], au))
        o.append(turn([(.08, .0), (.115, .0), (.108, .035), (.085, .06)], au))
        o.append(rod((1.62, -.42, .36 * s), hub - (0, 0, .10 * s), .045, red, 12, .5))
        o.append(rod((.92, -.44, .36 * s), hub - (0, 0, .10 * s), .040, red, 12, .5))
    o.append(rod((1.52, -1.34, -.95), (1.52, -1.34, .95), .032, steel, 10))
    o.append(rod((-3.25, -.02, 0), (-3.62, -.26, 0), .030, steel, 8))
    return o


def ball(c, r, mat, s=(1, 1, 1), n=32):
    P = [[(c[0] + r * s[0] * math.sin(a) * math.cos(b), c[1] + r * s[1] * math.cos(a), c[2] + r * s[2] * math.sin(a) * math.sin(b)) for b in np.linspace(0, 2 * math.pi, n, endpoint=False)] for a in np.linspace(.001, math.pi - .001, n // 2)]
    return grid('ball', P, mat, closed=(False, True))


def pilot(au):
    hide = Mat('hide', '#5a2c12', .5, 0., Coat_Weight=.3, Coat_Roughness=.3).m
    face = Mat('face', '#e0a07a', .5, 0., Subsurface_Weight=.15).m
    lens = Mat('lens', '#0a1a2c', .04, 0., Coat_Weight=1.).m
    X, Y = PIT, DECK + .40
    o = [ball((X, Y, 0), .185, hide, (1.06, 1.05, .95)), ball((X + .065, Y - .025, 0), .155, face, (1., 1.02, .88)), ball((X - .04, Y - .30, 0), .24, hide, (.8, .75, .95)), ball((X + .225, Y - .035, 0), .03, face)]
    for s in (1, -1):
        q = lathe([(.0, .03), (.045, .03), (.062, .018), (.066, .0), (.05, -.01)], au, n=28, axis='Z')
        q.location, q.rotation_euler = (X + .195, Y + .035, .068 * s), (0, math.radians(90 - 16 * s), 0)
        o.append(smooth(q))
        o.append(ball((X + .202, Y + .035, .068 * s), .045, lens, (.5, 1, 1)))
    for s in (1, -1):
        o.append(rod((X + .18, Y + .035, .11 * s), (X - .07, Y + .05, .185 * s), .018, hide, 8))
    return o


def scarf(t, white):
    """Two ends of silk in the wind behind the pilot; the same again after t = 1."""
    o = []
    P = []
    for a in np.linspace(0, 2 * math.pi, 32, endpoint=False):
        P.append([(PIT - .02 + (.155 + .05 * math.cos(b)) * math.cos(a), DECK + .235 + .05 * math.sin(b) + .02 * math.cos(a), (.15 + .05 * math.cos(b)) * math.sin(a)) for b in np.linspace(0, 2 * math.pi, 10, endpoint=False)])
    o.append(grid('scarf', P, white, closed=(True, True)))
    for e, (z0, L, w, ph, up) in enumerate(((.05, 1.70, .19, 0., .52), (-.05, 1.30, .17, 2.1, .36))):
        P = []
        for u in np.linspace(0, 1, 44):
            k = u ** 1.15
            wave = lambda q: math.sin(2 * math.pi * (1.35 * u - 4 * t) + ph + q)                # noqa: E731,B023
            x = PIT - .14 - L * u
            y = DECK + .27 + up * k + .13 * k * wave(0.)
            z = z0 + .15 * k * math.sin(2 * math.pi * (1.1 * u - 4 * t) + ph + 1.3)
            tw = .55 * k * wave(.9)
            ww = w * (.55 + .45 * min(1, u * 4)) / 2
            P.append([(x, y + ww * s * math.cos(tw) , z + ww * s * math.sin(tw) + .012 * math.cos(6 * s)) for s in np.linspace(-1, 1, 9)])
        q = grid('silk', P, white)
        b = q.modifiers.new('t', 'SOLIDIFY')
        b.thickness = .012
        o.append(q)
    return o


def prop_disc(au=None):
    """The turning propeller: two blurred blades and a gold ring where their tips run."""
    N = 1024
    y, x = np.mgrid[0:N, 0:N].astype(np.float32)
    x, y = (x + .5) / N * 2 - 1, 1 - (y + .5) / N * 2
    r, a = np.hypot(x, y), np.arctan2(y, x)
    d = np.abs(np.angle(np.exp(2j * a))) / 2                  # how far from the nearer blade (radians)
    lobe = np.exp(-(d / .42) ** 2)
    edge = np.clip((1. - r) / .012, 0, 1)
    al = (.13 + .50 * lobe * (.55 + .45 * np.clip(1 - r, 0, 1))) * edge * np.clip((r - .10) / .16, 0, 1)
    tip = np.exp(-((r - .945) / .030) ** 2)
    al = np.clip(al + tip * (.16 + .55 * lobe) * edge, 0, .93)
    wood, gold_ = np.array(rgb('#f3d9a8')), np.array(rgb('#ffc63a'))
    c = wood * (1 - tip[..., None]) + gold_ * tip[..., None]
    c = c * (.82 + .4 * lobe[..., None])
    return np.dstack([c, al]).astype(np.float32)


def disc_object(x=HUB[0], R=BLADE):
    a = prop_disc()
    im = bpy.data.images.new('disc', a.shape[1], a.shape[0], alpha=True, float_buffer=True)
    im.colorspace_settings.name = 'Linear Rec.709'
    im.pixels.foreach_set(a[::-1].ravel())
    im.update()
    m = bpy.data.materials.new('disc')
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    tex, tr, em, mx, out = (t.nodes.new(k) for k in ('ShaderNodeTexImage', 'ShaderNodeBsdfTransparent', 'ShaderNodeEmission', 'ShaderNodeMixShader', 'ShaderNodeOutputMaterial'))
    tex.image = im
    t.links.new(tex.outputs['Color'], em.inputs[0])
    em.inputs[1].default_value = .8
    t.links.new(tex.outputs['Alpha'], mx.inputs[0])
    t.links.new(tr.outputs[0], mx.inputs[1])
    t.links.new(em.outputs[0], mx.inputs[2])
    t.links.new(mx.outputs[0], out.inputs[0])
    o = mesh('disc', [(0, -R, -R), (0, -R, R), (0, R, R), (0, R, -R)], [(0, 1, 2, 3)], m)
    uv = o.data.uv_layers.new(name='uv')
    for i, c in enumerate(((1, 0), (0, 0), (0, 1), (1, 1))):
        uv.data[i].uv = c
    o.location = (x, 0, 0)
    return o


def blades(wood, au, R=BLADE, n=46, turn=0.):
    """The wooden propeller standing still, in the plane x = HUB."""
    o = []
    for s in (0, 1):
        for lo, hi, mat in ((0., .80, wood), (.80, 1., au)):
            P = []
            for u in np.linspace(lo, hi, n):
                r = .06 + u * (R - .06)
                w = (.10 + .115 * math.sin(math.pi * min(1, u * .95 + .06)) ** .8) * (1 if u < .88 else math.sqrt(max(.0, 1 - ((u - .88) / .12) ** 2.2)) + .02)
                tw = math.radians(62 - 44 * u)
                th = .050 * (1 - .72 * u) + .006
                ring = []
                for b in np.linspace(0, 2 * math.pi, 22, endpoint=False):
                    p, q = w * math.cos(b), th * math.sin(b)
                    ring.append((HUB[0] + p * math.sin(tw) * .55 + q * math.cos(tw), r, p * math.cos(tw) - q * math.sin(tw)))
                P.append(ring)
            g = grid('blade', P, mat, closed=(False, True), caps=True)
            g.rotation_euler = (math.pi * s + turn, 0, 0)
            o.append(g)
    return o


# ------------------------------------------------------------------ the scene
def lights():
    world((('#06070f', 0.), ('#141a34', .42), ('#41507c', .66), ('#b9c6ea', 1.)), .42)
    area((8, 11, 17), 9., 4700, '#ffeccf', (0, .2, 0))        # the sun, high on the right before us
    area((-13, 7, -9), 8., 1500, '#8fb6ff')                   # cold light round the back edges
    area((3, -10, 12), 9., 1000, '#ff7a5a')                     # the glow of the red trail from below
    area((14, 2, 3), 5., 700, '#ffd9a0', (1, 0, 0))


def camera(box, px, name, samples=64, far=FAR, elev=ELEV, at=(-.35, .1, 0)):
    """box = (x0, y0, x1, y1): metres in the plane through `at`, seen from the camera; px = pixels a metre."""
    s = bpy.context.scene
    cam = s.camera or link(bpy.data.objects.new('cam', bpy.data.cameras.new('cam')))
    s.camera = cam
    e = math.radians(elev)
    cam.location = (at[0], at[1] + far * math.sin(e), at[2] + far * math.cos(e))
    cam.rotation_euler = (-e, 0, 0)
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    c = cam.data
    c.type, c.sensor_fit, c.sensor_width, c.clip_end, c.clip_start = 'PERSP', 'HORIZONTAL', 36., far * 20, far / 50
    c.lens = 36. * far / w
    c.shift_x, c.shift_y = (x0 + x1) / 2 / w, (y0 + y1) / 2 / w
    r = s.render
    r.engine = 'CYCLES'
    k = s.cycles
    k.samples, k.use_denoising, k.max_bounces = samples, True, 7
    k.transmission_bounces, k.glossy_bounces, k.diffuse_bounces, k.transparent_max_bounces = 6, 4, 2, 12
    k.sample_clamp_indirect = 5
    k.caustics_reflective = k.caustics_refractive = False
    r.film_transparent, r.use_persistent_data = True, True
    r.resolution_x, r.resolution_y, r.resolution_percentage = int(round(w * px)), int(round(h * px)), 100
    r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = 'PNG', 'RGBA', '8'
    s.view_settings.view_transform, s.view_settings.look, s.view_settings.exposure = 'Standard', 'None', 0.
    r.threads_mode, r.threads = 'FIXED', THREADS
    r.filepath = os.path.join(TMP, name + '.png')
    bpy.ops.render.render(write_still=True)
    print('done', name, flush=True)


def build():
    fresh()
    red = lacquer('red', RED).m
    cream = lacquer('cream', CREAM, .3).m
    au = Mat('au', '#ffc23c', .2, 1., Emission_Color='#b86a08', Emission_Strength=.12).m
    steel = Mat('steel', '#c9d2de', .25, 1.).m
    dark = Mat('dark', '#15161b', .55, .3).m
    rubber = Mat('rubber', '#101114', .62).m
    leather = Mat('leather', '#6b3416', .5, 0., Coat_Weight=.3).m
    wood = Mat('wood', '#7c3d14', .3, 0., Coat_Weight=1.).m
    o = body(red, cream, au, dark, leather) + screen(au) + wings(red, au, wood, steel) + tail(red, cream, au) + engine(red, au, steel, dark, cream) + gear(red, au, steel, rubber) + pilot(au)
    root = link(bpy.data.objects.new('plane', None))
    root.rotation_mode = 'XYZ'
    for q in o:
        q.parent = root
    lights()
    white = Mat('silk', '#ffffff', .45, 0., Sheen_Weight=.5).m
    return root, white, dict(wood=wood, au=au)


def pose(root, yaw=YAW, pitch=0., roll=0.):
    """yaw turns the nose towards us, pitch lifts it, roll drops the wing that is near us."""
    m = mathutils.Matrix.Rotation(math.radians(-yaw), 4, 'Y') @ mathutils.Matrix.Rotation(math.radians(pitch), 4, 'Z') @ mathutils.Matrix.Rotation(math.radians(roll), 4, 'X')
    root.rotation_mode = 'QUATERNION'
    root.matrix_world = m
    bpy.context.view_layer.update()
    return m


BOX = (-3.60, -1.92, 3.40, 2.58)                            # the window of the film (metres)
PX = 56.                                                    # pixels a metre: 392 x 252
ABOX, APX = (-3.95, -3.00, 3.85, 4.20), 50.                 # the window while it leaves


AT = (-.35, .1, 0)


def project(p):
    """A place (metres) -> where it is on the picture (metres in the plane through AT, x right, y up)."""
    e = math.radians(ELEV)
    d = np.asarray(p, float) - AT
    f, u = np.array([0, -math.sin(e), -math.cos(e)]), np.array([0, math.cos(e), -math.sin(e)])
    k = FAR / (FAR + d @ f)
    return np.array([d[..., 0] * k, (d @ u) * k])


def rocking(i):
    """How it lies in the air in picture i of the flight (the last one leads back to the first)."""
    a = 2 * math.pi * i / FILM
    return dict(yaw=YAW + 1.7 * math.sin(a + 1.1), pitch=PITCH + 1.2 * math.sin(a - .7), roll=4.0 * math.sin(a))


def leaving(i):
    """It banks away from us and climbs off."""
    t = (i + 1) / AWAY
    k = t * t * (3 - 2 * t)
    return dict(yaw=YAW - 70 * k, pitch=PITCH + 10 * k, roll=-46 * k)


def silk(root, white, t, old=[]):                           # noqa: B006
    for q in old:
        bpy.data.objects.remove(q, do_unlink=True)
    old[:] = scarf(t, white)
    for q in old:
        q.parent = root


if __name__ == '__main__':
    what, nums = sys.argv[1], [int(v) for v in sys.argv[2:]]
    smp = int(os.environ.get('SAMPLES', 64))
    px = float(os.environ.get('PX', APX if what == 'away' else PX))
    root, white, mats = build()
    if what == 'still':
        silk(root, white, .1)
        d = disc_object()
        d.parent = root
        d.rotation_euler = (.5, 0, 0)
        pose(root)
        camera(BOX, px, 'still', smp)
    if what == 'fly':
        for i in nums or range(FILM):
            silk(root, white, i / FILM)
            pose(root, **rocking(i))
            camera(BOX, px, f'fly{i:02d}', smp)
    if what == 'away':
        d = disc_object()
        d.parent = root
        for i in nums or range(AWAY):
            silk(root, white, .1 + i / 40)
            d.rotation_euler = (i * .9, 0, 0)
            pose(root, **leaving(i))
            camera(ABOX, px, f'away{i:02d}', smp)
    if what == 'fit':                                       # how much room the plane needs in each film
        silk(root, white, 0)
        bpy.context.view_layer.update()
        V = np.vstack([np.array([o.matrix_local @ v.co for v in o.data.vertices]) for o in root.children])
        t = np.linspace(0, 2 * math.pi, 40)
        ring = np.c_[np.full(40, HUB[0]), BLADE * np.cos(t), BLADE * np.sin(t)]
        for name, f, n, W in (('fly', rocking, FILM, V), ('away', leaving, AWAY, np.vstack([V, ring]))):
            lo, hi = np.full(2, 99.), np.full(2, -99.)
            for i in range(n):
                m = np.array(pose(root, **f(i)))
                q = project(W @ m[:3, :3].T)
                lo, hi = np.minimum(lo, q.min(1)), np.maximum(hi, q.max(1))
            print(name, lo.round(2), hi.round(2))
    if what == 'way':                                       # where the propeller is in every picture, for the app
        out = dict(film=FILM, away=AWAY, box=BOX, abox=ABOX, hub=[], tail=[], far=[], near=[])
        for i in range(FILM):
            m = pose(root, **rocking(i))
            at = lambda p: [round(float(v), 4) for v in project(np.array(m @ mathutils.Vector(p)))]   # noqa: E731,B023
            out['hub'].append(at(HUB))
            out['tail'].append(at((-3.72, .12, 0)))
            out['far'].append(at((1.1, 1.42, -4.4)))
            out['near'].append(at((1.1, 1.42, 4.4)))
        m = pose(root)
        c, a, b = (project(np.array(m @ mathutils.Vector(p))) for p in (HUB, (HUB[0], 0, BLADE), (HUB[0], BLADE, 0)))
        out['disc'] = [[round(float(v), 5) for v in a - c], [round(float(v), 5) for v in b - c]]   # where its right and its upper edge lie
        json.dump(out, open(os.path.join(HERE, 'way.json'), 'w'))
        print(out['disc'], out['hub'][:3])
    if what == 'nose':
        silk(root, white, 0)
        keep = {'nose': lambda o: o.get('part') == 'engine', 'blades': lambda o: o.get('part') == 'blades', 'cap': lambda o: o.get('part') == 'cap'}
        for q in blades(mats['wood'], mats['au']):
            q.parent = root
            q['part'] = 'blades'
        pose(root, yaw=90.)
        for name, f in keep.items():
            for o in bpy.data.objects:
                if o.type == 'MESH':
                    o.hide_render = not f(o)
            camera((-1.45, -1.45, 1.45, 1.45), 420 / 2.9, name, smp, elev=0., at=(0, 0, 0))
