import { useNavigation } from '@react-navigation/native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, ImageSourcePropType, Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../components/AppText';
import TapPressable from '../components/TapPressable';
import { ApiClientError } from '../api/client';
import { KismatTotaConfig, TotaOutcome, TotaRound, TotaSpinRow, fetchKismatTotaConfig, fetchKismatTotaHistory, spinKismatTota } from '../api/backend';
import { useGameState } from '../state/GameStateContext';
import { PlayOptions, SoundSet, setSoundEnabled, useSoundEnabled } from '../sound/engine';
import type { SoundEvent } from '../sound/types';
import { withPopupSound, withTapSound } from '../sound/ui';
import GarudaReel, { Img, ReelHandle } from './garuda/GarudaReel';
import { MelaBet, MelaBetSheet, melaBetTable } from './mangomela/MelaSheets';
import { TOTA_DEFAULTS, TotaInfoSheet, TotaTab } from './kismattota/TotaSheets';
import { CoinShower } from './turbo/TurboFx';
import { AutoSheet, GOLD, INK, money } from './turbo/TurboSheets';
import { winLimit } from '../utils/limits';

/*
 * The fortune-teller slot (working name in kismattota/name.ts): a night in a fortune-teller's tent with a parrot astrologer, five
 * reels of three symbols and ten fixed lines. 3 or more of a kind side by side from the left pay; the Tota (the parrot, WILD) stands
 * in on reels 2-4; 3 or more Kundlis (the scatter) pay anywhere and start free spins where every win is tripled. BUY FREE SPINS
 * starts them at once. The odds are in the backend (kismatTotaEngine.ts); the pictures come from scripts/art/kismattota and the
 * reels, lines, numbers and lights are live.
 */

const A = {
  bg: require('../../assets/kismattota/bg.webp'),
  scene: require('../../assets/kismattota/scene.webp'),
  title: require('../../assets/kismattota/title.webp'),
  frame: require('../../assets/kismattota/frame.webp'),
  reelsBg: require('../../assets/kismattota/reels-bg.webp'),
  panel: require('../../assets/kismattota/panel.webp'),
  spin: require('../../assets/kismattota/spin.webp'),
  spinLit: require('../../assets/kismattota/spin-lit.webp'),
  btn: require('../../assets/kismattota/btn.webp'),
  btnOn: require('../../assets/kismattota/btn-on.webp'),
  buy: require('../../assets/kismattota/buy.webp'),
  plaque: require('../../assets/kismattota/fs-plaque.webp'),
  hit: require('../../assets/kismattota/hit.webp'),
  banner: require('../../assets/kismattota/fs-banner.webp'),
};
/** The symbols by their letter on the server's windows (WSMGCPAKQJT: parrot, kundli, chand, angoothi, kaudi, morpankh, A K Q J 10). */
const IMAGES: Record<string, Img> = {
  W: require('../../assets/kismattota/sym-wild.webp'),
  S: require('../../assets/kismattota/sym-scatter.webp'),
  M: require('../../assets/kismattota/sym-chand.webp'),
  G: require('../../assets/kismattota/sym-angoothi.webp'),
  C: require('../../assets/kismattota/sym-kaudi.webp'),
  P: require('../../assets/kismattota/sym-morpankh.webp'),
  A: require('../../assets/kismattota/sym-a.webp'),
  K: require('../../assets/kismattota/sym-k.webp'),
  Q: require('../../assets/kismattota/sym-q.webp'),
  J: require('../../assets/kismattota/sym-j.webp'),
  T: require('../../assets/kismattota/sym-ten.webp'),
};

