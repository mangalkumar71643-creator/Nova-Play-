import type { ImageSourcePropType } from 'react-native';
import type { RingBoardConfig, RingBoardFill, RingShape, RingSymbol } from '../../api/backend';

/*
 * Ring Gauntlet: what the screen and its parts share. The board is 380 x 380 units with its centre at 190,190; the pictures are drawn in
 * 3D by scripts/art/ringgauntlet/b3d with the same sizes (kit.py RINGS).
 */
export const BOARD = 380;
export const C = BOARD / 2;
/** The room for the coin in the middle, in units. */
export const COIN = 108;

/** Radius in / out of each ring's track. */
export const TRACK: Record<RingShape, { r0: number; r1: number }> = {
  CIRCLE: { r0: 62, r1: 94 },
  TRIANGLE: { r0: 101, r1: 135 },
  SQUARE: { r0: 142, r1: 177 },
};
export const SHAPES: RingShape[] = ['CIRCLE', 'TRIANGLE', 'SQUARE'];
export const KEY: Record<RingShape, keyof RingBoardFill> = { CIRCLE: 'circle', TRIANGLE: 'triangle', SQUARE: 'square' };
export const LOOK: Record<RingSymbol, { main: string; light: string; ink: string; name: string }> = {
  CIRCLE: { main: '#2AA8FF', light: '#BFE6FF', ink: '#04203B', name: 'Circle' },
  TRIANGLE: { main: '#22E36B', light: '#BFFFD5', ink: '#03290F', name: 'Triangle' },
  SQUARE: { main: '#FFB02E', light: '#FFE9AE', ink: '#3A1B00', name: 'Square' },
  OUT: { main: '#FF2D4A', light: '#FFC2CA', ink: '#FFFFFF', name: 'OUT' },
  BLANK: { main: '#B79A63', light: '#E9D6AE', ink: '#FFFFFF', name: 'Blank' },
};
export const GOLD = '#FFD66B';
export const INK = '#F4EFE3';
export const MUTED = 'rgba(244,239,227,0.62)';

/** The lit segments, one picture each, in the order they fill; `box` is where the picture lies on the board (written by pack.py). */
export const SEGMENTS: Record<RingShape, { pic: ImageSourcePropType; box: [number, number, number, number] }[]> = {
  CIRCLE: [
    { pic: require('../../../assets/ringgauntlet/lit-c1.webp'), box: [183, 87, 110, 157] },
    { pic: require('../../../assets/ringgauntlet/lit-c2.webp'), box: [101, 214, 178, 79] },
    { pic: require('../../../assets/ringgauntlet/lit-c3.webp'), box: [87, 87, 110, 157] },
  ],
  TRIANGLE: [
    { pic: require('../../../assets/ringgauntlet/lit-t1.webp'), box: [183, 46, 143, 120] },
    { pic: require('../../../assets/ringgauntlet/lit-t2.webp'), box: [242, 141, 92, 166] },
    { pic: require('../../../assets/ringgauntlet/lit-t3.webp'), box: [104, 264, 172, 70] },
    { pic: require('../../../assets/ringgauntlet/lit-t4.webp'), box: [46, 141, 92, 166] },
    { pic: require('../../../assets/ringgauntlet/lit-t5.webp'), box: [54, 46, 143, 120] },
  ],
  SQUARE: [
    { pic: require('../../../assets/ringgauntlet/lit-s1.webp'), box: [183, 4, 153, 104] },
    { pic: require('../../../assets/ringgauntlet/lit-s2.webp'), box: [294, 73, 82, 163] },
    { pic: require('../../../assets/ringgauntlet/lit-s3.webp'), box: [245, 215, 126, 142] },
    { pic: require('../../../assets/ringgauntlet/lit-s4.webp'), box: [106, 310, 168, 66] },
    { pic: require('../../../assets/ringgauntlet/lit-s5.webp'), box: [9, 215, 126, 142] },
    { pic: require('../../../assets/ringgauntlet/lit-s6.webp'), box: [4, 73, 82, 163] },
    { pic: require('../../../assets/ringgauntlet/lit-s7.webp'), box: [44, 4, 153, 104] },
  ],
};

/** What the game shows before the server's numbers arrive. */
export const FALLBACK: RingBoardConfig = {
  minStake: 1,
  maxStake: 100000,
  maxPayout: 9_999_999_999,
  rtpPercent: 85,
  maxSpins: 1000,
  startChances: { CIRCLE: 17.02, TRIANGLE: 7.94, SQUARE: 3.4, OUT: 41.64, BLANK: 30 },
  bonusAdds: [100, 200, 300, 400, 500],
  rings: [
    { ring: 'CIRCLE', ladder: [1.55, 4.85, 10], bonus: 7 },
    { ring: 'TRIANGLE', ladder: [2.5, 7.7, 16, 27.5, 44], bonus: 20.5 },
    { ring: 'SQUARE', ladder: [3.9, 12.5, 28, 52, 85, 133, 200], bonus: 0 },
  ],
};
export const EMPTY: RingBoardFill = { circle: 0, triangle: 0, square: 0 };

export const round2 = (n: number) => Math.round(n * 100) / 100;
export const money = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const fillOf = (r: RingBoardFill | null): RingBoardFill => (r ? { circle: r.circle, triangle: r.triangle, square: r.square } : EMPTY);

/** One segment: a ring and its place in it, from 0. */
export type Segment = { ring: RingShape; index: number };
const ladderOf = (cfg: RingBoardConfig, ring: RingShape) => cfg.rings.find((r) => r.ring === ring)?.ladder ?? [];
/** What a ring is worth with `level` segments, x the bet. */
export const ringValue = (cfg: RingBoardConfig, ring: RingShape, level: number) => (level > 0 ? (ladderOf(cfg, ring)[level - 1] ?? 0) : 0);
/** What the board is worth, x the bet: the number on the last lit segment of each ring. */
export const boardValue = (cfg: RingBoardConfig, f: RingBoardFill) => round2(SHAPES.reduce((sum, r) => sum + ringValue(cfg, r, f[KEY[r]]), 0));
/** What PART CASHOUT pays, x the bet: the last step of every ring with two or more segments. */
export const partValue = (cfg: RingBoardConfig, f: RingBoardFill) => round2(SHAPES.reduce((sum, r) => sum + (f[KEY[r]] >= 2 ? ringValue(cfg, r, f[KEY[r]]) - ringValue(cfg, r, f[KEY[r]] - 1) : 0), 0));
export const litSegments = (f: RingBoardFill): Segment[] => SHAPES.flatMap((ring) => Array.from({ length: f[KEY[ring]] }, (_, index) => ({ ring, index })));

/** The point of the board at radius `r`, `deg` degrees clockwise from 12 o'clock. */
export const polar = (r: number, deg: number): [number, number] => [C + r * Math.sin((deg * Math.PI) / 180), C - r * Math.cos((deg * Math.PI) / 180)];
/** The middle of a segment. */
export const middleOf = (s: Segment): [number, number] => polar((TRACK[s.ring].r0 + TRACK[s.ring].r1) / 2, (360 / SEGMENTS[s.ring].length) * (s.index + 0.5));
