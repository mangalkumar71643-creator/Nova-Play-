import { useFocusEffect, useNavigation } from '@react-navigation/native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, ImageSourcePropType, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../components/AppText';
import { Mover, Track, useClocks } from '../components/motion/Motion';
import Runner, { RunnerHandle } from '../components/motion/Runner';
import { ApiClientError } from '../api/client';
import { GarudaGoldConfig, GarudaOutcome, GarudaSpinRow, fetchGarudaGoldConfig, fetchGarudaGoldHistory, spinGarudaGold } from '../api/backend';
import { useGameState } from '../state/GameStateContext';
import { PlayOptions, SoundSet, setSoundEnabled, useSoundEnabled } from '../sound/engine';
import type { SoundEvent } from '../sound/types';
import { withTapSound } from '../sound/ui';
import GarudaReel, { Img, ReelHandle } from './garuda/GarudaReel';
import GarudaScene, { GarudaHandle, SKY } from './garuda/GarudaScene';
import { GarudaInfoSheet } from './garuda/GarudaSheets';
import { AutoSheet, BetSheet, GOLD, INK, money } from './turbo/TurboSheets';
import { winLimit } from '../utils/limits';

/*
 * Garuda Gold: a temple slot with three reels of tiles (five lines: the rows and the diagonals) and a fourth, red MULTIPLIER REEL whose
 * centre coin multiplies the spin's line wins. A NUDGE coin there lights the NUDGE lamp and nudges the reel on to 10x-500x on a winning
 * spin. EX costs 1.5 bets for a richer multiplier reel. The odds are in the backend (garudaGoldEngine.ts). The pictures are 3D renders of
 * our own (scripts/art/garuda/b3d) round the owner's golden Garuda, who is alive (garuda/GarudaScene.tsx): he beats his wings when a spin
 * starts, and his eyes flare up on a NUDGE and on a win. The reels, numbers, lines and lights are live.
 */

const A = {
  bg: require('../../assets/garuda/bg.webp'),
  title: require('../../assets/garuda/title.webp'),
  nudgeOff: require('../../assets/garuda/nudge-off.webp'),
  nudgeOn: require('../../assets/garuda/nudge-on.webp'),
  frame: require('../../assets/garuda/frame.webp'),
  reelsBg: require('../../assets/garuda/reels-bg.webp'),
  multBg: require('../../assets/garuda/mult-bg.webp'),
  multWindow: require('../../assets/garuda/mult-window.webp'),
  hit: require('../../assets/garuda/hit.webp'),
  deck: require('../../assets/garuda/deck.webp'),
  shade: require('../../assets/garuda/shade.webp'),
  spin: require('../../assets/garuda/spin.webp'),
  arrow: require('../../assets/garuda/spin-arrow.webp'),
  arrowLit: require('../../assets/garuda/spin-arrow-lit.webp'),
  bet: require('../../assets/garuda/btn-bet.webp'),
  auto: require('../../assets/garuda/btn-auto.webp'),
  autoOn: require('../../assets/garuda/btn-auto-on.webp'),
  turbo: require('../../assets/garuda/btn-turbo.webp'),
  turboOn: require('../../assets/garuda/btn-turbo-on.webp'),
  info: require('../../assets/garuda/btn-info.webp'),
  exOff: require('../../assets/garuda/ex-off.webp'),
  exOn: require('../../assets/garuda/ex-on.webp'),
};
const HALO = require('../../assets/garuda/halo.webp');
const RAYS = require('../../assets/garuda/rays.webp');
const PIECE = require('../../assets/garuda/coin-piece.webp');

// ---------- what moves, and how (components/motion) ----------
const steps = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n);
/** The light that breathes round the spin button while it waits for a press. */
const BREATH = { breath: 2200 };
const GLOW: Track[] = [
  { clock: 'waiting', at: [0, 1], opacity: (v) => v },
  { clock: 'breath', at: steps(24), opacity: (t) => 0.5 - 0.25 * Math.cos(2 * Math.PI * t), scale: (t) => 0.99 - 0.05 * Math.cos(2 * Math.PI * t) },
];
/** The win's lights and coins and the press of the button run once, when they are told to. */
const NO_ROUNDS = {};
const PRESSED: Track[] = [{ clock: 'press', at: [0, 1], scale: (v) => 1 - 0.07 * v }];
/** The NUDGE lamp blinks while it is lit. */
const BLINK = { blink: 500 };
const LAMP_LIGHT: Track[] = [
  { clock: 'lit', at: [0, 1], opacity: (v) => v },
  { clock: 'blink', at: [0, 0.26, 0.6, 1], opacity: (v) => (v === 0 || v === 1 ? 0.45 : 1) },
];
/** The winning tiles and lines flare up four times and stay lit; the gold window beats in the same way when its coin counts. */
const FLARES = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4];
const SHINE: Track[] = [{ clock: 'lines', at: FLARES, opacity: (v) => (v % 1 ? 1 : v === 0 ? 0 : v === 4 ? 0.85 : 0.4) }];
const WINDOW_BEAT: Track[] = [{ clock: 'window', at: FLARES, scale: (v) => (v % 1 ? 1.07 : 1) }];
/** The way of a spring from 0 to 1: quickly there, a little past it and back. */
const spring = (t: number) => 1 - Math.exp(-7 * t) * (Math.cos(11 * t) + (7 / 11) * Math.sin(11 * t));
const POP: Track[] = [{ clock: 'badge', at: steps(30), scale: (t) => 0.4 + 0.6 * spring(t), opacity: (t) => Math.min(1, 4 * t) }];
const BIG_POP: Track[] = [{ clock: 'big', at: steps(30), scale: (t) => 0.3 + 0.7 * spring(t), opacity: (t) => Math.min(1, 5 * t) }];
const BIG_RAYS: Track[] = [
  { clock: 'big', at: [0, 1], opacity: (v) => v },
  { clock: 'shower', at: [0, 1], rotate: (v) => 70 * v },
];
/** The gold pieces that rain on a big win: where each falls, its size, when it starts, how often it turns over on its way. */
const RAIN = Array.from({ length: 26 }, (_, i) => ({ x: ((i * 41) % 100) / 100, size: 20 + ((i * 3) % 4) * 6, wait: ((i * 7) % 10) / 24, turns: 2 + i * 0.11 }));
const RAIN_MS = 2800;
const FALL = 0.58;
/** How far down a piece is, a part `t` of its way through the fall: faster and faster. */
const fall = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 0.45 * t + 0.55 * t * t);
/** The moving parts of the rain in a field `w` x `h` pixels, the pieces `k` pixels a unit. */
function rainOf(w: number, h: number, k: number) {
  return RAIN.map(({ x, size, wait, turns }) => {
    const d = size * k;
    const tracks: Track[] = [
      { clock: 'shower', at: [...(wait ? [0] : []), ...steps(8).map((t) => wait + FALL * t), 1], y: (v) => fall((v - wait) / FALL) * (h + 2 * d) },
      { clock: 'shower', at: steps(Math.round(turns * 14)), scaleX: (v) => Math.cos(2 * Math.PI * turns * v) },
    ];
    return { box: { left: x * (w - d), top: -d, width: d, height: d }, tracks };
  });
}

