import type { ImageSourcePropType } from 'react-native';

/** Soft lights in every colour, to lie behind numbers and things (painted by scripts/art/premium/pack.py). */
export const GLOW = {
  blue: require('../../assets/premium/glow-blue.webp'),
  cyan: require('../../assets/premium/glow-cyan.webp'),
  green: require('../../assets/premium/glow-green.webp'),
  gold: require('../../assets/premium/glow-gold.webp'),
  orange: require('../../assets/premium/glow-orange.webp'),
  red: require('../../assets/premium/glow-red.webp'),
  pink: require('../../assets/premium/glow-pink.webp'),
  violet: require('../../assets/premium/glow-violet.webp'),
  white: require('../../assets/premium/glow-white.webp'),
} as const satisfies Record<string, ImageSourcePropType>;
export type GlowName = keyof typeof GLOW;
