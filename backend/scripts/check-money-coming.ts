/**
 * Checks Money Coming's maths without a database:
 *
 *   cd backend && DATABASE_URL=postgresql://x@127.0.0.1:1/x JWT_SECRET=check npx tsx scripts/check-money-coming.ts
 *
 * 1. With nothing set in the admin panel the game is the one it always was: 89.85%, and a spin from the same seeds stops on the
 *    same symbols as the plain draw (stop = random number x length of the strip).
 * 2. At every RTP the admin can set (50% to 99.5%) the reels give exactly that return: counted over all 60 x 60 x 40 stops with
 *    the chance each stop has in the real draw, apart from the formula the game uses.
 * 3. The setting works the way the panel works: the group's number, the game's own number over it, and back to the default; the
 *    figures the app shows follow, what a number pays does not.
 * 4. Simulated spins (the real play code, a good random stream) return the set figure within four standard errors, and a higher
 *    RTP wins more often.
 * 5. A spin adds up (line x special, respins only after a RESPIN) and comes out the same when it is replayed with its RTP.
 *
 * It prints every check and exits with 1 if one fails.
 */
import { randomBytes } from "crypto";
import { runtimeSettings } from "../src/config/runtimeSettings";
import { MAX_RESPINS, SPECIAL, STATS, STRIPS, STRIP_INDEXES, WHEEL, blankWeight, evaluateLine, getMoneyComingConfig, moneyComingRng, pickStop, playSpin, replayMoneyComingSpin, statsFor } from "../src/services/moneyComingService";
import { gameEdge, gameRtp, listRtpControl, parseRtpSettings } from "../src/services/rtpControl";
import { generateClientSeed, generateServerSeed } from "../src/utils/rng";

