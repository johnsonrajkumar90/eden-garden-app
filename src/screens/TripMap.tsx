/*
 * The trip's Map tab: the trip location and every place on the plan on one Google map (numbered in the order of the
 * plan, joined by the route), and below it each place with who has finished it. Each traveller taps "I've finished"
 * at a place, so the others can follow; only the trip's owner can take a place off the map.
 */
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { J, arr, bool, int, num, obj, objs, str, text } from '../core/json';
import { Brand } from '../theme';
import { Appear, Gap, Icon, Txt, st } from '../ui/kit';
import { WebMap } from '../ui/webmap';
import { markSeen, openGroupUrl } from './Groups';
import { DayHeader, HeroButton, TabHero } from './TripUi';
import * as Loc from '../core/location';
import { kmBetween, kmText, townOf } from './RoutePick';
import { ServiceBadges } from './Service';

/** About how long to get there by road from a straight-line distance (roads wind: ×1.3; slower in town). */
function etaText(km: number): string {
  const road = km * 1.3;
  const min = Math.max(2, Math.round((road / (road < 8 ? 22 : road < 40 ? 35 : 48)) * 60));
  return min < 60 ? `~${min} min` : `~${Math.floor(min / 60)} h${min % 60 ? ' ' + (min % 60) + ' min' : ''}`;
}

const GREEN = '#13945A';

