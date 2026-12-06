import { Prisma } from "@prisma/client";
import { prisma } from "../db/prismaClient";
import { ApiError } from "../middleware/errorHandler";
import { assertCanTransact } from "./responsibleGamblingService";

/**
 * Weekly Deposit Bonus (Setting "weeklyBonus", panel → Promotion → Weekly deposit bonus):
 *   - a week runs from Saturday 00:00 (Day 1) to Friday 23:59 (Day 7), India time;
 *   - a player's completed deposits made in a week (not reversed, StockPay test money not counted) reach tiers such as
 *     "deposit ₹300 → ₹6". Every tier reached pays, so the bonus is the sum of the tiers' bonuses (all of them: "up to");
 *   - the player claims it in the app on the Saturday after the week (India time), once. A bonus not claimed that day is gone;
 *   - it is paid into the balance as a BONUS ("weekly-deposit-bonus"), which the database trigger counts as unplayed
 *     money: staked once before it can be withdrawn, like every other bonus.
 * Switched off (the default), the app shows nothing and nothing can be claimed.
 */
const WEEKLY_BONUS_KEY = "weeklyBonus";
export const WEEKLY_BONUS_PROVIDER = "weekly-deposit-bonus";
const TEST_PROVIDER = "stockpay";

export const MAX_WEEKLY_TIERS = 20;
export const MAX_WEEKLY_DEPOSIT = 10_000_000;

export interface WeeklyTier {
  deposit: number;
  bonus: number;
}
export interface WeeklyBonusConfig {
  enabled: boolean;
  tiers: WeeklyTier[];
}

/** The owner's tiers (from the BG678 page they gave, 2026-12-06): all twelve together pay ₹11,678. */
export const DEFAULT_WEEKLY_TIERS: WeeklyTier[] = [
  { deposit: 300, bonus: 6 },
  { deposit: 500, bonus: 11 },
  { deposit: 1_000, bonus: 20 },
  { deposit: 3_000, bonus: 35 },
  { deposit: 5_000, bonus: 56 },
  { deposit: 10_000, bonus: 78 },
  { deposit: 30_000, bonus: 106 },
  { deposit: 50_000, bonus: 166 },
  { deposit: 100_000, bonus: 467 },
  { deposit: 200_000, bonus: 567 },
  { deposit: 500_000, bonus: 1_488 },
  { deposit: 1_000_000, bonus: 8_678 },
];

type Db = Prisma.TransactionClient | typeof prisma;

const sortTiers = (tiers: WeeklyTier[]) => [...tiers].sort((a, b) => a.deposit - b.deposit);

export async function getWeeklyBonusConfig(db: Db = prisma): Promise<WeeklyBonusConfig> {
  const row = await db.setting.findUnique({ where: { key: WEEKLY_BONUS_KEY } });
  if (!row) return { enabled: false, tiers: DEFAULT_WEEKLY_TIERS };
  try {
    const parsed = JSON.parse(row.value);
    const tiers = Array.isArray(parsed.tiers)
      ? sortTiers(parsed.tiers.map((t: WeeklyTier) => ({ deposit: Number(t.deposit), bonus: Number(t.bonus) })).filter((t: WeeklyTier) => t.deposit > 0 && t.bonus > 0))
      : DEFAULT_WEEKLY_TIERS;
    return { enabled: Boolean(parsed.enabled), tiers };
  } catch {
    // A broken value pays nothing rather than guessing.
    return { enabled: false, tiers: DEFAULT_WEEKLY_TIERS };
  }
}

export async function setWeeklyBonusConfig(config: WeeklyBonusConfig) {
  const value = JSON.stringify({ enabled: config.enabled, tiers: sortTiers(config.tiers) });
  await prisma.setting.upsert({ where: { key: WEEKLY_BONUS_KEY }, update: { value }, create: { key: WEEKLY_BONUS_KEY, value } });
  return adminWeeklyBonus();
}

