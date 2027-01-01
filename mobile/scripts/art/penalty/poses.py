"""The movements, written down as a few poses in time. Metres and degrees; x to the right of the picture, y away from the camera.

pelvis, pelvis_turn (lean to the right, lean forward, turn), spine (the same, on top of the pelvis), look (where the face points),
hand_*, foot_* (wrist and ankle), elbow_*, knee_* (where the joint points), fingers_*, palm_*, toe_*, sole_*.
For the keeper, who faces the camera, his left (l) is at the right of the picture.
"""
import numpy as np
from scipy.interpolate import PchipInterpolator

READY = dict(
    pelvis=(0, .05, .88), pelvis_turn=(0, 24, 0), spine=(0, 16, 0), look=(0, -1, -.06),
    hand_l=(.52, -.42, 1.06), hand_r=(-.52, -.42, 1.06), elbow_l=(.7, .5, -.6), elbow_r=(-.7, .5, -.6),
    fingers_l=(.18, -.35, .9), fingers_r=(-.18, -.35, .9), palm_l=(-.25, -1, -.2), palm_r=(.25, -1, -.2),
    foot_l=(.40, .02, .085), foot_r=(-.40, .02, .085), knee_l=(.35, -1, 0), knee_r=(-.35, -1, 0),
    toe_l=(.35, -1, 0), toe_r=(-.35, -1, 0), sole_l=(0, 0, -1), sole_r=(0, 0, -1), curl=10, spread=9,
)


def mirror(p):
    """The same pose to the other side."""
    out = {}
    for k, v in p.items():
        if k.endswith('_turn') or k == 'spine':
            out[k] = (-v[0], v[1], -v[2])
        elif isinstance(v, tuple):
            q = k[:-1] + {'l': 'r', 'r': 'l'}[k[-1]] if k[-2:] in ('_l', '_r') else k
            out[q] = (-v[0], v[1], v[2])
        else:
            out[k] = v
    return out


def film(keys):
    """A pose for every moment between the keys: [(time, {changes}), ...]. What a key leaves out stays as it was."""
    full, last = [], dict(READY)
    for t, k in keys:
        last = {**last, **k}
        full.append((t, last))
    ts = [t for t, _ in full]
    curve = {k: PchipInterpolator(ts, np.array([np.atleast_1d(f[k]) for _, f in full], float)) for k in full[0][1]}

    def at(t):
        t = min(max(t, ts[0]), ts[-1])
        return {k: (tuple(c(t)) if len(c(t)) > 1 else float(c(t)[0])) for k, c in curve.items()}
    return at, ts[-1]


