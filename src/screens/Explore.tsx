// Explore: find homestays, villas and resorts (search, dates, guests), with favourites and places on the home view.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, FlatList, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Api, errorText } from '../core/api';
import { useAppState, useLoader, useSession } from '../core/state';
import { J, bool, int, obj, objs, str, text } from '../core/json';
import { Brand, Fonts, SunBtn, CrimsonGrad } from '../theme';
import { money, Appear, DAYS, EmptyBox, ErrorBox, HeadButton, Icon, Loading, OffBar, MONTHS, OutlineButton, LivePhoto, Photo, Press, SectionTitle, Txt, st, TopBar, parseIso, shortDate, LIST_PERF, GlassBlur } from '../ui/kit';
import * as Haptics from 'expo-haptics';
import { CurrencyButton } from '../ui/currency';
import { HolidayGreeting, HolidayLayer, HolidayStrip, HolidayTint, useHoliday } from '../ui/holiday';
import { TicketDates, TicketGuests, TicketRows } from '../ui/searchcard';
import { GridPropertyCard, GridRow, PlaceCard, SkeletonGrid, StayListCard, WalletChip, chunk, openProperty } from '../ui/cards';
import { Nav } from '../nav';
import { DOCK_SPACE } from '../ui/dock';
import { Frost } from '../ui/glass';
import { ServiceCard } from './Service';
import { useSaver } from '../core/power';
import { copyText } from '../ui/sheets';
import { current, lastFix } from '../core/location';
import { PgHomeRow } from './Pg';
import { ModeSwitch, PgModeHome } from './PgMode';

type Row = { key: string; render: () => React.ReactElement };

/** Home: homestays & resorts, or PG & Hostels in PG mode (src/core/mode.ts). */
export default function ExploreScreen() {
  const mode = useAppState('mode');
  return mode === 'pg' ? <PgModeHome /> : <TravelHome />;
}

