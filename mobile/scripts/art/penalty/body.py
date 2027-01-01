"""A footballer as plain numbers: MakeHuman's free base body (CC0), its skeleton, and clothes cut out of its own skin.

The data is the folder `anny/data/mpfb2` of the PyPI wheel anny 0.6.2 (MakeHuman/MPFB2 assets, CC0). PH_MH points at it.
Metres; x = to the right in the picture, y = away from the camera, z = up. The body faces the camera (-y); its left hand is at +x.
"""
import gzip
import json
import os
import numpy as np
import scipy.sparse as sp

MH = os.environ.get('PH_MH', '')


def _obj():
    v, f, grp, uv, fuv = [], [], [], [], []
    g = ''
    for line in open(f'{MH}/3dobjs/base.obj'):
        p = line.split()
        if not p:
            continue
        if p[0] == 'v':
            v.append([float(c) for c in p[1:4]])
        elif p[0] == 'vt':
            uv.append([float(c) for c in p[1:3]])
        elif p[0] == 'g':
            g = p[1]
        elif p[0] == 'f':
            f.append([int(c.split('/')[0]) - 1 for c in p[1:]])
            fuv.append([int(c.split('/')[1]) - 1 for c in p[1:]])
            grp.append(g)
    return np.array(v), f, np.array(grp), np.array(uv), fuv


def _target(name):
    out = np.zeros((19158, 3))
    for line in gzip.open(f'{MH}/targets/{name}.target.gz', 'rt'):
        p = line.split()
        if len(p) == 4 and p[0].isdigit():
            out[int(p[0])] = [float(c) for c in p[1:]]
    return out


def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def frame(d, h):
    """The turn whose first axis is d and whose second lies as near to h as it can."""
    d = unit(d)
    h = np.asarray(h, float)
    h = unit(h - d * np.dot(h, d))
    return np.stack([d, h, np.cross(d, h)], 1)


def rot(axis, deg):
    a = unit(axis)
    t = np.radians(deg)
    k = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + np.sin(t) * k + (1 - np.cos(t)) * k @ k


class Cloth:
    """A piece cut out of the body's skin: `verts` say which vertices of the body it was, `rest` where it hangs."""

    def __init__(self, name, body, keep):
        faces = [f for f, k in zip(body.faces, keep) if k]
        ids = np.unique(np.concatenate([np.array(f) for f in faces]))
        at = {v: i for i, v in enumerate(ids)}
        self.name, self.verts = name, ids
        self.faces = [[at[v] for v in f] for f in faces]
        self.rest = body.v[ids].copy()
        self.weights = body.w[ids].copy()
        self.lap = laplace(len(ids), self.faces)
        self.normal = normals(self.rest, self.faces)

    def smooth(self, x, n, pin=None, k=.6):
        for _ in range(n):
            y = x + k * (self.lap @ x - x)
            x = y if pin is None else np.where(pin[:, None], x, y)
        return x


def laplace(n, faces):
    """Each vertex's neighbours, averaged. Along an open edge only the edge counts, so that hems do not shrink away."""
    count = {}
    for f in faces:
        for a, b in zip(f, f[1:] + f[:1]):
            count[(min(a, b), max(a, b))] = count.get((min(a, b), max(a, b)), 0) + 1
    rim = {v for e, c in count.items() if c == 1 for v in e}
    i, j = [], []
    for (a, b), c in count.items():
        for p, q in ((a, b), (b, a)):
            if p in rim and c != 1:
                continue
            i.append(p)
            j.append(q)
    m = sp.csr_matrix((np.ones(len(i)), (i, j)), shape=(n, n))
    return sp.diags(1 / np.maximum(np.asarray(m.sum(1)).ravel(), 1)) @ m


def normals(v, faces):
    n = np.zeros_like(v)
    for f in faces:
        p = v[f]
        c = np.cross(p[2] - p[0], p[3 % len(f)] - p[1]) if len(f) == 4 else np.cross(p[1] - p[0], p[2] - p[0])
        n[f] += c
    return unit(n)


