import { useFocusEffect, useNavigation } from '@react-navigation/native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Image, ImageSourcePropType, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiClientError } from '../api/client';
import { MoneyComingConfig, MoneyComingRound, MoneyComingSpecial, MoneyComingSpinRow, fetchMoneyComingConfig, fetchMoneyComingHistory, spinMoneyComing } from '../api/backend';
import { Text } from '../components/AppText';
import { Mover, useClocks } from '../components/motion/Motion';
import Runner, { RunnerHandle } from '../components/motion/Runner';
import { PlayOptions, SoundSet, setSoundEnabled, useSoundEnabled } from '../sound/engine';
import type { SoundEvent } from '../sound/types';
import { withTapSound } from '../sound/ui';
import { useGameState } from '../state/GameStateContext';
import { winLimit } from '../utils/limits';
import GarudaReel, { ReelHandle } from './garuda/GarudaReel';
import {
  A,
  BADGE,
  BADGES,
  BADGE_LIGHT,
  BIG_POP,
  BIG_RAYS,
  BREATH,
  BURST_MS,
  FRAME,
  GLOW,
  GOLD,
  LIGHTS,
  LINE,
  LOGO,
  MACHINE_H,
  PANEL,
  PRESSED,
  RAIN_MS,
  REELS,
  ROW,
  SYMBOLS,
  TITLES,
  TWINKLE,
  U_W,
  WINDOW,
  burstOf,
  fitSize,
  rainOf,
} from './moneycoming/art';
import { InfoSheet, Tab, badgeOf, money } from './moneycoming/MoneySheets';
import MoneyWheel, { WheelHandle } from './moneycoming/MoneyWheel';
import { AutoSheet, BetSheet } from './turbo/TurboSheets';

/*
 * Money Coming: three green reels of figures read as one number (5 | 00 | 0 = 5000, pays 500x the bet), a gold reel with multipliers,
 * RESPIN and WHEEL, and the great wheel (2x to 20x) on top of the machine. The odds are in the backend (moneyComingService.ts); the
 * admin sets the game's RTP (Admin -> Result Rules & RTP). The pictures are 3D renders of our own (scripts/art/moneycoming/b3d). What
 * the machine shows on the middle line is always what the server drew; what stands above and below it is decoration, and the rules
 * say so and give the real chance of every stop.
 */

const BET_LEVELS = [1, 2, 5, 10, 20, 50, 100, 200, 500];
const DEFAULT_BET = 10;
const TOAST_MS = 2200;
/** One round of the button's arrow. */
const TURN_MS = 620;
/** Spinning speeds in rows a second (normal, turbo). */
const SPEED = { normal: 16, fast: 23 };
/** The figures in the order they stand on the drums, a blank between any two. */
const DRUMS: string[][] = [
  ['1', '5', '1', '10', '1', '5'],
  ['0', '00', '0', '0', '00'],
  ['0', '0', '0'],
  ['X2', 'RESPIN', 'X5', 'X2', 'WHEEL', 'X10'],
];
const FILLERS = DRUMS.map((d) => d.flatMap((s) => [s, '']));
const START_ROWS: string[][] = [
  ['', '5', ''],
  ['', '00', ''],
  ['', '0', ''],
  ['', 'WHEEL', ''],
];
const HINTS = ['10 · 00 · 0  PAYS  1,000x', 'THE WHEEL PAYS  2x  TO  20x', 'RESPIN: UP TO 5 FREE SPINS', 'GOLD REEL:  2x   5x   10x'];

// The server's figures (moneyComingService.ts), for drawing before its answer is here.
const UNPACK = (s: string) => s.split(',');
const FALLBACK_STRIPS: string[][] = [
  UNPACK(',1,,1,,1,,,1,,1,,1,,,1,,1,,1,,,1,,1,,1,,1,5,,1,,1,,1,,,1,,1,,1,,,1,,1,,1,,10,1,,1,,1,,1,5'),
  UNPACK(',,,,0,,,,,0,,,,,0,,,,,0,,,,,0,,,,,0,,,,,0,,,,,0,,,,,00,0,,,,0,,,,,0,,,,,0'),
  UNPACK(',,0,,,,,,,,,,0,,,,,,,,,,0,,,,,,,,,,0,,,,,,,'),
];
const FALLBACK_SPECIAL: MoneyComingSpecial[] = [
  { kind: 'NONE', value: 0, chancePercent: 73.58 },
  { kind: 'MULT', value: 2, chancePercent: 11.32 },
  { kind: 'MULT', value: 5, chancePercent: 3.77 },
  { kind: 'MULT', value: 10, chancePercent: 0.94 },
  { kind: 'WHEEL', value: 0, chancePercent: 3.77 },
  { kind: 'RESPIN', value: 0, chancePercent: 6.6 },
];
const FALLBACK_WHEEL = [2, 5, 3, 2, 8, 3, 2, 5, 8, 3, 2, 5, 3, 20, 2, 5, 3, 2, 8, 8];

