import { createHmac } from "crypto";

/**
 * Mango Mela (working name in MANGO_MELA_NAME): a 7 x 7 cluster slot at an Indian fruit fair.
 *
 * - Seven fruits and the golden BASKET (the scatter) drop onto a board of 7 columns by 7 rows.
 * - Five or more of one fruit touching side by side or up and down (not corner to corner) are a cluster and pay by its
 *   size: 5, 6, ... 14, or 15 and more (PAYS, in stakes). Baskets never pay and never join a cluster.
 * - Every cluster on the board pays at once; then those fruits burst, everything above falls down and new symbols drop in
 *   from the top (a tumble). This repeats until the board has no cluster.
 * - The Mela Meter multiplies each tumble's win. In a paid spin it starts at x1 and every winning tumble of that spin
 *   pays at the next step (BASE_METER: x1, x2, x3, x5, x5, ...). In the free spins every winning tumble pays at the
 *   meter's step and then moves it one step up (FREE_METER, x1 to x50), and it stays up for the rest of the free spins.
 * - 3, 4, or 5 and more baskets on the board once the tumbles stop give 10, 15 or 20 free spins; 3 or more during the
 *   free spins give 5 more (at most MAX_FREE_SPINS in all). BUY FREE SPINS costs BUY_PRICE stakes for BUY_FREE_SPINS.
 * - A spin, its free spins included, pays at most MAX_WIN stakes: when its wins reach that, it ends there.
 *
 * The bet is COINS x Coin Value x Bet Level, and every pay is in stakes (the whole bet). Every draw comes from the spin's
 * random stream (provably fair seeds), so a spin replays exactly from its seeds.
 *
 * The return cannot be counted exactly the way a reel slot's can (the tumbles make every board depend on the last), so it
 * is measured: scripts/check-mango-mela.ts plays the real code below. The figures are in MEASURED.
 */
export const MANGO_MELA_NAME = "Mango Mela";

export const COLS = 7;
export const ROWS = 7;
export const CELLS = COLS * ROWS;

/** The fruits, lowest paying first, then the scatter. */
export const SYMBOLS = ["JAMUN", "GUAVA", "BANANA", "COCONUT", "DRAGONFRUIT", "POMEGRANATE", "MANGO", "BASKET"] as const;
export type MelaSymbol = (typeof SYMBOLS)[number];
export const FRUITS = 7;
export const BASKET = 7;
/** One letter per symbol (SYMBOLS order). A board is 49 letters: column by column from the left, each column top to bottom. */
export const CODES = "JGBCDPMS";

export const MIN_CLUSTER = 5;
/** The cluster sizes with a pay of their own: 5 to 14, and 15 or more (the last). */
export const SIZES = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];

/** What a cluster pays, in stakes: PAYS[fruit][size - 5] (sizes of 15 and more pay the last). */
export const PAYS: number[][] = [
  [0.5, 0.6, 0.8, 1, 1.25, 1.5, 2, 2.5, 3, 4, 8], // JAMUN
  [0.6, 0.8, 1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 10], // GUAVA
  [0.8, 1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 8, 16], // BANANA
  [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 8, 10, 25], // COCONUT
  [1.25, 1.5, 2, 2.5, 3, 4, 5, 8, 10, 15, 40], // DRAGONFRUIT
  [2, 2.5, 3, 4, 5, 8, 10, 15, 20, 25, 80], // POMEGRANATE
  [2.5, 4, 5, 8, 10, 15, 20, 25, 40, 50, 150], // MANGO
];

/**
 * How often each symbol drops (SYMBOLS order, the basket last), out of the row's total: in a paid spin, and in the free
 * spins. The free spins drop more of the low fruits, so their clusters come more often and keep the meter climbing.
 */
export const BASE_WEIGHTS = [16000, 14400, 13200, 12000, 10400, 8800, 7200, 501];
export const FREE_WEIGHTS = [3339, 2820, 2100, 1492, 1042, 742, 546, 70];

/** The Mela Meter's steps: per winning tumble in a paid spin (the last step repeats), and through the free spins. */
export const BASE_METER = [1, 2, 3, 5];
export const FREE_METER = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50];

export const SCATTERS_TO_TRIGGER = 3;
/** Free spins for 3, 4, and 5 or more baskets. */
export const FREE_SPINS_AWARD = [10, 15, 20];
/** Free spins that 3 or more baskets add during the free spins. */
export const RETRIGGER_SPINS = 5;
/** Most free spins one spin can play (retriggers stop adding at this many). */
export const MAX_FREE_SPINS = 100;
/** BUY FREE SPINS: the price in stakes, and the free spins it gives. */
export const BUY_PRICE = 100;
export const BUY_FREE_SPINS = 10;
/** Most a spin can win, in stakes (free spins included): reaching it ends the spin. */
export const MAX_WIN = 5000;

