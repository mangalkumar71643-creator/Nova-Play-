import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React from 'react';
import { Image, Modal, ScrollView, StyleSheet, Switch, View, useWindowDimensions } from 'react-native';
import { Text } from '../../components/AppText';
import TapPressable from '../../components/TapPressable';
import { MoneyComingConfig, MoneyComingSpecial, MoneyComingSpinRow } from '../../api/backend';
import { withPopupSound, withTapSound } from '../../sound/ui';
import { NO_LIMIT, winLimit } from '../../utils/limits';
import { GOLD, SYMBOLS } from './art';

/* The info sheet of Money Coming: what the line pays at the player's bet, the rules with the real chances, and the player's last spins. */

export type Tab = 'pays' | 'rules' | 'history';
const INK = '#FFF3DC';
export const money = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** The special reel's badge of a stop ('' = nothing). */
export const badgeOf = (s: MoneyComingSpecial | undefined) => (!s || s.kind === 'NONE' ? '' : s.kind === 'MULT' ? `X${s.value}` : s.kind);

/** Example lines, top first. */
const LINES: string[][] = [
  ['10', '00', '0'],
  ['5', '00', '0'],
  ['1', '00', '0'],
  ['10', '00', ''],
  ['5', '00', ''],
  ['5', '0', '0'],
  ['1', '00', ''],
  ['10', '0', ''],
  ['5', '0', ''],
  ['1', '0', ''],
];

export function InfoSheet({
  visible,
  tab,
  onTab,
  config,
  special,
  wheel,
  bet,
  history,
  soundOn,
  onSound,
  onClose,
}: {
  visible: boolean;
  tab: Tab;
  onTab: (t: Tab) => void;
  config: MoneyComingConfig | null;
  special: MoneyComingSpecial[];
  wheel: number[];
  bet: number;
  history: MoneyComingSpinRow[] | null;
  soundOn: boolean;
  onSound: (on: boolean) => void;
  onClose: () => void;
}) {
  const { width: W, height: H } = useWindowDimensions();
  const tabs: [Tab, string][] = [
    ['pays', 'PAYS'],
    ['rules', 'RULES'],
    ['history', 'HISTORY'],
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
          <View style={styles.soundRow}>
            <MaterialCommunityIcons name={soundOn ? 'volume-high' : 'volume-off'} size={18} color={GOLD} />
            <Text style={styles.soundLabel}>Game sounds</Text>
            <Switch value={soundOn} onValueChange={withTapSound(onSound)} trackColor={{ false: '#3E3A33', true: '#8A6A1E' }} thumbColor={soundOn ? GOLD : '#BDB5A5'} accessibilityLabel="Game sounds" />
          </View>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 14, paddingBottom: 20 }}>
            {tab === 'history' ? <History spins={history} /> : tab === 'rules' ? <Rules config={config} wheel={wheel} /> : <Pays special={special} wheel={wheel} bet={bet} />}
          </ScrollView>
        </TapPressable>
      </TapPressable>
    </Modal>
  );
}

const Sign = ({ s, w, h }: { s: string; w: number; h: number }) => (SYMBOLS[s] ? <Image source={SYMBOLS[s]!} style={{ width: w, height: h }} resizeMode="contain" fadeDuration={0} /> : null);

function Pays({ special, wheel, bet }: { special: MoneyComingSpecial[]; wheel: number[]; bet: number }) {
  const fields = [...new Set(wheel)].sort((a, b) => a - b).map((m) => `${m}x on ${wheel.filter((x) => x === m).length}`);
  const what: Record<string, string> = {
    RESPIN: 'The win is paid and the reels spin again for free, up to 5 times in a row',
    WHEEL: `The wheel spins and multiplies the win: ${fields.join(', ')} of its ${wheel.length} fields`,
  };
  return (
    <View>
      <Text style={styles.head}>The line reads as one number and pays number ÷ 10 × your bet (now {money(bet)})</Text>
      {LINES.map((line) => {
        const reads = Number(line.join(''));
        return (
          <View key={line.join('|')} style={styles.payRow}>
            <View style={styles.cells}>
              {line.map((s, i) => (
                <View key={i} style={styles.cell}>
                  <Sign s={s} w={34} h={24} />
                </View>
              ))}
            </View>
            <Text style={styles.payTimes}>{(reads / 10).toLocaleString('en-IN')}x</Text>
            <Text style={styles.payValue}>₹{((reads / 10) * bet).toLocaleString('en-IN')}</Text>
          </View>
        );
      })}
      <Text style={styles.line}>At least two reels must show a number. A blank reel is skipped: 1 · 0 · 0 reads 100 and pays the same as 1 · 00 or 10 · 0.</Text>
      <Text style={styles.head}>The gold reel (only when the line wins)</Text>
      {special
        .filter((s) => s.kind !== 'NONE')
        .map((s) => (
          <View key={badgeOf(s)} style={styles.payRow}>
            <Sign s={badgeOf(s)} w={56} h={41} />
            <Text style={styles.what}>{s.kind === 'MULT' ? `Multiplies the win by ${s.value}` : what[s.kind]}</Text>
            <Text style={styles.chance}>{s.chancePercent}%</Text>
          </View>
        ))}
      <Text style={styles.line}>The percentages show how often the gold reel stops on each badge; otherwise it stops on a blank.</Text>
    </View>
  );
}