const round2 = (n: number) => Math.round(n * 100) / 100;
const floor2 = (n: number) => Math.floor(Number((n * 100).toPrecision(12))) / 100;
const errorMessage = (err: unknown) => (err instanceof ApiClientError ? err.message : 'Network error — please try again.');
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const none = () => DRUMS.map(() => [false, false, false]);
const times = (n: number) => `${n.toLocaleString('en-IN')}x`;

/** What a reel shows round the symbol on the line: blanks beside a symbol, two neighbours of its drum round a blank. */
function rowsFor(reel: number, middle: string): string[] {
  if (middle !== '') return ['', middle, ''];
  const d = DRUMS[reel];
  const i = Math.floor(Math.random() * d.length);
  return [d[i], '', d[(i + 1) % d.length]];
}

// ---------- the sum that counts up ----------

type CounterHandle = { set: (v: number) => void; to: (v: number, ms: number) => Promise<void> };
/** The WIN line. It counts by itself, so the rest of the screen is not drawn again for every step. */
const WinLine = memo(
  forwardRef(function WinLine({ size, room }: { size: number; room: number }, ref: React.Ref<CounterHandle>) {
    const [shown, setShown] = useState(0);
    const at = useRef(0);
    const timer = useRef<ReturnType<typeof setInterval> | null>(null);
    useImperativeHandle(ref, () => {
      const put = (v: number) => {
        at.current = v;
        setShown(v);
      };
      const halt = () => {
        if (timer.current) clearInterval(timer.current);
        timer.current = null;
      };
      return {
        set: (v) => {
          halt();
          put(v);
        },
        to: (v, ms) =>
          new Promise<void>((resolve) => {
            halt();
            const from = at.current;
            const since = Date.now();
            timer.current = setInterval(() => {
              const t = Math.min(1, (Date.now() - since) / Math.max(1, ms));
              put(t >= 1 ? v : round2(from + (v - from) * (1 - (1 - t) ** 2)));
              if (t < 1) return;
              halt();
              resolve();
            }, 33);
          }),
      };
    }, []);
    useEffect(
      () => () => {
        if (timer.current) clearInterval(timer.current);
      },
      [],
    );
    const text = money(shown);
    return (
      <View style={styles.winRow} pointerEvents="none">
        <Text style={[styles.winLabel, { fontSize: size * 0.82 }]}>WIN</Text>
        <Text style={[styles.winValue, shown > 0 && { color: GOLD }, { fontSize: fitSize(text, room - size * 2.6, size) }]} testID="mc-win">
          {text}
        </Text>
      </View>
    );
  }),
);

/** The big-win picture, with an optional line under the sum (the limit, when the win was cut to it). */
type Big = { title: string; amount: number; note?: string } | null;

