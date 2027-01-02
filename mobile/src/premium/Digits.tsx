import React, { memo } from 'react';
import { Image, type ImageSourcePropType, View } from 'react-native';
import { FILL } from './Film';

/*
 * Big numbers out of pictures of figures: one sheet holds the signs in cells of CELL x TALL pixels, side by side.
 * The sheets of Aviator and Limbo have the same measures, so every game can use them.
 */
const SIGNS = '0123456789.,x';
const CELL = 125;
const TALL = 195;
const ROOM: Record<string, number> = { '.': 42, ',': 42, x: 92 };
/** After the point every figure has the same room, so that the number does not tremble; before it a 1 takes only what it needs. */
const roomOf = (c: string, fromRight: number) => ROOM[c] ?? (c === '1' && fromRight > 3 ? 58 : 82);

export const NUMBERS = {
  white: require('../../assets/aviator/num-white.webp') as ImageSourcePropType,
  red: require('../../assets/aviator/num-red.webp') as ImageSourcePropType,
  ice: require('../../assets/limbo/num-ice.webp') as ImageSourcePropType,
  gold: require('../../assets/limbo/num-win.webp') as ImageSourcePropType,
};
export type Ink = keyof typeof NUMBERS;

const Sign = memo(function Sign({ c, ink, s, room }: { c: string; ink: Ink; s: number; room: number }) {
  return (
    <View style={{ width: room, height: TALL * s }}>
      <View style={{ position: 'absolute', left: (room - CELL * s) / 2, width: CELL * s, height: TALL * s, overflow: 'hidden' }}>
        <Image source={NUMBERS[ink]} style={{ width: CELL * SIGNS.length * s, height: TALL * s, transform: [{ translateX: -SIGNS.indexOf(c) * CELL * s }] }} resizeMode="stretch" fadeDuration={0} />
      </View>
    </View>
  );
});

/** A number of figures, points, commas and a lower-case x. `also` = other colours it can change to: they are got ready, so that they show at once. */
export const Digits = memo(function Digits({ text, ink, height, maxWidth, also, testID }: { text: string; ink: Ink; height: number; maxWidth: number; also?: readonly Ink[]; testID?: string }) {
  const signs = [...text];
  const s = Math.min(height / TALL, maxWidth / signs.reduce((n, c, i) => n + roomOf(c, signs.length - 1 - i), 0));
  return (
    <View style={{ height, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }} accessible accessibilityLabel={text} testID={testID}>
      {signs.map((c, i) => (
        <Sign key={signs.length - i} c={c} ink={ink} s={s} room={roomOf(c, signs.length - 1 - i) * s} />
      ))}
      {also && (
        <View style={{ position: 'absolute', width: 2, height: 2, opacity: 0.02, overflow: 'hidden' }} pointerEvents="none">
          {also.map((a) => (
            <Image key={a} source={NUMBERS[a]} style={[FILL, { width: CELL * SIGNS.length * s, height: TALL * s }]} resizeMode="stretch" fadeDuration={0} />
          ))}
        </View>
      )}
    </View>
  );
});
