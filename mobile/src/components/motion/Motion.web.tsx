import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { View } from 'react-native';
import type { Clocks, MoverProps, Track } from './types';

export type { Clocks, Track } from './types';

// The browser's side: every track becomes a Web Animation of transform and opacity, which the compositor plays by itself.
// (The app takes Motion.tsx. What it is all about: types.ts)

const n = (v: number) => +v.toFixed(4);
const now = () => Number(document.timeline?.currentTime ?? 0);

/** How a part looks at moment v of a track. */
function look(t: Track, v: number): { transform?: string; opacity?: number } {
  const moves: string[] = [];
  if (t.x || t.y) moves.push(`translate(${n(t.x?.(v) ?? 0)}px, ${n(t.y?.(v) ?? 0)}px)`);
  if (t.rotate) moves.push(`rotate(${n(t.rotate(v))}deg)`);
  if (t.scale || t.scaleX) {
    const s = t.scale?.(v) ?? 1;
    moves.push(`scale(${n(s * (t.scaleX?.(v) ?? 1))}, ${n(s)})`);
  }
  return { ...(moves.length ? { transform: moves.join(' ') } : null), ...(t.opacity ? { opacity: n(Math.max(0, Math.min(1, t.opacity(v)))) } : null) };
}

/** The moments of a track between two times of its clock, as the key frames of an animation. */
function frames(t: Track, from: number, to: number): Keyframe[] {
  const [low, high] = from < to ? [from, to] : [to, from];
  const inside = t.at.filter((v) => v > low && v < high);
  const moments = [low, ...inside, high];
  const list = moments.map((v) => ({ offset: (v - low) / (high - low), ...look(t, v) }));
  return from < to ? list : list.reverse().map((f) => ({ ...f, offset: 1 - f.offset }));
}

interface Part {
  track: Track;
  el: HTMLElement;
  round?: Keyframe[];
  playing?: Animation;
}

class WebClocks implements Clocks {
  private parts = new Set<Part>();
  private levels: Record<string, number> = {};
  private runs: Record<string, { from: number; to: number; ms: number; since: number }> = {};
  private since: number | null = null;

  constructor(private rounds: Record<string, number>) {}

  attach(track: Track, el: HTMLElement): () => void {
    const part: Part = { track, el };
    this.parts.add(part);
    if (this.rounds[track.clock]) this.round(part);
    else {
      this.rest(part);
      this.play(part); // (a part may come into being while its clock runs)
    }
    return () => {
      part.playing?.cancel();
      this.parts.delete(part);
    };
  }
  start() {
    this.since = now();
    this.parts.forEach((p) => this.round(p));
  }
  stop() {
    this.since = null;
    this.parts.forEach((p) => {
      if (this.rounds[p.track.clock]) p.playing?.cancel();
    });
  }
  run(name: string, from: number, to: number, ms: number) {
    this.levels[name] = to;
    this.runs[name] = { from, to, ms, since: now() };
    this.parts.forEach((p) => {
      if (p.track.clock !== name) return;
      p.el.style.transition = '';
      this.rest(p);
      this.play(p);
    });
  }
  level(name: string, to: number, ms: number) {
    this.levels[name] = to;
    delete this.runs[name];
    this.parts.forEach((p) => {
      if (p.track.clock !== name) return;
      p.playing?.cancel();
      p.el.style.transition = `transform ${ms}ms ease-in-out, opacity ${ms}ms ease-in-out`;
      this.rest(p);
    });
  }

  /** Plays what is left of its clock's run. */
  private play(p: Part) {
    const r = this.runs[p.track.clock];
    p.playing?.cancel();
    if (!r || !p.el.animate || now() - r.since >= r.ms) return;
    p.playing = p.el.animate(frames(p.track, r.from, r.to), { duration: r.ms });
    p.playing.startTime = r.since;
  }
  /** Goes round with its clock. All parts of a clock count from the same moment, so they stay together. */
  private round(p: Part) {
    const ms = this.rounds[p.track.clock];
    if (!ms || this.since === null || !p.el.animate) return;
    p.playing?.cancel();
    const duration = ms / (p.track.times ?? 1);
    p.round ??= frames(p.track, 0, 1);
    p.playing = p.el.animate(p.round, { duration, iterations: Infinity, delay: -(p.track.ahead ?? 0) * duration });
    p.playing.startTime = this.since;
  }
  /** Stands as its level says: where the last run ended, or 0 for a clock that has not run. */
  private rest(p: Part) {
    const at = look(p.track, this.levels[p.track.clock] ?? 0);
    if (at.transform !== undefined) p.el.style.transform = at.transform;
    if (at.opacity !== undefined) p.el.style.opacity = String(at.opacity);
  }
}

/** The clocks of a screen. `rounds` = the round ones and their milliseconds; the others come into being when they are used. */
export function useClocks(rounds: Record<string, number>): Clocks {
  const made = useRef<Clocks | null>(null);
  return (made.current ??= new WebClocks(rounds));
}

/** One wrapper for every track: each holds one animation of its own, and together they add up. */
function Wrap({ clocks, track, style, children }: { clocks: Clocks; track: Track; style: object; children?: React.ReactNode }) {
  const ref = useRef<View>(null);
  useLayoutEffect(() => (clocks as WebClocks).attach(track, ref.current as unknown as HTMLElement), [clocks, track]);
  return (
    <View ref={ref} pointerEvents="none" style={style}>
      {children}
    </View>
  );
}

/** A box that moves as its tracks say. It never takes a touch. */
export const Mover = React.memo(function Mover({ clocks, tracks, box, origin, children }: MoverProps) {
  const { left, top, width, height } = box;
  const ox = origin?.[0];
  const oy = origin?.[1];
  const styles = useMemo(() => {
    const turn = ox === undefined ? null : { transformOrigin: `${n(ox)}px ${n(oy!)}px` };
    return { outer: { position: 'absolute', left, top, width, height, ...turn }, inner: { position: 'absolute', left: 0, top: 0, width, height, ...turn } };
  }, [left, top, width, height, ox, oy]);
  return tracks.reduceRight<React.ReactNode>(
    (inside, track, i) => (
      <Wrap key={i} clocks={clocks} track={track} style={i ? styles.inner : styles.outer}>
        {inside}
      </Wrap>
    ),
    children
  ) as React.ReactElement;
});