// ---------- layout (units of a 412-wide machine, scaled to the phone) ----------
const U_W = 412;
const U_H = 676;
const SCENE_H = 270;
const TITLE = { y: 8, h: 86 };
const BUY = { x: 8, y: 216, w: 104, h: 46 };
const PLAQUE = { x: 8, y: 221, w: 170, h: 36 };
const FRAME_Y = 268;
const REELS = { x: 26, y: FRAME_Y + 16, w: 360, h: 216 };
const CELL = 72;
const PANEL_Y = 512;
const SPIN_C = { x: 206, y: PANEL_Y + 84 };
const BANNER = { x: 26, y: REELS.y + 33, w: 360, h: 150 };
/** The lines' rows on reels 1-5 (the server sends its own in the settings; these are the same). */
const LINES: number[][] = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [1, 2, 2, 2, 1],
  [1, 0, 0, 0, 1],
  [2, 2, 1, 0, 0],
  [0, 0, 1, 2, 2],
  [2, 1, 1, 1, 0],
];
const REEL_COUNT = 5;
const ROW_COUNT = 3;
const DEFAULT_BUY_PRICE = 46.5;
const TOAST_MS = 2200;
const FILLERS = ['J', 'T', 'Q', 'K', 'A', 'P', 'T', 'J', 'C', 'Q', 'G', 'K', 'M', 'A', 'J', 'S', 'W', 'T', 'Q'];
/** Spinning speed in rows a second (normal, turbo). */
const SPEED = { normal: 14, fast: 20 };
/** What the reels show first: a calm window of the real game (no line, no Kundli). */
const START_WINDOW = 'KQJCWAGKTPQJAJT';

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
const reelRows = (window: string, reel: number) => window.slice(reel * ROW_COUNT, reel * ROW_COUNT + ROW_COUNT).split('');

type Big = { title: string; amount: number; note?: string } | null;
type Banner = { kind: 'intro'; spins: number; bought: boolean } | { kind: 'retrigger'; spins: number } | { kind: 'summary'; total: number; spins: number } | null;
type Shown = { line: number; count: number };

