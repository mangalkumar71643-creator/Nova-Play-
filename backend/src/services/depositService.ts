import { prisma } from "../db/prismaClient";
import { env } from "../config/env";
import { ApiError } from "../middleware/errorHandler";
import { bonusFor, getDepositBonusConfig, getDepositOffer } from "./depositBonusService";

/**
 * Records a completed real-money deposit and credits it, with the first- or
 * second-deposit bonus when it is one of those. Used by the app's own
 * deposit (after the payment provider confirms) and by the admin's manual
 * deposit (after the admin has received the money). The DEPOSIT row also
 * marks the money as unplayed (database trigger, see prisma/seed.ts) so it
 * must be played before it can be withdrawn.
 *
 * With `pendingTransactionId` (a UPI deposit recorded as PENDING when its
 * payment page was opened), that row is claimed -> COMPLETED instead of a new
 * row being written; if it was already claimed, nothing is credited again
 * (alreadyCompleted). A FAILED row is claimable too: the caller has just
 * confirmed with the payment company that it was paid (a late payment).
 * A row the admin reversed, or one older than CLAIM_WINDOW_MS, is never
 * credited (refused): no payment company pays that late, and an old order
 * reporting "paid" again must not bring money back.
 */
/**
 * A deposit's own number, shown with it to the player and searchable in the
 * admin panel: the order id we gave the payment company (RupayEx "NP…",
 * StockPay "ord_…"), else "NP-" and the start of the row's id.
 */
export function depositNumberOf(t: { id: string; provider: string | null; providerReferenceId: string | null }): string {
  if ((t.provider === "rupayex" || t.provider === "qopay" || t.provider === "sunpay" || t.provider === "stockpay" || t.provider === "stockpay_live") && t.providerReferenceId) return t.providerReferenceId;
  return `NP-${t.id.replace(/-/g, "").slice(0, 10).toUpperCase()}`;
}

/** The bank reference of a deposit: what the payment company gave, or the UTR the admin typed for one received by hand. */
export function depositUtrOf(t: { provider: string | null; providerReferenceId: string | null; paymentUtr?: string | null }): string | null {
  return t.paymentUtr ?? (t.provider === "admin-manual" ? t.providerReferenceId : null);
}

/**
 * What a player can withdraw. Nothing at all until every deposit (and
 * credited bonus) has been staked in full — the owner's rule, 2026-10-22: a
 * ₹2000 deposit needs ₹2000 of bets first. After that, the balance less any
 * bonus still waiting for its wagering.
 */
export function withdrawableOf(w: { balance: unknown; lockedBonus: unknown; unplayedDeposit: unknown }): number {
  if (Number(w.unplayedDeposit) >= 0.01) return 0;
  return Math.max(0, Math.round((Number(w.balance) - Number(w.lockedBonus)) * 100) / 100);
}

export const CLAIM_WINDOW_MS = 3 * 24 * 3600 * 1000;

