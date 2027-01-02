import React, { memo, useMemo } from 'react';
import { Image, ImageSourcePropType, StyleSheet, View } from 'react-native';
import { Mover } from '../../components/motion/Motion';
import type { Clocks, Track } from '../../components/motion/Motion';
import { A, CRAB, FILL, FIND, HALF, HALF_RIM, HEAPS, HOLES, LIGHT, LOOT, Loot, PATCH, PEEP, RAYS, RIMS, SHOVEL, SHOWN, SPRAY, STARS, film, leapOf, puffOf, riseOf, sprayed, tagOf } from './art';
import { Text } from '../../components/AppText';

/*
 * The dig site: sixteen places of sand, what comes out of them, and the shovel, the flying sand and the lights at the place that is being
 * dug. What moves are films (sheets of 3D pictures, of which a window shows one at a time) and boxes on clocks (components/motion).
 */

/** heap = not dug; half = the first shovelful is off; hole = dug; peep = a crab nobody found looks out when the dig is over. */
export type Look = 'heap' | 'half' | 'hole' | 'peep';

const heapOf = (i: number) => HEAPS[(i * 7 + (i >> 2)) % 4];
const Fill = ({ source }: { source: ImageSourcePropType }) => <Image source={source} style={styles.fill} resizeMode="stretch" fadeDuration={0} />;
/** A box of w x h units round a point (x right, y down from the spot), in pixels. */
const round = (k: number, x: number, y: number, w: number, h: number) => ({ left: (x - w / 2) * k, top: (y - h / 2) * k, width: w * k, height: h * k });

/** The window of a film. */
export const Film = memo(function Film({
  clocks,
  clock,
  sheet,
  f,
  k,
  size = 1,
  ahead,
}: {
  clocks: Clocks;
  clock: string;
  sheet: ImageSourcePropType;
  f: { w: number; h: number; n: number; cols: number };
  k: number;
  size?: number;
  ahead?: number;
}) {
  const w = f.w * k * size;
  const h = f.h * k * size;
  const tracks = useMemo(() => film(clock, f, w, h, ahead ? { ahead } : undefined), [clock, f, w, h, ahead]);
  const box = useMemo(() => ({ left: 0, top: 0, width: w * f.cols, height: h * Math.ceil(f.n / f.cols) }), [w, h, f]);
  return (
    <View style={styles.window} pointerEvents="none">
      <Mover clocks={clocks} tracks={tracks} box={box}>
        <Fill source={sheet} />
      </Mover>
    </View>
  );
});

/** The sand of a place. `filling`: fresh sand closes the hole of the last dig. */
export const Sand = memo(function Sand({ i, k, x, y, look, filling, clocks }: { i: number; k: number; x: number; y: number; look: Look; filling: boolean; clocks: Clocks }) {
  const at = { left: (x - PATCH.w / 2) * k, top: (y - PATCH.h / 2) * k, width: PATCH.w * k, height: PATCH.h * k };
  const img = look === 'heap' ? heapOf(i) : look === 'half' ? HALF[0] : look === 'peep' ? HALF[1] : HOLES[i % 2];
  return (
    <>
      <View style={[styles.at, at]} pointerEvents="none">
        <Fill source={filling ? HOLES[i % 2] : img} />
      </View>
      {filling ? (
        <Mover clocks={clocks} tracks={FILL} box={at}>
          <Fill source={img} />
        </Mover>
      ) : null}
    </>
  );
});

/** The window a find comes up in: below it, the front wall of the hole hides it. */
const WINDOW = { w: PATCH.w, up: 104, down: 27 };

/** What sits in a dug place. `fresh`: it has just been found and comes up. */
export const Found = memo(function Found({ i, k, x, y, loot, fresh, clocks }: { i: number; k: number; x: number; y: number; loot: Loot; fresh: boolean; clocks: Clocks }) {
  const rise = useMemo(() => riseOf(k), [k]);
  const box = { left: (WINDOW.w / 2 - FIND.w / 2) * k, top: (WINDOW.up - FIND.up - FIND.h / 2) * k, width: FIND.w * k, height: FIND.h * k };
  return (
    <View style={[styles.at, { left: x * k, top: y * k }]} pointerEvents="none">
      <View style={[styles.at, round(k, 0, 15, 78, 34)]}>
        <Fill source={A.blob} />
      </View>
      {fresh ? (
        <Mover clocks={clocks} tracks={LIGHT} box={round(k, 0, -10, 132, 132)}>
          <Fill source={A.glow} />
        </Mover>
      ) : null}
      <View style={[styles.at, styles.clip, { left: (-WINDOW.w / 2) * k, top: -WINDOW.up * k, width: WINDOW.w * k, height: (WINDOW.up + WINDOW.down) * k }]}>
        {fresh ? (
          <Mover clocks={clocks} tracks={rise} box={box}>
            <Fill source={LOOT[loot]} />
          </Mover>
        ) : (
          <View style={[styles.at, box]}>
            <Fill source={LOOT[loot]} />
          </View>
        )}
      </View>
      <View style={[styles.at, round(k, 0, 0, PATCH.w, PATCH.h)]}>
        <Fill source={RIMS[i % 2]} />
      </View>
    </View>
  );
});

