import { useFocusEffect, useNavigation } from '@react-navigation/native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, ImageSourcePropType, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiClientError } from '../api/client';
import { TreasureConfig, TreasureRound, cashOutTreasure, digTreasureMound, fetchTreasureConfig, fetchTreasureCurrent, fetchTreasureHistory, startTreasureRound } from '../api/backend';
import { Text } from '../components/AppText';
import { Mover, useClocks } from '../components/motion/Motion';
import { playFor } from '../sound/engine';
import { withTapSound } from '../sound/ui';
import { useGameState } from '../state/GameStateContext';
import { NO_LIMIT } from '../utils/limits';
import { Crowns, Shade, Shore } from './treasuredig/Beach';
import { InfoSheet, MODE_NAME, Tab, money, times } from './treasuredig/DigSheets';
import { CrabUp, Found, Look, Peeper, SPRAYS, Sand, Tools } from './treasuredig/Site';
import { Win, WinShow } from './treasuredig/Win';
import {
  A,
  CALL,
  CREAM,
  FILL_MS,
  FLASH,
  GLOWING,
  GOLD,
  LANDS,
  LEAP_MS,
  LIVING,
  LOOT,
  PANEL,
  PITCH,
  PLANK,
  POP,
  PRESSED,
  PUFF_MS,
  RAIN_MS,
  RISE_MS,
  SHINE_MS,
  SIGN,
  SPIN,
  SPRAY_MS,
  SWING,
  U_W,
  fitSize,
  layout,
  lootOf,
  shakeOf,
  spotOf,
} from './treasuredig/art';
import { STROKE } from './treasuredig/timing';
import { BetSheet } from './turbo/TurboSheets';

/*
 * Treasure Dig: sixteen mounds of sand on an evening beach, 3, 5 or 8 of them with a crab. Every treasure dug up raises the multiplier,
 * cash out whenever you like; a crab ends the dig. The crabs are placed by the player's provably-fair seeds when the dig starts
 * (backend: treasureService.ts) and the admin sets the game's RTP (Admin -> Result Rules & RTP); a dig keeps the multipliers it started
 * with. The pictures are 3D renders of our own (scripts/art/treasuredig/b3d). The mounds all look alike on purpose, and the kind of
 * treasure that turns up is only decoration.
 */

const GAME = 'treasuredig';
const MOUNDS = Array.from({ length: 16 }, (_, i) => i);
const BET_LEVELS = [1, 2, 5, 10, 20, 50, 100, 200, 500];
const DEFAULT_BET = 10;
const MODES = [3, 5, 8];
const TOAST_MS = 2000;
const WIN_MS = 3000;
/** CASH OUT turns into DIG at the same place: for so long a press on it is taken as the second half of a double tap, not as a new bet. */
const QUIET_MS = 800;
/** How long a find is looked at before the next mound can be dug. */
const NEXT_MS = 330;

// The server's multipliers at the default RTP, for drawing before its answer is here (nothing pays by them).
const LADDERS: Record<number, number[]> = {
  3: [1, 1.1, 1.38, 1.76, 2.29, 3.05, 4.2, 6, 9, 14.4, 25.2, 50.4, 126, 504],
  5: [1, 1.3, 1.96, 3.05, 4.96, 8.5, 15.6, 31.2, 70.2, 187.2, 655.2, 3931.2],
  8: [1, 1.8, 3.85, 9, 23.4, 70.2, 257.4, 1287, 11583],
};

const round2 = (n: number) => Math.round(n * 100) / 100;
const floor2 = (n: number) => Math.floor(Number((n * 100).toPrecision(12))) / 100;
const errorMessage = (err: unknown) => (err instanceof ApiClientError ? err.message : 'Network error — please try again.');
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, Math.max(0, ms)));
/** Rupees for a small plate: no decimals once they are not worth the room. */
const short = (n: number) => (n >= 1000 ? `₹${Math.floor(n).toLocaleString('en-IN')}` : money(n));

/** aim = a dig is open and the player picks; digging = the shovel is at work; cashing = the cash-out is on its way. */
type Phase = 'idle' | 'aim' | 'digging' | 'cashing' | 'over';

