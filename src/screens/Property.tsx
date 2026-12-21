// A stay or resort: photos, details, rules, reviews and the booking panel (dates, guests, extra guests, rooms, live price).
import { GoogleReviewsCard } from '../ui/reviews';
import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { LiquidLayer } from '../ui/liquid';
import { WebView } from 'react-native-webview';
import { Api, errorText } from '../core/api';
import { AppState, useLoader } from '../core/state';
import { J, arr, bool, int, num, obj, objs, priceLines, str, strings, text } from '../core/json';
import { Brand } from '../theme';
import { Appear, HeadButton, Press, TopBar, Avatar, BackBar, Bordered, ErrorBox, Gap, Icon, LinkButton, Loading, Notice, Photo, Pill, PriceTable, PrimaryButton, RoundAction, Stars, Txt, initialsOf, money, plural, shareLink, shortDate, st, today } from '../ui/kit';
import { CheckRow, DateRangeField, DateRangeSheet, Field, Segmented, Stepper } from '../ui/inputs';
import { AmenityGrid, DetailSection, ExpandRow, FlipFacts, HeroGallery, PRICE_BAR_SPACE, PriceBar, RatingBadge, RefundTimeline, TimeTiles, TitleCard } from '../ui/detail';
import { RefundTag, isRefundable } from '../ui/cards';
import { Dialog, ExpandText, Sheet, copyText, openMaps } from '../ui/sheets';
import { WebMap } from '../ui/webmap';
import { Nav, enc, intParam, useParams } from '../nav';

