"""python3 -I film.py keeper high  -> PH_TMP/film/keeper-high-NN.png and .json (where each picture lies in the whole scene)."""
import json
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import stage as S
import poses as P

kind, move = sys.argv[1], sys.argv[2]
PX = {'keeper': 1000, 'striker': 900}[kind]
OUT = f'{S.TMP}/film'
os.makedirs(OUT, exist_ok=True)
s = S.clear()
S.camera(s, PX)
S.floodlights(s, (0, 0, 1) if kind == 'keeper' else (0, -11.5, 1))
man = S.Player(s, kind)
times = P.FILMS[kind, move]
if move == 'ready':
    one, sec = (P.ready if kind == 'keeper' else P.waiting), P.ROUND[kind]
    raw = lambda t: one((t / sec) % 1 if t > 0 else 0)
    times = [(1 + t) * sec if kind == 'keeper' else t * sec for t in times]   # the second round, when the cloth has settled
else:
    raw = P.film((P.KEEPER if kind == 'keeper' else P.STRIKER)[move])[0]
at = raw if kind == 'keeper' else (lambda t: P.at_ball(raw(t)))
man.simulate(s, at, times[-1] + .04, f'{kind}-{move}')
now, places = 0, []
w, h = s.render.resolution_x, s.render.resolution_y
for i, t in enumerate(times):
    goal = 30 + round(t * 60)
    while now < goal:
        now += 1
        s.frame_set(now)
    p = at((goal - 30) / 60)
    man.wear(p)
    man.tuck(s)
    c = S.screen(np.array(p['pelvis'], float)) * PX
    r = .185 * PX if kind == 'keeper' else .33 * PX
    box = [int(max(0, c[0] - r)), int(max(0, c[1] - r)), int(min(w, c[0] + r)), int(min(h, c[1] + r))]
    S.crop(s, box)
    S.shoot(s, f'{OUT}/{kind}-{move}-{i:02d}.png', 72)
    hands = [S.screen(np.array(p[f'hand_{q}'], float)).tolist() for q in 'lr']
    places.append(dict(t=t, box=box, pelvis=S.screen(np.array(p['pelvis'], float)).tolist(), foot=S.screen(np.array([p['pelvis'][0], p['pelvis'][1], 0.])).tolist(), up=p['pelvis'][2], hands=hands))
json.dump(dict(px=PX, pictures=places), open(f'{OUT}/{kind}-{move}.json', 'w'))
print('done', kind, move, len(times))
