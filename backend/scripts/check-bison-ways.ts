/**
 * Checks the wildlife ways slot's maths (working name Bison Thunder) without a database:
 *
 *   cd backend && DATABASE_URL=postgresql://x@127.0.0.1:1/x JWT_SECRET=check npx tsx scripts/check-bison-ways.ts
 *
 * 1. The reels are what the rules say: six reels, WILDs only on reels 2 to 5, never two WILDs or two SCATTERs in one reel's
 *    four rows, the paytable, scatter pays and free-game awards, the WILD multipliers' weights, the buy price.
 * 2. The way the game counts its return is exact: on small test reels, every stop combination of the six reels (and, in the
 *    free games, every multiplier of every WILD in sight, with its chance) is played through the play code (evaluate), and
 *    the totals equal the per-reel formula the game uses (spinExpectation).
 * 3. On the real reels that formula gives 90% within 0.01%; the hit rate the game reports is counted through the play code
 *    over every stop of reels 1 to 3 (which decide whether a spin wins).
 * 4. Simulated spins and bought bonuses (the real play code and its random stream) return the exact figures within four
 *    standard errors, and the free games start as often as the rules say.
 * 5. Every spin adds up, a bought bonus shows three scatters and plays 8 free games (plus any they add), and a spin replayed
 *    from the same seeds is the same spin.
 *
 * It prints every check and exits with 1 if one fails.
 */
import {
  BUY_FREE_GAMES,
  BUY_PRICE,
  FREE_GAMES_AWARD,
  FREE_STRIPS,
  MAX_FREE_GAMES,
  PAYING,
  PAYS,
  REELS,
  ROWS,
  SCATTER_PAYS,
  STRIPS,
  SYMBOLS,
  WILD_MULTIPLIERS,
  evaluate,
  getStats,
  replayBisonSpin,
  spinExpectation,
  windowFor,
} from "../src/services/bisonWaysEngine";
import { generateClientSeed, generateServerSeed } from "../src/utils/rng";
import { BISON_WAYS_MAX_PAYOUT, bisonWaysPayout, getBisonWaysConfig } from "../src/services/bisonWaysService";

let failed = 0;
function check(name: string, ok: boolean, detail = "") {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `  ${detail}` : ""}`);
  if (!ok) failed++;
}
const sym = (name: string) => SYMBOLS.indexOf(name as (typeof SYMBOLS)[number]);
const W = sym("WILD");
const S = sym("SCATTER");
const stats = getStats();
const close = (a: number, b: number, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

// ---- 1. the reels and the tables
{
  check("six reels, four rows", STRIPS.length === REELS && FREE_STRIPS.length === REELS && ROWS === 4, `(base ${STRIPS.map((s) => s.length).join(", ")} · free ${FREE_STRIPS.map((s) => s.length).join(", ")})`);
  for (const [label, strips] of [["base", STRIPS], ["free", FREE_STRIPS]] as const) {
    check(`${label}: WILDs only on reels 2 to 5`, strips.every((s, r) => (r === 0 || r === 5 ? !s.includes(W) : s.includes(W))));
    const spaced = strips.every((s) => s.every((x, i) => (x !== W && x !== S) || [1, 2, 3].every((d) => s[(i + d) % s.length] !== x)));
    check(`${label}: a WILD or a SCATTER never shows twice in one reel's four rows`, spaced);
    check(`${label}: every reel holds every paying symbol and a SCATTER`, strips.every((s) => s.includes(S) && PAYING.every((p) => s.includes(sym(p)))));
  }
  check("the free games' reels have 4, 4, 3 and 3 WILDs on reels 2 to 5 (the base reels 2 each)", JSON.stringify(FREE_STRIPS.slice(1, 5).map((s) => s.filter((x) => x === W).length)) === "[4,4,3,3]" && STRIPS.slice(1, 5).every((s) => s.filter((x) => x === W).length === 2));
  check(
    "the paytable (per way, 3/4/5/6 reels): bison 1/2/4/8 ... nine 0.1/0.2/0.4/0.8",
    JSON.stringify(PAYS) ===
      JSON.stringify({ BISON: [1, 2, 4, 8], BEAR: [0.8, 1.6, 3, 5], WOLF: [0.6, 1.2, 2, 4], EAGLE: [0.5, 1, 1.6, 3], MOOSE: [0.4, 0.8, 1.2, 2.4], A: [0.2, 0.4, 0.8, 1.6], K: [0.2, 0.4, 0.8, 1.6], Q: [0.1, 0.2, 0.5, 1], J: [0.1, 0.2, 0.5, 1], TEN: [0.1, 0.2, 0.4, 0.8], NINE: [0.1, 0.2, 0.4, 0.8] })
  );
  check("scatters: 3/4/5/6 pay 2/5/20/100 and start 8/12/15/20 free games", JSON.stringify(SCATTER_PAYS) === '{"3":2,"4":5,"5":20,"6":100}' && JSON.stringify(FREE_GAMES_AWARD) === '{"3":8,"4":12,"5":15,"6":20}');
  check("a free game's WILD is x2, x3 or x5 (weights out of 10,000), average x2.6675", WILD_MULTIPLIERS.reduce((s, [, w]) => s + w, 0) === 10000 && JSON.stringify(WILD_MULTIPLIERS.map(([m]) => m)) === "[2,3,5]" && stats.wildMean === 2.6675);
  check("BUY BONUS: 8 free games for 58 stakes", BUY_PRICE === 58 && BUY_FREE_GAMES === 8);
}

