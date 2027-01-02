import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useMemo } from 'react';
import { Image, ImageSourcePropType, StyleSheet, View } from 'react-native';
import { Mover } from '../../components/motion/Motion';
import type { Clocks } from '../../components/motion/Motion';
import { A, BEACH, CROWN, FRONDS, GLINTS, Layout, PALMS, seaOf, shadeOf } from './art';

/*
 * The beach behind the game: rollers come in, the wash runs up the sand and back, the sun twinkles on the water and the wind is in the
 * palms. All of it hangs on the clocks of the screen (components/motion), so no JavaScript runs for it.
 */

const Fill = ({ source }: { source: ImageSourcePropType }) => <Image source={source} style={styles.fill} resizeMode="stretch" fadeDuration={0} />;

/** `b` = pixels a unit of the beach's picture; (cx, top) = where the middle of the board's top lies, in pixels. */
function useBeach(L: Layout, W: number) {
  return useMemo(() => {
    const b = L.k * L.beach;
    const cx = W / 2;
    const top = L.boardY * L.k;
    /** The box of a picture whose upper left corner lies at (x, y) of the beach (y up). */
    const box = (x: number, y: number, w: number, h: number) => ({ left: cx + x * b, top: top + (BEACH.board - y) * b, width: w * b, height: h * b });
    return { b, box, sea: seaOf(b), shade: shadeOf(b) };
  }, [L, W]);
}

const crownBox = (p: { x: number; y: number }, box: (x: number, y: number, w: number, h: number) => object) => box(p.x - CROWN.w / 2, p.y + CROWN.h / 2, CROWN.w, CROWN.h);

/** Sand, sea and waves. Beside the picture (on a computer) lies its mirror image. */
export const Shore = memo(function Shore({ clocks, L, W }: { clocks: Clocks; L: Layout; W: number }) {
  const { b, box, sea } = useBeach(L, W);
  const sides = W > BEACH.w * b;
  return (
    <View style={styles.fill} pointerEvents="none">
      {sides
        ? [-1, 1].map((s) => (
            <View key={s} style={[box(-BEACH.w / 2 + s * BEACH.w, BEACH.up, BEACH.w, BEACH.h), styles.at, { transform: [{ scaleX: -1 }] }]}>
              <Fill source={A.beach} />
              {PALMS.map((p, i) => (
                <React.Fragment key={i}>
                  {[p.low, p.high].map((img, j) => (
                    <Image
                      key={j}
                      source={img}
                      style={[styles.at, { left: (p.x - CROWN.w / 2 + BEACH.w / 2) * b, top: (BEACH.up - p.y - CROWN.h / 2) * b, width: CROWN.w * b, height: CROWN.h * b }]}
                      resizeMode="stretch"
                      fadeDuration={0}
                    />
                  ))}
                </React.Fragment>
              ))}
            </View>
          ))
        : null}
      <View style={[box(-BEACH.w / 2, BEACH.up, BEACH.w, BEACH.h), styles.at]}>
        <Fill source={A.beach} />
      </View>
      {GLINTS.map((t, i) => (
        <Mover key={i} clocks={clocks} tracks={t} box={box(-BEACH.w / 2, BEACH.up, BEACH.w, 240)}>
          <Fill source={i ? A.glint1 : A.glint0} />
        </Mover>
      ))}
      {sea.crests.map((t, i) => (
        <Mover key={i} clocks={clocks} tracks={t} box={box(-BEACH.w / 2, 311, BEACH.w, 84)}>
          <View style={[styles.fill, i === 1 && styles.turned]}>
            <Fill source={A.crest} />
          </View>
        </Mover>
      ))}
      {sea.washes.map((t, i) => (
        <Mover key={i} clocks={clocks} tracks={t} box={box(-BEACH.w / 2, 210, BEACH.w, 150)}>
          <Fill source={i ? A.wash1 : A.wash0} />
        </Mover>
      ))}
    </View>
  );
});

/** What the palms take from the sunlight: it lies over the heaps. */
export const Shade = memo(function Shade({ clocks, L, W }: { clocks: Clocks; L: Layout; W: number }) {
  const { box, shade } = useBeach(L, W);
  return (
    <Mover clocks={clocks} tracks={shade} box={box(-BEACH.w / 2, 220, BEACH.w, 420)}>
      <Fill source={A.shade} />
    </Mover>
  );
});

/** The crowns of the palms, and the evening light over everything. */
export const Crowns = memo(function Crowns({ clocks, L, W }: { clocks: Clocks; L: Layout; W: number }) {
  const { box } = useBeach(L, W);
  return (
    <View style={styles.fill} pointerEvents="none">
      {PALMS.map((p, i) => (
        <React.Fragment key={i}>
          <Mover clocks={clocks} tracks={FRONDS[2 * i]} box={crownBox(p, box) as never}>
            <Fill source={p.low} />
          </Mover>
          <Mover clocks={clocks} tracks={FRONDS[2 * i + 1]} box={crownBox(p, box) as never}>
            <Fill source={p.high} />
          </Mover>
        </React.Fragment>
      ))}
      <LinearGradient
        colors={['rgba(255,206,110,0.15)', 'rgba(255,176,90,0.04)', 'rgba(120,40,40,0.12)']}
        locations={[0, 0.48, 1]}
        start={{ x: 0, y: 0.05 }}
        end={{ x: 1, y: 0.95 }}
        style={styles.fill}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  at: { position: 'absolute' },
  turned: { transform: [{ scaleX: -1 }] },
});
