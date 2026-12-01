/**
 * Checks the gem-wheel slot's maths (working name Ratna Chakra) without a database:
 *
 *   cd backend && DATABASE_URL=postgresql://x@127.0.0.1:1/x JWT_SECRET=check npx tsx scripts/check-gem-wheel.ts
 *
 * 1. The reels are what the rules say: three reels of 42-43 stops with the symbols of the paytable (the middle reel has a
 *    stack of three WILDs, and no other symbol shows twice in sight), the multiplier reels hold their counts (1000 stops;
 *    EX is the normal reel with every 1x coin a 2x coin and twice the WHEEL coins), the Lucky Wheel's rings hold the
 *    prizes the screen shows, and the paytable is the one on the screen.
 * 2. The exact return to player, counted over every stop combination of reels 1-3, every stop of the multiplier reel and
 *    every segment of both rings of the wheel, through the play code itself (outcomeFor), is 90% within 0.01% in both
 *    modes, and the closed-form figure the game reports is the same number.
 * 3. Simulated spins (the real play code and its random stream) return the exact figure within four standard errors, and
 *    the wheel comes as often as the rules say.
 * 4. Every spin adds up: the win is the line wins times the multiplier plus the wheel's prize, the wheel only spins for a
 *    WHEEL coin in the middle (and always does), the centre coin is the one in the middle of the three in sight, and a spin
 *    replayed from the same seeds is the same spin.
 *
 * It prints every check and exits with 1 if one fails.
 */
import {
  COIN_COUNTS,
  COIN_STRIPS,
  COIN_VALUE,
  COINS,
  EX_COST,
  LINES,
  PAYS,
  ROYAL,
  STRIPS,
  SYMBOLS,
  WHEEL_INNER,
  WHEEL_OUTER,
  evaluateWindow,
  getStats,
  outcomeFor,
  replayGemWheelSpin,
  wheelFor,
  windowFor,
} from "../src/services/gemWheelEngine";
import { generateClientSeed, generateServerSeed } from "../src/utils/rng";
import { GEM_WHEEL_MAX_PAYOUT, gemWheelPayout, getGemWheelConfig } from "../src/services/gemWheelService";

