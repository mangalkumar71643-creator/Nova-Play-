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
/** SunPay's separate "Webhook secret" (signs every callback to the notify URL). Optional: the pay-in / payout secrets are tried first. */
const webhookSecret = () => integration("sunpayWebhookSecret");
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
 * signature matches one of our secrets; the pay-in secret only ever leads
 * to deposit handling, the payout secret only to a payout re-check, and the
 * webhook secret (if saved) to whichever of the two the body is.
 *
 * A webhook that passes is SAVED (SunpayWebhook) before anything is done with
 * it, then acted on; if acting fails the row stays and is retried (here when
 * SunPay re-sends it, and by the sweep), so a signed "paid" can't be lost. The
 * same body twice (SunPay re-sends) is handled once.
 */
async function handleWebhook(raw: string, signature: string): Promise<{ status: number; body: string }> {
  if (!raw) return { status: 400, body: "empty body" };
  const byPayin = signedWith(payinSecret(), raw, signature);
  const byPayout = !byPayin && signedWith(payoutSecret(), raw, signature);
  const byHook = !byPayin && !byPayout && signedWith(webhookSecret(), raw, signature);
  if (!byPayin && !byPayout && !byHook) {
    await noteBadSignature(raw);
    return { status: 401, body: "bad signature" };
  }
  let evt: Json;
  try {
    evt = asObject(JSON.parse(raw));
  } catch {
    return { status: 400, body: "bad json" };
  }
  // Signed by the pay-in / payout secret: that decides the kind. Signed by the webhook secret: the body does (a payout id and no order id = payout).
  const asPayin = byPayin || (byHook && !(evt.payout_id != null && evt.order_id == null));
  // Part of the hash: which secret signed it, so a body replayed under the other secret never hides the real one.
  const rawHash = crypto.createHash("sha256").update(`${asPayin ? "payin" : "payout"}|${raw}`).digest("hex");
  let row = await prisma.sunpayWebhook.findUnique({ where: { rawHash } });
  if (row && row.result !== "received" && row.result !== "error") return { status: 200, body: "ok" };
  if (!row) {
    const key = asPayin ? evt.order_id : evt.payout_id;
    const amount = Number(evt.amount);
    try {
      row = await prisma.sunpayWebhook.create({
        data: {
          kind: asPayin ? "payin" : "payout",
          eventKey: typeof key === "string" ? key.slice(0, 80) : null,
          status: typeof evt.status === "string" ? evt.status.slice(0, 30) : null,
          amount: Number.isFinite(amount) && amount >= 0 && amount < 1e9 ? amount : null,
          currency: typeof evt.currency === "string" ? evt.currency.slice(0, 8) : null,
          utr: typeof evt.utr === "string" && evt.utr.trim() ? evt.utr.trim().slice(0, 64) : null,
          raw: raw.slice(0, 8000),
          rawHash,
        },
      });
    } catch {
      // The same body arrived at the same moment: the other request has it.
      row = await prisma.sunpayWebhook.findUnique({ where: { rawHash } });
      if (!row) return { status: 500, body: "retry" };
    }
  }
  try {
    await processWebhook(row.id);
  } catch {
    // 500: SunPay re-sends the same event, which is safe (credits are once-only), and the sweep retries it too.
    return { status: 500, body: "retry" };
  }
  return { status: 200, body: "ok" };
}

let lastBadSignatureSaved = 0;
let lastBadSignatureAlert = 0;
/** A webhook that failed the signature check: shown on the admin page (one a minute at most) and the admin told (one an hour at most). */
async function noteBadSignature(raw: string) {
  console.error(`[${PROVIDER}] webhook with a bad signature refused`);
  const now = Date.now();
  if (now - lastBadSignatureSaved > 60_000) {
    lastBadSignatureSaved = now;
    await prisma.sunpayWebhook
      .create({ data: { kind: "unsigned", raw: raw.slice(0, 2000), rawHash: crypto.createHash("sha256").update(`${raw}|${now}`).digest("hex"), result: "bad_signature", note: "The signature did not match any secret saved here (pay-in, payout or webhook). If this was SunPay's own webhook, one of the secrets is wrong or the Webhook secret is missing." } })
      .catch(() => {});
  }
  if (now - lastBadSignatureAlert > 3600_000) {
    lastBadSignatureAlert = now;
    await tellAdmin("⚠️ SunPay webhook refused", "A SunPay webhook failed the signature check, so nothing was credited. If a player paid, check the pay-in secret (Payment Gateways → SunPay → Check keys).", "sunpay-badsig");
  }
}