function TravelHome() {
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('all');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [adults, setAdults] = useState(2);
  const [more, setMore] = useState(false);   // the dates and guests panel under the search capsule
  const [searched, setSearched] = useState(false);
  const [results, setResults] = useState<J[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // the home rows; Guest favourites near the person when the phone already allows location (no prompt here)
  const home = useLoader(async () => {
    let pos: { lat: number; lng: number } | null = lastFix;
    if (!pos) { try { const r = await current(4000, false); if (r.kind === 'found') pos = r; } catch {} }
    return Api.get('home', pos ? { lat: pos.lat.toFixed(3), lng: pos.lng.toFixed(3) } : undefined);
  });
  // Places to visit near the guest: their position when location is already allowed (never asks here), else the home town
  const sights = useLoader(async () => {
    let at: { lat: number; lng: number } | null = lastFix;
    if (!at) { try { const r = await current(4000, false); if (r.kind === 'found') at = r; } catch {} }
    return Api.get('explore', { limit: 12, ...(at ? { near: `${at.lat.toFixed(4)},${at.lng.toFixed(4)}` } : {}) });
  });
  const svc = useLoader(() => Api.get('experiences', {}));   // popular services (real listings)
  // "Stays & resorts" below the Student PG banner: every stay and resort, shuffled (a new order each visit), 30 at a time;
  // the next 30 load when the list nears its end
  const mixSeed = useRef(1 + Math.floor(Math.random() * 2000000000));
  const [mix, setMix] = useState<J[]>([]);
  const [mixNext, setMixNext] = useState<number | null>(0);
  const mixBusy = useRef(false);
  const loadMix = async () => {
    if (mixBusy.current || mixNext === null) return;
    mixBusy.current = true;
    try {
      const r = await Api.get('home/listings', { seed: mixSeed.current, offset: mixNext });
      const add = objs(r, 'items');
      setMix((m) => { const seen = new Set(m.map((x) => `${text(x, 'kind')}-${int(x, 'id')}`)); return [...m, ...add.filter((x) => !seen.has(`${text(x, 'kind')}-${int(x, 'id')}`))]; });
      setMixNext(typeof (r as any)?.next_offset === 'number' ? (r as any).next_offset : null);
    } catch { /* try again on the next scroll */ } finally { mixBusy.current = false; }
  };
  useEffect(() => { loadMix(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const list = useRef<FlatList<Row>>(null);
  const session = useSession();
  const holiday = useHoliday();   // festive look around Indian holidays (from the website)
  const unread = useAppState('unread');
  const first = session?.user?.name?.split(' ')[0];
  const hourlyOn = !!obj(session?.raw, 'features')?.hourly;   // hourly booking is on (Admin → Settings)
  // "Where to next?": suggestions while typing — places, and stays / resorts by name
  const [typing, setTyping] = useState(false);
  const [sugg, setSugg] = useState<{ places: J[]; listings: J[] }>({ places: [], listings: [] });
  useEffect(() => {
    if (!typing) return;
    const term = q.trim();
    let live = true;
    const t = setTimeout(async () => {
      try { const r = await Api.get('destinations', { q: term }); if (live) setSugg({ places: objs(r, 'items').slice(0, 6), listings: term.length >= 2 ? objs(r, 'listings').slice(0, 5) : [] }); } catch { /* suggestions are optional */ }
    }, term ? 220 : 0);
    return () => { live = false; clearTimeout(t); };
  }, [q, typing]);
  const pickPlace = (name: string) => { setQ(name); setTyping(false); search(1, kind, name); };

  const search = async (p = 1, k = kind, query = q) => {
    setSearched(true); setLoading(true); setError(null);
    try {
      const r = await Api.get('properties', { q: query.trim(), kind: k === 'hourly' ? 'stay' : k !== 'all' ? k : null, hourly: k === 'hourly' ? 1 : null, check_in: checkIn || null, check_out: checkOut || null, adults, page: p, per_page: 20 });
      setResults((old) => (p === 1 ? objs(r, 'items') : [...old, ...objs(r, 'items')]));
      setTotal(int(r, 'total')); setPage(int(r, 'page', p)); setPages(int(r, 'pages', 1));
      if (str(r, 'date_error')) setError(str(r, 'date_error'));
    } catch (e) { setError(errorText(e)); }
    setLoading(false);
    if (p === 1) setTimeout(() => { try { list.current?.scrollToOffset({ offset: 0, animated: false }); } catch {} }, 50);
  };

  // the top menu, used in the header and in the glass bar that stays pinned while the page scrolls
  const rowsRef = useRef<Row[]>([]);
  const menu: [string, string, string, string, () => void, boolean?, string?][] = [
            ['cottage', 'Homestays', '#FFEDEE', Brand.Blue, () => { setKind('stay'); search(1, 'stay'); }, kind === 'stay', 'Homestays'],
            ['villa', 'Resorts & Villas', '#EAF3FF', '#0B6BD6', () => { setKind('resort'); search(1, 'resort'); }, kind === 'resort', 'Resorts'],
            ['pets', 'Pet Boarding', '#FFF4E0', '#C26A00', () => Nav.navigate('pets'), false, 'Pet stays'],
            ['place', 'Tourist Places', '#E8F7EF', '#0E8A5F', () => { const i = rowsRef.current.findIndex((r) => r.key === 'spots'); if (i > 0) list.current?.scrollToIndex({ index: i, animated: true }); else Nav.navigate('planner'); }, false, 'Places'],
            ['room-service', 'Local Services', '#F1ECFF', '#6D4AD6', () => Nav.navigate('services'), false, 'Services'],
          ];

  const rows: Row[] = [{ key: 'head', render: () => (
    <View>
      <TopBar extend={235} style={{ paddingLeft: 16, paddingRight: 12, paddingTop: 8, paddingBottom: 14 }}>
        <View style={st.row}>
          <Image source={require('../../assets/logo_white.png')} style={{ height: 30, width: 112 }} contentFit="contain" contentPosition="left" accessibilityLabel="TripArro" />
          <View style={{ flex: 1 }} />
          {!session?.user ? (
            <Press onPress={() => Nav.navigate('signup')} accessibilityRole="button" accessibilityLabel="Register — create a free account"
              style={{ height: 34, borderRadius: 999, backgroundColor: '#fff', paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', marginRight: 6 }}>
              <Txt k="labelLarge" bold color={Brand.Ink}>Register</Txt>
            </Press>
          ) : null}
          <CurrencyButton />
          <WalletChip />
          <View>
            <HeadButton icon="notifications-none" label="Notifications" onPress={() => Nav.navigate(session?.user ? 'notifications' : 'login')} />
            {unread > 0 ? <View pointerEvents="none" style={{ position: 'absolute', top: 2, right: 2, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: Brand.Sun, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 }}><Txt k="labelSmall" color="#061121" style={{ fontSize: 9 }}>{unread > 9 ? '9+' : unread}</Txt></View> : null}
          </View>
        </View>
        <ModeSwitch />
        <Appear><Txt k="headlineMedium" bold color={Brand.Ink} style={{ marginTop: 14 }}>{first ? `Hi ${first}, where to next?` : 'Where to next?'}</Txt></Appear>
        <View style={[st.row, { gap: 4, marginTop: 2 }]}><Icon name="verified" size={15} color="#166534" /><Txt k="bodySmall" color="#166534">Ground-verified stays · full price before you pay</Txt></View>
        {/* where to: the search capsule in the top bar */}
        <OffBar>
        <View style={[st.row, { marginTop: 12, paddingLeft: 14, paddingRight: 6, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.9)', borderWidth: 1,
          borderColor: 'rgba(203,213,225,0.9)', shadowColor: '#1E3A5F', shadowOpacity: 0.14, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 6 }]}>
          <Icon name="search" size={21} color="#B45309" />
          <TextInput value={q} onChangeText={(v) => { setQ(v); setTyping(true); }} onFocus={() => setTyping(true)} onBlur={() => setTimeout(() => setTyping(false), 200)}
            placeholder="Ooty, Munnar, Goa or a stay name" placeholderTextColor="#5B6474" returnKeyType="search" onSubmitEditing={() => { setTyping(false); search(); }}
            style={{ flex: 1, marginLeft: 8, fontFamily: Fonts.m, fontSize: 16, color: Brand.Ink, paddingVertical: 10 }} accessibilityLabel="Where to" />
          {q ? <Pressable onPress={() => { setQ(''); setTyping(true); }} hitSlop={8} style={{ paddingHorizontal: 6 }} accessibilityLabel="Clear"><Icon name="close" size={18} color={Brand.Muted} /></Pressable> : null}
          <Press onPress={() => Nav.navigate('ai')} accessibilityLabel="Ask TripArro AI" style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFC21A', alignItems: 'center', justifyContent: 'center',
            shadowColor: '#F0A800', shadowOpacity: 0.5, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 }}>
            <Icon name="auto-awesome" size={19} color="#1A1300" />
          </Press>
        </View>
        </OffBar>
        {/* what TripArro does: five icon tiles under the search bar (EV charging, Group trips and TripArro AI are in Account) */}
        <OffBar>
        <View style={[st.row, { marginHorizontal: -10, marginTop: 14, justifyContent: 'space-between' }]}>
          {menu.map((m, i) => <Appear key={m[1]} index={i} style={{ flex: 1, alignItems: 'center' }}><MenuTile m={m} /></Appear>)}
        </View>
        </OffBar>
      </TopBar>
      {holiday ? <HolidayStrip h={holiday} /> : null}
      {/* what TripArro does: one white card of coloured service icons over the top bar (MakeMyTrip style) */}
      {typing && (sugg.places.length || sugg.listings.length) ? (
        <View style={{ paddingHorizontal: 14, marginTop: 4, zIndex: 5 }}>
              {typing && (sugg.places.length || sugg.listings.length) ? (
                <View style={{ borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', paddingVertical: 4, overflow: 'hidden' }}>
                  {!q.trim() ? <Txt k="labelMedium" color={Brand.Muted} style={{ paddingHorizontal: 14, paddingTop: 6 }}>Popular places</Txt> : null}
                  {sugg.places.map((d, i) => (
                    <Pressable key={'p' + i} onPress={() => pickPlace(text(d, 'name'))} style={({ pressed }) => [st.row, { paddingHorizontal: 14, paddingVertical: 10, backgroundColor: pressed ? '#F1F5F9' : 'transparent' }]}>
                      <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' }}><Icon name="place" size={18} color={Brand.Blue} /></View>
                      <View style={{ flex: 1, paddingLeft: 10 }}><Txt k="titleSmall">{text(d, 'name')}</Txt><Txt k="bodySmall" color={Brand.Muted}>{text(d, 'location')}</Txt></View>
                      <Txt k="labelSmall" color={Brand.Muted}>{int(d, 'count')} {int(d, 'count') === 1 ? 'stay' : 'stays'}</Txt>
                    </Pressable>
                  ))}
                  {sugg.listings.map((x, i) => (
                    <Pressable key={'l' + i} onPress={() => { setTyping(false); Nav.navigate(`property/${text(x, 'kind')}/${int(x, 'id')}`); }} style={({ pressed }) => [st.row, { paddingHorizontal: 14, paddingVertical: 10, backgroundColor: pressed ? '#F1F5F9' : 'transparent' }]}>
                      <Photo url={str(x, 'image')} corner={10} style={{ width: 34, height: 34 }} />
                      <View style={{ flex: 1, paddingLeft: 10 }}><Txt k="titleSmall" numberOfLines={1}>{text(x, 'title')}</Txt><Txt k="bodySmall" color={Brand.Muted}>{text(x, 'kind') === 'resort' ? 'Resort' : 'Homestay'}</Txt></View>
                      <Icon name="chevron-right" size={18} color={Brand.Muted} />
                    </Pressable>
                  ))}
                </View>
              ) : null}
        </View>
      ) : null}
      <View>
        {holiday ? <HolidayLayer h={holiday} height={210} /> : null}
        <View style={{ paddingHorizontal: 14, paddingTop: holiday ? 12 : 14 }}>
          {holiday ? <HolidayGreeting h={holiday} /> : null}
          {/* the search card: stay type, where to, big date boxes, guests and the red SEARCH STAYS pill on its edge */}
          <Appear index={2}>
            <View style={[st.glass, { borderRadius: 24, padding: 14, backgroundColor: 'rgba(255,255,255,0.94)' }]}>
              <GlassBlur radius={24} />
              <View style={[st.row, { marginBottom: 10 }]}><Txt k="titleLarge" style={{ flex: 1 }}>Find a stay</Txt><Icon name="verified" size={15} color="#166534" /><Txt k="labelMedium" color="#166534"> No hidden fees</Txt></View>
              <View style={[st.row, { gap: 6, marginBottom: 12 }]}>
                {([['all', 'Overnight', 'bed'], ...(hourlyOn ? [['hourly', 'By the hour', 'schedule']] : []), ['force', 'Tonight', 'bolt']] as [string, string, string][]).map(([k, l, ic]) => {
                  const on = kind === k || (k === 'all' && ['all', 'stay', 'resort'].includes(kind));
                  return (
                    <Press key={k} onPress={() => { if (k === 'force') return Nav.navigate('force'); setKind(k); if (searched) search(1, k); }} accessibilityRole="button" accessibilityState={{ selected: on }}
                      style={[st.row, { flex: 1, justifyContent: 'center', borderRadius: 999, paddingHorizontal: 6, paddingVertical: 8, backgroundColor: on ? '#FFEDEE' : '#FFFFFF', borderWidth: 1, borderColor: on ? Brand.Blue : '#DCE1E8' }]}>
                      <Icon name={ic} size={15} color={on ? Brand.Blue : '#4A5468'} /><Txt k="labelMedium" bold={on} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} color={on ? Brand.Blue : Brand.Ink} style={{ marginLeft: 4, flexShrink: 1 }}>{l}</Txt>
                    </Press>
                  );
                })}
              </View>
              <Press onPress={() => setMore(!more)} accessibilityRole="button" accessibilityLabel="Choose dates and guests" style={[st.row, { borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)', backgroundColor: 'rgba(255,255,255,0.7)' }]}>
                {([['Check-in', checkIn], ['Check-out', checkOut]] as [string, string][]).map(([l, d], i) => {
                  const dt = parseIso(d);
                  return (
                    <View key={l} style={{ flex: 1, paddingHorizontal: 12, paddingVertical: 9, borderLeftWidth: i ? 1 : 0, borderLeftColor: '#E2E6EC' }}>
                      <Txt k="labelSmall" color={Brand.Muted}>{l}</Txt>
                      {dt ? <Txt k="titleSmall" bold numberOfLines={1}>{dt.getDate()} {MONTHS[dt.getMonth()]}, {DAYS[dt.getDay()]}</Txt>
                        : <Txt k="titleSmall" color="#A3ACBA">Add date</Txt>}
                    </View>
                  );
                })}
                <View style={{ paddingHorizontal: 12, paddingVertical: 9, borderLeftWidth: 1, borderLeftColor: '#E2E6EC' }}>
                  <Txt k="labelSmall" color={Brand.Muted}>Guests</Txt>
                  <Txt k="titleSmall" bold>{adults} {adults === 1 ? 'adult' : 'adults'}</Txt>
                </View>
              </Press>
              {more ? (
                <TicketRows>
                  <TicketDates checkIn={checkIn} checkOut={checkOut} onChange={(a2, b2) => { setCheckIn(a2); setCheckOut(b2); }} />
                  <TicketGuests value={adults} onChange={setAdults} min={1} max={30} />
                </TicketRows>
              ) : null}
              <Press onPress={() => { setTyping(false); setMore(false); search(); }} accessibilityRole="button" accessibilityLabel="Search stays" style={{ marginTop: 12, borderRadius: 999, overflow: 'hidden', shadowColor: '#F0A800', shadowOpacity: 0.45, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 5 }}>
                <LinearGradient colors={SunBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.6 }} style={[st.row, { justifyContent: 'center', gap: 8, paddingVertical: 14 }]}>
                  {loading && page === 1 ? <ActivityIndicator color="#1A1300" size="small" /> : <><Icon name="search" size={20} color="#1A1300" /><Txt k="titleMedium" bold color="#1A1300">Search stays</Txt></>}
                </LinearGradient>
              </Press>
            </View>
          </Appear>
        </View>
      </View>
      {/* one auto-sliding banner list: the admin's home page banners first, then hosts' paid ads (marked Ad) and the stays
          and resorts the admin picked, as banner slides (this replaces the old "Featured stays" row) */}
      <OffersRow items={[...objs(home.data, 'offer_banners'), ...objs(home.data, 'ad_strip').map(stayBanner)]} />
    </View>
  ) }];

  if (searched) {
    // the results page: its own top bar (where, dates and guests, Edit), filter chips and the stays as big cards
    rows.length = 0;
    const back = () => { setSearched(false); setResults([]); };
    rows.push({ key: 'count', render: () => (
      <View>
        <TopBar extend={0} style={[st.row, { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 14, gap: 10 }]}>
          <HeadButton icon="arrow-back" label="Back" onPress={back} />
          <View style={{ flex: 1 }}><Press onPress={back} accessibilityLabel="Change search" style={{ borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.14)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)', paddingHorizontal: 12, paddingVertical: 7 }}>
            <Txt k="titleSmall" bold numberOfLines={1}>{q.trim() || (kind === 'resort' ? 'All resorts' : kind === 'stay' ? 'All homestays' : 'All stays')}</Txt>
            <Txt k="bodySmall" color={Brand.Muted} numberOfLines={1}>{checkIn && checkOut ? `${shortDate(checkIn)} – ${shortDate(checkOut)}` : 'Any dates'} · {adults} {adults === 1 ? 'Adult' : 'Adults'}</Txt>
          </Press></View>
          <Pressable onPress={back} hitSlop={8} accessibilityRole="button"><Txt k="labelLarge" bold color={Brand.Sun}>Edit</Txt></Pressable>
        </TopBar>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 12, gap: 8 }}>
          {([['all', 'All stays', 'apps'], ['stay', 'Homestays', 'cottage'], ['resort', 'Resorts & villas', 'villa'], ...(hourlyOn ? [['hourly', 'By the hour', 'schedule'] as [string, string, string]] : [])] as [string, string, string][]).map(([k, l, ic]) => {
            const on = kind === k;
            return (
              <Press key={k} onPress={() => { setKind(k); search(1, k); }} accessibilityRole="button" accessibilityState={{ selected: on }}
                style={[st.row, { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: on ? '#FFEDEE' : '#FFFFFF', borderWidth: 1, borderColor: on ? Brand.Blue : '#DCE1E8' }]}>
                <Icon name={ic} size={15} color={on ? Brand.Blue : '#4A5468'} /><Txt k="labelMedium" bold={on} color={on ? Brand.Blue : Brand.Ink} style={{ marginLeft: 5 }}>{l}</Txt>
              </Press>
            );
          })}
        </ScrollView>
        <View style={[st.row, { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10 }]}>
          <Txt color={Brand.Muted} style={{ flex: 1 }}>{loading && !results.length ? 'Searching…' : <><Txt bold>{total} {total === 1 ? 'stay' : 'stays'}</Txt>{q.trim() ? ` in ${q.trim()}` : ''} · prices include the service fee</>}</Txt>
        </View>
        {error ? <ErrorBox message={error} /> : null}
        {!loading && !results.length && !error ? <EmptyBox title="No places found" text="Try another place, other dates or fewer guests." icon="travel-explore" /> : null}
        {loading && !results.length ? <SkeletonGrid /> : null}
      </View>
    ) });
    results.forEach((p, i) => rows.push({ key: 'r' + text(p, 'kind') + int(p, 'id'), render: () => <StayListCard p={p} index={i % 6} /> }));
    if (page < pages) rows.push({ key: 'more', render: () => <View style={{ padding: 16 }}><OutlineButton text={loading ? 'Loading…' : 'Show more'} onPress={() => search(page + 1)} /></View> });
  } else {
    const h = home.data;
    if (home.loading && !h) rows.push({ key: 'load', render: () => <Loading /> });
    if (home.error) rows.push({ key: 'err', render: () => <ErrorBox message={home.error === 'Not found.' ? `We can't reach TripArro right now (${Api.base.replace('https://', '')}). Check your internet connection and try again.` : home.error!} onRetry={home.reload} /> });
    if (h) {
      const places = objs(h, 'destinations');
      if (places.length) rows.push({ key: 'dest', render: () => (
        <View>
          <SectionTitle text="Top destinations" sub="Ground-verified stays in each place" style={{ paddingHorizontal: 16, paddingTop: 32 }} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 12 }}>
            {places.map((d, i) => (
              <Appear key={i} index={i}>
                <Press card onPress={() => { setQ(text(d, 'name')); search(1, kind, text(d, 'name')); }} accessibilityLabel={`${text(d, 'name')}, ${int(d, 'count')} stays`}
                  style={{ width: 158, height: 200, borderRadius: 22, overflow: 'hidden', backgroundColor: '#1E293B', shadowColor: '#1E3A5F', shadowOpacity: 0.22, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 5 }}>
                  <LivePhoto url={str(d, 'image')} corner={0} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
                  <LinearGradient colors={['rgba(15,23,42,0)', 'rgba(15,23,42,0.70)', 'rgba(15,23,42,0.95)']} locations={[0.35, 0.68, 1]} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
                  <View style={{ position: 'absolute', left: 12, right: 12, bottom: 12 }}>
                    <Txt k="titleLarge" bold color="#FFFFFF" numberOfLines={1} style={{ textShadowColor: 'rgba(0,0,0,0.45)', textShadowRadius: 6 }}>{text(d, 'name')}</Txt>
                    <Txt k="labelMedium" bold color="#6EE7B7">{int(d, 'count')} verified {int(d, 'count') === 1 ? 'stay' : 'stays'}</Txt>
                  </View>
                </Press>
              </Appear>
            ))}
          </ScrollView>
        </View>
      ) });
      if (objs(svc.data, 'items').length) rows.push({ key: 'svc', render: () => (
        <View>
          <SectionTitle text="Popular services" sub="Restaurants, chefs, guides and cabs near your stay" action="See all" onAction={() => Nav.navigate('services')} style={{ paddingHorizontal: 16, paddingTop: 32 }} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 12 }}>
            {objs(svc.data, 'items').slice(0, 8).map((x, i) => <Appear key={int(x, 'id')} index={i}><ServiceCard s={x} width={230} /></Appear>)}
          </ScrollView>
        </View>
      ) });
      const spots = objs(sights.data, 'places');
      if (spots.length) rows.push({ key: 'spots', render: () => (
        <View>
          <SectionTitle text={bool(sights.data, 'near_you') ? 'Places to visit near you' : `Places to visit${str(obj(sights.data, 'destination'), 'name') ? ' in ' + str(obj(sights.data, 'destination'), 'name') : ''}`}
            sub="Open a place for its weather and best time to go" action="See all" onAction={() => Nav.navigate('placesall')} style={{ paddingHorizontal: 16, paddingTop: 32 }} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 12 }}>
            {spots.map((pl, i) => <Appear key={i} index={i}><PlaceCard p={pl} style={{ width: 220 }} onPress={() => Nav.navigate(`place/${int(pl, 'id')}`)} /></Appear>)}
          </ScrollView>
        </View>
      ) });
      const fav = objs(h, 'favourites');
      if (fav.length) {
        rows.push({ key: 'favT', render: () => <SectionTitle text="Guest favourites" sub="Loved by guests, rated highly" style={{ paddingHorizontal: 16, paddingTop: 32 }} /> });
        rows.push({ key: 'favR', render: () => <FavSlider items={fav} /> });
      }
      // Sponsored (paid ads) before the Student PG banner, so the endless list below never pushes them out of reach
      const sp = objs(h, 'sponsored');
      if (sp.length) {
        rows.push({ key: 'spT', render: () => <SectionTitle text="Sponsored" sub="Ads — paid placements, marked Ad" style={{ paddingHorizontal: 16, paddingTop: 32 }} /> });
        chunk(sp).forEach((row, i) => rows.push({ key: 's' + i, render: () => <GridRow row={row} index={i} /> }));
      }
      // Student PG & Hostels: one banner (opens the PG search). Nothing when no PGs are listed.
      rows.push({ key: 'pg', render: () => <PgHomeRow lat={lastFix ? Math.round(lastFix.lat * 1000) / 1000 : null} lng={lastFix ? Math.round(lastFix.lng * 1000) / 1000 : null} /> });
      // below it: all stays and resorts, shuffled, 30 at a time (more load as the list nears its end)
      if (mix.length) {
        rows.push({ key: 'mixT', render: () => <SectionTitle text="Stays & resorts" sub="A fresh mix every visit — scroll for more" style={{ paddingHorizontal: 16, paddingTop: 32 }} /> });
        chunk(mix).forEach((row, i) => rows.push({ key: 'm' + i + '-' + int(row[0], 'id'), render: () => <GridRow row={row} index={i % 6} /> }));
        if (mixNext !== null) rows.push({ key: 'mixMore', render: () => <View style={{ paddingVertical: 18 }}><ActivityIndicator color="#C8102E" /></View> });
      }
    }
  }

  rowsRef.current = rows;
  return (
    <FlatList {...LIST_PERF} ref={list} data={rows} keyExtractor={(r) => r.key} renderItem={({ item }) => item.render()} contentContainerStyle={{ paddingBottom: DOCK_SPACE + 28 }}
      onEndReached={() => { if (!searched) loadMix(); }} onEndReachedThreshold={0.8}
      keyboardShouldPersistTaps="handled" onScrollToIndexFailed={() => {}} />
  );
}

