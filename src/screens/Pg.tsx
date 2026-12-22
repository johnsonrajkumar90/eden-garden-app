/*
 * PG & Hostels for students: the home page row (PgHomeRow, under Featured stays), the search, one PG with "Book a free visit",
 * and My PG visits. Public data only: the full address arrives in My PG visits once the owner confirms the visit.
 * Nothing here takes money: rent and deposit are agreed with the owner after the visit.
 */
import React, { useMemo, useState } from 'react';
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

/** Home page: the PG & Hostels banner and up to 20 PGs from the person's city, shuffled by the server. Nothing when no PGs are listed. */
export function PgHomeRow({ lat, lng }: { lat?: number | null; lng?: number | null }) {
  const l = useLoader(() => Api.get('pg/home', { lat: lat ?? null, lng: lng ?? null }), [lat, lng]);
  const items = objs(l.data, 'items');
  if (!items.length) return null;
  const city = str(l.data, 'city') || '';
  const open = () => Nav.navigate(`pgs?city=${encodeURIComponent(city)}`);
  return (
    <View style={{ paddingTop: 22 }}>
      <Press onPress={open} accessibilityRole="button" accessibilityLabel="Find a PG or hostel" style={{ marginHorizontal: 16, borderRadius: 20, overflow: 'hidden' }}>
        <LinearGradient colors={NAVY_GRAD as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.6 }} style={{ padding: 16 }}>
          <View style={{ alignSelf: 'flex-start', backgroundColor: '#C7D2FE', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}><Txt k="labelMedium" bold color="#1E1B4B">🎓 For students · rent by the month</Txt></View>
          <Txt k="titleLarge" bold color="#fff" style={{ marginTop: 8, maxWidth: 260 }}>Student PG & Hostels near your college</Txt>
          <Txt k="bodySmall" color="rgba(255,255,255,0.85)" style={{ marginTop: 2, maxWidth: 270 }}>Rooms for students moving to a new city — not holiday stays.</Txt>
          <View style={{ alignSelf: 'flex-start', marginTop: 10, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 }}><Txt k="labelLarge" bold color={INDIGO}>Find a student PG</Txt></View>
          <Icon name="school" size={84} color="rgba(255,255,255,0.18)" style={{ position: 'absolute', right: 10, bottom: 6 }} />
        </LinearGradient>
      </Press>
      <SectionTitle text={`Student PGs in ${city}`} sub={items.length >= 20 ? '20 picks from your city, new order each visit' : 'New order each visit'} action="See all" onAction={open} style={{ paddingHorizontal: 16, marginTop: 16, marginBottom: 10 }} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={172} snapToAlignment="start" contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 8 }}>
        {items.map((p) => <PgCard key={int(p, 'id')} p={p} width={160} />)}
        <Press onPress={open} accessibilityRole="button" style={{ width: 120, borderRadius: 18, borderWidth: 1.5, borderStyle: 'dashed', borderColor: INDIGO, alignItems: 'center', justifyContent: 'center', padding: 10 }}>
          <Txt k="labelLarge" bold center color={INDIGO}>See all student PGs in {city}</Txt>
        </Press>
      </ScrollView>
    </View>
  );
}

/** Search: city, college or area, who it is for, budget, food. Sponsored first (at most 3), then lowest rent. */
export function PgSearchScreen() {
  const params = useParams();
  const [city, setCity] = useState(params.city || '');
  const [qIn, setQIn] = useState(params.q || '');
  const [q, setQ] = useState(params.q || '');
  const [forWho, setFor] = useState('');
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
          <Txt k="bodyMedium" color={Brand.Muted} style={{ marginTop: 2, marginBottom: 14 }}>{[str(p, 'area'), str(p, 'city')].filter(Boolean).join(', ')}{list('near_colleges').length ? ` · near ${list('near_colleges').slice(0, 2).join(', ')}` : ''}</Txt>

          <View style={box}>
            <Txt k="titleMedium" bold style={{ marginBottom: 8 }}>Rooms and rent</Txt>
            {Object.keys(SHARING).filter((k) => rents[k]).map((k) => (
              <View key={k} style={[st.row, { justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderTopColor: Brand.Line }]}>
                <Txt>{SHARING[k]}</Txt><Txt bold>{money(rents[k] as number)}{k === 'single' ? '' : ' a bed'}</Txt>
              </View>
            ))}
            <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 6 }}>{[num(p, 'deposit') !== null ? `Deposit ${money(num(p, 'deposit') as number)}` : '', num(p, 'notice_days') !== null ? `Notice ${num(p, 'notice_days')} days` : '', bedsText(num(p, 'beds_free') ?? null) || ''].filter(Boolean).join(' · ')}</Txt>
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
          {list('near_colleges').length ? <View style={box}><Txt k="titleMedium" bold style={{ marginBottom: 8 }}>Colleges nearby</Txt><View style={[st.row, { flexWrap: 'wrap', gap: 6 }]}>{list('near_colleges').map(pill)}</View></View> : null}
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
