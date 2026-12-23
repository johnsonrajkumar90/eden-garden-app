/*
 * The first screen when the app opens and nobody is signed in — TripArro red, with the real stays as a stack of
 * travel postcards that deal themselves one after another, a dashed route with a little plane flying along it,
 * three short lines about the app, and a white sheet with Continue with Google / email — or look around first.
 * A background picture set by the admin shows softly through the red.
 */
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient as SvgGrad, Path, Rect, Stop } from 'react-native-svg';
import { Icon, Txt } from '../ui/kit';
import { Fonts } from '../theme';
import { J, objs, str, text } from '../core/json';
import { GoogleButton, startGoogleSignIn } from './Auth';

const travelSlides = [
  { tag: 'Verified stays', icon: 'verified', title: "Stays you'll love,\nchecked in person", sub: 'Homestays, villas and resorts — every one visited by our local team.' },
  { tag: 'TripArro AI', icon: 'auto-awesome', title: 'Plan the whole trip\nin one chat', sub: 'Ask in your own words. It finds stays, checks live dates and books when you say yes.' },
  { tag: 'Group trips', icon: 'groups', title: 'Travel together,\nplan together', sub: 'One plan for family and friends — places on a map, bookings and costs split by UPI.' },
];
// PG & Hostels picked on the first screen: the same welcome, in indigo, about PGs
const pgSlides = [
  { tag: 'For students', icon: 'school', title: 'Find a PG near\nyour college', sub: 'See the rent, food and rules, then book a free visit. The address is shared once the owner confirms.' },
  { tag: 'Boys · Girls · Co-living', icon: 'night-shelter', title: 'Rent by the month,\nnot by the night', sub: 'Single, double and triple sharing — with the deposit and notice period shown up front.' },
  { tag: 'My PG', icon: 'delivery-dining', title: 'Your PG, and\neverything around it', sub: 'Link your PG and see the restaurants, laundry and services near it — order food online.' },
];
const SLIDE_MS = 4800;

