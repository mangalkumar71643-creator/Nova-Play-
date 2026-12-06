import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Modal, ScrollView, StyleSheet, Switch, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../../components/AppText';
import TapPressable from '../../components/TapPressable';
import { MangoMelaConfig, MelaSpinRow } from '../../api/backend';
import { withPopupSound, withTapSound } from '../../sound/ui';
import { NO_LIMIT, winLimit } from '../../utils/limits';
import { PickColumn } from '../bullwheel/BullSheets';
import { Img } from '../garuda/GarudaReel';
import { GOLD, INK, money } from '../turbo/TurboSheets';
import { MANGO_MELA_NAME } from './name';

/*
 * The sheets of the cluster fruit slot: the bet picker (Coin Value x Bet Level x 20 coins = Total Bet, each a column that scrolls or
 * takes a tap, with Max Bet and Confirm) and the info sheet (what every cluster pays at the player's bet, the rules and the
 * player's last spins).
 */

export const SAFFRON = '#FF9A1E';
const PLUM = '#24060F';

// ---------- the bets ----------
/** What the game offers before the server's settings arrive (the server's own lists; it checks every bet anyway). */
const DEFAULT_COINS = 20;
const DEFAULT_COIN_VALUES = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50];
const DEFAULT_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

const round2 = (n: number) => Math.round(n * 100) / 100;
export type MelaBet = { coin: number; level: number };
/** The bet a new player starts with: ₹10 (Coin Value 0.50 x Bet Level 1 x 20 coins). */
export const DEFAULT_MELA_BET: MelaBet = { coin: 0.5, level: 1 };

/** The parts of a game's settings the bet picker reads (Mango Mela's and Kismat Tota's settings both have them). */
export type BetTableConfig = Pick<MangoMelaConfig, 'coins' | 'coinValues' | 'betLevels' | 'bets'>;
/** What a game offers before its settings arrive (the server's own lists; it checks every bet anyway). */
export type BetDefaults = { coins: number; coinValues: number[]; levels: number[]; bet: MelaBet };
const MELA_DEFAULTS: BetDefaults = { coins: DEFAULT_COINS, coinValues: DEFAULT_COIN_VALUES, levels: DEFAULT_LEVELS, bet: DEFAULT_MELA_BET };

/** The bets the server takes, from its settings: the coin values, the levels, the coins and every allowed pair. */
export function melaBetTable(config: BetTableConfig | null, defaults: BetDefaults = MELA_DEFAULTS) {
  const coinValues = config?.coinValues?.length ? config.coinValues : defaults.coinValues;
  const levels = config?.betLevels?.length ? config.betLevels : defaults.levels;
  const coins = config?.coins ?? defaults.coins;
  const pairs = config?.bets?.length ? config.bets : coinValues.flatMap((c) => levels.map((l) => [c, l] as [number, number]));
  const ok = new Set(pairs.map(([c, l]) => `${c}x${l}`));
  const allowed = (c: number, l: number) => ok.has(`${c}x${l}`);
  const amountOf = (b: MelaBet) => round2(b.coin * b.level * coins);
  const amounts = Array.from(new Set(pairs.map(([c, l]) => round2(c * l * coins)))).sort((a, b) => a - b);
  /** The pair for a Total Bet: the biggest coin value (the smallest level) that makes it. */
  const pairFor = (amount: number): MelaBet => {
    const fits = pairs.filter(([c, l]) => Math.abs(round2(c * l * coins) - amount) < 0.001).sort((a, b) => b[0] - a[0]);
    const [coin, level] = fits[0] ?? pairs[0] ?? [defaults.bet.coin, defaults.bet.level];
    return { coin, level };
  };
  /** A bet the server takes, as close to `b` as can be (the column the player just picked kept when it can be). */
  const fix = (b: MelaBet, keep: 'coin' | 'level'): MelaBet => {
    if (allowed(b.coin, b.level)) return b;
    if (keep === 'coin') {
      const ls = levels.filter((l) => allowed(b.coin, l));
      if (ls.length) return { coin: b.coin, level: ls.reduce((best, l) => (Math.abs(l - b.level) < Math.abs(best - b.level) ? l : best), ls[0]) };
    } else {
      const cs = coinValues.filter((c) => allowed(c, b.level));
      const at = coinValues.indexOf(b.coin);
      if (cs.length) return { coin: cs.reduce((best, c) => (Math.abs(coinValues.indexOf(c) - at) < Math.abs(coinValues.indexOf(best) - at) ? c : best), cs[0]), level: b.level };
    }
    // nothing near: the allowed bet whose amount is closest
    const want = amountOf(b);
    return pairFor(amounts.reduce((best, a) => (Math.abs(a - want) < Math.abs(best - want) ? a : best), amounts[0] ?? want));
  };
  return { coinValues, levels, coins, amounts, allowed, amountOf, pairFor, fix, max: pairFor(amounts[amounts.length - 1] ?? 10) };
}

