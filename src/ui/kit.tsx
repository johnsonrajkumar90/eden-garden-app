// The shared look of the app: text, cards, buttons, notices, headers, photos and money / date formatting.
import React, { ReactNode, createContext, useContext, useEffect, useRef } from 'react';
import {
  ActivityIndicator, Animated, Easing, Pressable, PressableProps, Share, StyleProp, StyleSheet, Text, TextProps, TextStyle, View, ViewStyle,
} from 'react-native';
import { Image } from 'expo-image';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView, BlurTargetView } from 'expo-blur';
export { BlurTargetView };
import * as Haptics from 'expo-haptics';
import { LiquidLayer, useReduceMotion } from './liquid';
import { Brand, SunBtn, T, Fonts, Mono } from '../theme';
import { fxFormat } from '../core/fx';
import { useAppState } from '../core/state';

/* ---------- Formatting ---------- */
const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
export const money = (v: number | null | undefined) => (v === null || v === undefined || Number.isNaN(v) ? '—' : fxFormat(v) ?? '₹' + inr.format(Math.round(v)));   // the person's currency (src/core/fx.ts)
export const signedMoney = (v: number) => (v < 0 ? '− ' + money(-v) : money(v));
export const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function parseIso(iso?: string | null): Date | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(iso);
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
}
export const prettyDate = (iso?: string | null) => { const d = parseIso(iso); return d ? `${DAY[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}` : iso || '—'; };
export const shortDate = (iso?: string | null) => { const d = parseIso(iso); return d ? `${d.getDate()} ${MON[d.getMonth()]}` : iso || '—'; };
export const dayMonth = (iso?: string | null) => { const d = parseIso(iso); return d ? `${DAY[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}` : ''; };
export function clock(d: Date) { const h = d.getHours() % 12 || 12; return `${h}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'am' : 'pm'}`; }
export const dateTime = (iso?: string | null) => { const d = parseIso(iso); return d ? `${DAY[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}, ${clock(d)}` : iso || ''; };
export const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => isoDate(new Date());
export const addDays = (iso: string, n: number) => { const d = parseIso(iso); if (!d) return iso; d.setDate(d.getDate() + n); return isoDate(d); };
export const MONTHS = MON; export const DAYS = DAY;
/** Initials from a name, letters only: "Priya (Host)" → "P", "Kavya Pet Host" → "KP". */
export const initialsOf = (name: string) => name.replace(/\(.*?\)/g, ' ').split(/\s+/).map((w) => [...w].find((c) => /\p{L}/u.test(c))?.toUpperCase()).filter(Boolean).slice(0, 2).join('') || '?';

