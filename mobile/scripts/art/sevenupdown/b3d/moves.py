"""How the two dice move.   python3 moves.py [find]   -> moves.json, the poses for the renders and the places for the app (pack.py).

`loop`  the dice are thrown up again and again by the shaking table: three hops each in LOOP seconds, in flight exactly as gravity wants it,
        and back where they began, so it can run as long as the result is not known yet.
`land`  the last throw: a real drop with bounces and rolling (MuJoCo), which ends with both dice lying exactly at REST. Which number is on top
        is not in the movement: the renders turn the painted die inside the moving cube, once for every number."""
import multiprocessing as mp
import sys
import mujoco
from scipy.spatial.transform import Rotation as Ro
from kit import *

G = 2560.                                                   # a quick, light drop: 80 units high in half a second
LOOP, SUB = 1.2, 8                                          # the loop in seconds; poses are kept SUB times a frame
INNER = S / 2 - R


def support(rot):
    """How high the middle of a die is when its lowest corner touches the cloth."""
    return np.abs(rot.as_matrix()[2]).sum() * INNER + R


def flat(i):
    return Ro.from_euler('z', REST[i]['yaw'], degrees=True)


# ---------- the loop ----------
def spin_to(a, b, want):
    """The turn from a to b that is closest to `want` degrees: as an axis and an angle."""
    v = (b * a.inv()).as_rotvec()
    t = np.linalg.norm(v)
    ax = v / t if t > 1e-6 else np.array([0, 0, 1.])
    return ax, min((t + 2 * math.pi * k for k in (-2, -1, 0, 1)), key=lambda q: abs(abs(q) - math.radians(want)))


def hops(rng, i, times):
    """One die in the loop: a list of flights between touches of the cloth."""
    q = [flat(i)] + [Ro.random(random_state=int(rng.integers(1 << 30))) for _ in times[1:]] + [flat(i)]
    p = [np.array(REST[i]['p'])]
    for _ in times[1:]:
        a, r = rng.uniform(0, 2 * math.pi), 44 * math.sqrt(rng.uniform(.05, 1))
        p.append(np.array([r * math.cos(a), r * math.sin(a)]))
    p.append(np.array(REST[i]['p']))
    t0, out = 0., []
    for k, T in enumerate(times):
        ax, an = spin_to(q[k], q[k + 1], 1000 * T)
        z0, z1 = support(q[k]), support(q[k + 1])
        out.append(dict(t0=t0, T=T, p0=p[k], p1=p[k + 1], z0=z0, vz=(z1 - z0) / T + G * T / 2, q=q[k], ax=ax, an=an))
        t0 += T
    return out


def at(fl, t):
    f = next((f for f in fl if t < f['t0'] + f['T'] - 1e-9), fl[-1])
    u = t - f['t0']
    xy = f['p0'] + (f['p1'] - f['p0']) * u / f['T']
    return np.array([*xy, f['z0'] + f['vz'] * u - G * u * u / 2]), Ro.from_rotvec(f['ax'] * f['an'] * u / f['T']) * f['q']


def inside(p, slack=0.):
    """Is a die at p clear of the glass?"""
    r = GLASS - (INNER * math.sqrt(3) + R) + slack
    z = max(0., p[2] - TUBE)
    return math.hypot(p[0], p[1], z) <= r


def pair_ok(pa, pb, near=57.):
    """Never through each other, and the right die (b) is the nearer one whenever the two overlap on the picture."""
    if np.linalg.norm(pa - pb) < near:
        return False
    xa, ya, da = project(pa)
    xb, yb, db = project(pb)
    return math.hypot(xa - xb, ya - yb) > 66 or db < da


def hidden(pa, pb):
    """How much the two cover each other on the picture (0 = not at all)."""
    a, b = project(pa), project(pb)
    return max(0., 1 - math.hypot(a[0] - b[0], a[1] - b[1]) / 50)