/** The crab of the lost dig on its way up, behind the front wall of its hole. (From the top of its leap on it is the one of `Tools`.) */
export const CrabUp = memo(function CrabUp({ i, k, x, y, clocks, living }: { i: number; k: number; x: number; y: number; clocks: Clocks; living: Clocks }) {
  const leap = useMemo(() => leapOf(k, 'up'), [k]);
  return (
    <View style={[styles.at, { left: x * k, top: y * k }]} pointerEvents="none">
      <View style={[styles.at, styles.clip, { left: -66 * k, top: -140 * k, width: 132 * k, height: (140 + WINDOW.down) * k }]}>
        <Mover clocks={clocks} tracks={leap} box={{ left: (66 - CRAB.w / 2) * k, top: (140 + CRAB.y - CRAB.h / 2) * k, width: CRAB.w * k, height: CRAB.h * k }}>
          <Film clocks={living} clock="snap" sheet={A.crab} f={CRAB} k={k} />
        </Mover>
      </View>
      <View style={[styles.at, round(k, 0, 0, PATCH.w, PATCH.h)]}>
        <Fill source={RIMS[i % 2]} />
      </View>
    </View>
  );
});

/** A crab nobody found. */
export const Peeper = memo(function Peeper({ i, k, x, y, clocks, living }: { i: number; k: number; x: number; y: number; clocks: Clocks; living: Clocks }) {
  const s = 0.66;
  return (
    <View style={[styles.at, { left: x * k, top: y * k }]} pointerEvents="none">
      <Mover clocks={clocks} tracks={PEEP} box={round(k, 0, -13, CRAB.w * s, CRAB.h * s)}>
        <Film clocks={living} clock="snap" sheet={A.crab} f={CRAB} k={k} size={s} ahead={((i * 5) % 12) / 12} />
      </Mover>
      <View style={[styles.at, round(k, 0, 0, PATCH.w, PATCH.h)]}>
        <Fill source={HALF_RIM} />
      </View>
    </View>
  );
});

/** Shovel, flying sand, dust and lights at the place that is being dug, and the crab when it is out. The tag says what the multiplier is now. */
export const Tools = memo(function Tools({
  k,
  x,
  y,
  tag,
  crab,
  clocks,
  stroke,
  living,
}: {
  k: number;
  x: number;
  y: number;
  tag: string;
  crab: boolean;
  clocks: Clocks;
  stroke: Clocks;
  living: Clocks;
}) {
  const t = useMemo(() => ({ puff: puffOf(k), tag: tagOf(k), leap: leapOf(k, 'down') }), [k]);
  return (
    <View style={[styles.at, { left: x * k, top: y * k }]} pointerEvents="none">
      <Mover clocks={clocks} tracks={RAYS} box={round(k, 0, -12, 190, 190)}>
        <Fill source={A.rays} />
      </Mover>
      <Mover clocks={clocks} tracks={t.puff} box={round(k, 0, -2, 128, 104)}>
        <Fill source={A.puff} />
      </Mover>
      {crab ? (
        <Mover clocks={clocks} tracks={t.leap} box={round(k, CRAB.x, CRAB.y, CRAB.w, CRAB.h)}>
          <Film clocks={living} clock="snap" sheet={A.crab} f={CRAB} k={k} />
        </Mover>
      ) : null}
      {SPRAYS.map((s) => (
        <Mover key={s.clock} clocks={clocks} tracks={s.tracks} box={round(k, SPRAY.x, SPRAY.y, SPRAY.w, SPRAY.h)}>
          <Film clocks={clocks} clock={s.clock} sheet={A.spray} f={SPRAY} k={k} />
        </Mover>
      ))}
      <Mover clocks={clocks} tracks={SHOWN} box={round(k, SHOVEL.x, SHOVEL.y, SHOVEL.w, SHOVEL.h)}>
        <Film clocks={stroke} clock="stroke" sheet={A.shovel} f={SHOVEL} k={k} />
      </Mover>
      {STARS.map((s, i) => (
        <Mover key={i} clocks={clocks} tracks={s.tracks} box={round(k, s.x, s.y, s.d, s.d)}>
          <Fill source={A.spark} />
        </Mover>
      ))}
      <Mover clocks={clocks} tracks={t.tag} box={round(k, 0, -40, 130, 34)}>
        <View style={[styles.fill, styles.center]}>
          <Text style={[styles.tag, { fontSize: 21 * k }]} numberOfLines={1}>
            {tag}
          </Text>
        </View>
      </Mover>
    </View>
  );
});
/** Two sprays, so that the second shovelful does not cut the first one off. */
export const SPRAYS: { clock: string; tracks: Track[] }[] = ['spray0', 'spray1'].map((clock) => ({ clock, tracks: sprayed(clock) }));

const styles = StyleSheet.create({
  at: { position: 'absolute' },
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  clip: { overflow: 'hidden' },
  window: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', overflow: 'hidden' },
  center: { alignItems: 'center', justifyContent: 'center' },
  tag: { color: '#FFF6C8', fontWeight: '900', textShadowColor: '#6A2A00', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } },
});