const TITLES: Record<string, ImageSourcePropType> = {
  'BIG WIN': require('../../assets/garuda/win-big.webp'),
  'MEGA WIN': require('../../assets/garuda/win-mega.webp'),
  'SUPER WIN': require('../../assets/garuda/win-super.webp'),
};
const IMAGES: Record<string, Img> = {
  WILD: require('../../assets/garuda/sym-wild.webp'),
  RUBY: require('../../assets/garuda/sym-ruby.webp'),
  SAPPHIRE: require('../../assets/garuda/sym-sapphire.webp'),
  EMERALD: require('../../assets/garuda/sym-emerald.webp'),
  A: require('../../assets/garuda/sym-a.webp'),
  K: require('../../assets/garuda/sym-k.webp'),
  Q: require('../../assets/garuda/sym-q.webp'),
  J: require('../../assets/garuda/sym-j.webp'),
  X1: require('../../assets/garuda/coin-x1.webp'),
  X2: require('../../assets/garuda/coin-x2.webp'),
  X3: require('../../assets/garuda/coin-x3.webp'),
  X5: require('../../assets/garuda/coin-x5.webp'),
  X10: require('../../assets/garuda/coin-x10.webp'),
  X15: require('../../assets/garuda/coin-x15.webp'),
  X20: require('../../assets/garuda/coin-x20.webp'),
  X25: require('../../assets/garuda/coin-x25.webp'),
  X50: require('../../assets/garuda/coin-x50.webp'),
  X100: require('../../assets/garuda/coin-x100.webp'),
  X500: require('../../assets/garuda/coin-x500.webp'),
  NUDGE: require('../../assets/garuda/coin-nudge.webp'),
};

// ---------- layout (units of a 412-wide machine, scaled to the phone) ----------
const U_W = 412;
/** The name plate and the reels' frame under it; the lamp, the reels and the gold window are measured from the name plate's top. */
const TITLE_H = 46;
const FRAME_H = 240;
const LAMP = { x: 306, y: 4, w: 100, h: 38 };
const REELS = { x: 16, y: TITLE_H + 6, w: 294, h: 228 };
const CELL_W = 98;
const CELL_H = 76;
const MULT = { x: 320, y: REELS.y, w: 76, h: 228 };
const COIN_ROW = MULT.h / 5;
const COIN = { w: 56, h: 52 };
const WINDOW = { x: MULT.x + MULT.w / 2 - 44, y: MULT.y + MULT.h / 2 - 29, w: 88, h: 58 };
/** The least room for the scene (below the header) and for the controls; a taller phone shares what is left between the two. */
const SCENE_MIN = 232;
const DECK_MIN = 148;
const DECK_ART = 330;
const LINES = [
  [0, 0, 0],
  [1, 1, 1],
  [2, 2, 2],
  [0, 1, 2],
  [2, 1, 0],
];

const BET_LEVELS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];
const DEFAULT_BET = 10;
const TOAST_MS = 2200;
/** One round of the spin button's arrow. */
const TURN_MS = 620;
const SYMBOL_FILLERS = ['J', 'Q', 'K', 'A', 'J', 'Q', 'EMERALD', 'SAPPHIRE', 'RUBY', 'WILD', 'K', 'J', 'Q', 'A'];
const COIN_FILLERS = ['X1', 'X2', 'X3', 'X1', 'X5', 'X2', 'X10', 'X1', 'X3', 'X15', 'X2', 'X20', 'X1', 'X25', 'NUDGE', 'X50', 'X2', 'X100'];
const NUDGE_PATH = ['X10', 'X15', 'X20', 'X25', 'X50', 'X100', 'X500'];
/** Spinning speeds in rows a second (normal, turbo): the same speed on the screen for the tiles and the smaller coin rows. */
const SYMBOL_SPEED = { normal: 14, fast: 20 };
const COIN_SPEED = { normal: (14 * CELL_H) / COIN_ROW, fast: (20 * CELL_H) / COIN_ROW };
const START_ROWS: string[][] = [
  ['K', 'SAPPHIRE', 'J'],
  ['WILD', 'A', 'RUBY'],
  ['Q', 'EMERALD', 'K'],
  ['X3', 'X15', 'X10', 'X25', 'X3'],
];

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
function floor2(n: number): number {
  return Math.floor(n * 100 + 1e-9) / 100;
}
function errorMessage(err: unknown): string {
  return err instanceof ApiClientError ? err.message : 'Network error — please try again.';
}
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const none = () => [3, 3, 3, 5].map((n) => new Array(n).fill(false) as boolean[]);
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/** The big-win banner, with an optional line under the amount (the limit, when the win was cut to it). */
type Big = { title: string; amount: number; note?: string } | null;

