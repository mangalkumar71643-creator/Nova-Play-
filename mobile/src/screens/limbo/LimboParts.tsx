import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { Image, type LayoutChangeEvent, Modal, PixelRatio, Pressable, ScrollView, StyleSheet, Switch, View, type ViewStyle, useWindowDimensions } from 'react-native';
import type { LimboBet, LimboConfig } from '../../api/backend';
import { Text } from '../../components/AppText';
import TapPressable from '../../components/TapPressable';
import { withPopupSound, withTapSound } from '../../sound/ui';
import { winLimit } from '../../utils/limits';
import { EDGE, GOLD, INK, LOSE, MUTED, SKY, WIN, fmtX } from './look';

const A = {
  round: require('../../../assets/limbo/round.webp'),
  on: require('../../../assets/limbo/round-on.webp'),
  go: [require('../../../assets/limbo/bet-l.webp'), require('../../../assets/limbo/bet-m.webp'), require('../../../assets/limbo/bet-r.webp')],
  stop: [require('../../../assets/limbo/stop-l.webp'), require('../../../assets/limbo/stop-m.webp'), require('../../../assets/limbo/stop-r.webp')],
  coins: require('../../../assets/limbo/coins.webp'),
};
/** The pictures of the long button: how high they are, how wide an end is. */
const BAR = { h: 216, end: 134 };

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

/** A round button of blue glass in a gold rim. */
export function RoundButton(p: {
  size: number;
  label: string;
  onPress: () => void;
  icon?: IconName;
  text?: string;
  /** A small word under the icon. */
  word?: string;
  coins?: boolean;
  on?: boolean;
  dim?: boolean;
  toggle?: boolean;
  slop?: number;
}) {
  const ink = p.on ? '#2A1600' : INK;
  return (
    <Pressable
      onPress={p.onPress}
      hitSlop={p.slop ?? 3}
      accessibilityRole="button"
      accessibilityLabel={p.label}
      accessibilityState={{ disabled: !!p.dim, ...(p.toggle ? { selected: !!p.on } : null) }}
    >
      {({ pressed }) => (
        <View style={{ width: p.size, height: p.size, opacity: p.dim ? 0.45 : 1, transform: [{ scale: pressed && !p.dim ? 0.92 : 1 }] }}>
          <Image source={p.on ? A.on : A.round} style={styles.fill} resizeMode="stretch" fadeDuration={0} />
          <View style={[styles.fill, styles.middle]}>
            {p.coins ? <Image source={A.coins} style={{ width: p.size * 0.6, height: p.size * 0.51 }} resizeMode="contain" fadeDuration={0} /> : null}
            {p.icon ? <MaterialCommunityIcons name={p.icon} size={p.size * (p.word ? 0.4 : 0.56)} color={ink} /> : null}
            {p.text ? <Text style={{ color: ink, fontSize: p.size * 0.4, fontWeight: '900' }}>{p.text}</Text> : null}
            {p.word ? <Text style={{ color: ink, fontSize: p.size * 0.155, fontWeight: '900', letterSpacing: 0.4, marginTop: -1 }}>{p.word}</Text> : null}
          </View>
        </View>
      )}
    </Pressable>
  );
}

