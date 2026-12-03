import { useNavigation } from '@react-navigation/native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, ImageSourcePropType, Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../components/AppText';
import TapPressable from '../components/TapPressable';
import { ApiClientError } from '../api/client';
import { BisonOutcome, BisonPaying, BisonSpinRow, BisonSymbol, BisonWayWin, BisonWaysConfig, fetchBisonWaysConfig, fetchBisonWaysHistory, spinBisonWays } from '../api/backend';
import { useGameState } from '../state/GameStateContext';
import { PlayOptions, SoundSet, setSoundEnabled, useSoundEnabled } from '../sound/engine';
import type { SoundEvent } from '../sound/types';
import { withPopupSound, withTapSound } from '../sound/ui';
import GarudaReel, { Img, ReelHandle } from './garuda/GarudaReel';
import { BisonInfoSheet } from './bisonways/BisonSheets';
import { CoinShower } from './turbo/TurboFx';
import { AutoSheet, BetSheet, GOLD, INK, money } from './turbo/TurboSheets';
import { winLimit } from '../utils/limits';

/*
 * The wildlife ways slot (working name in bisonways/name.ts): a prairie at sunset under a thunderstorm, six reels of four rows and
 * 4096 ways. A symbol pays on every way it makes from the first reel, three reels or more; the WILD (reels 2-5) stands in for the
 * animals and the letters. 3 to 6 SCATTERS pay and start 8 to 20 free games, where every WILD carries x2, x3 or x5 and a way
 * through several WILDs is multiplied by all of them; BUY BONUS starts 8 free games at once. The odds are in the backend
 * (bisonWaysEngine.ts); the pictures come from scripts/art/bisonways and the reels, numbers and lights are live.
 */

const A = {
  bg: require('../../assets/bisonways/bg.webp'),
  scene: require('../../assets/bisonways/scene.webp'),
  title: require('../../assets/bisonways/title.webp'),
  frame: require('../../assets/bisonways/frame.webp'),
  reelsBg: require('../../assets/bisonways/reels-bg.webp'),
  panel: require('../../assets/bisonways/panel.webp'),
  spin: require('../../assets/bisonways/spin.webp'),
  spinLit: require('../../assets/bisonways/spin-lit.webp'),
  btn: require('../../assets/bisonways/btn.webp'),
  btnOn: require('../../assets/bisonways/btn-on.webp'),
  buy: require('../../assets/bisonways/buy.webp'),
  plaque: require('../../assets/bisonways/fg-plaque.webp'),
  banner: require('../../assets/bisonways/fg-banner.webp'),
};
const IMAGES: Record<string, Img> = {
  WILD: require('../../assets/bisonways/sym-wild.webp'),
  WILD_X2: require('../../assets/bisonways/sym-wild-x2.webp'),
  WILD_X3: require('../../assets/bisonways/sym-wild-x3.webp'),
  WILD_X5: require('../../assets/bisonways/sym-wild-x5.webp'),
  SCATTER: require('../../assets/bisonways/sym-scatter.webp'),
  BISON: require('../../assets/bisonways/sym-bison.webp'),
  BEAR: require('../../assets/bisonways/sym-bear.webp'),
  WOLF: require('../../assets/bisonways/sym-wolf.webp'),
  EAGLE: require('../../assets/bisonways/sym-eagle.webp'),
  MOOSE: require('../../assets/bisonways/sym-moose.webp'),
  A: require('../../assets/bisonways/sym-a.webp'),
  K: require('../../assets/bisonways/sym-k.webp'),
  Q: require('../../assets/bisonways/sym-q.webp'),
  J: require('../../assets/bisonways/sym-j.webp'),
  TEN: require('../../assets/bisonways/sym-ten.webp'),
  NINE: require('../../assets/bisonways/sym-nine.webp'),
};

// ---------- layout (units of a 412-wide machine, scaled to the phone) ----------
const U_W = 412;
const U_H = 730;
const SCENE_H = 280;
const BUY = { x: 6, y: 214, w: 100, h: 46 };
const PLAQUE = { x: 121, y: 222, w: 170, h: 38 };
const TITLE_Y = 262;
const FRAME_Y = 302;
const REELS = { x: 14, y: 310, w: 384, h: 248 };
const CELL_W = 64;
const CELL_H = 62;
const PANEL_Y = 568;
const SPIN_C = { x: 206, y: 650 };
const BANNER = { x: 26, y: 356, w: 360, h: 150 };

