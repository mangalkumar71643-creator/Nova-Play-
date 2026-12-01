import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React from 'react';
import { Image, Modal, ScrollView, StyleSheet, Switch, View, useWindowDimensions } from 'react-native';
import { Text } from '../../components/AppText';
import TapPressable from '../../components/TapPressable';
import { GemWheelConfig, GemWheelSegment, GemWheelSpinRow } from '../../api/backend';
import { withPopupSound, withTapSound } from '../../sound/ui';
import { NO_LIMIT, winLimit } from '../../utils/limits';
import { GOLD, INK, money } from '../turbo/TurboSheets';
import { Img } from '../garuda/GarudaReel';
import { GEM_WHEEL_NAME } from './name';

/* The info sheet of the gem-wheel slot: the paytable (at the player's bet) with the multiplier coins and the Lucky Wheel's two
   rings, the rules, and the player's last spins. */

type Tab = 'pays' | 'rules' | 'history';

export function GemWheelInfoSheet({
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
  config: GemWheelConfig | null;
  bet: number;
  history: GemWheelSpinRow[] | null;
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
            {tab === 'history' ? <History spins={history} /> : tab === 'rules' ? <Rules config={config} /> : <Pays config={config} bet={bet} images={images} />}
          </ScrollView>
        </TapPressable>
      </TapPressable>
    </Modal>
  );
}

function PayRow({ icons, name, value, images, coin }: { icons: string[]; name: string; value: string; images: Record<string, Img>; coin?: boolean }) {
  return (
    <View style={styles.payRow}>
      <View style={styles.payIcons}>
        {icons.map((s, i) => {
          const img = images[s];
          return img ? <Image key={i} source={img} style={coin ? styles.coinImg : styles.payImg} resizeMode="contain" fadeDuration={0} /> : null;
        })}
      </View>
      <Text style={styles.payName}>{name}</Text>
      <Text style={styles.payValue}>{value}</Text>
    </View>
  );
}

const NAMES: Record<string, string> = { WILD: 'Peacock WILD', DIAMOND: 'Diamond', AMETHYST: 'Amethyst', TOPAZ: 'Topaz', A: 'A', K: 'K', Q: 'Q', J: 'J' };
const DEFAULT_WHEEL: { outer: GemWheelSegment[]; inner: number[] } = { outer: ['ROYAL', 5, 15, 3, 10, 40, 4, 12, 6, 20, 3, 8, 5, 25, 4, 10], inner: [100, 20, 500, 25, 1000, 50, 200, 75] };

/** A ring's prizes from the smallest to the biggest, as chips. */
function RingChips({ values, royal }: { values: GemWheelSegment[]; royal?: boolean }) {
  const nums = values.filter((v): v is number => v !== 'ROYAL').sort((a, b) => a - b);
  const royals = values.filter((v) => v === 'ROYAL').length;
  return (
    <View style={styles.chips}>
      {nums.map((v, i) => (
        <View key={i} style={[styles.chip, royal && styles.chipRoyal]}>
          <Text style={styles.chipText}>{v}×</Text>
        </View>
      ))}
      {Array.from({ length: royals }, (_, i) => (
        <View key={`r${i}`} style={[styles.chip, styles.chipCrown]}>
          <MaterialCommunityIcons name="crown" size={12} color="#7A0018" />
          <Text style={[styles.chipText, { color: '#7A0018' }]}>ROYAL</Text>
        </View>
      ))}
    </View>
  );
}

