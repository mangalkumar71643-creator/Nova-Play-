import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import type { SevenUpDownArea, SevenUpDownHistoryEntry } from '../../api/backend';
import { Text } from '../../components/AppText';
import { withPopupSound } from '../../sound/ui';
import { fonts } from '../../theme';
import { ART, BOX, CHIPS, NUMBERS } from './art';
import { CREAM, GOLD, WOOD, shortAmount, sideOf, totalColor } from './look';

/** A picture over the whole of its place (a picture keeps its own size unless it is told one). */
export const FILL = { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' } as const;

// ---------- small dice of the history ----------

const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

/** A little die seen from the front; 1 and 4 are red like on the big ones. */
export const Die = memo(function Die({ value, size }: { value: number; size: number }) {
  const red = value === 1 || value === 4;
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Defs>
        <SvgGradient id="face" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" />
          <Stop offset="1" stopColor="#D9DCDA" />
        </SvgGradient>
      </Defs>
      <Rect x={1} y={1} width={30} height={30} rx={5.5} fill="url(#face)" stroke="#8E8A84" strokeWidth={0.8} />
      {(PIPS[value] ?? []).map((i) => (
        <Circle key={i} cx={8.2 + (i % 3) * 7.8} cy={8.2 + Math.floor(i / 3) * 7.8} r={value === 1 ? 5 : 3.1} fill={red ? '#D8131C' : '#17181C'} />
      ))}
    </Svg>
  );
});

// ---------- the clock ----------

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const ARC = 28.4;
const ROUND = 2 * Math.PI * ARC;

/** The seconds left for betting, in a golden ring that burns down. It ticks by itself, so the screen around it need not be drawn again. */
export const Clock = memo(function Clock({ size, endMs, totalMs, offset }: { size: number; endMs: number; totalMs: number; offset: React.RefObject<number> }) {
  const left = useRef(new Animated.Value(0)).current;
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    // Ten small steps a second look smooth at this size and leave the phone free for the dice.
    const tick = () => {
      const rest = Math.max(0, endMs - (Date.now() + offset.current));
      left.setValue(Math.min(1, rest / totalMs));
      setSecs(Math.ceil(rest / 1000));
    };
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [endMs, left, offset, totalMs]);
  const gone = left.interpolate({ inputRange: [0, 1], outputRange: [ROUND, 0] });
  const late = secs <= 3;
  const arc = (w: number, color: string, opacity: number) => (
    <AnimatedCircle
      cx={37}
      cy={37}
      r={ARC}
      fill="none"
      stroke={color}
      strokeOpacity={opacity}
      strokeWidth={w}
      strokeLinecap="round"
      strokeDasharray={`${ROUND} ${ROUND}`}
      strokeDashoffset={gone}
      rotation={-90}
      origin="37, 37"
    />
  );
  return (
    <View style={{ width: size, height: size }}>
      <Image source={ART.clock} style={FILL} resizeMode="stretch" fadeDuration={0} />
      <View style={FILL}>
        <Svg width={size} height={size} viewBox="0 0 74 74">
          <Defs>
            <SvgGradient id="burn" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={late ? '#FF9A6B' : '#FFF0A8'} />
              <Stop offset="1" stopColor={late ? '#FF2A1E' : '#FF9A12'} />
            </SvgGradient>
            <SvgGradient id="secs" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={late ? '#FFD0B8' : '#FFF8D8'} />
              <Stop offset="1" stopColor={late ? '#FF4A3A' : '#FFB62E'} />
            </SvgGradient>
          </Defs>
          {arc(9, late ? '#FF3B1E' : '#FFA41E', 0.28)}
          {arc(4.2, 'url(#burn)', 1)}
          <SvgText
            x={37}
            y={47}
            fontSize={28}
            fontFamily={Platform.OS === 'web' ? fonts.black : undefined}
            fontWeight={Platform.OS === 'web' ? undefined : '900'}
            fill="url(#secs)"
            textAnchor="middle"
          >
            {String(secs)}
          </SvgText>
        </Svg>
      </View>
    </View>
  );
});

// ---------- the last rounds ----------

export const COLUMNS = 14;

