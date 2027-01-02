import React, { memo, useMemo } from 'react';
import { type ImageSourcePropType, View } from 'react-native';
import { type Clocks, Mover, type Track } from '../../components/motion/Motion';
import { type Box, Cell, FILL, Film, Fill } from '../../premium/Film';
import { SNAP, line, momentsOf, shown, steps } from '../../premium/tracks';

/* What the scenes of the crash games are made of. */

/** The clock 'trip' goes from 0 to 1 in this time: no round lasts as long (2x is reached after 5 s, 10x after 17 s, 1000x after 50 s). */
export const TRIP_S = 120;
/** The clock 'soon' runs through the last seconds before the start. */
export const SOON_S = 5;
/** Seconds of flight -> a moment of 'trip'. */
export const sec = (t: number) => t / TRIP_S;
type Corners = readonly (readonly [number, number])[];
const inTrip = (c: Corners) => c.map(([t, v]) => [sec(t), v] as const);

/** A value along the flight: corners [seconds, value]. */
type Key = 'x' | 'y' | 'rotate' | 'scale' | 'scaleX' | 'opacity';
export const trip = (key: Key, corners: Corners): Track => {
  const c = inTrip(corners);
  return { clock: 'trip', at: [...new Set([...momentsOf(c), 1])], [key]: line(c) };
};
/** The same along a curve: f(seconds), looked at n times between two moments. */
export const curve = (key: Key, from: number, to: number, n: number, f: (t: number) => number): Track =>
  trip(
    key,
    steps(n).map((u) => [from + (to - from) * u, f(from + (to - from) * u)] as const),
  );

/** Something that comes by: it goes from `a` to `b` in every one of these stretches [from, to] (seconds) and waits at `a` for the next. */
export const passes = (key: 'x' | 'y', stretches: Corners, a: number, b: number): Track => {
  const c: [number, number][] = [[0, a]];
  for (const [from, to] of stretches) c.push([from, a], [to, b], [to + SNAP * TRIP_S, a]);
  return trip(key, c);
};

/** A shiver: of the start (by 'trip', seconds) and of the crash. */
export const SHAKE: Track[] = [
  { clock: 'trip', at: [...steps(34).map((u) => sec(0.1 + 2.5 * u)), 1], x: (v) => jolt(v * TRIP_S, 0, 2.6, 2.1), y: (v) => jolt(v * TRIP_S, 1, 2.6, 1.7) },
  { clock: 'crash', at: [0, ...steps(22).map((u) => 0.01 + 0.5 * u), 1], x: (v) => jolt(v * 1.5, 2, 0.76, 9), y: (v) => jolt(v * 1.5, 3, 0.76, 7) },
];
function jolt(t: number, salt: number, long: number, size: number) {
  if (t <= 0.011 || t >= long) return 0;
  const s = Math.sin(t * 91.7 + salt * 13.1) * Math.cos(t * 57.3 + salt * 7.7);
  return s * size * (1 - t / long);
}

/** There until the crash. */
export const WHOLE: Track = { clock: 'crash', at: [0, SNAP, 1], opacity: (v) => (v < SNAP / 2 ? 1 : 0) };

/** An endless belt: a picture that fits itself, running by on a round clock. `down`/`left`/`up` = the way it goes. */
export const Belt = memo(function Belt({
  clocks,
  clock,
  src,
  tile: length,
  view,
  across,
  way,
  times,
  tracks,
  offset = 0,
}: {
  clocks: Clocks;
  clock: string;
  src: ImageSourcePropType;
  /** The length of the picture along its way. */ tile: number;
  /** How much of the way is seen. */ view: number;
  /** Its size across the way. */ across: number;
  way: 'down' | 'left' | 'up';
  times?: number;
  tracks?: readonly Track[];
  offset?: number;
}) {
  const tile = Math.round(length); // whole points: no seam between two pictures
  const n = Math.ceil(view / tile) + 1;
  const down = way !== 'left';
  const run = useMemo<Track[]>(
    () => [down ? { clock, at: [0, 1], y: way === 'up' ? (v) => (1 - v) * tile : (v) => v * tile, times } : { clock, at: [0, 1], x: (v) => -v * tile, times }],
    [clock, down, tile, times, way],
  );
  const box: Box = down ? { left: offset, top: -tile, width: across, height: n * tile } : { left: 0, top: offset, width: n * tile, height: across };
  const belt = (
    <Mover clocks={clocks} tracks={run} box={tracks ? { ...box, left: down ? 0 : box.left, top: down ? box.top : 0 } : box}>
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={down ? { position: 'absolute', left: 0, top: i * tile, width: across, height: tile } : { position: 'absolute', left: i * tile, top: 0, width: tile, height: across }}>
          <Fill src={src} />
        </View>
      ))}
    </Mover>
  );
  if (!tracks) return belt;
  return (
    <Mover clocks={clocks} tracks={tracks} box={down ? { left: offset, top: 0, width: across, height: view } : { left: 0, top: offset, width: view, height: across }}>
      {belt}
    </Mover>
  );
});

