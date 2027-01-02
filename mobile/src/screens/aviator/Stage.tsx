import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, type ImageSourcePropType, StyleSheet, View } from 'react-native';
import type { AviatorRoundView } from '../../api/backend';
import { Text } from '../../components/AppText';
import { ART, BACK, FILL, GLOWS, fetchEarly, fitSize, fmtX, money } from './art';
import { serverNow, shownFlightMs, useLiveMultiplier } from './clock';
import { AWAY, DISC, FLY, HUB, TAIL } from './way';

/*
 * The flight. Nothing here is worked out picture by picture in JavaScript except the number: the plane, its trail, the clouds and the
 * rays are pictures moved by native animations, so they run evenly on a slow phone too.
 */
const CLIMB_MS = 6000;
const LEAVE_MS = 920;
const ENTER_MS = 620;
const FILM_MS = 2000;
const SPIN_MS = 430;
/** A film stays on a picture for its whole time and jumps to the next one in this last bit. */
const SNAP = 0.001;
/** Not quite gone: the phone keeps the picture ready, so nothing flashes when it is needed. */
const GONE = 0.011;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const TIMES = Array.from({ length: 29 }, (_, i) => i / 28);
/** How far along its way the plane is after the part u of the climb: it gathers speed, then slows down. */
const ahead = (u: number) => (1 - (1 - u) ** 2.4) * (1 - Math.exp(-14 * u));
/** How high it is when it has gone t of its way: the line in the picture of the trail (pack.py: along). */
const high = (t: number) => t ** 1.9;

type Geometry = { s: number; ox: number; oy: number; X: number; Y: number };
/** Points a metre of the plane, the corner the flight starts from, and how far from it the tail hangs at the end of the climb. */
export function stageGeometry(w: number, h: number): Geometry {
  const s = clamp(Math.min(w * 0.047, h * 0.078), 12, 28);
  const ox = 12;
  const oy = h - 13;
  return { s, ox, oy, X: w - ox - (FLY.box[2] - TAIL[0]) * s - 4, Y: oy - (FLY.box[3] - TAIL[1]) * s - 10 };
}

/** A value that runs from 0 to `to` again and again; with `on` false it waits where it is. */
function useLoop(ms: number, to = 1, on = true) {
  const v = useRef(new Animated.Value(0)).current;
  const at = useRef(0);
  useEffect(() => {
    if (!on) return;
    let live = true;
    const run = (from: number) => {
      v.setValue(from);
      Animated.timing(v, { toValue: to, duration: ((to - from) / to) * ms, easing: Easing.linear, useNativeDriver: true, isInteraction: false }).start(({ finished }) => {
        if (finished && live) run(0);
      });
    };
    run(at.current);
    return () => {
      live = false;
      v.stopAnimation((value) => {
        at.current = value % to;
      });
    };
  }, [ms, on, to, v]);
  return v;
}

/** A sheet of pictures shown one after another: v = 0, 1, 2 … is the picture. */
const Film = memo(function Film({ src, n, cols, v, w, h }: { src: ImageSourcePropType; n: number; cols: number; v: Animated.Value | Animated.AnimatedInterpolation<number>; w: number; h: number }) {
  const move = useMemo(() => {
    const inputRange: number[] = [];
    const x: number[] = [];
    const y: number[] = [];
    for (let i = 0; i < n; i++) {
      inputRange.push(i, i + 1 - SNAP);
      x.push(-(i % cols) * w, -(i % cols) * w);
      y.push(-Math.floor(i / cols) * h, -Math.floor(i / cols) * h);
    }
    return [{ translateX: v.interpolate({ inputRange, outputRange: x, extrapolate: 'clamp' }) }, { translateY: v.interpolate({ inputRange, outputRange: y, extrapolate: 'clamp' }) }];
  }, [cols, h, n, v, w]);
  return (
    <View style={{ width: w, height: h, overflow: 'hidden' }}>
      <Animated.Image source={src} style={{ width: cols * w, height: Math.ceil(n / cols) * h, transform: move }} resizeMode="stretch" fadeDuration={0} />
    </View>
  );
});

