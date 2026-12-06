import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Image, Modal, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { claimWeeklyBonus, fetchWeeklyBonus, fetchWeeklyBonusHistory, WeeklyBonusClaim, WeeklyBonusView, WeeklyTier } from '../api/backend';
import { ApiClientError } from '../api/client';
import { showAlert } from '../components/AppAlert';
import { Text } from '../components/AppText';
import TapPressable from '../components/TapPressable';
import { useGameState } from '../state/GameStateContext';
import { fonts } from '../theme';

/*
 * The Weekly Deposit Bonus page (the owner's BG678 page, with NovaPlay's name): a light page with the gold pot on top, last
 * week's deposits and the bonus to receive (on Saturday only), this week's progress through every tier with a Deposit button,
 * and the rules. The tiers and the money come from the server (weeklyBonusService.ts); the admin switches it on and off.
 */

const POT = require('../../assets/weeklybonus/pot.webp');
const POT_RATIO = 400 / 1088;

const C = {
  page: '#F3F4FA',
  card: '#FFFFFF',
  ink: '#1D1D2B',
  sub: '#8E90A6',
  brown: '#7A3D00',
  orange: '#F26B1D',
  red: '#F0263F',
  green: '#1E8A45',
  greenDark: '#0B5A2A',
  track: '#D0D0D6',
  disabled: '#BFC3DC',
  ruleEdge: '#74C493',
};

