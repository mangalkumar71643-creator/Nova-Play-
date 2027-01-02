import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Keyboard, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  type AviatorConfig,
  type AviatorMyBet,
  type AviatorRoundView,
  cashOutAviatorBet,
  fetchAviatorConfig,
  fetchAviatorCurrentRound,
  fetchAviatorHistory,
  fetchAviatorMyBets,
  placeAviatorBet,
} from '../api/backend';
import { ApiClientError } from '../api/client';
import { showAlert } from '../components/AppAlert';
import { Text } from '../components/AppText';
import { usePullToRefresh } from '../components/PullToRefresh';
import type { RootStackParamList } from '../navigation/types';
import { withTapSound } from '../sound/ui';
import { useAuth } from '../state/AuthContext';
import { useGameState } from '../state/GameStateContext';
import { focusedInput, useAfterKeyboardShown, useKeyboardOverlap } from '../utils/keyboard';
import { NO_LIMIT } from '../utils/limits';
import { ART, BACK, DIM, GOLD, GREEN, PANEL, TEXT, colorOf, fitSize, fmtX, money } from './aviator/art';
import { BetPanel, DEFAULT_AUTO_CASHOUT, type PanelBetState, type PanelSettings } from './aviator/BetPanel';
import { clock, displayMultiplier, noteFlying, noteServerTime } from './aviator/clock';
import { Lists } from './aviator/Lists';
import { type Sheet, Sheets } from './aviator/Sheets';
import { type Cashed, Notes, Stage } from './aviator/Stage';

const MIN_STAKE = 10;
const MAX_STAKE = 100_000;
const MARGIN = 6;
/** The two bars on top, which stay while the page scrolls. */
const HEAD = 50;
const BAR = 42;
/** The results above the stage; the newest stands on the left. */
const STRIP = 14;
type Panel = 1 | 2;
const PANELS: Panel[] = [1, 2];
type Result = { periodNumber: string; x: number };

// Both switches start off: entering Auto mode alone doesn't commit to anything until the player flips one.
const START: PanelSettings = { mode: 'bet', stake: MIN_STAKE, autoStake: MIN_STAKE, autoBetOn: false, autoCashOutOn: false, cashOutAt: DEFAULT_AUTO_CASHOUT };
const isBusy = (b: PanelBetState) => b.status === 'placing' || b.status === 'pending' || b.status === 'cashingOut';

