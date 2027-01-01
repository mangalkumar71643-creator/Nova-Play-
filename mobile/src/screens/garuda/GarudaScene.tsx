import { useFocusEffect } from '@react-navigation/native';
import React, { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { Image, ImageSourcePropType, Pressable, StyleSheet, View } from 'react-native';
import { Mover, Track, useClocks } from '../../components/motion/Motion';
import { EYES, GarudaPart, HERO_H, HERO_W, PARTS, PIVOT_L, PIVOT_R, RINGS, SPARKS } from './garudaParts';

/*
 * The top of Garuda Gold: a temple at dusk with the golden Garuda, alive.
 *
 * The owner's picture of the Garuda is parted (scripts/art/garuda/garuda_layers.py) into the body, the head and two wings; each wing is
 * cut into rings round its shoulder that all turn about the shoulder, the outer ones further and a little later than the inner ones, so
 * the wing bends like a real one. He breathes, looks about, his eyes burn and his jewels flash; embers rise, the leaves sway.
 *
 * Every movement is a table on one of a few clocks (components/motion), so nothing runs in JavaScript while he moves and the reels below
 * stay smooth. The screen calls beat() (a beat of the wings when a spin starts, two great ones for a big win) and rage() (the eyes and
 * the light behind him flare up).
 */

export type GarudaHandle = {
  /** One beat of the wings; `great` = two strong beats (a big win). */
  beat: (great?: boolean) => void;
  /** The light behind him and his eyes flare up (true) or calm down (false). */
  rage: (on: boolean) => void;
};

const A = {
  scene: require('../../../assets/garuda/scene.webp'),
  leafL: require('../../../assets/garuda/leaf-l.webp'),
  leafR: require('../../../assets/garuda/leaf-r.webp'),
  halo: require('../../../assets/garuda/halo.webp'),
  rays: require('../../../assets/garuda/rays.webp'),
  eye: require('../../../assets/garuda/eye.webp'),
  spark: require('../../../assets/garuda/spark.webp'),
  ember: require('../../../assets/garuda/ember.webp'),
};
/** The scene's picture and the leaves, in units of the 412-wide machine; the sky's colour goes on above the picture. */
const SCENE = { w: 412, h: 400 };
const LEAF = { w: 150, h: 130 };
export const SKY = '#17163F';

/** The round clocks: his breath and the idle swing of the wings; looks, eyes and jewels; the embers; the rays behind him. */
const ROUNDS = { idle: 4200, slow: 8400, air: 21000, turn: 90000 };
const grid = (from: number, to: number, n: number) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
const ROUND = grid(0, 1, 24);
const FINE = grid(0, 1, 60);
const ENDS = [0, 1];
const sin = (turns: number) => Math.sin(2 * Math.PI * turns);

/** The idle swing at phase t (0..1, round and round): about -1 low .. 1 high, the way down a little quicker than the way up. */
const swing = (t: number) => sin(t) + 0.16 * Math.sin(4 * Math.PI * t + 0.5);

/** One beat of the wings at u (0..1): up to gather, hard down, a small rebound, rest. In degrees at the shoulder. */
const BEAT: [number, number][] = [
  [0, 0],
  [0.2, 7],
  [0.28, 7.6],
  [0.5, -11],
  [0.58, -10],
  [0.76, 3],
  [0.9, 0],
  [1, 0],
];
function beatAt(u: number): number {
  if (u <= 0 || u >= 1) return 0;
  const i = BEAT.findIndex(([x]) => x >= u);
  const [x0, y0] = BEAT[i - 1];
  const [x1, y1] = BEAT[i];
  return y0 + (y1 - y0) * (0.5 - 0.5 * Math.cos((Math.PI * (u - x0)) / (x1 - x0)));
}
/** The beat's clock: 0..1 one beat, 1..3 two great beats (1.45 x as far). `lag` = how much later the tips come. */
const BEATS = [...grid(0, 1, 24), ...grid(1, 3, 48).slice(1)];
const beatClock = (v: number, lag: number) => (v <= 1 ? beatAt(v / 0.9 - lag) : 1.45 * (beatAt((v - 1) / 0.95 - lag) + beatAt((v - 2) / 0.95 - lag)));

// ---- what every part does (the ones that need no measure in pixels) ----
/** The rings of a wing: r = 0 at the shoulder .. 1 at the tips. */
const WING = RINGS.map((r) => {
  const side = (s: 1 | -1): Track[] => [
    { clock: 'idle', at: ROUND, rotate: (t) => s * (1.3 + 2.5 * r) * swing(t - 0.17 * r) },
    { clock: 'beat', at: BEATS, rotate: (v) => s * (0.82 + 0.44 * r) * beatClock(v, 0.05 * r) },
  ];
  return { l: side(1), r: side(-1) };
});
/** A wing that comes forward looks shorter. */
const FOLD: Track[] = [
  { clock: 'idle', at: ROUND, scaleX: (t) => 0.985 + 0.015 * swing(t + 0.12) },
  { clock: 'beat', at: BEATS, scaleX: (v) => 1 + 0.012 * Math.min(0, beatClock(v, 0.03)) },
];
const RAYS: Track[] = [
  { clock: 'fury', at: ENDS, opacity: (f) => 0.28 + 0.62 * f },
  { clock: 'turn', at: ENDS, rotate: (t) => 360 * t },
];
const HALO: Track[] = [
  { clock: 'fury', at: ENDS, opacity: (f) => 0.58 + 0.42 * f, scale: (f) => 1 + 0.16 * f },
  { clock: 'idle', at: ROUND, opacity: (t) => 0.89 + 0.11 * sin(t + 0.1), scale: (t) => 1 + 0.03 * sin(t + 0.1) },
];
const EYE: Track[] = [
  { clock: 'fury', at: ENDS, opacity: (f) => 0.64 + 0.36 * f, scale: (f) => 1 + 0.32 * f },
  { clock: 'slow', at: FINE, opacity: (t) => 0.78 + 0.13 * sin(5 * t) + 0.09 * sin(3 * t + 0.3), scale: (t) => 0.92 + 0.08 * sin(4 * t + 0.16) },
];
const JEWELS = SPARKS.map(([, , big, at]): Track[] => {
  const near = (t: number) => Math.max(0, 1 - Math.abs(((t - at + 1.5) % 1) - 0.5) / 0.07);
  return [{ clock: 'slow', at: FINE, opacity: near, scale: (t) => big * (0.35 + 0.65 * near(t)), rotate: (t) => 40 * (t - at) }];
});
/** A leafy branch in an upper corner: it sways, and a beat of the wings stirs it. */
const branch = (s: 1 | -1, d: number): Track[] => [
  { clock: 'slow', at: ROUND, rotate: (t) => s * (1.1 * sin(t + d) + 0.5 * sin(2 * t + d * 2)) },
  { clock: 'beat', at: BEATS, rotate: (v) => s * -0.3 * beatClock(v, 0.22) },
];
const LEAVES = { l: branch(-1, 0.1), r: branch(1, 0.55) };
/** The embers: where across (0..1), rounds in one round of the air, when, size, how far it drifts, how high it gets. */
const EMBERS = Array.from({ length: 14 }, (_, i) => ({
  x: ((i * 37 + 11) % 100) / 100,
  times: 2 + (i % 3),
  ahead: ((i * 61) % 100) / 100,
  size: 5 + ((i * 5) % 4) * 2.2,
  drift: 10 + ((i * 7) % 5) * 5,
  rise: 0.55 + ((i * 3) % 5) * 0.1,
}));

interface Props {
  /** Pixels per unit of the machine. */
  k: number;
  /** The scene's height in units: from the top of the screen to the name plate. */
  height: number;
  /** How large the Garuda stands (1 = his wings span 370 of the 412 units). */
  size: number;
}

const GarudaScene = forwardRef(function GarudaScene({ k, height, size }: Props, ref: React.Ref<GarudaHandle>) {
  const clocks = useClocks(ROUNDS);
  const beatEnds = useRef(0);

  // All moves while the screen is in front, and rests under another page.
  useFocusEffect(
    useCallback(() => {
      clocks.start();
      return () => clocks.stop();
    }, [clocks])
  );

  // His parts are shown together, once all of them are there (they would appear feather by feather otherwise).
  const waiting = useRef(PARTS.length);
  const show = useCallback(() => {
    if (waiting.current < 0) return;
    waiting.current = -1;
    clocks.level('shown', 1, 260);
  }, [clocks]);
  const loaded = useCallback(() => {
    if (waiting.current > 0 && --waiting.current === 0) show();
  }, [show]);
  useEffect(() => {
    const t = setTimeout(show, 1600);
    return () => clearTimeout(t);
  }, [show]);

  const beat = useCallback(
    (great?: boolean) => {
      const now = Date.now();
      // a beat in progress goes on (quick spins would cut it off); only a great one may break in
      if (now < beatEnds.current && !great) return;
      const ms = great ? 2200 : 1250;
      beatEnds.current = now + ms;
      clocks.run('beat', great ? 1 : 0, great ? 3 : 1, ms);
    },
    [clocks]
  );
  useImperativeHandle(ref, () => ({ beat, rage: (on) => clocks.level('fury', on ? 1 : 0, on ? 220 : 900) }), [beat, clocks]);

  // ---- what needs the measure of the screen ----
  const q = k * size;
  const figure = useMemo<Track[]>(
    () => [
      { clock: 'shown', at: ENDS, opacity: (v) => v },
      { clock: 'idle', at: ROUND, y: (t) => 0.9 * q * sin(t + 0.42), scale: (t) => 1 + 0.0045 * sin(t + 0.08) },
      { clock: 'beat', at: BEATS, y: (v) => 0.5 * q * beatClock(v, 0.04) },
    ],
    [q]
  );
  const head = useMemo<Track[]>(
    () => [
      { clock: 'slow', at: ROUND, rotate: (t) => 1.15 * sin(t) + 0.45 * Math.sin(6 * Math.PI * t + 1), y: (t) => 0.5 * q * Math.sin(4 * Math.PI * t + 0.7) },
      { clock: 'beat', at: BEATS, rotate: (v) => 0.16 * beatClock(v, 0.08) },
    ],
    [q]
  );
  const embers = useMemo(
    () =>
      EMBERS.map((e): Track[] => [
        {
          clock: 'air',
          times: e.times,
          ahead: e.ahead,
          at: ROUND,
          opacity: (t) => Math.min(1, t * 7) * Math.min(1, (1 - t) * 2.2) * (0.72 + 0.28 * sin(5 * t)),
          x: (t) => e.drift * k * sin(0.9 * t + e.ahead),
          y: (t) => -t * e.rise * height * k,
          scale: (t) => 1 - 0.55 * t,
        },
      ]),
    [height, k]
  );

  /** Where a part of his sits, and its picture. */
  const place = (p: GarudaPart) => ({ left: p.x * q, top: p.y * q, width: p.w * q, height: p.h * q });
  const whole = { left: 0, top: 0, width: HERO_W * q, height: HERO_H * q };
  const round = (s: number, x: number, y: number) => ({ left: (x - s / 2) * q, top: (y - s / 2) * q, width: s * q, height: s * q });
  const part = (name: string) => PARTS.find((p) => p.name === name)!;
  const body = part('body');
  const face = part('head');
  const foot = height + 3; // his picture goes on a little behind the name plate
  return (
    <View style={{ width: SCENE.w * k, height: height * k, overflow: 'hidden' }}>
      <Image source={A.scene} fadeDuration={0} style={{ position: 'absolute', left: 0, top: (height + 2 - SCENE.h) * k, width: SCENE.w * k, height: SCENE.h * k }} />

      <View style={{ position: 'absolute', left: 206 * k - 200.5 * q, top: foot * k - HERO_H * q, width: HERO_W * q, height: HERO_H * q }} pointerEvents="none">
        <Mover clocks={clocks} tracks={RAYS} box={round(430, 200.5, 120)}>
          <Pic source={A.rays} />
        </Mover>
        <Mover clocks={clocks} tracks={HALO} box={round(350, 200.5, 132)}>
          <Pic source={A.halo} />
        </Mover>
        <Mover clocks={clocks} tracks={figure} box={whole} origin={[whole.width / 2, whole.height]}>
          {(['l', 'r'] as const).map((side) => {
            const [px, py] = side === 'l' ? PIVOT_L : PIVOT_R;
            return (
              <Mover key={side} clocks={clocks} tracks={FOLD} box={whole} origin={[px * q, py * q]}>
                {PARTS.filter((p) => p.wing === side).map((p) => (
                  <Mover key={p.ring} clocks={clocks} tracks={WING[p.ring][side]} box={place(p)} origin={[(px - p.x) * q, (py - p.y) * q]}>
                    <Pic source={p.img} onLoad={loaded} />
                  </Mover>
                ))}
              </Mover>
            );
          })}
          <View style={[styles.part, place(body)]} testID="gg-garuda">
            <Pic source={body.img} onLoad={loaded} />
          </View>
          <Mover clocks={clocks} tracks={head} box={place(face)} origin={[(face.w / 2) * q, face.h * 0.94 * q]}>
            <Pic source={face.img} onLoad={loaded} />
            {EYES.map(([x, y], i) => (
              <Mover key={i} clocks={clocks} tracks={EYE} box={round(26, x - face.x, y - face.y)}>
                <Pic source={A.eye} />
              </Mover>
            ))}
          </Mover>
          {SPARKS.map(([x, y], i) => (
            <Mover key={i} clocks={clocks} tracks={JEWELS[i]} box={round(24, x, y)}>
              <Pic source={A.spark} />
            </Mover>
          ))}
        </Mover>
      </View>

      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {EMBERS.map((e, i) => (
          <Mover key={i} clocks={clocks} tracks={embers[i]} box={{ left: e.x * 400 * k, top: (height - 6) * k, width: e.size * k, height: e.size * k }}>
            <Pic source={A.ember} />
          </Mover>
        ))}
        <Mover clocks={clocks} tracks={LEAVES.l} box={{ left: 0, top: 0, width: LEAF.w * k, height: LEAF.h * k }} origin={[0, 0]}>
          <Pic source={A.leafL} />
        </Mover>
        <Mover clocks={clocks} tracks={LEAVES.r} box={{ left: (SCENE.w - LEAF.w) * k, top: 0, width: LEAF.w * k, height: LEAF.h * k }} origin={[LEAF.w * k, 0]}>
          <Pic source={A.leafR} />
        </Mover>
      </View>

      {/* touch him and he beats his wings */}
      <Pressable onPress={() => beat()} style={{ position: 'absolute', left: 130 * k, top: Math.max(0, height - 220) * k, width: 152 * k, height: Math.min(height, 190) * k }} accessibilityLabel="Garuda" />
    </View>
  );
});

export default memo(GarudaScene);

/** A picture that fills its box. */
function Pic({ source, onLoad }: { source: ImageSourcePropType; onLoad?: () => void }) {
  return <Image source={source} onLoad={onLoad} style={styles.fill} resizeMode="stretch" fadeDuration={0} />;
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  part: { position: 'absolute' },
});