/* ---------- Text & icons ---------- */
type Kind = keyof typeof T;
/** Text and icons placed on the navy-to-red top bar turn white (the page's dark ink would not read there). */
/** 'bar' = on the navy-to-red top bar (dark ink turns white); 'light' = inside a white card (white text turns dark). */
export const OnBar = createContext<boolean | 'light'>(false);
const ON_BAR: Record<string, string> = {
  [Brand.Ink]: '#FFFFFF', '#0B1C30': '#FFFFFF', [Brand.InkSoft]: 'rgba(255,255,255,0.92)', [Brand.Muted]: 'rgba(255,255,255,0.8)',
  [Brand.Blue]: '#FFD15C', [Brand.BlueDark]: '#FFD15C', '#BB0022': '#FFD15C', '#2E4D6B': '#FFFFFF',
  '#0F172A': '#FFFFFF', '#1E293B': '#FFFFFF', '#475569': 'rgba(255,255,255,0.85)', '#334155': 'rgba(255,255,255,0.92)', '#94A3B8': 'rgba(255,255,255,0.75)',
  '#166534': '#BBF7D0', '#047857': '#BBF7D0', '#1D4ED8': '#FFD15C', '#B45309': '#FFD15C', '#E12435': '#FFD15C',
};
export const readable = (c?: string) => c;
/** Keeps text dark inside a white card that sits on the top bar. */
export const OffBar = ({ children }: { children: ReactNode }) => <OnBar.Provider value={false}>{children}</OnBar.Provider>;
const lightInk = (c?: string) => {
  if (!c) return c;
  const s = c.replace(/\s/g, '').toLowerCase();
  if (s === '#fff' || s === '#ffffff' || s === 'white') return Brand.Ink;
  if (s === '#ffc21a' || s === '#ffd15c' || s === '#ffd84d' || s === '#ffc72c') return '#9A5B00';   // sun-yellow text on white glass → deep amber (AA contrast)
  const m = /^#ffffff([0-9a-f]{2})$/.exec(s) || /^rgba\(255,255,255,(0?\.\d+|1)\)$/.exec(s);
  if (m) { const a = m[1].startsWith('0') || m[1].startsWith('.') || m[1] === '1' ? parseFloat(m[1]) : parseInt(m[1], 16) / 255; return a > 0.85 ? Brand.InkSoft : Brand.Muted; }
  return c;
};
/** A light hero card (was a dark glass card): white with a hairline edge; text written white for the old dark card reads dark here. */
export function LightCard({ style, children }: { style?: StyleProp<ViewStyle>; children?: ReactNode; colors?: unknown; start?: unknown; end?: unknown; locations?: unknown }) {
  return <View style={[{ backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E6E9EF' }, style]}><OnBar.Provider value="light">{children}</OnBar.Provider></View>;
}

/** Emoji never show as icons: each travel emoji is drawn as its Material icon, in its colour role (or the text's colour). */
const EMOJI_ICON: Record<string, [string, string]> = {
  '🏡': ['home', '#166534'], '🏠': ['home', '#166534'], '🏨': ['hotel', '#166534'], '🎫': ['confirmation-number', '#1D4ED8'], '🎟': ['confirmation-number', '#1D4ED8'],
  '🧭': ['explore', '#1D4ED8'], '📍': ['location-on', '#B45309'], '✅': ['check-circle', '#166534'], '📝': ['edit-note', '#475569'], '🗓': ['event-note', '#B3122B'],
  '📅': ['event', '#B3122B'], '🍽': ['restaurant', '#B45309'], '🍴': ['restaurant', '#B45309'], '☕': ['local-cafe', '#92400E'], '🥐': ['bakery-dining', '#B45309'],
  '🏞': ['landscape', '#166534'], '⛰': ['terrain', '#166534'], '🏖': ['beach-access', '#1D4ED8'], '🛍': ['shopping-bag', '#B3122B'], '💸': ['payments', '#166534'],
  '💰': ['payments', '#166534'], '💗': ['favorite', '#B3122B'], '❤': ['favorite', '#B3122B'], '🚆': ['train', '#1D4ED8'], '🚗': ['directions-car', '#1D4ED8'],
  '🚕': ['local-taxi', '#B45309'], '🚌': ['directions-bus', '#1D4ED8'], '✈': ['flight', '#1D4ED8'], '🧳': ['luggage', '#B45309'], '📨': ['send', '#1D4ED8'],
  '💬': ['chat-bubble', '#1D4ED8'], '✏': ['edit', '#475569'], '➕': ['add-circle', '#B45309'], '⛽': ['local-gas-station', '#B45309'], '🛢': ['local-gas-station', '#475569'],
  '🔌': ['ev-station', '#047857'], '📸': ['photo-camera', '#475569'], '📷': ['photo-camera', '#475569'], '✨': ['auto-awesome', '#B45309'], '🏁': ['sports-score', '#166534'],
  '👋': ['waving-hand', '#B45309'], '✔': ['check', '#166534'], '🛕': ['temple-hindu', '#B45309'], '🙏': ['self-improvement', '#B45309'], '🌅': ['wb-twilight', '#B45309'],
  '🌄': ['wb-twilight', '#B45309'], '🚶': ['directions-walk', '#1D4ED8'], '🛌': ['hotel', '#166534'], '🍳': ['restaurant', '#B45309'], '🥘': ['restaurant', '#B45309'],
  '🍦': ['icecream', '#B3122B'], '🧘': ['self-improvement', '#166534'], '🎉': ['celebration', '#B3122B'], '🔥': ['local-fire-department', '#B3122B'], '⭐': ['star', '#B45309'],
  '🆘': ['sos', '#B3122B'], '🐾': ['pets', '#B45309'], '🏛': ['account-balance', '#475569'], '🌊': ['waves', '#1D4ED8'], '🚤': ['directions-boat', '#1D4ED8'],
  '⛵': ['sailing', '#1D4ED8'], '🛶': ['kayaking', '#1D4ED8'], '🏕': ['cabin', '#166534'], '🌳': ['park', '#166534'], '🌿': ['eco', '#166534'],
};
const EMOJI_RE = new RegExp('(' + Object.keys(EMOJI_ICON).sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\uFE0F?', 'u');
function emojiToIcons(node: ReactNode, size: number, color?: string): ReactNode {
  if (typeof node !== 'string' || !EMOJI_RE.test(node)) return Array.isArray(node) ? node.map((n, i) => typeof n === 'string' ? <React.Fragment key={i}>{emojiToIcons(n, size, color)}</React.Fragment> : n) : node;
  const parts = node.split(new RegExp(EMOJI_RE.source, 'gu'));
  return parts.map((part, i) => {
    if (i % 2 === 0) return part.replace(/^\uFE0F/, '');
    const hit = EMOJI_ICON[part]; if (!hit) return part;
    return <MaterialIcons key={i} name={hit[0] as any} size={size} color={color || hit[1]} />;
  });
}

export function Txt({ k = 'bodyMedium', color, bold, semi, center, mono, style, ...p }: TextProps & { k?: Kind; color?: string; bold?: boolean; semi?: boolean; center?: boolean; mono?: boolean }) {
  const bar = useContext(OnBar);
  const c = bar === 'light' ? lightInk(color) : bar ? (color ? ON_BAR[color] || color : '#FFFFFF') : color;
  const fs = (StyleSheet.flatten([T[k], style]) as TextStyle | undefined)?.fontSize || 14;
  const kids = emojiToIcons(p.children, Math.round(fs * 1.05), c);
  return <Text {...p} children={kids} style={[T[k], c ? { color: c } : null, bold ? { fontFamily: k.startsWith('display') || k.startsWith('headline') || k === 'titleLarge' ? Fonts.b : Fonts.bold } : null, semi ? { fontFamily: Fonts.semi } : null, mono ? { fontFamily: Mono, letterSpacing: 0.5 } : null, center ? { textAlign: 'center' } : null, style]} />;
}

/** Material icon by name ("mc:" prefix = community set, for outlines Material doesn't have). */
export function Icon({ name, size = 22, color = Brand.Ink, style }: { name: string; size?: number; color?: string; style?: StyleProp<TextStyle> }) {
  const bar = useContext(OnBar);
  const c = bar === 'light' ? lightInk(color) || color : bar ? ON_BAR[color] || color : color;
  if (name.startsWith('mc:')) return <MaterialCommunityIcons name={name.slice(3) as any} size={size} color={c} style={style} />;
  return <MaterialIcons name={name as any} size={size} color={c} style={style} />;
}

export const Gap = ({ h = 12, w }: { h?: number; w?: number }) => <View style={w ? { width: w } : { height: h }} />;

/* ---------- Motion ---------- */
/** Pressable that shrinks a little when held (the native app's "pressable"). */
/** Motion from the design: state changes 120 ms ease-out; surfaces enter in 240 ms on a smooth deceleration curve. */
export const MOTION = { fast: 120, enter: 240, exit: 160, ease: Easing.out(Easing.quad), decel: Easing.bezier(0.2, 0, 0, 1) };
/** FlatList settings that keep long lists smooth on lower-end phones (fewer rows drawn at once, a smaller window kept in memory). */
export const LIST_PERF = { initialNumToRender: 6, maxToRenderPerBatch: 6, updateCellsBatchingPeriod: 40, windowSize: 7 } as const;

export function Press({ style, children, scaleTo = 0.965, disabled, card, index = 0, ...p }: PressableProps & { style?: StyleProp<ViewStyle>; scaleTo?: number; children?: ReactNode; card?: boolean; index?: number }) {
  const s = useRef(new Animated.Value(1)).current;
  // press in: a quick 120 ms ease-out; release: a soft spring back
  const to = (v: number) => (v < 1 ? Animated.timing(s, { toValue: v, duration: MOTION.fast, easing: MOTION.ease, useNativeDriver: true }) : Animated.spring(s, { toValue: 1, useNativeDriver: true, speed: 28, bounciness: 5 })).start();
  if (card) return <CardMotion index={index} style={style} scale={s} to={to} scaleTo={scaleTo} disabled={disabled} p={p}>{children}</CardMotion>;
  // the outer press area takes the button's own size rules (flex, width, self alignment), or on Android a stretching button collapses to nothing
  const f = StyleSheet.flatten(style) || {};
  const outer: ViewStyle = { flex: f.flex, flexGrow: f.flexGrow, flexShrink: f.flexShrink, flexBasis: f.flexBasis, alignSelf: f.alignSelf, width: f.width, minWidth: f.minWidth, maxWidth: f.maxWidth };
  return (
    <Pressable {...p} style={outer} disabled={disabled} onPressIn={(e) => { to(scaleTo); p.onPressIn?.(e); }} onPressOut={(e) => { to(1); p.onPressOut?.(e); }}>
      <Animated.View style={[style, f.flex || f.flexGrow ? { flexGrow: 1 } : null, { transform: [{ scale: s }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/**
 * Card motion: the card pops in (fades, rises and grows a little), a soft glass shine sweeps across it once,
 * and it sinks and tilts slightly while pressed. Used by every listing, place, pet and trip card.
 */
function CardMotion({ index, style, children, scale, to, scaleTo, disabled, p }: { index: number; style?: StyleProp<ViewStyle>; children?: ReactNode; scale: Animated.Value; to: (v: number) => void; scaleTo: number; disabled?: boolean | null; p: PressableProps }) {
  const enter = useRef(new Animated.Value(0)).current;
  const shine = useRef(new Animated.Value(0)).current;
  const press = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.delay(Math.min(index, 6) * 60),
      Animated.spring(enter, { toValue: 1, useNativeDriver: true, speed: 9, bounciness: 7 }),
      Animated.timing(shine, { toValue: 1, duration: 900, delay: 120, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, []);
  const tilt = (v: number) => Animated.spring(press, { toValue: v, useNativeDriver: true, speed: 30, bounciness: 4 }).start();
  const radius = Number((StyleSheet.flatten(style) as ViewStyle | undefined)?.borderRadius ?? 0) || 0;
  return (
    <Pressable {...p} disabled={disabled ?? undefined} onPressIn={(e) => { to(scaleTo); tilt(1); p.onPressIn?.(e); }} onPressOut={(e) => { to(1); tilt(0); p.onPressOut?.(e); }}>
      <Animated.View style={[style, {
        opacity: enter.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1] }),
        transform: [
          { perspective: 900 },
          { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [22, 0] }) },
          { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) },
          { scale },
          { rotateX: press.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '4deg'] }) },
        ],
      }]}>
        {children}
        {/* the shine stays inside the card's rounded shape, whatever the card's own style */}
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, overflow: 'hidden', borderRadius: radius }}>
          <Animated.View style={{ position: 'absolute', top: -40, bottom: -40, width: 90,
            transform: [{ translateX: shine.interpolate({ inputRange: [0, 1], outputRange: [-160, 520] }) }, { rotate: '18deg' }] }}>
            <LinearGradient colors={['#0F203800', '#0F203859', '#0F203800']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ flex: 1 }} />
          </Animated.View>
        </View>
      </Animated.View>
    </Pressable>
  );
}

