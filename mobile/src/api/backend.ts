import { apiFetch } from './client';

/** What a round with only one player does in a least-rule game (backend soloRuleService.ts, Admin → Result Rules). */
export type SoloRule = { mode: 'RANDOM' | 'LEAST'; houseChancePercent: number };

export interface BackendUser {
  id: string;
  // Short public-facing account number ("UID" in the UI) — a 5-digit
  // number unique per account, separate from the internal `id` above.
  uid: number | null;
  phone: string | null;
  email: string | null;
  firstName: string;
  lastName: string;
  kycStatus: 'NOT_STARTED' | 'PENDING' | 'APPROVED' | 'REJECTED';
  isSelfExcluded: boolean;
  selfExclusionUntil: string | null;
  depositLimitDaily: string | null;
  depositLimitWeekly: string | null;
  depositLimitMonthly: string | null;
  role: 'USER' | 'ADMIN';
}

export interface AuthResult {
  user: BackendUser;
  token: string;
  isNewUser: boolean;
  /** ₹ given to a just-made account (Admin → Signup Bonus); 0 or missing when none. */
  signupBonus?: number;
}

export function fetchBackendMe() {
  return apiFetch<BackendUser>('/auth/me');
}

// --- Mobile number + password (a forgotten password is reset with a code texted to the number) ---

export function registerWithPassword(phone: string, password: string, inviteCode?: string) {
  return apiFetch<AuthResult>('/auth/phone/register', { method: 'POST', body: JSON.stringify({ phone, password, ...(inviteCode ? { inviteCode } : {}) }) });
}
export function loginWithPhonePassword(phone: string, password: string) {
  return apiFetch<AuthResult>('/auth/phone/login', { method: 'POST', body: JSON.stringify({ phone, password }) });
}
/** Forgot password, step 1: a reset code is texted to the number (sms false: it could not be texted, customer service gives it). */
export function askPasswordResetCode(phone: string) {
  return apiFetch<{ ok: true; sms: boolean }>('/auth/password/ask-admin', { method: 'POST', body: JSON.stringify({ phone }) });
}
/** Forgot password, step 2: the code the admin gave and the new password; signs the player in. */
export function resetPasswordWithCode(phone: string, code: string, password: string) {
  return apiFetch<AuthResult>('/auth/password/reset', { method: 'POST', body: JSON.stringify({ phone, code, password }) });
}
/** A signed-in player changes their own password (the current one is needed). */
export function changePassword(currentPassword: string, newPassword: string) {
  return apiFetch<{ ok: true }>('/auth/phone/change-password', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) });
}
/** Where a player who can't log in reaches customer service (works without logging in). */
export function fetchSupportContact() {
  return apiFetch<{ telegramUrl: string | null }>('/auth/support-contact');
}

export interface BackendWallet {
  id: string;
  balance: string;
  currency: string;
  lockedBonus: string;
  wageringRequired: string;
  wageringProgress: string;
  /** Money deposited (or credited) not staked in games yet: it can't be withdrawn until it is. */
  unplayedDeposit?: string;
  payoutAccountHolderName: string | null;
  payoutAccountNumber: string | null;
  payoutIfsc: string | null;
  hasPayoutAccount: boolean;
  firstDepositBonusClaimed: boolean;
  withdrawable: number;
  dailyWithdrawalLimit: number;
  remainingWithdrawalLimit: number;
  /** VIP terms for withdrawals (older servers leave these out). */
  vipLevel?: number;
  freeWithdrawalsPerDay?: number;
  freeWithdrawalsLeft?: number;
  withdrawalFee?: WithdrawalFee;
}

/** Charged on a withdrawal past the day's free ones: ₹flat + percent%, kept out of the payout. */
export type WithdrawalFee = { flat: number; percent: number };

/** "₹6", or "₹6 + 3%" while there is a percentage part. */
export const withdrawalFeeLabel = (fee: WithdrawalFee) => (fee.percent ? `₹${fee.flat} + ${fee.percent}%` : `₹${fee.flat}`);

export function withdrawalFeeFor(amount: number, fee: WithdrawalFee) {
  return Math.round((fee.flat + (amount * fee.percent) / 100) * 100) / 100;
}

export function fetchBackendWallet() {
  return apiFetch<BackendWallet>('/wallet');
}

export interface BackendTransaction {
  id: string;
  type:
    | 'DEPOSIT'
    | 'WITHDRAWAL'
    | 'BET_STAKE'
    | 'BET_PAYOUT'
    | 'BET_REFUND'
    | 'GAME_STAKE'
    | 'GAME_PAYOUT'
    | 'BONUS'
    | 'DEPOSIT_BONUS'
    | 'WITHDRAWAL_REVERSAL'
    | 'DEPOSIT_REVERSAL'
    | 'BALANCE_RESET';
  amount: string;
  status: 'PENDING' | 'COMPLETED' | 'FAILED';
  provider: string | null;
  createdAt: string;
}

export function fetchBackendTransactions() {
  return apiFetch<BackendTransaction[]>('/wallet/transactions');
}


/** What happened right after the request: paid, sent to the bank, refunded, or waiting for the admin (older servers leave it out). */
export type AutoPayoutStatus = 'COMPLETED' | 'SENT' | 'REFUNDED' | 'MANUAL';

export function withdrawFromWallet(amount: number) {
  return apiFetch<BackendWallet & { fee?: number; payout?: number; autoPayout?: AutoPayoutStatus }>('/wallet/withdraw', { method: 'POST', body: JSON.stringify({ amount }) });
}

export function setPayoutBankAccount(accountHolderName: string, accountNumber: string, ifsc: string) {
  return apiFetch<BackendWallet>('/wallet/payout-account', {
    method: 'PUT',
    body: JSON.stringify({ accountHolderName, accountNumber, ifsc }),
  });
}

export interface SupportTicketResult {
  id: string;
  topic: string;
  message: string | null;
  status: 'OPEN' | 'RESOLVED';
  createdAt: string;
}

export function escalateSupportTicket(topic: string, message?: string) {
  return apiFetch<SupportTicketResult>('/support/escalate', {
    method: 'POST',
    body: JSON.stringify({ topic, message }),
  });
}

/** Mints a short-lived, chat-scoped token for the Live Support web page
 * (see backend/public/chat.html) — deliberately not the user's full
 * session token, since this one gets opened in the device browser. */
export function startChatSession() {
  return apiFetch<{ chatToken: string }>('/support/chat/session', { method: 'POST' });
}

export function submitBackendKyc(documentType: string, documentReference: string) {
  return apiFetch('/kyc/submit', {
    method: 'POST',
    body: JSON.stringify({ documentType, documentReference }),
  });
}

export function setBackendDepositLimits(input: {
  depositLimitDaily?: number | null;
  depositLimitWeekly?: number | null;
  depositLimitMonthly?: number | null;
}) {
  return apiFetch('/responsible-gambling/deposit-limits', { method: 'PUT', body: JSON.stringify(input) });
}

export function selfExcludeBackend(days: number) {
  return apiFetch('/responsible-gambling/self-exclude', { method: 'POST', body: JSON.stringify({ days }) });
}

export interface FairnessStatus {
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
}

export function fetchFairnessStatus() {
  return apiFetch<FairnessStatus>('/games/fairness');
}

export function setFairnessClientSeed(clientSeed: string) {
  return apiFetch<FairnessStatus>('/games/fairness/client-seed', {
    method: 'PUT',
    body: JSON.stringify({ clientSeed }),
  });
}

export interface RotateSeedResult {
  revealedServerSeed: string;
  revealedServerSeedHash: string;
  newServerSeedHash: string;
}

export function rotateFairnessSeed() {
  return apiFetch<RotateSeedResult>('/games/fairness/rotate', { method: 'POST' });
}

export interface DailyBonusStatus {
  dailyStreak: number;
  lastDailyClaimAt: string | null;
  claimedToday: boolean;
}

export function fetchDailyBonusStatus() {
  return apiFetch<DailyBonusStatus>('/games/daily-bonus/status');
}

export interface DailyBonusClaimResult {
  streak: number;
  amount: number;
  newBalance: string;
}

export function claimBackendDailyBonus() {
  return apiFetch<DailyBonusClaimResult>('/games/daily-bonus/claim', { method: 'POST' });
}

// ---- Aviator --------------------------------------------------------------

export interface AviatorConfig {
  minStake: number;
  maxStake: number;
  maxPayout?: number;
  bettingDurationSeconds: number;
  resultPauseSeconds: number;
  growthRate: number;
  houseEdgePercent: number;
  minAutoCashout: number;
}

export function fetchAviatorConfig() {
  return apiFetch<AviatorConfig>('/aviator/config');
}

export type AviatorPhase = 'BETTING' | 'FLYING' | 'CRASHED';

export interface AviatorRoundView {
  periodNumber: string;
  bettingStartTime: string;
  flyStartTime: string;
  // Both null until the round actually crashes — derived from the secret
  // crash point, so the backend withholds them until then (see
  // aviatorService.ts's getCurrentRoundView).
  crashTime: string | null;
  endTime: string | null;
  serverSeedHash: string;
  phase: AviatorPhase;
  multiplier: number;
  crashMultiplier: number | null;
  /** Server clock at the time of the response. */
  serverTime?: string;
}

/**
 * For a crash game's current round, polled several times a second: a reply
 * that hangs is given up on after 3 s, so the next poll goes out instead of
 * the game waiting on it.
 */
export async function fetchRound<T>(path: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    return await apiFetch<T>(path, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export function fetchAviatorCurrentRound() {
  return fetchRound<AviatorRoundView>('/aviator/current');
}

export interface AviatorHistoryEntry {
  periodNumber: string;
  bettingStartTime: string;
  crashMultiplier: number;
  serverSeed: string;
  serverSeedHash: string;
}

export function fetchAviatorHistory(limit = 30) {
  return apiFetch<AviatorHistoryEntry[]>(`/aviator/history?limit=${limit}`);
}

export interface AviatorBetResult {
  id: string;
  roundId: string;
  userId: string;
  amount: string;
  autoCashoutAt: string | null;
  cashoutMultiplier: string | null;
  status: 'PENDING' | 'WON' | 'LOST';
  payout: string;
  createdAt: string;
}

export function placeAviatorBet(amount: number, autoCashoutAt?: number) {
  return apiFetch<AviatorBetResult>('/aviator/bet', {
    method: 'POST',
    body: JSON.stringify({ amount, autoCashoutAt }),
  });
}

export function cashOutAviatorBet(betId: string) {
  return apiFetch<{ multiplier: number; payout: number }>('/aviator/cashout', {
    method: 'POST',
    body: JSON.stringify({ betId }),
  });
}

export function fetchAviatorMyCurrentBet() {
  return apiFetch<AviatorBetResult | null>('/aviator/my-current-bet');
}

export interface AviatorMyBet extends AviatorBetResult {
  round: {
    periodNumber: string;
    crashMultiplier: string;
    settled: boolean;
  };
}

export function fetchAviatorMyBets() {
  return apiFetch<AviatorMyBet[]>('/aviator/my-bets');
}

// Every player's bet on a round, masked to just first+last letter of
// their name (e.g. "m***l") — never phone/email/uid.
export interface AviatorPublicBet {
  id: string;
  player: string;
  amount: string;
  cashoutMultiplier: string | null;
  payout: string;
  status: 'PENDING' | 'WON' | 'LOST';
  createdAt: string;
}

export function fetchAviatorRoundBets(periodNumber: string, limit = 100) {
  return apiFetch<AviatorPublicBet[]>(
    `/aviator/round-bets?periodNumber=${encodeURIComponent(periodNumber)}&limit=${limit}`
  );
}

export type AviatorTopPeriod = 'day' | 'month' | 'year';

export interface AviatorTopBet extends AviatorPublicBet {
  /** The round it was won in; the crash point is null while that round is still flying. */
  round?: { periodNumber: string; crashMultiplier: string | null };
}

/** The highest cash-outs ('x') or the biggest wins ('win') of the last day, month or year. */
export function fetchAviatorTopBets(sort: 'x' | 'win', period: AviatorTopPeriod, limit = 30) {
  return apiFetch<AviatorTopBet[]>(`/aviator/top-bets?sort=${sort}&period=${period}&limit=${limit}`);
}

export interface AviatorTopRound {
  periodNumber: string;
  bettingStartTime: string;
  crashMultiplier: string;
}

export function fetchAviatorTopRounds(period: AviatorTopPeriod, limit = 30) {
  return apiFetch<AviatorTopRound[]>(`/aviator/top-rounds?period=${period}&limit=${limit}`);
}

export interface AviatorRoundInfo {
  periodNumber: string;
  bettingStartTime: string;
  serverSeedHash: string;
  /** Both null while the plane is still flying. */
  serverSeed: string | null;
  crashMultiplier: string | null;
}

export function fetchAviatorRoundInfo(periodNumber: string) {
  return apiFetch<AviatorRoundInfo>(`/aviator/round/${encodeURIComponent(periodNumber)}`);
}

// ---- Chicken Road ----------------------------------------------------
// Unlike Aviator/Win Go there's no shared round — each play is its own
// private round the player steps through and cashes out (or busts) on
// their own.

export type ChickenRoadDifficulty = 'EASY' | 'MEDIUM' | 'HARD' | 'HARDCORE';

export interface ChickenRoadDifficultyConfig {
  difficulty: ChickenRoadDifficulty;
  steps: number;
  multipliers: number[];
}

export interface ChickenRoadConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  difficulties: ChickenRoadDifficultyConfig[];
}

export interface ChickenRoadRound {
  id: string;
  userId: string;
  difficulty: ChickenRoadDifficulty;
  stake: string;
  currentStep: number;
  multiplier: string;
  payout: string;
  status: 'PENDING' | 'WON' | 'LOST' | 'VOID';
  serverSeedHash: string;
  createdAt: string;
  settledAt: string | null;
}

export function fetchChickenRoadConfig() {
  return apiFetch<ChickenRoadConfig>('/chicken-road/config');
}

export function fetchChickenRoadCurrent() {
  return apiFetch<ChickenRoadRound | null>('/chicken-road/current');
}

export function fetchChickenRoadHistory(limit = 30) {
  return apiFetch<ChickenRoadRound[]>(`/chicken-road/my-history?limit=${limit}`);
}

export function startChickenRoadRound(stake: number, difficulty: ChickenRoadDifficulty) {
  return apiFetch<ChickenRoadRound>('/chicken-road/start', {
    method: 'POST',
    body: JSON.stringify({ stake, difficulty }),
  });
}

export function advanceChickenRoadStep(roundId: string) {
  return apiFetch<{ round: ChickenRoadRound; busted: boolean }>('/chicken-road/advance', {
    method: 'POST',
    body: JSON.stringify({ roundId }),
  });
}

export function cashOutChickenRoadRound(roundId: string) {
  return apiFetch<ChickenRoadRound>('/chicken-road/cashout', {
    method: 'POST',
    body: JSON.stringify({ roundId }),
  });
}

// ---------- Penalty Hero ----------

export type PenaltyDifficulty = 'EASY' | 'MEDIUM' | 'HARD' | 'EXPERT';

export interface PenaltyConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  rtpPercent: number;
  zones: number;
  kicks: number;
  difficulties: { difficulty: PenaltyDifficulty; cover: number; multipliers: number[] }[];
}

/** One kick: the zone shot at (row * 3 + col, top row first), the zones the keeper covered, where he dived. */
export interface PenaltyShot {
  zone: number;
  covered: number[];
  dive: number;
  saved: boolean;
}

export interface PenaltyRound {
  id: string;
  difficulty: PenaltyDifficulty;
  stake: string;
  goals: number;
  multiplier: string;
  payout: string;
  status: 'PENDING' | 'WON' | 'LOST' | 'VOID';
  shots: PenaltyShot[];
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
  settledAt: string | null;
}

export function fetchPenaltyConfig() {
  return apiFetch<PenaltyConfig>('/penalty/config');
}

export function fetchPenaltyCurrent() {
  return apiFetch<PenaltyRound | null>('/penalty/current');
}

export function fetchPenaltyHistory(limit = 30) {
  return apiFetch<PenaltyRound[]>(`/penalty/my-history?limit=${limit}`);
}

export function startPenaltyRound(stake: number, difficulty: PenaltyDifficulty) {
  return apiFetch<PenaltyRound>('/penalty/start', { method: 'POST', body: JSON.stringify({ stake, difficulty }) });
}

export function kickPenalty(roundId: string, zone: number) {
  return apiFetch<{ round: PenaltyRound; shot: PenaltyShot }>('/penalty/kick', { method: 'POST', body: JSON.stringify({ roundId, zone }) });
}

export function cashOutPenalty(roundId: string) {
  return apiFetch<PenaltyRound>('/penalty/cashout', { method: 'POST', body: JSON.stringify({ roundId }) });
}

// ---------- Lucky Cups ----------

export interface CupsConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  rtpPercent: number;
  cups: number;
  rounds: number;
  modes: { balls: number; multipliers: number[] }[];
}

/** One pick: the cup chosen (0 left, 1 middle, 2 right) and the cups that hid the balls. */
export interface CupPick {
  cup: number;
  ballCups: number[];
  won: boolean;
}

export interface CupsRound {
  id: string;
  balls: number;
  stake: string;
  wins: number;
  multiplier: string;
  payout: string;
  status: 'PENDING' | 'WON' | 'LOST' | 'VOID';
  picks: CupPick[];
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
  settledAt: string | null;
}

export function fetchCupsConfig() {
  return apiFetch<CupsConfig>('/lucky-cups/config');
}

export function fetchCupsCurrent() {
  return apiFetch<CupsRound | null>('/lucky-cups/current');
}

export function fetchCupsHistory(limit = 30) {
  return apiFetch<CupsRound[]>(`/lucky-cups/my-history?limit=${limit}`);
}

export function startCupsRound(stake: number, balls: number) {
  return apiFetch<CupsRound>('/lucky-cups/start', { method: 'POST', body: JSON.stringify({ stake, balls }) });
}

export function pickCup(roundId: string, cup: number) {
  return apiFetch<{ round: CupsRound; pick: CupPick }>('/lucky-cups/pick', { method: 'POST', body: JSON.stringify({ roundId, cup }) });
}

export function cashOutCups(roundId: string) {
  return apiFetch<CupsRound>('/lucky-cups/cashout', { method: 'POST', body: JSON.stringify({ roundId }) });
}

// ---------- Bomb Squad ----------

export interface BombConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  rtpPercent: number;
  wires: number;
  modes: { live: number; multipliers: number[] }[];
}

export interface BombRound {
  id: string;
  live: number;
  stake: string;
  /** Wires cut so far, in order (0-7). */
  cuts: number[];
  safeCuts: number;
  multiplier: string;
  payout: string;
  status: 'PENDING' | 'WON' | 'LOST' | 'VOID';
  /** Only once the round is over. */
  liveWires?: number[];
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
  settledAt: string | null;
}

export function fetchBombConfig() {
  return apiFetch<BombConfig>('/bomb-squad/config');
}

export function fetchBombCurrent() {
  return apiFetch<BombRound | null>('/bomb-squad/current');
}

export function fetchBombHistory(limit = 30) {
  return apiFetch<BombRound[]>(`/bomb-squad/my-history?limit=${limit}`);
}

export function startBombRound(stake: number, live: number) {
  return apiFetch<BombRound>('/bomb-squad/start', { method: 'POST', body: JSON.stringify({ stake, live }) });
}

export function cutBombWire(roundId: string, wire: number) {
  return apiFetch<{ round: BombRound; boom: boolean }>('/bomb-squad/cut', { method: 'POST', body: JSON.stringify({ roundId, wire }) });
}

export function cashOutBomb(roundId: string) {
  return apiFetch<BombRound>('/bomb-squad/cashout', { method: 'POST', body: JSON.stringify({ roundId }) });
}

// ---------- Vault Heist ----------

export interface VaultConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  rtpPercent: number;
  digits: number;
  locks: number;
  modes: { alarms: number; multipliers: number[] }[];
}

/** One try at a lock: the digit dialled, that lock's alarm digits, and whether it cracked. */
export interface VaultTry {
  digit: number;
  alarmDigits: number[];
  ok: boolean;
}

export interface VaultRound {
  id: string;
  alarms: number;
  stake: string;
  cracked: number;
  multiplier: string;
  payout: string;
  status: 'PENDING' | 'WON' | 'LOST' | 'VOID';
  tries: VaultTry[];
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
  settledAt: string | null;
}

export function fetchVaultConfig() {
  return apiFetch<VaultConfig>('/vault-heist/config');
}

export function fetchVaultCurrent() {
  return apiFetch<VaultRound | null>('/vault-heist/current');
}

export function fetchVaultHistory(limit = 30) {
  return apiFetch<VaultRound[]>(`/vault-heist/my-history?limit=${limit}`);
}

export function startVaultRound(stake: number, alarms: number) {
  return apiFetch<VaultRound>('/vault-heist/start', { method: 'POST', body: JSON.stringify({ stake, alarms }) });
}

