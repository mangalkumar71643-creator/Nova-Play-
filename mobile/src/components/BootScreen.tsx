import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { useAuth } from '../state/AuthContext';
import { fonts } from '../theme';
import { Text } from './AppText';

/*
 * The screen the app opens on, over everything, until it is ready (the fonts are loaded and the saved session is restored):
 * a dark casino hall. A curved wall of our own games (three rows) glides past without end, over it an LED ceiling with our
 * logo, in front of it a man at a red card table, seen from behind, with a smoking cigar; the whole hall sways slowly like a
 * camera, the near things more than the far ones, red sparks drift about. At the foot "Loading..." and a slanted bar with a
 * glowing head. Then it fades into the app (the Home screen, or the login screen).
 *
 * The bar follows the real start-up: it creeps on while the app starts and signs in (never past 92 %), and runs to 100 % once
 * everything is ready. It stays up at least MIN_MS, so a fast start shows the screen for a moment instead of flashing it.
 *
 * The website has the same screen in its page (scripts/web-boot.html, built in by scripts/build-web.py), so it is up at once
 * while the app's code downloads; there the app only tells that one when it has started and when it is ready (BootGate).
 *
 * The pictures are made by scripts/bootwall (our own 3D scene and our own game tiles).
 */

const COLS = [
  require('../../assets/bootwall/col-0.webp'),
  require('../../assets/bootwall/col-1.webp'),
  require('../../assets/bootwall/col-2.webp'),
  require('../../assets/bootwall/col-3.webp'),
  require('../../assets/bootwall/col-4.webp'),
  require('../../assets/bootwall/col-5.webp'),
  require('../../assets/bootwall/col-6.webp'),
  require('../../assets/bootwall/col-7.webp'),
];
const SCENE = require('../../assets/bootwall/scene.webp');
const TOP = require('../../assets/bootwall/top.webp');
const TOP2 = require('../../assets/bootwall/top2.webp');
const SMOKE = require('../../assets/bootwall/smoke.webp');
const LOGO = require('../../assets/bootwall/logo.webp');

/*
 * The design is 1080 wide (the website's copy, scripts/web-boot.html, has the same numbers). The wall is the inside of a
 * cylinder of radius R, seen from its middle: a column is COL wide and WALL high straight ahead and grows towards the sides.
 */
const DW = 1080;
const COL = 318;
const WALL = 996;
const R = 1500;
/** scene.webp and top.webp are wider than the screen (they sway); FOOT/HEAD: their rows where the wall ends and begins. */
const PIC = { w: 1240, scene: 900, top: 460, foot: 58, head: 438 };
/** The cigar's tip in scene.webp. */
const TIP = { x: 1026, y: 76 };
const LOGO_RATIO = 320 / 360;
/** Time for the wall to move on by one column, the least time the screen is up, and how long it takes to fade out (ms). */
const COL_MS = 1500;
const MIN_MS = 1800;
const FADE_MS = 420;
const VERSION = Constants.expoConfig?.version ?? '';

/** Where things lie on a screen of W x H (dp): the scene stands on the bottom, the wall fills what is left above it. */
function place(W: number, H: number, topInset: number) {
  const u = W / DW;
  const dh = H / u;
  const foot = Math.max(dh - 1000, dh * 0.42);
  const k = Math.min(1.06, Math.max(0.5, (foot - 190 - topInset / u) / WALL));
  const head = foot - WALL * k;
  const logoH = Math.min(230, head - topInset / u - 46);
  return { u, k, foot: foot * u, head: head * u, wu: u * k, logoH: logoH * u, logoY: topInset + ((head - 14) * u - topInset - logoH * u) / 2 };
}

/**
 * One column of the wall at `q` columns from the middle: how far it is moved, turned and stretched so that its two edges
 * meet its neighbours' exactly. (`tx` in design units; perspective R, see Column.)
 */
function columnAt(q: number) {
  const a = (q * COL) / R;
  const d = COL / 2 / R;
  const xL = R * Math.tan(a - d);
  const xR = R * Math.tan(a + d);
  const hL = 1 / Math.cos(a - d);
  const hR = 1 / Math.cos(a + d);
  const f = (hR - hL) / (hR + hL);
  const flat = ((xR - xL) * (1 - f * f)) / 2;
  const deep = f * R;
  return { tx: xR - flat / (1 - f), turn: (-Math.atan2(deep, flat) * 180) / Math.PI, sx: Math.hypot(flat, deep) / (COL / 2), sy: (2 * hR * hL) / (hR + hL) };
}
const STEPS = 32;
const PHASES = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS);
const TRACK = PHASES.map((p) => columnAt(4 - p * COLS.length));

