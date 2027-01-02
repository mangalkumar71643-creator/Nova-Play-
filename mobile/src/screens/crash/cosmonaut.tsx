import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { type Track } from '../../components/motion/Motion';
import { type Box, Film, Fill, Group, Pic } from '../../premium/Film';
import { GLOW } from '../../premium/glows';
import { steps, wave } from '../../premium/tracks';
import { Belt, FLY, Flame, LaunchSmoke, curve, passes, sec, trip } from './scene';
import type { CrashGame, SceneProps } from './types';

/*
 * Cosmonaut: a space walker with a jet pack leaves the moon and flies past a station, satellites, rocks and worlds until the fuel is
 * gone. 3D renders and paintings of our own (scripts/art/premium: astronaut.py, places.py, things.py, pack_crash.py). `s` pixels = one
 * decimetre of the man.
 */
const A = {
  sky: require('../../../assets/cosmonaut/sky.webp'),
  ground: require('../../../assets/cosmonaut/ground.webp'),
  earth: require('../../../assets/cosmonaut/earth.webp'),
  man: require('../../../assets/cosmonaut/man.webp'),
  stand: require('../../../assets/cosmonaut/stand.webp'),
  station: require('../../../assets/cosmonaut/station.webp'),
  satellite: require('../../../assets/cosmonaut/satellite.webp'),
  rock: [require('../../../assets/cosmonaut/rock0.webp'), require('../../../assets/cosmonaut/rock1.webp')],
  ringed: require('../../../assets/limbo/ringed.webp'),
  red: require('../../../assets/limbo/red.webp'),
  stars: require('../../../assets/limbo/stars.webp'),
  streaks: require('../../../assets/limbo/streaks.webp'),
  shade: require('../../../assets/premium/shade.webp'),
  mist: require('../../../assets/premium/mist.webp'),
};
const MAN = { n: 16, cols: 8 };
/** The man's window in decimetres: left, bottom, right, top; his boots stand at FOOT. */
const BOX = [-7.6, -13.3, 7.6, 11.3] as const;
const FOOT = -11.6;
/** The moon's plain: metres. The picture is 60 m wide. */
const GROUND = [-30, -6.2, 30, 15.5] as const;

const STAND: Track[] = [
  { clock: 'trip', at: [0, sec(0.28), sec(0.42), 1], opacity: (v) => (v <= sec(0.28) ? 1 : 0) },
  { clock: 'breath', at: steps(8), y: (v) => 0.8 * wave(v) },
];
const FLIES: Track[] = [{ clock: 'trip', at: [0, sec(0.28), sec(0.42), 1], opacity: (v) => (v <= sec(0.28) ? 0 : 1) }];
const SWAY: Track[] = [{ clock: 'sway', at: steps(16), rotate: (v) => 2.6 * wave(v + 0.25), y: (v) => 4 * wave(v * 2), x: (v) => 5 * wave(v) }];
/** The last drops: the flames cough and die, then he tumbles away into the dark. */
const COUGH: Track[] = [
  trip('scale', [
    [0, 0.3],
    [0.25, 0.9],
    [0.8, 1],
  ]),
  trip('opacity', [
    [0, 0],
    [0.04, 1],
  ]),
  {
    clock: 'crash',
    at: [0, 0.02, 0.05, 0.08, 0.11, 0.14, 0.18, 0.2, 1],
    opacity: (v) => (v >= 0.2 ? 0 : v === 0.02 || v === 0.08 || v === 0.14 ? 0.25 : v === 0.18 ? 0.1 : 0.9),
    scale: (v) => 1 - 0.55 * Math.min(1, v / 0.2),
  },
];
const BLAZE: Track[] = [{ clock: 'flame', at: [0, 0.2, 0.4, 0.6, 0.8, 1], opacity: (v) => (v === 0.2 || v === 0.6 ? 0.6 : 0.85), times: 2 }];

