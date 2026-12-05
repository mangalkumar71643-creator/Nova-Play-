/**
 * Checks the fortune-teller slot's maths (working name Kismat Tota) without a database:
 *
 *   cd backend && DATABASE_URL=postgresql://x@127.0.0.1:1/x JWT_SECRET=check npx tsx scripts/check-kismat-tota.ts
 *
 * 1. The reels and the tables are what the rules say: five reels of three rows, the parrot (WILD) only on reels 2 to 4,
 *    one KUNDLI a reel, ten different lines, pays that grow with the count, the free reels' extra parrots and their stack.
 * 2. The way the game counts its return is exact: on small test reels every stop combination of the five reels is played
 *    through the play code (lineWins, countScatters), and the totals equal the per-reel formulas the game uses.
 * 3. On the real reels every one of the 48 million stop combinations (and the 62 million of the free reels) is counted:
 *    the line wins, the KUNDLIs and the hit rate equal the formulas; a fast counter does this, and it is first checked to
 *    agree with the play code on a million random windows.
 * 4. The free spins: the average number played after a trigger (the retrigger table, at most MAX_FREE_SPINS) equals a
 *    simulation; simulated spins and bought free spins (the real play code and its random stream) return the exact figures
 *    within four standard errors.
 * 5. Every spin adds up, the free spins are tripled, a bought set plays 10 (plus retriggers), nothing passes 100 free
 *    spins, and a spin replayed from the same seeds is the same spin; the service's bets, buy cost and payout rounding.
 *
 * It prints every check and exits with 1 if one fails.
 */
import {
  BET_LEVELS,
  BUY_FREE_SPINS,
  BUY_PRICE,
  CODES,
  COIN_VALUES,
  COINS,
  FREE_MULTIPLIER,
  FREE_SPINS_AWARD,
  FREE_STRIPS,
  LINES,
  MAX_FREE_SPINS,
  PAYS,
  REELS,
  ROWS,
  SCATTER,
  SCATTER_PAYS,
  STRIPS,
  SYMBOLS,
  WILD,
  countScatters,
  decodeWindow,
  encodeWindow,
  expectedFreeSpins,
  getStats,
  lineExpectation,
  lineWins,
  replayTotaSpin,
  scatterDistribution,
  windowFor,
} from "../src/services/kismatTotaEngine";
import { generateClientSeed, generateServerSeed } from "../src/utils/rng";
import { KISMAT_TOTA_MAX_PAYOUT, allowedTotaBets, getKismatTotaConfig, kismatTotaPayout, totaBetAmount } from "../src/services/kismatTotaService";