export default function MoneyComingScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const { coins, refreshWallet } = useGameState();
  const soundOn = useSoundEnabled();

  const [config, setConfig] = useState<MoneyComingConfig | null>(null);
  const [bet, setBet] = useState(DEFAULT_BET);
  const [busy, setBusy] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [autoLeft, setAutoLeft] = useState(0);
  const [shownBalance, setShownBalance] = useState(coins);
  const [words, setWords] = useState(HINTS[0]);
  const [glowing, setGlowing] = useState<boolean[][]>(none());
  const [dimmed, setDimmed] = useState<boolean[][]>(none());
  const [lineOn, setLineOn] = useState(false);
  const [badge, setBadge] = useState<string | null>(null);
  const [burst, setBurst] = useState(false);
  const [big, setBig] = useState<Big>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [panel, setPanel] = useState<Tab | null>(null);
  const [history, setHistory] = useState<MoneyComingSpinRow[] | null>(null);
  const [betOpen, setBetOpen] = useState(false);
  const [autoOpen, setAutoOpen] = useState(false);

  const mountedRef = useRef(true);
  const busyRef = useRef(false);
  const quickRef = useRef(false);
  const turboRef = useRef(false);
  turboRef.current = turbo;
  const autoRef = useRef(0);
  autoRef.current = autoLeft;
  const balanceRef = useRef(shownBalance);
  balanceRef.current = shownBalance;
  const betRef = useRef(bet);
  betRef.current = bet;
  const hintRef = useRef(0);
  const soundsRef = useRef<SoundSet | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const burstTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runRef = useRef<() => void>(() => {});
  const reelRefs = [useRef<ReelHandle>(null), useRef<ReelHandle>(null), useRef<ReelHandle>(null), useRef<ReelHandle>(null)];
  const shownRef = useRef<string[][]>(START_ROWS);
  const wheelRef = useRef<WheelHandle>(null);
  const winRef = useRef<CounterHandle>(null);
  const arrow = useRef<RunnerHandle>(null);
  const wall = useClocks(TWINKLE);
  const breath = useClocks(BREATH);
  const show = useClocks(useRef({}).current);

  const strips = config?.strips ?? FALLBACK_STRIPS;
  const special = config?.special ?? FALLBACK_SPECIAL;
  const fields = config?.wheel ?? FALLBACK_WHEEL;
  const minStake = config?.minStake ?? 1;
  const maxStake = config?.maxStake ?? 100000;
  const levels = useMemo(() => BET_LEVELS.filter((b) => b >= minStake && b <= maxStake), [minStake, maxStake]);
  const locked = busy || autoLeft > 0;

  // ---------- sounds ----------
  useEffect(() => {
    const set = new SoundSet('moneycoming');
    soundsRef.current = set;
    return () => {
      set.release();
      soundsRef.current = null;
    };
  }, []);
  const play = useCallback((ev: SoundEvent, opts?: PlayOptions) => soundsRef.current?.play(ev, opts), []);
  const click = useCallback(() => play('step'), [play]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), TOAST_MS);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    fetchMoneyComingConfig()
      .then((c) => mountedRef.current && setConfig(c))
      .catch(() => {});
    return () => {
      mountedRef.current = false;
      for (const t of [toastTimer, autoTimer, burstTimer]) if (t.current) clearTimeout(t.current);
    };
  }, []);

  useEffect(() => {
    if (!busyRef.current) setShownBalance(coins);
  }, [coins]);

  // A bet the limits do not allow comes down to the nearest that they do.
  useEffect(() => {
    if (levels.length && !levels.includes(bet)) setBet(levels.reduce((best, b) => (Math.abs(b - bet) < Math.abs(best - bet) ? b : best), levels[0]));
  }, [levels, bet]);

  // The button's arrow runs round while the reels turn, and slows down to rest pointing where it started.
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

  // The tiles of the wall twinkle and a soft light breathes round the button, as long as the screen is in sight.
  useFocusEffect(
    useCallback(() => {
      wall.start();
      breath.start();
      return () => {
        wall.stop();
        breath.stop();
      };
    }, [wall, breath]),
  );
  useEffect(() => breath.level('waiting', busy ? 0 : 1, 200), [breath, busy]);

  // ---------- the show ----------
  const fast = () => turboRef.current || quickRef.current;
  const pause = (ms: number) => wait(quickRef.current ? Math.min(ms, 120) : turboRef.current ? ms * 0.45 : ms);
  const clearLights = () => {
    setGlowing(none());
    setDimmed(none());
    setLineOn(false);
    setBadge(null);
  };

  /** The reels stop one after the other on what the server drew; the gold one lets a winning line wait a moment. */
  const land = async (round: MoneyComingRound, startedAt: number, least: number) => {
    await wait(Math.max(0, (fast() ? Math.min(380, least) : least) - (Date.now() - startedAt)));
    const gap = fast() ? 110 : 270;
    const line = round.stops.map((stop, reel) => strips[reel][stop] ?? '');
    const rows = [...line, badgeOf(special[round.special])].map((s, reel) => rowsFor(reel, s));
    await Promise.all([0, 1, 2].map((i) => reelRefs[i].current?.land(rows[i], i * gap).then(() => play('land'))));
    await reelRefs[3].current?.land(rows[3], fast() ? 80 : round.linePays > 0 ? 620 : 200);
    play('land');
    shownRef.current = rows;
  };

  /** Lights the line, counts its win, then what the gold reel makes of it. `before` = won so far, `paid` = what the whole spin pays. */
  const showWin = async (round: MoneyComingRound, stake: number, before: number, paid: number) => {
    const sp = special[round.special];
    const name = badgeOf(sp);
    const sum = (bets: number) => Math.min(round2(before + floor2(stake * bets)), paid);
    const quick = fast();
    setGlowing(shownRef.current.map((r, i) => [false, i < 3 && r[1] !== '', false]));
    setDimmed(none().map(() => [true, false, true]));
    setLineOn(true);
    show.run('line', 0, 4, 2800);
    setBurst(true);
    show.run('burst', 0, 1, BURST_MS);
    if (burstTimer.current) clearTimeout(burstTimer.current);
    burstTimer.current = setTimeout(() => mountedRef.current && setBurst(false), BURST_MS + 60);
    const base = floor2(stake * round.linePays);
    setWords(`${times(round.linePays)} BET  =  ${money(base)}`);
    play(round.linePays >= 50 ? 'bigwin' : 'win');
    await winRef.current?.to(sum(round.linePays), quick ? 200 : 750);
    if (!name) {
      await pause(550);
      return sum(round.linePays);
    }
    await pause(350);
    if (!mountedRef.current) return before;
    setBadge(name);
    show.run('badge', 0, 4, 2400);
    setGlowing((g) => g.map((r, i) => (i === 3 ? [false, true, false] : r)));
    play('special');
    if (sp.kind === 'WHEEL' && round.wheel !== null) {
      setWords('THE WHEEL IS SPINNING…');
      await pause(500);
      await wheelRef.current?.run(round.wheel, fast());
      if (!mountedRef.current) return before;
      const m = fields[round.wheel];
      setWords(`${times(round.linePays)}  ×  WHEEL ${m}x  =  ${money(floor2(stake * round.win))}`);
      play(m >= 8 ? 'bigwin' : 'win');
    } else if (sp.kind === 'MULT') {
      setWords(`${times(round.linePays)}  ×  ${sp.value}x  =  ${money(floor2(stake * round.win))}`);
      await pause(450);
    } else {
      setWords(`${times(round.linePays)} BET  +  FREE RESPIN`);
      await pause(700);
      return sum(round.win);
    }
    await winRef.current?.to(sum(round.win), fast() ? 250 : 900);
    await pause(sp.kind === 'WHEEL' ? 900 : 500);
    return sum(round.win);
  };

  /** One spin, from the press to the paid win. */
  const run = useCallback(async () => {
    if (busyRef.current) return;
    const stake = betRef.current;
    if (stake > balanceRef.current) {
      showToast('Not enough balance');
      setAutoLeft(0);
      return;
    }
    busyRef.current = true;
    quickRef.current = false;
    setBusy(true);
    setBig(null);
    clearLights();
    setWords('GOOD LUCK!');
    winRef.current?.set(0);
    wheelRef.current?.rest();
    setShownBalance((b) => round2(b - stake));
    play('start');
    reelRefs.forEach((r) => r.current?.start());
    let started = Date.now();
    // the player went away while the reels were turning: the spin counts all the same, so the balance is read again
    const left = () => void refreshWallet().catch(() => {});

    let res;
    try {
      res = await spinMoneyComing(stake);
    } catch (err) {
      reelRefs.forEach((r, i) => r.current?.set(shownRef.current[i]));
      setShownBalance((v) => round2(v + stake));
      setAutoLeft(0);
      setWords(HINTS[0]);
      showToast(errorMessage(err));
      // it may have been counted although its answer was lost on the way
      left();
      busyRef.current = false;
      setBusy(false);
      return;
    }
    if (!mountedRef.current) return left();
    const { outcome, spin } = res;
    const payout = Number(spin.payout);

    let total = 0;
    for (const [i, round] of outcome.rounds.entries()) {
      if (i > 0) {
        clearLights();
        setWords(`FREE RESPIN ${i} OF UP TO ${config?.maxRespins ?? 5}`);
        setBadge('RESPIN');
        show.run('badge', 0, 4, 2400);
        wheelRef.current?.rest();
        play('start');
        reelRefs.forEach((r) => r.current?.start());
        started = Date.now();
      }
      await land(round, started, 900);
      if (!mountedRef.current) return left();
      if (round.linePays > 0) total = await showWin(round, stake, total, payout);
      else if (i > 0) clearLights();
      if (!mountedRef.current) return left();
    }

    // the spin is paid as a whole (rounded down, at most the game's limit): the server's figure is the one that counts
    winRef.current?.set(payout);
    const capNote = payout > 0 && payout < floor2(stake * outcome.totalWin) ? `Max win per spin: ${winLimit(payout)}` : undefined;
    setShownBalance((v) => round2(v + payout));
    refreshWallet().catch(() => {});
    setHistory(null);
    if (payout >= stake * 20) {
      setBig({ title: payout >= stake * 100 ? 'SUPER WIN' : payout >= stake * 50 ? 'MEGA WIN' : 'BIG WIN', amount: payout, note: capNote });
      show.run('shower', 0, 1, RAIN_MS);
      show.run('big', 0, 1, 760);
      play('bigwin');
      await wait(quickRef.current ? 700 : RAIN_MS);
      if (!mountedRef.current) return;
      setBig(null);
    } else if (capNote) {
      showToast(capNote);
    } else if (payout <= 0) {
      setWords(HINTS[(hintRef.current = (hintRef.current + 1) % HINTS.length)]);
      await pause(120);
      if (!mountedRef.current) return;
    }
    busyRef.current = false;
    quickRef.current = false;
    setBusy(false);

    if (autoRef.current > 0) {
      const next = autoRef.current - 1;
      setAutoLeft(next);
      if (next > 0) autoTimer.current = setTimeout(() => mountedRef.current && autoRef.current > 0 && runRef.current(), turboRef.current ? 250 : payout > 0 ? 900 : 450);
    }
    // the reels, the clocks and the refs are the same for the life of the screen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, play, refreshWallet, showToast]);
  runRef.current = run;

  const onSpin = () => {
    if (autoLeft > 0) setAutoLeft(0);
    else if (!busy) run();
    // a second press while it turns: hurry up
    if (busy) quickRef.current = true;
  };
  const startAuto = (n: number) => {
    setAutoOpen(false);
    setAutoLeft(n);
    autoRef.current = n;
    run();
  };
  const openPanel = (p: Tab) => {
    setPanel(p);
    if (p !== 'history') return;
    setHistory(null);
    fetchMoneyComingHistory(30)
      .then((h) => mountedRef.current && setHistory(h))
      .catch(() => mountedRef.current && setHistory([]));
  };

  // ---------- layout ----------
  // The machine is as wide as the phone; on a short phone the whole of it gets smaller, on a tall one the buttons get more room.
  const headerH = insets.top + 48;
  const controls = 168;
  const free = H - headerH - insets.bottom;
  const k = Math.min(Math.min(W, 540) / U_W, free / (MACHINE_H + controls));
  const spare = Math.max(0, free / k - MACHINE_H - controls);
  const roomy = Math.min(1, spare / 90);
  const T = headerH / k + spare * 0.34;
  const u = (n: number) => n * k;
  const winY = T + MACHINE_H + 1 + 7 * roomy;
  const winH = 30 + 6 * roomy;
  const spinW = 100 + 18 * roomy;
  const spinH = spinW * 1.05;
  const spinY = winY + winH + 3 + 6 * roomy;
  const mid = spinY + spinH * 0.46;
  const btn = 52 + 4 * roomy;
  const balY = spinY + spinH + 2 + 8 * roomy;
  const box = (x: number, y: number, w: number, h: number) => ({ position: 'absolute' as const, left: u(x), top: u(y), width: u(w), height: u(h) });
  const side = (x: number) => box(x - btn / 2, mid - btn / 2, btn, btn);
  const label = (x: number) => box(x - 50, mid + btn / 2 + 1, 100, 17);
  const coinsOut = useMemo(() => burstOf(k), [k]);
  const rain = useMemo(() => rainOf(U_W * k, 470 * k, k), [k]);

  return (
    <View style={styles.root}>
      <Image source={A.wall} style={styles.fill} resizeMode="cover" fadeDuration={0} />
      {[A.lightsA, A.lightsB].map((img, i) => (
        <Mover key={i} clocks={wall} tracks={LIGHTS[i]} box={{ left: 0, top: 0, width: W, height: H }}>
          <Image source={img} style={styles.fill} resizeMode="cover" fadeDuration={0} />
        </Mover>
      ))}

      <View style={[styles.header, { paddingTop: insets.top + 5, height: headerH }]}>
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
        <Pressable onPress={withTapSound(() => openPanel('pays'))} style={styles.headBtn} hitSlop={6} accessibilityLabel="Paytable">
          <MaterialCommunityIcons name="information-variant" size={22} color={GOLD} />
        </Pressable>
      </View>

      <View style={{ position: 'absolute', top: 0, left: (W - u(U_W)) / 2, width: u(U_W), height: H }} pointerEvents="box-none">
        {/* the wheel under its arch, the name, the board */}
        <View style={box(0, T, U_W, 0)} pointerEvents="none">
          <MoneyWheel ref={wheelRef} k={k} fields={fields} lively={big !== null} onClick={click} />
        </View>
        <Pic source={A.panel} style={box(0, T + PANEL.y, U_W, PANEL.h)} />
        <Pic source={A.logo} style={box(LOGO.x, T + LOGO.y, LOGO.w, LOGO.h)} />
        <View style={[box(PANEL.glass.x, T + PANEL.glass.y, PANEL.glass.w, PANEL.glass.h), styles.center]} pointerEvents="none">
          <Text style={[styles.words, { fontSize: fitSize(words, u(PANEL.glass.w - 20), u(15.5)) }]} numberOfLines={1} testID="mc-words">
            {words}
          </Text>
        </View>
        {BADGES.map((b, i) => {
          const x = U_W / 2 + (i - 2) * PANEL.badgeGap;
          const on = badge === b;
          const at = box(x - 25, T + PANEL.badgeY - 18.5, 50, 37);
          return (
            <React.Fragment key={b}>
              {on ? (
                <Mover clocks={show} tracks={BADGE_LIGHT} box={box(x - 46, T + PANEL.badgeY - 40, 92, 80)}>
                  <Image source={A.halo} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
                </Mover>
              ) : null}
              {on ? (
                <Mover clocks={show} tracks={BADGE} box={at}>
                  <Image source={SYMBOLS[b]!} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
                </Mover>
              ) : (
                <Image source={SYMBOLS[b]!} style={[at, { opacity: badge === null ? 1 : 0.45 }]} resizeMode="stretch" fadeDuration={0} />
              )}
            </React.Fragment>
          );
        })}

        {/* the reels in their gold frame */}
        <Pic source={A.drums} style={box(WINDOW.x, T + WINDOW.y, WINDOW.w, WINDOW.h)} />
        <View style={[box(WINDOW.x, T + WINDOW.y, WINDOW.w, WINDOW.h), { overflow: 'hidden' }]} pointerEvents="none">
          {lineOn ? (
            <Mover clocks={show} tracks={LINE} box={box(0, WINDOW.h / 2 - 40, WINDOW.w, 80)}>
              <Image source={A.band} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
            </Mover>
          ) : null}
          {REELS.map((r, i) => (
            <View key={i} style={box(r.x, WINDOW.h / 2 - ROW * 1.5, r.w, ROW * 3)}>
              <GarudaReel
                ref={reelRefs[i]}
                rows={3}
                initial={START_ROWS[i]}
                width={u(r.w)}
                rowH={u(ROW)}
                imgW={u(i < 3 ? 88 : 84)}
                imgH={u(62)}
                images={SYMBOLS}
                fillers={FILLERS[i]}
                dimmed={dimmed[i]}
                glowing={glowing[i]}
                fast={turbo}
                speed={SPEED}
                testID={`mc-reel-${i}`}
              />
            </View>
          ))}
          <Image source={A.shade} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
        </View>
        <Pic source={A.frame} style={box(0, T + FRAME.y, U_W, FRAME.h)} />

        {/* what is won, and the buttons */}
        <LinearGradient
          colors={['rgba(20,2,2,0)', 'rgba(20,2,2,0.78)', 'rgba(20,2,2,0.9)']}
          locations={[0, 0.25, 1]}
          style={[styles.foot, { top: u(T + MACHINE_H - 8), left: -(W - u(U_W)) / 2, width: W }]}
          pointerEvents="none"
        />
        <View style={[box(16, winY, 380, winH), styles.center]} pointerEvents="none">
          <WinLine ref={winRef} size={u(23 + 4 * roomy)} room={u(372)} />
        </View>

        <RoundButton style={[side(70), locked && { opacity: 0.55 }]} img={A.bet} onPress={() => !locked && setBetOpen(true)} label="Bet" />
        <Text style={[label(70), styles.btnLabel, { fontSize: u(13.5) }]} pointerEvents="none" testID="mc-bet">
          Bet ₹{bet.toLocaleString('en-IN')}
        </Text>

        <Mover clocks={breath} tracks={GLOW} box={box(U_W / 2 - spinW * 0.86, mid - spinW * 0.86, spinW * 1.72, spinW * 1.72)}>
          <Image source={A.halo} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
        </Mover>
        <Pressable
          onPress={onSpin}
          onPressIn={() => show.level('press', 1, 60)}
          onPressOut={() => show.level('press', 0, 120)}
          style={box(U_W / 2 - spinW / 2, spinY, spinW, spinH)}
          accessibilityRole="button"
          accessibilityLabel={autoLeft > 0 ? 'Stop auto spin' : busy ? 'Hurry' : 'Spin'}
          testID="mc-spin"
        >
          <Mover clocks={show} tracks={PRESSED} box={{ left: 0, top: 0, width: u(spinW), height: u(spinH) }}>
            <Image source={autoLeft > 0 ? A.stop : A.spin} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
            {/* the arrow lies on the button, which leans back a little */}
            <View style={[box(spinW * 0.185, spinH * 0.145, spinW * 0.63, spinW * 0.63), { transform: [{ scaleY: 0.93 }] }]}>
              <Runner ref={arrow} look="turns" style={styles.fill}>
                <Image source={A.arrow} style={[styles.fill, autoLeft > 0 && { opacity: 0.35 }]} resizeMode="stretch" fadeDuration={0} />
              </Runner>
            </View>
            {autoLeft > 0 ? (
              <View style={[box(0, spinH * 0.145, spinW, spinW * 0.6), styles.center]}>
                <Text style={[styles.autoCount, { fontSize: u(27) }]}>{autoLeft}</Text>
                <Text style={[styles.autoStop, { fontSize: u(11) }]}>STOP</Text>
              </View>
            ) : null}
          </Mover>
        </Pressable>

        <RoundButton style={side(310)} img={autoLeft > 0 ? A.autoOn : A.auto} onPress={() => (autoLeft > 0 ? setAutoLeft(0) : !busy && setAutoOpen(true))} label="Auto spin" selected={autoLeft > 0} />
        <Text style={[label(310), styles.btnLabel, { fontSize: u(12) }, autoLeft > 0 && { color: GOLD }]} pointerEvents="none">
          {autoLeft > 0 ? 'Stop' : 'Auto'}
        </Text>
        <RoundButton style={side(374)} img={turbo ? A.turboOn : A.turbo} onPress={() => setTurbo((t) => !t)} label="Turbo" selected={turbo} />
        <Text style={[label(374), styles.btnLabel, { fontSize: u(12) }, turbo && { color: GOLD }]} pointerEvents="none">
          {turbo ? 'Turbo ON' : 'Turbo'}
        </Text>

        <View style={[box(56, balY, 300, 22), styles.balance]} pointerEvents="none">
          <Text style={[styles.balLabel, { fontSize: u(14) }]}>Balance</Text>
          <Text style={[styles.balValue, { fontSize: u(15.5) }]} testID="mc-balance">
            {money(shownBalance)}
          </Text>
        </View>

        {burst ? (
          <View style={box(0, T, U_W, 0)} pointerEvents="none">
            {coinsOut.map((c, i) => (
              <Mover key={i} clocks={show} tracks={c.tracks} box={c.box}>
                <Image source={A.coin} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
              </Mover>
            ))}
          </View>
        ) : null}

        {big ? (
          <View style={box(0, T + 90, U_W, 470)} pointerEvents="none">
            <LinearGradient colors={['rgba(24,2,2,0)', 'rgba(24,2,2,0.84)', 'rgba(24,2,2,0.84)', 'rgba(24,2,2,0)']} locations={[0, 0.28, 0.74, 1]} style={styles.fill} />
            <Mover clocks={show} tracks={BIG_RAYS} box={box(-4, 20, 420, 420)}>
              <Image source={A.rays} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
            </Mover>
            <View style={[styles.fill, { overflow: 'hidden' }]}>
              {rain.map((c, i) => (
                <Mover key={i} clocks={show} tracks={c.tracks} box={c.box}>
                  <Image source={A.coin} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
                </Mover>
              ))}
            </View>
            <Mover clocks={show} tracks={BIG_POP} box={box(0, 0, U_W, 470)}>
              <View style={[styles.fill, styles.center]}>
                <Image source={TITLES[big.title]} style={{ width: u(356), height: u(93) }} resizeMode="contain" fadeDuration={0} accessibilityLabel={big.title} />
                <Text style={[styles.bigAmount, { fontSize: fitSize(money(big.amount), u(380), u(44)), marginTop: u(2) }]} testID="mc-big">
                  {money(big.amount)}
                </Text>
                {big.note ? <Text style={[styles.bigNote, { fontSize: u(13), marginTop: u(4) }]}>{big.note}</Text> : null}
              </View>
            </Mover>
          </View>
        ) : null}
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
      <InfoSheet
        visible={panel !== null}
        tab={panel ?? 'pays'}
        onTab={openPanel}
        config={config}
        special={special}
        wheel={fields}
        bet={bet}
        history={history}
        soundOn={soundOn}
        onSound={setSoundEnabled}
        onClose={() => setPanel(null)}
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

function RoundButton({ style, img, onPress, label, selected }: { style: object; img: ImageSourcePropType; onPress: () => void; label: string; selected?: boolean }) {
  return (
    <Pressable onPress={withTapSound(onPress)} style={style} hitSlop={4} accessibilityRole="button" accessibilityLabel={label} accessibilityState={selected === undefined ? undefined : { selected }}>
      <Image source={img} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
    </Pressable>
  );
}

/** What the Home tile shows when its own picture is missing: the top line on the green reels. */
export function MoneyComingTileArt({ size }: { size: number }) {
  const w = size * 0.3;
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, width: size, height: size, backgroundColor: '#7A0C12', alignItems: 'center', justifyContent: 'center' }} pointerEvents="none">
      <View style={{ flexDirection: 'row', backgroundColor: '#078A36', borderWidth: 2, borderColor: GOLD, borderRadius: 6 }}>
        {['10', '00', '0'].map((s, i) => (
          <Image key={i} source={SYMBOLS[s]!} style={{ width: w, height: w * 0.7 }} resizeMode="contain" fadeDuration={0} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#3A0806', overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  center: { alignItems: 'center', justifyContent: 'center' },
  header: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 8, zIndex: 3, paddingBottom: 6 },
  headBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(58,6,8,0.92)', borderWidth: 1, borderColor: 'rgba(255,212,90,0.6)' },
  deposit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    backgroundColor: 'rgba(6,84,36,0.95)',
    borderWidth: 1.2,
    borderColor: 'rgba(255,212,90,0.75)',
  },
  depositText: { color: GOLD, fontWeight: '800', fontSize: 13 },
  words: { color: '#FFE27A', fontWeight: '900', textAlign: 'center', textShadowColor: '#7A1A00', textShadowRadius: 6 },
  foot: { position: 'absolute', height: 2000 },
  winRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  winLabel: { color: GOLD, fontWeight: '900', letterSpacing: 1.5, textShadowColor: '#000', textShadowRadius: 4 },
  winValue: { color: '#FFFFFF', fontWeight: '900', textShadowColor: '#000', textShadowRadius: 5, textShadowOffset: { width: 0, height: 1 } },
  btnLabel: { color: '#FFF3DC', fontWeight: '800', textAlign: 'center', textShadowColor: '#000', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
  autoCount: { color: '#FFF3B0', fontWeight: '900', textShadowColor: '#3A0000', textShadowRadius: 6 },
  autoStop: { color: '#FFFFFF', fontWeight: '900', letterSpacing: 1.5, textShadowColor: '#3A0000', textShadowRadius: 4 },
  balance: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  balLabel: { color: 'rgba(255,222,140,0.92)', fontWeight: '800' },
  balValue: { color: '#FFFFFF', fontWeight: '900' },
  bigAmount: { color: '#FFF1B0', fontWeight: '900', textShadowColor: '#5A1A00', textShadowRadius: 10, textShadowOffset: { width: 0, height: 2 } },
  bigNote: { color: 'rgba(255,243,220,0.85)', fontWeight: '800', letterSpacing: 0.5, textShadowColor: '#000', textShadowRadius: 6 },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    top: '46%',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.86)',
    borderWidth: 1,
    borderColor: 'rgba(255,212,90,0.6)',
    maxWidth: '86%',
    zIndex: 5,
  },
  toastText: { color: '#FFF3DC', fontWeight: '800', fontSize: 13, textAlign: 'center' },
});