/**
 * One item of the menu under the search bar: a colourful icon tile with a short name under it.
 * Tap effect: the tile sinks, lights up and the phone gives a soft tick. The filter in use (Homestays, Resorts)
 * keeps a gold ring and a gold dot.
 */
function MenuTile({ m }: { m: [string, string, string, string, () => void, boolean?, string?] }) {
  const [ic, l, bg, c, go, on, short] = m;
  const p = useRef(new Animated.Value(0)).current;
  const to = (v: number) => Animated.spring(p, { toValue: v, useNativeDriver: true, speed: v ? 40 : 20, bounciness: v ? 0 : 10 }).start();
  return (
    <Pressable onPress={() => { Haptics.selectionAsync().catch(() => {}); go(); }} onPressIn={() => to(1)} onPressOut={() => to(0)}
      accessibilityRole="button" accessibilityLabel={l} accessibilityState={{ selected: !!on }} style={{ width: '100%', alignItems: 'center' }}>
      <Animated.View style={{ width: 54, height: 54, borderRadius: 18, padding: on ? 2 : 0, backgroundColor: on ? '#FFD666' : 'transparent',
        transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [1, 0.88] }) }, { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [0, 2] }) }],
        shadowColor: '#5A0714', shadowOpacity: 0.35, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 5 }}>
        <View style={{ flex: 1, borderRadius: on ? 16 : 18, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)' }}>
          {/* glossy top half, like light on a glass tile */}
          <LinearGradient pointerEvents="none" colors={['rgba(255,255,255,0.85)', 'rgba(255,255,255,0)']} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: '55%' }} />
          <Icon name={ic} size={26} color={c} />
          {/* the tap: the tile lights up while pressed */}
          <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#FFFFFF', opacity: p.interpolate({ inputRange: [0, 1], outputRange: [0, 0.45] }) }} />
        </View>
      </Animated.View>
      <Txt k="labelSmall" bold color="#fff" numberOfLines={1} style={{ marginTop: 6, fontSize: 12, textShadowColor: 'rgba(60,0,10,0.35)', textShadowRadius: 4 }}>{short || l}</Txt>
      <View style={{ width: 5, height: 5, borderRadius: 3, marginTop: 3, backgroundColor: on ? '#FFD666' : 'transparent' }} />
    </Pressable>
  );
}

