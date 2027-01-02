import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../../components/AppText';
import { fitSize, rupees, times } from '../../premium/fmt';
import { Button3D, Chips, StakeBox, Switch, type Theme, type ToneName, Word } from '../../premium/ui';
import { type FlightClock, ownTimes, useLive } from './clock';
import type { CrashGame, PanelBet, PanelNo, PanelSettings, RoundView } from './types';

const STEP = 10;
const QUICK = [50, 100, 500, 1000];

/** How high a panel is, and what stands in it: `roomy` on a tall phone. `extra` = a game with a button for a half or the nitro. */
export function panelSizes(roomy: boolean, extra: boolean) {
  const stake = roomy ? 40 : 36;
  const chips = roomy ? 29 : 26;
  const row = roomy ? 29 : 26;
  const gap = roomy ? 7 : 6;
  const body = stake + gap + chips + (extra ? gap + 24 : 0);
  const feature = extra ? (roomy ? 36 : 32) : 0;
  return { stake, chips, row, gap, body, feature, height: 8 + body + gap + row + 8 + 2 };
}
export type PanelSizes = ReturnType<typeof panelSizes>;

/** "2.00x", to be typed. */
function TimesBox({
  value,
  min,
  on,
  width,
  height,
  theme,
  label,
  onChange,
  testID,
}: {
  value: number;
  min: number;
  on: boolean;
  width: number;
  height: number;
  theme: Theme;
  label: string;
  onChange: (x: number) => void;
  testID?: string;
}) {
  const [text, setText] = useState<string | null>(null);
  const commit = () => setText(null);
  const shown = text ?? value.toFixed(2);
  return (
    <View style={[styles.times, { width, height, borderRadius: height / 2, backgroundColor: theme.well, borderColor: on ? theme.accent : theme.panelEdge }, !on && styles.off]}>
      <TextInput
        testID={testID}
        style={[styles.timesText, { color: theme.text, height, fontSize: fitSize(shown || '0', width - 24, 13) }]}
        editable={on}
        value={shown}
        onFocus={() => setText(value.toFixed(2))}
        onChangeText={(t) => {
          const typed = parseFloat(t.replace(',', '.'));
          setText(t);
          onChange(Number.isFinite(typed) ? Math.min(1_000_000, Math.max(min, Math.round(typed * 100) / 100)) : 2);
        }}
        onBlur={commit}
        onSubmitEditing={commit}
        keyboardType="decimal-pad"
        returnKeyType="done"
        selectTextOnFocus
        underlineColorAndroid="transparent"
        accessibilityLabel={label}
      />
      <Text style={[styles.timesX, { color: theme.dim }]}>x</Text>
    </View>
  );
}

/** What the bet is worth at this moment. */
const LiveWin = memo(function LiveWin({
  round,
  clock,
  amount,
  nitroAt,
  cap,
  room,
  size,
}: {
  round: RoundView | null;
  clock: FlightClock;
  amount: number;
  nitroAt?: number;
  cap?: number;
  room: number;
  size: number;
}) {
  const text = useLive(() => rupees(Math.round(amount * Math.min(ownTimes(clock.multiplier(round), nitroAt), cap ?? Infinity) * 100) / 100));
  return (
    <Word size={fitSize(text, room, size)} line={Math.round(size * 1.22)}>
      {text}
    </Word>
  );
});
const LiveHalf = memo(function LiveHalf({ round, clock, amount, room }: { round: RoundView | null; clock: FlightClock; amount: number; room: number }) {
  const text = useLive(() => rupees(Math.round((amount / 2) * clock.multiplier(round) * 100) / 100));
  return <Word size={fitSize(text, room, 13.5)}>{text}</Word>;
});
const LiveTimes = memo(function LiveTimes({ round, clock, nitroAt, room }: { round: RoundView | null; clock: FlightClock; nitroAt: number; room: number }) {
  const text = useLive(() => times(ownTimes(clock.multiplier(round), nitroAt)));
  return <Word size={fitSize(text, room, 15)}>{text}</Word>;
});

