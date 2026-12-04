import { createHmac } from "crypto";

/**
 * The power-wheel slot (working name "Steel Horns"; the name players see is BULL_WHEEL_NAME below): the maths of the game,
 * with no database in it, so the check script (scripts/check-bull-wheel.ts) can prove the return.
 *
 * Five reels show one symbol each (one row). A symbol pays when it shows on three, four or five of the reels, anywhere in
 * the row (five reels can never show two such symbols, so a spin has at most one win). There is no WILD.
 *
 * Every symbol that lands may carry a POWER CELL: each one on its own, with the chance POWER_CHANCE (2 in 5). When the
 * winning symbols carry 3, 4 or 5 power cells, the POWER WHEEL of level 1, 2 or 3 spins and multiplies the win. Every wheel
 * has ten equal slices (each one as likely as the next); a LEVEL UP slice on wheels 1 and 2 spins the next wheel instead,
 * and the wheel that stops on a number gives the multiplier.
 *
 * The bet is Bet Size x Bet Level x BASE_BET (10). Pays are in stakes (the whole bet).
 *
 * The return is exact: the reels are independent, so for every symbol the chance of each number of it in the row, and of
 * each number of power cells on those, follows reel by reel (see getStats).
 */

/**
 * The game's name as players see it. A working name until the owner picks one: to rename the game, change it here, in the
 * app (mobile/src/screens/bullwheel/name.ts, which the title and Home tile pictures are drawn from) and in admin.html's game
 * list. Everything else (the route /bull-wheel, the table BullWheelSpin, the report key BullWheel) keeps its name.
 */
export const BULL_WHEEL_NAME = "Steel Horns";

export const SYMBOLS = ["BULL", "ENGINE", "FUEL", "HELMET", "TIRE", "WRENCH", "PLUG", "BOLT"] as const;
export type BullSymbol = (typeof SYMBOLS)[number];

export const REELS = 5;

/** What 3, 4 and 5 of a symbol pay, in stakes. */
export const PAYS: Record<BullSymbol, [number, number, number]> = {
  BULL: [10, 25, 50],
  ENGINE: [8, 20, 40],
  FUEL: [5, 15, 30],
  HELMET: [4, 12, 25],
  TIRE: [3, 8, 20],
  WRENCH: [2, 6, 15],
  PLUG: [1.5, 5, 12],
  BOLT: [1, 3, 10],
};

/** The chance a symbol lands with a power cell: POWER_CHANCE[0] in POWER_CHANCE[1]. */
export const POWER_CHANCE: [number, number] = [2, 5];

export const LEVEL_UP = "UP" as const;
export type Slice = number | typeof LEVEL_UP;

/**
 * The three power wheels, slice by slice clockwise from the pointer at the top (when the wheel stands still). Every slice is
 * as likely as the next; a value shown on two slices is twice as likely as one shown once.
 */
export const WHEELS: Slice[][] = [
  [2, 3, 5, 2, 10, 3, 4, 2, 5, LEVEL_UP],
  [10, 15, 12, 20, 10, 30, 12, 25, 15, LEVEL_UP],
  [30, 50, 40, 80, 30, 60, 40, 100, 50, 75],
];

/** The bet: Bet Size x Bet Level x BASE_BET. */
export const BASE_BET = 10;
export const BET_SIZES = [0.2, 0.5, 1, 2, 5, 10, 20, 50, 100];
export const BET_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/**
 * The reels, 40 stops each, wrapping round (B = BULL, E = ENGINE, F = FUEL, H = HELMET, T = TIRE, W = WRENCH, P = PLUG,
 * N = BOLT, the nut and bolt). Every reel holds one BULL; two of the four top symbols never stand next to each other.
 */