let failed = 0;
function check(name: string, ok: boolean, detail = "") {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `  ${detail}` : ""}`);
  if (!ok) failed++;
}
const near = (a: number, b: number, e = 1e-9) => Math.abs(a - b) < e;

// ---- 1. nothing set: the game as it was
{
  delete runtimeSettings.rtp;
  check("nothing set: 89.85%, every stop equally likely", gameRtp("MoneyComing") === 0.8985 && blankWeight(0.8985) === 1 && Math.floor(STATS.rtp * 10000) === 8985, `(exact ${(STATS.rtp * 100).toFixed(4)}%)`);
  let same = 0;
  for (let n = 0; n < 20000; n++) {
    const server = `s${n}`, client = "c";
    const rng = moneyComingRng(server, client, n);
    const plain = STRIPS.map((s) => Math.floor(rng() * s.length));
    const first = replayMoneyComingSpin(server, client, n, gameRtp("MoneyComing")).rounds[0];
    if (plain.every((x, i) => x === first.stops[i])) same++;
  }
  check("20,000 spins stop where the plain draw stops them", same === 20000, `(${same})`);
}

// ---- 2. the exact return at every setting
/** The chance of every stop, measured on the real draw: how much of 0..1 falls on it. */
function stopChances(reel: number, w: number): number[] {
  const n = STRIPS[reel].length;
  const edge: number[] = [0];
  for (let stop = 1; stop < n; stop++) {
    // the smallest roll that lands on `stop` or later
    let a = 0, b = 1;
    for (let i = 0; i < 50; i++) {
      const m = (a + b) / 2;
      if (pickStop(reel, m, w) >= stop) b = m;
      else a = m;
    }
    edge.push(b);
  }
  edge.push(1);
  return edge.slice(1).map((e, i) => e - edge[i]);
}
function countedRtp(w: number): { rtp: number; hit: number } {
  const [a, b, c] = [0, 1, 2].map((r) => stopChances(r, w));
  let mean = 0, hit = 0;
  a.forEach((pa, i) => b.forEach((pb, j) => c.forEach((pc, k) => {
    const pays = evaluateLine([STRIPS[0][i], STRIPS[1][j], STRIPS[2][k]]).pays;
    mean += pa * pb * pc * pays;
    if (pays > 0) hit += pa * pb * pc;
  })));
  const total = SPECIAL.reduce((s, x) => s + x.weight, 0);
  const wheel = WHEEL.reduce((s, x) => s + x, 0) / WHEEL.length;
  const factor = SPECIAL.reduce((s, x) => s + (x.weight / total) * (x.kind === "MULT" ? x.value : x.kind === "WHEEL" ? wheel : 1), 0);
  const again = (SPECIAL.find((x) => x.kind === "RESPIN")!.weight / total) * hit;
  let rtp = 0;
  for (let k = 0; k <= MAX_RESPINS; k++) rtp += again ** k * mean * factor;
  return { rtp, hit };
}
const SETTINGS = [50, 70, 85, 89.85, 90, 92.5, 95, 98, 99.5];
for (const p of SETTINGS) {
  const w = blankWeight(p / 100);
  const got = countedRtp(w);
  check(`set to ${p}%: the reels return it`, near(got.rtp, p / 100, p === 89.85 ? 1e-4 : 1e-7) && near(got.hit, statsFor(w).hitRate, 1e-9), `(${(got.rtp * 100).toFixed(5)}%, a win every ${(1 / got.hit).toFixed(2)} spins)`);
}
{
  let ok = true;
  for (let p = 5000; p <= 9950; p++) {
    const r = statsFor(blankWeight(p / 10000)).rtp;
    if (!near(r, p / 10000, p === 8985 ? 1e-4 : 1e-9)) ok = false;
  }
  check("every setting from 50.00% to 99.50% in steps of 0.01% comes out exactly", ok);
}

// ---- 3. the panel's setting
{
  const row = () => listRtpControl().games.find((g) => g.key === "MoneyComing")!;
  delete runtimeSettings.rtp;
  const before = getMoneyComingConfig();
  check("the panel lists Money Coming as a kind of its own, at 89.85%", listRtpControl().groups.some((g) => g.key === "moneyComing" && g.rtpPercent === 89.85 && !g.custom) && row().rtpPercent === 89.85);
  runtimeSettings.rtp = parseRtpSettings(JSON.stringify({ groups: { moneyComing: 0.95 }, games: {} }));
  const high = getMoneyComingConfig();
  check("group set to 95%: the game, the app's figures and the House's target follow", row().rtpPercent === 95 && high.rtpPercent === 95 && gameEdge("MoneyComing") === 0.05 && high.hitRatePercent > before.hitRatePercent, `(win chance ${before.hitRatePercent}% -> ${high.hitRatePercent}%)`);
  runtimeSettings.rtp = parseRtpSettings(JSON.stringify({ groups: { moneyComing: 0.95 }, games: { MoneyComing: 0.8 } }));
  const low = getMoneyComingConfig();
  check("the game's own 80% wins over it", row().rtpPercent === 80 && low.rtpPercent === 80 && low.hitRatePercent < before.hitRatePercent, `(win chance ${low.hitRatePercent}%)`);
  check("the other kinds stay as they are", listRtpControl().groups.filter((g) => g.key !== "moneyComing").every((g) => !g.custom));
  check("strips, special reel and wheel never change", JSON.stringify([low.strips, low.special, low.wheel]) === JSON.stringify([before.strips, before.special, before.wheel]));
  check("the chances the app shows add up to 100% on every reel", [before, high, low].every((c) => c.reels.every((r) => near(r.reduce((s, x) => s + x.chancePercent, 0), 100, 0.03))));
  delete runtimeSettings.rtp;
  check("cleared: back to 89.85%", getMoneyComingConfig().rtpPercent === 89.85);
}

// ---- 4. simulated
{
  const N = 1_500_000;
  const buf = Buffer.alloc(1 << 20);
  let at = buf.length;
  const rng = () => {
    if (at >= buf.length) {
      randomBytes(buf.length).copy(buf);
      at = 0;
    }
    const v = buf.readUInt32BE(at);
    at += 4;
    return v / 0x100000000;
  };
  let last = 0;
  for (const p of [70, 89.85, 95, 99.5]) {
    let sum = 0, sq = 0, hits = 0;
    for (let i = 0; i < N; i++) {
      const t = playSpin(rng, p / 100).totalWin;
      sum += t;
      sq += t * t;
      if (t > 0) hits++;
    }
    const mean = sum / N;
    const se = Math.sqrt((sq / N - mean * mean) / N);
    const exact = statsFor(blankWeight(p / 100));
    const hitSe = Math.sqrt((exact.hitRate * (1 - exact.hitRate)) / N);
    check(`${N / 1e6} million spins at ${p}%`, Math.abs(mean - exact.rtp) < 4 * se && Math.abs(hits / N - exact.hitRate) < 4 * hitSe && hits > last, `(${(mean * 100).toFixed(2)}% ± ${(se * 100).toFixed(2)}, wins ${((hits / N) * 100).toFixed(2)}%)`);
    last = hits;
  }
}

// ---- 5. every spin adds up and can be worked out again
{
  let adds = true, chain = true, again = true;
  for (let n = 0; n < 60000; n++) {
    const server = generateServerSeed(), client = generateClientSeed(), rtp = [0.5, 0.8985, 0.9, 0.995][n % 4];
    const { rounds, totalWin } = replayMoneyComingSpin(server, client, n, rtp);
    for (const [i, r] of rounds.entries()) {
      const line = evaluateLine(r.stops.map((stop, reel) => STRIPS[reel][stop]));
      const sp = SPECIAL[r.special];
      const times = sp.kind === "MULT" ? sp.value : sp.kind === "WHEEL" && r.wheel !== null ? WHEEL[r.wheel] : 1;
      if (line.pays !== r.linePays || line.reads !== r.reads || r.win !== line.pays * times) adds = false;
      if ((sp.kind === "WHEEL" && line.pays > 0) !== (r.wheel !== null)) adds = false;
      if (r.stops.some((stop, reel) => STRIP_INDEXES[reel][stop] === undefined)) adds = false;
      const respin = line.pays > 0 && sp.kind === "RESPIN" && i < MAX_RESPINS;
      if (respin !== i < rounds.length - 1) chain = false;
    }
    if (!near(totalWin, rounds.reduce((s, r) => s + r.win, 0), 1e-6)) adds = false;
    if (JSON.stringify(replayMoneyComingSpin(server, client, n, rtp)) !== JSON.stringify({ rounds, totalWin })) again = false;
  }
  check("60,000 spins: the win is the line times the special reel", adds);
  check("a respin follows a winning RESPIN and nothing else, at most five times", chain);
  check("replayed from its seeds and its RTP a spin comes out the same", again);
}

console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
process.exit(failed ? 1 : 0);