// --- The weeks (India time) ---

const IST_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface WeekClock {
  /** the current week: from its Saturday 00:00 to the next Saturday 00:00 (exclusive) */
  start: Date;
  end: Date;
  key: string;
  /** the week before, whose bonus can be claimed today if today is its claim day */
  lastStart: Date;
  lastKey: string;
  /** today is a Saturday (India time): last week's claim day */
  claimDay: boolean;
}

export function weekClock(now = new Date()): WeekClock {
  const ist = new Date(now.getTime() + IST_MS);
  const midnight = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate());
  // Saturday is Day 1: days since the week's Saturday (Sat 0, Sun 1, … Fri 6)
  const back = (ist.getUTCDay() + 1) % 7;
  const startIst = midnight - back * DAY_MS;
  const key = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  return {
    start: new Date(startIst - IST_MS),
    end: new Date(startIst + 7 * DAY_MS - IST_MS),
    key: key(startIst),
    lastStart: new Date(startIst - 7 * DAY_MS - IST_MS),
    lastKey: key(startIst - 7 * DAY_MS),
    claimDay: back === 0,
  };
}

/** The first moment (UTC) of the week whose Saturday is `weekKey`. */
const weekStartOf = (weekKey: string) => new Date(Date.parse(`${weekKey}T00:00:00Z`) - IST_MS);

const paise = (n: number) => Math.round(n * 100) / 100;

/** The bonus a week's deposits earn: every tier reached pays. */
export function rewardFor(tiers: WeeklyTier[], deposits: number): number {
  return paise(tiers.reduce((sum, t) => (deposits + 1e-9 >= t.deposit ? sum + t.bonus : sum), 0));
}

/** A player's counted deposits in [from, to). */
async function depositsBetween(db: Db, userId: string, from: Date, to: Date): Promise<number> {
  const rows = await db.$queryRaw<{ total: number }[]>`
    SELECT COALESCE(SUM(amount), 0)::float8 AS total FROM "Transaction"
    WHERE "userId" = ${userId} AND type = 'DEPOSIT' AND status = 'COMPLETED' AND "reversedAt" IS NULL
      AND provider IS DISTINCT FROM ${TEST_PROVIDER} AND "createdAt" >= ${from} AND "createdAt" < ${to}`;
  return paise(Number(rows[0]?.total ?? 0));
}

// --- The player's side ---

/** The page: the tiers, this week's progress, last week's bonus and whether it can be claimed now. */
export async function playerWeeklyBonus(userId: string, now = new Date()) {
  const config = await getWeeklyBonusConfig();
  const w = weekClock(now);
  const [current, last, claim] = await Promise.all([
    depositsBetween(prisma, userId, w.start, w.end),
    depositsBetween(prisma, userId, w.lastStart, w.start),
    prisma.weeklyBonusClaim.findUnique({ where: { userId_weekKey: { userId, weekKey: w.lastKey } }, select: { amount: true, createdAt: true } }),
  ]);
  const reward = rewardFor(config.tiers, last);
  const claimable = config.enabled && w.claimDay && !claim && reward > 0;
  return {
    enabled: config.enabled,
    tiers: config.tiers,
    maxBonus: rewardFor(config.tiers, Number.MAX_SAFE_INTEGER),
    week: { key: w.key, start: w.start, end: w.end, deposits: current },
    lastWeek: {
      key: w.lastKey,
      start: w.lastStart,
      end: w.start,
      deposits: last,
      reward,
      claimed: claim ? { amount: Number(claim.amount), at: claim.createdAt } : null,
      claimable,
    },
    claimDay: w.claimDay,
    // today's claim ends at midnight (India time); otherwise the next claim day starts when this week ends
    claimEndsAt: w.claimDay ? new Date(w.start.getTime() + DAY_MS) : null,
    nextClaimDay: w.end,
  };
}

