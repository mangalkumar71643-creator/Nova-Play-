"""Height fields for the embossed gold and stone of Garuda Gold: shapes are painted as masks (in units of the 412-wide machine) and
turned into rounded relief, which lib3d.py makes into real geometry."""
import math
import numpy as np
import cv2


class Paint:
    """A mask of w x h units at `px` pixels a unit (painted at twice that)."""

    def __init__(self, w, h, px=8):
        self.w, self.h, self.px, self.s = w, h, px, px * 2
        self.a = np.zeros((int(round(h * self.s)), int(round(w * self.s))), np.uint8)

    def _p(self, pts):
        return np.int32(np.round(np.array(pts, float) * self.s * 16))

    def poly(self, pts, v=255):
        cv2.fillPoly(self.a, [self._p(pts)], v, cv2.LINE_AA, 4)
        return self

    def circle(self, x, y, r, v=255, t=-1):
        cv2.circle(self.a, tuple(int(c) for c in self._p((x, y))), int(round(r * self.s * 16)), v, t if t < 0 else max(1, int(round(t * self.s))), cv2.LINE_AA, 4)
        return self

    def line(self, pts, w, v=255, closed=False):
        cv2.polylines(self.a, [self._p(pts)], closed, v, max(1, int(round(w * self.s))), cv2.LINE_AA, 4)
        return self

    def rect(self, x0, y0, x1, y1, r=0, v=255):
        if r <= 0:
            return self.poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], v)
        pts = []
        for cx, cy, a0 in ((x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)):
            pts += [(cx + r * math.cos(math.radians(a0 + k * 9)), cy + r * math.sin(math.radians(a0 + k * 9))) for k in range(11)]
        return self.poly(pts, v)

    def taper(self, pts, w0, w1, v=255):
        """A stroke that goes from w0 to w1 wide along a smooth line."""
        p = curve(pts)
        n = len(p)
        for i, (x, y) in enumerate(p):
            self.circle(x, y, (w0 + (w1 - w0) * i / (n - 1)) / 2, v)
        return self

    def scroll(self, cx, cy, r, turns, a0, d, w0, w1, v=255):
        """A spiral that starts at angle a0 (degrees) on the circle r and winds in; d = 1 clockwise, -1 the other way. Ends in a bead."""
        n = int(60 * turns) + 2
        for i in range(n):
            t = i / (n - 1)
            a = math.radians(a0 + d * 360 * turns * t)
            q = r * (1 - t) ** 0.85 * 0.86 + r * 0.14
            self.circle(cx + q * math.cos(a), cy + q * math.sin(a), (w0 + (w1 - w0) * t) / 2, v)
        q = r * 0.14
        a = math.radians(a0 + d * 360 * turns)
        self.circle(cx + q * math.cos(a), cy + q * math.sin(a), w1 * 0.95, v)
        return self

    def leaf(self, x, y, ang, ln, wd, bend=0.0, v=255):
        """A pointed leaf from (x, y) along `ang` degrees."""
        a = math.radians(ang)
        L, R = [], []
        for i in range(25):
            t = i / 24
            b = a + bend * t
            px, py = x + ln * t * math.cos(b), y + ln * t * math.sin(b)
            w = wd / 2 * math.sin(math.pi * t ** 0.72) ** 0.9
            L.append((px - w * math.sin(b), py + w * math.cos(b)))
            R.append((px + w * math.sin(b), py - w * math.cos(b)))
        return self.poly(L + R[::-1], v)

    def mask(self):
        return cv2.resize(self.a, (int(round(self.w * self.px)), int(round(self.h * self.px))), interpolation=cv2.INTER_AREA).astype(np.float32) / 255

    def round(self, height, width):
        """Rounded relief: rises from the edge like a quarter circle over `width` units up to `height`."""
        d = cv2.distanceTransform((self.a > 127).astype(np.uint8), cv2.DIST_L2, 5) / self.s
        t = np.clip(d / width, 0, 1)
        z = np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)) * height
        return cv2.resize(z.astype(np.float32), (int(round(self.w * self.px)), int(round(self.h * self.px))), interpolation=cv2.INTER_AREA)

    def bevel(self, height, width):
        """A flat top with sloping edges `width` units wide."""
        d = cv2.distanceTransform((self.a > 127).astype(np.uint8), cv2.DIST_L2, 5) / self.s
        return cv2.resize((np.clip(d / width, 0, 1) * height).astype(np.float32), (int(round(self.w * self.px)), int(round(self.h * self.px))), interpolation=cv2.INTER_AREA)


def curve(pts, n=40):
    """A smooth line through the points (Catmull-Rom)."""
    p = np.array(pts, float)
    if len(p) == 2:
        return np.array([p[0] + (p[1] - p[0]) * t for t in np.linspace(0, 1, n)])
    q = np.vstack([p[0] * 2 - p[1], p, p[-1] * 2 - p[-2]])
    o = []
    for i in range(1, len(q) - 2):
        a, b, c, d = q[i - 1], q[i], q[i + 1], q[i + 2]
        for t in np.linspace(0, 1, n, endpoint=False):
            o.append(.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3))
    o.append(p[-1])
    return np.array(o)


def corner(P, x, y, sx, sy, s=1.0):
    """A corner ornament at the corner (x, y) of a field, growing along +sx, +sy: two scrolls, leaves between them, beads."""
    def q(a, b):
        return x + sx * a * s, y + sy * b * s

    def ang(a):
        r = math.radians(a)
        return math.degrees(math.atan2(math.sin(r) * sy, math.cos(r) * sx))
    d = 1 if sx * sy > 0 else -1
    # the stems along both sides, ending in scrolls
    P.taper([q(1.5, 1.5), q(6, 2.4), q(11, 1.8), q(15.5, 3.4)], 2.3 * s, 1.5 * s)
    P.taper([q(1.5, 1.5), q(2.4, 6), q(1.8, 11), q(3.4, 15.5)], 2.3 * s, 1.5 * s)
    for (a, b), a0, dd in (((14.2, 6.1), -62, d), ((6.1, 14.2), 152, -d)):
        cx, cy = q(a, b)
        P.scroll(cx, cy, 3.0 * s, 1.15, ang(a0), dd, 1.55 * s, 1.0 * s)
    # the palmette that points to the middle
    for a, ln, wd in ((45, 11.5, 3.6), (25, 9.0, 2.8), (65, 9.0, 2.8)):
        lx, ly = q(2.6, 2.6)
        P.leaf(lx, ly, ang(a), ln * s, wd * s)
    for a, b, r in ((1.9, 1.9, 1.9), (18.6, 2.6, 0.85), (2.6, 18.6, 0.85), (20.6, 2.2, 0.55), (2.2, 20.6, 0.55)):
        cx, cy = q(a, b)
        P.circle(cx, cy, r * s)
    return P


def meander(P, cx, cy, r, n, h, w):
    """A Greek key round a circle: n keys, h high (radially), lines w wide."""
    for i in range(n):
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        def q(u, v):
            a = a0 + (a1 - a0) * u
            return cx + (r + h * v) * math.sin(a), cy - (r + h * v) * math.cos(a)
        key = [(0, 0), (0, 1), (.74, 1), (.74, .36), (.38, .36), (.38, .66)]
        pts = []
        for (u0, v0), (u1, v1) in zip(key, key[1:]):
            pts += [q(u0 + (u1 - u0) * t, v0 + (v1 - v0) * t) for t in (0, .25, .5, .75)]
        pts.append(q(*key[-1]))
        P.line(pts, w)
        P.line([q(u, 0) for u in np.linspace(0, 1, 8)], w)
    return P
