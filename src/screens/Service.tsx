/*
 * A service (cab, guide, restaurant, cooking class…) inside the app — never sends the guest to the website:
 * photos, what it is, the price list, timings and languages, where it is on the map with directions, and how to
 * reach the provider. While the provider has a plan the phone / WhatsApp / email / website are shown; otherwise the
 * guest sends a call-back request from here. More services and stays nearby follow.
 */
import React, { useEffect, useState } from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { Api, errorText } from '../core/api';
import { useLoader, useSession } from '../core/state';
import { J, arr, bool, int, num, objs, str, text } from '../core/json';
import { Brand } from '../theme';
import { Appear, ErrorBox, Gap, Icon, Loading, Notice, OutlineButton, Press, PrimaryButton, RoundAction, SectionTitle, Stars, Txt, money, shareLink, st } from '../ui/kit';
import { Field } from '../ui/inputs';
import { GridRow, RED_GRAD, chunk } from '../ui/cards';
import { HeroGallery } from '../ui/detail';
import { openMaps } from '../ui/sheets';
import { WebMap } from '../ui/webmap';
import { Nav, intParam, useParams } from '../nav';
import { DOCK_SPACE } from '../ui/dock';

const waLink = (n: string) => { const d = n.replace(/\D/g, ''); return 'https://wa.me/' + (d.length === 10 ? '91' + d : d); };

