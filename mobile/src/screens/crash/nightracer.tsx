import React, { memo, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../components/AppText';
import { type Track } from '../../components/motion/Motion';
import { type Box, Film, Fill, Group, Pic } from '../../premium/Film';
import { GLOW } from '../../premium/glows';
import { SNAP, shown, spring, steps, wave } from '../../premium/tracks';
import { Boom, FLY, Flame, SHAKE, WHOLE, curve, sec, trip } from './scene';
import type { CrashGame, SceneProps } from './types';

/*
 * Night Racer: a sports car, seen from behind, races towards a neon city. The road is a short film in perspective; lamps, boards and gates
 * come out of the vanishing point and grow past us. 3D renders and paintings of our own (scripts/art/premium: car.py, places.py, things.py,
 * pack_crash.py). Measures of the road are metres; at its lower edge ACROSS of them are seen to either side of the middle.
 */
const A = {
  sky: require('../../../assets/nightracer/sky.webp'),
  city: require('../../../assets/nightracer/city.webp'),
  road: require('../../../assets/nightracer/road.webp'),
  run: require('../../../assets/nightracer/run.webp'),
  car: require('../../../assets/nightracer/car.webp'),
  arch: require('../../../assets/nightracer/arch.webp'),
  gantry: require('../../../assets/nightracer/gantry.webp'),
  lamp: require('../../../assets/nightracer/lamp.webp'),
  pylon: require('../../../assets/nightracer/pylon.webp'),
  dial: require('../../../assets/nightracer/dial.webp'),
  needle: require('../../../assets/nightracer/needle.webp'),
  lit: require('../../../assets/nightracer/lit.webp'),
  bits: require('../../../assets/nightracer/bits.webp'),
  mist: require('../../../assets/premium/mist.webp'),
};
const RUN = { n: 12, cols: 3 };
const CAR = { n: 12, cols: 4 };
const ACROSS = 4.2;
const HORIZON = 0.42;
/** So far the road goes beyond the stage, for the shiver of the crash. */
const EDGE = 12;
/** The distance of the road's lower edge, and how far we see; metres. */
const NEAR = 5.4;
const FAR = 200;
/** Metres a second: one dash and its gap (12 m) go by while the film of the road plays once. */
const ROAD_MS = 210;
const SPEED = 12000 / ROAD_MS;
/** So long a thing beside the road takes from the far end to us. */
const PAST = 6;
const COME_MS = Math.round(((FAR - PAST) / SPEED) * 1000);

export const kmh = (t: number) => 318 * (1 - Math.exp(-t / 2.6));
const STILL: Track[] = [{ clock: 'fly', at: [0, 1], opacity: (v) => (v > 0.5 ? 0 : 1) }];
const MOVING: Track[] = [FLY];
/** From a point far away to us: everything grows out of the vanishing point. */
const come = (ahead: number): Track[] => [
  { clock: 'lamps', at: steps(22).map((u) => 1 - (1 - u) ** 2.2), scale: (v) => NEAR / (FAR - (FAR - PAST) * v), ahead },
  { clock: 'lamps', at: [0, 0.04, 0.16, 1 - SNAP, 1], opacity: (v) => (v <= 0.04 || v >= 1 ? 0 : 1), ahead },
];
/** The same, once, at a time of the flight: from `z` metres away. */
const once = (at: number, z = FAR): Track[] => {
  const end = at + (z - PAST) / SPEED;
  return [
    { clock: 'trip', at: [0, ...steps(18).map((u) => sec(at + (end - at) * (1 - (1 - u) ** 2.2))), 1], scale: (v) => NEAR / Math.max(PAST, Math.min(z, z - (v * 120 - at) * SPEED)) },
    trip('opacity', [
      [0, 0],
      [at, 0],
      [at + 0.3, 1],
      [end, 1],
      [end + 0.0001, 0],
    ]),
  ];
};
const GATES = [1.2, 5.2, 9.6, 14.4, 19.8, 26, 33, 41, 50, 60, 71, 83, 96, 110];
const CAR_TRACKS: Track[] = [
  { clock: 'sway', at: steps(20), x: (v) => 9 * wave(v) + 4 * wave(v * 2), rotate: (v) => 0.9 * wave(v + 0.25) },
  trip('y', [
    [0, 0],
    [0.18, 3],
    [0.5, -5],
    [1.2, 0],
    [2, -3],
  ]),
  trip('scale', [
    [0, 1],
    [0.15, 1.02],
    [0.6, 0.95],
    [1.6, 1],
  ]),
  WHOLE,
];
const IDLE: Track[] = [{ clock: 'flame', at: [0, 0.25, 0.5, 0.75, 1], y: (v) => (v === 0.25 ? -0.7 : v === 0.75 ? 0.6 : 0), times: 3 }];
const PULSE: Track[] = [{ clock: 'flame', at: [0, 0.3, 0.6, 1], opacity: (v) => (v === 0.3 ? 0.95 : v === 0.6 ? 0.7 : 0.82) }];
const NITRO: Track[] = [shown('nitro'), { clock: 'flame', at: [0, 0.25, 0.5, 0.75, 1], scale: (v) => (v === 0.25 || v === 0.75 ? 1.08 : 0.95), times: 2 }];
const GO: Track[] = [
  trip('opacity', [
    [0, 0],
    [0.02, 1],
    [0.7, 1],
    [1, 0],
  ]),
  {
    clock: 'trip',
    at: steps(20)
      .map((u) => sec(0.6 * u))
      .concat(1),
    scale: (v) => 0.5 + 0.5 * spring(Math.min(1, (v * 120) / 0.6)),
  },
];
const LEAVE: Track[] = [
  trip('y', [
    [0, 0],
    [0.12, 0],
    [0.6, -170],
  ]),
  trip('scale', [
    [0, 1],
    [0.12, 1],
    [0.6, 1.9],
  ]),
  trip('opacity', [
    [0, 1],
    [0.5, 1],
    [0.6, 0],
  ]),
  { clock: 'crash', at: [0, SNAP, 1], opacity: (v) => (v < SNAP / 2 ? 1 : 0) },
];
/** The i-th pair of red lamps: on in turn through the last seconds, all off at the start. */
const LIT: Track[][] = [0, 1, 2, 3, 4].map((i) => [
  { clock: 'soon', at: [0, 0.14 + i * 0.17, 0.14 + i * 0.17 + 0.012, 1], opacity: (v: number) => (v > 0.14 + i * 0.17 + 0.006 ? 1 : 0) },
  { clock: 'fly', at: [0, 0.05, 1], opacity: (v: number) => (v > 0.02 ? 0 : 1) },
]);
const SMOKE: Track[][] = [0, 1, 2, 3].map((i) => {
  const side = i % 2 ? 1 : -1;
  return [
    trip('x', [
      [0, 0],
      [1.1, side * 64],
    ]),
    trip('y', [
      [0, 0],
      [1.1, -22],
    ]),
    trip('scale', [
      [0, 0.3],
      [0.2 + i * 0.1, 0.5],
      [1.3, 2.1],
    ]),
    trip('opacity', [
      [0, 0],
      [0.05 + i * 0.08, 0.75],
      [0.5, 0.5],
      [1.3, 0],
    ]),
  ];
});

const Scene = memo(function Scene({ w, h, clocks, nitro }: SceneProps) {
  useEffect(() => clocks.level('nitro', nitro ? 1 : 0, 260), [clocks, nitro]);
  const L = useMemo(() => {
    const vx = w / 2;
    const vy = h * HORIZON;
    const road = h - vy;
    const m = (w / 2 + EDGE) / ACROSS; // pixels a metre at the lower edge
    /** A thing that stands beside the road: x = its foot, l/t/r/b = its window in metres; the box as it is at the lower edge. */
    const beside = (x: number, l: number, b: number, r: number, t: number, flip = false): { box: Box; origin: [number, number]; flip: boolean } => {
      const box = { left: vx + (x + (flip ? -r : l)) * m, top: h - t * m, width: (r - l) * m, height: (t - b) * m };
      return { box, origin: [vx - box.left, vy - box.top], flip };
    };
    const carW = Math.min(w * 0.34, h * 0.52);
    const car = { left: vx - carW / 2, top: h * 0.965 - (carW * 1.58) / 2.44, width: carW, height: (carW * 1.58) / 2.44 };
    const city = Math.min(w * 0.9, h * 1.3);
    const gantry = { w: Math.min(w * 0.68, h * 1.02) };
    const dial = Math.min(74, h * 0.25);
    return {
      vx,
      vy,
      road: { left: -EDGE, top: vy, width: w + 2 * EDGE, height: road + 1 },
      car,
      city: [
        { k: 0.62, x: vx - city * 0.74, o: 0.55 },
        { k: 0.62, x: vx + city * 0.74, o: 0.55 },
        { k: 1, x: vx, o: 1 },
      ].map((c) => ({ o: c.o, box: { left: c.x - (city * c.k) / 2, top: vy + 2 - (city * c.k * 395) / 1248, width: city * c.k, height: (city * c.k * 395) / 1248 } })),
      lamps: [0, 1, 2, 3, 4].flatMap((i) => [
        { ...beside(7.1, -3.8, 0, 0.6, 9.3), tracks: come(i / 5) },
        { ...beside(-7.1, -3.8, 0, 0.6, 9.3, true), tracks: come(i / 5) },
      ]),
      standing: [52, 92, 132, 172].flatMap((z) => [
        { ...beside(7.1, -3.8, 0, 0.6, 9.3), tracks: [trip('scale', depart(z)), STILL_OUT] },
        { ...beside(-7.1, -3.8, 0, 0.6, 9.3, true), tracks: [trip('scale', depart(z)), STILL_OUT] },
      ]),
      boards: [0.1, 0.5].map((a, i) => ({ ...beside(i ? 10.5 : -10.5, -3.6, 0, 3.6, 4.2, !!i), tracks: come(a) })),
      gates: GATES.map((t) => ({ ...beside(0, -9, -0.1, 9, 10.2), tracks: once(t) })),
      gantry: { left: vx - gantry.w / 2, top: 27, width: gantry.w, height: (gantry.w * 3.75) / 11.2 },
      dial: { left: w - dial - 9, top: h - dial - 36, width: dial, height: dial },
      needle: [
        curve('rotate', 0, 14, 20, (t) => -135 + (270 * kmh(t)) / 320),
        { clock: 'flame', at: [0, 0.25, 0.5, 0.75, 1], rotate: (v: number) => (v === 0.25 ? 1.3 : v === 0.75 ? -1.1 : 0), times: 2 },
      ] as Track[],
      grow: [
        trip('scale', [
          [0, 1],
          [40, 1.16],
          [120, 1.25],
        ]),
      ] as Track[],
    };
  }, [h, w]);
  const { car, gantry, dial } = L;
  const whole = { left: 0, top: 0, width: w, height: h };
  const side = (p: { box: Box; origin: [number, number]; flip: boolean; tracks: readonly Track[] }, src: number, key: React.Key) => (
    <Group key={key} clocks={clocks} tracks={p.tracks} box={p.box} origin={p.origin}>
      <Fill src={src} style={p.flip ? styles.flip : undefined} />
    </Group>
  );
  const lamp = (gantry.width * 0.94) / 11.2; // a start lamp, as wide as it is in the picture
  return (
    <Group clocks={clocks} tracks={SHAKE} box={whole}>
      <Pic clocks={clocks} src={A.sky} box={{ left: -8, top: -8, width: w + 16, height: L.vy + 12 }} />
      <Group clocks={clocks} tracks={L.grow} box={{ left: 0, top: 0, width: w, height: L.vy + 2 }} origin={[L.vx, L.vy]}>
        {L.city.map((c, i) => (
          <View key={i} style={{ position: 'absolute', ...c.box, opacity: c.o }}>
            <Fill src={A.city} />
          </View>
        ))}
      </Group>
      <Group clocks={clocks} tracks={STILL} box={L.road}>
        <Fill src={A.road} />
      </Group>
      <Group clocks={clocks} tracks={MOVING} box={L.road}>
        <Film clocks={clocks} clock="road" src={A.run} sheet={RUN} w={L.road.width} h={L.road.height} />
      </Group>
      {L.gates.map((g, i) => side(g, A.arch, `g${i}`))}
      {L.standing.map((p, i) => side(p, A.lamp, `s${i}`))}
      <Group clocks={clocks} tracks={LAMPS_ON} box={whole}>
        {L.boards.map((p, i) => side(p, A.pylon, `b${i}`))}
        {L.lamps.map((p, i) => side(p, A.lamp, `l${i}`))}
      </Group>

      <Group clocks={clocks} tracks={CAR_TRACKS} box={car} origin={[car.width / 2, car.height]}>
        <View style={{ position: 'absolute', left: -car.width * 0.3, top: car.height * 0.56, width: car.width * 1.6, height: car.height * 0.74 }}>
          <Pic clocks={clocks} src={GLOW.cyan} box={{ left: 0, top: 0, width: car.width * 1.6, height: car.height * 0.74 }} tracks={PULSE} />
        </View>
        <Group clocks={clocks} tracks={IDLE} box={{ left: 0, top: 0, width: car.width, height: car.height }}>
          <Film clocks={clocks} clock="wheels" src={A.car} sheet={CAR} w={car.width} h={car.height} />
          {[0.27, 0.73].map((x) => (
            <Pic
              key={x}
              clocks={clocks}
              src={GLOW.red}
              box={{ left: car.width * x - car.width * 0.26, top: car.height * 0.55 - car.width * 0.2, width: car.width * 0.52, height: car.width * 0.4 }}
              tracks={PULSE}
            />
          ))}
          <Group clocks={clocks} tracks={NITRO} box={{ left: 0, top: 0, width: car.width, height: car.height }} origin={[car.width / 2, car.height * 0.69]}>
            <Fill src={GLOW.orange} style={{ left: car.width * 0.1, top: car.height * 0.4, width: car.width * 0.8, height: car.height * 0.9 }} />
            <Flame clocks={clocks} x={car.width * 0.445} y={car.height * 0.67} wide={car.width * 0.085} long={car.width * 0.46} ahead={0.45} />
            <Flame clocks={clocks} x={car.width * 0.55} y={car.height * 0.67} wide={car.width * 0.085} long={car.width * 0.46} />
          </Group>
        </Group>
      </Group>
      {SMOKE.map((t, i) => (
        <Pic
          key={i}
          clocks={clocks}
          src={A.mist}
          box={{ left: w / 2 + (i % 2 ? 0.3 : -0.3) * car.width - car.width * 0.3, top: car.top + car.height - car.width * 0.4, width: car.width * 0.6, height: car.width * 0.6 }}
          tracks={t}
        />
      ))}
      <Boom clocks={clocks} x={w / 2} y={car.top + car.height * 0.45} d={Math.min(w * 0.98, h * 1.1)} reach={1.1} pieces={A.bits} big={1.9} />

      <Group clocks={clocks} tracks={LEAVE} box={gantry}>
        <Fill src={A.gantry} />
        {LIT.map((t, i) =>
          [0.95, 1.93].map((y) => {
            const x = ((-4.2 + 2.1 * i + 5.6) / 11.2) * gantry.width;
            const top = ((3.95 - y) / 3.75) * gantry.height;
            return <Pic key={`${i}${y}`} clocks={clocks} src={A.lit} box={{ left: x - lamp * 1.15, top: top - lamp * 1.15, width: lamp * 2.3, height: lamp * 2.3 }} tracks={t} />;
          }),
        )}
      </Group>
      <Group clocks={clocks} tracks={GO} box={{ left: 0, top: h * 0.47, width: w, height: 48 }}>
        <Text style={styles.go}>GO!</Text>
      </Group>
      <View style={{ position: 'absolute', ...dial }}>
        <Fill src={A.dial} />
        <Group clocks={clocks} tracks={L.needle} box={{ left: dial.width * (0.5 - 0.0926), top: 0, width: dial.width * 0.1852, height: dial.height }}>
          <Fill src={A.needle} />
        </Group>
      </View>
    </Group>
  );
});
/** A lamp that stands `z` metres away at the start: how it grows as we race off. */
function depart(z: number): [number, number][] {
  const way = (t: number) => (t < 1 ? 0.5 * SPEED * t * t : 0.5 * SPEED + SPEED * (t - 1));
  return steps(24).map((u) => {
    const t = 4 * u * u;
    return [t, NEAR / Math.max(PAST * 0.9, z - way(t))] as [number, number];
  });
}
const STILL_OUT: Track = { clock: 'trip', at: [0, sec(0.9), sec(1.5), 1], opacity: (v) => (v <= sec(0.9) ? 1 : 0) };
const LAMPS_ON: Track[] = [
  trip('opacity', [
    [0, 0],
    [0.5, 0],
    [1.2, 1],
  ]),
  FLY,
];

export const NIGHTRACER_GAME: CrashGame = {
  path: '/night-racer',
  name: 'Night Racer',
  key: 'nightracer',
  logo: { src: require('../../../assets/nightracer/logo.webp'), aspect: 460 / 72, label: 'Night Racer' },
  theme: {
    back: '#0B0620',
    head: ['#4A1262', '#1A0A38'],
    edge: '#C23FC0',
    panel: ['#2B1352', '#1B0C3A', '#130828'],
    panelEdge: '#6A2F9E',
    well: '#0D0620',
    accent: '#2FE6FF',
    text: '#FFFFFF',
    dim: '#AC9ACB',
  },
  ink: 'white',
  glow: ['cyan', 'violet', 'pink'],
  rounds: { flame: 480, wheels: 420, road: ROAD_MS, lamps: COME_MS, sway: 6400 },
  Scene,
  crashMs: 1500,
  numberAt: 0.27,
  waitAt: 0.53,
  gauge: { unit: 'km/h', right: true, value: kmh },
  nitro: true,
  featureTone: 'cyan',
  words: {
    wait: 'RACE STARTS IN',
    down: 'CRASHED!',
    lost: 'CRASHED',
    waiting: 'Waiting for the start',
    during: 'while the car is racing',
    bet: 'Choose the amount and tap BET before the race starts.',
    watch: 'The car races off and the multiplier grows from 1.00x. Your win grows with it.',
    cash: 'Tap CASH OUT before the car crashes. You win your bet × the multiplier at that moment. If it crashes first, the bet is lost.',
    more: '',
  },
};
const styles = StyleSheet.create({
  flip: { transform: [{ scaleX: -1 }] },
  go: { textAlign: 'center', color: '#8CFF6A', fontSize: 40, lineHeight: 48, fontWeight: '900', letterSpacing: 2, textShadowColor: '#0C7A1E', textShadowRadius: 14 },
});
