import { Router } from "express";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { asyncHandler, ApiError } from "../middleware/errorHandler";
import { requireAuth } from "../middleware/auth";
import { prisma } from "../db/prismaClient";
import { assertCanTransact, assertWithinDepositLimits } from "../services/responsibleGamblingService";
import * as rupayex from "../services/rupayexService";
import qopay from "../services/qopayService";
import sunpay from "../services/sunpayService";
import * as gateways from "../services/gatewayService";
import { env } from "../config/env";
import { depositNumberOf, depositUtrOf, withdrawableOf } from "../services/depositService";
import { playerDepositBonus, playerDepositOffer } from "../services/depositBonusService";
import { alertAdmins } from "../services/adminAlertService";
import { tryAutoPayout } from "../services/autoPayoutService";
import { feeLabel, istDayStart, vipTermsFor, WITHDRAWAL_FEE, withdrawalFee } from "../services/vipService";
import { settleMyClubTable } from "../services/teenPattiClubService";
import { tieBonusBank } from "../services/signupBonusService";

const router = Router();

/** Shared response shape for GET/deposit/withdraw so the mobile app always
 * sees the same fields: raw wallet columns plus the derived numbers it
 * actually needs (how much is really free to withdraw right now, how much
 * of today's withdrawal limit is left, and how many fee-free withdrawals). */
async function buildWalletView(userId: string, db: Prisma.TransactionClient = prisma) {
  const [wallet, user, todaysWithdrawals, vip] = await Promise.all([
    db.wallet.findUniqueOrThrow({ where: { userId } }),
    db.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        payoutAccountHolderName: true,
        payoutAccountNumber: true,
        payoutIfsc: true,
        firstDepositBonusClaimed: true,
      },
    }),
    db.transaction.aggregate({
      // PENDING counts too so a still-unapproved withdrawal already
      // earmarked against the daily limit — otherwise a user could
      // submit several pending requests to bypass it before any are
      // approved.
      // A rejected (refunded) one counts for neither the limit nor the free ones.
      where: { userId, type: "WITHDRAWAL", status: { in: ["PENDING", "COMPLETED"] }, createdAt: { gte: istDayStart() } },
      _sum: { amount: true },
      _count: true,
    }),
    vipTermsFor(userId, db),
  ]);

  const withdrawnToday = Number(todaysWithdrawals._sum.amount ?? 0);
  const remainingWithdrawalLimit = Math.max(0, vip.dailyWithdrawalLimit - withdrawnToday);
  // Nothing leaves until every deposit is played in full; then a locked bonus still waits for its wagering.
  const withdrawable = withdrawableOf(wallet);

  return {
    ...wallet,
    payoutAccountHolderName: user.payoutAccountHolderName,
    payoutAccountNumber: user.payoutAccountNumber,
    payoutIfsc: user.payoutIfsc,
    hasPayoutAccount: Boolean(user.payoutAccountHolderName && user.payoutAccountNumber && user.payoutIfsc),
    firstDepositBonusClaimed: user.firstDepositBonusClaimed,
    withdrawable,
    vipLevel: vip.level,
    dailyWithdrawalLimit: vip.dailyWithdrawalLimit,
    remainingWithdrawalLimit: Math.min(remainingWithdrawalLimit, withdrawable),
    freeWithdrawalsPerDay: vip.freeWithdrawals,
    freeWithdrawalsLeft: Math.max(0, vip.freeWithdrawals - todaysWithdrawals._count),
    withdrawalFee: WITHDRAWAL_FEE,
  };
}

router.get(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    // A Teen Patti Club hand left running (the app was closed) is settled before the balance is read,
    // and so is a UPI deposit paid in the last few minutes whose callback was missed (rupayexService.ts).
    await settleMyClubTable(req.user!.userId).catch(() => {});
    await gateways.settleRecentDeposit(req.user!.userId);
    res.json(await buildWalletView(req.user!.userId));
  })
);

const amountSchema = z.object({ amount: z.number().positive() });