const fmtCoin = (v: number) => v.toLocaleString('en-IN', { minimumFractionDigits: v < 1 ? 2 : 0, maximumFractionDigits: 2 });
const fmtAmount = (v: number) => `₹${v.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const ITEM_H = 40;
const VISIBLE = 5;
const AMOUNT_GROW = 1.3;

/** The colours of the bet picker: the sheet, its accent (signs, band, Max Bet) and the Confirm button's gradient. */
export type BetTheme = { bg: string; bgClear: string; accent: string; accentSoft: string; confirm: [string, string, string] };
const MELA_THEME: BetTheme = { bg: PLUM, bgClear: 'rgba(36,6,15,0)', accent: SAFFRON, accentSoft: 'rgba(255,154,30,0.16)', confirm: ['#FFC24A', SAFFRON, '#E0560E'] };

/** The bet picker, as a sheet from the bottom of the screen (Mango Mela's colours and test ids unless a game passes its own). */
export function MelaBetSheet({
  visible,
  config,
  bet,
  onConfirm,
  onClose,
  defaults,
  theme = MELA_THEME,
  testPrefix = 'mm',
}: {
  visible: boolean;
  config: BetTableConfig | null;
  bet: MelaBet;
  onConfirm: (b: MelaBet) => void;
  onClose: () => void;
  defaults?: BetDefaults;
  theme?: BetTheme;
  testPrefix?: string;
}) {
  const { width: W } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const t = useMemo(() => melaBetTable(config, defaults), [config, defaults]);
  const tp = testPrefix;
  const accent = { color: theme.accent };
  const [draft, setDraft] = useState<MelaBet>(bet);
  const rise = useRef(new Animated.Value(0)).current;
  // every time it opens it starts from the bet in play, and comes up from the bottom of the screen
  useEffect(() => {
    if (!visible) return;
    setDraft(t.fix(bet, 'coin'));
    rise.setValue(0);
    Animated.timing(rise, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  const amount = t.amountOf(draft);
  const coinAt = Math.max(0, t.coinValues.indexOf(draft.coin));
  const levelAt = Math.max(0, t.levels.indexOf(draft.level));
  const amountAt = Math.max(0, t.amounts.findIndex((a) => Math.abs(a - amount) < 0.001));
  const isMax = t.amountOf(t.max) === amount;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
      <TapPressable silent style={styles.bottomScrim} onPress={onClose}>
        <Animated.View style={{ transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [420, 0] }) }] }}>
          <TapPressable silent style={[styles.betSheet, { width: Math.min(W, 520), paddingBottom: 14 + insets.bottom, backgroundColor: theme.bg, borderColor: theme.accent }]} onPress={() => {}} testID={`${tp}-betsheet`}>
            <View style={styles.betHead}>
              <View style={{ width: 30 }} />
              <Text style={styles.betTitle}>Bet Options</Text>
              <TapPressable silent onPress={withPopupSound(onClose)} hitSlop={10} accessibilityLabel="Close" style={{ width: 30, alignItems: 'flex-end' }}>
                <MaterialCommunityIcons name="close" size={22} color="rgba(255,255,255,0.8)" />
              </TapPressable>
            </View>

            <View style={styles.colHeads}>
              <Text style={styles.colHead}>Coin Value</Text>
              <Text style={[styles.sign, accent]} />
              <Text style={styles.colHead}>Bet Level</Text>
              <Text style={[styles.sign, accent]} />
              <Text style={styles.colHead}>Coins</Text>
              <Text style={[styles.sign, accent]} />
              <Text style={[styles.colHead, { flex: AMOUNT_GROW }]}>Total Bet</Text>
            </View>
            <View style={styles.cols}>
              {/* the band the chosen values sit in */}
              <View style={[styles.band, { backgroundColor: theme.accentSoft, borderColor: theme.accent }]} pointerEvents="none" />
              <PickColumn items={t.coinValues} index={coinAt} label="Coin Value" format={fmtCoin} onPick={(i) => setDraft((d) => t.fix({ coin: t.coinValues[i], level: d.level }, 'coin'))} testID={`${tp}-col-coin`} />
              <Text style={[styles.sign, accent]}>×</Text>
              <PickColumn items={t.levels} index={levelAt} label="Bet Level" format={(v) => String(v)} onPick={(i) => setDraft((d) => t.fix({ coin: d.coin, level: t.levels[i] }, 'level'))} testID={`${tp}-col-level`} />
              <Text style={[styles.sign, accent]}>×</Text>
              <PickColumn items={[t.coins]} index={0} label="Coins" format={(v) => String(v)} onPick={() => {}} testID={`${tp}-col-coins`} />
              <Text style={[styles.sign, accent]}>=</Text>
              <PickColumn items={t.amounts} index={amountAt} label="Total Bet" format={fmtAmount} onPick={(i) => setDraft(t.pairFor(t.amounts[i]))} testID={`${tp}-col-amount`} grow={AMOUNT_GROW} />
              <LinearGradient colors={[theme.bg, theme.bgClear]} style={[styles.fade, { top: 0 }]} pointerEvents="none" />
              <LinearGradient colors={[theme.bgClear, theme.bg]} style={[styles.fade, { bottom: 0 }]} pointerEvents="none" />
            </View>

            <View style={styles.sum}>
              <Text style={styles.sumText} testID={`${tp}-sum`}>
                {fmtCoin(draft.coin)} × {draft.level} × {t.coins} = <Text style={styles.sumValue}>{money(amount)}</Text>
              </Text>
            </View>

            <View style={styles.betButtons}>
              <TapPressable onPress={() => setDraft(t.max)} style={[styles.maxBtn, { borderColor: theme.accent, backgroundColor: theme.accentSoft }, isMax && { opacity: 0.55 }]} accessibilityRole="button" accessibilityLabel="Max Bet" testID={`${tp}-max`}>
                <Text style={[styles.maxText, accent]}>Max Bet</Text>
              </TapPressable>
              <TapPressable onPress={() => onConfirm(draft)} style={styles.confirmBtn} accessibilityRole="button" accessibilityLabel="Confirm" testID={`${tp}-confirm`}>
                <LinearGradient colors={theme.confirm} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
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

/** The fruits' names, lowest paying first (the server's SYMBOLS order). */
export const FRUIT_LABEL = ['Jamun', 'Guava', 'Banana', 'Coconut', 'Dragon Fruit', 'Pomegranate', 'Mango'];
/** The server's tables (the same as mangoMelaEngine.ts), shown until its settings arrive. */
const DEFAULT_PAYS: number[][] = [
  [0.5, 0.6, 0.8, 1, 1.25, 1.5, 2, 2.5, 3, 4, 8],
  [0.6, 0.8, 1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 10],
  [0.8, 1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 8, 16],
  [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 8, 10, 25],
  [1.25, 1.5, 2, 2.5, 3, 4, 5, 8, 10, 15, 40],
  [2, 2.5, 3, 4, 5, 8, 10, 15, 20, 25, 80],
  [2.5, 4, 5, 8, 10, 15, 20, 25, 40, 50, 150],
];
const DEFAULT_SIZES = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
export const DEFAULT_BASE_METER = [1, 2, 3, 5];
export const DEFAULT_FREE_METER = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50];
const atBet = (x: number, bet: number) => `₹${(Math.floor(x * bet * 100 + 1e-9) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export function MelaInfoSheet({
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
  config: MangoMelaConfig | null;
  bet: number;
  history: MelaSpinRow[] | null;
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
        <TapPressable silent style={[styles.sheet, { width: Math.min(W - 24, 440), maxHeight: H * 0.86 }]} onPress={() => {}} testID="mm-info">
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
            <Switch value={soundOn} onValueChange={withTapSound(onSound)} trackColor={{ false: '#3E3A33', true: '#8A5A1E' }} thumbColor={soundOn ? GOLD : '#BDB5A5'} accessibilityLabel="Game sounds" />
          </View>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 14, paddingBottom: 20 }}>
            {tab === 'history' ? <History spins={history} /> : tab === 'rules' ? <Rules config={config} bet={bet} /> : <Pays config={config} bet={bet} images={images} />}
          </ScrollView>
        </TapPressable>
      </TapPressable>
    </Modal>
  );
}

