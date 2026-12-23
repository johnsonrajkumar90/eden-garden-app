/*
 * PG & Hostels mode: the mode switch on Home, the "What are you looking for?" sheet, the first screen when nobody is
 * signed in, the short "Welcome back — PG mode" screen after a PG account signs in, and the PG Home itself.
 * See src/core/mode.ts for when the app is in which mode.
 */
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Api } from '../core/api';
import { useAppState, useLoader, useSession } from '../core/state';
import { J, int, obj, objs, str, text } from '../core/json';
import { AppMode, PG_GRAD, PG_INDIGO, setMode } from '../core/mode';
import { current as currentLoc, lastFix } from '../core/location';
import { Brand, Fonts } from '../theme';
import { HeadButton, Icon, OffBar, Photo, Press, SectionTitle, TopBar, Txt, st } from '../ui/kit';
import { Nav } from '../nav';
import { DOCK_SPACE } from '../ui/dock';
import { PgCard } from './Pg';

const RED_GRAD = ['#9E0F26', '#C8102E', '#E12435'] as const;

/** Switch modes: the app goes back to Home in the other mode. */
export function goMode(m: AppMode) {
  Haptics.selectionAsync().catch(() => {});
  setMode(m);
  Nav.home();
}

/* ---------- the switch at the top of Home ---------- */

/** "Homestays & Resorts | PG & Hostels" on Home. Tapping the other side opens the chooser sheet. */
export function ModeSwitch() {
  const mode = useAppState('mode');
  const [sheet, setSheet] = useState(false);
  const seg = (m: AppMode, label: string, icon: string) => {
    const on = mode === m;
    return (
      <Pressable key={m} onPress={() => { if (!on) setSheet(true); }} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label}
        style={({ pressed }) => [st.row, { flex: 1, height: 40, borderRadius: 12, justifyContent: 'center', gap: 6, backgroundColor: on ? '#FFFFFF' : 'transparent', opacity: pressed && !on ? 0.7 : 1,
          shadowColor: '#14102E', shadowOpacity: on ? 0.3 : 0, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: on ? 4 : 0 }]}>
        <Icon name={icon} size={17} color={on ? (m === 'pg' ? PG_INDIGO : '#C8102E') : '#FFFFFF'} />
        <Txt k="labelLarge" bold={on} color={on ? (m === 'pg' ? PG_INDIGO : '#C8102E') : '#FFFFFF'} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>{label}</Txt>
      </Pressable>
    );
  };
  return (
    <>
      <View accessibilityRole="tablist" style={[st.row, { marginTop: 12, padding: 4, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.2)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' }]}>
        {seg('travel', 'Homestays & Resorts', 'cottage')}
        {seg('pg', 'PG & Hostels', 'school')}
      </View>
      <ModeSheet open={sheet} onClose={() => setSheet(false)} />
    </>
  );
}

/** The photo for each mode (Admin → Home page → app screens, else a real stay / PG). */
function modePhoto(m: AppMode): string | null {
  return str(obj(Api.session?.raw || null, 'mode_photos'), m === 'pg' ? 'pg' : 'stay');
}

/** One mode as a tall photo card: the photo, the mode's colour fading up from the bottom, its name and what it is for. */
function ModeTile({ m, here, onPress }: { m: AppMode; here: boolean; onPress: () => void }) {
  const pg = m === 'pg';
  const img = modePhoto(m);
  return (
    <View style={{ flex: 1 }}>
    <Press onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: here }} accessibilityLabel={(pg ? 'PG and Hostels' : 'Homestays and Resorts') + (here ? ', you are here' : '')}
      style={{ height: 250, borderRadius: 24, overflow: 'hidden', backgroundColor: pg ? '#312E81' : '#9E0F26', borderWidth: here ? 3 : 0, borderColor: pg ? '#A5B4FC' : '#FDA4AF' }}>
      {img ? <Image source={{ uri: img }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} /> : null}
      <LinearGradient colors={pg ? ['rgba(30,27,75,0.05)', 'rgba(30,27,75,0.55)', 'rgba(30,27,75,0.96)'] : ['rgba(90,7,20,0.05)', 'rgba(110,10,25,0.55)', 'rgba(120,10,28,0.96)']} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
      {here ? (
        <View style={[st.row, { position: 'absolute', top: 10, left: 10, gap: 4, backgroundColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 }]}>
          <Icon name="check-circle" size={14} color={pg ? PG_INDIGO : '#C8102E'} /><Txt k="labelSmall" bold color={pg ? PG_INDIGO : '#C8102E'}>You're here</Txt>
        </View>
      ) : null}
      <View style={{ position: 'absolute', left: 12, right: 12, bottom: 12 }}>
        <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.2)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.45)', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={pg ? 'school' : 'cottage'} size={21} color="#fff" />
        </View>
        <Txt k="titleMedium" bold color="#fff" style={{ marginTop: 8 }}>{pg ? 'PG & Hostels' : 'Homestays & Resorts'}</Txt>
        <Txt k="labelSmall" color="rgba(255,255,255,0.88)" numberOfLines={2}>{pg ? 'Rent by the month, near your college' : 'Holiday stays, resorts and pet stays'}</Txt>
        {here ? null : (
          <View style={[st.row, { marginTop: 10, alignSelf: 'flex-start', gap: 4, backgroundColor: '#FFFFFF', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 7 }]}>
            <Txt k="labelMedium" bold color={pg ? PG_INDIGO : '#C8102E'}>Switch</Txt><Icon name="arrow-forward" size={15} color={pg ? PG_INDIGO : '#C8102E'} />
          </View>
        )}
      </View>
    </Press>
    </View>
  );
}

