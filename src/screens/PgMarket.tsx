/*
 * PG & Hostels marketplace in the app (server v162): the shortlist heart, the full search (filters, sorts, a separate
 * Sponsored block, load more), the shortlist with compare, "Ask PGs to call me" (consent, OTP when the server sends one)
 * and Report this listing. Real data only — counts, ratings and beds come from the server.
 */
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, Image, Linking, Pressable, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Api, errorText } from '../core/api';
import { useLoader, useSession } from '../core/state';
import { J, int, num, obj, objs, str, text } from '../core/json';
import { Brand } from '../theme';
import { Appear, EmptyBox, ErrorBox, HeadButton, Icon, Loading, Notice, PrimaryButton, TopBar, Txt, money, st } from '../ui/kit';
import { Field } from '../ui/inputs';
import { Nav, useParams } from '../nav';
import { DOCK_SPACE } from '../ui/dock';
import { PgCard } from './Pg';

const NAVY_GRAD = ['#1E1B4B', '#312E81', '#4F46E5'] as const;
const INDIGO = '#3730A3';

/* ---------- shortlist: one shared set of saved PG ids ---------- */
const saved = new Set<number>();
const listeners = new Set<() => void>();
export function setSavedIds(ids: number[]) { saved.clear(); ids.forEach((i) => saved.add(i)); listeners.forEach((f) => f()); }
function useSaved(id: number) {
  const [, bump] = useState(0);
  useEffect(() => { const f = () => bump((x) => x + 1); listeners.add(f); return () => { listeners.delete(f); }; }, []);
  return saved.has(id);
}
/** The PG page tells us whether this PG is saved. */
export function markSaved(id: number, on: boolean) { if (saved.has(id) === on) return; if (on) saved.add(id); else saved.delete(id); listeners.forEach((f) => f()); }
export async function toggleSaved(id: number): Promise<void> {
  const on = !saved.has(id);
  try {
    const r = await Api.post('pg/shortlist', { pg_id: id, on });
    setSavedIds(((r as any).ids || []) as number[]);
  } catch (e) {
    const msg = errorText(e);
    if (/sign in/i.test(msg)) Nav.navigate('login'); else Alert.alert('Shortlist', msg);
  }
}
/** The heart on cards and the PG page. */
export function SaveHeart({ id, light }: { id: number; light?: boolean }) {
  const on = useSaved(id);
  return (
    <Pressable onPress={() => toggleSaved(id)} hitSlop={8} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={on ? 'Remove from shortlist' : 'Save to shortlist'}
      style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: light ? 'rgba(255,255,255,0.94)' : '#F1F4F8' }}>
      <Icon name={on ? 'favorite' : 'favorite-border'} size={20} color={on ? '#E11D48' : '#1E1B4B'} />
    </Pressable>
  );
}