export async function completeDeposit(
  userId: string,
  amount: number,
  provider: string,
  providerReferenceId: string | null,
  pendingTransactionId?: string,
  // allowOld: the admin has just confirmed this very order with the payment
  // company (rupayexService.adminRecheckDeposit), so its age doesn't matter.
  opts: { allowOld?: boolean; paymentUtr?: string | null } = {}
) {
  return prisma.$transaction(async (tx) => {
    // Lock the wallet so two deposits at once can't both count as the
    // first (or second) and both take that bonus.
    await tx.$queryRaw`SELECT id FROM "Wallet" WHERE "userId" = ${userId} FOR UPDATE`;
    // A bank payment the admin already credited by hand (its UTR or this
    // order's number recorded as the manual deposit's reference) is not
    // credited a second time; the order is closed (FAILED) so it stops
    // showing as pending and being checked again.
    if (provider !== "admin-manual") {
      // The order's own stored UTR too: support may have tied it to their manual deposit (below).
      const stored = pendingTransactionId ? (await tx.transaction.findUnique({ where: { id: pendingTransactionId }, select: { paymentUtr: true } }))?.paymentUtr : null;
      const refs = [opts.paymentUtr, providerReferenceId, stored].filter((r): r is string => !!r);
      const byHand = refs.length
        ? await tx.transaction.findFirst({
            where: { type: "DEPOSIT", status: "COMPLETED", provider: "admin-manual", OR: refs.map((r) => ({ providerReferenceId: { equals: r, mode: "insensitive" as const } })) },
            select: { id: true },
          })
        : null;
      if (byHand) {
        console.error(`[deposit] ${refs.join(" / ")} was already credited by hand (${byHand.id}); not crediting ${pendingTransactionId ?? providerReferenceId} again.`);
        if (pendingTransactionId) await tx.transaction.updateMany({ where: { id: pendingTransactionId, status: "PENDING" }, data: { status: "FAILED" } });
        return { depositId: pendingTransactionId ?? "", bonus: 0, alreadyCompleted: false, refused: true };
      }
    } else if (providerReferenceId) {
      // The other way round, checked again here under the wallet lock (the
      // admin route checks before it, outside): a payment-company credit
      // that landed meanwhile for this order number or UTR.
      const paid = await tx.transaction.findFirst({
        where: {
          type: "DEPOSIT",
          status: "COMPLETED",
          reversedAt: null,
          OR: [{ paymentUtr: { equals: providerReferenceId, mode: "insensitive" } }, { providerReferenceId: { equals: providerReferenceId, mode: "insensitive" } }],
        },
        select: { id: true },
      });
      if (paid) throw new ApiError(409, `This payment (${providerReferenceId}) was already credited.`);
      // Support credits a UPI payment by hand (often under its UTR) while its checkout order is still open: that order
      // (the one with this number, else the newest open one of this amount) is tied to this reference and closed, so the
      // payment company's late confirmation is refused instead of paid again, even when it carries no UTR.
      const openWhere = { userId, type: "DEPOSIT" as const, status: { in: ["PENDING" as const, "FAILED" as const] }, reversedAt: null, NOT: { provider: "admin-manual" }, createdAt: { gte: new Date(Date.now() - CLAIM_WINDOW_MS) } };
      const byNumber = await tx.transaction.findFirst({ where: { ...openWhere, providerReferenceId: { equals: providerReferenceId, mode: "insensitive" } }, select: { id: true } });
      if (byNumber) {
        await tx.transaction.update({ where: { id: byNumber.id }, data: { status: "FAILED" } });
      } else {
        const newest = await tx.transaction.findFirst({ where: { ...openWhere, amount, paymentUtr: null }, orderBy: { createdAt: "desc" }, select: { id: true } });
        if (newest) await tx.transaction.update({ where: { id: newest.id }, data: { status: "FAILED", paymentUtr: providerReferenceId } });
      }
    }
    const previousDeposits = await tx.transaction.count({ where: { userId, type: "DEPOSIT", status: "COMPLETED", reversedAt: null } });
    // The admin's bonus slabs (depositBonusService.ts), else the env percent
    // on the first and second deposits: credited into balance (immediately
    // playable) and locked from withdrawal until wageringMultiplier x the
    // bonus has been staked in games — each game service (e.g.
    // vortexService.ts, andarBaharService.ts) advances wageringProgress and
    // releases the lock.
    const granted = bonusFor(await getDepositBonusConfig(tx), amount, previousDeposits, await getDepositOffer(tx));

    let depositId: string;
    if (pendingTransactionId) {
      const row = await tx.transaction.findUnique({ where: { id: pendingTransactionId }, select: { reversedAt: true, createdAt: true } });
      if (!row || row.reversedAt || (!opts.allowOld && Date.now() - row.createdAt.getTime() > CLAIM_WINDOW_MS)) {
        return { depositId: pendingTransactionId, bonus: 0, alreadyCompleted: false, refused: true };
      }
      const claimed = await tx.transaction.updateMany({
        where: { id: pendingTransactionId, userId, status: { in: ["PENDING", "FAILED"] }, reversedAt: null },
        data: { status: "COMPLETED", ...(opts.paymentUtr ? { paymentUtr: opts.paymentUtr } : {}) },
      });
      if (claimed.count === 0) {
        // Already credited: still keep the UTR if this answer is the first to carry one.
        if (opts.paymentUtr) await tx.transaction.updateMany({ where: { id: pendingTransactionId, paymentUtr: null }, data: { paymentUtr: opts.paymentUtr } });
        return { depositId: pendingTransactionId, bonus: 0, alreadyCompleted: true, refused: false };
      }
      depositId = pendingTransactionId;
    } else {
      depositId = (await tx.transaction.create({ data: { userId, type: "DEPOSIT", amount, status: "COMPLETED", provider, providerReferenceId } })).id;
    }
    await tx.wallet.update({ where: { userId }, data: { balance: { increment: amount } } });

    if (granted > 0) {
      await tx.transaction.create({
        data: { userId, type: "DEPOSIT_BONUS", amount: granted, status: "COMPLETED", provider: "novaplay-promo" },
      });
      await tx.wallet.update({
        where: { userId },
        data: {
          balance: { increment: granted },
          lockedBonus: { increment: granted },
          wageringRequired: { increment: granted * env.wallet.wageringMultiplier },
        },
      });
    }
    if (previousDeposits === 0) await tx.user.update({ where: { id: userId }, data: { firstDepositBonusClaimed: true } });
    return { depositId, bonus: granted, alreadyCompleted: false, refused: false };
  });
}

