import React, { memo, useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import Svg, { Text as SvgText } from 'react-native-svg';
import type { RingBoardConfig, RingBoardFill } from '../../api/backend';
import { Clocks, Mover, Track } from '../../components/motion/Motion';
import { fonts } from '../../theme';
import { BOARD, C, COIN, KEY, LOOK, SEGMENTS, SHAPES, Segment, TRACK, litSegments, middleOf, polar } from './board';

/*
 * The board of Ring Gauntlet: the picture of the empty board, a picture for every lit segment, the numbers, and the coin in the well.
 * What moves (a segment lighting up, its flash, the light on its way from the coin, the light on the rim) runs on the native driver.
 */
const A = {
  board: require('../../../assets/ringgauntlet/board.webp'),
  glow: require('../../../assets/ringgauntlet/glow.webp'),
  wave: require('../../../assets/ringgauntlet/wave.webp'),
  run: require('../../../assets/ringgauntlet/run.webp'),
};
const RUN: Track[] = [{ clock: 'run', at: [0, 1], rotate: (v) => 360 * v }];

const place = (k: number, [x, y, w, h]: readonly number[]) => ({ position: 'absolute' as const, left: x * k, top: y * k, width: w * k, height: h * k });

/** A lit segment; it flares up when it comes. */
const Lit = memo(function Lit({ seg, k }: { seg: Segment; k: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [t]);
  const { pic, box } = SEGMENTS[seg.ring][seg.index];
  const style = [place(k, box), { transform: [{ scale: t.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0.94, 1.07, 1] }) }] }];
  return (
    <>
      <Animated.Image source={pic} style={[style, { opacity: t.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 1] }) }]} resizeMode="stretch" fadeDuration={0} />
      <Animated.Image source={pic} style={[style, { opacity: t.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.9, 0.85, 0] }) }]} tintColor="#FFFFFF" resizeMode="stretch" fadeDuration={0} />
    </>
  );
});

/** The numbers: gold on the dark glass, dark on the lit. They change only with the board. */
const Numbers = memo(function Numbers({ size, config, fill }: { size: number; config: RingBoardConfig; fill: RingBoardFill }) {
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${BOARD} ${BOARD}`} style={StyleSheet.absoluteFill} pointerEvents="none">
      {SHAPES.map((ring) => {
        const ladder = config.rings.find((r) => r.ring === ring)?.ladder ?? [];
        const level = fill[KEY[ring]];
        const r = (TRACK[ring].r0 + TRACK[ring].r1) / 2;
        return ladder.map((n, i) => {
          const deg = (360 / ladder.length) * (i + 0.5);
          const [x, y] = polar(r, deg);
          return (
            <SvgText
              key={ring + i}
              x={x}
              y={y + 5.6}
              rotation={deg + (deg > 92 && deg < 268 ? 180 : 0)}
              origin={`${x}, ${y}`}
              fontSize={ring === 'CIRCLE' ? 16 : 17}
              fontFamily={fonts.black}
              textAnchor="middle"
              fill={i < level ? LOOK[ring].ink : i === level ? '#FFF1C4' : '#CDAE6E'}
            >
              {`${n}x`}
            </SvgText>
          );
        });
      })}
    </Svg>
  );
});

export type Flash = { segments: Segment[]; color: string };

interface Props {
  size: number;
  config: RingBoardConfig;
  fill: RingBoardFill;
  /** Segments that flash in `color`, as strongly as `flashAlpha` says. */
  flash: Flash | null;
  flashAlpha: Animated.Value;
  /** The light that carries a sign from the coin to its segment (0 to 1). */
  comet: Segment | null;
  cometAt: Animated.Value;
  /** The colour and the strength (1 to 0) of the ring of light that leaves the coin. */
  waveColor: string;
  wave: Animated.Value;
  clocks: Clocks;
  children: React.ReactNode;
}

export default function RingBoard({ size, config, fill, flash, flashAlpha, comet, cometAt, waveColor, wave, clocks, children }: Props) {
  const k = size / BOARD;
  const lit = useMemo(() => litSegments(fill), [fill]);
  const coin = COIN * k;
  const box = useMemo(() => ({ left: 0, top: 0, width: size, height: size }), [size]);
  const [cx, cy] = comet ? middleOf(comet) : [C, C];
  const spot = 78 * k;
  return (
    <View style={{ width: size, height: size }}>
      <Image source={A.board} style={box} resizeMode="stretch" fadeDuration={0} />
      <Mover clocks={clocks} tracks={RUN} box={box}>
        <Image source={A.run} style={{ width: size, height: size }} resizeMode="stretch" fadeDuration={0} />
      </Mover>
      {lit.map((seg) => (
        <Lit key={seg.ring + seg.index} seg={seg} k={k} />
      ))}
      <Numbers size={size} config={config} fill={fill} />
      {flash?.segments.map((s) => (
        <Animated.Image
          key={`f${s.ring}${s.index}`}
          source={SEGMENTS[s.ring][s.index].pic}
          tintColor={flash.color}
          style={[place(k, SEGMENTS[s.ring][s.index].box), { opacity: flashAlpha }]}
          resizeMode="stretch"
          fadeDuration={0}
        />
      ))}
      <View style={{ position: 'absolute', left: (size - coin) / 2, top: (size - coin) / 2 }}>{children}</View>
      <Animated.Image
        source={A.wave}
        tintColor={waveColor}
        style={[place(k, [C - 75, C - 75, 150, 150]), { opacity: wave, transform: [{ scale: wave.interpolate({ inputRange: [0, 1], outputRange: [2.5, 0.78] }) }] }]}
        resizeMode="stretch"
        fadeDuration={0}
      />
      {comet ? (
        <Animated.Image
          source={A.glow}
          tintColor={LOOK[comet.ring].light}
          style={{
            position: 'absolute',
            left: C * k - spot / 2,
            top: C * k - spot / 2,
            width: spot,
            height: spot,
            opacity: cometAt.interpolate({ inputRange: [0, 0.15, 0.9, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateX: cometAt.interpolate({ inputRange: [0, 1], outputRange: [0, (cx - C) * k] }) },
              { translateY: cometAt.interpolate({ inputRange: [0, 1], outputRange: [0, (cy - C) * k] }) },
              { scale: cometAt.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.6, 1, 1.25] }) },
            ],
          }}
          resizeMode="stretch"
          fadeDuration={0}
        />
      ) : null}
    </View>
  );
}