/* ---------- ad banners (posted by the TripArro admin): picture with text over it, a slider when there are several ---------- */
export function PgAdSlider({ ads, inset = 16 }: { ads: J[]; inset?: number }) {
  const { width } = useWindowDimensions();
  const w = width - inset * 2;
  const h = Math.round(w * 9 / 16);
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [at, setAt] = useState(0);
  const [still, setStill] = useState(false);
  // fetch every slide's picture up front so swiping shows it at once
  useEffect(() => { ads.forEach((ad) => { const u = str(ad, 'image_sm') || str(ad, 'image'); if (u) Image.prefetch(u).catch(() => {}); }); }, [ads]);
  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => {}); }, []);
  useEffect(() => {
    if (ads.length < 2 || still) return;
    const t = setInterval(() => setAt((i) => { const n = (i + 1) % ads.length; ref.current?.scrollTo({ x: n * (w + 10), animated: true }); return n; }), 6000);
    return () => clearInterval(t);
  }, [ads.length, still, w]);
  if (!ads.length) return null;
  return (
    <View style={{ marginBottom: 16 }}>
      <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} snapToInterval={w + 10} decelerationRate="fast" contentContainerStyle={{ paddingHorizontal: inset, gap: 10 }}
        onMomentumScrollEnd={(e) => setAt(Math.round(e.nativeEvent.contentOffset.x / (w + 10)))}>
        {ads.map((ad, i) => (
          <Pressable key={int(ad, 'id')} disabled={!str(ad, 'url')} onPress={() => str(ad, 'url') && Linking.openURL(str(ad, 'url') as string)} accessibilityRole={str(ad, 'url') ? 'link' : 'image'}
            accessibilityLabel={`Advertisement ${i + 1} of ${ads.length}: ${text(ad, 'title')}`} style={{ width: w, height: h, borderRadius: 20, overflow: 'hidden', backgroundColor: '#1E1B4B' }}>
            <Image source={{ uri: str(ad, 'image_sm') || str(ad, 'image') || undefined }} fadeDuration={150} style={{ position: 'absolute', left: 0, top: 0, width: w, height: h }} resizeMode="cover" />
            <LinearGradient colors={['rgba(15,12,45,0)', 'rgba(15,12,45,0.1)', 'rgba(15,12,45,0.4)']} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
            <View style={{ flex: 1, justifyContent: 'flex-end', padding: 12 }}>
            <BlurView intensity={40} tint="dark" experimentalBlurMethod="dimezisBlurView" style={{ borderRadius: 16, overflow: 'hidden', padding: 12, gap: 4, borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)', backgroundColor: 'rgba(20,16,60,0.35)' }}>
              <View style={{ alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 }}><Txt k="labelSmall" bold color="#1E1B4B">Ad{str(ad, 'advertiser') ? ` · ${str(ad, 'advertiser')}` : ''}</Txt></View>
              <Txt k="titleLarge" bold color="#fff" numberOfLines={2}>{text(ad, 'title')}</Txt>
              {str(ad, 'subtitle') ? <Txt k="bodySmall" color="rgba(255,255,255,0.88)" numberOfLines={2}>{str(ad, 'subtitle')}</Txt> : null}
              {str(ad, 'url') ? <View style={[st.row, { alignSelf: 'flex-start', gap: 6, marginTop: 6, backgroundColor: '#FFC21A', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8 }]}><Txt k="labelLarge" bold color="#1E1B4B">{str(ad, 'cta') || 'Learn more'}</Txt><Icon name="arrow-forward" size={16} color="#1E1B4B" /></View> : null}
            </BlurView>
            </View>
          </Pressable>
        ))}
      </ScrollView>
      {ads.length > 1 ? <View style={[st.row, { justifyContent: 'center', gap: 6, marginTop: 8 }]}>{ads.map((ad, i) => <View key={int(ad, 'id')} style={{ width: i === at ? 18 : 7, height: 7, borderRadius: 4, backgroundColor: i === at ? INDIGO : '#C7D2FE' }} />)}</View> : null}
    </View>
  );
}

/* ---------- search ---------- */
const SORTS: [string, string][] = [['relevance', 'Relevance'], ['rent_asc', 'Rent: low to high'], ['rent_desc', 'Rent: high to low'], ['near', 'Nearest'], ['new', 'Newest'], ['rating', 'Top rated']];
const SHARE: [string, string][] = [['single', 'Single'], ['double', 'Double'], ['triple', 'Triple'], ['four', 'Four'], ['dorm', 'Dorm']];

function Chip({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }}
      style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: on ? '#1E1B4B' : '#fff', borderWidth: 1, borderColor: on ? '#1E1B4B' : Brand.Line }}>
      <Txt k="labelMedium" bold color={on ? '#fff' : Brand.Ink}>{label}</Txt>
    </Pressable>
  );
}

