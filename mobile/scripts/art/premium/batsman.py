"""The batsman of Cricket X: a right-handed one in a blue kit, with helmet, pads, gloves and bat; real cloth, as in Penalty Hero (scripts/art/penalty).
Stage: x right, y away from us, z up, metres; the bowler (and we) stand on the -y side. Needs PH_MH (the body's data) and PH_TMP.
python3 -I batsman.py look 0,.1,.2     a sheet to look at      python3 -I batsman.py film     python3 -I batsman.py idle"""
import json
import os
import sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, '..', 'penalty')]
import numpy as np
import bpy
from PIL import Image, ImageDraw, ImageFont
import body as B
import poses as P
import stage as S

unit = B.unit
v3 = lambda *a: np.array(a, float)
NAVY, GOLD = (.008, .035, .22), (.95, .50, .03)


# ---------------------------------------------------------------- clothes
def trousers(b):
    """The legs of the body down to the ankle, hanging loose."""
    v = b.v
    limb = b.share('upperarm', 'lowerarm', 'hand', 'index', 'middle', 'ring', 'pinky', 'thumb')
    legs = b.share('thigh', 'calf', 'foot', 'ball', 'pelvis') > .6
    left = v[:, 0] > 0
    t_thigh = np.where(left, b.along('thigh_l'), b.along('thigh_r'))
    t_calf = np.where(left, b.along('calf_l'), b.along('calf_r'))
    hip, waist = b.head['thigh_l'][2], b.head['spine_01'][2]
    m = legs & (limb < .1) & (v[:, 2] < waist + .03) & (t_calf < .97) & (b.share('foot', 'ball') < .6)
    keep = b.faces_where(m) & (b.group == 'body')
    c = B.Cloth('shorts', b, keep)
    ids, r = c.verts, c.rest
    n = unit(c.smooth(c.normal, 10))
    k = np.clip((hip - r[:, 2]) / .5, 0, 1)
    x = r + n * (.012 + .016 * k)[:, None]
    inner = np.sign(r[:, 0]) * x[:, 0] < .006
    low = r[:, 2] < hip - .03
    x[inner & low & (r[:, 2] > hip - .25), 0] = np.sign(r[inner & low & (r[:, 2] > hip - .25), 0]) * .006
    c.rest = c.smooth(x, 6)
    z = np.zeros(len(ids))
    c.masks = dict(arm=z, fore=z, limb=z, t_arm=z, t_fore=z, t_thigh=t_thigh[ids], t_calf=t_calf[ids])
    return c, keep


_dress = B.dress


def dress(b, long_sleeves, glove):
    pieces, seen = _dress(b, False, True)
    del pieces['sock']
    pieces['shorts'], under = trousers(b)
    return pieces, seen & ~under


def shirt(kind, height):
    w, h = int(2 * S.WIDE * S.PX), int(S.TOP * S.PX)
    im = Image.new('RGB', (2 * w, h), (16, 74, 222))
    d = ImageDraw.Draw(im)
    k = height / 1.88
    y = lambda z: h - z * k * S.PX
    f1, f2 = ImageFont.truetype(S.FONT, 84), ImageFont.truetype(S.FONT, 260)
    for side in (0, 1):
        mid = side * w + w / 2
        for s in (-1, 1):                                            # dark blue sides, a golden seam, dark shoulders
            d.polygon([(mid + s * 150, y(1.36)), (mid + s * 128, y(1.05)), (mid + s * 150, y(.78)), (mid + s * 330, y(.78)), (mid + s * 330, y(1.36))], fill=(8, 26, 96))
            d.line([(mid + s * 150, y(1.36)), (mid + s * 128, y(1.05)), (mid + s * 150, y(.78))], fill=(255, 190, 40), width=14)
            d.polygon([(mid + s * 60, y(1.62)), (mid + s * 420, y(1.50)), (mid + s * 420, y(1.415)), (mid + s * 84, y(1.53))], fill=(8, 26, 96))
            d.line([(mid + s * 84, y(1.53)), (mid + s * 420, y(1.415))], fill=(255, 190, 40), width=12)
        d.text((mid, y(1.30) if not side else y(1.45)), 'NOVA', font=f1, fill=(255, 255, 255), anchor='mm')
        if side:
            d.text((mid, y(1.25)), '7', font=f2, fill=(255, 255, 255), anchor='mm')
    return im


