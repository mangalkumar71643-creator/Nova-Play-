import { createHmac } from "crypto";

/**
 * The gem-wheel slot (working name "Ratna Chakra"; the name players see is GEM_WHEEL_NAME below): the
 * maths of the game, with no database in it, so the check script (scripts/check-gem-wheel.ts) can prove the return exactly.
 *
 * Three reels show three rows each and pay on five fixed lines (the three rows and the two diagonals): three of a kind
 * from the first reel to the third. The WILD (the golden peacock) stands in for every symbol, and three WILDs on a line
 * pay WILD_PAY. Line wins are in stakes (the whole bet) and add up.
 *
 * A fourth reel, the MULTIPLIER REEL, spins with them. The coin in its centre multiplies the spin's line wins (1x to 15x;
 * it does nothing on a spin without a line win). A WHEEL coin in the centre spins the LUCKY WHEEL instead, on any spin,
 * win or not: the line wins are paid as they are (1x) and the wheel adds its prize, 3x to 1000x the bet.
 *
 * The Lucky Wheel has two rings, and every segment of a ring is as likely as the others (what the wheel shows is what it
 * gives): the outer ring's 16 segments hold 3x to 40x and one ROYAL segment; ROYAL spins the inner ring, whose 8 segments
 * hold 20x to 1000x.
 *
 * EX (the extra bet) costs EX_COST stakes a spin instead of one and spins its own multiplier reel: every 1x coin is a 2x
 * coin and there are twice as many WHEEL coins. Both ways the return is 90% (see getStats and the check script).
 */

/**
 * The game's name as players see it. A working name until the owner picks one: to rename the game, change it here, in the
 * app (mobile/src/screens/gemwheel/name.ts, which the title and Home tile pictures are drawn from) and in admin.html's game
 * list. Everything else (the route /gem-wheel, the table GemWheelSpin, the report key GemWheel) keeps its name.
 */
export const GEM_WHEEL_NAME = "Ratna Chakra";

export const SYMBOLS = ["WILD", "DIAMOND", "AMETHYST", "TOPAZ", "A", "K", "Q", "J"] as const;
export type GemSymbol = (typeof SYMBOLS)[number];
const WI = 0;

/** Three of a kind on a line, in stakes. */
export const PAYS: Record<GemSymbol, number> = { WILD: 30, DIAMOND: 12, AMETHYST: 6, TOPAZ: 3, A: 1, K: 0.8, Q: 0.5, J: 0.3 };
export const WILD_PAY = PAYS.WILD;

/** The rows each line reads on reels 1, 2 and 3 (0 top, 1 middle, 2 bottom). */
export const LINES: number[][] = [
  [0, 0, 0],
  [1, 1, 1],
  [2, 2, 2],
  [0, 1, 2],
  [2, 1, 0],
];

/**
 * The three reels, top to bottom and wrapping round (W = WILD, D = DIAMOND, M = AMETHYST, T = TOPAZ). The middle reel has a
 * stack of three WILDs; elsewhere a symbol never shows twice in the same three rows.
 */
const LETTER: Record<string, number> = { W: 0, D: 1, M: 2, T: 3, A: 4, K: 5, Q: 6, J: 7 };
const strip = (s: string) => s.split("").map((c) => LETTER[c]);
export const STRIPS: number[][] = [
  strip("TMJQDJQTMJAKQDJQAJQAJWQJKQJATJQKJQAWJQKJQK"),
  strip("WWWJQMKJQTDQKMJQAJQTJQAKJQDJKQJKQJAQJATJQAJ"),
  strip("KJQAJMQJKDQTJDQKJTQJWQJAQKJQTJQMJAKWJQAJQA"),
];

// ---------------------------------------------------------------------------------------------------------------------
// The multiplier reel

export const COINS = ["X1", "X2", "X3", "X5", "X10", "X15", "WHEEL"] as const;
export type Coin = (typeof COINS)[number];
export type ValueCoin = Exclude<Coin, "WHEEL">;
export const COIN_VALUE: Record<ValueCoin, number> = { X1: 1, X2: 2, X3: 3, X5: 5, X10: 10, X15: 15 };

