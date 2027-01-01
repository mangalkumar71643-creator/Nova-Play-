import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { Animated } from 'react-native';
import { RunnerHandle, RunnerProps, Stretch, along, lengthOf } from './types';

export type { RunnerHandle, Stretch } from './types';

// The app's side: the run goes to the native animation driver as one timing with its own easing. (A browser takes Runner.web.tsx.)

const Runner = forwardRef(function Runner({ look, style, children }: RunnerProps, ref: React.Ref<RunnerHandle>) {
  const pos = useRef(new Animated.Value(0)).current;
  const rest = useRef(0);
  const now = useRef<{ stretches: Stretch[]; since: number } | null>(null);
  const anim = useRef<Animated.CompositeAnimation | null>(null);

  const handle = useMemo<RunnerHandle>(() => {
    // from the clock the run goes by (the last value the app saw can be a frame old)
    const where = () => (now.current ? along(now.current.stretches, Date.now() - now.current.since) : rest.current);
    return {
      where,
      set: (p) => {
        now.current = null;
        rest.current = p;
        anim.current?.stop();
        anim.current = null;
        pos.setValue(p);
      },
      run: (stretches, done) => {
        const ms = lengthOf(stretches);
        const from = along(stretches, 0);
        const to = along(stretches, ms);
        const span = to - from || 1e-6;
        const mine = { stretches, since: Date.now() };
        now.current = mine;
        pos.setValue(from); // (this ends a run in progress)
        anim.current = Animated.timing(pos, { toValue: to, duration: ms, easing: (u) => (along(stretches, u * ms) - from) / span, useNativeDriver: true });
        anim.current.start(({ finished }) => {
          if (now.current === mine) {
            now.current = null;
            rest.current = to;
          }
          done?.(finished);
        });
      },
      stop: () => {
        rest.current = where();
        now.current = null;
        anim.current?.stop();
        anim.current = null;
      },
    };
  }, [pos]);
  useImperativeHandle(ref, () => handle, [handle]);
  useEffect(() => () => anim.current?.stop(), []);

  const turns = look === 'turns';
  const cells = turns ? 1 : look.cells;
  const rowH = turns ? 0 : look.rowH;
  const transform = useMemo(
    () =>
      turns
        ? [{ rotate: pos.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }]
        : [{ translateY: Animated.modulo(pos, cells).interpolate({ inputRange: [0, cells], outputRange: [-cells * rowH, 0] }) }],
    [pos, turns, cells, rowH]
  );
  return <Animated.View style={[style, { transform }]}>{children}</Animated.View>;
});

export default Runner;
