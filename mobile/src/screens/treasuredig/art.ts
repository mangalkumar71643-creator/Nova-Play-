import type { ImageSourcePropType } from 'react-native';
import type { Track } from '../../components/motion/Motion';

/*
 * Treasure Dig's pictures and measures. The pictures are 3D renders of our own (scripts/art/treasuredig/b3d): a beach in the evening sun,
 * seen from above at a slant, so that a piece looks the same wherever it lies. Lengths are units of a 412-wide screen; the screen turns
 * them into pixels.
 */

export const A = {
  beach: require('../../../assets/treasuredig/beach.webp'),
  wash0: require('../../../assets/treasuredig/wash0.webp'),
  wash1: require('../../../assets/treasuredig/wash1.webp'),
  crest: require('../../../assets/treasuredig/crest.webp'),
  glint0: require('../../../assets/treasuredig/glint0.webp'),
  glint1: require('../../../assets/treasuredig/glint1.webp'),
  palmL0: require('../../../assets/treasuredig/palm-l0.webp'),
  palmL1: require('../../../assets/treasuredig/palm-l1.webp'),
  palmR0: require('../../../assets/treasuredig/palm-r0.webp'),
  palmR1: require('../../../assets/treasuredig/palm-r1.webp'),
  shade: require('../../../assets/treasuredig/shade.webp'),
  shovel: require('../../../assets/treasuredig/shovel.webp'),
  spray: require('../../../assets/treasuredig/spray.webp'),
  puff: require('../../../assets/treasuredig/puff.webp'),
  crab: require('../../../assets/treasuredig/crab.webp'),
  chest: require('../../../assets/treasuredig/chest.webp'),
  coin: require('../../../assets/treasuredig/coin.webp'),
  blob: require('../../../assets/treasuredig/blob.webp'),
  glow: require('../../../assets/treasuredig/glow.webp'),
  rays: require('../../../assets/treasuredig/rays.webp'),
  spark: require('../../../assets/treasuredig/spark.webp'),
  sign: require('../../../assets/treasuredig/sign.webp'),
  board: require('../../../assets/treasuredig/board.webp'),
  panel: require('../../../assets/treasuredig/panel.webp'),
  tag0: require('../../../assets/treasuredig/tag0.webp'),
  tag1: require('../../../assets/treasuredig/tag1.webp'),
  tag2: require('../../../assets/treasuredig/tag2.webp'),
  mode0: require('../../../assets/treasuredig/mode0.webp'),
  mode1: require('../../../assets/treasuredig/mode1.webp'),
  bet: require('../../../assets/treasuredig/bet.webp'),
  round: require('../../../assets/treasuredig/round.webp'),
  dig: require('../../../assets/treasuredig/btn-dig.webp'),
  cash: require('../../../assets/treasuredig/btn-cash.webp'),
  pick: require('../../../assets/treasuredig/btn-wait.webp'),
  wCrab: require('../../../assets/treasuredig/w-crab.webp'),
};
/** The sand of a place: four heaps (which one a place has says nothing about what is in it), and what digging makes of it. */
export const HEAPS: ImageSourcePropType[] = [
  require('../../../assets/treasuredig/heap0.webp'),
  require('../../../assets/treasuredig/heap1.webp'),
  require('../../../assets/treasuredig/heap2.webp'),
  require('../../../assets/treasuredig/heap3.webp'),
];
export const HALF: ImageSourcePropType[] = [require('../../../assets/treasuredig/half0.webp'), require('../../../assets/treasuredig/half1.webp')];
export const HOLES: ImageSourcePropType[] = [require('../../../assets/treasuredig/hole0.webp'), require('../../../assets/treasuredig/hole1.webp')];
/** The front wall of each hole (and of the half-dug one): drawn over what sits in it. */
export const RIMS: ImageSourcePropType[] = [require('../../../assets/treasuredig/rim0.webp'), require('../../../assets/treasuredig/rim1.webp')];
export const HALF_RIM: ImageSourcePropType = require('../../../assets/treasuredig/rim2.webp');