export default function TreasureDigScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const { coins, refreshWallet } = useGameState();

  const [config, setConfig] = useState<TreasureConfig | null>(null);
  const [bet, setBet] = useState(DEFAULT_BET);
  const [crabs, setCrabs] = useState(5);
  const [round, setRound] = useState<TreasureRound | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [at, setAt] = useState(0); // the mound the tools are at
  const [half, setHalf] = useState<number | null>(null);
  const [fresh, setFresh] = useState<number | null>(null);
  const [filling, setFilling] = useState<number[]>([]);
  const [peeping, setPeeping] = useState(false);
  const [word, setWord] = useState(false);
  const [win, setWin] = useState<Win | null>(null);
  const [shownBalance, setShownBalance] = useState(coins);
  const [net, setNet] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [panel, setPanel] = useState<Tab | null>(null);
  const [history, setHistory] = useState<TreasureRound[] | null>(null);
  const [betOpen, setBetOpen] = useState(false);

  const mountedRef = useRef(true);
  const busyRef = useRef(false);
  const quietRef = useRef(0);
  const roundRef = useRef(round);
  roundRef.current = round;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const peepRef = useRef(peeping);
  peepRef.current = peeping;
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const ladderRef = useRef<ScrollView>(null);
  const living = useClocks(useRef({ ...LIVING, ...SPIN }).current);
  const stroke = useClocks(useRef({ stroke: STROKE.ms }).current);
  const show = useClocks(useRef({}).current);

  const L = useMemo(() => layout(W, H, insets.top, insets.bottom), [W, H, insets.top, insets.bottom]);
  const { k } = L;
  /** A box in units of the 412-wide middle of the screen. */
  const box = (x: number, y: number, w: number, h: number) => ({ position: 'absolute' as const, left: (L.left + x) * k, top: y * k, width: w * k, height: h * k });
  const spots = useMemo(() => MOUNDS.map((i) => spotOf(i, L)), [L]);
  const shaking = useMemo(() => shakeOf(k), [k]);
  const full = useMemo(() => ({ left: 0, top: 0, width: W, height: H }), [W, H]);

  const minStake = config?.minStake ?? 1;
  const maxStake = config?.maxStake ?? 100000;
  const maxPayout = config?.maxPayout ?? NO_LIMIT;
  const levels = useMemo(() => BET_LEVELS.filter((b) => b >= minStake && b <= maxStake), [minStake, maxStake]);
  const pending = round?.status === 'PENDING';
  const lost = round?.status === 'LOST';
  const activeCrabs = round?.crabs ?? crabs;
  const ladderFor = (m: number) => config?.modes.find((x) => x.crabs === m)?.multipliers ?? LADDERS[m] ?? [];
  const ladder = round?.multipliers ?? ladderFor(activeCrabs);
  const all = MOUNDS.length - activeCrabs;
  const stake = round ? Number(round.stake) : bet;
  const treasures = round?.treasures ?? 0;
  const digs = round?.digs ?? [];
  const crabMounds = round?.crabMounds ?? [];
  const cashValue = pending && treasures > 0 ? Math.min(floor2(stake * Number(round.multiplier)), maxPayout) : 0;
  const locked = pending || phase === 'digging' || phase === 'cashing';

  /** One timer of each name; a new one puts the old one off. */
  const later = useCallback((name: string, ms: number, fn: () => void) => {
    clearTimeout(timers.current[name]);
    timers.current[name] = setTimeout(() => mountedRef.current && fn(), ms);
  }, []);
  const showToast = useCallback(
    (text: string) => {
      setToast(text);
      later('toast', TOAST_MS, () => setToast(null));
    },
    [later],
  );

  /** Puts another dig (or none) on the beach: fresh sand closes what the last one left open. */
  const lay = useCallback(
    (next: TreasureRound | null) => {
      const old = roundRef.current;
      const open = old ? [...old.digs, ...(peepRef.current ? (old.crabMounds ?? []) : [])] : [];
      setFilling([...new Set(open)].filter((i) => !next?.digs.includes(i)));
      show.run('fill', 0, 1, FILL_MS);
      later('fill', FILL_MS + 60, () => setFilling([]));
      for (const t of ['word', 'win', 'gone']) clearTimeout(timers.current[t]);
      setHalf(null);
      setFresh(null);
      setPeeping(false);
      setWord(false);
      setWin(null);
      setRound(next);
      setPhase(next ? 'aim' : 'idle');
      if (next) {
        setCrabs(next.crabs);
        setBet(Number(next.stake));
      }
    },
    [show, later],
  );

  /** Something went wrong on the way: says so, and shows the dig as the server knows it (the move may have counted all the same). */
  const resync = useCallback(
    async (err: unknown) => {
      showToast(errorMessage(err));
      try {
        const cur = await fetchTreasureCurrent();
        if (mountedRef.current) lay(cur);
      } catch {
        if (mountedRef.current) setPhase(roundRef.current?.status === 'PENDING' ? 'aim' : 'idle');
      }
      refreshWallet();
    },
    [lay, refreshWallet, showToast],
  );

  useEffect(() => {
    mountedRef.current = true;
    const all = timers.current;
    fetchTreasureConfig()
      .then((c) => mountedRef.current && setConfig(c))
      .catch(() => mountedRef.current && showToast('Could not load the game — check your connection.'));
    // Picks up a dig left unfinished.
    fetchTreasureCurrent()
      .then((r) => mountedRef.current && r && !busyRef.current && lay(r))
      .catch(() => {});
    return () => {
      mountedRef.current = false;
      Object.values(all).forEach(clearTimeout);
    };
  }, [lay, showToast]);

  useEffect(() => {
    if (!busyRef.current) setShownBalance(coins);
  }, [coins]);

  // A bet the limits do not allow comes down to the nearest that they do.
  useEffect(() => {
    if (!pending && levels.length && !levels.includes(bet)) setBet(levels.reduce((best, b) => (Math.abs(b - bet) < Math.abs(best - bet) ? b : best), levels[0]));
  }, [levels, bet, pending]);

  // Waves, palms and lights go on as long as the screen is in sight.
  useFocusEffect(
    useCallback(() => {
      living.start();
      return () => living.stop();
    }, [living]),
  );
  const asks = phase === 'idle' || phase === 'over' || (phase === 'aim' && treasures > 0);
  useEffect(() => living.level('waiting', asks ? 1 : 0, 220), [living, asks]);
  useEffect(() => living.level('calling', phase === 'aim' ? 1 : 0, 220), [living, phase]);

  // Keeps the next step of the ladder in view.
  useEffect(() => {
    ladderRef.current?.scrollTo({ x: Math.max(0, (treasures - 1) * 67 * k), animated: true });
  }, [treasures, activeCrabs, k]);

  // ---------- the game ----------
  const closeWin = useCallback(() => {
    show.level('over', 0, 180);
    later('win', 190, () => setWin(null));
  }, [show, later]);

  /** The dig is won: the money is there at once, then the chest opens. */
  const celebrate = useCallback(
    (r: TreasureRound, kind: Win['kind']) => {
      const amount = Number(r.payout);
      quietRef.current = Date.now() + QUIET_MS;
      setShownBalance((b) => round2(b + amount));
      setNet((n) => round2(n + amount));
      refreshWallet();
      setPhase('over');
      setPeeping(true);
      show.run('peep', 0, 1, 420);
      setWin({ kind, amount, mult: Number(r.multiplier) });
      show.level('open', 0, 0);
      show.run('over', 0, 1, 200);
      show.run('chest', 0, 1, 900);
      show.run('word', 0, 1, 620);
      show.run('rain', 0, 1, RAIN_MS);
      later('open', 400, () => show.run('open', 0, 1, 520));
      later('win', WIN_MS, closeWin);
    },
    [show, later, closeWin, refreshWallet],
  );

  const start = useCallback(async () => {
    if (busyRef.current || !config || pending || Date.now() < quietRef.current) return;
    if (bet > shownBalance) {
      showToast('Not enough balance');
      return;
    }
    busyRef.current = true;
    try {
      const r = await startTreasureRound(bet, crabs);
      if (!mountedRef.current) {
        refreshWallet();
        return;
      }
      lay(r);
      setShownBalance((b) => round2(b - bet));
      setNet((n) => round2(n - bet));
      // the admin has set another RTP since the screen was opened: the other numbers on it follow
      if (r.multipliers && r.multipliers[1] !== config.modes.find((m) => m.crabs === r.crabs)?.multipliers[1])
        fetchTreasureConfig()
          .then((c) => mountedRef.current && setConfig(c))
          .catch(() => {});
    } catch (err) {
      if (mountedRef.current) await resync(err);
    } finally {
      busyRef.current = false;
    }
  }, [config, pending, bet, shownBalance, crabs, lay, resync, refreshWallet, showToast]);

  const dig = useCallback(
    async (mound: number) => {
      const cur = roundRef.current;
      if (busyRef.current) return;
      if (phaseRef.current !== 'aim' || cur?.status !== 'PENDING') {
        if (phaseRef.current === 'idle' || phaseRef.current === 'over') showToast('Press DIG to start');
        return;
      }
      if (cur.digs.includes(mound)) return;
      busyRef.current = true;
      setPhase('digging');
      setFresh(null);
      setAt(mound);
      const since = Date.now();
      const until = (ms: number) => wait(ms - (Date.now() - since));
      clearTimeout(timers.current.stroke);
      stroke.start();
      show.level('shovel', 1, 70);

      // The shovel works until the answer is there, at least two strokes; the second one (or a later one) brings up what was hidden.
      let answer: { crab: boolean; round: TreasureRound } | { err: unknown } | null = null;
      digTreasureMound(cur.id, mound).then(
        (res) => (answer = res),
        (err: unknown) => (answer = { err }),
      );
      for (let n = 0; ; n++) {
        await until(n * STROKE.ms + STROKE.hit);
        if (mountedRef.current) playFor(GAME, 'tick', { rate: 1 + 0.06 * (n % 2) });
        await until(n * STROKE.ms + STROKE.throw);
        if (!mountedRef.current) {
          refreshWallet(); // (the player has left; the dig counts all the same)
          return;
        }
        show.run(SPRAYS[n % 2].clock, 0, 1, SPRAY_MS);
        if (n > 0 && answer) break;
        if (n === 0) setHalf(mound);
      }
      show.level('shovel', 0, 170);
      later('stroke', 230, () => stroke.stop());
      const res = answer as { crab: boolean; round: TreasureRound } | { err: unknown };

      if ('err' in res) {
        setHalf(null);
        await resync(res.err);
      } else if (res.crab) {
        setHalf(null);
        setRound(res.round);
        show.run('puff', 0, 1, PUFF_MS);
        show.run('leap', 0, 1, LEAP_MS);
        await wait(LEAP_MS * LANDS);
        if (!mountedRef.current) return;
        show.run('shake', 0, 1, 420);
        show.run('word', 0, 1, 620);
        setWord(true);
        await wait(LEAP_MS * (1 - LANDS));
        if (!mountedRef.current) return;
        setPhase('over');
        setPeeping(true);
        show.run('peep', 0, 1, 420);
        refreshWallet();
        later('word', 1300, () => setWord(false));
      } else {
        const r = res.round;
        setHalf(null);
        setRound(r);
        setFresh(mound);
        show.run('find', 0, 1, RISE_MS);
        show.run('shine', 0, 1, SHINE_MS);
        await wait(r.status === 'WON' ? 900 : NEXT_MS);
        if (!mountedRef.current) {
          refreshWallet();
          return;
        }
        if (r.status === 'WON') celebrate(r, r.treasures >= MOUNDS.length - r.crabs ? 'clear' : 'max');
        else setPhase('aim');
      }
      busyRef.current = false;
    },
    [show, stroke, later, celebrate, resync, refreshWallet, showToast],
  );

  const cashOut = useCallback(async () => {
    const cur = roundRef.current;
    if (busyRef.current || phaseRef.current !== 'aim' || cur?.status !== 'PENDING' || cur.treasures <= 0) return;
    busyRef.current = true;
    setPhase('cashing');
    try {
      const r = await cashOutTreasure(cur.id);
      if (!mountedRef.current) {
        refreshWallet();
        return;
      }
      setRound(r);
      celebrate(r, 'cash');
    } catch (err) {
      if (mountedRef.current) await resync(err);
    } finally {
      busyRef.current = false;
    }
  }, [celebrate, resync, refreshWallet]);

  /** Another bet or number of crabs: the last dig leaves the beach. */
  const change = (next: () => void) => {
    if (locked || busyRef.current) return;
    if (roundRef.current) lay(null);
    next();
  };
  const stepBet = (by: 1 | -1) =>
    change(() => {
      const i = levels.indexOf(bet);
      setBet(levels[Math.max(0, Math.min(levels.length - 1, i + by))] ?? bet);
    });
  const open = (tab: Tab) => {
    setPanel(tab);
    if (tab !== 'history') return;
    setHistory(null);
    fetchTreasureHistory(30)
      .then((h) => mountedRef.current && setHistory(h))
      .catch(() => mountedRef.current && setHistory([]));
  };

  // ---------- what is where ----------
  const lastDig = digs[digs.length - 1];
  const lookOf = (i: number): Look => (digs.includes(i) ? 'hole' : half === i ? 'half' : peeping && crabMounds.includes(i) ? 'peep' : 'heap');
  const hereAt = spots[at];
  const status =
    phase === 'digging' && !lost
      ? 'DIGGING…'
      : lost
        ? 'A CRAB GOT YOU!'
        : round?.status === 'WON'
          ? `YOU WON ${money(Number(round.payout))}`
          : pending
            ? treasures === 0
              ? 'TAP A MOUND TO DIG'
              : `${treasures} FOUND · NEXT ${times(ladder[treasures + 1] ?? 0)}`
            : `${activeCrabs} CRABS IN 16 MOUNDS`;
  const main = !pending ? 'dig' : treasures === 0 ? 'pick' : 'cash';
  const canPress = main === 'dig' ? !!config && phase !== 'digging' : main === 'cash' && phase === 'aim';
  const wordY = L.boardY + L.row * (Math.floor(at / 4) < 2 ? 3 : 1);

  return (
    <View style={styles.root}>
      <Mover clocks={show} tracks={shaking} box={full}>
        <Shore clocks={living} L={L} W={W} />
        <View style={[styles.at, { left: L.left * k }]}>
          {MOUNDS.map((i) => (
            <Sand key={i} i={i} k={k} x={spots[i].x} y={spots[i].y} look={lookOf(i)} filling={filling.includes(i)} clocks={show} />
          ))}
          {/* the mounds that can be dug call for it, all in the same way */}
          <Mover clocks={living} tracks={CALL} box={{ left: 0, top: 0, width: U_W * k, height: 1 }}>
            {MOUNDS.map((i) =>
              lookOf(i) === 'heap' ? (
                <Image key={i} source={A.glow} style={[styles.at, { left: (spots[i].x - 48) * k, top: (spots[i].y - 46) * k, width: 96 * k, height: 84 * k }]} resizeMode="stretch" fadeDuration={0} />
              ) : null,
            )}
          </Mover>
          {digs.map((i, n) =>
            lost && i === lastDig ? (
              <CrabUp key={i} i={i} k={k} x={spots[i].x} y={spots[i].y} clocks={show} living={living} />
            ) : (
              <Found key={i} i={i} k={k} x={spots[i].x} y={spots[i].y} loot={lootOf(n + 1, all)} fresh={fresh === i} clocks={show} />
            ),
          )}
          {peeping ? crabMounds.filter((i) => !digs.includes(i)).map((i) => <Peeper key={i} i={i} k={k} x={spots[i].x} y={spots[i].y} clocks={show} living={living} />) : null}
        </View>
        <Shade clocks={living} L={L} W={W} />
        <Crowns clocks={living} L={L} W={W} />

        {/* the sign, and the little board under it that says what is going on */}
        <Mover clocks={living} tracks={SWING} box={box(U_W / 2 - (SIGN.w * L.sign) / 2, L.signY, SIGN.w * L.sign, SIGN.h * L.sign)} origin={[(SIGN.w * L.sign * k) / 2, 0]}>
          <Image source={A.sign} style={styles.fill} resizeMode="stretch" fadeDuration={0} accessibilityLabel="Treasure Dig" />
        </Mover>
        <View style={box(U_W / 2 - (PLANK.w * L.sign) / 2, L.plankY, PLANK.w * L.sign, PLANK.h * L.sign)}>
          <Image source={A.board} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
          <View style={[styles.at, styles.center, { left: 0, right: 0, top: PLANK.face * L.sign * k, bottom: 0 }]}>
            <Text style={[styles.status, { fontSize: k * L.sign * fitSize(status, 196, 14) }]} numberOfLines={1} testID="td-status">
              {status}
            </Text>
          </View>
        </View>

        <View style={[styles.at, { left: L.left * k }]}>
          <Tools k={k} x={hereAt.x} y={hereAt.y} tag={times(Number(round?.multiplier ?? 1))} crab={!!lost} clocks={show} stroke={stroke} living={living} />
        </View>
        <Mover clocks={show} tracks={FLASH} box={full}>
          <View style={[styles.fill, { backgroundColor: '#FF3A1E' }]} />
        </Mover>
        {word ? (
          <Mover clocks={show} tracks={POP} box={box(U_W / 2 - 116, wordY - 45, 232, 90)}>
            <Image source={A.wCrab} style={styles.fill} resizeMode="stretch" fadeDuration={0} accessibilityLabel="Crab!" />
          </Mover>
        ) : null}
      </Mover>

      {MOUNDS.map((i) => (
        <Pressable
          key={i}
          disabled={phase === 'digging' || phase === 'cashing' || digs.includes(i)}
          onPress={() => (win ? closeWin() : dig(i))}
          style={({ pressed }) => [box(spots[i].x - PITCH.x / 2, spots[i].y - L.row / 2, PITCH.x, L.row), pressed && phase === 'aim' && styles.touched, { borderRadius: 40 * k }]}
          accessibilityRole="button"
          accessibilityLabel={`Dig mound ${i + 1}`}
        />
      ))}

      {win ? <WinShow win={win} L={L} W={W} clocks={show} living={living} /> : null}
      {win ? <Pressable style={[styles.at, { left: 0, right: 0, top: (L.plankY + PLANK.h) * k, height: (L.panelY - L.plankY - PLANK.h) * k }]} onPress={closeWin} accessibilityLabel="Close" /> : null}

      {/* the controls on their wooden panel */}
      {L.wide > PANEL.w
        ? [-1, 1].map((s) => (
            <Image
              key={s}
              source={A.panel}
              style={[box(U_W / 2 - PANEL.w / 2 + s * (PANEL.w - 1), L.panelY, PANEL.w, PANEL.h), { transform: [{ scaleX: -1 }] }]}
              resizeMode="stretch"
              fadeDuration={0}
            />
          ))
        : null}
      <View style={box(U_W / 2 - PANEL.w / 2, L.panelY, PANEL.w, PANEL.h)}>
        <Image source={A.panel} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
      </View>
      {L.foot + PANEL.need > PANEL.h ? <View style={[styles.at, { left: 0, right: 0, bottom: 0, height: (L.foot + PANEL.need - PANEL.h + 1) * k, backgroundColor: '#3A1D0B' }]} /> : null}

      <ScrollView
        ref={ladderRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.at, { left: 0, right: 0, top: (L.panelY + 14) * k, height: 44 * k }]}
        contentContainerStyle={{ paddingHorizontal: (L.left + 8) * k, gap: 5 * k }}
      >
        {Array.from({ length: all }, (_, i) => (
          <Step
            key={i}
            k={k}
            n={i + 1}
            x={ladder[i + 1] ?? 0}
            pays={Math.min(floor2(stake * (ladder[i + 1] ?? 0)), maxPayout)}
            look={!lost && treasures > i ? 1 : pending && treasures === i ? 2 : 0}
          />
        ))}
      </ScrollView>

      {MODES.map((m, i) => {
        const on = activeCrabs === m;
        return (
          <Pressable
            key={m}
            disabled={locked}
            onPress={withTapSound(() => change(() => setCrabs(m)))}
            style={[box(14 + i * 130, L.panelY + 63, 124, 47), locked && !on && styles.dim]}
            accessibilityRole="button"
            accessibilityLabel={`${MODE_NAME[m]}, ${m} crabs`}
            accessibilityState={{ selected: on }}
          >
            <Image source={on ? A.mode1 : A.mode0} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
            <View style={[styles.fill, styles.center]}>
              <Text style={[styles.modeName, { fontSize: 13.5 * k }, on && { color: '#FFFFFF' }]}>{MODE_NAME[m]}</Text>
              <Text style={[styles.modeSub, { fontSize: 10 * k }]}>
                {m} crabs · from {times(ladderFor(m)[1] ?? 0)}
              </Text>
            </View>
          </Pressable>
        );
      })}

      <View style={[box(13, L.panelY + 115, 172, 60), locked && styles.dim]}>
        <Image source={A.bet} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
        <Pressable style={[styles.fill, styles.center]} disabled={locked} onPress={withTapSound(() => setBetOpen(true))} accessibilityRole="button" accessibilityLabel="Bet">
          <Text style={[styles.betLabel, { fontSize: 10 * k }]}>BET</Text>
          <Text style={[styles.betValue, { fontSize: k * fitSize(`₹${stake.toLocaleString('en-IN')}`, 72, 20) }]} testID="td-bet">
            ₹{stake.toLocaleString('en-IN')}
          </Text>
        </Pressable>
      </View>
      <RoundButton style={[box(17, L.panelY + 124, 42, 42), locked && styles.dim]} icon="minus" size={22 * k} onPress={withTapSound(() => stepBet(-1))} disabled={locked} label="Lower the bet" />
      <RoundButton style={[box(139, L.panelY + 124, 42, 42), locked && styles.dim]} icon="plus" size={22 * k} onPress={withTapSound(() => stepBet(1))} disabled={locked} label="Raise the bet" />

      <Mover clocks={living} tracks={GLOWING} box={box(186, L.panelY + 98, 228, 94)}>
        <Image source={A.glow} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
      </Mover>
      <Pressable
        onPress={main === 'dig' ? start : cashOut}
        onPressIn={() => show.level('press', 1, 60)}
        onPressOut={() => show.level('press', 0, 120)}
        disabled={!canPress}
        style={box(195, L.panelY + 115, 206, 60)}
        accessibilityRole="button"
        accessibilityLabel={main === 'dig' ? 'Dig' : main === 'pick' ? 'Pick a mound' : 'Cash out'}
        testID="td-main"
      >
        <Mover clocks={show} tracks={PRESSED} box={{ left: 0, top: 0, width: 206 * k, height: 60 * k }}>
          <Image
            source={main === 'dig' ? A.dig : main === 'pick' ? A.pick : A.cash}
            style={[styles.fill, ((main === 'dig' && !config) || (main === 'cash' && phase !== 'aim')) && { opacity: 0.6 }]}
            resizeMode="stretch"
            fadeDuration={0}
          />
          {main === 'cash' ? (
            <View style={[styles.fill, styles.center, phase !== 'aim' && { opacity: 0.6 }]}>
              <Text style={[styles.cashLabel, { fontSize: 11.5 * k }]}>CASH OUT</Text>
              <Text style={[styles.cash, { fontSize: k * fitSize(money(cashValue), 180, 22), lineHeight: 26 * k }]} numberOfLines={1} testID="td-cash">
                {money(cashValue)}
              </Text>
            </View>
          ) : null}
        </Mover>
      </Pressable>
      <Session net={net} style={box(0, L.panelY + 179, U_W, 18)} size={10.5 * k} />

      {/* on top: back, balance, history and rules */}
      <RoundButton style={box(8, L.top + 6, 40, 40)} icon="chevron-left" size={26 * k} onPress={withTapSound(() => navigation.goBack())} label="Back" />
      <View style={[styles.balance, box(54, L.top + 11, 126, 30), { borderRadius: 15 * k }]} pointerEvents="none">
        <MaterialCommunityIcons name="wallet" size={15 * k} color={GOLD} />
        <Text style={[styles.balanceText, { fontSize: k * fitSize(money(shownBalance), 94, 14) }]} numberOfLines={1} testID="td-balance">
          {money(shownBalance)}
        </Text>
      </View>
      <RoundButton style={box(318, L.top + 6, 40, 40)} icon="history" size={21 * k} onPress={withTapSound(() => open('history'))} label="My digs" />
      <RoundButton style={box(364, L.top + 6, 40, 40)} icon="information-variant" size={22 * k} onPress={withTapSound(() => open('rules'))} label="Rules" />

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
          change(() => setBet(b));
          setBetOpen(false);
        }}
        onClose={() => setBetOpen(false)}
      />
      <InfoSheet visible={panel !== null} tab={panel ?? 'rules'} onTab={open} config={config} bet={stake} history={history} onClose={() => setPanel(null)} />
    </View>
  );
}

