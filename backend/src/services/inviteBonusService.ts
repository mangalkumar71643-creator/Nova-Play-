import { Prisma } from "@prisma/client";
import { prisma } from "../db/prismaClient";
import { ApiError } from "../middleware/errorHandler";
import { assertCanTransact } from "./responsibleGamblingService";

/**
 * New Invitation Bonus (Setting "inviteBonus", panel → Promotion → New invitation bonus):
 *   - a player's direct invitees (signed up with their invite code on or after the start date) become VALID once, within
 *     `days` days of signing up, they have deposited `minDeposit` and staked `minBets` in all (completed, not reversed;
 *     StockPay test money and banned players never count);
 *   - treasure chests open at 1, 3, 5, … valid invitees. Each chest is opened once, by tapping it in the app, and pays
 *     its own bonus, so all of them together pay the "up to" amount;
 *   - it is paid into the balance as a BONUS ("invite-bonus"), which the database trigger counts as unplayed money:
 *     staked once before it can be withdrawn, like every other bonus.
 * Switched off (the default), the app shows nothing and no chest can be opened.
 */
const INVITE_BONUS_KEY = "inviteBonus";
export const INVITE_BONUS_PROVIDER = "invite-bonus";
const TEST_PROVIDER = "stockpay";

export const MAX_INVITE_TIERS = 30;
export const MAX_INVITE_PEOPLE = 1_000_000;

export interface InviteTier {
  people: number;
  bonus: number;
}
export interface InviteBonusConfig {
  enabled: boolean;
  /** an invitee's deposits and stakes within `days` of signing up that make them valid */
  minDeposit: number;
  minBets: number;
  days: number;
  /** India-time day (YYYY-MM-DD) from which sign-ups count; set to the day it is first switched on */
  since: string | null;
  tiers: InviteTier[];
}

/** The owner's chests (from the BG678 page they gave, 2026-12-07): all sixteen together pay ₹352,632. */
export const DEFAULT_INVITE_TIERS: InviteTier[] = [
  { people: 1, bonus: 50 },
  { people: 3, bonus: 150 },
  { people: 5, bonus: 300 },
  { people: 10, bonus: 500 },
  { people: 20, bonus: 666 },
  { people: 30, bonus: 800 },
  { people: 50, bonus: 1_000 },
  { people: 100, bonus: 2_000 },
  { people: 200, bonus: 2_500 },
  { people: 300, bonus: 3_000 },
  { people: 500, bonus: 5_000 },
  { people: 1_000, bonus: 10_000 },
  { people: 3_000, bonus: 30_000 },
  { people: 5_000, bonus: 50_000 },
  { people: 8_000, bonus: 80_000 },
  { people: 10_000, bonus: 166_666 },
];
export const DEFAULT_INVITE_RULES = { minDeposit: 100, minBets: 200, days: 30 };

type Db = Prisma.TransactionClient | typeof prisma;

const IST_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const paise = (n: number) => Math.round(n * 100) / 100;
const sortTiers = (tiers: InviteTier[]) => [...tiers].sort((a, b) => a.people - b.people);
export const istDayKey = (d = new Date()) => new Date(d.getTime() + IST_MS).toISOString().slice(0, 10);
const dayStart = (key: string) => new Date(Date.parse(`${key}T00:00:00Z`) - IST_MS);
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

const defaults = (): InviteBonusConfig => ({ enabled: false, ...DEFAULT_INVITE_RULES, since: null, tiers: DEFAULT_INVITE_TIERS });

export async function getInviteBonusConfig(db: Db = prisma): Promise<InviteBonusConfig> {
  const row = await db.setting.findUnique({ where: { key: INVITE_BONUS_KEY } });
  if (!row) return defaults();
  try {
    const p = JSON.parse(row.value);
    const num = (v: unknown, d: number) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : d);
    const tiers = Array.isArray(p.tiers)
      ? sortTiers(p.tiers.map((t: InviteTier) => ({ people: Number(t.people), bonus: Number(t.bonus) })).filter((t: InviteTier) => t.people > 0 && t.bonus > 0))
      : DEFAULT_INVITE_TIERS;
    return {
      enabled: Boolean(p.enabled),
      minDeposit: num(p.minDeposit, DEFAULT_INVITE_RULES.minDeposit),
      minBets: num(p.minBets, DEFAULT_INVITE_RULES.minBets),
      days: Math.max(1, Math.round(num(p.days, DEFAULT_INVITE_RULES.days))),
      since: typeof p.since === "string" && DAY_KEY.test(p.since) ? p.since : null,
      tiers,
    };
  } catch {
    // A broken value pays nothing rather than guessing.
    return defaults();
  }
}

