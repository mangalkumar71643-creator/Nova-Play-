import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Text } from '../../components/AppText';
import type { GemWheelSegment } from '../../api/backend';

/*
 * The Lucky Wheel of the gem-wheel slot: two rings that turn on their own (the outer ring's 16 segments and the royal ring's 8),
 * under a still gold rim whose lamps chase while it turns, the pointer at the top and the hub with the royal ring's pointer.
 * `spin` turns the outer ring until the segment the server drew is under the pointer (anywhere inside it, like a real wheel) and,
 * when that is the ROYAL segment, then turns the royal ring the same way. The prizes are drawn in the pictures
 * (scripts/art/gemwheel/wheel.js, from the server's wheel, recorded in assets/gemwheel/wheel.json); if the server's wheel ever
 * differs from the pictures', the prizes are written over plain rings instead, so the wheel always shows what it pays.
 */

const ART = {
  outer: require('../../../assets/gemwheel/wheel-outer.webp'),
  outerLabels: require('../../../assets/gemwheel/wheel-outer-labels.webp'),
  inner: require('../../../assets/gemwheel/wheel-inner.webp'),
  innerLabels: require('../../../assets/gemwheel/wheel-inner-labels.webp'),
  rim: require('../../../assets/gemwheel/wheel-rim.webp'),
  lights: require('../../../assets/gemwheel/wheel-lights.webp'),
  hub: require('../../../assets/gemwheel/wheel-hub.webp'),
};
const DRAWN: { outer: GemWheelSegment[]; inner: number[] } = require('../../../assets/gemwheel/wheel.json');

/** The wheel's own units: a 400-unit square, its centre at 200, 200; the rings' radii. */
const UNITS = 400;
const OUTER = { r1: 110, r2: 178 };
const INNER = { r1: 56, r2: 110 };

export type WheelHandle = {
  /** Turns to the segments the server drew; resolves once the wheel (and the royal ring, if it turned) has stopped. */
  spin: (outer: number, inner: number | null, opts: { fast: boolean; onTick: () => void; onRoyal: () => void }) => Promise<void>;
  /** Back to rest (segment 0 of each ring under its pointer), no highlight. */
  reset: () => void;
};

const same = (a: GemWheelSegment[], b: GemWheelSegment[]) => a.length === b.length && a.every((v, i) => v === b[i]);

/** The wheel slows down evenly to a stop (quartic ease-out); the ticks follow the same curve. */
const easeOut = (t: number) => 1 - Math.pow(1 - t, 4);

/** A ring segment as a path, in the wheel's units, centred on the top (it is turned into place). */
function wedge(r1: number, r2: number, n: number): string {
  const a = Math.PI / n;
  const p = (r: number, s: number) => `${(200 + Math.sin(s * a) * r).toFixed(2)} ${(200 - Math.cos(s * a) * r).toFixed(2)}`;
  return `M${p(r2, -1)} A ${r2} ${r2} 0 0 1 ${p(r2, 1)} L ${p(r1, 1)} A ${r1} ${r1} 0 0 0 ${p(r1, -1)} Z`;
}