/**
 * Guest favourites on the home page: 5 small cards, picked at random from the favourites each time the list loads
 * (a new mix every visit), sliding along by themselves every 3 s; touching the row pauses it. Not in battery saver.
 */
const FAV_W = 156, FAV_GAP = 10;
function FavSlider({ items }: { items: J[] }) {
  const pick = useMemo(() => {
    const a = items.filter((p) => str(p, 'image')).slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a.slice(0, 5);
  }, [items]);
  const ref = useRef<any>(null);
  const at = useRef(0);
  const touching = useRef(false);
  const saver = useSaver();
  useEffect(() => {
    if (pick.length < 2 || saver) return;
    const t = setInterval(() => {
      if (touching.current) return;
      at.current = (at.current + 1) % pick.length;
      ref.current?.scrollTo({ x: at.current * (FAV_W + FAV_GAP), animated: true });
    }, 3000);
    return () => clearInterval(t);
  }, [pick.length, saver]);
  if (!pick.length) return null;
  return (
    <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={FAV_W + FAV_GAP} snapToAlignment="start"
      contentContainerStyle={{ paddingHorizontal: 16, gap: FAV_GAP, paddingBottom: 12, paddingTop: 4 }}
      onScrollBeginDrag={() => { touching.current = true; }}
      onMomentumScrollEnd={(e) => { touching.current = false; at.current = Math.max(0, Math.min(pick.length - 1, Math.round(e.nativeEvent.contentOffset.x / (FAV_W + FAV_GAP)))); }}>
      {pick.map((p) => {
        const price = (obj(p, 'price') || {}) as any;
        const n = price.offer_nightly ?? price.nightly;
        const r = typeof (p as any).rating === 'number' ? (p as any).rating as number : null;
        return (
          <Press key={`${text(p, 'kind', 'stay')}-${int(p, 'id')}`} card onPress={() => openProperty(p)} scaleTo={0.97} accessibilityLabel={text(p, 'title')}
            style={{ width: FAV_W, borderRadius: 18, backgroundColor: '#FFFFFF', overflow: 'hidden', borderWidth: 1, borderColor: Brand.Line,
              shadowColor: '#1E3A5F', shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 3 }}>
            <View style={{ height: 112 }}>
              <Photo url={str(p, 'image')} corner={0} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
              {r ? <View style={[st.row, { position: 'absolute', left: 8, top: 8, gap: 2, backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2 }]}>
                <Icon name="star" size={12} color="#F5B700" /><Txt k="labelSmall" bold color="#0B1C30">{r.toFixed(1)}</Txt></View> : null}
            </View>
            <View style={{ padding: 9, gap: 1 }}>
              <Txt k="labelLarge" bold numberOfLines={1}>{text(p, 'title')}</Txt>
              <Txt k="labelSmall" color={Brand.Muted} numberOfLines={1}>{str(p, 'area') || str(p, 'location') || ' '}</Txt>
              {typeof n === 'number' ? <Txt k="labelMedium" bold style={{ marginTop: 2 }}>{money(n)}<Txt k="labelSmall" color={Brand.Muted}> /night</Txt></Txt> : null}
            </View>
          </Press>
        );
      })}
    </ScrollView>
  );
}