export function crackVaultLock(roundId: string, digit: number) {
  return apiFetch<{ round: VaultRound; attempt: VaultTry }>('/vault-heist/crack', { method: 'POST', body: JSON.stringify({ roundId, digit }) });
}

export function cashOutVault(roundId: string) {
  return apiFetch<VaultRound>('/vault-heist/cashout', { method: 'POST', body: JSON.stringify({ roundId }) });
}

// ---------- Treasure Dig ----------

export interface TreasureConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  rtpPercent: number;
  mounds: number;
  modes: { crabs: number; multipliers: number[] }[];
}

export interface TreasureRound {
  id: string;
  crabs: number;
  stake: string;
  /** Mounds dug so far, in order (0-15, row by row). */
  digs: number[];
  treasures: number;
  multiplier: string;
  payout: string;
  status: 'PENDING' | 'WON' | 'LOST' | 'VOID';
  /** What 0, 1, 2, ... finds pay in this round: it keeps the multipliers it started with. (Not in the history.) */
  multipliers?: number[];
  /** Only once the round is over. */
  crabMounds?: number[];
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
  settledAt: string | null;
}

export function fetchTreasureConfig() {
  return apiFetch<TreasureConfig>('/treasure-dig/config');
}

export function fetchTreasureCurrent() {
  return apiFetch<TreasureRound | null>('/treasure-dig/current');
}

export function fetchTreasureHistory(limit = 30) {
  return apiFetch<TreasureRound[]>(`/treasure-dig/my-history?limit=${limit}`);
}

export function startTreasureRound(stake: number, crabs: number) {
  return apiFetch<TreasureRound>('/treasure-dig/start', { method: 'POST', body: JSON.stringify({ stake, crabs }) });
}

export function digTreasureMound(roundId: string, mound: number) {
  return apiFetch<{ round: TreasureRound; crab: boolean }>('/treasure-dig/dig', { method: 'POST', body: JSON.stringify({ roundId, mound }) });
}

export function cashOutTreasure(roundId: string) {
  return apiFetch<TreasureRound>('/treasure-dig/cashout', { method: 'POST', body: JSON.stringify({ roundId }) });
}

// ---------- Lucky Wheel ----------

export type WheelRisk = 'LOW' | 'MEDIUM' | 'HIGH';

export interface WheelConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  rtpPercent: number;
  segments: number;
  /** Each risk level's multipliers, clockwise from the top. */
  wheels: { risk: WheelRisk; segments: number[]; rtpPercent: number }[];
}

export interface WheelSpinRow {
  id: string;
  risk: WheelRisk;
  stake: string;
  segment: number;
  multiplier: string;
  payout: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}

export function fetchWheelConfig() {
  return apiFetch<WheelConfig>('/lucky-wheel/config');
}

export function spinLuckyWheel(stake: number, risk: WheelRisk) {
  return apiFetch<WheelSpinRow>('/lucky-wheel/spin', { method: 'POST', body: JSON.stringify({ stake, risk }) });
}

export function fetchWheelHistory(limit = 30) {
  return apiFetch<WheelSpinRow[]>(`/lucky-wheel/my-history?limit=${limit}`);
}

// ---------- Scratch Card ----------

export interface ScratchConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  rtpPercent: number;
  panels: number;
  /** The prize table, lowest first; `chance` is the chance a ticket carries that prize. */
  symbols: { key: string; multiplier: number; chance: number }[];
}

export interface ScratchTicketRow {
  id: string;
  stake: string;
  /** The nine panels' symbols (indices into `symbols`), left to right, top to bottom. */
  panels: number[];
  /** The symbol shown three times, or -1 for no win. */
  prize: number;
  multiplier: string;
  payout: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}

export function fetchScratchConfig() {
  return apiFetch<ScratchConfig>('/scratch-card/config');
}

export function buyScratchTicket(stake: number) {
  return apiFetch<ScratchTicketRow>('/scratch-card/buy', { method: 'POST', body: JSON.stringify({ stake }) });
}

export function fetchScratchHistory(limit = 30) {
  return apiFetch<ScratchTicketRow[]>(`/scratch-card/my-history?limit=${limit}`);
}

// ---------- Dice Duel ----------

export type DuelPick = 'PLAYER' | 'HOUSE' | 'TIE';

export interface DiceDuelConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  /** Each pick's pay (stake included), its chance and its exact return. */
  picks: { pick: DuelPick; multiplier: number; chance: number; rtpPercent: number }[];
}

export interface DiceDuelBetRow {
  id: string;
  stake: string;
  pick: DuelPick;
  playerDice: number[];
  houseDice: number[];
  outcome: DuelPick;
  multiplier: string;
  payout: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}

export function fetchDiceDuelConfig() {
  return apiFetch<DiceDuelConfig>('/dice-duel/config');
}

export function playDiceDuel(stake: number, pick: DuelPick) {
  return apiFetch<DiceDuelBetRow>('/dice-duel/play', { method: 'POST', body: JSON.stringify({ stake, pick }) });
}

export function fetchDiceDuelHistory(limit = 30) {
  return apiFetch<DiceDuelBetRow[]>(`/dice-duel/my-history?limit=${limit}`);
}

// ---------- Color Ball ----------

export type BallColor = 'RED' | 'BLUE' | 'GREEN' | 'GOLD';

export interface ColorBallConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  /** The drum: ball n (1-20) has colour balls[n - 1]. */
  balls: BallColor[];
  /** Each colour's ball count, pay (stake included) and exact return. */
  colors: { color: BallColor; balls: number; multiplier: number; rtpPercent: number }[];
}

export interface ColorBallBetRow {
  id: string;
  stake: string;
  pick: BallColor;
  ball: number;
  color: BallColor;
  multiplier: string;
  payout: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}

export function fetchColorBallConfig() {
  return apiFetch<ColorBallConfig>('/color-ball/config');
}

export function playColorBall(stake: number, pick: BallColor) {
  return apiFetch<ColorBallBetRow>('/color-ball/play', { method: 'POST', body: JSON.stringify({ stake, pick }) });
}

export function fetchColorBallHistory(limit = 30) {
  return apiFetch<ColorBallBetRow[]>(`/color-ball/my-history?limit=${limit}`);
}

// ---------- Fortune 6 ----------

export interface FortuneSixConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  numbers: number;
  drawn: number;
  picks: number;
  rtpPercent: number;
  /** Share of tickets that are a ⭐ House ticket (the ticket loses). */
  houseChancePercent?: number;
  /** What a ticket pays when its 6th number is drawn at each position, and the chance a ticket wins that (House tickets lose). */
  pays: { position: number; multiplier: number; chance: number }[];
}

export interface FortuneSixBetRow {
  id: string;
  stake: string;
  picks: number[];
  /** The 35 balls in draw order. */
  drawn: number[];
  /** Position (6-35) of the ball that completed the ticket, or null (not completed, or a House ticket). */
  position: number | null;
  /** ⭐ House ticket: lost, whatever was drawn (the balls are still drawn, for checking the seeds). */
  house?: boolean;
  multiplier: string;
  payout: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}

export function fetchFortuneSixConfig() {
  return apiFetch<FortuneSixConfig>('/fortune-six/config');
}

export function playFortuneSix(stake: number, picks: number[]) {
  return apiFetch<FortuneSixBetRow>('/fortune-six/play', { method: 'POST', body: JSON.stringify({ stake, picks }) });
}

export function fetchFortuneSixHistory(limit = 30) {
  return apiFetch<FortuneSixBetRow[]>(`/fortune-six/my-history?limit=${limit}`);
}

export interface UpiDepositStatus {
  enabled: boolean;
  testMode: boolean;
  gateway: 'stockpay' | null;
  gatewayName: string | null;
  reason: string | null;
  min?: number;
  max?: number;
  currency?: string;
}
export interface UpiDepositResult {
  status: 'COMPLETED' | 'FAILED' | 'PENDING';
  amount: number;
  bonus: number;
  alreadyCredited: boolean;
}
export function fetchUpiDepositStatus() {
  return apiFetch<UpiDepositStatus>('/wallet/upi/status');
}
export function startUpiCheckout(amount: number) {
  return apiFetch<{ sessionId: string; url: string }>('/wallet/upi/checkout', { method: 'POST', body: JSON.stringify({ amount }) });
}
/** Settles this player's open UPI payments (or just `sessionId`) with StockPay. */
export function confirmUpiDeposits(sessionId?: string) {
  return apiFetch<{ results: UpiDepositResult[] }>('/wallet/upi/confirm', { method: 'POST', body: JSON.stringify(sessionId ? { sessionId } : {}) });
}

/**
 * What this player's next deposit earns: the admin's slabs ("₹min or more ->
 * +₹bonus"), or with none set the default percent (capped). Only a preview;
 * the server works the bonus out itself when the money arrives.
 */
export interface DepositBonusInfo {
  tiers: { min: number; bonus: number }[];
  percent: number;
  cap: number;
  firstOnly: boolean;
  /** The Deposit screen's amount buttons, set in the admin panel (older servers leave it out). */
  amounts?: number[];
  /** This player's next deposit is their first (its own, usually bigger, bonus). */
  firstDeposit?: boolean;
  wageringMultiplier: number;
}
export function fetchDepositBonus() {
  return apiFetch<DepositBonusInfo>('/wallet/deposit-bonus');
}

export interface MinesConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  tiles: number;
  minMines: number;
  maxMines: number;
  // multipliers[mineCount][safeTilesRevealed]
  multipliers: Record<string, number[]>;
}

export interface MinesRound {
  id: string;
  userId: string;
  stake: string;
  mineCount: number;
  revealed: number[];
  // Only present once the round has ended.
  minePositions?: number[];
  multiplier: string;
  payout: string;
  status: 'PENDING' | 'WON' | 'LOST' | 'VOID';
  serverSeedHash: string;
  createdAt: string;
  settledAt: string | null;
}

export function fetchMinesConfig() {
  return apiFetch<MinesConfig>('/mines/config');
}

export function fetchMinesCurrent() {
  return apiFetch<MinesRound | null>('/mines/current');
}

export function fetchMinesHistory(limit = 30) {
  return apiFetch<MinesRound[]>(`/mines/my-history?limit=${limit}`);
}

export function startMinesRound(stake: number, mineCount: number) {
  return apiFetch<MinesRound>('/mines/start', {
    method: 'POST',
    body: JSON.stringify({ stake, mineCount }),
  });
}

export function revealMinesTile(roundId: string, tile: number) {
  return apiFetch<{ round: MinesRound; hitMine: boolean }>('/mines/reveal', {
    method: 'POST',
    body: JSON.stringify({ roundId, tile }),
  });
}

export function cashOutMinesRound(roundId: string) {
  return apiFetch<MinesRound>('/mines/cashout', {
    method: 'POST',
    body: JSON.stringify({ roundId }),
  });
}

// ---- 7 Up Down ----

export type SevenUpDownArea = 'DOWN' | 'SEVEN' | 'UP' | 'N2' | 'N3' | 'N4' | 'N5' | 'N6' | 'N8' | 'N9' | 'N10' | 'N11' | 'N12';

export interface SevenUpDownConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  roundSeconds: number;
  betSeconds: number;
  resultAtSeconds: number;
  multipliers: Record<SevenUpDownArea, number>;
  /** LEAST_PAYOUT: the result is whatever pays the least on all players' bets. */
  /** The tax already taken in the odds shown (the fair odds less this %), as in Win Go. */
  taxPercent?: number;
  resultRule?: 'SEED' | 'LEAST_PAYOUT';
  /** A round with only one player (Admin → Result Rules): its own random result with the House taking a share, or the least rule. */
  soloRule?: SoloRule;
}

export interface SevenUpDownRoundView {
  periodNumber: string;
  startTime: string;
  betEndTime: string;
  resultTime: string;
  endTime: string;
  serverTime: string;
  phase: 'BETTING' | 'ROLLING' | 'RESULT';
  serverSeedHash: string;
  dice: [number, number] | null;
  total: number | null;
  serverSeed: string | null;
}

export interface SevenUpDownBet {
  id: string;
  area: SevenUpDownArea;
  amount: string;
  multiplier: string;
  status: 'PENDING' | 'WON' | 'LOST' | 'VOID';
  payout: string;
}

export interface SevenUpDownHistoryEntry {
  periodNumber: string;
  dice1: number;
  dice2: number;
  total: number;
}

export function fetchSevenUpDownConfig() {
  return apiFetch<SevenUpDownConfig>('/seven-up-down/config');
}

export function fetchSevenUpDownCurrent() {
  return apiFetch<SevenUpDownRoundView>('/seven-up-down/current');
}

export function fetchSevenUpDownHistory(limit = 100) {
  return apiFetch<SevenUpDownHistoryEntry[]>(`/seven-up-down/history?limit=${limit}`);
}

export function placeSevenUpDownBets(bets: { area: SevenUpDownArea; amount: number }[]) {
  return apiFetch<{ periodNumber: string; bets: SevenUpDownBet[] }>('/seven-up-down/bet', {
    method: 'POST',
    body: JSON.stringify({ bets }),
  });
}

export function cancelSevenUpDownBets(betIds?: string[]) {
  return apiFetch<{ cancelled: string[]; refund: number }>('/seven-up-down/cancel', {
    method: 'POST',
    body: JSON.stringify(betIds ? { betIds } : {}),
  });
}

export function fetchSevenUpDownMyRound(periodNumber?: string) {
  const q = periodNumber ? `?periodNumber=${encodeURIComponent(periodNumber)}` : '';
  return apiFetch<{ periodNumber: string | null; bets: SevenUpDownBet[] }>(`/seven-up-down/my-round${q}`);
}

// ---- Plinko ----

export type PlinkoRisk = 'LOW' | 'MEDIUM' | 'HIGH';

export interface PlinkoConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  minRows: number;
  maxRows: number;
  risks: PlinkoRisk[];
  rtpPercent: number;
  // multipliers[risk][rows] = payout for each landing slot, left to right
  multipliers: Record<PlinkoRisk, Record<string, number[]>>;
}

export interface PlinkoBet {
  id: string;
  stake: string;
  rows: number;
  risk: PlinkoRisk;
  path: number[]; // 0 = bounced left, 1 = bounced right, one per row
  slot: number;
  multiplier: string;
  payout: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}

export function fetchPlinkoConfig() {
  return apiFetch<PlinkoConfig>('/plinko/config');
}

export function dropPlinkoBall(stake: number, rows: number, risk: PlinkoRisk) {
  return apiFetch<PlinkoBet>('/plinko/drop', {
    method: 'POST',
    body: JSON.stringify({ stake, rows, risk }),
  });
}

export function fetchPlinkoHistory(limit = 30) {
  return apiFetch<PlinkoBet[]>(`/plinko/my-history?limit=${limit}`);
}

// ---- Dragon Tiger ----

export type DragonTigerArea = 'DRAGON' | 'TIE' | 'TIGER' | 'SUITED_TIE';
export type CardSuit = 'S' | 'H' | 'C' | 'D';
export interface PlayingCard {
  rank: number; // 1 = A ... 13 = K
  suit: CardSuit;
}

export interface DragonTigerConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  roundSeconds: number;
  betSeconds: number;
  resultAtSeconds: number;
  rtpPercent: number;
  multipliers: Record<DragonTigerArea, number>;
  /** LEAST_PAYOUT: the result is whatever pays the least on all players' bets. */
  /** The tax already taken in the odds shown (the fair odds less this %), as in Win Go. */
  taxPercent?: number;
  resultRule?: 'SEED' | 'LEAST_PAYOUT';
  /** A round with only one player (Admin → Result Rules): its own random result with the House taking a share, or the least rule. */
  soloRule?: SoloRule;
}

export interface DragonTigerRoundView {
  periodNumber: string;
  startTime: string;
  betEndTime: string;
  resultTime: string;
  endTime: string;
  serverTime: string;
  phase: 'BETTING' | 'DEALING' | 'RESULT';
  serverSeedHash: string;
  dragon: PlayingCard | null;
  tiger: PlayingCard | null;
  winner: 'DRAGON' | 'TIGER' | 'TIE' | null;
  suitedTie: boolean | null;
  serverSeed: string | null;
}

export interface DragonTigerBet {
  id: string;
  area: DragonTigerArea;
  amount: string;
  multiplier: string;
  status: 'PENDING' | 'WON' | 'LOST' | 'VOID';
  payout: string;
}

export interface DragonTigerHistoryEntry {
  periodNumber: string;
  dragon: PlayingCard;
  tiger: PlayingCard;
  winner: 'DRAGON' | 'TIGER' | 'TIE';
  suitedTie: boolean;
}

export function fetchDragonTigerConfig() {
  return apiFetch<DragonTigerConfig>('/dragon-tiger/config');
}

export function fetchDragonTigerCurrent() {
  return apiFetch<DragonTigerRoundView>('/dragon-tiger/current');
}

export function fetchDragonTigerHistory(limit = 100) {
  return apiFetch<DragonTigerHistoryEntry[]>(`/dragon-tiger/history?limit=${limit}`);
}

export function placeDragonTigerBets(bets: { area: DragonTigerArea; amount: number }[]) {
  return apiFetch<{ periodNumber: string; bets: DragonTigerBet[] }>('/dragon-tiger/bet', {
    method: 'POST',
    body: JSON.stringify({ bets }),
  });
}

export function cancelDragonTigerBets(betIds?: string[]) {
  return apiFetch<{ cancelled: string[]; refund: number }>('/dragon-tiger/cancel', {
    method: 'POST',
    body: JSON.stringify(betIds ? { betIds } : {}),
  });
}

export function fetchDragonTigerMyRound(periodNumber?: string) {
  const q = periodNumber ? `?periodNumber=${encodeURIComponent(periodNumber)}` : '';
  return apiFetch<{ periodNumber: string | null; bets: DragonTigerBet[] }>(`/dragon-tiger/my-round${q}`);
}

export type VortexElement = 'WATER' | 'EARTH' | 'FIRE';
export type VortexSymbol = VortexElement | 'WIND' | 'SKULL';

export interface VortexRingConfig {
  element: VortexElement;
  /** What each section is worth (x the bet), first to last. */
  ladder: number[];
  /** Paid at once (x the bet) for a hit on the full ring; 0 for Fire, whose full ring opens the bonus. */
  bonus: number;
  /** Chance (%) of this element by how many of its sections are filled. */
  chances: number[];
}

export interface VortexConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  rtpPercent: number;
  maxSpins: number;
  /** Chances (%) on the first spin of a round, the one that takes the bet. */
  startChances: Record<VortexSymbol, number>;
  windChancePercent: number;
  skullChancePercent: number;
  firePremiums: number[];
  rings: VortexRingConfig[];
}

export interface VortexRound {
  id: string;
  userId: string;
  /** The bet, taken on the round's first spin (the spins after it are free). */
  stake: string;
  totalStake: string;
  water: number;
  earth: number;
  fire: number;
  spins: number;
  /** What the board is worth now (x the bet). */
  multiplier: string;
  /** Paid so far in this round. */
  payout: string;
  status: 'PENDING' | 'WON' | 'LOST' | 'VOID';
  endReason: string | null;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
  settledAt: string | null;
  /** Chances (%) of the next spin: on this board, or a new round's once this one ended. */
  nextChances?: Record<VortexSymbol, number>;
}

export interface VortexSpinResult {
  round: VortexRound;
  symbol: VortexSymbol;
  before: { water: number; earth: number; fire: number };
  /** Paid at once by this spin (a full ring's bonus). */
  instant: number;
  /** The Fire bonus's pick, when this spin opened it. */
  premium: number | null;
  /** Paid because the round ended by itself with sections on the board. */
  cashedOut: number;
  /** The wallet after this spin. */
  balance: number;
}

export interface VortexPayoutResult {
  round: VortexRound;
  paid: number;
  balance: number;
}

export function fetchVortexConfig() {
  return apiFetch<VortexConfig>('/vortex/v2/config');
}

export function fetchVortexCurrent() {
  return apiFetch<{ round: VortexRound | null; legacyPayout: number }>('/vortex/v2/current');
}

export function fetchVortexHistory(limit = 30) {
  return apiFetch<VortexRound[]>(`/vortex/v2/history?limit=${limit}`);
}

/** One spin at `stake`; a round in play keeps the bet it started with. */
export function spinVortex(stake: number) {
  return apiFetch<VortexSpinResult>('/vortex/v2/spin', { method: 'POST', body: JSON.stringify({ stake }) });
}

export function cashOutVortex(roundId: string) {
  return apiFetch<VortexPayoutResult>('/vortex/v2/cashout', { method: 'POST', body: JSON.stringify({ roundId }) });
}

export function partPayoutVortex(roundId: string) {
  return apiFetch<VortexPayoutResult>('/vortex/v2/part-payout', { method: 'POST', body: JSON.stringify({ roundId }) });
}

