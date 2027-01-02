import React, { memo, useMemo } from 'react';
import { type ImageSourcePropType, View } from 'react-native';
import { type Clocks, Mover, type Track } from '../../components/motion/Motion';
import { Cell, Film, Fill, Group, Pic } from '../../premium/Film';
import { GLOW } from '../../premium/glows';
import { type FilmSheet, SNAP, line, momentsOf } from '../../premium/tracks';
import { trip } from './scene';

/* What Goal Rush and Cricket X share: a man on film, and a ball that flies with fire round it. */

/** Pictures of a 3D figure: the second at which each appears, and where its upper left corner lies (in widths of its stage). */
export interface ManFilm {
  img: ImageSourcePropType;
  at: readonly number[];
  x: readonly number[];
  y: readonly number[];
  w: number;
  h: number;
  cols: number;
  rows: number;
}
const which = (at: readonly number[], t: number) => {
  let i = 0;
  while (i + 1 < at.length && t >= at[i + 1] - 1e-9) i++;
  return i;
};
/** A man's film on a clock: `back` turns its seconds into moments of the clock (rising); pictures outside of 0..1 are left out. `S` = the width of his stage. */
export const Man = memo(function Man({ clocks, film, clock, back, S }: { clocks: Clocks; film: ManFilm; clock: string; back: (s: number) => number; S: number }) {
  const w = film.w * S;
  const h = film.h * S;
  const made = useMemo(() => {
    const starts = film.at.map(back);
    const at = [0, ...starts.filter((v) => v > SNAP * 2 && v < 1 - SNAP * 2).flatMap((v) => [v - SNAP, v]), 1];
    const pic = (v: number) => which(starts, Math.min(v, 1 - 2 * SNAP) + SNAP / 2); // (a picture that would begin at 1 belongs to the next clock)
    return {
      place: [{ clock, at, x: (v: number) => film.x[pic(v)] * S, y: (v: number) => film.y[pic(v)] * S }] as Track[],
      sheet: [{ clock, at, x: (v: number) => -(pic(v) % film.cols) * w, y: (v: number) => -Math.floor(pic(v) / film.cols) * h }] as Track[],
    };
  }, [S, back, clock, film, h, w]);
  return (
    <Mover clocks={clocks} tracks={made.place} box={{ left: 0, top: 0, width: w, height: h }}>
      <View style={{ width: w, height: h, overflow: 'hidden' }}>
        <Mover clocks={clocks} tracks={made.sheet} box={{ left: 0, top: 0, width: w * film.cols, height: h * film.rows }}>
          <Fill src={film.img} />
        </Mover>
      </View>
    </Mover>
  );
});

// ---- the fire (scripts/art/premium/comet.py): the ball in its picture is 132 wide, its middle at 130, 104 of 260 x 560
const COMET = { src: require('../../../assets/premium/comet.webp') as ImageSourcePropType, sheet: { n: 12, cols: 6 } };
const PULSE: Track[] = [{ clock: 'comet', at: [0, 0.25, 0.5, 0.75, 1], opacity: (v) => (v === 0.25 || v === 0.75 ? 0.8 : 1), times: 2 }];
const KINDLES: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.12, 0],
  [0.45, 1],
];
/** What the fire and the spin of the ball do: from its start on, and as it ends (`at` = the moment of the clock 'crash', `fade` = how long it takes). */
export interface FireTracks {
  burns: readonly Track[];
  heat: readonly Track[];
  spins: readonly Track[];
}
export const KINDLED: FireTracks = {
  burns: [
    trip('opacity', KINDLES),
    trip('scale', [
      [0, 0.3],
      [0.12, 0.3],
      [0.6, 1],
    ]),
  ],
  heat: [
    trip(
      'opacity',
      KINDLES.map(([t, v]) => [t, v * 0.24] as const),
    ),
  ],
  spins: [
    trip('opacity', [
      [0, 0],
      [SNAP * 120, 1],
    ]),
  ],
};
export function dying(at: number, fade: number, stop = at): FireTracks {
  const out = (top: number): Track[] => {
    const c = [[0, top] as const, [Math.max(SNAP, at - fade), top * 0.9] as const, [at, 0] as const, [1, 0] as const];
    return [{ clock: 'crash', at: momentsOf(c), opacity: line(c) }];
  };
  return { burns: out(1), heat: out(0.24), spins: [{ clock: 'crash', at: [0, stop - SNAP, stop, 1], opacity: (v) => (v < stop - SNAP / 2 ? 1 : 0) }] };
}

/** The ball, `d` wide, its middle at `at`. Needs the round clocks 'comet' and 'spin'. */
export const FireBall = memo(function FireBall({
  clocks,
  src,
  sheet,
  d,
  at,
  tracks,
  fire,
}: {
  clocks: Clocks;
  src: ImageSourcePropType;
  sheet: FilmSheet;
  d: number;
  at: { x: number; y: number };
  tracks: readonly Track[];
  fire: FireTracks;
}) {
  const k = d / 132;
  const box = { left: d / 2 - 130 * k, top: d / 2 - 104 * k, width: 260 * k, height: 560 * k };
  return (
    <Group clocks={clocks} tracks={tracks} box={{ left: at.x - d / 2, top: at.y - d / 2, width: d, height: d }} origin={[d / 2, d / 2]}>
      <Group clocks={clocks} tracks={fire.burns} box={box} origin={[130 * k, 104 * k]}>
        <Pic clocks={clocks} src={GLOW.orange} box={{ left: -170 * k, top: -200 * k, width: 600 * k, height: 660 * k }} tracks={PULSE} />
        <Film clocks={clocks} clock="comet" src={COMET.src} sheet={COMET.sheet} w={box.width} h={box.height} />
      </Group>
      <Cell src={src} sheet={sheet} i={0} w={d} h={d} />
      <Group clocks={clocks} tracks={fire.spins} box={{ left: 0, top: 0, width: d, height: d }}>
        <Film clocks={clocks} clock="spin" src={src} sheet={sheet} w={d} h={d} />
      </Group>
      <Group clocks={clocks} tracks={fire.heat} box={box}>
        <Film clocks={clocks} clock="comet" src={COMET.src} sheet={COMET.sheet} w={box.width} h={box.height} />
      </Group>
    </Group>
  );
});
