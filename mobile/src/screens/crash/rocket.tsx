import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Mover, type Track } from '../../components/motion/Motion';
import { Film, Fill, Group, Pic } from '../../premium/Film';
import { GLOW } from '../../premium/glows';
import { SNAP, ease, steps, wave } from '../../premium/tracks';
import { Belt, Boom, FLY, Flame, Lamp, LaunchSmoke, Layer, SHAKE, WHOLE, curve, passes, sec, trip } from './scene';
import type { CrashGame, SceneProps } from './types';

/*
 * Rocket: a heavy launcher leaves its pad in the evening and climbs into space. The pictures are 3D renders and paintings of our own
 * (scripts/art/premium: rocket.py, hills.py, pack_crash.py). Lengths of the pad and the rocket are metres; `s` pixels make one.
 */
const A = {
  sky: require('../../../assets/rocket/sky.webp'),
  hills: require('../../../assets/rocket/hills.webp'),
  pad: require('../../../assets/rocket/pad.webp'),
  stand: require('../../../assets/rocket/stand.webp'),
  ship: require('../../../assets/rocket/ship.webp'),
  cloud: [require('../../../assets/rocket/cloud0.webp'), require('../../../assets/rocket/cloud1.webp'), require('../../../assets/rocket/cloud2.webp')],
  beam: require('../../../assets/premium/beam.webp'),
  mist: require('../../../assets/premium/mist.webp'),
  moon: require('../../../assets/premium/moon.webp'),
  ringed: require('../../../assets/limbo/ringed.webp'),
  red: require('../../../assets/limbo/red.webp'),
  stars: require('../../../assets/limbo/stars.webp'),
  streaks: require('../../../assets/limbo/streaks.webp'),
};
const SHIP = { n: 16, cols: 8 };
/** The windows of the renders, in metres from the rocket's foot: left, bottom, right, top. */
const ROCKET = [-6.6, -1.6, 6.6, 43.4] as const;
const PAD = [-60, -16, 60, 74] as const;
/** The horizon in the picture of the pad. */
const HORIZON = 17.2;
/** How many stages high the picture of the sky is, and when the rocket has left it behind. */
const SKY = 3.6;
const SPACE_S = 11;

const SWAY: Track[] = [{ clock: 'sway', at: steps(16), rotate: (v) => 1.3 * wave(v), x: (v) => 2.4 * wave(v) }, WHOLE];
const LIT: Track[] = [FLY];
const COLD: Track[] = [{ clock: 'trip', at: [0, sec(0.5), sec(0.5) + SNAP, 1], opacity: (v) => (v > sec(0.5) ? 0 : 1) }];
const GROW: Track[] = [
  trip('scale', [
    [0, 0.25],
    [0.35, 0.8],
    [1.2, 1],
  ]),
  FLY,
];