/** What one EX spin costs, in stakes. */
export const EX_COST = 1.5;
/** How many coins of each kind the multiplier reel holds (1000 stops), normal and EX: EX is the normal reel with every 1x coin a 2x coin and ten more WHEEL coins (in place of ten 2x coins). */
export const COIN_COUNTS: Record<"normal" | "ex", Partial<Record<Coin, number>>> = {
  normal: { X1: 618, X2: 207, X3: 69, X5: 50, X10: 28, X15: 18, WHEEL: 10 },
  ex: { X2: 815, X3: 69, X5: 50, X10: 28, X15: 18, WHEEL: 20 },
};

/** Deterministic 32-bit generator, only to lay the multiplier reels out in the same order everywhere. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A multiplier reel: the counts spread over the stops, the rarer coins first, each at evenly spaced places (moved on to the next free stop). */
function buildCoinStrip(counts: Partial<Record<Coin, number>>, seed: number): Coin[] {
  const total = Object.values(counts).reduce((s, n) => s + (n ?? 0), 0);
  const out: (Coin | null)[] = new Array(total).fill(null);
  const rnd = mulberry32(seed);
  const order = (Object.keys(counts) as Coin[]).sort((a, b) => (counts[a] ?? 0) - (counts[b] ?? 0));
  const commonest = order[order.length - 1];
  for (const coin of order.slice(0, -1)) {
    const n = counts[coin] ?? 0;
    const offset = Math.floor(rnd() * (total / n));
    for (let i = 0; i < n; i++) {
      let pos = (Math.floor((i * total) / n) + offset) % total;
      while (out[pos] !== null) pos = (pos + 1) % total;
      out[pos] = coin;
    }
  }
  return out.map((c) => c ?? commonest);
}
export const COIN_STRIPS: Record<"normal" | "ex", Coin[]> = {
  normal: buildCoinStrip(COIN_COUNTS.normal, 7321),
  ex: buildCoinStrip(COIN_COUNTS.ex, 9157),
};

// ---------------------------------------------------------------------------------------------------------------------
// The Lucky Wheel

export const ROYAL = "ROYAL" as const;
export type OuterSegment = number | typeof ROYAL;
/** The outer ring, clockwise from the segment under the pointer at rest: prizes in stakes, and one ROYAL segment. */
export const WHEEL_OUTER: OuterSegment[] = [ROYAL, 5, 15, 3, 10, 40, 4, 12, 6, 20, 3, 8, 5, 25, 4, 10];
/** The inner (royal) ring, clockwise from the segment under the pointer at rest, in stakes. */
export const WHEEL_INNER: number[] = [100, 20, 500, 25, 1000, 50, 200, 75];

export interface WheelSpin {
  /** The outer segment the wheel stopped on, and the inner one (only when the outer one is ROYAL). */
  outer: number;
  inner: number | null;
  /** The wheel's prize in stakes. */
  prize: number;
}

/** Where the wheel stops for two rolls in [0, 1): one segment of each ring, every segment as likely as the others. */
export function wheelFor(outerRoll: number, innerRoll: number): WheelSpin {
  const outer = Math.min(WHEEL_OUTER.length - 1, Math.floor(outerRoll * WHEEL_OUTER.length));
  const seg = WHEEL_OUTER[outer];
  if (seg !== ROYAL) return { outer, inner: null, prize: seg };
  const inner = Math.min(WHEEL_INNER.length - 1, Math.floor(innerRoll * WHEEL_INNER.length));
  return { outer, inner, prize: WHEEL_INNER[inner] };
}

// ---------------------------------------------------------------------------------------------------------------------
// One spin

export type Rng = () => number;

/** The spin's random stream: HMAC-SHA256(serverSeed, "<clientSeed>:gemwheel:<nonce>:<block>"), read as 32-bit numbers. */
export function gemWheelRng(serverSeed: string, clientSeed: string, nonce: number): Rng {
  let block = 0;
  let buf: Buffer | null = null;
  let offset = 32;
  return () => {
    if (offset >= 32) {
      buf = createHmac("sha256", serverSeed).update(`${clientSeed}:gemwheel:${nonce}:${block++}`).digest();
      offset = 0;
    }
    const v = buf!.readUInt32BE(offset);
    offset += 4;
    return v / 0x100000000;
  };
}