export type Loot = 'coins' | 'pearl' | 'ruby' | 'emerald' | 'diamond' | 'crown' | 'chest';
/** What turns up. */
export const LOOT: Record<Loot, ImageSourcePropType> = {
  coins: require('../../../assets/treasuredig/coins.webp'),
  pearl: require('../../../assets/treasuredig/pearl.webp'),
  ruby: require('../../../assets/treasuredig/ruby.webp'),
  emerald: require('../../../assets/treasuredig/emerald.webp'),
  diamond: require('../../../assets/treasuredig/diamond.webp'),
  crown: require('../../../assets/treasuredig/crown.webp'),
  chest: require('../../../assets/treasuredig/chest-small.webp'),
};
const KINDS: Loot[] = ['coins', 'pearl', 'ruby', 'emerald', 'diamond', 'crown'];
/** The kind of the n-th find (1, 2, ...) of `all`: dearer and dearer, the chest at the end. It is decoration; the multiplier pays. */
export const lootOf = (n: number, all: number): Loot => (n >= all ? 'chest' : KINDS[Math.min(KINDS.length - 1, Math.floor(((n - 1) * KINDS.length) / (all - 1)))]);

/** How a dig ended, in big letters: the picture and its size in units. */
export const WORDS = {
  cash: { img: require('../../../assets/treasuredig/w-cash.webp') as ImageSourcePropType, w: 320 * 0.94, h: 46 * 1.34 * 0.94, text: 'CASHED OUT!' },
  clear: { img: require('../../../assets/treasuredig/w-clear.webp') as ImageSourcePropType, w: 372 * 0.94, h: 42 * 1.34 * 0.94, text: 'ISLAND CLEARED!' },
  max: { img: require('../../../assets/treasuredig/w-max.webp') as ImageSourcePropType, w: 276, h: 54 * 1.34, text: 'MAX WIN!' },
};
export const GOLD = '#FFD45A';
export const CREAM = '#FFF3DC';

// ---------- measures ----------
export const U_W = 412;
export const COLS = 4;
/** One place of the board: how far apart they lie (the rows come closer on a low screen), and the picture of its sand. */
export const PITCH = { x: 94, low: 68, high: 86 };
export const PATCH = { w: 116, h: 100 };
/** The little finds: the picture and the height of its middle above the spot it stands on. */
export const FIND = { w: 96 * 0.86, h: 84 * 0.86, up: 20 * 0.86 - 9 };
/** The films: one picture's size, how many, how many in a row of the sheet, and where its middle lies from the spot (x, y down). */
export const SHOVEL = { w: 136, h: 136, n: 12, cols: 4, x: 20, y: -44 };
export const SPRAY = { w: 168, h: 150, n: 12, cols: 4, x: -6, y: -42 };
export const CRAB = { w: 110, h: 92, n: 12, cols: 4, x: 0, y: -30 };
export const CHEST = { w: 200, h: 190, n: 8, cols: 4, x: 0, y: -62 };
export const COIN = { n: 12, cols: 4 };

/** The beach's picture, and what moves on it. In it x goes right from its middle and y up; the board's top lies at y = 70. */
export const BEACH = { w: 520, h: 740, up: 360, board: 70 };
export const PALMS = [
  { x: -202, y: 198, low: A.palmL0, high: A.palmL1 },
  { x: 199, y: 206, low: A.palmR0, high: A.palmR1 },
];
export const CROWN = { w: 250, h: 220 };

/** The sign with the game's name, the board under it, the panel with the controls. */
export const SIGN = { w: 240, h: 202.67, rope: 104.67 };
export const PLANK = { w: 220, h: 42, face: 13 };
export const PANEL = { w: 480, h: 232, need: 206 };