// ---- 2. the counting is exact: small test reels, every combination through the play code
{
  // test reels: short, with WILDs on reels 2-5 and scatters, so that every kind of win happens
  const T = (s: string) => s.split("").map((c) => ({ W: W, S: S, B: sym("BISON"), R: sym("BEAR"), A: sym("A"), N: sym("NINE") })[c as "W"]!);
  const tests = [
    ["BARNSAB", "WBANRBS", "BRWANBA", "NBARWSB", "ABWNRBA", "BNRASBA"],
    ["BBANSRB", "AWBBSRN", "BRWBNAS", "WBBASRN", "BNAWBRS", "SBBNARB"],
  ].map((t) => t.map(T));
  const multTable = WILD_MULTIPLIERS.map(([m, w]) => ({ m, p: w / 10000 }));
  let allSame = true;
  for (const strips of tests) {
    const n = strips.map((s) => s.length);
    for (const free of [false, true]) {
      let ways = 0;
      let scatterPay = 0;
      let trigger = 0;
      let award = 0;
      let combos = 0;
      const stops = [0, 0, 0, 0, 0, 0];
      const walk = (r: number) => {
        if (r === REELS) {
          const win = windowFor(strips, stops);
          combos++;
          if (!free) {
            const e = evaluate(win, null);
            ways += e.waysWin;
            scatterPay += e.scatterWin;
            if (e.award > 0) trigger++;
            award += e.award;
            return;
          }
          // every multiplier of every WILD in sight, with its chance
          const wilds: [number, number][] = [];
          win.forEach((col, ri) => col.forEach((c, row) => c === W && wilds.push([ri, row])));
          const assign = (k: number, p: number, mults: (number | null)[][]) => {
            if (k === wilds.length) {
              ways += p * evaluate(win, mults).waysWin;
              return;
            }
            for (const { m, p: q } of multTable) {
              const next = mults.map((c) => c.slice());
              next[wilds[k][0]][wilds[k][1]] = m;
              assign(k + 1, p * q, next);
            }
          };
          assign(0, 1, win.map((col) => col.map(() => null)));
          const e = evaluate(win, null);
          scatterPay += e.scatterWin;
          if (e.award > 0) trigger++;
          award += e.award;
          return;
        }
        for (let i = 0; i < n[r]; i++) {
          stops[r] = i;
          walk(r + 1);
        }
      };
      walk(0);
      const formula = spinExpectation(strips, free ? stats.wildMean : 1);
      const same =
        close(ways / combos, formula.ways) && close(scatterPay / combos, formula.scatterPay) && close(trigger / combos, formula.trigger) && close(award / combos, formula.award);
      if (!same) {
        allSame = false;
        console.log("   mismatch", { free, ways: ways / combos, f: formula.ways, scatter: scatterPay / combos, fs: formula.scatterPay, trig: trigger / combos, ft: formula.trigger });
      }
    }
  }
  check("on test reels, every stop combination (and every WILD multiplier) played through the play code gives the formula's figures exactly", allSame);
}