const Column = memo(function Column({ i, clock, W, wu }: { i: number; clock: Animated.Value; W: number; wu: number }) {
  const w = COL * wu;
  const h = WALL * wu;
  const look = useMemo(() => {
    const phase = Animated.modulo(Animated.add(clock, 1 - i / COLS.length), 1);
    const along = (outputRange: number[] | string[]) => phase.interpolate({ inputRange: PHASES, outputRange: outputRange as number[] });
    return {
      // Android puts the move after the perspective, iOS and the web would put it inside: two views, so all draw the same
      move: { transform: [{ translateX: along(TRACK.map((t) => t.tx * wu)) }] },
      turn: { transform: [{ perspective: R * wu }, { rotateY: along(TRACK.map((t) => `${t.turn}deg`)) }, { scaleX: along(TRACK.map((t) => t.sx)) }, { scaleY: along(TRACK.map((t) => t.sy)) }] },
    };
  }, [clock, i, wu]);
  return (
    <Animated.View style={[{ position: 'absolute', left: (W - w) / 2, top: 0, width: w, height: h }, look.move]}>
      <Animated.View style={[{ width: w, height: h }, look.turn]}>
        <Image source={COLS[i]} style={{ width: w, height: h }} resizeMode="stretch" fadeDuration={0} />
      </Animated.View>
    </Animated.View>
  );
});

/** A seamless sine sway from a clock that runs 0..1 again and again: `turns` whole swings a round, `at` = where it starts. */
const SWAY = Array.from({ length: 49 }, (_, i) => i / 48);
const sway = (clock: Animated.Value, size: number, turns: number, at = 0) =>
  clock.interpolate({ inputRange: SWAY, outputRange: SWAY.map((t) => size * Math.sin(2 * Math.PI * (t * turns + at))) });

/** Red sparks drifting about the hall: fixed places (the same every time), each at its own point of the round. */
type Spark = { x: number; y: number; size: number; color: string; speed: number; offset: number; dx: number; dy: number };
const SPARKS: Spark[] = (() => {
  let seed = 23;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const palette = ['#FF2F55', '#FF5A6E', '#FF1A3C', '#FFB0A0'];
  return Array.from({ length: 22 }, (_, i) => ({
    x: rnd(),
    y: 0.04 + rnd() * 0.7,
    size: 1.6 + rnd() * 2.8,
    color: palette[i % palette.length],
    speed: rnd() < 0.5 ? 1 : 2,
    offset: rnd(),
    dx: (rnd() - 0.5) * 150,
    dy: -40 - rnd() * 130,
  }));
})();
const Sparks = memo(function Sparks({ W, H, clock }: { W: number; H: number; clock: Animated.Value }) {
  const looks = useMemo(
    () =>
      SPARKS.map((s) => {
        const phase = Animated.modulo(Animated.add(Animated.multiply(clock, s.speed), s.offset), 1);
        const to = (outputRange: number[], inputRange = [0, 1]) => phase.interpolate({ inputRange, outputRange });
        return { opacity: to([0, 1, 0.55, 0], [0, 0.2, 0.75, 1]), transform: [{ translateX: to([0, s.dx]) }, { translateY: to([0, s.dy]) }, { scale: to([0.4, 1, 0.5], [0, 0.2, 1]) }] };
      }),
    [clock]
  );
  return (
    <>
      {SPARKS.map((s, i) => (
        <Animated.View
          key={i}
          style={[{ position: 'absolute', left: s.x * W, top: s.y * H, width: s.size, height: s.size, borderRadius: s.size / 2, backgroundColor: s.color }, looks[i]]}
        />
      ))}
    </>
  );
});

