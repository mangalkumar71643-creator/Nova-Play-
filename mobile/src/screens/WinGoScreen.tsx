import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Keyboard, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text, TextInput } from '../components/AppText';
import Svg, { Defs, Line, LinearGradient as SvgLinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootStackParamList } from '../navigation/types';
import { ApiClientError } from '../api/client';
import {
  WinGoConfig,
  WinGoDuration,
  WinGoHistoryEntry,
  WinGoMyBet,
  WinGoRoundView,
  fetchWinGoConfig,
  fetchWinGoCurrent,
  fetchWinGoHistory,
  fetchWinGoMyBets,
  placeWinGoBets,
} from '../api/backend';
import SoundToggle from '../components/SoundToggle';
import { useGameState } from '../state/GameStateContext';
import { NO_LIMIT, winLimit } from '../utils/limits';
import { useKeyboardOverlap } from '../utils/keyboard';
import { withTapSound } from '../sound/ui';

// ---------- theme ----------

const G1 = '#2FA361';
const G2 = '#1D864E';
const G3 = '#05522F';
const PAGE_BG = '#F7F8FF';
const INK = '#1E2A23';
const MUTED = '#8A968F';
const C_GREEN = '#22B06A';
const C_RED = '#FD565C';
const C_VIOLET = '#B658FE';
const C_BIG = '#FFA82E';
const C_SMALL = '#6DA7F4';
// The ⭐ House result: gold, darker for text on white.
const HOUSE_1 = '#FFD56B';
const HOUSE_2 = '#E59A12';
const HOUSE_INK = '#9A5F00';
// Same order as the original screen: 1 Min first.
const DURATIONS: WinGoDuration[] = [60, 30, 180, 300, 600];
/** The original Win Go's serif lettering for labels and buttons. */
const SERIF = 'serif';
/** The system sans the page's plain Text uses, so a two-colour (SVG) digit matches the one-colour digits beside it on the web. */
const DIGIT_FONT = Platform.OS === 'web' ? 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif' : undefined;
const DURATION_LABEL: Record<WinGoDuration, string> = { 30: '30S', 60: '1Min', 180: '3Min', 300: '5Min', 600: '10Min' };
/** The bet sheet's title: "WinGo 1 minute". */
const DURATION_NAME: Record<WinGoDuration, string> = { 30: '30 second', 60: '1 minute', 180: '3 minute', 300: '5 minute', 600: '10 minute' };
/** "One number every …" */
const DURATION_EVERY: Record<WinGoDuration, string> = { 30: '30 seconds', 60: 'minute', 180: '3 minutes', 300: '5 minutes', 600: '10 minutes' };
const UNIT_VALUES = [1, 10, 100, 1000];
const MULTIPLIERS = [1, 5, 10, 20, 50, 100];
const ROWS_PER_PAGE = 10;
const TOAST_MS = 1800;
const WIN_MS = 3500;
// Fair odds on the 4 periods in 5 that are not House (80% return).
const FALLBACK = { number: 9, size: 2, violet: 4.5, color: 2, colorMixed: 1.5 };
const FALLBACK_HOUSE_PERCENT = 0;
const FALLBACK_RTP_PERCENT = 80;

type HistoryTab = 'game' | 'chart' | 'my';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function errorMessage(err: unknown): string {
  return err instanceof ApiClientError ? err.message : 'Network error — please try again.';
}

function colorsOf(n: number): ('GREEN' | 'RED' | 'VIOLET')[] {
  if (n === 0) return ['RED', 'VIOLET'];
  if (n === 5) return ['GREEN', 'VIOLET'];
  return n % 2 === 0 ? ['RED'] : ['GREEN'];
}

const HEX = { GREEN: C_GREEN, RED: C_RED, VIOLET: C_VIOLET } as const;

function keyColor(key: string): string {
  if (key.startsWith('NUM:')) return HEX[colorsOf(Number(key.slice(4)))[0]];
  if (key === 'BIG') return C_BIG;
  if (key === 'SMALL') return C_SMALL;
  return HEX[key as 'GREEN' | 'RED' | 'VIOLET'];
}

function keyLabel(key: string): string {
  if (key.startsWith('NUM:')) return key.slice(4);
  return key[0] + key.slice(1).toLowerCase();
}

/** The choice as the bet sheet names it: "green", "big", "7". */
function sheetName(key: string): string {
  return key.startsWith('NUM:') ? key.slice(4) : key.toLowerCase();
}

/** "9%", "45%": a chance as a whole (or one-decimal) percentage. */
export function pctText(p: number): string {
  return `${Math.round(p * 1000) / 10}%`;
}

// ---------- art ----------

/** A result number in its colour; 0 and 5 are drawn in two colours (red or green, and violet). */
export const ResultDigit = memo(function ResultDigit({ n, size }: { n: number; size: number }) {
  const cols = colorsOf(n).map((c) => HEX[c]);
  if (cols.length === 1) return <Text style={{ fontSize: size, fontWeight: '900', color: cols[0] }}>{n}</Text>;
  const id = `wgd${n}`;
  const w = size * 0.8;
  return (
    <Svg width={w} height={size * 1.2}>
      <Defs>
        <SvgLinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0.5" stopColor={cols[0]} />
          <Stop offset="0.5" stopColor={cols[1]} />
        </SvgLinearGradient>
      </Defs>
      <SvgText x={w / 2} y={size * 0.93} fontSize={size} fontWeight="900" fontFamily={DIGIT_FONT} fill={`url(#${id})`} textAnchor="middle">
        {n}
      </SvgText>
    </Svg>
  );
});

const BALLS = [
  require('../../assets/wingo/ball-0.webp'),
  require('../../assets/wingo/ball-1.webp'),
  require('../../assets/wingo/ball-2.webp'),
  require('../../assets/wingo/ball-3.webp'),
  require('../../assets/wingo/ball-4.webp'),
  require('../../assets/wingo/ball-5.webp'),
  require('../../assets/wingo/ball-6.webp'),
  require('../../assets/wingo/ball-7.webp'),
  require('../../assets/wingo/ball-8.webp'),
  require('../../assets/wingo/ball-9.webp'),
];

/** A 3D number ball (scripts/art/wingo); 0 and 5 are part violet. */
export const NumberBall = memo(function NumberBall({ n, size }: { n: number; size: number }) {
  return <Image source={BALLS[n]} fadeDuration={0} accessibilityLabel={String(n)} style={{ width: size, height: size }} />;
});

/** A ⭐ House result in place of a number ball: every bet on it lost. */
export const HouseBall = memo(function HouseBall({ size }: { size: number }) {
  return <Image source={require('../../assets/wingo/ball-house.webp')} fadeDuration={0} accessibilityLabel="House" style={{ width: size, height: size }} />;
});

/** The "⭐ House" tag shown for a House result in tables and charts. */
export function HousePill({ size = 12, note }: { size?: number; note?: string }) {
  return (
    <View style={[styles.housePill, { paddingHorizontal: size * 0.6, paddingVertical: size * 0.15 }]}>
      <Text style={[styles.housePillText, { fontSize: size }]}>
        ⭐ House{note ? <Text style={[styles.housePillNote, { fontSize: size - 1 }]}>{`  ${note}`}</Text> : null}
      </Text>
    </View>
  );
}

/** The clock on a duration tab: green on the open one, grey on the others. */
const ClockIcon = memo(function ClockIcon({ on, size }: { on: boolean; size: number }) {
  return <Image source={on ? require('../../assets/wingo/clock-on.webp') : require('../../assets/wingo/clock-off.webp')} fadeDuration={0} style={{ width: size, height: size }} />;
});

/** Comes in with a small jump: a result that has just been drawn. */
function PopIn({ children }: { children: React.ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(v, { toValue: 1, friction: 5, tension: 90, useNativeDriver: true }).start();
  }, [v]);
  return <Animated.View style={{ transform: [{ scale: v }] }}>{children}</Animated.View>;
}