const Scene = memo(function Scene({ w, h, clocks }: SceneProps) {
  const L = useMemo(() => {
    const s = Math.min(w / 104, h / 96);
    const foot = h - 7.5 * s;
    const box = ([l, b, r, t]: readonly [number, number, number, number], k = s) => ({ left: w / 2 + l * k, top: foot - t * k, width: (r - l) * k, height: (t - b) * k });
    const fall = (t: number) => h * 0.115 * t * t; // the ground drops away
    const gone = Math.sqrt((h * 1.3) / (h * 0.115));
    const hills = Math.max(w * 1.04, h * 1.1);
    const sink = curve('y', 0, 5.2, 10, (t) => h * 0.034 * t * t); // the hills, further away, sink slower
    const sway = (turn: number, ahead: number): Track[] => [
      { clock: 'slow', at: steps(16), rotate: (v) => turn + 9 * wave(v), ahead },
      sink,
      trip('opacity', [
        [0, 1],
        [3.6, 0],
      ]),
    ];
    const puffs = [0, 1, 2, 3].map((i): { box: { left: number; top: number; width: number; height: number }; tracks: Track[] } => {
      const d = (9 + 2 * (i % 2)) * s;
      const side = i % 2 ? 1 : -1;
      return {
        box: { left: w / 2 + side * 5 * s - d / 2, top: foot - (i < 2 ? 2 : 13) * s - d / 2, width: d, height: d },
        tracks: [
          {
            clock: 'puff',
            at: steps(12),
            x: (v) => side * v * 13 * s,
            y: (v) => -v * v * 7 * s,
            scale: (v) => 0.3 + 1.2 * v,
            opacity: (v) => 0.5 * Math.min(1, v * 6) * (1 - v),
            ahead: i * 0.25 + 0.07 * i,
          },
          trip('opacity', [
            [0, 1],
            [0.6, 0],
          ]),
        ],
      };
    });
    return {
      s,
      foot,
      pad: box(PAD),
      ship: box(ROCKET),
      horizon: foot - HORIZON * s,
      hills: { left: (w - hills) / 2, top: foot - HORIZON * s - (hills * 196) / 960, width: hills, height: (hills * 220) / 960 },
      sky: [curve('y', 0, SPACE_S, 14, (t) => h * (SKY - 1) * ease(Math.min(1, t / SPACE_S)) ** 0.9)] as Track[],
      fall: [curve('y', 0, gone, 14, fall)] as Track[],
      hillsFall: [sink] as Track[],
      // up a little faster than the camera at first, then back to its place, with room for the flame below
      climb: [
        trip('y', [
          [0, 0],
          [0.3, -1],
          [0.7, -8],
          [1.2, -26],
          [1.7, -42],
          [2.3, -49],
          [3, -46],
          [4, -36],
          [5.5, h * 0.835 - foot],
        ]),
        trip('scale', [
          [0, 1],
          [0.8, 1],
          [5, 1.1],
        ]),
      ] as Track[],
      beams: [sway(-24, 0), sway(21, 0.4)],
      puffs,
      far: [
        trip('opacity', [
          [0, 0],
          [4, 0],
          [8, 0.9],
        ]),
      ] as Track[],
      rush: [
        trip('opacity', [
          [0, 0],
          [2.2, 0],
          [5, 0.75],
          [12, 0.95],
        ]),
        FLY,
      ] as Track[],
      near: [
        trip('opacity', [
          [0, 0],
          [5, 0],
          [9, 1],
        ]),
        FLY,
      ] as Track[],
      // clouds: two over the pad, then a few that come by, the last right past the camera
      clouds: [
        {
          src: A.cloud[0],
          box: { left: w * 0.0, top: h * 0.33, width: w * 0.32, height: w * 0.146 },
          tracks: [{ clock: 'slow', at: steps(8), x: (v: number) => 6 * wave(v) }, curve('y', 0, 4.4, 9, (t) => h * 0.045 * t * t)] as Track[],
        },
        {
          src: A.cloud[2],
          box: { left: w * 0.72, top: h * 0.19, width: w * 0.36, height: w * 0.137 },
          tracks: [{ clock: 'slow', at: steps(8), x: (v: number) => -7 * wave(v) }, curve('y', 0, 5, 9, (t) => h * 0.05 * t * t)] as Track[],
        },
      ],
      passing: [
        {
          src: A.cloud[1],
          w: 0.8,
          x: -0.24,
          t: [
            [1.5, 3.1],
            [5.6, 6.9],
          ],
        },
        { src: A.cloud[2], w: 0.95, x: 0.5, t: [[2.1, 3.5]] },
        { src: A.cloud[0], w: 1.25, x: -0.1, t: [[3, 3.9]], front: true },
        { src: A.cloud[1], w: 1.1, x: 0.42, t: [[4, 4.9]], front: true },
      ].map((c) => {
        const cw = c.w * Math.max(w, h * 0.8);
        const ch = cw * 0.46;
        return { src: c.src, front: !!c.front, box: { left: c.x * w, top: 0, width: cw, height: ch }, tracks: [passes('y', c.t as [number, number][], -ch - 4, h + 4)] };
      }),
      worlds: [
        {
          src: A.moon,
          x: 0.64,
          d: 0.5,
          r: 1,
          t: [
            [7, 16],
            [43, 52],
            [84, 94],
          ],
        },
        {
          src: A.ringed,
          x: -0.14,
          d: 0.62,
          r: 365 / 614,
          t: [
            [15.5, 25],
            [58, 68],
            [98, 110],
          ],
        },
        {
          src: A.red,
          x: 0.74,
          d: 0.2,
          r: 1,
          t: [
            [25, 34],
            [70, 80],
          ],
        },
        {
          src: A.moon,
          x: 0.06,
          d: 0.16,
          r: 1,
          t: [
            [33, 44],
            [88, 100],
          ],
        },
      ].map((p) => {
        const d = p.d * Math.min(w, h * 1.1);
        return { src: p.src, box: { left: p.x < 0.5 ? p.x * w : w - (1 - p.x) * w * 1.05, top: 0, width: d, height: d * p.r }, tracks: [passes('y', p.t as [number, number][], -d * p.r - 4, h + 4)] };
      }),
    };
  }, [h, w]);
  const { s, foot, ship } = L;
  const tile = Math.max(w, 412);
  const middle = { x: ship.width / 2, y: ship.height * 0.5 };
  return (
    <Group clocks={clocks} tracks={SHAKE} box={{ left: 0, top: 0, width: w, height: h }}>
      <Pic clocks={clocks} src={A.sky} box={{ left: -10, top: -h * (SKY - 1), width: w + 20, height: h * SKY }} tracks={L.sky} />
      <Belt clocks={clocks} clock="far" src={A.stars} tile={(tile * 640) / 412} across={tile} view={h} way="down" tracks={L.far} />
      {L.worlds.map((p, i) => (
        <Pic key={i} clocks={clocks} src={p.src} box={p.box} tracks={p.tracks} />
      ))}
      {L.beams.map((t, i) => (
        <Pic
          key={i}
          clocks={clocks}
          src={A.beam}
          box={{ left: w * (i ? 0.8 : 0.1) - h * 0.15, top: L.horizon - h * 0.78, width: h * 0.3, height: h * 0.78 }}
          tracks={t}
          origin={[h * 0.15, h * 0.78]}
        />
      ))}
      {L.clouds.map((c, i) => (
        <Pic key={i} clocks={clocks} src={c.src} box={c.box} tracks={c.tracks} />
      ))}
      <Group clocks={clocks} tracks={L.hillsFall} box={{ left: -12, top: 0, width: w + 24, height: h }}>
        <LinearGradient colors={['#6d2a5c', '#4a1d52', '#2b1742']} locations={[0, 0.3, 1]} style={{ position: 'absolute', left: 0, right: 0, top: L.horizon - 2, height: h * 0.9 }} />
        <View style={[styles.at, { ...L.hills, left: L.hills.left + 12 }]}>
          <Fill src={A.hills} />
        </View>
      </Group>
      <Group clocks={clocks} tracks={L.fall} box={{ left: 0, top: 0, width: w, height: h }}>
        <LinearGradient colors={['#4a1d52', '#2b1742', '#1a1838', '#15142c']} locations={[0, 0.25, 0.6, 1]} style={{ position: 'absolute', left: -10, right: -10, top: L.horizon, bottom: -14 }} />
        <View style={[styles.at, L.pad]}>
          <Fill src={A.pad} />
        </View>
        <Lamp clocks={clocks} src={GLOW.red} x={w / 2 - 11.4 * s} y={foot - 67.5 * s} d={9 * s} />
        <Lamp clocks={clocks} src={GLOW.red} x={w / 2 - 36.6 * s} y={foot - 58 * s} d={7 * s} ahead={0.35} />
        <Lamp clocks={clocks} src={GLOW.red} x={w / 2 + 36.2 * s} y={foot - 54.6 * s} d={7 * s} ahead={0.7} />
        <LaunchSmoke clocks={clocks} x={w / 2} y={foot + 7 * s} w={104 * s} />
      </Group>
      <Belt clocks={clocks} clock="near" src={A.stars} tile={(tile * 640) / 412} across={tile} view={h} way="down" tracks={L.near} />
      <Belt clocks={clocks} clock="rush" src={A.streaks} tile={(tile * 640) / 412} across={tile} view={h} way="down" tracks={L.rush} />
      {L.passing.map((c, i) => !c.front && <Pic key={i} clocks={clocks} src={c.src} box={c.box} tracks={c.tracks} />)}

      <Group clocks={clocks} tracks={L.climb} box={ship}>
        <Group clocks={clocks} tracks={SWAY} box={{ left: 0, top: 0, width: ship.width, height: ship.height }}>
          <Group clocks={clocks} tracks={GROW} box={{ left: 0, top: 0, width: ship.width, height: ship.height }} origin={[ship.width / 2, ship.height - 2 * s]}>
            <Mover clocks={clocks} tracks={FLICKER} box={{ left: middle.x - 27 * s, top: ship.height - 24 * s, width: 54 * s, height: 62 * s }}>
              <Fill src={GLOW.orange} />
            </Mover>
            <Flame clocks={clocks} x={middle.x - 3.2 * s} y={ship.height - 2.1 * s} wide={3.4 * s} long={22 * s} ahead={0.3} />
            <Flame clocks={clocks} x={middle.x + 3.2 * s} y={ship.height - 2.1 * s} wide={3.4 * s} long={22 * s} ahead={0.62} />
            <Flame clocks={clocks} x={middle.x} y={ship.height - 2.4 * s} wide={5.4 * s} long={36 * s} />
          </Group>
          <Group clocks={clocks} tracks={COLD} box={{ left: 0, top: 0, width: ship.width, height: ship.height }}>
            <Fill src={A.stand} />
          </Group>
          <Group clocks={clocks} tracks={LIT} box={{ left: 0, top: 0, width: ship.width, height: ship.height }}>
            <Film clocks={clocks} clock="ship" src={A.ship} sheet={SHIP} w={ship.width} h={ship.height} />
          </Group>
        </Group>
        <Layer>
          <Boom clocks={clocks} x={middle.x} y={middle.y} d={Math.min(w * 1.02, 100 * s)} />
        </Layer>
      </Group>
      {L.puffs.map((p, i) => (
        <Pic key={i} clocks={clocks} src={A.mist} box={p.box} tracks={p.tracks} />
      ))}
      {L.passing.map((c, i) => c.front && <Pic key={i} clocks={clocks} src={c.src} box={c.box} tracks={c.tracks} />)}
    </Group>
  );
});
const FLICKER: Track[] = [{ clock: 'flame', at: [0, 0.18, 0.36, 0.55, 0.74, 1], opacity: (v) => (v === 0.18 || v === 0.55 ? 0.72 : v === 0.36 ? 0.95 : 0.84), times: 2 }];