B.dress, S.paint = dress, shirt


# ---------------------------------------------------------------- what he wears over it, made in the body's own stance and carried by one bone each
def solid(s, name, v, f, mat, sub=0):
    return S.mesh(s, name, np.asarray(v, float), f, mat, sub=sub)


def net(P, closed=False):
    """faces of a grid of points n x m x 3 (closed along the second way)"""
    n, m = P.shape[:2]
    F = []
    for i in range(n - 1):
        for j in range(m if closed else m - 1):
            a, b = i * m + j, i * m + (j + 1) % m
            F.append([a, b, b + m, a + m])
    return P.reshape(-1, 3), F


def pipe(points, r, n=10):
    p = np.asarray(points, float)
    t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    up = np.where(np.abs(t[:, 2:]) < .9, [[0, 0, 1.]], [[1., 0, 0]])
    a = unit(np.cross(t, up))
    b = np.cross(t, a)
    th = np.linspace(0, 2 * np.pi, n, endpoint=False)
    G = p[:, None] + r * (np.cos(th)[None, :, None] * a[:, None] + np.sin(th)[None, :, None] * b[:, None])
    v, f = net(G, True)
    f += [list(range(n))[::-1], [len(v) - n + i for i in range(n)]]
    return v, f


def capsule(a, b, r, n=14):
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = b - a
    L = np.linalg.norm(d)
    d = d / L
    x = unit(np.cross(d, [0, 0, 1.] if abs(d[2]) < .9 else [1., 0, 0]))
    y = np.cross(d, x)
    t = np.linspace(0, np.pi, 11)
    at = np.where(t < np.pi / 2, -np.cos(t) * r, L - np.cos(t) * r)
    th = np.linspace(0, 2 * np.pi, n, endpoint=False)
    G = a + at[:, None, None] * d + (np.maximum(np.sin(t), .02) * r)[:, None, None] * (np.cos(th)[None, :, None] * x + np.sin(th)[None, :, None] * y)
    v, f = net(G, True)
    return v, f


