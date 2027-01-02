import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../../components/AppText';
import { COIN_ROUNDS, CoinBurst, CoinRain } from '../../premium/Coins';
import { Mover, type Track, useClocks } from '../../components/motion/Motion';
import { usePullToRefresh } from '../../components/PullToRefresh';
import type { RootStackParamList } from '../../navigation/types';
import { clamp, rupees } from '../../premium/fmt';
import { shown, spring, steps } from '../../premium/tracks';
import { GameHeader, HEAD } from '../../premium/ui';
import { withTapSound } from '../../sound/ui';
import { useAuth } from '../../state/AuthContext';
import { useGameState } from '../../state/GameStateContext';
import { focusedInput, useAfterKeyboardShown, useKeyboardOverlap } from '../../utils/keyboard';
import { NO_LIMIT } from '../../utils/limits';
import { Lists } from './Lists';
import { Panel, panelSizes } from './Panel';
import { Notes } from './parts';
import { type Sheet, Sheets } from './Sheets';
import { Stage } from './Stage';
import { type CrashGame, type HistoryEntry, PANELS } from './types';
import { isBusy, useCrash } from './useCrash';

const MARGIN = 7;
/** Wider than this, the two panels stand side by side. */
const WIDE = 640;
const MOST = 980;

const SHOW: Track[] = [shown('seen')];
const WORD: Track[] = [{ clock: 'play', at: steps(40), scale: (t) => 0.5 + 0.5 * spring(Math.min(1, t * 4)) }];

/** The jackpot has hit one of the player's bets: gold rains for a few seconds. */
function JackpotShow({ amount, w, h, onDone }: { amount: number; w: number; h: number; onDone: () => void }) {
  const clocks = useClocks(COIN_ROUNDS);
  useEffect(() => {
    clocks.start();
    clocks.level('seen', 1, 250);
    clocks.run('play', 0, 1, 4600);
    const out = setTimeout(() => clocks.level('seen', 0, 400), 4400);
    const end = setTimeout(onDone, 4850);
    return () => {
      clearTimeout(out);
      clearTimeout(end);
      clocks.stop();
    };
  }, [clocks, onDone]);
  return (
    <Mover clocks={clocks} tracks={SHOW} box={{ left: 0, top: 0, width: w, height: h }}>
      <View style={styles.scrim} />
      <CoinRain clocks={clocks} clock="play" w={w} h={h} n={30} d={34} />
      <Mover clocks={clocks} tracks={WORD} box={{ left: 0, top: h * 0.34, width: w, height: 150 }}>
        <View style={styles.jackpot} testID="crash-jackpot-win">
          <Text style={styles.jackpotWord}>JACKPOT!</Text>
          <Text style={styles.jackpotSum}>{rupees(amount)}</Text>
        </View>
      </Mover>
    </Mover>
  );
}

/** Coins out of the button whose bet has won. */
function CashBurst({ mark, w, h, x, y }: { mark: string; w: number; h: number; x: number; y: number }) {
  const clocks = useClocks(COIN_ROUNDS);
  useEffect(() => {
    clocks.start();
    clocks.run('burst', 0, 1, 1250);
    const id = setTimeout(() => clocks.stop(), 1400);
    return () => {
      clearTimeout(id);
      clocks.stop();
    };
  }, [clocks, mark]);
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none">
      <CoinBurst clocks={clocks} clock="burst" x={x} y={y} reach={w * 0.3} rise={h * 0.34} fall={h * 0.3} n={16} d={27} />
    </View>
  );
}