const LETTER: Record<string, number> = { B: 0, E: 1, F: 2, H: 3, T: 4, W: 5, P: 6, N: 7 };
const strip = (s: string) => s.split("").map((c) => LETTER[c]);
export const STRIPS: number[][] = [
  strip("PNTWFPNPNWNWENPHTWNPNTPHNWTHPWFNEPTNWPBN"),
  strip("NTNTPNEPNPNENWBNTHNTPTFPENPWHWPWNWNWPHWP"),
  strip("BPHNFWNPNTWTPWHWNPNPHNTNPNWTWPNPHNFPEWNT"),
  strip("PBNPNTNWPFNWPWTENPWEPHNWTHNTHWNPNPWTNPNE"),
  strip("WPNPNPWPFWPTNENHTNBNTPNPTWPWFTHNPNENWNWE"),
];

// ---------------------------------------------------------------------------------------------------------------------
// One spin

export type Rng = () => number;

/** The spin's random stream: HMAC-SHA256(serverSeed, "<clientSeed>:bullwheel:<nonce>:<block>"), read as 32-bit numbers. */
export function bullRng(serverSeed: string, clientSeed: string, nonce: number): Rng {
  let block = 0;
  let buf: Buffer | null = null;
  let offset = 32;
  return () => {
    if (offset >= 32) {
      buf = createHmac("sha256", serverSeed).update(`${clientSeed}:bullwheel:${nonce}:${block++}`).digest();
      offset = 0;
    }
    const v = buf!.readUInt32BE(offset);
    offset += 4;
    return v / 0x100000000;
  };
}

export interface BullWin {
  symbol: BullSymbol;
  /** How many of the five reels show it (3 to 5). */
  count: number;
  /** Which reels (0 to 4) show it. */
  reels: number[];
  /** How many of those carry a power cell. */
  powered: number;
  /** What the symbol pays for `count`, in stakes. */
  pay: number;
}

/** The win in a row of five symbols (indices into SYMBOLS) and their power cells, or null. */
export function evaluate(row: number[], power: boolean[]): BullWin | null {
  for (let s = 0; s < SYMBOLS.length; s++) {
    const reels = row.flatMap((x, r) => (x === s ? [r] : []));
    if (reels.length >= 3) {
      const symbol = SYMBOLS[s];
      return { symbol, count: reels.length, reels, powered: reels.filter((r) => power[r]).length, pay: PAYS[symbol][reels.length - 3] };
    }
  }
  return null;
}

/** The wheel a win's power cells spin: level 1, 2 or 3 for 3, 4 or 5 cells, none for fewer. */
export const wheelLevelFor = (powered: number) => (powered >= 3 ? powered - 2 : 0);

export interface WheelSpin {
  /** 1, 2 or 3. */
  level: number;
  /** The slice it stopped on (0 to 9, clockwise from the top). */
  slice: number;
  value: Slice;
}

export interface BullOutcome {
  stops: number[];
  row: BullSymbol[];
  power: boolean[];
  win: BullWin | null;
  /** The wheels spun, in order (empty without one): a LEVEL UP is followed by the next level's wheel. */
  wheel: WheelSpin[];
  /** What the last wheel gave (1 without a wheel). */
  multiplier: number;
  /** The whole spin's win in stakes: pay x multiplier. */
  totalWin: number;
}

/** A wheel's slice from a roll in [0, 1). */
export const sliceFor = (roll: number) => Math.min(9, Math.floor(roll * 10));

const round4 = (n: number) => Math.round(n * 10_000) / 10_000;

/** One spin from a random stream: five stops, five power-cell rolls, then the wheels if the win's cells start one. */
export function playSpin(rng: Rng): BullOutcome {
  const stops = STRIPS.map((s) => Math.floor(rng() * s.length));
  const row = STRIPS.map((s, r) => s[stops[r]]);
  const power = row.map(() => rng() * POWER_CHANCE[1] < POWER_CHANCE[0]);
  const win = evaluate(row, power);
  const wheel: WheelSpin[] = [];
  let multiplier = 1;
  let level = win ? wheelLevelFor(win.powered) : 0;
  while (level > 0) {
    const slice = sliceFor(rng());
    const value = WHEELS[level - 1][slice];
    wheel.push({ level, slice, value });
    if (value === LEVEL_UP) {
      level++;
    } else {
      multiplier = value;
      level = 0;
    }
  }
  return {
    stops,
    row: row.map((x) => SYMBOLS[x]),
    power,
    win,
    wheel,
    multiplier,
    totalWin: win ? round4(win.pay * multiplier) : 0,
  };
}

