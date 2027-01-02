import type { ComponentType } from 'react';
import type { ImageSourcePropType } from 'react-native';
import type { Clocks } from '../../components/motion/Motion';
import type { Ink } from '../../premium/Digits';
import type { GlowName } from '../../premium/glows';
import type { IconName, Theme, ToneName } from '../../premium/ui';

/*
 * The crash games (Rocket, Cricket X, Goal Rush, Big Catch, Cosmonaut, Sky Jet, Night Racer, Airship) share one engine, one screen and
 * one set of windows; a game brings its scene, its colours and its words. (Aviator has a screen of its own.)
 */
export type Phase = 'BETTING' | 'FLYING' | 'CRASHED';

export interface Config {
  minStake: number;
  maxStake: number;
  maxPayout?: number;
  bettingDurationSeconds: number;
  resultPauseSeconds: number;
  growthRate: number;
  houseEdgePercent: number;
  minAutoCashout: number;
  /** Sky Jet: the part of every bet that goes into the jackpot, and the stake that would always win it. */
  jackpotSharePercent?: number;
  jackpotOddsStake?: number;
}

export interface RoundView {
  periodNumber: string;
  bettingStartTime: string;
  flyStartTime: string;
  serverSeedHash: string;
  phase: Phase;
  multiplier: number;
  /** null until the round has crashed: the server keeps the crash point to itself. */
  crashMultiplier: number | null;
  serverTime?: string;
  jackpot?: number;
}

export interface HistoryEntry {
  periodNumber: string;
  bettingStartTime: string;
  crashMultiplier: number | string;
  serverSeed: string;
  serverSeedHash: string;
}

export interface Bet {
  id: string;
  amount: string;
  autoCashoutAt: string | null;
  cashoutMultiplier: string | null;
  status: 'PENDING' | 'WON' | 'LOST';
  payout: string;
  createdAt: string;
  // Big Catch and Cosmonaut: half the stake taken early
  halfCashoutMultiplier?: string | null;
  halfPayout?: string;
  autoHalfAt?: string | null;
  // Night Racer
  nitroAt?: string | null;
  engineBlownAt?: string | null;
  // Sky Jet
  jackpotPayout?: string;
}
export interface MyBet extends Bet {
  round: { periodNumber: string; crashMultiplier: string; settled: boolean };
}
/** Any player's bet on a round; the server hides the name ("m***l"). */
export interface PublicBet {
  id: string;
  player: string;
  amount: string;
  cashoutMultiplier: string | null;
  payout: string;
  status: 'PENDING' | 'WON' | 'LOST';
}
export interface CashedOut {
  multiplier: number;
  payout: number;
  half?: boolean;
  /** Cosmonaut: the half that the server took on the way, at its own target. */
  halfAt?: number | null;
  halfPaid?: number;
}
export interface Jackpot {
  amount: number;
  wins: { amount: string; periodNumber: string; createdAt: string; player: string }[];
}

// ---- the two bet panels ----
export type PanelNo = 1 | 2;
export const PANELS: readonly PanelNo[] = [1, 2];
export interface Half {
  at: number;
  paid: number;
}
/** A bet that is in the round. */
export interface Riding {
  betId: string;
  amount: number;
  periodNumber: string;
  autoCashoutAt?: number;
  autoHalfAt?: number;
  half?: Half;
  nitroAt?: number;
  /** The half or the nitro is on its way to the server. */
  working?: 'half' | 'nitro';
}
export type PanelBet =
  | { status: 'idle' }
  // Tapped outside the betting time: placed as soon as the next round opens; another tap takes it back.
  | { status: 'queued' }
  | { status: 'placing' }
  | ({ status: 'pending' | 'cashingOut' } & Riding)
  | { status: 'won'; payout: number; x: number; periodNumber: string }
  | { status: 'lost'; kept: number; blownAt?: number; periodNumber: string };

export interface PanelSettings {
  stake: number;
  /** The same bet again in every new round. */
  autoBetOn: boolean;
  autoCashOutOn: boolean;
  cashOutAt: number;
  /** Cosmonaut: half the stake at this multiplier. */
  halfOn: boolean;
  halfAt: number;
}

// ---- what a game brings ----
export interface SceneProps {
  w: number;
  h: number;
  /**
   * 'trip' runs 0..1 over TRIP_S seconds of flight, 'enter' 0..1 when a new round opens, 'soon' 0..1 through the last SOON_S seconds
   * before the start, 'crash' 0..1 through the crash;
   * the levels 'fly' and 'down' stand at 1 in the flight and after the crash. And the game's own round clocks.
   */
  clocks: Clocks;
  phase: Phase | null;
  period: string | null;
  /** Night Racer: one of the player's bets runs on nitro. */
  nitro: boolean;
}

export interface CrashGame {
  /** The path of the game on the server. */
  path: string;
  name: string;
  /** For the tests and the sound check. */
  key: string;
  logo: { src: ImageSourcePropType; aspect: number; label: string };
  theme: Theme;
  ink: Ink;
  /** The colours of the light behind the number: below 2x, from 2x, from 10x. */
  glow: readonly [GlowName, GlowName, GlowName];
  /** The game's round clocks, in ms. */
  rounds: Record<string, number>;
  Scene: ComponentType<SceneProps>;
  /** The light over the stage at the moment of the crash; null: none. */
  flash?: string | null;
  /** How long the crash is shown, in ms. */
  crashMs: number;
  /** Where the number stands: its middle, as a part of the stage's height. */
  numberAt: number;
  /** Where the countdown stands, if it is not the number's place; then it is a flat one. */
  waitAt?: number;
  /** A reading in a lower corner of the stage: height, depth, speed. `value`: what it reads after so many seconds of flight. */
  gauge?: { icon?: IconName; label?: string; unit: string; right?: boolean; value: (seconds: number) => number };
  half?: { button: string; auto?: boolean };
  nitro?: boolean;
  /** The colour of the button for the half or the nitro. */
  featureTone?: ToneName;
  jackpot?: boolean;
  words: {
    wait: string;
    down: string;
    /** On the button of a bet that was lost. */
    lost: string;
    waiting: string;
    /** "while the rocket is flying" */
    during: string;
    /** How to play, three steps. */
    bet: string;
    watch: string;
    cash: string;
    more: string;
  };
}
