import { useNavigation } from '@react-navigation/native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, ImageSourcePropType, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../components/AppText';
import { ApiClientError } from '../api/client';
import { BullOutcome, BullSpinRow, BullWheelConfig, fetchBullWheelConfig, fetchBullWheelHistory, spinBullWheel } from '../api/backend';
import { useGameState } from '../state/GameStateContext';
import { PlayOptions, SoundSet, setSoundEnabled, useSoundEnabled } from '../sound/engine';
import type { SoundEvent } from '../sound/types';
import { withTapSound } from '../sound/ui';
import GarudaReel, { Img, ReelHandle } from './garuda/GarudaReel';
import { Bet, BullBetSheet, BullInfoSheet, LABEL, ORANGE, betTable } from './bullwheel/BullSheets';
import PowerWheel, { PowerWheelHandle } from './bullwheel/PowerWheel';
import { CoinShower } from './turbo/TurboFx';
import { AutoSheet, GOLD, INK, money } from './turbo/TurboSheets';
import { winLimit } from '../utils/limits';

/*
 * The power-wheel slot (working name in bullwheel/name.ts): a steel bull in a wasteland at dusk, five reels of one row. 3, 4 or
 * 5 of a symbol anywhere in the row win. Every symbol may land with a power cell (the glowing blue frame); 3, 4 or 5 of them on
 * the winning symbols fill the meter and spin the power wheel of level 1, 2 or 3, which multiplies the win, and a LEVEL UP slice
 * spins the next level's wheel. The bet is Bet Size x Bet Level x Base Bet (bullwheel/BullSheets.tsx). The odds are in the
 * backend (bullWheelEngine.ts); the pictures come from scripts/art/bullwheel and the reels, numbers and lights are live.
 */

const A = {
  bg: require('../../assets/bullwheel/bg.webp'),
  scene: require('../../assets/bullwheel/scene.webp'),
  title: require('../../assets/bullwheel/title.webp'),
  meter: require('../../assets/bullwheel/meter.webp'),
  cellLit: require('../../assets/bullwheel/cell-lit.webp'),
  frame: require('../../assets/bullwheel/frame.webp'),
  reelsBg: require('../../assets/bullwheel/reels-bg.webp'),
  strip: require('../../assets/bullwheel/strip.webp'),
  panel: require('../../assets/bullwheel/panel.webp'),
  spin: require('../../assets/bullwheel/spin.webp'),
  spinLit: require('../../assets/bullwheel/spin-lit.webp'),
  btn: require('../../assets/bullwheel/btn.webp'),
  btnOn: require('../../assets/bullwheel/btn-on.webp'),
  levelUp: require('../../assets/bullwheel/levelup.webp'),
};
/** Each symbol plain and with its power cell (`<symbol>_P`). */
const IMAGES: Record<string, Img> = {
  BULL: require('../../assets/bullwheel/sym-bull.webp'),
  BULL_P: require('../../assets/bullwheel/sym-bull-p.webp'),
  ENGINE: require('../../assets/bullwheel/sym-engine.webp'),
  ENGINE_P: require('../../assets/bullwheel/sym-engine-p.webp'),
  FUEL: require('../../assets/bullwheel/sym-fuel.webp'),
  FUEL_P: require('../../assets/bullwheel/sym-fuel-p.webp'),
  HELMET: require('../../assets/bullwheel/sym-helmet.webp'),
  HELMET_P: require('../../assets/bullwheel/sym-helmet-p.webp'),
  TIRE: require('../../assets/bullwheel/sym-tire.webp'),
  TIRE_P: require('../../assets/bullwheel/sym-tire-p.webp'),
  WRENCH: require('../../assets/bullwheel/sym-wrench.webp'),
  WRENCH_P: require('../../assets/bullwheel/sym-wrench-p.webp'),
  PLUG: require('../../assets/bullwheel/sym-plug.webp'),
  PLUG_P: require('../../assets/bullwheel/sym-plug-p.webp'),
  BOLT: require('../../assets/bullwheel/sym-bolt.webp'),
  BOLT_P: require('../../assets/bullwheel/sym-bolt-p.webp'),
};

