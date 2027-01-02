"""The pictures of the crash games: renders (GG_TMP) -> assets/<game>/*.webp, and what is painted here.
GG_TMP=<folder of the renders> python3 pack_crash.py [names]"""
from paint import *


def logo(path, s, w=430, **how):
    save(path + '/logo', small(title(s, **how), w), 84)


# ---------------------------------------------------------------- what several games use
@job
def shared_glows():
    """Soft lights to lie behind numbers and things."""
    for n, c, k in (('blue', '#1f8dff', .62), ('cyan', '#18d8ff', .58), ('green', '#35e03a', .55), ('gold', '#ffc22e', .62), ('orange', '#ff7a1a', .62), ('red', '#ff1f3a', .6), ('pink', '#ff2fb9', .7), ('violet', '#8b3dff', .72), ('white', '#ffffff', .66)):
        save('premium/glow-' + n, glow(256, 256, c, k), 60)


@job
def shared_beam():
    """A beam of light going up from the middle of its lower edge."""
    w, h = 220, 560
    u, v, x, y = grid(h, w)
    t = 1 - v
    half = .03 + .44 * t
    q = np.abs(u - .5) / half
    al = (1 - step(q, .25, 1.)) * (1 - t) ** 1.25 * step(t, 0, .03) * .62
    save('premium/beam', np.dstack([np.broadcast_to(hexa('#dfe8ff'), (h, w, 3)), al]), 60)


@job
def shared_mist():
    """A soft ball of vapour."""
    n = 160
    u, v, _, _ = grid(n, n)
    d = np.hypot(u * 2 - 1, v * 2 - 1) + .22 * fbm(n, n, 5, 5, 4, 3)
    al = (1 - step(d, .12, .92)) * .9
    c = ramp(np.clip(v + .3 * fbm(n, n, 6, 6, 3, 8), 0, 1), [(0, '#ffffff'), (1, '#c3cbe6')])
    save('premium/mist', np.dstack([c, al]), 66)


@job
def shared_moon():
    def tex(lon, lat):
        h, w = 512, 1024
        sea = fbm(h, w, 7, 4, 5, 71)
        c = .72 + .16 * np.clip(sea * 1.7, -1, .55) + .07 * fbm(h, w, 40, 24, 3, 5) + craters(h, w, 620, 12) * .55
        return on_ball(c, lon, lat)[..., None] * hexa('#e9ecf6')
    save('premium/moon', planet(300, tex), 80)


# ---------------------------------------------------------------- Rocket
@job
def rocket_logo():
    logo('rocket', 'ROCKET', fill='pink', shear=.16)


@job
def rocket_sky():
    """From the evening over the pad (below) up into space (above); the app lets it run down. 3.6 times as high as the stage."""
    w, h = 480, 1700
    u, v, _, _ = grid(h, w)
    a = ramp(v, [(0, '#03040f'), (.22, '#05071a'), (.42, '#0b0e30'), (.58, '#171650'), (.70, '#2c2172'), (.80, '#55307f'), (.87, '#94407f'), (.915, '#dc6074'), (.945, '#ffa066'), (1, '#ffc98a')])
    a += (np.exp(-(((u - .30) / .5) ** 2 + ((v - .95) / .07) ** 2)) * .42)[..., None] * hexa('#ffb46a')
    n = fbm(h, w, 3, 10, 5, 4)
    for seed, c, k, at, wide in ((1, '#7a35c8', .55, .20, .10), (2, '#2c74ff', .40, .33, .10), (3, '#d23a9a', .36, .08, .08), (6, '#3b56e0', .30, .47, .09)):
        m = np.clip(fbm(h, w, 3, 12, 6, seed + 30, .58) * 1.1 + .05, 0, 1) ** 1.4 * np.exp(-((v - at) / wide) ** 2)
        a += m[..., None] * hexa(c) * k
    veil = np.clip(fbm(h, w, 2, 46, 5, 77, .55) * 1.5 - .15, 0, 1) * np.exp(-((v - .86) / .075) ** 2)     # bars of thin cloud over the evening
    a = a * (1 - .45 * veil[..., None]) + hexa('#ff8f94') * (veil * .45)[..., None]
    put_stars(a, 420, 21, .5, .74)
    save('rocket/sky', dither(a), 80)


@job
def rocket_hills():
    save('rocket/hills', arr('hills-dusk', 'pr-hills'), 82, 92)


@job
def rocket_pad():
    a = arr('rocket-pad')
    h, w = a.shape[:2]
    u, v, _, _ = grid(h, w)
    ground = v > .635
    fade = step(u, 0, .10) * step(1 - u, 0, .10)            # the ground goes over into the colour that the app lays left and right of it
    a[..., 3] *= np.where(ground, fade, 1)
    save('rocket/pad', a, 82)


@job
def rocket_ship():
    a = arr('rocket-stand')
    save('rocket/stand', a, 86)
    pics = [arr(f'rocket-{i:02d}') for i in range(16)]
    save('rocket/ship', sheet(pics, 8), 84)


@job
def rocket_clouds():
    for i, (seed, w, h) in enumerate(((11, 460, 210), (23, 420, 220), (37, 500, 190))):
        save(f'rocket/cloud{i}', puff(w, h, seed, '#ffe2dc', '#6a4a9a', '#ff9a8a'), 76, 88)


# ---------------------------------------------------------------- Sky Jet
@job
def skyjet_logo():
    logo('skyjet', 'SKY JET', fill='silver', rim='gold', shear=.18, dark='#0a1230')


@job
def skyjet_sky():
    """From the bright air over the sea (below) up to the edge of space."""
    w, h = 480, 1700
    u, v, _, _ = grid(h, w)
    a = ramp(v, [(0, '#01030c'), (.14, '#030a22'), (.28, '#07205a'), (.42, '#0d3f96'), (.58, '#1a68cc'), (.74, '#3f95ea'), (.86, '#7cc0f6'), (.94, '#bfe3fb'), (1, '#f0f8ff')])
    a += (np.exp(-(((u - .78) / .42) ** 2 + ((v - .90) / .055) ** 2)) * .34)[..., None] * hexa('#fff2c8')
    veil = np.clip(fbm(h, w, 2, 40, 6, 12, .58) * 1.7 - .25, 0, 1) * np.exp(-((v - .72) / .16) ** 2)          # feathers of ice
    veil = cv2.GaussianBlur(veil, (0, 0), sigmaX=9, sigmaY=.8)
    a = a + (1 - a) * (veil * .5)[..., None]
    put_stars(a, 260, 8, .5, .36)
    save('skyjet/sky', dither(a), 80)