export default function ServiceScreen() {
  const id = intParam(useParams().id);
  const l = useLoader(() => Api.get(`services/${id}`), [id]);
  const s = l.data;
  useEffect(() => { if (id) Api.post('visit', { kind: 'service', id }).catch(() => {}); }, [id]);   // the provider sees how many people looked
  if (!s) return <View style={{ flex: 1, paddingTop: 60 }}>{l.loading ? <Loading /> : <ErrorBox message={l.error || 'Could not load this service.'} onRetry={l.reload} />}</View>;

  const photos = objs(s, 'photos').map((x) => str(x, 'url')).filter(Boolean) as string[];
  if (!photos.length && str(s, 'image')) photos.push(str(s, 'image')!);
  const c = arr<number>(s, 'coords');
  const contact = (s as any).contact as Record<string, string> | null;
  const prices = objs(s, 'price_list');
  const more = objs(s, 'more');
  const stays = objs(s, 'stays_nearby');
  const includes = arr<string>(s, 'includes');
  const facts: [string, string, string][] = ([['schedule', 'Timings', str(s, 'hours')], ['timer', 'Duration', str(s, 'duration')], ['translate', 'Languages', str(s, 'languages')], ['person', 'Provided by', str(s, 'provider')]] as [string, string, string | null][])
    .filter((f) => !!f[2]) as [string, string, string][];
  const actions = (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <RoundAction icon="arrow-back" label="Back" onPress={Nav.back} />
      <View style={{ flex: 1 }} />
      <RoundAction icon="share" label="Share" onPress={() => shareLink(text(s, 'title'), Api.url(text(s, 'url')))} />
    </View>
  );

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: DOCK_SPACE + 10 }}>
      {photos.length ? <HeroGallery urls={photos} actions={actions} /> : (
        <LinearGradient colors={RED_GRAD as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.5 }} style={{ height: 200, padding: 12 }}>
          {actions}
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Icon name="room-service" size={64} color="#fff" /></View>
        </LinearGradient>
      )}
      <View style={{ padding: 16 }}>
        <Appear><View style={[st.row, { gap: 8 }]}>
          <View style={{ borderRadius: 50, backgroundColor: '#FFF1EE', paddingHorizontal: 10, paddingVertical: 3 }}><Txt k="labelMedium" bold color={Brand.Blue}>{text(s, 'category')}</Txt></View>
          {num(s, 'rating') !== null ? <Stars rating={num(s, 'rating')} /> : null}
        </View></Appear>
        <Appear index={1}><Txt k="headlineSmall" style={{ marginTop: 6 }}>{text(s, 'title')}</Txt></Appear>
        <Appear index={2} style={[st.row, { marginTop: 4 }]}>
          <Icon name="place" size={16} color={Brand.Blue} /><Txt k="bodySmall" color={Brand.InkSoft} style={{ flex: 1 }}> {[str(s, 'address'), text(s, 'location')].filter(Boolean).join(' · ')}</Txt>
        </Appear>
        {num(s, 'from_price') !== null ? <Appear index={3}><Txt k="titleMedium" color={Brand.Blue} style={{ marginTop: 8 }}>From {money(num(s, 'from_price'))}</Txt></Appear> : null}

        {/* reach the provider */}
        <Gap h={14} />
        <Appear index={4}>{contact ? <ContactCard c={contact} title={text(s, 'title')} /> : <EnquiryCard id={id} provider={str(s, 'provider')} />}</Appear>

        {str(s, 'description') ? <><Gap h={18} /><Txt k="titleMedium">About</Txt><Txt color={Brand.InkSoft} style={{ marginTop: 6, lineHeight: 22 }}>{str(s, 'description')}</Txt></> : null}

        {facts.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
            {facts.map(([icon, label, v], i) => (
              <Appear key={label} index={i} style={{ flexBasis: '47%', flexGrow: 1 }}>
                <View style={{ borderRadius: 18, backgroundColor: '#FFF6F2', padding: 12, borderWidth: 1, borderColor: '#F6E2DB' }}>
                  <View style={st.row}><Icon name={icon} size={16} color={Brand.Coral} /><Txt k="labelSmall" color={Brand.Muted} style={{ marginLeft: 4 }}>{label}</Txt></View>
                  <Txt k="bodyMedium" semi style={{ marginTop: 2 }}>{v}</Txt>
                </View>
              </Appear>
            ))}
          </View>
        ) : null}

        {includes.length ? (
          <>
            <Gap h={18} /><Txt k="titleMedium">What's included</Txt>
            {includes.map((x, i) => <View key={i} style={[st.row, { marginTop: 6 }]}><Icon name="check-circle" size={18} color={Brand.Teal} /><Txt style={{ marginLeft: 8, flex: 1 }}>{x}</Txt></View>)}
          </>
        ) : null}

        {prices.length ? (
          <>
            <Gap h={18} /><Txt k="titleMedium">Price list</Txt>
            {prices.map((g, gi) => (
              <Appear key={gi} index={gi} style={{ marginTop: 10, borderRadius: 20, borderWidth: 1, borderColor: Brand.Line, backgroundColor: '#fff', overflow: 'hidden' }}>
                {str(g, 'category') ? <View style={{ backgroundColor: '#FFF6F2', paddingHorizontal: 14, paddingVertical: 8 }}><Txt k="labelLarge" bold color={Brand.Blue}>{str(g, 'category')}</Txt></View> : null}
                {objs(g, 'items').map((it, i) => (
                  <View key={i} style={[st.row, { paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: '#F4ECE8' }]}>
                    <Txt style={{ flex: 1 }}>{text(it, 'name')}</Txt>
                    <Txt semi>{num(it, 'price') !== null && (num(it, 'price') || 0) > 0 ? money(num(it, 'price')) + (str(it, 'unit') ? ' ' + str(it, 'unit') : '') : 'Ask'}</Txt>
                  </View>
                ))}
              </Appear>
            ))}
          </>
        ) : null}

        {c.length === 2 ? (
          <>
            <Gap h={18} /><Txt k="titleMedium">Where it is</Txt><Gap h={8} />
            <WebMap height={220} pins={[{ lat: c[0], lng: c[1], label: text(s, 'title'), color: Brand.Blue, big: true }]} />
            <Gap h={8} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <PrimaryButton text="Directions" icon="directions" onPress={() => openMaps(c[0], c[1], text(s, 'title'))} style={{ flex: 1 }} />
              {str(s, 'maps_url') ? <OutlineButton text="Google Maps" icon="map" onPress={() => Linking.openURL(str(s, 'maps_url')!).catch(() => {})} style={{ flex: 1 }} /> : null}
            </View>
          </>
        ) : str(s, 'maps_url') ? <><Gap h={14} /><OutlineButton text="See it on Google Maps" icon="map" onPress={() => Linking.openURL(str(s, 'maps_url')!).catch(() => {})} /></> : null}
      </View>

      {more.length ? (
        <>
          <SectionTitle text="More services nearby" style={{ paddingHorizontal: 16 }} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 8 }}>
            {more.map((m, i) => <ServiceCard key={int(m, 'id')} s={m} index={i} />)}
          </ScrollView>
        </>
      ) : null}
      {stays.length ? <><SectionTitle text={`Stays in ${text(s, 'location')}`} style={{ paddingHorizontal: 16, paddingTop: 14 }} />{chunk(stays).map((row, i) => <GridRow key={i} row={row} index={i} />)}</> : null}
    </ScrollView>
  );
}

