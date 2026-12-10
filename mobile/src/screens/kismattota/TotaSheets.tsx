import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React from 'react';
import { Image, Modal, ScrollView, StyleSheet, Switch, View, useWindowDimensions } from 'react-native';
import { Text } from '../../components/AppText';
import TapPressable from '../../components/TapPressable';
import { KismatTotaConfig, TotaSpinRow } from '../../api/backend';
import { withPopupSound, withTapSound } from '../../sound/ui';
import { NO_LIMIT, winLimit } from '../../utils/limits';
import { Img } from '../garuda/GarudaReel';
import { GOLD, INK, money } from '../turbo/TurboSheets';
import { BetDefaults } from '../mangomela/MelaSheets';
import { KISMAT_TOTA_NAME } from './name';

/*
 * The info sheet of the fortune-teller slot: what every symbol pays at the player's bet, the rules and the player's last spins.
 * (The bet picker is the Mango Mela one, MelaBetSheet, given this game's defaults and colours.)
 */

export type TotaTab = 'pays' | 'rules' | 'history';

/** What the game offers before its settings arrive (the server's own lists; it checks every bet anyway). */
export const TOTA_DEFAULTS: BetDefaults = {
  coins: 10,
  coinValues: [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100],
  levels: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  bet: { coin: 1, level: 1 },
};