let failed = 0;
function check(name: string, ok: boolean, detail = "") {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `  ${detail}` : ""}`);
  if (!ok) failed++;
}

const stats = getStats();
const sym = (name: string) => SYMBOLS.indexOf(name as (typeof SYMBOLS)[number]);
const MODES = ["normal", "ex"] as const;
const W = sym("WILD");

// ---- 1. the reels, the wheel and the paytable
{
  check("three reels of 42 to 43 stops", STRIPS.length === 3 && STRIPS.every((s) => s.length >= 42 && s.length <= 43), `(${STRIPS.map((s) => s.length).join(", ")})`);
  check("every reel holds every symbol", STRIPS.every((s) => SYMBOLS.every((_, i) => s.includes(i))));
  const m = STRIPS[1];
  check("the middle reel has a stack of three WILDs", m.some((x, i) => x === W && m[(i + 1) % m.length] === W && m[(i + 2) % m.length] === W));
  // In any three stops in a row (what a reel shows) a symbol shows once, except the WILDs of the stack.
  const clean = STRIPS.every((s) => s.every((x, i) => [1, 2].every((d) => s[(i + d) % s.length] !== x || x === W)));
  check("apart from the WILD stack, no symbol shows twice in a reel's three rows", clean);
  check(
    "the paytable: 3 WILDs = 30, diamond = 12, amethyst = 6, topaz = 3, A = 1, K = 0.8, Q = 0.5, J = 0.3 (stakes per line)",
    PAYS.WILD === 30 && PAYS.DIAMOND === 12 && PAYS.AMETHYST === 6 && PAYS.TOPAZ === 3 && PAYS.A === 1 && PAYS.K === 0.8 && PAYS.Q === 0.5 && PAYS.J === 0.3
  );
  check("five lines: the three rows and the two diagonals", LINES.length === 5 && JSON.stringify(LINES) === JSON.stringify([[0, 0, 0], [1, 1, 1], [2, 2, 2], [0, 1, 2], [2, 1, 0]]));
  for (const mode of MODES) {
    const strip = COIN_STRIPS[mode];
    const counts = COIN_COUNTS[mode];
    check(
      `${mode}: the multiplier reel has 1000 stops and holds every coin as often as its count says`,
      strip.length === 1000 && Object.values(counts).reduce((a, b) => a + (b ?? 0), 0) === 1000 && COINS.every((c) => strip.filter((x) => x === c).length === (counts[c] ?? 0))
    );
    check(`${mode}: two WHEEL coins are never in sight together (at least 3 stops apart)`, strip.every((c, i) => c !== "WHEEL" || (strip[(i + 1) % 1000] !== "WHEEL" && strip[(i + 2) % 1000] !== "WHEEL")));
  }
  const n = COIN_COUNTS.normal;
  const x = COIN_COUNTS.ex;
  check(
    "EX: no 1x coin; every 1x coin of the normal reel is a 2x coin and there are twice as many WHEEL coins (10 of the 2x coins); EX costs 1.5 stakes",
    !COIN_STRIPS.ex.includes("X1") &&
      x.X2 === (n.X1 ?? 0) + (n.X2 ?? 0) - 10 &&
      x.WHEEL === 2 * (n.WHEEL ?? 0) &&
      (["X3", "X5", "X10", "X15"] as const).every((c) => x[c] === n[c]) &&
      EX_COST === 1.5
  );
  check("the WHEEL coins: 10 in the normal reel (about once in 100 spins), 20 with EX (once in 50)", n.WHEEL === 10 && x.WHEEL === 20);
  check(
    "the Lucky Wheel: an outer ring of 16 segments (3x to 40x and one ROYAL) and an inner ring of 8 (20x to 1000x)",
    WHEEL_OUTER.length === 16 &&
      WHEEL_OUTER.filter((s) => s === ROYAL).length === 1 &&
      WHEEL_OUTER.every((s) => s === ROYAL || (s >= 3 && s <= 40)) &&
      WHEEL_INNER.length === 8 &&
      Math.min(...WHEEL_INNER) === 20 &&
      Math.max(...WHEEL_INNER) === 1000,
    `(outer ${WHEEL_OUTER.join(" ")} · inner ${WHEEL_INNER.join(" ")})`
  );
  // Every segment of a ring is as likely as the others: a roll in [i/16, (i+1)/16) lands on segment i.
  let even = true;
  for (let i = 0; i < 16; i++) for (const f of [0, 0.5, 0.999]) if (wheelFor((i + f) / 16, 0.3).outer !== i) even = false;
  for (let j = 0; j < 8; j++) for (const f of [0, 0.5, 0.999]) if (wheelFor(0.01 / 16, (j + f) / 8).inner !== j) even = false;
  check("every segment of a ring is as likely as the others (each takes an equal share of the roll)", even);
}

// ---- 2. the exact return, through the play code
{
  // Every stop combination of reels 1 to 3, grouped by what its lines pay (each group keeps one combination to replay).
  const groups = new Map<number, { count: number; stops: number[] }>();
  let combos = 0;
  let hits = 0;
  for (let a = 0; a < STRIPS[0].length; a++)
    for (let b = 0; b < STRIPS[1].length; b++)
      for (let c = 0; c < STRIPS[2].length; c++) {
        const { linePay } = evaluateWindow(windowFor(STRIPS, [a, b, c]));
        const g = groups.get(linePay);
        if (g) g.count++;
        else groups.set(linePay, { count: 1, stops: [a, b, c] });
        combos++;
        if (linePay > 0) hits++;
      }
  check(`the hit rate the game reports is the counted one (${((hits / combos) * 100).toFixed(2)}% of ${combos.toLocaleString()} combinations)`, Math.abs(hits / combos - stats.hitRate) < 1e-12);

  // Rolls in the middle of each segment of each ring.
  const wheelRolls: { outer: number; inner: number; p: number }[] = [];
  WHEEL_OUTER.forEach((seg, i) => {
    if (seg === ROYAL) WHEEL_INNER.forEach((_, j) => wheelRolls.push({ outer: (i + 0.5) / 16, inner: (j + 0.5) / 8, p: 1 / 16 / 8 }));
    else wheelRolls.push({ outer: (i + 0.5) / 16, inner: 0.5, p: 1 / 16 });
  });
  for (const mode of MODES) {
    const ex = mode === "ex";
    let ev = 0;
    let wheelEv = 0;
    for (const [, g] of groups) {
      for (let stop = 0; stop < 1000; stop++) {
        if (COIN_STRIPS[mode][stop] === "WHEEL") {
          for (const r of wheelRolls) {
            const o = outcomeFor(g.stops, stop, r.outer, r.inner, ex);
            ev += (g.count / combos) * (1 / 1000) * r.p * o.totalWin;
            wheelEv += (g.count / combos) * (1 / 1000) * r.p * o.wheelWin;
          }
        } else {
          ev += (g.count / combos) * (1 / 1000) * outcomeFor(g.stops, stop, 0.5, 0.5, ex).totalWin;
        }
      }
    }
    const rtp = ev / (ex ? EX_COST : 1);
    const reported = ex ? stats.exRtp : stats.rtp;
    check(`${mode}: the return counted through the play code is 90% within 0.01% (${(rtp * 100).toFixed(5)}%)`, Math.abs(rtp - 0.9) < 0.0001, `(the Lucky Wheel's part ${((wheelEv / (ex ? EX_COST : 1)) * 100).toFixed(2)}%)`);
    check(`${mode}: and it is the figure the game reports (${(reported * 100).toFixed(5)}%)`, Math.abs(rtp - reported) < 1e-9);
  }
  const cfg = getGemWheelConfig();
  check(
    "the rules' figures: the wheel once in 100 spins (50 with EX), the royal ring once in 1600 (800 with EX), 90% both ways",
    cfg.wheelChanceOneIn.normal === 100 && cfg.wheelChanceOneIn.ex === 50 && cfg.royalChanceOneIn.normal === 1600 && cfg.royalChanceOneIn.ex === 800 && cfg.rtpPercent === 90 && cfg.exRtpPercent === 90,
    `(${cfg.rtpPercent}% / ${cfg.exRtpPercent}%, hit rate ${cfg.hitRatePercent}%, average wheel ${cfg.wheelMeanStakes}x)`
  );
}

