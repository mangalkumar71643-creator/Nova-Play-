import React, { useMemo, useRef } from 'react';
import { Animated, Easing } from 'react-native';
import type { Clocks, MoverProps } from './types';

export type { Clocks, Track } from './types';

// The app's side: the tables run on the native animation driver. (A browser takes Motion.web.tsx. What it is all about: types.ts)

class NativeClocks implements Clocks {
  private values: Record<string, Animated.Value> = {};
  private loops: Animated.CompositeAnimation[] = [];

  constructor(private rounds: Record<string, number>) {}

  value(name: string): Animated.Value {
    return (this.values[name] ??= new Animated.Value(0));
  }
  start() {
    this.stop();
    this.loops = Object.keys(this.rounds).map((name) => {
      const v = this.value(name);
      v.setValue(0);
      return Animated.loop(Animated.timing(v, { toValue: 1, duration: this.rounds[name], easing: Easing.linear, useNativeDriver: true }));
    });
    this.loops.forEach((l) => l.start());
  }
  stop() {
    this.loops.forEach((l) => l.stop());
    this.loops = [];
  }
  run(name: string, from: number, to: number, ms: number) {
    const v = this.value(name);
    v.stopAnimation();
    v.setValue(from);
    Animated.timing(v, { toValue: to, duration: ms, easing: Easing.linear, useNativeDriver: true }).start();
  }
  level(name: string, to: number, ms: number) {
    Animated.timing(this.value(name), { toValue: to, duration: ms, useNativeDriver: true }).start();
  }
}

/** The clocks of a screen. `rounds` = the round ones and their milliseconds; the others come into being when they are used. */
export function useClocks(rounds: Record<string, number>): Clocks {
  const made = useRef<Clocks | null>(null);
  return (made.current ??= new NativeClocks(rounds));
}

type Node = Animated.AnimatedInterpolation<number> | Animated.Value;
const DEG = { inputRange: [-360, 360], outputRange: ['-360deg', '360deg'] };

/** A box that moves as its tracks say. It never takes a touch. */
export const Mover = React.memo(function Mover({ clocks, tracks, box, origin, children }: MoverProps) {
  const { width, height } = box;
  const dx = origin ? origin[0] - width / 2 : 0;
  const dy = origin ? origin[1] - height / 2 : 0;
  const moving = useMemo(() => {
    const sum: Partial<Record<'x' | 'y' | 'rotate', Node>> = {};
    const product: Partial<Record<'scale' | 'scaleX' | 'opacity', Node>> = {};
    for (const t of tracks) {
      const clock = (clocks as NativeClocks).value(t.clock);
      const v: Node = t.times || t.ahead ? (Animated.modulo(Animated.add(Animated.multiply(clock, t.times ?? 1), t.ahead ?? 0), 1) as unknown as Node) : clock;
      const read = (f: (v: number) => number): Node => v.interpolate({ inputRange: [...t.at], outputRange: t.at.map(f), extrapolate: 'clamp' });
      for (const key of ['x', 'y', 'rotate'] as const) {
        const f = t[key];
        if (f) sum[key] = sum[key] ? (Animated.add(sum[key]!, read(f)) as unknown as Node) : read(f);
      }
      for (const key of ['scale', 'scaleX', 'opacity'] as const) {
        const f = t[key];
        if (f) product[key] = product[key] ? (Animated.multiply(product[key]!, read(f)) as unknown as Node) : read(f);
      }
    }
    const transform: object[] = [];
    if (dx || dy) transform.push({ translateX: dx }, { translateY: dy });
    if (sum.x) transform.push({ translateX: sum.x });
    if (sum.y) transform.push({ translateY: sum.y });
    if (sum.rotate) transform.push({ rotate: sum.rotate.interpolate(DEG) });
    if (product.scale) transform.push({ scale: product.scale });
    if (product.scaleX) transform.push({ scaleX: product.scaleX });
    if (dx || dy) transform.push({ translateX: -dx }, { translateY: -dy });
    return { ...(transform.length ? { transform } : null), ...(product.opacity ? { opacity: product.opacity } : null) } as any;
  }, [clocks, tracks, dx, dy]);
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: box.left, top: box.top, width, height }, moving]}>
      {children}
    </Animated.View>
  );
});
