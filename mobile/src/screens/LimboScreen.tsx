import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Keyboard, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiClientError } from '../api/client';
import { LimboBet, LimboConfig, fetchLimboConfig, fetchLimboHistory, playLimbo } from '../api/backend';
import { Text, TextInput } from '../components/AppText';
import { PlayOptions, SoundSet, setSoundEnabled, useSoundEnabled } from '../sound/engine';
import type { SoundEvent } from '../sound/types';
import { withTapSound } from '../sound/ui';
import { useGameState } from '../state/GameStateContext';
import { useKeyboardOverlap } from '../utils/keyboard';
import { NO_LIMIT, winLimit } from '../utils/limits';
import LimboNumber, { NumberHandle } from './limbo/LimboNumber';
import { BetButton, Glass, InfoSheet, MenuSheet, PickSheet, RoundButton } from './limbo/LimboParts';
import LimboScene, { SceneHandle } from './limbo/LimboScene';
import { EDGE, GOLD, INK, LOSE, MUTED, SKY, WIN, floor2, fmtX, money, round2 } from './limbo/look';

/*
 * Limbo: pick a target, bet, and a rocket lifts off while the number climbs from 1.00x to the result the server has drawn
 * (backend/src/services/limboService.ts). At the target or past it the bet pays bet × target and the rocket shoots away; below it the
 * rocket bursts. The pictures come from scripts/art/limbo/b3d.
 */
const LOGO = require('../../assets/limbo/logo.webp');
const BET_LEVELS = [1, 2, 5, 10, 20, 50, 100, 200, 500];
const DEFAULT_BET = 10;
const AUTO_OPTIONS = [10, 25, 50, 100];
const TARGET_STEPS = [1.01, 1.1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10, 15, 20, 25, 50, 75, 100, 250, 500, 1000, 2500, 5000, 10000];
const QUICK_TARGETS = [1.5, 2, 3, 5, 10, 100];
const BIG_WIN_X = 10;
const TOAST_MS = 2000;
const RECENT_MAX = 12;

const errorMessage = (err: unknown) => (err instanceof ApiClientError ? err.message : 'Network error — please try again.');

/** How long the number climbs: longer for a bigger result, but never slow. */
const climbMs = (result: number, fast: boolean) => (fast ? Math.min(520, 190 + Math.log10(result) * 110) : Math.min(2300, 540 + Math.log10(result) * 460));
/** From the result to the new rocket on the pad, and (auto) to the next lift-off. */
const HOLD = { won: 1500, lost: 1050, move: 620 };
const NEXT_ROUND = { normal: 1150, fast: 330 };

type Recent = { id: string; v: number; won: boolean };
type Last = { result: number; won: boolean; target: number; payout: number };

