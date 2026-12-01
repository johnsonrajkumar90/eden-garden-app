/*
 * The trip's Map tab: the trip location and every place on the plan on one Google map (numbered in the order of the
 * plan, joined by the route), and below it each place with who has finished it. Each traveller taps "I've finished"
 * at a place, so the others can follow; whoever added a place (or made the trip) can delete it.
 */
import React from 'react';
import { Alert, Pressable, View } from 'react-native';
import { J, arr, bool, int, num, obj, objs, str, text } from '../core/json';
import { Brand } from '../theme';
import { Appear, Gap, Icon, OutlineButton, PrimaryButton, Txt, st } from '../ui/kit';
import { WebMap } from '../ui/webmap';
import { SeenLine, TripActivity, markSeen, openGroupUrl } from './Groups';

const GREEN = '#0E9F6E';
const dayLabel = (d: string | null) => {
  if (!d) return 'Any day';
  const t = new Date(d + 'T00:00:00');
  return isNaN(t.getTime()) ? d : t.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
};
const kindIcon = (k: string) => (k === 'booking' ? 'hotel' : k === 'fav' ? 'favorite' : 'place');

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

export function TripMapPanel({ g, onAdd, visit, del }: { g: J; onAdd: () => void; visit: (itemId: number) => void; del: (itemId: number) => void }) {
  const map = obj(g, 'map') || {};
  const pins = objs(g, 'pins').filter((p) => num(p, 'lat') !== null);
  const dest = pins.find((p) => text(p, 'kind') === 'destination') || (arr<number>(g, 'dest').length === 2 ? { lat: arr<number>(g, 'dest')[0], lng: arr<number>(g, 'dest')[1], label: text(g, 'destination') || text(g, 'title'), kind: 'destination' } : null);
  const stops = pins.filter((p) => text(p, 'kind') !== 'destination');
  const members = objs(g, 'members').length || 1;
  const mapPins = [
    ...(dest ? [{ lat: num(dest, 'lat')!, lng: num(dest, 'lng')!, label: 'Trip location: ' + text(dest, 'label'), color: '#7A0C18', big: true }] : []),
    ...stops.map((p, i) => ({ lat: num(p, 'lat')!, lng: num(p, 'lng')!, label: text(p, 'label'), n: String(i + 1), color: bool(p, 'visited') ? GREEN : Brand.Blue })),
  ];
  const doneByMe = stops.filter((p) => bool(p, 'visited')).length;
  // stops grouped by day, numbers kept from the map
  const groups: { day: string | null; list: { p: J; n: number }[] }[] = [];
  stops.forEach((p, i) => {
    const d = str(p, 'day') || null;
    const last = groups[groups.length - 1];
    if (last && last.day === d) last.list.push({ p, n: i + 1 }); else groups.push({ day: d, list: [{ p, n: i + 1 }] });
  });
  const confirmDelete = (p: J) => Alert.alert('Delete this place?', `"${text(p, 'label')}" will be taken off the plan and the map for everyone.`, [
    { text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => del(int(p, 'item_id')) },
  ]);

  return (
    <View style={{ marginHorizontal: 12, borderRadius: 30, backgroundColor: '#fff', padding: 12, borderWidth: 1, borderColor: '#F3E6E1' }}>
      {/* the trip location */}
      <View style={[st.row, { borderRadius: 20, backgroundColor: '#FFF1EE', padding: 12 }]}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#7A0C18', alignItems: 'center', justifyContent: 'center' }}><Icon name="flag" size={20} color="#fff" /></View>
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Txt k="labelSmall" color={Brand.Muted}>Trip location</Txt>
          <Txt k="titleSmall" numberOfLines={1}>{dest ? text(dest, 'label') : 'Not set yet'}</Txt>
        </View>
        {dest ? <Pressable onPress={() => openGroupUrl(`https://www.google.com/maps/dir/?api=1&destination=${num(dest, 'lat')},${num(dest, 'lng')}`)} accessibilityLabel="Directions to the trip location" hitSlop={6}
          style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}><Icon name="directions" size={20} color={Brand.Blue} /></Pressable> : null}
      </View>
      <Gap h={10} />
      {mapPins.length ? <WebMap height={380} pins={mapPins} route /> : (
        <View style={{ height: 200, borderRadius: 24, backgroundColor: '#F7F2EF', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <Icon name="map" size={34} color={Brand.Muted} /><Txt color={Brand.Muted} center style={{ marginTop: 6 }}>Add the places you plan to visit — they show here on the Google map, in order.</Txt>
        </View>
      )}
      <Gap h={10} />
      <PrimaryButton text="Add a place to the map" icon="add-location-alt" onPress={onAdd} />
      <Gap h={8} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {str(map, 'open') ? <OutlineButton text="Google Maps" icon="map" onPress={() => openGroupUrl(text(map, 'open'))} style={{ flex: 1 }} /> : null}
        {str(map, 'route') ? <OutlineButton text="Whole route" icon="route" onPress={() => openGroupUrl(str(map, 'route')!)} style={{ flex: 1 }} /> : null}
      </View>

      {stops.length ? (
        <>
          <Gap h={16} />
          <View style={st.row}>
            <Txt k="titleMedium" style={{ flex: 1 }}>Places on the plan</Txt>
            <View style={{ borderRadius: 50, backgroundColor: doneByMe === stops.length ? GREEN : '#FFF1EE', paddingHorizontal: 10, paddingVertical: 4 }}>
              <Txt k="labelMedium" bold color={doneByMe === stops.length ? '#fff' : Brand.Blue}>You: {doneByMe} of {stops.length} done</Txt>
            </View>
          </View>
          <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 2 }}>Tap “I've finished” when you're done at a place, so everyone knows where the group is.</Txt>
          <Gap h={10} />
          <TripActivity g={g} />
          {groups.map((gr, gi) => (
            <View key={gi}>
              <Txt k="labelLarge" bold color={Brand.Blue} style={{ marginTop: 14, marginBottom: 6 }}>{dayLabel(gr.day)}</Txt>
              {gr.list.map(({ p, n }) => {
                const vs = objs(p, 'visits'); const mine = bool(p, 'visited'); const all = vs.length >= members;
                return (
                  <Appear key={int(p, 'item_id')} index={n} style={{ borderRadius: 20, borderWidth: 1, borderColor: mine ? '#BFE8D6' : '#F1E4DE', backgroundColor: mine ? '#F2FBF7' : '#fff', padding: 12, marginBottom: 8 }}>
                    <View style={st.row}>
                      <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: mine ? GREEN : Brand.Blue, alignItems: 'center', justifyContent: 'center' }}>
                        {mine ? <Icon name="check" size={17} color="#fff" /> : <Txt k="labelMedium" bold color="#fff">{n}</Txt>}
                      </View>
                      <Pressable onPress={() => { markSeen(int(g, 'id'), int(p, 'item_id')); openGroupUrl(`https://www.google.com/maps/search/?api=1&query=${num(p, 'lat')},${num(p, 'lng')}`); }} style={{ flex: 1, marginLeft: 10 }}>
                        <View style={st.row}><Icon name={kindIcon(text(p, 'kind'))} size={14} color={Brand.Muted} /><Txt k="titleSmall" numberOfLines={1} style={{ flex: 1, marginLeft: 4 }}>{text(p, 'label')}</Txt></View>
                        <Txt k="bodySmall" color={Brand.Muted} numberOfLines={1}>{str(p, 'address') || 'Added by ' + text(p, 'by')}</Txt>
                      </Pressable>
                      <Pressable onPress={() => { markSeen(int(g, 'id'), int(p, 'item_id')); openGroupUrl(`https://www.google.com/maps/dir/?api=1&destination=${num(p, 'lat')},${num(p, 'lng')}`); }} hitSlop={6} accessibilityLabel={'Directions to ' + text(p, 'label')} style={{ padding: 6 }}>
                        <Icon name="directions" size={21} color={Brand.Blue} />
                      </Pressable>
                      {bool(p, 'can_delete') ? (
                        <Pressable onPress={() => confirmDelete(p)} hitSlop={6} accessibilityLabel={'Delete ' + text(p, 'label')} style={{ padding: 6 }}>
                          <Icon name="delete-outline" size={21} color={Brand.Muted} />
                        </Pressable>
                      ) : null}
                    </View>
                    <View style={[st.row, { marginTop: 10 }]}>
                      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
                        {vs.length ? <Faces people={vs} /> : null}
                        <Txt k="labelSmall" color={all ? GREEN : Brand.InkSoft} bold={all} style={{ marginLeft: vs.length ? 6 : 0, flex: 1 }} numberOfLines={2}>
                          {all ? 'Everyone has finished' : vs.length ? `${vs.length} of ${members} finished · ${vs.map((x) => (bool(x, 'you') ? 'You' : text(x, 'name').split(' ')[0])).join(', ')}` : 'Nobody has finished yet'}
                        </Txt>
                      </View>
                      <Pressable onPress={() => visit(int(p, 'item_id'))} accessibilityRole="button" accessibilityState={{ checked: mine }} accessibilityLabel={mine ? 'Undo finished' : "I've finished this place"}
                        style={({ pressed }) => [st.row, { borderRadius: 50, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: mine ? GREEN : pressed ? '#FFE1DA' : '#FFF1EE', borderWidth: 1, borderColor: mine ? GREEN : '#F3C9C4' }]}>
                        <Icon name={mine ? 'check-circle' : 'flag'} size={16} color={mine ? '#fff' : Brand.Blue} />
                        <Txt k="labelMedium" bold color={mine ? '#fff' : Brand.Blue} style={{ marginLeft: 4 }}>{mine ? 'Finished' : "I've finished"}</Txt>
                      </Pressable>
                    </View>
                    {vs.length ? <Txt k="labelSmall" color={Brand.Muted} style={{ marginTop: 4 }}>Last: {text(vs[vs.length - 1], 'name')} · {text(vs[vs.length - 1], 'at')}</Txt> : null}
                    <SeenLine item={p} members={members} />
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
