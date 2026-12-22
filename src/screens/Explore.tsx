// Explore: find homestays, villas and resorts (search, dates, guests), with favourites and places on the home view.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, FlatList, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Api, errorText } from '../core/api';
import { useAppState, useLoader, useSession } from '../core/state';
import { J, int, obj, objs, str, text } from '../core/json';
import { Brand, Fonts, SunBtn, CrimsonGrad } from '../theme';
import { money, Appear, DAYS, EmptyBox, ErrorBox, HeadButton, Icon, Loading, OffBar, MONTHS, OutlineButton, LivePhoto, Photo, Press, SectionTitle, Txt, st, TopBar, parseIso, shortDate, LIST_PERF, GlassBlur, BlurTargetView, OnBar } from '../ui/kit';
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
import { current, lastFix } from '../core/location';
import { PgHomeRow } from './Pg';

type Row = { key: string; render: () => React.ReactElement };

export default function ExploreScreen() {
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
  const sights = useLoader(() => Api.get('explore', { limit: 10 }));
  const svc = useLoader(() => Api.get('experiences', {}));   // popular services (real listings)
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
            ['place', 'Tourist Places', '#E8F7EF', '#0E8A5F', () => { const i = rowsRef.current.findIndex((r) => r.key === 'spots'); if (i > 0) list.current?.scrollToIndex({ index: i, animated: true, viewOffset: barH }); else Nav.navigate('planner'); }, false, 'Places'],
            ['room-service', 'Local Services', '#F1ECFF', '#6D4AD6', () => Nav.navigate('services'), false, 'Services'],
            ['ev-station', 'EV Charging', '#E6F8F6', '#0B8A7E', () => Nav.navigate('chargers'), false, 'EV charge'],
            ['groups', 'Group Trips', '#FFEEF5', '#C2185B', () => Nav.navigate('groups'), false, 'Group trips'],
            ['auto-awesome', 'TripArro AI', '#EEF1F6', '#334155', () => Nav.navigate('ai'), false, 'AI planner'],
          ];
  const [barH, setBarH] = useState(112);
  const target = useRef<any>(null);   // what scrolls behind the glass bar (Android blurs this view)
  const scrolled = useRef(new Animated.Value(0)).current;

  const rows: Row[] = [{ key: 'head', render: () => (
    <View>
      <TopBar extend={235} style={{ paddingLeft: 16, paddingRight: 12, paddingTop: barH + 4, paddingBottom: 14 }}>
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
      <OffersRow items={objs(home.data, 'offer_banners')} />
      {/* advertisement pictures: hosts' paid ads first (highlighted), then the stays and resorts the admin picked */}
      <AdStrip items={objs(home.data, 'ad_strip')} />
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
          <SectionTitle text="Top destinations" sub="Ground-verified stays in each place" style={{ paddingHorizontal: 16, paddingTop: 22 }} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 8 }}>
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
          <SectionTitle text="Popular services" sub="Restaurants, chefs, guides and cabs near your stay" action="See all" onAction={() => Nav.navigate('services')} style={{ paddingHorizontal: 16, paddingTop: 22 }} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 8 }}>
            {objs(svc.data, 'items').slice(0, 8).map((x, i) => <Appear key={int(x, 'id')} index={i}><ServiceCard s={x} width={230} /></Appear>)}
          </ScrollView>
        </View>
      ) });
      const spots = objs(sights.data, 'places');
      if (spots.length) rows.push({ key: 'spots', render: () => (
        <View>
          <SectionTitle text="Places to visit" sub="With today's weather and the best time to go" style={{ paddingHorizontal: 16, paddingTop: 22 }} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 8 }}>
            {spots.map((pl, i) => <Appear key={i} index={i}><PlaceCard p={pl} style={{ width: 220 }} onPress={() => Nav.navigate(`place/${int(pl, 'id')}`)} /></Appear>)}
          </ScrollView>
        </View>
      ) });
      const fav = objs(h, 'favourites');
      if (fav.length) {
        rows.push({ key: 'favT', render: () => <SectionTitle text="Guest favourites" sub="Loved by guests, rated highly" style={{ paddingHorizontal: 16, paddingTop: 22 }} /> });
        rows.push({ key: 'favR', render: () => (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 6 }}>
            {fav.map((p, i) => <View key={i} style={{ width: 230 }}><GridPropertyCard p={p} index={i} onPress={() => openProperty(p)} /></View>)}
          </ScrollView>
        ) });
      }
      // Student PG & Hostels: one banner below Guest favourites (opens the PG search). Nothing when no PGs are listed.
      rows.push({ key: 'pg', render: () => <PgHomeRow lat={lastFix ? Math.round(lastFix.lat * 1000) / 1000 : null} lng={lastFix ? Math.round(lastFix.lng * 1000) / 1000 : null} /> });
      const sp = objs(h, 'sponsored');
      if (sp.length) {
        rows.push({ key: 'spT', render: () => <SectionTitle text="Sponsored" sub="Paid placements, labelled" style={{ paddingHorizontal: 16, paddingTop: 22 }} /> });
        chunk(sp).forEach((row, i) => rows.push({ key: 's' + i, render: () => <GridRow row={row} index={i} /> }));
      }
    }
  }

  rowsRef.current = rows;
  return (
    <View style={{ flex: 1 }}>
      <BlurTargetView ref={target} style={{ flex: 1 }}>
        <Animated.FlatList {...LIST_PERF} ref={list as any} data={rows} keyExtractor={(r: Row) => r.key} renderItem={({ item }: { item: Row }) => item.render()} contentContainerStyle={{ paddingBottom: DOCK_SPACE }}
          keyboardShouldPersistTaps="handled" onScrollToIndexFailed={() => {}} scrollEventThrottle={16}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrolled } } }], { useNativeDriver: Platform.OS !== 'web' })} />
      </BlurTargetView>
      {/* the top menu: a red frosted-glass bar fixed on top — the page blurs behind it as it scrolls */}
      <View onLayout={(e) => setBarH(Math.round(e.nativeEvent.layout.height))} style={{ position: 'absolute', left: 0, right: 0, top: 0 }}>
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: -140, bottom: 0, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, overflow: 'hidden',
          borderWidth: 1, borderTopWidth: 0, borderColor: 'rgba(255,255,255,0.35)' }}>
          <GlassBlur intensity={95} target={target} />
          {/* see-through at the top of the page (the red header shows through); a deeper red once the page scrolls under it */}
          <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: scrolled.interpolate({ inputRange: [0, 120], outputRange: [0, 1], extrapolate: 'clamp' }) }}>
            <LinearGradient colors={['rgba(158,15,38,0.86)', 'rgba(200,16,46,0.78)', 'rgba(225,36,53,0.72)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
          </Animated.View>
          <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.14)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 34 }} />
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 1, backgroundColor: 'rgba(255,255,255,0.45)' }} />
        </View>
        <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: -140, bottom: 0, borderBottomLeftRadius: 24, borderBottomRightRadius: 24,
          shadowColor: '#9E0F26', shadowOpacity: 0.35, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, opacity: scrolled.interpolate({ inputRange: [0, 120], outputRange: [0, 1], extrapolate: 'clamp' }) }} />
        <OnBar.Provider value={true}>
          <View style={{ paddingTop: 8, paddingBottom: 10 }}>
            <View style={[st.row, { paddingLeft: 16, paddingRight: 12 }]}>
              <Image source={require('../../assets/logo_white.png')} style={{ height: 30, width: 112 }} contentFit="contain" contentPosition="left" accessibilityLabel="TripArro" />
              <View style={{ flex: 1 }} />
              <CurrencyButton />
              <WalletChip />
              <View>
                <HeadButton icon="notifications-none" label="Notifications" onPress={() => Nav.navigate(session?.user ? 'notifications' : 'login')} />
                {unread > 0 ? <View pointerEvents="none" style={{ position: 'absolute', top: 2, right: 2, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: Brand.Sun, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 }}><Txt k="labelSmall" color="#061121" style={{ fontSize: 9 }}>{unread > 9 ? '9+' : unread}</Txt></View> : null}
              </View>
            </View>
            <OffBar>
            <View style={{ marginTop: 10, marginHorizontal: 10, borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', backgroundColor: 'rgba(255,255,255,0.10)' }}>
              <LinearGradient pointerEvents="none" colors={['rgba(255,255,255,0.18)', 'rgba(255,255,255,0.02)']} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 6, paddingTop: 10, paddingBottom: 8 }}>
                {menu.map((m, i) => <Appear key={m[1]} index={i}><MenuTile m={m} /></Appear>)}
              </ScrollView>
            </View>
            </OffBar>
          </View>
        </OnBar.Provider>
      </View>
    </View>
  );
}