/** A photo that drifts slowly closer and back (cards' living photos). Fill its parent with `style`. */
export function LivePhoto({ style, ms = 7000, ...props }: React.ComponentProps<typeof Photo> & { ms?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: ms, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    l.start(); return () => l.stop();
  }, []);
  return (
    <Animated.View style={[style, { overflow: 'hidden', transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }] }]}>
      <Photo {...props} style={{ width: '100%', height: '100%' }} />
    </Animated.View>
  );
}

/** Fades and rises in once (cards, list items). */
export function Appear({ children, index = 0, style }: { children: ReactNode; index?: number; style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion();
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduce) { a.setValue(1); return; }
    Animated.timing(a, { toValue: 1, duration: MOTION.enter + 40, delay: Math.min(index, 6) * 35, easing: MOTION.decel, useNativeDriver: true }).start();
  }, [a, index, reduce]);
  return <Animated.View style={[style, { opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}>{children}</Animated.View>;
}

/* ---------- Layout pieces ---------- */
/** A round button in the header: back, share, star (white on the light page, hairline ring). */
/** A round button on the red top bar: back, share, star (frosted white ring, white icon). */
export function HeadButton({ icon, label, onPress, tint = '#0B1C30' }: { icon: string; label: string; onPress: () => void; tint?: string }) {
  const bar = useContext(OnBar);
  return (
    <Pressable onPress={onPress} hitSlop={6} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => [st.barRound, bar === true ? st.barRoundOn : null, pressed ? { opacity: 0.75 } : null]}>
      <Icon name={icon} size={21} color={bar === true && tint === '#0B1C30' ? '#FFFFFF' : tint} />
    </Pressable>
  );
}

