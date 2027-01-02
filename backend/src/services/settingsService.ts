import { prisma } from "../db/prismaClient";
import { env, NO_PAYOUT_LIMIT } from "../config/env";
import { runtimeSettings } from "../config/runtimeSettings";
import { loadIntegrationSettings } from "./integrationSettings";
import { GATEWAY_SETTING_KEY, parseGatewayChoice, setLoadedGatewayChoice } from "./gatewayChoice";
import { SOLO_RULES_KEY, parseSoloRules } from "./soloRuleService";
import { RTP_SETTING_KEY, parseRtpSettings } from "./rtpControl";
import apkRelease from "../config/apkRelease.json";

/** Re-read the Setting table at most this often per server instance: a change saved in the panel counts everywhere within 2 seconds. */
const REFRESH_MS = 2_000;
let loadedAt = 0;
let loading: Promise<void> | null = null;

export const MIN_MAX_PAYOUT = 1000;
export const MAX_MAX_PAYOUT = NO_PAYOUT_LIMIT;
// The limit the admin sets is kept under its own key; an earlier 10,000 limit (key "maxPayout") is dropped, so by default wins are unlimited.
const MAX_PAYOUT_KEY = "maxPayoutCap";

async function load() {
  const [rows, integrationsFailed] = await Promise.all([
    prisma.setting.findMany({ where: { key: { in: [MAX_PAYOUT_KEY, SOLO_RULES_KEY, GATEWAY_SETTING_KEY, RTP_SETTING_KEY] } } }),
    loadIntegrationSettings().then(
      () => null,
      (err) => ({ err })
    ),
  ]);
  const maxPayout = Number(rows.find((r) => r.key === MAX_PAYOUT_KEY)?.value);
  runtimeSettings.maxPayout = Number.isFinite(maxPayout) && maxPayout > 0 ? maxPayout : undefined;
  // Admin → Result Rules: what a round with one player does in each least-rule game.
  runtimeSettings.soloRules = parseSoloRules(rows.find((r) => r.key === SOLO_RULES_KEY)?.value);
  // Admin -> Result Rules -> RTP control: the return-to-player of a group of games, or of one game.
  runtimeSettings.rtp = parseRtpSettings(rows.find((r) => r.key === RTP_SETTING_KEY)?.value);
  // Admin -> Payment gateways: which payment company is live for deposits and payouts.
  setLoadedGatewayChoice(parseGatewayChoice(rows.find((r) => r.key === GATEWAY_SETTING_KEY)?.value));
  loadedAt = Date.now();
  if (integrationsFailed) throw integrationsFailed.err; // the settings above count all the same
}

/** Keeps runtimeSettings fresh; called before every request. A failed read keeps the last known values. */
export async function refreshSettingsIfStale() {
  if (Date.now() - loadedAt < REFRESH_MS) return;
  // Requests that come in while the settings are being read wait for that one read.
  loading ??= load()
    .catch((err) => {
      loadedAt = Date.now();
      console.error("Settings refresh failed", err);
    })
    .finally(() => {
      loading = null;
    });
  await loading;
}

/**
 * Reads what is stored right now, whatever this server remembers: for the panel's settings pages, which must show what is
 * really saved and must not write an older copy back. Fails when the database can't be read.
 */
export const reloadSettings = () => load();

export function getGameSettings() {
  return { maxPayout: env.games.maxPayout, maxStake: env.games.maxStake, minMaxPayout: MIN_MAX_PAYOUT, maxMaxPayout: MAX_MAX_PAYOUT };
}

export async function setMaxPayout(value: number) {
  await prisma.setting.upsert({ where: { key: MAX_PAYOUT_KEY }, update: { value: String(value) }, create: { key: MAX_PAYOUT_KEY, value: String(value) } });
  await load();
  return getGameSettings();
}

// Where the Home slider's "Download app" buttons send people playing on the website.
const APP_DOWNLOAD_URL_KEY = "appDownloadUrl";

