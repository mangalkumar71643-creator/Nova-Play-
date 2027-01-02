import type { Track } from '../components/motion/types';

/* Small tools to write movements down as tables (components/motion). */

export const steps = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n);
export const wave = (t: number) => Math.sin(2 * Math.PI * t);
export const ease = (t: number) => t * t * (3 - 2 * t);
export const out = (t: number, pow = 3) => 1 - (1 - t) ** pow;
export const part = (v: number, from: number, to: number) => Math.max(0, Math.min(1, (v - from) / (to - from || 1)));
/** The way of a spring from 0 to 1: quickly there, a little past it and back. */
export const spring = (t: number) => (t >= 1 ? 1 : 1 - Math.exp(-7 * t) * (Math.cos(11 * t) + (7 / 11) * Math.sin(11 * t)));
/** Straight lines between the corners [moment, value]. */
export const line = (corners: readonly (readonly [number, number])[]) => (v: number) => {
  for (let i = 1; i < corners.length; i++) {
    const [t1, b] = corners[i];
    const [t0, a] = corners[i - 1];
    if (v <= t1) return v <= t0 ? a : a + ((b - a) * (v - t0)) / (t1 - t0 || 1);
  }
  return corners[corners.length - 1][1];
};
/** The moments of `corners`, for a track that uses line(corners). */
export const momentsOf = (corners: readonly (readonly [number, number])[]) => corners.map((c) => c[0]);

/** So short that no frame ever falls between two pictures. */
export const SNAP = 0.000001;
export type FilmSheet = { n: number; cols: number };

/** A film on a sheet: its window shows one picture at a time. `w` x `h` = a picture in pixels; from..to = the part of the clock it plays in. */
export function film(clock: string, f: FilmSheet, w: number, h: number, more?: Pick<Track, 'times' | 'ahead'> & { from?: number; to?: number }): Track[] {
  const { from = 0, to = 1, ...rest } = more ?? {};
  const at: number[] = from > 0 ? [0, from] : [0];
  const one = (to - from) / f.n;
  for (let i = 1; i < f.n; i++) at.push(from + i * one - SNAP, from + i * one);
  at.push(to);
  if (to < 1) at.push(1);
  const pic = (v: number) => Math.max(0, Math.min(f.n - 1, Math.floor((v - from) / one + (SNAP / one) * 0.5)));
  return [{ clock, at, x: (v) => -(pic(v) % f.cols) * w, y: (v) => -Math.floor(pic(v) / f.cols) * h, ...rest }];
}

/** Seen only while the clock is between two moments (from = 0 and to = 1 count as outside: at rest it is hidden). */
export const during = (clock: string, from = 0, to = 1): Track => ({
  clock,
  at: [...new Set([0, from, from + SNAP, to - SNAP, to, 1])].sort((a, b) => a - b),
  opacity: (v) => (v > from + SNAP / 2 && v < to - SNAP / 2 ? 1 : 0),
});
/** Seen as far as a level stands at 1. */
export const shown = (clock: string, top = 1): Track => ({ clock, at: [0, 1], opacity: (v) => v * top });
export const hidden = (clock: string): Track => ({ clock, at: [0, 1], opacity: (v) => 1 - v });
