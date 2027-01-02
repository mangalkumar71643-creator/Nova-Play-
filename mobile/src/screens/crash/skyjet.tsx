import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { type Track } from '../../components/motion/Motion';
import { type Box, Film, Fill, Group, Pic } from '../../premium/Film';
import { GLOW } from '../../premium/glows';
import { SNAP, ease, steps, wave } from '../../premium/tracks';
import { Belt, Boom, FLY, Flame, SHAKE, Tiles, WHOLE, curve, drift, passes, sec, trip } from './scene';
import type { CrashGame, SceneProps } from './types';

/*
 * Sky Jet: a fighter races down the runway of an airfield by the sea, climbs through the clouds and on to the edge of space. 3D renders
 * and paintings of our own (scripts/art/premium: jet.py, places.py, hills.py, pack_crash.py). `s` pixels = one metre of the jet.
 */
const A = {
  sky: require('../../../assets/skyjet/sky.webp'),
  hills: require('../../../assets/skyjet/hills.webp'),
  airfield: require('../../../assets/skyjet/airfield.webp'),
  runway: require('../../../assets/skyjet/runway.webp'),
  stand: require('../../../assets/skyjet/stand.webp'),
  jet: require('../../../assets/skyjet/jet.webp'),
  bank: require('../../../assets/skyjet/bank.webp'),
  earth: require('../../../assets/skyjet/earth.webp'),
  cloud: [require('../../../assets/skyjet/cloud0.webp'), require('../../../assets/skyjet/cloud1.webp'), require('../../../assets/skyjet/cloud2.webp'), require('../../../assets/skyjet/cloud3.webp')],
  bits: require('../../../assets/skyjet/bits.webp'),
  shade: require('../../../assets/premium/shade.webp'),
  trail: require('../../../assets/premium/trail.webp'),
  wind: require('../../../assets/premium/wind.webp'),
  stars: require('../../../assets/limbo/stars.webp'),
};
const JET = { n: 16, cols: 4 };
/** The jet's window in metres, and where the middle of its two engines is. */
const W = 19.5;
const H = 8.8;
const ENGINE = { x: 1.15, y: 6.25 };
/** The way of the fire: from "down" round to the back of the jet, which points a little upwards in the picture. */
const BACK = 82;
const SKY = 3.6;
const SPACE_S = 15;
/** Seconds: the wheels leave the ground. */
const LIFT = 1.55;

const ROLL = (t: number) => (t < LIFT ? 0.5 * t * t : 0.5 * LIFT * LIFT + LIFT * (t - LIFT)); // how far down the runway
const ON_WHEELS: Track[] = [{ clock: 'trip', at: [0, sec(2.0), sec(2.25), 1], opacity: (v) => (v <= sec(2.0) ? 1 : 0) }];
const IN_AIR: Track[] = [{ clock: 'trip', at: [0, sec(2.0), sec(2.25), 1], opacity: (v) => (v <= sec(2.0) ? 0 : 1) }];
const SWAY: Track[] = [{ clock: 'sway', at: steps(16), rotate: (v) => 1.5 * wave(v + 0.25), y: (v) => 3.2 * wave(v), x: (v) => 2.5 * wave(v * 2) }, FLY];
const POWER: Track[] = [
  trip('scale', [
    [0, 0.3],
    [0.3, 0.85],
    [1, 1],
  ]),
  FLY,
];
const GLOWS: Track[] = [{ clock: 'flame', at: [0, 0.2, 0.4, 0.6, 0.8, 1], opacity: (v) => (v === 0.2 || v === 0.6 ? 0.66 : 0.9), times: 2 }];