/** One white box of the countdown; the first and the last one have a corner cut off. */
const TimeBox = memo(function TimeBox({ c, w, h, cut, late }: { c: string; w: number; h: number; cut?: 'first' | 'last'; late: boolean }) {
  const k = w * 0.34;
  const d = cut === 'first' ? `M${k} 0H${w}V${h}H0V${k}Z` : cut === 'last' ? `M0 0H${w}V${h - k}L${w - k} ${h}H0Z` : `M0 0H${w}V${h}H0Z`;
  return (
    <View style={[styles.timeBox, { width: w, height: h }]}>
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        <Path d={d} fill="#FFFFFF" />
      </Svg>
      <Text style={[styles.timeText, { fontSize: h * 0.64, lineHeight: h }, late && { color: '#E5303C' }]}>{c}</Text>
    </View>
  );
});

const NOTICE_GAP = 60;

/** The running line under the wallet; "Detail" opens the rules. */
const NoticeBar = memo(function NoticeBar({ text, onDetail }: { text: string; onDetail: () => void }) {
  const [textW, setTextW] = useState(0);
  const run = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!textW) return;
    run.setValue(0);
    const loop = Animated.loop(Animated.timing(run, { toValue: 1, duration: (textW + NOTICE_GAP) * 24, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [textW, run]);
  return (
    <View style={styles.notice}>
      <MaterialCommunityIcons name="volume-high" size={20} color={G2} />
      <View style={styles.noticeClip}>
        <Animated.View style={[styles.noticeRun, { transform: [{ translateX: run.interpolate({ inputRange: [0, 1], outputRange: [0, -(textW + NOTICE_GAP)] }) }] }]}>
          <Text numberOfLines={1} style={[styles.noticeText, { marginRight: NOTICE_GAP }]} onLayout={(e) => setTextW(Math.round(e.nativeEvent.layout.width))}>
            {text}
          </Text>
          {/* The same line again behind it, so the run has no gap. */}
          <Text numberOfLines={1} style={styles.noticeText} accessibilityElementsHidden importantForAccessibility="no">
            {text}
          </Text>
        </Animated.View>
      </View>
      <Pressable onPress={withTapSound(onDetail)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Detail" style={styles.noticeBtn}>
        <LinearGradient colors={[G1, G2]} style={[StyleSheet.absoluteFill, { borderRadius: 14 }]} />
        <MaterialCommunityIcons name="fire" size={14} color="#FFE08A" />
        <Text style={styles.noticeBtnText}>Detail</Text>
      </Pressable>
    </View>
  );
});

/** For each number 0–9, in the results given (newest first): periods since it last came, the usual wait, how often it came, and its longest run. */
function numberStats(list: WinGoHistoryEntry[]): { label: string; values: number[] }[] {
  const nums = list.filter((h) => !h.house).map((h) => h.number);
  const all = Array.from({ length: 10 }, (_, n) => n);
  const count = all.map((n) => nums.filter((x) => x === n).length);
  const run = all.map((n) => {
    let best = 0;
    let now = 0;
    for (const x of nums) {
      now = x === n ? now + 1 : 0;
      best = Math.max(best, now);
    }
    return best;
  });
  return [
    { label: 'Missing', values: all.map((n) => (nums.includes(n) ? nums.indexOf(n) : nums.length)) },
    { label: 'Avg missing', values: all.map((n) => Math.round((nums.length - count[n]) / (count[n] + 1))) },
    { label: 'Frequency', values: count },
    { label: 'Max in a row', values: run },
  ];
}

// ---------- screen ----------

export default function WinGoScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const { coins, refreshWallet } = useGameState();

  const [config, setConfig] = useState<WinGoConfig | null>(null);
  const [duration, setDuration] = useState<WinGoDuration>(60);
  const [round, setRound] = useState<WinGoRoundView | null>(null);
  const [history, setHistory] = useState<WinGoHistoryEntry[]>([]);
  const [myBets, setMyBets] = useState<WinGoMyBet[]>([]);
  const [selection, setSelection] = useState<string | null>(null);
  const [unit, setUnit] = useState(1);
  const [qty, setQty] = useState(1);
  // What is typed in the Quantity box (it can be empty while typing).
  const [qtyText, setQtyText] = useState('1');
  const [mult, setMult] = useState(1);
  const [agree, setAgree] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [randomFlash, setRandomFlash] = useState<number | null>(null);
  const [historyTab, setHistoryTab] = useState<HistoryTab>('game');
  const [page, setPage] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [win, setWin] = useState<{ amount: number; period: string; result: WinGoHistoryEntry } | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [, setTick] = useState(0);

  const offsetRef = useRef(0);
  const mountedRef = useRef(true);
  const durationRef = useRef(duration);
  durationRef.current = duration;
  const endedRef = useRef<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sheet = useRef(new Animated.Value(0)).current;
  const winPop = useRef(new Animated.Value(0)).current;
  const lockPulse = useRef(new Animated.Value(1)).current;
  const spin = useRef(new Animated.Value(0)).current;
  // Where the green top ends: a little above the bottom of the timers.
  const [topH, setTopH] = useState(0);

  const P = config?.payouts ?? FALLBACK;
  const housePercent = config?.houseChancePercent ?? FALLBACK_HOUSE_PERCENT;
  // A period with only one player (Admin → Result Rules): its own random number with the House taking a share, or the least-money rule.
  const soloLeast = config?.soloRule?.mode === 'LEAST';
  const soloPercent = config?.soloRule?.houseChancePercent ?? config?.soloHouseChancePercent ?? 40;
  const taxPercent = config?.taxPercent ?? 2;
  const leastStaked = config?.resultRule === 'LEAST_STAKED';
  const minStake = config?.minStake ?? 1;
  const maxStake = config?.maxStake ?? 100000;
  const maxPayout = config?.maxPayout ?? NO_LIMIT;
  const lockSeconds = config?.lockSeconds ?? 5;
  const rateOf = (key: string) => (key.startsWith('NUM:') ? P.number : key === 'BIG' || key === 'SMALL' ? P.size : key === 'VIOLET' ? P.violet : P.color);
  // What a win returns per ₹1 bet once the tax is taken from the bet.
  const netRateOf = (key: string) => rateOf(key) * (1 - taxPercent / 100);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), TOAST_MS);
  }, []);

  const loadRound = useCallback(async (d: WinGoDuration) => {
    const sentAt = Date.now();
    const v = await fetchWinGoCurrent(d);
    const receivedAt = Date.now();
    if (!mountedRef.current || durationRef.current !== d) return;
    offsetRef.current = new Date(v.serverTime).getTime() - (sentAt + receivedAt) / 2;
    setRound(v);
  }, []);

  const loadMyBets = useCallback(async () => {
    try {
      const rows = await fetchWinGoMyBets(50);
      if (mountedRef.current) setMyBets(rows);
      return rows;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    fetchWinGoConfig()
      .then((c) => mountedRef.current && setConfig(c))
      .catch(() => {});
    loadMyBets();
    return () => {
      mountedRef.current = false;
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, [loadMyBets]);

  useEffect(() => {
    setRound(null);
    setHistory([]);
    setPage(0);
    setSelection(null);
    endedRef.current = null;
    loadRound(duration).catch(() => {});
    fetchWinGoHistory(duration, 100)
      .then((h) => mountedRef.current && durationRef.current === duration && setHistory(h))
      .catch(() => {});
  }, [duration, loadRound]);

  useEffect(() => {
    const id = setInterval(() => setTick((x) => x + 1), 250);
    const sync = setInterval(() => loadRound(durationRef.current).catch(() => {}), 15000);
    return () => {
      clearInterval(id);
      clearInterval(sync);
    };
  }, [loadRound]);

  const srvNow = Date.now() + offsetRef.current;
  const endMs = round ? new Date(round.endTime).getTime() : 0;
  const secsLeft = round ? Math.ceil(Math.max(0, endMs - srvNow) / 1000) : 0;
  const locked = !!round && secsLeft <= lockSeconds;

  // The period has ended but the next one hasn't loaded (a slow network):
  // keep asking every 2 s rather than waiting for the 15 s sync, so the
  // bet buttons don't stay closed.
  const staleRetryRef = useRef(0);
  useEffect(() => {
    if (!round || srvNow < endMs + 1500 || Date.now() - staleRetryRef.current < 2000) return;
    staleRetryRef.current = Date.now();
    loadRound(durationRef.current).catch(() => {});
  }, [round, srvNow, endMs, loadRound]);

  useEffect(() => {
    if (!locked) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(lockPulse, { toValue: 1.08, duration: 250, useNativeDriver: true }),
        Animated.timing(lockPulse, { toValue: 1, duration: 250, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [locked, secsLeft, lockPulse]);

  // Round over: next round, the result, and any win.
  useEffect(() => {
    if (!round || srvNow < endMs || endedRef.current === round.periodNumber) return;
    const period = round.periodNumber;
    const d = duration;
    endedRef.current = period;
    setSelection(null);
    (async () => {
      await new Promise((r) => setTimeout(r, 400));
      loadRound(d).catch(() => {});
      let h: WinGoHistoryEntry[] | null = null;
      for (let i = 0; i < 12 && mountedRef.current && durationRef.current === d; i++) {
        try {
          const rows = await fetchWinGoHistory(d, 100);
          if (rows[0]?.periodNumber === period) {
            h = rows;
            break;
          }
        } catch {
          // retry below
        }
        await new Promise((r) => setTimeout(r, 700));
      }
      if (!mountedRef.current || durationRef.current !== d || !h) return;
      setHistory(h);
      const bets = await loadMyBets();
      const mine = (bets ?? []).filter((b) => b.periodNumber === period && b.durationSeconds === d);
      if (mine.length > 0) refreshWallet();
      if (h[0].house && mine.length > 0) showToast('⭐ House result — every bet this period loses');
      const won = round2(mine.reduce((s, b) => s + (b.status === 'WON' ? Number(b.payout) : 0), 0));
      if (won > 0) {
        setWin({ amount: won, period, result: h[0] });
        winPop.setValue(0);
        Animated.spring(winPop, { toValue: 1, friction: 6, tension: 80, useNativeDriver: true }).start();
      }
    })();
  }, [round, srvNow, endMs, duration, loadRound, loadMyBets, refreshWallet, winPop, showToast]);

  useEffect(() => {
    if (!win) return;
    const id = setTimeout(() => setWin(null), WIN_MS);
    return () => clearTimeout(id);
  }, [win]);

  const sheetOpen = !!selection;
  useEffect(() => {
    Animated.timing(sheet, { toValue: sheetOpen ? 1 : 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    if (!sheetOpen) {
      setQty(1);
      setQtyText('1');
      Keyboard.dismiss();
    }
  }, [sheetOpen, sheet]);

  // The Quantity box: typed straight in with the number keyboard, or stepped with − and +.
  const typeQty = (text: string) => {
    const digits = text.replace(/[^0-9]/g, '').slice(0, 6);
    setQtyText(digits);
    setQty(Number(digits) || 0);
  };
  const fixQty = () => {
    if (!(Number(qtyText) > 0)) {
      setQtyText('1');
      setQty(1);
    }
  };
  const stepQty = (d: 1 | -1) => {
    const next = Math.max(1, Math.min(999999, (qty || 0) + d));
    setQty(next);
    setQtyText(String(next));
  };
  // The sheet sits at the bottom of the screen: it is lifted above the keyboard while one is typing.
  const sheetRef = useRef<View>(null);
  const keyboardLift = useKeyboardOverlap(sheetRef);

  const choose = (key: string) => {
    if (locked) return showToast('Betting is closed for this period');
    setSelection(key);
  };

  // "Random": a quick run across the balls, then a number is picked.
  const pickRandom = () => {
    if (locked) return showToast('Betting is closed for this period');
    let steps = 0;
    const id = setInterval(() => {
      steps += 1;
      const n = Math.floor(Math.random() * 10);
      setRandomFlash(n);
      if (steps >= 12) {
        clearInterval(id);
        setTimeout(() => {
          if (!mountedRef.current) return;
          setRandomFlash(null);
          setSelection(`NUM:${n}`);
        }, 180);
      }
    }, 85);
  };

  const perBet = round2(unit * qty * mult);

  const confirm = async () => {
    if (!selection || !round || placing) return;
    if (!agree) return showToast('Please agree to the pre-sale rules');
    if (locked) return showToast('Betting is closed for this period');
    if (perBet < minStake) return showToast(`Minimum ₹${minStake}`);
    if (perBet > maxStake) return showToast(`Max ₹${maxStake} per bet`);
    if (perBet * netRateOf(selection) > maxPayout) return showToast(`Max ₹${Math.floor(maxPayout / netRateOf(selection))} here (max win ${winLimit(maxPayout)})`);
    if (perBet > coins) return showToast('Insufficient balance');
    setPlacing(true);
    try {
      await placeWinGoBets(duration, [{ area: selection, amount: perBet }]);
      showToast(`Bet placed · ₹${perBet.toFixed(2)}`);
      setSelection(null);
      refreshWallet();
      loadMyBets();
    } catch (err) {
      showToast(errorMessage(err));
    } finally {
      if (mountedRef.current) setPlacing(false);
    }
  };

  // ---- layout ----
  const pad = 12;
  const ballSize = Math.min(58, (W - pad * 2 - 20 - 20 - 4 * 12) / 5);
  const mm = String(Math.floor(secsLeft / 60)).padStart(2, '0');
  const ss = String(secsLeft % 60).padStart(2, '0');
  const rows = history.slice(0, 100);
  const pageCount = Math.max(1, Math.ceil((historyTab === 'my' ? myBets.length : rows.length) / ROWS_PER_PAGE));
  const pageRows = rows.slice(page * ROWS_PER_PAGE, page * ROWS_PER_PAGE + ROWS_PER_PAGE);
  const myRows = myBets.slice(page * ROWS_PER_PAGE, page * ROWS_PER_PAGE + ROWS_PER_PAGE);
  const [sheetH, setSheetH] = useState(380);
  const selColor = selection ? keyColor(selection) : G1;
  // On narrow phones the sheet's option buttons are a little smaller so the X1–X100 row fits.
  const narrowSheet = W < 390;
  const chartW = W - pad * 2;
  const chartRowH = 42;
  const chartX0 = chartW * 0.3;
  const chartStep = (chartW * 0.58) / 10;
  const stats = useMemo(() => numberStats(history.slice(0, 100)), [history]);
  const openRules = useCallback(() => setShowRules(true), []);
  const notice = `Win Go: one number from 0 to 9 every ${DURATION_EVERY[duration]}. Betting closes in the last ${lockSeconds} seconds.${taxPercent > 0 ? ` ${taxPercent}% tax on every bet.` : ''} Tap Detail to see how the result is chosen.`;
  const refresh = () => {
    spin.setValue(0);
    Animated.timing(spin, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    refreshWallet();
  };
  // Small phones: the colour buttons and the logo are a little smaller so that nothing touches.
  const tight = W < 375;
  const lastBall = W < 340 ? 22 : 27;
  const boxW = Math.min(25, (W - pad * 2) / 2 / 6.9);

  return (
    <View style={styles.root}>
      <ScrollView nestedScrollEnabled contentContainerStyle={{ paddingBottom: (sheetOpen ? sheetH : 0) + insets.bottom + 24 }} showsVerticalScrollIndicator={false}>
        {/* The green top, ending in a wide curve behind the timers */}
        <LinearGradient colors={[G3, G1]} start={{ x: 0, y: 0.4 }} end={{ x: 1, y: 0.6 }} style={[styles.top, { height: topH || insets.top + 330, borderBottomLeftRadius: W * 0.2, borderBottomRightRadius: W * 0.2 }]} />

        {/* Header */}
        <View style={[styles.headerRow, { marginTop: insets.top + 4 }]}>
          <Pressable onPress={withTapSound(() => navigation.goBack())} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back" style={styles.headerBtn}>
            <MaterialCommunityIcons name="chevron-left" size={32} color="#FFFFFF" />
          </Pressable>
          <View pointerEvents="none" style={styles.logoWrap}>
            <Image source={require('../../assets/wingo/logo.webp')} fadeDuration={0} resizeMode="contain" accessibilityLabel="NovaPlay" style={[styles.logo, tight && { width: 128 }]} />
          </View>
          <View style={styles.headerRight}>
            <Pressable onPress={withTapSound(() => navigation.navigate('Help'))} hitSlop={6} accessibilityRole="button" accessibilityLabel="Help" style={styles.headerIcon}>
              <MaterialCommunityIcons name="headset" size={24} color="#FFFFFF" />
            </Pressable>
            <SoundToggle size={24} style={styles.headerIcon} />
          </View>
        </View>

        {/* Wallet */}
        <View style={[styles.card, styles.wallet, { marginHorizontal: pad }]}>
          <View style={styles.walletRow}>
            <Text style={styles.walletAmount}>₹{coins.toFixed(2)}</Text>
            <Pressable onPress={refresh} hitSlop={10} accessibilityRole="button" accessibilityLabel="Refresh balance">
              <Animated.View style={{ transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
                <MaterialCommunityIcons name="refresh" size={24} color="#9AA3A0" />
              </Animated.View>
            </Pressable>
          </View>
          <View style={styles.walletLabelRow}>
            <MaterialCommunityIcons name="wallet" size={20} color={G2} />
            <Text style={styles.walletLabel}>Wallet balance</Text>
          </View>
          <View style={styles.walletBtns}>
            <Pressable onPress={withTapSound(() => navigation.navigate('Withdraw'))} accessibilityRole="button" style={({ pressed }) => [styles.walletBtn, styles.walletBtnOutline, pressed && styles.down]}>
              <Text style={[styles.walletBtnText, { color: G2 }]}>Withdraw</Text>
            </Pressable>
            <Pressable onPress={withTapSound(() => navigation.navigate('Deposit'))} accessibilityRole="button" style={({ pressed }) => [styles.walletBtn, styles.walletBtnFull, pressed && styles.down]}>
              <Text style={[styles.walletBtnText, { color: '#FFFFFF' }]}>Deposit</Text>
            </Pressable>
          </View>
        </View>

        <View style={{ marginHorizontal: pad }}>
          <NoticeBar text={notice} onDetail={openRules} />
        </View>

        {/* Duration tracks */}
        <View style={[styles.card, styles.durations, { marginHorizontal: pad }]} onLayout={(e) => setTopH(Math.round(e.nativeEvent.layout.y + e.nativeEvent.layout.height * 0.52))}>
          {DURATIONS.map((d) => {
            const on = d === duration;
            return (
              <Pressable key={d} onPress={() => d !== duration && setDuration(d)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={`Win Go ${DURATION_LABEL[d]}`} style={styles.durTab}>
                {on && <LinearGradient colors={['#2F9E5C', '#8CCBA5', '#F4FBF6']} locations={[0, 0.55, 1]} style={[StyleSheet.absoluteFill, styles.durOn]} />}
                {/* Wrapped so it stacks above the tab's gradient on every platform. */}
                <View>
                  <ClockIcon on={on} size={Math.min(50, (W - pad * 2) / 5 - 16)} />
                </View>
                <Text style={[styles.durText, on && { color: G3 }]}>Win Go</Text>
                <Text style={[styles.durText, on && { color: G3 }]}>{DURATION_LABEL[d]}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Ticket: rules, last results, countdown */}
        <View style={[styles.ticket, { marginHorizontal: pad }]}>
          <LinearGradient colors={['#067C46', G1]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={[StyleSheet.absoluteFill, { borderRadius: 14 }]} />
          <View style={styles.ticketLeft}>
            <Pressable onPress={withTapSound(openRules)} accessibilityRole="button" style={styles.howBtn}>
              <MaterialCommunityIcons name="file-document-outline" size={17} color="#FFFFFF" />
              <Text style={styles.howText}>How to play</Text>
            </Pressable>
            <Text style={styles.ticketGame}>WinGo {DURATION_NAME[duration]}</Text>
            <View style={[styles.ticketBalls, { width: lastBall * 5 + 16 }]}>
              {history.slice(0, 5).map((h) => (
                <PopIn key={h.periodNumber}>{h.house ? <HouseBall size={lastBall} /> : <NumberBall n={h.number} size={lastBall} />}</PopIn>
              ))}
            </View>
          </View>
          <Svg width={2} height={104} style={styles.ticketDivider}>
            <Line x1={1} y1={0} x2={1} y2={104} stroke="#8FD9B0" strokeWidth={1.6} strokeDasharray="5 4" />
          </Svg>
          <View style={styles.ticketRight}>
            <Text style={styles.ticketLabel}>Time remaining</Text>
            <View style={styles.digits}>
              <TimeBox c={round ? mm[0] : '-'} w={boxW} h={boxW * 1.5} cut="first" late={locked} />
              <TimeBox c={round ? mm[1] : '-'} w={boxW} h={boxW * 1.5} late={locked} />
              <TimeBox c=":" w={boxW * 0.66} h={boxW * 1.5} late={locked} />
              <TimeBox c={round ? ss[0] : '-'} w={boxW} h={boxW * 1.5} late={locked} />
              <TimeBox c={round ? ss[1] : '-'} w={boxW} h={boxW * 1.5} cut="last" late={locked} />
            </View>
            <Text numberOfLines={1} adjustsFontSizeToFit style={styles.ticketPeriod}>
              {round?.periodNumber ?? '—'}
            </Text>
          </View>
          <View style={[styles.notch, { top: -10 }]} />
          <View style={[styles.notch, { bottom: -10 }]} />
        </View>

        {/* Betting */}
        <View style={[styles.betPanel, { marginHorizontal: pad }]}>
          <View style={[styles.colorRow, tight && { gap: 8 }]}>
            {(
              [
                { key: 'GREEN', label: 'Green', rate: P.color, style: styles.btnGreen, colors: ['#4CC283', '#34A069'] },
                { key: 'VIOLET', label: 'Violet', rate: P.violet, style: styles.btnViolet, colors: ['#C274FF', '#A443F2'] },
                { key: 'RED', label: 'Red', rate: P.color, style: styles.btnRed, colors: ['#FF6F74', '#F5434A'] },
              ] as const
            ).map((b) => (
              <Pressable key={b.key} onPress={() => choose(b.key)} accessibilityRole="button" accessibilityLabel={`${b.label} ${b.rate}X`} style={({ pressed }) => [styles.colorBtn, tight && { paddingHorizontal: 8 }, b.style, { boxShadow: `0px 3px 6px ${b.colors[1]}59` }, pressed && styles.down]}>
                <LinearGradient colors={[b.colors[0], b.colors[1]]} style={[StyleSheet.absoluteFill, b.style]} />
                <Text style={[styles.colorBtnText, tight && { fontSize: 15 }]}>{b.label}</Text>
                <Text style={[styles.colorBtnText, tight && { fontSize: 15 }]}>{b.rate}X</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.ballPanel}>
            {Array.from({ length: 10 }, (_, n) => (
              <Pressable key={n} onPress={() => choose(`NUM:${n}`)} accessibilityRole="button" accessibilityLabel={`Number ${n}`} style={({ pressed }) => [styles.ballCell, randomFlash === n && styles.ballFlash, pressed && styles.ballDown]}>
                <NumberBall n={n} size={ballSize} />
                <Text style={styles.ballRate}>{P.number}X</Text>
              </Pressable>
            ))}
          </View>

          <View style={[styles.multRow, tight && { gap: 4 }]}>
            <Pressable onPress={pickRandom} accessibilityRole="button" style={({ pressed }) => [styles.randomBtn, pressed && styles.down]}>
              <Text style={[styles.randomText, tight && { fontSize: 13 }]}>Random</Text>
            </Pressable>
            {MULTIPLIERS.map((m) => (
              <Pressable key={m} onPress={() => setMult(m)} style={[styles.multBtn, mult === m && styles.multOn]}>
                <Text numberOfLines={1} style={[styles.multText, tight && { fontSize: 12 }, mult === m && { color: '#FFFFFF' }]}>X{m}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.bsPill}>
            <Pressable onPress={() => choose('BIG')} accessibilityRole="button" style={({ pressed }) => [styles.bsHalf, pressed && { opacity: 0.85 }]}>
              <LinearGradient colors={['#FFB94F', '#FF9F1C']} style={StyleSheet.absoluteFill} />
              <Text style={styles.bsText}>Big</Text>
              <Text style={styles.bsText}>{P.size}X</Text>
            </Pressable>
            <Pressable onPress={() => choose('SMALL')} accessibilityRole="button" style={({ pressed }) => [styles.bsHalf, pressed && { opacity: 0.85 }]}>
              <LinearGradient colors={['#82B6FA', '#5B99EF']} style={StyleSheet.absoluteFill} />
              <Text style={styles.bsText}>Small</Text>
              <Text style={styles.bsText}>{P.size}X</Text>
            </Pressable>
          </View>

          {locked && (
            <View style={styles.lockOverlay}>
              {[ss[0], ss[1]].map((c, i) => (
                <Animated.View key={i} style={[styles.lockDigit, { transform: [{ scale: lockPulse }] }]}>
                  <Text style={styles.lockDigitText}>{c}</Text>
                </Animated.View>
              ))}
            </View>
          )}
        </View>

        {/* History */}
        <View style={[styles.histTabs, { marginHorizontal: pad }]}>
          {(
            [
              { key: 'game', label: 'Game history' },
              { key: 'chart', label: 'Chart' },
              { key: 'my', label: 'My history' },
            ] as const
          ).map((t) => {
            const on = t.key === historyTab;
            return (
              <Pressable
                key={t.key}
                onPress={() => {
                  setHistoryTab(t.key);
                  setPage(0);
                  if (t.key === 'my') loadMyBets();
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={[styles.histTab, !on && { backgroundColor: '#E7E8EC' }]}
              >
                {on && <LinearGradient colors={[G1, '#0D6B3D']} style={[StyleSheet.absoluteFill, { borderRadius: 10 }]} />}
                <Text numberOfLines={1} style={[styles.histTabText, tight && { fontSize: 13 }, on && { color: '#FFFFFF' }]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.card, styles.histCard, { marginHorizontal: pad }]}>
          {historyTab === 'game' && (
            <>
              <View style={styles.tableHead}>
                <Text style={[styles.th, { flex: 1.7 }]}>Period</Text>
                <Text style={[styles.th, { flex: 1 }]}>Number</Text>
                <Text style={[styles.th, { flex: 1.1 }]}>Big Small</Text>
                <Text style={[styles.th, { flex: 0.9 }]}>Color</Text>
              </View>
              {pageRows.map((h) => (
                <View key={h.periodNumber} style={styles.tr}>
                  <Text style={[styles.td, { flex: 1.7 }]}>{h.periodNumber}</Text>
                  {h.house ? (
                    // House: every bet lost, whatever the number.
                    <View style={{ flex: 3, alignItems: 'center' }}>
                      <HousePill note="every bet loses" />
                    </View>
                  ) : (
                    <>
                      <View style={{ flex: 1, alignItems: 'center' }}>
                        <ResultDigit n={h.number} size={30} />
                      </View>
                      <Text style={[styles.td, styles.tdSize, { flex: 1.1 }]}>{h.size === 'BIG' ? 'Big' : 'Small'}</Text>
                      <View style={{ flex: 0.9, flexDirection: 'row', justifyContent: 'center', gap: 4 }}>
                        {h.colors.map((c) => (
                          <View key={c} style={[styles.dot, { backgroundColor: HEX[c] }]} />
                        ))}
                      </View>
                    </>
                  )}
                </View>
              ))}
              {pageRows.length === 0 && <Text style={styles.empty}>No results yet</Text>}
            </>
          )}

          {historyTab === 'chart' && (
            <>
              <View style={styles.tableHead}>
                <Text style={[styles.th, { flex: 1 }]}>Period</Text>
                <Text style={[styles.th, { flex: 2 }]}>Number</Text>
              </View>
              {rows.length > 0 && (
                <View style={styles.stats}>
                  <Text style={styles.statsTitle}>Statistics (last {rows.length} periods)</Text>
                  <View style={styles.statsRow}>
                    <Text style={[styles.statsLabel, { width: chartX0 }]}>Number</Text>
                    {stats[0].values.map((_, n) => (
                      <View key={n} style={{ width: chartStep, alignItems: 'center' }}>
                        <View style={[styles.chartCell, { borderColor: HEX[colorsOf(n)[0]] }]}>
                          <Text style={[styles.chartCellText, { color: HEX[colorsOf(n)[0]] }]}>{n}</Text>
                        </View>
                      </View>
                    ))}
                  </View>
                  {stats.map((st) => (
                    <View key={st.label} style={styles.statsRow}>
                      <Text numberOfLines={1} style={[styles.statsLabel, { width: chartX0 }]}>
                        {st.label}
                      </Text>
                      {st.values.map((v, n) => (
                        <Text key={n} style={[styles.statsValue, { width: chartStep }]}>
                          {v}
                        </Text>
                      ))}
                    </View>
                  ))}
                </View>
              )}
              <View style={{ height: Math.max(1, pageRows.length) * chartRowH }}>
                <Svg width={chartW} height={Math.max(1, pageRows.length) * chartRowH} style={StyleSheet.absoluteFill}>
                  {pageRows.slice(0, -1).map((h, i) => {
                    const next = pageRows[i + 1];
                    // The trend line breaks at House rows (no number).
                    if (h.house || next.house) return null;
                    return (
                      <Line
                        key={h.periodNumber}
                        x1={chartX0 + chartStep * (h.number + 0.5)}
                        y1={chartRowH * (i + 0.5)}
                        x2={chartX0 + chartStep * (next.number + 0.5)}
                        y2={chartRowH * (i + 1.5)}
                        stroke="#E0463D"
                        strokeWidth={1.6}
                      />
                    );
                  })}
                </Svg>
                {pageRows.map((h, i) => (
                  <View key={h.periodNumber} style={[styles.chartRow, { height: chartRowH, top: i * chartRowH }]}>
                    <Text style={[styles.td, { width: chartX0, fontSize: 11 }]}>{h.periodNumber}</Text>
                    {h.house ? (
                      <View style={{ width: chartStep * 10, alignItems: 'center' }}>
                        <HousePill size={11} />
                      </View>
                    ) : (
                      Array.from({ length: 10 }, (_, n) => {
                        const hit = n === h.number;
                        return (
                          <View key={n} style={{ width: chartStep, alignItems: 'center' }}>
                            <View style={[styles.chartCell, hit && { backgroundColor: HEX[h.colors[0]], borderColor: HEX[h.colors[0]] }]}>
                              {hit && h.colors.length > 1 && (
                                <LinearGradient colors={[HEX[h.colors[0]], HEX[h.colors[1]]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 9 }]} />
                              )}
                              <Text style={[styles.chartCellText, hit && { color: '#FFFFFF' }]}>{n}</Text>
                            </View>
                          </View>
                        );
                      })
                    )}
                    <View style={[styles.sizeBadge, { backgroundColor: h.house ? HOUSE_2 : h.size === 'BIG' ? C_BIG : C_SMALL }]}>
                      <Text style={styles.sizeBadgeText}>{h.house ? 'H' : h.size === 'BIG' ? 'B' : 'S'}</Text>
                    </View>
                  </View>
                ))}
              </View>
              {pageRows.length === 0 && <Text style={styles.empty}>No results yet</Text>}
            </>
          )}

          {historyTab === 'my' && (
            <View style={{ padding: 10, gap: 8 }}>
              {myRows.map((b) => {
                const won = b.status === 'WON';
                const lost = b.status === 'LOST';
                return (
                  <View key={b.id} style={styles.myRow}>
                    <View style={[styles.myBadge, { backgroundColor: keyColor(b.area) }]}>
                      <Text style={styles.myBadgeText}>{keyLabel(b.area)}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.myPeriod}>{b.periodNumber}</Text>
                      <Text style={styles.myMeta}>
                        Win Go {DURATION_LABEL[b.durationSeconds]} · ₹{Number(b.amount).toFixed(2)}
                        {b.result ? `  ·  Result ${b.result.house ? '⭐ House' : b.result.number}` : ''}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <View style={[styles.statusTag, { borderColor: won ? C_GREEN : lost ? C_RED : MUTED }]}>
                        <Text style={[styles.statusTagText, { color: won ? C_GREEN : lost ? C_RED : MUTED }]}>{won ? 'Succeed' : lost ? 'Failed' : 'Pending'}</Text>
                      </View>
                      <Text style={[styles.myAmount, { color: won ? C_GREEN : lost ? C_RED : MUTED }]}>
                        {won ? `+₹${Number(b.payout).toFixed(2)}` : lost ? `-₹${Number(b.amount).toFixed(2)}` : ''}
                      </Text>
                    </View>
                  </View>
                );
              })}
              {myRows.length === 0 && <Text style={styles.empty}>No bets yet</Text>}
            </View>
          )}

          <View style={styles.pager}>
            <Pressable onPress={() => setPage((p) => Math.max(0, p - 1))} accessibilityRole="button" accessibilityLabel="Previous page" style={[styles.pageBtn, page === 0 && styles.pageOff]}>
              <MaterialCommunityIcons name="chevron-left" size={28} color={page === 0 ? '#9CA3AF' : '#FFFFFF'} />
            </Pressable>
            <Text style={styles.pageText}>
              {page + 1}/{pageCount}
            </Text>
            <Pressable onPress={() => setPage((p) => Math.min(pageCount - 1, p + 1))} accessibilityRole="button" accessibilityLabel="Next page" style={[styles.pageBtn, page >= pageCount - 1 && styles.pageOff]}>
              <MaterialCommunityIcons name="chevron-right" size={28} color={page >= pageCount - 1 ? '#9CA3AF' : '#FFFFFF'} />
            </Pressable>
          </View>
        </View>
      </ScrollView>

      {/* Dims the page while the bet sheet is up; a tap outside it closes it. */}
      <Animated.View pointerEvents={sheetOpen ? 'auto' : 'none'} style={[styles.sheetBackdrop, { opacity: sheet }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setSelection(null)} accessibilityLabel="Close" />
      </Animated.View>

      {/* Bet sheet, tinted by the selection */}
      <Animated.View
        ref={sheetRef}
        collapsable={false}
        pointerEvents={sheetOpen ? 'auto' : 'none'}
        onLayout={(e) => setSheetH(e.nativeEvent.layout.height)}
        style={[styles.sheet, { paddingBottom: insets.bottom + keyboardLift, transform: [{ translateY: sheet.interpolate({ inputRange: [0, 1], outputRange: [sheetH + 40, 0] }) }] }]}
      >
        <View style={[styles.sheetHead, { backgroundColor: selColor }]}>
          <Text style={styles.sheetTitle}>WinGo {DURATION_NAME[duration]}</Text>
          <View style={styles.sheetSelPill}>
            <Text style={styles.sheetSelText}>
              Select{'     '}
              {selection ? sheetName(selection) : ''}
            </Text>
          </View>
        </View>
        {/* The header comes to a point below the choice. */}
        <Svg width={W} height={34} style={styles.sheetPoint}>
          <Path d={`M 0 0 H ${W} V 4 L ${W / 2} 34 L 0 4 Z`} fill={selColor} />
        </Svg>
        <View style={styles.sheetBody}>
          <View style={styles.sheetRow}>
            <Text style={styles.sheetLabel}>Balance</Text>
            <View style={styles.sheetChoices}>
              {UNIT_VALUES.map((v) => (
                <Pressable key={v} onPress={() => setUnit(v)} style={[styles.choice, narrowSheet && styles.choiceNarrow, unit === v && { backgroundColor: selColor }]}>
                  <Text style={[styles.choiceText, narrowSheet && styles.choiceTextNarrow, unit === v && { color: '#FFFFFF' }]}>{v}</Text>
                </Pressable>
              ))}
            </View>
          </View>
          <View style={styles.sheetRow}>
            <Text style={styles.sheetLabel}>Quantity</Text>
            <View style={styles.qtyBox}>
              <Pressable onPress={() => stepQty(-1)} style={[styles.qtyBtn, { backgroundColor: selColor }]} accessibilityRole="button" accessibilityLabel="Less">
                <Text style={styles.qtyBtnText}>-</Text>
              </Pressable>
              <TextInput
                value={qtyText}
                onChangeText={typeQty}
                onBlur={fixQty}
                keyboardType="number-pad"
                inputMode="numeric"
                maxLength={6}
                selectTextOnFocus
                style={styles.qtyInput}
                accessibilityLabel="Quantity"
              />
              <Pressable onPress={() => stepQty(1)} style={[styles.qtyBtn, { backgroundColor: selColor }]} accessibilityRole="button" accessibilityLabel="More">
                <Text style={styles.qtyBtnText}>+</Text>
              </Pressable>
            </View>
          </View>
          <View style={styles.sheetMults}>
            {MULTIPLIERS.map((m) => (
              <Pressable key={m} onPress={() => setMult(m)} style={[styles.choice, narrowSheet && styles.choiceNarrow, mult === m && { backgroundColor: selColor }]}>
                <Text style={[styles.choiceText, narrowSheet && styles.choiceTextNarrow, mult === m && { color: '#FFFFFF' }]}>X{m}</Text>
              </Pressable>
            ))}
          </View>
          {taxPercent > 0 && (
            <Text style={[styles.rulesText, { color: MUTED, marginTop: 6 }]}>
              Tax {taxPercent}%: ₹{round2((perBet * taxPercent) / 100).toFixed(2)} is deducted from this bet; the odds apply to ₹{round2(perBet - (perBet * taxPercent) / 100).toFixed(2)}.
            </Text>
          )}
          {leastStaked && (
            <Pressable onPress={withTapSound(() => setShowRules(true))} hitSlop={8} accessibilityRole="button" accessibilityLabel="Result rule" style={styles.ruleBtn}>
              <MaterialCommunityIcons name="help-circle-outline" size={17} color={C_RED} />
              <Text style={styles.ruleBtnText}>Result rule</Text>
            </Pressable>
          )}
          <View style={styles.agreeRow}>
            <Pressable onPress={() => setAgree(!agree)} style={styles.agreeTick} hitSlop={8} accessibilityRole="checkbox" accessibilityState={{ checked: agree }}>
              <MaterialCommunityIcons name={agree ? 'check-circle' : 'circle-outline'} size={30} color={agree ? selColor : MUTED} />
              <Text style={styles.agreeText}>I agree</Text>
            </Pressable>
            <Pressable onPress={withTapSound(() => setShowRules(true))} hitSlop={8} accessibilityRole="link">
              <Text style={styles.agreeLink}>《Pre-sale rules》</Text>
            </Pressable>
          </View>
        </View>
        <View style={styles.sheetFoot}>
          <Pressable onPress={() => setSelection(null)} style={styles.cancelBtn} accessibilityRole="button">
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
          <Pressable onPress={confirm} disabled={placing} style={[styles.totalBtn, { backgroundColor: selColor }]} accessibilityRole="button">
            <Text style={styles.totalText}>{placing ? 'Placing…' : `Total amount ₹${perBet.toFixed(2)}`}</Text>
          </Pressable>
        </View>
      </Animated.View>

      {/* Win */}
      {win && (
        <Pressable style={styles.overlay} onPress={() => setWin(null)}>
          <Animated.View style={[styles.winCard, { opacity: winPop, transform: [{ scale: winPop.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }]}>
            <LinearGradient colors={['#FFD56B', '#F59E0B', '#E0710E']} style={styles.winTop}>
              <MaterialCommunityIcons name="trophy" size={44} color="#FFFFFF" />
              <Text style={styles.winTitle}>Congratulations</Text>
            </LinearGradient>
            <View style={styles.winBody}>
              <Text style={styles.winLabel}>Lottery results</Text>
              <View style={styles.winResult}>
                {win.result.colors.length > 1 ? (
                  <LinearGradient colors={[HEX[win.result.colors[0]], HEX[win.result.colors[1]]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.winTag}>
                    <Text style={styles.winTagText}>{win.result.colors.map((c) => c[0] + c.slice(1).toLowerCase()).join(' ')}</Text>
                  </LinearGradient>
                ) : (
                  <View style={[styles.winTag, { backgroundColor: HEX[win.result.colors[0]] }]}>
                    <Text style={styles.winTagText}>{win.result.colors.map((c) => c[0] + c.slice(1).toLowerCase()).join(' ')}</Text>
                  </View>
                )}
                <NumberBall n={win.result.number} size={34} />
                <View style={[styles.winTag, { backgroundColor: win.result.size === 'BIG' ? C_BIG : C_SMALL }]}>
                  <Text style={styles.winTagText}>{win.result.size === 'BIG' ? 'Big' : 'Small'}</Text>
                </View>
              </View>
              <Text style={styles.winLabel}>Bonus</Text>
              <Text style={styles.winAmount}>₹{win.amount.toFixed(2)}</Text>
              <Text style={styles.winPeriod}>
                Period: Win Go {DURATION_LABEL[duration]} · {win.period}
              </Text>
            </View>
          </Animated.View>
        </Pressable>
      )}

      {/* Rules */}
      {showRules && (
        <Pressable style={styles.overlay} onPress={() => setShowRules(false)}>
          <View style={styles.rulesCard}>
            <LinearGradient colors={[G1, G2]} style={styles.rulesHead}>
              <Text style={styles.rulesTitle}>How to play</Text>
            </LinearGradient>
            <ScrollView nestedScrollEnabled style={{ maxHeight: 380 }} contentContainerStyle={{ padding: 14, gap: 8 }}>
              {(leastStaked
                ? [
                    `One number 0–9 is chosen every period (${DURATION_LABEL[duration]}). Betting closes in the last ${lockSeconds} seconds.`,
                    'Result rule — least money wins: when betting closes, the number, colour (Green, Red, Violet) and Big / Small with the least money bet on them by all players win. For each number 0–9, the money on every choice it would make a winner is added up, and the number with the smallest total is the result. Ties are decided at random.',
                    soloLeast
                      ? 'This means the result goes against where most players’ money is: the more money is on a choice, the less likely it is to win. The number is not a random draw.'
                      : 'This means the result goes against where most players’ money is: the more money is on a choice, the less likely it is to win. The number is not a random draw, except in a period with only one player (next point).',
                    soloLeast
                      ? 'This applies when only one player has bet on a period too: the number is then the one with the least money on the choices it makes win, so a player on their own who bets on one choice loses.'
                      : soloPercent > 0
                        ? `When only one player has bet on a period there is nobody to compare with, so the number is a normal random draw — but the House takes ${soloPercent}% of such periods: the number is then the one that pays that player the least. A player on their own therefore loses most of the time.`
                        : 'When only one player has bet on a period there is nobody to compare with, so the number is a normal random draw.',
                  ]
                : [
                    `One number 0–9 is drawn every period (${DURATION_LABEL[duration]}). Betting closes in the last ${lockSeconds} seconds.`,
                  ]
              ).concat([
                `⭐ House: one period in five (${housePercent}%) is a House result, shown as ⭐ House. Every bet on a House period loses, whatever the number. All other periods pay the odds below.`,
                `Green: 1, 3, 7, 9 pay ${P.color}X; 5 pays ${P.colorMixed}X.`,
                `Red: 2, 4, 6, 8 pay ${P.color}X; 0 pays ${P.colorMixed}X.`,
                `Violet: 0 or 5 pays ${P.violet}X.`,
                `Number: the exact number pays ${P.number}X.`,
                `Big (5–9) / Small (0–4): ${P.size}X.`,
              ].concat(taxPercent > 0 ? [`Tax: ${taxPercent}% of every bet is deducted as tax when you place it, and the odds apply to the rest — a ₹100 bet counts as ₹${round2(100 - taxPercent)}, so a ${P.size}X win pays ₹${round2((100 - taxPercent) * P.size)}.`] : []))
                .concat(
                  leastStaked
                    ? []
                    : [
                        `Win chances, House included: a number wins ${pctText(0.1 * (1 - housePercent / 100))} of periods, Big or Small ${pctText(0.5 * (1 - housePercent / 100))}, Green or Red ${pctText(0.5 * (1 - housePercent / 100))}, Violet ${pctText(0.2 * (1 - housePercent / 100))}.`,
                      ],
                )
                .concat([`Bet amount = balance × quantity × multiplier; ₹${minStake}–₹${maxStake} per bet, max win ${winLimit(maxPayout)}.`])
                .concat(
                  leastStaked
                    ? [
                        soloLeast
                          ? 'Whether a period is ⭐ House and how ties are decided come from a server seed whose hash is published before the period and the seed itself after it.'
                          : 'Whether a period is ⭐ House, how ties are decided and, with one player only, the random number and whether the House takes the period, come from a server seed whose hash is published before the period and the seed itself after it.',
                      ]
                    : ['Provably fair: each period’s number, and whether it is House, come from a server seed whose hash is published before the period, and the seed itself after it.'],
                )
                .filter((t) => housePercent > 0 || !t.startsWith('⭐ House')).map((t, i) => (
                <Text key={i} style={styles.rulesText}>
                  • {t}
                </Text>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      )}

      {toast && (
        <View pointerEvents="none" style={[styles.toastWrap, { bottom: (sheetOpen ? sheetH : 0) + insets.bottom + 20 }]}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}
    </View>
  );
}

const shadow = { shadowColor: '#0B3D22', shadowOpacity: 0.1, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 };

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAGE_BG },
  // Height is set inline, from where the timers stand.
  top: { position: 'absolute', left: 0, right: 0, top: 0 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6, height: 52 },
  headerBtn: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  logoWrap: { position: 'absolute', left: 88, right: 88, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  logo: { width: 168, maxWidth: '100%', height: 34 },
  headerRight: { flexDirection: 'row', gap: 2 },
  headerIcon: { width: 38, height: 40, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 12, ...shadow },
  down: { transform: [{ scale: 0.96 }] },
  wallet: { marginTop: 6, alignItems: 'center', paddingTop: 16, paddingBottom: 18, borderRadius: 26 },
  walletRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  walletAmount: { color: INK, fontSize: 28, fontWeight: '900' },
  walletLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 2 },
  walletLabel: { fontFamily: SERIF, color: INK, fontSize: 16 },
  walletBtns: { flexDirection: 'row', alignSelf: 'stretch', gap: 18, marginTop: 16, paddingHorizontal: 10 },
  walletBtn: { flex: 1, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  walletBtnOutline: { borderWidth: 1.5, borderColor: G2, backgroundColor: '#FFFFFF', boxShadow: '0px 2px 0px #1D864E' },
  walletBtnFull: { backgroundColor: G2, boxShadow: '0px 3px 0px #0B5A31' },
  walletBtnText: { fontFamily: SERIF, fontSize: 18, fontWeight: '700' },
  notice: { marginTop: 12, height: 42, borderRadius: 21, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 12, paddingRight: 7, ...shadow },
  noticeClip: { flex: 1, height: 42, overflow: 'hidden' },
  // Far wider than the screen, so that the line stays on one row at its own width.
  noticeRun: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4000, flexDirection: 'row', alignItems: 'center' },
  noticeText: { fontFamily: SERIF, color: '#33413A', fontSize: 14, flexShrink: 0 },
  noticeBtn: { height: 28, borderRadius: 14, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 3 },
  noticeBtnText: { fontFamily: SERIF, color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  durations: { marginTop: 12, flexDirection: 'row', padding: 0 },
  durTab: { flex: 1, alignItems: 'center', paddingTop: 10, paddingBottom: 10, gap: 1 },
  durOn: { borderRadius: 18, borderWidth: 1, borderColor: '#DDF0E4' },
  durText: { fontFamily: SERIF, color: '#A9AFB3', fontSize: 13, lineHeight: 18 },
  ticket: { marginTop: 16, height: 132, borderRadius: 14, flexDirection: 'row', ...shadow },
  notch: { position: 'absolute', left: '50%', marginLeft: -10, width: 20, height: 20, borderRadius: 10, backgroundColor: PAGE_BG },
  ticketLeft: { width: '50%', paddingVertical: 12, paddingHorizontal: 12, justifyContent: 'space-between' },
  howBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, height: 30, borderRadius: 15, borderWidth: 1.2, borderColor: '#FFFFFF' },
  howText: { fontFamily: SERIF, color: '#FFFFFF', fontSize: 14 },
  ticketGame: { fontFamily: SERIF, color: '#FFFFFF', fontSize: 15, marginLeft: 4 },
  ticketBalls: { flexDirection: 'row', justifyContent: 'space-between', minHeight: 27, maxWidth: '100%' },
  ticketDivider: { position: 'absolute', left: '50%', marginLeft: -1, top: 14 },
  ticketRight: { flex: 1, paddingVertical: 12, paddingHorizontal: 12, alignItems: 'flex-end', justifyContent: 'space-between' },
  ticketLabel: { fontFamily: SERIF, color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  digits: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  timeBox: { alignItems: 'center', justifyContent: 'center' },
  timeText: { fontFamily: SERIF, color: G3, fontWeight: '900', textAlign: 'center' },
  ticketPeriod: { fontFamily: SERIF, color: '#FFFFFF', fontSize: 18, fontWeight: '700', letterSpacing: 0.3 },
  betPanel: { marginTop: 14, backgroundColor: '#EAEAED', borderRadius: 18, padding: 10 },
  colorRow: { flexDirection: 'row', gap: 14 },
  colorBtn: { flex: 1, height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 11 },
  btnGreen: { borderTopRightRadius: 12, borderBottomLeftRadius: 12 },
  btnViolet: { borderRadius: 12 },
  btnRed: { borderTopLeftRadius: 12, borderBottomRightRadius: 12 },
  colorBtnText: { fontFamily: SERIF, color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
  ballPanel: { marginTop: 14, paddingVertical: 12, paddingHorizontal: 10, borderRadius: 14, backgroundColor: '#F5F5F7', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 6 },
  ballCell: { width: '19%', alignItems: 'center', paddingVertical: 4, borderRadius: 14 },
  ballDown: { transform: [{ scale: 0.9 }] },
  ballFlash: { backgroundColor: '#FFE9A8', transform: [{ scale: 1.1 }] },
  ballRate: { fontFamily: SERIF, color: '#7E8689', fontSize: 13, marginTop: 3 },
  multRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14 },
  randomBtn: { height: 34, paddingHorizontal: 9, borderRadius: 7, borderWidth: 1.2, borderColor: C_RED, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  randomText: { fontFamily: SERIF, color: C_RED, fontSize: 14 },
  multBtn: { flex: 1, height: 34, borderRadius: 7, backgroundColor: '#F7F7F9', alignItems: 'center', justifyContent: 'center' },
  multOn: { backgroundColor: G2 },
  multText: { fontFamily: SERIF, color: '#6B7376', fontSize: 13 },
  bsPill: { flexDirection: 'row', marginTop: 14, height: 46, borderRadius: 23, overflow: 'hidden' },
  bsHalf: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  bsText: { fontFamily: SERIF, color: '#FFFFFF', fontSize: 19, fontWeight: '600' },
  lockOverlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.6)', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 },
  lockDigit: { width: 96, height: 140, borderRadius: 16, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  lockDigitText: { color: G2, fontSize: 96, fontWeight: '900' },
  histTabs: { flexDirection: 'row', gap: 10, marginTop: 18 },
  histTab: { flex: 1, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  histTabText: { fontFamily: SERIF, color: '#7E8689', fontSize: 15, fontWeight: '600' },
  histCard: { marginTop: 14, overflow: 'hidden', padding: 0, borderRadius: 12 },
  tableHead: { flexDirection: 'row', alignItems: 'center', height: 44, paddingHorizontal: 8, backgroundColor: G2 },
  th: { fontFamily: SERIF, color: '#FFFFFF', fontSize: 15, fontWeight: '700', textAlign: 'center' },
  tr: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: '#EEF0F3' },
  td: { color: INK, fontSize: 13, textAlign: 'center' },
  tdSize: { fontFamily: SERIF, fontSize: 16 },
  stats: { paddingVertical: 10, borderBottomWidth: 6, borderBottomColor: '#F1F2F6' },
  statsTitle: { fontFamily: SERIF, color: INK, fontSize: 14, fontWeight: '700', paddingHorizontal: 12, marginBottom: 4 },
  statsRow: { flexDirection: 'row', alignItems: 'center', height: 27 },
  statsLabel: { fontFamily: SERIF, color: '#5C6663', fontSize: 12, paddingLeft: 12 },
  statsValue: { color: '#5C6663', fontSize: 12, textAlign: 'center' },
  dot: { width: 12, height: 12, borderRadius: 6 },
  empty: { color: MUTED, textAlign: 'center', padding: 20 },
  chartRow: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E3E8E5' },
  chartCell: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: '#C9D1CC', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  chartCellText: { color: '#9AA5A0', fontSize: 10, fontWeight: '800' },
  sizeBadge: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginLeft: 6 },
  sizeBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  housePill: { borderRadius: 12, backgroundColor: '#FFF4D6', borderWidth: 1, borderColor: HOUSE_2 },
  housePillText: { color: HOUSE_INK, fontWeight: '900' },
  housePillNote: { color: HOUSE_INK, fontWeight: '600' },
  myRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, backgroundColor: '#F7F9F8' },
  myBadge: { minWidth: 50, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  myBadgeText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  myPeriod: { color: INK, fontSize: 13, fontWeight: '800' },
  myMeta: { color: MUTED, fontSize: 11, fontWeight: '600', marginTop: 2 },
  statusTag: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 },
  statusTagText: { fontSize: 11, fontWeight: '800' },
  myAmount: { fontSize: 13, fontWeight: '900', marginTop: 3 },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 34, paddingVertical: 20 },
  pageBtn: { width: 42, height: 42, borderRadius: 10, backgroundColor: G2, alignItems: 'center', justifyContent: 'center' },
  pageOff: { backgroundColor: '#E7E8EC' },
  pageText: { color: INK, fontSize: 14, fontWeight: '800' },
  sheetBackdrop: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: 'hidden', ...shadow, elevation: 20 },
  sheetHead: { paddingTop: 18, paddingHorizontal: 26, paddingBottom: 2, alignItems: 'center', gap: 12 },
  sheetPoint: { marginTop: -1 },
  sheetTitle: { fontFamily: SERIF, color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
  sheetSelPill: { alignSelf: 'stretch', height: 34, borderRadius: 4, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  sheetSelText: { fontFamily: SERIF, color: '#222222', fontSize: 17 },
  sheetBody: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 18, gap: 18 },
  sheetRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sheetLabel: { fontFamily: SERIF, color: '#333333', fontSize: 20 },
  sheetChoices: { flexDirection: 'row', gap: 6 },
  choice: { minWidth: 34, height: 40, paddingHorizontal: 10, borderRadius: 2, backgroundColor: '#F2F2F2', alignItems: 'center', justifyContent: 'center' },
  choiceNarrow: { paddingHorizontal: 7 },
  choiceText: { fontFamily: SERIF, color: '#333333', fontSize: 19 },
  choiceTextNarrow: { fontSize: 17 },
  qtyBox: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  qtyBtn: { width: 46, height: 40, borderRadius: 2, alignItems: 'center', justifyContent: 'center' },
  qtyBtnText: { fontFamily: SERIF, color: '#FFFFFF', fontSize: 26, lineHeight: 30 },
  qtyInput: { width: 92, height: 40, padding: 0, borderWidth: 1, borderColor: '#CFCFCF', borderRadius: 2, textAlign: 'center', fontFamily: SERIF, fontSize: 19, color: '#333333', backgroundColor: '#FFFFFF' },
  sheetMults: { flexDirection: 'row', justifyContent: 'flex-end', gap: 6 },
  agreeRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  agreeTick: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  agreeText: { fontFamily: SERIF, color: '#333333', fontSize: 17 },
  agreeLink: { fontFamily: SERIF, color: '#E5484D', fontSize: 17 },
  sheetFoot: { flexDirection: 'row', height: 58 },
  cancelBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#25263A' },
  cancelText: { fontFamily: SERIF, color: '#A3A6B8', fontSize: 19 },
  totalBtn: { flex: 2, alignItems: 'center', justifyContent: 'center' },
  totalText: { fontFamily: SERIF, color: '#FFFFFF', fontSize: 19 },
  overlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', zIndex: 1000, elevation: 40 },
  winCard: { width: 296, borderRadius: 22, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  winTop: { alignItems: 'center', paddingVertical: 18, gap: 6 },
  winTitle: { color: '#FFFFFF', fontSize: 23, fontWeight: '900', letterSpacing: 1 },
  winBody: { alignItems: 'center', padding: 16, gap: 8 },
  winLabel: { color: MUTED, fontSize: 12, fontWeight: '700' },
  winResult: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  winTag: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  winTagText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  winAmount: { color: '#E0710E', fontSize: 30, fontWeight: '900' },
  winPeriod: { color: MUTED, fontSize: 11, fontWeight: '600' },
  rulesCard: { width: '88%', borderRadius: 18, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  rulesHead: { paddingVertical: 12, alignItems: 'center' },
  rulesTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '900' },
  rulesText: { color: INK, fontSize: 13, lineHeight: 19 },
  ruleBtn: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 5, marginTop: 6 },
  ruleBtnText: { color: C_RED, fontSize: 13, fontWeight: '800' },
  toastWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 1001, elevation: 41 },
  toastText: { color: '#FFFFFF', backgroundColor: 'rgba(0,0,0,0.85)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, overflow: 'hidden', fontWeight: '700' },
});
