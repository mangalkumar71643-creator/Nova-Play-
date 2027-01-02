import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../components/AppText';
import { withTapSound } from '../../sound/ui';
import { clamp, fitSize, rupees, sum, times } from '../../premium/fmt';
import type { Theme } from '../../premium/ui';
import { type FlightClock, useLive } from './clock';
import type { CrashGame, HistoryEntry, RoundView } from './types';
import type { Note } from './useCrash';

/** The colour of a result: below 2x, from 2x, from 10x. */
export const colorOf = (x: number) => (x >= 10 ? '#FF5CD0' : x >= 2 ? '#C08BFF' : '#5CC2FF');

/** The results of the last rounds, the newest first; a tap opens the round. */
export const Strip = memo(function Strip({ results, theme, onRound, onMore }: { results: HistoryEntry[]; theme: Theme; onRound: (r: HistoryEntry) => void; onMore: () => void }) {
  return (
    <View style={styles.strip}>
      <View style={styles.stripClip}>
        <View style={styles.stripRow}>
          {results.slice(0, 16).map((r, i) => {
            const x = Number(r.crashMultiplier);
            return (
              <Pressable
                key={r.periodNumber}
                onPress={withTapSound(() => onRound(r))}
                hitSlop={{ top: 5, bottom: 5 }}
                style={[styles.pill, { borderColor: i ? 'rgba(255, 255, 255, 0.13)' : colorOf(x) }]}
                accessibilityRole="button"
                accessibilityLabel={`Round result ${times(x)}`}
              >
                <Text style={[styles.pillText, { color: colorOf(x) }]}>{times(x)}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <Pressable onPress={withTapSound(onMore)} hitSlop={8} style={[styles.more, { borderColor: theme.edge }]} accessibilityRole="button" accessibilityLabel="Round history">
        <MaterialCommunityIcons name="history" size={16} color={theme.text} />
      </Pressable>
    </View>
  );
});

/** "NEXT LAUNCH IN 4.2": the seconds and a bar that runs empty. */
export const Countdown = memo(function Countdown({
  round,
  clock,
  theme,
  word,
  width,
  small,
  flat,
}: {
  round: RoundView;
  clock: FlightClock;
  theme: Theme;
  word: string;
  width: number;
  small: boolean;
  /** Word and seconds side by side. */ flat?: boolean;
}) {
  const end = Date.parse(round.flyStartTime);
  const left = useLive(() => Math.max(0, Math.ceil((end - clock.now()) / 100) / 10).toFixed(1));
  const drain = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const start = Date.parse(round.bettingStartTime);
    const total = Math.max(1, end - start);
    const gone = clamp(clock.now() - start, 0, total);
    drain.setValue(gone / total);
    const run = Animated.timing(drain, { toValue: 1, duration: total - gone, easing: Easing.linear, useNativeDriver: true, isInteraction: false });
    run.start();
    return () => run.stop();
  }, [clock, drain, end, round.bettingStartTime, round.periodNumber]);
  return (
    <View style={[styles.wait, { borderColor: theme.edge }]}>
      <LinearGradient colors={['rgba(8, 8, 20, 0.78)', 'rgba(8, 8, 20, 0.6)']} style={StyleSheet.absoluteFill} />
      <View style={flat && styles.waitRow}>
        <Text style={[styles.waitWord, !flat && styles.waitMid, { color: theme.accent }]}>{word}</Text>
        <Text style={[styles.waitLeft, !flat && styles.waitMid, (small || flat) && styles.waitSmall, flat && styles.waitFlat]}>{left}s</Text>
      </View>
      <View style={[styles.track, { width }]}>
        <Animated.View style={{ width, height: 7, transform: [{ translateX: drain.interpolate({ inputRange: [0, 1], outputRange: [0, -width] }) }] }}>
          <LinearGradient colors={['#FFFFFF', theme.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.bar} />
        </Animated.View>
      </View>
    </View>
  );
});

/** How high, how deep or how fast: a small reading in a lower corner. */
export const Gauge = memo(function Gauge({ gauge, round, clock, theme }: { gauge: NonNullable<CrashGame['gauge']>; round: RoundView | null; clock: FlightClock; theme: Theme }) {
  const text = useLive(() => {
    const m = clock.multiplier(round);
    return Math.round(gauge.value(Math.log(Math.max(1, m)) / clock.growthRate)).toLocaleString('en-IN');
  });
  return (
    <View style={[styles.gauge, gauge.right ? styles.gaugeRight : styles.gaugeLeft, { borderColor: theme.edge }]} pointerEvents="none" testID="crash-gauge">
      {gauge.icon && <MaterialCommunityIcons name={gauge.icon} size={13} color={theme.accent} />}
      {!!gauge.label && <Text style={[styles.gaugeWord, { color: theme.accent }]}>{gauge.label}</Text>}
      <Text style={styles.gaugeText}>{text}</Text>
      <Text style={[styles.gaugeWord, { color: theme.dim }]}>{gauge.unit}</Text>
    </View>
  );
});

// ---------------------------------------------------------------- the notes
/** "Cashed out at 2.10x  ₹210.00": drops in from above, stays a while, goes up again. */
const NoteCard = memo(function NoteCard({ note, width, onDone }: { note: Note; width: number; onDone: (key: string) => void }) {
  const v = useRef(new Animated.Value(0)).current;
  const shine = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const run = Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 380, easing: Easing.out(Easing.back(1.5)), useNativeDriver: true }),
      Animated.timing(shine, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.delay(note.kind === 'info' ? 900 : 2000),
      Animated.timing(v, { toValue: 2, duration: 260, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]);
    run.start(({ finished }) => finished && onDone(note.key));
    return () => run.stop();
  }, [note.key, note.kind, onDone, shine, v]);
  const win = `+${rupees(note.win)}`;
  const good = note.kind === 'win' || note.kind === 'half';
  const colors =
    note.kind === 'win'
      ? (['#4FD94E', '#1F9A33', '#0F6420'] as const)
      : note.kind === 'half'
        ? (['#B077FF', '#6E2FD8', '#43188F'] as const)
        : note.kind === 'info'
          ? (['#33CFEA', '#1180B8', '#0A4F80'] as const)
          : (['#8E2A38', '#5E1724', '#3E0D17'] as const);
  return (
    <Animated.View
      testID={`crash-note-${note.kind}`}
      style={[
        styles.note,
        { width, opacity: v.interpolate({ inputRange: [0, 0.3, 1, 2], outputRange: [0, 1, 1, 0] }), transform: [{ translateY: v.interpolate({ inputRange: [0, 1, 2], outputRange: [-64, 0, -56] }) }] },
      ]}
    >
      <LinearGradient colors={colors} style={styles.noteBack}>
        <Animated.View style={[styles.noteShine, { transform: [{ translateX: shine.interpolate({ inputRange: [0, 1], outputRange: [-70, width + 20] }) }, { rotate: '18deg' }] }]} />
        {good ? (
          <>
            <View style={styles.noteLeft}>
              <Text style={styles.noteSmall}>{note.kind === 'half' ? 'Half cashed out!' : 'You cashed out!'}</Text>
              <Text style={styles.noteX}>{times(note.x)}</Text>
            </View>
            <View style={styles.noteWin}>
              <Text style={styles.noteSmall}>{note.kind === 'half' ? 'The rest rides on' : 'You win'}</Text>
              <Text style={[styles.noteSum, { fontSize: fitSize(win, width * 0.5 - 22, 17) }]} numberOfLines={1}>
                {win}
              </Text>
            </View>
          </>
        ) : (
          <Text style={styles.noteText}>{note.text}</Text>
        )}
      </LinearGradient>
    </Animated.View>
  );
});

