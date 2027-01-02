import React, { memo, useMemo } from 'react';
import { View } from 'react-native';
import { type Track } from '../../components/motion/Motion';
import { type Box, FilmAt, Fill, Group, Pic } from '../../premium/Film';
import { GLOW } from '../../premium/glows';
import { SNAP, ease, out, part, steps, wave } from '../../premium/tracks';
import { FireBall, KINDLED, Man, type ManFilm, dying } from './balls';
import { Belt, Boom, FLY, SHAKE, WHOLE, curve, passes, sec, trip } from './scene';
import type { CrashGame, SceneProps } from './types';

/*
 * Cricket X: seen from the bowler's end, a full ground by night. The ball is bowled, the batsman hits it, and burning it climbs out of the
 * ground, past clouds and planes, up to the stars. Ground, sky and lights are painted (scripts/art/premium: arena.py, pack_crash.py), the
 * batsman is batsman.py's, the ball and the plane are cricket.py's. Lengths are metres at the batsman's place, 9 m in front of the camera,
 * which stands 1.35 m high; `m` pixels make one.
 */
const A = {
  sky: require('../../../assets/cricketx/sky.webp'),
  ground: require('../../../assets/cricketx/ground.webp'),
  mast: require('../../../assets/cricketx/mast.webp'),
  idle: require('../../../assets/cricketx/idle.webp'),
  swing: require('../../../assets/cricketx/swing.webp'),
  stumps: require('../../../assets/cricketx/stumps.webp'),
  ball: require('../../../assets/cricketx/ball.webp'),
  plane: require('../../../assets/cricketx/plane.webp'),
  cloud: [require('../../../assets/cricketx/cloud0.webp'), require('../../../assets/cricketx/cloud1.webp'), require('../../../assets/cricketx/cloud2.webp')],
  balloon: require('../../../assets/airship/balloon.webp'),
  satellite: require('../../../assets/cosmonaut/satellite.webp'),
  mist: require('../../../assets/premium/mist.webp'),
  shade: require('../../../assets/premium/shade.webp'),
  moon: require('../../../assets/premium/moon.webp'),
  ringed: require('../../../assets/limbo/ringed.webp'),
  red: require('../../../assets/limbo/red.webp'),
  stars: require('../../../assets/limbo/stars.webp'),
  streaks: require('../../../assets/limbo/streaks.webp'),
};
const BALL = { n: 12, cols: 4 };
const CAM = { far: 9, up: 1.35 };
/** The picture of the ground: so many metres wide at the batsman's place; its height, and where its horizon lies, in widths of it. */
const GROUND = { wide: (9 / 2.2) * 1.64, high: 900 / 1640, horizon: (0.548 * 900) / 1640 };
/** So much of it a phone shows. */
const SEEN = 9 / 2.2;
/** The windows of the renders: left, bottom, right, top. */
const SWING_BOX = [-0.8, -0.18, 1.1, 2.62] as const;
const IDLE_BOX = [-0.72, -0.12, 0.56, 1.84] as const;
const STUMPS_BOX = [-0.16, -0.02, 0.16, 0.78] as const;
/** He stands a little beside the wicket. */
const BESIDE = 0.2;
/** In his film the bat meets the ball at this second, here. */
const HIT = 0.585;
const MEETS = { x: BESIDE - 0.19, z: 0.56 };
const SWING_AT = [0, 0.09, 0.18, 0.28, 0.36, 0.43, 0.49, 0.54, HIT, 0.63, 0.69, 0.77, 0.9, 1.1];
const SWING = { n: 14, cols: 7 };
const IDLE = { n: 6, cols: 6 };
const film = (img: number, sheet: { n: number; cols: number }, [l, b, r, t]: readonly [number, number, number, number], at: readonly number[]): ManFilm => ({
  img,
  at,
  x: at.map(() => l),
  y: at.map(() => -t),
  w: r - l,
  h: t - b,
  cols: sheet.cols,
  rows: Math.ceil(sheet.n / sheet.cols),
});
const IDLE_FILM = film(A.idle, IDLE, IDLE_BOX, [0, 1, 2, 3, 4, 5]);
const SWING_FILM = film(A.swing, SWING, SWING_BOX, SWING_AT);
/** The swing and the bowled ball take the last part of the clock 'soon' (5 s). */
const LIFTS = 1 - HIT / 5;
const BOWLED = 0.42;
const COMES = 1 - BOWLED / 5;
const byIdle = (i: number) => i / 6;
const bySoon = (s: number) => LIFTS + s / 5;
const byTrip = (s: number) => sec(s - HIT);
/** How many stages high the picture of the sky is, and when the ball has left it behind. */
const SKY = 3.6;
const SPACE_S = 12;
const CRASH_MS = 1500;
const inCrash = (s: number) => s / (CRASH_MS / 1000);
/** So long the ball falls until it is out of the picture. */
const FALLS = 0.74;