/** "What are you looking for?": the sheet the switch opens — the two modes side by side, the one you're in marked. */
export function ModeSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const mode = useAppState('mode');
  const pick = (m: AppMode) => { onClose(); if (m !== mode) setTimeout(() => goMode(m), 180); };
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent><OffBar>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(15,10,30,0.55)' }} onPress={onClose} accessibilityLabel="Close" />
      <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 16, paddingTop: 12, paddingBottom: insets.bottom + 18 }}>
        <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: '#CBD5E1', alignSelf: 'center', marginBottom: 14 }} />
        <View style={[st.row, { alignItems: 'flex-start' }]}>
          <View style={{ flex: 1 }}>
            <Txt k="headlineSmall" bold color={Brand.Ink} accessibilityRole="header">What are you looking for?</Txt>
            <Txt k="bodySmall" color={Brand.InkSoft} style={{ marginTop: 2 }}>TripArro shows only what fits.</Txt>
          </View>
          <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close" style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="close" size={20} color="#334155" />
          </Pressable>
        </View>
        <View style={[st.row, { gap: 12, marginTop: 14 }]}>
          <ModeTile m="travel" here={mode === 'travel'} onPress={() => pick('travel')} />
          <ModeTile m="pg" here={mode === 'pg'} onPress={() => pick('pg')} />
        </View>
        <View style={[st.row, { gap: 10, marginTop: 14, borderRadius: 16, backgroundColor: '#F1F5F9', paddingHorizontal: 12, paddingVertical: 10 }]}>
          <View style={[st.row, { gap: -6 }]}>
            <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#F1ECFF', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#F1F5F9' }}><Icon name="room-service" size={14} color="#6D4AD6" /></View>
            <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#FFEEF5', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#F1F5F9' }}><Icon name="groups" size={14} color="#C2185B" /></View>
          </View>
          <Txt k="bodySmall" color="#334155" style={{ flex: 1 }}><Txt k="bodySmall" bold color="#0F172A">Services</Txt> and <Txt k="bodySmall" bold color="#0F172A">Group trips</Txt> are in both.</Txt>
        </View>
      </View>
    </OffBar></Modal>
  );
}

/* ---------- the first screen (nobody signed in) ---------- */

/** The phone asks for less motion: no entrances, zooms or pulses. */
function useCalm() {
  const [calm, setCalm] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setCalm).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setCalm);
    return () => sub.remove();
  }, []);
  return calm;
}

