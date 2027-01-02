import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import type { AviatorRoundView } from '../../api/backend';
import { Text, TextInput } from '../../components/AppText';
import { withTapSound } from '../../sound/ui';
import { DARK, DIM, PANEL, TEXT, fitSize, fmtX, money } from './art';
import { useLiveMultiplier } from './clock';

export const STAKE_STEP = 10;
// Mirrors the backend's own MIN_AUTO_CASHOUT (aviatorService.ts); the backend still enforces this too.
export const MIN_AUTO_CASHOUT = 1.01;
export const DEFAULT_AUTO_CASHOUT = 2;
const QUICK_STAKES = [100, 200, 500, 1000];
const ROW = 32;

export type PanelBetState =
  | { status: 'idle' }
  // Tapped Bet outside the betting window: placed as soon as the next round opens; tap again to cancel.
  | { status: 'queued' }
  | { status: 'placing' }
  | { status: 'pending'; betId: string; amount: number; periodNumber: string; autoCashoutAt?: number }
  | { status: 'cashingOut'; betId: string; amount: number; periodNumber: string }
  | { status: 'won'; payout: number; cashoutMultiplier: number }
  | { status: 'lost' };

export type BetAutoMode = 'bet' | 'auto';
/** What the player has set in one panel. Auto mode keeps its own stake, so switching tabs never overwrites the other one's. */
export type PanelSettings = { mode: BetAutoMode; stake: number; autoStake: number; autoBetOn: boolean; autoCashOutOn: boolean; cashOutAt: number };

