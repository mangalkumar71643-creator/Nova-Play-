import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, type ImageSourcePropType, Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { Text, TextInput } from '../components/AppText';
import { withTapSound } from '../sound/ui';
import { fitSize, sum, widthOf } from './fmt';

/* The buttons, switches and bars that the premium games share; every game gives them its own colours. */

export type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

export interface Theme {
  /** The page behind everything. */
  back: string;
  head: readonly [string, string];
  /** The thin lines of the header and the windows. */
  edge: string;
  panel: readonly [string, string, string];
  panelEdge: string;
  /** What is sunk into a panel: numbers that can be typed, lists. */
  well: string;
  accent: string;
  text: string;
  dim: string;
}

// ---------------------------------------------------------------- the 3D button
type Tone = { face: readonly [string, string, string]; lip: string; rim: string; ink: string };
/** Face from above to below, the dark edge it stands on, the bright line round it, the colour of its words. */
export const TONES = {
  green: { face: ['#7CF05E', '#2FBE1F', '#17830F'], lip: '#0B4A07', rim: '#D2FFC0', ink: '#FFFFFF' },
  gold: { face: ['#FFE98A', '#FFB522', '#E07C08'], lip: '#7C3B02', rim: '#FFF7D2', ink: '#FFFFFF' },
  red: { face: ['#FF8A7A', '#E5283C', '#9E0B22'], lip: '#4F0410', rim: '#FFD0CC', ink: '#FFFFFF' },
  blue: { face: ['#7CD2FF', '#1F86F2', '#0B4DB4'], lip: '#062764', rim: '#D3F0FF', ink: '#FFFFFF' },
  violet: { face: ['#CDA0FF', '#8A3DF0', '#571AB0'], lip: '#2C0A62', rim: '#EBD8FF', ink: '#FFFFFF' },
  cyan: { face: ['#A0FBFF', '#17C6DC', '#0880A0'], lip: '#044356', rim: '#E2FEFF', ink: '#FFFFFF' },
  pink: { face: ['#FFA4DC', '#F0309E', '#A80C68'], lip: '#580434', rim: '#FFDDF2', ink: '#FFFFFF' },
  grey: { face: ['#5A6070', '#3D424F', '#2B2F3A'], lip: '#14161C', rim: '#7C8496', ink: '#C9CEDA' },
  wait: { face: ['#54431F', '#3A2E16', '#281F0F'], lip: '#120D05', rim: '#C69A3E', ink: '#FFE9B8' },
  won: { face: ['#2C9A3A', '#17692A', '#0D4519'], lip: '#062A0C', rim: '#FFD95A', ink: '#FFFFFF' },
  lost: { face: ['#52303A', '#382028', '#27151B'], lip: '#12080B', rim: '#98505E', ink: '#E8C9CE' },
} as const satisfies Record<string, Tone>;
export type ToneName = keyof typeof TONES;
export const LIP = 4;

/** A button that stands out of the page: a bright rim, a gloss on its upper half, a dark edge below it; it sinks when it is pressed. */
export const Button3D = memo(function Button3D({
  tone,
  onPress,
  label,
  height,
  radius = 14,
  live = false,
  style,
  testID,
  children,
  hitSlop,
}: {
  tone: ToneName;
  /** undefined: it cannot be pressed now. */
  onPress?: () => void;
  label: string;
  height: number;
  radius?: number;
  /** It asks to be pressed: a light runs over it. */
  live?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  children?: React.ReactNode;
  hitSlop?: number;
}) {
  const t = TONES[tone];
  const shine = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!live) {
      shine.stopAnimation();
      shine.setValue(0);
      return;
    }
    const run = Animated.loop(Animated.timing(shine, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.quad), useNativeDriver: true, isInteraction: false }));
    run.start();
    return () => run.stop();
  }, [live, shine]);
  const [wide, setWide] = useState(200);
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      testID={testID}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !onPress }}
      onLayout={live ? (e) => setWide(e.nativeEvent.layout.width) : undefined}
      style={style}
    >
      {({ pressed }) => (
        <View style={[styles.lip, { height, borderRadius: radius, backgroundColor: t.lip }]}>
          <View style={[styles.face, { height: height - LIP, borderRadius: radius, borderColor: t.rim, transform: [{ translateY: pressed ? LIP - 1 : 0 }] }]}>
            <LinearGradient colors={t.face} style={StyleSheet.absoluteFill} />
            <LinearGradient
              colors={['rgba(255, 255, 255, 0.5)', 'rgba(255, 255, 255, 0.06)']}
              style={[styles.gloss, { borderRadius: radius - 4, height: Math.round((height - LIP) * 0.44) }]}
              pointerEvents="none"
            />
            {live && (
              <Animated.View
                pointerEvents="none"
                style={[styles.shine, { transform: [{ translateX: shine.interpolate({ inputRange: [0, 0.75, 1], outputRange: [-50, wide + 30, wide + 30] }) }, { rotate: '18deg' }] }]}
              />
            )}
            {children}
          </View>
        </View>
      )}
    </Pressable>
  );
});