/** A phone alert to the admin; never throws. (Loaded lazily: adminAlertService imports the gateways.) */
async function tellAdmin(title: string, body: string, tag: string) {
  try {
    const { alertAdmins } = await import("./adminAlertService");
    await alertAdmins({ title, body, tag, page: "sunpay" });
  } catch (err) {
    console.error(`[${PROVIDER}] admin alert failed:`, (err as Error).message);
  }
}

type Outcome = { result: string; note: string };

/** Acts on one saved webhook (new, or a retry), and records what came of it. Throws only when it should be retried. */
async function processWebhook(id: string) {
  const row = await prisma.sunpayWebhook.findUniqueOrThrow({ where: { id } });
  let evt: Json = {};
  try {
    evt = asObject(JSON.parse(row.raw));
  } catch {
    /* kept as saved */
  }
  try {
    const out = row.kind === "payin" ? await creditFromWebhook(evt) : await payoutFromWebhook(evt);
    await prisma.sunpayWebhook.update({ where: { id }, data: { result: out.result, note: out.note, processedAt: new Date(), attempts: { increment: 1 } } });
    if (out.result === "mismatch" || out.result === "unknown_order") {
      await tellAdmin(`⚠️ SunPay payment needs a look: ${row.eventKey ?? ""}`, out.note, `sunpay-${out.result}-${row.eventKey ?? row.id}`);
    }
  } catch (err) {
    const attempts = row.attempts + 1;
    await prisma.sunpayWebhook.update({ where: { id }, data: { result: "error", note: (err as Error).message.slice(0, 300), attempts } });
    console.error(`[${PROVIDER}] webhook ${row.eventKey} could not be handled (attempt ${attempts}):`, (err as Error).message);
    if (attempts === 3) await tellAdmin("⚠️ SunPay payment not credited yet", `Order ${row.eventKey ?? ""}: SunPay says it was paid but crediting failed ${attempts} times (${(err as Error).message.slice(0, 80)}). Open SunPay Payments.`, `sunpay-error-${row.id}`);
    throw err;
  }
}

async function creditFromWebhook(evt: Json): Promise<Outcome> {
  const orderId = typeof evt.order_id === "string" ? evt.order_id : "";
  if (!orderId || orderId.length > 64) return { result: "unknown_order", note: "The webhook has no usable order id." };
  const tx = await prisma.transaction.findFirst({ where: { provider: PROVIDER, type: "DEPOSIT", providerReferenceId: orderId } });
  if (!tx) return { result: "unknown_order", note: `SunPay says order ${orderId} (${String(evt.status)}, ${String(evt.amount)} ${String(evt.currency ?? "")}), but we have no such order. Nothing credited; check SunPay's panel.` };
  const state = lower(evt.status);
  if (state === "success") {
    const amount = Number(tx.amount);
    if (paise(evt.amount) !== Math.round(amount * 100) || (evt.currency != null && String(evt.currency).toUpperCase() !== "INR")) {
      console.error(`[${PROVIDER}] mismatch on ${orderId}: paid ${String(evt.amount)} ${String(evt.currency)} vs ${amount} INR; not credited`);
      return { result: "mismatch", note: `SunPay says ₹${String(evt.amount)} ${String(evt.currency ?? "INR")} was paid, but the order was ₹${amount}. Not credited: check SunPay's panel, then press Credit to add what was really paid.` };
    }
    if (tx.reversedAt) return { result: "reversed", note: "The admin reversed this deposit, so it is never credited." };
    if (tx.status === "COMPLETED") return { result: "already_credited", note: "Already credited." };
    const utr = typeof evt.utr === "string" && evt.utr.trim() ? evt.utr.trim().slice(0, 64) : null;
    // allowOld: the signature proves SunPay itself says it was paid, so a late payment still counts.
    const done = await completeDeposit(tx.userId, amount, PROVIDER, orderId, tx.id, { allowOld: true, paymentUtr: utr });
    if (done.refused) return { result: "reversed", note: "Not credited: it was reversed, or its UTR was already credited by hand." };
    return done.alreadyCompleted ? { result: "already_credited", note: "Already credited." } : { result: "credited", note: `Credited ₹${amount}${done.bonus ? ` (+₹${done.bonus} bonus)` : ""}.` };
  }
  if (state === "failed" || state === "expired") {
    await prisma.transaction.updateMany({ where: { id: tx.id, status: "PENDING" }, data: { status: "FAILED" } });
    return { result: "closed", note: `SunPay says ${state}: the order was closed (a later "success" would still credit it).` };
  }
  return { result: "pending", note: `SunPay says ${state || "no status"}: not paid yet.` };
}