export type AndarBaharArea = 'ANDAR' | 'BAHAR' | 'C1_5' | 'C6_10' | 'C11_15' | 'C16_25' | 'C26_35' | 'C36_49';

export interface AndarBaharConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  roundSeconds: number;
  betSeconds: number;
  resultAtSeconds: number;
  rtpPercent: number;
  multipliers: Record<AndarBaharArea, number>;
  /** LEAST_PAYOUT: the result is whatever pays the least on all players' bets. */
  /** The tax already taken in the odds shown (the fair odds less this %), as in Win Go. */
  taxPercent?: number;
  resultRule?: 'SEED' | 'LEAST_PAYOUT';
  /** A round with only one player (Admin → Result Rules): its own random result with the House taking a share, or the least rule. */
  soloRule?: SoloRule;
}

export interface AndarBaharRoundView {
  periodNumber: string;
  startTime: string;
  betEndTime: string;
  resultTime: string;
  endTime: string;
  serverTime: string;
  phase: 'BETTING' | 'DEALING' | 'RESULT';
  serverSeedHash: string;
  joker: PlayingCard | null;
  cards: PlayingCard[] | null;
  winner: 'ANDAR' | 'BAHAR' | null;
  totalCards: number | null;
  serverSeed: string | null;
}

export interface AndarBaharBet {
  id: string;
  area: AndarBaharArea;
  amount: string;
  multiplier: string;
  status: 'PENDING' | 'WON' | 'LOST' | 'VOID';
  payout: string;
}

export interface AndarBaharHistoryEntry {
  periodNumber: string;
  joker: PlayingCard;
  winner: 'ANDAR' | 'BAHAR';
  totalCards: number;
}

export function fetchAndarBaharConfig() {
  return apiFetch<AndarBaharConfig>('/andar-bahar/config');
}

export function fetchAndarBaharCurrent() {
  return apiFetch<AndarBaharRoundView>('/andar-bahar/current');
}

export function fetchAndarBaharHistory(limit = 100) {
  return apiFetch<AndarBaharHistoryEntry[]>(`/andar-bahar/history?limit=${limit}`);
}

export function placeAndarBaharBets(bets: { area: AndarBaharArea; amount: number }[]) {
  return apiFetch<{ periodNumber: string; bets: AndarBaharBet[] }>('/andar-bahar/bet', {
    method: 'POST',
    body: JSON.stringify({ bets }),
  });
}

export function cancelAndarBaharBets(betIds?: string[]) {
  return apiFetch<{ cancelled: string[]; refund: number }>('/andar-bahar/cancel', {
    method: 'POST',
    body: JSON.stringify(betIds ? { betIds } : {}),
  });
}

export function fetchAndarBaharMyRound(periodNumber?: string) {
  const q = periodNumber ? `?periodNumber=${encodeURIComponent(periodNumber)}` : '';
  return apiFetch<{ periodNumber: string | null; bets: AndarBaharBet[] }>(`/andar-bahar/my-round${q}`);
}

export type TeenPattiArea = 'PLAYER_A' | 'PLAYER_B' | 'TIE';

export interface TeenPattiConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  roundSeconds: number;
  betSeconds: number;
  resultAtSeconds: number;
  rtpPercent: number;
  multipliers: Record<TeenPattiArea, number>;
  /** LEAST_PAYOUT: the result is whatever pays the least on all players' bets. */
  /** The tax already taken in the odds shown (the fair odds less this %), as in Win Go. */
  taxPercent?: number;
  resultRule?: 'SEED' | 'LEAST_PAYOUT';
  /** A round with only one player (Admin → Result Rules): its own random result with the House taking a share, or the least rule. */
  soloRule?: SoloRule;
}

export interface TeenPattiRoundView {
  periodNumber: string;
  startTime: string;
  betEndTime: string;
  resultTime: string;
  endTime: string;
  serverTime: string;
  phase: 'BETTING' | 'DEALING' | 'RESULT';
  serverSeedHash: string;
  playerA: PlayingCard[] | null;
  playerB: PlayingCard[] | null;
  handA: string | null;
  handB: string | null;
  winner: 'PLAYER_A' | 'PLAYER_B' | 'TIE' | null;
  serverSeed: string | null;
}

export interface TeenPattiBet {
  id: string;
  area: TeenPattiArea;
  amount: string;
  multiplier: string;
  status: 'PENDING' | 'WON' | 'LOST' | 'VOID';
  payout: string;
}

export interface TeenPattiHistoryEntry {
  periodNumber: string;
  playerA: PlayingCard[];
  playerB: PlayingCard[];
  handA: string;
  handB: string;
  winner: 'PLAYER_A' | 'PLAYER_B' | 'TIE';
}

export function fetchTeenPattiConfig() {
  return apiFetch<TeenPattiConfig>('/teen-patti/config');
}

export function fetchTeenPattiCurrent() {
  return apiFetch<TeenPattiRoundView>('/teen-patti/current');
}

export function fetchTeenPattiHistory(limit = 100) {
  return apiFetch<TeenPattiHistoryEntry[]>(`/teen-patti/history?limit=${limit}`);
}

export function placeTeenPattiBets(bets: { area: TeenPattiArea; amount: number }[]) {
  return apiFetch<{ periodNumber: string; bets: TeenPattiBet[] }>('/teen-patti/bet', {
    method: 'POST',
    body: JSON.stringify({ bets }),
  });
}

export function cancelTeenPattiBets(betIds?: string[]) {
  return apiFetch<{ cancelled: string[]; refund: number }>('/teen-patti/cancel', {
    method: 'POST',
    body: JSON.stringify(betIds ? { betIds } : {}),
  });
}

export function fetchTeenPattiMyRound(periodNumber?: string) {
  const q = periodNumber ? `?periodNumber=${encodeURIComponent(periodNumber)}` : '';
  return apiFetch<{ periodNumber: string | null; bets: TeenPattiBet[] }>(`/teen-patti/my-round${q}`);
}

// ---- Cricket X (same crash engine and shapes as Aviator) -------------------

export function fetchCricketXConfig() {
  return apiFetch<AviatorConfig>('/cricket-x/config');
}

export function fetchCricketXCurrentRound() {
  return fetchRound<AviatorRoundView>('/cricket-x/current');
}

export function fetchCricketXHistory(limit = 30) {
  return apiFetch<AviatorHistoryEntry[]>(`/cricket-x/history?limit=${limit}`);
}

export function placeCricketXBet(amount: number, autoCashoutAt?: number) {
  return apiFetch<AviatorBetResult>('/cricket-x/bet', {
    method: 'POST',
    body: JSON.stringify({ amount, autoCashoutAt }),
  });
}

export function cashOutCricketXBet(betId: string) {
  return apiFetch<{ multiplier: number; payout: number }>('/cricket-x/cashout', {
    method: 'POST',
    body: JSON.stringify({ betId }),
  });
}

export function fetchCricketXMyBets() {
  return apiFetch<AviatorMyBet[]>('/cricket-x/my-bets');
}

// ---- Rocket (same crash engine and shapes as Aviator) ----------------------

export function fetchRocketConfig() {
  return apiFetch<AviatorConfig>('/rocket/config');
}

export function fetchRocketCurrentRound() {
  return fetchRound<AviatorRoundView>('/rocket/current');
}

export function fetchRocketHistory(limit = 30) {
  return apiFetch<AviatorHistoryEntry[]>(`/rocket/history?limit=${limit}`);
}

export function placeRocketBet(amount: number, autoCashoutAt?: number) {
  return apiFetch<AviatorBetResult>('/rocket/bet', {
    method: 'POST',
    body: JSON.stringify({ amount, autoCashoutAt }),
  });
}

export function cashOutRocketBet(betId: string) {
  return apiFetch<{ multiplier: number; payout: number }>('/rocket/cashout', {
    method: 'POST',
    body: JSON.stringify({ betId }),
  });
}

export function fetchRocketMyBets() {
  return apiFetch<AviatorMyBet[]>('/rocket/my-bets');
}

// ---- Goal Rush (same crash engine and shapes as Aviator) -------------------

export function fetchGoalRushConfig() {
  return apiFetch<AviatorConfig>('/goal-rush/config');
}

export function fetchGoalRushCurrentRound() {
  return fetchRound<AviatorRoundView>('/goal-rush/current');
}

export function fetchGoalRushHistory(limit = 30) {
  return apiFetch<AviatorHistoryEntry[]>(`/goal-rush/history?limit=${limit}`);
}

export function placeGoalRushBet(amount: number, autoCashoutAt?: number) {
  return apiFetch<AviatorBetResult>('/goal-rush/bet', {
    method: 'POST',
    body: JSON.stringify({ amount, autoCashoutAt }),
  });
}

export function cashOutGoalRushBet(betId: string) {
  return apiFetch<{ multiplier: number; payout: number }>('/goal-rush/cashout', {
    method: 'POST',
    body: JSON.stringify({ betId }),
  });
}

export function fetchGoalRushMyBets() {
  return apiFetch<AviatorMyBet[]>('/goal-rush/my-bets');
}

// ---- Big Catch (the crash engine with a Half Reel cash-out) ----------------

export interface BigCatchConfig extends AviatorConfig {
  halfCashout: boolean;
}

export interface BigCatchBet extends AviatorBetResult {
  halfCashoutMultiplier: string | null;
  halfPayout: string;
}

export interface BigCatchMyBet extends BigCatchBet {
  round: { periodNumber: string; crashMultiplier: string; settled: boolean };
}

export function fetchBigCatchConfig() {
  return apiFetch<BigCatchConfig>('/big-catch/config');
}

export function fetchBigCatchCurrentRound() {
  return fetchRound<AviatorRoundView>('/big-catch/current');
}

export function fetchBigCatchHistory(limit = 30) {
  return apiFetch<AviatorHistoryEntry[]>(`/big-catch/history?limit=${limit}`);
}

export function placeBigCatchBet(amount: number, autoCashoutAt?: number) {
  return apiFetch<BigCatchBet>('/big-catch/bet', {
    method: 'POST',
    body: JSON.stringify({ amount, autoCashoutAt }),
  });
}

/** Cash out the whole bet, or with `half` take half the stake and leave the rest riding (once per bet). */
export function cashOutBigCatchBet(betId: string, half = false) {
  return apiFetch<{ multiplier: number; payout: number; half: boolean }>('/big-catch/cashout', {
    method: 'POST',
    body: JSON.stringify({ betId, half }),
  });
}

export function fetchBigCatchMyBets() {
  return apiFetch<BigCatchMyBet[]>('/big-catch/my-bets');
}

// ---- Cosmonaut (the crash engine with manual and automatic half cash-outs) --

export interface CosmonautConfig extends BigCatchConfig {
  autoHalf: boolean;
}

export interface CosmonautBet extends BigCatchBet {
  autoHalfAt: string | null;
}

export interface CosmonautMyBet extends CosmonautBet {
  round: { periodNumber: string; crashMultiplier: string; settled: boolean };
}

export function fetchCosmonautConfig() {
  return apiFetch<CosmonautConfig>('/cosmonaut/config');
}

export function fetchCosmonautCurrentRound() {
  return fetchRound<AviatorRoundView>('/cosmonaut/current');
}

export function fetchCosmonautHistory(limit = 30) {
  return apiFetch<AviatorHistoryEntry[]>(`/cosmonaut/history?limit=${limit}`);
}

export function placeCosmonautBet(amount: number, autoCashoutAt?: number, autoHalfAt?: number) {
  return apiFetch<CosmonautBet>('/cosmonaut/bet', {
    method: 'POST',
    body: JSON.stringify({ amount, autoCashoutAt, autoHalfAt }),
  });
}

/**
 * Cash out the whole bet, or with `half` take half the stake and leave the
 * rest flying (once per bet). A full cash-out past the Auto ½ target also
 * reports the half it settled on the way (`halfAt`).
 */
export function cashOutCosmonautBet(betId: string, half = false) {
  return apiFetch<{ multiplier: number; payout: number; half: boolean; halfAt?: number | null; halfPaid?: number }>('/cosmonaut/cashout', {
    method: 'POST',
    body: JSON.stringify({ betId, half }),
  });
}

export function fetchCosmonautMyBets() {
  return apiFetch<CosmonautMyBet[]>('/cosmonaut/my-bets');
}

// ---- Sky Jet (the crash engine with a progressive jackpot) -------------------

export interface SkyJetConfig extends AviatorConfig {
  crashEdgePercent: number;
  jackpotSharePercent: number;
  /** A bet of this stake would always hit; the chance is stake / this. */
  jackpotOddsStake: number;
}

export interface SkyJetRoundView extends AviatorRoundView {
  jackpot: number;
}

export interface SkyJetMyBet extends AviatorMyBet {
  jackpotChecked: boolean;
  jackpotPayout: string;
}

export interface SkyJetJackpotInfo {
  amount: number;
  wins: { amount: string; periodNumber: string; createdAt: string; player: string }[];
}

export function fetchSkyJetConfig() {
  return apiFetch<SkyJetConfig>('/sky-jet/config');
}

export function fetchSkyJetCurrentRound() {
  return fetchRound<SkyJetRoundView>('/sky-jet/current');
}

export function fetchSkyJetHistory(limit = 30) {
  return apiFetch<AviatorHistoryEntry[]>(`/sky-jet/history?limit=${limit}`);
}

export function fetchSkyJetJackpot() {
  return apiFetch<SkyJetJackpotInfo>('/sky-jet/jackpot');
}

export function placeSkyJetBet(amount: number, autoCashoutAt?: number) {
  return apiFetch<AviatorBetResult>('/sky-jet/bet', {
    method: 'POST',
    body: JSON.stringify({ amount, autoCashoutAt }),
  });
}

export function cashOutSkyJetBet(betId: string) {
  return apiFetch<{ multiplier: number; payout: number }>('/sky-jet/cashout', {
    method: 'POST',
    body: JSON.stringify({ betId }),
  });
}

export function fetchSkyJetMyBets() {
  return apiFetch<SkyJetMyBet[]>('/sky-jet/my-bets');
}

// ---- Night Racer (the crash engine with a per-bet nitro) -------------------

export interface NightRacerConfig extends AviatorConfig {
  nitro: boolean;
}

export interface NightRacerBet extends AviatorBetResult {
  nitroAt: string | null;
  engineBlownAt: string | null;
}

export interface NightRacerMyBet extends NightRacerBet {
  round: { periodNumber: string; crashMultiplier: string; settled: boolean };
}

export function fetchNightRacerConfig() {
  return apiFetch<NightRacerConfig>('/night-racer/config');
}

export function fetchNightRacerCurrentRound() {
  return fetchRound<AviatorRoundView>('/night-racer/current');
}

export function fetchNightRacerHistory(limit = 30) {
  return apiFetch<AviatorHistoryEntry[]>(`/night-racer/history?limit=${limit}`);
}

export function placeNightRacerBet(amount: number, autoCashoutAt?: number) {
  return apiFetch<NightRacerBet>('/night-racer/bet', {
    method: 'POST',
    body: JSON.stringify({ amount, autoCashoutAt }),
  });
}

export function cashOutNightRacerBet(betId: string) {
  return apiFetch<{ multiplier: number; payout: number }>('/night-racer/cashout', {
    method: 'POST',
    body: JSON.stringify({ betId }),
  });
}

/** Fires the bet's nitro at the live multiplier: its own multiplier then runs twice as fast, with a chance the engine blows. */
export function fireNightRacerNitro(betId: string) {
  return apiFetch<{ nitroAt: number }>('/night-racer/nitro', {
    method: 'POST',
    body: JSON.stringify({ betId }),
  });
}

export function fetchNightRacerNitroStatus(betId: string) {
  return apiFetch<{ nitroAt: number | null; blown: boolean; blownAt: number | null; status: string }>(`/night-racer/nitro-status?betId=${encodeURIComponent(betId)}`);
}

export function fetchNightRacerMyBets() {
  return apiFetch<NightRacerMyBet[]>('/night-racer/my-bets');
}

// ---- Airship (same crash engine and shapes as Aviator) ---------------------

export function fetchAirshipConfig() {
  return apiFetch<AviatorConfig>('/airship/config');
}

export function fetchAirshipCurrentRound() {
  return fetchRound<AviatorRoundView>('/airship/current');
}

export function fetchAirshipHistory(limit = 30) {
  return apiFetch<AviatorHistoryEntry[]>(`/airship/history?limit=${limit}`);
}

export function placeAirshipBet(amount: number, autoCashoutAt?: number) {
  return apiFetch<AviatorBetResult>('/airship/bet', {
    method: 'POST',
    body: JSON.stringify({ amount, autoCashoutAt }),
  });
}

export function cashOutAirshipBet(betId: string) {
  return apiFetch<{ multiplier: number; payout: number }>('/airship/cashout', {
    method: 'POST',
    body: JSON.stringify({ betId }),
  });
}

export function fetchAirshipMyBets() {
  return apiFetch<AviatorMyBet[]>('/airship/my-bets');
}

// ---- Jhandi Munda ------------------------------------------------------------

export type JhandiSymbol = 'HEART' | 'SPADE' | 'DIAMOND' | 'CLUB' | 'FLAG' | 'CROWN';

export interface JhandiMundaConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  roundSeconds: number;
  betSeconds: number;
  resultAtSeconds: number;
  rtpPercent: number;
  /** Share of rounds that are a ⭐ House result (every bet loses). */
  houseChancePercent?: number;
  /** Chance a bet on one symbol wins, House rounds included. */
  winChancePercent?: number;
  /** Tax taken from every bet when it is placed; the odds apply to the rest. */
  taxPercent?: number;
  symbols: JhandiSymbol[];
  /** The odds shown, by how many dice show the symbol; the tax comes off the bet. */
  paytable: Record<string, number>;
  /** LEAST_PAYOUT: the result is whatever pays the least on all players' bets. */
  resultRule?: 'SEED' | 'LEAST_PAYOUT';
  /** A round with only one player (Admin → Result Rules): its own random result with the House taking a share, or the least rule. */
  soloRule?: SoloRule;
}

export interface JhandiMundaRoundView {
  periodNumber: string;
  startTime: string;
  betEndTime: string;
  resultTime: string;
  endTime: string;
  serverTime: string;
  phase: 'BETTING' | 'ROLLING' | 'RESULT';
  serverSeedHash: string;
  dice: JhandiSymbol[] | null;
  counts: Record<JhandiSymbol, number> | null;
  /** ⭐ House result, once revealed: every bet lost (the dice are still thrown, for checking the seed). */
  house?: boolean | null;
  serverSeed: string | null;
}

export interface JhandiMundaBet {
  id: string;
  area: JhandiSymbol;
  amount: string;
  matches: number | null;
  status: 'PENDING' | 'WON' | 'LOST' | 'VOID';
  payout: string;
  createdAt: string;
}

export interface JhandiMundaHistoryEntry {
  periodNumber: string;
  dice: JhandiSymbol[];
  counts: Record<JhandiSymbol, number>;
  /** ⭐ House result: every bet lost (the dice are still thrown, for checking the seed). */
  house?: boolean;
  serverSeed: string;
  serverSeedHash: string;
}

export function fetchJhandiMundaConfig() {
  return apiFetch<JhandiMundaConfig>('/jhandi-munda/config');
}

export function fetchJhandiMundaCurrent() {
  return apiFetch<JhandiMundaRoundView>('/jhandi-munda/current');
}

export function fetchJhandiMundaHistory(limit = 100) {
  return apiFetch<JhandiMundaHistoryEntry[]>(`/jhandi-munda/history?limit=${limit}`);
}

export function placeJhandiMundaBets(bets: { area: JhandiSymbol; amount: number }[]) {
  return apiFetch<{ periodNumber: string; bets: JhandiMundaBet[] }>('/jhandi-munda/bet', {
    method: 'POST',
    body: JSON.stringify({ bets }),
  });
}

export function cancelJhandiMundaBets(betIds?: string[]) {
  return apiFetch<{ cancelled: string[]; refund: number }>('/jhandi-munda/cancel', {
    method: 'POST',
    body: JSON.stringify(betIds ? { betIds } : {}),
  });
}

export function fetchJhandiMundaMyRound(periodNumber?: string) {
  const q = periodNumber ? `?periodNumber=${encodeURIComponent(periodNumber)}` : '';
  return apiFetch<{ periodNumber: string | null; bets: JhandiMundaBet[] }>(`/jhandi-munda/my-round${q}`);
}

// ---- Roulette (European, single zero) ----------------------------------------

export interface RouletteConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  roundSeconds: number;
  betSeconds: number;
  resultAtSeconds: number;
  rtpPercent: number;
  redNumbers: number[];
  /** Total return per unit staked, by how many numbers the bet covers. */
  multipliers: Record<string, number>;
  /** LEAST_PAYOUT: the result is whatever pays the least on all players' bets. */
  /** The tax already taken in the odds shown (the fair odds less this %), as in Win Go. */
  taxPercent?: number;
  resultRule?: 'SEED' | 'LEAST_PAYOUT';
  /** A round with only one player (Admin → Result Rules): its own random result with the House taking a share, or the least rule. */
  soloRule?: SoloRule;
}

