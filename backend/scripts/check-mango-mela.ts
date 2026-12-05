/**
 * Checks the 7 x 7 cluster fruit slot (working name Mango Mela) without a database:
 *
 *   cd backend && DATABASE_URL=postgresql://x@127.0.0.1:1/x JWT_SECRET=check npx tsx scripts/check-mango-mela.ts
 *
 * 1. The tables are what the rules say: 7 x 7, seven fruits and the basket, every pay rises with the cluster's size and
 *    with the fruit, the meters, the free-spin awards, the buy, the most a spin can win.
 * 2. The board works as the rules say, on boards made by hand: five or more of one fruit side by side or up and down are a
 *    cluster (corner to corner is not, four is not, a basket breaks it), sizes of 15 and more pay the last pay, and a
 *    tumble lets what is left fall straight down and drops new symbols in from the top, column by column from the left.
 * 3. Recorded spins add up, step by step, against a cluster finder of this script's own: every step's clusters are exactly
 *    the board's clusters, each pays its table pay times the meter's step, every tumble keeps what did not burst, the last
 *    board has no cluster, the meter climbs as the rules say, baskets give the free spins they should, retriggers stop at
 *    MAX_FREE_SPINS, and the spin's win is its rounds' wins (at most MAX_WIN).
 * 4. The random stream is HMAC-SHA256 of the seeds, and a spin replayed from the same seeds is the same spin.
 * 5. Paid spins and bought bonuses played with the real code and stream return the figures in MEASURED within four
 *    standard errors (the return, the hit rate, how often free spins start and what they pay).
 * 6. The service: the bets, what a win pays (rounded down to the paisa, at most the max payout) and the config.
 *
 * It prints every check and exits with 1 if one fails.
 */
import { createHmac } from "crypto";
import {
  BASE_METER,
  BASE_WEIGHTS,
  BASKET,
  BET_LEVELS,
  BUY_FREE_SPINS,
  BUY_PRICE,
  CELLS,
  CODES,
  COIN_VALUES,
  COINS,
  COLS,
  FREE_METER,
  FREE_SPINS_AWARD,
  FREE_WEIGHTS,
  FRUITS,
  MAX_FREE_SPINS,
  MAX_WIN,
  MEASURED,
  MIN_CLUSTER,
  MODEL,
  MelaBoard,
  MelaOutcome,
  MelaRound,
  PAYS,
  RETRIGGER_SPINS,
  ROWS,
  SCATTERS_TO_TRIGGER,
  SIZES,
  SYMBOLS,
  decodeBoard,
  encodeBoard,
  freeSpinsFor,
  melaRng,
  playFreeSpins,
  playRound,
  playSpin,
  replayMelaSpin,
  sizeTier,
  type Rng,
} from "../src/services/mangoMelaEngine";
import { MANGO_MELA_MAX_PAYOUT, allowedMelaBets, getMangoMelaConfig, mangoMelaPayout, melaBetAmount } from "../src/services/mangoMelaService";
import { env } from "../src/config/env";