class Body:
    def __init__(self, height=1.88, muscle=.6, race=(.4, .3, .3), tall=.5, seed=1):
        v, faces, grp, uv, fuv = _obj()
        for w, r in zip(race, ('caucasian', 'asian', 'african')):
            v = v + w * _target(f'macrodetails/{r}-male-young')
        for w, m in ((1 - muscle, 'averagemuscle'), (muscle, 'maxmuscle')):
            v = v + w * _target(f'macrodetails/universal-male-young-{m}-averageweight')
            v = v + w * tall * _target(f'macrodetails/height/male-young-{m}-averageweight-maxheight')
            v = v + w * .8 * _target(f'macrodetails/proportions/male-young-{m}-averageweight-idealproportions')
        v = np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1) * .1
        skin = np.unique(np.concatenate([np.array(f) for f, g in zip(faces, grp) if g == 'body']))
        low, high = v[skin, 2].min(), v[skin, 2].max()
        v = (v - [0, 0, low]) * height / (high - low)
        self.height = height
        keep = [g in ('body', 'helper-l-eye', 'helper-r-eye') for g in grp]
        self.faces = [f for f, k in zip(faces, keep) if k]
        self.group = grp[np.array(keep)]
        self.uv = [uv[t] for t, k in zip(fuv, keep) if k]
        self.v = v
        # skeleton
        rig = json.load(open(f'{MH}/rigs/standard/rig.game_engine.json'))
        cubes = {g: np.unique(np.concatenate([np.array(f) for f, q in zip(faces, grp) if q == g])) for g in set(grp) if g.startswith('joint')}

        def spot(s):
            return v[s['vertex_indices']].mean(0) if 'vertex_indices' in s else v[cubes[s['cube_name']]].mean(0)

        self.parent = {b: rig[b]['parent'] for b in rig}
        order = []
        while len(order) < len(rig):
            order += [b for b in rig if b not in order and (not self.parent[b] or self.parent[b] in order)]
        self.bones = order
        self.head = {b: spot(rig[b]['head']) for b in rig}
        self.tail = {b: spot(rig[b]['tail']) for b in rig}
        w = json.load(open(f'{MH}/rigs/standard/weights.game_engine.json'))['weights']
        self.w = np.zeros((len(v), len(order)))
        for k, b in enumerate(order):
            for i, x in w[b]:
                self.w[i, k] = x
        self.w /= np.maximum(self.w.sum(1, keepdims=True), 1e-9)
        self.n = normals(v, self.faces)
        self.size = {b: np.linalg.norm(self.tail[b] - self.head[b]) for b in rig}

    def share(self, *names):
        """How much of each vertex belongs to the bones whose names start like this."""
        return sum(self.w[:, k] for k, b in enumerate(self.bones) if b.startswith(names))

    def along(self, bone, x=None):
        """0 at the head of a bone, 1 at its tail."""
        a, b = self.head[bone], self.tail[bone]
        return ((self.v if x is None else x) - a) @ (b - a) / ((b - a) @ (b - a))

    def faces_where(self, mask):
        return np.array([all(mask[v] for v in f) for f in self.faces])

    # ---- posing ----
    def pose(self, p):
        """World turn of every bone and the place of its head, for a pose p (see poses.py)."""
        R, at = {}, {}
        turn = frame_of(p['pelvis_turn'])
        R['Root'] = np.eye(3)
        R['pelvis'] = turn
        at['pelvis'] = np.array(p['pelvis'], float)
        at['Root'] = at['pelvis'] * [1, 1, 0]

        def hang(b):
            q = self.parent[b]
            at[b] = at[q] + R[q] @ (self.head[b] - self.head[q])

        bend = [np.array(p['spine'], float) / 3] * 3
        for b, s in zip(('spine_01', 'spine_02', 'spine_03'), bend):
            hang(b)
            q = R[self.parent[b]]
            R[b] = q @ rot([0, 0, 1], s[2]) @ rot([0, 1, 0], s[0]) @ rot([1, 0, 0], s[1])
        chest = R['spine_03']
        look = unit(np.array(p['look'], float))
        up = chest @ np.array([0, 0, 1.])
        left = unit(np.cross(up, look))
        want = np.stack([left, -look, np.cross(left, -look)], 1)
        for b, k in (('neck_01', .45), ('head', 1.)):
            hang(b)
            R[b] = blend(chest, want, k)
        for s, sign in (('l', 1), ('r', -1)):
            hang(f'clavicle_{s}')
            goal = np.array(p[f'hand_{s}'], float)
            # the shoulder follows the hand a little
            base = at[f'clavicle_{s}'] + chest @ (self.head[f'upperarm_{s}'] - self.head[f'clavicle_{s}'])
            rest = chest @ unit(self.head[f'upperarm_{s}'] - self.head[f'clavicle_{s}'])
            lift = unit(rest + .42 * unit(goal - base))
            R[f'clavicle_{s}'] = between(rest, lift) @ chest
            self._limb(R, at, f'upperarm_{s}', f'lowerarm_{s}', f'hand_{s}', goal, np.array(p[f'elbow_{s}'], float), hang)
            hang(f'hand_{s}')
            d0 = unit(self.tail[f'hand_{s}'] - self.head[f'hand_{s}'])
            side = self.head[f'index_01_{s}'] - self.head[f'pinky_01_{s}']
            palm0 = unit(np.cross(side, d0)) * sign                  # out of the palm
            fingers, palm = p[f'fingers_{s}'], p[f'palm_{s}']
            R[f'hand_{s}'] = frame(fingers, palm) @ frame(d0, palm0).T
            curl = p.get('curl', 12)
            spread = p.get('spread', 8)
            for i, f in enumerate(('index', 'middle', 'ring', 'pinky')):
                for k in (1, 2, 3):
                    b = f'{f}_0{k}_{s}'
                    hang(b)
                    axis = unit(np.cross(d0, palm0))
                    R[b] = R[self.parent[b]] @ rot(axis, curl) @ (rot(palm0, sign * (i - 1.5) * spread) if k == 1 else np.eye(3))
            for k in (1, 2, 3):
                b = f'thumb_0{k}_{s}'
                hang(b)
                R[b] = R[self.parent[b]] @ (rot(palm0, -sign * 14) if k == 1 else np.eye(3))
            hang(f'thigh_{s}')
            self._limb(R, at, f'thigh_{s}', f'calf_{s}', f'foot_{s}', np.array(p[f'foot_{s}'], float), np.array(p[f'knee_{s}'], float), hang)
            hang(f'foot_{s}')
            toe0 = (self.tail[f'foot_{s}'] - self.head[f'foot_{s}']) * [1, 1, 0]
            R[f'foot_{s}'] = frame(p[f'toe_{s}'], p[f'sole_{s}']) @ frame(toe0, [0, 0, -1]).T
            hang(f'ball_{s}')
            R[f'ball_{s}'] = R[f'foot_{s}'] @ rot([1, 0, 0], p.get(f'tip_{s}', 0))
        return R, at

    def _limb(self, R, at, a, b, c, goal, pole, hang):
        """Two bones from `a` that bring the head of c to the goal, the joint between them pointing to the pole."""
        la = np.linalg.norm(self.head[b] - self.head[a])
        lb = np.linalg.norm(self.head[c] - self.head[b])
        hang(a) if a not in at else None
        to = goal - at[a]
        far = np.clip(np.linalg.norm(to), abs(la - lb) + .03, (la + lb) * .995)
        d = unit(to)
        side = unit(pole - d * (pole @ d))
        cos = (la * la + far * far - lb * lb) / (2 * la * far)
        joint = at[a] + d * la * cos + side * la * np.sqrt(max(0, 1 - cos * cos))
        end = at[a] + d * far
        u, l = unit(joint - at[a]), unit(end - joint)
        u0, l0 = unit(self.head[b] - self.head[a]), unit(self.head[c] - self.head[b])
        hinge0, hinge = np.cross(u0, l0), np.cross(u, -side)
        R[a] = frame(u, hinge) @ frame(u0, hinge0).T
        at[b] = joint
        R[b] = frame(l, hinge) @ frame(l0, hinge0).T

    def skin(self, rest, weights, R, at):
        out = np.zeros_like(rest)
        for k, b in enumerate(self.bones):
            w = weights[:, k]
            m = w > 1e-5
            if m.any():
                out[m] += w[m, None] * ((rest[m] - self.head[b]) @ R[b].T + at[b])
        return out


