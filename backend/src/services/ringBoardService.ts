import { Prisma } from "@prisma/client";
import { prisma } from "../db/prismaClient";
import { ApiError } from "../middleware/errorHandler";
import { env } from "../config/env";
import { fairGameFloat } from "../utils/rng";
import { assertCanTransact } from "./responsibleGamblingService";
import { nextRoundSeedMaterial } from "./fairnessService";
import { gameRtp } from "./rtpControl";
import { cashOutRingGauntletRound, getMyCurrentRingGauntletRound } from "./ringGauntletService";
import {
  FIRE_PREMIUMS,
  MAX_SPINS,
  RINGS,
  applySymbol,
  boardMultiplier,
  partPayout,
  spinChances,
  symbolFor,
  type Fill,
  type VortexElement,
  type VortexSymbol,
} from "./vortexService";

/**
 * Ring Gauntlet since app 1.0.161 (the owner's choice of 2027-01-02): the rules of Vortex with its own look. The maths is Vortex's own
 * (vortexService.ts: the ladders, the chances of every board, part payouts, the bonus), only the names differ:
 *   circle = Water (3 segments), triangle = Earth (5), square = Fire (7), OUT = Skull, a blank = Wind.
 * The return to player is Ring Gauntlet's own setting. Rounds are RingGauntletRound rows with `rules` 2; rows with `rules` 1 are the
 * game it was before (pick one ring and climb it, ringGauntletService.ts): one still open is cashed out when the new game opens.
 */
export type RingShape = "CIRCLE" | "TRIANGLE" | "SQUARE";
export type RingSymbol = RingShape | "OUT" | "BLANK";

const SHAPES: RingShape[] = ["CIRCLE", "TRIANGLE", "SQUARE"];
const ELEMENT_OF: Record<RingShape, VortexElement> = { CIRCLE: "WATER", TRIANGLE: "EARTH", SQUARE: "FIRE" };
const SYMBOL_OF: Record<VortexSymbol, RingSymbol> = { WATER: "CIRCLE", EARTH: "TRIANGLE", FIRE: "SQUARE", SKULL: "OUT", WIND: "BLANK" };
/** Codes kept in `events`, one per thing that happened in the round. */
const EVENT_CODE: Record<RingSymbol | "PART_CASHOUT", number> = { CIRCLE: 0, TRIANGLE: 1, SQUARE: 2, BLANK: 3, OUT: 4, PART_CASHOUT: 5 };
const RULES = 2;
const EMPTY: Fill = { water: 0, earth: 0, fire: 0 };

const round2 = (n: number) => Math.round(n * 100) / 100;
/** bet x multiplier, rounded down to the paisa (in whole paise and hundredths of a multiplier, so no fraction is lost on the way). */
const winAmount = (bet: number, multiplier: number) => Math.floor((Math.round(bet * 100) * Math.round(multiplier * 100)) / 100) / 100;
const rtp = () => gameRtp("RingGauntlet");

/** What the next spin can land on this board, in per cent. */
function chancesOf(fill: Fill): Record<RingSymbol, number> {
  const c = spinChances(fill, rtp());
  const pct = (n: number) => Math.round(n * 10000) / 100;
  return { CIRCLE: pct(c.WATER), TRIANGLE: pct(c.EARTH), SQUARE: pct(c.FIRE), OUT: pct(c.SKULL), BLANK: pct(c.WIND) };
}

export function getRingBoardConfig() {
  return {
    minStake: env.games.minStake,
    maxStake: env.games.maxStake,
    maxPayout: env.games.maxPayout,
    rtpPercent: Math.round(rtp() * 100),
    maxSpins: MAX_SPINS,
    /** The first spin of a round (the bet is taken on it). */
    startChances: chancesOf(EMPTY),
    /** What the bonus of the full square ring adds to its last number (one of them, each as likely). */
    bonusAdds: FIRE_PREMIUMS,
    rings: SHAPES.map((ring) => ({ ring, ...RINGS[ELEMENT_OF[ring]] })),
  };
}

type RoundRow = Awaited<ReturnType<typeof prisma.ringGauntletRound.findUniqueOrThrow>>;
const fillOf = (r: Pick<RoundRow, "circle" | "triangle" | "square">): Fill => ({ water: r.circle, earth: r.triangle, fire: r.square });
const columnsOf = (f: Fill) => ({ circle: f.water, triangle: f.earth, square: f.fire });

/** The round as the app gets it. The serverSeed never leaves (it is the player's live fairness seed). */
function toPublicRound(round: RoundRow) {
  const board = round.status === "PENDING" ? fillOf(round) : EMPTY;
  return {
    id: round.id,
    stake: Number(round.stake),
    circle: round.circle,
    triangle: round.triangle,
    square: round.square,
    spins: round.spins,
    /** What the board is worth, x the bet. */
    multiplier: Number(round.multiplier),
    /** Paid so far: part cash-outs, the bonus of a full ring, the cash-out. */
    payout: Number(round.payout),
    status: round.status,
    endReason: round.endReason,
    nextChances: chancesOf(board),
    serverSeedHash: round.serverSeedHash,
    clientSeed: round.clientSeed,
    nonce: round.nonce,
    createdAt: round.createdAt,
    settledAt: round.settledAt,
  };
}