class Batsman(S.Player):
    def __init__(self, s):
        super().__init__(s, 'batsman')
        b = self.body
        for name, mat in (('shorts', S.material('trousers', (.012, .05, .30), .62, sheen=.3, bump=.5, scale=26)),
                          ('glove', S.material('batting glove', (.88, .89, .92), .5, bump=.25, scale=90)),
                          ('boot', S.material('spike', (.92, .93, .95), .35, coat=.4))):
            self.cloth[name].data.materials[0] = mat
        self.worn = []                                               # (object, bone)
        white, blue, gold = S.material('pad', (.90, .91, .94), .45, coat=.25), S.material('deep blue', NAVY, .25, coat=.8), S.material('trim', GOLD, .4, coat=.4)
        steel, dark = S.material('steel', (.75, .78, .84), .22, metal=1), S.material('strap', (.02, .02, .03), .6)
        # ---- helmet: a shell round the skull, open at the face, with a peak and bars
        hc = self.hc
        head = b.v[(b.share('head') > .6) & B.body_vertices(b)]
        top, back, side = head[:, 2].max(), head[:, 1].max(), np.abs(head[:, 0] - hc[0]).max()
        face = head[:, 1].min()                                      # the tip of the nose
        mid = v3(hc[0], (back + face) / 2 + .012, top - .105)
        ax, ay, az = side + .022, (back - face) / 2 + .006, .122
        U, V = np.meshgrid(np.linspace(0, 2 * np.pi, 73), np.linspace(0, 1, 30), indexing='ij')
        front = np.clip(-np.cos(U), 0, 1) ** .8                      # 1 at the face
        low = np.where(-np.cos(U) > -.1, .50 - .02 * front, .78)     # how far down the shell reaches
        ear = np.exp(-((np.abs(np.sin(U)) - .93) / .16) ** 2) * (np.cos(U) > -.55)
        low = low + .26 * ear * (low < .7)
        a = V * np.pi * low
        sh = np.stack([ax * np.sin(a) * np.sin(U), ay * np.sin(a) * np.cos(U), az * np.cos(a)], -1)
        sh = np.where(a[..., None] > np.pi / 2, np.stack([ax * np.sin(U) * (1 - .18 * (a - np.pi / 2)), ay * np.cos(U) * (1 - .18 * (a - np.pi / 2)), -az * 1.25 * (a - np.pi / 2)], -1), sh)
        v, f = net(sh + mid)
        o = solid(s, 'helmet', v, f, blue, 1)
        m = o.modifiers.new('thick', 'SOLIDIFY')
        m.thickness, m.offset = .010, 1
        self.worn.append((o, 'head'))
        u = np.linspace(-1.02, 1.02, 31)                             # the peak
        rim = np.stack([ax * np.sin(u * 1.02), -ay * np.cos(u * 1.02), np.full(31, .010)], 1)
        far = rim + np.stack([.012 * np.sin(u), -.066 * np.cos(u * 1.35) - .004, -.024 * np.cos(u)], 1)
        v, f = net(np.stack([rim * [.985, .97, 1] + [0, 0, .004], rim * .5 + far * .5 + [0, 0, .004], far], 0) + mid)
        o = solid(s, 'peak', v, f, blue, 1)
        m = o.modifiers.new('thick', 'SOLIDIFY')
        m.thickness = .008
        self.worn.append((o, 'head'))
        v, f = pipe(far + mid + [0, 0, -.003], .0045)
        self.worn.append((solid(s, 'rim', v, f, gold), 'head'))
        for z, out, wide in ((-.030, .040, 1.20), (-.052, .050, 1.24), (-.074, .054, 1.26), (-.096, .052, 1.24), (-.118, .042, 1.16)):      # bars before the face
            th = np.linspace(-wide, wide, 27)
            v, f = pipe(np.stack([(ax + .010) * np.sin(th), -(ay + out * np.cos(th * .7)) * np.cos(th), np.full(27, z)], 1) + mid, .0034, 8)
            self.worn.append((solid(s, 'bar', v, f, steel), 'head'))
        for th in (-.85, -.30, .30, .85):
            q = [(z, out) for z, out in ((-.022, .030), (-.030, .040), (-.052, .050), (-.074, .054), (-.096, .052), (-.118, .042))]
            v, f = pipe([(mid + [(ax + .010) * np.sin(th), -(ay + out * np.cos(th * .7)) * np.cos(th), z]) for z, out in q], .0034, 8)
            self.worn.append((solid(s, 'post', v, f, steel), 'head'))
        v, f = net(np.stack([np.stack([.030 * r * np.cos(t), np.full(20, 0.), .030 * r * np.sin(t)], 1) for t in [np.linspace(0, 2 * np.pi, 20, endpoint=False)] for r in (.02, 1)], 0), True)
        o = solid(s, 'badge', v + mid + [0, -ay - .006, az * .46], f, gold)
        self.worn.append((o, 'head'))
        # ---- pads: a ribbed shell before each shin, a roll at the knee, the upper flap, straps behind
        for q, sg in (('l', 1), ('r', -1)):
            kn, an = b.head[f'calf_{q}'], b.tail[f'calf_{q}']
            ax_ = unit(an - kn)
            fw = unit(v3(sg * .10, -1, 0) - ax_ * (v3(sg * .10, -1, 0) @ ax_))
            sd = np.cross(ax_, fw)
            L = np.linalg.norm(an - kn)
            us = np.linspace(-1, 1, 41)
            hs = np.linspace(-.30, .96, 34)                          # below 0 it stands over the knee
            G = []
            for h_ in hs:
                r = np.interp(h_, [-.30, -.10, .0, .12, .35, .7, .96], [.086, .088, .090, .088, .084, .068, .062])
                fwd = np.interp(h_, [-.30, -.10, .05, .3, .96], [.022, .030, .026, .012, .010])
                wide = np.interp(h_, [-.30, -.2, 0, .5, .96], [1.05, 1.35, 1.5, 1.5, 1.35])
                rib = .0060 * np.abs(np.sin(us * np.pi * 2.5)) ** .6 * (h_ > .10) - .003
                roll = .014 * np.exp(-((h_ - .005) / .040) ** 2) + .012 * np.exp(-((h_ + .085) / .034) ** 2)
                rr = r + .018 + rib + roll * np.cos(us * .9)
                c = kn + ax_ * h_ * L + fw * fwd
                G.append(c + (rr * np.cos(us * wide))[:, None] * fw + (rr * np.sin(us * wide))[:, None] * sd)
            v, f = net(np.array(G))
            o = solid(s, f'pad_{q}', v, f, white, 1)
            m = o.modifiers.new('thick', 'SOLIDIFY')
            m.thickness, m.offset = .022, -1
            o.data.materials.append(gold)
            o.data.materials.append(S.material('pad blue', (.015, .09, .55), .4, coat=.4))
            for i, p in enumerate(o.data.polygons):
                j, e = divmod(i, 40)
                p.material_index = 2 if j in (0, 1, 32) else 1 if j in (2, 31) else 0
            self.worn.append((o, f'calf_{q}'))
            for h_ in (.18, .48, .80):
                r = np.interp(h_, [0, .35, .7, .96], [.082, .080, .062, .052])
                th = np.linspace(1.3, 2 * np.pi - 1.3, 30)
                c = kn + ax_ * h_ * L - fw * .004
                R_ = r + .006
                G = np.stack([c + ax_ * e + np.cos(th)[:, None] * fw * R_ + np.sin(th)[:, None] * sd * R_ for e in (-.018, .018)], 0)
                v, f = net(G)
                o = solid(s, 'strap', v, f, dark)
                m = o.modifiers.new('thick', 'SOLIDIFY')
                m.thickness = .005
                self.worn.append((o, f'calf_{q}'))
        # ---- rolls on the backs of the gloves
        for q, sg in (('l', 1), ('r', -1)):
            d0 = unit(b.tail[f'hand_{q}'] - b.head[f'hand_{q}'])
            palm = unit(np.cross(b.head[f'index_01_{q}'] - b.head[f'pinky_01_{q}'], d0)) * sg
            for fi, name in enumerate(('index', 'middle', 'ring', 'pinky')):
                for k in (1, 2, 3):
                    bone = f'{name}_0{k}_{q}'
                    a_, b_ = b.head[bone], b.tail[bone]
                    v, f = capsule(a_ * .85 + b_ * .15 - palm * .013, a_ * .12 + b_ * .88 - palm * .013, .0115 if fi < 3 else .0100)
                    self.worn.append((solid(s, 'roll', v, f, white if k != 1 else S.material('roll blue', (.015, .09, .55), .4, coat=.3)), bone))
            a_, b_ = b.head[f'hand_{q}'], b.tail[f'hand_{q}']
            w_ = np.cross(d0, palm)
            for e in (-.026, -.009, .009, .026):
                v, f = capsule(a_ * .75 + b_ * .25 - palm * .020 + w_ * e, a_ * .15 + b_ * .85 - palm * .022 + w_ * e, .0105)
                self.worn.append((solid(s, 'roll', v, f, white), f'hand_{q}'))
        self.bat = self._bat(s)
        self.hair_object = next(o for o in s.objects if o.name.startswith('hair'))
        self.hair_object.hide_render = True
        self.at0 = {k: v.copy() for k, v in b.head.items()}

    def _bat(self, s):
        """Toe at z = -.86, top of the handle at 0, the face towards -y."""
        wood = bpy.data.materials.new('willow')
        wood.use_nodes = True
        t = wood.node_tree
        p = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
        c, mp, nz, r = (t.nodes.new(n) for n in ('ShaderNodeTexCoord', 'ShaderNodeMapping', 'ShaderNodeTexNoise', 'ShaderNodeValToRGB'))
        mp.inputs['Scale'].default_value = (55, 30, 2.2)
        t.links.new(c.outputs['Object'], mp.inputs[0])
        t.links.new(mp.outputs[0], nz.inputs['Vector'])
        t.links.new(nz.outputs[0], r.inputs[0])
        r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = (.52, .31, .13, 1), (.86, .64, .37, 1)
        r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = .32, .62
        t.links.new(r.outputs[0], p.inputs['Base Color'])
        p.inputs['Roughness'].default_value, p.inputs['Coat Weight'].default_value = .35, .4
        parts = []
        zs = np.array([-.300, -.318, -.345, -.40, -.55, -.70, -.80, -.835, -.852, -.860])
        hw = np.array([.018, .030, .047, .054, .054, .054, .054, .051, .042, .028])
        th = np.array([.020, .022, .024, .026, .032, .038, .034, .028, .022, .014])
        G = []
        for z, w, h in zip(zs, hw, th):                              # flat in front, a ridge behind
            G.append([(-w, -.010, z), (-w * .5, -.0125, z), (0, -.013, z), (w * .5, -.0125, z), (w, -.010, z), (w, .004, z), (w * .55, .010 + h * .35, z), (w * .15, .010 + h * .8, z), (-w * .15, .010 + h * .8, z), (-w * .55, .010 + h * .35, z), (-w, .004, z)])
        v, f = net(np.array(G, float), True)
        f += [list(range(11)), [len(v) - 11 + i for i in range(11)][::-1]]
        o = solid(s, 'blade', v, [q[::-1] for q in f], wood, 1)
        parts.append(o)
        v, f = pipe([(0, 0, z) for z in np.linspace(.0, -.31, 24)], .0165, 16)
        parts.append(solid(s, 'handle', v, f, S.material('grip', (.90, .12, .03), .6, bump=.6, scale=120)))
        for z0, z1, col in ((-.40, -.585, (.012, .05, .42)), (-.60, -.615, GOLD), (-.38, -.390, GOLD)):       # stickers
            G = np.array([[(x, -.0139 + .003 * (abs(x) / .054) ** 2, z) for x in np.linspace(-.050, .050, 9)] for z in (z0, (z0 + z1) / 2, z1)], float)
            v, f = net(G)
            parts.append(solid(s, 'sticker', v, f, S.material('print', col, .3, coat=.6)))
        cu = bpy.data.curves.new('nova', 'FONT')
        cu.body, cu.size, cu.align_x, cu.align_y, cu.extrude = 'NOVA', .062, 'CENTER', 'CENTER', .0004
        cu.font = bpy.data.fonts.load(S.FONT)
        o = bpy.data.objects.new('nova', cu)
        s.collection.objects.link(o)
        cu.materials.append(S.material('white print', (.95, .95, .95), .4))
        from mathutils import Matrix
        o.data.transform(Matrix.Translation((0, 0, 0)))
        self.sign = Matrix.Translation((0, -.0152, -.492)) @ Matrix.Rotation(np.pi / 2, 4, 'X') @ Matrix.Rotation(-np.pi / 2, 4, 'Z')
        parts.append(o)
        return parts

    def carry(self, p, R, at):
        from mathutils import Matrix
        b = self.body
        for o, bone in self.worn:
            M = np.eye(4)
            M[:3, :3] = R[bone]
            M[:3, 3] = at[bone] - R[bone] @ self.at0[bone]
            o.matrix_world = Matrix(M.tolist())
        M = np.eye(4)
        down, face = unit(np.array(p['bat_way'], float)), np.array(p['bat_face'], float)
        face = unit(face - down * (face @ down))
        M[:3, :3] = np.stack([np.cross(face, down) * 1., -face, -down], 1)
        if np.linalg.det(M[:3, :3]) < 0:
            M[:3, 0] *= -1
        M[:3, 3] = p['grip']
        for o in self.bat:
            o.matrix_world = Matrix(M.tolist()) @ (self.sign if o.name.startswith('nova') else Matrix.Identity(4))

    def wear(self, p):
        super().wear(p)
        self.carry(p, *self.body.pose(p))

    def set(self, p, cloth=None):
        R, at = super().set(p, cloth)
        self.carry(p, R, at)
        return R, at


