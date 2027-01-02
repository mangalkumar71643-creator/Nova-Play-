import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { type AviatorConfig, type AviatorHistoryEntry, type AviatorMyBet, type AviatorRoundInfo, fetchAviatorHistory, fetchAviatorMyBets, fetchAviatorRoundInfo } from '../../api/backend';
import { Text } from '../../components/AppText';
import { AVATARS } from '../../data/avatars';
import { setSoundEnabled, useSoundEnabled } from '../../sound/engine';
import { withPopupSound, withTapSound } from '../../sound/ui';
import { winLimit } from '../../utils/limits';
import { sha256 } from '../../utils/sha256';
import { DARK, DIM, GOLD, PANEL, TEXT, colorOf, dayOf, fmtX, money, timeOf } from './art';
import { Switch } from './BetPanel';

/** The windows of the game; they open one on top of the other and the arrow leads back. */
export type Sheet = { kind: 'menu' | 'bets' | 'how' | 'limits' | 'fair' | 'history' } | { kind: 'round'; periodNumber: string };
type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];
const TITLES: Record<Sheet['kind'], string> = { menu: 'Menu', bets: 'My Bet History', how: 'How to Play', limits: 'Game Limits', fair: 'Provably Fair', history: 'Round History', round: 'Round' };
const FULL_HISTORY = 40;

/** What `load` brings; null while it is on its way, 'failed' when it did not come. */
function useLoaded<T>(load: () => Promise<T>, key: string): T | null | 'failed' {
  const [got, setGot] = useState<{ key: string; value: T | 'failed' } | null>(null);
  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => {
    let on = true;
    loadRef
      .current()
      .then((value) => on && setGot({ key, value }))
      .catch(() => on && setGot({ key, value: 'failed' }));
    return () => {
      on = false;
    };
  }, [key]);
  return got?.key === key ? got.value : null;
}

const Wait = ({ failed }: { failed: boolean }) => (
  <View style={styles.wait}>{failed ? <Text style={styles.dim}>Could not load. Please check your internet.</Text> : <ActivityIndicator color={GOLD} />}</View>
);

function Menu({ avatarId, name, onOpen }: { avatarId: number; name: string; onOpen: (s: Sheet) => void }) {
  const sound = useSoundEnabled();
  const row = (icon: IconName, text: string, kind: 'bets' | 'history' | 'how' | 'limits' | 'fair') => (
    <Pressable onPress={withTapSound(() => onOpen({ kind }))} style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={text}>
      <MaterialCommunityIcons name={icon} size={21} color="#B9BCC8" />
      <Text style={styles.menuText}>{text}</Text>
      <MaterialCommunityIcons name="chevron-right" size={21} color="#6F727E" />
    </Pressable>
  );
  return (
    <View style={styles.menu}>
      <View style={styles.who}>
        <Image source={AVATARS[avatarId - 1]} style={styles.face} resizeMode="cover" />
        <Text style={styles.whoName}>{name}</Text>
      </View>
      <View style={styles.menuRow}>
        <MaterialCommunityIcons name={sound ? 'volume-high' : 'volume-off'} size={21} color="#B9BCC8" />
        <Text style={styles.menuText}>Sound</Text>
        <Switch value={sound} onChange={setSoundEnabled} label="Sound" />
      </View>
      {row('history', 'My Bet History', 'bets')}
      {row('chart-timeline-variant', 'Round History', 'history')}
      {row('help-circle-outline', 'How to Play', 'how')}
      {row('tune-variant', 'Game Limits', 'limits')}
      {row('shield-check-outline', 'Provably Fair', 'fair')}
    </View>
  );
}

