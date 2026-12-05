import { useNavigation } from '@react-navigation/native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, ImageSourcePropType, Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../components/AppText';
import TapPressable from '../components/TapPressable';
import { ApiClientError } from '../api/client';
import { MangoMelaConfig, MelaOutcome, MelaRound, MelaSpinRow, MelaStep, fetchMangoMelaConfig, fetchMangoMelaHistory, spinMangoMela } from '../api/backend';
import { useGameState } from '../state/GameStateContext';
import { PlayOptions, SoundSet, setSoundEnabled, useSoundEnabled } from '../sound/engine';
import type { SoundEvent } from '../sound/types';
import { withPopupSound, withTapSound } from '../sound/ui';
import { Img } from './garuda/GarudaReel';
import { DEFAULT_BASE_METER, DEFAULT_FREE_METER, DEFAULT_MELA_BET, FRUIT_LABEL, MelaBet, MelaBetSheet, MelaInfoSheet, melaBetTable } from './mangomela/MelaSheets';
import { CoinShower } from './turbo/TurboFx';
import { AutoSheet, GOLD, INK, money } from './turbo/TurboSheets';
import { winLimit } from '../utils/limits';

/*
 * The cluster fruit slot (working name in mangomela/name.ts): an Indian fruit fair at dusk, a board of 7 x 7 fruits in a wooden
 * crate. 5 or more of one fruit touching side by side or up and down pay; they burst into juice, the fruits above fall and new
 * ones drop in (a tumble), again and again while clusters form. The Mela Meter multiplies the tumbles of a spin (x1, x2, x3, x5);
 * 3 or more baskets start free spins, where it climbs to x50 and stays up. The odds are in the backend (mangoMelaEngine.ts); the
 * pictures come from scripts/art/mangomela and the board, numbers and lights are live.
 *
 * The board is 49 cells made once: a cell never leaves its column. A fruit that bursts becomes one of the new fruits that drop
 * into its column, so a spin moves pictures and never mounts or unmounts views (smooth on small phones).
 */

const A = {
  bg: require('../../assets/mangomela/bg.webp'),
  scene: require('../../assets/mangomela/scene.webp'),
  sceneFree: require('../../assets/mangomela/scene-free.webp'),
  title: require('../../assets/mangomela/title.webp'),
  frame: require('../../assets/mangomela/frame.webp'),
  board: require('../../assets/mangomela/board.webp'),
  panel: require('../../assets/mangomela/panel.webp'),
  spin: require('../../assets/mangomela/spin.webp'),
  spinLit: require('../../assets/mangomela/spin-lit.webp'),
  btn: require('../../assets/mangomela/btn.webp'),
  btnOn: require('../../assets/mangomela/btn-on.webp'),
  buy: require('../../assets/mangomela/buy.webp'),
  plaque: require('../../assets/mangomela/fs-plaque.webp'),
  meter: require('../../assets/mangomela/meter.webp'),
  lamp: require('../../assets/mangomela/lamp-on.webp'),
  hit: require('../../assets/mangomela/hit.webp'),
  splash: require('../../assets/mangomela/splash.webp'),
  banner: require('../../assets/mangomela/fs-banner.webp'),
};
/** The symbols by their letter on the server's boards (JGBCDPMS: the seven fruits, lowest paying first, then the basket). */
const SYM: Record<string, Img> = {
  J: require('../../assets/mangomela/sym-jamun.webp'),
  G: require('../../assets/mangomela/sym-guava.webp'),
  B: require('../../assets/mangomela/sym-banana.webp'),
  C: require('../../assets/mangomela/sym-coconut.webp'),
  D: require('../../assets/mangomela/sym-dragonfruit.webp'),
  P: require('../../assets/mangomela/sym-pomegranate.webp'),
  M: require('../../assets/mangomela/sym-mango.webp'),
  S: require('../../assets/mangomela/sym-basket.webp'),
};
const CODES = 'JGBCDPMS';

// ---------- layout (units of a 412-wide machine, scaled to the phone) ----------
const U_W = 412;
const U_H = 754;
const SCENE_H = 164;
const TITLE = { y: 30, h: 86 };
const BUY = { x: 8, y: 118, w: 108, h: 38 };
const METER = { x: 122, y: 118, w: 282, h: 38 };
/** The meter's four windows, from the meter's left edge. */
const SOCKET = { x: 96, step: 46, y: 6, w: 42, h: 26 };
const FRAME = { y: 160, h: 396 };
const BOARD = { x: 24, y: 176, w: 364, h: 364 };
const CELL = 52;
const CAPTION = { x: 16, y: 560, w: 380, h: 28 };
const PANEL_Y = 592;
const SPIN_C = { x: 206, y: 676 };
const BANNER = { x: 26, y: 283, w: 360, h: 150 };

const COLS = 7;
const ROWS = 7;
const DEFAULT_BUY_PRICE = 100;
const TOAST_MS = 2200;
/** What the board shows first: a calm board of the real game (no cluster, one basket). */
const START_BOARD = 'JJJDBBCCCBBDJGGJGSPJBMBMJMCJDBJGPMMGPPGPCPGBPCJPP';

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
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const runAnim = (a: Animated.CompositeAnimation) => new Promise<void>((r) => a.start(() => r()));
const basketsOf = (board: string) => Array.from(board).flatMap((s, i) => (s === 'S' ? [i] : []));

/** One tumble's win, as the strip under the board tells it. */
function captionFor(step: MelaStep, stake: number): Caption {
  const sorted = [...step.clusters].sort((a, b) => b.pay - a.pay);
  const parts = sorted.map((c) => `${c.cells.length} ${FRUIT_LABEL[c.symbol] ?? 'fruits'}`);
  return { symbol: CODES[sorted[0]?.symbol ?? 0], text: `${parts.join(' + ')}${step.mult > 1 ? ` · x${step.mult}` : ''} · ${money(floor2(stake * step.win))}` };
}