/** A strip of pictures that fits itself left and right, sliding to the left for ever: `turns` lengths for each round of `fast`. */
const Belt = memo(function Belt({
  src,
  tile,
  h,
  bottom,
  view,
  fast,
  slow,
  turns,
  calm,
  opacity = 1,
  twice = false,
}: {
  src: ImageSourcePropType;
  tile: number;
  h: number;
  bottom: number;
  view: number;
  fast: Animated.Value;
  slow: Animated.Value;
  turns: number;
  calm: number;
  opacity?: number;
  /** The picture holds the tile two times side by side: then no line can show between two pictures. It needs a tile at least as wide as the view. */
  twice?: boolean;
}) {
  const translateX = useMemo(
    () => Animated.modulo(Animated.add(Animated.multiply(fast, turns), Animated.multiply(slow, calm)), 1).interpolate({ inputRange: [0, 1], outputRange: [0, -tile] }),
    [calm, fast, slow, tile, turns],
  );
  const n = twice ? 1 : Math.ceil(view / tile) + 1;
  const one = twice ? 2 * tile : tile;
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, bottom, height: h, width: one * n, opacity, transform: [{ translateX }] }}>
      {Array.from({ length: n }, (_, i) => (
        <Image key={i} source={src} style={{ position: 'absolute', left: i * one, width: one, height: h }} resizeMode="stretch" fadeDuration={0} />
      ))}
    </Animated.View>
  );
});

/** The dots along the lower and the left edge, which run past like the marks of a scale. */
const Dots = memo(function Dots({ w, h, fast, slow }: { w: number; h: number; fast: Animated.Value; slow: Animated.Value }) {
  const gap = 38;
  const move = useMemo(() => Animated.modulo(Animated.add(Animated.multiply(fast, 24), Animated.multiply(slow, 12)), 1), [fast, slow]);
  const left = useMemo(() => move.interpolate({ inputRange: [0, 1], outputRange: [0, -gap] }), [move]);
  const down = useMemo(() => move.interpolate({ inputRange: [0, 1], outputRange: [0, gap] }), [move]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={{ position: 'absolute', left: 22, bottom: 5, flexDirection: 'row', transform: [{ translateX: left }] }}>
        {Array.from({ length: Math.ceil(w / gap) + 1 }, (_, i) => (
          <View key={i} style={[styles.dot, { marginRight: gap - 3, backgroundColor: 'rgba(255, 255, 255, 0.62)' }]} />
        ))}
      </Animated.View>
      <Animated.View style={{ position: 'absolute', left: 5, top: -gap + ((h - 22) % gap), transform: [{ translateY: down }] }}>
        {Array.from({ length: Math.ceil(h / gap) }, (_, i) => (
          <View key={i} style={[styles.dot, { marginBottom: gap - 3, backgroundColor: 'rgba(96, 178, 255, 0.8)' }]} />
        ))}
      </Animated.View>
    </View>
  );
});

// ---------------------------------------------------------------- the number
/** The signs in the pictures, each in a cell of CELL x TALL pixels, and how much room one takes in the number. */
const SIGNS = '0123456789.,x';
const CELL = 125;
const TALL = 195;
const ROOM: Record<string, number> = { '.': 42, ',': 42, x: 92 };
/** After the point every figure has the same room, so that the number does not tremble; before it a 1 takes only what it needs. */
const roomOf = (c: string, fromRight: number) => ROOM[c] ?? (c === '1' && fromRight > 3 ? 58 : 82);

