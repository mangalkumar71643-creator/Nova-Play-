/**
 * Checks the power-wheel slot's maths (working name Steel Horns) without a database:
 *
 *   cd backend && DATABASE_URL=postgresql://x@127.0.0.1:1/x JWT_SECRET=check npx tsx scripts/check-bull-wheel.ts
 *
 * 1. The tables are what the rules say: five reels of 40 stops with one BULL each and no two top symbols side by side, the
 *    paytable, the power-cell chance, the three wheels (ten slices, LEVEL UP on wheels 1 and 2 only), the bets.
 * 2. The way the game counts its return is exact: on small test reels, every stop combination, every set of power cells
 *    (with its chance) and every slice of every wheel spun is played through the play code (evaluate and the wheels), and
 *    the totals equal the per-reel formula the game uses (spinExpectation).
 * 3. On the real reels that formula gives 90% (rounded down to two decimals: no more than 90.01%); the hit rate and the
 *    wheel chances the rules show are the formula's.
 * 4. Simulated spins (the real play code and its random stream) return the exact figure within four standard errors, and
 *    win and start the wheels as often as the rules say.
 * 5. Every spin adds up: its win is what the play code finds in its row and cells, its wheels follow their slices, and a
 *    spin replayed from the same seeds is the same spin; the bet sizes and the payout limit work as the rules say.
 *
 * It prints every check and exits with 1 if one fails.
 */
import {
  BASE_BET,
  BET_LEVELS,
  BET_SIZES,
  LEVEL_UP,
  PAYS,
  POWER_CHANCE,
  REELS,
  STRIPS,
  SYMBOLS,
  WHEELS,
  evaluate,
  getStats,
  replayBullSpin,
  spinExpectation,
  wheelLevelFor,
  wheelMeans,
} from "../src/services/bullWheelEngine";
import { generateClientSeed, generateServerSeed } from "../src/utils/rng";
import { BULL_WHEEL_MAX_PAYOUT, allowedBets, betAmount, bullWheelPayout, getBullWheelConfig } from "../src/services/bullWheelService";