export interface RouletteRoundView {
  periodNumber: string;
  startTime: string;
  betEndTime: string;
  resultTime: string;
  endTime: string;
  serverTime: string;
  phase: 'BETTING' | 'SPINNING' | 'RESULT';
  serverSeedHash: string;
  result: number | null;
  color: 'RED' | 'BLACK' | 'GREEN' | null;
  serverSeed: string | null;
}

export interface RouletteBet {
  id: string;
  /** Bet spot key, e.g. "S:17", "SP:0-1", "CO:5", "DZ2", "RED". */
  area: string;
  amount: string;
  multiplier: string;
  status: 'PENDING' | 'WON' | 'LOST' | 'VOID';
  payout: string;
  createdAt: string;
}

export interface RouletteHistoryEntry {
  periodNumber: string;
  result: number;
  color: 'RED' | 'BLACK' | 'GREEN';
  serverSeed: string;
  serverSeedHash: string;
}

export function fetchRouletteConfig() {
  return apiFetch<RouletteConfig>('/roulette/config');
}

export function fetchRouletteCurrent() {
  return apiFetch<RouletteRoundView>('/roulette/current');
}

export function fetchRouletteHistory(limit = 100) {
  return apiFetch<RouletteHistoryEntry[]>(`/roulette/history?limit=${limit}`);
}

export function placeRouletteBets(bets: { area: string; amount: number }[]) {
  return apiFetch<{ periodNumber: string; bets: RouletteBet[] }>('/roulette/bet', {
    method: 'POST',
    body: JSON.stringify({ bets }),
  });
}

export function cancelRouletteBets(betIds?: string[]) {
  return apiFetch<{ cancelled: string[]; refund: number }>('/roulette/cancel', {
    method: 'POST',
    body: JSON.stringify(betIds ? { betIds } : {}),
  });
}

export function fetchRouletteMyRound(periodNumber?: string) {
  const q = periodNumber ? `?periodNumber=${encodeURIComponent(periodNumber)}` : '';
  return apiFetch<{ periodNumber: string | null; bets: RouletteBet[] }>(`/roulette/my-round${q}`);
}

// ---- K3 Lottery (three dice, Win Go style duration tracks) --------------------

export type K3Duration = 60 | 180 | 300 | 600;

export interface K3Config {
  durations: K3Duration[];
  minStake: number;
  maxStake: number;
  maxPayout: number;
  lockSeconds: number;
  rtpPercent: number;
  /** Share of rounds that are a ⭐ House result (every bet loses). */
  houseChancePercent?: number;
  /** Tax taken from every bet when it is placed; the odds apply to the rest. */
  taxPercent?: number;
  /** The odds shown per bet key (e.g. "SUM:10", "BIG", "PAIR:3"); the tax comes off the bet. */
  multipliers: Record<string, number>;
  /** LEAST_PAYOUT: the result is whatever pays the least on all players' bets. */
  resultRule?: 'SEED' | 'LEAST_PAYOUT';
  /** A round with only one player (Admin → Result Rules): its own random result with the House taking a share, or the least rule. */
  soloRule?: SoloRule;
}

export interface K3RoundView {
  periodNumber: string;
  durationSeconds: K3Duration;
  startTime: string;
  endTime: string;
  serverTime: string;
  serverSeedHash: string;
  locked: boolean;
}

export interface K3Result {
  dice: number[];
  sum: number;
  size: 'BIG' | 'SMALL';
  parity: 'ODD' | 'EVEN';
  /** ⭐ House result: every bet lost (the dice are still drawn, for checking the seed). */
  house?: boolean;
}

export interface K3HistoryEntry extends K3Result {
  periodNumber: string;
  serverSeed: string;
  serverSeedHash: string;
}

export interface K3MyBet {
  id: string;
  area: string;
  amount: string;
  multiplier: string;
  status: 'PENDING' | 'WON' | 'LOST' | 'VOID';
  payout: string;
  createdAt: string;
  periodNumber: string;
  durationSeconds: K3Duration;
  result: K3Result | null;
}

export function fetchK3Config() {
  return apiFetch<K3Config>('/k3/config');
}

export function fetchK3Current(duration: K3Duration) {
  return apiFetch<K3RoundView>(`/k3/${duration}/current`);
}

export function fetchK3History(duration: K3Duration, limit = 50) {
  return apiFetch<K3HistoryEntry[]>(`/k3/${duration}/history?limit=${limit}`);
}

export function placeK3Bets(duration: K3Duration, bets: { area: string; amount: number }[]) {
  return apiFetch<{ periodNumber: string; bets: K3MyBet[] }>(`/k3/${duration}/bet`, {
    method: 'POST',
    body: JSON.stringify({ bets }),
  });
}

export function fetchK3MyBets(limit = 50) {
  return apiFetch<K3MyBet[]>(`/k3/my-bets?limit=${limit}`);
}

// ---- Win Go (rebuilt, /wingo) --------------------------------------------------

export type WinGoDuration = 30 | 60 | 180 | 300 | 600;

export interface WinGoConfig {
  durations: WinGoDuration[];
  minStake: number;
  maxStake: number;
  maxPayout: number;
  lockSeconds: number;
  rtpPercent: number;
  /** Share of rounds that are a ⭐ House result (every bet loses). */
  houseChancePercent?: number;
  /** Share of one-player periods the House takes (the number that pays that player the least). */
  soloHouseChancePercent?: number;
  /** Tax taken from every bet when it is placed; the odds apply to the rest. */
  taxPercent?: number;
  payouts: { number: number; size: number; violet: number; color: number; colorMixed: number };
  /** How the number is chosen: SEED = drawn from the round's seed; LEAST_STAKED = least money staked wins. */
  resultRule?: 'SEED' | 'LEAST_STAKED';
  /** A round with only one player (Admin → Result Rules): its own random result with the House taking a share, or the least rule. */
  soloRule?: SoloRule;
}

export interface WinGoRoundView {
  periodNumber: string;
  durationSeconds: WinGoDuration;
  startTime: string;
  endTime: string;
  serverTime: string;
  serverSeedHash: string;
  locked: boolean;
}

export interface WinGoResult {
  number: number;
  size: 'BIG' | 'SMALL';
  colors: ('GREEN' | 'RED' | 'VIOLET')[];
  /** ⭐ House result: every bet lost (the number is still drawn, for checking the seed). */
  house?: boolean;
}

export interface WinGoHistoryEntry extends WinGoResult {
  periodNumber: string;
  serverSeed: string;
  serverSeedHash: string;
}

export interface WinGoMyBet {
  id: string;
  /** NUM:0-9, GREEN, RED, VIOLET, BIG or SMALL. */
  area: string;
  amount: string;
  paidMultiplier: string;
  status: 'PENDING' | 'WON' | 'LOST' | 'VOID';
  payout: string;
  createdAt: string;
  periodNumber: string;
  durationSeconds: WinGoDuration;
  result: WinGoResult | null;
}

export function fetchWinGoConfig() {
  return apiFetch<WinGoConfig>('/wingo/config');
}

export function fetchWinGoCurrent(duration: WinGoDuration) {
  return apiFetch<WinGoRoundView>(`/wingo/${duration}/current`);
}

export function fetchWinGoHistory(duration: WinGoDuration, limit = 100) {
  return apiFetch<WinGoHistoryEntry[]>(`/wingo/${duration}/history?limit=${limit}`);
}

export function placeWinGoBets(duration: WinGoDuration, bets: { area: string; amount: number }[]) {
  return apiFetch<{ periodNumber: string; bets: WinGoMyBet[] }>(`/wingo/${duration}/bet`, {
    method: 'POST',
    body: JSON.stringify({ bets }),
  });
}

export function fetchWinGoMyBets(limit = 50) {
  return apiFetch<WinGoMyBet[]>(`/wingo/my-bets?limit=${limit}`);
}

// ---- 5D Lottery (five digits A-E, Win Go style duration tracks) --------------

export type FiveDDuration = 60 | 180 | 300 | 600;

export interface FiveDConfig {
  durations: FiveDDuration[];
  minStake: number;
  maxStake: number;
  maxPayout: number;
  lockSeconds: number;
  rtpPercent: number;
  /** Share of rounds that are a ⭐ House result (every bet loses). */
  houseChancePercent?: number;
  /** Tax taken from every bet when it is placed; the odds apply to the rest. */
  taxPercent?: number;
  /** The odds shown per bet key (e.g. "A:7", "B:BIG", "SUM:ODD"); the tax comes off the bet. */
  multipliers: Record<string, number>;
  /** LEAST_PAYOUT: the result is whatever pays the least on all players' bets. */
  resultRule?: 'SEED' | 'LEAST_PAYOUT';
  /** A round with only one player (Admin → Result Rules): its own random result with the House taking a share, or the least rule. */
  soloRule?: SoloRule;
}

export interface FiveDRoundView {
  periodNumber: string;
  durationSeconds: FiveDDuration;
  startTime: string;
  endTime: string;
  serverTime: string;
  serverSeedHash: string;
  locked: boolean;
}

export interface FiveDResult {
  digits: number[];
  sum: number;
  sumSize: 'BIG' | 'SMALL';
  sumParity: 'ODD' | 'EVEN';
  /** ⭐ House result: every bet lost (the digits are still drawn, for checking the seed). */
  house?: boolean;
}

export interface FiveDHistoryEntry extends FiveDResult {
  periodNumber: string;
  serverSeed: string;
  serverSeedHash: string;
}

export interface FiveDMyBet {
  id: string;
  area: string;
  amount: string;
  multiplier: string;
  status: 'PENDING' | 'WON' | 'LOST' | 'VOID';
  payout: string;
  createdAt: string;
  periodNumber: string;
  durationSeconds: FiveDDuration;
  result: FiveDResult | null;
}

export function fetchFiveDConfig() {
  return apiFetch<FiveDConfig>('/5d/config');
}

export function fetchFiveDCurrent(duration: FiveDDuration) {
  return apiFetch<FiveDRoundView>(`/5d/${duration}/current`);
}

export function fetchFiveDHistory(duration: FiveDDuration, limit = 50) {
  return apiFetch<FiveDHistoryEntry[]>(`/5d/${duration}/history?limit=${limit}`);
}

export function placeFiveDBets(duration: FiveDDuration, bets: { area: string; amount: number }[]) {
  return apiFetch<{ periodNumber: string; bets: FiveDMyBet[] }>(`/5d/${duration}/bet`, {
    method: 'POST',
    body: JSON.stringify({ bets }),
  });
}

export function fetchFiveDMyBets(limit = 50) {
  return apiFetch<FiveDMyBet[]>(`/5d/my-bets?limit=${limit}`);
}

// ---- Trx Win Go (Win Go numbers from TRON block hashes) ----------------------

export type TrxDuration = 60 | 180 | 300 | 600;

export interface TrxConfig {
  durations: TrxDuration[];
  minStake: number;
  maxStake: number;
  maxPayout: number;
  lockSeconds: number;
  rtpPercent: number;
  /** Share of rounds that are a ⭐ House result (every bet loses). */
  houseChancePercent?: number;
  /** Share of one-player periods the House takes (the number that pays that player the least). */
  soloHouseChancePercent?: number;
  /** Tax taken from every bet when it is placed; the odds apply to the rest. */
  taxPercent?: number;
  payouts: { number: number; size: number; violet: number; color: number; colorMixed: number };
  /** A round whose block can't be read for this long is refunded. */
  voidAfterMinutes: number;
  /** LEAST_STAKED: Win Go's least-money rule; the block only decides ties and House. */
  resultRule?: 'BLOCK' | 'LEAST_STAKED';
  /** A round with only one player (Admin → Result Rules): its own random result with the House taking a share, or the least rule. */
  soloRule?: SoloRule;
}

export interface TrxRoundView {
  periodNumber: string;
  durationSeconds: TrxDuration;
  startTime: string;
  /** The draw: the first TRON block at or after this time decides the number. */
  endTime: string;
  serverTime: string;
  locked: boolean;
}

export interface TrxBlock {
  blockNumber: number;
  /** 64 hex characters; the number is its last decimal digit. */
  blockHash: string;
  blockTime: string;
}

export interface TrxResult extends TrxBlock {
  number: number;
  size: 'BIG' | 'SMALL';
  colors: ('GREEN' | 'RED' | 'VIOLET')[];
  /** ⭐ House result (the digit before the result digit is 0): every bet lost. */
  house?: boolean;
}

export interface TrxHistoryEntry extends TrxResult {
  periodNumber: string;
  drawAt: string;
}

export interface TrxMyBet {
  id: string;
  /** NUM:0-9, GREEN, RED, VIOLET, BIG or SMALL. */
  area: string;
  amount: string;
  paidMultiplier: string;
  status: 'PENDING' | 'WON' | 'LOST' | 'VOID';
  payout: string;
  createdAt: string;
  periodNumber: string;
  durationSeconds: TrxDuration;
  result: TrxResult | null;
}

export function fetchTrxConfig() {
  return apiFetch<TrxConfig>('/trx/config');
}

export function fetchTrxCurrent(duration: TrxDuration) {
  return apiFetch<TrxRoundView>(`/trx/${duration}/current`);
}

export function fetchTrxHistory(duration: TrxDuration, limit = 100) {
  return apiFetch<TrxHistoryEntry[]>(`/trx/${duration}/history?limit=${limit}`);
}

export function placeTrxBets(duration: TrxDuration, bets: { area: string; amount: number }[]) {
  return apiFetch<{ periodNumber: string; bets: TrxMyBet[] }>(`/trx/${duration}/bet`, {
    method: 'POST',
    body: JSON.stringify({ bets }),
  });
}

export function fetchTrxMyBets(limit = 50) {
  return apiFetch<TrxMyBet[]>(`/trx/my-bets?limit=${limit}`);
}

// ---- Baccarat ----

export type BaccaratArea = 'PLAYER' | 'BANKER' | 'TIE' | 'PLAYER_PAIR' | 'BANKER_PAIR';
export type BaccaratWinner = 'PLAYER' | 'BANKER' | 'TIE';

export interface BaccaratConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  roundSeconds: number;
  betSeconds: number;
  resultAtSeconds: number;
  rtpPercent: number;
  multipliers: Record<BaccaratArea, number>;
  /** LEAST_PAYOUT: the result is whatever pays the least on all players' bets. */
  /** The tax already taken in the odds shown (the fair odds less this %), as in Win Go. */
  taxPercent?: number;
  resultRule?: 'SEED' | 'LEAST_PAYOUT';
  /** A round with only one player (Admin → Result Rules): its own random result with the House taking a share, or the least rule. */
  soloRule?: SoloRule;
}

export interface BaccaratHand {
  player: PlayingCard[];
  banker: PlayingCard[];
  playerTotal: number;
  bankerTotal: number;
  winner: BaccaratWinner;
  playerPair: boolean;
  bankerPair: boolean;
  natural: boolean;
}

export interface BaccaratRoundView {
  periodNumber: string;
  startTime: string;
  betEndTime: string;
  resultTime: string;
  endTime: string;
  serverTime: string;
  phase: 'BETTING' | 'DEALING' | 'RESULT';
  serverSeedHash: string;
  hand: BaccaratHand | null;
  serverSeed: string | null;
}

export interface BaccaratBet {
  id: string;
  area: BaccaratArea;
  amount: string;
  multiplier: string;
  paidMultiplier: string;
  status: 'PENDING' | 'WON' | 'LOST' | 'VOID';
  payout: string;
  createdAt: string;
}

export interface BaccaratHistoryEntry extends BaccaratHand {
  periodNumber: string;
}

export interface BaccaratMyBet extends BaccaratBet {
  periodNumber: string;
  hand: BaccaratHand | null;
}

export function fetchBaccaratConfig() {
  return apiFetch<BaccaratConfig>('/baccarat/config');
}

export function fetchBaccaratCurrent() {
  return apiFetch<BaccaratRoundView>('/baccarat/current');
}

export function fetchBaccaratHistory(limit = 100) {
  return apiFetch<BaccaratHistoryEntry[]>(`/baccarat/history?limit=${limit}`);
}

export function placeBaccaratBets(bets: { area: BaccaratArea; amount: number }[]) {
  return apiFetch<{ periodNumber: string; bets: BaccaratBet[] }>('/baccarat/bet', {
    method: 'POST',
    body: JSON.stringify({ bets }),
  });
}

export function cancelBaccaratBets(betIds?: string[]) {
  return apiFetch<{ cancelled: string[]; refund: number }>('/baccarat/cancel', {
    method: 'POST',
    body: JSON.stringify(betIds ? { betIds } : {}),
  });
}

export function fetchBaccaratMyRound(periodNumber?: string) {
  const q = periodNumber ? `?periodNumber=${encodeURIComponent(periodNumber)}` : '';
  return apiFetch<{ periodNumber: string | null; bets: BaccaratBet[] }>(`/baccarat/my-round${q}`);
}

export function fetchBaccaratMyBets(limit = 50) {
  return apiFetch<BaccaratMyBet[]>(`/baccarat/my-bets?limit=${limit}`);
}

// ---- Royal Gems slot ----

export type SlotSymbol = 'J' | 'Q' | 'K' | 'A' | 'EMERALD' | 'SAPPHIRE' | 'RUBY' | 'WILD';

export interface SlotConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  rtpPercent: number;
  symbols: SlotSymbol[];
  paytable: Record<SlotSymbol, number>;
  reels: SlotSymbol[][];
  paylines: [number, number, number][];
  multipliers: number[];
}

export interface SlotSpin {
  id: string;
  stake: string;
  stops: number[];
  grid: SlotSymbol[];
  winLines: number[];
  baseWin: string;
  multiplier: number;
  payout: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}

export function fetchSlotConfig() {
  return apiFetch<SlotConfig>('/slot/config');
}

export function spinSlot(stake: number) {
  return apiFetch<SlotSpin>('/slot/spin', { method: 'POST', body: JSON.stringify({ stake }) });
}

export function fetchSlotHistory(limit = 30) {
  return apiFetch<SlotSpin[]>(`/slot/my-history?limit=${limit}`);
}

// ---- Golden Aces (cascading slot) ----

export type AcesCard = 'CLUB' | 'DIAMOND' | 'HEART' | 'SPADE' | 'J' | 'Q' | 'K' | 'A';
export type AcesSym = AcesCard | 'SCATTER' | 'WILD';
export interface AcesCell {
  s: AcesSym;
  g: boolean;
}
export interface AcesWayWin {
  symbol: AcesCard;
  reels: number;
  ways: number;
  pay: number;
}
export interface AcesStep {
  grid: AcesCell[][];
  multiplier: number;
  wins: AcesWayWin[];
  win: number;
  winning: [number, number][];
  flipped: [number, number][];
  bigJokers: [number, number][];
}
export interface AcesRound {
  steps: AcesStep[];
  final: AcesCell[][];
  scatters: number;
  win: number;
}
export interface AcesOutcome {
  base: AcesRound;
  freeGames: AcesRound[];
  totalWin: number;
}
export interface AcesSpinRow {
  id: string;
  stake: string;
  totalWin: string;
  payout: string;
  cascades: number;
  freeGames: number;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export interface AcesConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  rtpPercent: number;
  paytable: Record<AcesCard, [number, number, number]>;
  baseMultipliers: number[];
  freeMultipliers: number[];
  freeGames: number;
  freeRetrigger: number;
  scattersToTrigger: number;
}

export function fetchAcesConfig() {
  return apiFetch<AcesConfig>('/aces/config');
}

export function spinAces(stake: number) {
  return apiFetch<{ spin: AcesSpinRow; outcome: AcesOutcome }>('/aces/spin', { method: 'POST', body: JSON.stringify({ stake }) });
}

export function fetchAcesHistory(limit = 30) {
  return apiFetch<AcesSpinRow[]>(`/aces/my-history?limit=${limit}`);
}

// ---- Dice ----

export interface DiceBet {
  id: string;
  stake: string;
  target: string;
  rollOver: boolean;
  multiplier: string;
  result: string;
  won: boolean;
  payout: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export interface DiceConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  minChance: number;
  maxChance: number;
  rtpPercent: number;
  /** A win never pays under this (high win chances). */
  minWinMultiplier?: number;
}

export function fetchDiceConfig() {
  return apiFetch<DiceConfig>('/dice/config');
}

export function rollDice(stake: number, target: number, rollOver: boolean) {
  return apiFetch<DiceBet>('/dice/roll', { method: 'POST', body: JSON.stringify({ stake, target, rollOver }) });
}

export function fetchDiceHistory(limit = 30) {
  return apiFetch<DiceBet[]>(`/dice/my-history?limit=${limit}`);
}

// ---- Limbo ----

export interface LimboBet {
  id: string;
  stake: string;
  target: string;
  result: string;
  won: boolean;
  payout: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export interface LimboConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  minTarget: number;
  maxTarget: number;
  rtpPercent: number;
}