export async function getAppDownloadUrl(): Promise<string | null> {
  const row = await prisma.setting.findUnique({ where: { key: APP_DOWNLOAD_URL_KEY } });
  return row?.value || null;
}

/** An empty value clears it. */
export async function setAppDownloadUrl(url: string) {
  if (!url) await prisma.setting.deleteMany({ where: { key: APP_DOWNLOAD_URL_KEY } });
  else await prisma.setting.upsert({ where: { key: APP_DOWNLOAD_URL_KEY }, update: { value: url }, create: { key: APP_DOWNLOAD_URL_KEY, value: url } });
  return { url: url || null };
}

// The newest released app version ("1.0.1"). The app compares its own
// version against this on startup and nudges older installs to download
// the update from the download URL above.
const LATEST_APP_VERSION_KEY = "latestAppVersion";

/**
 * The version of the APK this server hands out (public/download/NovaPlay.apk). mobile/scripts/publish-apk.py
 * writes config/apkRelease.json from the APK itself when it puts a new one there, so the two never disagree.
 */
export const SERVED_APK_VERSION: string | null = /^\d+\.\d+\.\d+$/.test(String(apkRelease.version)) ? String(apkRelease.version) : null;

const versionParts = (v: string) => v.split(".").map((n) => parseInt(n, 10) || 0);
/** The newer of two versions ("1.0.10" is newer than "1.0.9"); null only when both are. */
export function newerVersion(a: string | null, b: string | null): string | null {
  if (!a || !b) return a ?? b;
  const [x, y] = [versionParts(a), versionParts(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0) ? a : b;
  }
  return a;
}

/** What the admin saved on the Home Slider's App download link card, as saved. */
export async function getAppVersionSettings(): Promise<{ latestVersion: string | null; downloadUrl: string | null }> {
  const rows = await prisma.setting.findMany({ where: { key: { in: [APP_DOWNLOAD_URL_KEY, LATEST_APP_VERSION_KEY] } } });
  const get = (k: string) => rows.find((r) => r.key === k)?.value || null;
  return { latestVersion: get(LATEST_APP_VERSION_KEY), downloadUrl: get(APP_DOWNLOAD_URL_KEY) };
}

/**
 * What the apps are told: the newest version is the APK this server hands out, or the admin's version when that is
 * newer (an APK put somewhere else), so the update reminder goes out after every release with nothing to set in the
 * panel. The download link is the admin's, else `fallbackDownloadUrl` (this server's own APK).
 */
export async function getAppVersionInfo(fallbackDownloadUrl?: string): Promise<{ latestVersion: string | null; downloadUrl: string | null }> {
  const saved = await getAppVersionSettings();
  return { latestVersion: newerVersion(saved.latestVersion, SERVED_APK_VERSION), downloadUrl: saved.downloadUrl ?? fallbackDownloadUrl ?? null };
}

/** An empty value clears the update nudge. */
export async function setLatestAppVersion(version: string) {
  if (!version) await prisma.setting.deleteMany({ where: { key: LATEST_APP_VERSION_KEY } });
  else await prisma.setting.upsert({ where: { key: LATEST_APP_VERSION_KEY }, update: { value: version }, create: { key: LATEST_APP_VERSION_KEY, value: version } });
  return { latestVersion: version || null };
}

// The Customer Service page's Telegram link (empty hides the row).
const SUPPORT_TELEGRAM_KEY = "supportTelegramUrl";

export async function getSupportTelegramUrl(): Promise<string | null> {
  const row = await prisma.setting.findUnique({ where: { key: SUPPORT_TELEGRAM_KEY } });
  return row?.value || null;
}

/** An empty value clears it. */
export async function setSupportTelegramUrl(url: string) {
  if (!url) await prisma.setting.deleteMany({ where: { key: SUPPORT_TELEGRAM_KEY } });
  else await prisma.setting.upsert({ where: { key: SUPPORT_TELEGRAM_KEY }, update: { value: url }, create: { key: SUPPORT_TELEGRAM_KEY, value: url } });
  return { telegramUrl: url || null };
}