# ---- the keeper; the ball gets to the goal at .50 ----
HIGH = [
    (0, {}),
    (.10, dict(pelvis=(.16, .05, .80), pelvis_turn=(8, 26, 0), spine=(4, 14, 0), foot_l=(.62, -.02, .09), look=(.3, -1, .1),
               hand_l=(.72, -.40, .92), hand_r=(-.28, -.42, .92))),
    (.22, dict(pelvis=(.52, .02, .90), pelvis_turn=(30, 16, -6), spine=(8, 6, 0), foot_l=(.80, 0, .10), foot_r=(-.12, .05, .16), look=(.7, -1, .5),
               hand_l=(1.12, -.42, 1.42), hand_r=(.52, -.46, 1.42), elbow_l=(.8, .2, -.6), elbow_r=(-.2, -.4, -.8),
               fingers_l=(.5, -.3, .8), fingers_r=(.4, -.3, .8), palm_l=(.1, -1, .2), palm_r=(.1, -1, .2), toe_r=(.3, -1, -.5), sole_r=(-.2, .5, -.8))),
    (.36, dict(pelvis=(1.02, 0, 1.20), pelvis_turn=(50, 4, -10), spine=(10, -6, 0), foot_l=(.74, .12, .40), foot_r=(.16, .18, .74), look=(1, -.9, .5),
               knee_l=(.5, -1, .3), knee_r=(.75, -.8, .3), hand_l=(1.84, -.36, 1.84), hand_r=(1.62, -.40, 2.0), elbow_l=(.3, .3, -1), elbow_r=(-.6, -.2, .8),
               fingers_l=(.85, -.2, .5), fingers_r=(.85, -.2, .5), toe_l=(.1, -.6, -.9), sole_l=(-.8, .4, -.4), toe_r=(-.3, -.6, -.7), sole_r=(-.8, .5, 0))),
    (.50, dict(pelvis=(1.44, 0, 1.27), pelvis_turn=(64, -4, -12), spine=(8, -10, 0), foot_l=(.66, .22, .84), foot_r=(.66, .30, 1.34), look=(1, -.7, .4),
               knee_l=(.3, -1, .1), knee_r=(.6, -.8, .5), hand_l=(2.30, -.24, 1.82), hand_r=(2.20, -.26, 2.02), toe_l=(-.5, -.5, -.6), sole_l=(-.8, .5, 0), toe_r=(-.8, -.4, -.3), sole_r=(-.5, .7, .3))),
    (.66, dict(pelvis=(1.86, 0, .86), pelvis_turn=(84, -2, -12), spine=(6, -4, 0), foot_l=(.98, .20, .62), foot_r=(1.02, .25, 1.16), look=(1, -.9, 0),
               hand_l=(2.72, -.30, 1.08), hand_r=(2.70, -.34, 1.34), fingers_l=(1, -.3, .1), fingers_r=(1, -.3, .1))),
    (.80, dict(pelvis=(2.06, 0, .26), pelvis_turn=(94, 4, -10), spine=(-4, 8, 0), foot_l=(1.18, .15, .16), foot_r=(1.26, .05, .62), look=(.8, -1, -.1),
               knee_l=(.5, -1, 0), knee_r=(.6, -.8, .5), hand_l=(2.78, -.40, .16), hand_r=(2.72, -.50, .44), elbow_l=(.3, -.2, .6), elbow_r=(-.3, -.2, .9),
               palm_l=(0, -1, -.4), palm_r=(0, -.8, -.8))),
    (1.02, dict(pelvis=(2.12, 0, .20), pelvis_turn=(92, 12, -14), spine=(-8, 14, 0), foot_l=(1.30, -.05, .10), foot_r=(1.44, -.18, .34), look=(.5, -1, .1),
                hand_l=(2.74, -.45, .10), hand_r=(2.60, -.55, .22), toe_l=(-.6, -.7, -.2), sole_l=(-.7, .6, 0))),
]
LOW = [
    (0, {}),
    (.10, dict(pelvis=(.14, .05, .72), pelvis_turn=(10, 30, 0), spine=(6, 16, 0), foot_l=(.58, -.04, .09), look=(.4, -1, -.3),
               hand_l=(.72, -.44, .70), hand_r=(-.22, -.46, .78))),
    (.24, dict(pelvis=(.58, .02, .60), pelvis_turn=(46, 18, -6), spine=(14, 10, 0), foot_l=(.78, 0, .10), foot_r=(-.18, .08, .18), look=(.8, -1, -.3),
               knee_l=(.9, -.8, .2), knee_r=(.5, -1, 0), hand_l=(1.32, -.44, .62), hand_r=(.92, -.50, .86), elbow_l=(.3, .2, -1), elbow_r=(0, -.4, .6),
               fingers_l=(.9, -.3, -.1), fingers_r=(.9, -.3, .1), palm_l=(0, -1, -.1), palm_r=(0, -1, -.1), toe_r=(.3, -.8, -.6), sole_r=(-.4, .5, -.7))),
    (.38, dict(pelvis=(1.06, 0, .50), pelvis_turn=(74, 6, -10), spine=(10, 0, 0), foot_l=(.52, .10, .22), foot_r=(.20, .16, .56), look=(1, -.9, 0),
               knee_l=(.6, -1, .1), knee_r=(.7, -.8, .4), hand_l=(1.98, -.34, .52), hand_r=(1.84, -.38, .76), toe_l=(-.3, -.6, -.7), sole_l=(-.8, .4, -.2), toe_r=(-.6, -.6, -.4), sole_r=(-.6, .7, .1))),
    (.50, dict(pelvis=(1.42, 0, .36), pelvis_turn=(86, 0, -12), spine=(6, -4, 0), foot_l=(.60, .18, .24), foot_r=(.60, .22, .72), look=(1, -.9, .05),
               hand_l=(2.30, -.28, .46), hand_r=(2.24, -.30, .74), fingers_l=(1, -.25, .1), fingers_r=(1, -.25, .1))),
    (.66, dict(pelvis=(1.66, 0, .21), pelvis_turn=(92, 4, -12), spine=(0, 4, 0), foot_l=(.84, .10, .11), foot_r=(.86, .08, .56),
               hand_l=(2.46, -.34, .18), hand_r=(2.42, -.42, .48))),
    (.90, dict(pelvis=(1.74, 0, .19), pelvis_turn=(92, 12, -14), spine=(-8, 14, 0), foot_l=(.94, -.06, .10), foot_r=(1.06, -.20, .32), look=(.5, -1, .1),
               hand_l=(2.38, -.45, .10), hand_r=(2.24, -.55, .22))),
]
MID_HIGH = [
    (0, {}),
    (.14, dict(pelvis=(0, .05, .74), pelvis_turn=(0, 30, 0), spine=(0, 14, 0), hand_l=(.42, -.40, .92), hand_r=(-.42, -.40, .92), look=(0, -1, .2))),
    (.32, dict(pelvis=(0, .03, 1.02), pelvis_turn=(0, 6, 0), spine=(0, -2, 0), hand_l=(.30, -.42, 1.72), hand_r=(-.30, -.42, 1.72), elbow_l=(1, -.2, -.4), elbow_r=(-1, -.2, -.4),
               foot_l=(.34, .05, .14), foot_r=(-.34, .05, .14), fingers_l=(-.15, -.1, 1), fingers_r=(.15, -.1, 1), palm_l=(-.1, -1, 0), palm_r=(.1, -1, 0), look=(0, -1, .45),
               toe_l=(.3, -1, -.6), toe_r=(-.3, -1, -.6), sole_l=(0, .6, -1), sole_r=(0, .6, -1))),
    (.50, dict(pelvis=(0, 0, 1.16), pelvis_turn=(0, -4, 0), spine=(0, -8, 0), hand_l=(.15, -.36, 2.02), hand_r=(-.15, -.36, 2.02), elbow_l=(1, -.3, 0), elbow_r=(-1, -.3, 0),
               foot_l=(.26, .22, .34), foot_r=(-.20, .05, .26), knee_l=(.3, -1, .2), look=(0, -1, .6),
               toe_l=(.15, -.6, -.9), toe_r=(-.15, -.7, -.8), sole_l=(0, .9, -.5), sole_r=(0, .8, -.6))),
    (.72, dict(pelvis=(0, .02, .86), pelvis_turn=(0, 14, 0), spine=(0, 8, 0), hand_l=(.26, -.44, 1.50), hand_r=(-.26, -.44, 1.50), elbow_l=(1, .1, -.5), elbow_r=(-1, .1, -.5),
               foot_l=(.36, .03, .09), foot_r=(-.36, .03, .09), toe_l=(.35, -1, 0), toe_r=(-.35, -1, 0), sole_l=(0, 0, -1), sole_r=(0, 0, -1), look=(0, -1, .2))),
    (.92, dict(pelvis=(0, .05, .90), pelvis_turn=(0, 20, 0), spine=(0, 14, 0), hand_l=(.44, -.42, 1.10), hand_r=(-.44, -.42, 1.10), elbow_l=(.7, .5, -.6), elbow_r=(-.7, .5, -.6),
               fingers_l=(.1, -.5, .8), fingers_r=(-.1, -.5, .8), look=(0, -1, 0))),
]
MID_LOW = [
    (0, {}),
    (.16, dict(pelvis=(0, .05, .64), pelvis_turn=(0, 30, 0), spine=(0, 18, 0), hand_l=(.36, -.46, .74), hand_r=(-.36, -.46, .74), look=(0, -1, -.3), foot_l=(.44, .02, .09), foot_r=(-.44, .02, .09))),
    (.34, dict(pelvis=(0, .08, .40), pelvis_turn=(0, 26, 0), spine=(0, 24, 0), hand_l=(.20, -.52, .56), hand_r=(-.20, -.52, .56), look=(0, -1, -.4),
               foot_l=(.56, .22, .09), foot_r=(-.56, .22, .09), knee_l=(.9, -.8, 0), knee_r=(-.9, -.8, 0), fingers_l=(-.1, -.5, .2), fingers_r=(.1, -.5, .2), palm_l=(-.3, -.8, .3), palm_r=(.3, -.8, .3),
               toe_l=(.9, -.3, -.3), toe_r=(-.9, -.3, -.3), sole_l=(0, .6, -.6), sole_r=(0, .6, -.6), elbow_l=(.9, .2, -.5), elbow_r=(-.9, .2, -.5))),
    (.50, dict(pelvis=(0, .10, .31), pelvis_turn=(0, 30, 0), spine=(0, 26, 0), hand_l=(.15, -.54, .50), hand_r=(-.15, -.54, .50),
               foot_l=(.66, .30, .09), foot_r=(-.66, .30, .09))),
    (.72, dict(pelvis=(0, .06, .32), pelvis_turn=(0, 40, 0), spine=(0, 40, 0), hand_l=(.17, -.46, .40), hand_r=(-.17, -.46, .40), look=(0, -1, -.5))),
    (.92, dict(pelvis=(0, .06, .34), pelvis_turn=(0, 38, 0), spine=(0, 40, 0), hand_l=(.18, -.44, .42), hand_r=(-.18, -.44, .42), look=(0, -1, -.3))),
]


