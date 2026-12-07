import { prisma } from "../db/prismaClient";
import { env } from "../config/env";
import { getDepositBonusConfig, getDepositOffer } from "./depositBonusService";

/**
 * The Deposit Bonus banner of the app's Promotion tab (owner, 2026-12-08: "a deposit bonus banner like the others; tapping it goes
 * straight to the Deposit screen; and the admin can pick where a banner goes"). Setting "depositBanner": { enabled, target }.
 * Off by default. `target` is what a tap opens, picked in Admin → Pages → Ready pages: the Deposit screen unless the admin chooses
 * a game, a page of the app, one of their own pages or a website (the same targets every banner has; see customPageService.ts).
 * The picture names no amount (what a deposit earns is the admin's Deposit bonus setting), but it still says "extra money on your
 * deposit", so the app only shows it while a deposit bonus really is running (`bonusActive`).
 */
const KEY = "depositBanner";
export const DEFAULT_DEPOSIT_BANNER_TARGET = "Deposit";

export interface DepositBannerConfig {
  enabled: boolean;
  target: string;
}

export async function getDepositBannerConfig(): Promise<DepositBannerConfig> {
  const row = await prisma.setting.findUnique({ where: { key: KEY } });
  if (!row) return { enabled: false, target: DEFAULT_DEPOSIT_BANNER_TARGET };
  try {
    const parsed = JSON.parse(row.value);
    return { enabled: Boolean(parsed.enabled), target: typeof parsed.target === "string" && parsed.target ? parsed.target : DEFAULT_DEPOSIT_BANNER_TARGET };
  } catch {
    return { enabled: false, target: DEFAULT_DEPOSIT_BANNER_TARGET };
  }
}

/** Whether some deposit bonus is running: the admin's rules switched on, the old percent from env while nothing is saved, or the special offer. */
export async function depositBonusActive(): Promise<boolean> {
  const [config, offer] = await Promise.all([getDepositBonusConfig(), getDepositOffer()]);
  if (offer.enabled && offer.stages.some((s) => s.length > 0)) return true;
  if (config) return config.enabled;
  return env.wallet.firstDepositBonusPercent > 0 || env.wallet.secondDepositBonusPercent > 0;
}

export async function adminDepositBanner() {
  return { config: await getDepositBannerConfig(), bonusActive: await depositBonusActive(), defaultTarget: DEFAULT_DEPOSIT_BANNER_TARGET };
}

export async function setDepositBannerConfig(config: DepositBannerConfig) {
  const value = JSON.stringify({ enabled: config.enabled, target: config.target });
  await prisma.setting.upsert({ where: { key: KEY }, update: { value }, create: { key: KEY, value } });
  return adminDepositBanner();
}

/** For the Promotion page: shown only when the admin switched it on and a deposit bonus is running. */
export async function depositBannerCard() {
  const [config, active] = await Promise.all([getDepositBannerConfig(), depositBonusActive()]);
  return { enabled: config.enabled && active, target: config.target };
}
