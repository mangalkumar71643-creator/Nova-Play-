import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../components/AppText';
import { Clocks, Mover, Track } from '../../components/motion/Motion';
import { ShapeIcon } from './RingSheets';
import { GOLD, INK, money } from './board';

/* What comes up over the board of Ring Gauntlet: a win with its rays and sparks, a lost round, and the bonus of the square ring. */

const A = { rays: require('../../../assets/ringgauntlet/rays.webp'), spark: require('../../../assets/ringgauntlet/spark.webp') };
const TURN: Track[] = [{ clock: 'rays', at: [0, 1], rotate: (v) => 360 * v }];

/** Sparks flying apart from the middle, once. */
export const Burst = memo(function Burst({ reach, count = 18 }: { reach: number; count?: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 1250, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [t]);
  const bits = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2 + ((i * 37) % 10) / 22;
        const far = reach * (0.55 + ((i * 53) % 46) / 100);
        return { x: Math.cos(a) * far, y: Math.sin(a) * far, s: 20 + ((i * 29) % 22), turn: `${((i * 71) % 180) - 90}deg` };
      }),
    [count, reach],
  );
  return (
    <View style={styles.burst} pointerEvents="none">
      {bits.map((b, i) => (
        <Animated.Image
          key={i}
          source={A.spark}
          style={{
            position: 'absolute',
            left: -b.s / 2,
            top: -b.s / 2,
            width: b.s,
            height: b.s,
            opacity: t.interpolate({ inputRange: [0, 0.08, 0.6, 1], outputRange: [0, 1, 0.9, 0] }),
            transform: [
              { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, b.x] }) },
              { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, b.y] }) },
              { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', b.turn] }) },
              { scale: t.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.3, 1.15, 0.5] }) },
            ],
          }}
          fadeDuration={0}
        />
      ))}
    </View>
  );
});

/** The rays that turn behind a win. */
export const Rays = memo(function Rays({ size, clocks }: { size: number; clocks: Clocks }) {
  const box = useMemo(() => ({ left: 0, top: 0, width: size, height: size }), [size]);
  return (
    <View style={{ position: 'absolute', width: size, height: size }} pointerEvents="none">
      <Mover clocks={clocks} tracks={TURN} box={box}>
        <Image source={A.rays} style={{ width: size, height: size }} resizeMode="stretch" fadeDuration={0} />
      </Mover>
    </View>
  );
});

/** A win (gold, the amount counts up) or a lost round (red, `headline`). */
export type Result = { title: string; amount: number; note?: string; lost?: boolean; headline?: string; big?: boolean };

function CountUp({ to }: { to: number }) {
  const [n, setN] = useState(to * 0.2);
  useEffect(() => {
    const t0 = Date.now();
    const ms = 620;
    const id = setInterval(() => {
      const k = Math.min(1, (Date.now() - t0) / ms);
      setN(k >= 1 ? to : to * (0.2 + 0.8 * (1 - (1 - k) ** 3)));
      if (k >= 1) clearInterval(id);
    }, 40);
    return () => clearInterval(id);
  }, [to]);
  return (
    <Text style={styles.amount} numberOfLines={1} adjustsFontSizeToFit testID="rg-win">
      {money(n)}
    </Text>
  );
}

export function ResultCard({ result, width, clocks, onClose }: { result: Result; width: number; clocks: Clocks; onClose: () => void }) {
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 6, tension: 90, useNativeDriver: true }).start();
  }, [pop]);
  return (
    <View style={styles.over} pointerEvents="box-none">
      {result.lost ? null : <Rays size={width * 1.5} clocks={clocks} />}
      <Animated.View style={{ opacity: pop, maxWidth: width * 0.9, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }) }] }}>
        <Pressable onPress={onClose} accessibilityLabel={result.title}>
          <LinearGradient colors={result.lost ? ['#FF9AA8', '#C51230', '#4A0612'] : ['#FFF3C4', '#E0A02A', '#6E3F06']} style={styles.edge}>
            <LinearGradient colors={result.lost ? ['#2A0A10', '#120407'] : ['#2A200E', '#0E0B07']} style={styles.card}>
              <Text style={[styles.title, result.lost && { color: '#FF6378' }]}>{result.title}</Text>
              {result.headline ? <Text style={styles.headline}>{result.headline}</Text> : <CountUp to={result.amount} />}
              {result.note ? <Text style={styles.note}>{result.note}</Text> : null}
            </LinearGradient>
          </LinearGradient>
        </Pressable>
      </Animated.View>
      {result.lost ? null : <Burst reach={width * 0.62} count={result.big ? 26 : 16} />}
    </View>
  );
}

