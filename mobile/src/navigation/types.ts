import { NavigatorScreenParams } from '@react-navigation/native';

export type BottomTabParamList = {
  Home: undefined;
  Ranking: undefined;
  Earn: undefined;
  Promotion: undefined;
  Wallet: undefined;
  Vip: undefined;
};

export type AuthStackParamList = {
  Login: undefined;
};

/** The Customer Service page's forms (SupportFormScreen). */
export type SupportFormKind = 'verify' | 'deposit' | 'withdraw' | 'ifsc' | 'bankName';

export type RootStackParamList = {
  MainTabs: NavigatorScreenParams<BottomTabParamList>;
  Profile: undefined;
  Settings: undefined;
  /** Customer Service: self-service checks, requests, live chat. */
  Help: undefined;
  FAQ: undefined;
  SupportForm: { kind: SupportFormKind };
  SupportProgress: undefined;
  BettingTasks: undefined;
  WeeklyBonus: undefined;
  InviteBonus: undefined;
  /** One of the admin's own pages (Admin → Pages), opened from a banner, a popup or another page. */
  CustomPage: { id: string };
  Notifications: undefined;
  BalanceRecords: undefined;
  /** Deposit or withdraw history; without a kind (from Wallet) the screen lets you switch. */
  History: { kind?: 'deposit' | 'withdraw' } | undefined;
  /** amount: start with this amount filled in (the deposit-offer popup). */
  Deposit: { amount?: number } | undefined;
  Withdraw: undefined;
  /** EARN: reward details (optionally one kind) or the claim history. */
  AgentRewards: { tab?: 'details' | 'withdrawals'; kind?: 'BET' | 'DEPOSIT' | 'TASK' | 'INVITE' | 'JACKPOT' } | undefined;
  AgentTeam: undefined;
  AgentJackpot: { tab?: 'ranking' | 'history' } | undefined;
  Aviator: undefined;
  ChickenRoad: undefined;
  Mines: undefined;
  SevenUpDown: undefined;
  Plinko: undefined;
  DragonTiger: undefined;
  Vortex: undefined;
  AndarBahar: undefined;
  TeenPatti: undefined;
  CricketX: undefined;
  Rocket: undefined;
  GoalRush: undefined;
  BigCatch: undefined;
  Cosmonaut: undefined;
  SkyJet: undefined;
  NightRacer: undefined;
  Airship: undefined;
  GatesOfZeus: undefined;
  WolfMoon: undefined;
  PenaltyHero: undefined;
  LuckyCups: undefined;
  BombSquad: undefined;
  VaultHeist: undefined;
  TreasureDig: undefined;
  LuckyWheel: undefined;
  ScratchCard: undefined;
  DiceDuel: undefined;
  ColorBall: undefined;
  FortuneSix: undefined;
  FruitMachine: undefined;
  FishermansCatch: undefined;
  BookOfPharaoh: undefined;
  MoneyComing: undefined;
  GiftCode: undefined;
  JhandiMunda: undefined;
  Roulette: undefined;
  K3Lottery: undefined;
  WinGo: undefined;
  FiveDLottery: undefined;
  TrxWin: undefined;
  Baccarat: undefined;
  Slot: undefined;
  Aces: undefined;
  Dice: undefined;
  Limbo: undefined;
  RedButton: undefined;
  TeenPattiClub: undefined;
  JaguarTemple: undefined;
  RingGauntlet: undefined;
  TurboSevens: undefined;
  GarudaGold: undefined;
  GemWheel: undefined;
  BisonWays: undefined;
  BullWheel: undefined;
  MangoMela: undefined;
  KismatTota: undefined;
  Blackjack: undefined;
  Keno: undefined;
  Hilo: undefined;
  DragonTower: undefined;
  VideoPoker: undefined;
  Diamonds: undefined;
  Pump: undefined;
  CoinFlip: undefined;
  CasinoHoldem: undefined;
  ThreeCardPoker: undefined;
  CandyBlast: undefined;
  Neon777: undefined;
  GameCategory: { categoryId?: string } | undefined;
};
