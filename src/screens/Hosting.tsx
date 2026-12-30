/*
 * My hosting — the whole hosting dashboard in the app (hosts, resort owners, pet hosts):
 * Today · Bookings (requests to approve, check-in / check-out) · Calendar (close dates, prices) ·
 * Listings (price, live / paused) · Money · Messages with guests. TripArro Agents see their portal.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Linking, Pressable, ScrollView, Switch, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { LiquidLayer } from '../ui/liquid';
import { MoneyInsights, openPayment } from './HostMoney';
import { Api, ApiError, errorText } from '../core/api';
import { ForceHostCard } from './ForceSearch';
import { useAppState, useLoader, useSession } from '../core/state';
import { J, bool, int, num, obj, objs, str, strings, text } from '../core/json';
import { Brand, Fonts } from '../theme';
import { LightCard, Appear, Card, HeadButton, ColorHeader, EmptyBox, ErrorBox, Gap, Icon, Loading, Notice, OutlineButton, Photo, Pill, Press, PrimaryButton, SectionTitle, Txt, addDays, money, parseIso, plural, shortDate, st, today, TopBar, GlassSheen } from '../ui/kit';
import { fxShort } from '../core/fx';
import { Field, Stepper } from '../ui/inputs';
import { Dialog, Sheet, dial } from '../ui/sheets';
import { RED_GRAD, SUN_GRAD } from '../ui/cards';
import { Nav } from '../nav';
import { ChatList } from './Chat';
import { AllListingsCalendar, HostToolsTab, MonthHead, WeekHead, addMonths, leadDays, stateColor, thisMonth, weeks } from './HostTools';
import { CalDay, DayPills, LaneDay, LaneKey, LaneMonth, MonthMeter, MonthTitle, NightDay, NightKey, NightMonth, bookedPct, laneColor } from './HostCalendar';

const longDay = (iso: string) => parseIso(iso)?.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) || iso;

export default function HostingScreen() {
  const s = useSession();
  const role = s?.user?.role || '';
  // a PG Hostel owner account has no stays, bookings or OTA screens: its dashboard is My PGs & hostels
  const pgOnly = role === 'host' && !!s?.user?.pgOnly;
  useEffect(() => { if (pgOnly) Nav.replace('mypgs'); }, [pgOnly]);
  if (pgOnly) return <View style={{ flex: 1 }} />;
  if (['host', 'resort', 'pethost', 'admin'].includes(role)) return <HostDashboard role={role} />;
  if (role === 'referral') return <AgentPortal />;
  return (
    <View style={{ flex: 1 }}>
      <ColorHeader title="My hosting" sub={s?.user?.name} onBack={Nav.back} />
      <View style={{ padding: 16 }}>
        <Notice text="My hosting is for hosts, resort owners and pet hosts. List your property to get started." />
        <Gap /><PrimaryButton text="List your property" onPress={() => Nav.navigate('become-host')} />
      </View>
    </View>
  );
}

import { KycBanner } from './HostKyc';
import { DOCK_SPACE } from '../ui/dock';
import { useEvery } from '../core/power';

/** Soft colours for the dashboard's tiles (one per idea, the same everywhere). */
export const PASTEL = {
  peach: ['#FFF4E0', '#C26A00'], mint: ['#E8F7EF', '#0E8A5F'], lavender: ['#F1ECFF', '#6D4AD6'], sky: ['#EAF3FF', '#0B6BD6'],
  butter: ['#FFF4E0', '#C26A00'], rose: ['#FFEDEE', '#E12435'],
} as const;
/** The dashboard uses icons, not emoji, so it reads the same on every phone. */
const EMO_ICON: Record<string, string> = {
  '🔔': 'notifications-active', '🏡': 'today', '🌙': 'nights-stay', '📆': 'date-range', '📡': 'radar', '📊': 'insights', '📝': 'pending-actions',
  '☕': 'free-breakfast', '🌿': 'eco', '✨': 'auto-awesome', '🙋': 'person-add-alt-1', '📅': 'event-busy', '🐶': 'pets', '💬': 'chat', '💰': 'account-balance-wallet', '🏠': 'add-business',
};
const iconFor = (e: string) => EMO_ICON[e] || 'circle';
type Tone = keyof typeof PASTEL;

function greet() { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }

function StatTile({ emoji, value, label, tone }: { emoji: string; value: string; label: string; tone: Tone }) {
  const [bg, fg] = PASTEL[tone];
  return (
    <View style={{ flex: 1, borderRadius: 22, backgroundColor: bg, paddingHorizontal: 12, paddingVertical: 11, overflow: 'hidden', borderWidth: 1, borderColor: '#E2E8F0' }}>
      <LiquidLayer waves={[{ color: fg + '14', h: 0.5, amp: 5, ms: 8000, reverse: true }, { color: fg + '1F', h: 0.32, amp: 5, ms: 5600 }]} />
      <Txt style={{ fontSize: 18 }}>{emoji}</Txt>
      <Txt k="titleLarge" color={fg} numberOfLines={1} style={{ marginTop: 2 }}>{value}</Txt>
      <Txt k="labelSmall" color={fg} numberOfLines={1} style={{ opacity: 0.85 }}>{label}</Txt>
    </View>
  );
}

function HostDashboard({ role }: { role: string }) {
  const pets = role === 'pethost';
  const tabs: [string, string, string, Tone][] = [['today', 'Today', 'wb-sunny', 'butter'], ['bookings', 'Bookings', 'event-note', 'sky']];
  if (!pets) tabs.push(['calendar', 'Calendar', 'calendar-month', 'mint']);
  tabs.push(['listings', pets ? 'Listings' : 'Stays', 'home', 'peach'], ['money', 'Money', 'account-balance-wallet', 'lavender']);
  if (!pets) tabs.push(['chats', 'Chats', 'chat-bubble-outline', 'rose']);
  const [tab, setTab] = useState('today');
  const [tick, setTick] = useState(0);
  const home = useLoader(() => Api.get('hostapp/home'), [tick]);
  const h = home.data;
  const changed = () => setTick((t) => t + 1);
  const m = obj(h, 'month') || {};
  const name = (text(h, 'name') || Api.session?.user?.name || '').split(' ')[0];
  const title = pets ? 'Pet hosting' : role === 'resort' ? 'My resort' : role === 'admin' ? 'Admin dashboard' : 'My hosting';
  return (
    <View style={{ flex: 1 }}>
      <TopBar extend={62} style={{ paddingHorizontal: 14, paddingTop: 6, paddingBottom: 8 }}>
        <View style={st.row}>
          <HeadButton icon="arrow-back" label="Back" onPress={Nav.back} />
          <View style={{ flex: 1, paddingHorizontal: 12 }}>
            <Txt k="labelMedium" color={Brand.Muted}>{greet()}{name ? `, ${name}` : ''}</Txt>
            <Txt k="headlineSmall" numberOfLines={1}>{title}</Txt>
          </View>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: Brand.Sun, alignItems: 'center', justifyContent: 'center' }}>
            <Txt k="titleMedium" bold color="#3A2600">{(name || '?').slice(0, 1).toUpperCase()}</Txt>
          </View>
        </View>
      </TopBar>
      {/* this month at a glance: revenue, bookings and the commission (admin: the whole platform; hosts: their own) */}
      {(() => {
        const am = obj(obj(h, 'admin'), 'month'); const hm = obj(h, 'month');
        const admin = role === 'admin' && !!am;
        const tiles: [string, string, string, string, string, string][] = [
          [admin ? 'Revenue' : 'You earned', money((admin ? num(am, 'bookings_value') : num(hm, 'earnings')) || 0), 'payments', '#0E8A5F', '#E8F7EF', 'this month'],
          ['Bookings', String((admin ? int(am, 'bookings') : int(hm, 'bookings')) || 0), 'event-available', '#0B6BD6', '#EAF2FF', 'this month'],
          ['Fees', money((admin ? num(am, 'platform') : num(hm, 'commission')) || 0), 'percent', '#C8102E', '#FFEDEE', 'commission'],
        ];
        return (
          <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 14, marginTop: 4 }}>
            {tiles.map(([l, v, ic, c, bg, sub], i) => (
              <Appear key={l} index={i} style={{ flex: 1 }}>
                <Press onPress={() => setTab('money')} style={[st.card8, { paddingHorizontal: 10, paddingVertical: 10 }]} accessibilityLabel={`${l} ${v} ${sub}`}>
                  <View style={st.row}>
                    <View style={{ width: 24, height: 24, borderRadius: 7, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}><Icon name={ic} size={15} color={c} /></View>
                    <Txt k="labelSmall" semi color={Brand.Muted} numberOfLines={1} style={{ marginLeft: 6, flex: 1 }}>{l}</Txt>
                  </View>
                  <Txt k="titleLarge" bold numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ marginTop: 6, fontSize: 19 }}>{v}</Txt>
                  <Txt k="labelSmall" color={c} numberOfLines={1}>{sub}</Txt>
                </Press>
              </Appear>
            ))}
          </View>
        );
      })()}
      <Gap h={10} />
      {role === 'host' ? <KycBanner /> : null}
      {/* the sections: underlined tabs; a red line glides to the open one */}
      <SectionTabs tabs={tabs.map(([k, l]) => [k, l, k === 'bookings' ? objs(h, 'requests').length : k === 'chats' ? int(h, 'unread_chats') : 0])} value={tab} onChange={setTab} />
      <View style={{ flex: 1 }}>
        {tab === 'today' ? <TodayTab home={home} pets={pets} changed={changed} go={setTab} />
          : tab === 'bookings' ? <BookingsTab pets={pets} changed={changed} />
          : tab === 'calendar' ? <CalendarTab />
          : tab === 'listings' ? <ListingsTab pets={pets} changed={changed} />
          : tab === 'money' ? <MoneyTab />
          : tab === 'chats' ? <ChatsTab />
          : <HostToolsTab />}
      </View>
    </View>
  );
}

/** Underlined section tabs; the red line glides to the open tab (spring), counts as small red badges. */
function SectionTabs({ tabs, value, onChange }: { tabs: [string, string, number][]; value: string; onChange: (k: string) => void }) {
  const [lay, setLay] = useState<Record<string, { x: number; w: number }>>({});
  const x = useRef(new Animated.Value(0)).current; const w = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const L = lay[value]; if (!L) return;
    Animated.parallel([Animated.spring(x, { toValue: L.x, useNativeDriver: false, speed: 18, bounciness: 5 }), Animated.spring(w, { toValue: L.w, useNativeDriver: false, speed: 18, bounciness: 5 })]).start();
  }, [value, lay, x, w]);
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: '#EEF0F4' }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 22 }}>
        {tabs.map(([k, label, badge]) => {
          const on = value === k;
          return (
            <Pressable key={k} onPress={() => { if (!on) Haptics.selectionAsync().catch(() => {}); onChange(k); }} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label}
              onLayout={(e) => { const { x: lx, width } = e.nativeEvent.layout; setLay((o) => (o[k]?.x === lx && o[k]?.w === width ? o : { ...o, [k]: { x: lx, w: width } })); }}
              style={[st.row, { paddingVertical: 12 }]}>
              <Txt k="titleSmall" bold={on} color={on ? Brand.Blue : Brand.Muted}>{label}</Txt>
              {badge > 0 ? <View style={{ marginLeft: 5, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: Brand.Blue, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}><Txt k="labelSmall" bold color="#fff" style={{ fontSize: 10, lineHeight: 12 }}>{badge > 9 ? '9+' : badge}</Txt></View> : null}
            </Pressable>
          );
        })}
        <Animated.View pointerEvents="none" style={{ position: 'absolute', bottom: 0, left: x, width: w, height: 3, borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: Brand.Blue }} />
      </ScrollView>
    </View>
  );
}

/** "This month" at the top of Money: what you earned, from how many bookings, and who is staying now. */
export function ThisMonthCard() {
  const l = useLoader(() => Api.get('hostapp/home'));
  const h = l.data; const m = obj(h, 'month');
  if (!h || !m) return null;
  const live = objs(h, 'listings').filter((x) => bool(x, 'active') || bool(x, 'is_active') || bool(x, 'live')).length || objs(h, 'listings').length;
  return (
    <Appear style={{ marginBottom: 12 }}>
      <View style={[st.card8, { padding: 16 }]}>
        <View style={st.row}>
          <Txt k="titleMedium" bold style={{ flex: 1 }}>This month</Txt>
          <View style={{ borderRadius: 20, borderWidth: 1, borderColor: '#DCE1E8', paddingHorizontal: 10, paddingVertical: 4 }}><Txt k="labelMedium">{text(m, 'label')}</Txt></View>
        </View>
        <Txt k="labelSmall" color={Brand.Muted} style={{ marginTop: 10, letterSpacing: 0.6 }}>YOU EARNED</Txt>
        <Txt k="displaySmall" style={{ fontSize: 30, lineHeight: 36 }}>{money(num(m, 'earnings') || 0)}</Txt>
        <Txt k="labelMedium" color="#0E8A5F">{plural(int(m, 'bookings'), 'booking')} this month</Txt>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          {([['BOOKINGS', String(int(m, 'bookings')), '#EAF3FF', '#0B6BD6'], ['STAYING NOW', String(int(h, 'staying')), '#E8F7EF', '#0E8A5F'], ['LISTINGS', String(live), '#FFF4E0', '#C26A00']] as [string, string, string, string][]).map(([lb, v, bg, c]) => (
            <View key={lb} style={{ flex: 1, borderRadius: 10, backgroundColor: bg, paddingHorizontal: 10, paddingVertical: 8 }}>
              <Txt k="labelSmall" bold color={c} style={{ letterSpacing: 0.4 }}>{lb}</Txt>
              <Txt k="titleMedium" bold>{v}</Txt>
            </View>
          ))}
        </View>
      </View>
    </Appear>
  );
}