export function fetchLimboConfig() {
  return apiFetch<LimboConfig>('/limbo/config');
}

export function playLimbo(stake: number, target: number) {
  return apiFetch<LimboBet>('/limbo/play', { method: 'POST', body: JSON.stringify({ stake, target }) });
}

export function fetchLimboHistory(limit = 30) {
  return apiFetch<LimboBet[]>(`/limbo/my-history?limit=${limit}`);
}

// ---- Red Button (a control panel: pick one of four switches, set the bet, push the red button) ----
export interface RedButtonSwitchInfo {
  multiplier: number;
  chancePercent: number;
  /** The highest bet this switch allows (its win can never be more than the max payout). */
  maxStake: number;
}
export interface RedButtonConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  switches: RedButtonSwitchInfo[];
  rtpPercent: number;
}
export interface RedButtonPlay {
  id: string;
  stake: string;
  /** The switch that was on: the win multiplier. */
  multiplier: number;
  /** The push's fair draw in [0, 1): it wins when it is under rtp / multiplier. */
  draw: number;
  won: boolean;
  payout: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export function fetchRedButtonConfig() {
  return apiFetch<RedButtonConfig>('/red-button/config');
}
export function playRedButton(stake: number, multiplier: number) {
  return apiFetch<RedButtonPlay>('/red-button/play', { method: 'POST', body: JSON.stringify({ stake, multiplier }) });
}
export function fetchRedButtonHistory(limit = 30) {
  return apiFetch<RedButtonPlay[]>(`/red-button/my-history?limit=${limit}`);
}

// ---- Jaguar Temple (3x3 jungle-temple slot: five lines, jaguar wilds with multipliers, free games with the Jaguar Spirit, buy bonus) ----
export type JaguarSymbol = 'VASE' | 'DAGGER' | 'COIN' | 'RING' | 'HEAD' | 'CHEST' | 'WILD2' | 'WILD3' | 'WILD5' | 'SUN';
export interface JaguarLineWin {
  line: number;
  symbol: JaguarSymbol | 'WILD';
  /** The wilds' multipliers on the line, added up (1 without wilds). */
  mult: number;
  /** What the line pays, in stakes. */
  pays: number;
}
export interface JaguarFreeGame {
  stops: number[];
  lines: JaguarLineWin[];
  /** The lines' win in stakes, before the Jaguar Spirit. */
  lineWin: number;
  /** The Jaguar Spirit's multiplier on this free game. */
  spirit: number;
  win: number;
}
export interface JaguarOutcome {
  stops: number[];
  lines: JaguarLineWin[];
  lineWin: number;
  feature: boolean;
  scatterWin: number;
  bought: boolean;
  freeGames: JaguarFreeGame[];
  /** What the whole spin pays, in stakes. */
  totalWin: number;
}
export interface JaguarSpinRow {
  id: string;
  stake: string;
  cost: string;
  bought: boolean;
  totalWin: string;
  payout: string;
  freeGames: number;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export interface JaguarConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  symbols: JaguarSymbol[];
  strips: JaguarSymbol[][];
  freeStrips: JaguarSymbol[][];
  lines: number[][];
  pays: Record<string, number>;
  wildValues: Record<string, number>;
  wildLinePay: number;
  scatterPay: number;
  freeGames: number;
  spiritMax: number;
  buyPrice: number;
  hitRatePercent: number;
  featureChanceOneIn: number;
  rtpPercent: number;
  buyRtpPercent: number;
}
export function fetchJaguarTempleConfig() {
  return apiFetch<JaguarConfig>('/jaguar-temple/config');
}
export function spinJaguarTemple(stake: number, buy = false) {
  return apiFetch<{ spin: JaguarSpinRow; outcome: JaguarOutcome }>('/jaguar-temple/spin', { method: 'POST', body: JSON.stringify({ stake, buy }) });
}
export function fetchJaguarTempleHistory(limit = 30) {
  return apiFetch<JaguarSpinRow[]>(`/jaguar-temple/my-history?limit=${limit}`);
}

// ---- Blackjack ----

export type BlackjackAction = 'hit' | 'stand' | 'double' | 'split' | 'insurance' | 'noInsurance';
export type BlackjackOutcome = 'BLACKJACK' | 'WIN' | 'PUSH' | 'LOSE' | 'BUST';
export interface BlackjackSeat {
  cards: number[];
  stake: number;
  doubled: boolean;
  fromSplit: boolean;
  done: boolean;
  outcome: BlackjackOutcome | null;
  payout: number;
  total: number;
  soft: boolean;
}
export interface BlackjackHand {
  id: string;
  stake: string;
  totalStake: string;
  payout: string;
  status: 'ACTIVE' | 'SETTLED';
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
  phase: 'INSURANCE' | 'PLAYER' | 'DONE';
  /** Card numbers 0-51 (rank = card % 13, 0 = Ace; suit = floor(card / 13)); only the up card while the hand is live. */
  dealer: number[];
  dealerHidden: boolean;
  dealerTotal: number;
  dealerBlackjack: boolean | null;
  hands: BlackjackSeat[];
  active: number;
  insurance: { offered: boolean; taken: boolean | null; stake: number; payout: number };
  actions: BlackjackAction[];
}
export interface BlackjackConfig {
  minStake: number;
  maxStake: number;
  maxPayout?: number;
  winPays: number;
  blackjackPays: number;
  insurancePays: number;
  rtpPercent: number;
}

export function fetchBlackjackConfig() {
  return apiFetch<BlackjackConfig>('/blackjack/config');
}

export function dealBlackjack(stake: number) {
  return apiFetch<BlackjackHand>('/blackjack/deal', { method: 'POST', body: JSON.stringify({ stake }) });
}

export function blackjackAction(handId: string, action: BlackjackAction) {
  return apiFetch<BlackjackHand>('/blackjack/action', { method: 'POST', body: JSON.stringify({ handId, action }) });
}

export function fetchActiveBlackjack() {
  return apiFetch<{ hand: BlackjackHand | null }>('/blackjack/active');
}

export function fetchBlackjackHistory(limit = 30) {
  return apiFetch<BlackjackHand[]>(`/blackjack/my-history?limit=${limit}`);
}

// ---- Keno ----

export type KenoRisk = 'CLASSIC' | 'LOW' | 'MEDIUM' | 'HIGH';
export interface KenoBet {
  id: string;
  stake: string;
  picks: number[];
  risk: KenoRisk;
  drawn: number[];
  hits: number;
  multiplier: string;
  payout: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export interface KenoConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  board: number;
  drawn: number;
  maxPicks: number;
  risks: KenoRisk[];
  /** tables[risk][picks - 1][hits] = multiplier */
  tables: Record<KenoRisk, number[][]>;
  rtpPercent: number;
  rtpRange: [number, number];
}

export function fetchKenoConfig() {
  return apiFetch<KenoConfig>('/keno/config');
}

export function playKeno(stake: number, picks: number[], risk: KenoRisk) {
  return apiFetch<KenoBet>('/keno/bet', { method: 'POST', body: JSON.stringify({ stake, picks, risk }) });
}

export function fetchKenoHistory(limit = 30) {
  return apiFetch<KenoBet[]>(`/keno/my-history?limit=${limit}`);
}

// ---- Hi-Lo ----

export type HiloChoice = 'HIGHER' | 'LOWER' | 'SAME';
export type HiloAction = HiloChoice | 'SKIP' | 'CASHOUT';
export interface HiloStep {
  /** Card 0-51: rank = card % 13 (0 = Ace ... 12 = King), suit = floor(card / 13). */
  card: number;
  action: 'START' | 'SKIP' | HiloChoice;
  correct: boolean | null;
}
export interface HiloRound {
  id: string;
  stake: string;
  status: 'ACTIVE' | 'WON' | 'LOST';
  multiplier: string;
  payout: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
  steps: HiloStep[];
  wins: number;
  skipsLeft: number;
  currentMultiplier: number;
  cashOut: number;
  options: { choice: HiloChoice; chance: number; multiplier: number }[];
}
export interface HiloConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  maxSkips: number;
  rtpPercent: number;
}

export function fetchHiloConfig() {
  return apiFetch<HiloConfig>('/hilo/config');
}

export function startHilo(stake: number) {
  return apiFetch<HiloRound>('/hilo/start', { method: 'POST', body: JSON.stringify({ stake }) });
}

export function hiloAction(roundId: string, action: HiloAction) {
  return apiFetch<HiloRound>('/hilo/action', { method: 'POST', body: JSON.stringify({ roundId, action }) });
}

export function fetchActiveHilo() {
  return apiFetch<{ round: HiloRound | null }>('/hilo/active');
}

export function fetchHiloHistory(limit = 30) {
  return apiFetch<HiloRound[]>(`/hilo/my-history?limit=${limit}`);
}

// ---- Dragon Tower ----

export type TowerDifficulty = 'EASY' | 'MEDIUM' | 'HARD' | 'EXPERT' | 'MASTER';
export interface TowerRound {
  id: string;
  stake: string;
  difficulty: TowerDifficulty;
  status: 'ACTIVE' | 'WON' | 'LOST';
  level: number;
  /** Tile picked on each level, bottom first. */
  picks: number[];
  /** Egg tiles on every level (bottom first) — only once the round is over. */
  layout: number[][] | null;
  multiplier: string;
  payout: string;
  tiles: number;
  eggs: number;
  currentMultiplier: number;
  nextMultiplier: number;
  cashOut: number;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export interface TowerConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  rows: number;
  difficulties: Record<TowerDifficulty, { tiles: number; eggs: number }>;
  /** multipliers[difficulty][level - 1] */
  multipliers: Record<TowerDifficulty, number[]>;
  rtpPercent: number;
}

export function fetchTowerConfig() {
  return apiFetch<TowerConfig>('/dragon-tower/config');
}

export function startTower(stake: number, difficulty: TowerDifficulty) {
  return apiFetch<TowerRound>('/dragon-tower/start', { method: 'POST', body: JSON.stringify({ stake, difficulty }) });
}

export function pickTower(roundId: string, tile: number) {
  return apiFetch<TowerRound>('/dragon-tower/pick', { method: 'POST', body: JSON.stringify({ roundId, tile }) });
}

export function cashOutTower(roundId: string) {
  return apiFetch<TowerRound>('/dragon-tower/cashout', { method: 'POST', body: JSON.stringify({ roundId }) });
}

export function fetchActiveTower() {
  return apiFetch<{ round: TowerRound | null }>('/dragon-tower/active');
}

export function fetchTowerHistory(limit = 30) {
  return apiFetch<TowerRound[]>(`/dragon-tower/my-history?limit=${limit}`);
}

// ---- Video Poker ----

export type PokerHand = 'NOTHING' | 'JACKS_OR_BETTER' | 'TWO_PAIR' | 'THREE_OF_A_KIND' | 'STRAIGHT' | 'FLUSH' | 'FULL_HOUSE' | 'FOUR_OF_A_KIND' | 'STRAIGHT_FLUSH' | 'ROYAL_FLUSH';
export interface PokerRound {
  id: string;
  stake: string;
  status: 'ACTIVE' | 'WON' | 'LOST';
  /** Cards 0-51 (rank = card % 13, Ace = 0; suit = floor(card / 13)): as dealt while active, the final hand after the draw. */
  hand: number[];
  /** Positions (0-4) kept at the draw. */
  held: number[];
  /** The hand the five cards make: the dealt hand while active, the paid hand after the draw. */
  result: PokerHand;
  multiplier: string;
  payout: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export interface PokerConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  /** Best hand first; multiplier is the total returned per unit bet. */
  paytable: { hand: PokerHand; multiplier: number }[];
  rtpPercent: number;
}

export function fetchPokerConfig() {
  return apiFetch<PokerConfig>('/video-poker/config');
}

export function dealPoker(stake: number) {
  return apiFetch<PokerRound>('/video-poker/deal', { method: 'POST', body: JSON.stringify({ stake }) });
}

export function drawPoker(roundId: string, held: number[]) {
  return apiFetch<PokerRound>('/video-poker/draw', { method: 'POST', body: JSON.stringify({ roundId, held }) });
}

export function fetchActivePoker() {
  return apiFetch<{ round: PokerRound | null }>('/video-poker/active');
}

export function fetchPokerHistory(limit = 30) {
  return apiFetch<PokerRound[]>(`/video-poker/my-history?limit=${limit}`);
}

// ---- Diamonds ----

export type DiamondsResult = 'NONE' | 'PAIR' | 'TWO_PAIR' | 'THREE_OF_A_KIND' | 'FULL_HOUSE' | 'FOUR_OF_A_KIND' | 'FIVE_OF_A_KIND';
export interface DiamondsBet {
  id: string;
  stake: string;
  /** Colour (0-6) of each of the five gems, left to right. */
  gems: number[];
  result: DiamondsResult;
  multiplier: string;
  payout: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export interface DiamondsConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  colors: number;
  /** Best result first. */
  paytable: { result: DiamondsResult; multiplier: number; chancePercent: number }[];
  rtpPercent: number;
}

export function fetchDiamondsConfig() {
  return apiFetch<DiamondsConfig>('/diamonds/config');
}

export function playDiamonds(stake: number) {
  return apiFetch<DiamondsBet>('/diamonds/play', { method: 'POST', body: JSON.stringify({ stake }) });
}

export function fetchDiamondsHistory(limit = 30) {
  return apiFetch<DiamondsBet[]>(`/diamonds/my-history?limit=${limit}`);
}

// ---- Pump ----

export type PumpDifficulty = 'EASY' | 'MEDIUM' | 'HARD' | 'EXPERT';
export interface PumpRound {
  id: string;
  stake: string;
  difficulty: PumpDifficulty;
  status: 'ACTIVE' | 'WON' | 'LOST';
  pumps: number;
  /** The pump the balloon pops on — only once the round is over. */
  popAt: number | null;
  multiplier: string;
  payout: string;
  maxPumps: number;
  currentMultiplier: number;
  nextMultiplier: number;
  /** Chance the next pump doesn't pop, in percent. */
  nextChance: number;
  cashOut: number;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export interface PumpConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  slots: number;
  difficulties: Record<PumpDifficulty, { pops: number; maxPumps: number }>;
  /** multipliers[difficulty][pumps - 1] */
  multipliers: Record<PumpDifficulty, number[]>;
  rtpPercent: number;
}

export function fetchPumpConfig() {
  return apiFetch<PumpConfig>('/pump/config');
}

export function startPump(stake: number, difficulty: PumpDifficulty) {
  return apiFetch<PumpRound>('/pump/start', { method: 'POST', body: JSON.stringify({ stake, difficulty }) });
}

export function pumpOnce(roundId: string) {
  return apiFetch<PumpRound>('/pump/pump', { method: 'POST', body: JSON.stringify({ roundId }) });
}

export function cashOutPump(roundId: string) {
  return apiFetch<PumpRound>('/pump/cashout', { method: 'POST', body: JSON.stringify({ roundId }) });
}

export function fetchActivePump() {
  return apiFetch<{ round: PumpRound | null }>('/pump/active');
}

export function fetchPumpHistory(limit = 30) {
  return apiFetch<PumpRound[]>(`/pump/my-history?limit=${limit}`);
}

// ---- Coin Flip ----

export type CoinSide = 'HEADS' | 'TAILS';
export interface CoinFlipRound {
  id: string;
  stake: string;
  status: 'ACTIVE' | 'WON' | 'LOST';
  wins: number;
  /** The side called on each flip and where it landed: 0 heads, 1 tails. */
  picks: number[];
  results: number[];
  multiplier: string;
  payout: string;
  maxFlips: number;
  currentMultiplier: number;
  nextMultiplier: number;
  cashOut: number;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export interface CoinFlipConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  maxFlips: number;
  /** multipliers[wins - 1] */
  multipliers: number[];
  rtpPercent: number;
}

export function fetchCoinFlipConfig() {
  return apiFetch<CoinFlipConfig>('/coinflip/config');
}

export function startCoinFlip(stake: number) {
  return apiFetch<CoinFlipRound>('/coinflip/start', { method: 'POST', body: JSON.stringify({ stake }) });
}

export function flipCoin(roundId: string, side: CoinSide) {
  return apiFetch<CoinFlipRound>('/coinflip/flip', { method: 'POST', body: JSON.stringify({ roundId, side }) });
}

export function cashOutCoinFlip(roundId: string) {
  return apiFetch<CoinFlipRound>('/coinflip/cashout', { method: 'POST', body: JSON.stringify({ roundId }) });
}

export function fetchActiveCoinFlip() {
  return apiFetch<{ round: CoinFlipRound | null }>('/coinflip/active');
}

export function fetchCoinFlipHistory(limit = 30) {
  return apiFetch<CoinFlipRound[]>(`/coinflip/my-history?limit=${limit}`);
}

// ---- Casino Hold'em ----

export type HoldemHandClass = 'HIGH_CARD' | 'PAIR' | 'TWO_PAIR' | 'THREE_OF_A_KIND' | 'STRAIGHT' | 'FLUSH' | 'FULL_HOUSE' | 'FOUR_OF_A_KIND' | 'STRAIGHT_FLUSH' | 'ROYAL_FLUSH';
export type HoldemOutcome = 'FOLD' | 'DEALER_NOT_QUALIFIED' | 'WIN' | 'TIE' | 'LOSE';
export interface HoldemHand {
  id: string;
  ante: string;
  /** Ante plus the call, if made. */
  staked: string;
  status: 'ACTIVE' | 'WON' | 'LOST';
  /** Cards 0-51 (rank = card % 13, Ace = 0; suit = floor(card / 13)). */
  playerCards: number[];
  /** The flop while the hand is open, all five once it's over. */
  board: number[];
  /** Empty while the hand is open. */
  dealerCards: number[];
  action: 'CALL' | 'FOLD' | null;
  outcome: HoldemOutcome | null;
  player: { hand: HoldemHandClass; best: number[] } | null;
  dealer: { hand: HoldemHandClass; best: number[]; qualifies: boolean } | null;
  payout: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export interface HoldemConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  /** Ante winnings (x to 1) by the player's hand, best first. */
  antePays: { hand: HoldemHandClass; pays: number }[];
  /** Call winnings (x to 1) when the player beats a qualifying dealer. */
  callPays: number;
  rtpPercent: number;
}

export function fetchHoldemConfig() {
  return apiFetch<HoldemConfig>('/casino-holdem/config');
}

export function dealHoldem(ante: number) {
  return apiFetch<HoldemHand>('/casino-holdem/deal', { method: 'POST', body: JSON.stringify({ ante }) });
}

export function holdemAction(handId: string, action: 'CALL' | 'FOLD') {
  return apiFetch<HoldemHand>('/casino-holdem/action', { method: 'POST', body: JSON.stringify({ handId, action }) });
}

export function fetchActiveHoldem() {
  return apiFetch<{ hand: HoldemHand | null }>('/casino-holdem/active');
}

export function fetchHoldemHistory(limit = 30) {
  return apiFetch<HoldemHand[]>(`/casino-holdem/my-history?limit=${limit}`);
}

// ---------- Three Card Poker ----------

export type ThreeCardHandClass = 'HIGH_CARD' | 'PAIR' | 'FLUSH' | 'STRAIGHT' | 'THREE_OF_A_KIND' | 'STRAIGHT_FLUSH';
export type ThreeCardOutcome = 'FOLD' | 'DEALER_NOT_QUALIFIED' | 'WIN' | 'TIE' | 'LOSE';
export interface ThreeCardHand {
  id: string;
  ante: string;
  /** Pair Plus side bet, "0" if none. */
  pairPlus: string;
  /** Ante, Pair Plus and the play bet, if made. */
  staked: string;
  status: 'ACTIVE' | 'WON' | 'LOST';
  /** Cards 0-51 (rank = card % 13, Ace = 0; suit = floor(card / 13)). */
  playerCards: number[];
  /** Empty while the hand is open. */
  dealerCards: number[];
  action: 'PLAY' | 'FOLD' | null;
  outcome: ThreeCardOutcome | null;
  player: { hand: ThreeCardHandClass };
  dealer: { hand: ThreeCardHandClass; qualifies: boolean } | null;
  /** Part of the payout that came from Pair Plus. */
  pairPlusPayout: string;
  payout: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export interface ThreeCardConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  /** Ante winnings (x to 1) when the dealer doesn't qualify or the player wins. */
  antePays: number;
  /** Play winnings (x to 1) when the player beats a qualifying dealer. */
  playPays: number;
  /** Extra ante winnings for a straight or better whenever the player plays, best first. */
  anteBonus: { hand: ThreeCardHandClass; pays: number }[];
  /** Pair Plus winnings by the player's hand, best first. */
  pairPlus: { hand: ThreeCardHandClass; pays: number }[];
  rtpPercent: number;
  pairPlusRtpPercent: number;
}

export function fetchThreeCardConfig() {
  return apiFetch<ThreeCardConfig>('/three-card-poker/config');
}

