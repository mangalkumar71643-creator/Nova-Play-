import crypto from "crypto";
import { prisma } from "../db/prismaClient";
import { ApiError } from "../middleware/errorHandler";
import { completeDeposit } from "./depositService";
import { integration } from "./integrationSettings";
import { notifyWithdrawalRefund } from "./playerNotificationService";
import { refreshSettingsIfStale } from "./settingsService";
import { BANKS, MAX_UPI_DEPOSIT, MIN_UPI_DEPOSIT, allowedPhones, openToAll, payoutIdFor } from "./upiGateway";

/**
 * SunPay (ttpay.buzz), written against its "Gateway API" page as shared by the
 * owner on 2026-12-09. Its API is not the RupayEx / QO Pay shape, so it has its
 * own service with the same members (gatewayService.ts treats all three alike):
 *
 *   - Every POST is JSON, signed: x-api-key + x-signature = HEX(HMAC-SHA256(exact
 *     body bytes, api_secret)). Pay-ins and payouts have SEPARATE key/secret pairs.
 *   - Pay-in: POST /api/public/v1/payins gives a hosted checkout_url. There is NO
 *     pay-in status endpoint: the only signal that the player paid is SunPay's
 *     webhook (POST to the notify_url we send per order), signed with the pay-in
 *     secret over the raw body. So a deposit is credited ONLY by a webhook whose
 *     signature checks out, for an order we wrote ourselves (PENDING row first),
 *     with status "success", currency INR and exactly the amount we asked for -
 *     once (completeDeposit + the unique index in prisma/seed.ts). Anything that
 *     fails any of those checks credits nothing. A paid order whose webhook never
 *     came is credited by the admin (Manual deposit, after checking SunPay's
 *     dashboard); the admin's "Check" button says so instead of guessing.
 *   - Payout: POST /payouts (bank; UPI is possible too but players save a bank
 *     account), idempotent on our payout_id, GET /payouts/status/{id} to follow it
 *     (x-api-key only). Same claim-before-send rule as the other companies: the
 *     withdrawal row is claimed first and the claim is only given back when SunPay
 *     itself refuses with a known "nothing was created" error. A payout webhook is
 *     never trusted for its content: it only makes us ask GET /payouts/status.
 *   - GET /balance?currency=INR (payout key) shows the merchant balance.
 *
 *   SUNPAY_PAYIN_API_KEY / _SECRET, SUNPAY_PAYOUT_API_KEY / _SECRET
 *       credentials (ones saved in the admin panel win)
 *   SUNPAY_BASE_URL   only so tests can point it at a stand-in server
 */
const PROVIDER = "sunpay";
const L = "SunPay";
const base = () => `${(process.env.SUNPAY_BASE_URL || "https://ttpay.buzz").replace(/\/+$/, "")}/api/public/v1`;
const CALL_TIMEOUT_MS = 8000;
const ORDER_LIFETIME_MS = 24 * 3600 * 1000;

const payinKey = () => integration("sunpayPayinKey");
const payinSecret = () => integration("sunpayPayinSecret");
const payoutKey = () => integration("sunpayPayoutKey");
const payoutSecret = () => integration("sunpayPayoutSecret");
const canDeposit = () => Boolean(payinKey() && payinSecret());
const canPayout = () => Boolean(payoutKey() && payoutSecret());

type Json = Record<string, unknown>;
const sign = (secret: string, raw: string) => crypto.createHmac("sha256", secret).update(raw).digest("hex");
const lower = (v: unknown) => String(v ?? "").trim().toLowerCase();
const paise = (v: unknown) => Math.round(Number(v) * 100);
const message = (json: Json) => String(json.error ?? json.message ?? json.code ?? "no message").slice(0, 300);
const asObject = (v: unknown): Json => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Json) : {});

/** Whether `given` is the signature of `raw` under `secret` (constant-time). */
function signedWith(secret: string, raw: string, given: string): boolean {
  if (!secret || !given) return false;
  const expected = Buffer.from(sign(secret, raw));
  const got = Buffer.from(given.trim().toLowerCase());
  return expected.length === got.length && crypto.timingSafeEqual(expected, got);
}