/**
 * One item of the top menu: a colourful icon tile with a short name under it, on the glass strip of the red bar.
 * Tap effect: the tile sinks, lights up and the phone gives a soft tick. The filter in use (Homestays, Resorts)
 * keeps a gold ring and a gold dot.
 */
function MenuTile({ m }: { m: [string, string, string, string, () => void, boolean?, string?] }) {
  const [ic, l, bg, c, go, on, short] = m;
  const p = useRef(new Animated.Value(0)).current;
  const to = (v: number) => Animated.spring(p, { toValue: v, useNativeDriver: true, speed: v ? 40 : 20, bounciness: v ? 0 : 10 }).start();
  return (
    <Pressable onPress={() => { Haptics.selectionAsync().catch(() => {}); go(); }} onPressIn={() => to(1)} onPressOut={() => to(0)}
      accessibilityRole="button" accessibilityLabel={l} accessibilityState={{ selected: !!on }} style={{ width: 76, alignItems: 'center' }}>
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
 * Below the banners: big stay / resort pictures as advertisements. Hosts who paid for an ad (a live Spotlight ad) come
 * first in a gold frame with a "Sponsored" tag; then the stays and resorts the admin picked (Admin → Home page & menu).
 */
function AdStrip({ items }: { items: J[] }) {
  const list = items.filter((x) => str(x, 'image') && str(x, 'title'));
  if (!list.length) return null;
  return (
    <View style={{ paddingTop: 22 }}>
      <SectionTitle text="Featured stays" sub="Sponsored stays are paid ads, marked" style={{ paddingHorizontal: 16, marginBottom: 10 }} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={292} snapToAlignment="start" contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 8 }}>
        {list.map((p, i) => {
          const paid = str(p, 'ad') === 'paid';
          const price = obj(p, 'price') || {};
          const n = (price as any).offer_nightly ?? (price as any).nightly;
          return (
            <Press key={`${text(p, 'kind')}-${int(p, 'id')}`} card onPress={() => openProperty(p)} scaleTo={0.98} accessibilityLabel={`${paid ? 'Sponsored: ' : ''}${text(p, 'title')}`}
              style={{ width: 280, height: 200, borderRadius: 22, overflow: 'hidden', backgroundColor: '#1E293B', borderWidth: paid ? 2.5 : 0, borderColor: '#F5B700',
                shadowColor: paid ? '#F59E0B' : '#1E3A5F', shadowOpacity: paid ? 0.45 : 0.25, shadowRadius: paid ? 16 : 12, shadowOffset: { width: 0, height: 8 }, elevation: paid ? 9 : 5 }}>
              <Photo url={str(p, 'image')} corner={0} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
              <LinearGradient pointerEvents="none" colors={['rgba(6,17,33,0.35)', 'rgba(6,17,33,0)', 'rgba(6,17,33,0.88)']} locations={[0, 0.35, 1]} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
              <View style={{ flex: 1, padding: 12, justifyContent: 'space-between' }}>
                <View style={[st.row, { justifyContent: 'space-between' }]}>
                  {paid ? (
                    <LinearGradient colors={['#FFD54A', '#F5B700']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.row, { gap: 4, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 }]}>
                      <Icon name="campaign" size={13} color="#3B2600" /><Txt k="labelSmall" bold color="#3B2600">Sponsored</Txt>
                    </LinearGradient>
                  ) : <View style={{ borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.92)', paddingHorizontal: 9, paddingVertical: 4 }}><Txt k="labelSmall" bold color="#0B1C30">{text(p, 'kind') === 'resort' ? 'Resort' : 'Stay'}</Txt></View>}
                </View>
                <View>
                  <Txt k="titleMedium" bold color="#FFFFFF" numberOfLines={1}>{text(p, 'title')}</Txt>
                  <View style={[st.row, { justifyContent: 'space-between', marginTop: 2 }]}>
                    <Txt k="labelSmall" color="rgba(255,255,255,0.85)" numberOfLines={1} style={{ flex: 1 }}>{str(p, 'place') || str(p, 'location') || ''}</Txt>
                    {typeof n === 'number' ? <Txt k="labelLarge" bold color="#FFFFFF">{(price as any).from ? 'from ' : ''}{money(n)}<Txt k="labelSmall" color="rgba(255,255,255,0.8)"> /night</Txt></Txt> : null}
                  </View>
                </View>
              </View>
            </Press>
          );
        })}
      </ScrollView>
    </View>
  );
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
 * Home banners: the admin's banners (Admin → Home page & menu → Home page banners) as a simple full-width slider,
 * the title and short line written over the picture. Slides by itself every 5 s (not in battery saver).
 */
function OffersRow({ items }: { items: J[] }) {
  const list = items.filter((b) => str(b, 'image') && str(b, 'title'));
  const [w, setW] = useState(0);
  const [at, setAt] = useState(0);
  const ref = useRef<any>(null);
  const touching = useRef(false);
  const saver = useSaver();   // Battery saver: no automatic sliding
  useEffect(() => {
    if (list.length < 2 || !w || saver) return;
    const t = setInterval(() => {
      if (touching.current) return;
      setAt((i) => { const n = (i + 1) % list.length; ref.current?.scrollTo({ x: n * (w + 12), animated: true }); return n; });
    }, 5000);
    return () => clearInterval(t);
  }, [list.length, w, saver]);
  if (!list.length) return null;
  const open = (b: J) => {
    const link = str(b, 'link');
    if (int(b, 'listing_id')) Nav.navigate(`property/${text(b, 'kind', 'stay')}/${int(b, 'listing_id')}`);
    else if (link) Nav.openLink(link.startsWith('/') ? Api.url(link) : link);
  };
  return (
    <View style={{ paddingTop: 22 }} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width) - 32)}>
      {w > 0 ? (
        <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={w + 12} snapToAlignment="start"
          contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
          onScrollBeginDrag={() => { touching.current = true; }}
          onMomentumScrollEnd={(e) => { touching.current = false; setAt(Math.max(0, Math.min(list.length - 1, Math.round(e.nativeEvent.contentOffset.x / (w + 12))))); }}>
          {list.map((b, i) => (
            <Press key={text(b, 'id') || String(i)} card onPress={() => open(b)} accessibilityLabel={text(b, 'title')} scaleTo={0.98}
              style={{ width: w, height: Math.round(w * 9 / 16), borderRadius: 24, overflow: 'hidden', backgroundColor: '#1E293B',
                shadowColor: '#1E3A5F', shadowOpacity: 0.3, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 7 }}>
              <Photo url={str(b, 'image')} corner={0} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
              <LinearGradient pointerEvents="none" colors={['rgba(15,23,42,0.95)', 'rgba(15,23,42,0.70)', 'rgba(15,23,42,0)']} locations={[0, 0.55, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
              <View style={{ flex: 1, padding: 18, paddingRight: '18%', justifyContent: 'center' }}>
                <Txt k="titleLarge" bold color="#FFFFFF" numberOfLines={3} style={{ fontSize: 22, lineHeight: 27, textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 8 }}>{text(b, 'title')}</Txt>
                {str(b, 'text') ? <Txt k="bodySmall" color="rgba(255,255,255,0.9)" numberOfLines={2} style={{ marginTop: 4 }}>{text(b, 'text')}</Txt> : null}
                {str(b, 'button') && (str(b, 'link') || int(b, 'listing_id')) ? (
                  <LinearGradient colors={CrimsonGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.6 }} style={[st.row, { alignSelf: 'flex-start', gap: 2, borderRadius: 999, paddingLeft: 14, paddingRight: 10, paddingVertical: 8, marginTop: 12 }]}>
                    <Txt k="labelLarge" bold color="#FFFFFF">{text(b, 'button')}</Txt><Icon name="chevron-right" size={18} color="#FFFFFF" />
                  </LinearGradient>
                ) : null}
              </View>
            </Press>
          ))}
        </ScrollView>
      ) : <View style={{ height: 200 }} />}
      {list.length > 1 ? (
        <View style={[st.row, { justifyContent: 'center', gap: 6, marginTop: 10 }]}>
          {list.map((b, i) => <View key={i} style={{ width: i === at ? 20 : 7, height: 7, borderRadius: 4, backgroundColor: i === at ? '#C81E2B' : 'rgba(71,85,105,0.3)' }} />)}
        </View>
      ) : null}
    </View>
  );
}
