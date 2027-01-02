import React, { memo, useMemo } from 'react';
import { type ImageSourcePropType, StyleSheet, View } from 'react-native';
import { type Clocks, Mover, type Track } from '../components/motion/Motion';
import { type Box, Film } from './Film';
import { during, steps } from './tracks';

/** A gold coin turning over: 12 pictures (scripts/art/treasuredig/b3d/loot.py). */
export const COIN: ImageSourcePropType = require('../../assets/treasuredig/coin.webp');
const SHEET = { n: 12, cols: 4 };
const SPIN = 'coin';
/** The round clock that turns the coins: every screen with coins needs it among its round clocks. */
export const COIN_ROUNDS = { [SPIN]: 620 };

/** Evenly spread, but looking as if by chance: the same for every n. */
const lot = (i: number, salt: number) => {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Coins that fly up out of a point, and fall again. `clock` runs 0..1 through it. */
export const CoinBurst = memo(function CoinBurst({
  clocks,
  clock,
  x,
  y,
  reach,
  rise,
  fall,
  n = 14,
  d = 26,
}: {
  clocks: Clocks;
  clock: string;
  x: number;
  y: number;
  reach: number;
  rise: number;
  fall: number;
  n?: number;
  d?: number;
}) {
  const coins = useMemo(
    () =>
      Array.from({ length: n }, (_, i) => {
        const size = d * (0.72 + 0.5 * lot(i, 1));
        const side = ((i + 0.5) / n) * 2 - 1;
        const dx = reach * (side * 0.85 + (lot(i, 2) - 0.5) * 0.35);
        const up = rise * (0.62 + 0.5 * lot(i, 3)) * (1 - 0.35 * Math.abs(side));
        const from = 0.14 * lot(i, 4);
        // thrown up and drawn down: y = -v·t + g·t²
        const g = up + fall + 2 * Math.sqrt(up * (up + fall)) + 0.0001;
        const v = 2 * Math.sqrt(up * g);
        const at = steps(18).map((t) => from + (1 - from) * t);
        const t = (m: number) => Math.max(0, (m - from) / (1 - from));
        const tracks: Track[] = [
          { clock, at: [0, ...at], x: (m) => dx * t(m), y: (m) => -v * t(m) + g * t(m) ** 2 },
          { clock, at: [0, from, from + 0.02, 0.86, 1], opacity: (m) => (m <= from ? 0 : m >= 1 ? 0 : 1) },
        ];
        const box: Box = { left: x - size / 2, top: y - size / 2, width: size, height: size };
        return { box, tracks, ahead: lot(i, 5) };
      }),
    [clock, d, fall, n, reach, rise, x, y],
  );
  return (
    <>
      {coins.map((c, i) => (
        <Mover key={i} clocks={clocks} tracks={c.tracks} box={c.box}>
          <Film clocks={clocks} clock={SPIN} src={COIN} sheet={SHEET} w={c.box.width} h={c.box.height} ahead={c.ahead} />
        </Mover>
      ))}
    </>
  );
});

/** Coins coming down over a whole field. */
export const CoinRain = memo(function CoinRain({ clocks, clock, w, h, n = 22, d = 28 }: { clocks: Clocks; clock: string; w: number; h: number; n?: number; d?: number }) {
  const coins = useMemo(
    () =>
      Array.from({ length: n }, (_, i) => {
        const size = d * (0.66 + 0.6 * lot(i, 6));
        const x = ((i * 0.618 + 0.1 * lot(i, 7)) % 1) * (w - size);
        const from = 0.5 * lot(i, 8);
        const long = 0.34 + 0.16 * lot(i, 9);
        const tracks: Track[] = [
          { clock, at: [0, ...steps(8).map((t) => from + long * t), 1].sort((a, b) => a - b), y: (m) => (h + 2 * size) * Math.min(1, Math.max(0, (m - from) / long)) ** 1.5 },
          during(clock, from, Math.min(1, from + long)),
        ];
        return { box: { left: x, top: -size, width: size, height: size }, tracks, ahead: lot(i, 10) };
      }),
    [clock, d, h, n, w],
  );
  return (
    <View style={[StyleSheet.absoluteFill, styles.clip]} pointerEvents="none">
      {coins.map((c, i) => (
        <Mover key={i} clocks={clocks} tracks={c.tracks} box={c.box}>
          <Film clocks={clocks} clock={SPIN} src={COIN} sheet={SHEET} w={c.box.width} h={c.box.height} ahead={c.ahead} />
        </Mover>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({ clip: { overflow: 'hidden' } });
