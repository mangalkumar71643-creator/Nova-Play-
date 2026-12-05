import { createHmac } from "crypto";

/**
 * Kismat Tota (working name in KISMAT_TOTA_NAME): a fortune-teller slot with a parrot astrologer, five reels of three rows.
 *
 * - The bet plays 10 fixed LINES. A line pays for 3, 4 or 5 of one symbol on the reels next to each other from the first
 *   reel (PAYS, in line bets: one line bet is the bet / 10). Every line pays its own win; they add up.
 * - The TOTA (the parrot, the WILD) shows on reels 2, 3 and 4 only and stands in for every symbol except the KUNDLI.
 * - The KUNDLI (the star chart, the scatter) pays anywhere on the reels: 3, 4 or 5 of them pay 2, 10 or 50 times the bet
 *   and start 10, 15 or 20 FREE SPINS.
 * - In the free spins EVERY WIN IS TRIPLED (x3), line wins and KUNDLI pays alike, and 3, 4 or 5 KUNDLIs give 10, 15 or 20
 *   more free spins (a spin plays at most MAX_FREE_SPINS in all). The free spins turn their own reels, with more parrots
 *   (reels 2 to 4 carry a stack of three).
 * - BUY FREE SPINS gives BUY_FREE_SPINS free spins at once for BUY_PRICE times the bet.
 *
 * The bet is COINS (one coin a line) x Coin Value x Bet Level, and every win below is counted in stakes (the whole bet).
 * Every draw comes from the spin's random stream (provably fair seeds), so a spin replays exactly from its seeds.
 *
 * The return is exact, not measured: the reels stop independently and uniformly, so a line's expected pay is a product of
 * each reel's chance of showing the symbol (or the parrot), the KUNDLIs' count is a sum over the reels, and the free spins
 * are independent rounds whose number follows the retriggers (getStats; scripts/check-kismat-tota.ts checks it against
 * every one of the 48 million stops of the five reels and plays the real code).
 */
export const KISMAT_TOTA_NAME = "Kismat Tota";

export const REELS = 5;
export const ROWS = 3;

/** The symbols: the parrot (WILD), the star chart (SCATTER), the four fortune charms (top pays first), then the cards. */
export const SYMBOLS = ["WILD", "SCATTER", "CHAND", "ANGOOTHI", "KAUDI", "MORPANKH", "A", "K", "Q", "J", "TEN"] as const;
export type TotaSymbol = (typeof SYMBOLS)[number];
export const WILD = 0;
export const SCATTER = 1;
/** One letter per symbol (SYMBOLS order). A window is 15 letters: reel by reel from the left, each reel top to bottom. */
export const CODES = "WSMGCPAKQJT";

/** The 10 lines: the row (0 top, 1 middle, 2 bottom) each line reads on reels 1 to 5. */
export const LINES: number[][] = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [1, 2, 2, 2, 1],
  [1, 0, 0, 0, 1],
  [2, 2, 1, 0, 0],
  [0, 0, 1, 2, 2],
  [2, 1, 1, 1, 0],
];
export const LINE_COUNT = LINES.length;

/** What a line pays for 3, 4 and 5 of a kind, in line bets (SYMBOLS order; the parrot and the KUNDLI pay no line). */
export const PAYS: number[][] = [
  [],
  [],
  [40, 200, 1000], // CHAND (the moon and star charm)
  [30, 100, 500], // ANGOOTHI (the ruby ring)
  [20, 75, 300], // KAUDI (the cowrie shells)
  [15, 50, 250], // MORPANKH (the peacock feather)
  [10, 40, 150], // A
  [8, 30, 120], // K
  [5, 20, 100], // Q
  [5, 20, 75], // J
  [4, 15, 60], // TEN
];

/** KUNDLIs anywhere: what 3, 4 and 5 of them pay (in stakes) and how many free spins they give (index = how many). */
export const SCATTER_PAYS = [0, 0, 0, 2, 10, 50];
export const FREE_SPINS_AWARD = [0, 0, 0, 10, 15, 20];
export const SCATTERS_TO_TRIGGER = 3;
/** Every free-spin win is multiplied by this. */
export const FREE_MULTIPLIER = 3;
/** Most free spins one spin can play (retriggers stop adding at this many). */
export const MAX_FREE_SPINS = 100;
/** BUY FREE SPINS: the price in stakes, and the free spins it gives. */
export const BUY_PRICE = 46.5;
export const BUY_FREE_SPINS = 10;

