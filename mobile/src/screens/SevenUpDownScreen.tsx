import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiClientError } from '../api/client';
import {
  SevenUpDownArea,
  SevenUpDownConfig,
  SevenUpDownHistoryEntry,
  SevenUpDownRoundView,
  cancelSevenUpDownBets,
  fetchSevenUpDownConfig,
  fetchSevenUpDownCurrent,
  fetchSevenUpDownHistory,
  fetchSevenUpDownMyRound,
  placeSevenUpDownBets,
} from '../api/backend';
import { Text } from '../components/AppText';
import ResultRuleNotice, { ResultRuleButton } from '../components/ResultRuleNotice';
import { AVATARS } from '../data/avatars';
import { RootStackParamList } from '../navigation/types';
import { playFor } from '../sound/engine';
import { playChipBet, withPopupSound, withTapSound } from '../sound/ui';
import { useBetCalls } from '../sound/useBetCalls';
import { useAuth } from '../state/AuthContext';
import { useGameState } from '../state/GameStateContext';
import { winLimit } from '../utils/limits';
import { ART, CHIPS } from './sevenupdown/art';
import { DiceStage, Pair } from './sevenupdown/DiceStage';
import { CREAM, GOLD, WOOD, areaWins, round2, shortAmount } from './sevenupdown/look';
import { BetBand, BigBox, COLUMNS, Cell, Clock, FILL, Flight, FlyingChip, Medal, Mood, Roadmap, RoundButton, Strip, WinPlate, stripHeight } from './sevenupdown/Parts';

const CHIP_VALUES = [1, 5, 10, 50, 100, 500];
const DEFAULT_CHIP = 10;

// Shown when the config hasn't loaded yet — same formula as the server
// (rtp * 36 / ways, rounded down at 98% RTP: the fair odds less the 2% tax).
const FALLBACK_MULTIPLIERS: Record<SevenUpDownArea, number> = {
  DOWN: 2.35,
  SEVEN: 5.88,
  UP: 2.35,
  N2: 35.28,
  N3: 17.64,
  N4: 11.76,
  N5: 8.82,
  N6: 7.05,
  N8: 7.05,
  N9: 8.82,
  N10: 11.76,
  N11: 17.64,
  N12: 35.28,
};

const BIG: ('DOWN' | 'SEVEN' | 'UP')[] = ['DOWN', 'SEVEN', 'UP'];
/** How the three large boxes share the width. */
const SHARE = { DOWN: 35 / 96, SEVEN: 26 / 96, UP: 35 / 96 };
const NUMBERS = [
  [2, 3, 4, 5, 6],
  [8, 9, 10, 11, 12],
];
const PAD = 8;
const GAP = 6;
const WIN_CARD_MS = 3000;
/** How long the "Bet Now" / "Bet Locked" banner stays (before it leaves): with its 0.36 s in and 0.26 s out about as long as the spoken calls (1.6 s and 1.9 s). */
const BANNER_MS = 1300;
/** Where the middle of that banner is on the large boxes (0 = their top edge, 1 = their bottom edge). */
const BANNER_AT = 0.4;
const TOAST_MS = 1600;

