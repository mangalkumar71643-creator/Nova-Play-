import { Platform } from 'react-native';

/* The pictures of Aviator: made in scripts/art/aviator/b3d. */
export const ART = {
  sky: require('../../../assets/aviator/sky.webp'),
  stars: require('../../../assets/aviator/stars.webp'),
  rays: require('../../../assets/aviator/rays.webp'),
  cloudFar: require('../../../assets/aviator/cloud-far.webp'),
  cloudNear: require('../../../assets/aviator/cloud-near.webp'),
  trail: require('../../../assets/aviator/trail.webp'),
  plane: require('../../../assets/aviator/plane.webp'),
  away: require('../../../assets/aviator/away.webp'),
  disc: require('../../../assets/aviator/disc.webp'),
  engine: require('../../../assets/aviator/engine.webp'),
  propeller: require('../../../assets/aviator/propeller.webp'),
  logo: require('../../../assets/aviator/logo.webp'),
  white: require('../../../assets/aviator/num-white.webp'),
  red: require('../../../assets/aviator/num-red.webp'),
};
/** The light behind the number, one picture a tier: below 2x, from 2x, from 10x, and when the plane has gone. */
export const GLOWS = [
  require('../../../assets/aviator/glow-blue.webp'),
  require('../../../assets/aviator/glow-violet.webp'),
  require('../../../assets/aviator/glow-pink.webp'),
  require('../../../assets/aviator/glow-red.webp'),
];

export const FILL = { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' } as const;

export const BACK = '#08080B';
export const PANEL = '#1B1C20';
export const DARK = '#101115';
export const TEXT = '#FFFFFF';
export const DIM = '#8B8D97';
export const GREEN = '#35C12E';
export const GOLD = '#F5B942';

/** The colour of a multiplier: blue below 2x, violet from 2x, magenta from 10x. */
export const colorOf = (x: number) => (x >= 10 ? '#F03FBE' : x >= 2 ? '#A566FF' : '#35B5FF');
export const fmtX = (x: number | string) => `${Number(x).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}x`;
export const money = (n: number | string) => Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** The size at which a short line of figures fits into its room; the website has no "shrink to fit" of its own. */
export function fitSize(text: string, room: number, size: number): number {
  let em = 0;
  for (const c of text) em += c === '.' || c === ',' ? 0.31 : 0.72;
  return Math.min(size, Math.floor((room / em) * 2) / 2);
}
/** "02.01.27" */
export const dayOf = (iso: string) => {
  const d = new Date(iso);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(d.getDate())}.${two(d.getMonth() + 1)}.${two(d.getFullYear() % 100)}`;
};
export const timeOf = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** On the web a picture is fetched when it is first drawn; asking for the plane's films early keeps them from popping in late. */
export function fetchEarly() {
  if (Platform.OS !== 'web') return;
  for (const src of [ART.plane, ART.away, ART.red, ART.trail]) {
    const uri = typeof src === 'string' ? src : ((src as { uri?: string; default?: string }).uri ?? (src as { default?: string }).default);
    if (uri) new (window as unknown as { Image: new () => { src: string } }).Image().src = uri;
  }
}