const LuckyWheel = forwardRef(function LuckyWheel(
  { size, outer, inner }: { size: number; outer: GemWheelSegment[]; inner: number[] },
  ref: React.Ref<WheelHandle>
) {
  const outerRot = useRef(new Animated.Value(0)).current;
  const innerRot = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;
  const royalGlow = useRef(new Animated.Value(0)).current;
  const [lightsOn, setLightsOn] = useState(0);
  const [won, setWon] = useState<{ ring: 'outer' | 'inner'; index: number } | null>(null);
  const angles = useRef({ outer: 0, inner: 0 });
  const timers = useRef<ReturnType<typeof setInterval>[]>([]);
  const k = size / UNITS;
  const pictures = same(outer, DRAWN.outer) && same(inner, DRAWN.inner);

  useEffect(
    () => () => {
      timers.current.forEach((t) => clearInterval(t));
      outerRot.stopAnimation();
      innerRot.stopAnimation();
    },
    [innerRot, outerRot]
  );

  /** Turns one ring clockwise, several times round, to stop with segment `index` under its pointer; ticks at each segment edge. */
  const turn = (ring: 'outer' | 'inner', index: number, n: number, ms: number, turns: number, onTick: () => void) =>
    new Promise<void>((resolve) => {
      const step = 360 / n;
      const from = angles.current[ring];
      // where the ring stops: segment `index` under the pointer, a little off its middle (but well inside it)
      const offset = (Math.random() - 0.5) * step * 0.6;
      const rest = ((((-index * step + offset - from) % 360) + 360) % 360);
      const to = from + turns * 360 + rest;
      angles.current[ring] = to;
      const value = ring === 'outer' ? outerRot : innerRot;
      value.setValue(from);
      // a tick each time an edge passes the pointer: the edges sit half a segment from the middles
      const edges: number[] = [];
      const first = Math.ceil((from - step / 2) / step) * step + step / 2;
      for (let a = first; a < to; a += step) edges.push(a);
      const started = Date.now();
      let next = 0;
      const ticker = setInterval(() => {
        const t = (Date.now() - started) / ms;
        const reached = from + (to - from) * easeOut(Math.min(1, t));
        // one click a frame at most, however many edges went by (at full speed several pass at once)
        let passed = false;
        while (next < edges.length && edges[next] <= reached) {
          next++;
          passed = true;
        }
        if (passed) onTick();
        if (t >= 1) clearInterval(ticker);
      }, 16);
      timers.current.push(ticker);
      Animated.timing(value, { toValue: to, duration: ms, easing: easeOut, useNativeDriver: true }).start(() => {
        clearInterval(ticker);
        resolve();
      });
    });

  useImperativeHandle(ref, () => ({
    spin: async (o, i, { fast, onTick, onRoyal }) => {
      setWon(null);
      glow.setValue(0);
      royalGlow.setValue(0);
      // the lamps chase while the wheel turns
      const chase = setInterval(() => setLightsOn((v) => 1 - v), fast ? 110 : 160);
      timers.current.push(chase);
      try {
        await turn('outer', o, outer.length, fast ? 2300 : 4600, fast ? 3 : 5, onTick);
        if (i !== null) {
          setWon({ ring: 'outer', index: o });
          onRoyal();
          Animated.loop(Animated.sequence([Animated.timing(royalGlow, { toValue: 1, duration: 260, useNativeDriver: true }), Animated.timing(royalGlow, { toValue: 0.35, duration: 260, useNativeDriver: true })]), { iterations: fast ? 2 : 3 }).start();
          await new Promise((r) => setTimeout(r, fast ? 500 : 1300));
          await turn('inner', i, inner.length, fast ? 2100 : 4000, fast ? 3 : 4, onTick);
          setWon({ ring: 'inner', index: i });
        } else {
          setWon({ ring: 'outer', index: o });
        }
        Animated.loop(Animated.sequence([Animated.timing(glow, { toValue: 1, duration: 240, useNativeDriver: true }), Animated.timing(glow, { toValue: 0.3, duration: 240, useNativeDriver: true })]), { iterations: 5 }).start();
      } finally {
        clearInterval(chase);
      }
    },
    reset: () => {
      timers.current.forEach((t) => clearInterval(t));
      timers.current = [];
      outerRot.stopAnimation();
      innerRot.stopAnimation();
      angles.current = { outer: 0, inner: 0 };
      outerRot.setValue(0);
      innerRot.setValue(0);
      glow.setValue(0);
      royalGlow.setValue(0);
      setWon(null);
    },
  }));

  const rotate = (v: Animated.Value) => ({ transform: [{ rotate: v.interpolate({ inputRange: [0, 360], outputRange: ['0deg', '360deg'] }) }] });
  const fill = { position: 'absolute' as const, left: 0, top: 0, width: size, height: size };
  const outerWedge = useMemo(() => wedge(OUTER.r1, OUTER.r2, outer.length), [outer.length]);
  const innerWedge = useMemo(() => wedge(INNER.r1, INNER.r2, inner.length), [inner.length]);

  /** Written prizes, for a server wheel the pictures do not show. */
  const writtenLabels = (values: GemWheelSegment[], r: number, fontSize: number) =>
    values.map((v, i) => {
      const a = (i * 360) / values.length;
      const rad = (a * Math.PI) / 180;
      const x = (200 + Math.sin(rad) * r) * k;
      const y = (200 - Math.cos(rad) * r) * k;
      const w = 70 * k;
      return (
        <View key={i} style={{ position: 'absolute', left: x - w / 2, top: y - fontSize * k * 0.7, width: w, alignItems: 'center', transform: [{ rotate: `${a + 90}deg` }] }}>
          <Text style={[styles.label, { fontSize: fontSize * k }]}>{v === 'ROYAL' ? 'ROYAL' : `${v}×`}</Text>
        </View>
      );
    });

  return (
    <View style={{ width: size, height: size }} testID="gw-wheel">
      <Animated.View style={[fill, rotate(outerRot)]}>
        <Image source={ART.outer} style={fill} resizeMode="stretch" fadeDuration={0} />
        {pictures ? <Image source={ART.outerLabels} style={fill} resizeMode="stretch" fadeDuration={0} /> : writtenLabels(outer, (OUTER.r1 + OUTER.r2) / 2, 19)}
        {won && won.ring === 'outer' ? (
          <Animated.View style={[fill, { opacity: glow, transform: [{ rotate: `${(won.index * 360) / outer.length}deg` }] }]} pointerEvents="none">
            <Svg width={size} height={size} viewBox="0 0 400 400">
              <Path d={outerWedge} fill="#fff3b0" fillOpacity={0.35} stroke="#ffe680" strokeWidth={5} />
            </Svg>
          </Animated.View>
        ) : null}
      </Animated.View>
      <Animated.View style={[fill, rotate(innerRot)]}>
        <Image source={ART.inner} style={fill} resizeMode="stretch" fadeDuration={0} />
        {pictures ? <Image source={ART.innerLabels} style={fill} resizeMode="stretch" fadeDuration={0} /> : writtenLabels(inner, (INNER.r1 + INNER.r2) / 2, 16)}
        {won && won.ring === 'inner' ? (
          <Animated.View style={[fill, { opacity: glow, transform: [{ rotate: `${(won.index * 360) / inner.length}deg` }] }]} pointerEvents="none">
            <Svg width={size} height={size} viewBox="0 0 400 400">
              <Path d={innerWedge} fill="#fff3b0" fillOpacity={0.35} stroke="#ffe680" strokeWidth={5} />
            </Svg>
          </Animated.View>
        ) : null}
      </Animated.View>
      {/* the royal ring lights up when the outer ring stops on ROYAL */}
      <Animated.View style={[fill, { opacity: royalGlow }]} pointerEvents="none">
        <Svg width={size} height={size} viewBox="0 0 400 400">
          <Path d="M200 88 A 112 112 0 1 1 199.99 88 Z M200 146 A 54 54 0 1 0 200.01 146 Z" fill="#ff9ad8" fillOpacity={0.28} fillRule="evenodd" stroke="#ffd0f0" strokeWidth={4} />
        </Svg>
      </Animated.View>
      <Image source={ART.rim} style={fill} resizeMode="stretch" fadeDuration={0} />
      <Image source={ART.lights} style={[fill, { transform: [{ rotate: lightsOn ? '11.25deg' : '0deg' }] }]} resizeMode="stretch" fadeDuration={0} />
      <Image source={ART.hub} style={fill} resizeMode="stretch" fadeDuration={0} />
    </View>
  );
});

export default LuckyWheel;

const styles = StyleSheet.create({
  label: { color: '#FFE68A', fontWeight: '900', textShadowColor: '#1A0802', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
});
