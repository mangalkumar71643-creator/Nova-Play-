import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React from 'react';
import { Modal, ScrollView, StyleSheet, Switch, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Text } from '../../components/AppText';
import TapPressable from '../../components/TapPressable';
import type { RingBoardConfig, RingBoardRound, RingShape, RingSymbol } from '../../api/backend';
import { withPopupSound, withTapSound } from '../../sound/ui';
import { winLimit } from '../../utils/limits';
import { GOLD, INK, LOOK, MUTED, SHAPES, money } from './board';

const pct = (n: number) => `${n.toFixed(n >= 10 ? 1 : 2)}%`;

/** The sign of a ring, drawn in its colour. */
export function ShapeIcon({ ring, size = 18, color }: { ring: RingShape; size?: number; color?: string }) {
  const p = { stroke: color ?? LOOK[ring].main, strokeWidth: 3.6, fill: 'none', strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {ring === 'CIRCLE' ? <Circle cx={12} cy={12} r={8.4} {...p} /> : ring === 'TRIANGLE' ? <Path d="M12 3.6 L21 19.6 H3 Z" {...p} /> : <Rect x={4} y={4} width={16} height={16} rx={2} {...p} />}
    </Svg>
  );
}

function Scrim({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: React.ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
      <TapPressable silent style={styles.scrim} onPress={onClose}>
        {children}
      </TapPressable>
    </Modal>
  );
}

export function BetSheet({ visible, levels, bet, onPick, onClose }: { visible: boolean; levels: number[]; bet: number; onPick: (b: number) => void; onClose: () => void }) {
  const { width: W } = useWindowDimensions();
  return (
    <Scrim visible={visible} onClose={onClose}>
      <TapPressable silent style={[styles.card, { width: Math.min(W - 40, 360) }]} onPress={() => {}}>
        <View style={styles.cardHead}>
          <Text style={styles.cardTitle}>BET FOR A ROUND</Text>
          <TapPressable silent onPress={withPopupSound(onClose)} hitSlop={10} accessibilityLabel="Close">
            <MaterialCommunityIcons name="close" size={22} color={GOLD} />
          </TapPressable>
        </View>
        <View style={styles.chips}>
          {levels.map((b) => (
            <TapPressable key={b} onPress={() => onPick(b)} style={[styles.chip, b === bet && styles.chipOn]} accessibilityLabel={`Bet ${b}`}>
              <Text style={[styles.chipText, b === bet && { color: '#2A1600' }]}>₹{b.toLocaleString('en-IN')}</Text>
            </TapPressable>
          ))}
        </View>
      </TapPressable>
    </Scrim>
  );
}

export type Tab = 'rules' | 'odds' | 'history';

interface InfoProps {
  visible: boolean;
  tab: Tab;
  onTab: (t: Tab) => void;
  config: RingBoardConfig;
  /** The round in play, if any: its next spin's chances are shown. */
  round: RingBoardRound | null;
  history: RingBoardRound[] | null;
  soundOn: boolean;
  onSound: (on: boolean) => void;
  onClose: () => void;
}

export function InfoSheet({ visible, tab, onTab, config, round, history, soundOn, onSound, onClose }: InfoProps) {
  const { width: W, height: H } = useWindowDimensions();
  const tabs: [Tab, string][] = [
    ['rules', 'HOW TO PLAY'],
    ['odds', 'CHANCES'],
    ['history', 'MY ROUNDS'],
  ];
  return (
    <Scrim visible={visible} onClose={onClose}>
      <TapPressable silent style={[styles.sheet, { width: Math.min(W - 24, 440), maxHeight: H * 0.86 }]} onPress={() => {}}>
        <View style={[styles.tabs, W < 350 && { paddingHorizontal: 2 }]}>
          {tabs.map(([id, text]) => (
            <TapPressable
              key={id}
              onPress={() => onTab(id)}
              style={[styles.tab, W < 350 && { paddingHorizontal: 6 }, tab === id && styles.tabOn]}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === id }}
            >
              <Text style={[styles.tabText, W < 350 && { letterSpacing: 0 }, tab === id && { color: GOLD }]}>{text}</Text>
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
          <Switch
            value={soundOn}
            onValueChange={withTapSound(onSound)}
            trackColor={{ false: '#3a3b44', true: '#8a5f14' }}
            thumbColor={soundOn ? GOLD : '#b9bbc6'}
            {...({ activeThumbColor: GOLD } as object)}
            accessibilityLabel="Game sounds"
          />
        </View>
        {/* The list is a sibling of no touchable of its own, so it scrolls under the finger. */}
        <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 14, paddingBottom: 20 }} nestedScrollEnabled>
          {tab === 'history' ? <History rounds={history} /> : tab === 'odds' ? <Odds config={config} round={round} /> : <Rules config={config} round={round} />}
        </ScrollView>
      </TapPressable>
    </Scrim>
  );
}

