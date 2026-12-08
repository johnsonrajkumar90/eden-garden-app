/*
 * The trip's Map tab: the trip location and every place on the plan on one Google map (numbered in the order of the
 * plan, joined by the route), and below it each place with who has finished it. Each traveller taps "I've finished"
 * at a place, so the others can follow; whoever added a place (or made the trip) can delete it.
 */
import React, { ReactNode } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { J, arr, bool, int, num, obj, objs, str, text } from '../core/json';
import { Brand } from '../theme';
import { Appear, Gap, Icon, Txt, st } from '../ui/kit';
import { WebMap } from '../ui/webmap';
import { markSeen, openGroupUrl } from './Groups';

const GREEN = '#0E9F6E';

function Faces({ people, size = 24 }: { people: J[]; size?: number }) {
  const shown = people.slice(0, 5);
  return (
    <View style={{ flexDirection: 'row', height: size, width: size + Math.max(0, shown.length - 1) * size * 0.6 }}>
      {shown.map((p, i) => (
        <View key={i} style={{ position: 'absolute', left: i * size * 0.6, width: size, height: size, borderRadius: size / 2, backgroundColor: bool(p, 'you') ? GREEN : '#FFE1DA', borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
          <Txt k="labelSmall" bold color={bool(p, 'you') ? '#fff' : Brand.Blue} style={{ fontSize: size * 0.42 }}>{text(p, 'initial')}</Txt>
        </View>
      ))}
    </View>
  );
}

/** The coloured card at the top of the Plan, Places and Map tabs: an emoji badge, the title, one line of summary, its buttons. */
export function TabHero({ colors, emoji, title, sub, actions, children }: { colors: [string, string, string]; emoji: string; title: string; sub: string; actions?: ReactNode; children?: ReactNode }) {
  return (
    <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 26, padding: 16, overflow: 'hidden' }}>
      <View pointerEvents="none" style={{ position: 'absolute', right: -40, top: -50, width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(255,255,255,0.13)' }} />
      <View pointerEvents="none" style={{ position: 'absolute', right: 40, bottom: -60, width: 110, height: 110, borderRadius: 55, backgroundColor: 'rgba(255,255,255,0.08)' }} />
      <View style={st.row}>
        <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.24)', alignItems: 'center', justifyContent: 'center' }}><Txt style={{ fontSize: 24, lineHeight: 30 }}>{emoji}</Txt></View>
        <View style={{ flex: 1, marginLeft: 12, marginRight: 6 }}>
          <Txt k="titleLarge" color="#fff">{title}</Txt>
          <Txt k="bodySmall" color="rgba(255,255,255,0.9)" numberOfLines={2}>{sub}</Txt>
        </View>
        {actions}
      </View>
      {children}
    </LinearGradient>
  );
}

/** A round white button on a TabHero. */
export function HeroButton({ icon, label, color, onPress }: { icon: string; label: string; color: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={4}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, marginLeft: 8, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.92 : 1 }],
        shadowColor: '#000', shadowOpacity: 0.16, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 3 })}>
      <Icon name={icon} size={23} color={color} />
    </Pressable>
  );
}

