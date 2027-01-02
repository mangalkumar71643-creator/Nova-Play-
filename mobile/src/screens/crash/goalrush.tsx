import React, { memo, useMemo } from 'react';
import { type Track } from '../../components/motion/Motion';
import { FilmAt, Fill, Group, Pic } from '../../premium/Film';
import { SNAP, ease, line, out, part, steps, wave } from '../../premium/tracks';
import { CATCH, FILMS } from '../penalty/penaltyParts';
import { FireBall, KINDLED, Man, dying } from './balls';
import { SHAKE, WHOLE, sec, trip } from './scene';
import type { CrashGame, SceneProps } from './types';

/*
 * Goal Rush: the striker runs up and hits the ball; burning, it races down an endless pitch between full stands, until a goal comes and the
 * keeper catches it. The stadium is painted in perspective (scripts/art/premium: arena.py, pack_crash.py), the fire is comet.py's, the two men
 * and the goal are renders of Penalty Hero (scripts/art/penalty). All of it looks at one vanishing point.
 */
const A = {
  still: require('../../../assets/goalrush/still.webp'),
  run: require('../../../assets/goalrush/run.webp'),
  goal: require('../../../assets/goalrush/goal.webp'),
  ball: require('../../../assets/goalrush/ball.webp'),
  shade: require('../../../assets/premium/shade.webp'),
};
const RUN = { n: 12, cols: 4 };
const BALL = { n: 16, cols: 4 };
/** Where the pitch meets the sky. */
const HORIZON = 0.4;
/** The pictures of the stadium: height by width. */
const TALL = 932 / 880;
/** In the kicker's film the boot meets the ball at this second; then the flight begins. */
const HIT = 0.6;
/** His run-up takes the last part of the clock 'soon' (5 s). */
const RUN_UP = 1 - HIT / 5;
/** Penalty Hero's camera: see penaltyParts.ts. Lengths in widths of the goal's picture. */
const GOAL = { horizon: 0.2677, far: 24, up: 3, lens: 2.7541, high: 792 / 860 };
const CRASH_MS = 1500;
const inCrash = (s: number) => s / (CRASH_MS / 1000);
/** So long the goal takes to come, and then the keeper's film plays: he has the ball at its .5 s. */
const GOAL_IN = 0.3;
const KEEPER_FROM = 0.14;
const HELD = 0.5 - KEEPER_FROM;

const MOVING: Track[] = [
  trip('opacity', [
    [0, 0],
    [0.12, 0],
    [0.4, 1],
  ]),
];
const SWAY: Track[] = [{ clock: 'sway', at: steps(20), x: (v) => 11 * wave(v) + 4 * wave(v * 2), y: (v) => 4 * wave(v * 3 + 0.2), rotate: (v) => 2.4 * wave(v + 0.25) }];
const byReady = (s: number) => s;
const bySoon = (s: number) => RUN_UP + s / 5;
const byTrip = (s: number) => sec(s - HIT);
const byCrash = (s: number) => inCrash(s - KEEPER_FROM);

const READY: Track[] = [
  { clock: 'soon', at: [0, RUN_UP - SNAP, RUN_UP, 1], opacity: (v) => (v < RUN_UP - SNAP / 2 ? 1 : 0) },
  { clock: 'fly', at: [0, 0.01, 1], opacity: (v) => (v > 0.005 ? 0 : 1) },
];
const RUNS: Track[] = [
  { clock: 'soon', at: [0, RUN_UP - SNAP, RUN_UP, 1], opacity: (v) => (v < RUN_UP - SNAP / 2 ? 0 : 1) },
  trip('opacity', [
    [0, 1],
    [SNAP * 120, 0],
  ]),
];
const KICKS: Track[] = [
  trip('opacity', [
    [0, 0],
    [SNAP * 120, 1],
    [0.55, 1],
    [0.62, 0],
  ]),
  WHOLE,
];

const SPOT: Track[] = [
  trip('opacity', [
    [0, 1],
    [0.08, 0],
  ]),
];
const CAUGHT = dying(inCrash(HELD), inCrash(0.16));

