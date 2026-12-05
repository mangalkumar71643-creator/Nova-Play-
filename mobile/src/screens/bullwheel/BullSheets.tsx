import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Modal, ScrollView, StyleSheet, Switch, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../../components/AppText';
import TapPressable from '../../components/TapPressable';
import { BullSlice, BullSpinRow, BullSymbol, BullWheelConfig } from '../../api/backend';
import { withPopupSound, withTapSound } from '../../sound/ui';
import { NO_LIMIT, winLimit } from '../../utils/limits';
import { GOLD, INK, money } from '../turbo/TurboSheets';
import { Img } from '../garuda/GarudaReel';
import { BULL_WHEEL_NAME } from './name';

/*
 * The sheets of the power-wheel slot: the bet picker (Bet Size x Bet Level x Base Bet = Bet Amount, each a column that scrolls or
 * takes a tap, with Max Bet and Confirm) and the info sheet (the paytable at the player's bet, the wheels, the rules and the
 * player's last spins).
 */

export const ORANGE = '#FF8A2A';
const STEEL = '#16191E';

// ---------- the bets ----------
/** What the game offers when the server's settings have not arrived yet (the server's own lists; it checks every bet anyway). */
const DEFAULT_SIZES = [0.2, 0.5, 1, 2, 5, 10, 20, 50, 100];
const DEFAULT_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const DEFAULT_BASE = 10;

const round2 = (n: number) => Math.round(n * 100) / 100;
export type Bet = { size: number; level: number };

/** The bets the server takes, from its settings: the sizes, the levels, the base bet and every allowed pair. */
export function betTable(config: BullWheelConfig | null) {
  const sizes = config?.betSizes?.length ? config.betSizes : DEFAULT_SIZES;
  const levels = config?.betLevels?.length ? config.betLevels : DEFAULT_LEVELS;
  const base = config?.baseBet ?? DEFAULT_BASE;
  const pairs = config?.bets?.length ? config.bets : sizes.flatMap((s) => levels.map((l) => [s, l] as [number, number]));
  const ok = new Set(pairs.map(([s, l]) => `${s}x${l}`));
  const allowed = (s: number, l: number) => ok.has(`${s}x${l}`);
  const amountOf = (b: Bet) => round2(b.size * b.level * base);
  const amounts = Array.from(new Set(pairs.map(([s, l]) => round2(s * l * base)))).sort((a, b) => a - b);
  /** The pair for a Bet Amount: the biggest size (the smallest level) that makes it. */
  const pairFor = (amount: number): Bet => {
    const fits = pairs.filter(([s, l]) => Math.abs(round2(s * l * base) - amount) < 0.001).sort((a, b) => b[0] - a[0]);
    const [size, level] = fits[0] ?? pairs[0] ?? [1, 1];
    return { size, level };
  };
  /** A bet the server takes, as close to `b` as can be (the dimension the player just picked kept when it can be). */
  const fix = (b: Bet, keep: 'size' | 'level'): Bet => {
    if (allowed(b.size, b.level)) return b;
    if (keep === 'size') {
      const ls = levels.filter((l) => allowed(b.size, l));
      if (ls.length) return { size: b.size, level: ls.reduce((best, l) => (Math.abs(l - b.level) < Math.abs(best - b.level) ? l : best), ls[0]) };
    } else {
      const ss = sizes.filter((s) => allowed(s, b.level));
      const at = sizes.indexOf(b.size);
      if (ss.length) return { size: ss.reduce((best, s) => (Math.abs(sizes.indexOf(s) - at) < Math.abs(sizes.indexOf(best) - at) ? s : best), ss[0]), level: b.level };
    }
    // nothing near: the allowed bet whose amount is closest
    const want = amountOf(b);
    return pairFor(amounts.reduce((best, a) => (Math.abs(a - want) < Math.abs(best - want) ? a : best), amounts[0] ?? want));
  };
  return { sizes, levels, base, amounts, allowed, amountOf, pairFor, fix, max: pairFor(amounts[amounts.length - 1] ?? 10) };
}

