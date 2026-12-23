// My trips (stays, resorts and pet services; group trips, tickets, route plans) and one booking's page.
import { PostOnGoogle } from '../ui/reviews';
import React, { useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { Animated, FlatList, Linking, Pressable, ScrollView, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Api, errorText } from '../core/api';
import { AppState, useAppState, useLoader, useSession } from '../core/state';
import { J, bool, int, num, obj, objs, str, strings, text } from '../core/json';
import { Brand, RedBar } from '../theme';
import { BackBar, Card, EmptyBox, ErrorBox, Gap, Icon, KeyValue, LinkButton, Loading, Notice, OutlineButton, Photo, Pill, PriceTable, PrimaryButton, SectionTitle, StarPicker, Txt, dateTime, money, plural, prettyDate, shareLink, shortDate, st, today, TopBar, LIST_PERF, GlassBlur, BlurTargetView, OffBar } from '../ui/kit';
import { GatewayPicker, chosenGateway } from '../ui/gateway';
import { CheckRow, Field } from '../ui/inputs';
import { Dialog, dial } from '../ui/sheets';
import { Nav, enc, useParams } from '../nav';
import { GroupTripsList } from './Groups';
import { TicketsList } from './Tickets';
import { DOCK_SPACE } from '../ui/dock';

type Trip = { ref: string; pet: boolean; title: string; image: string | null; checkIn: string; checkOut: string; status: string; statusLabel: string; tone: string; sub: string; wa: string };

export default function TripsScreen() {
  const session = useSession();
  const tick = useAppState('refreshTick');
  const [tab, setTab] = useState(5);   // opens on the trips you plan and share
  const l = useLoader(async () => {
    if (!session?.user) return null;
    const stays = await Api.get('bookings');
    const pets = await Api.get('pets/bookings').catch(() => ({}));
    return [stays, pets] as [J, J];
  }, [session?.user?.id, tick]);
  return (
    <View style={{ flex: 1 }}>
      <TopBar style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 }}>
        <Txt k="displaySmall" color={Brand.Ink}>My trips</Txt>
        <Txt color="rgba(255,255,255,0.88)" style={{ marginTop: 2 }}>Trips with family & friends, bookings and tickets</Txt>
        {session?.user ? <TripTabs tab={tab} setTab={setTab} /> : null}
      </TopBar>
      {!session?.user ? <EmptyBox title="Sign in to see your trips" text="Your stays, resorts and pet services bookings appear here." action="Sign in" icon="luggage" onAction={() => Nav.navigate('login')} />
        : <TripsList tab={tab} setTab={setTab} l={l} />}
    </View>
  );
}

/**
 * "Share on WhatsApp" for a confirmed booking: the stay, dates, reference, the property's location (Google Maps) and the
 * host's name and mobile number — the text comes from the server, which fills it only once the booking is confirmed.
 * Opens WhatsApp to pick a chat (falls back to wa.me when the app isn't installed).
 */
function WhatsAppShareButton({ text: msg, small }: { text: string; small?: boolean }) {
  const go = () => { const t = encodeURIComponent(msg); Linking.openURL('whatsapp://send?text=' + t).catch(() => Linking.openURL('https://wa.me/?text=' + t).catch(() => {})); };
  return (
    <Pressable onPress={go} accessibilityRole="button" accessibilityLabel="Share on WhatsApp with the property location and host number"
      style={({ pressed }) => ({ marginTop: small ? 10 : 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, paddingVertical: small ? 9 : 13,
        backgroundColor: pressed ? '#1EBE5A' : '#25D366', transform: [{ scale: pressed ? 0.98 : 1 }], shadowColor: '#25D366', shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 })}>
      <Icon name="share" size={small ? 16 : 18} color="#FFFFFF" />
      <Txt k={small ? 'labelLarge' : 'titleSmall'} bold color="#FFFFFF">Share on WhatsApp</Txt>
      <Txt k="labelSmall" color="#FFFFFFD9">· location & host number</Txt>
    </Pressable>
  );
}