let failed = 0;
function check(name: string, ok: boolean, detail = "") {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `  ${detail}` : ""}`);
  if (!ok) failed++;
}
const round4 = (n: number) => Math.round(n * 10000) / 10000;
const idx = (col: number, row: number) => col * ROWS + row;

// ---- 1. the tables
{
  check("7 columns x 7 rows", COLS === 7 && ROWS === 7 && CELLS === 49);
  check("seven fruits, then the basket", SYMBOLS.length === 8 && FRUITS === 7 && BASKET === 7 && SYMBOLS[BASKET] === "BASKET" && CODES.length === 8);
  check("a cluster is 5 or more; sizes 5 to 14 and 15+ have their own pay", MIN_CLUSTER === 5 && SIZES.join() === "5,6,7,8,9,10,11,12,13,14,15");
  check("a pay for every fruit and size", PAYS.length === FRUITS && PAYS.every((row) => row.length === SIZES.length && row.every((p) => p > 0)));
  check("a bigger cluster never pays less", PAYS.every((row) => row.every((p, i) => i === 0 || p > row[i - 1])));
  check("a better fruit never pays less (JAMUN lowest, MANGO highest)", PAYS.every((row, f) => f === 0 || row.every((p, i) => p >= PAYS[f - 1][i])));
  check("pays are whole paise of the stake at the smallest bet", PAYS.every((row) => row.every((p) => Math.abs(p * 100 - Math.round(p * 100)) < 1e-9)));
  check("weights: every symbol drops, the basket least", [BASE_WEIGHTS, FREE_WEIGHTS].every((w) => w.length === 8 && w.every((x) => Number.isInteger(x) && x > 0) && w[BASKET] === Math.min(...w)));
  check("paid-spin meter x1, x2, x3, x5 (the last repeats)", BASE_METER.join() === "1,2,3,5");
  check("free-spin meter climbs x1 to x50 and never falls", FREE_METER[0] === 1 && FREE_METER[FREE_METER.length - 1] === 50 && FREE_METER.every((m, i) => i === 0 || m > FREE_METER[i - 1]));
  check("3, 4, 5+ baskets give 10, 15, 20 free spins", SCATTERS_TO_TRIGGER === 3 && FREE_SPINS_AWARD.join() === "10,15,20");
  check("freeSpinsFor follows the table", [0, 1, 2, 3, 4, 5, 6, 9].map(freeSpinsFor).join() === "0,0,0,10,15,20,20,20");
  check("3+ baskets in the free spins give 5 more, at most 100 in all", RETRIGGER_SPINS === 5 && MAX_FREE_SPINS === 100);
  check("buy: 100 stakes for 10 free spins", BUY_PRICE === 100 && BUY_FREE_SPINS === 10);
  check("a spin wins at most 5000 stakes", MAX_WIN === 5000);
  check("bet: 20 coins x Coin Value x Bet Level", COINS === 20 && COIN_VALUES.length > 0 && BET_LEVELS.join() === "1,2,3,4,5,6,7,8,9,10");
}

// ---- an independent cluster finder (breadth first, up/down/left/right) and a tumble check
function findClusters(board: number[]): { symbol: number; cells: number[] }[] {
  const seen = new Array<boolean>(CELLS).fill(false);
  const out: { symbol: number; cells: number[] }[] = [];
  for (let i = 0; i < CELLS; i++) {
    if (seen[i] || board[i] === BASKET) continue;
    const symbol = board[i];
    const queue = [i];
    const cells: number[] = [];
    seen[i] = true;
    while (queue.length) {
      const j = queue.shift()!;
      cells.push(j);
      const col = Math.floor(j / ROWS);
      const row = j % ROWS;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const c = col + dc;
        const r = row + dr;
        if (c < 0 || c >= COLS || r < 0 || r >= ROWS) continue;
        const k = idx(c, r);
        if (!seen[k] && board[k] === symbol) {
          seen[k] = true;
          queue.push(k);
        }
      }
    }
    if (cells.length >= MIN_CLUSTER) out.push({ symbol, cells: cells.sort((a, b) => a - b) });
  }
  return out;
}
const clusterKey = (c: { symbol: number; cells: number[] }) => `${c.symbol}:${c.cells.join(",")}`;

/** True when `after` keeps every cell of `before` that did not burst, fallen straight down in its column, in order. */
function tumbleKeeps(before: number[], burst: Set<number>, after: number[]): boolean {
  for (let c = 0; c < COLS; c++) {
    const kept: number[] = [];
    for (let r = 0; r < ROWS; r++) if (!burst.has(idx(c, r))) kept.push(before[idx(c, r)]);
    const fresh = ROWS - kept.length;
    for (let k = 0; k < kept.length; k++) if (after[idx(c, fresh + k)] !== kept[k]) return false;
  }
  return true;
}

// ---- 2. the board, on boards made by hand
{
  /** A board where no two neighbours match (fruits 1 to 6 only, so JAMUN shapes can be laid on it). */
  const filler = () => Array.from({ length: CELLS }, (_, i) => 1 + ((Math.floor(i / ROWS) * 2 + (i % ROWS)) % 6));
  const J = 0;
  const evalBoard = (cells: number[]) => {
    const b = new MelaBoard();
    cells.forEach((v, i) => (b.g[i] = v));
    const n = b.evaluate();
    return { b, n, clusters: b.clusters(), pay: b.clusterPay() };
  };
  check("the filler board has no cluster", evalBoard(filler()).n === 0 && findClusters(filler()).length === 0);

  const lShape = filler();
  [idx(0, 2), idx(0, 3), idx(0, 4), idx(1, 4), idx(2, 4)].forEach((i) => (lShape[i] = J));
  const l = evalBoard(lShape);
  check("an L of 5 JAMUN is a cluster paying the 5-pay", l.n === 1 && l.clusters[0].symbol === J && l.clusters[0].cells.length === 5 && l.pay === PAYS[J][0]);

  const four = filler();
  [idx(3, 0), idx(3, 1), idx(3, 2), idx(4, 2)].forEach((i) => (four[i] = J));
  check("four touching is not a cluster", evalBoard(four).n === 0);

  const diagonal = filler();
  [0, 1, 2, 3, 4].forEach((k) => (diagonal[idx(k, k)] = J));
  check("five corner to corner is not a cluster", evalBoard(diagonal).n === 0);

  const broken = filler();
  [idx(5, 0), idx(5, 1), idx(5, 2), idx(5, 4), idx(5, 5), idx(5, 6)].forEach((i) => (broken[i] = J));
  broken[idx(5, 3)] = BASKET;
  check("a basket breaks a column of six into two threes", evalBoard(broken).n === 0);
  broken[idx(5, 3)] = J;
  const seven = evalBoard(broken);
  check("with a JAMUN there instead, it is one cluster of 7", seven.n === 1 && seven.clusters[0].cells.length === 7 && seven.pay === PAYS[J][2]);

  const big = Array.from({ length: CELLS }, () => J);
  const all = evalBoard(big);
  check("a board of one fruit is one cluster of 49 paying the 15+ pay", all.n === 1 && all.clusters[0].cells.length === 49 && all.pay === PAYS[J][SIZES.length - 1]);
  check("sizes 15 and more share the last pay", sizeTier(15) === 10 && sizeTier(30) === 10 && sizeTier(49) === 10 && sizeTier(5) === 0 && sizeTier(14) === 9);

  const two = filler();
  [idx(0, 0), idx(0, 1), idx(0, 2), idx(0, 3), idx(0, 4)].forEach((i) => (two[i] = J));
  [idx(6, 2), idx(6, 3), idx(6, 4), idx(6, 5), idx(6, 6), idx(5, 6)].forEach((i) => (two[i] = 6));
  [idx(5, 5), idx(4, 6), idx(5, 4), idx(4, 5)].forEach((i) => (two[i] = BASKET));
  const both = evalBoard(two);
  check("two clusters pay together", both.n === 2 && Math.abs(both.pay - (PAYS[J][0] + PAYS[6][1])) < 1e-12, `(${both.pay})`);
  check("the engine's clusters are the independent finder's", both.clusters.map(clusterKey).sort().join("|") === findClusters(two).map(clusterKey).sort().join("|"));

  // A tumble: column 0's bottom five burst; its top two fall to the bottom, five new symbols drop in, drawn top to bottom.
  const tb = filler();
  [2, 3, 4, 5, 6].forEach((r) => (tb[idx(0, r)] = J));
  const t = evalBoard(tb);
  const cum: number[] = [];
  BASE_WEIGHTS.reduce((acc, w) => (cum.push((acc + w / 2) / BASE_WEIGHTS.reduce((s, x) => s + x, 0)), acc + w), 0);
  const script = [6, 5, 4, 3, BASKET]; // the symbols the scripted draws pick, in order
  let calls = 0;
  const scripted: Rng = () => cum[script[calls++ % script.length]];
  const keptTop = [tb[idx(0, 0)], tb[idx(0, 1)]];
  t.b.tumble(scripted, false);
  const col0 = Array.from(t.b.g.subarray(0, ROWS));
  check("a tumble drops new symbols in from the top, in draw order, onto what fell", calls === 5 && col0.join() === [...script, ...keptTop].join(), `(${col0.join()})`);
  check("columns with nothing burst do not move", Array.from(t.b.g.subarray(ROWS)).join() === tb.slice(ROWS).join());

  const tb2 = filler();
  [idx(2, 6), idx(3, 6), idx(4, 6), idx(4, 5), idx(4, 4)].forEach((i) => (tb2[i] = J));
  const t2 = evalBoard(tb2);
  let n2 = 0;
  const counting: Rng = () => cum[n2++ % 7];
  t2.b.tumble(counting, false);
  const after2 = Array.from(t2.b.g);
  const burst2 = new Set(t2.clusters.flatMap((c) => c.cells));
  check(
    "new symbols fill column by column from the left",
    n2 === 5 && after2[idx(2, 0)] === 0 && after2[idx(3, 0)] === 1 && after2[idx(4, 0)] === 2 && after2[idx(4, 1)] === 3 && after2[idx(4, 2)] === 4
  );
  check("what did not burst fell straight down, in order", tumbleKeeps(tb2, burst2, after2));
  check("a board encodes and decodes back to itself", decodeBoard(encodeBoard(tb2)).join() === tb2.join() && encodeBoard(tb2).length === CELLS);
}

// ---- 3. recorded spins add up
function roundError(round: MelaRound, free: boolean, meterStart: number): string | null {
  let level = meterStart;
  let sum = 0;
  if (round.steps.length ? round.steps[0].board !== round.start : round.final !== round.start) return "the first board is not the dropped board";
  for (let k = 0; k < round.steps.length; k++) {
    const st = round.steps[k];
    const board = decodeBoard(st.board);
    const found = findClusters(board);
    if (!found.length) return `step ${k} has no cluster`;
    if (found.map(clusterKey).sort().join("|") !== st.clusters.map(clusterKey).sort().join("|")) return `step ${k}: clusters differ from the board's`;
    for (const c of st.clusters) if (c.pay !== PAYS[c.symbol][sizeTier(c.cells.length)]) return `step ${k}: a cluster's pay is wrong`;
    const mult = free ? FREE_METER[level] : BASE_METER[Math.min(k, BASE_METER.length - 1)];
    if (st.mult !== mult) return `step ${k}: meter x${st.mult}, should be x${mult}`;
    const pay = st.clusters.reduce((s, c) => s + c.pay, 0);
    if (Math.abs(st.win - round4(pay * mult)) > 1e-9) return `step ${k}: win ${st.win}, should be ${round4(pay * mult)}`;
    sum += pay * mult;
    if (free && level < FREE_METER.length - 1) level++;
    const next = decodeBoard(k + 1 < round.steps.length ? round.steps[k + 1].board : round.final);
    if (!tumbleKeeps(board, new Set(st.clusters.flatMap((c) => c.cells)), next)) return `step ${k}: the tumble lost or moved a symbol`;
  }
  const final = decodeBoard(round.final);
  if (findClusters(final).length) return "the last board still has a cluster";
  if (round.scatters !== final.filter((s) => s === BASKET).length) return "the basket count is wrong";
  if (Math.abs(round.win - round4(sum)) > 1e-9) return `round win ${round.win}, steps add to ${round4(sum)}`;
  if (free ? round.meterStart !== meterStart || round.meterEnd !== level : round.meterStart !== 0 || round.meterEnd !== 0) return "the meter's start or end is wrong";
  return null;
}

