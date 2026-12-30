/*
 * PG & Hostels for students: the home page row (PgHomeRow, under Featured stays), the search, one PG with "Book a free visit",
 * and My PG visits. Public data only: the full address arrives in My PG visits once the owner confirms the visit.
 * Nothing here takes money: rent and deposit are agreed with the owner after the visit.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Linking, Pressable, ScrollView, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Api, errorText } from '../core/api';
import { useLoader, useSession } from '../core/state';
import { J, bool, int, num, obj, objs, str, text } from '../core/json';
import { Brand } from '../theme';
import { Appear, EmptyBox, ErrorBox, HeadButton, Icon, Loading, Notice, Photo, Press, PrimaryButton, SectionTitle, TopBar, Txt, money, st } from '../ui/kit';
import { Field } from '../ui/inputs';
import { HeroGallery } from '../ui/detail';
import { Nav, intParam, useParams } from '../nav';
import { FoodAvailable, PgFoodSection } from './PgFood';
import { DOCK_SPACE } from '../ui/dock';
import { setMode } from '../core/mode';
import { current as currentLoc, lastFix, locMessage } from '../core/location';
import { LeadCta, PgAdSlider, SaveHeart, markSaved, reportListing } from './PgMarket';
import { Share } from 'react-native';

// PG & Hostels has its own indigo look so guests never mix it up with holiday stays (crimson)
const NAVY_GRAD = ['#1E1B4B', '#312E81', '#4F46E5'] as const;
const INDIGO = '#3730A3';
const FOR_COLOR: Record<string, string> = { girls: '#BE185D', boys: '#1D4ED8', coliving: '#0F766E' };
const SHARING: Record<string, string> = { single: 'Single room', double: 'Double sharing', triple: 'Triple sharing' };

function Tag({ label, color = Brand.Ink, bg = '#FFFFFF' }: { label: string; color?: string; bg?: string }) {
  return <View style={{ backgroundColor: bg, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}><Txt k="labelSmall" bold color={color}>{label}</Txt></View>;
}

function bedsText(n: number | null) {
  if (n === null) return null;
  return n === 0 ? 'Full now — enquire' : n === 1 ? '1 bed free' : `${n} beds free`;
}

/** One PG card (rows and the search). */
export function PgCard({ p, width, big }: { p: J; width?: number; big?: boolean }) {
  const spons = !!(p as any).sponsored;
  const beds = num(p, 'beds_free') ?? null;
  const rent = num(p, 'rent_from');
  const km = num(p, 'km');
  return (
    <Press card onPress={() => Nav.navigate(`pg/${int(p, 'id')}`)} accessibilityLabel={`${spons ? 'Sponsored: ' : ''}${text(p, 'title')}`}
      style={{ width, backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden', borderWidth: spons ? 2 : 1, borderColor: spons ? '#F5B700' : Brand.Line,
        ...(spons ? { shadowColor: '#B45309', shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 4 } : null) }}>
      <View style={{ height: big ? 170 : width ? 110 : 150 }}>
        {str(p, 'image') ? <Photo url={str(p, 'image')} corner={0} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
          : <LinearGradient colors={['#312E81', '#6366F1']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Icon name="bed" size={34} color="rgba(255,255,255,0.6)" /></LinearGradient>}
        <View style={[st.row, { position: 'absolute', left: 8, top: 8, gap: 5 }]}>
          {spons ? <Tag label="★ Sponsored" bg="#FFC21A" color="#3B2300" /> : null}
          <Tag label={str(p, 'kind_label') || `${text(p, 'for_label')} PG`} color={FOR_COLOR[text(p, 'for')] || Brand.Ink} />
        </View>
        {km !== null ? <View style={{ position: 'absolute', right: 8, bottom: 8, backgroundColor: 'rgba(11,28,48,0.78)', borderRadius: 999, paddingHorizontal: 7, paddingVertical: 3 }}><Txt k="labelSmall" bold color="#fff">{km < 1 ? `${Math.round(km * 1000)} m` : `${km} km`} away</Txt></View> : null}
        {int(p, 'photos_count') > 1 ? <View style={{ position: 'absolute', left: 8, bottom: 8, backgroundColor: 'rgba(15,23,42,0.72)', borderRadius: 999, paddingHorizontal: 7, paddingVertical: 3 }}><Txt k="labelSmall" bold color="#fff">{int(p, 'photos_count')} photos</Txt></View> : null}
        <View style={{ position: 'absolute', right: 8, top: 8 }}><SaveHeart id={int(p, 'id')} light /></View>
      </View>
      <View style={{ padding: 10, gap: 2 }}>
        <View style={[st.row, { gap: 5 }]}>
          <Txt k="titleSmall" bold numberOfLines={1} style={{ flexShrink: 1 }}>{text(p, 'title')}</Txt>
          {(p as any).verified ? <Tag label="Verified" bg={Brand.Mint} color={Brand.Forest} /> : null}
        </View>
        <View style={[st.row, { gap: 6 }]}>
          <TypePill type={str(p, 'pg_type') || 'pg'} />
          <Txt k="bodySmall" color={Brand.Muted} numberOfLines={1} style={{ flexShrink: 1 }}>{[str(p, 'area') || str(p, 'city'), num(p, 'rating') ? `★ ${num(p, 'rating')} (${int(p, 'reviews_count')})` : null].filter(Boolean).join(' · ')}</Txt>
        </View>
        {(p as any).food_menu ? <View style={{ marginTop: 3 }}><FoodAvailable small /></View> : null}
        {(((p as any).sharing_labels || []) as string[]).length ? (
          <View style={[st.row, { gap: 5, flexWrap: 'wrap', marginTop: 4 }]}>{(((p as any).sharing_labels || []) as string[]).map((x) => <View key={x} style={{ backgroundColor: '#EEF2FF', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}><Txt k="labelSmall" bold color={INDIGO}>{x}</Txt></View>)}</View>
        ) : null}
        <View style={[st.row, { justifyContent: 'space-between', marginTop: 4, flexWrap: 'wrap', gap: 4 }]}>
          {rent ? <Txt k="titleSmall" bold><Txt k="labelSmall" color={Brand.Muted}>From </Txt>{money(rent)}<Txt k="labelSmall" color={Brand.Muted}> /month{str(p, 'food_tag_label') ? ` · ${str(p, 'food_tag_label')}` : ''}</Txt></Txt> : <Txt k="labelSmall" color={Brand.Muted}>Rent on request</Txt>}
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
    <View style={{ paddingTop: 32 }}>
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

/** Search: the full marketplace search lives in PgMarket (filters, sorts, Sponsored block, load more). */
export { PgSearchScreen } from './PgMarket';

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

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAYNAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "Book a free visit" day picker: a month calendar; only the bookable days (tomorrow … 30 days) can be tapped. */
function VisitCalendar({ days, value, onChange }: { days: { iso: string }[]; value: string; onChange: (iso: string) => void }) {
  const ok = useMemo(() => new Set(days.map((d) => d.iso)), [days]);
  const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const first = parse(days[0].iso), last = parse(days[days.length - 1].iso);
  const [view, setView] = useState(() => { const v = parse(value); return new Date(v.getFullYear(), v.getMonth(), 1); });
  const canPrev = view > new Date(first.getFullYear(), first.getMonth(), 1);
  const canNext = view < new Date(last.getFullYear(), last.getMonth(), 1);
  const lead = (view.getDay() + 6) % 7;
  const count = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => new Date(view.getFullYear(), view.getMonth(), i + 1))];
  while (cells.length % 7) cells.push(null);
  const today = iso(new Date());
  const picked = parse(value);
  const nav = (on: boolean, dir: number, label: string) => (
    <Pressable disabled={!on} onPress={() => setView(new Date(view.getFullYear(), view.getMonth() + dir, 1))} accessibilityRole="button" accessibilityLabel={label} hitSlop={8}
      style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF2FF', opacity: on ? 1 : 0.3 }}>
      <Icon name={dir < 0 ? 'chevron-left' : 'chevron-right'} size={22} color={INDIGO} />
    </Pressable>
  );
  return (
    <View style={{ borderRadius: 18, borderWidth: 1, borderColor: '#E0E7FF', backgroundColor: '#fff', padding: 12 }}>
      <Txt k="labelMedium" bold color={Brand.Muted} style={{ marginBottom: 8 }}>Pick a day</Txt>
      <View style={[st.row, { justifyContent: 'space-between', marginBottom: 6 }]}>
        {nav(canPrev, -1, 'Previous month')}
        <Txt k="titleMedium" bold color="#1E1B4B" accessibilityLiveRegion="polite">{MONTHS[view.getMonth()]} {view.getFullYear()}</Txt>
        {nav(canNext, 1, 'Next month')}
      </View>
      <View style={st.row}>
        {WEEK.map((w) => <Txt key={w} k="labelSmall" bold color="#94A3B8" style={{ flex: 1, textAlign: 'center', paddingVertical: 2 }}>{w}</Txt>)}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, r) => (
        <View key={r} style={st.row}>
          {cells.slice(r * 7, r * 7 + 7).map((d, i) => {
            if (!d) return <View key={i} style={{ flex: 1, aspectRatio: 1 }} />;
            const v = iso(d), can = ok.has(v), on = v === value;
            return (
              <View key={i} style={{ flex: 1, aspectRatio: 1, padding: 2 }}>
                <Pressable disabled={!can} onPress={() => onChange(v)} accessibilityRole="button" accessibilityState={{ selected: on, disabled: !can }}
                  accessibilityLabel={`${DAYNAMES[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}${v === today ? ', today' : ''}`}
                  style={{ flex: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                  {on ? <LinearGradient colors={['#4338CA', '#6366F1']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} /> : null}
                  <Txt k="titleSmall" bold color={on ? '#fff' : can ? '#1E1B4B' : '#CBD5E1'} style={!can ? { textDecorationLine: 'line-through' } : undefined}>{d.getDate()}</Txt>
                  {v === today ? <View style={{ position: 'absolute', bottom: 5, width: 4, height: 4, borderRadius: 2, backgroundColor: on ? '#fff' : INDIGO }} /> : null}
                </Pressable>
              </View>
            );
          })}
        </View>
      ))}
      <Txt k="labelMedium" bold color="#3730A3" style={{ marginTop: 6 }}>Your visit: {DAYNAMES[picked.getDay()]}, {picked.getDate()} {MONTHS[picked.getMonth()]}</Txt>
    </View>
  );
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

/** "🏢 Hostel" / "🏠 PG": what kind of place this is (the owner's choice on the Add form). */
function TypePill({ type, big }: { type: string; big?: boolean }) {
  const hostel = type === 'hostel';
  const label = hostel ? 'Hostel' : type === 'coliving' ? 'Co-living' : 'PG';
  const [bg, fg] = big ? (hostel ? ['#B45309', '#fff'] : ['#3730A3', '#fff']) : (hostel ? ['#FEF3C7', '#92400E'] : ['#EEF2FF', '#3730A3']);
  return (
    <View accessible accessibilityLabel={label} style={[st.row, { gap: 4, backgroundColor: bg, borderRadius: 999, paddingHorizontal: big ? 11 : 7, paddingVertical: big ? 4 : 1 }]}>
      <Icon name={hostel ? 'apartment' : 'home'} size={big ? 15 : 12} color={fg} />
      <Txt k={big ? 'labelMedium' : 'labelSmall'} bold color={fg}>{label}</Txt>
    </View>
  );
}

/* ---------- Weekly menu from TripArro Co host: day chips, today first ---------- */
function WeeklyMenu({ menu }: { menu: J[] }) {
  const [at, setAt] = useState(0);
  const d = menu[Math.min(at, menu.length - 1)];
  const meals: [string, string, string][] = [['breakfast', 'Breakfast', 'free-breakfast'], ['lunch', 'Lunch', 'lunch-dining'], ['dinner', 'Dinner', 'dinner-dining']];
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingBottom: 4 }}>
        {menu.map((m, i) => {
          const on = i === at;
          return (
            <Pressable key={int(m, 'day')} onPress={() => setAt(i)} accessibilityRole="tab" accessibilityState={{ selected: on }}
              style={{ height: 36, paddingHorizontal: 14, borderRadius: 999, justifyContent: 'center', backgroundColor: on ? INDIGO : '#fff', borderWidth: 1.5, borderColor: on ? INDIGO : '#E2E8F0' }}>
              <Txt k="labelMedium" bold color={on ? '#fff' : '#334155'}>{(m as any).today ? 'Today' : text(m, 'name').slice(0, 3)}</Txt>
            </Pressable>
          );
        })}
      </ScrollView>
      <Txt k="titleSmall" bold style={{ marginTop: 10, marginBottom: 8 }}>{text(d, 'name')}</Txt>
      <View style={{ gap: 8 }}>
        {meals.filter(([k]) => str(d, k)).map(([k, lb, ic]) => (
          <View key={k} style={[st.row, { gap: 10, padding: 10, borderRadius: 12, backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A' }]}>
            <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: '#FEF3C7', alignItems: 'center', justifyContent: 'center' }}><Icon name={ic} size={17} color="#B45309" /></View>
            <View style={{ flex: 1 }}><Txt k="labelSmall" bold color="#92400E">{lb}</Txt><Txt k="labelLarge" bold>{text(d, k)}</Txt></View>
          </View>
        ))}
      </View>
    </View>
  );
}