/** The filled top bar every screen has: red with a soft gradient, white text and buttons. */
export const BAR_GRAD = ['#0B1D38', '#14305E', '#8E1230', '#E12435'] as const;   // the top bar: navy fading into TripArro red
/** Frosted-glass surface: see-through white, a bright edge and a soft light along the top. Use as a card background. */
export const GLASS_SURFACE = { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' } as const;   // frosted navy glass, 1px see-through edge   // one clean surface (see-through white + Android shadows looked patchy)
export function GlassSheen({ radius = 24 }: { radius?: number }) {
  return <LinearGradient pointerEvents="none" colors={['rgba(148,163,184,0.10)', 'rgba(15,32,56,0)']} start={{ x: 0, y: 0 }} end={{ x: 0.3, y: 1 }} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: '55%', borderTopLeftRadius: radius, borderTopRightRadius: radius }} />;
}

/**
 * Frosted glass behind a bar or card. On Android a real blur needs "target": a ref to the BlurTargetView that holds
 * the content scrolling behind (the glass itself must sit outside that view). Without a target Android shows a
 * see-through colour only; iOS always blurs.
 */
export function GlassBlur({ intensity = 40, radius = 0, dark = false, target }: { intensity?: number; radius?: number; dark?: boolean; target?: React.RefObject<any> }) {
  return <BlurView pointerEvents="none" intensity={intensity} tint={dark ? 'dark' : 'light'} blurMethod={target ? 'dimezisBlurView' : 'none'} blurTarget={target as any} blurReductionFactor={3}
    style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: radius, overflow: 'hidden' }} />;
}

export function TopBar({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle>; extend?: number }) {   // extend: no longer used (the glass bar never runs under the page)
  const pg = useAppState('mode') === 'pg';   // PG & Hostels mode: the same bar in indigo
  return (
    // Sticky red-glass header on every screen: the page blurs behind a see-through TripArro crimson, a bright hairline
    // edge and a soft red glow; white text and buttons on it
    <View style={[{ paddingHorizontal: 12, paddingVertical: 8, zIndex: 2 }, style]}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: -140, bottom: 0, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, overflow: 'hidden',
        backgroundColor: pg ? 'rgba(49,46,129,0.35)' : 'rgba(179,18,43,0.35)', borderWidth: 1, borderTopWidth: 0, borderColor: 'rgba(255,255,255,0.28)',
        shadowColor: pg ? '#1E1B4B' : '#9E0F26', shadowOpacity: 0.35, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 8 }}>
        <GlassBlur intensity={60} />
        <LinearGradient colors={pg ? ['rgba(30,27,75,0.94)', 'rgba(49,46,129,0.90)', 'rgba(79,70,229,0.86)'] : ['rgba(158,15,38,0.90)', 'rgba(200,16,46,0.84)', 'rgba(225,36,53,0.80)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
        {/* soft light along the lower edge, like frosted glass */}
        <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.10)']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 40 }} />
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 1, backgroundColor: 'rgba(255,255,255,0.35)' }} />
      </View>
      <OnBar.Provider value={true}>{children}</OnBar.Provider>
    </View>
  );
}