export const Notes = memo(function Notes({ notes, top, width, onDone }: { notes: Note[]; top: number; width: number; onDone: (key: string) => void }) {
  return (
    <View style={[styles.notes, { top }]} pointerEvents="none">
      {notes.map((n) => (
        <NoteCard key={n.key} note={n} width={width} onDone={onDone} />
      ))}
    </View>
  );
});

// ---------------------------------------------------------------- the jackpot (Sky Jet)
/** The money in the jackpot, always on the stage; a tap tells what it is. */
export const JackpotBar = memo(function JackpotBar({ amount, onPress }: { amount: number; onPress: () => void }) {
  const text = `₹${sum(amount)}`;
  return (
    <Pressable onPress={withTapSound(onPress)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Jackpot ${text}`} style={styles.jackpot} testID="crash-jackpot">
      <LinearGradient colors={['#FFF0A8', '#FFC02E', '#D97A06']} style={styles.jackpotRim}>
        <LinearGradient colors={['#5A1408', '#2E0703']} style={styles.jackpotIn}>
          <Text style={styles.jackpotWord}>JACKPOT</Text>
          <Text style={styles.jackpotSum}>{text}</Text>
        </LinearGradient>
      </LinearGradient>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  strip: { position: 'absolute', left: 0, right: 0, top: 0, height: 34, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 7, gap: 6 },
  stripClip: { flex: 1, height: 26, overflow: 'hidden' },
  stripRow: { flexDirection: 'row', gap: 5 },
  pill: { height: 24, marginTop: 1, borderRadius: 12, borderWidth: 1, backgroundColor: 'rgba(8, 8, 20, 0.66)', paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  pillText: { fontSize: 12, fontWeight: '800' },
  more: { width: 29, height: 25, borderRadius: 13, borderWidth: 1, backgroundColor: 'rgba(8, 8, 20, 0.74)', alignItems: 'center', justifyContent: 'center' },

  wait: { borderRadius: 18, borderWidth: 1, overflow: 'hidden', alignItems: 'center', paddingHorizontal: 20, paddingTop: 9, paddingBottom: 12 },
  waitWord: { fontSize: 13, fontWeight: '900', letterSpacing: 1.6 },
  waitLeft: { color: '#FFFFFF', fontSize: 38, lineHeight: 45, fontWeight: '900' },
  waitSmall: { fontSize: 29, lineHeight: 35 },
  waitMid: { textAlign: 'center' },
  waitRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  waitFlat: { fontSize: 25, lineHeight: 30, minWidth: 58 },
  track: { height: 7, borderRadius: 4, overflow: 'hidden', backgroundColor: 'rgba(255, 255, 255, 0.16)', marginTop: 3 },
  bar: { flex: 1, borderRadius: 4 },

  gauge: {
    position: 'absolute',
    bottom: 7,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: 'rgba(8, 8, 20, 0.66)',
    paddingHorizontal: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  gaugeLeft: { left: 7 },
  gaugeRight: { right: 7 },
  gaugeWord: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6 },
  gaugeText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },

  notes: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: 5 },
  note: { height: 54, borderRadius: 16, shadowColor: '#000000', shadowOpacity: 0.4, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 8 },
  noteBack: { flex: 1, borderRadius: 16, borderWidth: 1.2, borderColor: 'rgba(255, 255, 255, 0.55)', overflow: 'hidden', flexDirection: 'row', alignItems: 'center', padding: 5 },
  noteShine: { position: 'absolute', left: 0, top: -20, bottom: -20, width: 30, backgroundColor: 'rgba(255, 255, 255, 0.3)' },
  noteLeft: { flex: 1, alignItems: 'center' },
  noteWin: { flex: 1.1, height: '100%', borderRadius: 11, backgroundColor: 'rgba(0, 0, 0, 0.32)', alignItems: 'center', justifyContent: 'center' },
  noteSmall: { color: 'rgba(255, 255, 255, 0.9)', fontSize: 11, fontWeight: '700' },
  noteX: { color: '#FFFFFF', fontSize: 18, lineHeight: 23, fontWeight: '900' },
  noteSum: { color: '#FFE28A', fontWeight: '900', lineHeight: 22 },
  noteText: { flex: 1, color: '#FFFFFF', fontSize: 13, fontWeight: '800', textAlign: 'center', paddingHorizontal: 8 },

  jackpot: { borderRadius: 17, shadowColor: '#FFC02E', shadowOpacity: 0.5, shadowRadius: 8, shadowOffset: { width: 0, height: 0 }, elevation: 5 },
  jackpotRim: { borderRadius: 17, padding: 1.6 },
  jackpotIn: { borderRadius: 15.5, height: 29, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 13 },
  jackpotWord: { color: '#FFC02E', fontSize: 11.5, fontWeight: '900', letterSpacing: 1.2 },
  jackpotSum: { color: '#FFF3C4', fontSize: 15.5, fontWeight: '900' },
});
