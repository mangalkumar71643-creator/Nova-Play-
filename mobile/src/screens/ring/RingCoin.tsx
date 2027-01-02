import React, { forwardRef, memo, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { Animated, Image, View } from 'react-native';
import type { RingSymbol } from '../../api/backend';

/*
 * The coin in the well: it flips over and over and comes to rest on the spin's sign.
 *
 * One picture holds it in 7 positions of half a turn (the columns) for each sign (the rows), drawn in 3D by scripts/art/ringgauntlet/b3d
 * (coin.py, pack.py). Only that picture's place behind the window moves, in steps, on the native animation driver. A spin speeds up
 * evenly; once the result is known the coin turns on at the same speed and slows down onto it, so nothing jumps.
 */
export type RingCoinHandle = {
  /** Sets the coin turning until `land`. */
  start: (fast: boolean) => void;
  /** Lets it come to rest on `symbol`; resolves once it lies still. */
  land: (symbol: RingSymbol) => Promise<void>;
  set: (symbol: RingSymbol) => void;
};

/** The rows of the picture, in the order the signs come round. */
const ORDER: RingSymbol[] = ['CIRCLE', 'BLANK', 'TRIANGLE', 'OUT', 'SQUARE'];
const STEPS = 7;
const ROUND = ORDER.length * STEPS;
/** Positions a second (7 are half a turn), and how long it takes to get there. */
const SPEED = { normal: 62, fast: 92 };
const ACCEL_MS = 160;
/** How far it still turns while slowing down; it swings a little past the sign and back. */
const STOP = { normal: 12, fast: 9 };
const BACK = 0.7;
/** The longest it turns while waiting for the server. */
const LONGEST_MS = 30000;
/** The next position appears at once, not gradually. */
const SNAP = 0.000001;

const restOf = (symbol: RingSymbol) => ORDER.indexOf(symbol) * STEPS + STEPS / 2;
const travelled = (ms: number, speed: number) => (ms <= ACCEL_MS ? (speed * ms * ms) / (2000 * ACCEL_MS) : (speed * ACCEL_MS) / 2000 + (speed * (ms - ACCEL_MS)) / 1000);
const easeOutBack = (k: number) => 1 + (BACK + 1) * (k - 1) ** 3 + BACK * (k - 1) ** 2;

/** `of(k)` for the k-th of `n` positions, as a staircase. */
function stairs(n: number, width: number, of: (k: number) => number) {
  const inputRange: number[] = [];
  const outputRange: number[] = [];
  for (let k = 0; k < n; k++) {
    inputRange.push(k * width, (k + 1) * width - SNAP);
    outputRange.push(of(k), of(k));
  }
  return { inputRange, outputRange, extrapolate: 'clamp' as const };
}

const RingCoin = memo(
  forwardRef<RingCoinHandle, { size: number; initial?: RingSymbol }>(function RingCoin({ size, initial = 'BLANK' }, ref) {
    const first = useRef(restOf(initial)).current;
    const pos = useRef(new Animated.Value(first)).current;
    const resting = useRef(first);
    const turning = useRef<{ from: number; at: number; speed: number } | null>(null);

    useEffect(() => () => pos.stopAnimation(), [pos]);

    useImperativeHandle(
      ref,
      () => ({
        set: (symbol) => {
          turning.current = null;
          pos.stopAnimation();
          resting.current = restOf(symbol);
          pos.setValue(resting.current);
        },
        start: (fast) => {
          pos.stopAnimation();
          const speed = fast ? SPEED.fast : SPEED.normal;
          const from = resting.current;
          const far = travelled(LONGEST_MS, speed);
          turning.current = { from, at: Date.now(), speed };
          pos.setValue(from);
          Animated.timing(pos, { toValue: from + far, duration: LONGEST_MS, easing: (u) => travelled(u * LONGEST_MS, speed) / far, useNativeDriver: true }).start();
        },
        land: (symbol) =>
          new Promise<void>((resolve) => {
            const run = turning.current;
            turning.current = null;
            // Where it is now comes from the clock it runs on: the position last drawn is up to a frame old.
            pos.stopAnimation();
            const gone = run ? Math.min(LONGEST_MS, Date.now() - run.at) : 0;
            const from = run ? run.from + travelled(gone, run.speed) : resting.current;
            const top = run?.speed ?? SPEED.normal;
            const speed = Math.max(top * 0.45, gone >= ACCEL_MS ? top : (top * gone) / ACCEL_MS);
            const stop = top >= SPEED.fast ? STOP.fast : STOP.normal;
            const rest = restOf(symbol);
            const target = rest + ROUND * Math.ceil((from + stop - rest) / ROUND - 1e-9);
            const cruise = Math.max(0, target - stop - from);
            const cruiseMs = (cruise / speed) * 1000;
            const stopMs = (((BACK + 3) * stop) / speed) * 1000;
            const total = cruiseMs + stopMs;
            pos.setValue(from);
            Animated.timing(pos, {
              toValue: target,
              duration: total,
              easing: (u) => {
                const t = u * total;
                return (t <= cruiseMs ? (speed * t) / 1000 : cruise + stop * easeOutBack((t - cruiseMs) / stopMs)) / (target - from);
              },
              useNativeDriver: true,
            }).start(({ finished }) => {
              resting.current = rest;
              if (finished) pos.setValue(rest); // the same picture with a small number
              resolve();
            });
          }),
      }),
      [pos],
    );

    const { x, y } = useMemo(() => {
      const at = Animated.modulo(pos, ROUND);
      return {
        x: at.interpolate(stairs(ROUND, 1, (k) => -(k % STEPS) * size)),
        y: at.interpolate(stairs(ORDER.length, STEPS, (row) => -row * size)),
      };
    }, [pos, size]);

    return (
      <View style={{ width: size, height: size, overflow: 'hidden' }} testID="rg-coin">
        <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: size * STEPS, height: size * ORDER.length, transform: [{ translateX: x }, { translateY: y }] }}>
          <Image source={require('../../../assets/ringgauntlet/coin.webp')} style={{ width: size * STEPS, height: size * ORDER.length }} resizeMode="stretch" fadeDuration={0} />
        </Animated.View>
      </View>
    );
  }),
);
export default RingCoin;