const Scene = memo(function Scene({ w, h, clocks }: SceneProps) {
  const L = useMemo(() => {
    const s = Math.min((h * 0.48) / 24.6, (w * 0.34) / 15.2);
    const m = Math.max((w * 1.3) / 60, (h * 0.66) / 21.7);
    const foot = h * 0.925;
    const man: Box = { left: w / 2 + BOX[0] * s, top: foot + FOOT * s - (BOX[3] - 0) * s + 0, width: 15.2 * s, height: 24.6 * s };
    man.top = foot - (BOX[3] - FOOT) * s;
    const up = h * 0.58 - (man.top + man.height * 0.5); // to his place in the flight
    const gw = 60 * m;
    const unit = Math.min(w, h * 1.3);
    const pass = (src: number, x: number, k: number, r: number, t: [number, number][], spin = 0, clock = 'turn') => {
      const d = k * unit;
      return {
        src,
        box: { left: x * w - d / 2, top: 0, width: d, height: d * r },
        tracks: [passes('y', t, -d * Math.max(r, 0.8) - 8, h + d * 0.3), ...(spin ? [{ clock, at: [0, 1], rotate: (v: number) => spin * v }] : [])] as Track[],
      };
    };
    return {
      s,
      man,
      ground: { left: w / 2 - gw / 2, top: h - (15.5 + 3.4) * m, width: gw, height: 21.7 * m },
      fall: [curve('y', 0, 3.6, 14, (t) => h * 0.105 * t * t + h * 0.02 * t)] as Track[],
      climb: [
        trip('y', [
          [0, 0],
          [0.3, -2],
          [0.8, up * 0.28 - 4],
          [1.5, up * 0.86 - 8],
          [2.2, up - 12],
          [3.4, up],
        ]),
        trip('scale', [
          [0, 1],
          [0.6, 1],
          [3, 1.06],
        ]),
      ] as Track[],
      earth: { d: Math.min(w * 0.5, h * 0.72), tracks: [{ clock: 'slow', at: steps(8), y: (v: number) => 3 * wave(v) }, curve('y', 0, 20, 14, (t) => h * 0.95 * (t / 20) ** 1.25)] as Track[] },
      tumble: [
        {
          clock: 'crash',
          at: steps(20),
          rotate: (v: number) => 330 * Math.max(0, v - 0.12) ** 1.25,
          x: (v: number) => w * 0.3 * Math.max(0, v - 0.1) ** 1.4,
          y: (v: number) => h * 0.1 * Math.max(0, v - 0.1) - h * 0.14 * Math.max(0, v - 0.1) ** 2,
          scale: (v: number) => 1 - 0.68 * Math.max(0, v - 0.1) ** 1.2,
        },
      ] as Track[],
      puffs: [0, 1, 2, 3, 4].map((i) => ({
        box: { left: w / 2 + (i % 2 ? 2.6 : -2.6) * s - 3 * s, top: h * 0.58 + (1 + i) * s, width: 6 * s, height: 6 * s },
        tracks: [
          {
            clock: 'crash',
            at: [0, 0.04 + i * 0.04, 0.1 + i * 0.04, 0.55 + i * 0.05, 1],
            opacity: (v: number) => (v <= 0.041 + i * 0.04 || v >= 0.55 + i * 0.05 ? 0 : 0.7),
            scale: (v: number) => 0.4 + 1.5 * v,
            y: (v: number) => 9 * s * v,
            x: (v: number) => (i % 2 ? 4 : -4) * s * v,
          },
        ] as Track[],
      })),
      things: [
        pass(
          A.station,
          0.24,
          0.56,
          12 / 22,
          [
            [2.6, 7],
            [37, 43],
            [78, 86],
          ],
          10,
          'slow',
        ),
        pass(
          A.rock[0],
          0.83,
          0.13,
          0.875,
          [
            [5.2, 7.6],
            [22, 24.5],
            [51, 54],
          ],
          360,
        ),
        pass(
          A.satellite,
          0.79,
          0.32,
          6.8 / 11.2,
          [
            [7.4, 11.4],
            [45, 50],
            [92, 98],
          ],
          -14,
          'slow',
        ),
        pass(
          A.rock[1],
          0.15,
          0.18,
          0.875,
          [
            [9.4, 11.8],
            [27, 29.5],
            [60, 63],
          ],
          -360,
        ),
        pass(A.ringed, 0.2, 0.62, 365 / 614, [
          [11.8, 20],
          [55, 65],
          [100, 112],
        ]),
        pass(
          A.rock[0],
          0.7,
          0.09,
          0.875,
          [
            [13.5, 15.4],
            [33, 35],
            [68, 70],
          ],
          360,
        ),
        pass(A.red, 0.82, 0.24, 1, [
          [17.5, 26],
          [64, 74],
        ]),
      ],
      rush: [
        trip('opacity', [
          [0, 0],
          [1, 0],
          [3.4, 0.8],
          [12, 1],
        ]),
        FLY,
      ] as Track[],
      near: [
        trip('opacity', [
          [0, 0],
          [0.8, 0],
          [2.4, 1],
        ]),
        FLY,
      ] as Track[],
      still: [
        trip('opacity', [
          [0, 1],
          [1, 1],
          [2.4, 0.35],
        ]),
      ] as Track[],
    };
  }, [h, w]);
  const { s, man, ground } = L;
  const tile = Math.max(w, 412);
  const nozzle = { x: man.width / 2, y: (BOX[3] + 2.9) * s };
  return (
    <Group clocks={clocks} tracks={TREMBLE} box={{ left: 0, top: 0, width: w, height: h }}>
      <Belt clocks={clocks} clock="gas" src={A.sky} tile={Math.max(tile * 2, h * 1.02)} across={tile} view={h} way="down" />
      <Group clocks={clocks} tracks={L.still} box={{ left: 0, top: 0, width: tile, height: (tile * 640) / 412 }}>
        <Fill src={A.stars} />
      </Group>
      <Pic clocks={clocks} src={A.earth} box={{ left: w * 0.99 - L.earth.d * 0.86, top: h * 0.1, width: L.earth.d, height: L.earth.d }} tracks={L.earth.tracks} />
      {L.things.map((p, i) => (
        <Pic key={i} clocks={clocks} src={p.src} box={p.box} tracks={p.tracks} />
      ))}
      <Belt clocks={clocks} clock="near" src={A.stars} tile={(tile * 640) / 412} across={tile} view={h} way="down" tracks={L.near} />
      <Belt clocks={clocks} clock="rush" src={A.streaks} tile={(tile * 640) / 412} across={tile} view={h} way="down" tracks={L.rush} />
      <Group clocks={clocks} tracks={L.fall} box={{ left: 0, top: 0, width: w, height: h }}>
        <LinearGradient
          colors={['#6a6b7c', '#3a3b4c', '#1a1b28']}
          locations={[0, 0.5, 1]}
          style={{ position: 'absolute', left: -12, right: -12, top: ground.top + ground.height - 10 * (ground.width / 1224), height: h * 0.6 }}
        />
        <View style={{ position: 'absolute', ...ground }}>
          <Fill src={A.ground} />
        </View>
        <View style={{ position: 'absolute', left: w / 2 - 7 * s, top: h * 0.925 - 1.9 * s, width: 15 * s, height: 3.4 * s }}>
          <Fill src={A.shade} />
        </View>
        <LaunchSmoke clocks={clocks} x={w / 2} y={h * 0.95} w={Math.min(w, h * 1.2) * 0.8} />
      </Group>

      <Group clocks={clocks} tracks={L.climb} box={man}>
        <Group clocks={clocks} tracks={L.tumble} box={{ left: 0, top: 0, width: man.width, height: man.height }}>
          <Group clocks={clocks} tracks={SWAY_IN} box={{ left: 0, top: 0, width: man.width, height: man.height }}>
            <Group clocks={clocks} tracks={COUGH} box={{ left: 0, top: 0, width: man.width, height: man.height }} origin={[nozzle.x, nozzle.y]}>
              <Pic clocks={clocks} src={GLOW.orange} box={{ left: nozzle.x - 15 * s, top: nozzle.y - 6 * s, width: 30 * s, height: 32 * s }} tracks={BLAZE} />
              <Flame clocks={clocks} x={nozzle.x - 3.5 * s} y={nozzle.y - 0.6 * s} wide={2.7 * s} long={19 * s} ahead={0.45} />
              <Flame clocks={clocks} x={nozzle.x + 3.3 * s} y={nozzle.y - 0.6 * s} wide={2.7 * s} long={19 * s} />
            </Group>
            <Group clocks={clocks} tracks={STAND} box={{ left: 0, top: 0, width: man.width, height: man.height }}>
              <Fill src={A.stand} style={styles.flip} />
            </Group>
            <Group clocks={clocks} tracks={FLIES} box={{ left: 0, top: 0, width: man.width, height: man.height }}>
              <Film clocks={clocks} clock="man" src={A.man} sheet={MAN} w={man.width} h={man.height} />
            </Group>
          </Group>
        </Group>
      </Group>
      {L.puffs.map((p, i) => (
        <Pic key={i} clocks={clocks} src={A.mist} box={p.box} tracks={p.tracks} />
      ))}
    </Group>
  );
});
/** He floats only once he flies. */
const SWAY_IN: Track[] = [{ ...SWAY[0] }];
const TREMBLE: Track[] = [{ clock: 'trip', at: [...steps(26).map((u) => sec(0.05 + 1.5 * u)), 1], x: (v) => shiver(v * 120, 1), y: (v) => shiver(v * 120, 2) }];
function shiver(t: number, salt: number) {
  return t <= 0.051 || t >= 1.55 ? 0 : Math.sin(t * 83 + salt * 9) * 1.5 * (1 - t / 1.55);
}

