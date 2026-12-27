/*
 * A service (cab, guide, restaurant, cooking class…) inside the app — never sends the guest to the website:
 * photos, what it is, the price list, timings and languages, where it is on the map with directions, and how to
 * reach the provider. While the provider has a plan the phone / WhatsApp / email / website are shown; otherwise the
 * guest sends a call-back request from here. More services and stays nearby follow.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Linking, Modal, Pressable, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { Api, errorText } from '../core/api';
import { useLoader, useSession } from '../core/state';
import { J, arr, bool, int, num, obj, objs, str, text } from '../core/json';
import { Brand } from '../theme';
import { OffBar, SponsoredTag, Appear, ErrorBox, Gap, HeadButton, Icon, Loading, Notice, OutlineButton, Press, PrimaryButton, RoundAction, SectionTitle, Stars, TopBar, Txt, money, shareLink, st, LIST_PERF, GlassBlur } from '../ui/kit';
import { Field } from '../ui/inputs';
import { GridRow, RED_GRAD, chunk } from '../ui/cards';
import { HeroGallery } from '../ui/detail';
import { Dialog, Sheet, openMaps } from '../ui/sheets';
import { WebMap } from '../ui/webmap';
import { Nav, intParam, useParams } from '../nav';
import * as Loc from '../core/location';
import { DOCK_SPACE, Dock } from '../ui/dock';
import { GoogleReviewsCard, ReviewsCard, WriteServiceReview } from '../ui/reviews';

const RED_BTN = ['#C8102E', '#E12435', '#FF5A4E'] as const;
const waLink = (n: string) => { const d = n.replace(/\D/g, ''); return 'https://wa.me/' + (d.length === 10 ? '91' + d : d); };

export default function ServiceScreen() {
  const id = intParam(useParams().id);
  const l = useLoader(() => Api.get(`services/${id}`), [id]);
  const s = l.data;
  const [viewer, setViewer] = useState<number | null>(null);   // hooks stay above the "still loading" return
  const [save, setSave] = useState(false);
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
  const cats = (arr<string>(s, 'categories').length ? arr<string>(s, 'categories') : [text(s, 'category')]);

  return (
    <View style={{ flex: 1 }}>
    <ScrollView contentContainerStyle={{ paddingBottom: DOCK_SPACE + 80 }}>
      <TopBar style={[st.row, { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 8, gap: 10, marginBottom: 12 }]}>
        <HeadButton icon="arrow-back" label="Back" onPress={Nav.back} />
        <View style={{ flex: 1 }}>
          <Txt k="titleMedium" bold numberOfLines={1}>Service details</Txt>
          <Txt k="bodySmall" color={Brand.Muted} numberOfLines={1}>{[cats.join(' · '), text(s, 'location')].filter(Boolean).join(' · ')}</Txt>
        </View>
        <HeadButton icon="share" label="Share" onPress={() => shareLink(text(s, 'title'), Api.url(text(s, 'url')))} />
      </TopBar>
      {photos.length ? (
        <Appear><HeroGallery inset={14} ratio={1.55} urls={photos} onOpen={(u) => setViewer(Math.max(0, photos.indexOf(u)))} /></Appear>
      ) : (
        <LinearGradient colors={RED_GRAD as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.5 }} style={{ height: 180, marginHorizontal: 14, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="room-service" size={64} color="#fff" />
        </LinearGradient>
      )}
      <PhotoViewer urls={photos} index={viewer} onClose={() => setViewer(null)} />
      <View style={{ padding: 16, paddingTop: 14 }}>
        {/* the facts in one frosted card: categories, Order online, the name, open now, the address */}
        <Appear>
          <View style={[st.glass, { borderRadius: 24, padding: 16 }]}>
            <GlassBlur radius={24} />
            <View style={[st.row, { gap: 6, flexWrap: 'wrap' }]}>
              {cats.slice(0, 2).map((cc, i) => i === 0
                ? <LinearGradient key={cc} colors={['#9E0F26', '#C8102E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[st.row, { gap: 4, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 }]}><Icon name={catIcon(cc)} size={13} color="#FFFFFF" /><Txt k="labelSmall" bold color="#FFFFFF">{cc}</Txt></LinearGradient>
                : <View key={cc} style={{ borderRadius: 999, backgroundColor: '#FFF4D6', paddingHorizontal: 9, paddingVertical: 4 }}><Txt k="labelSmall" bold color="#9A5B00">{cc}</Txt></View>)}
              {str(s, 'order_url') ? <View style={[st.row, { gap: 4, borderRadius: 999, backgroundColor: '#DCFCE7', borderWidth: 1, borderColor: '#86EFAC', paddingHorizontal: 9, paddingVertical: 3 }]}><Icon name="delivery-dining" size={14} color="#166534" /><Txt k="labelSmall" bold color="#166534">Order online</Txt></View> : null}
              {num(s, 'rating') !== null ? <View style={[st.row, { gap: 3, borderRadius: 999, backgroundColor: '#FFF4D6', paddingHorizontal: 8, paddingVertical: 3 }]}><Icon name="star" size={13} color="#D97706" /><Txt k="labelSmall" mono color="#0F172A">{num(s, 'rating')}</Txt></View> : null}
            </View>
            <View style={[st.row, { gap: 6, marginTop: 8 }]}>
              <View style={{ flex: 1 }}>{bool(s, 'sponsored') ? <SponsoredTag style={{ marginBottom: 4 }} /> : null}<Txt k="headlineSmall" bold style={{ fontSize: 22, lineHeight: 28 }}>{text(s, 'title')}</Txt></View>
              {contact ? <Icon name="verified" size={22} color="#166534" /> : null}
            </View>
            <ServiceBadges s={s} big />
            <View style={[st.row, { marginTop: 8, alignItems: 'flex-start' }]}>
              <Icon name="location-on" size={17} color="#B45309" /><Txt k="bodySmall" color={Brand.InkSoft} style={{ flex: 1, marginLeft: 4 }}>{[str(s, 'address'), text(s, 'location')].filter(Boolean).join(' · ')}</Txt>
            </View>
            {int(obj(s, 'stats'), 'visitors_30') || int(obj(s, 'stats'), 'groups') ? (
              <View style={[st.row, { gap: 8, marginTop: 8, flexWrap: 'wrap' }]}>
                {int(obj(s, 'stats'), 'visitors_30') ? <View style={[st.row, { gap: 4, borderRadius: 999, backgroundColor: '#E6EEFF', paddingHorizontal: 9, paddingVertical: 4 }]}><Icon name="visibility" size={14} color="#1D4ED8" /><Txt k="labelSmall" bold color="#1D4ED8">{int(obj(s, 'stats'), 'visitors_30')} visited in 30 days</Txt></View> : null}
                {int(obj(s, 'stats'), 'groups') ? <View style={[st.row, { gap: 4, borderRadius: 999, backgroundColor: '#FDE8EB', paddingHorizontal: 9, paddingVertical: 4 }]}><Icon name="groups" size={14} color="#B3122B" /><Txt k="labelSmall" bold color="#B3122B">In {int(obj(s, 'stats'), 'groups')} group trip{int(obj(s, 'stats'), 'groups') === 1 ? '' : 's'}</Txt></View> : null}
              </View>
            ) : null}
            {num(s, 'from_price') !== null ? <Txt k="titleLarge" mono style={{ marginTop: 8 }}>From {money(num(s, 'from_price'))}</Txt> : null}
            {/* quick actions: Directions, Share, Call, Save */}
            <View style={[st.row, { marginTop: 14, gap: 8 }]}>
              {([
                ['directions', 'Directions', '#1D4ED8', () => { if (c.length === 2) openMaps(c[0], c[1], text(s, 'title')); else if (str(s, 'directions')) Linking.openURL(str(s, 'directions')!).catch(() => {}); }],
                ['share', 'Share', '#1D4ED8', () => shareLink(text(s, 'title'), Api.url(text(s, 'url')))],
                ['call', 'Call', '#166534', () => { const ph = contact?.phone; if (ph) Linking.openURL('tel:' + ph.replace(/[^\d+]/g, '')).catch(() => {}); else Nav.navigate(`service/${id}`); }],
                ['bookmark-add', 'Save', '#B3122B', () => setSave(true)],
              ] as [string, string, string, () => void][]).filter(([, l]) => l !== 'Call' || !!contact?.phone).map(([ic, l, col, fn]) => (
                <Pressable key={l} onPress={fn} accessibilityRole="button" accessibilityLabel={l} style={({ pressed }) => [{ flex: 1, alignItems: 'center', borderRadius: 16, paddingVertical: 10, backgroundColor: pressed ? '#EEF2F8' : '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0' }]}>
                  <Icon name={ic} size={21} color={col} /><Txt k="labelSmall" bold color="#0F172A" style={{ marginTop: 3 }}>{l}</Txt>
                </Pressable>
              ))}
            </View>
          </View>
        </Appear>
        {save ? <AddToTripDialog serviceId={id} title={text(s, 'title')} onClose={() => setSave(false)} /> : null}
      {/* the other photos as a strip (only as many as there are) */}
        {photos.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, marginTop: 12 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
            {photos.map((u, i) => (
              <Press key={u + i} onPress={() => setViewer(i)} style={{ width: photos.length === 2 ? 160 : 96, height: photos.length === 2 ? 100 : 72, borderRadius: 14, overflow: 'hidden', backgroundColor: Brand.Sky }} accessibilityLabel={`Photo ${i + 1} of ${photos.length}`}>
                <Image source={{ uri: u }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
              </Press>
            ))}
          </ScrollView>
        ) : null}

        {str(s, 'order_url') ? (
          <Appear index={4} style={{ marginTop: 14 }}>
            <Press onPress={() => Linking.openURL(str(s, 'order_url')!).catch(() => {})} accessibilityRole="link" accessibilityLabel="Order online"
              style={{ borderRadius: 20, overflow: 'hidden', shadowColor: '#0E8A5F', shadowOpacity: 0.3, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 5 }}>
              <LinearGradient colors={['#0B6E4C', '#0E8A5F', '#18B57A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.row, { paddingVertical: 14, paddingHorizontal: 16 }]}>
                <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' }}><Icon name="delivery-dining" size={26} color="#fff" /></View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Txt k="titleMedium" bold color="#fff">Order online</Txt>
                  <Txt k="labelSmall" color="rgba(255,255,255,0.85)">Delivery or takeaway · opens their ordering page</Txt>
                </View>
                <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}><Icon name="arrow-forward" size={20} color="#0E8A5F" /></View>
              </LinearGradient>
            </Press>
          </Appear>
        ) : null}
        {/* reach the provider */}
        <Gap h={14} />
        <Appear index={4}>{contact ? <ContactCard c={contact} title={text(s, 'title')} /> : <EnquiryCard id={id} provider={str(s, 'provider')} />}</Appear>

        {str(s, 'description') ? <><Gap h={18} /><Txt k="titleMedium">About</Txt><Txt color={Brand.InkSoft} style={{ marginTop: 6, lineHeight: 22 }}>{str(s, 'description')}</Txt></> : null}

        {facts.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
            {facts.map(([icon, label, v], i) => (
              <Appear key={label} index={i} style={{ flexBasis: '47%', flexGrow: 1 }}>
                <View style={{ borderRadius: 18, backgroundColor: '#E8E9F7', padding: 12, borderWidth: 1, borderColor: '#E2E8F0' }}>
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
              <Appear key={gi} index={gi} style={{ marginTop: 10, borderRadius: 20, borderWidth: 1, borderColor: Brand.Line, backgroundColor: '#FFFFFF', overflow: 'hidden' }}>
                {str(g, 'category') ? <View style={{ backgroundColor: '#E8E9F7', paddingHorizontal: 14, paddingVertical: 8 }}><Txt k="labelLarge" bold color={Brand.Blue}>{str(g, 'category')}</Txt></View> : null}
                {objs(g, 'items').map((it, i) => (
                  <View key={i} style={[st.row, { paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: '#E2E8F0' }]}>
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
            <WebMap embed height={220} pins={[{ lat: c[0], lng: c[1], label: text(s, 'title'), color: Brand.Blue, big: true }]} />
            <Gap h={8} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <PrimaryButton text="Directions" icon="directions" onPress={() => openMaps(c[0], c[1], text(s, 'title'))} style={{ flex: 1 }} />
              {str(s, 'maps_url') ? <OutlineButton text="Google Maps" icon="map" onPress={() => Linking.openURL(str(s, 'maps_url')!).catch(() => {})} style={{ flex: 1 }} /> : null}
            </View>
          </>
        ) : str(s, 'maps_url') ? <><Gap h={14} /><OutlineButton text="See it on Google Maps" icon="map" onPress={() => Linking.openURL(str(s, 'maps_url')!).catch(() => {})} /></> : null}

        {/* reviews: TripArro's own, write yours, then Google's (live, only when the service is linked to its Google place) */}
        <Gap h={20} />
        <View style={[st.row, { gap: 8, marginBottom: 10 }]}><Icon name="star" size={20} color="#F2B01E" /><Txt k="titleMedium">Reviews</Txt></View>
        <ReviewsCard r={obj(s, 'reviews')} empty="No reviews on TripArro yet — be the first." />
        <Gap h={10} />
        <WriteServiceReview id={id} mine={obj(s, 'my_review')} onSaved={l.reload} />
        {bool(s, 'google_place') ? <GoogleReviewsCard type="service" id={id} wrap={(c) => <><Gap h={20} /><View style={[st.row, { gap: 8, marginBottom: 10 }]}><Icon name="public" size={20} color="#4285F4" /><Txt k="titleMedium">Google reviews</Txt></View>{c}</>} /> : null}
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
    {/* sticky action at the bottom, above the menu: order online, or save it to a group trip */}
    <View style={{ position: 'absolute', left: 14, right: 14, bottom: Dock.h > 0 ? Dock.h + 8 : 12 }}>
      <Pressable onPress={() => (str(s, 'order_url') ? Linking.openURL(str(s, 'order_url')!).catch(() => {}) : setSave(true))} accessibilityRole="button"
        style={{ borderRadius: 999, overflow: 'hidden', shadowColor: '#F0A800', shadowOpacity: 0.5, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8 }}>
        <LinearGradient colors={['#FFD84D', '#FFC21A', '#F7AE0A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.6 }} style={[st.row, { justifyContent: 'center', gap: 8, paddingVertical: 15 }]}>
          <Icon name={str(s, 'order_url') ? 'delivery-dining' : 'group-add'} size={20} color="#1A1300" />
          <Txt k="titleSmall" bold color="#1A1300">{str(s, 'order_url') ? 'Order online' : 'Add to group trip'}</Txt>
        </LinearGradient>
      </Pressable>
    </View>
    </View>
  );
}

/** Photos full screen: swipe between them, each shown whole (not cut), with "2 / 5". */
function PhotoViewer({ urls, index, onClose }: { urls: string[]; index: number | null; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const [page, setPage] = useState(0);
  useEffect(() => { if (index !== null) setPage(index); }, [index]);
  if (index === null) return null;
  return (
    <Modal visible animationType="fade" transparent={false} onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: '#EAEAF5' }}>
        <FlatList {...LIST_PERF} data={urls} horizontal pagingEnabled initialScrollIndex={index} getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })} showsHorizontalScrollIndicator={false}
          keyExtractor={(u, i) => u + i} onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          renderItem={({ item }) => <View style={{ width, height, justifyContent: 'center' }}><Image source={{ uri: item }} style={{ width, height: height * 0.8 }} contentFit="contain" /></View>} />
        <View style={[st.row, { position: 'absolute', top: 44, left: 16, right: 16 }]}>
          <Txt k="titleSmall" color="#fff" style={{ flex: 1 }}>{page + 1} / {urls.length}</Txt>
          <Pressable onPress={onClose} accessibilityLabel="Close" style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(15,32,56,0.18)', alignItems: 'center', justifyContent: 'center' }}><Icon name="close" color="#fff" /></Pressable>
        </View>
      </View>
    </Modal>
  );
}

/** A small service card (photo, name, place, from-price) that opens the service in the app. */
export function ServiceCard({ s, index = 0, width = 200 }: { s: J; index?: number; width?: number }) {
  const cats = arr<string>(s, 'categories').length ? arr<string>(s, 'categories').map(String) : [text(s, 'category')];
  return (
    <Press card index={index} onPress={() => Nav.navigate(`service/${int(s, 'id')}`)} accessibilityLabel={text(s, 'title')}
      style={{ width, height: width * 0.92, borderRadius: 22, overflow: 'hidden', backgroundColor: '#1E293B', shadowColor: '#1E3A5F', shadowOpacity: 0.2, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 5 }}>
      {str(s, 'image') ? <Image source={{ uri: str(s, 'image')! }} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} contentFit="cover" /> : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Icon name={catIcon(cats[0] || '')} size={40} color="#CBD5E1" /></View>}
      <LinearGradient colors={['rgba(15,23,42,0)', 'rgba(15,23,42,0.70)', 'rgba(15,23,42,0.95)']} locations={[0.3, 0.65, 1]} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
      <View style={[st.row, { position: 'absolute', left: 10, top: 10, gap: 4, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.95)', paddingHorizontal: 8, paddingVertical: 3 }]}>
        <Icon name={catIcon(cats[0] || '')} size={12} color="#B45309" /><Txt k="labelSmall" bold color="#0F172A" numberOfLines={1}>{cats[0]}</Txt>
      </View>
      {bool(s, 'sponsored') ? <SponsoredTag short onPhoto style={{ position: 'absolute', left: 10, top: 38 }} /> : null}
      {num(s, 'rating') !== null ? <View style={[st.row, { position: 'absolute', right: 10, top: 10, gap: 3, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.95)', paddingHorizontal: 7, paddingVertical: 3 }]}><Icon name="star" size={12} color="#D97706" /><Txt k="labelSmall" mono color="#0F172A">{num(s, 'rating')}</Txt></View> : null}
      <View style={{ position: 'absolute', left: 12, right: 12, bottom: 12 }}>
        <Txt k="titleSmall" bold color="#FFFFFF" numberOfLines={2} style={{ textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 6 }}>{text(s, 'title')}</Txt>
        <Txt k="labelSmall" color="#BAE6FD" numberOfLines={1}>{text(s, 'location')}{num(s, 'from_price') !== null ? ' · from ' + money(num(s, 'from_price')) : ''}</Txt>
        {str(s, 'order_url') ? <View style={{ marginTop: 6, alignSelf: 'flex-start' }}><OrderBadge solid /></View> : null}
      </View>
    </Press>
  );
}

function ContactCard({ c, title }: { c: Record<string, string>; title: string }) {
  const btn = (icon: string, label: string, onPress: () => void, color: string) => (
    <View key={label} style={{ flexBasis: '47%', flexGrow: 1 }}><Press onPress={onPress} style={{ borderRadius: 18, backgroundColor: color, paddingVertical: 12, alignItems: 'center', flexDirection: 'row', justifyContent: 'center' }}>
      <Icon name={icon} size={18} color="#fff" /><Txt k="labelLarge" bold color="#fff" style={{ marginLeft: 6 }}>{label}</Txt>
    </Press></View>
  );
  return (
    <View style={{ borderRadius: 24, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', padding: 14 }}>
      <Txt k="titleSmall">Contact {title}</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
        {c.phone ? btn('call', 'Call', () => Linking.openURL('tel:' + c.phone.replace(/[^\d+]/g, '')).catch(() => {}), Brand.Blue) : null}
        {c.whatsapp ? btn('chat', 'WhatsApp', () => Linking.openURL(waLink(c.whatsapp) + '?text=' + encodeURIComponent(`Hi, I found ${title} on TripArro.`)).catch(() => {}), '#1FA855') : null}
        {c.email ? btn('mail', 'Email', () => Linking.openURL('mailto:' + c.email + '?subject=' + encodeURIComponent(title + ' — from TripArro')).catch(() => {}), '#5B6774') : null}
        {c.website ? btn('language', 'Website', () => Linking.openURL(/^https?:\/\//.test(c.website) ? c.website : 'https://' + c.website).catch(() => {}), '#FFE0E4') : null}
      </View>
    </View>
  );
}

/** "Add to a group trip": the traveller picks one of their group trips and the service goes into its favourite places. */
export function AddToTripButton({ serviceId, title, compact }: { serviceId: number; title: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {compact ? (
        <Pressable onPress={() => setOpen(true)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Add ${title} to a group trip`}
          style={({ pressed }) => ({ width: 38, height: 38, borderRadius: 19, backgroundColor: pressed ? '#F9E6E7' : '#EAE8F8', alignItems: 'center', justifyContent: 'center', marginLeft: 6 })}>
          <Icon name="group-add" size={20} color={Brand.Blue} />
        </Pressable>
      ) : (
        <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`Add ${title} to a group trip`}
          style={({ pressed }) => [st.row, { alignSelf: 'flex-start', marginTop: 12, borderRadius: 50, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: pressed ? '#F9E6E7' : '#EAE8F8', borderWidth: 1, borderColor: '#E2E8F0' }]}>
          <Icon name="group-add" size={18} color={Brand.Blue} /><Txt k="labelLarge" bold color={Brand.Blue} style={{ marginLeft: 6 }}>Add to a group trip</Txt>
        </Pressable>
      )}
      {open ? <AddToTripDialog serviceId={serviceId} title={title} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function AddToTripDialog({ serviceId, title, onClose }: { serviceId: number; title: string; onClose: () => void }) {
  const session = useSession();
  const signedIn = !!session?.user;
  const l = useLoader(async () => (signedIn ? objs(await Api.get('trip-groups'), 'items') : []), [signedIn]);
  const [state, setState] = useState<Record<number, 'adding' | 'added' | string>>({});
  const add = async (gid: number) => {
    setState((x) => ({ ...x, [gid]: 'adding' }));
    try { await Api.post(`trip-groups/${gid}/items`, { kind: 'fav', title, category: 'service', service_id: serviceId }); setState((x) => ({ ...x, [gid]: 'added' })); }
    catch (e) { setState((x) => ({ ...x, [gid]: errorText(e) })); }
  };
  const groups = (l.data || []).filter((g) => !bool(g, 'ended'));
  const addedN = Object.values(state).filter((v) => v === 'added').length;
  return (
    <Sheet open onClose={onClose} title="Add to a group trip">
      <View style={{ paddingHorizontal: 16, paddingBottom: 22 }}>
        <View style={[st.row, { gap: 12, borderRadius: 18, padding: 12, backgroundColor: '#FFF5F6', borderWidth: 1, borderColor: '#FBD5DA' }]}>
          <LinearGradient colors={RED_BTN as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}><Icon name="add-location-alt" color="#FFFFFF" /></LinearGradient>
          <View style={{ flex: 1 }}>
            <Txt k="titleSmall" numberOfLines={2}>{title}</Txt>
            <Txt k="bodySmall" color={Brand.InkSoft}>Goes into the trip's Favourite places for everyone. Tick it there to put it on the trip map.</Txt>
          </View>
        </View>
        <Gap h={14} />
        {!signedIn ? (
          <View style={{ alignItems: 'center', paddingVertical: 10 }}>
            <Icon name="lock-outline" size={34} color={Brand.Muted} />
            <Txt color={Brand.InkSoft} center style={{ marginTop: 6 }}>Sign in to add places to your group trips.</Txt>
            <Gap h={12} />
            <PrimaryButton text="Sign in" icon="login" onPress={() => { onClose(); Nav.navigate('login'); }} />
          </View>
        ) : !l.data && l.loading ? <Loading /> : !groups.length ? (
          <View style={{ alignItems: 'center', paddingVertical: 10 }}>
            <Icon name="groups" size={38} color={Brand.Muted} />
            <Txt k="titleSmall" center style={{ marginTop: 6 }}>No group trip yet</Txt>
            <Txt color={Brand.InkSoft} center style={{ marginTop: 2 }}>Start one, invite friends, and plan the stops together.</Txt>
            <Gap h={12} />
            <PrimaryButton text="Start a group trip" icon="group-add" onPress={() => { onClose(); Nav.navigate('groups'); }} />
          </View>
        ) : (
          <>
            <Txt k="labelLarge" color={Brand.InkSoft} style={{ marginBottom: 8 }}>Your trips</Txt>
            {groups.map((g) => {
              const gid = int(g, 'id'); const st8 = state[gid];
              const done = st8 === 'added'; const busy = st8 === 'adding';
              const err = st8 && !busy && !done ? st8 : '';
              return (
                <View key={gid} style={{ marginBottom: 10 }}>
                  <Pressable onPress={() => (!busy && !done ? add(gid) : undefined)} disabled={busy || done} accessibilityRole="button" accessibilityLabel={`Add to ${text(g, 'title')}`} accessibilityState={{ selected: done }}
                    style={({ pressed }) => [st.row, { borderRadius: 18, borderWidth: 1.5, borderColor: done ? '#9ED8B5' : '#E6E9EF', backgroundColor: done ? '#EEF9F2' : pressed ? '#F6F8FB' : '#FFFFFF', padding: 10,
                      shadowColor: '#0B1D38', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 1 }]}>
                    <View style={{ width: 54, height: 54, borderRadius: 16, overflow: 'hidden', backgroundColor: '#EEF2F7', alignItems: 'center', justifyContent: 'center' }}>
                      {str(g, 'cover') ? <Image source={{ uri: str(g, 'cover')! }} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : <Icon name="luggage" color="#14305E" />}
                    </View>
                    <View style={{ flex: 1, paddingHorizontal: 12 }}>
                      <Txt k="titleSmall" numberOfLines={1}>{text(g, 'title')}</Txt>
                      <Txt k="labelSmall" color={Brand.Muted} numberOfLines={1}>{[text(g, 'destination'), int(g, 'members') ? `${int(g, 'members')} people` : ''].filter(Boolean).join(' · ') || 'Group trip'}</Txt>
                    </View>
                    {done ? (
                      <View style={[st.row, { gap: 4, borderRadius: 50, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#13945A' }]}><Icon name="check" size={16} color="#fff" /><Txt k="labelMedium" bold color="#fff">Added</Txt></View>
                    ) : (
                      <LinearGradient colors={RED_BTN as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[st.row, { gap: 4, borderRadius: 50, paddingHorizontal: 14, paddingVertical: 8, opacity: busy ? 0.6 : 1 }]}>
                        <Icon name="add" size={16} color="#fff" /><Txt k="labelMedium" bold color="#fff">{busy ? 'Adding…' : 'Add'}</Txt>
                      </LinearGradient>
                    )}
                  </Pressable>
                  {err ? <Txt k="labelSmall" color="#C8172C" style={{ marginLeft: 6, marginTop: 4 }}>{err}</Txt> : null}
                </View>
              );
            })}
            <Pressable onPress={() => { onClose(); Nav.navigate('groups'); }} style={[st.row, { gap: 8, justifyContent: 'center', paddingVertical: 10 }]} accessibilityRole="button">
              <Icon name="add-circle-outline" size={18} color="#14305E" /><Txt k="labelLarge" bold color="#14305E">Start a new group trip</Txt>
            </Pressable>
            <PrimaryButton text={addedN ? `Done · added to ${addedN} trip${addedN === 1 ? '' : 's'}` : 'Done'} icon="check" onPress={onClose} />
          </>
        )}
      </View>
    </Sheet>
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
  const quick = ['Is it available on my dates?', 'What is the price?', 'Pickup needed', 'For a group'];
  const addQuick = (q: string) => setMsg((m) => (m.includes(q) ? m : (m.trim() ? m.trim() + (/[.?!]$/.test(m.trim()) ? ' ' : '. ') : '') + q).slice(0, 1000));
  return (
    <View style={{ borderRadius: 26, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', padding: 16, shadowColor: '#E12435', shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 2 }}>
      <View style={st.row}>
        <View style={{ width: 46, height: 46, borderRadius: 16, backgroundColor: '#EAE8F8', alignItems: 'center', justifyContent: 'center' }}><Icon name="phone-callback" color={Brand.Blue} /></View>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Txt k="titleMedium">Ask {provider || 'the provider'}</Txt>
          <Txt k="bodySmall" color={Brand.InkSoft}>They call you back, usually within a few hours.</Txt>
        </View>
      </View>
      <View style={{ gap: 12, marginTop: 16 }}>
        <Field label="Your name" value={name} onChange={setName} error={str(errors, 'name')} maxLength={100} autoCapitalize="words" />
        <Field label="Mobile number" value={phone} onChange={(v) => setPhone(v.replace(/[^\d+ ]/g, ''))} error={str(errors, 'phone')} keyboard="phone-pad" maxLength={15} placeholder="98765 43210" />
        <Field label="Email" value={email} onChange={setEmail} error={str(errors, 'email')} keyboard="email-address" autoCapitalize="none" />
        <View>
          <Txt k="labelMedium" color={Brand.InkSoft} style={{ marginBottom: 6, marginLeft: 2 }}>What do you need?</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
            {quick.map((q) => {
              const on = msg.includes(q);
              return (
                <Pressable key={q} onPress={() => addQuick(q)} accessibilityRole="button" accessibilityState={{ selected: on }}
                  style={({ pressed }) => [st.row, { borderRadius: 50, paddingHorizontal: 11, paddingVertical: 6, backgroundColor: on ? '#EAE8F8' : pressed ? '#E6ECF9' : '#E7EDF8', borderWidth: 1, borderColor: on ? '#F8E7EA' : '#E2E8F0' }]}>
                  <Icon name={on ? 'check' : 'add'} size={14} color={on ? Brand.Blue : Brand.InkSoft} /><Txt k="labelMedium" color={on ? Brand.Blue : Brand.InkSoft} style={{ marginLeft: 3 }}>{q}</Txt>
                </Pressable>
              );
            })}
          </View>
          <Field label="Message (optional)" value={msg} onChange={setMsg} lines={4} maxLength={1000} placeholder="Your dates, how many people, where" />
        </View>
      </View>
      {err ? <Txt k="labelSmall" color="#C8172C" style={{ marginTop: 10 }}>{err}</Txt> : null}
      <PrimaryButton text="Request a call back" icon="phone-callback" loading={busy} onPress={send} style={{ marginTop: 16 }} />
      <View style={[st.row, { justifyContent: 'center', marginTop: 10 }]}>
        <Icon name="lock" size={13} color={Brand.Muted} /><Txt k="labelSmall" color={Brand.Muted} style={{ marginLeft: 4 }}>Only {provider || 'the provider'} sees your number.</Txt>
      </View>
    </View>
  );
}

/**
 * Services directory in the app (menu → Services): search by words (cab, guide, chef…) or by a town, or "Near me"
 * with the phone's GPS — nearest first, by category. Each opens the service page in the app. No prices here: each
 * provider decides whether their own page shows a price list.
 */
export function ServicesScreen() {
  // opens on Restaurants (there is no "All", as on the website); a search by name looks in every category until one is picked
  const [q, setQ] = useState(''); const [near, setNear] = useState(''); const [cat, setCatRaw] = useState('Restaurants');
  const [catPicked, setCatPicked] = useState(false);
  const setCat = (c: string) => { setCatRaw(c || 'Restaurants'); setCatPicked(true); };
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null);
  const [locMsg, setLocMsg] = useState<string | null>(null); const [locating, setLocating] = useState(false);
  const [applied, setApplied] = useState({ q: '', near: '' });
  // where you are, so each service shows how far it is from you (asked once; without it, distances are from the town searched)
  const [from, setFrom] = useState<{ lat: number; lng: number } | null>(Loc.lastFix ? { lat: Loc.lastFix.lat, lng: Loc.lastFix.lng } : null);
  useEffect(() => {
    if (from) return;
    let alive = true;
    Loc.current(12000, true).then((r) => { if (alive && r.kind === 'found') setFrom({ lat: r.lat, lng: r.lng }); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const fromLat = from ? Math.round(from.lat * 1000) / 1000 : null; const fromLng = from ? Math.round(from.lng * 1000) / 1000 : null;
  const [sort, setSort] = useState<'near' | 'top'>('near');
  // pages of 30 from the server (sponsored first, then open now, then the chosen order) — fine for 1000+ services
  const PAGE = 30;
  const query = { q: applied.q || null, near: here ? null : applied.near || null, lat: here?.lat ?? null, lng: here?.lng ?? null, category: applied.q && !catPicked ? null : cat || null, radius: here ? 40 : null,
    from_lat: fromLat, from_lng: fromLng, sort: sort === 'top' ? 'rating' : (here || fromLat !== null ? 'near' : 'best'), limit: PAGE };
  const l = useLoader(() => Api.get('experiences', { ...query, offset: 0 }), [applied.q, applied.near, here?.lat, here?.lng, cat, catPicked, fromLat, fromLng, sort]);
  const d = l.data; const around = objs(d, 'around');
  const [more, setMore] = useState<J[]>([]);
  const [next, setNext] = useState<number | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const busy = useRef(false); const nextRef = useRef<number | null>(null);
  useEffect(() => { setMore([]); const n = d ? (num(d, 'next_offset') ?? null) : null; setNext(n); nextRef.current = n; }, [d]);
  const loadMore = async () => {
    const at = nextRef.current;
    if (at === null || busy.current) return;
    busy.current = true; setLoadingMore(true);
    try {
      const r = await Api.get('experiences', { ...query, offset: at });
      const n = num(r, 'next_offset') ?? null; nextRef.current = n; setNext(n);
      setMore((m) => { const seen = new Set(m.map((x) => int(x, 'id'))); return [...m, ...objs(r, 'items').filter((x) => !seen.has(int(x, 'id')))]; });
    } catch { /* try again when scrolled */ } finally { busy.current = false; setLoadingMore(false); }
  };
  const items = useMemo(() => [...objs(d, 'items'), ...more], [d, more]);
  const total = int(d, 'total');
  const nearMe = async () => {
    setLocating(true); setLocMsg(null);
    const r = await Loc.current(15000, true);
    setLocating(false);
    if (r.kind === 'found') { setHere({ lat: r.lat, lng: r.lng }); setNear(''); setApplied((a) => ({ ...a, near: '' })); }
    else setLocMsg(Loc.locMessage(r));
  };
  const go = () => { setHere(null); setApplied({ q: q.trim(), near: near.trim() }); };
  const where = here ? 'near you' : applied.near ? 'in ' + applied.near : 'everywhere';
  return (
    <View style={{ flex: 1 }}>
      <ServicesHeader q={q} setQ={setQ} go={go} cat={cat} setCat={setCat} cats={[{ category: '', count: int(d, 'total') }, ...around]}
        allCats={arr<string>(d, 'categories').map(String)} place={here ? 'Near me' : applied.near} locating={locating}
        onPlace={(v) => { setHere(null); setNear(v); setApplied((a) => ({ ...a, near: v })); }} nearMe={nearMe} />
      <FlatList {...LIST_PERF} data={l.loading && !d ? [] : items} keyExtractor={(s) => String(int(s, 'id'))} keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingBottom: DOCK_SPACE + 20 }}
        renderItem={({ item, index }) => <ServiceRow s={item} index={index % PAGE} />}
        onEndReached={loadMore} onEndReachedThreshold={0.6} removeClippedSubviews
        ListHeaderComponent={<>
        {locMsg ? <Notice tone="warn" text={locMsg} style={{ marginBottom: 10 }} /> : null}
        <CategoryTiles cats={[{ category: '', count: int(d, 'total') }, ...around]} allCats={arr<string>(d, 'categories').map(String)} cat={cat} setCat={setCat} />
        <View style={[st.row, { marginTop: 14, marginBottom: 10, gap: 8 }]}>
          <View style={{ flex: 1 }}>
            <Txt k="titleMedium" numberOfLines={1}>{l.loading && !d ? 'Looking…' : `${total.toLocaleString('en-IN')} ${total === 1 ? 'service' : 'services'}`}</Txt>
            <View style={[st.row, { gap: 3 }]}><Icon name="verified" size={13} color="#166534" /><Txt k="labelSmall" color="#166534" numberOfLines={1}>Verified local · {where}{applied.q ? ` · “${applied.q}”` : ''}</Txt></View>
          </View>
          {(['near', 'top'] as const).map((o) => (
            <Pressable key={o} onPress={() => setSort(o)} accessibilityRole="button" accessibilityState={{ selected: sort === o }}
              style={[st.row, { gap: 4, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7, backgroundColor: sort === o ? '#C8102E' : 'rgba(255,255,255,0.92)', borderWidth: 1, borderColor: sort === o ? '#C8102E' : '#CBD5E1',
                shadowColor: sort === o ? '#C8102E' : '#1E3A5F', shadowOpacity: sort === o ? 0.3 : 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 }]}>
              <Icon name={o === 'near' ? 'near-me' : 'star'} size={14} color={sort === o ? '#FFFFFF' : o === 'top' ? '#D97706' : '#1D4ED8'} />
              <Txt k="labelMedium" bold color={sort === o ? '#FFFFFF' : Brand.InkSoft}>{o === 'near' ? 'Nearest' : 'Top rated'}</Txt>
            </Pressable>
          ))}
        </View>
        </>}
        ListEmptyComponent={l.loading && !d ? <Loading /> : l.error ? <ErrorBox message={l.error} onRetry={l.reload} /> : (
          <View style={{ alignItems: 'center', padding: 24 }}>
            <Icon name="travel-explore" size={44} color={Brand.Muted} />
            <Txt center color={Brand.InkSoft} style={{ marginTop: 8 }}>No services {where} yet. Try another word, a nearby town, or "Near me".</Txt>
          </View>
        )}
        ListFooterComponent={items.length ? (
          <View style={{ alignItems: 'center', paddingVertical: 14 }}>
            {loadingMore ? <Loading style={{ padding: 8 }} /> : next !== null ? (
              <Pressable onPress={loadMore} accessibilityRole="button" style={{ borderRadius: 999, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF', paddingHorizontal: 18, paddingVertical: 10 }}>
                <Txt k="labelLarge" bold color="#C8102E">Show more ({items.length.toLocaleString('en-IN')} of {total.toLocaleString('en-IN')})</Txt>
              </Pressable>
            ) : <Txt k="labelMedium" color={Brand.Muted}>All {total.toLocaleString('en-IN')} shown</Txt>}
          </View>
        ) : undefined} />
    </View>
  );
}

/** Services search: a floating search capsule, then a Category dropdown and a Location dropdown (each opens a glass sheet). */
function ServicesHeader({ q, setQ, go, cat, setCat, cats, allCats, place, onPlace, nearMe, locating }: {
  q: string; setQ: (v: string) => void; go: () => void; cat: string; setCat: (v: string) => void; cats: J[]; allCats: string[];
  place: string; onPlace: (v: string) => void; nearMe: () => void; locating: boolean;
}) {
  const [open, setOpen] = useState<'' | 'cat' | 'place'>('');
  const [town, setTown] = useState('');
  const places = useLoader(() => (open === 'place' ? Api.get('destinations', { q: town.trim() || null }) : Promise.resolve(null)), [open, town]);
  // every category with its count where there is one (the admin's list first, then any others in use)
  const counts: Record<string, number> = {}; cats.forEach((c) => { if (text(c, 'category')) counts[text(c, 'category')] = int(c, 'count'); });
  const list = Array.from(new Set(['Restaurants', ...allCats, ...Object.keys(counts)]));   // Restaurants first
  const row = (icon: string, title: string, sub: string | null, on: boolean, onPress: () => void, right?: string) => (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }}
      style={({ pressed }) => [st.row, { borderRadius: 16, paddingHorizontal: 12, paddingVertical: 11, marginBottom: 6, backgroundColor: on ? '#E12435' : pressed ? '#EFF4FF' : '#F1F5F9', borderWidth: 1, borderColor: on ? '#E12435' : 'rgba(148,163,184,0.14)' }]}>
      <Icon name={icon} size={19} color={on ? '#FFFFFF' : Brand.InkSoft} />
      <View style={{ flex: 1, marginLeft: 10 }}>
        <Txt k="titleSmall" color={on ? '#FFFFFF' : Brand.Ink}>{title}</Txt>
        {sub ? <Txt k="labelSmall" color={on ? 'rgba(255,255,255,0.85)' : Brand.Muted}>{sub}</Txt> : null}
      </View>
      {right ? <Txt k="labelMedium" bold color={on ? '#FFFFFF' : Brand.Muted}>{right}</Txt> : null}
      {on ? <Icon name="check" size={18} color="#061121" style={{ marginLeft: 6 }} /> : null}
    </Pressable>
  );
  return (
    <TopBar style={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: 12 }}>
      <View style={st.row}>
        <View style={{ flex: 1 }}>
          <Txt k="headlineSmall" color={Brand.Ink}>Services</Txt>
          <Txt k="labelMedium" color={Brand.Muted}>Cabs, guides, chefs and dining</Txt>
        </View>
        <OffBar><Press onPress={() => setOpen('place')} accessibilityRole="button" accessibilityLabel={'Location: ' + (place || 'Everywhere')}
          style={[st.row, { gap: 5, borderRadius: 999, paddingLeft: 10, paddingRight: 8, paddingVertical: 7, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1',
            shadowColor: '#1E3A5F', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 }]}>
          <Icon name={place === 'Near me' ? 'my-location' : 'location-on'} size={16} color="#B45309" />
          <Txt k="labelMedium" bold color="#0F172A" numberOfLines={1} style={{ maxWidth: 110 }}>{locating ? 'Finding you…' : place || 'Everywhere'}</Txt>
          <Icon name="expand-more" size={18} color="#475569" />
        </Press></OffBar>
      </View>
      {/* the floating search capsule */}
      <OffBar>
      <View style={[st.row, { marginTop: 12, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', paddingLeft: 14, paddingRight: 5, paddingVertical: 5,
        shadowColor: '#94A3B8', shadowOpacity: 0.55, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 6 }]}>
        <Icon name="search" size={20} color="#B45309" />
        <TextInput value={q} onChangeText={setQ} onSubmitEditing={go} returnKeyType="search" placeholder="Search cab, guide, chef…" placeholderTextColor={Brand.Muted}
          style={{ flex: 1, marginLeft: 8, fontSize: 15, color: Brand.Ink, paddingVertical: 8 }} accessibilityLabel="What do you need" />
        {q ? <Pressable onPress={() => setQ('')} hitSlop={8} style={{ paddingHorizontal: 6 }} accessibilityLabel="Clear"><Icon name="close" size={18} color={Brand.Muted} /></Pressable> : null}
        <Press onPress={go} accessibilityRole="button" accessibilityLabel="Search" style={[st.row, { borderRadius: 999, backgroundColor: '#FFC21A', paddingHorizontal: 18, paddingVertical: 10, shadowColor: '#F0A800', shadowOpacity: 0.45, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 3 }]}>
          <OffBar><Txt k="labelLarge" bold color="#1A1300">Search</Txt></OffBar>
        </Press>
      </View>
      </OffBar>
      <Sheet open={open === 'cat'} onClose={() => setOpen('')} title="Category">
        {list.map((c) => row('label', c, null, cat === c, () => { setCat(c); setOpen(''); }, counts[c] ? String(counts[c]) : undefined))}
      </Sheet>
      <Sheet open={open === 'place'} onClose={() => setOpen('')} title="Location">
        {row('my-location', 'Near me', 'Services within 40 km of you', place === 'Near me', () => { setOpen(''); nearMe(); })}
        {row('public', 'Everywhere', 'All towns', !place, () => { onPlace(''); setOpen(''); })}
        <View style={[st.row, { borderRadius: 16, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: 'rgba(148,163,184,0.14)', paddingLeft: 12, paddingRight: 5, marginVertical: 6 }]}>
          <Icon name="edit-location-alt" size={19} color={Brand.InkSoft} />
          <TextInput value={town} onChangeText={setTown} placeholder="Type a town or area" placeholderTextColor={Brand.Muted} returnKeyType="done"
            onSubmitEditing={() => { if (town.trim()) { onPlace(town.trim()); setOpen(''); } }} style={{ flex: 1, marginLeft: 8, fontSize: 15, color: Brand.Ink, paddingVertical: 11 }} />
          {town.trim() ? <Press onPress={() => { onPlace(town.trim()); setOpen(''); }} style={{ borderRadius: 999, backgroundColor: Brand.Sun, paddingHorizontal: 14, paddingVertical: 7 }}><Txt k="labelMedium" bold color="#061121">Use</Txt></Press> : null}
        </View>
        <Txt k="labelMedium" color={Brand.Muted} style={{ marginTop: 6, marginBottom: 6 }}>Popular places</Txt>
        {objs(places.data, 'items').slice(0, 8).map((x) => row('location-on', text(x, 'name'), str(x, 'location'), place === text(x, 'name'), () => { onPlace(text(x, 'name')); setOpen(''); }))}
      </Sheet>
    </TopBar>
  );
}

/** Category icon for a service category name. */
function catIcon(c: string): string {
  const x = c.toLowerCase();
  const map: [RegExp, string][] = [[/cab|taxi|transport|car|bike|rental/, 'local-taxi'], [/guide|tour/, 'tour'], [/restaurant|food|meal|dhaba/, 'restaurant'], [/caf|coffee|tea|bakery/, 'local-cafe'],
    [/chef|cook|catering/, 'soup-kitchen'], [/photo|video/, 'photo-camera'], [/spa|massage|wellness|yoga/, 'spa'], [/adventure|trek|sport|rafting/, 'hiking'], [/shop|store|market/, 'storefront'],
    [/doctor|clinic|pharma|medical/, 'local-hospital'], [/event|party|decor/, 'celebration'], [/laundry/, 'local-laundry-service'], [/fuel|petrol|diesel|gas station|cng/, 'local-gas-station'], [/\bev\b|charg/, 'ev-station'], [/pet/, 'pets']];
  return (map.find(([r]) => r.test(x)) || [null, 'room-service'])[1] as string;
}

/** Categories as round icon tiles in one row: each category with how many there are (no "All"). */
function CategoryTiles({ cats, allCats, cat, setCat }: { cats: J[]; allCats: string[]; cat: string; setCat: (v: string) => void }) {
  const counts: Record<string, number> = {}; cats.forEach((c) => { if (text(c, 'category')) counts[text(c, 'category')] = int(c, 'count'); });
  const list = Array.from(new Set(['Restaurants', ...Object.keys(counts), ...allCats]));   // Restaurants first (the one the screen opens on)
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 2, paddingBottom: 4, paddingHorizontal: 16 }} style={{ marginHorizontal: -16 }}>
      {list.map((c) => {
        const on = cat === c; const n = c ? counts[c] : int(cats[0], 'count');
        return (
          <Pressable key={c || 'all'} onPress={() => setCat(c)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={`${c || 'All'}${n ? `, ${n}` : ''}`}
            style={[st.row, { gap: 6, borderRadius: 999, paddingLeft: 10, paddingRight: 12, paddingVertical: 8, backgroundColor: on ? '#C8102E' : 'rgba(255,255,255,0.92)', borderWidth: 1, borderColor: on ? '#C8102E' : '#CBD5E1',
              shadowColor: on ? '#C8102E' : '#1E3A5F', shadowOpacity: on ? 0.3 : 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: on ? 3 : 1 }]}>
            <Icon name={c ? catIcon(c) : 'apps'} size={16} color={on ? '#FFFFFF' : '#B45309'} />
            <Txt k="labelLarge" bold color={on ? '#FFFFFF' : '#0F172A'}>{c || 'All'}</Txt>
            {n ? <View style={{ borderRadius: 999, backgroundColor: on ? 'rgba(255,255,255,0.22)' : '#F1F5F9', paddingHorizontal: 6, paddingVertical: 1 }}><Txt k="labelSmall" mono color={on ? '#FFFFFF' : '#334155'}>{n}</Txt></View> : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function ServiceRow({ s, index }: { s: J; index: number }) {
  const phone = str(s, 'phone'); const wa = str(s, 'whatsapp');
  const [trip, setTrip] = useState(false);
  const cats = arr<string>(s, 'categories').length ? arr<string>(s, 'categories').map(String) : [text(s, 'category')];
  const km = num(s, 'km');
  const stats = obj(s, 'stats');
  const popular = bool(s, 'featured') || int(stats, 'groups') > 0;
  const sub = [str(s, 'address') || text(s, 'location'), int(stats, 'visitors_30') ? `${int(stats, 'visitors_30')} visited` : '', int(stats, 'groups') ? `${int(stats, 'groups')} group trip${int(stats, 'groups') === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ');
  return (
    <Press card index={index} scaleTo={0.98} onPress={() => Nav.navigate(`service/${int(s, 'id')}`)} accessibilityLabel={text(s, 'title')}
      style={{ borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.92)', borderWidth: popular ? 1.5 : 1, borderColor: popular ? '#E12435' : 'rgba(203,213,225,0.8)', marginBottom: 16, overflow: 'hidden',
        shadowColor: popular ? '#C8102E' : '#1E3A5F', shadowOpacity: popular ? 0.22 : 0.12, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 4 }}>
      <View style={{ height: 200, backgroundColor: '#1E293B', alignItems: 'center', justifyContent: 'center' }}>
        {str(s, 'image') ? <Image source={{ uri: str(s, 'image')! }} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} contentFit="cover" accessibilityLabel={text(s, 'title')} /> : <Icon name={catIcon(cats[0] || '')} size={48} color="#CBD5E1" />}
        <LinearGradient colors={['rgba(15,23,42,0.35)', 'rgba(15,23,42,0)', 'rgba(15,23,42,0.70)', 'rgba(15,23,42,0.95)']} locations={[0, 0.3, 0.68, 1]} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
        <View style={[st.row, { position: 'absolute', left: 12, top: 12, gap: 6 }]}>
          <View style={[st.row, { gap: 4, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.95)', paddingHorizontal: 9, paddingVertical: 4 }]}>
            <Icon name={catIcon(cats[0] || '')} size={13} color="#B45309" /><Txt k="labelSmall" bold color="#0F172A" numberOfLines={1}>{cats[0]}</Txt>
          </View>
          {bool(s, 'sponsored') ? <SponsoredTag short onPhoto style={{ paddingVertical: 4 }} /> : null}
          {popular ? <LinearGradient colors={['#9E0F26', '#C8102E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 }}><Txt k="labelSmall" bold color="#FFFFFF">POPULAR</Txt></LinearGradient> : null}
        </View>
        {km !== null ? (
          <View style={[st.row, { position: 'absolute', right: 12, top: 12, gap: 3, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.95)', paddingHorizontal: 9, paddingVertical: 4 }]}>
            <Icon name="near-me" size={12} color="#166534" /><Txt k="labelSmall" mono color="#166534">{km < 1 ? `${Math.round(km * 1000)} m` : `${km} km`}</Txt>
          </View>
        ) : null}
        <View style={{ position: 'absolute', left: 14, right: 14, bottom: 12 }}>
          <View style={[st.row, { gap: 6 }]}>
            <Txt k="titleLarge" bold color="#FFFFFF" numberOfLines={1} style={{ flexShrink: 1, textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 6 }}>{text(s, 'title')}</Txt>
            {bool(s, 'contact_shown') || bool(s, 'verified') ? <Icon name="verified" size={17} color="#6EE7B7" /> : null}
            <View style={{ flex: 1 }} />
            {num(s, 'rating') !== null ? <View style={[st.row, { gap: 3, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.95)', paddingHorizontal: 8, paddingVertical: 3 }]}><Icon name="star" size={13} color="#D97706" /><Txt k="labelSmall" mono color="#0F172A">{num(s, 'rating')}</Txt></View> : null}
          </View>
          <View style={[st.row, { gap: 4, marginTop: 2 }]}><Icon name="place" size={13} color="#FCD34D" /><Txt k="bodySmall" color="#E2E8F0" numberOfLines={1} style={{ flex: 1 }}>{sub}</Txt></View>
        </View>
        {str(s, 'order_url') ? <View style={{ position: 'absolute', right: 12, top: km !== null ? 44 : 12 }}><OrderBadge solid /></View> : null}
      </View>
      <View style={{ paddingHorizontal: 14, paddingTop: 10, paddingBottom: 14 }}>
        <ServiceBadges s={s} />
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
          {str(s, 'directions') ? (
            <Pressable onPress={() => Linking.openURL(str(s, 'directions')!).catch(() => {})} accessibilityRole="button" accessibilityLabel="Directions"
              style={({ pressed }) => [st.row, { flex: 1, justifyContent: 'center', gap: 6, borderRadius: 999, paddingVertical: 12, backgroundColor: pressed ? '#EEF2F8' : '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1' }]}>
              <Icon name="directions" size={18} color="#1D4ED8" /><Txt k="labelLarge" bold color="#0F172A">Directions</Txt>
            </Pressable>
          ) : phone || wa ? (
            <Pressable onPress={() => Linking.openURL(phone ? 'tel:' + phone.replace(/[^\d+]/g, '') : waLink(wa!)).catch(() => {})} accessibilityRole="button" accessibilityLabel={phone ? 'Call' : 'WhatsApp'}
              style={({ pressed }) => [st.row, { flex: 1, justifyContent: 'center', gap: 6, borderRadius: 999, paddingVertical: 12, backgroundColor: pressed ? '#EEF2F8' : '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1' }]}>
              <Icon name={phone ? 'call' : 'chat'} size={18} color="#166534" /><Txt k="labelLarge" bold color="#0F172A">{phone ? 'Call' : 'WhatsApp'}</Txt>
            </Pressable>
          ) : null}
          <Pressable onPress={() => setTrip(true)} accessibilityRole="button" accessibilityLabel={`Add ${text(s, 'title')} to a group trip`} style={{ flex: 1, borderRadius: 999, overflow: 'hidden', shadowColor: '#F0A800', shadowOpacity: 0.4, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 4 }}>
            <LinearGradient colors={['#FFD84D', '#FFC21A', '#F7AE0A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.6 }} style={[st.row, { justifyContent: 'center', gap: 6, paddingVertical: 12 }]}>
              <Icon name="add-circle-outline" size={18} color="#1A1300" /><Txt k="labelLarge" bold color="#1A1300">Add to trip</Txt>
            </LinearGradient>
          </Pressable>
        </View>
      </View>
      {trip ? <AddToTripDialog serviceId={int(s, 'id')} title={text(s, 'title')} onClose={() => setTrip(false)} /> : null}
    </Press>
  );
}

/** Is a place open at a moment (from its opening / closing time "HH:MM")? Same rules as the server; null when unknown. */
export function openStateAt(opens: string | null | undefined, closes: string | null | undefined, at: Date): { state: 'open' | 'closing' | 'closed'; label: string } | null {
  if (!opens || !closes) return null;
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const lab = (t: string) => { const h = Number(t.slice(0, 2)); const mi = Number(t.slice(3, 5)); return `${h % 12 || 12}${mi ? ':' + String(mi).padStart(2, '0') : ''} ${h < 12 ? 'am' : 'pm'}`; };
  const o = m(opens); const c = m(closes); const now = at.getHours() * 60 + at.getMinutes();
  if (o === c) return { state: 'open', label: 'Open 24 hours' };
  const open = o < c ? now >= o && now < c : now >= o || now < c;
  if (!open) return { state: 'closed', label: `Closed when you get there · opens ${lab(opens)}` };
  const left = (c - now + 1440) % 1440;
  return left <= 60 ? { state: 'closing', label: `Closes at ${lab(closes)} — soon after you arrive` } : { state: 'open', label: `Open when you arrive · closes ${lab(closes)}` };
}

/** Open now / Closes soon (highlighted) / Closed, and a restaurant's Veg / Non-veg / Veg & non-veg. */
export function ServiceBadges({ s, big }: { s: J; big?: boolean }) {
  const h = obj(s, 'hours_now'); const f = obj(s, 'food');
  if (!h && !f) return null;
  // opening hours, clearly: a solid green "Open now", an amber "Closes soon" with a glow, a solid red "Closed",
  // and the day's times next to it (6 am – 11 pm)
  const tone: Record<string, [string, string, string, string]> = {
    open: ['#16A34A', '#FFFFFF', 'schedule', 'Open now'], closing: ['#F59E0B', '#1A1300', 'hourglass-bottom', 'Closes soon'], closed: ['#DC2626', '#FFFFFF', 'do-not-disturb-on', 'Closed'],
  };
  const state = text(h, 'state');
  const [bg, fg, icon, word] = tone[state] || tone.open;
  const range = str(h, 'opens') && str(h, 'closes') ? `${text(h, 'opens')} – ${text(h, 'closes')}` : '';
  const after = state === 'closed' ? text(h, 'label').replace(/^Closed\s*·\s*/, '') : state === 'closing' ? text(h, 'label').replace(/^Closes soon\s*·\s*/, 'at ') : '';
  const fTone: Record<string, [string, string]> = { veg: ['#EAF7EE', '#1B7A3A'], nonveg: ['#FDECEC', '#B3261E'], both: ['#F1F3F7', '#24324A'] };
  const [fbg, ffg] = fTone[text(f, 'type')] || fTone.both;
  const pad = big ? { paddingHorizontal: 11, paddingVertical: 6 } : { paddingHorizontal: 9, paddingVertical: 4 };
  const dot = (c: string) => <View style={{ width: 10, height: 10, borderRadius: 2, borderWidth: 1.5, borderColor: c, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: c }} /></View>;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: big ? 8 : 6 }}>
      {h ? (
        <View style={[st.row, pad, { gap: 4, borderRadius: 999, backgroundColor: bg, shadowColor: bg, shadowOpacity: 0.45, shadowRadius: state === 'closing' ? 10 : 6, shadowOffset: { width: 0, height: 3 }, elevation: 3 }]}
          accessibilityLabel={text(h, 'label') + (range ? `, hours ${range}` : '')}>
          <Icon name={icon} size={big ? 15 : 13} color={fg} />
          <Txt k={big ? 'labelMedium' : 'labelSmall'} bold color={fg} numberOfLines={1}>{word}{after ? ` · ${after}` : ''}</Txt>
        </View>
      ) : null}
      {range ? (
        <View style={[st.row, pad, { gap: 4, borderRadius: 999, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0' }]}>
          <Icon name="access-time" size={big ? 14 : 12} color="#334155" />
          <Txt k={big ? 'labelMedium' : 'labelSmall'} mono color="#0F172A" numberOfLines={1}>{range}</Txt>
        </View>
      ) : null}
      {str(h, 'days') ? (
        <View style={[st.row, pad, { gap: 4, borderRadius: 999, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0' }]} accessibilityLabel={`Open ${text(h, 'days')}. ${text(h, 'days_off')}`}>
          <Icon name="event-available" size={big ? 14 : 12} color="#334155" />
          <Txt k={big ? 'labelMedium' : 'labelSmall'} bold color="#0F172A" numberOfLines={1}>{text(h, 'days')}</Txt>
        </View>
      ) : null}
      {f ? (
        <View style={[st.row, pad, { gap: 4, borderRadius: 999, backgroundColor: fbg }]} accessibilityLabel={text(f, 'label')}>
          {text(f, 'type') === 'both' ? <>{dot('#1B7A3A')}{dot('#B3261E')}</> : dot(ffg)}
          <Txt k={big ? 'labelMedium' : 'labelSmall'} bold color={ffg}>{text(f, 'label')}</Txt>
        </View>
      ) : null}
    </View>
  );
}

/** "Order online" mark: the business takes orders online (Swiggy, Zomato, its own ordering page). */
export function OrderBadge({ solid }: { solid?: boolean }) {
  return (
    <View style={[st.row, { borderRadius: 50, backgroundColor: solid ? '#0E8A5F' : '#E7F6EC', borderWidth: solid ? 0 : 1, borderColor: '#BFE6CF', paddingHorizontal: 9, paddingVertical: 4 }]} accessibilityLabel="Order online available">
      <Icon name="delivery-dining" size={14} color={solid ? '#fff' : '#13723A'} /><Txt k="labelSmall" bold color={solid ? '#fff' : '#13723A'} style={{ marginLeft: 3 }}>Order online</Txt>
    </View>
  );
}

function Quick({ icon, label, onPress, color = Brand.Blue }: { icon: string; label: string; onPress: () => void; color?: string }) {
  return (
    <View style={{ flex: 1 }}><Press onPress={onPress} style={[st.row, { justifyContent: 'center', paddingVertical: 10 }]} accessibilityLabel={label}>
      <Icon name={icon} size={17} color={color} /><Txt k="labelMedium" bold color={color} style={{ marginLeft: 4 }}>{label}</Txt>
    </Press></View>
  );
}
