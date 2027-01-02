import React, { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { type Track } from '../../components/motion/Motion';
import { type Box, Film, FilmAt, Fill, Group, Pic } from '../../premium/Film';
import { GLOW } from '../../premium/glows';
import { SNAP, ease, steps, wave } from '../../premium/tracks';
import { Belt, Boom, FLY, Flame, Tiles, curve, drift, passes, trip } from './scene';
import type { CrashGame, SceneProps } from './types';

/*
 * Airship: a striped zeppelin casts off from its mast over an old town in the evening and sails up into a thunderstorm; a lightning ends
 * it. 3D renders and paintings of our own (scripts/art/premium: airship.py, places.py, things.py, pack_crash.py). `s` pixels = one metre
 * of the ship.
 */
const A = {
  sky: require('../../../assets/airship/sky.webp'),
  far: require('../../../assets/airship/far.webp'),
  near: require('../../../assets/airship/near.webp'),
  ship: require('../../../assets/airship/ship.webp'),
  mast: require('../../../assets/airship/mast.webp'),
  balloon: require('../../../assets/airship/balloon.webp'),
  birds: require('../../../assets/airship/birds.webp'),
  cloud: [require('../../../assets/airship/cloud0.webp'), require('../../../assets/airship/cloud1.webp')],
  storm: [require('../../../assets/airship/storm0.webp'), require('../../../assets/airship/storm1.webp')],
  bolt: [require('../../../assets/airship/bolt0.webp'), require('../../../assets/airship/bolt1.webp')],
  bits: require('../../../assets/airship/bits.webp'),
  wind: require('../../../assets/premium/wind.webp'),
  stars: require('../../../assets/limbo/stars.webp'),
  mist: require('../../../assets/premium/mist.webp'),
};
const SHIP = { n: 12, cols: 3 };
const BIRD = { n: 8, cols: 8 };
/** The ship's window in metres: left, bottom, right, top. */
const BOX = [-25.6, -10.4, 20.6, 8.4] as const;
const SKY = 3.2;
const NIGHT_S = 15;

const BOB: Track[] = [{ clock: 'sway', at: steps(16), rotate: (v) => 1.1 * wave(v + 0.2), y: (v) => 3 * wave(v), x: (v) => 2 * wave(v + 0.4) }];
/** The stroke: the bolt flickers, then the ship burns and goes down. */
const BOLT: Track[] = [
  { clock: 'crash', at: [0, SNAP, 0.05, 0.06, 0.09, 0.1, 0.17, 0.2, 1], opacity: (v) => (v < SNAP / 2 ? 0 : v <= 0.05 ? 1 : v <= 0.061 ? 0.25 : v <= 0.09 ? 0.3 : v <= 0.17 ? 1 : 0) },
];
const BOLT2: Track[] = [{ clock: 'crash', at: [0, 0.05, 0.06, 0.14, 0.16, 1], opacity: (v) => (v === 0.06 || v === 0.14 ? 0.85 : 0) }];
const BURN: Track[] = [{ clock: 'crash', at: [0, 0.06, 0.16, 1], opacity: (v) => (v <= 0.06 ? 0 : 1), scale: (v) => (v <= 0.06 ? 0.3 : v <= 0.16 ? 0.8 : 1.15) }];
/** The whole sky lights up behind the ship. */
const SKYLIT: Track[] = [
  { clock: 'crash', at: [0, SNAP, 0.05, 0.06, 0.09, 0.1, 0.16, 0.3, 1], opacity: (v) => (v < SNAP / 2 ? 0 : v <= 0.05 ? 0.85 : v <= 0.091 ? 0.25 : v <= 0.101 ? 0.8 : v <= 0.16 ? 0.5 : 0) },
];
/** Lightning far away in the storm. */
const SHEET: Track[] = [
  { clock: 'storm', at: [0, 0.3, 0.305, 0.315, 0.325, 0.36, 0.71, 0.715, 0.73, 1], opacity: (v) => (v === 0.305 || v === 0.715 ? 0.95 : v === 0.315 ? 0.3 : v === 0.325 ? 0.8 : 0) },
  trip('opacity', [
    [0, 0],
    [7.5, 0],
    [10.5, 1],
  ]),
];
const FARBOLT: Track[] = [
  { clock: 'storm', at: [0, 0.3, 0.304, 0.33, 0.345, 1], opacity: (v) => (v === 0.304 || v === 0.33 ? 0.85 : 0) },
  trip('opacity', [
    [0, 0],
    [7.5, 0],
    [10.5, 1],
  ]),
];

const Scene = memo(function Scene({ w, h, clocks }: SceneProps) {
  const L = useMemo(() => {
    const s = Math.min(w * 0.64, h * 0.98) / 46.2;
    const mid = { x: w * 0.5, y: h * 0.61 };
    const ship: Box = { left: mid.x + BOX[0] * s, top: mid.y - BOX[3] * s, width: (BOX[2] - BOX[0]) * s, height: (BOX[3] - BOX[1]) * s };
    const farH = Math.max(h * 0.64, (w * 1.04 * 121) / 300);
    const nearH = h * 0.34;
    const nose = mid.x + 20.2 * s;
    const mast = { k: s * 0.82 };
    const cw = Math.max(w, h * 1.1);
    const storm = (i: number, y: number, k: number, ahead: number, clock: string) => ({
      src: A.storm[i],
      box: { left: 0, top: y * h, width: cw * k, height: (cw * k * 240) / 520 },
      tracks: [
        drift(clock, w + 12, -cw * k - 12, ahead),
        trip('opacity', [
          [0, 0],
          [6.5, 0],
          [10.5, 0.97],
        ]),
        trip('y', [
          [0, h * 0.5],
          [6.5, h * 0.4],
          [11, 0],
        ]),
      ] as Track[],
    });
    return {
      s,
      ship,
      sky: [curve('y', 0, NIGHT_S, 16, (t) => h * (SKY - 1) * ease(Math.min(1, t / NIGHT_S)) ** 0.9)] as Track[],
      far: { tile: (farH * 300) / 121, h: farH, tracks: [curve('x', 0, 10, 10, (t) => -w * 0.016 * t * Math.min(1, 0.4 + t / 3)), curve('y', 0, 7, 12, (t) => h * 0.0205 * t * t)] as Track[] },
      near: { tile: (nearH * 300) / 71, h: nearH, tracks: [curve('x', 0, 6, 10, (t) => -w * 0.05 * t * Math.min(1, 0.4 + t / 3)), curve('y', 0, 4.5, 10, (t) => h * 0.046 * t * t)] as Track[] },
      mast: {
        box: { left: nose - 1.9 * mast.k, top: mid.y - 59.2 * mast.k + 59.2 * mast.k - 7.2 * mast.k, width: 17.5 * mast.k, height: 66 * mast.k },
        tracks: [curve('y', 0, 5, 12, (t) => h * 0.052 * t * t), curve('x', 0, 5, 10, (t) => -w * 0.03 * t * t)] as Track[],
      },
      climb: [
        trip('y', [
          [0, 0],
          [0.8, -h * 0.018],
          [1.8, -h * 0.042],
          [3, -h * 0.03],
          [5, 0],
        ]),
        trip('rotate', [
          [0, 0],
          [1, -2.5],
          [2.4, -5.5],
          [5, -3.5],
          [14, -2],
        ]),
      ] as Track[],
      fall: [
        { clock: 'crash', at: steps(18), y: (v: number) => h * 0.72 * Math.max(0, v - 0.12) ** 1.9, x: (v: number) => w * 0.05 * v, rotate: (v: number) => 24 * Math.max(0, v - 0.08) ** 1.3 },
        { clock: 'crash', at: [0, 0.86, 1], opacity: (v: number) => (v > 0.9 ? 0 : 1) },
      ] as Track[],
      balloons: [
        {
          box: { left: w * 0.1, top: h * 0.36, width: h * 0.15, height: (h * 0.15 * 16) / 10 },
          tracks: [{ clock: 'sway', at: steps(8), y: (v: number) => 3 * wave(v + 0.5) }, curve('y', 0, 6, 8, (t) => h * 0.028 * t * t), curve('x', 0, 6, 6, (t) => -w * 0.02 * t)] as Track[],
        },
        {
          box: { left: w * 0.83, top: h * 0.19, width: h * 0.075, height: (h * 0.075 * 16) / 10 },
          tracks: [{ clock: 'sway', at: steps(8), y: (v: number) => 2 * wave(v) }, curve('y', 0, 7, 8, (t) => h * 0.02 * t * t), curve('x', 0, 7, 6, (t) => -w * 0.012 * t)] as Track[],
        },
      ],
      birds: [0, 1, 2, 3, 4].map((i) => {
        const d = (i === 2 ? 30 : 24) * Math.min(1.5, h / 290);
        return {
          ahead: i * 0.23,
          box: { left: 0, top: h * (0.2 + 0.045 * Math.abs(i - 2)), width: d, height: (d * 5) / 6.2 },
          tracks: [drift('flock', -60 - 26 * i, w + 130 - 26 * i), curve('y', 0, 6, 8, (t) => h * 0.022 * t * t)] as Track[],
        };
      }),
      clouds: [
        { i: 0, k: 0.5, y: 0.1, ahead: 0.55 },
        { i: 1, k: 0.36, y: 0.24, ahead: 0.05 },
      ].map((c) => ({
        src: A.cloud[c.i],
        box: { left: 0, top: c.y * h, width: cw * c.k, height: cw * c.k * 0.46 },
        tracks: [drift('far', w + 8, -cw * c.k - 8, c.ahead), curve('y', 0, 7, 8, (t) => h * 0.02 * t * t)] as Track[],
      })),
      near2: [
        { i: 1, k: 1.0, y: 0.55, t: [[2.4, 4.3]], front: true },
        { i: 0, k: 0.9, y: 0.16, t: [[3.4, 5.6]], front: false },
        { i: 0, k: 1.3, y: 0.34, t: [[4.9, 6.6]], front: true },
        { i: 1, k: 1.1, y: 0.02, t: [[6, 8.2]], front: false },
      ].map((c) => ({
        src: A.cloud[c.i],
        front: c.front,
        box: { left: 0, top: c.y * h, width: cw * c.k, height: cw * c.k * 0.46 },
        tracks: [
          passes('x', c.t as [number, number][], w + 6, -cw * c.k - 6),
          trip('y', [
            [0, 0],
            [c.t[0][0], -h * 0.1],
            [c.t[0][1], h * 0.16],
          ]),
        ] as Track[],
      })),
      storms: [storm(0, -0.16, 1.05, 0.1, 'storm1'), storm(1, -0.12, 0.9, 0.6, 'storm1')],
      under: [storm(1, 0.62, 1.15, 0.35, 'storm2'), storm(0, 0.66, 1.25, 0.85, 'storm2')],
      stars: [
        trip('opacity', [
          [0, 0],
          [8, 0],
          [14, 0.8],
        ]),
      ] as Track[],
      wind: [
        trip('opacity', [
          [0, 0],
          [1.5, 0],
          [4, 0.4],
          [14, 0.75],
        ]),
        FLY,
      ] as Track[],
    };
  }, [h, w]);
  const { s, ship } = L;
  const long = Math.max(w, 412);
  const hull = { x: ship.width * (25.6 / 46.2), y: ship.height * (8.4 / 18.8) };
  return (
    <Group clocks={clocks} tracks={QUAKE} box={{ left: 0, top: 0, width: w, height: h }}>
      <Pic clocks={clocks} src={A.sky} box={{ left: -10, top: -h * (SKY - 1), width: w + 20, height: h * SKY }} tracks={L.sky} />
      <Belt clocks={clocks} clock="stars" src={A.stars} tile={long} across={long} view={w} way="left" tracks={L.stars} />
      <Group clocks={clocks} tracks={SHEET} box={{ left: w * 0.3, top: -h * 0.25, width: w * 0.9, height: h * 0.9 }}>
        <Fill src={GLOW.violet} />
      </Group>
      <Pic clocks={clocks} src={A.bolt[1]} box={{ left: w * 0.66, top: -h * 0.06, width: h * 0.36, height: h * 0.5 }} tracks={FARBOLT} />
      {L.clouds.map((c, i) => (
        <Pic key={i} clocks={clocks} src={c.src} box={c.box} tracks={c.tracks} />
      ))}
      <Tiles clocks={clocks} src={A.far} tile={L.far.tile} n={Math.ceil((w * 1.2) / L.far.tile) + 1} top={h - L.far.h + 2} height={L.far.h} tracks={L.far.tracks} />
      {L.balloons.map((b, i) => (
        <Pic key={i} clocks={clocks} src={A.balloon} box={b.box} tracks={b.tracks} />
      ))}
      {L.birds.map((b, i) => (
        <FilmAt key={i} clocks={clocks} clock="wing" src={A.birds} sheet={BIRD} ahead={b.ahead} box={b.box} tracks={b.tracks} />
      ))}
      <Tiles clocks={clocks} src={A.near} tile={L.near.tile} n={Math.ceil((w * 1.4) / L.near.tile) + 1} top={h - L.near.h + 2} height={L.near.h} tracks={L.near.tracks} />
      {L.near2.map((c, i) => !c.front && <Pic key={i} clocks={clocks} src={c.src} box={c.box} tracks={c.tracks} />)}
      {L.storms.map((c, i) => (
        <Pic key={i} clocks={clocks} src={c.src} box={c.box} tracks={c.tracks} />
      ))}
      <Group clocks={clocks} tracks={L.mast.tracks} box={L.mast.box}>
        <Fill src={A.mast} style={styles.flip} />
      </Group>
      <Belt clocks={clocks} clock="wind" src={A.wind} tile={long * 1.4} across={h} view={w} way="left" tracks={L.wind} />
      <Group clocks={clocks} tracks={SKYLIT} box={{ left: -12, top: -12, width: w + 24, height: h + 24 }}>
        <View style={styles.lit} />
      </Group>

      <Group clocks={clocks} tracks={L.climb} box={ship}>
        <Group clocks={clocks} tracks={BOB} box={{ left: 0, top: 0, width: ship.width, height: ship.height }}>
          <Group clocks={clocks} tracks={L.fall} box={{ left: 0, top: 0, width: ship.width, height: ship.height }} origin={[hull.x, hull.y]}>
            <Film clocks={clocks} clock="ship" src={A.ship} sheet={SHIP} w={ship.width} h={ship.height} />
            <Group clocks={clocks} tracks={BURN} box={{ left: 0, top: 0, width: ship.width, height: ship.height }} origin={[hull.x, hull.y]}>
              <Fill src={GLOW.orange} style={{ left: hull.x - 22 * s, top: hull.y - 16 * s, width: 44 * s, height: 32 * s }} />
              {[-9, 1, 9].map((x, i) => (
                <View key={x} style={{ position: 'absolute', left: hull.x + x * s, top: hull.y + (i === 1 ? 3 : 1) * s, width: 0, height: 0, transform: [{ rotate: `${180 + (i - 1) * 7}deg` }] }}>
                  <Flame clocks={clocks} x={0} y={-2 * s} wide={(i === 1 ? 7 : 5) * s} long={(i === 1 ? 26 : 19) * s} ahead={i * 0.31} />
                </View>
              ))}
            </Group>
          </Group>
        </Group>
        <Boom clocks={clocks} x={hull.x} y={hull.y} d={Math.min(w * 0.8, h)} reach={0.9} pieces={A.bits} big={2} />
      </Group>
      {L.near2.map((c, i) => c.front && <Pic key={i} clocks={clocks} src={c.src} box={c.box} tracks={c.tracks} />)}
      {L.under.map((c, i) => (
        <Pic key={i} clocks={clocks} src={c.src} box={c.box} tracks={c.tracks} />
      ))}
      <Pic clocks={clocks} src={A.bolt[1]} box={{ left: w * 0.5 - h * 0.5, top: -8, width: h * 0.52, height: h * 0.72 }} tracks={BOLT2} />
      <Pic clocks={clocks} src={A.bolt[0]} box={{ left: w * 0.5 - h * 0.24, top: -8, width: h * 0.48, height: h * 0.61 }} tracks={BOLT} />
    </Group>
  );
});
/** Only the stroke shakes the picture: an airship casts off gently. */
const QUAKE: Track[] = [
  {
    clock: 'crash',
    at: [0, ...steps(22).map((u) => 0.01 + 0.5 * u), 1],
    x: (v) => (v <= 0.01 || v >= 0.5 ? 0 : Math.sin(v * 160) * 8 * (1 - 2 * v)),
    y: (v) => (v <= 0.01 || v >= 0.5 ? 0 : Math.cos(v * 131) * 6 * (1 - 2 * v)),
  },
];

export const AIRSHIP_GAME: CrashGame = {
  path: '/airship',
  name: 'Airship',
  key: 'airship',
  logo: { src: require('../../../assets/airship/logo.webp'), aspect: 430 / 100, label: 'Airship' },
  theme: {
    back: '#1A1030',
    head: ['#5A2A3E', '#2A1430'],
    edge: '#C98A4A',
    panel: ['#3E2038', '#2A1530', '#1D0F26'],
    panelEdge: '#7A4A4E',
    well: '#170B20',
    accent: '#FFC864',
    text: '#FFFFFF',
    dim: '#C4A6B4',
  },
  ink: 'white',
  glow: ['violet', 'orange', 'gold'],
  rounds: { flame: 700, ship: 620, sway: 5600, far: 60000, wing: 720, flock: 17000, storm: 6400, storm1: 26000, storm2: 17000, wind: 1500, stars: 60000 },
  Scene,
  flash: null,
  crashMs: 1900,
  numberAt: 0.27,
  gauge: { label: 'ALT', unit: 'm', value: (t) => 60 + 34 * t ** 1.5 },
  words: {
    wait: 'CASTING OFF IN',
    down: 'STRUCK BY LIGHTNING!',
    lost: 'STRUCK DOWN',
    waiting: 'Waiting to cast off',
    during: 'while the airship is aloft',
    bet: 'Choose the amount and tap BET before the airship casts off.',
    watch: 'The airship rises and the multiplier grows from 1.00x. Your win grows with it.',
    cash: 'Tap CASH OUT before the lightning strikes. You win your bet × the multiplier at that moment. If it strikes first, the bet is lost.',
    more: '',
  },
};
const styles = StyleSheet.create({ flip: { transform: [{ scaleX: -1 }] }, lit: { flex: 1, backgroundColor: '#C9CCFF' } });