function MyBets({ onOpen }: { onOpen: (s: Sheet) => void }) {
  const bets = useLoaded<AviatorMyBet[]>(fetchAviatorMyBets, 'bets');
  if (bets === null || bets === 'failed') return <Wait failed={bets === 'failed'} />;
  if (!bets.length) return <Text style={[styles.dim, styles.none]}>No bets yet.</Text>;
  return (
    <View style={styles.pad}>
      <View style={styles.columns}>
        <Text style={[styles.column, { flex: 1 }]}>Time</Text>
        <Text style={[styles.column, styles.c1]}>Bet ₹</Text>
        <Text style={[styles.column, styles.c2]}>X</Text>
        <Text style={[styles.column, styles.c1]}>Win ₹</Text>
      </View>
      {bets.map((b) => {
        const won = b.status === 'WON';
        return (
          <Pressable key={b.id} onPress={withTapSound(() => onOpen({ kind: 'round', periodNumber: b.round.periodNumber }))} style={[styles.bet, won && styles.betWon]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.time}>{timeOf(b.createdAt)}</Text>
              <Text style={styles.day}>{dayOf(b.createdAt)}</Text>
            </View>
            <Text style={[styles.cell, styles.c1]} numberOfLines={1}>
              {money(b.amount)}
            </Text>
            <Text style={[styles.cell, styles.c2, { color: b.cashoutMultiplier ? colorOf(Number(b.cashoutMultiplier)) : '#6F727E' }]} numberOfLines={1}>
              {b.cashoutMultiplier ? fmtX(b.cashoutMultiplier) : b.status === 'PENDING' ? '…' : '—'}
            </Text>
            <Text style={[styles.cell, styles.c1, won && { color: '#7BE07A', fontWeight: '800' }]} numberOfLines={1}>
              {won ? money(b.payout) : b.status === 'PENDING' ? 'flying' : '0.00'}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Rounds({ onOpen }: { onOpen: (s: Sheet) => void }) {
  const rounds = useLoaded<AviatorHistoryEntry[]>(() => fetchAviatorHistory(FULL_HISTORY), 'rounds');
  if (rounds === null || rounds === 'failed') return <Wait failed={rounds === 'failed'} />;
  return (
    <View style={styles.pills}>
      {rounds.map((r) => {
        const x = Number(r.crashMultiplier);
        return (
          <Pressable
            key={r.periodNumber}
            onPress={withTapSound(() => onOpen({ kind: 'round', periodNumber: r.periodNumber }))}
            style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
            accessibilityLabel={`Round ${r.periodNumber} ${fmtX(x)}`}
          >
            <Text style={[styles.pillText, { color: colorOf(x) }]}>{fmtX(x)}</Text>
          </Pressable>
        );
      })}
      {!rounds.length && <Text style={styles.dim}>No rounds yet.</Text>}
    </View>
  );
}

const Step = ({ n, title, text }: { n: number; title: string; text: string }) => (
  <View style={styles.step}>
    <LinearGradient colors={['#F0142F', '#9C0016']} style={styles.stepNo}>
      <Text style={styles.stepNoText}>{n}</Text>
    </LinearGradient>
    <View style={{ flex: 1 }}>
      <Text style={styles.stepTitle}>{title}</Text>
      <Text style={styles.line}>{text}</Text>
    </View>
  </View>
);

function How({ config }: { config: AviatorConfig | null }) {
  return (
    <View style={styles.pad}>
      <Step
        n={1}
        title="Bet"
        text={`Choose the amount and tap Bet before the plane takes off${config ? ` (you have ${config.bettingDurationSeconds} seconds)` : ''}. You can have two bets in one round.`}
      />
      <Step n={2} title="Watch" text="The plane takes off and the multiplier grows from 1.00x. Your win grows with it." />
      <Step n={3} title="Cash Out" text="Tap Cash Out before the plane flies away. You win your bet × the multiplier at that moment. If the plane flies away first, the bet is lost." />
      <Text style={styles.head}>Auto</Text>
      <Text style={styles.line}>
        Auto bet places the same bet in every new round. Auto Cash Out takes your win by itself as soon as the multiplier reaches your number. Each one has its own switch.
      </Text>
      <Text style={styles.head}>Good to know</Text>
      <Text style={styles.line}>
        A bet tapped while the plane is flying waits for the next round; until then you can cancel it. The plane can also fly away at once, at 1.00x. If your internet stops, the bet stays in the
        round: an Auto Cash Out still works, as it is done by the server.
      </Text>
    </View>
  );
}

const Limit = ({ label, value }: { label: string; value: string }) => (
  <View style={styles.limit}>
    <Text style={styles.limitLabel}>{label}</Text>
    <Text style={styles.limitValue}>{value}</Text>
  </View>
);

function Limits({ config, min }: { config: AviatorConfig | null; min: number }) {
  if (!config) return <Wait failed={false} />;
  return (
    <View style={styles.pad}>
      <Limit label="Minimum bet" value={`₹${money(min)}`} />
      <Limit label="Maximum bet" value={`₹${money(config.maxStake)}`} />
      <Limit label="Maximum win for one bet" value={winLimit(config.maxPayout)} />
      <Limit label="Bets in one round" value="2" />
      <Limit label="Return to player" value={`${(100 - config.houseEdgePercent).toFixed(config.houseEdgePercent % 1 ? 2 : 0)}%`} />
    </View>
  );
}

function Fair({ hash, last, onOpen }: { hash: string | null; last: string | null; onOpen: (s: Sheet) => void }) {
  return (
    <View style={styles.pad}>
      <Text style={styles.line}>
        Before a round starts, the server draws a secret seed for it. The result of the round is worked out from this seed. You can already see the seed’s fingerprint (its SHA-256 hash):
      </Text>
      <Code label="Hash of the round now" value={hash ?? '…'} />
      <Text style={styles.line}>
        When the plane has flown away, the seed itself is shown. Your phone works out the fingerprint again. If both are the same, the seed was not changed after the round began.
      </Text>
      {last !== null && (
        <Pressable onPress={withTapSound(() => onOpen({ kind: 'round', periodNumber: last }))} style={({ pressed }) => [styles.check, pressed && styles.pressed]} accessibilityRole="button">
          <MaterialCommunityIcons name="shield-check" size={19} color="#FFFFFF" />
          <Text style={styles.checkText}>Check the last round</Text>
        </Pressable>
      )}
    </View>
  );
}

const Code = ({ label, value }: { label: string; value: string }) => (
  <View style={styles.code}>
    <Text style={styles.codeLabel}>{label}</Text>
    <Text style={styles.codeText} selectable>
      {value}
    </Text>
  </View>
);

function Round({ periodNumber }: { periodNumber: string }) {
  const info = useLoaded<AviatorRoundInfo>(() => fetchAviatorRoundInfo(periodNumber), periodNumber);
  const seed = info && info !== 'failed' ? info.serverSeed : null;
  const same = useMemo(() => (seed && info && info !== 'failed' ? sha256(seed) === info.serverSeedHash : null), [info, seed]);
  if (info === null || info === 'failed') return <Wait failed={info === 'failed'} />;
  const x = info.crashMultiplier === null ? null : Number(info.crashMultiplier);
  return (
    <View style={styles.pad}>
      <View style={styles.result}>
        <Text style={styles.dim}>
          {dayOf(info.bettingStartTime)} · {timeOf(info.bettingStartTime)} · {info.periodNumber}
        </Text>
        <Text style={[styles.resultX, { color: x === null ? TEXT : colorOf(x) }]}>{x === null ? 'Still flying' : fmtX(x)}</Text>
      </View>
      <Code label="Hash shown before the round" value={info.serverSeedHash} />
      <Code label="Secret seed" value={info.serverSeed ?? 'Shown when the plane has flown away'} />
      {same !== null && (
        <View style={[styles.verdict, !same && styles.verdictBad]}>
          <MaterialCommunityIcons name={same ? 'check-decagram' : 'alert'} size={22} color={same ? '#7BE07A' : '#FF8A8A'} />
          <Text style={styles.verdictText}>{same ? 'Checked on your phone: the seed fits the hash.' : 'The seed does not fit the hash. Please tell Customer Service.'}</Text>
        </View>
      )}
    </View>
  );
}

export const Sheets = memo(function Sheets({
  stack,
  onStack,
  config,
  min,
  avatarId,
  name,
  hash,
  lastRound,
}: {
  stack: Sheet[];
  onStack: (next: Sheet[]) => void;
  config: AviatorConfig | null;
  min: number;
  avatarId: number;
  name: string;
  hash: string | null;
  lastRound: string | null;
}) {
  const { width: W, height: H } = useWindowDimensions();
  // While the window fades out it keeps showing what it showed.
  const kept = useRef<Sheet>({ kind: 'menu' });
  const open = stack.length > 0;
  if (open) kept.current = stack[stack.length - 1];
  const s = kept.current;
  const close = () => onStack([]);
  const back = () => onStack(stack.slice(0, -1));
  const go = (next: Sheet) => onStack([...stack, next]);
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={stack.length > 1 ? back : close} statusBarTranslucent navigationBarTranslucent>
      <Pressable style={styles.scrim} onPress={close}>
        <Pressable style={[styles.sheet, { width: Math.min(W - 24, 420), maxHeight: H * 0.82 }]} onPress={() => {}}>
          <LinearGradient colors={['#2A2C34', PANEL]} style={styles.sheetHead}>
            {stack.length > 1 ? (
              <Pressable onPress={withPopupSound(back)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back">
                <MaterialCommunityIcons name="arrow-left" size={23} color={TEXT} />
              </Pressable>
            ) : null}
            <Text style={styles.sheetTitle}>{TITLES[s.kind]}</Text>
            <Pressable onPress={withPopupSound(close)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close">
              <MaterialCommunityIcons name="close" size={23} color={TEXT} />
            </Pressable>
          </LinearGradient>
          <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false} style={styles.scroll}>
            {s.kind === 'menu' && <Menu avatarId={avatarId} name={name} onOpen={go} />}
            {s.kind === 'bets' && <MyBets onOpen={go} />}
            {s.kind === 'history' && <Rounds onOpen={go} />}
            {s.kind === 'how' && <How config={config} />}
            {s.kind === 'limits' && <Limits config={config} min={min} />}
            {s.kind === 'fair' && <Fair hash={hash} last={lastRound} onOpen={go} />}
            {s.kind === 'round' && <Round periodNumber={s.periodNumber} />}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
});

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.72)', alignItems: 'center', justifyContent: 'center' },
  sheet: { borderRadius: 18, borderWidth: 1, borderColor: '#3A3D48', backgroundColor: PANEL, overflow: 'hidden' },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 48, paddingHorizontal: 15, borderBottomWidth: 1, borderBottomColor: '#33353F' },
  sheetTitle: { flex: 1, color: TEXT, fontSize: 15.5, fontWeight: '800' },
  scroll: { flexGrow: 0 },
  pressed: { opacity: 0.6 },
  pad: { padding: 14 },
  wait: { height: 130, alignItems: 'center', justifyContent: 'center' },
  dim: { color: DIM, fontSize: 12, fontWeight: '600' },
  none: { textAlign: 'center', paddingVertical: 44 },

  menu: { padding: 12, gap: 7 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 4, paddingBottom: 6 },
  face: { width: 42, height: 42, borderRadius: 21, borderWidth: 1.5, borderColor: GOLD },
  whoName: { color: TEXT, fontSize: 15, fontWeight: '800' },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 47, borderRadius: 13, backgroundColor: DARK, paddingHorizontal: 13 },
  menuText: { flex: 1, color: '#E2E4EA', fontSize: 14, fontWeight: '700' },

  columns: { flexDirection: 'row', paddingHorizontal: 10, marginBottom: 5 },
  column: { color: DIM, fontSize: 11.5, fontWeight: '600' },
  c1: { width: '27%', textAlign: 'right' },
  c2: { width: '22%', textAlign: 'center', fontWeight: '800' },
  bet: { flexDirection: 'row', alignItems: 'center', minHeight: 40, borderRadius: 12, backgroundColor: DARK, paddingHorizontal: 10, marginBottom: 5, borderWidth: 1, borderColor: 'transparent' },
  betWon: { backgroundColor: '#16310F', borderColor: '#25501A' },
  time: { color: '#DADCE3', fontSize: 12.5, fontWeight: '700' },
  day: { color: DIM, fontSize: 10.5, fontWeight: '600' },
  cell: { color: '#DADCE3', fontSize: 12.5, fontWeight: '600' },

  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, padding: 14, justifyContent: 'center' },
  pill: { height: 29, borderRadius: 15, backgroundColor: DARK, paddingHorizontal: 11, alignItems: 'center', justifyContent: 'center' },
  pillText: { fontSize: 13, fontWeight: '800' },

  step: { flexDirection: 'row', gap: 11, marginBottom: 12 },
  stepNo: { width: 27, height: 27, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  stepNoText: { color: TEXT, fontSize: 14, fontWeight: '900' },
  stepTitle: { color: TEXT, fontSize: 14, fontWeight: '800', marginBottom: 2 },
  head: { color: GOLD, fontSize: 13, fontWeight: '800', marginTop: 4, marginBottom: 3 },
  line: { color: '#C3C6D0', fontSize: 12.5, lineHeight: 18.5, fontWeight: '600', marginBottom: 8 },

  limit: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 42, borderRadius: 12, backgroundColor: DARK, paddingHorizontal: 13, marginBottom: 6 },
  limitLabel: { color: '#B4B6BF', fontSize: 12.5, fontWeight: '600' },
  limitValue: { color: TEXT, fontSize: 13.5, fontWeight: '800' },

  code: { borderRadius: 12, backgroundColor: DARK, padding: 11, marginBottom: 10 },
  codeLabel: { color: DIM, fontSize: 11, fontWeight: '700', marginBottom: 4 },
  codeText: { color: '#DADCE3', fontSize: 11.5, lineHeight: 16.5, fontWeight: '600' },
  check: { height: 44, borderRadius: 13, backgroundColor: '#2B7A24', flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  checkText: { color: TEXT, fontSize: 14, fontWeight: '800' },
  result: { alignItems: 'center', paddingBottom: 12 },
  resultX: { fontSize: 30, lineHeight: 38, fontWeight: '900', marginTop: 3 },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, backgroundColor: '#16310F', borderWidth: 1, borderColor: '#2F6A22', padding: 12 },
  verdictBad: { backgroundColor: '#3A1216', borderColor: '#8E3A44' },
  verdictText: { flex: 1, color: '#E6F7E4', fontSize: 12.5, lineHeight: 17, fontWeight: '700' },
});
