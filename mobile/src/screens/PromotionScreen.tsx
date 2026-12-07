import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Image, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../components/AppText';
import { fetchPromotionPage, PromoBanner, PromoTile } from '../api/backend';
import { API_BASE_URL } from '../api/client';
import ScreenContainer from '../components/ScreenContainer';
import { colors, gradients, radius, spacing, typography } from '../theme';
import TapPressable from '../components/TapPressable';
import { DOWNLOAD_TARGET, opener } from '../utils/promoTarget';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

// The Weekly Deposit Bonus card (scripts/art/weeklybonus): with "BONUS UP TO ₹11,678" while the admin's tiers add up to that, else
// the same card without an amount.
const WEEKLY_BANNER = require('../../assets/weeklybonus/banner.webp');
const WEEKLY_BANNER_PLAIN = require('../../assets/weeklybonus/banner-plain.webp');
const WEEKLY_BANNER_AMOUNT = 11678;
// The New Invitation Bonus card (scripts/art/invitebonus): "CLAIM UP TO ₹352,632 BONUS" (all 16 ready chests together) while the
// admin's chests add up to that, else the same card without an amount.
const INVITE_BANNER = require('../../assets/invitebonus/banner.webp');
const INVITE_BANNER_PLAIN = require('../../assets/invitebonus/banner-plain.webp');
const INVITE_BANNER_AMOUNT = 352632;
// The Deposit Bonus card (scripts/art/depositbonus): names no amount; a tap opens what the admin picked (the Deposit screen by default).
const DEPOSIT_BANNER = require('../../assets/depositbonus/banner.webp');

// Each tile's colours, by its place in the grid.
const TILE_GRADIENTS: [string, string][] = [
  ['#FF9A7A', '#F0533D'],
  ['#FFD36E', '#F59B23'],
  ['#7BE0C3', '#21A985'],
  ['#FF8FA3', '#E23E5C'],
  ['#C59BFF', '#8C4DEB'],
  ['#FFA27A', '#F4683A'],
  ['#7FB8FF', '#3A7BEF'],
  ['#8FE3FF', '#2DA8E0'],
];

/**
 * The Promotion tab (in the Wallet's old place): the admin's icon grid —
 * each opening a screen — and banner cards, from panel → Promotion.
 */
