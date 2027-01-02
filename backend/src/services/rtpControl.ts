import { prisma } from "../db/prismaClient";
import { runtimeSettings, type RtpSettings } from "../config/runtimeSettings";
import { LOTTERY_RTP } from "./lotteryHouse";

/**
 * RTP control (owner's request, 2026-12-11: Admin -> Result Rules -> RTP control). The return-to-player of the games whose
 * odds come from one formula (the multiplier is worked out from the RTP, so the whole table moves with it) can be set for
 * a whole GROUP at once, or for one game on its own:
 *  - instant: Dice, Limbo, Red Button, Plinko, Keno, Hi-Lo, Mines, Chicken Road, Ring Gauntlet, Dragon Tower, Pump, Coin Flip
 *    (the multiplier is rtp / the chance of winning; env.games.rtp, default 90%)
 *  - crash: the ten crash games (the crash point is (1 - edge) / (1 - r); the round keeps the point it was created with)
 *  - table: Dragon Tiger, Andar Bahar, Teen Patti, Roulette, Baccarat (the fair odds x the RTP; default 98%)
 *  - sevenUp: 7 Up Down (the same for itself)
 *  - moneyComing: Money Coming (owner's request, 2027-01-02). A slot: what each number pays stays, the RTP moves how often the
 *    reels stop on a blank (moneyComingService.ts). Default 89.85%, what its reels give with every stop equally likely
 *  - treasureDig: Treasure Dig (owner's request, 2027-01-02). A cash-out game like Mines, with a number of its own, so that it
 *    went on at the 90% it always had when it came into this list. The dig keeps the number it was started at
 * A game's own number wins over its group's, a group's over the server default (the env value). Everything is held as a
 * share of 1 (0.9 = 90%) and read at the moment it is needed, so a change applies from the next bet / round. The other slots, the
 * poker games, Blackjack and the lottery games have their return in their reels, paytables or draw rules: no number to
 * move, so they are listed as fixed (the lottery games' House chance is the Result Rules table below).
 */

export type RtpGroup = "instant" | "crash" | "table" | "sevenUp" | "moneyComing" | "treasureDig";

export const RTP_GROUPS: { key: RtpGroup; name: string; hint: string }[] = [
  { key: "instant", name: "Instant & Cash-out games", hint: "Dice, Limbo, Red Button, Plinko, Keno, Hi-Lo, Mines, Chicken Road, Ring Gauntlet, Dragon Tower, Pump, Coin Flip" },
  { key: "crash", name: "Crash games", hint: "Aviator, Rocket, Cricket X, Goal Rush, Airship, Big Catch, Cosmonaut, Night Racer, Sky Jet, Vortex" },
  { key: "table", name: "Table games", hint: "Dragon Tiger, Andar Bahar, Teen Patti, Roulette, Baccarat" },
  { key: "sevenUp", name: "7 Up Down", hint: "Its own RTP, kept apart from the other table games" },
  { key: "moneyComing", name: "Money Coming", hint: "Slot: a higher RTP wins more often, what each number pays stays the same" },
  { key: "treasureDig", name: "Treasure Dig", hint: "Beach dig: a higher RTP pays more for every find, the crabs stay as they are" },
];

/** Every game that has an RTP number to move: its report key (gameReportService.ts), name and group. */
export const RTP_GAMES: { key: string; name: string; group: RtpGroup }[] = [
  { key: "Dice", name: "Dice", group: "instant" },
  { key: "Limbo", name: "Limbo", group: "instant" },
  { key: "RedButton", name: "Red Button", group: "instant" },
  { key: "Plinko", name: "Plinko", group: "instant" },
  { key: "Keno", name: "Keno", group: "instant" },
  { key: "Hilo", name: "Hi-Lo", group: "instant" },
  { key: "Mines", name: "Mines", group: "instant" },
  { key: "ChickenRoad", name: "Chicken Road", group: "instant" },
  { key: "RingGauntlet", name: "Ring Gauntlet", group: "instant" },
  { key: "DragonTower", name: "Dragon Tower", group: "instant" },
  { key: "Pump", name: "Pump", group: "instant" },
  { key: "CoinFlip", name: "Coin Flip", group: "instant" },
  { key: "Aviator", name: "Aviator", group: "crash" },
  { key: "Rocket", name: "Rocket", group: "crash" },
  { key: "CricketX", name: "Cricket X", group: "crash" },
  { key: "GoalRush", name: "Goal Rush", group: "crash" },
  { key: "Airship", name: "Airship", group: "crash" },
  { key: "BigCatch", name: "Big Catch", group: "crash" },
  { key: "Cosmonaut", name: "Cosmonaut", group: "crash" },
  { key: "NightRacer", name: "Night Racer", group: "crash" },
  { key: "SkyJet", name: "Sky Jet", group: "crash" },
  { key: "Vortex", name: "Vortex", group: "crash" },
  { key: "DragonTiger", name: "Dragon Tiger", group: "table" },
  { key: "AndarBahar", name: "Andar Bahar", group: "table" },
  { key: "TeenPatti", name: "Teen Patti", group: "table" },
  { key: "Roulette", name: "Roulette", group: "table" },
  { key: "Baccarat", name: "Baccarat", group: "table" },
  { key: "SevenUpDown", name: "7 Up Down", group: "sevenUp" },
  { key: "MoneyComing", name: "Money Coming", group: "moneyComing" },
  { key: "TreasureDig", name: "Treasure Dig", group: "treasureDig" },
];
const GAME_GROUP = new Map(RTP_GAMES.map((g) => [g.key, g.group]));

