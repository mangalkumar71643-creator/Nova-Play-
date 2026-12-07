import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Image, Linking, Modal, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { claimInviteChest, fetchInviteBonus, fetchInviteRecord, InviteBonusView, InviteChest, InviteRecordRow } from '../api/backend';
import { ApiClientError } from '../api/client';
import { showAlert } from '../components/AppAlert';
import { Text } from '../components/AppText';
import TapPressable from '../components/TapPressable';
import { useGameState } from '../state/GameStateContext';
import { fonts } from '../theme';

/*
 * The Invitation bonus page (the owner's BG678 page, with NovaPlay's name): a green header with a gift box, Invitation rules and
 * Invitation record, the player's invite QR code, link and share buttons, how many valid subordinates they have and what makes one
 * valid, and the treasure chests (1, 3, 5 … people) laid out as a snake; a chest the player has reached opens with a tap and pays
 * its bonus. Everything comes from the server (inviteBonusService.ts); the admin switches it on and off.
 */

const GIFT = require('../../assets/invitebonus/gift.webp');
const CHEST = require('../../assets/invitebonus/chest-closed.webp');
const CHEST_OPEN = require('../../assets/invitebonus/chest-open.webp');
const CHEST_RATIO = 260 / 300;
// The band the label sits on, in both chest pictures (scripts/art/invitebonus/_chestPiece.js): centre at 85/104 of the height,
// 16/104 high, from 13/120 to 107/120 of the width.
const BAND = { top: (85 - 8) / 104, h: 16 / 104, left: 13 / 120, w: 94 / 120 };
const COLS = 4;
const ARROW = 18;

const C = {
  page: '#F3F4FA',
  card: '#FFFFFF',
  ink: '#1D1D2B',
  sub: '#8E90A6',
  green: '#1E8A45',
  greenDark: '#0B5A2A',
  mint: '#F2FBF5',
  mintEdge: '#CDEFD8',
  gold: '#F5B800',
  orange: '#F26B1D',
};