export default function PromotionScreen() {
  const navigation = useNavigation<any>();
  const [tiles, setTiles] = useState<PromoTile[] | null>(null);
  const [banners, setBanners] = useState<PromoBanner[]>([]);
  const [weekly, setWeekly] = useState<{ enabled: boolean; maxBonus: number } | null>(null);
  const [invite, setInvite] = useState<{ enabled: boolean; maxBonus: number } | null>(null);
  const [depositBanner, setDepositBanner] = useState<{ enabled: boolean; target: string } | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const page = await fetchPromotionPage();
      setTiles(page.tiles);
      setBanners(page.banners);
      setWeekly(page.weeklyBonus ?? null);
      setInvite(page.inviteBonus ?? null);
      setDepositBanner(page.depositBanner ?? null);
    } catch {
      setTiles((t) => t ?? []);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const open = (key: string) => {
    switch (key) {
      case 'betting-tasks':
        return navigation.navigate('BettingTasks');
      case 'deposit-bonus':
        return navigation.navigate('Deposit');
      case 'invite':
        // the Invitation bonus page while the admin runs it, else the invite (Earn) page as before
        return invite?.enabled ? navigation.navigate('InviteBonus') : navigation.navigate('MainTabs', { screen: 'Earn' });
      case 'betting-rebate':
        return navigation.navigate('AgentRewards', { kind: 'BET' });
      case 'super-jackpot':
        return navigation.navigate('AgentJackpot');
      case 'vip':
        return navigation.navigate('MainTabs', { screen: 'Vip' });
      case 'gift-code':
        return navigation.navigate('GiftCode');
      case 'support':
        return navigation.navigate('Help');
    }
  };
  // A banner opens what the admin picked (a game, Deposit or a custom page); "Download app" banners do nothing in the app.
  const openBanner = (b: PromoBanner) => {
    if (b.buttonTarget !== DOWNLOAD_TARGET) opener(navigation, b.buttonTarget)?.();
  };

  return (
    <ScreenContainer scroll={false} contentStyle={{ paddingHorizontal: 0 }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: spacing.xl * 2 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
            colors={[colors.gold]}
            tintColor={colors.gold}
            progressBackgroundColor={colors.surface}
          />
        }
      >
        <LinearGradient colors={gradients.crimsonButton} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.header}>
          <Text style={styles.headerTitle}>Activity</Text>
          <Text style={styles.headerSub}>Please remember to follow the event page.{'\n'}We launch new player activities from time to time.</Text>
        </LinearGradient>

        {tiles === null ? <ActivityIndicator color={colors.gold} style={{ marginTop: spacing.xl }} /> : null}
        <View style={styles.grid}>
          {(tiles ?? []).map((t, i) => {
            const [a, b] = TILE_GRADIENTS[i % TILE_GRADIENTS.length];
            return (
              <TapPressable key={t.key} style={styles.tile} onPress={() => open(t.key)}>
                <LinearGradient colors={[a, b]} style={styles.tileIcon}>
                  <MaterialCommunityIcons name={t.icon as IconName} size={30} color="#FFFFFF" />
                </LinearGradient>
                <Text style={styles.tileLabel} numberOfLines={2}>
                  {t.label}
                </Text>
              </TapPressable>
            );
          })}
        </View>

        {weekly?.enabled ? (
          <TapPressable style={styles.banner} onPress={() => navigation.navigate('WeeklyBonus')} accessibilityRole="button" accessibilityLabel="Weekly Deposit Bonus" testID="promo-weekly-bonus">
            {/* the box sets the size: on the web a bundled picture would otherwise keep its own 1088 x 496 px height */}
            <View style={{ width: '100%', aspectRatio: 1088 / 496 }}>
              <Image
                source={Math.abs(weekly.maxBonus - WEEKLY_BANNER_AMOUNT) < 0.005 ? WEEKLY_BANNER : WEEKLY_BANNER_PLAIN}
                style={{ width: '100%', height: '100%' }}
                resizeMode="cover"
              />
            </View>
          </TapPressable>
        ) : null}

        {invite?.enabled ? (
          <TapPressable style={styles.banner} onPress={() => navigation.navigate('InviteBonus')} accessibilityRole="button" accessibilityLabel="New Invitation bonus" testID="promo-invite-bonus">
            <View style={{ width: '100%', aspectRatio: 1088 / 496 }}>
              <Image
                source={Math.abs(invite.maxBonus - INVITE_BANNER_AMOUNT) < 0.005 ? INVITE_BANNER : INVITE_BANNER_PLAIN}
                style={{ width: '100%', height: '100%' }}
                resizeMode="cover"
              />
            </View>
          </TapPressable>
        ) : null}

        {depositBanner?.enabled ? (
          <TapPressable
            style={styles.banner}
            onPress={() => (opener(navigation, depositBanner.target) ?? (() => navigation.navigate('Deposit')))()}
            accessibilityRole="button"
            accessibilityLabel="Deposit Bonus"
            testID="promo-deposit-banner"
          >
            <View style={{ width: '100%', aspectRatio: 1088 / 496 }}>
              <Image source={DEPOSIT_BANNER} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
            </View>
          </TapPressable>
        ) : null}

        {banners.map((b) => (
          <TapPressable key={b.id} style={styles.banner} onPress={() => openBanner(b)} accessibilityRole="button" accessibilityLabel={b.title}>
            <Image source={{ uri: `${API_BASE_URL}${b.imageUrl}` }} style={{ width: '100%', aspectRatio: b.width / b.height }} resizeMode="cover" />
          </TapPressable>
        ))}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.lg },
  headerTitle: { color: colors.goldLight, fontSize: typography.xxl, fontWeight: '900' },
  headerSub: { color: colors.textPrimary, fontSize: typography.sm, marginTop: spacing.sm, lineHeight: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: spacing.sm, paddingTop: spacing.md },
  tile: { width: '25%', alignItems: 'center', paddingVertical: spacing.sm },
  tileIcon: { width: 54, height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  tileLabel: { color: colors.textSecondary, fontSize: typography.xs, textAlign: 'center', marginTop: 6, paddingHorizontal: 2 },
  // nearly the full width (the owner found the cards small with wider margins)
  banner: { marginHorizontal: spacing.sm, marginTop: spacing.md, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
});
