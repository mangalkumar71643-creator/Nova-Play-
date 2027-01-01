import { prisma } from "../db/prismaClient";

/**
 * Which payment company is live for new deposits and for payouts, the admin's
 * choice (Admin -> Payment gateways). Kept apart from gatewayService.ts so the
 * settings loader (settingsService.ts) can read it without importing the
 * gateways, which import the settings loader.
 *
 * Stored in the Setting table under "paymentGateways" as
 * {"deposit": "rupayex" | "qopay" | "sunpay" | "off", "payout": "rupayex" | "qopay" | "sunpay" | "off"}.
 * Not set (or unreadable): RupayEx for both, as before QO Pay existed.
 */
export const GATEWAY_SETTING_KEY = "paymentGateways";
export const GATEWAY_KEYS = ["rupayex", "qopay", "sunpay"] as const;
export type GatewayKey = (typeof GATEWAY_KEYS)[number];
export type GatewayPick = GatewayKey | "off";
export interface GatewayChoice {
  deposit: GatewayPick;
  payout: GatewayPick;
}

export const DEFAULT_GATEWAY_CHOICE: GatewayChoice = { deposit: "rupayex", payout: "rupayex" };
const PICKS: string[] = [...GATEWAY_KEYS, "off"];

export function parseGatewayChoice(raw: string | null | undefined): GatewayChoice {
  try {
    const o = JSON.parse(raw ?? "") as Partial<Record<keyof GatewayChoice, unknown>>;
    return {
      deposit: PICKS.includes(String(o.deposit)) ? (o.deposit as GatewayPick) : DEFAULT_GATEWAY_CHOICE.deposit,
      payout: PICKS.includes(String(o.payout)) ? (o.payout as GatewayPick) : DEFAULT_GATEWAY_CHOICE.payout,
    };
  } catch {
    return { ...DEFAULT_GATEWAY_CHOICE };
  }
}

let current: GatewayChoice = { ...DEFAULT_GATEWAY_CHOICE };
export const gatewayChoice = (): GatewayChoice => current;
export function setLoadedGatewayChoice(choice: GatewayChoice) {
  current = choice;
}

/** The saved choice read straight from the database: the loaded one can be some seconds old on another server copy. */
export async function freshGatewayChoice(): Promise<GatewayChoice> {
  const row = await prisma.setting.findUnique({ where: { key: GATEWAY_SETTING_KEY } });
  return parseGatewayChoice(row?.value);
}
