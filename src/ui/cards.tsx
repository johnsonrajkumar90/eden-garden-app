// Listing cards shared by several screens: stays and resorts, tourist places, tags on photos, the wallet chip, loading placeholders.
import { MaterialIcons } from '@expo/vector-icons';
import React, { ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleProp, Text, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Api } from '../core/api';
import { J, bool, int, num, obj, str, text } from '../core/json';
import { useAppState, useSession } from '../core/state';
import { Brand, Fonts } from '../theme';
import { Appear, Icon, LivePhoto, Photo, Press, Txt, money, st } from './kit';
import { Nav } from '../nav';
import { useReduceMotion } from './liquid';

/** The logo's coral arch as a gradient (brand moments only). */
export const RED_GRAD = ['#E5EEFF', '#F1F5F9', '#FFFFFF'] as const;   // navy glass (red is only for buttons and badges)
export const SUN_GRAD = ['#FFD54A', '#FFC22E', '#FFA81F'] as const;

/** True unless the listing says it is non-refundable (older servers don't say: refundable). */
export const isRefundable = (p: J) => !(p && p.refundable !== undefined && p.refundable !== null && p.refundable === false);

export function RefundTag({ refundable }: { refundable: boolean }) {
  // only refundable listings carry a tag (the host or admin switches it on); non-refundable ones show nothing
  if (!refundable) return null;
  return <Txt k="labelMedium" color="#0E8A5F">✓ Free cancellation before check-in</Txt>;
}
export function OverlayTag({ text: t }: { text: string }) {
  return <View style={{ alignSelf: 'flex-start', borderRadius: 50, backgroundColor: 'rgba(255,255,255,0.94)', paddingHorizontal: 10, paddingVertical: 5 }}><Txt k="labelMedium" semi>{t}</Txt></View>;
}
type Tag = { text: string; bg: string; fg: string; icon?: string };
const T_VERIFIED: Tag = { text: '', bg: '#0F2038F2', fg: '#21784D', icon: 'verified' };
const T_REFUND: Tag = { text: 'Refundable', bg: '#0B6B3AE6', fg: '#fff' };
const T_PROPERTY: Tag = { text: '', bg: Brand.Sun, fg: Brand.Ink, icon: 'payments' };

function TagChip({ t: t0, compact }: { t: Tag; compact?: boolean }) {
  const t = compact && t0.icon ? { ...t0, text: '' } : t0;   // narrow cards: icons only, so nothing runs into the rating
  return (
    <View style={[st.row, { alignSelf: 'flex-start', borderRadius: 50, backgroundColor: t.bg, paddingHorizontal: t.text ? 8 : 5, paddingVertical: t.text ? 3.5 : 4 }]}>
      {t.icon ? <Icon name={t.icon} size={13} color={t.fg} style={t.text ? { marginRight: 3 } : undefined} /> : null}
      {t.text ? <Txt k="labelSmall" bold color={t.fg}>{t.text}</Txt> : null}
    </View>
  );
}

/** A light that glides across a glass panel now and then (the card's "alive" touch); still when reduce motion is on. */
function Gleam({ delay = 0 }: { delay?: number }) {
  const still = useReduceMotion();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) return;
    const l = Animated.loop(Animated.sequence([
      Animated.delay(2600 + (delay % 6) * 450),
      Animated.timing(v, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
      Animated.delay(3200),
    ]));
    l.start(); return () => l.stop();
  }, [still]);
  if (still) return null;
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', top: -20, bottom: -20, width: 70, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-120, 460] }) }, { rotate: '18deg' }] }}>
      <LinearGradient colors={['rgba(15,32,56,0)', 'rgba(255,255,255,0.75)', 'rgba(15,32,56,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} />
    </Animated.View>
  );
}

/**
 * The listing card (stays, resorts, pet hosts): the photo sits inset in a white card, and a frosted-glass panel floats
 * up over its lower edge with the place, the name and the price. Tags (verified, pay at property, by the hour) and the
 * rating sit on the photo. It pops in, tilts when pressed, and a soft light glides over the glass now and then.
 */