@job
def skyjet_hills():
    save('skyjet/hills', arr('hills-day', 'pr-hills'), 80, 92)


@job
def skyjet_airfield():
    a = arr('airfield', 'pr-places2')
    h, w = a.shape[:2]
    u, v, _, _ = grid(h, w)
    save('skyjet/airfield', cut(a, (0, 0, w, h)), 82)


@job
def skyjet_runway():
    """A piece of the runway seen from its side: grass, kerb, asphalt with its dashes, lamps. It fits itself."""
    w, h = 640, 190
    u, v, x, y = grid(h, w)
    grain = fbm(h, w, 40, 24, 4, 3) * .05 + np.random.RandomState(1).uniform(-.022, .022, (h, w))
    a = ramp(v, [(0, '#6f757f'), (.35, '#565b66'), (1, '#3c404b')]) * (1 + grain[..., None] * 1.4)
    tar = np.exp(-(((u * 4) % 1 - .5) / .012) ** 2) * .10                       # joints of the slabs
    a *= (1 - tar)[..., None]
    for k in range(5):                                                          # rubber of many landings
        a *= (1 - .10 * np.clip(fbm(h, w, 4, 30, 4, 60 + k) + .2, 0, 1) * np.exp(-((v - .46 - .03 * k) / .05) ** 2))[..., None]
    skew = (v - .5) * .30
    dash = step(.27 - np.abs(((u * 2 + skew) % 1) - .5), 0, .012) * step(.050 - np.abs(v - .52), 0, .012)
    edge = step(.016 - np.abs(v - .125), 0, .01)
    near = step(.026 - np.abs(v - .93), 0, .012)
    wear = .82 + .18 * np.clip(fbm(h, w, 30, 14, 4, 9) * 2 + .6, 0, 1)
    a = a * (1 - dash[..., None]) + hexa('#f4f6f8') * (dash * wear)[..., None]
    a = a * (1 - edge[..., None]) + hexa('#e9edf2') * (edge * wear)[..., None]
    a = a * (1 - near[..., None]) + hexa('#ffd23c') * (near * wear)[..., None]
    g = v < .07
    grass = ramp(np.clip(.5 + fbm(h, w, 60, 12, 4, 31), 0, 1), [(0, '#5d8c36'), (1, '#9cc460')])
    a = np.where(g[..., None], grass, a)
    for i in range(4):                                                          # lamps along the edge
        cx, cy = (i + .5) * w / 4, h * .075
        d = np.hypot(x - cx, y - cy)
        a = a + (np.exp(-(d / 9.) ** 2) * .8)[..., None] * hexa('#ffe9a8') + (np.exp(-(d / 2.6) ** 2))[..., None]
    save('skyjet/runway', np.clip(a, 0, 1), 82)


@job
def skyjet_jet():
    save('skyjet/stand', arr('jet-stand', 'pr-jet'), 86)
    save('skyjet/jet', sheet([arr(f'jet-{i:02d}', 'pr-jet') for i in range(16)], 4), 84)


DAY_CLOUDS = ((5, 480, 220), (17, 420, 220), (29, 520, 200), (41, 380, 190))


def one_cloud(folder, i, seed, w, h, light, dark, rim, q=76):
    save(f'{folder}/cloud{i}', puff(w, h, seed, light, dark, rim), q, 88)


for _i, (_s, _w, _h) in enumerate(DAY_CLOUDS):
    JOBS[f'skyjet_cloud{_i}'] = lambda i=_i, s=_s, w=_w, h=_h: one_cloud('skyjet', i, s, w, h, '#ffffff', '#8fb0d8', '#fff4d8')


def bank(folder, name, w, h, seeds, light, dark, rim, foot, rows=3, mirror=True):
    """A sea of clouds that fits itself left and right: many clouds of vapour behind one another over a floor of light."""
    pics = []
    for s in seeds:
        c = puff(330, 170, s, light, dark, rim, lumps=26)
        pics += [c, c[:, ::-1]] if mirror else [c]
    a = np.zeros((h, w, 4), np.float32)
    r = np.random.RandomState(4)
    _, v, _, _ = grid(h, w)
    k = 0
    for row in range(rows):
        t = (row + .6) / rows
        floor = np.dstack([ramp(np.clip((v - t * .62) / .5, 0, 1), foot), step(v, t * .62 + .10, t * .62 + .30) * .96])
        over(a, floor.astype(np.float32))
        n = 9 - 2 * row
        for i in range(n):
            c = pics[k % len(pics)]
            k += 1
            f = (.55 + .30 * t) * r.uniform(.85, 1.2)
            c = small(c, c.shape[1] * f)
            x, y = (i + r.uniform(-.2, .2)) * w / n, t * h * .62 - c.shape[0] * .42 + r.uniform(-.03, .03) * h
            for off in (-w, 0, w):
                over(a, c, x + off - c.shape[1] / 2, y)
    save(f'{folder}/{name}', a, 74, 88)


@job
def skyjet_bank():
    bank('skyjet', 'bank', 1040, 300, (101, 113, 127, 131), '#ffffff', '#86a9d6', '#fff2d2', [(0, '#dcebfa'), (1, '#9fc0e6')])