/** The bet: COINS (one a line) x Coin Value x Bet Level, in rupees. */
export const COINS = LINE_COUNT;
export const COIN_VALUES = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100];
export const BET_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/**
 * The reels, top to bottom and wrapping round (letters as CODES: W parrot, S KUNDLI, M CHAND, G ANGOOTHI, C KAUDI, P MORPANKH,
 * T TEN). The parrot only on reels 2 to 4; one KUNDLI a reel, so a reel shows at most one.
 */
const strip = (s: string) => Array.from(s, (c) => CODES.indexOf(c));
export const STRIPS: number[][] = [
  strip("KMCAJAJTKQTKTQTSGQTMKQJGTJPTKAJPJQC"),
  strip("TGQWQAJTKCATPSTJCPWJAWMJQJKQTKJATQ"),
  strip("JATJGTQTQWPCQKPJTJAWCTJKJTSMAQKWAQ"),
  strip("TJQJKWMAWCTWQTKJQAJQATCPQTJGSTKAJP"),
  strip("CQAQJKQTAQTJTQTGTKTPACJQTPJAMJKTJKS"),
];
/** The free spins' reels: reels 1 and 5 as above; reels 2 to 4 with six parrots each, three of them stacked. */
export const FREE_STRIPS: number[][] = [
  STRIPS[0],
  strip("TGQWWWQAJTKCATPSTJWCPWJAWMJQJKQTKJATQ"),
  strip("JATJGTQTQWWWPCQKPJWTJAWCTJKJTSMAQKWAQ"),
  strip("TJQJKWWWMAWCTWQTKJWQAJQATCPQTJGSTKAJP"),
  STRIPS[4],
];

// ---------------------------------------------------------------------------------------------------------------------
// The random stream

export type Rng = () => number;