type Cell = { id: number; s: string; col: number; row: number; y: Animated.Value; scale: Animated.Value; opacity: Animated.Value };
type Big = { title: string; amount: number; note?: string } | null;
type Banner = { kind: 'intro'; spins: number; bought: boolean } | { kind: 'retrigger'; spins: number } | { kind: 'summary'; total: number; spins: number } | null;
type Caption = { symbol?: string; text: string } | null;
type Pop = { text: string; sub?: string; key: number } | null;

/** One fruit on the board: it only draws again when its picture changes (every move is on the native driver). */
const MelaCell = memo(function MelaCell({ s, col, y, scale, opacity, k }: { s: string; col: number; y: Animated.Value; scale: Animated.Value; opacity: Animated.Value; k: number }) {
  return (
    <Animated.View style={{ position: 'absolute', left: (col * CELL + 1) * k, top: k, width: (CELL - 2) * k, height: (CELL - 2) * k, opacity, transform: [{ translateY: y }, { scale }] }}>
      <Image source={SYM[s] ?? SYM.J!} style={styles.fill} resizeMode="contain" fadeDuration={0} />
    </Animated.View>
  );
});

export default function MangoMelaScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const { coins, refreshWallet } = useGameState();
  const soundOn = useSoundEnabled();

  // ---------- layout ----------
  const headerH = insets.top + 46;
  const availH = H - headerH - insets.bottom;
  const k = Math.min(Math.min(W, 520) / U_W, availH / U_H);
  const gameW = U_W * k;
  const gameH = U_H * k;
  const u = (n: number) => n * k;
  const box = (x: number, y: number, w: number, h: number) => ({ position: 'absolute' as const, left: u(x), top: u(y), width: u(w), height: u(h) });
  const kRef = useRef(k);
  kRef.current = k;
  /** Where a row sits, in pixels from the top of the board (read at the moment of use, so a resize is followed). */
  const rowY = (r: number) => r * CELL * kRef.current;

  const [config, setConfig] = useState<MangoMelaConfig | null>(null);
  const [bet, setBet] = useState<MelaBet>(DEFAULT_MELA_BET);
  const [busy, setBusy] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [autoLeft, setAutoLeft] = useState(0);
  const [shownBalance, setShownBalance] = useState(coins);
  const [winShown, setWinShown] = useState(0);
  const [caption, setCaption] = useState<Caption>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [lit, setLit] = useState<number[]>([]);
  const [splash, setSplash] = useState<number[]>([]);
  const [pop, setPop] = useState<Pop>(null);
  const [meter, setMeter] = useState<{ free: boolean; level: number }>({ free: false, level: 0 });
  const [free, setFree] = useState<{ spin: number; of: number } | null>(null);
  const [banner, setBanner] = useState<Banner>(null);
  const [big, setBig] = useState<Big>(null);
  const [panel, setPanel] = useState<'pays' | 'rules' | 'history' | null>(null);
  const [history, setHistory] = useState<MelaSpinRow[] | null>(null);
  const [betOpen, setBetOpen] = useState(false);
  const [autoOpen, setAutoOpen] = useState(false);
  const [buyOpen, setBuyOpen] = useState(false);

  const cellsRef = useRef<Cell[]>([]);
  if (cellsRef.current.length === 0) {
    cellsRef.current = Array.from({ length: COLS * ROWS }, (_, i) => {
      const col = Math.floor(i / ROWS);
      const row = i % ROWS;
      return { id: i, s: START_BOARD[i], col, row, y: new Animated.Value(row * CELL * k), scale: new Animated.Value(1), opacity: new Animated.Value(1) };
    });
  }
  const [cells, setCells] = useState<Cell[]>(cellsRef.current);
  /** The board on screen, as the server writes it (to put back after a failed spin). */
  const boardRef = useRef(START_BOARD);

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
  const configRef = useRef<MangoMelaConfig | null>(null);
  configRef.current = config;
  const soundsRef = useRef<SoundSet | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runRef = useRef<(buy: boolean) => void>(() => {});
  const splashKey = useRef(0);
  const pressSpin = useRef(new Animated.Value(0)).current;
  const hitGlow = useRef(new Animated.Value(1)).current;
  const splashAnim = useRef(new Animated.Value(0)).current;
  const popAnim = useRef(new Animated.Value(0)).current;
  const lampPop = useRef(new Animated.Value(1)).current;
  const freeTint = useRef(new Animated.Value(0)).current;
  const bannerPop = useRef(new Animated.Value(0)).current;
  const shower = useRef(new Animated.Value(0)).current;
  const hitLoop = useRef<Animated.CompositeAnimation | null>(null);

  const table = useMemo(() => melaBetTable(config), [config]);
  const stake = table.amountOf(bet);
  const buyPrice = config?.buyPrice ?? DEFAULT_BUY_PRICE;
  const buyCost = round2(stake * buyPrice);
  const baseMeter = config?.baseMeter ?? DEFAULT_BASE_METER;
  const freeMeter = config?.freeMeter ?? DEFAULT_FREE_METER;
  const locked = busy || autoLeft > 0;

  // ---------- sounds ----------
  useEffect(() => {
    const set = new SoundSet('mangomela');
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
    fetchMangoMelaConfig()
      .then((c) => mountedRef.current && setConfig(c))
      .catch(() => {});
    return () => {
      mountedRef.current = false;
      if (toastTimer.current) clearTimeout(toastTimer.current);
      if (autoTimer.current) clearTimeout(autoTimer.current);
      hitLoop.current?.stop();
    };
  }, []);

  useEffect(() => {
    if (!busyRef.current) setShownBalance(coins);
  }, [coins]);

  // A bet the server's limits do not allow moves to the nearest one that they do.
  useEffect(() => {
    if (!config) return;
    const fixed = table.fix(bet, 'coin');
    if (fixed.coin !== bet.coin || fixed.level !== bet.level) setBet(fixed);
  }, [config, table, bet]);

  // The board follows the phone's size (a turned phone, a resized window).
  useEffect(() => {
    cellsRef.current.forEach((c) => c.y.setValue(rowY(c.row)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k]);

  const showBoard = useCallback(() => {
    if (mountedRef.current) setCells([...cellsRef.current]);
  }, []);

  // ---------- timing ----------
  /** An animation's length: shorter in turbo, shortest once the player taps to hurry. */
  const timing = useCallback((ms: number) => Math.round(quickRef.current ? ms * 0.35 : turboRef.current ? ms * 0.55 : ms), []);
  const pause = useCallback((ms: number) => wait(quickRef.current ? Math.min(ms, 90) : turboRef.current ? ms * 0.45 : ms), []);

  // ---------- lights ----------
  const lightCells = useCallback(
    (on: number[]) => {
      setLit(on);
      const keep = new Set(on);
      cellsRef.current.forEach((c) => Animated.timing(c.opacity, { toValue: keep.has(c.col * ROWS + c.row) ? 1 : 0.42, duration: timing(160), useNativeDriver: true }).start());
      if (!hitLoop.current) {
        hitGlow.setValue(1);
        hitLoop.current = Animated.loop(
          Animated.sequence([
            Animated.timing(hitGlow, { toValue: 0.5, duration: 380, useNativeDriver: true }),
            Animated.timing(hitGlow, { toValue: 1, duration: 380, useNativeDriver: true }),
          ])
        );
        hitLoop.current.start();
      }
    },
    [hitGlow, timing]
  );
  const clearLights = useCallback(
    (restore = true) => {
      setLit([]);
      hitLoop.current?.stop();
      hitLoop.current = null;
      if (restore) cellsRef.current.forEach((c) => Animated.timing(c.opacity, { toValue: 1, duration: timing(140), useNativeDriver: true }).start());
    },
    [timing]
  );
  const showPop = useCallback(
    (text: string, sub?: string) => {
      setPop({ text, sub, key: Date.now() });
      popAnim.setValue(0);
      Animated.timing(popAnim, { toValue: 1, duration: timing(1100), useNativeDriver: true }).start();
    },
    [popAnim, timing]
  );
  const moveMeter = useCallback(
    (free: boolean, level: number) => {
      setMeter({ free, level });
      lampPop.setValue(0);
      Animated.spring(lampPop, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }).start();
    },
    [lampPop]
  );
  const popBanner = useCallback(
    (b: Banner) => {
      setBanner(b);
      bannerPop.setValue(0);
      Animated.spring(bannerPop, { toValue: 1, friction: 6, tension: 120, useNativeDriver: true }).start();
    },
    [bannerPop]
  );

  const countUp = useCallback(
    async (from: number, to: number) => {
      if (to <= from) {
        setWinShown(to);
        return;
      }
      const quick = quickRef.current || turboRef.current;
      const steps = quick ? 5 : 12;
      for (let i = 1; i <= steps && mountedRef.current; i++) {
        setWinShown(round2(from + ((to - from) * i) / steps));
        if (i % 3 === 0) play('tick');
        await wait(quick ? 28 : 40);
      }
      setWinShown(to);
    },
    [play]
  );

  // ---------- the board ----------
  /** The fruits on the board fall out of the crate. */
  const dropOut = useCallback(async () => {
    const out = (BOARD.h + CELL) * kRef.current;
    await runAnim(
      Animated.parallel(
        cellsRef.current.map((c) =>
          Animated.timing(c.y, { toValue: rowY(c.row) + out, duration: timing(250), delay: timing(c.col * 30), easing: Easing.in(Easing.quad), useNativeDriver: true })
        )
      )
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timing]);

  /** A new board drops in from above, column by column. */
  const dropIn = useCallback(
    async (board: string) => {
      const above = (BOARD.h + 8) * kRef.current;
      cellsRef.current.forEach((c) => {
        c.s = board[c.col * ROWS + c.row] ?? 'J';
        c.y.setValue(rowY(c.row) - above);
        c.scale.setValue(1);
        c.opacity.setValue(1);
      });
      boardRef.current = board;
      showBoard();
      await frame();
      await frame();
      await runAnim(
        Animated.parallel(
          cellsRef.current.map((c) =>
            Animated.timing(c.y, { toValue: rowY(c.row), duration: timing(380), delay: timing(c.col * 50 + (ROWS - 1 - c.row) * 20), easing: Easing.out(Easing.back(1.15)), useNativeDriver: true })
          )
        )
      );
      play(board.includes('S') ? 'reveal' : 'land');
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [play, showBoard, timing]
  );

  /** One tumble: the clusters burst into juice, the fruits above fall and new ones drop into the gaps (`next` is the board after). */
  const tumble = useCallback(
    async (step: MelaStep, next: string) => {
      const burst = new Set(step.clusters.flatMap((c) => c.cells));
      const cellsNow = cellsRef.current;
      const bursting = cellsNow.filter((c) => burst.has(c.col * ROWS + c.row));
      // 1. the winners swell and burst; the juice splashes where they were
      const key = ++splashKey.current;
      setSplash([...burst]);
      splashAnim.setValue(0);
      play('step');
      Animated.timing(splashAnim, { toValue: 1, duration: timing(560), delay: timing(100), easing: Easing.out(Easing.quad), useNativeDriver: true }).start(() => {
        if (mountedRef.current && splashKey.current === key) setSplash([]);
      });
      await runAnim(
        Animated.parallel(
          bursting.map((c) =>
            Animated.sequence([
              Animated.timing(c.scale, { toValue: 1.28, duration: timing(130), useNativeDriver: true }),
              Animated.parallel([
                Animated.timing(c.scale, { toValue: 0.15, duration: timing(190), useNativeDriver: true }),
                Animated.timing(c.opacity, { toValue: 0, duration: timing(190), useNativeDriver: true }),
              ]),
            ])
          )
        )
      );
      // 2. in every column the fruits left fall to the bottom, and the burst ones come back from above as the new fruits
      let basketIn = false;
      for (let col = 0; col < COLS; col++) {
        const mine = cellsNow.filter((c) => c.col === col);
        const kept = mine.filter((c) => !burst.has(col * ROWS + c.row)).sort((a, b) => a.row - b.row);
        const gone = mine.filter((c) => burst.has(col * ROWS + c.row));
        const start = ROWS - kept.length;
        kept.forEach((c, i) => {
          c.row = start + i;
          c.s = next[col * ROWS + c.row] ?? c.s;
        });
        gone.forEach((c, r) => {
          c.row = r;
          c.s = next[col * ROWS + r] ?? 'J';
          if (c.s === 'S') basketIn = true;
          c.y.setValue(rowY(r) - start * CELL * kRef.current - 8 * kRef.current);
          c.scale.setValue(1);
          c.opacity.setValue(1);
        });
      }
      boardRef.current = next;
      showBoard();
      await frame();
      await frame();
      await runAnim(
        Animated.parallel(
          cellsNow.map((c) =>
            Animated.parallel([
              Animated.timing(c.y, { toValue: rowY(c.row), duration: timing(330), delay: timing(c.col * 30), easing: Easing.out(Easing.back(1.1)), useNativeDriver: true }),
              Animated.timing(c.opacity, { toValue: 1, duration: timing(150), useNativeDriver: true }),
            ])
          )
        )
      );
      play(basketIn ? 'reveal' : 'land');
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [play, showBoard, splashAnim, timing]
  );

  /**
   * Plays one round on the board (the paid spin, or one free spin): the board drops in, then every winning tumble lights its
   * clusters, pays at the meter's step and tumbles. `addWin` adds a tumble's win (in bets) and returns the spin's rupees so far.
   */
  const playRound = useCallback(
    async (round: MelaRound, isFree: boolean, stakeNow: number, addWin: (bets: number) => [number, number]) => {
      await dropIn(round.start);
      if (!mountedRef.current) return;
      const fm = configRef.current?.freeMeter ?? DEFAULT_FREE_METER;
      const bm = configRef.current?.baseMeter ?? DEFAULT_BASE_METER;
      for (let i = 0; i < round.steps.length && mountedRef.current; i++) {
        const step = round.steps[i];
        const next = i + 1 < round.steps.length ? round.steps[i + 1].board : round.final;
        // the meter's step for this tumble (the server's figure decides; the lamp follows it)
        const level = isFree ? Math.max(0, fm.indexOf(step.mult)) : Math.max(0, bm.indexOf(step.mult));
        moveMeter(isFree, level);
        lightCells(step.clusters.flatMap((c) => c.cells));
        play('win');
        setCaption(captionFor(step, stakeNow));
        const [from, to] = addWin(step.win);
        showPop(`+${money(round2(to - from))}`, step.mult > 1 ? `MELA METER x${step.mult}` : undefined);
        await countUp(from, to);
        await pause(560);
        if (!mountedRef.current) return;
        clearLights(false);
        await tumble(step, next);
        // the meter moves up for the next tumble (in the free spins it stays up until they end)
        const after = isFree ? Math.min(level + 1, fm.length - 1) : Math.min(i + 1, bm.length - 1);
        if (after !== level) moveMeter(isFree, after);
      }
      setCaption(null);
    },
    [clearLights, countUp, dropIn, lightCells, moveMeter, pause, play, showPop, tumble]
  );

  /** One spin or one bought set of free spins, from the press to the last free spin. */
  const run = useCallback(
    async (buy: boolean) => {
      const cfg = configRef.current;
      if (busyRef.current) return;
      if (!cfg) {
        showToast('Loading the game…');
        fetchMangoMelaConfig()
          .then((c) => mountedRef.current && setConfig(c))
          .catch(() => {});
        return;
      }
      const b = betRef.current;
      const stakeNow = round2(b.coin * b.level * cfg.coins);
      const cost = buy ? round2(stakeNow * cfg.buyPrice) : stakeNow;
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
      setCaption(null);
      setWinShown(0);
      moveMeter(false, 0);
      setShownBalance((v) => round2(v - cost));
      play('start');
      const previous = boardRef.current;
      const request = spinMangoMela(b.coin, b.level, buy);
      request.catch(() => {});
      await dropOut();

      let outcome: MelaOutcome;
      let paid = 0;
      try {
        const res = await request;
        outcome = res.outcome;
        paid = Number(res.spin.payout);
      } catch (err) {
        setShownBalance((v) => round2(v + cost));
        setAutoLeft(0);
        showToast(errorMessage(err));
        await dropIn(previous);
        busyRef.current = false;
        if (mountedRef.current) setBusy(false);
        return;
      }
      if (!mountedRef.current) return;
      // what the spin has won so far, in bets, and in rupees as it will be paid (rounded down, at most the payout)
      let bets = 0;
      const rupees = () => Math.min(paid, floor2(stakeNow * Math.min(bets, outcome.totalWin)));
      const addWin = (w: number): [number, number] => {
        const from = rupees();
        bets = add4(bets, w);
        return [from, rupees()];
      };

      // the paid spin, and the baskets that start the free spins
      if (outcome.base) {
        await playRound(outcome.base, false, stakeNow, addWin);
        if (!mountedRef.current) return;
        if (outcome.base.scatters >= cfg.scattersToTrigger && outcome.free.length > 0) {
          lightCells(basketsOf(outcome.base.final));
          play('special');
          setCaption({ symbol: 'S', text: `${outcome.base.scatters} BASKETS · ${outcome.base.awarded} FREE SPINS` });
          await pause(1500);
          clearLights();
          setCaption(null);
        }
      }

      // the free spins
      if (outcome.free.length > 0) {
        let of = buy ? cfg.buyFreeSpins : outcome.base?.awarded ?? cfg.buyFreeSpins;
        popBanner({ kind: 'intro', spins: of, bought: buy });
        await wait(quickRef.current ? 500 : turboRef.current ? 1400 : 2600);
        setBanner(null);
        setFree({ spin: 0, of });
        moveMeter(true, 0);
        Animated.timing(freeTint, { toValue: 1, duration: 600, useNativeDriver: true }).start();
        const before = rupees();
        for (let i = 0; i < outcome.free.length && mountedRef.current; i++) {
          const round = outcome.free[i];
          setFree({ spin: i + 1, of });
          clearLights();
          play('start');
          await dropOut();
          if (!mountedRef.current) return;
          moveMeter(true, round.meterStart);
          await playRound(round, true, stakeNow, addWin);
          if (!mountedRef.current) return;
          if (round.scatters >= cfg.scattersToTrigger) {
            lightCells(basketsOf(round.final));
            play('special');
            if (round.awarded > 0) {
              of += round.awarded;
              setFree({ spin: i + 1, of });
              popBanner({ kind: 'retrigger', spins: round.awarded });
              await wait(quickRef.current ? 400 : turboRef.current ? 900 : 1600);
              setBanner(null);
            } else await pause(700);
            clearLights();
          }
          await pause(round.win > 0 ? 380 : 220);
        }
        if (!mountedRef.current) return;
        clearLights();
        popBanner({ kind: 'summary', total: round2(rupees() - before), spins: outcome.free.length });
        play('cashout');
        await wait(quickRef.current ? 1100 : turboRef.current ? 1600 : 2800);
        setBanner(null);
        setFree(null);
        moveMeter(false, 0);
        Animated.timing(freeTint, { toValue: 0, duration: 600, useNativeDriver: true }).start();
      }

      // the whole spin is paid at once (rounded down, at most the game's limit), then a big win gets its banner
      setWinShown(paid > 0 ? paid : 0);
      const full = floor2(stakeNow * outcome.totalWin);
      const capNote = outcome.capped ? `Max win ${(cfg.maxWinStakes ?? 5000).toLocaleString('en-IN')}× reached` : paid > 0 && paid < full ? `Max win per spin: ${winLimit(paid)}` : undefined;
      if (capNote && paid < stakeNow * 10) showToast(capNote);
      setShownBalance((v) => round2(v + paid));
      refreshWallet().catch(() => {});
      setHistory(null);
      // bought free spins are celebrated only when they returned more than they cost
      if (paid >= stakeNow * 10 && (!buy || paid > cost)) {
        clearLights();
        setBig({ title: paid >= stakeNow * 100 ? 'SUPER WIN' : paid >= stakeNow * 30 ? 'MEGA WIN' : 'BIG WIN', amount: paid, note: capNote });
        shower.setValue(0);
        Animated.timing(shower, { toValue: 1, duration: 2800, easing: Easing.linear, useNativeDriver: true }).start();
        play('bigwin');
        await wait(quickRef.current ? 700 : 2800);
        if (mountedRef.current) setBig(null);
      } else if (paid <= 0) {
        await pause(150);
      }
      busyRef.current = false;
      if (!mountedRef.current) return;
      setBusy(false);
      quickRef.current = false;

      if (autoRef.current > 0) {
        const left = autoRef.current - 1;
        setAutoLeft(left);
        if (left > 0) autoTimer.current = setTimeout(() => mountedRef.current && runRef.current(false), turboRef.current ? 250 : 700);
      }
    },
    [clearLights, dropIn, dropOut, freeTint, lightCells, moveMeter, pause, play, playRound, popBanner, refreshWallet, shower, showToast]
  );
  runRef.current = run;

  const onSpin = () => {
    if (autoLeft > 0 && !busy) {
      setAutoLeft(0);
      return;
    }
    if (busy) {
      // a second press while it plays: hurry up (and stop the auto spins)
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
      fetchMangoMelaHistory(30)
        .then((h) => mountedRef.current && setHistory(h))
        .catch(() => mountedRef.current && setHistory([]));
    }
  };

  // ---------- the meter's four windows ----------
  const steps = meter.free ? freeMeter : baseMeter;
  const first = meter.free ? Math.max(0, Math.min(meter.level - 1, steps.length - 4)) : 0;
  const shownSteps = steps.slice(first, first + 4);
  const litAt = Math.min(meter.level - first, shownSteps.length - 1);
  // the machine sits under the header; on a tall phone the deck's wood carries on down to the bottom of the screen
  const gameTop = headerH;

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

      <LinearGradient colors={['#4B2008', '#1C0902']} style={{ position: 'absolute', left: (W - gameW) / 2, width: gameW, top: gameTop + gameH - 1, bottom: 0 }} pointerEvents="none" />
      <View style={{ position: 'absolute', top: gameTop, left: 0, right: 0, alignItems: 'center' }}>
        <View style={{ width: gameW, height: gameH }}>
          {/* the fair at dusk (at night in the free spins) */}
          <View style={[box(0, 0, U_W, SCENE_H), { overflow: 'hidden' }]} pointerEvents="none">
            <Image source={A.scene} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
            <Animated.Image source={A.sceneFree} style={[styles.fill, { opacity: freeTint }]} resizeMode="stretch" fadeDuration={0} />
          </View>
          <Pic source={A.title} style={box(0, TITLE.y, U_W, TITLE.h)} />

          {/* BUY FREE SPINS (the free spins' counter while they play) */}
          {free ? (
            <View style={box(BUY.x, BUY.y, BUY.w, BUY.h)} pointerEvents="none">
              <Image source={A.plaque} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
              <View style={[StyleSheet.absoluteFill, styles.center]}>
                <Text style={[styles.plaqueSmall, { fontSize: u(9.5) }]}>FREE SPINS</Text>
                <Text style={[styles.plaqueBig, { fontSize: u(14) }]} testID="mm-free">
                  {Math.max(1, free.spin)} / {free.of}
                </Text>
              </View>
            </View>
          ) : (
            <Pressable
              onPress={withTapSound(() => !locked && setBuyOpen(true))}
              style={[box(BUY.x, BUY.y, BUY.w, BUY.h), locked && { opacity: 0.55 }]}
              accessibilityRole="button"
              accessibilityLabel="Buy free spins"
              testID="mm-buy"
            >
              <Image source={A.buy} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
            </Pressable>
          )}

          {/* the Mela Meter */}
          <Pic source={A.meter} style={box(METER.x, METER.y, METER.w, METER.h)} />
          {litAt >= 0 ? (
            <Animated.Image
              source={A.lamp}
              style={[box(METER.x + SOCKET.x + SOCKET.step * litAt - 4, METER.y + SOCKET.y - 4, SOCKET.w + 8, SOCKET.h + 8), { transform: [{ scale: lampPop.interpolate({ inputRange: [0, 1], outputRange: [1.4, 1] }) }] }]}
              resizeMode="stretch"
              fadeDuration={0}
            />
          ) : null}
          {shownSteps.map((m, i) => (
            <View key={i} style={[box(METER.x + SOCKET.x + SOCKET.step * i, METER.y + SOCKET.y, SOCKET.w, SOCKET.h), styles.center]} pointerEvents="none">
              <Text style={[styles.meterText, i === litAt && styles.meterTextOn, { fontSize: u(m >= 10 ? 13 : 14.5) }]} testID={i === litAt ? 'mm-meter' : undefined}>
                x{m}
              </Text>
            </View>
          ))}

          {/* the board */}
          <Pic source={A.board} style={box(BOARD.x, BOARD.y, BOARD.w, BOARD.h)} />
          <View style={[box(BOARD.x, BOARD.y, BOARD.w, BOARD.h), { overflow: 'hidden' }]} pointerEvents="none" testID="mm-board">
            {lit.length ? (
              <Animated.View style={[styles.fill, { opacity: hitGlow }]}>
                {lit.map((i) => (
                  <Image key={i} source={A.hit} style={{ position: 'absolute', left: u(Math.floor(i / ROWS) * CELL - 4), top: u((i % ROWS) * CELL - 4), width: u(CELL + 8), height: u(CELL + 8) }} fadeDuration={0} />
                ))}
              </Animated.View>
            ) : null}
            {cells.map((c) => (
              <MelaCell key={c.id} s={c.s} col={c.col} y={c.y} scale={c.scale} opacity={c.opacity} k={k} />
            ))}
            {splash.length ? (
              <Animated.View
                style={[styles.fill, { opacity: splashAnim.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }) }]}
              >
                {splash.map((i) => (
                  <Animated.Image
                    key={i}
                    source={A.splash}
                    style={{
                      position: 'absolute',
                      left: u(Math.floor(i / ROWS) * CELL - 6),
                      top: u((i % ROWS) * CELL - 6),
                      width: u(CELL + 12),
                      height: u(CELL + 12),
                      transform: [{ scale: splashAnim.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1.25] }) }],
                    }}
                    fadeDuration={0}
                  />
                ))}
              </Animated.View>
            ) : null}
          </View>
          <Pic source={A.frame} style={box(0, FRAME.y, U_W, FRAME.h)} />

          {/* a tumble's win, rising over the board */}
          {pop ? (
            <Animated.View
              key={pop.key}
              pointerEvents="none"
              style={[
                box(BOARD.x, BOARD.y + BOARD.h / 2 - 40, BOARD.w, 80),
                styles.center,
                {
                  opacity: popAnim.interpolate({ inputRange: [0, 0.12, 0.75, 1], outputRange: [0, 1, 1, 0] }),
                  transform: [{ translateY: popAnim.interpolate({ inputRange: [0, 1], outputRange: [u(12), u(-26)] }) }, { scale: popAnim.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0.6, 1.06, 1] }) }],
                },
              ]}
            >
              <Text style={[styles.popText, { fontSize: u(36) }]} testID="mm-pop">
                {pop.text}
              </Text>
              {pop.sub ? <Text style={[styles.popSub, { fontSize: u(13) }]}>{pop.sub}</Text> : null}
            </Animated.View>
          ) : null}

          {/* the strip under the board: what a tumble paid, or how the game is played */}
          <View style={[box(CAPTION.x, CAPTION.y, CAPTION.w, CAPTION.h), styles.caption, { borderRadius: u(14), gap: u(6) }]} pointerEvents="none">
            {caption?.symbol && SYM[caption.symbol] ? <Image source={SYM[caption.symbol]!} style={{ width: u(22), height: u(22) }} resizeMode="contain" fadeDuration={0} /> : null}
            <Text style={[styles.captionText, !caption && styles.captionHint, { fontSize: u(12) }]} numberOfLines={1} testID="mm-caption">
              {caption ? caption.text : free ? `FREE SPINS · the meter stays up` : '5 or more touching fruits win · they tumble'}
            </Text>
          </View>

          {/* the control deck */}
          <Pic source={A.panel} style={box(0, PANEL_Y, U_W, 162)} />
          <View style={[box(96, PANEL_Y + 16, 220, 28), styles.plate]} pointerEvents="none">
            <Text style={[styles.winLabel, { fontSize: u(14) }]}>WIN</Text>
            <Text style={[styles.winValue, { fontSize: u(16) }]} testID="mm-win">
              {money(winShown)}
            </Text>
          </View>
          <View style={[box(106, PANEL_Y + 130, 200, 26), styles.plate]} pointerEvents="none">
            <Text style={[styles.balLabel, { fontSize: u(13) }]}>Balance</Text>
            <Text style={[styles.balValue, { fontSize: u(14.5) }]} testID="mm-balance">
              {money(shownBalance)}
            </Text>
          </View>

          <RoundButton style={box(SPIN_C.x - 162 - 27, SPIN_C.y - 27, 54, 54)} img={A.btn} icon="information-variant" size={u(26)} onPress={() => openPanel('pays')} label="Paytable" />
          <RoundButton style={[box(SPIN_C.x - 94 - 27, SPIN_C.y - 27, 54, 54), locked && { opacity: 0.6 }]} img={A.btn} icon="layers" size={u(25)} onPress={() => !locked && setBetOpen(true)} label="Bet" />
          <Text style={[box(SPIN_C.x - 94 - 50, SPIN_C.y + 28, 100, 18), styles.btnLabel, { fontSize: u(11.5) }]} pointerEvents="none" testID="mm-bet">
            Bet {money(stake).replace('.00', '')}
          </Text>

          <Pressable
            onPress={onSpin}
            onPressIn={() => Animated.timing(pressSpin, { toValue: 1, duration: 60, useNativeDriver: true }).start()}
            onPressOut={() => Animated.timing(pressSpin, { toValue: 0, duration: 120, useNativeDriver: true }).start()}
            style={box(SPIN_C.x - 50, SPIN_C.y - 50, 100, 100)}
            accessibilityRole="button"
            accessibilityLabel={busy ? 'Hurry' : autoLeft > 0 ? 'Stop auto spin' : 'Spin'}
            testID="mm-spin"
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

          {/* the free spins' banners */}
          {banner ? (
            <Animated.View
              style={[box(BANNER.x, BANNER.y, BANNER.w, BANNER.h), { opacity: bannerPop, transform: [{ scale: bannerPop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }]}
              pointerEvents="none"
              testID="mm-banner"
            >
              <Image source={A.banner} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
              <View style={{ position: 'absolute', left: u(30), right: u(30), top: u(66), bottom: u(8), alignItems: 'center', justifyContent: 'center' }}>
                {banner.kind === 'summary' ? (
                  <>
                    <Text style={[styles.bannerSmall, { fontSize: u(12) }]}>TOTAL WIN</Text>
                    <Text style={[styles.bannerBig, { fontSize: u(30) }]} testID="mm-banner-total">
                      {money(banner.total)}
                    </Text>
                    <Text style={[styles.bannerSmall, { fontSize: u(11) }]}>in {banner.spins} free spins</Text>
                  </>
                ) : banner.kind === 'retrigger' ? (
                  <>
                    <Text style={[styles.bannerBig, { fontSize: u(36) }]}>+{banner.spins}</Text>
                    <Text style={[styles.bannerSmall, { fontSize: u(12) }]}>MORE FREE SPINS</Text>
                  </>
                ) : (
                  <>
                    <Text style={[styles.bannerBig, { fontSize: u(34) }]}>{banner.spins}</Text>
                    <Text style={[styles.bannerSmall, { fontSize: u(11.5) }]}>{banner.bought ? 'BOUGHT · ' : ''}the meter climbs to x{freeMeter[freeMeter.length - 1]}</Text>
                  </>
                )}
              </View>
            </Animated.View>
          ) : null}

          {big ? (
            <View style={[box(0, 200, U_W, 400), styles.center]} pointerEvents="none">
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

      <MelaBetSheet
        visible={betOpen}
        config={config}
        bet={bet}
        onConfirm={(b) => {
          setBet(b);
          setBetOpen(false);
        }}
        onClose={() => setBetOpen(false)}
      />
      <AutoSheet visible={autoOpen} onStart={startAuto} onClose={() => setAutoOpen(false)} />

      {/* buy free spins */}
      <Modal visible={buyOpen} transparent animationType="fade" onRequestClose={() => setBuyOpen(false)} supportedOrientations={['portrait', 'landscape']}>
        <TapPressable silent style={styles.scrim} onPress={() => setBuyOpen(false)}>
          <TapPressable silent style={[styles.card, { width: Math.min(W - 40, 360) }]} onPress={() => {}}>
            <View style={styles.cardHead}>
              <Text style={styles.cardTitle}>BUY FREE SPINS</Text>
              <TapPressable silent onPress={withPopupSound(() => setBuyOpen(false))} hitSlop={10} accessibilityLabel="Close">
                <MaterialCommunityIcons name="close" size={22} color={GOLD} />
              </TapPressable>
            </View>
            <Text style={styles.cardText}>
              Start {config?.buyFreeSpins ?? 10} free spins at once. In them the Mela Meter climbs one step with every winning tumble, up to x{freeMeter[freeMeter.length - 1]}, and stays up; 3 or more baskets add {config?.retriggerSpins ?? 5} more.
            </Text>
            <View style={styles.costRow}>
              <Text style={styles.costLabel}>Price</Text>
              <Text style={styles.costValue}>
                {money(buyCost)} <Text style={styles.costSub}>({buyPrice}× your {money(stake)} bet)</Text>
              </Text>
            </View>
            <Text style={styles.cardNote}>Bought free spins return {config ? `${config.buyRtpPercent}%` : 'about 89.8%'} of their price over time.</Text>
            <TapPressable
              onPress={() => {
                setBuyOpen(false);
                if (buyCost > shownBalance) showToast('Not enough balance');
                else run(true);
              }}
              style={[styles.confirm, buyCost > shownBalance && { opacity: 0.5 }]}
              accessibilityLabel="Buy the free spins"
              testID="mm-buy-confirm"
            >
              <Text style={styles.confirmText}>BUY · {money(buyCost)}</Text>
            </TapPressable>
          </TapPressable>
        </TapPressable>
      </Modal>

      <MelaInfoSheet
        visible={panel !== null}
        tab={panel ?? 'pays'}
        onTab={openPanel}
        config={config}
        bet={stake}
        history={history}
        soundOn={soundOn}
        onSound={setSoundEnabled}
        onClose={() => setPanel(null)}
        images={SYM}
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
        <MaterialCommunityIcons name={icon} size={size} color={dark ? '#3A1400' : '#FFF4CC'} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#1A0410' },
  bg: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  center: { alignItems: 'center', justifyContent: 'center' },
  header: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 8, zIndex: 3, backgroundColor: 'rgba(40,6,18,0.86)', borderBottomWidth: 1, borderBottomColor: 'rgba(255,200,58,0.3)' },
  headBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(70,12,30,0.9)', borderWidth: 1, borderColor: 'rgba(255,200,58,0.55)' },
  deposit: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: 'rgba(96,22,24,0.9)', borderWidth: 1.2, borderColor: 'rgba(255,200,58,0.7)' },
  depositText: { color: GOLD, fontWeight: '800', fontSize: 13 },
  plaqueSmall: { color: '#FFF6D8', fontWeight: '900', letterSpacing: 1, textShadowColor: '#0A2A00', textShadowRadius: 3 },
  plaqueBig: { color: '#FFFFFF', fontWeight: '900', textShadowColor: '#0A2A00', textShadowRadius: 4, marginTop: -1 },
  meterText: { color: '#FFD870', fontWeight: '900', textShadowColor: '#000', textShadowRadius: 3 },
  meterTextOn: { color: '#3A1000', textShadowColor: 'rgba(255,240,180,0.8)', textShadowRadius: 2 },
  plate: { position: 'absolute', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  winLabel: { color: GOLD, fontWeight: '900', letterSpacing: 1.5, textShadowColor: '#000', textShadowRadius: 4 },
  winValue: { color: '#FFFFFF', fontWeight: '900', textShadowColor: '#000', textShadowRadius: 4 },
  balLabel: { color: 'rgba(255,214,120,0.9)', fontWeight: '800', fontStyle: 'italic' },
  balValue: { color: '#FFFFFF', fontWeight: '800' },
  btnLabel: { color: '#FFF3DC', fontWeight: '800', textAlign: 'center', textShadowColor: '#000', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
  autoCount: { color: '#FFF3B0', fontWeight: '900', textShadowColor: '#000', textShadowRadius: 6 },
  popText: { color: '#FFE27A', fontWeight: '900', textShadowColor: '#3A0A00', textShadowRadius: 8, textShadowOffset: { width: 0, height: 2 } },
  popSub: { color: '#FFFFFF', fontWeight: '900', letterSpacing: 1, textShadowColor: '#000', textShadowRadius: 5 },
  caption: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, backgroundColor: 'rgba(30,4,14,0.92)', borderWidth: 1, borderColor: 'rgba(255,200,58,0.75)' },
  captionText: { color: '#FFF3DC', fontWeight: '800', flexShrink: 1 },
  captionHint: { color: 'rgba(255,230,180,0.72)', fontWeight: '700' },
  bannerBig: { color: '#FFE27A', fontWeight: '900', textShadowColor: '#000', textShadowRadius: 8, textShadowOffset: { width: 0, height: 2 } },
  bannerSmall: { color: '#FFF3DC', fontWeight: '800', letterSpacing: 1, textAlign: 'center', textShadowColor: '#000', textShadowRadius: 4 },
  bigBack: { position: 'absolute', backgroundColor: 'rgba(30,4,10,0.76)', shadowColor: '#000', shadowOpacity: 0.9, shadowRadius: 30, shadowOffset: { width: 0, height: 0 } },
  bigTitle: { color: GOLD, fontWeight: '900', letterSpacing: 4, textShadowColor: '#5A2A00', textShadowRadius: 10 },
  bigAmount: { color: '#FFFFFF', fontWeight: '900', textShadowColor: '#000', textShadowRadius: 8 },
  bigNote: { color: 'rgba(255,243,220,0.85)', fontWeight: '800', letterSpacing: 0.5, textShadowColor: '#000', textShadowRadius: 6 },
  toast: { position: 'absolute', alignSelf: 'center', top: '46%', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.86)', borderWidth: 1, borderColor: 'rgba(255,200,58,0.6)', maxWidth: '86%', zIndex: 5 },
  toastText: { color: INK, fontSize: 14, fontWeight: '800', textAlign: 'center' },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.74)', alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: 18, backgroundColor: '#2A0614', borderWidth: 1.5, borderColor: 'rgba(255,200,58,0.75)', padding: 16 },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  cardTitle: { color: GOLD, fontWeight: '900', fontSize: 16, letterSpacing: 2 },
  cardText: { color: 'rgba(255,243,220,0.9)', fontSize: 13.5, lineHeight: 20, fontWeight: '600' },
  cardNote: { color: 'rgba(255,243,220,0.6)', fontSize: 11.5, lineHeight: 16, fontWeight: '600', marginTop: 10 },
  costRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, padding: 12, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.32)', borderWidth: 1, borderColor: 'rgba(255,200,58,0.3)' },
  costLabel: { color: 'rgba(255,243,220,0.7)', fontWeight: '800', fontSize: 13 },
  costValue: { color: '#FFFFFF', fontWeight: '900', fontSize: 17 },
  costSub: { color: 'rgba(255,243,220,0.6)', fontWeight: '700', fontSize: 11 },
  confirm: { marginTop: 14, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#C2185B', borderWidth: 2, borderColor: '#FFE9A8' },
  confirmText: { color: '#FFF6E0', fontWeight: '900', fontSize: 16, letterSpacing: 1.5 },
});