function StartCard({ m, image, onPress, index, calm }: { m: AppMode; image: string | null; onPress: () => void; index: number; calm: boolean }) {
  const pg = m === 'pg';
  // the card rises in (one after the other), the photo drifts slowly closer, the arrow breathes
  const enter = useRef(new Animated.Value(calm ? 1 : 0)).current;
  const zoom = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (calm) { enter.setValue(1); return; }
    Animated.sequence([Animated.delay(180 + index * 160), Animated.spring(enter, { toValue: 1, useNativeDriver: true, speed: 10, bounciness: 7 })]).start();
    const z = Animated.loop(Animated.sequence([
      Animated.timing(zoom, { toValue: 1, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(zoom, { toValue: 0, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    const pl = Animated.loop(Animated.sequence([Animated.delay(index * 700), Animated.timing(pulse, { toValue: 1, duration: 1400, easing: Easing.out(Easing.cubic), useNativeDriver: true }), Animated.timing(pulse, { toValue: 0, duration: 0, useNativeDriver: true }), Animated.delay(900)]));
    z.start(); pl.start();
    return () => { z.stop(); pl.stop(); };
  }, [calm]);
  return (
    <Animated.View style={{ flex: 1, opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) }, { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] }}>
    <Press onPress={onPress} accessibilityRole="button" accessibilityLabel={pg ? 'Searching for a PG or hostel' : 'Searching for a homestay or resort'}
      style={{ flex: 1, borderRadius: 28, overflow: 'hidden', backgroundColor: pg ? '#3730A3' : '#B91C1C', shadowColor: pg ? '#312E81' : '#9E0F26', shadowOpacity: 0.35, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 8 }}>
      {image ? (
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: zoom.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] }) }] }]}>
          <Image source={{ uri: image }} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} />
        </Animated.View>
      ) : null}
      <LinearGradient colors={pg ? ['rgba(15,12,46,0)', 'rgba(20,16,70,0.92)'] : ['rgba(60,5,15,0)', 'rgba(80,6,18,0.9)']} locations={[0.3, 1]} style={StyleSheet.absoluteFill} />
      <View style={[st.row, { position: 'absolute', left: 18, top: 16, gap: 6 }]}>
        {(pg ? ['PGs', 'Hostels'] : ['Homestays', 'Resorts']).map((c) => (
          <View key={c} style={{ backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}><Txt k="labelSmall" bold color={pg ? PG_INDIGO : '#9E0F26'}>{c}</Txt></View>
        ))}
      </View>
      <View style={[st.row, { position: 'absolute', left: 18, right: 18, bottom: 18, gap: 12, alignItems: 'flex-end' }]}>
        <View style={{ flex: 1 }}>
          <Txt k="labelMedium" bold color={pg ? '#C7D2FE' : '#FECDD3'}>{pg ? 'For students · rent by the month' : 'Holiday stays · by the night'}</Txt>
          <Txt k="titleLarge" bold color="#fff" style={{ marginTop: 4, fontSize: 23, lineHeight: 28, textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 8 }}>{pg ? 'Searching for a PG or hostel?' : 'Searching for a homestay or resort?'}</Txt>
        </View>
        <View style={{ width: 54, height: 54, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View pointerEvents="none" style={{ position: 'absolute', width: 54, height: 54, borderRadius: 27, backgroundColor: '#FFFFFF',
            opacity: pulse.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 0.45, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.6] }) }] }} />
          <View style={{ width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: pg ? '#FFFFFF' : '#C8102E', borderWidth: pg ? 0 : 2, borderColor: 'rgba(255,255,255,0.85)' }}>
            <Icon name="arrow-forward" size={22} color={pg ? PG_INDIGO : '#FFFFFF'} />
          </View>
        </View>
      </View>
    </Press>
    </Animated.View>
  );
}

