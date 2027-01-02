import { Prisma } from "@prisma/client";
import { prisma } from "../db/prismaClient";
import { ApiError } from "../middleware/errorHandler";
import { env } from "../config/env";
import { fairRandomFloat } from "../utils/rng";
import { gameRtp } from "./rtpControl";
import {
  CURRENT_PAYTABLE,
  MAX_PART_CASHOUTS,
  RING_KEYS,
  RingKey,
  SegmentInfo,
  multiplierAfter,
  paytableOf,
  ringShape,
  ringTable,
  wheelAdd,
  wheelSegments,
} from "./ringGauntletEngine";

/**
 * Ring Gauntlet as it was until app 1.0.160 (`rules` 1). New rounds are played by ringBoardService.ts; the older apps can still see,
 * finish and cash out a round they have open, and are asked to update to start one.
 *
 * One private round per play. The player picks a ring (outer
 * square, middle triangle, inner circle), pays the stake, and every PLAY press
 * tries the next segment of that ring. Each survived segment raises the
 * cash-out value; a failed one loses the round. The odds are in
 * ringGauntletEngine.ts (every segment of every ring returns `rtp` on average).
 */

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function floor2(n: number): number {
  return Math.floor(n * 100 + 1e-9) / 100;
}

const ROUND_CHANGED = "This round was updated by another request. Please refresh and try again.";

/** A segment as the apps get it. */
function publicSegment(seg: SegmentInfo) {
  return {
    step: seg.step,
    kind: seg.kind,
    label: seg.label,
    multiplier: round2(seg.multiplier),
    // Chance of surviving this segment once the round is on it, and of getting this far from the start.
    chance: Math.round(seg.survive * 10_000) / 10_000,
    reach: Math.round(seg.reach * 1_000_000) / 1_000_000,
  };
}

/** The game as new rounds play it (the current odds table). */
export function getRingGauntletConfig() {
  const rtp = gameRtp("RingGauntlet");
  return {
    minStake: env.games.minStake,
    maxStake: env.games.maxStake,
    maxPayout: env.games.maxPayout,
    rtp,
    maxPartCashouts: MAX_PART_CASHOUTS,
    paytable: CURRENT_PAYTABLE,
    rings: RING_KEYS.map((ring) => ({
      ring,
      shape: ringShape(ring),
      steps: ringTable(ring, rtp).map(publicSegment),
      wheel: wheelSegments(ring),
    })),
  };
}

type RoundRow = Awaited<ReturnType<typeof prisma.ringGauntletRound.findUniqueOrThrow>>;

/** What the round is worth right now to a full cash-out (the payout cap applied). */
function valueOf(round: RoundRow): number {
  if (round.status !== "PENDING") return 0;
  return cappedPayout(Number(round.stake) * Number(round.share), Number(round.multiplier), Number(round.banked));
}

function canPartCashout(round: RoundRow): boolean {
  return (
    round.status === "PENDING" &&
    round.currentStep > 0 &&
    round.partCashouts < MAX_PART_CASHOUTS &&
    floor2(valueOf(round) / 2) >= 0.01
  );
}

/** The round as the app gets it. The serverSeed never leaves: it is the player's live fairness seed, shared by every
 * round until they rotate it, and showing it would let them compute every segment ahead of time. */