def between(a, b):
    a, b = unit(a), unit(b)
    c = np.cross(a, b)
    s = np.linalg.norm(c)
    return np.eye(3) if s < 1e-6 else rot(c, np.degrees(np.arctan2(s, a @ b)))


def blend(a, b, k):
    from scipy.spatial.transform import Rotation as Q
    return a @ Q.from_rotvec(Q.from_matrix(a.T @ b).as_rotvec() * k).as_matrix()


def frame_of(t):
    """A turn from (lean to the right of the picture, lean forward, turn about the spine), degrees."""
    return rot([0, 1, 0], t[0]) @ rot([0, 0, 1], t[2]) @ rot([1, 0, 0], t[1])


def body_vertices(b):
    m = np.zeros(len(b.v), bool)
    m[np.unique(np.concatenate([np.array(f) for f, g in zip(b.faces, b.group) if g == 'body']))] = True
    return m


class Boot:
    """Both boots: rings around the foot from heel to toe, each as wide and high as the foot is there."""

    def __init__(self, b, mask, stations=17, around=20):
        from scipy.spatial import ConvexHull
        self.name, self.masks = 'boot', {}
        rest, faces, weights, sole = [], [], [], []
        for s in 'lr':
            toe = unit((b.tail[f'ball_{s}'] - b.head[f'foot_{s}']) * [1, 1, 0])
            side = np.cross([0, 0, 1.], toe)
            v = b.v[mask & (b.v[:, 0] * (1 if s == 'l' else -1) > 0)]
            o = b.head[f'foot_{s}'] * [1, 1, 0]
            a = (v - o) @ toe
            lo, hi = a.min() - .006, a.max() + .016
            first = len(rest) * around if False else sum(len(r) for r in rest)
            for i, t in enumerate(np.linspace(0, 1, stations)):
                u = lo + (hi - lo) * (.5 - .5 * np.cos(np.pi * t))
                near = v[np.abs(a - np.clip(u, lo + .022, hi - .034)) < .016]
                q = np.stack([(near - o) @ side, near[:, 2]], 1)
                h = ConvexHull(q)
                c = np.array([(q[:, 0].min() + q[:, 0].max()) / 2, min(.045, q[:, 1].max() * .5)])
                end = np.sqrt(max(0, 1 - max(0, abs(u - (lo + hi) / 2) / ((hi - lo) / 2) - .78) ** 2 / .22 ** 2))
                th = np.linspace(0, 2 * np.pi, around, endpoint=False)
                d = np.stack([np.cos(th), np.sin(th)], 1)
                k = h.equations[:, :2] @ d.T
                r = np.where(k > 1e-6, -(h.equations[:, 2] + h.equations[:, :2] @ c)[:, None] / np.maximum(k, 1e-6), 9).min(0)
                p = c + d * ((r + .006) * (.25 + .75 * end))[:, None]
                p[:, 1] = np.maximum(p[:, 1], -.014)
                rest.append(o + toe * u + p[:, :1] * side + p[:, 1:] * [0, 0, 1.])
                w = np.zeros(len(b.bones))
                bend = np.clip((u - (b.head[f'ball_{s}'] - o) @ toe) / .04 + .5, 0, 1)
                w[b.bones.index(f'foot_{s}')], w[b.bones.index(f'ball_{s}')] = 1 - bend, bend
                weights += [w] * around
                sole += list(p[:, 1] < .004)
            for i in range(stations - 1):
                for j in range(around):
                    n, m = first + i * around, (j + 1) % around
                    faces.append([n + j, n + around + j, n + around + m, n + m])
            faces.append([first + j for j in range(around)])
            faces.append([first + (stations - 1) * around + j for j in range(around)][::-1])
        self.rest, self.faces, self.weights, self.sole = np.concatenate(rest), faces, np.array(weights), np.array(sole)