/** The first screen when the app opens and nobody is signed in: homestays & resorts, or PG & hostels. */
export function StartChoice({ welcome, onPick, onSignIn }: { welcome: J | null; onPick: (m: AppMode) => void; onSignIn: () => void }) {
  const insets = useSafeAreaInsets();
  const start = obj(welcome, 'start');
  const calm = useCalm();
  const head = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(head, { toValue: 1, duration: calm ? 1 : 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [calm]);
  const headStyle = { opacity: head, transform: [{ translateY: head.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] };
  return (
    <Modal visible animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => onPick('travel')}>
      <View style={{ flex: 1, backgroundColor: '#F4F6FB', paddingTop: insets.top + 14, paddingBottom: insets.bottom + 16, paddingHorizontal: 18 }}>
        <View style={[st.row, { justifyContent: 'space-between' }]}>
          <Txt k="titleLarge" bold color="#C8102E" style={{ fontSize: 22 }}>TripArro</Txt>
          <Pressable onPress={onSignIn} hitSlop={10} accessibilityRole="button"><Txt k="labelLarge" bold color="#475569">Sign in</Txt></Pressable>
        </View>
        <Animated.View style={headStyle}>
          <Txt k="headlineMedium" bold accessibilityRole="header" style={{ marginTop: 16, fontFamily: Fonts.b, fontSize: 30, lineHeight: 34 }}>What are you{'\n'}looking for today?</Txt>
          <Txt k="bodyMedium" color="#475569" style={{ marginTop: 6 }}>Pick one. You can switch any time from Home.</Txt>
        </Animated.View>
        <View style={{ flex: 1, gap: 14, marginTop: 18 }}>
          <StartCard m="travel" image={str(start, 'stay')} onPress={() => onPick('travel')} index={0} calm={calm} />
          <StartCard m="pg" image={str(start, 'pg')} onPress={() => onPick('pg')} index={1} calm={calm} />
        </View>
        <View style={[st.row, { gap: 8, justifyContent: 'center', marginTop: 14 }]}>
          <Icon name="swap-horiz" size={16} color="#475569" /><Txt k="bodySmall" color="#475569">Services and Group trips are in both</Txt>
        </View>
      </View>
    </Modal>
  );
}

/* ---------- signed in with a PG account ---------- */

/** "Welcome back — your account is a PG & Hostels account": shown once after signing in, then PG Home (2 seconds or Continue). */
export function PgHello({ name, onDone }: { name: string; onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const my = useLoader(() => Api.get('pg/my-pg').catch(() => ({} as J)), []);
  const pgName = text(obj(my.data, 'pg'), 'name') || text(obj(my.data, 'pending'), 'name');
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    const t = setTimeout(onDone, 2600);
    return () => clearTimeout(t);
  }, []);
  const first = name.trim().split(/\s+/)[0] || '';
  return (
    <Modal visible animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onDone}>
      <LinearGradient colors={PG_GRAD as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom + 24, paddingHorizontal: 24 }}>
        <Animated.View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}>
          <View style={{ width: 84, height: 84, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.14)', borderWidth: 1, borderColor: 'rgba(199,210,254,0.45)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="school" size={42} color="#fff" />
          </View>
          <Txt k="labelLarge" bold color="#C7D2FE" style={{ marginTop: 22 }}>Signed in</Txt>
          <Txt k="headlineMedium" bold color="#fff" accessibilityRole="header" style={{ marginTop: 6, textAlign: 'center' }}>{first ? `Welcome back, ${first}` : 'Welcome back'}</Txt>
          <Txt color="#E0E7FF" style={{ marginTop: 10, textAlign: 'center' }}>Your account is a PG & Hostels account, so TripArro opens in PG mode.</Txt>
          <View style={{ alignSelf: 'stretch', marginTop: 26, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.10)', borderWidth: 1, borderColor: 'rgba(199,210,254,0.3)', padding: 14, gap: 8 }}>
            {[pgName ? `My PG: ${pgName}` : 'PGs near your college, visits and My PG', 'Opens in PG mode every time, while you stay signed in', 'Switch to Homestays & Resorts any time from Home'].map((t) => (
              <View key={t} style={[st.row, { gap: 10, alignItems: 'flex-start' }]}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#FFC21A', marginTop: 6 }} /><Txt color="#fff" style={{ flex: 1 }}>{t}</Txt></View>
            ))}
          </View>
        </Animated.View>
        <Press onPress={onDone} accessibilityRole="button" style={{ height: 54, borderRadius: 18, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
          <Txt k="titleSmall" bold color={PG_INDIGO}>Continue</Txt>
        </Press>
      </LinearGradient>
    </Modal>
  );
}

/* ---------- PG Home ---------- */

const TILES: [string, string, string, string, string][] = [
  ['Boys PG', 'face', '#E0F2FE', '#0369A1', 'pgs?for=boys'],
  ['Girls PG', 'face-3', '#FCE7F3', '#BE185D', 'pgs?for=girls'],
  ['Co-living', 'groups', '#DCFCE7', '#15803D', 'pgs?for=coliving'],
  ['Near me', 'near-me', '#FEF3C7', '#B45309', 'mypg'],
  ['Visits', 'event', '#EDE9FE', '#6D28D9', 'pgvisits'],
];

/** One PG tile: icon in a coloured square, a short name under it; sinks a little when tapped. */
function PgTile({ t }: { t: [string, string, string, string, string] }) {
  const [label, icon, bg, c, go] = t;
  const p = useRef(new Animated.Value(0)).current;
  const to = (v: number) => Animated.spring(p, { toValue: v, useNativeDriver: true, speed: v ? 40 : 20, bounciness: v ? 0 : 10 }).start();
  return (
    <Pressable onPress={() => { Haptics.selectionAsync().catch(() => {}); Nav.navigate(go); }} onPressIn={() => to(1)} onPressOut={() => to(0)} accessibilityRole="button" accessibilityLabel={label} style={{ flex: 1, alignItems: 'center' }}>
      <Animated.View style={{ width: 52, height: 52, borderRadius: 17, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)',
        transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [1, 0.88] }) }], shadowColor: '#14102E', shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 4 }}>
        <Icon name={icon} size={25} color={c} />
      </Animated.View>
      <Txt k="labelSmall" bold color="#fff" numberOfLines={1} style={{ marginTop: 6, fontSize: 12 }}>{label}</Txt>
    </Pressable>
  );
}