// ---- 3. simulated spins
{
  const N = 600_000;
  for (const mode of MODES) {
    const ex = mode === "ex";
    let sum = 0;
    let sq = 0;
    let wheels = 0;
    let royals = 0;
    for (let i = 0; i < N; i++) {
      const o = replayGemWheelSpin(generateServerSeed(), generateClientSeed(), i, ex);
      const r = o.totalWin / (ex ? EX_COST : 1);
      sum += r;
      sq += r * r;
      if (o.wheel) wheels++;
      if (o.wheel && o.wheel.inner !== null) royals++;
    }
    const mean = sum / N;
    const sd = Math.sqrt(Math.max(0, sq / N - mean * mean));
    const se = sd / Math.sqrt(N);
    const exact = ex ? stats.exRtp : stats.rtp;
    check(
      `${mode}: ${N.toLocaleString()} simulated spins return ${(mean * 100).toFixed(2)}% (exact ${(exact * 100).toFixed(2)}%, within four standard errors of ${(se * 100).toFixed(2)}%)`,
      Math.abs(mean - exact) <= 4 * se,
      `(${wheels} wheels, ${royals} royal rings)`
    );
    const p = ex ? 0.02 : 0.01;
    const wse = Math.sqrt((p * (1 - p)) / N);
    check(`${mode}: the wheel came once in ${(N / wheels).toFixed(1)} spins (${1 / p} expected, within four standard errors)`, Math.abs(wheels / N - p) <= 4 * wse);
  }
}