/** Where everything lies, in units, for a screen of W x H pixels with these insets. `k` = pixels a unit. */
export function layout(W: number, H: number, insetTop: number, insetBottom: number) {
  const k = Math.min(W / U_W, (H - insetTop - insetBottom) / 612, 1.5);
  const wide = W / k;
  const high = H / k;
  const top = insetTop / k;
  const foot = insetBottom / k;
  const panelY = high - foot - PANEL.need;
  const head = top + 46;
  // what is left between the header and the panel goes to the sign (with its little board) and the rows of heaps
  const free = panelY - head;
  const sign = Math.max(0.6, Math.min(1.06, (free - 4 * PITCH.low - 14) / 190));
  const signH = (SIGN.h - SIGN.rope + PLANK.h - 8) * sign;
  const row = Math.max(PITCH.low, Math.min(PITCH.high, (free - signH - 12) / 4.1));
  const slack = Math.max(0, free - signH - 4 * row);
  const signY = head - SIGN.rope * sign + Math.min(14, slack * 0.12);
  const plankY = signY + (SIGN.h - 6) * sign;
  const boardY = Math.round(head + signH + slack * 0.6);
  // the beach hangs on the board's top; it grows where the sea would not reach the top of the screen
  const beach = Math.max(1, (boardY + 2) / (BEACH.up - BEACH.board), (high - boardY - PANEL.need - foot + 30) / (BEACH.h - BEACH.up + BEACH.board));
  return { k, wide, high, left: (wide - U_W) / 2, sign, signY, plankY, row, boardY, beach, panelY, foot, top };
}
export type Layout = ReturnType<typeof layout>;
/** The middle of place i (0-15, row by row) in units of the 412-wide middle of the screen. */
export const spotOf = (i: number, L: Layout) => ({ x: U_W / 2 + ((i % COLS) - (COLS - 1) / 2) * PITCH.x, y: L.boardY + L.row * (Math.floor(i / COLS) + 0.5) + 2 });

// ---------- what moves, and how (components/motion) ----------
export const steps = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n);
const SIN = (t: number) => Math.sin(2 * Math.PI * t);
const ease = (t: number) => t * t * (3 - 2 * t);
const clamp = (t: number) => Math.max(0, Math.min(1, t));
/** The way of a spring from 0 to 1: quickly there, a little past it and back. */
const spring = (t: number) => 1 - Math.exp(-7 * t) * (Math.cos(11 * t) + (7 / 11) * Math.sin(11 * t));
/** Straight lines between the corners [moment, value]. */
const line = (corners: readonly (readonly [number, number])[]) => (v: number) => {
  for (let i = 1; i < corners.length; i++) {
    const [t1, b] = corners[i];
    const [t0, a] = corners[i - 1];
    if (v <= t1) return a + ((b - a) * (v - t0)) / (t1 - t0 || 1);
  }
  return corners[corners.length - 1][1];
};

const SNAP = 0.000001; // so short that no frame ever falls between two pictures
/** A film on a sheet: its window shows one picture at a time. `w` x `h` = a picture in pixels. */
export function film(clock: string, f: { n: number; cols: number }, w: number, h: number, more?: Pick<Track, 'times' | 'ahead'>): Track[] {
  const at: number[] = [0];
  for (let i = 1; i < f.n; i++) at.push(i / f.n - SNAP, i / f.n);
  at.push(1);
  const pic = (v: number) => Math.min(f.n - 1, Math.floor(v * f.n + SNAP * f.n * 0.75));
  return [{ clock, at, x: (v) => -(pic(v) % f.cols) * w, y: (v) => -Math.floor(pic(v) / f.cols) * h, ...more }];
}