/** "Sponsored": a paid ad (Admin → Advertising). Always shown on a sponsored listing, so travellers know it is an ad. */
export function SponsoredTag({ onPhoto, style, short }: { onPhoto?: boolean; style?: StyleProp<ViewStyle>; short?: boolean }) {   // short: "Ad" (cards in lists); pages say "Sponsored"
  return (
    <OffBar>
      <View accessibilityLabel="Sponsored — a paid ad" style={[st.row, { alignSelf: 'flex-start', gap: 3, borderRadius: 999, paddingLeft: 6, paddingRight: 8, paddingVertical: 2,
        backgroundColor: onPhoto ? 'rgba(255,244,214,0.95)' : '#FFF4D6', borderWidth: 1, borderColor: '#F5C451' }, style]}>
        <Icon name="campaign" size={12} color="#92400E" />
        <Txt k="labelSmall" bold color="#92400E" style={{ fontSize: 10.5, letterSpacing: 0.3 }}>{short ? 'Ad' : 'Sponsored'}</Txt>
      </View>
    </OffBar>
  );
}

/** The red gradient action pill (BOOK NOW, SEARCH, START): bold caps on TripArro red, springs when pressed. */
export function GradButton({ label, onPress, icon, style, big, disabled, a11y }: { label: string; onPress?: () => void; icon?: string; style?: StyleProp<ViewStyle>; big?: boolean; disabled?: boolean; a11y?: string }) {
  return (
    <Press onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={a11y || label} style={[st.sunShadow, { borderRadius: 50, overflow: 'hidden', opacity: disabled ? 0.55 : 1 }, style]}>
      <LinearGradient colors={SunBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.6 }}
        style={[st.row, { justifyContent: 'center', paddingHorizontal: big ? 28 : 24, paddingVertical: big ? 17 : 15, gap: 8 }]}>
        <OffBar>{icon ? <Icon name={icon} size={20} color={Brand.CtaInk} /> : null}
        <Txt k="titleSmall" bold color={Brand.CtaInk} numberOfLines={1} style={{ letterSpacing: 0.6, fontSize: big ? 16 : 14.5 }}>{label.toUpperCase()}</Txt></OffBar>
      </LinearGradient>
    </Press>
  );
}

/** The top of every inner screen: the red bar with a round back button, the title and actions. */
export function BackBar({ title, onBack, actions }: { title: string; onBack?: () => void; actions?: ReactNode }) {
  return (
    <TopBar style={[st.row, { minHeight: 60 }]}>
      {onBack ? <HeadButton icon="arrow-back" label="Back" onPress={onBack} /> : <View style={{ width: 4 }} />}
      <Txt k="titleLarge" color={Brand.Ink} numberOfLines={1} style={{ flex: 1, marginLeft: 12, fontSize: 19 }}>{title}</Txt>
      <View style={[st.row, { gap: 4 }]}>{actions}</View>
    </TopBar>
  );
}

/** Main screens: the red bar with the back button, then a big white title in it. */
export function ColorHeader({ title, sub, onBack, actions, children }: { title: string; sub?: string | null; onBack?: () => void; actions?: ReactNode; children?: ReactNode }) {
  return (
    <TopBar style={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: 12 }}>
      {onBack || actions ? (
        <View style={[st.row, { minHeight: 44, marginBottom: 6 }]}>
          {onBack ? <HeadButton icon="arrow-back" label="Back" onPress={onBack} /> : null}
          <View style={{ flex: 1 }} />
          <View style={[st.row, { gap: 4 }]}>{actions}</View>
        </View>
      ) : null}
      <Txt k="headlineMedium" color={Brand.Ink}>{title}</Txt>
      {sub ? <Txt k="labelLarge" color={Brand.Muted} style={{ marginTop: 2 }}>{sub}</Txt> : null}
      {children}
    </TopBar>
  );
}

/** Three bouncing dots in the brand colours. */
export function Loading({ style }: { style?: StyleProp<ViewStyle> }) {
  const vals = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  useEffect(() => {
    const loops = vals.map((v, i) => Animated.loop(Animated.sequence([Animated.delay(i * 120), Animated.timing(v, { toValue: 1, duration: 220, useNativeDriver: true }), Animated.timing(v, { toValue: 0, duration: 220, useNativeDriver: true }), Animated.delay(460 - i * 120)])));
    loops.forEach((l) => l.start()); return () => loops.forEach((l) => l.stop());
  }, [vals]);
  return (
    <View style={[{ padding: 40, alignItems: 'center' }, style]} accessibilityLabel="Loading">
      <View style={[st.row, { gap: 8 }]}>
        {[Brand.Blue, Brand.Sun, Brand.Ink].map((c, i) => <Animated.View key={i} style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c, transform: [{ translateY: vals[i].interpolate({ inputRange: [0, 1], outputRange: [0, -12] }) }] }} />)}
      </View>
    </View>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={{ padding: 28, alignItems: 'center' }}>
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: Brand.Field, alignItems: 'center', justifyContent: 'center' }}><Icon name="cloud-off" size={30} color={Brand.Muted} /></View>
      <Gap h={10} />
      <Txt center color={Brand.InkSoft}>{message}</Txt>
      {onRetry ? <><Gap h={14} /><OutlineButton text="Try again" onPress={onRetry} /></> : null}
    </View>
  );
}