function toPublicRound(round: RoundRow) {
  const rtp = gameRtp("RingGauntlet");
  const paytable = paytableOf(round.paytable);
  const table = ringTable(round.ring as RingKey, rtp, paytable);
  const next = round.status === "PENDING" ? table[round.currentStep] : undefined;
  return {
    id: round.id,
    ring: round.ring as RingKey,
    stake: Number(round.stake),
    currentStep: round.currentStep,
    steps: table.length,
    multiplier: Number(round.multiplier),
    share: Number(round.share),
    banked: Number(round.banked),
    partCashouts: round.partCashouts,
    payout: Number(round.payout),
    bonus: Number(round.bonus),
    auto: round.auto,
    status: round.status,
    /** What a cash-out would pay right now (0 once the round has ended). */
    value: valueOf(round),
    canPartCashout: canPartCashout(round),
    /** The segment a press of PLAY would try next, and its chance. */
    next: next ? { step: next.step, label: next.label, multiplier: round2(next.multiplier), chance: Math.round(next.survive * 10_000) / 10_000 } : null,
    paytable,
    /** A round on an older odds table than the game's (it was started before the table changed): its own segments, so
     * the app can show the numbers that round is played on (the game's config has the current ones). */
    ...(paytable !== CURRENT_PAYTABLE ? { table: table.map(publicSegment) } : {}),
    serverSeedHash: round.serverSeedHash,
    clientSeed: round.clientSeed,
    nonce: round.nonce,
    createdAt: round.createdAt,
    settledAt: round.settledAt,
  };
}

/** What a round may still pay: the cap applies to the WHOLE round, what part cash-outs already paid (banked) included. */
function cappedPayout(stake: number, multiplier: number, banked = 0): number {
  return Math.min(floor2(stake * multiplier), Math.max(0, floor2(env.games.maxPayout - banked)));
}

/** Provably-fair draw for one segment of a round: the round's own serverSeed/clientSeed/nonce (fixed at the start)
 * with the segment number. nonce*1000 keeps every round in its own slice of the nonce space; the bonus wheel is 900. */
function segmentRoll(serverSeed: string, clientSeed: string, nonce: number, step: number): number {
  return fairRandomFloat(serverSeed, clientSeed, nonce * 1000 + step);
}

function bonusRoll(serverSeed: string, clientSeed: string, nonce: number): number {
  return fairRandomFloat(serverSeed, clientSeed, nonce * 1000 + 900);
}

async function creditPayout(tx: Prisma.TransactionClient, userId: string, payout: number) {
  if (payout <= 0) return;
  await tx.wallet.update({ where: { userId }, data: { balance: { increment: payout } } });
  await tx.transaction.create({ data: { userId, type: "GAME_PAYOUT", amount: payout, status: "COMPLETED" } });
}

/** Where a round stands after the segments tried so far: what to write on it and what to pay. */
interface Settlement {
  data: Prisma.RingGauntletRoundUpdateManyMutationInput;
  /** New money paid into the wallet by this action. */
  credit: number;
}

/**
 * PLAY on a round that has survived `round.currentStep` segments: tries the next one.
 * Pure of the database: the caller claims the round with the result.
 */
function tryNextSegment(round: RoundRow): Settlement {
  const ring = round.ring as RingKey;
  // The round's own odds table: a round started on an older table finishes on it.
  const paytable = paytableOf(round.paytable);
  const table = ringTable(ring, gameRtp("RingGauntlet"), paytable);
  const step = round.currentStep + 1;
  const stake = Number(round.stake);
  const share = Number(round.share);
  const banked = Number(round.banked);

  if (segmentRoll(round.serverSeed, round.clientSeed, round.nonce, step) >= table[step - 1].survive) {
    // Failed: what part cash-outs already paid is all the player gets.
    return { data: { status: "LOST", multiplier: 0, payout: round2(banked), settledAt: new Date() }, credit: 0 };
  }

  if (step === table.length) {
    // The last segment: the bonus is added to the last plain multiplier and the round is paid in full.
    const add = wheelAdd(ring, bonusRoll(round.serverSeed, round.clientSeed, round.nonce), paytable);
    const multiplier = multiplierAfter(ring, step, add, paytable);
    const credit = cappedPayout(stake * share, multiplier, banked);
    return {
      data: { currentStep: step, multiplier, bonus: add, payout: round2(banked + credit), status: "WON", settledAt: new Date() },
      credit,
    };
  }

  const multiplier = multiplierAfter(ring, step, 0, paytable);
  // The payout cap is reached: nothing is left to gain by risking another segment, so it settles as a win.
  if (banked + stake * share * multiplier >= env.games.maxPayout) {
    const credit = cappedPayout(stake * share, multiplier, banked);
    return {
      data: { currentStep: step, multiplier, payout: round2(banked + credit), status: "WON", settledAt: new Date() },
      credit,
    };
  }
  return { data: { currentStep: step, multiplier }, credit: 0 };
}