function spinError(o: MelaOutcome, buy: boolean): string | null {
  if (o.bought !== buy) return "bought flag";
  let total = 0;
  let award = BUY_FREE_SPINS;
  if (buy) {
    if (o.base) return "a bought bonus has a paid spin";
  } else {
    if (!o.base) return "no paid spin";
    const e = roundError(o.base, false, 0);
    if (e) return `paid spin: ${e}`;
    total = o.base.win;
    award = freeSpinsFor(o.base.scatters);
    if (o.base.awarded !== award) return "paid spin: wrong free spins given";
  }
  const cappedBefore = total >= MAX_WIN;
  let left = award;
  let played = 0;
  let level = 0;
  let awarded = award;
  for (let i = 0; i < o.free.length; i++) {
    if (left <= 0) return "more free spins than given";
    if (total >= MAX_WIN) return "free spins went on after the max win";
    const r = o.free[i];
    left--;
    played++;
    const e = roundError(r, true, level);
    if (e) return `free spin ${i + 1}: ${e}`;
    level = r.meterEnd;
    total += r.win;
    const add = r.scatters >= SCATTERS_TO_TRIGGER ? Math.max(0, Math.min(RETRIGGER_SPINS, MAX_FREE_SPINS - played - left)) : 0;
    if (r.awarded !== add) return `free spin ${i + 1}: gave ${r.awarded} more, should be ${add}`;
    left += add;
    awarded += add;
  }
  const capped = total >= MAX_WIN;
  if (!capped && left !== 0) return `${left} free spins were not played`;
  if (o.free.length > MAX_FREE_SPINS) return "more than MAX_FREE_SPINS";
  if (o.freeAwarded !== (award > 0 && !cappedBefore ? awarded : 0)) return `freeAwarded ${o.freeAwarded}, should be ${awarded}`;
  if (o.capped !== capped) return "capped flag";
  if (Math.abs(o.totalWin - round4(Math.min(total, MAX_WIN))) > 1e-9) return `total ${o.totalWin}, rounds add to ${round4(total)}`;
  return null;
}