# ---------------------------------------------------------------- poses
def hold(grip, way, face, pelvis, turn, feet, look, lean=(0, 8), spine=(0, 10, 0), knees=None, toes=None, elbows=None, **more):
    """grip = the top of the handle, way = from there to the toe, face = where the blade looks. turn: where his chest looks: 0 = at us, 90 = to our left."""
    way, face, grip = unit(np.array(way, float)), np.array(face, float), np.array(grip, float)
    face = unit(face - way * (face @ way))
    a = np.radians(turn)
    chest, left = v3(-np.sin(a), -np.cos(a), 0), v3(np.cos(a), -np.sin(a), 0)        # his left hand is on this side
    k = dict(pelvis=tuple(pelvis), pelvis_turn=(lean[0], lean[1], -turn), spine=spine, look=look, curl=62, spread=2, grip=grip, bat_way=way, bat_face=face)
    for s, along in (('l', .055), ('r', .165)):
        c = grip + way * along
        # the fingers go round the handle: the left hand's from behind the blade, the right hand's too; the palms meet the handle from both sides
        out = unit(np.cross(way, face))                              # to one side of the blade
        if s == 'l':
            fin, palm = unit(-out * .25 - face * .2 + way * .25), unit(face * -.3 + out * 1.)
            fin = unit(np.cross(palm, way) * (1 if np.cross(palm, way) @ -face > 0 else -1) + way * .25)
        else:
            palm = unit(-out * 1. - face * .3)
            fin = unit(np.cross(palm, way) * (1 if np.cross(palm, way) @ -face > 0 else -1) + way * .25)
        k[f'palm_{s}'], k[f'fingers_{s}'] = tuple(palm), tuple(fin)
        k[f'hand_{s}'] = tuple(c - fin * .078 - palm * .036)
    el = elbows or (v3(0, 0, -1) + chest * .2 + left * .8, v3(0, 0, -.8) - left * .9 + chest * .1)
    k['elbow_l'], k['elbow_r'] = tuple(el[0]), tuple(el[1])
    kn = knees or (chest * 1. + left * .55, chest * 1. - left * .35)
    for i, s in enumerate('lr'):
        k[f'foot_{s}'] = feet[i]
        k[f'knee_{s}'] = tuple(kn[i])
        t = np.radians((toes or ((18, 0), (-10, 0)))[i])
        d = chest * np.cos(t[0]) + left * np.sin(t[0])
        k[f'toe_{s}'] = tuple(d * np.cos(t[1]) + v3(0, 0, np.sin(t[1])))
        k[f'sole_{s}'] = tuple(d * np.sin(t[1]) - v3(0, 0, np.cos(t[1])))
    return {**k, **more}