/** The last results; a new one pushes the row to the right. */
const Strip = memo(function Strip({ results, onRound, onMore }: { results: Result[]; onRound: (periodNumber: string) => void; onMore: () => void }) {
  const slide = useRef(new Animated.Value(0)).current;
  const first = results[0]?.periodNumber;
  const was = useRef(first);
  useEffect(() => {
    if (was.current && first && was.current !== first) {
      slide.setValue(-58);
      Animated.timing(slide, { toValue: 0, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    }
    was.current = first;
  }, [first, slide]);
  return (
    <View style={styles.strip}>
      <View style={styles.stripClip}>
        <Animated.View style={[styles.stripRow, { transform: [{ translateX: slide }] }]}>
          {results.slice(0, STRIP).map((r) => (
            <Pressable key={r.periodNumber} onPress={withTapSound(() => onRound(r.periodNumber))} hitSlop={{ top: 6, bottom: 6 }} style={styles.pill} accessibilityLabel={`Result ${fmtX(r.x)}`}>
              <Text style={[styles.pillText, { color: colorOf(r.x) }]}>{fmtX(r.x)}</Text>
            </Pressable>
          ))}
        </Animated.View>
        <LinearGradient pointerEvents="none" colors={['rgba(8, 8, 11, 0)', BACK]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.stripFade} />
      </View>
      <Pressable onPress={withTapSound(onMore)} hitSlop={7} style={styles.more} accessibilityRole="button" accessibilityLabel="Round history">
        <MaterialCommunityIcons name="history" size={15} color="#B9BCC8" />
        <MaterialCommunityIcons name="chevron-down" size={14} color="#B9BCC8" />
      </Pressable>
    </View>
  );
});

export default function AviatorScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const { phone, avatarId } = useAuth();
  const { coins, refreshWallet } = useGameState();

  const [config, setConfig] = useState<AviatorConfig | null>(null);
  useEffect(() => {
    fetchAviatorConfig()
      .then((c) => {
        setConfig(c);
        if (c.growthRate) clock.growthRate = c.growthRate;
      })
      .catch(() => {});
  }, []);
  const minStake = Math.max(MIN_STAKE, config?.minStake ?? MIN_STAKE);
  const maxStake = config?.maxStake ?? MAX_STAKE;

  // ---------------------------------------------------------------- what the player has set
  const [sets, setSets] = useState<Record<Panel, PanelSettings>>({ 1: START, 2: START });
  // Read by the poll loop and by the bets themselves, so that they always use the latest values.
  const setsRef = useRef(sets);
  const onSet = useCallback((panel: Panel, next: Partial<PanelSettings>) => {
    setsRef.current = { ...setsRef.current, [panel]: { ...setsRef.current[panel], ...next } };
    setSets(setsRef.current);
  }, []);
  const [second, setSecond] = useState(true);

  // ---------------------------------------------------------------- the round and the bets
  const [round, setRound] = useState<AviatorRoundView | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [notes, setNotes] = useState<Cashed[]>([]);
  const [myBetIds, setMyBetIds] = useState<string[]>([]);
  const [bet1, setBet1] = useState<PanelBetState>({ status: 'idle' });
  const [bet2, setBet2] = useState<PanelBetState>({ status: 'idle' });
  // A reload would not bring a queued bet back on screen: hold the pull-to-refresh while a bet is in the round.
  usePullToRefresh({
    blockedReason: [bet1, bet2].some(isBusy) ? 'Your bet is still in this round — cash out or wait for the round to end, then pull down to refresh.' : null,
  });

  // Polling reads the latest bet state via refs (not the state variables
  // directly) so the interval set up once on mount always sees the
  // current value without needing to be torn down and recreated.
  const bet1Ref = useRef(bet1);
  const bet2Ref = useRef(bet2);
  const betOf = useCallback((panel: Panel) => (panel === 1 ? bet1Ref : bet2Ref).current, []);
  // Every panel update goes through here so the refs are current at once —
  // the poll loop decides whether to place a queued bet from them, and a
  // ref only synced after the next render could let it place the same bet
  // twice.
  const setPanelBet = useCallback((panel: Panel, next: PanelBetState) => {
    (panel === 1 ? bet1Ref : bet2Ref).current = next;
    (panel === 1 ? setBet1 : setBet2)(next);
  }, []);

  const noteWin = useCallback((betId: string, x: number, win: number) => setNotes((prev) => (prev.some((n) => n.key === betId) ? prev : [...prev.slice(-1), { key: betId, x, win }])), []);
  const onNoteDone = useCallback((key: string) => setNotes((prev) => prev.filter((n) => n.key !== key)), []);

  const loadResults = useCallback(() => {
    fetchAviatorHistory()
      .then((entries) => setResults(entries.map((e) => ({ periodNumber: e.periodNumber, x: Number(e.crashMultiplier) }))))
      .catch(() => {});
  }, []);

  const resolveIfPending = useCallback(
    async (panel: Panel) => {
      const bet = betOf(panel);
      if (bet.status !== 'pending') return;
      const setBet = (next: PanelBetState) => {
        // Only if the panel still shows this bet (not a newer one).
        const now = betOf(panel);
        if (now.status !== 'pending' || now.betId !== bet.betId) return;
        setPanelBet(panel, next);
        if (next.status === 'won') noteWin(bet.betId, next.cashoutMultiplier, next.payout);
      };
      try {
        const bets = await fetchAviatorMyBets();
        const match = bets.find((b) => b.id === bet.betId);
        if (!match) return;
        if (match.status === 'WON') {
          setBet({ status: 'won', payout: Number(match.payout), cashoutMultiplier: Number(match.cashoutMultiplier ?? 0) });
          refreshWallet().catch(() => {});
        } else if (match.status === 'LOST') {
          setBet({ status: 'lost' });
        }
      } catch {
        // Transient failure — next poll tick tries again.
      }
    },
    [betOf, noteWin, refreshWallet, setPanelBet],
  );

  // Coming back to the game in the middle of a round: the bets still in it return to their panels, so they can be cashed out.
  const bringBack = useCallback(
    (bets: AviatorMyBet[], periodNumber: string) => {
      const inAir = bets.filter((b) => b.status === 'PENDING' && b.round.periodNumber === periodNumber).reverse();
      for (const b of inAir) {
        const shown = PANELS.some((p) => {
          const s = betOf(p);
          return (s.status === 'pending' || s.status === 'cashingOut') && s.betId === b.id;
        });
        const free = PANELS.find((p) => betOf(p).status === 'idle');
        if (shown || !free) continue;
        if (free === 2) setSecond(true);
        setPanelBet(free, { status: 'pending', betId: b.id, amount: Number(b.amount), periodNumber, autoCashoutAt: b.autoCashoutAt ? Number(b.autoCashoutAt) : undefined });
      }
    },
    [betOf, setPanelBet],
  );

  // Assigned once placeBetForRound is defined below (the poll effect only
  // reads it later, asynchronously, by which point it's always set).
  const placeBetForRoundRef = useRef<(panel: Panel, roundView: AviatorRoundView) => Promise<void>>(async () => {});

  useEffect(() => {
    let mounted = true;
    const lastPeriod = { current: null as string | null, phase: null as AviatorRoundView['phase'] | null };

    const poll = async () => {
      try {
        const sentAt = Date.now();
        const view = await fetchAviatorCurrentRound();
        if (!mounted) return;
        noteServerTime(view.serverTime, sentAt, Date.now());
        if (view.phase === 'FLYING') noteFlying(view);
        // Re-render the screen only when the round actually changes (new
        // round, take-off, crash); the multiplier ticks on its own.
        setRound((prev) => (prev && prev.periodNumber === view.periodNumber && prev.phase === view.phase && prev.crashMultiplier === view.crashMultiplier ? prev : view));

        if (lastPeriod.current === null) {
          fetchAviatorMyBets()
            .then((bets) => {
              if (!mounted) return;
              setMyBetIds((prev) => [...new Set([...prev, ...bets.map((b) => b.id)])]);
              bringBack(bets, view.periodNumber);
            })
            .catch(() => {});
        }

        const newRound = lastPeriod.current !== null && lastPeriod.current !== view.periodNumber;
        if (newRound) {
          // A new round has started: clear each panel's finished result and
          // any bet left over from an earlier round, but keep a bet queued
          // for this round or one already placed on it.
          for (const panel of PANELS) {
            const b = betOf(panel);
            const stale = b.status === 'won' || b.status === 'lost' || ((b.status === 'pending' || b.status === 'cashingOut') && b.periodNumber !== view.periodNumber);
            if (stale) setPanelBet(panel, { status: 'idle' });
          }
          loadResults();
        }
        lastPeriod.current = view.periodNumber;
        lastPeriod.phase = view.phase;

        // Betting window open: place each panel's queued bet, plus — once
        // per new round — an auto bet for a panel in Auto mode with "Auto
        // bet" on. Uses the freshly fetched view (not the `round` state,
        // which hasn't re-rendered yet) so the phase is never stale. Both
        // panels go out together; the server takes up to two per round.
        if (view.phase === 'BETTING') {
          for (const panel of PANELS) {
            const b = betOf(panel);
            const cfg = setsRef.current[panel];
            if (b.status === 'queued' || (newRound && cfg.mode === 'auto' && cfg.autoBetOn && b.status === 'idle')) placeBetForRoundRef.current(panel, view);
          }
        }

        if (view.phase === 'CRASHED') {
          // The result stands in the row at once; the next round's list brings the same.
          const x = view.crashMultiplier;
          if (x !== null) setResults((prev) => (prev.some((r) => r.periodNumber === view.periodNumber) ? prev : [{ periodNumber: view.periodNumber, x }, ...prev]));
          resolveIfPending(1);
          resolveIfPending(2);
        }
      } catch {
        // Transient network hiccup — just try again on the next tick.
      }
    };

    loadResults();
    // Chained rather than setInterval so a slow response never stacks up
    // overlapping requests behind it.
    let timer: ReturnType<typeof setTimeout> | null = null;
    const loop = async () => {
      await poll();
      // Quicker while flying, so the crash shows the moment it happens.
      if (mounted) timer = setTimeout(loop, lastPeriod.phase === 'FLYING' ? 200 : 300);
    };
    loop();
    return () => {
      mounted = false;
      if (timer) clearTimeout(timer);
    };
  }, [betOf, bringBack, loadResults, resolveIfPending, setPanelBet]);

  // Takes the round view explicitly (rather than reading the `round`
  // state) so the auto-bet trigger in the polling effect above can pass
  // the just-fetched view straight in — using the `round` state there
  // would race against React's render cycle and could see the previous
  // round's stale phase for a tick.
  const placeBetForRound = useCallback(
    async (panel: Panel, roundView: AviatorRoundView) => {
      const set = setsRef.current[panel];
      const isAuto = set.mode === 'auto';
      const stake = isAuto ? set.autoStake : set.stake;
      // Auto Cash Out is its own switch — Auto mode can auto-bet without
      // ever sending an auto cash-out target, if that switch is off.
      const autoCashoutAt = isAuto && set.autoCashOutOn ? set.cashOutAt : undefined;
      const setBet = (next: PanelBetState) => setPanelBet(panel, next);
      setBet({ status: 'placing' });
      try {
        const result = await placeAviatorBet(stake, autoCashoutAt);
        setMyBetIds((prev) => [...prev, result.id]);
        setBet({ status: 'pending', betId: result.id, amount: Number(result.amount), periodNumber: roundView.periodNumber, autoCashoutAt });
        refreshWallet().catch(() => {});
      } catch (err) {
        const message = err instanceof ApiClientError ? err.message : 'Please try again.';
        // Missed the window by a hair (the screen's clock is a poll behind):
        // carry the bet over to the next round instead of dropping it.
        if (/closed/i.test(message)) {
          setBet({ status: 'queued' });
          return;
        }
        setBet({ status: 'idle' });
        showAlert('Bet failed', message);
      }
    },
    [refreshWallet, setPanelBet],
  );
  placeBetForRoundRef.current = placeBetForRound;

  const roundNowRef = useRef(round);
  roundNowRef.current = round;

  // Manual "Bet" button handler — placeBetForRound does the actual work,
  // this just supplies the current round state and its own "closed" guard.
  // Outside the betting window the bet is queued for the next round.
  const placeBet = useCallback(
    (panel: Panel) => {
      const now = betOf(panel);
      if (isBusy(now) || now.status === 'queued') return; // a second tap before the button has changed
      Keyboard.dismiss();
      const r = roundNowRef.current;
      if (r && r.phase === 'BETTING') placeBetForRound(panel, r);
      else setPanelBet(panel, { status: 'queued' });
    },
    [betOf, placeBetForRound, setPanelBet],
  );

  const cancelQueued = useCallback(
    (panel: Panel) => {
      if (betOf(panel).status === 'queued') setPanelBet(panel, { status: 'idle' });
    },
    [betOf, setPanelBet],
  );

  const cashout = useCallback(
    async (panel: Panel) => {
      const bet = betOf(panel);
      const setBet = (next: PanelBetState) => setPanelBet(panel, next);
      if (bet.status !== 'pending') return;
      const { betId, amount, periodNumber, autoCashoutAt } = bet;
      setBet({ status: 'cashingOut', betId, amount, periodNumber });
      try {
        const result = await cashOutAviatorBet(betId);
        setBet({ status: 'won', payout: result.payout, cashoutMultiplier: result.multiplier });
        noteWin(betId, result.multiplier, result.payout);
        refreshWallet().catch(() => {});
      } catch (err) {
        const message = err instanceof ApiClientError ? err.message : 'Please try again.';
        setBet({ status: 'pending', betId, amount, periodNumber, autoCashoutAt });
        // The plane, or the bet's own auto cash-out, was a moment faster: the bet has its result, so show that.
        if (/already/i.test(message)) {
          if (/too late/i.test(message)) setNotes((prev) => [...prev.slice(-1), { key: `late-${betId}`, x: 0, win: 0, text: 'Too late — the plane had already flown away.' }]);
          resolveIfPending(panel);
          return;
        }
        showAlert('Cash out failed', message);
      }
    },
    [betOf, noteWin, refreshWallet, resolveIfPending, setPanelBet],
  );

  // Auto cash-out is paid by the server itself the moment the flight passes
  // the target (exactly the target, aviatorService.ts); once the number on
  // screen gets there too, the panel picks up that result straight away
  // instead of waiting for the crash. Cashing out from here instead could
  // land a hair before the target on the server and pay a little less.
  const autoTriedAt = useRef<Record<string, number>>({});
  useEffect(() => {
    const id = setInterval(() => {
      const r = roundNowRef.current;
      if (!r || r.phase !== 'FLYING') return;
      const m = displayMultiplier(r);
      for (const panel of PANELS) {
        const b = betOf(panel);
        if (b.status !== 'pending' || !b.autoCashoutAt || b.periodNumber !== r.periodNumber || m < b.autoCashoutAt) continue;
        if (Date.now() - (autoTriedAt.current[b.betId] ?? 0) < 500) continue;
        autoTriedAt.current[b.betId] = Date.now();
        resolveIfPending(panel);
      }
    }, 100);
    return () => clearInterval(id);
  }, [betOf, resolveIfPending]);

  // ---------------------------------------------------------------- the second panel
  const corner2 = isBusy(bet2) || bet2.status === 'queued' ? null : 'remove';
  const addSecond = useCallback(() => setSecond(true), []);
  const removeSecond = useCallback(() => {
    onSet(2, { autoBetOn: false }); // a panel that is not seen must not bet
    setSecond(false);
  }, [onSet]);

  // ---------------------------------------------------------------- windows
  const [stack, setStack] = useState<Sheet[]>([]);
  const openRound = useCallback((periodNumber: string) => setStack([{ kind: 'round', periodNumber }]), []);
  const openHistory = useCallback(() => setStack([{ kind: 'history' }]), []);

  // ---------------------------------------------------------------- the keyboard (on the web the browser does this itself)
  const box = useRef<View>(null);
  const scroll = useRef<ScrollView>(null);
  const overlap = useKeyboardOverlap(box);
  const at = useRef({ y: 0, before: null as number | null, tall: 0 });
  useAfterKeyboardShown(() => {
    const input = focusedInput();
    const inner = (scroll.current as unknown as { getInnerViewRef?: () => unknown } | null)?.getInnerViewRef?.();
    if (!input || !inner) return;
    // Only as far as needed to see the whole panel above the keyboard; afterwards the page goes back.
    input.measureLayout(inner, (_x, y, _w, h) => {
      const need = y + h + 76 - at.current.tall;
      if (at.current.before === null) at.current.before = at.current.y;
      if (need > at.current.y) scroll.current?.scrollTo({ y: need, animated: true });
    });
  });
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = Keyboard.addListener('keyboardDidHide', () => {
      const y = at.current.before;
      at.current.before = null;
      if (y !== null) scroll.current?.scrollTo({ y, animated: true });
    });
    return () => sub.remove();
  }, []);

  // ---------------------------------------------------------------- sizes
  const SW = W - 2 * MARGIN;
  const SH = Math.round(Math.min(0.8 * SW, Math.min(360, Math.max(196, 0.33 * H))));
  const name = `Player${phone ? phone.slice(-4) : ''}`;
  const me = useMemo(() => ({ avatarId, bets: myBetIds }), [avatarId, myBetIds]);
  const previous = results[0] ?? null;
  const logo = Math.min(34, W * 0.083);

  return (
    <View style={styles.root}>
      <LinearGradient colors={['#4A1119', '#2A070C']} style={[styles.header, { height: insets.top + HEAD, paddingTop: insets.top }]}>
        <Pressable onPress={withTapSound(() => navigation.goBack())} style={styles.back} hitSlop={8} accessibilityRole="button" accessibilityLabel="Back">
          <MaterialCommunityIcons name="chevron-left" size={30} color={GOLD} />
          <Text style={[styles.brand, { fontSize: Math.min(20, W * 0.052) }]}>NOVAPLAY</Text>
        </Pressable>
        <Pressable onPress={withTapSound(() => navigation.navigate('Deposit'))} style={styles.deposit} accessibilityRole="button">
          <MaterialCommunityIcons name="wallet-plus" size={20} color={GOLD} />
          <Text style={styles.depositText}>Deposit</Text>
        </Pressable>
      </LinearGradient>
      <LinearGradient colors={['#1E2026', '#15161A']} style={styles.bar}>
        <Image source={ART.logo} style={{ width: (logo * 480) / 65 / 1.9, height: logo / 1.9 }} resizeMode="contain" fadeDuration={0} />
        <View style={styles.grow} />
        <Text style={[styles.balance, { fontSize: fitSize(money(coins), W * 0.46 - 18, 16.5) }]} numberOfLines={1} testID="aviator-balance">
          {money(coins)} <Text style={styles.currency}>₹</Text>
        </Text>
        <View style={styles.divider} />
        <Pressable onPress={withTapSound(() => setStack([{ kind: 'menu' }]))} hitSlop={10} accessibilityRole="button" accessibilityLabel="Menu">
          <MaterialCommunityIcons name="menu" size={26} color="#C9CCD6" />
        </Pressable>
      </LinearGradient>

      <View ref={box} collapsable={false} style={styles.grow}>
        <ScrollView
          ref={scroll}
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={32}
          onScroll={(e) => (at.current.y = e.nativeEvent.contentOffset.y)}
          onLayout={(e) => (at.current.tall = e.nativeEvent.layout.height - overlap)}
          contentContainerStyle={[styles.page, { paddingBottom: 18 + insets.bottom + overlap }]}
        >
          <Strip results={results} onRound={openRound} onMore={openHistory} />
          <Stage w={SW} h={SH} round={round} />
          <BetPanel
            n={1}
            width={SW}
            state={bet1}
            round={round}
            set={sets[1]}
            min={minStake}
            max={maxStake}
            corner={second ? null : 'add'}
            onSet={onSet}
            onBet={placeBet}
            onCashout={cashout}
            onCancel={cancelQueued}
            onCorner={addSecond}
          />
          {second && (
            <BetPanel
              n={2}
              width={SW}
              state={bet2}
              round={round}
              set={sets[2]}
              min={minStake}
              max={maxStake}
              corner={corner2}
              onSet={onSet}
              onBet={placeBet}
              onCashout={cashout}
              onCancel={cancelQueued}
              onCorner={removeSecond}
            />
          )}
          {config?.maxPayout != null && config.maxPayout < NO_LIMIT && <Text style={styles.maxWin}>Max win ₹{config.maxPayout.toLocaleString('en-IN')} per bet</Text>}
          <Lists width={SW} periodNumber={round?.periodNumber ?? null} phase={round?.phase ?? null} previous={previous} me={me} minHeight={H - insets.top - HEAD - BAR - 48} onRound={openRound} />
          <View style={[styles.foot, { width: SW }]}>
            <Pressable onPress={withTapSound(() => setStack([{ kind: 'fair' }]))} hitSlop={8} style={styles.fair} accessibilityRole="button">
              <MaterialCommunityIcons name="shield-check" size={15} color={DIM} />
              <Text style={styles.footText}>Provably Fair</Text>
            </Pressable>
            <Text style={styles.footText}>
              Made by <Text style={styles.footBrand}>NOVAPLAY</Text>
            </Text>
          </View>
        </ScrollView>
      </View>

      <Notes notes={notes} top={insets.top + HEAD + BAR + 2} width={Math.min(W - 40, 300)} onDone={onNoteDone} />
      <Sheets stack={stack} onStack={setStack} config={config} min={minStake} avatarId={avatarId} name={name} hash={round?.serverSeedHash ?? null} lastRound={previous?.periodNumber ?? null} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BACK },
  grow: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, borderBottomWidth: 1.5, borderBottomColor: '#7A2A33' },
  back: { flexDirection: 'row', alignItems: 'center' },
  brand: { color: '#F3E3D6', fontWeight: '900', letterSpacing: 1.5 },
  deposit: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, borderRadius: 10, borderWidth: 1, borderColor: '#8A2E38', backgroundColor: '#3A0A10', paddingHorizontal: 12 },
  depositText: { color: GOLD, fontSize: 14, fontWeight: '800' },
  bar: { height: BAR, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: '#2A2C34' },
  balance: { color: GREEN, fontWeight: '800', maxWidth: '46%' },
  currency: { color: DIM, fontSize: 13, fontWeight: '700' },
  divider: { width: 1, height: 24, backgroundColor: '#3A3D48', marginHorizontal: 11 },
  page: { alignItems: 'center' },

  strip: { width: '100%', height: 35, flexDirection: 'row', alignItems: 'center', paddingLeft: MARGIN + 2, paddingRight: MARGIN + 2, gap: 6 },
  stripClip: { flex: 1, height: 27, overflow: 'hidden' },
  stripRow: { flexDirection: 'row', gap: 5 },
  stripFade: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 34 },
  pill: { height: 24, marginTop: 1.5, borderRadius: 12, backgroundColor: PANEL, paddingHorizontal: 9, alignItems: 'center', justifyContent: 'center' },
  pillText: { fontSize: 12, fontWeight: '800' },
  more: { height: 25, borderRadius: 13, flexDirection: 'row', alignItems: 'center', backgroundColor: PANEL, borderWidth: 1, borderColor: '#34363F', paddingLeft: 8, paddingRight: 5 },

  maxWin: { color: DIM, fontSize: 11, fontWeight: '600', textAlign: 'center', marginTop: 8 },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingTop: 12 },
  fair: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  footText: { color: DIM, fontSize: 11.5, fontWeight: '600' },
  footBrand: { color: TEXT, fontWeight: '800', letterSpacing: 0.6 },
});