export function GlassListingCard({ image, title, place, price, unit, was, tags, rating, offer, note, noteTone, onPress, wide, index = 0 }: {
  image?: string | null; title: string; place: string; price: string | null; unit: string; was?: string | null; tags: Tag[]; rating?: number | null;
  offer?: string | null; note?: string | null; noteTone?: 'ok' | 'warn'; onPress: () => void; wide?: boolean; index?: number;
}) {
  return (
    <Press card index={index} onPress={onPress} scaleTo={0.97} style={{ borderRadius: 26, backgroundColor: '#FFFFFF', padding: 6, borderWidth: 1, borderColor: '#E2E8F0',
      shadowColor: '#FDE3E4', shadowOpacity: 0.14, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 4 }} accessibilityLabel={`${title}, ${place}${price ? ', ' + price + ' ' + unit : ''}`}>
      <View style={{ borderRadius: 20, overflow: 'hidden', backgroundColor: Brand.Field, aspectRatio: wide ? 1.55 : 0.95 }}>
        <LivePhoto url={image} corner={0} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} label={title} />
        <LinearGradient pointerEvents="none" colors={['#00000050', '#00000000', '#00000000', '#3A0A1033']} locations={[0, 0.3, 0.7, 1]} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
        <View style={{ position: 'absolute', top: 8, left: 8, right: 56, flexDirection: 'row', gap: 4, overflow: 'hidden' }}>{(wide ? tags : tags.slice(0, 3)).map((t, i) => <TagChip key={i} t={t} compact={!wide} />)}</View>
        {rating && rating > 0 ? (
          <View style={[st.row, { position: 'absolute', top: 8, right: 8, borderRadius: 50, backgroundColor: 'rgba(255,255,255,0.94)', paddingHorizontal: 7, paddingVertical: 3.5 }]}>
            <Icon name="star" size={13} color={Brand.SunDark} /><Txt k="labelSmall" bold> {rating.toFixed(1)}</Txt>
          </View>
        ) : (
          <View style={{ position: 'absolute', top: 8, right: 8, borderRadius: 50, backgroundColor: Brand.Sun, paddingHorizontal: 8, paddingVertical: 3.5 }}><Txt k="labelSmall" bold color="#826217">New</Txt></View>
        )}
        {offer ? <View style={{ position: 'absolute', left: 8, bottom: 30, borderRadius: 50, backgroundColor: Brand.Sun, paddingHorizontal: 8, paddingVertical: 3 }}><Txt k="labelSmall" bold color={Brand.Ink}>{offer}</Txt></View> : null}
      </View>
      {/* the glass panel, floating up over the photo's lower edge */}
      <View style={{ marginTop: -24, marginHorizontal: wide ? 10 : 4, borderRadius: 18, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.97)', borderWidth: 1, borderColor: '#E2E8F0',
        shadowColor: '#FDE3E4', shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: -2 }, elevation: 3, paddingHorizontal: wide ? 12 : 9, paddingTop: wide ? 10 : 8, paddingBottom: wide ? 10 : 8 }}>
        <LinearGradient pointerEvents="none" colors={['#E8E8F7', '#FFFFFF']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
        <Gleam delay={index} />
        <View style={st.row}><Icon name="place" size={12} color={Brand.Blue} /><Txt k="labelSmall" bold color={Brand.Blue} numberOfLines={1} style={{ flex: 1 }}> {place}</Txt></View>
        <Txt k={wide ? 'titleMedium' : 'titleSmall'} color={Brand.Ink} numberOfLines={2} style={{ marginTop: 2, minHeight: wide ? undefined : 36 }}>{title}</Txt>
        {price ? (
          <View style={[st.row, { marginTop: 7, paddingTop: 7, borderTopWidth: 1, borderTopColor: '#E2E8F0' }]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              {was ? <Txt k="labelSmall" bold color="#C2410C" numberOfLines={1}>Offer price</Txt> : null}
              <Txt numberOfLines={1}><Txt k={wide ? 'titleMedium' : 'titleSmall'} bold color={Brand.Ink}>{price}</Txt><Txt k="labelSmall" color={Brand.InkSoft}> {unit}</Txt></Txt>
            </View>
            <LinearGradient colors={RED_GRAD as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: wide ? 36 : 30, height: wide ? 36 : 30, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginLeft: 6 }}>
              <Icon name="arrow-forward" size={wide ? 19 : 16} color="#fff" />
            </LinearGradient>
          </View>
        ) : null}
        {note ? <Txt k="labelSmall" bold color={noteTone === 'warn' ? '#B45309' : '#0E8A5F'} numberOfLines={1} style={{ marginTop: 4 }}>{note}</Txt> : null}
      </View>
    </Press>
  );
}