/** The cigar's smoke: soft puffs that rise from its tip, grow, turn and thin out. */
const PUFFS = [
  { offset: 0.00, dx: 26, turn: 70 },
  { offset: 0.11, dx: -14, turn: -60 },
  { offset: 0.22, dx: 38, turn: 90 },
  { offset: 0.33, dx: 4, turn: -80 },
  { offset: 0.44, dx: 30, turn: 60 },
  { offset: 0.56, dx: -8, turn: -90 },
  { offset: 0.67, dx: 20, turn: 75 },
  { offset: 0.78, dx: -4, turn: -70 },
  { offset: 0.89, dx: 34, turn: 85 },
];
const Smoke = memo(function Smoke({ u, clock }: { u: number; clock: Animated.Value }) {
  const size = 170 * u;
  const looks = useMemo(
    () =>
      PUFFS.map((p) => {
        const phase = Animated.modulo(Animated.add(clock, p.offset), 1);
        const to = (outputRange: number[], inputRange = [0, 1]) => phase.interpolate({ inputRange, outputRange });
        return {
          opacity: to([0, 1, 0.75, 0], [0, 0.06, 0.55, 1]),
          transform: [
            { translateX: to([0, p.dx * 0.25 * u, p.dx * u], [0, 0.4, 1]) },
            { translateY: to([0, -330 * u]) },
            { rotate: phase.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.turn}deg`] }) },
            { scale: to([0.1, 0.6, 1.4], [0, 0.35, 1]) },
          ],
        };
      }),
    [clock, u]
  );
  return (
    <>
      {PUFFS.map((p, i) => (
        <Animated.Image key={i} source={SMOKE} fadeDuration={0} style={[{ position: 'absolute', left: TIP.x * u - size / 2, top: TIP.y * u - size / 2, width: size, height: size }, looks[i]]} />
      ))}
    </>
  );
});

/** The loading screen over the app until it is ready; `onDone` once it has faded out. */
export default function BootScreen({ ready, fontsReady, onDone }: { ready: boolean; fontsReady: boolean; onDone: () => void }) {
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const p = place(W, H, insets.top);
  const { u } = p;
  // the bar: a slanted box, `slant` = how far its top edge is shifted to the right
  const barX = 20 * u;
  const barW = W - 2 * barX;
  const barH = Math.max(11, 38 * u);
  const slant = barH * 0.24;
  const bottom = Math.max(insets.bottom, 0) + 12;
  const barBottom = bottom + 30;

  const enter = useRef(new Animated.Value(0)).current;
  // the words come in once the app's typeface is there, so they never show in the phone's own font first
  const words = useRef(new Animated.Value(fontsReady ? 1 : 0)).current;
  const exit = useRef(new Animated.Value(0)).current;
  const wall = useRef(new Animated.Value(0)).current;
  const clock = useRef(new Animated.Value(0)).current;
  const drift = useRef(new Animated.Value(0)).current;
  const bar = useRef(new Animated.Value(0)).current;
  const [pct, setPct] = useState(0);
  const [leaving, setLeaving] = useState(false);

  const readyRef = useRef(ready);
  readyRef.current = ready;
  const fontsRef = useRef(fontsReady);
  fontsRef.current = fontsReady;
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  // the animations that run all along, on the phone's own animation thread: they stay smooth while the app starts
  useEffect(() => {
    const round = (v: Animated.Value, duration: number) => Animated.loop(Animated.timing(v, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: true }));
    const loops = [round(wall, COL_MS * COLS.length), round(clock, 6000), round(drift, 14000)];
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [clock, drift, wall]);

  // the hall comes in once its picture is there (or after a moment, should it never be)
  const shown = useRef(false);
  const show = useRef(() => {
    if (shown.current) return;
    shown.current = true;
    Animated.timing(enter, { toValue: 1, duration: 450, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }).current;
  useEffect(() => {
    const late = setTimeout(show, 700);
    return () => clearTimeout(late);
  }, [show]);

  useEffect(() => {
    if (fontsReady) Animated.timing(words, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [fontsReady, words]);

  // the bar: creeps on while the app starts, runs to 100 % once it is ready, then the screen fades out
  useEffect(() => {
    const started = Date.now();
    let v = 0;
    let shownPct = -1;
    let frame = 0;
    let finished = false;
    const finish = () => {
      finished = true;
      setLeaving(true);
      Animated.timing(exit, { toValue: 1, duration: FADE_MS, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => doneRef.current());
    };
    const tick = () => {
      const now = Date.now() - started;
      // ready but still within the least time: the bar arrives with it instead of waiting at 100 %
      const done = readyRef.current && now >= MIN_MS - 500;
      // not ready yet: on towards 92 % (45 % until the typeface is in), slower and slower; never backwards
      const creep = Math.min(fontsRef.current ? 92 : 45, 92 * (1 - Math.exp(-now / 1600)));
      const target = done ? 100 : Math.max(v, creep);
      v += (target - v) * (done ? 0.14 : 0.2);
      if (done && v > 99.6) v = 100;
      bar.setValue(v / 100);
      const whole = Math.floor(v);
      if (whole !== shownPct) {
        shownPct = whole;
        setPct(whole);
      }
      if (v >= 100 && now >= MIN_MS) {
        finish();
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      if (!finished) exit.stopAnimation();
    };
  }, [bar, exit]);

  // made once: the percentage changes the screen ~100 times, and new animated pieces each time would pile up
  const looks = useMemo(
    () => ({
      root: { opacity: exit.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) },
      hall: {
        opacity: enter,
        transform: [{ scale: enter.interpolate({ inputRange: [0, 1], outputRange: [1.08, 1] }) }, { scale: exit.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] }) }],
      },
      // the camera's sway: far things move a little, near ones more
      far: { transform: [{ translateX: sway(drift, 8 * u, 2) }, { translateY: sway(drift, 9 * u, 3, 0.25) }] },
      near: { transform: [{ translateX: sway(drift, 30 * u, 2) }, { translateY: sway(drift, 9 * u, 3, 0.25) }, { scale: drift.interpolate({ inputRange: SWAY, outputRange: SWAY.map((t) => 1.015 + 0.015 * Math.sin(2 * Math.PI * t)) }) }] },
      twinkle: { opacity: clock.interpolate({ inputRange: SWAY, outputRange: SWAY.map((t) => 0.5 - 0.5 * Math.cos(4 * Math.PI * t)) }) },
      ember: { opacity: clock.interpolate({ inputRange: SWAY, outputRange: SWAY.map((t) => 0.6 + 0.4 * Math.sin(6 * Math.PI * t)) }) },
      head: { opacity: clock.interpolate({ inputRange: SWAY, outputRange: SWAY.map((t) => 0.78 + 0.22 * Math.sin(16 * Math.PI * t)) }) },
      words: { opacity: Animated.multiply(enter, words) },
    }),
    [clock, drift, enter, exit, u, words]
  );
  const fill = useMemo(() => ({ transform: [{ translateX: bar.interpolate({ inputRange: [0, 1], outputRange: [-barW, 0] }) }] }), [bar, barW]);

  const box = `M ${slant} 0.75 L ${barW - 0.75} 0.75 L ${barW - slant} ${barH - 0.75} L 0.75 ${barH - 0.75} Z`;
  const picture = (top: number, height: number) => ({ position: 'absolute' as const, left: (W - PIC.w * u) / 2, top, width: PIC.w * u, height: height * u });
  const text = (family: string) => (fontsReady ? { fontFamily: family } : { fontWeight: '700' as const });

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.root, looks.root]}
      pointerEvents={leaving ? 'none' : 'auto'}
      testID="boot-screen"
      accessibilityRole="progressbar"
      accessibilityLabel={`Loading NovaPlay ${pct}%`}
    >
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, looks.hall]}>
        <Animated.View style={[StyleSheet.absoluteFill, looks.far]}>
          {/* the wall of games */}
          <View style={{ position: 'absolute', left: 0, top: p.head, width: W, height: WALL * p.wu }}>
            {COLS.map((_, i) => (
              <Column key={i} i={i} clock={wall} W={W} wu={p.wu} />
            ))}
          </View>
          {(['left', 'right'] as const).map((side) => (
            <LinearGradient
              key={side}
              colors={['rgba(0,0,0,0.88)', 'rgba(0,0,0,0.35)', 'rgba(0,0,0,0)']}
              locations={[0, 0.45, 1]}
              start={{ x: side === 'left' ? 0 : 1, y: 0 }}
              end={{ x: side === 'left' ? 1 : 0, y: 0 }}
              style={{ position: 'absolute', [side]: -12 * u, top: p.head - 60 * u, width: 190 * u, height: p.foot - p.head + 90 * u }}
            />
          ))}
          {/* the LED ceiling: two light patterns that change over */}
          <Image source={TOP} fadeDuration={0} resizeMode="stretch" style={picture(p.head - PIC.head * u, PIC.top)} />
          <Animated.Image source={TOP2} fadeDuration={0} resizeMode="stretch" style={[picture(p.head - PIC.head * u, PIC.top), looks.twinkle]} />
          {p.logoH > 60 * u ? (
            <Image source={LOGO} fadeDuration={0} style={{ position: 'absolute', left: (W - p.logoH * LOGO_RATIO) / 2, top: p.logoY, width: p.logoH * LOGO_RATIO, height: p.logoH }} resizeMode="contain" />
          ) : null}
        </Animated.View>
        <Sparks W={W} H={H} clock={clock} />
        {/* the man at the table, and his cigar's smoke */}
        <Animated.View style={[picture(p.foot - PIC.foot * u, PIC.scene), looks.near]}>
          <Image source={SCENE} fadeDuration={0} onLoadEnd={show} resizeMode="stretch" style={{ width: PIC.w * u, height: PIC.scene * u }} />
          <Animated.View style={[styles.ember, { left: (TIP.x - 9) * u - 3, top: (TIP.y + 14) * u - 3 }, looks.ember]} />
          <Smoke u={u} clock={clock} />
        </Animated.View>
      </Animated.View>

      {/* "Loading..." and the slanted bar */}
      <Animated.View pointerEvents="none" style={[styles.label, { bottom: barBottom + barH + 12 * u }, looks.words]}>
        <Text style={[styles.labelText, text(fonts.semi), { fontSize: Math.max(13, 42 * u), lineHeight: Math.max(18, 56 * u) }]} testID="boot-label">
          {pct >= 100 ? 'Ready' : 'Loading...'}
        </Text>
      </Animated.View>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: barX, bottom: barBottom, width: barW, height: barH, opacity: enter }} testID="boot-bar">
        <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
          <Animated.View style={[{ width: barW, height: barH }, fill]}>
            <LinearGradient colors={['rgba(120,4,28,0.25)', 'rgba(200,16,48,0.7)', '#FF4A66']} locations={[0, 0.7, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[StyleSheet.absoluteFill, { right: slant / 2 }]} />
            <Animated.View style={[{ position: 'absolute', right: slant / 2, top: 0, bottom: 0, width: 26 }, looks.head]}>
              <LinearGradient colors={['rgba(255,190,190,0)', '#FFE9E6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
            </Animated.View>
          </Animated.View>
        </View>
        {/* the slanted ends: black over the corners, then the red outline */}
        <Svg width={barW} height={barH} style={StyleSheet.absoluteFill}>
          <Path d={`M -1 -1 L ${slant} -1 L 0 ${barH + 1} L -1 ${barH + 1} Z M ${barW + 1} -1 L ${barW} -1 L ${barW - slant} ${barH + 1} L ${barW + 1} ${barH + 1} Z`} fill="#000000" />
          <Path d={box} fill="none" stroke="#D42A4C" strokeWidth={1.2} />
        </Svg>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, bottom }, looks.words]}>
        <Text style={[styles.foot, text(fonts.semi)]}>{`18+  ·  Play responsibly${VERSION ? `  ·  v${VERSION}` : ''}`}</Text>
      </Animated.View>
    </Animated.View>
  );
}

/** The website's own loading screen (scripts/web-boot.html): what the app tells it. */
type PageBoot = { app: () => void; done: (whenGone: () => void) => void };
const pageBoot = (): PageBoot | null => (Platform.OS === 'web' ? ((globalThis as { __novaBoot?: PageBoot | null }).__novaBoot ?? null) : null);

/** The loading screen while the fonts load and the saved session is restored (inside AuthProvider). */
export function BootGate({ fontsReady, onDone }: { fontsReady: boolean; onDone: () => void }) {
  const { loading } = useAuth();
  const ready = fontsReady && !loading;
  // the website shows its own copy of this screen from the start: the app tells it how far it is instead of drawing a second one
  const [page] = useState(pageBoot);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    page?.app();
  }, [page]);
  useEffect(() => {
    if (page && ready) page.done(() => doneRef.current());
  }, [page, ready]);
  if (page) return null;
  return <BootScreen ready={ready} fontsReady={fontsReady} onDone={onDone} />;
}

const styles = StyleSheet.create({
  root: { zIndex: 1000, elevation: 1000, backgroundColor: '#000000', overflow: 'hidden' },
  ember: { position: 'absolute', width: 6, height: 6, borderRadius: 3, backgroundColor: '#FF7A3C', boxShadow: '0 0 10px 3px rgba(255,90,30,0.85)' },
  label: { position: 'absolute', left: 0, right: 0 },
  labelText: { textAlign: 'center', color: '#D8405E', letterSpacing: 0.3 },
  foot: { textAlign: 'center', color: 'rgba(255,255,255,0.42)', fontSize: 10.5, letterSpacing: 0.4 },
});
