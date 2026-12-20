/*
 * Restaurants and cafés near a place, from Google: photo cards with rating, reviews, price, open now and distance.
 * Tap a card for Google Maps; [onSave] (group trips) adds it to the trip's favourites.
 */
import * as Loc from '../core/location';
import { townOf } from './RoutePick';
import React, { ReactNode, useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Api } from '../core/api';
import { Nav } from '../nav';
import { OrderBadge, ServiceBadges } from './Service';
import { useLoader } from '../core/state';
import { J, bool, int, num, obj, objs, str, text } from '../core/json';
import { Brand } from '../theme';
import { Appear, Icon, Press, Txt, st } from '../ui/kit';
import { Shimmer } from '../ui/cards';

const compact = (n: number) => (n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : String(n));

export function RestaurantsRow({ lat, lng, title = 'Restaurants nearby', onSave, group, place }: { lat: number; lng: number; title?: string; place?: ReactNode; onSave?: (r: J) => Promise<boolean> | void; group?: number }) {
  const [kind, setKind] = useState('restaurant');
  const l = useLoader(() => Api.get('places/restaurants', { lat, lng, kind, radius: 4000, ...(group ? { group } : {}) }), [lat, lng, kind, group]);
  const d = l.data;
  if (d && !bool(d, 'google') && !l.loading) return null;   // Google isn't set up on this website: nothing to show
  if (!d && !l.loading) return null;                          // signed out, or the website could not answer
  const items = objs(d, 'items');
  return (
    <View>
      <View style={[st.row, { flexWrap: 'wrap', rowGap: 4 }]}><Icon name="restaurant" size={20} color={Brand.Blue} /><Txt k="titleMedium">  {title}</Txt>{place ? <View style={{ marginLeft: 8, flexShrink: 1 }}>{place}</View> : null}</View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingTop: 8 }}>
        {[['restaurant', 'Restaurants'], ['veg', 'Pure veg'], ['cafe', 'Cafés & bakeries']].map(([v, t]) => (
          <Pressable key={v} onPress={() => setKind(v)} style={{ borderRadius: 50, backgroundColor: kind === v ? '#E12435' : Brand.Sky, paddingHorizontal: 14, paddingVertical: 7 }}><Txt k="labelLarge" color={kind === v ? '#FFFFFF' : Brand.InkSoft}>{t}</Txt></Pressable>
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingTop: 10, paddingBottom: 6 }}>
        {!d || l.loading ? [0, 1, 2].map((i) => <Shimmer key={i} style={{ width: 220, height: 250, borderRadius: 22 }} />)
          : !items.length ? (
            <View style={{ width: 280, borderRadius: 18, backgroundColor: '#E8E8F8', padding: 14 }}>
              <Txt k="bodySmall" color={Brand.InkSoft}>{str(d, 'error') || 'Nothing found close by.'}</Txt>
              {str(d, 'error') ? <Pressable onPress={() => l.reload()} accessibilityRole="button" style={{ alignSelf: 'flex-start', marginTop: 8, borderRadius: 50, backgroundColor: Brand.Blue, paddingHorizontal: 14, paddingVertical: 7 }}><Txt k="labelLarge" color="#fff">Try again</Txt></Pressable> : null}
            </View>
          )
          : items.slice(0, 12).map((r, i) => <RestaurantCard key={i} r={r} index={i} onSave={onSave} />)}
      </ScrollView>
      {items.length ? <Txt k="labelSmall" color={Brand.Muted} style={{ marginTop: 6 }}>{str(d, 'source') === 'osm' ? 'Places from OpenStreetMap — open one for photos on Google Maps' : 'Results, ratings and photos from Google'}</Txt> : null}
      {str(d, 'admin_note') ? <Txt k="labelSmall" color="#B45309" style={{ marginTop: 4 }}>{str(d, 'admin_note')}</Txt> : null}
    </View>
  );
}