function Rules({ config, wheel }: { config: MoneyComingConfig | null; wheel: number[] }) {
  return (
    <View>
      <Text style={styles.head}>How to play</Text>
      <Text style={styles.line}>
        Three green reels and one gold reel. The middle line is read from left to right as one number, blanks skipped, and pays that number ÷ 10 times your bet. At a ₹10 bet the number on the line is
        what you win in rupees.
      </Text>
      <Text style={styles.head}>Only the middle line counts</Text>
      <Text style={styles.line}>The numbers and badges above and below the line are decoration. They never pay, and they do not show how close a spin was.</Text>
      {config?.reels ? (
        <>
          <Text style={styles.head}>How often each reel stops on what</Text>
          {config.reels.map((reel, i) => (
            <View key={i} style={styles.chances}>
              <Text style={styles.chanceReel}>Reel {i + 1}</Text>
              <View style={styles.chanceList}>
                {reel.map((x) => (
                  <Text key={x.symbol} style={styles.chanceText}>
                    <Text style={styles.chance}>{x.symbol || 'Blank'}</Text> {x.chancePercent}%
                  </Text>
                ))}
              </View>
            </View>
          ))}
        </>
      ) : null}
      <Text style={styles.head}>The wheel</Text>
      <Text style={styles.line}>
        It has {wheel.length} equal fields, from 2x to {Math.max(...wheel)}x. It spins when the gold reel stops on WHEEL and the line wins, and every field is equally likely.
      </Text>
      <Text style={styles.head}>Respin</Text>
      <Text style={styles.line}>RESPIN pays the win and spins all the reels again for free, up to {config?.maxRespins ?? 5} times in a row. All the wins of a spin add up.</Text>
      <Text style={styles.head}>Game info</Text>
      <Text style={styles.line}>
        Return to player {config ? `${config.rtpPercent}%` : '—'}: over very many spins about {config ? `₹${config.rtpPercent}` : '—'} of every ₹100 bet goes back to players. A spin wins about once in{' '}
        {config ? Math.round(100 / config.hitRatePercent) : 7}. The most a line can pay is 1,000x the bet, times the gold reel; most a bet can win here: {winLimit(config?.maxPayout ?? NO_LIMIT)}.
      </Text>
      <Text style={styles.line}>Every spin is drawn from your provably-fair seeds (Settings → Provably Fair).</Text>
    </View>
  );
}

function History({ spins }: { spins: MoneyComingSpinRow[] | null }) {
  if (spins === null) return <Text style={styles.line}>Loading…</Text>;
  if (spins.length === 0) return <Text style={styles.line}>No spins yet.</Text>;
  return (
    <View style={{ gap: 8 }}>
      {spins.map((s) => {
        const won = Number(s.payout) > 0;
        return (
          <View key={s.id} style={styles.histRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.histMain}>
                Bet {money(Number(s.stake))}
                {won ? ` · ${Number(s.totalWin).toLocaleString('en-IN')}x` : ''}
                {s.respins ? ` · ${s.respins} respin${s.respins > 1 ? 's' : ''}` : ''}
              </Text>
              <Text style={styles.histSub}>{new Date(s.createdAt).toLocaleString()}</Text>
            </View>
            <Text style={[styles.histPay, { color: won ? '#7DFFB0' : '#FF6B78' }]}>{won ? `+${money(Number(s.payout))}` : `−${money(Number(s.stake))}`}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.74)', alignItems: 'center', justifyContent: 'center' },
  sheet: { borderRadius: 18, backgroundColor: '#240708', borderWidth: 1.5, borderColor: 'rgba(255,212,90,0.75)', overflow: 'hidden' },
  tabs: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 10, paddingTop: 12, gap: 6, borderBottomWidth: 1, borderBottomColor: 'rgba(255,212,90,0.25)' },
  tab: { paddingHorizontal: 12, paddingVertical: 8, borderTopLeftRadius: 10, borderTopRightRadius: 10 },
  tabOn: { backgroundColor: 'rgba(255,212,90,0.12)', borderBottomWidth: 2, borderBottomColor: GOLD },
  tabText: { color: 'rgba(255,243,220,0.55)', fontWeight: '900', fontSize: 12, letterSpacing: 1.2 },
  soundRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' },
  soundLabel: { flex: 1, color: INK, fontWeight: '700', fontSize: 13 },
  head: { color: GOLD, fontWeight: '900', fontSize: 13, letterSpacing: 0.4, marginTop: 12, marginBottom: 5 },
  line: { color: 'rgba(255,243,220,0.88)', fontSize: 12.5, lineHeight: 19, fontWeight: '600', marginTop: 5 },
  payRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 3, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' },
  cells: { flexDirection: 'row', gap: 3 },
  cell: { width: 42, height: 28, borderRadius: 5, backgroundColor: '#06602A', borderWidth: 1, borderColor: 'rgba(255,212,90,0.45)', alignItems: 'center', justifyContent: 'center' },
  payTimes: { flex: 1, color: INK, fontWeight: '900', fontSize: 14, textAlign: 'right' },
  payValue: { minWidth: 78, color: GOLD, fontWeight: '900', fontSize: 13.5, textAlign: 'right' },
  what: { flex: 1, color: INK, fontWeight: '700', fontSize: 12, lineHeight: 17 },
  chance: { color: GOLD, fontWeight: '900', fontSize: 12.5 },
  chances: { flexDirection: 'row', gap: 10, paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' },
  chanceReel: { width: 48, color: INK, fontWeight: '800', fontSize: 12.5, lineHeight: 19 },
  chanceList: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', columnGap: 14 },
  chanceText: { color: 'rgba(255,243,220,0.88)', fontWeight: '700', fontSize: 12.5, lineHeight: 19 },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,212,90,0.15)' },
  histMain: { color: INK, fontWeight: '800', fontSize: 13 },
  histSub: { color: 'rgba(255,243,220,0.5)', fontSize: 11, marginTop: 2 },
  histPay: { fontWeight: '900', fontSize: 14 },
});