/* ---------- "What's included": an icon for each thing the owner listed (matched by words; unknown ones get a tick) ---------- */
type AmenityKind = 'room' | 'building' | 'safety' | 'service' | 'other';
const AMENITY_ICONS: [RegExp, string, AmenityKind][] = [
  [/wi-?fi|internet|broadband/i, 'wifi', 'service'],
  [/hot water|geyser|heater/i, 'local-fire-department', 'service'],
  [/wash|laundry/i, 'local-laundry-service', 'service'],
  [/\bro\b|drinking|purif/i, 'water-drop', 'service'],
  [/clean|housekeep|sweep/i, 'cleaning-services', 'service'],
  [/meal|food|mess|dining|breakfast|dinner/i, 'restaurant', 'service'],
  [/cctv|camera/i, 'videocam', 'safety'],
  [/biometric|finger/i, 'fingerprint', 'safety'],
  [/fire/i, 'fire-extinguisher', 'safety'],
  [/first aid|medical|doctor/i, 'medical-services', 'safety'],
  [/warden|security|guard/i, 'security', 'safety'],
  [/\bac\b|air ?con/i, 'ac-unit', 'room'],
  [/attached|bath|toilet|washroom/i, 'bathtub', 'room'],
  [/study table|desk|table/i, 'desk', 'room'],
  [/wardrobe|cupboard|almirah|locker/i, 'checkroom', 'room'],
  [/\bbed\b|cot|mattress/i, 'bed', 'room'],
  [/\btv\b|television/i, 'tv', 'room'],
  [/fridge|refrigerator|kitchen/i, 'kitchen', 'room'],
  [/balcony/i, 'balcony', 'room'],
  [/\bfan\b/i, 'air', 'room'],
  [/lift|elevator/i, 'elevator', 'building'],
  [/parking/i, 'local-parking', 'building'],
  [/power|backup|inverter|generator/i, 'bolt', 'building'],
  [/gym|fitness/i, 'fitness-center', 'building'],
  [/study room|library|reading/i, 'menu-book', 'building'],
  [/common|lounge|hall/i, 'weekend', 'building'],
  [/terrace|garden|lawn/i, 'park', 'building'],
];
const AMENITY_TINT: Record<AmenityKind, [string, string]> = {
  room: ['#EEF0FF', '#3730A3'], building: ['#FFF4D6', '#B45309'], safety: ['#DCFCE7', '#047857'], service: ['#E0F2FE', '#0369A1'], other: ['#F1F5F9', '#475569'],
};
function amenityIcon(a: string): [string, AmenityKind] {
  for (const [re, icon, kind] of AMENITY_ICONS) if (re.test(a)) return [icon, kind];
  return ['check-circle', 'other'];
}
function AmenityGrid({ items }: { items: string[] }) {
  return (
    <View style={[st.row, { flexWrap: 'wrap', gap: 8 }]}>
      {items.map((a) => {
        const [icon, kind] = amenityIcon(a);
        const [bg, fg] = AMENITY_TINT[kind];
        return (
          <View key={a} style={[st.row, { gap: 10, width: '48.5%', paddingVertical: 9, paddingHorizontal: 10, borderRadius: 14, backgroundColor: '#F8F9FC', borderWidth: 1, borderColor: '#EEF0F6' }]}>
            <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={18} color={fg} /></View>
            <Txt k="labelMedium" bold style={{ flex: 1 }} numberOfLines={2}>{a}</Txt>
          </View>
        );
      })}
    </View>
  );
}