/**
 * One call to SunPay. POSTs carry the signed JSON body; GETs only the key (as the
 * docs' cURL examples). Credentials are never logged and redirects are refused so
 * they can't be re-sent to another host.
 */
async function call(kind: "payin" | "payout", method: "GET" | "POST", path: string, body?: Json, timeoutMs = CALL_TIMEOUT_MS): Promise<{ ok: boolean; httpStatus: number; json: Json }> {
  const key = kind === "payin" ? payinKey() : payoutKey();
  const secret = kind === "payin" ? payinSecret() : payoutSecret();
  if (!key || !secret) throw new ApiError(503, `${L} is not set up yet.`);
  const raw = method === "POST" ? JSON.stringify(body ?? {}) : undefined;
  let res: Response;
  try {
    res = await fetch(`${base()}${path}`, {
      method,
      headers: { Accept: "application/json", "x-api-key": key, ...(raw !== undefined ? { "content-type": "application/json", "x-signature": sign(secret, raw) } : {}) },
      body: raw,
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    console.error(`[${PROVIDER}] ${method} ${path} failed:`, (err as Error).message);
    throw new ApiError(502, "Could not reach the payment service. Please try again.");
  }
  const json = asObject(await res.json().catch(() => null));
  if (!res.ok) console.error(`[${PROVIDER}] ${method} ${path} -> ${res.status}: ${message(json)}`);
  return { ok: res.ok, httpStatus: res.status, json };
}

function checkoutUrl(json: Json): string | null {
  for (const k of ["checkout_url", "payment_url", "redirect_url"]) {
    const v = json[k];
    if (typeof v === "string" && /^https:\/\//i.test(v)) return v;
  }
  return null;
}

// --- Deposits ---

async function upiDepositStatus(userId: string) {
  const info = { gateway: PROVIDER, gatewayName: L, testMode: false };
  if (!canDeposit()) return { ...info, enabled: false, reason: "UPI payments are not set up yet." };
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { phone: true } });
  // Real money: the same pilot-phone rule as the other companies.
  const listed = allowedPhones().map((p) => `+91${p}`);
  if (!openToAll() && !listed.includes(user.phone ?? "")) {
    const last4 = (user.phone ?? "").replace(/\D/g, "").slice(-4);
    return { ...info, enabled: false, reason: `UPI deposits are not open yet${last4 ? ` for this number (…${last4})` : ""}.` };
  }
  return { ...info, enabled: true, reason: null, min: MIN_UPI_DEPOSIT, max: MAX_UPI_DEPOSIT, currency: "inr" };
}

async function createUpiCheckout(userId: string, amount: number, returnBase: string) {
  const status = await upiDepositStatus(userId);
  if (!status.enabled) throw new ApiError(403, status.reason ?? "UPI payments are not available.");
  if (amount < MIN_UPI_DEPOSIT || amount > MAX_UPI_DEPOSIT) throw new ApiError(400, `Deposit must be between ₹${MIN_UPI_DEPOSIT} and ₹${MAX_UPI_DEPOSIT}.`);
  // Our own unique, unguessable id; the order row exists before the payment page does.
  const orderId = `NP${Date.now().toString(36)}${crypto.randomBytes(5).toString("hex")}`.toUpperCase();
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { phone: true } });
  await prisma.transaction.create({ data: { userId, type: "DEPOSIT", amount, status: "PENDING", provider: PROVIDER, providerReferenceId: orderId } });
  const { ok, json } = await call("payin", "POST", "/payins", {
    order_id: orderId,
    amount,
    currency: "INR",
    method: "upi",
    customer_phone: (user.phone ?? "").replace(/\D/g, "").slice(-10) || undefined,
    notify_url: `${returnBase}/wallet/sunpay/webhook`,
    metadata: { app: "NovaPlay" },
  });
  const url = ok ? checkoutUrl(json) : null;
  if (!url) {
    await prisma.transaction.updateMany({ where: { provider: PROVIDER, providerReferenceId: orderId, type: "DEPOSIT", status: "PENDING" }, data: { status: "FAILED" } });
    throw new ApiError(502, ok ? "The payment service did not return a payment page." : `Payment service error: ${message(json)}`);
  }
  return { sessionId: orderId, url, gateway: PROVIDER };
}

