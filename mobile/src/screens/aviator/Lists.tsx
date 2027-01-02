import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from 'react-native';
import { AviatorPublicBet, AviatorTopBet, AviatorTopPeriod, AviatorTopRound, fetchAviatorRoundBets, fetchAviatorTopBets, fetchAviatorTopRounds } from '../../api/backend';
import { Text } from '../../components/AppText';
import { AVATARS } from '../../data/avatars';
import { withTapSound } from '../../sound/ui';
import { DARK, DIM, PANEL, TEXT, colorOf, dayOf, fmtX, money, timeOf } from './art';
import { Tabs } from './BetPanel';

/*
 * "All Bets / Previous / Top": only bets of real players, with their names hidden by the server (backend: maskPlayerName). The server does
 * not know which face a player has chosen, so others get one of the faces by their name; it stays the same one.
 */
type ListTab = 'all' | 'previous' | 'top';
type TopSort = 'x' | 'win' | 'rounds';
const TABS: { key: ListTab; label: string }[] = [
  { key: 'all', label: 'All Bets' },
  { key: 'previous', label: 'Previous' },
  { key: 'top', label: 'Top' },
];
const SORTS: { key: TopSort; label: string }[] = [
  { key: 'x', label: 'X' },
  { key: 'win', label: 'Win' },
  { key: 'rounds', label: 'Rounds' },
];
const PERIODS: { key: AviatorTopPeriod; label: string }[] = [
  { key: 'day', label: 'Day' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
];

const faceOf = (name: string) => AVATARS[[...name].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) >>> 0, 7) % AVATARS.length];
export type Me = { avatarId: number; bets: string[] };

const Face = memo(function Face({ src, size }: { src: number; size: number }) {
  return <Image source={src} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#2A2C33' }} resizeMode="cover" fadeDuration={0} />;
});

/** One player's line; the cashed-out ones are green. */
const BetRow = memo(
  function BetRow({ bet, mine, avatarId }: { bet: AviatorPublicBet; mine: boolean; avatarId: number }) {
    const won = bet.status === 'WON';
    return (
      <View style={[styles.row, won && styles.rowWon, mine && styles.rowMine]}>
        <View style={styles.player}>
          <Face src={mine ? AVATARS[avatarId - 1] : faceOf(bet.player)} size={27} />
          <Text style={[styles.name, mine && styles.nameMine]} numberOfLines={1}>
            {mine ? 'You' : bet.player}
          </Text>
        </View>
        <Text style={[styles.cell, styles.cBet]} numberOfLines={1}>
          {money(bet.amount)}
        </Text>
        <Text style={[styles.cell, styles.cX, { color: colorOf(Number(bet.cashoutMultiplier)) }]} numberOfLines={1}>
          {bet.cashoutMultiplier ? fmtX(bet.cashoutMultiplier) : ''}
        </Text>
        <Text style={[styles.cell, styles.cWin]} numberOfLines={1}>
          {won ? money(bet.payout) : ''}
        </Text>
      </View>
    );
  },
  (a, b) => a.bet.id === b.bet.id && a.bet.status === b.bet.status && a.mine === b.mine && a.avatarId === b.avatarId,
);

const Columns = () => (
  <View style={styles.columns}>
    <Text style={[styles.column, { flex: 1 }]}>Player</Text>
    <Text style={[styles.column, styles.cBet]}>Bet ₹</Text>
    <Text style={[styles.column, styles.cX]}>X</Text>
    <Text style={[styles.column, styles.cWin]}>Win ₹</Text>
  </View>
);

/** The bets on a round, asked for again every few seconds while `live`. */
function useRoundBets(periodNumber: string | null, live: boolean, phase: string | null) {
  const [got, setGot] = useState<{ period: string; bets: AviatorPublicBet[] } | null>(null);
  useEffect(() => {
    if (!periodNumber) return;
    let on = true;
    const load = () =>
      fetchAviatorRoundBets(periodNumber)
        .then((bets) => on && setGot({ period: periodNumber, bets }))
        .catch(() => {}); // a hiccup in the network: the list stays as it was
    load();
    const id = live ? setInterval(load, 3000) : null;
    return () => {
      on = false;
      if (id) clearInterval(id);
    };
  }, [live, periodNumber, phase]);
  return got && got.period === periodNumber ? got.bets : null;
}

