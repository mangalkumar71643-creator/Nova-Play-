import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../components/AppText';
import { type Clocks, Mover, type Track, useClocks } from '../../components/motion/Motion';
import { Digits } from '../../premium/Digits';
import { Fill } from '../../premium/Film';
import { sum } from '../../premium/fmt';
import { GLOW } from '../../premium/glows';
import { hidden, shown, spring, steps } from '../../premium/tracks';
import { type FlightClock, useLive } from './clock';
import { Countdown, Gauge, JackpotBar, Strip } from './parts';
import { SOON_S, TRIP_S } from './scene';
import type { CrashGame, HistoryEntry, RoundView } from './types';

const TRIP_MS = TRIP_S * 1000;
const ENTER_MS = 900;

/** The multiplier. Only this is drawn anew while it climbs. */
const BigNumber = memo(function BigNumber({
  game,
  round,
  clock,
  height,
  maxWidth,
  onTier,
}: {
  game: CrashGame;
  round: RoundView | null;
  clock: FlightClock;
  height: number;
  maxWidth: number;
  onTier: (tier: number) => void;
}) {
  const m = useLive(() => clock.multiplier(round));
  const down = round?.phase === 'CRASHED';
  const tier = down ? 3 : m >= 10 ? 2 : m >= 2 ? 1 : 0;
  useEffect(() => onTier(tier), [onTier, tier]);
  return <Digits text={`${sum(m)}x`} ink={down ? 'red' : game.ink} also={BOTH[game.ink]} height={height} maxWidth={maxWidth} testID="crash-x" />;
});
const BOTH = { white: ['red', 'white'], ice: ['red', 'ice'], gold: ['red', 'gold'], red: ['red'] } as const;

const POP: Track[] = [{ clock: 'pop', at: steps(24), scale: (t) => 0.7 + 0.3 * spring(t) }];
const SEEN: Track[] = [shown('number')];
const WAITS: Track[] = [shown('wait'), { clock: 'wait', at: [0, 1], scale: (v) => 0.9 + 0.1 * v }];
const TIERS: Track[][] = [0, 1, 2, 3].map((i) => [shown(`tier${i}`)]);
const VEIL: Track[] = [hidden('enter')];
const DOWN: Track[] = [shown('down'), { clock: 'pop', at: steps(24), scale: (t) => 1.35 - 0.35 * spring(t) }];
const FLASH: Track[] = [{ clock: 'crash', at: [0, 0.000001, 0.04, 0.07, 0.11, 0.17, 1], opacity: (t) => (t <= 0 || t >= 0.17 ? 0 : t <= 0.04 ? 0.9 : t <= 0.07 ? 0.5 : t <= 0.11 ? 0.18 : 0) }];

/** What the news of a round does to the clocks of the scene. */
function useRoundClocks(game: CrashGame, clocks: Clocks, round: RoundView | null, clock: FlightClock) {
  const before = useRef<string | null>(null);
  const roundRef = useRef(round);
  roundRef.current = round;
  const phase = round?.phase ?? null;
  useEffect(() => {
    clocks.start();
    return () => clocks.stop();
  }, [clocks]);
  useEffect(() => {
    const r = roundRef.current;
    if (!r) return;
    const was = before.current;
    before.current = r.periodNumber;
    let late: ReturnType<typeof setTimeout> | null = null;
    if (r.phase === 'BETTING') {
      clocks.level('trip', 0, 0);
      clocks.level('crash', 0, 0);
      clocks.level('down', 0, 0);
      clocks.level('fly', 0, 0);
      clocks.level('number', 0, 0);
      clocks.level('wait', 1, 260);
      if (was) clocks.run('enter', 0, 1, ENTER_MS);
      else clocks.level('enter', 1, 0);
      const left = () => Math.max(1, Date.parse(r.flyStartTime) - clock.now());
      const soon = () => clocks.run('soon', Math.max(0, 1 - left() / (SOON_S * 1000)), 1, left());
      if (left() > SOON_S * 1000) {
        clocks.level('soon', 0, 0);
        late = setTimeout(soon, left() - SOON_S * 1000);
      } else soon();
    }
    if (r.phase === 'FLYING') {
      clocks.level('crash', 0, 0);
      clocks.level('down', 0, 0);
      clocks.level('enter', 1, 0);
      clocks.level('soon', 1, 0);
      clocks.level('fly', 1, 250);
      clocks.level('wait', 0, 200);
      clocks.level('number', 1, 120);
      clocks.run('pop', 0, 1, 520);
      const go = () => {
        const from = Math.min(0.999, Math.max(0, clock.shownMs(r) / TRIP_MS));
        clocks.run('trip', from, 1, (1 - from) * TRIP_MS);
      };
      const early = -clock.shownMs(r);
      if (early > 20) late = setTimeout(go, early);
      else go();
    }
    if (r.phase === 'CRASHED') {
      clocks.level('wait', 0, 0);
      clocks.level('enter', 1, 0);
      clocks.level('number', 1, 0);
      clocks.level('fly', 0, 200);
      clocks.level('down', 1, 120);
      clocks.run('pop', 0, 1, 620);
      // where the crash came: the scene runs out a little and stands
      const m = r.crashMultiplier ?? 1;
      const at = Math.min(0.99, Math.log(Math.max(1, m)) / clock.growthRate / TRIP_S);
      if (was === r.periodNumber) {
        clocks.run('trip', at, at + 0.0045, 900);
        clocks.run('crash', 0, 1, game.crashMs);
      } else {
        clocks.level('trip', at, 0);
        clocks.level('crash', 1, 0);
      }
    }
    return () => {
      if (late) clearTimeout(late);
    };
  }, [clock, clocks, game.crashMs, phase, round?.periodNumber]);
}