export const ROCKET_GAME: CrashGame = {
  path: '/rocket',
  name: 'Rocket',
  key: 'rocket',
  logo: { src: require('../../../assets/rocket/logo.webp'), aspect: 430 / 106, label: 'Rocket' },
  theme: {
    back: '#0B0820',
    head: ['#3A1152', '#16092C'],
    edge: '#8A3FA8',
    panel: ['#2A1748', '#1A0F34', '#120A26'],
    panelEdge: '#4A2C74',
    well: '#0E0720',
    accent: '#FF8AD6',
    text: '#FFFFFF',
    dim: '#A79BC4',
  },
  ink: 'white',
  glow: ['blue', 'violet', 'pink'],
  rounds: { flame: 760, ship: 3400, sway: 5200, far: 16000, near: 5200, rush: 900, slow: 21000, puff: 3600, blink: 1700 },
  Scene,
  crashMs: 1500,
  numberAt: 0.27,
  words: {
    wait: 'NEXT LAUNCH IN',
    down: 'EXPLODED!',
    lost: 'EXPLODED',
    waiting: 'Waiting for lift-off',
    during: 'while the rocket is flying',
    bet: 'Choose the amount and tap BET before the rocket takes off.',
    watch: 'The rocket lifts off and the multiplier grows from 1.00x. Your win grows with it.',
    cash: 'Tap CASH OUT before the rocket explodes. You win your bet × the multiplier at that moment. If it explodes first, the bet is lost.',
    more: '',
  },
};
const styles = StyleSheet.create({ at: { position: 'absolute' } });
