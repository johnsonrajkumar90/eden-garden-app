/*
 * FROM → TO for group trips: FROM is where you are (the phone's location) or a place you pick; TO is typed with Google
 * suggestions as you go. Then what is on the way: the categories that have services between the two, and the services
 * themselves in driving order, each with how far it is from your FROM point.
 */
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Api, errorText } from '../core/api';
import { J, arr, bool, int, num, obj, objs, str, text } from '../core/json';
import * as Loc from '../core/location';
import * as Location from 'expo-location';
import { Brand, Fonts } from '../theme';
import { Icon, Press, SponsoredTag, Txt, st } from '../ui/kit';
import { ServiceBadges } from './Service';

export type Spot = { name: string; lat: number; lng: number; sub?: string };

/** The stay or resort booked for this trip (the first one shared with a location), as a TO point — or null. */
export function bookedSpot(g: J | null | undefined): Spot | null {
  for (const it of objs(g, 'items')) {
    if (text(it, 'kind') !== 'booking') continue;
    const c = arr<number>(it, 'coords'); const b = obj(it, 'booking');
    if (c.length === 2) return { name: text(b, 'title') || text(it, 'title') || 'Your stay', lat: c[0], lng: c[1], sub: 'Your booked ' + (text(b, 'kind') === 'resort' ? 'resort' : 'stay') };
  }
  return null;
}

/**
 * Where the trip is going, as a TO point: the booked stay / resort first, otherwise the place where the group was
 * created (saved from the creator's location when the trip was made) — or null.
 */
export function tripSpot(g: J | null | undefined): Spot | null {
  const b = bookedSpot(g);
  if (b) return b;
  const d = arr<number>(g, 'dest');
  return d.length === 2 ? { name: text(g, 'destination') || text(g, 'title') || 'Trip place', lat: d[0], lng: d[1], sub: 'Where the trip was created' } : null;
}

export const kmText = (km: number) => (km < 1 ? `${Math.max(100, Math.round(km * 10) * 100)} m` : `${km < 10 ? km.toFixed(1) : Math.round(km)} km`);

/** The town of a GPS spot from the phone's own map data (Google's on Android), e.g. "RS Puram, Coimbatore" ('' if unknown). */
export async function townOf(lat: number, lng: number): Promise<string> {
  try {
    const a = (await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng }))[0];
    if (!a) return '';
    const parts = [a.district || a.subregion, a.city].filter((x): x is string => !!x && /[a-z]/i.test(x));
    return [...new Set(parts)].join(', ').slice(0, 80) || a.region || '';
  } catch { return ''; }
}

/** Straight-line distance in km. */
export function kmBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const r = Math.PI / 180;
  const x = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(x)));
}