function Empty({ text, loading }: { text: string; loading?: boolean }) {
  return <View style={styles.empty}>{loading ? <ActivityIndicator color="#6B6E7A" /> : <Text style={styles.emptyText}>{text}</Text>}</View>;
}

const AllBets = memo(function AllBets({ periodNumber, phase, me }: { periodNumber: string | null; phase: string | null; me: Me }) {
  const bets = useRoundBets(periodNumber, true, phase);
  // The player's own bets stand on top; the others as the server gives them, the biggest first.
  const list = useMemo(() => [...(bets ?? [])].sort((a, b) => Number(me.bets.includes(b.id)) - Number(me.bets.includes(a.id))), [bets, me.bets]);
  const won = list.filter((b) => b.status === 'WON');
  const total = won.reduce((sum, b) => sum + Number(b.payout), 0);
  return (
    <>
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <View style={styles.faces}>
            {list.slice(0, 3).map((b, i) => (
              <View key={b.id} style={[styles.face, { marginLeft: i ? -9 : 0, zIndex: 3 - i }]}>
                <Face src={me.bets.includes(b.id) ? AVATARS[me.avatarId - 1] : faceOf(b.player)} size={22} />
              </View>
            ))}
            {!list.length && <MaterialCommunityIcons name="account-group" size={22} color="#565965" />}
          </View>
          <Text style={styles.total} numberOfLines={1}>
            {money(total)}
          </Text>
        </View>
        <View style={styles.cardTop}>
          <Text style={styles.count}>
            <Text style={styles.countOn}>
              {won.length}/{list.length}
            </Text>{' '}
            Bets
          </Text>
          <Text style={styles.count}>Total win ₹</Text>
        </View>
        <View style={styles.meter}>
          <View style={[styles.meterOn, { width: `${list.length ? Math.max(won.length ? 4 : 0, (won.length / list.length) * 100) : 0}%` }]} />
        </View>
      </View>
      <Columns />
      {list.map((b) => (
        <BetRow key={b.id} bet={b} mine={me.bets.includes(b.id)} avatarId={me.avatarId} />
      ))}
      {!list.length && <Empty text="No bets in this round yet. Be the first!" loading={bets === null && periodNumber !== null} />}
    </>
  );
});

const Previous = memo(function Previous({ round, me, onRound }: { round: { periodNumber: string; x: number } | null; me: Me; onRound: (periodNumber: string) => void }) {
  const bets = useRoundBets(round?.periodNumber ?? null, false, null);
  const list = useMemo(() => [...(bets ?? [])].sort((a, b) => Number(b.payout) - Number(a.payout) || Number(b.amount) - Number(a.amount)), [bets]);
  return (
    <>
      <Pressable onPress={withTapSound(() => round && onRound(round.periodNumber))} style={[styles.card, styles.result]}>
        <Text style={styles.resultLabel}>Round Result</Text>
        <Text style={[styles.resultX, { color: colorOf(round?.x ?? 1) }]}>{round ? fmtX(round.x) : '—'}</Text>
      </Pressable>
      <Columns />
      {list.map((b) => (
        <BetRow key={b.id} bet={b} mine={me.bets.includes(b.id)} avatarId={me.avatarId} />
      ))}
      {!list.length && <Empty text="Nobody had a bet in that round." loading={bets === null && round !== null} />}
    </>
  );
});

const Shield = ({ onPress }: { onPress: () => void }) => (
  <Pressable onPress={withTapSound(onPress)} hitSlop={8} style={styles.shield} accessibilityRole="button" accessibilityLabel="Provably fair">
    <MaterialCommunityIcons name="shield-check-outline" size={16} color="#A9ACB8" />
  </Pressable>
);