export default function LimboScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const { coins, refreshWallet } = useGameState();
  const soundOn = useSoundEnabled();

  const [config, setConfig] = useState<LimboConfig | null>(null);
  const [bet, setBet] = useState(DEFAULT_BET);
  const [target, setTarget] = useState(2);
  const [busy, setBusy] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [autoLeft, setAutoLeft] = useState(0);
  const [shownBalance, setShownBalance] = useState(coins);
  const [last, setLast] = useState<Last | null>(null);
  const [recent, setRecent] = useState<Recent[]>([]);
  const [targetText, setTargetText] = useState<string | null>(null);
  const [chanceText, setChanceText] = useState<string | null>(null);
  const [sheet, setSheet] = useState<'menu' | 'bet' | 'auto' | null>(null);
  const [panel, setPanel] = useState<'bets' | 'rules' | null>(null);
  const [history, setHistory] = useState<LimboBet[] | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const busyRef = useRef(false);
  const autoRef = useRef(0);
  autoRef.current = autoLeft;
  const turboRef = useRef(turbo);
  turboRef.current = turbo;
  const balanceRef = useRef(shownBalance);
  balanceRef.current = shownBalance;
  const stateRef = useRef({ bet, target });
  stateRef.current = { bet, target };
  const box = useRef<View>(null);
  const covered = useKeyboardOverlap(box); // by the phone's keyboard while a target is typed
  const scene = useRef<SceneHandle>(null);
  const number = useRef<NumberHandle>(null);
  const sounds = useRef<SoundSet | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const homeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const doPlayRef = useRef<() => void>(() => {});
  const gain = useRef(new Animated.Value(0)).current;

  const rtp = config?.rtpPercent ?? 90;
  const minStake = config?.minStake ?? 1;
  const maxStake = config?.maxStake ?? 100000;
  const maxPayout = config?.maxPayout ?? NO_LIMIT;
  const minTarget = config?.minTarget ?? 1.01;
  const maxTarget = config?.maxTarget ?? 10000;
  const betLevels = useMemo(() => BET_LEVELS.filter((b) => b >= minStake && b <= maxStake), [minStake, maxStake]);

  const chance = rtp / target;
  const winAmount = floor2(bet * target);
  const overCap = winAmount > maxPayout;
  const locked = busy || autoLeft > 0;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), TOAST_MS);
  }, []);
  const play = useCallback((ev: SoundEvent, opts?: PlayOptions) => sounds.current?.play(ev, opts), []);

  useEffect(() => {
    mountedRef.current = true;
    const set = new SoundSet('limbo');
    sounds.current = set;
    fetchLimboConfig()
      .then((c) => mountedRef.current && setConfig(c))
      .catch(() => {});
    fetchLimboHistory(RECENT_MAX)
      .then((h) => mountedRef.current && setRecent(h.reverse().map((b) => ({ id: b.id, v: Number(b.result), won: b.won }))))
      .catch(() => {});
    return () => {
      mountedRef.current = false;
      sounds.current = null;
      set.release();
      [toastTimer, autoTimer, homeTimer].forEach((t) => t.current && clearTimeout(t.current));
    };
  }, []);

  useEffect(() => {
    if (!busyRef.current) setShownBalance(coins);
  }, [coins]);

  const clampTarget = useCallback((t: number) => Math.min(maxTarget, Math.max(minTarget, round2(t))), [maxTarget, minTarget]);

  const commitTarget = (text: string) => {
    setTargetText(null);
    const t = Number(text.replace(',', '.').replace(/x$/i, ''));
    if (Number.isFinite(t) && t > 0) setTarget(clampTarget(t));
  };
  const commitChance = (text: string) => {
    setChanceText(null);
    const c = Number(text.replace(',', '.'));
    if (text === chance.toFixed(4)) return; // only looked at
    if (Number.isFinite(c) && c > 0) setTarget(clampTarget(rtp / c));
  };
  /** BET or AUTO tapped while a typed target is still open: that target counts. */
  const settleTyped = () => {
    if (targetText === null && chanceText === null) return;
    const typed = Number((targetText ?? chanceText ?? '').replace(',', '.').replace(/x$/i, ''));
    const looked = targetText === null && chanceText === chance.toFixed(4);
    setTargetText(null);
    setChanceText(null);
    Keyboard.dismiss();
    if (looked || !Number.isFinite(typed) || typed <= 0) return;
    const t = clampTarget(targetText !== null ? typed : rtp / typed);
    setTarget(t);
    stateRef.current = { ...stateRef.current, target: t };
  };
  const stepTarget = (dir: -1 | 1) => {
    if (locked) return;
    const next = dir > 0 ? TARGET_STEPS.find((s) => s > target + 1e-9) : [...TARGET_STEPS].reverse().find((s) => s < target - 1e-9);
    if (next !== undefined) setTarget(clampTarget(next));
  };
  const changeBet = (dir: -1 | 1) => {
    if (locked) return;
    const i = betLevels.indexOf(bet);
    const next = i < 0 ? (betLevels.find((b) => (dir > 0 ? b > bet : b >= bet)) ?? bet) : betLevels[Math.min(betLevels.length - 1, Math.max(0, i + dir))];
    setBet(next);
  };
  const scaleBet = (k: 0.5 | 2) => {
    if (locked) return;
    setBet((b) => Math.min(maxStake, Math.max(minStake, Math.round(b * k))));
  };

  const doPlay = useCallback(async () => {
    if (busyRef.current) return;
    const { bet: stake, target: t } = stateRef.current;
    if (stake > balanceRef.current) {
      showToast('Insufficient balance');
      setAutoLeft(0);
      return;
    }
    if (floor2(stake * t) > maxPayout) {
      showToast(`Max win per bet is ${winLimit(maxPayout)}. Lower the bet or the target.`);
      setAutoLeft(0);
      return;
    }
    const fast = turboRef.current;
    busyRef.current = true;
    setBusy(true);
    setShownBalance((b) => round2(b - stake));
    setLast(null);
    if (homeTimer.current) clearTimeout(homeTimer.current);
    number.current?.show(1, 'ice');
    const ready = scene.current?.launch(fast);
    play('start', fast ? { volume: 0.55, rate: 1.25 } : undefined);

    let b: LimboBet;
    try {
      b = await playLimbo(stake, t);
    } catch (err) {
      if (!mountedRef.current) return;
      setShownBalance((v) => round2(v + stake));
      setAutoLeft(0);
      showToast(errorMessage(err));
      await ready;
      scene.current?.calm();
      sounds.current?.fadeOut('start');
      busyRef.current = false;
      setBusy(false);
      refreshWallet().catch(() => {}); // (the answer may have got lost after the bet was taken)
      return;
    }
    await ready;
    if (!mountedRef.current) return;

    const result = Number(b.result);
    const payout = Number(b.payout);
    if (result > 1) {
      scene.current?.fly(fast);
      if (!fast) play('launch');
      await number.current?.climb(result, climbMs(result, fast), t, () => {
        number.current?.pop();
        play('special', fast ? { volume: 0.6 } : undefined);
      });
      if (!mountedRef.current) return;
    }
    number.current?.show(result, b.won ? 'win' : 'lose');
    number.current?.pop();
    sounds.current?.fadeOut('start', 120);
    sounds.current?.fadeOut('launch', b.won ? 700 : 160);
    setLast({ result, won: b.won, target: t, payout });
    setRecent((r) => [...r, { id: b.id, v: result, won: b.won }].slice(-RECENT_MAX));
    gain.setValue(0);
    Animated.timing(gain, { toValue: 1, duration: 300, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }).start();
    if (b.won) {
      scene.current?.away(fast);
      play(t >= BIG_WIN_X ? 'bigwin' : 'win');
      setShownBalance((v) => round2(v + payout));
    } else {
      scene.current?.burst(fast);
      play('lose', fast ? { volume: 0.7 } : undefined);
    }
    homeTimer.current = setTimeout(() => scene.current?.home(HOLD.move), b.won ? HOLD.won : HOLD.lost);
    refreshWallet().catch(() => {});
    busyRef.current = false;
    setBusy(false);

    if (autoRef.current > 0) {
      const next = autoRef.current - 1;
      setAutoLeft(next);
      if (next > 0) autoTimer.current = setTimeout(() => mountedRef.current && doPlayRef.current(), fast ? NEXT_ROUND.fast : NEXT_ROUND.normal);
    }
  }, [gain, maxPayout, play, refreshWallet, showToast]);
  doPlayRef.current = doPlay;

  const startAuto = (n: number) => {
    setSheet(null);
    setAutoLeft(n);
    autoRef.current = n;
    doPlay();
  };
  const stopAuto = () => {
    setAutoLeft(0);
    if (autoTimer.current) clearTimeout(autoTimer.current);
  };
  const openPanel = (p: 'bets' | 'rules') => {
    setSheet(null);
    setPanel(p);
    if (p === 'bets') {
      setHistory(null);
      fetchLimboHistory(30)
        .then((h) => mountedRef.current && setHistory(h))
        .catch(() => mountedRef.current && setHistory([]));
    }
  };

  // ---------- sizes ----------
  const small = H < 640;
  const narrow = W < 350;
  const headerH = insets.top + 46;
  const stripH = 30;
  const rowW = Math.min(W - 16, 460);
  const size = small ? { chip: 28, bet: 46, act: 54, foot: 32, gap: 6 } : { chip: 32, bet: 54, act: 64, foot: 36, gap: 9 };
  const panelH = insets.bottom + 10 + size.chip + size.bet + size.act + size.foot + size.gap * 3 + 6;
  const sceneH = H - panelH + 14; // (it goes on a little behind the panel's round corners)
  const top = headerH + stripH;
  const numH = Math.round(Math.max(58, Math.min(92, H * 0.105)));
  const room = sceneH - 14 - top - numH - 30 - 66;
  const k = Math.max(0.42, Math.min(1.24, room / 264, W / 300));
  const ground = Math.round(sceneH - 14 - 68 - 30 * k);
  const inset = narrow ? 84 : 104;
  const betBtn = Math.min(size.bet - 12, narrow ? 33 : 40);

  return (
    <View ref={box} style={styles.root}>
      <LimboScene ref={scene} width={W} height={sceneH} k={k} ground={ground} heart={top + 8 + numH / 2} top={top} />

      <View style={[styles.header, { paddingTop: insets.top, height: headerH }]}>
        <Pressable onPress={withTapSound(() => navigation.goBack())} style={styles.headBtn} hitSlop={8} accessibilityLabel="Back">
          <MaterialCommunityIcons name="chevron-left" size={27} color={GOLD} />
        </Pressable>
        <Image source={LOGO} style={{ width: narrow ? 104 : 124, height: narrow ? 30 : 36 }} resizeMode="contain" fadeDuration={0} accessibilityLabel="Limbo" />
        <View style={{ flex: 1 }} />
        <Pressable onPress={withTapSound(() => (navigation as any).navigate('Deposit'))} accessibilityRole="button" accessibilityLabel="Deposit">
          <Glass style={styles.deposit}>
            <MaterialCommunityIcons name="wallet-plus" size={17} color={GOLD} />
            <Text style={styles.depositText}>Deposit</Text>
          </Glass>
        </Pressable>
      </View>

      <View style={[styles.strip, { top: headerH, width: rowW, left: (W - rowW) / 2, height: stripH - 3 }]}>
        <View style={styles.recentRow}>
          {recent.length === 0 ? (
            <Text style={styles.recentEmpty} numberOfLines={1}>
              Your recent results show here
            </Text>
          ) : (
            recent
              .slice(-12)
              .reverse()
              .map((r, i) => (
                <View key={r.id} style={[styles.recentPill, r.won && styles.recentWon, i === 0 && styles.recentNew]}>
                  <Text style={[styles.recentText, { color: r.won ? WIN : 'rgba(226,236,255,0.82)' }]}>{fmtX(r.v)}x</Text>
                </View>
              ))
          )}
        </View>
        <Pressable onPress={withTapSound(() => openPanel('bets'))} style={styles.historyBtn} hitSlop={6} accessibilityRole="button" accessibilityLabel="History">
          <MaterialCommunityIcons name="history" size={17} color={INK} />
        </Pressable>
      </View>

      <View style={{ position: 'absolute', top: top + 8, left: 0, right: 0, alignItems: 'center' }} pointerEvents="none">
        <LimboNumber ref={number} height={numH} maxWidth={Math.min(W - 24, 470)} />
        {last ? (
          <Animated.View
            style={[
              styles.plate,
              last.won ? styles.plateWon : styles.plateLost,
              { opacity: gain.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }), transform: [{ scale: gain }] },
            ]}
          >
            <Text style={[styles.plateText, { color: last.won ? '#07351C' : '#FFE3E3' }]} numberOfLines={1} testID="limbo-result">
              {last.won ? `+${money(last.payout)}` : `TARGET ${fmtX(last.target)}x`}
            </Text>
          </Animated.View>
        ) : null}
      </View>

      {/* the target stands at the foot of the scene */}
      <View style={[styles.targetWrap, { bottom: Math.max(panelH + 6, covered + 8) }]} pointerEvents="box-none">
        <Glass style={styles.targetBar} colors={['rgba(16,36,96,0.82)', 'rgba(8,18,56,0.9)']}>
          <RoundButton size={38} icon="minus" label="Lower target" dim={locked} onPress={withTapSound(() => stepTarget(-1))} slop={5} />
          <View style={[styles.inset, { width: inset }]}>
            <Text style={styles.insetLabel}>TARGET</Text>
            <View style={styles.inputRow}>
              <TextInput
                value={targetText ?? target.toFixed(2)}
                onChangeText={setTargetText}
                onFocus={() => setTargetText(target.toFixed(2))}
                onEndEditing={(e) => commitTarget(e.nativeEvent.text)}
                onSubmitEditing={(e) => commitTarget(e.nativeEvent.text)}
                onBlur={() => targetText !== null && commitTarget(targetText)}
                keyboardType="decimal-pad"
                editable={!locked}
                style={[styles.input, { width: inset - 24 }]}
                selectTextOnFocus
                accessibilityLabel="Target multiplier"
              />
              <Text style={styles.unit}>x</Text>
            </View>
          </View>
          <View style={[styles.inset, { width: inset }]}>
            <Text style={styles.insetLabel}>WIN CHANCE</Text>
            <View style={styles.inputRow}>
              <TextInput
                value={chanceText ?? chance.toFixed(chance < 1 ? 4 : 2)}
                onChangeText={setChanceText}
                onFocus={() => setChanceText(chance.toFixed(4))}
                onEndEditing={(e) => commitChance(e.nativeEvent.text)}
                onSubmitEditing={(e) => commitChance(e.nativeEvent.text)}
                onBlur={() => chanceText !== null && commitChance(chanceText)}
                keyboardType="decimal-pad"
                editable={!locked}
                style={[styles.input, { width: inset - 26, color: SKY }]}
                selectTextOnFocus
                accessibilityLabel="Win chance"
              />
              <Text style={styles.unit}>%</Text>
            </View>
          </View>
          <RoundButton size={38} icon="plus" label="Raise target" dim={locked} onPress={withTapSound(() => stepTarget(1))} slop={5} />
        </Glass>
      </View>

      <LinearGradient colors={['#1A3276', '#0D1A48', '#070E2B']} locations={[0, 0.5, 1]} style={[styles.panel, { height: panelH, paddingBottom: insets.bottom }]}>
        <View style={[styles.row, { width: rowW, height: size.chip, gap: narrow ? 5 : 7 }]}>
          {QUICK_TARGETS.map((q) => (
            <Pressable
              key={q}
              onPress={withTapSound(() => !locked && setTarget(clampTarget(q)))}
              style={[styles.quick, target === q && styles.quickOn, locked && styles.dim]}
              accessibilityRole="button"
              accessibilityLabel={`Target ${q}x`}
              accessibilityState={{ selected: target === q }}
            >
              <Text style={[styles.quickText, target === q && { color: '#2A1600' }]}>{q}x</Text>
            </Pressable>
          ))}
        </View>

        <Glass style={[styles.betPill, { width: rowW, height: size.bet, borderRadius: size.bet / 2, marginTop: size.gap }]}>
          <Pressable onPress={withTapSound(() => !locked && setSheet('bet'))} style={[styles.betBox, { height: size.bet - 12 }]} accessibilityRole="button" accessibilityLabel="Choose the bet">
            <Text style={styles.insetLabel}>BET</Text>
            <Text style={styles.betValue} numberOfLines={1} adjustsFontSizeToFit testID="limbo-bet">
              ₹{bet.toLocaleString('en-IN')}
            </Text>
          </Pressable>
          <RoundButton size={betBtn} text="½" label="Half bet" dim={locked} onPress={withTapSound(() => scaleBet(0.5))} />
          <RoundButton size={betBtn} icon="minus" label="Lower bet" dim={locked} onPress={withTapSound(() => changeBet(-1))} />
          <RoundButton size={betBtn} coins label="Bet amounts" dim={locked} onPress={withTapSound(() => !locked && setSheet('bet'))} />
          <RoundButton size={betBtn} icon="plus" label="Raise bet" dim={locked} onPress={withTapSound(() => changeBet(1))} />
          <RoundButton size={betBtn} text="2×" label="Double bet" dim={locked} onPress={withTapSound(() => scaleBet(2))} />
        </Glass>

        <View style={[styles.row, { width: rowW, height: size.act, marginTop: size.gap, gap: narrow ? 7 : 10 }]}>
          <RoundButton
            size={size.act - 4}
            icon={autoLeft > 0 ? 'stop' : 'autorenew'}
            word="AUTO"
            label="Auto bet"
            toggle
            on={autoLeft > 0}
            dim={busy && autoLeft === 0}
            onPress={withTapSound(() => {
              if (autoLeft > 0) stopAuto();
              else if (!busy) {
                settleTyped();
                setSheet('auto');
              }
            })}
          />
          <BetButton
            height={size.act}
            stop={autoLeft > 0}
            dim={busy && autoLeft === 0}
            disabled={busy && autoLeft === 0}
            title={autoLeft > 0 ? `STOP · ${autoLeft}` : busy ? 'LAUNCHING' : 'BET'}
            icon={locked ? undefined : 'play'}
            sub={autoLeft > 0 ? 'auto bets left' : overCap ? `Max win ${winLimit(maxPayout)}` : `WIN ${money(winAmount)}`}
            warn={overCap}
            label={autoLeft > 0 ? 'Stop auto bet' : 'Bet'}
            onPress={() => {
              if (autoLeft > 0) return withTapSound(stopAuto)();
              settleTyped();
              doPlay();
            }}
          />
          <RoundButton size={size.act - 4} icon="lightning-bolt" word="TURBO" label="Turbo" toggle on={turbo} onPress={withTapSound(() => setTurbo((t) => !t))} />
        </View>

        <View style={[styles.row, { width: rowW, height: size.foot, marginTop: size.gap }]}>
          <RoundButton size={size.foot - 2} text="?" label="Help" on onPress={withTapSound(() => openPanel('rules'))} slop={6} />
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <MaterialCommunityIcons name="wallet" size={16} color={GOLD} />
            <Text style={styles.balance} numberOfLines={1} testID="limbo-balance">
              {money(shownBalance)}
            </Text>
          </View>
          <RoundButton size={size.foot - 2} icon="menu" label="Menu" onPress={withTapSound(() => setSheet('menu'))} slop={6} />
        </View>
      </LinearGradient>

      <PickSheet visible={sheet === 'auto'} title="AUTO BET" options={AUTO_OPTIONS} show={(n) => `${n}`} onPick={startAuto} onClose={() => setSheet(null)} />
      <PickSheet
        visible={sheet === 'bet'}
        title="BET"
        options={betLevels}
        chosen={bet}
        show={(n) => `₹${n}`}
        onPick={(n) => {
          setBet(n);
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
      />
      <MenuSheet visible={sheet === 'menu'} soundOn={soundOn} onSound={setSoundEnabled} onBets={() => openPanel('bets')} onRules={() => openPanel('rules')} onClose={() => setSheet(null)} />
      <InfoSheet panel={panel} onPanel={openPanel} config={config} history={history} onClose={() => setPanel(null)} />

      {toast ? (
        <View style={styles.toast} pointerEvents="none">
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#070E2B' },
  dim: { opacity: 0.45 },
  header: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 4, backgroundColor: 'rgba(5,10,32,0.55)' },
  headBtn: { width: 34, height: 36, alignItems: 'center', justifyContent: 'center' },
  deposit: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: 12, borderRadius: 16 },
  depositText: { color: GOLD, fontWeight: '800', fontSize: 13 },
  strip: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    paddingLeft: 5,
    paddingRight: 2,
    borderRadius: 14,
    backgroundColor: 'rgba(6,14,44,0.62)',
    borderWidth: 1,
    borderColor: 'rgba(132,176,255,0.22)',
  },
  recentRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5, overflow: 'hidden' },
  recentEmpty: { color: MUTED, fontSize: 11, fontWeight: '700', marginLeft: 6 },
  recentPill: { paddingHorizontal: 8, height: 20, borderRadius: 10, justifyContent: 'center', backgroundColor: 'rgba(110,146,226,0.2)' },
  recentWon: { backgroundColor: 'rgba(60,240,145,0.17)' },
  recentNew: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.45)' },
  recentText: { fontWeight: '900', fontSize: 11 },
  historyBtn: { width: 34, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: '#2A4BA8', borderWidth: 1, borderColor: EDGE },
  plate: { marginTop: 2, height: 27, paddingHorizontal: 15, borderRadius: 14, justifyContent: 'center', borderWidth: 1.2 },
  plateWon: { backgroundColor: '#4DF29B', borderColor: '#E4FFE9' },
  plateLost: { backgroundColor: 'rgba(120,10,32,0.86)', borderColor: LOSE },
  plateText: { fontWeight: '900', fontSize: 15, letterSpacing: 0.3 },
  targetWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  targetBar: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 50, paddingHorizontal: 6, borderRadius: 25 },
  inset: {
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(3,8,30,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.5)',
    borderBottomColor: 'rgba(132,176,255,0.3)',
  },
  insetLabel: { color: MUTED, fontSize: 8.5, fontWeight: '900', letterSpacing: 1.1 },
  inputRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  input: { color: INK, fontSize: 16, fontWeight: '900', padding: 0, minWidth: 0, height: 21, textAlign: 'center' },
  unit: { color: GOLD, fontWeight: '900', fontSize: 13 },
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingTop: 10,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1.5,
    borderTopColor: 'rgba(255,214,107,0.6)',
  },
  row: { flexDirection: 'row', alignItems: 'center' },
  quick: { flex: 1, height: '100%', borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(60,104,214,0.3)', borderWidth: 1, borderColor: EDGE },
  quickOn: { backgroundColor: GOLD, borderColor: '#FFF3C4' },
  quickText: { color: INK, fontWeight: '900', fontSize: 12.5 },
  betPill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6 },
  betBox: {
    flex: 1,
    marginRight: 6,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(3,8,30,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.5)',
    borderBottomColor: 'rgba(132,176,255,0.3)',
  },
  betValue: { color: '#FFFFFF', fontSize: 18, fontWeight: '900', marginTop: -1 },
  balance: { color: INK, fontWeight: '900', fontSize: 16 },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    top: '42%',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 20,
    backgroundColor: 'rgba(3,8,26,0.94)',
    borderWidth: 1.2,
    borderColor: GOLD,
    maxWidth: '86%',
  },
  toastText: { color: INK, fontSize: 14, fontWeight: '700', textAlign: 'center' },
});