/** The sea and the wind: they go on as long as the screen is in sight. */
export const LIVING = { tide: 6800, roll: 10400, twinkle: 2600, wind: 6200, snap: 840, call: 1700 };
export function seaOf(k: number) {
  const tide = (ahead: number): Track[] => [
    {
      clock: 'tide',
      ahead,
      at: steps(36),
      y: (t) => k * (t < 0.42 ? -40 * (1 - t / 0.42) ** 2 : -40 * ((t - 0.42) / 0.58) ** 1.7),
      opacity: (t) => (t < 0.12 ? t / 0.12 : t < 0.48 ? 1 : 1 - ease((t - 0.48) / 0.52)),
    },
  ];
  const roll = (ahead: number): Track[] => [
    {
      clock: 'roll',
      ahead,
      at: steps(28),
      y: (t) => k * 120 * (0.82 * t + 0.18 * t * t),
      scale: (t) => 0.95 + 0.08 * t,
      opacity: (t) => (t < 0.3 ? 0.9 * ease(t / 0.3) : t < 0.72 ? 0.9 : 0.9 * (1 - ease((t - 0.72) / 0.28))),
    },
  ];
  return { washes: [tide(0), tide(0.5)], crests: [roll(0), roll(0.5)] };
}
export const GLINTS: Track[][] = [0, 0.5].map((ahead) => [{ clock: 'twinkle', ahead, at: steps(16), opacity: (t) => 0.5 + 0.5 * SIN(t) }]);
/** The fronds: those below lag a little behind those above. */
export const FRONDS: Track[][] = [
  [{ clock: 'wind', at: steps(24), rotate: (t) => 1.3 * SIN(t - 0.1) + 0.4 * SIN(2 * t) }],
  [{ clock: 'wind', at: steps(24), rotate: (t) => 2.1 * SIN(t) + 0.6 * SIN(2 * t + 0.2) }],
  [{ clock: 'wind', at: steps(24), rotate: (t) => 1.2 * SIN(t + 0.25) + 0.5 * SIN(2 * t) }],
  [{ clock: 'wind', at: steps(24), rotate: (t) => 1.9 * SIN(t + 0.35) + 0.6 * SIN(2 * t + 0.1) }],
];
export const shadeOf = (k: number): Track[] => [{ clock: 'wind', at: steps(24), x: (t) => 3.4 * k * SIN(t), y: (t) => 1.4 * k * SIN(t + 0.2), rotate: (t) => 0.7 * SIN(t) }];
/** The sign hangs on its ropes. */
export const SWING: Track[] = [{ clock: 'wind', at: steps(24), rotate: (t) => 0.55 * SIN(t + 0.5) }];
/** The heaps that can be dug call for it. */
export const CALL: Track[] = [
  { clock: 'calling', at: [0, 1], opacity: (v) => v },
  { clock: 'call', at: steps(16), opacity: (t) => 0.34 - 0.34 * Math.cos(2 * Math.PI * t) },
];

/** The shovel is there while the level `shovel` stands at 1. */
export const SHOWN: Track[] = [{ clock: 'shovel', at: [0, 1], opacity: (v) => v }];
export const SPRAY_MS = 620;
export const sprayed = (clock: string): Track[] => [{ clock, at: [0, SNAP, 0.72, 1], opacity: (v) => (v <= 0 || v >= 1 ? 0 : 1) }];
export const PUFF_MS = 760;
export const puffOf = (k: number): Track[] => [
  { clock: 'puff', at: [0, SNAP, 0.15, 0.4, 0.7, 1], scale: (v) => 0.5 + 0.9 * (1 - (1 - v) ** 2), y: (v) => -20 * k * v, opacity: (v) => (v <= 0 ? 0 : 0.8 * (1 - v) ** 1.3) },
];

