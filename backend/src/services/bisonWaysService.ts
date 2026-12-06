import { Prisma } from "@prisma/client";
import { prisma } from "../db/prismaClient";
import { ApiError } from "../middleware/errorHandler";
import { env } from "../config/env";
import { assertCanTransact } from "./responsibleGamblingService";
import { nextRoundSeedMaterial } from "./fairnessService";
import {
  BISON_WAYS_NAME,
  BUY_FREE_GAMES,
  BUY_PRICE,
  FREE_GAMES_AWARD,
  FREE_STRIPS,
  PAYS,
  REELS,
  ROWS,
  SCATTER_PAYS,
  STRIPS,
  SYMBOLS,
  WILD_MULTIPLIERS,
  getStats,
  replayBisonSpin,
} from "./bisonWaysEngine";

/**
 * The wildlife ways slot (working name in BISON_WAYS_NAME): six reels of four rows on 4096 ways, scatters that start free games
 * whose WILDs carry x2, x3 or x5, and a BUY BONUS. One spin, free games included, is played and paid in one request; the
 * reels, the paytable and the exact return are in bisonWaysEngine.ts.
 */

/**
 * Most one spin pays, in rupees (the same 5 lakh limit as the other new slots): a free-games run with several multiplied WILDs
 * can be worth a great many stakes, so this bounds the house's worst spin; the admin's "Max win per bet" for all games still
 * applies when it is lower. The rules screen shows it (the config's maxPayout).
 */
export const BISON_WAYS_MAX_PAYOUT = 500_000;

export function bisonWaysMaxPayout(): number {
  return Math.min(env.games.maxPayout, BISON_WAYS_MAX_PAYOUT);
}

/** What a spin pays: stake x its win, rounded down to the paisa (never more than the table says), at most bisonWaysMaxPayout(). */
export function bisonWaysPayout(stake: number, totalWin: number): number {
  return Math.min(floor2(stake * totalWin), bisonWaysMaxPayout());
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function floor2(n: number): number {
  return Math.floor(n * 100 + 1e-9) / 100;
}

type SpinRow = Prisma.BisonWaysSpinGetPayload<Record<string, never>>;

/** The player's live server seed is never sent: only its hash. */
function toPublicSpin(row: SpinRow) {
  const { serverSeed: _hidden, ...rest } = row;
  return { ...rest, stake: Number(rest.stake), cost: Number(rest.cost), totalWin: Number(rest.totalWin), payout: Number(rest.payout) };
}

const names = (strips: number[][]) => strips.map((s) => s.map((i) => SYMBOLS[i]));

export function getBisonWaysConfig() {
  const stats = getStats();
  return {
    name: BISON_WAYS_NAME,
    minStake: env.games.minStake,
    maxStake: env.games.maxStake,
    maxPayout: bisonWaysMaxPayout(),
    reels: REELS,
    rows: ROWS,
    symbols: SYMBOLS,
    // The reels as symbols, so the app can spin them the way they really are.
    strips: names(STRIPS),
    freeStrips: names(FREE_STRIPS),
    pays: PAYS,
    scatterPays: SCATTER_PAYS,
    freeGamesAward: FREE_GAMES_AWARD,
    wildMultipliers: WILD_MULTIPLIERS.map(([value, weight]) => ({ value, weight })),
    buyPrice: BUY_PRICE,
    buyFreeGames: BUY_FREE_GAMES,
    hitRatePercent: round2(stats.hitRate * 100),
    featureChanceOneIn: Math.round(1 / stats.featureChance),
    featureMeanStakes: round2(stats.featureMean),
    rtpPercent: Math.floor(stats.rtp * 10000) / 100,
    buyRtpPercent: Math.floor(stats.buyRtp * 10000) / 100,
  };
}

/** Spins once (free games included), or buys the bonus: debits the cost, plays from the player's provably-fair seeds and pays, in one transaction. */
export async function spinBisonWays(userId: string, stake: number, buy = false) {
  if (!Number.isFinite(stake) || stake < env.games.minStake || stake > env.games.maxStake) {
    throw new ApiError(400, `Stake must be between ${env.games.minStake} and ${env.games.maxStake}.`);
  }
  if (Math.abs(stake * 100 - Math.round(stake * 100)) > 1e-9) throw new ApiError(400, "The stake can have two decimals at most.");
  // The bonus costs BUY_PRICE stakes (a whole number, so it is always a whole paisa).
  const cost = buy ? round2(stake * BUY_PRICE) : stake;
  // One bet: the whole cost must fit the max bet, and never be more than the game can pay back.
  const maxCost = Math.min(env.games.maxStake, bisonWaysMaxPayout());
  if (buy && cost > maxCost + 1e-9) {
    throw new ApiError(400, `Buying the bonus costs ₹${cost}, above the max bet of ₹${maxCost}. Lower the bet.`);
  }

  await assertCanTransact(userId);

  const { serverSeed, serverSeedHash, clientSeed, nonce } = await nextRoundSeedMaterial(userId);
  const outcome = replayBisonSpin(serverSeed, clientSeed, nonce, buy);
  const payout = bisonWaysPayout(stake, outcome.totalWin);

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

    return tx.bisonWaysSpin.create({
      data: {
        userId,
        stake,
        cost,
        bought: buy,
        totalWin: outcome.totalWin,
        freeGames: outcome.freeGames.length,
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

export async function getMyBisonWaysHistory(userId: string, limit = 30) {
  const rows = await prisma.bisonWaysSpin.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: limit });
  return rows.map(toPublicSpin);
}