# ---- clothes ----

def dress(b, long_sleeves, glove):
    """Cuts shirt, shorts, socks, boots (and gloves) out of the skin and lets them hang. Returns the pieces and the skin that still shows."""
    v, lap = b.v, {}
    body = b.group == 'body'
    arm, fore, hand = b.share('upperarm'), b.share('lowerarm'), b.share('hand', 'index', 'middle', 'ring', 'pinky', 'thumb')
    thigh, calf, foot = b.share('thigh'), b.share('calf'), b.share('foot', 'ball')
    neck = b.share('neck', 'head')
    hip = b.head['thigh_l'][2]
    waist = b.head['spine_01'][2]
    left = v[:, 0] > 0
    t_arm = np.where(left, b.along('upperarm_l'), b.along('upperarm_r'))
    t_fore = np.where(left, b.along('lowerarm_l'), b.along('lowerarm_r'))
    t_thigh = np.where(left, b.along('thigh_l'), b.along('thigh_r'))
    t_calf = np.where(left, b.along('calf_l'), b.along('calf_r'))
    limb = arm + fore + hand
    torso = (limb < .5) & (neck < .45) & (v[:, 2] > hip - .085) & (thigh + calf + foot < .97)
    sleeve = (limb >= .5) & ((t_fore < .93) if long_sleeves else (t_arm < .80) & (fore < .5)) & (hand < .5)
    legs = (thigh + calf + foot + b.share('pelvis') > .6) & (limb < .1)
    masks = {
        'shirt': torso | sleeve,
        'shorts': legs & (v[:, 2] < waist + .03) & ((t_thigh < .74) | (v[:, 2] > hip)) & (calf < .5),
        'sock': (calf + foot + thigh > .9) & (t_calf > .07) & (foot < .75) & (v[:, 2] < hip - .3) & (t_calf < 1.03),
        'boot': (foot + calf > .95) & (foot > .28) & (v[:, 2] < b.head['foot_l'][2] + .035),
    }
    if glove:
        masks['glove'] = (hand > .5) | ((t_fore > .80) & (fore + hand > .9))
    pieces = {}
    hidden = np.zeros(len(b.faces), bool)
    for name, m in masks.items():
        keep = b.faces_where(m) & body
        if name == 'boot':
            pieces[name] = Boot(b, m & body_vertices(b))
            hidden |= keep
            continue
        c = Cloth(name, b, keep)
        r, n = c.rest, c.normal
        ids = c.verts
        if name == 'shirt':
            n = c.smooth(n, 12)
            n = unit(n)
            belly = np.clip((waist + .22 - r[:, 2]) / .25, 0, 1) * (limb[ids] < .5)
            out = np.where(limb[ids] > .5, .016 + .012 * np.clip((t_fore if long_sleeves else t_arm)[ids], 0, 1), .014 + .010 * belly)
            x = c.smooth(r + n * out[:, None], 14)
            x = x + n * (.008 + .008 * belly)[:, None]
            c.rest = c.smooth(x, 3)
            if long_sleeves:                                         # the cuff sits tight
                cuff = np.clip((t_fore[ids] - .8) / .13, 0, 1) * (limb[ids] > .5)
                c.rest += (r + n * .009 - c.rest) * cuff[:, None]
        elif name == 'shorts':
            n = unit(c.smooth(n, 10))
            k = np.clip(t_thigh[ids] / .74, 0, 1)
            x = r + n * (.012 + .040 * k ** 1.1)[:, None]
            inner = np.sign(r[:, 0]) * x[:, 0] < .006
            x[inner & (r[:, 2] < hip - .03), 0] = np.sign(r[inner & (r[:, 2] < hip - .03), 0]) * .006
            c.rest = c.smooth(x, 8)
        elif name == 'sock':
            n = unit(c.smooth(n, 4))
            c.rest = c.smooth(r + n * .009, 3)
        else:
            n = unit(c.smooth(n, 3))
            back = np.clip((t_fore[ids] - .75) / .3, 0, 1)
            c.rest = c.smooth(r + n * (.010 + .006 * back)[:, None], 2)
        c.masks = {k: q[ids] for k, q in dict(arm=arm, fore=fore, limb=limb, t_arm=t_arm, t_fore=t_fore, t_thigh=t_thigh, t_calf=t_calf).items()}
        pieces[name] = c
        # skin well inside the cloth is never seen: leave it out, so it cannot poke through
        deep = m.copy()
        for f, k in zip(b.faces, keep | ~body):
            if not k:
                for q in f:
                    deep[q] = False
        hidden |= b.faces_where(deep) & body
    return pieces, ~hidden