export default function Welcome({ welcome, onEmail, onExplore, onPage, mode = 'travel' }: { welcome: J | null; onEmail: () => void; onExplore: () => void; onPage: (slug: string) => void; mode?: 'travel' | 'pg' }) {
  const pg = mode === 'pg';
  const slides = pg ? pgSlides : travelSlides;
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [calm, setCalm] = useState(false);   // "reduce motion" on the phone: no flying, no dealing
  const words = useRef(new Animated.Value(1)).current;
  const fly = useRef(new Animated.Value(0)).current;
  const cards = objs(welcome, pg ? 'pg_cards' : 'cards').slice(0, 3);
  const bg = str(welcome, 'background');

  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then(setCalm).catch(() => {}); }, []);
  useEffect(() => {   // a new slide every few seconds (by the clock, so it works with animations off too)
    words.setValue(0);
    Animated.timing(words, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    const t = setTimeout(() => setPage((x) => (x + 1) % slides.length), SLIDE_MS);
    return () => clearTimeout(t);
  }, [page]);
  useEffect(() => {   // the little plane along the dashed route
    if (calm) return;
    const l = Animated.loop(Animated.timing(fly, { toValue: 1, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }));
    l.start(); return () => l.stop();
  }, [calm]);

  const s = slides[page];
  const short = height < 700;   // small phones: a smaller card stack
  const cardW = Math.min(width * (short ? 0.5 : 0.58), 260);
  return (
    <Modal visible animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onExplore}>
      <View style={{ flex: 1, backgroundColor: '#F2F4F7' }}>
        {bg ? <Image source={{ uri: bg }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
        <LinearGradient style={StyleSheet.absoluteFill} colors={pg ? ['rgba(30,27,75,0.97)', 'rgba(49,46,129,0.9)', 'rgba(67,56,202,0.9)', 'rgba(30,27,75,0.98)'] : bg ? ['rgba(6,17,33,0.94)', 'rgba(13,43,82,0.78)', 'rgba(10,31,60,0.86)', 'rgba(6,17,33,0.97)'] : ['#E2EDFD', '#F2F4F7', '#EEF2F7', '#061121']}
          locations={[0, 0.35, 0.7, 1]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} />
        <RouteLine width={width} top={insets.top + 64} fly={fly} calm={calm} icon={pg ? 'location-on' : 'flight'} />

        <View style={{ flex: 1, paddingTop: insets.top + 8 }}>
          {/* the logo and "look around" */}
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, height: 48 }}>
            <Image source={require('../../assets/logo_white.png')} style={{ height: 34, width: 130 }} contentFit="contain" contentPosition="left" accessibilityLabel="TripArro" />
            <View style={{ flex: 1 }} />
            <Pressable onPress={onExplore} hitSlop={10} accessibilityRole="button"
              style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 50, backgroundColor: 'rgba(15,32,56,0.16)', borderWidth: 1, borderColor: '#E2E8F0', paddingLeft: 14, paddingRight: 8, paddingVertical: 7 }}>
              <Txt k="labelLarge" bold color="#fff">Look around</Txt><Icon name="chevron-right" size={18} color="#fff" />
            </Pressable>
          </View>

          {/* the stays as postcards */}
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Postcards cards={cards} page={page} cardW={cardW} calm={calm} pg={pg} />
          </View>

          {/* what the app does */}
          <Animated.View style={{ paddingHorizontal: 26, opacity: words, transform: [{ translateY: words.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', borderRadius: 50, backgroundColor: pg ? '#C7D2FE' : '#FFC42E', paddingHorizontal: 10, paddingVertical: 4 }}>
              <Icon name={s.icon} size={14} color={pg ? '#1E1B4B' : '#825A17'} /><Txt k="labelMedium" bold color={pg ? '#1E1B4B' : '#825A17'} style={{ marginLeft: 4 }}>{s.tag}</Txt>
            </View>
            <Text style={{ fontFamily: Fonts.b, fontSize: short ? 27 : 31, lineHeight: short ? 32 : 37, color: '#fff', marginTop: 10 }} accessibilityRole="header">{s.title}</Text>
            <Txt color="rgba(255,255,255,0.88)" style={{ marginTop: 8 }}>{s.sub}</Txt>
          </Animated.View>
          <View style={{ flexDirection: 'row', gap: 6, paddingHorizontal: 26, marginTop: 14, marginBottom: 16 }}>
            {slides.map((x, i) => (
              <Pressable key={i} onPress={() => setPage(i)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Show ${x.tag}`}
                style={{ height: 6, width: i === page ? 26 : 6, borderRadius: 3, backgroundColor: i === page ? '#FFFFFF' : 'rgba(15,32,56,0.45)' }} />
            ))}
          </View>

          {/* sign in */}
          <View style={{ backgroundColor: '#E8E9F7', borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 22, paddingTop: 20, paddingBottom: insets.bottom + 14 }}>
            <GoogleButton label="Continue with Google" onPress={async () => setErr(await startGoogleSignIn())} />
            <View style={{ height: 10 }} />
            <Pressable onPress={onEmail} accessibilityRole="button"
              style={({ pressed }) => ({ height: 52, borderRadius: 16, backgroundColor: pressed ? '#BB0022' : '#E12435', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.98 : 1 }] })}>
              <Icon name="mail-outline" color="#fff" /><Txt k="titleMedium" color="#fff" style={{ marginLeft: 8 }}>Continue with email</Txt>
            </Pressable>
            {err ? <Txt k="bodySmall" color="#B42318" style={{ marginTop: 8 }}>{err}</Txt> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', marginTop: 12 }}>
              <Icon name="lock-outline" size={14} color="#B5A9A6" />
              <Txt k="labelMedium" color="#B5A9A6"> We never share your details.  </Txt>
              <Txt k="labelMedium" color="#B5A9A6" style={{ textDecorationLine: 'underline' }} onPress={() => onPage('privacy')}>Privacy</Txt>
              <Txt k="labelMedium" color="#B5A9A6">  ·  </Txt>
              <Txt k="labelMedium" color="#B5A9A6" style={{ textDecorationLine: 'underline' }} onPress={() => onPage('cancellation')}>Cancellation</Txt>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

/**
 * The real stays as postcards on a little pile: the front one shows a stay with its place; every few seconds the
 * next one is dealt onto the top. Without stays yet, a drawn hill-country card is shown.
 */
function Postcards({ cards, page, cardW, calm, pg = false }: { cards: J[]; page: number; cardW: number; calm: boolean; pg?: boolean }) {
  const deal = useRef(new Animated.Value(1)).current;
  const n = Math.max(cards.length, 1);
  const front = page % n;
  useEffect(() => {
    deal.setValue(calm ? 1 : 0);
    if (!calm) Animated.spring(deal, { toValue: 1, useNativeDriver: true, speed: 7, bounciness: 7 }).start();
  }, [front, calm]);
  const h = cardW * 1.3;
  const order = Array.from({ length: n }, (_, i) => (front + n - 1 - i) % n);   // back to front
  return (
    <View style={{ width: cardW + 80, height: h + 40, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Stays on TripArro">
      {order.map((idx, k) => {
        const depth = n - 1 - k;   // 0 = the front card
        const c = cards[idx];
        const rot = depth === 0 ? deal.interpolate({ inputRange: [0, 1], outputRange: ['10deg', '-3deg'] }) : `${depth % 2 ? 7 : -9}deg`;
        const tx = depth === 0 ? deal.interpolate({ inputRange: [0, 1], outputRange: [90, 0] }) : (depth % 2 ? 28 : -28);
        const op = depth === 0 ? deal.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 1, 1] }) : 1;
        return (
          <Animated.View key={idx} style={{ position: 'absolute', opacity: op as any, transform: [{ translateX: tx as any }, { translateY: depth * 6 }, { rotate: rot as any }, { scale: 1 - depth * 0.06 }],
            width: cardW, height: h, borderRadius: 24, backgroundColor: '#FFFFFF', padding: 7, elevation: 12 - depth * 3, shadowColor: '#FFE0E5', shadowOpacity: 0.35, shadowRadius: 18, shadowOffset: { width: 0, height: 10 } }}>
            <View style={{ flex: 1, borderRadius: 18, overflow: 'hidden', backgroundColor: '#E8E8F8' }}>
              {c ? <Image source={{ uri: text(c, 'image') }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} /> : <MiniHills />}
              <LinearGradient colors={['transparent', 'rgba(20,4,6,0.62)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '45%' }} />
              {/* a postmark in the corner */}
              <View style={{ position: 'absolute', top: 10, right: 10, width: 46, height: 46, borderRadius: 23, borderWidth: 2, borderColor: '#E2E8F0', borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-14deg' }] }}>
                <Icon name={pg ? 'school' : 'flight'} size={20} color="#fff" />
              </View>
              <View style={{ position: 'absolute', left: 12, right: 12, bottom: 12, flexDirection: 'row', alignItems: 'center' }}>
                <Icon name="place" size={16} color="#FFC42E" />
                <Txt k="titleSmall" bold color="#fff" numberOfLines={1} style={{ marginLeft: 4, flex: 1 }}>{c ? text(c, 'label') || (pg ? 'TripArro PG' : 'TripArro stay') : pg ? 'Your PG' : 'Your next trip'}</Txt>
              </View>
            </View>
          </Animated.View>
        );
      })}
    </View>
  );
}

/** The dashed route across the top with a small plane flying along it (still when the phone asks for less motion). */
export function RouteLine({ width: w, top, fly, calm, icon = 'flight' }: { width: number; top: number; fly: Animated.Value; calm: boolean; icon?: string }) {
  const y = (x: number) => 44 - 32 * Math.sin((x / w) * Math.PI);
  let d = `M-10 ${y(-10).toFixed(1)}`;
  for (let i = 0; i <= 30; i++) { const x = (w + 20) * (i / 30) - 10; d += ` L${x.toFixed(1)} ${y(x).toFixed(1)}`; }
  const stops = [0, 0.25, 0.5, 0.75, 1];
  const xs = stops.map((t) => -20 + (w + 40) * t);
  const tx = fly.interpolate({ inputRange: stops, outputRange: xs.map((x) => x - 11) });
  const ty = fly.interpolate({ inputRange: stops, outputRange: xs.map((x) => y(x) - 11) });
  const rot = fly.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['60deg', '90deg', '120deg'] });
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top, height: 64 }}>
      <Svg width={w} height={64}><Path d={d} stroke="#E2E8F0" strokeWidth={2} strokeDasharray="6 8" fill="none" /></Svg>
      {calm ? null : (
        <Animated.View style={{ position: 'absolute', left: 0, top: 0, transform: [{ translateX: tx }, { translateY: ty }, { rotate: icon === 'flight' ? rot : '0deg' }] }}>
          <Icon name={icon} size={22} color="#FFC42E" />
        </Animated.View>
      )}
    </View>
  );
}

/** A small drawn hill view for a postcard when no stays are set yet. */
function MiniHills() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 130" preserveAspectRatio="xMidYMid slice">
      <Defs><SvgGrad id="msky" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#992400" /><Stop offset="1" stopColor="#F8F0E7" /></SvgGrad></Defs>
      <Rect width="100" height="130" fill="url(#msky)" />
      <Circle cx="72" cy="38" r="12" fill="#F9F7E6" />
      <Path d="M0 90 L20 70 L38 84 L58 62 L80 80 L100 66 L100 130 L0 130 Z" fill="#E86A5A" />
      <Path d="M0 104 L26 88 L50 100 L74 86 L100 98 L100 130 L0 130 Z" fill="#B3122A" />
    </Svg>
  );
}