/** A Featured stay (a host's paid ad, or a stay / resort the admin picked) as a home banner slide. */
function stayBanner(p: J): J {
  const price = (obj(p, 'price') || {}) as any;
  const n = price.offer_nightly ?? price.nightly;
  const paid = str(p, 'ad') === 'paid';
  return { id: `${text(p, 'kind', 'stay')}-${int(p, 'id')}`, image: str(p, 'image'), title: text(p, 'title'),
    text: [str(p, 'place') || str(p, 'location') || '', typeof n === 'number' ? `${price.from ? 'from ' : ''}${money(n)} / night` : ''].filter(Boolean).join(' · '),
    button: text(p, 'kind') === 'resort' ? 'See the resort' : 'See the stay', kind: text(p, 'kind', 'stay'), listing_id: int(p, 'id'),
    tag: paid ? 'Ad' : (text(p, 'kind') === 'resort' ? 'Resort' : 'Stay'), paid } as unknown as J;
}

/** The big "Stays & villas" tile: real stay photos, shuffled, crossfading with a slow zoom; the text sits over the photo on a dark scrim. */
function StaySlides({ stays, i, onPress }: { stays: J[]; i: number; onPress: () => void }) {
  const list = useMemo(() => {
    const a = stays.slice(0, 8);
    for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; }   // a new order every visit
    return a;
  }, [stays.map((x) => int(x, 'id')).join(',')]);
  const [cur, setCur] = useState(0);
  const fades = useRef<Animated.Value[]>([]).current;
  const zoom = useRef(new Animated.Value(0)).current;
  while (fades.length < list.length) fades.push(new Animated.Value(fades.length === 0 ? 1 : 0));
  const saver = useSaver();   // Battery saver: no automatic sliding
  useEffect(() => {
    if (list.length < 2 || saver) return;
    const t = setInterval(() => setCur((c) => (c + 1) % list.length), 3800);
    return () => clearInterval(t);
  }, [list.length, saver]);
  useEffect(() => {
    fades.forEach((f, k) => Animated.timing(f, { toValue: k === cur ? 1 : 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start());
    zoom.setValue(0);
    Animated.timing(zoom, { toValue: 1, duration: 4500, easing: Easing.linear, useNativeDriver: true }).start();
  }, [cur]);
  const st8 = list[cur];
  if (!list.length) return <Bento big icon="cottage" title="Stays & villas" sub="Full price upfront" tint={Brand.Blue} i={i} onPress={onPress} />;
  return (
    <Appear index={i} style={{ flex: 1 }}>
      <Press onPress={onPress} accessibilityLabel="Stays and villas" style={{ flex: 1, minHeight: 178, borderRadius: 20, overflow: 'hidden', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' }}>
        {list.map((x, k) => (
          <Animated.View key={int(x, 'id') + '-' + k} pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, opacity: fades[k],
            transform: [{ scale: k === cur ? zoom.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] }) : 1.1 }] }}>
            <Image source={{ uri: str(x, 'image')! }} style={{ width: '100%', height: '100%' }} contentFit="cover" cachePolicy="memory-disk" />
          </Animated.View>
        ))}
        <LinearGradient pointerEvents="none" colors={['rgba(6,17,33,0.15)', 'rgba(6,17,33,0)', 'rgba(6,17,33,0.92)']} locations={[0, 0.35, 1]} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
        <View style={{ flex: 1, padding: 12, justifyContent: 'space-between' }}>
          <View style={{ alignSelf: 'flex-start', borderRadius: 999, backgroundColor: Brand.Sun, paddingHorizontal: 9, paddingVertical: 3 }}><Txt k="labelSmall" bold color="#061121">Verified stays</Txt></View>
          <View>
            <Txt k="headlineSmall" color="#fff">Stays & villas</Txt>
            <Txt k="labelSmall" color="#344965" numberOfLines={1} style={{ marginTop: 2 }}>{text(st8, 'title')}{str(st8, 'place') || str(st8, 'location') ? ` · ${str(st8, 'place') || str(st8, 'location')}` : ''}</Txt>
            <View style={[st.row, { gap: 4, marginTop: 7 }]}>
              {list.map((_, k) => <View key={k} style={{ width: k === cur ? 14 : 5, height: 5, borderRadius: 3, backgroundColor: k === cur ? '#E12435' : 'rgba(241,245,249,0.45)' }} />)}
            </View>
          </View>
        </View>
      </Press>
    </Appear>
  );
}