function Rules({ config, round }: { config: RingBoardConfig; round: RingBoardRound | null }) {
  const ring = (k: RingShape) => config.rings.find((r) => r.ring === k);
  const ladder = (k: RingShape) => ring(k)?.ladder ?? [];
  const top = (k: RingShape) => ladder(k)[ladder(k).length - 1] ?? 0;
  const most = top('SQUARE') + Math.max(...config.bonusAdds);
  return (
    <View>
      <Text style={styles.ruleHead}>One bet, free spins</Text>
      <Text style={styles.ruleLine}>Set your bet and press PLAY. The bet is taken only on the first spin of a round. Every spin after it is FREE until the round ends.</Text>
      <Text style={styles.ruleHead}>The coin</Text>
      {SHAPES.map((k) => (
        <View key={k} style={styles.signRow}>
          <ShapeIcon ring={k} size={20} />
          <Text style={[styles.ruleLine, { flex: 1, marginTop: 0 }]}>
            {LOOK[k].name}: lights the next of the {ladder(k).length} segments of its ring (
            {ladder(k)
              .map((n) => `${n}x`)
              .join(', ')}
            ).
          </Text>
        </View>
      ))}
      <View style={styles.signRow}>
        <MaterialCommunityIcons name="star" size={20} color={LOOK.BLANK.main} />
        <Text style={[styles.ruleLine, { flex: 1, marginTop: 0 }]}>Blank: nothing changes, spin again for free.</Text>
      </View>
      <View style={styles.signRow}>
        <Text style={styles.outSign}>OUT</Text>
        <Text style={[styles.ruleLine, { flex: 1, marginTop: 0 }]}>Takes EVERYTHING on the board and ends the round, on the first spin too. What you were already paid in the round stays yours.</Text>
      </View>
      <Text style={styles.ruleHead}>Cashout</Text>
      <Text style={styles.ruleLine}>A ring is worth the number on its last lit segment × your bet. CASHOUT pays all three rings together and ends the round.</Text>
      <Text style={styles.ruleLine}>
        PART CASHOUT needs two or more lit segments on a ring. It pays the step between the last two of each such ring and moves it back by one. The round and its free spins go on.
      </Text>
      <Text style={styles.ruleHead}>A full ring</Text>
      <Text style={styles.ruleLine}>
        A Circle on a full circle ring pays {ring('CIRCLE')?.bonus}x at once, a Triangle on a full triangle ring {ring('TRIANGLE')?.bonus}x. The ring stays full.
      </Text>
      <Text style={styles.ruleLine}>
        A Square on a full square ring is the RING BONUS: {top('SQUARE')}x plus {config.bonusAdds.map((p) => `${p}x`).join(', ')}, up to {most}x. The square ring then starts again (with nothing else
        on the board the round ends there).
      </Text>
      <Text style={styles.ruleHead}>Good to know</Text>
      <Text style={styles.ruleLine}>
        AUTO plays one round to its end, spin after spin: press it again, or CASHOUT, to stop. The bet can be changed only between rounds. If you leave, your round waits for you.
      </Text>
      <Text style={styles.ruleLine}>
        A bet returns {config.rtpPercent}% of itself on average. Every spin is drawn from your own provably-fair seeds (Settings → Provably Fair). Most a round can pay: {winLimit(config.maxPayout)}.
      </Text>
      {round ? <Text style={styles.seed}>This round's seed hash: {round.serverSeedHash}</Text> : null}
    </View>
  );
}

function Odds({ config, round }: { config: RingBoardConfig; round: RingBoardRound | null }) {
  const chances = round?.nextChances ?? config.startChances;
  const rows: RingSymbol[] = ['CIRCLE', 'TRIANGLE', 'SQUARE', 'BLANK', 'OUT'];
  return (
    <View>
      <Text style={styles.ruleLine}>
        {round ? 'What the next (free) spin of your round can land. The chances follow what is on the board.' : 'What the first spin of a round can land. They change with what is on the board.'}
      </Text>
      {rows.map((s) => (
        <View key={s} style={styles.oddsRow}>
          <View style={{ width: 34 }}>
            {s === 'OUT' ? <Text style={styles.outSign}>OUT</Text> : s === 'BLANK' ? <MaterialCommunityIcons name="star" size={20} color={LOOK.BLANK.main} /> : <ShapeIcon ring={s} size={20} />}
          </View>
          <Text style={styles.oddsLabel}>{LOOK[s].name}</Text>
          <Text style={[styles.oddsChance, { color: LOOK[s].main }]}>{pct(chances[s])}</Text>
        </View>
      ))}
    </View>
  );
}

const END: Record<string, string> = { OUT: 'OUT', CASHOUT: 'Cashed out', BONUS: 'Ring bonus', MAX_PAYOUT: 'Max win', SPIN_LIMIT: 'Closed' };

function History({ rounds }: { rounds: RingBoardRound[] | null }) {
  if (rounds === null) return <Text style={styles.ruleLine}>Loading…</Text>;
  if (rounds.length === 0) return <Text style={styles.ruleLine}>No rounds yet.</Text>;
  return (
    <View style={{ gap: 8 }}>
      {rounds.map((r) => (
        <View key={r.id} style={styles.histRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.histMain, r.endReason === 'OUT' && { color: LOOK.OUT.main }]}>
              {END[r.endReason ?? ''] ?? 'Closed'} · {r.spins} {r.spins === 1 ? 'spin' : 'spins'}
            </Text>
            <Text style={styles.histSub}>
              bet {money(r.stake)} · {new Date(r.createdAt).toLocaleString()}
            </Text>
          </View>
          <Text style={[styles.histPay, { color: r.payout >= r.stake ? '#7DFFB0' : r.payout > 0 ? GOLD : '#FF6B78' }]}>{r.payout > 0 ? `+${money(r.payout)}` : `−${money(r.stake)}`}</Text>
        </View>
      ))}
    </View>
  );
}