/** The bet: COINS x Coin Value x Bet Level, in rupees. */
export const COINS = 20;
export const COIN_VALUES = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50];
export const BET_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/**
 * The game's figures, measured with the tables above by playing this file's code (400 million paid spins, and 16 million
 * bought bonuses for the buy's return): the return of a paid spin (free spins it starts included) and of a bought bonus,
 * how often a paid spin wins something, how often it starts free spins (3 or more baskets: about 1 in 259), and what those
 * free spins pay on average, in stakes. scripts/check-mango-mela.ts plays the code again and fails if a figure moves.
 */
export const MEASURED = {
  rtp: 0.899,
  buyRtp: 0.8976,
  hitRate: 0.3333,
  featureChance: 0.003854,
  featureMean: 102.6,
  spins: 400_000_000,
};

export type Rng = () => number;

/** The tables one spin is played with (the game always uses MODEL; the check script can try others). */
export type Model = { pays: number[][]; baseWeights: number[]; freeWeights: number[]; baseMeter: number[]; freeMeter: number[] };
export const MODEL: Model = { pays: PAYS, baseWeights: BASE_WEIGHTS, freeWeights: FREE_WEIGHTS, baseMeter: BASE_METER, freeMeter: FREE_METER };

// ---------------------------------------------------------------------------------------------------------------------
// The random stream

