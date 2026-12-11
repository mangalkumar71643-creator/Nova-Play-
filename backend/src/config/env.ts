import "dotenv/config";
import { runtimeSettings } from "./runtimeSettings";

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

/**
 * "No limit" on what a bet can win: the largest payout the money columns
 * (Decimal(12,2)) can hold, so a payout can never overflow the database.
 * The app shows any limit at or above this as "unlimited".
 */
export const NO_PAYOUT_LIMIT = 9_999_999_999;

export const env = {
  port: Number(process.env.PORT ?? 4000),
  databaseUrl: required("DATABASE_URL"),
  smsProviderMode: (process.env.SMS_PROVIDER_MODE ?? "mock") as "mock" | "live",
  jwtSecret: required("JWT_SECRET"),
  kycProviderMode: (process.env.KYC_PROVIDER_MODE ?? "mock") as "mock" | "live",
  paymentProviderMode: (process.env.PAYMENT_PROVIDER_MODE ?? "mock") as "mock" | "live",

  games: {
    minStake: Number(process.env.GAME_MIN_STAKE ?? 1),
    // Never above the max win: a stake larger than the most a bet can pay
    // back would lose money even when it "wins" (every game checks this).
    get maxStake(): number {
      return Math.min(Number(process.env.GAME_MAX_STAKE ?? 100_000), this.maxPayout);
    },
    // Return-to-player: long-run share of total stakes paid back as winnings
    // (0.90 = a 10% house edge on Dice, Limbo, Plinko, Keno, Hi-Lo, Mines,
    // Chicken Road, Dragon Tower, Pump and Coin Flip; the crash games use
    // crashHouseEdge and the shared-table games tableRtp below). Owner's
    // request, 2026-11-16: every game whose result comes from the player's or
    // round's own seed is at a 10% house edge (it was 25% here).
    // Admin -> RTP control can move it for all the games of the group at once (runtimeSettings.rtp.groups.instant); a single game's own setting is read with gameRtp() (rtpControl.ts).
    get rtp(): number {
      return runtimeSettings.rtp?.groups?.instant ?? Number(process.env.GAME_RTP ?? 0.9);
    },
    // Dragon Tiger, Andar Bahar, Teen Patti, Roulette and Baccarat set their
    // multipliers from this: 0.98, the fair odds less the 2% tax that every
    // least-payout game takes (as Win Go, K3, 5D and Jhandi Munda do; owner's
    // request, 2026-11-23; it was 0.85). Under tableLeastPayout the result is
    // picked by the bets, so their real return is lower than this.
    get tableRtp(): number {
      return runtimeSettings.rtp?.groups?.table ?? Number(process.env.TABLE_GAME_RTP ?? 0.98);
    },
    // The least a win can pay in Mines, Chicken Road, Dragon Tower, Pump,
    // Hi-Lo and Dice, so a win never returns less than the stake. Their
    // easiest picks (win chance above rtp) return more than rtp as a result.
    minWinMultiplier: Number(process.env.MIN_WIN_MULTIPLIER ?? 1.01),
    // 7 Up Down has its own setting; it is 0.98 too since 2026-11-23 (it ran its own, higher edge, 0.85, before).
    get sevenUpDownRtp(): number {
      return runtimeSettings.rtp?.groups?.sevenUp ?? Number(process.env.SEVEN_UP_DOWN_RTP ?? 0.98);
    },
    // Win pays out at this multiple of the stake; win probability is derived
    // from rtp / winMultiplier so the long-run expected value matches rtp.
    winMultiplier: Number(process.env.GAME_WIN_MULTIPLIER ?? 2),
    // House edge of every crash game (Aviator, Rocket, Cricket X, Goal Rush,
    // Airship, Big Catch, Cosmonaut, Night Racer, Sky Jet incl. its jackpot)
    // and Vortex: 0.10 = players get 90% back over time (owner's request,
    // 2026-11-16; it was 0.15, and 0.25 before 2026-10-23). Each game shows it.
    get crashHouseEdge(): number {
      const rtp = runtimeSettings.rtp?.groups?.crash;
      return rtp !== undefined ? Math.round((1 - rtp) * 10000) / 10000 : Number(process.env.CRASH_HOUSE_EDGE ?? 0.1);
    },
    // Win Go result rule. Off: the number comes from the round's server
    // seed. On ("true"): the least-staked rule (winGoService.leastStakedNumber),
    // which the app's How to play shows from 1.0.24 — only turn it on once
    // that app version is out.
    winGoLeastStaked: process.env.WINGO_LEAST_STAKED === "true",
    // Win Go and Trx Win Go, a period with exactly one player (owner's request,
    // 2026-11-16): the least-money rule has nobody to weigh the bets against,
    // so the number is a normal random draw, except that this share of such
    // periods is taken by the House (the number that pays that player the
    // least). 0.4 = a Big/Small bet loses about 7 times in 10.
    winGoSoloHouseChance: Number(process.env.WINGO_SOLO_HOUSE_CHANCE ?? 0.4),
    // Same for K3, 5D and Jhandi Munda (least total payout wins) and Trx
    // Win Go (Win Go's least-staked rule): leastPayout.ts. Shown in the
    // app from 1.0.25; older apps are asked to update before they can bet.
    lotteryLeastPayout: process.env.LOTTERY_LEAST_PAYOUT === "true",
    // Same for the shared-table games (7 Up Down, Dragon Tiger, Andar Bahar,
    // Teen Patti, Roulette, Baccarat): the result that pays the least on all
    // bets wins. Shown in the app from 1.0.26.
    tableLeastPayout: process.env.TABLE_LEAST_PAYOUT === "true",
    // Teen Patti Club (real Teen Patti for 2 or 3 players): the house's rake, as a share of every pot, taken
    // whichever way a hand ends. 0.05 is the least it can be: the engine (teenPattiClubEngine.ts) never goes
    // below it, whatever is set here (owner's request, 2026-11-23: the house must always get at least 5%).
    teenPattiClubRake: Number(process.env.TEEN_PATTI_CLUB_RAKE ?? 0.05),
    // Most a single bet can pay out in any game, whatever the stake and
    // multiplier — bounds the house's worst single-bet loss. By default there
    // is no limit (NO_PAYOUT_LIMIT); the admin can set one from the panel.
    get maxPayout(): number {
      return runtimeSettings.maxPayout ?? Number(process.env.GAME_MAX_PAYOUT ?? NO_PAYOUT_LIMIT);
    },
  },

  tron: {
    // Trx Win Go reads its results from TRON blocks through a full node API.
    // TronGrid works without a key at low volume; set TRONGRID_API_KEY for
    // its higher rate limits.
    apiUrl: process.env.TRON_API_URL ?? "https://api.trongrid.io",
    apiKey: process.env.TRONGRID_API_KEY ?? "",
  },

  wallet: {
    // Self-service deposits stay off until a real payment provider is wired
    // in; until then the admin credits test balances from the panel.
    // Deposit bonus on a player's first and second deposits only:
    // min(amount * percent, cap). Credited straight into balance (so it's
    // immediately playable) but locked from withdrawal until
    // wageringMultiplier x the bonus is staked — see each game service
    // (e.g. vortexService.ts).
    firstDepositBonusPercent: Number(process.env.FIRST_DEPOSIT_BONUS_PERCENT ?? 0.07),
    secondDepositBonusPercent: Number(process.env.SECOND_DEPOSIT_BONUS_PERCENT ?? 0.05),
    firstDepositBonusCap: Number(process.env.FIRST_DEPOSIT_BONUS_CAP ?? 500),
    wageringMultiplier: Number(process.env.WAGERING_MULTIPLIER ?? 3),
    // Daily withdrawal limits, free withdrawals and the fee depend on the
    // player's VIP level: see VIP_LEVELS in vipService.ts.
  },
};
