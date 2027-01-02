import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { type Track } from '../../components/motion/Motion';
import { type Box, FILL, Film, FilmAt, Fill, Group, Pic } from '../../premium/Film';
import { GLOW } from '../../premium/glows';
import { SNAP, ease, line, steps, wave } from '../../premium/tracks';
import { Belt, FLY, Tiles, curve, drift, passes, sec, trip } from './scene';
import type { CrashGame, SceneProps } from './types';

/*
 * Big Catch: a fisherman in a boat hooks a huge bass; it dives with the line into deeper and darker water until the line snaps. 3D renders
 * and paintings of our own (scripts/art/premium: fish.py, things.py, pack_crash.py). `s` pixels = one decimetre of the fish, `b` = one
 * metre of the boat.
 */
const A = {
  sky: require('../../../assets/bigcatch/sky.webp'),
  wave: [require('../../../assets/bigcatch/wave0.webp'), require('../../../assets/bigcatch/wave1.webp'), require('../../../assets/bigcatch/wave2.webp')],
  deep: require('../../../assets/bigcatch/deep.webp'),
  under: require('../../../assets/bigcatch/under.webp'),
  bubbles: require('../../../assets/bigcatch/bubbles.webp'),
  fish: require('../../../assets/bigcatch/fish.webp'),
  free: require('../../../assets/bigcatch/free.webp'),
  lure: require('../../../assets/bigcatch/lure.webp'),
  boat: require('../../../assets/bigcatch/boat.webp'),
  whale: require('../../../assets/bigcatch/whale.webp'),
  shoal: require('../../../assets/bigcatch/shoal.webp'),
  jelly: require('../../../assets/bigcatch/jelly.webp'),
  beam: require('../../../assets/premium/beam.webp'),
};
const FISH = { n: 12, cols: 4 };
const JELLY = { n: 8, cols: 8 };
/** The fish's window in decimetres: left, bottom, right, top; and the ring of the lure the line is tied to. */
const BOX = [-7.4, -3.6, 7.0, 3.9] as const;
const MOUTH = { x: 5.9, y: 0.35 };
/** The boat's window in metres; the tip of its rod. */
const BOAT = [-4.1, -0.9, 4.9, 3.9] as const;
const ROD = { x: 1.15, y: 2.95 };
const LURE = [-1.25, -1.15, 1, 1.35] as const;
/** How many stages high the picture of the water is, and when the bottom of it is reached. */
const DEEP = 5;
const DARK_S = 17;
/** The fish dives with its nose this much down. */
const NOSE = 47;

const ROCK: Track[] = [{ clock: 'swell', at: steps(16), y: (v) => 2.6 * wave(v), rotate: (v) => 1.6 * wave(v + 0.22) }];
const ROLLS: Track[][] = [0, 1, 2].map((i) => [{ clock: 'swell', at: steps(12), y: (v) => (1.2 + i) * wave(v + 0.3 * i) }]);
const DART = (w: number, h: number): Track[] => [
  // the line is gone: it shoots off into the dark
  { clock: 'crash', at: steps(16), x: (v) => w * 0.95 * v ** 1.5, y: (v) => h * 1.05 * v ** 1.7, scale: (v) => 1 - 0.35 * v },
];
/** How the mouth is thrown about while it fights, and how the body turns about the mouth. */
const TUG: Track = { clock: 'sway', at: steps(20), x: (v) => 3.5 * wave(v + 0.2) + 1.5 * wave(v * 2), y: (v) => 2.5 * wave(v * 2 + 0.1) };
const FIGHT: Track = { clock: 'sway', at: steps(20), rotate: (v) => 6 * wave(v) + 3.5 * wave(v * 3) };
/** The line is a bar of this length along x, drawn out to its real length. */
const BAR = 100;
const TREMBLE: Track[] = [{ clock: 'hum', at: steps(4), y: (v) => 0.7 * wave(v) }];
const BITTEN: Track[] = [{ clock: 'trip', at: [0, sec(0.05), sec(0.05) + SNAP, 1], opacity: (v) => (v > sec(0.05) ? 1 : 0) }];
const HUNGRY: Track[] = [{ clock: 'trip', at: [0, sec(0.05), sec(0.05) + SNAP, 1], opacity: (v) => (v > sec(0.05) ? 0 : 1) }];
const JOLT: Track[] = [
  { clock: 'trip', at: [0, ...steps(14).map((u) => sec(0.03 + 0.7 * u)), 1], x: (v) => kick(v * 120, 0.03, 0.73, 3.4), y: (v) => kick(v * 120 + 0.3, 0.33, 1.03, 2.6) },
  { clock: 'crash', at: [0, ...steps(16).map((u) => 0.005 + 0.3 * u), 1], x: (v) => kick(v, 0.005, 0.305, 7), y: (v) => kick(v + 0.02, 0.025, 0.325, 5) },
];
function kick(t: number, from: number, to: number, size: number) {
  if (t <= from + 0.001 || t >= to) return 0;
  return Math.sin(((t - from) / (to - from)) * 31) * size * (1 - (t - from) / (to - from));
}