export default function PropertyScreen() {
  const prm = useParams();
  const kind = prm.kind || 'stay'; const id = intParam(prm.id);
  const l = useLoader(() => Api.get(`properties/${id}`, { kind }), [kind, id]);
  const [sheet, setSheet] = useState(false);
  const p = l.data;
  useEffect(() => { Api.post('visit', { kind, id }).catch(() => {}); }, [kind, id]);

  if (!p) return <View style={{ flex: 1 }}><BackBar title="" onBack={Nav.back} />{l.loading ? <Loading /> : <ErrorBox message={l.error || 'Not found.'} onRetry={l.reload} />}</View>;

  const price = obj(p, 'price') || {};
  const photos = objs(p, 'photos').map((x) => text(x, 'url')).filter(Boolean);
  if (!photos.length && str(p, 'image')) photos.push(str(p, 'image')!);
  const badges = obj(p, 'badges') || {};
  // key facts as flip cards — beds and bathrooms are shown in "Where you'll sleep", so not here
  const facts = objs(p, 'facts').filter((x) => !/^(beds|bathrooms)$/i.test(text(x, 'label')));
  const g = obj(p, 'guests');
  const extraPolicy = objs(p, 'policies').find((x) => text(x, 'title').startsWith('Extra guests'));
  const amen = strings(p, 'amenities');
  const rooms = objs(p, 'rooms');
  const times = obj(p, 'times');
  const pol = objs(p, 'policies').filter((x) => !text(x, 'title').startsWith('Extra guests'));
  const rules = strings(p, 'house_rules');
  const canc = obj(p, 'cancellation_policy');
  const rs = obj(p, 'reviews_summary');
  const host = obj(p, 'host');
  const coords = arr<number>(p, 'coords');
  const offer = num(price, 'offer_nightly'); const nightly = num(price, 'nightly');
  const factIcon = (f: string) => { const x = f.toLowerCase(); return x.includes('bed') ? 'bed' : x.includes('bath') ? 'bathtub' : x.includes('guest') || x.includes('up to') ? 'people' : 'home'; };

  return (
    <View style={{ flex: 1 }}>
      {obj(price, 'offer') ? <ListingOfferDialog k={`${kind}-${id}`} title={text(p, 'title')} price={price} o={obj(price, 'offer')!} book={() => setSheet(true)} /> : null}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: PRICE_BAR_SPACE }}>
        <TopBar extend={110} style={[st.row, { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 8, gap: 10 }]}>
          <HeadButton icon="arrow-back" label="Back" onPress={Nav.back} />
          <View style={{ flex: 1 }}>
            <Txt k="titleMedium" bold numberOfLines={1}>{kind === 'resort' ? 'Resort details' : 'Stay details'}</Txt>
            <Txt k="bodySmall" color={Brand.Muted} numberOfLines={1}>{[str(p, 'type'), str(p, 'place') || str(p, 'location')].filter(Boolean).join(' · ')}</Txt>
          </View>
          <HeadButton icon="share" label="Share" onPress={() => shareLink(text(p, 'title'), Api.url((kind === 'resort' ? 'resorts/' : 'stays/') + id))} />
        </TopBar>
        <Appear><HeroGallery inset={14} ratio={1.55} urls={photos} onOpen={(u) => Nav.navigate('photo?url=' + enc(u) + '&title=' + enc(text(p, 'title')))} /></Appear>
        <View style={{ paddingHorizontal: 16, paddingTop: 14 }}>
          <View style={[st.row, { gap: 6, flexWrap: 'wrap' }]}>
            {bool(badges, 'verified') ? <View style={{ borderRadius: 6, backgroundColor: '#E8F7EF', paddingHorizontal: 8, paddingVertical: 3 }}><Txt k="labelSmall" bold color="#0E8A5F">GROUND VERIFIED</Txt></View> : null}
            {str(p, 'type') ? <View style={{ borderRadius: 6, backgroundColor: '#EEF1F6', paddingHorizontal: 8, paddingVertical: 3 }}><Txt k="labelSmall" bold color="#4A5468">{text(p, 'type').toUpperCase()}</Txt></View> : null}
            {bool(badges, 'favourite') ? <View style={{ borderRadius: 6, backgroundColor: '#FFF4E0', paddingHorizontal: 8, paddingVertical: 3 }}><Txt k="labelSmall" bold color="#8A4B00">GUEST FAVOURITE</Txt></View> : null}
          </View>
          <Txt k="headlineSmall" style={{ marginTop: 8, fontSize: 22, lineHeight: 28 }}>{text(p, 'title')}</Txt>
          <View style={[st.row, { marginTop: 4 }]}>
            <Icon name="place" size={15} color={Brand.Muted} />
            <Txt color={Brand.Muted} numberOfLines={1} style={{ flexShrink: 1 }}> {[str(p, 'area'), str(p, 'location')].filter(Boolean).join(', ')}</Txt>
            {coords.length === 2 ? <Pressable onPress={() => openMaps(coords[0], coords[1], text(p, 'title'))} hitSlop={6} accessibilityRole="link"><Txt bold color="#0B6BD6"> · View on map</Txt></Pressable> : null}
          </View>
          <View style={{ marginTop: 8 }}><RatingBadge rating={num(p, 'rating')} count={int(p, 'reviews')} /></View>
          {canc && canc.refundable === false ? <View style={{ marginTop: 8, alignSelf: 'flex-start' }}><Pill text="🚫 Non-refundable" tone="bad" /></View> : null}
          {obj(price, 'offer') ? (
            <View style={[st.row, { marginTop: 12, borderRadius: 12, backgroundColor: '#FFF6E5', padding: 12, gap: 10 }]}>
              <Icon name="local-offer" size={20} color="#C26A00" />
              <View style={{ flex: 1 }}>
                <Txt k="titleSmall" color="#8A4B00">{text(obj(price, 'offer'), 'badge')} applied automatically</Txt>
                <Txt k="bodySmall" color="#8A4B00">Code <Txt k="bodySmall" mono color="#8A4B00">{text(obj(price, 'offer'), 'code')}</Txt>{str(obj(price, 'offer'), 'terms') ? ` · ${text(obj(price, 'offer'), 'terms').toLowerCase()}` : ''}</Txt>
              </View>
            </View>
          ) : null}
          {text(p, 'booking_mode') === 'request' ? <><Gap h={8} /><Notice text="The host approves each request — you pay only after they accept." tone="warn" /></> : null}
          {facts.length ? <><Gap h={14} /><FlipFacts items={facts.map((f) => {
            const label = text(f, 'label'), value = text(f, 'value'), l = label.toLowerCase();
            return { label, value, icon: /type/.test(l) ? 'home' : /bedroom/.test(l) ? 'bed' : /guest/.test(l) ? 'people' : /room/.test(l) ? 'meeting-room' : factIcon(value),
              note: /type/.test(l) ? `A ${value.toLowerCase()} stay` : /bedroom/.test(l) ? 'Beds in each room below' : /guest/.test(l) ? `${value.replace(/^up to /i, '')} people can stay` : value };
          })} /></> : null}
          {/* pick dates: opens the booking sheet (dates, guests, price) */}
          <Txt k="titleMedium" bold style={{ marginTop: 18 }}>Select dates</Txt>
          <Press onPress={() => setSheet(true)} accessibilityRole="button" accessibilityLabel="Select dates" style={[st.row, { marginTop: 8, borderRadius: 12, borderWidth: 1, borderColor: '#E2E6EC', backgroundColor: '#FFFFFF' }]}>
            {(['CHECK-IN', 'CHECK-OUT'] as const).map((l, i) => (
              <View key={l} style={{ flex: 1, paddingHorizontal: 12, paddingVertical: 10, borderLeftWidth: i ? 1 : 0, borderLeftColor: '#E2E6EC' }}>
                <Txt k="labelSmall" color={Brand.Muted} style={{ letterSpacing: 0.4 }}>{l}</Txt>
                <Txt k="titleSmall" bold color="#0B6BD6">Choose date</Txt>
              </View>
            ))}
          </Press>
          {str(p, 'cancellation') || str(canc, 'label') ? <Txt k="labelMedium" color="#0E8A5F" style={{ marginTop: 8 }}>✓ {str(p, 'cancellation') || str(canc, 'label')}</Txt> : null}
          <Gap h={8} />
        </View>
        <View style={{ marginTop: 6 }}>
          {g || extraPolicy ? (
            <DetailSection title="Guests" icon="people">
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {g && g.included !== undefined && g.included !== null ? <GuestStat value={String(g.included)} label="included in the price" /> : null}
                {g && g.max !== undefined && g.max !== null ? <GuestStat value={String(g.max)} label="guests at most" /> : null}
              </View>
              {extraPolicy ? <Txt color={Brand.InkSoft} style={{ marginTop: 10 }}>{text(extraPolicy, 'text')}</Txt> : null}
            </DetailSection>
          ) : null}
          {str(p, 'description') ? <DetailSection title="About this place" icon="info-outline"><ExpandText text={str(p, 'description')!} /></DetailSection> : null}
          <NearbyEssentials list={objs(p, 'essentials')} hospitals={objs(p, 'hospitals')} />
          {objs(obj(p, 'beds'), 'rooms').length || int(obj(obj(p, 'beds'), 'baths'), 'common') > 0 ? (
            <DetailSection title="Where you'll sleep" icon="bed" sub={(() => { const t = [text(obj(p, 'beds'), 'summary'), text(obj(obj(p, 'beds'), 'baths'), 'text')].filter(Boolean).join(' · '); return t.charAt(0).toUpperCase() + t.slice(1); })()}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                {objs(obj(p, 'beds'), 'rooms').map((r, i) => (
                  <View key={i} style={{ width: 150, borderRadius: 18, backgroundColor: Brand.Page, padding: 14 }}>
                    <Icon name="king-bed" size={24} color={Brand.Blue} />
                    <Txt k="titleSmall" style={{ marginTop: 6 }}>{text(r, 'name')}</Txt>
                    {objs(r, 'beds').map((b, j) => <Txt key={j} k="bodySmall" color={Brand.InkSoft}>{int(b, 'count')} {text(b, 'label').toLowerCase()}</Txt>)}
                    {bool(r, 'bath') ? <Txt k="labelSmall" bold color={Brand.TealDark} style={{ marginTop: 4 }}>🚿 Attached bathroom</Txt> : null}
                  </View>
                ))}
                {int(obj(obj(p, 'beds'), 'baths'), 'common') > 0 ? (
                  <View style={{ width: 150, borderRadius: 18, borderWidth: 1, borderStyle: 'dashed', borderColor: Brand.Line, padding: 14 }}>
                    <Icon name="shower" size={24} color={Brand.Blue} />
                    <Txt k="titleSmall" style={{ marginTop: 6 }}>{plural(int(obj(obj(p, 'beds'), 'baths'), 'common'), 'common bathroom')}</Txt>
                    <Txt k="bodySmall" color={Brand.InkSoft}>Shared, outside the bedrooms</Txt>
                  </View>
                ) : null}
              </ScrollView>
            </DetailSection>
          ) : null}
          {amen.length ? <DetailSection title="What this place offers" icon="checklist"><AmenityGrid items={amen} /></DetailSection> : null}
          {rooms.length ? (
            <DetailSection title="Rooms" icon="bed" sub="Choose your room and plan when you book">
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
                {rooms.map((r, i) => (
                  <View key={i} style={{ width: 250, borderRadius: 18, backgroundColor: Brand.Page, overflow: 'hidden' }}>
                    <Photo url={str(r, 'image')} corner={0} style={{ width: '100%', aspectRatio: 1.6 }} />
                    <View style={{ padding: 12 }}>
                      <Txt k="titleMedium">{text(r, 'name')}</Txt>
                      <Txt k="bodySmall" color={Brand.InkSoft}>{[str(r, 'bed'), str(r, 'view'), `${int(r, 'max_guests')} guests`].filter(Boolean).join(' · ')}</Txt>
                      {int(r, 'max_extra') > 0 ? <Txt k="bodySmall" color={Brand.TealDark}>+{int(r, 'max_extra')} extra · {money(num(r, 'extra_fee'))} each / night</Txt> : null}
                      {objs(r, 'plans').slice(0, 3).map((pl, j) => (
                        <View key={j} style={[st.row, { marginTop: 6 }]}>
                          <Txt k="bodySmall" style={{ flex: 1 }}>{text(pl, 'name')}</Txt>
                          <Txt k="titleSmall" color={Brand.BlueDark}>{money(num(pl, 'offer_price') ?? num(pl, 'price'))}</Txt>
                        </View>
                      ))}
                    </View>
                  </View>
                ))}
              </ScrollView>
            </DetailSection>
          ) : null}
          {coords.length === 2 ? (
            <DetailSection title="Where you'll be" icon="map">
              <StayMap lat={coords[0]} lng={coords[1]} title={text(p, 'title')} />
              <Txt k="bodySmall" color={Brand.InkSoft} style={{ marginTop: 8 }}>{text(p, 'location')}</Txt>
            </DetailSection>
          ) : null}
          {times ? (
            <DetailSection title="Check-in and check-out" icon="schedule">
              {(() => { const ci = str(times, 'check_in') || str(times, 'checkin'); const co = str(times, 'check_out') || str(times, 'checkout');
                return ci && co ? <TimeTiles leftLabel="Check-in from" left={ci} rightLabel="Check-out by" right={co} /> : <Txt color={Brand.InkSoft}>{text(times, 'label')}</Txt>; })()}
            </DetailSection>
          ) : null}
          {pol.length || rules.length ? (
            <DetailSection title="Things to know" icon="lightbulb-outline">
              {pol.map((x, i) => <ExpandRow key={i} title={text(x, 'title')} text={text(x, 'text')} />)}
              {rules.length ? <ExpandRow title="House rules" text={rules.map((r) => '• ' + r).join('\n')} /> : null}
            </DetailSection>
          ) : null}
          {canc ? (
            <DetailSection title="Cancellation" icon="event-available" sub={text(canc, 'label')}>
              <RefundTimeline rows={objs(canc, 'policy').map((x) => [text(x, 'when'), int(x, 'refund_percent')])} />
            </DetailSection>
          ) : null}
          {rs && int(rs, 'count') > 0 ? (
            <DetailSection title="Reviews" icon="star-outline">
              <View style={st.row}>
                <Txt k="displaySmall">{(num(p, 'rating') || 0).toFixed(1)}</Txt>
                <View style={{ paddingLeft: 12 }}><Stars rating={num(p, 'rating')} /><Txt k="bodySmall" color={Brand.Muted}>{int(rs, 'count')} reviews from guests who stayed</Txt></View>
              </View>
              <Gap />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                {objs(rs, 'items').slice(0, 8).map((r, i) => (
                  <View key={i} style={{ width: 260, borderRadius: 18, backgroundColor: Brand.Page, padding: 14 }}>
                    <View style={st.row}>
                      <Avatar initials={initialsOf(text(r, 'name'))} size={34} />
                      <View style={{ paddingLeft: 8, flex: 1 }}><Txt k="titleSmall">{text(r, 'name')}</Txt><Txt k="labelSmall" color={Brand.Muted}>{text(r, 'date')}</Txt></View>
                      <Stars rating={num(r, 'rating')} />
                    </View>
                    <Txt color={Brand.InkSoft} numberOfLines={5} style={{ marginTop: 8 }}>{text(r, 'body')}</Txt>
                    {obj(r, 'reply') ? <Txt k="bodySmall" color={Brand.TealDark} numberOfLines={3} style={{ marginTop: 6 }}>Host: {text(obj(r, 'reply'), 'body')}</Txt> : null}
                  </View>
                ))}
              </ScrollView>
            </DetailSection>
          ) : null}
          {bool(p, 'google_reviews') ? <GoogleReviewsCard type={kind === 'resort' ? 'resort' : 'stay'} id={id} wrap={(c) => <DetailSection title="Google reviews" icon="public">{c}</DetailSection>} /> : null}
          <DetailSection title="Your host" icon="person-outline">
            {/* the host card: who they are, then Chat (red) and Directions */}
            <View style={{ borderRadius: 22, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E6E9EF', padding: 14,
              shadowColor: '#0B1D38', shadowOpacity: 0.07, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 2 }}>
              {host ? (
                <View style={st.row}>
                  <LinearGradient colors={['#C8102E', '#FF5A4E', '#14305E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 56, height: 56, borderRadius: 28, padding: 3 }}>
                    <View style={{ flex: 1, borderRadius: 25, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
                      <Avatar initials={initialsOf(text(host, 'name'))} size={46} />
                    </View>
                  </LinearGradient>
                  <View style={{ flex: 1, paddingLeft: 12 }}>
                    <Txt k="titleMedium">{text(host, 'name')}</Txt>
                    <Txt k="bodySmall" color={Brand.Muted}>{int(host, 'since') > 0 ? `Hosting since ${int(host, 'since')}` : 'Your host'}{bool(p, 'chat') ? ' · replies in chat' : ''}</Txt>
                  </View>
                </View>
              ) : null}
              {bool(p, 'chat') || coords.length === 2 ? (
                <View style={{ flexDirection: 'row', gap: 8, marginTop: host ? 14 : 0 }}>
                  {bool(p, 'chat') ? (
                    <Pressable onPress={() => Nav.navigate(`chat/${kind}/${id}`)} accessibilityRole="button" accessibilityLabel="Chat with the host" style={{ flex: 1.4, borderRadius: 999, overflow: 'hidden' }}>
                      <LinearGradient colors={['#C8102E', '#E12435', '#FF5A4E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.4 }} style={[st.row, { justifyContent: 'center', gap: 7, paddingVertical: 13 }]}>
                        <Icon name="chat" size={18} color="#FFFFFF" /><Txt k="labelLarge" bold color="#FFFFFF" numberOfLines={1}>Chat with {host ? text(host, 'name').split(' ')[0] : 'the host'}</Txt>
                      </LinearGradient>
                    </Pressable>
                  ) : null}
                  {coords.length === 2 ? (
                    <Pressable onPress={() => openMaps(coords[0], coords[1], text(p, 'title'))} accessibilityRole="button" style={[st.row, { flex: 1, justifyContent: 'center', gap: 6, borderRadius: 999, borderWidth: 1.2, borderColor: '#DCE1E8', backgroundColor: '#FFFFFF', paddingVertical: 12 }]}>
                      <Icon name="directions" size={18} color="#14305E" /><Txt k="labelLarge" bold color="#14305E">Directions</Txt>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
            </View>
          </DetailSection>
          <Gap h={8} />
        </View>
      </ScrollView>
      <PriceBar price={money(offer ?? nightly)} unit={kind === 'resort' ? '/ room night' : '/ night'} was={offer !== null && nightly !== null && offer < nightly ? money(nightly) : null}
        note={obj(p, 'hourly_booking') ? `Also by the hour · ${money(num(obj(p, 'hourly_booking'), 'price_guest'))}/hour` : str(p, 'cancellation') || str(canc, 'label')}
        button={(
          <Press onPress={() => setSheet(true)} style={[st.redShadow, { borderRadius: 50, overflow: 'hidden' }]} accessibilityRole="button" accessibilityLabel="Book now">
            <LinearGradient colors={['#C8102E', '#E12435', '#FF5A4E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.4 }} style={{ paddingHorizontal: 26, paddingVertical: 15 }}>
              <Txt k="titleSmall" bold color="#fff" style={{ letterSpacing: 0.6 }}>{text(p, 'booking_mode') === 'request' ? 'REQUEST TO BOOK' : 'BOOK NOW'}</Txt>
            </LinearGradient>
          </Press>
        )} />
      {sheet ? <BookingSheet kind={kind} id={id} p={p} onClose={() => setSheet(false)} /> : null}
    </View>
  );
}

function GuestStat({ value, label }: { value: string; label: string }) {
  return <View style={{ flex: 1, borderRadius: 16, backgroundColor: Brand.Page, padding: 14 }}><Txt k="headlineSmall" color={Brand.BlueDark}>{value}</Txt><Txt k="bodySmall" color={Brand.InkSoft}>{label}</Txt></View>;
}

/** Dates, guests (with children's ages), rooms and plans for resorts, food and coupon → the live price, then "Reserve". */
/** "14:30" → "2:30 pm" */
export const hm12 = (t: string) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
const addHours = (t: string, n: number) => { const [h, m] = t.split(':').map(Number); const x = h * 60 + m + n * 60; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };

/** Book by the hour: a day, how many hours, a free start time → the price, then "Reserve". */
function HourlyPart({ kind, id, p, h, onClose }: { kind: string; id: number; p: J; h: J; onClose: () => void }) {
  const [date, setDate] = useState(today());
  const [pick, setPick] = useState(today());
  const [dayOpen, setDayOpen] = useState(false);
  const min = int(h, 'min') || 2; const max = int(h, 'max_hours') || 14; const dayAfter = int(h, 'day_after') || 8;
  const [hours, setHours] = useState(min);
  const [adults, setAdults] = useState(2);
  const [start, setStart] = useState('');
  const [starts, setStarts] = useState<string[] | null>(null);
  const [quote, setQuote] = useState<J | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const g = obj(p, 'guests');
  // the free start times for the day and hours, and the price once a start is chosen
  useEffect(() => {
    let off = false;
    setBusy(true); setErr(null); setQuote(null);
    Api.get('availability', { kind, id, hourly: 1, date, hours, start: start || null, adults })
      .then((q) => {
        if (off) return;
        const list = (obj(q, 'hourly')?.starts as string[]) || [];
        setStarts(list);
        if (start && !list.includes(start)) { setStart(''); return; }
        if (bool(q, 'available')) setQuote(q); else if (start || !list.length) setErr(text(q, 'message', 'Not free.'));
      })
      .catch((e) => !off && setErr(errorText(e)))
      .finally(() => !off && setBusy(false));
    return () => { off = true; };
  }, [date, hours, start, adults]);
  return (
    <>
      <Bordered onPress={() => { setPick(date); setDayOpen(true); }}>
        <View style={st.row}><Icon name="calendar-today" color={Brand.Teal} size={20} />
          <View style={{ marginLeft: 10 }}><Txt k="bodySmall" color={Brand.Muted}>Day</Txt><Txt k="titleSmall">{shortDate(date)}{date === today() ? ' · today' : ''}</Txt></View></View>
      </Bordered>
      <DateRangeSheet open={dayOpen} single start={pick} end="" title="Which day?" onClose={() => setDayOpen(false)} onPick={(a) => setPick(a)} onDone={() => { if (pick) { setDate(pick); setStart(''); } setDayOpen(false); }} />
      <Gap h={8} />
      <Stepper label="Hours" value={hours} onChange={(n) => setHours(n)} min={min} max={max}
        note={hours > dayAfter ? `More than ${plural(dayAfter, 'hour')}: charged as one day` : `${money(num(h, 'price_guest'))} an hour · over ${dayAfter} hours costs one day`} />
      <Stepper label="Guests" value={adults} onChange={setAdults} min={1} max={int(g, 'max') || 20} />
      <Gap h={8} />
      <Txt k="titleSmall">Start time</Txt>
      <Gap h={6} />
      {starts === null ? <Loading /> : starts.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {starts.map((t) => (
            <Pressable key={t} onPress={() => setStart(t)} style={{ width: '31.5%', alignItems: 'center', borderRadius: 12, borderWidth: 1.5, borderColor: start === t ? '#E12435' : Brand.Line, backgroundColor: start === t ? '#E12435' : '#FFFFFF', paddingVertical: 9 }}>
              <Txt k="labelMedium" bold color={start === t ? '#FFFFFF' : Brand.Ink}>{hm12(t)}</Txt>
            </Pressable>
          ))}
        </View>
      ) : null}
      <Gap h={8} />
      {err ? <><Notice text={err} tone="bad" /><Gap h={8} /></> : null}
      {quote && start ? (
        <>
          <Bordered>
            <Txt k="titleSmall" color={Brand.BlueDark}>⏱️ {shortDate(date)} · {hm12(start)} – {hm12(addHours(start, hours))}</Txt>
            <Gap h={6} />
            <PriceTable lines={priceLines(quote)} total={num(quote, 'total')} />
            {str(obj(quote, 'cancellation'), 'label') ? <Txt k="bodySmall" color={Brand.TealDark} style={{ marginTop: 4 }}>{str(obj(quote, 'cancellation'), 'label')}</Txt> : null}
          </Bordered>
          <Gap />
          <PrimaryButton text={text(quote, 'booking_mode') === 'request' ? 'Request to book' : 'Reserve these hours'} onPress={() => {
            AppState.set({ reserve: { kind, id, title: text(p, 'title'), image: str(p, 'image'), checkIn: date, checkOut: date, adults, ages: [], food: false, coupon: '',
              roomId: null, planId: null, rooms: 1, quote, hourly: { date, start, hours, label: `${hm12(start)} – ${hm12(addHours(start, hours))}` } } });
            onClose(); Nav.navigate('reserve');
          }} />
        </>
      ) : !start && starts?.length ? <Notice text="Choose a start time to see the price." /> : busy && start ? <Loading /> : null}
    </>
  );
}

function BookingSheet({ kind, id, p, onClose }: { kind: string; id: number; p: J; onClose: () => void }) {
  const hb = obj(p, 'hourly_booking');
  const [mode, setMode] = useState('night');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [adults, setAdults] = useState(2);
  const [ages, setAges] = useState<number[]>([]);
  const [food, setFood] = useState(false);
  const [coupon, setCoupon] = useState(text(obj(obj(p, 'price'), 'offer'), 'code'));
  const rooms = objs(p, 'rooms');
  const [roomId, setRoomId] = useState<number | null>(rooms.length ? int(rooms[0], 'id') : null);
  const [planId, setPlanId] = useState(0);
  const [roomCount, setRoomCount] = useState(1);
  const [quote, setQuote] = useState<J | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const g = obj(p, 'guests');
  const resort = kind === 'resort';
  const reset = () => setQuote(null);

  const check = async () => {
    if (!checkIn || !checkOut) { setErr('Choose your dates first.'); return; }
    setBusy(true); setErr(null); setQuote(null);
    try {
      const q = await Api.get('availability', { kind, id, check_in: checkIn, check_out: checkOut, adults, ages: ages.join(','), food, coupon: coupon.trim() || null,
        room_id: resort ? roomId : null, plan_id: resort ? planId : null, rooms: resort ? roomCount : null });
      if (bool(q, 'available')) setQuote(q); else setErr(text(q, 'message', 'Not available for these dates.'));
    } catch (e) { setErr(errorText(e)); }
    setBusy(false);
  };
  const note = g && g.included !== undefined && g.included !== null ? `${g.included} included in the price${g.max ? ` · up to ${g.max}` : ''}` : undefined;
  const foodInfo = obj(p, 'food');

  return (
    <Sheet open onClose={onClose} title="Your trip">
      {hb ? <><Segmented options={[['night', 'By the night'], ['hour', 'By the hour']]} value={mode} onChange={setMode} /><Gap h={10} /></> : null}
      {hb && mode === 'hour' ? <><HourlyPart kind={kind} id={id} p={p} h={hb} onClose={onClose} /><Gap h={6} /><LinkButton text="Close" onPress={onClose} color={Brand.InkSoft} /></> : <>
      {/* the host's promotions (apply by themselves) and pay-at-property stays */}
      {objs(p, 'promotions').length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
          {objs(p, 'promotions').map((x) => (
            <View key={text(x, 'label')} style={{ borderRadius: 20, backgroundColor: Brand.Blue, paddingHorizontal: 10, paddingVertical: 5 }}><Txt k="labelSmall" bold color="#fff">🏷 {text(x, 'label')}</Txt></View>
          ))}
          <Txt k="labelSmall" color={Brand.Muted} style={{ width: '100%' }}>Applied by itself when your dates qualify — no code needed.</Txt>
        </View>
      ) : null}
      {bool(p, 'pay_at_property') ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 16, backgroundColor: '#F9F8E6', borderWidth: 1, borderColor: '#F5D36B', padding: 12, marginBottom: 10 }}>
          <Txt k="titleLarge">💵</Txt>
          <View style={{ flex: 1 }}><Txt k="titleSmall" bold color="#826217">Pay at property available</Txt><Txt k="bodySmall" color="#826917">Book now and pay the host in cash or UPI when you arrive — nothing to pay online.</Txt></View>
        </View>
      ) : null}
      <DateRangeField checkIn={checkIn} checkOut={checkOut} booked={strings(p, 'booked_dates')} onChange={(a, b) => { setCheckIn(a); setCheckOut(b); reset(); }} />
      <Gap h={8} />
      <Stepper label="Adults" value={adults} onChange={(n) => { setAdults(n); reset(); }} min={1} max={40} note={note} />
      <Stepper label="Children" value={ages.length} onChange={(n) => { setAges((a) => { const b = a.slice(0, n); while (b.length < n) b.push(5); return b; }); reset(); }} min={0} max={10} note="Ages help us price correctly" />
      {ages.map((a, i) => <Stepper key={i} label={`Child ${i + 1} age`} value={a} onChange={(v) => { setAges((x) => x.map((y, j) => (j === i ? v : y))); reset(); }} min={0} max={17} />)}
      {resort && rooms.length ? (
        <>
          <Gap h={8} /><Txt k="titleSmall">Room</Txt>
          {rooms.map((r, i) => {
            const sel = int(r, 'id') === roomId;
            const plans = objs(r, 'plans');
            return (
              <Pressable key={i} onPress={() => { setRoomId(int(r, 'id')); setPlanId(0); reset(); }} style={{ marginVertical: 4, borderRadius: 12, borderWidth: sel ? 2 : 1, borderColor: sel ? Brand.Blue : Brand.Line, padding: 12 }}>
                <Txt k="titleSmall">{text(r, 'name')}</Txt>
                <Txt k="bodySmall" color={Brand.Muted}>{int(r, 'max_guests')} guests included{int(r, 'max_extra') > 0 ? ` · up to ${int(r, 'max_extra')} extra (${money(num(r, 'extra_fee'))}/night each)` : ''}</Txt>
                {sel ? plans.map((pl, j) => (
                  <CheckRow key={j} text={text(pl, 'name') + ' · ' + money(num(pl, 'offer_price') ?? num(pl, 'price'))} checked={planId === int(pl, 'id') || (planId === 0 && j === 0)}
                    onChange={() => { setPlanId(int(pl, 'id')); reset(); }} note={strings(pl, 'inclusions').join(', ') || undefined} />
                )) : null}
              </Pressable>
            );
          })}
          <Stepper label="Rooms" value={roomCount} onChange={(n) => { setRoomCount(n); reset(); }} min={1} max={10} />
        </>
      ) : null}
      {bool(foodInfo, 'offered') ? <CheckRow text={`Add food (${money(num(foodInfo, 'rate'))} per person per day)`} checked={food} onChange={(v) => { setFood(v); reset(); }} /> : null}
      <Gap h={6} />
      <Field label="Coupon code (optional)" value={coupon} onChange={(v) => { setCoupon(v.toUpperCase()); reset(); }} autoCapitalize="none" />
      <Gap h={8} />
      {err ? <><Notice text={err} tone="bad" /><Gap h={8} /></> : null}
      {quote ? (
        <>
          <Bordered>
            <PriceTable lines={priceLines(quote)} total={num(quote, 'total')} />
            {str(obj(quote, 'coupon'), 'message') ? <Txt k="bodySmall" color={bool(obj(quote, 'coupon'), 'applied') ? Brand.TealDark : Brand.Warn}>{str(obj(quote, 'coupon'), 'message')}</Txt> : null}
            {str(obj(quote, 'cancellation'), 'label') ? <Txt k="bodySmall" color={Brand.TealDark} style={{ marginTop: 4 }}>{str(obj(quote, 'cancellation'), 'label')}</Txt> : null}
          </Bordered>
          <Gap />
          <PrimaryButton text={text(quote, 'booking_mode') === 'request' ? 'Request to book' : 'Reserve'} onPress={() => {
            AppState.set({ reserve: { kind, id, title: text(p, 'title'), image: str(p, 'image'), checkIn, checkOut, adults, ages, food, coupon: coupon.trim(),
              roomId: resort ? roomId : null, planId: resort ? planId : null, rooms: resort ? roomCount : 1, quote } });
            onClose(); Nav.navigate('reserve');
          }} />
        </>
      ) : <PrimaryButton text="Check the price" onPress={check} loading={busy} />}
      <Gap h={6} />
      <LinkButton text="Close" onPress={onClose} color={Brand.InkSoft} />
      </>}
    </Sheet>
  );
}

const offerShown = new Set<string>();   // the host's offer pops up once per listing while the app is open

/** The host's special offer on this stay or resort (code applied automatically when booking from here). */
function ListingOfferDialog({ k, title, price, o, book }: { k: string; title: string; price: J; o: J; book: () => void }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { if (offerShown.has(k)) return; const t = setTimeout(() => { offerShown.add(k); setOpen(true); }, 1400); return () => clearTimeout(t); }, [k]);
  const code = text(o, 'code'); const nightly = num(price, 'offer_nightly') || 0;
  return (
    <Dialog open={open} onClose={() => setOpen(false)}>
      <LinearGradient colors={['#BB0022', '#E12435', '#FF4D5A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ margin: -20, marginBottom: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 22, overflow: 'hidden' }}>
        <LiquidLayer waves={[{ color: 'rgba(255,255,255,0.11)', h: 0.45, amp: 8, ms: 10000, reverse: true, bob: 3 }, { color: 'rgba(255,199,44,0.12)', h: 0.3, amp: 8, ms: 7000 }, { color: 'rgba(255,255,255,0.08)', h: 0.18, amp: 5, ms: 5000, reverse: true }]} bubbles={4} />
        <Txt k="labelLarge" color="#FFFFFFE6">✨ We have a special offer for you</Txt>
        <Txt k="headlineMedium" color="#fff" style={{ marginTop: 6 }}>{text(o, 'badge')}</Txt>
        <Txt color="#FFFFFFE6">at {title}</Txt>
      </LinearGradient>
      <View style={{ paddingTop: 20 }}>
        {nightly > 0 ? <Txt k="titleMedium">Offer price {money(nightly)} per night</Txt> : null}
        <View style={[st.row, { marginTop: 10, borderRadius: 14, backgroundColor: Brand.Page, padding: 12 }]}>
          <View style={{ flex: 1 }}><Txt k="labelMedium" color={Brand.Muted}>Your coupon code</Txt><Txt k="titleLarge" mono>{code}</Txt></View>
          <LinkButton text="Copy" onPress={() => copyText(code)} />
        </View>
        <Txt k="bodySmall" color={Brand.InkSoft} style={{ marginTop: 10 }}>You don't need to remember it — the code is added automatically when you book from this page.</Txt>
        {str(o, 'terms') ? <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 4 }}>{str(o, 'terms')}</Txt> : null}
        <PrimaryButton text="Book with this offer" onPress={() => { setOpen(false); book(); }} style={{ marginTop: 14 }} />
        <LinkButton text="Maybe later" onPress={() => setOpen(false)} color={Brand.InkSoft} />
      </View>
    </Dialog>
  );
}

/** Google Maps on the stay page: the stay's spot, which the guest can move and zoom; the button opens Google Maps. */
/** The stay on a map inside the app (Google Maps); tap the pin for directions. */
function StayMap({ lat, lng, title }: { lat: number; lng: number; title: string }) {
  return (
    <View>
      <WebMap height={220} radius={18} pins={[{ lat, lng, label: title, color: Brand.Blue, big: true }]} />
      <Pressable onPress={() => openMaps(lat, lng, title)} accessibilityRole="button" accessibilityLabel="Open in Google Maps"
        style={[st.row, st.shadow, { position: 'absolute', right: 10, bottom: 10, borderRadius: 50, backgroundColor: '#FFFFFF', paddingHorizontal: 12, paddingVertical: 7 }]}>
        <Icon name="open-in-new" size={15} color={Brand.Blue} /><Txt k="labelMedium" bold color={Brand.Blue} style={{ marginLeft: 4 }}>Google Maps</Txt>
      </Pressable>
    </View>
  );
}



/** The nearest hospital, airport and railway station (services in those categories), with the photo, distance, about how long by road and Directions — from TripArro's services list (opens the service), else the stay's saved Google Maps list. */
const ESSENTIAL: Record<string, { icon: string; color: string; bg: string }> = {
  hospital: { icon: 'local-hospital', color: '#DC2626', bg: '#FEF2F2' },
  airport: { icon: 'flight', color: '#1D4ED8', bg: '#EFF6FF' },
  rail: { icon: 'train', color: '#047857', bg: '#ECFDF5' },
};
function NearbyEssentials({ list, hospitals }: { list: J[]; hospitals: J[] }) {
  const items = list.filter((e) => text(e, 'name') && ESSENTIAL[text(e, 'key')]);
  const hosp = hospitals.filter((h) => text(h, 'name'));
  const [allHosp, setAllHosp] = useState(false);
  if (!items.length && !hosp.length) return null;
  const km = (v: number) => (v < 10 ? String(Math.round(v * 10) / 10) : String(Math.round(v))) + ' km';
  const open = (u: string) => { if (/^https:\/\/(www\.)?google\.[a-z.]+\/maps/i.test(u)) Linking.openURL(u).catch(() => {}); };
  return (
    <DetailSection title="Nearby essentials" icon="emergency">
      <View style={{ gap: 10 }}>
        {items.map((e) => {
          const c = ESSENTIAL[text(e, 'key')];
          return (
            <Press key={text(e, 'key')} onPress={() => (int(e, 'service_id') ? Nav.navigate(`service/${int(e, 'service_id')}`) : open(text(e, 'url')))} accessibilityLabel={`${text(e, 'title')}: ${text(e, 'name')}, ${typeof e.km === 'number' ? km(num(e, 'km') || 0) + ' away' : 'in ' + (text(e, 'city') || 'this city')}`}
              style={{ flexDirection: 'row', alignItems: 'stretch', borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E6EAF0', borderLeftWidth: 4, borderLeftColor: c.color, overflow: 'hidden',
                shadowColor: '#061527', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 }}>
              <View style={{ width: 104, minHeight: 104, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
                {text(e, 'image') ? (
                  <>
                    <Photo url={text(e, 'image')} corner={0} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
                    <View style={{ position: 'absolute', left: 6, bottom: 6, width: 28, height: 28, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.94)', alignItems: 'center', justifyContent: 'center' }}><Icon name={c.icon} size={17} color={c.color} /></View>
                  </>
                ) : <Icon name={c.icon} size={38} color={c.color} />}
              </View>
              <View style={{ flex: 1, paddingVertical: 10, paddingHorizontal: 12, gap: 2 }}>
                <Txt k="labelMedium" semi color={c.color}>{text(e, 'title')}</Txt>
                <Txt k="titleSmall" color="#0F172A" numberOfLines={2}>{text(e, 'name')}</Txt>
                <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                  {typeof e.km === 'number' ? <Txt k="titleMedium" bold color="#061527">{km(num(e, 'km') || 0)}</Txt>
                    : <Txt k="labelLarge" semi color="#334155">In {text(e, 'city') || 'this city'}</Txt>}
                  {text(e, 'eta') ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, backgroundColor: '#F1F5F9', paddingHorizontal: 8, paddingVertical: 3 }}>
                      <Icon name="directions-car" size={13} color="#334155" /><Txt k="labelSmall" bold color="#334155">{text(e, 'eta')} by road</Txt>
                    </View>
                  ) : null}
                </View>
              </View>
              <View style={{ justifyContent: 'center', paddingRight: 10 }}>
                <Press onPress={() => open(text(e, 'directions'))} accessibilityLabel={`Directions to ${text(e, 'name')}`}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, backgroundColor: '#FFF1F2', borderWidth: 1, borderColor: '#FECDD3', paddingHorizontal: 10, paddingVertical: 5 }}>
                  <Icon name="directions" size={14} color="#A10019" /><Txt k="labelSmall" bold color="#A10019">Directions</Txt>
                </Press>
              </View>
            </Press>
          );
        })}
        {hosp.length ? (
          <View style={{ borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E6EAF0', paddingHorizontal: 12, paddingTop: 12, paddingBottom: 4,
            shadowColor: '#061527', shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
              <Txt k="titleSmall" bold color="#061527">Hospitals within 25 km</Txt>
              <View style={{ borderRadius: 999, backgroundColor: '#FDECEC', paddingHorizontal: 9, paddingVertical: 2 }}><Txt k="labelSmall" bold color="#DC2626">{hosp.length} found</Txt></View>
            </View>
            {(allHosp ? hosp : hosp.slice(0, 4)).map((h, i) => (
              <Press key={int(h, 'id') || i} onPress={() => (int(h, 'id') ? Nav.navigate(`service/${int(h, 'id')}`) : undefined)} accessibilityLabel={`${text(h, 'name')}, ${typeof h.km === 'number' ? km(num(h, 'km') || 0) : 'in town'}`}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderTopWidth: i ? 1 : 0, borderTopColor: '#F1F4F8' }}>
                <View style={{ width: 46, height: 46, borderRadius: 12, overflow: 'hidden', backgroundColor: '#FEF2F2', alignItems: 'center', justifyContent: 'center' }}>
                  {text(h, 'image') ? <Photo url={text(h, 'image')} corner={0} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} /> : <Icon name="local-hospital" size={22} color="#DC2626" />}
                </View>
                <View style={{ flex: 1 }}>
                  <Txt k="titleSmall" color="#0F172A" numberOfLines={2}>{text(h, 'name')}</Txt>
                  <Txt k="labelSmall" color="#64748B" numberOfLines={1}>{[text(h, 'place'), text(h, 'eta') ? text(h, 'eta') + ' by road' : ''].filter(Boolean).join(' · ')}</Txt>
                </View>
                <View style={{ borderRadius: 999, backgroundColor: '#F1F5F9', paddingHorizontal: 9, paddingVertical: 4 }}>
                  <Txt k="labelMedium" bold color="#061527">{typeof h.km === 'number' ? km(num(h, 'km') || 0) : 'In town'}</Txt>
                </View>
                <Press onPress={() => open(text(h, 'directions'))} accessibilityLabel={`Directions to ${text(h, 'name')}`} hitSlop={6}
                  style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#DC2626', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="directions" size={18} color="#FFFFFF" />
                </Press>
              </Press>
            ))}
            {hosp.length > 4 ? (
              <Press onPress={() => setAllHosp((v) => !v)} accessibilityLabel={allHosp ? 'Show fewer hospitals' : `Show all ${hosp.length} hospitals`}
                style={{ alignItems: 'center', paddingVertical: 10, borderTopWidth: 1, borderTopColor: '#F1F4F8' }}>
                <Txt k="labelLarge" bold color="#DC2626">{allHosp ? 'Show fewer' : `Show all ${hosp.length} hospitals`}</Txt>
              </Press>
            ) : null}
          </View>
        ) : null}
      </View>
    </DetailSection>
  );
}