export function EmptyBox({ title, text, action, icon, onAction }: { title: string; text: string; action?: string; icon?: string; onAction?: () => void }) {
  return (
    <View style={{ padding: 28, alignItems: 'center' }}>
      {icon ? <View style={{ width: 76, height: 64, borderTopLeftRadius: 38, borderTopRightRadius: 38, borderBottomLeftRadius: 10, borderBottomRightRadius: 10, backgroundColor: Brand.Sky, alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}><Icon name={icon} size={34} color={Brand.Blue} /></View> : null}
      <Txt k="titleMedium" center>{title}</Txt>
      <Gap h={6} />
      <Txt center color={Brand.InkSoft}>{text}</Txt>
      {action && onAction ? <><Gap h={14} /><Press onPress={onAction} style={{ backgroundColor: Brand.Blue, borderRadius: 50, paddingHorizontal: 24, paddingVertical: 13 }}><Txt k="labelLarge" color="#fff">{action}</Txt></Press></> : null}
    </View>
  );
}

/** A white card with a hairline edge on the light page. */
/** The soft white "frost" along the top of a card (white cards, a hint of warmth at the top edge). */
const CardFrost = () => <LinearGradient pointerEvents="none" colors={['rgba(148,163,184,0.10)', 'rgba(15,32,56,0)']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 56 }} />;

export function Card({ children, style, padding = 16, onPress, index = 0 }: { children: ReactNode; style?: StyleProp<ViewStyle>; padding?: number; onPress?: () => void; index?: number }) {
  if (onPress) return <Press card index={index} onPress={onPress} scaleTo={0.98} style={[st.card, { padding, overflow: 'hidden' }, style]}><GlassBlur intensity={30} /><CardFrost />{children}</Press>;
  return <Appear index={index}><View style={[st.card, { padding, overflow: 'hidden' }, style]}><GlassBlur intensity={30} /><CardFrost />{children}</View></Appear>;
}

export function SectionTitle({ text, sub, action, onAction, style }: { text: string; sub?: string; action?: string; onAction?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[st.row, { alignItems: 'flex-end', paddingTop: 4, paddingBottom: 8 }, style]}>
      <View style={{ flex: 1 }}>
        <Txt k="titleLarge">{text}</Txt>
        {sub ? <Txt k="bodySmall" color={Brand.Muted}>{sub}</Txt> : null}
      </View>
      {action && onAction ? <Pressable onPress={onAction} hitSlop={8} style={{ paddingVertical: 6, paddingHorizontal: 4 }} accessibilityRole="link"><Txt k="labelLarge" bold color="#1D4ED8">{action}</Txt></Pressable> : null}
    </View>
  );
}

const TONES: Record<string, [string, string]> = {
  ok: [Brand.TealSoft, Brand.TealDark], success: [Brand.TealSoft, Brand.TealDark], warn: ['#FFF6E5', '#8A4B00'], warning: ['#FFF6E5', '#8A4B00'],
  bad: [Brand.DangerSoft, Brand.Danger], danger: [Brand.DangerSoft, Brand.Danger], info: [Brand.Sky, Brand.Blue], muted: [Brand.Field, Brand.InkSoft],
};
export function Pill({ text, tone = 'muted' }: { text: string; tone?: string }) {
  const [bg, fg] = TONES[tone] || TONES.muted;
  return <View style={{ alignSelf: 'flex-start', backgroundColor: bg, borderRadius: 50, paddingHorizontal: 10, paddingVertical: 4 }}><Txt k="bodySmall" semi color={fg}>{text}</Txt></View>;
}
export function Chips({ items }: { items: string[] }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{items.map((x, i) => <View key={i} style={{ backgroundColor: Brand.Field, borderRadius: 50, paddingHorizontal: 10, paddingVertical: 5 }}><Txt k="bodySmall" color={Brand.InkSoft}>{x}</Txt></View>)}</View>;
}
export function Stars({ rating, count }: { rating?: number | null; count?: number | null }) {
  if (!rating || rating <= 0) return null;
  return <View style={st.row}><Icon name="star" size={16} color={Brand.Star} /><Txt k="bodySmall" semi> {rating.toFixed(1)}</Txt>{count ? <Txt k="bodySmall" color={Brand.Muted}> ({count})</Txt> : null}</View>;
}
export function StarPicker({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <View style={[st.row, { paddingVertical: 2 }]}>
      <Txt style={{ flex: 1 }}>{label}</Txt>
      {[1, 2, 3, 4, 5].map((n) => <Pressable key={n} onPress={() => onChange(n)} style={{ padding: 6 }} accessibilityLabel={`${n} stars`}><Icon name={n <= value ? 'star' : 'star-border'} color={n <= value ? Brand.Star : Brand.Muted} /></Pressable>)}
    </View>
  );
}