function Pays({ config, bet, images }: { config: GemWheelConfig | null; bet: number; images: Record<string, Img> }) {
  const pays = config?.pays ?? { WILD: 30, DIAMOND: 12, AMETHYST: 6, TOPAZ: 3, A: 1, K: 0.8, Q: 0.5, J: 0.3 };
  const wheel = config?.wheel ?? DEFAULT_WHEEL;
  const v = (x: number) => `${x}× · ${money(Math.floor(x * bet * 100 + 1e-9) / 100)}`;
  const order = ['WILD', 'DIAMOND', 'AMETHYST', 'TOPAZ', 'A', 'K', 'Q', 'J'] as const;
  return (
    <View>
      <Text style={styles.ruleHead}>Three of a kind on a line (your bet {money(bet)})</Text>
      {order.map((s) => (
        <PayRow key={s} images={images} icons={[s, s, s]} name={NAMES[s]} value={v(pays[s])} />
      ))}
      <Text style={styles.ruleLine}>The peacock WILD stands in for every symbol. The wins of all five lines add up, and the multiplier reel multiplies them.</Text>
      <Text style={styles.ruleHead}>Multiplier reel</Text>
      <PayRow images={images} coin icons={['X1', 'X2', 'X3', 'X5', 'X10', 'X15']} name="1× to 15×" value="× the line wins" />
      <PayRow images={images} coin icons={['WHEEL']} name="WHEEL: the Lucky Wheel spins" value="3× to 1000×" />
      <Text style={styles.ruleHead}>Lucky Wheel · outer ring</Text>
      <Text style={styles.ruleLine}>{wheel.outer.length} segments, each as likely as the others. ROYAL spins the royal ring.</Text>
      <RingChips values={wheel.outer} />
      <Text style={styles.ruleHead}>Lucky Wheel · royal ring</Text>
      <Text style={styles.ruleLine}>{wheel.inner.length} segments, each as likely as the others.</Text>
      <RingChips values={wheel.inner} royal />
      <Text style={styles.ruleLine}>A wheel prize is that many times your bet: at {money(bet)}, 40× pays {money(Math.floor(40 * bet * 100 + 1e-9) / 100)} and 1000× pays {money(Math.floor(1000 * bet * 100 + 1e-9) / 100)}.</Text>
    </View>
  );
}

function Rules({ config }: { config: GemWheelConfig | null }) {
  const exCost = config?.exCost ?? 1.5;
  return (
    <View>
      <Text style={styles.ruleHead}>{(config?.name ?? GEM_WHEEL_NAME).toUpperCase()}</Text>
      <Text style={styles.ruleHead}>The lines</Text>
      <Text style={styles.ruleLine}>Five fixed lines: the three rows and the two diagonals. Three of a kind on a line, from the first reel to the third, pays its price; the peacock WILD stands in for every symbol, and three WILDs pay 30×. All wins are for the whole bet and the wins of all lines add up.</Text>
      <Text style={styles.ruleHead}>The multiplier reel</Text>
      <Text style={styles.ruleLine}>The teal reel on the right spins with the others. The coin in its gold window multiplies the spin's line wins: 1×, 2×, 3×, 5×, 10× or 15×. It does nothing on a spin without a line win.</Text>
      <Text style={styles.ruleHead}>Lucky Wheel</Text>
      <Text style={styles.ruleLine}>When a WHEEL coin stops in the gold window, on any spin, win or not, the WHEEL lamp lights and the Lucky Wheel spins. The spin's line wins are paid as they are (1×) and the wheel adds its prize: the outer ring holds 3× to 40×, and its ROYAL segment spins the royal ring, which holds 20× to 1000×. Every segment of a ring is as likely as the others: what the wheel shows is what it gives.</Text>
      <Text style={styles.ruleHead}>EX</Text>
      <Text style={styles.ruleLine}>With EX switched on a spin costs {exCost}× your bet (₹10 becomes ₹15) and the multiplier reel changes: every 1× coin becomes a 2× coin and there are twice as many WHEEL coins. Wins are still counted on your bet.</Text>
      <Text style={styles.ruleHead}>Game info</Text>
      <Text style={styles.ruleLine}>
        Return to player {config ? `${config.rtpPercent}%` : '90%'} ({config ? `${config.exRtpPercent}%` : '90%'} with EX). A spin wins on the lines about once in {config ? Math.round(100 / config.hitRatePercent) : 3}. The Lucky Wheel comes about once in {config?.wheelChanceOneIn.normal ?? 100} spins ({config?.wheelChanceOneIn.ex ?? 50} with EX), and its prize is {config?.wheelMeanStakes ?? 26}× the bet on average; the royal ring about once in {(config?.royalChanceOneIn.normal ?? 1600).toLocaleString('en-IN')} spins ({(config?.royalChanceOneIn.ex ?? 800).toLocaleString('en-IN')} with EX). The most a spin can win is {config?.maxWinStakes ?? 1033}× the bet; most a bet can win here: {winLimit(config?.maxPayout ?? NO_LIMIT)}.
      </Text>
      <Text style={styles.ruleLine}>Every spin is drawn from your provably-fair seeds (Settings → Provably Fair).</Text>
    </View>
  );
}

