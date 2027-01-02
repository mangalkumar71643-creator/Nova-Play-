import type { ImageSourcePropType } from 'react-native';
import type { Track } from '../../components/motion/Motion';

/*
 * Money Coming's pictures and measures. The pictures are 3D renders of our own (scripts/art/moneycoming/b3d): a gold slot machine with a
 * great wheel on top. Everything is measured in units of a 412-wide machine; the screen turns them into pixels.
 */

export const A = {
  wall: require('../../../assets/moneycoming/wall.webp'),
  lightsA: require('../../../assets/moneycoming/lights-a.webp'),
  lightsB: require('../../../assets/moneycoming/lights-b.webp'),
  top: require('../../../assets/moneycoming/top.webp'),
  disc: require('../../../assets/moneycoming/disc.webp'),
  wedge: require('../../../assets/moneycoming/wedge.webp'),
  gloss: require('../../../assets/moneycoming/gloss.webp'),
  hub: require('../../../assets/moneycoming/hub.webp'),
  hand: require('../../../assets/moneycoming/hand.webp'),
  bulbsA: require('../../../assets/moneycoming/bulbs-a.webp'),
  bulbsB: require('../../../assets/moneycoming/bulbs-b.webp'),
  logo: require('../../../assets/moneycoming/logo.webp'),
  panel: require('../../../assets/moneycoming/panel.webp'),
  drums: require('../../../assets/moneycoming/drums.webp'),
  band: require('../../../assets/moneycoming/band.webp'),
  shade: require('../../../assets/moneycoming/shade.webp'),
  frame: require('../../../assets/moneycoming/frame.webp'),
  spin: require('../../../assets/moneycoming/spin.webp'),
  stop: require('../../../assets/moneycoming/stop.webp'),
  arrow: require('../../../assets/moneycoming/arrow.webp'),
  bet: require('../../../assets/moneycoming/btn-bet.webp'),
  auto: require('../../../assets/moneycoming/btn-auto.webp'),
  autoOn: require('../../../assets/moneycoming/btn-auto-on.webp'),
  turbo: require('../../../assets/moneycoming/btn-turbo.webp'),
  turboOn: require('../../../assets/moneycoming/btn-turbo-on.webp'),
  coin: require('../../../assets/moneycoming/coin.webp'),
  halo: require('../../../assets/garuda/halo.webp'),
  rays: require('../../../assets/garuda/rays.webp'),
};
/** What runs on the reels: the figures of the three green ones and the badges of the gold one ('' = a blank). */
export const SYMBOLS: Record<string, ImageSourcePropType | null> = {
  '': null,
  '1': require('../../../assets/moneycoming/n1.webp'),
  '5': require('../../../assets/moneycoming/n5.webp'),
  '10': require('../../../assets/moneycoming/n10.webp'),
  '0': require('../../../assets/moneycoming/n0.webp'),
  '00': require('../../../assets/moneycoming/n00.webp'),
  X2: require('../../../assets/moneycoming/b2x.webp'),
  X5: require('../../../assets/moneycoming/b5x.webp'),
  X10: require('../../../assets/moneycoming/b10x.webp'),
  RESPIN: require('../../../assets/moneycoming/brespin.webp'),
  WHEEL: require('../../../assets/moneycoming/bwheel.webp'),
};
/** What the wheel stopped on, in big letters. */
export const TIMES: Record<number, ImageSourcePropType> = {
  2: require('../../../assets/moneycoming/x2.webp'),
  3: require('../../../assets/moneycoming/x3.webp'),
  5: require('../../../assets/moneycoming/x5.webp'),
  8: require('../../../assets/moneycoming/x8.webp'),
  20: require('../../../assets/moneycoming/x20.webp'),
};
export const TITLES: Record<string, ImageSourcePropType> = {
  'BIG WIN': require('../../../assets/garuda/win-big.webp'),
  'MEGA WIN': require('../../../assets/garuda/win-mega.webp'),
  'SUPER WIN': require('../../../assets/garuda/win-super.webp'),
};
export const GOLD = '#FFD45A';