const Sign = memo(function Sign({ c, red, s, room }: { c: string; red: boolean; s: number; room: number }) {
  return (
    <View style={{ width: room, height: TALL * s }}>
      <View style={{ position: 'absolute', left: (room - CELL * s) / 2, width: CELL * s, height: TALL * s, overflow: 'hidden' }}>
        <Image
          source={red ? ART.red : ART.white}
          style={{ width: CELL * SIGNS.length * s, height: TALL * s, transform: [{ translateX: -SIGNS.indexOf(c) * CELL * s }] }}
          resizeMode="stretch"
          fadeDuration={0}
        />
      </View>
    </View>
  );
});

/** The multiplier. Only this is drawn anew while it climbs. */
const BigNumber = memo(function BigNumber({ round, height, maxWidth, onTier }: { round: AviatorRoundView | null; height: number; maxWidth: number; onTier: (tier: number) => void }) {
  const m = useLiveMultiplier(round);
  const red = round?.phase === 'CRASHED';
  const tier = red ? 3 : m >= 10 ? 2 : m >= 2 ? 1 : 0;
  useEffect(() => onTier(tier), [onTier, tier]);
  const text = `${m.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}x`;
  const signs = [...text];
  const s = Math.min(height / TALL, maxWidth / signs.reduce((sum, c, i) => sum + roomOf(c, signs.length - 1 - i), 0));
  return (
    <View style={{ height, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }} accessible accessibilityLabel={text} testID="aviator-x">
      {signs.map((c, i) => (
        <Sign key={signs.length - i} c={c} red={red} s={s} room={roomOf(c, signs.length - 1 - i) * s} />
      ))}
      {/* The other colour is got ready, so that it shows at once. */}
      <View style={{ position: 'absolute', width: 2, height: 2, opacity: 0.02, overflow: 'hidden' }} pointerEvents="none">
        {[ART.red, ART.white].map((p, i) => (
          <Image key={i} source={p} style={{ width: CELL * SIGNS.length * s, height: TALL * s, position: 'absolute' }} resizeMode="stretch" fadeDuration={0} />
        ))}
      </View>
    </View>
  );
});

// ---------------------------------------------------------------- between the flights
/** The red bar that runs empty until take-off. */
const Countdown = memo(function Countdown({ round, width }: { round: AviatorRoundView; width: number }) {
  const drain = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const start = new Date(round.bettingStartTime).getTime();
    const totalMs = Math.max(1, new Date(round.flyStartTime).getTime() - start);
    const elapsed = clamp(serverNow() - start, 0, totalMs);
    drain.setValue(elapsed / totalMs);
    const run = Animated.timing(drain, { toValue: 1, duration: totalMs - elapsed, easing: Easing.linear, useNativeDriver: true, isInteraction: false });
    run.start();
    return () => run.stop();
  }, [drain, round.bettingStartTime, round.flyStartTime, round.periodNumber]);
  return (
    <View style={[styles.track, { width }]}>
      <Animated.View style={{ width, height: 6, transform: [{ translateX: drain.interpolate({ inputRange: [0, 1], outputRange: [0, -width] }) }] }}>
        <LinearGradient colors={['#FF6A5E', '#F0142F', '#FF3B4E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.bar} />
      </Animated.View>
    </View>
  );
});

/** The engine seen from the front, its propeller turning. */
const Engine = memo(function Engine({ size, spin }: { size: number; spin: Animated.Value }) {
  const rotate = useMemo(() => spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }), [spin]);
  const nose = (size * 270) / 420;
  return (
    <View style={{ width: size, height: size }}>
      <Image source={ART.engine} style={{ position: 'absolute', left: (size - nose) / 2, top: (size - nose) / 2, width: nose, height: nose }} resizeMode="stretch" fadeDuration={0} />
      <Animated.Image source={ART.disc} style={[FILL, { opacity: 0.55, transform: [{ rotate }] }]} resizeMode="stretch" fadeDuration={0} />
      <Animated.Image source={ART.propeller} style={[FILL, { transform: [{ rotate }] }]} resizeMode="stretch" fadeDuration={0} />
    </View>
  );
});

// ---------------------------------------------------------------- a cash-out
/** A cash-out to tell, or a few words in its place. */
export type Cashed = { key: string; x: number; win: number; text?: string };

