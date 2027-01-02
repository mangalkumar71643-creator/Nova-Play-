import React, { forwardRef, memo, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Animated, Easing, Image, View } from 'react-native';
import { fmtX } from './look';

/*
 * The big number: 3D signs from one picture a colour (scripts/art/limbo/b3d/extras.py). It lives in a component of its own, so that
 * only it is drawn anew while it climbs.
 */
export type NumberLook = 'ice' | 'win' | 'lose';
const PICTURE: Record<NumberLook, number> = {
  ice: require('../../../assets/limbo/num-ice.webp'),
  win: require('../../../assets/limbo/num-win.webp'),
  lose: require('../../../assets/limbo/num-lose.webp'),
};
/** The signs in the picture, each in a cell of CELL x TALL pixels, and how much room one takes in the number. */
const SIGNS = '0123456789.,x';
const CELL = 125;
const TALL = 195;
const ROOM: Record<string, number> = { '.': 46, ',': 46, x: 100 };
const DIGIT = 87;

export interface NumberHandle {
  /** Climbs from 1.00x to `to` in `ms`; `onPass` when it gets to `target`. Resolves at the top. */
  climb: (to: number, ms: number, target: number, onPass: () => void) => Promise<void>;
  show: (value: number, look: NumberLook) => void;
  /** A short swell. */
  pop: () => void;
}

const Sign = memo(function Sign({ c, look, s }: { c: string; look: NumberLook; s: number }) {
  const room = (ROOM[c] ?? DIGIT) * s;
  return (
    <View style={{ width: room, height: TALL * s }}>
      <View style={{ position: 'absolute', left: (room - CELL * s) / 2, width: CELL * s, height: TALL * s, overflow: 'hidden' }}>
        <Image source={PICTURE[look]} style={{ width: CELL * SIGNS.length * s, height: TALL * s, transform: [{ translateX: -SIGNS.indexOf(c) * CELL * s }] }} resizeMode="stretch" fadeDuration={0} />
      </View>
    </View>
  );
});

const LimboNumber = memo(
  forwardRef<NumberHandle, { height: number; maxWidth: number }>(function LimboNumber({ height, maxWidth }, ref) {
    const [now, setNow] = useState<{ value: number; look: NumberLook }>({ value: 1, look: 'ice' });
    const run = useRef(0);
    const scale = useRef(new Animated.Value(1)).current;

    useEffect(
      () => () => {
        run.current++;
      },
      [],
    );
    useImperativeHandle(
      ref,
      () => ({
        show: (value, look) => {
          run.current++;
          setNow({ value, look });
        },
        pop: () => {
          scale.setValue(1.2);
          Animated.timing(scale, { toValue: 1, duration: 420, easing: Easing.out(Easing.back(2.2)), useNativeDriver: true }).start();
        },
        climb: (to, ms, target, onPass) =>
          new Promise<void>((resolve) => {
            const mine = ++run.current;
            const t0 = Date.now();
            const rate = Math.log(Math.max(1, to));
            let passed = false;
            const step = () => {
              if (run.current !== mine) return resolve();
              const u = Math.min(1, (Date.now() - t0) / Math.max(1, ms));
              const value = u >= 1 ? to : Math.max(1, Math.floor(Math.exp(rate * u ** 1.2) * 100) / 100);
              if (!passed && value >= target) {
                passed = true;
                onPass();
              }
              setNow({ value, look: passed ? 'win' : 'ice' });
              if (u >= 1) resolve();
              else requestAnimationFrame(step);
            };
            step();
          }),
      }),
      [scale],
    );

    const text = `${fmtX(now.value)}x`;
    const room = [...text].reduce((sum, c) => sum + (ROOM[c] ?? DIGIT), 0);
    const s = Math.min(height / TALL, maxWidth / room);
    return (
      <Animated.View style={{ height, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', transform: [{ scale }] }} accessible accessibilityLabel={text} testID="limbo-x">
        {[...text].map((c, i) => (
          <Sign key={text.length - i} c={c} look={now.look} s={s} />
        ))}
        {/* The other colours are got ready, so that a change shows at once. */}
        <View style={{ position: 'absolute', width: 2, height: 2, opacity: 0.02, overflow: 'hidden' }} pointerEvents="none">
          {(Object.keys(PICTURE) as NumberLook[]).map((l) => (
            <Image key={l} source={PICTURE[l]} style={{ width: CELL * SIGNS.length * s, height: TALL * s, position: 'absolute' }} resizeMode="stretch" fadeDuration={0} />
          ))}
        </View>
      </Animated.View>
    );
  }),
);
export default LimboNumber;
