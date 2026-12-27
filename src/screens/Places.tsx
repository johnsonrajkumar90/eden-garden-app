// A tourist place (photos, today's weather and whether to go now, tips, nearest stays) and the weather card.
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Keyboard, Linking, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { LiquidLayer } from '../ui/liquid';
import { Api, errorText } from '../core/api';
import { useLoader, useSession } from '../core/state';
import { J, arr, int, num, obj, objs, str, text } from '../core/json';
import { Brand, Fonts } from '../theme';
import { Appear, ColorHeader, ErrorBox, Gap, Icon, Loading, Notice, PrimaryButton, RoundAction, SectionTitle, Txt, st } from '../ui/kit';
import { Floaty, GridRow, PlaceCard, Pulse, RED_GRAD, catEmoji, chunk, weatherEmoji } from '../ui/cards';
import { HeroGallery } from '../ui/detail';
import { openMaps } from '../ui/sheets';
import { Nav, intParam, useParams } from '../nav';
import { DOCK_SPACE } from '../ui/dock';

export default function PlaceScreen() {
  const id = intParam(useParams().id);
  const l = useLoader(() => Api.get(`places/${id}`), [id]);
  const p = l.data;
  if (!p) return <View style={{ flex: 1, paddingTop: 60 }}>{l.loading ? <Loading /> : <ErrorBox message={l.error || 'Could not load this place.'} onRetry={l.reload} />}</View>;
  const photos = objs(p, 'photos').map((x) => str(x, 'url')).filter(Boolean) as string[];
  if (!photos.length && str(p, 'image')) photos.push(str(p, 'image')!);
  const c = arr<number>(p, 'coords');
  const stays = objs(p, 'stays');
  const near = objs(p, 'nearby').filter((x) => int(x, 'id') !== id);
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: DOCK_SPACE }}>
      {photos.length ? <HeroGallery urls={photos} actions={<RoundAction icon="arrow-back" label="Back" onPress={Nav.back} />} /> : (
        <LinearGradient colors={RED_GRAD as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.5 }} style={{ height: 220 , overflow: 'hidden' }}>
          <LiquidLayer waves={[{ color: 'rgba(255,255,255,0.11)', h: 0.45, amp: 8, ms: 10000, reverse: true, bob: 3 }, { color: 'rgba(255,199,44,0.12)', h: 0.3, amp: 8, ms: 7000 }, { color: 'rgba(255,255,255,0.08)', h: 0.18, amp: 5, ms: 5000, reverse: true }]} bubbles={4} />
          <View style={{ padding: 12 }}><RoundAction icon="arrow-back" label="Back" onPress={Nav.back} /></View>
          <Floaty distance={10} style={{ position: 'absolute', alignSelf: 'center', top: 70 }}><Text style={{ fontSize: 72 }}>{catEmoji[text(p, 'cat')] || '📍'}</Text></Floaty>
        </LinearGradient>
      )}
      <View style={{ padding: 16 }}>
        <Appear><Txt k="labelMedium" color={Brand.Blue}>{text(p, 'category')}</Txt></Appear>
        <Appear index={1}><Txt k="headlineSmall">{text(p, 'title')}</Txt></Appear>
        <Appear index={2} style={[st.row, { marginTop: 4 }]}><Icon name="place" size={16} color={Brand.Blue} /><Txt k="bodySmall" color={Brand.InkSoft}> {[str(p, 'location'), str(p, 'distance_note')].filter(Boolean).join(' · ')}</Txt></Appear>
        <Gap h={16} />
        {obj(p, 'weather') ? <Appear index={3}><WeatherCard w={obj(p, 'weather')!} /></Appear> : <Notice text="Weather for this place isn't available right now." />}
        <Gap h={16} />
        <Txt color={Brand.InkSoft}>{str(p, 'description') || text(p, 'summary')}</Txt>
        <Gap h={14} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {str(p, 'best_time') ? <InfoTile icon="schedule" label="Best time" text={str(p, 'best_time')!} /> : null}
          {str(p, 'visit_tips') ? <InfoTile icon="tips-and-updates" label="Tips" text={str(p, 'visit_tips')!} /> : null}
        </View>
        <Gap h={14} />
        <PlanTripButton p={p} coords={c} />
        <Gap h={10} />
        <PrimaryButton text="Directions" icon="directions" onPress={() => { if (c.length === 2) openMaps(c[0], c[1], text(p, 'title')); else if (str(p, 'map_url')) Linking.openURL(str(p, 'map_url')!).catch(() => {}); }} />
      </View>
      {stays.length ? <><SectionTitle text={`Stays around ${text(p, 'title')}`} sub="Nearest first — homestays and resorts" style={{ paddingHorizontal: 16 }} />{chunk(stays).map((row, i) => <GridRow key={i} row={row} index={i} />)}</> : null}
      {near.length ? (
        <>
          <SectionTitle text="Also nearby" style={{ paddingHorizontal: 16, paddingTop: 18 }} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 8 }}>
            {near.slice(0, 8).map((n, i) => <PlaceCard key={i} p={n} style={{ width: 200 }} onPress={() => Nav.navigate(`place/${int(n, 'id')}`)} />)}
          </ScrollView>
        </>
      ) : null}
    </ScrollView>
  );
}