const LINE = 'rgba(255,214,107,0.28)';
const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.74)', alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: 18, backgroundColor: '#14110d', borderWidth: 1.5, borderColor: 'rgba(255,214,107,0.6)', padding: 16 },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  cardTitle: { color: GOLD, fontWeight: '900', fontSize: 15, letterSpacing: 1.6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minWidth: 70, flexGrow: 1, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: LINE },
  chipOn: { backgroundColor: GOLD, borderColor: '#FFF3C4' },
  chipText: { color: INK, fontWeight: '900', fontSize: 14 },
  sheet: { borderRadius: 18, backgroundColor: '#110f0c', borderWidth: 1.5, borderColor: 'rgba(255,214,107,0.6)', overflow: 'hidden' },
  tabs: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 8, paddingTop: 12, gap: 2, borderBottomWidth: 1, borderBottomColor: LINE },
  tab: { paddingHorizontal: 8, paddingVertical: 8, borderTopLeftRadius: 10, borderTopRightRadius: 10 },
  tabOn: { backgroundColor: 'rgba(255,214,107,0.12)', borderBottomWidth: 2, borderBottomColor: GOLD },
  tabText: { color: 'rgba(244,239,227,0.55)', fontWeight: '900', fontSize: 11, letterSpacing: 0.6 },
  soundRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' },
  soundLabel: { flex: 1, color: INK, fontWeight: '700', fontSize: 13 },
  ruleHead: { color: GOLD, fontWeight: '900', fontSize: 13, letterSpacing: 1, marginTop: 14, marginBottom: 2 },
  ruleLine: { color: 'rgba(244,239,227,0.88)', fontSize: 12.5, lineHeight: 19, fontWeight: '600', marginTop: 5 },
  signRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  outSign: { color: LOOK.OUT.main, fontWeight: '900', fontSize: 11 },
  seed: { color: MUTED, fontSize: 10, lineHeight: 15, marginTop: 10 },
  oddsRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' },
  oddsLabel: { flex: 1, color: INK, fontWeight: '800', fontSize: 14 },
  oddsChance: { fontWeight: '900', fontSize: 15 },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  histMain: { color: INK, fontWeight: '800', fontSize: 13 },
  histSub: { color: 'rgba(244,239,227,0.5)', fontSize: 11, marginTop: 2 },
  histPay: { fontWeight: '900', fontSize: 14 },
});
