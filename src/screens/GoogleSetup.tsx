/**
 * Hosts, resort owners and service owners: link each stay, resort or service to your own Google Business profile,
 * so its Google rating and latest Google reviews show on the listing. Find the business by name (or paste a Google Maps
 * link / place ID), use one business for all listings, go back to the map's place, or hide Google reviews.
 * Server: api/host/google-reviews (Google is read with TripArro's server key only).
 */
import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { Image } from 'expo-image';
import { Api, errorText } from '../core/api';
import { useLoader } from '../core/state';
import { J, bool, int, num, obj, objs, str, text } from '../core/json';
import { Brand } from '../theme';
import { ColorHeader, Gap, Icon, Notice, OutlineButton, PrimaryButton, Txt, st } from '../ui/kit';
import { Field } from '../ui/inputs';
import { Nav } from '../nav';
import { DOCK_SPACE } from '../ui/dock';

const card = { backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E9EDF3', padding: 14, shadowColor: '#0B1D38', shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 } as const;
const KIND: Record<string, string> = { stay: 'Stay', resort: 'Resort', service: 'Service' };
const keyOf = (l: J) => text(l, 'type') + ':' + int(l, 'id');

export function GoogleSetupScreen() {
  const l = useLoader(() => Api.get('host/google-reviews'), []);
  const [items, setItems] = useState<J[] | null>(null);
  const list = items ?? objs(l.data, 'items');
  const [pick, setPick] = useState<string | null>(null);   // the listing to link
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<J[] | null>(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const target = list.find((x) => keyOf(x) === pick) || null;

  const change = async (body: Record<string, unknown>, ok: string) => {
    setBusy(String(body.action) + (body.all ? 'all' : '') + String(body.id)); setMsg(null);
    try { const r = await Api.post('host/google-reviews', body); setItems(objs(r, 'items')); setMsg({ t: ok, ok: true }); setHits(null); }
    catch (e) { setMsg({ t: errorText(e), ok: false }); }
    finally { setBusy(''); }
  };
  const search = async () => {
    const v = q.trim();
    if (/place_?id[:=]|^[A-Za-z0-9_-]{20,}$/.test(v)) {   // a pasted place ID or Google Maps link
      if (!target) { setMsg({ t: 'Pick the listing first: tap "Link a business" on it.', ok: false }); return; }
      return change({ action: 'link', type: text(target, 'type'), id: int(target, 'id'), place: v }, 'Linked — this listing now shows your Google reviews.');
    }
    if (v.length < 3) return;
    setBusy('search'); setMsg(null);
    try { const r = await Api.post('host/google-reviews/search', { q: v }); setHits(objs(r, 'results')); }
    catch (e) { setMsg({ t: errorText(e), ok: false }); }
    finally { setBusy(''); }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#F6F8FB' }}>
      <ColorHeader title="Google reviews" sub="Show your Google Business reviews on TripArro" onBack={Nav.back} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: DOCK_SPACE }} keyboardShouldPersistTaps="handled">
        <View style={[card, st.row, { gap: 12, alignItems: 'flex-start' }]}>
          <View style={{ width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: '#E3E7EE', alignItems: 'center', justifyContent: 'center' }}><Txt bold style={{ fontSize: 22, lineHeight: 26, color: '#4285F4' }}>G</Txt></View>
          <View style={{ flex: 1 }}>
            <Txt k="titleSmall">Link your Google business</Txt>
            <Txt k="bodySmall" color={Brand.InkSoft} style={{ marginTop: 2 }}>Guests then see your Google rating and latest Google reviews on your listing, next to your TripArro reviews. After a guest reviews you on TripArro, we open your Google "Write a review" page for them — only they can post it.</Txt>
          </View>
        </View>
        <Gap h={12} />
        {msg ? <><Notice text={msg.t} tone={msg.ok ? 'ok' : 'bad'} /><Gap h={10} /></> : null}

        <View style={card}>
          <Txt k="titleSmall">{target ? `Find the Google business for ${text(target, 'title')}` : 'Find your Google business'}</Txt>
          <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 2 }}>Business name and town, as on Google Maps — or paste its Google Maps link.</Txt>
          <Field label="Business name and town" value={q} onChange={setQ} placeholder="e.g. Hill View Villa Ooty" onSubmit={search} maxLength={200} />
          <Gap h={8} />
          <PrimaryButton text="Search Google" icon="search" loading={busy === 'search'} disabled={q.trim().length < 3} onPress={search} />
          {hits ? (
            <View style={{ gap: 8, marginTop: 12 }}>
              {!hits.length ? <Txt color={Brand.Muted}>Google found nothing for that. Try the name with its town.</Txt> : null}
              {hits.map((h) => (
                <View key={text(h, 'place_id')} style={{ borderWidth: 1, borderColor: '#E9EDF3', borderRadius: 14, padding: 12 }}>
                  <Txt k="titleSmall">{text(h, 'name')}</Txt>
                  <Txt k="bodySmall" color={Brand.Muted}>{text(h, 'address')}</Txt>
                  <Txt k="bodySmall" style={{ marginTop: 2 }}>{num(h, 'rating') ? `★ ${num(h, 'rating')!.toFixed(1)} · ${int(h, 'count').toLocaleString('en-IN')} Google ratings` : 'No Google ratings yet'}</Txt>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                    <PrimaryButton text={target ? 'Link to this listing' : 'Pick a listing below'} disabled={!target} loading={busy.startsWith('link') && !busy.includes('all')} style={{ flex: 1 }}
                      onPress={() => target && change({ action: 'link', type: text(target, 'type'), id: int(target, 'id'), place: text(h, 'place_id') }, 'Linked — this listing now shows your Google reviews.')} />
                    <OutlineButton text="All my listings" style={{ flex: 1 }} onPress={() => change({ action: 'link', type: 'stay', id: 0, all: true, place: text(h, 'place_id') }, 'Linked — all your listings now show reviews from this Google business.')} />
                  </View>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        <Gap h={16} />
        <Txt k="titleMedium">Your listings</Txt>
        <Gap h={8} />
        {l.loading && !list.length ? <Txt color={Brand.Muted}>Loading…</Txt> : null}
        {!l.loading && !list.length ? <Txt color={Brand.Muted}>You have no stays, resorts or services yet.</Txt> : null}
        <View style={{ gap: 10 }}>
          {list.map((x) => {
            const g = obj(x, 'google'); const sel = keyOf(x) === pick; const src = text(x, 'source');
            return (
              <View key={keyOf(x)} style={[card, sel ? { borderColor: '#C8102E', borderWidth: 2 } : null]}>
                <View style={[st.row, { gap: 12 }]}>
                  {str(x, 'image') ? <Image source={{ uri: str(x, 'image')! }} style={{ width: 52, height: 52, borderRadius: 12 }} contentFit="cover" /> : <View style={{ width: 52, height: 52, borderRadius: 12, backgroundColor: '#EEF1F6' }} />}
                  <View style={{ flex: 1 }}>
                    <Txt k="titleSmall" numberOfLines={1}>{text(x, 'title')}</Txt>
                    <Txt k="labelSmall" color={Brand.Muted}>{KIND[text(x, 'type')]}{bool(x, 'on') ? '' : ' · Google reviews hidden'}</Txt>
                    {g ? (
                      <Pressable onPress={() => Linking.openURL(text(g, 'url')).catch(() => {})}>
                        <Txt k="bodySmall" style={{ marginTop: 2 }}><Txt k="bodySmall" color="#F2B01E">★ </Txt>{(num(g, 'rating') || 0).toFixed(1)} · {int(g, 'count').toLocaleString('en-IN')} Google ratings</Txt>
                        <Txt k="labelSmall" color={Brand.Muted}>{src === 'business' ? 'Your Google business' : 'The Google place from its map'}{text(g, 'name') ? ' · ' + text(g, 'name') : ''}</Txt>
                      </Pressable>
                    ) : <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 2 }}>{src === 'none' ? 'Not linked to Google yet' : 'Linked — the rating shows once Google answers'}</Txt>}
                  </View>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                  <PrimaryButton text={sel ? 'Search above' : src === 'business' ? 'Change' : 'Link a business'} icon="link" style={{ flex: 1 }} onPress={() => { setPick(keyOf(x)); setHits(null); if (!q) setQ(text(x, 'title')); }} />
                  {src === 'business' ? <OutlineButton text="Map place" onPress={() => change({ action: 'map', type: text(x, 'type'), id: int(x, 'id') }, 'This listing now uses the Google place from its map.')} /> : null}
                  {str(x, 'place_id') ? <OutlineButton text={bool(x, 'on') ? 'Hide' : 'Show'} icon={bool(x, 'on') ? 'visibility-off' : 'visibility'}
                    onPress={() => change({ action: bool(x, 'on') ? 'off' : 'on', type: text(x, 'type'), id: int(x, 'id') }, bool(x, 'on') ? 'Google reviews are hidden on this listing.' : 'Google reviews show on this listing again.')} /> : null}
                </View>
              </View>
            );
          })}
        </View>
        <Gap h={10} />
        <View style={[st.row, { gap: 6 }]}><Icon name="info-outline" size={16} color={Brand.Muted} /><Txt k="labelSmall" color={Brand.Muted} style={{ flex: 1 }}>Reviews from Google are shown exactly as Google gives them.</Txt></View>
      </ScrollView>
    </View>
  );
}