// ---------- measures ----------
export const U_W = 412;
/** The arch with the wheel; the middle of the wheel in it. */
export const TOP_H = 336;
export const WHEEL = { x: 206, y: 168, d: 244 };
export const LOGO = { x: 41, y: 283, w: 330, h: 72 };
/** The board under the arch: the glass with the words, the row of badges. */
export const PANEL = { y: 330, h: 92, glass: { x: 34, y: 345, w: 344, h: 28 }, badgeY: 394, badgeGap: 66 };
export const BADGES = ['X2', 'X5', 'X10', 'RESPIN', 'WHEEL'] as const;
export const FRAME = { y: 418, h: 132 };
/** The window of the reels; three rows lie `ROW` apart, the middle one in the middle of the window. */
export const WINDOW = { x: 21, y: 433, w: 370, h: 102 };
export const ROW = 62;
export const REELS = [
  { x: 0, w: 87 },
  { x: 90, w: 87 },
  { x: 180, w: 87 },
  { x: 286, w: 84 },
];
export const MACHINE_H = FRAME.y + FRAME.h;

// ---------- what moves, and how (components/motion) ----------
export const steps = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n);
/** The way of a spring from 0 to 1: quickly there, a little past it and back. */
const spring = (t: number) => 1 - Math.exp(-7 * t) * (Math.cos(11 * t) + (7 / 11) * Math.sin(11 * t));

/** The tiles of the wall that light up and go out again. */
export const TWINKLE = { twinkle: 5200 };
export const LIGHTS: Track[][] = [0, 0.5].map((ahead) => [{ clock: 'twinkle', ahead, at: steps(16), opacity: (t) => 0.5 - 0.5 * Math.cos(2 * Math.PI * t) }]);
/** The bulbs of the ring take turns: slowly at rest, quickly while the wheel runs and on a win. */
export const SLOW = { blink: 1500 };
export const QUICK = { blink: 320 };
export const BULBS: Track[][] = [
  [{ clock: 'blink', at: [0, 0.06, 0.5, 0.56, 1], opacity: (t) => (t >= 0.06 && t <= 0.5 ? 1 : 0.12) }],
  [{ clock: 'blink', at: [0, 0.06, 0.5, 0.56, 1], opacity: (t) => (t >= 0.06 && t <= 0.5 ? 0.12 : 1) }],
];
/** The hand over the wheel gives way to every pin that passes. */
export const FLICK: Track[] = [{ clock: 'flick', at: [0, 0.3, 1], rotate: (t) => (t === 0.3 ? 13 : 0) }];
/** The field that won, the line that won, a badge that counts: they flare up and stay lit. */
const FLARES = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4];
const flare = (v: number) => (v % 1 ? 1 : v === 0 ? 0 : v === 4 ? 0.9 : 0.35);
export const WEDGE: Track[] = [{ clock: 'wedge', at: FLARES, opacity: flare }];
export const LINE: Track[] = [{ clock: 'line', at: FLARES, opacity: flare }];
export const BADGE: Track[] = [{ clock: 'badge', at: FLARES, scale: (v) => (v % 1 ? 1.28 : v === 4 ? 1.12 : 1) }];
export const BADGE_LIGHT: Track[] = [{ clock: 'badge', at: FLARES, opacity: flare }];
/** The multiplier that springs up over the wheel. */
export const POP: Track[] = [{ clock: 'pop', at: steps(30), scale: (t) => 0.3 + 0.7 * spring(t), opacity: (t) => Math.min(1, 5 * t) }];
/** The light that breathes round the button while it waits for a press, and the press itself. */
export const BREATH = { breath: 2200 };
export const GLOW: Track[] = [
  { clock: 'waiting', at: [0, 1], opacity: (v) => v },
  { clock: 'breath', at: steps(24), opacity: (t) => 0.5 - 0.3 * Math.cos(2 * Math.PI * t), scale: (t) => 0.99 - 0.05 * Math.cos(2 * Math.PI * t) },
];
export const PRESSED: Track[] = [{ clock: 'press', at: [0, 1], scale: (v) => 1 - 0.06 * v }];
export const BIG_POP: Track[] = [{ clock: 'big', at: steps(30), scale: (t) => 0.3 + 0.7 * spring(t), opacity: (t) => Math.min(1, 5 * t) }];
export const BIG_RAYS: Track[] = [
  { clock: 'big', at: [0, 1], opacity: (v) => v },
  { clock: 'shower', at: [0, 1], rotate: (v) => 70 * v },
];