const REEL_COUNT = 6;
const ROW_COUNT = 4;
const BET_LEVELS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];
const DEFAULT_BET = 10;
const TOAST_MS = 2200;
/** Spinning speed in rows a second (normal, turbo). */
const SYMBOL_SPEED = { normal: 17, fast: 24 };
/** What the reels show first: a real stop of the real reels (no win), so nothing changes when the game's settings arrive. */
const START_STOPS = [54, 26, 3, 8, 19, 39];
const START_ROWS: string[][] = [
  ['BISON', 'Q', 'NINE', 'TEN'],
  ['K', 'BISON', 'WILD', 'MOOSE'],
  ['J', 'EAGLE', 'WOLF', 'MOOSE'],
  ['NINE', 'J', 'WOLF', 'A'],
  ['EAGLE', 'SCATTER', 'BEAR', 'BISON'],
  ['K', 'A', 'WOLF', 'NINE'],
];
// What passes by while a reel spins (no WILD on the first and the last reel: it never lands there).
const FILLERS_MID = ['BISON', 'K', 'Q', 'BEAR', 'J', 'TEN', 'WOLF', 'NINE', 'A', 'EAGLE', 'Q', 'MOOSE', 'J', 'WILD', 'TEN', 'K', 'SCATTER', 'NINE'];
const FILLERS_EDGE = FILLERS_MID.filter((s) => s !== 'WILD');
const LABEL: Record<BisonPaying, string> = { BISON: 'Bison', BEAR: 'Bear', WOLF: 'Wolf', EAGLE: 'Eagle', MOOSE: 'Moose', A: 'A', K: 'K', Q: 'Q', J: 'J', TEN: '10', NINE: '9' };

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
function floor2(n: number): number {
  return Math.floor(n * 100 + 1e-9) / 100;
}
/** Sums of wins in bets (the server keeps them to 4 places). */
function add4(a: number, b: number): number {
  return Math.round((a + b) * 1e4) / 1e4;
}
function errorMessage(err: unknown): string {
  return err instanceof ApiClientError ? err.message : 'Network error — please try again.';
}
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const none = () => Array.from({ length: REEL_COUNT }, () => new Array(ROW_COUNT).fill(false) as boolean[]);

/** The pictures a window shows: in the free games a WILD shows its multiplier. */
function cellsOf(window: BisonSymbol[][], mults?: (number | null)[][]): string[][] {
  return window.map((col, r) =>
    col.map((s, row) => {
      const m = mults?.[r]?.[row];
      return s === 'WILD' && m && IMAGES[`WILD_X${m}`] ? `WILD_X${m}` : s;
    })
  );
}
/** The cells of the ways that win: the symbol or a WILD on each of the first `reels` reels. */
function waysCells(wins: BisonWayWin[], window: BisonSymbol[][]): boolean[][] {
  const hit = none();
  wins.forEach((w) => {
    for (let r = 0; r < w.reels; r++) window[r].forEach((s, row) => (s === w.symbol || s === 'WILD') && (hit[r][row] = true));
  });
  return hit;
}
const scatterCells = (window: BisonSymbol[][]) => window.map((col) => col.map((s) => s === 'SCATTER'));

/** One symbol's win, as the strip over the reels tells it. */
function captionFor(w: BisonWayWin, stake: number): string {
  const ways = `${w.ways} ${w.ways === 1 ? 'way' : 'ways'}`;
  const mult = w.weightedWays !== w.ways ? ` × WILD = ${w.weightedWays}` : '';
  return `${LABEL[w.symbol]} · ${w.reels} reels · ${ways}${mult} · ${money(floor2(stake * w.win))}`;
}

type Big = { title: string; amount: number; note?: string } | null;
type Banner = { kind: 'intro'; games: number; bought: boolean } | { kind: 'retrigger'; games: number } | { kind: 'summary'; total: number; games: number } | null;
type Caption = { symbol?: string; text: string } | null;