const round2 = (n: number) => Math.round(n * 100) / 100;
const atBet = (x: number, bet: number) => `₹${(Math.floor(x * bet * 100 + 1e-9) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

/** The symbols' names in the server's order (WILD, SCATTER, then the charms and the cards). */
const NAMES: Record<string, string> = {
  WILD: 'Tota (WILD)',
  SCATTER: 'Kundli (SCATTER)',
  CHAND: 'Chand Taara',
  ANGOOTHI: 'Ruby Angoothi',
  KAUDI: 'Kaudi',
  MORPANKH: 'Morpankh',
  A: 'A',
  K: 'K',
  Q: 'Q',
  J: 'J',
  TEN: '10',
};
const DEFAULT_SYMBOLS = ['WILD', 'SCATTER', 'CHAND', 'ANGOOTHI', 'KAUDI', 'MORPANKH', 'A', 'K', 'Q', 'J', 'TEN'];
const DEFAULT_CODES = 'WSMGCPAKQJT';
/** The server's tables (the same as kismatTotaEngine.ts), shown until its settings arrive. */
const DEFAULT_PAYS: number[][] = [[], [], [40, 200, 1000], [30, 100, 500], [20, 75, 300], [15, 50, 250], [10, 40, 150], [8, 30, 100], [6, 25, 75], [5, 20, 60], [5, 15, 50]];
const DEFAULT_SCATTER_PAYS = [0, 0, 0, 2, 10, 50];
const DEFAULT_AWARD = [0, 0, 0, 10, 15, 20];

export function TotaInfoSheet({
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
  tab: TotaTab;
  onTab: (t: TotaTab) => void;
  config: KismatTotaConfig | null;
  bet: number;
  history: TotaSpinRow[] | null;
  soundOn: boolean;
  onSound: (on: boolean) => void;
  onClose: () => void;
  images: Record<string, Img>;
}) {
  const { width: W, height: H } = useWindowDimensions();
  const tabs: [TotaTab, string][] = [['pays', 'PAYS'], ['rules', 'RULES'], ['history', 'HISTORY']];
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
      <TapPressable silent style={styles.scrim} onPress={onClose}>
        <TapPressable silent style={[styles.sheet, { width: Math.min(W - 24, 440), maxHeight: H * 0.86 }]} onPress={() => {}} testID="kt-info">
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
            <Switch value={soundOn} onValueChange={withTapSound(onSound)} trackColor={{ false: '#3E3A33', true: '#6A3A9E' }} thumbColor={soundOn ? GOLD : '#BDB5A5'} accessibilityLabel="Game sounds" />
          </View>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 14, paddingBottom: 20 }}>
            {tab === 'history' ? <History spins={history} /> : tab === 'rules' ? <Rules config={config} bet={bet} /> : <Pays config={config} bet={bet} images={images} />}
          </ScrollView>
        </TapPressable>
      </TapPressable>
    </Modal>
  );
}

function Pays({ config, bet, images }: { config: KismatTotaConfig | null; bet: number; images: Record<string, Img> }) {
  const symbols = config?.symbols ?? DEFAULT_SYMBOLS;
  const codes = config?.codes ?? DEFAULT_CODES;
  const pays = config?.pays ?? DEFAULT_PAYS;
  const scatterPays = config?.scatterPays ?? DEFAULT_SCATTER_PAYS;
  const award = config?.freeSpinsAward ?? DEFAULT_AWARD;
  const lineBet = bet / (config?.lines.length ?? 10);
  // the paying symbols, the best first
  const order = symbols.map((_, i) => i).filter((i) => (pays[i]?.length ?? 0) > 0);
  const img = (i: number) => images[codes[i]];
  return (
    <View>
      <Text style={styles.ruleHead}>What a line pays (your bet {money(bet)})</Text>
      <Text style={styles.ruleLine}>3, 4 or 5 of one symbol side by side on a line, from the first reel on the left. Every line pays by itself and the wins add up.</Text>
      {order.map((i) => (
        <View key={i} style={styles.card}>
          <View style={styles.cardHead}>
            {img(i) ? <Image source={img(i)!} style={styles.symImg} resizeMode="contain" fadeDuration={0} /> : <View style={styles.symImg} />}
            <Text style={styles.symName}>{NAMES[symbols[i]] ?? symbols[i]}</Text>
          </View>
          <View style={styles.payGrid}>
            {pays[i].map((p, n) => (
              <View key={n} style={[styles.payCell, n === pays[i].length - 1 && styles.payCellTop]}>
                <Text style={styles.payN}>{n + 3} of a kind</Text>
                <Text style={styles.payValue} numberOfLines={1}>
                  {atBet(p, lineBet)}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ))}
      <Text style={styles.ruleHead}>The Tota (WILD)</Text>
      <View style={styles.cardHead}>
        {img(0) ? <Image source={img(0)!} style={styles.symImg} resizeMode="contain" fadeDuration={0} /> : null}
        <Text style={[styles.ruleLine, { flex: 1, marginTop: 0 }]}>The parrot shows on reels 2, 3 and 4 and stands in for every symbol except the Kundli.</Text>
      </View>
      <Text style={styles.ruleHead}>The Kundli (SCATTER)</Text>
      <View style={styles.cardHead}>
        {img(1) ? <Image source={img(1)!} style={styles.symImg} resizeMode="contain" fadeDuration={0} /> : null}
        <Text style={[styles.ruleLine, { flex: 1, marginTop: 0 }]}>
          Pays anywhere on the reels: 3, 4 or 5 Kundlis pay {atBet(scatterPays[3], bet)}, {atBet(scatterPays[4], bet)} or {atBet(scatterPays[5], bet)} and give {award[3]}, {award[4]} or {award[5]} free spins.
        </Text>
      </View>
    </View>
  );
}

function Rules({ config, bet }: { config: KismatTotaConfig | null; bet: number }) {
  const award = config?.freeSpinsAward ?? DEFAULT_AWARD;
  const buyPrice = config?.buyPrice ?? 46.5;
  return (
    <View>
      <Text style={styles.ruleHead}>{(config?.name ?? KISMAT_TOTA_NAME).toUpperCase()}</Text>
      <Text style={styles.ruleLine}>
        5 reels of 3 symbols and {config?.lines.length ?? 10} fixed lines, all always in play. Your bet covers all the lines; a line pays when 3 or more of the same symbol (or the Tota) stand side by side from the first reel. Line wins are counted for the line's part of the bet.
      </Text>
      <Text style={styles.ruleHead}>Free spins</Text>
      <Text style={styles.ruleLine}>
        3, 4 or 5 Kundlis anywhere give {award[3]}, {award[4]} or {award[5]} free spins at the same bet. EVERY WIN in the free spins is multiplied by {config?.freeMultiplier ?? 3}. 3 or more Kundlis in the free spins add the same number of free spins again (at most {config?.maxFreeSpins ?? 100} free spins in all).
      </Text>
      <Text style={styles.ruleHead}>Buy free spins</Text>
      <Text style={styles.ruleLine}>
        BUY FREE SPINS starts {config?.buyFreeSpins ?? 10} free spins at once for {buyPrice}× your bet ({money(round2(bet * buyPrice))} at your bet now). Bought free spins return {config ? `${config.buyRtpPercent}%` : 'about 90%'} of their price over time.
      </Text>
      <Text style={styles.ruleHead}>The bet</Text>
      <Text style={styles.ruleLine}>
        Total Bet = Coin Value × Bet Level × {config?.coins ?? 10} coins (a coin on every line). Your bet now: {money(bet)}. Max Bet picks the biggest bet allowed.
      </Text>
      <Text style={styles.ruleHead}>Game info</Text>
      <Text style={styles.ruleLine}>
        Return to player {config ? `${config.rtpPercent}%` : '90%'}. A spin wins something about {config ? Math.round(config.hitRatePercent) : 30} times in 100, and starts free spins about once in {config?.featureChanceOneIn ?? 150} spins. Most a spin can pay here: {winLimit(config?.maxPayout ?? NO_LIMIT)}.
      </Text>
      <Text style={styles.ruleLine}>Every spin is drawn from your provably-fair seeds (Settings → Provably Fair).</Text>
    </View>
  );
}

function History({ spins }: { spins: TotaSpinRow[] | null }) {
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
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.74)', alignItems: 'center', justifyContent: 'center' },
  sheet: { borderRadius: 18, backgroundColor: '#150A2E', borderWidth: 1.5, borderColor: 'rgba(255,200,58,0.7)', overflow: 'hidden' },
  tabs: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 10, paddingTop: 12, gap: 6, borderBottomWidth: 1, borderBottomColor: 'rgba(255,200,58,0.25)' },
  tab: { paddingHorizontal: 12, paddingVertical: 8, borderTopLeftRadius: 10, borderTopRightRadius: 10 },
  tabOn: { backgroundColor: 'rgba(255,200,58,0.12)', borderBottomWidth: 2, borderBottomColor: GOLD },
  tabText: { color: 'rgba(255,243,220,0.55)', fontWeight: '900', fontSize: 12, letterSpacing: 1.2 },
  soundRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' },
  soundLabel: { flex: 1, color: INK, fontWeight: '700', fontSize: 13 },
  ruleHead: { color: GOLD, fontWeight: '900', fontSize: 13, letterSpacing: 1, marginTop: 14, marginBottom: 4 },
  ruleLine: { color: 'rgba(255,243,220,0.88)', fontSize: 12.5, lineHeight: 19, fontWeight: '600', marginTop: 5 },
  card: { marginTop: 10, padding: 8, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,200,58,0.18)' },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  symImg: { width: 44, height: 44 },
  symName: { color: INK, fontWeight: '900', fontSize: 14 },
  payGrid: { flexDirection: 'row', gap: 6, marginTop: 6 },
  payCell: { flex: 1, paddingVertical: 4, borderRadius: 7, alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.28)', borderWidth: 1, borderColor: 'rgba(255,200,58,0.14)' },
  payCellTop: { borderColor: 'rgba(255,200,58,0.7)', backgroundColor: 'rgba(255,200,58,0.12)' },
  payN: { color: 'rgba(255,214,120,0.8)', fontWeight: '800', fontSize: 10.5 },
  payValue: { color: INK, fontWeight: '800', fontSize: 12.5 },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,200,58,0.15)' },
  histMain: { color: INK, fontWeight: '800', fontSize: 13 },
  histSub: { color: 'rgba(255,243,220,0.5)', fontSize: 11, marginTop: 2 },
  histPay: { fontWeight: '900', fontSize: 14 },
});