US = (.05, -1, .02)
LF, RF = (.02, -.34, .088), (.06, .20, .088)
STANCE = hold((-.17, .05, .93), (-.10, .22, -1), (-.1, -1, -.2), (.06, -.06, .88), 82, (LF, RF), US, lean=(0, 20), spine=(0, 22, 0))
LIFT = hold((-.12, .24, 1.12), (-.10, .72, .62), (-.9, -.3, .5), (.06, -.05, .88), 88, (LF, RF), US, lean=(0, 18), spine=(0, 20, -8))
SWING = [
    (0, STANCE),
    (.16, LIFT),
    (.34, hold((-.16, .34, 1.20), (.05, .55, .80), (-.9, -.2, .3), (.07, .02, .86), 92, ((.00, -.40, .13), RF), US, lean=(0, 15), spine=(0, 18, -14), toes=((26, 12), (-10, 0)))),
    (.46, hold((-.20, .12, 1.10), (-.25, .92, -.10), (-.4, -.5, -.8), (.05, -.10, .85), 78, ((-.04, -.50, .09), RF), (.05, -1, -.1), lean=(0, 15), spine=(0, 16, 2))),
    (.54, hold((-.20, -.16, 1.02), (-.12, .30, -1), (-.05, -1, -.1), (.03, -.19, .85), 58, ((-.04, -.52, .088), (.06, .20, .10)), (0, -1, -.25), lean=(0, 12), spine=(0, 12, 6), toes=((20, 0), (4, -20)))),
    (.60, hold((-.16, -.34, 1.06), (-.02, -.45, -.90), (.05, -.95, .30), (.02, -.24, .87), 42, ((-.04, -.52, .088), (.06, .18, .12)), (0, -1, -.05), lean=(0, 8), spine=(0, 8, 8), toes=((16, 0), (14, -34)))),
    (.70, hold((.02, -.46, 1.34), (.10, -.95, .30), (.2, .2, 1), (.02, -.27, .90), 22, ((-.04, -.52, .088), (.07, .12, .15)), (0, -1, .35), lean=(0, 2), spine=(0, -4, 8), toes=((12, 0), (24, -46)))),
    (.82, hold((.20, -.36, 1.60), (.35, -.35, .88), (.5, .8, .1), (.03, -.28, .92), 8, ((-.04, -.52, .088), (.08, .08, .17)), (0, -1, .62), lean=(0, -3), spine=(0, -10, 8), toes=((10, 0), (30, -54)))),
    (1.00, hold((.27, -.16, 1.66), (.58, .55, .45), (.7, -.7, .1), (.03, -.27, .925), 0, ((-.04, -.52, .088), (.09, .06, .18)), (0, -1, .8), lean=(0, -5), spine=(0, -12, 6), toes=((10, 0), (32, -58)))),
    (1.25, hold((.27, -.12, 1.62), (.55, .62, .20), (.7, -.7, .1), (.03, -.27, .925), -2, ((-.04, -.52, .088), (.09, .06, .18)), (0, -1, .9), lean=(0, -5), spine=(0, -12, 5), toes=((10, 0), (32, -58)))),
]