/** "You have cashed out!": drops in from above, stays a while, goes up again. */
const CashedNote = memo(function CashedNote({ note, width, onDone }: { note: Cashed; width: number; onDone: (key: string) => void }) {
  const v = useRef(new Animated.Value(0)).current;
  const shine = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const run = Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 380, easing: Easing.out(Easing.back(1.5)), useNativeDriver: true }),
      Animated.timing(shine, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.delay(2100),
      Animated.timing(v, { toValue: 2, duration: 260, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]);
    run.start(({ finished }) => finished && onDone(note.key));
    return () => run.stop();
  }, [note.key, onDone, shine, v]);
  const sum = `₹${money(note.win)}`;
  return (
    <Animated.View
      testID="aviator-cashed"
      style={[
        styles.note,
        { width, opacity: v.interpolate({ inputRange: [0, 0.3, 1, 2], outputRange: [0, 1, 1, 0] }), transform: [{ translateY: v.interpolate({ inputRange: [0, 1, 2], outputRange: [-64, 0, -56] }) }] },
      ]}
    >
      {note.text ? (
        <LinearGradient colors={['#5A1A22', '#3A0F15']} style={[styles.noteBack, styles.noteBad]}>
          <Text style={styles.noteText}>{note.text}</Text>
        </LinearGradient>
      ) : (
        <LinearGradient colors={['#3BC94A', '#1F9A33', '#137024']} style={styles.noteBack}>
          <Animated.View style={[styles.noteShine, { transform: [{ translateX: shine.interpolate({ inputRange: [0, 1], outputRange: [-70, width + 20] }) }, { rotate: '18deg' }] }]} />
          <View style={styles.noteLeft}>
            <Text style={styles.noteSmall}>You have cashed out!</Text>
            <Text style={styles.noteX}>{fmtX(note.x)}</Text>
          </View>
          <LinearGradient colors={['#0F5A1C', '#0A4314']} style={styles.noteWin}>
            <MaterialCommunityIcons name="star" size={13} color="#FFD45A" style={styles.noteStarA} />
            <MaterialCommunityIcons name="star" size={9} color="#FFD45A" style={styles.noteStarB} />
            <Text style={styles.noteSmall}>Win</Text>
            <Text style={[styles.noteSum, { fontSize: fitSize(sum, (width - 9) * 0.42 - 16, 16) }]} numberOfLines={1}>
              {sum}
            </Text>
          </LinearGradient>
        </LinearGradient>
      )}
    </Animated.View>
  );
});

/** The cash-outs of the moment, under the bars of the screen: seen wherever the page is scrolled to. */
export const Notes = memo(function Notes({ notes, top, width, onDone }: { notes: Cashed[]; top: number; width: number; onDone: (key: string) => void }) {
  return (
    <View style={[styles.notes, { top }]} pointerEvents="none">
      {notes.map((n) => (
        <CashedNote key={n.key} note={n} width={width} onDone={onDone} />
      ))}
    </View>
  );
});