/** Two or three words side by side in a dark pill; a lighter one slides under the chosen word. */
export const Tabs = memo(function Tabs<T extends string>({
  items,
  value,
  onChange,
  width,
  height = ROW,
  fontSize = 13.5,
}: {
  items: { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
  width: number;
  height?: number;
  fontSize?: number;
}) {
  const at = items.findIndex((i) => i.key === value);
  const v = useRef(new Animated.Value(at)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: at, duration: 190, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [at, v]);
  const one = (width - 6) / items.length;
  return (
    <View style={[styles.tabs, { width, height, borderRadius: height / 2 }]}>
      <Animated.View style={[styles.tabOn, { width: one, height: height - 6, borderRadius: height / 2, transform: [{ translateX: Animated.multiply(v, one) }] }]} />
      {items.map((i) => (
        <Pressable
          key={i.key}
          onPress={withTapSound(() => onChange(i.key))}
          style={styles.tab}
          hitSlop={{ top: 6, bottom: 6 }}
          accessibilityRole="tab"
          accessibilityState={{ selected: i.key === value }}
          accessibilityLabel={i.label}
        >
          <Text style={{ color: i.key === value ? TEXT : '#9A9CA6', fontSize, fontWeight: '700' }} numberOfLines={1}>
            {i.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}) as <T extends string>(p: { items: { key: T; label: string }[]; value: T; onChange: (key: T) => void; width: number; height?: number; fontSize?: number }) => React.ReactElement;

function Round({ icon, onPress, label, size = 26 }: { icon: 'minus' | 'plus' | 'plus-box-outline' | 'minus-box-outline'; onPress: () => void; label: string; size?: number }) {
  return (
    <Pressable
      onPress={withTapSound(onPress)}
      hitSlop={7}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [{ width: size, height: size, borderRadius: size, overflow: 'hidden' }, pressed && styles.pressed]}
    >
      <LinearGradient colors={['#4A4C57', '#31333B']} style={styles.round}>
        <MaterialCommunityIcons name={icon} size={size * 0.66} color="#E8E9EE" />
      </LinearGradient>
    </Pressable>
  );
}

/** "− 10.00 +": the steps, or a tap on the number to type it. */
function Stake({ value, min, max, room, onChange }: { value: number; min: number; max: number; room: number; onChange: (n: number) => void }) {
  const [text, setText] = useState<string | null>(null);
  // Stakes are whole rupees: a lakh stands without its ".00", so that it stays easy to read.
  const shown = text ?? (value >= 100000 ? value.toLocaleString('en-IN') : money(value));
  const commit = () => setText(null);
  return (
    <View style={styles.stake}>
      <Round icon="minus" label="Less" onPress={() => onChange(Math.max(min, value - STAKE_STEP))} />
      <TextInput
        testID="aviator-stake"
        style={[styles.stakeText, { fontSize: fitSize(shown || '0', room, 16.5) }]}
        value={shown}
        onFocus={() => setText(String(value))}
        onChangeText={(t) => {
          const digits = t.replace(/[^0-9]/g, '');
          const typed = parseInt(digits, 10);
          setText(digits);
          // It counts at once, so that the button always shows, and bets, the same amount.
          onChange(Number.isFinite(typed) ? Math.min(max, Math.max(min, typed)) : min);
        }}
        onBlur={commit}
        onSubmitEditing={commit}
        keyboardType="number-pad"
        returnKeyType="done"
        selectTextOnFocus
        textAlign="center"
        underlineColorAndroid="transparent"
        accessibilityLabel="Bet amount"
      />
      <Round icon="plus" label="More" onPress={() => onChange(Math.min(max, value + STAKE_STEP))} />
    </View>
  );
}

const LiveWin = memo(function LiveWin({ round, amount, room }: { round: AviatorRoundView | null; amount: number; room: number }) {
  const sum = `₹${money(amount * useLiveMultiplier(round))}`;
  return (
    <Text style={[styles.sum, { fontSize: fitSize(sum, room, 22) }]} numberOfLines={1}>
      {sum}
    </Text>
  );
});

type Look = { colors: [string, string, string]; edge: string };
const LOOKS: Record<'green' | 'orange' | 'red' | 'wait' | 'won' | 'lost', Look> = {
  green: { colors: ['#43D43A', '#27AE1E', '#1B8A15'], edge: '#A9F5A1' },
  orange: { colors: ['#FFB23E', '#F58A12', '#D2640A'], edge: '#FFE0A6' },
  red: { colors: ['#EE4453', '#C91D31', '#9C1022'], edge: '#FFA9AE' },
  wait: { colors: ['#3A3120', '#2A2418', '#211C13'], edge: '#B98A36' },
  won: { colors: ['#1F7A2C', '#155C20', '#0E4617'], edge: '#FFD45A' },
  lost: { colors: ['#3A2226', '#2B191D', '#211317'], edge: '#8E3A44' },
};

/** The big button: bet, cancel, cash out, and what became of the bet. */
function BigButton({
  state,
  round,
  stake,
  room,
  onBet,
  onCashout,
  onCancel,
}: {
  state: PanelBetState;
  round: AviatorRoundView | null;
  stake: number;
  /** How wide a line of text in the button can be. */
  room: number;
  onBet: () => void;
  onCashout: () => void;
  onCancel: () => void;
}) {
  const flying = round?.phase === 'FLYING';
  const glow = useRef(new Animated.Value(0)).current;
  const canCashOut = state.status === 'pending' && flying;
  useEffect(() => {
    if (!canCashOut) {
      glow.stopAnimation();
      glow.setValue(0);
      return;
    }
    const run = Animated.loop(
      Animated.sequence([1, 0].map((toValue) => Animated.timing(glow, { toValue, duration: 420, easing: Easing.inOut(Easing.quad), useNativeDriver: true, isInteraction: false }))),
    );
    run.start();
    return () => run.stop();
  }, [canCashOut, glow]);

  let look: keyof typeof LOOKS = 'green';
  let title = 'Bet';
  let sum: React.ReactNode = `₹${money(stake)}`;
  let small: string | null = null;
  let onPress: (() => void) | undefined = onBet;
  switch (state.status) {
    case 'queued':
      [look, title, sum, small, onPress] = ['red', 'Cancel', null, 'Waiting for next round', onCancel];
      break;
    case 'placing':
      [title, sum, onPress] = ['Placing…', `₹${money(stake)}`, undefined];
      break;
    case 'pending':
      if (flying) [look, title, sum, onPress] = ['orange', 'Cash Out', <LiveWin key="live" round={round} amount={state.amount} room={room} />, onCashout];
      else
        [look, title, sum, small, onPress] = [
          'wait',
          'Bet placed',
          `₹${money(state.amount)}`,
          state.autoCashoutAt ? `${room < 150 ? 'Auto' : 'Auto cash out'} at ${state.autoCashoutAt.toFixed(2)}x` : 'Waiting for take-off',
          undefined,
        ];
      break;
    case 'cashingOut':
      [look, title, sum, onPress] = ['orange', 'Cashing out…', null, undefined];
      break;
    case 'won':
      [look, title, sum, small] = ['won', `Won ${fmtX(state.cashoutMultiplier)}`, `₹${money(state.payout)}`, 'Tap to bet next round'];
      break;
    case 'lost':
      [look, title, sum, small] = ['lost', 'Flew away', null, 'Tap to bet next round'];
      break;
  }
  const l = LOOKS[look];
  return (
    <Pressable onPress={onPress} disabled={!onPress} testID="aviator-bet" accessibilityRole="button" accessibilityLabel={title} style={({ pressed }) => [styles.big, pressed && styles.bigPressed]}>
      <LinearGradient colors={l.colors} style={[styles.bigBack, { borderColor: l.edge }]}>
        {(look === 'green' || look === 'orange' || look === 'red') && <LinearGradient pointerEvents="none" colors={['rgba(255, 255, 255, 0.30)', 'rgba(255, 255, 255, 0.03)']} style={styles.gloss} />}
        {canCashOut && <Animated.View pointerEvents="none" style={[styles.pulse, { opacity: glow }]} />}
        <Text style={[styles.title, sum !== null && small !== null && styles.titleLow]} numberOfLines={1}>
          {title}
        </Text>
        {typeof sum === 'string' ? (
          <Text style={[styles.sum, small !== null && styles.sumLow, { fontSize: fitSize(sum, room, small !== null ? 19 : 22) }]} numberOfLines={1}>
            {sum}
          </Text>
        ) : (
          sum
        )}
        {small !== null && (
          <Text style={styles.small} numberOfLines={1}>
            {small}
          </Text>
        )}
      </LinearGradient>
    </Pressable>
  );
}

/** A flat on/off switch. */
export function Switch({ value, onChange, label }: { value: boolean; onChange: (next: boolean) => void; label: string }) {
  const v = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: value ? 1 : 0, duration: 160, useNativeDriver: true }).start();
  }, [v, value]);
  return (
    <Pressable
      onPress={withTapSound(() => onChange(!value))}
      hitSlop={9}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      style={[styles.switch, value && styles.switchOn]}
    >
      <Animated.View style={[styles.thumb, { transform: [{ translateX: Animated.multiply(v, 17) }] }]} />
    </Pressable>
  );
}

/** Auto bet (a bet on every new round) and Auto Cash Out (at a multiplier) are switched on separately. */
function AutoRow({ set, onSet }: { set: PanelSettings; onSet: (next: Partial<PanelSettings>) => void }) {
  const [text, setText] = useState<string | null>(null);
  const commit = () => setText(null);
  const shown = text ?? set.cashOutAt.toFixed(2);
  const box = shown.length > 6 ? 82 : 68;
  const type = (t: string) => {
    const typed = parseFloat(t.replace(',', '.'));
    setText(t);
    onSet({ cashOutAt: Number.isFinite(typed) ? Math.min(1_000_000, Math.max(MIN_AUTO_CASHOUT, Math.round(typed * 100) / 100)) : DEFAULT_AUTO_CASHOUT });
  };
  return (
    <View style={styles.auto}>
      <Text style={styles.autoLabel}>Auto bet</Text>
      <Switch value={set.autoBetOn} onChange={(autoBetOn) => onSet({ autoBetOn })} label="Auto bet" />
      <View style={styles.grow} />
      <Text style={styles.autoLabel}>Auto Cash Out</Text>
      <Switch value={set.autoCashOutOn} onChange={(autoCashOutOn) => onSet({ autoCashOutOn })} label="Auto cash out" />
      <View style={[styles.autoAt, { width: box }, !set.autoCashOutOn && styles.autoOff]}>
        <TextInput
          testID="aviator-auto-at"
          style={[styles.autoText, { fontSize: fitSize(shown || '0', box - 24, 13) }]}
          editable={set.autoCashOutOn}
          value={shown}
          onFocus={() => setText(set.cashOutAt.toFixed(2))}
          onChangeText={type}
          onBlur={commit}
          onSubmitEditing={commit}
          keyboardType="decimal-pad"
          returnKeyType="done"
          selectTextOnFocus
          underlineColorAndroid="transparent"
          accessibilityLabel="Cash out at"
        />
        <Text style={styles.autoX}>x</Text>
      </View>
    </View>
  );
}

const MODES: { key: BetAutoMode; label: string }[] = [
  { key: 'bet', label: 'Bet' },
  { key: 'auto', label: 'Auto' },
];

export const BetPanel = memo(function BetPanel({
  n,
  width,
  state,
  round,
  set,
  min,
  max,
  corner,
  onSet,
  onBet,
  onCashout,
  onCancel,
  onCorner,
}: {
  n: 1 | 2;
  width: number;
  state: PanelBetState;
  round: AviatorRoundView | null;
  set: PanelSettings;
  min: number;
  max: number;
  /** The small button in the corner: brings the second panel, or takes it away. */
  corner: 'add' | 'remove' | null;
  onSet: (panel: 1 | 2, next: Partial<PanelSettings>) => void;
  onBet: (panel: 1 | 2) => void;
  onCashout: (panel: 1 | 2) => void;
  onCancel: (panel: 1 | 2) => void;
  onCorner: () => void;
}) {
  const auto = set.mode === 'auto';
  const stake = auto ? set.autoStake : set.stake;
  const setStake = (s: number) => onSet(n, auto ? { autoStake: s } : { stake: s });
  const left = Math.min(164, width * 0.41);
  // What the panel's edges, the gap and the button's own edges leave of the width.
  const room = width - 24 - left - 12 - 19;
  return (
    <LinearGradient colors={['#23252B', PANEL, '#15161A']} style={[styles.panel, { width }]} testID={`aviator-panel-${n}`}>
      <View style={styles.head}>
        <Tabs items={MODES} value={set.mode} onChange={(mode) => onSet(n, { mode })} width={Math.min(190, width * 0.48)} height={30} />
        {corner && (
          <View style={styles.corner}>
            <Round icon={corner === 'add' ? 'plus-box-outline' : 'minus-box-outline'} label={corner === 'add' ? 'Add a second bet' : 'Remove the second bet'} onPress={onCorner} size={25} />
          </View>
        )}
      </View>
      <View style={styles.body}>
        <View style={{ width: left }}>
          <Stake value={stake} min={min} max={max} room={left - 62} onChange={setStake} />
          <View style={styles.quick}>
            {QUICK_STAKES.map((q) => (
              <Pressable
                key={q}
                onPress={withTapSound(() => setStake(Math.min(max, stake + q)))}
                style={({ pressed }) => [styles.quickOne, pressed && styles.quickOn]}
                accessibilityRole="button"
                accessibilityLabel={`Add ${q}`}
              >
                <Text style={styles.quickText} numberOfLines={1}>
                  {money(q)}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <BigButton state={state} round={round} stake={stake} room={room} onBet={() => onBet(n)} onCashout={() => onCashout(n)} onCancel={() => onCancel(n)} />
      </View>
      {auto && <AutoRow set={set} onSet={(next) => onSet(n, next)} />}
    </LinearGradient>
  );
});

const styles = StyleSheet.create({
  panel: { borderRadius: 16, borderWidth: 1, borderColor: '#2D2F37', paddingHorizontal: 11, paddingTop: 8, paddingBottom: 11, marginTop: 7 },
  head: { alignItems: 'center', justifyContent: 'center' },
  corner: { position: 'absolute', right: 2, top: 2 },
  body: { flexDirection: 'row', gap: 12, marginTop: 9 },
  grow: { flex: 1 },

  tabs: { flexDirection: 'row', alignItems: 'center', backgroundColor: DARK, padding: 3, borderWidth: 0 },
  tabOn: { position: 'absolute', left: 3, top: 3, backgroundColor: '#34363F', borderTopWidth: 1, borderTopColor: '#4B4E59' },
  tab: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center' },

  round: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.65 },
  stake: { height: 34, borderRadius: 17, backgroundColor: DARK, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 },
  stakeText: { flex: 1, minWidth: 0, textAlign: 'center', color: TEXT, fontWeight: '800', padding: 0, height: 34 },
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 6 },
  quickOne: { width: '48%', flexGrow: 1, height: 23, borderRadius: 12, backgroundColor: DARK, alignItems: 'center', justifyContent: 'center' },
  quickOn: { backgroundColor: '#2C2E36' },
  quickText: { color: '#93A3A5', fontSize: 11.5, fontWeight: '700' },

  big: { flex: 1, minHeight: 91 },
  bigPressed: { transform: [{ scale: 0.975 }], opacity: 0.92 },
  bigBack: { flex: 1, borderRadius: 15, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', paddingHorizontal: 8 },
  gloss: { position: 'absolute', left: 0, right: 0, top: 0, height: '46%' },
  pulse: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(255, 236, 170, 0.22)' },
  title: { color: TEXT, fontSize: 18, lineHeight: 23, fontWeight: '800', textShadowColor: 'rgba(0, 0, 0, 0.35)', textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } },
  titleLow: { fontSize: 15.5, lineHeight: 20 },
  sum: { color: TEXT, lineHeight: 28, fontWeight: '900', textShadowColor: 'rgba(0, 0, 0, 0.35)', textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } },
  sumLow: { lineHeight: 24 },
  small: { color: 'rgba(255, 255, 255, 0.82)', fontSize: 11, lineHeight: 15, fontWeight: '600' },

  auto: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#2D2F37' },
  autoLabel: { color: '#B4B6BF', fontSize: 11.5, fontWeight: '600' },
  switch: { width: 38, height: 21, borderRadius: 11, backgroundColor: '#3A3C45', padding: 2 },
  switchOn: { backgroundColor: '#2DAF25' },
  thumb: { width: 17, height: 17, borderRadius: 9, backgroundColor: '#FFFFFF' },
  autoAt: { flexDirection: 'row', alignItems: 'center', height: 27, borderRadius: 14, backgroundColor: DARK, paddingHorizontal: 8 },
  autoOff: { opacity: 0.45 },
  autoText: { flex: 1, minWidth: 0, color: TEXT, fontWeight: '700', padding: 0, height: 27 },
  autoX: { color: DIM, fontSize: 12, fontWeight: '700' },
});