function TripsList({ tab, setTab, l }: { tab: number; setTab: (n: number) => void; l: ReturnType<typeof useLoader<[J, J] | null>> }) {
  let body: React.ReactNode;
  if (tab === 5) body = <GroupTripsList />;
  else if (tab === 6) body = <TicketsList />;
  else if (!l.data && l.loading) body = <Loading />;
  else if (!l.data) body = <ErrorBox message={l.error || 'Could not load your trips.'} onRetry={l.reload} />;
  else {
    const [stays, pets] = l.data;
    const now = today();
    const all: Trip[] = [];
    const mk = (b: J, pet: boolean): Trip => ({ ref: text(b, 'ref'), pet, title: text(obj(b, 'listing'), 'title'), image: str(obj(b, 'listing'), 'image'), checkIn: text(b, 'check_in'), checkOut: text(b, 'check_out'),
      status: text(b, 'status'), statusLabel: text(b, 'status_label'), tone: text(b, 'status_tone'), wa: pet ? '' : text(b, 'whatsapp_text'),
      sub: pet ? 'Pet services · ' + plural(int(b, 'pets_count'), 'pet') : (obj(b, 'hourly') ? '⏱️ ' + text(obj(b, 'hourly'), 'label') : plural(int(b, 'nights'), 'night')) + ' · ' + plural(int(b, 'guests'), 'guest') });
    [...objs(stays, 'upcoming'), ...objs(stays, 'past'), ...objs(stays, 'cancelled')].forEach((b) => all.push(mk(b, false)));
    ['upcoming', 'active', 'completed', 'cancelled'].forEach((k) => objs(pets, k).forEach((b) => all.push(mk(b, true))));
    let shown = all.filter((t) => {
      const cancelled = ['cancelled', 'refunded'].includes(t.status);
      const staying = !cancelled && (['checked_in', 'in_progress'].includes(t.status) || (!t.pet && t.status === 'confirmed' && t.checkIn <= now && t.checkOut > now));
      const done = !cancelled && !staying && (t.checkOut < now || ['checked_out', 'completed'].includes(t.status));
      return tab === 0 ? !cancelled && !staying && !done : tab === 1 ? staying : tab === 2 ? done : cancelled;
    });
    shown = shown.sort((a, b) => (tab <= 1 ? a.checkIn.localeCompare(b.checkIn) : b.checkIn.localeCompare(a.checkIn)));
    body = (
      <FlatList {...LIST_PERF} data={shown} keyExtractor={(t) => (t.pet ? 'p' : 's') + t.ref} contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: DOCK_SPACE }}
        ListEmptyComponent={<EmptyBox title={['No upcoming trips', 'Nobody staying now', 'No completed trips', 'No cancelled trips'][tab]} text="Find a stay or pet services and it will show here." action="Explore stays"
          icon={['flight-takeoff', 'hotel', 'task-alt', 'event-busy'][tab]} onAction={() => Nav.home()} />}
        renderItem={({ item: t, index }) => (
          <Card padding={12} index={index} onPress={() => Nav.navigate((t.pet ? 'petbooking/' : 'booking/') + t.ref)}>
            <View style={st.row}>
              <Photo url={t.image} corner={16} style={{ width: 92, aspectRatio: 1 }} />
              <View style={{ paddingLeft: 12, flex: 1 }}>
                <Txt k="titleMedium" numberOfLines={2}>{t.title}</Txt>
                <Txt k="bodySmall" color={Brand.InkSoft}>{shortDate(t.checkIn)} → {shortDate(t.checkOut)}</Txt>
                <Txt k="bodySmall" color={Brand.Muted}>{t.sub}</Txt>
                <View style={{ marginTop: 4 }}><Pill text={t.statusLabel} tone={t.tone} /></View>
              </View>
            </View>
            {t.wa ? <WhatsAppShareButton text={t.wa} small /> : null}
          </Card>
        )} />
    );
  }
  return <View style={{ flex: 1 }}>{body}</View>;
}

// the menu, in the order people use it: their named trips first, then bookings and tickets
const TRIP_TABS: [number, string, string][] = [[5, 'My trips', 'groups'], [0, 'Upcoming', 'flight-takeoff'], [1, 'Staying now', 'hotel'], [2, 'Completed', 'task-alt'], [3, 'Cancelled', 'event-busy'], [6, 'Tickets', 'confirmation-number']];

/**
 * The My trips menu in the red bar: glass buttons. Soft lights sit behind them and are blurred through the glass
 * (a real blur on Android too: they are the buttons' blur target). The open one is solid white; a tap sinks and lights the button.
 */
