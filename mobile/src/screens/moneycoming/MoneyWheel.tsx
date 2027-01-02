import React, { forwardRef, memo, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Image, ImageSourcePropType, StyleSheet, View } from 'react-native';
import { Text } from '../../components/AppText';
import { Mover, useClocks } from '../../components/motion/Motion';
import Runner, { RunnerHandle, Stretch } from '../../components/motion/Runner';
import { A, BULBS, FLICK, GOLD, POP, QUICK, SLOW, TIMES, TOP_H, U_W, WEDGE, WHEEL } from './art';

/*
 * The head of the machine: the arch, the great wheel in its ring of bulbs, the coin in its middle and the ruby hand over it. The wheel
 * drifts round slowly while nobody needs it. When the special reel stops on WHEEL with a win it runs to the field the server drew: one
 * movement on the native animation driver (a browser: on the compositor), so it turns evenly and comes to rest without a jerk. The hand
 * gives way to the pins as they pass, and the clicks of the sound come from the same table of times.
 */
export type WheelHandle = {
  /** Runs to field `index`; resolves once it stands still and the field is lit. */
  run: (index: number, quick: boolean) => Promise<void>;
  /** Puts the light out and lets it drift again. */
  rest: () => void;
};

const FIELDS = 20;
/** One slow round at rest. */
const DRIFT_MS = 72000;
/** The run: how long, how many rounds, how much of the time it takes to get up to speed. */
const RUN = { ms: 4700, rounds: 4, start: 0.13 };
const QUICK_RUN = { ms: 1900, rounds: 2, start: 0.16 };
const ONCE = {};

/** A run of `d` rounds from `from`: evenly faster, then slower and slower. */
function way(from: number, d: number, { ms, start }: { ms: number; start: number }): Stretch[] {
  const up = ms * start;
  const down = ms - up;
  const top = d / (up / 2 + down / 2.9); // rounds a millisecond at its fastest
  const first = (top * up) / 2;
  return [
    { ms: up, at: (t) => from + (top * t * t) / (2 * up) },
    { ms: down, at: (t) => from + first + ((top * down) / 2.9) * (1 - (1 - t / down) ** 2.9) },
  ];
}

/** When the pins pass the hand, the ones it has time to fall back between (milliseconds from the start of the run). */
function clicks(stretches: Stretch[], gap: number): number[] {
  const out: number[] = [];
  let pin: number | null = null;
  let start = 0;
  for (const s of stretches) {
    for (let t = 0; t <= s.ms; t += 4) {
      const now = Math.floor(s.at(t) * FIELDS + 0.5);
      if (pin !== null && now !== pin && start + t - (out[out.length - 1] ?? -gap) >= gap) out.push(start + t);
      pin = now;
    }
    start += s.ms;
  }
  return out;
}

const Pic = ({ source, x, y, w, h, k }: { source: ImageSourcePropType; x: number; y: number; w: number; h: number; k: number }) => (
  <Image source={source} style={{ position: 'absolute', left: x * k, top: y * k, width: w * k, height: h * k }} resizeMode="stretch" fadeDuration={0} />
);

