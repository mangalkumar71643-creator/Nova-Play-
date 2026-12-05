import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useAuth } from '../state/AuthContext';
import { fonts } from '../theme';
import { Text } from './AppText';

/*
 * The screen the app opens on, over everything, until it is ready (the fonts are loaded and the saved session is restored):
 * the NovaPlay logo big in the upper part on a dark red glow, slow light rays and rising sparks behind it, and a loading bar
 * with its percentage under it. Then it fades into the app (the Home screen, or the login screen).
 *
 * The bar follows the real start-up: it creeps on while the app starts and signs in (never past 92 %), and runs to 100 % once
 * everything is ready. It stays up at least MIN_MS, so a fast start shows the logo for a moment instead of flashing it.
 *
 * The website has the same screen in its page (scripts/web-boot.html, built in by scripts/build-web.py), so it is up at once
 * while the app's code downloads; there the app only tells that one when it has started and when it is ready (BootGate).
 */

const LOGO = require('../../assets/brand/boot-logo.webp');
/** The logo picture is 812 x 744 (scripts/brand/make-logo-assets.py, build_boot). */
const LOGO_ASPECT = 744 / 812;
/** Where the ring around the "N" sits in the picture: its centre (fractions of the picture) and radius (of its width). */
const EMBLEM = { x: 0.4986, y: 0.393, r: 0.369 };
/** The least time the screen is up (ms), and how long it takes to fade into the app. */
const MIN_MS = 1000;
const FADE_MS = 420;
const VERSION = Constants.expoConfig?.version ?? '';
const TAGLINE = 'LOTTERY  •  SLOTS  •  CRASH  •  CARDS';
const RAYS = 20;
/**
 * The glow and the rays are soft, so they are drawn at a quarter of their size and shown 4x bigger: Android keeps a picture
 * of every drawing as big as its box (the rays' box is 1.5 screens across), which would cost tens of MB at full size.
 */
const SOFT = 4;

/** The layout, from the window's size (the website's copy, scripts/web-boot.html, computes the same). */
function boxes(W: number, H: number, bottomInset: number) {
  const logoW = Math.min(W * 0.78, 360, (H * 0.42) / LOGO_ASPECT);
  const logoH = logoW * LOGO_ASPECT;
  const logoTop = H * 0.35 - logoH / 2;
  const logoLeft = (W - logoW) / 2;
  const barW = Math.min(W * 0.74, 340);
  return {
    logoW,
    logoH,
    logoTop,
    logoLeft,
    ex: logoLeft + EMBLEM.x * logoW,
    ey: logoTop + EMBLEM.y * logoH,
    er: EMBLEM.r * logoW,
    glowR: Math.max(W * 1.05, 420),
    barW,
    barBottom: H * 0.12 + bottomInset,
  };
}

/** The sparks rising behind the logo: fixed places (the same every time), two speeds, each at its own point of the cycle. */
type Spark = { x: number; y: number; size: number; color: string; speed: number; offset: number; rise: number };
const SPARKS: Spark[] = (() => {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const palette = ['#FFD27A', '#FFFFFF', '#FF6B7A', '#F0B93D'];
  return Array.from({ length: 22 }, (_, i) => ({
    x: 0.05 + rnd() * 0.9,
    y: 0.16 + rnd() * 0.76,
    size: 1.6 + rnd() * 2.8,
    color: palette[i % palette.length],
    speed: rnd() < 0.5 ? 1 : 2,
    offset: rnd(),
    rise: 30 + rnd() * 90,
  }));
})();

/** One light ray, `deg` degrees clockwise from the top, from the centre of a 2R square to its edge. */
function ray(deg: number, R: number, half = 3.4) {
  const p = (a: number) => {
    const rad = (a * Math.PI) / 180;
    return `${(R + Math.sin(rad) * R).toFixed(1)} ${(R - Math.cos(rad) * R).toFixed(1)}`;
  };
  return `M${R} ${R} L${p(deg - half)} L${p(deg + half)} Z`;
}

