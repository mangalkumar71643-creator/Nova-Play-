import React, { memo, useMemo } from 'react';
import { Image, type ImageSourcePropType, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { type Clocks, Mover, type Track } from '../components/motion/Motion';
import { type FilmSheet, film } from './tracks';

export type Box = { left: number; top: number; width: number; height: number };
export const FILL = { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' } as const;

/** A picture that fills its parent. */
export const Fill = ({ src, mode = 'stretch', style }: { src: ImageSourcePropType; mode?: 'stretch' | 'cover' | 'contain'; style?: object }) => (
  <Image source={src} style={[FILL, style]} resizeMode={mode} fadeDuration={0} />
);

/** A picture at its place, moving as its tracks say. */
export const Pic = memo(function Pic({ clocks, src, box, tracks, origin }: { clocks: Clocks; src: ImageSourcePropType; box: Box; tracks?: readonly Track[]; origin?: readonly [number, number] }) {
  if (!tracks?.length) return <Image source={src} style={{ position: 'absolute', left: box.left, top: box.top, width: box.width, height: box.height }} resizeMode="stretch" fadeDuration={0} />;
  return (
    <Mover clocks={clocks} tracks={tracks} box={box} origin={origin}>
      <Fill src={src} />
    </Mover>
  );
});

/** A film: the pictures of a sheet, one after another, `w` x `h` each. It fills its parent's corner. */
export const Film = memo(function Film({
  clocks,
  clock,
  src,
  sheet,
  w,
  h,
  times,
  ahead,
  from,
  to,
}: {
  clocks: Clocks;
  clock: string;
  src: ImageSourcePropType;
  sheet: FilmSheet;
  w: number;
  h: number;
  times?: number;
  ahead?: number;
  from?: number;
  to?: number;
}) {
  const tracks = useMemo(() => {
    const more: { times?: number; ahead?: number; from?: number; to?: number } = {};
    if (times !== undefined) more.times = times;
    if (ahead !== undefined) more.ahead = ahead;
    if (from !== undefined) more.from = from;
    if (to !== undefined) more.to = to;
    return film(clock, sheet, w, h, more);
  }, [ahead, clock, from, h, sheet, times, to, w]);
  return (
    <View style={[styles.window, { width: w, height: h }]} pointerEvents="none">
      <Mover clocks={clocks} tracks={tracks} box={{ left: 0, top: 0, width: w * sheet.cols, height: h * Math.ceil(sheet.n / sheet.cols) }}>
        <Fill src={src} />
      </Mover>
    </View>
  );
});

/** One picture of a sheet, standing still; it fills its parent's corner. */
export const Cell = ({ src, sheet, i, w, h }: { src: ImageSourcePropType; sheet: FilmSheet; i: number; w: number; h: number }) => (
  <View style={[styles.window, { width: w, height: h }]} pointerEvents="none">
    <Image
      source={src}
      style={{ position: 'absolute', left: -(i % sheet.cols) * w, top: -Math.floor(i / sheet.cols) * h, width: w * sheet.cols, height: h * Math.ceil(sheet.n / sheet.cols) }}
      resizeMode="stretch"
      fadeDuration={0}
    />
  </View>
);

/** A film at its place, moving as its tracks say. */
export const FilmAt = memo(function FilmAt({
  tracks,
  box,
  origin,
  ...rest
}: { tracks?: readonly Track[]; box: Box; origin?: readonly [number, number] } & Omit<React.ComponentProps<typeof Film>, 'w' | 'h'>) {
  const picture = <Film {...rest} w={box.width} h={box.height} />;
  if (!tracks?.length) return <View style={{ position: 'absolute', left: box.left, top: box.top }}>{picture}</View>;
  return (
    <Mover clocks={rest.clocks} tracks={tracks} box={box} origin={origin}>
      {picture}
    </Mover>
  );
});

export const Group = memo(function Group({
  clocks,
  tracks,
  box,
  origin,
  children,
  style,
}: {
  clocks: Clocks;
  tracks?: readonly Track[];
  box: Box;
  origin?: readonly [number, number];
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  if (!tracks?.length)
    return (
      <View pointerEvents="none" style={[{ position: 'absolute', left: box.left, top: box.top, width: box.width, height: box.height }, style]}>
        {children}
      </View>
    );
  return (
    <Mover clocks={clocks} tracks={tracks} box={box} origin={origin}>
      {children}
    </Mover>
  );
});

const styles = StyleSheet.create({ window: { overflow: 'hidden' } });