export type PriceLine = { label: string; amount: number; note?: string | null };
export function PriceTable({ lines, total, totalLabel = 'Total', extra = [] }: { lines: PriceLine[]; total?: number | null; totalLabel?: string; extra?: [string, string][] }) {
  return (
    <View>
      {lines.map((l, i) => (
        <View key={i} style={[st.row, { paddingVertical: 3, alignItems: 'flex-start' }]}>
          <View style={{ flex: 1 }}><Txt color={Brand.InkSoft}>{l.label}</Txt>{l.note ? <Txt k="bodySmall" color={Brand.Muted}>{l.note}</Txt> : null}</View>
          <Txt color={l.amount < 0 ? Brand.TealDark : Brand.Ink}>{signedMoney(l.amount)}</Txt>
        </View>
      ))}
      {total !== null && total !== undefined ? (
        <><View style={{ height: 1, backgroundColor: Brand.Line, marginVertical: 6 }} />
          <View style={st.row}><Txt k="titleMedium" style={{ flex: 1 }}>{totalLabel}</Txt><Txt k="titleMedium">{money(total)}</Txt></View></>
      ) : null}
      {extra.map(([k, v], i) => <View key={i} style={[st.row, { paddingTop: 3 }]}><Txt color={Brand.InkSoft} style={{ flex: 1 }}>{k}</Txt><Txt>{v}</Txt></View>)}
    </View>
  );
}

export function Photo({ url, style, corner = 14, label }: { url?: string | null; style?: StyleProp<any>; corner?: number; label?: string }) {
  if (!url) return <View style={[{ borderRadius: corner, backgroundColor: Brand.Sky, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, style]}><Txt k="bodySmall" color={Brand.Muted}>TripArro</Txt></View>;
  return <Image source={{ uri: url }} accessibilityLabel={label} contentFit="cover" transition={200} style={[{ borderRadius: corner, backgroundColor: Brand.Sky }, style]} />;
}

/* Buttons, as in the Stitch "Editorial Bento" design: every button is a full pill with Raleway semibold text.
   Primary = solid crimson; secondary = navy glass with a thin edge; accent = amber with navy text; text links are amber. */
const PILL = { borderRadius: 999, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' } as const;
export const BTN = {
  primary: { backgroundColor: '#FFC21A' },
  secondary: { backgroundColor: 'rgba(255,255,255,0.85)', borderWidth: 1, borderColor: '#CBD5E1' },
  accent: { backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#E12435' },
  off: { backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0' },
} as const;
export const BTN_SHADOW = { shadowColor: '#F0A800', shadowOpacity: 0.45, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 6 } as const;   // warm glow under the yellow action

/** The main action: a solid crimson pill with white text. */
export function PrimaryButton({ text, onPress, disabled, loading, icon, style }: { text: string; onPress: () => void; disabled?: boolean; loading?: boolean; icon?: string; style?: StyleProp<ViewStyle>; coral?: boolean }) {
  const on = !disabled && !loading;
  const tint = on || loading ? Brand.CtaInk : Brand.Muted;
  return (
    <Press onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); onPress(); }} disabled={!on} style={[PILL, { minHeight: 50, paddingHorizontal: 24, paddingVertical: 12 }, on || loading ? BTN.primary : BTN.off, on ? BTN_SHADOW : null, style]} accessibilityRole="button" accessibilityLabel={text} accessibilityState={{ disabled: !on, busy: !!loading }}>
      {/* sun yellow, dark ink and a warm glow — the main action on every screen */}
      {on || loading ? <LinearGradient pointerEvents="none" colors={SunBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.6 }} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, borderRadius: 999 }} /> : null}
      <OffBar>{loading ? <ActivityIndicator color={Brand.CtaInk} /> : <>{icon ? <Icon name={icon} size={19} color={tint} style={{ marginRight: 8 }} /> : null}<Txt k="labelLarge" bold color={tint} style={{ letterSpacing: 0.3 }}>{text}</Txt></>}</OffBar>
    </Press>
  );
}
/** A second action: navy glass pill with a thin edge and light text. */
export function OutlineButton({ text, onPress, icon, style, disabled, color = Brand.Ink }: { text: string; onPress: () => void; icon?: string; style?: StyleProp<ViewStyle>; disabled?: boolean; color?: string }) {
  return (
    <Press onPress={onPress} disabled={disabled} style={[PILL, BTN.secondary, { minHeight: 48, paddingHorizontal: 20, paddingVertical: 11, opacity: disabled ? 0.5 : 1 }, style]} accessibilityRole="button" accessibilityLabel={text}>
      {icon ? <Icon name={icon} size={18} color={color === Brand.Blue ? Brand.Sun : color} style={{ marginRight: 7 }} /> : null}<Txt k="labelLarge" bold color={color === Brand.Blue ? Brand.Ink : color}>{text}</Txt>
    </Press>
  );
}
/** A highlight action: amber pill with navy text (codes, "Plan with AI", "Get directions"). */
export function AccentButton({ text, onPress, icon, style, disabled, small }: { text: string; onPress: () => void; icon?: string; style?: StyleProp<ViewStyle>; disabled?: boolean; small?: boolean }) {
  return (
    <Press onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); onPress(); }} disabled={disabled} style={[PILL, BTN.accent, small ? { minHeight: 34, paddingHorizontal: 14, paddingVertical: 6 } : { minHeight: 48, paddingHorizontal: 22, paddingVertical: 11 }, BTN_SHADOW, { opacity: disabled ? 0.5 : 1 }, style]} accessibilityRole="button" accessibilityLabel={text}>
      {icon ? <Icon name={icon} size={small ? 16 : 18} color="#C8102E" style={{ marginRight: 6 }} /> : null}<Txt k={small ? 'labelMedium' : 'labelLarge'} bold color="#C8102E">{text}</Txt>
    </Press>
  );
}
/** A text action: amber label, no box. */
export function LinkButton({ text, onPress, color = '#0B6BD6', disabled }: { text: string; onPress: () => void; color?: string; disabled?: boolean }) {
  return <Pressable onPress={onPress} disabled={disabled} style={{ paddingHorizontal: 10, paddingVertical: 8, opacity: disabled ? 0.4 : 1 }} accessibilityRole="button"><Txt k="labelLarge" bold color={color === Brand.Blue || color === Brand.Sun ? '#0B6BD6' : color}>{text}</Txt></Pressable>;
}

