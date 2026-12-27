/*
 * TripArro app shell: the screens (same addresses as the website links), the bottom tabs, the Group trips button,
 * the welcome screen when nobody is signed in, popups, links that open the app, and phone notifications.
 */
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, AppState as RNAppState, Easing, Linking, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { ForceFab, ForceRinger } from './src/screens/ForceSearch';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import * as Notifications from 'expo-notifications';
import * as WebBrowser from 'expo-web-browser';
import * as Haptics from 'expo-haptics';
import { fxTakeCelebrate, fxVersion, loadFx, onFx } from './src/core/fx';
import { Fireworks } from './src/ui/fireworks';
import * as SplashScreen from 'expo-splash-screen';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Api } from './src/core/api';
import { AppState, useAppState, useSession } from './src/core/state';
import * as Notifier from './src/core/notifier';
import * as Push from './src/core/push';
import { Dock } from './src/ui/dock';
import { int } from './src/core/json';
import { Brand, Sunlit } from './src/theme';
import { Icon, Txt } from './src/ui/kit';
import { Nav, ROUTES, TABS, navRef } from './src/nav';
import { flushPendingLink, handleIncomingLink } from './src/links';
import { SCREENS } from './src/screens/registry';
import Welcome from './src/screens/Welcome';
import { ModeFlash, PgHello, StartChoice } from './src/screens/PgMode';
import { setMode, tabsFor } from './src/core/mode';
import { OfferPopup, RewardPopup, UpdatePrompt } from './src/screens/Popups';

SplashScreen.preventAutoHideAsync().catch(() => {});
const Stack = createNativeStackNavigator();

const TAB_INFO: Record<string, [string, string, string]> = {
  explore: ['Home', 'home', 'home'],
  trips: ['Trips', 'work-outline', 'work'],
  services: ['Services', 'storefront', 'storefront'],
  ai: ['TripAI', 'auto-awesome', 'auto-awesome'],
  account: ['Profile', 'person-outline', 'account-circle'],
  mypg: ['My PG', 'night-shelter', 'night-shelter'],
};

/** Screens with a web page inside (payment, website pages, PDFs): they appear at once, without a slide. */
const isWebRoute = (r: string) => r === 'pay' || r.startsWith('site?') || r.startsWith('pdf?');

/** Full-screen photo and video viewers: a black status bar. Every other screen (stay and pet pages too) has the red one. */
const darkTop = (r: string) => r.startsWith('photo') || r.startsWith('video');   // full-screen photo / video viewers only; every other screen has the red bar

loadFx();   // the last known currency, until the session answers

export default function App() {
  // a new currency: every screen is drawn again in it
  const [fxKey, setFxKey] = useState(fxVersion());
  const [boom, setBoom] = useState(false);   // firecrackers after the person picks a currency
  useEffect(() => onFx(() => { setFxKey(fxVersion()); if (fxTakeCelebrate()) setBoom(true); }), []);
  return (
    <GestureHandlerRootView style={{ flex: 1 }}><SafeAreaProvider>
      <Shell key={'fx' + fxKey} />
      {boom ? <Fireworks onDone={() => setBoom(false)} /> : null}
    </SafeAreaProvider></GestureHandlerRootView>
  );
}

