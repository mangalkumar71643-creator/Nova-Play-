import AsyncStorage from '@react-native-async-storage/async-storage';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, type GestureResponderEvent, Image, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiClientError } from '../api/client';
import {
  RingBoardFill,
  RingBoardRound,
  RingSpinResult,
  cashOutRingBoard,
  fetchRingBoardConfig,
  fetchRingBoardCurrent,
  fetchRingBoardHistory,
  partCashOutRingBoard,
  spinRingBoard,
} from '../api/backend';
import { Text } from '../components/AppText';
import { useClocks } from '../components/motion/Motion';
import { PlayOptions, SoundSet, setSoundEnabled, useSoundEnabled } from '../sound/engine';
import type { SoundEvent } from '../sound/types';
import { withTapSound } from '../sound/ui';
import { useGameState } from '../state/GameStateContext';
import RingBoard, { Flash } from './ring/RingBoard';
import { BonusCard, BonusInfo, Result, ResultCard } from './ring/RingCards';
import RingCoin, { RingCoinHandle } from './ring/RingCoin';
import { BetSheet, InfoSheet, ShapeIcon, Tab } from './ring/RingSheets';
import { BOARD, COIN, EMPTY, FALLBACK, GOLD, INK, KEY, LOOK, MUTED, SHAPES, Segment, boardValue, fillOf, litSegments, money, partValue, ringValue, round2 } from './ring/board';

/*
 * Ring Gauntlet: the rules of Vortex on a board of its own. Three rings play at once (circle 3 segments, triangle 5, square 7). The bet is
 * taken on the first spin of a round, the spins after it are free; the coin in the middle lands a ring's sign (its next segment lights),
 * a blank (nothing) or OUT (the board is lost, the round ends). CASHOUT pays the board, PART CASHOUT its last steps, a sign on a full ring
 * its bonus. Every result comes from the server (backend/src/services/ringBoardService.ts); the pictures from scripts/art/ringgauntlet/b3d.
 */
const A = {
  bg: require('../../assets/ringgauntlet/bg.webp'),
  logo: require('../../assets/ringgauntlet/logo.webp'),
  play: require('../../assets/ringgauntlet/play.webp'),
  stop: require('../../assets/ringgauntlet/stop.webp'),
  glow: require('../../assets/ringgauntlet/glow.webp'),
};
const BET_LEVELS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000];
const DEFAULT_BET = 10;
const BIG_WIN_X = 15;
const TOAST_MS = 2400;
const RESULT_MS = 2800;
const FAST_KEY = 'novaplay:ringgauntlet:fast:v1';

const errorMessage = (err: unknown) => (err instanceof ApiClientError ? err.message : 'Network error — please try again.');
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
type Queued = 'cashout' | 'part' | null;