/** The big button: bet, take it back, cash out, and what became of the bet. */
function BigButton({
  game,
  state,
  round,
  clock,
  stake,
  height,
  room,
  onBet,
  onCashOut,
  onCancel,
  testID,
}: {
  game: CrashGame;
  state: PanelBet;
  round: RoundView | null;
  clock: FlightClock;
  stake: number;
  height: number;
  room: number;
  onBet: () => void;
  onCashOut: () => void;
  onCancel: () => void;
  testID: string;
}) {
  const flying = round?.phase === 'FLYING';
  const low = height < 66;
  const big = low ? 17 : 19.5;
  const live = state.status === 'pending' && flying;
  let tone: ToneName = 'green';
  let title = 'BET';
  let sum: string | null = rupees(stake);
  let small: string | null = null;
  let onPress: (() => void) | undefined = onBet;
  switch (state.status) {
    case 'queued':
      [tone, title, sum, small, onPress] = ['red', 'CANCEL', null, 'In the next round', onCancel];
      break;
    case 'placing':
      [title, onPress] = ['PLACING…', undefined];
      break;
    case 'pending':
      if (flying) [tone, title, sum, onPress] = ['gold', 'CASH OUT', null, onCashOut];
      else [tone, title, sum, small, onPress] = ['wait', 'BET PLACED', rupees(state.amount), state.autoCashoutAt ? `Auto at ${times(state.autoCashoutAt)}` : game.words.waiting, undefined];
      break;
    case 'cashingOut':
      [tone, title, sum, onPress] = ['gold', 'CASHING OUT…', null, undefined];
      break;
    case 'won':
      [tone, title, sum, small] = ['won', `WON ${times(state.x)}`, rupees(state.payout), 'Tap to bet again'];
      break;
    case 'lost':
      [tone, title, sum, small] = ['lost', state.blownAt ? 'ENGINE BLOWN' : game.words.lost, state.kept > 0 ? `Kept ${rupees(state.kept)}` : null, 'Tap to bet again'];
      break;
  }
  const head = title.length > 11 ? 13.5 : low ? 14.5 : 16.5;
  const three = sum !== null && small !== null;
  return (
    <Button3D tone={tone} label={title} height={height} live={live} onPress={onPress} testID={testID}>
      <Word size={three ? Math.min(head, low ? 12.5 : 14) : head}>{title}</Word>
      {live && state.status === 'pending' && (
        <LiveWin round={round} clock={clock} amount={state.half ? state.amount / 2 : state.amount} nitroAt={state.nitroAt} cap={state.autoCashoutAt} room={room} size={big} />
      )}
      {sum !== null && (
        <Word size={fitSize(sum, room, three ? big - 2.5 : big)} line={Math.round((three ? big - 2.5 : big) * 1.2)}>
          {sum}
        </Word>
      )}
      {small !== null && (
        <Text style={[styles.small, low && styles.smaller]} numberOfLines={1}>
          {small}
        </Text>
      )}
    </Button3D>
  );
}

/** Half the stake now, the rest rides on. */
function HalfButton({
  game,
  state,
  flying,
  round,
  clock,
  height,
  room,
  onPress,
  testID,
}: {
  game: CrashGame;
  state: PanelBet;
  flying: boolean;
  round: RoundView | null;
  clock: FlightClock;
  height: number;
  room: number;
  onPress: () => void;
  testID: string;
}) {
  const riding = state.status === 'pending' ? state : null;
  const can = !!riding && flying && !riding.half && !riding.working;
  const word = game.half!.button;
  return (
    <Button3D tone={can ? (game.featureTone ?? 'violet') : 'grey'} label={word} height={height} radius={11} onPress={can ? onPress : undefined} testID={testID}>
      <View style={styles.line}>
        {riding?.half ? (
          <Word size={12.5} color="#FFE28A">
            ½ at {times(riding.half.at)}
          </Word>
        ) : (
          <>
            <Word size={13} color={can ? undefined : '#A9AFBD'}>
              {word}
            </Word>
            {can && <LiveHalf round={round} clock={clock} amount={riding!.amount} room={room - 52} />}
          </>
        )}
      </View>
    </Button3D>
  );
}

function NitroButton({
  state,
  flying,
  round,
  clock,
  height,
  room,
  tone,
  onPress,
  testID,
}: {
  state: PanelBet;
  flying: boolean;
  round: RoundView | null;
  clock: FlightClock;
  height: number;
  room: number;
  tone: ToneName;
  onPress: () => void;
  testID: string;
}) {
  const riding = state.status === 'pending' ? state : null;
  const fired = riding?.nitroAt;
  const can = !!riding && flying && fired === undefined && !riding.working;
  return (
    <Button3D tone={can || fired !== undefined ? tone : 'grey'} label="NITRO" height={height} radius={11} live={can} onPress={can ? onPress : undefined} testID={testID}>
      <View style={styles.line}>
        <MaterialCommunityIcons name="fire" size={16} color={can || fired !== undefined ? '#FFFFFF' : '#A9AFBD'} />
        <Word size={13.5} color={can || fired !== undefined ? undefined : '#A9AFBD'}>
          NITRO
        </Word>
        {fired !== undefined && flying && <LiveTimes round={round} clock={clock} nitroAt={fired} room={room - 72} />}
      </View>
    </Button3D>
  );
}