function Shell() {
  const insets = useSafeAreaInsets();
  const session = useSession();
  const unread = useAppState('unread');
  const [current, setCurrent] = useState('explore');
  const [welcomeDone, setWelcomeDone] = useState(false);
  const mode = useAppState('mode');
  const started = useAppState('started');
  const pgHello = useAppState('pgHello');
  // The mode follows the account: signing in with a PG account → PG mode (and its short welcome); any other → travel.
  // Opening the app signed in does the same, with no welcome. Signing out → the first screen again.
  const lastUid = useRef<number | null | undefined>(undefined);
  useEffect(() => {
    if (!session) return;
    const uid = session.user?.id ?? null;
    const before = lastUid.current;
    lastUid.current = uid;
    if (uid === before) return;
    if (uid) {
      const pg = !!session.user?.pgAccount;
      setMode(pg ? 'pg' : 'travel');
      if (pg && before === null) AppState.set({ pgHello: true });   // just signed in (not an app start)
      if (before === null) Nav.home();
    } else if (before) {   // signed out
      setMode('travel'); AppState.set({ started: false, pgHello: false }); setWelcomeDone(false); Nav.home();
    }
  }, [session]);
  const [startLink, setStartLink] = useState<string | null | undefined>(undefined);

  // Start: session, the link that opened the app, notification channels, the background check
  useEffect(() => {
    startPower();   // Battery saver: follows the phone's power mode
    Api.refreshSession().catch(() => {}).finally(() => SplashScreen.hideAsync().catch(() => {}));
    Linking.getInitialURL().then((u) => { setStartLink(u); if (u) handleIncomingLink(u); }).catch(() => setStartLink(null));
    const sub = Linking.addEventListener('url', (e) => handleIncomingLink(e.url));
    Notifier.createChannels().catch(() => {});
    Notifier.scheduleBackground();
    // a tapped notification: mark it read and open its screen
    const open = (r: Notifications.NotificationResponse | null) => {
      if (!r) return;
      const d: any = r.notification.request.content.data || {};
      // TripArro Co host's alerts carry data.url (https://manage.triparro.com/…): open it in the phone's browser tab, which keeps the Co host sign-in — never a TripArro screen
      if (typeof d.url === 'string' && /^https:\/\/([a-z0-9-]+\.)*manage\.triparro\.com(\/|$)/i.test(d.url)) { WebBrowser.openBrowserAsync(d.url, { showTitle: true }).catch(() => Linking.openURL(d.url).catch(() => {})); return; }
      if (d.kind === 'force_search') { Nav.navigate(Api.session?.user?.role === 'host' && d.for === 'host' ? 'hosting' : 'force'); return; }   // Force search: the ring / the radar
      if (d.id) Api.post('notifications/read', { id: d.id }).then((j) => Notifier.setUnread(int(j, 'unread'))).catch(() => {});
      if (d.link) handleIncomingLink(String(d.link).startsWith('/') ? Api.url(d.link) : d.link); else Nav.navigate('notifications');
    };
    Notifications.getLastNotificationResponseAsync().then(open).catch(() => {});
    const tap = Notifications.addNotificationResponseReceivedListener(open);
    return () => { sub.remove(); tap.remove(); };
  }, []);

  // Signed in: check for updates now (badge), and ask once for permission to show phone notifications
  const uid = session?.user?.id;
  useEffect(() => {
    if (!uid) return;
    Notifier.check(false).catch(() => {});
    (async () => {
      if (await AsyncStorage.getItem('asked_notify')) return;
      await AsyncStorage.setItem('asked_notify', '1');
      await Notifier.askPermission().catch(() => {});
    })().finally(() => { Push.registerPush().catch(() => {}); });   // Firebase push for this phone (when the website has it set up)
    const tok = Push.watchToken();
    // while the app is open: look for new notifications (trip posts, messages) every 30 seconds, so they pop up with sound
    let active = RNAppState.currentState === 'active';
    const t = setInterval(() => { if (active) Notifier.check().catch(() => {}); }, 30_000);
    const s = RNAppState.addEventListener('change', (st) => { const was = active; active = st === 'active'; if (active && !was) Notifier.check().catch(() => {}); });
    return () => { clearInterval(t); s.remove(); tok.remove(); };
  }, [uid]);

  const isTab = tabsFor(mode).includes(current);
  const dockH = 62 + Math.max(insets.bottom, 10) + 6;   // the floating pill and the gap under it   // the floating dock's height (pages leave room for it)
  // the floating menu is on every page, except full-screen viewers, chats (their own message box) and sign-in / payment
  const NO_DOCK = ['photo', 'video', 'pdf', 'chat/', 'chatt/', 'groupchat/', 'hostchat/', 'checkin', 'site', 'login', 'signup', 'pay', 'force', 'listingform', 'property/', 'petlisting/'];   // full-screen pages: no menu bar (Add / Edit a listing: its Next and Save buttons stay clear)
  // TripArro AI: full screen (its own message box at the bottom, a back arrow at the top) — no menu bar
  const showDock = current !== 'ai' && (isTab || !NO_DOCK.some((n) => current.startsWith(n)));
  Dock.h = showDock ? dockH : 0;   // floating bars (the price bar) sit just above the menu
  // signed out, app just opened: the first screen (homestays or PG), then the welcome screen for that pick
  const signedOutStart = !!session && !session.user && startLink === null && current === 'explore';
  const showStart = signedOutStart && !started;
  const showWelcome = signedOutStart && started && !welcomeDone;

  return (
    <View style={{ flex: 1, backgroundColor: '#FFF8EC' }}>
      <StatusBar style="light" />
      <GlassBackdrop />
      {/* the status bar strip carries on the top bar's navy-to-red colours, so the phone's clock and icons sit on colour, never on white */}
      {darkTop(current)
        ? <View style={{ height: insets.top, backgroundColor: '#000' }} />
        : <View style={{ height: insets.top, backgroundColor: mode === 'pg' ? '#1E1B4B' : '#9E0F26' }} />}
      {/* every page scrolls under the floating menu (it floats over the page); pages with their own box at the bottom (AI, trip run) end above it */}
      <View style={{ flex: 1, paddingBottom: showDock && (current === 'ai' || current.startsWith('triprun')) ? dockH : 0 }}>
        <NavigationContainer
          ref={navRef}
          theme={{ ...DefaultTheme, colors: { ...DefaultTheme.colors, background: 'transparent', card: 'transparent' } }}
          onReady={() => { setCurrent(Nav.current()); flushPendingLink(); }}
          onStateChange={() => setCurrent(Nav.current())}
        >
          <Stack.Navigator initialRouteName="explore" screenOptions={({ route }) => ({
            headerShown: false, contentStyle: { backgroundColor: 'transparent' },
            // butter-smooth native transitions: an iOS-style slide with a parallax back layer for pages, a quick fade between tabs
            animation: isWebRoute(route.name) ? 'none' : (TABS as readonly string[]).includes(route.name) ? 'fade' : 'ios_from_right',
            animationDuration: (TABS as readonly string[]).includes(route.name) ? 180 : 320,
            gestureEnabled: true, fullScreenGestureEnabled: true, animationMatchesGesture: true,
          })}>
            {ROUTES.map((r) => <Stack.Screen key={r} name={r} component={SCREENS[r]} />)}
          </Stack.Navigator>
        </NavigationContainer>
        {/* the floating Force search button (guests who need a stay right now) */}
        {['explore', 'account'].includes(current) && mode !== 'pg' ? <ForceFab bottom={dockH + 12} /> : null}
        <ForceRinger />
      </View>
      {showDock ? <TabBar current={current} unread={unread} bottom={insets.bottom} /> : current.startsWith('force') ? null /* Force search draws to the bottom edge itself */ : <View style={{ height: insets.bottom }} />}
      <ModeFlash />
      {showStart ? (
        <StartChoice welcome={session?.welcome || null}
          onPick={(m) => { setMode(m); AppState.set({ started: true }); }}
          onSignIn={() => { AppState.set({ started: true }); setWelcomeDone(true); Nav.navigate('login'); }} />
      ) : null}
      {pgHello && session?.user ? <PgHello name={session.user.name} onDone={() => AppState.set({ pgHello: false })} /> : null}
      {showWelcome ? (
        <Welcome welcome={session?.welcome || null} mode={mode}
          onEmail={() => { setWelcomeDone(true); Nav.navigate('login'); }}
          onExplore={() => setWelcomeDone(true)}
          onPage={(slug) => { setWelcomeDone(true); Nav.navigate('page/' + slug); }} />
      ) : null}
      <OfferPopup offer={session?.user || welcomeDone ? session?.offerPopup || null : null} open={(l) => Nav.openLink(l.startsWith('/') ? Api.url(l) : l)} />
      <RewardPopup reward={session?.user?.reward || null} openWallet={() => Nav.navigate('wallet')} />
      <UpdatePrompt />
    </View>
  );
}