const IDLES: Track[] = [
  { clock: 'soon', at: [0, LIFTS - SNAP, LIFTS, 1], opacity: (v) => (v < LIFTS - SNAP / 2 ? 1 : 0) },
  { clock: 'fly', at: [0, 0.01, 1], opacity: (v) => (v > 0.005 ? 0 : 1) },
];
const SWINGS: Track[] = [
  { clock: 'soon', at: [0, LIFTS - SNAP, LIFTS, 1], opacity: (v) => (v < LIFTS - SNAP / 2 ? 0 : 1) },
  trip('opacity', [
    [0, 1],
    [SNAP * 120, 0],
  ]),
];
const HITS: Track[] = [
  trip('opacity', [
    [0, 0],
    [SNAP * 120, 1],
  ]),
];
const SWAY: Track[] = [{ clock: 'sway', at: steps(20), x: (v) => 9 * wave(v) + 4 * wave(v * 2), y: (v) => 4 * wave(v * 3 + 0.2), rotate: (v) => 3 * wave(v + 0.25) }];
const SPARK: Track[] = [
  trip('opacity', [
    [0, 0],
    [0.01, 1],
    [0.1, 0.9],
    [0.3, 0],
  ]),
  trip('scale', [
    [0, 0.2],
    [0.05, 0.8],
    [0.3, 1.5],
  ]),
];
const BLINKS: Track[] = [{ clock: 'blink', at: [0, 0.08, 0.16, 1], opacity: (v) => (v === 0.08 ? 1 : 0) }];
const DROPS = dying(inCrash(0.16), inCrash(0.15), 1 - SNAP);