/** Pays last week's bonus, on its claim day (the Saturday after it), once. */
export async function claimWeeklyBonus(userId: string, now = new Date()) {
  const config = await getWeeklyBonusConfig();
  if (!config.enabled) throw new ApiError(410, "The weekly deposit bonus is not running right now.");
  const w = weekClock(now);
  if (!w.claimDay) throw new ApiError(400, "The weekly deposit bonus can be claimed on Saturday only.");
  await assertCanTransact(userId);

  try {
    return await prisma.$transaction(async (tx) => {
      // One claim at a time per player, so the check and the payment can't race (the unique key is the backstop).
      await tx.$queryRaw`SELECT id FROM "Wallet" WHERE "userId" = ${userId} FOR UPDATE`;
      const exists = await tx.weeklyBonusClaim.findUnique({ where: { userId_weekKey: { userId, weekKey: w.lastKey } }, select: { id: true } });
      if (exists) throw new ApiError(409, "You have already claimed last week's bonus.");
      const deposits = await depositsBetween(tx, userId, w.lastStart, w.start);
      const amount = rewardFor(config.tiers, deposits);
      if (amount <= 0) {
        const first = config.tiers[0]?.deposit ?? 0;
        throw new ApiError(400, `Last week's deposits (₹${deposits.toLocaleString("en-IN")}) did not reach ₹${first.toLocaleString("en-IN")}, so there is no bonus to claim.`);
      }
      await tx.weeklyBonusClaim.create({ data: { userId, weekKey: w.lastKey, deposits, amount } });
      const wallet = await tx.wallet.upsert({ where: { userId }, update: { balance: { increment: amount } }, create: { userId, balance: amount } });
      await tx.transaction.create({ data: { userId, type: "BONUS", amount, status: "COMPLETED", provider: WEEKLY_BONUS_PROVIDER } });
      return { amount, deposits, balance: Number(wallet.balance) };
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") throw new ApiError(409, "You have already claimed last week's bonus.");
    throw err;
  }
}

/** The player's claimed weekly bonuses, newest first. */
export async function playerWeeklyBonusHistory(userId: string) {
  const rows = await prisma.weeklyBonusClaim.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 50 });
  return {
    claims: rows.map((r) => ({
      weekKey: r.weekKey,
      weekStart: weekStartOf(r.weekKey),
      weekEnd: new Date(weekStartOf(r.weekKey).getTime() + 7 * DAY_MS),
      deposits: Number(r.deposits),
      amount: Number(r.amount),
      claimedAt: r.createdAt,
    })),
  };
}

// --- The admin's side ---

export async function adminWeeklyBonus() {
  const config = await getWeeklyBonusConfig();
  const w = weekClock();
  const [lastClaimDay, allTime] = await Promise.all([
    prisma.weeklyBonusClaim.aggregate({ where: { weekKey: w.lastKey }, _count: { _all: true }, _sum: { amount: true } }),
    prisma.weeklyBonusClaim.aggregate({ _count: { _all: true }, _sum: { amount: true } }),
  ]);
  return {
    config,
    defaults: DEFAULT_WEEKLY_TIERS,
    maxBonus: rewardFor(config.tiers, Number.MAX_SAFE_INTEGER),
    maxTiers: MAX_WEEKLY_TIERS,
    maxDeposit: MAX_WEEKLY_DEPOSIT,
    week: { key: w.key, lastKey: w.lastKey, claimDay: w.claimDay },
    paid: {
      lastWeek: { claims: lastClaimDay._count._all, amount: Number(lastClaimDay._sum.amount ?? 0) },
      allTime: { claims: allTime._count._all, amount: Number(allTime._sum.amount ?? 0) },
    },
  };
}

/** For the Promotion page: whether the app shows the Weekly Deposit Bonus card. */
export async function weeklyBonusCard() {
  const config = await getWeeklyBonusConfig();
  return { enabled: config.enabled, maxBonus: rewardFor(config.tiers, Number.MAX_SAFE_INTEGER) };
}