/**
 * SunPay's webhook (POST /wallet/sunpay/webhook). `raw` is the exact body and
 * `signature` the x-signature header. Nothing is read from the body until the
 * signature matches one of our two secrets; the pay-in secret only ever leads
 * to deposit handling, the payout secret only to a payout re-check.
 */
async function handleWebhook(raw: string, signature: string): Promise<{ status: number; body: string }> {
  if (!raw) return { status: 400, body: "empty body" };
  const asPayin = signedWith(payinSecret(), raw, signature);
  const asPayout = !asPayin && signedWith(payoutSecret(), raw, signature);
  if (!asPayin && !asPayout) {
    console.error(`[${PROVIDER}] webhook with a bad signature refused`);
    return { status: 401, body: "bad signature" };
  }
  let evt: Json;
  try {
    evt = asObject(JSON.parse(raw));
  } catch {
    return { status: 400, body: "bad json" };
  }
  try {
    if (asPayin) await creditFromWebhook(evt);
    else await payoutFromWebhook(evt);
  } catch (err) {
    // 500: SunPay retries the same event, which is safe (credits are once-only).
    console.error(`[${PROVIDER}] webhook could not be handled:`, (err as Error).message);
    return { status: 500, body: "retry" };
  }
  return { status: 200, body: "ok" };
}

async function creditFromWebhook(evt: Json) {
  const orderId = typeof evt.order_id === "string" ? evt.order_id : "";
  if (!orderId || orderId.length > 64) return;
  const tx = await prisma.transaction.findFirst({ where: { provider: PROVIDER, type: "DEPOSIT", providerReferenceId: orderId } });
  if (!tx) {
    console.error(`[${PROVIDER}] signed webhook for an order we don't have: ${orderId}`);
    return;
  }
  const state = lower(evt.status);
  if (state === "success") {
    const amount = Number(tx.amount);
    if (paise(evt.amount) !== Math.round(amount * 100) || (evt.currency != null && String(evt.currency).toUpperCase() !== "INR")) {
      console.error(`[${PROVIDER}] mismatch on ${orderId}: paid ${String(evt.amount)} ${String(evt.currency)} vs ${amount} INR; not credited`);
      return;
    }
    if (tx.reversedAt) return;
    const utr = typeof evt.utr === "string" && evt.utr.trim() ? evt.utr.trim().slice(0, 64) : null;
    // allowOld: the signature proves SunPay itself says it was paid, so a late payment still counts.
    await completeDeposit(tx.userId, amount, PROVIDER, orderId, tx.id, { allowOld: true, paymentUtr: utr });
  } else if (state === "failed" || state === "expired") {
    await prisma.transaction.updateMany({ where: { id: tx.id, status: "PENDING" }, data: { status: "FAILED" } });
  }
}

async function payoutFromWebhook(evt: Json) {
  const payoutId = typeof evt.payout_id === "string" ? evt.payout_id : "";
  if (!payoutId || payoutId.length > 64) return;
  const tx = await prisma.transaction.findFirst({ where: { provider: PROVIDER, type: "WITHDRAWAL", providerReferenceId: payoutId }, select: { id: true } });
  // The content of a payout webhook is not acted on: SunPay is asked what the payout's state is.
  if (tx) await syncPayout(tx.id);
}

/** There is no status call to make for a deposit: the player's own confirm only reports what the webhook has already done. */
async function confirmUpiDeposits(userId: string, sessionId?: string) {
  const rows = await prisma.transaction.findMany({
    where: { userId, type: "DEPOSIT", provider: PROVIDER, ...(sessionId ? { providerReferenceId: sessionId } : { status: { in: ["PENDING" as const, "COMPLETED" as const] }, createdAt: { gte: new Date(Date.now() - 3600_000) } }) },
    orderBy: { createdAt: "desc" },
    take: sessionId ? 1 : 5,
  });
  return {
    results: rows.map((tx) => ({
      status: tx.status === "COMPLETED" ? ("COMPLETED" as const) : tx.status === "FAILED" ? ("FAILED" as const) : ("PENDING" as const),
      amount: Number(tx.amount),
      bonus: 0,
      alreadyCredited: tx.status === "COMPLETED",
    })),
  };
}

