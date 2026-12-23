/*
 * PG & Hostels for students: the home page row (PgHomeRow, under Featured stays), the search, one PG with "Book a free visit",
 * and My PG visits. Public data only: the full address arrives in My PG visits once the owner confirms the visit.
 * Nothing here takes money: rent and deposit are agreed with the owner after the visit.
 */
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Linking, Pressable, ScrollView, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Api, errorText } from '../core/api';
import { useLoader, useSession } from '../core/state';
import { J, int, num, obj, objs, str, text } from '../core/json';
import { Brand } from '../theme';
import { Appear, EmptyBox, ErrorBox, HeadButton, Icon, Loading, Notice, Photo, Press, PrimaryButton, SectionTitle, TopBar, Txt, money, st } from '../ui/kit';
import { Field } from '../ui/inputs';
import { HeroGallery } from '../ui/detail';
import { Nav, intParam, useParams } from '../nav';
import { DOCK_SPACE } from '../ui/dock';
import { setMode } from '../core/mode';
import { current as currentLoc, lastFix, locMessage } from '../core/location';

// PG & Hostels has its own indigo look so guests never mix it up with holiday stays (crimson)
const NAVY_GRAD = ['#1E1B4B', '#312E81', '#4F46E5'] as const;
const INDIGO = '#3730A3';
const FOR_COLOR: Record<string, string> = { girls: '#BE185D', boys: '#1D4ED8', coliving: '#0F766E' };
const SHARING: Record<string, string> = { single: 'Single room', double: 'Double sharing', triple: 'Triple or more' };

