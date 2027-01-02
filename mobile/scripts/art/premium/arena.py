"""Stadiums by night, looked at through a simple camera (no Blender): the crowd, the boards and the grass are painted as flat pictures, and every
point of the picture looks up what it sees. `tunnel` = a long pitch between two stands, `bowl` = a round ground around us. Metres."""
from paint import *

SHIRTS = ['#1b49d8', '#1b49d8', '#e9ecf4', '#f4b21c', '#d6202c', '#f4b21c', '#12924a', '#e9ecf4', '#7b2bd0', '#ef6a1a', '#20242e', '#19a6d8']
SKIN = ['#8a5230', '#6b3c20', '#a86a42', '#4e2a16', '#95603c']


def people(wide, rows, seed, px=44, seat=.5, deep=.8, shirts=SHIRTS, full=.96, arms=.42):
    """A piece of a stand, `wide` metres of it, that fits itself left and right; row 0 is the lowest one (at the bottom of the picture)."""
    g = np.random.RandomState(seed)
    W, H = int(round(wide * px)), int(round(rows * deep * px))
    a = np.zeros((H, W, 3), np.float32)
    a[:] = hexa('#0b1024')
    n = int(round(wide / seat))
    pt = lambda x, y: (int(round(x * 16)), int(round(y * 16)))
    for r in range(rows - 1, -1, -1):
        foot = H - r * deep * px
        cv2.rectangle(a, (0, int(foot - .16 * px)), (W, int(foot)), tuple(float(c) for c in hexa('#1a2244')), -1)
        for i in range(n):
            if g.rand() > full:
                continue
            x = (i + .5 + g.normal(0, .1) + .5 * (r % 2)) * seat * px
            k = g.uniform(.92, 1.1)
            top = foot - 1.16 * px * k + g.normal(0, .05) * px
            shirt = hexa(shirts[g.randint(len(shirts))]) * g.uniform(.75, 1.08)
            skin = hexa(SKIN[g.randint(len(SKIN))]) * g.uniform(.9, 1.15)
            how = g.rand()
            for q in (-W, 0, W):
                X = x + q
                if X < -px or X > W + px:
                    continue
                c = lambda v: tuple(float(t) for t in np.clip(v, 0, 1))
                cv2.ellipse(a, (pt(X, top + .62 * px * k), (int(.23 * px * k * 16), int(.46 * px * k * 16)), 0)[0], (int(.23 * px * k * 16), int(.46 * px * k * 16)), 0, 0, 360, c(shirt * .82), -1, cv2.LINE_AA, 4)
                cv2.ellipse(a, pt(X - .04 * px, top + .50 * px * k), (int(.16 * px * k * 16), int(.24 * px * k * 16)), 0, 0, 360, c(shirt * 1.12), -1, cv2.LINE_AA, 4)
                if how < arms:
                    for s in (-1, 1):
                        if how < arms * .4 and s < 0:
                            continue
                        e = (X + s * .30 * px + .05 * px * math.sin(x), top - .22 * px * k)
                        cv2.line(a, pt(X + s * .18 * px, top + .36 * px * k), pt(*e), c(shirt), max(1, int(.11 * px)), cv2.LINE_AA, 4)
                        cv2.circle(a, pt(*e), int(.065 * px * 16), c(skin), -1, cv2.LINE_AA, 4)
                cv2.circle(a, pt(X, top + .11 * px), int(.115 * px * 16), c(skin), -1, cv2.LINE_AA, 4)
                cv2.ellipse(a, pt(X, top + .055 * px), (int(.118 * px * 16), int(.075 * px * 16)), 0, 0, 360, c(hexa('#120c0a')), -1, cv2.LINE_AA, 4)
    return a