async function settleRecentDeposit(_userId: string) {
  /* nothing to ask SunPay: the webhook credits */
}

async function handleReturn(_orderId: string | undefined) {
  return { status: null };
}

async function peekDeposit(_tx: { providerReferenceId: string | null; amount: unknown; createdAt: Date }) {
  return { answered: false, state: null as string | null, matches: false, paidAmount: null as number | null, utr: null as string | null };
}

async function adminRecheckDeposit(depositId: string) {
  const tx = await prisma.transaction.findUniqueOrThrow({ where: { id: depositId } });
  if (tx.type !== "DEPOSIT" || tx.provider !== PROVIDER || !tx.providerReferenceId) throw new ApiError(400, `Only ${L} deposits can be checked here.`);
  const live = { answered: false, notFound: false, state: null as string | null, amount: null as number | null, utr: null as string | null, message: `${L} has no pay-in status check.` };
  const note = tx.reversedAt
    ? "This deposit was reversed by the admin, so it is never credited."
    : tx.status === "COMPLETED"
      ? "Already credited to the player."
      : `${L} has no status check for a pay-in: it tells us by webhook the moment the player pays. This one has not arrived. Look the order up in SunPay's merchant panel (order ${tx.providerReferenceId}); if it shows Success for this amount, credit it with Manual deposit using its UTR.`;
  return { status: tx.status, paymentUtr: tx.paymentUtr, live, note, provider: PROVIDER };
}

// --- Payouts (admin only) ---

/** SunPay's own refusals that mean no payout was created: the claim may go back. */
const NOTHING_CREATED = new Set(["invalid_body", "insufficient_balance", "below_min_withdrawal", "missing_api_key", "invalid_api_key", "invalid_signature", "merchant_inactive", "payout_disabled"]);
const refusalCode = (json: Json) => lower(json.error ?? json.code);

async function sendPayout(withdrawalId: string, expectedAccount: string) {
  if (!canPayout()) throw new ApiError(503, `${L} payouts are not set up yet (no payout key / secret).`);
  const tx = await prisma.transaction.findUniqueOrThrow({
    where: { id: withdrawalId },
    include: { user: { select: { payoutAccountHolderName: true, payoutAccountNumber: true, payoutIfsc: true } } },
  });
  if (tx.type !== "WITHDRAWAL") throw new ApiError(400, "Not a withdrawal.");
  const { payoutAccountHolderName: holder, payoutAccountNumber: account, payoutIfsc: ifsc } = tx.user;
  if (!holder || !account || !ifsc) throw new ApiError(400, "The player has no bank account saved.");
  if (account !== expectedAccount) throw new ApiError(409, "The player's bank account changed since this page was loaded. Refresh and check it again.");
  const amount = Math.round((Number(tx.amount) - Number(tx.fee ?? 0)) * 100) / 100;
  if (amount < 1) throw new ApiError(400, "Nothing left to pay out after the fee.");

  const payoutId = payoutIdFor(tx.id);
  const claimed = await prisma.transaction.updateMany({
    where: { id: tx.id, type: "WITHDRAWAL", status: "PENDING", provider: null },
    data: { provider: PROVIDER, providerReferenceId: payoutId, sentAt: new Date() },
  });
  if (claimed.count === 0) throw new ApiError(400, "This withdrawal is not pending, or is already being processed.");

  let sent: Awaited<ReturnType<typeof call>>;
  try {
    sent = await call("payout", "POST", "/payouts", {
      payout_id: payoutId,
      amount,
      currency: "INR",
      method: "bank",
      beneficiary_name: holder,
      beneficiary_account: account,
      ifsc,
      bank_name: BANKS[ifsc.slice(0, 4).toUpperCase()] ?? ifsc.slice(0, 4).toUpperCase(),
    });
  } catch (err) {
    // No answer: SunPay may or may not have it (it is idempotent on payout_id), so the claim stays.
    throw new ApiError(502, `${(err as Error).message} The withdrawal stays with ${L} — press "Check ${L} status" in a few minutes, or settle it by hand after checking ${L}'s dashboard.`);
  }
  if (!sent.ok) {
    if (sent.httpStatus < 500 && NOTHING_CREATED.has(refusalCode(sent.json))) {
      await prisma.transaction.updateMany({ where: { id: tx.id, status: "PENDING", provider: PROVIDER, providerReferenceId: payoutId }, data: { provider: null, providerReferenceId: null, sentAt: null } });
      const why = refusalCode(sent.json) === "insufficient_balance" ? "its balance is too low for this payout (top it up in SunPay's panel)" : message(sent.json);
      throw new ApiError(502, `${L} refused the payout: ${why}`);
    }
    throw new ApiError(502, `${L} answered: ${message(sent.json)}. The withdrawal stays with ${L} — check its dashboard, then press "Check ${L} status" or settle it by hand.`);
  }
  const fee = sent.json.fee != null && Number.isFinite(Number(sent.json.fee)) ? Number(sent.json.fee) : undefined;
  if (fee !== undefined) await prisma.transaction.update({ where: { id: tx.id }, data: { providerFee: fee } });
  return syncPayout(tx.id);
}