/** The background: dark red to near black, a red light behind the logo and a warm one behind the bar. */
const Backdrop = memo(function Backdrop({ W, H, ex, ey, glowR, warmY }: { W: number; H: number; ex: number; ey: number; glowR: number; warmY: number }) {
  const w = W / SOFT;
  const h = H / SOFT;
  return (
    <>
      <LinearGradient colors={['#2A0A10', '#16050A', '#090204']} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
      <View pointerEvents="none" style={{ position: 'absolute', left: (W - w) / 2, top: (H - h) / 2, width: w, height: h, transform: [{ scale: SOFT }] }}>
        <Svg width={w} height={h}>
          <Defs>
            <RadialGradient id="bootGlow" cx={ex / SOFT} cy={ey / SOFT} r={glowR / SOFT} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#E0203A" stopOpacity={0.55} />
              <Stop offset="0.35" stopColor="#A3122A" stopOpacity={0.3} />
              <Stop offset="0.7" stopColor="#5A0814" stopOpacity={0.12} />
              <Stop offset="1" stopColor="#5A0814" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="bootWarm" cx={W / 2 / SOFT} cy={warmY / SOFT} r={(W * 0.6) / SOFT} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#F0B93D" stopOpacity={0.1} />
              <Stop offset="1" stopColor="#F0B93D" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x={0} y={0} width={w} height={h} fill="url(#bootGlow)" />
          <Rect x={0} y={0} width={w} height={h} fill="url(#bootWarm)" />
        </Svg>
      </View>
    </>
  );
});

/** Slow light rays from the emblem, gold and red in turn. */
const Rays = memo(function Rays({ ex, ey, R, opacity, spin }: { ex: number; ey: number; R: number; opacity: Animated.Value; spin: Animated.Value }) {
  const r = R / SOFT;
  const rotate = useMemo(() => spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }), [spin]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{ position: 'absolute', left: ex - r, top: ey - r, width: 2 * r, height: 2 * r, opacity, transform: [{ rotate }, { scale: SOFT }] }}
    >
      <Svg width={2 * r} height={2 * r}>
        <Defs>
          <RadialGradient id="rayGold" cx={r} cy={r} r={r} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FFD27A" stopOpacity={0} />
            <Stop offset="0.16" stopColor="#FFD27A" stopOpacity={0.16} />
            <Stop offset="0.6" stopColor="#FFD27A" stopOpacity={0.05} />
            <Stop offset="1" stopColor="#FFD27A" stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="rayRed" cx={r} cy={r} r={r} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FF3B4E" stopOpacity={0} />
            <Stop offset="0.16" stopColor="#FF3B4E" stopOpacity={0.14} />
            <Stop offset="0.6" stopColor="#FF3B4E" stopOpacity={0.05} />
            <Stop offset="1" stopColor="#FF3B4E" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        {Array.from({ length: RAYS }, (_, i) => (
          <Path key={i} d={ray((i * 360) / RAYS, r)} fill={i % 2 ? 'url(#rayRed)' : 'url(#rayGold)'} />
        ))}
      </Svg>
    </Animated.View>
  );
});

/** The sparks: each rises, glows and fades on its own beat. */
const Sparks = memo(function Sparks({ W, H, clock, opacity }: { W: number; H: number; clock: Animated.Value; opacity: Animated.Value }) {
  const looks = useMemo(
    () =>
      SPARKS.map((s) => {
        const phase = Animated.modulo(Animated.add(Animated.multiply(clock, s.speed), s.offset), 1);
        return {
          opacity: phase.interpolate({ inputRange: [0, 0.2, 0.75, 1], outputRange: [0, 1, 0.55, 0] }),
          transform: [
            { translateY: phase.interpolate({ inputRange: [0, 1], outputRange: [0, -s.rise] }) },
            { scale: phase.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.4, 1, 0.5] }) },
          ],
        };
      }),
    [clock]
  );
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity }]}>
      {SPARKS.map((s, i) => (
        <Animated.View
          key={i}
          style={[{ position: 'absolute', left: s.x * W, top: s.y * H, width: s.size, height: s.size, borderRadius: s.size / 2, backgroundColor: s.color }, looks[i]]}
        />
      ))}
    </Animated.View>
  );
});