const Scene = memo(function Scene({ w, h, clocks }: SceneProps) {
  const L = useMemo(() => {
    const m = Math.max(Math.min((w + 18) / SEEN, h * 0.27), (w + 18) / GROUND.wide);
    const gw = m * GROUND.wide;
    const feet = h + 10 - (GROUND.high - GROUND.horizon) * gw + CAM.up * m;
    const horizon = feet - CAM.up * m;
    const mid = w / 2;
    const at = (x: number, [l, b, r, t]: readonly [number, number, number, number]): Box => ({ left: mid + (x + l) * m, top: feet - t * m, width: (r - l) * m, height: (t - b) * m });
    const ground = { left: mid - gw / 2, top: horizon - GROUND.horizon * gw, width: gw, height: gw * GROUND.high };
    const d = Math.min(w * 0.17, h * 0.18);
    const fly = { x: mid, y: h * 0.6 };
    const hit = { x: mid + MEETS.x * m, y: feet - MEETS.z * m };
    const small = (0.072 * 1.7 * m) / d;
    // the ball comes from beside the camera, bounces and meets the bat: a place in the air (x, height, distance) -> the stage
    const F = m * CAM.far;
    const bowled = steps(16).map((u) => {
      const z = 0.95 + (8.5 - 0.95) * u;
      const b = 0.7; // the part of the way at which it bounces
      const up = u < b ? 1.95 * (1 - (u / b) ** 1.7) + 0.05 : 0.05 + 0.62 * Math.sin((Math.PI / 2) * part(u, b, 1));
      const x = 0.62 * (1 - u) + (MEETS.x * 8.5 * u) / 9;
      return { u, x: mid + (x / z) * F, y: horizon + ((CAM.up - up) / z) * F, k: (0.072 * 1.7 * F) / z / d };
    });
    const bounce = bowled.find((p) => p.u >= 0.7)!;
    const along = (key: 'x' | 'y' | 'k') => (v: number) => {
      const u = part(v, COMES, 1) * 16;
      const i = Math.min(15, Math.floor(u));
      return bowled[i][key] + (bowled[i + 1][key] - bowled[i][key]) * (u - i);
    };
    const comesAt = [
      0,
      COMES,
      ...steps(16)
        .slice(1, -1)
        .map((u) => COMES + (1 - COMES) * u),
      1,
    ];
    // off the bat and up: first it gets ahead of the camera, which then catches up
    const go = (t: number) => out(part(t, 0, 0.9), 2.4);
    const top = (t: number) => hit.y + (fly.y - hit.y) * go(t) - h * 0.24 * Math.sin(Math.PI * part(t, 0, 1.15)) ** 1.1;
    const flight = steps(24).map((u) => 1.15 * u * u);
    const fall = (t: number) => h * 0.5 * Math.max(0, t - 0.12) ** 2.1;
    const gone = 0.12 + ((h * 1.25) / (h * 0.5)) ** (1 / 2.1);
    const tile = Math.max(w, 412);
    return {
      m,
      mid,
      feet,
      horizon,
      ground,
      roof: horizon - 0.377 * SEEN * m,
      d,
      fly,
      hit,
      bounce,
      tile,
      stumps: at(0, STUMPS_BOX),
      small: small * d,
      man: { left: mid + BESIDE * m, top: feet, width: m, height: m },
      man0: { left: 0, top: 0, width: m, height: m },
      sky: [curve('y', 0, SPACE_S, 14, (t) => h * (SKY - 1) * ease(Math.min(1, t / SPACE_S)) ** 0.9)] as Track[],
      falls: [curve('y', 0, gone, 16, fall)] as Track[],
      masts: [curve('y', 0, gone * 1.15, 16, (t) => fall(t) * 0.8)] as Track[],
      bowls: [
        { clock: 'soon', at: comesAt, x: (v: number) => along('x')(v) - hit.x, y: (v: number) => along('y')(v) - hit.y, scale: (v: number) => along('k')(v) / small },
        { clock: 'soon', at: [0, COMES - SNAP, COMES, 1], opacity: (v: number) => (v < COMES - SNAP / 2 ? 0 : 1) },
        IDLES[1],
      ] as Track[],
      dust: [
        { clock: 'soon', at: [0, 1 - (0.3 * BOWLED) / 5 - SNAP, 1 - (0.3 * BOWLED) / 5, 1], opacity: (v: number) => (v < 1 - (0.3 * BOWLED) / 5 - SNAP / 2 ? 0 : v >= 1 ? 0.25 : 0.7) },
        { clock: 'soon', at: [0, 1 - (0.3 * BOWLED) / 5, 1], scale: (v: number) => (v >= 1 ? 1 : 0.35) },
        IDLES[1],
      ] as Track[],
      ball: [
        {
          clock: 'trip',
          at: [...flight.map(sec), 1],
          x: (v) => (hit.x - fly.x) * (1 - go(v * 120)),
          y: (v) => top(v * 120) - fly.y,
          scale: (v) => small + (1 - small) * out(part(v * 120, 0, 1), 1.7),
        },
        trip('opacity', [
          [0, 0],
          [SNAP * 120, 1],
        ]),
        WHOLE,
      ] as Track[],
      drops: [
        {
          clock: 'crash',
          at: [0, ...steps(18).map((u) => inCrash(0.06 + (FALLS - 0.06) * u)), 1],
          y: (v) => {
            const t = Math.max(0, v / inCrash(1) - 0.06);
            return -h * 0.16 * t + h * 1.18 * t * t;
          },
          x: (v) => w * 0.07 * Math.min(FALLS, v / inCrash(1)),
          rotate: (v) => 160 * Math.min(1, v / inCrash(FALLS)),
        },
        { clock: 'crash', at: [0, SNAP, inCrash(FALLS), inCrash(FALLS) + SNAP, 1], opacity: (v) => (v < SNAP / 2 || v > inCrash(FALLS) + SNAP / 2 ? 0 : 1) },
      ] as Track[],
      // the smoke it leaves as it falls: each puff stays where the ball was
      smoke: [0, 1, 2, 3, 4, 5, 6].map((i) => {
        const t = 0.1 + i * 0.082;
        const y = -h * 0.16 * (t - 0.06) + h * 1.18 * (t - 0.06) ** 2;
        const s = d * (0.85 + 0.1 * (i % 3));
        return {
          box: { left: fly.x + w * 0.07 * t - s / 2 + (i % 2 ? 4 : -4), top: fly.y + y - s / 2, width: s, height: s },
          tracks: [
            {
              clock: 'crash',
              at: [0, inCrash(t) - SNAP, inCrash(t), inCrash(t + 0.1), inCrash(Math.min(1.5, t + 0.9)), 1],
              opacity: (v: number) => (v < inCrash(t) - SNAP / 2 || v >= Math.min(1, inCrash(t + 0.9)) ? 0 : v < inCrash(t + 0.05) ? 0.25 : 0.6),
            },
            { clock: 'crash', at: [0, inCrash(t), 1], scale: (v: number) => (v >= 1 ? 1.9 : 0.55), y: (v: number) => (v >= 1 ? -h * 0.05 : 0) },
          ] as Track[],
        };
      }),
      far: [
        trip('opacity', [
          [0, 0],
          [5, 0],
          [9, 0.9],
        ]),
      ] as Track[],
      near: [
        trip('opacity', [
          [0, 0],
          [6, 0],
          [10, 1],
        ]),
        FLY,
      ] as Track[],
      rush: [
        trip('opacity', [
          [0, 0],
          [0.5, 0],
          [1.4, 0.7],
          [12, 0.9],
        ]),
        FLY,
      ] as Track[],
      clouds: [
        {
          src: 0,
          w: 0.78,
          x: -0.28,
          t: [
            [1.1, 2.9],
            [6.4, 7.9],
          ],
        },
        {
          src: 1,
          w: 0.9,
          x: 0.52,
          t: [
            [1.9, 3.4],
            [8.3, 9.6],
          ],
        },
        { src: 2, w: 1.2, x: -0.12, t: [[3, 3.95]], front: true },
        { src: 1, w: 0.7, x: -0.2, t: [[4.1, 5.6]] },
        { src: 0, w: 1.15, x: 0.44, t: [[5, 6]], front: true },
      ].map((c) => {
        const cw = c.w * Math.max(w, h * 0.8);
        const ch = cw * 0.44;
        return { src: A.cloud[c.src], front: !!c.front, box: { left: c.x * w, top: 0, width: cw, height: ch }, tracks: [passes('y', c.t as [number, number][], -ch - 4, h + 4)] };
      }),
      passing: [
        {
          src: A.balloon,
          x: 0.72,
          d: 0.2,
          r: 1.3,
          t: [
            [3.6, 8.2],
            [62, 68],
          ],
        },
        {
          src: A.moon,
          x: 0.62,
          d: 0.46,
          r: 1,
          t: [
            [10, 19],
            [45, 54],
            [84, 94],
          ],
        },
        {
          src: A.satellite,
          x: 0.06,
          d: 0.3,
          r: 0.62,
          t: [
            [17, 23],
            [54, 60],
          ],
        },
        {
          src: A.ringed,
          x: -0.14,
          d: 0.6,
          r: 365 / 614,
          t: [
            [24, 33],
            [70, 80],
          ],
        },
        {
          src: A.red,
          x: 0.76,
          d: 0.2,
          r: 1,
          t: [
            [33, 42],
            [96, 106],
          ],
        },
      ].map((p) => {
        const dd = p.d * Math.min(w, h * 1.1);
        return { src: p.src, box: { left: p.x * w, top: 0, width: dd, height: dd * p.r }, tracks: [passes('y', p.t as [number, number][], -dd * p.r - 4, h + 4)] };
      }),
      plane: (() => {
        const pw = Math.min(w * 0.5, h * 0.52);
        const ph = (pw * 139) / 443;
        const when = [
          [7.4, 10.6],
          [13.6, 16.4],
        ] as [number, number][];
        return { box: { left: -pw, top: -h * 0.02, width: pw, height: ph }, tracks: [passes('x', when, -20, w + pw + 20), passes('y', when, 0, h * 0.62)] as Track[] };
      })(),
    };
  }, [h, w]);
  const { m, mid, d, fly, hit, tile, roof, plane } = L;
  const whole = { left: 0, top: 0, width: w, height: h };
  const mastW = Math.min(w * 0.46, SEEN * m * 0.46);
  const mastH = (mastW * 760) / 340;
  return (
    <Group clocks={clocks} tracks={SHAKE} box={whole}>
      <Pic clocks={clocks} src={A.sky} box={{ left: -10, top: -h * (SKY - 1), width: w + 20, height: h * SKY }} tracks={L.sky} />
      <Belt clocks={clocks} clock="far" src={A.stars} tile={(tile * 640) / 412} across={tile} view={h} way="down" tracks={L.far} />
      {L.passing.map((p, i) => (
        <Pic key={i} clocks={clocks} src={p.src} box={p.box} tracks={p.tracks} />
      ))}
      <Group clocks={clocks} tracks={L.masts} box={whole}>
        {[0.13, 0.87].map((x) => (
          <View key={x} style={{ position: 'absolute', left: w * x - mastW / 2, top: Math.max(roof - mastW * 0.5 - h * 0.13, 36 - mastW * 0.34), width: mastW, height: mastH }}>
            <Fill src={A.mast} />
          </View>
        ))}
      </Group>
      <Belt clocks={clocks} clock="near" src={A.stars} tile={(tile * 640) / 412} across={tile} view={h} way="down" tracks={L.near} />
      <Group clocks={clocks} tracks={plane.tracks} box={plane.box}>
        <Fill src={A.plane} />
        <Pic
          clocks={clocks}
          src={GLOW.red}
          box={{ left: plane.box.width * 0.34, top: plane.box.height * 0.08 - plane.box.width * 0.09, width: plane.box.width * 0.18, height: plane.box.width * 0.18 }}
          tracks={BLINKS}
        />
      </Group>
      {L.clouds.map((c, i) => !c.front && <Pic key={i} clocks={clocks} src={c.src} box={c.box} tracks={c.tracks} />)}
      <Belt clocks={clocks} clock="rush" src={A.streaks} tile={(tile * 640) / 412} across={tile} view={h} way="down" tracks={L.rush} />

      <Group clocks={clocks} tracks={L.falls} box={whole}>
        <Pic clocks={clocks} src={A.ground} box={L.ground} />
        <Pic clocks={clocks} src={A.shade} box={{ left: mid - 0.2 * m, top: L.stumps.top + L.stumps.height - 0.1 * m, width: 0.5 * m, height: 0.09 * m }} />
        <Pic clocks={clocks} src={A.stumps} box={L.stumps} />
        <Pic clocks={clocks} src={A.shade} box={{ left: mid - 0.25 * m, top: L.feet - 0.1 * m, width: 1.1 * m, height: 0.19 * m }} />
        <Group clocks={clocks} box={L.man}>
          <Group clocks={clocks} tracks={IDLES} box={L.man0}>
            <Man clocks={clocks} film={IDLE_FILM} clock="ready" back={byIdle} S={m} />
          </Group>
          <Group clocks={clocks} tracks={SWINGS} box={L.man0}>
            <Man clocks={clocks} film={SWING_FILM} clock="soon" back={bySoon} S={m} />
          </Group>
          <Group clocks={clocks} tracks={HITS} box={L.man0}>
            <Man clocks={clocks} film={SWING_FILM} clock="trip" back={byTrip} S={m} />
          </Group>
        </Group>
        <Pic clocks={clocks} src={A.mist} box={{ left: L.bounce.x - 0.16 * m, top: L.bounce.y - 0.16 * m, width: 0.32 * m, height: 0.24 * m }} tracks={L.dust} />
        <FilmAt clocks={clocks} clock="spin" src={A.ball} sheet={BALL} box={{ left: hit.x - L.small / 2, top: hit.y - L.small / 2, width: L.small, height: L.small }} tracks={L.bowls} />
        <Pic clocks={clocks} src={GLOW.gold} box={{ left: hit.x - 0.55 * m, top: hit.y - 0.55 * m, width: 1.1 * m, height: 1.1 * m }} tracks={SPARK} />
      </Group>

      <Group clocks={clocks} tracks={SWAY} box={whole}>
        <FireBall clocks={clocks} src={A.ball} sheet={BALL} d={d} at={fly} tracks={L.ball} fire={KINDLED} />
      </Group>
      <Boom clocks={clocks} x={fly.x} y={fly.y} d={Math.min(w * 0.6, h * 0.6)} bits={0} />
      {L.smoke.map((p, i) => (
        <Pic key={i} clocks={clocks} src={A.mist} box={p.box} tracks={p.tracks} />
      ))}
      <FireBall clocks={clocks} src={A.ball} sheet={BALL} d={d} at={fly} tracks={L.drops} fire={DROPS} />
      {L.clouds.map((c, i) => c.front && <Pic key={i} clocks={clocks} src={c.src} box={c.box} tracks={c.tracks} />)}
    </Group>
  );
});