/** A heading with a little emoji bubble. */
function Head({ emoji, text: t, sub, tone = 'butter' }: { emoji: string; text: string; sub?: string; tone?: Tone }) {
  return (
    <View style={[st.row, { marginTop: 6, marginBottom: 10 }]}>
      <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: PASTEL[tone][0], alignItems: 'center', justifyContent: 'center' }}><Icon name={iconFor(emoji)} size={20} color={PASTEL[tone][1]} /></View>
      <View style={{ flex: 1, paddingLeft: 12 }}><Txt k="titleLarge">{t}</Txt>{sub ? <Txt k="bodySmall" color={Brand.Muted}>{sub}</Txt> : null}</View>
    </View>
  );
}

/** Nothing to show — said kindly. */
function Quiet({ emoji, text: t }: { emoji: string; text: string }) {
  return (
    <View style={[st.row, { borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderStyle: 'dashed', padding: 14, marginBottom: 6 }]}>
      <Icon name={iconFor(emoji)} size={22} color={Brand.Muted} /><Txt k="bodyMedium" color={Brand.InkSoft} style={{ flex: 1, paddingLeft: 12 }}>{t}</Txt>
    </View>
  );
}

function QuickAction({ emoji, label, tone, onPress, badge }: { emoji: string; label: string; tone: Tone; onPress: () => void; badge?: number }) {
  const [bg, fg] = PASTEL[tone];
  return (
    <View style={{ flex: 1, minWidth: 0, alignItems: 'center' }}><Press onPress={onPress} style={{ alignItems: 'center', width: '100%' }} accessibilityLabel={label}>
      <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={iconFor(emoji)} size={24} color={fg} />
        {badge ? <View style={{ position: 'absolute', top: -5, right: -5, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: Brand.Blue, borderWidth: 2, borderColor: Brand.Card, alignItems: 'center', justifyContent: 'center' }}><Txt k="labelSmall" bold color="#fff" style={{ fontSize: 10, lineHeight: 12 }}>{badge > 9 ? '9+' : badge}</Txt></View> : null}
      </View>
      <Txt k="labelMedium" color={Brand.Ink} center numberOfLines={2} style={{ marginTop: 6, width: '100%' }}>{label}</Txt>
    </Press></View>
  );
}