/** The spin's random stream: HMAC-SHA256(serverSeed, "<clientSeed>:kismattota:<nonce>:<block>"), read as 32-bit numbers. */
export function totaRng(serverSeed: string, clientSeed: string, nonce: number): Rng {
  let block = 0;
  let buf: Buffer | null = null;
  let offset = 32;
  return () => {
    if (offset >= 32) {
      buf = createHmac("sha256", serverSeed).update(`${clientSeed}:kismattota:${nonce}:${block++}`).digest();
      offset = 0;
    }
    const v = buf!.readUInt32BE(offset);
    offset += 4;
    return v / 0x100000000;
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Playing

/** A line that paid: which line, the symbol, how many reels from the first, its pay in line bets and its win in stakes. */
export type TotaLineWin = { line: number; symbol: number; count: number; pay: number; win: number };

export type TotaRound = {
  /** Where each reel stopped (the top row's place on the reel). */
  stops: number[];
  /** What showed: 15 letters (CODES), reel by reel from the left, each reel top to bottom (index = reel x 3 + row). */
  window: string;
  lines: TotaLineWin[];
  /** KUNDLIs on show, and what they paid in stakes (multiplier included). */
  scatters: number;
  scatterWin: number;
  /** 1 in a paid spin, FREE_MULTIPLIER in the free spins. */
  mult: number;
  /** Everything the round won, in stakes. */
  win: number;
  /** Free spins this round gave (the trigger in a paid spin, a retrigger in the free spins, cut at MAX_FREE_SPINS). */
  awarded: number;
};

export type TotaOutcome = {
  bought: boolean;
  /** The paid spin (null when the free spins were bought). */
  base: TotaRound | null;
  free: TotaRound[];
  /** Free spins given in all (the trigger or the buy, and every retrigger). */
  freeAwarded: number;
  /** The spin's win in stakes, free spins included. */
  totalWin: number;
};

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

/** What each reel shows, top to bottom: window[reel][row]. */
export function windowFor(strips: number[][], stops: number[]): number[][] {
  return strips.map((s, r) => Array.from({ length: ROWS }, (_, row) => s[(stops[r] + row) % s.length]));
}

export function encodeWindow(win: number[][]): string {
  return win.map((col) => col.map((c) => CODES[c]).join("")).join("");
}

export function decodeWindow(s: string): number[][] {
  return Array.from({ length: REELS }, (_, r) => Array.from({ length: ROWS }, (_, row) => CODES.indexOf(s[r * ROWS + row])));
}

/** The line wins (in stakes, before any multiplier) of a window. */
export function lineWins(win: number[][]): TotaLineWin[] {
  const out: TotaLineWin[] = [];
  LINES.forEach((rows, line) => {
    const symbol = win[0][rows[0]];
    // The first reel has no parrot, so it names the line's symbol; a KUNDLI there pays no line.
    if (symbol === SCATTER || symbol === WILD) return;
    let count = 1;
    while (count < REELS) {
      const c = win[count][rows[count]];
      if (c !== symbol && c !== WILD) break;
      count++;
    }
    if (count >= 3) {
      const pay = PAYS[symbol][count - 3];
      out.push({ line, symbol, count, pay, win: round4(pay / LINE_COUNT) });
    }
  });
  return out;
}

export function countScatters(win: number[][]): number {
  return win.reduce((n, col) => n + col.filter((c) => c === SCATTER).length, 0);
}

/** One round on the given reels: five stops from the stream, the window, its wins (times `mult`) and the free spins it gives. */
function playRound(rng: Rng, strips: number[][], mult: number): TotaRound {
  const stops = strips.map((s) => Math.floor(rng() * s.length));
  const win = windowFor(strips, stops);
  const lines = lineWins(win).map((l) => ({ ...l, win: round4(l.win * mult) }));
  const scatters = countScatters(win);
  const scatterWin = round4((SCATTER_PAYS[Math.min(scatters, 5)] ?? 0) * mult);
  const lineTotal = lines.reduce((s, l) => s + l.win, 0);
  return {
    stops,
    window: encodeWindow(win),
    lines,
    scatters,
    scatterWin,
    mult,
    win: round4(lineTotal + scatterWin),
    awarded: FREE_SPINS_AWARD[Math.min(scatters, 5)] ?? 0,
  };
}

/** One spin (or bought free spins) from a random stream. */
export function playSpin(rng: Rng, buy: boolean): TotaOutcome {
  const base = buy ? null : playRound(rng, STRIPS, 1);
  let given = buy ? BUY_FREE_SPINS : base!.awarded;
  const free: TotaRound[] = [];
  while (free.length < given) {
    const r = playRound(rng, FREE_STRIPS, FREE_MULTIPLIER);
    r.awarded = Math.min(r.awarded, MAX_FREE_SPINS - given);
    given += r.awarded;
    free.push(r);
  }
  const totalWin = round4((base?.win ?? 0) + free.reduce((s, r) => s + r.win, 0));
  return { bought: buy, base, free, freeAwarded: given, totalWin };
}

export function replayTotaSpin(serverSeed: string, clientSeed: string, nonce: number, buy: boolean): TotaOutcome {
  return playSpin(totaRng(serverSeed, clientSeed, nonce), buy);
}

// ---------------------------------------------------------------------------------------------------------------------
// Exact statistics

/** The expected line win of one spin on these reels, in stakes (all 10 lines; no multiplier). */
export function lineExpectation(strips: number[][]): number {
  const freq = strips.map((s) => {
    const f = new Array(SYMBOLS.length).fill(0);
    s.forEach((c) => (f[c] += 1 / s.length));
    return f;
  });
  let perLine = 0;
  for (let sym = 2; sym < SYMBOLS.length; sym++) {
    // Each line reads one cell a reel, and a reel's cell is any of its stops with the same chance, so every line's
    // expectation is the same: the first reel shows the symbol, the next reels it or the parrot, then (below 5) not.
    const g = freq.map((f, r) => (r === 0 ? f[sym] : f[sym] + f[WILD]));
    const [p3, p4, p5] = PAYS[sym];
    perLine += g[0] * g[1] * g[2] * (p3 * (1 - g[3]) + g[3] * (p4 * (1 - g[4]) + p5 * g[4]));
  }
  // A line pays perLine line bets on average, that is perLine / 10 stakes, and the ten lines together perLine stakes.
  return perLine;
}

/** The chance of each number of KUNDLIs on show (index = how many; each reel shows at most one, so 0 to 5 carry it all). */
export function scatterDistribution(strips: number[][]): number[] {
  let dist = [1];
  for (const s of strips) {
    const per = new Array(ROWS + 1).fill(0);
    for (let stop = 0; stop < s.length; stop++) {
      let k = 0;
      for (let row = 0; row < ROWS; row++) if (s[(stop + row) % s.length] === SCATTER) k++;
      per[k] += 1 / s.length;
    }
    const next = new Array(dist.length + ROWS).fill(0);
    dist.forEach((p, i) => per.forEach((q, j) => (next[i + j] += p * q)));
    dist = next;
  }
  return dist;
}

/**
 * The average number of free spins played from `start` given ones: every free spin adds FREE_SPINS_AWARD[k] with the chance
 * of k KUNDLIs on the free reels, never past MAX_FREE_SPINS in all.
 */
export function expectedFreeSpins(start: number, freeDist: number[]): number {
  const adds: [number, number][] = [];
  let none = 0;
  freeDist.forEach((p, k) => {
    const add = FREE_SPINS_AWARD[Math.min(k, 5)] ?? 0;
    if (add > 0) adds.push([add, p]);
    else none += p;
  });
  // E[played p, given g] for p < g <= MAX: one spin, then the next state; filled from the end.
  const M = MAX_FREE_SPINS;
  const E: Float64Array[] = Array.from({ length: M + 1 }, () => new Float64Array(M + 1));
  for (let p = M - 1; p >= 0; p--) {
    for (let g = p + 1; g <= M; g++) {
      let e = 1 + none * (p + 1 < g ? E[p + 1][g] : 0);
      for (const [add, q] of adds) {
        const g2 = Math.min(g + add, M);
        e += q * (p + 1 < g2 ? E[p + 1][g2] : 0);
      }
      E[p][g] = e;
    }
  }
  return E[0][Math.min(start, M)];
}

export interface TotaStats {
  /** A paid spin's average line win and KUNDLI pay, in stakes. */
  baseLines: number;
  baseScatter: number;
  /** Chance a paid spin wins anything (a line or 3+ KUNDLIs). */
  hitRate: number;
  /** Chance a paid spin starts the free spins. */
  featureChance: number;
  /** One free spin's average win, x3 included, and the chance it adds free spins. */
  freeSpinMean: number;
  retriggerChance: number;
  /** The average win of the free spins a paid spin starts, and of a bought set, in stakes. */
  featureMean: number;
  buyMean: number;
  /** Average free spins played after a trigger (retriggers included). */
  featureSpins: number;
  rtp: number;
  buyRtp: number;
}

let cached: TotaStats | null = null;

export function getStats(): TotaStats {
  if (cached) return cached;
  const baseLines = lineExpectation(STRIPS);
  const baseDist = scatterDistribution(STRIPS);
  const freeDist = scatterDistribution(FREE_STRIPS);
  const scatterPay = (dist: number[]) => dist.reduce((s, p, k) => s + p * (SCATTER_PAYS[Math.min(k, 5)] ?? 0), 0);
  const baseScatter = scatterPay(baseDist);
  const freeSpinMean = FREE_MULTIPLIER * (lineExpectation(FREE_STRIPS) + scatterPay(freeDist));
  const retriggerChance = freeDist.slice(SCATTERS_TO_TRIGGER).reduce((s, p) => s + p, 0);
  // The free spins are independent rounds and whether another one is played depends only on the ones before it, so their
  // total averages (average spins played) x (one spin's average).
  let featureChance = 0;
  let featureSum = 0;
  let spinsSum = 0;
  baseDist.forEach((p, k) => {
    const award = FREE_SPINS_AWARD[Math.min(k, 5)] ?? 0;
    if (award > 0) {
      const n = expectedFreeSpins(award, freeDist);
      featureChance += p;
      featureSum += p * n * freeSpinMean;
      spinsSum += p * n;
    }
  });
  const buyMean = expectedFreeSpins(BUY_FREE_SPINS, freeDist) * freeSpinMean;

  // Hit rate: a line needs three in a row from the first reel, so reels 1 to 3 decide the lines; a spin without a line
  // still wins with 3+ KUNDLIs, which reels 4 and 5 can complete.
  const windows = (s: number[]) => Array.from({ length: s.length }, (_, stop) => Array.from({ length: ROWS }, (_, row) => s[(stop + row) % s.length]));
  const w = STRIPS.map(windows);
  const sc = (cells: number[]) => cells.filter((c) => c === SCATTER).length;
  const late = [0, 0, 0];
  for (const a of w[3]) for (const b of w[4]) late[Math.min(sc(a) + sc(b), 2)] += 1 / (w[3].length * w[4].length);
  let hits = 0;
  for (const a of w[0])
    for (const b of w[1])
      for (const c of w[2]) {
        let line = false;
        for (const rows of LINES) {
          const s = a[rows[0]];
          if (s === SCATTER || s === WILD) continue;
          const x = b[rows[1]];
          const y = c[rows[2]];
          if ((x === s || x === WILD) && (y === s || y === WILD)) {
            line = true;
            break;
          }
        }
        if (line) hits += 1;
        else {
          const need = SCATTERS_TO_TRIGGER - (sc(a) + sc(b) + sc(c));
          hits += need <= 0 ? 1 : need === 1 ? late[1] + late[2] : need === 2 ? late[2] : 0;
        }
      }
  const hitRate = hits / (w[0].length * w[1].length * w[2].length);

  cached = {
    baseLines,
    baseScatter,
    hitRate,
    featureChance,
    freeSpinMean,
    retriggerChance,
    featureMean: featureSum / featureChance,
    buyMean,
    featureSpins: spinsSum / featureChance,
    rtp: baseLines + baseScatter + featureSum,
    buyRtp: buyMean / BUY_PRICE,
  };
  return cached;
}