// ---- 4. every spin adds up
{
  let ok = true;
  let wheelOk = true;
  let windowOk = true;
  for (let i = 0; i < 60_000; i++) {
    const ex = i % 2 === 1;
    const o = replayGemWheelSpin(generateServerSeed(), generateClientSeed(), i, ex);
    const mult = o.linePay > 0 && o.coin !== "WHEEL" ? COIN_VALUE[o.coin as keyof typeof COIN_VALUE] : 1;
    const lineWin = Math.round(o.linePay * mult * 10000) / 10000;
    if (o.multiplier !== mult || Math.abs(o.lineWin - lineWin) > 1e-9) ok = false;
    if (Math.abs(o.totalWin - Math.round((lineWin + o.wheelWin) * 10000) / 10000) > 1e-9) ok = false;
    if (o.linePay !== Math.round(o.lines.reduce((s, l) => s + l.pay, 0) * 10000) / 10000) ok = false;
    if ((o.coin === "WHEEL") !== (o.wheel !== null)) wheelOk = false;
    if (o.wheel) {
      const seg = WHEEL_OUTER[o.wheel.outer];
      const prize = seg === ROYAL ? WHEEL_INNER[o.wheel.inner ?? -1] : seg;
      if (prize !== o.wheel.prize || o.wheelWin !== prize || (seg === ROYAL) !== (o.wheel.inner !== null)) wheelOk = false;
    } else if (o.wheelWin !== 0) wheelOk = false;
    if (o.coinWindow[1] !== o.coin || o.coinWindow.length !== 3) windowOk = false;
    const n = COIN_STRIPS[ex ? "ex" : "normal"].length;
    if (o.coinWindow[0] !== COIN_STRIPS[ex ? "ex" : "normal"][(o.coinStop - 1 + n) % n]) windowOk = false;
    const win = windowFor(STRIPS, o.stops).map((col) => col.map((s) => SYMBOLS[s]));
    if (JSON.stringify(win) !== JSON.stringify(o.window)) windowOk = false;
  }
  check("every spin's win is its line wins times its multiplier (1 when nothing won or with a WHEEL coin), plus the wheel's prize", ok);
  check("the wheel spins only for a WHEEL coin in the middle, always does, and pays the segment it stops on", wheelOk);
  check("the reels and the three coins in sight are the strips at the spin's stops, the centre coin in the middle", windowOk);
  const s1 = generateServerSeed();
  const c1 = generateClientSeed();
  check("a spin replayed from the same seeds is the same spin", JSON.stringify(replayGemWheelSpin(s1, c1, 9, true)) === JSON.stringify(replayGemWheelSpin(s1, c1, 9, true)));
  const allWild = evaluateWindow([[W, W, W], [W, W, W], [W, W, W]]);
  check("three WILDs on a line pay 30, a full screen of WILDs pays all five lines (150)", allWild.linePay === 150 && allWild.lines.length === 5);
  const mixed = evaluateWindow([[W, sym("DIAMOND"), sym("J")], [sym("DIAMOND"), sym("DIAMOND"), sym("Q")], [sym("DIAMOND"), sym("K"), W]]);
  check("a WILD completes a line of the symbol beside it (WILD DIAMOND DIAMOND on the top row pays 12)", mixed.lines.some((l) => l.line === 0 && l.symbol === "DIAMOND" && l.pay === 12));
  // A WHEEL coin with a line win: the line pays 1x and the wheel adds its prize.
  const wheelStop = COIN_STRIPS.normal.indexOf("WHEEL");
  let found: ReturnType<typeof outcomeFor> | null = null;
  for (let a = 0; a < STRIPS[0].length && !found; a++) {
    const o = outcomeFor([a, 0, 0], wheelStop, 5.5 / 16, 0.5, false);
    if (o.linePay > 0) found = o;
  }
  check("a WHEEL coin pays the line wins at 1x and adds the wheel's prize (outer segment 5 = 40x)", !!found && found.multiplier === 1 && found.wheelWin === 40 && found.totalWin === Math.round((found.linePay + 40) * 10000) / 10000);
  const royal = outcomeFor([0, 0, 0], wheelStop, 0.5 / 16, 4.5 / 8, false);
  check("the ROYAL segment spins the inner ring (inner segment 4 = 1000x)", royal.wheel?.inner === 4 && royal.wheelWin === 1000);
  console.log(`     max line win of one spin ${stats.maxLinePay} stakes, so the most a spin can win is ${stats.maxWin} stakes`);
  check(
    `one spin pays at most 5,00,000: a 1,000 bet's ${stats.maxWin}x win pays 5,00,000, a 10 bet's 3x pays 30, a 1.05 bet's 0.3x pays 0.31 (rounded down)`,
    GEM_WHEEL_MAX_PAYOUT === 500000 && gemWheelPayout(1000, stats.maxWin) === 500000 && gemWheelPayout(10, 3) === 30 && gemWheelPayout(1.05, 0.3) === 0.31 && gemWheelPayout(400, 1033) === 413200
  );
}

console.log(failed ? `\n${failed} FAILED` : "\nall ok");
process.exit(failed ? 1 : 0);