const CODES = 'JGBCDPMS';

function Pays({ config, bet, images }: { config: MangoMelaConfig | null; bet: number; images: Record<string, Img> }) {
  const pays = config?.pays ?? DEFAULT_PAYS;
  const sizes = config?.sizes ?? DEFAULT_SIZES;
  const last = sizes[sizes.length - 1];
  const order = pays.map((_, i) => i).reverse();
  return (
    <View>
      <Text style={styles.ruleHead}>What a cluster pays (your bet {money(bet)})</Text>
      <Text style={styles.ruleLine}>5 or more of one fruit touching side by side or up and down. A bigger cluster pays more.</Text>
      {order.map((f) => (
        <View key={f} style={styles.fruitCard}>
          <View style={styles.fruitHead}>
            {images[CODES[f]] ? <Image source={images[CODES[f]]!} style={styles.fruitImg} resizeMode="contain" fadeDuration={0} /> : <View style={styles.fruitImg} />}
            <Text style={styles.fruitName}>{FRUIT_LABEL[f] ?? `Fruit ${f + 1}`}</Text>
          </View>
          <View style={styles.payGrid}>
            {sizes.map((n, i) => (
              <View key={n} style={[styles.payCell, n === last && styles.payCellTop]}>
                <Text style={styles.payN}>{n === last ? `${n}+` : n}</Text>
                <Text style={styles.payValue} numberOfLines={1}>
                  {atBet(pays[f][i], bet)}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ))}
      <Text style={styles.ruleHead}>The basket</Text>
      <View style={[styles.fruitHead, { marginTop: 2 }]}>
        {images.S ? <Image source={images.S} style={styles.fruitImg} resizeMode="contain" fadeDuration={0} /> : null}
        <Text style={[styles.ruleLine, { flex: 1, marginTop: 0 }]}>
          3, 4, or 5 and more baskets anywhere once the fruits stop falling give {(config?.freeSpinsAward ?? [10, 15, 20]).join(', ').replace(/, (\d+)$/, ' or $1')} free spins. Baskets do not pay and are never part of a cluster.
        </Text>
      </View>
    </View>
  );
}

function Rules({ config, bet }: { config: MangoMelaConfig | null; bet: number }) {
  const base = config?.baseMeter ?? DEFAULT_BASE_METER;
  const free = config?.freeMeter ?? DEFAULT_FREE_METER;
  const award = config?.freeSpinsAward ?? [10, 15, 20];
  const x = (m: number[]) => m.map((v) => `x${v}`).join(', ');
  return (
    <View>
      <Text style={styles.ruleHead}>{(config?.name ?? MANGO_MELA_NAME).toUpperCase()}</Text>
      <Text style={styles.ruleLine}>
        A board of 7 × 7 fruits. {config?.minCluster ?? 5} or more of one fruit touching side by side or up and down (not corner to corner) are a cluster, and every cluster on the board pays by its size. Wins are for the whole bet.
      </Text>
      <Text style={styles.ruleHead}>Tumbles</Text>
      <Text style={styles.ruleLine}>
        After the clusters pay, their fruits burst, everything above falls down and new fruits drop in from the top. Any new cluster pays again, and this goes on until the board has no cluster left. One spin can win many times.
      </Text>
      <Text style={styles.ruleHead}>The Mela Meter</Text>
      <Text style={styles.ruleLine}>
        In a spin, the 1st winning tumble pays at x{base[0]}, the 2nd at x{base[1] ?? base[0]}, the 3rd at x{base[2] ?? base[base.length - 1]} and every one after that at x{base[base.length - 1]}. The meter starts again at x{base[0]} on the next spin.
      </Text>
      <Text style={styles.ruleHead}>Free spins</Text>
      <Text style={styles.ruleLine}>
        3, 4, or 5 and more baskets give {award[0]}, {award[1]} or {award[2]} free spins. In the free spins the meter climbs one step after every winning tumble ({x(free)}) and stays up for all the free spins. 3 or more baskets in the free spins add {config?.retriggerSpins ?? 5} more (at most {config?.maxFreeSpins ?? 100} free spins in all).
      </Text>
      <Text style={styles.ruleHead}>Buy free spins</Text>
      <Text style={styles.ruleLine}>
        BUY FREE SPINS starts {config?.buyFreeSpins ?? 10} free spins at once for {config?.buyPrice ?? 100}× your bet. Bought free spins return {config ? `${config.buyRtpPercent}%` : 'about 89.8%'} of their price over time.
      </Text>
      <Text style={styles.ruleHead}>The bet</Text>
      <Text style={styles.ruleLine}>
        Total Bet = Coin Value × Bet Level × {config?.coins ?? DEFAULT_COINS} coins. Your bet now: {money(bet)}. Max Bet picks the biggest bet allowed.
      </Text>
      <Text style={styles.ruleHead}>Game info</Text>
      <Text style={styles.ruleLine}>
        Return to player {config ? `${config.rtpPercent}%` : '89.9%'}, measured by playing the game {config ? `${Math.round(config.measuredSpins / 1e6)} million` : '400 million'} times. A spin wins something about {config ? Math.round(config.hitRatePercent) : 33} times in 100, and starts free spins about once in {config?.featureChanceOneIn ?? 259} spins. The biggest win is {(config?.maxWinStakes ?? 5000).toLocaleString('en-IN')}× the bet (a spin ends there); most a spin can pay here: {winLimit(config?.maxPayout ?? NO_LIMIT)}.
      </Text>
      <Text style={styles.ruleLine}>Every spin is drawn from your provably-fair seeds (Settings → Provably Fair).</Text>
    </View>
  );
}

function History({ spins }: { spins: MelaSpinRow[] | null }) {
  if (spins === null) return <Text style={styles.ruleLine}>Loading…</Text>;
  if (spins.length === 0) return <Text style={styles.ruleLine}>No spins yet.</Text>;
  return (
    <View style={{ gap: 8 }}>
      {spins.map((s) => {
        const net = round2(s.payout - s.cost);
        return (
          <View key={s.id} style={styles.histRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.histMain}>
                {s.bought ? `free spins bought ${money(s.cost)}` : `bet ${money(s.stake)}`}
                {s.freeSpins > 0 ? ` · ${s.freeSpins} free spins` : ''}
              </Text>
              <Text style={styles.histSub}>
                {s.payout > 0 ? `won ${money(s.payout)} · ` : ''}
                {new Date(s.createdAt).toLocaleString()}
              </Text>
            </View>
            <Text style={[styles.histPay, { color: net >= 0 ? '#7DFFB0' : '#FF6B78' }]}>{net >= 0 ? `+${money(net)}` : `−${money(-net)}`}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // bet picker
  bottomScrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'flex-end' },
  betSheet: { backgroundColor: PLUM, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderTopWidth: 1.5, borderColor: 'rgba(255,154,30,0.75)', paddingTop: 12, paddingHorizontal: 14 },
  betHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  betTitle: { color: '#FFFFFF', fontWeight: '900', fontSize: 17, letterSpacing: 0.5 },
  colHeads: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  colHead: { flex: 1, textAlign: 'center', color: 'rgba(255,255,255,0.62)', fontWeight: '800', fontSize: 12 },
  cols: { flexDirection: 'row', alignItems: 'center', height: ITEM_H * VISIBLE },
  band: { position: 'absolute', left: 0, right: 0, top: ITEM_H * 2, height: ITEM_H, borderRadius: 10, backgroundColor: 'rgba(255,154,30,0.16)', borderWidth: 1, borderColor: 'rgba(255,154,30,0.6)' },
  fade: { position: 'absolute', left: 0, right: 0, height: ITEM_H * 1.6 },
  sign: { width: 16, textAlign: 'center', color: SAFFRON, fontWeight: '900', fontSize: 16 },
  sum: { alignItems: 'center', marginTop: 10 },
  sumText: { color: 'rgba(255,255,255,0.7)', fontWeight: '700', fontSize: 13 },
  sumValue: { color: GOLD, fontWeight: '900', fontSize: 15 },
  betButtons: { flexDirection: 'row', gap: 12, marginTop: 12 },
  maxBtn: { flex: 1, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: SAFFRON, backgroundColor: 'rgba(255,154,30,0.08)' },
  maxText: { color: SAFFRON, fontWeight: '900', fontSize: 15, letterSpacing: 0.5 },
  confirmBtn: { flex: 1.4, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  confirmText: { color: '#FFFFFF', fontWeight: '900', fontSize: 16, letterSpacing: 0.5, textShadowColor: 'rgba(90,20,0,0.8)', textShadowRadius: 3 },
  // info sheet
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.74)', alignItems: 'center', justifyContent: 'center' },
  sheet: { borderRadius: 18, backgroundColor: '#22060E', borderWidth: 1.5, borderColor: 'rgba(255,154,30,0.75)', overflow: 'hidden' },
  tabs: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 10, paddingTop: 12, gap: 6, borderBottomWidth: 1, borderBottomColor: 'rgba(255,200,58,0.25)' },
  tab: { paddingHorizontal: 12, paddingVertical: 8, borderTopLeftRadius: 10, borderTopRightRadius: 10 },
  tabOn: { backgroundColor: 'rgba(255,200,58,0.12)', borderBottomWidth: 2, borderBottomColor: GOLD },
  tabText: { color: 'rgba(255,243,220,0.55)', fontWeight: '900', fontSize: 12, letterSpacing: 1.2 },
  soundRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' },
  soundLabel: { flex: 1, color: INK, fontWeight: '700', fontSize: 13 },
  ruleHead: { color: GOLD, fontWeight: '900', fontSize: 13, letterSpacing: 1, marginTop: 14, marginBottom: 4 },
  ruleLine: { color: 'rgba(255,243,220,0.88)', fontSize: 12.5, lineHeight: 19, fontWeight: '600', marginTop: 5 },
  fruitCard: { marginTop: 10, padding: 8, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,200,58,0.18)' },
  fruitHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  fruitImg: { width: 40, height: 40 },
  fruitName: { color: INK, fontWeight: '900', fontSize: 14 },
  payGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 6 },
  payCell: { width: '15.6%', minWidth: 52, flexGrow: 1, paddingVertical: 4, borderRadius: 7, alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.28)', borderWidth: 1, borderColor: 'rgba(255,200,58,0.14)' },
  payCellTop: { borderColor: 'rgba(255,154,30,0.7)', backgroundColor: 'rgba(255,154,30,0.12)' },
  payN: { color: 'rgba(255,214,120,0.8)', fontWeight: '800', fontSize: 10.5 },
  payValue: { color: INK, fontWeight: '800', fontSize: 12 },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,200,58,0.15)' },
  histMain: { color: INK, fontWeight: '800', fontSize: 13 },
  histSub: { color: 'rgba(255,243,220,0.5)', fontSize: 11, marginTop: 2 },
  histPay: { fontWeight: '900', fontSize: 14 },
});