const Scene = memo(function Scene({ w, h, clocks }: SceneProps) {
  const L = useMemo(() => {
    const s = Math.min(w * 0.47, h * 0.72) / W;
    const jet: Box = { left: 0, top: 0, width: W * s, height: H * s };
    const strip = Math.max(56, h * 0.235);
    const tile = (strip * 640) / 190;
    const ground = h - strip * 0.42; // where the wheels stand
    const speed = 820 * (w / 412); // pixels a second for every second of the take-off run
    const roll = curve('x', 0, 3.3, 20, (t) => -speed * ROLL(t));
    const sink = (k: number, from: number) => curve('y', from, from + 6, 12, (t) => h * k * (t - from) ** 2);
    const air = (w * 1.16) / 300; // pixels a metre of the airfield, further away
    const rest = { x: w * 0.06, y: ground - 7.65 * s };
    const cruise = { x: w * 0.5 - jet.width * 0.5, y: h * 0.57 - jet.height * 0.45 };
    const dx = cruise.x - rest.x;
    const dy = cruise.y - rest.y;
    const bank = { h: h * 0.62, tile: (h * 0.62 * 1040) / 300 };
    const cloudW = Math.max(w, h * 1.1);
    return {
      s,
      jet: { ...jet, left: rest.x, top: rest.y },
      runway: { tile, h: strip, n: Math.ceil((speed * ROLL(3.3) + w) / tile) + 1, tracks: [roll, sink(0.16, LIFT + 0.1)] as Track[] },
      shadow: {
        box: { left: rest.x + jet.width * 0.02, top: ground - 9, width: jet.width * 0.9, height: 20 },
        tracks: [
          trip('opacity', [
            [0, 1],
            [LIFT, 0.9],
            [LIFT + 0.5, 0],
          ]),
          trip('y', [
            [0, 0],
            [LIFT, 0],
            [LIFT + 0.6, 26],
          ]),
        ] as Track[],
      },
      airfield: {
        box: { left: -w * 0.06, top: h - strip - 61 * air + 7.4 * air, width: 300 * air, height: 61 * air },
        tracks: [curve('x', 0, 4.4, 16, (t) => -speed * 0.27 * ROLL(t)), sink(0.1, LIFT + 0.1)] as Track[],
      },
      horizon: h - strip - 2.5 * air,
      coast: { w: w * 1.3, h: (w * 1.3 * 220) / 960, tracks: [curve('x', 0, 9, 9, (t) => -w * 0.02 * t), sink(0.03, LIFT)] as Track[] },
      sky: [curve('y', 0, SPACE_S, 16, (t) => h * (SKY - 1) * ease(Math.min(1, t / SPACE_S)) ** 0.95)] as Track[],
      way: [
        trip('x', [
          [0, 0],
          [0.4, 0],
          [1, dx * 0.12],
          [LIFT, dx * 0.34],
          [2.2, dx * 0.68],
          [3, dx * 0.94],
          [3.8, dx],
        ]),
        trip('y', [
          [0, 0],
          [LIFT, 0],
          [1.8, dy * 0.12],
          [2.2, dy * 0.45],
          [2.7, dy * 0.82],
          [3.3, dy * 1.04],
          [4.2, dy],
        ]),
        trip('rotate', [
          [0, 0],
          [1.25, 0],
          [LIFT, -7],
          [2.1, -15],
          [3, -17],
          [4.4, -12],
          [7, -9],
          [16, -5],
        ]),
      ] as Track[],
      bank: {
        ...bank,
        tracks: [
          trip('y', [
            [0, h * 0.62],
            [4.6, h * 0.62],
            [6.4, h * 0.1],
            [8.4, 0],
            [11, h * 0.14],
            [14.5, h * 0.62],
          ]),
        ] as Track[],
      },
      earth: {
        box: { left: -w * 0.1, top: h * 0.66, width: w * 1.2, height: (w * 1.2 * 250) / 900 },
        tracks: [
          trip('y', [
            [0, h * 0.5],
            [10.5, h * 0.5],
            [15, h * 0.04],
            [26, 0],
          ]),
        ] as Track[],
      },
      // small clouds far away, always on their way; gone once the jet is above them
      far: [
        { src: A.cloud[2], k: 0.34, y: 0.17, ahead: 0.62, c: 'far' },
        { src: A.cloud[0], k: 0.26, y: 0.33, ahead: 0.1, c: 'far' },
        { src: A.cloud[3], k: 0.22, y: 0.25, ahead: 0.36, c: 'far' },
      ].map((c) => {
        const cw = c.k * cloudW;
        return {
          src: c.src,
          box: { left: 0, top: c.y * h, width: cw, height: cw * 0.44 },
          tracks: [
            drift(c.c, w + 10, -cw - 10, c.ahead),
            curve('y', 1.5, 6.5, 8, (t) => h * 0.02 * (t - 1.5) ** 2),
            trip('opacity', [
              [0, 0.95],
              [5, 0.95],
              [7, 0],
            ]),
          ] as Track[],
        };
      }),
      // big ones that the jet flies through and past
      near: [
        {
          i: 1,
          k: 1.0,
          y: 0.34,
          t: [
            [2.2, 3.5],
            [9.6, 10.7],
          ],
          front: false,
        },
        {
          i: 0,
          k: 1.3,
          y: 0.05,
          t: [
            [3.2, 4.2],
            [7.4, 8.4],
          ],
          front: true,
        },
        {
          i: 3,
          k: 0.9,
          y: 0.62,
          t: [
            [3.9, 5],
            [8.6, 9.7],
          ],
          front: true,
        },
        { i: 2, k: 1.45, y: 0.5, t: [[5, 5.9]], front: true },
        { i: 1, k: 1.1, y: 0.0, t: [[6.1, 7.2]], front: false },
      ].map((c) => {
        const cw = c.k * cloudW;
        return {
          src: A.cloud[c.i],
          front: c.front,
          box: { left: 0, top: c.y * h, width: cw, height: cw * 0.44 },
          tracks: [
            passes('x', c.t as [number, number][], w + 6, -cw - 6),
            trip('y', [
              [0, 0],
              [c.t[0][0], -h * 0.12],
              [c.t[0][1], h * 0.12],
            ]),
          ] as Track[],
        };
      }),
      wind: [
        trip('opacity', [
          [0, 0],
          [2, 0],
          [3.4, 0.55],
          [20, 0.8],
        ]),
        FLY,
      ] as Track[],
      stars: [
        trip('opacity', [
          [0, 0],
          [9, 0],
          [15, 0.9],
        ]),
      ] as Track[],
      trail: [
        trip('opacity', [
          [0, 0],
          [3.4, 0],
          [4.8, 0.7],
          [30, 0.55],
        ]),
        { clock: 'crash', at: [0, 0.35, 1], opacity: (v: number) => (v < 0.3 ? 1 : 0) },
      ] as Track[],
      boom: Math.min(w * 0.96, h * 1.16),
    };
  }, [h, w]);
  const { s, jet, runway } = L;
  const at = { x: ENGINE.x * s, y: ENGINE.y * s };
  const long = Math.max(w, 412);
  return (
    <Group clocks={clocks} tracks={SHAKE} box={{ left: 0, top: 0, width: w, height: h }}>
      <Pic clocks={clocks} src={A.sky} box={{ left: -10, top: -h * (SKY - 1), width: w + 20, height: h * SKY }} tracks={L.sky} />
      <Belt clocks={clocks} clock="stars" src={A.stars} tile={(long * 412) / 412} across={long} view={w} way="left" tracks={L.stars} />
      <Pic clocks={clocks} src={A.earth} box={L.earth.box} tracks={L.earth.tracks} />
      {L.far.map((c, i) => (
        <Pic key={i} clocks={clocks} src={c.src} box={c.box} tracks={c.tracks} />
      ))}
      <Group clocks={clocks} tracks={L.coast.tracks} box={{ left: -w * 0.05, top: 0, width: L.coast.w, height: h }}>
        <LinearGradient
          colors={['#8fd0f2', '#3d9bd8', '#1c6fb4', '#0f4f92']}
          locations={[0, 0.16, 0.5, 1]}
          style={{ position: 'absolute', left: -10, right: -w * 0.3, top: L.horizon - 1, height: h * 0.9 }}
        />
        <View style={{ position: 'absolute', left: 0, top: L.horizon - L.coast.h * (196 / 220), width: L.coast.w, height: L.coast.h }}>
          <Fill src={A.hills} />
        </View>
      </Group>
      <Group clocks={clocks} tracks={L.airfield.tracks} box={L.airfield.box}>
        {/* the meadow goes on to both sides */}
        <LinearGradient
          colors={['#84b559', '#8ab95f', '#8fb964']}
          style={{ position: 'absolute', left: -w, right: -3 * w, top: L.airfield.box.height * (169 / 262), height: L.airfield.box.height * (69 / 262) }}
        />
        <Fill src={A.airfield} />
      </Group>
      <Tiles clocks={clocks} src={A.runway} tile={runway.tile} n={runway.n} top={h - runway.h} height={runway.h} tracks={runway.tracks} />
      <Pic clocks={clocks} src={A.shade} box={L.shadow.box} tracks={L.shadow.tracks} />
      <Belt clocks={clocks} clock="bank" src={A.bank} tile={L.bank.tile} across={L.bank.h} view={w} way="left" offset={h - L.bank.h} tracks={L.bank.tracks} />
      <Belt clocks={clocks} clock="wind" src={A.wind} tile={long * 1.4} across={h} view={w} way="left" tracks={L.wind} />
      {L.near.map((c, i) => !c.front && <Pic key={i} clocks={clocks} src={c.src} box={c.box} tracks={c.tracks} />)}

      <Group clocks={clocks} tracks={L.way} box={jet}>
        <Group clocks={clocks} tracks={SWAY_ONLY} box={{ left: 0, top: 0, width: jet.width, height: jet.height }}>
          <Group clocks={clocks} tracks={L.trail} box={{ left: at.x - w, top: at.y, width: w, height: 1 }} origin={[w, 0]}>
            <View style={styles.trail}>
              <Fill src={A.trail} style={{ top: -2.3 * s, height: 3.4 * s }} />
              <Fill src={A.trail} style={{ top: -0.5 * s, height: 3.8 * s }} />
            </View>
          </Group>
          <Group clocks={clocks} tracks={GONE} box={{ left: 0, top: 0, width: jet.width, height: jet.height }}>
            <Group clocks={clocks} tracks={POWER} box={{ left: at.x, top: at.y, width: 1, height: 1 }} origin={[0, 0]}>
              <Pic clocks={clocks} src={GLOW.orange} box={{ left: -13 * s, top: -6 * s, width: 19 * s, height: 12 * s }} tracks={GLOWS} />
              <View style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, transform: [{ rotate: `${BACK}deg` }] }}>
                <Flame clocks={clocks} x={-0.62 * s} y={-0.5 * s} wide={1.25 * s} long={9.6 * s} ahead={0.4} />
                <Flame clocks={clocks} x={0.62 * s} y={-0.5 * s} wide={1.45 * s} long={11.5 * s} />
              </View>
            </Group>
            <Group clocks={clocks} tracks={ON_WHEELS} box={{ left: 0, top: 0, width: jet.width, height: jet.height }}>
              <Fill src={A.stand} />
            </Group>
            <Group clocks={clocks} tracks={IN_AIR} box={{ left: 0, top: 0, width: jet.width, height: jet.height }}>
              <Film clocks={clocks} clock="jet" src={A.jet} sheet={JET} w={jet.width} h={jet.height} />
            </Group>
          </Group>
        </Group>
        <Boom clocks={clocks} x={jet.width * 0.5} y={jet.height * 0.46} d={L.boom} pieces={A.bits} big={1.9} />
      </Group>
      {L.near.map((c, i) => c.front && <Pic key={i} clocks={clocks} src={c.src} box={c.box} tracks={c.tracks} />)}
    </Group>
  );
});
const SWAY_ONLY: Track[] = [SWAY[0]];
const GONE: Track[] = [{ ...WHOLE, at: [0, SNAP, 1] }];

