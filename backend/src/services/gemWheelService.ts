import { Prisma } from "@prisma/client";
import { prisma } from "../db/prismaClient";
import { ApiError } from "../middleware/errorHandler";
import { env } from "../config/env";
import { assertCanTransact } from "./responsibleGamblingService";
import { nextRoundSeedMaterial } from "./fairnessService";
import { COIN_COUNTS, COIN_STRIPS, COIN_VALUE, EX_COST, GEM_WHEEL_NAME, LINES, PAYS, STRIPS, SYMBOLS, WHEEL_INNER, WHEEL_OUTER, getStats, replayGemWheelSpin } from "./gemWheelEngine";

/**
 * The gem-wheel slot: a 3-reel, five-line slot with a fourth MULTIPLIER REEL (1x to 15x, and WHEEL coins that spin the
 * two-ring Lucky Wheel for 3x to 1000x the bet), and an EX bet that costs 1.5 stakes for a richer multiplier reel. The
 * reels, the paytable, the wheel and the exact return are in gemWheelEngine.ts.
 */

/**
 * Most one spin pays, in rupees (the same 5 lakh limit as Garuda Gold). A spin can be worth up to getStats().maxWin
 * stakes (1033: the best lines with the wheel's 1000x), so this bounds the house's worst spin; the admin's "Max win per
 * bet" for all games still applies when it is lower. The rules screen shows it (the config's maxPayout).
 */
export const GEM_WHEEL_MAX_PAYOUT = 500_000;

export function gemWheelMaxPayout(): number {
  return Math.min(env.games.maxPayout, GEM_WHEEL_MAX_PAYOUT);
}

/** What a spin pays: stake x its win, rounded down to the paisa (never more than the table says), at most gemWheelMaxPayout(). */
export function gemWheelPayout(stake: number, totalWin: number): number {
  return Math.min(floor2(stake * totalWin), gemWheelMaxPayout());
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function floor2(n: number): number {
  return Math.floor(n * 100 + 1e-9) / 100;
}

type SpinRow = Prisma.GemWheelSpinGetPayload<Record<string, never>>;

/** The player's live server seed is never sent: only its hash. */
function toPublicSpin(row: SpinRow) {
  const { serverSeed: _hidden, ...rest } = row;
  return { ...rest, stake: Number(rest.stake), cost: Number(rest.cost), totalWin: Number(rest.totalWin), payout: Number(rest.payout) };
}

export function getGemWheelConfig() {
  const stats = getStats();
  return {
    name: GEM_WHEEL_NAME,
    minStake: env.games.minStake,
    maxStake: env.games.maxStake,
    maxPayout: gemWheelMaxPayout(),
    symbols: SYMBOLS,
    // The three reels as symbols, so the app can spin them the way they really are.
    strips: STRIPS.map((strip) => strip.map((i) => SYMBOLS[i])),
    lines: LINES,
    pays: PAYS,
    coinStrips: COIN_STRIPS,
    coinValues: COIN_VALUE,
    coinCounts: COIN_COUNTS,
    wheel: { outer: WHEEL_OUTER, inner: WHEEL_INNER },
    exCost: EX_COST,
    hitRatePercent: round2(stats.hitRate * 100),
    wheelChanceOneIn: { normal: Math.round(1 / stats.wheelChance.normal), ex: Math.round(1 / stats.wheelChance.ex) },
    royalChanceOneIn: { normal: Math.round(1 / (stats.wheelChance.normal * stats.royalChance)), ex: Math.round(1 / (stats.wheelChance.ex * stats.royalChance)) },
    wheelMeanStakes: round2(stats.wheelMean),
    maxWinStakes: stats.maxWin,
    rtpPercent: Math.floor(stats.rtp * 10000) / 100,
    exRtpPercent: Math.floor(stats.exRtp * 10000) / 100,
  };
}

/** Spins once: debits the stake (x1.5 with EX), plays from the player's provably-fair seeds and pays, in one transaction. */
export async function spinGemWheel(userId: string, stake: number, ex = false) {
  if (!Number.isFinite(stake) || stake < env.games.minStake || stake > env.games.maxStake) {
    throw new ApiError(400, `Stake must be between ${env.games.minStake} and ${env.games.maxStake}.`);
  }
  if (Math.abs(stake * 100 - Math.round(stake * 100)) > 1e-9) throw new ApiError(400, "The stake can have two decimals at most.");
  // With EX the spin costs 1.5 stakes, to the paisa (so a stake like 1.01 is not allowed with EX).
  const cost = ex ? round2(stake * EX_COST) : stake;
  // One bet: the whole cost must fit the max bet, and never be more than the game can pay back.
  const maxCost = Math.min(env.games.maxStake, gemWheelMaxPayout());
  if (ex && cost > maxCost + 1e-9) {
    throw new ApiError(400, `With EX the bet costs ₹${cost}, above the max bet of ₹${maxCost}. Lower the bet.`);
  }
  if (ex && Math.abs(stake * EX_COST * 100 - Math.round(stake * EX_COST * 100)) > 1e-9) {
    throw new ApiError(400, "With EX the stake must be a whole number of 2 paise.");
  }

  await assertCanTransact(userId);

  const { serverSeed, serverSeedHash, clientSeed, nonce } = await nextRoundSeedMaterial(userId);
  const outcome = replayGemWheelSpin(serverSeed, clientSeed, nonce, ex);
  const payout = gemWheelPayout(stake, outcome.totalWin);

  const spin = await prisma.$transaction(async (tx) => {
    const wallet = await tx.wallet.findUniqueOrThrow({ where: { userId } });
    // Conditional debit so parallel spins can't overdraw the wallet.
    const debited = await tx.wallet.updateMany({ where: { userId, balance: { gte: cost } }, data: { balance: { decrement: cost } } });
    if (debited.count === 0) throw new ApiError(400, "Insufficient balance");

    const data: Prisma.WalletUpdateInput = {};
    if (payout > 0) data.balance = { increment: payout };
    // Same locked-bonus wagering-progress mechanic as the other games.
    if (Number(wallet.lockedBonus) > 0) {
      const progress = Number(wallet.wageringProgress) + cost;
      if (progress >= Number(wallet.wageringRequired)) {
        data.lockedBonus = 0;
        data.wageringRequired = 0;
        data.wageringProgress = 0;
      } else {
        data.wageringProgress = { increment: cost };
      }
    }
    if (Object.keys(data).length > 0) await tx.wallet.update({ where: { userId }, data });

    await tx.transaction.create({ data: { userId, type: "GAME_STAKE", amount: cost, status: "COMPLETED" } });
    if (payout > 0) await tx.transaction.create({ data: { userId, type: "GAME_PAYOUT", amount: payout, status: "COMPLETED" } });

    return tx.gemWheelSpin.create({
      data: {
        userId,
        stake,
        cost,
        extraBet: ex,
        totalWin: outcome.totalWin,
        multiplier: outcome.multiplier,
        wheelPrize: outcome.wheelWin,
        payout,
        detail: JSON.parse(JSON.stringify(outcome)) as Prisma.InputJsonValue,
        serverSeed,
        serverSeedHash,
        clientSeed,
        nonce,
      },
    });
  });

  return { spin: toPublicSpin(spin), outcome };
}

export async function getMyGemWheelHistory(userId: string, limit = 30) {
  const rows = await prisma.gemWheelSpin.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: limit });
  return rows.map(toPublicSpin);
}