// The old direct deposit (a stand-in "payment provider" that approved every
// deposit without any money) is gone for good: money comes in only through
// the live payment company below (RupayEx or QO Pay), or the admin's manual deposit. Older app builds still call
// this, so it answers with a clear refusal.
router.post("/deposit", requireAuth, (_req, _res) => {
  throw new ApiError(403, "Deposits are only taken by UPI. Please update the app.");
});

// --- UPI deposits through RupayEx (see rupayexService.ts), the only payment
// company: StockPay is switched off for good (stockpayService.ts). ---

router.get(
  "/upi/status",
  requireAuth,
  asyncHandler(async (req, res) => {
    // RupayEx deposits are re-checked by the player's own confirm and by the sweep (rupayexService.ts).
    res.json(await gateways.upiDepositStatus(req.user!.userId));
  })
);

/** The bonus this player's next deposit earns (the admin's slabs), for the Deposit screen. */
/** The Deposit Offer popup: every deposit number's slabs and what this player deposited for each. */
router.get(
  "/deposit-offer",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await playerDepositOffer(req.user!.userId));
  })
);

router.get(
  "/deposit-bonus",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await playerDepositBonus(req.user!.userId));
  })
);

router.post(
  "/upi/checkout",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { amount } = amountSchema.parse(req.body);
    const userId = req.user!.userId;
    await assertCanTransact(userId);
    await assertWithinDepositLimits(userId, amount);
    // RupayEx sends the player back here (https on Vercel, behind its proxy),
    // keeping the /api prefix when served under one (Replit).
    const proto = req.get("x-forwarded-proto") ?? req.protocol;
    const apiPrefix = req.originalUrl.startsWith("/api/") ? "/api" : "";
    res.json(await gateways.createUpiCheckout(userId, amount, `${proto}://${req.get("host")}${apiPrefix}`));
  })
);

const confirmSchema = z.object({ sessionId: z.string().min(1).max(200).optional() });
router.post(
  "/upi/confirm",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { sessionId } = confirmSchema.parse(req.body ?? {});
    const userId = req.user!.userId;
    // RupayEx and QO Pay orders only: a StockPay order is never settled (or credited) again.
    const { results } = await gateways.confirmUpiDeposits(userId, sessionId);
    res.json({ results, wallet: await buildWalletView(userId) });
  })
);

/**
 * SunPay's webhook (it has no return URL and no pay-in status call): the body is signed (x-signature, HMAC-SHA256 of the raw
 * bytes), and nothing is read from it until the signature checks out (sunpayService.ts).
 */
router.post(
  "/sunpay/webhook",
  asyncHandler(async (req, res) => {
    const rawBody = (req as unknown as { rawBody?: Buffer }).rawBody;
    const out = await sunpay.handleWebhook(rawBody ? rawBody.toString("utf8") : "", String(req.header("x-signature") ?? ""));
    res.status(out.status).type("text/plain").send(out.body);
  })
);

/** A payment company's redirect_url: its JSON callback (POST) and the player's browser (GET). One pair of routes per company. */
for (const [path, gw] of [["/rupayex/return", rupayex.default], ["/qopay/return", qopay]] as const) {
  router.post(
    path,
    asyncHandler(async (req, res) => {
      const orderId = typeof req.body?.order_id === "string" ? req.body.order_id : typeof req.query.order_id === "string" ? req.query.order_id : undefined;
      await gw.handleReturn(orderId);
      res.json({ received: true });
    })
  );
  router.get(
    path,
    asyncHandler(async (req, res) => {
      const orderId = typeof req.query.order_id === "string" ? req.query.order_id : undefined;
      const { status } = await gw.handleReturn(orderId);
      upiReturnPage(res, status === "COMPLETED");
    })
  );
}

/** Where StockPay's UPI page sends the player after checkout. */
router.get("/upi/return", (req, res) => upiReturnPage(res, req.query.status === "paid"));

function upiReturnPage(res: import("express").Response, paid: boolean) {
  const title = paid ? "UPI payment received" : "Back to NovaPlay";
  const text = paid
    ? "Go back to the NovaPlay app — your balance updates in a few seconds."
    : "Go back to the NovaPlay app. If you paid, your balance updates as soon as the payment is confirmed; otherwise no money was taken.";
  res.type("html").send(
    `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>` +
      `<body style="margin:0;font-family:system-ui,sans-serif;background:#120a1f;color:#fff;display:flex;min-height:100vh;align-items:center;justify-content:center;text-align:center">` +
      `<div style="padding:24px"><div style="font-size:56px">${paid ? "✅" : "↩️"}</div><h1 style="font-size:22px">${title}</h1><p style="opacity:.8;line-height:1.5">${text}</p></div></body></html>`
  );
}