const Scene = memo(function Scene({ w, h, clocks }: SceneProps) {
  const L = useMemo(() => {
    const sea = h * 0.55; // where the water begins
    const b = Math.min((w * 0.44) / 9, (h * 0.42) / 4.8);
    const boatAt = { x: w * 0.5 - 1.2 * b, y: sea + 0.5 * b };
    const rod = { x: boatAt.x + ROD.x * b, y: boatAt.y - ROD.y * b };
    const s = Math.min((w * 0.43) / 14.4, (h * 0.66) / 14.4);
    const fish: Box = { left: 0, top: 0, width: 14.4 * s, height: 7.5 * s };
    const lure = { x: rod.x, y: h * 0.77 };
    const a = (NOSE * Math.PI) / 180;
    // the middle of the fish in the dive, and its mouth there
    const dive = { x: w * 0.47, y: h * 0.56 };
    const end = { x: dive.x + (MOUTH.x * Math.cos(a) + MOUTH.y * Math.sin(a)) * s, y: dive.y + (MOUTH.x * Math.sin(a) - MOUTH.y * Math.cos(a)) * s };
    const goX = end.x - lure.x;
    const goY = end.y - lure.y;
    /** The camera follows the fish down: what is above leaves upwards. */
    const up = (t: number) => -h * 0.2 * t * t - h * 0.02 * t;
    const rise = curve('y', 0, 2.9, 14, up);
    // the way of the mouth after the bite, and the line from it to the tip of the rod, which goes up and up
    const wayX: [number, number][] = [
      [0, 0],
      [0.25, w * 0.02],
      [0.7, goX * 0.35],
      [1.4, goX * 0.9],
      [2, goX],
    ];
    const wayY: [number, number][] = [
      [0, 0],
      [0.2, -3],
      [0.6, h * 0.05],
      [1.2, goY * 0.5 + h * 0.07],
      [2, goY * 0.9 + h * 0.03],
      [3, goY],
    ];
    const toRod = (t: number) => {
      const dx = rod.x - (lure.x + line(wayX)(t));
      const dy = rod.y + up(Math.min(t, 2.9)) - (lure.y + line(wayY)(t));
      return { turn: (Math.atan2(dy, dx) * 180) / Math.PI, long: Math.hypot(dx, dy) / BAR };
    };
    const unit = Math.min(w, h * 1.3);
    const wave3 = [
      { i: 0, top: sea - 0.075 * h, k: 0.9 },
      { i: 1, top: sea - 0.028 * h, k: 1.15 },
      { i: 2, top: sea + 0.012 * h, k: 1.45 },
    ].map((q) => {
      const tile = Math.max(w, 412) * q.k;
      return { src: A.wave[q.i], tile, top: q.top, height: (tile * [46, 64, 96][q.i]) / 900, clock: `wave${q.i}`, tracks: ROLLS[q.i] };
    });
    const swim = (src: number, k: number, r: number, y: number, t: [number, number][], left = true) => {
      const sw = k * unit;
      return {
        src,
        flip: left,
        box: { left: 0, top: y * h, width: sw, height: sw * r },
        tracks: [
          passes('x', t, left ? w + 8 : -sw - 8, left ? -sw - 8 : w + 8),
          ...t
            .map(([p, q]) =>
              trip('y', [
                [0, 0],
                [p, h * 0.3],
                [q, -h * 0.42],
                [q + 0.01, 0],
              ]),
            )
            .slice(0, 1),
        ] as Track[],
      };
    };
    return {
      sea,
      b,
      s,
      fish,
      mouth: [(MOUTH.x - BOX[0]) * s, (BOX[3] - MOUTH.y) * s] as [number, number],
      rod,
      lure,
      waves: wave3,
      boat: { left: boatAt.x + BOAT[0] * b, top: boatAt.y - BOAT[3] * b, width: 9 * b, height: 4.8 * b },
      lureBox: { left: lure.x + LURE[0] * s, top: lure.y - LURE[3] * s, width: (LURE[2] - LURE[0]) * s, height: (LURE[3] - LURE[1]) * s },
      rise: [rise] as Track[],
      deep: [curve('y', 0, DARK_S, 18, (t) => -h * (DEEP - 1 + 0.55) * (0.35 * (t / DARK_S) + 0.65 * ease(t / DARK_S)))] as Track[],
      deepTop: sea,
      dark: [
        trip('opacity', [
          [0, 0],
          [DARK_S - 4, 0],
          [DARK_S, 1],
        ]),
      ] as Track[],
      beams: [
        { x: 0.1, r: 18, k: 0.34, o: 0.75, a: 0 },
        { x: 0.42, r: 4, k: 0.5, o: 0.95, a: 0.35 },
        { x: 0.84, r: -14, k: 0.38, o: 0.75, a: 0.7 },
      ].map((q) => ({
        box: { left: q.x * w - (q.k * w) / 2, top: -h * 0.5, width: q.k * w, height: h * 1.7 },
        tracks: [
          { clock: 'slow', at: steps(8), rotate: (v: number) => 180 + q.r + 4 * wave(v), ahead: q.a },
          { clock: 'slow', at: steps(8), opacity: (v: number) => q.o * (0.72 + 0.28 * wave(v)), times: 2, ahead: q.a },
          trip('opacity', [
            [0, 0],
            [0.7, 0],
            [2, 0.75],
            [5, 0.6],
            [9.5, 0],
          ]),
        ] as Track[],
      })),
      // he comes to look at the lure, bites, and turns down
      comes: [
        {
          clock: 'soon',
          at: [0, 0.2, 0.45, 0.62, 0.8, 0.9, 1],
          x: (v: number) => (v >= 1 ? 0 : v >= 0.9 ? -w * 0.03 : v >= 0.8 ? -w * 0.075 : v >= 0.62 ? -w * 0.07 : v >= 0.45 ? -w * 0.16 : v >= 0.2 ? -w * 0.34 : -w * 0.3 - fish.width * 0.6),
          y: (v: number) => (v >= 0.9 ? 0 : v >= 0.62 ? h * 0.03 : v >= 0.45 ? h * 0.05 : h * 0.03),
        },
      ] as Track[],
      way: [
        trip('x', wayX),
        trip('y', wayY),
        trip('rotate', [
          [0, 0],
          [0.18, -6],
          [0.5, 8],
          [0.95, 34],
          [1.5, NOSE + 5],
          [2.2, NOSE],
        ]),
        TUG,
        FIGHT,
      ] as Track[],
      bite: lure,
      // before the bite the line hangs straight; afterwards it runs from the mouth to the rod
      still: { left: rod.x - 0.6, top: rod.y, width: 1.2, height: lure.y - 1.2 * s - rod.y },
      taut: { left: lure.x, top: lure.y - 1, width: BAR, height: 2 },
      tautTracks: [
        trip('opacity', [
          [0, 0],
          [0.05, 0],
          [0.051, 1],
        ]),
        trip('x', wayX),
        trip('y', wayY),
        TUG,
        curve('rotate', 0, 3, 30, (t) => toRod(t).turn),
        curve('scaleX', 0, 3, 30, (t) => toRod(t).long),
        {
          clock: 'crash',
          at: [0, SNAP, 0.02, 0.45, 0.6, 1],
          opacity: (v: number) => (v <= 0.02 ? 1 : v <= 0.45 ? 0.9 : 0),
          y: (v: number) => (v < 0.01 ? 0 : -h * 1.7 * v),
          x: (v: number) => (v < 0.01 ? 0 : w * 0.25 * v),
          rotate: (v: number) => (v < 0.01 ? 0 : 24 * Math.min(1, v * 2)),
        },
      ] as Track[],
      // where the line parts
      snapAt: { x: end.x - h * 0.012, y: end.y - h * 0.3 },
      swimmers: [
        swim(A.shoal, 0.42, 173 / 384, 0.22, [
          [2.6, 6.2],
          [12.5, 16],
          [30, 34],
        ]),
        swim(
          A.whale,
          1.15,
          239 / 606,
          0.34,
          [
            [6.2, 12.4],
            [38, 45],
            [80, 88],
          ],
          false,
        ),
        swim(A.shoal, 0.3, 173 / 384, 0.66, [
          [5, 9],
          [21, 25],
          [52, 56],
        ]),
      ],
      jellies: [
        {
          x: 0.13,
          k: 0.19,
          a: 0,
          t: [
            [10.5, 16],
            [23, 29],
            [47, 54],
            [70, 78],
          ],
        },
        {
          x: 0.8,
          k: 0.14,
          a: 0.4,
          t: [
            [13, 19],
            [33, 39],
            [60, 67],
          ],
        },
        {
          x: 0.3,
          k: 0.1,
          a: 0.7,
          t: [
            [17, 23],
            [41, 47],
            [90, 97],
          ],
        },
      ].map((j) => {
        const jw = j.k * unit;
        return {
          ahead: j.a,
          box: { left: j.x * w - jw / 2, top: 0, width: jw, height: (jw * 214) / 133 },
          tracks: [passes('y', j.t as [number, number][], h + 6, -(jw * 214) / 133 - 8), { clock: 'slow', at: steps(8), x: (v: number) => 8 * wave(v + j.a) }] as Track[],
        };
      }),
      rush: [
        trip('opacity', [
          [0, 0],
          [0.8, 0],
          [2.2, 0.9],
        ]),
        FLY,
      ] as Track[],
      fine: [
        trip('opacity', [
          [0, 0.35],
          [1, 0.5],
          [3, 0.8],
        ]),
      ] as Track[],
      glow: [
        trip('opacity', [
          [0, 0],
          [9, 0],
          [15, 0.5],
        ]),
      ] as Track[],
      dart: DART(w, h),
    };
  }, [h, w]);
  const { s, fish, sea } = L;
  const whole = { left: 0, top: 0, width: w, height: h };
  const size = { left: 0, top: 0, width: fish.width, height: fish.height };
  const bub = Math.max(w, 412);
  return (
    <Group clocks={clocks} tracks={JOLT} box={whole}>
      <Group clocks={clocks} tracks={L.deep} box={{ left: -10, top: L.deepTop, width: w + 20, height: h * DEEP }}>
        <View style={{ position: 'absolute', left: 0, right: 0, top: -h * 4, height: h * 4 + 1, backgroundColor: '#3ecfc4' }} />
        <Fill src={A.deep} />
      </Group>
      {L.beams.map((q, i) => (
        <Pic key={i} clocks={clocks} src={A.beam} box={q.box} tracks={q.tracks} />
      ))}
      <Belt clocks={clocks} clock="fine" src={A.bubbles} tile={bub * 0.8} across={bub * 0.62} view={h} way="up" tracks={L.fine} />
      <Belt clocks={clocks} clock="fine" src={A.bubbles} tile={bub * 0.8} across={bub * 0.62} view={h} way="up" tracks={L.fine} offset={bub * 0.6} />
      {L.swimmers.map((q, i) => (
        <Group key={i} clocks={clocks} tracks={q.tracks} box={q.box}>
          <Fill src={q.src} style={q.flip ? styles.flip : undefined} />
        </Group>
      ))}
      {L.jellies.map((q, i) => (
        <FilmAt key={i} clocks={clocks} clock="jelly" src={A.jelly} sheet={JELLY} ahead={q.ahead} box={q.box} tracks={q.tracks} />
      ))}
      <Group clocks={clocks} tracks={L.glow} box={{ left: w * 0.47 - h * 0.6, top: h * 0.56 - h * 0.6, width: h * 1.2, height: h * 1.2 }}>
        <Fill src={GLOW.cyan} />
      </Group>

      <Group clocks={clocks} tracks={L.rise} box={whole}>
        <Fill src={A.under} style={{ left: -8, top: sea, width: w + 16, height: h * 0.4 }} />
        <View style={[styles.cut, { height: sea + 2, top: 0, left: -12, width: w + 24 }]}>
          <Fill src={A.sky} />
          <LinearGradient colors={['rgba(255,236,170,0)', 'rgba(255,236,170,0.55)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: h * 0.1 }} />
        </View>
        <LinearGradient
          colors={['#a5607f', '#4a7793', '#1f6f88', '#2aa3ae']}
          locations={[0, 0.34, 0.72, 1]}
          style={{ position: 'absolute', left: -12, right: -12, top: sea - h * 0.05, height: h * 0.085 }}
        />
        {L.waves.slice(0, 2).map((q) => (
          <WaveBand key={q.clock} q={q} w={w} clocks={clocks} />
        ))}
        <Group clocks={clocks} tracks={ROCK} box={L.boat} origin={[-BOAT[0] * L.b, BOAT[3] * L.b]}>
          <Fill src={A.boat} />
        </Group>
      </Group>
      <Group clocks={clocks} tracks={HUNGRY} box={whole}>
        <Group clocks={clocks} tracks={ROCK} box={whole} origin={[L.rod.x, h * 0.6]}>
          <View style={[styles.line, L.still]} />
          <View style={{ position: 'absolute', ...L.lureBox }}>
            <Fill src={A.lure} />
          </View>
        </Group>
      </Group>

      <Group clocks={clocks} tracks={L.tautTracks} box={L.taut} origin={[0, 1]}>
        <Group clocks={clocks} tracks={TREMBLE} box={{ left: 0, top: 0, width: BAR, height: 2 }}>
          <View style={styles.taut} />
        </Group>
      </Group>
      <Group clocks={clocks} tracks={L.comes} box={whole}>
        <Group clocks={clocks} tracks={L.way} box={{ ...fish, left: L.bite.x - L.mouth[0], top: L.bite.y - L.mouth[1] }} origin={L.mouth}>
          <Group clocks={clocks} tracks={L.dart} box={size}>
            <Group clocks={clocks} tracks={HUNGRY} box={size}>
              <Film clocks={clocks} clock="calm" src={A.free} sheet={FISH} w={fish.width} h={fish.height} />
            </Group>
            <Group clocks={clocks} tracks={BITTEN} box={size}>
              <Film clocks={clocks} clock="fish" src={A.fish} sheet={FISH} w={fish.width} h={fish.height} />
            </Group>
          </Group>
        </Group>
      </Group>

      <Group clocks={clocks} tracks={L.rise} box={whole}>
        <View style={styles.front}>
          <WaveBand q={L.waves[2]} w={w} clocks={clocks} />
        </View>
      </Group>
      <Belt clocks={clocks} clock="rush" src={A.bubbles} tile={(bub * 560) / 412} across={bub} view={h} way="up" tracks={L.rush} />
      <Belt clocks={clocks} clock="rush" src={A.bubbles} tile={(bub * 1.7 * 560) / 412} across={bub * 1.7} view={h} way="up" times={1} tracks={L.rush} offset={-bub * 0.4} />
      <Snap clocks={clocks} x={L.snapAt.x} y={L.snapAt.y} d={h * 0.42} s={s} />
      <Group clocks={clocks} tracks={L.dark} box={whole}>
        <LinearGradient colors={['rgba(0,2,14,0.5)', 'rgba(0,2,14,0)', 'rgba(0,2,14,0.55)']} style={FILL} />
      </Group>
    </Group>
  );
});

/** A row of waves that rolls by and heaves. */
const WaveBand = memo(function WaveBand({ q, w, clocks }: { q: { src: number; tile: number; top: number; height: number; clock: string; tracks: Track[] }; w: number; clocks: SceneProps['clocks'] }) {
  return (
    <Group clocks={clocks} tracks={q.tracks} box={{ left: 0, top: q.top, width: w, height: q.height }}>
      <Belt clocks={clocks} clock={q.clock} src={q.src} tile={q.tile} across={q.height} view={w} way="left" />
    </Group>
  );
});

/** Where the line parts: a flash, two loose ends and a burst of bubbles. */
const Snap = memo(function Snap({ clocks, x, y, d }: { clocks: SceneProps['clocks']; x: number; y: number; d: number; s: number }) {
  const T = useMemo(
    () => ({
      flash: [{ clock: 'crash', at: [0, SNAP, 0.05, 0.3, 1], opacity: (v: number) => (v < SNAP / 2 ? 0 : v <= 0.05 ? 1 : 0), scale: (v: number) => 0.4 + 1.1 * Math.min(1, v / 0.3) }] as Track[],
      bits: Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * 2 * Math.PI + Math.sin(i * 7.3);
        const far = d * (0.35 + 0.4 * Math.abs(Math.sin(i * 3.1)));
        const r = 3 + 5 * Math.abs(Math.cos(i * 2.7));
        return {
          r,
          tracks: [
            {
              clock: 'crash',
              at: [0, SNAP, ...steps(10).map((u) => 0.02 + 0.7 * u), 1],
              x: (v: number) => Math.cos(a) * far * (1 - (1 - Math.min(1, v / 0.72)) ** 2.4),
              y: (v: number) => Math.sin(a) * far * (1 - (1 - Math.min(1, v / 0.72)) ** 2.4) - d * 0.7 * v * v,
              opacity: (v: number) => (v < SNAP / 2 || v > 0.9 ? 0 : 1 - v),
            },
          ] as Track[],
        };
      }),
    }),
    [d],
  );
  return (
    <>
      <Pic clocks={clocks} src={GLOW.white} box={{ left: x - d / 2, top: y - d / 2, width: d, height: d }} tracks={T.flash} />
      {T.bits.map((b, i) => (
        <Group key={i} clocks={clocks} tracks={b.tracks} box={{ left: x - b.r, top: y - b.r, width: 2 * b.r, height: 2 * b.r }}>
          <View style={styles.bubble} />
        </Group>
      ))}
    </>
  );
});

