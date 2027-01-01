// Written by scripts/art/garuda/garuda_layers.py: where each part of the Garuda sits, in units of the 412-wide machine.
import type { ImageSourcePropType } from 'react-native';

export type GarudaPart = { name: string; wing?: 'l' | 'r'; ring: number; img: ImageSourcePropType; x: number; y: number; w: number; h: number };

export const HERO_W = 405.67;
export const HERO_H = 285.66;
/** The shoulders, where the wings turn. */
export const PIVOT_L = [172.59, 138.2] as const;
export const PIVOT_R = [234.08, 140.18] as const;
/** How far out each ring of a wing lies: 0 the shoulder, 1 the tips. */
export const RINGS = [0.060, 0.239, 0.308, 0.378, 0.445, 0.509, 0.571, 0.633, 0.693, 0.752, 0.810, 0.869, 0.927, 0.978];
export const EYES = [[189.61, 116.05], [207.96, 116.05]];
/** Where his jewels flash: x, y, size, and when (0..1 of the slow clock). */
export const SPARKS = [[199.37, 62.82, 1.0, 0.06], [188.46, 175.56, 0.95, 0.24], [186.14, 228.79, 1.1, 0.47], [259.87, 178.54, 0.8, 0.66], [211.6, 228.13, 0.7, 0.82], [39.01, 39.67, 0.9, 0.36], [370.3, 42.98, 0.9, 0.92]];

export const PARTS: GarudaPart[] = [
  { name: 'wing-l0', wing: 'l', ring: 0, img: require('../../../assets/garuda/parts/wing-l0.webp'), x: 128.61, y: 99.52, w: 45.63, h: 81.33 },
  { name: 'wing-l1', wing: 'l', ring: 1, img: require('../../../assets/garuda/parts/wing-l1.webp'), x: 116.05, y: 92.24, w: 49.59, h: 101.17 },
  { name: 'wing-l2', wing: 'l', ring: 2, img: require('../../../assets/garuda/parts/wing-l2.webp'), x: 103.49, y: 86.95, w: 57.2, h: 114.73 },
  { name: 'wing-l3', wing: 'l', ring: 3, img: require('../../../assets/garuda/parts/wing-l3.webp'), x: 90.92, y: 80.67, w: 68.44, h: 121.01 },
  { name: 'wing-l4', wing: 'l', ring: 4, img: require('../../../assets/garuda/parts/wing-l4.webp'), x: 79.02, y: 75.71, w: 50.59, h: 119.02 },
  { name: 'wing-l5', wing: 'l', ring: 5, img: require('../../../assets/garuda/parts/wing-l5.webp'), x: 67.78, y: 69.76, w: 44.96, h: 100.84 },
  { name: 'wing-l6', wing: 'l', ring: 6, img: require('../../../assets/garuda/parts/wing-l6.webp'), x: 57.53, y: 63.15, w: 45.63, h: 92.24 },
  { name: 'wing-l7', wing: 'l', ring: 7, img: require('../../../assets/garuda/parts/wing-l7.webp'), x: 47.94, y: 57.53, w: 45.63, h: 82.99 },
  { name: 'wing-l8', wing: 'l', ring: 8, img: require('../../../assets/garuda/parts/wing-l8.webp'), x: 41.66, y: 51.58, w: 42.65, h: 70.75 },
  { name: 'wing-l9', wing: 'l', ring: 9, img: require('../../../assets/garuda/parts/wing-l9.webp'), x: 34.05, y: 45.63, w: 41, h: 66.12 },
  { name: 'wing-l10', wing: 'l', ring: 10, img: require('../../../assets/garuda/parts/wing-l10.webp'), x: 27.11, y: 39.67, w: 39.34, h: 55.88 },
  { name: 'wing-l11', wing: 'l', ring: 11, img: require('../../../assets/garuda/parts/wing-l11.webp'), x: 24.47, y: 34.05, w: 33.06, h: 51.91 },
  { name: 'wing-l12', wing: 'l', ring: 12, img: require('../../../assets/garuda/parts/wing-l12.webp'), x: 20.5, y: 28.76, w: 28.1, h: 45.3 },
  { name: 'wing-l13', wing: 'l', ring: 13, img: require('../../../assets/garuda/parts/wing-l13.webp'), x: 20.5, y: 27.77, w: 19.18, h: 26.78 },
  { name: 'wing-r0', wing: 'r', ring: 0, img: require('../../../assets/garuda/parts/wing-r0.webp'), x: 232.1, y: 101.83, w: 46.29, h: 80.01 },
  { name: 'wing-r1', wing: 'r', ring: 1, img: require('../../../assets/garuda/parts/wing-r1.webp'), x: 242.02, y: 94.56, w: 48.93, h: 100.84 },
  { name: 'wing-r2', wing: 'r', ring: 2, img: require('../../../assets/garuda/parts/wing-r2.webp'), x: 246.98, y: 90.59, w: 56.54, h: 112.74 },
  { name: 'wing-r3', wing: 'r', ring: 3, img: require('../../../assets/garuda/parts/wing-r3.webp'), x: 248.3, y: 84.64, w: 67.78, h: 118.69 },
  { name: 'wing-r4', wing: 'r', ring: 4, img: require('../../../assets/garuda/parts/wing-r4.webp'), x: 280.04, y: 81, w: 47.94, h: 113.73 },
  { name: 'wing-r5', wing: 'r', ring: 5, img: require('../../../assets/garuda/parts/wing-r5.webp'), x: 296.24, y: 75.38, w: 42.98, h: 101.5 },
  { name: 'wing-r6', wing: 'r', ring: 6, img: require('../../../assets/garuda/parts/wing-r6.webp'), x: 306.49, y: 69.43, w: 43.64, h: 90.92 },
  { name: 'wing-r7', wing: 'r', ring: 7, img: require('../../../assets/garuda/parts/wing-r7.webp'), x: 316.41, y: 63.48, w: 43.64, h: 83.32 },
  { name: 'wing-r8', wing: 'r', ring: 8, img: require('../../../assets/garuda/parts/wing-r8.webp'), x: 325.99, y: 57.86, w: 40.67, h: 71.75 },
  { name: 'wing-r9', wing: 'r', ring: 9, img: require('../../../assets/garuda/parts/wing-r9.webp'), x: 334.92, y: 51.91, w: 39.67, h: 69.1 },
  { name: 'wing-r10', wing: 'r', ring: 10, img: require('../../../assets/garuda/parts/wing-r10.webp'), x: 343.85, y: 45.96, w: 38.35, h: 55.88 },
  { name: 'wing-r11', wing: 'r', ring: 11, img: require('../../../assets/garuda/parts/wing-r11.webp'), x: 352.78, y: 39.67, w: 33.39, h: 52.9 },
  { name: 'wing-r12', wing: 'r', ring: 12, img: require('../../../assets/garuda/parts/wing-r12.webp'), x: 361.37, y: 34.38, w: 28.76, h: 47.28 },
  { name: 'wing-r13', wing: 'r', ring: 13, img: require('../../../assets/garuda/parts/wing-r13.webp'), x: 369.97, y: 33.39, w: 20.17, h: 27.77 },
  { name: 'body', ring: 0, img: require('../../../assets/garuda/parts/body.webp'), x: 119.36, y: 131.26, w: 163.66, h: 154.4 },
  { name: 'head', ring: 0, img: require('../../../assets/garuda/parts/head.webp'), x: 170.93, y: 60.5, w: 54.88, h: 93.9 },
];