/** One PG: photos, rents, food, rules, what's included, colleges nearby, and "Book a free visit". */
export function PgScreen() {
  const id = intParam(useParams().id);
  const session = useSession();
  const l = useLoader(() => Api.get(`pg/${id}`), [id, session?.user?.id]);
  const p = l.data;
  const days = useMemo(() => nextDays(30), []);
  const [day, setDay] = useState(days[0].iso);
  const [slot, setSlot] = useState('morning');
  const [sharing, setSharing] = useState('');
  const [roomId, setRoomId] = useState(0);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [visitY, setVisitY] = useState(0);
  useEffect(() => { if (l.data && typeof (l.data as any).saved === 'boolean') markSaved(id, (l.data as any).saved); }, [l.data, id]);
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
      const r = await Api.post(`pg/${id}/visit`, { visit_date: day, visit_slot: slot, sharing, room_id: roomId || null, name: name || str(me, 'name') || '', phone: phone || str(me, 'phone') || '', note });
      setDone(str(r, 'message') || 'Visit requested.');
    } catch (e) { setErr(errorText(e)); } finally { setSending(false); }
  };
  const box = { backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: Brand.Line, padding: 16, marginBottom: 12 } as const;

  return (
    <View style={{ flex: 1, backgroundColor: '#F6F8FB' }}>
      <ScrollView ref={scrollRef} contentContainerStyle={{ paddingBottom: DOCK_SPACE + 60 }} keyboardShouldPersistTaps="handled">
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
            <TypePill type={str(p, 'pg_type') || 'pg'} big />
            <Tag label={`🎓 Student ${str(p, 'pg_type') === 'hostel' ? 'hostel' : 'PG'} · monthly rent`} bg="#C7D2FE" color="#1E1B4B" />
            <Tag label={text(p, 'for') === 'coliving' ? 'Co-living' : `${text(p, 'for_label')} only`} color={FOR_COLOR[text(p, 'for')]} bg="#fff" />
            {(p as any).verified ? <Tag label="Verified owner" bg={Brand.Mint} color={Brand.Forest} /> : null}
            {(p as any).sponsored ? <Tag label="Sponsored" bg="#F5B700" color="#1F1400" /> : null}
          </View>
          <Txt k="headlineSmall" bold style={{ marginTop: 8 }}>{text(p, 'title')}</Txt>
          <Txt k="bodyMedium" color={Brand.Muted} style={{ marginTop: 2, marginBottom: 10 }}>{[str(p, 'area'), str(p, 'city')].filter(Boolean).join(', ')}</Txt>
          {(() => {   // beds at a glance: total and free now
            const b = obj(p, 'beds'); if (!b) return null;
            const total = num(b, 'total'); const free = num(b, 'free') ?? 0; const full = free === 0;
            const pct = total ? Math.round(((total - free) / total) * 100) : 0;
            return (
              <View accessibilityLabel={`${total ? total + ' beds in total, ' : ''}${free} free now`}
                style={{ borderRadius: 18, padding: 14, marginBottom: 14, backgroundColor: full ? '#FEF2F2' : '#ECFDF5', borderWidth: 1, borderColor: full ? '#FECACA' : '#A7F3D0' }}>
                <View style={[st.row, { gap: 22 }]}>
                  {total ? <View><Txt style={{ fontSize: 30, lineHeight: 34 }} bold color="#0F172A">{total}</Txt><Txt k="labelMedium" color="#475569">beds in total</Txt></View> : null}
                  <View><Txt style={{ fontSize: 30, lineHeight: 34 }} bold color={full ? '#B42318' : '#047857'}>{free}</Txt><Txt k="labelMedium" color="#475569">{free === 1 ? 'bed free now' : 'beds free now'}</Txt></View>
                </View>
                {total ? (
                  <>
                    <View style={{ height: 8, borderRadius: 99, backgroundColor: full ? '#FCA5A5' : '#34D399', overflow: 'hidden', marginTop: 10 }}><View style={{ width: `${pct}%`, height: '100%', backgroundColor: '#94A3B8', borderRadius: 99 }} /></View>
                    <Txt k="bodySmall" color="#475569" style={{ marginTop: 6 }}>{full ? 'Full right now — you can still visit and ask about the next free bed.' : `${num(b, 'taken') ?? total - free} taken · ${free} free`}</Txt>
                  </>
                ) : null}
              </View>
            );
          })()}
          <View style={[st.row, { gap: 8, marginBottom: 14, flexWrap: 'wrap' }]}>
            <SaveHeart id={id} />
            <Pressable onPress={() => Share.share({ message: `${text(p, 'title')} — ${str(p, 'url') || ''}` })} accessibilityRole="button" style={[st.row, { gap: 6, paddingHorizontal: 12, height: 36, borderRadius: 18, backgroundColor: '#F1F4F8' }]}><Icon name="share" size={18} color="#1E1B4B" /><Txt k="labelMedium" bold>Share</Txt></Pressable>
            {num(obj(p, 'reviews'), 'count') ? <View style={[st.row, { gap: 4, paddingHorizontal: 12, height: 36, borderRadius: 18, backgroundColor: '#FEF3C7' }]}><Txt k="labelMedium" bold color="#B45309">★ {num(obj(p, 'reviews'), 'avg')} ({num(obj(p, 'reviews'), 'count')})</Txt></View> : null}
          </View>

          <View style={box}>
            <Txt k="titleMedium" bold style={{ marginBottom: 10 }}>Rooms and beds</Txt>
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
              <View style={{ gap: 12, marginTop: 14 }}>
                {(() => {
                  // beds across the rooms the owner gave numbers for
                  let tot = 0; let fr = 0;
                  objs(p, 'rooms').forEach((rm) => { const t = num(rm, 'beds_total') || 0; if (t) { tot += t; fr += Math.min(t, num(rm, 'beds_free') || 0); } });
                  if (!tot) return null;
                  return (
                    <View style={{ gap: 8 }}>
                      <View style={[st.row, { gap: 8, flexWrap: 'wrap' }]}>
                        <View style={[st.row, { gap: 5, backgroundColor: '#DCFCE7', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 }]}><Icon name="bed" size={15} color="#166534" /><Txt k="labelMedium" bold color="#166534">{fr} bed{fr === 1 ? '' : 's'} free to stay</Txt></View>
                        <View style={{ backgroundColor: '#F1F5F9', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 }}><Txt k="labelMedium" bold color="#475569">{tot - fr} taken</Txt></View>
                      </View>
                      <View style={{ height: 8, borderRadius: 4, backgroundColor: '#BBF7D0', overflow: 'hidden' }}><View style={{ width: `${Math.round(((tot - fr) / tot) * 100)}%`, height: 8, backgroundColor: '#94A3B8', borderRadius: 4 }} /></View>
                    </View>
                  );
                })()}
                {objs(p, 'rooms').map((rm) => {
                  const bt = num(rm, 'beds_total') || 0;
                  let free = num(rm, 'beds_free'); if (free !== null && bt) free = Math.min(free, bt);
                  const state = free === null ? '' : free === 0 ? 'full' : free === 1 && bt !== 1 ? 'last' : 'free';
                  const soon0 = ((rm as any).free_soon || [])[0];
                  const tone = { full: ['#EF4444', '#FEE2E2', '#B42318', soon0 ? `Free from ${soon0.label}` : 'Full now'], last: ['#F59E0B', '#FEF3C7', '#92400E', 'Last bed'], free: ['#22C55E', '#DCFCE7', '#166534', 'Available'], '': ['#C7D2FE', '#EEF2FF', INDIGO, ''] }[state];
                  const noFood = text(rm, 'food') === 'without';
                  const picked = roomId === int(rm, 'id');
                  return (
                    <View key={int(rm, 'id')} style={{ borderRadius: 18, borderWidth: picked ? 2 : 1, borderColor: picked ? INDIGO : '#E6E8F2', padding: 14, paddingTop: 16, backgroundColor: '#fff', overflow: 'hidden', shadowColor: '#312E81', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 2 }}>
                      <View style={{ position: 'absolute', left: 14, right: 14, top: 0, height: 3, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, backgroundColor: tone[0] }} />
                      <View style={[st.row, { gap: 8, alignItems: 'flex-start' }]}>
                        <View style={{ flex: 1 }}>
                          <Txt k="titleSmall" bold>{text(rm, 'name')}</Txt>
                          <Txt k="labelSmall" color={Brand.Muted}>{text(rm, 'sharing_label')} · <Txt k="labelSmall" bold color={noFood ? '#64748B' : '#15803D'}>{text(rm, 'food_label')}</Txt></Txt>
                        </View>
                        {tone[3] ? <View style={{ backgroundColor: tone[1], borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 }}><Txt k="labelSmall" bold color={tone[2]}>{tone[3]}</Txt></View> : null}
                      </View>
                      {bt > 12 ? (
                        // big rooms and dorms: a meter instead of one icon per bed
                        <View style={{ marginTop: 12, padding: 12, borderRadius: 14, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#EEF0F6' }} accessible accessibilityLabel={`${free ?? 0} of ${bt} beds free`}>
                          <View style={[st.row, { justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 6 }]}>
                            <Txt k="labelMedium" bold color={free ? '#15803D' : '#B42318'}><Txt k="titleLarge" bold color={free ? '#15803D' : '#B42318'}>{free ?? 0}</Txt> beds free to stay</Txt>
                            <Txt k="labelMedium" color={Brand.Muted}>{bt - (free ?? 0)} of {bt} taken</Txt>
                          </View>
                          <View style={{ height: 10, borderRadius: 5, backgroundColor: '#BBF7D0', overflow: 'hidden', marginTop: 8 }}><View style={{ width: `${Math.round(((bt - (free ?? 0)) / bt) * 100)}%`, height: 10, backgroundColor: '#94A3B8', borderRadius: 5 }} /></View>
                          <Txt k="labelSmall" color={Brand.Muted} style={{ marginTop: 6 }}>{Math.round(((free ?? 0) / bt) * 100)}% of beds free</Txt>
                        </View>
                      ) : bt ? (
                        <>
                          <View style={[st.row, { gap: 6, marginTop: 12, flexWrap: 'wrap' }]} accessible accessibilityLabel={`${free ?? 0} of ${bt} beds free`}>
                            {Array.from({ length: bt }).map((_, i) => {
                              const taken = i < bt - (free ?? 0);
                              return <View key={i} style={{ width: 34, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: taken ? '#F1F5F9' : '#F0FDF4', borderWidth: 1.5, borderColor: taken ? '#E2E8F0' : '#86EFAC' }}><Icon name="bed" size={17} color={taken ? '#94A3B8' : '#16A34A'} /></View>;
                            })}
                          </View>
                          <View style={[st.row, { justifyContent: 'space-between', marginTop: 8 }]}>
                            <Txt k="labelMedium" bold color={free ? '#15803D' : '#B42318'}>{free ?? 0} free to stay</Txt>
                            <Txt k="labelMedium" color={Brand.Muted}>{bt - (free ?? 0)} of {bt} taken</Txt>
                          </View>
                        </>
                      ) : free !== null ? <Txt k="labelMedium" bold color={free ? '#15803D' : '#B42318'} style={{ marginTop: 10 }}>{free ? `${free} bed${free === 1 ? '' : 's'} free to stay` : 'Full now'}</Txt> : null}
                      {str(rm, 'free_soon_text') ? (
                        <View style={[st.row, { gap: 6, marginTop: 8, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: '#EFF6FF' }]}><Icon name="event" size={15} color="#1D4ED8" /><Txt k="labelMedium" bold color="#1D4ED8" style={{ flex: 1 }}>{str(rm, 'free_soon_text')}</Txt></View>
                      ) : null}
                      <View style={[st.row, { gap: 6, marginTop: 10, flexWrap: 'wrap', alignItems: 'baseline' }]}>
                        <Txt k="titleLarge" bold color={INDIGO}>{money(num(rm, 'rent') || 0)}</Txt>
                        <Txt k="labelSmall" color={Brand.Muted}>{text(rm, 'sharing') === 'single' ? '/ month' : 'a bed / month'}</Txt>
                        {num(rm, 'rent_daily') ? <View style={{ backgroundColor: '#FEF3C7', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}><Txt k="labelSmall" bold color="#B45309">{money(num(rm, 'rent_daily') as number)} a day</Txt></View> : null}
                      </View>
                      {(((rm as any).facilities || []) as string[]).length ? (
                        <View style={[st.row, { flexWrap: 'wrap', gap: 6, marginTop: 8 }]}>
                          {(((rm as any).facilities || []) as string[]).map((f) => <View key={f} style={{ backgroundColor: '#F1F5F9', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 }}><Txt k="labelSmall" bold color="#334155">{f}</Txt></View>)}
                        </View>
                      ) : null}
                      <Pressable onPress={() => { setRoomId(int(rm, 'id')); scrollRef.current?.scrollTo({ y: Math.max(0, visitY - 20), animated: true }); }} accessibilityRole="button"
                        style={({ pressed }) => ({ marginTop: 12, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: picked ? INDIGO : state === 'full' ? '#F8FAFC' : '#EEF0FF', transform: [{ scale: pressed ? 0.98 : 1 }] })}>
                        <Txt k="labelLarge" bold color={picked ? '#fff' : state === 'full' ? '#475569' : INDIGO}>{picked ? '✓ Picked for your visit' : state === 'full' ? 'Ask about this room' : 'Book a free visit'}</Txt>
                      </Pressable>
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
            {bedsText(num(p, 'beds_free') ?? null) && !objs(p, 'rooms').some((rm) => num(rm, 'beds_total')) ? <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 8 }}>{bedsText(num(p, 'beds_free') ?? null)}</Txt> : null}
          </View>
          {objs(p, 'ads').length ? <View style={{ marginHorizontal: -14 }}><PgAdSlider ads={objs(p, 'ads')} inset={14} /></View> : null}
          {str(p, 'description') ? <View style={box}><Txt k="titleMedium" bold style={{ marginBottom: 6 }}>About this PG</Txt><Txt>{str(p, 'description')}</Txt></View> : null}
          {(p as any).food_available ? <PgFoodSection pgId={id} /> : null}
          {str(p, 'food_label') || str(p, 'meals') ? <View style={box}><Txt k="titleMedium" bold style={{ marginBottom: 6 }}>Food</Txt><Txt>{[str(p, 'food_label'), str(p, 'meals')].filter(Boolean).join('. ')}</Txt></View> : null}
          {objs(obj(p, 'cohost'), 'menu').length ? (
            <View style={box}>
              <Txt k="titleMedium" bold>Weekly menu</Txt>
              <Txt k="labelSmall" color={Brand.Muted} style={{ marginBottom: 10 }}>As set by the PG. It can change.</Txt>
              <WeeklyMenu menu={objs(obj(p, 'cohost'), 'menu')} />
            </View>
          ) : null}
          {objs(obj(p, 'cohost'), 'charges').length ? (
            <View style={box}>
              <Txt k="titleMedium" bold style={{ marginBottom: 8 }}>Other charges</Txt>
              <View style={{ gap: 8 }}>
                {objs(obj(p, 'cohost'), 'charges').map((c) => (
                  <View key={text(c, 'label')} style={[st.row, { justifyContent: 'space-between', gap: 10, padding: 10, borderRadius: 12, backgroundColor: '#F8F9FC', borderWidth: 1, borderColor: '#EEF0F6' }]}>
                    <Txt k="labelMedium" bold color={Brand.Muted}>{text(c, 'label')}</Txt>
                    <Txt k="labelMedium" bold style={{ flex: 1, textAlign: 'right' }}>{text(c, 'text')}</Txt>
                  </View>
                ))}
              </View>
            </View>
          ) : null}
          {list('rules').length || str(p, 'gate_closes') ? (
            <View style={box}><Txt k="titleMedium" bold style={{ marginBottom: 6 }}>House rules</Txt>
              {str(p, 'gate_closes') ? <Txt>• Gate closes: {str(p, 'gate_closes')}</Txt> : null}
              {list('rules').map((r) => <Txt key={r}>• {r}</Txt>)}
            </View>
          ) : null}
          {list('amenities').length ? (
            <View style={box}>
              <View style={[st.row, { gap: 8, marginBottom: 12 }]}>
                <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: '#EEF0FF', alignItems: 'center', justifyContent: 'center' }}><Icon name="verified" size={17} color={INDIGO} /></View>
                <View style={{ flex: 1 }}><Txt k="titleMedium" bold>What's included</Txt><Txt k="labelSmall" color={Brand.Muted}>As listed by the PG owner</Txt></View>
              </View>
              <AmenityGrid items={list('amenities')} />
            </View>
          ) : null}
          {objs(p, 'colleges').length ? (
            <View style={box}>
              <Txt k="titleMedium" bold>Colleges nearby</Txt>
              <Txt k="bodySmall" color={Brand.Muted} style={{ marginBottom: 10 }}>{objs(p, 'colleges').some((c) => str(c, 'km_kind') === 'road') ? 'Distance by road from this PG, as Google Maps shows it' : 'Straight-line distance from this PG. The road may be a little longer.'}</Txt>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                {objs(p, 'colleges').map((c) => {
                  const km = num(c, 'km');
                  const dist = km === null ? null : km < 1 ? `${Math.round(km * 100) * 10} m` : `${km} km`;
                  const road = str(c, 'km_kind') === 'road';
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
                        <Txt k="labelSmall" color={Brand.Muted} numberOfLines={1}>{dist ? (road ? `${dist} by road` : `${dist} away`) : `In ${str(c, 'area') || 'this city'}`}</Txt>
                      </View>
                    </Press>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}
          <PgReviews id={id} p={p} onSaved={l.reload} />
          {obj(p, 'private') ? (
            <View style={[box, { borderColor: '#16A34A', borderWidth: 1.5 }]}>
              <Txt k="titleMedium" bold style={{ marginBottom: 6 }}>Address (your visit is confirmed)</Txt>
              <Txt>{str(obj(p, 'private'), 'address')}</Txt>
              <View style={[st.row, { gap: 8, marginTop: 10, flexWrap: 'wrap' }]}>
                {str(obj(p, 'private'), 'directions') ? <PrimaryButton text="Directions" icon="directions" onPress={() => Linking.openURL(str(obj(p, 'private'), 'directions') as string)} /> : null}
                {str(obj(p, 'private'), 'phone') ? <PrimaryButton text="Call the owner" icon="call" onPress={() => Linking.openURL(`tel:${str(obj(p, 'private'), 'phone')}`)} /> : null}
              </View>
            </View>
          ) : <Notice text="🔒 The full address and directions appear after the owner confirms your visit." style={{ marginBottom: 12 }} />}

          <View onLayout={(e) => setVisitY(e.nativeEvent.layout.y)} style={[box, { borderColor: INDIGO, borderWidth: 1.5 }]}>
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
                <VisitCalendar days={days} value={day} onChange={setDay} />
                <Txt k="labelMedium" bold color={Brand.Muted}>Time</Txt>
                <View style={[st.row, { gap: 8 }]} accessibilityRole="radiogroup">
                  {Object.keys(slots).map((k) => {
                    const on = slot === k;
                    const [name, hours] = String(slots[k]).split(' (');
                    return (
                      <Pressable key={k} onPress={() => setSlot(k)} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={String(slots[k])}
                        style={{ flex: 1, alignItems: 'center', gap: 2, paddingVertical: 10, paddingHorizontal: 4, borderRadius: 14, borderWidth: 1.5, borderColor: on ? INDIGO : '#E2E8F0', backgroundColor: on ? '#EEF2FF' : '#fff' }}>
                        <Icon name={k === 'morning' ? 'wb-twilight' : k === 'afternoon' ? 'wb-sunny' : 'nights-stay'} size={20} color={on ? INDIGO : Brand.Muted} />
                        <Txt k="labelLarge" bold color={on ? '#1E1B4B' : Brand.Ink}>{name}</Txt>
                        {hours ? <Txt k="labelSmall" color={Brand.Muted}>{hours.replace(')', '')}</Txt> : null}
                      </Pressable>
                    );
                  })}
                </View>
                {objs(p, 'rooms').length ? (
                  <>
                    <Txt k="labelMedium" bold color={Brand.Muted}>Room type</Txt>
                    <View style={[st.row, { gap: 6, flexWrap: 'wrap' }]}>
                      {[{ id: 0, name: 'Not sure' } as J, ...objs(p, 'rooms')].map((rm) => (
                        <Pressable key={int(rm, 'id')} onPress={() => setRoomId(int(rm, 'id'))} accessibilityRole="button" accessibilityState={{ selected: roomId === int(rm, 'id') }}
                          style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: roomId === int(rm, 'id') ? '#0B1C30' : '#F1F4F8' }}>
                          <Txt k="labelMedium" bold color={roomId === int(rm, 'id') ? '#fff' : Brand.Ink}>{text(rm, 'name')}</Txt>
                        </Pressable>
                      ))}
                    </View>
                  </>
                ) : Object.keys(SHARING).filter((k) => rents[k]).length > 1 ? (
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
          <LeadCta city={str(p, 'city') || ''} area={str(p, 'area') || ''} pgId={id} forWho={str(p, 'for') || ''} source="pg_page" />
          <Pressable onPress={() => reportListing(id)} accessibilityRole="button" style={{ alignSelf: 'center', marginTop: 16, padding: 8 }}><Txt k="labelMedium" color={Brand.Muted} style={{ textDecorationLine: 'underline' }}>Report this listing</Txt></Pressable>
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
/** "Run your PG on TripArro Co host": asks a PG owner without Co host (or on its free trial) to subscribe — as on the website. */
function CohostSubscribeCard({ c }: { c: J }) {
  const shots = objs(c, 'shots'); const benefits = objs(c, 'benefits');
  const open = (path: string) => Nav.openSite(path, 'PG plan');
  return (
    <LinearGradient colors={['#1E1B4B', '#312E81', '#4338CA']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 22, padding: 18, gap: 12, overflow: 'hidden' }}>
      {str(c, 'tag') ? <View style={{ alignSelf: 'flex-start', backgroundColor: '#FFC21A', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}><Txt k="labelSmall" bold color="#1A1300">{text(c, 'tag')}</Txt></View> : null}
      <View>
        <Txt k="titleLarge" bold color="#fff" accessibilityRole="header">{text(c, 'title')}</Txt>
        <Txt k="bodyMedium" color="#C7D2FE" style={{ marginTop: 6 }}>{text(c, 'text')}</Txt>
      </View>
      {shots.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -18 }} contentContainerStyle={{ paddingHorizontal: 18, gap: 10 }}>
          {shots.map((x, i) => (
            <Press key={i} onPress={() => open(str(c, 'more_path') || '/host/pg-plan#cohost')} accessibilityRole="imagebutton" accessibilityLabel={text(x, 'caption')}
              style={{ width: 230, borderRadius: 14, overflow: 'hidden', borderWidth: 2, borderColor: 'rgba(255,255,255,0.85)', backgroundColor: '#fff' }}>
              <Photo url={str(x, 'img')} corner={0} style={{ width: 226, height: 140 }} />
              <View style={{ backgroundColor: '#fff', paddingHorizontal: 8, paddingVertical: 6 }}><Txt k="labelSmall" color={Brand.InkSoft} numberOfLines={2}>{text(x, 'caption')}</Txt></View>
            </Press>
          ))}
        </ScrollView>
      ) : null}
      <View style={{ gap: 10 }}>
        {benefits.map((b, i) => (
          <View key={i} style={[st.row, { gap: 10, alignItems: 'flex-start' }]}>
            <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}><Txt style={{ fontSize: 16 }}>{text(b, 'icon')}</Txt></View>
            <View style={{ flex: 1 }}>
              <Txt k="titleSmall" bold color="#fff">{text(b, 'title')}</Txt>
              <Txt k="bodySmall" color="#C7D2FE">{text(b, 'text')}</Txt>
            </View>
          </View>
        ))}
      </View>
      <Pressable onPress={() => open(str(c, 'path') || '/host/pg-plan#plans')} accessibilityRole="button"
        style={({ pressed }) => ({ height: 50, borderRadius: 999, backgroundColor: pressed ? '#FFD84D' : '#FFC21A', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6, marginTop: 2 })}>
        <Icon name="workspace-premium" size={19} color="#1A1300" /><Txt k="labelLarge" bold color="#1A1300">{text(c, 'button') || 'Subscribe to Co host'}</Txt>
      </Pressable>
      {str(c, 'price') ? <Txt k="bodySmall" color="#C7D2FE" style={{ textAlign: 'center' }}>{text(c, 'price')}</Txt> : null}
      <Press onPress={() => open(str(c, 'more_path') || '/host/pg-plan#cohost')} accessibilityRole="link" style={{ alignSelf: 'center', paddingVertical: 6 }}>
        <Txt k="labelLarge" bold color="#fff" style={{ textDecorationLine: 'underline' }}>See everything Co host does</Txt>
      </Press>
    </LinearGradient>
  );
}

export function MyPgsScreen() {
  const l = useLoader(() => Api.get('hostapp/pgs'), []);
  const [data, setData] = useState<J | null>(null);
  const first = useRef(true);
  useFocusEffect(useCallback(() => { if (first.current) { first.current = false; return; } setData(null); l.reload(); }, [l.reload]));   // back from Add / Edit PG: fresh list
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const d = data || l.data;
  const pgs = objs(d, 'pgs'); const visits = objs(d, 'visits');
  const cohost = obj(d, 'cohost');   // owner on a PG plan: day-to-day work is in TripArro Co host
  const coOnly = !!cohost && !!(cohost as any).only;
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
        {obj(d, 'subscribe') ? <CohostSubscribeCard c={obj(d, 'subscribe') as J} /> : null}
        {!coOnly && pgs.length ? (
          <Press onPress={() => Nav.navigate('pgownerregister')} accessibilityRole="button" style={[st.row, { gap: 12, backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: Brand.Line, padding: 14 }]}>
            <View style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' }}><Icon name="assignment" size={22} color={INDIGO} /></View>
            <View style={{ flex: 1 }}><Txt k="titleSmall" bold>Students register</Txt><Txt k="bodySmall" color={Brand.Muted}>Leave requests and who is out right now</Txt></View>
            <Icon name="chevron-right" size={22} color={Brand.Muted} />
          </Press>
        ) : null}
        {coOnly ? (
          <LinearGradient colors={['#1E1B4B', '#4338CA']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 20, padding: 16, gap: 10 }}>
            <View style={[st.row, { gap: 12, alignItems: 'flex-start' }]}>
              <View style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: '#FFC21A', alignItems: 'center', justifyContent: 'center' }}><Icon name="star" size={22} color="#1A1300" /></View>
              <View style={{ flex: 1 }}>
                <Txt k="titleSmall" bold color="#fff">{text(cohost, 'title')}</Txt>
                <Txt k="bodySmall" color="#E0E7FF" style={{ marginTop: 3 }}>{text(cohost, 'text')}</Txt>
              </View>
            </View>
            <Pressable onPress={() => Linking.openURL(str(cohost, 'url') || 'https://manage.triparro.com/pg')} accessibilityRole="link"
              style={({ pressed }) => ({ height: 46, borderRadius: 14, backgroundColor: pressed ? '#FFD84D' : '#FFC21A', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 })}>
              <Txt k="labelLarge" bold color="#1A1300">{text(cohost, 'button') || 'Open TripArro Co host'}</Txt><Icon name="open-in-new" size={17} color="#1A1300" />
            </Pressable>
          </LinearGradient>
        ) : null}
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
                      <Txt k="bodySmall" color={Brand.Muted} numberOfLines={1}>{str(p, 'kind_label') || `${text(p, 'for_label')} PG`} · {[str(p, 'area'), str(p, 'city')].filter(Boolean).join(', ')}</Txt>
                      <View style={[st.row, { gap: 6, marginTop: 4, flexWrap: 'wrap' }]}>
                        {!approved ? <Tag label="Waiting for approval" bg="#FEF3C7" color="#92400E" /> : <Tag label={active ? 'Listed' : 'Hidden'} bg={active ? '#DCFCE7' : '#F1F4F8'} color={active ? '#166534' : Brand.Muted} />}
                        {int(p, 'waiting') ? <Tag label={`${int(p, 'waiting')} visit ${int(p, 'waiting') === 1 ? 'request' : 'requests'}`} bg="#EEF2FF" color={INDIGO} /> : null}
                      </View>
                    </View>
                  </View>
                  <View style={[st.row, { justifyContent: 'space-between', alignItems: 'center' }]}>
                    <Txt k="labelLarge" bold>Beds free</Txt>
                    {coOnly ? <Txt k="labelMedium" color={Brand.Muted}><Txt k="titleMedium" bold>{beds}</Txt>  · set in Co host</Txt> : <View style={[st.row, { gap: 8, alignItems: 'center' }]}>
                      {btn('−', () => act('b' + id, `hostapp/pgs/${id}/beds`, { beds_free: Math.max(0, beds - 1) }), false, 'b' + id)}
                      <Txt k="titleMedium" bold style={{ minWidth: 28, textAlign: 'center' }}>{beds}</Txt>
                      {btn('+', () => act('b' + id, `hostapp/pgs/${id}/beds`, { beds_free: beds + 1 }), false, 'b' + id)}
                    </View>}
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
                {bool(pg, 'added_by_owner') ? <View style={{ alignSelf: 'flex-start', marginTop: 6, backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}><Txt k="labelMedium" bold color="#fff">Added by your PG owner</Txt></View> : null}
                <View style={[st.row, { gap: 14, marginTop: 10, alignItems: 'center' }]}>
                  {int(pg, 'pg_id') ? <Pressable onPress={() => Nav.navigate(`pg/${int(pg, 'pg_id')}`)} accessibilityRole="link"><Txt bold color="#C7D2FE">PG page</Txt></Pressable> : null}
                  <Pressable onPress={() => post('end', 'pg/my-pg/end', {})} accessibilityRole="button" style={{ borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', paddingHorizontal: 10, paddingVertical: 5 }}><Txt bold color="#fff">{busy === 'end' ? '…' : 'I moved out / change PG'}</Txt></Pressable>
                </View>
              </LinearGradient>
              </View>
              {int(pg, 'pg_id') ? (
                <Press onPress={() => Nav.navigate('pgregister')} accessibilityRole="button" style={[st.row, { gap: 12, backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: Brand.Line, padding: 14, marginTop: 12 }]}>
                  <View style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' }}><Icon name="assignment" size={22} color={INDIGO} /></View>
                  <View style={{ flex: 1 }}><Txt k="titleSmall" bold>Register</Txt><Txt k="bodySmall" color={Brand.Muted}>Apply for leave · going out / I'm back</Txt></View>
                  <Icon name="chevron-right" size={22} color={Brand.Muted} />
                </Press>
              ) : null}
              {int(pg, 'pg_id') && (pg as any).food_menu ? (
                <Press onPress={() => Nav.navigate('pgfood')} accessibilityRole="button" style={[st.row, { gap: 12, backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: Brand.Line, padding: 14, marginTop: 10 }]}>
                  <View style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: '#FEF3C7', alignItems: 'center', justifyContent: 'center' }}><Icon name="restaurant" size={22} color="#B45309" /></View>
                  <View style={{ flex: 1 }}><Txt k="titleSmall" bold>Food</Txt><Txt k="bodySmall" color={Brand.Muted}>This week's menu · order extras · skip a meal</Txt></View>
                  <Pressable onPress={() => Nav.navigate('pgfoodorders')} accessibilityRole="button" hitSlop={6}><Txt k="labelLarge" bold color={INDIGO}>My orders</Txt></Pressable>
                  <Icon name="chevron-right" size={22} color={Brand.Muted} />
                </Press>
              ) : null}
              {int(pg, 'pg_id') && !(pg as any).food_menu && objs(pg, 'weekly_menu').length ? (
                <View style={{ backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: Brand.Line, padding: 14, marginTop: 10 }}>
                  <Txt k="titleSmall" bold style={{ marginBottom: 8 }}>This week's food menu</Txt>
                  <WeeklyMenu menu={objs(pg, 'weekly_menu')} />
                </View>
              ) : null}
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
              <Field style={{ flex: 1 }} label="Beds in the room *" value={form.beds_total} onChange={(v) => set({ beds_total: v.replace(/\D/g, '') })} keyboard="number-pad" />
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