/**
 * The admin takes a deposit back (e.g. test money that must not stay). Under
 * a lock on the player's wallet: a credited deposit is marked reversed and
 * its amount taken back — as much as the balance still holds — with a
 * DEPOSIT_REVERSAL row; one not credited yet is voided. Either way the row is
 * stamped reversedAt, so no webhook, sweep or confirm can ever credit it
 * again (completeDeposit refuses it). A bonus it earned is not touched.
 */
export async function reverseDeposit(depositId: string) {
  return prisma.$transaction(async (tx) => {
    const found = await tx.transaction.findUnique({ where: { id: depositId }, select: { userId: true, type: true } });
    if (!found || found.type !== "DEPOSIT") throw new ApiError(404, "No such deposit.");
    await tx.$queryRaw`SELECT id FROM "Wallet" WHERE "userId" = ${found.userId} FOR UPDATE`;
    // Read again under the lock: a credit (completeDeposit, which takes the
    // same lock) may have landed between the first read and the lock, and
    // the decision below must be made on the row as it is now.
    const dep = await tx.transaction.findUniqueOrThrow({ where: { id: depositId } });
    const marked = await tx.transaction.updateMany({ where: { id: dep.id, reversedAt: null }, data: { reversedAt: new Date() } });
    if (marked.count === 0) throw new ApiError(400, "This deposit was already reversed.");
    if (dep.status !== "COMPLETED") {
      await tx.transaction.update({ where: { id: dep.id }, data: { status: "FAILED" } });
      return { depositId: dep.id, voided: true, takenBack: 0, shortfall: 0 };
    }
    const wallet = await tx.wallet.findUniqueOrThrow({ where: { userId: dep.userId } });
    const amount = Number(dep.amount);
    const takenBack = Math.round(Math.min(amount, Math.max(0, Number(wallet.balance))) * 100) / 100;
    if (takenBack > 0) {
      await tx.wallet.update({ where: { userId: dep.userId }, data: { balance: { decrement: takenBack } } });
      await tx.transaction.create({
        data: { userId: dep.userId, type: "DEPOSIT_REVERSAL", amount: takenBack, status: "COMPLETED", provider: "admin-reversal", providerReferenceId: dep.id },
      });
    }
    return { depositId: dep.id, voided: false, takenBack, shortfall: Math.round((amount - takenBack) * 100) / 100 };
  });
}