export type BonusInfo = { base: number; add: number; adds: number[]; amount: number };

/** The bonus of the full square ring: a light runs over the extras and stops on the one the spin picked. */
export function BonusCard({ bonus, fast, width, clocks, onPicked, onDone }: { bonus: BonusInfo; fast: boolean; width: number; clocks: Clocks; onPicked: () => void; onDone: () => void }) {
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState(false);
  const pop = useRef(new Animated.Value(0)).current;
  const calls = useRef({ onPicked, onDone });
  calls.current = { onPicked, onDone };

  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 6, tension: 80, useNativeDriver: true }).start();
    const n = bonus.adds.length;
    const steps = n * (fast ? 1 : 2) + Math.max(0, bonus.adds.indexOf(bonus.add));
    const timers: ReturnType<typeof setTimeout>[] = [];
    let step = 0;
    const tick = () => {
      setAt(step % n);
      if (step >= steps) {
        setPicked(true);
        calls.current.onPicked();
        timers.push(setTimeout(() => calls.current.onDone(), fast ? 1600 : 3000));
        return;
      }
      step += 1;
      timers.push(setTimeout(tick, 70 + (step / steps) ** 3 * 260));
    };
    timers.push(setTimeout(tick, 350));
    return () => timers.forEach(clearTimeout);
  }, [bonus, fast, pop]);

  return (
    <View style={styles.over} pointerEvents="box-none">
      <Rays size={width * 1.7} clocks={clocks} />
      <Animated.View style={{ opacity: pop, maxWidth: width * 0.96, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }}>
        <Pressable onPress={() => picked && onDone()} accessibilityLabel="Ring bonus">
          <LinearGradient colors={['#FFF3C4', '#FFA21A', '#7A3600']} style={styles.edge}>
            <LinearGradient colors={['#2E1C08', '#0E0804']} style={styles.card}>
              <View style={styles.head}>
                <ShapeIcon ring="SQUARE" size={24} />
                <Text style={styles.title}>RING BONUS</Text>
                <ShapeIcon ring="SQUARE" size={24} />
              </View>
              <View style={styles.chips}>
                {bonus.adds.map((p, i) => (
                  <View key={p} style={[styles.chip, width < 350 && { paddingHorizontal: 4 }, i === at && styles.chipOn, picked && i === at && styles.chipPicked]}>
                    <Text style={[styles.chipText, i === at && { color: '#2A1600' }]}>+{p}x</Text>
                  </View>
                ))}
              </View>
              <Text style={styles.sum}>{picked ? `${bonus.base}x + ${bonus.add}x = ${bonus.base + bonus.add}x` : `${bonus.base}x + ?`}</Text>
              {picked ? <CountUp to={bonus.amount} /> : null}
            </LinearGradient>
          </LinearGradient>
        </Pressable>
      </Animated.View>
      {picked ? <Burst reach={width * 0.7} count={28} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  over: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', zIndex: 5 },
  burst: { position: 'absolute', left: '50%', top: '50%', width: 0, height: 0 },
  edge: { borderRadius: 22, padding: 2.5, shadowColor: '#000', shadowOpacity: 0.6, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 12 },
  card: { borderRadius: 20, paddingHorizontal: 24, paddingVertical: 14, alignItems: 'center', minWidth: 210 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { color: GOLD, fontWeight: '900', fontSize: 18, letterSpacing: 2.4 },
  amount: { color: '#FFFFFF', fontWeight: '900', fontSize: 32, lineHeight: 40, marginTop: 2 },
  headline: { color: '#FFFFFF', fontWeight: '900', fontSize: 23, lineHeight: 30, marginTop: 2 },
  note: { color: 'rgba(244,239,227,0.78)', fontWeight: '700', fontSize: 12, lineHeight: 17, marginTop: 2, textAlign: 'center' },
  chips: { flexDirection: 'row', gap: 5, marginTop: 10 },
  chip: { borderRadius: 9, paddingHorizontal: 7, paddingVertical: 7, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: 'rgba(255,214,107,0.35)' },
  chipOn: { backgroundColor: GOLD, borderColor: '#FFF3C4' },
  chipPicked: { transform: [{ scale: 1.16 }] },
  chipText: { color: INK, fontWeight: '900', fontSize: 12 },
  sum: { color: INK, fontWeight: '800', fontSize: 15, marginTop: 10 },
});