function RestaurantCard({ r, index, onSave }: { r: J; index: number; onSave?: (r: J) => Promise<boolean> | void }) {
  const [state, setState] = useState<'' | 'adding' | 'added'>('');
  const [photoOk, setPhotoOk] = useState(true);
  const open = r.open_now === undefined || r.open_now === null ? null : bool(r, 'open_now');
  const add = async () => {
    if (!onSave || state) return;
    setState('adding');
    const ok = await onSave(r);
    setState(ok === false ? '' : 'added');
  };
  return (
    <Appear index={index}>
      <Press card onPress={() => { if (bool(r, 'triparro') && int(r, 'service_id')) { Nav.navigate(`service/${int(r, 'service_id')}`); return; } const u = str(r, 'maps_url'); if (u) Linking.openURL(u).catch(() => {}); }}
        style={{ width: 220, borderRadius: 22, backgroundColor: '#FFFFFF', borderWidth: bool(r, 'triparro') ? 2 : 1, borderColor: bool(r, 'triparro') ? Brand.Sun : Brand.Line, overflow: 'hidden' }}>
        <View style={{ height: 140, backgroundColor: Brand.Sky, alignItems: 'center', justifyContent: 'center' }}>
          {str(r, 'photo_url') && photoOk ? <Image source={{ uri: str(r, 'photo_url')! }} onError={() => setPhotoOk(false)} transition={200} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} contentFit="cover" accessibilityLabel={text(r, 'name')} />
            : <View style={{ alignItems: 'center' }}><Icon name={/caf|coffee|bakery/i.test(text(r, 'type')) ? 'local-cafe' : 'restaurant'} size={40} color={Brand.Coral} /><Txt k="labelSmall" color={Brand.Muted} style={{ marginTop: 4 }}>No photo yet</Txt></View>}
          <LinearGradient colors={['transparent', 'transparent', '#00000088']} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
          {bool(r, 'triparro') ? <View style={{ position: 'absolute', top: 8, right: 8, borderRadius: 50, backgroundColor: Brand.Sun, paddingHorizontal: 8, paddingVertical: 3 }}><Txt k="labelSmall" bold color="#826217">On TripArro</Txt></View> : null}
          {str(r, 'order_url') ? <View style={{ position: 'absolute', left: 8, bottom: 8 }}><OrderBadge solid /></View> : null}
          {open !== null ? <View style={{ position: 'absolute', top: 8, left: 8, borderRadius: 50, backgroundColor: open ? '#008A5AE6' : '#5B5B5BCC', paddingHorizontal: 8, paddingVertical: 3 }}><Txt k="labelSmall" bold color="#fff">{open ? 'Open now' : 'Closed now'}</Txt></View> : null}
          {str(r, 'km') ? <Txt k="labelSmall" color="#FFFFFF" style={{ position: 'absolute', right: 8, bottom: 8 }}>{str(r, 'km')} km</Txt> : null}
          {text(r, 'photo_credit') && photoOk ? <Text numberOfLines={1} style={{ position: 'absolute', left: 8, bottom: 8, width: 130, color: '#FFFFFFCC', fontSize: 9 }}>{text(r, 'photo_credit')}</Text> : null}
        </View>
        <View style={{ padding: 12 }}>
          <Txt k="titleSmall" numberOfLines={1}>{text(r, 'name')}</Txt>
          <View style={[st.row, { marginTop: 2 }]}>
            {num(r, 'rating') !== null ? <><Icon name="star" size={15} color="#F2B01E" /><Txt k="labelMedium" semi> {num(r, 'rating')}{int(r, 'reviews') > 0 ? ` (${compact(int(r, 'reviews'))})` : ''}</Txt></> : null}
            {int(r, 'price') > 0 ? <Txt k="labelMedium" color={Brand.InkSoft}>  ·  {'₹'.repeat(int(r, 'price'))}</Txt> : null}
          </View>
          <Txt k="labelSmall" color={Brand.Blue} numberOfLines={1}>{text(r, 'type')}</Txt>
          {obj(r, 'hours_now') || obj(r, 'food') ? <ServiceBadges s={r} /> : null}
          <Txt k="labelSmall" color={Brand.Muted} numberOfLines={2} style={{ minHeight: 30 }}>{text(r, 'address')}</Txt>
          {onSave ? (
            <Pressable onPress={add} disabled={!!state} accessibilityRole="button" accessibilityLabel={state === 'added' ? 'Added to favourites and the map' : 'Add to favourites and the map'}
              style={({ pressed }) => [st.row, { marginTop: 8, justifyContent: 'center', borderRadius: 50, paddingVertical: 8, backgroundColor: state === 'added' ? '#E0FFF5' : pressed ? Brand.CoralDark : Brand.Blue }]}>
              <Icon name={state === 'added' ? 'check-circle' : 'add-location-alt'} size={17} color="#fff" />
              <Txt k="labelLarge" bold color="#fff" style={{ marginLeft: 5 }}>{state === 'added' ? 'Added' : state === 'adding' ? 'Adding…' : 'Add'}</Txt>
            </Pressable>
          ) : null}
          {state === 'added' ? <Txt k="labelSmall" color="#0B7246" center style={{ marginTop: 4 }}>In favourites and on the map</Txt> : null}
        </View>
      </Press>
    </Appear>
  );
}

/**
 * "Where to eat" around where you are now (the trip's Ready to go / on the way page): asks for the phone's location,
 * shows the place name (e.g. "RS Puram, Coimbatore") next to the heading, and lists places to eat there.
 * If location is off or not allowed, it uses the trip's destination instead and says so.
 */
export function EatNearMe({ fallback }: { fallback?: { lat: number; lng: number; name: string } | null }) {
  const [spot, setSpot] = useState<{ lat: number; lng: number; name: string; here: boolean } | null>(null);
  const [busy, setBusy] = useState(true);
  const locate = React.useCallback(async (ask: boolean) => {
    setBusy(true);
    const r = await Loc.current(15000, ask);
    if (r.kind === 'found') {
      setSpot({ lat: r.lat, lng: r.lng, name: '', here: true });
      const n = await townOf(r.lat, r.lng);
      setSpot({ lat: r.lat, lng: r.lng, name: n || 'Your location', here: true });
    } else if (fallback) setSpot({ ...fallback, here: false });
    setBusy(false);
  }, [fallback?.lat, fallback?.lng]);
  React.useEffect(() => { locate(true); }, [locate]);
  if (!spot) return busy ? <View style={[st.row, { gap: 8 }]}><Icon name="my-location" size={18} color="#C8102E" /><Txt k="bodySmall" color={Brand.Muted}>Finding where you are…</Txt></View> : null;
  const pill = (
    <Pressable onPress={() => locate(true)} accessibilityRole="button" accessibilityLabel={spot.here ? 'Your location: ' + spot.name + '. Tap to refresh' : 'Use my location'}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 50, backgroundColor: spot.here ? '#FFEAEC' : '#EEF2F8', paddingHorizontal: 10, paddingVertical: 4 }}>
      <Icon name={spot.here ? 'my-location' : 'place'} size={14} color={spot.here ? '#C8102E' : '#14305E'} />
      <Txt k="labelSmall" bold color={spot.here ? '#C8102E' : '#14305E'} numberOfLines={1} style={{ flexShrink: 1 }}>{busy ? 'Locating…' : spot.here ? spot.name || 'Your location' : `${spot.name} · use my location`}</Txt>
    </Pressable>
  );
  return <RestaurantsRow lat={spot.lat} lng={spot.lng} title="Where to eat" place={pill} />;
}