export function PgSearchScreen() {
  const params = useParams();
  const session = useSession();
  const [city, setCity] = useState(params.city || '');
  const [qIn, setQIn] = useState(params.q || '');
  const [q, setQ] = useState(params.q || '');
  const [forWho, setFor] = useState(params.for || '');
  const [max, setMax] = useState(0);
  const [food, setFood] = useState('');
  const [sharing, setSharing] = useState<string[]>([]);
  const [ac, setAc] = useState(false);
  const [beds, setBeds] = useState(false);
  const [verified, setVerified] = useState(false);
  const [sort, setSort] = useState('relevance');
  const [more, setMore] = useState<J[]>([]);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const query = { v: 2, city: city || null, q: q || null, for: forWho || null, max_rent: max || null, food: food || null, sharing: sharing.length ? sharing.join(',') : null,
    ac: ac ? 1 : null, beds: beds ? 1 : null, verified: verified ? 1 : null, sort };
  const key = JSON.stringify(query);
  const l = useLoader(() => Api.get('pg/search', query as any), [key, session?.user?.id]);
  useEffect(() => { setMore([]); setPage(1); }, [key]);
  useEffect(() => { if (l.data && Array.isArray((l.data as any).saved)) setSavedIds((l.data as any).saved); }, [l.data]);
  const spons = objs(l.data, 'sponsored');
  const items = [...objs(l.data, 'items'), ...more];
  const total = int(l.data, 'total');
  const pages = int(l.data, 'pages') || 1;
  const cities = ((l.data as any)?.cities || []) as string[];
  const loadMore = async () => {
    setLoadingMore(true);
    try { const r = await Api.get('pg/search', { ...query, page: page + 1 } as any); setMore((m) => [...m, ...objs(r, 'items')]); setPage(page + 1); } catch { /* keep what we have */ } finally { setLoadingMore(false); }
  };
  const toggleShare = (k: string) => setSharing((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]));
  return (
    <View style={{ flex: 1, backgroundColor: '#F6F8FB' }}>
      <ScrollView contentContainerStyle={{ paddingBottom: DOCK_SPACE + 40 }} keyboardShouldPersistTaps="handled">
        <LinearGradient colors={NAVY_GRAD as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.6 }} style={{ paddingHorizontal: 16, paddingTop: 50, paddingBottom: 56 }}>
          <View style={[st.row, { gap: 8 }]}>
            <HeadButton icon="arrow-back" label="Back" onPress={Nav.back} />
            <Txt k="titleLarge" bold color="#fff" style={{ flex: 1 }}>Student PG & Hostels</Txt>
            <Pressable onPress={() => Nav.navigate('pgshortlist')} accessibilityRole="button" accessibilityLabel="My shortlist" style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}><Icon name="favorite" size={20} color="#fff" /></Pressable>
            <Pressable onPress={() => Nav.navigate('pgvisits')} accessibilityRole="button" style={{ borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', paddingHorizontal: 12, paddingVertical: 7 }}><Txt k="labelMedium" bold color="#fff">My visits</Txt></Pressable>
          </View>
          <View style={{ alignSelf: 'flex-start', marginTop: 14, backgroundColor: '#C7D2FE', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}><Txt k="labelMedium" bold color="#1E1B4B">🎓 For students · rent by the month</Txt></View>
          <Txt k="headlineSmall" bold color="#fff" style={{ marginTop: 8 }}>{total ? `${total === 1 ? '1 PG' : `${total} PGs`}${city ? ` in ${city}` : ''}` : 'Find a safe PG near your college'}</Txt>
          {num(l.data, 'min_rent') ? <Txt k="bodyMedium" color="#C7D2FE" style={{ marginTop: 2 }}>from {money(num(l.data, 'min_rent') as number)}/month</Txt> : null}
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
            <Chip on={city === ''} label="All cities" onPress={() => setCity('')} />
            {cities.map((c) => <Chip key={c} on={city.toLowerCase() === c.toLowerCase()} label={c} onPress={() => setCity(c)} />)}
          </ScrollView>
        ) : null}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 10, gap: 8 }}>
          {SORTS.filter(([k]) => k !== 'near').map(([k, lb]) => <Chip key={k} on={sort === k} label={lb} onPress={() => setSort(k)} />)}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, gap: 8 }}>
          {[0, 6000, 8000, 10000].map((b) => <Chip key={b} on={max === b} label={b ? `Up to ${money(b)}` : 'Any budget'} onPress={() => setMax(b)} />)}
          <Chip on={food === 'with'} label="With food" onPress={() => setFood(food === 'with' ? '' : 'with')} />
          <Chip on={food === 'without'} label="Without food" onPress={() => setFood(food === 'without' ? '' : 'without')} />
          <Chip on={food === 'veg'} label="Veg only" onPress={() => setFood(food === 'veg' ? '' : 'veg')} />
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, gap: 8 }}>
          {SHARE.map(([k, lb]) => <Chip key={k} on={sharing.includes(k)} label={lb} onPress={() => toggleShare(k)} />)}
          <Chip on={ac} label="AC room" onPress={() => setAc(!ac)} />
          <Chip on={beds} label="Beds free now" onPress={() => setBeds(!beds)} />
          <Chip on={verified} label="Verified only" onPress={() => setVerified(!verified)} />
        </ScrollView>
        <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
          {l.loading && !l.data ? <Loading /> : l.error ? <ErrorBox message={l.error} onRetry={l.reload} /> : (
            <>
              <View style={{ marginHorizontal: -16 }}><PgAdSlider ads={objs(obj(l.data, 'ads'), 'top')} /></View>
              {spons.length ? (
                <LinearGradient colors={['#FFF7DB', '#FFFBEB', '#FEF3C7']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ marginHorizontal: -16, paddingVertical: 14, marginBottom: 16, borderTopWidth: 1.5, borderBottomWidth: 1.5, borderColor: '#FCD34D' }}>
                  <View style={[st.row, { gap: 10, paddingHorizontal: 16, marginBottom: 10 }]}>
                    <LinearGradient colors={['#FFC21A', '#F59E0B']} style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' }}><Icon name="star" size={17} color="#fff" /></LinearGradient>
                    <View style={{ flex: 1 }}><Txt k="titleMedium" bold color="#78350F">Sponsored PGs</Txt><Txt k="labelSmall" color="#92400E">Paid placement, shown in a random order</Txt></View>
                  </View>
                  {spons.length === 1 ? <View style={{ paddingHorizontal: 16 }}><PgCard p={spons[0]} big /></View> : (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={300} decelerationRate="fast" contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
                      {spons.map((p) => <PgCard key={int(p, 'id')} p={p} width={288} big />)}
                    </ScrollView>
                  )}
                </LinearGradient>
              ) : null}
              {items.length ? <View style={{ gap: 12 }}>{items.map((p, i) => (
                <React.Fragment key={int(p, 'id')}>
                  <Appear index={i}><PgCard p={p} /></Appear>
                  {i === 5 && objs(obj(l.data, 'ads'), 'inline').length ? <View style={{ marginHorizontal: -16 }}><PgAdSlider ads={objs(obj(l.data, 'ads'), 'inline')} /></View> : null}
                </React.Fragment>
              ))}</View>
                : !spons.length ? <EmptyBox icon="school" title="No PGs match these filters" text="Try fewer filters, or let PG owners in your city call you." /> : null}
              {page < pages ? <View style={{ marginTop: 14 }}><PrimaryButton text={loadingMore ? 'Loading…' : 'Load more'} loading={loadingMore} onPress={loadMore} /></View> : null}
              <LeadCta city={city} source={items.length || spons.length ? 'app' : 'empty_results'} />
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

/** The "Ask PGs to call me" banner that opens the form. */
export function LeadCta({ city, area, pgId, forWho, source = 'app' }: { city?: string; area?: string; pgId?: number; forWho?: string; source?: string }) {
  return (
    <Pressable onPress={() => Nav.navigate(`pglead?city=${encodeURIComponent(city || '')}&area=${encodeURIComponent(area || '')}&pg=${pgId || ''}&for=${forWho || ''}&src=${source}`)} accessibilityRole="button"
      accessibilityLabel="Ask PGs to call me" style={({ pressed }) => ({ marginTop: 20, borderRadius: 24, overflow: 'hidden', transform: [{ scale: pressed ? 0.98 : 1 }] })}>
      <LinearGradient colors={['#6366F1', '#312E81', '#1E1B4B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 18 }}>
        <View style={{ position: 'absolute', right: -40, bottom: -40, width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(255,194,26,0.18)' }} />
        <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#FFC21A', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
          <Icon name="call" size={13} color="#1E1B4B" /><Txt k="labelSmall" bold color="#1E1B4B">Free for students</Txt>
        </View>
        <Txt k="titleLarge" bold color="#fff" style={{ marginTop: 10 }}>Can't find the right PG?</Txt>
        <Txt k="bodySmall" color="rgba(255,255,255,0.86)" style={{ marginTop: 4, maxWidth: 290 }}>Tell us your budget and area — up to 3 PG owners{city ? ` in ${city}` : ''} with free beds will call you.</Txt>
        <View style={[st.row, { gap: 8, marginTop: 14, alignSelf: 'flex-start', backgroundColor: '#E12435', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 11 }]}>
          <Txt k="labelLarge" bold color="#fff">Ask PGs to call me</Txt><Icon name="arrow-forward" size={18} color="#fff" />
        </View>
      </LinearGradient>
    </Pressable>
  );
}

/* ---------- lead form ---------- */
export function PgLeadScreen() {
  const params = useParams();
  const session = useSession();
  const [f, setF] = useState<Record<string, string>>({ name: session?.user?.name || '', phone: '', city: params.city || '', area: params.area || '', college: '', for_whom: params.for || '', budget: '', sharing: '', food: '', move_in_on: '', occupation: '', needs: '' });
  const [consent, setConsent] = useState(false);
  const [exclusive, setExclusive] = useState(false);
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'form' | 'otp' | 'done'>('form');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: string) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const body = () => ({ ...f, consent: consent ? 1 : 0, exclusive: exclusive ? 1 : 0, source: params.src || 'app', pg_id: params.pg || null });
  const submit = async () => {
    setErr(null); setMsg(null);
    if (!f.name.trim() || !f.phone.trim() || !f.city.trim()) { setErr('Enter your name, mobile number and city.'); return; }
    if (!consent) { setErr('Tick the box to agree that PG owners may call you.'); return; }
    setBusy(true);
    try {
      if (step === 'otp') await Api.post('pg/leads/verify', { phone: f.phone, otp });
      const r = await Api.post('pg/leads', body());
      setMsg(str(r, 'message') || 'Thanks.'); setStep('done');
    } catch (e) {
      const m = errorText(e);
      if (step === 'form' && /code/i.test(m)) {   // the server wants an OTP first
        try { const s = await Api.post('pg/leads/otp', { phone: f.phone, city: f.city }); setMsg(str(s, 'message')); setStep('otp'); } catch (e2) { setErr(errorText(e2)); }
      } else setErr(m);
    } finally { setBusy(false); }
  };
  const many = 'up to 3 verified PG owners';
  return (
    <View style={{ flex: 1, backgroundColor: '#F6F8FB' }}>
      <ScrollView contentContainerStyle={{ paddingBottom: DOCK_SPACE + 40 }} keyboardShouldPersistTaps="handled">
        <LinearGradient colors={['#6366F1', '#312E81', '#1E1B4B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingHorizontal: 16, paddingTop: 50, paddingBottom: 24 }}>
          <View style={[st.row, { gap: 10 }]}><HeadButton icon="arrow-back" label="Back" onPress={Nav.back} /><Txt k="titleMedium" bold color="#fff">Ask PGs to call me</Txt></View>
          <Txt k="headlineSmall" bold color="#fff" style={{ marginTop: 14 }}>Can't find the right PG?</Txt>
          <Txt k="bodyMedium" color="rgba(255,255,255,0.86)" style={{ marginTop: 4 }}>PG owners with free beds that fit will call you. Free for students.</Txt>
          <View style={{ gap: 8, marginTop: 14 }}>
            {['Share your budget and area', 'Owners with free beds call you', 'Visit for free, then decide'].map((t, i) => (
              <View key={t} style={[st.row, { gap: 10, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 12, padding: 9 }]}>
                <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}><Txt k="labelSmall" bold color="#312E81">{i + 1}</Txt></View>
                <Txt k="labelLarge" bold color="#fff">{t}</Txt>
              </View>
            ))}
          </View>
        </LinearGradient>
        <View style={{ padding: 16, gap: 10 }}>
          {step === 'done' ? (
            <>
              <Notice tone="ok" text={msg || 'Thanks.'} />
              <PrimaryButton text="Back to PGs" onPress={Nav.back} />
            </>
          ) : (
            <>
              <View style={[st.row, { gap: 6 }]}><Icon name="lock" size={14} color={Brand.Muted} /><Txt k="bodySmall" color={Brand.Muted}>Your number is never shown on the website.</Txt></View>
              <Field label="Your name *" value={f.name} onChange={set('name')} maxLength={120} />
              <Field label="Mobile number *" value={f.phone} onChange={set('phone')} keyboard="phone-pad" maxLength={14} />
              <Field label="City *" value={f.city} onChange={set('city')} maxLength={80} />
              <Field label="Area" value={f.area} onChange={set('area')} maxLength={120} />
              <Field label="College or office" value={f.college} onChange={set('college')} maxLength={160} />
              <Txt k="labelMedium" bold color={Brand.Muted}>For</Txt>
              <View style={[st.row, { gap: 6, flexWrap: 'wrap' }]}>{([['boys', 'Boys'], ['girls', 'Girls'], ['coliving', 'Co-living']] as [string, string][]).map(([k, lb]) => <Chip key={k} on={f.for_whom === k} label={lb} onPress={() => set('for_whom')(f.for_whom === k ? '' : k)} />)}</View>
              <Field label="Budget a month (₹)" value={f.budget} onChange={set('budget')} keyboard="number-pad" maxLength={6} />
              <Txt k="labelMedium" bold color={Brand.Muted}>Sharing</Txt>
              <View style={[st.row, { gap: 6, flexWrap: 'wrap' }]}>{SHARE.map(([k, lb]) => <Chip key={k} on={f.sharing === k} label={lb} onPress={() => set('sharing')(f.sharing === k ? '' : k)} />)}</View>
              <Txt k="labelMedium" bold color={Brand.Muted}>Food</Txt>
              <View style={[st.row, { gap: 6, flexWrap: 'wrap' }]}>{([['veg', 'Veg'], ['nonveg', 'Non-veg'], ['none', 'No food']] as [string, string][]).map(([k, lb]) => <Chip key={k} on={f.food === k} label={lb} onPress={() => set('food')(f.food === k ? '' : k)} />)}</View>
              <Txt k="labelMedium" bold color={Brand.Muted}>I am a</Txt>
              <View style={[st.row, { gap: 6 }]}>{([['student', 'Student'], ['professional', 'Working professional']] as [string, string][]).map(([k, lb]) => <Chip key={k} on={f.occupation === k} label={lb} onPress={() => set('occupation')(f.occupation === k ? '' : k)} />)}</View>
              <Field label="Anything else" value={f.needs} onChange={set('needs')} maxLength={500} placeholder="e.g. AC room, near the bus stop" />
              <Pressable onPress={() => setExclusive(!exclusive)} accessibilityRole="checkbox" accessibilityState={{ checked: exclusive }} style={[st.row, { gap: 10, paddingVertical: 6 }]}>
                <Icon name={exclusive ? 'check-box' : 'check-box-outline-blank'} size={22} color={INDIGO} /><Txt style={{ flex: 1 }}>Only one PG should call me</Txt>
              </Pressable>
              <Pressable onPress={() => setConsent(!consent)} accessibilityRole="checkbox" accessibilityState={{ checked: consent }} style={[st.row, { gap: 10, padding: 12, borderRadius: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: Brand.Line, alignItems: 'flex-start' }]}>
                <Icon name={consent ? 'check-box' : 'check-box-outline-blank'} size={22} color={INDIGO} />
                <Txt style={{ flex: 1 }}>I agree that TripArro may share my name and phone number with {exclusive ? '1 verified PG owner' : many} in this city so they can contact me about rooms.</Txt>
              </Pressable>
              {step === 'otp' ? <Field label="6-digit code sent to your mobile" value={otp} onChange={setOtp} keyboard="number-pad" maxLength={6} /> : null}
              {msg ? <Notice text={msg} /> : null}
              {err ? <Notice tone="error" text={err} /> : null}
              <PrimaryButton text={step === 'otp' ? 'Check code and send' : 'Ask PGs to call me'} loading={busy} onPress={submit} />
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

/* ---------- shortlist and compare ---------- */
export function PgShortlistScreen() {
  const session = useSession();
  const l = useLoader(() => (session ? Api.get('pg/shortlist') : Promise.resolve({ items: [], ids: [] } as J)), [session?.user?.id]);
  const [pick, setPick] = useState<number[]>([]);
  const [cmp, setCmp] = useState<J[] | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (l.data) setSavedIds(((l.data as any).ids || []) as number[]); }, [l.data]);
  const items = objs(l.data, 'items');
  const compare = async () => { setBusy(true); try { setCmp(objs(await Api.get('pg/compare', { ids: pick.join(',') }), 'items')); } catch (e) { Alert.alert('Compare', errorText(e)); } finally { setBusy(false); } };
  const togglePick = (id: number) => setPick((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 3 ? p : [...p, id]));
  const row = (label: string, fn: (c: J) => string) => (
    <View key={label} style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: Brand.Line }}>
      <View style={{ width: 110, padding: 10, backgroundColor: '#F8FAFC' }}><Txt k="labelSmall" bold color={Brand.Muted}>{label}</Txt></View>
      {(cmp || []).map((c) => <View key={int(c, 'id')} style={{ width: 150, padding: 10 }}><Txt k="bodySmall">{fn(c)}</Txt></View>)}
    </View>
  );
  return (
    <View style={{ flex: 1, backgroundColor: '#F6F8FB' }}>
      <ScrollView contentContainerStyle={{ paddingBottom: DOCK_SPACE + 40 }}>
        <TopBar style={[st.row, { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 8, gap: 10 }]}>
          <HeadButton icon="arrow-back" label="Back" onPress={Nav.back} />
          <View style={{ flex: 1 }}><Txt k="titleMedium" bold>My PG shortlist</Txt><Txt k="bodySmall" color={Brand.Muted}>Tick up to 3 to compare</Txt></View>
        </TopBar>
        <View style={{ padding: 16, gap: 12 }}>
          {!session ? <><Notice text="Sign in to save PGs to your shortlist." /><PrimaryButton text="Sign in" onPress={() => Nav.navigate('login')} /></>
            : l.loading && !l.data ? <Loading /> : l.error ? <ErrorBox message={l.error} onRetry={l.reload} />
            : !items.length ? <EmptyBox icon="favorite-border" title="No PGs saved yet" text="Tap the heart on any PG to save it here." />
            : (
              <>
                {items.map((p) => {
                  const id = int(p, 'id'); const on = pick.includes(id);
                  return (
                    <View key={id} style={{ gap: 6 }}>
                      <Pressable onPress={() => togglePick(id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={[st.row, { gap: 8 }]}>
                        <Icon name={on ? 'check-box' : 'check-box-outline-blank'} size={22} color={INDIGO} /><Txt k="labelLarge" bold>Compare</Txt>
                      </Pressable>
                      <PgCard p={p} />
                    </View>
                  );
                })}
                <PrimaryButton text={`Compare ${pick.length || ''} selected`.replace('  ', ' ')} loading={busy} onPress={compare} disabled={pick.length < 2} />
                {cmp && cmp.length ? (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: Brand.Line }}>
                    <View>
                      <View style={{ flexDirection: 'row' }}><View style={{ width: 110 }} />{cmp.map((c) => <View key={int(c, 'id')} style={{ width: 150, padding: 10, backgroundColor: '#EEF2FF' }}><Txt k="labelLarge" bold numberOfLines={2}>{text(c, 'title')}</Txt></View>)}</View>
                      {['Single', 'Double', 'Triple', 'Four', 'Dormitory'].filter((s) => cmp.some((c) => ((c as any).rent || {})[s])).map((s) => row(`${s} rent`, (c) => (((c as any).rent || {})[s] ? `${money(((c as any).rent || {})[s])}/month` : '—')))}
                      {row('Deposit', (c) => str(c, 'deposit') || '—')}
                      {row('Notice', (c) => (num(c, 'notice_days') !== null ? `${num(c, 'notice_days')} days` : '—'))}
                      {row('Food', (c) => str(c, 'food') || '—')}
                      {row('AC room', (c) => ((c as any).ac ? 'Yes' : '—'))}
                      {row('Bathroom', (c) => ((c as any).bathroom ? 'Attached' : '—'))}
                      {row('Gate closes', (c) => str(c, 'gate') || '—')}
                      {row('Rating', (c) => (int(c, 'reviews') ? `★ ${num(c, 'rating')} (${int(c, 'reviews')})` : 'No reviews yet'))}
                      {row('Beds free', (c) => (num(c, 'beds_free') === null ? '—' : num(c, 'beds_free') ? String(num(c, 'beds_free')) : 'Full now'))}
                    </View>
                  </ScrollView>
                ) : null}
              </>
            )}
        </View>
      </ScrollView>
    </View>
  );
}

/* ---------- report this listing ---------- */
const REASONS: [string, string][] = [['photos', 'Wrong photos'], ['price', 'Wrong price'], ['closed', 'PG is closed'], ['unsafe', 'Unsafe or misleading'], ['other', 'Something else']];
export function reportListing(id: number) {
  Alert.alert('Report this listing', 'What is wrong?', [
    ...REASONS.slice(0, 4).map(([k, lb]) => ({ text: lb, onPress: () => sendReport(id, k) })),
    { text: 'Cancel', style: 'cancel' as const },
  ]);
}
async function sendReport(id: number, reason: string) {
  try { const r = await Api.post(`pg/${id}/report`, { reason }); Alert.alert('Thanks', str(r, 'message') || 'Our team will check this PG.'); } catch (e) { Alert.alert('Report', errorText(e)); }
}