const TAGS = [A.tag0, A.tag1, A.tag2];
/** One step of the ladder: what the n-th find pays. look: 0 = to come, 1 = found, 2 = next. */
const Step = memo(function Step({ k, n, x, pays, look }: { k: number; n: number; x: number; pays: number; look: 0 | 1 | 2 }) {
  const color = look === 1 ? '#5A2400' : look === 2 ? '#FFFFFF' : CREAM;
  return (
    <View style={{ width: 62 * k, height: 42 * k }} accessibilityLabel={`Find ${n}: ${times(x)}`}>
      <Image source={TAGS[look]} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
      <View style={[styles.fill, styles.center]}>
        <Text style={[styles.stepTimes, { color, fontSize: k * fitSize(times(x), 52, 13) }]} numberOfLines={1}>
          {times(x)}
        </Text>
        <Text style={[styles.stepPays, { color, fontSize: k * fitSize(short(pays), 52, 9.5) }]} numberOfLines={1}>
          {short(pays)}
        </Text>
      </View>
    </View>
  );
});

function RoundButton({
  style,
  icon,
  size,
  onPress,
  disabled,
  label,
}: {
  style: object;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  size: number;
  onPress: () => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={style} hitSlop={4} accessibilityRole="button" accessibilityLabel={label}>
      <Image source={A.round as ImageSourcePropType} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
      <View style={[styles.fill, styles.center]}>
        <MaterialCommunityIcons name={icon} size={size} color="#FFE9A8" />
      </View>
    </Pressable>
  );
}