export function replayBullSpin(serverSeed: string, clientSeed: string, nonce: number): BullOutcome {
  return playSpin(bullRng(serverSeed, clientSeed, nonce));
}

// ---------------------------------------------------------------------------------------------------------------------
// Exact statistics

/** The average multiplier of the wheel of each level (a LEVEL UP is worth the next wheel's average). */
export function wheelMeans(): [number, number, number] {
  const means = [0, 0, 0];
  for (let l = 2; l >= 0; l--) {
    const slices = WHEELS[l];
    means[l] = slices.reduce<number>((s, v) => s + (v === LEVEL_UP ? means[l + 1] : v), 0) / slices.length;
  }
  return means as [number, number, number];
}

/**
 * For one symbol on the given reels: the chance of each (count, power cells) pair, as dist[count][powered], with every reel
 * showing it with the chance of its stops and each shown one powered with POWER_CHANCE on its own.
 */
export function symbolDist(strips: number[][], symbol: number): number[][] {
  const q = POWER_CHANCE[0] / POWER_CHANCE[1];
  let dist = [[1]];
  for (const s of strips) {
    const p = s.filter((x) => x === symbol).length / s.length;
    const next = Array.from({ length: dist.length + 1 }, (_, k) => new Array(k + 1).fill(0));
    dist.forEach((row, k) =>
      row.forEach((v, m) => {
        next[k][m] += v * (1 - p);
        next[k + 1][m] += v * p * (1 - q);
        next[k + 1][m + 1] += v * p * q;
      })
    );
    dist = next;
  }
  return dist;
}

/** Expected win of one spin on the given reels, the chance of a win and the chance each wheel starts. */
export function spinExpectation(strips: number[][]) {
  const means = wheelMeans();
  let rtp = 0;
  let base = 0;
  let hit = 0;
  const start = [0, 0, 0];
  SYMBOLS.forEach((name, s) => {
    const dist = symbolDist(strips, s);
    for (let k = 3; k <= REELS; k++) {
      dist[k].forEach((p, m) => {
        const level = wheelLevelFor(m);
        const pay = PAYS[name][k - 3];
        rtp += p * pay * (level ? means[level - 1] : 1);
        base += p * pay;
        hit += p;
        if (level) start[level - 1] += p;
      });
    }
  });
  return { rtp, base, hit, start };
}

export interface Stats {
  /** What a spin returns on average, in stakes, and the part of it the wheels add. */
  rtp: number;
  baseReturn: number;
  wheelReturn: number;
  /** Chance a spin wins anything. */
  hitRate: number;
  /** Chance a spin starts a wheel (any level), and starts each level. */
  wheelChance: number;
  startChance: [number, number, number];
  /** Chance a spin gets to spin each level's wheel (started there, or climbed by LEVEL UP). */
  reachChance: [number, number, number];
  wheelMeans: [number, number, number];
  /** The biggest win in stakes: five of the top symbol x the top slice. */
  maxWin: number;
}

let cached: Stats | null = null;

export function getStats(): Stats {
  if (cached) return cached;
  const e = spinExpectation(STRIPS);
  const up = WHEELS.map((w) => w.filter((v) => v === LEVEL_UP).length / w.length);
  const reach: [number, number, number] = [e.start[0], 0, 0];
  reach[1] = e.start[1] + reach[0] * up[0];
  reach[2] = e.start[2] + reach[1] * up[1];
  const top = Math.max(...WHEELS[2].filter((v): v is number => v !== LEVEL_UP));
  cached = {
    rtp: e.rtp,
    baseReturn: e.base,
    wheelReturn: e.rtp - e.base,
    hitRate: e.hit,
    wheelChance: e.start[0] + e.start[1] + e.start[2],
    startChance: e.start as [number, number, number],
    reachChance: reach,
    wheelMeans: wheelMeans(),
    maxWin: Math.max(...Object.values(PAYS).map((p) => p[2])) * top,
  };
  return cached;
}
