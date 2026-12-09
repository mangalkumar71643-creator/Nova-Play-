import { createGateway, MIN_UPI_DEPOSIT, MAX_UPI_DEPOSIT, mobileOf, payoutIdFor } from "./upiGateway";
import { integration } from "./integrationSettings";

/**
 * RupayEx (rupayex.net): UPI deposits and bank payouts. All the money code is
 * in upiGateway.ts, shared with QO Pay (qopayService.ts); this file is
 * RupayEx's configuration, and keeps the names the rest of the server
 * already imports.
 *
 *   RUPAYEX_TOKEN         API token (RUPAYEX_KEY is read too; one saved from
 *                         the admin panel's Integrations card wins over both)
 *   RUPAYEX_BASE_URL      only so tests can point it at a stand-in server
 *   RUPAYEX_PILOT_PHONES  numbers allowed to deposit ("*" = everyone)
 */
const gateway = createGateway({
  provider: "rupayex",
  label: "RupayEx",
  baseUrl: process.env.RUPAYEX_BASE_URL || "https://rupayex.net/api",
  // RUPAYEX_KEY is the name the owner gave the variable in Vercel.
  token: () => integration("rupayexToken") || (process.env.RUPAYEX_KEY ?? "").trim(),
  returnPath: "/wallet/rupayex/return",
  payoutNeedsPhone: true,
  minPayout: 1,
  credentialFields: [{ field: "rupayexToken", label: "API token" }],
  hasBalanceApi: true,
});

export { MIN_UPI_DEPOSIT, MAX_UPI_DEPOSIT, mobileOf, payoutIdFor };
export const PROVIDER = gateway.PROVIDER;
export const upiDepositStatus = gateway.upiDepositStatus;
export const createUpiCheckout = gateway.createUpiCheckout;
export const confirmUpiDeposits = gateway.confirmUpiDeposits;
export const settleRecentDeposit = gateway.settleRecentDeposit;
export const handleReturn = gateway.handleReturn;
export const peekDeposit = gateway.peekDeposit;
export const adminRecheckDeposit = gateway.adminRecheckDeposit;
export const sendPayout = gateway.sendPayout;
export const syncPayout = gateway.syncPayout;
export const settleMyPayouts = gateway.settleMyPayouts;
export const settlePayoutByHand = gateway.settlePayoutByHand;
export const walletBalance = gateway.walletBalance;
export const sweepRupayex = gateway.sweep;
export default gateway;