/** Time played and net position. It counts by itself, so the rest of the screen is not drawn again every second. */
const Session = memo(function Session({ net, style, size }: { net: number; style: object; size: number }) {
  const since = useRef(Date.now()).current;
  const [now, setNow] = useState(since);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.floor((now - since) / 1000));
  const two = (n: number) => String(n).padStart(2, '0');
  return (
    <View style={[style, styles.center]} pointerEvents="none">
      <Text style={[styles.session, { fontSize: size }]}>
        Session {two(Math.floor(s / 60))}:{two(s % 60)} · Net{' '}
        <Text style={{ color: net > 0 ? '#9DFFC0' : net < 0 ? '#FFB09A' : CREAM }}>
          {net < 0 ? '−' : '+'}
          {money(Math.abs(net))}
        </Text>
      </Text>
    </View>
  );
});

/** What the Home tile shows when its own picture is missing. */
export function TreasureDigTileArt({ size }: { size: number }) {
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, width: size, height: size }} pointerEvents="none">
      <LinearGradient colors={['#1AA8C8', '#F2D49A', '#E0A860']} locations={[0, 0.45, 1]} style={styles.fill} />
      <Image source={LOOT.chest} style={{ position: 'absolute', left: size * 0.16, top: size * 0.1, width: size * 0.68, height: size * 0.6 }} resizeMode="contain" fadeDuration={0} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#E0AE6C', overflow: 'hidden' },
  at: { position: 'absolute' },
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  center: { alignItems: 'center', justifyContent: 'center' },
  touched: { backgroundColor: 'rgba(255,240,190,0.3)' },
  dim: { opacity: 0.55 },
  status: { color: '#FFE9B0', fontWeight: '900', letterSpacing: 0.3, textShadowColor: '#2A1002', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
  modeName: { color: '#FFD98A', fontWeight: '900', letterSpacing: 0.8, textShadowColor: 'rgba(20,6,0,0.9)', textShadowRadius: 3 },
  modeSub: { color: CREAM, fontWeight: '700', textShadowColor: 'rgba(20,6,0,0.9)', textShadowRadius: 3 },
  betLabel: { color: 'rgba(255,222,150,0.85)', fontWeight: '800', letterSpacing: 1 },
  betValue: { color: '#FFFFFF', fontWeight: '900' },
  cashLabel: { color: '#F4FFE0', fontWeight: '900', letterSpacing: 1.6, textShadowColor: 'rgba(0,50,20,0.9)', textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 } },
  cash: { color: '#FFFFFF', fontWeight: '900', textShadowColor: 'rgba(0,50,20,0.9)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
  stepTimes: { fontWeight: '900' },
  stepPays: { fontWeight: '800', opacity: 0.9 },
  session: { color: 'rgba(255,233,190,0.8)', fontWeight: '700' },
  balance: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: 'rgba(48,22,6,0.82)', borderWidth: 1.2, borderColor: 'rgba(255,212,90,0.75)' },
  balanceText: { color: '#FFFFFF', fontWeight: '900' },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    top: '44%',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 18,
    backgroundColor: 'rgba(36,16,4,0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255,212,90,0.7)',
    maxWidth: '86%',
    zIndex: 5,
  },
  toastText: { color: CREAM, fontWeight: '800', fontSize: 13, textAlign: 'center' },
});
