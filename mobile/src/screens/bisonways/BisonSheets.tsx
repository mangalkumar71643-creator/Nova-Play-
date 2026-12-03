import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React from 'react';
import { Image, Modal, ScrollView, StyleSheet, Switch, View, useWindowDimensions } from 'react-native';
import { Text } from '../../components/AppText';
import TapPressable from '../../components/TapPressable';
import { BisonPaying, BisonSpinRow, BisonWaysConfig } from '../../api/backend';
import { withPopupSound, withTapSound } from '../../sound/ui';
import { NO_LIMIT, winLimit } from '../../utils/limits';
import { GOLD, INK, money } from '../turbo/TurboSheets';
import { Img } from '../garuda/GarudaReel';
import { BISON_WAYS_NAME } from './name';

/* The info sheet of the wildlife ways slot: the paytable (at the player's bet), the rules and the player's last spins. */

type Tab = 'pays' | 'rules' | 'history';

export function BisonInfoSheet({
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
  config: BisonWaysConfig | null;
  bet: number;
  history: BisonSpinRow[] | null;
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

const ORDER: BisonPaying[] = ['BISON', 'BEAR', 'WOLF', 'EAGLE', 'MOOSE', 'A', 'K', 'Q', 'J', 'TEN', 'NINE'];
const DEFAULT_PAYS: Record<BisonPaying, [number, number, number, number]> = {
  BISON: [1, 2, 4, 8],
  BEAR: [0.8, 1.6, 3, 5],
  WOLF: [0.6, 1.2, 2, 4],
  EAGLE: [0.5, 1, 1.6, 3],
  MOOSE: [0.4, 0.8, 1.2, 2.4],
  A: [0.2, 0.4, 0.8, 1.6],
  K: [0.2, 0.4, 0.8, 1.6],
  Q: [0.1, 0.2, 0.5, 1],
  J: [0.1, 0.2, 0.5, 1],
  TEN: [0.1, 0.2, 0.4, 0.8],
  NINE: [0.1, 0.2, 0.4, 0.8],
};
const atBet = (x: number, bet: number) => (Math.floor(x * bet * 100 + 1e-9) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });

function Pays({ config, bet, images }: { config: BisonWaysConfig | null; bet: number; images: Record<string, Img> }) {
  const pays = config?.pays ?? DEFAULT_PAYS;
  const sp = config?.scatterPays ?? { 3: 2, 4: 5, 5: 20, 6: 100 };
  const fg = config?.freeGamesAward ?? { 3: 8, 4: 12, 5: 15, 6: 20 };
  return (
    <View>
      <Text style={styles.ruleHead}>One way pays (your bet {money(bet)})</Text>
      <View style={styles.payHead}>
        <View style={{ width: 44 }} />
        {['3', '4', '5', '6'].map((n) => (
          <Text key={n} style={styles.payHeadText}>
            {n} reels
          </Text>
        ))}
      </View>
      {ORDER.map((s) => (
        <View key={s} style={styles.payRow}>
          {images[s] ? <Image source={images[s]!} style={styles.payImg} resizeMode="contain" fadeDuration={0} /> : <View style={styles.payImg} />}
          {pays[s].map((x, i) => (
            <Text key={i} style={styles.payValue}>
              {atBet(x, bet)}
            </Text>
          ))}
        </View>
      ))}
      <Text style={styles.ruleLine}>A symbol pays on every way it makes: one matching cell on each reel, from the first reel, three reels or more in a row. The WILD (reels 2 to 5) stands in for every symbol but the SCATTER.</Text>
      <Text style={styles.ruleHead}>Scatters</Text>
      <View style={styles.payRow}>
        {images.SCATTER ? <Image source={images.SCATTER} style={styles.payImg} resizeMode="contain" fadeDuration={0} /> : null}
        {['3', '4', '5', '6'].map((n) => (
          <Text key={n} style={styles.payValue}>
            {atBet(sp[n] ?? 0, bet)}
            {'\n'}
            <Text style={styles.fgText}>{fg[n]} free</Text>
          </Text>
        ))}
      </View>
      <Text style={styles.ruleHead}>Free games</Text>
      <View style={[styles.payRow, { justifyContent: 'flex-start', gap: 6 }]}>
        {['WILD_X2', 'WILD_X3', 'WILD_X5'].map((k) => (images[k] ? <Image key={k} source={images[k]!} style={styles.payImg} resizeMode="contain" fadeDuration={0} /> : null))}
        <Text style={[styles.ruleLine, { flex: 1, marginTop: 0 }]}>Every WILD carries x2, x3 or x5. A way through two WILDs is multiplied by both (x2 and x3 make x6).</Text>
      </View>
    </View>
  );
}

function Rules({ config, bet }: { config: BisonWaysConfig | null; bet: number }) {
  const price = config?.buyPrice ?? 58;
  return (
    <View>
      <Text style={styles.ruleHead}>{(config?.name ?? BISON_WAYS_NAME).toUpperCase()}</Text>
      <Text style={styles.ruleHead}>4096 ways</Text>
      <Text style={styles.ruleLine}>Six reels of four rows. A symbol wins when it shows on the first reel and on the reels next to it, left to right, three reels or more; every combination of one matching cell per reel is a way, and each way pays the symbol's price for that many reels. The wins of all symbols add up. All wins are for the whole bet.</Text>
      <Text style={styles.ruleHead}>WILD</Text>
      <Text style={styles.ruleLine}>The WILD lands on reels 2 to 5 and stands in for every symbol except the SCATTER.</Text>
      <Text style={styles.ruleHead}>Free games</Text>
      <Text style={styles.ruleLine}>3, 4, 5 or 6 SCATTERS anywhere pay 2x, 5x, 20x or 100x the bet and start 8, 12, 15 or 20 free games. The free games play on their own reels with more WILDs, and every WILD there carries a multiplier, x2, x3 or x5; a way through several WILDs is multiplied by all of them. SCATTERS in the free games pay and add free games the same way.</Text>
      <Text style={styles.ruleHead}>Buy bonus</Text>
      <Text style={styles.ruleLine}>
        Start 8 free games straight away for {price}x the bet ({money(Math.round(bet * price * 100) / 100)} at your bet of {money(bet)}). Return of a bought bonus: {config ? `${config.buyRtpPercent}%` : '89.5%'}.
      </Text>
      <Text style={styles.ruleHead}>Game info</Text>
      <Text style={styles.ruleLine}>
        Return to player {config ? `${config.rtpPercent}%` : '90%'}. A spin wins something about {config ? Math.round(config.hitRatePercent) : 49} times in 100. The free games start about once in {config?.featureChanceOneIn ?? 173} spins and pay {config?.featureMeanStakes ?? 53}x the bet on average. Most a spin can win here: {winLimit(config?.maxPayout ?? NO_LIMIT)}.
      </Text>
      <Text style={styles.ruleLine}>Every spin is drawn from your provably-fair seeds (Settings → Provably Fair).</Text>
    </View>
  );
}

function History({ spins }: { spins: BisonSpinRow[] | null }) {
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
                {s.bought ? ` · bonus ${money(s.cost)}` : ''}
                {s.freeGames > 0 ? ` · ${s.freeGames} free games` : ''}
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
  sheet: { borderRadius: 18, backgroundColor: '#22100A', borderWidth: 1.5, borderColor: 'rgba(255,200,58,0.75)', overflow: 'hidden' },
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
  payImg: { width: 44, height: 42 },
  payValue: { flex: 1, textAlign: 'center', color: INK, fontWeight: '800', fontSize: 12.5 },
  fgText: { color: GOLD, fontWeight: '900', fontSize: 11 },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,200,58,0.15)' },
  histMain: { color: INK, fontWeight: '800', fontSize: 13 },
  histSub: { color: 'rgba(255,243,220,0.5)', fontSize: 11, marginTop: 2 },
  histPay: { fontWeight: '900', fontSize: 14 },
});
