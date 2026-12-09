import { createGateway } from "./upiGateway";
import { integration } from "./integrationSettings";

/**
 * QO Pay (qo-pay.com), written against its API guide as shared by the owner
 * on 2026-12-08. The money code is the one RupayEx uses (upiGateway.ts); the
 * differences are only here:
 *   - base URL https://qo-pay.com/api, the token sent as X-Api-Token;
 *   - pay-in fee 6%, payouts 3% + Rs 6, taken by QO Pay out of what is sent;
 *   - bank payouts only (no UPI payout), at least Rs 200, and no phone field;
 *   - no wallet-balance endpoint (the merchant panel shows the balance);
 *   - its callback to redirect_url is not signed, so (like RupayEx's) it is
 *     never trusted: every settlement asks GET /order-status.
 *
 *   QOPAY_TOKEN           API token (one saved in the admin panel's
 *                         Integrations card wins)
 *   QOPAY_BASE_URL        only so tests can point it at a stand-in server
 */
const gateway = createGateway({
  provider: "qopay",
  label: "QO Pay",
  baseUrl: process.env.QOPAY_BASE_URL || "https://qo-pay.com/api",
  token: () => integration("qopayToken") || (process.env.QOPAY_TOKEN ?? "").trim(),
  returnPath: "/wallet/qopay/return",
  payoutNeedsPhone: false,
  minPayout: 200,
  credentialFields: [{ field: "qopayToken", label: "API token" }],
  hasBalanceApi: false,
});

export default gateway;