/** Two rings pulsing out of the emblem's ring, half a beat apart. */
const Rings = memo(function Rings({ ex, ey, er, pulse, opacity }: { ex: number; ey: number; er: number; pulse: Animated.Value; opacity: Animated.Value }) {
  const looks = useMemo(
    () =>
      [0, 0.5].map((shift) => {
        const phase = Animated.modulo(Animated.add(pulse, shift), 1);
        return {
          opacity: phase.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.55, 0] }),
          transform: [{ scale: phase.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.6] }) }],
        };
      }),
    [pulse]
  );
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: ex - er, top: ey - er, width: 2 * er, height: 2 * er, opacity }}>
      {looks.map((look, i) => (
        <Animated.View key={i} style={[StyleSheet.absoluteFill, { borderRadius: er, borderWidth: 2, borderColor: 'rgba(255,96,112,0.9)' }, look]} />
      ))}
    </Animated.View>
  );
});

/** The loading screen over the app until it is ready; `onDone` once it has faded out. */
export default function BootScreen({ ready, fontsReady, onDone }: { ready: boolean; fontsReady: boolean; onDone: () => void }) {
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const b = boxes(W, H, insets.bottom);
  const R = Math.max(W, H) * 0.75;

  const enter = useRef(new Animated.Value(0)).current;
  const extras = useRef(new Animated.Value(0)).current;
  // the words and the bar come in once the app's typeface is there, so they never show in the phone's own font first
  const words = useRef(new Animated.Value(fontsReady ? 1 : 0)).current;
  const exit = useRef(new Animated.Value(0)).current;
  const clock = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const shine = useRef(new Animated.Value(0)).current;
  const bar = useRef(new Animated.Value(0)).current;
  const [pct, setPct] = useState(0);
  const [leaving, setLeaving] = useState(false);

  const readyRef = useRef(ready);
  readyRef.current = ready;
  const fontsRef = useRef(fontsReady);
  fontsRef.current = fontsReady;
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  // the animations that run all along
  useEffect(() => {
    const loops = [
      Animated.loop(Animated.timing(clock, { toValue: 1, duration: 6000, easing: Easing.linear, useNativeDriver: true })),
      Animated.loop(Animated.timing(spin, { toValue: 1, duration: 36000, easing: Easing.linear, useNativeDriver: true })),
      Animated.loop(
        Animated.sequence([
          Animated.timing(breathe, { toValue: 1, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(breathe, { toValue: 0, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ])
      ),
      Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 2400, easing: Easing.out(Easing.quad), useNativeDriver: true })),
      Animated.loop(
        Animated.sequence([
          Animated.timing(shine, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.delay(600),
          Animated.timing(shine, { toValue: 0, duration: 0, useNativeDriver: true }),
        ])
      ),
    ];
    loops.forEach((l) => l.start());
    Animated.timing(enter, { toValue: 1, duration: 700, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }).start();
    Animated.timing(extras, { toValue: 1, duration: 900, delay: 150, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    return () => loops.forEach((l) => l.stop());
  }, [breathe, clock, enter, extras, pulse, shine, spin]);

  useEffect(() => {
    if (fontsReady) Animated.timing(words, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [fontsReady, words]);

  // the bar: creeps on while the app starts, runs to 100 % once it is ready, then the screen fades out
  useEffect(() => {
    const started = Date.now();
    let p = 0;
    let shown = -1;
    let frame = 0;
    let finished = false;
    const finish = () => {
      finished = true;
      setLeaving(true);
      Animated.timing(exit, { toValue: 1, duration: FADE_MS, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => doneRef.current());
    };
    const tick = () => {
      const t = (Date.now() - started) / 1000;
      const done = readyRef.current;
      // not ready yet: on towards 92 % (45 % until the typeface is in), slower and slower; never backwards
      const creep = Math.min(fontsRef.current ? 92 : 45, 92 * (1 - Math.exp(-t / 1.6)));
      const target = done ? 100 : Math.max(p, creep);
      p += (target - p) * (done ? 0.14 : 0.2);
      if (done && p > 99.6) p = 100;
      bar.setValue(p / 100);
      const whole = Math.floor(p);
      if (whole !== shown) {
        shown = whole;
        setPct(whole);
      }
      if (p >= 100 && Date.now() - started >= MIN_MS) {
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
      logo: {
        opacity: enter,
        transform: [
          { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1] }) },
          { scale: breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] }) },
          { scale: exit.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) },
        ],
      },
      lines: { opacity: Animated.multiply(enter, words) },
      bar: { opacity: words },
    }),
    [breathe, enter, exit, words]
  );
  const fill = useMemo(() => ({ width: b.barW, transform: [{ translateX: bar.interpolate({ inputRange: [0, 1], outputRange: [-b.barW, 0] }) }] }), [bar, b.barW]);
  const gleam = useMemo(() => ({ transform: [{ translateX: shine.interpolate({ inputRange: [0, 1], outputRange: [-70, b.barW] }) }] }), [shine, b.barW]);

  const text = (family: string) => (fontsReady ? { fontFamily: family } : { fontWeight: '700' as const });

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.root, looks.root]}
      pointerEvents={leaving ? 'none' : 'auto'}
      testID="boot-screen"
      accessibilityRole="progressbar"
      accessibilityLabel={`Loading NovaPlay ${pct}%`}
    >
      <Backdrop W={W} H={H} ex={b.ex} ey={b.ey} glowR={b.glowR} warmY={H - b.barBottom} />
      <Rays ex={b.ex} ey={b.ey} R={R} opacity={extras} spin={spin} />
      <Sparks W={W} H={H} clock={clock} opacity={extras} />
      <Rings ex={b.ex} ey={b.ey} er={b.er} pulse={pulse} opacity={extras} />

      {/* the logo */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: b.logoLeft, top: b.logoTop, width: b.logoW, height: b.logoH }, looks.logo]}>
        <Image source={LOGO} style={{ width: b.logoW, height: b.logoH }} resizeMode="contain" fadeDuration={0} />
      </Animated.View>

      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: b.logoTop + b.logoH + 14 }, looks.lines]}>
        <Text style={[styles.tagline, text(fonts.bold)]}>{TAGLINE}</Text>
      </Animated.View>

      {/* the loading bar */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: (W - b.barW) / 2, width: b.barW, bottom: b.barBottom }, looks.bar]}>
        <View style={styles.barRow}>
          <Text style={[styles.loading, text(fonts.bold)]}>{pct >= 100 ? 'Ready' : 'Loading…'}</Text>
          <Text style={[styles.pct, text(fonts.black)]} testID="boot-pct">
            {pct}%
          </Text>
        </View>
        <View style={[styles.track, { width: b.barW }]}>
          <Animated.View style={[styles.fill, fill]}>
            <LinearGradient colors={['#FFE7A3', '#F0B93D', '#FF8A2A', '#E8283C']} locations={[0, 0.35, 0.7, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
            <Animated.View style={[styles.shine, gleam]}>
              <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.6)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
            </Animated.View>
            <View style={styles.tip} />
          </Animated.View>
        </View>
        <Text style={[styles.stage, text(fonts.semi)]}>{pct >= 100 ? 'Welcome to NovaPlay' : 'Loading your games…'}</Text>
      </Animated.View>

      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 16 }, looks.lines]}>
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
  root: { zIndex: 1000, elevation: 1000, backgroundColor: '#16050A', overflow: 'hidden' },
  tagline: { textAlign: 'center', color: 'rgba(255,214,130,0.92)', fontSize: 11, letterSpacing: 2.2 },
  barRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 8, paddingHorizontal: 2 },
  loading: { color: 'rgba(255,255,255,0.78)', fontSize: 13 },
  pct: { color: '#FFD27A', fontSize: 14 },
  track: { height: 12, borderRadius: 7, borderWidth: 1, borderColor: 'rgba(240,185,61,0.4)', backgroundColor: 'rgba(255,255,255,0.07)', overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 6, overflow: 'hidden' },
  shine: { position: 'absolute', top: 0, bottom: 0, width: 70 },
  tip: { position: 'absolute', right: 1, top: 1, width: 8, height: 8, borderRadius: 4, backgroundColor: '#FFF6D8', boxShadow: '0 0 8px 3px rgba(255,200,90,0.9)' },
  stage: { marginTop: 10, textAlign: 'center', color: 'rgba(255,255,255,0.55)', fontSize: 11.5 },
  foot: { textAlign: 'center', color: 'rgba(255,255,255,0.38)', fontSize: 10.5, letterSpacing: 0.4 },
});
