import { createHmac } from "crypto";

/**
 * The wildlife ways slot (working name "Bison Thunder"; the name players see is BISON_WAYS_NAME below): the maths of the
 * game, with no database in it, so the check script (scripts/check-bison-ways.ts) can prove the return.
 *
 * Six reels show four rows each and pay on 4096 WAYS: a symbol pays when it shows on the first reel and on the reels next to
 * it, left to right, at least three reels in a row; every combination of one matching cell per reel is a way, and each way
 * pays the symbol's price for that many reels (in stakes: the whole bet). The WILD (reels 2 to 5 only) stands in for every
 * symbol except the SCATTER.
 *
 * SCATTERS pay anywhere (3 to 6 of them) and start FREE GAMES: 8, 12, 15 or 20 of them. The free games play on their own
 * reels, with more WILDs, and every WILD there carries a multiplier, x2, x3 or x5; a way through several WILDs is multiplied
 * by all of them (x2 and x3 make x6). Scatters in the free games pay and add free games the same way.
 *
 * BUY BONUS starts 8 free games at once for BUY_PRICE stakes.
 *
 * The return is exact: the reels are independent, so the expected win of a way is the product of each reel's expected
 * (multiplier-weighted) count of matching cells, and the scatters' count is the sum of the reels' (see getStats).
 */

/**
 * The game's name as players see it. A working name until the owner picks one: to rename the game, change it here, in the
 * app (mobile/src/screens/bisonways/name.ts, which the title and Home tile pictures are drawn from) and in admin.html's game
 * list. Everything else (the route /bison-ways, the table BisonWaysSpin, the report key BisonWays) keeps its name.
 */
export const BISON_WAYS_NAME = "Bison Thunder";

export const SYMBOLS = ["WILD", "SCATTER", "BISON", "BEAR", "WOLF", "EAGLE", "MOOSE", "A", "K", "Q", "J", "TEN", "NINE"] as const;
export type BisonSymbol = (typeof SYMBOLS)[number];
export type PayingSymbol = Exclude<BisonSymbol, "WILD" | "SCATTER">;
const WI = 0;
const SC = 1;
export const PAYING: PayingSymbol[] = ["BISON", "BEAR", "WOLF", "EAGLE", "MOOSE", "A", "K", "Q", "J", "TEN", "NINE"];

export const REELS = 6;
export const ROWS = 4;

/** What one way pays, in stakes, for 3, 4, 5 and 6 reels. */
export const PAYS: Record<PayingSymbol, [number, number, number, number]> = {
  BISON: [1, 2, 4, 8],
  BEAR: [0.8, 1.6, 3, 5],
  WOLF: [0.6, 1.2, 2, 4],
  EAGLE: [0.5, 1, 1.6, 3],
  MOOSE: [0.4, 0.8, 1.2, 2.4],
  A: [0.2, 0.4, 0.8, 1.6],
  K: [0.2, 0.4, 0.8, 1.6],
  Q: [0.1, 0.2, 0.5, 1],
  J: [0.1, 0.2, 0.5, 1],
  TEN: [0.1, 0.2, 0.4, 0.8],
  NINE: [0.1, 0.2, 0.4, 0.8],
};
/** Scatters anywhere: what they pay (stakes) and how many free games they start. */
export const SCATTER_PAYS: Record<number, number> = { 3: 2, 4: 5, 5: 20, 6: 100 };
export const FREE_GAMES_AWARD: Record<number, number> = { 3: 8, 4: 12, 5: 15, 6: 20 };
/** A free game's WILD multiplier and its weight (out of 10,000). */
export const WILD_MULTIPLIERS: [number, number][] = [
  [2, 5125],
  [3, 3975],
  [5, 900],
];
/** What the BUY BONUS costs, in stakes: 8 free games. */
export const BUY_PRICE = 58;
export const BUY_FREE_GAMES = 8;