function TripTabs({ tab, setTab }: { tab: number; setTab: (n: number) => void }) {
  const lights = useRef<any>(null);
  return (
    <OffBar>
      <View style={{ marginHorizontal: -16, marginTop: 14 }}>
        <BlurTargetView ref={lights} pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' }}>
          {[[30, 'rgba(255,194,26,0.30)'], [190, 'rgba(255,255,255,0.22)'], [330, 'rgba(255,122,154,0.32)'], [480, 'rgba(255,194,26,0.26)'], [620, 'rgba(255,255,255,0.20)']].map(([x, c]) => (
            <View key={String(x)} style={{ position: 'absolute', left: x as number, top: 4, width: 96, height: 42, borderRadius: 21, backgroundColor: c as string }} />
          ))}
        </BlurTargetView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 4, gap: 8 }}>
          {TRIP_TABS.map(([i, t, ic]) => <GlassTab key={i} label={t} icon={ic} on={tab === i} onPress={() => setTab(i)} target={lights} />)}
        </ScrollView>
      </View>
    </OffBar>
  );
}

function GlassTab({ label, icon, on, onPress, target }: { label: string; icon: string; on: boolean; onPress: () => void; target: React.RefObject<any> }) {
  const p = useRef(new Animated.Value(0)).current;
  const to = (v: number) => Animated.spring(p, { toValue: v, useNativeDriver: true, speed: v ? 40 : 20, bounciness: v ? 0 : 10 }).start();
  return (
    <Pressable onPress={() => { Haptics.selectionAsync().catch(() => {}); onPress(); }} onPressIn={() => to(1)} onPressOut={() => to(0)}
      accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: on }}>
      <Animated.View style={{ borderRadius: 16, transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [1, 0.93] }) }],
        shadowColor: '#5A0714', shadowOpacity: on ? 0.35 : 0.18, shadowRadius: on ? 10 : 6, shadowOffset: { width: 0, height: on ? 5 : 3 }, elevation: on ? 6 : 2 }}>
        <View style={{ borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: on ? '#FFFFFF' : 'rgba(255,255,255,0.5)' }}>
          {on ? null : <GlassBlur intensity={60} target={target} />}
          <View style={[st.row, { gap: 6, paddingHorizontal: 14, height: 42, backgroundColor: on ? '#FFFFFF' : 'rgba(255,255,255,0.16)' }]}>
            {/* light on glass: a bright top edge */}
            <LinearGradient pointerEvents="none" colors={on ? ['rgba(255,237,238,0)', 'rgba(255,237,238,0.9)'] : ['rgba(255,255,255,0.38)', 'rgba(255,255,255,0)']}
              style={{ position: 'absolute', left: 0, right: 0, top: on ? undefined : 0, bottom: on ? 0 : undefined, height: 20 }} />
            <Icon name={icon} size={17} color={on ? '#C8102E' : '#FFFFFF'} />
            <Txt k="labelLarge" bold color={on ? '#C8102E' : '#FFFFFF'}>{label}</Txt>
            <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#FFFFFF', opacity: p.interpolate({ inputRange: [0, 1], outputRange: [0, on ? 0 : 0.3] }) }} />
          </View>
        </View>
      </Animated.View>
    </Pressable>
  );
}