export async function setInviteBonusConfig(config: InviteBonusConfig) {
  // The first time it is switched on, sign-ups count from that day (India time) unless the admin chose a day.
  const since = config.since ?? (config.enabled ? istDayKey() : null);
  const value = JSON.stringify({ ...config, since, tiers: sortTiers(config.tiers) });
  await prisma.setting.upsert({ where: { key: INVITE_BONUS_KEY }, update: { value }, create: { key: INVITE_BONUS_KEY, value } });
  return adminInviteBonus();
}

export const maxInviteBonus = (tiers: InviteTier[]) => paise(tiers.reduce((s, t) => s + t.bonus, 0));

// --- Valid invitees ---

/** Sign-ups that count: from the start day; nothing before the feature has a start day. */
const sinceOf = (config: InviteBonusConfig) => (config.since ? dayStart(config.since) : null);

/** Every direct invitee (from `since`) with their deposits and stakes in their first `days` days. */
const inviteeSql = (userId: string, config: InviteBonusConfig, since: Date) => Prisma.sql`
  SELECT u.id, u.uid, u."createdAt", u."isBanned" AS banned,
    EXISTS (SELECT 1 FROM "Transaction" x WHERE x."userId" = u.id AND x.type = 'DEPOSIT' AND x.provider = ${TEST_PROVIDER} AND x.status = 'COMPLETED') AS test,
    (SELECT COALESCE(SUM(t.amount), 0) FROM "Transaction" t
      WHERE t."userId" = u.id AND t.type = 'DEPOSIT' AND t.status = 'COMPLETED' AND t."reversedAt" IS NULL
        AND t.provider IS DISTINCT FROM ${TEST_PROVIDER} AND t."createdAt" < u."createdAt" + make_interval(days => ${config.days}::int))::float8 AS deposits,
    (SELECT COALESCE(SUM(CASE WHEN t.type = 'BET_REFUND' THEN -t.amount ELSE t.amount END), 0) FROM "Transaction" t
      WHERE t."userId" = u.id AND t.type IN ('GAME_STAKE', 'BET_STAKE', 'BET_REFUND') AND t.status = 'COMPLETED'
        AND t."createdAt" < u."createdAt" + make_interval(days => ${config.days}::int))::float8 AS bets
  FROM "User" u
  WHERE u."referrerId" = ${userId} AND u."createdAt" >= ${since}`;

type InviteeRow = { id: string; uid: number | null; createdAt: Date; banned: boolean; test: boolean; deposits: number; bets: number };
const isValid = (r: InviteeRow, c: InviteBonusConfig) => !r.banned && !r.test && r.deposits + 1e-9 >= c.minDeposit && r.bets + 1e-9 >= c.minBets;

/** How many valid invitees a player has, and how many invitees in all (from the start day). */
async function countInvitees(db: Db, userId: string, config: InviteBonusConfig) {
  const since = sinceOf(config);
  if (!since) return { invited: 0, valid: 0 };
  const [row] = await db.$queryRaw<{ invited: number; valid: number }[]>`
    SELECT COUNT(*)::int AS invited,
      COUNT(*) FILTER (WHERE NOT s.banned AND NOT s.test AND s.deposits + 1e-9 >= ${config.minDeposit}::float8 AND s.bets + 1e-9 >= ${config.minBets}::float8)::int AS valid
    FROM (${inviteeSql(userId, config, since)}) s`;
  return { invited: row?.invited ?? 0, valid: row?.valid ?? 0 };
}

// --- The player's side ---

/** The page: the rules, the player's invite link, their valid invitees and every chest (reached, opened). */
export async function playerInviteBonus(userId: string, baseUrl: string) {
  const config = await getInviteBonusConfig();
  const [user, counts, claims] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { uid: true } }),
    countInvitees(prisma, userId, config),
    prisma.inviteBonusClaim.findMany({ where: { userId }, select: { people: true, amount: true, createdAt: true } }),
  ]);
  const opened = new Map(claims.map((c) => [c.people, c]));
  const code = String(user.uid ?? "");
  return {
    enabled: config.enabled,
    inviteCode: code,
    inviteUrl: `${baseUrl}/invite/${code}`,
    qrUrl: `${baseUrl}/invite/qr/${code}.png`,
    rules: { minDeposit: config.minDeposit, minBets: config.minBets, days: config.days, since: config.since },
    invited: counts.invited,
    valid: counts.valid,
    maxBonus: maxInviteBonus(config.tiers),
    tiers: config.tiers.map((t) => {
      const c = opened.get(t.people);
      return { people: t.people, bonus: t.bonus, reached: counts.valid >= t.people, claimed: c ? { amount: Number(c.amount), at: c.createdAt } : null };
    }),
  };
}