/** The tags for a stay or resort card. */
export function listingTags(p: J): Tag[] {
  const badges = obj(p, 'badges') || {};
  const out: Tag[] = [];
  if (bool(badges, 'sponsored')) out.push({ text: 'Sponsored', bg: '#000000AA', fg: '#fff' });
  if (bool(badges, 'verified')) out.push(T_VERIFIED);
  if (bool(badges, 'favourite')) out.push({ text: '★', bg: Brand.Sun, fg: '#826217' });   // guest favourite: just the star
  if (bool(p, 'pay_at_property')) out.push(T_PROPERTY);
  if (obj(p, 'hourly')) out.push({ text: `${money(num(obj(p, 'hourly'), 'price'))}/hr`, bg: '#FFFFFF', fg: '#ED6E76', icon: 'schedule' });   // book by the hour
  return out.slice(0, 5);
}
export { T_VERIFIED, T_REFUND, T_PROPERTY };

/** A gentle, endless float (icons and badges that should catch the eye). */
export function Floaty({ children, distance = 6, ms = 1800, style }: { children: ReactNode; distance?: number; ms?: number; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }), Animated.timing(v, { toValue: 0, duration: ms, easing: Easing.inOut(Easing.cubic), useNativeDriver: true })]));
    l.start(); return () => l.stop();
  }, []);
  return <Animated.View style={[style, { transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-distance, distance] }) }] }]}>{children}</Animated.View>;
}

/** A soft pulse (unread dots, "new" badges). */
export function Pulse({ children }: { children: ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { const l = Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 1, duration: 700, useNativeDriver: true }), Animated.timing(v, { toValue: 0, duration: 700, useNativeDriver: true })])); l.start(); return () => l.stop(); }, []);
  return <Animated.View style={{ transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] }) }] }}>{children}</Animated.View>;
}

/** Moving light over a placeholder while content loads. */
export function Shimmer({ style }: { style: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { const l = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1300, easing: Easing.linear, useNativeDriver: true })); l.start(); return () => l.stop(); }, []);
  return (
    <View style={[{ backgroundColor: '#F1F5F9', overflow: 'hidden' }, style]}>
      <Animated.View style={{ position: 'absolute', top: 0, bottom: 0, width: 160, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-200, 500] }) }] }}>
        <LinearGradient colors={['#F1F5F9', '#E7EEF9', '#F1F5F9']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.4 }} style={{ flex: 1 }} />
      </Animated.View>
    </View>
  );
}

