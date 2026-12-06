import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useAuth } from '../state/AuthContext';
import { fonts } from '../theme';
import { Text } from './AppText';

/*
 * The screen the app opens on, over everything, until it is ready (the fonts are loaded and the saved session is restored):
 * the owner's NovaPlay picture (assets/brand/boot-bg.webp: the "N" in its red ring, the NOVA PLAY name, red neon lines, smoke
 * and a glowing stage) filling the screen, and on it, where the picture had them, "Loading..." between two red lines and a
 * chrome loading bar with a glossy red fill. The ring and the stage glow softly, red sparks rise from the smoke. Then it
 * fades into the app (the Home screen, or the login screen).
 *
 * The bar follows the real start-up: it creeps on while the app starts and signs in (never past 92 %), and runs to 100 % once
 * everything is ready. It stays up at least MIN_MS, so a fast start shows the screen for a moment instead of flashing it.
 *
 * The website has the same screen in its page (scripts/web-boot.html, built in by scripts/build-web.py), so it is up at once
 * while the app's code downloads; there the app only tells that one when it has started and when it is ready (BootGate).
 */

const BG = require('../../assets/brand/boot-bg.webp');
/** The picture is 941 x 1672; the places below are in its pixels (the website's copy, scripts/web-boot.html, has the same). */
const IMG = { w: 941, h: 1672 };
/** The red ring around the "N", "Loading..." and its lines, the bar, and the glowing stage at the foot. */
const RING = { x: 470, y: 585, r: 300 };
const LABEL = { x: 478, y: 1047, size: 44 };
const LINES = { y: 1052, left: [160, 332], right: [618, 790], h: 3 };
const BAR = { x: 150, y: 1088, w: 640, h: 54 };
const STAGE = { x: 470, y: 1425, r: 400, squash: 0.28 };
/** The least time the screen is up (ms), and how long it takes to fade into the app. */
const MIN_MS = 1000;
const FADE_MS = 420;
const VERSION = Constants.expoConfig?.version ?? '';
/**
 * The glows are soft, so they are drawn at a quarter of their size and shown 4x bigger: Android keeps a picture of every
 * drawing as big as its box, which would cost many MB at full size.
 */
const SOFT = 4;

/** Where the picture lies on the screen: it covers the screen, centred (cut at the sides of a tall phone). */
function place(W: number, H: number) {
  const s = Math.max(W / IMG.w, H / IMG.h);
  const ox = (W - IMG.w * s) / 2;
  const oy = (H - IMG.h * s) / 2;
  return { s, ox, oy, X: (x: number) => ox + x * s, Y: (y: number) => oy + y * s };
}

/** The sparks rising from the smoke: fixed places (the same every time), two speeds, each at its own point of the cycle. */
type Spark = { x: number; y: number; size: number; color: string; speed: number; offset: number; rise: number };
const SPARKS: Spark[] = (() => {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const palette = ['#FF3B3B', '#FFFFFF', '#FF7A7A', '#FF1A1A'];
  return Array.from({ length: 20 }, (_, i) => ({
    x: 0.04 + rnd() * 0.92,
    y: 0.56 + rnd() * 0.36,
    size: 1.6 + rnd() * 2.6,
    color: palette[i % palette.length],
    speed: rnd() < 0.5 ? 1 : 2,
    offset: rnd(),
    rise: 40 + rnd() * 110,
  }));
})();

