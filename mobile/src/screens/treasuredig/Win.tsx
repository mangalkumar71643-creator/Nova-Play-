import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useEffect, useMemo, useState } from 'react';
import { Image, ImageSourcePropType, StyleSheet, View } from 'react-native';
import { Mover } from '../../components/motion/Motion';
import type { Clocks } from '../../components/motion/Motion';
import { Text } from '../../components/AppText';
import { A, CHEST, CREAM, GOLD, Layout, PLANK, POP, SCRIM, SUN, WORDS, chestOf, fitSize, rainOf } from './art';
import { money, times } from './DigSheets';
import { Film } from './Site';

/** How a dig ended well: cashed out, every treasure found, or the limit reached. */
export type Win = { kind: keyof typeof WORDS; amount: number; mult: number };
const COUNT_MS = 900;
const COUNT_AFTER = 380;

const Fill = ({ source }: { source: ImageSourcePropType }) => <Image source={source} style={styles.fill} resizeMode="stretch" fadeDuration={0} />;

/** The sum, counting up. It counts by itself, so the rest of the screen is not drawn again for every step. */
function Sum({ amount, size }: { amount: number; size: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const since = Date.now() + COUNT_AFTER;
    const timer = setInterval(() => {
      const t = Math.min(1, Math.max(0, (Date.now() - since) / COUNT_MS));
      setShown(t >= 1 ? amount : Math.round(amount * (1 - (1 - t) ** 2) * 100) / 100);
      if (t >= 1) clearInterval(timer);
    }, 33);
    return () => clearInterval(timer);
  }, [amount]);
  return (
    <Text style={[styles.sum, { fontSize: size }]} numberOfLines={1} testID="td-win">
      {money(shown)}
    </Text>
  );
}

/** The chest drops onto the beach and opens, gold comes down, and the win is counted. It covers the dig site, not the buttons. */
export const WinShow = memo(function WinShow({ win, L, W, clocks, living }: { win: Win; L: Layout; W: number; clocks: Clocks; living: Clocks }) {
  const { k } = L;
  const top = (L.plankY + PLANK.h * L.sign - 6) * k;
  const high = (L.panelY + 14) * k - top;
  // the chest shrinks where the dig site is low
  const s = Math.min(1.16, (high / k - 150) / 156);
  const mid = high / 2 - 10 * k;
  const drop = useMemo(() => chestOf(k), [k]);
  const coins = useMemo(() => rainOf(W, high, k), [W, high, k]);
  const word = WORDS[win.kind];
  const box = (x: number, y: number, w: number, h: number) => ({ left: W / 2 + (x - w / 2) * k, top: mid + (y - h / 2) * k, width: w * k, height: h * k });
  const foot = 62 * s;
  return (
    <Mover clocks={clocks} tracks={SCRIM} box={{ left: 0, top, width: W, height: high }}>
      <LinearGradient colors={['rgba(36,14,0,0)', 'rgba(36,14,0,0.8)', 'rgba(36,14,0,0.84)', 'rgba(36,14,0,0)']} locations={[0, 0.2, 0.84, 1]} style={styles.fill} pointerEvents="none" />
      <Mover clocks={clocks} tracks={SUN} box={box(0, foot - 60 * s, 430, 430)}>
        <Fill source={A.rays} />
      </Mover>
      <View style={[styles.fill, { overflow: 'hidden' }]} pointerEvents="none">
        {coins.map((c, i) => (
          <Mover key={i} clocks={clocks} tracks={c.fall} box={c.box}>
            <View style={[styles.fill, { overflow: 'hidden' }]}>
              <Mover clocks={living} tracks={c.turn} box={{ left: 0, top: 0, width: c.d * 4, height: c.d * 3 }}>
                <Fill source={A.coin} />
              </Mover>
            </View>
          </Mover>
        ))}
      </View>
      <Mover clocks={clocks} tracks={drop} box={box(CHEST.x, foot + CHEST.y * s, CHEST.w * s, CHEST.h * s)}>
        <Film clocks={clocks} clock="open" sheet={A.chest} f={CHEST} k={k} size={s} />
      </Mover>
      <Mover clocks={clocks} tracks={POP} box={box(0, foot - 148 * s, word.w, word.h)}>
        <Image source={word.img} style={styles.fill} resizeMode="stretch" fadeDuration={0} accessibilityLabel={word.text} />
      </Mover>
      <View style={[styles.at, styles.center, box(0, foot + 42, 400, 46)]} pointerEvents="none">
        <Sum amount={win.amount} size={k * fitSize(money(win.amount), 380, 40)} />
      </View>
      <View style={[styles.at, styles.center, box(0, foot + 74, 300, 22)]} pointerEvents="none">
        <Text style={[styles.times, { fontSize: 16 * k }]}>{times(win.mult)}</Text>
      </View>
    </Mover>
  );
});

const styles = StyleSheet.create({
  at: { position: 'absolute' },
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  center: { alignItems: 'center', justifyContent: 'center' },
  sum: { color: GOLD, fontWeight: '900', textShadowColor: '#4A1A00', textShadowRadius: 8, textShadowOffset: { width: 0, height: 2 } },
  times: { color: CREAM, fontWeight: '900', textShadowColor: '#3A1400', textShadowRadius: 5 },
});