/** My PG on PG Home: the linked PG with its cover, the request waiting for the owner, or "link your PG". */
function MyPgCard() {
  const session = useSession();
  const tick = useAppState('refreshTick');
  const l = useLoader(() => (session?.user ? Api.get('pg/my-pg') : Promise.resolve({} as J)), [session?.user?.id, tick]);
  const pg = obj(l.data, 'pg'); const pend = obj(l.data, 'pending');
  if (pg) {
    const img = str(pg, 'image'); const online = int(l.data, 'online_count');
    return (
      <Press onPress={() => Nav.navigate('mypg')} accessibilityRole="button" accessibilityLabel={`My PG, ${text(pg, 'name')}`} style={{ marginHorizontal: 16, marginTop: 16, height: 124, borderRadius: 22, overflow: 'hidden', backgroundColor: '#1E1B4B' }}>
        {img ? <Photo url={img} corner={0} style={StyleSheet.absoluteFill} /> : null}
        <LinearGradient colors={['rgba(15,12,46,0.94)', 'rgba(15,12,46,0.4)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
        <View style={{ position: 'absolute', left: 14, top: 12, right: 14 }}>
          <View style={{ alignSelf: 'flex-start', backgroundColor: '#C7D2FE', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}><Txt k="labelSmall" bold color="#1E1B4B">My PG</Txt></View>
          <Txt k="titleMedium" bold color="#fff" numberOfLines={1} style={{ marginTop: 6 }}>{text(pg, 'name')}</Txt>
          <Txt k="labelSmall" color="#E0E7FF" numberOfLines={1}>{[str(pg, 'area'), online ? `${online} near you take online orders` : 'Services near your PG'].filter(Boolean).join(' · ')}</Txt>
        </View>
        <View style={{ position: 'absolute', right: 12, bottom: 12, backgroundColor: '#fff', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7 }}><Txt k="labelMedium" bold color={PG_INDIGO}>{online ? 'Order food' : 'Open'}</Txt></View>
      </Press>
    );
  }
  return (
    <Press onPress={() => Nav.navigate('mypg')} accessibilityRole="button" style={[st.row, { marginHorizontal: 16, marginTop: 16, gap: 12, borderRadius: 20, padding: 14, backgroundColor: pend ? '#EEF0FF' : '#FFFFFF', borderWidth: 1.5, borderColor: pend ? '#A5B4FC' : '#E0E7FF' }]}>
      <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: pend ? '#FFFFFF' : '#EEF0FF', alignItems: 'center', justifyContent: 'center' }}><Icon name={pend ? 'hourglass-top' : 'night-shelter'} size={22} color={PG_INDIGO} /></View>
      <View style={{ flex: 1 }}>
        <Txt k="titleSmall" bold color="#1E1B4B">{pend ? `Waiting for ${text(pend, 'name')} to accept` : 'Live in a PG already?'}</Txt>
        <Txt k="bodySmall" color="#4338CA">{pend ? 'We told the owner. You get a notification when they accept.' : 'Link it and see restaurants and services near it — order food online.'}</Txt>
      </View>
      <Icon name="chevron-right" size={22} color={PG_INDIGO} />
    </Press>
  );
}

/** Home in PG & Hostels mode. */
export function PgModeHome() {
  const session = useSession();
  const { width } = useWindowDimensions();
  const [q, setQ] = useState('');
  const near = useLoader(async () => {
    let pos: { lat: number; lng: number } | null = lastFix;
    if (!pos) { try { const r = await currentLoc(4000, false); if (r.kind === 'found') pos = r; } catch {} }
    return Api.get('pg/home', pos ? { lat: pos.lat.toFixed(3), lng: pos.lng.toFixed(3) } : {});
  }, []);
  const items = objs(near.data, 'items');
  const city = str(near.data, 'city') || '';
  const first = (session?.user?.name || '').trim().split(/\s+/)[0] || '';
  const search = () => Nav.navigate(`pgs?q=${encodeURIComponent(q.trim())}`);
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: DOCK_SPACE + 20 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <TopBar style={{ paddingLeft: 16, paddingRight: 12, paddingTop: 8, paddingBottom: 16 }}>
        <View style={st.row}>
          <Image source={require('../../assets/logo_white.png')} style={{ height: 30, width: 112 }} contentFit="contain" contentPosition="left" accessibilityLabel="TripArro" />
          <View style={{ backgroundColor: '#C7D2FE', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, marginLeft: 4 }}><Txt k="labelSmall" bold color="#1E1B4B">PG & Hostels</Txt></View>
          <View style={{ flex: 1 }} />
          <HeadButton icon="notifications-none" label="Notifications" onPress={() => Nav.navigate(session?.user ? 'notifications' : 'login')} />
        </View>
        <ModeSwitch />
        <Txt k="headlineMedium" bold color="#fff" style={{ marginTop: 14 }}>{first ? `Find your PG, ${first}` : 'Find your PG'}</Txt>
        <Txt k="bodySmall" color="#C7D2FE" style={{ marginTop: 2 }}>Rent by the month · book a free visit first</Txt>
        <View style={[st.row, { marginTop: 12, gap: 8, backgroundColor: '#fff', borderRadius: 16, paddingLeft: 14, paddingRight: 6, paddingVertical: 5 }]}>
          <Icon name="search" size={20} color="#4F46E5" />
          <TextInput value={q} onChangeText={setQ} onSubmitEditing={search} returnKeyType="search" placeholder="College or area, e.g. PSG Tech" placeholderTextColor="#64748B"
            accessibilityLabel="College or area" style={{ flex: 1, height: 44, fontSize: 15, color: Brand.Ink, fontFamily: Fonts.m }} />
          <Press onPress={search} accessibilityRole="button" style={{ borderRadius: 12, overflow: 'hidden' }}>
            <LinearGradient colors={RED_GRAD as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 42, paddingHorizontal: 14, justifyContent: 'center' }}><Txt k="labelLarge" bold color="#fff">Search</Txt></LinearGradient>
          </Press>
        </View>
        <View style={[st.row, { marginTop: 14, marginHorizontal: -6 }]}>
          {TILES.map((t) => <PgTile key={t[0]} t={t} />)}
        </View>
      </TopBar>
      <MyPgCard />
      {items.length ? (
        <>
          <View style={{ paddingHorizontal: 16, marginTop: 8 }}>
            <SectionTitle text={city ? `PGs in ${city}` : 'PGs near you'} sub={`${int(near.data, 'total') || items.length} listed on TripArro`} action="See all" onAction={() => Nav.navigate(`pgs?city=${encodeURIComponent(city)}`)} />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
            {items.slice(0, 12).map((p) => <PgCard key={int(p, 'id')} p={p} width={Math.min(260, width * 0.66)} />)}
          </ScrollView>
        </>
      ) : null}
      <View style={{ paddingHorizontal: 16, marginTop: 18, gap: 10 }}>
        <Press onPress={() => Nav.navigate('services')} accessibilityRole="button" style={[st.row, { gap: 12, borderRadius: 20, padding: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: '#E0E7FF' }]}>
          <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: '#F1ECFF', alignItems: 'center', justifyContent: 'center' }}><Icon name="room-service" size={22} color="#6D4AD6" /></View>
          <View style={{ flex: 1 }}><Txt k="titleSmall" bold>Services near you</Txt><Txt k="bodySmall" color={Brand.Muted}>Restaurants, laundry, cabs and more</Txt></View>
          <Icon name="chevron-right" size={22} color={Brand.Muted} />
        </Press>
        <Press onPress={() => Nav.navigate('trips')} accessibilityRole="button" style={[st.row, { gap: 12, borderRadius: 20, padding: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: '#E0E7FF' }]}>
          <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: '#FFEEF5', alignItems: 'center', justifyContent: 'center' }}><Icon name="groups" size={22} color="#C2185B" /></View>
          <View style={{ flex: 1 }}><Txt k="titleSmall" bold>Group trips</Txt><Txt k="bodySmall" color={Brand.Muted}>Plan a trip with friends and split the costs</Txt></View>
          <Icon name="chevron-right" size={22} color={Brand.Muted} />
        </Press>
      </View>
    </ScrollView>
  );
}