/** "Plan the trip": makes a group trip to this place (the place is the trip's TO, its first favourite and its cover photo) and opens it. */
function PlanTripButton({ p, coords }: { p: J; coords: number[] }) {
  const session = useSession();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async () => {
    if (!session?.user) { Nav.navigate('login'); return; }
    setBusy(true); setErr('');
    try {
      // the place's own photo becomes the trip's cover
      const body: Record<string, unknown> = { title: `Trip to ${text(p, 'title')}`.slice(0, 80), destination: text(p, 'title'), tour_place_id: int(p, 'id') || null };
      if (coords.length === 2) { body.lat = coords[0]; body.lng = coords[1]; }
      const g = obj(await Api.post('trip-groups', body), 'group');
      const gid = int(g, 'id');
      if (!gid) throw new Error('The trip could not be made.');
      try {
        await Api.post(`trip-groups/${gid}/items`, { kind: 'fav', title: text(p, 'title'), category: 'place', tour_place_id: int(p, 'id') || null, address: str(p, 'location') || '',
          ...(coords.length === 2 ? { lat: coords[0], lng: coords[1] } : {}), maps_url: str(p, 'map_url') || '' });
      } catch { /* the trip is made; the place can be added from it */ }
      Nav.navigate(`group/${gid}`);
    } catch (e) { setErr(errorText(e)); }
    setBusy(false);
  };
  return (
    <View>
      <Pressable onPress={go} disabled={busy} accessibilityRole="button" accessibilityLabel={`Plan a group trip to ${text(p, 'title')}`}
        style={{ borderRadius: 18, overflow: 'hidden', shadowColor: '#0B1D38', shadowOpacity: 0.25, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 5, opacity: busy ? 0.7 : 1 }}>
        <LinearGradient colors={['#0B1D38', '#14305E', '#8E1230', '#E12435']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.row, { padding: 14, gap: 12 }]}>
          <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}><Icon name="luggage" color="#FFFFFF" /></View>
          <View style={{ flex: 1 }}>
            <Txt k="titleMedium" bold color="#FFFFFF">{busy ? 'Making your trip…' : 'Plan the trip'}</Txt>
            <Txt k="labelSmall" color="rgba(255,255,255,0.85)">Make a group trip to {text(p, 'title')} and invite friends</Txt>
          </View>
          <Icon name="arrow-forward" color="#FFFFFF" />
        </LinearGradient>
      </Pressable>
      {err ? <Notice text={err} tone="bad" style={{ marginTop: 8 }} /> : null}
    </View>
  );
}

function InfoTile({ icon, label, text: t }: { icon: string; label: string; text: string }) {
  return (
    <View style={{ flex: 1, borderRadius: 18, backgroundColor: '#FFFFFF', padding: 12 }}>
      <View style={st.row}><Icon name={icon} size={17} color={Brand.Blue} /><Txt k="titleSmall">  {label}</Txt></View>
      <Txt k="bodySmall" color={Brand.InkSoft} style={{ marginTop: 4 }}>{t}</Txt>
    </View>
  );
}