// ---- 3. the real reels
{
  check(`the return is 90% within 0.01% (${(stats.rtp * 100).toFixed(5)}%)`, Math.abs(stats.rtp - 0.9) < 0.0001, `(ways ${(stats.baseWays * 100).toFixed(2)}%, scatters ${(stats.baseScatter * 100).toFixed(2)}%, free games ${(stats.featureChance * stats.featureMean * 100).toFixed(2)}%)`);
  check(`the bought bonus returns ${(stats.buyRtp * 100).toFixed(2)}% (no more than 90%)`, stats.buyRtp <= 0.9 && stats.buyRtp > 0.88, `(8 free games are worth ${stats.buyMean.toFixed(2)} stakes on average; the price is ${BUY_PRICE})`);
  // hit rate through the play code: reels 1 to 3 at every stop, reels 4 to 6 showing nothing that pays
  const blank = Array.from({ length: ROWS }, () => S);
  let hits = 0;
  let combos = 0;
  const [a, b, c] = STRIPS;
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j < b.length; j++)
      for (let k = 0; k < c.length; k++) {
        const w = windowFor(STRIPS.slice(0, 3), [i, j, k]);
        if (evaluate([...w, blank, blank, blank], null).wins.length > 0) hits++;
        combos++;
      }
  check(`the hit rate the game reports is the counted one (${((hits / combos) * 100).toFixed(2)}% of ${combos.toLocaleString()} combinations)`, Math.abs(hits / combos - stats.hitRate) < 1e-12);
  const cfg = getBisonWaysConfig();
  check(
    "the rules' figures",
    cfg.rtpPercent === 90 && cfg.featureChanceOneIn === Math.round(1 / stats.featureChance) && cfg.buyPrice === 58,
    `(return ${cfg.rtpPercent}%, buy ${cfg.buyRtpPercent}%, hit rate ${cfg.hitRatePercent}%, free games once in ${cfg.featureChanceOneIn} spins, worth ${cfg.featureMeanStakes}x on average)`
  );
}

// ---- 4. simulated spins
{
  const N = 1_000_000;
  let sum = 0;
  let sq = 0;
  let features = 0;
  let longest = 0;
  for (let i = 0; i < N; i++) {
    const o = replayBisonSpin(generateServerSeed(), generateClientSeed(), i, false);
    sum += o.totalWin;
    sq += o.totalWin * o.totalWin;
    if (o.freeGamesAwarded > 0) features++;
    longest = Math.max(longest, o.freeGames.length);
  }
  const mean = sum / N;
  const se = Math.sqrt(Math.max(0, sq / N - mean * mean) / N);
  check(`${N.toLocaleString()} simulated spins return ${(mean * 100).toFixed(2)}% (exact ${(stats.rtp * 100).toFixed(2)}%, within four standard errors of ${(se * 100).toFixed(2)}%)`, Math.abs(mean - stats.rtp) <= 4 * se, `(${features} free-game runs, the longest ${longest} games)`);
  const p = stats.featureChance;
  check(`the free games started once in ${(N / features).toFixed(0)} spins (${(1 / p).toFixed(0)} expected, within four standard errors)`, Math.abs(features / N - p) <= 4 * Math.sqrt((p * (1 - p)) / N));
  const NB = 100_000;
  let bsum = 0;
  let bsq = 0;
  let threeScatters = true;
  for (let i = 0; i < NB; i++) {
    const o = replayBisonSpin(generateServerSeed(), generateClientSeed(), i, true);
    bsum += o.totalWin;
    bsq += o.totalWin * o.totalWin;
    if (o.scatters !== 3 || o.waysWin !== 0 || o.scatterWin !== 0 || o.freeGamesAwarded !== 8) threeScatters = false;
    const shown = o.window.reduce((n, col) => n + col.filter((x) => x === "SCATTER").length, 0);
    if (shown !== 3) threeScatters = false;
  }
  const bmean = bsum / NB;
  const bse = Math.sqrt(Math.max(0, bsq / NB - bmean * bmean) / NB);
  check(`${NB.toLocaleString()} bought bonuses pay ${bmean.toFixed(2)} stakes on average (exact ${stats.buyMean.toFixed(2)}, within four standard errors of ${bse.toFixed(2)})`, Math.abs(bmean - stats.buyMean) <= 4 * bse);
  check("a bought bonus shows three scatters, pays nothing on the reels and starts 8 free games", threeScatters);
}