const payoutAccountSchema = z.object({
  accountHolderName: z.string().trim().min(2, "Enter the account holder's name").max(120),
  accountNumber: z
    .string()
    .trim()
    .regex(/^\d{9,18}$/, "Enter a valid account number"),
  ifsc: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{4}0[A-Za-z0-9]{6}$/, "Enter a valid 11-character IFSC code")
    .transform((v) => v.toUpperCase()),
});

router.put(
  "/payout-account",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { accountHolderName, accountNumber, ifsc } = payoutAccountSchema.parse(req.body);
    await prisma.user.update({
      where: { id: req.user!.userId },
      data: { payoutAccountHolderName: accountHolderName, payoutAccountNumber: accountNumber, payoutIfsc: ifsc },
    });
    res.json(await buildWalletView(req.user!.userId));
  })
);

// The app's own rule (WithdrawScreen's MIN_WITHDRAW, shown as "Min: ₹200"), kept here too so no request gets round it.
// (Fractions of a paisa are refused for every request in app.ts.)
export const MIN_WITHDRAWAL = 200;
const DUPLICATE_WITHDRAWAL_WINDOW_MS = 60_000;
const withdrawSchema = z.object({ amount: z.number().finite().min(MIN_WITHDRAWAL, `The minimum withdrawal is ₹${MIN_WITHDRAWAL}.`) });