/** A place box: type, Google suggests (places near the other point first), tap one. */
function PlaceSearch({ groupId, near, placeholder, onPick, autoFocus }: { groupId?: number; near?: Spot | null; placeholder: string; onPick: (s: Spot) => void; autoFocus?: boolean }) {
  const [q, setQ] = useState('');
  const [items, setItems] = useState<J[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (q.trim().length < 2) { setItems([]); setErr(null); return; }
    let alive = true;
    const t = setTimeout(async () => {
      setBusy(true);
      try {
        // Google Autocomplete: towns and places as you type (no coordinates yet — fetched for the one picked)
        const r = await Api.get('places/suggest', { q: q.trim(), ...(near ? { lat: near.lat, lng: near.lng } : {}) });
        if (!alive) return;
        setItems(objs(r, 'items').filter((x) => str(x, 'place_id') || num(x, 'lat') !== null)); setErr(str(r, 'error'));
      } catch (e) { if (alive) { setItems([]); setErr(errorText(e)); } }
      if (alive) setBusy(false);
    }, 350);
    return () => { alive = false; clearTimeout(t); };
  }, [q]);
  const pick = async (it: J) => {
    let lat = num(it, 'lat'), lng = num(it, 'lng'); let name = text(it, 'name');
    if ((lat === null || lng === null) && str(it, 'place_id')) {
      setBusy(true); setErr(null);
      try { const p = await Api.get('places/point', { id: str(it, 'place_id')! }); lat = num(p, 'lat'); lng = num(p, 'lng'); name = name || text(p, 'name'); }
      catch (e) { setErr(errorText(e)); }
      setBusy(false);
    }
    if (lat === null || lng === null) return;
    onPick({ name, lat, lng, sub: str(it, 'address') || undefined }); setQ(''); setItems([]);
  };
  return (
    <View>
      <View style={[st.row, { borderRadius: 12, borderWidth: 1.5, borderColor: '#E12435', backgroundColor: '#FFFFFF', paddingHorizontal: 12 }]}>
        <Icon name="search" size={18} color={Brand.Muted} />
        <TextInput value={q} onChangeText={(v) => setQ(v.slice(0, 80))} placeholder={placeholder} placeholderTextColor="#8A94A6" autoFocus={autoFocus} cursorColor="#E12435"
          style={{ flex: 1, paddingVertical: 11, paddingHorizontal: 8, fontFamily: Fonts.regular, fontSize: 15, color: Brand.Ink }} accessibilityLabel={placeholder} />
        {busy ? <ActivityIndicator size="small" color="#E12435" /> : q ? <Pressable onPress={() => setQ('')} hitSlop={8} accessibilityLabel="Clear"><Icon name="close" size={18} color={Brand.Muted} /></Pressable> : null}
      </View>
      {items.length ? (
        <View style={[st.card8, { marginTop: 6, paddingVertical: 4 }]}>
          {items.slice(0, 6).map((it, i) => (
            <Pressable key={str(it, 'place_id') || i} onPress={() => pick(it)}
              style={({ pressed }) => [st.row, { paddingVertical: 10, paddingHorizontal: 12, backgroundColor: pressed ? '#FFF1F2' : 'transparent', borderTopWidth: i ? 1 : 0, borderTopColor: '#F0F2F6' }]}>
              <View style={{ width: 30, height: 30, borderRadius: 9, backgroundColor: '#F3F5F9', alignItems: 'center', justifyContent: 'center' }}><Icon name="place" size={17} color="#E12435" /></View>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Txt k="titleSmall" semi numberOfLines={1}>{text(it, 'name')}</Txt>
                {str(it, 'address') ? <Txt k="labelSmall" color={Brand.Muted} numberOfLines={1}>{str(it, 'address')}</Txt> : null}
              </View>
              <Icon name="north-west" size={16} color={Brand.Muted} />
            </Pressable>
          ))}
          <Txt k="labelSmall" color={Brand.Muted} style={{ textAlign: 'right', paddingHorizontal: 12, paddingVertical: 4 }}>Suggestions from Google</Txt>
        </View>
      ) : err && q.trim().length >= 2 && !busy ? <Txt k="bodySmall" color={Brand.Danger} style={{ marginTop: 6 }}>{err}</Txt> : null}
    </View>
  );
}