// ---------- layout (units of a 412-wide machine, scaled to the phone) ----------
const U_W = 412;
const U_H = 730;
const SCENE_H = 300;
const METER = { x: 26, y: 252, w: 360, h: 50 };
/** The meter's cells (56 x 22) and the bar under them where the levels are written. */
const cellX = (i: number) => METER.x + 20 + 66 * i;
const CELL_Y = METER.y + 6;
const LABEL_Y = METER.y + 32;
const TITLE_Y = 300;
const FRAME_Y = 340;
const REELS = { x: 16, y: 352, w: 380, h: 168 };
const CELL_W = 76;
const ROW_H = 88;
/** How much of the symbols above and below the row shows (in the frame's shade). */
const PEEK = 40;
const STRIP_Y = 534;
const PANEL_Y = 568;
const SPIN_C = { x: 206, y: 650 };
/** The power wheel over the scene (it stops short of the meter). */
const WHEEL = { cx: 206, cy: 128, size: 246 };
const LEVEL_COLOURS = ['#FFB070', '#8FD4FF', '#FF8A70'];

const REEL_COUNT = 5;
const TOAST_MS = 2200;
/** Spinning speed in rows a second (normal, turbo). */
const SYMBOL_SPEED = { normal: 12, fast: 17 };
/** What the reels show first (the row above, the row that pays, the row below): a real stop of the real reels, no win. */
const START_STOPS = [15, 6, 0, 9, 11];
const START_COLS: string[][] = [
  ['PLUG', 'HELMET', 'TIRE'],
  ['BOLT', 'ENGINE', 'PLUG'],
  ['TIRE', 'BULL', 'PLUG'],
  ['PLUG', 'FUEL', 'BOLT'],
  ['PLUG', 'TIRE', 'BOLT'],
];
/** What passes by while a reel spins. */
const FILLERS = ['BOLT', 'PLUG', 'TIRE_P', 'WRENCH', 'BULL', 'BOLT', 'HELMET_P', 'PLUG', 'FUEL', 'WRENCH_P', 'ENGINE', 'BOLT_P', 'TIRE', 'PLUG', 'HELMET', 'WRENCH', 'ENGINE_P', 'BOLT'];
const HINTS = ['3, 4 or 5 of a kind anywhere in the row wins', 'Power cells on a win: 3 spin the wheel, 4 level 2, 5 level 3', 'LEVEL UP takes the wheel up a level · up to 100×'];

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
const NONE = [false, false, false, false, false];
const OFF = [false, false, false];
const ON = [false, true, false];

/** What each reel shows when the spin stops: the symbol above, the one in the row (with its power cell) and the one below. */
function columnsOf(cfg: BullWheelConfig, o: BullOutcome): string[][] {
  return o.stops.map((stop, r) => {
    const strip = cfg.strips[r];
    const n = strip.length;
    const mid = o.row[r];
    return [strip[(stop - 1 + n) % n], o.power[r] ? `${mid}_P` : mid, strip[(stop + 1) % n]];
  });
}

/** The last reel keeps the player waiting when the first four hold two or more of a symbol with two or more power cells on them. */
function teaseLast(o: BullOutcome): boolean {
  const first = o.row.slice(0, REEL_COUNT - 1);
  return first.some((s) => {
    const reels = first.flatMap((x, r) => (x === s ? [r] : []));
    return reels.length >= 2 && reels.filter((r) => o.power[r]).length >= 2;
  });
}

type Msg = { symbol?: string; text: string; tone: 'win' | 'power' } | null;
type Big = { title: string; amount: number; note?: string } | null;