{
  const N = 30_000;
  const NB = 1_500;
  let bad = 0;
  let firstBad = "";
  let triggers = 0;
  let steps = 0;
  let retriggers = 0;
  let maxSteps = 0;
  let topLevel = 0;
  for (let i = 0; i < N + NB; i++) {
    const buy = i >= N;
    const o = replayMelaSpin("check-server-seed", "check-client-seed", i, buy);
    const e = spinError(o, buy);
    if (e) {
      bad++;
      if (!firstBad) firstBad = `${buy ? "buy" : "spin"} ${i}: ${e}`;
    }
    if (o.base) {
      steps += o.base.steps.length;
      maxSteps = Math.max(maxSteps, o.base.steps.length);
      if (o.base.awarded) triggers++;
    }
    for (const r of o.free) {
      if (r.awarded) retriggers++;
      topLevel = Math.max(topLevel, r.meterEnd);
    }
  }
  check("the free-spin meter reached its top step (x50) in the recorded bonuses", topLevel === FREE_METER.length - 1);
  check(`${N} recorded paid spins and ${NB} bought bonuses add up step by step`, bad === 0, bad ? `(${bad} bad; first: ${firstBad})` : `(${steps} winning tumbles, up to ${maxSteps} in a row; ${triggers} triggers, ${retriggers} retriggers, meter reached x${FREE_METER[topLevel]})`);
  check("the recorded spins included free spins started by baskets and retriggers", triggers > 0 && retriggers > 0);
}