/** The range the admin can set (percent). Under 50% or over 99.5% is far more likely a typo than a plan. */
export const MIN_RTP_PERCENT = 50;
export const MAX_RTP_PERCENT = 99.5;

/** The server's own value for a group (the env settings), what a game uses when nothing is set in the panel. */
export function groupDefaultRtp(group: RtpGroup): number {
  switch (group) {
    case "instant":
      return Number(process.env.GAME_RTP ?? 0.9);
    case "crash":
      return 1 - Number(process.env.CRASH_HOUSE_EDGE ?? 0.1);
    case "table":
      return Number(process.env.TABLE_GAME_RTP ?? 0.98);
    case "sevenUp":
      return Number(process.env.SEVEN_UP_DOWN_RTP ?? 0.98);
    case "moneyComing":
      return Number(process.env.MONEY_COMING_RTP ?? 0.8985);
    case "treasureDig":
      return Number(process.env.TREASURE_DIG_RTP ?? 0.9);
  }
}

/** The group's number in force now (the panel's, else the server's own). */
export function groupRtp(group: RtpGroup): number {
  return runtimeSettings.rtp?.groups?.[group] ?? groupDefaultRtp(group);
}

/** The RTP a game plays at now (0 to 1): its own setting, else its group's. Read it where the odds are worked out, never at load. */
export function gameRtp(key: string): number {
  const own = runtimeSettings.rtp?.games?.[key];
  if (own !== undefined) return own;
  const group = GAME_GROUP.get(key);
  if (!group) throw new Error(`gameRtp: unknown game ${key}`);
  return groupRtp(group);
}

/** A game's house edge (1 - RTP). */
export function gameEdge(key: string): number {
  return Math.round((1 - gameRtp(key)) * 10000) / 10000;
}

/** What one RTP number looks like in the panel: percent, to 2 places. */
const pct = (v: number) => Math.round(v * 10000) / 100;

/**
 * What a least-rule game returns on its own random result, before the House takes any rounds: the number the Result Rules
 * table turns into "the player's RTP in a round alone" (that RTP = base x (1 - the House's share)).
 */
export function soloBaseRtp(game: string): number {
  const own: Record<string, string> = { sevenUpDown: "SevenUpDown", dragonTiger: "DragonTiger", andarBahar: "AndarBahar", teenPatti: "TeenPatti", roulette: "Roulette", baccarat: "Baccarat" };
  return own[game] ? gameRtp(own[game]) : LOTTERY_RTP;
}

export const RTP_SETTING_KEY = "rtpControl";

/** Reads what is stored; any number out of range, and any group or game that does not exist, is left out. */
export function parseRtpSettings(raw: string | null | undefined): RtpSettings | undefined {
  if (!raw) return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return undefined;
  }
  if (!parsed || typeof parsed !== "object") return undefined;
  const ok = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= MIN_RTP_PERCENT / 100 - 1e-9 && v <= MAX_RTP_PERCENT / 100 + 1e-9;
  const out: RtpSettings = { groups: {}, games: {} };
  const groups = (parsed as { groups?: Record<string, unknown> }).groups ?? {};
  for (const g of RTP_GROUPS) if (ok(groups[g.key])) out.groups![g.key] = groups[g.key] as number;
  const games = (parsed as { games?: Record<string, unknown> }).games ?? {};
  for (const g of RTP_GAMES) if (ok(games[g.key])) out.games![g.key] = games[g.key] as number;
  return out;
}

/** The panel's view: every group and game with what it plays at now, what it would play at with nothing set, and where the number comes from. */
export function listRtpControl() {
  const groups = RTP_GROUPS.map((g) => ({
    key: g.key,
    name: g.name,
    hint: g.hint,
    rtpPercent: pct(groupRtp(g.key)),
    defaultPercent: pct(groupDefaultRtp(g.key)),
    custom: runtimeSettings.rtp?.groups?.[g.key] !== undefined,
  }));
  const games = RTP_GAMES.map((g) => {
    const own = runtimeSettings.rtp?.games?.[g.key];
    return { key: g.key, name: g.name, group: g.group, rtpPercent: pct(gameRtp(g.key)), ownPercent: own === undefined ? null : pct(own), groupPercent: pct(groupRtp(g.group)) };
  });
  return { min: MIN_RTP_PERCENT, max: MAX_RTP_PERCENT, groups, games };
}

export type RtpInput = {
  /** A group's RTP in percent; null puts it back to the server's own value. */
  groups?: Partial<Record<RtpGroup, number | null>>;
  /** A game's own RTP in percent; null takes its own number away (it follows its group again). */
  games?: Record<string, number | null>;
};

/** Saves the changes (what is not mentioned stays as it is) and applies them at once on this server. */
export async function setRtpControl(input: RtpInput) {
  const next: RtpSettings = { groups: { ...(runtimeSettings.rtp?.groups ?? {}) }, games: { ...(runtimeSettings.rtp?.games ?? {}) } };
  for (const [key, v] of Object.entries(input.groups ?? {})) {
    if (!RTP_GROUPS.some((g) => g.key === key)) continue;
    if (v === null || v === undefined) delete next.groups![key];
    else next.groups![key] = Math.round(v * 100) / 10000;
  }
  for (const [key, v] of Object.entries(input.games ?? {})) {
    if (!GAME_GROUP.has(key)) continue;
    if (v === null || v === undefined) delete next.games![key];
    else next.games![key] = Math.round(v * 100) / 10000;
  }
  const value = JSON.stringify(next);
  await prisma.setting.upsert({ where: { key: RTP_SETTING_KEY }, update: { value }, create: { key: RTP_SETTING_KEY, value } });
  runtimeSettings.rtp = next;
  return listRtpControl();
}