export function windowFor(strips: number[][], stops: number[]): number[][] {
  return strips.map((s, r) => {
    const n = s.length;
    return [s[(stops[r] - 1 + n) % n], s[stops[r]], s[(stops[r] + 1) % n]];
  });
}

/** What one line pays (in stakes) and the symbol it pays for. */
export function linePay(cells: number[]): { pay: number; symbol: number } {
  const base = cells.find((c) => c !== WI);
  if (base === undefined) return { pay: WILD_PAY, symbol: WI };
  if (!cells.every((c) => c === WI || c === base)) return { pay: 0, symbol: -1 };
  return { pay: PAYS[SYMBOLS[base]], symbol: base };
}

export interface LineWin {
  /** 0 top row, 1 middle, 2 bottom, 3 the diagonal from the top left, 4 the one from the bottom left. */
  line: number;
  symbol: GemSymbol;
  /** In stakes, before the multiplier. */
  pay: number;
}

/** The line wins of a window of reels 1 to 3 (window[reel][row]). */
export function evaluateWindow(win: number[][]): { lines: LineWin[]; linePay: number } {
  const lines: LineWin[] = [];
  let total = 0;
  LINES.forEach((rows, line) => {
    const r = linePay(rows.map((row, reel) => win[reel][row]));
    if (r.pay > 0) {
      lines.push({ line, symbol: SYMBOLS[r.symbol], pay: r.pay });
      total += r.pay;
    }
  });
  return { lines, linePay: round4(total) };
}

const round4 = (n: number) => Math.round(n * 10_000) / 10_000;

export interface GemWheelOutcome {
  ex: boolean;
  /** Stop of each of reels 1 to 3 (its middle row) and what they show: window[reel] = [top, middle, bottom]. */
  stops: number[];
  window: GemSymbol[][];
  /** The multiplier reel's stop and the three coins in sight, top to bottom; the middle one counts. */
  coinStop: number;
  coinWindow: Coin[];
  coin: Coin;
  /** The Lucky Wheel's spin (only when the centre coin is a WHEEL coin). */
  wheel: WheelSpin | null;
  lines: LineWin[];
  /** Line wins in stakes, before the multiplier. */
  linePay: number;
  /** What multiplied the line wins (1 when nothing won, and with a WHEEL coin). */
  multiplier: number;
  /** linePay x multiplier, in stakes. */
  lineWin: number;
  /** The Lucky Wheel's prize in stakes (0 without a WHEEL coin). */
  wheelWin: number;
  /** The spin's win in stakes: lineWin + wheelWin. */
  totalWin: number;
}

/** The outcome of given stops and wheel rolls (the play code and the check script both use this). */
export function outcomeFor(stops: number[], coinStop: number, outerRoll: number, innerRoll: number, ex: boolean): GemWheelOutcome {
  const coins = COIN_STRIPS[ex ? "ex" : "normal"];
  const n = coins.length;
  const win = windowFor(STRIPS, stops);
  const { lines, linePay } = evaluateWindow(win);
  const coin = coins[coinStop];
  const wheel = coin === "WHEEL" ? wheelFor(outerRoll, innerRoll) : null;
  const multiplier = linePay > 0 && coin !== "WHEEL" ? COIN_VALUE[coin] : 1;
  const lineWin = round4(linePay * multiplier);
  const wheelWin = wheel ? wheel.prize : 0;
  return {
    ex,
    stops,
    window: win.map((col) => col.map((s) => SYMBOLS[s])),
    coinStop,
    coinWindow: [-1, 0, 1].map((d) => coins[(coinStop + d + n) % n]),
    coin,
    wheel,
    lines,
    linePay,
    multiplier,
    lineWin,
    wheelWin,
    totalWin: round4(lineWin + wheelWin),
  };
}

/** One spin from a random stream. Both wheel rolls are always drawn, so a spin uses the same numbers whatever it shows. */
export function playSpin(rng: Rng, ex: boolean): GemWheelOutcome {
  const stops = STRIPS.map((s) => Math.floor(rng() * s.length));
  const coinStop = Math.floor(rng() * COIN_STRIPS[ex ? "ex" : "normal"].length);
  const outerRoll = rng();
  const innerRoll = rng();
  return outcomeFor(stops, coinStop, outerRoll, innerRoll, ex);
}

