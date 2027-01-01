"""python3 -I preview.py keeper high 0,.1,.22,.36,.5,.66,.8,1 [px] -> one sheet to look at"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
import stage as S
import poses as P

kind, move, times = sys.argv[1], sys.argv[2], [float(t) for t in sys.argv[3].split(',')]
px = int(sys.argv[4]) if len(sys.argv) > 4 else 1000
s = S.clear()
S.camera(s, px)
S.floodlights(s, (0, 0, 1) if kind == 'keeper' else (0, -11.5, 1))
pl = S.Player(s, kind)
films = P.KEEPER if kind == 'keeper' else P.STRIKER
at = (lambda t: P.ready(t)) if move == 'ready' else P.film(films[move])[0]
if kind == 'striker':
    raw = P.waiting if move == 'ready' else at
    at = lambda t: P.at_ball(raw(t))
shots = []
SIM = os.environ.get('SIM')
if SIM:
    import time
    pl.simulate(s, at, max(times) + .05, f'p-{move}')
    t0, now = time.time(), 0
for i, t in enumerate(times):
    p = at(t)
    if SIM:
        goal = 30 + round(t * 60)
        while now < goal:
            now += 1
            s.frame_set(now)
        print('at', now, round(time.time() - t0, 1), flush=True)
        pl.wear(p)
        pl.tuck(s)
    else:
        pl.set(p)
    c = S.screen(np.array(p['pelvis'])) * px
    r = (.17 if kind == 'keeper' else .3) * px
    box = [int(c[0] - r), int(max(0, c[1] - r)), int(c[0] + r), int(min(px * S.HIGH, c[1] + r))]
    S.crop(s, box)
    f = f'{S.TMP}/prev-{move}-{i}.png'
    S.shoot(s, f, 24)
    im = Image.open(f).convert('RGBA')
    bg = Image.new('RGBA', im.size, (34, 92, 44, 255))
    bg.alpha_composite(im)
    shots.append(bg)
n = min(4, len(shots))
w, h = max(i.width for i in shots), max(i.height for i in shots)
o = Image.new('RGB', (w * n, h * -(-len(shots) // n)))
for i, im in enumerate(shots):
    o.paste(im.convert('RGB'), (i % n * w, i // n * h))
o.save(f'{S.TMP}/sheet-{kind}-{move}.png')
print(o.size)