/**
 * The reels, top to bottom and wrapping round (W = WILD, S = SCATTER, B = BISON, R = BEAR, F = WOLF, E = EAGLE, M = MOOSE,
 * T = TEN, N = NINE). WILDs only on reels 2 to 5; a WILD or a SCATTER never shows twice in one reel's four rows.
 */
const LETTER: Record<string, number> = { W: 0, S: 1, B: 2, R: 3, F: 4, E: 5, M: 6, A: 7, K: 8, Q: 9, J: 10, T: 11, N: 12 };
const strip = (s: string) => s.split("").map((c) => LETTER[c]);
export const STRIPS: number[][] = [
  strip("NTMTJJFKNJMNRNJBEAFTJEQNKRMQATFQAAFKTAMRATQNEJMQKEBSKKBQ"),
  strip("MNJQJFRETTAAMRAANQMATMQTFJKBWMKBETKBQRFANFTJJKNEEJQWKNNQSK"),
  strip("FTAJEFMQMMQRQNBTRFKWKTJNQTEKSTBEQJAMTFANAAMNERJBQANNKWJKJK"),
  strip("JTWNKEMFNJFATRATAJJQKQASTBTEMMKNMQKNAFBQRAKBQNJJKRWMFQTNEE"),
  strip("WKNQNETNBEJQQNEWKQAESRBQBKFTANRFAJAAMNFJKKAKJRTMMTMMQJTTJF"),
  strip("NAQRFNAETFKJKRKJEJNJANMKQQTTJNQQSMJMKMAKAFNATFTRBMEBTQBE"),
];
/** The free games' reels: more WILDs (4, 4, 3 and 3 on reels 2 to 5). */
export const FREE_STRIPS: number[][] = [
  strip("EMRNMJBKAQAKEJQARKTFMNSQMANQBQTAJEEJKKTFTRNKBEQAFJNMFTNJT"),
  strip("JAFTMBJMNNQEAFFKRQTAKJJTARATMWNQKWSBJEFRKQAWBMQTEQNNENKMJWTKE"),
  strip("KATQSNQJBFBANEWRKFQTWNNETQKAAJMNJEKMMWQTKQNJARMERAJTFTEKJBMFW"),
  strip("TJRTRAETMJTBFQMEFJAQNQAKWJASWNENQJKKNFNKJEBKMETFAQAKMQBRNMTW"),
  strip("NWTRFRKAQBTNTAAQMBKFKQMJAJEKENBWMEAJWNTTRMQETMQNFJJEKASJFNKQ"),
  strip("JMJSARENNMFKFQBTERJANQMTKAQKKRTTJAEAQEJFQFKQNTMBKJMEBNNTA"),
];

// ---------------------------------------------------------------------------------------------------------------------
// One spin

export type Rng = () => number;

/** The spin's random stream: HMAC-SHA256(serverSeed, "<clientSeed>:bisonways:<nonce>:<block>"), read as 32-bit numbers. */
export function bisonRng(serverSeed: string, clientSeed: string, nonce: number): Rng {
  let block = 0;
  let buf: Buffer | null = null;
  let offset = 32;
  return () => {
    if (offset >= 32) {
      buf = createHmac("sha256", serverSeed).update(`${clientSeed}:bisonways:${nonce}:${block++}`).digest();
      offset = 0;
    }
    const v = buf!.readUInt32BE(offset);
    offset += 4;
    return v / 0x100000000;
  };
}

/** What each reel shows, top to bottom: the stop is the top row. */
export function windowFor(strips: number[][], stops: number[]): number[][] {
  return strips.map((s, r) => Array.from({ length: ROWS }, (_, row) => s[(stops[r] + row) % s.length]));
}

/** The multiplier a roll in [0, 1) gives a free game's WILD. */
export function wildMultiplier(roll: number): number {
  const total = WILD_MULTIPLIERS.reduce((s, [, w]) => s + w, 0);
  let acc = 0;
  for (const [m, w] of WILD_MULTIPLIERS) {
    acc += w;
    if (roll * total < acc) return m;
  }
  return WILD_MULTIPLIERS[WILD_MULTIPLIERS.length - 1][0];
}

