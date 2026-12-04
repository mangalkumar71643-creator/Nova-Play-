import { Prisma } from "@prisma/client";
import { prisma } from "../db/prismaClient";
import { ApiError } from "../middleware/errorHandler";
import { env } from "../config/env";
import { assertCanTransact } from "./responsibleGamblingService";
import { nextRoundSeedMaterial } from "./fairnessService";
import {
  BASE_BET,
  BET_LEVELS,
  BET_SIZES,
  BULL_WHEEL_NAME,
  PAYS,
  POWER_CHANCE,
  REELS,
  STRIPS,
  SYMBOLS,
  WHEELS,
  getStats,
  replayBullSpin,
} from "./bullWheelEngine";

/**
 * The power-wheel slot (working name in BULL_WHEEL_NAME): five reels of one row, three or more of a symbol anywhere win,
 * and power cells on the winning symbols spin a three-level multiplier wheel. One spin, wheels included, is played and paid
 * in one request; the reels, the paytable, the wheels and the exact return are in bullWheelEngine.ts.
 */

/**
 * Most one spin pays, in rupees (the same 5 lakh limit as the other new slots); the admin's "Max win per bet" for all games
 * still applies when it is lower. The rules screen shows it (the config's maxPayout).
 */
export const BULL_WHEEL_MAX_PAYOUT = 500_000;

export function bullWheelMaxPayout(): number {
  return Math.min(env.games.maxPayout, BULL_WHEEL_MAX_PAYOUT);
}

/** What a spin pays: stake x its win, rounded down to the paisa (never more than the table says), at most bullWheelMaxPayout(). */
export function bullWheelPayout(stake: number, totalWin: number): number {
  return Math.min(floor2(stake * totalWin), bullWheelMaxPayout());
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function floor2(n: number): number {
  return Math.floor(n * 100 + 1e-9) / 100;
}

/** The bet of a Bet Size and a Bet Level: size x level x BASE_BET, in rupees. */
export const betAmount = (size: number, level: number) => round2(size * level * BASE_BET);

/** The bets this server takes now: every Bet Size x Bet Level within the games' minimum and maximum stake. */
export function allowedBets() {
  const min = env.games.minStake;
  const max = env.games.maxStake;
  const combos = BET_SIZES.flatMap((size) => BET_LEVELS.map((level) => ({ size, level, amount: betAmount(size, level) }))).filter(
    (b) => b.amount >= min && b.amount <= max
  );
  return combos;
}

type SpinRow = Prisma.BullWheelSpinGetPayload<Record<string, never>>;

/** The player's live server seed is never sent: only its hash. */
function toPublicSpin(row: SpinRow) {
  const { serverSeed: _hidden, ...rest } = row;
  return {
    ...rest,
    stake: Number(rest.stake),
    betSize: Number(rest.betSize),
    totalWin: Number(rest.totalWin),
    payout: Number(rest.payout),
  };
}

export function getBullWheelConfig() {
  const stats = getStats();
  const bets = allowedBets();
  return {
    name: BULL_WHEEL_NAME,
    baseBet: BASE_BET,
    // Only the sizes and levels that make a bet this server takes; the app offers exactly these.
    betSizes: BET_SIZES.filter((s) => bets.some((b) => b.size === s)),
    betLevels: BET_LEVELS.filter((l) => bets.some((b) => b.level === l)),
    bets: bets.map((b) => [b.size, b.level]),
    minStake: env.games.minStake,
    maxStake: env.games.maxStake,
    maxPayout: bullWheelMaxPayout(),
    reels: REELS,
    symbols: SYMBOLS,
    // The reels as symbols, so the app can spin them the way they really are.
    strips: STRIPS.map((s) => s.map((i) => SYMBOLS[i])),
    pays: PAYS,
    powerChancePercent: (POWER_CHANCE[0] / POWER_CHANCE[1]) * 100,
    wheels: WHEELS,
    wheelMeans: stats.wheelMeans.map(round2),
    hitRatePercent: round2(stats.hitRate * 100),
    wheelChanceOneIn: Math.round(1 / stats.wheelChance),
    levelOneIn: stats.reachChance.map((p) => Math.round(1 / p)),
    maxWinStakes: stats.maxWin,
    rtpPercent: Math.floor(stats.rtp * 10000) / 100,
  };
}

/** Spins once (the wheels included): debits the bet, plays from the player's provably-fair seeds and pays, in one transaction. */
export async function spinBullWheel(userId: string, betSize: number, betLevel: number) {
  if (!BET_SIZES.includes(betSize)) throw new ApiError(400, `Bet Size must be one of ${BET_SIZES.join(", ")}.`);
  if (!BET_LEVELS.includes(betLevel)) throw new ApiError(400, `Bet Level must be one of ${BET_LEVELS.join(", ")}.`);
  const stake = betAmount(betSize, betLevel);
  if (stake < env.games.minStake || stake > env.games.maxStake) {
    throw new ApiError(400, `The bet must be between ${env.games.minStake} and ${env.games.maxStake}.`);
  }

  await assertCanTransact(userId);

  const { serverSeed, serverSeedHash, clientSeed, nonce } = await nextRoundSeedMaterial(userId);
  const outcome = replayBullSpin(serverSeed, clientSeed, nonce);
  const payout = bullWheelPayout(stake, outcome.totalWin);

  const spin = await prisma.$transaction(async (tx) => {
    const wallet = await tx.wallet.findUniqueOrThrow({ where: { userId } });
    // Conditional debit so parallel spins can't overdraw the wallet.
    const debited = await tx.wallet.updateMany({ where: { userId, balance: { gte: stake } }, data: { balance: { decrement: stake } } });
    if (debited.count === 0) throw new ApiError(400, "Insufficient balance");

    const data: Prisma.WalletUpdateInput = {};
    if (payout > 0) data.balance = { increment: payout };
    // Same locked-bonus wagering-progress mechanic as the other games.
    if (Number(wallet.lockedBonus) > 0) {
      const progress = Number(wallet.wageringProgress) + stake;
      if (progress >= Number(wallet.wageringRequired)) {
        data.lockedBonus = 0;
        data.wageringRequired = 0;
        data.wageringProgress = 0;
      } else {
        data.wageringProgress = { increment: stake };
      }
    }
    if (Object.keys(data).length > 0) await tx.wallet.update({ where: { userId }, data });

    await tx.transaction.create({ data: { userId, type: "GAME_STAKE", amount: stake, status: "COMPLETED" } });
    if (payout > 0) await tx.transaction.create({ data: { userId, type: "GAME_PAYOUT", amount: payout, status: "COMPLETED" } });

    return tx.bullWheelSpin.create({
      data: {
        userId,
        stake,
        betSize,
        betLevel,
        symbol: outcome.win?.symbol ?? null,
        count: outcome.win?.count ?? 0,
        powered: outcome.win?.powered ?? 0,
        multiplier: outcome.multiplier,
        totalWin: outcome.totalWin,
        payout,
        serverSeed,
        serverSeedHash,
        clientSeed,
        nonce,
      },
    });
  });

  return { spin: toPublicSpin(spin), outcome };
}

export async function getMyBullWheelHistory(userId: string, limit = 30) {
  const rows = await prisma.bullWheelSpin.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: limit });
  return rows.map(toPublicSpin);
}
