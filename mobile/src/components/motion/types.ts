import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

/**
 * Motion that costs the phone next to nothing: parts of a picture that swing, breathe and glow for as long as a screen is open.
 *
 * A `Mover` is a box whose movements are written down as tables. The app hands them to the native animation driver (Motion.tsx), a
 * browser to its compositor (Motion.web.tsx), so no JavaScript runs while things move. (Animated in a browser works every frame out
 * in JavaScript, and sixty moving parts would keep a cheap phone busy with nothing else.)
 */

/** One movement: which clock drives it, and what it does at each moment of that clock. Straight lines lie between the moments. */
export interface Track {
  clock: string;
  at: readonly number[];
  /** Round clocks only: how many rounds in one round of the clock, and how far ahead of it (0..1). */
  times?: number;
  ahead?: number;
  /** Pixels. */
  x?: (v: number) => number;
  y?: (v: number) => number;
  /** Degrees. */
  rotate?: (v: number) => number;
  scale?: (v: number) => number;
  scaleX?: (v: number) => number;
  /** The opacities of several tracks are multiplied. */
  opacity?: (v: number) => number;
}

export interface Clocks {
  /** Starts the round clocks (each goes from 0 to 1 again and again) and lets them rest. */
  start(): void;
  stop(): void;
  /** Runs a clock once, from `from` to `to`, where it then stays. */
  run(clock: string, from: number, to: number, ms: number): void;
  /** Moves a level between 0 and 1 to `to`, from wherever it stands. */
  level(clock: string, to: number, ms: number): void;
}

export interface MoverProps {
  clocks: Clocks;
  /** Must stay the same list between renders (a constant, or useMemo): its tables are worked out once. */
  tracks: readonly Track[];
  /** Where it sits in its parent, in pixels. */
  box: { left: number; top: number; width: number; height: number };
  /** The point it turns and grows about, in pixels of its own box. The middle if left out. */
  origin?: readonly [number, number];
  children?: ReactNode;
}

// ---- something that runs along (a reel's strip, a turning arrow) ----

/** A stretch of a run, `ms` long: `at` gives the position `t` milliseconds into it. `even` = a straight line from end to end. */
export interface Stretch {
  ms: number;
  at: (t: number) => number;
  even?: boolean;
}

export interface RunnerHandle {
  /** Puts it at a position, at rest. */
  set(p: number): void;
  /** Runs through the stretches, one after the other. `done` hears whether it got to the end (false: another run, set or stop broke in). */
  run(stretches: Stretch[], done?: (finished: boolean) => void): void;
  /** Where it is now. */
  where(): number;
  stop(): void;
}

export interface RunnerProps {
  /**
   * What a position looks like. A strip of `cells` rows falls by one row for every 1 and starts over after `cells` of them (it must
   * show its first rows again at its foot); something that turns goes once round for every 1.
   */
  look: { cells: number; rowH: number } | 'turns';
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

/** The position `t` milliseconds into a run. */
export function along(stretches: Stretch[], t: number): number {
  let rest = Math.max(0, t);
  for (const s of stretches) {
    if (rest <= s.ms) return s.at(rest);
    rest -= s.ms;
  }
  const last = stretches[stretches.length - 1];
  return last.at(last.ms);
}
export const lengthOf = (stretches: Stretch[]) => stretches.reduce((sum, s) => sum + s.ms, 0);