/** A find comes up out of the hole, and the light round it. */
export const RISE_MS = 560;
const RISE = line([
  [0, 56],
  [0.14, 30],
  [0.3, -6],
  [0.44, -19],
  [0.56, -14],
  [0.7, 0],
  [0.8, -4],
  [0.9, 0],
  [1, 0],
]);
export const riseOf = (k: number): Track[] => [
  {
    clock: 'find',
    at: [0, 0.02, 0.07, 0.14, 0.22, 0.3, 0.37, 0.44, 0.5, 0.56, 0.63, 0.7, 0.75, 0.8, 0.85, 0.9, 1],
    y: (v) => k * RISE(v),
    scale: line([
      [0, 0.5],
      [0.3, 1],
      [0.44, 1.12],
      [0.7, 0.97],
      [0.8, 1.02],
      [1, 1],
    ]),
    opacity: (v) => (v < 0.02 ? 0 : 1),
  },
];
export const LIGHT: Track[] = [
  {
    clock: 'find',
    at: [0, 0.2, 0.45, 1],
    opacity: line([
      [0, 0],
      [0.2, 0.3],
      [0.45, 1],
      [1, 0.5],
    ]),
    scale: line([
      [0, 0.3],
      [0.45, 1.2],
      [1, 0.95],
    ]),
  },
];
export const SHINE_MS = 1250;
export const RAYS: Track[] = [
  {
    clock: 'shine',
    at: [0, 0.12, 0.3, 0.6, 1],
    opacity: line([
      [0, 0],
      [0.12, 0],
      [0.3, 0.95],
      [0.6, 0.6],
      [1, 0],
    ]),
    rotate: (v) => 60 * v,
    scale: line([
      [0, 0.4],
      [0.3, 1],
      [1, 1.1],
    ]),
  },
];
/** What the find brought the multiplier to, rising from it. */
export const tagOf = (k: number): Track[] => [
  {
    clock: 'shine',
    at: [0, 0.16, 0.24, 0.32, 0.4, 0.78, 1],
    y: (v) =>
      -k *
      line([
        [0, 0],
        [0.16, 0],
        [0.32, 16],
        [0.78, 22],
        [1, 34],
      ])(v),
    scale: line([
      [0, 0.4],
      [0.16, 0.4],
      [0.32, 1.18],
      [0.4, 1],
      [1, 1],
    ]),
    opacity: line([
      [0, 0],
      [0.16, 0],
      [0.24, 1],
      [0.78, 1],
      [1, 0],
    ]),
  },
];
export const STARS = [
  { x: -30, y: -28, d: 30, wait: 0.2 },
  { x: 32, y: -36, d: 36, wait: 0.28 },
  { x: 24, y: 2, d: 24, wait: 0.42 },
  { x: -22, y: 6, d: 22, wait: 0.5 },
  { x: 2, y: -48, d: 28, wait: 0.36 },
].map((s) => ({
  ...s,
  tracks: [
    {
      clock: 'shine',
      at: [0, s.wait, s.wait + 0.16, s.wait + 0.34, 1],
      scale: (v: number) => (v <= s.wait || v >= s.wait + 0.34 ? 0.01 : 1),
      rotate: (v: number) => 90 * clamp((v - s.wait) / 0.34),
      opacity: (v: number) => (v > s.wait && v < s.wait + 0.34 ? 1 : 0),
    },
  ] as Track[],
}));

/** The crab: it shoots up out of the hole (behind its front wall), comes down before it and stays, snapping. */
export const LEAP_MS = 820;
const TOP = 0.3;
const hop = (v: number) => (v <= TOP ? 64 - 122 * (1 - (1 - v / TOP) ** 2) : v <= 0.56 ? -58 + 64 * ((v - TOP) / 0.26) ** 2 : v <= 0.72 ? 6 - 9 * Math.sin((Math.PI * (v - 0.56)) / 0.16) : 6);
const LEAP = [...steps(25), TOP + SNAP].sort((a, b) => a - b);
export const leapOf = (k: number, part: 'up' | 'down'): Track[] => [
  {
    clock: 'leap',
    at: LEAP,
    y: (v) => k * hop(v),
    scaleX: line([
      [0, 0.86],
      [0.3, 0.94],
      [0.5, 0.94],
      [0.58, 1.14],
      [0.68, 0.97],
      [0.76, 1],
      [1, 1],
    ]),
    opacity: (v) => ((part === 'up') === v <= TOP ? 1 : 0),
  },
];
export const LANDS = 0.56;
export const shakeOf = (k: number): Track[] => [
  { clock: 'shake', at: steps(8), x: (v) => k * [0, 7, -7, 6, -5, 4, -2, 1, 0][Math.round(v * 8)], y: (v) => k * [0, -3, 3, -2, 2, -1, 1, 0, 0][Math.round(v * 8)] },
];
export const FLASH: Track[] = [{ clock: 'shake', at: [0, 0.12, 1], opacity: (v) => (v === 0.12 ? 0.4 : 0) }];
/** The crabs that were not found look out of their heaps when the dig is over. */
export const PEEP: Track[] = [{ clock: 'peep', at: steps(20), scale: (t) => 0.4 + 0.6 * spring(t), opacity: (t) => clamp(5 * t) }];
/** Fresh sand over the holes of the last dig. */
export const FILL_MS = 420;
export const FILL: Track[] = [{ clock: 'fill', at: steps(12), scale: (t) => 0.8 + 0.2 * spring(t), opacity: (t) => clamp(2.4 * t) }];