/** Today's weather at the place, the next days, and plain advice: go now, or when to go. */
export function WeatherCard({ w }: { w: J }) {
  const verdict = text(w, 'verdict');
  const [top, accent] = verdict === 'bad' ? [['#E9EBF7', '#5B6178'], '#F9E6E9'] : verdict === 'caution' ? [['#4F6D8F', '#7FA0C2'], Brand.Sun] : [['#FF9A3D', '#FFC42E'], '#FFFFFF'];
  const now = obj(w, 'now') || {};
  return (
    <View style={[{ borderRadius: 24, backgroundColor: '#FFFFFF', overflow: 'hidden' }, st.shadow]}>
      <LinearGradient colors={top as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 16 , overflow: 'hidden' }}>
        <LiquidLayer waves={[{ color: 'rgba(255,255,255,0.11)', h: 0.45, amp: 8, ms: 10000, reverse: true, bob: 3 }, { color: 'rgba(255,199,44,0.12)', h: 0.3, amp: 8, ms: 7000 }, { color: 'rgba(255,255,255,0.08)', h: 0.18, amp: 5, ms: 5000, reverse: true }]} bubbles={4} />
        <View style={st.row}>
          <Floaty distance={4}><Text style={{ fontSize: 46 }}>{weatherEmoji(str(now, 'icon'))}</Text></Floaty>
          <View style={{ flex: 1, paddingLeft: 12 }}>
            <Txt k="titleLarge" color="#fff">{(num(now, 'temp') !== null ? `${Math.round(num(now, 'temp')!)}°C` : '—') + '  ' + text(now, 'label')}</Txt>
            <Txt k="labelMedium" color="#FFFFFFE6">{[num(now, 'feels') !== null ? `Feels ${Math.round(num(now, 'feels')!)}°` : null, num(now, 'humidity') !== null ? `Humidity ${Math.round(num(now, 'humidity')!)}%` : null, num(now, 'wind') !== null ? `Wind ${Math.round(num(now, 'wind')!)} km/h` : null].filter(Boolean).join(' · ')}</Txt>
          </View>
        </View>
        <Gap />
        <View style={st.row}><Pulse><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: accent as string }} /></Pulse><Txt k="titleMedium" bold color="#fff">  {text(w, 'headline')}</Txt></View>
        <Txt color="#FFFFFFF2" style={{ marginTop: 4 }}>{text(w, 'advice')}</Txt>
      </LinearGradient>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ padding: 12, gap: 8 }}>
        {objs(w, 'days').map((d, i) => (
          <View key={i} style={{ width: 62, borderRadius: 16, backgroundColor: text(d, 'rating') === 'bad' ? Brand.DangerSoft : text(d, 'rating') === 'caution' ? Brand.WarnSoft : Brand.TealSoft, paddingVertical: 8, alignItems: 'center' }}>
            <Txt k="labelSmall" color={Brand.InkSoft}>{i === 0 ? 'Today' : text(d, 'day')}</Txt>
            <Text style={{ fontSize: 22, marginVertical: 2 }}>{weatherEmoji(str(d, 'icon'))}</Text>
            <Txt k="labelLarge">{int(d, 'max')}°</Txt>
            <Txt k="labelSmall" color={Brand.Muted}>{int(d, 'min')}°</Txt>
            {int(d, 'rain_chance') >= 30 ? <Txt k="labelSmall" color="#2B6CB0">💧{int(d, 'rain_chance')}%</Txt> : null}
          </View>
        ))}
      </ScrollView>
      {str(w, 'season') ? <Txt k="bodySmall" color={Brand.TealDark} style={{ paddingHorizontal: 16, paddingBottom: 12 }}>🗓 {str(w, 'season')}</Txt> : null}
      <Txt k="labelSmall" color={Brand.Muted} style={{ paddingLeft: 16, paddingBottom: 12 }}>Forecast: {text(w, 'source', 'Open-Meteo')}</Txt>
    </View>
  );
}

/** No focus ring on the search text (only drawn on the web preview). */
const NO_OUTLINE = { outlineStyle: 'none', outlineWidth: 0, borderWidth: 0 } as any;

/** A spot the guest searched for: its name and map point. */
type Spot = { name: string; lat: number; lng: number };

/**
 * See all: places to visit near the guest (their position when location is allowed, else the home town), two to a row.
 * The search box finds places to visit around any other town, area or landmark: TripArro's own towns and places as you type,
 * then towns and areas anywhere from Google Maps; "Near me" goes back to the guest's own position.
 */