function Tag({ label, color = Brand.Ink, bg = '#FFFFFF' }: { label: string; color?: string; bg?: string }) {
  return <View style={{ backgroundColor: bg, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}><Txt k="labelSmall" bold color={color}>{label}</Txt></View>;
}

function bedsText(n: number | null) {
  if (n === null) return null;
  return n === 0 ? 'Full' : n === 1 ? '1 bed free' : `${n} beds free`;
}

/** One PG card (rows and the search). */
export function PgCard({ p, width }: { p: J; width?: number }) {
  const spons = !!(p as any).sponsored;
  const beds = num(p, 'beds_free') ?? null;
  const rent = num(p, 'rent_from');
  const km = num(p, 'km');
  return (
    <Press card onPress={() => Nav.navigate(`pg/${int(p, 'id')}`)} accessibilityLabel={`${spons ? 'Sponsored: ' : ''}${text(p, 'title')}`}
      style={{ width, backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden', borderWidth: spons ? 2 : 1, borderColor: spons ? '#F5B700' : Brand.Line }}>
      <View style={{ height: width ? 110 : 150 }}>
        {str(p, 'image') ? <Photo url={str(p, 'image')} corner={0} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
          : <LinearGradient colors={['#312E81', '#6366F1']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Icon name="bed" size={34} color="rgba(255,255,255,0.6)" /></LinearGradient>}
        <View style={[st.row, { position: 'absolute', left: 8, top: 8, gap: 5 }]}>
          {spons ? <Tag label="Sponsored" bg="#F5B700" color="#1F1400" /> : null}
          <Tag label={`${text(p, 'for_label')} PG`} color={FOR_COLOR[text(p, 'for')] || Brand.Ink} />
        </View>
        {km !== null ? <View style={{ position: 'absolute', right: 8, top: 8, backgroundColor: 'rgba(11,28,48,0.78)', borderRadius: 999, paddingHorizontal: 7, paddingVertical: 3 }}><Txt k="labelSmall" bold color="#fff">{km < 1 ? `${Math.round(km * 1000)} m` : `${km} km`}</Txt></View> : null}
      </View>
      <View style={{ padding: 10, gap: 2 }}>
        <View style={[st.row, { gap: 5 }]}>
          <Txt k="titleSmall" bold numberOfLines={1} style={{ flexShrink: 1 }}>{text(p, 'title')}</Txt>
          {(p as any).verified ? <Tag label="Verified" bg={Brand.Mint} color={Brand.Forest} /> : null}
        </View>
        <Txt k="bodySmall" color={Brand.Muted} numberOfLines={1}>{[str(p, 'area') || str(p, 'city'), str(p, 'food_label')].filter(Boolean).join(' · ')}</Txt>
        <View style={[st.row, { justifyContent: 'space-between', marginTop: 4, flexWrap: 'wrap', gap: 4 }]}>
          {rent ? <Txt k="titleSmall" bold>{money(rent)}<Txt k="labelSmall" color={Brand.Muted}> /month</Txt></Txt> : <Txt k="labelSmall" color={Brand.Muted}>Rent on request</Txt>}
          {beds !== null ? <Txt k="labelSmall" bold color={beds ? '#15803D' : Brand.Muted}>{bedsText(beds)}</Txt> : null}
        </View>
      </View>
    </Press>
  );
}

/** Home page (below Guest favourites): one Student PG & Hostels banner with how many PGs are in the person's city; it opens the search. Nothing when no PGs are listed. */
export function PgHomeRow({ lat, lng }: { lat?: number | null; lng?: number | null }) {
  const l = useLoader(() => Api.get('pg/home', { lat: lat ?? null, lng: lng ?? null }), [lat, lng]);
  const items = objs(l.data, 'items');
  if (!items.length) return null;
  const city = str(l.data, 'city') || '';
  const open = () => { setMode('pg'); Nav.home(); };   // the whole app turns to PG & Hostels
  return (
    <View style={{ paddingTop: 22 }}>
      <Press onPress={open} accessibilityRole="button" accessibilityLabel="Find a PG or hostel" style={{ marginHorizontal: 16, borderRadius: 20, overflow: 'hidden' }}>
        <LinearGradient colors={NAVY_GRAD as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.6 }} style={{ padding: 16 }}>
          <View style={{ alignSelf: 'flex-start', backgroundColor: '#C7D2FE', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}><Txt k="labelMedium" bold color="#1E1B4B">🎓 For students · rent by the month</Txt></View>
          <Txt k="titleLarge" bold color="#fff" style={{ marginTop: 8, maxWidth: 260 }}>Student PG & Hostels near your college</Txt>
          <Txt k="bodySmall" color="rgba(255,255,255,0.85)" style={{ marginTop: 2, maxWidth: 270 }}>Rooms for students moving to a new city — not holiday stays.</Txt>
          <View style={[st.row, { gap: 10, marginTop: 10 }]}>
            <View style={{ backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 }}><Txt k="labelLarge" bold color={INDIGO}>Switch to PG & Hostels</Txt></View>
            {int(l.data, 'total') ? <Txt k="labelMedium" bold color="rgba(255,255,255,0.9)">{int(l.data, 'total')} in {city}</Txt> : null}
          </View>
          <Icon name="school" size={84} color="rgba(255,255,255,0.18)" style={{ position: 'absolute', right: 10, bottom: 6 }} />
        </LinearGradient>
      </Press>
    </View>
  );
}

/** Search: city, college or area, who it is for, budget, food. Sponsored first (at most 3), then lowest rent. */
export function PgSearchScreen() {
  const params = useParams();
  const [city, setCity] = useState(params.city || '');
  const [qIn, setQIn] = useState(params.q || '');
  const [q, setQ] = useState(params.q || '');
  const [forWho, setFor] = useState(params.for || '');   // Boys / Girls / Co-living from the PG Home tiles
  const [max, setMax] = useState(0);
  const [food, setFood] = useState('');
  const l = useLoader(() => Api.get('pg/search', { city: city || null, q: q || null, for: forWho || null, max_rent: max || null, food: food || null }), [city, q, forWho, max, food]);
  const items = objs(l.data, 'items');
  const cities = objs(l.data, 'cities');
  const chip = (on: boolean, label: string, onPress: () => void) => (
    <Pressable key={label} onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }}
      style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: on ? '#0B1C30' : '#fff', borderWidth: 1, borderColor: on ? '#0B1C30' : Brand.Line }}>
      <Txt k="labelMedium" bold color={on ? '#fff' : Brand.Ink}>{label}</Txt>
    </Pressable>
  );
  return (
    <View style={{ flex: 1, backgroundColor: '#F6F8FB' }}>
      <ScrollView contentContainerStyle={{ paddingBottom: DOCK_SPACE + 40 }} keyboardShouldPersistTaps="handled">
        <LinearGradient colors={NAVY_GRAD as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.6 }} style={{ paddingHorizontal: 16, paddingTop: 50, paddingBottom: 56 }}>
          <View style={[st.row, { gap: 10 }]}>
            <HeadButton icon="arrow-back" label="Back" onPress={Nav.back} />
            <Txt k="titleLarge" bold color="#fff" style={{ flex: 1 }}>Student PG & Hostels</Txt>
            <Press onPress={() => Nav.navigate('mypg')} accessibilityRole="button" style={{ borderRadius: 999, backgroundColor: '#C7D2FE', paddingHorizontal: 12, paddingVertical: 7 }}><Txt k="labelMedium" bold color="#1E1B4B">My PG</Txt></Press>
            <Press onPress={() => Nav.navigate('pgvisits')} accessibilityRole="button" style={{ borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', paddingHorizontal: 12, paddingVertical: 7 }}><Txt k="labelMedium" bold color="#fff">My visits</Txt></Press>
          </View>
          <View style={{ alignSelf: 'flex-start', marginTop: 14, backgroundColor: '#C7D2FE', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}><Txt k="labelMedium" bold color="#1E1B4B">🎓 For students · rent by the month</Txt></View>
          <Txt k="headlineSmall" bold color="#fff" style={{ marginTop: 8 }}>Find a safe PG near your college</Txt>
          <Txt k="bodyMedium" color="rgba(255,255,255,0.84)" style={{ marginTop: 4 }}>Not holiday stays. See the rent, food and rules, and book a free visit before you pay.</Txt>
        </LinearGradient>
        <View style={{ marginHorizontal: 16, marginTop: -40, backgroundColor: '#fff', borderRadius: 20, padding: 12, gap: 10, shadowColor: '#061527', shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 6 }}>
          <View style={[st.row, { gap: 8, backgroundColor: '#F1F4F8', borderRadius: 14, paddingHorizontal: 12, borderWidth: 1, borderColor: Brand.Line }]}>
            <Icon name="school" size={20} color={Brand.Muted} />
            <TextInput value={qIn} onChangeText={setQIn} onSubmitEditing={() => setQ(qIn.trim())} returnKeyType="search" placeholder="College or area, e.g. PSG Tech" placeholderTextColor={Brand.Muted}
              accessibilityLabel="College or area" style={{ flex: 1, height: 48, fontSize: 15, color: Brand.Ink }} />
            {qIn ? <Pressable onPress={() => { setQIn(''); setQ(''); }} accessibilityLabel="Clear" hitSlop={8}><Icon name="close" size={18} color={Brand.Muted} /></Pressable> : null}
          </View>
          <View style={[st.row, { gap: 6, backgroundColor: '#F1F4F8', borderRadius: 14, padding: 4 }]}>
            {([['', 'Anyone'], ['boys', 'Boys'], ['girls', 'Girls'], ['coliving', 'Co-living']] as [string, string][]).map(([k, lb]) => (
              <Pressable key={k} onPress={() => setFor(k)} accessibilityRole="button" accessibilityState={{ selected: forWho === k }} style={{ flex: 1, paddingVertical: 9, borderRadius: 11, backgroundColor: forWho === k ? '#fff' : 'transparent', alignItems: 'center' }}>
                <Txt k="labelMedium" bold color={forWho === k ? INDIGO : Brand.InkSoft}>{lb}</Txt>
              </Pressable>
            ))}
          </View>
          <PrimaryButton text="Search PGs" icon="search" onPress={() => setQ(qIn.trim())} />
        </View>
        {cities.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 14, gap: 8 }}>
            {chip(city === '', 'All cities', () => setCity(''))}
            {cities.map((c) => chip(city.toLowerCase() === text(c, 'city').toLowerCase(), text(c, 'city'), () => setCity(text(c, 'city'))))}
          </ScrollView>
        ) : null}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 10, gap: 8 }}>
          {[0, 6000, 8000, 10000].map((b) => chip(max === b, b ? `Up to ${money(b)}` : 'Any budget', () => setMax(b)))}
          {chip(food === 'veg', 'Veg only', () => setFood(food === 'veg' ? '' : 'veg'))}
          {chip(food === 'any', 'Food included', () => setFood(food === 'any' ? '' : 'any'))}
        </ScrollView>
        <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
          {l.loading && !l.data ? <Loading /> : l.error ? <ErrorBox message={l.error} onRetry={l.reload} /> : (
            <>
              <Txt k="titleMedium" bold style={{ marginBottom: 10 }}>{int(l.data, 'total') === 1 ? '1 PG' : `${int(l.data, 'total')} PGs`}{q ? ` for “${q}”` : ''}{city ? ` in ${city}` : ''}</Txt>
              {items.length ? <View style={{ gap: 12 }}>{items.map((p, i) => <Appear key={int(p, 'id')} index={i}><PgCard p={p} /></Appear>)}</View>
                : <EmptyBox icon="school" title="No PGs match yet" text="Try another area, a higher budget or all cities. New PGs are added as owners list them." />}
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function nextDays(n: number) {
  const out: { iso: string; top: string; day: string }[] = [];
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  for (let i = 1; i <= n; i++) {
    const d = new Date(); d.setDate(d.getDate() + i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    out.push({ iso, top: i === 1 ? 'Tomorrow' : names[d.getDay()], day: String(d.getDate()) });
  }
  return out;
}

/** Stars, read-only or to pick. */
function Stars({ value, size = 16, onPick }: { value: number; size?: number; onPick?: (n: number) => void }) {
  return (
    <View style={[st.row, { gap: onPick ? 6 : 1 }]} accessibilityRole={onPick ? 'adjustable' : 'image'} accessibilityLabel={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => onPick
        ? <Pressable key={n} onPress={() => onPick(n)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${n} star${n === 1 ? '' : 's'}`}><Icon name={n <= value ? 'star' : 'star-border'} size={size} color={n <= value ? '#F59E0B' : '#CBD5E1'} /></Pressable>
        : <Icon key={n} name={n <= Math.round(value) ? 'star' : 'star-border'} size={size} color={n <= Math.round(value) ? '#F59E0B' : '#CBD5E1'} />)}
    </View>
  );
}

/** Reviews on the PG page: the average and the newest; students who visited or stay there can write one. */
function PgReviews({ id, p, onSaved }: { id: number; p: J; onSaved: () => void }) {
  const rv = obj(p, 'reviews'); const can = obj(p, 'my_review'); const mine = obj(can, 'mine');
  const [stars, setStars] = useState(int(mine, 'rating'));
  const [body, setBody] = useState(str(mine, 'body') || '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const n = int(rv, 'count');
  const post = async () => {
    if (!stars) { setMsg('Choose 1 to 5 stars.'); return; }
    setBusy(true); setMsg(null);
    try { const r = await Api.post(`pg/${id}/review`, { rating: stars, body }); setMsg(str(r, 'message') || 'Thanks for your review.'); onSaved(); }
    catch (e) { setMsg(errorText(e)); } finally { setBusy(false); }
  };
  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: Brand.Line, padding: 16, marginBottom: 12 }}>
      <Txt k="titleMedium" bold>Reviews{n ? ` (${n})` : ''}</Txt>
      {n ? (
        <>
          <View style={[st.row, { gap: 14, marginTop: 10, marginBottom: 6 }]}>
            <Txt style={{ fontSize: 36, lineHeight: 40 }} bold color="#1E1B4B">{(num(rv, 'avg') || 0).toFixed(1)}</Txt>
            <View><Stars value={num(rv, 'avg') || 0} size={18} /><Txt k="labelSmall" color={Brand.Muted}>{n} review{n === 1 ? '' : 's'} from students</Txt></View>
          </View>
          {objs(rv, 'items').slice(0, 8).map((it) => (
            <View key={int(it, 'id')} style={{ borderTopWidth: 1, borderTopColor: Brand.Line, paddingVertical: 10 }}>
              <View style={[st.row, { gap: 10 }]}>
                <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: '#E0E7FF', alignItems: 'center', justifyContent: 'center' }}><Txt bold color={INDIGO}>{text(it, 'name').slice(0, 1).toUpperCase()}</Txt></View>
                <View style={{ flex: 1 }}><Txt k="titleSmall" bold>{text(it, 'name')}</Txt><Txt k="labelSmall" color={Brand.Muted}>{(it as any).stayed ? 'Stayed here' : 'Visited'} · {text(it, 'date')}</Txt></View>
                <Stars value={int(it, 'rating')} size={14} />
              </View>
              {str(it, 'body') ? <Txt color={Brand.InkSoft} style={{ marginTop: 6 }}>{str(it, 'body')}</Txt> : null}
              {str(it, 'reply') ? <Txt k="bodySmall" color={Brand.InkSoft} style={{ marginTop: 6, backgroundColor: '#F8FAFC', borderRadius: 10, padding: 8 }}>Owner: {str(it, 'reply')}</Txt> : null}
            </View>
          ))}
        </>
      ) : <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 4 }}>No reviews yet. Reviews come only from students who visited this PG or stay here.</Txt>}
      {(can as any)?.ok ? (
        <View style={{ borderTopWidth: 1, borderTopColor: Brand.Line, marginTop: 8, paddingTop: 12, gap: 10 }}>
          <Txt k="titleSmall" bold>{mine ? 'Change your review' : 'Write a review'}</Txt>
          <Stars value={stars} size={32} onPick={setStars} />
          <Field label="Your review (optional)" value={body} onChange={setBody} lines={3} maxLength={1000} placeholder="Rooms, food, safety, the owner — what should other students know?" />
          {msg ? <Notice text={msg} tone={msg.startsWith('Thanks') ? 'ok' : 'bad'} /> : null}
          <PrimaryButton text={busy ? 'Posting…' : 'Post review'} onPress={() => { if (!busy) post(); }} />
        </View>
      ) : null}
    </View>
  );
}

/** One PG: photos, rents, food, rules, what's included, colleges nearby, and "Book a free visit". */
export function PgScreen() {
  const id = intParam(useParams().id);
  const session = useSession();
  const l = useLoader(() => Api.get(`pg/${id}`), [id, session?.user?.id]);
  const p = l.data;
  const days = useMemo(() => nextDays(14), []);
  const [day, setDay] = useState(days[0].iso);
  const [slot, setSlot] = useState('morning');
  const [sharing, setSharing] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  if (!p) return <View style={{ flex: 1, paddingTop: 60 }}>{l.loading ? <Loading /> : <ErrorBox message={l.error || 'Could not load this PG.'} onRetry={l.reload} />}</View>;

  const photos = objs(p, 'photos').map((x) => str(x, 'url')).filter(Boolean) as string[];
  const rents = (obj(p, 'rents') || {}) as Record<string, number | null>;
  const me = obj(p, 'me');
  const mine = obj(p, 'my_visit');
  const slots = (obj(p, 'slots') || {}) as Record<string, string>;
  const list = (k: string) => (((p as any)[k] || []) as string[]);
  const send = async () => {
    setSending(true); setErr(null);
    try {
      const r = await Api.post(`pg/${id}/visit`, { visit_date: day, visit_slot: slot, sharing, name: name || str(me, 'name') || '', phone: phone || str(me, 'phone') || '', note });
      setDone(str(r, 'message') || 'Visit requested.');
    } catch (e) { setErr(errorText(e)); } finally { setSending(false); }
  };
  const box = { backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: Brand.Line, padding: 16, marginBottom: 12 } as const;
  const pill = (t: string) => <View key={t} style={{ backgroundColor: '#F1F4F8', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 }}><Txt k="labelMedium" bold>{t}</Txt></View>;

  return (
    <View style={{ flex: 1, backgroundColor: '#F6F8FB' }}>
      <ScrollView contentContainerStyle={{ paddingBottom: DOCK_SPACE + 60 }} keyboardShouldPersistTaps="handled">
        <TopBar style={[st.row, { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 8, gap: 10, marginBottom: 12 }]}>
          <HeadButton icon="arrow-back" label="Back" onPress={Nav.back} />
          <View style={{ flex: 1 }}>
            <Txt k="titleMedium" bold numberOfLines={1}>Student PG details</Txt>
            <Txt k="bodySmall" color={Brand.Muted} numberOfLines={1}>{[str(p, 'area'), str(p, 'city')].filter(Boolean).join(', ')}</Txt>
          </View>
        </TopBar>
        {photos.length ? <HeroGallery inset={14} ratio={1.55} urls={photos} onOpen={() => {}} />
          : <LinearGradient colors={['#312E81', '#6366F1']} style={{ height: 170, marginHorizontal: 14, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }}><Icon name="bed" size={60} color="rgba(255,255,255,0.6)" /></LinearGradient>}
        <View style={{ padding: 14 }}>
          <View style={[st.row, { gap: 6, flexWrap: 'wrap' }]}>
            <Tag label="🎓 Student PG · monthly rent" bg="#C7D2FE" color="#1E1B4B" />
            <Tag label={text(p, 'for') === 'coliving' ? 'Co-living' : `${text(p, 'for_label')} only`} color={FOR_COLOR[text(p, 'for')]} bg="#fff" />
            {(p as any).verified ? <Tag label="Verified owner" bg={Brand.Mint} color={Brand.Forest} /> : null}
            {(p as any).sponsored ? <Tag label="Sponsored" bg="#F5B700" color="#1F1400" /> : null}
          </View>
          <Txt k="headlineSmall" bold style={{ marginTop: 8 }}>{text(p, 'title')}</Txt>
          <Txt k="bodyMedium" color={Brand.Muted} style={{ marginTop: 2, marginBottom: 14 }}>{[str(p, 'area'), str(p, 'city')].filter(Boolean).join(', ')}{objs(p, 'colleges').length ? ` · near ${objs(p, 'colleges').slice(0, 2).map((c) => text(c, 'name')).join(', ')}` : ''}</Txt>

          <View style={box}>
            <Txt k="titleMedium" bold style={{ marginBottom: 10 }}>Rooms and rent</Txt>
            <View style={[st.row, { flexWrap: 'wrap', gap: 8 }]}>
              {([
                num(p, 'rent_from') ? ['Rent from', money(num(p, 'rent_from') as number), 'a bed / month'] : null,
                num(p, 'rent_daily') ? ['Daily rent', money(num(p, 'rent_daily') as number), 'a day · short stays'] : null,
                num(p, 'deposit_months') ? ['Deposit', `${num(p, 'deposit_months')} month${num(p, 'deposit_months') === 1 ? '' : 's'}`, num(p, 'deposit') ? `${money(num(p, 'deposit') as number)} · of rent` : 'of rent']
                  : num(p, 'deposit') ? ['Deposit', money(num(p, 'deposit') as number), 'refundable'] : null,
                num(p, 'notice_days') !== null ? ['Notice', `${num(p, 'notice_days')} days`, 'before you leave'] : null,
              ].filter(Boolean) as [string, string, string][]).map(([k, v, sub]) => (
                <View key={k} style={{ flexGrow: 1, flexBasis: '45%', backgroundColor: '#EEF0FF', borderRadius: 14, padding: 10 }}>
                  <Txt k="labelSmall" bold color="#4338CA">{k}</Txt><Txt k="titleMedium" bold color="#1E1B4B">{v}</Txt><Txt k="labelSmall" color={Brand.Muted}>{sub}</Txt>
                </View>
              ))}
            </View>
            {objs(p, 'rooms').length ? (
              <View style={{ gap: 10, marginTop: 12 }}>
                {objs(p, 'rooms').map((rm) => {
                  const free = num(rm, 'beds_free'); const noFood = text(rm, 'food') === 'without';
                  return (
                    <View key={int(rm, 'id')} style={{ borderRadius: 16, borderWidth: 1, borderColor: '#E0E7FF', padding: 12, backgroundColor: '#fff' }}>
                      <View style={[st.row, { gap: 8, alignItems: 'flex-start' }]}>
                        <View style={{ flex: 1 }}>
                          <Txt k="titleSmall" bold>{text(rm, 'name')}</Txt>
                          <Txt k="labelSmall" color={Brand.Muted}>{text(rm, 'sharing_label')}{free !== null ? <Txt k="labelSmall" bold color={free ? '#15803D' : '#B42318'}>{` · ${free ? `${free} bed${free === 1 ? '' : 's'} free` : 'Full now'}`}</Txt> : null}</Txt>
                        </View>
                        <View style={{ backgroundColor: noFood ? '#F1F5F9' : '#DCFCE7', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 }}><Txt k="labelSmall" bold color={noFood ? '#475569' : '#166534'}>{text(rm, 'food_label')}</Txt></View>
                      </View>
                      <View style={[st.row, { gap: 6, marginTop: 8, flexWrap: 'wrap', alignItems: 'baseline' }]}>
                        <Txt k="titleLarge" bold color={INDIGO}>{money(num(rm, 'rent') || 0)}</Txt>
                        <Txt k="labelSmall" color={Brand.Muted}>{text(rm, 'sharing') === 'single' ? '/ month' : 'a bed / month'}</Txt>
                        {num(rm, 'rent_daily') ? <View style={{ backgroundColor: '#FEF3C7', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}><Txt k="labelSmall" bold color="#B45309">{money(num(rm, 'rent_daily') as number)} a day</Txt></View> : null}
                      </View>
                      {(((rm as any).facilities || []) as string[]).length ? (
                        <View style={[st.row, { flexWrap: 'wrap', gap: 6, marginTop: 8 }]}>
                          {(((rm as any).facilities || []) as string[]).map((f) => <View key={f} style={{ backgroundColor: '#F1F5F9', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 }}><Txt k="labelSmall" bold color="#334155">{f}</Txt></View>)}
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            ) : (
              Object.keys(SHARING).filter((k) => rents[k]).map((k) => (
                <View key={k} style={[st.row, { justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderTopColor: Brand.Line, marginTop: 4 }]}>
                  <Txt>{SHARING[k]}</Txt><Txt bold>{money(rents[k] as number)}{k === 'single' ? '' : ' a bed'}</Txt>
                </View>
              ))
            )}
            {bedsText(num(p, 'beds_free') ?? null) ? <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 8 }}>{bedsText(num(p, 'beds_free') ?? null)}</Txt> : null}
          </View>
          {str(p, 'description') ? <View style={box}><Txt k="titleMedium" bold style={{ marginBottom: 6 }}>About this PG</Txt><Txt>{str(p, 'description')}</Txt></View> : null}
          {str(p, 'food_label') || str(p, 'meals') ? <View style={box}><Txt k="titleMedium" bold style={{ marginBottom: 6 }}>Food</Txt><Txt>{[str(p, 'food_label'), str(p, 'meals')].filter(Boolean).join('. ')}</Txt></View> : null}
          {list('rules').length || str(p, 'gate_closes') ? (
            <View style={box}><Txt k="titleMedium" bold style={{ marginBottom: 6 }}>House rules</Txt>
              {str(p, 'gate_closes') ? <Txt>• Gate closes: {str(p, 'gate_closes')}</Txt> : null}
              {list('rules').map((r) => <Txt key={r}>• {r}</Txt>)}
            </View>
          ) : null}
          {list('amenities').length ? <View style={box}><Txt k="titleMedium" bold style={{ marginBottom: 8 }}>What's included</Txt><View style={[st.row, { flexWrap: 'wrap', gap: 6 }]}>{list('amenities').map(pill)}</View></View> : null}
          {objs(p, 'colleges').length ? (
            <View style={box}>
              <Txt k="titleMedium" bold>Colleges nearby</Txt>
              <Txt k="bodySmall" color={Brand.Muted} style={{ marginBottom: 10 }}>From TripArro Services, by distance from this PG</Txt>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                {objs(p, 'colleges').map((c) => {
                  const km = num(c, 'km');
                  const dist = km === null ? null : km < 1 ? `${Math.round(km * 100) * 10} m` : `${km} km`;
                  return (
                    <Press key={int(c, 'id')} card onPress={() => Nav.navigate(`service/${int(c, 'id')}`)} accessibilityLabel={`${text(c, 'name')}${dist ? ', ' + dist + ' away' : ''}`}
                      style={{ width: 170, borderRadius: 16, overflow: 'hidden', backgroundColor: '#fff', borderWidth: 1, borderColor: Brand.Line }}>
                      <View style={{ height: 100 }}>
                        {str(c, 'image') ? <Photo url={str(c, 'image')} corner={0} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
                          : <LinearGradient colors={['#312E81', '#6366F1']} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Icon name="school" size={34} color="rgba(255,255,255,0.75)" /></LinearGradient>}
                        {dist ? <View style={{ position: 'absolute', right: 8, top: 8, backgroundColor: 'rgba(30,27,75,0.85)', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}><Txt k="labelSmall" bold color="#fff">{dist}</Txt></View> : null}
                      </View>
                      <View style={{ padding: 10 }}>
                        <Txt k="titleSmall" bold numberOfLines={2}>{text(c, 'name')}</Txt>
                        <Txt k="labelSmall" color={Brand.Muted} numberOfLines={1}>{dist ? `${dist} from this PG` : `In ${str(c, 'area') || 'this city'}`}</Txt>
                      </View>
                    </Press>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}
          <PgReviews id={id} p={p} onSaved={l.reload} />
          <Notice text="🔒 The exact address is shared once the owner confirms your visit." style={{ marginBottom: 12 }} />

          <View style={[box, { borderColor: INDIGO, borderWidth: 1.5 }]}>
            <Txt k="titleLarge" bold>{num(p, 'rent_from') ? <>{money(num(p, 'rent_from') as number)}<Txt k="bodySmall" color={Brand.Muted}> /month · from</Txt></> : 'Rent on request'}</Txt>
            <Txt k="titleMedium" bold style={{ marginTop: 10, marginBottom: 8 }}>Book a free visit</Txt>
            {done || mine ? (
              <View style={{ gap: 10 }}>
                <Notice tone="ok" text={done || `Your visit on ${text(mine, 'visit_date')} is ${text(mine, 'status') === 'confirmed' ? 'confirmed' : 'waiting for the owner'}.`} />
                <PrimaryButton text="My PG visits" onPress={() => Nav.navigate('pgvisits')} />
              </View>
            ) : !session ? (
              <View style={{ gap: 10 }}>
                <Txt color={Brand.Muted}>Sign in to pick a day. The owner confirms it, then you get the address.</Txt>
                <PrimaryButton text="Sign in to book a visit" onPress={() => Nav.navigate('login')} />
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                <Txt k="labelMedium" bold color={Brand.Muted}>Day</Txt>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {days.map((d) => {
                    const on = d.iso === day;
                    return (
                      <Pressable key={d.iso} onPress={() => setDay(d.iso)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${d.top} ${d.day}`}
                        style={{ width: 64, paddingVertical: 8, borderRadius: 14, alignItems: 'center', backgroundColor: on ? INDIGO : '#F1F4F8' }}>
                        <Txt k="labelSmall" color={on ? '#fff' : Brand.Muted}>{d.top}</Txt>
                        <Txt k="titleMedium" bold color={on ? '#fff' : Brand.Ink}>{d.day}</Txt>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                <Txt k="labelMedium" bold color={Brand.Muted}>Time</Txt>
                <View style={{ gap: 6 }}>
                  {Object.keys(slots).map((k) => (
                    <Pressable key={k} onPress={() => setSlot(k)} accessibilityRole="radio" accessibilityState={{ checked: slot === k }}
                      style={[st.row, { gap: 8, padding: 10, borderRadius: 12, borderWidth: 1.5, borderColor: slot === k ? INDIGO : Brand.Line, backgroundColor: slot === k ? '#EEF2FF' : '#fff' }]}>
                      <Icon name={slot === k ? 'radio-button-checked' : 'radio-button-unchecked'} size={18} color={slot === k ? INDIGO : Brand.Muted} />
                      <Txt bold={slot === k}>{slots[k]}</Txt>
                    </Pressable>
                  ))}
                </View>
                {Object.keys(SHARING).filter((k) => rents[k]).length > 1 ? (
                  <>
                    <Txt k="labelMedium" bold color={Brand.Muted}>Sharing you want</Txt>
                    <View style={[st.row, { gap: 6, flexWrap: 'wrap' }]}>
                      {[['', 'Not sure'], ...Object.keys(SHARING).filter((k) => rents[k]).map((k) => [k, SHARING[k]])].map(([k, lb]) => (
                        <Pressable key={k} onPress={() => setSharing(k)} accessibilityRole="button" accessibilityState={{ selected: sharing === k }}
                          style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: sharing === k ? '#0B1C30' : '#F1F4F8' }}>
                          <Txt k="labelMedium" bold color={sharing === k ? '#fff' : Brand.Ink}>{lb}</Txt>
                        </Pressable>
                      ))}
                    </View>
                  </>
                ) : null}
                <Field label="Your name" value={name || str(me, 'name') || ''} onChange={setName} maxLength={100} />
                <Field label="Mobile number" value={phone || str(me, 'phone') || ''} onChange={setPhone} keyboard="phone-pad" maxLength={15} />
                <Field label="Note for the owner (optional)" value={note} onChange={setNote} lines={2} maxLength={500} placeholder="e.g. Coming with my parents" />
                {err ? <Notice tone="error" text={err} /> : null}
                <PrimaryButton text="Request a visit" loading={sending} onPress={send} />
                <Txt k="bodySmall" color={Brand.Muted}>Free. Nothing to pay now. The owner sees your name and number to confirm the visit.</Txt>
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

/** My PG visits: status, and the address with directions once the owner confirms. */
export function PgVisitsScreen() {
  const session = useSession();
  const l = useLoader(() => (session ? Api.get('pg/visits') : Promise.resolve({ items: [] } as J)), [session?.user?.id]);
  const [busy, setBusy] = useState(0);
  const items = objs(l.data, 'items');
  const cancel = async (vid: number) => { setBusy(vid); try { await Api.post(`pg/visits/${vid}/cancel`, {}); l.reload(); } catch { /* shown on reload */ } finally { setBusy(0); } };
  const tone: Record<string, [string, string]> = { requested: ['#FEF3C7', '#92400E'], confirmed: ['#DCFCE7', '#166534'], declined: ['#FEE2E2', '#991B1B'] };
  return (
    <View style={{ flex: 1, backgroundColor: '#F6F8FB' }}>
      <TopBar style={[st.row, { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 8, gap: 10 }]}>
        <HeadButton icon="arrow-back" label="Back" onPress={Nav.back} />
        <Txt k="titleMedium" bold style={{ flex: 1 }}>My PG visits</Txt>
      </TopBar>
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: DOCK_SPACE + 40, gap: 12 }}>
        {!session ? <EmptyBox icon="login" title="Sign in" text="Sign in to see the PG visits you booked." action="Sign in" onAction={() => Nav.navigate('login')} />
          : l.loading && !l.data ? <Loading /> : l.error ? <ErrorBox message={l.error} onRetry={l.reload} />
          : !items.length ? <EmptyBox icon="school" title="No visits yet" text="Find a PG near your college and book a free visit." action="Find a PG" onAction={() => Nav.navigate('pgs')} />
          : items.map((v) => {
            const s = text(v, 'status'); const [bg, fg] = tone[s] || ['#F1F4F8', Brand.Muted];
            const dir = str(v, 'directions');
            return (
              <View key={int(v, 'id')} style={{ backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: Brand.Line, padding: 14, gap: 6 }}>
                <View style={[st.row, { justifyContent: 'space-between', gap: 8 }]}>
                  <Pressable onPress={() => Nav.navigate(`pg/${int(v, 'pg_id')}`)} style={{ flex: 1 }}><Txt k="titleMedium" bold numberOfLines={1}>{text(v, 'title')}</Txt></Pressable>
                  <View style={{ backgroundColor: bg, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 }}><Txt k="labelSmall" bold color={fg}>{text(v, 'status_label')}</Txt></View>
                </View>
                <Txt color={Brand.Muted}>{text(v, 'visit_date')} · {text(v, 'slot_label')}</Txt>
                {str(v, 'address') ? <Txt bold>📍 {str(v, 'address')}</Txt> : null}
                {str(v, 'owner_note') ? <Txt k="bodySmall" color={Brand.Muted}>Owner: {str(v, 'owner_note')}</Txt> : null}
                <View style={[st.row, { gap: 14, marginTop: 4 }]}>
                  {dir ? <Pressable onPress={() => Linking.openURL(dir)} accessibilityRole="link"><Txt bold color={INDIGO}>Directions</Txt></Pressable> : null}
                  {(s === 'requested' || s === 'confirmed') ? <Pressable onPress={() => cancel(int(v, 'id'))} disabled={busy === int(v, 'id')}><Txt bold color={Brand.Muted}>{busy === int(v, 'id') ? 'Cancelling…' : 'Cancel visit'}</Txt></Pressable> : null}
                </View>
              </View>
            );
          })}
      </ScrollView>
    </View>
  );
}

/** Owners: my PGs (status, beds free, show / hide, edit) and students' visit requests (confirm, decline, visited). */
export function MyPgsScreen() {
  const l = useLoader(() => Api.get('hostapp/pgs'), []);
  const [data, setData] = useState<J | null>(null);
  const first = useRef(true);
  useFocusEffect(useCallback(() => { if (first.current) { first.current = false; return; } setData(null); l.reload(); }, [l.reload]));   // back from Add / Edit PG: fresh list
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const d = data || l.data;
  const pgs = objs(d, 'pgs'); const visits = objs(d, 'visits');
  const act = async (key: string, path: string, body: Record<string, any> = {}) => {
    setBusy(key); setErr(null);
    try { setData(await Api.post(path, body)); } catch (e) { setErr(errorText(e)); } finally { setBusy(''); }
  };
  const tone: Record<string, [string, string]> = { requested: ['#FEF3C7', '#92400E'], confirmed: ['#DCFCE7', '#166534'], declined: ['#FEE2E2', '#991B1B'], moved_in: ['#E0E7FF', '#3730A3'] };
  const card = { backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: Brand.Line, padding: 14 } as const;
  const btn = (label: string, onPress: () => void, primary = false, k = '') => (
    <Pressable onPress={onPress} disabled={!!busy} accessibilityRole="button" style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, backgroundColor: primary ? INDIGO : '#F1F4F8', opacity: busy && busy !== k ? 0.6 : 1 }}>
      <Txt k="labelLarge" bold color={primary ? '#fff' : Brand.Ink}>{k && busy === k ? '…' : label}</Txt>
    </Pressable>
  );
  return (
    <View style={{ flex: 1, backgroundColor: '#F6F8FB' }}>
      <TopBar style={[st.row, { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 8, gap: 10 }]}>
        <HeadButton icon="arrow-back" label="Back" onPress={Nav.back} />
        <Txt k="titleMedium" bold style={{ flex: 1 }}>My PGs & hostels</Txt>
        <Press onPress={() => Nav.navigate('listingform/pg')} accessibilityRole="button" style={{ backgroundColor: INDIGO, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 }}><Txt k="labelMedium" bold color="#fff">+ Add PG</Txt></Press>
      </TopBar>
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: DOCK_SPACE + 40, gap: 12 }}>
        {err ? <Notice tone="error" text={err} /> : null}
        {l.loading && !d ? <Loading /> : l.error && !d ? <ErrorBox message={l.error} onRetry={l.reload} /> : (
          <>
            {!pgs.length ? <EmptyBox icon="school" title="Add your first PG or hostel" text="Students near colleges in your city find it on TripArro and book a free visit. A new PG shows once our team approves it." action="+ Add a PG" onAction={() => Nav.navigate('listingform/pg')} /> : null}
            {pgs.map((p) => {
              const id = int(p, 'id'); const beds = num(p, 'beds_free') ?? 0;
              const approved = !!(p as any).approved; const active = !!(p as any).active;
              return (
                <View key={id} style={[card, { gap: 8 }]}>
                  <View style={[st.row, { gap: 10 }]}>
                    <View style={{ width: 64, height: 64, borderRadius: 14, overflow: 'hidden' }}>
                      {str(p, 'image') ? <Photo url={str(p, 'image')} corner={0} style={{ width: 64, height: 64 }} /> : <LinearGradient colors={['#312E81', '#6366F1']} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Icon name="bed" size={26} color="rgba(255,255,255,0.7)" /></LinearGradient>}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Txt k="titleSmall" bold numberOfLines={1}>{text(p, 'title')}</Txt>
                      <Txt k="bodySmall" color={Brand.Muted} numberOfLines={1}>{text(p, 'for_label')} PG · {[str(p, 'area'), str(p, 'city')].filter(Boolean).join(', ')}</Txt>
                      <View style={[st.row, { gap: 6, marginTop: 4, flexWrap: 'wrap' }]}>
                        {!approved ? <Tag label="Waiting for approval" bg="#FEF3C7" color="#92400E" /> : <Tag label={active ? 'Listed' : 'Hidden'} bg={active ? '#DCFCE7' : '#F1F4F8'} color={active ? '#166534' : Brand.Muted} />}
                        {int(p, 'waiting') ? <Tag label={`${int(p, 'waiting')} visit ${int(p, 'waiting') === 1 ? 'request' : 'requests'}`} bg="#EEF2FF" color={INDIGO} /> : null}
                      </View>
                    </View>
                  </View>
                  <View style={[st.row, { justifyContent: 'space-between', alignItems: 'center' }]}>
                    <Txt k="labelLarge" bold>Beds free</Txt>
                    <View style={[st.row, { gap: 8, alignItems: 'center' }]}>
                      {btn('−', () => act('b' + id, `hostapp/pgs/${id}/beds`, { beds_free: Math.max(0, beds - 1) }), false, 'b' + id)}
                      <Txt k="titleMedium" bold style={{ minWidth: 28, textAlign: 'center' }}>{beds}</Txt>
                      {btn('+', () => act('b' + id, `hostapp/pgs/${id}/beds`, { beds_free: beds + 1 }), false, 'b' + id)}
                    </View>
                  </View>
                  <View style={[st.row, { gap: 8, flexWrap: 'wrap' }]}>
                    {btn('Edit', () => Nav.navigate(`listingform/pg?id=${id}`))}
                    {btn('Rooms', () => Nav.navigate(`pgrooms/${id}`))}
                    {approved ? btn(active ? 'Hide' : 'Show', () => act('t' + id, `hostapp/pgs/${id}/toggle`), false, 't' + id) : null}
                    {approved && active ? btn('View', () => Nav.navigate(`pg/${id}`)) : null}
                  </View>
                </View>
              );
            })}
            {objs(d, 'requests').length ? (
              <>
                <SectionTitle text="Students asking to link your PG" sub="Accept only if they stay in your PG" style={{ marginTop: 8 }} />
                {objs(d, 'requests').map((q) => {
                  const rid = int(q, 'id');
                  return (
                    <View key={'r' + rid} style={[card, { gap: 10, borderColor: '#A5B4FC', borderWidth: 1.5 }]}>
                      <View style={[st.row, { gap: 10 }]}>
                        <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: '#EEF0FF', alignItems: 'center', justifyContent: 'center' }}><Txt bold color={INDIGO}>{text(q, 'student').slice(0, 1).toUpperCase()}</Txt></View>
                        <View style={{ flex: 1 }}><Txt k="titleSmall" bold>{text(q, 'student')}</Txt><Txt k="labelSmall" color={Brand.Muted}>Says they stay at {text(q, 'pg')} · {text(q, 'asked')}</Txt></View>
                      </View>
                      <View style={[st.row, { gap: 8 }]}>
                        {btn('Accept', () => act('ra' + rid, `hostapp/pgs/residents/${rid}`, { action: 'accept' }), true, 'ra' + rid)}
                        {btn('Decline', () => act('rd' + rid, `hostapp/pgs/residents/${rid}`, { action: 'decline' }), false, 'rd' + rid)}
                      </View>
                    </View>
                  );
                })}
              </>
            ) : null}
            <SectionTitle text="Visit requests" sub="Confirm a visit and the student gets the address" style={{ marginTop: 8 }} />
            {!visits.length ? <Txt color={Brand.Muted}>When a student asks to visit one of your PGs, it shows here and you get a notification.</Txt> : null}
            {visits.map((v) => {
              const id = int(v, 'id'); const s = text(v, 'status'); const [bg, fg] = tone[s] || ['#F1F4F8', Brand.Muted];
              return (
                <View key={id} style={[card, { gap: 6 }]}>
                  <View style={[st.row, { justifyContent: 'space-between', gap: 8 }]}>
                    <Txt k="titleSmall" bold style={{ flex: 1 }} numberOfLines={1}>{text(v, 'name')} · {text(v, 'title')}</Txt>
                    <Tag label={text(v, 'status_label')} bg={bg} color={fg} />
                  </View>
                  <Txt color={Brand.Muted}>{text(v, 'visit_date')} · {text(v, 'slot_label')}{str(v, 'sharing') ? ` · wants ${str(v, 'sharing')} sharing` : ''}</Txt>
                  {str(v, 'note') ? <Txt k="bodySmall">“{str(v, 'note')}”</Txt> : null}
                  <Pressable onPress={() => Linking.openURL('tel:' + text(v, 'phone'))} accessibilityRole="link"><Txt bold color={INDIGO}>📞 {text(v, 'phone')}</Txt></Pressable>
                  <View style={[st.row, { gap: 8, flexWrap: 'wrap', marginTop: 2 }]}>
                    {s === 'requested' ? <>{btn('Confirm', () => act('v' + id, `hostapp/pgs/visits/${id}`, { action: 'confirmed' }), true, 'v' + id)}{btn('Decline', () => act('v' + id, `hostapp/pgs/visits/${id}`, { action: 'declined' }), false, 'v' + id)}</> : null}
                    {s === 'confirmed' ? btn('Mark visited', () => act('v' + id, `hostapp/pgs/visits/${id}`, { action: 'done' }), false, 'v' + id) : null}
                    {s === 'confirmed' || s === 'done' ? btn('Moved in', () => act('m' + id, `hostapp/pgs/visits/${id}`, { action: 'moved_in' }), true, 'm' + id) : null}
                  </View>
                </View>
              );
            })}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const kmLabel = (k: number) => (k < 1 ? `${Math.max(1, Math.round(k * 10)) * 100} m` : `${Math.round(k * 10) / 10} km`);