export const Panel = memo(function Panel({
  game,
  n,
  width,
  sizes,
  state,
  round,
  clock,
  set,
  min,
  max,
  minAuto,
  onSet,
  onBet,
  onCashOut,
  onCancel,
  onHalf,
  onNitro,
}: {
  game: CrashGame;
  n: PanelNo;
  width: number;
  sizes: PanelSizes;
  state: PanelBet;
  round: RoundView | null;
  clock: FlightClock;
  set: PanelSettings;
  min: number;
  max: number;
  minAuto: number;
  onSet: (panel: PanelNo, next: Partial<PanelSettings>) => void;
  onBet: (panel: PanelNo) => void;
  onCashOut: (panel: PanelNo) => void;
  onCancel: (panel: PanelNo) => void;
  onHalf: (panel: PanelNo) => void;
  onNitro: (panel: PanelNo) => void;
}) {
  const { theme } = game;
  const s = sizes;
  const inner = width - 20;
  const left = Math.min(260, Math.round(inner * 0.55));
  const right = inner - left - 9;
  const room = right - 18;
  const flying = round?.phase === 'FLYING';
  const extra = s.feature > 0;
  const tight = width < 340;
  const box = tight ? 54 : game.half?.auto && width < 375 ? 58 : 64;
  const label = (text: string) => (
    <Text style={[styles.label, { color: theme.dim }]} numberOfLines={1}>
      {text}
    </Text>
  );
  const autoBet = (
    <>
      {label('Auto bet')}
      <Switch value={set.autoBetOn} onChange={(autoBetOn) => onSet(n, { autoBetOn })} label="Auto bet" />
    </>
  );
  return (
    <LinearGradient colors={theme.panel} style={[styles.panel, { width, height: s.height, borderColor: theme.panelEdge }]} testID={`${game.key}-panel-${n}`}>
      <View style={[styles.body, { height: s.body }]}>
        <View style={{ width: left, gap: s.gap }}>
          <StakeBox value={set.stake} min={min} max={max} step={STEP} width={left} height={s.stake} theme={theme} onChange={(stake) => onSet(n, { stake })} testID={`${game.key}-stake-${n}`} />
          <Chips values={QUICK} value={set.stake} theme={theme} height={s.chips} onPick={(stake) => onSet(n, { stake: Math.min(max, Math.max(min, stake)) })} />
          {extra && <View style={[styles.row, { height: 24 }]}>{autoBet}</View>}
        </View>
        <View style={{ width: right, gap: s.gap }}>
          <BigButton
            game={game}
            state={state}
            round={round}
            clock={clock}
            stake={set.stake}
            height={s.body - (extra ? s.feature + s.gap : 0)}
            room={room}
            onBet={() => onBet(n)}
            onCashOut={() => onCashOut(n)}
            onCancel={() => onCancel(n)}
            testID={`${game.key}-bet-${n}`}
          />
          {game.half && <HalfButton game={game} state={state} flying={flying} round={round} clock={clock} height={s.feature} room={room} onPress={() => onHalf(n)} testID={`${game.key}-half-${n}`} />}
          {game.nitro && (
            <NitroButton
              state={state}
              flying={flying}
              round={round}
              clock={clock}
              height={s.feature}
              room={room}
              tone={game.featureTone ?? 'cyan'}
              onPress={() => onNitro(n)}
              testID={`${game.key}-nitro-${n}`}
            />
          )}
        </View>
      </View>
      <View style={[styles.row, styles.auto, { height: s.row, marginTop: s.gap }]}>
        {!extra && autoBet}
        {!extra && <View style={styles.grow} />}
        {label(game.half?.auto ? 'Cash out' : 'Auto cash out')}
        <Switch value={set.autoCashOutOn} onChange={(autoCashOutOn) => onSet(n, { autoCashOutOn })} label="Auto cash out" />
        <TimesBox
          value={set.cashOutAt}
          min={minAuto}
          on={set.autoCashOutOn}
          width={box}
          height={s.row}
          theme={theme}
          label="Cash out at"
          onChange={(cashOutAt) => onSet(n, { cashOutAt })}
          testID={`${game.key}-auto-${n}`}
        />
        {game.half?.auto && (
          <>
            <View style={styles.grow} />
            {label(tight ? '½' : 'Auto ½')}
            <Switch value={set.halfOn} onChange={(halfOn) => onSet(n, { halfOn })} label="Auto half" color="#8A3DF0" />
            <TimesBox
              value={set.halfAt}
              min={minAuto}
              on={set.halfOn}
              width={box}
              height={s.row}
              theme={theme}
              label="Half at"
              onChange={(halfAt) => onSet(n, { halfAt })}
              testID={`${game.key}-autohalf-${n}`}
            />
          </>
        )}
      </View>
    </LinearGradient>
  );
});

const styles = StyleSheet.create({
  grow: { flex: 1 },
  off: { opacity: 0.5 },
  panel: { borderRadius: 16, borderWidth: 1, paddingHorizontal: 9, paddingVertical: 8, marginTop: 6 },
  body: { flexDirection: 'row', gap: 9 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  auto: {},
  label: { fontSize: 11.5, fontWeight: '700' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  times: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, paddingLeft: 9, paddingRight: 7 },
  timesText: { flex: 1, minWidth: 0, fontWeight: '800', padding: 0 },
  timesX: { fontSize: 12, fontWeight: '800' },
  small: { color: 'rgba(255, 255, 255, 0.86)', fontSize: 10.5, lineHeight: 14, fontWeight: '700' },
  smaller: { fontSize: 9.5, lineHeight: 12 },
});