const ROUND_CHANGED = "This round was updated by another request. Please try again.";

/** Everything on one player's board happens one request at a time. */
async function lockWallet(tx: Prisma.TransactionClient, userId: string) {
  await tx.$queryRaw`SELECT id FROM "Wallet" WHERE "userId" = ${userId} FOR UPDATE`;
}

/** Updates the round only if it is still exactly as read, so two requests can't both act on it. */
async function claimRound(tx: Prisma.TransactionClient, round: RoundRow, data: Prisma.RingGauntletRoundUpdateManyMutationInput) {
  const { circle, triangle, square, spins, payout } = round;
  const claimed = await tx.ringGauntletRound.updateMany({ where: { id: round.id, status: "PENDING", spins, payout, circle, triangle, square }, data });
  if (claimed.count === 0) throw new ApiError(409, ROUND_CHANGED);
  return tx.ringGauntletRound.findUniqueOrThrow({ where: { id: round.id } });
}

/** Pays into the wallet (if there is anything to pay) and returns the balance after it. */
async function creditPayout(tx: Prisma.TransactionClient, userId: string, payout: number): Promise<number> {
  if (payout <= 0) return Number((await tx.wallet.findUniqueOrThrow({ where: { userId } })).balance);
  const wallet = await tx.wallet.update({ where: { userId }, data: { balance: { increment: payout } } });
  await tx.transaction.create({ data: { userId, type: "GAME_PAYOUT", amount: payout, status: "COMPLETED" } });
  return Number(wallet.balance);
}

/** Takes one bet from the wallet (same locked-bonus wagering progress as the other games). */
async function takeStake(tx: Prisma.TransactionClient, userId: string, stake: number) {
  const wallet = await tx.wallet.findUniqueOrThrow({ where: { userId } });
  const debited = await tx.wallet.updateMany({ where: { userId, balance: { gte: stake } }, data: { balance: { decrement: stake } } });
  if (debited.count === 0) throw new ApiError(400, "Insufficient balance");
  if (Number(wallet.lockedBonus) > 0) {
    const newProgress = Number(wallet.wageringProgress) + stake;
    await tx.wallet.update({
      where: { userId },
      data:
        newProgress >= Number(wallet.wageringRequired)
          ? { lockedBonus: 0, wageringRequired: 0, wageringProgress: 0 }
          : { wageringProgress: { increment: stake } },
    });
  }
  await tx.transaction.create({ data: { userId, type: "GAME_STAKE", amount: stake, status: "COMPLETED" } });
}

const openRound = (db: Prisma.TransactionClient, userId: string) => db.ringGauntletRound.findFirst({ where: { userId, status: "PENDING", rules: RULES } });

/** The fields that close a round: won if it paid anything at all. */
function ended(payout: number, endReason: string) {
  const status: "WON" | "LOST" = payout > 0 ? "WON" : "LOST";
  return { status, endReason, settledAt: new Date() };
}

/** Draw `spin` of a round; `kind` keeps the bonus pick apart from the symbol. */
const roll = (round: RoundRow, kind: "ring-board" | "ring-board-bonus") =>
  fairGameFloat(round.serverSeed, round.clientSeed, kind, round.nonce * 1000 + round.spins);

/**
 * One spin. With no round in play it starts one and takes the bet; in a round every spin is free. It lands a symbol and pays what it
 * wins at once. The round ends by itself on OUT, when the square ring's bonus leaves the board empty (BONUS), at the payout limit, or
 * after MAX_SPINS (the last two pay what is on the board).
 */