export function dealThreeCard(ante: number, pairPlus: number) {
  return apiFetch<ThreeCardHand>('/three-card-poker/deal', { method: 'POST', body: JSON.stringify({ ante, pairPlus }) });
}

export function threeCardAction(handId: string, action: 'PLAY' | 'FOLD') {
  return apiFetch<ThreeCardHand>('/three-card-poker/action', { method: 'POST', body: JSON.stringify({ handId, action }) });
}

export function fetchActiveThreeCard() {
  return apiFetch<{ hand: ThreeCardHand | null }>('/three-card-poker/active');
}

export function fetchThreeCardHistory(limit = 30) {
  return apiFetch<ThreeCardHand[]>(`/three-card-poker/my-history?limit=${limit}`);
}

// ---------- Candy Blast (tumbling pay-anywhere slot) ----------

export type CandySymbol = 'BANANA' | 'GRAPES' | 'WATERMELON' | 'PLUM' | 'APPLE' | 'BLUE' | 'GREEN' | 'PURPLE' | 'HEART';
export type CandySym = CandySymbol | 'SCATTER' | 'BOMB';
export interface CandyCell {
  s: CandySym;
  /** A bomb's multiplier. */
  m?: number;
}
export interface CandyWin {
  symbol: CandySymbol;
  count: number;
  pay: number;
}
export interface CandyStep {
  /** Board before this step's burst (column by column, top row first). */
  grid: CandyCell[][];
  wins: CandyWin[];
  win: number;
  /** [col, row] of every bursting symbol. */
  burst: [number, number][];
}
export interface CandyRound {
  steps: CandyStep[];
  final: CandyCell[][];
  tumbleWin: number;
  /** Sum of the bombs on the final board, applied only if the tumbles won (0 = none). */
  bombTotal: number;
  scatters: number;
  scatterWin: number;
  win: number;
}
export interface CandyOutcome {
  base: CandyRound;
  freeSpins: CandyRound[];
  totalWin: number;
}
export interface CandySpinRow {
  id: string;
  stake: string;
  totalWin: string;
  payout: string;
  tumbles: number;
  freeSpins: number;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export interface CandyConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  rtpPercent: number;
  cols: number;
  rows: number;
  minCount: number;
  /** Pays for [8-9, 10-11, 12+], best symbol first. */
  paytable: { symbol: CandySymbol; pays: [number, number, number] }[];
  /** Lollipops once the tumbles end: 4, 5, 6+. */
  scatterPays: [number, number, number];
  scattersToTrigger: number;
  scattersToRetrigger: number;
  freeSpins: number;
  freeRetrigger: number;
  bombValues: number[];
}

export function fetchCandyConfig() {
  return apiFetch<CandyConfig>('/candy-blast/config');
}

export function spinCandy(stake: number) {
  return apiFetch<{ spin: CandySpinRow; outcome: CandyOutcome }>('/candy-blast/spin', { method: 'POST', body: JSON.stringify({ stake }) });
}

export function fetchCandyHistory(limit = 30) {
  return apiFetch<CandySpinRow[]>(`/candy-blast/my-history?limit=${limit}`);
}

// ---------- Gates of Zeus (6x5 pay-anywhere tumbles with multiplier orbs) ----------

export type ZeusSymbol = 'BLUE' | 'GREEN' | 'PURPLE' | 'RED' | 'YELLOW' | 'CHALICE' | 'RING' | 'HOURGLASS' | 'CROWN';
export type ZeusSym = ZeusSymbol | 'SCATTER' | 'ORB';
export interface ZeusCell {
  s: ZeusSym;
  /** An orb's multiplier. */
  m?: number;
}
export interface ZeusStep {
  grid: ZeusCell[][];
  wins: { symbol: ZeusSymbol; count: number; pay: number }[];
  win: number;
  burst: [number, number][];
}
export interface ZeusRound {
  steps: ZeusStep[];
  final: ZeusCell[][];
  tumbleWin: number;
  /** Orbs on the final board, counted only if the tumbles won (0 = none). */
  orbTotal: number;
  /** What the tumble win was multiplied by (1 = none); in free spins, the running total. */
  multiplier: number;
  scatters: number;
  scatterWin: number;
  win: number;
}
export interface ZeusOutcome {
  base: ZeusRound;
  freeSpins: ZeusRound[];
  finalMultiplier: number;
  totalWin: number;
}
export interface ZeusSpinRow {
  id: string;
  stake: string;
  totalWin: string;
  payout: string;
  tumbles: number;
  freeSpins: number;
  finalMultiplier: number;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export interface ZeusConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  rtpPercent: number;
  cols: number;
  rows: number;
  minCount: number;
  paytable: { symbol: ZeusSymbol; pays: [number, number, number] }[];
  scatterPays: [number, number, number];
  scattersToTrigger: number;
  scattersToRetrigger: number;
  freeSpins: number;
  freeRetrigger: number;
  orbValues: number[];
  maxWinX: number;
}

export function fetchZeusConfig() {
  return apiFetch<ZeusConfig>('/gates-of-zeus/config');
}

export function spinZeus(stake: number) {
  return apiFetch<{ spin: ZeusSpinRow; outcome: ZeusOutcome }>('/gates-of-zeus/spin', { method: 'POST', body: JSON.stringify({ stake }) });
}

export function fetchZeusHistory(limit = 30) {
  return apiFetch<ZeusSpinRow[]>(`/gates-of-zeus/my-history?limit=${limit}`);
}

// ---------- Wolf Moon (25-line slot with free spins and a Money Respin) ----------

export type WolfPayer = 'BUFFALO' | 'EAGLE' | 'COUGAR' | 'HORSE' | 'ACE' | 'KING' | 'QUEEN' | 'JACK';
export type WolfSym = WolfPayer | 'WILD' | 'SCATTER' | 'MOON';
export interface WolfCell {
  s: WolfSym;
  /** A moon's value in total bets. */
  v?: number;
  j?: 'MINI' | 'MAJOR';
}
export interface WolfLineWin {
  line: number;
  symbol: WolfPayer;
  count: number;
  pay: number;
}
export interface WolfBoard {
  grid: WolfCell[][];
  lines: WolfLineWin[];
  lineWin: number;
}
export interface WolfRespin {
  start: (WolfCell | null)[][];
  steps: { landed: [number, number, WolfCell][]; left: number }[];
  final: (WolfCell | null)[][];
  cash: number;
  minis: number;
  majors: number;
  mega: boolean;
  win: number;
}
export interface WolfOutcome {
  base: WolfBoard;
  scatters: number;
  moons: number;
  freeSpins: (WolfBoard & { giant: WolfSym })[];
  respin: WolfRespin | null;
  totalWin: number;
}
export interface WolfSpinRow {
  id: string;
  stake: string;
  totalWin: string;
  payout: string;
  freeSpins: number;
  moneyRespin: boolean;
  jackpot: 'MINI' | 'MAJOR' | 'MEGA' | null;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export interface WolfConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  rtpPercent: number;
  cols: number;
  rows: number;
  lines: number[][];
  paytable: { symbol: WolfPayer; pays: [number, number, number] }[];
  freeSpins: number;
  scatterReels: number[];
  moonsToTrigger: number;
  respins: number;
  moonValues: number[];
  jackpots: { MINI: number; MAJOR: number; MEGA: number };
  maxWinX: number;
}

export function fetchWolfConfig() {
  return apiFetch<WolfConfig>('/wolf-moon/config');
}

export function spinWolf(stake: number) {
  return apiFetch<{ spin: WolfSpinRow; outcome: WolfOutcome }>('/wolf-moon/spin', { method: 'POST', body: JSON.stringify({ stake }) });
}

export function fetchWolfHistory(limit = 30) {
  return apiFetch<WolfSpinRow[]>(`/wolf-moon/my-history?limit=${limit}`);
}

// ---------- Neon 777 (classic one-line slot with a Special Reel) ----------

export type Neon777Symbol = 'BLANK' | 'BAR1' | 'BAR2' | 'BAR3' | 'BLUE7' | 'RED7';
export type Neon777Result = 'RED7' | 'BLUE7' | 'ANY7' | 'BAR3' | 'BAR2' | 'BAR1' | 'ANYBAR' | 'NONE';
export interface Neon777Special {
  kind: 'NONE' | 'MULT' | 'BONUS' | 'RESPIN';
  value: number;
  chancePercent: number;
}
export interface Neon777Round {
  /** Stop of each main reel on its strip (the middle row). */
  stops: number[];
  /** Index into the config's special list. */
  special: number;
  result: Neon777Result;
  linePays: number;
  win: number;
}
export interface Neon777Outcome {
  rounds: Neon777Round[];
  totalWin: number;
}
export interface Neon777SpinRow {
  id: string;
  stake: string;
  totalWin: string;
  payout: string;
  respins: number;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export interface Neon777Config {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  strips: Neon777Symbol[][];
  linePays: Record<Exclude<Neon777Result, 'NONE'>, number>;
  special: Neon777Special[];
  maxRespins: number;
  hitRatePercent: number;
  rtpPercent: number;
}

export function fetchNeon777Config() {
  return apiFetch<Neon777Config>('/neon-777/config');
}

export function spinNeon777(stake: number) {
  return apiFetch<{ spin: Neon777SpinRow; outcome: Neon777Outcome }>('/neon-777/spin', { method: 'POST', body: JSON.stringify({ stake }) });
}

export function fetchNeon777History(limit = 30) {
  return apiFetch<Neon777SpinRow[]>(`/neon-777/my-history?limit=${limit}`);
}

// ---------- Fruit Machine (pub-style 3x3, five lines, Auto Nudge and Cash Ladder) ----------

export type FruitSymbol = 'CHERRY' | 'LEMON' | 'ORANGE' | 'PLUM' | 'GRAPES' | 'MELON' | 'BELL' | 'BAR' | 'SEVEN' | 'STAR';
export interface FruitLineWin {
  /** Index into the config's lines. */
  line: number;
  symbol: FruitSymbol;
  count: number;
  /** In line bets (the stake / lineCount). */
  pays: number;
}
export interface FruitOutcome {
  /** Where the reels first stop (the middle row's position on each strip). */
  stops: number[];
  nudges: number;
  /** Drops spent on each reel. */
  nudgePlan: number[];
  finalStops: number[];
  lines: FruitLineWin[];
  /** Top Cash Ladder rung reached (index into the config's ladder), or -1. */
  ladderRung: number;
  /** In stakes. */
  totalWin: number;
}
export interface FruitSpinRow {
  id: string;
  stake: string;
  totalWin: string;
  payout: string;
  nudges: number;
  ladderRung: number;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export interface FruitMachineConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  strips: FruitSymbol[][];
  lines: number[][];
  threePays: Partial<Record<FruitSymbol, number>>;
  twoCherries: number;
  lineCount: number;
  nudgeChances: { nudges: number; chancePercent: number }[];
  ladder: number[];
  climbChancePercent: number[];
  hitRatePercent: number;
  rtpPercent: number;
}

export function fetchFruitMachineConfig() {
  return apiFetch<FruitMachineConfig>('/fruit-machine/config');
}

export function spinFruitMachine(stake: number) {
  return apiFetch<{ spin: FruitSpinRow; outcome: FruitOutcome }>('/fruit-machine/spin', { method: 'POST', body: JSON.stringify({ stake }) });
}

export function fetchFruitMachineHistory(limit = 30) {
  return apiFetch<FruitSpinRow[]>(`/fruit-machine/my-history?limit=${limit}`);
}

// ---------- Fisherman's Catch (5x3, ten lines, fish-collecting free spins) ----------

export type FishSymbol = 'JACK' | 'QUEEN' | 'KING' | 'ACE' | 'LURE' | 'TACKLE' | 'ROD' | 'FISH' | 'BONUS' | 'WILD';
export interface FishLineWin {
  line: number;
  symbol: FishSymbol;
  count: number;
  /** In line bets (the stake / lineCount). */
  pays: number;
}
export interface FishFreeSpin {
  stops: number[];
  /** [reel][row] cash value of each fish, in stakes (0 where there's no fish). */
  fishValues: number[][];
  lines: FishLineWin[];
  fishermen: number;
  multiplier: number;
  /** In stakes. */
  collect: number;
  /** In stakes. */
  win: number;
  collected: number;
  spinsLeft: number;
  retrigger: number;
}
export interface FishermanOutcome {
  stops: number[];
  fishValues: number[][];
  lines: FishLineWin[];
  baseWin: number;
  boats: number;
  freeSpinsAwarded: number;
  freeSpins: FishFreeSpin[];
  /** In stakes. */
  totalWin: number;
}
export interface FishermanSpinRow {
  id: string;
  stake: string;
  totalWin: string;
  payout: string;
  freeSpins: number;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export interface FishermanConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  baseStrips: FishSymbol[][];
  freeStrips: FishSymbol[][];
  lines: number[][];
  lineCount: number;
  pays: Partial<Record<FishSymbol, [number, number, number]>>;
  wildPays: [number, number, number];
  fishValues: { value: number; chancePercent: number }[];
  freeSpinsFor: Record<string, number>;
  multipliers: number[];
  fishermenPerLevel: number;
  retriggerSpins: number;
  featureChancePercent: number;
  rtpPercent: number;
}

export function fetchFishermanConfig() {
  return apiFetch<FishermanConfig>('/fishermans-catch/config');
}

export function spinFisherman(stake: number) {
  return apiFetch<{ spin: FishermanSpinRow; outcome: FishermanOutcome }>('/fishermans-catch/spin', { method: 'POST', body: JSON.stringify({ stake }) });
}

export function fetchFishermanHistory(limit = 30) {
  return apiFetch<FishermanSpinRow[]>(`/fishermans-catch/my-history?limit=${limit}`);
}

// ---------- Book of Pharaoh (5x3, ten lines, book wild/scatter, expanding free-spin symbol) ----------

export type PharaohSymbol = 'TEN' | 'JACK' | 'QUEEN' | 'KING' | 'ACE' | 'ANKH' | 'SCARAB' | 'EYE' | 'PHARAOH' | 'BOOK';
export interface PharaohLineWin {
  line: number;
  symbol: PharaohSymbol;
  count: number;
  /** In line bets (the stake / lineCount). */
  pays: number;
}
export interface PharaohFreeSpin {
  stops: number[];
  lines: PharaohLineWin[];
  books: number;
  /** Reels the special symbol filled (empty when it didn't pay). */
  expandReels: number[];
  /** In stakes. */
  expand: number;
  /** In stakes. */
  win: number;
  retrigger: number;
  spinsLeft: number;
}
export interface PharaohOutcome {
  stops: number[];
  lines: PharaohLineWin[];
  books: number;
  /** Lines plus book scatter, in stakes. */
  baseWin: number;
  special: PharaohSymbol | null;
  freeSpins: PharaohFreeSpin[];
  /** In stakes. */
  totalWin: number;
}
export interface PharaohSpinRow {
  id: string;
  stake: string;
  totalWin: string;
  payout: string;
  freeSpins: number;
  special: PharaohSymbol | null;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export interface BookOfPharaohConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  strips: PharaohSymbol[][];
  lines: number[][];
  lineCount: number;
  pays: Record<Exclude<PharaohSymbol, 'BOOK'>, [number, number, number, number]>;
  scatterPays: Record<string, number>;
  freeSpins: number;
  featureChancePercent: number;
  rtpPercent: number;
}

export function fetchBookOfPharaohConfig() {
  return apiFetch<BookOfPharaohConfig>('/book-of-pharaoh/config');
}

export function spinBookOfPharaoh(stake: number) {
  return apiFetch<{ spin: PharaohSpinRow; outcome: PharaohOutcome }>('/book-of-pharaoh/spin', { method: 'POST', body: JSON.stringify({ stake }) });
}

export function fetchBookOfPharaohHistory(limit = 30) {
  return apiFetch<PharaohSpinRow[]>(`/book-of-pharaoh/my-history?limit=${limit}`);
}

// ---- Money Coming --------------------------------------------------------------

export interface MoneyComingSpecial {
  kind: 'NONE' | 'MULT' | 'WHEEL' | 'RESPIN';
  value: number;
  chancePercent: number;
}

export interface MoneyComingRound {
  stops: number[];
  special: number;
  /** Index into the wheel when the Lucky Wheel spun, else null. */
  wheel: number | null;
  /** The number the middle row reads (0 for no win). */
  reads: number;
  linePays: number;
  win: number;
}

export interface MoneyComingOutcome {
  rounds: MoneyComingRound[];
  totalWin: number;
}

export interface MoneyComingSpinRow {
  id: string;
  stake: string;
  totalWin: string;
  payout: string;
  respins: number;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}

export interface MoneyComingConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  strips: string[][];
  special: MoneyComingSpecial[];
  wheel: number[];
  maxRespins: number;
  /** How often each symbol stops on the line, reel by reel, at the RTP in force (missing from a server older than 1.0.166). */
  reels?: { symbol: string; chancePercent: number }[][];
  hitRatePercent: number;
  rtpPercent: number;
}

export function fetchMoneyComingConfig() {
  return apiFetch<MoneyComingConfig>('/money-coming/config');
}

export function spinMoneyComing(stake: number) {
  return apiFetch<{ spin: MoneyComingSpinRow; outcome: MoneyComingOutcome }>('/money-coming/spin', { method: 'POST', body: JSON.stringify({ stake }) });
}

export function fetchMoneyComingHistory(limit = 30) {
  return apiFetch<MoneyComingSpinRow[]>(`/money-coming/my-history?limit=${limit}`);
}

// --- Gift codes (the Home gift box) ---

export type GiftCodeRedeemed = { amount: number; balance: number };

export function redeemGiftCode(code: string) {
  return apiFetch<GiftCodeRedeemed>('/gift-codes/redeem', { method: 'POST', body: JSON.stringify({ code }) });
}

// --- Deposit / withdrawal history ---

export type WalletHistoryKind = 'deposit' | 'withdraw';

export type WalletHistory = {
  kind: WalletHistoryKind;
  /** All-time total of completed ones. */
  total: number;
  count: number;
  /** Withdrawals still waiting for approval. */
  pending: number;
  /** fee: what was kept back from a withdrawal (0 for a free one); providerFee: what the
   * payout company (RupayEx) took out of the transfer, once it is known. utr: the bank
   * reference of a withdrawal the admin paid by hand. */
  items: {
    id: string;
    amount: number;
    fee?: number;
    providerFee?: number | null;
    status: 'PENDING' | 'COMPLETED' | 'FAILED';
    createdAt: string;
    utr?: string | null;
    /** Deposits: the deposit's own number (quote it to support) and the bank's UTR once known. */
    depositNo?: string;
    /** Withdrawals: their own number, to quote to support (older servers leave it out). */
    withdrawNo?: string;
    depositUtr?: string | null;
  }[];
};

export function fetchWalletHistory(kind: WalletHistoryKind) {
  return apiFetch<WalletHistory>(`/wallet/history?kind=${kind}`);
}

// --- Balance records (every balance change) ---

export type BalanceRecordFilter = 'all' | 'income' | 'expense';

export type BalanceRecord = {
  id: string;
  type: BackendTransaction['type'];
  status: 'PENDING' | 'COMPLETED' | 'FAILED';
  provider: string | null;
  amount: number;
  /** Signed change to the balance (0 for a deposit that never completed). */
  change: number;
  /** Balance right after this record. */
  balanceAfter: number;
  createdAt: string;
};

export function fetchBalanceRecords(filter: BalanceRecordFilter, before?: string) {
  const params = `filter=${filter}&limit=50${before ? `&before=${before}` : ''}`;
  return apiFetch<{ items: BalanceRecord[]; hasMore: boolean }>(`/wallet/records?${params}`);
}

// --- VIP and ranking (real data) ---

export type VipStatus = {
  /** Total staked in games; ₹1 = 1 XP. */
  xp: number;
  level: number;
  levels: {
    level: number;
    xpRequired: number;
    weeklyBonus?: number;
    upgradeBonus?: number;
    dailyWithdrawalLimit?: number;
    freeWithdrawals?: number;
  }[];
  withdrawalFee?: WithdrawalFee;
  claimedUpgrades: number[];
  /** True once this month's bonus is taken (the "weekly" bonus is now paid monthly). */
  monthlyClaimed?: boolean;
  /** When the next monthly bonus opens. */
  nextMonthlyAt?: string;
  /** Levels whose monthly bonus was already taken this month. */
  weeklyClaimedLevels: number[];
  history: { kind: 'upgrade' | 'weekly'; level: number; amount: number; createdAt: string }[];
};

export function fetchVipStatus() {
  return apiFetch<VipStatus>('/players/vip');
}

export function claimVipBonus(kind: 'upgrade' | 'weekly', level: number) {
  return apiFetch<{ amount: number; balance: number }>('/players/vip/claim', { method: 'POST', body: JSON.stringify({ kind, level }) });
}

export type RankingPeriod = 'day' | 'week' | 'month';