router.post(
  "/withdraw",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { amount } = withdrawSchema.parse(req.body);
    const userId = req.user!.userId;

    // No assertCanTransact here: self-exclusion stops betting and deposits,
    // never a player taking their own money out (a ban is refused by requireAuth).

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { payoutAccountHolderName: true, payoutAccountNumber: true, payoutIfsc: true },
    });
    if (!user.payoutAccountHolderName || !user.payoutAccountNumber || !user.payoutIfsc) {
      throw new ApiError(400, "Add your bank account before withdrawing.");
    }

    // The checks and the debit run under a lock on the player's wallet row,
    // so parallel requests are handled one at a time: each one sees the
    // balance and daily total left by the one before, and none can withdraw
    // money (or limit) another has already taken.
    const { fee, withdrawalId } = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Wallet" WHERE "userId" = ${userId} FOR UPDATE`;
      // A double tap (or a retry after a slow answer) sends the same request twice: the same amount asked again within
      // seconds is the first request repeated, never a second withdrawal (it would be paid out twice).
      const repeated = await tx.transaction.findFirst({
        where: { userId, type: "WITHDRAWAL", amount, createdAt: { gte: new Date(Date.now() - DUPLICATE_WITHDRAWAL_WINDOW_MS) } },
        select: { id: true },
      });
      if (repeated) throw new ApiError(429, "You just asked for this same withdrawal. Please wait a minute and check your withdrawal history before asking again.");
      const view = await buildWalletView(userId, tx);
      if (amount > view.withdrawable) {
        const lockedBonus = Number(view.lockedBonus);
        const unplayed = Number(view.unplayedDeposit);
        const reasons = [
          unplayed > 0 ? `bet ₹${unplayed.toFixed(2)} more first: a deposit must be played in full before anything can be withdrawn` : null,
          lockedBonus > 0 ? `₹${lockedBonus.toFixed(2)} bonus is still locked until its wagering requirement is met` : null,
        ].filter(Boolean);
        throw new ApiError(
          400,
          reasons.length > 0 ? `Only ₹${view.withdrawable.toFixed(2)} (your winnings) can be withdrawn right now — ${reasons.join(", and ")}.` : "Insufficient balance"
        );
      }
      if (amount > view.remainingWithdrawalLimit) {
        throw new ApiError(
          400,
          `This would exceed today's withdrawal limit for VIP ${view.vipLevel} (₹${view.dailyWithdrawalLimit.toLocaleString("en-IN")}). Remaining today: ₹${view.remainingWithdrawalLimit.toFixed(2)}.`
        );
      }
      // The day's first few withdrawals are free; after that the fee comes out of the payout.
      const fee = view.freeWithdrawalsLeft > 0 ? 0 : withdrawalFee(amount);
      if (fee >= amount) {
        throw new ApiError(400, `The withdrawal fee would be ₹${fee.toFixed(2)} (${feeLabel(WITHDRAWAL_FEE)}), so withdraw more than that.`);
      }

      // A player who got the signup bonus withdraws to one bank account, which no other such player uses.
      await tieBonusBank(tx, userId, user.payoutAccountNumber!, user.payoutIfsc!);

      // The amount is deducted right away so the funds are earmarked and
      // can't be double-spent while the withdrawal is paid out (by itself,
      // below, or by the admin).
      // Conditional debit as a last guard: the balance can never go negative.
      const debited = await tx.wallet.updateMany({
        where: { userId, balance: { gte: amount } },
        data: { balance: { decrement: amount } },
      });
      if (debited.count === 0) throw new ApiError(400, "Insufficient balance");
      const row = await tx.transaction.create({
        data: { userId, type: "WITHDRAWAL", amount, status: "PENDING", fee: fee > 0 ? fee : null },
      });
      return { fee, withdrawalId: row.id };
    });

    // Straight to the bank when nothing needs a look (autoPayoutService.ts);
    // otherwise it waits for the admin as before.
    const auto = await tryAutoPayout(withdrawalId);
    console.log(`[auto-payout] ${withdrawalId}: ${auto.status}${auto.status === "MANUAL" ? ` (${auto.reason})` : ""}`);
    const who = await prisma.user.findUnique({ where: { id: userId }, select: { uid: true, firstName: true, phone: true } });
    const player = `UID ${who?.uid ?? "—"} ${who?.firstName ?? ""} · ${who?.phone ?? ""}`;
    await alertAdmins({
      title: auto.status === "MANUAL" ? `💸 Withdrawal request: ₹${amount}` : `✅ Auto withdrawal: ₹${amount}`,
      body:
        auto.status === "MANUAL"
          ? `${player} — waiting for you (${auto.reason}). Tap to open.`
          : `${player} — ${auto.status === "COMPLETED" ? `paid by ${auto.via}` : auto.status === "SENT" ? `sent to ${auto.via}` : `${auto.via} refused it, refunded to the wallet`}.`,
      tag: "withdrawal",
      page: "transactions",
    });
    res.json({ ...(await buildWalletView(userId)), fee, payout: Math.round((amount - fee) * 100) / 100, autoPayout: auto.status });
  })
);

router.get(
  "/transactions",
  requireAuth,
  asyncHandler(async (req, res) => {
    const transactions = await prisma.transaction.findMany({
      where: { userId: req.user!.userId },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    res.json(transactions);
  })
);

// Deposit or withdrawal history on its own (the general list above can be
// crowded out by game rows), with all-time totals for the screen's header.
const historySchema = z.object({ kind: z.enum(["deposit", "withdraw"]) });
router.get(
  "/history",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { kind } = historySchema.parse(req.query);
    const userId = req.user!.userId;
    const type = kind === "deposit" ? "DEPOSIT" : "WITHDRAWAL";
    // A withdrawal sent to RupayEx shows as paid (or refunded) as soon as RupayEx says so (rupayexService.ts).
    if (type === "WITHDRAWAL") await gateways.settleMyPayouts(userId).catch((err) => console.error("[gateway] payout check failed:", (err as Error).message));
    const [items, completed, pending] = await Promise.all([
      prisma.transaction.findMany({
        where: { userId, type },
        orderBy: { createdAt: "desc" },
        take: 200,
        select: { id: true, amount: true, fee: true, providerFee: true, status: true, createdAt: true, provider: true, providerReferenceId: true, paymentUtr: true },
      }),
      prisma.transaction.aggregate({ where: { userId, type, status: "COMPLETED" }, _sum: { amount: true }, _count: true }),
      prisma.transaction.aggregate({ where: { userId, type, status: "PENDING" }, _sum: { amount: true } }),
    ]);
    res.json({
      kind,
      total: Number(completed._sum.amount ?? 0),
      count: completed._count,
      pending: Number(pending._sum.amount ?? 0),
      items: items.map(({ provider, providerReferenceId, paymentUtr, ...t }) => ({
        ...t,
        // Deposits: their own number (to quote to support) and the bank's UTR once known.
        ...(type === "DEPOSIT"
          ? { depositNo: depositNumberOf({ id: t.id, provider, providerReferenceId }), depositUtr: depositUtrOf({ provider, providerReferenceId, paymentUtr }) }
          : { withdrawNo: rupayex.payoutIdFor(t.id) }),
        amount: Number(t.amount),
        fee: Number(t.fee ?? 0),
        providerFee: t.providerFee == null ? null : Number(t.providerFee),
        // The UTR the admin entered when paying a withdrawal by hand, so the
        // player can match it in their bank statement. Nothing else is sent.
        utr: type === "WITHDRAWAL" && t.status === "COMPLETED" && provider === "admin-manual" ? providerReferenceId : null,
      })),
    });
  })
);