export function replayGemWheelSpin(serverSeed: string, clientSeed: string, nonce: number, ex: boolean): GemWheelOutcome {
  return playSpin(gemWheelRng(serverSeed, clientSeed, nonce), ex);
}

// ---------------------------------------------------------------------------------------------------------------------
// Exact statistics: every stop combination of reels 1 to 3, every stop of the multiplier reels and every wheel segment.

export interface Stats {
  /** Expected line win of one spin, in stakes, before the multiplier. */
  lineEv: number;
  /** Chance that a spin has a line win. */
  hitRate: number;
  combos: number;
  /** The most the lines of one spin can pay, in stakes, before the multiplier. */
  maxLinePay: number;
  /** Average multiplier of the line wins (a WHEEL coin counts 1), normal and EX. */
  multMean: { normal: number; ex: number };
  /** Chance of a WHEEL coin in the centre, normal and EX. */
  wheelChance: { normal: number; ex: number };
  /** Average prize of a Lucky Wheel spin, in stakes, and the chance that it reaches the royal (inner) ring. */
  wheelMean: number;
  royalChance: number;
  /** Return to player: lineEv x multMean + wheelChance x wheelMean, divided by EX_COST for EX. */
  rtp: number;
  exRtp: number;
  /** The most one spin can win, in stakes: the best lines times 15x, or the best lines at 1x with the wheel's 1000x. */
  maxWin: number;
}

let cached: Stats | null = null;

export function getStats(): Stats {
  if (cached) return cached;
  const [a, b, c] = STRIPS;
  let sum = 0;
  let hits = 0;
  let combos = 0;
  let maxLinePay = 0;
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j < b.length; j++)
      for (let k = 0; k < c.length; k++) {
        const { linePay: pay } = evaluateWindow(windowFor(STRIPS, [i, j, k]));
        sum += pay;
        if (pay > 0) hits++;
        if (pay > maxLinePay) maxLinePay = pay;
        combos++;
      }
  const lineEv = sum / combos;
  const outerValues = WHEEL_OUTER.map((s) => (s === ROYAL ? WHEEL_INNER.reduce((t, v) => t + v, 0) / WHEEL_INNER.length : s));
  const wheelMean = outerValues.reduce((t, v) => t + v, 0) / WHEEL_OUTER.length;
  const royalChance = WHEEL_OUTER.filter((s) => s === ROYAL).length / WHEEL_OUTER.length;
  const multMean = { normal: 0, ex: 0 };
  const wheelChance = { normal: 0, ex: 0 };
  for (const mode of ["normal", "ex"] as const) {
    const counts = Object.entries(COIN_COUNTS[mode]) as [Coin, number][];
    const total = counts.reduce((s, [, n]) => s + n, 0);
    multMean[mode] = counts.reduce((s, [coin, n]) => s + ((coin === "WHEEL" ? 1 : COIN_VALUE[coin]) * n) / total, 0);
    wheelChance[mode] = (COIN_COUNTS[mode].WHEEL ?? 0) / total;
  }
  // The multiplier reel and the wheel do not depend on reels 1 to 3, so the expected win is the line win times the average
  // multiplier plus the chance of a wheel times its average prize (the check script also counts every combination of the
  // four reels and the wheel to prove it).
  const topCoin = Math.max(...Object.values(COIN_VALUE));
  const topPrize = Math.max(...WHEEL_INNER, ...WHEEL_OUTER.filter((s): s is number => s !== ROYAL));
  cached = {
    lineEv,
    hitRate: hits / combos,
    combos,
    maxLinePay,
    multMean,
    wheelChance,
    wheelMean,
    royalChance,
    rtp: lineEv * multMean.normal + wheelChance.normal * wheelMean,
    exRtp: (lineEv * multMean.ex + wheelChance.ex * wheelMean) / EX_COST,
    maxWin: round4(Math.max(maxLinePay * topCoin, maxLinePay + topPrize)),
  };
  return cached;
}