def board(wide, high, words, px=88, back=('#05124a', '#0b3cc0'), ink=('#ffffff', '#ffd23c'), lift=1.):
    """A row of shining boards: `words` one after another, each in its turn of the two inks."""
    W, H = int(round(wide * px)), int(round(high * px))
    t = np.linspace(0, 1, W)[None]
    a = np.repeat(ramp(.5 + .5 * np.cos(2 * np.pi * t), [(0, back[0]), (1, back[1])]), H, 0).astype(np.float32)
    im = Image.fromarray((a * 255).astype(np.uint8))
    d = ImageDraw.Draw(im)
    f = ImageFont.truetype(BLACK, int(H * .62))
    for i, w in enumerate(words):
        d.text((W * (i + .5) / len(words), H * .5), w, font=f, fill=ink[i % len(ink)], anchor='mm')
    a = np.asarray(im).astype(np.float32) / 255 * lift
    a[:max(1, H // 14)] = a[-max(1, H // 14):] = hexa('#9fd0ff')
    return a


def turf(wide, half, seed, px=44, dark='#1c7a26', bright='#37a838', bands=2, lines=()):
    """Grass: `wide` metres along the way (it fits itself), `half` metres to either side; mown in bands. lines = [(from, to)] white along the way."""
    W, H = int(round(wide * px)), int(round(2 * half * px))
    t = (np.arange(W) + .5) / W
    b = step(np.sin(2 * np.pi * t * bands / 2), -.12, .12)[None, :, None]
    a = hexa(dark) * (1 - b) + hexa(bright) * b
    a = np.repeat(a, H, 0)
    g = np.random.RandomState(seed)
    def soft(sx, sy):
        n = g.normal(0, 1, (H, W)).astype(np.float32)
        n = np.concatenate([n, n, n], 1)
        n = cv2.GaussianBlur(n, (0, 0), sigmaX=sx, sigmaY=sy)[:, W:2 * W]
        return n / n.std()
    a = a * (1 + .10 * soft(2.4, 1.0) + .07 * soft(1, .6) + .05 * soft(26, 26))[..., None]
    y = (np.arange(H) + .5) / px - half
    for lo, hi in lines:
        k = np.clip(np.minimum(y - lo, hi - y) * px + .5, 0, 1)[:, None, None] * .93
        a = a * (1 - k) + hexa('#eef6ee') * k
    return np.clip(a, 0, 1).astype(np.float32)


def soft_sky(W, H, stops, hor, seed=4, stars=180):
    y = np.linspace(0, 1, H)[:, None] * np.ones((1, W))
    a = np.dstack([ramp(np.clip(y / hor, 0, 1), stops), np.ones((H, W))]).astype(np.float32)
    put_stars(a, stars, seed, .9, top=hor * .7, k=.7)
    return a[..., :3]


class Tunnel:
    """A long pitch between two stands; we look along it from `cam` metres over the grass. f = the picture's width seen at that many widths away."""
    X0, X1, D = 15.5, 17., 86.

    def __init__(self, W, H, hor, cam, f, P=12., up=3, px=44, words=('GOAL RUSH', 'NOVAPLAY'), sky=None, seed=1):
        self.W, self.H, self.P, self.px, self.up = W, H, P, px, up
        w, h = W * up, H * up
        u = ((np.arange(w) + .5) / w - .5) / f
        v = -((np.arange(h) + .5) / h - hor) * (H / W) / f                      # up is +
        dx, dy = np.meshgrid(u, v)
        side, ax = np.sign(dx), np.maximum(np.abs(dx), 1e-5)
        tiles, row, rows = [], {}, 0

        def add(name, t, v_m):
            """t = a picture whose columns are the way (P metres); v_m = its height in metres"""
            nonlocal rows
            t = cv2.resize(t, (int(round(P * px)), max(2, int(round(v_m * px)))), interpolation=cv2.INTER_AREA)
            row[name] = (rows, t.shape[0], v_m)
            tiles.append(t)
            rows += t.shape[0]
        lower, upper = people(P, 17, seed, px), people(P, 14, seed + 1, px)
        L = lambda t, a, b: t * np.linspace(b, a, t.shape[0])[:, None, None]    # dark at the back, bright in front
        add('turf', turf(P, self.X0, seed + 2, px, lines=((-13.56, -13.44), (13.44, 13.56))), 2 * self.X0)
        add('board', board(P, 1.1, words, back=('#04351a', '#0a8a3c')), 1.1)
        add('board2', board(P, 1.1, words[::-1], back=('#04351a', '#0a8a3c'))[:, ::-1], 1.1)
        add('track', np.ones((40, 40, 3), np.float32) * hexa('#10182e'), 1.)
        add('lower', L(lower, .95, .62), 13.6)
        add('ribbon', board(P, 1.2, ('NOVAPLAY',) * 2, back=('#1a0a5a', '#5a2af0'), ink=('#ffffff', '#8cf0ff')), 1.2)
        add('ribbon2', board(P, 1.2, ('NOVAPLAY',) * 2, back=('#1a0a5a', '#5a2af0'), ink=('#8cf0ff', '#ffffff'))[:, ::-1], 1.2)
        add('upper', L(upper, .74, .42), 11.2)
        wall = np.ones((120, 528, 3), np.float32) * hexa('#0c1330')
        wall[40:86, 40:230] = wall[40:86, 300:490] = hexa('#26408a')
        add('wall', wall, 3.)
        roof = np.ones((200, 528, 3), np.float32) * hexa('#0a1026')
        roof[:, :14] = roof[:, 264:278] = hexa('#26325c')
        add('roof', roof, 11.)
        lamp = np.ones((60, 528, 3), np.float32) * hexa('#16224c')
        for c in (132, 396):
            cv2.rectangle(lamp, (c - 62, 12), (c + 62, 48), (1.9, 2.0, 2.1), -1)
        add('lamps', lamp, 1.1)
        self.atlas = np.concatenate([np.concatenate([t, t, t[:, :4]], 1) for t in tiles])
        self.tile = tiles[0].shape[1]
        best = np.full(dx.shape, 1e9, np.float32)
        ty = np.zeros(dx.shape, np.float32)
        lit = np.ones(dx.shape, np.float32)

        def plane(name, z, k, ok, light=1.):
            """k = 0..1 from the lower to the upper edge of the piece"""
            nonlocal best, ty, lit
            r0, n, _ = row[name]
            hit = ok & (z > .5) & (z < self.D) & (z < best)
            best = np.where(hit, z, best)
            ty = np.where(hit, r0 + np.clip((1 - k) * n - .5, .5, n - 1.5), ty)
            lit = np.where(hit, light, lit)

        def upright(name, x, y0, y1, light=1.):
            z = x / ax
            k = (cam + dy * z - y0) / (y1 - y0)
            if name + '2' in row:
                plane(name, z, k, (k >= 0) & (k <= 1) & (side < 0), light)
                plane(name + '2', z, k, (k >= 0) & (k <= 1) & (side > 0), light)
            else:
                plane(name, z, k, (k >= 0) & (k <= 1), light)

        def slope(name, a, b, light=1.):
            m = (b[1] - a[1]) / (b[0] - a[0])
            z = (a[1] - cam - a[0] * m) / np.where(np.abs(dy - ax * m) < 1e-6, 1e-6, dy - ax * m)
            k = (ax * z - a[0]) / (b[0] - a[0])
            plane(name, z, k, (k >= 0) & (k <= 1), light)
        z = np.where(dy < -1e-5, -cam / np.minimum(dy, -1e-5), 1e9)
        k = (dx * z + self.X0) / (2 * self.X0)
        plane('turf', z, k, (k >= 0) & (k <= 1))
        plane('track', z, .5 + 0 * z, (ax * z > self.X0) & (ax * z < self.X1 + .1))
        upright('board', self.X0, 0, 1.1)
        slope('lower', (self.X1, 1.2), (28., 9.))
        upright('ribbon', 28., 9., 10.3)
        slope('upper', (29., 10.3), (38., 18.))
        upright('wall', 38., 18., 21.5)
        slope('roof', (26.5, 21.5), (38.1, 21.6))
        upright('lamps', 26.5, 21.4, 22.7)
        self.z, self.ty, self.lit, self.sees = best.astype(np.float32), ty.astype(np.float32), lit.astype(np.float32), best < 1e8
        # the stand at the far end, and the night over it
        bg = soft_sky(w, h, sky or [(0, '#050a24'), (.55, '#0c1f58'), (1, '#2c5ca8')], hor)
        X, Y = dx * self.D, cam + dy * self.D
        def flat(t, x, y, wide, high):
            """looks up a picture standing at the far end"""
            return cv2.remap(t, (np.mod(x, wide) / wide * (t.shape[1] - 1)).astype(np.float32), (np.clip(1 - y / high, 0, 1) * (t.shape[0] - 1)).astype(np.float32), cv2.INTER_LINEAR)
        crowd = people(24, 26, seed + 7, 40)
        far = np.where(((Y > 1.1) & (Y < 21))[..., None], flat(crowd, X, Y - 1.1, 24, 20.) * (.50 + .35 * np.clip(Y / 20, 0, 1))[..., None], 0)
        far = np.where(((Y > 9) & (Y < 10.2))[..., None], flat(board(24, 1.2, ('NOVAPLAY',) * 3, back=('#1a0a5a', '#5a2af0'), ink=('#ffffff', '#8cf0ff')), X, Y - 9, 24, 1.2), far)
        far = np.where(((Y > 0) & (Y <= 1.1))[..., None], flat(board(12, 1.1, words, back=('#04351a', '#0a8a3c')), X, Y, 12, 1.1), far)
        far = np.where(((Y >= 21) & (Y < 22.6))[..., None], np.where((np.mod(X, 5) < 3)[..., None], np.array([1.9, 2., 2.1]), hexa('#16224c')), far).astype(np.float32)
        back = np.where(((Y > 0) & (Y < 22.6))[..., None], far, bg)
        X, Y = dx * (self.D - 5), cam + dy * (self.D - 5)                       # the goal stands a little before it
        net = (np.abs(X) < 3.66) & (Y > 0) & (Y < 2.5)
        back = np.where(net[..., None], back * .62 + hexa('#dfe8f4') * .26, back)
        post = (np.abs(X) < 3.9) & (Y > 0) & (Y < 2.75) & ~net
        self.back = np.where(post[..., None], hexa('#ffffff'), back).astype(np.float32)
        self.haze = (1 - np.exp(-np.where(self.sees, best, self.D) / 150.)).astype(np.float32)
        self.dx, self.dy, self.cam, self.f, self.hor = dx, dy, cam, f, hor

    def see(self, way, blur=0., k=7, fog='#31589c', bloom=.55):
        """The picture `way` metres along; blur = metres passed while the shutter is open."""
        acc = 0
        for i in range(k if blur else 1):
            q = (way + blur * ((i + .5) / k - .5)) if blur else way
            tx = (np.mod(self.z + q, self.P) * self.px).astype(np.float32)
            acc = acc + cv2.remap(self.atlas, tx, self.ty, cv2.INTER_LINEAR)
        a = acc / (k if blur else 1) * self.lit[..., None]
        a = np.where(self.sees[..., None], a, self.back)
        X, z = self.dx * self.z, self.z
        under = self.sees & (self.dy < 0)
        pool = .74 + .42 * np.exp(-((X / 11) ** 2)) * np.clip(z / 9, .55, 1)    # the lamps meet in the middle of the pitch
        a = a * np.where(under, pool, 1)[..., None]
        hz = (self.haze * np.where(self.sees | (self.cam + self.dy * self.D < 22.6), .55, 0))[..., None].astype(np.float32)
        a = a * (1 - hz) + hexa(fog) * hz
        a = cv2.resize(a.astype(np.float32), (self.W, self.H), interpolation=cv2.INTER_AREA)
        hot = np.clip(a - .82, 0, 2)
        s = self.W / 440
        a = a + bloom * (cv2.GaussianBlur(hot, (0, 0), 2.2 * s) * 1.5 + cv2.GaussianBlur(hot, (0, 0), 9 * s) * 1.3 + cv2.GaussianBlur(hot, (0, 0), 30 * s) * 1.6) * np.array([.86, .94, 1.12])
        y, x = np.mgrid[:self.H, :self.W].astype(np.float32)
        y, x = (y + .5) / self.H - self.hor, ((x + .5) / self.W - .5)
        air = .17 * np.exp(-((y + .03) / .075) ** 2) * np.exp(-(x / .55) ** 2) + .10 * np.exp(-((y + .16) / .17) ** 2) * np.exp(-(x / .42) ** 2)
        a = 1 - (1 - np.clip(a, 0, 1)) * (1 - air[..., None] * hexa('#9cc8ff'))
        return np.clip(a, 0, 1).astype(np.float32)


class Bowl:
    """A cricket ground at night from the middle of it: the strip in front, the outfield, a round stand, lamps on masts. The camera stands `cam`
    metres high and looks along the strip; f = metres at a distance of one metre that fill one picture width, turned round (a long lens: > 1)."""
    ZC, R = 34., 62.                                                            # where the middle of the ground lies before us, how big it is

    def __init__(self, W, H, hor, cam, f, bat=9., up=2, seed=5, words=('CRICKET X', 'NOVAPLAY')):
        w, h = W * up, H * up
        u = ((np.arange(w) + .5) / w - .5) / f
        v = -((np.arange(h) + .5) / h - hor) * (H / W) / f
        dx, dy = np.meshgrid(u, v)
        q = 1 + dx * dx
        reach = lambda R: (self.ZC + np.sqrt(np.maximum(self.ZC ** 2 - q * (self.ZC ** 2 - R * R), 0))) / q
        px = f * W * up / 92.                                                   # pixels a metre at the stand
        px = min(64, max(12, px * 1.2))
        out = np.zeros((h, w, 3), np.float32)
        al = np.zeros((h, w), np.float32)

        def put(col, where, a=1.):
            k = (where * a)[..., None]
            out[:] = out * (1 - k) + col * k
            al[:] = np.maximum(al, where)

        def round_(R, Y0, R1, Y1, tile, per, light):
            """a ring of the stand, from (R, Y0) up to (R1, Y1); tile = a picture `per` metres long"""
            k = np.zeros(dx.shape)
            for _ in range(7):
                z = reach(R + (R1 - R) * k)
                k = np.clip((cam + dy * z - Y0) / (Y1 - Y0), -.2, 1.2)
            ok = ((k >= 0) & (k <= 1)).astype(np.float32)
            a = np.arctan2(dx * z, z - self.ZC) * R
            t = np.concatenate([tile, tile[:, :4]], 1)
            c = cv2.remap(t, (np.mod(a, per) / per * tile.shape[1]).astype(np.float32), ((1 - np.clip(k, 0, 1)) * (tile.shape[0] - 1)).astype(np.float32), cv2.INTER_LINEAR)
            lo, hi = light
            put(c * (lo + (hi - lo) * np.clip(k, 0, 1))[..., None], ok)
        # from the back to the front
        glass = np.ones((60, 480, 3), np.float32) * hexa('#0a1230')
        for i in range(8):
            glass[14:46, i * 60 + 6:i * 60 + 54] = hexa('#3d5fb8') * (.6 + .5 * ((i * 7) % 3) / 2)
        roof = np.ones((40, 960, 3), np.float32) * hexa('#121c44')
        for i in range(12):
            roof[10:30, i * 80 + 14:i * 80 + 66] = (2., 2.1, 2.2)
        round_(77, 14.2, 77, 16.6, glass, 24., (1., 1.))
        round_(66.5, 8.6, 76.5, 14.4, people(48, 11, seed + 3, int(px)), 48., (.74, .44))
        round_(66, 7.2, 66, 8.7, board(36, 1.5, ('NOVAPLAY',) * 4, int(px * 2), back=('#14085a', '#4a22e0'), ink=('#ffffff', '#8cf0ff')), 36., (1., 1.))
        round_(62.5, .9, 69, 7.3, people(48, 10, seed, int(px)), 48., (1., .66))
        round_(72, 16.4, 72, 17.8, roof, 48., (1., 1.))
        round_(62, 0, 62, 1.25, board(24, 1.25, words * 2, int(px * 2), back=('#05124a', '#0b3cc0')), 24., (1., 1.))
        # the ground
        z = np.where(dy < -1e-5, -cam / np.minimum(dy, -1e-5), 1e9)
        X = dx * z
        on = ((z < reach(62.)) & (dy < 0)).astype(np.float32)
        g = np.random.RandomState(seed)
        n1 = cv2.GaussianBlur(g.normal(0, 1, (h, w)).astype(np.float32), (0, 0), sigmaX=2.2 * up, sigmaY=.55 * up)
        n1 /= n1.std()
        n2 = cv2.GaussianBlur(g.normal(0, 1, (h, w)).astype(np.float32), (0, 0), sigmaX=40 * up, sigmaY=7 * up)
        n2 /= n2.std()
        band = step(np.sin(2 * np.pi * z / 10.5), -.15, .15)[..., None]
        grass = hexa('#1f8a2c') * (1 - band) + hexa('#35ab3a') * band
        grass = grass * (1 + .07 * n1 + .05 * n2)[..., None] * (.80 + .34 * np.exp(-((X / 9) ** 2)) * np.clip(z / 20, .5, 1))[..., None]
        rope = np.clip(1 - np.abs(np.hypot(X, z - self.ZC) - 58.) / .28, 0, 1)
        grass = grass * (1 - rope[..., None]) + hexa('#f4f6ff') * rope[..., None]
        # the strip: 3 m wide, its end a little behind the wickets
        edge_ = .10 * n2 + .03 * n1
        strip = step(1.52 + edge_ * .25 - np.abs(X), -.03, .05) * step(bat + 2.6 + edge_ - z, -.1, .2)
        worn = np.exp(-((np.abs(X + .12) - .32) / .30) ** 2) * .5 + np.exp(-((z - bat) / 1.1) ** 2) * .5
        soil = hexa('#c6a066') * (1 + .05 * n1 + .07 * n2 + .10 * worn)[..., None] * (hexa('#ffffff') * 1. - (1 - step(np.abs(X), 1.5, 1.05))[..., None] * 0)
        crack = np.clip(fbm(h, w, 60, 90, 3, 11) * 2.4 - .55, 0, 1)[..., None] * .18
        soil = soil * (1 - crack)
        ground = grass * (1 - strip[..., None]) + soil * strip[..., None]
        line = lambda d, half, soft_: step(half + soft_ - np.abs(d), 0, 2 * soft_)
        foot = z / (f * W * up)                                                 # a pixel, in metres across
        deep = z * z / (cam * f * W * up)                                       # a pixel, in metres along
        white = np.zeros((h, w))
        white = np.maximum(white, line(z - (bat - .12), .030, deep) * (np.abs(X) < 1.83))
        white = np.maximum(white, line(z - (bat + 1.10), .030, deep) * (np.abs(X) < 1.35))
        for sx in (-1, 1):
            white = np.maximum(white, line(X - sx * 1.32, .026, foot) * (z > bat - .12) * (z < bat + 2.2))
        ground = ground * (1 - .92 * white[..., None]) + hexa('#f7f8fb') * .92 * white[..., None]
        put(ground, on)
        # air: light in the haze, a blue veil far away
        zz = np.where(on > 0, np.minimum(z, 95), 92)
        hz = ((1 - np.exp(-zz / 190.)) * .62 * al)[..., None]
        out = out * (1 - hz) + hexa('#2f5cae') * hz
        hot = np.clip(out - .9, 0, 2)
        far = al * (zz > 40)
        soft_ = cv2.GaussianBlur(out, (0, 0), .9 * up)                          # the stand lies a little out of focus
        out = out + (soft_ - out) * far[..., None]
        out = np.dstack([out, al]).astype(np.float32)
        out = small(out, W, H)
        hot = cv2.resize(hot, (W, H), interpolation=cv2.INTER_AREA)
        k = W / 440
        self.glow = sum(c * cv2.GaussianBlur(hot, (0, 0), s * k) for c, s in ((1.4, 2.2), (1.1, 8), (1.3, 26)))
        self.a, self.W, self.H, self.hor = out, W, H, hor


def lamps(w, h, rows, cols, k=1.):
    """The head of a floodlight mast: rows of burning lamps with their glare; its middle is the picture's middle."""
    up = 2
    a = np.zeros((h * up, w * up), np.float32)
    d = .40 * w * up / cols / 2.2
    for r in range(rows):
        for c in range(cols):
            x, y = w * up / 2 + (c - (cols - 1) / 2) * d * 2.25, h * up / 2 + (r - (rows - 1) / 2) * d * 2.25
            cv2.circle(a, (int(x * 16), int(y * 16)), int(d * 16), 1., -1, cv2.LINE_AA, 4)
    frame = cv2.dilate((a > .1).astype(np.float32), np.ones((int(d * 1.6),) * 2))
    g = a * 1.5 + .42 * cv2.GaussianBlur(a, (0, 0), d * .9) + .50 * cv2.GaussianBlur(a, (0, 0), d * 4) + 1.5 * cv2.GaussianBlur(a, (0, 0), d * 10) + .8 * cv2.GaussianBlur(a, (0, 0), sigmaX=d * 15, sigmaY=d * .5)
    y, x = np.mgrid[:h * up, :w * up].astype(np.float32)
    fade = np.clip(1.25 - np.hypot((x / (w * up) - .5) * 2, (y / (h * up) - .5) * 2) * 1.25, 0, 1)
    g = g * k * fade * fade * (3 - 2 * fade)
    al = np.clip(np.maximum(g, frame * .9 * (fade > 0)), 0, 1)
    c = np.where((g > .02)[..., None], hexa('#dbe8ff') * np.clip(g, 0, 1)[..., None] + np.clip(g - .55, 0, 1)[..., None] * .8, hexa('#0a1230'))
    c = np.clip(c / np.maximum(al, 1e-3)[..., None], 0, 1)
    return small(np.dstack([c, al]).astype(np.float32), w, h)


if __name__ == '__main__':
    if 'bowl' in sys.argv:
        b = Bowl(1000, 900, .587 * .9 + .02, 1.35, 2.2)
        Image.fromarray((np.clip(over(np.dstack([soft_sky(1000, 900, [(0, '#050a24'), (1, '#2c5ca8')], .6), np.ones((900, 1000))]).astype(np.float32), b.a)[..., :3] + b.glow, 0, 1) * 255).astype(np.uint8)).save(os.path.join(TMP, 'bowl.png'))
        sys.exit()
    t = Tunnel(440, 466, .40, 4.5, .72)
    for n, a in (('still', t.see(0)), ('run', t.see(3, .6)), ('run2', t.see(4, .6))):
        Image.fromarray((a * 255 + .5).astype(np.uint8)).save(os.path.join(TMP, f'tunnel-{n}.png'))