const TopCard = memo(function TopCard({ bet, onRound }: { bet: AviatorTopBet; onRound: (periodNumber: string) => void }) {
  const line = (label: string, value: string, color?: string) => (
    <View style={styles.line}>
      <Text style={styles.lineLabel}>{label}</Text>
      <Text style={[styles.lineValue, color ? { color } : null]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
  const x = Number(bet.cashoutMultiplier);
  const max = bet.round?.crashMultiplier;
  return (
    <View style={styles.top}>
      <View style={styles.topHead}>
        <Face src={faceOf(bet.player)} size={32} />
        <View style={styles.topWho}>
          <Text style={styles.name}>{bet.player}</Text>
          <Text style={styles.date}>{dayOf(bet.createdAt)}</Text>
        </View>
        {bet.round && <Shield onPress={() => onRound(bet.round!.periodNumber)} />}
      </View>
      <View style={styles.topBody}>
        <View style={styles.topHalf}>
          {line('Bet ₹', money(bet.amount))}
          {line('Win ₹', money(bet.payout))}
        </View>
        <View style={styles.topHalf}>
          {line('Result', fmtX(x), colorOf(x))}
          {line('Round Max.', max ? fmtX(max) : '—', max ? colorOf(Number(max)) : undefined)}
        </View>
      </View>
    </View>
  );
});

const RoundCard = memo(function RoundCard({ round, place, onRound }: { round: AviatorTopRound; place: number; onRound: (periodNumber: string) => void }) {
  const x = Number(round.crashMultiplier);
  return (
    <View style={[styles.top, styles.roundCard]}>
      <Text style={styles.place}>{place}</Text>
      <View style={styles.topWho}>
        <Text style={[styles.roundX, { color: colorOf(x) }]}>{fmtX(x)}</Text>
        <Text style={styles.date}>
          {dayOf(round.bettingStartTime)} · {timeOf(round.bettingStartTime)}
        </Text>
      </View>
      <Shield onPress={() => onRound(round.periodNumber)} />
    </View>
  );
});

const Top = memo(function Top({ width, onRound }: { width: number; onRound: (periodNumber: string) => void }) {
  const [sort, setSort] = useState<TopSort>('x');
  const [period, setPeriod] = useState<AviatorTopPeriod>('day');
  const [got, setGot] = useState<{ key: string; bets: AviatorTopBet[]; rounds: AviatorTopRound[] } | null>(null);
  const key = `${sort}:${period}`;
  useEffect(() => {
    let on = true;
    const load = () =>
      (sort === 'rounds' ? fetchAviatorTopRounds(period).then((rounds) => ({ key, bets: [], rounds })) : fetchAviatorTopBets(sort, period).then((bets) => ({ key, bets, rounds: [] })))
        .then((next) => on && setGot(next))
        .catch(() => {});
    load();
    const id = setInterval(load, 30000);
    return () => {
      on = false;
      clearInterval(id);
    };
  }, [key, period, sort]);
  const now = got?.key === key ? got : null;
  return (
    <>
      <View style={styles.pickers}>
        <Tabs items={SORTS} value={sort} onChange={setSort} width={width} height={32} />
        <Tabs items={PERIODS} value={period} onChange={setPeriod} width={width} height={32} />
      </View>
      {now?.bets.map((b) => (
        <TopCard key={b.id} bet={b} onRound={onRound} />
      ))}
      {now?.rounds.map((r, i) => (
        <RoundCard key={r.periodNumber} round={r} place={i + 1} onRound={onRound} />
      ))}
      {!now?.bets.length && !now?.rounds.length && <Empty text={sort === 'rounds' ? 'No rounds in this time.' : 'No wins in this time yet.'} loading={now === null} />}
    </>
  );
});

export const Lists = memo(function Lists({
  width,
  periodNumber,
  phase,
  previous,
  me,
  minHeight,
  onRound,
}: {
  width: number;
  periodNumber: string | null;
  phase: string | null;
  previous: { periodNumber: string; x: number } | null;
  me: Me;
  minHeight: number;
  onRound: (periodNumber: string) => void;
}) {
  const [tab, setTab] = useState<ListTab>('all');
  const change = useCallback((t: ListTab) => setTab(t), []);
  return (
    <View style={[styles.panel, { width, minHeight }]} testID="aviator-lists">
      <View style={styles.tabsWrap}>
        <Tabs items={TABS} value={tab} onChange={change} width={Math.min(width - 24, 380)} height={32} />
      </View>
      {tab === 'all' && <AllBets periodNumber={periodNumber} phase={phase} me={me} />}
      {tab === 'previous' && <Previous round={previous} me={me} onRound={onRound} />}
      {tab === 'top' && <Top width={width - 18} onRound={onRound} />}
    </View>
  );
});

const styles = StyleSheet.create({
  panel: { marginTop: 7, borderRadius: 16, borderWidth: 1, borderColor: '#2D2F37', backgroundColor: PANEL, paddingHorizontal: 8, paddingTop: 8, paddingBottom: 12 },
  tabsWrap: { alignItems: 'center', marginBottom: 8 },
  card: { borderRadius: 13, backgroundColor: DARK, borderWidth: 1, borderColor: '#24262D', paddingHorizontal: 12, paddingVertical: 9 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  faces: { flexDirection: 'row', height: 26, alignItems: 'center' },
  face: { borderWidth: 1.5, borderColor: '#3FC93A', borderRadius: 14 },
  total: { color: TEXT, fontSize: 17, fontWeight: '800' },
  count: { color: DIM, fontSize: 11.5, fontWeight: '600', marginTop: 2 },
  countOn: { color: '#D5D7DE', fontWeight: '700' },
  meter: { height: 5, borderRadius: 3, backgroundColor: '#2A2C33', marginTop: 8, overflow: 'hidden' },
  meterOn: { height: 5, borderRadius: 3, backgroundColor: '#3FC93A' },
  result: { alignItems: 'center', paddingVertical: 12 },
  resultLabel: { color: '#B4B6BF', fontSize: 12, fontWeight: '600' },
  resultX: { fontSize: 25, lineHeight: 32, fontWeight: '800', marginTop: 2 },

  columns: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, marginTop: 10, marginBottom: 5 },
  column: { color: DIM, fontSize: 11.5, fontWeight: '600' },
  cBet: { width: '24%', textAlign: 'right' },
  cX: { width: '19%', textAlign: 'center', fontWeight: '800' },
  cWin: { width: '25%', textAlign: 'right' },
  row: {
    height: 33,
    borderRadius: 17,
    backgroundColor: DARK,
    borderWidth: 1,
    borderColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 3,
    paddingRight: 10,
    marginBottom: 4,
  },
  rowWon: { backgroundColor: '#16310F', borderColor: '#25501A' },
  rowMine: { borderColor: '#C8912C' },
  player: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 7 },
  name: { color: '#A9ACB8', fontSize: 13, fontWeight: '600', flexShrink: 1 },
  nameMine: { color: '#F5B942', fontWeight: '800' },
  cell: { color: '#DADCE3', fontSize: 12.5, fontWeight: '600' },
  empty: { height: 92, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: DIM, fontSize: 12.5, fontWeight: '600' },

  pickers: { gap: 6, marginBottom: 8, alignItems: 'center' },
  top: { borderRadius: 13, backgroundColor: DARK, borderWidth: 1, borderColor: '#24262D', padding: 9, marginBottom: 6 },
  topHead: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  topWho: { flex: 1 },
  date: { color: DIM, fontSize: 11, fontWeight: '600', marginTop: 1 },
  shield: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#26282F', alignItems: 'center', justifyContent: 'center' },
  topBody: { flexDirection: 'row', gap: 18, marginTop: 7 },
  topHalf: { flex: 1, gap: 3 },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  lineLabel: { color: DIM, fontSize: 11.5, fontWeight: '600' },
  lineValue: { color: '#E2E4EA', fontSize: 12.5, fontWeight: '700', flexShrink: 1 },
  roundCard: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  place: { width: 26, textAlign: 'center', color: '#6F727E', fontSize: 14, fontWeight: '800' },
  roundX: { fontSize: 17, fontWeight: '800' },
});
