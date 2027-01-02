/**
 * Checks Treasure Dig's maths without a database:
 *
 *   cd backend && DATABASE_URL=postgresql://x@127.0.0.1:1/x JWT_SECRET=check npx tsx scripts/check-treasure-dig.ts
 *
 * 1. With nothing set in the admin panel the finds pay what they always paid (90%, the figures written down below).
 * 2. At every RTP the admin can set (50% to 99.5%), with 3, 5 and 8 crabs, every cash-out point returns that share of the stake:
 *    never more, and less only by the rounding down to the cent. (A find never pays under 1.01x, as in the other cash-out games.)
 * 3. The setting works the way the panel works: the kind's number, the game's own number over it, and back to the default. The
 *    numbers of the other kinds do not move it, and it does not move them.
 * 4. The crabs: the right number of them, all 16 mounds equally often, and the same for every RTP.
 * 5. Played out (real crab draw, real pay table, cashing out after 1, 3 or 6 finds), the stakes return the set share within four
 *    standard errors.
 *
 * It prints every check and exits with 1 if one fails.
 */
import { randomBytes } from "crypto";
import { env } from "../src/config/env";
import { runtimeSettings } from "../src/config/runtimeSettings";
import { RTP_GROUPS, gameEdge, gameRtp, groupRtp, listRtpControl, parseRtpSettings } from "../src/services/rtpControl";
import { CRAB_OPTIONS, MOUNDS, crabMoundsFor, getTreasureConfig, ladderOf, multiplierAt, surviveChance } from "../src/services/treasureService";