export function PlacesAllScreen() {
  const [spot, setSpot] = useState<Spot | null>(null);
  const [q, setQ] = useState('');
  const [focus, setFocus] = useState(false);
  const [sugg, setSugg] = useState<J[]>([]);
  const [finding, setFinding] = useState(false);
  const [findErr, setFindErr] = useState('');
  const [headH, setHeadH] = useState(168);
  const l = useLoader(async () => {
    const { current, lastFix } = await import('../core/location');
    let me: { lat: number; lng: number } | null = lastFix;
    if (!me && !spot) { try { const r = await current(6000, false); if (r.kind === 'found') me = r; } catch {} }
    const near = me ? { near: `${me.lat.toFixed(4)},${me.lng.toFixed(4)}` } : {};
    if (spot) return Api.get('explore', { limit: 48, at: `${spot.lat.toFixed(5)},${spot.lng.toFixed(5)}`, at_name: spot.name, ...near });
    return Api.get('explore', { limit: 48, ...near });
  }, [spot?.lat, spot?.lng, spot?.name]);

  // suggestions as the guest types (a short pause first, so not every letter asks the server)
  useEffect(() => {
    const t = q.trim();
    if (t.length < 2) { setSugg([]); return; }
    let alive = true;
    const h = setTimeout(() => { Api.get('explore/suggest', { q: t }).then((r) => { if (alive) setSugg(objs(r, 'items')); }).catch(() => { if (alive) setSugg([]); }); }, 300);
    return () => { alive = false; clearTimeout(h); };
  }, [q]);

  const pick = async (it: J) => {
    setFindErr('');
    Keyboard.dismiss();
    setFocus(false);
    if (num(it, 'lat') !== null && num(it, 'lng') !== null) { setQ(text(it, 'name')); setSpot({ name: text(it, 'name'), lat: num(it, 'lat')!, lng: num(it, 'lng')! }); return; }
    setFinding(true);
    try {
      const pt = await Api.get('explore/point', { id: str(it, 'place_id') });
      setQ(text(it, 'name')); setSpot({ name: text(it, 'name'), lat: num(pt, 'lat')!, lng: num(pt, 'lng')! });
    } catch (e) { setFindErr(errorText(e)); } finally { setFinding(false); }
  };
  // Search pressed without picking a suggestion: the first suggestion, else the map search
  const submit = async () => {
    const t = q.trim(); if (t.length < 2) return;
    if (sugg.length) return pick(sugg[0]);
    setFindErr(''); Keyboard.dismiss(); setFocus(false); setFinding(true);
    try {
      const g = await Api.get('geocode', { q: t });
      setSpot({ name: t, lat: num(g, 'lat')!, lng: num(g, 'lng')! });
    } catch (e) { setFindErr(errorText(e)); } finally { setFinding(false); }
  };
  const nearMe = () => { setSpot(null); setQ(''); setSugg([]); setFindErr(''); Keyboard.dismiss(); setFocus(false); };

  const around = !!(l.data as any)?.around;
  const radius = int(l.data, 'radius_km') || 80;
  const places = objs(l.data, 'places').map((pl) => {
    if (!around) return pl;
    const km = num(pl, 'distance_km') ?? 0;
    return { ...pl, distance_note: km < 1 ? `In ${spot?.name}` : `${km} km from ${spot?.name}` };
  });
  const where = str(obj(l.data, 'destination'), 'name');
  const nearYou = !!(l.data as any)?.near_you;
  const cardW = Math.floor((useWindowDimensions().width - 44) / 2);
  const title = spot ? `Places to visit near ${spot.name}` : nearYou ? 'Places to visit near you' : `Places to visit${where ? ' in ' + where : ''}`;
  const showSugg = focus && q.trim().length >= 2 && sugg.length > 0;
  return (
    <View style={{ flex: 1, backgroundColor: '#F6F8FB' }}>
      <View onLayout={(e) => setHeadH(Math.round(e.nativeEvent.layout.height))}>
      <ColorHeader title={title} sub={places.length ? `${places.length} places · open one for its weather and best time to go` : null} onBack={Nav.back}>
        <View style={[st.row, { gap: 8, marginTop: 4 }]}>
          <View style={[st.row, { flex: 1, paddingLeft: 14, paddingRight: 6, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 0,
            shadowColor: '#7F1D1D', shadowOpacity: 0.22, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 7 }]}>
            <Icon name="search" size={20} color="#B45309" />
            <TextInput value={q} onChangeText={(v) => { setQ(v); setFindErr(''); }} onFocus={() => setFocus(true)} onBlur={() => setTimeout(() => setFocus(false), 200)}
              underlineColorAndroid="transparent" placeholder="Search a town, area or landmark" placeholderTextColor="#5B6474" returnKeyType="search" onSubmitEditing={submit}
              style={[{ flex: 1, marginLeft: 8, fontFamily: Fonts.m, fontSize: 15, color: Brand.Ink, paddingVertical: 11 }, NO_OUTLINE]} accessibilityLabel="Search places to visit by location" />
            {finding ? <ActivityIndicator size="small" color={Brand.Blue} style={{ marginHorizontal: 8 }} />
              : q ? <Pressable onPress={() => { setQ(''); setSugg([]); }} hitSlop={8} style={{ paddingHorizontal: 6 }} accessibilityLabel="Clear search"><Icon name="close" size={18} color={Brand.Muted} /></Pressable> : null}
          </View>
          <Pressable onPress={nearMe} accessibilityRole="button" accessibilityLabel="Places near me" accessibilityState={{ selected: !spot }}
            style={[st.row, { gap: 4, height: 44, paddingHorizontal: 12, borderRadius: 999, borderWidth: 0, backgroundColor: spot ? '#FFFFFF' : Brand.Sun,
              shadowColor: '#7F1D1D', shadowOpacity: 0.22, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 7 }]}>
            <Icon name="my-location" size={17} color={spot ? '#B45309' : '#3A2600'} />
            <Txt k="labelLarge" bold color={spot ? '#92400E' : '#3A2600'}>Near me</Txt>
          </Pressable>
        </View>
      </ColorHeader>
      </View>
      {showSugg ? (
        <View style={{ position: 'absolute', left: 14, right: 14, top: headH + 6, zIndex: 20, borderRadius: 16, backgroundColor: '#fff', paddingVertical: 4, overflow: 'hidden',
          shadowColor: '#0F172A', shadowOpacity: 0.16, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 12 }}>
          {sugg.map((it, i) => (
            <Pressable key={i} onPress={() => pick(it)} accessibilityRole="button" accessibilityLabel={`${text(it, 'name')}, ${text(it, 'address')}`}
              style={({ pressed }) => [st.row, { paddingHorizontal: 14, paddingVertical: 10, backgroundColor: pressed ? '#F1F5F9' : 'transparent' }]}>
              <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: str(it, 'kind') === 'map' ? '#F1F5F9' : '#FFF7E6', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={str(it, 'kind') === 'town' ? 'location-city' : str(it, 'kind') === 'place' ? 'photo-camera' : 'place'} size={18} color={str(it, 'kind') === 'map' ? Brand.Blue : '#B45309'} />
              </View>
              <View style={{ flex: 1, paddingLeft: 10 }}>
                <Txt k="titleSmall" numberOfLines={1}>{text(it, 'name')}</Txt>
                {str(it, 'address') ? <Txt k="bodySmall" color={Brand.Muted} numberOfLines={1}>{text(it, 'address')}</Txt> : null}
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
      {findErr ? <View style={{ paddingHorizontal: 16, paddingTop: 12 }}><Notice text={findErr} /></View> : null}
      {l.loading && !l.data ? <Loading /> : l.error && !l.data ? <ErrorBox message={l.error} onRetry={l.reload} /> : !places.length ? (
        <View style={{ padding: 16, gap: 12 }}>
          <Notice text={spot ? `No places to visit within ${radius} km of ${spot.name} yet. Try a bigger town nearby.` : 'No places to visit around here yet. Search a town above.'} />
          {spot ? <PrimaryButton text="Show places near me" icon="my-location" onPress={nearMe} /> : null}
        </View>
      ) : (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: DOCK_SPACE + 20, gap: 12 }}>
          {chunk(places, 2).map((row, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
              {row.map((pl, j) => <Appear key={j} index={i * 2 + j}><PlaceCard p={pl} style={{ width: cardW }} onPress={() => Nav.navigate(`place/${int(pl, 'id')}`)} /></Appear>)}
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}
