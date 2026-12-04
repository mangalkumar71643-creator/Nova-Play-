import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Animated, Image, View } from 'react-native';
import Svg, { G, Path, Text as SvgText } from 'react-native-svg';
import type { BullSlice } from '../../api/backend';

/*
 * The power wheel of the power-wheel slot: the disc of the level in play turns under a still steel rim (its lamps chase while it
 * turns), with the pointer at the top and the hub that names the level. `spin` turns the disc until the slice the server drew is
 * under the pointer (anywhere inside it, like a real wheel) and lights that slice. The multipliers are drawn in the pictures
 * (scripts/art/bullwheel/wheels.js, from the server's wheels, recorded in assets/bullwheel/wheels.json); if the server's wheel of
 * a level ever differs from the picture's, that disc is drawn here instead, with the server's numbers, so it always shows what it
 * pays.
 */

const ART = {
  discs: [require('../../../assets/bullwheel/wheel-1.webp'), require('../../../assets/bullwheel/wheel-2.webp'), require('../../../assets/bullwheel/wheel-3.webp')],
  hubs: [require('../../../assets/bullwheel/wheel-hub-1.webp'), require('../../../assets/bullwheel/wheel-hub-2.webp'), require('../../../assets/bullwheel/wheel-hub-3.webp')],
  rim: require('../../../assets/bullwheel/wheel-rim.webp'),
  lights: require('../../../assets/bullwheel/wheel-lights.webp'),
};
const DRAWN: BullSlice[][] = require('../../../assets/bullwheel/wheels.json');

/** The wheel's own units (as drawn): a 320-unit square, its centre at 160, 160; the slices between R1 and R2; 20 lamps. */
const UNITS = 320;
const C = 160;
const R1 = 42;
const R2 = 136;
const LAMP_STEP = 18;
/** The slice colours of a disc drawn here (alternating), per level, and of a LEVEL UP slice. */
const PLAIN = [
  ['#C4561A', '#7E3410', '#1A9AD8'],
  ['#1C6AD8', '#0E3E94', '#D82A12'],
  ['#D8201A', '#8A0C08', '#E8A420'],
];

export type PowerWheelHandle = {
  /** Turns the disc in play to `slice` (0 to 9, clockwise from the top); resolves once it has stopped and the slice is lit. */
  spin: (slice: number, opts: { fast: boolean; onTick: () => void }) => Promise<void>;
  /** Back to rest: slice 0 under the pointer, nothing lit. */
  reset: () => void;
};

const same = (a: BullSlice[] | undefined, b: BullSlice[] | undefined) => !!a && !!b && a.length === b.length && a.every((v, i) => v === b[i]);
/** The wheel slows down evenly to a stop (quartic ease-out); the ticks follow the same curve. */
const easeOut = (t: number) => 1 - Math.pow(1 - t, 4);

/** A slice as a path in the wheel's units, `deg` degrees clockwise from the top, `n` slices round. */
function wedge(deg: number, n: number, r1 = R1, r2 = R2): string {
  const half = 180 / n;
  const p = (r: number, a: number) => {
    const rad = (a * Math.PI) / 180;
    return `${(C + Math.sin(rad) * r).toFixed(2)} ${(C - Math.cos(rad) * r).toFixed(2)}`;
  };
  return `M${p(r2, deg - half)} A ${r2} ${r2} 0 0 1 ${p(r2, deg + half)} L ${p(r1, deg + half)} A ${r1} ${r1} 0 0 0 ${p(r1, deg - half)} Z`;
}