export const Strip = memo(function Strip({ width, rounds, stats }: { width: number; rounds: SevenUpDownHistoryEntry[]; stats: { down: number; up: number; seven: number; n: number } | null }) {
  const col = (width - 14 - 2 * (COLUMNS - 1)) / COLUMNS;
  const die = Math.min(18, col - 4);
  const cell = (name: string, color: string, v?: number) => (
    <Text style={styles.stat}>
      <Text style={{ color }}>{name} </Text>
      {v === undefined ? '–' : `${v}%`}
    </Text>
  );
  return (
    <View style={[styles.strip, { width }]}>
      <View style={styles.stats}>
        {cell('2~6', '#4FD46B', stats?.down)}
        <View style={styles.bar} />
        {cell('8~12', '#FF6A5C', stats?.up)}
        <View style={styles.bar} />
        {cell('7', '#5DB2FF', stats?.seven)}
        <Text style={styles.note} numberOfLines={1}>
          Last {stats?.n ?? 100} rounds
        </Text>
      </View>
      <View style={styles.rounds}>
        {rounds.map((h, i) => (
          <View key={h.periodNumber} style={[styles.round, { width: col }, i === rounds.length - 1 && styles.newest]}>
            <View style={[styles.total, { width: die, backgroundColor: totalColor(h.total) }]}>
              <Text style={styles.totalText}>{h.total}</Text>
            </View>
            <Die value={h.dice1} size={die} />
            <View style={{ height: 2 }} />
            <Die value={h.dice2} size={die} />
          </View>
        ))}
      </View>
    </View>
  );
});

/** How tall the strip is for a width (the layout has to know it before it is drawn). */
export const stripHeight = (width: number) => 53 + 2 * Math.min(18, (width - 14 - 2 * (COLUMNS - 1)) / COLUMNS - 4);

const ROWS = 6;