/** The long button: green glass in a gold rim, red while it means STOP. Its two ends keep their shape, only the middle stretches. */
export function BetButton({
  height,
  title,
  sub,
  warn,
  stop,
  dim,
  icon,
  label,
  disabled,
  onPress,
}: {
  height: number;
  title: string;
  sub?: string;
  warn?: boolean;
  stop?: boolean;
  dim?: boolean;
  icon?: IconName;
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const [w, setW] = useState(0);
  const end = PixelRatio.roundToNearestPixel((BAR.end * height) / BAR.h);
  const [l, m, r] = stop ? A.stop : A.go;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={{ flex: 1 }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}
    >
      {({ pressed }) => (
        <View style={{ height, opacity: dim ? 0.72 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] }}>
          {w > 0 ? (
            <>
              <Image source={m} style={{ position: 'absolute', left: end - 1, width: w - 2 * end + 2, height }} resizeMode="stretch" fadeDuration={0} />
              <Image source={l} style={{ position: 'absolute', left: 0, width: end, height }} resizeMode="stretch" fadeDuration={0} />
              <Image source={r} style={{ position: 'absolute', right: 0, width: end, height }} resizeMode="stretch" fadeDuration={0} />
            </>
          ) : null}
          <View style={[styles.fill, styles.middle]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              {icon ? <MaterialCommunityIcons name={icon} size={height * 0.4} color="#FFFFFF" /> : null}
              <Text style={[styles.betText, { fontSize: height * 0.36 }, title.length > 7 && { fontSize: height * 0.27, letterSpacing: 1 }]} numberOfLines={1}>
                {title}
              </Text>
            </View>
            {sub ? (
              <Text style={[styles.betSub, warn && { color: '#FFE0A0' }]} numberOfLines={1} adjustsFontSizeToFit testID="limbo-win">
                {sub}
              </Text>
            ) : null}
          </View>
        </View>
      )}
    </Pressable>
  );
}

/** A card of dark glass with a light edge. */
export function Glass({
  style,
  children,
  colors = ['rgba(44,80,176,0.94)', 'rgba(20,40,108,0.96)'] as const,
}: {
  style?: ViewStyle | ViewStyle[];
  children: React.ReactNode;
  colors?: readonly [string, string];
}) {
  return (
    <LinearGradient colors={colors} style={[styles.glass, style]}>
      {children}
    </LinearGradient>
  );
}

function Sheet({ visible, onClose, title, children, width }: { visible: boolean; onClose: () => void; title: React.ReactNode; children: React.ReactNode; width: number }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
      <TapPressable silent style={styles.scrim} onPress={onClose}>
        <TapPressable silent style={{ width }} onPress={() => {}}>
          <LinearGradient colors={['#1B3580', '#0B1740', '#081031']} style={styles.sheet}>
            <View style={styles.sheetHead}>
              {title}
              <TapPressable silent onPress={withPopupSound(onClose)} hitSlop={10} accessibilityLabel="Close">
                <MaterialCommunityIcons name="close" size={22} color={GOLD} />
              </TapPressable>
            </View>
            {children}
          </LinearGradient>
        </TapPressable>
      </TapPressable>
    </Modal>
  );
}

/** A choice of amounts or of numbers of rounds. */
export function PickSheet({
  visible,
  title,
  options,
  chosen,
  show,
  onPick,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: number[];
  chosen?: number;
  show: (n: number) => string;
  onPick: (n: number) => void;
  onClose: () => void;
}) {
  const { width: W } = useWindowDimensions();
  return (
    <Sheet visible={visible} onClose={onClose} width={Math.min(W - 40, 360)} title={<Text style={styles.sheetTitle}>{title}</Text>}>
      <View style={[styles.picks, options.length === 4 && { maxWidth: 240, alignSelf: 'center' }]}>
        {options.map((n) => (
          <TapPressable key={n} onPress={() => onPick(n)} style={[styles.pick, n === chosen && styles.pickOn]} accessibilityLabel={`${title} ${n}`}>
            <Text style={[styles.pickText, n === chosen && { color: '#2A1600' }]}>{show(n)}</Text>
          </TapPressable>
        ))}
      </View>
    </Sheet>
  );
}

export function MenuSheet({
  visible,
  soundOn,
  onSound,
  onBets,
  onRules,
  onClose,
}: {
  visible: boolean;
  soundOn: boolean;
  onSound: (on: boolean) => void;
  onBets: () => void;
  onRules: () => void;
  onClose: () => void;
}) {
  const { width: W } = useWindowDimensions();
  const row = (icon: IconName, text: string, onPress: () => void, right: React.ReactNode) => (
    <TapPressable onPress={onPress} style={styles.menuRow} accessibilityRole="button" accessibilityLabel={text}>
      <MaterialCommunityIcons name={icon} size={22} color={SKY} />
      <Text style={styles.menuText}>{text}</Text>
      {right}
    </TapPressable>
  );
  const more = <MaterialCommunityIcons name="chevron-right" size={22} color={MUTED} />;
  return (
    <Sheet visible={visible} onClose={onClose} width={Math.min(W - 40, 340)} title={<Text style={styles.sheetTitle}>LIMBO</Text>}>
      <View style={{ padding: 12, gap: 8 }}>
        {row(
          soundOn ? 'volume-high' : 'volume-off',
          'Sound',
          () => onSound(!soundOn),
          <Switch value={soundOn} onValueChange={onSound} trackColor={{ true: '#2CCB6F', false: '#31406F' }} thumbColor="#FFFFFF" />,
        )}
        {row('history', 'My bets', onBets, more)}
        {row('information-variant', 'Rules', onRules, more)}
      </View>
    </Sheet>
  );
}