export type Ranking = {
  period: RankingPeriod | null;
  periodDays: number;
  /** When this period's list starts again. */
  endsAt: string | null;
  /** What all players together won in the period. */
  totalWon: number;
  top: { rank: number; name: string; won: number; isMe: boolean }[];
  me: { rank: number | null; won: number };
  players: number;
};

/** Players ranked by what they won in games today, this week or this month (India time). */
export function fetchRanking(period: RankingPeriod) {
  return apiFetch<Ranking>(`/players/ranking?period=${period}`);
}

// --- Agent program (EARN): invites, team commission, Agent Jackpot ---

export type AgentRules = {
  maxDepth: number;
  teamLevels: { level: number; teamSize: number; teamBetting: number }[];
  /** % of subordinate levels 1-6's bets, by team level. */
  betRebate: number[][];
  /** % of level-1 subordinates' deposits, by team level. */
  topUpRebate: number[];
  join: { inviterReward: number; inviteeReward: number; minDeposit: number; wagerMultiple: number; dailyCap: number };
  milestones: { count: number; reward: number }[];
  jackpot: { poolPercent: number; minCommission: number; prizes: { from: number; to: number; percent: number }[] };
};

export type JackpotEntry = { rank: number; name: string; uid?: number | null; commission: number; percent: number; prize: number; isMe?: boolean };

export type AgentSummary = {
  inviteCode: string;
  inviteUrl: string;
  team: { level: number; size: number; betting: number; direct: number; next: { level: number; teamSize: number; teamBetting: number } | null };
  rates: { betUpTo: number; depositUpTo: number };
  rewards: { claimable: number; total: number; today: number; invitation: number };
  invite: AgentRules['join'] & {
    todayLeft: number;
    invitees: number;
    qualified: number;
    rewards: number;
    milestones: { count: number; reward: number; reached: boolean }[];
  };
  jackpot: { weekKey: string; endsAt: string; pool: number; minCommission: number; myCommission: number; myRank: number | null; top: JackpotEntry[] };
  rules: AgentRules;
};

export type AgentRewardKind = 'BET' | 'DEPOSIT' | 'TASK' | 'INVITE' | 'JACKPOT';

export function fetchAgentSummary() {
  return apiFetch<AgentSummary>('/agent/summary');
}

export function fetchAgentRewards(month: string, kind?: AgentRewardKind) {
  return apiFetch<{
    month: string;
    total: number;
    items: { id: string; kind: AgentRewardKind; periodKey: string; amount: number; invitees: number; earnedAt: string; claimed: boolean }[];
  }>(`/agent/rewards?month=${month}${kind ? `&kind=${kind}` : ''}`);
}

export function fetchAgentClaims() {
  return apiFetch<{ id: string; amount: number; createdAt: string; status: string }[]>('/agent/claims');
}

export function claimAgentRewards() {
  return apiFetch<{ amount: number; balance: number }>('/agent/claim', { method: 'POST' });
}

export function fetchAgentTeam(depth: number) {
  return apiFetch<{
    counts: { depth: number; count: number }[];
    members: { name: string; joinedAt: string; betting: number; deposited: boolean }[];
  }>(`/agent/team?depth=${depth}`);
}

export function fetchJackpotRanking() {
  return apiFetch<{ weekKey: string; endsAt: string; pool: number; minCommission: number; list: JackpotEntry[] }>('/agent/jackpot');
}

export function fetchJackpotHistory() {
  return apiFetch<{ weekKey: string; pool: number; paid: number; rolledOver: number; winners: JackpotEntry[] }[]>('/agent/jackpot/history');
}

// --- Games page "Hot" list ---

/** The most played games (by bets in the last 30 days), most played first. */
export function fetchHotGames() {
  return apiFetch<{ games: { key: string; plays30d: number; players30d: number }[] }>('/players/hot-games');
}

// --- Customer Service page (backend supportRequestService.ts) ---

export type SupportConfig = { telegramUrl: string | null; appDownloadUrl: string | null; websiteUrl: string };
export function fetchSupportConfig() {
  return apiFetch<SupportConfig>('/support/config');
}

export type SupportOrder = { kind: 'deposit' | 'withdraw'; orderNo: string; amount: number; status: string; createdAt: string };
export function fetchSupportOrders() {
  return apiFetch<SupportOrder[]>('/support/orders');
}

export type DepositVerifyResult = { status: 'COMPLETED' | 'VERIFIED' | 'REVIEW' | 'PENDING' | 'FAILED' | 'REVERSED'; amount: number; message: string };
export function verifyDepositOrder(orderRef: string) {
  return apiFetch<DepositVerifyResult>('/support/deposit-verify', { method: 'POST', body: JSON.stringify({ orderRef }) });
}

export type SupportRequestCategory = 'DEPOSIT_NOT_RECEIVED' | 'WITHDRAWAL_PROBLEM';
export function createSupportRequest(body: {
  category: SupportRequestCategory;
  orderRef: string;
  utr?: string;
  message?: string;
  image?: { base64: string; type: string };
}) {
  return apiFetch<{ ticketId: string }>('/support/requests', { method: 'POST', body: JSON.stringify(body) });
}

export type SupportRequestItem = {
  id: string;
  topic: string;
  category: SupportRequestCategory | null;
  orderRef: string | null;
  amount: number | null;
  utr: string | null;
  status: 'OPEN' | 'RESOLVED';
  createdAt: string;
  resolvedAt: string | null;
  messages: { sender: 'USER' | 'ADMIN'; text: string; createdAt: string }[];
};
export function fetchMySupportRequests() {
  return apiFetch<SupportRequestItem[]>('/support/requests');
}

// --- Messages to the player (backend playerNotificationService.ts) ---

export type PlayerNotification = {
  id: string;
  kind: 'ADMIN_BONUS' | 'ADMIN_DEPOSIT' | 'WITHDRAWAL_REFUND' | 'ADMIN_MESSAGE' | 'BROADCAST' | string;
  title: string;
  body: string;
  amount: number | null;
  /** A gift code the message offers: the app shows a Redeem button. */
  giftCode: string | null;
  readAt: string | null;
  createdAt: string;
};
export function fetchNotifications() {
  return apiFetch<{ unread: number; items: PlayerNotification[] }>('/notifications');
}
export function markNotificationsRead(ids?: string[]) {
  return apiFetch<{ ok: true }>('/notifications/read', { method: 'POST', body: JSON.stringify(ids ? { ids } : {}) });
}

// --- Deposit offer popup (backend depositBonusService.playerDepositOffer) ---

export type DepositOfferStage = {
  /** 1 = first deposit. */
  number: number;
  tiers: { min: number; bonus: number }[];
  /** What the player deposited for this one, once made. */
  deposited: number | null;
  /** The bonus that deposit reached. */
  bonus: number;
};
export type DepositOffer = { enabled: boolean; nextDeposit: number; stages: DepositOfferStage[] };
export function fetchDepositOffer() {
  return apiFetch<DepositOffer>('/wallet/deposit-offer');
}

// --- Promotion page (backend promotionService.ts) ---

export type PromoTile = { key: string; label: string; icon: string; visible: boolean };
export type PromoBanner = { id: string; title: string; width: number; height: number; imageUrl: string; buttonTarget: string | null };
/** Server builds from 2026-12 add weeklyBonus: whether the Weekly Deposit Bonus card is shown, and what all its tiers pay together. */
export function fetchPromotionPage() {
  return apiFetch<{
    tiles: PromoTile[];
    banners: PromoBanner[];
    weeklyBonus?: { enabled: boolean; maxBonus: number };
    // server builds from 2026-12-07: the New Invitation Bonus card
    inviteBonus?: { enabled: boolean; maxBonus: number };
    /** Server builds from 2026-12 add depositBanner: the Deposit Bonus card, and what a tap on it opens ("Deposit" unless the admin picked something else). */
    depositBanner?: { enabled: boolean; target: string };
  }>('/promotion');
}

// --- Weekly Deposit Bonus (backend weeklyBonusService.ts): Saturday-to-Friday deposits, claimed on the next Saturday ---

export type WeeklyTier = { deposit: number; bonus: number };
export type WeeklyBonusView = {
  enabled: boolean;
  tiers: WeeklyTier[];
  maxBonus: number;
  /** this week (Saturday 00:00 to the next Saturday, India time): the deposits so far */
  week: { key: string; start: string; end: string; deposits: number };
  /** the week before: its deposits, the bonus they earned, and whether it can be claimed now (only on the Saturday after it) */
  lastWeek: { key: string; start: string; end: string; deposits: number; reward: number; claimed: { amount: number; at: string } | null; claimable: boolean };
  claimDay: boolean;
  claimEndsAt: string | null;
  nextClaimDay: string;
};
export type WeeklyBonusClaim = { weekKey: string; weekStart: string; weekEnd: string; deposits: number; amount: number; claimedAt: string };
export function fetchWeeklyBonus() {
  return apiFetch<WeeklyBonusView>('/promotion/weekly-bonus');
}
export function claimWeeklyBonus() {
  return apiFetch<{ amount: number; deposits: number; balance: number }>('/promotion/weekly-bonus/claim', { method: 'POST' });
}
export function fetchWeeklyBonusHistory() {
  return apiFetch<{ claims: WeeklyBonusClaim[] }>('/promotion/weekly-bonus/history');
}

// --- New Invitation Bonus (backend inviteBonusService.ts): treasure chests for valid invitees ---

export type InviteChest = { people: number; bonus: number; reached: boolean; claimed: { amount: number; at: string } | null };
export type InviteBonusView = {
  enabled: boolean;
  inviteCode: string;
  inviteUrl: string;
  qrUrl: string;
  rules: { minDeposit: number; minBets: number; days: number; since: string | null };
  invited: number;
  valid: number;
  maxBonus: number;
  tiers: InviteChest[];
};
export type InviteRecordRow = {
  name: string;
  joinedAt: string;
  endsAt: string;
  deposits: number;
  bets: number;
  status: 'valid' | 'pending' | 'expired' | 'not-counted';
};
export function fetchInviteBonus() {
  return apiFetch<InviteBonusView>('/promotion/invite-bonus');
}
export function claimInviteChest(people: number) {
  return apiFetch<{ people: number; amount: number; valid: number; balance: number }>('/promotion/invite-bonus/claim', { method: 'POST', body: JSON.stringify({ people }) });
}
export function fetchInviteRecord() {
  return apiFetch<{ rules: { minDeposit: number; minBets: number; days: number }; invitees: InviteRecordRow[] }>('/promotion/invite-bonus/record');
}

export type BettingTask = {
  id: string;
  period: 'daily' | 'weekly';
  category: string;
  target: number;
  reward: number;
  progress: number;
  complete: boolean;
  claimed: boolean;
  resetsAt: string;
};
export function fetchBettingTasks() {
  return apiFetch<{ tasks: BettingTask[] }>('/promotion/tasks');
}
export function claimBettingTask(id: string) {
  return apiFetch<{ amount: number; balance: number }>(`/promotion/tasks/${encodeURIComponent(id)}/claim`, { method: 'POST' });
}

// ---- Teen Patti Club (real Teen Patti for 2 or 3 players; the house keeps a rake of at least 5% of every pot) ----
export interface ClubBootInfo {
  boot: number;
  /** The wallet needed to sit down (and to be dealt in again). */
  minBalance: number;
  /** The most the Blind stake can grow to; a Seen chaal at that stake costs twice that (maxBet). */
  maxStake: number;
  maxBet: number;
  /** When the pot reaches this, everyone still in is shown and the best hand wins. */
  potLimit: number;
}
export interface ClubConfig {
  /** The boots of Quick Play. */
  boots: ClubBootInfo[];
  /** Table sizes (2 to 5 players). */
  seats: number[];
  /** The boots a player can make a table with: whole multiples of `step` from `min` to `max`. */
  customBoot: { min: number; max: number; step: number };
  /** A table that is not full starts this long after its second player sat. */
  fillWaitSeconds: number;
  rakePercent: number;
  turnSeconds: number;
  sideShowSeconds: number;
  maxStakeTimes: number;
  potLimitTimes: number;
  minBalanceTimes: number;
  handNames: string[];
}
export interface ClubLobbyBoot extends ClubBootInfo {
  sizes: { seats: number; waiting: number; playing: number }[];
}
/** A table a player made that is open to everybody and has a seat free. */
export interface ClubOpenTable {
  id: string;
  boot: number;
  seats: number;
  /** How many are sitting there now. */
  players: number;
  /** Hands have been played at this table (it is in the middle of a game, new players are dealt in from the next hand). */
  started: boolean;
  phase: ClubPhase;
}
export interface ClubLobby {
  now: number;
  balance: number;
  rakePercent: number;
  boots: ClubLobbyBoot[];
  open: ClubOpenTable[];
  online: number;
  mine: { tableId: string; boot: number; seats: number; phase: ClubPhase; isPrivate: boolean } | null;
}
export type ClubPhase = 'WAITING' | 'STARTING' | 'PLAYING' | 'RESULT';
export type ClubLogKind = 'DEAL' | 'SEE' | 'CHAAL' | 'RAISE' | 'PACK' | 'TIMEOUT' | 'LEFT' | 'SHOW' | 'SIDE_ASK' | 'SIDE_YES' | 'SIDE_NO' | 'SIDE_LOSS' | 'END';
export interface ClubLogEntry {
  seq: number;
  at: number;
  kind: ClubLogKind;
  seat: number;
  /** The other seat of a side show. */
  to?: number;
  amount?: number;
  /** Who the entry is about (and the other player of a side show), by name: the seat may belong to somebody else by the time it is read. */
  name: string;
  toName?: string;
}
export interface ClubHandPlayer {
  seat: number;
  name: string;
  uid: number | null;
  seen: boolean;
  packed: boolean;
  invested: number;
  timedOut: boolean;
  left: boolean;
  dealer: boolean;
  /** Card 0..51 = suit * 13 + (rank - 1), suits S H C D. Only the cards this player may see. */
  cards: number[] | null;
  handName: string | null;
}
export interface ClubActions {
  see: boolean;
  pack: boolean;
  chaal: number | null;
  raise: { cost: number; stake: number } | null;
  show: number | null;
  sideShow: boolean;
  respond: boolean;
}
export interface ClubHand {
  no: number;
  boot: number;
  pot: number;
  stake: number;
  maxStake: number;
  potLimit: number;
  rakePercent: number;
  turnSeat: number | null;
  turnNo: number;
  turnEndsAt: number;
  sideShow: { fromSeat: number; toSeat: number; endsAt: number } | null;
  over: boolean;
  seedHash: string;
  seed: string | null;
  players: ClubHandPlayer[];
  log: ClubLogEntry[];
  result: {
    endedBy: 'PACK' | 'SHOW' | 'POT_LIMIT';
    winnerSeats: number[];
    payouts: { seat: number; amount: number }[];
    pot: number;
    rake: number;
    rakeBps: number;
    shownSeats: number[];
    askerSeat: number | null;
  } | null;
  you: { seat: number; actions: ClubActions } | null;
}
export type ClubSeatInfo =
  | { seat: number; empty: true }
  | { seat: number; empty: false; name: string; uid: number | null; you: boolean; left: boolean; inHand: boolean; away: boolean };
export interface ClubTable {
  id: string;
  boot: number;
  seats: number;
  isPrivate: boolean;
  /** Made by a player with their own boot and size. */
  custom: boolean;
  code: string | null;
  host: boolean;
  /** The countdown is a wait for more players (the table is not full), not the last seconds before the deal. */
  filling: boolean;
  canStart: boolean;
  phase: ClubPhase;
  version: number;
  now: number;
  startsAt: number | null;
  handNo: number;
  rakePercent: number;
  minBalance: number;
  maxStake: number;
  potLimit: number;
  turnSeconds: number;
  balance: number;
  /** The player's own seat number. */
  you: number | null;
  seatsInfo: ClubSeatInfo[];
  hand: ClubHand | null;
}
export type ClubTableResponse = { table: ClubTable | null; now: number; unchanged?: undefined } | { unchanged: true; version: number; now: number; table?: undefined };
export type ClubActionKind = 'SEE' | 'PACK' | 'CHAAL' | 'RAISE' | 'SHOW' | 'SIDE_SHOW' | 'ACCEPT' | 'DENY';
export interface ClubHistoryHand {
  id: string;
  at: string;
  outcome: 'WON' | 'LOST' | 'PACKED' | 'LEFT';
  invested: number;
  payout: number;
  boot: number | null;
  pot: number | null;
  rake: number | null;
  endedBy: 'PACK' | 'SHOW' | 'POT_LIMIT' | null;
  seedHash: string | null;
  seed: string | null;
  players: { name: string; you: boolean; invested: number; payout: number; packed: boolean; cards: number[] | null }[];
}
export function fetchClubConfig() {
  return apiFetch<ClubConfig>('/teen-patti-club/config');
}
export function fetchClubLobby() {
  return apiFetch<ClubLobby>('/teen-patti-club/lobby');
}
export function joinClub(boot: number, seats: number) {
  return apiFetch<ClubTableResponse>('/teen-patti-club/join', { method: 'POST', body: JSON.stringify({ boot, seats }) });
}
export function createClub(boot: number, seats: number, isPrivate: boolean) {
  return apiFetch<ClubTableResponse>('/teen-patti-club/create', { method: 'POST', body: JSON.stringify({ boot, seats, isPrivate }) });
}
export function joinOpenClub(tableId: string) {
  return apiFetch<ClubTableResponse>('/teen-patti-club/join-table', { method: 'POST', body: JSON.stringify({ tableId }) });
}
export function joinClubByCode(code: string) {
  return apiFetch<ClubTableResponse>('/teen-patti-club/join-code', { method: 'POST', body: JSON.stringify({ code }) });
}
export function startPrivateClub() {
  return apiFetch<ClubTableResponse>('/teen-patti-club/start', { method: 'POST', body: '{}' });
}
export function fetchMyClubTable(since?: number) {
  return apiFetch<ClubTableResponse>(`/teen-patti-club/table${since !== undefined ? `?since=${since}` : ''}`);
}
export function clubAction(action: ClubActionKind, turnNo?: number) {
  return apiFetch<ClubTableResponse>('/teen-patti-club/action', { method: 'POST', body: JSON.stringify({ action, turnNo }) });
}
export function leaveClub() {
  return apiFetch<{ left: boolean }>('/teen-patti-club/leave', { method: 'POST', body: '{}' });
}
export function fetchClubHistory(limit = 30) {
  return apiFetch<ClubHistoryHand[]>(`/teen-patti-club/history?limit=${limit}`);
}

// ---- Ring Gauntlet (the rules of Vortex: three rings at once, one bet for a round, OUT takes the board) ----
export type RingShape = 'CIRCLE' | 'TRIANGLE' | 'SQUARE';
/** What a spin lands: a ring's sign, a blank (nothing happens) or OUT (everything on the board is lost, the round ends). */
export type RingSymbol = RingShape | 'BLANK' | 'OUT';
export interface RingBoardFill {
  circle: number;
  triangle: number;
  square: number;
}
export interface RingBoardConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  rtpPercent: number;
  maxSpins: number;
  /** Chances (per cent) of the spin that starts a round. */
  startChances: Record<RingSymbol, number>;
  /** What the bonus of the full square ring adds to its last number (one of them, each as likely). */
  bonusAdds: number[];
  /** `bonus`: what a hit on the full ring pays, x the bet (the square ring has the bonus above instead). */
  rings: { ring: RingShape; ladder: number[]; bonus: number }[];
}
export interface RingBoardRound extends RingBoardFill {
  id: string;
  stake: number;
  spins: number;
  /** What the board is worth, x the bet. */
  multiplier: number;
  /** Paid so far: part cash-outs, the bonus of a full ring, the cash-out. */
  payout: number;
  status: 'PENDING' | 'WON' | 'LOST';
  endReason: 'OUT' | 'CASHOUT' | 'BONUS' | 'MAX_PAYOUT' | 'SPIN_LIMIT' | null;
  nextChances: Record<RingSymbol, number>;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
  settledAt: string | null;
}
export interface RingSpinResult {
  round: RingBoardRound;
  symbol: RingSymbol;
  before: RingBoardFill;
  /** Paid at once by a hit on a full ring. */
  instant: number;
  bonusAdd: number | null;
  /** Paid because the round ended by itself with segments on the board. */
  cashedOut: number;
  balance: number;
}
export interface RingPayoutResult {
  round: RingBoardRound;
  paid: number;
  balance: number;
}
export function fetchRingBoardConfig() {
  return apiFetch<RingBoardConfig>('/ring-gauntlet/v2/config');
}
/** The open round, if any. `oldPayout`: an open round of the game as it was before was cashed out for this much. */
export function fetchRingBoardCurrent() {
  return apiFetch<{ round: RingBoardRound | null; oldPayout: number }>('/ring-gauntlet/v2/current');
}
export function fetchRingBoardHistory(limit = 30) {
  return apiFetch<RingBoardRound[]>(`/ring-gauntlet/v2/history?limit=${limit}`);
}
export function spinRingBoard(stake: number) {
  return apiFetch<RingSpinResult>('/ring-gauntlet/v2/spin', { method: 'POST', body: JSON.stringify({ stake }) });
}
export function cashOutRingBoard(roundId: string) {
  return apiFetch<RingPayoutResult>('/ring-gauntlet/v2/cashout', { method: 'POST', body: JSON.stringify({ roundId }) });
}
export function partCashOutRingBoard(roundId: string) {
  return apiFetch<RingPayoutResult>('/ring-gauntlet/v2/part-cashout', { method: 'POST', body: JSON.stringify({ roundId }) });
}