// ---- 3b. the retrigger limit and the max win, on streams forced to reach them
{
  // A model that is nearly all baskets: every free spin retriggers until the 100-spin limit.
  let k = 0;
  const spread: Rng = () => ((k++ * 0.6180339887) % 1) * 0.999;
  const baskets = { ...MODEL, freeWeights: [1, 1, 1, 1, 1, 1, 1, 50] };
  const fs = playFreeSpins(new MelaBoard(baskets), spread, 10, 0, true);
  check("retriggers stop at 100 free spins in all", fs.played === MAX_FREE_SPINS && fs.awarded === MAX_FREE_SPINS && fs.rounds.length === MAX_FREE_SPINS, `(played ${fs.played}, given ${fs.awarded})`);
  // A model whose clusters pay 1000 times the table: the spin reaches 5000 stakes and ends there.
  const rich = { ...MODEL, pays: PAYS.map((row) => row.map((p) => p * 1000)) };
  let ok = true;
  let seen = 0;
  for (let i = 0; i < 20; i++) {
    const o = playSpin(melaRng("cap", "cap", i), true, rich);
    const wins = o.free.map((r) => r.win);
    const before = wins.slice(0, -1).reduce((s, w) => s + w, 0);
    if (!o.capped) continue;
    seen++;
    if (o.totalWin !== MAX_WIN || before >= MAX_WIN || before + wins[wins.length - 1] < MAX_WIN) ok = false;
  }
  check("a spin that reaches 5000 stakes pays 5000 and plays no more free spins", ok && seen > 0, `(${seen} of 20 reached it)`);
}