export function InfoSheet({
  panel,
  onPanel,
  config,
  history,
  onClose,
}: {
  panel: 'bets' | 'rules' | null;
  onPanel: (p: 'bets' | 'rules') => void;
  config: LimboConfig | null;
  history: LimboBet[] | null;
  onClose: () => void;
}) {
  const { width: W, height: H } = useWindowDimensions();
  const tabs = (
    <View style={{ flexDirection: 'row', gap: 6, flex: 1 }}>
      {(
        [
          ['bets', 'MY BETS'],
          ['rules', 'RULES'],
        ] as const
      ).map(([id, text]) => (
        <Pressable key={id} onPress={withTapSound(() => onPanel(id))} style={[styles.tab, panel === id && styles.tabOn]}>
          <Text style={[styles.tabText, panel === id && { color: '#2A1600' }]}>{text}</Text>
        </Pressable>
      ))}
    </View>
  );
  return (
    <Sheet visible={panel !== null} onClose={onClose} width={Math.min(W - 24, 470)} title={tabs}>
      <ScrollView nestedScrollEnabled style={{ maxHeight: H * 0.7 }} contentContainerStyle={{ padding: 14 }}>
        {panel === 'bets' ? <History bets={history} /> : <Rules config={config} />}
      </ScrollView>
    </Sheet>
  );
}

function Rules({ config }: { config: LimboConfig | null }) {
  const rtp = config?.rtpPercent ?? 90;
  return (
    <View>
      <Text style={styles.ruleHead}>How to play</Text>
      <Text style={styles.ruleLine}>
        Set a target multiplier and your bet, then tap BET. The rocket lifts off and the multiplier climbs from 1.00x until it stops at a random point. If it reaches your target or goes past it, you
        win bet × target. If it stops below your target, the rocket bursts and the bet is lost.
      </Text>
      <Text style={styles.ruleHead}>Target & win chance</Text>
      <Text style={styles.ruleLine}>The higher the target, the lower the chance: win chance = {rtp} ÷ target. You can type a target or a win chance, or use the quick buttons.</Text>
      <View style={styles.example}>
        {[1.5, 2, 10, 100].map((t) => (
          <View key={t} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={styles.exampleText}>{t}x target</Text>
            <Text style={[styles.exampleText, { color: SKY }]}>{(rtp / t).toFixed(2)}% chance</Text>
          </View>
        ))}
      </View>
      <Text style={styles.ruleHead}>Game info</Text>
      <Text style={styles.ruleLine}>
        Return to player {rtp}%. Target {config?.minTarget ?? 1.01}x – {(config?.maxTarget ?? 10000).toLocaleString('en-IN')}x. Bet ₹{config?.minStake ?? 1} – ₹
        {(config?.maxStake ?? 100000).toLocaleString('en-IN')}. Max win per bet {winLimit(config?.maxPayout)}.
      </Text>
      <Text style={styles.ruleLine}>Every result is drawn from your provably-fair seeds (Settings → Provably Fair).</Text>
    </View>
  );
}