/** The words on a button, with a soft dark edge so that they read on every colour. */
export const Word = ({ children, size, color = '#FFFFFF', line, testID }: { children: React.ReactNode; size: number; color?: string; line?: number; testID?: string }) => (
  <Text style={[styles.word, { color, fontSize: size, lineHeight: line ?? Math.round(size * 1.24) }]} numberOfLines={1} testID={testID}>
    {children}
  </Text>
);

// ---------------------------------------------------------------- small controls
/** A round button with an icon. */
export function RoundButton({
  icon,
  onPress,
  label,
  size = 34,
  theme,
  tone,
  disabled,
  testID,
}: {
  icon: IconName;
  onPress: () => void;
  label: string;
  size?: number;
  theme: Theme;
  tone?: ToneName;
  disabled?: boolean;
  testID?: string;
}) {
  const t = tone ? TONES[tone] : null;
  return (
    <Pressable
      onPress={withTapSound(onPress)}
      disabled={disabled}
      hitSlop={6}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', borderWidth: 1, borderColor: t ? t.rim : theme.edge }, (pressed || disabled) && styles.pressed]}
    >
      <LinearGradient colors={t ? t.face : ['rgba(255, 255, 255, 0.24)', 'rgba(255, 255, 255, 0.07)']} style={styles.middle}>
        <MaterialCommunityIcons name={icon} size={size * 0.62} color={t ? t.ink : theme.text} />
      </LinearGradient>
    </Pressable>
  );
}

/** An on/off switch. */
export function Switch({ value, onChange, label, color = '#2FBE1F', disabled }: { value: boolean; onChange: (next: boolean) => void; label: string; color?: string; disabled?: boolean }) {
  const v = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: value ? 1 : 0, duration: 160, useNativeDriver: true }).start();
  }, [v, value]);
  return (
    <Pressable
      onPress={withTapSound(() => onChange(!value))}
      disabled={disabled}
      hitSlop={9}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      style={[styles.switch, value && { backgroundColor: color, borderColor: 'rgba(255, 255, 255, 0.55)' }, disabled && styles.pressed]}
    >
      <Animated.View style={[styles.thumb, { transform: [{ translateX: Animated.multiply(v, 16) }] }]} />
    </Pressable>
  );
}

/** "− 10.00 +": the steps, or a tap on the number to type it. Stakes are whole rupees. */
export function StakeBox({
  value,
  min,
  max,
  step,
  width,
  height = 36,
  theme,
  onChange,
  disabled,
  testID,
  tone,
}: {
  value: number;
  min: number;
  max: number;
  /** What one tap changes it by; or a list of amounts to go through. */
  step: number | readonly number[];
  width: number;
  height?: number;
  theme: Theme;
  onChange: (n: number) => void;
  disabled?: boolean;
  testID?: string;
  tone?: ToneName;
}) {
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? (value >= 100000 ? value.toLocaleString('en-IN') : sum(value));
  const commit = () => setText(null);
  const less = () => {
    if (typeof step === 'number') return Math.max(min, value - step);
    const below = step.filter((s) => s < value && s >= min);
    return below.length ? below[below.length - 1] : min;
  };
  const more = () => {
    if (typeof step === 'number') return Math.min(max, value + step);
    const above = step.find((s) => s > value && s <= max);
    return above ?? max;
  };
  const round = height - 8;
  return (
    <View style={[styles.well, { width, height, borderRadius: height / 2, backgroundColor: theme.well, borderColor: theme.panelEdge }]}>
      <RoundButton icon="minus" label="Less" size={round} theme={theme} tone={tone} disabled={disabled} onPress={() => onChange(less())} />
      <TextInput
        testID={testID}
        style={[styles.input, { color: theme.text, height, fontSize: fitSize(shown || '0', width - 2 * round - 22, 16.5) }]}
        value={shown}
        editable={!disabled}
        onFocus={() => setText(String(value))}
        onChangeText={(t) => {
          const digits = t.replace(/[^0-9]/g, '');
          const typed = parseInt(digits, 10);
          setText(digits);
          // It counts at once, so that the button always shows, and bets, the same amount.
          onChange(Number.isFinite(typed) ? Math.min(max, Math.max(min, typed)) : min);
        }}
        onBlur={commit}
        onSubmitEditing={commit}
        keyboardType="number-pad"
        returnKeyType="done"
        selectTextOnFocus
        textAlign="center"
        underlineColorAndroid="transparent"
        accessibilityLabel="Bet amount"
      />
      <RoundButton icon="plus" label="More" size={round} theme={theme} tone={tone} disabled={disabled} onPress={() => onChange(more())} />
    </View>
  );
}

