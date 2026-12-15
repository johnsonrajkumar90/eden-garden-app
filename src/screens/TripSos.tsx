/*
 * Group SOS: one tap tells everyone in the trip you need help, with where you are (an urgent notification that can't be
 * switched off, and a message in the trip chat). Below it: India's emergency numbers to call straight away, the nearest
 * hospital / police / fuel on Google Maps, and sharing your location with anyone.
 */
import React, { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, Share, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Api, errorText } from '../core/api';
import * as Loc from '../core/location';
import { J } from '../core/json';
import { Brand } from '../theme';
import { Gap, Icon, Notice, Txt, st } from '../ui/kit';
import { Dialog } from '../ui/sheets';
import { townOf } from './RoutePick';

/** India's emergency numbers (free from any phone). */
const NUMBERS: [string, string, string, string][] = [
  ['112', 'All emergencies', 'sos', '#C8102E'], ['108', 'Ambulance', 'local-hospital', '#E0245E'], ['100', 'Police', 'local-police', '#14305E'],
  ['101', 'Fire', 'local-fire-department', '#F0723D'], ['1033', 'Highway help', 'add-road', '#B45309'], ['1091', 'Women helpline', 'woman', '#7C3AED'],
  ['1098', 'Child helpline', 'child-care', '#0891B2'], ['1363', 'Tourist helpline', 'travel-explore', '#13945A'],
];

const call = (n: string) => Linking.openURL('tel:' + n).catch(() => {});