def loop_try(seed):
    rng = np.random.default_rng(seed)
    ta = rng.dirichlet((30, 22, 26)) * LOOP
    tb = rng.dirichlet((22, 30, 24)) * LOOP
    if min(*ta, *tb) < .28:
        return None
    fa, fb = hops(rng, 0, ta), hops(rng, 1, tb)
    top, travel, cover = 0., 0., 0.
    for t in np.linspace(0, LOOP, 73):
        pa, pb = at(fa, t)[0], at(fb, t)[0]
        if not inside(pa, 6) or not inside(pb, 6) or not pair_ok(pa, pb):
            return None
        top = max(top, pa[2], pb[2])
        cover += hidden(pa, pb)
        if cover > 7:
            return None
    for f in (fa, fb):
        travel += sum(np.linalg.norm(h['p1'] - h['p0']) for h in f)
    return travel + top - 22 * cover, seed


def find_loops(n):
    """The search that gave SEED (the widest and highest hops in which the two hardly cover each other)."""
    with mp.Pool(4) as po:
        ok = sorted((r for r in po.imap_unordered(loop_try, range(n), 500) if r), reverse=True)
    print('loops found', len(ok), ok[:5], flush=True)


SEED = 128332


def loop():
    rng = np.random.default_rng(SEED)
    ta, tb = rng.dirichlet((30, 22, 26)) * LOOP, rng.dirichlet((22, 30, 24)) * LOOP
    return [hops(rng, 0, ta), hops(rng, 1, tb)]


# ---------- the last throw ----------
def model():
    c = [(sx * INNER, sy * INNER, sz * INNER) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    pts = []
    for p in c:
        sg = np.sign(p)
        for a in np.linspace(0, math.pi / 2, 4):
            for b in np.linspace(0, math.pi / 2, 4):
                n = np.array([math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b)])
                pts.append(np.array(p) + sg * n * R)
    verts = ' '.join(f'{v:.4f}' for p in pts for v in p)
    wall = ''
    for k in range(20):
        a = 2 * math.pi * k / 20
        n = (-math.cos(a), -math.sin(a), 0)
        wall += f'<geom type="plane" size="1 1 1" pos="{GLASS * math.cos(a)} {GLASS * math.sin(a)} 0" zaxis="{n[0]} {n[1]} 0" solref=".005 .5"/>'
        for e in (30, 62):
            b = math.radians(e)
            m = (math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b))
            wall += f'<geom type="plane" size="1 1 1" pos="{GLASS * m[0]} {GLASS * m[1]} {TUBE + GLASS * m[2]}" zaxis="{-m[0]} {-m[1]} {-m[2]}" solref=".005 .5"/>'
    return mujoco.MjModel.from_xml_string(f'''<mujoco><option timestep=".0005" gravity="0 0 {-G}" integrator="implicitfast" cone="elliptic"/>
      <asset><mesh name="d" vertex="{verts}"/></asset>
      <worldbody><geom type="plane" size="1 1 1" solref=".006 .42" friction=".62 .004 .002"/>{wall}
      <body><freejoint/><geom type="mesh" mesh="d" mass="1" solref=".006 .42" friction=".62 .004 .002" condim="4"/></body></worldbody></mujoco>''')


STEP = 1. / FPS / SUB
M = None