const Scene = memo(function Scene({ w, h, clocks }: SceneProps) {
  const L = useMemo(() => {
    const vx = w / 2;
    const vy = h * HORIZON;
    // the stadium covers the stage; its vanishing point lies on the stage's
    const sw = Math.max(w + 16, (h * (1 - HORIZON) + 8) / (TALL * 0.6), (vy + 8) / (TALL * 0.4));
    const stadium = { left: vx - sw / 2, top: vy - sw * TALL * 0.4, width: sw, height: sw * TALL };
    // the kicker: Penalty Hero's picture, so large that he stands at the lower edge; the ball on its spot, in the middle
    const S = Math.min(h * 0.92, w * 0.98);
    const man = { left: vx - S / 2, top: h * 0.925 - S };
    const spot = { x: vx, y: man.top + 0.868 * S, d: 0.0463 * S };
    const d = Math.min(w * 0.2, h * 0.21);
    const fly = { x: vx, y: h * 0.6 };
    // the goal
    const gw = Math.min(w * 1.09, h * 1.36);
    const goal = { left: vx - gw / 2, top: vy - GOAL.horizon * gw, width: gw, height: gw * GOAL.high };
    const near = (y: number) => GOAL.lens / (GOAL.far + y);
    const held = CATCH.high.map(([t, x, y, z]) => ({ at: inCrash(t - KEEPER_FROM), x: vx + near(y) * x * gw, y: vy + near(y) * (GOAL.up - z) * gw, k: (near(y) * 0.222 * gw) / d }));
    // from the foot into the flight; from the flight into the keeper's hands
    const go = (t: number) => out(part(t, 0, 0.62), 2.2);
    const flight = steps(22).map((u) => 0.62 * u * u);
    const moment = (v: number) => v * 120;
    const catchAt = [
      0,
      ...steps(14)
        .map((u) => inCrash(HELD) * u)
        .slice(1),
      ...held.slice(1).map((p) => p.at),
      1,
    ];
    const place = (v: number, key: 'x' | 'y' | 'k'): number => {
      const from = { x: fly.x, y: fly.y, k: 1 }[key];
      if (v >= held[0].at) return line(held.map((p) => [p.at, p[key]] as const))(v);
      const u = v / held[0].at;
      return from + (held[0][key] - from) * (key === 'k' ? out(u, 1.9) : ease(u) * 0.55 + u * 0.45) - (key === 'y' ? Math.sin(Math.PI * u) * h * 0.05 : 0);
    };
    const ball: Track[] = [
      {
        clock: 'trip',
        at: [...new Set([...flight.map(sec), 1])],
        x: (v) => spot.x - fly.x + (fly.x - spot.x) * go(moment(v)),
        y: (v) => spot.y - fly.y + (fly.y - spot.y) * go(moment(v)) - Math.sin(Math.PI * part(moment(v), 0, 0.62)) * h * 0.09,
        scale: (v) => spot.d / d + (1 - spot.d / d) * go(moment(v)),
      },
      WHOLE,
    ];
    const caught: Track[] = [
      { clock: 'crash', at: catchAt, x: (v) => place(v, 'x') - fly.x, y: (v) => place(v, 'y') - fly.y, scale: (v) => place(v, 'k') },
      { clock: 'crash', at: [0, SNAP, 1], opacity: (v) => (v < SNAP / 2 ? 0 : 1) },
    ];
    // the run-up goes on in the flight: the camera follows the ball, he is left behind
    const leave: Track[] = [
      { clock: 'trip', at: [0, ...steps(12).map((u) => sec(0.1 + 0.5 * u)), 1], scale: (v) => 1 + 2.1 * part(moment(v), 0.1, 0.6) ** 2.2, y: (v) => h * 0.34 * part(moment(v), 0.1, 0.6) ** 2 },
    ];
    const comes: Track[] = [
      { clock: 'crash', at: [0, SNAP, 0.02, ...steps(12).map((u) => 0.02 + (inCrash(GOAL_IN) - 0.02) * u), 1], scale: (v) => 0.1 + 0.9 * out(part(v, 0.02, inCrash(GOAL_IN)), 2) },
      { clock: 'crash', at: [0, SNAP, 0.05, 1], opacity: (v) => (v < SNAP / 2 ? 0 : v < 0.05 ? 0.2 + 16 * (v - SNAP) : 1) },
    ];
    return { vx, vy, stadium, S, man, spot, d, fly, goal, ball, caught, leave, comes };
  }, [h, w]);
  const { stadium, S, man, spot, d, fly, goal } = L;
  const whole = { left: 0, top: 0, width: w, height: h };
  return (
    <Group clocks={clocks} tracks={SHAKE} box={whole}>
      <Pic clocks={clocks} src={A.still} box={stadium} />
      <FilmAt clocks={clocks} clock="pitch" src={A.run} sheet={RUN} box={stadium} tracks={MOVING} />

      <Group clocks={clocks} tracks={L.comes} box={goal} origin={[goal.width / 2, L.vy - goal.top]}>
        <Fill src={A.goal} />
        <Pic clocks={clocks} src={A.shade} box={{ left: goal.width * 0.42, top: goal.width * 0.597, width: goal.width * 0.16, height: goal.width * 0.034 }} />
        <Man clocks={clocks} film={FILMS['keeper-mid-high']} clock="crash" back={byCrash} S={goal.width} />
      </Group>

      <Group clocks={clocks} tracks={L.leave} box={{ left: man.left, top: man.top, width: S, height: S * 1.02 }} origin={[S / 2, S * 0.88]}>
        <Pic clocks={clocks} src={A.shade} box={{ left: S * 0.19, top: S * 0.978, width: S * 0.15, height: S * 0.034 }} tracks={READY} />
        <Group clocks={clocks} tracks={READY} box={{ left: 0, top: 0, width: S, height: S }}>
          <Man clocks={clocks} film={FILMS['striker-ready']} clock="ready" back={byReady} S={S} />
        </Group>
        <Group clocks={clocks} tracks={RUNS} box={{ left: 0, top: 0, width: S, height: S }}>
          <Man clocks={clocks} film={FILMS['striker-kick']} clock="soon" back={bySoon} S={S} />
        </Group>
        <Group clocks={clocks} tracks={KICKS} box={{ left: 0, top: 0, width: S, height: S }}>
          <Man clocks={clocks} film={FILMS['striker-kick']} clock="trip" back={byTrip} S={S} />
        </Group>
      </Group>

      <Pic clocks={clocks} src={A.shade} box={{ left: spot.x - spot.d * 0.8, top: spot.y + spot.d * 0.3, width: spot.d * 1.6, height: spot.d * 0.42 }} tracks={SPOT} />
      <Group clocks={clocks} tracks={SWAY} box={whole}>
        <FireBall clocks={clocks} src={A.ball} sheet={BALL} d={d} at={fly} tracks={L.ball} fire={KINDLED} />
      </Group>
      <FireBall clocks={clocks} src={A.ball} sheet={BALL} d={d} at={fly} tracks={L.caught} fire={CAUGHT} />
    </Group>
  );
});
export const GOALRUSH_GAME: CrashGame = {
  path: '/goal-rush',
  name: 'Goal Rush',
  key: 'goalrush',
  logo: { src: require('../../../assets/goalrush/logo.webp'), aspect: 430 / 78, label: 'Goal Rush' },
  theme: {
    back: '#06180E',
    head: ['#0E5A2C', '#06291A'],
    edge: '#37D46A',
    panel: ['#0F4426', '#0A2E1B', '#072214'],
    panelEdge: '#1F8C4A',
    well: '#04160C',
    accent: '#FFD23F',
    text: '#FFFFFF',
    dim: '#9CC9AE',
  },
  ink: 'white',
  glow: ['blue', 'green', 'gold'],
  rounds: { pitch: 262, comet: 620, spin: 560, sway: 5200, ready: 2400 },
  Scene,
  crashMs: CRASH_MS,
  numberAt: 0.25,
  flash: null,
  words: {
    wait: 'NEXT KICK IN',
    down: 'SAVED!',
    lost: 'SAVED',
    waiting: 'Waiting for the kick',
    during: 'while the ball is flying',
    bet: 'Choose the amount and tap BET before the kick.',
    watch: 'The ball flies down the pitch and the multiplier grows from 1.00x. Your win grows with it.',
    cash: 'Tap CASH OUT before the keeper saves the ball. You win your bet × the multiplier at that moment. If the ball is saved first, the bet is lost.',
    more: '',
  },
};