/** A disc drawn here from the server's numbers (when they are not the pictures'). */
function PlainDisc({ size, level, slices }: { size: number; level: number; slices: BullSlice[] }) {
  const n = slices.length;
  const look = PLAIN[level - 1] ?? PLAIN[0];
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${UNITS} ${UNITS}`}>
      {slices.map((v, i) => (
        <Path key={`s${i}`} d={wedge((i * 360) / n, n)} fill={v === 'UP' ? look[2] : i % 2 ? look[1] : look[0]} stroke="#0E1012" strokeWidth={3} />
      ))}
      {slices.map((v, i) => (
        <G key={`t${i}`} transform={`rotate(${(i * 360) / n} ${C} ${C})`}>
          {v === 'UP' ? (
            <>
              <SvgText x={C} y={C - 96} textAnchor="middle" fontSize={14} fontWeight="bold" fill="#FFFFFF" stroke="#0A0A0A" strokeWidth={0.8}>
                LEVEL
              </SvgText>
              <SvgText x={C} y={C - 80} textAnchor="middle" fontSize={15} fontWeight="bold" fill="#FFFFFF" stroke="#0A0A0A" strokeWidth={0.8}>
                UP
              </SvgText>
            </>
          ) : (
            <SvgText x={C} y={C - 88} textAnchor="middle" fontSize={String(v).length > 2 ? 22 : 26} fontWeight="bold" fill="#FFF4D0" stroke="#120604" strokeWidth={1}>
              {`${v}×`}
            </SvgText>
          )}
        </G>
      ))}
    </Svg>
  );
}

const PowerWheel = forwardRef(function PowerWheel({ size, level, wheels }: { size: number; level: number; wheels: BullSlice[][] }, ref: React.Ref<PowerWheelHandle>) {
  const rot = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;
  const angle = useRef(0);
  const timers = useRef<ReturnType<typeof setInterval>[]>([]);
  const [lightsOn, setLightsOn] = useState(0);
  const [won, setWon] = useState<number | null>(null);
  const L = Math.max(1, Math.min(3, level));
  const slices = wheels[L - 1] ?? DRAWN[L - 1];
  const n = slices.length;
  const picture = same(slices, DRAWN[L - 1]);
  const k = size / UNITS;

  useEffect(
    () => () => {
      timers.current.forEach((t) => clearInterval(t));
      rot.stopAnimation();
      glow.stopAnimation();
    },
    [glow, rot]
  );

  /** Turns clockwise, several times round, to stop with slice `index` under the pointer; ticks as each edge passes it. */
  const turn = (index: number, ms: number, turns: number, onTick: () => void) =>
    new Promise<void>((resolve) => {
      const step = 360 / n;
      const from = angle.current;
      // where it stops: the slice under the pointer, a little off its middle (but well inside it)
      const offset = (Math.random() - 0.5) * step * 0.6;
      const rest = (((-index * step + offset - from) % 360) + 360) % 360;
      const to = from + turns * 360 + rest;
      angle.current = to;
      rot.setValue(from);
      // an edge passes the pointer when the turn is half a slice past a whole number of slices
      const edges: number[] = [];
      const first = Math.ceil((from - step / 2) / step) * step + step / 2;
      for (let a = first; a < to; a += step) edges.push(a);
      const started = Date.now();
      let next = 0;
      const ticker = setInterval(() => {
        const t = (Date.now() - started) / ms;
        const reached = from + (to - from) * easeOut(Math.min(1, t));
        // one click a frame at most, however many edges went by
        let passed = false;
        while (next < edges.length && edges[next] <= reached) {
          next++;
          passed = true;
        }
        if (passed) onTick();
        if (t >= 1) clearInterval(ticker);
      }, 16);
      timers.current.push(ticker);
      Animated.timing(rot, { toValue: to, duration: ms, easing: easeOut, useNativeDriver: true }).start(() => {
        clearInterval(ticker);
        resolve();
      });
    });

  useImperativeHandle(ref, () => ({
    spin: async (slice, { fast, onTick }) => {
      setWon(null);
      glow.stopAnimation();
      glow.setValue(0);
      const chase = setInterval(() => setLightsOn((v) => 1 - v), fast ? 100 : 150);
      timers.current.push(chase);
      try {
        await turn(slice, fast ? 2000 : 4200, fast ? 3 : 5, onTick);
      } finally {
        clearInterval(chase);
      }
      setWon(slice);
      Animated.loop(Animated.sequence([Animated.timing(glow, { toValue: 1, duration: 230, useNativeDriver: true }), Animated.timing(glow, { toValue: 0.3, duration: 230, useNativeDriver: true })]), { iterations: 4 }).start();
    },
    reset: () => {
      timers.current.forEach((t) => clearInterval(t));
      timers.current = [];
      rot.stopAnimation();
      glow.stopAnimation();
      angle.current = 0;
      rot.setValue(0);
      glow.setValue(0);
      setWon(null);
      setLightsOn(0);
    },
  }));

  const fill = { position: 'absolute' as const, left: 0, top: 0, width: size, height: size };
  const turning = { transform: [{ rotate: rot.interpolate({ inputRange: [0, 360], outputRange: ['0deg', '360deg'] }) }] };
  const litPath = useMemo(() => wedge(0, n), [n]);

  return (
    <View style={{ width: size, height: size }} testID="sh-wheel">
      <Animated.View style={[fill, turning]}>
        {picture ? <Image source={ART.discs[L - 1]} style={fill} resizeMode="stretch" fadeDuration={0} /> : <PlainDisc size={size} level={L} slices={slices} />}
        {won !== null ? (
          <Animated.View style={[fill, { opacity: glow, transform: [{ rotate: `${(won * 360) / n}deg` }] }]} pointerEvents="none">
            <Svg width={size} height={size} viewBox={`0 0 ${UNITS} ${UNITS}`}>
              <Path d={litPath} fill="#FFF3B0" fillOpacity={0.32} stroke="#FFE680" strokeWidth={5} />
            </Svg>
          </Animated.View>
        ) : null}
      </Animated.View>
      <Image source={ART.rim} style={fill} resizeMode="stretch" fadeDuration={0} />
      <Image source={ART.lights} style={[fill, { transform: [{ rotate: lightsOn ? `${LAMP_STEP}deg` : '0deg' }] }]} resizeMode="stretch" fadeDuration={0} />
      <Image source={ART.hubs[L - 1]} style={{ position: 'absolute', left: 110 * k, top: 110 * k, width: 100 * k, height: 100 * k }} resizeMode="stretch" fadeDuration={0} />
    </View>
  );
});

export default PowerWheel;