@job
def skyjet_earth():
    """The round edge of the earth from high above, its air shining blue."""
    w, h = 900, 250
    u, v, x, y = grid(h, w)
    R = 1500.
    d = np.hypot(x - w / 2, y - (h * .30 + R)) - R                              # above 0: space
    land_ = fbm(h, w, 6, 4, 6, 15) * .6 + fbm(h, w, 14, 10, 4, 25) * .4
    c = np.clip(fbm(h, w, 7, 10, 6, 44, .6) * 1.6 + .10, 0, 1)
    c = cv2.GaussianBlur(c, (0, 0), sigmaX=4, sigmaY=.7)
    g = ramp(np.clip(land_ * 2.4 + .36, 0, 1), [(0, '#0c3f8a'), (.48, '#1560b8'), (.55, '#5f9a5a'), (1, '#b99a62')])
    g = g + (1 - g) * (c * .85)[..., None]
    g = g * (.35 + .65 * step(-d, 0, 120))[..., None]
    air = np.exp(-np.clip(-d, 0, 1e4) / 34)
    g = g * (1 - .8 * air)[..., None] + hexa('#6ac6ff') * (air * .8)[..., None]
    halo = np.exp(-np.clip(d, 0, 1e4) / 13) * .95 + np.exp(-np.clip(d, 0, 1e4) / 40) * .25
    inside = np.clip(.5 - d, 0, 1)
    col = g * inside[..., None] + ramp(np.clip(d / 50, 0, 1), [(0, '#c8f0ff'), (.3, '#4aa8ff'), (1, '#1c50c8')]) * (1 - inside)[..., None]
    save('skyjet/earth', np.dstack([np.clip(col, 0, 1), np.clip(inside + halo * (1 - inside), 0, 1)]), 76, 88)


# ---------------------------------------------------------------- Night Racer
@job
def nightracer_logo():
    logo('nightracer', 'NIGHT RACER', fill='pink', rim='neon', shear=.20, dark='#12051f', w=460)


@job
def nightracer_sky():
    w, h = 560, 420
    u, v, _, _ = grid(h, w)
    a = ramp(v, [(0, '#050418'), (.34, '#120a38'), (.62, '#341560'), (.82, '#7a2486'), (.94, '#e0489a'), (1, '#ff8a9a')])
    for seed, c, k, at, wide in ((3, '#2a6cff', .28, .30, .22), (9, '#c02fb0', .34, .52, .20)):
        m = np.clip(fbm(h, w, 4, 6, 6, seed, .58) * 1.2 + .05, 0, 1) ** 1.3 * np.exp(-((v - at) / wide) ** 2)
        a += m[..., None] * hexa(c) * k
    put_stars(a, 190, 5, .55, .72)
    save('nightracer/sky', dither(a), 78)


@job
def nightracer_city():
    a = arr('nightcity', 'pr-places2')
    h, w = a.shape[:2]
    u, v, _, _ = grid(h, w)
    haze = step(v, .45, 1.) * .55                                               # the air of the town glows at its feet
    a[..., :3] = a[..., :3] * (1 - haze[..., None]) + hexa('#c23a98') * haze[..., None]
    a[..., 3] *= step(u, 0, .05) * step(1 - u, 0, .05)
    save('nightracer/city', a, 76, 88)