export default function BisonWaysScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const { coins, refreshWallet } = useGameState();
  const soundOn = useSoundEnabled();

  const [config, setConfig] = useState<BisonWaysConfig | null>(null);
  const [bet, setBet] = useState(DEFAULT_BET);
  const [busy, setBusy] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [autoLeft, setAutoLeft] = useState(0);
  const [shownBalance, setShownBalance] = useState(coins);
  const [winShown, setWinShown] = useState(0);
  /** The big number over the reels shows what the current game has won: winShown less this. */
  const [centerBase, setCenterBase] = useState(0);
  const [counting, setCounting] = useState(false);
  const [caption, setCaption] = useState<Caption>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [dimmed, setDimmed] = useState<boolean[][]>(none());
  const [glowing, setGlowing] = useState<boolean[][]>(none());
  const [tease, setTease] = useState(-1);
  const [free, setFree] = useState<{ game: number; of: number } | null>(null);
  const [banner, setBanner] = useState<Banner>(null);
  const [big, setBig] = useState<Big>(null);
  const [panel, setPanel] = useState<'pays' | 'rules' | 'history' | null>(null);
  const [history, setHistory] = useState<BisonSpinRow[] | null>(null);
  const [betOpen, setBetOpen] = useState(false);
  const [autoOpen, setAutoOpen] = useState(false);
  const [buyOpen, setBuyOpen] = useState(false);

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
  const configRef = useRef<BisonWaysConfig | null>(null);
  configRef.current = config;
  const soundsRef = useRef<SoundSet | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runRef = useRef<(buy: boolean) => void>(() => {});
  const reelRefs = [useRef<ReelHandle>(null), useRef<ReelHandle>(null), useRef<ReelHandle>(null), useRef<ReelHandle>(null), useRef<ReelHandle>(null), useRef<ReelHandle>(null)];
  const shownRef = useRef<string[][]>(START_ROWS);
  const pressSpin = useRef(new Animated.Value(0)).current;
  const hitGlow = useRef(new Animated.Value(1)).current;
  const teaseGlow = useRef(new Animated.Value(0)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const freeTint = useRef(new Animated.Value(0)).current;
  const bannerPop = useRef(new Animated.Value(0)).current;
  const shower = useRef(new Animated.Value(0)).current;
  const hitLoop = useRef<Animated.CompositeAnimation | null>(null);
  const teaseLoop = useRef<Animated.CompositeAnimation | null>(null);

  const minStake = config?.minStake ?? 1;
  const maxStake = config?.maxStake ?? 100000;
  const buyPrice = config?.buyPrice ?? 58;
  const buyCost = round2(bet * buyPrice);
  const levels = useMemo(() => BET_LEVELS.filter((b) => b >= minStake && b <= maxStake), [minStake, maxStake]);
  const locked = busy || autoLeft > 0;

  // ---------- sounds ----------
  useEffect(() => {
    const set = new SoundSet('bisonways');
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
    fetchBisonWaysConfig()
      .then((c) => mountedRef.current && setConfig(c))
      .catch(() => {});
    return () => {
      mountedRef.current = false;
      if (toastTimer.current) clearTimeout(toastTimer.current);
      if (autoTimer.current) clearTimeout(autoTimer.current);
      hitLoop.current?.stop();
      teaseLoop.current?.stop();
    };
  }, []);

  // the reels show a real stop of the real strips from the start
  const placed = useRef(false);
  useEffect(() => {
    if (!config || busyRef.current || placed.current) return;
    placed.current = true;
    const rows = config.strips.map((strip, r) => Array.from({ length: ROW_COUNT }, (_, i) => strip[(START_STOPS[r] + i) % strip.length] as string));
    rows.forEach((col, i) => reelRefs[i].current?.set(col));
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

  // ---------- lights ----------
  const lightCells = useCallback(
    (hit: boolean[][]) => {
      setGlowing(hit);
      setDimmed(hit.map((c) => c.map((x) => !x)));
      if (!hitLoop.current) {
        hitGlow.setValue(1);
        hitLoop.current = Animated.loop(
          Animated.sequence([
            Animated.timing(hitGlow, { toValue: 0.45, duration: 420, useNativeDriver: true }),
            Animated.timing(hitGlow, { toValue: 1, duration: 420, useNativeDriver: true }),
          ])
        );
        hitLoop.current.start();
      }
    },
    [hitGlow]
  );
  const clearLights = useCallback(() => {
    setGlowing(none());
    setDimmed(none());
    setCaption(null);
    hitLoop.current?.stop();
    hitLoop.current = null;
  }, []);
  const thunderFlash = useCallback(() => {
    flash.setValue(0);
    Animated.sequence([
      Animated.timing(flash, { toValue: 0.8, duration: 60, useNativeDriver: true }),
      Animated.timing(flash, { toValue: 0.12, duration: 90, useNativeDriver: true }),
      Animated.timing(flash, { toValue: 0.55, duration: 50, useNativeDriver: true }),
      Animated.timing(flash, { toValue: 0, duration: 450, useNativeDriver: true }),
    ]).start();
  }, [flash]);
  const popBanner = useCallback(
    (b: Banner) => {
      setBanner(b);
      bannerPop.setValue(0);
      Animated.spring(bannerPop, { toValue: 1, friction: 6, tension: 120, useNativeDriver: true }).start();
    },
    [bannerPop]
  );

  // ---------- the show ----------
  const pause = (ms: number) => wait(quickRef.current ? Math.min(ms, 120) : turboRef.current ? ms * 0.45 : ms);

  const countUp = useCallback(
    async (from: number, to: number) => {
      if (to <= from) {
        setWinShown(to);
        return;
      }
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

  /**
   * The reels land one after another. Once two SCATTERS are in sight, the reels after them keep spinning and land one at a
   * time, slowly, each under a light (the free games are one SCATTER away).
   */
  const landWindow = useCallback(
    async (cells: string[][], startedAt: number) => {
      const fast = turboRef.current || quickRef.current;
      await wait(Math.max(0, (fast ? 340 : 800) - (Date.now() - startedAt)));
      const gap = fast ? 70 : 170;
      let teaseFrom = REEL_COUNT;
      if (!quickRef.current) {
        let seen = 0;
        for (let i = 0; i < REEL_COUNT - 1; i++) {
          seen += cells[i].filter((s) => s === 'SCATTER').length;
          if (seen >= 2) {
            teaseFrom = i + 1;
            break;
          }
        }
      }
      const landed = (i: number) => play(cells[i].some((s) => s === 'SCATTER' || s.startsWith('WILD_X')) ? 'reveal' : 'land');
      await Promise.all(Array.from({ length: teaseFrom }, (_, i) => reelRefs[i].current?.land(cells[i], i * gap).then(() => landed(i))));
      if (teaseFrom >= REEL_COUNT) return;
      teaseGlow.setValue(0);
      teaseLoop.current = Animated.loop(
        Animated.sequence([
          Animated.timing(teaseGlow, { toValue: 1, duration: 260, useNativeDriver: true }),
          Animated.timing(teaseGlow, { toValue: 0.35, duration: 260, useNativeDriver: true }),
        ])
      );
      teaseLoop.current.start();
      for (let i = teaseFrom; i < REEL_COUNT && mountedRef.current; i++) {
        setTease(i);
        play('countdown');
        await reelRefs[i].current?.land(cells[i], quickRef.current ? 50 : turboRef.current ? 380 : 1050);
        landed(i);
      }
      teaseLoop.current?.stop();
      teaseLoop.current = null;
      setTease(-1);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [play, teaseGlow]
  );

  /** Lights the winning ways, counts them up (rupees, from `from` to `to`), then shows each symbol's win in turn. */
  const showWays = useCallback(
    async (wins: BisonWayWin[], window: BisonSymbol[][], stake: number, from: number, to: number) => {
      lightCells(waysCells(wins, window));
      const bets = wins.reduce((s, w) => s + w.win, 0);
      play(bets >= 5 ? 'bigwin' : 'win');
      await countUp(from, to);
      if (turboRef.current || quickRef.current) {
        await pause(380);
        return;
      }
      // the number makes way for the pictures (a multiplied WILD under it must show); the strip on the name plate tells each win
      await wait(450);
      setCounting(false);
      for (const w of wins) {
        if (!mountedRef.current || quickRef.current) break;
        lightCells(waysCells([w], window));
        setCaption({ symbol: w.symbol, text: captionFor(w, stake) });
        await wait(wins.length > 1 ? 850 : 1100);
      }
      setCaption(null);
      if (wins.length > 1 && mountedRef.current) lightCells(waysCells(wins, window));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [countUp, lightCells, play]
  );

  /** One spin or one bought bonus, from the press to the last free game. */
  const run = useCallback(
    async (buy: boolean) => {
      const cfg = configRef.current;
      if (busyRef.current) return;
      if (!cfg) {
        showToast('Loading the game…');
        fetchBisonWaysConfig()
          .then((c) => mountedRef.current && setConfig(c))
          .catch(() => {});
        return;
      }
      const stake = betRef.current;
      const cost = buy ? round2(stake * cfg.buyPrice) : stake;
      if (cost > balanceRef.current) {
        showToast('Not enough balance');
        setAutoLeft(0);
        return;
      }
      busyRef.current = true;
      quickRef.current = false;
      setBusy(true);
      setBig(null);
      setBanner(null);
      clearLights();
      setWinShown(0);
      setCenterBase(0);
      setCounting(false);
      setShownBalance((b) => round2(b - cost));
      play('start');
      reelRefs.forEach((r) => r.current?.start());
      const started = Date.now();

      let outcome: BisonOutcome;
      let paid = 0;
      try {
        const res = await spinBisonWays(stake, buy);
        outcome = res.outcome;
        paid = Number(res.spin.payout);
      } catch (err) {
        reelRefs.forEach((r, i) => r.current?.set(shownRef.current[i]));
        setShownBalance((v) => round2(v + cost));
        setAutoLeft(0);
        showToast(errorMessage(err));
        busyRef.current = false;
        setBusy(false);
        return;
      }
      if (!mountedRef.current) return;
      // what the spin has won so far, in bets, and in rupees as it will be paid (rounded down, at most the payout)
      let bets = 0;
      const rupees = () => Math.min(paid, floor2(stake * bets));

      const baseCells = cellsOf(outcome.window);
      await landWindow(baseCells, started);
      shownRef.current = baseCells;
      if (!mountedRef.current) return;

      // the base game's ways
      if (outcome.waysWin > 0) {
        bets = add4(bets, outcome.waysWin);
        await showWays(outcome.wins, outcome.window, stake, 0, rupees());
      }
      // the scatters (a bought bonus shows its three, which start the free games without paying)
      if (outcome.scatters >= 3) {
        clearLights();
        lightCells(scatterCells(outcome.window));
        thunderFlash();
        play('special');
        if (outcome.scatterWin > 0) {
          const from = rupees();
          bets = add4(bets, outcome.scatterWin);
          setCaption({ symbol: 'SCATTER', text: `${outcome.scatters} SCATTERS · ${money(round2(rupees() - from))}` });
          await countUp(from, rupees());
        }
        await pause(950);
      }

      // the free games
      if (outcome.freeGames.length > 0) {
        let of = outcome.freeGamesAwarded;
        clearLights();
        setCounting(false);
        popBanner({ kind: 'intro', games: of, bought: buy });
        await wait(quickRef.current ? 500 : turboRef.current ? 1400 : 2600);
        setBanner(null);
        setFree({ game: 0, of });
        Animated.timing(freeTint, { toValue: 1, duration: 500, useNativeDriver: true }).start();
        const before = rupees();
        for (let g = 0; g < outcome.freeGames.length && mountedRef.current; g++) {
          const fg = outcome.freeGames[g];
          setFree({ game: g + 1, of });
          clearLights();
          setCounting(false);
          play('start');
          reelRefs.forEach((r) => r.current?.start());
          const cells = cellsOf(fg.window, fg.mults);
          await landWindow(cells, Date.now());
          shownRef.current = cells;
          if (!mountedRef.current) return;
          if (fg.waysWin > 0) {
            const from = rupees();
            bets = add4(bets, fg.waysWin);
            setCenterBase(from);
            await showWays(fg.wins, fg.window, stake, from, rupees());
          }
          if (fg.scatters >= 3) {
            clearLights();
            lightCells(scatterCells(fg.window));
            thunderFlash();
            play('special');
            if (fg.scatterWin > 0) {
              const from = rupees();
              bets = add4(bets, fg.scatterWin);
              setCenterBase(from);
              setCaption({ symbol: 'SCATTER', text: `${fg.scatters} SCATTERS · ${money(round2(rupees() - from))}` });
              await countUp(from, rupees());
            }
            if (fg.added > 0) {
              of += fg.added;
              setFree({ game: g + 1, of });
              popBanner({ kind: 'retrigger', games: fg.added });
              await wait(quickRef.current ? 400 : turboRef.current ? 900 : 1600);
              setBanner(null);
            }
          }
          await pause(fg.win > 0 ? 450 : 260);
        }
        if (!mountedRef.current) return;
        clearLights();
        setCounting(false);
        popBanner({ kind: 'summary', total: round2(rupees() - before), games: outcome.freeGames.length });
        play('cashout');
        await wait(quickRef.current ? 600 : turboRef.current ? 1600 : 2800);
        setBanner(null);
        setFree(null);
        Animated.timing(freeTint, { toValue: 0, duration: 500, useNativeDriver: true }).start();
      }

      // the whole spin is paid at once (rounded down, at most the game's limit), then a big win gets its banner
      setCounting(false);
      setWinShown(paid > 0 ? paid : 0);
      const full = floor2(stake * outcome.totalWin);
      const capNote = paid > 0 && paid < full ? `Max win per spin: ${winLimit(paid)}` : undefined;
      if (capNote && paid < stake * 10) showToast(capNote);
      setShownBalance((v) => round2(v + paid));
      refreshWallet().catch(() => {});
      setHistory(null);
      // a bought bonus is celebrated only when it returned more than it cost
      if (paid >= stake * 10 && (!buy || paid > cost)) {
        clearLights();
        setBig({ title: paid >= stake * 100 ? 'SUPER WIN' : paid >= stake * 30 ? 'MEGA WIN' : 'BIG WIN', amount: paid, note: capNote });
        shower.setValue(0);
        Animated.timing(shower, { toValue: 1, duration: 2800, easing: Easing.linear, useNativeDriver: true }).start();
        play('bigwin');
        await wait(quickRef.current ? 700 : 2800);
        setBig(null);
      } else if (paid <= 0) {
        await pause(150);
      }
      busyRef.current = false;
      setBusy(false);
      quickRef.current = false;

      if (autoRef.current > 0) {
        const next = autoRef.current - 1;
        setAutoLeft(next);
        if (next > 0) autoTimer.current = setTimeout(() => mountedRef.current && runRef.current(false), turboRef.current ? 250 : 800);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clearLights, countUp, landWindow, lightCells, play, popBanner, refreshWallet, showToast, showWays, thunderFlash]
  );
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
    run(false);
  };

  const startAuto = (n: number) => {
    setAutoOpen(false);
    setAutoLeft(n);
    autoRef.current = n;
    run(false);
  };

  const openPanel = (p: 'pays' | 'rules' | 'history') => {
    setPanel(p);
    if (p === 'history') {
      setHistory(null);
      fetchBisonWaysHistory(30)
        .then((h) => mountedRef.current && setHistory(h))
        .catch(() => mountedRef.current && setHistory([]));
    }
  };

  // ---------- layout ----------
  const headerH = insets.top + 46;
  const availH = H - headerH - insets.bottom;
  const k = Math.min(Math.min(W, 520) / U_W, availH / U_H);
  const gameW = U_W * k;
  const gameH = U_H * k;
  const u = (n: number) => n * k;
  const box = (x: number, y: number, w: number, h: number) => ({ position: 'absolute' as const, left: u(x), top: u(y), width: u(w), height: u(h) });
  const anyLit = glowing.some((c) => c.some(Boolean));
  const centerWin = round2(winShown - centerBase);

  return (
    <View style={styles.root}>
      <Image source={A.bg} style={styles.bg} resizeMode="cover" fadeDuration={0} />

      <View style={[styles.header, { paddingTop: insets.top + 4, height: headerH }]}>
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
      </View>

      <View style={{ position: 'absolute', top: headerH, left: 0, right: 0, alignItems: 'center' }}>
        <View style={{ width: gameW, height: gameH }}>
          {/* the prairie and the storm (darker and redder in the free games) */}
          <View style={[box(0, 0, U_W, SCENE_H), { overflow: 'hidden' }]} pointerEvents="none">
            <Image source={A.scene} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
            <Animated.View style={[styles.fill, { backgroundColor: 'rgba(90,6,40,0.42)', opacity: freeTint }]} />
          </View>

          {/* BUY BONUS */}
          <Pressable
            onPress={withTapSound(() => !locked && setBuyOpen(true))}
            style={[box(BUY.x, BUY.y, BUY.w, BUY.h), locked && { opacity: 0.55 }]}
            accessibilityRole="button"
            accessibilityLabel="Buy bonus"
            testID="bt-buy"
          >
            <Image source={A.buy} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
          </Pressable>

          {/* the free games' counter (the ways in the base game) */}
          <Pic source={A.plaque} style={box(PLAQUE.x, PLAQUE.y, PLAQUE.w, PLAQUE.h)} />
          <View style={[box(PLAQUE.x + 24, PLAQUE.y + 3, PLAQUE.w - 48, PLAQUE.h - 6), styles.center]} pointerEvents="none">
            <Text style={[styles.plaqueText, { fontSize: u(free ? 11.5 : 13) }]} numberOfLines={1} testID="bt-plaque">
              {free ? `FREE GAME ${Math.max(1, free.game)}/${free.of}` : '4096 WAYS'}
            </Text>
          </View>

          {/* the name plate */}
          <Pic source={A.title} style={box(0, TITLE_Y, U_W, 44)} />

          {/* the reels */}
          <Pic source={A.reelsBg} style={box(REELS.x, REELS.y, REELS.w, REELS.h)} />
          <View style={[box(REELS.x, REELS.y, REELS.w, REELS.h), { flexDirection: 'row' }]}>
            {START_ROWS.map((rows, r) => (
              <GarudaReel
                key={r}
                ref={reelRefs[r]}
                rows={ROW_COUNT}
                initial={rows}
                width={u(CELL_W)}
                rowH={u(CELL_H)}
                imgW={u(CELL_W)}
                imgH={u(CELL_H)}
                images={IMAGES}
                fillers={r === 0 || r === REEL_COUNT - 1 ? FILLERS_EDGE : FILLERS_MID}
                dimmed={dimmed[r]}
                glowing={glowing[r]}
                fast={turbo}
                speed={SYMBOL_SPEED}
                testID={`bt-reel-${r}`}
              />
            ))}
          </View>
          <Pic source={A.frame} style={box(0, FRAME_Y, U_W, 266)} />

          {/* the winning cells */}
          {anyLit ? (
            <Animated.View style={[box(REELS.x, REELS.y, REELS.w, REELS.h), { opacity: hitGlow }]} pointerEvents="none">
              {glowing.map((col, r) =>
                col.map((on, row) =>
                  on ? (
                    <View
                      key={`${r}-${row}`}
                      style={[styles.hit, { left: u(r * CELL_W + 1.5), top: u(row * CELL_H + 1.5), width: u(CELL_W - 3), height: u(CELL_H - 3), borderRadius: u(9), borderWidth: Math.max(1.5, u(2.2)) }]}
                    />
                  ) : null
                )
              )}
            </Animated.View>
          ) : null}

          {/* a reel that may bring the free games */}
          {tease >= 0 ? (
            <Animated.View style={[box(REELS.x + tease * CELL_W, REELS.y, CELL_W, REELS.h), styles.tease, { opacity: teaseGlow, borderRadius: u(8), borderWidth: Math.max(2, u(3)) }]} pointerEvents="none" />
          ) : null}

          {/* what the game is winning */}
          {counting && centerWin > 0 ? (
            <View style={[box(REELS.x, REELS.y + REELS.h / 2 - 34, REELS.w, 68), styles.center]} pointerEvents="none">
              <Text style={[styles.reelWin, { fontSize: u(42) }]} testID="bt-reelwin">
                {centerWin.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </Text>
            </View>
          ) : null}
          {caption ? (
            <View style={[box(REELS.x + 6, TITLE_Y + 6, REELS.w - 12, 32), styles.caption, { borderRadius: u(16), gap: u(6) }]} pointerEvents="none">
              {caption.symbol && IMAGES[caption.symbol] ? <Image source={IMAGES[caption.symbol]!} style={{ width: u(26), height: u(25) }} resizeMode="contain" fadeDuration={0} /> : null}
              <Text style={[styles.captionText, { fontSize: u(12) }]} numberOfLines={1} testID="bt-caption">
                {caption.text}
              </Text>
            </View>
          ) : null}

          {/* the control deck */}
          <Pic source={A.panel} style={box(0, PANEL_Y, U_W, 162)} />
          <View style={[box(96, PANEL_Y + 12, 220, 28), styles.plate]} pointerEvents="none">
            <Text style={[styles.winLabel, { fontSize: u(14) }]}>WIN</Text>
            <Text style={[styles.winValue, { fontSize: u(16) }]} testID="bt-win">
              {money(winShown)}
            </Text>
          </View>
          <View style={[box(106, PANEL_Y + 128, 200, 26), styles.plate]} pointerEvents="none">
            <Text style={[styles.balLabel, { fontSize: u(13) }]}>Balance</Text>
            <Text style={[styles.balValue, { fontSize: u(14.5) }]} testID="bt-balance">
              {money(shownBalance)}
            </Text>
          </View>

          <RoundButton style={box(SPIN_C.x - 162 - 27, SPIN_C.y - 27, 54, 54)} img={A.btn} icon="information-variant" size={u(26)} onPress={() => openPanel('pays')} label="Paytable" />
          <RoundButton style={[box(SPIN_C.x - 94 - 27, SPIN_C.y - 27, 54, 54), locked && { opacity: 0.6 }]} img={A.btn} icon="layers" size={u(25)} onPress={() => !locked && setBetOpen(true)} label="Bet" />
          <Text style={[box(SPIN_C.x - 94 - 44, SPIN_C.y + 28, 88, 18), styles.btnLabel, { fontSize: u(11.5) }]} pointerEvents="none" testID="bt-bet">
            Bet ₹{bet.toLocaleString('en-IN')}
          </Text>

          <Pressable
            onPress={onSpin}
            onPressIn={() => Animated.timing(pressSpin, { toValue: 1, duration: 60, useNativeDriver: true }).start()}
            onPressOut={() => Animated.timing(pressSpin, { toValue: 0, duration: 120, useNativeDriver: true }).start()}
            style={box(SPIN_C.x - 50, SPIN_C.y - 50, 100, 100)}
            accessibilityRole="button"
            accessibilityLabel={busy ? 'Hurry' : autoLeft > 0 ? 'Stop auto spin' : 'Spin'}
            testID="bt-spin"
          >
            <Animated.View style={{ flex: 1, transform: [{ scale: pressSpin.interpolate({ inputRange: [0, 1], outputRange: [1, 0.93] }) }] }}>
              <Image source={busy || autoLeft > 0 ? A.spinLit : A.spin} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
              {autoLeft > 0 ? (
                <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
                  <Text style={[styles.autoCount, { fontSize: u(24) }]}>{autoLeft}</Text>
                </View>
              ) : null}
            </Animated.View>
          </Pressable>

          <RoundButton style={box(SPIN_C.x + 94 - 27, SPIN_C.y - 27, 54, 54)} img={autoLeft > 0 ? A.btnOn : A.btn} icon="autorenew" size={u(25)} dark={autoLeft > 0} onPress={() => (autoLeft > 0 ? setAutoLeft(0) : !busy && setAutoOpen(true))} label="Auto spin" />
          <RoundButton style={box(SPIN_C.x + 162 - 27, SPIN_C.y - 27, 54, 54)} img={turbo ? A.btnOn : A.btn} icon="flash" size={u(26)} dark={turbo} onPress={() => setTurbo((t) => !t)} label="Turbo" selected={turbo} />
          <Text style={[box(SPIN_C.x + 94 - 44, SPIN_C.y + 28, 156, 18), styles.btnLabel, { fontSize: u(10.5), color: 'rgba(255,243,220,0.7)' }]} pointerEvents="none">
            {autoLeft > 0 ? 'Auto · tap to stop' : turbo ? 'Auto · Turbo ON' : 'Auto · Turbo'}
          </Text>

          {/* lightning */}
          <Animated.View style={[styles.fill, { backgroundColor: '#FFF4DA', opacity: flash }]} pointerEvents="none" />

          {/* the free games' banners */}
          {banner ? (
            <Animated.View
              style={[box(BANNER.x, BANNER.y, BANNER.w, BANNER.h), { opacity: bannerPop, transform: [{ scale: bannerPop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }]}
              pointerEvents="none"
              testID="bt-banner"
            >
              <Image source={A.banner} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
              <View style={{ position: 'absolute', left: u(26), right: u(26), top: u(68), bottom: u(8), alignItems: 'center', justifyContent: 'center' }}>
                {banner.kind === 'summary' ? (
                  <>
                    <Text style={[styles.bannerSmall, { fontSize: u(12) }]}>TOTAL WIN</Text>
                    <Text style={[styles.bannerBig, { fontSize: u(30) }]} testID="bt-banner-total">
                      {money(banner.total)}
                    </Text>
                    <Text style={[styles.bannerSmall, { fontSize: u(11) }]}>in {banner.games} free games</Text>
                  </>
                ) : banner.kind === 'retrigger' ? (
                  <>
                    <Text style={[styles.bannerBig, { fontSize: u(36) }]}>+{banner.games}</Text>
                    <Text style={[styles.bannerSmall, { fontSize: u(12) }]}>MORE FREE GAMES</Text>
                  </>
                ) : (
                  <>
                    <Text style={[styles.bannerBig, { fontSize: u(34) }]}>{banner.games}</Text>
                    <Text style={[styles.bannerSmall, { fontSize: u(11.5) }]}>{banner.bought ? 'BONUS BOUGHT · ' : ''}every WILD x2, x3 or x5</Text>
                  </>
                )}
              </View>
            </Animated.View>
          ) : null}

          {big ? (
            <View style={[box(0, 230, U_W, 400), styles.center]} pointerEvents="none">
              <View style={[styles.bigBack, { width: u(360), height: u(170), borderRadius: u(85) }]} />
              <CoinShower w={u(U_W)} h={u(400)} progress={shower} />
              <Text style={[styles.bigTitle, { fontSize: u(42) }]}>{big.title}</Text>
              <Text style={[styles.bigAmount, { fontSize: u(34) }]}>{money(big.amount)}</Text>
              {big.note ? <Text style={[styles.bigNote, { fontSize: u(13), marginTop: u(4) }]}>{big.note}</Text> : null}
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

      {/* buy bonus */}
      <Modal visible={buyOpen} transparent animationType="fade" onRequestClose={() => setBuyOpen(false)} supportedOrientations={['portrait', 'landscape']}>
        <TapPressable silent style={styles.scrim} onPress={() => setBuyOpen(false)}>
          <TapPressable silent style={[styles.card, { width: Math.min(W - 40, 360) }]} onPress={() => {}}>
            <View style={styles.cardHead}>
              <Text style={styles.cardTitle}>BUY BONUS</Text>
              <TapPressable silent onPress={withPopupSound(() => setBuyOpen(false))} hitSlop={10} accessibilityLabel="Close">
                <MaterialCommunityIcons name="close" size={22} color={GOLD} />
              </TapPressable>
            </View>
            <Text style={styles.cardText}>
              Start {config?.buyFreeGames ?? 8} free games at once. Every WILD in them carries x2, x3 or x5, and SCATTERS there add more free games.
            </Text>
            <View style={styles.costRow}>
              <Text style={styles.costLabel}>Price</Text>
              <Text style={styles.costValue}>
                {money(buyCost)} <Text style={styles.costSub}>({buyPrice}× your ₹{bet.toLocaleString('en-IN')} bet)</Text>
              </Text>
            </View>
            <Text style={styles.cardNote}>A bought bonus returns {config ? `${config.buyRtpPercent}%` : 'about 89.5%'} of its price over time.</Text>
            <TapPressable
              onPress={() => {
                setBuyOpen(false);
                if (buyCost > shownBalance) showToast('Not enough balance');
                else run(true);
              }}
              style={[styles.confirm, buyCost > shownBalance && { opacity: 0.5 }]}
              accessibilityLabel="Buy the bonus"
              testID="bt-buy-confirm"
            >
              <Text style={styles.confirmText}>BUY · {money(buyCost)}</Text>
            </TapPressable>
          </TapPressable>
        </TapPressable>
      </Modal>

      <BisonInfoSheet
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

function RoundButton({ style, img, icon, size, onPress, label, dark, selected }: { style: object; img: ImageSourcePropType; icon: React.ComponentProps<typeof MaterialCommunityIcons>['name']; size: number; onPress: () => void; label: string; dark?: boolean; selected?: boolean }) {
  return (
    <Pressable onPress={withTapSound(onPress)} style={style} accessibilityRole="button" accessibilityLabel={label} accessibilityState={selected === undefined ? undefined : { selected }}>
      <Image source={img} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
      <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
        <MaterialCommunityIcons name={icon} size={size} color={dark ? '#2A1600' : '#FFE9A8'} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#120604' },
  bg: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  center: { alignItems: 'center', justifyContent: 'center' },
  header: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 8, zIndex: 3, backgroundColor: 'rgba(34,12,6,0.84)', borderBottomWidth: 1, borderBottomColor: 'rgba(255,200,58,0.3)' },
  headBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(56,22,8,0.9)', borderWidth: 1, borderColor: 'rgba(255,200,58,0.55)' },
  deposit: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: 'rgba(86,34,10,0.9)', borderWidth: 1.2, borderColor: 'rgba(255,200,58,0.7)' },
  depositText: { color: GOLD, fontWeight: '800', fontSize: 13 },
  plaqueText: { color: '#FFE9A8', fontWeight: '900', letterSpacing: 1.4, textShadowColor: '#000', textShadowRadius: 4 },
  plate: { position: 'absolute', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  winLabel: { color: GOLD, fontWeight: '900', letterSpacing: 1.5, textShadowColor: '#000', textShadowRadius: 4 },
  winValue: { color: '#FFFFFF', fontWeight: '900', textShadowColor: '#000', textShadowRadius: 4 },
  balLabel: { color: 'rgba(255,214,120,0.9)', fontWeight: '800', fontStyle: 'italic' },
  balValue: { color: '#FFFFFF', fontWeight: '800' },
  btnLabel: { color: '#FFF3DC', fontWeight: '800', textAlign: 'center', textShadowColor: '#000', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
  autoCount: { color: '#FFF3B0', fontWeight: '900', textShadowColor: '#000', textShadowRadius: 6 },
  hit: { position: 'absolute', borderColor: '#FFD86A', backgroundColor: 'rgba(255,196,64,0.14)' },
  tease: { borderColor: '#FFD23A', backgroundColor: 'rgba(255,170,40,0.16)' },
  reelWin: { color: '#FFE27A', fontWeight: '900', textShadowColor: '#000', textShadowRadius: 8, textShadowOffset: { width: 0, height: 2 } },
  caption: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, backgroundColor: 'rgba(24,6,2,0.97)', borderWidth: 1, borderColor: 'rgba(255,200,58,0.8)' },
  captionText: { color: '#FFF3DC', fontWeight: '800', flexShrink: 1 },
  bannerBig: { color: '#FFE27A', fontWeight: '900', textShadowColor: '#000', textShadowRadius: 8, textShadowOffset: { width: 0, height: 2 } },
  bannerSmall: { color: '#FFF3DC', fontWeight: '800', letterSpacing: 1, textAlign: 'center', textShadowColor: '#000', textShadowRadius: 4 },
  bigBack: { position: 'absolute', backgroundColor: 'rgba(24,6,0,0.74)', shadowColor: '#000', shadowOpacity: 0.9, shadowRadius: 30, shadowOffset: { width: 0, height: 0 } },
  bigTitle: { color: GOLD, fontWeight: '900', letterSpacing: 4, textShadowColor: '#5A2A00', textShadowRadius: 10 },
  bigAmount: { color: '#FFFFFF', fontWeight: '900', textShadowColor: '#000', textShadowRadius: 8 },
  bigNote: { color: 'rgba(255,243,220,0.85)', fontWeight: '800', letterSpacing: 0.5, textShadowColor: '#000', textShadowRadius: 6 },
  toast: { position: 'absolute', alignSelf: 'center', top: '46%', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.86)', borderWidth: 1, borderColor: 'rgba(255,200,58,0.6)', maxWidth: '86%', zIndex: 5 },
  toastText: { color: INK, fontSize: 14, fontWeight: '800', textAlign: 'center' },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.74)', alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: 18, backgroundColor: '#2A0E08', borderWidth: 1.5, borderColor: 'rgba(255,200,58,0.75)', padding: 16 },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  cardTitle: { color: GOLD, fontWeight: '900', fontSize: 16, letterSpacing: 2 },
  cardText: { color: 'rgba(255,243,220,0.9)', fontSize: 13.5, lineHeight: 20, fontWeight: '600' },
  cardNote: { color: 'rgba(255,243,220,0.6)', fontSize: 11.5, lineHeight: 16, fontWeight: '600', marginTop: 10 },
  costRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, padding: 12, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.32)', borderWidth: 1, borderColor: 'rgba(255,200,58,0.3)' },
  costLabel: { color: 'rgba(255,243,220,0.7)', fontWeight: '800', fontSize: 13 },
  costValue: { color: '#FFFFFF', fontWeight: '900', fontSize: 17 },
  costSub: { color: 'rgba(255,243,220,0.6)', fontWeight: '700', fontSize: 11 },
  confirm: { marginTop: 14, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#D8361E', borderWidth: 2, borderColor: '#FFE9A8' },
  confirmText: { color: '#FFF6E0', fontWeight: '900', fontSize: 16, letterSpacing: 1.5 },
});
