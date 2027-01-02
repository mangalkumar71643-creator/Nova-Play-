import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from '../components/AppText';
import { setSoundEnabled, useSoundEnabled } from '../sound/engine';
import { withPopupSound, withTapSound } from '../sound/ui';
import { type IconName, Switch, type Theme } from './ui';

/* The windows of the premium games (menu, rules, history ...), and what stands in them. */

/** A window over the game. With `onBack` an arrow leads to the window before it. */
export function GameWindow({
  open,
  title,
  theme,
  onClose,
  onBack,
  children,
  wide = 420,
}: {
  open: boolean;
  title: string;
  theme: Theme;
  onClose: () => void;
  onBack?: () => void;
  children?: React.ReactNode;
  wide?: number;
}) {
  const { width: W, height: H } = useWindowDimensions();
  // While the window fades out it keeps showing what it showed.
  const kept = useRef<{ title: string; children: React.ReactNode; back: boolean }>({ title, children, back: !!onBack });
  if (open) kept.current = { title, children, back: !!onBack };
  const now = kept.current;
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onBack ?? onClose} statusBarTranslucent navigationBarTranslucent supportedOrientations={['portrait', 'landscape']}>
      <Pressable style={styles.scrim} onPress={onClose}>
        <Pressable style={[styles.sheet, { width: Math.min(W - 24, wide), maxHeight: H * 0.84, borderColor: theme.edge, backgroundColor: theme.back }]} onPress={() => {}}>
          <LinearGradient colors={theme.head} style={[styles.head, { borderBottomColor: theme.edge }]}>
            {now.back && (
              <Pressable onPress={withPopupSound(onBack)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back to the menu">
                <MaterialCommunityIcons name="arrow-left" size={23} color={theme.text} />
              </Pressable>
            )}
            <Text style={[styles.title, { color: theme.accent }]} numberOfLines={1}>
              {now.title}
            </Text>
            <Pressable onPress={withPopupSound(onClose)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close">
              <MaterialCommunityIcons name="close" size={23} color={theme.text} />
            </Pressable>
          </LinearGradient>
          <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.pad}>
            {now.children}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** A row of a menu. */
export const MenuRow = ({ icon, text, theme, onPress }: { icon: IconName; text: string; theme: Theme; onPress: () => void }) => (
  <Pressable
    onPress={withTapSound(onPress)}
    style={({ pressed }) => [styles.row, { backgroundColor: theme.well, borderColor: theme.panelEdge }, pressed && styles.pressed]}
    accessibilityRole="button"
    accessibilityLabel={text}
  >
    <MaterialCommunityIcons name={icon} size={21} color={theme.accent} />
    <Text style={[styles.rowText, { color: theme.text }]}>{text}</Text>
    <MaterialCommunityIcons name="chevron-right" size={21} color={theme.dim} />
  </Pressable>
);

/** The row with the switch for the sounds. */
export function SoundRow({ theme }: { theme: Theme }) {
  const sound = useSoundEnabled();
  return (
    <View style={[styles.row, { backgroundColor: theme.well, borderColor: theme.panelEdge }]}>
      <MaterialCommunityIcons name={sound ? 'volume-high' : 'volume-off'} size={21} color={theme.accent} />
      <Text style={[styles.rowText, { color: theme.text }]}>Sound</Text>
      <Switch value={sound} onChange={setSoundEnabled} label="Sound" />
    </View>
  );
}

export const Head = ({ theme, children }: { theme: Theme; children: React.ReactNode }) => <Text style={[styles.h, { color: theme.accent }]}>{children}</Text>;
export const Line = ({ theme, children }: { theme: Theme; children: React.ReactNode }) => <Text style={[styles.line, { color: theme.text }]}>{children}</Text>;

export const Step = ({ n, title, text, theme }: { n: number; title: string; text: string; theme: Theme }) => (
  <View style={styles.step}>
    <View style={[styles.stepNo, { borderColor: theme.accent, backgroundColor: theme.well }]}>
      <Text style={[styles.stepNoText, { color: theme.accent }]}>{n}</Text>
    </View>
    <View style={styles.grow}>
      <Text style={[styles.stepTitle, { color: theme.text }]}>{title}</Text>
      <Text style={[styles.line, styles.tight, { color: theme.text }]}>{text}</Text>
    </View>
  </View>
);

/** "Minimum bet      ₹10.00" */
export const Fact = ({ label, value, theme }: { label: string; value: string; theme: Theme }) => (
  <View style={[styles.fact, { backgroundColor: theme.well, borderColor: theme.panelEdge }]}>
    <Text style={[styles.factLabel, { color: theme.dim }]}>{label}</Text>
    <Text style={[styles.factValue, { color: theme.text }]}>{value}</Text>
  </View>
);

export const Code = ({ label, value, theme }: { label: string; value: string; theme: Theme }) => (
  <View style={[styles.code, { backgroundColor: theme.well, borderColor: theme.panelEdge }]}>
    <Text style={[styles.codeLabel, { color: theme.dim }]}>{label}</Text>
    <Text style={[styles.codeText, { color: theme.text }]} selectable>
      {value}
    </Text>
  </View>
);

export const Waiting = ({ failed, theme }: { failed: boolean; theme: Theme }) => (
  <View style={styles.wait}>{failed ? <Text style={[styles.dim, { color: theme.dim }]}>Could not load. Please check your internet.</Text> : <ActivityIndicator color={theme.accent} />}</View>
);
export const Nothing = ({ text, theme }: { text: string; theme: Theme }) => <Text style={[styles.dim, styles.none, { color: theme.dim }]}>{text}</Text>;

/** What `load` brings; null while it is on its way, 'failed' when it did not come. */
export function useLoaded<T>(load: () => Promise<T>, key: string): T | null | 'failed' {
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

const styles = StyleSheet.create({
  grow: { flex: 1 },
  pressed: { opacity: 0.6 },
  scrim: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.72)', alignItems: 'center', justifyContent: 'center' },
  sheet: { borderRadius: 18, borderWidth: 1.2, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 48, paddingHorizontal: 15, borderBottomWidth: 1 },
  title: { flex: 1, fontSize: 16, fontWeight: '900', letterSpacing: 0.3 },
  scroll: { flexGrow: 0 },
  pad: { padding: 13 },

  row: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 47, borderRadius: 13, borderWidth: 1, paddingHorizontal: 13, marginBottom: 7 },
  rowText: { flex: 1, fontSize: 14, fontWeight: '700' },
  h: { fontSize: 13.5, fontWeight: '900', marginTop: 6, marginBottom: 4 },
  line: { fontSize: 12.5, lineHeight: 18.5, fontWeight: '600', opacity: 0.88, marginBottom: 8 },
  tight: { marginBottom: 0 },
  step: { flexDirection: 'row', gap: 11, marginBottom: 12 },
  stepNo: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  stepNoText: { fontSize: 14, fontWeight: '900' },
  stepTitle: { fontSize: 14, fontWeight: '800', marginBottom: 2 },
  fact: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    minHeight: 42,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 6,
    marginBottom: 6,
  },
  factLabel: { fontSize: 12.5, fontWeight: '600', flexShrink: 1 },
  factValue: { fontSize: 13.5, fontWeight: '800', flexShrink: 1, textAlign: 'right' },
  code: { borderRadius: 12, borderWidth: 1, padding: 11, marginBottom: 10 },
  codeLabel: { fontSize: 11, fontWeight: '700', marginBottom: 4 },
  codeText: { fontSize: 11.5, lineHeight: 16.5, fontWeight: '600' },
  wait: { height: 130, alignItems: 'center', justifyContent: 'center' },
  dim: { fontSize: 12.5, fontWeight: '600' },
  none: { textAlign: 'center', paddingVertical: 44 },
});