def film(keys):
    at = P.film([(t, {k: v for k, v in p.items()}) for t, p in keys])[0]
    return at


def idle(u):
    """He taps the bat on the ground twice and breathes; u = 0..1 goes round."""
    a = 2 * np.pi * u
    tap = max(0, np.sin(a)) ** 1.5 * .5 + max(0, np.sin(2 * a + 2.6)) ** 2 * .25
    br = (1 - np.cos(a)) / 2
    way = unit(v3(-.10, .22 + .42 * tap, -1))
    return hold(v3(-.17, .05 + .01 * tap, .93 + .012 * br), way, (-.1, -1, -.2), (.06 + .006 * np.sin(a), -.06, .88 - .006 * br), 82, (LF, RF), US, lean=(0, 20 - 1.5 * br), spine=(0, 22 - 1.5 * br, 0))


# ---------------------------------------------------------------- camera: 9 m before him
FAR, UP, WIN = 9., 1.35, 3.0
BOX = (-1.5, -.22, 1.5, 2.78)                                        # what the whole picture shows, metres at his place


def camera(s, px):
    c = bpy.data.cameras.new('cam')
    o = bpy.data.objects.new('cam', c)
    s.collection.objects.link(o)
    o.location, o.rotation_euler = (0, -FAR, UP), (np.pi / 2, 0, 0)
    c.sensor_fit, c.sensor_width = 'HORIZONTAL', 36
    c.lens = 36 * FAR / WIN
    c.shift_y = ((BOX[1] + BOX[3]) / 2 - UP) / WIN
    s.camera = o
    s.render.resolution_x = s.render.resolution_y = int(WIN * px)
    s.render.resolution_percentage = 100