/** A stay or resort booking: status, price, pay the balance, invoice, directions, cancel, review, messages. */
export function BookingScreen() {
  const prm = useParams();
  const ref = prm.ref || '';
  const notice = prm.paid ? 'paid' : prm.failed ? 'failed' : prm.refund ? 'refund' : null;
  const tick = useAppState('refreshTick');
  const l = useLoader(() => Api.get(`bookings/${ref}`), [ref, tick]);
  const [cancelQuote, setCancelQuote] = useState<J | null>(null);
  const [reasons, setReasons] = useState<string[]>([]);
  const [why, setWhy] = useState('');
  const [whyMore, setWhyMore] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [rating, setRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [googleUrl, setGoogleUrl] = useState<string | null>(null);   // after a review: post it on Google too
  const [message, setMessage] = useState('');
  const [useWallet, setUseWallet] = useState(true);
  const b = l.data;

  const pay = async (kind: string) => {
    setBusy(true); setMsg(null);
    const withWallet = useWallet && (num(obj(b, 'wallet'), 'usable') || 0) > 0;
    try {
      const p = await Api.post('payments', { ref, kind: withWallet ? 'full' : kind, use_wallet: withWallet, gateway: chosenGateway() });
      if (bool(p, 'paid')) { setMsg(text(p, 'message')); AppState.bump(); }   // the wallet paid all of it
      else { AppState.set({ payment: { action: text(p, 'action'), fields: obj(p, 'fields') || {}, title: 'Pay securely' } }); Nav.navigate('pay'); }
    } catch (e) { setMsg(errorText(e)); }
    setBusy(false);
  };
  const act = async (f: () => Promise<any>) => { setBusy(true); try { await f(); } catch (e) { setMsg(errorText(e)); } setBusy(false); };

  if (!b) return <View style={{ flex: 1 }}><BackBar title={`Booking ${ref}`} onBack={Nav.back} />{l.loading ? <Loading /> : <ErrorBox message={l.error || 'Booking not found.'} onRetry={l.reload} />}</View>;
  const li = obj(b, 'listing') || {};
  const br = obj(b, 'breakup');
  const extra: [string, string][] = [['Paid', money(num(b, 'paid'))], ['Balance', money(num(b, 'balance'))]];
  const lines = br ? [
    { label: text(br, 'base_label', 'Stay'), amount: num(br, 'base') || 0 },
    ...((num(br, 'property_discount') || 0) > 0 ? [{ label: 'Discount', amount: -(num(br, 'property_discount') || 0) }] : []),
    ...objs(br, 'tax_lines').map((x) => ({ label: text(x, 'label'), amount: num(x, 'amount') || 0 })),
    ...((num(br, 'promotion') || 0) > 0 ? [{ label: 'Promotion', amount: -(num(br, 'promotion') || 0) }] : []),
  ] : [];
  const approval = str(b, 'approval');
  const w = obj(b, 'wallet'); const usable = num(w, 'usable') || 0;
  const due = (num(b, 'balance') || 0) - (useWallet ? usable : 0);
  const oc = obj(b, 'online_checkin');
  const q = cancelQuote;

  return (
    <View style={{ flex: 1 }}>
      <BackBar title={`Booking ${ref}`} onBack={Nav.back} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: DOCK_SPACE }} keyboardShouldPersistTaps="handled">
        {notice === 'paid' ? <Notice text="Payment received — your booking is confirmed. We have emailed the details." tone="ok" />
          : notice === 'failed' ? <Notice text="The payment did not go through. Nothing was charged and any wallet money you used is back in your wallet — you can try again below." tone="bad" />
          : notice === 'refund' ? <Notice text="The dates were taken before your payment arrived. Your money will be refunded in full." tone="warn" /> : null}
        {notice ? <Gap /> : null}
        <Card>
          <Photo url={str(li, 'image')} style={{ width: '100%', aspectRatio: 2 }} />
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}><Pill text={text(b, 'status_label')} tone={text(b, 'status_tone')} /><Pill text={text(b, 'payment_label')} tone={text(b, 'payment_tone')} /></View>
          <Txt k="titleLarge" style={{ marginTop: 6 }}>{text(li, 'title')}</Txt>
          {str(li, 'room') ? <Txt color={Brand.InkSoft}>{str(li, 'room')}</Txt> : null}
          <Txt k="bodySmall" color={Brand.Muted}>{text(li, 'location')}</Txt>
          <Gap h={8} />
          {obj(b, 'hourly') ? <>
            <KeyValue k="Hourly booking" v={prettyDate(str(b, 'check_in'))} />
            <KeyValue k="Hours" v={text(obj(b, 'hourly'), 'label')} />
            <KeyValue k="Guests" v={plural(int(b, 'guests'), 'guest')} />
          </> : <>
          <KeyValue k="Check-in" v={prettyDate(str(b, 'check_in'))} />
          <KeyValue k="Check-out" v={prettyDate(str(b, 'check_out'))} />
          <KeyValue k="Guests" v={plural(int(b, 'guests'), 'guest') + ' · ' + plural(int(b, 'nights'), 'night')} />
          </>}
          <KeyValue k="Reference" v={ref} />
        </Card>
        {approval ? <><Gap /><Notice tone={approval === 'approved' || approval === 'requested' ? 'info' : 'warn'} text={
          approval === 'requested' ? `Waiting for the host to accept your request${str(b, 'deadline') ? ` (by ${dateTime(str(b, 'deadline'))})` : ''}. Nothing is charged yet.`
          : approval === 'approved' ? `The host accepted your request. Pay${str(b, 'deadline') ? ` by ${dateTime(str(b, 'deadline'))}` : ''} to confirm.`
          : approval === 'rejected' ? `The host declined this request${str(b, 'approval_note') ? ': ' + str(b, 'approval_note') : '.'} Nothing was charged.` : 'This request expired. Nothing was charged.'} /></> : null}
        <Gap />
        <Card>
          <SectionTitle text="Price" />
          <PriceTable lines={lines} total={num(b, 'total')} extra={extra} />
        </Card>
        {msg ? <><Gap /><Notice text={msg} tone="bad" /></> : null}
        <Gap />
        {bool(b, 'can_pay') && (num(b, 'balance') || 0) > 0 ? (
          <View style={{ marginBottom: 8 }}>
            <GatewayPicker />
            {text(b, 'status') === 'confirmed' ? <PrimaryButton text={`Pay the balance · ${money(num(b, 'balance'))}`} onPress={() => pay('balance')} loading={busy} /> : (
              <>
                {usable > 0 ? (
                  <Pressable onPress={() => setUseWallet(!useWallet)} style={[st.row, { borderRadius: 16, backgroundColor: Brand.SunSoft, padding: 12, marginBottom: 8 }]}>
                    <Icon name={useWallet ? 'check-box' : 'check-box-outline-blank'} color={Brand.Blue} />
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Txt bold>Use my TripArro wallet: {money(usable)} off</Txt>
                      <Txt k="bodySmall" color={Brand.Muted}>Wallet balance {money(num(w, 'balance'))} · up to {Math.round(num(w, 'max_percent') || 0)}% of a booking</Txt>
                    </View>
                  </Pressable>
                ) : null}
                {(num(w, 'used') || 0) > 0 ? <Txt semi color={Brand.TealDark} style={{ marginBottom: 6 }}>{money(num(w, 'used'))} paid from your wallet.</Txt> : null}
                {bool(b, 'pay_full') || usable > 0 ? <PrimaryButton text={due <= 0.01 ? 'Pay from my wallet' : `Pay ${money(due)}`} onPress={() => pay('full')} loading={busy} /> : null}
                {(num(b, 'advance') || 0) > 0 && !(useWallet && usable > 0) && !(num(w, 'used') || 0) ? <><Gap h={8} /><OutlineButton text={`Pay the advance · ${money(num(b, 'advance'))}`} onPress={() => pay('advance')} /></> : null}
              </>
            )}
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {str(b, 'invoice_url') ? <OutlineButton text="Invoice" icon="receipt-long" onPress={() => Nav.openPdf(str(b, 'invoice_url')!, 'Invoice')} /> : null}
          {str(b, 'directions_url') ? <OutlineButton text="Directions" icon="directions" onPress={() => Linking.openURL(str(b, 'directions_url')!).catch(() => {})} /> : null}
          {str(obj(b, 'host'), 'phone') ? <OutlineButton text="Host" icon="call" onPress={() => dial(str(obj(b, 'host'), 'phone')!)} /> : null}
        </View>
        {str(b, 'whatsapp_text') ? <WhatsAppShareButton text={str(b, 'whatsapp_text')! + (str(b, 'share_url') ? '\n\nBooking details: ' + str(b, 'share_url') : '')} /> : null}
        {oc && !bool(oc, 'checked_in') ? <><Gap h={8} /><OutlineButton text={bool(oc, 'done') ? 'Online check-in sent ✓ — view' : 'Check in online before you arrive'} onPress={() => Nav.navigate('checkin?url=' + enc(text(oc, 'url')))} /></> : null}
        {bool(b, 'can_message') ? (
          <><Gap /><Card>
            <SectionTitle text="Messages" />
            {objs(b, 'messages').map((m, i) => (
              <View key={i} style={{ marginBottom: 6 }}>
                <Txt k="bodySmall" color={Brand.Muted}>{text(m, 'from').replace(/^./, (c) => c.toUpperCase())} · {dateTime(str(m, 'at'))}</Txt>
                <Txt>{text(m, 'body')}</Txt>
              </View>
            ))}
            <Field label="Write to the host" value={message} onChange={setMessage} lines={2} />
            <Gap h={6} />
            <PrimaryButton text="Send" disabled={!message.trim()} loading={busy} onPress={() => act(async () => { await Api.post(`bookings/${ref}/message`, { message }); setMessage(''); l.reload(); })} />
          </Card></>
        ) : null}
        {bool(b, 'can_review') ? (
          <><Gap /><Card>
            <SectionTitle text="How was your stay?" />
            <StarPicker label="Your rating" value={rating} onChange={setRating} />
            <Field label="Tell other guests about it" value={reviewText} onChange={setReviewText} lines={3} />
            <Gap h={6} />
            <PrimaryButton text="Publish review" disabled={rating === 0} loading={busy} onPress={() => act(async () => { const r = await Api.post(`bookings/${ref}/review`, { rating, body: reviewText }); setGoogleUrl(str(r, 'google_write_url')); l.reload(); })} />
          </Card></>
        ) : null}
        {googleUrl ? <><Gap /><Notice text="Thank you — your review is on TripArro now." tone="ok" /><Gap h={8} /><PostOnGoogle url={googleUrl} body={reviewText} /></> : null}
        {str(b, 'share_url') && text(b, 'status') === 'confirmed' ? <><Gap /><OutlineButton text="Share booking link (email, other apps…)" onPress={() => shareLink(`My TripArro booking ${text(b, 'ref')} at ${text(li, 'title')}`, str(b, 'share_url')!)} /></> : null}
        {bool(b, 'non_refundable') && ['confirmed', 'pending'].includes(text(b, 'status')) ? <><Gap /><Notice text="🚫 Non-refundable booking — if you cancel, no money is returned." tone="bad" /></> : null}
        {bool(b, 'can_cancel') || bool(b, 'can_cancel_unpaid') ? (
          <><Gap /><LinkButton text="Cancel booking" color={Brand.Danger} onPress={() => act(async () => {
            const r = await Api.post('refunds', { ref, confirm: false });
            setReasons(strings(r, 'reasons')); setWhy(''); setWhyMore(''); setCancelQuote(obj(r, 'quote') || {});
          })} /></>
        ) : null}
      </ScrollView>
      <Dialog open={!!q} onClose={() => setCancelQuote(null)} title={q && bool(q, 'non_refundable') && !bool(q, 'unpaid') ? '🚫 This is Non-refundable' : 'Cancel this booking?'}
        text={q ? (bool(q, 'non_refundable') && !bool(q, 'unpaid') ? `Are you sure you want to cancel? This booking is non-refundable — you will not get any money back${(num(q, 'paid') || 0) > 0 ? ` (you paid ${money(num(q, 'paid'))})` : ''}.`
          : (num(q, 'paid') || 0) > 0 ? `You paid ${money(num(q, 'paid'))}. Under the policy you get back ${money(num(q, 'refund'))} (${int(q, 'percent')}%).`
          : 'Nothing has been paid, so nothing is charged.' + ((num(q, 'wallet_back') || 0) > 0 ? ` ${money(num(q, 'wallet_back'))} goes back to your wallet at once.` : '')) : ''}
        actions={[[q && bool(q, 'non_refundable') && !bool(q, 'unpaid') ? 'No' : 'Keep it', () => setCancelQuote(null), Brand.InkSoft], [q && bool(q, 'non_refundable') && !bool(q, 'unpaid') ? 'Yes, cancel' : 'Cancel booking', () => {
          if (!why || (why === 'Other' && whyMore.trim().length < 3)) { setMsg(why ? 'Write a few words about why you are cancelling.' : 'Choose why you are cancelling.'); return; }
          setCancelQuote(null);
          act(async () => { const r = await Api.post('refunds', { ref, confirm: true, reason_pick: why, reason: whyMore.trim() }); setMsg(text(r, 'message', 'Your booking is cancelled.')); AppState.bump(); });
        }, Brand.Danger]]}>
        {(num(q, 'points') || 0) > 0 ? <Txt k="bodySmall" bold color={Brand.TealDark} style={{ marginBottom: 8 }}>🎁 {money(num(q, 'points'))} reward points you used go back to your wallet in full.</Txt> : null}
        <Txt k="titleSmall" style={{ marginBottom: 6 }}>Why are you cancelling?</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {(reasons.length ? reasons : ['Change of plans', 'Found another stay', 'Booked by mistake / wrong dates', 'Other']).map((r) => (
            <Pressable key={r} onPress={() => { setWhy(r); setMsg(null); }} accessibilityRole="radio" accessibilityState={{ checked: why === r }}
              style={{ borderRadius: 50, borderWidth: 1, borderColor: why === r ? '#E12435' : Brand.Line, backgroundColor: why === r ? '#E12435' : '#FFFFFF', paddingHorizontal: 12, paddingVertical: 7 }}>
              <Txt k="labelMedium" color={why === r ? '#FFFFFF' : Brand.InkSoft}>{r}</Txt>
            </Pressable>
          ))}
        </View>
        <Gap h={8} />
        <Field label={why === 'Other' ? 'Your reason' : 'Tell us more (optional)'} value={whyMore} onChange={setWhyMore} lines={2} />
        {msg && !!q ? <Txt k="bodySmall" color={Brand.Danger} style={{ marginTop: 6 }}>{msg}</Txt> : null}
      </Dialog>
    </View>
  );
}