function History({ spins }: { spins: GemWheelSpinRow[] | null }) {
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
                {s.extraBet ? ` · EX ${money(s.cost)}` : ''}
                {s.wheelPrize > 0 ? ` · Wheel ${s.wheelPrize}×` : won && s.multiplier > 1 ? ` · ×${s.multiplier}` : ''}
              </Text>
              <Text style={styles.histSub}>{new Date(s.createdAt).toLocaleString()}</Text>
            </View>
            <Text style={[styles.histPay, { color: won ? '#7DFFB0' : '#FF6B78' }]}>{won ? `+${money(s.payout)}` : `−${money(s.cost)}`}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.74)', alignItems: 'center', justifyContent: 'center' },
  sheet: { borderRadius: 18, backgroundColor: '#0E0B36', borderWidth: 1.5, borderColor: 'rgba(255,200,58,0.75)', overflow: 'hidden' },
  tabs: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 10, paddingTop: 12, gap: 6, borderBottomWidth: 1, borderBottomColor: 'rgba(255,200,58,0.25)' },
  tab: { paddingHorizontal: 12, paddingVertical: 8, borderTopLeftRadius: 10, borderTopRightRadius: 10 },
  tabOn: { backgroundColor: 'rgba(255,200,58,0.12)', borderBottomWidth: 2, borderBottomColor: GOLD },
  tabText: { color: 'rgba(255,243,220,0.55)', fontWeight: '900', fontSize: 12, letterSpacing: 1.2 },
  soundRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' },
  soundLabel: { flex: 1, color: INK, fontWeight: '700', fontSize: 13 },
  ruleHead: { color: GOLD, fontWeight: '900', fontSize: 13, letterSpacing: 1, marginTop: 14, marginBottom: 4 },
  ruleLine: { color: 'rgba(255,243,220,0.88)', fontSize: 12.5, lineHeight: 19, fontWeight: '600', marginTop: 5 },
  payRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 3, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' },
  payIcons: { width: 132, flexDirection: 'row', alignItems: 'center' },
  payImg: { width: 42, height: 33 },
  coinImg: { width: 22, height: 22 },
  payName: { flex: 1, color: INK, fontWeight: '800', fontSize: 12.5 },
  payValue: { color: GOLD, fontWeight: '900', fontSize: 12.5 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 12, backgroundColor: 'rgba(60,40,160,0.55)', borderWidth: 1, borderColor: 'rgba(255,200,58,0.55)' },
  chipRoyal: { backgroundColor: 'rgba(170,20,70,0.55)' },
  chipCrown: { backgroundColor: '#FFD23A', borderColor: '#FFF3B0' },
  chipText: { color: '#FFE68A', fontWeight: '900', fontSize: 12 },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,200,58,0.15)' },
  histMain: { color: INK, fontWeight: '800', fontSize: 13 },
  histSub: { color: 'rgba(255,243,220,0.5)', fontSize: 11, marginTop: 2 },
  histPay: { fontWeight: '900', fontSize: 14 },
});