export const COSMONAUT_GAME: CrashGame = {
  path: '/cosmonaut',
  name: 'Cosmonaut',
  key: 'cosmonaut',
  logo: { src: require('../../../assets/cosmonaut/logo.webp'), aspect: 460 / 68, label: 'Cosmonaut' },
  theme: {
    back: '#06061A',
    head: ['#2A1A66', '#120C34'],
    edge: '#7C5CE8',
    panel: ['#1E1650', '#140F38', '#0D0A26'],
    panelEdge: '#463A96',
    well: '#0A0820',
    accent: '#6EE0FF',
    text: '#FFFFFF',
    dim: '#A39ECB',
  },
  ink: 'ice',
  glow: ['blue', 'violet', 'pink'],
  rounds: { flame: 560, man: 4600, sway: 6000, breath: 3000, gas: 130000, near: 4200, rush: 850, slow: 24000, turn: 9000 },
  Scene,
  flash: null,
  crashMs: 2100,
  numberAt: 0.25,
  gauge: { icon: 'arrow-up-bold', unit: 'km', value: (t) => 90 * t ** 1.9 },
  half: { button: '½ OUT', auto: true },
  featureTone: 'violet',
  words: {
    wait: 'LIFT-OFF IN',
    down: 'OUT OF FUEL!',
    lost: 'OUT OF FUEL',
    waiting: 'Waiting for lift-off',
    during: 'while the cosmonaut is flying',
    bet: 'Choose the amount and tap BET before lift-off.',
    watch: 'The cosmonaut flies up and the multiplier grows from 1.00x. Your win grows with it.',
    cash: 'Tap CASH OUT before the fuel runs out. You win your bet × the multiplier at that moment. If it runs out first, the bet is lost.',
    more: '½ OUT banks half your stake at the live multiplier and leaves the other half flying — once per bet. Auto ½ does it for you at the multiplier you set.',
  },
};
const styles = StyleSheet.create({ flip: { transform: [{ scaleX: -1 }] } });