def ready(t):
    """On his toes, rocking from side to side; goes round for t = 0..1."""
    a = 2 * np.pi * t
    s, d = np.sin(a), (1 - np.cos(2 * a)) / 2
    p = dict(READY)
    p['pelvis'] = (.07 * s, .05, .90 - .045 * (1 - d))
    p['pelvis_turn'] = (4 * s, 24, 0)
    for k, m in (('l', 1), ('r', -1)):
        x, y, z = READY[f'hand_{k}']
        p[f'hand_{k}'] = (x + .09 * s + m * .03 * d, y, z + .05 * np.sin(2 * a + m * .6))
        lift = max(0, m * -s) * .035
        fx, fy, fz = READY[f'foot_{k}']
        p[f'foot_{k}'] = (fx, fy, fz + lift)
        p[f'tip_{k}'] = 0
    return p


KEEPER = {'high': HIGH, 'low': LOW, 'mid-high': MID_HIGH, 'mid-low': MID_LOW}


# ---- the striker, seen from behind; lengths are counted from the ball; his boot meets it at .60 ----
def _man(pelvis, turn, arms, feet, lean=(0, 6), spine=(0, 8, 0), look=(.25, 1, -.25), toes=None, **more):
    """arms: (left hand, right hand) as (out to his right, ahead, up) from the pelvis. feet: ankles. toes: how far each points up, degrees."""
    a = np.radians(turn)                                             # 0 = straight at the goal, + = towards the right
    ahead, right = np.array([np.sin(a), np.cos(a), 0]), np.array([np.cos(a), -np.sin(a), 0])
    k = dict(pelvis=pelvis, pelvis_turn=(lean[0], lean[1], 180 - turn), spine=spine, look=look, curl=24, spread=3)
    for s, h, f, t, m in zip('lr', arms, feet, toes or (0, 0), (-1, 1)):
        k[f'hand_{s}'] = tuple(np.array(pelvis) + right * h[0] + ahead * h[1] + [0, 0, h[2]])
        k[f'elbow_{s}'] = tuple(right * m * .5 - ahead * .9 - np.array([0, 0, .25]))
        d = np.array(h) - [m * .24, 0, .42]
        d = right * d[0] + ahead * (d[1] + .25) + np.array([0, 0, d[2]])
        k[f'fingers_{s}'] = tuple(d / np.linalg.norm(d))
        k[f'palm_{s}'] = tuple(-m * right + .2 * ahead)
        k[f'foot_{s}'] = f
        k[f'knee_{s}'] = tuple(ahead + m * .12 * right)
        r = np.radians(t)
        k[f'toe_{s}'] = tuple(ahead * np.cos(r) + m * .15 * right + np.array([0, 0, np.sin(r)]))
        k[f'sole_{s}'] = tuple(ahead * np.sin(r) - np.array([0, 0, np.cos(r)]))
    return {**k, **more}