/* ---------- Today ---------- */
function TodayTab({ home, pets, changed, go }: { home: { data: J | null; loading: boolean; error: string | null; reload: () => void }; pets: boolean; changed: () => void; go: (t: string) => void }) {
  const h = home.data;
  if (!h && home.loading) return <Loading />;
  if (!h) return <View style={{ padding: 16 }}><ErrorBox message={home.error || 'Could not load your dashboard.'} onRetry={home.reload} /></View>;
  const req = objs(h, 'requests'); const tod = objs(h, 'today'); const tom = objs(h, 'tomorrow'); const up = objs(h, 'upcoming');
  const admin = obj(h, 'admin');
  const role = Api.session?.user?.role || '';
  const list = (bs: J[]) => bs.map((b, i) => <Appear key={text(b, 'kind') + int(b, 'id')} index={i} style={{ marginBottom: 10 }}><BookingCard b={b} changed={changed} /></Appear>);
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 10, paddingBottom: DOCK_SPACE }}>
      {/* quick things a host does every day */}
      <View style={{ flexDirection: 'row', marginBottom: 14, borderRadius: 24, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', paddingVertical: 12, paddingHorizontal: 4, overflow: 'hidden' }}>
        <GlassSheen />
        {!pets && ['host', 'admin'].includes(role) ? <QuickAction emoji="🙋" label="Book a guest" tone="rose" onPress={() => Nav.navigate('bookguest')} /> : null}
        {!pets ? <QuickAction emoji="📅" label="Close dates" tone="mint" onPress={() => go('calendar')} /> : null}
        {role === 'host' ? <QuickAction emoji="🏠" label="Add a stay" tone="peach" onPress={() => Nav.navigate('listingform/stay')} /> : null}
        {role === 'admin' ? <QuickAction emoji="🛎️" label="Services" tone="peach" onPress={() => Nav.navigate('myservices')} /> : null}
        {pets ? <QuickAction emoji="🐶" label="Add boarding" tone="peach" onPress={() => Nav.navigate('listingform/pet')} /> : null}
        <QuickAction emoji="💬" label="Messages" tone="sky" badge={int(h, 'unread_chats')} onPress={() => (pets ? Nav.navigate('messages') : go('chats'))} />
        <QuickAction emoji="💰" label="Money" tone="lavender" onPress={() => go('money')} />
      </View>
      {obj(h, 'dues_alert') ? <DuesAlert a={obj(h, 'dues_alert')!} onOpen={() => go('money')} /> : null}
      {req.length ? <><Head emoji="🔔" text="Waiting for your answer" sub="Approve or decline before the time runs out" tone="rose" />{list(req)}<Gap h={4} /></> : null}
      {admin ? <><AdminCards a={admin} /><Gap h={10} /></> : null}
      <Head emoji="🏡" text="Today" sub={longDay(today())} tone="butter" />
      {!tod.length ? <Quiet emoji="☕" text={pets ? 'No pets arriving or leaving today — enjoy a calm day.' : 'Nobody arriving or leaving today — enjoy a calm day.'} /> : null}
      {list(tod)}
      <Gap h={8} />
      <Head emoji="🌙" text="Arriving tomorrow" sub={longDay(addDays(today(), 1))} tone="lavender" />
      {!tom.length ? <Quiet emoji="🌿" text={pets ? 'No pets arriving tomorrow.' : 'Nobody arriving tomorrow.'} /> : null}
      {list(tom)}
      <Gap h={8} />
      <Head emoji="📆" text="Coming up" tone="sky" />
      {!up.length ? <Quiet emoji="✨" text="No upcoming bookings yet. Keep your calendar open and prices fresh." /> : null}
      {list(up)}
      {!pets && role === 'host' ? <><Gap h={8} /><Head emoji="📡" text="Force search" sub="Guests who need a stay tonight" tone="rose" /><ForceHostCard /></> : null}
      {/* every other page of the dashboard (was the "More" tab) */}
      <Press onPress={() => go('more')} style={[st.row, { marginTop: 14, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', padding: 14 }]}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: PASTEL.sky[0], alignItems: 'center', justifyContent: 'center' }}><Icon name="widgets" color={PASTEL.sky[1]} /></View>
        <View style={{ flex: 1, marginLeft: 10 }}><Txt k="titleSmall">All dashboard tools</Txt><Txt k="bodySmall" color={Brand.Muted}>Reports, coupons, pricing, invoices, subscription…</Txt></View>
        <Icon name="chevron-right" color={Brand.Muted} />
      </Press>
    </ScrollView>
  );
}

/** The admin's card on the app dashboard: what is waiting (opens the website's admin page). */
function AdminCards({ a }: { a: J }) {
  const waiting = objs(a, 'waiting');
  return (
    <View>
      {waiting.length ? (
        <>
          <Head emoji="📝" text="Waiting for you" sub="Opens the website's admin page" tone="butter" />
          <View style={{ borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', overflow: 'hidden' }}>
            {waiting.map((x, i) => (
              <Pressable key={i} onPress={() => Linking.openURL(Api.url(text(x, 'link'))).catch(() => {})} style={[st.row, { padding: 13, borderTopWidth: i ? 1 : 0, borderTopColor: '#E2E8F0' }]}>
                <Txt semi style={{ flex: 1 }}>{text(x, 'label')}</Txt>
                <View style={{ minWidth: 28, borderRadius: 14, backgroundColor: PASTEL.butter[0], paddingHorizontal: 8, paddingVertical: 3, alignItems: 'center' }}><Txt bold color={PASTEL.butter[1]}>{int(x, 'count')}</Txt></View>
                <Icon name="chevron-right" size={18} color={Brand.Muted} />
              </Pressable>
            ))}
          </View>
        </>
      ) : null}
    </View>
  );
}

/* ---------- One booking, with what the host can do now ---------- */
const ACT_LABEL: Record<string, string> = { approve: 'Approve', decline: 'Decline', check_in: 'Check in', check_out: 'Check out', complete: 'Complete' };

export function BookingCard({ b, changed }: { b: J; changed: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<[string, boolean] | null>(null);
  const [ask, setAsk] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [balance, setBalance] = useState(false);
  const run = async (action: string, extra: Record<string, any> = {}) => {
    setBusy(action); setMsg(null);
    try {
      const r = await Api.post(`hostapp/bookings/${text(b, 'kind')}/${int(b, 'id')}/${action}`, extra);
      setMsg([text(r, 'message', 'Done.'), true]); changed();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'balance_due') setBalance(true); else setMsg([errorText(e), false]);
    }
    setBusy(null);
  };
  const state = text(b, 'state');
  const pet = text(b, 'kind') === 'pet';
  const who = pet ? `${int(b, 'pets')} pet${int(b, 'pets') === 1 ? '' : 's'}` : `${int(b, 'guests')} guest${int(b, 'guests') === 1 ? '' : 's'}`;
  const acts = strings(b, 'actions');
  const phone = str(b, 'phone');
  const [details, setDetails] = useState(false);
  const due = (num(b, 'balance') || 0) > 0 && state !== 'cancelled';
  const ota = text(b, 'kind') === 'ota';   // Airbnb, Booking.com… reservation (imported calendar)
  const dIn = parseIso(str(b, 'check_in') || '');
  const staying = state !== 'cancelled' && (str(b, 'group') === 'now' || state === 'checked_in' || bool(b, 'staying_now'));   // guest in the house now: green
  // one colour theme per booking: staying green, request amber, OTA in the platform's colour, cancelled grey, done violet, else blue
  const th: CardTheme = staying ? THEMES.staying : state === 'cancelled' ? THEMES.cancelled : state === 'request' ? THEMES.request
    : state === 'checked_out' ? THEMES.done : ota ? { ...THEMES.ota, grad: [str(b, 'platform_color') || '#FF5A5F', shade(str(b, 'platform_color') || '#FF5A5F')] } : THEMES.upcoming;
  const nights = int(b, 'nights');
  return (
    <View style={{ borderRadius: 16, backgroundColor: '#FFFFFF', overflow: 'hidden', borderWidth: 1, borderColor: '#E6E9EF', elevation: 3, shadowColor: '#1E2A44', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } }}>
      {/* a thin status colour line along the top */}
      <View style={{ height: 3, backgroundColor: th.grad[0] }} />
      <Pressable onPress={() => setDetails(true)} style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1, padding: 14 })} accessibilityRole="button" accessibilityLabel={`${text(b, 'guest')}, ${text(b, 'state_label')}. Open booking details`}>
        <View style={[st.row, { alignItems: 'flex-start' }]}>
          {/* the arrival date */}
          <View style={{ width: 48, borderRadius: 10, borderWidth: 1, borderColor: '#E6E9EF', alignItems: 'center', overflow: 'hidden' }}>
            <View style={{ alignSelf: 'stretch', backgroundColor: th.grad[0], paddingVertical: 2 }}><Txt k="labelSmall" bold color="#fff" center>{dIn ? dIn.toLocaleDateString('en-IN', { month: 'short' }).toUpperCase() : ''}</Txt></View>
            <Txt style={{ fontSize: 19, lineHeight: 24, fontFamily: Fonts.bold }} color={Brand.Ink}>{dIn ? dIn.getDate() : '–'}</Txt>
            <Txt k="labelSmall" color={Brand.Muted} style={{ marginBottom: 3, fontSize: 10 }}>{dIn ? dIn.toLocaleDateString('en-IN', { weekday: 'short' }) : ''}</Txt>
          </View>
          <View style={{ flex: 1, minWidth: 0, marginLeft: 12 }}>
            <View style={st.row}>
              <Txt k="titleMedium" bold numberOfLines={1} style={{ flex: 1 }}>{text(b, 'guest')}</Txt>
              <View style={{ borderRadius: 6, backgroundColor: th.grad[0] + '1F', paddingHorizontal: 8, paddingVertical: 3, marginLeft: 6 }}>
                <Txt k="labelSmall" bold color={state === 'cancelled' ? Brand.Muted : th.ink} numberOfLines={1}>{(staying && ota ? `${text(b, 'platform')} · Staying` : text(b, 'state_label')).toUpperCase()}</Txt>
              </View>
            </View>
            <View style={[st.row, { marginTop: 3 }]}>
              <Icon name={ota ? 'link' : pet ? 'pets' : 'home'} size={14} color={Brand.Muted} />
              <Txt k="bodySmall" color={Brand.InkSoft} numberOfLines={1} style={{ flex: 1, marginLeft: 4 }}>{text(b, 'listing')}</Txt>
            </View>
            <View style={[st.row, { marginTop: 6, flexWrap: 'wrap', columnGap: 12, rowGap: 4 }]}>
              {obj(b, 'hourly')
                ? <View style={st.row}><Icon name="schedule" size={14} color={Brand.Muted} /><Txt k="bodySmall" color={Brand.Ink} style={{ marginLeft: 4 }}>{text(obj(b, 'hourly'), 'label')}</Txt></View>
                : <View style={st.row}><Icon name="date-range" size={14} color={Brand.Muted} /><Txt k="bodySmall" color={Brand.Ink} style={{ marginLeft: 4 }}>{shortDate(str(b, 'check_in'))} → {shortDate(str(b, 'check_out'))}{nights ? ` · ${plural(nights, 'night')}` : ''}</Txt></View>}
              {int(b, 'guests') ? <View style={st.row}><Icon name={pet ? 'pets' : 'people'} size={14} color={Brand.Muted} /><Txt k="bodySmall" color={Brand.Ink} style={{ marginLeft: 4 }}>{who}</Txt></View> : null}
              {str(b, 'arrival_time') ? <View style={st.row}><Icon name="access-time" size={14} color={Brand.Muted} /><Txt k="bodySmall" color={Brand.Ink} style={{ marginLeft: 4 }}>{str(b, 'arrival_time')}</Txt></View> : null}
            </View>
          </View>
        </View>
        {/* money line */}
        <View style={[st.row, { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#EEF1F5', borderStyle: 'dashed' }]}>
          {ota ? (
            <>
              <Txt k="bodySmall" color={Brand.Muted} style={{ flex: 1 }} numberOfLines={1}>#{text(b, 'ref')}{str(b, 'phone_last4') ? ` · phone ••${str(b, 'phone_last4')}` : ''}</Txt>
              {num(b, 'payout') ? <Txt k="titleSmall" bold color="#0E8A5F">{money(num(b, 'payout'))} payout</Txt> : null}
            </>
          ) : due ? (
            <>
              <Txt k="bodySmall" color={Brand.Muted} style={{ flex: 1 }}>To collect at the property</Txt>
              <Txt k="titleSmall" bold color="#B45309">{money(num(b, 'balance') || 0)}</Txt>
            </>
          ) : (
            <>
              <View style={[st.row, { flex: 1 }]}><Icon name="check-circle" size={15} color="#0E8A5F" /><Txt k="bodySmall" color="#0E8A5F" style={{ marginLeft: 4 }}>Paid</Txt></View>
              <Txt k="titleSmall" bold>{money(num(b, 'guest_pays') ?? num(b, 'total') ?? 0)}</Txt>
            </>
          )}
        </View>
        {str(b, 'requests') ? <View style={{ marginTop: 8, borderRadius: 10, backgroundColor: '#F6F8FB', padding: 8 }}><Txt k="bodySmall" color={Brand.InkSoft} numberOfLines={2}>“{str(b, 'requests')}”</Txt></View> : null}
      </Pressable>
      {acts.length || phone ? (
        <View style={[st.row, { gap: 8, paddingHorizontal: 14, paddingBottom: 14 }]}>
          {phone ? <Press onPress={() => dial(phone)} accessibilityLabel={`Call ${text(b, 'guest')}`} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: Brand.TealSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name="call" color={Brand.TealDark} /></Press> : null}
          {acts.map((a) => {
            const idCheckin = a === 'check_in' && text(b, 'kind') === 'stay';   // stays: with the guest's ID (camera or photo)
            const label = idCheckin ? 'Check in · ID' : ACT_LABEL[a] || a;
            if (a === 'decline') return <OutlineButton key={a} text={label} color={Brand.Danger} onPress={() => { setNote(''); setAsk(a); }} style={{ flex: 1 }} />;
            return <PrimaryButton key={a} text={label} loading={busy === a} style={{ flex: 1 }} onPress={() => { if (idCheckin) Nav.navigate(`hostcheckin/${int(b, 'id')}`); else if (a === 'approve') { setNote(''); setAsk(a); } else run(a); }} />;
          })}
        </View>
      ) : null}
      {msg ? <Notice text={msg[0]} tone={msg[1] ? 'ok' : 'bad'} style={{ marginHorizontal: 14, marginBottom: 14 }} /> : null}
      <Dialog open={!!ask} onClose={() => setAsk(null)} title={ask === 'approve' ? 'Approve this request?' : 'Decline this request?'}
        text={ask === 'approve' ? `${text(b, 'guest')} gets a message to pay. The booking is confirmed when the payment succeeds.` : `${text(b, 'guest')} is told and the dates are free again.`}
        actions={[['Not now', () => setAsk(null)], [ask === 'approve' ? 'Approve' : 'Decline', () => { const a = ask!; setAsk(null); run(a, { note: note.trim() || null }); }, ask === 'approve' ? Brand.TealDark : Brand.Danger]]}>
        <Field label={ask === 'approve' ? 'A note for the guest (optional)' : 'Reason (optional)'} value={note} onChange={setNote} />
      </Dialog>
      <BookingDetails b={b} open={details} onClose={() => setDetails(false)} onChanged={changed} />
      <Dialog open={balance} onClose={() => setBalance(false)} title="Balance received?" text="The guest still owes part of the price. Check out only after you received it."
        actions={[['Cancel', () => setBalance(false)], ['Yes, received — check out', () => { setBalance(false); run('check_out', { collected: true }); }]]} />
    </View>
  );
}

/**
 * From the guest's total to the host's payout: the total, minus the guest service fee, GST, TripArro's commission and a
 * booking partner's share — what is left is the host's payout (anything else unexplained shows as "Other charges").
 */
function PayoutBreakdown({ b }: { b: J }) {
  const total = num(b, 'total') || 0, payout = num(b, 'payout') || 0;
  const all: [string, string, number][] = [
    ['receipt', 'Guest service fee', num(b, 'service_fee') || 0],
    ['account-balance', 'GST', num(b, 'gst') || 0],
    ['percent', 'TripArro commission', num(b, 'commission') || 0],
    ['handshake', 'Booking partner', (num(b, 'agent_fee') || 0) + (num(b, 'partner_from_host') || 0)],
  ];
  const lines = all.filter(([, , v]) => v > 0.004);
  const other = Math.round((total - lines.reduce((a, [, , v]) => a + v, 0) - payout) * 100) / 100;
  if (Math.abs(other) >= 1) lines.push(['remove-circle-outline', other > 0 ? 'Other charges' : 'Adjustment', other]);
  return (
    <View style={{ borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: '#E6E9EF', marginTop: 6 }}>
      <View style={[st.row, { padding: 12, backgroundColor: '#F6F8FB' }]}>
        <Icon name="credit-card" size={17} color="#475569" style={{ width: 26 }} />
        <Txt semi style={{ flex: 1 }}>Total from the guest</Txt>
        <Txt k="titleSmall" bold>{money(total)}</Txt>
      </View>
      {lines.map(([e, l, v]) => (
        <View key={l} style={[st.row, { paddingHorizontal: 12, paddingVertical: 9, borderTopWidth: 1, borderTopColor: '#E2E8F0', backgroundColor: '#FFFFFF' }]}>
          <Icon name={e} size={16} color={Brand.Muted} style={{ width: 26 }} />
          <Txt color={Brand.InkSoft} style={{ flex: 1 }}>{l}</Txt>
          <Txt semi color="#C8102E">− {money(Math.abs(v))}</Txt>
        </View>
      ))}
      <LinearGradient colors={['#13945A', '#0B7246']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.row, { padding: 14 }]}>
        <Icon name="account-balance-wallet" size={18} color="#fff" style={{ width: 26 }} />
        <Txt k="titleSmall" color="#fff" style={{ flex: 1 }}>Your payout</Txt>
        <Txt k="titleLarge" bold color="#fff">{money(payout)}</Txt>
      </LinearGradient>
      {text(b, 'cohost_label') ? (
        // the TripArro co-host's commission (written by Triparro Co host after check-out): billed separately, not taken from the payout above
        <View style={[st.row, { paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#EEF2FF' }]}>
          <Icon name="handshake" size={16} color="#3730A3" style={{ width: 26 }} />
          <View style={{ flex: 1 }}>
            <Txt semi color="#312E81">{text(b, 'cohost_label')}</Txt>
            <Txt k="labelSmall" color={Brand.Muted}>Billed to you separately by your co-host — not taken from your payout.</Txt>
          </View>
        </View>
      ) : null}
    </View>
  );
}

type CardTheme = { grad: [string, string]; soft: string; ink: string };
const THEMES: Record<string, CardTheme> = {
  staying: { grad: ['#16A865', '#E0FFF1'], soft: '#E4FBFB', ink: '#13864D' },
  request: { grad: ['#FFB238', '#F07C00'], soft: '#F8F3E8', ink: '#995100' },
  upcoming: { grad: ['#5B7CFF', '#7B4DFF'], soft: '#E3ECFC', ink: '#001C99' },
  ota: { grad: ['#FF5A5F', '#C8353A'], soft: '#F5E7F8', ink: '#990004' },
  done: { grad: ['#A16BFF', '#6E45D8'], soft: '#E6E6FA', ink: '#270099' },
  cancelled: { grad: ['#A3A8B3', '#7B8190'], soft: '#E6EEFA', ink: '#C9CDD5' },
};
/** A darker shade of a colour, for the gradient's end. */
function shade(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex); if (!m) return hex;
  const n = parseInt(m[1], 16), f = (v: number) => Math.max(0, Math.round(v * 0.72));
  return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join('');
}
/** A small coloured pill. */
function Chip({ bg, fg, bold, children }: { bg: string; fg: string; bold?: boolean; children: React.ReactNode }) {
  return <View style={{ borderRadius: 50, backgroundColor: bg, paddingHorizontal: 9, paddingVertical: 4 }}><Txt k={bold ? 'labelMedium' : 'labelSmall'} bold={bold} color={fg} numberOfLines={1}>{children}</Txt></View>;
}

/** Staying guests are shown in green. */
const STAY_GREEN = { ink: '#21784E', line: '#E5FAF8', bg: '#E3F4FC', card: '#E4F5FB' };

/** The admin cancels an upcoming booking (the website decides: admins only, before the check-in date), with a reason the guest receives; the guest gets a full refund. */
function HostCancel({ b, done }: { b: J; done: () => void }) {
  const [open, setOpen] = useState(false); const [why, setWhy] = useState(''); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<[string, boolean] | null>(null);
  const go = async () => {
    if (why.trim().length < 5) { setMsg(['Write the reason for cancelling — the guest receives it.', false]); return; }
    setBusy(true); setMsg(null);
    try { const r = await Api.post(`hostapp/bookings/${text(b, 'kind')}/${int(b, 'id')}/cancel`, { note: why.trim() }); setMsg([text(r, 'message', 'Booking cancelled.'), true]); setTimeout(done, 1600); }
    catch (e) { setMsg([errorText(e), false]); }
    setBusy(false);
  };
  return (
    <View style={{ marginTop: 16, borderRadius: 14, backgroundColor: '#FFF5F5', padding: 12, borderWidth: 1, borderColor: '#F6D3D7' }}>
      <Txt k="titleSmall" bold color="#B4232F">Cancel this upcoming booking</Txt>
      <Txt k="bodySmall" color={Brand.InkSoft} style={{ marginTop: 2 }}>Possible until {shortDate(str(b, 'cancel_until'))} — not on the check-in day or later. The guest gets a full refund and the dates open again everywhere.</Txt>
      {open ? <><Gap h={8} /><Field label="Reason (sent to the guest)" value={why} onChange={setWhy} lines={2} /></> : null}
      {msg ? <Txt k="labelMedium" color={msg[1] ? Brand.TealDark : Brand.Danger} style={{ marginTop: 6 }}>{msg[0]}</Txt> : null}
      <Gap h={8} />
      {open ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <OutlineButton text="Keep it" onPress={() => { setOpen(false); setMsg(null); }} style={{ flex: 1 }} />
          <PrimaryButton text="Cancel booking" icon="event-busy" loading={busy} onPress={go} style={{ flex: 1, backgroundColor: Brand.Danger }} />
        </View>
      ) : <OutlineButton text="Cancel booking…" icon="event-busy" color={Brand.Danger} onPress={() => setOpen(true)} disabled={!!msg && msg[1]} />}
    </View>
  );
}

/** Admin: bring back an OTA reservation the platform's calendar cancelled (nights blocked again; later syncs keep it). */
/** The host / co-host deletes an OTA booking: "Are you sure?", a reason, then it leaves the bookings (kept with the reason in deleted OTA bookings). */
function OtaDelete({ b, done }: { b: J; done: () => void }) {
  const [ask, setAsk] = useState(false); const [why, setWhy] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    if (why.trim().length < 3) { setErr('Write why you are deleting it.'); return; }
    setBusy(true); setErr(null);
    try { const r = await Api.post(`hostapp/ota/${int(b, 'id')}/delete`, { reason: why.trim() }); Alert.alert('Deleted', text(r, 'message', 'OTA booking deleted.')); done(); }
    catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  if (!ask) return (
    <Pressable accessibilityRole="button" accessibilityLabel="Delete this OTA booking" onPress={() => setAsk(true)}
      style={{ marginTop: 12, height: 46, borderRadius: 14, borderWidth: 1.5, borderColor: '#F5C2C7', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }}>
      <Icon name="delete-outline" size={19} color="#C81E2B" /><Txt k="labelLarge" bold color="#C81E2B">Delete this OTA booking</Txt>
    </Pressable>
  );
  return (
    <View style={{ marginTop: 12, borderRadius: 18, backgroundColor: '#FFF5F5', padding: 12, borderWidth: 1, borderColor: '#F5C2C7' }}>
      <Txt k="titleSmall" bold>Are you sure you want to delete this OTA booking?</Txt>
      <Txt k="bodySmall" color={Brand.InkSoft} style={{ marginTop: 2 }}>It is removed from bookings, the calendar and reports (kept with your reason in deleted OTA bookings) and not imported again from {text(b, 'platform')}. Cancel it on {text(b, 'platform')} too if the guest is not coming.</Txt>
      <TextInput value={why} onChangeText={setWhy} placeholder="Why are you deleting it? e.g. guest cancelled on the phone" placeholderTextColor={Brand.Muted} multiline maxLength={500}
        accessibilityLabel="Why are you deleting it?" style={{ marginTop: 10, minHeight: 60, borderRadius: 12, backgroundColor: '#fff', paddingHorizontal: 12, paddingVertical: 10, color: Brand.Ink, textAlignVertical: 'top' }} />
      {err ? <Txt k="labelMedium" color="#B42318" style={{ marginTop: 6 }}>{err}</Txt> : null}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        <OutlineButton text="No" onPress={() => { setAsk(false); setWhy(''); setErr(null); }} style={{ flex: 1 }} />
        <Pressable onPress={go} disabled={busy || why.trim().length < 3} accessibilityRole="button" accessibilityState={{ disabled: busy || why.trim().length < 3 }}
          style={{ flex: 1, height: 48, borderRadius: 14, backgroundColor: '#C81E2B', opacity: why.trim().length < 3 ? 0.45 : 1, alignItems: 'center', justifyContent: 'center' }}>
          <Txt k="labelLarge" bold color="#fff">{busy ? 'Deleting…' : 'Yes, delete'}</Txt>
        </Pressable>
      </View>
    </View>
  );
}

function OtaRestore({ b, done }: { b: J; done: () => void }) {
  const [ask, setAsk] = useState(false); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<[string, boolean] | null>(null);
  const go = async () => {
    setBusy(true); setMsg(null);
    try { const r = await Api.post(`hostapp/ota/${int(b, 'id')}/restore`, {}); setMsg([text(r, 'message', 'Restored.'), true]); setTimeout(done, 1400); }
    catch (e) { setMsg([errorText(e), false]); }
    setBusy(false); setAsk(false);
  };
  return (
    <View style={{ marginTop: 12, borderRadius: 18, backgroundColor: '#EAE8F8', padding: 12, borderWidth: 1, borderColor: '#E2E8F0' }}>
      <Txt k="titleSmall">Cancelled on {text(b, 'platform')}</Txt>
      <Txt k="bodySmall" color={Brand.InkSoft} style={{ marginTop: 2 }}>Guest coming after all? Restore it: the nights are blocked again here and on the other OTAs, and it stays even if {text(b, 'platform')}'s calendar no longer lists it.</Txt>
      {msg ? <Txt k="labelMedium" color={msg[1] ? Brand.TealDark : Brand.Matte} style={{ marginTop: 6 }}>{msg[0]}</Txt> : null}
      <Gap h={8} />
      {ask ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <OutlineButton text="Not now" onPress={() => setAsk(false)} style={{ flex: 1 }} />
          <PrimaryButton text="Yes, restore" icon="restore" loading={busy} onPress={go} style={{ flex: 1 }} />
        </View>
      ) : <PrimaryButton text="Restore this booking" icon="restore" onPress={() => setAsk(true)} disabled={!!msg && msg[1]} />}
    </View>
  );
}

/** Everything about one booking, in a popup: what the guest pays, the stay, the people, contact, money and the booking itself. */
function BookingDetails({ b, open, onClose, onChanged }: { b: J; open: boolean; onClose: () => void; onChanged?: () => void }) {
  const pet = text(b, 'kind') === 'pet';
  const phone = str(b, 'phone'); const email = str(b, 'email');
  const row = (icon: string, label: string, value: string | null | undefined) => value ? (
    <View style={[st.row, { paddingVertical: 9, borderTopWidth: 1, borderTopColor: '#F0F2F6' }]}>
      <View style={{ width: 26, height: 26, borderRadius: 8, backgroundColor: '#F3F5F9', alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={15} color="#475569" /></View>
      <Txt k="bodyMedium" color={Brand.Muted} style={{ width: 112, marginLeft: 10 }}>{label}</Txt>
      <Txt k="bodyMedium" semi style={{ flex: 1, textAlign: 'right' }}>{value}</Txt>
    </View>
  ) : null;
  const ppl = pet ? `${int(b, 'pets')} pet${int(b, 'pets') === 1 ? '' : 's'}`
    : num(b, 'adults') != null ? `${int(b, 'adults')} adult${int(b, 'adults') === 1 ? '' : 's'}${int(b, 'children') ? ` · ${int(b, 'children')} child${int(b, 'children') === 1 ? '' : 'ren'}` : ''}` : `${int(b, 'guests')} guest${int(b, 'guests') === 1 ? '' : 's'}`;
  const due = (num(b, 'balance') || 0) > 0 && text(b, 'state') !== 'cancelled';
  if (text(b, 'kind') === 'ota') return (   // a reservation from Airbnb, Booking.com… (imported calendar)
    <Sheet open={open} onClose={onClose}>
      {open ? (
        <View>
          <View style={st.row}>
            <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: str(b, 'platform_color') || '#FF5A5F', alignItems: 'center', justifyContent: 'center' }}><Txt k="titleLarge" bold color="#fff">{text(b, 'platform').slice(0, 1)}</Txt></View>
            <View style={{ flex: 1, paddingLeft: 12 }}>
              <Txt k="titleLarge" numberOfLines={1}>{text(b, 'guest')}</Txt>
              <Txt k="bodySmall" color={Brand.InkSoft} numberOfLines={1}>{text(b, 'listing')}</Txt>
            </View>
            <Pill text={text(b, 'platform')} tone="info" />
          </View>
          <Gap h={12} />
          <View style={{ borderRadius: 14, backgroundColor: '#EAF2FF', borderWidth: 1, borderColor: '#D6E4FA', padding: 14 }}>
            <Txt k="labelMedium" color="#0B5CC2">Booked on {text(b, 'platform')}</Txt>
            <Txt k="titleMedium" style={{ marginTop: 2 }}>{shortDate(str(b, 'check_in'))} → {shortDate(str(b, 'check_out'))} · {int(b, 'nights')} night{int(b, 'nights') === 1 ? '' : 's'}</Txt>
            <Txt k="bodySmall" color={Brand.InkSoft} style={{ marginTop: 4 }}>{text(b, 'state_label')}{bool(b, 'removed') ? ' · cancelled on the platform' : ''}</Txt>
          </View>
          <Gap h={10} />
          {row('confirmation-number', 'Reservation', text(b, 'ref'))}
          {row('group', 'Guests', int(b, 'guests') ? String(int(b, 'guests')) : null)}
          {row('call', 'Phone', str(b, 'phone') || (str(b, 'phone_last4') ? 'ends in ' + str(b, 'phone_last4') : null))}
          {row('mail', 'Email', str(b, 'email'))}
          {row('payments', 'Your payout', num(b, 'payout') ? money(num(b, 'payout')) : null)}
          {row('sync', 'Also on', strings(b, 'also_on').join(', ') || null)}
          {row('notes', 'Calendar note', str(b, 'summary'))}
          {str(b, 'requests') ? <><Gap h={8} /><View style={{ borderRadius: 16, backgroundColor: '#F9F7E6', padding: 12 }}><Txt>📝 {str(b, 'requests')}</Txt></View></> : null}
          <Gap h={12} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {str(b, 'link') ? <PrimaryButton text={`Open on ${text(b, 'platform')}`} icon="open-in-new" style={{ flex: 1 }} onPress={() => Linking.openURL(str(b, 'link')!).catch(() => {})} /> : null}
            {phone ? <OutlineButton text="Call" icon="call" style={{ flex: 1 }} onPress={() => dial(phone)} /> : null}
          </View>
          {bool(b, 'can_restore') ? <OtaRestore b={b} done={() => { onChanged?.(); onClose(); }} /> : null}
          {bool(b, 'can_delete') ? <OtaDelete b={b} done={() => { onChanged?.(); onClose(); }} /> : null}
          <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 10 }}>Name, phone and price come from what {text(b, 'platform')} shares in its calendar. Add the guest's details on the website (Bookings → OTA) if they are missing.</Txt>
        </View>
      ) : null}
    </Sheet>
  );
  return (
    <Sheet open={open} onClose={onClose}>
      {open ? (
        <View>
          <View style={st.row}>
            <Photo url={str(b, 'image')} style={{ width: 54, height: 54 }} corner={12} />
            <View style={{ flex: 1, paddingLeft: 12 }}>
              <Txt k="titleLarge" numberOfLines={1}>{text(b, 'guest')}</Txt>
              <Txt k="bodySmall" color={Brand.InkSoft} numberOfLines={1}>{text(b, 'listing')}</Txt>
            </View>
            <Pill text={text(b, 'state_label')} tone={text(b, 'state') === 'cancelled' ? 'bad' : text(b, 'state') === 'request' ? 'warn' : 'info'} />
          </View>
          <Gap h={12} />
          {bool(b, 'removed') ? <Notice tone="warn" text={`${text(b, 'payment')}. No refund amount is shown — the platform refunds the guest under the reservation's cancellation rules.`} /> : <>
          <LinearGradient colors={['#0B1D38', '#14305E', '#8E1230', '#E12435']} locations={[0, 0.45, 0.82, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={{ borderRadius: 18, padding: 16, overflow: 'hidden', elevation: 5, shadowColor: '#8E1230', shadowOpacity: 0.25, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } }}>
            <View pointerEvents="none" style={{ position: 'absolute', right: -40, top: -50, width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(255,255,255,0.08)' }} />
            <View style={st.row}><Icon name="receipt-long" size={16} color="#FFC21A" /><Txt k="labelMedium" color="rgba(255,255,255,0.85)" style={{ marginLeft: 6 }}>Total amount from the guest</Txt></View>
            <Txt k="displaySmall" bold color="#fff" style={{ marginTop: 2 }}>{money(num(b, 'guest_pays') ?? num(b, 'total') ?? 0)}</Txt>
            <Txt k="bodyMedium" color="rgba(255,255,255,0.9)" style={{ marginTop: 2 }}>{due ? `You collect ${money(num(b, 'balance') || 0)} from the guest` : text(b, 'guest_pays_note') || text(b, 'payment')}</Txt>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              {[['Paid', money(num(b, 'paid') || 0), 'check-circle'], ['Balance', money(num(b, 'balance') || 0), 'hourglass-empty']].map(([l, v, ic]) => (
                <View key={l} style={{ flex: 1, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.14)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', padding: 9 }}>
                  <View style={st.row}><Icon name={ic} size={13} color="rgba(255,255,255,0.8)" /><Txt k="labelSmall" color="rgba(255,255,255,0.85)" style={{ marginLeft: 4 }}>{l}</Txt></View>
                  <Txt k="titleSmall" bold color={l === 'Balance' && due ? '#FFC21A' : '#fff'}>{v}</Txt>
                </View>
              ))}
            </View>
          </LinearGradient>
          </>}
          <Gap h={12} />
          <Txt k="labelMedium" bold color={Brand.Muted} style={{ letterSpacing: 0.6, marginBottom: 2 }}>STAY</Txt>
          {obj(b, 'hourly') ? <>
            {row('schedule', 'Hourly booking', `${shortDate(str(b, 'check_in'))} · ${text(obj(b, 'hourly'), 'label')}`)}
          </> : <>
          {row('event', 'Check-in', `${shortDate(str(b, 'check_in'))}${str(b, 'arrival_time') ? ' · around ' + str(b, 'arrival_time') : ''}`)}
          {row('event-available', 'Check-out', `${shortDate(str(b, 'check_out'))}${str(b, 'checkout_time') ? ' · ' + str(b, 'checkout_time') : ''}`)}
          {row('nights-stay', 'Nights', String(int(b, 'nights')))}
          </>}
          {row(pet ? 'pets' : 'group', pet ? 'Pets' : 'Guests', ppl)}
          {row('login', 'Checked in', str(b, 'checked_in_at') ? shortDate(str(b, 'checked_in_at')!.slice(0, 10)) : null)}
          {row('logout', 'Checked out', str(b, 'checked_out_at') ? shortDate(str(b, 'checked_out_at')!.slice(0, 10)) : null)}
          <Gap h={10} />
          <Txt k="labelMedium" bold color={Brand.Muted} style={{ letterSpacing: 0.6, marginBottom: 2 }}>YOUR PAYOUT</Txt>
          <PayoutBreakdown b={b} />
          {row('credit-card', 'Payment', text(b, 'payment'))}
          {row('local-offer', 'Coupon', str(b, 'coupon'))}
          <Gap h={10} />
          <Txt k="labelMedium" bold color={Brand.Muted} style={{ letterSpacing: 0.6, marginBottom: 2 }}>BOOKING</Txt>
          {row('confirmation-number', 'Reference', text(b, 'ref'))}
          {row('public', 'Booked on', bool(b, 'by_agent') ? 'A TripArro Agent' : ({ website: 'TripArro website / app', host: 'You (dashboard)', referral: 'A TripArro Agent', admin: 'TripArro team' } as Record<string, string>)[text(b, 'source')] || text(b, 'source'))}
          {row('schedule', 'Booked at', str(b, 'booked_on') ? shortDate(str(b, 'booked_on')!.slice(0, 10)) + ' · ' + str(b, 'booked_on')!.slice(11, 16) : null)}
          {row('info-outline', 'Cancelled because', str(b, 'cancel_reason'))}
          {str(b, 'requests') ? <><Gap h={10} /><Txt k="titleSmall">Guest's note</Txt><View style={{ marginTop: 6, borderRadius: 12, backgroundColor: '#FFF8E8', borderWidth: 1, borderColor: '#F5DFA8', padding: 12 }}><Txt color={Brand.InkSoft}>“{str(b, 'requests')}”</Txt></View></> : null}
          {phone || email ? (
            <>
              <Gap h={12} />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {phone ? <PrimaryButton text="Call" icon="call" style={{ flex: 1 }} onPress={() => dial(phone)} /> : null}
                {phone ? <OutlineButton text="WhatsApp" icon="chat" style={{ flex: 1 }} onPress={() => Linking.openURL('https://wa.me/' + phone.replace(/\D/g, '').replace(/^(\d{10})$/, '91$1')).catch(() => {})} /> : null}
                {!phone && email ? <OutlineButton text="Email" icon="mail" style={{ flex: 1 }} onPress={() => Linking.openURL('mailto:' + email).catch(() => {})} /> : null}
              </View>
              {email && phone ? <Txt k="bodySmall" color={Brand.Muted} center style={{ marginTop: 8 }} onPress={() => Linking.openURL('mailto:' + email).catch(() => {})}>{email}</Txt> : null}
            </>
          ) : text(b, 'state') === 'request' ? <><Gap h={10} /><Txt k="bodySmall" color={Brand.Muted}>The guest's phone and email show after you approve the request.</Txt></> : null}
        </View>
      ) : null}
      {bool(b, 'can_cancel') ? <HostCancel b={b} done={() => { onChanged?.(); onClose(); }} />
        : ['confirmed', 'checked_in'].includes(text(b, 'state')) && text(b, 'kind') !== 'ota' ? (
          <Txt k="bodySmall" color={Brand.Muted} center style={{ marginTop: 14 }}>Bookings can be cancelled only before the check-in date. Need help? Contact TripArro support.</Txt>
        ) : null}
    </Sheet>
  );
}

/** A booking found by its reference (a booked night in the calendar), in the same popup. */
function BookingByRef({ refCode, onClose, changed }: { refCode: string | null; onClose: () => void; changed: () => void }) {
  const [b, setB] = useState<J | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    setB(null); setErr(null);
    if (!refCode) return;
    Api.get('hostapp/booking', { ref: refCode }).then((j) => setB(obj(j, 'booking'))).catch((e) => setErr(errorText(e)));
  }, [refCode]);
  if (!refCode) return null;
  if (b) return <BookingDetails b={b} open onClose={onClose} />;
  return <Sheet open onClose={onClose}>{err ? <Notice text={err} tone="bad" /> : <Loading />}</Sheet>;
}

/* ---------- Bookings ---------- */
function BookingsTab({ pets, changed }: { pets: boolean; changed: () => void }) {
  const [which, setWhich] = useState('upcoming');
  const [tick, setTick] = useState(0);
  const l = useLoader(() => Api.get('hostapp/bookings', { which }), [which, tick]);
  const d = l.data;
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<[string, boolean] | null>(null);
  const syncOta = async () => {
    if (syncing) return; setSyncing(true); setSyncMsg(null);
    try { const r = await Api.post('hostapp/ota/sync', {}); setSyncMsg([text(r, 'message', 'Synced.'), bool(r, 'ok')]); setTick((t) => t + 1); } catch (e) { setSyncMsg([errorText(e), false]); }
    setSyncing(false);
  };
  const opts: [string, string][] = [['upcoming', '📆 Upcoming'], ['requests', '🔔 Requests'], ['today', '🏡 Today'], ['in_house', pets ? '🐾 Pets now' : '🛏️ Staying now'], ['past', '🕰️ Past'], ...(pets ? [] : [['cancelled', '✖️ Cancelled'] as [string, string]])];
  return (
    <View style={{ flex: 1 }}>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 10, gap: 8 }}>
          {opts.map(([k, lab]) => {
            const on = which === k;
            return <Press key={k} onPress={() => setWhich(k)} style={{ borderRadius: 50, backgroundColor: on ? '#FFEDEE' : '#FFFFFF', borderWidth: 1, borderColor: on ? Brand.Blue : '#DCE1E8', paddingHorizontal: 14, paddingVertical: 7 }}><Txt k="labelLarge" bold={on} color={on ? Brand.Blue : Brand.Ink}>{lab.replace(/^\S+\s/, '')}</Txt></Press>;
          })}
        </ScrollView>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: DOCK_SPACE }}>
        {!d && l.loading ? <Loading /> : !d ? <ErrorBox message={l.error || 'Could not load bookings.'} onRetry={l.reload} />
          : !objs(d, 'bookings').length ? <EmptyBox title="Nothing here" icon="list-alt" text={which === 'requests' ? 'No requests waiting for you.' : which === 'past' ? 'No past bookings yet.' : 'No bookings in this list.'} />
          : objs(d, 'bookings').map((b, i, all) => (
            <View key={text(b, 'kind') + int(b, 'id')}>
              {str(b, 'group') && (i === 0 || str(all[i - 1], 'group') !== str(b, 'group')) ? (
                str(b, 'group') === 'now' ? (
                  // staying guests: their own green section at the top
                  <View style={[st.row, { gap: 8, marginTop: i ? 8 : 0, marginBottom: 8, borderRadius: 14, backgroundColor: STAY_GREEN.bg, borderWidth: 1, borderColor: STAY_GREEN.line, paddingHorizontal: 12, paddingVertical: 8 }]}>
                    <Icon name="king-bed" size={18} color={STAY_GREEN.ink} />
                    <Txt k="titleSmall" bold color={STAY_GREEN.ink} style={{ flex: 1 }}>{text(b, 'group_label')}</Txt>
                    <View style={{ borderRadius: 50, backgroundColor: STAY_GREEN.ink, paddingHorizontal: 9, paddingVertical: 2 }}><Txt k="labelMedium" bold color="#fff">{all.filter((x) => str(x, 'group') === 'now').length}</Txt></View>
                  </View>
                ) : (
                <View style={[st.row, { gap: 8, marginTop: i ? 14 : 0, marginBottom: 8 }]}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: { now: Brand.TealDark, arriving: Brand.Sun, upcoming: Brand.Blue }[str(b, 'group') as 'now'] || Brand.Blue }} />
                  <Txt k="titleSmall" color={Brand.InkSoft}>{text(b, 'group_label')}</Txt>
                  <Txt k="labelSmall" color={Brand.Muted}>· {all.filter((x) => str(x, 'group') === str(b, 'group')).length}</Txt>
                </View>)
              ) : null}
              <Appear index={i} style={{ marginBottom: 10 }}><BookingCard b={b} changed={() => { setTick((t) => t + 1); changed(); }} /></Appear>
            </View>
          ))}
        {d && !pets ? (
          <Press onPress={syncOta} style={[st.row, { alignSelf: 'center', gap: 6, marginTop: 6, borderRadius: 50, borderWidth: 1, borderColor: Brand.Line, backgroundColor: '#FFFFFF', paddingHorizontal: 14, paddingVertical: 8 }]}>
            <Icon name="sync" size={18} color={Brand.Blue} /><Txt k="labelLarge" color={Brand.Blue}>{syncing ? 'Syncing Airbnb / Booking.com…' : 'Sync Airbnb / Booking.com now'}</Txt>
          </Press>
        ) : null}
        {syncMsg ? <Notice text={syncMsg[0]} tone={syncMsg[1] ? 'ok' : 'bad'} style={{ marginTop: 8 }} /> : null}
      </ScrollView>
    </View>
  );
}