def window(s, px, box):
    """only this part: left, bottom, right, top in metres"""
    l, b, r, t = [int(round(v)) for v in ((box[0] - BOX[0]) * px, (box[1] - BOX[1]) * px, (box[2] - BOX[0]) * px, (box[3] - BOX[1]) * px)]
    n = s.render.resolution_y
    S.crop(s, [l, n - t, r, n - b])


def stage(px):
    s = S.clear()
    camera(s, px)
    S.floodlights(s, (0, 0, 1))
    return s, Batsman(s)


if __name__ == '__main__':
    what = sys.argv[1]
    os.makedirs(S.TMP, exist_ok=True)
    if what == 'look':
        px = int(os.environ.get('PX', 130))
        s, man = stage(px)
        ims = []
        at = film(SWING)
        for i, t in enumerate(sys.argv[2].split(',')):
            man.set(idle(float(t[1:])) if t[0] == 'i' else at(float(t)))
            f = f'{S.TMP}/look-{i}.png'
            if 'WINDOW' in os.environ:
                window(s, px, [float(q) for q in os.environ['WINDOW'].split(',')])
            S.shoot(s, f, 16)
            im = Image.open(f).convert('RGBA')
            bg = Image.new('RGBA', im.size, (60, 90, 120, 255))
            bg.alpha_composite(im)
            ims.append(bg.convert('RGB'))
        n = min(5, len(ims))
        o = Image.new('RGB', (ims[0].width * n, ims[0].height * -(-len(ims) // n)))
        for i, im in enumerate(ims):
            o.paste(im, (i % n * im.width, i // n * im.height))
        o.save(f'{S.TMP}/look.png')
        print('look', o.size)
    times = [0, .09, .18, .28, .36, .43, .49, .54, .585, .63, .69, .77, .90, 1.10]
    if what == 'film':                                               # the ball is hit at .585
        px = 165
        s, man = stage(px)
        at = film(SWING)
        for i, t in enumerate(times):
            man.set(at(t))
            window(s, px, (-.80, -.18, 1.10, 2.62))
            S.shoot(s, f'{S.TMP}/swing-{i:02d}.png', 56)
    if what == 'idle':
        px = 215
        s, man = stage(px)
        for i in range(6):
            man.set(idle(i / 6))
            window(s, px, (-.72, -.12, .56, 1.84))
            S.shoot(s, f'{S.TMP}/idle-{i}.png', 64)
    if what == 'stumps':
        px = 230
        s = S.clear()
        camera(s, px)
        S.floodlights(s, (0, 0, 1))
        wood, led = S.material('stump', (.90, .66, .30), .3, coat=.6), S.material('led', (1., .08, .04), .3)
        q = next(n for n in led.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        q.inputs['Emission Color'].default_value, q.inputs['Emission Strength'].default_value = (1., .05, .02, 1), 3.
        blue = S.material('foot', (.012, .05, .42), .3, coat=.6)
        for x in (-.0965, 0, .0965):
            v, f = pipe([(x, 1.1, z) for z in np.linspace(-.02, .700, 20)], .0195, 20)
            solid(s, 'stump', v, f, wood)
            v, f = pipe([(x, 1.1, z) for z in (.05, .20)], .0202, 20)
            solid(s, 'stump', v, f, blue)
        for a, b in ((-.105, -.005), (.005, .105)):
            v, f = pipe([(x, 1.1, .712) for x in np.linspace(a, b, 8)], .0095, 12)
            solid(s, 'bail', v, f, led)
        window(s, px, (-.16, -.02, .16, .78))
        S.shoot(s, f'{S.TMP}/stumps.png', 64)
    print('done', what)
