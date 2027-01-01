import React, { forwardRef, useImperativeHandle, useLayoutEffect, useMemo, useRef } from 'react';
import { View } from 'react-native';
import { RunnerHandle, RunnerProps, Stretch, along, lengthOf } from './types';

export type { RunnerHandle, Stretch } from './types';

// The browser's side: the run becomes one Web Animation, which the compositor plays by itself: it stays smooth while the page is busy
// with something else. (The app takes Runner.tsx.)

/** How close together the key frames of a stretch that is not even lie. */
const FRAME_MS = 16;
const n = (v: number) => +v.toFixed(3);

type Shape = { cells: number; rowH: number } | 'turns';

/** The look of position p; `lap` = the round of the strip it is seen in (the same picture shows at the end of one and the start of the next). */
function css(look: Shape, p: number, lap?: number): string {
  if (look === 'turns') return `rotate(${n(p * 360)}deg)`;
  return `translateY(${n((p - (lap ?? Math.floor(p / look.cells)) * look.cells - look.cells) * look.rowH)}px)`;
}

function keyFrames(look: Shape, stretches: Stretch[], total: number): Keyframe[] {
  const list: { offset: number; transform: string }[] = [];
  const add = (t: number, transform: string) => {
    const last = list[list.length - 1];
    const offset = last ? Math.max(last.offset, Math.min(1, t / total)) : 0;
    if (!last || last.offset !== offset || last.transform !== transform) list.push({ offset, transform });
  };
  let start = 0;
  for (const s of stretches) {
    const steps = s.even ? 1 : Math.max(2, Math.ceil(s.ms / FRAME_MS));
    for (let i = 0; i < steps; i++) {
      let t = start + (s.ms * i) / steps;
      let p = s.at((s.ms * i) / steps);
      const tEnd = start + (s.ms * (i + 1)) / steps;
      const pEnd = s.at((s.ms * (i + 1)) / steps);
      if (look === 'turns') {
        add(t, css(look, p));
        add(tEnd, css(look, pEnd));
        continue;
      }
      // where the strip starts over, it jumps back by its own length
      const up = pEnd >= p;
      const speed = (pEnd - p) / (tEnd - t || 1);
      for (let guard = 0; guard < 2000; guard++) {
        const lap = up ? Math.floor(p / look.cells + 1e-9) : Math.ceil(p / look.cells - 1e-9) - 1;
        const edge = (up ? lap + 1 : lap) * look.cells;
        add(t, css(look, p, lap));
        if (up ? pEnd <= edge : pEnd >= edge) {
          add(tEnd, css(look, pEnd, lap));
          break;
        }
        t += (edge - p) / speed;
        p = edge;
        add(t, css(look, p, lap));
      }
    }
    start += s.ms;
  }
  list[list.length - 1].offset = 1;
  return list;
}

const Runner = forwardRef(function Runner({ look, style, children }: RunnerProps, ref: React.Ref<RunnerHandle>) {
  const box = useRef<View>(null);
  const shape = useRef(look);
  const rest = useRef(0);
  const now = useRef<{ stretches: Stretch[]; anim: Animation; done?: (finished: boolean) => void } | null>(null);

  const handle = useMemo<RunnerHandle>(() => {
    const el = () => box.current as unknown as HTMLElement | null;
    const show = (p: number) => {
      const e = el();
      if (e) e.style.transform = css(shape.current, p);
    };
    const where = () => {
      const r = now.current;
      return r ? along(r.stretches, Math.min(Number(r.anim.currentTime ?? 0), lengthOf(r.stretches))) : rest.current;
    };
    const breakOff = () => {
      const r = now.current;
      now.current = null;
      if (!r) return;
      r.anim.onfinish = null;
      r.anim.cancel();
      r.done?.(false);
    };
    return {
      where,
      set: (p) => {
        rest.current = p;
        show(p);
        breakOff();
      },
      run: (stretches, done) => {
        const e = el();
        const ms = lengthOf(stretches);
        const to = along(stretches, ms);
        const since = document.timeline?.currentTime ?? null;
        breakOff();
        rest.current = to;
        show(to); // what stays once the animation is over
        if (!e?.animate) {
          setTimeout(() => done?.(true), ms);
          return;
        }
        const anim = e.animate(keyFrames(shape.current, stretches, ms), { duration: ms });
        // it counts from the moment where() speaks of, so a run that takes over from another goes on without a jerk
        if (since !== null) anim.startTime = since;
        now.current = { stretches, anim, done };
        anim.onfinish = () => {
          if (now.current?.anim !== anim) return;
          now.current = null;
          done?.(true);
        };
      },
      stop: () => {
        rest.current = where();
        show(rest.current);
        breakOff();
      },
    };
  }, []);
  useImperativeHandle(ref, () => handle, [handle]);

  const key = look === 'turns' ? look : `${look.cells} ${look.rowH}`;
  useLayoutEffect(() => {
    shape.current = look;
    if (!now.current) handle.set(rest.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, handle]);
  useLayoutEffect(() => {
    // a layer of its own from the start: it is not drawn anew when a run begins or ends
    const e = box.current as unknown as HTMLElement | null;
    if (e) e.style.willChange = 'transform';
    return () => handle.stop();
  }, [handle]);
  return (
    <View ref={box} style={style}>
      {children}
    </View>
  );
});

export default Runner;
