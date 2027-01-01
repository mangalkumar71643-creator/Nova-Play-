import { prisma } from "../db/prismaClient";
import { ApiError } from "../middleware/errorHandler";
import rupayex from "./rupayexService";
import qopay from "./qopayService";
import sunpay from "./sunpayService";
import type { Gateway } from "./upiGateway";
import { integration, type IntegrationField } from "./integrationSettings";
import { MIN_UPI_DEPOSIT, MAX_UPI_DEPOSIT } from "./upiGateway";
import { GATEWAY_KEYS, GATEWAY_SETTING_KEY, gatewayChoice, freshGatewayChoice, setLoadedGatewayChoice, type GatewayChoice, type GatewayKey, type GatewayPick } from "./gatewayChoice";

/**
 * The payment companies and the admin's choice between them (Admin ->
 * Payment gateways). Two rules keep money safe when the choice changes:
 *
 *  - Only NEW things follow the choice: a new deposit page opens with the live
 *    deposit company, and a new payout is sent through the live payout
 *    company. Everything already open stays with the company that holds it:
 *    a deposit paid at a company that was switched off a minute ago is still
 *    checked and credited by that company, and a payout already sent to it is
 *    still followed (paid / refunded) by it.
 *  - A company with no API token can't be made live.
 */
/** What every payment company offers; SunPay (its own API shape) has the same members as the shared engine's two. */
export type PaymentGateway = Pick<
  Gateway,
  | "PROVIDER" | "label" | "upiDepositStatus" | "createUpiCheckout" | "confirmUpiDeposits" | "settleRecentDeposit" | "handleReturn" | "peekDeposit"
  | "adminRecheckDeposit" | "sendPayout" | "syncPayout" | "settleMyPayouts" | "settlePayoutByHand" | "walletBalance" | "sweep" | "hasToken" | "canDeposit" | "canPayout" | "credentialFields"
>;
export const GATEWAYS: Record<GatewayKey, PaymentGateway> = { rupayex, qopay, sunpay };
const ALL = GATEWAY_KEYS.map((k) => GATEWAYS[k]);
/** Transaction.provider values of every UPI payment company (for lists and filters). */
export const UPI_PROVIDERS: string[] = ALL.map((g) => g.PROVIDER);

/** The company that holds a deposit or a payout row, or null for any other provider (admin-manual, old StockPay...). */
export function gatewayOf(provider: string | null | undefined): PaymentGateway | null {
  return ALL.find((g) => g.PROVIDER === provider) ?? null;
}

const live = (pick: GatewayPick): PaymentGateway | null => (pick === "off" ? null : GATEWAYS[pick]);
/** The company new deposits go through right now, or null when deposits are switched off. */
export const liveDepositGateway = () => live(gatewayChoice().deposit);
/** The company new payouts go through right now, or null when payouts are switched off. */
export const livePayoutGateway = () => live(gatewayChoice().payout);

/** What the app needs to know to offer UPI deposits (the live company's own answer, or "paused"). */
export async function upiDepositStatus(userId: string) {
  const gw = liveDepositGateway();
  if (!gw) return { gateway: "off", gatewayName: "", testMode: false, enabled: false, reason: "Deposits are paused for a short while. Please try again soon." };
  return gw.upiDepositStatus(userId);
}

/** A new deposit page with the live deposit company. */
export async function createUpiCheckout(userId: string, amount: number, returnBase: string) {
  const gw = liveDepositGateway();
  if (!gw) throw new ApiError(503, "Deposits are paused for a short while. Please try again soon.");
  return gw.createUpiCheckout(userId, amount, returnBase);
}

/** Settles this player's open deposits at whichever company holds them (or just `sessionId`'s). */
export async function confirmUpiDeposits(userId: string, sessionId?: string) {
  if (sessionId) {
    const row = await prisma.transaction.findFirst({ where: { userId, type: "DEPOSIT", providerReferenceId: sessionId, provider: { in: UPI_PROVIDERS } }, select: { provider: true } });
    const gw = gatewayOf(row?.provider);
    return gw ? gw.confirmUpiDeposits(userId, sessionId) : { results: [] };
  }
  const results = [];
  for (const gw of ALL) results.push(...(await gw.confirmUpiDeposits(userId)).results);
  return { results };
}

/** The player's newest unpaid deposit is asked about again before their balance is read (every company). */
export async function settleRecentDeposit(userId: string) {
  await Promise.all(ALL.map((gw) => gw.settleRecentDeposit(userId).catch((err) => console.error(`[${gw.PROVIDER}] recent deposit check failed:`, (err as Error).message))));
}

/** A player's own withdrawals still with a company, asked about when they open their history. */
export async function settleMyPayouts(userId: string) {
  await Promise.all(ALL.map((gw) => gw.settleMyPayouts(userId)));
}

/** Missed callbacks and payout updates, every company (each stops at its first call that isn't answered). */
export async function sweepAll(force = false) {
  for (const gw of ALL) {
    try {
      await gw.sweep(force);
    } catch (err) {
      console.error(`[${gw.PROVIDER}] sweep failed:`, (err as Error).message);
    }
  }
}

/** What the admin's Payment gateways card shows. */
export function gatewaysView() {
  const choice = gatewayChoice();
  return {
    choice,
    min: MIN_UPI_DEPOSIT,
    max: MAX_UPI_DEPOSIT,
    gateways: GATEWAY_KEYS.map((key) => ({
      key,
      label: GATEWAYS[key].label,
      tokenSet: GATEWAYS[key].hasToken(),
      depositReady: GATEWAYS[key].canDeposit(),
      payoutReady: GATEWAYS[key].canPayout(),
      fields: GATEWAYS[key].credentialFields.map((f) => ({ field: f.field, label: f.label, set: Boolean(integration(f.field as IntegrationField)) })),
      depositLive: choice.deposit === key,
      payoutLive: choice.payout === key,
    })),
  };
}

/**
 * Saves the choice. A company without an API token can't be made live (that would only fail every payment). Only what
 * changes is checked: switching deposits off must work even when the company left for payouts has no keys.
 */
export async function saveGatewayChoice(patch: Partial<GatewayChoice>) {
  const now = await freshGatewayChoice();
  const next: GatewayChoice = { ...now, ...patch };
  for (const [what, pick] of Object.entries(next) as [keyof GatewayChoice, GatewayPick][]) {
    if (pick === "off" || pick === now[what]) continue;
    const ready = what === "deposit" ? GATEWAYS[pick].canDeposit() : GATEWAYS[pick].canPayout();
    if (!ready) {
      throw new ApiError(400, `${GATEWAYS[pick].label} has no API key for ${what}s yet - paste it on its card first, then make it live for ${what}s.`);
    }
  }
  const value = JSON.stringify(next);
  await prisma.setting.upsert({ where: { key: GATEWAY_SETTING_KEY }, update: { value }, create: { key: GATEWAY_SETTING_KEY, value } });
  setLoadedGatewayChoice(next);
  return gatewaysView();
}

/** A new payout may only be sent through the company the admin made live for payouts. */
export function assertPayoutLive(key: GatewayKey) {
  if (gatewayChoice().payout !== key) {
    throw new ApiError(409, `${GATEWAYS[key].label} is not live for payouts (Admin -> Payment gateways). Switch it on there first, or pay with the live company.`);
  }
}