/** A crash game: header, stage, two bet panels, the bets of the round. */
export function CrashScreen({ game }: { game: CrashGame }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const { coins } = useGameState();
  const { avatarId } = useAuth();
  const crash = useCrash(game);
  const { theme } = game;
  const { round, history, bets, sets, config, notes } = crash;
  usePullToRefresh({ blockedReason: isBusy(bets[1]) || isBusy(bets[2]) ? 'Your bet is still in this round — cash out or wait for the round to end, then pull down to refresh.' : null });

  // ---------------------------------------------------------------- windows
  const [stack, setStack] = useState<Sheet[]>([]);
  const openRound = useCallback((r: HistoryEntry) => setStack([{ kind: 'round', round: r }]), []);
  const openHistory = useCallback(() => setStack([{ kind: 'history' }]), []);
  const openJackpot = useCallback(() => setStack([{ kind: 'jackpot' }]), []);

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

  // ---------------------------------------------------------------- sizes: both panels always fit on the screen, the stage takes the rest
  const top = insets.top + HEAD;
  const page = Math.min(W, MOST);
  const wide = page >= WIDE;
  const roomy = H - insets.top - insets.bottom > 800;
  const sizes = useMemo(() => panelSizes(roomy, !!game.half || !!game.nitro), [game.half, game.nitro, roomy]);
  const panelW = wide ? (page - 3 * MARGIN) / 2 : page - 2 * MARGIN;
  const panels = wide ? sizes.height + 6 : 2 * (sizes.height + 6);
  const free = H - top - panels - insets.bottom - 8;
  const stageH = Math.round(clamp(free, 190, wide ? Math.max(300, page * 0.62) : page * 1.06));
  const me = useMemo(() => ({ avatarId, bets: crash.myBetIds }), [avatarId, crash.myBetIds]);
  const fly = game.words.during;

  // Coins fly out of the button that has just won.
  const won = notes.filter((n) => n.kind === 'win').pop();
  const wonPanel = bets[2].status === 'won' && bets[1].status !== 'won' ? 2 : 1;
  const burst = useRef<{ key: string; panel: 1 | 2 } | null>(null);
  if (won && burst.current?.key !== won.key) burst.current = { key: won.key, panel: wonPanel };
  const bx = wide ? (W - page) / 2 + (burst.current?.panel === 2 ? page - MARGIN - panelW * 0.22 : MARGIN + panelW * 0.78) : (W - page) / 2 + page * 0.76;
  const by = top + stageH + 6 + sizes.height * 0.4 + (!wide && burst.current?.panel === 2 ? sizes.height + 6 : 0) - at.current.y;

  return (
    <View style={[styles.root, { backgroundColor: theme.back }]}>
      <GameHeader
        theme={theme}
        logo={game.logo}
        top={insets.top}
        width={W}
        balance={coins}
        onBack={() => navigation.goBack()}
        onDeposit={() => navigation.navigate('Deposit')}
        onMenu={() => setStack([{ kind: 'menu' }])}
        testID="crash-balance"
      />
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
          <Stage game={game} w={page} h={stageH} round={round} clock={crash.clock} results={history} nitro={crash.nitroOn} onRound={openRound} onHistory={openHistory} onJackpot={openJackpot} />
          <View style={wide ? [styles.side, { width: page - 2 * MARGIN }] : undefined}>
            {PANELS.map((n) => (
              <Panel
                key={n}
                game={game}
                n={n}
                width={panelW}
                sizes={sizes}
                state={bets[n]}
                round={round}
                clock={crash.clock}
                set={sets[n]}
                min={crash.minStake}
                max={crash.maxStake}
                minAuto={crash.minAuto}
                onSet={crash.change}
                onBet={crash.bet}
                onCashOut={crash.cashOut}
                onCancel={crash.cancel}
                onHalf={crash.takeHalf}
                onNitro={crash.fireNitro}
              />
            ))}
          </View>
          {config?.maxPayout != null && config.maxPayout < NO_LIMIT && <Text style={[styles.maxWin, { color: theme.dim }]}>Max win ₹{config.maxPayout.toLocaleString('en-IN')} per bet</Text>}
          <Lists
            api={crash.api}
            width={page - 2 * MARGIN}
            periodNumber={round?.periodNumber ?? null}
            phase={round?.phase ?? null}
            me={me}
            theme={theme}
            minHeight={280}
            mark={`${round?.periodNumber}-${round?.phase}-${crash.myBetIds.length}-${notes.length}`}
            fly={fly}
          />
          <View style={[styles.foot, { width: page - 2 * MARGIN }]}>
            <Pressable onPress={withTapSound(() => setStack([{ kind: 'fair' }]))} hitSlop={8} style={styles.fair} accessibilityRole="button" accessibilityLabel="Provably fair">
              <MaterialCommunityIcons name="shield-check-outline" size={15} color={theme.dim} />
              <Text style={[styles.footText, { color: theme.dim }]}>Provably Fair</Text>
            </Pressable>
            <Text style={[styles.footText, { color: theme.dim }]}>
              Made by <Text style={{ color: theme.text, fontWeight: '800' }}>NOVAPLAY</Text>
            </Text>
          </View>
        </ScrollView>
      </View>

      {burst.current && won && <CashBurst key={burst.current.key} mark={burst.current.key} w={W} h={H} x={bx} y={by} />}
      <Notes notes={notes} top={top + 40} width={Math.min(W - 40, 310)} onDone={crash.onNoteDone} />
      {crash.jackpotWin !== null && <JackpotShow amount={crash.jackpotWin} w={W} h={H} onDone={crash.onJackpotDone} />}
      <Sheets
        game={game}
        api={crash.api}
        stack={stack}
        onStack={setStack}
        config={config}
        min={crash.minStake}
        hash={round?.serverSeedHash ?? null}
        last={history[0] ?? null}
        jackpot={crash.jackpot}
        jackpotNow={round?.jackpot ?? null}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  grow: { flex: 1 },
  page: { alignItems: 'center' },
  side: { flexDirection: 'row', justifyContent: 'space-between' },
  maxWin: { fontSize: 11, fontWeight: '600', textAlign: 'center', marginTop: 8 },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingTop: 12 },
  fair: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  footText: { fontSize: 11.5, fontWeight: '600' },
  scrim: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: 'rgba(10, 4, 0, 0.66)' },
  jackpot: { alignItems: 'center' },
  jackpotWord: { color: '#FFD45A', fontSize: 46, lineHeight: 56, fontWeight: '900', letterSpacing: 1, textShadowColor: '#7A2A00', textShadowRadius: 10, textShadowOffset: { width: 0, height: 3 } },
  jackpotSum: { color: '#FFFFFF', fontSize: 36, lineHeight: 46, fontWeight: '900', textShadowColor: '#3A1400', textShadowRadius: 8 },
});