/** A small service card (photo, name, place, from-price) that opens the service in the app. */
export function ServiceCard({ s, index = 0, width = 200 }: { s: J; index?: number; width?: number }) {
  return (
    <Press card index={index} onPress={() => Nav.navigate(`service/${int(s, 'id')}`)} style={{ width, borderRadius: 22, backgroundColor: '#fff', borderWidth: 1, borderColor: Brand.Line, overflow: 'hidden' }}>
      <View style={{ height: 120, backgroundColor: Brand.Sky }}>
        {str(s, 'image') ? <Image source={{ uri: str(s, 'image')! }} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} contentFit="cover" accessibilityLabel={text(s, 'title')} /> : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Icon name="room-service" size={34} color={Brand.Coral} /></View>}
      </View>
      <View style={{ padding: 10 }}>
        <Txt k="labelSmall" color={Brand.Blue}>{text(s, 'category')}</Txt>
        <Txt k="titleSmall" numberOfLines={2}>{text(s, 'title')}</Txt>
        <Txt k="labelSmall" color={Brand.Muted} numberOfLines={1}>{text(s, 'location')}{num(s, 'from_price') !== null ? ' · from ' + money(num(s, 'from_price')) : ''}</Txt>
      </View>
    </Press>
  );
}

function ContactCard({ c, title }: { c: Record<string, string>; title: string }) {
  const btn = (icon: string, label: string, onPress: () => void, color: string) => (
    <Press key={label} onPress={onPress} style={{ flexBasis: '47%', flexGrow: 1, borderRadius: 18, backgroundColor: color, paddingVertical: 12, alignItems: 'center', flexDirection: 'row', justifyContent: 'center' }}>
      <Icon name={icon} size={18} color="#fff" /><Txt k="labelLarge" bold color="#fff" style={{ marginLeft: 6 }}>{label}</Txt>
    </Press>
  );
  return (
    <View style={{ borderRadius: 24, backgroundColor: '#fff', borderWidth: 1, borderColor: '#F3E6E1', padding: 14 }}>
      <Txt k="titleSmall">Contact {title}</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
        {c.phone ? btn('call', 'Call', () => Linking.openURL('tel:' + c.phone.replace(/[^\d+]/g, '')).catch(() => {}), Brand.Blue) : null}
        {c.whatsapp ? btn('chat', 'WhatsApp', () => Linking.openURL(waLink(c.whatsapp) + '?text=' + encodeURIComponent(`Hi, I found ${title} on TripArro.`)).catch(() => {}), '#1FA855') : null}
        {c.email ? btn('mail', 'Email', () => Linking.openURL('mailto:' + c.email + '?subject=' + encodeURIComponent(title + ' — from TripArro')).catch(() => {}), '#5B6774') : null}
        {c.website ? btn('language', 'Website', () => Linking.openURL(/^https?:\/\//.test(c.website) ? c.website : 'https://' + c.website).catch(() => {}), '#7A0C18') : null}
      </View>
    </View>
  );
}

/** No plan: the guest asks for a call back (the provider gets the request; TripArro keeps the number private). */
function EnquiryCard({ id, provider }: { id: number; provider: string | null }) {
  const session = useSession();
  const u = session?.user;
  const [name, setName] = useState(u?.name || ''); const [phone, setPhone] = useState(''); const [email, setEmail] = useState(u?.email || ''); const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false); const [done, setDone] = useState<string | null>(null); const [err, setErr] = useState<string | null>(null); const [errors, setErrors] = useState<J>({});
  if (done) return <Notice tone="ok" text={done} />;
  const send = async () => {
    setBusy(true); setErr(null); setErrors({});
    try { const r = await Api.post('enquiries', { type: 'service', id, name, phone, email, message: msg }); setDone(text(r, 'message', 'Request sent.')); }
    catch (e: any) { setErr(errorText(e)); setErrors((e && e.errors) || {}); }
    setBusy(false);
  };
  return (
    <View style={{ borderRadius: 24, backgroundColor: '#fff', borderWidth: 1, borderColor: '#F3E6E1', padding: 14 }}>
      <Txt k="titleSmall">Ask {provider || 'the provider'} to call you</Txt>
      <Txt k="bodySmall" color={Brand.InkSoft} style={{ marginBottom: 8 }}>Tell them your dates and what you need — they call you back, usually within a few hours.</Txt>
      <Field label="Your name" value={name} onChange={setName} error={str(errors, 'name')} maxLength={100} />
      <Field label="Mobile number" value={phone} onChange={setPhone} error={str(errors, 'phone')} keyboard="phone-pad" maxLength={15} />
      <Field label="Email" value={email} onChange={setEmail} error={str(errors, 'email')} keyboard="email-address" autoCapitalize="none" />
      <Field label="Message (optional)" value={msg} onChange={setMsg} lines={3} maxLength={1000} placeholder="e.g. Cab from Coimbatore airport on 12 Dec, 4 people" />
      {err ? <Txt k="labelSmall" color={Brand.Matte} style={{ marginBottom: 6 }}>{err}</Txt> : null}
      <PrimaryButton text="Request a call back" icon="phone-callback" loading={busy} onPress={send} />
    </View>
  );
}