// ---- 4. the random stream and replays
{
  const rng = melaRng("s", "c", 7);
  const first = createHmac("sha256", "s").update("c:mangomela:7:0").digest();
  const vals = Array.from({ length: 9 }, () => rng());
  const second = createHmac("sha256", "s").update("c:mangomela:7:1").digest();
  check("the stream is HMAC-SHA256(serverSeed, clientSeed:mangomela:nonce:block)", vals[0] === first.readUInt32BE(0) / 2 ** 32 && vals[7] === first.readUInt32BE(28) / 2 ** 32 && vals[8] === second.readUInt32BE(0) / 2 ** 32);
  let same = true;
  let differ = 0;
  for (let i = 0; i < 300; i++) {
    const a = JSON.stringify(replayMelaSpin("seed-a", "seed-b", i, i % 10 === 0));
    if (a !== JSON.stringify(replayMelaSpin("seed-a", "seed-b", i, i % 10 === 0))) same = false;
    if (a !== JSON.stringify(replayMelaSpin("seed-a", "seed-b", i + 1, i % 10 === 0))) differ++;
  }
  check("a spin replayed from its seeds is the same spin", same);
  check("another nonce gives another spin", differ === 300);
}

// ---- 5. the measured figures, played again with the real code and stream
{
  const board = new MelaBoard();
  const N = Number(process.env.SPINS || 1_000_000);
  const NB = Number(process.env.BUYS || 100_000);
  let win = 0;
  let win2 = 0;
  let hits = 0;
  let trig = 0;
  let fsWin = 0;
  let fsWin2 = 0;
  let capped = 0;
  const t0 = Date.now();
  for (let i = 0; i < N; i++) {
    const rng = melaRng("measure-server", "measure-client", i);
    const r = playRound(board, rng, false, 0, false);
    let total = r.win;
    if (r.win > 0) hits++;
    const award = freeSpinsFor(r.scatters);
    if (award > 0 && total < MAX_WIN) {
      const fs = playFreeSpins(board, rng, award, total, false);
      trig++;
      const fw = Math.min(fs.total, MAX_WIN) - total;
      fsWin += fw;
      fsWin2 += fw * fw;
      total = fs.total;
    }
    if (total >= MAX_WIN) {
      total = MAX_WIN;
      capped++;
    }
    win += total;
    win2 += total * total;
  }
  let bWin = 0;
  let bWin2 = 0;
  let bCapped = 0;
  for (let i = 0; i < NB; i++) {
    const fs = playFreeSpins(board, melaRng("measure-server", "measure-client", N + i), BUY_FREE_SPINS, 0, false);
    const t = Math.min(fs.total, MAX_WIN);
    if (fs.capped) bCapped++;
    bWin += t;
    bWin2 += t * t;
  }
  const secs = (Date.now() - t0) / 1000;
  const mean = win / N;
  const se = Math.sqrt((win2 / N - mean * mean) / N);
  check(`paid-spin return ${(mean * 100).toFixed(2)}% vs measured ${(MEASURED.rtp * 100).toFixed(2)}%`, Math.abs(mean - MEASURED.rtp) <= 4 * se, `(±${(se * 100).toFixed(2)}% · ${N} spins)`);
  const bMean = bWin / NB / BUY_PRICE;
  const bSe = Math.sqrt((bWin2 / NB - (bWin / NB) ** 2) / NB) / BUY_PRICE;
  check(`bought-bonus return ${(bMean * 100).toFixed(2)}% vs measured ${(MEASURED.buyRtp * 100).toFixed(2)}%`, Math.abs(bMean - MEASURED.buyRtp) <= 4 * bSe, `(±${(bSe * 100).toFixed(2)}% · ${NB} buys)`);
  const hit = hits / N;
  const hitSe = Math.sqrt((hit * (1 - hit)) / N);
  check(`hit rate ${(hit * 100).toFixed(2)}% vs ${(MEASURED.hitRate * 100).toFixed(2)}%`, Math.abs(hit - MEASURED.hitRate) <= 4 * hitSe + 5e-5);
  const fc = trig / N;
  const fcSe = Math.sqrt(fc / N);
  check(`free spins start 1 in ${(1 / fc).toFixed(1)} vs 1 in ${(1 / MEASURED.featureChance).toFixed(1)}`, Math.abs(fc - MEASURED.featureChance) <= 4 * fcSe + 1e-6);
  const fm = fsWin / trig;
  const fmSe = Math.sqrt((fsWin2 / trig - fm * fm) / trig);
  check(`free spins pay ${fm.toFixed(1)} stakes on average vs ${MEASURED.featureMean}`, Math.abs(fm - MEASURED.featureMean) <= 4 * fmSe, `(±${fmSe.toFixed(1)})`);
  check("both returns stay under 90%", MEASURED.rtp < 0.9 && MEASURED.buyRtp < 0.9 && mean < 0.9 + 4 * se);
  console.log(`     (${secs.toFixed(0)} s; max win reached ${capped} times in paid spins, ${bCapped} in buys)`);
}