export default function GarudaGoldScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const { coins, refreshWallet } = useGameState();
  const soundOn = useSoundEnabled();

  const [config, setConfig] = useState<GarudaGoldConfig | null>(null);
  const [bet, setBet] = useState(DEFAULT_BET);
  const [ex, setEx] = useState(false);
  const [busy, setBusy] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [autoLeft, setAutoLeft] = useState(0);
  const [shownBalance, setShownBalance] = useState(coins);
  const [winShown, setWinShown] = useState(0);
  const [counting, setCounting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [dimmed, setDimmed] = useState<boolean[][]>(none());
  const [glowing, setGlowing] = useState<boolean[][]>(none());
  const [lines, setLines] = useState<number[]>([]);
  const [lampOn, setLampOn] = useState(false);
  const [multBadge, setMultBadge] = useState<string | null>(null);
  const [big, setBig] = useState<Big>(null);
  const [panel, setPanel] = useState<'pays' | 'rules' | 'history' | null>(null);
  const [history, setHistory] = useState<GarudaSpinRow[] | null>(null);
  const [betOpen, setBetOpen] = useState(false);
  const [autoOpen, setAutoOpen] = useState(false);

  const mountedRef = useRef(true);
  const busyRef = useRef(false);
  const turboRef = useRef(false);
  turboRef.current = turbo;
  const autoRef = useRef(0);
  autoRef.current = autoLeft;
  const quickRef = useRef(false);
  const balanceRef = useRef(shownBalance);
  balanceRef.current = shownBalance;
  const betRef = useRef(bet);
  betRef.current = bet;
  const exRef = useRef(ex);
  exRef.current = ex;
  const configRef = useRef<GarudaGoldConfig | null>(null);
  configRef.current = config;
  const soundsRef = useRef<SoundSet | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runRef = useRef<() => void>(() => {});
  const reelRefs = [useRef<ReelHandle>(null), useRef<ReelHandle>(null), useRef<ReelHandle>(null), useRef<ReelHandle>(null)];
  const shownRef = useRef<string[][]>(START_ROWS);
  const arrow = useRef<RunnerHandle>(null);
  const breath = useClocks(BREATH);
  const lamp = useClocks(BLINK);
  const show = useClocks(NO_ROUNDS);
  const sceneRef = useRef<GarudaHandle>(null);

  const minStake = config?.minStake ?? 1;
  const maxStake = config?.maxStake ?? 100000;
  const exCost = config?.exCost ?? 1.5;
  const levels = useMemo(() => BET_LEVELS.filter((b) => b >= minStake && b <= maxStake), [minStake, maxStake]);
  const locked = busy || autoLeft > 0;
  const costOf = (b: number, withEx: boolean) => (withEx ? round2(b * exCost) : b);

  // ---------- sounds ----------
  useEffect(() => {
    const set = new SoundSet('garudagold');
    soundsRef.current = set;
    return () => {
      set.release();
      soundsRef.current = null;
    };
  }, []);
  const play = useCallback((ev: SoundEvent, opts?: PlayOptions) => soundsRef.current?.play(ev, opts), []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), TOAST_MS);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    fetchGarudaGoldConfig()
      .then((c) => mountedRef.current && setConfig(c))
      .catch(() => {});
    return () => {
      mountedRef.current = false;
      if (toastTimer.current) clearTimeout(toastTimer.current);
      if (autoTimer.current) clearTimeout(autoTimer.current);
    };
  }, []);

  // the reels show a real stop of the real strips from the start
  const placed = useRef(false);
  useEffect(() => {
    if (!config || busyRef.current || placed.current) return;
    placed.current = true;
    const rowsOf = (strip: string[], stop: number, n: number) => Array.from({ length: n }, (_, i) => strip[(stop + i - Math.floor(n / 2) + strip.length) % strip.length]);
    const rows = [0, 1, 2].map((i) => rowsOf(config.strips[i], [13, 23, 33][i], 3));
    rows.push(rowsOf(config.coinStrips.normal, 17, 5));
    rows.forEach((r, i) => reelRefs[i].current?.set(r));
    shownRef.current = rows;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config]);

  useEffect(() => {
    if (!busyRef.current) setShownBalance(coins);
  }, [coins]);

  // A bet the limits do not allow comes down to the nearest that they do.
  useEffect(() => {
    if (levels.length && !levels.includes(bet)) setBet(levels.reduce((best, b) => (Math.abs(b - bet) < Math.abs(best - bet) ? b : best), levels[0]));
  }, [levels, bet]);

  // The spin button's arrow runs round while the reels turn, and slows down to rest pointing where it started.
  useEffect(() => {
    const a = arrow.current;
    if (!busy || !a) return;
    a.set(0);
    a.run([{ ms: 60 * TURN_MS, even: true, at: (t) => t / TURN_MS }]);
    return () => {
      const to = Math.ceil(a.where() + 0.3);
      const left = to - a.where();
      const ms = 2 * left * TURN_MS;
      a.run([{ ms, at: (t) => to - left * (1 - t / ms) ** 2 }]);
    };
  }, [busy]);

  // The NUDGE lamp blinks while it is lit.
  useEffect(() => {
    if (!lampOn) return;
    lamp.start();
    lamp.level('lit', 1, 130);
    return () => {
      lamp.stop();
      lamp.level('lit', 0, 260);
    };
  }, [lamp, lampOn]);

  // A soft light breathes round the spin button while it waits for a press.
  useFocusEffect(
    useCallback(() => {
      breath.start();
      return () => breath.stop();
    }, [breath])
  );
  useEffect(() => breath.level('waiting', busy ? 0 : 1, 200), [breath, busy]);

  // ---------- the show ----------
  const clearLights = () => {
    setDimmed(none());
    setGlowing(none());
    setLines([]);
    setMultBadge(null);
  };

  const pause = (ms: number) => wait(quickRef.current ? Math.min(ms, 120) : turboRef.current ? ms * 0.45 : ms);

  const countUp = useCallback(
    async (from: number, to: number) => {
      if (from === to) return;
      setCounting(true);
      const quick = quickRef.current || turboRef.current;
      const steps = quick ? 6 : 16;
      for (let i = 1; i <= steps && mountedRef.current; i++) {
        setWinShown(round2(from + ((to - from) * i) / steps));
        if (i % 4 === 0) play('tick');
        await wait(quick ? 30 : 45);
      }
      setWinShown(to);
    },
    [play]
  );

  /** Reels 1-3 land one by one, then the multiplier reel; then a NUDGE (if any) takes the multiplier reel on. */
  const land = useCallback(
    async (o: GarudaOutcome, startedAt: number) => {
      const fast = turboRef.current || quickRef.current;
      await wait(Math.max(0, (fast ? 380 : 950) - (Date.now() - startedAt)));
      const gap = fast ? 110 : 260;
      await Promise.all([0, 1, 2].map((i) => reelRefs[i].current?.land(o.window[i], i * gap).then(() => play('land'))));
      await reelRefs[3].current?.land(o.coinWindow, fast ? 80 : 260);
      play(o.coin === 'NUDGE' ? 'special' : 'reveal');
      shownRef.current = [...o.window, o.coinWindow];
      if (o.nudge) {
        setLampOn(true);
        sceneRef.current?.rage(true);
        sceneRef.current?.beat();
        await pause(500);
        // the reel steps on through big coins and stops with the nudge's coin in the window
        const path = Array.from({ length: fast ? 5 : 9 }, () => pick(NUDGE_PATH));
        const target: string[] = [pick(NUDGE_PATH), pick(NUDGE_PATH), o.nudge, pick(NUDGE_PATH), pick(NUDGE_PATH)];
        const stepMs = fast ? 70 : 140;
        const ticker = setInterval(() => play('step'), stepMs * 1.6);
        await reelRefs[3].current?.nudge(target, path, stepMs);
        clearInterval(ticker);
        shownRef.current = [...o.window, target];
        play('reveal');
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [play]
  );

  /**
   * Lights the winning lines and cells, counts the line wins, then the multiplier, never past what the spin pays (`paid`:
   * one spin pays at most the game's limit, ₹5,00,000). Returns the total shown.
   */
  const showWin = useCallback(
    async (o: GarudaOutcome, stake: number, paid: number) => {
      if (o.linePay <= 0) return 0;
      const hits = none();
      o.lines.forEach((l) => LINES[l.line].forEach((row, reel) => (hits[reel][row] = true)));
      const mult = o.multiplier;
      if (mult > 1) hits[3][2] = true;
      setGlowing(hits);
      setDimmed(hits.map((c, r) => c.map((x) => (r === 3 ? false : !x))));
      setLines(o.lines.map((l) => l.line));
      sceneRef.current?.rage(true);
      sceneRef.current?.beat();
      show.run('lines', 0, 4, 2880);
      const lineWin = Math.min(round2(floor2(stake * o.linePay)), paid);
      play(o.linePay >= 5 ? 'bigwin' : 'win');
      await countUp(0, lineWin);
      let total = lineWin;
      await pause(450);
      if (mult > 1) {
        setMultBadge(`×${mult}`);
        show.run('badge', 0, 1, 620);
        show.run('window', 0, 4, 2400);
        play('special');
        await pause(600);
        const full = Math.min(round2(floor2(stake * o.totalWin)), paid);
        await countUp(total, full);
        total = full;
        await pause(500);
      }
      return total;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [countUp, play, show]
  );

  /** One spin, from the press to the paid win. */
  const run = useCallback(async () => {
    const cfg = configRef.current;
    if (busyRef.current) return;
    if (!cfg) {
      showToast('Loading the machine…');
      fetchGarudaGoldConfig()
        .then((c) => mountedRef.current && setConfig(c))
        .catch(() => {});
      return;
    }
    const stake = betRef.current;
    const withEx = exRef.current;
    const cost = costOf(stake, withEx);
    if (cost > balanceRef.current) {
      showToast('Not enough balance');
      setAutoLeft(0);
      return;
    }
    busyRef.current = true;
    quickRef.current = false;
    setBusy(true);
    setBig(null);
    setLampOn(false);
    clearLights();
    setWinShown(0);
    setCounting(false);
    setShownBalance((b) => round2(b - cost));
    play('start');
    sceneRef.current?.beat();
    reelRefs.forEach((r) => r.current?.start());
    const started = Date.now();
    // the player went away while the reels were turning: the spin counts all the same, so the balance is read again
    const left = () => void refreshWallet().catch(() => {});

    let res;
    try {
      res = await spinGarudaGold(stake, withEx);
    } catch (err) {
      reelRefs.forEach((r, i) => r.current?.set(shownRef.current[i]));
      setShownBalance((v) => round2(v + cost));
      setAutoLeft(0);
      showToast(errorMessage(err));
      busyRef.current = false;
      setBusy(false);
      return;
    }
    if (!mountedRef.current) return left();
    const { outcome, spin } = res;
    const payout = Number(spin.payout);

    await land(outcome, started);
    if (!mountedRef.current) return left();
    const shown = await showWin(outcome, stake, payout);
    if (!mountedRef.current) return left();

    // the spin is paid as a whole (rounded down, at most the game's limit), then a big win gets its banner
    if (payout > 0 && payout !== shown) setWinShown(payout);
    if (payout <= 0) setWinShown(0);
    // a win bigger than the game's limit is paid the limit: say so (in the big-win banner when there is one)
    const capNote = payout > 0 && payout < round2(floor2(stake * outcome.totalWin)) ? `Max win per spin: ${winLimit(payout)}` : undefined;
    if (capNote && payout < stake * 10) showToast(capNote);
    setCounting(false);
    setShownBalance((v) => round2(v + payout));
    refreshWallet().catch(() => {});
    setHistory(null);
    if (payout >= stake * 10) {
      setMultBadge(null);
      setBig({ title: payout >= stake * 100 ? 'SUPER WIN' : payout >= stake * 30 ? 'MEGA WIN' : 'BIG WIN', amount: payout, note: capNote });
      show.run('shower', 0, 1, RAIN_MS);
      show.run('big', 0, 1, 760);
      sceneRef.current?.beat(true);
      play('bigwin');
      await wait(quickRef.current ? 700 : RAIN_MS);
      setBig(null);
    } else if (payout <= 0) {
      await pause(150);
    }
    setLampOn(false);
    sceneRef.current?.rage(false);
    busyRef.current = false;
    setBusy(false);
    quickRef.current = false;

    if (autoRef.current > 0) {
      const next = autoRef.current - 1;
      setAutoLeft(next);
      if (next > 0) autoTimer.current = setTimeout(() => mountedRef.current && runRef.current(), turboRef.current ? 250 : 800);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [land, play, refreshWallet, showWin, showToast]);
  runRef.current = run;

  const onSpin = () => {
    if (autoLeft > 0 && !busy) {
      setAutoLeft(0);
      return;
    }
    if (busy) {
      // a second press while it turns: hurry up (and stop the auto spins)
      quickRef.current = true;
      setAutoLeft(0);
      return;
    }
    run();
  };

  const startAuto = (n: number) => {
    setAutoOpen(false);
    setAutoLeft(n);
    autoRef.current = n;
    run();
  };

  const openPanel = (p: 'pays' | 'rules' | 'history') => {
    setPanel(p);
    if (p === 'history') {
      setHistory(null);
      fetchGarudaGoldHistory(30)
        .then((h) => mountedRef.current && setHistory(h))
        .catch(() => mountedRef.current && setHistory([]));
    }
  };

  const toggleEx = () => {
    if (locked) return;
    setEx((v) => {
      showToast(v ? 'EX off' : `EX on: a spin costs ${money(costOf(bet, true))}`);
      return !v;
    });
  };

  // ---------- layout ----------
  // The scene runs from the top of the screen (behind the header) to the name plate, the steps from the reels to its foot: on a tall
  // phone both grow, on a small one the scene gives way first and then the whole machine gets smaller.
  const headerH = insets.top + 46;
  const least = SCENE_MIN + TITLE_H + FRAME_H + DECK_MIN;
  const k = Math.min(Math.min(W, 520) / U_W, (H - headerH - insets.bottom) / least);
  const gameW = U_W * k;
  const spare = Math.max(0, (H - headerH - insets.bottom) / k - least);
  const sky = SCENE_MIN + Math.min(spare * 0.5, 104);
  const T = headerH / k + sky;
  const deckY = T + TITLE_H + FRAME_H;
  const deckH = H / k - deckY;
  const roomy = Math.min(1, (deckH - insets.bottom / k - DECK_MIN) / 95);
  const spinR = 42 + 12 * roomy;
  const winY = deckY + 5 + 11 * roomy + Math.max(0, deckH - insets.bottom / k - 243) * 0.4;
  const winH = 25 + 7 * roomy;
  const spinY = winY + winH + 9 * roomy + spinR;
  const balY = spinY + spinR + 2 + 12 * roomy;
  const btn = 46 + 6 * roomy;
  const near = 92 + 8 * roomy;
  const far = near + 59;
  const u = (n: number) => n * k;
  const rain = useMemo(() => rainOf(U_W * k, 440 * k, k), [k]);
  const box = (x: number, y: number, w: number, h: number) => ({ position: 'absolute' as const, left: u(x), top: u(y), width: u(w), height: u(h) });
  const round = (dx: number) => box(U_W / 2 + dx - btn / 2, spinY - btn / 2, btn, btn);
  const cellCenter = (reel: number, row: number) => `${u(CELL_W * reel + CELL_W / 2)},${u(CELL_H * row + CELL_H / 2)}`;

  return (
    <View style={styles.root}>
      <Image source={A.bg} style={styles.bg} resizeMode="stretch" fadeDuration={0} />

      <LinearGradient colors={['rgba(14,8,30,0.88)', 'rgba(14,8,30,0.5)', 'rgba(14,8,30,0)']} style={[styles.header, { paddingTop: insets.top + 4, height: headerH + 8 }]}>
        <Pressable onPress={withTapSound(() => navigation.goBack())} style={styles.headBtn} hitSlop={8} accessibilityLabel="Back">
          <MaterialCommunityIcons name="chevron-left" size={26} color={GOLD} />
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable onPress={withTapSound(() => (navigation as any).navigate('Deposit'))} style={styles.deposit} accessibilityLabel="Deposit">
          <MaterialCommunityIcons name="wallet-plus" size={16} color={GOLD} />
          <Text style={styles.depositText}>Deposit</Text>
        </Pressable>
        <Pressable onPress={withTapSound(() => setSoundEnabled(!soundOn))} style={styles.headBtn} hitSlop={6} accessibilityLabel="Sound">
          <MaterialCommunityIcons name={soundOn ? 'volume-high' : 'volume-off'} size={19} color={GOLD} />
        </Pressable>
        <Pressable onPress={withTapSound(() => openPanel('history'))} style={styles.headBtn} hitSlop={6} accessibilityLabel="History">
          <MaterialCommunityIcons name="history" size={19} color={GOLD} />
        </Pressable>
      </LinearGradient>

      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center' }}>
        <View style={[styles.machine, { width: gameW, height: H }]}>
          {/* the temple at dusk and the Garuda */}
          <GarudaScene ref={sceneRef} k={k} height={T} size={Math.max(0.86, Math.min(1.04, (sky - 6) / 251))} />

          {/* EX */}
          <Pressable onPress={withTapSound(toggleEx)} style={box(5, T - 52, 70, 49)} accessibilityRole="button" accessibilityState={{ selected: ex }} accessibilityLabel="EX" testID="gg-ex">
            <Image source={ex ? A.exOn : A.exOff} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
          </Pressable>
          <Pressable onPress={withTapSound(() => openPanel('rules'))} style={[box(76, T - 37, 25, 25), styles.help]} accessibilityLabel="What is EX" hitSlop={8}>
            <Text style={[styles.helpText, { fontSize: u(15) }]}>?</Text>
          </Pressable>
          {ex ? (
            <View style={[box(106, T - 36, 92, 23), styles.exPill]} pointerEvents="none">
              <Text style={[styles.exLabel, { fontSize: u(11.5) }]} testID="gg-cost">
                Spin ₹{costOf(bet, true).toLocaleString('en-IN')}
              </Text>
            </View>
          ) : null}

          {/* the temple steps, from under the reels to the foot of the screen */}
          <View style={[box(0, deckY - 2, U_W, deckH + 2), { overflow: 'hidden', backgroundColor: '#140805' }]} pointerEvents="none">
            <Image source={A.deck} style={{ width: gameW, height: u(Math.max(DECK_ART, deckH + 2)) }} resizeMode="stretch" fadeDuration={0} />
          </View>

          {/* the name plate and the NUDGE lamp */}
          <Pic source={A.title} style={box(0, T, U_W, TITLE_H)} />
          <Pic source={A.nudgeOff} style={box(LAMP.x, T + LAMP.y, LAMP.w, LAMP.h)} />
          <Mover clocks={lamp} tracks={LAMP_LIGHT} box={box(LAMP.x, T + LAMP.y, LAMP.w, LAMP.h)}>
            <Image source={A.nudgeOn} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
          </Mover>
          <RoundButton style={box(13, T + 6.5, 33, 33)} img={A.info} onPress={() => openPanel('pays')} label="Paytable" />

          {/* the reels */}
          <Pic source={A.reelsBg} style={box(REELS.x, T + REELS.y, REELS.w, REELS.h)} />
          <View style={[box(REELS.x, T + REELS.y, REELS.w, REELS.h), { flexDirection: 'row' }]}>
            {[0, 1, 2].map((r) => (
              <GarudaReel
                key={r}
                ref={reelRefs[r]}
                rows={3}
                initial={START_ROWS[r]}
                width={u(CELL_W)}
                rowH={u(CELL_H)}
                imgW={u(CELL_W)}
                imgH={u(CELL_H)}
                images={IMAGES}
                fillers={SYMBOL_FILLERS}
                dimmed={dimmed[r]}
                glowing={glowing[r]}
                fast={turbo}
                speed={SYMBOL_SPEED}
                testID={`gg-reel-${r}`}
              />
            ))}
          </View>
          <Pic source={A.multBg} style={box(MULT.x, T + MULT.y, MULT.w, MULT.h)} />
          <View style={box(MULT.x, T + MULT.y, MULT.w, MULT.h)}>
            <GarudaReel
              ref={reelRefs[3]}
              rows={5}
              initial={START_ROWS[3]}
              width={u(MULT.w)}
              rowH={u(COIN_ROW)}
              imgW={u(COIN.w)}
              imgH={u(COIN.h)}
              images={IMAGES}
              fillers={COIN_FILLERS}
              dimmed={dimmed[3]}
              glowing={glowing[3]}
              fast={turbo}
              speed={COIN_SPEED}
              testID="gg-mult"
            />
          </View>
          {/* the round shade of the reels at the top and the foot of their window */}
          {[REELS, MULT].map((r, i) => (
            <View key={i} style={box(r.x, T + r.y, r.w, r.h)} pointerEvents="none">
              <LinearGradient colors={['rgba(10,2,0,0.62)', 'rgba(10,2,0,0)']} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: u(i ? 40 : 20) }} />
              <LinearGradient colors={['rgba(10,2,0,0)', 'rgba(10,2,0,0.62)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: u(i ? 40 : 20) }} />
            </View>
          ))}
          <Pic source={A.frame} style={box(0, T + TITLE_H, U_W, FRAME_H)} />

          {/* the shine on the winning tiles, and the lines over them */}
          {lines.length > 0 ? (
            <Mover clocks={show} tracks={SHINE} box={box(REELS.x, T + REELS.y, REELS.w, REELS.h)}>
              {[0, 1, 2].flatMap((reel) =>
                glowing[reel].map((on, row) =>
                  on ? <Image key={`${reel}${row}`} source={A.hit} style={box(reel * CELL_W - 6, row * CELL_H - 6, CELL_W + 12, CELL_H + 12)} resizeMode="stretch" fadeDuration={0} /> : null
                )
              )}
              <Svg width={u(REELS.w)} height={u(REELS.h)}>
                {lines.map((l) => (
                  <Polyline key={`s${l}`} points={[0, 1, 2].map((reel) => cellCenter(reel, LINES[l][reel])).join(' ')} fill="none" stroke="#7a3a00" strokeWidth={u(7)} strokeLinejoin="round" strokeLinecap="round" opacity={0.6} />
                ))}
                {lines.map((l) => (
                  <Polyline key={`l${l}`} points={[0, 1, 2].map((reel) => cellCenter(reel, LINES[l][reel])).join(' ')} fill="none" stroke="#FFE27A" strokeWidth={u(3.6)} strokeLinejoin="round" strokeLinecap="round" />
                ))}
              </Svg>
            </Mover>
          ) : null}

          {/* the window of the coin that counts */}
          <Mover clocks={show} tracks={WINDOW_BEAT} box={box(WINDOW.x, T + WINDOW.y, WINDOW.w, WINDOW.h)}>
            <Image source={A.multWindow} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
          </Mover>

          {/* what the spin is winning */}
          {counting && winShown > 0 ? (
            <View style={[box(REELS.x, T + REELS.y + REELS.h / 2 - 34, REELS.w, 68), styles.center]} pointerEvents="none">
              <Text style={[styles.reelWin, { fontSize: u(42) }]} testID="gg-reelwin">
                {winShown.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </Text>
            </View>
          ) : null}
          {multBadge ? (
            <Mover clocks={show} tracks={POP} box={box(REELS.x + 60, T + REELS.y + 8, REELS.w - 120, 52)}>
              <View style={[styles.fill, styles.center]}>
                <View style={styles.badge}>
                  <Text style={[styles.badgeText, { fontSize: u(28) }]}>{multBadge}</Text>
                </View>
              </View>
            </Mover>
          ) : null}

          {/* the controls */}
          <View style={[box(66, winY, 280, winH), styles.plate]} pointerEvents="none">
            <Image source={A.shade} style={styles.shade} resizeMode="stretch" fadeDuration={0} />
            <Text style={[styles.winLabel, { fontSize: u(15 + 3 * roomy) }]}>WIN</Text>
            <Text style={[styles.winValue, { fontSize: u(17 + 4 * roomy) }]} testID="gg-win">
              {money(winShown)}
            </Text>
          </View>
          <View style={[box(86, balY, 240, 24), styles.plate]} pointerEvents="none">
            <Image source={A.shade} style={styles.shade} resizeMode="stretch" fadeDuration={0} />
            <Text style={[styles.balLabel, { fontSize: u(13 + 1.5 * roomy) }]}>Balance</Text>
            <Text style={[styles.balValue, { fontSize: u(14.5 + 2 * roomy) }]} testID="gg-balance">
              {money(shownBalance)}
            </Text>
          </View>

          <RoundButton style={[round(-near), locked && { opacity: 0.6 }]} img={A.bet} onPress={() => !locked && setBetOpen(true)} label="Bet" />
          <Text style={[box(U_W / 2 - near - 50, spinY + btn / 2 + 2, 100, 18), styles.btnLabel, { fontSize: u(12) }]} pointerEvents="none" testID="gg-bet">
            Bet ₹{bet.toLocaleString('en-IN')}
          </Text>

          {/* the light round the spin button */}
          <Mover clocks={breath} tracks={GLOW} box={box(U_W / 2 - spinR * 1.55, spinY - spinR * 1.55, spinR * 3.1, spinR * 3.1)}>
            <Image source={HALO} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
          </Mover>
          <Pressable
            onPress={onSpin}
            onPressIn={() => show.level('press', 1, 60)}
            onPressOut={() => show.level('press', 0, 120)}
            style={box(U_W / 2 - spinR, spinY - spinR, spinR * 2, spinR * 2)}
            accessibilityRole="button"
            accessibilityLabel={busy ? 'Hurry' : autoLeft > 0 ? 'Stop auto spin' : 'Spin'}
            testID="gg-spin"
          >
            <Mover clocks={show} tracks={PRESSED} box={{ left: 0, top: 0, width: u(spinR * 2), height: u(spinR * 2) }}>
              <Image source={A.spin} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
              <Runner ref={arrow} look="turns" style={styles.fill}>
                <Image source={busy || autoLeft > 0 ? A.arrowLit : A.arrow} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
              </Runner>
              {autoLeft > 0 ? (
                <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
                  <Text style={[styles.autoCount, { fontSize: u(20 + 4 * roomy) }]}>{autoLeft}</Text>
                </View>
              ) : null}
            </Mover>
          </Pressable>

          <RoundButton style={round(near)} img={autoLeft > 0 ? A.autoOn : A.auto} onPress={() => (autoLeft > 0 ? setAutoLeft(0) : !busy && setAutoOpen(true))} label="Auto spin" />
          <Text style={[box(U_W / 2 + near - 40, spinY + btn / 2 + 2, 80, 18), styles.btnLabel, { fontSize: u(11), color: autoLeft > 0 ? GOLD : 'rgba(255,243,220,0.8)' }]} pointerEvents="none">
            {autoLeft > 0 ? 'Stop' : 'Auto'}
          </Text>
          <RoundButton style={round(far)} img={turbo ? A.turboOn : A.turbo} onPress={() => setTurbo((t) => !t)} label="Turbo" selected={turbo} />
          <Text style={[box(U_W / 2 + far - 40, spinY + btn / 2 + 2, 80, 18), styles.btnLabel, { fontSize: u(11), color: turbo ? GOLD : 'rgba(255,243,220,0.8)' }]} pointerEvents="none">
            {turbo ? 'Turbo ON' : 'Turbo'}
          </Text>

          {big ? (
            <View style={box(0, T - 150, U_W, 440)} pointerEvents="none">
              <LinearGradient colors={['rgba(20,4,0,0)', 'rgba(20,4,0,0.8)', 'rgba(20,4,0,0.8)', 'rgba(20,4,0,0)']} locations={[0, 0.3, 0.72, 1]} style={styles.fill} />
              <Mover clocks={show} tracks={BIG_RAYS} box={box(-4, 10, 420, 420)}>
                <Image source={RAYS} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
              </Mover>
              <View style={[styles.fill, { overflow: 'hidden' }]}>
                {rain.map((c, i) => (
                  <Mover key={i} clocks={show} tracks={c.tracks} box={c.box}>
                    <Image source={PIECE} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
                  </Mover>
                ))}
              </View>
              <Mover clocks={show} tracks={BIG_POP} box={box(0, 0, U_W, 440)}>
                <View style={[styles.fill, styles.center]}>
                  <Image source={TITLES[big.title]} style={{ width: u(350), height: u(91) }} resizeMode="contain" fadeDuration={0} accessibilityLabel={big.title} />
                  <Text style={[styles.bigAmount, { fontSize: u(40), marginTop: u(2) }]}>{money(big.amount)}</Text>
                  {big.note ? <Text style={[styles.bigNote, { fontSize: u(13), marginTop: u(4) }]}>{big.note}</Text> : null}
                </View>
              </Mover>
            </View>
          ) : null}
        </View>
      </View>

      {toast ? (
        <View style={styles.toast} pointerEvents="none">
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      ) : null}

      <BetSheet
        visible={betOpen}
        levels={levels}
        bet={bet}
        onPick={(b) => {
          setBet(b);
          setBetOpen(false);
        }}
        onClose={() => setBetOpen(false)}
      />
      <AutoSheet visible={autoOpen} onStart={startAuto} onClose={() => setAutoOpen(false)} />
      <GarudaInfoSheet
        visible={panel !== null}
        tab={panel ?? 'pays'}
        onTab={openPanel}
        config={config}
        bet={bet}
        history={history}
        soundOn={soundOn}
        onSound={setSoundEnabled}
        onClose={() => setPanel(null)}
        images={IMAGES}
      />
    </View>
  );
}

/** A picture that sits where `style` puts it and never takes a touch. */
function Pic({ source, style }: { source: ImageSourcePropType; style: object }) {
  return (
    <View pointerEvents="none" style={style}>
      <Image source={source} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
    </View>
  );
}

/** A copper button; its sign is struck in the picture. */
function RoundButton({ style, img, onPress, label, selected }: { style: object; img: ImageSourcePropType; onPress: () => void; label: string; selected?: boolean }) {
  return (
    <Pressable onPress={withTapSound(onPress)} style={style} hitSlop={4} accessibilityRole="button" accessibilityLabel={label} accessibilityState={selected === undefined ? undefined : { selected }}>
      <Image source={img} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#140805' },
  machine: { backgroundColor: SKY, overflow: 'hidden' },
  bg: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  shade: { position: 'absolute', left: 0, top: '-30%', width: '100%', height: '160%' },
  center: { alignItems: 'center', justifyContent: 'center' },
  header: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 8, zIndex: 3, paddingBottom: 8 },
  headBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(50,22,8,0.9)', borderWidth: 1, borderColor: 'rgba(255,200,58,0.55)' },
  deposit: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: 'rgba(80,36,10,0.9)', borderWidth: 1.2, borderColor: 'rgba(255,200,58,0.7)' },
  depositText: { color: GOLD, fontWeight: '800', fontSize: 13 },
  help: { borderRadius: 20, backgroundColor: 'rgba(40,16,4,0.85)', borderWidth: 1.2, borderColor: 'rgba(255,200,58,0.8)', alignItems: 'center', justifyContent: 'center' },
  helpText: { color: GOLD, fontWeight: '900' },
  plate: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  winLabel: { color: GOLD, fontWeight: '900', letterSpacing: 1.5, textShadowColor: '#000', textShadowRadius: 4 },
  winValue: { color: '#FFFFFF', fontWeight: '900', textShadowColor: '#000', textShadowRadius: 4 },
  balLabel: { color: 'rgba(255,214,120,0.9)', fontWeight: '800', fontStyle: 'italic' },
  balValue: { color: '#FFFFFF', fontWeight: '800' },
  btnLabel: { color: '#FFF3DC', fontWeight: '800', textAlign: 'center', textShadowColor: '#000', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
  exLabel: { color: '#FFD9A0', fontWeight: '900', textAlign: 'center' },
  exPill: { borderRadius: 12, backgroundColor: 'rgba(120,40,0,0.88)', borderWidth: 1, borderColor: 'rgba(255,176,64,0.9)', alignItems: 'center', justifyContent: 'center' },
  autoCount: { color: '#FFF3B0', fontWeight: '900', textShadowColor: '#000', textShadowRadius: 6 },
  reelWin: { color: '#FFE27A', fontWeight: '900', textShadowColor: '#000', textShadowRadius: 8, textShadowOffset: { width: 0, height: 2 } },
  badge: { paddingHorizontal: 20, paddingVertical: 4, borderRadius: 26, backgroundColor: 'rgba(90,10,40,0.92)', borderWidth: 2, borderColor: '#FFD23A' },
  badgeText: { color: '#FFE27A', fontWeight: '900', textShadowColor: '#000', textShadowRadius: 5 },
  bigAmount: { color: '#FFF1B0', fontWeight: '900', textShadowColor: '#5A1A00', textShadowRadius: 10, textShadowOffset: { width: 0, height: 2 } },
  bigNote: { color: 'rgba(255,243,220,0.85)', fontWeight: '800', letterSpacing: 0.5, textShadowColor: '#000', textShadowRadius: 6 },
  toast: { position: 'absolute', alignSelf: 'center', top: '46%', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.86)', borderWidth: 1, borderColor: 'rgba(255,200,58,0.6)', maxWidth: '86%', zIndex: 5 },
  toastText: { color: INK, fontSize: 14, fontWeight: '800', textAlign: 'center' },
});