/** success -> paid; failed -> refunded to the player; anything else waits (for SunPay, or the admin's hand settlement). */
async function syncPayout(withdrawalId: string, timeoutMs = CALL_TIMEOUT_MS) {
  const tx = await prisma.transaction.findUniqueOrThrow({ where: { id: withdrawalId } });
  if (tx.type !== "WITHDRAWAL" || tx.provider !== PROVIDER || !tx.providerReferenceId) throw new ApiError(400, `This withdrawal was not sent with ${L}.`);
  if (tx.status !== "PENDING") return { status: tx.status, rupayexStatus: null };
  const { ok, json } = await call("payout", "GET", `/payouts/status/${encodeURIComponent(tx.providerReferenceId)}`, undefined, timeoutMs);
  // Only an answer about this very payout is acted on.
  if (!ok || (json.payout_id != null && String(json.payout_id) !== tx.providerReferenceId)) {
    return { status: "PENDING", rupayexStatus: null, note: ok ? `${L}'s answer did not name this payout.` : message(json) };
  }
  const state = lower(json.status);
  const net = json.net_amount != null && Number.isFinite(Number(json.net_amount)) ? Number(json.net_amount) : null;
  // The fee is what was taken from the amount sent (it comes back as amount - net_amount).
  const fee = net !== null && json.amount != null ? Math.max(0, Math.round((Number(json.amount) - net) * 100) / 100) : undefined;
  if (state === "success") {
    await prisma.transaction.updateMany({ where: { id: tx.id, status: "PENDING", provider: PROVIDER }, data: { status: "COMPLETED", ...(fee !== undefined ? { providerFee: fee } : {}) } });
  } else if (state === "failed") {
    if (await refundClaimed(tx.id)) {
      await notifyWithdrawalRefund(tx.userId, Number(tx.amount)).catch((err) => console.error(`[${PROVIDER}] refund message failed:`, (err as Error).message));
    }
  }
  const now = await prisma.transaction.findUniqueOrThrow({ where: { id: tx.id }, select: { status: true } });
  return { status: now.status, rupayexStatus: state ? state.toUpperCase() : null, fee: fee ?? null, net };
}

const PAYOUT_CHECK_GAP_MS = 30_000;
const PLAYER_CHECK_MS = 3000;
const payoutChecks = new Map<string, number>();
async function settleMyPayouts(userId: string) {
  if (!canPayout()) return;
  const open = await prisma.transaction.findMany({ where: { userId, type: "WITHDRAWAL", status: "PENDING", provider: PROVIDER }, orderBy: { sentAt: "desc" }, take: 3, select: { id: true } });
  const due = open.filter(({ id }) => Date.now() - (payoutChecks.get(id) ?? 0) >= PAYOUT_CHECK_GAP_MS);
  if (payoutChecks.size > 5000) payoutChecks.clear();
  for (const { id } of due) payoutChecks.set(id, Date.now());
  const results = await Promise.allSettled(due.map(({ id }) => syncPayout(id, PLAYER_CHECK_MS)));
  for (const r of results) if (r.status === "rejected") console.error(`[${PROVIDER}] payout check failed:`, (r.reason as Error)?.message);
}