export interface WayWin {
  symbol: PayingSymbol;
  /** How many reels in a row, from the first (3 to 6). */
  reels: number;
  /** How many ways (one matching cell on each of those reels). */
  ways: number;
  /** The ways counted with their WILDs' multipliers (equal to `ways` without multipliers). */
  weightedWays: number;
  /** What one way pays, in stakes. */
  pay: number;
  /** pay x weightedWays, in stakes. (The cells that make it are the symbol's and the WILDs on its first `reels` reels.) */
  win: number;
}

const round4 = (n: number) => Math.round(n * 10_000) / 10_000;

/** The way wins and the scatters of a window (window[reel][row]); `mults` gives each WILD cell's multiplier (free games). */
export function evaluate(win: number[][], mults: (number | null)[][] | null) {
  const wins: WayWin[] = [];
  let total = 0;
  for (const name of PAYING) {
    const s = SYMBOLS.indexOf(name);
    let ways = 1;
    let weighted = 1;
    let reels = 0;
    for (let r = 0; r < REELS; r++) {
      let n = 0;
      let w = 0;
      win[r].forEach((c, row) => {
        if (c === s) {
          n++;
          w += 1;
        } else if (c === WI) {
          n++;
          w += mults?.[r][row] ?? 1;
        }
      });
      if (n === 0) break;
      ways *= n;
      weighted *= w;
      reels++;
    }
    if (reels >= 3) {
      const pay = PAYS[name][reels - 3];
      const value = round4(pay * weighted);
      wins.push({ symbol: name, reels, ways, weightedWays: weighted, pay, win: value });
      total += value;
    }
  }
  const scatters = win.reduce((n, col) => n + col.filter((c) => c === SC).length, 0);
  const scatterWin = SCATTER_PAYS[Math.min(scatters, 6)] ?? 0;
  return { wins, waysWin: round4(total), scatters, scatterWin, award: FREE_GAMES_AWARD[Math.min(scatters, 6)] ?? 0 };
}

export interface FreeGame {
  stops: number[];
  window: BisonSymbol[][];
  /** Each WILD cell's multiplier (null for the other cells). */
  mults: (number | null)[][];
  wins: WayWin[];
  waysWin: number;
  scatters: number;
  scatterWin: number;
  /** Free games these scatters add (0 for fewer than 3). */
  added: number;
  /** waysWin + scatterWin, in stakes. */
  win: number;
}

export interface BisonOutcome {
  bought: boolean;
  /** The base spin (for a bought bonus: three scatters on show, nothing paid). */
  stops: number[];
  window: BisonSymbol[][];
  wins: WayWin[];
  waysWin: number;
  scatters: number;
  scatterWin: number;
  /** Free games the base spin started (or bought), before any added in the free games. */
  freeGamesAwarded: number;
  freeGames: FreeGame[];
  /** What the free games paid together, in stakes. */
  freeWin: number;
  /** The whole spin's win in stakes: waysWin + scatterWin + freeWin. */
  totalWin: number;
}

/** No round plays more free games than this (a guard; at the odds of the reels it is never near). */
export const MAX_FREE_GAMES = 500;

const names = (win: number[][]) => win.map((col) => col.map((c) => SYMBOLS[c]));

/** One free game from the random stream: six stops, then one multiplier roll for every cell (used where a WILD shows). */
function playFree(rng: Rng): FreeGame {
  const stops = FREE_STRIPS.map((s) => Math.floor(rng() * s.length));
  const win = windowFor(FREE_STRIPS, stops);
  const rolls = Array.from({ length: REELS }, () => Array.from({ length: ROWS }, () => rng()));
  const mults = win.map((col, r) => col.map((c, row) => (c === WI ? wildMultiplier(rolls[r][row]) : null)));
  const e = evaluate(win, mults);
  return {
    stops,
    window: names(win),
    mults,
    wins: e.wins,
    waysWin: e.waysWin,
    scatters: e.scatters,
    scatterWin: e.scatterWin,
    added: e.award,
    win: round4(e.waysWin + e.scatterWin),
  };
}

