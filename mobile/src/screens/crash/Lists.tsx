import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from '../../components/AppText';
import { AVATARS } from '../../data/avatars';
import { dayOf, fitSize, sum, timeOf, times } from '../../premium/fmt';
import { Tabs, type Theme } from '../../premium/ui';
import type { CrashApi } from './api';
import { colorOf } from './parts';
import type { MyBet, PublicBet } from './types';

/*
 * "All bets / My bets": only bets of real players, with their names hidden by the server. The server does not know which face a player
 * has chosen, so others get one of the faces by their name; it stays the same one.
 */
type Tab = 'all' | 'mine';
const TABS = [
  { key: 'all', label: 'All bets' },
  { key: 'mine', label: 'My bets' },
] as const;
const faceOf = (name: string) => AVATARS[[...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % AVATARS.length];
export type Me = { avatarId: number; bets: string[] };

const Face = memo(function Face({ src, size }: { src: number; size: number }) {
  return <Image source={src} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#2A2C33' }} resizeMode="cover" fadeDuration={0} />;
});

const Columns = ({ theme, first }: { theme: Theme; first: string }) => (
  <View style={styles.columns}>
    <Text style={[styles.column, { flex: 1, color: theme.dim }]}>{first}</Text>
    <Text style={[styles.column, styles.cBet, { color: theme.dim }]}>Bet ₹</Text>
    <Text style={[styles.column, styles.cX, { color: theme.dim }]}>X</Text>
    <Text style={[styles.column, styles.cWin, { color: theme.dim }]}>Win ₹</Text>
  </View>
);

/** A sum as large as its column allows: on a small phone a long one is written smaller, never cut. */
function useCell() {
  const { width } = useWindowDimensions();
  const room = Math.min(width, 560) - 58;
  return (text: string, share: number) => ({ fontSize: fitSize(text, room * share - 3, 12.5) });
}

/** One player's line; the cashed-out ones are green. */
const BetRow = memo(
  function BetRow({ bet, mine, avatarId, theme }: { bet: PublicBet; mine: boolean; avatarId: number; theme: Theme }) {
    const won = bet.status === 'WON';
    const size = useCell();
    return (
      <View style={[styles.row, { backgroundColor: theme.well }, won && styles.won, mine && { borderColor: theme.accent }]}>
        <View style={styles.player}>
          <Face src={mine ? AVATARS[avatarId - 1] : faceOf(bet.player)} size={27} />
          <Text style={[styles.name, mine && { color: theme.accent, fontWeight: '800' }]} numberOfLines={1}>
            {mine ? 'You' : bet.player}
          </Text>
        </View>
        <Text style={[styles.cell, styles.cBet, size(sum(bet.amount), 0.22)]} numberOfLines={1}>
          {sum(bet.amount)}
        </Text>
        <Text style={[styles.cell, styles.cX, { color: colorOf(Number(bet.cashoutMultiplier)) }, size(times(bet.cashoutMultiplier ?? 1), 0.2)]} numberOfLines={1}>
          {bet.cashoutMultiplier ? times(bet.cashoutMultiplier) : ''}
        </Text>
        <Text style={[styles.cell, styles.cWin, size(sum(bet.payout), 0.23)]} numberOfLines={1}>
          {Number(bet.payout) > 0 ? sum(bet.payout) : ''}
        </Text>
      </View>
    );
  },
  (a, b) => a.bet.id === b.bet.id && a.bet.status === b.bet.status && a.bet.payout === b.bet.payout && a.mine === b.mine && a.avatarId === b.avatarId && a.theme === b.theme,
);

const Empty = ({ text, loading, theme }: { text: string; loading?: boolean; theme: Theme }) => (
  <View style={styles.empty}>{loading ? <ActivityIndicator color={theme.dim} /> : <Text style={[styles.emptyText, { color: theme.dim }]}>{text}</Text>}</View>
);

/** The bets on the round, asked for again every few seconds. */
const AllBets = memo(function AllBets({ api, periodNumber, phase, me, theme, fly }: { api: CrashApi; periodNumber: string | null; phase: string | null; me: Me; theme: Theme; fly: string }) {
  const [got, setGot] = useState<{ period: string; bets: PublicBet[] } | null>(null);
  useEffect(() => {
    if (!periodNumber) return;
    let on = true;
    const load = () =>
      api
        .roundBets(periodNumber)
        .then((bets) => on && setGot({ period: periodNumber, bets }))
        .catch(() => {}); // a hiccup in the network: the list stays as it was
    load();
    const id = setInterval(load, 3000);
    return () => {
      on = false;
      clearInterval(id);
    };
  }, [api, periodNumber, phase]);
  const bets = got && got.period === periodNumber ? got.bets : null;
  // The player's own bets stand on top; the others as the server gives them, the biggest first.
  const list = useMemo(() => [...(bets ?? [])].sort((a, b) => Number(me.bets.includes(b.id)) - Number(me.bets.includes(a.id))), [bets, me.bets]);
  const won = list.filter((b) => b.status === 'WON');
  const total = list.reduce((n, b) => n + Number(b.payout), 0);
  return (
    <>
      <View style={[styles.card, { backgroundColor: theme.well, borderColor: theme.panelEdge }]}>
        <View style={styles.cardTop}>
          <View style={styles.faces}>
            {list.slice(0, 3).map((b, i) => (
              <View key={b.id} style={[styles.face, { marginLeft: i ? -9 : 0, zIndex: 3 - i, borderColor: theme.accent }]}>
                <Face src={me.bets.includes(b.id) ? AVATARS[me.avatarId - 1] : faceOf(b.player)} size={22} />
              </View>
            ))}
            {!list.length && <MaterialCommunityIcons name="account-group" size={22} color={theme.dim} />}
          </View>
          <Text style={[styles.total, { color: theme.text }]} numberOfLines={1}>
            ₹{sum(total)}
          </Text>
        </View>
        <View style={styles.cardTop}>
          <Text style={[styles.count, { color: theme.dim }]}>
            {won.length}/{list.length} cashed out
          </Text>
          <Text style={[styles.count, { color: theme.dim }]}>Total win</Text>
        </View>
        <View style={styles.meter}>
          <View style={[styles.meterOn, { backgroundColor: theme.accent, width: `${list.length ? Math.max(won.length ? 4 : 0, (won.length / list.length) * 100) : 0}%` }]} />
        </View>
      </View>
      <Columns theme={theme} first="Player" />
      {list.map((b) => (
        <BetRow key={b.id} bet={b} mine={me.bets.includes(b.id)} avatarId={me.avatarId} theme={theme} />
      ))}
      {!list.length && <Empty theme={theme} text={phase === 'BETTING' ? 'No bets in this round yet. Be the first!' : `No bets ${fly}.`} loading={bets === null && periodNumber !== null} />}
    </>
  );
});

/** What a bet of one's own brought, in words of its game. */
export const MyBetRow = memo(function MyBetRow({ bet, theme }: { bet: MyBet; theme: Theme }) {
  const won = bet.status === 'WON';
  const size = useCell();
  const jackpot = Number(bet.jackpotPayout ?? 0);
  const paid = Number(bet.payout) + jackpot;
  const half = bet.halfCashoutMultiplier ? `½ at ${times(bet.halfCashoutMultiplier)}` : null;
  const nitro = bet.engineBlownAt ? `engine blown at ${times(bet.engineBlownAt)}` : bet.nitroAt ? `nitro at ${times(bet.nitroAt)}` : null;
  const more = [half, nitro, jackpot > 0 ? `jackpot ₹${sum(jackpot)}` : null, bet.status === 'LOST' ? `round ${times(bet.round.crashMultiplier)}` : null].filter(Boolean).join(' · ');
  return (
    <View style={[styles.row, styles.mine, { backgroundColor: theme.well }, won && styles.won]}>
      <View style={styles.when}>
        <Text style={[styles.time, { color: theme.text }, size('00:00 00.00.00', 0.33)]} numberOfLines={1}>
          {timeOf(bet.createdAt)} <Text style={{ color: theme.dim }}>{dayOf(bet.createdAt)}</Text>
        </Text>
        {more !== '' && (
          <Text style={[styles.more, { color: theme.dim }]} numberOfLines={1}>
            {more}
          </Text>
        )}
      </View>
      <Text style={[styles.cell, styles.cBet, size(sum(bet.amount), 0.22)]} numberOfLines={1}>
        {sum(bet.amount)}
      </Text>
      <Text style={[styles.cell, styles.cX, { color: bet.cashoutMultiplier ? colorOf(Number(bet.cashoutMultiplier)) : theme.dim }, size(times(bet.cashoutMultiplier ?? 1), 0.2)]} numberOfLines={1}>
        {bet.cashoutMultiplier ? times(bet.cashoutMultiplier) : bet.status === 'PENDING' ? '…' : '—'}
      </Text>
      <Text style={[styles.cell, styles.cWin, paid > 0 && styles.paid, size(sum(paid), 0.23)]} numberOfLines={1}>
        {bet.status === 'PENDING' && paid === 0 ? '…' : sum(paid)}
      </Text>
    </View>
  );
});

export const MyBetList = memo(function MyBetList({ api, theme, mark, limit }: { api: CrashApi; theme: Theme; mark: string; limit?: number }) {
  const [bets, setBets] = useState<MyBet[] | null>(null);
  useEffect(() => {
    let on = true;
    api
      .myBets()
      .then((b) => on && setBets(b))
      .catch(() => on && setBets((was) => was ?? []));
    return () => {
      on = false;
    };
  }, [api, mark]);
  const list = limit ? bets?.slice(0, limit) : bets;
  return (
    <>
      <Columns theme={theme} first="Time" />
      {list?.map((b) => (
        <MyBetRow key={b.id} bet={b} theme={theme} />
      ))}
      {!list?.length && <Empty theme={theme} text="No bets yet." loading={bets === null} />}
    </>
  );
});

export const Lists = memo(function Lists({
  api,
  width,
  periodNumber,
  phase,
  me,
  theme,
  minHeight,
  mark,
  fly,
}: {
  api: CrashApi;
  width: number;
  periodNumber: string | null;
  phase: string | null;
  me: Me;
  theme: Theme;
  minHeight: number;
  mark: string;
  fly: string;
}) {
  const [tab, setTab] = useState<Tab>('all');
  return (
    <LinearGradient colors={theme.panel} style={[styles.panel, { width, minHeight, borderColor: theme.panelEdge }]} testID="crash-lists">
      <View style={styles.tabsWrap}>
        <Tabs<Tab> items={TABS} value={tab} onChange={setTab} width={Math.min(width - 20, 340)} theme={theme} />
      </View>
      {tab === 'all' ? <AllBets api={api} periodNumber={periodNumber} phase={phase} me={me} theme={theme} fly={fly} /> : <MyBetList api={api} theme={theme} mark={mark} limit={20} />}
    </LinearGradient>
  );
});

const styles = StyleSheet.create({
  panel: { marginTop: 7, borderRadius: 16, borderWidth: 1, paddingHorizontal: 8, paddingTop: 8, paddingBottom: 12 },
  tabsWrap: { alignItems: 'center', marginBottom: 8 },
  card: { borderRadius: 13, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 9 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  faces: { flexDirection: 'row', height: 26, alignItems: 'center' },
  face: { borderWidth: 1.5, borderRadius: 14 },
  total: { fontSize: 17, fontWeight: '800' },
  count: { fontSize: 11.5, fontWeight: '600', marginTop: 2 },
  meter: { height: 5, borderRadius: 3, backgroundColor: 'rgba(255, 255, 255, 0.12)', marginTop: 8, overflow: 'hidden' },
  meterOn: { height: 5, borderRadius: 3 },

  columns: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, marginTop: 10, marginBottom: 5 },
  column: { fontSize: 11.5, fontWeight: '600' },
  cBet: { width: '22%', textAlign: 'right' },
  cX: { width: '20%', textAlign: 'center', fontWeight: '800' },
  cWin: { width: '23%', textAlign: 'right' },
  row: { minHeight: 33, borderRadius: 17, borderWidth: 1, borderColor: 'transparent', flexDirection: 'row', alignItems: 'center', paddingLeft: 3, paddingRight: 10, marginBottom: 4 },
  won: { backgroundColor: '#16310F', borderColor: '#2C5F1F' },
  mine: { paddingLeft: 12, minHeight: 38, borderRadius: 14 },
  player: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 7 },
  name: { color: '#B9BCC8', fontSize: 13, fontWeight: '600', flexShrink: 1 },
  cell: { color: '#DADCE3', fontWeight: '600' },
  paid: { color: '#7BE07A', fontWeight: '800' },
  when: { flex: 1, minWidth: 0 },
  time: { fontWeight: '700' },
  more: { fontSize: 10, fontWeight: '600' },
  empty: { height: 92, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: 12.5, fontWeight: '600' },
});