/** The tab bar: a frosted-glass dock floating at the bottom over the page (pages scroll under it); the open tab is a red pill with a sun-yellow icon and its name. */
/** Clear space under the floating menu. */

export function TabBar({ current, unread, bottom }: { current: string; unread: number; bottom: number }) {
  // Instagram style: a frosted-glass bar with a hairline on top, icons only — outlined, and filled black on the open tab;
  // Account is the person's round photo / initial, with a ring when open
  const mode = useAppState('mode');
  const tabs = tabsFor(mode);   // PG mode: Home · Services · My PG · Trips · Account
  const pgMode = mode === 'pg';
  const tint = pgMode ? '#3730A3' : '#1D4ED8';
  const idx = Math.max(0, tabs.findIndex((t) => current === t || (t === 'services' && /^service\//.test(current))));
  const onTab = tabs.some((t) => current === t || (t === 'services' && /^service\//.test(current)));
  const pop = useRef(new Animated.Value(1)).current;
  const session = useSession();
  const initial = (session?.user?.name || '').trim().charAt(0).toUpperCase();
  useEffect(() => {
    pop.setValue(0.8);
    Animated.spring(pop, { toValue: 1, useNativeDriver: true, speed: 18, bounciness: 14 }).start();
  }, [idx, pop]);
  return (
    // floats above the bottom edge: a rounded glass pill with a soft shadow, the page showing blurred through it
    <View style={{ position: 'absolute', left: 18, right: 18, bottom: Math.max(bottom, 10) + 6, borderRadius: 30,
      shadowColor: '#0B1D38', shadowOpacity: 0.22, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 14 }}>
      <View style={{ borderRadius: 30, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.85)' }}>
      <BlurView pointerEvents="none" intensity={70} tint="light" experimentalBlurMethod="dimezisBlurView" style={StyleSheet.absoluteFill} />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255,255,255,0.72)' }]} />
      <View style={{ flexDirection: 'row', height: 62 }}>
        {tabs.map((t, i) => {
          const [label0, icon, iconOn] = TAB_INFO[t];
          const label = pgMode && t === 'account' ? 'Account' : label0;
          const on = onTab && i === idx;
          return (
            <Pressable key={t} onPress={() => { if (!on) Haptics.selectionAsync().catch(() => {}); if (t === 'explore') Nav.home(); else Nav.navigate(t); }}
              style={({ pressed }) => ({ flex: 1, alignItems: 'center', justifyContent: 'center', opacity: pressed && !on ? 0.5 : 1 })}
              accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t === 'account' && unread > 0 ? `${label}, ${unread} new` : label}>
              <Animated.View style={[{ alignItems: 'center' }, on ? { transform: [{ scale: pop }] } : null]}>
                {t === 'account' ? (
                  <View style={{ width: 28, height: 28, borderRadius: 14, padding: on ? 2 : 0, borderWidth: on ? 2 : 0, borderColor: tint, alignItems: 'center', justifyContent: 'center' }}>
                    {initial ? (
                      <LinearGradient colors={['#FFD84D', '#FFC21A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: on ? 20 : 26, height: on ? 20 : 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center',
                        shadowColor: '#F0A800', shadowOpacity: 0.5, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 3 }}>
                        <Txt k="labelMedium" bold color="#1A1300" style={{ fontSize: on ? 10.5 : 12.5, lineHeight: on ? 13 : 15 }}>{initial}</Txt>
                      </LinearGradient>
                    ) : <Icon name={on ? 'account-circle' : 'person-outline'} color={on ? tint : '#475569'} size={on ? 22 : 26} />}
                  </View>
                ) : <Icon name={on ? iconOn : icon} color={on ? tint : '#475569'} size={25} />}
                <Txt k="labelSmall" bold={on} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} color={on ? tint : '#475569'} style={{ fontSize: 10.5, lineHeight: 13, marginTop: 2 }}>{label}</Txt>
              </Animated.View>
              {t === 'account' && unread > 0 ? <View style={{ position: 'absolute', top: 9, right: '26%', width: 9, height: 9, borderRadius: 5, backgroundColor: '#FF3040', borderWidth: 1.5, borderColor: '#FFFFFF' }} /> : null}
              {on ? <View pointerEvents="none" style={{ position: 'absolute', top: 6, bottom: 6, left: 6, right: 6, borderRadius: 22, backgroundColor: pgMode ? 'rgba(55,48,163,0.12)' : 'rgba(29,78,216,0.10)' }} /> : null}
            </Pressable>
          );
        })}
      </View>
      </View>
    </View>
  );
}

/** Group trips, one tap away from the main screens: a round red button with the TripArro mark. */
export function GroupTripsFab({ onPress, bottom = 16 }: { onPress: () => void; bottom?: number }) {
  const ring = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([0, 1].map(() => Animated.sequence([Animated.timing(ring, { toValue: 0, duration: 0, useNativeDriver: true }), Animated.timing(ring, { toValue: 1, duration: 1400, easing: Easing.out(Easing.cubic), useNativeDriver: true })]))).start();
  }, []);
  return (
    <View style={{ position: 'absolute', right: 16, bottom, width: 68, height: 68, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', width: 62, height: 62, borderRadius: 31, backgroundColor: '#FF4D5A',
        opacity: ring.interpolate({ inputRange: [0, 0.01, 1], outputRange: [0, 0.45, 0] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.4] }) }] }} />
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Group trips"
        style={{ width: 62, height: 62, borderRadius: 31, elevation: 12, shadowColor: '#E12435', shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } }}>
        <LinearGradient colors={['#E12435', '#FF4D5A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={{ flex: 1, borderRadius: 31, borderWidth: 3, borderColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center' }}>
          <Image source={require('./assets/logo_mark_white.png')} style={{ width: 46, height: 46 }} contentFit="contain" />
        </LinearGradient>
      </Pressable>
    </View>
  );
}