let failed = 0;
function check(name: string, ok: boolean, detail = "") {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `  ${detail}` : ""}`);
  if (!ok) failed++;
}

// ---- 1. nothing set: the game as it was
const AS_IT_WAS: Record<number, number[]> = {
  3: [1, 1.1, 1.38, 1.76, 2.29, 3.05, 4.2, 6, 9, 14.4, 25.2, 50.4, 126, 504],
  5: [1, 1.3, 1.96, 3.05, 4.96, 8.5, 15.6, 31.2, 70.2, 187.2, 655.2, 3931.2],
  8: [1, 1.8, 3.85, 9, 23.4, 70.2, 257.4, 1287, 11583],
};
{
  delete runtimeSettings.rtp;
  const c = getTreasureConfig();
  check("nothing set: 90%, and every find pays what it paid", c.rtpPercent === 90 && c.modes.every((m) => JSON.stringify(m.multipliers) === JSON.stringify(AS_IT_WAS[m.crabs])));
}

// ---- 2. the return of every cash-out point at every setting
{
  const least = env.games.minWinMultiplier;
  let points = 0, over = 0, under = 0, falling = 0, lifted = 0;
  for (let p = 5000; p <= 9950; p++) {
    const rtp = p / 10000;
    for (const crabs of CRAB_OPTIONS) {
      const ladder = ladderOf(crabs, rtp);
      for (let k = 1; k <= MOUNDS - crabs; k++) {
        // the chance counted in whole ways: C(16 - crabs, k) / C(16, k)
        let good = 1, all = 1;
        for (let i = 0; i < k; i++) {
          good *= MOUNDS - crabs - i;
          all *= MOUNDS - i;
        }
        const back = (ladder[k] * good) / all;
        points++;
        if (ladder[k] < ladder[k - 1]) falling++;
        if (ladder[k] === least) lifted++;
        else if (back > rtp + 1e-12) over++;
        if (back <= rtp - 0.01 * (good / all) - 1e-12) under++;
      }
    }
  }
  check("50% to 99.5% in steps of 0.01%: no cash-out point returns more than the set share", over === 0, `(${points.toLocaleString("en-US")} points, ${lifted} at the least win of ${least}x)`);
  check("... and none returns a cent of the multiplier less", under === 0);
  check("... and one more find never pays less", falling === 0);
}

// ---- 3. the setting, as the panel saves it
{
  const put = (groups: Record<string, number>, games: Record<string, number> = {}) => (runtimeSettings.rtp = parseRtpSettings(JSON.stringify({ groups, games })));
  put({ treasureDig: 0.8 });
  check("its kind at 80%", gameRtp("TreasureDig") === 0.8 && getTreasureConfig().rtpPercent === 80 && multiplierAt(5, 1) === 1.16 && gameEdge("TreasureDig") === 0.2);
  put({ treasureDig: 0.8 }, { TreasureDig: 0.95 });
  check("its own number wins: 95%", gameRtp("TreasureDig") === 0.95 && multiplierAt(5, 1) === 1.38);
  put({ treasureDig: 1.2 }, { TreasureDig: 0.3 });
  check("numbers out of range are left out", gameRtp("TreasureDig") === 0.9);
  delete runtimeSettings.rtp;
  const before = RTP_GROUPS.map((g) => groupRtp(g.key));
  put({ instant: 0.7, crash: 0.7, table: 0.7, sevenUp: 0.7, moneyComing: 0.7 });
  check("the other kinds do not move it", gameRtp("TreasureDig") === 0.9);
  put({ treasureDig: 0.7 });
  check("it does not move the other kinds", RTP_GROUPS.every((g, i) => g.key === "treasureDig" || groupRtp(g.key) === before[i]));
  const list = listRtpControl();
  check("the panel lists it once as a kind and once as a game", list.groups.filter((g) => g.key === "treasureDig").length === 1 && list.games.filter((g) => g.key === "TreasureDig" && g.group === "treasureDig").length === 1);
  delete runtimeSettings.rtp;
  check("nothing set again: 90%", gameRtp("TreasureDig") === 0.9);
}

// ---- 4. the crabs
const seed = randomBytes(16).toString("hex");
{
  const N = 12000;
  for (const crabs of CRAB_OPTIONS) {
    const seen = new Array(MOUNDS).fill(0);
    let wrong = 0;
    for (let n = 0; n < N; n++) {
      const at = crabMoundsFor(seed, "check", n, crabs);
      if (at.length !== crabs || new Set(at).size !== crabs || at.some((m) => m < 0 || m >= MOUNDS)) wrong++;
      at.forEach((m) => seen[m]++);
    }
    const p = crabs / MOUNDS;
    const sd = Math.sqrt(N * p * (1 - p));
    const worst = Math.max(...seen.map((s) => Math.abs(s - N * p) / sd));
    check(`${crabs} crabs: always ${crabs}, all mounds equally often`, wrong === 0 && worst < 4.5, `(furthest off ${worst.toFixed(2)} standard deviations)`);
  }
  const a = crabMoundsFor(seed, "check", 7, 5);
  runtimeSettings.rtp = parseRtpSettings(JSON.stringify({ groups: { treasureDig: 0.5 } }));
  check("another RTP, the same crabs", JSON.stringify(a) === JSON.stringify(crabMoundsFor(seed, "check", 7, 5)));
  delete runtimeSettings.rtp;
}

// ---- 5. played out
{
  const N = 16000;
  for (const rtp of [0.6, 0.9, 0.98]) {
    for (const [crabs, finds] of [[3, 6], [5, 1], [5, 3], [8, 3]] as const) {
      const pays = multiplierAt(crabs, finds, rtp);
      let wins = 0;
      for (let n = 0; n < N; n++) {
        const at = new Set(crabMoundsFor(`${seed}${rtp}`, "play", n, crabs));
        let ok = true;
        // a player who digs along some row of mounds: which ones makes no difference
        for (let i = 0; i < finds && ok; i++) ok = !at.has((n * 5 + i * 3) % MOUNDS);
        if (ok) wins++;
      }
      const p = surviveChance(crabs, finds);
      const back = (wins * pays) / N;
      const se = pays * Math.sqrt((p * (1 - p)) / N);
      const want = pays * p;
      // (a low RTP on an easy find is lifted to the least win, so it returns more than the set share)
      const lifted = pays === env.games.minWinMultiplier;
      check(`${(rtp * 100).toFixed(0)}%: ${crabs} crabs, out after ${finds}${lifted ? ` (least win, ${pays}x)` : ""}`, Math.abs(back - want) < 4 * se && (lifted ? want > rtp : want <= rtp + 1e-9 && want > rtp - 0.01), `(${(back * 100).toFixed(2)}% back, exact ${(want * 100).toFixed(2)}%)`);
    }
  }
}

console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