// ---------------------------------------------------------------- the whole stage
export const Stage = memo(function Stage({ w, h, round }: { w: number; h: number; round: AviatorRoundView | null }) {
  const g = useMemo(() => stageGeometry(w, h), [h, w]);
  const phase = round?.phase ?? null;
  const flying = phase === 'FLYING';

  const fast = useLoop(24000, 1, flying);
  const slow = useLoop(150000);
  const turn = useLoop(110000);
  const film = useLoop(FILM_MS, FLY.n);
  const spin = useLoop(SPIN_MS);

  const climb = useRef(new Animated.Value(0)).current; // the time of the climb, 0-1
  const swayX = useRef(new Animated.Value(0)).current;
  const swayY = useRef(new Animated.Value(0)).current;
  const leave = useRef(new Animated.Value(1)).current;
  const enter = useRef(new Animated.Value(0)).current;
  const trailSeen = useRef(new Animated.Value(GONE)).current;
  const waitSeen = useRef(new Animated.Value(1)).current;
  const numberSeen = useRef(new Animated.Value(0)).current;
  const awaySeen = useRef(new Animated.Value(GONE)).current;
  const raysSeen = useRef(new Animated.Value(0.3)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const tiers = useRef(GLOWS.map(() => new Animated.Value(GONE))).current;
  const [gone, setGone] = useState(false);

  useEffect(fetchEarly, []);

  // What the round's news does to the picture.
  const before = useRef<{ period: string; phase: AviatorRoundView['phase'] } | null>(null);
  const roundRef = useRef(round);
  roundRef.current = round;
  const fade = useCallback(
    (v: Animated.Value, toValue: number, duration: number) => Animated.timing(v, { toValue, duration, easing: Easing.out(Easing.quad), useNativeDriver: true, isInteraction: false }).start(),
    [],
  );
  useEffect(() => {
    const r = roundRef.current;
    if (!r) return;
    const was = before.current;
    before.current = { period: r.periodNumber, phase: r.phase };
    const stop: (() => void)[] = [];

    if (r.phase === 'BETTING') {
      setGone(false);
      [swayX, swayY, climb].forEach((v) => {
        v.stopAnimation();
        v.setValue(0);
      });
      trailSeen.setValue(GONE);
      awaySeen.setValue(GONE);
      leave.setValue(0);
      enter.setValue(0); // a new plane comes in from the left
      Animated.timing(enter, { toValue: 1, duration: ENTER_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
      fade(waitSeen, 1, 260);
      numberSeen.setValue(0); // at once: it already reads 1.00x again
      fade(raysSeen, 0.3, 600);
    }

    if (r.phase === 'FLYING') {
      setGone(false);
      awaySeen.setValue(GONE);
      leave.setValue(0);
      enter.setValue(1);
      const flown = shownFlightMs(r);
      const from = clamp(flown / CLIMB_MS, 0, 1);
      climb.setValue(from);
      const sway = (v: Animated.Value, ms: number) =>
        Animated.loop(Animated.sequence([1, 0].map((toValue) => Animated.timing(v, { toValue, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true, isInteraction: false }))));
      const hover = [sway(swayX, 3700), sway(swayY, 2900)];
      const up = Animated.timing(climb, { toValue: 1, duration: (1 - from) * CLIMB_MS, delay: Math.max(0, -flown), easing: Easing.linear, useNativeDriver: true, isInteraction: false });
      up.start(({ finished }) => finished && hover.forEach((a) => a.start()));
      fade(trailSeen, 1, 200);
      fade(waitSeen, 0, 240);
      fade(raysSeen, 0.95, 900);
      numberSeen.setValue(1);
      pop.setValue(0.6);
      Animated.timing(pop, { toValue: 1, duration: 340, easing: Easing.out(Easing.back(1.8)), useNativeDriver: true }).start();
      // On a new round, or a change of the screen's size, everything stops where it is.
      stop.push(() => {
        up.stop();
        hover.forEach((a) => a.stop());
      });
    }

    if (r.phase === 'CRASHED') {
      setGone(true);
      waitSeen.setValue(0);
      numberSeen.setValue(1);
      fade(trailSeen, GONE, 170);
      fade(raysSeen, 0.22, 500);
      pop.setValue(1.22);
      Animated.timing(pop, { toValue: 1, duration: 420, easing: Easing.out(Easing.back(2)), useNativeDriver: true }).start();
      if (was && was.period === r.periodNumber) {
        awaySeen.setValue(1);
        leave.setValue(SNAP);
        Animated.timing(leave, { toValue: 1, duration: LEAVE_MS, easing: Easing.linear, useNativeDriver: true }).start(({ finished }) => finished && awaySeen.setValue(GONE));
      } else {
        leave.setValue(1); // the screen was opened after the crash: no plane to see
      }
    }
    return () => stop.forEach((f) => f());
  }, [awaySeen, climb, enter, fade, leave, numberSeen, phase, pop, raysSeen, round?.periodNumber, swayX, swayY, trailSeen, waitSeen]);

  const tierNow = useRef(0);
  const onTier = useCallback(
    (tier: number) => {
      tierNow.current = tier;
      tiers.forEach((v, i) => Animated.timing(v, { toValue: i === tier ? 1 : GONE, duration: tier === 3 ? 120 : 520, useNativeDriver: true, isInteraction: false }).start());
    },
    [tiers],
  );

  // ---- where everything is
  const art = useMemo(() => {
    const { s, X, Y } = g;
    const xs = TIMES.map((u) => ahead(u) * X);
    const ys = TIMES.map((u) => -high(ahead(u)) * Y);
    const sx = swayX.interpolate({ inputRange: [0, 1], outputRange: [1, 0.93] });
    const sy = swayY.interpolate({ inputRange: [0, 1], outputRange: [1, 0.9] });
    const L = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
    // It pulls up first and then shoots away.
    const part = (toValue: number, pow: number) => leave.interpolate({ inputRange: L, outputRange: L.map((u) => u ** pow * toValue) });
    const kx = X / 900;
    const ky = Y / 520;
    const back = climb.interpolate({ inputRange: TIMES, outputRange: xs.map((x) => x - X) });
    const P = 2 * (FLY.box[2] - TAIL[0] + 0.6) * s;
    const cell = (box: number[]) => ({ left: P / 2 + (box[0] - TAIL[0]) * s, top: P / 2 - (box[3] - TAIL[1]) * s, width: (box[2] - box[0]) * s, height: (box[3] - box[1]) * s });
    const D = 2 * DISC.long * s;
    return {
      P,
      fly: cell(FLY.box),
      away: cell(AWAY.box),
      // the tail's way, which the end of the trail shares
      go: [
        { translateX: Animated.multiply(climb.interpolate({ inputRange: TIMES, outputRange: xs }), sx) },
        { translateY: Animated.multiply(climb.interpolate({ inputRange: TIMES, outputRange: ys }), sy) },
      ],
      lean: [
        { translateX: enter.interpolate({ inputRange: [0, 1], outputRange: [-P * 0.62, 0] }) },
        { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] }) },
        { rotate: climb.interpolate({ inputRange: [0, 0.06, 0.16, 0.34, 0.62, 1], outputRange: ['9deg', '8deg', '3deg', '-5deg', '-8deg', '-2deg'] }) },
        { rotate: swayY.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '3deg'] }) },
      ],
      off: [{ translateX: part(w * 1.05, 2.5) }, { translateY: part(-h * 0.95, 2.3) }, { scale: leave.interpolate({ inputRange: [0, 0.4, 1], outputRange: [1, 0.95, 0.5] }) }],
      flySeen: leave.interpolate({ inputRange: [0, SNAP / 2, SNAP], outputRange: [1, 1, 0], extrapolate: 'clamp' }),
      awayFilm: leave.interpolate({ inputRange: [0, 0.8, 1], outputRange: [0, AWAY.n - 1, AWAY.n - 0.1] }),
      hub: { left: P / 2 + (HUB.x[0] - TAIL[0]) * s - D / 2, top: P / 2 - (HUB.y[0] - TAIL[1]) * s - D / 2, width: D, height: D },
      hubMove: [
        { translateX: film.interpolate({ inputRange: HUB.at, outputRange: HUB.x.map((v) => (v - HUB.x[0]) * s) }) },
        { translateY: film.interpolate({ inputRange: HUB.at, outputRange: HUB.y.map((v) => -(v - HUB.y[0]) * s) }) },
      ],
      discLies: [{ rotate: DISC.turn }, { scaleY: DISC.wide / DISC.long }],
      spins: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }],
      // The trail hangs in a box whose middle is the starting corner, so that making it smaller keeps its foot there.
      box: { left: g.ox - X * 1.2, top: g.oy - Y * 1.25, width: X * 2.4, height: Y * 2.5 },
      boxSway: [{ scaleX: sx }, { scaleY: sy }],
      window: { left: X * 1.2 - 40 * kx, top: Y * 1.25 - Y - 40 * ky, width: 40 * kx + X, height: 600 * ky },
      shut: [{ translateX: back }],
      open: [{ translateX: Animated.multiply(back, -1) }],
      line: { width: 980 * kx, height: 600 * ky },
    };
  }, [climb, enter, film, g, h, leave, spin, swayX, swayY, w]);

  const R = Math.hypot(w, h) * 1.02;
  const raysTurn = useMemo(() => [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-360deg'] }) }], [turn]);
  const star = Math.max(h, 250);
  const far = w * 1.62;
  const near = Math.max(w * 1.2, 430);
  const tall = clamp(h * 0.34, 60, 128); // the number's picture; its signs fill a little over half of it
  const numberY = h * 0.45;
  const engine = clamp(h * 0.42, 74, 150);
  const label = clamp(w * 0.038, 12, 17);

  return (
    <View style={{ width: w, height: h, overflow: 'hidden', backgroundColor: '#05060F' }}>
      <Image source={ART.sky} style={FILL} resizeMode="cover" fadeDuration={0} />
      <Belt src={ART.stars} tile={star} h={star} bottom={h - star} view={w} fast={fast} slow={slow} turns={1} calm={1} opacity={0.9} />
      <Animated.Image
        source={ART.rays}
        style={{ position: 'absolute', left: g.ox - R, top: g.oy - R, width: 2 * R, height: 2 * R, opacity: raysSeen, transform: raysTurn }}
        resizeMode="stretch"
        fadeDuration={0}
      />
      <Belt twice src={ART.cloudFar} tile={far} h={(far * 190) / 1280} bottom={10} view={w} fast={fast} slow={slow} turns={1} calm={1} />
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: w * 0.06, top: numberY - h * 0.46, width: w * 0.88, height: h * 0.92, opacity: numberSeen }}>
        {GLOWS.map((src, i) => (
          <Animated.Image key={i} source={src} style={[FILL, { opacity: tiers[i] }]} resizeMode="stretch" fadeDuration={0} />
        ))}
      </Animated.View>

      {/* The trail, uncovered as far as the plane has come */}
      <Animated.View pointerEvents="none" style={[styles.at, art.box, { opacity: trailSeen, transform: art.boxSway }]}>
        <Animated.View style={[styles.at, styles.clip, art.window, { transform: art.shut }]}>
          <Animated.Image source={ART.trail} style={[art.line, { transform: art.open }]} resizeMode="stretch" fadeDuration={0} />
        </Animated.View>
      </Animated.View>

      {/* The plane: everything in it is placed round its tail */}
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: g.ox - art.P / 2, top: g.oy - art.P / 2, width: art.P, height: art.P, transform: art.go }}>
        <Animated.View style={[FILL, { transform: art.lean }]}>
          <Animated.View style={[FILL, { opacity: art.flySeen }]}>
            <View style={[styles.at, art.fly]}>
              <Film src={ART.plane} n={FLY.n} cols={FLY.cols} v={film} w={art.fly.width} h={art.fly.height} />
            </View>
            <Animated.View style={[styles.at, art.hub, { transform: art.hubMove }]}>
              <View style={[FILL, { transform: art.discLies }]}>
                <Animated.Image source={ART.disc} style={[FILL, { transform: art.spins }]} resizeMode="stretch" fadeDuration={0} />
              </View>
            </Animated.View>
          </Animated.View>
          <Animated.View style={[FILL, { opacity: awaySeen, transform: art.off }]}>
            <View style={[styles.at, art.away]}>
              <Film src={ART.away} n={AWAY.n} cols={AWAY.cols} v={art.awayFilm} w={art.away.width} h={art.away.height} />
            </View>
          </Animated.View>
        </Animated.View>
      </Animated.View>

      <Belt twice src={ART.cloudNear} tile={near} h={(near * 230) / 1280} bottom={-near * 0.045} view={w} fast={fast} slow={slow} turns={3} calm={2} opacity={0.96} />
      <Dots w={w} h={h} fast={fast} slow={slow} />

      {/* The number */}
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: numberY - tall / 2, alignItems: 'center', opacity: numberSeen, transform: [{ scale: pop }] }}>
        {gone && (
          <Text style={[styles.flew, { fontSize: label * 1.35, top: -label * 0.95 }]} testID="aviator-flew">
            FLEW AWAY!
          </Text>
        )}
        <BigNumber round={round} height={tall} maxWidth={w * 0.82} onTier={onTier} />
      </Animated.View>

      {/* Between the flights */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: h * 0.1,
          alignItems: 'center',
          opacity: waitSeen,
          transform: [{ scale: waitSeen.interpolate({ inputRange: [0, 1], outputRange: [1.3, 1] }) }],
        }}
      >
        <Engine size={engine} spin={spin} />
        <Text style={[styles.wait, { fontSize: label, marginTop: h * 0.018 }]} testID="aviator-wait">
          {round ? 'WAITING FOR NEXT ROUND' : 'CONNECTING…'}
        </Text>
        {phase === 'BETTING' && round && <Countdown round={round} width={clamp(w * 0.42, 130, 230)} />}
      </Animated.View>

      {/* Round corners: a frame in the colour of the page lies on top, which is lighter work than cutting everything below it round. */}
      <View pointerEvents="none" style={styles.corners} />
      <View pointerEvents="none" style={styles.edge} />
    </View>
  );
});