export const POP: Track[] = [{ clock: 'word', at: steps(30), scale: (t) => 0.3 + 0.7 * spring(t), opacity: (t) => clamp(5 * t) }];
/** The end of a won dig: the chest drops in and opens, rays behind it, gold pieces in front. */
export const SCRIM: Track[] = [{ clock: 'over', at: [0, 1], opacity: (v) => v }];
export const chestOf = (k: number): Track[] => [
  {
    clock: 'chest',
    at: steps(24),
    y: (t) => -k * 90 * (1 - clamp(t / 0.45) ** 2),
    scale: (t) => (t < 0.45 ? 0.9 : 1 + 0.07 * Math.sin((Math.PI * 3 * (t - 0.45)) / 0.55) * (1 - t)),
    opacity: (t) => clamp(8 * t),
  },
];
export const SUN: Track[] = [{ clock: 'rain', at: [0, 0.08, 1], rotate: (v) => 80 * v, opacity: (v) => (v < 0.05 ? 0 : 1) }];
export const RAIN_MS = 3000;
const DROPS = Array.from({ length: 18 }, (_, i) => ({ x: ((i * 41) % 100) / 100, d: 24 + ((i * 3) % 4) * 6, wait: 0.05 + ((i * 7) % 18) / 36, turns: 3 + (i % 4), ahead: ((i * 5) % 12) / 12 }));
const FALLS = 0.42;
/** The pieces that come down over a field of w x h pixels. */
export function rainOf(w: number, h: number, k: number) {
  return DROPS.map(({ x, d: units, wait, turns, ahead }) => {
    const d = units * k;
    const at = [0, ...steps(6).map((t) => wait + FALLS * t), 1].filter((v, i, all) => i === 0 || v > all[i - 1]);
    const fall: Track[] = [
      { clock: 'rain', at, y: (v) => (0.5 * clamp((v - wait) / FALLS) + 0.5 * clamp((v - wait) / FALLS) ** 2) * (h + 2 * d), opacity: (v) => (v <= wait || v >= wait + FALLS ? 0 : 1) },
    ];
    return { box: { left: x * (w - d), top: -d, width: d, height: d }, d, fall, turn: film('spin', COIN, d, d, { times: turns, ahead }) };
  });
}
export const SPIN = { spin: 2400 };

/** The light round the big button while it waits for a press, and the press itself. */
export const GLOWING: Track[] = [
  { clock: 'waiting', at: [0, 1], opacity: (v) => v },
  { clock: 'call', at: steps(16), opacity: (t) => 0.5 - 0.3 * Math.cos(2 * Math.PI * t), scale: (t) => 0.99 - 0.03 * Math.cos(2 * Math.PI * t) },
];
export const PRESSED: Track[] = [{ clock: 'press', at: [0, 1], scale: (v) => 1 - 0.05 * v }];

/** The size a text of this length fits `room` in (Montserrat Black; a figure takes about 0.72 of its height). */
export function fitSize(text: string, room: number, size: number): number {
  let em = 0;
  for (const c of text) em += '.,:· '.includes(c) ? 0.33 : 0.72;
  return Math.min(size, Math.floor((room / em) * 2) / 2);
}