/** A glass bento tile: icon in a tinted bubble, title and a short line; "big" is the tall one on the left. */
function Bento({ icon, title, sub, tint, i, big, onPress }: { icon: string; title: string; sub: string; tint: string; i: number; big?: boolean; onPress: () => void }) {
  return (
    <Appear index={i} style={{ flex: 1 }}>
      <Press onPress={onPress} accessibilityLabel={title} style={{ flex: 1, minHeight: big ? 178 : 84, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', padding: 14, overflow: 'hidden', justifyContent: big ? 'space-between' : 'center' }}>
        <View pointerEvents="none" style={{ position: 'absolute', right: -36, top: -36, width: big ? 150 : 96, height: big ? 150 : 96, borderRadius: 75, backgroundColor: tint, opacity: 0.13 }} />
        <View style={big ? null : st.row}>
          <View style={{ width: big ? 46 : 38, height: big ? 46 : 38, borderRadius: 14, backgroundColor: '#EFF4FF', alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={big ? 24 : 20} color={tint} /></View>
          {big ? null : <View style={{ flex: 1, marginLeft: 10 }}><Txt k="titleSmall" bold numberOfLines={1}>{title}</Txt><Txt k="labelSmall" color={Brand.Muted} numberOfLines={1}>{sub}</Txt></View>}
        </View>
        {big ? <View><Txt k="headlineSmall">{title}</Txt><Txt k="labelMedium" color="#C8102E" style={{ marginTop: 2 }}>{sub}</Txt></View> : null}
      </Press>
    </Appear>
  );
}

/**
 * Home banners as offer cards (the admin's banners from Admin → Home page & menu → Home page banners, then the Featured
 * stays): the picture fills the card, with a small label, the title, "Valid till …" and a coupon chip (tap to copy) or a
 * button over it — white text on a soft shade, or dark text with no shade when the admin picks "Dark text" for a light
 * banner. Several cards in a row; it slides by itself every 5 s (not in battery saver). Same look as the website.
 */
const OFFER_BG = ['#FBE6DA', '#F8DE84', '#FCE7EC', '#F3E3D3', '#E2EEFF', '#E4F5EA'];
function OffersRow({ items }: { items: J[] }) {
  const list = items.filter((b) => str(b, 'image') && str(b, 'title'));
  const [w, setW] = useState(0);
  const [at, setAt] = useState(0);
  const [copied, setCopied] = useState('');
  const ref = useRef<any>(null);
  const touching = useRef(false);
  const saver = useSaver();   // Battery saver: no automatic sliding
  const cw = Math.round(w * 0.84), step = cw + 12;
  useEffect(() => {
    if (list.length < 2 || !w || saver) return;
    const t = setInterval(() => {
      if (touching.current) return;
      setAt((i) => { const n = (i + 1) % list.length; ref.current?.scrollTo({ x: n * step, animated: true }); return n; });
    }, 5000);
    return () => clearInterval(t);
  }, [list.length, w, saver, step]);
  if (!list.length) return null;
  const open = (b: J) => {
    const link = str(b, 'link');
    if (int(b, 'listing_id')) Nav.navigate(`property/${text(b, 'kind', 'stay')}/${int(b, 'listing_id')}`);
    else if (link) Nav.openLink(link.startsWith('/') ? Api.url(link) : link);
  };
  const copy = (code: string) => { copyText(code); Haptics.selectionAsync().catch(() => {}); setCopied(code); setTimeout(() => setCopied(''), 1600); };
  return (
    <View style={{ paddingTop: 32 }} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width) - 32)}>
      {w > 0 ? (
        <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={step} snapToAlignment="start"
          contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
          onScrollBeginDrag={() => { touching.current = true; }}
          onMomentumScrollEnd={(e) => { touching.current = false; setAt(Math.max(0, Math.min(list.length - 1, Math.round(e.nativeEvent.contentOffset.x / step)))); }}>
          {list.map((b, i) => {
            const paid = bool(b, 'paid');
            const bg = paid ? '#FFE8A3' : OFFER_BG[i % OFFER_BG.length];   // shown while the picture loads
            const code = str(b, 'code'); const until = str(b, 'until_label');
            const canGo = !!(str(b, 'link') || int(b, 'listing_id'));
            const dark = str(b, 'ink') === 'dark';   // dark text, no shade (light designed banners)
            const ink = dark ? '#1F1A17' : '#FFFFFF', soft = dark ? '#4A3F37' : 'rgba(255,255,255,0.9)';
            return (
              <Press key={text(b, 'id') || String(i)} onPress={() => open(b)} accessibilityLabel={text(b, 'title')} scaleTo={0.98}
                style={{ width: cw, height: 186, borderRadius: 22, overflow: 'hidden', backgroundColor: bg }}>
                {/* the picture fills the card; a soft shade from the left keeps white text readable */}
                <Photo url={str(b, 'image')} corner={0} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
                {!dark ? <LinearGradient pointerEvents="none" colors={['rgba(10,14,28,0.78)', 'rgba(10,14,28,0.45)', 'rgba(10,14,28,0.05)']} locations={[0, 0.5, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} /> : null}
                <View style={{ flex: 1, padding: 15, alignItems: 'flex-start' }}>
                  {str(b, 'tag') ? (
                    <View style={{ backgroundColor: paid ? '#F5B700' : dark ? 'rgba(55,44,34,0.82)' : 'rgba(255,255,255,0.2)', borderWidth: dark || paid ? 0 : 1, borderColor: 'rgba(255,255,255,0.35)', borderRadius: 8, paddingHorizontal: 9, paddingVertical: 3, marginBottom: 8 }}>
                      <Txt k="labelSmall" bold color={paid ? '#3B2600' : '#FFFFFF'}>{paid ? '📣 ' : ''}{text(b, 'tag')}</Txt>
                    </View>
                  ) : null}
                  <Txt k="titleMedium" bold color={ink} numberOfLines={2} style={{ maxWidth: '72%', fontSize: 16, lineHeight: 21, textShadowColor: dark ? 'transparent' : 'rgba(0,0,0,0.35)', textShadowRadius: dark ? 0 : 6 }}>{text(b, 'title')}</Txt>
                  {until ? <Txt k="labelMedium" color={soft} style={{ marginTop: 6 }}>{until}</Txt>
                    : str(b, 'text') ? <Txt k="labelMedium" color={soft} numberOfLines={2} style={{ marginTop: 4, maxWidth: '66%' }}>{text(b, 'text')}</Txt> : null}
                  <View style={{ marginTop: 'auto' }}>
                    {code ? (
                      <Press onPress={() => copy(code)} accessibilityRole="button" accessibilityLabel={`Copy the code ${code}`}
                        style={[st.row, { gap: 7, backgroundColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 2 }]}>
                        <Icon name="local-offer" size={17} color="#1F1A17" />
                        <Txt k="labelLarge" bold color="#1F1A17">{code}</Txt>
                        {copied === code ? <Txt k="labelSmall" bold color="#166534">Copied</Txt> : null}
                      </Press>
                    ) : str(b, 'button') && canGo ? (
                      <View style={[st.row, { gap: 2, backgroundColor: '#C81E2B', borderRadius: 999, paddingLeft: 13, paddingRight: 9, paddingVertical: 7 }]}>
                        <Txt k="labelLarge" bold color="#FFFFFF">{text(b, 'button')}</Txt><Icon name="chevron-right" size={18} color="#FFFFFF" />
                      </View>
                    ) : null}
                  </View>
                </View>
              </Press>
            );
          })}
        </ScrollView>
      ) : <View style={{ height: 186 }} />}
      {list.length > 1 ? (
        <View style={[st.row, { justifyContent: 'center', gap: 6, marginTop: 10 }]}>
          {list.map((b, i) => <View key={i} style={{ width: i === at ? 20 : 7, height: 7, borderRadius: 4, backgroundColor: i === at ? '#C81E2B' : 'rgba(71,85,105,0.3)' }} />)}
        </View>
      ) : null}
    </View>
  );
}
