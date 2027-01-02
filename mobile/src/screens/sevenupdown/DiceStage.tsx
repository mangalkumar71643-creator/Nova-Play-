import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, type ImageSourcePropType, Platform, StyleSheet, View } from 'react-native';
import { ART, STILL, THROWS, TUMBLE } from './art';
import { FPS, LAND, LOOP } from './moves';

/** Places of the pictures in units round the middle of the cloth in the dome (x to the right, y down), as they were rendered. */
const TABLE = { x: -330, y: -330, w: 660, h: 520 };
const DOME = { x: -130, y: -152, w: 260, h: 260 };
const SHADE = { x: -92, y: -62, w: 184, h: 120 };
/** The window that flies with a die. */
const CELL = 92;
/** A film stays on a picture for its whole time and jumps to the next one in this last bit. */
const SNAP = 0.001;
/** Not quite gone: the phone keeps the picture ready, so nothing flashes when it is needed. */
const GONE = 0.011;
/** With the result known, this long is waited for its pictures (a broken connection) before the dice are simply shown lying there. */
const PATIENCE_MS = 2600;

export type Pair = [number, number];
type Way = { x: number[]; y: number[] };

const spot = (b: { x: number; y: number; w: number; h: number }, k: number) => ({ position: 'absolute' as const, left: b.x * k, top: b.y * k, width: b.w * k, height: b.h * k });

/** A sheet of pictures shown one after another: v = 0, 1, 2 … is the picture. */
const Film = memo(function Film({ src, n, cols, v, w, h, onLoad }: { src: ImageSourcePropType; n: number; cols: number; v: Animated.Value; w: number; h: number; onLoad?: () => void }) {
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
      <Animated.Image source={src} style={{ width: cols * w, height: Math.ceil(n / cols) * h, transform: move }} resizeMode="stretch" fadeDuration={0} onLoad={onLoad} />
    </View>
  );
});

/** A die on its way: its window follows the path smoothly while the film in it turns the die. */
const Flyer = memo(function Flyer({ src, way, n, cols, v, k, onLoad }: { src: ImageSourcePropType; way: Way; n: number; cols: number; v: Animated.Value; k: number; onLoad?: () => void }) {
  const s = CELL * k;
  const move = useMemo(() => {
    const inputRange = way.x.map((_, i) => i);
    const go = (q: number[]) => v.interpolate({ inputRange, outputRange: q.map((p) => p * k - s / 2), extrapolate: 'clamp' });
    return [{ translateX: go(way.x) }, { translateY: go(way.y) }];
  }, [k, s, v, way]);
  return (
    <Animated.View style={[styles.flyer, { transform: move }]}>
      <Film src={src} n={n} cols={cols} v={v} w={s} h={s} onLoad={onLoad} />
    </Animated.View>
  );
});

const END = [0, 1].map((i) => ({ x: LAND.way[i].x[LAND.n], y: LAND.way[i].y[LAND.n] }));

/** The dice lying still; all numbers are there, so a change shows at once. */
const Lying = memo(function Lying({ face, k }: { face: Pair | null; k: number }) {
  const s = CELL * k;
  return (
    <>
      <Image source={ART.shadeRest} style={[spot(SHADE, k), { opacity: face ? 1 : 0 }]} resizeMode="stretch" fadeDuration={0} />
      {[0, 1].map((i) =>
        [1, 2, 3, 4, 5, 6].map((n) => (
          <Image
            key={`${i}${n}`}
            source={STILL[i][n]}
            style={{ position: 'absolute', left: END[i].x * k - s / 2, top: END[i].y * k - s / 2, width: s, height: s, opacity: face?.[i] === n ? 1 : 0 }}
            resizeMode="stretch"
            fadeDuration={0}
          />
        )),
      )}
    </>
  );
});

/** On the web the films are fetched when they are first needed; asking for them early keeps the last throw from waiting. */
function fetchEarly() {
  if (Platform.OS !== 'web') return;
  for (const t of THROWS) {
    for (const src of Object.values(t)) {
      const uri = typeof src === 'string' ? src : ((src as { uri?: string; default?: string }).uri ?? (src as { default?: string }).default);
      if (uri) new (window as unknown as { Image: new () => { src: string } }).Image().src = uri;
    }
  }
}

/**
 * The table with the glass dome and the two dice in it.
 *
 * While `rolling`, the shaking table throws the dice up again and again. As soon as `result` is known (and its pictures are there), the
 * next throw is the last one: both dice drop, bounce, roll and lie still with the result on top, and `onLanded` is called.
 */