/** A day heading in the Plan and Map lists: "Day 2" pill (counted from the trip's first day), the weekday and date, how many things. */
export function DayHeader({ day, n, start, count, anyText = 'No day set', color = Brand.Blue }: { day: string | null; n: number | null; start?: string | null; count: string; anyText?: string; color?: string }) {
  const t = day ? new Date(day + 'T00:00:00') : null;
  const ok = t && !isNaN(t.getTime());
  const s0 = start ? new Date(start + 'T00:00:00') : null;
  if (ok && s0 && !isNaN(s0.getTime()) && t! >= s0) n = Math.round((t!.getTime() - s0.getTime()) / 86400000) + 1;
  return (
    <View style={[st.row, { marginTop: 6, marginBottom: 10 }]}>
      <View style={{ borderRadius: 50, backgroundColor: ok ? color : Brand.InkSoft, paddingHorizontal: 12, paddingVertical: 5 }}>
        <Txt k="labelMedium" bold color="#fff">{ok && n ? `Day ${n}` : 'Any day'}</Txt>
      </View>
      <Txt k="titleSmall" style={{ marginLeft: 10, flex: 1 }} numberOfLines={1}>{ok ? t!.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' }) : anyText}</Txt>
      <Txt k="labelMedium" color={Brand.Muted}>{count}</Txt>
    </View>
  );
}

const TEAL = '#0B8A72';

export function TripMapPanel({ g, onAdd, visit, unmap }: { g: J; onAdd: () => void; visit: (itemId: number) => void; unmap: (itemId: number) => void }) {
  const map = obj(g, 'map') || {};
  const pins = objs(g, 'pins').filter((p) => num(p, 'lat') !== null);
  const dest = pins.find((p) => text(p, 'kind') === 'destination') || (arr<number>(g, 'dest').length === 2 ? { lat: arr<number>(g, 'dest')[0], lng: arr<number>(g, 'dest')[1], label: text(g, 'destination') || text(g, 'title'), kind: 'destination' } : null);
  const stops = pins.filter((p) => text(p, 'kind') !== 'destination');
  const members = objs(g, 'members').length || 1;
  const mapPins = [
    ...(dest ? [{ lat: num(dest, 'lat')!, lng: num(dest, 'lng')!, label: 'Trip location: ' + text(dest, 'label'), color: '#7A0C18', big: true }] : []),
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

  return (
    <View style={{ marginHorizontal: 16 }}>
      <TabHero colors={['#34C3A4', '#12957D', '#0A6B60']} emoji="🗺️" title="Trip map"
        sub={`${dest ? text(dest, 'label') : 'No trip location yet'} · ${stops.length} ${stops.length === 1 ? 'stop' : 'stops'}${finished ? ` · ${finished} finished by you` : ''}`}
        actions={<>
          {dest ? <HeroButton icon="directions" label="Directions to the trip location" color={TEAL} onPress={() => openGroupUrl(`https://www.google.com/maps/dir/?api=1&destination=${num(dest, 'lat')},${num(dest, 'lng')}`)} /> : null}
          <HeroButton icon="add" label="Add a trip plan to the map" color={TEAL} onPress={onAdd} />
        </>} />
      <Gap h={12} />
      {mapPins.length ? (
        <View style={{ borderRadius: 26, overflow: 'hidden', borderWidth: 3, borderColor: '#fff', shadowColor: '#0A6B60', shadowOpacity: 0.16, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 4, backgroundColor: '#fff' }}>
          <WebMap height={340} pins={mapPins} route radius={0} />
          <View pointerEvents="box-none" style={{ position: 'absolute', left: 10, right: 10, bottom: 10, flexDirection: 'row', gap: 8 }}>
            {str(map, 'open') ? <MapPill icon="map" label="Google Maps" onPress={() => openGroupUrl(text(map, 'open'))} /> : null}
            {str(map, 'route') ? <MapPill icon="route" label="Whole route" onPress={() => openGroupUrl(str(map, 'route')!)} /> : null}
          </View>
        </View>
      ) : (
        <Pressable onPress={onAdd} style={{ height: 200, borderRadius: 26, borderWidth: 2, borderStyle: 'dashed', borderColor: '#9FD9C8', backgroundColor: '#F1FBF7', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <Icon name="add-road" size={34} color={TEAL} /><Txt color={Brand.InkSoft} center style={{ marginTop: 6 }}>Add a trip plan, or tick favourite places in Places — they show here on the Google map, in order.</Txt>
        </Pressable>
      )}

      {stops.length ? (
        <>
          <Gap h={18} />
          <Txt k="titleMedium">Stops in order</Txt>
          <Txt k="bodySmall" color={Brand.InkSoft} style={{ marginTop: 2, marginBottom: 8 }}>Trip plans and the places ticked in Places. Taking a place off the map keeps it in Places.</Txt>
          {groups.map((gr, gi) => (
            <View key={gi}>
              <DayHeader day={gr.day} n={gr.day ? days.indexOf(gr.day) + 1 : null} start={str(g, 'start_date')} anyText="Visit any time" count={`${gr.list.length} ${gr.list.length === 1 ? 'stop' : 'stops'}`} color={TEAL} />
              {gr.list.map(({ p, n }, i) => {
                const vs = objs(p, 'visits'); const mine = bool(p, 'visited'); const all = vs.length >= members;
                const last = i === gr.list.length - 1;
                const isFav = text(p, 'kind') === 'fav';
                return (
                  <Appear key={`${int(p, 'item_id')}-${n}`} index={n} style={{ flexDirection: 'row' }}>
                    {/* the route rail */}
                    <View style={{ width: 36, alignItems: 'center' }}>
                      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: mine ? GREEN : isFav ? '#E0245E' : TEAL, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#fff', zIndex: 1,
                        shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2 }}>
                        {mine ? <Icon name="check" size={16} color="#fff" /> : <Txt k="labelMedium" bold color="#fff">{n}</Txt>}
                      </View>
                      {!last ? <View style={{ position: 'absolute', top: 30, bottom: -2, width: 3, borderRadius: 2, backgroundColor: '#CDEFE5' }} /> : null}
                    </View>
                    <View style={{ flex: 1, marginLeft: 10, marginBottom: 12, borderRadius: 20, backgroundColor: mine ? '#F0FAF5' : '#fff', borderWidth: 1, borderColor: mine ? '#BFE8D6' : '#EFE7E3', padding: 12 }}>
                      <View style={st.row}>
                        <Pressable onPress={() => { markSeen(int(g, 'id'), int(p, 'item_id')); openGroupUrl(`https://www.google.com/maps/search/?api=1&query=${num(p, 'lat')},${num(p, 'lng')}`); }} style={{ flex: 1 }}>
                          <Txt k="titleSmall" numberOfLines={1}>{text(p, 'label')}</Txt>
                          <View style={[st.row, { marginTop: 1 }]}>
                            <Icon name={isFav ? 'favorite' : 'route'} size={12} color={isFav ? '#E0245E' : TEAL} />
                            <Txt k="labelSmall" color={Brand.Muted} numberOfLines={1} style={{ marginLeft: 4, flex: 1 }}>{isFav ? 'Favourite place' : str(p, 'plan') || 'Trip plan'}{str(p, 'address') && str(p, 'address') !== text(p, 'label') ? ' · ' + str(p, 'address') : ''}</Txt>
                          </View>
                        </Pressable>
                        <Pressable onPress={() => { markSeen(int(g, 'id'), int(p, 'item_id')); openGroupUrl(`https://www.google.com/maps/dir/?api=1&destination=${num(p, 'lat')},${num(p, 'lng')}`); }} hitSlop={6} accessibilityLabel={'Directions to ' + text(p, 'label')}
                          style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#E6F6F1', alignItems: 'center', justifyContent: 'center', marginLeft: 6 }}>
                          <Icon name="directions" size={19} color={TEAL} />
                        </Pressable>
                        {bool(p, 'can_delete') && isFav ? (
                          <Pressable onPress={() => confirmUnmap(p)} hitSlop={6} accessibilityLabel={'Take ' + text(p, 'label') + ' off the map (it stays in Places)'}
                            style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#F6F1EF', alignItems: 'center', justifyContent: 'center', marginLeft: 6 }}>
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
                            style={({ pressed }) => [st.row, { borderRadius: 50, paddingHorizontal: 11, paddingVertical: 6, backgroundColor: mine ? GREEN : pressed ? '#D9F2E9' : '#E6F6F1' }]}>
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
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [st.row, { borderRadius: 50, backgroundColor: pressed ? '#EAF7F2' : '#fff', paddingHorizontal: 13, paddingVertical: 8,
      shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 3 }]}>
      <Icon name={icon} size={16} color={TEAL} /><Txt k="labelMedium" bold color={Brand.Ink} style={{ marginLeft: 5 }}>{label}</Txt>
    </Pressable>
  );
}
