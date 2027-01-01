import { Prisma } from "@prisma/client";
import { prisma } from "../db/prismaClient";
import { ApiError } from "../middleware/errorHandler";
import { freshGatewayChoice } from "./gatewayChoice";

/**
 * Signup Bonus (Setting "signupBonus", panel → Signup Bonus): real money the owner gives every NEW account, once.
 *   - It is paid into the balance as a BONUS ("signup-bonus"). The database trigger counts it as unplayed money
 *     (prisma/seed.ts), so it can be played at once and withdrawn after it has been staked once.
 *   - One bonus per game account: SignupBonusGrant's key is the player.
 *   - One bank account per game account, and one such game account per bank account: the first withdrawal ties the
 *     two together (tieBonusBank), so many made-up accounts can't be emptied into one bank account.
 *   - It is given only while new deposits are off (panel → Payment Gateways). The admin switches it by hand: turning
 *     it on switches new deposits off in the same press, and making a company live for deposits turns it off
 *     (admin.routes.ts). With deposits on, nothing is given.
 * Off by default.
 */
const SIGNUP_BONUS_KEY = "signupBonus";
export const SIGNUP_BONUS_PROVIDER = "signup-bonus";
export const MAX_SIGNUP_BONUS = 1_000;

export interface SignupBonusConfig {
  enabled: boolean;
  amount: number;
}
const DEFAULTS: SignupBonusConfig = { enabled: false, amount: 50 };

const IST_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const istToday = () => new Date(Math.floor((Date.now() + IST_MS) / DAY_MS) * DAY_MS - IST_MS);

export async function getSignupBonusConfig(): Promise<SignupBonusConfig> {
  const row = await prisma.setting.findUnique({ where: { key: SIGNUP_BONUS_KEY } });
  if (!row) return { ...DEFAULTS };
  try {
    const o = JSON.parse(row.value) as Partial<SignupBonusConfig>;
    const amount = Number(o.amount);
    // An unreadable amount never pays anything.
    if (!(amount > 0 && amount <= MAX_SIGNUP_BONUS)) return { ...DEFAULTS };
    return { enabled: o.enabled === true, amount };
  } catch {
    return { ...DEFAULTS };
  }
}

export async function setSignupBonusConfig(config: SignupBonusConfig) {
  const value = JSON.stringify(config);
  await prisma.setting.upsert({ where: { key: SIGNUP_BONUS_KEY }, update: { value }, create: { key: SIGNUP_BONUS_KEY, value } });
  return adminSignupBonus();
}

const depositsOff = async () => (await freshGatewayChoice()).deposit === "off";

/** Turning the bonus on needs new deposits off already (the route does that first, with the admin's OK). */
export async function assertDepositsOffForBonus() {
  if (!(await depositsOff())) throw new ApiError(409, "New deposits are on. The signup bonus is given only while they are off.");
}

/** A company was made live for deposits: the bonus goes off with it. True when it was on. */
export async function stopSignupBonus(): Promise<boolean> {
  const config = await getSignupBonusConfig();
  if (!config.enabled) return false;
  await setSignupBonusConfig({ ...config, enabled: false });
  return true;
}

/** Pays a just-created account its bonus; returns the amount, 0 when none is given. Never stops a sign-up. */
export async function grantSignupBonus(userId: string): Promise<number> {
  try {
    const { enabled, amount } = await getSignupBonusConfig();
    if (!enabled || !(await depositsOff())) return 0;
    await prisma.$transaction(async (tx) => {
      await tx.signupBonusGrant.create({ data: { userId, amount } });
      await tx.wallet.update({ where: { userId }, data: { balance: { increment: amount } } });
      await tx.transaction.create({ data: { userId, type: "BONUS", amount, status: "COMPLETED", provider: SIGNUP_BONUS_PROVIDER } });
    });
    return amount;
  } catch (err) {
    console.error("Signup bonus not given", userId, err);
    return 0;
  }
}

/** The same account typed with leading zeros is the same account; the first four IFSC letters are the bank. */
const bankKey = (accountNumber: string, ifsc: string) => `${ifsc.trim().slice(0, 4).toUpperCase()}:${accountNumber.trim().replace(/^0+/, "")}`;

/**
 * Called inside a withdrawal (under the player's wallet lock): ties a bonus player to the bank account they withdraw
 * to. A number typed wrong can still be changed while no withdrawal to it is waiting or paid.
 */
export async function tieBonusBank(tx: Prisma.TransactionClient, userId: string, accountNumber: string, ifsc: string) {
  const grant = await tx.signupBonusGrant.findUnique({ where: { userId } });
  if (!grant) return;
  const bankAccount = bankKey(accountNumber, ifsc);
  if (grant.bankAccount === bankAccount) return;
  if (grant.bankAccount) {
    const used = await tx.transaction.count({ where: { userId, type: "WITHDRAWAL", status: { in: ["PENDING", "COMPLETED"] }, createdAt: { gte: grant.bankTiedAt ?? grant.createdAt } } });
    if (used > 0) {
      throw new ApiError(403, `One game account can withdraw to one bank account only. Yours is the one ending ${grant.bankAccount.slice(-4)}. To change it, contact customer service.`);
    }
  }
  const takenError = () => new ApiError(403, "This bank account is already used by another game account. Please add your own bank account.");
  if (await tx.signupBonusGrant.findUnique({ where: { bankAccount }, select: { userId: true } })) throw takenError();
  try {
    await tx.signupBonusGrant.update({ where: { userId }, data: { bankAccount, bankTiedAt: new Date() } });
  } catch (err) {
    // Two game accounts withdrawing to it at the same moment: the unique column lets one through.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") throw takenError();
    throw err;
  }
}

/** The admin lets a player use a new bank account (a closed account, a wrong number). */
export async function freeBonusBank(uid: number) {
  const user = await prisma.user.findUnique({ where: { uid }, select: { id: true } });
  if (!user) throw new ApiError(404, "No player with this UID.");
  const { count } = await prisma.signupBonusGrant.updateMany({ where: { userId: user.id }, data: { bankAccount: null, bankTiedAt: null } });
  if (count === 0) throw new ApiError(404, "This player did not get the signup bonus.");
  return adminSignupBonus();
}

/** The Signup Bonus page of the panel. */
export async function adminSignupBonus() {
  const [config, off, all, today, grants] = await Promise.all([
    getSignupBonusConfig(),
    depositsOff(),
    prisma.signupBonusGrant.aggregate({ _sum: { amount: true }, _count: true }),
    prisma.signupBonusGrant.aggregate({ where: { createdAt: { gte: istToday() } }, _sum: { amount: true }, _count: true }),
    prisma.signupBonusGrant.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
  ]);
  const users = await prisma.user.findMany({
    where: { id: { in: grants.map((g) => g.userId) } },
    select: { id: true, uid: true, phone: true, wallet: { select: { balance: true } } },
  });
  const byId = new Map(users.map((u) => [u.id, u]));
  return {
    config,
    maxAmount: MAX_SIGNUP_BONUS,
    depositsOff: off,
    live: config.enabled && off,
    given: {
      today: { players: today._count, amount: Number(today._sum.amount ?? 0) },
      allTime: { players: all._count, amount: Number(all._sum.amount ?? 0) },
    },
    recent: grants.map((g) => {
      const u = byId.get(g.userId);
      return { uid: u?.uid ?? null, phone: u?.phone ?? null, balance: Number(u?.wallet?.balance ?? 0), amount: Number(g.amount), at: g.createdAt, bankEnding: g.bankAccount ? g.bankAccount.slice(-4) : null };
    }),
  };
}