// ---- Turbo Sevens (one-payline 777 slot with a fourth bonus reel: multipliers, cash symbols, a respin wheel) ----
export type TurboSymbol = 'FLAME7' | 'RED7' | 'GOLD7' | 'GREEN2BAR' | 'BLUE1BAR' | 'BLANK';
export type TurboBonusSymbol = 'EMPTY' | 'X2' | 'X5' | 'X10' | 'CASH2' | 'CASH20' | 'RESPIN';
export type TurboLineKind = 'FLAME7' | 'RED7' | 'GOLD7' | 'GREEN2BAR' | 'BLUE1BAR' | 'ANY7' | 'ANYBAR' | 'ANY' | 'NONE';
export interface TurboStep {
  stops: number[];
  bonusStop: number;
  /** What each main reel shows: [top, middle, bottom]. */
  window: TurboSymbol[][];
  bonusWindow: TurboBonusSymbol[];
  bonus: TurboBonusSymbol;
  line: TurboLineKind;
  linePay: number;
  multiplier: number;
  cash: number;
  win: number;
}
export interface TurboOutcome {
  /** The paid spin, then the respins the wheel awarded. */
  spins: TurboStep[];
  respins: number;
  totalWin: number;
}
export interface TurboSpinRow {
  id: string;
  stake: number;
  totalWin: number;
  payout: number;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export interface TurboSevensConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  symbols: TurboSymbol[];
  strips: TurboSymbol[][];
  bonusStrip: TurboBonusSymbol[];
  pays: Record<string, number>;
  anyPays: { ANY7: number; ANYBAR: number; ANY: number };
  multipliers: Record<string, number>;
  cashPays: Record<string, number>;
  wheel: { respins: number; weight: number }[];
  maxRespins: number;
  hitRatePercent: number;
  respinChanceOneIn: number;
  rtpPercent: number;
}
export function fetchTurboSevensConfig() {
  return apiFetch<TurboSevensConfig>('/turbo-sevens/config');
}
export function spinTurboSevens(stake: number) {
  return apiFetch<{ spin: TurboSpinRow; outcome: TurboOutcome }>('/turbo-sevens/spin', { method: 'POST', body: JSON.stringify({ stake }) });
}
export function fetchTurboSevensHistory(limit = 30) {
  return apiFetch<TurboSpinRow[]>(`/turbo-sevens/my-history?limit=${limit}`);
}

// ---- Garuda Gold (3 reels, five lines, a multiplier reel with NUDGE coins, and an EX bet) ----
export type GarudaSymbol = 'WILD' | 'RUBY' | 'SAPPHIRE' | 'EMERALD' | 'A' | 'K' | 'Q' | 'J';
export type GarudaCoin = 'X1' | 'X2' | 'X3' | 'X5' | 'X10' | 'X15' | 'X20' | 'X25' | 'X50' | 'X100' | 'X500' | 'NUDGE';
export interface GarudaLineWin {
  /** 0 top row, 1 middle, 2 bottom, 3 the diagonal from the top left, 4 the one from the bottom left. */
  line: number;
  symbol: GarudaSymbol;
  pay: number;
}
export interface GarudaOutcome {
  ex: boolean;
  stops: number[];
  /** window[reel] = [top, middle, bottom] of reels 1 to 3. */
  window: GarudaSymbol[][];
  coinStop: number;
  /** The five coins in sight on the multiplier reel, top to bottom; the middle one counts. */
  coinWindow: GarudaCoin[];
  coin: GarudaCoin;
  /** Where the NUDGE took the multiplier reel (a winning spin whose centre coin was a NUDGE). */
  nudge: GarudaCoin | null;
  lines: GarudaLineWin[];
  linePay: number;
  multiplier: number;
  totalWin: number;
}
export interface GarudaSpinRow {
  id: string;
  stake: number;
  cost: number;
  extraBet: boolean;
  totalWin: number;
  multiplier: number;
  payout: number;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export interface GarudaGoldConfig {
  minStake: number;
  maxStake: number;
  maxPayout: number;
  symbols: GarudaSymbol[];
  strips: GarudaSymbol[][];
  lines: number[][];
  pays: Record<GarudaSymbol, number>;
  coinStrips: { normal: GarudaCoin[]; ex: GarudaCoin[] };
  coinValues: Record<string, number>;
  coinCounts: { normal: Partial<Record<GarudaCoin, number>>; ex: Partial<Record<GarudaCoin, number>> };
  nudgeWeights: { normal: Partial<Record<GarudaCoin, number>>; ex: Partial<Record<GarudaCoin, number>> };
  exCost: number;
  hitRatePercent: number;
  nudgeChanceOneIn: { normal: number; ex: number };
  maxWinStakes: number;
  rtpPercent: number;
  exRtpPercent: number;
}
export function fetchGarudaGoldConfig() {
  return apiFetch<GarudaGoldConfig>('/garuda-gold/config');
}
export function spinGarudaGold(stake: number, ex: boolean) {
  return apiFetch<{ spin: GarudaSpinRow; outcome: GarudaOutcome }>('/garuda-gold/spin', { method: 'POST', body: JSON.stringify({ stake, ex }) });
}
export function fetchGarudaGoldHistory(limit = 30) {
  return apiFetch<GarudaSpinRow[]>(`/garuda-gold/my-history?limit=${limit}`);
}

// ---- The gem-wheel slot (working name Ratna Chakra: 3 reels, five lines, a multiplier reel with WHEEL coins that spin the
// two-ring Lucky Wheel, and an EX bet) ----
export type GemSymbol = 'WILD' | 'DIAMOND' | 'AMETHYST' | 'TOPAZ' | 'A' | 'K' | 'Q' | 'J';
export type GemCoin = 'X1' | 'X2' | 'X3' | 'X5' | 'X10' | 'X15' | 'WHEEL';
export interface GemLineWin {
  /** 0 top row, 1 middle, 2 bottom, 3 the diagonal from the top left, 4 the one from the bottom left. */
  line: number;
  symbol: GemSymbol;
  pay: number;
}
export interface GemWheelSpinResult {
  /** The outer segment the wheel stopped on, and the inner (royal) one when the outer one is ROYAL. */
  outer: number;
  inner: number | null;
  /** The prize in bets. */
  prize: number;
}
export interface GemWheelOutcome {
  ex: boolean;
  stops: number[];
  /** window[reel] = [top, middle, bottom] of reels 1 to 3. */
  window: GemSymbol[][];
  coinStop: number;
  /** The three coins in sight on the multiplier reel, top to bottom; the middle one counts. */
  coinWindow: GemCoin[];
  coin: GemCoin;
  /** The Lucky Wheel's spin (a WHEEL coin in the middle). */
  wheel: GemWheelSpinResult | null;
  lines: GemLineWin[];
  linePay: number;
  multiplier: number;
  lineWin: number;
  wheelWin: number;
  totalWin: number;
}
export interface GemWheelSpinRow {
  id: string;
  stake: number;
  cost: number;
  extraBet: boolean;
  totalWin: number;
  multiplier: number;
  wheelPrize: number;
  payout: number;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export type GemWheelSegment = number | 'ROYAL';
export interface GemWheelConfig {
  name: string;
  minStake: number;
  maxStake: number;
  maxPayout: number;
  symbols: GemSymbol[];
  strips: GemSymbol[][];
  lines: number[][];
  pays: Record<GemSymbol, number>;
  coinStrips: { normal: GemCoin[]; ex: GemCoin[] };
  coinValues: Record<string, number>;
  coinCounts: { normal: Partial<Record<GemCoin, number>>; ex: Partial<Record<GemCoin, number>> };
  wheel: { outer: GemWheelSegment[]; inner: number[] };
  exCost: number;
  hitRatePercent: number;
  wheelChanceOneIn: { normal: number; ex: number };
  royalChanceOneIn: { normal: number; ex: number };
  wheelMeanStakes: number;
  maxWinStakes: number;
  rtpPercent: number;
  exRtpPercent: number;
}
export function fetchGemWheelConfig() {
  return apiFetch<GemWheelConfig>('/gem-wheel/config');
}
export function spinGemWheel(stake: number, ex: boolean) {
  return apiFetch<{ spin: GemWheelSpinRow; outcome: GemWheelOutcome }>('/gem-wheel/spin', { method: 'POST', body: JSON.stringify({ stake, ex }) });
}
export function fetchGemWheelHistory(limit = 30) {
  return apiFetch<GemWheelSpinRow[]>(`/gem-wheel/my-history?limit=${limit}`);
}

// ---- The wildlife ways slot (working name Bison Thunder: 6 reels x 4 rows, 4096 ways, free games with x2/x3/x5 WILDs, buy bonus) ----
export type BisonSymbol = 'WILD' | 'SCATTER' | 'BISON' | 'BEAR' | 'WOLF' | 'EAGLE' | 'MOOSE' | 'A' | 'K' | 'Q' | 'J' | 'TEN' | 'NINE';
export type BisonPaying = Exclude<BisonSymbol, 'WILD' | 'SCATTER'>;
export interface BisonWayWin {
  symbol: BisonPaying;
  /** How many reels in a row from the first (3 to 6). */
  reels: number;
  ways: number;
  /** The ways counted with their WILDs' multipliers. */
  weightedWays: number;
  /** What one way pays, in bets. */
  pay: number;
  win: number;
}
export interface BisonFreeGame {
  stops: number[];
  /** window[reel] = the four symbols, top to bottom. */
  window: BisonSymbol[][];
  /** Each WILD cell's multiplier (null elsewhere). */
  mults: (number | null)[][];
  wins: BisonWayWin[];
  waysWin: number;
  scatters: number;
  scatterWin: number;
  added: number;
  win: number;
}
export interface BisonOutcome {
  bought: boolean;
  stops: number[];
  window: BisonSymbol[][];
  wins: BisonWayWin[];
  waysWin: number;
  scatters: number;
  scatterWin: number;
  freeGamesAwarded: number;
  freeGames: BisonFreeGame[];
  freeWin: number;
  totalWin: number;
}
export interface BisonSpinRow {
  id: string;
  stake: number;
  cost: number;
  bought: boolean;
  totalWin: number;
  freeGames: number;
  payout: number;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export interface BisonWaysConfig {
  name: string;
  minStake: number;
  maxStake: number;
  maxPayout: number;
  reels: number;
  rows: number;
  symbols: BisonSymbol[];
  strips: BisonSymbol[][];
  freeStrips: BisonSymbol[][];
  pays: Record<BisonPaying, [number, number, number, number]>;
  scatterPays: Record<string, number>;
  freeGamesAward: Record<string, number>;
  wildMultipliers: { value: number; weight: number }[];
  buyPrice: number;
  buyFreeGames: number;
  hitRatePercent: number;
  featureChanceOneIn: number;
  featureMeanStakes: number;
  rtpPercent: number;
  buyRtpPercent: number;
}
export function fetchBisonWaysConfig() {
  return apiFetch<BisonWaysConfig>('/bison-ways/config');
}
export function spinBisonWays(stake: number, buy: boolean) {
  return apiFetch<{ spin: BisonSpinRow; outcome: BisonOutcome }>('/bison-ways/spin', { method: 'POST', body: JSON.stringify({ stake, buy }) });
}
export function fetchBisonWaysHistory(limit = 30) {
  return apiFetch<BisonSpinRow[]>(`/bison-ways/my-history?limit=${limit}`);
}

// ---- The power-wheel slot (working name Steel Horns: 5 reels x 1 row, 3 to 5 of a symbol anywhere win, power cells spin a 3-level wheel) ----
export type BullSymbol = 'BULL' | 'ENGINE' | 'FUEL' | 'HELMET' | 'TIRE' | 'WRENCH' | 'PLUG' | 'BOLT';
/** A wheel slice: a multiplier, or LEVEL UP (the next level's wheel spins). */
export type BullSlice = number | 'UP';
export interface BullWin {
  symbol: BullSymbol;
  /** How many of the five reels show it (3 to 5). */
  count: number;
  /** Which reels (0 to 4) show it. */
  reels: number[];
  /** How many of those carry a power cell. */
  powered: number;
  /** What it pays for `count`, in bets. */
  pay: number;
}
export interface BullWheelTurn {
  /** 1, 2 or 3. */
  level: number;
  /** The slice it stopped on, 0 to 9 clockwise from the top. */
  slice: number;
  value: BullSlice;
}
export interface BullOutcome {
  stops: number[];
  row: BullSymbol[];
  power: boolean[];
  win: BullWin | null;
  /** The wheels spun, in order (a LEVEL UP is followed by the next level's wheel); empty without one. */
  wheel: BullWheelTurn[];
  multiplier: number;
  /** The whole spin's win, in bets (pay x multiplier). */
  totalWin: number;
}
export interface BullSpinRow {
  id: string;
  stake: number;
  betSize: number;
  betLevel: number;
  symbol: BullSymbol | null;
  count: number;
  powered: number;
  multiplier: number;
  totalWin: number;
  payout: number;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export interface BullWheelConfig {
  name: string;
  baseBet: number;
  betSizes: number[];
  betLevels: number[];
  /** Every [Bet Size, Bet Level] this server takes. */
  bets: [number, number][];
  minStake: number;
  maxStake: number;
  maxPayout: number;
  reels: number;
  symbols: BullSymbol[];
  strips: BullSymbol[][];
  pays: Record<BullSymbol, [number, number, number]>;
  powerChancePercent: number;
  wheels: BullSlice[][];
  wheelMeans: number[];
  hitRatePercent: number;
  wheelChanceOneIn: number;
  levelOneIn: number[];
  maxWinStakes: number;
  rtpPercent: number;
}
export function fetchBullWheelConfig() {
  return apiFetch<BullWheelConfig>('/bull-wheel/config');
}
export function spinBullWheel(betSize: number, betLevel: number) {
  return apiFetch<{ spin: BullSpinRow; outcome: BullOutcome }>('/bull-wheel/spin', { method: 'POST', body: JSON.stringify({ betSize, betLevel }) });
}
export function fetchBullWheelHistory(limit = 30) {
  return apiFetch<BullSpinRow[]>(`/bull-wheel/my-history?limit=${limit}`);
}

// ---- The cluster fruit slot (working name Mango Mela: 7 x 7 board, clusters of 5+ touching fruits pay, tumbles, Mela Meter, free spins) ----
/** A board: 49 letters (codes in MangoMelaConfig.codes), column by column from the left, each column top to bottom (cell = col x 7 + row). */
export interface MelaCluster {
  /** The fruit (index into MangoMelaConfig.symbols). */
  symbol: number;
  cells: number[];
  /** What it paid, in bets (before the meter). */
  pay: number;
}
export interface MelaStep {
  /** The board before this tumble's clusters burst. */
  board: string;
  clusters: MelaCluster[];
  /** The Mela Meter's multiplier for this tumble. */
  mult: number;
  /** What the tumble paid, in bets (meter included). */
  win: number;
}
export interface MelaRound {
  start: string;
  steps: MelaStep[];
  final: string;
  scatters: number;
  win: number;
  /** The free meter's step (index into freeMeter) when the round began and ended; 0 in a paid spin. */
  meterStart: number;
  meterEnd: number;
  /** Free spins this round gave (the trigger, or a retrigger in the free spins). */
  awarded: number;
}
export interface MelaOutcome {
  bought: boolean;
  /** The paid spin (null when the free spins were bought). */
  base: MelaRound | null;
  free: MelaRound[];
  freeAwarded: number;
  /** The whole spin's win in bets, at most maxWinStakes. */
  totalWin: number;
  capped: boolean;
}
export interface MelaSpinRow {
  id: string;
  stake: number;
  coinValue: number;
  betLevel: number;
  cost: number;
  bought: boolean;
  totalWin: number;
  freeSpins: number;
  payout: number;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export interface MangoMelaConfig {
  name: string;
  coins: number;
  coinValues: number[];
  betLevels: number[];
  /** Every [Coin Value, Bet Level] this server takes. */
  bets: [number, number][];
  minStake: number;
  maxStake: number;
  maxPayout: number;
  cols: number;
  rows: number;
  symbols: string[];
  codes: string;
  minCluster: number;
  sizes: number[];
  /** pays[fruit][size - minCluster], in bets (the last size counts for every bigger cluster). */
  pays: number[][];
  baseMeter: number[];
  freeMeter: number[];
  scattersToTrigger: number;
  freeSpinsAward: number[];
  retriggerSpins: number;
  maxFreeSpins: number;
  buyPrice: number;
  buyFreeSpins: number;
  maxWinStakes: number;
  rtpPercent: number;
  buyRtpPercent: number;
  hitRatePercent: number;
  featureChanceOneIn: number;
  featureMeanStakes: number;
  measuredSpins: number;
}
export function fetchMangoMelaConfig() {
  return apiFetch<MangoMelaConfig>('/mango-mela/config');
}
export function spinMangoMela(coinValue: number, betLevel: number, buy: boolean) {
  return apiFetch<{ spin: MelaSpinRow; outcome: MelaOutcome }>('/mango-mela/spin', { method: 'POST', body: JSON.stringify({ coinValue, betLevel, buy }) });
}
export function fetchMangoMelaHistory(limit = 30) {
  return apiFetch<MelaSpinRow[]>(`/mango-mela/my-history?limit=${limit}`);
}

// ---- The fortune-teller slot (working name Kismat Tota: 5 reels x 3 rows, 10 lines, the parrot WILD, KUNDLI scatters, free spins x3) ----
/** A line that paid: which line (index into KismatTotaConfig.lines), the symbol, how many reels from the left, its pay in line bets and its win in bets. */
export interface TotaLineWin {
  line: number;
  symbol: number;
  count: number;
  pay: number;
  win: number;
}
export interface TotaRound {
  stops: number[];
  /** 15 letters (codes in KismatTotaConfig.codes), reel by reel from the left, each reel top to bottom (cell = reel x 3 + row). */
  window: string;
  lines: TotaLineWin[];
  scatters: number;
  /** What the KUNDLIs paid, in bets (multiplier included). */
  scatterWin: number;
  /** 1 in a paid spin, the free spins' multiplier in the free spins. */
  mult: number;
  /** Everything the round won, in bets. */
  win: number;
  /** Free spins this round gave (the trigger, or a retrigger in the free spins). */
  awarded: number;
}
export interface TotaOutcome {
  bought: boolean;
  /** The paid spin (null when the free spins were bought). */
  base: TotaRound | null;
  free: TotaRound[];
  freeAwarded: number;
  /** The whole spin's win in bets, free spins included. */
  totalWin: number;
}
export interface TotaSpinRow {
  id: string;
  stake: number;
  coinValue: number;
  betLevel: number;
  cost: number;
  bought: boolean;
  totalWin: number;
  freeSpins: number;
  payout: number;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  createdAt: string;
}
export interface KismatTotaConfig {
  name: string;
  coins: number;
  coinValues: number[];
  betLevels: number[];
  /** Every [Coin Value, Bet Level] this server takes. */
  bets: [number, number][];
  minStake: number;
  maxStake: number;
  maxPayout: number;
  reels: number;
  rows: number;
  symbols: string[];
  codes: string;
  /** Each line's row on every reel, left to right. */
  lines: number[][];
  /** pays[symbol][count - 3], in line bets (a line bet is a tenth of the bet). */
  pays: number[][];
  /** What 0-5 KUNDLIs pay, in bets. */
  scatterPays: number[];
  freeSpinsAward: number[];
  scattersToTrigger: number;
  freeMultiplier: number;
  maxFreeSpins: number;
  buyPrice: number;
  buyFreeSpins: number;
  rtpPercent: number;
  buyRtpPercent: number;
  hitRatePercent: number;
  featureChanceOneIn: number;
  featureMeanStakes: number;
}
export function fetchKismatTotaConfig() {
  return apiFetch<KismatTotaConfig>('/kismat-tota/config');
}
export function spinKismatTota(coinValue: number, betLevel: number, buy: boolean) {
  return apiFetch<{ spin: TotaSpinRow; outcome: TotaOutcome }>('/kismat-tota/spin', { method: 'POST', body: JSON.stringify({ coinValue, betLevel, buy }) });
}
export function fetchKismatTotaHistory(limit = 30) {
  return apiFetch<TotaSpinRow[]>(`/kismat-tota/my-history?limit=${limit}`);
}