function History({ bets }: { bets: LimboBet[] | null }) {
  if (bets === null) return <Text style={styles.ruleLine}>Loading…</Text>;
  if (bets.length === 0) return <Text style={styles.ruleLine}>No bets yet.</Text>;
  return (
    <View style={{ gap: 8 }}>
      {bets.map((b) => {
        const payout = Number(b.payout);
        const stake = Number(b.stake);
        return (
          <View key={b.id} style={styles.histRow}>
            <View style={[styles.histChip, { borderColor: b.won ? WIN : LOSE }]}>
              <Text style={[styles.histChipText, { color: b.won ? WIN : LOSE }]}>{fmtX(Number(b.result))}x</Text>
            </View>
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={styles.histMain}>Target {fmtX(Number(b.target))}x</Text>
              <Text style={styles.histSub}>
                ₹{stake.toFixed(2)} · {new Date(b.createdAt).toLocaleString()}
              </Text>
            </View>
            <Text style={[styles.histPay, { color: b.won ? WIN : MUTED }]}>{b.won ? `+₹${payout.toFixed(2)}` : `-₹${stake.toFixed(2)}`}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, width: '100%', height: '100%' },
  middle: { alignItems: 'center', justifyContent: 'center' },
  glass: { borderWidth: 1.2, borderColor: EDGE, borderTopColor: 'rgba(190,216,255,0.62)' },
  betText: { color: '#FFFFFF', fontWeight: '900', letterSpacing: 2.5, textShadowColor: 'rgba(0,30,6,0.65)', textShadowRadius: 5, textShadowOffset: { width: 0, height: 1.5 } },
  betSub: { color: '#EAFFEA', fontSize: 11, fontWeight: '800', marginTop: -1, maxWidth: '82%', textShadowColor: 'rgba(0,30,6,0.6)', textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 } },
  scrim: { flex: 1, backgroundColor: 'rgba(2,5,18,0.72)', alignItems: 'center', justifyContent: 'center' },
  sheet: { borderRadius: 20, borderWidth: 1.5, borderColor: 'rgba(255,214,107,0.55)', overflow: 'hidden' },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(132,176,255,0.25)',
  },
  sheetTitle: { color: GOLD, fontWeight: '900', fontSize: 14, letterSpacing: 1.6 },
  picks: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 9, padding: 14 },
  pick: { width: 92, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(60,104,214,0.34)', borderWidth: 1.2, borderColor: EDGE },
  pickOn: { backgroundColor: GOLD, borderColor: '#FFF3C4' },
  pickText: { color: INK, fontWeight: '900', fontSize: 15 },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 50, paddingHorizontal: 14, borderRadius: 14, backgroundColor: 'rgba(60,104,214,0.24)', borderWidth: 1, borderColor: EDGE },
  menuText: { flex: 1, color: INK, fontWeight: '800', fontSize: 14.5 },
  tab: { paddingHorizontal: 14, height: 32, borderRadius: 16, justifyContent: 'center', backgroundColor: 'rgba(60,104,214,0.24)' },
  tabOn: { backgroundColor: GOLD },
  tabText: { color: MUTED, fontWeight: '900', fontSize: 12, letterSpacing: 1 },
  ruleHead: { color: GOLD, fontWeight: '900', fontSize: 13, letterSpacing: 1, marginTop: 12, marginBottom: 6 },
  ruleLine: { color: 'rgba(238,244,255,0.88)', fontSize: 12.5, lineHeight: 19, fontWeight: '600', marginTop: 4 },
  example: { marginTop: 8, borderRadius: 12, padding: 10, backgroundColor: 'rgba(60,104,214,0.18)', borderWidth: 1, borderColor: 'rgba(132,176,255,0.24)', gap: 6 },
  exampleText: { color: INK, fontWeight: '800', fontSize: 13 },
  histRow: { flexDirection: 'row', alignItems: 'center', padding: 10, borderRadius: 12, backgroundColor: 'rgba(60,104,214,0.16)', borderWidth: 1, borderColor: 'rgba(132,176,255,0.2)' },
  histChip: { minWidth: 70, paddingHorizontal: 6, height: 30, borderRadius: 9, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  histChipText: { fontWeight: '900', fontSize: 14 },
  histMain: { color: INK, fontWeight: '800', fontSize: 13 },
  histSub: { color: MUTED, fontSize: 11, marginTop: 2 },
  histPay: { fontWeight: '900', fontSize: 14 },
});