/** A base window with exactly three scatters (on three reels the stream picks), for a bought bonus. */
function boughtStops(rng: Rng): number[] {
  const order = [0, 1, 2, 3, 4, 5];
  // three distinct reels
  for (let i = 0; i < 3; i++) {
    const j = i + Math.floor(rng() * (order.length - i));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const withScatter = new Set(order.slice(0, 3));
  return STRIPS.map((s, r) => {
    const n = s.length;
    const fits = Array.from({ length: n }, (_, stop) => stop).filter((stop) => {
      const shows = Array.from({ length: ROWS }, (_, row) => s[(stop + row) % n]).includes(SC);
      return withScatter.has(r) ? shows : !shows;
    });
    return fits[Math.floor(rng() * fits.length)];
  });
}

/** One spin from a random stream (or a bought bonus). */
export function playSpin(rng: Rng, buy: boolean): BisonOutcome {
  let stops: number[];
  let win: number[][];
  let wins: WayWin[] = [];
  let waysWin = 0;
  let scatters: number;
  let scatterWin = 0;
  let awarded: number;
  if (buy) {
    stops = boughtStops(rng);
    win = windowFor(STRIPS, stops);
    scatters = 3;
    awarded = BUY_FREE_GAMES;
  } else {
    stops = STRIPS.map((s) => Math.floor(rng() * s.length));
    win = windowFor(STRIPS, stops);
    const e = evaluate(win, null);
    wins = e.wins;
    waysWin = e.waysWin;
    scatters = e.scatters;
    scatterWin = e.scatterWin;
    awarded = e.award;
  }
  const freeGames: FreeGame[] = [];
  let left = awarded;
  while (left > 0 && freeGames.length < MAX_FREE_GAMES) {
    const g = playFree(rng);
    freeGames.push(g);
    left += g.added - 1;
  }
  const freeWin = round4(freeGames.reduce((s, g) => s + g.win, 0));
  return {
    bought: buy,
    stops,
    window: names(win),
    wins,
    waysWin,
    scatters,
    scatterWin,
    freeGamesAwarded: awarded,
    freeGames,
    freeWin,
    totalWin: round4(waysWin + scatterWin + freeWin),
  };
}

export function replayBisonSpin(serverSeed: string, clientSeed: string, nonce: number, buy: boolean): BisonOutcome {
  return playSpin(bisonRng(serverSeed, clientSeed, nonce), buy);
}

// ---------------------------------------------------------------------------------------------------------------------
// Exact statistics

/** Per reel: each paying symbol's expected (weighted) count of matching cells and the chance it shows none, and the chance of each number of scatters. */
export function reelStats(strips: number[][], wildWeight: number) {
  return strips.map((s) => {
    const n = s.length;
    const per: Record<string, { mean: number; none: number }> = {};
    for (const name of PAYING) {
      const sym = SYMBOLS.indexOf(name);
      let sum = 0;
      let none = 0;
      for (let stop = 0; stop < n; stop++) {
        let c = 0;
        let w = 0;
        for (let row = 0; row < ROWS; row++) {
          const x = s[(stop + row) % n];
          if (x === sym) {
            c++;
            w += 1;
          } else if (x === WI) {
            c++;
            w += wildWeight;
          }
        }
        sum += w;
        if (c === 0) none++;
      }
      per[name] = { mean: sum / n, none: none / n };
    }
    const scatter = new Array(ROWS + 1).fill(0);
    for (let stop = 0; stop < n; stop++) {
      let k = 0;
      for (let row = 0; row < ROWS; row++) if (s[(stop + row) % n] === SC) k++;
      scatter[k] += 1 / n;
    }
    return { per, scatter: scatter as number[] };
  });
}

/** Expected way win of one spin, the chance of each scatter count, and what the scatters pay and award on average. */
export function spinExpectation(strips: number[][], wildWeight: number) {
  const st = reelStats(strips, wildWeight);
  let ways = 0;
  for (const name of PAYING) {
    let prod = 1;
    for (let k = 0; k < REELS; k++) {
      const { mean, none } = st[k].per[name];
      if (k >= 3) ways += PAYS[name][k - 3] * prod * none;
      prod *= mean;
    }
    ways += PAYS[name][3] * prod;
  }
  let dist = [1];
  for (const r of st) {
    const next = new Array(dist.length + ROWS).fill(0);
    dist.forEach((p, i) => r.scatter.forEach((q, j) => (next[i + j] += p * q)));
    dist = next;
  }
  let scatterPay = 0;
  let trigger = 0;
  let award = 0;
  dist.forEach((p, k) => {
    if (k >= 3) {
      scatterPay += (SCATTER_PAYS[Math.min(k, 6)] ?? 0) * p;
      trigger += p;
      award += (FREE_GAMES_AWARD[Math.min(k, 6)] ?? 0) * p;
    }
  });
  return { ways, scatterPay, trigger, award, scatterDist: dist };
}

export interface Stats {
  /** The base game's way wins and scatter pays, per spin, in stakes. */
  baseWays: number;
  baseScatter: number;
  /** Chance a base spin wins anything on the ways (counted over every stop of reels 1 to 3, which decide it). */
  hitRate: number;
  /** Chance a base spin starts the free games, and how many it starts on average when it does. */
  featureChance: number;
  awardMean: number;
  /** The average WILD multiplier of the free games. */
  wildMean: number;
  /** One free game's average win (ways and scatters), and the free games it adds on average. */
  freeGameMean: number;
  retrigger: number;
  /** The average win of the free games a base spin starts, and of the 8 a bought bonus starts. */
  featureMean: number;
  buyMean: number;
  rtp: number;
  buyRtp: number;
}

let cached: Stats | null = null;

export function getStats(): Stats {
  if (cached) return cached;
  const totalW = WILD_MULTIPLIERS.reduce((s, [, w]) => s + w, 0);
  const wildMean = WILD_MULTIPLIERS.reduce((s, [m, w]) => s + m * w, 0) / totalW;
  const base = spinExpectation(STRIPS, 1);
  const free = spinExpectation(FREE_STRIPS, wildMean);
  // Every free game is independent and adds `free.award` free games on average, so a run that starts with N free games
  // plays N / (1 - retrigger) of them on average.
  const retrigger = free.award;
  const freeGameMean = free.ways + free.scatterPay;
  const awardMean = base.award / base.trigger;
  const featureMean = (awardMean / (1 - retrigger)) * freeGameMean;
  const buyMean = (BUY_FREE_GAMES / (1 - retrigger)) * freeGameMean;
  // hit rate: a ways win needs a symbol (or WILD) on reels 1 to 3, so those reels decide it
  const win3 = STRIPS.slice(0, 3).map((s) => Array.from({ length: s.length }, (_, stop) => Array.from({ length: ROWS }, (_, row) => s[(stop + row) % s.length])));
  const paying = PAYING.map((n) => SYMBOLS.indexOf(n));
  const has = win3.map((reel) => reel.map((w) => paying.map((p) => w.includes(p) || w.includes(WI))));
  let hits = 0;
  for (const a of has[0]) for (const b of has[1]) for (const c of has[2]) if (paying.some((_, i) => a[i] && b[i] && c[i] && true)) hits++;
  // (reel 1 has no WILD, so a[i] is the symbol itself)
  const hitRate = hits / (has[0].length * has[1].length * has[2].length);
  cached = {
    baseWays: base.ways,
    baseScatter: base.scatterPay,
    hitRate,
    featureChance: base.trigger,
    awardMean,
    wildMean,
    freeGameMean,
    retrigger,
    featureMean,
    buyMean,
    rtp: base.ways + base.scatterPay + base.trigger * featureMean,
    buyRtp: buyMean / BUY_PRICE,
  };
  return cached;
}