export default function RingGauntletScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const { coins, refreshWallet } = useGameState();
  const soundOn = useSoundEnabled();

  const [config, setConfig] = useState(FALLBACK);
  const [round, setRound] = useState<RingBoardRound | null>(null);
  /** The board as it is drawn: it follows the round once the coin has landed. */
  const [shown, setShown] = useState<RingBoardFill>(EMPTY);
  const [bet, setBet] = useState(DEFAULT_BET);
  const [balance, setBalance] = useState(coins);
  const [busy, setBusy] = useState(false);
  const [auto, setAuto] = useState(false);
  const [fast, setFast] = useState(false);
  const [flash, setFlash] = useState<Flash | null>(null);
  const [comet, setComet] = useState<Segment | null>(null);
  const [waveColor, setWaveColor] = useState('#FFFFFF');
  const [floater, setFloater] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [bonus, setBonus] = useState<BonusInfo | null>(null);
  const [hint, setHint] = useState<{ text: string; color: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [lastWin, setLastWin] = useState<number | null>(null);
  const [betOpen, setBetOpen] = useState(false);
  const [info, setInfo] = useState<Tab | null>(null);
  const [tab, setTab] = useState<Tab>('rules');
  const [history, setHistory] = useState<RingBoardRound[] | null>(null);

  // The latest of each, for a spin that runs on from the one before (auto).
  const configRef = useRef(config);
  configRef.current = config;
  const betRef = useRef(bet);
  betRef.current = bet;
  const fastRef = useRef(fast);
  fastRef.current = fast;
  const roundRef = useRef<RingBoardRound | null>(null);
  const shownRef = useRef<RingBoardFill>(EMPTY);
  const balanceRef = useRef(balance);
  const busyRef = useRef(false);
  const autoRef = useRef(false);
  const mounted = useRef(true);
  const queued = useRef<Queued>(null);
  const coin = useRef<RingCoinHandle>(null);
  const sounds = useRef<SoundSet | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bonusDone = useRef<(() => void) | null>(null);

  const flashAlpha = useRef(new Animated.Value(0)).current;
  const cometAt = useRef(new Animated.Value(0)).current;
  const wave = useRef(new Animated.Value(0)).current;
  const red = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const coinScale = useRef(new Animated.Value(1)).current;
  const floatAt = useRef(new Animated.Value(0)).current;
  const press = useRef(new Animated.Value(0)).current;
  const clocks = useClocks({ run: 7000, rays: 16000 });

  const putRound = useCallback((r: RingBoardRound | null) => {
    roundRef.current = r;
    setRound(r);
  }, []);
  const putShown = useCallback((f: RingBoardFill) => {
    shownRef.current = f;
    setShown(f);
  }, []);
  const putBalance = useCallback((n: number) => {
    balanceRef.current = n;
    setBalance(n);
  }, []);
  const putBusy = useCallback((b: boolean) => {
    busyRef.current = b;
    setBusy(b);
  }, []);
  const putAuto = useCallback((on: boolean) => {
    autoRef.current = on;
    setAuto(on);
    if (!on && autoTimer.current) {
      clearTimeout(autoTimer.current);
      autoTimer.current = null;
    }
  }, []);
  const play = useCallback((ev: SoundEvent, opts?: PlayOptions) => sounds.current?.play(ev, opts), []);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), TOAST_MS);
  }, []);
  const loadHistory = useCallback(() => {
    fetchRingBoardHistory()
      .then((h) => mounted.current && setHistory(h))
      .catch(() => {});
  }, []);

  /** Puts the screen back on what the server has (after a request failed). */
  const resync = useCallback(() => {
    fetchRingBoardCurrent()
      .then((res) => {
        if (!mounted.current) return;
        putRound(res.round);
        putShown(fillOf(res.round));
      })
      .catch(() => {});
    refreshWallet().catch(() => {});
  }, [putRound, putShown, refreshWallet]);

  useEffect(() => {
    if (!busyRef.current) putBalance(coins);
  }, [coins, putBalance]);

  useEffect(() => {
    mounted.current = true;
    const set = new SoundSet('ringgauntlet');
    sounds.current = set;
    clocks.start();
    fetchRingBoardConfig()
      .then((c) => mounted.current && setConfig(c))
      .catch(() => {});
    // A round left open goes on where it was; one of the old game has just been cashed out.
    fetchRingBoardCurrent()
      .then((res) => {
        if (!mounted.current || busyRef.current) return;
        putRound(res.round);
        putShown(fillOf(res.round));
        if (res.round) setBet(res.round.stake);
        if (res.oldPayout > 0) {
          showToast(`Your earlier round was cashed out: ${money(res.oldPayout)}`);
          refreshWallet().catch(() => {});
        }
      })
      .catch(() => {});
    AsyncStorage.getItem(FAST_KEY)
      .then((v) => mounted.current && v === 'on' && setFast(true))
      .catch(() => {});
    return () => {
      mounted.current = false;
      autoRef.current = false;
      clocks.stop();
      if (toastTimer.current) clearTimeout(toastTimer.current);
      if (autoTimer.current) clearTimeout(autoTimer.current);
      set.release();
      sounds.current = null;
    };
    // Mount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!result) return;
    const id = setTimeout(() => setResult(null), RESULT_MS);
    return () => clearTimeout(id);
  }, [result]);

  const levels = useMemo(() => BET_LEVELS.filter((b) => b >= config.minStake && b <= config.maxStake), [config.minStake, config.maxStake]);

  // ---------- effects on the board ----------
  const flashNow = useCallback(
    (segments: Segment[], color: string, ms = 700) => {
      if (segments.length === 0) return;
      setFlash({ segments, color });
      flashAlpha.setValue(0.8);
      Animated.timing(flashAlpha, { toValue: 0, duration: ms, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start(({ finished }) => {
        if (finished && mounted.current) setFlash(null);
      });
    },
    [flashAlpha],
  );
  const waveNow = useCallback(
    (color: string) => {
      setWaveColor(color);
      wave.setValue(1);
      Animated.timing(wave, { toValue: 0, duration: 720, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
      coinScale.setValue(1.14);
      Animated.spring(coinScale, { toValue: 1, friction: 5, tension: 130, useNativeDriver: true }).start();
    },
    [coinScale, wave],
  );
  const outNow = useCallback(() => {
    shake.setValue(0);
    Animated.sequence([9, -9, 7, -7, 4, 0].map((x) => Animated.timing(shake, { toValue: x, duration: 52, easing: Easing.linear, useNativeDriver: true }))).start();
    red.setValue(1);
    Animated.timing(red, { toValue: 0, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [red, shake]);
  const floatNow = useCallback(
    (text: string) => {
      setFloater(text);
      floatAt.setValue(0);
      Animated.timing(floatAt, { toValue: 1, duration: 1500, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(({ finished }) => {
        if (finished && mounted.current) setFloater(null);
      });
    },
    [floatAt],
  );

  /** What the spin does, once the coin lies still. */
  const showSpin = useCallback(
    async (res: RingSpinResult, quick: boolean) => {
      const cfg = configRef.current;
      const over = res.round.status !== 'PENDING';
      const next = over ? EMPTY : fillOf(res.round);
      const { symbol } = res;
      putBalance(res.balance);

      if (symbol === 'BLANK') {
        setHint({ text: 'BLANK · SPIN AGAIN', color: LOOK.BLANK.light });
        play('tick');
        await wait(quick ? 0 : 80);
      } else if (symbol === 'OUT') {
        const lost = litSegments(res.before);
        const value = round2(res.round.stake * boardValue(cfg, res.before));
        setHint({ text: 'OUT · ROUND OVER', color: LOOK.OUT.light });
        waveNow(LOOK.OUT.main);
        outNow();
        flashNow(lost, LOOK.OUT.main, 900);
        putShown(EMPTY);
        play('special');
        await wait(quick ? 220 : 420);
        if (!mounted.current) return;
        play('lose');
        setResult({
          lost: true,
          title: 'OUT!',
          amount: 0,
          headline: value > 0 ? `${money(value)} lost` : 'Round over',
          note: res.round.payout > 0 ? `You keep the ${money(res.round.payout)} paid in this round` : 'The next spin starts a new round',
        });
      } else {
        const ring = cfg.rings.find((r) => r.ring === symbol);
        const full = ring?.ladder.length ?? 0;
        const was = res.before[KEY[symbol]];
        const look = LOOK[symbol];
        waveNow(look.main);
        if (was < full) {
          // The sign flies to its ring and lights the next segment.
          const seg = { ring: symbol, index: was };
          setComet(seg);
          cometAt.setValue(0);
          Animated.timing(cometAt, { toValue: 1, duration: quick ? 150 : 260, easing: Easing.in(Easing.quad), useNativeDriver: true }).start();
          await wait(quick ? 130 : 230);
          if (!mounted.current) return;
          putShown({ ...res.before, [KEY[symbol]]: was + 1 });
          setHint({ text: `${look.name.toUpperCase()} · ${ringValue(cfg, symbol, was + 1)}x${was + 1 === full ? ' · FULL RING' : ''}`, color: look.light });
          play('land');
          play('step', { rate: Math.min(1.6, 1 + 0.07 * was) });
          await wait(quick ? 110 : 260);
        } else if (res.bonusAdd === null) {
          // A hit on a full ring: paid at once, the ring stays full.
          flashNow(litSegments({ ...EMPTY, [KEY[symbol]]: full }), '#FFF3C4', 1100);
          setHint({ text: `FULL RING · +${ring?.bonus}x PAID`, color: look.light });
          if (res.instant > 0) floatNow(`+${money(res.instant)}`);
          setLastWin(res.instant);
          play('win');
          await wait(quick ? 420 : 850);
        } else {
          // The square ring's bonus.
          const add = res.bonusAdd;
          flashNow(litSegments({ ...EMPTY, [KEY[symbol]]: full }), '#FFF3C4', 1100);
          setHint({ text: 'RING BONUS!', color: look.light });
          putAuto(false);
          play('reveal');
          await new Promise<void>((resolve) => {
            bonusDone.current = resolve;
            setBonus({ base: ring?.ladder[full - 1] ?? 0, add, adds: cfg.bonusAdds, amount: res.instant });
          });
          if (!mounted.current) return;
          setBonus(null);
          setLastWin(res.instant);
        }
      }
      if (!mounted.current) return;

      if (res.cashedOut > 0) {
        flashNow(litSegments(shownRef.current), '#FFF3C4', 900);
        play('bigwin');
        setLastWin(res.cashedOut);
        setResult({
          title: res.round.endReason === 'MAX_PAYOUT' ? 'MAX WIN' : 'CASHED OUT',
          amount: res.cashedOut,
          big: true,
          note: res.round.endReason === 'SPIN_LIMIT' ? `${cfg.maxSpins} spins: the round was closed` : undefined,
        });
      }
      // Auto plays one round.
      if (over) putAuto(false);
      putShown(next);
      putRound(over ? null : res.round);
    },
    [cometAt, flashNow, floatNow, outNow, play, putAuto, putBalance, putRound, putShown, waveNow],
  );

  // ---------- the player's moves ----------
  const spinRef = useRef<() => void>(() => {});
  const cashRef = useRef<() => void>(() => {});
  const partRef = useRef<() => void>(() => {});

  const spin = useCallback(async () => {
    if (busyRef.current) return;
    const cfg = configRef.current;
    const current = roundRef.current;
    const stake = current ? current.stake : betRef.current;
    if (!current && (stake < cfg.minStake || stake > cfg.maxStake)) {
      putAuto(false);
      return showToast(`Bet must be ₹${cfg.minStake} – ₹${cfg.maxStake}`);
    }
    if (!current && stake > balanceRef.current + 1e-9) {
      putAuto(false);
      return showToast('Not enough balance');
    }
    putBusy(true);
    setResult(null);
    setHint(null);
    const before = balanceRef.current;
    if (!current) putBalance(round2(before - stake)); // the spins after the first are free
    coin.current?.start(fastRef.current);
    play(current ? 'tick' : 'start');
    const started = Date.now();
    try {
      const res = await spinRingBoard(stake);
      if (!mounted.current) return;
      const quick = fastRef.current;
      await wait(Math.max(0, (quick ? 180 : 300) - (Date.now() - started)));
      if (!mounted.current) return;
      await coin.current?.land(res.symbol);
      if (!mounted.current) return;
      await showSpin(res, quick);
    } catch (err) {
      if (!mounted.current) return;
      putAuto(false);
      queued.current = null;
      putBalance(before);
      await coin.current?.land('BLANK');
      if (!mounted.current) return;
      showToast(errorMessage(err));
      resync();
    } finally {
      if (mounted.current) {
        putBusy(false);
        const then = queued.current;
        queued.current = null;
        if (then === 'cashout') cashRef.current();
        else if (then === 'part') partRef.current();
        else if (autoRef.current) autoTimer.current = setTimeout(() => spinRef.current(), fastRef.current ? 90 : 320);
        else refreshWallet().catch(() => {});
      }
    }
  }, [play, putAuto, putBalance, putBusy, refreshWallet, resync, showSpin, showToast]);
  spinRef.current = spin;

  const cashOut = useCallback(async () => {
    const current = roundRef.current;
    putAuto(false);
    if (busyRef.current) {
      queued.current = 'cashout'; // as soon as the spin that is running has landed
      return;
    }
    if (!current || boardValue(configRef.current, shownRef.current) <= 0) return;
    putBusy(true);
    try {
      const was = shownRef.current;
      const x = boardValue(configRef.current, was);
      const res = await cashOutRingBoard(current.id);
      if (!mounted.current) return;
      flashNow(litSegments(was), '#FFF3C4', 900);
      const big = x >= BIG_WIN_X;
      play('cashout');
      play(big ? 'bigwin' : 'win');
      putBalance(res.balance);
      putShown(EMPTY);
      putRound(null);
      setHint(null);
      setLastWin(res.paid);
      setResult({ title: 'CASHOUT', amount: res.paid, note: `${x}x your ${money(current.stake)} bet`, big });
    } catch (err) {
      if (!mounted.current) return;
      showToast(errorMessage(err));
      resync();
    } finally {
      if (mounted.current) {
        putBusy(false);
        refreshWallet().catch(() => {});
      }
    }
  }, [flashNow, play, putAuto, putBalance, putBusy, putRound, putShown, refreshWallet, resync, showToast]);
  cashRef.current = cashOut;

  const partOut = useCallback(async () => {
    const current = roundRef.current;
    putAuto(false);
    if (busyRef.current) {
      queued.current = 'part';
      return;
    }
    if (!current || partValue(configRef.current, shownRef.current) <= 0) return;
    putBusy(true);
    try {
      const was = shownRef.current;
      const res = await partCashOutRingBoard(current.id);
      if (!mounted.current) return;
      const open = res.round.status === 'PENDING';
      flashNow(
        SHAPES.filter((r) => was[KEY[r]] >= 2).map((ring) => ({ ring, index: was[KEY[ring]] - 1 })),
        GOLD,
        900,
      );
      floatNow(`+${money(res.paid)}`);
      play('cashout');
      putBalance(res.balance);
      putShown(open ? fillOf(res.round) : EMPTY);
      putRound(open ? res.round : null);
      setLastWin(res.paid);
    } catch (err) {
      if (!mounted.current) return;
      showToast(errorMessage(err));
      resync();
    } finally {
      if (mounted.current) {
        putBusy(false);
        refreshWallet().catch(() => {});
      }
    }
  }, [flashNow, floatNow, play, putAuto, putBalance, putBusy, putRound, putShown, refreshWallet, resync, showToast]);
  partRef.current = partOut;

  const toggleAuto = () => {
    if (autoRef.current) return putAuto(false);
    putAuto(true);
    spin();
  };
  const toggleFast = () => {
    const on = !fast;
    setFast(on);
    showToast(on ? 'Fast spins on' : 'Fast spins off');
    AsyncStorage.setItem(FAST_KEY, on ? 'on' : 'off').catch(() => {});
  };
  const locked = busy || auto || round !== null;
  const openBet = () => (locked ? showToast('The bet can be changed after this round') : setBetOpen(true));
  const stepBet = (dir: 1 | -1) => {
    if (locked) return showToast('The bet can be changed after this round');
    const next = dir === 1 ? levels.find((b) => b > bet) : [...levels].reverse().find((b) => b < bet);
    if (next) setBet(next);
  };
  const openInfo = (t: Tab) => {
    setTab(t);
    setInfo(t);
    if (t === 'history') loadHistory();
  };

  // ---------- sizes ----------
  const headerH = insets.top + 46;
  // The button stands free between the boxes, so that a tap on the bet arrows or on CASHOUT never lands on it.
  const playSize = Math.max(68, Math.min(84, W * 0.205));
  const playGap = playSize + 14;
  // Only the round face counts, not the corners of its square. (A press without a place, e.g. from a screen reader, always does.)
  const onFace = (e: GestureResponderEvent) => {
    const { locationX, locationY } = e.nativeEvent;
    return !(Math.hypot(locationX - playSize / 2, locationY - playSize / 2) > playSize / 2);
  };
  const controlsH = insets.bottom + 157;
  const plateH = 50;
  const room = H - headerH - controlsH - plateH - 26;
  const size = Math.round(Math.max(220, Math.min(W - 12, room, 540)));
  const rowW = Math.min(W - 20, 440);
  const boxW = (rowW - playGap) / 2;

  const x = boardValue(config, shown);
  const stake = round ? round.stake : bet;
  const value = round2(Math.floor(stake * x * 100 + 1e-6) / 100);
  const part = round2(Math.floor(stake * partValue(config, shown) * 100 + 1e-6) / 100);
  const canCash = round !== null && value > 0;
  const canPart = round !== null && part > 0;
  const balanceText = money(balance);
  const line = hint ?? (busy ? { text: ' ', color: MUTED } : round ? { text: 'SPIN FREE OR CASHOUT', color: GOLD } : { text: 'ONE BET · FREE SPINS', color: MUTED });

  return (
    <View style={styles.root}>
      <Image source={A.bg} style={styles.fill} resizeMode="cover" fadeDuration={0} />

      <View style={[styles.header, { paddingTop: insets.top, height: headerH }]}>
        <Pressable onPress={withTapSound(() => navigation.goBack())} style={styles.headBtn} hitSlop={8} accessibilityLabel="Back">
          <MaterialCommunityIcons name="chevron-left" size={26} color={GOLD} />
        </Pressable>
        <Image source={A.logo} style={[styles.logo, W < 350 && { width: 96 }]} resizeMode="contain" fadeDuration={0} accessibilityLabel="Ring Gauntlet" />
        <View style={{ flex: 1 }} />
        <Pressable onPress={withTapSound(() => (navigation as any).navigate('Deposit'))} style={[styles.deposit, W < 350 && { paddingHorizontal: 9 }]} accessibilityLabel="Deposit">
          <MaterialCommunityIcons name="wallet-plus" size={16} color={GOLD} />
          <Text style={styles.depositText}>Deposit</Text>
        </Pressable>
        <Pressable onPress={withTapSound(() => openInfo('rules'))} style={styles.headBtn} hitSlop={6} accessibilityLabel="Rules">
          <MaterialCommunityIcons name="menu" size={21} color={GOLD} />
        </Pressable>
      </View>

      <View style={[styles.stage, { top: headerH, bottom: controlsH }]}>
        {/* what each ring is worth now, and the board */}
        <LinearGradient colors={['#8A6420', '#FFE39A', '#8A6420']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.plateEdge, { width: rowW, height: plateH - 6 }]}>
          <LinearGradient colors={['#231B10', '#0D0A07']} style={styles.plate}>
            {SHAPES.map((ring) => {
              const level = shown[KEY[ring]];
              const r = config.rings.find((q) => q.ring === ring);
              const full = level >= (r?.ladder.length ?? 0);
              const then = full ? (r?.bonus ? `+${r.bonus}x` : 'BONUS') : `${r?.ladder[level]}x`;
              return (
                <View key={ring} style={styles.ringCell}>
                  <ShapeIcon ring={ring} size={W < 350 ? 15 : 18} />
                  <View style={{ marginLeft: W < 350 ? 4 : 5 }}>
                    <Text style={[styles.ringNow, level > 0 && { color: LOOK[ring].light }]} numberOfLines={1}>
                      {level > 0 ? `${ringValue(config, ring, level)}x` : '–'}
                    </Text>
                    <Text style={[styles.ringNext, W < 350 && { fontSize: 8.5 }]} numberOfLines={1}>
                      next {then}
                    </Text>
                  </View>
                </View>
              );
            })}
            <View style={[styles.total, W < 350 && { width: 60 }]}>
              <Text
                style={[styles.totalText, `${x}`.length > 5 && { fontSize: 15 }, W < 350 && { fontSize: `${x}`.length > 4 ? 11 : 16 }, x === 0 && { color: MUTED }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                testID="rg-x"
              >
                {x}x
              </Text>
            </View>
          </LinearGradient>
        </LinearGradient>

        <Animated.View style={{ width: size, height: size, marginTop: 4, transform: [{ translateX: shake }] }}>
          <RingBoard size={size} config={config} fill={shown} flash={flash} flashAlpha={flashAlpha} comet={comet} cometAt={cometAt} waveColor={waveColor} wave={wave} clocks={clocks}>
            <Animated.View style={{ transform: [{ scale: coinScale }] }}>
              <RingCoin ref={coin} size={(COIN * size) / BOARD} />
            </Animated.View>
          </RingBoard>
          {floater ? (
            <Animated.View
              style={[
                styles.floater,
                {
                  opacity: floatAt.interpolate({ inputRange: [0, 0.1, 0.7, 1], outputRange: [0, 1, 1, 0] }),
                  transform: [
                    { translateY: floatAt.interpolate({ inputRange: [0, 1], outputRange: [10, -size * 0.2] }) },
                    { scale: floatAt.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0.5, 1.12, 1] }) },
                  ],
                },
              ]}
              pointerEvents="none"
            >
              <Text style={styles.floatText}>{floater}</Text>
            </Animated.View>
          ) : null}
        </Animated.View>

        <Text style={[styles.hint, { color: line.color }]} numberOfLines={1} adjustsFontSizeToFit testID="rg-hint">
          {line.text}
        </Text>

        <Pressable
          onPress={withTapSound(toggleAuto)}
          style={[styles.corner, { left: 10 }, auto && styles.cornerOn]}
          accessibilityRole="button"
          accessibilityLabel={auto ? 'Stop auto' : 'Auto'}
          accessibilityState={{ selected: auto }}
        >
          <MaterialCommunityIcons name={auto ? 'stop' : 'autorenew'} size={20} color={auto ? '#2A1600' : GOLD} />
          <Text style={[styles.cornerText, auto && { color: '#2A1600' }]}>{auto ? 'STOP' : 'AUTO'}</Text>
        </Pressable>
        <Pressable
          onPress={withTapSound(toggleFast)}
          style={[styles.corner, { right: 10 }, fast && styles.cornerOn]}
          accessibilityRole="button"
          accessibilityLabel="Fast spins"
          accessibilityState={{ selected: fast }}
        >
          <MaterialCommunityIcons name="lightning-bolt" size={20} color={fast ? '#2A1600' : GOLD} />
          <Text style={[styles.cornerText, fast && { color: '#2A1600' }]}>FAST</Text>
        </Pressable>

        {result ? <ResultCard result={result} width={Math.min(W, 460)} clocks={clocks} onClose={() => setResult(null)} /> : null}
        {bonus ? <BonusCard bonus={bonus} fast={fast} width={Math.min(W, 460)} clocks={clocks} onPicked={() => play('bigwin')} onDone={() => bonusDone.current?.()} /> : null}
      </View>

      <Animated.View style={[styles.fill, { backgroundColor: '#B00018', opacity: red.interpolate({ inputRange: [0, 1], outputRange: [0, 0.34] }) }]} pointerEvents="none" />

      <View style={[styles.controls, { height: controlsH, paddingBottom: insets.bottom }]}>
        <View style={[styles.row, { width: rowW, gap: playGap }]}>
          <View style={[styles.box, { width: boxW, height: 44, justifyContent: 'center', paddingHorizontal: 12 }]}>
            <Text style={styles.boxLabel}>BALANCE</Text>
            <Text style={[styles.balance, balanceText.length > 12 ? { fontSize: 12 } : balanceText.length > 10 ? { fontSize: 13.5 } : null]} testID="rg-balance" numberOfLines={1}>
              {balanceText}
            </Text>
          </View>
          <Pressable onPress={canPart ? withTapSound(partOut) : undefined} accessibilityRole="button" accessibilityLabel="Part cashout" accessibilityState={{ disabled: !canPart }}>
            <View style={[styles.box, { width: boxW, height: 44, alignItems: 'center', justifyContent: 'center' }, canPart && styles.partOn]}>
              <Text style={[styles.partText, boxW < 130 && { fontSize: 10.5, letterSpacing: 0 }, canPart && { color: GOLD }]} numberOfLines={1} adjustsFontSizeToFit>
                PART CASHOUT
              </Text>
              {canPart ? (
                <Text style={styles.partSub} numberOfLines={1} testID="rg-part">
                  {money(part)}
                </Text>
              ) : null}
            </View>
          </Pressable>
        </View>

        <View style={[styles.row, { width: rowW, gap: playGap, marginTop: 9 }]}>
          <View style={[styles.box, { width: boxW, height: 62, flexDirection: 'row', alignItems: 'center', paddingLeft: 12, paddingRight: 5 }, locked && { opacity: 0.6 }]}>
            <Pressable onPress={withTapSound(openBet)} style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel="Bet">
              <Text style={styles.boxLabel}>BET</Text>
              <Text style={styles.betValue} testID="rg-bet" numberOfLines={1} adjustsFontSizeToFit>
                ₹{stake.toLocaleString('en-IN')}
              </Text>
            </Pressable>
            <View style={styles.arrows}>
              <Pressable onPress={withTapSound(() => stepBet(1))} hitSlop={6} style={styles.arrow} accessibilityLabel="Raise the bet">
                <MaterialCommunityIcons name="chevron-up" size={22} color={GOLD} />
              </Pressable>
              <Pressable onPress={withTapSound(() => stepBet(-1))} hitSlop={6} style={styles.arrow} accessibilityLabel="Lower the bet">
                <MaterialCommunityIcons name="chevron-down" size={22} color={GOLD} />
              </Pressable>
            </View>
          </View>
          <Pressable
            onPress={canCash ? cashOut : undefined}
            style={({ pressed }) => pressed && canCash && { transform: [{ scale: 0.97 }] }}
            accessibilityRole="button"
            accessibilityLabel="Cashout"
            accessibilityState={{ disabled: !canCash }}
          >
            <LinearGradient
              colors={canCash ? ['#FFF0B4', '#F6B62C', '#B8730C'] : ['#1E1A14', '#14110D']}
              style={[styles.box, { width: boxW, height: 62, alignItems: 'center', justifyContent: 'center' }, canCash && { borderColor: '#FFF6D4' }]}
            >
              <Text style={[styles.cashText, canCash && { color: '#2A1600' }]}>CASHOUT</Text>
              {canCash ? (
                <Text style={styles.cashValue} testID="rg-cash" numberOfLines={1} adjustsFontSizeToFit>
                  {money(value)}
                </Text>
              ) : null}
            </LinearGradient>
          </Pressable>
        </View>

        <View style={{ marginTop: 14, alignItems: 'center' }}>
          <Text style={styles.lastWin} testID="rg-last">
            LAST WIN: {lastWin === null ? '–' : money(lastWin)}
          </Text>
        </View>

        {/* the big button sits across the rows */}
        {/* A phone's browser moves a tap that lands just beside a button onto it. This pad round the button takes such taps and does nothing. */}
        {Platform.OS === 'web' && <Pressable onPress={() => {}} accessible={false} focusable={false} style={[styles.playPad, { width: playGap, left: (W - playGap) / 2 }]} />}
        <Pressable
          onPress={(e) => onFace(e) && (auto ? withTapSound(toggleAuto) : spin)()}
          disabled={busy && !auto}
          onPressIn={() => Animated.timing(press, { toValue: 1, duration: 60, useNativeDriver: true }).start()}
          onPressOut={() => Animated.timing(press, { toValue: 0, duration: 120, useNativeDriver: true }).start()}
          style={[styles.play, { width: playSize, height: playSize, left: (W - playSize) / 2, top: 57.5 - playSize / 2, borderRadius: playSize / 2 }]}
          accessibilityRole="button"
          accessibilityLabel={auto ? 'Stop auto' : round ? 'Free spin' : 'Play'}
          testID="rg-play"
        >
          <Animated.View pointerEvents="none" style={{ flex: 1, opacity: busy && !auto ? 0.66 : 1, transform: [{ scale: press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.93] }) }] }}>
            <View style={[styles.playGlow, { left: -playSize * 0.25, top: -playSize * 0.25, width: playSize * 1.5, height: playSize * 1.5 }]}>
              <Image source={A.glow} tintColor="#FFB02E" style={styles.fill} resizeMode="stretch" fadeDuration={0} />
            </View>
            <Image source={auto ? A.stop : A.play} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
            {round ? (
              <View style={styles.freeWrap} pointerEvents="none">
                <Text style={styles.free} numberOfLines={1} testID="rg-free">
                  FREE SPIN
                </Text>
              </View>
            ) : null}
          </Animated.View>
        </Pressable>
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
      <InfoSheet visible={info !== null} tab={tab} onTab={openInfo} config={config} round={round} history={history} soundOn={soundOn} onSound={setSoundEnabled} onClose={() => setInfo(null)} />
    </View>
  );
}

const EDGE = 'rgba(255,214,107,0.34)';
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0a0806' },
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  header: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 8, zIndex: 3 },
  headBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(10,8,6,0.62)', borderWidth: 1, borderColor: 'rgba(255,214,107,0.5)' },
  logo: { width: 112, height: 38 },
  deposit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: 'rgba(255,214,107,0.14)',
    borderWidth: 1.2,
    borderColor: 'rgba(255,214,107,0.66)',
  },
  depositText: { color: INK, fontWeight: '800', fontSize: 13 },
  stage: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  plateEdge: { borderRadius: 14, padding: 1.4 },
  plate: { flex: 1, borderRadius: 12.6, flexDirection: 'row', alignItems: 'center', paddingLeft: 9, paddingRight: 5 },
  ringCell: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  ringNow: { color: 'rgba(244,239,227,0.45)', fontWeight: '900', fontSize: 13, lineHeight: 16 },
  ringNext: { color: 'rgba(244,239,227,0.55)', fontWeight: '700', fontSize: 9, lineHeight: 12 },
  total: { width: 78, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,214,107,0.12)', borderWidth: 1, borderColor: EDGE, paddingHorizontal: 4 },
  totalText: { color: GOLD, fontWeight: '900', fontSize: 18 },
  hint: { height: 18, marginTop: 4, fontWeight: '900', fontSize: 11.5, letterSpacing: 0.7, textAlign: 'center', maxWidth: '64%' },
  corner: {
    position: 'absolute',
    bottom: 4,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(16,13,9,0.9)',
    borderWidth: 1.3,
    borderColor: 'rgba(255,214,107,0.6)',
  },
  cornerOn: { backgroundColor: GOLD, borderColor: '#FFF3C4' },
  cornerText: { color: GOLD, fontWeight: '900', fontSize: 8.5, lineHeight: 11, letterSpacing: 0.4 },
  floater: { position: 'absolute', left: 0, right: 0, top: '40%', alignItems: 'center' },
  floatText: { color: '#FFF0B4', fontWeight: '900', fontSize: 34, textShadowColor: '#000', textShadowRadius: 10, textShadowOffset: { width: 0, height: 2 } },
  controls: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  row: { flexDirection: 'row', justifyContent: 'center' },
  box: { borderRadius: 12, backgroundColor: 'rgba(18,15,11,0.94)', borderWidth: 1, borderColor: EDGE },
  boxLabel: { color: MUTED, fontWeight: '800', fontSize: 10.5, letterSpacing: 1 },
  balance: { color: INK, fontWeight: '900', fontSize: 15, marginTop: 1 },
  partText: { color: 'rgba(244,239,227,0.36)', fontWeight: '900', fontSize: 12, letterSpacing: 0.5, paddingHorizontal: 4 },
  partOn: { borderColor: GOLD, backgroundColor: 'rgba(66,46,10,0.94)' },
  partSub: { color: '#FFF0B4', fontWeight: '900', fontSize: 12.5 },
  betValue: { color: '#FFFFFF', fontWeight: '900', fontSize: 17, marginTop: 1 },
  arrows: { width: 30, alignItems: 'center', justifyContent: 'center' },
  arrow: { width: 30, height: 27, alignItems: 'center', justifyContent: 'center' },
  cashText: { color: 'rgba(244,239,227,0.42)', fontWeight: '900', fontSize: 14.5, letterSpacing: 0.8 },
  cashValue: { color: '#2A1600', fontWeight: '900', fontSize: 17, maxWidth: '90%' },
  lastWin: { color: INK, fontWeight: '800', fontSize: 12.5, letterSpacing: 0.4 },
  play: { position: 'absolute', zIndex: 4 },
  playPad: { position: 'absolute', zIndex: 3, top: 0, height: 115, cursor: 'auto' },
  playGlow: { position: 'absolute', opacity: 0.34 },
  freeWrap: { position: 'absolute', left: -20, right: -20, bottom: -16, alignItems: 'center' },
  free: {
    color: '#2A1600',
    fontWeight: '900',
    fontSize: 9.5,
    letterSpacing: 0.5,
    backgroundColor: GOLD,
    borderRadius: 8,
    overflow: 'hidden',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: '#FFF6D4',
  },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    top: '46%',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.9)',
    borderWidth: 1,
    borderColor: 'rgba(255,214,107,0.6)',
    maxWidth: '88%',
    zIndex: 6,
  },
  toastText: { color: INK, fontSize: 13.5, fontWeight: '800', textAlign: 'center' },
});
