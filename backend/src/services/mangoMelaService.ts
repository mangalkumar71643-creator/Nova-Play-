import { Prisma } from "@prisma/client";
import { prisma } from "../db/prismaClient";
import { ApiError } from "../middleware/errorHandler";
import { env } from "../config/env";
import { assertCanTransact } from "./responsibleGamblingService";
import { nextRoundSeedMaterial } from "./fairnessService";
import {
  BASE_METER,
  BET_LEVELS,
  BUY_FREE_SPINS,
  BUY_PRICE,
  CODES,
  COIN_VALUES,
  COINS,
  COLS,
  FREE_METER,
  FREE_SPINS_AWARD,
  MANGO_MELA_NAME,
  MAX_FREE_SPINS,
  MAX_WIN,
  MEASURED,
  MIN_CLUSTER,
  PAYS,
  RETRIGGER_SPINS,
  ROWS,
  SCATTERS_TO_TRIGGER,
  SIZES,
  SYMBOLS,
  replayMelaSpin,
} from "./mangoMelaEngine";

/**
 * The 7 x 7 cluster fruit slot (working name in MANGO_MELA_NAME): clusters of five or more fruits pay and tumble, the Mela
 * Meter multiplies the tumbles, baskets start free spins (or they are bought). One spin, free spins included, is played and
 * paid in one request; the rules, the tables and the measured return are in mangoMelaEngine.ts.
 */

/**
 * Most one spin pays, in rupees (the same 5 lakh limit as the other new slots): with the meter high in the free spins a
 * spin can be worth a great many stakes, so this bounds the house's worst spin; the admin's "Max win per bet" for all
 * games still applies when it is lower. The rules screen shows it (the config's maxPayout).
 */
export const MANGO_MELA_MAX_PAYOUT = 500_000;

export function mangoMelaMaxPayout(): number {
  return Math.min(env.games.maxPayout, MANGO_MELA_MAX_PAYOUT);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function floor2(n: number): number {
  return Math.floor(n * 100 + 1e-9) / 100;
}

/** What a spin pays: stake x its win, rounded down to the paisa (never more than the table says), at most mangoMelaMaxPayout(). */
export function mangoMelaPayout(stake: number, totalWin: number): number {
  return Math.min(floor2(stake * totalWin), mangoMelaMaxPayout());
}

/** The bet of a Coin Value and a Bet Level: COINS x coin value x level, in rupees. */
export const melaBetAmount = (coinValue: number, level: number) => round2(COINS * coinValue * level);

/** The bets this server takes now: every Coin Value x Bet Level within the games' minimum and maximum stake. */
export function allowedMelaBets() {
  const min = env.games.minStake;
  const max = env.games.maxStake;
  return COIN_VALUES.flatMap((coin) => BET_LEVELS.map((level) => ({ coin, level, amount: melaBetAmount(coin, level) }))).filter(
    (b) => b.amount >= min - 1e-9 && b.amount <= max + 1e-9
  );
}

type SpinRow = Prisma.MangoMelaSpinGetPayload<Record<string, never>>;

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

export function getMangoMelaConfig() {
  const bets = allowedMelaBets();
  return {
    name: MANGO_MELA_NAME,
    coins: COINS,
    // Only the coin values and levels that make a bet this server takes; the app offers exactly these.
    coinValues: COIN_VALUES.filter((c) => bets.some((b) => b.coin === c)),
    betLevels: BET_LEVELS.filter((l) => bets.some((b) => b.level === l)),
    bets: bets.map((b) => [b.coin, b.level]),
    minStake: env.games.minStake,
    maxStake: env.games.maxStake,
    maxPayout: mangoMelaMaxPayout(),
    cols: COLS,
    rows: ROWS,
    symbols: SYMBOLS,
    codes: CODES,
    minCluster: MIN_CLUSTER,
    sizes: SIZES,
    pays: PAYS,
    baseMeter: BASE_METER,
    freeMeter: FREE_METER,
    scattersToTrigger: SCATTERS_TO_TRIGGER,
    freeSpinsAward: FREE_SPINS_AWARD,
    retriggerSpins: RETRIGGER_SPINS,
    maxFreeSpins: MAX_FREE_SPINS,
    buyPrice: BUY_PRICE,
    buyFreeSpins: BUY_FREE_SPINS,
    maxWinStakes: MAX_WIN,
    rtpPercent: Math.floor(MEASURED.rtp * 10000) / 100,
    buyRtpPercent: Math.floor(MEASURED.buyRtp * 10000) / 100,
    hitRatePercent: round2(MEASURED.hitRate * 100),
    featureChanceOneIn: Math.round(1 / MEASURED.featureChance),
    featureMeanStakes: round2(MEASURED.featureMean),
    measuredSpins: MEASURED.spins,
  };
}

/**
 * Spins once (free spins included), or buys the free spins: debits the cost, plays from the player's provably-fair seeds
 * and pays, in one transaction.
 */
export async function spinMangoMela(userId: string, coinValue: number, betLevel: number, buy = false) {
  if (!COIN_VALUES.includes(coinValue)) throw new ApiError(400, `Coin Value must be one of ${COIN_VALUES.join(", ")}.`);
  if (!BET_LEVELS.includes(betLevel)) throw new ApiError(400, `Bet Level must be one of ${BET_LEVELS.join(", ")}.`);
  const stake = melaBetAmount(coinValue, betLevel);
  if (stake < env.games.minStake - 1e-9 || stake > env.games.maxStake + 1e-9) {
    throw new ApiError(400, `The bet must be between ${env.games.minStake} and ${env.games.maxStake}.`);
  }
  // The free spins cost BUY_PRICE stakes (a whole number, so it is always a whole paisa).
  const cost = buy ? round2(stake * BUY_PRICE) : stake;
  // One bet: the whole cost must fit the max bet, and never be more than the game can pay back.
  const maxCost = Math.min(env.games.maxStake, mangoMelaMaxPayout());
  if (buy && cost > maxCost + 1e-9) {
    throw new ApiError(400, `Buying the free spins costs ₹${cost}, above the max bet of ₹${maxCost}. Lower the bet.`);
  }

  await assertCanTransact(userId);

  const { serverSeed, serverSeedHash, clientSeed, nonce } = await nextRoundSeedMaterial(userId);
  const outcome = replayMelaSpin(serverSeed, clientSeed, nonce, buy);
  const payout = mangoMelaPayout(stake, outcome.totalWin);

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

    return tx.mangoMelaSpin.create({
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

export async function getMyMangoMelaHistory(userId: string, limit = 30) {
  const rows = await prisma.mangoMelaSpin.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: limit });
  return rows.map(toPublicSpin);
}
