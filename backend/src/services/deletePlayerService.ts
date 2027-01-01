import { Prisma } from "@prisma/client";
import { prisma } from "../db/prismaClient";
import { ApiError } from "../middleware/errorHandler";

/**
 * The admin deletes a player for good (panel → Players → Delete). The account can't be used or brought back:
 * name, mobile number, email, password, bank account, messages and support requests are erased, a balance is
 * cleared, and the player is in no list and no count any more. The number is free for a new account.
 *
 * The row itself stays, nameless, because every deposit, withdrawal and bet hangs on it: without them the
 * owner's totals, the profit report and the payment companies' statements would no longer add up. The bank
 * account tied to a signup bonus stays tied (signupBonusService), so that deleting can't be used to get the
 * bonus paid to the same bank account again.
 */
export const DELETED_NAME = { firstName: "Deleted", lastName: "player" } as const;
const PAYING_NOW_MS = 30 * 60 * 1000;
const AT_TABLE_MS = 2 * 60 * 1000;

type Db = Prisma.TransactionClient;
const rupees = (n: unknown) => `₹${Number(n ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

async function findPlayer(db: Db, userId: string) {
  const user = await db.user.findUnique({
    where: { id: userId, deletedAt: null },
    select: { id: true, uid: true, firstName: true, lastName: true, phone: true, role: true, wallet: { select: { balance: true } } },
  });
  if (!user) throw new ApiError(404, "This player is already deleted.");
  if (user.role === "ADMIN") throw new ApiError(400, "That is an admin account, not a player. It can't be deleted here.");
  return user;
}

/** Why this player can't be deleted right now (money on its way), or null. */
async function blockedBecause(db: Db, userId: string): Promise<string | null> {
  const [waiting, paying, seat] = await Promise.all([
    db.transaction.aggregate({ where: { userId, type: "WITHDRAWAL", status: "PENDING" }, _sum: { amount: true }, _count: true }),
    db.transaction.aggregate({
      where: { userId, type: "DEPOSIT", status: "PENDING", reversedAt: null, createdAt: { gte: new Date(Date.now() - PAYING_NOW_MS) } },
      _sum: { amount: true },
      _count: true,
    }),
    db.teenPattiClubSeat.count({ where: { userId, lastSeenAt: { gte: new Date(Date.now() - AT_TABLE_MS) } } }),
  ]);
  if (waiting._count > 0) return `A withdrawal of ${rupees(waiting._sum.amount)} is waiting. Pay it or reject it first (Withdraw Desk), then delete.`;
  if (paying._count > 0) return `A deposit of ${rupees(paying._sum.amount)} was started less than 30 minutes ago and may still be paid. Try again a little later.`;
  if (seat > 0) return "This player is at a Teen Patti Club table right now. Try again in a few minutes.";
  return null;
}

/** What the panel shows before it asks "Delete forever?". */
export async function deletePlayerCheck(userId: string) {
  const user = await findPlayer(prisma, userId);
  const [deposited, withdrawn, openTickets, blocked] = await Promise.all([
    prisma.transaction.aggregate({ where: { userId, type: "DEPOSIT", status: "COMPLETED", reversedAt: null }, _sum: { amount: true } }),
    prisma.transaction.aggregate({ where: { userId, type: "WITHDRAWAL", status: "COMPLETED" }, _sum: { amount: true } }),
    prisma.supportTicket.count({ where: { userId, status: "OPEN" } }),
    blockedBecause(prisma, userId),
  ]);
  return {
    uid: user.uid,
    name: [user.firstName, user.lastName].filter(Boolean).join(" ") || null,
    phone: user.phone,
    balance: Number(user.wallet?.balance ?? 0),
    deposited: Number(deposited._sum.amount ?? 0),
    withdrawn: Number(withdrawn._sum.amount ?? 0),
    openTickets,
    blocked,
  };
}

/** seenBalance: the balance the admin was shown. Another one now (a win, a deposit) is not thrown away unseen. */
export async function deletePlayer(userId: string, seenBalance: number) {
  return prisma.$transaction(async (tx) => {
    // The wallet lock first, like every stake and withdrawal: none of them can run in the middle of this.
    await tx.$queryRaw`SELECT id FROM "Wallet" WHERE "userId" = ${userId} FOR UPDATE`;
    const user = await findPlayer(tx, userId);
    const blocked = await blockedBecause(tx, userId);
    if (blocked) throw new ApiError(409, blocked);
    const balance = Number(user.wallet?.balance ?? 0);
    if (Math.abs(balance - seenBalance) >= 0.01) throw new ApiError(409, `The balance has just changed: it is ${rupees(balance)} now. Look again before you delete.`);

    if (balance !== 0) {
      await tx.transaction.create({ data: { userId, type: "BALANCE_RESET", amount: balance, status: "COMPLETED", provider: "player-deleted" } });
    }
    await tx.wallet.updateMany({ where: { userId }, data: { balance: 0, lockedBonus: 0, wageringRequired: 0, wageringProgress: 0, unplayedDeposit: 0 } });

    await tx.chatMessage.deleteMany({ where: { ticket: { userId } } });
    await tx.supportTicket.deleteMany({ where: { userId } });
    await tx.playerNotification.deleteMany({ where: { userId } });
    await tx.kycVerification.deleteMany({ where: { userId } });
    await tx.passwordResetRequest.deleteMany({ where: { userId } });
    if (user.phone) {
      await tx.phoneOtp.deleteMany({ where: { phone: user.phone } });
      await tx.smsOutbox.deleteMany({ where: { phone: user.phone } });
    }
    const now = new Date();
    await tx.user.update({
      where: { id: userId },
      data: {
        ...DELETED_NAME,
        email: null,
        phone: null,
        passwordHash: null,
        dateOfBirth: null,
        payoutAccountHolderName: null,
        payoutAccountNumber: null,
        payoutIfsc: null,
        kycStatus: "NOT_STARTED",
        // Banned too, so that everything that refuses a banned player (tables, invite code) refuses this one.
        isBanned: true,
        banReason: "Account deleted",
        bannedAt: now,
        deletedAt: now,
      },
    });
    return { id: userId, uid: user.uid, deleted: true as const, clearedBalance: balance };
  });
}