const IST_MS = 5.5 * 60 * 60 * 1000;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** ₹ with thousands commas, like the page it was made from (₹1,000,000); paise only when there are some. */
function inr(n: number) {
  const whole = Math.floor(n + 1e-9);
  const paise = Math.round((n - whole) * 100);
  return `₹${String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${paise ? `.${String(paise).padStart(2, '0')}` : ''}`;
}
/** A day in India time, e.g. "Sat, 12 Dec" (the weeks and the claim day are India time on every phone). */
function day(iso: string) {
  const d = new Date(Date.parse(iso) + IST_MS);
  return `${DAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}
/** The last day of a week that ends (exclusive) at `endIso`. */
const lastDay = (endIso: string) => day(new Date(Date.parse(endIso) - 1).toISOString());

const RULES = [
  'Weekly Deposit Bonus – Terms & Conditions',
  '1. The Weekly Deposit Bonus is available to eligible members who meet the deposit requirements.',
  '2. The Weekly Deposit Bonus consists of multiple bonus tiers. Members who meet the deposit requirement for a specific tier will be eligible to claim the corresponding bonus.',
  '3. Bonus claims are available every Saturday only.',
  '4. Members must claim their Weekly Deposit Bonus on the designated Saturday. Any unclaimed bonus will be considered forfeited and cannot be claimed after the claim period has ended.',
  "5. The bonus amount will be calculated based on the member's qualifying deposits made during the applicable promotional period.",
  '6. The calculation period is from Saturday (Day 1) until Friday (Day 7), India time, and the bonus is claimed on the next Saturday.',
  '7. The bonus has to be played once before it can be withdrawn.',
  '8. NovaPlay reserves the right to review, modify, suspend, or terminate this promotion at any time.',
];

export default function WeeklyBonusScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { refreshWallet } = useGameState();
  const [view, setView] = useState<WeeklyBonusView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [history, setHistory] = useState<WeeklyBonusClaim[] | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      setView(await fetchWeeklyBonus());
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not load the page. Pull down to try again.');
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function receive() {
    if (!view?.lastWeek.claimable || claiming) return;
    setClaiming(true);
    try {
      const r = await claimWeeklyBonus();
      refreshWallet().catch(() => {});
      showAlert('Bonus received!', `${inr(r.amount)} has been added to your wallet.`, undefined, { kind: 'success', highlight: inr(r.amount) });
    } catch (err) {
      showAlert('Could not receive', err instanceof ApiClientError ? err.message : 'Please try again.');
    } finally {
      setClaiming(false);
      load();
    }
  }

  async function openHistory() {
    setHistoryOpen(true);
    setHistory(null);
    try {
      setHistory((await fetchWeeklyBonusHistory()).claims);
    } catch {
      setHistory([]);
    }
  }

  const contentW = Math.min(width, 560) - 24;
  const last = view?.lastWeek;
  const collectible = last?.claimable ? last.reward : 0;
  let note = '';
  if (view && last) {
    if (last.claimed) note = `Received ${inr(last.claimed.amount)} for ${day(last.start)} – ${lastDay(last.end)} on ${day(last.claimed.at)}.`;
    else if (last.claimable) note = 'Receive it today: it is gone after 11:59 PM tonight (India time).';
    else if (view.claimDay && view.enabled) note = "No bonus for last week. This week's deposits count for next Saturday.";
    else note = `Next claim day: ${day(view.nextClaimDay)}. This week's deposits count for it.`;
  }

  return (
    <View style={[styles.page, { paddingTop: insets.top }]} testID="weekly-bonus-screen">
      <View style={styles.header}>
        <TapPressable onPress={() => navigation.goBack()} style={styles.headerSide} accessibilityRole="button" accessibilityLabel="Back" testID="weekly-back">
          <MaterialCommunityIcons name="chevron-left" size={32} color={C.ink} />
        </TapPressable>
        {/* "Weekly deposit bonus" is 11.9 em wide in the browser: a smaller letter on a narrow phone rather than cut off */}
        <Text style={[styles.headerTitle, { fontSize: Math.max(13, Math.min(18, Math.floor(((width - 168) / 12.4) * 10) / 10)) }]} numberOfLines={1}>
          Weekly deposit bonus
        </Text>
        <TapPressable onPress={openHistory} style={[styles.headerSide, { alignItems: 'flex-end' }]} accessibilityRole="button" testID="weekly-history">
          <Text style={styles.headerLink}>History</Text>
        </TapPressable>
      </View>

      <ScrollView
        contentContainerStyle={{ alignItems: 'center', paddingBottom: insets.bottom + 28 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
            colors={[C.green]}
            tintColor={C.green}
          />
        }
      >
        <View style={{ width: contentW }}>
          <Image source={POT} style={{ width: contentW, height: contentW * POT_RATIO }} resizeMode="contain" />

          {!view && !error ? <ActivityIndicator color={C.green} style={{ marginTop: 24 }} /> : null}
          {error && !view ? <Text style={styles.error}>{error}</Text> : null}
          {view && !view.enabled ? (
            <View style={[styles.card, styles.notice]} testID="weekly-off">
              <MaterialCommunityIcons name="information-outline" size={20} color={C.brown} />
              <Text style={styles.noticeText}>The Weekly Deposit Bonus is not running right now. Please check the Promotion page for the current offers.</Text>
            </View>
          ) : null}

          {view ? (
            <>
              <View style={[styles.card, styles.summary]}>
                <Text style={styles.prevLine} testID="weekly-prev">
                  Previous period deposits : {inr(last!.deposits)}
                </Text>
                <Text style={styles.collectLine} testID="weekly-collectible">
                  Collectible rewards: {inr(collectible)}
                </Text>
                <TapPressable
                  onPress={receive}
                  disabled={!last!.claimable || claiming}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !last!.claimable || claiming }}
                  testID="weekly-receive"
                  style={{ marginTop: 12 }}
                >
                  {last!.claimable ? (
                    <LinearGradient colors={['#2FA65A', C.greenDark]} style={styles.receive}>
                      {claiming ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.receiveText}>Receive</Text>}
                    </LinearGradient>
                  ) : (
                    <View style={[styles.receive, { backgroundColor: C.disabled }]}>
                      <Text style={styles.receiveText}>Receive</Text>
                    </View>
                  )}
                </TapPressable>
                {note ? (
                  <Text style={styles.note} testID="weekly-note">
                    {note}
                  </Text>
                ) : null}
              </View>

              {view.tiers.map((t, i) => (
                <TierRow key={t.deposit} tier={t} deposits={view.week.deposits} index={i} onDeposit={() => navigation.navigate('Deposit')} />
              ))}

              <View style={styles.rulesWrap}>
                <View style={styles.rulesBox}>
                  <View style={[styles.dot, { left: 10 }]} />
                  <View style={[styles.dot, { right: 10 }]} />
                  {RULES.map((line, i) => (
                    <Text key={i} style={styles.ruleText}>
                      {line}
                    </Text>
                  ))}
                </View>
                <LinearGradient colors={['#5DB37C', '#2F7F4C']} style={styles.rulesTab}>
                  <Text style={styles.rulesTabText}>Rules</Text>
                </LinearGradient>
              </View>
            </>
          ) : null}
        </View>
      </ScrollView>

      <Modal visible={historyOpen} transparent animationType="slide" onRequestClose={() => setHistoryOpen(false)}>
        <View style={styles.sheetBack}>
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]} testID="weekly-history-sheet">
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>History</Text>
              <TapPressable onPress={() => setHistoryOpen(false)} accessibilityRole="button" accessibilityLabel="Close" testID="weekly-history-close">
                <MaterialCommunityIcons name="close" size={26} color={C.ink} />
              </TapPressable>
            </View>
            <ScrollView style={{ maxHeight: 420 }}>
              {history === null ? <ActivityIndicator color={C.green} style={{ marginVertical: 24 }} /> : null}
              {history && history.length === 0 ? <Text style={styles.empty}>No weekly bonus received yet.</Text> : null}
              {(history ?? []).map((h) => (
                <View key={h.weekKey} style={styles.historyRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.historyWeek}>
                      {day(h.weekStart)} – {lastDay(h.weekEnd)}
                    </Text>
                    <Text style={styles.historySub}>
                      Deposits {inr(h.deposits)} · received {day(h.claimedAt)}
                    </Text>
                  </View>
                  <Text style={styles.historyAmount}>+{inr(h.amount)}</Text>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// Montserrat's widths in em, measured in the browser: "Deposit: " in Bold, the amounts in ExtraBold.
const EM: Record<string, number> = { '0': 0.68, '1': 0.4, '2': 0.6, '3': 0.6, '4': 0.7, '5': 0.61, '6': 0.65, '7': 0.63, '8': 0.67, '9': 0.65, '₹': 0.73, ',': 0.28, '/': 0.41 };
const lineEms = (amounts: string) => (4.61 + [...amounts].reduce((sum, ch) => sum + (EM[ch] ?? 0.72), 0)) * 1.04;

/** One tier: reached or not, this week's deposits against it with a bar, its bonus and a Deposit button. */
function TierRow({ tier, deposits, index, onDeposit }: { tier: WeeklyTier; deposits: number; index: number; onDeposit: () => void }) {
  const done = deposits + 1e-9 >= tier.deposit;
  const pct = done ? 100 : Math.floor((deposits / tier.deposit) * 100);
  const amounts = `${inr(Math.min(deposits, tier.deposit))}/${inr(tier.deposit)}`;
  // A long line such as "₹1,200/₹1,000,000" gets a smaller letter on a narrow phone instead of being cut off.
  const [room, setRoom] = useState(0);
  const size = room > 0 ? Math.max(10.5, Math.min(14, Math.floor((room / lineEms(amounts)) * 10) / 10)) : 14;
  return (
    <View style={[styles.card, styles.tier]} testID={`weekly-tier-${index}`}>
      <View style={[styles.mark, { backgroundColor: done ? C.green : C.red }]}>
        <MaterialCommunityIcons name={done ? 'check-bold' : 'close-thick'} size={22} color="#FFFFFF" />
      </View>
      <View style={{ flex: 1, marginLeft: 14 }}>
        <View style={styles.tierLine}>
          <View style={{ flex: 1 }} onLayout={(e) => setRoom(e.nativeEvent.layout.width)}>
            <Text style={[styles.tierLabel, { fontSize: size }]} numberOfLines={1}>
              Deposit: <Text style={styles.tierAmounts}>{amounts}</Text>
            </Text>
          </View>
          <Text style={styles.tierBonus}>{inr(tier.bonus)}</Text>
        </View>
        <View style={[styles.tierLine, { marginTop: 8 }]}>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${pct}%` }]} />
            <Text style={styles.pct}>{pct}%</Text>
          </View>
          {done ? (
            <View style={[styles.depositBtn, { backgroundColor: '#BFE3CB' }]}>
              <Text style={[styles.depositText, { color: C.greenDark }]}>Completed</Text>
            </View>
          ) : (
            <TapPressable onPress={onDeposit} accessibilityRole="button" testID={`weekly-deposit-${index}`}>
              <LinearGradient colors={['#23854A', C.greenDark]} style={styles.depositBtn}>
                <Text style={styles.depositText}>Deposit</Text>
              </LinearGradient>
            </TapPressable>
          )}
        </View>
      </View>
    </View>
  );
}

const shadow = { shadowColor: '#3B3F6B', shadowOpacity: 0.12, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2 };

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.page },
  header: { height: 54, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
  headerSide: { width: 76, height: 44, justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', color: C.ink, fontFamily: fonts.extra, fontSize: 18 },
  headerLink: { color: C.sub, fontFamily: fonts.semi, fontSize: 15, paddingRight: 6 },
  error: { color: C.sub, textAlign: 'center', marginTop: 24, fontFamily: fonts.semi },
  card: { backgroundColor: C.card, borderRadius: 6, marginTop: 12, ...shadow },
  notice: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: '#FFF6E5', gap: 10 },
  noticeText: { flex: 1, color: C.brown, fontFamily: fonts.semi, fontSize: 13, lineHeight: 19 },
  summary: { padding: 14 },
  prevLine: { color: C.brown, fontFamily: fonts.extra, fontSize: 14.5 },
  collectLine: { color: C.orange, fontFamily: fonts.extra, fontSize: 14.5, marginTop: 8 },
  receive: { height: 46, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  receiveText: { color: '#FFFFFF', fontFamily: fonts.extra, fontSize: 18 },
  note: { color: C.sub, fontFamily: fonts.semi, fontSize: 12, marginTop: 10, lineHeight: 17 },
  tier: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingLeft: 14, paddingRight: 12, minHeight: 86 },
  tierLine: { flexDirection: 'row', alignItems: 'center' },
  mark: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  tierLabel: { color: C.ink, fontFamily: fonts.bold, fontSize: 14 },
  tierAmounts: { color: C.orange, fontFamily: fonts.extra },
  track: { flex: 1, height: 17, borderRadius: 9, backgroundColor: C.track, marginRight: 12, overflow: 'hidden', justifyContent: 'center' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#2FB35A', borderRadius: 9 },
  pct: { color: '#FFFFFF', fontFamily: fonts.bold, fontSize: 10.5, marginLeft: 10 },
  tierBonus: { color: C.orange, fontFamily: fonts.black, fontSize: 17, marginLeft: 8 },
  depositBtn: { width: 112, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  depositText: { color: '#FFFFFF', fontFamily: fonts.extra, fontSize: 15 },
  rulesWrap: { marginTop: 22, paddingTop: 6 },
  rulesBox: { borderWidth: 2, borderColor: C.ruleEdge, borderRadius: 12, backgroundColor: C.card, paddingTop: 48, paddingHorizontal: 16, paddingBottom: 18 },
  dot: { position: 'absolute', top: 14, width: 8, height: 8, borderRadius: 4, backgroundColor: C.ruleEdge },
  rulesTab: { position: 'absolute', top: 0, alignSelf: 'center', width: '62%', height: 42, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, alignItems: 'center', justifyContent: 'center' },
  rulesTabText: { color: '#FFFFFF', fontFamily: fonts.black, fontSize: 19 },
  ruleText: { color: '#4A4B5E', fontFamily: fonts.semi, fontSize: 13, lineHeight: 20, marginTop: 4 },
  sheetBack: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.page, borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingHorizontal: 16, paddingTop: 12 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  sheetTitle: { color: C.ink, fontFamily: fonts.extra, fontSize: 18 },
  empty: { color: C.sub, fontFamily: fonts.semi, textAlign: 'center', marginVertical: 28 },
  historyRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 6, padding: 12, marginBottom: 8, ...shadow },
  historyWeek: { color: C.ink, fontFamily: fonts.bold, fontSize: 14 },
  historySub: { color: C.sub, fontFamily: fonts.semi, fontSize: 12, marginTop: 4 },
  historyAmount: { color: C.green, fontFamily: fonts.black, fontSize: 16, marginLeft: 10 },
});