/** The FROM / TO card. FROM starts at the phone's location. */
export function RouteBox({ groupId, from, to, onFrom, onTo, toDefault }: { groupId?: number; from: Spot | null; to: Spot | null; onFrom: (s: Spot | null) => void; onTo: (s: Spot | null) => void; toDefault?: Spot | null }) {
  const [editing, setEditing] = useState<'from' | 'to' | null>(to ? null : 'to');
  const [locating, setLocating] = useState(false);
  const [locErr, setLocErr] = useState<string | null>(null);
  const tried = useRef(false);
  const here = async () => {
    setLocating(true); setLocErr(null);
    const r = await Loc.current(15000, true);
    setLocating(false);
    if (r.kind === 'found') {
      onFrom({ name: 'Your current location', lat: r.lat, lng: r.lng });
      if (editing === 'from') setEditing(to ? null : 'to');
      const town = await townOf(r.lat, r.lng);   // show the place's name, not just "current location"
      if (town) onFrom({ name: town, lat: r.lat, lng: r.lng, sub: 'Your current location' });
    } else setLocErr(Loc.locMessage(r));
  };
  useEffect(() => { if (!from && !tried.current) { tried.current = true; here(); } }, []);
  const row = (which: 'from' | 'to', s: Spot | null) => {
    const isFrom = which === 'from';
    return (
      <Pressable onPress={() => setEditing(editing === which ? null : which)} accessibilityRole="button" accessibilityLabel={(isFrom ? 'From ' : 'To ') + (s?.name || 'not set')}
        style={[st.row, { paddingVertical: 10 }]}>
        <View style={{ width: 28, alignItems: 'center' }}>
          {isFrom ? <View style={{ width: 14, height: 14, borderRadius: 7, borderWidth: 3, borderColor: '#13945A', backgroundColor: '#fff' }} /> : <Icon name="location-on" size={22} color="#E12435" />}
        </View>
        <View style={{ flex: 1, marginLeft: 8 }}>
          <Txt k="labelSmall" bold color={Brand.Muted} style={{ letterSpacing: 0.6 }}>{isFrom ? 'FROM' : 'TO'}</Txt>
          {isFrom && locating ? <Txt k="titleSmall" color={Brand.Muted}>Finding where you are…</Txt>
            : <Txt k="titleSmall" semi numberOfLines={1} color={s ? Brand.Ink : Brand.Muted}>{s?.name || (isFrom ? 'Choose a starting point' : 'Where are you going?')}</Txt>}
          {s?.sub ? <Txt k="labelSmall" color={Brand.Muted} numberOfLines={1}>{s.sub}</Txt> : null}
        </View>
        <Icon name={editing === which ? 'expand-less' : 'edit'} size={18} color={Brand.Muted} />
      </Pressable>
    );
  };
  const km = from && to ? kmBetween(from, to) : null;
  return (
    <View style={[st.card8, { paddingHorizontal: 12, paddingVertical: 4 }]}>
      {row('from', from)}
      {editing === 'from' ? (
        <View style={{ paddingBottom: 10 }}>
          <Press onPress={here} style={[st.row, { alignSelf: 'flex-start', borderRadius: 50, backgroundColor: '#E8F7EF', paddingHorizontal: 12, paddingVertical: 7, marginBottom: 8 }]}>
            <Icon name="my-location" size={16} color="#13945A" /><Txt k="labelLarge" bold color="#0B7246" style={{ marginLeft: 5 }}>{locating ? 'Finding you…' : 'Use my current location'}</Txt>
          </Press>
          {locErr ? <Txt k="bodySmall" color={Brand.Danger} style={{ marginBottom: 6 }}>{locErr}</Txt> : null}
          <PlaceSearch groupId={groupId} near={to} placeholder="Or search a starting place" onPick={(s) => { onFrom(s); setEditing(to ? null : 'to'); }} />
        </View>
      ) : null}
      {/* the dotted line between FROM and TO, with the distance */}
      <View style={[st.row, { marginLeft: 13, minHeight: 18 }]}>
        <View style={{ width: 2, height: 18, borderLeftWidth: 2, borderLeftColor: '#CBD2DC', borderStyle: 'dashed' }} />
        {km !== null ? <Txt k="labelSmall" color={Brand.Muted} style={{ marginLeft: 22, flex: 1 }}>about {kmText(km)} as the crow flies</Txt> : <View style={{ flex: 1 }} />}
        {/* swap FROM and TO (Coimbatore → Madurai becomes Madurai → Coimbatore) */}
        <Press onPress={() => { const a = from, b = to; onFrom(b); onTo(a); }} disabled={!from && !to} accessibilityLabel="Swap from and to"
          style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E6E9EF', alignItems: 'center', justifyContent: 'center', marginRight: 4,
            elevation: 2, shadowColor: '#1E2A44', shadowOpacity: 0.12, shadowRadius: 5, shadowOffset: { width: 0, height: 2 } }}>
          <Icon name="swap-vert" size={20} color="#E12435" />
        </Press>
      </View>
      {row('to', to)}
      {editing === 'to' ? (
        <View style={{ paddingBottom: 10 }}>
          <PlaceSearch groupId={groupId} near={from} placeholder="Type a town, area or place" autoFocus={!to} onPick={(s) => { onTo(s); setEditing(null); }} />
          {toDefault && toDefault.name !== to?.name ? (
            <Press onPress={() => { onTo(toDefault); setEditing(null); }} style={[st.row, { alignSelf: 'flex-start', marginTop: 8, borderRadius: 50, backgroundColor: '#FFEDEE', paddingHorizontal: 12, paddingVertical: 7 }]}>
              <Icon name="flag" size={16} color="#E12435" /><Txt k="labelLarge" bold color="#C8102E" style={{ marginLeft: 5 }} numberOfLines={1}>{toDefault.name}</Txt>
            </Press>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** The red "Add" pill; turns green with a tick once added. */
export function AddPill({ state, onPress, label = 'Add' }: { state?: 'adding' | 'added'; onPress: () => void; label?: string }) {
  if (state === 'added') return (
    <View style={[st.row, { borderRadius: 50, backgroundColor: '#E8F7EF', borderWidth: 1, borderColor: '#BFE6D0', paddingHorizontal: 12, paddingVertical: 8 }]}>
      <Icon name="check-circle" size={16} color="#13945A" /><Txt k="labelMedium" bold color="#0B7246" style={{ marginLeft: 4 }}>Added</Txt>
    </View>
  );
  return (
    <Press onPress={onPress} disabled={state === 'adding'} style={{ borderRadius: 50, overflow: 'hidden', elevation: 3, shadowColor: '#C8102E', shadowOpacity: 0.3, shadowRadius: 6, shadowOffset: { width: 0, height: 3 } }} accessibilityLabel={label}>
      <LinearGradient colors={['#C8102E', '#E12435', '#FF5A4E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.4 }} style={[st.row, { paddingHorizontal: 14, paddingVertical: 8 }]}>
        {state === 'adding' ? <ActivityIndicator size="small" color="#fff" /> : <Icon name="add" size={17} color="#fff" />}
        <Txt k="labelMedium" bold color="#fff" style={{ marginLeft: 3, letterSpacing: 0.3 }}>{label}</Txt>
      </LinearGradient>
    </Press>
  );
}

/** What is on the way: categories with counts, then the services (nearest to FROM first). */
export function ServicesOnRoute({ from, to, added, onAdd }: { from: Spot | null; to: Spot | null; added: Record<number, 'adding' | 'added'>; onAdd: (s: J) => void }) {
  const [cat, setCat] = useState('');
  const [list, setList] = useState<J[] | null>(null);
  const [around, setAround] = useState<J[]>([]);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!to) { setList(null); return; }
    let alive = true;
    setErr(null); setList(null);
    const q = from ? { lat: from.lat, lng: from.lng, to_lat: to.lat, to_lng: to.lng, corridor: 12 } : { lat: to.lat, lng: to.lng, radius: 30 };
    Api.get('experiences', { ...q, category: cat })
      .then((r) => { if (!alive) return; setList(objs(r, 'items')); if (!cat) setAround(objs(r, 'around')); })
      .catch((e) => { if (alive) { setList([]); setErr(errorText(e)); } });
    return () => { alive = false; };
  }, [from?.lat, from?.lng, to?.lat, to?.lng, cat]);
  if (!to) return <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 10 }}>Choose where you are going to see the services on the way.</Txt>;
  return (
    <View style={{ marginTop: 14 }}>
      <Txt k="titleMedium" bold>On the way{from ? '' : ` around ${to.name}`}</Txt>
      <Txt k="bodySmall" color={Brand.Muted}>{from ? `TripArro services between ${from.name} and ${to.name}` : 'TripArro services within 30 km'}</Txt>
      {around.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingTop: 10 }}>
          {[{ category: '', count: around.reduce((a, x) => a + (int(x, 'count') || 0), 0) } as J, ...around].map((c) => {
            const k = text(c, 'category'); const on = cat === k;
            return (
              <Pressable key={k || 'all'} onPress={() => setCat(k)} style={[st.row, { borderRadius: 50, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: on ? '#FFEDEE' : '#FFFFFF', borderWidth: 1, borderColor: on ? '#E12435' : '#DCE1E8' }]}>
                <Txt k="labelLarge" bold={on} color={on ? '#C8102E' : Brand.Ink}>{k || 'All'}</Txt>
                <View style={{ marginLeft: 6, minWidth: 20, borderRadius: 10, backgroundColor: on ? '#E12435' : '#EEF1F5', paddingHorizontal: 5, alignItems: 'center' }}><Txt k="labelSmall" bold color={on ? '#fff' : Brand.InkSoft}>{int(c, 'count')}</Txt></View>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
      {err ? <Txt k="bodySmall" color={Brand.Danger} style={{ marginTop: 8 }}>{err}</Txt> : null}
      <View style={{ marginTop: 10 }}>
        {list === null ? <ActivityIndicator color="#E12435" style={{ marginVertical: 18 }} />
          : !list.length ? (
            <View style={{ borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: '#DCE1E8', padding: 14 }}>
              <Txt color={Brand.InkSoft}>No TripArro services on this route yet{cat ? ` in ${cat}` : ''}.</Txt>
            </View>
          ) : list.slice(0, 40).map((s) => {
            const sid = int(s, 'id'); const km = num(s, 'km');
            const cats = arr<string>(s, 'categories').length ? arr<string>(s, 'categories') : [text(s, 'category')];
            return (
              <View key={sid} style={[st.row, st.card8, { padding: 8, marginBottom: 8 }, bool(s, 'sponsored') ? { borderColor: '#F5C451', backgroundColor: '#FFFDF5' } : null]}>
                <View style={{ width: 64, height: 64, borderRadius: 12, backgroundColor: '#F3F5F9', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
                  {str(s, 'image') ? <Image source={{ uri: str(s, 'image')! }} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : <Icon name="storefront" color="#E12435" />}
                </View>
                <View style={{ flex: 1, paddingHorizontal: 10 }}>
                  {bool(s, 'sponsored') ? <SponsoredTag style={{ marginBottom: 3 }} /> : null}
                  <Txt k="titleSmall" bold numberOfLines={1}>{text(s, 'title')}</Txt>
                  <Txt k="labelSmall" semi color="#C8102E" numberOfLines={1}>{cats.join(' · ')}</Txt>
                  <View style={[st.row, { marginTop: 3 }]}>
                    <Icon name="place" size={12} color={Brand.Muted} />
                    <Txt k="labelSmall" color={Brand.Muted} numberOfLines={1} style={{ flexShrink: 1, marginLeft: 2 }}>{text(s, 'location')}</Txt>
                    {km !== null ? <Txt k="labelSmall" bold color="#0B7246" style={{ marginLeft: 6 }}>· {kmText(km)}</Txt> : null}
                  </View>
                  <ServiceBadges s={s} />
                </View>
                <AddPill state={added[sid]} onPress={() => onAdd(s)} />
              </View>
            );
          })}
      </View>
    </View>
  );
}
