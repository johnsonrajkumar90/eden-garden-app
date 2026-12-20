/*
 * My services (service providers, and hosts / resort owners who also offer services): each service with how many people
 * looked at its page, the group trips that saved it (who and when), enquiries, and whether it is listed. Add and edit
 * open the website form inside the app.
 */
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Image } from 'expo-image';
import { Api } from '../core/api';
import { useLoader } from '../core/state';
import { J, int, obj, objs, str, text } from '../core/json';
import { Brand } from '../theme';
import { Appear, BackBar, ErrorBox, Gap, Icon, Loading, OutlineButton, PrimaryButton, Txt, plural, st } from '../ui/kit';
import { Choice, Field } from '../ui/inputs';
import { ServiceBadges } from './Service';
import { DOCK_SPACE } from '../ui/dock';
import { Nav } from '../nav';

const STATE: Record<string, [string, string, string]> = { listed: ['Listed', '#E8F7EF', '#0B7246'], hidden: ['Hidden', '#EEF1F5', '#4B5563'], waiting: ['Waiting for approval', '#FFF2E0', '#9A5B00'] };

function Stat({ icon, n, label }: { icon: string; n: number; label: string }) {
  return (
    <View style={{ flex: 1, borderRadius: 18, backgroundColor: '#EAE8F8', padding: 10, alignItems: 'center' }}>
      <Icon name={icon} size={20} color={Brand.Blue} />
      <Txt k="titleMedium" bold style={{ marginTop: 2 }}>{n}</Txt>
      <Txt k="labelSmall" color={Brand.InkSoft} center numberOfLines={2}>{label}</Txt>
    </View>
  );
}