/** The coins that jump out of the reels on a win and the ones that rain on a big win. `k` = pixels a unit. */
export const BURST_MS = 1250;
export const RAIN_MS = 2800;
const BURST = Array.from({ length: 16 }, (_, i) => {
  const side = i % 2 ? 1 : -1;
  const r = ((i * 37) % 16) / 16;
  return {
    x: 206 + side * (10 + 70 * r),
    vx: side * (40 + 150 * (((i * 5) % 16) / 16)),
    up: 190 + 150 * (((i * 11) % 16) / 16),
    size: 22 + (i % 4) * 5,
    wait: ((i * 7) % 8) / 60,
    turns: 1.5 + (i % 5) * 0.4,
  };
});
export function burstOf(k: number) {
  const y0 = WINDOW.y + WINDOW.h / 2;
  return BURST.map(({ x, vx, up, size, wait, turns }) => {
    const d = size * k;
    const time = (v: number) => Math.max(0, (v - wait) / (1 - wait));
    const at = [
      0,
      ...(wait ? [wait] : []),
      ...steps(14)
        .slice(1)
        .map((t) => wait + t * (1 - wait)),
    ];
    const tracks: Track[] = [
      { clock: 'burst', at, x: (v) => vx * k * time(v), y: (v) => k * (-up * 2.6 * time(v) + up * 3.5 * time(v) ** 2), opacity: (v) => (v <= wait ? 0 : Math.min(1, 7 * (1 - time(v)))) },
      { clock: 'burst', at: steps(Math.round(turns * 14)), scaleX: (v) => Math.cos(2 * Math.PI * turns * v) },
    ];
    return { box: { left: x * k - d / 2, top: y0 * k - d / 2, width: d, height: d }, tracks };
  });
}
const RAIN = Array.from({ length: 26 }, (_, i) => ({ x: ((i * 41) % 100) / 100, size: 22 + ((i * 3) % 4) * 6, wait: ((i * 7) % 10) / 24, turns: 2 + i * 0.11 }));
const FALL = 0.58;
/** How far down a piece is, a part `t` of its way through the fall: faster and faster. */
const fall = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 0.45 * t + 0.55 * t * t);
export function rainOf(w: number, h: number, k: number) {
  return RAIN.map(({ x, size, wait, turns }) => {
    const d = size * k;
    const tracks: Track[] = [
      { clock: 'shower', at: [...(wait ? [0] : []), ...steps(8).map((t) => wait + FALL * t), 1], y: (v) => fall((v - wait) / FALL) * (h + 2 * d) },
      { clock: 'shower', at: steps(Math.round(turns * 14)), scaleX: (v) => Math.cos(2 * Math.PI * turns * v) },
    ];
    return { box: { left: x * (w - d), top: -d, width: d, height: d }, tracks };
  });
}

/** The size a text of this length fits `room` in (Montserrat Black; a figure takes about 0.72 of its height). */
export function fitSize(text: string, room: number, size: number): number {
  let em = 0;
  for (const c of text) em += '.,:· '.includes(c) ? 0.33 : 0.72;
  return Math.min(size, Math.floor((room / em) * 2) / 2);
}
