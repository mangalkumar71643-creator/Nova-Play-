import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { RouteProp, useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Easing, Image, ImageBackground, LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, PanResponder, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from '../components/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fetchHotGames } from '../api/backend';
import { API_BASE_URL } from '../api/client';
import { GAME_CATEGORIES, GameId, GameTile } from '../components/GameTile';
import { RootStackParamList } from '../navigation/types';
import { useGameState } from '../state/GameStateContext';
import { fonts } from '../theme';
import TapPressable from '../components/TapPressable';
import { opener } from '../utils/promoTarget';

const SIDE = 12;
const TILE_GAP = 10;
const GRID_PER_ROW = 3;
/** In a section's row about this many tiles show, so the next one peeks in and invites a swipe. */
const ROW_TILES_VISIBLE = 3.2;
const BANNER_ASPECT = 2.1;
const SLIDE_INTERVAL_MS = 4000;
const SLIDE_ANIM_MS = 450;
const SWIPE_DISTANCE = 40;
const TABS_HEIGHT = 58;
const GOLD = '#FFD66B';
const RED = '#E8243A';

type Banner = { id: string; title: string; width: number; height: number; imageUrl: string; buttonText?: string | null; buttonTarget?: string | null; buttonUrl?: string | null };

const DOWNLOAD_TARGET = 'DOWNLOAD';
const SHOW_DOWNLOAD_BANNERS = Platform.OS === 'web';
const GAME_SCREENS = new Set<string>(GAME_CATEGORIES.flatMap((c) => c.games));

/** The Hot section: the 10 most played games, from the server; this order until it answers. */
const HOT_ID = 'hot';
const HOT_COUNT = 10;
const DEFAULT_HOT: GameId[] = ['Aviator', 'Mines', 'ChickenRoad', 'WinGo', 'TeenPatti', 'AndarBahar', 'DragonTiger', 'Dice', 'Plinko', 'Slot'];
const CATEGORY_IDS = [HOT_ID, ...GAME_CATEGORIES.map((c) => c.id)];
type Section = { id: string; title: string; games: GameId[]; hot?: boolean };

/**
 * The "Category Slider" banners set up in the admin panel, sliding by
 * themselves every few seconds; players can swipe too. A banner whose
 * button is set to a game opens it when tapped.
 */
function CategoryBanners({ width }: { width: number }) {
  const navigation = useNavigation();
  const [banners, setBanners] = useState<Banner[]>([]);

  // Fetched each time the screen is shown and when the app comes back to the
  // front, so banners added in the admin panel appear without a restart.
  const load = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/popups?kind=CATEGORY_SLIDER`);
      if (!res.ok) return;
      const rows: Banner[] = (await res.json()).filter((r: Banner) => SHOW_DOWNLOAD_BANNERS || r.buttonTarget !== DOWNLOAD_TARGET);
      setBanners((prev) => (JSON.stringify(prev) === JSON.stringify(rows) ? prev : rows));
    } catch {
      // Keep whatever was showing if the server can't be reached.
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && load());
    return () => sub.remove();
  }, [load]);

  const n = banners.length;
  // Pages are [last, ...banners, first] so sliding past either end wraps with no jump; pos 1..n is real.
  const pages = n > 1 ? [banners[n - 1], ...banners, banners[0]] : banners;
  const [pos, setPos] = useState(1);
  const [dragging, setDragging] = useState(false);
  const offset = useRef(new Animated.Value(-width)).current;
  const posRef = useRef(1);
  const widthRef = useRef(width);
  widthRef.current = width;
  const height = Math.round(width / BANNER_ASPECT);

  const goTo = useCallback(
    (target: number) => {
      Animated.timing(offset, { toValue: -target * widthRef.current, duration: SLIDE_ANIM_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(() => {
        const settled = target > n ? 1 : target < 1 ? n : target;
        offset.setValue(-settled * widthRef.current);
        posRef.current = settled;
        setPos(settled);
      });
    },
    [n, offset],
  );

  useEffect(() => {
    posRef.current = 1;
    setPos(1);
    offset.setValue(n > 1 ? -width : 0);
  }, [n, width, offset]);

  useEffect(() => {
    if (n < 2 || dragging) return;
    const t = setTimeout(() => goTo(posRef.current + 1), SLIDE_INTERVAL_MS);
    return () => clearTimeout(t);
  }, [pos, n, dragging, goTo]);

  const goToRef = useRef(goTo);
  goToRef.current = goTo;
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderGrant: () => {
        offset.stopAnimation();
        setDragging(true);
      },
      onPanResponderMove: (_e, g) => offset.setValue(-posRef.current * widthRef.current + g.dx),
      onPanResponderRelease: (_e, g) => {
        setDragging(false);
        goToRef.current(posRef.current + (g.dx < -SWIPE_DISTANCE ? 1 : g.dx > SWIPE_DISTANCE ? -1 : 0));
      },
      onPanResponderTerminate: () => {
        setDragging(false);
        goToRef.current(posRef.current);
      },
    }),
  ).current;

  if (n === 0) return null;

  // A banner opens what the admin picked: a game, Deposit or a custom page (a "Download app" banner, website only, its link).
  const openerOf = (b: Banner) => opener(navigation, b.buttonTarget, b.buttonUrl);
  const active = (pos - 1 + n) % n;

  return (
    <View style={{ width, height: height + 16, marginTop: 4 }}>
      <View style={[styles.bannerFrame, { width, height }]} {...(n > 1 ? pan.panHandlers : {})}>
        <Animated.View style={{ flexDirection: 'row', width: width * pages.length, height, transform: [{ translateX: offset }] }}>
          {pages.map((b, i) => (
            <TapPressable key={`${b.id}-${i}`} onPress={() => openerOf(b)?.()} disabled={!openerOf(b)} style={{ width, height }} accessibilityLabel={b.title}>
              <Image source={{ uri: `${API_BASE_URL}${b.imageUrl}` }} style={{ width, height }} resizeMode="cover" />
              {!!b.buttonText && (
                <LinearGradient colors={['#FF5A5A', RED, '#9A0A1A']} style={styles.bannerButton}>
                  <Text style={styles.bannerButtonText} numberOfLines={1}>
                    {b.buttonText}
                  </Text>
                </LinearGradient>
              )}
            </TapPressable>
          ))}
        </Animated.View>
      </View>
      {n > 1 && (
        <View style={styles.dots} pointerEvents="none">
          {banners.map((b, i) => (
            <View key={b.id} style={[styles.dot, i === active && styles.dotActive]} />
          ))}
        </View>
      )}
    </View>
  );
}

/**
 * The game lobby, opened from a category banner on Home: the admin's category
 * banners at the top, a tab for every category (the tapped one picked), and
 * every category's games below, each in its own swipeable row. Tapping a tab
 * jumps to that category; scrolling moves the picked tab along.
 */
/** A Hot game's place in the list ("TOP 1"…), over the top-right of its tile (icons carry NEW/HOT on the left). */
function HotRank({ rank, children }: { rank: number; children: React.ReactNode }) {
  if (!rank) return <>{children}</>;
  const top3 = rank <= 3;
  return (
    <View>
      {children}
      <LinearGradient
        colors={top3 ? ['#FFE48A', '#F0B93D', '#B8862A'] : ['#FF7A45', '#C8331A']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.rankBadge}
        pointerEvents="none"
      >
        <MaterialCommunityIcons name={top3 ? 'crown' : 'fire'} size={11} color={top3 ? '#5C3A0E' : '#FFF3C4'} />
        <Text style={[styles.rankText, top3 && { color: '#5C3A0E' }]}>TOP {rank}</Text>
      </LinearGradient>
    </View>
  );
}

export default function GameCategoryScreen() {
  const navigation = useNavigation();
  const route = useRoute<RouteProp<RootStackParamList, 'GameCategory'>>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { coins, refreshWallet } = useGameState();
  // Back from a game (maybe in the middle of a round): the balance is read again, as on Home.
  useFocusEffect(
    useCallback(() => {
      refreshWallet().catch(() => {});
    }, [refreshWallet])
  );
  const requested = route.params?.categoryId;
  const startId = requested && CATEGORY_IDS.includes(requested) ? requested : CATEGORY_IDS[0];
  const [hotIds, setHotIds] = useState<GameId[]>(DEFAULT_HOT);
  useEffect(() => {
    fetchHotGames()
      .then(({ games }) => {
        const top = games.map((g) => g.key).filter((k): k is GameId => GAME_SCREENS.has(k));
        // Always ten: fill any gap from the default list.
        setHotIds([...new Set([...top, ...DEFAULT_HOT])].slice(0, HOT_COUNT));
      })
      .catch(() => {});
  }, []);
  const categories = useMemo<Section[]>(() => [{ id: HOT_ID, title: 'Hot', games: hotIds, hot: true }, ...GAME_CATEGORIES], [hotIds]);
  const [activeId, setActiveId] = useState(startId);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ [startId]: false });

  const scrollRef = useRef<ScrollView>(null);
  const tabsRef = useRef<ScrollView>(null);
  // Heights of the banner block and of each category section. A section's top is worked out by
  // adding up what's above it: onLayout reports a view's size changing, but not a view being
  // pushed down when something above it grows (banners loading, a section opened to "All").
  const [bannerH, setBannerH] = useState(0);
  const sectionH = useRef<Record<string, number>>({});
  const openedAt = useRef(Date.now());
  const tabX = useRef<Record<string, { x: number; w: number }>>({});
  const jumpedToStart = useRef(false);
  // While a tab tap scrolls the page, the scroll handler leaves the picked tab alone.
  const jumping = useRef(false);
  // The page scrolls no further than its last games; a tab near the end goes as far as that allows.
  const contentH = useRef(0);
  const viewH = useRef(0);

  const contentWidth = width - SIDE * 2;
  const rowTile = Math.floor((contentWidth - TILE_GAP * 3) / ROW_TILES_VISIBLE);
  const gridTile = Math.floor((contentWidth - TILE_GAP * (GRID_PER_ROW - 1)) / GRID_PER_ROW);

  const showTab = useCallback(
    (id: string) => {
      const t = tabX.current[id];
      if (t) tabsRef.current?.scrollTo({ x: Math.max(0, t.x - (width - t.w) / 2), animated: true });
    },
    [width],
  );

  const sectionTop = useCallback(
    (id: string) => {
      let y = bannerH + TABS_HEIGHT;
      for (const c of categories) {
        if (c.id === id) return y;
        y += sectionH.current[c.id] ?? 0;
      }
      return y;
    },
    [bannerH, categories],
  );

  const jumpTo = useCallback(
    (id: string, animated = true) => {
      const y = sectionTop(id);
      jumping.current = true;
      setActiveId(id);
      showTab(id);
      // The tabs stick at the top, so the section's top goes just under them (or as near as the end allows).
      const maxY = contentH.current ? Math.max(0, contentH.current - viewH.current) : Number.POSITIVE_INFINITY;
      scrollRef.current?.scrollTo({ y: Math.min(maxY, Math.max(0, y - TABS_HEIGHT)), animated });
      setTimeout(() => (jumping.current = false), animated ? 600 : 80);
    },
    [showTab, sectionTop],
  );

  const onSectionLayout = (id: string) => (e: LayoutChangeEvent) => {
    sectionH.current[id] = e.nativeEvent.layout.height;
    // Open on the tapped category once every section has been laid out.
    if (!jumpedToStart.current && categories.every((c) => sectionH.current[c.id] !== undefined)) {
      jumpedToStart.current = true;
      if (startId !== categories[0].id) setTimeout(() => jumpTo(startId, false), 30);
    }
  };

  // Banners that arrive just after the screen opens push everything down; keep the tapped category in view.
  useEffect(() => {
    if (jumpedToStart.current && startId !== categories[0].id && Date.now() - openedAt.current < 4000) jumpTo(startId, false);
    // Only when the banner block changes size.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bannerH]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (jumping.current) return;
    const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
    const y = contentOffset.y + TABS_HEIGHT + 24;
    let current = categories[0].id;
    for (const c of categories) if (sectionTop(c.id) <= y) current = c.id;
    // At the very end the last category can't reach the top, so it counts as the one in view.
    if (contentOffset.y > 0 && contentOffset.y + layoutMeasurement.height >= contentSize.height - 8) current = categories[categories.length - 1].id;
    if (current !== activeId) {
      setActiveId(current);
      showTab(current);
    }
  };

  return (
    <ImageBackground source={require('../../assets/home-background.webp')} style={styles.fill} resizeMode="cover">
      {/* Top bar */}
      <View style={[styles.topBar, { paddingTop: insets.top + 6 }]}>
        <TapPressable onPress={() => navigation.goBack()} style={styles.back} hitSlop={8} accessibilityLabel="Back">
          <MaterialCommunityIcons name="chevron-left" size={26} color={GOLD} />
        </TapPressable>
        <Text style={styles.topTitle}>GAMES</Text>
        <TapPressable onPress={() => (navigation as any).navigate('MainTabs', { screen: 'Wallet' })} style={styles.balance} accessibilityLabel="Wallet">
          <MaterialCommunityIcons name="wallet" size={16} color={GOLD} />
          <Text style={styles.balanceText}>₹{coins.toLocaleString('en-IN')}</Text>
        </TapPressable>
      </View>

      <ScrollView nestedScrollEnabled
        ref={scrollRef}
        stickyHeaderIndices={[1]}
        onScroll={onScroll}
        scrollEventThrottle={32}
        onLayout={(e) => (viewH.current = e.nativeEvent.layout.height)}
        onContentSizeChange={(_, h) => (contentH.current = h)}
        // Just a little room under the last games, no empty screen below them.
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ paddingHorizontal: SIDE }} onLayout={(e) => setBannerH(e.nativeEvent.layout.height)}>
          <CategoryBanners width={contentWidth} />
        </View>

        {/* Category tabs (stick to the top while the games scroll) */}
        <View style={styles.tabsWrap}>
          <ScrollView ref={tabsRef} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: SIDE, gap: 8, alignItems: 'center' }}>
            {categories.map((c) => {
              const on = c.id === activeId;
              return (
                <TapPressable
                  key={c.id}
                  onPress={() => jumpTo(c.id)}
                  onLayout={(e) => (tabX.current[c.id] = { x: e.nativeEvent.layout.x, w: e.nativeEvent.layout.width })}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={c.title}
                >
                  <LinearGradient
                    colors={c.hot ? (on ? ['#FFB347', '#FF5A1F', '#B8270A'] : ['#4A1A08', '#26080A']) : on ? ['#FF5A6A', RED, '#8A0A16'] : ['#3A0A10', '#22060A']}
                    style={[styles.tab, on && styles.tabOn, c.hot && styles.tabHot]}
                  >
                    {c.hot ? <MaterialCommunityIcons name="fire" size={20} color={on ? '#FFF3C4' : '#FF8A3D'} /> : null}
                    <Text style={[styles.tabText, on && styles.tabTextOn]}>{c.title}</Text>
                  </LinearGradient>
                </TapPressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Every category's games */}
        {categories.map((c) => {
          const open = !!expanded[c.id];
          return (
            <View key={c.id} onLayout={onSectionLayout(c.id)} style={styles.section}>
              <View style={styles.sectionHead}>
                {c.hot ? <MaterialCommunityIcons name="fire" size={26} color="#FF6A2B" style={{ marginLeft: -4 }} /> : <View style={styles.diamond} />}
                <Text style={styles.sectionTitle}>
                  {c.hot ? 'Hot Games' : c.title}
                  {c.hot ? <Text style={styles.hotSub}>{'  '}Most played</Text> : null}
                </Text>
                <TapPressable onPress={() => setExpanded((e) => ({ ...e, [c.id]: !open }))} hitSlop={8} style={styles.allBtn} accessibilityLabel={`${open ? 'Show fewer' : 'Show all'} ${c.title}`}>
                  <Text style={styles.allText}>{open ? 'Less' : `All ${c.games.length}`}</Text>
                  <MaterialCommunityIcons name={open ? 'chevron-up' : 'chevron-right'} size={20} color={GOLD} />
                </TapPressable>
              </View>
              {open ? (
                <View style={[styles.grid, { paddingHorizontal: SIDE }]}>
                  {c.games.map((id, i) => (
                    <HotRank key={id} rank={c.hot ? i + 1 : 0}>
                      <GameTile id={id} size={gridTile} />
                    </HotRank>
                  ))}
                </View>
              ) : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: SIDE, gap: TILE_GAP }}>
                  {c.games.map((id, i) => (
                    <HotRank key={id} rank={c.hot ? i + 1 : 0}>
                      <GameTile id={id} size={rowTile} />
                    </HotRank>
                  ))}
                </ScrollView>
              )}
            </View>
          );
        })}
      </ScrollView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#120204' },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: SIDE, paddingBottom: 8, backgroundColor: 'rgba(21,17,18,0.96)' },
  back: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(20,4,6,0.85)', borderWidth: 1.2, borderColor: 'rgba(255,214,107,0.6)' },
  topTitle: { flex: 1, color: '#FFF4DC', fontSize: 17, fontFamily: fonts.black, letterSpacing: 3 },
  balance: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: 'rgba(40,6,10,0.9)',
    borderWidth: 1.2,
    borderColor: 'rgba(255,214,107,0.55)',
  },
  balanceText: { color: '#FFFFFF', fontSize: 13.5, fontFamily: fonts.extra },
  bannerFrame: { borderRadius: 16, overflow: 'hidden', borderWidth: 1.5, borderColor: 'rgba(255,214,107,0.45)', backgroundColor: '#2A0408' },
  bannerButton: { position: 'absolute', right: 10, bottom: 10, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, borderWidth: 1.5, borderColor: '#FFE0A0' },
  bannerButtonText: { color: '#FFFFFF', fontSize: 12, fontFamily: fonts.extra, letterSpacing: 0.5 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 5, marginTop: 7 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.25)' },
  dotActive: { width: 18, backgroundColor: RED },
  tabsWrap: { height: TABS_HEIGHT, justifyContent: 'center', backgroundColor: 'rgba(18,2,4,0.94)' },
  tab: { height: 42, paddingHorizontal: 18, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1.2, borderColor: 'rgba(255,255,255,0.08)' },
  tabOn: { borderColor: '#FF9AA6' },
  tabText: { color: '#C88A90', fontSize: 13.5, fontFamily: fonts.extra, letterSpacing: 0.4 },
  tabTextOn: { color: '#FFF4DC', textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 4 },
  section: { paddingTop: 14 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: SIDE + 4, marginBottom: 10 },
  tabHot: { flexDirection: 'row', gap: 6, borderColor: 'rgba(255,160,90,0.45)' },
  hotSub: { color: '#FF9A5C', fontSize: 11.5, fontFamily: fonts.semi },
  rankBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,248,220,0.85)',
  },
  rankText: { color: '#FFF3C4', fontSize: 9, fontFamily: fonts.black, letterSpacing: 0.3 },
  diamond: { width: 11, height: 11, backgroundColor: RED, transform: [{ rotate: '45deg' }], borderRadius: 2 },
  sectionTitle: { flex: 1, color: '#FFE8EA', fontSize: 17, fontFamily: fonts.bold, letterSpacing: 0.3 },
  allBtn: { flexDirection: 'row', alignItems: 'center' },
  allText: { color: GOLD, fontSize: 14, fontFamily: fonts.extra },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: TILE_GAP },
});