function ServiceRow({ s, index }: { s: J; index: number }) {
  const [open, setOpen] = useState(false);
  const stt = obj(s, 'stats') || {};
  const [lbl, bg, fg] = STATE[text(s, 'state')] || STATE.hidden;
  const by = objs(stt, 'added_by');
  return (
    <Appear index={index}>
      <View style={{ borderRadius: 24, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', padding: 12, marginBottom: 12 }}>
        <View style={st.row}>
          <View style={{ width: 64, height: 64, borderRadius: 16, backgroundColor: Brand.Sky, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
            {str(s, 'image') ? <Image source={{ uri: str(s, 'image')! }} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : <Icon name="storefront" color={Brand.Coral} />}
          </View>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Txt k="titleSmall" numberOfLines={2}>{text(s, 'title')}</Txt>
            <Txt k="labelSmall" color={Brand.Blue} numberOfLines={1}>{text(s, 'category')} · {text(s, 'location')}{str(s, 'provider') ? ' · ' + text(s, 'provider') : ''}</Txt>
            <ServiceBadges s={s} />
            <View style={{ alignSelf: 'flex-start', marginTop: 4, borderRadius: 50, backgroundColor: bg, paddingHorizontal: 8, paddingVertical: 2 }}><Txt k="labelSmall" bold color={fg}>{lbl}</Txt></View>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
          <Stat icon="visibility" n={int(stt, 'visitors_30')} label="visitors (30 days)" />
          <Stat icon="groups" n={int(stt, 'trips')} label="group trips saved it" />
          <Stat icon="mail" n={int(s, 'enquiries')} label="enquiries" />
        </View>
        <Txt k="labelSmall" color={Brand.Muted} style={{ marginTop: 6 }}>{plural(int(stt, 'views_30'), 'page view')} in 30 days · {int(stt, 'visitors_all')} visitors in all</Txt>
        {int(stt, 'trips') ? (
          <View style={[st.row, { marginTop: 8, borderRadius: 14, backgroundColor: '#E8E9F7', padding: 10 }]}>
            <Icon name="luggage" size={18} color={Brand.Coral} />
            <Txt k="bodySmall" style={{ marginLeft: 8, flex: 1 }}>
              In {plural(int(stt, 'trips'), 'group trip')} with {plural(int(stt, 'travellers'), 'traveller')} · {int(stt, 'trip_clickers') ? `${int(stt, 'trip_clickers')} opened it from the trip (${plural(int(stt, 'trip_clicks'), 'tap')})` : 'not opened from the trip yet'}
            </Txt>
          </View>
        ) : null}
        {by.length ? (
          <Pressable onPress={() => setOpen(!open)} style={[st.row, { marginTop: 8 }]} accessibilityRole="button">
            <Icon name={open ? 'expand-less' : 'expand-more'} size={20} color={Brand.Blue} />
            <Txt k="labelLarge" color={Brand.Blue}>Who added it to a group trip</Txt>
          </Pressable>
        ) : null}
        {open ? by.map((b, i) => (
          <View key={i} style={[st.row, { paddingVertical: 4, paddingLeft: 6 }]}>
            <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: '#F9E6E7', alignItems: 'center', justifyContent: 'center' }}><Txt k="labelSmall" bold color={Brand.Blue}>{text(b, 'name').slice(0, 1)}</Txt></View>
            <Txt k="bodySmall" style={{ marginLeft: 8, flex: 1 }}>{text(b, 'name')}</Txt>
            <Txt k="labelSmall" color={Brand.Muted}>{text(b, 'when')}</Txt>
          </View>
        )) : null}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
          <OutlineButton text="Edit" icon="edit" onPress={() => Nav.openSite(text(s, 'edit'), 'Edit service')} style={{ flex: 1 }} />
          {text(s, 'state') === 'listed' ? <OutlineButton text="View page" icon="open-in-new" onPress={() => Nav.navigate(`service/${int(s, 'id')}`)} style={{ flex: 1 }} /> : null}
        </View>
      </View>
    </Appear>
  );
}

export function MyServicesScreen() {
  const [q, setQ] = useState(''); const [qd, setQd] = useState('');
  const [loc, setLoc] = useState(''); const [cat, setCat] = useState('');
  useEffect(() => { const t = setTimeout(() => setQd(q.trim()), 350); return () => clearTimeout(t); }, [q]);
  const l = useLoader(() => Api.get('my-services?' + new URLSearchParams({ q: qd, location: loc, category: cat }).toString()), [qd, loc, cat]);
  const [d0, setD0] = useState<J | null>(null);
  useEffect(() => { if (l.data) setD0(l.data); }, [l.data]);
  const d = l.data || d0;
  const admin = !!(d && (d as Record<string, unknown>).is_admin);
  const f = obj(d, 'filters');
  const items = objs(d, 'items'); const t = obj(d, 'totals') || {};
  return (
    <View style={{ flex: 1 }}>
      <BackBar title={admin ? 'Services' : 'My services'} onBack={Nav.back} />
      {l.loading && !d ? <Loading /> : l.error && !d ? <View style={{ margin: 16 }}><ErrorBox message={l.error} onRetry={l.reload} /></View> : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: DOCK_SPACE + 20 }} keyboardShouldPersistTaps="handled">
          {admin ? (
            <View style={{ gap: 8, marginBottom: 12 }}>
              <Field label="Search services" value={q} onChange={setQ} placeholder="Name, provider or place" />
              <View style={[st.row, { gap: 8 }]}>
                <Choice style={{ flex: 1 }} label="Location" value={loc} options={[['', 'All locations'], ...objs(f, 'locations').map((x) => [text(x, 'name'), `${text(x, 'name')} (${int(x, 'count')})`] as [string, string])]} onChange={setLoc} />
                <Choice style={{ flex: 1 }} label="Category" value={cat} options={[['', 'All categories'], ...objs(f, 'categories').map((x) => [text(x, 'name'), `${text(x, 'icon')} ${text(x, 'name')}`] as [string, string])]} onChange={setCat} />
              </View>
              <Txt k="labelMedium" color={Brand.Muted}>{l.loading ? 'Loading…' : plural(items.length, 'service')}</Txt>
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Stat icon="visibility" n={int(t, 'visitors_30')} label="visitors to your services (30 days)" />
            <Stat icon="groups" n={int(t, 'trips')} label="group trips saved your services" />
            <Stat icon="mail" n={int(t, 'enquiries')} label="enquiries" />
          </View>
          {int(t, 'trips') ? <Txt k="bodySmall" color={Brand.InkSoft} style={{ marginTop: 8 }}>{plural(int(t, 'travellers'), 'traveller')} in those trips · {int(t, 'trip_clickers')} opened your services from their trip. You get a notification and an email each time a group trip adds one.</Txt> : null}
          <Gap h={12} />
          <PrimaryButton text="Add a service" icon="add-business" onPress={() => Nav.openSite(text(d, 'add'), 'Add a service')} />
          {int(t, 'enquiries') ? <><Gap h={8} /><OutlineButton text="Enquiries" icon="mail" onPress={() => Nav.openSite(text(d, 'enquiries_page'), 'Enquiries')} /></> : null}
          <Gap h={14} />
          {!items.length ? (
            <View style={{ borderRadius: 24, backgroundColor: '#FFFFFF', padding: 18, alignItems: 'center' }}>
              <Icon name="storefront" size={40} color={Brand.Coral} />
              <Txt k="titleMedium" center style={{ marginTop: 6 }}>Add your first service</Txt>
              <Txt color={Brand.InkSoft} center style={{ marginTop: 4 }}>Cab, guide, restaurant, cooking class, photo shoot — travellers near you find it, save it to their group trips and contact you.</Txt>
            </View>
          ) : items.map((s, i) => <ServiceRow key={int(s, 'id')} s={s} index={i} />)}
        </ScrollView>
      )}
    </View>
  );
}