export const BIGCATCH_GAME: CrashGame = {
  path: '/big-catch',
  name: 'Big Catch',
  key: 'bigcatch',
  logo: { src: require('../../../assets/bigcatch/logo.webp'), aspect: 445 / 84, label: 'Big Catch' },
  theme: {
    back: '#03202E',
    head: ['#0C5A74', '#053346'],
    edge: '#3BB8CC',
    panel: ['#0C4258', '#082F42', '#05212F'],
    panelEdge: '#1F7C94',
    well: '#041A26',
    accent: '#7CF2E0',
    text: '#FFFFFF',
    dim: '#93BECB',
  },
  ink: 'white',
  glow: ['blue', 'cyan', 'green'],
  rounds: { flame: 1000, swell: 4200, wave0: 26000, wave1: 17000, wave2: 11000, calm: 1500, fish: 560, sway: 3800, hum: 90, slow: 9000, fine: 9000, rush: 1500, jelly: 1700 },
  Scene,
  flash: null,
  crashMs: 1700,
  numberAt: 0.27,
  gauge: { icon: 'arrow-down-bold', unit: 'm deep', value: (t) => 4 + 6 * t ** 1.35 },
  half: { button: '½ REEL' },
  featureTone: 'cyan',
  words: {
    wait: 'NEXT CAST IN',
    down: 'LINE SNAPPED!',
    lost: 'LINE SNAPPED',
    waiting: 'Waiting for the next cast',
    during: 'while the fish is on the line',
    bet: 'Choose the amount and tap BET before the cast.',
    watch: 'The fish dives deeper and the multiplier grows from 1.00x. Your win grows with it.',
    cash: 'Tap CASH OUT before the line snaps. You win your bet × the multiplier at that moment. If it snaps first, the bet is lost.',
    more: '½ REEL banks half your stake at the live multiplier and leaves the other half on the line — once per bet.',
  },
};
const styles = StyleSheet.create({
  flip: { transform: [{ scaleX: -1 }] },
  cut: { position: 'absolute', overflow: 'hidden' },
  line: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.85)' },
  taut: { flex: 1, backgroundColor: 'rgba(232,252,255,0.92)', borderRadius: 1 },
  front: { ...FILL, opacity: 0.94 },
  bubble: { flex: 1, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)', backgroundColor: 'rgba(190,250,255,0.35)' },
});