/** Opens one chest: pays its bonus once, when the player has that many valid invitees. */
export async function claimInviteChest(userId: string, people: number) {
  const config = await getInviteBonusConfig();
  if (!config.enabled) throw new ApiError(410, "The invitation bonus is not running right now.");
  const tier = config.tiers.find((t) => t.people === people);
  if (!tier) throw new ApiError(404, "There is no such chest.");
  await assertCanTransact(userId);

  try {
    return await prisma.$transaction(async (tx) => {
      // One claim at a time per player, so the check and the payment can't race (the unique key is the backstop).
      await tx.$queryRaw`SELECT id FROM "Wallet" WHERE "userId" = ${userId} FOR UPDATE`;
      const exists = await tx.inviteBonusClaim.findUnique({ where: { userId_people: { userId, people } }, select: { id: true } });
      if (exists) throw new ApiError(409, "You have already opened this chest.");
      const { valid } = await countInvitees(tx, userId, config);
      if (valid < people) {
        throw new ApiError(400, `This chest needs ${people} valid invitee${people === 1 ? "" : "s"}; you have ${valid}.`);
      }
      const amount = paise(tier.bonus);
      await tx.inviteBonusClaim.create({ data: { userId, people, valid, amount } });
      const wallet = await tx.wallet.upsert({ where: { userId }, update: { balance: { increment: amount } }, create: { userId, balance: amount } });
      await tx.transaction.create({ data: { userId, type: "BONUS", amount, status: "COMPLETED", provider: INVITE_BONUS_PROVIDER } });
      return { people, amount, valid, balance: Number(wallet.balance) };
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") throw new ApiError(409, "You have already opened this chest.");
    throw err;
  }
}

/** Invitation record: the player's invitees (newest first) and where each stands. */
export async function playerInviteRecord(userId: string, now = new Date()) {
  const config = await getInviteBonusConfig();
  const since = sinceOf(config);
  if (!since) return { rules: { minDeposit: config.minDeposit, minBets: config.minBets, days: config.days }, invitees: [] };
  const rows = await prisma.$queryRaw<InviteeRow[]>`${inviteeSql(userId, config, since)} ORDER BY u."createdAt" DESC LIMIT 200`;
  return {
    rules: { minDeposit: config.minDeposit, minBets: config.minBets, days: config.days },
    invitees: rows.map((r) => {
      const endsAt = new Date(r.createdAt.getTime() + config.days * DAY_MS);
      const status = r.banned || r.test ? "not-counted" : isValid(r, config) ? "valid" : now < endsAt ? "pending" : "expired";
      return {
        name: r.uid ? `Player${r.uid}` : "Player",
        joinedAt: r.createdAt,
        endsAt,
        deposits: paise(Math.min(r.deposits, config.minDeposit)),
        bets: paise(Math.max(0, Math.min(r.bets, config.minBets))),
        status,
      };
    }),
  };
}

// --- The admin's side ---

export async function adminInviteBonus() {
  const config = await getInviteBonusConfig();
  const [all, players, today] = await Promise.all([
    prisma.inviteBonusClaim.aggregate({ _count: { _all: true }, _sum: { amount: true } }),
    prisma.inviteBonusClaim.groupBy({ by: ["userId"] }).then((g) => g.length),
    prisma.inviteBonusClaim.aggregate({ where: { createdAt: { gte: dayStart(istDayKey()) } }, _count: { _all: true }, _sum: { amount: true } }),
  ]);
  return {
    config,
    defaults: { ...DEFAULT_INVITE_RULES, tiers: DEFAULT_INVITE_TIERS },
    maxBonus: maxInviteBonus(config.tiers),
    maxTiers: MAX_INVITE_TIERS,
    maxPeople: MAX_INVITE_PEOPLE,
    today: istDayKey(),
    paid: {
      today: { chests: today._count._all, amount: Number(today._sum.amount ?? 0) },
      allTime: { chests: all._count._all, amount: Number(all._sum.amount ?? 0), players },
    },
  };
}

/** For the Promotion page: whether the app shows the New Invitation Bonus card. */
export async function inviteBonusCard() {
  const config = await getInviteBonusConfig();
  return { enabled: config.enabled, maxBonus: maxInviteBonus(config.tiers) };
}