export const Stage = memo(function Stage({
  game,
  w,
  h,
  round,
  clock,
  results,
  nitro,
  onRound,
  onHistory,
  onJackpot,
}: {
  game: CrashGame;
  w: number;
  h: number;
  round: RoundView | null;
  clock: FlightClock;
  results: HistoryEntry[];
  nitro: boolean;
  onRound: (r: HistoryEntry) => void;
  onHistory: () => void;
  onJackpot: () => void;
}) {
  const clocks = useClocks(game.rounds);
  useRoundClocks(game, clocks, round, clock);
  const { Scene, theme } = game;
  const small = h < 300;
  const high = Math.min(92, h * 0.235, w * 0.2);
  // the jackpot hangs at the top; the number, and the card that counts down, keep clear of it on a low stage
  const under = game.jackpot ? JACKPOT + 33 : 0;
  const mid = Math.max(game.numberAt * h, under + 4 + high * 0.42);
  const half = small ? 36 : 46;
  const card = game.waitAt ? game.waitAt * h : Math.max(mid, (under || 34) + 6 + half);
  const tierNow = useRef(-1);
  const onTier = useCallback(
    (tier: number) => {
      tierNow.current = tier;
      for (let i = 0; i < 4; i++) clocks.level(`tier${i}`, i === tier ? 1 : 0, 420);
    },
    [clocks],
  );
  const glow = useMemo(() => {
    const size = high * 5.4;
    return { left: w / 2 - size / 2, top: mid - size * 0.36, width: size, height: size * 0.72 };
  }, [high, mid, w]);
  return (
    <View style={{ width: w, height: h, overflow: 'hidden', backgroundColor: theme.back }} testID={`${game.key}-stage`}>
      <Scene w={w} h={h} clocks={clocks} phase={round?.phase ?? null} period={round?.periodNumber ?? null} nitro={nitro} />
      {game.flash !== null && (
        <Mover clocks={clocks} tracks={FLASH} box={{ left: 0, top: 0, width: w, height: h }}>
          <View style={[styles.flash, { backgroundColor: game.flash ?? '#FFF1D6' }]} />
        </Mover>
      )}
      <LinearGradient colors={['rgba(4, 4, 14, 0.72)', 'rgba(4, 4, 14, 0)']} style={[styles.shade, { height: 52 }]} pointerEvents="none" />

      <Mover clocks={clocks} tracks={SEEN} box={{ left: 0, top: 0, width: w, height: h }}>
        {[...game.glow, 'red' as const].map((name, i) => (
          <Mover key={i} clocks={clocks} tracks={TIERS[i]} box={glow}>
            <Fill src={GLOW[name]} />
          </Mover>
        ))}
        <Mover clocks={clocks} tracks={DOWN} box={{ left: 0, top: mid - high / 2 - (small ? 22 : 30), width: w, height: small ? 20 : 27 }}>
          <Text style={[styles.down, small && styles.downSmall]}>{game.words.down}</Text>
        </Mover>
        <Mover clocks={clocks} tracks={POP} box={{ left: 0, top: mid - high / 2, width: w, height: high }}>
          <BigNumber game={game} round={round} clock={clock} height={high} maxWidth={w * 0.82} onTier={onTier} />
        </Mover>
      </Mover>

      <Mover clocks={clocks} tracks={WAITS} box={{ left: 0, top: card - 52, width: w, height: 104 }}>
        <View style={styles.middle}>
          {round?.phase === 'BETTING' && <Countdown round={round} clock={clock} theme={theme} word={game.words.wait} width={game.waitAt ? 190 : 150} small={small} flat={!!game.waitAt} />}
        </View>
      </Mover>
      <Mover clocks={clocks} tracks={VEIL} box={{ left: 0, top: 0, width: w, height: h }}>
        <View style={[styles.flash, { backgroundColor: theme.back }]} />
      </Mover>

      {game.gauge && <Gauge gauge={game.gauge} round={round} clock={clock} theme={theme} />}
      <Strip results={results} theme={theme} onRound={onRound} onMore={onHistory} />
      {game.jackpot && round?.jackpot !== undefined && (
        <View style={styles.jackpot} pointerEvents="box-none">
          <JackpotBar amount={round.jackpot} onPress={onJackpot} />
        </View>
      )}
    </View>
  );
});

/** So far down the jackpot's bar hangs. */
const JACKPOT = 37;
const styles = StyleSheet.create({
  flash: { flex: 1, backgroundColor: '#FFFFFF' },
  shade: { position: 'absolute', left: 0, right: 0, top: 0 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  down: { color: '#FFFFFF', fontSize: 21, lineHeight: 27, fontWeight: '900', letterSpacing: 1.5, textAlign: 'center', textShadowColor: '#C0001E', textShadowRadius: 9 },
  downSmall: { fontSize: 16, lineHeight: 20 },
  jackpot: { position: 'absolute', left: 0, right: 0, top: JACKPOT, alignItems: 'center' },
});