STAND = _man((-.98, -1.72, .955), 26, ((-.33, .06, -.02), (.33, .06, -.02)), ((-1.10, -1.66, .088), (-.86, -1.82, .088)), lean=(0, 4), spine=(0, 5, 0))
KICK = [
    (0, STAND),
    (.12, _man((-.90, -1.52, .90), 27, ((-.36, .16, .06), (.34, -.14, .04)), ((-1.08, -1.66, .10), (-.80, -1.58, .17)), lean=(2, 13), toes=(-18, -14))),
    (.26, _man((-.70, -1.08, .88), 28, ((-.34, -.16, .10), (.30, .30, .28)), ((-.88, -1.30, .34), (-.60, -.98, .10)), lean=(0, 14), toes=(-50, 0))),
    (.38, _man((-.46, -.62, .90), 30, ((-.60, .02, .34), (.36, -.06, .14)), ((-.38, -.22, .20), (-.58, -1.06, .20)), lean=(-6, 8), toes=(8, -42))),
    (.48, _man((-.31, -.36, .87), 30, ((-.76, .02, .50), (.42, -.34, .20)), ((-.29, -.05, .088), (-.28, -1.02, .52)), lean=(-13, 2), spine=(4, 0, 0), toes=(0, -72), look=(.1, 1, -.6))),
    (.55, _man((-.25, -.26, .87), 20, ((-.66, .18, .52), (.50, -.34, .22)), ((-.29, -.05, .088), (-.10, -.56, .30)), lean=(-13, 3), spine=(4, 8, 0), toes=(0, -62), look=(.1, 1, -.6))),
    (.60, _man((-.21, -.18, .88), 8, ((-.54, .30, .50), (.56, -.30, .26)), ((-.29, -.05, .088), (.02, -.14, .17)), lean=(-12, 4), spine=(3, 12, 0), toes=(0, -48), look=(.05, 1, -.5))),
    (.70, _man((-.15, .02, .93), -6, ((-.38, .44, .48), (.62, -.24, .34)), ((-.28, -.03, .11), (.08, .66, .50)), lean=(-9, 2), spine=(0, 16, 0), toes=(-16, -6), look=(0, 1, -.1))),
    (.80, _man((-.11, .16, .95), -14, ((-.30, .46, .44), (.62, -.20, .36)), ((-.27, -.01, .15), (.06, .84, .78)), lean=(-7, 0), spine=(0, 16, 0), toes=(-30, 22), look=(0, 1, 0))),
    (1.00, _man((-.05, .46, .92), -8, ((-.42, .24, .20), (.48, .04, .16)), ((-.28, .10, .20), (.06, .78, .10)), lean=(-2, 8), spine=(0, 10, 0), toes=(-36, 0), look=(0, 1, 0))),
    (1.25, _man((-.04, .62, .945), 0, ((-.36, .12, .04), (.38, .10, .04)), ((-.20, .58, .088), (.10, .72, .088)), lean=(0, 5), spine=(0, 6, 0), look=(0, 1, 0))),
]
CHEER = [
    (0, KICK[-1][1]),
    (.16, _man((-.04, .62, .86), 0, ((-.50, .20, .30), (.50, .20, .30)), ((-.24, .58, .088), (.14, .68, .088)), lean=(0, 10), spine=(0, 6, 0), look=(0, 1, .1))),
    (.36, _man((-.04, .62, 1.12), 0, ((-.46, .06, 1.06), (.46, .06, 1.06)), ((-.24, .50, .26), (.14, .56, .24)), lean=(0, -2), spine=(0, -8, 0), look=(0, 1, .4), toes=(-50, -50), curl=30)),
    (.56, _man((-.04, .62, .92), 0, ((-.50, .06, .98), (.50, .06, .98)), ((-.25, .58, .088), (.16, .68, .088)), lean=(0, 3), spine=(0, -6, 0), look=(0, 1, .4), curl=30)),
]
STRIKER = {'kick': KICK, 'cheer': CHEER}