// ---- 5. every spin adds up
{
  let sums = true;
  let counts = true;
  let mults = true;
  let wins = true;
  for (let i = 0; i < 40_000; i++) {
    const o = replayBisonSpin(generateServerSeed(), generateClientSeed(), i, i % 10 === 0);
    const fg = o.freeGames.reduce((s, g) => s + g.win, 0);
    if (Math.abs(o.totalWin - Math.round((o.waysWin + o.scatterWin + fg) * 1e4) / 1e4) > 1e-6) sums = false;
    const added = o.freeGames.reduce((s, g) => s + g.added, 0);
    if (o.freeGames.length !== Math.min(MAX_FREE_GAMES, o.freeGamesAwarded + added)) counts = false;
    if (!o.bought) {
      const e = evaluate(o.window.map((col) => col.map(sym)), null);
      if (JSON.stringify(e.wins) !== JSON.stringify(o.wins) || e.scatterWin !== o.scatterWin) wins = false;
    }
    for (const g of o.freeGames) {
      g.window.forEach((col, r) =>
        col.forEach((c, row) => {
          const m = g.mults[r][row];
          if ((c === "WILD") !== (m !== null) || (m !== null && ![2, 3, 5].includes(m))) mults = false;
        })
      );
      const e = evaluate(g.window.map((col) => col.map(sym)), g.mults);
      if (JSON.stringify(e.wins) !== JSON.stringify(g.wins) || Math.abs(g.win - Math.round((e.waysWin + e.scatterWin) * 1e4) / 1e4) > 1e-6) wins = false;
    }
  }
  check("every spin's win is its ways, its scatters and its free games added up", sums);
  check("a run plays the free games it started plus the ones its scatters added", counts);
  check("in the free games every WILD (and only a WILD) carries x2, x3 or x5", mults);
  check("every spin's and every free game's wins are what the play code finds in what they show", wins);
  const s1 = generateServerSeed();
  const c1 = generateClientSeed();
  check("a spin replayed from the same seeds is the same spin", JSON.stringify(replayBisonSpin(s1, c1, 7, true)) === JSON.stringify(replayBisonSpin(s1, c1, 7, true)));
  // worked examples
  const B = sym("BISON");
  const Q = sym("Q");
  const col = (...x: number[]) => x;
  const six = [col(B, Q, Q, Q), col(W, Q, Q, Q), col(W, Q, Q, Q), col(B, Q, Q, Q), col(B, Q, Q, Q), col(B, Q, Q, Q)];
  const plain = evaluate(six, null).wins.find((w) => w.symbol === "BISON");
  check("one bison way across six reels (two WILDs) pays 8 stakes", !!plain && plain.reels === 6 && plain.ways === 1 && plain.win === 8);
  const m = six.map((c) => c.map((x) => (x === W ? null : null))) as (number | null)[][];
  m[1][0] = 2;
  m[2][0] = 3;
  const multiplied = evaluate(six, m).wins.find((w) => w.symbol === "BISON");
  check("in the free games the same way through a x2 and a x3 WILD pays 8 x 6 = 48 stakes", !!multiplied && multiplied.weightedWays === 6 && multiplied.win === 48);
  const twoWays = [col(B, B, Q, Q), col(B, Q, Q, Q), col(B, Q, Q, Q), col(Q, Q, Q, Q), col(Q, Q, Q, Q), col(Q, Q, Q, Q)];
  const tw = evaluate(twoWays, null).wins.find((w) => w.symbol === "BISON");
  check("two bisons on reel 1 and one on reels 2 and 3 make 2 ways of 3 reels: 2 stakes", !!tw && tw.ways === 2 && tw.reels === 3 && tw.win === 2);
  check(
    "one spin pays at most 5,00,000: a 1,000 bet's 1,000x pays 5,00,000, a 10 bet's 0.3x pays 3, a 1.05 bet's 0.1x pays 0.1 (rounded down)",
    BISON_WAYS_MAX_PAYOUT === 500000 && bisonWaysPayout(1000, 1000) === 500000 && bisonWaysPayout(10, 0.3) === 3 && bisonWaysPayout(1.05, 0.1) === 0.1
  );
}

console.log(failed ? `\n${failed} FAILED` : "\nall ok");
process.exit(failed ? 1 : 0);