export function SosSheet({ id, onData }: { id: number; onData: (g: J) => void }) {
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [here, setHere] = useState<{ lat: number; lng: number; name: string } | null>(null);
  const where = async () => {
    if (here) return here;
    const r = await Loc.current(10000, true);
    if (r.kind !== 'found') return null;
    const h = { lat: r.lat, lng: r.lng, name: (await townOf(r.lat, r.lng)) || '' };
    setHere(h); return h;
  };
  const alertGroup = async () => {
    setAsk(false); setBusy(true); setErr(null);
    const h = await where();
    try {
      onData(await Api.post(`trip-groups/${id}/sos`, h ? { lat: h.lat, lng: h.lng, place: h.name } : {}));
      setSent(h ? `Everyone in the trip has your SOS${h.name ? ' near ' + h.name : ''}, with your location.` : 'Everyone in the trip has your SOS. Your location was not available — call them too.');
    } catch (e) { setErr(errorText(e)); }
    setBusy(false);
  };
  const near = async (what: string) => {
    const h = await where();
    Linking.openURL(h ? `https://www.google.com/maps/search/${encodeURIComponent(what)}/@${h.lat},${h.lng},14z` : `https://www.google.com/maps/search/${encodeURIComponent(what + ' near me')}`).catch(() => {});
  };
  const shareLoc = async () => {
    const h = await where();
    if (!h) { setErr('Switch on location to share where you are.'); return; }
    Share.share({ message: `I need help${h.name ? ' near ' + h.name : ''}. My location: https://www.google.com/maps/search/?api=1&query=${h.lat},${h.lng}` }).catch(() => {});
  };
  return (
    <View>
      <View style={[st.row, { gap: 10 }]}>
        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFE5E8', alignItems: 'center', justifyContent: 'center' }}><Icon name="sos" size={26} color="#C8102E" /></View>
        <View style={{ flex: 1 }}>
          <Txt k="titleLarge" bold>SOS</Txt>
          <Txt k="bodySmall" color={Brand.InkSoft}>In danger right now? Call 112 first.</Txt>
        </View>
      </View>
      <Gap h={14} />
      <Pressable onPress={() => setAsk(true)} disabled={busy} accessibilityRole="button" accessibilityLabel="Alert everyone in the trip" style={{ borderRadius: 22, overflow: 'hidden' }}>
        <LinearGradient colors={['#8E1230', '#C8102E', '#FF3B3B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.row, { gap: 12, padding: 16 }]}>
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' }}>
            {busy ? <ActivityIndicator color="#fff" /> : <Icon name="campaign" size={28} color="#fff" />}
          </View>
          <View style={{ flex: 1 }}>
            <Txt k="titleMedium" bold color="#fff">Alert my group</Txt>
            <Txt k="bodySmall" color="#FFE3E6">Sends an urgent alert with your location to everyone in this trip</Txt>
          </View>
        </LinearGradient>
      </Pressable>
      {sent ? <><Gap h={10} /><Notice text={sent} tone="ok" /></> : null}
      {err ? <><Gap h={10} /><Notice text={err} tone="bad" /></> : null}

      <Gap h={18} />
      <Txt k="titleMedium">Emergency numbers</Txt>
      <Txt k="labelSmall" color={Brand.Muted} style={{ marginBottom: 8 }}>Free from any phone in India — tap a number to call</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {NUMBERS.map(([n, label, ic, c]) => (
          <Pressable key={n} onPress={() => call(n)} accessibilityRole="button" accessibilityLabel={`Call ${label}, ${n}`}
            style={({ pressed }) => [st.row, { width: '48.5%', gap: 10, borderRadius: 16, backgroundColor: pressed ? c + '22' : '#FFFFFF', borderWidth: 1, borderColor: c + '40', padding: 10 }]}>
            <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: c, alignItems: 'center', justifyContent: 'center' }}><Icon name={ic} size={20} color="#fff" /></View>
            <View style={{ flex: 1 }}>
              <Txt k="titleMedium" bold color={c}>{n}</Txt>
              <Txt k="labelSmall" color={Brand.InkSoft} numberOfLines={2}>{label}</Txt>
            </View>
          </Pressable>
        ))}
      </View>

      <Gap h={18} />
      <Txt k="titleMedium">Nearest help</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
        {([['Hospital', 'local-hospital', 'hospital'], ['Police station', 'local-police', 'police station'], ['Pharmacy', 'medication', 'pharmacy'], ['Fuel / EV', 'local-gas-station', 'petrol pump'], ['Mechanic', 'build', 'car repair']] as const).map(([t, ic, q]) => (
          <Pressable key={t} onPress={() => near(q)} accessibilityRole="link" style={[st.row, { gap: 6, borderRadius: 50, backgroundColor: '#EEF2F8', paddingHorizontal: 12, paddingVertical: 9 }]}>
            <Icon name={ic} size={17} color="#14305E" /><Txt k="labelMedium" bold color="#14305E">{t}</Txt>
          </Pressable>
        ))}
      </View>
      <Gap h={12} />
      <Pressable onPress={shareLoc} accessibilityRole="button" style={[st.row, { gap: 10, borderRadius: 16, backgroundColor: '#F4F6FA', padding: 12 }]}>
        <Icon name="share-location" size={22} color="#C8102E" />
        <View style={{ flex: 1 }}><Txt k="titleSmall">Share my location</Txt><Txt k="labelSmall" color={Brand.Muted}>Send it by WhatsApp, SMS or any app</Txt></View>
        <Icon name="chevron-right" size={20} color={Brand.Muted} />
      </Pressable>
      <Dialog open={ask} onClose={() => setAsk(false)} title="Send SOS to your group?" text="Everyone in this trip gets an urgent alert with where you are."
        actions={[['Cancel', () => setAsk(false), Brand.InkSoft], ['Send SOS', alertGroup, '#C8102E']]} />
    </View>
  );
}

/** The red SOS bar on the trip page. */
export function SosBar({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="SOS — emergency help" style={{ borderRadius: 16, overflow: 'hidden' }}>
      <LinearGradient colors={['#8E1230', '#C8102E', '#FF3B3B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[st.row, { gap: 10, paddingHorizontal: 14, paddingVertical: 10 }]}>
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}><Icon name="sos" size={22} color="#fff" /></View>
        <View style={{ flex: 1 }}>
          <Txt k="titleSmall" bold color="#fff">SOS · Emergency</Txt>
          <Txt k="labelSmall" color="#FFE3E6">Alert your group · call 112, 108, 100</Txt>
        </View>
        <Icon name="chevron-right" size={22} color="#fff" />
      </LinearGradient>
    </Pressable>
  );
}