function Faces({ people, size = 24 }: { people: J[]; size?: number }) {
  const shown = people.slice(0, 5);
  return (
    <View style={{ flexDirection: 'row', height: size, width: size + Math.max(0, shown.length - 1) * size * 0.6 }}>
      {shown.map((p, i) => (
        <View key={i} style={{ position: 'absolute', left: i * size * 0.6, width: size, height: size, borderRadius: size / 2, backgroundColor: bool(p, 'you') ? GREEN : '#F9E6E7', borderWidth: 2, borderColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center' }}>
          <Txt k="labelSmall" bold color={bool(p, 'you') ? '#fff' : Brand.Blue} style={{ fontSize: size * 0.42 }}>{text(p, 'initial')}</Txt>
        </View>
      ))}
    </View>
  );
}

const TEAL = '#14917C';

export function TripMapPanel({ g, onAdd, visit, unmap }: { g: J; onAdd: () => void; visit: (itemId: number) => void; unmap: (itemId: number) => void }) {
  const map = obj(g, 'map') || {};
  const allPins = objs(g, 'pins').filter((p) => num(p, 'lat') !== null);
  // every trip plan in this trip: tap one to see only its road on the map
  const plans = objs(g, 'items').filter((x) => text(x, 'kind') === 'plan' && obj(x, 'plan')).map((x) => obj(x, 'plan')!);
  const [only, setOnly] = useState<string | null>(null);
  const pins = only ? allPins.filter((p) => str(p, 'plan') === only || text(p, 'kind') === 'destination') : allPins;
  const dest = pins.find((p) => text(p, 'kind') === 'destination') || (arr<number>(g, 'dest').length === 2 ? { lat: arr<number>(g, 'dest')[0], lng: arr<number>(g, 'dest')[1], label: text(g, 'destination') || text(g, 'title'), kind: 'destination' } : null);
  const stops = pins.filter((p) => text(p, 'kind') !== 'destination');
  const members = objs(g, 'members').length || 1;
  const mapPins = [
    ...(dest ? [{ lat: num(dest, 'lat')!, lng: num(dest, 'lng')!, label: 'Trip location: ' + text(dest, 'label'), color: '#78212A', big: true }] : []),
    ...stops.map((p, i) => ({ lat: num(p, 'lat')!, lng: num(p, 'lng')!, label: text(p, 'label'), n: String(i + 1), color: bool(p, 'visited') ? GREEN : Brand.Blue })),
  ];
  // stops grouped by day, numbers kept from the map
  const groups: { day: string | null; list: { p: J; n: number }[] }[] = [];
  stops.forEach((p, i) => {
    const d = str(p, 'day') || null;
    const last = groups[groups.length - 1];
    if (last && last.day === d) last.list.push({ p, n: i + 1 }); else groups.push({ day: d, list: [{ p, n: i + 1 }] });
  });
  const days = Array.from(new Set(stops.map((p) => str(p, 'day')).filter(Boolean))).sort() as string[];
  // taking a favourite off the map only unticks it: it stays in Places (Favourite places) for everyone
  const confirmUnmap = (p: J) => Alert.alert('Take this off the map?', `"${text(p, 'label')}" stays in Places — tick it there to put it back on the map.`, [
    { text: 'Cancel', style: 'cancel' }, { text: 'Take off the map', onPress: () => unmap(int(p, 'item_id')) },
  ]);
  const finished = stops.filter((p) => bool(p, 'visited')).length;
  // where you are now: stops nearest to you first, each with km and about how long to reach it
  const [here, setHere] = useState<{ lat: number; lng: number; name: string } | null>(null);
  const [locating, setLocating] = useState(false);
  const [order, setOrder] = useState<'near' | 'plan'>('near');
  const locate = async (ask: boolean) => {
    setLocating(true);
    const r = await Loc.current(15000, ask);
    if (r.kind === 'found') { setHere({ lat: r.lat, lng: r.lng, name: '' }); const n = await townOf(r.lat, r.lng); setHere({ lat: r.lat, lng: r.lng, name: n || 'Your location' }); }
    setLocating(false);
  };
  useEffect(() => { locate(false); }, []);   // only if location is already allowed; the button asks
  const kmTo = (p: J) => (here ? kmBetween(here, { lat: num(p, 'lat')!, lng: num(p, 'lng')! }) : null);
  const near = here && order === 'near';
  const shownGroups = near
    ? [{ day: null as string | null, list: stops.map((p, i) => ({ p, n: i + 1 })).sort((a, b) => (Number(bool(a.p, 'visited')) - Number(bool(b.p, 'visited'))) || (kmTo(a.p)! - kmTo(b.p)!)) }]
    : groups;
  const isOwner = bool(g, 'owner');   // only the trip's owner takes places off the map

  return (
    <View style={{ marginHorizontal: 16 }}>
      <TabHero colors={['#2BB5A0', '#14917C', '#0B6E5E']} emoji="🗺️" title="Trip map"
        sub={`${dest ? text(dest, 'label') : 'No trip location yet'} · ${stops.length} ${stops.length === 1 ? 'stop' : 'stops'}${finished ? ` · ${finished} finished by you` : ''}`}
        actions={<>
          {dest ? <HeroButton icon="directions" label="Directions to the trip location" color={TEAL} onPress={() => openGroupUrl(`https://www.google.com/maps/dir/?api=1&destination=${num(dest, 'lat')},${num(dest, 'lng')}`)} /> : null}
          <HeroButton icon="add" label="Add a trip plan to the map" color={TEAL} onPress={onAdd} />
        </>} />
      {plans.length ? (
        <View style={{ marginTop: 14 }}>
          <View style={[st.row, { marginBottom: 8 }]}>
            <Txt k="titleMedium" bold style={{ flex: 1 }}>Trip plans</Txt>
            <Txt k="labelMedium" color={Brand.Muted}>{plans.length} on this trip</Txt>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 4 }}>
            <Pressable onPress={() => setOnly(null)} accessibilityRole="button" accessibilityState={{ selected: !only }}
              style={[st.card8, { width: 120, padding: 12, justifyContent: 'center', borderColor: !only ? TEAL : '#E6E9EF', borderWidth: !only ? 2 : 1 }]}>
              <Icon name="layers" size={22} color={TEAL} />
              <Txt k="titleSmall" bold style={{ marginTop: 6 }}>Everything</Txt>
              <Txt k="labelSmall" color={Brand.Muted}>{allPins.length} pins</Txt>
            </Pressable>
            {plans.map((p) => {
              const on = only === text(p, 'title');
              const stopsN = objs(obj(p, 'schedule'), 'stops').length;
              return (
                <Pressable key={int(p, 'id')} onPress={() => setOnly(on ? null : text(p, 'title'))} accessibilityRole="button" accessibilityState={{ selected: on }}
                  style={[st.card8, { width: 210, padding: 12, borderColor: on ? TEAL : '#E6E9EF', borderWidth: on ? 2 : 1 }]}>
                  <View style={st.row}>
                    <View style={{ width: 30, height: 30, borderRadius: 9, backgroundColor: '#E6F6F3', alignItems: 'center', justifyContent: 'center' }}><Icon name="route" size={17} color={TEAL} /></View>
                    <Txt k="titleSmall" bold numberOfLines={1} style={{ flex: 1, marginLeft: 8 }}>{text(p, 'title')}</Txt>
                  </View>
                  <Txt k="labelMedium" color={Brand.InkSoft} numberOfLines={1} style={{ marginTop: 6 }}>{text(p, 'from')} → {text(p, 'to')}</Txt>
                  <View style={[st.row, { marginTop: 4, gap: 8 }]}>
                    <Txt k="labelSmall" bold color={TEAL}>{Math.round(num(p, 'km') || 0)} km</Txt>
                    {stopsN ? <Txt k="labelSmall" color={Brand.Muted}>{stopsN} stop{stopsN === 1 ? '' : 's'}</Txt> : null}
                    {str(obj(p, 'schedule'), 'depart') ? <Txt k="labelSmall" color={Brand.Muted} numberOfLines={1}>{new Date(str(obj(p, 'schedule'), 'depart')!).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</Txt> : null}
                  </View>
                </Pressable>
              );
            })}
            <Pressable onPress={onAdd} accessibilityRole="button" style={{ width: 120, borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#9BD3C8', backgroundColor: '#F2FBF9', alignItems: 'center', justifyContent: 'center', padding: 12 }}>
              <Icon name="add-road" size={22} color={TEAL} /><Txt k="labelMedium" bold color={TEAL} center style={{ marginTop: 4 }}>New plan</Txt>
            </Pressable>
          </ScrollView>
        </View>
      ) : null}
      <Gap h={12} />
      {mapPins.length ? (
        <View style={{ borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: '#E6E9EF', shadowColor: '#1E2A44', shadowOpacity: 0.16, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 4, backgroundColor: '#FFFFFF' }}>
          <WebMap height={340} pins={here ? [...mapPins, { lat: here.lat, lng: here.lng, label: 'You are here', color: '#2563EB' }] : mapPins} route radius={0} />
          <View pointerEvents="box-none" style={{ position: 'absolute', left: 10, right: 10, bottom: 10, flexDirection: 'row', gap: 8 }}>
            {str(map, 'open') ? <MapPill icon="map" label="Google Maps" onPress={() => openGroupUrl(text(map, 'open'))} /> : null}
            {str(map, 'route') ? <MapPill icon="route" label="Whole route" onPress={() => openGroupUrl(str(map, 'route')!)} /> : null}
          </View>
        </View>
      ) : (
        <Pressable onPress={onAdd} style={{ height: 200, borderRadius: 26, borderWidth: 2, borderStyle: 'dashed', borderColor: '#E6F7FA', backgroundColor: '#E4F4FC', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <Icon name="add-road" size={34} color={TEAL} /><Txt color={Brand.InkSoft} center style={{ marginTop: 6 }}>Add a trip plan, or tick favourite places in Places — they show here on the Google map, in order.</Txt>
        </Pressable>
      )}

      {stops.length ? (
        <>
          <Gap h={18} />
          <Txt k="titleMedium">{near ? 'Stops nearest to you' : 'Stops in order'}</Txt>
          <Txt k="bodySmall" color={Brand.InkSoft} style={{ marginTop: 2, marginBottom: 8 }}>{near ? 'Closest first from where you are now. Km is straight-line; the time is about how long by road.' : 'Trip plans and the places ticked in Places. Taking a place off the map keeps it in Places.'}</Txt>
          {/* where you are + how to arrange the stops */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
            <Pressable onPress={() => locate(true)} accessibilityRole="button" accessibilityLabel={here ? 'Your location: ' + here.name + '. Tap to refresh' : 'Use my location'}
              style={[st.row, { gap: 5, borderRadius: 50, backgroundColor: here ? '#FFEAEC' : '#EEF2F8', paddingHorizontal: 12, paddingVertical: 7, maxWidth: '100%' }]}>
              <Icon name="my-location" size={15} color={here ? '#C8102E' : '#14305E'} />
              <Txt k="labelMedium" bold color={here ? '#C8102E' : '#14305E'} numberOfLines={1} style={{ flexShrink: 1 }}>{locating ? 'Finding you…' : here ? here.name || 'Your location' : 'Use my location'}</Txt>
            </Pressable>
            {here ? <View style={{ flexDirection: 'row', gap: 6 }}>{(['near', 'plan'] as const).map((o) => (
              <Pressable key={o} onPress={() => setOrder(o)} accessibilityRole="button" accessibilityState={{ selected: order === o }}
                style={{ borderRadius: 50, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: order === o ? '#0B1D38' : '#FFFFFF', borderWidth: 1, borderColor: order === o ? '#0B1D38' : '#E2E8F0' }}>
                <Txt k="labelMedium" bold color={order === o ? '#FFFFFF' : Brand.InkSoft}>{o === 'near' ? 'Nearest first' : 'Plan order'}</Txt>
              </Pressable>
            ))}</View> : null}
          </View>
          {shownGroups.map((gr, gi) => (
            <View key={gi}>
              {near ? null : <DayHeader day={gr.day} n={gr.day ? days.indexOf(gr.day) + 1 : null} start={str(g, 'start_date')} anyText="Visit any time" count={`${gr.list.length} ${gr.list.length === 1 ? 'stop' : 'stops'}`} color={TEAL} />}
              {gr.list.map(({ p, n }, i) => {
                const vs = objs(p, 'visits'); const mine = bool(p, 'visited'); const all = vs.length >= members;
                const last = i === gr.list.length - 1;
                const isFav = text(p, 'kind') === 'fav';
                return (
                  <Appear key={`${int(p, 'item_id')}-${n}`} index={n} style={{ flexDirection: 'row' }}>
                    {/* the route rail */}
                    <View style={{ width: 36, alignItems: 'center' }}>
                      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: mine ? GREEN : isFav ? '#E0245E' : TEAL, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#E2E8F0', zIndex: 1,
                        shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2 }}>
                        {mine ? <Icon name="check" size={16} color="#FFFFFF" /> : <Txt k="labelMedium" bold color="#fff">{n}</Txt>}
                      </View>
                      {!last ? <View style={{ position: 'absolute', top: 30, bottom: -2, width: 3, borderRadius: 2, backgroundColor: '#CFE9E3' }} /> : null}
                    </View>
                    <View style={{ flex: 1, marginLeft: 10, marginBottom: 12, borderRadius: 20, backgroundColor: mine ? '#F0FAF5' : '#FFFFFF', borderWidth: 1, borderColor: mine ? '#BFE6D0' : '#E6E9EF', padding: 12 }}>
                      <View style={st.row}>
                        <Pressable onPress={() => { markSeen(int(g, 'id'), int(p, 'item_id')); openGroupUrl(`https://www.google.com/maps/search/?api=1&query=${num(p, 'lat')},${num(p, 'lng')}`); }} style={{ flex: 1 }}>
                          <Txt k="titleSmall" numberOfLines={1}>{text(p, 'label')}</Txt>
                          <View style={[st.row, { marginTop: 1 }]}>
                            <Icon name={isFav ? 'favorite' : 'route'} size={12} color={isFav ? '#E0245E' : TEAL} />
                            <Txt k="labelSmall" color={Brand.Muted} numberOfLines={1} style={{ marginLeft: 4, flex: 1 }}>{isFav ? 'Favourite place' : str(p, 'plan') || 'Trip plan'}{str(p, 'address') && str(p, 'address') !== text(p, 'label') ? ' · ' + str(p, 'address') : ''}</Txt>
                          </View>
                          {kmTo(p) !== null ? (
                            <View style={[st.row, { marginTop: 5, gap: 6 }]}>
                              <View style={[st.row, { gap: 3, borderRadius: 50, backgroundColor: '#EEF4FF', paddingHorizontal: 8, paddingVertical: 3 }]}><Icon name="near-me" size={12} color="#14305E" /><Txt k="labelSmall" bold color="#14305E">{kmText(kmTo(p)!)}</Txt></View>
                              <View style={[st.row, { gap: 3, borderRadius: 50, backgroundColor: '#FFF4E5', paddingHorizontal: 8, paddingVertical: 3 }]}><Icon name="schedule" size={12} color="#8A4B00" /><Txt k="labelSmall" bold color="#8A4B00">{etaText(kmTo(p)!)}</Txt></View>
                            </View>
                          ) : null}
                          {obj(p, 'hours_now') || obj(p, 'food') ? <ServiceBadges s={p} /> : null}
                        </Pressable>
                        <Pressable onPress={() => { markSeen(int(g, 'id'), int(p, 'item_id')); openGroupUrl(`https://www.google.com/maps/dir/?api=1&destination=${num(p, 'lat')},${num(p, 'lng')}`); }} hitSlop={6} accessibilityLabel={'Directions to ' + text(p, 'label')}
                          style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#E4F3FC', alignItems: 'center', justifyContent: 'center', marginLeft: 6 }}>
                          <Icon name="directions" size={19} color={TEAL} />
                        </Pressable>
                        {isOwner && isFav ? (
                          <Pressable onPress={() => confirmUnmap(p)} hitSlop={6} accessibilityLabel={'Take ' + text(p, 'label') + ' off the map (it stays in Places)'}
                            style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#E6EDFA', alignItems: 'center', justifyContent: 'center', marginLeft: 6 }}>
                            <Icon name="wrong-location" size={18} color={Brand.InkSoft} />
                          </Pressable>
                        ) : null}
                      </View>
                      {bool(p, 'plan_stop') ? null : (
                        <View style={[st.row, { marginTop: 10 }]}>
                          {vs.length ? <Faces people={vs} size={22} /> : null}
                          <Txt k="labelSmall" color={all ? GREEN : Brand.InkSoft} bold={all} style={{ marginLeft: vs.length ? 6 : 0, flex: 1 }} numberOfLines={2}>
                            {all ? 'Everyone has finished' : vs.length ? `${vs.length} of ${members} finished` : 'Nobody has finished yet'}
                          </Txt>
                          <Pressable onPress={() => visit(int(p, 'item_id'))} accessibilityRole="button" accessibilityState={{ checked: mine }} accessibilityLabel={mine ? 'Undo finished' : "I've finished this place"}
                            style={({ pressed }) => [st.row, { borderRadius: 50, paddingHorizontal: 11, paddingVertical: 6, backgroundColor: mine ? GREEN : pressed ? '#E5FBFB' : '#E4F3FC' }]}>
                            <Icon name={mine ? 'check-circle' : 'flag'} size={15} color={mine ? '#fff' : TEAL} />
                            <Txt k="labelMedium" bold color={mine ? '#fff' : TEAL} style={{ marginLeft: 4 }}>{mine ? 'Finished' : "I've finished"}</Txt>
                          </Pressable>
                        </View>
                      )}
                    </View>
                  </Appear>
                );
              })}
            </View>
          ))}
        </>
      ) : null}
    </View>
  );
}

function MapPill({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [st.row, { borderRadius: 50, backgroundColor: pressed ? '#E4F3FB' : '#FFFFFF', paddingHorizontal: 13, paddingVertical: 8,
      shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 3 }]}>
      <Icon name={icon} size={16} color={TEAL} /><Txt k="labelMedium" bold color={Brand.Ink} style={{ marginLeft: 5 }}>{label}</Txt>
    </Pressable>
  );
}