export const SKYJET_GAME: CrashGame = {
  path: '/sky-jet',
  name: 'Sky Jet',
  key: 'skyjet',
  logo: { src: require('../../../assets/skyjet/logo.webp'), aspect: 430 / 109, label: 'Sky Jet' },
  theme: {
    back: '#061436',
    head: ['#123A7E', '#0A1E4A'],
    edge: '#4C8FE0',
    panel: ['#15316A', '#0E2250', '#0A183A'],
    panelEdge: '#2F5FAE',
    well: '#08132E',
    accent: '#FFD24A',
    text: '#FFFFFF',
    dim: '#9DB4DA',
  },
  ink: 'white',
  glow: ['blue', 'violet', 'gold'],
  rounds: { flame: 620, jet: 4200, sway: 3600, far: 46000, bank: 7000, wind: 900, stars: 30000 },
  Scene,
  crashMs: 1500,
  numberAt: 0.27,
  gauge: { label: 'ALT', unit: 'ft', value: (t) => (t < LIFT ? 0 : 900 * (t - LIFT) ** 1.55) },
  jackpot: true,
  words: {
    wait: 'TAKE-OFF IN',
    down: 'JET DOWN!',
    lost: 'JET DOWN',
    waiting: 'Waiting for take-off',
    during: 'while the jet is in the air',
    bet: 'Choose the amount and tap BET before the jet takes off.',
    watch: 'The jet climbs and the multiplier grows from 1.00x. Your win grows with it.',
    cash: 'Tap CASH OUT before the jet goes down. You win your bet × the multiplier at that moment. If it goes down first, the bet is lost.',
    more: '',
  },
};
const styles = StyleSheet.create({ trail: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '100%', transform: [{ rotate: '-8deg' }], transformOrigin: '100% 50%' } });