export default function BullWheelScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const { coins, refreshWallet } = useGameState();
  const soundOn = useSoundEnabled();

  const [config, setConfig] = useState<BullWheelConfig | null>(null);
  const [bet, setBet] = useState<Bet>({ size: 1, level: 1 });
  const [busy, setBusy] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [autoLeft, setAutoLeft] = useState(0);
  const [shownBalance, setShownBalance] = useState(coins);
  const [winShown, setWinShown] = useState(0);
  const [msg, setMsg] = useState<Msg>(null);
  const [hint, setHint] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [lit, setLit] = useState<boolean[]>(NONE);
  const [meter, setMeter] = useState(0);
  const [charge, setCharge] = useState(-1);
  const [tease, setTease] = useState(false);
  const [wheelOn, setWheelOn] = useState(false);
  const [wheelLevel, setWheelLevel] = useState(1);
  const [levelUp, setLevelUp] = useState(false);
  const [mult, setMult] = useState<number | null>(null);
  const [big, setBig] = useState<Big>(null);
  const [panel, setPanel] = useState<'pays' | 'rules' | 'history' | null>(null);
  const [history, setHistory] = useState<BullSpinRow[] | null>(null);
  const [betOpen, setBetOpen] = useState(false);
  const [autoOpen, setAutoOpen] = useState(false);

  const table = useMemo(() => betTable(config), [config]);
  const stake = table.amountOf(bet);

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
  const tableRef = useRef(table);
  tableRef.current = table;
  const configRef = useRef<BullWheelConfig | null>(null);
  configRef.current = config;
  const soundsRef = useRef<SoundSet | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runRef = useRef<() => void>(() => {});
  const reelRefs = [useRef<ReelHandle>(null), useRef<ReelHandle>(null), useRef<ReelHandle>(null), useRef<ReelHandle>(null), useRef<ReelHandle>(null)];
  const wheelRef = useRef<PowerWheelHandle>(null);
  const shownRef = useRef<string[][]>(START_COLS);
  const pressSpin = useRef(new Animated.Value(0)).current;
  const hitGlow = useRef(new Animated.Value(1)).current;
  const teaseGlow = useRef(new Animated.Value(0)).current;
  const chargeFx = useRef(new Animated.Value(0)).current;
  const cellPop = useRef(new Animated.Value(1)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const scrim = useRef(new Animated.Value(0)).current;
  const wheelPop = useRef(new Animated.Value(0)).current;
  const upPop = useRef(new Animated.Value(0)).current;
  const multPop = useRef(new Animated.Value(0)).current;
  const shower = useRef(new Animated.Value(0)).current;
  const hitLoop = useRef<Animated.CompositeAnimation | null>(null);
  const teaseLoop = useRef<Animated.CompositeAnimation | null>(null);

  const locked = busy || autoLeft > 0;

  // ---------- sounds ----------
  useEffect(() => {
    const set = new SoundSet('bullwheel');
    soundsRef.current = set;
    return () => {
      set.release();
      soundsRef.current = null;
    };
  }, []);
  const play = useCallback((ev: SoundEvent, opts?: PlayOptions) => soundsRef.current?.play(ev, opts), []);

  const showToast = useCallback((m: string) => {
    setToast(m);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), TOAST_MS);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    fetchBullWheelConfig()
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
    const cols = config.strips.map((strip, r) => {
      const n = strip.length;
      const s = START_STOPS[r] % n;
      return [strip[(s - 1 + n) % n], strip[s], strip[(s + 1) % n]] as string[];
    });
    cols.forEach((col, i) => reelRefs[i].current?.set(col));
    shownRef.current = cols;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config]);

  useEffect(() => {
    if (!busyRef.current) setShownBalance(coins);
  }, [coins]);

  // A bet the server does not take (its limits changed) comes to the nearest one it does.
  useEffect(() => {
    if (!table.allowed(bet.size, bet.level)) setBet(table.fix(bet, 'size'));
  }, [table, bet]);

  // the strip under the reels tells how the game plays while nothing else is on it
  useEffect(() => {
    if (busy || msg) return;
    const t = setInterval(() => setHint((h) => (h + 1) % HINTS.length), 3400);
    return () => clearInterval(t);
  }, [busy, msg]);

  // ---------- lights ----------
  const lightReels = useCallback(
    (reels: number[]) => {
      setLit(NONE.map((_, r) => reels.includes(r)));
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
    setLit(NONE);
    hitLoop.current?.stop();
    hitLoop.current = null;
  }, []);
  const zap = useCallback(
    (to = 0.75) => {
      flash.setValue(0);
      Animated.sequence([
        Animated.timing(flash, { toValue: to, duration: 60, useNativeDriver: true }),
        Animated.timing(flash, { toValue: to * 0.15, duration: 80, useNativeDriver: true }),
        Animated.timing(flash, { toValue: to * 0.6, duration: 50, useNativeDriver: true }),
        Animated.timing(flash, { toValue: 0, duration: 420, useNativeDriver: true }),
      ]).start();
    },
    [flash]
  );
  const pop = (v: Animated.Value) => {
    v.setValue(0);
    Animated.spring(v, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }).start();
  };

  // ---------- the show ----------
  const pause = (ms: number) => wait(quickRef.current ? Math.min(ms, 120) : turboRef.current ? ms * 0.45 : ms);

  const countUp = useCallback(
    async (from: number, to: number) => {
      if (to <= from) {
        setWinShown(to);
        return;
      }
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

  /** The reels land one after another; the last one keeps the player waiting when a wheel may hang on it. */
  const landRow = useCallback(
    async (cols: string[][], o: BullOutcome, startedAt: number) => {
      const fast = turboRef.current || quickRef.current;
      await wait(Math.max(0, (fast ? 340 : 800) - (Date.now() - startedAt)));
      const gap = fast ? 80 : 190;
      const slow = !quickRef.current && teaseLast(o);
      const upTo = slow ? REEL_COUNT - 1 : REEL_COUNT;
      const landed = (r: number) => play(o.power[r] ? 'reveal' : 'land');
      await Promise.all(Array.from({ length: upTo }, (_, r) => reelRefs[r].current?.land(cols[r], r * gap).then(() => landed(r))));
      if (!slow || !mountedRef.current) return;
      const last = REEL_COUNT - 1;
      teaseGlow.setValue(0);
      teaseLoop.current = Animated.loop(
        Animated.sequence([
          Animated.timing(teaseGlow, { toValue: 1, duration: 260, useNativeDriver: true }),
          Animated.timing(teaseGlow, { toValue: 0.35, duration: 260, useNativeDriver: true }),
        ])
      );
      teaseLoop.current.start();
      setTease(true);
      play('countdown');
      await reelRefs[last].current?.land(cols[last], quickRef.current ? 50 : turboRef.current ? 380 : 1100);
      landed(last);
      teaseLoop.current?.stop();
      teaseLoop.current = null;
      setTease(false);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [play, teaseGlow]
  );

  /** The power wheels: each turn of the outcome in order, LEVEL UP taking it to the next level's wheel. */
  const playWheel = useCallback(
    async (o: BullOutcome) => {
      const turns = o.wheel;
      wheelRef.current?.reset();
      setWheelLevel(turns[0].level);
      setMult(null);
      setLevelUp(false);
      setWheelOn(true);
      zap(0.8);
      play('special');
      scrim.setValue(0);
      wheelPop.setValue(0);
      Animated.parallel([
        Animated.timing(scrim, { toValue: 1, duration: 320, useNativeDriver: true }),
        Animated.spring(wheelPop, { toValue: 1, friction: 6, tension: 80, useNativeDriver: true }),
      ]).start();
      await pause(1000);
      for (let i = 0; i < turns.length && mountedRef.current; i++) {
        const t = turns[i];
        await wheelRef.current?.spin(t.slice, { fast: turboRef.current || quickRef.current, onTick: () => play('tick') });
        if (!mountedRef.current) return;
        if (t.value === 'UP') {
          play('launch');
          setLevelUp(true);
          pop(upPop);
          await pause(900);
          // the next level's wheel takes its place under a flash
          zap(0.9);
          await wait(70);
          wheelRef.current?.reset();
          const next = turns[i + 1]?.level ?? t.level + 1;
          setWheelLevel(next);
          setMsg((m) => (m ? { ...m, text: `LEVEL UP · LEVEL ${next} WHEEL` } : m));
          await pause(650);
          setLevelUp(false);
          await pause(250);
        } else {
          play('cashout');
          setMult(t.value);
          pop(multPop);
          await pause(1500);
        }
      }
      Animated.timing(scrim, { toValue: 0, duration: 280, useNativeDriver: true }).start();
      await wait(300);
      if (!mountedRef.current) return;
      setWheelOn(false);
      setMult(null);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [multPop, play, scrim, upPop, wheelPop, zap]
  );

  /** One spin, from the press to the pay. */
  const run = useCallback(async () => {
    const cfg = configRef.current;
    if (busyRef.current) return;
    if (!cfg) {
      showToast('Loading the game…');
      fetchBullWheelConfig()
        .then((c) => mountedRef.current && setConfig(c))
        .catch(() => {});
      return;
    }
    const b = betRef.current;
    const amount = tableRef.current.amountOf(b);
    if (amount > balanceRef.current) {
      showToast('Not enough balance');
      setAutoLeft(0);
      return;
    }
    busyRef.current = true;
    quickRef.current = false;
    setBusy(true);
    setBig(null);
    clearLights();
    setMeter(0);
    setCharge(-1);
    setMsg(null);
    setWinShown(0);
    setShownBalance((v) => round2(v - amount));
    play('start');
    reelRefs.forEach((r) => r.current?.start());
    const started = Date.now();

    let o: BullOutcome;
    let paid = 0;
    try {
      const res = await spinBullWheel(b.size, b.level);
      o = res.outcome;
      paid = Number(res.spin.payout);
    } catch (err) {
      reelRefs.forEach((r, i) => r.current?.set(shownRef.current[i]));
      setShownBalance((v) => round2(v + amount));
      setAutoLeft(0);
      showToast(errorMessage(err));
      busyRef.current = false;
      setBusy(false);
      return;
    }
    if (!mountedRef.current) return;

    const cols = columnsOf(cfg, o);
    await landRow(cols, o, started);
    shownRef.current = cols;
    if (!mountedRef.current) return;

    const win = o.win;
    if (win) {
      // the win, at the symbol's price
      const base = Math.min(paid, floor2(amount * win.pay));
      lightReels(win.reels);
      setMsg({ symbol: win.symbol, text: `${win.count} × ${LABEL[win.symbol]} · ${win.pay}× bet · ${money(base)}`, tone: 'win' });
      play(win.pay >= 10 ? 'bigwin' : 'win');
      await countUp(0, base);

      // the power cells on the winning symbols fill the meter, one by one
      const cells = win.reels.filter((r) => o.power[r]);
      for (let i = 0; i < cells.length && mountedRef.current; i++) {
        await pause(i === 0 ? 380 : 300);
        setMeter(i + 1);
        setCharge(cells[i]);
        pop(cellPop);
        chargeFx.setValue(1);
        Animated.timing(chargeFx, { toValue: 0, duration: 520, useNativeDriver: true }).start();
        play('step');
      }
      if (cells.length > 0 && cells.length < 3 && !quickRef.current) {
        setMsg({ symbol: win.symbol, text: `${cells.length} power ${cells.length === 1 ? 'cell' : 'cells'} · 3 spin the wheel`, tone: 'power' });
        await pause(900);
        setMsg({ symbol: win.symbol, text: `${win.count} × ${LABEL[win.symbol]} · ${win.pay}× bet · ${money(base)}`, tone: 'win' });
      }

      // the wheels
      if (o.wheel.length > 0 && mountedRef.current) {
        await pause(450);
        setMsg({ symbol: win.symbol, text: `${cells.length} power cells · LEVEL ${o.wheel[0].level} WHEEL`, tone: 'power' });
        await playWheel(o);
        if (!mountedRef.current) return;
        setMsg({ symbol: win.symbol, text: `${win.count} × ${LABEL[win.symbol]} · ${win.pay}× × wheel ${o.multiplier}× · ${money(paid)}`, tone: 'win' });
        play(paid >= amount * 10 ? 'bigwin' : 'win');
        await countUp(base, paid);
      }
    }

    // the spin is paid (rounded down, at most the game's limit), then a big win gets its banner
    setWinShown(paid > 0 ? paid : 0);
    const full = floor2(amount * o.totalWin);
    const capNote = paid > 0 && paid < full ? `Max win per spin: ${winLimit(paid)}` : undefined;
    if (capNote && paid < amount * 10) showToast(capNote);
    setShownBalance((v) => round2(v + paid));
    refreshWallet().catch(() => {});
    setHistory(null);
    if (paid >= amount * 10) {
      setBig({ title: paid >= amount * 100 ? 'SUPER WIN' : paid >= amount * 30 ? 'MEGA WIN' : 'BIG WIN', amount: paid, note: capNote });
      shower.setValue(0);
      Animated.timing(shower, { toValue: 1, duration: 2800, easing: Easing.linear, useNativeDriver: true }).start();
      play('bigwin');
      await wait(quickRef.current ? 700 : 2800);
      setBig(null);
    } else if (paid <= 0) {
      await pause(150);
    } else {
      await pause(350);
    }
    busyRef.current = false;
    setBusy(false);
    quickRef.current = false;

    if (autoRef.current > 0) {
      const next = autoRef.current - 1;
      setAutoLeft(next);
      if (next > 0) autoTimer.current = setTimeout(() => mountedRef.current && runRef.current(), turboRef.current ? 250 : 800);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cellPop, chargeFx, clearLights, countUp, landRow, lightReels, play, playWheel, refreshWallet, showToast]);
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
      fetchBullWheelHistory(30)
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
  const anyLit = lit.some(Boolean);
  const meterLevel = meter >= 3 ? meter - 2 : 0;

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
          {/* the wasteland and the steel bull */}
          <View style={[box(0, 0, U_W, SCENE_H), { overflow: 'hidden' }]} pointerEvents="none">
            <Image source={A.scene} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
          </View>

          {/* the power wheel, over the scene (always mounted, so its pictures are ready when it comes; seen only while it plays) */}
          <Animated.View style={[box(0, 0, U_W, METER.y + 2), styles.scrim, { opacity: scrim }]} pointerEvents="none" />
          <Animated.View
            style={[box(WHEEL.cx - WHEEL.size / 2, WHEEL.cy - WHEEL.size / 2, WHEEL.size, WHEEL.size), { opacity: scrim, transform: [{ scale: wheelPop.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }) }] }]}
            pointerEvents="none"
          >
            <PowerWheel ref={wheelRef} size={u(WHEEL.size)} level={wheelLevel} wheels={config?.wheels ?? []} />
          </Animated.View>
          {wheelOn ? (
            <>
              {mult !== null ? (
                <Animated.View
                  style={[box(WHEEL.cx - 62, WHEEL.cy - 62, 124, 124), styles.center, { opacity: multPop.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }), transform: [{ scale: multPop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }] }]}
                  pointerEvents="none"
                  testID="sh-mult"
                >
                  <View style={[styles.multBack, { width: u(112), height: u(112), borderRadius: u(56), borderWidth: Math.max(2, u(3)) }]} />
                  <Text style={[styles.multText, { fontSize: u(mult >= 100 ? 38 : 44) }]}>{mult}×</Text>
                </Animated.View>
              ) : null}
              {levelUp ? (
                <Animated.View
                  style={[box(WHEEL.cx - 130, WHEEL.cy - 48, 260, 96), { opacity: upPop.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }), transform: [{ scale: upPop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }]}
                  pointerEvents="none"
                  testID="sh-levelup"
                >
                  <Image source={A.levelUp} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
                </Animated.View>
              ) : null}
            </>
          ) : null}

          {/* the power meter: a cell for every power cell on the win; levels 1 to 3 under cells 3 to 5 */}
          <Pic source={A.meter} style={box(METER.x, METER.y, METER.w, METER.h)} />
          {Array.from({ length: Math.min(5, meter) }, (_, i) => (
            <Animated.View key={i} style={[box(cellX(i), CELL_Y, 56, 22), i === meter - 1 && { transform: [{ scale: cellPop.interpolate({ inputRange: [0, 1], outputRange: [1.5, 1] }) }] }]} pointerEvents="none">
              <Image source={A.cellLit} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
            </Animated.View>
          ))}
          <View style={[box(cellX(0), LABEL_Y, 56 * 2 + 10, 13), styles.center]} pointerEvents="none">
            <Text style={[styles.meterLabel, { fontSize: u(9.5) }]} numberOfLines={1}>
              POWER
            </Text>
          </View>
          {[1, 2, 3].map((lv) => {
            const on = wheelOn ? wheelLevel === lv : meterLevel === lv;
            const reached = meter >= lv + 2;
            return (
              <View key={lv} style={[box(cellX(lv + 1), LABEL_Y, 56, 13), styles.center]} pointerEvents="none">
                <Text style={[styles.meterLabel, { fontSize: u(on ? 10.5 : 9.5), color: on ? LEVEL_COLOURS[lv - 1] : reached ? '#FFF3DC' : 'rgba(255,243,220,0.5)' }]} numberOfLines={1}>
                  LV {lv}
                </Text>
              </View>
            );
          })}

          {/* the name plate */}
          <Pic source={A.title} style={box(0, TITLE_Y, U_W, 40)} />

          {/* the reels: one row that pays, with a glimpse of the symbols above and below */}
          <Pic source={A.reelsBg} style={box(REELS.x, REELS.y, REELS.w, REELS.h)} />
          {START_COLS.map((rows, r) => (
            <View key={r} style={[box(REELS.x + r * CELL_W, REELS.y, CELL_W, REELS.h), { overflow: 'hidden' }]}>
              <View style={{ position: 'absolute', left: 0, top: u(PEEK - ROW_H) }}>
                <GarudaReel
                  ref={reelRefs[r]}
                  rows={3}
                  initial={rows}
                  width={u(CELL_W)}
                  rowH={u(ROW_H)}
                  imgW={u(CELL_W)}
                  imgH={u(ROW_H)}
                  images={IMAGES}
                  fillers={FILLERS}
                  dimmed={anyLit && !lit[r] ? ON : OFF}
                  glowing={lit[r] ? ON : OFF}
                  fast={turbo}
                  speed={SYMBOL_SPEED}
                  testID={`sh-reel-${r}`}
                />
              </View>
            </View>
          ))}
          <Pic source={A.frame} style={box(0, FRAME_Y, U_W, 192)} />

          {/* the winning symbols */}
          {anyLit ? (
            <Animated.View style={[box(REELS.x, REELS.y + PEEK, REELS.w, ROW_H), { opacity: hitGlow }]} pointerEvents="none">
              {lit.map((on, r) =>
                on ? <View key={r} style={[styles.hit, { left: u(r * CELL_W + 2), top: u(2), width: u(CELL_W - 4), height: u(ROW_H - 4), borderRadius: u(10), borderWidth: Math.max(1.5, u(2.4)) }]} /> : null
              )}
            </Animated.View>
          ) : null}
          {/* a power cell going to the meter */}
          {charge >= 0 ? (
            <Animated.View
              style={[box(REELS.x + charge * CELL_W + 1, REELS.y + PEEK + 1, CELL_W - 2, ROW_H - 2), styles.charge, { borderRadius: u(11), borderWidth: Math.max(2, u(3)), opacity: chargeFx, transform: [{ scale: chargeFx.interpolate({ inputRange: [0, 1], outputRange: [1.14, 1] }) }] }]}
              pointerEvents="none"
            />
          ) : null}
          {/* the last reel, when a wheel may hang on it */}
          {tease ? (
            <Animated.View style={[box(REELS.x + (REEL_COUNT - 1) * CELL_W, REELS.y, CELL_W, REELS.h), styles.tease, { opacity: teaseGlow, borderRadius: u(8), borderWidth: Math.max(2, u(3)) }]} pointerEvents="none" />
          ) : null}

          {/* the message strip */}
          <Pic source={A.strip} style={box(REELS.x, STRIP_Y, REELS.w, 32)} />
          <View style={[box(REELS.x + 8, STRIP_Y + 2, REELS.w - 16, 28), styles.msgRow, { gap: u(6) }]} pointerEvents="none">
            {msg?.symbol && IMAGES[msg.symbol] ? <Image source={IMAGES[msg.symbol]!} style={{ width: u(20), height: u(23) }} resizeMode="contain" fadeDuration={0} /> : null}
            <Text style={[styles.msgText, { fontSize: u(msg ? 12.5 : 11.5) }, msg?.tone === 'power' && { color: '#9FE8FF' }, !msg && { color: 'rgba(255,243,220,0.75)', fontWeight: '700' }]} numberOfLines={1} testID="sh-msg">
              {msg ? msg.text : busy ? 'Good luck!' : HINTS[hint]}
            </Text>
          </View>

          {/* the control deck */}
          <Pic source={A.panel} style={box(0, PANEL_Y, U_W, 162)} />
          <View style={[box(96, PANEL_Y + 12, 220, 28), styles.plate]} pointerEvents="none">
            <Text style={[styles.winLabel, { fontSize: u(14) }]}>WIN</Text>
            <Text style={[styles.winValue, { fontSize: u(16) }]} testID="sh-win">
              {money(winShown)}
            </Text>
          </View>
          <View style={[box(106, PANEL_Y + 128, 200, 26), styles.plate]} pointerEvents="none">
            <Text style={[styles.balLabel, { fontSize: u(13) }]}>Balance</Text>
            <Text style={[styles.balValue, { fontSize: u(14.5) }]} testID="sh-balance">
              {money(shownBalance)}
            </Text>
          </View>

          <RoundButton style={box(SPIN_C.x - 162 - 27, SPIN_C.y - 27, 54, 54)} img={A.btn} icon="information-variant" size={u(26)} onPress={() => openPanel('pays')} label="Paytable" />
          <RoundButton style={[box(SPIN_C.x - 94 - 27, SPIN_C.y - 27, 54, 54), locked && { opacity: 0.6 }]} img={A.btn} icon="layers" size={u(25)} onPress={() => !locked && setBetOpen(true)} label="Bet" />
          <Text style={[box(SPIN_C.x - 94 - 44, SPIN_C.y + 28, 88, 18), styles.btnLabel, { fontSize: u(11.5) }]} pointerEvents="none" testID="sh-bet">
            Bet {money(stake)}
          </Text>

          <Pressable
            onPress={onSpin}
            onPressIn={() => Animated.timing(pressSpin, { toValue: 1, duration: 60, useNativeDriver: true }).start()}
            onPressOut={() => Animated.timing(pressSpin, { toValue: 0, duration: 120, useNativeDriver: true }).start()}
            style={box(SPIN_C.x - 50, SPIN_C.y - 50, 100, 100)}
            accessibilityRole="button"
            accessibilityLabel={busy ? 'Hurry' : autoLeft > 0 ? 'Stop auto spin' : 'Spin'}
            testID="sh-spin"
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

          {/* the flash of a power surge */}
          <Animated.View style={[box(0, 0, U_W, SCENE_H), { backgroundColor: '#DDF6FF', opacity: flash }]} pointerEvents="none" />

          {big ? (
            <View style={[box(0, 230, U_W, 400), styles.center]} pointerEvents="none" testID="sh-big">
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

      <BullBetSheet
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
      <BullInfoSheet
        visible={panel !== null}
        tab={panel ?? 'pays'}
        onTab={openPanel}
        config={config}
        bet={stake}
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
  root: { flex: 1, backgroundColor: '#140806' },
  bg: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  center: { alignItems: 'center', justifyContent: 'center' },
  header: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 8, zIndex: 3, backgroundColor: 'rgba(24,14,10,0.86)', borderBottomWidth: 1, borderBottomColor: 'rgba(255,138,42,0.35)' },
  headBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(44,26,16,0.92)', borderWidth: 1, borderColor: 'rgba(255,200,58,0.55)' },
  deposit: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: 'rgba(80,34,12,0.92)', borderWidth: 1.2, borderColor: 'rgba(255,200,58,0.7)' },
  depositText: { color: GOLD, fontWeight: '800', fontSize: 13 },
  scrim: { backgroundColor: 'rgba(10,4,2,0.74)' },
  multBack: { position: 'absolute', backgroundColor: 'rgba(30,8,2,0.9)', borderColor: ORANGE, shadowColor: '#FF8A2A', shadowOpacity: 0.9, shadowRadius: 18, shadowOffset: { width: 0, height: 0 } },
  multText: { color: '#FFE27A', fontWeight: '900', textShadowColor: '#000', textShadowRadius: 8, textShadowOffset: { width: 0, height: 2 } },
  meterLabel: { color: 'rgba(255,243,220,0.7)', fontWeight: '900', letterSpacing: 1, textShadowColor: '#000', textShadowRadius: 3 },
  plate: { position: 'absolute', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  winLabel: { color: GOLD, fontWeight: '900', letterSpacing: 1.5, textShadowColor: '#000', textShadowRadius: 4 },
  winValue: { color: '#FFFFFF', fontWeight: '900', textShadowColor: '#000', textShadowRadius: 4 },
  balLabel: { color: 'rgba(255,214,120,0.9)', fontWeight: '800', fontStyle: 'italic' },
  balValue: { color: '#FFFFFF', fontWeight: '800' },
  btnLabel: { color: '#FFF3DC', fontWeight: '800', textAlign: 'center', textShadowColor: '#000', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
  autoCount: { color: '#FFF3B0', fontWeight: '900', textShadowColor: '#000', textShadowRadius: 6 },
  hit: { position: 'absolute', borderColor: '#FFD86A', backgroundColor: 'rgba(255,196,64,0.12)' },
  charge: { borderColor: '#7FF0FF', backgroundColor: 'rgba(80,220,255,0.22)' },
  tease: { borderColor: '#7FF0FF', backgroundColor: 'rgba(60,200,255,0.14)' },
  msgRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  msgText: { color: '#FFF3DC', fontWeight: '800', flexShrink: 1, textShadowColor: '#000', textShadowRadius: 3 },
  bigBack: { position: 'absolute', backgroundColor: 'rgba(24,6,0,0.74)', shadowColor: '#000', shadowOpacity: 0.9, shadowRadius: 30, shadowOffset: { width: 0, height: 0 } },
  bigTitle: { color: GOLD, fontWeight: '900', letterSpacing: 4, textShadowColor: '#5A2A00', textShadowRadius: 10 },
  bigAmount: { color: '#FFFFFF', fontWeight: '900', textShadowColor: '#000', textShadowRadius: 8 },
  bigNote: { color: 'rgba(255,243,220,0.85)', fontWeight: '800', letterSpacing: 0.5, textShadowColor: '#000', textShadowRadius: 6 },
  toast: { position: 'absolute', alignSelf: 'center', top: '46%', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.86)', borderWidth: 1, borderColor: 'rgba(255,200,58,0.6)', maxWidth: '86%', zIndex: 5 },
  toastText: { color: INK, fontSize: 14, fontWeight: '800', textAlign: 'center' },
});