/** The last 100 rounds as beads, read from top to bottom and from left to right; the newest has a gold edge. */
export const Roadmap = memo(function Roadmap({ width, rounds, onClose }: { width: number; rounds: SevenUpDownHistoryEntry[]; onClose: () => void }) {
  const old = rounds.slice().reverse();
  const cols = Math.max(17, Math.ceil(old.length / ROWS));
  const size = Math.floor((width - 20) / cols);
  return (
    <View style={[styles.road, { width }]}>
      <View style={styles.roadHead}>
        <Text style={styles.roadTitle}>Roadmap</Text>
        <Text style={styles.note}>Last {old.length} rounds</Text>
        <Pressable onPress={withPopupSound(onClose)} hitSlop={12} style={styles.roadClose}>
          <MaterialCommunityIcons name="close" size={18} color={GOLD} />
        </Pressable>
      </View>
      <View style={styles.roadRows}>
        {Array.from({ length: cols }, (_, c) => (
          <View key={c} style={{ width: size }}>
            {Array.from({ length: ROWS }, (_, r) => {
              const h = old[c * ROWS + r];
              return (
                <View key={r} style={[styles.roadCell, { width: size, height: size }]}>
                  {h && (
                    <View style={[styles.bead, { width: size - 3, height: size - 3, borderRadius: size, backgroundColor: totalColor(h.total) }, c * ROWS + r === old.length - 1 && styles.beadNew]}>
                      <Text style={[styles.beadText, { fontSize: size * 0.44 }]}>{h.total}</Text>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
});

// ---------- the board ----------

/** A white chip with the amount that lies on a box. It drops onto the cloth when the amount changes. */
export const Stake = memo(function Stake({ amount, size }: { amount: number; size: number }) {
  const drop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    drop.setValue(0);
    Animated.timing(drop, { toValue: 1, duration: 240, delay: 120, easing: Easing.out(Easing.back(2)), useNativeDriver: true }).start();
  }, [amount, drop]);
  const text = shortAmount(amount);
  return (
    <Animated.View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', transform: [{ scale: drop.interpolate({ inputRange: [0, 1], outputRange: [0.72, 1] }) }] }}>
      <Image source={CHIPS[0]} style={FILL} resizeMode="contain" fadeDuration={0} />
      <Text style={{ color: '#14161C', fontWeight: '900', fontSize: size * (text.length > 4 ? 0.19 : text.length > 3 ? 0.23 : 0.29) }} numberOfLines={1}>
        {text}
      </Text>
    </Animated.View>
  );
});

export type Mood = 'open' | 'shut' | 'win' | 'lose';

/** What lies over a box: dark while no bets are taken and on the boxes that did not win, a pulsing gold edge on those that did. */
function Veil({ mood, glow, radius }: { mood: Mood; glow: Animated.Value; radius: number }) {
  const dark = useRef(new Animated.Value(0)).current;
  const shut = mood === 'shut' || mood === 'lose';
  useEffect(() => {
    Animated.timing(dark, { toValue: shut ? 1 : 0, duration: shut ? 260 : 180, useNativeDriver: true }).start();
  }, [dark, shut]);
  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.veil, { borderRadius: radius, opacity: dark }]} />
      {mood === 'win' && (
        <>
          <Animated.View pointerEvents="none" style={[styles.winFill, { borderRadius: radius, opacity: glow }]} />
          <View pointerEvents="none" style={[styles.winEdge, { borderRadius: radius }]} />
        </>
      )}
    </>
  );
}

export const BigBox = memo(function BigBox({
  area,
  odds,
  total,
  mood,
  glow,
  u,
  w,
  h,
  onPress,
}: {
  area: 'DOWN' | 'SEVEN' | 'UP';
  odds: number;
  total: number;
  mood: Mood;
  glow: Animated.Value;
  u: number;
  w: number;
  h: number;
  onPress: (a: SevenUpDownArea) => void;
}) {
  const box = BOX[area];
  const s = Math.min(u, h / 118);
  return (
    <Pressable onPress={() => onPress(area)} style={({ pressed }) => [{ width: w, height: h }, pressed && styles.pressed]}>
      <Image source={box.cloth} style={{ position: 'absolute', width: w, height: h }} resizeMode="stretch" fadeDuration={0} />
      <Image source={box.num} style={{ position: 'absolute', left: (w - box.w * s) / 2, top: h * 0.235 - 28 * s, width: box.w * s, height: 56 * s }} resizeMode="stretch" fadeDuration={0} />
      <Text style={[styles.odds, { top: h * 0.43, fontSize: 16 * s, lineHeight: 21 * s }]}>{odds}x</Text>
      <Veil mood={mood} glow={glow} radius={7} />
      {total > 0 && (
        <View pointerEvents="none" style={{ position: 'absolute', right: w * 0.07, bottom: h * 0.07 }}>
          <Stake amount={total} size={40 * s} />
        </View>
      )}
    </Pressable>
  );
});

export const Cell = memo(function Cell({
  n,
  odds,
  total,
  mood,
  glow,
  u,
  w,
  h,
  onPress,
}: {
  n: number;
  odds: number;
  total: number;
  mood: Mood;
  glow: Animated.Value;
  u: number;
  w: number;
  h: number;
  onPress: (a: SevenUpDownArea) => void;
}) {
  const s = Math.min(u, h / 56);
  return (
    <Pressable onPress={() => onPress(`N${n}` as SevenUpDownArea)} style={({ pressed }) => [styles.cell, { width: w, height: h }, pressed && styles.cellPressed]}>
      <Image source={NUMBERS[n]} style={{ position: 'absolute', left: (w - 60 * s) / 2, top: h * 0.36 - 20 * s, width: 60 * s, height: 40 * s }} resizeMode="stretch" fadeDuration={0} />
      <Text style={[styles.cellOdds, { top: h * 0.63, fontSize: 12.5 * s, lineHeight: 16 * s }]}>{odds}x</Text>
      <Veil mood={mood} glow={glow} radius={0} />
      {total > 0 && (
        <View pointerEvents="none" style={{ position: 'absolute', right: -3, top: -3 }}>
          <Stake amount={total} size={28 * s} />
        </View>
      )}
    </Pressable>
  );
});

// ---------- buttons and flying chips ----------

export function RoundButton({ src, size, onPress }: { src: number; size: number; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={2} style={({ pressed }) => [{ width: size, height: size }, pressed && { transform: [{ scale: 0.92 }], opacity: 0.85 }]}>
      <Image source={src} style={{ width: size, height: size }} resizeMode="contain" fadeDuration={0} />
    </Pressable>
  );
}

export type Flight = { key: number; value: number; x0: number; y0: number; x1: number; y1: number };

/** A chip on its way from the player's hand to a box. */
export const FlyingChip = memo(function FlyingChip({ f, size, onDone }: { f: Flight; size: number; onDone: (key: number) => void }) {
  const go = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.timing(go, { toValue: 1, duration: 250, easing: Easing.out(Easing.quad), useNativeDriver: true });
    a.start(({ finished }) => finished && onDone(f.key));
    return () => a.stop();
  }, [f.key, go, onDone]);
  return (
    <Animated.Image
      source={CHIPS[f.value] ?? CHIPS[0]}
      fadeDuration={0}
      style={{
        position: 'absolute',
        left: -size / 2,
        top: -size / 2,
        width: size,
        height: size,
        opacity: go.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
        transform: [
          { translateX: go.interpolate({ inputRange: [0, 1], outputRange: [f.x0, f.x1] }) },
          { translateY: go.interpolate({ inputRange: [0, 0.5, 1], outputRange: [f.y0, (f.y0 + f.y1) / 2 - 26, f.y1] }) },
          { scale: go.interpolate({ inputRange: [0, 1], outputRange: [1, 0.55] }) },
        ],
      }}
    />
  );
});

// ---------- the result ----------

/** The total on its medal: it lands where the clock was. */
export const Medal = memo(function Medal({ total, size }: { total: number; size: number }) {
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 5, tension: 90, useNativeDriver: true }).start();
  }, [pop]);
  return (
    <Animated.View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pop }] }}>
      <Image source={BOX[sideOf(total)].medal} style={FILL} resizeMode="contain" fadeDuration={0} />
      <Image source={NUMBERS[total]} style={{ width: size * 0.96, height: size * 0.64 }} resizeMode="contain" fadeDuration={0} />
    </Animated.View>
  );
});