/** Placeholder cards while a list loads (two columns). */
export function SkeletonGrid({ rows = 2 }: { rows?: number }) {
  return (
    <View style={{ paddingHorizontal: 16 }}>
      {Array.from({ length: rows }, (_, r) => (
        <View key={r} style={{ flexDirection: 'row', gap: 12, paddingVertical: 6 }}>
          {[0, 1].map((c) => (
            <View key={c} style={{ flex: 1 }}>
              <Shimmer style={{ height: 150, borderRadius: 20 }} />
              <Shimmer style={{ marginTop: 10, width: '80%', height: 14, borderRadius: 7 }} />
              <Shimmer style={{ marginTop: 6, width: '50%', height: 12, borderRadius: 6 }} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

export const openProperty = (p: J) => Nav.navigate(`property/${text(p, 'kind', 'stay')}/${int(p, 'id')}`);

/** Two listings side by side (left and right); a single last one keeps half the width. */
export function GridRow({ row, index, open = openProperty }: { row: J[]; index: number; open?: (p: J) => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 12, paddingVertical: 6 }}>
      {row.map((p, j) => <Appear key={j} index={index * 2 + j} style={{ flex: 1 }}><GridPropertyCard p={p} index={index * 2 + j} onPress={() => open(p)} /></Appear>)}
      {row.length === 1 ? <View style={{ flex: 1 }} /> : null}
    </View>
  );
}
export const chunk = <T,>(a: T[], n = 2) => { const out: T[][] = []; for (let i = 0; i < a.length; i += n) out.push(a.slice(i, i + n)); return out; };

/** A stay or resort as a tall grid card (glass label on the photo). */
export function GridPropertyCard({ p, onPress, index }: { p: J; onPress: () => void; index?: number }) {
  const price = obj(p, 'price') || {};
  const offer = num(price, 'offer_nightly'); const nightly = num(price, 'nightly'); const total = obj(price, 'total');
  return (
    <GlassListingCard image={str(p, 'image')} title={text(p, 'title')} place={str(p, 'area') || str(p, 'location') || ''}
      price={total ? money(num(total, 'amount')) : money(offer ?? nightly)} unit={total ? `· ${int(total, 'nights')}n` : '/night'}
      was={!total && offer !== null && nightly !== null && offer < nightly ? money(nightly) : null}
      offer={offer !== null && nightly !== null && offer < nightly ? `${Math.round((1 - offer / nightly) * 100)}% OFF` : null}
      tags={listingTags(p)} rating={num(p, 'rating')} note={p && p.refundable === true ? '✓ Refundable' : null} noteTone="ok" onPress={onPress} index={index} />
  );
}

/** A stay or resort in a list (full width): the same glass card, wider. */
export function PropertyCard({ p, onPress }: { p: J; onPress: () => void }) {
  const price = obj(p, 'price') || {};
  const offer = num(price, 'offer_nightly'); const nightly = num(price, 'nightly'); const total = obj(price, 'total');
  return (
    <Appear style={{ paddingHorizontal: 16, paddingVertical: 8 }}>
      <GlassListingCard wide image={str(p, 'image')} title={text(p, 'title')} place={[str(p, 'area'), str(p, 'location')].filter(Boolean).join(', ')}
        price={total ? money(num(total, 'amount')) : (bool(price, 'from') ? 'from ' : '') + money(offer ?? nightly)}
        unit={total ? `for ${int(total, 'nights')} nights` : '/ night'} was={!total && offer !== null && nightly !== null && offer < nightly ? money(nightly) : null}
        offer={offer !== null && nightly !== null && offer < nightly ? `${Math.round((1 - offer / nightly) * 100)}% OFF` : null}
        tags={listingTags(p)} rating={num(p, 'rating')} note={str(p, 'cancellation')} noteTone="ok" onPress={onPress} />
    </Appear>
  );
}

export const catEmoji: Record<string, string> = { temple: '🛕', waterfall: '💧', hills: '⛰️', lake: '🏞️', park: '🎡', beach: '🏖️', wildlife: '🐘',
  heritage: '🏛️', museum: '🏛️', garden: '🌿', dam: '🌊', trek: '🥾', church: '⛪', mosque: '🕌', food: '🍛', shopping: '🛍️' };
export const weatherEmoji = (icon?: string | null) => ({ sun: '☀️', cloud_sun: '⛅', cloud: '☁️', fog: '🌫️', drizzle: '🌦️', rain: '🌧️', heavy_rain: '🌧️', storm: '⛈️', snow: '❄️' } as Record<string, string>)[icon || ''] || '🌤️';

/** A tourist place in a row: photo (or a coloured tile), name, category and how far / when to go. */
export function PlaceCard({ p, onPress, style }: { p: J; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <Press card onPress={onPress} style={[{ height: 230, borderRadius: 24, overflow: 'hidden', backgroundColor: Brand.Field,
      shadowColor: '#F8EEE8', shadowOpacity: 0.16, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 5 }, style]} accessibilityLabel={text(p, 'title')}>
      {str(p, 'image') ? <LivePhoto url={str(p, 'image')} corner={0} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
        : <LinearGradient colors={RED_GRAD as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.5 }} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}><Floaty><Text style={{ fontSize: 50 }}>{catEmoji[text(p, 'cat')] || '📍'}</Text></Floaty></LinearGradient>}
      <LinearGradient pointerEvents="none" colors={['#00000000', '#00000000', '#000000D9']} locations={[0, 0.4, 1]} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
      <View style={{ position: 'absolute', top: 10, left: 10, borderRadius: 50, backgroundColor: 'rgba(255,255,255,0.94)', paddingHorizontal: 9, paddingVertical: 4 }}><Txt k="labelSmall" bold>{text(p, 'category')}</Txt></View>
      <View style={{ position: 'absolute', left: 12, right: 12, bottom: 12 }}>
        <Txt k="titleMedium" color="#fff" numberOfLines={2} style={{ textShadowColor: '#00000080', textShadowRadius: 4 }}>{text(p, 'title')}</Txt>
        <View style={[st.row, { marginTop: 2 }]}><Icon name="place" size={12} color={Brand.Sun} /><Txt k="labelSmall" color="#FFFFFFE6" numberOfLines={1} style={{ flex: 1 }}> {str(p, 'distance_note') || text(p, 'location')}</Txt></View>
        {str(p, 'best_time') ? <View style={{ alignSelf: 'flex-start', marginTop: 6, borderRadius: 50, backgroundColor: Brand.Sun, paddingHorizontal: 8, paddingVertical: 3 }}><Txt k="labelSmall" bold color={Brand.Ink} numberOfLines={1}>🗓 {str(p, 'best_time')}</Txt></View> : null}
      </View>
    </Press>
  );
}

/** Rewards wallet balance (Explore, top right); "Rewards" for people not signed in. */
export function WalletChip() {
  const session = useSession();
  const tick = useAppState('refreshTick');
  const u = session?.user;
  const [bal, setBal] = useState<number | null>(u?.wallet ?? null);
  useEffect(() => {
    let alive = true;
    Api.get('wallet').then((w) => { if (!alive) return; setBal(!bool(w, 'on') && (num(w, 'balance') || 0) <= 0 ? null : num(w, 'balance')); }).catch(() => {});
    return () => { alive = false; };
  }, [u?.id, tick]);
  if (u && u.role !== 'guest') return null;
  const label = u && bal !== null ? money(bal) : !u ? 'Rewards' : null;
  if (!label) return null;
  return (
    <Pressable onPress={() => Nav.navigate(u ? 'wallet' : 'signup')} style={[st.row, { marginRight: 6, borderRadius: 50, backgroundColor: Brand.Sun, paddingHorizontal: 12, height: 38 }]} accessibilityLabel="Rewards wallet">
      <MaterialIcons name="account-balance-wallet" size={17} color="#3A2600" />
      <Text style={{ fontFamily: Fonts.bold, fontSize: 14, color: '#3A2600' }}> {label}</Text>
    </Pressable>
  );
}

/** A stay in the search results, MakeMyTrip style: big photo with the verified tag, name, place and type,
 *  the green rating badge, free cancellation, the price on the right and the host's offer as a yellow strip. */
export function StayListCard({ p, index = 0, onPress }: { p: J; index?: number; onPress?: () => void }) {
  const price = obj(p, 'price') || {};
  const nightly = num(price, 'nightly'); const offer = num(price, 'offer_nightly');
  const o = obj(price, 'offer');
  const rating = num(p, 'rating') || 0; const reviews = int(p, 'reviews');
  const word = rating >= 4.5 ? 'Excellent' : rating >= 4 ? 'Very good' : rating >= 3.5 ? 'Good' : '';
  const sub = [str(p, 'place') || str(p, 'location'), str(p, 'type'), int(p, 'bedrooms') ? `${int(p, 'bedrooms')} bedroom${int(p, 'bedrooms') === 1 ? '' : 's'}` : null].filter(Boolean).join(' · ');
  return (
    <Appear index={index} style={{ paddingHorizontal: 14, marginBottom: 14 }}>
      <Press card onPress={onPress || (() => openProperty(p))} accessibilityLabel={text(p, 'title')}
        style={[st.card8, { overflow: 'hidden' }]}>
        <View>
          <LivePhoto url={str(p, 'image')} corner={0} style={{ width: '100%', height: 168 }} />
          {bool(obj(p, 'badges'), 'verified') ? (
            <View style={[st.row, { position: 'absolute', left: 10, top: 10, borderRadius: 6, backgroundColor: '#FFFFFF', paddingHorizontal: 8, paddingVertical: 3 }]}>
              <Icon name="verified" size={14} color="#0E8A5F" /><Txt k="labelSmall" bold color="#0E8A5F"> Ground verified</Txt>
            </View>
          ) : null}
          {bool(obj(p, 'badges'), 'sponsored') ? <View style={{ position: 'absolute', right: 10, top: 10, borderRadius: 6, backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 8, paddingVertical: 3 }}><Txt k="labelSmall" bold color="#fff">Ad</Txt></View> : null}
        </View>
        <View style={{ flexDirection: 'row', padding: 12, gap: 10 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt k="titleMedium" bold numberOfLines={2}>{text(p, 'title')}</Txt>
            {sub ? <Txt k="bodySmall" color={Brand.Muted} numberOfLines={1} style={{ marginTop: 2 }}>{sub}</Txt> : null}
            {rating > 0 ? (
              <View style={[st.row, { marginTop: 6, gap: 6 }]}>
                <View style={[st.row, { borderRadius: 6, backgroundColor: '#0E9F6E', paddingHorizontal: 6, paddingVertical: 2 }]}><Txt k="labelSmall" bold color="#fff">{rating.toFixed(1)} </Txt><Icon name="star" size={11} color="#fff" /></View>
                {word ? <Txt k="labelMedium" bold>{word}</Txt> : null}
                {reviews ? <Txt k="labelSmall" color={Brand.Muted}>({reviews})</Txt> : null}
              </View>
            ) : <View style={{ marginTop: 6, alignSelf: 'flex-start', borderRadius: 6, backgroundColor: '#E8F7EF', paddingHorizontal: 7, paddingVertical: 2 }}><Txt k="labelSmall" bold color="#0E8A5F">New</Txt></View>}
            {bool(p, 'refundable') ? <Txt k="labelMedium" color="#0E8A5F" style={{ marginTop: 6 }}>✓ {text(p, 'cancellation', 'Free cancellation')}</Txt> : null}
          </View>
          <View style={{ alignItems: 'flex-end', justifyContent: 'flex-end' }}>
            {offer !== null && nightly !== null && offer < nightly ? <Txt k="bodySmall" color={Brand.Muted} style={{ textDecorationLine: 'line-through' }}>{money(nightly)}</Txt> : null}
            <Txt k="headlineSmall" style={{ fontSize: 19 }}>{money(offer ?? nightly)}</Txt>
            <Txt k="labelSmall" color={Brand.Muted}>per night</Txt>
          </View>
        </View>
        {o ? (
          <View style={[st.row, { backgroundColor: '#FFF6E5', paddingHorizontal: 12, paddingVertical: 7, gap: 6 }]}>
            <Icon name="local-offer" size={14} color="#C26A00" />
            <Txt k="labelMedium" color="#8A4B00" numberOfLines={1} style={{ flex: 1 }}>{text(o, 'badge')} applied — <Txt k="labelMedium" mono color="#8A4B00">{text(o, 'code')}</Txt></Txt>
          </View>
        ) : null}
      </Press>
    </Appear>
  );
}