export const CRICKETX_GAME: CrashGame = {
  path: '/cricket-x',
  name: 'Cricket X',
  key: 'cricketx',
  logo: { src: require('../../../assets/cricketx/logo.webp'), aspect: 430 / 85, label: 'Cricket X' },
  theme: {
    back: '#071430',
    head: ['#123A86', '#081C48'],
    edge: '#4AA2FF',
    panel: ['#12336E', '#0B2250', '#07183C'],
    panelEdge: '#2C62B8',
    well: '#051230',
    accent: '#FFC53A',
    text: '#FFFFFF',
    dim: '#9DB6DE',
  },
  ink: 'ice',
  glow: ['blue', 'cyan', 'gold'],
  rounds: { comet: 620, spin: 520, sway: 5600, ready: 2600, far: 16000, near: 5200, rush: 760, blink: 1100 },
  Scene,
  crashMs: CRASH_MS,
  numberAt: 0.25,
  flash: '#FFE2B0',
  gauge: { icon: 'arrow-up-bold', unit: 'm', value: (t) => 9 * t ** 1.5 },
  words: {
    wait: 'NEXT BALL IN',
    down: 'BALL DOWN!',
    lost: 'BALL DOWN',
    waiting: 'Waiting for the next ball',
    during: 'while the ball is flying',
    bet: 'Choose the amount and tap BET before the ball is bowled.',
    watch: 'The batsman hits the ball high into the sky and the multiplier grows from 1.00x. Your win grows with it.',
    cash: 'Tap CASH OUT before the ball comes down. You win your bet × the multiplier at that moment. If it comes down first, the bet is lost.',
    more: '',
  },
};