def drop(job):
    """One throw of die i: its path, or None when it is no use."""
    global M
    i, seed = job
    M = M or model()
    rng = np.random.default_rng(seed * 2 + i)
    d = mujoco.MjData(M)
    q0 = flat(i)
    d.qpos[:3] = (*REST[i]['p'], S / 2 + .05)
    d.qpos[3:7] = np.roll(q0.as_quat(), 1)
    T = rng.uniform(.44, .54)
    to = np.array(REST[i]['p']) + rng.normal(0, 16, 2)
    d.qvel[:3] = (*((to - REST[i]['p']) / T), G * T / 2)
    ax = rng.normal(0, 1, 3) * (1, 1, .55)
    d.qvel[3:6] = ax / np.linalg.norm(ax) * math.radians(rng.uniform(760, 1080))
    path, touch, quiet, was = [], [], None, False
    every = int(round(STEP / M.opt.timestep))
    for n in range(int(1.45 / M.opt.timestep)):
        if n % every == 0:
            path.append(np.concatenate([d.qpos[:3], np.roll(d.qpos[3:7], -1)]))
        mujoco.mj_step(M, d)
        t = n * M.opt.timestep
        on = d.ncon > 0
        if on and not was and t > .05 and d.qvel[2] > -2000:
            touch.append(t)
        was = on
        still = np.abs(d.qvel[:3]).max() < 6 and np.abs(d.qvel[3:6]).max() < .25
        quiet = (quiet if quiet is not None else t) if still else None
    if quiet is None or quiet > 1.06 or not touch:
        return None
    path = np.array(path)
    end = Ro.from_quat(path[-1, 3:])
    up = end.as_matrix()[2]
    if np.abs(up).max() < .9995:
        return None
    k1 = int(touch[0] / STEP) + 1                           # from the first touch on the path is kept as it is, only turned and moved as a whole
    m = end.as_matrix()
    side = m[:, np.argmin(np.abs(up))]
    yaw = math.degrees(math.atan2(side[1], side[0]))
    off = (REST[i]['yaw'] - yaw + 45) % 90 - 45
    turn = Ro.from_euler('z', off, degrees=True)
    pos, rot = path[:, :3].copy(), Ro.from_quat(path[:, 3:])
    mid = pos[k1, :2].copy()
    c = turn.as_matrix()[:2, :2]
    pos[k1:, :2] = (pos[k1:, :2] - mid) @ c.T + mid
    shift = np.array(REST[i]['p']) - pos[-1, :2]
    u = np.clip(np.arange(len(pos)) / k1, 0, 1)
    pos[:, :2] += shift * (u * u * (3 - 2 * u))[:, None]
    rot = Ro.from_euler('z', (off * u)[:, None], degrees=True) * rot
    rolled = np.degrees((rot[k1:-1].inv() * rot[k1 + 1:]).magnitude()).sum()
    cost = np.linalg.norm(shift) + abs(off) * .5 + abs(quiet - .96) * 90 - min(rolled, 200) * .16
    if rolled < 70 or np.linalg.norm(shift) > 46 or not all(inside(p, 8) for p in pos[::6]):
        return None
    return cost, i, seed, pos, rot.as_quat(), touch, quiet, off, float(np.linalg.norm(shift)), rolled


def land():
    with mp.Pool(4) as po:
        got = [r for r in po.imap_unordered(drop, [(i, s) for s in range(1500) for i in (0, 1)], 10) if r]
    a = sorted((g for g in got if g[1] == 0), key=lambda g: g[0])[:60]
    b = sorted((g for g in got if g[1] == 1), key=lambda g: g[0])[:60]
    print('throws found', len(a), len(b), flush=True)
    best = None
    for x in a:
        for y in b:
            if best and x[0] + y[0] >= best[0]:
                continue
            if abs(x[5][0] - y[5][0]) < .03 or abs(x[6] - y[6]) < .06:   # the two do not land like one
                continue
            if all(pair_ok(p, q, 50.) for p, q in zip(x[3][::3], y[3][::3])):
                c = x[0] + y[0] + 3 * sum(hidden(p, q) for p, q in zip(x[3][:200:3], y[3][:200:3]))
                if best is None or c < best[0]:
                    best = (c, x, y)
    for g in best[1:]:
        print('die', g[1], 'seed', g[2], 'touches', [round(t, 3) for t in g[5][:6]], 'still at', round(g[6], 2), 'turned', round(g[7], 1), 'moved', round(g[8], 1), 'rolled', round(g[9]), flush=True)
    return best[1:]


if __name__ == '__main__':
    if sys.argv[1:] == ['find']:
        sys.exit(find_loops(150000))
    lp, ld = loop(), land()
    n = round(LOOP * FPS)
    m = math.ceil(max(ld[0][6], ld[1][6]) * FPS) + 1
    out = dict(fps=FPS, sub=SUB, loop=dict(n=n, dice=[]), land=dict(n=m, dice=[]))
    for f in lp:
        ps = [at(f, k * STEP) for k in range(n * SUB + 1)]
        out['loop']['dice'].append(dict(p=[p.round(3).tolist() for p, _ in ps], q=[q.as_quat().round(5).tolist() for _, q in ps], touch=[round(h['t0'] + h['T'], 3) for h in f]))
    for g in ld:
        k = m * SUB + 1
        p, q = g[3][:k].copy(), g[4][:k].copy()
        p[-SUB:], q[-SUB:] = g[3][-1], g[4][-1]
        out['land']['dice'].append(dict(p=p.round(3).tolist(), q=q.round(5).tolist(), touch=[round(t, 3) for t in g[5] if t < g[6]]))
    json.dump(out, open(os.path.join(HERE, 'moves.json'), 'w'))
    print('loop frames', n, 'landing frames', m)
