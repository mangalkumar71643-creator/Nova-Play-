import { LinearGradient } from 'expo-linear-gradient';
import React, { forwardRef, memo, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { Animated, Easing, Image, type ImageSourcePropType, StyleSheet, View } from 'react-native';

/*
 * What Limbo looks like: a rocket on its pad on the moon, under stars and planets. The engine lights, the rocket lifts off and the moon
 * falls away below; it bursts (lost) or shoots out of the picture in a shower of sparks (won); then the moon comes back with a new one.
 *
 * All pictures are made by scripts/art/limbo/b3d (rocket.py, moon.py: 3D; fire.py: fire and smoke worked out as flowing gas). Fire, smoke,
 * explosion and the turning rocket are films: all their pictures in one sheet, which moves behind a window in steps. Everything runs on
 * the native animation driver. Lengths are in units of a screen 412 wide, times `k`.
 */
const A = {
  space: require('../../../assets/limbo/space.webp'),
  stars: require('../../../assets/limbo/stars.webp'),
  streaks: require('../../../assets/limbo/streaks.webp'),
  ringed: require('../../../assets/limbo/ringed.webp'),
  red: require('../../../assets/limbo/red.webp'),
  moon: require('../../../assets/limbo/moon.webp'),
  lit: require('../../../assets/limbo/fire-lit.webp'),
  rocket: require('../../../assets/limbo/rocket.webp'),
  flight: require('../../../assets/limbo/flight.webp'),
  flame: require('../../../assets/limbo/flame.webp'),
  launch: require('../../../assets/limbo/launch.webp'),
  boom: require('../../../assets/limbo/boom.webp'),
  nose: require('../../../assets/limbo/bit-nose.webp'),
  fin: require('../../../assets/limbo/bit-fin.webp'),
  hull: require('../../../assets/limbo/bit-hull.webp'),
  glow: require('../../../assets/limbo/glow.webp'),
  rays: require('../../../assets/limbo/rays.webp'),
  spark: require('../../../assets/limbo/spark.webp'),
};

export interface SceneHandle {
  /** The engine lights (on a new rocket, if the last round is still to be seen). Resolves when it may lift off. */
  launch: (fast: boolean) => Promise<void>;
  /** Off it goes. */
  fly: (fast: boolean) => void;
  /** It bursts where it is. */
  burst: (fast: boolean) => void;
  /** It shoots away, with rays and sparks round the number. */
  away: (fast: boolean) => void;
  /** The engine goes out again, nothing has happened. */
  calm: () => void;
  /** The moon comes back with a new rocket, within `ms`. */
  home: (ms: number) => Promise<void>;
}

/** Where the pictures lie round the middle of the pad (units, y up). */
const ROCKET = { w: 170, h: 250, foot: 232 };
const MOON = { w: 792, h: 386, top: 236 };
const LIT = { x: -328, top: 114, w: 580.5, h: 264 };
const SMOKE = { w: 616, h: 262, floor: 200, size: 1.22 };
const FLAME = { w: 122, h: 256 };
const BOOM = 500;
const BEACON = { x: 122.5, y: 214 };
/** The films: pictures, columns, rows. */
const FILM = { flight: [20, 6, 4], flame: [12, 6, 2], launch: [15, 3, 5], boom: [20, 5, 4] } as const;
/** The flight: 8 pictures tip the rocket away from us, the other 12 are a quarter turn about its axis, which can repeat. */
const TIP = 8;
const TURNS = 4;
const FLIGHT = Array.from({ length: TIP + 12 * TURNS }, (_, i) => (i < TIP ? i : TIP + ((i - TIP) % 12)));
const FLIGHT_FPS = 14;
/** The next picture appears at once, not gradually. */
const SNAP = 0.000001;

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const many = (n: number, of: (u: number) => number) => {
  const inputRange = Array.from({ length: n + 1 }, (_, i) => i / n);
  return { inputRange, outputRange: inputRange.map(of), extrapolate: 'clamp' as const };
};

/** A window of w x h on a sheet; `v` counts the pictures (0 … n). */
const Film = memo(function Film({ src, kind, v, w, h, order }: { src: ImageSourcePropType; kind: keyof typeof FILM; v: Animated.Value; w: number; h: number; order?: number[] }) {
  const [n, cols, rows] = FILM[kind];
  const move = useMemo(() => {
    const list = order ?? Array.from({ length: n }, (_, i) => i);
    const inputRange: number[] = [];
    const x: number[] = [];
    const y: number[] = [];
    list.forEach((f, i) => {
      inputRange.push(i, i + 1 - SNAP);
      x.push(-(f % cols) * w, -(f % cols) * w);
      y.push(-Math.floor(f / cols) * h, -Math.floor(f / cols) * h);
    });
    return [{ translateX: v.interpolate({ inputRange, outputRange: x, extrapolate: 'clamp' }) }, { translateY: v.interpolate({ inputRange, outputRange: y, extrapolate: 'clamp' }) }];
  }, [cols, h, n, order, v, w]);
  return (
    <View style={{ width: w, height: h, overflow: 'hidden' }}>
      <Animated.Image source={src} style={{ width: cols * w, height: rows * h, transform: move }} resizeMode="stretch" fadeDuration={0} />
    </View>
  );
});

/** The pieces it bursts into: where they fly (units), how far they turn, how big they are. */
const BITS = [
  { src: A.nose, x: -34, y: -152, turn: -420, size: 104 },
  { src: A.hull, x: 104, y: -66, turn: 260, size: 98 },
  { src: A.fin, x: -148, y: -34, turn: 540, size: 92 },
  { src: A.fin, x: 142, y: 46, turn: -610, size: 84 },
  { src: A.fin, x: -86, y: 84, turn: 380, size: 74 },
  { src: A.nose, x: 62, y: 104, turn: 500, size: 44 },
];

/** The sparks of a win, as directions from the number: angle, distance, size, head start. */
const SPARKS = Array.from({ length: 22 }, (_, i) => ({ a: (i * 137.5 * Math.PI) / 180, far: 74 + ((i * 53) % 90), size: 15 + ((i * 29) % 19), at: ((i * 7) % 11) / 44 }));

const makeValues = () => ({
  /** 0 = the moon is there, 1 = it has dropped out of the picture. */
  lift: new Animated.Value(0),
  rise: new Animated.Value(0),
  gone: new Animated.Value(0),
  parked: new Animated.Value(1),
  aloft: new Animated.Value(0.011), // (not quite 0 at first: the browser gets the film ready)
  fire: new Animated.Value(0),
  lit: new Animated.Value(0),
  smoke: new Animated.Value(0),
  smokeOn: new Animated.Value(0.011),
  boom: new Animated.Value(0),
  boomOn: new Animated.Value(0.011),
  bits: new Animated.Value(1),
  flash: new Animated.Value(0),
  tremble: new Animated.Value(0),
  speed: new Animated.Value(0),
  turn: new Animated.Value(0),
  glory: new Animated.Value(0),
  sparkle: new Animated.Value(1),
  // round ones
  flame: new Animated.Value(0),
  rush: new Animated.Value(0),
  wobble: new Animated.Value(0),
  drift: new Animated.Value(0),
  blink: new Animated.Value(0),
  spin: new Animated.Value(0),
});
type Values = ReturnType<typeof makeValues>;
const ROUNDS: Partial<Record<keyof Values, [number, number]>> = { flame: [12, 470], rush: [1, 560], wobble: [1, 380], drift: [1, 70000], blink: [1, 1900], spin: [1, 24000] };

interface Props {
  width: number;
  /** From the top of the screen to the panel. */
  height: number;
  k: number;
  /** The middle of the pad. */
  ground: number;
  /** The middle of the number. */
  heart: number;
  top: number;
}

const LimboScene = memo(
  forwardRef<SceneHandle, Props>(function LimboScene({ width: W, height: H, k, ground, heart, top }, ref) {
    const v = useRef<Values | null>(null);
    const vals = (v.current ??= makeValues());
    const loops = useRef<Partial<Record<keyof Values, Animated.CompositeAnimation>>>({});
    const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
    const phase = useRef<'ready' | 'lit' | 'flying' | 'over'>('ready');
    const turn = useRef(0);
    const dead = useRef(false);

    const api = useMemo<SceneHandle & { start: () => void; stop: () => void }>(() => {
      const go = (name: keyof Values, toValue: number, duration: number, easing: (u: number) => number = Easing.linear) =>
        Animated.timing(vals[name], { toValue, duration, easing, useNativeDriver: true }).start();
      const put = (name: keyof Values, n: number) => {
        vals[name].stopAnimation();
        vals[name].setValue(n);
      };
      const loop = (name: keyof Values, on: boolean) => {
        loops.current[name]?.stop();
        delete loops.current[name];
        if (!on) return;
        const [toValue, duration] = ROUNDS[name]!;
        vals[name].setValue(0);
        const l = Animated.loop(Animated.timing(vals[name], { toValue, duration, easing: Easing.linear, useNativeDriver: true }));
        loops.current[name] = l;
        l.start();
      };
      const later = (ms: number, f: () => void) => {
        timers.current.push(setTimeout(f, ms));
      };
      const clear = () => {
        timers.current.forEach(clearTimeout);
        timers.current = [];
      };

      const home = async (ms: number) => {
        const mine = ++turn.current;
        clear();
        const onPad = phase.current !== 'flying' && phase.current !== 'over';
        put('aloft', 0);
        put('fire', 0);
        put('gone', 0);
        put('rise', 0);
        loop('flame', false);
        if (!onPad) vals.parked.setValue(1);
        go('lift', 0, ms, Easing.out(Easing.cubic));
        go('lit', 0, Math.min(ms, 160));
        go('speed', 0, ms);
        go('glory', 0, Math.min(ms, 260));
        go('tremble', 0, 120);
        go('smokeOn', 0, Math.min(ms, 200));
        go('boomOn', 0, Math.min(ms, 420));
        await wait(ms);
        if (turn.current !== mine) return;
        loop('rush', false);
        loop('wobble', false);
        loop('spin', false);
        phase.current = 'ready';
      };

      return {
        home,
        launch: async (fast) => {
          if (phase.current !== 'ready') await home(fast ? 90 : 230);
          if (dead.current) return;
          turn.current++;
          clear();
          phase.current = 'lit';
          put('lift', 0);
          put('parked', 1);
          put('smoke', 0);
          put('smokeOn', 1);
          go('smoke', FILM.launch[0], fast ? 620 : 1350);
          go('lit', 1, fast ? 70 : 190);
          loop('wobble', true);
          put('tremble', 0);
          go('tremble', 1, fast ? 80 : 260);
          await wait(fast ? 120 : 430);
        },
        fly: (fast) => {
          const ms = fast ? 330 : 860;
          phase.current = 'flying';
          put('rise', 0);
          put('gone', 0);
          put('turn', 0);
          put('aloft', 1);
          put('parked', 0);
          loop('flame', true);
          loop('rush', true);
          go('fire', 1, fast ? 130 : 340, Easing.out(Easing.quad));
          go('lift', 1, ms, Easing.in(Easing.quad));
          go('rise', 1, ms * 1.25, Easing.inOut(Easing.quad));
          go('turn', FLIGHT.length, (FLIGHT.length / FLIGHT_FPS) * 1000);
          go('speed', 1, ms);
          go('tremble', 0.28, ms);
        },
        burst: (fast) => {
          phase.current = 'over';
          put('bits', 0);
          put('boom', 0);
          put('boomOn', 1);
          put('flash', 0.5);
          go('aloft', 0, 70);
          go('parked', 0, 70);
          go('fire', 0, 60);
          go('boom', FILM.boom[0], fast ? 640 : 1080);
          go('bits', 1, fast ? 760 : 1250);
          go('flash', 0, 420, Easing.out(Easing.quad));
          put('tremble', 2.4);
          go('tremble', 0, fast ? 320 : 680, Easing.out(Easing.quad));
          go('speed', 0, 520);
          later(120, () => loop('flame', false));
        },
        away: (fast) => {
          const ms = fast ? 400 : 780;
          phase.current = 'over';
          go('gone', 1, ms, Easing.in(Easing.quad));
          put('sparkle', 0);
          go('sparkle', 1, fast ? 900 : 1700, Easing.out(Easing.quad));
          put('glory', 0);
          go('glory', 1, 200);
          loop('spin', true);
          go('tremble', 0, 300);
          later(ms, () => {
            put('aloft', 0);
            loop('flame', false);
            go('speed', 0, 600);
          });
        },
        calm: () => {
          turn.current++;
          clear();
          phase.current = 'ready';
          go('lit', 0, 260);
          go('tremble', 0, 200);
          later(220, () => loop('wobble', false));
        },
        start: () => {
          dead.current = false;
          loop('drift', true);
          loop('blink', true);
          later(1500, () => {
            if (phase.current !== 'ready') return;
            put('aloft', 0);
            put('boomOn', 0);
            put('smokeOn', 0);
          });
        },
        stop: () => {
          dead.current = true;
          turn.current++;
          clear();
          Object.values(loops.current).forEach((l) => l?.stop());
          loops.current = {};
        },
      };
    }, [vals]);

    useImperativeHandle(ref, () => api, [api]);
    useEffect(() => {
      api.start();
      return api.stop;
    }, [api]);

    const u = (n: number) => n * k;
    const cx = W / 2;
    const wide = Math.max(1, W / 412);
    const sheetH = 640 * wide;

    const move = useMemo(() => {
      const s = (n: number) => n * k;
      const drop = H - ground + s(MOON.top + 14);
      const wobbleX = vals.wobble.interpolate({ inputRange: [0, 0.14, 0.3, 0.44, 0.6, 0.76, 0.9, 1], outputRange: [0, 2.6, -2.2, 1.6, -2.8, 2, -1.4, 0] });
      const wobbleY = vals.wobble.interpolate({ inputRange: [0, 0.2, 0.36, 0.52, 0.68, 0.84, 1], outputRange: [0, -1.8, 1.9, -1.2, 2.1, -1.6, 0] });
      // It climbs a little faster than the camera at first, then the two go together.
      const rise = vals.rise.interpolate(many(16, (q) => -s(36 * q + 44 * Math.sin(Math.PI * q) ** 2)));
      const gone = vals.gone.interpolate({ inputRange: [0, 1], outputRange: [0, -(H + s(120))] });
      return {
        shake: [{ translateX: Animated.multiply(vals.tremble, wobbleX) }, { translateY: Animated.multiply(vals.tremble, wobbleY) }],
        ground: [{ translateY: vals.lift.interpolate({ inputRange: [0, 1], outputRange: [0, drop] }) }],
        planets: [{ translateY: vals.lift.interpolate({ inputRange: [0, 1], outputRange: [0, s(64)] }) }, { translateY: vals.drift.interpolate(many(24, (q) => 5 * Math.sin(q * 2 * Math.PI * 7))) }],
        far: [{ translateY: vals.lift.interpolate({ inputRange: [0, 1], outputRange: [0, s(34)] }) }],
        stars: [{ translateY: vals.drift.interpolate({ inputRange: [0, 1], outputRange: [-640 * Math.max(1, W / 412), 0] }) }],
        rush: [{ translateY: vals.rush.interpolate({ inputRange: [0, 1], outputRange: [-640 * Math.max(1, W / 412), 0] }) }],
        ship: [{ translateY: Animated.add(rise, gone) }],
        boom: [{ translateY: rise }, { scale: vals.boom.interpolate({ inputRange: [0, FILM.boom[0]], outputRange: [0.86, 1.16] }) }],
        flame: [{ translateY: s(FLAME.h / 2) }, { scaleY: vals.fire.interpolate({ inputRange: [0, 1], outputRange: [0.12, 1] }) }, { translateY: -s(FLAME.h / 2) }],
        smoke: [{ scale: vals.smoke.interpolate({ inputRange: [0, FILM.launch[0]], outputRange: [0.92, 1.2] }) }],
        spin: [{ rotate: vals.spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }, { scale: vals.glory.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }],
      };
    }, [H, W, ground, k, vals]);

    const starFade = useMemo(() => vals.speed.interpolate({ inputRange: [0, 1], outputRange: [1, 0.3] }), [vals]);
    const blink = useMemo(() => vals.blink.interpolate({ inputRange: [0, 0.08, 0.3, 0.45, 1], outputRange: [0.15, 1, 0.9, 0.15, 0.15] }), [vals]);
    const mirrored = cx > u(MOON.w / 2);
    const rays = Math.min(W * 1.25, 560);

    return (
      <View style={[styles.fill, { height: H }]} pointerEvents="none">
        <Image source={A.space} style={styles.sky} resizeMode="cover" fadeDuration={0} />
        <Animated.View style={[styles.fill, { transform: move.shake }]}>
          <Animated.View style={[styles.fill, { height: sheetH * 2, opacity: starFade, transform: move.stars }]}>
            <Image source={A.stars} style={{ width: W, height: sheetH }} resizeMode="stretch" fadeDuration={0} />
            <Image source={A.stars} style={{ width: W, height: sheetH }} resizeMode="stretch" fadeDuration={0} />
          </Animated.View>
          <Animated.View style={[styles.fill, { height: sheetH * 2, opacity: vals.speed, transform: move.rush }]}>
            <Image source={A.streaks} style={{ width: W, height: sheetH }} resizeMode="stretch" fadeDuration={0} />
            <Image source={A.streaks} style={{ width: W, height: sheetH }} resizeMode="stretch" fadeDuration={0} />
          </Animated.View>

          <Animated.Image
            source={A.red}
            style={{ position: 'absolute', left: cx + Math.min(W * 0.3, 150), top: top + (ground - top) * 0.1, width: 22 + u(30), height: 22 + u(30), transform: move.far }}
            resizeMode="stretch"
            fadeDuration={0}
          />
          <Animated.Image
            source={A.ringed}
            style={{ position: 'absolute', left: cx - Math.min(W * 0.67, 300), top: top + (ground - top) * 0.3, width: u(186) + 20, height: (u(186) + 20) * 0.5945, transform: move.planets }}
            resizeMode="stretch"
            fadeDuration={0}
          />

          {/* rays round the number after a win */}
          <Animated.View style={{ position: 'absolute', left: cx - rays / 2, top: heart - rays / 2, width: rays, height: rays, opacity: Animated.multiply(vals.glory, 0.85), transform: move.spin }}>
            <Image source={A.rays} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
          </Animated.View>

          {/* the moon with the pad, and its rocket while it stands there */}
          <Animated.View style={[styles.fill, { transform: move.ground }]}>
            {mirrored ? (
              <>
                <Image
                  source={A.moon}
                  style={{ position: 'absolute', left: cx - u(MOON.w * 1.5) + 1, top: ground - u(MOON.top), width: u(MOON.w), height: u(MOON.h), transform: [{ scaleX: -1 }] }}
                  resizeMode="stretch"
                  fadeDuration={0}
                />
                <Image
                  source={A.moon}
                  style={{ position: 'absolute', left: cx + u(MOON.w / 2) - 1, top: ground - u(MOON.top), width: u(MOON.w), height: u(MOON.h), transform: [{ scaleX: -1 }] }}
                  resizeMode="stretch"
                  fadeDuration={0}
                />
              </>
            ) : null}
            <Image source={A.moon} style={{ position: 'absolute', left: cx - u(MOON.w / 2), top: ground - u(MOON.top), width: u(MOON.w), height: u(MOON.h) }} resizeMode="stretch" fadeDuration={0} />
            <Animated.Image
              source={A.lit}
              style={{ position: 'absolute', left: cx + u(LIT.x), top: ground - u(LIT.top), width: u(LIT.w), height: u(LIT.h), opacity: vals.lit }}
              resizeMode="stretch"
              fadeDuration={0}
            />
            <Animated.View style={{ position: 'absolute', left: cx + u(BEACON.x) - 13, top: ground - u(BEACON.y) - 13, width: 26, height: 26, opacity: blink }}>
              <Image source={A.glow} tintColor="#FF4A5E" style={styles.fill} resizeMode="stretch" fadeDuration={0} />
            </Animated.View>
            <Animated.Image
              source={A.rocket}
              style={{ position: 'absolute', left: cx - u(ROCKET.w / 2), top: ground - u(ROCKET.foot), width: u(ROCKET.w), height: u(ROCKET.h), opacity: vals.parked }}
              resizeMode="stretch"
              fadeDuration={0}
            />
          </Animated.View>

          {/* the rocket in the air */}
          <Animated.View style={{ position: 'absolute', left: cx - u(ROCKET.w / 2), top: ground - u(ROCKET.foot), width: u(ROCKET.w), height: u(ROCKET.h), opacity: vals.aloft, transform: move.ship }}>
            <Animated.View style={{ position: 'absolute', left: u(ROCKET.w / 2 - 110), top: u(ROCKET.foot - 122), width: u(220), height: u(220), opacity: Animated.multiply(vals.fire, 0.62) }}>
              <Image source={A.glow} tintColor="#FF8A2B" style={styles.fill} resizeMode="stretch" fadeDuration={0} />
            </Animated.View>
            <Film src={A.flight} kind="flight" v={vals.turn} w={u(ROCKET.w)} h={u(ROCKET.h)} order={FLIGHT} />
            <Animated.View style={{ position: 'absolute', left: u((ROCKET.w - FLAME.w) / 2), top: u(ROCKET.foot - 31), opacity: vals.fire, transform: move.flame }}>
              <Film src={A.flame} kind="flame" v={vals.flame} w={u(FLAME.w)} h={u(FLAME.h)} />
            </Animated.View>
          </Animated.View>

          {/* fire and smoke on the pad stay with the moon */}
          <Animated.View style={[styles.fill, { opacity: vals.smokeOn, transform: move.ground }]}>
            <Animated.View style={{ position: 'absolute', left: cx - u((SMOKE.w * SMOKE.size) / 2), top: ground - u(SMOKE.floor * SMOKE.size), transform: move.smoke }}>
              <Film src={A.launch} kind="launch" v={vals.smoke} w={u(SMOKE.w * SMOKE.size)} h={u(SMOKE.h * SMOKE.size)} />
            </Animated.View>
          </Animated.View>

          {/* it bursts */}
          <Animated.View style={{ position: 'absolute', left: cx - u(BOOM / 2), top: ground - u(106) - u(BOOM / 2), width: u(BOOM), height: u(BOOM), opacity: vals.boomOn, transform: move.boom }}>
            {BITS.map((b, i) => (
              <Bit key={i} v={vals.bits} k={k} {...b} />
            ))}
            <Film src={A.boom} kind="boom" v={vals.boom} w={u(BOOM)} h={u(BOOM)} />
          </Animated.View>

          {SPARKS.map((s, i) => (
            <Spark key={i} v={vals.sparkle} x={cx} y={heart} {...s} />
          ))}
        </Animated.View>

        <LinearGradient colors={['rgba(6,12,34,0)', 'rgba(7,14,40,0.5)', '#081132']} locations={[0, 0.55, 0.92]} style={styles.foot} />
        <Animated.View style={[styles.sky, { backgroundColor: '#FF7A2E', opacity: vals.flash }]} />
      </View>
    );
  }),
);

const Bit = memo(function Bit({ v, k, src, x, y, turn, size }: { v: Animated.Value; k: number } & (typeof BITS)[number]) {
  const style = useMemo(
    () => ({
      opacity: v.interpolate({ inputRange: [0, 0.04, 0.7, 1], outputRange: [0, 1, 1, 0] }),
      transform: [
        { translateX: v.interpolate(many(10, (q) => x * k * (1 - (1 - q) ** 2) * 1.15)) },
        { translateY: v.interpolate(many(10, (q) => k * (y * (1 - (1 - q) ** 2) * 1.15 + 130 * q * q))) },
        { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${turn}deg`] }) },
      ],
    }),
    [k, turn, v, x, y],
  );
  return (
    <Animated.Image
      source={src}
      style={[{ position: 'absolute', left: ((BOOM - size) / 2) * k, top: ((BOOM - size) / 2) * k, width: size * k, height: size * k }, style]}
      resizeMode="stretch"
      fadeDuration={0}
    />
  );
});

const Spark = memo(function Spark({ v, x, y, a, far, size, at }: { v: Animated.Value; x: number; y: number } & (typeof SPARKS)[number]) {
  const style = useMemo(() => {
    const own = (q: number) => Math.min(1, Math.max(0, (q - at) / (1 - at)));
    return {
      opacity: v.interpolate(many(20, (q) => (own(q) <= 0 || own(q) >= 1 ? 0 : Math.min(1, own(q) * 7) * (1 - own(q)) ** 0.7 * (0.66 + 0.34 * Math.cos(own(q) * 34 + a))))),
      transform: [
        { translateX: v.interpolate(many(12, (q) => Math.cos(a) * far * 1.25 * own(q) ** 0.6)) },
        { translateY: v.interpolate(many(12, (q) => Math.sin(a) * far * 0.8 * own(q) ** 0.6 + 46 * own(q) ** 2)) },
        { scale: v.interpolate(many(12, (q) => 0.35 + 0.9 * Math.sin(Math.PI * Math.min(1, own(q) * 1.05)))) },
      ],
    };
  }, [a, at, far, v]);
  return <Animated.Image source={A.spark} style={[{ position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size }, style]} resizeMode="stretch" fadeDuration={0} />;
});

const styles = StyleSheet.create({
  fill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, width: '100%', height: '100%' },
  sky: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, width: '100%', height: '100%' },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 84 },
});

export default LimboScene;
