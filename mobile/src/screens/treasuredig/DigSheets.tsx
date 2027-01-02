import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React from 'react';
import { Image, Modal, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { TreasureConfig, TreasureRound } from '../../api/backend';
import { Text } from '../../components/AppText';
import TapPressable from '../../components/TapPressable';
import { withPopupSound } from '../../sound/ui';
import { NO_LIMIT, winLimit } from '../../utils/limits';
import { CREAM, GOLD, LOOT } from './art';

/* The sheet of Treasure Dig: the rules with every multiplier, and the player's last digs. */

export type Tab = 'rules' | 'history';
export const MODE_NAME: Record<number, string> = { 3: 'EASY', 5: 'MEDIUM', 8: 'HARD' };
const MODE_COLOR: Record<number, string> = { 3: '#7DFFB0', 5: GOLD, 8: '#FF8A6B' };
export const money = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** 1.3 -> 1.30x; from 100 on without decimals it does not need. */
export const times = (x: number) => `${x.toLocaleString('en-IN', x >= 100 ? { maximumFractionDigits: 1 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}x`;

export function InfoSheet({
  visible,
  tab,
  onTab,
  config,
  bet,
  history,
  onClose,
}: {
  visible: boolean;
  tab: Tab;
  onTab: (t: Tab) => void;
  config: TreasureConfig | null;
  bet: number;
  history: TreasureRound[] | null;
  onClose: () => void;
}) {
  const { width: W, height: H } = useWindowDimensions();
  const tabs: [Tab, string][] = [
    ['rules', 'HOW TO PLAY'],
    ['history', 'MY DIGS'],
  ];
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
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 14, paddingBottom: 20 }}>
            {tab === 'history' ? <History rounds={history} /> : <Rules bet={bet} config={config} />}
          </ScrollView>
        </TapPressable>
      </TapPressable>
    </Modal>
  );
}

function Rules({ bet, config }: { bet: number; config: TreasureConfig | null }) {
  if (!config) return <Text style={styles.line}>Loading…</Text>;
  return (
    <View>
      <View style={styles.row}>
        {(['coins', 'pearl', 'ruby', 'emerald', 'diamond', 'crown'] as const).map((l) => (
          <Image key={l} source={LOOT[l]} style={{ width: 54, height: 47 }} resizeMode="contain" fadeDuration={0} />
        ))}
      </View>
      <Text style={styles.line}>
        The island has {config.mounds} sand mounds. Choose how many hide a crab (3, 5 or 8) and your bet, then press DIG. Tap a mound to dig it: treasure raises your multiplier; a crab snaps and the
        bet is lost.
      </Text>
      <Text style={styles.line}>
        Cash out after any treasure. Dig up every treasure and the island is cleared and pays out automatically. The crabs are placed by your seeds when the dig starts, and every mound has the same
        chance. Once the round ends the crabs are shown. The kind of treasure you see is only decoration; the multiplier is what pays.
      </Text>
      <Text style={styles.head}>Multipliers (now at {money(bet)})</Text>
      {config.modes.map((m) => (
        <View key={m.crabs} style={{ marginTop: 6 }}>
          <Text style={[styles.mode, { color: MODE_COLOR[m.crabs] }]}>
            {MODE_NAME[m.crabs]} · {m.crabs} crabs
          </Text>
          <View style={styles.cells}>
            {m.multipliers.slice(1).map((x, i) => (
              <View key={i} style={styles.cell}>
                <Text style={styles.cellHead}>{i + 1}</Text>
                <Text style={styles.cellText}>{times(x)}</Text>
              </View>
            ))}
          </View>
        </View>
      ))}
      <Text style={styles.head}>Game info</Text>
      <Text style={styles.line}>
        Return to player {config.rtpPercent}% whenever you cash out: over very many digs about ₹{config.rtpPercent} of every ₹100 bet goes back to players.{' '}
        {config.maxPayout >= NO_LIMIT ? 'A dig has no win limit.' : `A dig pays at most ${winLimit(config.maxPayout)}; reaching it settles the round.`} Bets from {money(config.minStake)} to{' '}
        {money(config.maxStake)}. No autoplay. Every round is decided by your provably-fair seeds (server seed hash, client seed and nonce in each round).
      </Text>
    </View>
  );
}

function History({ rounds }: { rounds: TreasureRound[] | null }) {
  if (rounds === null) return <Text style={styles.line}>Loading…</Text>;
  if (rounds.length === 0) return <Text style={styles.line}>No digs yet.</Text>;
  return (
    <View style={{ gap: 8 }}>
      {rounds.map((r) => {
        const payout = Number(r.payout);
        const won = payout > 0;
        return (
          <View key={r.id} style={styles.histRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.histMain}>
                Bet {money(Number(r.stake))} · {r.treasures} found{won ? ` · ${times(Number(r.multiplier))}` : r.status === 'LOST' ? ' · crab' : ''}
              </Text>
              <Text style={styles.histSub}>
                {r.crabs} crabs · {new Date(r.createdAt).toLocaleString()}
              </Text>
            </View>
            <Text style={[styles.histPay, { color: won ? '#7DFFB0' : r.status === 'LOST' ? '#FF7B6B' : 'rgba(255,243,220,0.6)' }]}>
              {won ? `+${money(payout)}` : r.status === 'LOST' ? `−${money(Number(r.stake))}` : r.status === 'PENDING' ? 'open' : '—'}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(20,8,0,0.74)', alignItems: 'center', justifyContent: 'center' },
  sheet: { borderRadius: 18, backgroundColor: '#2A1408', borderWidth: 1.5, borderColor: 'rgba(255,212,90,0.75)', overflow: 'hidden' },
  tabs: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 10, paddingTop: 12, gap: 6, borderBottomWidth: 1, borderBottomColor: 'rgba(255,212,90,0.25)' },
  tab: { paddingHorizontal: 12, paddingVertical: 8, borderTopLeftRadius: 10, borderTopRightRadius: 10 },
  tabOn: { backgroundColor: 'rgba(255,212,90,0.12)', borderBottomWidth: 2, borderBottomColor: GOLD },
  tabText: { color: 'rgba(255,243,220,0.55)', fontWeight: '900', fontSize: 12, letterSpacing: 1 },
  row: { flexDirection: 'row', justifyContent: 'center', marginBottom: 4 },
  head: { color: GOLD, fontWeight: '900', fontSize: 13, letterSpacing: 0.4, marginTop: 14, marginBottom: 3 },
  line: { color: 'rgba(255,243,220,0.9)', fontSize: 12.5, lineHeight: 19, fontWeight: '600', marginTop: 5 },
  mode: { fontWeight: '900', fontSize: 12.5, letterSpacing: 0.5 },
  cells: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 },
  cell: {
    minWidth: 58,
    paddingHorizontal: 5,
    paddingVertical: 4,
    borderRadius: 7,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,212,90,0.2)',
  },
  cellHead: { color: 'rgba(255,243,220,0.5)', fontSize: 9, fontWeight: '800' },
  cellText: { color: CREAM, fontSize: 11.5, fontWeight: '900' },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,212,90,0.18)' },
  histMain: { color: CREAM, fontWeight: '800', fontSize: 12.5 },
  histSub: { color: 'rgba(255,243,220,0.55)', fontSize: 11, marginTop: 2 },
  histPay: { fontWeight: '900', fontSize: 13.5 },
});
