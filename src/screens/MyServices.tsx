/*
 * My services (service providers, and hosts / resort owners who also offer services): each service with how many people
 * looked at its page, the group trips that saved it (who and when), enquiries, and whether it is listed. Add and edit
 * open the website form inside the app.
 */
import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Image } from 'expo-image';
import { Api } from '../core/api';
import { useLoader } from '../core/state';
import { J, int, obj, objs, str, text } from '../core/json';
import { Brand } from '../theme';
import { Appear, BackBar, ErrorBox, Gap, Icon, Loading, OutlineButton, PrimaryButton, Txt, plural, st } from '../ui/kit';
import { DOCK_SPACE } from '../ui/dock';
import { Nav } from '../nav';

const STATE: Record<string, [string, string, string]> = { listed: ['Listed', '#163D3B', '#0B6B3A'], hidden: ['Hidden', '#1A2636', '#6B625D'], waiting: ['Waiting for approval', '#21282F', '#A35C00'] };

function Stat({ icon, n, label }: { icon: string; n: number; label: string }) {
  return (
    <View style={{ flex: 1, borderRadius: 18, backgroundColor: '#211F2F', padding: 10, alignItems: 'center' }}>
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
      <View style={{ borderRadius: 24, backgroundColor: '#0F2038', borderWidth: 1, borderColor: 'rgba(148,163,184,0.16)', padding: 12, marginBottom: 12 }}>
        <View style={st.row}>
          <View style={{ width: 64, height: 64, borderRadius: 16, backgroundColor: Brand.Sky, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
            {str(s, 'image') ? <Image source={{ uri: str(s, 'image')! }} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : <Icon name="storefront" color={Brand.Coral} />}
          </View>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Txt k="titleSmall" numberOfLines={2}>{text(s, 'title')}</Txt>
            <Txt k="labelSmall" color={Brand.Blue} numberOfLines={1}>{text(s, 'category')} · {text(s, 'location')}</Txt>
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
          <View style={[st.row, { marginTop: 8, borderRadius: 14, backgroundColor: '#21222F', padding: 10 }]}>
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
            <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: '#3D1F21', alignItems: 'center', justifyContent: 'center' }}><Txt k="labelSmall" bold color={Brand.Blue}>{text(b, 'name').slice(0, 1)}</Txt></View>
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
  const l = useLoader(() => Api.get('my-services'), []);
  const d = l.data;
  const items = objs(d, 'items'); const t = obj(d, 'totals') || {};
  return (
    <View style={{ flex: 1 }}>
      <BackBar title="My services" onBack={Nav.back} />
      {l.loading && !d ? <Loading /> : l.error ? <View style={{ margin: 16 }}><ErrorBox message={l.error} onRetry={l.reload} /></View> : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: DOCK_SPACE + 20 }}>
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
            <View style={{ borderRadius: 24, backgroundColor: '#0F2038', padding: 18, alignItems: 'center' }}>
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