function errorMessage(err: unknown): string {
  return err instanceof ApiClientError ? err.message : 'Network error — please try again.';
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

type PlacedChip = { key: number; area: SevenUpDownArea; amount: number; id?: string };

export default function SevenUpDownScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const windowSize = useWindowDimensions();
  const { coins, refreshWallet } = useGameState();
  const { phone, avatarId } = useAuth();

  const [room, setRoom] = useState<{ w: number; h: number } | null>(null);
  const [config, setConfig] = useState<SevenUpDownConfig | null>(null);
  const [view, setView] = useState<SevenUpDownRoundView | null>(null);
  const [history, setHistory] = useState<SevenUpDownHistoryEntry[]>([]);
  const [chips, setChips] = useState<PlacedChip[]>([]);
  const [selectedChip, setSelectedChip] = useState(DEFAULT_CHIP);
  const [chipPickerOpen, setChipPickerOpen] = useState(false);
  const [roadOpen, setRoadOpen] = useState(false);
  const [win, setWin] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [flights, setFlights] = useState<Flight[]>([]);
  /** The round whose dice have come to rest on the screen: only then its result is shown anywhere. */
  const [landed, setLanded] = useState<string | null>(null);
  const [lastDice, setLastDice] = useState<Pair | null>(null);
  const [, setPhaseTick] = useState(0);

  const offsetRef = useRef(0);
  const periodRef = useRef<string | null>(null);
  const resultHandledRef = useRef<string | null>(null);
  const chipsRef = useRef<PlacedChip[]>([]);
  chipsRef.current = chips;
  const lastRoundRef = useRef<{ area: SevenUpDownArea; amount: number }[]>([]);
  const idMapRef = useRef(new Map<number, string>());
  const keyRef = useRef(1);
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const mountedRef = useRef(true);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bannerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** The spoken "Bet now" / "Bet locked" that go with the banners, once for each round. */
  const betCalls = useBetCalls();

  const bannerAnim = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0.1)).current;

  const multipliers = config?.multipliers ?? FALLBACK_MULTIPLIERS;
  const minStake = config?.minStake ?? 1;
  const maxStake = config?.maxStake ?? 100000;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), TOAST_MS);
  }, []);

  /** The banner of the start ("Bet Now") and the end ("Bet Locked") of betting: it opens over the large boxes, shows its text, and closes. */
  const showBanner = useCallback(
    (text: string) => {
      setBanner(text);
      bannerAnim.setValue(0);
      Animated.timing(bannerAnim, { toValue: 1, duration: 360, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
      if (bannerTimer.current) clearTimeout(bannerTimer.current);
      bannerTimer.current = setTimeout(() => {
        Animated.timing(bannerAnim, { toValue: 2, duration: 260, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => mountedRef.current && setBanner(null));
      }, BANNER_MS);
    },
    [bannerAnim],
  );

  const enqueue = useCallback((op: () => Promise<void>) => {
    queueRef.current = queueRef.current.then(op).catch(() => {});
  }, []);

  const loadHistory = useCallback(() => {
    fetchSevenUpDownHistory(100)
      .then((h) => mountedRef.current && setHistory(h))
      .catch(() => {});
  }, []);

  const syncMyRound = useCallback(() => {
    fetchSevenUpDownMyRound()
      .then((res) => {
        if (!mountedRef.current || res.periodNumber !== periodRef.current) return;
        const synced = res.bets.map((b) => {
          const key = keyRef.current++;
          idMapRef.current.set(key, b.id);
          return { key, area: b.area, amount: Number(b.amount), id: b.id };
        });
        setChips(synced);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    fetchSevenUpDownConfig()
      .then(setConfig)
      .catch(() => {});
    loadHistory();
    return () => {
      mountedRef.current = false;
      if (toastTimer.current) clearTimeout(toastTimer.current);
      if (bannerTimer.current) clearTimeout(bannerTimer.current);
    };
  }, [loadHistory]);

  // Round polling: chained so slow responses never overlap. Near the end of a phase the next question is asked just after that moment, so
  // the answer with the new phase (and the dice) is here as early as it can be.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let alive = true;
    let first = true;
    const loop = async () => {
      let delay = 800;
      try {
        const sentAt = Date.now();
        const v = await fetchSevenUpDownCurrent();
        const receivedAt = Date.now();
        if (!alive) return;
        const measured = new Date(v.serverTime).getTime() - (sentAt + receivedAt) / 2;
        offsetRef.current = first ? measured : offsetRef.current * 0.7 + measured * 0.3;
        if (first) {
          first = false;
          periodRef.current = v.periodNumber;
          // Opened while a result is shown: the dice already lie there.
          if (v.phase === 'RESULT') setLanded(v.periodNumber);
          syncMyRound();
        }
        setView(v);
        const srvNow = Date.now() + offsetRef.current;
        const [betEnd, result, end] = [v.betEndTime, v.resultTime, v.endTime].map((t) => new Date(t).getTime());
        const next = [betEnd, result, end].find((t) => t > srvNow);
        if ((srvNow >= result && v.phase !== 'RESULT') || next === undefined) delay = 150;
        else if (next - srvNow < 1200) delay = Math.max(60, next - srvNow + 25);
      } catch {
        delay = 1500;
      }
      if (alive) timer = setTimeout(loop, delay);
    };
    loop();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [syncMyRound]);

  /** The result of a round that the server has given but the dice have not shown yet. */
  const dueRef = useRef<SevenUpDownHistoryEntry | null>(null);

  const openedRef = useRef(true);
  /** Shows a result everywhere (once): it goes into the history, and this player's winnings are asked for. */
  const reveal = useCallback(() => {
    const due = dueRef.current;
    if (!due || resultHandledRef.current === due.periodNumber) return;
    resultHandledRef.current = due.periodNumber;
    dueRef.current = null;
    setHistory((h) => (h[0]?.periodNumber === due.periodNumber ? h : [due, ...h].slice(0, 100)));
    // (Just opened with the result on the table: the bets of this round may still be on their way, so the server is asked anyway.)
    const opened = openedRef.current;
    openedRef.current = false;
    if (chipsRef.current.length === 0 && !opened) return;
    // Let queued placements finish first so every bet is counted.
    enqueue(async () => {
      try {
        const res = await fetchSevenUpDownMyRound(due.periodNumber);
        const won = round2(res.bets.reduce((sum, b) => sum + Number(b.payout), 0));
        if (mountedRef.current && won > 0) setWin(won);
      } catch {
        // Winnings still land in the wallet; the card is just skipped.
      }
      refreshWallet();
    });
  }, [enqueue, refreshWallet]);

  // New round: last round's chips become the "again" set.
  useEffect(() => {
    if (!view) return;
    if (periodRef.current !== null && periodRef.current !== view.periodNumber) {
      reveal(); // (only when the dice of the last round never got to rest: a slow connection)
      if (resultHandledRef.current !== periodRef.current) {
        // The result of the last round was never seen here (the app was away).
        loadHistory();
        refreshWallet();
      }
      const placed = chipsRef.current.filter((c) => c.id);
      if (placed.length > 0) lastRoundRef.current = placed.map((c) => ({ area: c.area, amount: c.amount }));
      setChips([]);
      idMapRef.current.clear();
      // Betting opens on a new round: the banner and the voice say so.
      showBanner('Bet Now');
      betCalls.open(view.periodNumber);
    }
    periodRef.current = view.periodNumber;
  }, [view, showBanner, betCalls, reveal, loadHistory, refreshWallet]);

  // Re-render exactly when betting closes / the dice are due locally.
  useEffect(() => {
    if (!view) return;
    const srvNow = Date.now() + offsetRef.current;
    const period = view.periodNumber;
    const ids = [view.betEndTime, view.resultTime].map((t, i) => {
      const wait = new Date(t).getTime() - srvNow;
      return wait > 0
        ? setTimeout(() => {
            setPhaseTick((x) => x + 1);
            // Betting closes: the "Bet Locked" banner and the voice say so.
            if (i === 0) {
              showBanner('Bet Locked');
              betCalls.close(period);
            }
          }, wait + 20)
        : null;
    });
    return () => ids.forEach((id) => id && clearTimeout(id));
  }, [view, showBanner, betCalls]);

  const srvNow = Date.now() + offsetRef.current;
  const betEndMs = view ? new Date(view.betEndTime).getTime() : 0;
  const bettingOpen = !!view && srvNow < betEndMs;
  const period = view?.periodNumber ?? null;
  const given = !bettingOpen && view?.phase === 'RESULT' ? view.dice : null;
  const [d1, d2] = [given?.[0] ?? 0, given?.[1] ?? 0];
  const known = useMemo<Pair | null>(() => (d1 && d2 ? [d1, d2] : null), [d1, d2]);
  /** The result may be seen: it is known and the dice lie still. */
  const resultTotal = known && landed === period ? (view?.total ?? null) : null;
  const rolling = !!view && !bettingOpen && landed !== period;

  // A result arrived: it is kept until the dice have shown it.
  useEffect(() => {
    if (!view || view.phase !== 'RESULT' || !view.dice || view.total == null) return;
    if (resultHandledRef.current === view.periodNumber) return;
    dueRef.current = { periodNumber: view.periodNumber, dice1: view.dice[0], dice2: view.dice[1], total: view.total };
    setLastDice((d) => (d && d[0] === view.dice![0] && d[1] === view.dice![1] ? d : [view.dice![0], view.dice![1]]));
    if (landed === view.periodNumber) reveal();
  }, [view, landed, reveal]);

  const onLanded = useCallback(() => setLanded(periodRef.current), []);
  const onHeard = useCallback(() => playFor('sevenupdown', 'land'), []);
  /** A late result: the rattle goes on as long as the dice do. */
  const onAgain = useCallback(() => playFor('sevenupdown', 'reveal', { from: 0.85 }), []);

  useEffect(() => {
    if (win === null) return;
    const id = setTimeout(() => setWin(null), WIN_CARD_MS);
    return () => clearTimeout(id);
  }, [win]);

  // The winning boxes pulse.
  useEffect(() => {
    if (resultTotal === null) return;
    const pulse = Animated.loop(
      Animated.sequence([Animated.timing(glow, { toValue: 0.42, duration: 380, useNativeDriver: true }), Animated.timing(glow, { toValue: 0.06, duration: 380, useNativeDriver: true })]),
    );
    pulse.start();
    return () => pulse.stop();
  }, [resultTotal, glow]);

  const areaTotals = useMemo(() => {
    const m: Partial<Record<SevenUpDownArea, number>> = {};
    for (const c of chips) m[c.area] = round2((m[c.area] ?? 0) + c.amount);
    return m;
  }, [chips]);
  const myTotal = useMemo(() => round2(chips.reduce((s, c) => s + c.amount, 0)), [chips]);
  const unconfirmed = useMemo(() => round2(chips.filter((c) => !c.id).reduce((s, c) => s + c.amount, 0)), [chips]);
  const displayBalance = Math.max(0, round2(coins - unconfirmed));

  // ---------- sizes ----------
  const W = room?.w ?? windowSize.width;
  const H = room?.h ?? windowSize.height;
  /** The width of the board: the whole phone, and a phone's width in the middle of a wide screen. */
  const M = Math.min(W, 500);
  const u = M / 412;
  const size = useMemo(() => {
    const head = insets.top + 50;
    const free = H - head - insets.bottom;
    const bar = Math.round(clamp(34 * u, 30, 38));
    const big = Math.round(clamp(free * 0.165, 74, 140 * u));
    const cell = Math.round(clamp(free * 0.078, 36, 66 * u));
    const balance = Math.round(clamp(free * 0.038, 24, 32));
    const controls = Math.round(clamp(free * 0.122, 66, 104 * u));
    const board = PAD + big + GAP + 2 * cell + 2 + balance;
    const stage = Math.max(150, free - bar - board - controls);
    const stripW = Math.min(W - 16, M - 16);
    const strip = 7 + stripHeight(stripW);
    const k = clamp((stage - strip - 2) / 229, 0.4, 1.28 * Math.max(1, u));
    const spare = Math.max(0, stage - strip - 229 * k);
    return { head, bar, big, cell, balance, controls, board, stage, stripW, k, cx: W / 2, cy: stage - 89 * k - spare * 0.36, left: (W - M) / 2 };
  }, [H, M, W, insets.bottom, insets.top, u]);
  const inner = M - 2 * PAD - 2 * GAP;
  const cellW = (M - 2 * PAD - 1) / 5;
  const boardTop = size.head + size.stage + size.bar;
  /** Sizes in the row of buttons, which is lower on a short phone. */
  const b = Math.min(u, size.controls / 92);
  const hand = { x: size.left + M * 0.514, y: boardTop + size.board + size.controls - 44 * b };

  /** The middle of a box on the screen: where a chip flies to. */
  const spotRef = useRef<(area: SevenUpDownArea) => { x: number; y: number }>(() => ({ x: 0, y: 0 }));
  spotRef.current = (area) => {
    const x0 = size.left + PAD;
    if (area === 'DOWN') return { x: x0 + inner * SHARE.DOWN * 0.78, y: boardTop + PAD + size.big * 0.78 };
    if (area === 'SEVEN') return { x: x0 + inner * (SHARE.DOWN + SHARE.SEVEN * 0.74) + GAP, y: boardTop + PAD + size.big * 0.78 };
    if (area === 'UP') return { x: x0 + inner * (1 - SHARE.UP * 0.22) + 2 * GAP, y: boardTop + PAD + size.big * 0.78 };
    const n = Number(area.slice(1));
    const row = n > 7 ? 1 : 0;
    return { x: x0 + cellW * (n - (row ? 8 : 2) + 0.8), y: boardTop + PAD + size.big + GAP + size.cell * (row + 0.3) };
  };
  const handRef = useRef(hand);
  handRef.current = hand;

  const flightDone = useCallback((key: number) => setFlights((f) => f.filter((q) => q.key !== key)), []);
  /** The chips of these bets fly from the hand to their boxes (only when the bets are taken). */
  const throwChips = useCallback((entries: { area: SevenUpDownArea; amount: number }[]) => {
    const from = handRef.current;
    const added = entries.slice(0, 8).map((e) => {
      const to = spotRef.current(e.area);
      return { key: keyRef.current++, value: CHIPS[e.amount] ? e.amount : 0, x0: from.x, y0: from.y, x1: to.x, y1: to.y };
    });
    setFlights((f) => [...f.slice(-12), ...added]);
  }, []);

  const placeChips = useCallback(
    (entries: { area: SevenUpDownArea; amount: number }[]) => {
      if (entries.length === 0) return;
      if (!bettingOpenRef.current) {
        showToast('Betting closed — wait for the next round');
        return;
      }
      const cost = round2(entries.reduce((s, e) => s + e.amount, 0));
      if (cost > displayBalanceRef.current) {
        showToast('Insufficient balance');
        return;
      }
      const totals = { ...areaTotalsRef.current };
      for (const e of entries) {
        totals[e.area] = round2((totals[e.area] ?? 0) + e.amount);
        if ((totals[e.area] ?? 0) > maxStakeRef.current) {
          showToast(`Max bet per box is ₹${maxStakeRef.current}`);
          return;
        }
      }
      const added: PlacedChip[] = entries.map((e) => ({ key: keyRef.current++, area: e.area, amount: e.amount }));
      const keys = new Set(added.map((c) => c.key));
      setChips((prev) => [...prev, ...added]);
      playChipBet();
      throwChips(entries);
      enqueue(async () => {
        try {
          const res = await placeSevenUpDownBets(entries);
          res.bets.forEach((b, i) => idMapRef.current.set(added[i].key, b.id));
          if (mountedRef.current) {
            setChips((prev) => prev.map((c) => (keys.has(c.key) ? { ...c, id: idMapRef.current.get(c.key) } : c)));
          }
          refreshWallet();
        } catch (err) {
          if (mountedRef.current) {
            setChips((prev) => prev.filter((c) => !keys.has(c.key)));
            showToast(errorMessage(err));
          }
        }
      });
    },
    [enqueue, refreshWallet, showToast, throwChips],
  );

  // Refs so the memoised tap handler always sees current values.
  const bettingOpenRef = useRef(bettingOpen);
  bettingOpenRef.current = bettingOpen;
  const displayBalanceRef = useRef(displayBalance);
  displayBalanceRef.current = displayBalance;
  const areaTotalsRef = useRef(areaTotals);
  areaTotalsRef.current = areaTotals;
  const maxStakeRef = useRef(maxStake);
  maxStakeRef.current = maxStake;
  const selectedChipRef = useRef(selectedChip);
  selectedChipRef.current = selectedChip;

  const onAreaPress = useCallback(
    (area: SevenUpDownArea) => {
      setChipPickerOpen(false);
      placeChips([{ area, amount: selectedChipRef.current }]);
    },
    [placeChips],
  );

  const undo = () => {
    const last = chips[chips.length - 1];
    if (!last) return;
    if (!bettingOpen) return showToast('Betting closed');
    setChips((prev) => prev.slice(0, -1));
    enqueue(async () => {
      const id = idMapRef.current.get(last.key);
      if (!id) return;
      try {
        await cancelSevenUpDownBets([id]);
        refreshWallet();
      } catch (err) {
        if (mountedRef.current) {
          showToast(errorMessage(err));
          syncMyRound();
        }
      }
    });
  };

  const clearAll = () => {
    if (chips.length === 0) return;
    if (!bettingOpen) return showToast('Betting closed');
    setChips([]);
    enqueue(async () => {
      try {
        await cancelSevenUpDownBets();
        refreshWallet();
      } catch (err) {
        if (mountedRef.current) {
          showToast(errorMessage(err));
          syncMyRound();
        }
      }
    });
  };

  const aggregate = (list: { area: SevenUpDownArea; amount: number }[]) => {
    const m = new Map<SevenUpDownArea, number>();
    for (const c of list) m.set(c.area, round2((m.get(c.area) ?? 0) + c.amount));
    return [...m.entries()].map(([area, amount]) => ({ area, amount }));
  };

  const double = () => {
    if (chips.length === 0) return showToast('Place a bet first');
    placeChips(aggregate(chips));
  };

  const again = () => {
    if (lastRoundRef.current.length === 0) return showToast('No bets from the last round');
    placeChips(aggregate(lastRoundRef.current));
  };

  const recent = useMemo(() => history.slice(0, COLUMNS).reverse(), [history]);
  const stats = useMemo(() => {
    const n = history.length;
    if (n === 0) return null;
    const down = history.filter((h) => h.total <= 6).length;
    const seven = history.filter((h) => h.total === 7).length;
    return {
      down: Math.round((down / n) * 100),
      up: Math.round(((n - down - seven) / n) * 100),
      seven: Math.round((seven / n) * 100),
      n,
    };
  }, [history]);

  const mood = (area: SevenUpDownArea): Mood => (bettingOpen || !view ? 'open' : resultTotal === null ? 'shut' : areaWins(area, resultTotal) ? 'win' : 'lose');
  const statusText = !view || bettingOpen ? 'PLACE YOUR BETS' : resultTotal === null ? 'NO MORE BETS' : `RESULT ${resultTotal}`;
  const before = history[0];
  const lying = useMemo<Pair | null>(() => lastDice ?? (before ? [before.dice1, before.dice2] : null), [lastDice, before]);
  const clockSize = clamp(68 * u, 54, 76);
  const clockAt = { position: 'absolute' as const, right: size.left + 9 * u, top: size.cy - 96 * size.k - clockSize / 2 };
  const button = 48 * b;
  const at = (x: number) => ({ position: 'absolute' as const, left: size.left + M * x - button / 2, top: size.controls - 44 * b - button / 2 });
  const face = 50 * b;

  return (
    <View style={styles.root} onLayout={(e) => setRoom({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <ResultRuleNotice active={config?.resultRule === 'LEAST_PAYOUT'} game="7 Up Down" taxPercent={config?.taxPercent} solo={config?.soloRule} />
      <LinearGradient colors={['#4A1119', '#2A070C']} style={[styles.header, { height: size.head, paddingTop: insets.top }]}>
        <Pressable onPress={withTapSound(() => navigation.goBack())} style={styles.backBtn} hitSlop={8}>
          <MaterialCommunityIcons name="chevron-left" size={30} color="#F5B942" />
          <Text style={[styles.title, { fontSize: Math.min(20, W * 0.052) }]}>7 UP DOWN</Text>
        </Pressable>
        <View style={styles.headRight}>
          <ResultRuleButton active={config?.resultRule === 'LEAST_PAYOUT'} game="7 Up Down" size={30} />
          <Pressable onPress={withTapSound(() => navigation.navigate('Deposit'))} style={styles.depositPill}>
            <MaterialCommunityIcons name="wallet-plus" size={20} color="#F5B942" />
            <Text style={styles.depositText}>Deposit</Text>
          </Pressable>
        </View>
      </LinearGradient>

      {/* The table with the dice */}
      <View style={[styles.stage, { height: size.stage }]}>
        <DiceStage cx={size.cx} cy={size.cy} k={size.k} width={W} rolling={rolling} result={known} lying={lying} onAgain={onAgain} onHeard={onHeard} onLanded={onLanded} />
        <LinearGradient pointerEvents="none" colors={['rgba(10,2,0,0.62)', 'rgba(10,2,0,0)']} style={styles.topShade} />
        <Strip width={size.stripW} rounds={recent} stats={stats} />
        {view && bettingOpen && (
          <View pointerEvents="none" style={clockAt}>
            <Clock size={clockSize} endMs={betEndMs} totalMs={(config?.betSeconds ?? 13) * 1000} offset={offsetRef} />
          </View>
        )}
        {resultTotal !== null && (
          <View pointerEvents="none" style={clockAt}>
            <Medal key={period} total={resultTotal} size={clockSize} />
          </View>
        )}
        {win !== null && (
          <View pointerEvents="box-none" style={[styles.winWrap, { top: size.cy - 138 * size.k }]}>
            <WinPlate amount={win} u={clamp(size.k, 0.72, 1)} onClose={withPopupSound(() => setWin(null))} />
          </View>
        )}
        {roadOpen && <Roadmap width={size.stripW} rounds={history} onClose={() => setRoadOpen(false)} />}
      </View>

      {/* The wooden bar */}
      <View style={[styles.bar, { height: size.bar }]}>
        <Image source={ART.bar} style={FILL} resizeMode="stretch" fadeDuration={0} />
        <View style={[styles.barRow, { width: M }]}>
          <Pressable onPress={withTapSound(() => setRoadOpen((o) => !o))} style={styles.road} hitSlop={{ top: 8, bottom: 6 }}>
            <Text style={styles.roadText}>Roadmap</Text>
            <View style={styles.roadArrow}>
              <MaterialCommunityIcons name={roadOpen ? 'chevron-down' : 'chevron-up'} size={16} color="#4A1D08" />
            </View>
          </Pressable>
          <Text style={[styles.status, { fontSize: Math.min(14, (M - 220) / 10.2) }, (!view || bettingOpen) && styles.statusLive]} numberOfLines={1}>
            {statusText}
          </Text>
          <View style={styles.limits}>
            <Text style={styles.limit} numberOfLines={1}>
              Min <Text style={styles.min}>{minStake}</Text> Max <Text style={styles.max}>{maxStake}</Text>
            </Text>
            <Text style={styles.limit} numberOfLines={1}>
              Max win <Text style={styles.max}>{winLimit(config?.maxPayout)}</Text>
            </Text>
          </View>
        </View>
      </View>

      {/* The board */}
      <View style={{ height: size.board + size.controls + insets.bottom }}>
        <Image source={ART.felt} style={FILL} resizeMode="stretch" fadeDuration={0} />
        <View style={[styles.board, { width: M, height: size.board }]}>
          <View style={styles.bigRow}>
            {BIG.map((a) => (
              <BigBox key={a} area={a} odds={multipliers[a]} total={areaTotals[a] ?? 0} mood={mood(a)} glow={glow} u={u} w={inner * SHARE[a]} h={size.big} onPress={onAreaPress} />
            ))}
          </View>
          <View style={styles.grid}>
            {NUMBERS.map((row, r) => (
              <View key={r} style={styles.gridRow}>
                {row.map((n) => {
                  const a = `N${n}` as SevenUpDownArea;
                  return <Cell key={n} n={n} odds={multipliers[a]} total={areaTotals[a] ?? 0} mood={mood(a)} glow={glow} u={u} w={cellW} h={size.cell} onPress={onAreaPress} />;
                })}
              </View>
            ))}
          </View>
          <View style={[styles.balanceRow, { height: size.balance }]}>
            <Text style={styles.balanceLabel} numberOfLines={1}>
              Balance <Text style={styles.balanceValue}>₹{displayBalance.toFixed(2)}</Text>
            </Text>
            <Text style={styles.balanceLabel} numberOfLines={1}>
              Your Bet <Text style={styles.balanceValue}>₹{myTotal.toFixed(2)}</Text>
            </Text>
          </View>
        </View>

        {/* The player, and the buttons round the chosen chip */}
        <View style={[styles.controls, { height: size.controls }]}>
          <View style={styles.line} />
          <View style={[styles.me, { left: size.left + M * 0.1 - 40, top: size.controls - 50 * b - face / 2 }]}>
            <View style={[styles.face, { width: face, height: face, borderRadius: face }]}>
              <Image source={AVATARS[avatarId - 1]} style={styles.faceImage} resizeMode="cover" />
            </View>
            <Text style={styles.name} numberOfLines={1}>
              Player{phone ? phone.slice(-4) : ''}
            </Text>
          </View>
          <View style={at(0.335)}>
            <RoundButton src={ART.again} size={button} onPress={again} />
          </View>
          <Pressable onPress={() => setChipPickerOpen((o) => !o)} style={{ position: 'absolute', left: hand.x - 42 * b, bottom: 0, width: 84 * b, height: 90 * b, alignItems: 'center' }}>
            <Image source={ART.arch} style={FILL} resizeMode="stretch" fadeDuration={0} />
            <Image source={CHIPS[selectedChip]} style={{ width: 68 * b, height: 68 * b, marginTop: 12 * b }} resizeMode="contain" fadeDuration={0} />
          </Pressable>
          <View style={at(0.685)}>
            <RoundButton src={ART.double} size={button} onPress={double} />
          </View>
          <View style={at(0.807)}>
            <RoundButton src={ART.undo} size={button} onPress={undo} />
          </View>
          <View style={at(0.929)}>
            <RoundButton src={ART.clear} size={button} onPress={clearAll} />
          </View>
          <Text style={[styles.roundNo, { right: size.left + 8 }]} numberOfLines={1}>
            {view?.periodNumber ?? ''}
          </Text>
        </View>
      </View>

      {chipPickerOpen && (
        <>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setChipPickerOpen(false)} />
          <View style={[styles.chipPicker, { bottom: insets.bottom + size.controls + 6 }]}>
            {CHIP_VALUES.filter((v) => v >= minStake && v <= maxStake).map((v) => (
              <Pressable
                key={v}
                onPress={() => {
                  setSelectedChip(v);
                  setChipPickerOpen(false);
                }}
                style={[styles.pickerChip, v === selectedChip && styles.pickerChipActive]}
              >
                <Image source={CHIPS[v]} style={{ width: 50 * u, height: 50 * u }} resizeMode="contain" fadeDuration={0} />
              </Pressable>
            ))}
          </View>
        </>
      )}

      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {flights.map((f) => (
          <FlyingChip key={f.key} f={f} size={60 * b} onDone={flightDone} />
        ))}
      </View>

      {banner && <BetBand text={banner} width={W} middle={boardTop + PAD + size.big * BANNER_AT} v={bannerAnim} />}

      {toast && (
        <View style={styles.toast} pointerEvents="none">
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#04402A', overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, borderBottomWidth: 1.5, borderBottomColor: '#7A2A33' },
  headRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: { flexDirection: 'row', alignItems: 'center' },
  title: { color: '#F3E3D6', fontWeight: '900', letterSpacing: 1.5, marginLeft: 2 },
  depositPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#3A0A10',
    borderWidth: 1.5,
    borderColor: '#8A2E38',
  },
  depositText: { color: '#F5B942', fontSize: 15, fontWeight: '700' },

  stage: { overflow: 'hidden', backgroundColor: '#1E0A05' },
  topShade: { position: 'absolute', top: 0, left: 0, right: 0, height: 110 },
  winWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },

  bar: { alignItems: 'center', justifyContent: 'center' },
  barRow: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10 },
  road: { width: 96, flexDirection: 'row', alignItems: 'center', gap: 6 },
  roadText: { color: '#F2C98A', fontSize: 13, fontWeight: '700' },
  roadArrow: { width: 18, height: 18, borderRadius: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F5B942' },
  status: { flex: 1, textAlign: 'center', color: '#E3BE8C', fontWeight: '900', letterSpacing: 0.5 },
  statusLive: { color: GOLD },
  limits: { width: 104, alignItems: 'flex-end' },
  limit: { color: '#E0B98A', fontSize: 9.5, lineHeight: 12.5, fontWeight: '700' },
  min: { color: '#5BE584', fontWeight: '900' },
  max: { color: '#FF8271', fontWeight: '900' },

  board: { alignSelf: 'center', paddingHorizontal: PAD, paddingTop: PAD },
  bigRow: { flexDirection: 'row', gap: GAP, marginBottom: GAP },
  grid: { borderTopWidth: 1, borderLeftWidth: 1, borderColor: 'rgba(240, 255, 246, 0.85)' },
  gridRow: { flexDirection: 'row' },
  balanceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
  balanceLabel: { color: '#D5F3E2', fontSize: 14.5, fontWeight: '600' },
  balanceValue: { color: GOLD, fontWeight: '800' },

  controls: { width: '100%' },
  line: { position: 'absolute', left: 0, right: 0, top: 0, height: 1, backgroundColor: 'rgba(220, 255, 236, 0.28)' },
  me: { position: 'absolute', width: 80, alignItems: 'center' },
  face: { borderWidth: 2, borderColor: '#E9C069', overflow: 'hidden', backgroundColor: '#0A2A1C' },
  faceImage: { width: '100%', height: '100%' },
  name: { color: CREAM, fontSize: 10.5, lineHeight: 14, fontWeight: '700', marginTop: 1 },
  roundNo: { position: 'absolute', bottom: 2, color: 'rgba(222, 246, 232, 0.62)', fontSize: 9, fontWeight: '600' },
  chipPicker: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 3,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 40,
    backgroundColor: 'rgba(3, 30, 18, 0.96)',
    borderWidth: 1.5,
    borderColor: '#C98F3E',
  },
  pickerChip: { borderRadius: 34, padding: 2 },
  pickerChipActive: { backgroundColor: '#FFD84D', transform: [{ translateY: -6 }] },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    top: '46%',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.86)',
    borderWidth: 1,
    borderColor: '#B7791F',
  },
  toastText: { color: '#FFE08A', fontSize: 14, fontWeight: '700' },
});