const SPARKS = Array.from({ length: 16 }, (_, i) => ({ a: (i * 137.5 * Math.PI) / 180, far: 70 + ((i * 47) % 66), size: 13 + ((i * 29) % 15), late: ((i * 7) % 9) / 40 }));

/** "YOU WIN" on its plate, with sparks flying out from behind it. */
export const WinPlate = memo(function WinPlate({ amount, u, onClose }: { amount: number; u: number; onClose: () => void }) {
  const pop = useRef(new Animated.Value(0)).current;
  const fly = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 6, tension: 80, useNativeDriver: true }).start();
    Animated.timing(fly, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [fly, pop]);
  return (
    <Pressable onPress={onClose}>
      <Animated.View style={{ width: 226 * u, height: 89 * u, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pop }] }}>
        {SPARKS.map((s, i) => (
          <Animated.Image
            key={i}
            source={require('../../../assets/limbo/spark.webp')}
            fadeDuration={0}
            style={{
              position: 'absolute',
              width: s.size * 2,
              height: s.size * 2,
              opacity: fly.interpolate({ inputRange: [0, s.late + 0.01, 0.7, 1], outputRange: [0, 1, 0.9, 0], extrapolate: 'clamp' }),
              transform: [
                { translateX: fly.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(s.a) * s.far * 1.7 * u] }) },
                { translateY: fly.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(s.a) * s.far * u] }) },
              ],
            }}
          />
        ))}
        <Image source={ART.plate} style={FILL} resizeMode="stretch" fadeDuration={0} />
        <Text style={{ color: '#FFE9A8', fontSize: 14 * u, fontWeight: '900', letterSpacing: 3 }}>YOU WIN</Text>
        <Text style={{ color: '#FFFFFF', fontSize: 27 * u, lineHeight: 35 * u, fontWeight: '900' }} numberOfLines={1} adjustsFontSizeToFit>
          ₹{amount.toFixed(2)}
        </Text>
      </Animated.View>
    </Pressable>
  );
});

// ---------- "Bet Now" / "Bet Locked" ----------

/**
 * A slim dark band across the screen with a thin gold line on each edge and gold text, over the top of the three large boxes. Sizes as a
 * share of the screen's width, measured on the reference the owner showed (a 1280 px wide screenshot: band 152 px high = 11.9 %, text
 * 588 px wide = 45.9 %, gold lines 6-8 px). `v`: 0 away, 1 open, 2 gone.
 */