const styles = StyleSheet.create({
  at: { position: 'absolute' },
  clip: { overflow: 'hidden' },
  dot: { width: 3, height: 3, borderRadius: 2 },
  track: { height: 6, borderRadius: 3, marginTop: 9, overflow: 'hidden', backgroundColor: 'rgba(255, 255, 255, 0.16)' },
  bar: { flex: 1, borderRadius: 3 },
  wait: { color: '#FFFFFF', fontWeight: '900', letterSpacing: 1.4, textShadowColor: 'rgba(0, 0, 0, 0.7)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 2 } },
  flew: { position: 'absolute', color: '#FFFFFF', fontWeight: '900', letterSpacing: 2.5, textShadowColor: 'rgba(0, 0, 0, 0.75)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 2 } },
  notes: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: 5 },
  note: { height: 50 },
  noteBack: { flex: 1, flexDirection: 'row', alignItems: 'center', borderRadius: 25, borderWidth: 1.5, borderColor: '#9BF0A2', padding: 3, overflow: 'hidden' },
  noteBad: { borderColor: '#C2505C', justifyContent: 'center' },
  noteText: { color: '#FFD9DC', fontSize: 12.5, fontWeight: '700', textAlign: 'center' },
  noteShine: { position: 'absolute', top: -20, width: 34, height: 100, backgroundColor: 'rgba(255, 255, 255, 0.28)' },
  noteLeft: { flex: 1, alignItems: 'center' },
  noteSmall: { color: 'rgba(255, 255, 255, 0.92)', fontSize: 10.5, fontWeight: '700' },
  noteX: { color: '#FFFFFF', fontSize: 18, lineHeight: 22, fontWeight: '900' },
  noteWin: { width: '42%', height: '100%', borderRadius: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  noteSum: { color: '#FFE28A', lineHeight: 20, fontWeight: '900' },
  noteStarA: { position: 'absolute', left: 12, top: 5 },
  noteStarB: { position: 'absolute', right: 14, bottom: 8 },
  corners: { position: 'absolute', left: -12, right: -12, top: -12, bottom: -12, borderWidth: 12, borderRadius: 26, borderColor: BACK },
  edge: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 14, borderWidth: 1, borderColor: '#2A2C38' },
});