/** One PG to pick in My PG: big photo, kind of PG, distance from the student, address (area, city — the exact address stays private), rent. */
function PgPickCard({ x, km, busy, onPick }: { x: J; km: number | null; busy: boolean; onPick: () => void }) {
  const addr = [str(x, 'area'), str(x, 'city')].filter(Boolean).join(', ') || str(x, 'location');
  const rent = num(x, 'rent_from');
  return (
    <Appear>
      <View style={{ borderRadius: 24, backgroundColor: '#fff', overflow: 'hidden', borderWidth: 1, borderColor: '#E0E7FF', shadowColor: '#312E81', shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 5 }}>
        <Pressable onPress={() => Nav.navigate(`pg/${int(x, 'id')}`)} accessibilityRole="link" accessibilityLabel={`${text(x, 'title')}, open the PG page`}>
          <View style={{ height: 170, backgroundColor: '#1E1B4B' }}>
            {str(x, 'image') ? <Photo url={str(x, 'image')} corner={0} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
              : <LinearGradient colors={['#312E81', '#6366F1']} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Icon name="bed" size={40} color="rgba(255,255,255,0.6)" /></LinearGradient>}
            <LinearGradient colors={['rgba(15,12,46,0)', 'rgba(15,12,46,0.15)', 'rgba(15,12,46,0.88)'] as any} locations={[0, 0.45, 1]} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
            <View style={[st.row, { position: 'absolute', top: 12, left: 12, right: 12, justifyContent: 'space-between' }]}>
              <View style={{ backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}><Txt k="labelSmall" bold color={INDIGO}>🎓 {text(x, 'for_label')} PG</Txt></View>
              {km != null ? (
                <View style={[st.row, { gap: 4, backgroundColor: 'rgba(30,27,75,0.78)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: 'rgba(199,210,254,0.45)' }]}>
                  <Icon name="near-me" size={13} color="#C7D2FE" /><Txt k="labelMedium" bold color="#fff">{kmLabel(km)}</Txt>
                </View>
              ) : null}
            </View>
            <View style={{ position: 'absolute', left: 14, right: 14, bottom: 12 }}>
              <Txt k="titleLarge" bold color="#fff" numberOfLines={1} style={{ textShadowColor: 'rgba(0,0,0,0.4)', textShadowRadius: 6 }}>{text(x, 'title')}</Txt>
            </View>
          </View>
        </Pressable>
        <View style={{ padding: 14, gap: 10 }}>
          <View style={[st.row, { gap: 10, alignItems: 'flex-start' }]}>
            <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: '#EEF0FF', alignItems: 'center', justifyContent: 'center' }}><Icon name="location-on" size={18} color={INDIGO} /></View>
            <View style={{ flex: 1 }}>
              <Txt k="bodyMedium" bold numberOfLines={2}>{addr}</Txt>
              <Txt k="labelSmall" color={Brand.Muted}>{km != null ? `${kmLabel(km)} from where you are now` : 'Turn on location to see the distance'}</Txt>
            </View>
            {rent ? <View style={{ alignItems: 'flex-end' }}><Txt k="labelSmall" color={Brand.Muted}>from</Txt><Txt k="titleSmall" bold color={INDIGO}>{money(rent)}<Txt k="labelSmall" color={Brand.Muted}>/mo</Txt></Txt></View> : null}
          </View>
          <Press onPress={onPick} accessibilityRole="button" accessibilityLabel={`${text(x, 'title')} is my PG`} style={{ borderRadius: 14, overflow: 'hidden' }}>
            <LinearGradient colors={['#9E0F26', '#C8102E', '#E12435']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[st.row, { gap: 8, height: 48, alignItems: 'center', justifyContent: 'center' }]}>
              <Icon name="home" size={18} color="#fff" /><Txt k="labelLarge" bold color="#fff">{busy ? 'Sending…' : 'This is my PG'}</Txt>
            </LinearGradient>
          </Press>
          <Txt k="labelSmall" color={Brand.Muted} style={{ textAlign: 'center' }}>The owner gets a request and accepts it</Txt>
        </View>
      </View>
    </Appear>
  );
}

/** Students: My PG — a PG listed on TripArro that they live in (linked by the owner on move-in, or picked by them) and the services around it, online orders first. */
export function MyPgHomeScreen() {
  const session = useSession();
  const l = useLoader(() => (session ? Api.get('pg/my-pg') : Promise.resolve({ pg: null } as J)), [session?.user?.id]);
  const [data, setData] = useState<J | null>(null);
  const d = data || l.data;
  const pg = obj(d, 'pg'); const pend = obj(d, 'pending');
  const [q, setQ] = useState(''); const [found, setFound] = useState<J[] | null>(null);
  const [busy, setBusy] = useState(''); const [err, setErr] = useState<string | null>(null);
  const [f, setF] = useState(''); const [nearMsg, setNearMsg] = useState('');
  const post = async (k: string, path: string, body: Record<string, any>) => {
    setBusy(k); setErr(null);
    try { setData(await Api.post(path, body)); setFound(null); } catch (e) { setErr(errorText(e)); } finally { setBusy(''); }
  };
  const find = async () => {
    if (q.trim().length < 2) return;
    setBusy('find'); setNearMsg('');
    try {
      let at = lastFix;
      if (!at) { const r = await currentLoc(5000, false); if (r.kind === 'found') at = r; }   // only if location is already allowed — never asks here
      setFound(objs(await Api.get('pg/search', { q: q.trim(), ...(at ? { lat: at.lat.toFixed(5), lng: at.lng.toFixed(5) } : {}) }), 'items'));
    } catch (e) { setErr(errorText(e)); } finally { setBusy(''); }
  };
  // GPS: the PGs listed on TripArro nearest to where the student is now (within 25 km), nearest first
  const findNear = async () => {
    setBusy('near'); setNearMsg(''); setFound(null);
    try {
      const r = await currentLoc();
      if (r.kind !== 'found') { setNearMsg(locMessage(r) + ' Or type the name of your PG.'); return; }
      const list = objs(await Api.get('pg/search', { sort: 'near', lat: r.lat.toFixed(5), lng: r.lng.toFixed(5) }), 'items')
        .filter((x) => (num(x, 'km') ?? 99) <= 25).sort((a, b) => (num(a, 'km') ?? 99) - (num(b, 'km') ?? 99)).slice(0, 12);
      setFound(list);
      if (!list.length) setNearMsg('No PGs listed on TripArro within 25 km of you — try typing the name.');
    } catch (e) { setErr(errorText(e)); } finally { setBusy(''); }
  };
  const svc = objs(d, 'services');
  const shown = svc.filter((x) => (f === 'order' ? !!(x as any).online_order : f ? text(x, 'category') === f : true));
  const card = { backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: Brand.Line, padding: 14 } as const;
  return (
    <View style={{ flex: 1, backgroundColor: '#F6F8FB' }}>
      <TopBar style={[st.row, { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 8, gap: 10 }]}>
        <HeadButton icon="arrow-back" label="Back" onPress={Nav.back} />
        <Txt k="titleMedium" bold style={{ flex: 1 }}>My PG</Txt>
      </TopBar>
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: DOCK_SPACE + 40, gap: 12 }} keyboardShouldPersistTaps="handled">
        {err ? <Notice tone="error" text={err} /> : null}
        {session && pend ? (
          <View style={{ borderRadius: 20, padding: 14, gap: 10, backgroundColor: '#EEF0FF', borderWidth: 1.5, borderColor: '#A5B4FC' }}>
            <View style={[st.row, { gap: 12 }]}>
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}><Txt style={{ fontSize: 22 }}>⏳</Txt></View>
              <View style={{ flex: 1 }}>
                <Txt k="titleSmall" bold color="#1E1B4B">Waiting for the owner to accept</Txt>
                <Txt k="bodySmall" color="#4338CA">We told the owner of {text(pend, 'name')} that you stay there. Once they accept, it becomes your PG{pg ? ` in place of ${text(pg, 'name')}` : ''} and we let you know.</Txt>
              </View>
            </View>
            <Pressable onPress={() => post('cancel', 'pg/my-pg/cancel', {})} accessibilityRole="button" style={{ alignSelf: 'flex-start', borderRadius: 12, borderWidth: 1, borderColor: '#A5B4FC', backgroundColor: '#fff', paddingHorizontal: 12, paddingVertical: 7 }}>
              <Txt k="labelMedium" bold color={INDIGO}>{busy === 'cancel' ? '…' : 'Cancel request'}</Txt>
            </Pressable>
          </View>
        ) : null}
        {!session ? <EmptyBox icon="login" title="Sign in" text="Sign in to link your PG and see services near it." action="Sign in" onAction={() => Nav.navigate('login')} />
          : l.loading && !d ? <Loading /> : !pg ? (
            <>
              <LinearGradient colors={['#1E1B4B', '#312E81', '#4F46E5']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.8 }} style={{ borderRadius: 22, padding: 18, gap: 10 }}>
                <View style={{ alignSelf: 'flex-start', backgroundColor: '#C7D2FE', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}><Txt k="labelMedium" bold color="#1E1B4B">🎓 For students</Txt></View>
                <Txt k="headlineSmall" bold color="#fff">Your PG, and everything around it</Txt>
                <Txt k="bodySmall" color="rgba(255,255,255,0.86)">Link the PG or hostel you live in (listed on TripArro) and see the services near it — order food online in a tap.</Txt>
                {([['🛵', 'Order online', 'Food places that deliver to your PG, first'], ['📍', 'Distance from your PG', 'Nearest first, with open now'], ['🧺', 'Daily needs', 'Laundry, cafés, stores and more']] as [string, string, string][]).map(([e, t, d2]) => (
                  <View key={t} style={[st.row, { gap: 10, borderRadius: 16, padding: 10, backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' }]}>
                    <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}><Txt style={{ fontSize: 18 }}>{e}</Txt></View>
                    <View style={{ flex: 1 }}><Txt k="titleSmall" bold color="#fff">{t}</Txt><Txt k="labelSmall" color="rgba(255,255,255,0.75)">{d2}</Txt></View>
                  </View>
                ))}
              </LinearGradient>
              <View style={[card, { gap: 10 }]}>
                <Txt k="titleMedium" bold>Find your PG on TripArro</Txt>
                <View style={[st.row, { gap: 8 }]}>
                  <TextInput value={q} onChangeText={setQ} onSubmitEditing={find} placeholder="Name of your PG, area or college" placeholderTextColor={Brand.Muted} accessibilityLabel="Find your PG"
                    style={{ flex: 1, height: 46, borderRadius: 12, backgroundColor: '#F1F4F8', paddingHorizontal: 12, fontSize: 15, color: Brand.Ink }} />
                  <Press onPress={find} accessibilityRole="button" style={{ height: 46, borderRadius: 12, backgroundColor: INDIGO, paddingHorizontal: 16, justifyContent: 'center' }}><Txt k="labelLarge" bold color="#fff">{busy === 'find' ? '…' : 'Find'}</Txt></Press>
                </View>
                <Press onPress={findNear} accessibilityRole="button" accessibilityLabel="Use my location to find PGs near me"
                  style={[st.row, { gap: 8, height: 46, borderRadius: 12, borderWidth: 1.5, borderColor: INDIGO, backgroundColor: '#EEF0FF', justifyContent: 'center' }]}>
                  <Icon name="my-location" size={18} color={INDIGO} /><Txt k="labelLarge" bold color={INDIGO}>{busy === 'near' ? 'Finding PGs near you…' : 'Use my location — PGs near me'}</Txt>
                </Press>
                {nearMsg ? <Txt k="bodySmall" color={Brand.Muted}>{nearMsg}</Txt> : null}
                {found && !found.length && !nearMsg ? <Txt k="bodySmall" color={Brand.Muted}>No PG with that name on TripArro yet.</Txt> : null}
                <Txt k="bodySmall" color={Brand.Muted}>Only PGs listed on TripArro can be linked. Your PG owner accepts it first. Is yours not here? Ask your owner to list it — it is free.</Txt>
              </View>
              {found && found.length ? (
                <>
                  <SectionTitle text={nearMsg === '' && busy !== 'find' && found.some((x) => num(x, 'km') != null) ? 'PGs near you' : 'Pick your PG'} sub={`${found.length} listed on TripArro${found.some((x) => num(x, 'km') != null) ? ' · distance from where you are' : ''}`} />
                  {found.map((x) => <PgPickCard key={int(x, 'id')} x={x} km={num(x, 'km')} busy={busy === 'l' + int(x, 'id')} onPick={() => post('l' + int(x, 'id'), 'pg/my-pg', { pg_id: int(x, 'id') })} />)}
                </>
              ) : null}
            </>
          ) : (
            <>
              <View style={{ borderRadius: 22, overflow: 'hidden', minHeight: str(pg, 'image') ? 230 : 0, backgroundColor: '#1E1B4B' }}>
              {str(pg, 'image') ? <Photo url={str(pg, 'image')} corner={0} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} /> : null}
              <LinearGradient colors={(str(pg, 'image') ? ['rgba(15,12,46,0.10)', 'rgba(15,12,46,0.55)', 'rgba(15,12,46,0.94)'] : NAVY_GRAD) as any} locations={str(pg, 'image') ? [0, 0.45, 1] : undefined}
                start={str(pg, 'image') ? { x: 0, y: 0 } : { x: 0, y: 0 }} end={str(pg, 'image') ? { x: 0, y: 1 } : { x: 1, y: 0.6 }} style={{ flex: 1, padding: 16, justifyContent: 'flex-end', minHeight: str(pg, 'image') ? 230 : 0 }}>
                <View style={{ alignSelf: 'flex-start', backgroundColor: '#C7D2FE', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}><Txt k="labelMedium" bold color="#1E1B4B">🎓 My PG · since {text(pg, 'since')}</Txt></View>
                <Txt k="headlineSmall" bold color="#fff" style={{ marginTop: 8, textShadowColor: 'rgba(0,0,0,0.45)', textShadowRadius: 8 }}>{text(pg, 'name')}</Txt>
                <Txt k="bodySmall" color="rgba(255,255,255,0.85)">{[str(pg, 'area'), str(pg, 'city')].filter(Boolean).join(', ')}</Txt>
                <View style={[st.row, { gap: 14, marginTop: 10, alignItems: 'center' }]}>
                  {int(pg, 'pg_id') ? <Pressable onPress={() => Nav.navigate(`pg/${int(pg, 'pg_id')}`)} accessibilityRole="link"><Txt bold color="#C7D2FE">PG page</Txt></Pressable> : null}
                  <Pressable onPress={() => post('end', 'pg/my-pg/end', {})} accessibilityRole="button" style={{ borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', paddingHorizontal: 10, paddingVertical: 5 }}><Txt bold color="#fff">{busy === 'end' ? '…' : 'I moved out / change PG'}</Txt></Pressable>
                </View>
              </LinearGradient>
              </View>
              <SectionTitle text="Near your PG" sub={`${svc.length} services${int(d, 'online_count') ? ` · ${int(d, 'online_count')} take online orders` : ''}`} />
              {svc.length ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {[['', 'All'], ...(int(d, 'online_count') ? [['order', '🛵 Online order']] : []), ...objs(d, 'categories').slice(0, 8).map((c) => [text(c, 'name'), `${text(c, 'name')} (${int(c, 'n')})`])].map(([k, lb]) => (
                    <Pressable key={k || 'all'} onPress={() => setF(k)} accessibilityRole="button" accessibilityState={{ selected: f === k }} style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: f === k ? '#1E1B4B' : '#fff', borderWidth: 1, borderColor: f === k ? '#1E1B4B' : Brand.Line }}>
                      <Txt k="labelMedium" bold color={f === k ? '#fff' : Brand.Ink}>{lb}</Txt>
                    </Pressable>
                  ))}
                </ScrollView>
              ) : <Txt color={Brand.Muted}>No TripArro services near your PG yet.</Txt>}
              {shown.map((x) => {
                const km = num(x, 'km'); const order = !!(x as any).online_order;
                const os = str(x, 'open_state');
                return (
                  <View key={int(x, 'id')} style={{ flexDirection: 'row', borderRadius: 18, backgroundColor: '#fff', borderWidth: 1, borderColor: order ? '#86EFAC' : Brand.Line, overflow: 'hidden' }}>
                    <Pressable onPress={() => Nav.navigate(`service/${int(x, 'id')}`)} accessibilityRole="button" accessibilityLabel={`Open ${text(x, 'title')}`} style={{ width: 104, minHeight: 104 }}>
                      {str(x, 'image') ? <Photo url={str(x, 'image')} corner={0} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
                        : <LinearGradient colors={['#312E81', '#6366F1']} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Icon name="room-service" size={32} color="rgba(255,255,255,0.8)" /></LinearGradient>}
                      {km !== null ? <View style={{ position: 'absolute', left: 6, bottom: 6, borderRadius: 999, backgroundColor: 'rgba(30,27,75,0.85)', paddingHorizontal: 7, paddingVertical: 2 }}><Txt k="labelSmall" bold color="#fff">{km < 1 ? `${Math.round(km * 100) * 10} m` : `${km} km`}</Txt></View> : null}
                    </Pressable>
                    <View style={{ flex: 1, padding: 11, gap: 3 }}>
                      <Txt k="titleSmall" bold numberOfLines={2}>{text(x, 'title')}</Txt>
                      <Txt k="labelSmall" color={Brand.Muted} numberOfLines={1}>{text(x, 'category')}{str(x, 'open') ? ' · ' : ''}{str(x, 'open') ? <Txt k="labelSmall" bold color={os === 'closed' ? '#B91C1C' : os === 'closing' ? '#B45309' : '#15803D'}>{str(x, 'open')}</Txt> : null}</Txt>
                      <View style={[st.row, { gap: 10, marginTop: 4 }]}>
                        {order ? <Press onPress={() => Linking.openURL(text(x, 'order_url'))} accessibilityRole="link" style={[st.row, { gap: 4, borderRadius: 10, backgroundColor: '#16A34A', paddingHorizontal: 10, paddingVertical: 6 }]}><Txt k="labelMedium" bold color="#fff">🛵 Order online</Txt></Press> : null}
                        <Pressable onPress={() => Nav.navigate(`service/${int(x, 'id')}`)} accessibilityRole="link"><Txt k="labelMedium" bold color={INDIGO}>Details</Txt></Pressable>
                      </View>
                    </View>
                  </View>
                );
              })}
            </>
          )}
      </ScrollView>
    </View>
  );
}

