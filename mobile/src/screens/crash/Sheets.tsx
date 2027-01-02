import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { memo, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../components/AppText';
import { dayOf, plainTimes, rupees, times, timeOf } from '../../premium/fmt';
import type { Theme } from '../../premium/ui';
import { Code, Fact, GameWindow, Head, Line, MenuRow, Nothing, SoundRow, Step, Waiting, useLoaded } from '../../premium/Window';
import { withTapSound } from '../../sound/ui';
import { winLimit } from '../../utils/limits';
import { sha256 } from '../../utils/sha256';
import type { CrashApi } from './api';
import { MyBetList } from './Lists';
import { colorOf } from './parts';
import type { Config, CrashGame, HistoryEntry, Jackpot } from './types';

/** The windows of the game; they open one on top of the other and the arrow leads back. */
export type Sheet = { kind: 'menu' | 'bets' | 'how' | 'limits' | 'fair' | 'history' | 'jackpot' } | { kind: 'round'; round: HistoryEntry };
const TITLES: Record<Sheet['kind'], string> = {
  menu: 'Menu',
  bets: 'My bets',
  how: 'How to play',
  limits: 'Game limits',
  fair: 'Provably fair',
  history: 'Round history',
  jackpot: 'Jackpot',
  round: 'Round',
};

function Rounds({ api, theme, onOpen }: { api: CrashApi; theme: Theme; onOpen: (s: Sheet) => void }) {
  const rounds = useLoaded(() => api.history(50), 'rounds');
  if (rounds === null || rounds === 'failed') return <Waiting failed={rounds === 'failed'} theme={theme} />;
  if (!rounds.length) return <Nothing text="No rounds yet." theme={theme} />;
  return (
    <View style={styles.pills}>
      {rounds.map((r) => {
        const x = Number(r.crashMultiplier);
        return (
          <Pressable
            key={r.periodNumber}
            onPress={withTapSound(() => onOpen({ kind: 'round', round: r }))}
            style={({ pressed }) => [styles.pill, { backgroundColor: theme.well, borderColor: theme.panelEdge }, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={`Round ${r.periodNumber} ${times(x)}`}
          >
            <Text style={[styles.pillText, { color: colorOf(x) }]}>{times(x)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** One round: its result, and the check that it was fixed before the bets. */
function Round({ api, round, theme }: { api: CrashApi; round: HistoryEntry; theme: Theme }) {
  // A round that has only just ended stands in the row without its seed: the history brings it.
  const [whole, setWhole] = useState(round);
  useEffect(() => {
    if (whole.serverSeed) return;
    let on = true;
    const look = () =>
      api
        .history(10)
        .then((list) => {
          const found = list.find((r) => r.periodNumber === round.periodNumber);
          if (on && found) setWhole(found);
        })
        .catch(() => {});
    look();
    const id = setInterval(look, 2000);
    return () => {
      on = false;
      clearInterval(id);
    };
  }, [api, round.periodNumber, whole.serverSeed]);
  const same = useMemo(() => (whole.serverSeed ? sha256(whole.serverSeed) === whole.serverSeedHash : null), [whole]);
  const x = Number(whole.crashMultiplier);
  return (
    <>
      <View style={styles.result}>
        <Text style={[styles.dim, { color: theme.dim }]}>
          {dayOf(whole.bettingStartTime)} · {timeOf(whole.bettingStartTime)} · {whole.periodNumber}
        </Text>
        <Text style={[styles.resultX, { color: colorOf(x) }]}>{times(x)}</Text>
      </View>
      <Code label="Hash shown before the round" value={whole.serverSeedHash} theme={theme} />
      <Code label="Secret seed" value={whole.serverSeed || 'It is shown in a few seconds …'} theme={theme} />
      {same !== null && (
        <View style={[styles.verdict, !same && styles.verdictBad]}>
          <MaterialCommunityIcons name={same ? 'check-decagram' : 'alert'} size={22} color={same ? '#7BE07A' : '#FF8A8A'} />
          <Text style={styles.verdictText}>{same ? 'Checked on your phone: the seed fits the hash.' : 'The seed does not fit the hash. Please tell Customer Service.'}</Text>
        </View>
      )}
    </>
  );
}

function How({ game, config }: { game: CrashGame; config: Config | null }) {
  const { theme, words } = game;
  return (
    <>
      <Step n={1} title="Bet" text={`${words.bet}${config ? ` You have ${config.bettingDurationSeconds} seconds.` : ''} You can have two bets in one round.`} theme={theme} />
      <Step n={2} title="Watch" text={words.watch} theme={theme} />
      <Step n={3} title="Cash out" text={words.cash} theme={theme} />
      {words.more !== '' && (
        <>
          <Head theme={theme}>{game.nitro ? 'Nitro' : game.half ? game.half.button : 'Jackpot'}</Head>
          <Line theme={theme}>{words.more}</Line>
        </>
      )}
      <Head theme={theme}>Auto</Head>
      <Line theme={theme}>Auto bet places the same bet in every new round. Auto cash out takes your win by itself as soon as the multiplier reaches your number. Each one has its own switch.</Line>
      <Head theme={theme}>Good to know</Head>
      <Line theme={theme}>
        A bet tapped {words.during} waits for the next round; until then you can cancel it. A round can also end at once, at 1.00x. If your internet stops, the bet stays in the round: an auto cash out
        still works, as it is done by the server.
      </Line>
    </>
  );
}

function Limits({ game, config, min }: { game: CrashGame; config: Config | null; min: number }) {
  const { theme } = game;
  if (!config) return <Waiting failed={false} theme={theme} />;
  const edge = config.houseEdgePercent;
  return (
    <>
      <Fact label="Minimum bet" value={rupees(min)} theme={theme} />
      <Fact label="Maximum bet" value={rupees(config.maxStake)} theme={theme} />
      <Fact label="Maximum win for one bet" value={winLimit(config.maxPayout)} theme={theme} />
      <Fact label="Smallest auto cash out" value={plainTimes(config.minAutoCashout)} theme={theme} />
      <Fact label="Bets in one round" value="2" theme={theme} />
      <Fact label={game.jackpot ? 'Return to player, with the jackpot' : 'Return to player'} value={`${(100 - edge).toFixed(edge % 1 ? 2 : 0)}%`} theme={theme} />
    </>
  );
}

function Fair({ theme, hash, last, onOpen }: { theme: Theme; hash: string | null; last: HistoryEntry | null; onOpen: (s: Sheet) => void }) {
  return (
    <>
      <Line theme={theme}>
        Before a round starts, the server draws a secret seed for it. The result of the round is worked out from this seed. You can already see the seed’s fingerprint (its SHA-256 hash):
      </Line>
      <Code label="Hash of the round now" value={hash ?? '…'} theme={theme} />
      <Line theme={theme}>When the round is over, the seed itself is shown. Your phone works out the fingerprint again. If both are the same, the seed was not changed after the round began.</Line>
      {last && <MenuRow icon="shield-check-outline" text="Check the last round" theme={theme} onPress={() => onOpen({ kind: 'round', round: last })} />}
    </>
  );
}

function JackpotInfo({ theme, config, jackpot, amount }: { theme: Theme; config: Config | null; jackpot: Jackpot | null; amount: number | null }) {
  const odds = config?.jackpotOddsStake;
  return (
    <>
      <View style={styles.result}>
        <Text style={[styles.dim, { color: theme.dim }]}>In the jackpot now</Text>
        <Text style={[styles.resultX, { color: '#FFC02E' }]}>{rupees(amount ?? jackpot?.amount ?? 0)}</Text>
      </View>
      <Line theme={theme}>
        {config?.jackpotSharePercent ?? 1}% of every bet feeds the jackpot. After each flight every bet gets one draw, win or lose, and the chance grows with the stake
        {odds ? ` (₹10 is 1 in ${Math.round(odds / 10).toLocaleString('en-IN')})` : ''}.
      </Line>
      <Head theme={theme}>Last jackpots</Head>
      {jackpot?.wins.map((w, i) => (
        <Fact key={i} label={`${w.player} · ${dayOf(w.createdAt)} ${timeOf(w.createdAt)}`} value={rupees(w.amount)} theme={theme} />
      ))}
      {!jackpot?.wins.length && <Line theme={theme}>Nobody has won it yet.</Line>}
    </>
  );
}

export const Sheets = memo(function Sheets({
  game,
  api,
  stack,
  onStack,
  config,
  min,
  hash,
  last,
  jackpot,
  jackpotNow,
}: {
  game: CrashGame;
  api: CrashApi;
  stack: Sheet[];
  onStack: (next: Sheet[]) => void;
  config: Config | null;
  min: number;
  hash: string | null;
  last: HistoryEntry | null;
  jackpot: Jackpot | null;
  jackpotNow: number | null;
}) {
  const { theme } = game;
  const s = stack[stack.length - 1];
  const go = (next: Sheet) => onStack([...stack, next]);
  return (
    <GameWindow open={!!s} title={s ? TITLES[s.kind] : ''} theme={theme} onClose={() => onStack([])} onBack={stack.length > 1 ? () => onStack(stack.slice(0, -1)) : undefined}>
      {s?.kind === 'menu' && (
        <>
          <SoundRow theme={theme} />
          <MenuRow icon="history" text="My bets" theme={theme} onPress={() => go({ kind: 'bets' })} />
          <MenuRow icon="chart-timeline-variant" text="Round history" theme={theme} onPress={() => go({ kind: 'history' })} />
          {game.jackpot && <MenuRow icon="trophy" text="Jackpot" theme={theme} onPress={() => go({ kind: 'jackpot' })} />}
          <MenuRow icon="help-circle-outline" text="How to play" theme={theme} onPress={() => go({ kind: 'how' })} />
          <MenuRow icon="tune-variant" text="Game limits" theme={theme} onPress={() => go({ kind: 'limits' })} />
          <MenuRow icon="shield-check-outline" text="Provably fair" theme={theme} onPress={() => go({ kind: 'fair' })} />
        </>
      )}
      {s?.kind === 'bets' && <MyBetList api={api} theme={theme} mark="window" />}
      {s?.kind === 'history' && <Rounds api={api} theme={theme} onOpen={go} />}
      {s?.kind === 'how' && <How game={game} config={config} />}
      {s?.kind === 'limits' && <Limits game={game} config={config} min={min} />}
      {s?.kind === 'fair' && <Fair theme={theme} hash={hash} last={last} onOpen={go} />}
      {s?.kind === 'jackpot' && <JackpotInfo theme={theme} config={config} jackpot={jackpot} amount={jackpotNow} />}
      {s?.kind === 'round' && <Round key={s.round.periodNumber} api={api} round={s.round} theme={theme} />}
    </GameWindow>
  );
});

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, justifyContent: 'center' },
  pill: { height: 30, borderRadius: 15, borderWidth: 1, paddingHorizontal: 11, alignItems: 'center', justifyContent: 'center' },
  pillText: { fontSize: 13, fontWeight: '800' },
  dim: { fontSize: 12, fontWeight: '600' },
  result: { alignItems: 'center', paddingBottom: 12 },
  resultX: { fontSize: 30, lineHeight: 38, fontWeight: '900', marginTop: 3 },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, backgroundColor: '#16310F', borderWidth: 1, borderColor: '#2F6A22', padding: 12 },
  verdictBad: { backgroundColor: '#3A1216', borderColor: '#8E3A44' },
  verdictText: { flex: 1, color: '#E6F7E4', fontSize: 12.5, lineHeight: 17, fontWeight: '700' },
});