const MoneyWheel = memo(
  forwardRef(function MoneyWheel({ k, fields, lively, onClick }: { k: number; fields: number[]; lively: boolean; onClick: () => void }, ref: React.Ref<WheelHandle>) {
    const disc = useRef<RunnerHandle>(null);
    const once = useClocks(ONCE);
    const slow = useClocks(SLOW);
    const quick = useClocks(QUICK);
    const [won, setWon] = useState<number | null>(null);
    const [running, setRunning] = useState(false);
    const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
    const clickRef = useRef(onClick);
    clickRef.current = onClick;
    const fast = lively || running;

    const drift = () => {
      const d = disc.current;
      if (!d) return;
      const from = d.where() % 1;
      d.run([{ ms: DRIFT_MS, even: true, at: (t) => from + t / DRIFT_MS }], (finished) => finished && drift());
    };
    const driftRef = useRef(drift);
    driftRef.current = drift;
    useEffect(() => {
      driftRef.current();
      const list = timers.current;
      return () => {
        list.forEach(clearTimeout);
        // eslint-disable-next-line react-hooks/exhaustive-deps
        disc.current?.stop();
      };
    }, []);
    useEffect(() => {
      const c = fast ? quick : slow;
      c.start();
      return () => c.stop();
    }, [fast, quick, slow]);

    useImperativeHandle(ref, () => ({
      run: (index, hurry) =>
        new Promise<void>((resolve) => {
          const d = disc.current;
          if (!d) return resolve();
          const plan = hurry ? QUICK_RUN : RUN;
          const from = d.where() % 1;
          // it stops somewhere in the field, not always in the middle of it
          const stop = (FIELDS - index) / FIELDS + (Math.random() - 0.5) * (0.56 / FIELDS);
          let far = plan.rounds + stop - from;
          if (far < plan.rounds) far += 1;
          const stretches = way(from, far, plan);
          setWon(null);
          setRunning(true);
          timers.current.forEach(clearTimeout);
          timers.current.length = 0;
          clicks(stretches, 72).forEach((t) =>
            timers.current.push(
              setTimeout(() => {
                once.run('flick', 0, 1, 130);
                clickRef.current();
              }, t),
            ),
          );
          d.run(stretches, () => {
            setRunning(false);
            setWon(index);
            once.run('wedge', 0, 4, 2600);
            once.run('pop', 0, 1, 620);
            resolve();
          });
        }),
      rest: () => {
        if (won === null) return;
        setWon(null);
        drift();
      },
    }));

    const w = WHEEL;
    const box = { left: (w.x - w.d / 2) * k, top: (w.y - w.d / 2) * k, width: w.d * k, height: w.d * k };
    const ring = { left: (w.x - 150) * k, top: (w.y - 150) * k, width: 300 * k, height: 300 * k };
    const hand = { left: (w.x - 25) * k, top: 2 * k, width: 50 * k, height: 55 * k };
    const bulbs = fast ? quick : slow;
    return (
      <View style={{ position: 'absolute', left: 0, top: 0, width: U_W * k, height: TOP_H * k }} pointerEvents="none">
        <Runner ref={disc} look="turns" style={[{ position: 'absolute' }, box]}>
          <Image source={A.disc} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
          {won !== null ? (
            <View style={[styles.fill, { transform: [{ rotate: `${(won * 360) / FIELDS}deg` }] }]}>
              <Mover clocks={once} tracks={WEDGE} box={{ left: 0, top: 0, width: box.width, height: box.height }}>
                <Image source={A.wedge} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
              </Mover>
            </View>
          ) : null}
        </Runner>
        <Pic source={A.gloss} x={w.x - w.d / 2} y={w.y - w.d / 2} w={w.d} h={w.d} k={k} />
        <Pic source={A.top} x={0} y={0} w={U_W} h={TOP_H} k={k} />
        {[A.bulbsA, A.bulbsB].map((img, i) => (
          <Mover key={`${i}${fast}`} clocks={bulbs} tracks={BULBS[i]} box={ring}>
            <Image source={img} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
          </Mover>
        ))}
        <Pic source={A.hub} x={w.x - 40} y={w.y - 40} w={80} h={80} k={k} />
        <Mover clocks={once} tracks={FLICK} box={hand} origin={[hand.width / 2, hand.height * 0.28]}>
          <Image source={A.hand} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
        </Mover>
        {won !== null ? (
          <Mover clocks={once} tracks={POP} box={{ left: (w.x - 82) * k, top: (w.y - 49) * k, width: 164 * k, height: 98 * k }}>
            <View style={[styles.fill, styles.center]} testID="mc-wheel" accessibilityLabel={`${fields[won]}x`}>
              {TIMES[fields[won]] ? (
                <Image source={TIMES[fields[won]]} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
              ) : (
                <Text style={[styles.times, { fontSize: 62 * k }]}>{fields[won]}x</Text>
              )}
            </View>
          </Mover>
        ) : null}
      </View>
    );
  }),
);

export default MoneyWheel;

const styles = StyleSheet.create({
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  center: { alignItems: 'center', justifyContent: 'center' },
  times: { color: GOLD, fontWeight: '900', textShadowColor: '#3A0000', textShadowRadius: 9, textShadowOffset: { width: 0, height: 3 } },
});