// ---- 6. the service
{
  const bets = allowedMelaBets();
  check("a bet is 20 x Coin Value x Bet Level", melaBetAmount(0.05, 1) === 1 && melaBetAmount(0.1, 3) === 6 && melaBetAmount(50, 10) === 10000 && melaBetAmount(0.2, 7) === 28);
  check("every bet offered is within the games' limits", bets.length > 0 && bets.every((b) => b.amount >= env.games.minStake - 1e-9 && b.amount <= env.games.maxStake + 1e-9), `(${bets.length} bets, ${Math.min(...bets.map((b) => b.amount))} to ${Math.max(...bets.map((b) => b.amount))})`);
  check("a win is paid rounded down to the paisa", mangoMelaPayout(1.37, 0.33) === 0.45 && mangoMelaPayout(3, 0.1) === 0.3 && mangoMelaPayout(6, 0.6) === 3.6 && mangoMelaPayout(5, 0) === 0);
  check("a spin pays at most the max payout", mangoMelaPayout(10000, MAX_WIN) === Math.min(env.games.maxPayout, MANGO_MELA_MAX_PAYOUT));
  const cfg = getMangoMelaConfig();
  check("the config shows the measured figures", cfg.rtpPercent === 89.9 && cfg.buyRtpPercent === 89.76 && cfg.featureChanceOneIn === 259 && cfg.hitRatePercent === 33.33 && cfg.measuredSpins === MEASURED.spins, JSON.stringify({ rtp: cfg.rtpPercent, buy: cfg.buyRtpPercent, oneIn: cfg.featureChanceOneIn, hit: cfg.hitRatePercent }));
  check("the config's bets are the allowed bets", JSON.stringify(cfg.bets) === JSON.stringify(bets.map((b) => [b.coin, b.level])) && cfg.coinValues.every((c) => COIN_VALUES.includes(c)));
}

console.log(failed ? `\n${failed} FAILED` : "\nall ok");
process.exit(failed ? 1 : 0);