/** The light behind the glass: a warm white page with soft red and sun-yellow glows drifting slowly. */
export function GlassBackdrop() {
  const { width: w, height: h } = useWindowDimensions();
  const a = useRef(new Animated.Value(0)).current;
  const b = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = (v: Animated.Value, ms: number) => Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ])).start();
    loop(a, 16000); loop(b, 22000);
  }, []);
  const blob = (cx: [number, number], cy: [number, number], r: number, c: string, o: number, vx: Animated.Value, vy: Animated.Value, k: number) => (
    <Animated.View key={k} pointerEvents="none" renderToHardwareTextureAndroid shouldRasterizeIOS style={{ position: 'absolute', left: -r, top: -r, width: r * 2, height: r * 2,
      transform: [{ translateX: vx.interpolate({ inputRange: [0, 1], outputRange: [w * cx[0], w * cx[1]] }) }, { translateY: vy.interpolate({ inputRange: [0, 1], outputRange: [h * cy[0], h * cy[1]] }) }] }}>
      <RadialBlob color={c} size={r * 2} opacity={o} />
    </Animated.View>
  );
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* mostly white, with soft red and sun-yellow glows at the edges */}
      {/* bright sunlit pastel page: soft sky blue at the top, warm cream in the middle, soft peach at the bottom */}
      <LinearGradient colors={Sunlit} locations={[0, 0.28, 0.62, 1]} style={StyleSheet.absoluteFill} />
      {/* blurred ambient orbs behind the glass: sky blue, warm amber, soft rose */}
      {blob([0.05, 0.3], [0.06, 0.14], w * 0.8, '#7DB7FF', 0.38, a, b, 1)}
      {blob([1.0, 0.75], [0.34, 0.44], w * 0.7, '#FFC24D', 0.30, b, a, 2)}
      {blob([0.15, 0.4], [0.7, 0.6], w * 0.65, '#FF9FB0', 0.26, b, a, 3)}
      {blob([0.95, 0.7], [0.92, 0.86], w * 0.7, '#FFB088', 0.28, a, b, 4)}
      {/* a faint tide along the bottom and bubbles drifting up the page */}
    </View>
  );
}

import Svg, { Defs, RadialGradient, Stop, Circle } from 'react-native-svg';
import { startPower } from './src/core/power';
function RadialBlob({ color, size, opacity }: { color: string; size: number; opacity: number }) {
  const id = 'g' + color.slice(1) + Math.round(opacity * 100);
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={opacity} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
    </Svg>
  );
}