def road(w, h, shift, blur=1, high=2.46, across=4.2, period=12., wide=5.55):
    """The road up to the horizon (the upper edge), `across` metres to both sides of the middle at the lower edge; `shift` = how far we are
    within one dash and gap (0..1)."""
    out = 0
    for b in range(blur):
        X, Y = np.meshgrid((np.arange(w) + .5) / w * 2 - 1, (np.arange(h) + .5) / h)
        s = Y                                                                   # 1 at the lower edge
        gx = X * across / s
        z = high / s * 2.2 + (shift + b / blur / 12) * period
        t = (z / period) % 1
        far = np.clip(1 - s * 3.2, 0, 1)
        # grain of the asphalt that comes round with the period
        n = 256
        g = fbm(n, n, 64, 64, 3, 7) * .62 + fbm(n, n, 12, 12, 2, 9) * .16
        g = np.r_[g[:n // 2], g[:n // 2][::-1]]
        tex = cv2.remap(g, ((gx * 21) % (n - 1)).astype(np.float32), (t * (n - 1)).astype(np.float32), cv2.INTER_LINEAR)
        a = ramp(np.clip(.5 + tex * .9 * (1 - far), 0, 1), [(0, '#15122a'), (.5, '#221d40'), (1, '#38305e')])
        # the glow of the town on the wet road
        for cx, c, k, q in ((-.16, '#ff3fa8', .60, .05), (.07, '#25e2ff', .46, .035), (.20, '#ffb23a', .46, .04), (-.34, '#25b8ff', .36, .05), (.42, '#c04aff', .42, .06), (0, '#ff6ac0', .40, .30)):
            wob = .012 * np.sin(Y * 90 + cx * 40)
            lit = np.exp(-((X - cx * (1 - .25 * s) + wob) / (q * (1 + .8 * s))) ** 2) * np.exp(-s / .34)
            a = a + (lit * k * (.72 + .28 * np.clip(.5 + tex * 2, 0, 1)))[..., None] * hexa(c)
        soft = np.maximum(.010, .018 / s)
        line = lambda x0, hw: step(hw + soft - np.abs(gx - x0), 0, 2 * soft)
        dash = step(.17 - np.abs(t - .25), 0, .02 + .05 * far)
        for x0 in (-1.85, 1.85):
            k = line(x0, .075) * (dash * (1 - far) + .42 * far)
            a = a * (1 - k[..., None]) + hexa('#f2f4ff') * k[..., None]
        for sd, c in ((-1, '#21e4ff'), (1, '#ff33a6')):
            x0 = sd * wide
            k = line(x0, .11)
            hal = np.exp(-np.abs(gx - x0) / .55) * .55
            a = a + hal[..., None] * hexa(c)
            a = a * (1 - k[..., None]) + (hexa(c) * .45 + .55) * k[..., None]
        # beyond the kerbs: dark ground with a grid of light
        off = step(np.abs(gx) - wide, .1, .3)
        gl = np.maximum(step(.05 + soft - np.abs(((np.abs(gx) - wide) % 3.0) - 1.5), 0, 2 * soft), step(.035 + .03 * far - np.abs(t - .5), 0, .02) * (1 - far)) * .55
        ground = ramp(np.clip(s * 1.3, 0, 1), [(0, '#3a1460'), (.25, '#1c0b3c'), (1, '#0c061e')]) + gl[..., None] * hexa('#8a2fd0')
        a = a * (1 - off[..., None]) + ground * off[..., None]
        hz = np.exp(-s / .055)
        a = a * (1 - .8 * hz[..., None]) + hexa('#e0509e') * (.8 * hz)[..., None]
        out = out + np.clip(a, 0, 1)
    return (out / blur).astype(np.float32)


@job
def premium_soft():
    """A soft shadow on the ground, and a soft streak that is strongest at its right end (trails)."""
    u, v, _, _ = grid(64, 256)
    d = np.hypot((u - .5) * 2, (v - .5) * 2)
    save('premium/shade', np.dstack([np.zeros((64, 256, 3), np.float32), np.clip(1 - d, 0, 1) ** 1.1 * .9]), 60, 80)
    u, v, _, _ = grid(40, 320)
    a = np.exp(-((v - .5) / .17) ** 2) * u ** 1.4 * np.clip((1 - u) / .03, 0, 1)
    save('premium/trail', np.dstack([np.ones((40, 320, 3), np.float32), a * .9]), 60, 80)


def shard(pic, pts, size=96):
    """A piece broken out of a picture: the corners `pts` are parts of its width and height; burnt at its rim."""
    h, w = pic.shape[:2]
    P = np.array(pts) * (w, h)
    x0, y0 = np.floor(P.min(0)).astype(int)
    x1, y1 = np.ceil(P.max(0)).astype(int)
    m = np.zeros((h, w), np.uint8)
    cv2.fillPoly(m, [np.round(P * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    k = pic[y0:y1, x0:x1].copy()
    a = k[..., 3] * (m[y0:y1, x0:x1] / 255.)
    near = cv2.distanceTransform((a > .5).astype(np.uint8), cv2.DIST_L2, 5)
    k[..., :3] *= (.35 + .65 * np.clip(near / (.10 * max(x1 - x0, y1 - y0)), 0, 1))[..., None]
    k[..., 3] = a
    n = max(x1 - x0, y1 - y0)
    out = np.zeros((n, n, 4), np.float32)
    oy, ox = (n - (y1 - y0)) // 2, (n - (x1 - x0)) // 2
    out[oy:oy + (y1 - y0), ox:ox + (x1 - x0)] = k
    return small(out, size, size)


@job
def crash_bits():
    """Pieces of the jet, the car and the ship for their explosions."""
    jet = arr('jet-00', 'pr-jet')
    save('skyjet/bits', sheet([shard(jet, p) for p in (
        [(.05, .10), (.26, .30), (.22, .56), (.06, .50)],
        [(.62, .26), (.84, .24), (.995, .40), (.70, .56)],
        [(.34, .40), (.60, .36), (.52, .80), (.30, .74)],
        [(.02, .50), (.20, .52), (.18, .86), (.03, .84)])], 4), 80)
    car = arr('car-00', 'pr-car2')
    save('nightracer/bits', sheet([shard(car, p) for p in (
        [(.00, .02), (.52, .02), (.50, .20), (.02, .24)],
        [(.04, .46), (.34, .44), (.30, .74), (.06, .72)],
        [(.04, .72), (.28, .72), (.28, .99), (.06, .99)],
        [(.55, .46), (.95, .46), (.92, .80), (.60, .84)])], 4), 80)
    ship = arr('airship-00', 'pr-ship')
    save('airship/bits', sheet([shard(ship, p) for p in (
        [(.11, .02), (.32, .06), (.28, .32), (.13, .30)],
        [(.44, .20), (.70, .16), (.72, .44), (.48, .52)],
        [(.42, .72), (.76, .70), (.74, .98), (.44, .98)],
        [(.70, .24), (.98, .44), (.80, .66), (.68, .60)])], 4), 80)


@job
def premium_wind():
    """Streaks of air rushing by from right to left; fits itself left and right."""
    w, h, r = 760, 300, np.random.default_rng(5)
    a = np.zeros((h, w * 2), np.float32)
    for i in range(46):
        long = r.uniform(70, 330)
        x, y, k, thick = r.uniform(0, w), r.uniform(4, h - 4), r.uniform(.18, .75) * (1.1 - long / 520), r.uniform(.45, 1.0)
        X = np.arange(w * 2)
        u = (X - x) / long
        along = np.where((u > 0) & (u < 1), np.clip(u / .12, 0, 1) * np.clip(1 - u, 0, 1) ** 1.3, 0)
        a += k * along[None] * np.exp(-((np.arange(h)[:, None] - y) / thick) ** 2)
    a = np.clip(a[:, :w] + a[:, w:], 0, 1)
    save('premium/wind', np.dstack([np.full((h, w, 3), (.96, .985, 1.), np.float32), a]), 70, 80)


@job
def nightracer_road():
    save('nightracer/road', road(960, 400, 0), 80)
    save('nightracer/run', sheet([road(480, 200, i / 12, 3) for i in range(12)], 3), 66)


@job
def nightracer_car():
    pics = [arr(f'car-{i:02d}', 'pr-car2') for i in range(12)]
    save('nightracer/car', sheet(pics, 4), 84)


@job
def nightracer_things():
    for n, f in (('arch', 'pr-places2'), ('gantry', 'pr-places2'), ('lamp', 'pr-things2'), ('pylon', 'pr-things2'), ('dial', 'pr-things2'), ('needle', 'pr-things2')):
        save('nightracer/' + n, arr(n, f), 82)


@job
def nightracer_lit():
    """A red start lamp that is on."""
    n = 120
    u, v, _, _ = grid(n, n)
    d = np.hypot(u * 2 - 1, v * 2 - 1)
    core = step(.36 - d, 0, .05)
    al = np.clip(core + np.clip(1 - d, 0, 1) ** 2.2 * .75, 0, 1)
    c = ramp(np.clip(d / .9, 0, 1), [(0, '#ffe0d0'), (.22, '#ff6a50'), (.42, '#ff1a28'), (1, '#ff0030')])
    save('nightracer/lit', np.dstack([c, al]), 80)


# ---------------------------------------------------------------- Airship
@job
def airship_logo():
    logo('airship', 'AIRSHIP', fill='gold', rim='copper', dark='#2a0c06', spacing=.02)


@job
def airship_sky():
    """From the golden evening over the old town (below) up into a dark night with a storm."""
    w, h = 480, 1400
    u, v, _, _ = grid(h, w)
    a = ramp(v, [(0, '#06061a'), (.20, '#0e0d30'), (.40, '#241a52'), (.56, '#4a2a6e'), (.70, '#8a4378'), (.80, '#cf6a6c'), (.88, '#f59a62'), (.95, '#ffc77a'), (1, '#ffe2a4')])
    a += (np.exp(-(((u - .74) / .34) ** 2 + ((v - .90) / .06) ** 2)) * .55)[..., None] * hexa('#ffdf9a')
    veil = np.clip(fbm(h, w, 2, 34, 6, 31, .57) * 1.7 - .22, 0, 1) * np.exp(-((v - .78) / .12) ** 2)
    veil = cv2.GaussianBlur(veil, (0, 0), sigmaX=8, sigmaY=.9)
    a = a * (1 - .5 * veil[..., None]) + hexa('#ff9a8a') * (veil * .5)[..., None]
    m = np.clip(fbm(h, w, 3, 9, 6, 5, .58) * 1.2, 0, 1) * np.exp(-((v - .22) / .2) ** 2)
    a += m[..., None] * hexa('#3a4ac0') * .35
    put_stars(a, 260, 9, .5, .5)
    save('airship/sky', dither(a), 80)


@job
def airship_town():
    for n, hz, k0 in (('far', '#ffb58a', .30), ('near', '#a04a5a', .06)):
        a = arr('oldcity-' + n, 'pr-places2')
        h, w = a.shape[:2]
        _, v, _, _ = grid(h, w)
        k = k0 + .42 * step(v, .35, 1.) * (1 if n == 'far' else .8)
        a[..., :3] = a[..., :3] * (1 - k[..., None]) + hexa(hz) * k[..., None]
        save('airship/' + n, a, 78, 90)


@job
def airship_ship():
    save('airship/ship', sheet([arr(f'airship-{i:02d}', 'pr-ship') for i in range(12)], 3), 82)


@job
def airship_things():
    save('airship/mast', arr('mast', 'pr-places2'), 82)
    save('airship/balloon', arr('balloon', 'pr-things2'), 84)
    save('airship/birds', sheet([arr(f'bird-{i}', 'pr-things2') for i in range(8)], 8), 82)


for _i, (_s, _w, _h) in enumerate(((7, 480, 220), (19, 420, 220))):
    JOBS[f'airship_cloud{_i}'] = lambda i=_i, s=_s, w=_w, h=_h: one_cloud('airship', i, s, w, h, '#ffe6bc', '#8a5a86', '#ffb27a')
for _i, (_s, _w, _h) in enumerate(((53, 520, 240), (67, 460, 230))):
    JOBS[f'airship_storm{_i}'] = lambda i=_i, s=_s, w=_w, h=_h: save(f'airship/storm{i}', puff(w, h, s, '#7f88b8', '#15142e', '#9fb0ff', sun=(.3, 1.)), 74, 88)


def bolt(w, h, seed, forks=5):
    """A lightning, from the upper edge to the middle of the lower one."""
    r = np.random.RandomState(seed)
    core = np.zeros((h, w), np.float32)

    def way(a, b, rough_, k, depth=0):
        pts = [np.array(a, float), np.array(b, float)]
        for _ in range(7):
            new = [pts[0]]
            for p, q in zip(pts, pts[1:]):
                d = q - p
                mid = (p + q) / 2 + np.array([-d[1], d[0]]) * r.uniform(-rough_, rough_)
                new += [mid, q]
            pts = new
        P = (np.array(pts) * 16).astype(np.int32)
        for i in range(len(P) - 1):
            cv2.line(core, tuple(P[i].tolist()), tuple(P[i + 1].tolist()), k * (1 - .5 * i / len(P) * (depth > 0)), max(1, int(round(3.4 * k))), cv2.LINE_AA, 4)
        return pts
    main = way((w * r.uniform(.35, .65), 0), (w / 2, h - 4), .34, 1.)
    for i in range(forks):
        p = main[int(len(main) * r.uniform(.12, .78))]
        way(p, p + np.array([r.choice((-1, 1)) * w * r.uniform(.16, .36), h * r.uniform(.16, .36)]), .30, r.uniform(.3, .55), 1)
    glow_ = cv2.GaussianBlur(core, (0, 0), 7) * 2.6 + cv2.GaussianBlur(core, (0, 0), 20) * 3.0
    al = np.clip(core * 1.2 + glow_ * .55, 0, 1)
    c = ramp(np.clip(core * 1.2 + glow_ * .30, 0, 1), [(0, '#5a5aff'), (.35, '#9fb4ff'), (.75, '#ffffff'), (1, '#ffffff')])
    return np.dstack([c, al])


@job
def airship_bolts():
    for i, s in enumerate((3, 14)):
        save(f'airship/bolt{i}', bolt(300, 420, s), 76, 86)


# ---------------------------------------------------------------- Cosmonaut
@job
def cosmonaut_logo():
    logo('cosmonaut', 'COSMONAUT', fill='violet', rim='silver', dark='#0e0626', w=460)


@job
def cosmonaut_sky():
    """A band of stars and coloured gas through the whole sky; it fits itself above and below."""
    w, h = 480, 960
    u, v, _, _ = grid(h, w)
    a = np.zeros((h, w, 3), np.float32) + hexa('#04040f')
    nz = lambda cx, cy, o, s, g=.56: fbm(w, h, cy, cx, o, s, g).T                # goes round above and below
    band = np.exp(-((u - .5 - .22 * np.sin(2 * np.pi * v) - .05 * nz(2, 4, 3, 2)) / .26) ** 2)
    for seed, c, k in ((1, '#3a2bd0', .85), (2, '#0f8fd0', .55), (3, '#c02fc0', .55), (4, '#ff7a5a', .30)):
        m = np.clip(nz(4, 7, 6, seed * 11) * 1.35 + .12, 0, 1) ** 1.25
        a += (m * band)[..., None] * hexa(c) * k
    dust = np.clip(nz(6, 10, 6, 77, .6) * 1.6 - .1, 0, 1) * band
    a *= (1 - .62 * dust)[..., None]
    fine = np.random.RandomState(3).uniform(0, 1, (h, w)) ** 260 * band * .9
    a += cv2.GaussianBlur(fine, (0, 0), .55)[..., None] * 2.2
    put_stars(a, 330, 12, .48, 1., True)
    save('cosmonaut/sky', dither(a), 78)


@job
def cosmonaut_earth():
    def tex(lon, lat):
        h, w = 600, 1200
        n = fbm(h, w, 4, 3, 7, 23, .55)
        hi = fbm(h, w, 12, 8, 5, 29)
        land_ = step(n + hi * .25, .03, .10)
        y = np.abs(np.linspace(1, -1, h))[:, None] * np.ones((1, w))
        sea = ramp(np.clip(.5 + n * 1.3, 0, 1), [(0, '#06225e'), (1, '#1a6cc8')])
        soil = ramp(np.clip(.5 + hi * 1.1 - .3 * (y - .3), 0, 1), [(0, '#2d6a2c'), (.45, '#6a9a48'), (.75, '#c8a86a'), (1, '#a47a4a')])
        c = sea * (1 - land_[..., None]) + soil * land_[..., None]
        ice = step(y + n * .2, .80, .90)
        c = c * (1 - ice[..., None]) + ice[..., None] * .95
        cl = np.clip(fbm(h, w, 7, 9, 7, 51, .6) * 2.0 - .02, 0, 1)
        cl = np.clip(cl + .3 * np.clip(fbm(h, w, 20, 18, 4, 61) * 2, 0, 1) * cl, 0, 1)
        c = c + (1 - c) * (cl * .92)[..., None]
        return on_ball(c.astype(np.float32), lon + 1.1, lat + .25)
    save('cosmonaut/earth', planet(460, tex, light=(-.72, .30, .60), air='#5ab4ff', night=.04, room=.10), 82, 90)


@job
def cosmonaut_ground():
    a = arr('moonland', 'pr-places3')
    save('cosmonaut/ground', a, 80, 90)


@job
def cosmonaut_man():
    save('cosmonaut/stand', arr('astro-stand', 'pr-astro'), 86)
    save('cosmonaut/man', sheet([arr(f'astro-{i:02d}', 'pr-astro') for i in range(16)], 8), 84)


@job
def cosmonaut_things():
    for n in ('station', 'satellite', 'rock0', 'rock1'):
        save('cosmonaut/' + n, arr(n, 'pr-things2'), 82)


# ---------------------------------------------------------------- Big Catch
@job
def bigcatch_logo():
    logo('bigcatch', 'BIG CATCH', fill='cyan', rim='silver', dark='#04202c', shear=.06)


@job
def bigcatch_sky():
    """The evening over the sea, down to the horizon."""
    w, h = 560, 360
    u, v, _, _ = grid(h, w)
    a = ramp(v, [(0, '#3a3a86'), (.30, '#8a4f9a'), (.55, '#e0708a'), (.78, '#ffa86a'), (1, '#ffe09a')])
    sx, sy = .30, .80
    d = np.hypot((u - sx) * w / h, v - sy)
    a += (np.exp(-(d / .42) ** 2) * .5)[..., None] * hexa('#ffd28a') + (step(.095 - d, 0, .012))[..., None] * hexa('#fff6d8')
    veil = np.clip(fbm(h, w, 3, 14, 6, 8, .57) * 1.9 - .15, 0, 1) * np.exp(-((v - .45) / .28) ** 2)
    veil = cv2.GaussianBlur(veil, (0, 0), sigmaX=6, sigmaY=1.)
    a = a * (1 - .55 * veil[..., None]) + hexa('#ff8f9a') * (veil * .55)[..., None]
    save('bigcatch/sky', dither(a), 80)


@job
def bigcatch_waves():
    """Rows of waves in the evening light; each fits itself left and right. 0 = far away, 2 = near."""
    for i, (h, cells, amp, top, low, lit) in enumerate(((46, 16, .16, '#e88a7a', '#7a4f8a', '#ffe6a8'), (64, 9, .20, '#4f8f9f', '#1f5f80', '#ffe0a0'), (96, 6, .20, '#2f9aa6', '#0d6a84', '#e8fff0'))):
        w = 900
        u, v, x, y = grid(h, w)
        crest = .24 - amp * (np.abs(np.sin(np.pi * cells * u + .6 * np.sin(2 * np.pi * 3 * u))) ** 1.6 * .8 + .2 * np.sin(2 * np.pi * (cells * 2 + 1) * u))
        d = v - crest
        al = step(d, 0, 1.6 / h) * (1 - step(v, (.62, .55, .38)[i], 1.))                # its foot melts into the water below
        n = fbm(h, w, cells * 4, 10, 4, 20 + i)
        c = ramp(np.clip(d * 1.25 + n * .18, 0, 1), [(0, top), (1, low)])
        c = c + (np.exp(-np.clip(d, 0, 1) / .05) * .75)[..., None] * hexa(lit)
        c = c + (np.clip(n * 3 - .9, 0, 1) * (.5 - .3 * v))[..., None] * hexa(lit)
        save(f'bigcatch/wave{i}', np.dstack([np.clip(c, 0, 1), al]), 78, 90)


@job
def bigcatch_deep():
    """The water from its surface (above) down into the dark."""
    w, h = 300, 1500
    u, v, _, _ = grid(h, w)
    a = ramp(v, [(0, '#3fd0c8'), (.06, '#1fb0c0'), (.20, '#0e84ac'), (.40, '#0a5590'), (.60, '#07306a'), (.80, '#041a42'), (1, '#020a20')])
    a += (fbm(h, w, 2, 9, 5, 3) * .05 * (1 - v))[..., None] * hexa('#9ff0ff')
    save('bigcatch/deep', dither(a), 76)


@job
def bigcatch_under():
    """The surface seen from below: a dancing net of light. It fits itself."""
    w, h = 900, 120
    u, v, x, y = grid(h, w)
    z = 1 / (1.12 - v)
    n = np.zeros((h, w), np.float32)
    for k, (cx, s) in enumerate(((10, 3), (17, 5), (28, 9))):
        g = fbm(64, w, cx, 6, 2, s)
        line_ = np.clip(1 - np.abs(cv2.remap(g, x, (np.clip(z / 9., 0, 1) * 63).astype(np.float32), cv2.INTER_LINEAR)) * 5, 0, 1)
        n += line_ ** 3 * (.8, .6, .4)[k]
    c = ramp(np.clip(1 - v + n * .4, 0, 1), [(0, '#2fc4c8'), (.5, '#8af0e6'), (1, '#f4fff4')])
    al = (1 - v) ** 1.25 * .85 + n * (1 - v) * .7
    save('bigcatch/under', np.dstack([c, np.clip(al, 0, 1)]), 74, 84)


@job
def bigcatch_bubbles():
    """Bubbles on their way up; the picture fits itself above and below."""
    w, h = 412, 560
    a = np.zeros((h, w, 4), np.float32)
    r = np.random.RandomState(6)
    for _ in range(44):
        R = 2.2 + 5.5 * r.uniform() ** 2.4
        q = int(R * 1.3) + 2
        yy, xx = np.mgrid[-q:q + 1, -q:q + 1].astype(np.float32)
        d = np.hypot(xx, yy) / R
        al = np.clip((1 - d) * R + .5, 0, 1) * (.14 + .75 * np.clip(d, 0, 1) ** 5)
        sp = np.exp(-(np.hypot(xx + R * .38, yy + R * .42) / (R * .24)) ** 2)
        p = np.dstack([np.ones_like(d) * .82, np.ones_like(d), np.ones_like(d), np.clip(al + sp, 0, 1)]).astype(np.float32)
        x, y, k = r.uniform(q, w - q), r.uniform(0, h), r.uniform(.45, 1)
        for off in (-h, 0, h):
            over(a, p, x - q, y - q + off, k)
    save('bigcatch/bubbles', a, 74, 84)


@job
def bigcatch_fish():
    save('bigcatch/fish', sheet([arr(f'bass-{i:02d}', 'pr-fish') for i in range(12)], 4), 84)
    save('bigcatch/free', sheet([arr(f'free-{i:02d}', 'pr-free') for i in range(12)], 4), 82)
    save('bigcatch/lure', arr('lure', 'pr-free'), 84)


@job
def bigcatch_things():
    for n in ('boat', 'whale', 'shoal'):
        save('bigcatch/' + n, arr(n, 'pr-things2'), 82)
    save('bigcatch/jelly', sheet([arr(f'jelly-{i}', 'pr-things2') for i in range(8)], 8), 80)



# ---------------------------------------------------------------- Goal Rush
@job
def premium_comet():
    """The fire round a flying ball (comet.py): its window is 260 x 560, the ball in it has its middle at 130, 104 and a radius of 66."""
    save('premium/comet', sheet([small(arr(f'comet-{i:02d}', 'pr-arena'), 208) for i in range(12)], 6), 72, 70)


@job
def goalrush_logo():
    logo('goalrush', 'GOAL RUSH', fill='green')


@job
def goalrush_pitch():
    """The stadium as it stands, and a round of it rushing by in 12 pictures (arena.py)."""
    from arena import Tunnel
    save('goalrush/still', Tunnel(880, 932, .40, 4.5, .72, up=2).see(0), 72)
    t = Tunnel(440, 466, .40, 4.5, .72)
    save('goalrush/run', sheet([t.see(i, .62) for i in range(12)], 4)[..., :3], 50)


@job
def goalrush_ball():
    save('goalrush/ball', sheet([small(graded(arr(f'ball/{i:02d}', 'ph-gr'), 1.22), 196) for i in range(0, 16)], 4), 80, 88)

@job
def goalrush_goal():
    """The goal that the ball flies into: renders of Penalty Hero's stadium with our boards (scripts/art/penalty: scene.py, PH_BOARD='GOAL RUSH').
    Its horizon lies at .2677 of its width; it fades out at its rim, so that it can grow over the other stadium."""
    far, pitch, goal, net = (arr(f'scene/{n}', 'ph-gr') for n in ('far', 'pitch', 'goal', 'net-rest'))
    H, W = far.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32) / W
    far = cv2.GaussianBlur(far, (0, 0), 1.5)
    far = graded(far, 1.35, 1.2, 1.05)[..., :3]
    far = far + cv2.GaussianBlur(np.clip(far - .55, 0, 1), (0, 0), 14) * .5
    pitch[..., :3] = np.clip(pitch[..., :3] * 2., 0, 1) ** .92
    pitch = graded(pitch, .96, 1.12, 1.06)
    pool = np.exp(-((xx - .5) / .55) ** 2 - ((yy - .78) / .34) ** 2)[..., None]
    pitch[..., :3] = np.clip(pitch[..., :3] * (.72 + .48 * pool), 0, 1)
    goal[..., :3] = np.clip(goal[..., :3] * 1.42, 0, 1)
    lay = lambda a, b: a * (1 - b[..., 3:]) + b[..., :3] * b[..., 3:]
    at = lambda x, y, z: (.5 + x * 2.7541 / (24 + y), .2677 + (3 - z) * 2.7541 / (24 + y))
    (x0, y0), (x1, y1) = at(-3.66, 1, 2.44), at(3.66, 1, 0)
    inside = cv2.GaussianBlur(((xx > x0) & (xx < x1) & (yy > y0) & (yy < y1)).astype(np.float32), (0, 0), 7)[..., None]
    a = lay(lay(lay(far, pitch) * (1 - .30 * inside), net), goal)
    rim = step(yy, .02, .16) * step(xx, 0, .045) * step(1 - xx, 0, .045)
    a = np.dstack([np.clip(a, 0, 1), rim]).astype(np.float32)
    save('goalrush/goal', small(a[:round(.92 * W)], 860), 66, 80)


# ---------------------------------------------------------------- Cricket X
@job
def cricketx_logo():
    logo('cricketx', 'CRICKET X', fill='cyan', rim='gold', dark='#06163c', shear=.10)


@job
def cricketx_ground():
    """The ground from the bowler's end (arena.py: Bowl). Above the stand it is clear: the sky lies behind it. Its horizon lies .548 down, and
    at 9 m, where the batsman stands, it is 6.7 m wide (a phone shows the 4.1 in its middle, a wide screen all of it)."""
    from arena import Bowl
    b = Bowl(1640, 900, .548, 1.35, 2.2 * 1000 / 1640)
    a = b.a.copy()
    lum = np.clip(b.glow, 0, 1)
    k = lum.max(-1)
    c = a[..., :3] * a[..., 3:] + lum * 1.
    al = np.clip(a[..., 3] + k * (1 - a[..., 3]), 0, 1)
    out = np.dstack([np.clip(c / np.maximum(al, 1e-3)[..., None], 0, 1), al]).astype(np.float32)
    y = (np.arange(900) + .5) / 900
    out[..., 3] *= step(y, .02, .12)[:, None]
    save('cricketx/ground', out, 72, 80)


@job
def cricketx_man():
    idle = [small(graded(arr(f'idle-{i}', 'ph-bat'), 1.16, 1.16, 1.08), 262) for i in range(6)]
    save('cricketx/idle', sheet(idle, 6), 82)
    swing = [small(graded(arr(f'swing-{i:02d}', 'ph-bat'), 1.16, 1.16, 1.08), 286) for i in range(14)]
    save('cricketx/swing', sheet(swing, 7), 80)
    save('cricketx/stumps', graded(arr('stumps', 'ph-bat'), 1.15, 1.2, 1.05), 84)


@job
def cricketx_ball():
    save('cricketx/ball', sheet([small(arr(f'cball-{i:02d}', 'pr-cricket'), 184) for i in range(12)], 4), 82, 88)


@job
def cricketx_sky():
    """From the light over the ground (below) up into a clear night with stars. 3.6 times as high as the stage."""
    w, h = 480, 1700
    u, v, _, _ = grid(h, w)
    a = ramp(v, [(0, '#02030d'), (.22, '#04071c'), (.45, '#071138'), (.65, '#0b1f62'), (.80, '#12389a'), (.90, '#1f59c4'), (1, '#4c8ce6')])
    for seed, c, k, at, wide in ((1, '#3a54ff', .42, .22, .12), (2, '#00a0e0', .34, .36, .10), (3, '#8a3ad8', .40, .08, .09)):
        m = np.clip(fbm(h, w, 3, 12, 6, seed + 50, .58) * 1.1 + .05, 0, 1) ** 1.4 * np.exp(-((v - at) / wide) ** 2)
        a += m[..., None] * hexa(c) * k
    veil = np.clip(fbm(h, w, 2, 46, 5, 27, .55) * 1.5 - .15, 0, 1) * np.exp(-((v - .88) / .07) ** 2)
    a = a * (1 - .3 * veil[..., None]) + hexa('#8fb4ff') * (veil * .3)[..., None]
    put_stars(a, 430, 33, .5, .84)
    save('cricketx/sky', dither(a), 80)


@job
def cricketx_mast():
    """A floodlight mast: its lamps burn, its pole goes down into the stand."""
    from arena import lamps
    w, h = 340, 760
    a = np.zeros((h, w, 4), np.float32)
    u, v, x, y = grid(h, w)
    for s in (-1, 1):                                                          # the pole: two tubes and the struts between them
        d = np.abs(x - w / 2 - s * (7 + 9 * v))
        k = step(3.2 - d, 0, 1.2) * (y > 165)
        a = over(a, np.dstack([np.broadcast_to(hexa('#26386e'), (h, w, 3)) * (1 + .6 * step(-(x - w / 2 - s * (7 + 9 * v)), 0, 2))[..., None], k]).astype(np.float32))
    im = np.zeros((h * 2, w * 2), np.float32)
    for i in range(22):
        y0, y1 = 180 + i * 26, 180 + (i + 1) * 26
        b0, b1 = 7 + 9 * y0 / h, 7 + 9 * y1 / h
        for s in (-1, 1):
            cv2.line(im, (int((w / 2 + s * b0) * 2), int(y0 * 2)), (int((w / 2 - s * b1) * 2), int(y1 * 2)), 1., 3, cv2.LINE_AA)
    im = cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA)
    a = over(np.zeros_like(a), np.dstack([np.broadcast_to(hexa('#1a2a58'), (h, w, 3)), im]).astype(np.float32)) * 0 + over(np.dstack([np.broadcast_to(hexa('#1a2a58'), (h, w, 3)), im]).astype(np.float32), a)
    l = lamps(340, 340, 4, 6, 1.)
    over(a, l, 0, 0)
    a[..., 3] *= step(1 - v, 0, .25)
    save('cricketx/mast', a, 78, 84)


for _i, (_s, _w, _h) in enumerate(((61, 480, 210), (83, 430, 200), (97, 500, 190))):
    JOBS[f'cricketx_cloud{_i}'] = lambda i=_i, s=_s, w=_w, h=_h: one_cloud('cricketx', i, s, w, h, '#b9cdff', '#22387e', '#8fb0ff')


@job
def cricketx_plane():
    a = graded(arr('liner', 'pr-cricket'), .96, 1.05, 1.1)
    a[..., :3] = a[..., :3] * np.array([.66, .74, .98], np.float32) + np.clip(a[..., :3] - .9, 0, 1) * .8
    b = np.where(a[..., 3] > .02)
    save('cricketx/plane', a[b[0].min():b[0].max() + 1, b[1].min():b[1].max() + 1], 82)


def graded(a, light=1.05, sat=1.1, contrast=1.06):
    a = a.copy()
    g = (a[..., :3] @ np.array([.3, .59, .11], np.float32))[..., None]
    a[..., :3] = np.clip((((g + (a[..., :3] - g) * sat) - .42) * contrast + .42) * light, 0, 1)
    return a


if __name__ == '__main__':
    paint_all()