export default function KismatTotaScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const { coins, refreshWallet } = useGameState();
  const soundOn = useSoundEnabled();

  const [config, setConfig] = useState<KismatTotaConfig | null>(null);
  const [bet, setBet] = useState<MelaBet>(TOTA_DEFAULTS.bet);
  const [busy, setBusy] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [autoLeft, setAutoLeft] = useState(0);
  const [shownBalance, setShownBalance] = useState(coins);
  const [winShown, setWinShown] = useState(0);
  const [counting, setCounting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [dimmed, setDimmed] = useState<boolean[][]>(none());
  const [glowing, setGlowing] = useState<boolean[][]>(none());
  const [lines, setLines] = useState<Shown[]>([]);
  const [free, setFree] = useState<{ spin: number; of: number } | null>(null);
  const [banner, setBanner] = useState<Banner>(null);
  const [big, setBig] = useState<Big>(null);
  const [panel, setPanel] = useState<TotaTab | null>(null);
  const [history, setHistory] = useState<TotaSpinRow[] | null>(null);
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
  const configRef = useRef<KismatTotaConfig | null>(null);
  configRef.current = config;
  const soundsRef = useRef<SoundSet | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runRef = useRef<(buy?: boolean) => void>(() => {});
  const reelRefs = [useRef<ReelHandle>(null), useRef<ReelHandle>(null), useRef<ReelHandle>(null), useRef<ReelHandle>(null), useRef<ReelHandle>(null)];
  const shownRef = useRef<string[][]>(Array.from({ length: REEL_COUNT }, (_, i) => reelRows(START_WINDOW, i)));
  const pressSpin = useRef(new Animated.Value(0)).current;
  const lineGlow = useRef(new Animated.Value(0)).current;
  const bannerPop = useRef(new Animated.Value(0)).current;
  const shower = useRef(new Animated.Value(0)).current;

  const table = useMemo(() => melaBetTable(config, TOTA_DEFAULTS), [config]);
  const stake = table.amountOf(bet);
  const buyPrice = config?.buyPrice ?? DEFAULT_BUY_PRICE;
  const buyCost = round2(stake * buyPrice);
  const locked = busy || autoLeft > 0;

  // ---------- sounds ----------
  useEffect(() => {
    const set = new SoundSet('kismattota');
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
    fetchKismatTotaConfig()
      .then((c) => mountedRef.current && setConfig(c))
      .catch(() => {});
    return () => {
      mountedRef.current = false;
      if (toastTimer.current) clearTimeout(toastTimer.current);
      if (autoTimer.current) clearTimeout(autoTimer.current);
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

  // ---------- the show ----------
  const clearLights = () => {
    setDimmed(none());
    setGlowing(none());
    setLines([]);
    lineGlow.stopAnimation();
    lineGlow.setValue(0);
  };

  const pause = (ms: number) => wait(quickRef.current ? Math.min(ms, 120) : turboRef.current ? ms * 0.45 : ms);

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

  /** The reels (turning already) stop on the round's window, one by one from the left. */
  const land = useCallback(
    async (round: TotaRound, startedAt: number) => {
      const fast = turboRef.current || quickRef.current;
      await wait(Math.max(0, (fast ? 380 : 900) - (Date.now() - startedAt)));
      const gap = fast ? 90 : 230;
      await Promise.all(Array.from({ length: REEL_COUNT }, (_, i) => reelRefs[i].current?.land(reelRows(round.window, i), i * gap).then(() => play('land'))));
      shownRef.current = Array.from({ length: REEL_COUNT }, (_, i) => reelRows(round.window, i));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [play]
  );

  /** Lights a round's winning lines and Kundlis and counts what it won (`addWin` moves the spin's total on). */
  const showRound = useCallback(
    async (round: TotaRound, addWin: (w: number) => [number, number]) => {
      if (round.win <= 0) return;
      const hits = none();
      const shownLines: Shown[] = [];
      round.lines.forEach((l) => {
        const row = (configRef.current?.lines ?? LINES)[l.line];
        shownLines.push({ line: l.line, count: l.count });
        for (let reel = 0; reel < l.count; reel++) hits[reel][row[reel]] = true;
      });
      if (round.scatterWin > 0) for (let i = 0; i < REEL_COUNT * ROW_COUNT; i++) if (round.window[i] === 'S') hits[Math.floor(i / ROW_COUNT)][i % ROW_COUNT] = true;
      setGlowing(hits);
      setDimmed(hits.map((c) => c.map((x) => !x)));
      setLines(shownLines);
      lineGlow.setValue(0);
      Animated.loop(Animated.sequence([Animated.timing(lineGlow, { toValue: 1, duration: 360, useNativeDriver: true }), Animated.timing(lineGlow, { toValue: 0.4, duration: 360, useNativeDriver: true })]), { iterations: 4 }).start();
      const [from, to] = addWin(round.win);
      play(round.win >= 10 ? 'bigwin' : 'win');
      await countUp(from, to);
      await pause(round.scatterWin > 0 ? 900 : 700);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [countUp, lineGlow, play]
  );

  /** One spin, from the press to the paid win (the paid spin and the free spins, or the bought free spins). */
  const run = useCallback(
    async (buy = false) => {
      const cfg = configRef.current;
      if (busyRef.current) return;
      if (!cfg) {
        showToast('Loading the game…');
        fetchKismatTotaConfig()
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
      setWinShown(0);
      setCounting(false);
      setShownBalance((v) => round2(v - cost));
      play('start');
      if (!buy) reelRefs.forEach((r) => r.current?.start());
      const started = Date.now();

      let outcome: TotaOutcome;
      let paid = 0;
      try {
        const res = await spinKismatTota(b.coin, b.level, buy);
        outcome = res.outcome;
        paid = Number(res.spin.payout);
      } catch (err) {
        if (!buy) reelRefs.forEach((r, i) => r.current?.set(shownRef.current[i]));
        setShownBalance((v) => round2(v + cost));
        setAutoLeft(0);
        showToast(errorMessage(err));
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

      // the paid spin, and the Kundlis that start the free spins
      if (outcome.base) {
        await land(outcome.base, started);
        if (!mountedRef.current) return;
        await showRound(outcome.base, addWin);
        if (!mountedRef.current) return;
        if (outcome.base.scatters >= cfg.scattersToTrigger && outcome.free.length > 0) {
          const hits = none();
          for (let i = 0; i < REEL_COUNT * ROW_COUNT; i++) if (outcome.base.window[i] === 'S') hits[Math.floor(i / ROW_COUNT)][i % ROW_COUNT] = true;
          setGlowing(hits);
          setDimmed(hits.map((c) => c.map((x) => !x)));
          play('special');
          await pause(900);
          clearLights();
        }
      }

      // the free spins
      if (outcome.free.length > 0) {
        let of = buy ? cfg.buyFreeSpins : outcome.base?.awarded ?? cfg.buyFreeSpins;
        popBanner({ kind: 'intro', spins: of, bought: buy });
        await wait(quickRef.current ? 500 : turboRef.current ? 1400 : 2600);
        setBanner(null);
        setFree({ spin: 0, of });
        const before = rupees();
        for (let i = 0; i < outcome.free.length && mountedRef.current; i++) {
          const round = outcome.free[i];
          setFree({ spin: i + 1, of });
          clearLights();
          play('start');
          reelRefs.forEach((r) => r.current?.start());
          await land(round, Date.now());
          if (!mountedRef.current) return;
          await showRound(round, addWin);
          if (!mountedRef.current) return;
          if (round.scatters >= cfg.scattersToTrigger) {
            const hits = none();
            for (let n = 0; n < REEL_COUNT * ROW_COUNT; n++) if (round.window[n] === 'S') hits[Math.floor(n / ROW_COUNT)][n % ROW_COUNT] = true;
            setGlowing(hits);
            setDimmed(hits.map((c) => c.map((x) => !x)));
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
          await pause(round.win > 0 ? 300 : 160);
        }
        if (!mountedRef.current) return;
        clearLights();
        popBanner({ kind: 'summary', total: round2(rupees() - before), spins: outcome.free.length });
        play('cashout');
        await wait(quickRef.current ? 1100 : turboRef.current ? 1600 : 2800);
        setBanner(null);
        setFree(null);
      }

      // the whole spin is paid at once (rounded down, at most the game's limit), then a big win gets its banner
      setWinShown(paid > 0 ? paid : 0);
      setCounting(false);
      const full = floor2(stakeNow * outcome.totalWin);
      const capNote = paid > 0 && paid < full ? `Max win per spin: ${winLimit(paid)}` : undefined;
      if (capNote && paid < stakeNow * 10) showToast(capNote);
      setShownBalance((v) => round2(v + paid));
      refreshWallet().catch(() => {});
      setHistory(null);
      if (paid >= stakeNow * 10) {
        setBig({ title: paid >= stakeNow * 100 ? 'SUPER WIN' : paid >= stakeNow * 30 ? 'MEGA WIN' : 'BIG WIN', amount: paid, note: capNote });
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
        if (next > 0) autoTimer.current = setTimeout(() => mountedRef.current && runRef.current(), turboRef.current ? 250 : 800);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [land, play, popBanner, refreshWallet, showRound, showToast]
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
    run();
  };

  const startAuto = (n: number) => {
    setAutoOpen(false);
    setAutoLeft(n);
    autoRef.current = n;
    run();
  };

  const openPanel = (p: TotaTab) => {
    setPanel(p);
    if (p === 'history') {
      setHistory(null);
      fetchKismatTotaHistory(30)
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
  const cellCenter = (reel: number, row: number) => `${u(CELL * reel + CELL / 2)},${u(CELL * row + CELL / 2)}`;
  const lineRows = config?.lines ?? LINES;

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

      <View style={{ position: 'absolute', top: headerH + Math.max(0, availH - gameH) * 0.4, left: 0, right: 0, alignItems: 'center' }}>
        <View style={{ width: gameW, height: gameH }}>
          {/* the tent and the parrot astrologer */}
          <View style={[box(0, 0, U_W, SCENE_H), { overflow: 'hidden' }]} pointerEvents="none">
            <Image source={A.scene} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
          </View>
          <Pic source={A.title} style={box(0, TITLE.y, U_W, TITLE.h)} />

          {/* BUY FREE SPINS (the free spins' counter while they play) */}
          {free ? (
            <View style={box(PLAQUE.x, PLAQUE.y, PLAQUE.w, PLAQUE.h)} pointerEvents="none">
              <Image source={A.plaque} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
              <View style={[StyleSheet.absoluteFill, styles.center]}>
                <Text style={[styles.plaqueText, { fontSize: u(12.5) }]} testID="kt-free">
                  FREE SPIN {Math.max(1, free.spin)}/{free.of} · ×{config?.freeMultiplier ?? 3}
                </Text>
              </View>
            </View>
          ) : (
            <Pressable
              onPress={withTapSound(() => !locked && setBuyOpen(true))}
              style={[box(BUY.x, BUY.y, BUY.w, BUY.h), locked && { opacity: 0.55 }]}
              accessibilityRole="button"
              accessibilityLabel="Buy free spins"
              testID="kt-buy"
            >
              <Image source={A.buy} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
            </Pressable>
          )}

          {/* the reels */}
          <Pic source={A.reelsBg} style={box(REELS.x, REELS.y, REELS.w, REELS.h)} />
          <View style={[box(REELS.x, REELS.y, REELS.w, REELS.h), { flexDirection: 'row' }]}>
            {Array.from({ length: REEL_COUNT }, (_, r) => (
              <GarudaReel
                key={r}
                ref={reelRefs[r]}
                rows={ROW_COUNT}
                initial={reelRows(START_WINDOW, r)}
                width={u(CELL)}
                rowH={u(CELL)}
                imgW={u(CELL)}
                imgH={u(CELL)}
                images={IMAGES}
                fillers={FILLERS}
                dimmed={dimmed[r]}
                glowing={glowing[r]}
                fast={turbo}
                speed={SPEED}
                testID={`kt-reel-${r}`}
              />
            ))}
          </View>
          <Pic source={A.frame} style={box(0, FRAME_Y, U_W, 250)} />

          {/* the winning cells and lines */}
          {lines.length > 0 || glowing.some((c) => c.some(Boolean)) ? (
            <Animated.View style={[box(REELS.x, REELS.y, REELS.w, REELS.h), { opacity: lineGlow }]} pointerEvents="none">
              {glowing.map((col, reel) =>
                col.map((on, row) =>
                  on ? <Image key={`h${reel}-${row}`} source={A.hit} style={box(reel * CELL - 2, row * CELL - 2, CELL + 4, CELL + 4)} resizeMode="stretch" fadeDuration={0} /> : null
                )
              )}
              <Svg width={u(REELS.w)} height={u(REELS.h)}>
                {lines.map((l) => (
                  <Polyline
                    key={`s${l.line}`}
                    points={Array.from({ length: l.count }, (_, reel) => cellCenter(reel, lineRows[l.line][reel])).join(' ')}
                    fill="none"
                    stroke="#2a0a4a"
                    strokeWidth={u(6)}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    opacity={0.55}
                  />
                ))}
                {lines.map((l) => (
                  <Polyline
                    key={`l${l.line}`}
                    points={Array.from({ length: l.count }, (_, reel) => cellCenter(reel, lineRows[l.line][reel])).join(' ')}
                    fill="none"
                    stroke="#FFE27A"
                    strokeWidth={u(3)}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                ))}
              </Svg>
            </Animated.View>
          ) : null}

          {/* what the spin is winning */}
          {counting && winShown > 0 ? (
            <View style={[box(REELS.x, REELS.y + REELS.h / 2 - 34, REELS.w, 68), styles.center]} pointerEvents="none">
              <Text style={[styles.reelWin, { fontSize: u(40) }]} testID="kt-reelwin">
                {winShown.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </Text>
            </View>
          ) : null}

          {/* the control deck */}
          <Pic source={A.panel} style={box(0, PANEL_Y, U_W, 162)} />
          <View style={[box(96, PANEL_Y + 11, 220, 28), styles.plate]} pointerEvents="none">
            <Text style={[styles.winLabel, { fontSize: u(14) }]}>WIN</Text>
            <Text style={[styles.winValue, { fontSize: u(16) }]} testID="kt-win">
              {money(winShown)}
            </Text>
          </View>
          <View style={[box(106, PANEL_Y + 130, 200, 26), styles.plate]} pointerEvents="none">
            <Text style={[styles.balLabel, { fontSize: u(13) }]}>Balance</Text>
            <Text style={[styles.balValue, { fontSize: u(14.5) }]} testID="kt-balance">
              {money(shownBalance)}
            </Text>
          </View>

          <RoundButton style={box(SPIN_C.x - 162 - 28, SPIN_C.y - 28, 56, 56)} img={A.btn} icon="information-variant" size={u(26)} onPress={() => openPanel('pays')} label="Paytable" />
          <RoundButton style={[box(SPIN_C.x - 94 - 28, SPIN_C.y - 28, 56, 56), locked && { opacity: 0.6 }]} img={A.btn} icon="layers" size={u(25)} onPress={() => !locked && setBetOpen(true)} label="Bet" />
          <Text style={[box(SPIN_C.x - 94 - 44, SPIN_C.y + 30, 88, 18), styles.btnLabel, { fontSize: u(11.5) }]} pointerEvents="none" testID="kt-bet">
            Bet {money(stake).replace('.00', '')}
          </Text>

          <Pressable
            onPress={onSpin}
            onPressIn={() => Animated.timing(pressSpin, { toValue: 1, duration: 60, useNativeDriver: true }).start()}
            onPressOut={() => Animated.timing(pressSpin, { toValue: 0, duration: 120, useNativeDriver: true }).start()}
            style={box(SPIN_C.x - 48, SPIN_C.y - 48, 96, 96)}
            accessibilityRole="button"
            accessibilityLabel={busy ? 'Hurry' : autoLeft > 0 ? 'Stop auto spin' : 'Spin'}
            testID="kt-spin"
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

          <RoundButton style={box(SPIN_C.x + 94 - 28, SPIN_C.y - 28, 56, 56)} img={autoLeft > 0 ? A.btnOn : A.btn} icon="autorenew" size={u(25)} dark={autoLeft > 0} onPress={() => (autoLeft > 0 ? setAutoLeft(0) : !busy && setAutoOpen(true))} label="Auto spin" />
          <RoundButton style={box(SPIN_C.x + 162 - 28, SPIN_C.y - 28, 56, 56)} img={turbo ? A.btnOn : A.btn} icon="flash" size={u(26)} dark={turbo} onPress={() => setTurbo((t) => !t)} label="Turbo" selected={turbo} />
          <Text style={[box(SPIN_C.x + 94 - 44, SPIN_C.y + 30, 156, 18), styles.btnLabel, { fontSize: u(10.5), color: 'rgba(255,243,220,0.7)' }]} pointerEvents="none">
            {autoLeft > 0 ? 'Auto · tap to stop' : turbo ? 'Auto · Turbo ON' : 'Auto · Turbo'}
          </Text>

          {/* the free spins' banners */}
          {banner ? (
            <Animated.View
              style={[box(BANNER.x, BANNER.y, BANNER.w, BANNER.h), { opacity: bannerPop, transform: [{ scale: bannerPop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }]}
              pointerEvents="none"
              testID="kt-banner"
            >
              <Image source={A.banner} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
              <View style={{ position: 'absolute', left: u(30), right: u(30), top: u(66), bottom: u(8), alignItems: 'center', justifyContent: 'center' }}>
                {banner.kind === 'summary' ? (
                  <>
                    <Text style={[styles.bannerSmall, { fontSize: u(12) }]}>TOTAL WIN</Text>
                    <Text style={[styles.bannerBig, { fontSize: u(30) }]} testID="kt-banner-total">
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
                    <Text style={[styles.bannerSmall, { fontSize: u(11.5) }]}>{banner.bought ? 'BOUGHT · ' : ''}every win ×{config?.freeMultiplier ?? 3}</Text>
                  </>
                )}
              </View>
            </Animated.View>
          ) : null}

          {big ? (
            <View style={[box(0, 190, U_W, 400), styles.center]} pointerEvents="none">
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
        defaults={TOTA_DEFAULTS}
        theme={BET_THEME}
        testPrefix="kt"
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
              Start {config?.buyFreeSpins ?? 10} free spins at once. Every win in the free spins is multiplied by {config?.freeMultiplier ?? 3}; 3 or more Kundlis in them add more free spins.
            </Text>
            <View style={styles.costRow}>
              <Text style={styles.costLabel}>Price</Text>
              <View style={{ flex: 1, alignItems: 'flex-end' }}>
                <Text style={styles.costValue}>{money(buyCost)}</Text>
                <Text style={styles.costSub}>
                  {buyPrice}× your {money(stake)} bet
                </Text>
              </View>
            </View>
            <Text style={styles.cardNote}>Bought free spins return {config ? `${config.buyRtpPercent}%` : 'about 90%'} of their price over time.</Text>
            <TapPressable
              onPress={() => {
                setBuyOpen(false);
                if (buyCost > shownBalance) showToast('Not enough balance');
                else run(true);
              }}
              style={[styles.confirm, buyCost > shownBalance && { opacity: 0.5 }]}
              accessibilityLabel="Buy the free spins"
              testID="kt-buy-confirm"
            >
              <Text style={styles.confirmText}>BUY · {money(buyCost)}</Text>
            </TapPressable>
          </TapPressable>
        </TapPressable>
      </Modal>

      <TotaInfoSheet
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

const BET_THEME = { bg: '#150A2E', bgClear: 'rgba(21,10,46,0)', accent: '#FFC83A', accentSoft: 'rgba(255,200,58,0.16)', confirm: ['#FFE27A', '#FFC83A', '#D98A12'] as [string, string, string] };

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
        <MaterialCommunityIcons name={icon} size={size} color={dark ? '#2A0A4A' : '#FFE9A8'} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0c0420' },
  bg: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  center: { alignItems: 'center', justifyContent: 'center' },
  header: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 8, zIndex: 3, backgroundColor: 'rgba(18,6,40,0.86)', borderBottomWidth: 1, borderBottomColor: 'rgba(255,200,58,0.3)' },
  headBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(48,20,86,0.9)', borderWidth: 1, borderColor: 'rgba(255,200,58,0.55)' },
  deposit: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: 'rgba(86,30,110,0.9)', borderWidth: 1.2, borderColor: 'rgba(255,200,58,0.7)' },
  depositText: { color: GOLD, fontWeight: '800', fontSize: 13 },
  plate: { position: 'absolute', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  winLabel: { color: GOLD, fontWeight: '900', letterSpacing: 1.5, textShadowColor: '#000', textShadowRadius: 4 },
  winValue: { color: '#FFFFFF', fontWeight: '900', textShadowColor: '#000', textShadowRadius: 4 },
  balLabel: { color: 'rgba(255,214,120,0.9)', fontWeight: '800', fontStyle: 'italic' },
  balValue: { color: '#FFFFFF', fontWeight: '800' },
  btnLabel: { color: '#FFF3DC', fontWeight: '800', textAlign: 'center', textShadowColor: '#000', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
  plaqueText: { color: '#FFE27A', fontWeight: '900', letterSpacing: 0.6, textShadowColor: '#000', textShadowRadius: 4 },
  autoCount: { color: '#FFF3B0', fontWeight: '900', textShadowColor: '#000', textShadowRadius: 6 },
  reelWin: { color: '#FFE27A', fontWeight: '900', textShadowColor: '#000', textShadowRadius: 8, textShadowOffset: { width: 0, height: 2 } },
  bannerBig: { color: '#FFE27A', fontWeight: '900', textShadowColor: '#000', textShadowRadius: 8, textShadowOffset: { width: 0, height: 2 } },
  bannerSmall: { color: '#FFF3DC', fontWeight: '800', letterSpacing: 1, textAlign: 'center', textShadowColor: '#000', textShadowRadius: 4 },
  bigBack: { position: 'absolute', backgroundColor: 'rgba(14,4,30,0.74)', shadowColor: '#000', shadowOpacity: 0.9, shadowRadius: 30, shadowOffset: { width: 0, height: 0 } },
  bigTitle: { color: GOLD, fontWeight: '900', letterSpacing: 4, textShadowColor: '#3A0A5A', textShadowRadius: 10 },
  bigAmount: { color: '#FFFFFF', fontWeight: '900', textShadowColor: '#000', textShadowRadius: 8 },
  bigNote: { color: 'rgba(255,243,220,0.85)', fontWeight: '800', letterSpacing: 0.5, textShadowColor: '#000', textShadowRadius: 6 },
  toast: { position: 'absolute', alignSelf: 'center', top: '46%', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.86)', borderWidth: 1, borderColor: 'rgba(255,200,58,0.6)', maxWidth: '86%', zIndex: 5 },
  toastText: { color: INK, fontSize: 14, fontWeight: '800', textAlign: 'center' },
  // buy sheet
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.74)', alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: 18, backgroundColor: '#150A2E', borderWidth: 1.5, borderColor: 'rgba(255,200,58,0.75)', padding: 16 },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { color: GOLD, fontWeight: '900', fontSize: 16, letterSpacing: 1.4 },
  cardText: { color: 'rgba(255,243,220,0.9)', fontSize: 13, lineHeight: 20, fontWeight: '600', marginTop: 10 },
  costRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, padding: 10, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,200,58,0.25)' },
  costLabel: { color: 'rgba(255,214,120,0.9)', fontWeight: '800', fontSize: 13 },
  costValue: { color: '#FFFFFF', fontWeight: '900', fontSize: 16 },
  costSub: { color: 'rgba(255,243,220,0.55)', fontWeight: '700', fontSize: 11 },
  cardNote: { color: 'rgba(255,243,220,0.55)', fontSize: 11, marginTop: 8, fontWeight: '600' },
  confirm: { marginTop: 14, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFC83A' },
  confirmText: { color: '#2A0A4A', fontWeight: '900', fontSize: 16, letterSpacing: 0.6 },
});