/** A soft round (or, squashed, oval) light: `stops` are [offset, opacity] of `color` from the middle out. */
const Glow = memo(function Glow({
  id,
  cx,
  cy,
  r,
  color,
  stops,
  squash = 1,
  opacity,
}: {
  id: string;
  cx: number;
  cy: number;
  r: number;
  color: string;
  stops: [number, number][];
  squash?: number;
  opacity: Animated.Value | Animated.AnimatedInterpolation<number>;
}) {
  const q = r / SOFT;
  return (
    <Animated.View
      pointerEvents="none"
      style={{ position: 'absolute', left: cx - q, top: cy - q, width: 2 * q, height: 2 * q, opacity, transform: [{ scaleX: SOFT }, { scaleY: SOFT * squash }] }}
    >
      <Svg width={2 * q} height={2 * q}>
        <Defs>
          <RadialGradient id={id} cx={q} cy={q} r={q} gradientUnits="userSpaceOnUse">
            {stops.map(([o, a]) => (
              <Stop key={o} offset={o} stopColor={color} stopOpacity={a} />
            ))}
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={2 * q} height={2 * q} fill={`url(#${id})`} />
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

/** The loading screen over the app until it is ready; `onDone` once it has faded out. */
export default function BootScreen({ ready, fontsReady, onDone }: { ready: boolean; fontsReady: boolean; onDone: () => void }) {
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const p = place(W, H);
  const barW = BAR.w * p.s;
  const barH = BAR.h * p.s;
  const rim = Math.max(1.5, 4 * p.s);
  const innerW = barW - 2 * rim;
  const innerH = barH - 2 * rim;

  const enter = useRef(new Animated.Value(0)).current;
  // the words and the bar come in once the app's typeface is there, so they never show in the phone's own font first
  const words = useRef(new Animated.Value(fontsReady ? 1 : 0)).current;
  const exit = useRef(new Animated.Value(0)).current;
  const clock = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(0)).current;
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
      Animated.loop(
        Animated.sequence([
          Animated.timing(breathe, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(breathe, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ])
      ),
      Animated.loop(
        Animated.sequence([
          Animated.timing(shine, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.delay(600),
          Animated.timing(shine, { toValue: 0, duration: 0, useNativeDriver: true }),
        ])
      ),
    ];
    loops.forEach((l) => l.start());
    Animated.timing(enter, { toValue: 1, duration: 500, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    return () => loops.forEach((l) => l.stop());
  }, [breathe, clock, enter, shine]);

  useEffect(() => {
    if (fontsReady) Animated.timing(words, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [fontsReady, words]);

  // the bar: creeps on while the app starts, runs to 100 % once it is ready, then the screen fades out
  useEffect(() => {
    const started = Date.now();
    let v = 0;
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
      const target = done ? 100 : Math.max(v, creep);
      v += (target - v) * (done ? 0.14 : 0.2);
      if (done && v > 99.6) v = 100;
      bar.setValue(v / 100);
      const whole = Math.floor(v);
      if (whole !== shown) {
        shown = whole;
        setPct(whole);
      }
      if (v >= 100 && Date.now() - started >= MIN_MS) {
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
      picture: {
        opacity: enter,
        transform: [
          { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [1.05, 1] }) },
          { scale: exit.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) },
        ],
      },
      ring: Animated.multiply(enter, breathe.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.9] })),
      stage: Animated.multiply(enter, breathe.interpolate({ inputRange: [0, 1], outputRange: [0.85, 0.4] })),
      words: { opacity: Animated.multiply(enter, words) },
    }),
    [breathe, enter, exit, words]
  );
  const fill = useMemo(() => ({ width: innerW, transform: [{ translateX: bar.interpolate({ inputRange: [0, 1], outputRange: [-innerW, 0] }) }] }), [bar, innerW]);
  const gleam = useMemo(() => ({ transform: [{ translateX: shine.interpolate({ inputRange: [0, 1], outputRange: [-60, innerW] }) }] }), [shine, innerW]);

  const text = (family: string) => (fontsReady ? { fontFamily: family } : { fontWeight: '900' as const });
  const line = (from: number, to: number, toward: 'left' | 'right') => (
    <View
      style={[
        styles.line,
        { left: p.X(from), top: p.Y(LINES.y) - (LINES.h * p.s) / 2, width: (to - from) * p.s, height: Math.max(1.5, LINES.h * p.s), borderRadius: LINES.h * p.s },
      ]}
    >
      <LinearGradient
        colors={toward === 'right' ? ['rgba(255,40,40,0)', '#FF2A2A', '#FF6A6A'] : ['#FF6A6A', '#FF2A2A', 'rgba(255,40,40,0)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.root, looks.root]}
      pointerEvents={leaving ? 'none' : 'auto'}
      testID="boot-screen"
      accessibilityRole="progressbar"
      accessibilityLabel={`Loading NovaPlay ${pct}%`}
    >
      {/* the owner's picture, covering the screen */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, looks.picture]}>
        <Image source={BG} style={{ position: 'absolute', left: p.ox, top: p.oy, width: IMG.w * p.s, height: IMG.h * p.s }} resizeMode="cover" fadeDuration={0} />
        <Glow id="bootRing" cx={p.X(RING.x)} cy={p.Y(RING.y)} r={RING.r * p.s} color="#FF1E2E" stops={[[0, 0], [0.55, 0], [0.7, 0.42], [0.86, 0.14], [1, 0]]} opacity={looks.ring} />
        <Glow
          id="bootStage"
          cx={p.X(STAGE.x)}
          cy={p.Y(STAGE.y)}
          r={STAGE.r * p.s}
          squash={STAGE.squash}
          color="#FF2A2A"
          stops={[[0, 0.5], [0.45, 0.22], [1, 0]]}
          opacity={looks.stage}
        />
      </Animated.View>
      <Sparks W={W} H={H} clock={clock} opacity={enter} />

      {/* "Loading..." between its two red lines */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, looks.words]}>
        {line(LINES.left[0], LINES.left[1], 'right')}
        {line(LINES.right[0], LINES.right[1], 'left')}
        <Text
          style={[styles.label, text(fonts.black), { left: 0, right: 0, top: p.Y(LABEL.y) - LABEL.size * p.s * 0.68, fontSize: LABEL.size * p.s, lineHeight: LABEL.size * p.s * 1.3 }]}
          testID="boot-label"
        >
          {pct >= 100 ? 'Ready' : 'Loading...'}
        </Text>

        {/* the bar: a chrome rim, a dark track, the red fill with its gloss, bright tip and a passing shine */}
        <View style={[styles.barGlow, { left: p.X(BAR.x), top: p.Y(BAR.y), width: barW, height: barH, borderRadius: barH / 2 }]} testID="boot-bar">
          <LinearGradient colors={['#FFFFFF', '#8E8E8E', '#F2F2F2', '#4E4E4E']} locations={[0, 0.45, 0.6, 1]} style={[StyleSheet.absoluteFill, { borderRadius: barH / 2 }]} />
          <View style={{ position: 'absolute', left: rim, top: rim, width: innerW, height: innerH, borderRadius: innerH / 2, overflow: 'hidden' }}>
            <LinearGradient colors={['#1C1C1C', '#060606', '#141414']} style={StyleSheet.absoluteFill} />
            <Animated.View style={[{ position: 'absolute', left: 0, top: 0, height: innerH, borderRadius: innerH / 2, overflow: 'hidden' }, fill]}>
              <LinearGradient colors={['#FF6E6E', '#FF2222', '#E00000', '#8E0000']} locations={[0, 0.35, 0.72, 1]} style={StyleSheet.absoluteFill} />
              <LinearGradient
                colors={['rgba(255,255,255,0.55)', 'rgba(255,255,255,0.06)']}
                style={{ position: 'absolute', left: innerH * 0.3, right: innerH * 0.3, top: innerH * 0.1, height: innerH * 0.38, borderRadius: innerH * 0.2 }}
              />
              <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, width: 60 }, gleam]}>
                <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.45)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
              </Animated.View>
              <LinearGradient
                colors={['rgba(255,235,235,0)', 'rgba(255,235,235,0.95)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{ position: 'absolute', right: innerH * 0.18, top: innerH * 0.12, bottom: innerH * 0.12, width: innerH * 0.9, borderRadius: innerH * 0.3 }}
              />
            </Animated.View>
          </View>
        </View>
      </Animated.View>

      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 12 }, looks.words]}>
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
  line: { position: 'absolute', overflow: 'hidden', boxShadow: '0 0 6px rgba(255,40,40,0.9)' },
  label: {
    position: 'absolute',
    textAlign: 'center',
    color: '#FFFFFF',
    letterSpacing: 0.4,
    transform: [{ skewX: '-10deg' }],
    textShadowColor: 'rgba(255,255,255,0.35)',
    textShadowRadius: 6,
  },
  barGlow: { position: 'absolute', boxShadow: '0 0 14px rgba(255,36,36,0.55)' },
  foot: { textAlign: 'center', color: 'rgba(255,255,255,0.42)', fontSize: 10.5, letterSpacing: 0.4 },
});