/** Ready amounts; the chosen one is lit. */
export const Chips = memo(function Chips({
  values,
  value,
  theme,
  onPick,
  height = 26,
  disabled,
  label = (v) => v.toLocaleString('en-IN'),
}: {
  values: readonly number[];
  value: number;
  theme: Theme;
  onPick: (v: number) => void;
  height?: number;
  disabled?: boolean;
  label?: (v: number) => string;
}) {
  return (
    <View style={styles.chips}>
      {values.map((v) => {
        const on = v === value;
        return (
          <Pressable
            key={v}
            onPress={withTapSound(() => onPick(v))}
            disabled={disabled}
            hitSlop={{ top: 3, bottom: 3 }}
            accessibilityRole="button"
            accessibilityLabel={`Bet ${v}`}
            accessibilityState={{ selected: on }}
            style={({ pressed }) => [
              styles.chip,
              { height, minWidth: widthOf(label(v)) * 12 + 5, borderRadius: height / 2, backgroundColor: theme.well, borderColor: on ? theme.accent : theme.panelEdge },
              (pressed || disabled) && styles.pressed,
            ]}
          >
            {on && <LinearGradient colors={['rgba(255, 255, 255, 0.24)', 'rgba(255, 255, 255, 0.05)']} style={StyleSheet.absoluteFill} />}
            <Text style={[styles.chipText, { color: on ? theme.accent : theme.text, fontSize: height > 27 ? 13 : 12 }]} numberOfLines={1}>
              {label(v)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
});

/** Words side by side in a dark bar; a lighter one slides under the chosen word. */
export const Tabs = memo(function Tabs<T extends string>({
  items,
  value,
  onChange,
  width,
  height = 32,
  fontSize = 13,
  theme,
  disabled,
}: {
  items: readonly { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
  width: number;
  height?: number;
  fontSize?: number;
  theme: Theme;
  disabled?: boolean;
}) {
  const at = Math.max(
    0,
    items.findIndex((i) => i.key === value),
  );
  const v = useRef(new Animated.Value(at)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: at, duration: 190, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [at, v]);
  const one = (width - 6) / items.length;
  return (
    <View style={[styles.tabs, { width, height, borderRadius: height / 2, backgroundColor: theme.well, borderColor: theme.panelEdge }, disabled && styles.pressed]}>
      <Animated.View
        style={{
          position: 'absolute',
          left: 2,
          top: 2,
          width: one,
          height: height - 6,
          borderRadius: height / 2,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: theme.accent,
          transform: [{ translateX: Animated.multiply(v, one) }],
        }}
      >
        <LinearGradient colors={['rgba(255, 255, 255, 0.26)', 'rgba(255, 255, 255, 0.06)']} style={StyleSheet.absoluteFill} />
      </Animated.View>
      {items.map((i) => (
        <Pressable
          key={i.key}
          onPress={withTapSound(() => onChange(i.key))}
          disabled={disabled}
          style={styles.tab}
          hitSlop={{ top: 5, bottom: 5 }}
          accessibilityRole="tab"
          accessibilityState={{ selected: i.key === value }}
          accessibilityLabel={i.label}
        >
          <Text style={{ color: i.key === value ? theme.accent : theme.dim, fontSize, fontWeight: '800' }} numberOfLines={1}>
            {i.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}) as <T extends string>(p: {
  items: readonly { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
  width: number;
  height?: number;
  fontSize?: number;
  theme: Theme;
  disabled?: boolean;
}) => React.ReactElement;

// ---------------------------------------------------------------- the bar on top
export const HEAD = 50;
/** Back, the game's name, the money (a tap on it leads to Deposit) and the menu. */
export const GameHeader = memo(function GameHeader({
  theme,
  logo,
  top,
  width,
  balance,
  onBack,
  onDeposit,
  onMenu,
  testID,
}: {
  theme: Theme;
  logo: { src: ImageSourcePropType; aspect: number; label: string };
  /** The room of the phone's own bar above it. */
  top: number;
  width: number;
  balance: number;
  onBack: () => void;
  onDeposit: () => void;
  onMenu: () => void;
  testID?: string;
}) {
  const text = `₹${sum(balance)}`;
  const slim = width < 400;
  const size = fitSize(text, Math.min(132, width * 0.3), slim ? 13 : 15);
  // all that the money leaves, so that a long name can be read on a small phone too
  const logoW = Math.min(190, width - 2 * 34 - 4 * 8 - 16 - (slim ? 37 : 49) - widthOf(text) * size);
  const logoH = Math.min(34, logoW / logo.aspect);
  return (
    <LinearGradient colors={theme.head} style={[styles.header, { height: top + HEAD, paddingTop: top, borderBottomColor: theme.edge }]}>
      <RoundButton icon="chevron-left" label="Back" onPress={onBack} theme={theme} />
      <Image source={logo.src} style={{ width: logoH * logo.aspect, height: logoH }} resizeMode="contain" fadeDuration={0} accessibilityLabel={logo.label} />
      <View style={styles.grow} />
      <Pressable
        onPress={withTapSound(onDeposit)}
        hitSlop={5}
        accessibilityRole="button"
        accessibilityLabel="Deposit"
        style={({ pressed }) => [styles.purse, slim && styles.purseSlim, { borderColor: theme.accent, backgroundColor: theme.well }, pressed && styles.pressed]}
      >
        <Text style={[styles.balance, { color: theme.text, fontSize: size }]} numberOfLines={1} testID={testID}>
          {text}
        </Text>
        <LinearGradient colors={TONES.green.face} style={[styles.add, slim && styles.addSlim]}>
          <MaterialCommunityIcons name="plus" size={slim ? 15 : 17} color="#FFFFFF" />
        </LinearGradient>
      </Pressable>
      <RoundButton icon="menu" label="Menu" onPress={onMenu} theme={theme} />
    </LinearGradient>
  );
});

const styles = StyleSheet.create({
  grow: { flex: 1 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  lip: { shadowColor: '#000000', shadowOpacity: 0.35, shadowRadius: 5, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  face: { borderWidth: 1.2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  gloss: { position: 'absolute', left: 3, right: 3, top: 2 },
  shine: { position: 'absolute', left: 0, top: -24, bottom: -24, width: 24, backgroundColor: 'rgba(255, 255, 255, 0.34)' },
  word: { fontWeight: '900', textAlign: 'center', textShadowColor: 'rgba(0, 0, 0, 0.45)', textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } },

  switch: { width: 38, height: 22, borderRadius: 11, backgroundColor: 'rgba(0, 0, 0, 0.4)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.24)', padding: 2, justifyContent: 'center' },
  thumb: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#FFFFFF' },

  well: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 3, borderWidth: 1 },
  input: { flex: 1, minWidth: 0, textAlign: 'center', fontWeight: '900', padding: 0 },
  chips: { flexDirection: 'row', gap: 5 },
  chip: { flex: 1, alignItems: 'center', justifyContent: 'center', borderWidth: 1, overflow: 'hidden' },
  chipText: { fontWeight: '800' },
  tabs: { flexDirection: 'row', alignItems: 'center', padding: 2, borderWidth: 1 },
  tab: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center' },

  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, borderBottomWidth: 1.5 },
  purse: { flexDirection: 'row', alignItems: 'center', height: 33, borderRadius: 17, borderWidth: 1.2, paddingLeft: 11, paddingRight: 3, gap: 7 },
  purseSlim: { height: 29, paddingLeft: 8, gap: 4 },
  balance: { fontWeight: '900' },
  add: { width: 25, height: 25, borderRadius: 13, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#D2FFC0' },
  addSlim: { width: 22, height: 22, borderRadius: 11 },
});