export const BetBand = memo(function BetBand({ text, width: W, middle, v }: { text: string; width: number; middle: number; v: Animated.Value }) {
  const H = Math.round(W * 0.119);
  const LINE = Math.max(2, Math.round(W * 0.0065));
  const FONT = W * 0.082;
  const words = (fill: string, dy: number, opacity = 1) => (
    <SvgText
      x={W / 2}
      y={H * 0.47 + FONT * 0.37 + dy}
      fontSize={FONT}
      fontFamily={Platform.OS === 'web' ? fonts.extra : undefined}
      fontWeight={Platform.OS === 'web' ? undefined : '900'}
      fill={fill}
      fillOpacity={opacity}
      textAnchor="middle"
    >
      {text}
    </SvgText>
  );
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: middle - H / 2 - LINE,
          height: H + LINE * 2,
          opacity: v.interpolate({ inputRange: [0, 0.5, 1, 1.5, 2], outputRange: [0, 1, 1, 1, 0], extrapolate: 'clamp' }),
          transform: [{ scaleY: v.interpolate({ inputRange: [0, 1, 2], outputRange: [0.15, 1, 0.15], extrapolate: 'clamp' }) }],
        }}
      >
        <LinearGradient
          colors={['rgba(0,0,0,0)', 'rgba(8,4,2,0.8)', 'rgba(8,4,2,0.8)', 'rgba(0,0,0,0)']}
          locations={[0, 0.06, 0.94, 1]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={{ position: 'absolute', left: 0, right: 0, top: LINE, height: H }}
        />
        {[0, 1].map((edge) => (
          <React.Fragment key={edge}>
            <LinearGradient
              colors={edge === 0 ? ['rgba(240,205,120,0)', 'rgba(240,205,120,0.42)'] : ['rgba(240,205,120,0.42)', 'rgba(240,205,120,0)']}
              style={{ position: 'absolute', left: W * 0.1, right: W * 0.1, height: LINE * 3, ...(edge === 0 ? { top: -LINE * 2 } : { bottom: -LINE * 2 }) }}
            />
            <LinearGradient
              colors={['rgba(224,178,92,0)', 'rgba(232,186,98,1)', 'rgba(255,246,216,1)', 'rgba(232,186,98,1)', 'rgba(224,178,92,0)']}
              locations={[0, 0.07, 0.5, 0.93, 1]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={{ position: 'absolute', left: 0, right: 0, height: LINE, ...(edge === 0 ? { top: 0 } : { bottom: 0 }) }}
            />
          </React.Fragment>
        ))}
      </Animated.View>
      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: middle - H / 2,
          height: H,
          opacity: v.interpolate({ inputRange: [0, 0.6, 1, 1.5, 2], outputRange: [0, 1, 1, 1, 0], extrapolate: 'clamp' }),
          transform: [{ translateX: v.interpolate({ inputRange: [0, 1, 2], outputRange: [-W * 0.12, 0, W * 0.12], extrapolate: 'clamp' }) }],
        }}
      >
        <Svg width={W} height={H}>
          <Defs>
            <SvgGradient id="banGold" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#F9EDB4" />
              <Stop offset="0.45" stopColor="#EBD38E" />
              <Stop offset="0.72" stopColor="#E0A24C" />
              <Stop offset="1" stopColor="#EDBB62" />
            </SvgGradient>
          </Defs>
          {words('#1A0B00', 1.5, 0.55)}
          {words('url(#banGold)', 0)}
        </Svg>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  strip: {
    position: 'absolute',
    top: 7,
    alignSelf: 'center',
    paddingHorizontal: 6,
    paddingTop: 4,
    paddingBottom: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(24, 6, 2, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(214, 158, 82, 0.6)',
  },
  stats: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 18, marginBottom: 3 },
  stat: { color: CREAM, fontSize: 13, fontWeight: '800' },
  bar: { width: 1, height: 12, backgroundColor: 'rgba(214, 158, 82, 0.6)' },
  note: { flex: 1, textAlign: 'right', color: WOOD, fontSize: 10.5, fontWeight: '600' },
  rounds: { flexDirection: 'row', gap: 2 },
  round: { alignItems: 'center', paddingVertical: 1, borderRadius: 4, borderWidth: 1.5, borderColor: 'transparent' },
  newest: { borderColor: '#FFD84D', backgroundColor: 'rgba(255, 216, 77, 0.2)' },
  total: { height: 14, borderRadius: 2.5, alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
  totalText: { color: '#FFFFFF', fontSize: 10.5, lineHeight: 14, fontWeight: '800' },

  road: { position: 'absolute', bottom: 6, alignSelf: 'center', padding: 9, paddingTop: 6, borderRadius: 12, backgroundColor: 'rgba(18, 5, 2, 0.95)', borderWidth: 1.5, borderColor: '#C98F3E' },
  roadHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 5 },
  roadTitle: { color: GOLD, fontSize: 14, fontWeight: '900' },
  roadClose: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  roadRows: { flexDirection: 'row', justifyContent: 'center' },
  roadCell: { alignItems: 'center', justifyContent: 'center', borderWidth: 0.5, borderColor: 'rgba(214, 158, 82, 0.22)' },
  bead: { alignItems: 'center', justifyContent: 'center' },
  beadNew: { borderWidth: 1.5, borderColor: '#FFE08A' },
  beadText: { color: '#FFFFFF', fontWeight: '800' },

  pressed: { transform: [{ scale: 0.97 }] },
  odds: {
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    color: '#FFFFFF',
    fontWeight: '800',
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  cell: { borderRightWidth: 1, borderBottomWidth: 1, borderColor: 'rgba(240, 255, 246, 0.85)' },
  cellPressed: { backgroundColor: 'rgba(255, 255, 255, 0.14)' },
  cellOdds: { position: 'absolute', left: 0, right: 0, textAlign: 'center', color: '#E6FFF1', fontWeight: '700' },
  veil: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0, 10, 4, 0.66)' },
  winFill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#FFF1A8' },
  winEdge: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderWidth: 3, borderColor: '#FFE168' },
});