/** FAILED + the amount back in the player's wallet, once, for a withdrawal SunPay holds. */
async function refundClaimed(withdrawalId: string) {
  return prisma.$transaction(async (db) => {
    const failed = await db.transaction.updateMany({ where: { id: withdrawalId, type: "WITHDRAWAL", status: "PENDING", provider: PROVIDER }, data: { status: "FAILED" } });
    if (failed.count === 0) return false;
    const tx = await db.transaction.findUniqueOrThrow({ where: { id: withdrawalId } });
    await db.wallet.update({ where: { userId: tx.userId }, data: { balance: { increment: tx.amount } } });
    await db.transaction.create({ data: { userId: tx.userId, type: "WITHDRAWAL_REVERSAL", amount: tx.amount, status: "COMPLETED" } });
    return true;
  });
}

async function settlePayoutByHand(withdrawalId: string, outcome: "paid" | "refund") {
  if (outcome === "refund") {
    if (!(await refundClaimed(withdrawalId))) throw new ApiError(400, `This withdrawal is not waiting on ${L}.`);
  } else {
    const done = await prisma.transaction.updateMany({ where: { id: withdrawalId, type: "WITHDRAWAL", status: "PENDING", provider: PROVIDER }, data: { status: "COMPLETED" } });
    if (done.count === 0) throw new ApiError(400, `This withdrawal is not waiting on ${L}.`);
  }
  return prisma.transaction.findUniqueOrThrow({ where: { id: withdrawalId } });
}

async function walletBalance() {
  if (!canPayout()) return { configured: false, balance: null };
  try {
    const { ok, json } = await call("payout", "GET", "/balance?currency=INR");
    return { configured: true, balance: ok && json.balance != null ? Number(json.balance) : null, error: ok ? null : message(json) };
  } catch (err) {
    return { configured: true, balance: null, error: (err as Error).message };
  }
}

/** Open payouts re-checked; deposits unpaid after a day are closed (a late signed webhook still credits them). */
let lastSweepAt = 0;
const SWEEP_BUDGET_MS = 20_000;
async function sweep(force = false) {
  if (!force && Date.now() - lastSweepAt < 60_000) return;
  lastSweepAt = Date.now();
  await refreshSettingsIfStale();
  await prisma.transaction.updateMany({
    where: { provider: PROVIDER, type: "DEPOSIT", status: "PENDING", reversedAt: null, createdAt: { lt: new Date(Date.now() - ORDER_LIFETIME_MS) } },
    data: { status: "FAILED" },
  });
  if (!canPayout()) return;
  const startedAt = Date.now();
  const payouts = await prisma.transaction.findMany({ where: { type: "WITHDRAWAL", status: "PENDING", provider: PROVIDER }, orderBy: { sentAt: "desc" }, take: 20 });
  for (const tx of payouts) {
    if (Date.now() - startedAt > SWEEP_BUDGET_MS) break;
    try {
      await syncPayout(tx.id);
    } catch (err) {
      console.error(`[${PROVIDER}] sweep could not check payout ${tx.providerReferenceId}:`, (err as Error).message);
      if (err instanceof ApiError && err.status === 502) break;
    }
  }
}

const gateway = {
  PROVIDER,
  label: L,
  upiDepositStatus,
  createUpiCheckout,
  confirmUpiDeposits,
  settleRecentDeposit,
  handleReturn,
  peekDeposit,
  adminRecheckDeposit,
  sendPayout,
  syncPayout,
  settleMyPayouts,
  settlePayoutByHand,
  walletBalance,
  sweep,
  hasToken: () => canDeposit() || canPayout(),
  canDeposit,
  canPayout,
  credentialFields: [
    { field: "sunpayPayinKey", label: "Pay-in API key" },
    { field: "sunpayPayinSecret", label: "Pay-in API secret" },
    { field: "sunpayPayoutKey", label: "Payout API key" },
    { field: "sunpayPayoutSecret", label: "Payout API secret" },
  ],
  handleWebhook,
};

export default gateway;