/** A row of `n` copies of a picture that fits itself left and right; it moves as its tracks say (ground that is left behind, not an endless belt). */
export const Tiles = memo(function Tiles({
  clocks,
  src,
  tile: length,
  n,
  left = 0,
  top,
  height,
  tracks,
}: {
  clocks: Clocks;
  src: ImageSourcePropType;
  tile: number;
  n: number;
  left?: number;
  top: number;
  height: number;
  tracks: readonly Track[];
}) {
  const tile = Math.round(length);
  return (
    <Mover clocks={clocks} tracks={tracks} box={{ left, top, width: tile * n, height }}>
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={{ position: 'absolute', left: i * tile, top: 0, width: tile, height }}>
          <Fill src={src} />
        </View>
      ))}
    </Mover>
  );
});

/** Comes from one side and leaves on the other, again and again, on a round clock. */
export const drift = (clock: string, from: number, to: number, ahead = 0): Track => ({ clock, at: [0, 1], x: (v) => from + (to - from) * v, ahead });

// ---------------------------------------------------------------- fire (Limbo's films: scripts/art/limbo/b3d/fire.py)
const BOOM = { src: require('../../../assets/limbo/boom.webp') as ImageSourcePropType, sheet: { n: 20, cols: 5 } };
const FLAME = { src: require('../../../assets/limbo/flame.webp') as ImageSourcePropType, sheet: { n: 12, cols: 6 } };
const LAUNCH = { src: require('../../../assets/limbo/launch.webp') as ImageSourcePropType, sheet: { n: 15, cols: 3 } };
const BITS: ImageSourcePropType[] = [require('../../../assets/limbo/bit-hull.webp'), require('../../../assets/limbo/bit-fin.webp'), require('../../../assets/limbo/bit-nose.webp')];

const PIECES = { n: 4, cols: 4 };

const BURST: Track[] = [{ clock: 'crash', at: [0, SNAP, 0.9, 1], opacity: (v) => (v < SNAP / 2 ? 0 : v > 0.9 ? 1 - (v - 0.9) / 0.1 : 1) }];

