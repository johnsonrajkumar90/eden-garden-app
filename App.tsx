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
import { LiquidLayer } from './src/ui/liquid';
import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import * as Notifications from 'expo-notifications';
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
import { Brand } from './src/theme';
import { Icon, Txt } from './src/ui/kit';
import { Nav, ROUTES, TABS, navRef } from './src/nav';
import { flushPendingLink, handleIncomingLink } from './src/links';
import { SCREENS } from './src/screens/registry';
import Welcome from './src/screens/Welcome';
import { OfferPopup, RewardPopup, UpdatePrompt } from './src/screens/Popups';

SplashScreen.preventAutoHideAsync().catch(() => {});
const Stack = createNativeStackNavigator();

const TAB_INFO: Record<string, [string, string, string]> = {
  explore: ['Explore', 'explore', 'explore'],
  pets: ['Pets', 'pets', 'pets'],
  trips: ['Trips', 'luggage', 'luggage'],
  ai: ['AI', 'auto-awesome', 'auto-awesome'],
  account: ['Account', 'account-circle', 'account-circle'],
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
  const [startLink, setStartLink] = useState<string | null | undefined>(undefined);

  // Start: session, the link that opened the app, notification channels, the background check
  useEffect(() => {
    Api.refreshSession().catch(() => {}).finally(() => SplashScreen.hideAsync().catch(() => {}));
    Linking.getInitialURL().then((u) => { setStartLink(u); if (u) handleIncomingLink(u); }).catch(() => setStartLink(null));
    const sub = Linking.addEventListener('url', (e) => handleIncomingLink(e.url));
    Notifier.createChannels().catch(() => {});
    Notifier.scheduleBackground();
    // a tapped notification: mark it read and open its screen
    const open = (r: Notifications.NotificationResponse | null) => {
      if (!r) return;
      const d: any = r.notification.request.content.data || {};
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

  const isTab = (TABS as readonly string[]).includes(current);
  const dockH = 82 + DOCK_GAP + Math.max(insets.bottom, 10);   // the floating tab dock's height (pages leave room for it)
  // the floating menu is on every page, except full-screen viewers, chats (their own message box) and sign-in / payment
  const NO_DOCK = ['photo', 'video', 'pdf', 'chat/', 'chatt/', 'groupchat/', 'hostchat/', 'checkin', 'site', 'login', 'signup', 'pay', 'force', 'listingform'];   // full-screen pages: no menu bar (Add / Edit a listing: its Next and Save buttons stay clear)
  const showDock = isTab || !NO_DOCK.some((n) => current.startsWith(n));
  Dock.h = showDock ? dockH : 0;   // floating bars (the price bar) sit just above the menu
  const showWelcome = !welcomeDone && !!session && !session.user && startLink === null && current === 'explore';

  return (
    <View style={{ flex: 1, backgroundColor: '#FFF8F2' }}>
      <StatusBar style="light" />
      <GlassBackdrop />
      <View style={{ height: insets.top, backgroundColor: darkTop(current) ? '#000' : '#C8242B' }} />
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
            animation: isWebRoute(route.name) ? 'none' : (TABS as readonly string[]).includes(route.name) ? 'fade' : 'slide_from_right',
          })}>
            {ROUTES.map((r) => <Stack.Screen key={r} name={r} component={SCREENS[r]} />)}
          </Stack.Navigator>
        </NavigationContainer>
        {/* the floating Force search button (guests who need a stay right now) */}
        {['explore', 'pets', 'account'].includes(current) ? <ForceFab bottom={dockH + 12} /> : null}
        <ForceRinger />
      </View>
      {showDock ? <TabBar current={current} unread={unread} bottom={insets.bottom} /> : current.startsWith('force') ? null /* Force search draws to the bottom edge itself */ : <View style={{ height: insets.bottom }} />}
      {showWelcome ? (
        <Welcome welcome={session?.welcome || null}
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
const DOCK_GAP = 14;

function TabBar({ current, unread, bottom }: { current: string; unread: number; bottom: number }) {
  // a white bar with a label under every icon; the open tab rises out of the bar as a red bubble
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingBottom: Math.max(bottom, 10) + DOCK_GAP, paddingTop: 18, paddingHorizontal: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 64, borderRadius: 26, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#F3E6E1',
        shadowColor: '#7A2A20', shadowOpacity: 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 12, paddingHorizontal: 4 }}>
        {TABS.map((t) => {
          const [label, icon] = TAB_INFO[t];
          const on = current === t;
          return (
            <Pressable key={t} onPress={() => (t === 'explore' ? Nav.home() : Nav.navigate(t))} style={{ flex: 1, height: 64, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 8 }}
              accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t === 'account' && unread > 0 ? `${label}, ${unread} new` : label}>
              {on ? (
                <View style={{ position: 'absolute', top: -20, width: 52, height: 52, borderRadius: 26, borderWidth: 4, borderColor: '#FFFFFF', overflow: 'hidden',
                  shadowColor: '#D93338', shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 8, backgroundColor: '#D93338' }}>
                  <LinearGradient colors={['#F0555A', '#D93338']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                    <LiquidLayer waves={[{ color: 'rgba(255,255,255,0.18)', h: 0.45, amp: 3, ms: 5200, reverse: true }, { color: 'rgba(130,10,20,0.22)', h: 0.28, amp: 3, ms: 3800 }]} />
                    <Icon name={icon} color={Brand.Sun} size={22} />
                  </LinearGradient>
                </View>
              ) : (
                <View style={{ marginBottom: 2 }}><Icon name={icon} color="#8C817C" size={23} /></View>
              )}
              {t === 'account' && unread > 0 ? (
                <View style={{ position: 'absolute', top: on ? -22 : 4, right: '22%', minWidth: 18, height: 18, borderRadius: 9, backgroundColor: on ? Brand.Sun : Brand.Blue, borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 }}>
                  <Txt k="labelSmall" color={on ? Brand.Ink : '#fff'} style={{ fontSize: 9, lineHeight: 11 }}>{unread > 99 ? '99+' : unread}</Txt>
                </View>
              ) : null}
              <Txt k="labelSmall" numberOfLines={1} color={on ? Brand.Blue : '#8C817C'} style={{ fontSize: 10.5, fontWeight: on ? '700' : '500' }}>{label}</Txt>
            </Pressable>
          );
        })}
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
      <Animated.View pointerEvents="none" style={{ position: 'absolute', width: 62, height: 62, borderRadius: 31, backgroundColor: '#FF5757',
        opacity: ring.interpolate({ inputRange: [0, 0.01, 1], outputRange: [0, 0.45, 0] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.4] }) }] }} />
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Group trips"
        style={{ width: 62, height: 62, borderRadius: 31, elevation: 12, shadowColor: '#D93338', shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } }}>
        <LinearGradient colors={['#E8474B', '#FF5757']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={{ flex: 1, borderRadius: 31, borderWidth: 3, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
          <Image source={require('./assets/logo_mark_white.png')} style={{ width: 46, height: 46 }} contentFit="contain" />
        </LinearGradient>
      </Pressable>
    </View>
  );
}


/** The light behind the glass: a warm white page with soft red and sun-yellow glows drifting slowly. */
function GlassBackdrop() {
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
    <Animated.View key={k} pointerEvents="none" style={{ position: 'absolute', left: -r, top: -r, width: r * 2, height: r * 2,
      transform: [{ translateX: vx.interpolate({ inputRange: [0, 1], outputRange: [w * cx[0], w * cx[1]] }) }, { translateY: vy.interpolate({ inputRange: [0, 1], outputRange: [h * cy[0], h * cy[1]] }) }] }}>
      <RadialBlob color={c} size={r * 2} opacity={o} />
    </Animated.View>
  );
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* mostly white, with soft red and sun-yellow glows at the edges */}
      <LinearGradient colors={['#FFF4F0', '#FFFFFF', '#FFFFFF', '#FFFAF0']} locations={[0, 0.3, 0.7, 1]} style={StyleSheet.absoluteFill} />
      {blob([0.05, 0.3], [0.06, 0.14], w * 0.75, '#FF5757', 0.26, a, b, 1)}
      {blob([1.0, 0.75], [0.3, 0.4], w * 0.7, '#FFC72C', 0.3, b, a, 2)}
      {blob([0.15, 0.4], [0.68, 0.58], w * 0.6, '#FFC72C', 0.18, b, a, 3)}
      {blob([0.95, 0.7], [0.9, 0.84], w * 0.7, '#D93338', 0.18, a, b, 4)}
      {/* a faint tide along the bottom and bubbles drifting up the page */}
      <LiquidLayer waves={[{ color: 'rgba(255,87,87,0.06)', h: 0.2, amp: 14, ms: 14000, reverse: true, bob: 6 }, { color: 'rgba(255,199,44,0.08)', h: 0.13, amp: 12, ms: 10000, bob: 5 }]} bubbles={7} bubbleColor="rgba(217,51,56,0.28)" />
    </View>
  );
}

import Svg, { Defs, RadialGradient, Stop, Circle } from 'react-native-svg';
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