/* ---------- Calendar: close dates, open them again, set prices ---------- */
function CalendarTab() {
  const [listing, setListing] = useState('');
  const [month, setMonth] = useState(thisMonth());
  const [tick, setTick] = useState(0);
  const [first, setFirst] = useState<string | null>(null);
  const [last, setLast] = useState<string | null>(null);
  const [msg, setMsg] = useState<[string, boolean] | null>(null);
  const [priceAsk, setPriceAsk] = useState(false);
  const [price, setPrice] = useState('');
  const [busy, setBusy] = useState(false);
  const [openRef, setOpenRef] = useState<string | null>(null);   // a booked night tapped: that booking's details
  const [reopen, setReopen] = useState<J | null>(null);   // a closed night tapped: open it again?
  const l = useLoader(() => Api.get('hostapp/calendar', { listing: listing || null, month }), [listing, month, tick]);
  const d = l.data;
  useEffect(() => { if (!listing) { const t = str(obj(d, 'listing'), 'tag'); if (t) setListing(t); } }, [d]);
  const act = async (path: string, body: Record<string, any>) => {
    setBusy(true); setMsg(null);
    try { setMsg([text(await Api.post(path, body), 'message', 'Saved.'), true]); setFirst(null); setLast(null); setTick((t) => t + 1); } catch (e) { setMsg([errorText(e), false]); }
    setBusy(false);
  };
  if (!d) return <View style={{ padding: 16 }}>{l.loading ? <Loading /> : <ErrorBox message={l.error || 'Could not load the calendar.'} onRetry={l.reload} />}</View>;
  const ls = objs(d, 'listings');
  const all = bool(d, 'all');
  const cur = obj(d, 'listing');
  const tag = text(cur, 'tag', listing);
  const pick = (t: string) => { setListing(t); setFirst(null); setLast(null); };
  const chip = (key: string, label: string, on: boolean, onPress: () => void, dot?: string) => (
    <Press key={key} onPress={onPress}>
      <View style={[st.row, { gap: 7, borderRadius: 50, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: on ? '#1D1B1A' : '#FFFFFF', borderWidth: 1, borderColor: on ? '#1D1B1A' : '#E2E8F0' }]}>
        <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: dot || (on ? '#061121' : Brand.Ink) }} />
        <Txt k="labelLarge" color={on ? '#fff' : Brand.Ink} numberOfLines={1} style={{ maxWidth: 140 }}>{label}</Txt>
      </View>
    </Press>
  );
  const days = objs(d, 'days');
  const t0 = today();
  const kind = text(cur, 'kind');
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: DOCK_SPACE }}>
      {ls.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {chip('all', 'All', all, () => pick('all'))}
          {ls.map((x, i) => chip(text(x, 'tag'), text(x, 'title'), !all && text(x, 'tag') === tag, () => pick(text(x, 'tag')), laneColor(i)))}
        </ScrollView>
      ) : null}
      <Gap h={12} />
      {all ? <AllListingsCalendar d={d} month={month} onMonth={setMonth} onListing={pick} /> : (
        <>
          {(() => {
            const li = Math.max(0, ls.findIndex((x) => text(x, 'tag') === tag));
            const col = laneColor(li);
            const nd: NightDay[] = days.map((c) => { const p = num(c, 'price'); return { date: text(c, 'date'), state: text(c, 'state', 'free'), key: str(c, 'ref') || text(c, 'state') + '|' + text(c, 'label'), label: str(c, 'label'),
              price: kind === 'stay' && p != null ? fxShort(p) ?? '₹' + (p >= 1000 ? (p / 1000).toFixed(p % 1000 ? 1 : 0) + 'k' : Math.round(p)) : kind === 'resort' ? `${int(c, 'rooms_free')}/${int(c, 'rooms_total')}` : null }; });
            return (
              <>
                <MonthTitle label={text(d, 'label')} month={month} onMonth={setMonth} />
                <MonthMeter days={nd} color={col} />
                <View style={{ borderRadius: 24, backgroundColor: '#FFFFFF', paddingHorizontal: 6, paddingTop: 8, paddingBottom: 2 }}>
                  <View style={{ flexDirection: 'row', marginBottom: 2 }}>{['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((x, i) => <Txt key={i} k="labelSmall" color={i === 0 || i === 6 ? Brand.Blue : Brand.Muted} center style={{ flex: 1 }}>{x}</Txt>)}</View>
                  <NightMonth days={nd} color={col} selected={(x) => !!first && x >= first && x <= (last || first)}
                    onDay={(cd) => {
                      const c = days.find((x) => text(x, 'date') === cd.date); if (!c) return;
                      const date = cd.date, s = text(c, 'state');
                      if (date < t0) { if (s !== 'free' && str(c, 'ref')) setOpenRef(str(c, 'ref')); return; }   // a past day: only see who stayed
                      if (s === 'closed' && int(c, 'block_id') > 0) { setFirst(null); setLast(null); setReopen(c); }
                      else if (s !== 'free') { if (str(c, 'ref')) setOpenRef(str(c, 'ref')); else setMsg([str(c, 'label') || 'Booked', true]); }
                      else if (!first || last || date < first) { setFirst(date); setLast(null); }
                      else setLast(date);
                    }} />
                </View>
                <NightKey color={col} />
              </>
            );
          })()}
          <Gap h={12} />
          {first && kind === 'stay' ? (() => {
            const end = last || first;
            const nights = Math.round(((parseIso(end)?.getTime() || 0) - (parseIso(first)?.getTime() || 0)) / 86400000) + 1;
            const stayId = parseInt(tag.split(':')[1] || '', 10);
            const out = addDays(end, 1);   // the morning after the last night
            return (
              <View style={{ borderRadius: 24, backgroundColor: '#FFFFFF', borderWidth: 1.2, borderColor: '#E2E8F0', padding: 14, overflow: 'hidden', shadowColor: Brand.Blue, shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 4 }}>
                <View style={st.row}>
                  <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: Brand.Blue, alignItems: 'center', justifyContent: 'center' }}><Txt k="titleMedium" bold color="#fff">{nights}</Txt></View>
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Txt k="titleSmall">{nights === 1 ? '1 night' : `${nights} nights`} picked</Txt>
                    <Txt k="bodySmall" color={Brand.Muted}>Check-in {shortDate(first)} · check-out {shortDate(out)}</Txt>
                  </View>
                  <Pressable onPress={() => { setFirst(null); setLast(null); }} hitSlop={8} accessibilityLabel="Clear" style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#E6ECF9', alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={18} color={Brand.InkSoft} /></Pressable>
                </View>
                {!last ? <Txt k="labelSmall" color={Brand.Muted} style={{ marginTop: 6 }}>👆 Tap another night to make it longer</Txt> : null}
                <Gap h={12} />
                {stayId && (Api.session?.user?.role || '') !== 'pethost' ? <PrimaryButton text="Book a guest for these nights" icon="person-add-alt" onPress={() => Nav.navigate(`bookguest?property=${stayId}&check_in=${first}&check_out=${out}`)} /> : null}
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                  <OutlineButton text="🔒 Close nights" style={{ flex: 1 }} disabled={busy} onPress={() => act('hostapp/calendar/close', { listing: tag, first, last: end, reason: 'Closed in the app' })} />
                  <OutlineButton text="₹ Set price" style={{ flex: 1 }} onPress={() => { const p = num(cur, 'price'); setPrice(p ? String(Math.round(p)) : ''); setPriceAsk(true); }} />
                </View>
              </View>
            );
          })() : kind === 'stay' ? (
            <View style={{ borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', padding: 12, gap: 8 }}>
              {[['touch-app', 'Tap a green night, then another, to pick dates'], ['person-add-alt', 'Book a guest, close the nights or change the price'], ['event-busy', 'Tap a coloured band to see the guest; a grey one to open it again']].map(([ic, t]) => (
                <View key={t} style={[st.row, { gap: 10 }]}>
                  <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: '#EAE7F8', alignItems: 'center', justifyContent: 'center' }}><Icon name={ic} size={17} color={Brand.Blue} /></View>
                  <Txt k="bodySmall" color={Brand.InkSoft} style={{ flex: 1 }}>{t}</Txt>
                </View>
              ))}
            </View>
          )
            : kind === 'resort' ? <Txt k="bodySmall" color={Brand.Muted}>Each day shows how many rooms are still free.</Txt> : null}
        </>
      )}
      {msg ? <><Gap h={8} /><Notice text={msg[0]} tone={msg[1] ? 'ok' : 'bad'} /></> : null}
      <BookingByRef refCode={openRef} onClose={() => setOpenRef(null)} changed={() => setTick((t) => t + 1)} />
      <Dialog open={!!reopen} onClose={() => setReopen(null)} title="Open these nights again?" text={reopen ? `${text(reopen, 'label') || 'Closed'} — guests can book them again.` : ''}
        actions={[['Keep closed', () => setReopen(null)], ['Open again', () => { const c = reopen!; setReopen(null); act('hostapp/calendar/open', { block_id: int(c, 'block_id') }); }, Brand.TealDark]]} />
      <Dialog open={priceAsk} onClose={() => setPriceAsk(false)} title="Price per night"
        actions={[['Cancel', () => setPriceAsk(false)], ['Save', () => { setPriceAsk(false); act('hostapp/calendar/price', { listing: tag, first, last: last || first, price: parseInt(price, 10) || null }); }]]}>
        <Field label="Price (₹)" value={price} onChange={(v) => setPrice(v.replace(/\D/g, '').slice(0, 7))} keyboard="number-pad" />
      </Dialog>
    </ScrollView>
  );
}