def waiting(t):
    """Breathing, hands loose, ready to run."""
    a = 2 * np.pi * t
    p = dict(STAND)
    b = (1 - np.cos(a)) / 2
    x, y, z = STAND['pelvis']
    p['pelvis'] = (x + .010 * np.sin(a), y, z - .006 * b)
    p['spine'] = (0, 5 - 2.5 * b, 0)
    for s in 'lr':
        h = STAND[f'hand_{s}']
        p[f'hand_{s}'] = (h[0], h[1], h[2] + .012 * b)
    return p


BALL = (0, -11, .11)


def steps(*parts):
    """Moments of the pictures: (until, how far apart), ..."""
    out = [0.]
    for end, gap in parts:
        n = max(1, round((end - out[-1]) / gap))
        out += list(np.linspace(out[-1], end, n + 1)[1:])
    return [round(float(t), 4) for t in out]


# what is filmed: (who, movement) -> the moments; the round ones go from 0 to 1 in `ms`
FILMS = {
    ('keeper', 'high'): steps((.6, .0334), (1.02, .07)),
    ('keeper', 'low'): steps((.6, .0334), (.90, .075)),
    ('keeper', 'mid-high'): steps((.6, .04), (.92, .08)),
    ('keeper', 'mid-low'): steps((.6, .04), (.92, .08)),
    ('keeper', 'ready'): [i / 12 for i in range(12)],
    ('striker', 'kick'): steps((.88, .04), (1.25, .074)),
    ('striker', 'cheer'): steps((.56, .07)),
    ('striker', 'ready'): [i / 6 for i in range(6)],
}
ROUND = {'keeper': 1.2, 'striker': 2.4}                              # seconds of a round of `ready`


def at_ball(p):
    """The striker's pose, moved to where the ball lies."""
    return {k: ((v[0] + BALL[0], v[1] + BALL[1], v[2]) if k == 'pelvis' or k[:5] in ('hand_', 'foot_') else v) for k, v in p.items()}