const fmtSize = (v: number) => v.toLocaleString('en-IN', { minimumFractionDigits: v < 1 ? 2 : 0, maximumFractionDigits: 2 });
const fmtAmount = (v: number) => `₹${v.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

const ITEM_H = 40;
const VISIBLE = 5;
/** The Bet Amount column is a little wider than the others: its values are the longest. */
const AMOUNT_GROW = 1.3;

/** One column of the bet picker: scroll it (it settles on the nearest value) or tap a value; the chosen one sits in the band. */
export function PickColumn({ items, index, onPick, format, label, testID, grow = 1 }: { items: number[]; index: number; onPick: (i: number) => void; format: (v: number) => string; label: string; testID: string; grow?: number }) {
  const ref = useRef<ScrollView>(null);
  const [width, setWidth] = useState(0);
  // a long value (₹10,000) is drawn a little smaller so it stays inside its column on a narrow phone
  const fit = (text: string, size: number) => (width > 0 ? Math.max(11, Math.min(size, Math.floor((width - 6) / (text.length * 0.62)))) : size);
  const y = useRef(index * ITEM_H);
  const placed = useRef(false);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const indexRef = useRef(index);
  indexRef.current = index;
  const pickRef = useRef(onPick);
  pickRef.current = onPick;

  useEffect(
    () => () => {
      if (settle.current) clearTimeout(settle.current);
    },
    []
  );
  // the chosen value comes into the band whenever it changes (a tap, Max Bet, a level that had to move with the size); a scroll
  // that was still settling is older than that choice, so it is dropped
  useEffect(() => {
    if (settle.current) {
      clearTimeout(settle.current);
      settle.current = null;
    }
    if (placed.current && Math.abs(y.current - index * ITEM_H) > 0.5) ref.current?.scrollTo({ y: index * ITEM_H, animated: true });
  }, [index]);

  return (
    <ScrollView
      ref={ref}
      style={{ height: ITEM_H * VISIBLE, flex: grow }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      contentContainerStyle={{ paddingVertical: ITEM_H * 2 }}
      showsVerticalScrollIndicator={false}
      snapToInterval={ITEM_H}
      decelerationRate="fast"
      scrollEventThrottle={16}
      onContentSizeChange={() => {
        if (placed.current) return;
        placed.current = true;
        y.current = index * ITEM_H;
        ref.current?.scrollTo({ y: index * ITEM_H, animated: false });
      }}
      onScroll={(e) => {
        const at = e.nativeEvent.contentOffset.y;
        y.current = at;
        if (settle.current) clearTimeout(settle.current);
        // once the scroll stops, the value in the band is the choice, unless the value changed meanwhile (a tap on this or another
        // column, Max Bet): that choice is newer, and this column is already on its way to it
        const armedFor = indexRef.current;
        settle.current = setTimeout(() => {
          settle.current = null;
          if (indexRef.current !== armedFor) return;
          const i = Math.max(0, Math.min(items.length - 1, Math.round(at / ITEM_H)));
          if (Math.abs(at - i * ITEM_H) > 0.5) ref.current?.scrollTo({ y: i * ITEM_H, animated: true });
          if (i !== armedFor) pickRef.current(i);
        }, 180);
      }}
      testID={testID}
    >
      {items.map((v, i) => (
        <TapPressable key={`${v}-${i}`} silent={items.length < 2} onPress={() => onPick(i)} style={styles.pickItem} accessibilityRole="button" accessibilityLabel={`${label} ${format(v)}`} accessibilityState={{ selected: i === index }}>
          <Text style={[styles.pickText, i === index && styles.pickTextOn, { fontSize: fit(format(v), i === index ? 18 : 15) }]} numberOfLines={1}>
            {format(v)}
          </Text>
        </TapPressable>
      ))}
    </ScrollView>
  );
}

/** The bet picker, as a sheet from the bottom of the screen. */
export function BullBetSheet({ visible, config, bet, onConfirm, onClose }: { visible: boolean; config: BullWheelConfig | null; bet: Bet; onConfirm: (b: Bet) => void; onClose: () => void }) {
  const { width: W } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const t = useMemo(() => betTable(config), [config]);
  const [draft, setDraft] = useState<Bet>(bet);
  const rise = useRef(new Animated.Value(0)).current;
  // every time it opens it starts from the bet in play, and comes up from the bottom of the screen
  useEffect(() => {
    if (!visible) return;
    setDraft(t.fix(bet, 'size'));
    rise.setValue(0);
    Animated.timing(rise, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  const amount = t.amountOf(draft);
  const sizeAt = Math.max(0, t.sizes.indexOf(draft.size));
  const levelAt = Math.max(0, t.levels.indexOf(draft.level));
  const amountAt = Math.max(0, t.amounts.findIndex((a) => Math.abs(a - amount) < 0.001));
  const isMax = t.amountOf(t.max) === amount;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
      <TapPressable silent style={styles.bottomScrim} onPress={onClose}>
        <Animated.View style={{ transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [420, 0] }) }] }}>
          <TapPressable silent style={[styles.betSheet, { width: Math.min(W, 520), paddingBottom: 14 + insets.bottom }]} onPress={() => {}} testID="sh-betsheet">
            <View style={styles.betHead}>
              <View style={{ width: 30 }} />
              <Text style={styles.betTitle}>Bet Options</Text>
              <TapPressable silent onPress={withPopupSound(onClose)} hitSlop={10} accessibilityLabel="Close" style={{ width: 30, alignItems: 'flex-end' }}>
                <MaterialCommunityIcons name="close" size={22} color="rgba(255,255,255,0.8)" />
              </TapPressable>
            </View>

            <View style={styles.colHeads}>
              <Text style={styles.colHead}>Bet Size</Text>
              <Text style={styles.sign} />
              <Text style={styles.colHead}>Bet Level</Text>
              <Text style={styles.sign} />
              <Text style={styles.colHead}>Base Bet</Text>
              <Text style={styles.sign} />
              <Text style={[styles.colHead, { flex: AMOUNT_GROW }]}>Bet Amount</Text>
            </View>
            <View style={styles.cols}>
              {/* the band the chosen values sit in */}
              <View style={styles.band} pointerEvents="none" />
              <PickColumn items={t.sizes} index={sizeAt} label="Bet Size" format={fmtSize} onPick={(i) => setDraft((d) => t.fix({ size: t.sizes[i], level: d.level }, 'size'))} testID="sh-col-size" />
              <Text style={styles.sign}>×</Text>
              <PickColumn items={t.levels} index={levelAt} label="Bet Level" format={(v) => String(v)} onPick={(i) => setDraft((d) => t.fix({ size: d.size, level: t.levels[i] }, 'level'))} testID="sh-col-level" />
              <Text style={styles.sign}>×</Text>
              <PickColumn items={[t.base]} index={0} label="Base Bet" format={(v) => String(v)} onPick={() => {}} testID="sh-col-base" />
              <Text style={styles.sign}>=</Text>
              <PickColumn items={t.amounts} index={amountAt} label="Bet Amount" format={fmtAmount} onPick={(i) => setDraft(t.pairFor(t.amounts[i]))} testID="sh-col-amount" grow={AMOUNT_GROW} />
              <LinearGradient colors={[STEEL, 'rgba(22,25,30,0)']} style={[styles.fade, { top: 0 }]} pointerEvents="none" />
              <LinearGradient colors={['rgba(22,25,30,0)', STEEL]} style={[styles.fade, { bottom: 0 }]} pointerEvents="none" />
            </View>

            <View style={styles.sum}>
              <Text style={styles.sumText} testID="sh-sum">
                {fmtSize(draft.size)} × {draft.level} × {t.base} = <Text style={styles.sumValue}>{money(amount)}</Text>
              </Text>
            </View>

            <View style={styles.betButtons}>
              <TapPressable onPress={() => setDraft(t.max)} style={[styles.maxBtn, isMax && { opacity: 0.55 }]} accessibilityRole="button" accessibilityLabel="Max Bet" testID="sh-max">
                <Text style={styles.maxText}>Max Bet</Text>
              </TapPressable>
              <TapPressable onPress={() => onConfirm(draft)} style={styles.confirmBtn} accessibilityRole="button" accessibilityLabel="Confirm" testID="sh-confirm">
                <LinearGradient colors={['#FFB347', ORANGE, '#E2471A']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
                <Text style={styles.confirmText}>Confirm</Text>
              </TapPressable>
            </View>
          </TapPressable>
        </Animated.View>
      </TapPressable>
    </Modal>
  );
}

// ---------- the info sheet ----------
type Tab = 'pays' | 'rules' | 'history';

export const LABEL: Record<BullSymbol, string> = { BULL: 'Steel Bull', ENGINE: 'Engine', FUEL: 'Fuel Can', HELMET: 'Helmet', TIRE: 'Tyre', WRENCH: 'Wrenches', PLUG: 'Spark Plug', BOLT: 'Bolt' };
const ORDER: BullSymbol[] = ['BULL', 'ENGINE', 'FUEL', 'HELMET', 'TIRE', 'WRENCH', 'PLUG', 'BOLT'];
const DEFAULT_PAYS: Record<BullSymbol, [number, number, number]> = {
  BULL: [10, 25, 50],
  ENGINE: [8, 20, 40],
  FUEL: [5, 15, 30],
  HELMET: [4, 12, 25],
  TIRE: [3, 8, 20],
  WRENCH: [2, 6, 15],
  PLUG: [1.5, 5, 12],
  BOLT: [1, 3, 10],
};
const DEFAULT_WHEELS: BullSlice[][] = [
  [2, 3, 5, 2, 10, 3, 4, 2, 5, 'UP'],
  [10, 15, 12, 20, 10, 30, 12, 25, 15, 'UP'],
  [30, 50, 40, 80, 30, 60, 40, 100, 50, 75],
];
const LEVEL_COLOURS = ['#E0873A', '#3AA8FF', '#FF4A3A'];
const atBet = (x: number, bet: number) => (Math.floor(x * bet * 100 + 1e-9) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });

export function BullInfoSheet({
  visible,
  tab,
  onTab,
  config,
  bet,
  history,
  soundOn,
  onSound,
  onClose,
  images,
}: {
  visible: boolean;
  tab: Tab;
  onTab: (t: Tab) => void;
  config: BullWheelConfig | null;
  bet: number;
  history: BullSpinRow[] | null;
  soundOn: boolean;
  onSound: (on: boolean) => void;
  onClose: () => void;
  images: Record<string, Img>;
}) {
  const { width: W, height: H } = useWindowDimensions();
  const tabs: [Tab, string][] = [['pays', 'PAYS'], ['rules', 'RULES'], ['history', 'HISTORY']];
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
      <TapPressable silent style={styles.scrim} onPress={onClose}>
        <TapPressable silent style={[styles.sheet, { width: Math.min(W - 24, 440), maxHeight: H * 0.86 }]} onPress={() => {}}>
          <View style={styles.tabs}>
            {tabs.map(([id, text]) => (
              <TapPressable key={id} onPress={() => onTab(id)} style={[styles.tab, tab === id && styles.tabOn]} accessibilityRole="tab" accessibilityState={{ selected: tab === id }}>
                <Text style={[styles.tabText, tab === id && { color: GOLD }]}>{text}</Text>
              </TapPressable>
            ))}
            <View style={{ flex: 1 }} />
            <TapPressable silent onPress={withPopupSound(onClose)} hitSlop={10} accessibilityLabel="Close" style={{ paddingHorizontal: 6, paddingBottom: 6 }}>
              <MaterialCommunityIcons name="close" size={22} color={GOLD} />
            </TapPressable>
          </View>
          <View style={styles.soundRow}>
            <MaterialCommunityIcons name={soundOn ? 'volume-high' : 'volume-off'} size={18} color={GOLD} />
            <Text style={styles.soundLabel}>Game sounds</Text>
            <Switch value={soundOn} onValueChange={withTapSound(onSound)} trackColor={{ false: '#3E3A33', true: '#8A6A1E' }} thumbColor={soundOn ? GOLD : '#BDB5A5'} accessibilityLabel="Game sounds" />
          </View>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 14, paddingBottom: 20 }}>
            {tab === 'history' ? <History spins={history} /> : tab === 'rules' ? <Rules config={config} bet={bet} /> : <Pays config={config} bet={bet} images={images} />}
          </ScrollView>
        </TapPressable>
      </TapPressable>
    </Modal>
  );
}

function WheelRow({ level, slices }: { level: number; slices: BullSlice[] }) {
  return (
    <View style={{ marginTop: 6 }}>
      <Text style={[styles.wheelHead, { color: LEVEL_COLOURS[level - 1] }]}>Level {level} wheel</Text>
      <View style={styles.sliceRow}>
        {slices.map((v, i) => (
          <View key={i} style={[styles.slice, { borderColor: LEVEL_COLOURS[level - 1] }, v === 'UP' && { backgroundColor: 'rgba(58,168,255,0.2)' }]}>
            <Text style={[styles.sliceText, v === 'UP' && { fontSize: 9 }]}>{v === 'UP' ? 'LEVEL UP' : `${v}×`}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Pays({ config, bet, images }: { config: BullWheelConfig | null; bet: number; images: Record<string, Img> }) {
  const pays = config?.pays ?? DEFAULT_PAYS;
  const wheels = config?.wheels ?? DEFAULT_WHEELS;
  return (
    <View>
      <Text style={styles.ruleHead}>3, 4 or 5 anywhere in the row (your bet {money(bet)})</Text>
      <View style={styles.payHead}>
        <View style={{ width: 46 }} />
        {['3', '4', '5'].map((n) => (
          <Text key={n} style={styles.payHeadText}>
            {n} of a kind
          </Text>
        ))}
      </View>
      {ORDER.map((s) => (
        <View key={s} style={styles.payRow}>
          {images[s] ? <Image source={images[s]!} style={styles.payImg} resizeMode="contain" fadeDuration={0} /> : <View style={styles.payImg} />}
          {pays[s].map((x, i) => (
            <Text key={i} style={styles.payValue}>
              {atBet(x, bet)}
              {'\n'}
              <Text style={styles.payTimes}>{x}×</Text>
            </Text>
          ))}
        </View>
      ))}
      <Text style={styles.ruleHead}>Power cells</Text>
      <View style={[styles.payRow, { justifyContent: 'flex-start', gap: 8 }]}>
        {images.BULL_P ? <Image source={images.BULL_P} style={styles.payImg} resizeMode="contain" fadeDuration={0} /> : null}
        <Text style={[styles.ruleLine, { flex: 1, marginTop: 0 }]}>A symbol with a glowing blue frame carries a power cell. 3, 4 or 5 power cells on the winning symbols spin the wheel of level 1, 2 or 3, and it multiplies the win.</Text>
      </View>
      <Text style={styles.ruleHead}>The power wheels</Text>
      {wheels.map((w, i) => (
        <WheelRow key={i} level={i + 1} slices={w} />
      ))}
      <Text style={styles.ruleLine}>Every slice is as likely as the next. LEVEL UP spins the next level's wheel.</Text>
    </View>
  );
}

function Rules({ config, bet }: { config: BullWheelConfig | null; bet: number }) {
  const chance = config?.powerChancePercent ?? 40;
  const ones = config?.levelOneIn ?? [47, 312, 2902];
  return (
    <View>
      <Text style={styles.ruleHead}>{(config?.name ?? BULL_WHEEL_NAME).toUpperCase()}</Text>
      <Text style={styles.ruleLine}>Five reels, one row. A symbol wins when it shows 3, 4 or 5 times anywhere in the row: the reels do not have to be next to each other. A spin has at most one win. Wins are for the whole bet.</Text>
      <Text style={styles.ruleHead}>Power cells</Text>
      <Text style={styles.ruleLine}>
        Every symbol that lands carries a power cell {Math.round(chance)} times in 100, each one on its own. Only the power cells on the winning symbols count: 3 of them spin the level 1 wheel, 4 the level 2 wheel and 5 the level 3 wheel. The meter over the reels fills with them.
      </Text>
      <Text style={styles.ruleHead}>The wheels</Text>
      <Text style={styles.ruleLine}>
        Each wheel has ten equal slices. The slice it stops on multiplies the win; LEVEL UP (on the level 1 and level 2 wheels) spins the next level's wheel instead. The level 3 wheel pays 30× to 100× the win.
      </Text>
      <Text style={styles.ruleHead}>The bet</Text>
      <Text style={styles.ruleLine}>
        Bet Amount = Bet Size × Bet Level × Base Bet ({config?.baseBet ?? DEFAULT_BASE}). Your bet now: {money(bet)}. Max Bet picks the biggest bet allowed.
      </Text>
      <Text style={styles.ruleHead}>Game info</Text>
      <Text style={styles.ruleLine}>
        Return to player {config ? `${config.rtpPercent}%` : '90%'}. A spin wins something about {config ? Math.round(config.hitRatePercent) : 27} times in 100. A wheel spins about once in {config?.wheelChanceOneIn ?? 45} spins
        {ones.length === 3 ? `; the level 2 wheel about once in ${ones[1].toLocaleString('en-IN')} and the level 3 wheel about once in ${ones[2].toLocaleString('en-IN')}` : ''}. The biggest win is {config?.maxWinStakes ?? 5000}× the bet; most a spin can pay here: {winLimit(config?.maxPayout ?? NO_LIMIT)}.
      </Text>
      <Text style={styles.ruleLine}>Every spin is drawn from your provably-fair seeds (Settings → Provably Fair).</Text>
    </View>
  );
}

function History({ spins }: { spins: BullSpinRow[] | null }) {
  if (spins === null) return <Text style={styles.ruleLine}>Loading…</Text>;
  if (spins.length === 0) return <Text style={styles.ruleLine}>No spins yet.</Text>;
  return (
    <View style={{ gap: 8 }}>
      {spins.map((s) => {
        const won = s.payout > 0;
        return (
          <View key={s.id} style={styles.histRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.histMain}>
                bet {money(s.stake)}
                {s.symbol ? ` · ${s.count} × ${LABEL[s.symbol] ?? s.symbol}` : ''}
                {s.multiplier > 1 ? ` · wheel ${s.multiplier}×` : ''}
              </Text>
              <Text style={styles.histSub}>{new Date(s.createdAt).toLocaleString()}</Text>
            </View>
            <Text style={[styles.histPay, { color: won ? '#7DFFB0' : '#FF6B78' }]}>{won ? `+${money(s.payout)}` : `−${money(s.stake)}`}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // bet picker
  bottomScrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'flex-end' },
  betSheet: { backgroundColor: STEEL, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderTopWidth: 1.5, borderColor: 'rgba(255,138,42,0.7)', paddingTop: 12, paddingHorizontal: 14 },
  betHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  betTitle: { color: '#FFFFFF', fontWeight: '900', fontSize: 17, letterSpacing: 0.5 },
  colHeads: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  colHead: { flex: 1, textAlign: 'center', color: 'rgba(255,255,255,0.62)', fontWeight: '800', fontSize: 12 },
  cols: { flexDirection: 'row', alignItems: 'center', height: ITEM_H * VISIBLE },
  band: { position: 'absolute', left: 0, right: 0, top: ITEM_H * 2, height: ITEM_H, borderRadius: 10, backgroundColor: 'rgba(255,138,42,0.16)', borderWidth: 1, borderColor: 'rgba(255,138,42,0.6)' },
  fade: { position: 'absolute', left: 0, right: 0, height: ITEM_H * 1.6 },
  sign: { width: 16, textAlign: 'center', color: ORANGE, fontWeight: '900', fontSize: 16 },
  pickItem: { height: ITEM_H, alignItems: 'center', justifyContent: 'center' },
  pickText: { color: 'rgba(255,255,255,0.5)', fontWeight: '700', fontSize: 15 },
  pickTextOn: { color: '#FFFFFF', fontWeight: '900', fontSize: 18 },
  sum: { alignItems: 'center', marginTop: 10 },
  sumText: { color: 'rgba(255,255,255,0.7)', fontWeight: '700', fontSize: 13 },
  sumValue: { color: GOLD, fontWeight: '900', fontSize: 15 },
  betButtons: { flexDirection: 'row', gap: 12, marginTop: 12 },
  maxBtn: { flex: 1, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: ORANGE, backgroundColor: 'rgba(255,138,42,0.08)' },
  maxText: { color: ORANGE, fontWeight: '900', fontSize: 15, letterSpacing: 0.5 },
  confirmBtn: { flex: 1.4, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  confirmText: { color: '#FFFFFF', fontWeight: '900', fontSize: 16, letterSpacing: 0.5, textShadowColor: 'rgba(90,20,0,0.8)', textShadowRadius: 3 },
  // info sheet
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.74)', alignItems: 'center', justifyContent: 'center' },
  sheet: { borderRadius: 18, backgroundColor: '#1C1410', borderWidth: 1.5, borderColor: 'rgba(255,138,42,0.75)', overflow: 'hidden' },
  tabs: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 10, paddingTop: 12, gap: 6, borderBottomWidth: 1, borderBottomColor: 'rgba(255,200,58,0.25)' },
  tab: { paddingHorizontal: 12, paddingVertical: 8, borderTopLeftRadius: 10, borderTopRightRadius: 10 },
  tabOn: { backgroundColor: 'rgba(255,200,58,0.12)', borderBottomWidth: 2, borderBottomColor: GOLD },
  tabText: { color: 'rgba(255,243,220,0.55)', fontWeight: '900', fontSize: 12, letterSpacing: 1.2 },
  soundRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' },
  soundLabel: { flex: 1, color: INK, fontWeight: '700', fontSize: 13 },
  ruleHead: { color: GOLD, fontWeight: '900', fontSize: 13, letterSpacing: 1, marginTop: 14, marginBottom: 4 },
  ruleLine: { color: 'rgba(255,243,220,0.88)', fontSize: 12.5, lineHeight: 19, fontWeight: '600', marginTop: 5 },
  payHead: { flexDirection: 'row', alignItems: 'center', paddingBottom: 2 },
  payHeadText: { flex: 1, textAlign: 'center', color: 'rgba(255,214,120,0.8)', fontWeight: '800', fontSize: 11 },
  payRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 2, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' },
  payImg: { width: 46, height: 50 },
  payValue: { flex: 1, textAlign: 'center', color: INK, fontWeight: '800', fontSize: 13 },
  payTimes: { color: 'rgba(255,214,120,0.75)', fontWeight: '700', fontSize: 10.5 },
  wheelHead: { fontWeight: '900', fontSize: 12, letterSpacing: 0.6, marginBottom: 4 },
  sliceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  slice: { minWidth: 38, height: 24, paddingHorizontal: 4, borderRadius: 6, borderWidth: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.04)' },
  sliceText: { color: INK, fontWeight: '800', fontSize: 11.5 },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,200,58,0.15)' },
  histMain: { color: INK, fontWeight: '800', fontSize: 13 },
  histSub: { color: 'rgba(255,243,220,0.5)', fontSize: 11, marginTop: 2 },
  histPay: { fontWeight: '900', fontSize: 14 },
});
