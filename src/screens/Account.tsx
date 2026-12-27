// Account: sign in, profile, pets, dashboards (hosts, resort owners, pet hosts, partners, admin), help and settings.
import React, { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Constants from 'expo-constants';
import { Api } from '../core/api';
import { useAppState, useSession } from '../core/state';
import { obj, objs, str } from '../core/json';
import * as Notifier from '../core/notifier';
import { Brand } from '../theme';
import { Gap, GradButton, Icon, LinkButton, Press, Txt, money, st, TopBar } from '../ui/kit';
import { RED_GRAD } from '../ui/cards';
import { dial } from '../ui/sheets';
import { fxCurrency, fxList } from '../core/fx';
import { CurrencyFlag, CurrencySheet } from '../ui/currency';
import { Nav } from '../nav';
import { DOCK_SPACE } from '../ui/dock';
import { goMode } from './PgMode';
import { PG_GRAD } from '../core/mode';
import { SaverPref, saverPref, setSaverPref, useSaver } from '../core/power';

const roleNames: Record<string, string> = { guest: 'Guest', host: 'Host', resort: 'Resort owner', admin: 'Admin', pethost: 'Pet host', referral: 'TripArro Agent', lister: 'Property TripArro Agent', provider: 'Service provider' };

/** Battery saver: Auto (follows the phone's Battery saver) → On → Off. Fewer live refreshes and no auto-sliding banners when on. */
function SaverItem() {
  const on = useSaver();
  const [p, setP] = useState<SaverPref>(saverPref());
  const next: Record<SaverPref, SaverPref> = { auto: 'on', on: 'off', off: 'auto' };
  const label = p === 'auto' ? `Auto — ${on ? 'on now (phone battery saver)' : 'turns on with your phone\'s battery saver'}` : p === 'on' ? 'On — fewer live refreshes, banners don\'t slide' : 'Off';
  return <Item icon={on ? 'battery-saver' : 'battery-full'} text="Battery saver" sub={label + ' · tap to change'} onPress={() => { const n = next[p]; setP(n); setSaverPref(n); }} />;
}

function Item({ icon, text, sub, danger, onPress, lead }: { icon: string; text: string; sub?: string | null; danger?: boolean; onPress: () => void; lead?: React.ReactNode }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [st.row, { paddingVertical: 12, opacity: pressed ? 0.7 : 1 }]} accessibilityRole="button">
      <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: danger ? '#FFEDEE' : '#F3F5F9', alignItems: 'center', justifyContent: 'center' }}>
        {lead ?? <Icon name={icon} size={20} color={danger ? '#C8102E' : '#334155'} />}
      </View>
      <View style={{ flex: 1, paddingLeft: 12 }}>
        <Txt k="titleSmall" semi color={danger ? '#C8102E' : Brand.Ink}>{text}</Txt>
        {sub ? <Txt k="bodySmall" color={Brand.Muted}>{sub}</Txt> : null}
      </View>
      {!danger ? <Icon name="keyboard-arrow-right" size={20} color={Brand.Muted} /> : null}
    </Pressable>
  );
}
const Line = () => <View style={{ height: 1, backgroundColor: '#EEF1F5', marginLeft: 48 }} />;
const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <View style={{ marginTop: 18 }}>
    <Txt k="titleMedium" bold style={{ marginBottom: 8, marginLeft: 2 }}>{title}</Txt>
    <View style={[st.card8, { paddingHorizontal: 14, paddingVertical: 2 }]}>{children}</View>
  </View>
);
/** A quick tile under the profile: icon on a soft colour, a short label. */
const Quick = ({ icon, label, bg, fg, onPress, badge }: { icon: string; label: string; bg: string; fg: string; onPress: () => void; badge?: number }) => (
  <Press onPress={onPress} style={{ flex: 1, alignItems: 'center' }} accessibilityRole="button" accessibilityLabel={label}>
    <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={24} color={fg} />
      {badge ? <View style={{ position: 'absolute', top: -4, right: -4, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: '#E12435', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}><Txt k="labelSmall" bold color="#fff" style={{ fontSize: 10, lineHeight: 12 }}>{badge > 9 ? '9+' : badge}</Txt></View> : null}
    </View>
    <Txt k="labelMedium" semi center numberOfLines={1} style={{ marginTop: 6 }}>{label}</Txt>
  </Press>
);

const SITE = 'TripArro';
/** A full website address → its path, for the app's web screen (which signs in with the app's own session). */
const sitePath = (url: string | null) => { try { const x = new URL(url || '/'); return x.pathname + x.search; } catch { return url || '/'; } };

export default function AccountScreen() {
  const session = useSession();
  const unread = useAppState('unread');
  const pgMode = useAppState('mode') === 'pg';
  // Someone may have signed in on a web page (one-time code, Google): read the session again
  useEffect(() => { Api.refreshSession().catch(() => {}); }, []);
  const u = session?.user;
  const s = session;
  const [curOpen, setCurOpen] = useState(false);
  const cur = fxList().find((c) => c.code === fxCurrency());
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: DOCK_SPACE }}>
      <TopBar extend={56} style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8 }}>
        <Txt k="headlineSmall" bold color="#fff">My account</Txt>
        {!u ? <Txt k="bodyMedium" color="rgba(255,255,255,0.88)" style={{ marginTop: 4 }}>Sign in to book, see your trips and pets, and open your dashboard if you host.</Txt> : (
          <View style={[st.row, { marginTop: 12 }]}>
            <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.5)' }}>
              <Txt k="titleLarge" bold color="#C8102E">{u.initials.slice(0, 2).toUpperCase()}</Txt>
            </View>
            <View style={{ flex: 1, paddingLeft: 12 }}>
              <Txt k="titleLarge" bold color="#fff" numberOfLines={1}>{u.name}</Txt>
              <Txt k="bodySmall" color="rgba(255,255,255,0.85)" numberOfLines={1}>{u.email}</Txt>
            </View>
            <View style={{ borderRadius: 50, backgroundColor: '#FFC21A', paddingHorizontal: 10, paddingVertical: 4 }}><Txt k="labelSmall" bold color="#3A2600">{u.staff ? 'Staff' : u.role === 'host' && u.pgOnly ? 'PG owner' : roleNames[u.role] || u.role}</Txt></View>
          </View>
        )}
      </TopBar>
      <View style={{ paddingHorizontal: 16 }}>
        <View style={[st.card8, { padding: 14 }]}>
          {!u ? (
            <>
              <Txt k="titleMedium" bold>Welcome to TripArro</Txt>
              <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 2 }}>Ground-verified stays, pet hosts and group trips.</Txt>
              <Gap h={12} />
              <View style={[st.row, { gap: 10 }]}>
                <GradButton label="Sign in" style={{ flex: 1 }} onPress={() => Nav.navigate('login')} />
                <Press onPress={() => Nav.navigate('signup')} accessibilityRole="button" accessibilityLabel="Register — create a free account"
                  style={{ flex: 1, height: 48, borderRadius: 999, borderWidth: 1.5, borderColor: Brand.Line, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }}>
                  <Icon name="person-add-alt" size={18} color={Brand.Ink} /><Txt k="titleSmall" bold>Register</Txt>
                </Press>
              </View>
              <Txt k="bodySmall" color={Brand.Muted} center style={{ marginTop: 8 }}>New here? Register free — it takes a minute.</Txt>
            </>
          ) : (
            <>
              <View style={st.row}>
                <Quick icon="luggage" label="My trips" bg="#FFEDEE" fg="#E12435" onPress={() => Nav.navigate('trips')} />
                <Quick icon="chat-bubble-outline" label="Messages" bg="#EAF2FF" fg="#0B6BD6" onPress={() => Nav.navigate('messages')} />
                <Quick icon="notifications-none" label="Alerts" bg="#FFF4E0" fg="#C26A00" badge={unread} onPress={() => Nav.navigate('notifications')} />
                {u.role === 'guest'
                  ? <Quick icon="account-balance-wallet" label={u.wallet !== null ? money(u.wallet) : 'Wallet'} bg="#E8F7EF" fg="#0E8A5F" onPress={() => Nav.navigate('wallet')} />
                  : <Quick icon="person-outline" label="Profile" bg="#E8F7EF" fg="#0E8A5F" onPress={() => Nav.navigate('profile')} />}
              </View>
              {u.role === 'provider' ? (
                <>
                  <Gap h={14} />
                  <GradButton icon="storefront" label="Open my services" onPress={() => Nav.navigate('myservices')} />
                  <Txt k="bodySmall" color={Brand.Muted} center style={{ marginTop: 6 }}>Your services, how many travellers look at them and which group trips saved them.</Txt>
                </>
              ) : null}
              {u.staff ? (
                <>
                  {/* TripArro staff (Admin → Staff & salaries): their admin pages, in the app */}
                  <Gap h={14} />
                  <GradButton icon="badge" label="Open staff dashboard" onPress={() => Nav.openSite(sitePath(str(u.staff, 'home')), 'Staff dashboard')} />
                  <Txt k="bodySmall" color={Brand.Muted} center style={{ marginTop: 6 }}>{str(u.staff, 'job') ? `${str(u.staff, 'job')} · ` : ''}{SITE} staff — the pages the admin gave you</Txt>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10, justifyContent: 'center' }}>
                    {objs(u.staff, 'pages').map((pg) => (
                      <Press key={str(pg, 'key') || ''} onPress={() => Nav.openSite(sitePath(str(pg, 'url')), str(pg, 'label') || 'Staff')} accessibilityRole="button"
                        style={{ borderRadius: 999, backgroundColor: '#EEF2FF', paddingHorizontal: 12, paddingVertical: 7 }}><Txt k="labelMedium" bold color="#3730A3">{str(pg, 'label')}</Txt></Press>
                    ))}
                  </View>
                </>
              ) : null}
              {u.role === 'host' && u.pgOnly ? (
                <>
                  <Gap h={14} />
                  <GradButton icon="school" label="Open my PGs & hostels" onPress={() => Nav.navigate('mypgs')} />
                  <Txt k="bodySmall" color={Brand.Muted} center style={{ marginTop: 6 }}>PG Hostel owner account — your PGs, rooms, visits and students register</Txt>
                </>
              ) : ['host', 'resort', 'pethost', 'referral', 'admin'].includes(u.role) ? (
                <>
                  <Gap h={14} />
                  <GradButton icon="dashboard" label={u.role === 'referral' ? 'Open my Agent portal' : u.role === 'admin' ? 'Open admin dashboard' : 'Open my hosting'} onPress={() => Nav.navigate('hosting')} />
                </>
              ) : null}
            </>
          )}
        </View>
      </View>
      <View style={{ paddingHorizontal: 16 }}>
        {/* switch the whole app: homestays & resorts ⇄ PG & Hostels */}
        <Press onPress={() => goMode(pgMode ? 'travel' : 'pg')} accessibilityRole="button" style={{ marginTop: 16, borderRadius: 20, overflow: 'hidden' }}>
          <LinearGradient colors={(pgMode ? ['#9E0F26', '#C8102E', '#E12435'] : PG_GRAD) as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.row, { gap: 12, padding: 14 }]}>
            <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)', alignItems: 'center', justifyContent: 'center' }}><Icon name="swap-horiz" size={24} color="#fff" /></View>
            <View style={{ flex: 1 }}>
              <Txt k="titleSmall" bold color="#fff">{pgMode ? 'Switch to Homestays & Resorts' : 'Switch to PG & Hostels'}</Txt>
              <Txt k="labelSmall" color="rgba(255,255,255,0.88)">{pgMode ? 'Holiday stays, resorts, pet stays and places' : 'For students · PGs near college, visits and My PG'}</Txt>
            </View>
            <Icon name="chevron-right" size={22} color="#fff" />
          </LinearGradient>
        </Press>
        {pgMode ? (
          <Section title="PG & Hostels">
            <Item icon="night-shelter" text="My PG" sub="The PG you live in, and services and online orders near it" onPress={() => Nav.navigate('mypg')} />
            <Line />
            <Item icon="event" text="My PG visits" sub="Visits you booked, and the address once confirmed" onPress={() => Nav.navigate('pgvisits')} />
            <Line />
            {u && ['host', 'admin'].includes(u.role) ? <Item icon="school" text={u.role === 'admin' ? 'Student PGs' : 'My PGs & hostels'} sub="Add and edit, beds free, visit and link requests" onPress={() => Nav.navigate('mypgs')} />
              : <Item icon="add-business" text="List your PG or hostel" sub="Free to list · students book visits" onPress={() => Nav.navigate(u ? 'listingform/pg' : 'login')} />}
          </Section>
        ) : null}
        {!u ? null : (
          <Section title="Your account">
            <Item icon="notifications-none" text={unread > 0 ? `Notifications (${unread} new)` : 'Notifications'} sub="Booking updates, check-in and Pet Stay Diary" onPress={() => Nav.navigate('notifications')} />
            <Line />
            <Item icon="chat-bubble-outline" text="Messages" sub="Your chats with hosts" onPress={() => Nav.navigate('messages')} />
            <Line />
            {str(obj(session?.raw, 'links'), 'cohost') ? <><Item icon="handshake" text="Co-hosting" sub="Help run the stays of the hosts who invited you" onPress={() => Nav.openSite('/cohost', 'Co-hosting')} /><Line /></> : null}
            <Item icon="room-service" text="Find services" sub="Cabs, guides, restaurants and more — search or near you" onPress={() => Nav.navigate('services')} />
            <Line />
            <Item icon="person-outline" text="Profile and password" onPress={() => Nav.navigate('profile')} />
            <Line />
            {u.role === 'admin' ? <><Item icon="storefront" text="Services" sub="Every service — find by place or category, add and edit" onPress={() => Nav.navigate('myservices')} /><Line /></> : null}
            {pgMode ? null : <><Item icon="night-shelter" text="My PG" sub="The PG you live in, and services and online orders near it" onPress={() => Nav.navigate('mypg')} /><Line /></>}
            {['host', 'admin'].includes(u.role) && !pgMode && u.showPg && !u.pgOnly ? <><Item icon="school" text={u.role === 'admin' ? 'Student PGs' : 'My PGs & hostels'} sub="Student PGs: add and edit, beds free, visit requests" onPress={() => Nav.navigate('mypgs')} /><Line /></> : null}
            {['host', 'resort', 'provider'].includes(u.role) && !u.pgOnly ? <><Item icon="storefront" text="My services" sub="Cabs, guides, restaurants… — visitors and group trips that saved them" onPress={() => Nav.navigate('myservices')} /><Line /></> : null}
            {['host', 'resort', 'admin'].includes(u.role) && !u.pgOnly ? <><Item icon="local-offer" text="Coupon codes" sub={u.role === 'admin' ? 'Make TripArro codes or codes for a host' : 'Make offer codes and share them with guests'} onPress={() => Nav.navigate('coupons')} /><Line /></> : null}
            {['host', 'resort', 'provider'].includes(u.role) && !u.pgOnly ? <><Item icon="star-rate" text="Google reviews" sub="Link your Google Business — guests see your Google rating and reviews" onPress={() => Nav.navigate('googlereviews')} /><Line /></> : null}
            <Item icon="notifications-active" text="Notification settings" sub={u.role === 'guest' ? 'Choose what reaches your phone' : 'Guests arriving today / tomorrow, messages, bookings'} onPress={() => Nav.navigate('notifyprefs')} />
            {u.role === 'guest' ? <><Line /><Item icon="account-balance-wallet" text="My wallet" sub={u.wallet !== null ? `Balance ${money(u.wallet)} — use it on your next booking` : 'Rewards for your bookings'} onPress={() => Nav.navigate('wallet')} /></> : null}
            <Line />
            <Item icon="pets" text="My pets" sub="Care notes the host sees when you book" onPress={() => Nav.navigate('mypets')} />
            <Line />
            <Item icon="favorite-border" text="Saved pet hosts" onPress={() => Nav.navigate('saved')} />
          </Section>
        )}
        <Section title="More from TripArro">
          {pgMode ? null : <><Item icon="ev-station" text="EV charging" sub="Charging stations on your route and near your stay" onPress={() => Nav.navigate('chargers')} /><Line /></>}
          <Item icon="groups" text="Group trips" sub="Plan one trip with family and friends, split the costs" onPress={() => Nav.navigate('groups')} />
          {pgMode ? null : <><Line /><Item icon="auto-awesome" text="TripArro AI" sub="Plan a trip, day by day" onPress={() => Nav.navigate('ai')} /></>}
        </Section>
        <Section title="Host with TripArro">
          <Item icon="home" text="List your property" sub="A homestay, villa or resort — free to join" onPress={() => Nav.navigate('become-host')} />
          <Line />
          <Item icon="pets" text="Become a pet host" sub="Board pets and earn from home" onPress={() => Nav.navigate('become-pet-host')} />
          <Line />
          <Item icon="menu-book" text="Pet services user manual" sub="PDF" onPress={() => Nav.openPdf('assets/manuals/pet-boarding-manual.pdf', 'Pet services user manual')} />
        </Section>
        <Section title="Help and settings">
          {s?.supportPhone ? <><Item icon="call" text="Call customer care" sub={s.supportHours || s.supportPhone} onPress={() => dial(s.supportPhone!)} /><Line /></> : null}
          {s?.supportWhatsapp ? <><Item icon="support-agent" text="WhatsApp us" onPress={() => Linking.openURL('https://wa.me/' + s.supportWhatsapp).catch(() => {})} /><Line /></> : null}
          {s?.supportEmail ? <><Item icon="mail-outline" text="Email us" sub={s.supportEmail} onPress={() => Linking.openURL('mailto:' + s.supportEmail).catch(() => {})} /><Line /></> : null}
          {fxList().length > 1 ? <><Item icon="currency-exchange" lead={<CurrencyFlag />} text="Currency" sub={cur ? `${cur.code} · ${cur.name} — prices are shown in it` : 'Show prices in your currency'} onPress={() => setCurOpen(true)} /><Line /></> : null}
          <SaverItem /><Line />
          <Item icon="policy" text="Privacy policy" onPress={() => Nav.navigate('page/privacy')} />
          <Line />
          <Item icon="badge" text="Cancellation policy" onPress={() => Nav.navigate('page/cancellation')} />
          {u ? (
            <>
              <Line />
              <Item icon="delete-outline" text="Delete my account" danger onPress={() => Nav.navigate('delete-account')} />
              <Line />
              <Item icon="logout" text="Sign out" danger onPress={async () => { await Api.logout(); await Notifier.reset(); }} />
            </>
          ) : null}
        </Section>
        <Txt k="bodySmall" color={Brand.Muted} center style={{ padding: 16 }}>TripArro for {Platform.OS === 'ios' ? 'iPhone' : 'Android'} · version {Constants.expoConfig?.version}</Txt>
      </View>
      <CurrencySheet open={curOpen} onClose={() => setCurOpen(false)} />
    </ScrollView>
  );
}
