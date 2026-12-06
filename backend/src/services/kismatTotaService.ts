import { Prisma } from "@prisma/client";
import { prisma } from "../db/prismaClient";
import { ApiError } from "../middleware/errorHandler";
import { env } from "../config/env";
import { assertCanTransact } from "./responsibleGamblingService";
import { nextRoundSeedMaterial } from "./fairnessService";
import {
  BET_LEVELS,
  BUY_FREE_SPINS,
  BUY_PRICE,
  CODES,
  COIN_VALUES,
  COINS,
  FREE_MULTIPLIER,
  FREE_SPINS_AWARD,
  KISMAT_TOTA_NAME,
  LINES,
  MAX_FREE_SPINS,
  PAYS,
  REELS,
  ROWS,
  SCATTER_PAYS,
  SCATTERS_TO_TRIGGER,
  SYMBOLS,
  getStats,
  replayTotaSpin,
} from "./kismatTotaEngine";

/**
 * The 5 x 3 fortune-teller slot (working name in KISMAT_TOTA_NAME): 10 lines, the parrot WILD, KUNDLIs start free spins
 * where every win is tripled (or they are bought). One spin, free spins included, is played and paid in one request; the
 * rules, the reels and the exact return are in kismatTotaEngine.ts.
 */

/**
 * Most one spin pays, in rupees (the same 5 lakh limit as the other new slots): the free spins can run long, so this bounds
 * the house's worst spin; the admin's "Max win per bet" for all games still applies when it is lower. The rules screen
 * shows it (the config's maxPayout).
 */
export const KISMAT_TOTA_MAX_PAYOUT = 500_000;

export function kismatTotaMaxPayout(): number {
  return Math.min(env.games.maxPayout, KISMAT_TOTA_MAX_PAYOUT);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function floor2(n: number): number {
  return Math.floor(n * 100 + 1e-9) / 100;
}

/** What a spin pays: stake x its win, rounded down to the paisa (never more than the table says), at most kismatTotaMaxPayout(). */
export function kismatTotaPayout(stake: number, totalWin: number): number {
  return Math.min(floor2(stake * totalWin), kismatTotaMaxPayout());
}

/** The bet of a Coin Value and a Bet Level: COINS (one a line) x coin value x level, in rupees. */
export const totaBetAmount = (coinValue: number, level: number) => round2(COINS * coinValue * level);

/** The bets this server takes now: every Coin Value x Bet Level within the games' minimum and maximum stake. */
export function allowedTotaBets() {
  const min = env.games.minStake;
  const max = env.games.maxStake;
  return COIN_VALUES.flatMap((coin) => BET_LEVELS.map((level) => ({ coin, level, amount: totaBetAmount(coin, level) }))).filter(
    (b) => b.amount >= min - 1e-9 && b.amount <= max + 1e-9
  );
}

type SpinRow = Prisma.KismatTotaSpinGetPayload<Record<string, never>>;

/** The player's live server seed is never sent: only its hash. */
function toPublicSpin(row: SpinRow) {
  const { serverSeed: _hidden, ...rest } = row;
  return {
    ...rest,
    stake: Number(rest.stake),
    coinValue: Number(rest.coinValue),
    cost: Number(rest.cost),
    totalWin: Number(rest.totalWin),
    payout: Number(rest.payout),
  };
}

export function getKismatTotaConfig() {
  const bets = allowedTotaBets();
  const stats = getStats();
  return {
    name: KISMAT_TOTA_NAME,
    coins: COINS,
    // Only the coin values and levels that make a bet this server takes; the app offers exactly these.
    coinValues: COIN_VALUES.filter((c) => bets.some((b) => b.coin === c)),
    betLevels: BET_LEVELS.filter((l) => bets.some((b) => b.level === l)),
    bets: bets.map((b) => [b.coin, b.level]),
    minStake: env.games.minStake,
    maxStake: env.games.maxStake,
    maxPayout: kismatTotaMaxPayout(),
    reels: REELS,
    rows: ROWS,
    symbols: SYMBOLS,
    codes: CODES,
    lines: LINES,
    pays: PAYS,
    scatterPays: SCATTER_PAYS,
    freeSpinsAward: FREE_SPINS_AWARD,
    scattersToTrigger: SCATTERS_TO_TRIGGER,
    freeMultiplier: FREE_MULTIPLIER,
    maxFreeSpins: MAX_FREE_SPINS,
    buyPrice: BUY_PRICE,
    buyFreeSpins: BUY_FREE_SPINS,
    // The exact figures (worked out from every stop of the reels), rounded down for the rules screen.
    rtpPercent: Math.floor(stats.rtp * 10000) / 100,
    buyRtpPercent: Math.floor(stats.buyRtp * 10000) / 100,
    hitRatePercent: round2(stats.hitRate * 100),
    featureChanceOneIn: Math.round(1 / stats.featureChance),
    featureMeanStakes: round2(stats.featureMean),
  };
}

/**
 * Spins once (free spins included), or buys the free spins: debits the cost, plays from the player's provably-fair seeds
 * and pays, in one transaction.
 */
export async function spinKismatTota(userId: string, coinValue: number, betLevel: number, buy = false) {
  if (!COIN_VALUES.includes(coinValue)) throw new ApiError(400, `Coin Value must be one of ${COIN_VALUES.join(", ")}.`);
  if (!BET_LEVELS.includes(betLevel)) throw new ApiError(400, `Bet Level must be one of ${BET_LEVELS.join(", ")}.`);
  const stake = totaBetAmount(coinValue, betLevel);
  if (stake < env.games.minStake - 1e-9 || stake > env.games.maxStake + 1e-9) {
    throw new ApiError(400, `The bet must be between ${env.games.minStake} and ${env.games.maxStake}.`);
  }
  // The free spins cost BUY_PRICE (46.5) stakes; a stake is always whole rupees (10 coins of at least 10 paise), so the cost
  // is always whole paise.
  const cost = buy ? round2(stake * BUY_PRICE) : stake;
  // One bet: the whole cost must fit the max bet, and never be more than the game can pay back.
  const maxCost = Math.min(env.games.maxStake, kismatTotaMaxPayout());
  if (buy && cost > maxCost + 1e-9) {
    throw new ApiError(400, `Buying the free spins costs ₹${cost}, above the max bet of ₹${maxCost}. Lower the bet.`);
  }

  await assertCanTransact(userId);

  const { serverSeed, serverSeedHash, clientSeed, nonce } = await nextRoundSeedMaterial(userId);
  const outcome = replayTotaSpin(serverSeed, clientSeed, nonce, buy);
  const payout = kismatTotaPayout(stake, outcome.totalWin);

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

    return tx.kismatTotaSpin.create({
      data: {
        userId,
        stake,
        coinValue,
        betLevel,
        cost,
        bought: buy,
        totalWin: outcome.totalWin,
        freeSpins: outcome.free.length,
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

export async function getMyKismatTotaHistory(userId: string, limit = 30) {
  const rows = await prisma.kismatTotaSpin.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: limit });
  return rows.map(toPublicSpin);
}