/** Updates the round only if it is still exactly as it was read, so parallel requests can't both act on it. */
async function claimRound(tx: Prisma.TransactionClient, round: RoundRow, data: Prisma.RingGauntletRoundUpdateManyMutationInput) {
  const claimed = await tx.ringGauntletRound.updateMany({
    where: { id: round.id, status: "PENDING", currentStep: round.currentStep, partCashouts: round.partCashouts },
    data,
  });
  if (claimed.count === 0) throw new ApiError(409, ROUND_CHANGED);
  return tx.ringGauntletRound.findUniqueOrThrow({ where: { id: round.id } });
}

async function loadActiveRound(tx: Prisma.TransactionClient, userId: string, roundId: string) {
  const round = await tx.ringGauntletRound.findUnique({ where: { id: roundId } });
  if (!round || round.rules !== 1) throw new ApiError(404, "Round not found.");
  if (round.userId !== userId) throw new ApiError(403, "Not your round.");
  if (round.status !== "PENDING") throw new ApiError(400, "This round has already ended.");
  return round;
}

export async function advanceRingGauntletRound(userId: string, roundId: string) {
  return prisma.$transaction(async (tx) => {
    const round = await loadActiveRound(tx, userId, roundId);
    const outcome = tryNextSegment(round);
    const updated = await claimRound(tx, round, outcome.data);
    await creditPayout(tx, userId, outcome.credit);
    return { round: toPublicRound(updated), survived: updated.status !== "LOST" };
  });
}

export async function cashOutRingGauntletRound(userId: string, roundId: string) {
  return prisma.$transaction(async (tx) => {
    const round = await loadActiveRound(tx, userId, roundId);
    if (round.currentStep <= 0) throw new ApiError(400, "Survive at least one segment before cashing out.");
    const credit = cappedPayout(Number(round.stake) * Number(round.share), Number(round.multiplier), Number(round.banked));
    const updated = await claimRound(tx, round, {
      payout: round2(Number(round.banked) + credit),
      status: "WON",
      settledAt: new Date(),
    });
    await creditPayout(tx, userId, credit);
    return toPublicRound(updated);
  });
}

/** Takes half of what the player has in play now and keeps climbing with the other half (half the stake at risk). */
export async function partCashOutRingGauntletRound(userId: string, roundId: string) {
  return prisma.$transaction(async (tx) => {
    const round = await loadActiveRound(tx, userId, roundId);
    if (round.currentStep <= 0) throw new ApiError(400, "Survive at least one segment before cashing out.");
    if (round.partCashouts >= MAX_PART_CASHOUTS) throw new ApiError(400, "No part cash-outs left in this round.");
    const half = Math.min(floor2((Number(round.stake) * Number(round.share) * Number(round.multiplier)) / 2), Math.max(0, floor2(env.games.maxPayout - Number(round.banked))));
    if (half < 0.01) throw new ApiError(400, "Too small to part cash out.");
    const updated = await claimRound(tx, round, {
      share: Number(round.share) / 2,
      banked: round2(Number(round.banked) + half),
      partCashouts: round.partCashouts + 1,
    });
    await creditPayout(tx, userId, half);
    return toPublicRound(updated);
  });
}

export async function getMyCurrentRingGauntletRound(userId: string) {
  const round = await prisma.ringGauntletRound.findFirst({ where: { userId, status: "PENDING", rules: 1 } });
  return round ? toPublicRound(round) : null;
}

export async function getMyRingGauntletHistory(userId: string, limit = 30) {
  const rounds = await prisma.ringGauntletRound.findMany({
    where: { userId, rules: 1, status: { not: "PENDING" } },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return rounds.map(toPublicRound);
}

export const OLD_RULES_MESSAGE = "Ring Gauntlet has new rules. Please update NovaPlay (or refresh this page) to play it.";