/* ---------- Owners: the rooms of one PG ---------- */

const ROOM_SHARING: [string, string][] = [['single', 'Single'], ['double', 'Double'], ['triple', 'Triple'], ['four', 'Four'], ['dorm', 'Dorm']];
type RoomDraft = { room_id: number; name: string; sharing: string; rent: string; rent_daily: string; food: string; facilities: string[]; beds_total: string; beds_free: string; is_active: boolean };
const emptyRoom = (): RoomDraft => ({ room_id: 0, name: '', sharing: 'double', rent: '', rent_daily: '', food: 'with', facilities: [], beds_total: '', beds_free: '', is_active: true });

/** My PGs → Rooms: each kind of room with its rent, daily rent, food tag, facilities and beds. Students see them on the PG page. */
export function PgRoomsScreen() {
  const id = intParam(useParams().id);
  const l = useLoader(() => Api.get(`hostapp/pgs/${id}/rooms`), [id]);
  const [data, setData] = useState<J | null>(null);
  const d = data || l.data;
  const rooms = objs(d, 'rooms');
  const facilities = (((d as any)?.facilities || []) as string[]);
  const [form, setForm] = useState<RoomDraft | null>(null);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const set = (p: Partial<RoomDraft>) => setForm((f) => (f ? { ...f, ...p } : f));
  const edit = (rm: J) => setForm({ room_id: int(rm, 'id'), name: text(rm, 'name'), sharing: text(rm, 'sharing'), rent: String(num(rm, 'rent') || ''), rent_daily: num(rm, 'rent_daily') ? String(num(rm, 'rent_daily')) : '',
    food: text(rm, 'food'), facilities: ((rm as any).facilities || []) as string[], beds_total: num(rm, 'beds_total') !== null ? String(num(rm, 'beds_total')) : '', beds_free: num(rm, 'beds_free') !== null ? String(num(rm, 'beds_free')) : '', is_active: !!(rm as any).is_active });
  const save = async () => {
    if (!form) return;
    setBusy('save'); setErr(null);
    try { setData(await Api.post(`hostapp/pgs/${id}/rooms`, form)); setForm(null); } catch (e) { setErr(errorText(e)); } finally { setBusy(''); }
  };
  const remove = async (rid: number) => { setBusy('d' + rid); try { setData(await Api.post(`hostapp/pgs/${id}/rooms/${rid}/delete`, {})); } catch (e) { setErr(errorText(e)); } finally { setBusy(''); } };
  const chip = (on: boolean, label: string, onPress: () => void) => (
    <Pressable key={label} onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }}
      style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: on ? INDIGO : '#fff', borderWidth: 1, borderColor: on ? INDIGO : Brand.Line }}>
      <Txt k="labelMedium" bold color={on ? '#fff' : Brand.Ink}>{label}</Txt>
    </Pressable>
  );
  const card = { backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: Brand.Line, padding: 14 } as const;
  return (
    <View style={{ flex: 1, backgroundColor: '#F6F8FB' }}>
      <TopBar style={[st.row, { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 8, gap: 10 }]}>
        <HeadButton icon="arrow-back" label="Back" onPress={Nav.back} />
        <View style={{ flex: 1 }}><Txt k="titleMedium" bold numberOfLines={1}>Rooms</Txt><Txt k="bodySmall" color="rgba(255,255,255,0.85)" numberOfLines={1}>{text(obj(d, 'pg'), 'title')}</Txt></View>
        {!form ? <Press onPress={() => setForm(emptyRoom())} accessibilityRole="button" style={{ backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 }}><Txt k="labelMedium" bold color={INDIGO}>+ Add room</Txt></Press> : null}
      </TopBar>
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: DOCK_SPACE + 40, gap: 12 }} keyboardShouldPersistTaps="handled">
        {err ? <Notice tone="error" text={err} /> : null}
        {form ? (
          <View style={[card, { gap: 12, borderColor: INDIGO, borderWidth: 1.5 }]}>
            <Txt k="titleMedium" bold>{form.room_id ? 'Change room' : 'Add a room'}</Txt>
            <Field label="Room name" value={form.name} onChange={(v) => set({ name: v })} placeholder="e.g. Double AC room" maxLength={80} />
            <Txt k="labelMedium" bold color={Brand.Muted}>Sharing</Txt>
            <View style={[st.row, { gap: 8, flexWrap: 'wrap' }]}>{ROOM_SHARING.map(([k, lb]) => chip(form.sharing === k, lb, () => set({ sharing: k })))}</View>
            <View style={[st.row, { gap: 10 }]}>
              <Field style={{ flex: 1 }} label="Rent / bed / month (₹)" value={form.rent} onChange={(v) => set({ rent: v.replace(/\D/g, '') })} keyboard="number-pad" />
              <Field style={{ flex: 1 }} label="Daily rent (₹, optional)" value={form.rent_daily} onChange={(v) => set({ rent_daily: v.replace(/\D/g, '') })} keyboard="number-pad" />
            </View>
            <Txt k="labelMedium" bold color={Brand.Muted}>Food</Txt>
            <View style={[st.row, { gap: 8 }]}>{chip(form.food === 'with', 'With food', () => set({ food: 'with' }))}{chip(form.food === 'without', 'Without food', () => set({ food: 'without' }))}</View>
            <View style={[st.row, { gap: 10 }]}>
              <Field style={{ flex: 1 }} label="Beds in the room" value={form.beds_total} onChange={(v) => set({ beds_total: v.replace(/\D/g, '') })} keyboard="number-pad" />
              <Field style={{ flex: 1 }} label="Beds free now" value={form.beds_free} onChange={(v) => set({ beds_free: v.replace(/\D/g, '') })} keyboard="number-pad" />
            </View>
            <Txt k="labelMedium" bold color={Brand.Muted}>Facilities</Txt>
            <View style={[st.row, { gap: 8, flexWrap: 'wrap' }]}>
              {facilities.map((f) => chip(form.facilities.includes(f), f, () => set({ facilities: form.facilities.includes(f) ? form.facilities.filter((x) => x !== f) : [...form.facilities, f] })))}
            </View>
            <View style={[st.row, { gap: 8 }]}>{chip(form.is_active, form.is_active ? 'Shown to students' : 'Hidden from students', () => set({ is_active: !form.is_active }))}</View>
            <View style={[st.row, { gap: 10 }]}>
              <View style={{ flex: 1 }}><PrimaryButton text={busy === 'save' ? 'Saving…' : form.room_id ? 'Save room' : 'Add room'} onPress={() => { if (!busy) save(); }} /></View>
              <Pressable onPress={() => { setForm(null); setErr(null); }} accessibilityRole="button" style={{ paddingHorizontal: 14, justifyContent: 'center' }}><Txt bold color={Brand.InkSoft}>Cancel</Txt></Pressable>
            </View>
          </View>
        ) : null}
        {l.loading && !d ? <Loading /> : l.error && !d ? <ErrorBox message={l.error} onRetry={l.reload} /> : !rooms.length && !form ? (
          <EmptyBox icon="bed" title="Add your rooms" text="Add each kind of room with its own rent — e.g. Double AC room, ₹6,500 a bed, with food. Students see them on your PG page." action="+ Add a room" onAction={() => setForm(emptyRoom())} />
        ) : rooms.map((rm) => {
          const rid = int(rm, 'id'); const noFood = text(rm, 'food') === 'without';
          return (
            <View key={rid} style={[card, { gap: 6, opacity: (rm as any).is_active ? 1 : 0.6 }]}>
              <View style={[st.row, { gap: 8 }]}>
                <View style={{ flex: 1 }}><Txt k="titleSmall" bold>{text(rm, 'name')}</Txt><Txt k="labelSmall" color={Brand.Muted}>{text(rm, 'sharing_label')}{(rm as any).is_active ? '' : ' · Hidden'}</Txt></View>
                <View style={{ backgroundColor: noFood ? '#F1F5F9' : '#DCFCE7', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 }}><Txt k="labelSmall" bold color={noFood ? '#475569' : '#166534'}>{text(rm, 'food_label')}</Txt></View>
              </View>
              <Txt k="titleMedium" bold color={INDIGO}>{money(num(rm, 'rent') || 0)}<Txt k="labelSmall" color={Brand.Muted}> a bed / month{num(rm, 'rent_daily') ? ` · ${money(num(rm, 'rent_daily') as number)} a day` : ''}</Txt></Txt>
              {(((rm as any).facilities || []) as string[]).length ? <Txt k="labelSmall" color={Brand.InkSoft}>{(((rm as any).facilities || []) as string[]).join(' · ')}</Txt> : null}
              {num(rm, 'beds_free') !== null ? <Txt k="labelSmall" bold color={num(rm, 'beds_free') ? '#15803D' : '#B42318'}>{num(rm, 'beds_free') ? `${num(rm, 'beds_free')} of ${num(rm, 'beds_total') ?? '?'} beds free` : 'Full now'}</Txt> : null}
              <View style={[st.row, { gap: 8, marginTop: 4 }]}>
                <Pressable onPress={() => edit(rm)} accessibilityRole="button" style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, backgroundColor: '#EEF0FF' }}><Txt k="labelLarge" bold color={INDIGO}>Edit</Txt></Pressable>
                <Pressable onPress={() => remove(rid)} accessibilityRole="button" style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, backgroundColor: '#FEF2F2' }}><Txt k="labelLarge" bold color="#B42318">{busy === 'd' + rid ? '…' : 'Remove'}</Txt></Pressable>
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