/**
 * The switch between modes: the new mode's photo fills the screen under its colour, its icon pops in with a ring that
 * widens, "Switching to …" and a short progress line show, then it all fades away over the new Home.
 * Less motion on the phone: a quick fade with no movement.
 */
export function ModeFlash() {
  const mode = useAppState('mode');
  const calm = useCalm();
  const prev = useRef(mode);
  const [show, setShow] = useState<AppMode | null>(null);
  const cover = useRef(new Animated.Value(0)).current;   // the colour sweeps in
  const pop = useRef(new Animated.Value(0)).current;     // the icon and words
  const ring = useRef(new Animated.Value(0)).current;
  const bar = useRef(new Animated.Value(0)).current;
  const out = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (prev.current === mode) return;
    prev.current = mode;
    setShow(mode);
    [cover, pop, ring, bar].forEach((v) => v.setValue(calm ? 1 : 0)); out.setValue(1);
    const T = (v: Animated.Value, ms: number, e = Easing.out(Easing.cubic)) => Animated.timing(v, { toValue: 1, duration: calm ? 1 : ms, easing: e, useNativeDriver: true });
    Animated.sequence([
      T(cover, 300),
      Animated.parallel([
        Animated.spring(pop, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 10 }),
        T(ring, 900),
        T(bar, 760, Easing.inOut(Easing.quad)),
      ]),
      Animated.timing(out, { toValue: 0, duration: 340, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start(() => setShow(null));
  }, [mode]);
  if (!show) return null;
  const pg = show === 'pg';
  const img = modePhoto(show);
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: Animated.multiply(cover, out) }]}>
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: cover.interpolate({ inputRange: [0, 1], outputRange: [1.12, 1] }) }] }]}>
        {img ? <Image source={{ uri: img }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      </Animated.View>
      <LinearGradient colors={pg ? ['rgba(30,27,75,0.88)', 'rgba(49,46,129,0.84)', 'rgba(30,27,75,0.95)'] : ['rgba(120,10,28,0.86)', 'rgba(200,16,46,0.8)', 'rgba(110,8,24,0.94)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 }}>
        <View style={{ width: 120, height: 120, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={{ position: 'absolute', width: 120, height: 120, borderRadius: 60, borderWidth: 2, borderColor: pg ? '#C7D2FE' : '#FECDD3',
            opacity: ring.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.8, 0] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.7] }) }] }} />
          <Animated.View style={{ width: 96, height: 96, borderRadius: 30, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center',
            shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 12,
            opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }, { rotate: pop.interpolate({ inputRange: [0, 1], outputRange: ['-12deg', '0deg'] }) }] }}>
            <Icon name={pg ? 'school' : 'cottage'} size={48} color={pg ? PG_INDIGO : '#C8102E'} />
          </Animated.View>
        </View>
        <Animated.View style={{ alignItems: 'center', marginTop: 18, opacity: pop, transform: [{ translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>
          <Txt k="labelLarge" bold color={pg ? '#C7D2FE' : '#FECDD3'}>Switching to</Txt>
          <Txt k="headlineMedium" bold color="#fff" style={{ marginTop: 2 }}>{pg ? 'PG & Hostels' : 'Homestays & Resorts'}</Txt>
          <Txt k="bodyMedium" color="rgba(255,255,255,0.85)" style={{ marginTop: 4, textAlign: 'center' }}>{pg ? 'PGs near your college, visits and My PG' : 'Holiday stays, resorts, pet stays and places'}</Txt>
        </Animated.View>
        <View style={{ width: 140, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)', marginTop: 22, overflow: 'hidden' }}>
          <Animated.View style={{ width: 140, height: 4, borderRadius: 2, backgroundColor: '#FFFFFF', transform: [{ translateX: bar.interpolate({ inputRange: [0, 1], outputRange: [-140, 0] }) }] }} />
        </View>
      </View>
    </Animated.View>
  );
}