async function payoutFromWebhook(evt: Json): Promise<Outcome> {
  const payoutId = typeof evt.payout_id === "string" ? evt.payout_id : "";
  if (!payoutId || payoutId.length > 64) return { result: "unknown_order", note: "The webhook has no usable payout id." };
  const tx = await prisma.transaction.findFirst({ where: { provider: PROVIDER, type: "WITHDRAWAL", providerReferenceId: payoutId }, select: { id: true } });
  if (!tx) return { result: "unknown_order", note: `SunPay mentions payout ${payoutId}, which we have not sent.` };
  // The content of a payout webhook is not acted on: SunPay is asked what the payout's state is.
  const r = await syncPayout(tx.id);
  return { result: "rechecked", note: `Asked SunPay: ${r.rupayexStatus ?? "no clear answer"}; withdrawal is ${r.status}.` };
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

/** The newest saved webhook that says this order was paid (the only evidence SunPay gives). */
const paidWebhookOf = (orderId: string) =>
  prisma.sunpayWebhook.findFirst({ where: { kind: "payin", eventKey: orderId, status: { equals: "success", mode: "insensitive" } }, orderBy: { receivedAt: "desc" } });

/** For the support bot (read-only): has a signed webhook said this order was paid? That is what "SunPay shows it paid" means here. */
async function peekDeposit(tx: { providerReferenceId: string | null; amount: unknown; createdAt: Date }) {
  const none = { answered: false, state: null as string | null, matches: false, paidAmount: null as number | null, utr: null as string | null };
  if (!tx.providerReferenceId) return none;
  const w = await paidWebhookOf(tx.providerReferenceId);
  if (!w) return none;
  return {
    answered: true,
    state: "SUCCESS" as string | null,
    matches: w.amount !== null && paise(w.amount) === Math.round(Number(tx.amount) * 100) && (!w.currency || w.currency.toUpperCase() === "INR"),
    paidAmount: w.amount !== null ? Number(w.amount) : null,
    utr: w.utr,
  };
}

async function adminRecheckDeposit(depositId: string) {
  const tx = await prisma.transaction.findUniqueOrThrow({ where: { id: depositId } });
  if (tx.type !== "DEPOSIT" || tx.provider !== PROVIDER || !tx.providerReferenceId) throw new ApiError(400, `Only ${L} deposits can be checked here.`);
  // A saved "paid" webhook that was not acted on (or failed) is acted on again now.
  const saved = await paidWebhookOf(tx.providerReferenceId);
  if (saved && tx.status !== "COMPLETED" && !tx.reversedAt && (saved.result === "error" || saved.result === "received")) {
    await processWebhook(saved.id).catch(() => {});
  }
  const now = await prisma.transaction.findUniqueOrThrow({ where: { id: tx.id }, select: { status: true, paymentUtr: true, reversedAt: true } });
  const after = saved ? await prisma.sunpayWebhook.findUniqueOrThrow({ where: { id: saved.id } }) : null;
  const live = { answered: false, notFound: false, state: after ? "SUCCESS" : null, amount: after?.amount != null ? Number(after.amount) : null, utr: after?.utr ?? null, message: `${L} has no pay-in status check.` };
  let note: string;
  if (now.reversedAt) note = "This deposit was reversed by the admin, so it is never credited.";
  else if (now.status === "COMPLETED") note = "Already credited to the player.";
  else if (after) note = `SunPay's webhook for this order arrived (${after.result}): ${after.note ?? ""} See SunPay Payments.`;
  else note = `${L} has no status check for a pay-in: it tells us by webhook the moment the player pays, and none has arrived for this order. Look it up in SunPay's merchant panel (order ${tx.providerReferenceId}); if it shows Success for this amount, credit it from SunPay Payments or with Manual deposit using its UTR.`;
  return { status: now.status, paymentUtr: now.paymentUtr, live, note, provider: PROVIDER };
}

/**
 * The admin's one-click credit for a webhook SunPay signed as paid but whose amount (or currency) did not match the order. The
 * admin has looked at SunPay's panel; what is credited is the amount SunPay itself reported, once.
 */
async function creditSavedWebhook(webhookId: string) {
  const w = await prisma.sunpayWebhook.findUniqueOrThrow({ where: { id: webhookId } });
  if (w.kind !== "payin" || w.result !== "mismatch" || lower(w.status) !== "success" || !w.eventKey) throw new ApiError(400, "Only a paid webhook whose amount did not match can be credited here.");
  if (w.creditedByAdminAt) throw new ApiError(409, "Already credited.");
  if (w.currency && w.currency.toUpperCase() !== "INR") throw new ApiError(400, `SunPay reported ${w.currency}, not INR: credit it by hand after checking the panel.`);
  const paid = w.amount !== null ? Number(w.amount) : 0;
  if (!(paid >= 1) || paid > MAX_UPI_DEPOSIT * 2) throw new ApiError(400, `The reported amount (₹${paid}) is outside what can be credited here.`);
  const tx = await prisma.transaction.findFirst({ where: { provider: PROVIDER, type: "DEPOSIT", providerReferenceId: w.eventKey } });
  if (!tx) throw new ApiError(404, "No such order.");
  if (tx.reversedAt) throw new ApiError(400, "This deposit was reversed, so it is never credited.");
  if (tx.status === "COMPLETED") throw new ApiError(409, "This order was already credited.");
  // The order row takes the amount that was really paid, then is credited like any other (once; the bonus rules apply).
  await prisma.transaction.updateMany({ where: { id: tx.id, status: { in: ["PENDING", "FAILED"] }, reversedAt: null }, data: { amount: paid } });
  const done = await completeDeposit(tx.userId, paid, PROVIDER, w.eventKey, tx.id, { allowOld: true, paymentUtr: w.utr });
  if (done.refused) throw new ApiError(409, "Not credited: it was reversed, or its UTR was already credited by hand.");
  await prisma.sunpayWebhook.update({ where: { id: w.id }, data: { result: "credited", creditedByAdminAt: new Date(), note: `Credited ₹${paid} by the admin (SunPay reported ₹${paid}; the order was ₹${Number(tx.amount)}).` } });
  return { credited: paid, bonus: done.bonus };
}

/** What the admin's "SunPay Payments" page lists: the webhooks, those needing a look first. */
async function listWebhooks(opts: { filter: "attention" | "all"; q?: string }) {
  const stale = new Date(Date.now() - 2 * 60_000);
  const where = {
    ...(opts.filter === "attention" ? { OR: [{ result: { in: ["mismatch", "unknown_order", "error", "bad_signature"] } }, { result: "received", receivedAt: { lt: stale } }] } : {}),
    ...(opts.q ? { OR: [{ eventKey: { contains: opts.q, mode: "insensitive" as const } }, { utr: { contains: opts.q, mode: "insensitive" as const } }] } : {}),
  };
  const rows = await prisma.sunpayWebhook.findMany({ where, orderBy: { receivedAt: "desc" }, take: 100 });
  const orders = await prisma.transaction.findMany({
    where: { provider: PROVIDER, providerReferenceId: { in: rows.map((r) => r.eventKey).filter((k): k is string => !!k) } },
    select: { providerReferenceId: true, type: true, amount: true, status: true, user: { select: { uid: true, phone: true } } },
  });
  const byKey = new Map(orders.map((o) => [`${o.type}:${o.providerReferenceId}`, o]));
  return rows.map((r) => {
    const o = r.eventKey ? byKey.get(`${r.kind === "payin" ? "DEPOSIT" : "WITHDRAWAL"}:${r.eventKey}`) : undefined;
    return {
      id: r.id,
      receivedAt: r.receivedAt,
      kind: r.kind,
      eventKey: r.eventKey,
      status: r.status,
      amount: r.amount !== null ? Number(r.amount) : null,
      currency: r.currency,
      utr: r.utr,
      result: r.result,
      note: r.note,
      attempts: r.attempts,
      orderAmount: o ? Number(o.amount) : null,
      orderStatus: o?.status ?? null,
      uid: o?.user.uid ?? null,
      phone: o?.user.phone ?? null,
      canCredit: r.kind === "payin" && r.result === "mismatch" && !r.creditedByAdminAt && lower(r.status) === "success",
      raw: r.raw.slice(0, 600),
    };
  });
}

/**
 * Tells the admin whether the saved keys are right, without making a payment or an order: a request with a deliberately incomplete
 * body is sent signed correctly (SunPay answers 400 invalid_body when the key and signature pass) and, as a control, signed
 * wrongly (SunPay must then answer 401 invalid_signature - if it does not, the signature cannot be checked this way).
 */
async function checkKeys() {
  type Part = { ok: boolean | null; message: string };
  const probe = async (kind: "payin" | "payout", path: string, label: string): Promise<Part> => {
    const key = kind === "payin" ? payinKey() : payoutKey();
    const secret = kind === "payin" ? payinSecret() : payoutSecret();
    if (!key || !secret) return { ok: false, message: `${label}: the key or the secret is not saved yet.` };
    const raw = JSON.stringify({ [kind === "payin" ? "order_id" : "payout_id"]: "NPKEYCHECK" });
    const send = async (sig: string) => {
      try {
        const res = await fetch(`${base()}${path}`, { method: "POST", headers: { "content-type": "application/json", "x-api-key": key, "x-signature": sig }, body: raw, redirect: "error", signal: AbortSignal.timeout(CALL_TIMEOUT_MS) });
        return { status: res.status, code: lower(asObject(await res.json().catch(() => null)).error) };
      } catch {
        return null;
      }
    };
    const good = await send(sign(secret, raw));
    if (!good) return { ok: null, message: `${label}: SunPay did not answer. Try again in a minute.` };
    if (good.code === "invalid_api_key" || good.code === "missing_api_key") return { ok: false, message: `${label}: SunPay does not know this API KEY. Paste it again.` };
    if (good.code === "invalid_signature") return { ok: false, message: `${label}: the API key is known but the SECRET is wrong. Paste the ${label.toLowerCase()} secret again (not the other one).` };
    if (good.code === "merchant_inactive" || good.code === "payin_disabled" || good.code === "payout_disabled") return { ok: false, message: `${label}: keys are fine but SunPay says "${good.code}": this is switched off on your SunPay account. Ask SunPay.` };
    if (good.status === 400) {
      const bad = await send("0".repeat(64));
      if (bad && bad.code === "invalid_signature") return { ok: true, message: `${label}: key and secret are RIGHT (SunPay accepted the signature and refused only the empty test body).` };
      return { ok: null, message: `${label}: the key is accepted, but SunPay checks the body before the signature, so the secret cannot be proven without a real order. Make a ₹100 test deposit to prove it.` };
    }
    return { ok: null, message: `${label}: SunPay answered ${good.status}${good.code ? ` (${good.code})` : ""}; could not tell.` };
  };
  return { payin: await probe("payin", "/payins", "Pay-in"), payout: await probe("payout", "/payouts", "Payout") };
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

/** Refund by hand is refused for this long after sending when the company has no record yet (a slow create could still land). */
const UNKNOWN_REFUND_WAIT_MS = 10 * 60_000;

/**
 * What the company itself says about a payout we sent: paid, failed, never heard of it, still working on it,
 * or no usable answer. A hand refund is only allowed for "failed" or "none", so the player can never get the
 * money back in the wallet AND in the bank.
 */
async function payoutVerdict(payoutId: string): Promise<{ verdict: "success" | "failed" | "none" | "waiting" | "unreachable"; state: string }> {
  try {
    const { ok, httpStatus, json } = await call("payout", "GET", `/payouts/status/${encodeURIComponent(payoutId)}`, undefined, 8000);
    if (!ok) {
      if (httpStatus === 404 && refusalCode(json) === "not_found") return { verdict: "none", state: "not found" };
      return { verdict: "unreachable", state: message(json) };
    }
    if (json.payout_id != null && String(json.payout_id) !== payoutId) return { verdict: "unreachable", state: "answer about another payout" };
    const state = lower(json.status);
    if (state === "success") return { verdict: "success", state };
    if (state === "failed") return { verdict: "failed", state };
    return { verdict: "waiting", state: state || "unknown" };
  } catch (err) {
    return { verdict: "unreachable", state: (err as Error).message };
  }
}

async function settlePayoutByHand(withdrawalId: string, outcome: "paid" | "refund") {
  if (outcome === "refund") {
    const tx = await prisma.transaction.findUniqueOrThrow({ where: { id: withdrawalId } });
    if (tx.type !== "WITHDRAWAL" || tx.status !== "PENDING" || tx.provider !== PROVIDER || !tx.providerReferenceId) throw new ApiError(400, `This withdrawal is not waiting on ${L}.`);
    // Ask the company first: refunding money it has paid (or is paying) would pay the player twice.
    const { verdict, state } = await payoutVerdict(tx.providerReferenceId);
    if (verdict === "success") {
      await prisma.transaction.updateMany({ where: { id: tx.id, status: "PENDING", provider: PROVIDER }, data: { status: "COMPLETED" } });
      throw new ApiError(409, `${L} says this payout was PAID. It is marked paid now and NOT refunded — refunding it would pay the player twice.`);
    }
    if (verdict === "waiting") throw new ApiError(409, `${L} still shows this payout as "${state}", so it may yet be paid. Refund is blocked to avoid paying twice — wait for ${L}'s final answer (press "Check ${L} status").`);
    if (verdict === "unreachable") throw new ApiError(409, `Could not confirm with ${L} (${state}). Refund is blocked to avoid paying twice — try again in a few minutes.`);
    if (verdict === "none" && tx.sentAt && Date.now() - tx.sentAt.getTime() < UNKNOWN_REFUND_WAIT_MS) {
      throw new ApiError(409, `${L} has no record of this payout yet, but it was sent less than 10 minutes ago and may still be arriving. Try the refund again after 10 minutes.`);
    }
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
  // Saved webhooks that were never acted on, or failed: tried again (a signed "paid" must not be lost).
  const retry = await prisma.sunpayWebhook.findMany({ where: { result: { in: ["received", "error"] }, attempts: { lt: 10 }, receivedAt: { gt: new Date(Date.now() - 3 * 24 * 3600_000), lt: new Date(Date.now() - 45_000) } }, orderBy: { receivedAt: "asc" }, take: 20 });
  for (const w of retry) await processWebhook(w.id).catch(() => {});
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
    { field: "sunpayWebhookSecret", label: "Webhook secret (optional)" },
  ],
  handleWebhook,
  creditSavedWebhook,
  listWebhooks,
  checkKeys,
};

export default gateway;