const IST_MS = 5.5 * 60 * 60 * 1000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const commas = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** "50.00", "166,666.00": the chests' amounts, as on the page it was made from. */
const money2 = (n: number) => {
  const cents = Math.round(n * 100);
  return `${commas(Math.floor(cents / 100))}.${String(cents % 100).padStart(2, '0')}`;
};
/** ₹ with commas; paise only when there are some. */
const inr = (n: number) => (Math.abs(n - Math.round(n)) < 0.005 ? `₹${commas(Math.round(n))}` : `₹${money2(n)}`);
/** A day in India time, e.g. "7 Dec 2026". */
function day(iso: string) {
  const d = new Date(Date.parse(iso) + IST_MS);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
const sinceDay = (key: string) => day(`${key}T00:00:00+05:30`);

function rulesFor(v: InviteBonusView) {
  const r = v.rules;
  return [
    'Invitation bonus – Rules',
    '1. Invite friends with your invite link, QR code or invite code. They have to sign up with it.',
    `2. A friend becomes a valid subordinate when, within ${r.days} days of signing up, their total deposits reach ${inr(r.minDeposit)} and their total bets reach ${inr(r.minBets)}.`,
    '3. Each treasure chest opens when your number of valid subordinates reaches its number of people. Tap the chest to receive its bonus; every chest can be opened once, and every chest you reach pays.',
    ...(r.since ? [`4. Friends who signed up before ${sinceDay(r.since)} are not counted.`] : []),
    `${r.since ? 5 : 4}. The bonus is added to your wallet and has to be played once before it can be withdrawn.`,
    `${r.since ? 6 : 5}. Test money and banned accounts are not counted. Inviting your own extra accounts is not allowed: NovaPlay may cancel bonuses received that way.`,
    `${r.since ? 7 : 6}. NovaPlay reserves the right to review, modify, suspend, or terminate this promotion at any time.`,
  ];
}

export default function InviteBonusScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { refreshWallet } = useGameState();
  const [view, setView] = useState<InviteBonusView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [claiming, setClaiming] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [recordOpen, setRecordOpen] = useState(false);
  const [record, setRecord] = useState<InviteRecordRow[] | null>(null);

  const load = useCallback(async () => {
    try {
      setView(await fetchInviteBonus());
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

  // One gentle pulse for every chest that can be opened now.
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  async function openChest(t: InviteChest) {
    if (!view?.enabled || !t.reached || t.claimed || claiming !== null) return;
    setClaiming(t.people);
    try {
      const r = await claimInviteChest(t.people);
      refreshWallet().catch(() => {});
      showAlert('Chest opened!', `${inr(r.amount)} has been added to your wallet.`, undefined, { kind: 'success', highlight: inr(r.amount) });
    } catch (err) {
      showAlert('Could not open the chest', err instanceof ApiClientError ? err.message : 'Please try again.');
    } finally {
      setClaiming(null);
      load();
    }
  }

  async function copyLink() {
    if (!view) return;
    // "Link copied" only when the phone says it was copied (a browser can refuse)
    const ok = await Clipboard.setStringAsync(view.inviteUrl).catch(() => false);
    if (ok === false) {
      showAlert('Could not copy', `Your invite link: ${view.inviteUrl}`);
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  function share(app: 'whatsapp' | 'telegram' | 'facebook') {
    if (!view) return;
    const text = `Join me on NovaPlay! Sign up with my invite code ${view.inviteCode}:`;
    const url = view.inviteUrl;
    if (app === 'whatsapp') {
      const msg = encodeURIComponent(`${text}\n${url}`);
      Linking.openURL(`whatsapp://send?text=${msg}`).catch(() => Linking.openURL(`https://wa.me/?text=${msg}`).catch(() => {}));
    } else if (app === 'telegram') {
      Linking.openURL(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`).catch(() => {});
    } else {
      Linking.openURL(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`).catch(() => {});
    }
  }

  async function openRecord() {
    setRecordOpen(true);
    setRecord(null);
    try {
      setRecord((await fetchInviteRecord()).invitees);
    } catch {
      setRecord([]);
    }
  }

  // The chests: 4 to a row, every other row right to left, so the way through them is a snake.
  const pageW = Math.min(width, 560);
  const gridW = pageW - 24 - 28;
  const cellW = Math.floor((gridW - (COLS - 1) * ARROW) / COLS);
  const chestH = Math.round(cellW * CHEST_RATIO);
  const tiers = view?.tiers ?? [];
  const rows: (InviteChest | null)[][] = [];
  for (let i = 0; i < tiers.length; i += COLS) {
    const row: (InviteChest | null)[] = tiers.slice(i, i + COLS);
    while (row.length < COLS) row.push(null);
    rows.push(rows.length % 2 ? row.reverse() : row);
  }

  return (
    <View style={styles.page} testID="invite-bonus-screen">
      <LinearGradient colors={['#0C6230', '#2FA65A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ paddingTop: insets.top }}>
        <View style={styles.header}>
          <TapPressable onPress={() => navigation.goBack()} style={styles.headerSide} accessibilityRole="button" accessibilityLabel="Back" testID="invite-back">
            <MaterialCommunityIcons name="chevron-left" size={32} color="#FFFFFF" />
          </TapPressable>
          <Text style={styles.headerTitle} numberOfLines={1}>
            Invitation bonus
          </Text>
          <View style={styles.headerSide} />
        </View>
      </LinearGradient>
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
      >
        <LinearGradient colors={['#0C6230', '#2FA65A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.hero}>
          <View style={[styles.heroRow, { width: pageW }]}>
            <Image source={GIFT} style={{ width: 132, height: Math.round((132 * 280) / 325) }} resizeMode="contain" />
            <Text style={styles.heroText}>Invite friends to register in order to receive rewards.</Text>
          </View>
        </LinearGradient>

        <View style={{ width: pageW, alignSelf: 'center', paddingHorizontal: 12, marginTop: -54 }}>
          <View style={[styles.card, styles.twoTiles]}>
            <TapPressable style={styles.tileBtn} onPress={() => setRulesOpen(true)} accessibilityRole="button" testID="invite-rules">
              <LinearGradient colors={['#7FB8FF', '#3F7CF0']} style={styles.tileIcon}>
                <MaterialCommunityIcons name="file-document-outline" size={30} color="#FFFFFF" />
              </LinearGradient>
              <Text style={styles.tileText}>Invitation rules</Text>
            </TapPressable>
            <TapPressable style={styles.tileBtn} onPress={openRecord} accessibilityRole="button" testID="invite-record">
              <LinearGradient colors={['#6BE3B8', '#22B583']} style={styles.tileIcon}>
                <MaterialCommunityIcons name="bookmark-outline" size={30} color="#FFFFFF" />
              </LinearGradient>
              <Text style={styles.tileText}>Invitation record</Text>
            </TapPressable>
          </View>

          {error && !view ? <Text style={styles.error}>{error}</Text> : null}
          {!view && !error ? <ActivityIndicator style={{ marginTop: 30 }} color={C.green} /> : null}

          {view && !view.enabled ? (
            <View style={[styles.card, styles.notice]} testID="invite-off">
              <MaterialCommunityIcons name="information-outline" size={20} color={C.orange} />
              <Text style={styles.noticeText}>The invitation bonus is not running right now. Your friends still count, and the chests can be opened once it is back on.</Text>
            </View>
          ) : null}

          {view ? (
            <>
              <View style={[styles.card, styles.shareCard]}>
                <View style={{ alignItems: 'center' }}>
                  <View style={styles.qrBox}>
                    <Image source={{ uri: view.qrUrl }} style={{ width: 104, height: 104 }} testID="invite-qr" />
                  </View>
                  <TapPressable onPress={() => Linking.openURL(`${view.qrUrl}?download=1`).catch(() => {})} accessibilityRole="button" testID="invite-save-qr">
                    <LinearGradient colors={['#2FA65A', '#16793A']} style={styles.saveQr}>
                      <Text style={styles.saveQrText}>Save QR code</Text>
                    </LinearGradient>
                  </TapPressable>
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <TapPressable onPress={copyLink} style={styles.linkBox} accessibilityRole="button" accessibilityLabel="Copy invite link" testID="invite-copy">
                    <Text style={styles.linkText} numberOfLines={1} testID="invite-link">
                      {view.inviteUrl}
                    </Text>
                    <MaterialCommunityIcons name={copied ? 'check' : 'content-copy'} size={20} color={copied ? C.green : '#3B3D52'} />
                  </TapPressable>
                  {copied ? <Text style={styles.copied}>Link copied</Text> : null}
                  <View style={styles.shareRow}>
                    <ShareButton label="WhatsApp" color="#25D366" icon="whatsapp" onPress={() => share('whatsapp')} />
                    <ShareButton label="Telegram" color="#2AABEE" icon="send" tilt onPress={() => share('telegram')} />
                    <ShareButton label="Facebook" color="#1877F2" icon="facebook" onPress={() => share('facebook')} />
                  </View>
                </View>
              </View>

              <View style={[styles.card, { padding: 14 }]}>
                <View style={styles.validBox}>
                  <Text style={styles.validText} testID="invite-valid">
                    Valid subordinates <Text style={{ color: C.gold }}>{view.valid}</Text> players
                  </Text>
                  <TapPressable onPress={load} accessibilityRole="button" accessibilityLabel="Refresh" style={{ marginLeft: 10 }}>
                    <MaterialCommunityIcons name="refresh" size={22} color={C.green} />
                  </TapPressable>
                </View>
                <View style={styles.whatBox}>
                  <Text style={styles.whatTitle}>What is a valid subordinate?</Text>
                  <Text style={styles.whatText}>
                    Subordinates' total deposits ≥ <Text style={{ color: C.gold }}>{commas(view.rules.minDeposit)}</Text> and total bets ≥{' '}
                    <Text style={{ color: C.gold }}>{commas(view.rules.minBets)}</Text>, and within {view.rules.days} days.
                  </Text>
                </View>

                <View style={{ marginTop: 14 }}>
                  {rows.map((row, r) => (
                    <View key={r}>
                      <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                        {row.map((t, c) => (
                          <React.Fragment key={c}>
                            {c > 0 ? (
                              <View style={{ width: ARROW, height: chestH, alignItems: 'center', justifyContent: 'center' }}>
                                {t && row[c - 1] ? <MaterialCommunityIcons name={r % 2 ? 'chevron-double-left' : 'chevron-double-right'} size={20} color={C.gold} /> : null}
                              </View>
                            ) : null}
                            <View style={{ width: cellW }}>
                              {t ? (
                                <Chest
                                  tier={t}
                                  index={tiers.indexOf(t)}
                                  width={cellW}
                                  height={chestH}
                                  open={!!t.claimed}
                                  claimable={view.enabled && t.reached && !t.claimed}
                                  busy={claiming === t.people}
                                  pulse={pulse}
                                  onPress={() => openChest(t)}
                                />
                              ) : null}
                            </View>
                          </React.Fragment>
                        ))}
                      </View>
                      {r < rows.length - 1 ? (
                        <View style={{ height: 22, flexDirection: 'row', justifyContent: r % 2 ? 'flex-start' : 'flex-end' }}>
                          <View style={{ width: cellW, alignItems: 'center' }}>
                            <MaterialCommunityIcons name="chevron-double-down" size={22} color={C.gold} />
                          </View>
                        </View>
                      ) : null}
                    </View>
                  ))}
                </View>
              </View>
            </>
          ) : null}
        </View>
      </ScrollView>

      <Modal visible={rulesOpen} transparent animationType="slide" onRequestClose={() => setRulesOpen(false)}>
        <View style={styles.sheetBack}>
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 16, maxHeight: '86%' }]} testID="invite-rules-sheet">
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>Invitation rules</Text>
              <TapPressable onPress={() => setRulesOpen(false)} accessibilityRole="button" accessibilityLabel="Close" testID="invite-rules-close">
                <MaterialCommunityIcons name="close" size={26} color={C.sub} />
              </TapPressable>
            </View>
            <ScrollView>
              {view
                ? rulesFor(view).map((line, i) => (
                    <Text key={i} style={[styles.ruleText, i === 0 && { fontFamily: fonts.extra, color: C.ink }]}>
                      {line}
                    </Text>
                  ))
                : null}
              {view ? (
                <View style={styles.rulesTable}>
                  {view.tiers.map((t) => (
                    <View key={t.people} style={styles.rulesRow}>
                      <Text style={styles.rulesCell}>{commas(t.people)} valid {t.people === 1 ? 'person' : 'people'}</Text>
                      <Text style={[styles.rulesCell, { color: C.orange, fontFamily: fonts.extra }]}>{inr(t.bonus)}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={recordOpen} transparent animationType="slide" onRequestClose={() => setRecordOpen(false)}>
        <View style={styles.sheetBack}>
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 16, maxHeight: '80%' }]} testID="invite-record-sheet">
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>Invitation record</Text>
              <TapPressable onPress={() => setRecordOpen(false)} accessibilityRole="button" accessibilityLabel="Close" testID="invite-record-close">
                <MaterialCommunityIcons name="close" size={26} color={C.sub} />
              </TapPressable>
            </View>
            {view ? (
              <Text style={styles.recordSum}>
                Invited {view.invited} · Valid {view.valid}
              </Text>
            ) : null}
            {record === null ? (
              <ActivityIndicator style={{ marginVertical: 24 }} color={C.green} />
            ) : record.length === 0 ? (
              <Text style={styles.empty}>No invited friends yet. Share your link to start.</Text>
            ) : (
              <ScrollView>
                {record.map((r, i) => (
                  <RecordRow key={i} row={r} rules={view?.rules} />
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

function ShareButton({ label, color, icon, tilt, onPress }: { label: string; color: string; icon: 'whatsapp' | 'send' | 'facebook'; tilt?: boolean; onPress: () => void }) {
  return (
    <TapPressable onPress={onPress} style={{ alignItems: 'center', flex: 1 }} accessibilityRole="button" testID={`invite-share-${label.toLowerCase()}`}>
      <View style={[styles.shareIcon, { backgroundColor: color }]}>
        <MaterialCommunityIcons name={icon} size={26} color="#FFFFFF" style={tilt ? { transform: [{ rotate: '-28deg' }], marginLeft: 3, marginBottom: 2 } : undefined} />
      </View>
      <Text style={styles.shareLabel}>{label}</Text>
    </TapPressable>
  );
}

/** One treasure chest: "10 People" on its band, its bonus under it, and whether it can be opened or was opened. */
function Chest({
  tier,
  index,
  width,
  height,
  open,
  claimable,
  busy,
  pulse,
  onPress,
}: {
  tier: InviteChest;
  index: number;
  width: number;
  height: number;
  open: boolean;
  claimable: boolean;
  busy: boolean;
  pulse: Animated.Value;
  onPress: () => void;
}) {
  const label = `${commas(tier.people)} People`;
  const bandW = width * BAND.w;
  const bandH = height * BAND.h;
  // Montserrat Bold is about 0.6 em a character: the label gets a smaller letter rather than being cut off.
  const labelSize = Math.max(7, Math.min(bandH * 0.78, bandW / (label.length * 0.62)));
  const amount = money2(tier.bonus);
  const amountSize = Math.max(10, Math.min(14, width / (amount.length * 0.64)));
  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] });
  const pic = (
    <View style={{ width, height }}>
      {claimable ? <View style={[styles.glow, { width: width * 1.1, height: height * 0.9, left: -width * 0.05, top: height * 0.08, borderRadius: width * 0.5 }]} /> : null}
      <Image source={open ? CHEST_OPEN : CHEST} style={{ width, height }} />
      <View style={{ position: 'absolute', left: width * BAND.left, top: height * BAND.top, width: bandW, height: bandH, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={[styles.chestLabel, { fontSize: labelSize }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </View>
  );
  return (
    <TapPressable onPress={onPress} disabled={!claimable || busy} accessibilityRole="button" accessibilityLabel={`${label}: ${amount}`} testID={`invite-chest-${index}`}>
      {claimable ? <Animated.View style={{ transform: [{ scale }] }}>{pic}</Animated.View> : pic}
      <Text style={[styles.amount, { fontSize: amountSize }]} numberOfLines={1}>
        {amount}
      </Text>
      <View style={styles.stateSlot}>
        {busy ? (
          <ActivityIndicator size="small" color={C.green} />
        ) : claimable ? (
          <LinearGradient colors={['#2FA65A', '#16793A']} style={styles.claimPill}>
            <Text style={styles.claimText}>Claim</Text>
          </LinearGradient>
        ) : open ? (
          <Text style={styles.received}>Received</Text>
        ) : null}
      </View>
    </TapPressable>
  );
}

function RecordRow({ row, rules }: { row: InviteRecordRow; rules?: InviteBonusView['rules'] }) {
  const daysLeft = Math.max(0, Math.ceil((Date.parse(row.endsAt) - Date.now()) / 864e5));
  const badge =
    row.status === 'valid'
      ? { text: 'Valid', bg: '#DDF5E5', fg: C.greenDark }
      : row.status === 'pending'
        ? { text: `${daysLeft} day${daysLeft === 1 ? '' : 's'} left`, bg: '#FFF0DD', fg: '#B5560B' }
        : row.status === 'expired'
          ? { text: 'Time over', bg: '#ECECF2', fg: '#6E7089' }
          : { text: 'Not counted', bg: '#ECECF2', fg: '#6E7089' };
  return (
    <View style={styles.recordRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.recordName}>{row.name}</Text>
        <Text style={styles.recordSub}>Joined {day(row.joinedAt)}</Text>
        {rules ? (
          <Text style={styles.recordSub}>
            Deposit {inr(row.deposits)}/{inr(rules.minDeposit)} · Bets {inr(row.bets)}/{inr(rules.minBets)}
          </Text>
        ) : null}
      </View>
      <View style={[styles.badge, { backgroundColor: badge.bg }]}>
        <Text style={[styles.badgeText, { color: badge.fg }]}>{badge.text}</Text>
      </View>
    </View>
  );
}

const shadow = { shadowColor: '#3B3F6B', shadowOpacity: 0.12, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2 };

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.page },
  header: { height: 54, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 },
  headerSide: { width: 48, height: 44, justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', color: '#FFFFFF', fontFamily: fonts.extra, fontSize: 20 },
  hero: { paddingTop: 4, paddingBottom: 66, alignItems: 'center' },
  heroRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  heroText: { flex: 1, color: '#FFFFFF', fontFamily: fonts.bold, fontSize: 18, lineHeight: 25, marginLeft: 10 },
  error: { color: C.sub, textAlign: 'center', marginTop: 24, fontFamily: fonts.semi },
  card: { backgroundColor: C.card, borderRadius: 12, marginTop: 12, ...shadow },
  twoTiles: { flexDirection: 'row', paddingVertical: 16, marginTop: 0 },
  tileBtn: { flex: 1, alignItems: 'center' },
  tileIcon: { width: 54, height: 54, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  tileText: { color: '#6E7089', fontFamily: fonts.semi, fontSize: 14, marginTop: 8 },
  notice: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: '#FFF6E5', gap: 10 },
  noticeText: { flex: 1, color: '#7A3D00', fontFamily: fonts.semi, fontSize: 13, lineHeight: 19 },
  shareCard: { flexDirection: 'row', padding: 12, alignItems: 'flex-start' },
  qrBox: { padding: 4, backgroundColor: '#FFFFFF', borderRadius: 6, borderWidth: 1, borderColor: '#E4E5EE' },
  saveQr: { width: 112, height: 32, borderRadius: 6, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  saveQrText: { color: '#FFFFFF', fontFamily: fonts.bold, fontSize: 13 },
  linkBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#D5D6E0', borderRadius: 8, paddingHorizontal: 10, height: 40 },
  linkText: { flex: 1, color: '#3B3D52', fontFamily: fonts.semi, fontSize: 13, marginRight: 8 },
  copied: { color: C.green, fontFamily: fonts.semi, fontSize: 11, marginTop: 4 },
  shareRow: { flexDirection: 'row', marginTop: 14 },
  shareIcon: { width: 46, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  shareLabel: { color: '#3B3D52', fontFamily: fonts.semi, fontSize: 12, marginTop: 6 },
  validBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.mintEdge, backgroundColor: C.mint, borderRadius: 6, paddingVertical: 10 },
  validText: { color: C.ink, fontFamily: fonts.extra, fontSize: 16 },
  whatBox: { borderWidth: 1, borderColor: C.mintEdge, backgroundColor: C.mint, borderRadius: 6, paddingVertical: 10, paddingHorizontal: 12, marginTop: 10 },
  whatTitle: { color: C.ink, fontFamily: fonts.extra, fontSize: 14, textAlign: 'center' },
  whatText: { color: C.ink, fontFamily: fonts.bold, fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 4 },
  glow: { position: 'absolute', backgroundColor: '#FFE36B', opacity: 0.55 },
  chestLabel: { color: '#FFFFFF', fontFamily: fonts.bold, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } },
  amount: { color: C.ink, fontFamily: fonts.extra, textAlign: 'center', marginTop: 4 },
  stateSlot: { height: 24, alignItems: 'center', justifyContent: 'center' },
  claimPill: { paddingHorizontal: 12, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  claimText: { color: '#FFFFFF', fontFamily: fonts.extra, fontSize: 11 },
  received: { color: C.green, fontFamily: fonts.bold, fontSize: 11 },
  sheetBack: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.page, borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingHorizontal: 16, paddingTop: 12 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  sheetTitle: { color: C.ink, fontFamily: fonts.extra, fontSize: 18 },
  ruleText: { color: '#4A4B5E', fontFamily: fonts.semi, fontSize: 13, lineHeight: 20, marginTop: 6 },
  rulesTable: { marginTop: 12, backgroundColor: C.card, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 4, marginBottom: 8 },
  rulesRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E4E5EE' },
  rulesCell: { color: C.ink, fontFamily: fonts.semi, fontSize: 13 },
  recordSum: { color: C.sub, fontFamily: fonts.semi, fontSize: 13, marginBottom: 8 },
  empty: { color: C.sub, fontFamily: fonts.semi, textAlign: 'center', marginVertical: 28 },
  recordRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 8, padding: 12, marginBottom: 8, ...shadow },
  recordName: { color: C.ink, fontFamily: fonts.bold, fontSize: 14 },
  recordSub: { color: C.sub, fontFamily: fonts.semi, fontSize: 12, marginTop: 3 },
  badge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, marginLeft: 8 },
  badgeText: { fontFamily: fonts.bold, fontSize: 12 },
});