// Every balance change, newest first, with the balance right after it.
// Only completed deposits and credits moved the balance; a withdrawal took
// the money when it was requested (a rejected one is paid back by its own
// WITHDRAWAL_REVERSAL row). balanceAfter is worked back from the current
// balance through the newer rows, so the filter never changes it. A game's
// stake and payout are written in one database transaction and share a
// timestamp, so within a timestamp money going out sorts before money in.
const recordsSchema = z.object({
  filter: z.enum(["all", "income", "expense"]).default("all"),
  before: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
router.get(
  "/records",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { filter, before, limit } = recordsSchema.parse(req.query);
    const userId = req.user!.userId;
    const wallet = await prisma.wallet.findUnique({ where: { userId }, select: { balance: true } });
    const balance = wallet?.balance ?? new Prisma.Decimal(0);
    const filterSql =
      filter === "income" ? Prisma.sql`AND delta > 0` : filter === "expense" ? Prisma.sql`AND delta < 0` : Prisma.empty;
    const cursorSql = before
      ? Prisma.sql`AND ("createdAt", rnk, id) < (SELECT "createdAt", rnk, id FROM tx WHERE id = ${before})`
      : Prisma.empty;
    const rows = await prisma.$queryRaw<
      { id: string; type: string; status: string; provider: string | null; amount: Prisma.Decimal; delta: Prisma.Decimal; createdAt: Date; balanceAfter: Prisma.Decimal }[]
    >`
      WITH tx AS (
        SELECT id, type::text AS type, status::text AS status, provider, amount, "createdAt",
          CASE
            WHEN type IN ('DEPOSIT', 'BET_PAYOUT', 'GAME_PAYOUT', 'BONUS', 'BET_REFUND', 'DEPOSIT_BONUS', 'WITHDRAWAL_REVERSAL')
              THEN CASE WHEN status = 'COMPLETED' THEN amount ELSE 0 END
            ELSE -amount
          END AS delta,
          CASE WHEN type IN ('GAME_STAKE', 'BET_STAKE', 'WITHDRAWAL') THEN 0 ELSE 1 END AS rnk
        FROM "Transaction" WHERE "userId" = ${userId}
      ), ordered AS (
        SELECT *, COALESCE(SUM(delta) OVER (ORDER BY "createdAt" DESC, rnk DESC, id DESC ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING), 0) AS later
        FROM tx
      )
      SELECT id, type, status, provider, amount, delta, "createdAt", ${balance}::numeric - later AS "balanceAfter"
      FROM ordered
      WHERE TRUE ${filterSql} ${cursorSql}
      ORDER BY "createdAt" DESC, rnk DESC, id DESC
      LIMIT ${limit}`;
    res.json({
      items: rows.map((r) => ({
        id: r.id,
        type: r.type,
        status: r.status,
        provider: r.provider,
        amount: Number(r.amount),
        change: Number(r.delta),
        balanceAfter: Number(r.balanceAfter),
        createdAt: r.createdAt,
      })),
      hasMore: rows.length === limit,
    });
  })
);

export default router;
