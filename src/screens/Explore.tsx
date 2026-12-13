// Explore: find homestays, villas and resorts (search, dates, guests), with favourites and places on the home view.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, FlatList, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Api, errorText } from '../core/api';
import { useAppState, useLoader, useSession } from '../core/state';
import { J, int, obj, objs, str, text } from '../core/json';
import { Brand, Fonts } from '../theme';
import { Appear, EmptyBox, ErrorBox, Gap, HeadButton, Icon, Loading, OutlineButton, LivePhoto, Photo, Press, PrimaryButton, SectionTitle, Txt, st, TopBar, shortDate, LIST_PERF } from '../ui/kit';
import { CurrencyButton } from '../ui/currency';
import { HolidayGreeting, HolidayLayer, HolidayStrip, HolidayTint, useHoliday } from '../ui/holiday';
import { TicketDates, TicketGuests, TicketRows } from '../ui/searchcard';
import { GridRow, PlaceCard, SkeletonGrid, WalletChip, chunk } from '../ui/cards';
import { Nav } from '../nav';
import { DOCK_SPACE } from '../ui/dock';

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
  const home = useLoader(() => Api.get('home'));
  const sights = useLoader(() => Api.get('explore', { limit: 10 }));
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
    if (p === 1) setTimeout(() => { try { list.current?.scrollToIndex({ index: 1, animated: true }); } catch {} }, 100);
  };

  const rows: Row[] = [{ key: 'head', render: () => (
    <View>
      <TopBar style={[st.row, { paddingLeft: 16, paddingRight: 12, paddingTop: 8, paddingBottom: 8 }]}>
        {holiday ? <HolidayTint h={holiday} /> : null}
        <Image source={require('../../assets/logo_white.png')} style={{ height: 32, width: 120 }} contentFit="contain" contentPosition="left" accessibilityLabel="TripArro" />
        <View style={{ flex: 1 }} />
        <CurrencyButton />
        <WalletChip />
        <View>
          <HeadButton icon="notifications-none" label="Notifications" onPress={() => Nav.navigate(session?.user ? 'notifications' : 'login')} />
          {unread > 0 ? <View pointerEvents="none" style={{ position: 'absolute', top: 2, right: 2, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: Brand.Sun, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 }}><Txt k="labelSmall" color={Brand.Ink} style={{ fontSize: 9 }}>{unread > 9 ? '9+' : unread}</Txt></View> : null}
        </View>
      </TopBar>
      {holiday ? <HolidayStrip h={holiday} /> : null}
      <View>
        {/* the logo's arch, faint, behind the greeting */}
        <View pointerEvents="none" style={{ position: 'absolute', right: -30, top: 8, width: 190, height: 150, borderTopLeftRadius: 95, borderTopRightRadius: 95, backgroundColor: 'rgba(225,36,53,0.08)' }} />
        {holiday ? <HolidayLayer h={holiday} height={210} /> : null}
        <View style={{ paddingHorizontal: 16, paddingTop: holiday ? 12 : 18 }}>
          {holiday ? <HolidayGreeting h={holiday} /> : null}
          <Appear><Txt k="displaySmall" style={{ maxWidth: 280 }}>{first ? `Hi ${first}, where to next?` : 'Where to next?'}</Txt></Appear>
          <Txt color={Brand.Muted} style={{ marginTop: 6, maxWidth: 300 }}>Verified homestays, villas and resorts — the full price before you pay.</Txt>
          <Gap h={20} />
          {/* the compact floating search capsule: where to, a one-line summary of dates and guests, and the red Search pill */}
          <Appear index={1}>
            <View style={[st.row, { borderRadius: 999, backgroundColor: '#0F2038', borderWidth: 1, borderColor: 'rgba(148,163,184,0.18)', paddingLeft: 14, paddingRight: 6, paddingVertical: 6,
              shadowColor: '#040B16', shadowOpacity: 0.55, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 8 }]}>
              <Icon name="location-on" size={20} color={Brand.Blue} />
              <View style={{ flex: 1, paddingHorizontal: 10 }}>
                <TextInput value={q} onChangeText={(v) => { setQ(v); setTyping(true); }} onFocus={() => setTyping(true)} onBlur={() => setTimeout(() => setTyping(false), 200)}
                  placeholder="Ooty, Munnar, Goa…" placeholderTextColor={Brand.Muted} returnKeyType="search" onSubmitEditing={() => { setTyping(false); search(); }}
                  style={{ fontFamily: Fonts.bold, fontSize: 15, color: Brand.Ink, paddingVertical: 0 }} accessibilityLabel="Where to" />
                <Pressable onPress={() => setMore(!more)} hitSlop={6} accessibilityRole="button" accessibilityLabel="Dates and guests">
                  <Txt k="labelSmall" color={Brand.Muted} numberOfLines={1}>{checkIn && checkOut ? `${shortDate(checkIn)} – ${shortDate(checkOut)}` : 'Any dates'} · {adults} {adults === 1 ? 'guest' : 'guests'}  <Txt k="labelSmall" bold color={Brand.Sun}>{more ? 'Done' : 'Change'}</Txt></Txt>
                </Pressable>
              </View>
              {q ? <Pressable onPress={() => { setQ(''); setTyping(true); }} hitSlop={8} accessibilityLabel="Clear" style={{ paddingHorizontal: 6 }}><Icon name="close" size={18} color={Brand.Muted} /></Pressable> : null}
              <Press onPress={() => { setTyping(false); setMore(false); search(); }} accessibilityRole="button" accessibilityLabel="Search stays"
                style={[st.row, { borderRadius: 999, backgroundColor: Brand.Blue, paddingHorizontal: 16, paddingVertical: 11 }]}>
                {loading && page === 1 ? <ActivityIndicator color="#fff" size="small" /> : <><Icon name="search" size={18} color="#fff" /><Txt k="labelLarge" bold color="#fff" style={{ marginLeft: 5 }}>Search</Txt></>}
              </Press>
            </View>
          </Appear>
          {typing && (sugg.places.length || sugg.listings.length) ? (
            <View style={{ marginTop: 8, borderRadius: 20, backgroundColor: '#0F2038', borderWidth: 1, borderColor: 'rgba(148,163,184,0.16)', paddingVertical: 4, overflow: 'hidden' }}>
              {!q.trim() ? <Txt k="labelMedium" color={Brand.Muted} style={{ paddingHorizontal: 14, paddingTop: 6 }}>Popular places</Txt> : null}
              {sugg.places.map((d, i) => (
                <Pressable key={'p' + i} onPress={() => pickPlace(text(d, 'name'))} style={({ pressed }) => [st.row, { paddingHorizontal: 14, paddingVertical: 10, backgroundColor: pressed ? '#142845' : 'transparent' }]}>
                  <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: '#142845', alignItems: 'center', justifyContent: 'center' }}><Icon name="place" size={18} color={Brand.Blue} /></View>
                  <View style={{ flex: 1, paddingLeft: 10 }}><Txt k="titleSmall">{text(d, 'name')}</Txt><Txt k="bodySmall" color={Brand.Muted}>{text(d, 'location')}</Txt></View>
                  <Txt k="labelSmall" color={Brand.Muted}>{int(d, 'count')} {int(d, 'count') === 1 ? 'stay' : 'stays'}</Txt>
                </Pressable>
              ))}
              {sugg.listings.map((x, i) => (
                <Pressable key={'l' + i} onPress={() => { setTyping(false); Nav.navigate(`property/${text(x, 'kind')}/${int(x, 'id')}`); }} style={({ pressed }) => [st.row, { paddingHorizontal: 14, paddingVertical: 10, backgroundColor: pressed ? '#142845' : 'transparent' }]}>
                  <Photo url={str(x, 'image')} corner={10} style={{ width: 34, height: 34 }} />
                  <View style={{ flex: 1, paddingLeft: 10 }}><Txt k="titleSmall" numberOfLines={1}>{text(x, 'title')}</Txt><Txt k="bodySmall" color={Brand.Muted}>{text(x, 'kind') === 'resort' ? 'Resort' : 'Homestay'}</Txt></View>
                  <Icon name="chevron-right" size={18} color={Brand.Muted} />
                </Pressable>
              ))}
            </View>
          ) : null}
          {more ? (
            <View style={{ marginTop: 8 }}>
              <TicketRows>
                <TicketDates checkIn={checkIn} checkOut={checkOut} onChange={(a2, b2) => { setCheckIn(a2); setCheckOut(b2); }} />
                <TicketGuests value={adults} onChange={setAdults} min={1} max={30} />
              </TicketRows>
            </View>
          ) : null}
        </View>
      </View>
      {/* story-style filter pills */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 14, gap: 8 }}>
        {([['all', 'All', 'apps'], ['stay', 'Homestays', 'cottage'], ['resort', 'Resorts', 'pool'], ...(hourlyOn ? [['hourly', 'By the hour', 'schedule'] as [string, string, string]] : [])] as [string, string, string][]).map(([k, l, ic]) => {
          const on = kind === k;
          return (
            <Pressable key={k} onPress={() => { setKind(k); if (searched) search(1, k); }} accessibilityRole="button" accessibilityState={{ selected: on }}
              style={[st.row, { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: on ? Brand.Sun : '#0F2038', borderWidth: 1, borderColor: on ? Brand.Sun : 'rgba(148,163,184,0.18)' }]}>
              <Icon name={ic} size={16} color={on ? '#061121' : Brand.InkSoft} /><Txt k="labelMedium" bold={on} color={on ? '#061121' : Brand.Ink} style={{ marginLeft: 5 }}>{l}</Txt>
            </Pressable>
          );
        })}
      </ScrollView>
      {/* an asymmetric two-column bento of what TripArro does */}
      <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6, gap: 10 }}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <StaySlides stays={objs(home.data, 'favourites').filter((x) => str(x, 'image'))} i={2} onPress={() => { setKind('stay'); search(1, 'stay'); }} />
          <View style={{ flex: 1, gap: 10 }}>
            <Bento icon="pool" title="Resorts" sub="Pools, views" tint={Brand.TealDark} i={3} onPress={() => { setKind('resort'); search(1, 'resort'); }} />
            <Bento icon="auto-awesome" title="TripArro AI" sub="Plan in seconds" tint={Brand.Sun} i={4} onPress={() => Nav.navigate('ai')} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Bento icon="room-service" title="Services" sub="Cabs, chefs, guides" tint="#93C5FD" i={5} onPress={() => Nav.navigate('services')} />
          <Bento icon="pets" title="Pet care" sub="Verified hosts" tint={Brand.Coral} i={5} onPress={() => Nav.navigate('pets')} />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {hourlyOn ? <Bento icon="schedule" title="By the hour" sub="Rest between trips" tint={Brand.Sun} i={6} onPress={() => { setKind('hourly'); search(1, 'hourly'); }} /> : null}
          <Bento icon="ev-station" title="EV chargers" sub="Along your road" tint={Brand.TealDark} i={6} onPress={() => Nav.navigate('chargers')} />
        </View>
      </View>
    </View>
  ) }];

  if (searched) {
    rows.push({ key: 'count', render: () => (
      <View>
        <View style={[st.row, { paddingHorizontal: 16, paddingVertical: 8 }]}>
          <Txt k="titleMedium" style={{ flex: 1 }}>{loading && !results.length ? 'Searching…' : `${total} ${total === 1 ? 'place' : 'places'}`}</Txt>
          <Pressable onPress={() => { setSearched(false); setResults([]); setQ(''); }} style={{ padding: 6 }}><Txt color={Brand.Blue}>Clear</Txt></Pressable>
        </View>
        {error ? <ErrorBox message={error} /> : null}
        {!loading && !results.length && !error ? <EmptyBox title="No places found" text="Try another place, other dates or fewer guests." icon="travel-explore" /> : null}
        {loading && !results.length ? <SkeletonGrid /> : null}
      </View>
    ) });
    chunk(results).forEach((row, i) => rows.push({ key: 'r' + i + row.map((p) => text(p, 'kind') + int(p, 'id')).join('|'), render: () => <GridRow row={row} index={i} /> }));
    if (page < pages) rows.push({ key: 'more', render: () => <View style={{ padding: 16 }}><OutlineButton text={loading ? 'Loading…' : 'Show more'} onPress={() => search(page + 1)} /></View> });
  } else {
    const h = home.data;
    if (home.loading && !h) rows.push({ key: 'load', render: () => <Loading /> });
    if (home.error) rows.push({ key: 'err', render: () => <ErrorBox message={home.error === 'Not found.' ? `We can't reach TripArro right now (${Api.base.replace('https://', '')}). Check your internet connection and try again.` : home.error!} onRetry={home.reload} /> });
    if (h) {
      const places = objs(h, 'destinations');
      if (places.length) rows.push({ key: 'dest', render: () => (
        <View>
          <SectionTitle text="Popular places" sub="Tap a place to see its stays" style={{ paddingHorizontal: 16 }} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}>
            {places.map((d, i) => (
              <Press card key={i} onPress={() => { setQ(text(d, 'name')); search(1, kind, text(d, 'name')); }} style={{ width: 160, height: 220, borderRadius: 24, overflow: 'hidden', backgroundColor: Brand.Field, shadowColor: '#1A1410', shadowOpacity: 0.16, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 5 }} accessibilityLabel={text(d, 'name')}>
                <LivePhoto url={str(d, 'image')} corner={0} style={{ width: '100%', height: '100%' }} />
                <LinearGradient colors={['transparent', '#000000D9']} locations={[0.4, 1]} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
                <View style={{ position: 'absolute', left: 12, right: 12, bottom: 12 }}>
                  <Txt k="titleLarge" color="#fff" numberOfLines={1}>{text(d, 'name')}</Txt>
                  <Txt k="bodySmall" color="#ffffffcc">{int(d, 'count')} {int(d, 'count') === 1 ? 'stay' : 'stays'}</Txt>
                </View>
              </Press>
            ))}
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
        chunk(fav).forEach((row, i) => rows.push({ key: 'f' + i, render: () => <GridRow row={row} index={i} /> }));
      }
      const sp = objs(h, 'sponsored');
      if (sp.length) {
        rows.push({ key: 'spT', render: () => <SectionTitle text="Sponsored" sub="Paid placements, labelled" style={{ paddingHorizontal: 16, paddingTop: 22 }} /> });
        chunk(sp).forEach((row, i) => rows.push({ key: 's' + i, render: () => <GridRow row={row} index={i} /> }));
      }
    }
  }

  return (
    <FlatList {...LIST_PERF} ref={list} data={rows} keyExtractor={(r) => r.key} renderItem={({ item }) => item.render()} contentContainerStyle={{ paddingBottom: DOCK_SPACE }}
      keyboardShouldPersistTaps="handled" onScrollToIndexFailed={() => {}} />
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
  useEffect(() => {
    if (list.length < 2) return;
    const t = setInterval(() => setCur((c) => (c + 1) % list.length), 3800);
    return () => clearInterval(t);
  }, [list.length]);
  useEffect(() => {
    fades.forEach((f, k) => Animated.timing(f, { toValue: k === cur ? 1 : 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start());
    zoom.setValue(0);
    Animated.timing(zoom, { toValue: 1, duration: 4500, easing: Easing.linear, useNativeDriver: true }).start();
  }, [cur]);
  const st8 = list[cur];
  if (!list.length) return <Bento big icon="cottage" title="Stays & villas" sub="Full price upfront" tint={Brand.Blue} i={i} onPress={onPress} />;
  return (
    <Appear index={i} style={{ flex: 1 }}>
      <Press onPress={onPress} accessibilityLabel="Stays and villas" style={{ flex: 1, minHeight: 178, borderRadius: 20, overflow: 'hidden', backgroundColor: '#0F2038', borderWidth: 1, borderColor: 'rgba(148,163,184,0.16)' }}>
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
            <Txt k="labelSmall" color="#E2E8F0" numberOfLines={1} style={{ marginTop: 2 }}>{text(st8, 'title')}{str(st8, 'place') || str(st8, 'location') ? ` · ${str(st8, 'place') || str(st8, 'location')}` : ''}</Txt>
            <View style={[st.row, { gap: 4, marginTop: 7 }]}>
              {list.map((_, k) => <View key={k} style={{ width: k === cur ? 14 : 5, height: 5, borderRadius: 3, backgroundColor: k === cur ? Brand.Sun : 'rgba(241,245,249,0.45)' }} />)}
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
      <Press onPress={onPress} accessibilityLabel={title} style={{ flex: 1, minHeight: big ? 178 : 84, borderRadius: 20, backgroundColor: '#0F2038', borderWidth: 1, borderColor: 'rgba(148,163,184,0.16)', padding: 14, overflow: 'hidden', justifyContent: big ? 'space-between' : 'center' }}>
        <View pointerEvents="none" style={{ position: 'absolute', right: -36, top: -36, width: big ? 150 : 96, height: big ? 150 : 96, borderRadius: 75, backgroundColor: tint, opacity: 0.13 }} />
        <View style={big ? null : st.row}>
          <View style={{ width: big ? 46 : 38, height: big ? 46 : 38, borderRadius: 14, backgroundColor: '#1B3356', alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={big ? 24 : 20} color={tint} /></View>
          {big ? null : <View style={{ flex: 1, marginLeft: 10 }}><Txt k="titleSmall" bold numberOfLines={1}>{title}</Txt><Txt k="labelSmall" color={Brand.Muted} numberOfLines={1}>{sub}</Txt></View>}
        </View>
        {big ? <View><Txt k="headlineSmall">{title}</Txt><Txt k="labelMedium" color={Brand.Sun} style={{ marginTop: 2 }}>{sub}</Txt></View> : null}
      </Press>
    </Appear>
  );
}