let failed = 0;
function check(name: string, ok: boolean, detail = "") {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `  ${detail}` : ""}`);
  if (!ok) failed++;
}
const close = (a: number, b: number, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const stats = getStats();

// ---- 1. the reels and the tables
{
  check("five reels of three rows", STRIPS.length === REELS && FREE_STRIPS.length === REELS && ROWS === 3, `(base ${STRIPS.map((s) => s.length).join(", ")} · free ${FREE_STRIPS.map((s) => s.length).join(", ")})`);
  for (const [label, strips] of [["base", STRIPS], ["free", FREE_STRIPS]] as const) {
    check(`${label}: the parrot only on reels 2 to 4`, strips.every((s, r) => (r === 0 || r === 4 ? !s.includes(WILD) : s.includes(WILD))));
    check(`${label}: one KUNDLI a reel`, strips.every((s) => s.filter((c) => c === SCATTER).length === 1));
    check(`${label}: every symbol on every reel`, strips.every((s) => SYMBOLS.every((_, i) => i === WILD || s.includes(i))));
  }
  check("free reels 1 and 5 are the paid reels", FREE_STRIPS[0] === STRIPS[0] && FREE_STRIPS[4] === STRIPS[4]);
  check(
    "free reels 2 to 4: the paid reel's symbols plus three more parrots, three of them in a stack",
    [1, 2, 3].every((r) => {
      const more = FREE_STRIPS[r].filter((c) => c === WILD).length - STRIPS[r].filter((c) => c === WILD).length;
      const others = (s: number[]) => s.filter((c) => c !== WILD).join(",");
      const s = FREE_STRIPS[r];
      const stack = s.some((_, i) => [0, 1, 2].every((d) => s[(i + d) % s.length] === WILD));
      return more === 3 && others(FREE_STRIPS[r]) === others(STRIPS[r]) && stack;
    })
  );
  check("ten different lines, a row 0 to 2 on each reel", LINES.length === 10 && new Set(LINES.map((l) => l.join(""))).size === 10 && LINES.every((l) => l.length === REELS && l.every((r) => r >= 0 && r < ROWS)));
  check("the parrot and the KUNDLI pay no line; every other symbol pays 3, 4, 5 of a kind, more for more", PAYS[WILD].length === 0 && PAYS[SCATTER].length === 0 && PAYS.slice(2).every((p) => p.length === 3 && p[0] > 0 && p[0] < p[1] && p[1] < p[2]));
  check("the charms pay more than the cards", PAYS.slice(2, 6).every((p) => p[2] >= PAYS[6][2]));
  check("KUNDLIs: 3, 4, 5 pay 2, 10, 50 bets and give 10, 15, 20 free spins", SCATTER_PAYS.slice(3).join() === "2,10,50" && FREE_SPINS_AWARD.slice(3).join() === "10,15,20" && SCATTER_PAYS.slice(0, 3).every((x) => x === 0));
  check("free spins x3, at most 100; buy: 10 free spins for 46.5 bets", FREE_MULTIPLIER === 3 && MAX_FREE_SPINS === 100 && BUY_FREE_SPINS === 10 && BUY_PRICE === 46.5);
  check("the codes name every symbol once", CODES.length === SYMBOLS.length && new Set(CODES).size === CODES.length);
}

// ---- 2. small test reels through the play code
{
  const small = [
    [2, 6, 1, 9, 10],
    [0, 2, 6, 9],
    [6, 0, 10, 2, 1],
    [10, 2, 0, 9],
    [6, 2, 1, 10, 9],
  ];
  let lineSum = 0;
  const dist = new Array(REELS + 1).fill(0);
  let n = 0;
  const stops = [0, 0, 0, 0, 0];
  const lens = small.map((s) => s.length);
  const rec = (r: number) => {
    if (r === REELS) {
      const win = windowFor(small, stops);
      lineSum += lineWins(win).reduce((s, l) => s + l.win, 0);
      dist[countScatters(win)]++;
      n++;
      return;
    }
    for (let i = 0; i < lens[r]; i++) {
      stops[r] = i;
      rec(r + 1);
    }
  };
  rec(0);
  const formula = lineExpectation(small);
  check("test reels: every stop through the play code = the line formula", close(lineSum / n, formula, 1e-9), `(${(lineSum / n).toFixed(9)} vs ${formula.toFixed(9)})`);
  const d = scatterDistribution(small);
  check("test reels: KUNDLI counts through the play code = the formula", dist.every((c, k) => close(c / n, d[k] ?? 0, 1e-12)));
}

// ---- 3. the real reels, every stop
type Fast = { lineSum: number; scatter: number[]; hits: number; n: number; maxWin: number };
function countAll(strips: number[][]): Fast {
  const L = strips.map((s) => s.length);
  const cell = strips.map((s) => Int8Array.from({ length: s.length * ROWS }, (_, i) => s[(Math.floor(i / ROWS) + (i % ROWS)) % s.length]));
  const sc = strips.map((s, r) => Int8Array.from({ length: s.length }, (_, stop) => [0, 1, 2].filter((row) => cell[r][stop * ROWS + row] === SCATTER).length));
  const pays = PAYS.map((p) => p.map((x) => x / 10));
  let lineSum = 0;
  let hits = 0;
  let n = 0;
  let maxWin = 0;
  const scatter = new Array(REELS + 1).fill(0);
  const lr = LINES.map((l) => Int8Array.from(l));
  for (let a = 0; a < L[0]; a++)
    for (let b = 0; b < L[1]; b++)
      for (let c = 0; c < L[2]; c++)
        for (let d = 0; d < L[3]; d++)
          for (let e = 0; e < L[4]; e++) {
            const o = [a * 3, b * 3, c * 3, d * 3, e * 3];
            let win = 0;
            for (let li = 0; li < 10; li++) {
              const rows = lr[li];
              const s = cell[0][o[0] + rows[0]];
              if (s === SCATTER) continue;
              let k = 1;
              while (k < 5) {
                const x = cell[k][o[k] + rows[k]];
                if (x !== s && x !== WILD) break;
                k++;
              }
              if (k >= 3) win += pays[s][k - 3];
            }
            const ks = sc[0][a] + sc[1][b] + sc[2][c] + sc[3][d] + sc[4][e];
            scatter[ks]++;
            lineSum += win;
            const total = win + (SCATTER_PAYS[ks] ?? 0);
            if (total > 0) hits++;
            if (total > maxWin) maxWin = total;
            n++;
          }
  return { lineSum, scatter, hits, n, maxWin };
}
{
  // the fast counter is the play code: a million random windows
  const rnd = () => Math.random();
  let same = true;
  for (let t = 0; t < 1_000_000 && same; t++) {
    const strips = t % 2 ? FREE_STRIPS : STRIPS;
    const stops = strips.map((s) => Math.floor(rnd() * s.length));
    const win = windowFor(strips, stops);
    const play = lineWins(win).reduce((s, l) => s + l.win, 0);
    let fast = 0;
    for (const rows of LINES) {
      const s = win[0][rows[0]];
      if (s === SCATTER) continue;
      let k = 1;
      while (k < 5 && (win[k][rows[k]] === s || win[k][rows[k]] === WILD)) k++;
      if (k >= 3) fast += PAYS[s][k - 3] / 10;
    }
    if (Math.abs(play - fast) > 1e-9) same = false;
    if (encodeWindow(decodeWindow(encodeWindow(win))) !== encodeWindow(win)) same = false;
  }
  check("the fast counter agrees with the play code on a million random windows", same);

  const t0 = Date.now();
  const base = countAll(STRIPS);
  const free = countAll(FREE_STRIPS);
  console.log(`     counted ${base.n.toLocaleString()} paid and ${free.n.toLocaleString()} free stop combinations in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  check("paid reels: the line win over every stop = the formula", close(base.lineSum / base.n, stats.baseLines, 1e-9), `(${(base.lineSum / base.n).toFixed(9)} vs ${stats.baseLines.toFixed(9)})`);
  const bd = scatterDistribution(STRIPS);
  check("paid reels: KUNDLI counts over every stop = the formula", base.scatter.every((c, k) => close(c / base.n, bd[k] ?? 0, 1e-12)));
  check("paid reels: the hit rate over every stop = the game's figure", close(base.hits / base.n, stats.hitRate, 1e-9), `(${((base.hits / base.n) * 100).toFixed(4)}%)`);
  check("free reels: the line win over every stop = the formula", close(free.lineSum / free.n, lineExpectation(FREE_STRIPS), 1e-9));
  const fd = scatterDistribution(FREE_STRIPS);
  check("free reels: KUNDLI counts over every stop = the formula", free.scatter.every((c, k) => close(c / free.n, fd[k] ?? 0, 1e-12)));
  const freeSpin = FREE_MULTIPLIER * (free.lineSum / free.n + free.scatter.reduce((s, c, k) => s + (c / free.n) * (SCATTER_PAYS[k] ?? 0), 0));
  check("a free spin's average win (x3) = the game's figure", close(freeSpin, stats.freeSpinMean, 1e-9), `(${freeSpin.toFixed(6)} stakes)`);
  console.log(`     biggest single window: ${base.maxWin} bets paid, ${free.maxWin} bets free (x3 = ${free.maxWin * 3})`);
}
check("the return is 90% within 0.05%", Math.abs(stats.rtp - 0.9) < 0.0005, `(${(stats.rtp * 100).toFixed(4)}%)`);
check("buying is no better than spinning, within a point", stats.buyRtp <= stats.rtp && stats.buyRtp > stats.rtp - 0.01, `(buy ${(stats.buyRtp * 100).toFixed(4)}%)`);
console.log(
  `     lines ${stats.baseLines.toFixed(5)} · KUNDLIs ${stats.baseScatter.toFixed(5)} · free spins 1 in ${(1 / stats.featureChance).toFixed(1)}, ` +
    `${stats.featureSpins.toFixed(3)} spins, ${stats.featureMean.toFixed(3)} bets on average · hit rate ${(stats.hitRate * 100).toFixed(2)}%`
);