export const DiceStage = memo(function DiceStage({
  cx,
  cy,
  k,
  width,
  rolling,
  result,
  lying,
  onAgain,
  onHeard,
  onLanded,
}: {
  /** The middle of the cloth in the dome, and points a unit. */
  cx: number;
  cy: number;
  k: number;
  /** The width the table has to cover. */
  width: number;
  rolling: boolean;
  result: Pair | null;
  /** What the dice show before the roll (null: not known yet). */
  lying: Pair | null;
  /** The dice are thrown up once more because the result is late. */
  onAgain: () => void;
  onHeard: () => void;
  onLanded: () => void;
}) {
  const tumble = useRef(new Animated.Value(0)).current;
  const fall = useRef(new Animated.Value(0)).current;
  const seenLying = useRef(new Animated.Value(1)).current;
  const seenTumble = useRef(new Animated.Value(GONE)).current;
  const seenFall = useRef(new Animated.Value(GONE)).current;
  const jolt = useRef(new Animated.Value(0)).current;

  const now = useRef({ result, onAgain, onHeard, onLanded, knownAt: 0 });
  if (result && !now.current.result) now.current.knownAt = Date.now();
  now.current = { ...now.current, result, onAgain, onHeard, onLanded };

  // The pictures of the last throw are only taken out when their number is known.
  const [throwOf, setThrowOf] = useState<Pair | null>(null);
  const got = useRef<(number | null)[]>([null, null]);
  useEffect(() => {
    if (!result) return;
    setThrowOf((t) => (t && t[0] === result[0] && t[1] === result[1] ? t : [result[0], result[1]]));
  }, [result]);
  const loaded = useMemo(() => [0, 1].map((i) => () => (got.current[i] = throwOf?.[i] ?? null)), [throwOf]);

  useEffect(() => {
    const id = setTimeout(fetchEarly, 2500);
    return () => clearTimeout(id);
  }, []);

  const thump = useCallback(() => {
    jolt.setValue(0);
    Animated.timing(jolt, { toValue: 1, duration: 190, easing: Easing.linear, useNativeDriver: true }).start();
  }, [jolt]);

  useEffect(() => {
    if (!rolling) return;
    let alive = true;
    let run: Animated.CompositeAnimation | null = null;
    let sound: ReturnType<typeof setTimeout> | null = null;
    const rest = () => {
      seenLying.setValue(1);
      seenTumble.setValue(GONE);
      seenFall.setValue(GONE);
    };
    const lastThrow = () => {
      thump();
      fall.setValue(0);
      seenFall.setValue(1);
      seenTumble.setValue(GONE);
      sound = setTimeout(() => now.current.onHeard(), LAND.heard * 1000);
      run = Animated.timing(fall, { toValue: LAND.n, duration: (LAND.n / FPS) * 1000, easing: Easing.linear, useNativeDriver: true });
      run.start(({ finished }) => {
        if (!alive || !finished) return;
        rest();
        now.current.onLanded();
      });
    };
    let throws = 0;
    const again = () => {
      thump();
      if (++throws > 2) now.current.onAgain();
      tumble.setValue(0);
      run = Animated.timing(tumble, { toValue: LOOP.n, duration: (LOOP.n / FPS) * 1000, easing: Easing.linear, useNativeDriver: true });
      run.start(({ finished }) => {
        if (!alive || !finished) return;
        const r = now.current.result;
        if (r && got.current[0] === r[0] && got.current[1] === r[1]) lastThrow();
        else if (r && Date.now() - now.current.knownAt > PATIENCE_MS) {
          rest();
          now.current.onLanded();
        } else again();
      });
    };
    seenTumble.setValue(1);
    Animated.timing(seenLying, { toValue: 0, duration: 70, useNativeDriver: true }).start();
    again();
    return () => {
      alive = false;
      run?.stop();
      if (sound) clearTimeout(sound);
      seenLying.stopAnimation();
      rest();
    };
  }, [rolling, fall, seenFall, seenLying, seenTumble, thump, tumble]);

  const wide = Math.max(k, width / TABLE.w + 0.01);
  const shake = { transform: [{ translateY: jolt.interpolate({ inputRange: [0, 0.18, 0.45, 0.72, 1], outputRange: [0, -2.6 * k, 1.5 * k, -0.6 * k, 0] }) }] };
  /** The middle of the cloth in the dome. What fades does so in a view as large as the stage: a phone may cut off what hangs over the edge of a fading view. */
  const middle = [styles.origin, { left: cx, top: cy }];
  return (
    <View pointerEvents="none" style={styles.all}>
      <View style={middle}>
        <Image source={ART.table} style={spot(TABLE, wide)} resizeMode="stretch" fadeDuration={0} />
      </View>
      <Animated.View style={[middle, shake]}>
        <Image source={ART.domeBack} style={spot(DOME, k)} resizeMode="stretch" fadeDuration={0} />
      </Animated.View>
      <Animated.View style={[styles.all, { opacity: seenLying }]}>
        <View style={middle}>
          <Lying face={result ?? lying} k={k} />
        </View>
      </Animated.View>
      <Animated.View style={[styles.all, { opacity: seenTumble }]}>
        <View style={middle}>
          <View style={spot(SHADE, k)}>
            <Film src={ART.shadeLoop} n={LOOP.n} cols={LOOP.cols} v={tumble} w={SHADE.w * k} h={SHADE.h * k} />
          </View>
          {[0, 1].map((i) => (
            <Flyer key={i} src={TUMBLE[i]} way={LOOP.way[i]} n={LOOP.n} cols={LOOP.cols} v={tumble} k={k} />
          ))}
        </View>
      </Animated.View>
      <Animated.View style={[styles.all, { opacity: seenFall }]}>
        <View style={middle}>
          <View style={spot(SHADE, k)}>
            <Film src={ART.shadeLand} n={LAND.n} cols={LAND.cols} v={fall} w={SHADE.w * k} h={SHADE.h * k} />
          </View>
          {throwOf && [0, 1].map((i) => <Flyer key={`${i}${throwOf[i]}`} src={THROWS[i][throwOf[i]]} way={LAND.way[i]} n={LAND.n} cols={LAND.cols} v={fall} k={k} onLoad={loaded[i]} />)}
        </View>
      </Animated.View>
      <Animated.View style={[middle, shake]}>
        <Image source={ART.domeFront} style={spot(DOME, k)} resizeMode="stretch" fadeDuration={0} />
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  all: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 },
  origin: { position: 'absolute', width: 1, height: 1, overflow: 'visible' },
  flyer: { position: 'absolute', left: 0, top: 0 },
});