export function Notice({ text, tone = 'info', style }: { text: string; tone?: string; style?: StyleProp<ViewStyle> }) {
  const [bg, fg] = TONES[tone === 'info' ? 'infoN' : tone] || [Brand.Sky, Brand.BlueDark];
  return <View style={[{ backgroundColor: bg, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14, borderLeftWidth: 3, borderLeftColor: fg }, style]}><Txt color={fg}>{text}</Txt></View>;
}
TONES.infoN = ['rgba(255,255,255,0.75)', Brand.InkSoft];

export function KeyValue({ k, v }: { k: string; v: string }) {
  return <View style={[st.row, { paddingVertical: 4, alignItems: 'flex-start' }]}><Txt color={Brand.InkSoft} style={{ width: 120 }}>{k}</Txt><Txt style={{ flex: 1 }}>{v}</Txt></View>;
}
export function Avatar({ initials, size = 44, color = Brand.Blue }: { initials: string; size?: number; color?: string }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}><Txt k="titleSmall" color="#fff">{initials.slice(0, 2).toUpperCase()}</Txt></View>;
}
export function Bordered({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const v = <View style={[{ borderWidth: 1, borderColor: Brand.Line, borderRadius: 18, backgroundColor: '#FFFFFF', padding: 12 }, style]}>{children}</View>;
  return onPress ? <Pressable onPress={onPress}>{v}</Pressable> : v;
}
/** A round white button on top of a photo (back, share, save). */
export function RoundAction({ icon, label, onPress, tint = Brand.Ink }: { icon: string; label: string; onPress: () => void; tint?: string }) {
  return <Pressable onPress={onPress} accessibilityLabel={label} style={[{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.88)', borderWidth: 1, borderColor: '#CBD5E1', alignItems: 'center', justifyContent: 'center' }, st.shadow]}><Icon name={icon} size={20} color={tint} /></Pressable>;
}
/** Share a page with the phone's share sheet (WhatsApp, messages…). */
export function shareLink(title: string, url: string) { Share.share({ message: url ? `${title} — ${url}` : title }).catch(() => {}); }

/** Chip row choice (e.g. categories): the chosen one filled. */
export function ChipChoice<V extends string | number>({ options, value, onChange, tone = 'blue' }: { options: [V, string][]; value: V | null; onChange: (v: V) => void; tone?: 'blue' | 'ink' }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {options.map(([v, l]) => {
        const on = v === value;
        return <Pressable key={String(v)} onPress={() => onChange(v)} style={{ borderRadius: 50, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: on ? '#E12435' : 'rgba(255,255,255,0.8)', borderWidth: 1, borderColor: on ? '#E12435' : '#CBD5E1' }}><Txt k="labelMedium" bold={on} color={on ? '#FFFFFF' : Brand.Ink}>{l}</Txt></Pressable>;
      })}
    </View>
  );
}

/** The safe-area spacer at the top (status bar), the page colour by default. */
export function StatusSpace({ color = 'transparent' }: { color?: string }) {
  const i = useSafeAreaInsets();
  return <View style={{ height: i.top, backgroundColor: color }} />;
}

export const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  card8: { backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 18, borderWidth: 1, borderColor: 'rgba(203,213,225,0.75)', shadowColor: '#1E3A5F', shadowOpacity: 0.16, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 6 },
  field8: { borderRadius: 12, borderWidth: 1, borderColor: '#E2E6EC', paddingHorizontal: 12, paddingVertical: 9 },
  bar: { flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingHorizontal: 12, paddingVertical: 8 },
  barBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  barRoundOn: { backgroundColor: 'rgba(255,255,255,0.18)', borderColor: 'rgba(255,255,255,0.38)' },
  barRound: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.88)', borderWidth: 1, borderColor: '#CBD5E1' },
  headBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', shadowColor: '#E12435', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  card: { backgroundColor: 'rgba(255,255,255,0.86)', borderRadius: 22, borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)', shadowColor: '#1E3A5F', shadowOpacity: 0.16, shadowRadius: 22, shadowOffset: { width: 0, height: 10 }, elevation: 6 },
  glass: { backgroundColor: 'rgba(255,255,255,0.84)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)', shadowColor: '#1E3A5F', shadowOpacity: 0.16, shadowRadius: 22, shadowOffset: { width: 0, height: 10 }, elevation: 6 },
  shadow: { shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 4 },
  sunShadow: { shadowColor: '#F0A800', shadowOpacity: 0.45, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 5 },
  redShadow: { shadowColor: '#E12435', shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  page: { flex: 1, backgroundColor: 'transparent' },
});