/** The spin's random stream: HMAC-SHA256(serverSeed, "<clientSeed>:mangomela:<nonce>:<block>"), read as 32-bit numbers. */
export function melaRng(serverSeed: string, clientSeed: string, nonce: number): Rng {
  let block = 0;
  let buf: Buffer | null = null;
  let offset = 32;
  return () => {
    if (offset >= 32) {
      buf = createHmac("sha256", serverSeed).update(`${clientSeed}:mangomela:${nonce}:${block++}`).digest();
      offset = 0;
    }
    const v = buf!.readUInt32BE(offset);
    offset += 4;
    return v / 0x100000000;
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Playing

/** A cluster that paid: the fruit, its cells (index = column x 7 + row, row 0 at the top), and its pay in stakes. */
export type MelaCluster = { symbol: number; cells: number[]; pay: number };

/** One winning tumble: the board before its clusters burst, the clusters, the meter's step, and what it paid. */
export type MelaStep = { board: string; clusters: MelaCluster[]; mult: number; win: number };

export type MelaRound = {
  /** The board as it dropped (before any tumble). */
  start: string;
  steps: MelaStep[];
  /** The board once nothing more wins. */
  final: string;
  /** Baskets on the final board. */
  scatters: number;
  /** Everything the round won, in stakes. */
  win: number;
  /** The meter's step (index into FREE_METER) when the round began and ended; in a paid spin both are 0. */
  meterStart: number;
  meterEnd: number;
  /** Free spins this round gave (the trigger in a paid spin, a retrigger in the free spins). */
  awarded: number;
};

export type MelaOutcome = {
  bought: boolean;
  /** The paid spin (null when the free spins were bought). */
  base: MelaRound | null;
  free: MelaRound[];
  /** Free spins given in all (the trigger or the buy, and every retrigger). */
  freeAwarded: number;
  /** The spin's win in stakes, at most MAX_WIN. */
  totalWin: number;
  /** True when the win reached MAX_WIN and the spin ended there. */
  capped: boolean;
};

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function cumulative(weights: number[]): Float64Array {
  const total = weights.reduce((s, w) => s + w, 0);
  const out = new Float64Array(weights.length);
  let acc = 0;
  weights.forEach((w, i) => {
    acc += w;
    out[i] = acc / total;
  });
  out[weights.length - 1] = 1;
  return out;
}

export function encodeBoard(g: ArrayLike<number>): string {
  let s = "";
  for (let i = 0; i < CELLS; i++) s += CODES[g[i]];
  return s;
}

export function decodeBoard(s: string): number[] {
  return Array.from(s, (ch) => CODES.indexOf(ch));
}

/** The pay row index of a cluster of `size` (5 and more). */
export function sizeTier(size: number): number {
  return Math.min(size, SIZES[SIZES.length - 1]) - MIN_CLUSTER;
}

/**
 * The board and the work arrays of one spin. evaluate() finds every cluster; tumble() bursts them and drops new symbols.
 * The same code plays the game and the check script's millions of simulated spins (they skip the record).
 */
export class MelaBoard {
  readonly g = new Int8Array(CELLS);
  private readonly burst = new Uint8Array(CELLS);
  private readonly seen = new Uint8Array(CELLS);
  private readonly stack = new Int8Array(CELLS);
  /** The clusters evaluate() found: count, fruit, size, and their cells (cCells[cStart[k] .. cStart[k] + cSize[k]]). */
  n = 0;
  readonly cSym = new Int8Array(CELLS);
  readonly cSize = new Int8Array(CELLS);
  readonly cStart = new Int8Array(CELLS);
  readonly cCells = new Int8Array(CELLS);
  private baseCum: Float64Array;
  private freeCum: Float64Array;

  constructor(readonly model: Model = MODEL) {
    this.baseCum = cumulative(model.baseWeights);
    this.freeCum = cumulative(model.freeWeights);
  }

  private draw(rng: Rng, cum: Float64Array): number {
    const u = rng();
    for (let k = 0; k < cum.length - 1; k++) if (u < cum[k]) return k;
    return cum.length - 1;
  }

  /** A new board: column by column from the left, each column top to bottom. */
  fill(rng: Rng, free: boolean): void {
    const cum = free ? this.freeCum : this.baseCum;
    for (let i = 0; i < CELLS; i++) this.g[i] = this.draw(rng, cum);
  }

  /** Finds every cluster of MIN_CLUSTER or more of one fruit; returns how many. */
  evaluate(): number {
    const { g, seen, stack, burst } = this;
    seen.fill(0);
    burst.fill(0);
    let n = 0;
    let w = 0;
    for (let i = 0; i < CELLS; i++) {
      if (seen[i] || g[i] === BASKET) continue;
      const sym = g[i];
      const start = w;
      let sp = 0;
      stack[sp++] = i;
      seen[i] = 1;
      while (sp > 0) {
        const j = stack[--sp];
        this.cCells[w++] = j;
        const row = j % ROWS;
        if (row > 0 && !seen[j - 1] && g[j - 1] === sym) (seen[j - 1] = 1), (stack[sp++] = j - 1);
        if (row < ROWS - 1 && !seen[j + 1] && g[j + 1] === sym) (seen[j + 1] = 1), (stack[sp++] = j + 1);
        if (j >= ROWS && !seen[j - ROWS] && g[j - ROWS] === sym) (seen[j - ROWS] = 1), (stack[sp++] = j - ROWS);
        if (j < CELLS - ROWS && !seen[j + ROWS] && g[j + ROWS] === sym) (seen[j + ROWS] = 1), (stack[sp++] = j + ROWS);
      }
      const size = w - start;
      if (size >= MIN_CLUSTER) {
        this.cSym[n] = sym;
        this.cSize[n] = size;
        this.cStart[n] = start;
        n++;
        for (let k = start; k < w; k++) burst[this.cCells[k]] = 1;
      } else {
        w = start;
      }
    }
    this.n = n;
    return n;
  }

  /** What the clusters evaluate() found pay together, in stakes (before the meter). */
  clusterPay(): number {
    let pay = 0;
    for (let k = 0; k < this.n; k++) pay += this.model.pays[this.cSym[k]][sizeTier(this.cSize[k])];
    return pay;
  }

  /** Bursts the clusters: what is left in each column falls to the bottom and new symbols fill the top, drawn top to bottom, column by column from the left. */
  tumble(rng: Rng, free: boolean): void {
    const { g, burst } = this;
    const cum = free ? this.freeCum : this.baseCum;
    for (let c = 0; c < COLS; c++) {
      const top = c * ROWS;
      let write = top + ROWS - 1;
      for (let idx = top + ROWS - 1; idx >= top; idx--) if (!burst[idx]) g[write--] = g[idx];
      for (let idx = top; idx <= write; idx++) g[idx] = this.draw(rng, cum);
    }
  }

  scatters(): number {
    let s = 0;
    for (let i = 0; i < CELLS; i++) if (this.g[i] === BASKET) s++;
    return s;
  }

  clusters(): MelaCluster[] {
    const out: MelaCluster[] = [];
    for (let k = 0; k < this.n; k++) {
      const cells = Array.from(this.cCells.subarray(this.cStart[k], this.cStart[k] + this.cSize[k])).sort((a, b) => a - b);
      out.push({ symbol: this.cSym[k], cells, pay: this.model.pays[this.cSym[k]][sizeTier(this.cSize[k])] });
    }
    return out;
  }
}

/**
 * Plays one round (a paid spin or one free spin) on `board`: drops a board, then pays and tumbles until nothing wins.
 * `level` is the free spins' meter step at the start. With `record`, it returns every board and cluster for the app;
 * `onCluster(symbol, size, mult)` (for the check script) hears every cluster paid and the meter step it paid at.
 */
export function playRound(
  board: MelaBoard,
  rng: Rng,
  free: boolean,
  level: number,
  record: boolean,
  onCluster?: (symbol: number, size: number, mult: number) => void
): { win: number; scatters: number; level: number; round: MelaRound | null } {
  const { baseMeter, freeMeter } = board.model;
  board.fill(rng, free);
  const start = record ? encodeBoard(board.g) : "";
  const steps: MelaStep[] = [];
  const meterStart = level;
  let win = 0;
  let step = 0;
  while (board.evaluate() > 0) {
    const mult = free ? freeMeter[level] : baseMeter[Math.min(step, baseMeter.length - 1)];
    const pay = board.clusterPay();
    if (onCluster) for (let k = 0; k < board.n; k++) onCluster(board.cSym[k], board.cSize[k], mult);
    if (record) steps.push({ board: encodeBoard(board.g), clusters: board.clusters(), mult, win: round4(pay * mult) });
    win += pay * mult;
    if (free && level < freeMeter.length - 1) level++;
    step++;
    board.tumble(rng, free);
  }
  const scatters = board.scatters();
  win = round4(win);
  const round: MelaRound | null = record
    ? { start, steps, final: encodeBoard(board.g), scatters, win, meterStart: free ? meterStart : 0, meterEnd: free ? level : 0, awarded: 0 }
    : null;
  return { win, scatters, level, round };
}

/** Free spins for `scatters` baskets on a paid spin's final board (0 below SCATTERS_TO_TRIGGER). */
export function freeSpinsFor(scatters: number): number {
  if (scatters < SCATTERS_TO_TRIGGER) return 0;
  return FREE_SPINS_AWARD[Math.min(scatters, SCATTERS_TO_TRIGGER + FREE_SPINS_AWARD.length - 1) - SCATTERS_TO_TRIGGER];
}

/** Plays `count` free spins (and their retriggers) from meter step 0, adding to `total`; stops at MAX_WIN. */
export function playFreeSpins(
  board: MelaBoard,
  rng: Rng,
  count: number,
  total: number,
  record: boolean,
  onCluster?: (symbol: number, size: number, mult: number) => void
): { total: number; capped: boolean; awarded: number; played: number; rounds: MelaRound[] } {
  const rounds: MelaRound[] = [];
  let left = count;
  let awarded = count;
  let played = 0;
  let level = 0;
  let capped = total >= MAX_WIN;
  while (left > 0 && !capped) {
    left--;
    played++;
    const r = playRound(board, rng, true, level, record, onCluster);
    level = r.level;
    total += r.win;
    let add = 0;
    if (r.scatters >= SCATTERS_TO_TRIGGER) add = Math.max(0, Math.min(RETRIGGER_SPINS, MAX_FREE_SPINS - played - left));
    left += add;
    awarded += add;
    if (r.round) {
      r.round.awarded = add;
      rounds.push(r.round);
    }
    if (total >= MAX_WIN) capped = true;
  }
  return { total, capped, awarded, played, rounds };
}

/** One spin: a paid spin and the free spins it starts, or (buy) the bought free spins on their own. */
export function playSpin(rng: Rng, buy: boolean, model: Model = MODEL): MelaOutcome {
  const board = new MelaBoard(model);
  let total = 0;
  let base: MelaRound | null = null;
  let award = BUY_FREE_SPINS;
  if (!buy) {
    const r = playRound(board, rng, false, 0, true);
    base = r.round!;
    total = r.win;
    award = freeSpinsFor(r.scatters);
    base.awarded = award;
  }
  let capped = total >= MAX_WIN;
  let free: MelaRound[] = [];
  let freeAwarded = 0;
  if (award > 0 && !capped) {
    const fs = playFreeSpins(board, rng, award, total, true);
    total = fs.total;
    capped = fs.capped;
    free = fs.rounds;
    freeAwarded = fs.awarded;
  }
  if (total >= MAX_WIN) {
    total = MAX_WIN;
    capped = true;
  }
  return { bought: buy, base, free, freeAwarded, totalWin: round4(total), capped };
}

export function replayMelaSpin(serverSeed: string, clientSeed: string, nonce: number, buy: boolean): MelaOutcome {
  return playSpin(melaRng(serverSeed, clientSeed, nonce), buy);
}