export async function spinRingBoard(userId: string, stake: number) {
  if (Math.abs(stake * 100 - Math.round(stake * 100)) > 1e-6) throw new ApiError(400, "Bet can have at most two decimal places.");
  await assertCanTransact(userId);
  // A new round needs the player's next nonce, which is taken outside the transaction.
  const seeds = (await openRound(prisma, userId)) ? null : await nextRoundSeedMaterial(userId);

  return prisma.$transaction(async (tx) => {
    await lockWallet(tx, userId);
    let round = await openRound(tx, userId);
    if (!round) {
      if (!seeds) throw new ApiError(409, ROUND_CHANGED);
      if (stake < env.games.minStake || stake > env.games.maxStake) {
        throw new ApiError(400, `Bet must be between ${env.games.minStake} and ${env.games.maxStake}.`);
      }
      // A round under the old rules is cashed out when the game opens (getMyCurrentRingBoard).
      if (await tx.ringGauntletRound.findFirst({ where: { userId, status: "PENDING" } })) {
        throw new ApiError(400, "Finish your earlier round first: reopen Ring Gauntlet.");
      }
      round = await tx.ringGauntletRound.create({ data: { userId, ring: "ALL", stake, rules: RULES, events: [], ...seeds } });
      await takeStake(tx, userId, stake);
    }
    const bet = Number(round.stake);

    const before = fillOf(round);
    const landed = symbolFor(roll(round, "ring-board"), before, rtp());
    const { fill, instant, premium } = applySymbol(before, landed, roll(round, "ring-board-bonus"));
    const symbol = SYMBOL_OF[landed];
    const spins = round.spins + 1;
    const multiplier = boardMultiplier(fill);

    // The most this round may still pay.
    const room = Math.max(0, env.games.maxPayout - Number(round.payout));
    const instantPaid = Math.min(winAmount(bet, instant), room);
    const boardValue = winAmount(bet, multiplier);
    const atLimit = instantPaid + boardValue >= room;
    // Paid by the round ending itself with segments still on the board.
    const cashedOut = atLimit || (spins >= MAX_SPINS && multiplier > 0) ? round2(Math.min(boardValue, room - instantPaid)) : 0;
    // A blank on an empty board keeps the round (and its free spin) going.
    const cleared = multiplier === 0 && symbol !== "BLANK";
    const endReason = atLimit ? "MAX_PAYOUT" : cleared ? (symbol === "OUT" ? "OUT" : "BONUS") : spins >= MAX_SPINS ? "SPIN_LIMIT" : null;
    const payout = round2(Number(round.payout) + instantPaid + cashedOut);

    const updated = await claimRound(tx, round, {
      ...columnsOf(fill),
      spins,
      events: { push: EVENT_CODE[symbol] },
      multiplier,
      payout,
      ...(endReason ? ended(payout, endReason) : {}),
    });
    const balance = await creditPayout(tx, userId, round2(instantPaid + cashedOut));
    return { round: toPublicRound(updated), symbol, before: columnsOf(before), instant: instantPaid, bonusAdd: premium, cashedOut, balance };
  });
}

async function loadOpenRound(tx: Prisma.TransactionClient, userId: string, roundId: string) {
  const round = await tx.ringGauntletRound.findUnique({ where: { id: roundId } });
  if (!round || round.rules !== RULES) throw new ApiError(404, "Round not found.");
  if (round.userId !== userId) throw new ApiError(403, "Not your round.");
  if (round.status !== "PENDING") throw new ApiError(400, "This round has already ended.");
  return round;
}

/** CASHOUT: pays all three rings and ends the round. */
export async function cashOutRingBoard(userId: string, roundId: string) {
  return prisma.$transaction(async (tx) => {
    await lockWallet(tx, userId);
    const round = await loadOpenRound(tx, userId, roundId);
    const room = Math.max(0, env.games.maxPayout - Number(round.payout));
    const paid = Math.min(winAmount(Number(round.stake), boardMultiplier(fillOf(round))), room);
    if (paid <= 0) throw new ApiError(400, "Nothing to cash out yet.");
    const payout = round2(Number(round.payout) + paid);
    const updated = await claimRound(tx, round, { payout, ...ended(payout, "CASHOUT") });
    const balance = await creditPayout(tx, userId, paid);
    return { round: toPublicRound(updated), paid, balance };
  });
}

/** PART CASHOUT: every ring with two or more segments pays the step between its last two and moves back one; the round goes on. */
export async function partCashOutRingBoard(userId: string, roundId: string) {
  return prisma.$transaction(async (tx) => {
    await lockWallet(tx, userId);
    const round = await loadOpenRound(tx, userId, roundId);
    const part = partPayout(fillOf(round));
    if (!part) throw new ApiError(400, "Part cashout needs two or more segments on a ring.");
    const room = Math.max(0, env.games.maxPayout - Number(round.payout));
    const paid = Math.min(winAmount(Number(round.stake), part.multiplier), room);
    const payout = round2(Number(round.payout) + paid);
    const updated = await claimRound(tx, round, {
      ...columnsOf(part.fill),
      events: { push: EVENT_CODE.PART_CASHOUT },
      multiplier: boardMultiplier(part.fill),
      payout,
      // Nothing more can be paid once the round is at the payout limit.
      ...(paid >= room ? ended(payout, "MAX_PAYOUT") : {}),
    });
    const balance = await creditPayout(tx, userId, paid);
    return { round: toPublicRound(updated), paid, balance };
  });
}

/** The round in play, if any. A round under the old rules still open is paid what it stands at first; `oldPayout` is what that paid. */
export async function getMyCurrentRingBoard(userId: string) {
  const old = await getMyCurrentRingGauntletRound(userId);
  let oldPayout = 0;
  if (old) {
    try {
      oldPayout = old.value;
      await cashOutRingGauntletRound(userId, old.id);
    } catch {
      oldPayout = 0; // closed by another request in the meantime
    }
  }
  const round = await openRound(prisma, userId);
  return { round: round ? toPublicRound(round) : null, oldPayout };
}

export async function getMyRingBoardHistory(userId: string, limit = 30) {
  const rounds = await prisma.ringGauntletRound.findMany({
    where: { userId, rules: RULES, status: { not: "PENDING" } },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return rounds.map(toPublicRound);
}