/* ---------- Listings ---------- */
const hm12 = (t: string) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'am' : 'pm'}`; };
function ListingsTab({ pets, changed }: { pets: boolean; changed: () => void }) {
  const [tick0, setTick] = useState(0);
  const refresh = useAppState('refreshTick');   // a listing added or edited in the form screen
  const tick = tick0 + (refresh || 0) * 1000;
  const l = useLoader(() => Api.get('hostapp/home'), [tick]);
  const [msg, setMsg] = useState<[string, boolean] | null>(null);
  const [edit, setEdit] = useState<J | null>(null);
  const [price, setPrice] = useState('');
  const [hEdit, setHEdit] = useState<J | null>(null);   // hourly booking: price per hour and cleaning gap
  const [hPrice, setHPrice] = useState('');
  const [hGap, setHGap] = useState('60');
  const [bEdit, setBEdit] = useState<J | null>(null);   // beds in each bedroom
  const [bRooms, setBRooms] = useState<Record<string, number>[]>([]);
  const [bCommon, setBCommon] = useState(0);
  const openBeds = (x: J) => { const b = obj(x, 'beds'); const n = int(b, 'bedrooms'); const l = ((b?.layout as any[]) || []).map((r) => (r && !Array.isArray(r) ? { ...r } : {})); while (l.length < n) l.push({}); setBRooms(l.slice(0, Math.max(n, 0))); setBCommon(int(b, 'common_baths')); setBEdit(x); };
  const bedText = (r: Record<string, number>, types: J[]): string => { const p = types.filter((t) => r[text(t, 'type')] > 0).map((t) => `${r[text(t, 'type')]} ${text(t, 'label').toLowerCase()}${r[text(t, 'type')] > 1 ? (text(t, 'type') === 'mattress' ? 'es' : 's') : ''}`); return p.length > 1 ? p.slice(0, -1).join(', ') + ' & ' + p[p.length - 1] : p[0] || 'No beds chosen yet'; };
  const openHourly = (x: J) => { const h = obj(x, 'hourly'); setHPrice(num(h, 'price') ? String(Math.round(num(h, 'price')!)) : ''); setHGap(String(int(h, 'gap', 60))); setHEdit(x); };
  const save = async (x: J, body: Record<string, any>) => {
    setMsg(null);
    try { setMsg([text(await Api.post(`hostapp/listings/${text(x, 'kind')}/${int(x, 'id')}`, body), 'message', 'Saved.'), true]); setTick((t) => t + 1); changed(); } catch (e) { setMsg([errorText(e), false]); }
  };
  const d = l.data;
  // add / edit listings (stays, services, pet boarding) — what this account may add, and its services
  const fm = useLoader(() => Api.get('hostapp/forms').catch(() => null), [tick]);
  const can = obj(fm.data, 'can') || {};
  const addBtn = (k: string, label: string, icon: string) => (
    <Press key={k} onPress={() => Nav.navigate(`listingform/${k}`)} style={{ flexGrow: 1, flexBasis: '45%', flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 16, borderWidth: 1.5, borderColor: Brand.Blue, borderStyle: 'dashed', backgroundColor: '#EAE7F8', paddingHorizontal: 12, paddingVertical: 11 }}>
      <Icon name={icon} size={20} color={Brand.Blue} /><Txt k="titleSmall" bold color={Brand.BlueDark}>{label}</Txt>
    </Press>
  );
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: DOCK_SPACE }}>
      {msg ? <><Notice text={msg[0]} tone={msg[1] ? 'ok' : 'bad'} /><Gap h={10} /></> : null}
      {bool(can, 'stay') || bool(can, 'service') || bool(can, 'pet') ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          {bool(can, 'stay') && !pets ? addBtn('stay', 'Add a stay', 'add-home') : null}
          {bool(can, 'pet') ? addBtn('pet', 'Add pet boarding', 'pets') : null}
          {bool(can, 'service') && !pets ? addBtn('service', 'Add a service', 'local-taxi') : null}
        </View>
      ) : null}
      {!d && l.loading ? <Loading /> : !d ? <ErrorBox message={l.error || 'Could not load your listings.'} onRetry={l.reload} />
        : !objs(d, 'listings').length ? <EmptyBox title="No listings yet" text="Your listings show here once they are added." icon="home" />
        : objs(d, 'listings').map((x, i) => {
          const active = bool(x, 'active');
          const p = num(x, 'price');
          return (
            <Appear key={text(x, 'kind') + int(x, 'id')} index={i} style={{ marginBottom: 12 }}>
              <View style={{ borderRadius: 22, backgroundColor: '#FFFFFF', borderWidth: 1.2, borderColor: '#E2E8F0', overflow: 'hidden', elevation: 3, shadowColor: '#F8EEE8', shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } }}>
                <View>
                  <Photo url={str(x, 'image')} style={{ width: '100%', aspectRatio: 3.2 }} corner={0} />
                  <View style={{ position: 'absolute', top: 10, left: 10, flexDirection: 'row', gap: 6 }}>
                    <Pill text={active ? 'Live' : ({ pending: 'Being checked', rejected: 'Not approved', draft: 'Draft' } as Record<string, string>)[text(x, 'approval')] || 'Paused'} tone={active ? 'ok' : 'warn'} />
                    {bool(x, 'verified') ? <Pill text="Verified" tone="info" /> : null}
                  </View>
                </View>
                <View style={{ padding: 14 }}>
                  <View style={st.row}>
                    <View style={{ flex: 1 }}>
                      <Txt k="titleMedium">{text(x, 'title')}</Txt>
                      <Txt k="bodySmall" color={Brand.Muted}>{text(x, 'location')}</Txt>
                    </View>
                    {text(x, 'kind') !== 'resort' ? (
                      <Press onPress={() => Nav.navigate(`listingform/${text(x, 'kind')}?id=${int(x, 'id')}`)} style={[st.row, { borderRadius: 50, borderWidth: 1.2, borderColor: Brand.Line, paddingHorizontal: 12, paddingVertical: 7, marginLeft: 8 }]}>
                        <Icon name="edit" size={16} color={Brand.Ink} /><Txt k="labelLarge"> Edit</Txt>
                      </Press>
                    ) : null}
                  </View>
                  {bool(x, 'managed_by_triparro') ? (
                    <View style={{ alignSelf: 'flex-start', marginTop: 6, borderRadius: 50, backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#FCD34D', paddingHorizontal: 10, paddingVertical: 3 }}>
                      <Txt k="labelMedium" bold color="#92400E">⭐ Managed by {text(x, 'managed_by') || 'TripArro'}</Txt>
                    </View>
                  ) : null}
                  {bool(x, 'hidden_for_dues') ? <Txt k="labelMedium" color={Brand.Danger}>Hidden: a settlement is overdue (Money tab).</Txt> : null}
                  <View style={[st.row, { marginTop: 10 }]}>
                    {p != null ? (
                      <Press onPress={() => { setPrice(String(Math.round(p))); setEdit(x); }} style={{ flex: 1, borderRadius: 14, backgroundColor: Brand.SunSoft, paddingHorizontal: 12, paddingVertical: 8 }}>
                        <Txt k="titleSmall" bold color={Brand.Ink}>{money(p)} / night</Txt>
                        <Txt k="labelSmall" color={Brand.Warn}>Tap to change</Txt>
                      </Press>
                    ) : <View style={{ flex: 1 }} />}
                    {text(x, 'kind') !== 'pet' ? (
                      <View style={[st.row, { marginLeft: 12 }]}>
                        <Txt k="labelLarge" color={Brand.InkSoft}>{active ? 'Live ' : 'Paused '}</Txt>
                        <Switch value={active} onValueChange={(on) => save(x, { active: on })} trackColor={{ true: Brand.Teal }} accessibilityLabel="Listing live" />
                      </View>
                    ) : null}
                  </View>
                  {obj(x, 'beds') ? (
                    <Press onPress={() => openBeds(x)} style={[st.row, { marginTop: 10, borderRadius: 14, backgroundColor: Brand.Page, paddingHorizontal: 12, paddingVertical: 8 }]}>
                      <Icon name="king-bed" size={20} color={Brand.Blue} />
                      <View style={{ flex: 1, paddingLeft: 10 }}>
                        <Txt k="titleSmall" bold>{plural(int(obj(x, 'beds'), 'bedrooms'), 'bedroom')}</Txt>
                        <Txt k="labelSmall" color={Brand.Muted} numberOfLines={2}>{text(obj(x, 'beds'), 'summary') || 'Add the beds in each bedroom'}</Txt>
                      </View>
                      <Icon name="chevron-right" size={20} color={Brand.Muted} />
                    </Press>
                  ) : null}
                  {obj(x, 'hourly') ? (() => { const h = obj(x, 'hourly')!; const on = bool(h, 'on'); return (
                    <View style={[st.row, { marginTop: 10, borderRadius: 14, backgroundColor: on ? '#EBE7F8' : Brand.Page, paddingHorizontal: 12, paddingVertical: 8 }]}>
                      <Press onPress={() => openHourly(x)} style={{ flex: 1 }}>
                        <Txt k="titleSmall" bold color={on ? Brand.BlueDark : Brand.InkSoft}>⏱️ Hourly booking{on ? ` · ${money(num(h, 'price') || 0)} / hour` : ''}</Txt>
                        {/* the price per hour and gap show only once hourly booking is on */}
                        <Txt k="labelSmall" color={Brand.Muted}>{on ? `${int(h, 'gap') ? `${int(h, 'gap')} min cleaning gap · ` : ''}Tap to change` : 'Let guests book a few hours'}</Txt>
                      </Press>
                      <Switch value={on} onValueChange={(v) => (v && !num(h, 'price') ? openHourly(x) : save(x, { hourly_on: v }))} trackColor={{ true: Brand.Teal }} accessibilityLabel="Hourly booking" />
                    </View>
                  ); })() : null}
                </View>
              </View>
            </Appear>
          );
        })}
      {!pets && objs(fm.data, 'services').length ? (
        <>
          <Gap h={6} />
          <Txt k="titleLarge">Your services</Txt>
          <Gap h={8} />
          {objs(fm.data, 'services').map((sv) => (
            <Press card key={int(sv, 'id')} onPress={() => Nav.navigate(`listingform/service?id=${int(sv, 'id')}`)} style={[st.row, { borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', padding: 10, marginBottom: 8, elevation: 2, shadowColor: '#F8EEE8', shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } }]}>
              <Photo url={str(sv, 'image')} style={{ width: 56, height: 56 }} corner={12} />
              <View style={{ flex: 1, paddingLeft: 10 }}>
                <Txt k="titleSmall" numberOfLines={1}>{text(sv, 'title')}</Txt>
                <Txt k="bodySmall" color={Brand.Muted} numberOfLines={1}>{[text(sv, 'category'), text(sv, 'location')].filter(Boolean).join(' · ')}</Txt>
                <Txt k="labelSmall" color={bool(sv, 'active') ? Brand.TealDark : Brand.Warn}>{!bool(sv, 'approved') ? 'Waiting for approval' : bool(sv, 'active') ? 'Live' : 'Hidden'}</Txt>
              </View>
              <Icon name="edit" size={18} color={Brand.Muted} />
            </Press>
          ))}
        </>
      ) : null}
      <Sheet open={!!bEdit} onClose={() => setBEdit(null)} title="Bedrooms & bathrooms">
        {bEdit ? (() => { const types = objs(obj(bEdit, 'beds'), 'types'); return (
          <>
            <Txt k="bodySmall" color={Brand.Muted}>{text(bEdit, 'title')} — e.g. Bedroom 1: 1 double cot bed, Bedroom 2: 2 single cot beds.</Txt>
            <Gap h={8} />
            {bRooms.map((r, i) => (
              <View key={i} style={{ marginTop: 10, borderRadius: 18, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#E9EBF7', padding: 12 }}>
                <View style={st.row}>
                  <Txt k="titleSmall" bold style={{ flex: 1 }}>Bedroom {i + 1}</Txt>
                  <Pressable onPress={() => setBRooms((l) => l.filter((_, j) => j !== i))} hitSlop={8} accessibilityLabel={`Remove bedroom ${i + 1}`}><Icon name="close" size={20} color={Brand.Muted} /></Pressable>
                </View>
                <Txt k="labelSmall" color={Brand.Muted}>{bedText(r, types)}</Txt>
                {types.map((t) => { const k = text(t, 'type'); return (
                  <Stepper key={k} label={`${text(t, 'icon')} ${text(t, 'label')}`} value={r[k] || 0} min={0} max={10}
                    onChange={(n) => setBRooms((l) => l.map((x, j) => { if (j !== i) return x; const y = { ...x, [k]: n }; if (!n) delete y[k]; return y; }))} />
                ); })}
                <Pressable onPress={() => setBRooms((l) => l.map((x, j) => { if (j !== i) return x; const y = { ...x }; if (y.bath) delete y.bath; else y.bath = 1; return y; }))}
                  style={[st.row, { marginTop: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#E2E8F0' }]} accessibilityRole="checkbox" accessibilityState={{ checked: !!r.bath }}>
                  <Icon name={r.bath ? 'check-box' : 'check-box-outline-blank'} size={22} color={r.bath ? Brand.Blue : Brand.Muted} />
                  <Txt k="titleSmall" style={{ marginLeft: 8 }}>🚿 Attached bathroom</Txt>
                </Pressable>
              </View>
            ))}
            <Gap h={10} />
            <OutlineButton text="＋ Add a bedroom" onPress={() => setBRooms((l) => (l.length < 50 ? [...l, {}] : l))} />
            <Gap h={6} />
            <Stepper label="🚿 Common bathrooms" note="Shared, not inside a bedroom" value={bCommon} min={0} max={20} onChange={setBCommon} />
            <Txt k="labelSmall" color={Brand.Muted}>{plural(bRooms.length, 'bedroom')} · {plural(bRooms.filter((r) => r.bath).length + bCommon, 'bathroom')} in all</Txt>
            <Gap />
            <PrimaryButton text="Save rooms" onPress={() => { const x = bEdit; setBEdit(null); save(x, { bedrooms: bRooms.length, bed_layout: bRooms, common_baths: bCommon }); }} />
          </>
        ); })() : null}
      </Sheet>
      <Dialog open={!!hEdit} onClose={() => setHEdit(null)} title="Hourly booking" text={text(hEdit, 'title')}
        actions={[['Cancel', () => setHEdit(null)], ['Save', () => { const x = hEdit!; setHEdit(null); save(x, { hourly_on: true, hourly_price: parseInt(hPrice, 10) || 0, hourly_gap: parseInt(hGap, 10) }); }]]}>
        <Field label="Price per hour (₹)" value={hPrice} onChange={(v) => setHPrice(v.replace(/\D/g, '').slice(0, 6))} keyboard="number-pad" />
        <Gap h={8} />
        <Txt k="labelMedium" color={Brand.InkSoft}>Cleaning gap between bookings</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
          {[['0', 'None'], ['30', '30 min'], ['60', '1 h'], ['90', '1½ h'], ['120', '2 h'], ['180', '3 h']].map(([v, l]) => (
            <Pressable key={v} onPress={() => setHGap(v)} style={{ borderRadius: 50, borderWidth: 1.2, borderColor: hGap === v ? '#E12435' : Brand.Line, backgroundColor: hGap === v ? '#E12435' : '#FFFFFF', paddingHorizontal: 12, paddingVertical: 6 }}>
              <Txt k="labelMedium" color={hGap === v ? '#FFFFFF' : Brand.InkSoft}>{l}</Txt>
            </Pressable>
          ))}
        </View>
        {hEdit ? <Txt k="labelSmall" color={Brand.Muted} style={{ marginTop: 6 }}>Guests book between {hm12(text(obj(hEdit, 'hourly'), 'from', '08:00'))} and {hm12(text(obj(hEdit, 'hourly'), 'to', '22:00'))}, at least {plural(int(obj(hEdit, 'hourly'), 'min', 2), 'hour')}. More than {plural(int(obj(hEdit, 'hourly'), 'day_after', 8), 'hour')} is charged as one night's price.</Txt> : null}
      </Dialog>
      <Dialog open={!!edit} onClose={() => setEdit(null)} title="Standard price per night" text={text(edit, 'title')}
        actions={[['Cancel', () => setEdit(null)], ['Save', () => { const x = edit!; setEdit(null); save(x, { price: parseInt(price, 10) || null }); }]]}>
        <Field label="Price (₹)" value={price} onChange={(v) => setPrice(v.replace(/\D/g, '').slice(0, 7))} keyboard="number-pad" />
        {!pets ? <Txt k="labelSmall" color={Brand.Muted} style={{ marginTop: 6 }}>Special prices for single nights: Calendar tab.</Txt> : null}
      </Dialog>
    </ScrollView>
  );
}

/**
 * Month end / overdue commission: a red (overdue) or amber (due in the last days of the month) card at the top of the
 * dashboard, with a gentle pulse so it is not missed, and Pay now / See details.
 */
function DuesAlert({ a, onOpen }: { a: J; onOpen: () => void }) {
  const bad = text(a, 'tone') === 'bad';
  const [paying, setPaying] = useState(false);
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }), Animated.timing(pulse, { toValue: 0, duration: 900, useNativeDriver: true })]));
    loop.start(); return () => loop.stop();
  }, [pulse]);
  const pay = async () => { setPaying(true); try { openPayment(await Api.post('hostapp/dues/pay', {}), 'Pay commission'); } catch { onOpen(); } setPaying(false); };
  return (
    <View style={{ marginBottom: 14, borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: bad ? '#F5A9B4' : '#F5C46B' }} accessibilityRole="alert">
      <LinearGradient colors={bad ? ['#FFE5E8', '#FFF2F3'] : ['#FFF4DB', '#FFFAF0']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 14 }}>
        <View style={[st.row, { alignItems: 'flex-start' }]}>
          <Animated.View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: bad ? '#C8102E' : '#D97706', alignItems: 'center', justifyContent: 'center',
            transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] }) }] }}>
            <Icon name={bad ? 'priority-high' : 'notifications-active'} size={22} color="#FFFFFF" />
          </Animated.View>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Txt k="titleSmall" bold color={bad ? '#9F1239' : '#8A4B00'}>{text(a, 'title')}</Txt>
            <Txt k="bodySmall" color={bad ? '#9F1239' : '#8A4B00'} style={{ marginTop: 2 }}>{text(a, 'text')}</Txt>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          <Press onPress={pay} accessibilityRole="button" style={{ flex: 1, borderRadius: 999, overflow: 'hidden' }}>
            <LinearGradient colors={['#C8102E', '#E12435', '#FF5A4E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.4 }} style={[st.row, { justifyContent: 'center', gap: 6, paddingVertical: 11 }]}>
              <Icon name="lock" size={16} color="#FFFFFF" /><Txt k="labelLarge" bold color="#FFFFFF">{paying ? 'Opening…' : `Pay ${money(num(a, 'amount') || 0)} now`}</Txt>
            </LinearGradient>
          </Press>
          <Press onPress={onOpen} accessibilityRole="button" style={{ borderRadius: 999, borderWidth: 1, borderColor: bad ? '#F5A9B4' : '#F5C46B', backgroundColor: '#FFFFFF', paddingHorizontal: 16, paddingVertical: 11, justifyContent: 'center' }}>
            <Txt k="labelLarge" bold color={bad ? '#9F1239' : '#8A4B00'}>Details</Txt>
          </Press>
        </View>
      </LinearGradient>
    </View>
  );
}

/** Admin → Money: every host / resort owner who owes TripArro commission, with how many days it has been pending. */
function HostDuesList({ items }: { items: J[] }) {
  const total = items.reduce((t, x) => t + (num(x, 'owed') || 0), 0);
  const late = items.filter((x) => int(x, 'days') > 0);
  const daysLeft = (() => { const n = new Date(); const end = new Date(n.getFullYear(), n.getMonth() + 1, 0); return Math.max(0, end.getDate() - n.getDate()); })();
  return (
    <View style={{ marginTop: 14 }}>
      <View style={[st.row, { marginBottom: 8 }]}>
        <Icon name="receipt-long" size={20} color="#C8102E" />
        <Txt k="titleMedium" style={{ flex: 1, marginLeft: 6 }}>Commission due from hosts</Txt>
        <Txt k="titleSmall" bold color="#C8102E">{money(total)}</Txt>
      </View>
      <Txt k="labelSmall" color={Brand.Muted} style={{ marginBottom: 8 }}>{items.length} host{items.length === 1 ? '' : 's'} owe{items.length === 1 ? 's' : ''} commission{late.length ? ` · ${late.length} overdue` : ''}. Due at each month end; listings are hidden when it stays unpaid.</Txt>
      {!items.length ? <Card padding={14}><Txt color={Brand.InkSoft}>No host owes commission right now.</Txt></Card> : null}
      {items.map((x) => {
        const days = int(x, 'days'); const lvl = text(x, 'level');
        const tone = lvl === 'suspend' ? ['#9F1239', '#FFE5E8'] : days > 0 ? ['#C8102E', '#FFEAEC'] : ['#8A4B00', '#FFF4DB'];
        return (
          <View key={text(x, 'role') + int(x, 'id')} style={{ marginBottom: 10, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: days > 0 ? '#F5C2C9' : '#E6E9EF', padding: 12,
            shadowColor: '#0B1D38', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 1 }}>
            <View style={st.row}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#EEF2F8', alignItems: 'center', justifyContent: 'center' }}>
                <Txt k="titleSmall" bold color="#14305E">{(text(x, 'name') || '?').charAt(0).toUpperCase()}</Txt>
              </View>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Txt k="titleSmall" numberOfLines={1}>{text(x, 'name')}</Txt>
                <Txt k="labelSmall" color={Brand.Muted} numberOfLines={1}>{text(x, 'role') === 'resort' ? 'Resort owner' : 'Host'} · {int(x, 'stays')} stay{int(x, 'stays') === 1 ? '' : 's'} · from {text(x, 'oldest')}</Txt>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Txt k="titleMedium" bold color={days > 0 ? '#C8102E' : Brand.Ink}>{money(num(x, 'owed') || 0)}</Txt>
                {(num(x, 'overdue') || 0) > 0 ? <Txt k="labelSmall" color="#C8102E">{money(num(x, 'overdue') || 0)} overdue</Txt> : null}
              </View>
            </View>
            <View style={[st.row, { marginTop: 10, gap: 8, flexWrap: 'wrap' }]}>
              <View style={[st.row, { gap: 4, borderRadius: 999, backgroundColor: tone[1], paddingHorizontal: 10, paddingVertical: 4 }]}>
                <Icon name={days > 0 ? 'hourglass-bottom' : 'schedule'} size={14} color={tone[0]} />
                <Txt k="labelMedium" bold color={tone[0]}>{days > 0 ? `Pending ${days} day${days === 1 ? '' : 's'}` : `Due in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`}</Txt>
              </View>
              {lvl === 'suspend' || int(x, 'hidden') > 0 ? <View style={{ borderRadius: 999, backgroundColor: '#9F1239', paddingHorizontal: 10, paddingVertical: 4 }}><Txt k="labelSmall" bold color="#FFFFFF">Listings hidden</Txt></View>
                : str(x, 'suspend_on') ? <Txt k="labelSmall" color={Brand.Muted}>Hidden on {shortDate(str(x, 'suspend_on'))} if unpaid</Txt> : null}
              <View style={{ flex: 1 }} />
              {str(x, 'phone') ? <Press onPress={() => Linking.openURL('tel:' + str(x, 'phone')!.replace(/[^\d+]/g, '')).catch(() => {})} accessibilityLabel={'Call ' + text(x, 'name')}
                style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: '#E8F7EF', alignItems: 'center', justifyContent: 'center' }}><Icon name="call" size={17} color="#13945A" /></Press> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/* ---------- Money ---------- */
function MoneyTab() {
  const l = useLoader(() => Api.get('hostapp/money'));
  const d = l.data;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: DOCK_SPACE }}>
      <ThisMonthCard />
      {!d && l.loading ? <Loading /> : !d ? <ErrorBox message={l.error || 'Could not load your money summary.'} onRetry={l.reload} /> : (
        <>
          {objs(d, 'cards').map((c, i) => {
            const [bg, fg] = ({ ok: [Brand.TealSoft, Brand.TealDark], bad: [Brand.DangerSoft, Brand.Danger], warn: [Brand.SunSoft, '#B45309'] } as Record<string, string[]>)[text(c, 'tone')] || [Brand.Sky, Brand.BlueDark];
            return (
              <Appear key={i} index={i} style={{ marginBottom: 10 }}>
                <View style={{ borderRadius: 20, backgroundColor: bg, padding: 16 }}>
                  <Txt k="labelLarge" color={fg}>{text(c, 'label')}</Txt>
                  <Txt k="headlineMedium" color={fg}>{money(num(c, 'amount') || 0)}</Txt>
                </View>
              </Appear>
            );
          })}
          {str(d, 'due_on') ? <Txt k="bodySmall" color={Brand.Muted}>Month-end settlement: {shortDate(str(d, 'due_on'))}</Txt> : null}
          {text(d, 'role') === 'admin' ? <HostDuesList items={objs(d, 'dues')} /> : null}
          <Gap h={12} />
          {text(d, 'role') !== 'pethost' ? <MoneyInsights role={text(d, 'role')} commission={obj(d, 'commission')} owe={num((objs(d, 'cards').find((c) => /owe TripArro/i.test(text(c, 'label'))) || {}) as J, 'amount') || 0} /> : null}
          <Gap h={14} />
          <SectionTitle text="Recent stays" />
          <Card padding={12}>
            {!objs(d, 'recent').length ? <Txt color={Brand.InkSoft}>No completed stays yet.</Txt> : null}
            {objs(d, 'recent').map((x, i) => (
              <View key={i} style={[st.row, { paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: Brand.Line }]}>
                <View style={{ flex: 1 }}><Txt k="titleSmall" mono>{text(x, 'ref')}</Txt><Txt k="labelMedium" color={Brand.Muted}>{shortDate(str(x, 'date'))}</Txt></View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Txt k="titleSmall" bold color={Brand.BlueDark}>{money(num(x, 'amount') || 0)}</Txt>
                  <Pill text={bool(x, 'paid') ? 'Paid out' : 'Pending'} tone={bool(x, 'paid') ? 'ok' : 'warn'} />
                </View>
              </View>
            ))}
          </Card>
          <Gap h={10} />
          {str(d, 'note') ? <Notice text={str(d, 'note')!} /> : null}
        </>
      )}
    </ScrollView>
  );
}

/* ---------- Messages ---------- */
function ChatsTab() {
  const l = useLoader(() => Api.get('hostapp/chats'));
  useEvery(l.reload, 15000);
  const d = l.data;
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: DOCK_SPACE }} style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      {!d && l.loading ? <Loading /> : !d ? <View style={{ padding: 16 }}><ErrorBox message={l.error || 'Could not load your chats.'} onRetry={l.reload} /></View>
        : <ChatList chats={objs(d, 'chats')} host open={(c) => Nav.navigate(`hostchat/${int(c, 'id')}`)} />}
    </ScrollView>
  );
}

/** The host's guest chats on their own (from Today's "unread messages" button). */
export function HostChatsScreen() {
  return (
    <View style={{ flex: 1 }}>
      <ColorHeader title="Guest messages" sub="Answer quickly — guests book more" onBack={Nav.back} />
      <ChatsTab />
    </View>
  );
}

/* ---------- TripArro Agent portal ---------- */
/**
 * Where the agent's commission is paid: the bank account (shown masked). The first account is added straight away;
 * changing it needs the 6-digit code sent to the agent's email, so nobody else can move the payouts.
 */
function AgentBankCard() {
  const l = useLoader(() => Api.get('partner/bank'));
  const bank = obj(l.data, 'bank');
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ holder: '', account: '', account2: '', ifsc: '', bank_name: '', upi: '' });
  const [code, setCode] = useState('');
  const [sent, setSent] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<[string, boolean] | null>(null);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const start = () => {
    setF({ holder: text(bank, 'holder'), account: '', account2: '', ifsc: text(bank, 'ifsc'), bank_name: text(bank, 'bank_name'), upi: text(bank, 'upi') });
    setCode(''); setSent(''); setMsg(null); setOpen(true);
  };
  const sendCode = async () => {
    setBusy(true); setMsg(null);
    try { const r = await Api.post('partner/bank/code', {}); setSent(text(r, 'email') || 'your email'); setMsg([text(r, 'message', 'Code sent.'), true]); }
    catch (e) { setMsg([errorText(e), false]); }
    setBusy(false);
  };
  const save = async () => {
    if (f.account.replace(/\s/g, '') !== f.account2.replace(/\s/g, '')) { setMsg(['The two account numbers do not match.', false]); return; }
    setBusy(true); setMsg(null);
    try {
      const r = await Api.post('partner/bank', { ...f, code });
      setMsg([text(r, 'message', 'Saved.'), true]);
      setTimeout(() => { setOpen(false); l.reload(); }, 1200);
    } catch (e) { setMsg([errorText(e), false]); }
    setBusy(false);
  };
  const changing = !!bank;
  return (
    <>
      <SectionTitle text="Payout bank account" sub="Your commission is paid here after the guest has paid online and checked out" />
      <Card>
        {!l.data && l.loading ? <Loading /> : !l.data ? <ErrorBox message={l.error || 'Could not load your bank account.'} onRetry={l.reload} /> : bank ? (
          <>
            <View style={st.row}>
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: Brand.SunSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name="account-balance" color={Brand.BlueDark} /></View>
              <View style={{ flex: 1, paddingLeft: 10 }}>
                <Txt k="titleSmall">{text(bank, 'holder')}</Txt>
                <Txt k="bodySmall" color={Brand.Muted}>{[text(bank, 'bank_name'), text(bank, 'account_masked'), text(bank, 'ifsc')].filter(Boolean).join('  ·  ')}</Txt>
                {text(bank, 'upi') ? <Txt k="bodySmall" color={Brand.Muted}>UPI {text(bank, 'upi')}</Txt> : null}
              </View>
            </View>
            {bool(l.data, 'review') ? <Notice style={{ marginTop: 10 }} text="TripArro is checking your new account. Payouts go to it once the check is done." /> : null}
            <Gap h={10} />
            <OutlineButton text="Change bank account" icon="edit" onPress={start} />
          </>
        ) : (
          <>
            <Txt color={Brand.InkSoft}>Add the bank account your commission should be paid to.</Txt>
            <Gap h={10} />
            <PrimaryButton text="Add bank account" icon="add" onPress={start} />
          </>
        )}
      </Card>
      <Sheet open={open} onClose={() => setOpen(false)} title={changing ? 'Change bank account' : 'Add bank account'}>
        <Field label="Account holder name" value={f.holder} onChange={set('holder')} autoCapitalize="words" />
        <Field label="Account number" value={f.account} onChange={set('account')} keyboard="number-pad" maxLength={20} />
        <Field label="Account number again" value={f.account2} onChange={set('account2')} keyboard="number-pad" maxLength={20} />
        <Field label="IFSC code" value={f.ifsc} onChange={(v) => set('ifsc')(v.toUpperCase())} autoCapitalize="none" maxLength={11} />
        <Field label="Bank name (optional)" value={f.bank_name} onChange={set('bank_name')} autoCapitalize="words" />
        <Field label="UPI ID (optional)" value={f.upi} onChange={set('upi')} autoCapitalize="none" />
        {changing ? (
          <>
            <Notice text={sent ? `Enter the 6-digit code we sent to ${sent}.` : 'To keep your payouts safe, we email you a code before the account can be changed.'} />
            <Gap h={8} />
            {sent ? <Field label="Code from your email" value={code} onChange={(v) => setCode(v.replace(/\D/g, ''))} keyboard="number-pad" maxLength={6} /> : null}
            <OutlineButton text={sent ? 'Send the code again' : 'Email me a code'} icon="mail-outline" onPress={sendCode} disabled={busy} />
            <Gap h={8} />
          </>
        ) : null}
        {msg ? <Notice text={msg[0]} tone={msg[1] ? 'ok' : 'bad'} style={{ marginBottom: 8 }} /> : null}
        <PrimaryButton text={changing ? 'Change bank account' : 'Save bank account'} loading={busy} disabled={busy || (changing && code.length !== 6)} onPress={save} />
      </Sheet>
    </>
  );
}

function AgentPortal() {
  const l = useLoader(() => Api.get('partner/overview'));
  const d = l.data;
  const t = obj(d, 'totals') || {};
  const links = obj(d, 'links') || {};
  const hosts = objs(d, 'hosts');
  const payouts = objs(d, 'payouts');
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: DOCK_SPACE }}>
      <ColorHeader title="TripArro Agent" sub="Book for your guests and earn on every stay" onBack={Nav.back} />
      <View>
        {d ? (
          <View style={{ flexDirection: 'row', gap: 8, marginHorizontal: 16, marginTop: 12 }}>
            <StatTile emoji="💰" value={money(num(t, 'earned') || 0)} label="Commission earned" tone="mint" />
            <StatTile emoji="🏦" value={money(num(t, 'pending_payout') || 0)} label="Payout due" tone="lavender" />
            <StatTile emoji="🧳" value={String(int(t, 'bookings'))} label="Bookings" tone="sky" />
          </View>
        ) : null}
      </View>
      <View style={{ padding: 16 }}>
        {!d && l.loading ? <Loading /> : !d ? <ErrorBox message={l.error || 'Could not load your summary.'} onRetry={l.reload} /> : (
          <>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <PrimaryButton text="Book for a guest" icon="person-add-alt" onPress={() => Nav.navigate('bookguest')} style={{ flex: 1 }} />
              <OutlineButton text="Finance" icon="account-balance-wallet" onPress={() => Nav.openSite('/referral/commission', 'Finance & payouts')} style={{ flex: 1 }} />
            </View>
            <Gap h={8} />
            <OutlineButton text="My bookings — status, payment links, requests" icon="list-alt" onPress={() => Nav.openSite('/referral/bookings', 'My bookings')} />
            <Gap />
            <SectionTitle text="My hosts" sub={hosts.length ? 'Hosts TripArro gave you — book their stays for your guests' : undefined} />
            {!hosts.length ? <Notice text="No hosts are assigned to you yet. You can still book every stay shown to TripArro Agents." /> : null}
            {hosts.map((h, i) => (
              <Card key={i} style={{ marginBottom: 10 }}>
                <View style={st.row}>
                  <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: Brand.SunSoft, alignItems: 'center', justifyContent: 'center' }}><Txt k="titleSmall">{text(h, 'name').slice(0, 1)}</Txt></View>
                  <View style={{ flex: 1, paddingLeft: 10 }}><Txt k="titleSmall">{text(h, 'name')}</Txt>{text(h, 'phone') ? <Txt k="bodySmall" color={Brand.Muted}>{text(h, 'phone')}</Txt> : null}</View>
                </View>
                {objs(h, 'stays').map((p, j) => (
                  <View key={j} style={[st.row, { marginTop: 10, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: Brand.Line, padding: 8 }]}>
                    <Photo url={str(p, 'image')} corner={12} style={{ width: 64, height: 64 }} />
                    <View style={{ flex: 1, paddingHorizontal: 10 }}>
                      <Txt k="titleSmall" numberOfLines={1}>{text(p, 'title')}</Txt>
                      <Txt k="bodySmall" color={Brand.Muted} numberOfLines={1}>{text(p, 'location')}</Txt>
                      <View style={[st.row, { gap: 6, flexWrap: 'wrap' }]}>
                        <Txt k="labelLarge" color={Brand.BlueDark}>{money(num(p, 'price') || 0)}/night</Txt>
                        {text(p, 'offer') ? <View style={{ borderRadius: 50, backgroundColor: Brand.Sun, paddingHorizontal: 8, paddingVertical: 2 }}><Txt k="labelSmall" bold>{text(p, 'offer')}</Txt></View> : null}
                      </View>
                    </View>
                    {bool(p, 'bookable') ? <OutlineButton text="Book" onPress={() => Nav.navigate('bookguest?property=' + int(p, 'id'))} /> : <Txt k="labelSmall" color={Brand.Warn}>Closed</Txt>}
                  </View>
                ))}
              </Card>
            ))}
            <Gap h={6} />
            <AgentBankCard />
            <Gap h={6} />
            <SectionTitle text="Payouts received" />
            <Card>
              {!payouts.length ? <Txt color={Brand.InkSoft}>No payouts yet. Commission is paid after your guests check out.</Txt> : null}
              {payouts.map((p, i) => (
                <View key={i} style={[st.row, { paddingVertical: 9, borderTopWidth: i ? 1 : 0, borderTopColor: Brand.Line }]}>
                  <View style={{ flex: 1 }}><Txt k="titleSmall">{shortDate(text(p, 'day'))}</Txt>{text(p, 'ref') ? <Txt k="bodySmall" color={Brand.Muted}>Ref {text(p, 'ref')}</Txt> : null}</View>
                  <Txt k="titleSmall" bold color={Brand.TealDark}>{money(num(p, 'amount') || 0)}</Txt>
                </View>
              ))}
            </Card>
            <Gap />
            <SectionTitle text="Recent bookings" sub="No reward points on agent bookings" />
            <Card>
              {!objs(d, 'bookings').length ? <Txt color={Brand.InkSoft}>No bookings yet.</Txt> : null}
              {objs(d, 'bookings').map((b, i) => (
                <View key={i} style={[st.row, { paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: Brand.Line }]}>
                  <View style={{ flex: 1 }}>
                    <Txt k="titleSmall">{text(b, 'listing')}</Txt>
                    <Txt k="bodySmall" color={Brand.InkSoft}>{text(b, 'guest')} · {shortDate(text(b, 'check_in'))} → {shortDate(text(b, 'check_out'))}</Txt>
                  </View>
                  <Txt k="titleSmall" bold color={Brand.BlueDark}>{money(num(b, 'commission') || 0)}</Txt>
                </View>
              ))}
            </Card>
          </>
        )}
      </View>
    </ScrollView>
  );
}