let failed = 0;
function check(name: string, ok: boolean, detail = "") {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `  ${detail}` : ""}`);
  if (!ok) failed++;
}
const sym = (name: string) => SYMBOLS.indexOf(name as (typeof SYMBOLS)[number]);
const stats = getStats();
const close = (a: number, b: number, tol = 1e-12) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const q = POWER_CHANCE[0] / POWER_CHANCE[1];

// ---- 1. the tables
{
  check("five reels of 40 stops", STRIPS.length === REELS && REELS === 5 && STRIPS.every((s) => s.length === 40));
  check("every reel holds every symbol, and exactly one BULL", STRIPS.every((s) => SYMBOLS.every((_, i) => s.includes(i)) && s.filter((x) => x === sym("BULL")).length === 1));
  const high = new Set(["BULL", "ENGINE", "FUEL", "HELMET"].map(sym));
  check("two of the top four symbols never stand next to each other (nor two of one symbol)", STRIPS.every((s) => s.every((x, i) => { const y = s[(i + 1) % s.length]; return x !== y && !(high.has(x) && high.has(y)); })));
  check(
    "the paytable (3/4/5): bull 10/25/50, engine 8/20/40, fuel 5/15/30, helmet 4/12/25, tire 3/8/20, wrench 2/6/15, plug 1.5/5/12, bolt 1/3/10",
    JSON.stringify(PAYS) ===
      JSON.stringify({ BULL: [10, 25, 50], ENGINE: [8, 20, 40], FUEL: [5, 15, 30], HELMET: [4, 12, 25], TIRE: [3, 8, 20], WRENCH: [2, 6, 15], PLUG: [1.5, 5, 12], BOLT: [1, 3, 10] })
  );
  check("a symbol carries a power cell 2 times in 5", POWER_CHANCE[0] === 2 && POWER_CHANCE[1] === 5);
  check("three wheels of ten slices; LEVEL UP once on wheels 1 and 2, never on wheel 3", WHEELS.length === 3 && WHEELS.every((w) => w.length === 10) && WHEELS.map((w) => w.filter((v) => v === LEVEL_UP).length).join() === "1,1,0");
  const sorted = (w: (number | string)[]) => w.filter((v) => v !== LEVEL_UP).map(Number).sort((a, b) => a - b).join(",");
  check(
    "wheel 1: x2 x2 x2 x3 x3 x4 x5 x5 x10; wheel 2: x10 x10 x12 x12 x15 x15 x20 x25 x30; wheel 3: x30 x30 x40 x40 x50 x50 x60 x75 x80 x100",
    sorted(WHEELS[0]) === "2,2,2,3,3,4,5,5,10" && sorted(WHEELS[1]) === "10,10,12,12,15,15,20,25,30" && sorted(WHEELS[2]) === "30,30,40,40,50,50,60,75,80,100"
  );
  check("the wheels' averages: x5.645, x20.45, x55.5", wheelMeans().map((m) => m.toFixed(4)).join() === "5.6450,20.4500,55.5000");
  check("the bet is Bet Size x Bet Level x 10: 0.20 x 6 x 10 = 12, 0.50 x 3 = 15, 100 x 10 = 10,000", BASE_BET === 10 && betAmount(0.2, 6) === 12 && betAmount(0.5, 3) === 15 && betAmount(100, 10) === 10000 && BET_LEVELS.join() === "1,2,3,4,5,6,7,8,9,10" && BET_SIZES.join() === "0.2,0.5,1,2,5,10,20,50,100");
}

// ---- 2. the counting is exact: small test reels, everything through the play code
{
  const T = (s: string) => s.split("").map((c) => ({ B: sym("BULL"), E: sym("ENGINE"), N: sym("BOLT"), P: sym("PLUG") })[c as "B"]!);
  const tests = [
    ["BNPEN", "NBPN", "PNNB", "NPEB", "BNPN"],
    ["NNBP", "NBNE", "PNBN", "NNPB", "ENNB"],
  ].map((t) => t.map(T));
  const means = wheelMeans();
  // what a win of `pay` is worth on average from a wheel of `level`, walking every slice (with the play code's rule)
  const wheelValue = (level: number): number => {
    let sum = 0;
    for (const v of WHEELS[level - 1]) sum += v === LEVEL_UP ? wheelValue(level + 1) : v;
    return sum / WHEELS[level - 1].length;
  };
  let allSame = true;
  for (const strips of tests) {
    let rtp = 0;
    let hit = 0;
    const start = [0, 0, 0];
    let combos = 0;
    const stops = [0, 0, 0, 0, 0];
    const walk = (r: number) => {
      if (r === REELS) {
        combos++;
        const row = strips.map((s, i) => s[stops[i]]);
        for (let mask = 0; mask < 1 << REELS; mask++) {
          const power = row.map((_, i) => ((mask >> i) & 1) === 1);
          const ones = power.filter(Boolean).length;
          const p = q ** ones * (1 - q) ** (REELS - ones);
          const win = evaluate(row, power);
          if (!win) continue;
          const level = wheelLevelFor(win.powered);
          rtp += p * win.pay * (level ? wheelValue(level) : 1);
          hit += p;
          if (level) start[level - 1] += p;
        }
        return;
      }
      for (let i = 0; i < strips[r].length; i++) {
        stops[r] = i;
        walk(r + 1);
      }
    };
    walk(0);
    const f = spinExpectation(strips);
    const same = close(rtp / combos, f.rtp) && close(hit / combos, f.hit) && start.every((s, i) => close(s / combos, f.start[i]));
    if (!same) {
      allSame = false;
      console.log("   mismatch", { rtp: rtp / combos, f: f.rtp, hit: hit / combos, fh: f.hit, start: start.map((s) => s / combos), fs: f.start });
    }
  }
  check("on test reels, every stop combination, every set of power cells and every wheel slice played through the play code give the formula's figures exactly", allSame);
  check("the wheels' averages are what walking every slice gives", [1, 2, 3].every((l) => close(wheelValue(l), means[l - 1])));
}

// ---- 3. the real reels
{
  check(`the return is 90% (${(stats.rtp * 100).toFixed(5)}%: at least 90, under 90.01)`, stats.rtp >= 0.9 && stats.rtp < 0.9001, `(symbols ${(stats.baseReturn * 100).toFixed(2)}%, the wheels add ${(stats.wheelReturn * 100).toFixed(2)}%)`);
  const cfg = getBullWheelConfig();
  check(
    "the rules' figures",
    cfg.rtpPercent === 90 && cfg.wheelChanceOneIn === Math.round(1 / stats.wheelChance) && cfg.maxWinStakes === 5000 && cfg.powerChancePercent === 40,
    `(return ${cfg.rtpPercent}%, hit rate ${cfg.hitRatePercent}%, a wheel once in ${cfg.wheelChanceOneIn} spins, wheels 1/2/3 once in ${cfg.levelOneIn.join(" / ")}, top win ${cfg.maxWinStakes}x)`
  );
}

// ---- 4. simulated spins
{
  const N = 1_000_000;
  let sum = 0;
  let sq = 0;
  let hits = 0;
  let wheels = 0;
  const reached = [0, 0, 0];
  for (let i = 0; i < N; i++) {
    const o = replayBullSpin(generateServerSeed(), generateClientSeed(), i);
    sum += o.totalWin;
    sq += o.totalWin * o.totalWin;
    if (o.win) hits++;
    if (o.wheel.length) wheels++;
    for (const w of o.wheel) reached[w.level - 1]++;
  }
  const mean = sum / N;
  const se = Math.sqrt(Math.max(0, sq / N - mean * mean) / N);
  check(`${N.toLocaleString()} simulated spins return ${(mean * 100).toFixed(2)}% (exact ${(stats.rtp * 100).toFixed(2)}%, within four standard errors of ${(se * 100).toFixed(2)}%)`, Math.abs(mean - stats.rtp) <= 4 * se);
  const within = (n: number, p: number) => Math.abs(n / N - p) <= 4 * Math.sqrt((p * (1 - p)) / N);
  check(`they won ${((hits / N) * 100).toFixed(2)}% of the time (${(stats.hitRate * 100).toFixed(2)}% expected)`, within(hits, stats.hitRate));
  check(`a wheel started once in ${(N / wheels).toFixed(1)} spins (${(1 / stats.wheelChance).toFixed(1)} expected)`, within(wheels, stats.wheelChance));
  check(
    `wheels 1, 2 and 3 spun once in ${reached.map((n) => (N / n).toFixed(0)).join(" / ")} spins (${stats.reachChance.map((p) => (1 / p).toFixed(0)).join(" / ")} expected)`,
    reached.every((n, i) => within(n, stats.reachChance[i]))
  );
}

// ---- 5. every spin adds up
{
  let rows = true;
  let wins = true;
  let wheelsOk = true;
  for (let i = 0; i < 100_000; i++) {
    const o = replayBullSpin(generateServerSeed(), generateClientSeed(), i);
    if (o.row.some((s, r) => s !== SYMBOLS[STRIPS[r][o.stops[r]]])) rows = false;
    const w = evaluate(o.row.map(sym), o.power);
    if (JSON.stringify(w) !== JSON.stringify(o.win)) wins = false;
    if (Math.abs(o.totalWin - (o.win ? o.win.pay * o.multiplier : 0)) > 1e-9) wins = false;
    // the wheels: none without 3+ cells on the win; else they start at the cells' level, climb on LEVEL UP, stop on a number
    const level = o.win ? wheelLevelFor(o.win.powered) : 0;
    if (!level) {
      if (o.wheel.length || o.multiplier !== 1) wheelsOk = false;
    } else {
      let l = level;
      o.wheel.forEach((s, k) => {
        if (s.level !== l || WHEELS[l - 1][s.slice] !== s.value) wheelsOk = false;
        const last = k === o.wheel.length - 1;
        if (last !== (s.value !== LEVEL_UP)) wheelsOk = false;
        if (s.value === LEVEL_UP) l++;
        else if (o.multiplier !== s.value) wheelsOk = false;
      });
    }
  }
  check("every spin shows the strips' symbols at its stops", rows);
  check("every spin's win is what the play code finds in its row and cells, times the wheel", wins);
  check("the wheels start at the win's cells (3, 4, 5 cells: wheel 1, 2, 3), climb on LEVEL UP and stop on a number that is the multiplier", wheelsOk);
  const s1 = generateServerSeed();
  const c1 = generateClientSeed();
  check("a spin replayed from the same seeds is the same spin", JSON.stringify(replayBullSpin(s1, c1, 7)) === JSON.stringify(replayBullSpin(s1, c1, 7)));
  // worked examples
  const B = sym("BULL");
  const N = sym("BOLT");
  const P = sym("PLUG");
  const three = evaluate([N, P, N, B, N], [true, true, false, true, true]);
  check("bolt, plug, bolt, bull, bolt: three bolts anywhere pay 1 stake; two of their three carry cells (no wheel)", !!three && three.symbol === "BOLT" && three.count === 3 && three.reels.join() === "0,2,4" && three.powered === 2 && three.pay === 1);
  const five = evaluate([B, B, B, B, B], [true, true, true, true, true]);
  check("five bulls with five cells pay 50 stakes and start wheel 3", !!five && five.pay === 50 && wheelLevelFor(five.powered) === 3);
  check("two of a kind pays nothing", evaluate([B, B, N, P, sym("FUEL")], [true, true, true, true, true]) === null);
  check(
    "one spin pays at most 5,00,000: a 1,000 bet's 5,000x pays 5,00,000, a 12 bet's 1.5x pays 18, a 2 bet's 1x pays 2",
    BULL_WHEEL_MAX_PAYOUT === 500000 && bullWheelPayout(1000, 5000) === 500000 && bullWheelPayout(12, 1.5) === 18 && bullWheelPayout(2, 1) === 2
  );
  const bets = allowedBets();
  check(`the server takes ${bets.length} bets from ${Math.min(...bets.map((b) => b.amount))} to ${Math.max(...bets.map((b) => b.amount))}`, bets.length > 0 && bets.every((b) => b.amount === betAmount(b.size, b.level)));
}

console.log(failed ? `\n${failed} FAILED` : "\nall ok");
process.exit(failed ? 1 : 0);