// ---- 4. the free spins and simulated play
{
  const fd = scatterDistribution(FREE_STRIPS);
  // free spins played from 10, simulated with the retrigger chances
  let total = 0;
  const N = 2_000_000;
  for (let t = 0; t < N; t++) {
    let given = 10;
    let played = 0;
    while (played < given) {
      played++;
      const r = Math.random();
      let acc = 0;
      for (let k = 0; k < fd.length; k++) {
        acc += fd[k];
        if (r < acc) {
          given = Math.min(given + (FREE_SPINS_AWARD[Math.min(k, 5)] ?? 0), MAX_FREE_SPINS);
          break;
        }
      }
    }
    total += played;
  }
  const e10 = expectedFreeSpins(10, fd);
  check("free spins played from 10 (retriggers, at most 100) = the formula", Math.abs(total / N - e10) < 0.01, `(${(total / N).toFixed(4)} vs ${e10.toFixed(4)})`);
  check("starting at the cap plays exactly the cap", close(expectedFreeSpins(MAX_FREE_SPINS, fd), MAX_FREE_SPINS, 1e-12));

  const play = (buy: boolean, n: number) => {
    let sum = 0;
    let sq = 0;
    let features = 0;
    let bad = 0;
    for (let i = 0; i < n; i++) {
      const o = replayTotaSpin(generateServerSeed(), generateClientSeed(), i, buy);
      const w = o.totalWin;
      sum += w;
      sq += w * w;
      if (o.free.length > 0) features++;
      const parts = (o.base?.win ?? 0) + o.free.reduce((s, r) => s + r.win, 0);
      const freeTriple = o.free.every((r) => r.mult === 3 && Math.abs(r.win - (r.lines.reduce((s, l) => s + l.win, 0) + r.scatterWin)) < 1e-6);
      const given = (buy ? BUY_FREE_SPINS : (o.base?.awarded ?? 0)) + o.free.reduce((s, r) => s + r.awarded, 0);
      if (Math.abs(parts - w) > 1e-6 || !freeTriple || given !== o.free.length || o.free.length > MAX_FREE_SPINS || o.freeAwarded !== o.free.length) bad++;
      if (buy && (o.base !== null || o.free.length < BUY_FREE_SPINS)) bad++;
    }
    const mean = sum / n;
    const se = Math.sqrt((sq / n - mean * mean) / n);
    return { mean, se, features, bad };
  };
  const t0 = Date.now();
  const paid = play(false, 3_000_000);
  check("3,000,000 simulated spins return the exact figure within 4 standard errors", Math.abs(paid.mean - stats.rtp) < 4 * paid.se, `(${(paid.mean * 100).toFixed(3)}% ± ${(paid.se * 100).toFixed(3)} vs ${(stats.rtp * 100).toFixed(3)}%)`);
  const fsRate = paid.features / 3_000_000;
  const fsSe = Math.sqrt((stats.featureChance * (1 - stats.featureChance)) / 3_000_000);
  check("free spins start as often as the reels say", Math.abs(fsRate - stats.featureChance) < 4 * fsSe, `(1 in ${(1 / fsRate).toFixed(1)} vs 1 in ${(1 / stats.featureChance).toFixed(1)})`);
  check("every simulated spin adds up (x3 free spins, retriggers, the 100 cap)", paid.bad === 0, `(${paid.bad} bad)`);
  const bought = play(true, 300_000);
  check("300,000 simulated bought sets return the exact figure within 4 standard errors", Math.abs(bought.mean - stats.buyMean) < 4 * bought.se, `(${bought.mean.toFixed(3)} ± ${bought.se.toFixed(3)} vs ${stats.buyMean.toFixed(3)} bets)`);
  check("every bought set plays 10 free spins or more and adds up", bought.bad === 0, `(${bought.bad} bad)`);
  console.log(`     simulated in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

// ---- 5. replay and the service
{
  const s = generateServerSeed();
  const c = generateClientSeed();
  check("a spin replays exactly from its seeds", JSON.stringify(replayTotaSpin(s, c, 7, false)) === JSON.stringify(replayTotaSpin(s, c, 7, false)) && JSON.stringify(replayTotaSpin(s, c, 7, true)) === JSON.stringify(replayTotaSpin(s, c, 7, true)));
  check("another nonce is another spin", JSON.stringify(replayTotaSpin(s, c, 7, false)) !== JSON.stringify(replayTotaSpin(s, c, 8, false)));
  const o = replayTotaSpin(s, c, 9, false);
  check("the window string shows the stops", encodeWindow(windowFor(STRIPS, o.base!.stops)) === o.base!.window);

  check("bet = 10 coins x Coin Value x Bet Level", totaBetAmount(0.1, 1) === 1 && totaBetAmount(1, 1) === 10 && totaBetAmount(0.2, 3) === 6 && totaBetAmount(100, 10) === 10_000 && COINS === 10);
  const bets = allowedTotaBets();
  check("every bet is whole rupees, so 46.5 bets is whole paise", bets.every((b) => Number.isInteger(b.amount) && Number.isInteger(b.amount * BUY_PRICE * 2)));
  check("the bets lie within the games' stake limits", bets.length > 0 && bets.every((b) => COIN_VALUES.includes(b.coin) && BET_LEVELS.includes(b.level)));
  check("payout = stake x win rounded down to the paisa", kismatTotaPayout(10, 0.4) === 4 && kismatTotaPayout(3, 0.1333) === 0.39 && kismatTotaPayout(7, 1.2) === 8.4);
  check("payout never passes the 5 lakh limit", kismatTotaPayout(10_000, 10_000) <= KISMAT_TOTA_MAX_PAYOUT);
  const cfg = getKismatTotaConfig();
  check(
    "the config carries the tables and the exact figures (rounded down)",
    cfg.coins === 10 && cfg.lines.length === 10 && cfg.rtpPercent === Math.floor(stats.rtp * 10000) / 100 && cfg.rtpPercent <= stats.rtp * 100 && cfg.featureChanceOneIn === Math.round(1 / stats.featureChance),
    `(RTP ${cfg.rtpPercent}% · buy ${cfg.buyRtpPercent}% · hit ${cfg.hitRatePercent}% · 1 in ${cfg.featureChanceOneIn} · ${cfg.featureMeanStakes} bets)`
  );
}

console.log(failed === 0 ? "\nall checks passed" : `\n${failed} check(s) FAILED`);
process.exit(failed === 0 ? 0 : 1);