/** The explosion, `d` wide, its middle at x, y; with a few pieces that fly away. */
export const Boom = memo(function Boom({
  clocks,
  x,
  y,
  d,
  bits = 7,
  reach = 1,
  pieces: own,
  big = 1,
}: {
  clocks: Clocks;
  x: number;
  y: number;
  d: number;
  bits?: number;
  reach?: number;
  /** What flies away: a sheet with one row of four pieces (a rocket's, if there is none), and how big they are. */ pieces?: ImageSourcePropType;
  big?: number;
}) {
  const pieces = useMemo(
    () =>
      Array.from({ length: bits }, (_, i) => {
        const a = (i / bits) * 2 * Math.PI + 0.6 * Math.sin(i * 5.1);
        const far = d * reach * (0.55 + 0.3 * Math.abs(Math.sin(i * 3.7)));
        const s = d * (0.05 + 0.035 * Math.abs(Math.cos(i * 2.3))) * big;
        const spin = (i % 2 ? 1 : -1) * (300 + 120 * Math.sin(i * 1.9));
        const go = (v: number) => 1 - (1 - v) ** 2.2;
        const tracks: Track[] = [
          {
            clock: 'crash',
            at: [0, ...steps(14).map((t) => 0.03 + 0.97 * t)],
            x: (v) => Math.cos(a) * far * go(Math.max(0, (v - 0.03) / 0.97)),
            y: (v) => Math.sin(a) * far * 0.8 * go(Math.max(0, (v - 0.03) / 0.97)) + d * 0.5 * Math.max(0, v) ** 2,
            rotate: (v) => spin * v,
          },
          { clock: 'crash', at: [0, 0.03, 0.05, 0.7, 1], opacity: (v) => (v < 0.04 ? 0 : v <= 0.7 ? 1 : 1 - (v - 0.7) / 0.3) },
        ];
        return { i, tracks, box: { left: x - s / 2, top: y - s / 2, width: s, height: s } };
      }),
    [big, bits, d, reach, x, y],
  );
  return (
    <>
      <Mover clocks={clocks} tracks={BURST} box={{ left: x - d / 2, top: y - d / 2, width: d, height: d }}>
        <Film clocks={clocks} clock="crash" src={BOOM.src} sheet={BOOM.sheet} w={d} h={d} to={0.94} />
      </Mover>
      {pieces.map((p, i) => (
        <Mover key={i} clocks={clocks} tracks={p.tracks} box={p.box}>
          {own ? <Cell src={own} sheet={PIECES} i={p.i % 4} w={p.box.width} h={p.box.height} /> : <Fill src={BITS[p.i % 3]} mode="contain" />}
        </Mover>
      ))}
    </>
  );
});

/** A burning jet going down from x, y (the middle of its upper edge); `wide` = the width of the fire itself. Needs the round clock 'flame'. */
export const Flame = memo(function Flame({ clocks, x, y, wide, long, ahead, tracks }: { clocks: Clocks; x: number; y: number; wide: number; long: number; ahead?: number; tracks?: readonly Track[] }) {
  const w = wide * 2.15;
  const film = <Film clocks={clocks} clock="flame" src={FLAME.src} sheet={FLAME.sheet} w={w} h={long} ahead={ahead} />;
  const box = { left: x - w / 2, top: y, width: w, height: long };
  return tracks ? (
    <Mover clocks={clocks} tracks={tracks} box={box} origin={[w / 2, 0]}>
      {film}
    </Mover>
  ) : (
    <View pointerEvents="none" style={{ position: 'absolute', ...box }}>
      {film}
    </View>
  );
});

/** The smoke that a launch throws to both sides of the pad; x, y = the middle of the ground. It plays in the first seconds of 'trip'. */
export const LaunchSmoke = memo(function LaunchSmoke({ clocks, x, y, w }: { clocks: Clocks; x: number; y: number; w: number }) {
  const h = (w * 262) / 616;
  const tracks = useMemo<Track[]>(
    () => [
      trip('opacity', [
        [0, 0],
        [0.05, 1],
        [2.4, 1],
        [2.9, 0],
      ]),
    ],
    [],
  );
  return (
    <Mover clocks={clocks} tracks={tracks} box={{ left: x - w / 2, top: y - h * 0.83, width: w, height: h }}>
      <Film clocks={clocks} clock="trip" src={LAUNCH.src} sheet={LAUNCH.sheet} w={w} h={h} to={sec(2.4)} />
    </Mover>
  );
});

/** A lamp that goes on and off. Needs the round clock 'blink'. */
export const Lamp = memo(function Lamp({ clocks, x, y, d, src, ahead = 0 }: { clocks: Clocks; x: number; y: number; d: number; src: ImageSourcePropType; ahead?: number }) {
  const tracks = useMemo<Track[]>(() => [{ clock: 'blink', at: [0, 0.12, 0.3, 0.46, 1], opacity: (v) => (v >= 0.46 || v <= 0 ? 0.1 : v >= 0.12 && v <= 0.3 ? 1 : 0.1), ahead }], [ahead]);
  return (
    <Mover clocks={clocks} tracks={tracks} box={{ left: x - d / 2, top: y - d / 2, width: d, height: d }}>
      <Fill src={src} />
    </Mover>
  );
});

export const FLY: Track = shown('fly');
export const WAIT: Track = shown('wait');
export const Layer = ({ children }: { children: React.ReactNode }) => (
  <View style={FILL} pointerEvents="none">
    {children}
  </View>
);
