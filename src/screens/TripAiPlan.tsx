/*
 * AI day plan for a group trip's drive. The traveller says where the drive starts, when they leave and what they drive;
 * the website works out the road route and the real places along it (restaurants, cafés, fuel pumps, EV chargers,
 * TripArro services) and TripArro AI picks breaks, meals and fuel or charging stops from those places only.
 * The traveller then changes it — move times, swap a place for another nearby, remove or add stops — and keeps it:
 * it is saved as a trip plan and shows in the trip's Plan and Map for everyone.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Api, errorText } from '../core/api';
import { J, arr, bool, int, num, obj, objs, str, text } from '../core/json';
import * as Loc from '../core/location';
import { Brand, Fonts } from '../theme';
import { Gap, Icon, Notice, Photo, PrimaryButton, Txt, prettyDate, st, SponsoredTag } from '../ui/kit';
import { LinearGradient } from 'expo-linear-gradient';
import { AddPill, RouteBox, tripSpot } from './RoutePick';
import { ServiceBadges, openStateAt } from './Service';
import { DateRangeSheet, Field } from '../ui/inputs';
import { openGroupUrl } from './Groups';
import { Nav } from '../nav';
import { TabHero } from './TripUi';

const TYPES: Record<string, [string, string, string, string]> = {   // label, emoji, colour, soft
  break: ['Break', '☕', '#B7791F', '#E8F0F7'], meal: ['Meal', '🍽️', '#E2453C', '#EAE8F8'], fuel: ['Fuel', '⛽', '#1A8BD6', '#E3EFFD'],
  ev: ['EV charging', '🔌', '#0E8A5F', '#E8F7EF'], sight: ['Sightseeing', '📸', '#7B4DFF', '#F0EBFF'], own: ['My stop', '📍', '#0B6BD6', '#EAF2FF'],
};
const DEFAULT_MIN: Record<string, number> = { break: 20, meal: 45, fuel: 10, ev: 40, sight: 30, own: 30 };
const BREAKY = /caf|coffee|\btea\b|chai|bakery|bakes|cake|juice|sweet|dessert|ice ?cream|snack/i;

/** Where a place is on the drive: km from the start along the road, and how far off the road (like the website's trip_locate). */
function locateOnRoute(points: number[][], lat: number, lng: number): { km: number; off: number } {
  const R = 6371; const rad = (d: number) => (d * Math.PI) / 180;
  const dist = (a: number[], b: number[]) => { const x = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2; return 2 * R * Math.asin(Math.min(1, Math.sqrt(x))); };
  let cum = 0; let best = { km: 0, off: 1e9 };
  points.forEach((pt, i) => { if (i) cum += dist(points[i - 1], pt); const d = dist(pt, [lat, lng]); if (d < best.off) best = { km: cum, off: d }; });
  return { km: Math.round(best.km * 10) / 10, off: Math.round(best.off * 10) / 10 };
}
const pad = (n: number) => String(n).padStart(2, '0');
const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const clock = (d: Date) => d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
/** Breakfast, lunch, dinner or a snack — by the time the group gets there (as the website names them). */
const mealName = (d: Date) => { const m = d.getHours() * 60 + d.getMinutes(); return m >= 360 && m < 660 ? 'Breakfast' : m >= 690 && m < 960 ? 'Lunch' : m >= 1110 && m < 1380 ? 'Dinner' : 'Snack'; };
const kinds = (c: J) => (arr<string>(c, 'types').length ? arr<string>(c, 'types') : [text(c, 'type')]);
const hm = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`);

type Spot = { name: string; lat: number; lng: number };
type Stop = { cid: string; type: string; minutes: number; why: string };

/** Where: a search for a town or address, the trip's location, or where you are now. */
function SpotPicker({ label, value, onPick, tripSpot }: { label: string; value: Spot | null; onPick: (s: Spot) => void; tripSpot?: Spot | null }) {
  const [editing, setEditing] = useState(!value);
  const [q, setQ] = useState('');
  const [sugg, setSugg] = useState<J[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (q.trim().length < 2) { setSugg([]); return; }
    let alive = true;
    const t = setTimeout(() => Api.get('trip/destinations', { q: q.trim() }).then((r) => alive && setSugg(objs(r, 'items').filter((x) => num(x, 'lat') !== null))).catch(() => alive && setSugg([])), 350);
    return () => { alive = false; clearTimeout(t); };
  }, [q]);
  const pick = (s: Spot) => { onPick(s); setEditing(false); setQ(''); setSugg([]); setErr(null); };
  const here = async () => { setBusy(true); setErr(null); const r = await Loc.current(15000, true); setBusy(false); if (r.kind === 'found') pick({ name: 'My location', lat: r.lat, lng: r.lng }); else setErr(Loc.locMessage(r)); };
  if (!editing && value) return (
    <Pressable onPress={() => setEditing(true)} accessibilityRole="button" accessibilityLabel={`${label}: ${value.name}. Change`}
      style={[st.row, { borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', padding: 12 }]}>
      <Icon name={label === 'From' ? 'trip-origin' : 'flag'} size={20} color={label === 'From' ? Brand.Teal : Brand.Blue} />
      <View style={{ flex: 1, marginLeft: 10 }}><Txt k="labelSmall" color={Brand.Muted}>{label}</Txt><Txt k="titleSmall" numberOfLines={1}>{value.name}</Txt></View>
      <Txt k="labelLarge" color={Brand.Blue}>Change</Txt>
    </Pressable>
  );
  return (
    <View style={{ borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', padding: 12 }}>
      <Field label={label} value={q} onChange={(v) => setQ(v.slice(0, 80))} placeholder="Town, area or address" />
      {sugg.slice(0, 6).map((it, i) => (
        <Pressable key={i} onPress={() => pick({ name: text(it, 'name'), lat: num(it, 'lat')!, lng: num(it, 'lng')! })} style={({ pressed }) => [st.row, { paddingVertical: 9, paddingHorizontal: 4, borderRadius: 12, backgroundColor: pressed ? Brand.Sky : 'transparent' }]}>
          <Icon name="place" size={18} color={Brand.Coral} />
          <View style={{ paddingLeft: 8, flex: 1 }}><Txt numberOfLines={1}>{text(it, 'name')}</Txt>{text(it, 'sub') ? <Txt k="labelSmall" color={Brand.Muted} numberOfLines={1}>{text(it, 'sub')}</Txt> : null}</View>
        </Pressable>
      ))}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
        <Chip icon="my-location" label={busy ? 'Finding you…' : 'My location'} onPress={here} />
        {tripSpot ? <Chip icon="flag" label={tripSpot.name} onPress={() => pick(tripSpot)} /> : null}
        {value ? <Chip icon="close" label="Cancel" onPress={() => setEditing(false)} /> : null}
      </View>
      {err ? <Txt k="labelSmall" color={Brand.Danger} style={{ marginTop: 6 }}>{err}</Txt> : null}
    </View>
  );
}

function Chip({ label, icon, onPress, on, color = Brand.Blue }: { label: string; icon?: string; onPress: () => void; on?: boolean; color?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!on }}
      style={({ pressed }) => [st.row, { borderRadius: 50, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: on ? color : pressed ? '#F9E6E7' : '#FFFFFF', borderWidth: 1, borderColor: on ? color : '#E2E8F0' }]}>
      {icon ? <Icon name={icon} size={16} color={on ? '#FFFFFF' : color} /> : null}
      <Txt k="labelLarge" color={on ? '#fff' : Brand.Ink} style={{ marginLeft: icon ? 5 : 0 }}>{label}</Txt>
    </Pressable>
  );
}

export function AiDayPlanner({ g, onSaved }: { g: J; onSaved: (g: J) => void }) {
  const id = int(g, 'id');
  const dest = arr<number>(g, 'dest');
  // TO starts at the booked stay / resort when there is one, else the trip's place
  const toSpot: Spot | null = tripSpot(g);
  const startDay = str(g, 'start_date') && str(g, 'start_date')! >= isoDay(new Date()) ? str(g, 'start_date')! : isoDay(new Date(Date.now() + 86400000));
  // the form
  const [from, setFrom] = useState<Spot | null>(null);
  const [to, setTo] = useState<Spot | null>(toSpot);
  const [day, setDay] = useState(startDay);
  const [dayOpen, setDayOpen] = useState(false);
  const [hour, setHour] = useState(7);
  const [minute, setMinute] = useState(0);
  const [vehicle, setVehicle] = useState('petrol');
  const [range, setRange] = useState('450');
  const [battery, setBattery] = useState(100);
  const [every, setEvery] = useState(120);
  const [meals, setMeals] = useState(true);
  const [veg, setVeg] = useState(false);
  const [onlyTa, setOnlyTa] = useState(true);              // meals, breaks and sights only at TripArro services
  const [allCats, setAllCats] = useState<string[]>([]);    // TripArro service categories
  const [breakCats, setBreakCats] = useState<string[]>([]); // the ones the breaks are at
  const [customs, setCustoms] = useState<Record<string, J>>({});   // the traveller's own places
  const [ownEdit, setOwnEdit] = useState<string | null>(null);     // own place being changed
  useEffect(() => {
    let alive = true;
    Api.get('experiences', {}).then((r) => {
      if (!alive) return;
      // only categories that have a listed service on the map; none of the usual break kinds → every one that is there
      const inUse = arr<string>(r, 'categories_in_use').map(String);
      const cs = inUse.length ? inUse : arr<string>(r, 'categories').map(String);
      const breaky = cs.filter((c) => BREAKY.test(c));
      setAllCats(cs); setBreakCats(breaky.length ? breaky : cs);
    }).catch(() => {});
    return () => { alive = false; };
  }, []);
  // the plan and the traveller's changes
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [plan, setPlan] = useState<J | null>(null);
  const [stops, setStops] = useState<Stop[]>([]);
  const [swap, setSwap] = useState<number | null>(null);       // the stop whose place is being changed
  const [adding, setAdding] = useState<number | null>(null);   // add a stop after this many stops
  const [addType, setAddType] = useState('break');
  const [title, setTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const depart = useMemo(() => { const d = new Date(day + 'T00:00:00'); d.setHours(hour, minute, 0, 0); return d; }, [day, hour, minute]);

  const make = async () => {
    if (!from || !to) { setErr(!from ? 'Choose where the drive starts.' : 'Choose where you are going.'); return; }
    setBusy(true); setErr(null);
    try {
      const r = await Api.post(`trip-groups/${id}/ai-plan`, { from, to, depart_at: `${day} ${pad(hour)}:${pad(minute)}`, vehicle, range_km: parseInt(range, 10) || 0, battery_pct: battery, break_every: every, meals: meals ? 1 : 0, veg: veg ? 1 : 0, only_triparro: onlyTa ? 1 : 0, break_cats: breakCats.join(',') });
      const p = obj(r, 'plan');
      setPlan(p); setStops(objs(p, 'stops').map((s) => ({ cid: text(s, 'cid'), type: text(s, 'type'), minutes: int(s, 'minutes'), why: text(s, 'why') })));
      setTitle(`${from.name} → ${to.name}`); setSwap(null); setAdding(null); setCustoms({}); setOwnEdit(null);
    } catch (e) { setErr(errorText(e)); }
    setBusy(false);
  };

  const cands = useMemo(() => { const m: Record<string, J> = { ...customs }; objs(plan, 'candidates').forEach((c) => { m[text(c, 'cid')] = c; }); return m; }, [plan, customs]);
  const route = obj(plan, 'route') || {};
  const routeKm = num(route, 'km') || 1; const routeMin = int(route, 'minutes');
  // the clock, worked out again on every change: driving time by km, plus the time at the stops before
  const timed = useMemo(() => {
    const list = stops.filter((s) => cands[s.cid]).map((s) => ({ ...s, c: cands[s.cid] })).sort((a, b) => (num(a.c, 'km') || 0) - (num(b.c, 'km') || 0));
    let spent = 0;
    return list.map((s) => {
      const km = num(s.c, 'km') || 0;
      const arrive = new Date(depart.getTime() + (Math.round((routeMin * Math.min(km, routeKm)) / routeKm) + spent) * 60000);
      spent += s.minutes;
      return { ...s, km, arrive, leave: new Date(arrive.getTime() + s.minutes * 60000) };
    });
  }, [stops, cands, depart, routeKm, routeMin]);
  const stopMin = timed.reduce((a, s) => a + s.minutes, 0);
  const arrive = new Date(depart.getTime() + (routeMin + stopMin) * 60000);
  const points = arr<number[]>(route, 'points');
  /** The traveller's own place on the drive: kept as a stop of the kind they chose. */
  const putOwn = (cid: string | null, spot: Spot, name: string, type: string) => {
    const at = points.length ? locateOnRoute(points, spot.lat, spot.lng) : { km: 0, off: 0 };
    const id2 = cid || `u${Date.now()}`;
    setCustoms((m) => ({ ...m, [id2]: { cid: id2, type: 'own', types: ['own', 'break', 'meal', 'sight'], name: name || spot.name, lat: spot.lat, lng: spot.lng, km: at.km, off_km: at.off, source: 'You', custom: true } }));
    if (cid) setStops((xs) => xs.map((x) => (x.cid === cid ? { ...x, type } : x)));
    else setStops((xs) => [...xs, { cid: id2, type, minutes: DEFAULT_MIN[type] || 30, why: 'Added by you' }]);
    setAdding(null); setOwnEdit(null);
  };
  const setStop = (cid: string, f: (s: Stop) => Stop) => setStops((xs) => xs.map((s) => (s.cid === cid ? f(s) : s)));
  const near = (type: string, km: number, exclude: Set<string>) => Object.values(cands)
    .filter((c) => (type === 'break' ? ['break', 'meal', 'sight', 'stop'] : type === 'meal' ? ['meal'] : [type]).some((k) => kinds(c).includes(k)) && !exclude.has(text(c, 'cid'))
      && Math.abs((num(c, 'km') || 0) - km) <= Math.max(40, routeKm * 0.2))   // only places near that point of the road
    .sort((a, b) => (Math.abs((num(a, 'km') || 0) - km) - (bool(a, 'triparro') ? 25 : 0) - (bool(a, 'sponsored') ? 20 : 0)) - (Math.abs((num(b, 'km') || 0) - km) - (bool(b, 'triparro') ? 25 : 0) - (bool(b, 'sponsored') ? 20 : 0)))
    .slice(0, 8);

  const save = async () => {
    if (!plan) return;
    setSaving(true); setErr(null);
    try {
      const nd = await Api.post(`trip-groups/${id}/ai-plan/save`, { token: text(plan, 'token'), title, depart_at: `${day} ${pad(hour)}:${pad(minute)}`, stops: JSON.stringify(timed.map((s) => ({ cid: s.cid, type: s.type, minutes: s.minutes, why: s.why, ...(bool(s.c, 'custom') ? { custom: { name: text(s.c, 'name'), lat: num(s.c, 'lat'), lng: num(s.c, 'lng') } } : {}) }))) });
      onSaved(nd);
    } catch (e) { setErr(errorText(e)); }
    setSaving(false);
  };

  const when = (
    <View style={{ borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', padding: 12 }}>
      <Txt k="labelSmall" color={Brand.Muted}>Leaving</Txt>
      <View style={[st.row, { marginTop: 6, gap: 8 }]}>
        <Pressable onPress={() => setDayOpen(true)} accessibilityRole="button" accessibilityLabel="Choose the day" style={[st.row, { flex: 1, borderRadius: 14, backgroundColor: Brand.Field, paddingHorizontal: 12, paddingVertical: 10 }]}>
          <Icon name="event" size={18} color={Brand.Ink} /><Txt k="titleSmall" style={{ marginLeft: 8 }} numberOfLines={1}>{prettyDate(day)}</Txt>
        </Pressable>
        <View style={[st.row, { borderRadius: 14, backgroundColor: Brand.Field, paddingHorizontal: 4, paddingVertical: 4 }]}>
          <Pressable onPress={() => { const t = hour * 60 + minute - 15; const v = (t + 1440) % 1440; setHour(Math.floor(v / 60)); setMinute(v % 60); }} hitSlop={6} style={{ padding: 6 }} accessibilityLabel="15 minutes earlier"><Icon name="remove" size={18} color={Brand.Ink} /></Pressable>
          <Text style={{ fontFamily: Fonts.b, fontSize: 16, color: Brand.Ink, minWidth: 78, textAlign: 'center' }}>{clock(depart)}</Text>
          <Pressable onPress={() => { const v = (hour * 60 + minute + 15) % 1440; setHour(Math.floor(v / 60)); setMinute(v % 60); }} hitSlop={6} style={{ padding: 6 }} accessibilityLabel="15 minutes later"><Icon name="add" size={18} color={Brand.Ink} /></Pressable>
        </View>
      </View>
      <DateRangeSheet open={dayOpen} single start={day} end={day} title="Which day do you drive?" onClose={() => setDayOpen(false)} onPick={(a) => setDay(a)} onDone={() => setDayOpen(false)} />
    </View>
  );

  if (!plan) return (
    <View>
      <TabHero colors={['#E12435', '#C8102E', '#9E0F26']} emoji="✨" title="Plan the drive with AI" sub="Breaks, meals, fuel and EV charging — real places along your road, timed for you." />
      <Gap h={12} />
      <RouteBox groupId={id} from={from} to={to} onFrom={setFrom} onTo={setTo} toDefault={toSpot} />
      <Gap h={8} />
      {when}
      <Gap h={14} />
      <Txt k="titleSmall">What are you driving?</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
        {([['petrol', '⛽ Petrol'], ['diesel', '🛢️ Diesel'], ['ev', '🔌 Electric'], ['none', '🚌 No car']] as [string, string][]).map(([v, l]) => (
          <Chip key={v} label={l} on={vehicle === v} color="#6A3FE0" onPress={() => { setVehicle(v); setRange(v === 'ev' ? '250' : '450'); }} />
        ))}
      </View>
      {vehicle !== 'none' ? (
        <View style={[st.row, { marginTop: 10, gap: 8 }]}>
          <Field label={vehicle === 'ev' ? 'Range on a full charge (km)' : 'Range on a full tank (km)'} value={range} onChange={(v) => setRange(v.replace(/\D/g, '').slice(0, 4))} keyboard="number-pad" style={{ flex: 1 }} />
        </View>
      ) : null}
      {vehicle === 'ev' ? (
        <>
          <Txt k="labelMedium" color={Brand.InkSoft} style={{ marginTop: 10 }}>Battery when you leave</Txt>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>{[100, 80, 60, 40].map((b) => <Chip key={b} label={`${b}%`} on={battery === b} color="#6CEFA5" onPress={() => setBattery(b)} />)}</View>
        </>
      ) : null}
      <Txt k="titleSmall" style={{ marginTop: 14 }}>A break every</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>{[60, 90, 120, 180].map((m) => <Chip key={m} label={hm(m)} on={every === m} color="#E7B873" onPress={() => setEvery(m)} />)}</View>
      {allCats.length ? (
        <>
          <Txt k="titleSmall" style={{ marginTop: 14 }}>Take breaks at</Txt>
          <Txt k="labelSmall" color={Brand.Muted}>TripArro services in these categories, along your road</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
            {allCats.map((c) => { const on = breakCats.includes(c); return <Chip key={c} icon={on ? 'check' : undefined} label={c} on={on} color="#E7B873" onPress={() => setBreakCats((xs) => (on ? xs.filter((x) => x !== c) : [...xs, c]))} />; })}
          </View>
        </>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
        <Chip icon="verified" label="Only TripArro services" on={onlyTa} color="#EE6D7C" onPress={() => setOnlyTa(!onlyTa)} />
        <Chip icon="restaurant" label="Stop for meals" on={meals} color={Brand.Blue} onPress={() => setMeals(!meals)} />
        <Chip icon="eco" label="Vegetarian" on={veg} color="#6CEFA5" onPress={() => setVeg(!veg)} />
      </View>
      {err ? <><Gap h={10} /><Notice text={err} tone="bad" /></> : null}
      <Gap h={16} />
      <PrimaryButton text={busy ? 'Planning your day…' : 'Plan my day'} icon="auto-awesome" loading={busy} disabled={busy || !from || !to} onPress={make} />
      <Txt k="labelSmall" color={Brand.Muted} style={{ marginTop: 8 }}>{onlyTa ? 'Meals and breaks at TripArro services between your start and end; fuel and EV charging from the map.' : 'Real places only: TripArro services, OpenStreetMap and Open Charge Map.'} You can change everything, and add your own places, before you keep it.</Txt>
    </View>
  );

  // the plan, as a timeline the traveller can change
  const used = new Set(stops.map((s) => s.cid));
  return (
    <View>
      <TabHero colors={['#E12435', '#C8102E', '#9E0F26']} emoji={text(plan, 'source') === 'ai' ? '✨' : '🧭'} title={text(plan, 'source') === 'ai' ? 'Planned by TripArro AI' : 'Your day plan'}
        sub={`${Math.round(routeKm)} km · ${hm(routeMin)} driving${stopMin ? ` + ${hm(stopMin)} at stops` : ''}`}>
        <Txt k="bodySmall" color="rgba(255,255,255,0.92)" style={{ marginTop: 10 }}>{text(plan, 'summary')}</Txt>
      </TabHero>
      {arr<string>(plan, 'notes').length ? <View style={{ marginTop: 10 }}>{arr<string>(plan, 'notes').map((n, i) => <Notice key={i} text={String(n)} tone="warn" style={{ marginBottom: 6 }} />)}</View> : null}
      <Gap h={12} />
      {when}
      <Gap h={14} />

      {/* start */}
      <TimelineRow time={clock(depart)} dot={['🚗', Brand.Teal, '#E4F3FC']} title={`Leave ${text(obj(plan, 'from'), 'name')}`} sub="Start of the drive" last={false} />
      {timed.map((s, i) => {
        const [baseLabel, emoji, col, soft] = TYPES[s.type] || TYPES.break;
        const label = s.type === 'meal' ? mealName(s.arrive) : s.type === 'break' && kinds(s.c).includes('break') ? 'Tea / coffee break' : baseLabel;
        const fromLast = Math.round(s.km - (i ? timed[i - 1].km : 0));
        const what = arr<string>(s.c, 'cats').length ? arr<string>(s.c, 'cats').join(', ') : str(s.c, 'info') || '';
        return (
          <View key={s.cid}>
            <AddHere onPress={() => { setAdding(adding === i ? null : i); setSwap(null); }} open={adding === i} />
            {adding === i ? <AddPicker type={addType} setType={setAddType} list={near(addType, i === 0 ? timed[0].km / 2 : (timed[i - 1].km + s.km) / 2, used)} onPick={(c) => { setStops((xs) => [...xs, { cid: text(c, 'cid'), type: addType, minutes: DEFAULT_MIN[addType], why: 'Added by you' }]); setAdding(null); }} onOwn={(sp, nm, ty) => putOwn(null, sp, nm, ty)} /> : null}
            <TimelineRow time={clock(s.arrive)} dot={[emoji, col, soft]} title={text(s.c, 'name')} last={false}
              sub={`${label} · ${fromLast} km ${i ? 'after the last stop' : 'from the start'}${(num(s.c, 'off_km') || 0) > 0.5 ? ` · ${num(s.c, 'off_km')} km off the road` : ' · on the road'}${what ? ` · ${what}` : ''}`}
              badge={bool(s.c, 'sponsored') ? 'Sponsored · TripArro service' : bool(s.c, 'triparro') ? 'TripArro service' : bool(s.c, 'custom') ? 'Your place' : undefined} why={s.why || undefined}>
              {(() => { const os = openStateAt(str(s.c, 'opens_at'), str(s.c, 'closes_at'), s.arrive); return os ? <ServiceBadges s={{ hours_now: os } as unknown as J} /> : null; })()}
              <View style={[st.row, { marginTop: 8, gap: 6, flexWrap: 'wrap' }]}>
                <View style={[st.row, { borderRadius: 50, backgroundColor: soft }]}>
                  <Pressable onPress={() => setStop(s.cid, (x) => ({ ...x, minutes: Math.max(5, x.minutes - 5) }))} hitSlop={4} style={{ padding: 6 }} accessibilityLabel="5 minutes less"><Icon name="remove" size={16} color={col} /></Pressable>
                  <Txt k="labelMedium" bold color={col}>{hm(s.minutes)}</Txt>
                  <Pressable onPress={() => setStop(s.cid, (x) => ({ ...x, minutes: Math.min(240, x.minutes + 5) }))} hitSlop={4} style={{ padding: 6 }} accessibilityLabel="5 minutes more"><Icon name="add" size={16} color={col} /></Pressable>
                </View>
                <SmallBtn icon="swap-horiz" label="Change" onPress={() => { if (bool(s.c, 'custom')) setOwnEdit(ownEdit === s.cid ? null : s.cid); else setSwap(swap === i ? null : i); setAdding(null); }} />
                <SmallBtn icon="directions" label="Map" onPress={() => openGroupUrl(`https://www.google.com/maps/dir/?api=1&destination=${num(s.c, 'lat') ?? ''},${num(s.c, 'lng') ?? ''}`)} />
                <SmallBtn icon="close" label="Remove" onPress={() => setStops((xs) => xs.filter((x) => x.cid !== s.cid))} />
              </View>
              {ownEdit === s.cid ? <OwnPlaceForm initial={{ name: text(s.c, 'name'), lat: num(s.c, 'lat') || 0, lng: num(s.c, 'lng') || 0 }} type={s.type} button="Save changes" onDone={(sp, nm, ty) => putOwn(s.cid, sp, nm, ty)} /> : null}
              {swap === i ? (
                <View style={{ marginTop: 8, borderRadius: 16, backgroundColor: '#E6ECF9', padding: 8 }}>
                  <Txt k="labelMedium" color={Brand.InkSoft} style={{ marginBottom: 4 }}>Other places for {label.toLowerCase()} near km {Math.round(s.km)} — TripArro services first</Txt>
                  {near(s.type, s.km, used).map((c) => (
                    <Pressable key={text(c, 'cid')} onPress={() => { setStops((xs) => xs.map((x) => (x.cid === s.cid ? { ...x, cid: text(c, 'cid'), why: 'Changed by you' } : x))); setSwap(null); }} style={({ pressed }) => [st.row, { paddingVertical: 8, paddingHorizontal: 6, borderRadius: 12, backgroundColor: pressed ? '#E3E8FC' : 'transparent' }]}>
                      <Txt style={{ fontSize: 16 }}>{(TYPES[text(c, 'type')] || TYPES.break)[1]}</Txt>
                      <View style={{ flex: 1, marginLeft: 8 }}><Txt k="titleSmall" numberOfLines={1}>{text(c, 'name')}</Txt><Txt k="labelSmall" color={bool(c, 'triparro') ? Brand.Blue : Brand.Muted} numberOfLines={1}>km {Math.round(num(c, 'km') || 0)}{(num(c, 'off_km') || 0) > 0.5 ? ` · ${num(c, 'off_km')} km off the road` : ''}{bool(c, 'triparro') ? ' · TripArro · ' + (arr<string>(c, 'cats').join(', ') || str(c, 'info') || '') : str(c, 'info') ? ' · ' + str(c, 'info') : ''}</Txt></View>
                      <Icon name="chevron-right" size={18} color={Brand.Muted} />
                    </Pressable>
                  ))}
                  {!near(s.type, s.km, used).length ? <Txt k="bodySmall" color={Brand.Muted}>No other place of this kind found along the road.</Txt> : null}
                </View>
              ) : null}
            </TimelineRow>
          </View>
        );
      })}
      <AddHere onPress={() => { setAdding(adding === timed.length ? null : timed.length); setSwap(null); }} open={adding === timed.length} />
      {adding === timed.length ? <AddPicker type={addType} setType={setAddType} list={near(addType, timed.length ? (timed[timed.length - 1].km + routeKm) / 2 : routeKm / 2, used)} onPick={(c) => { setStops((xs) => [...xs, { cid: text(c, 'cid'), type: addType, minutes: DEFAULT_MIN[addType], why: 'Added by you' }]); setAdding(null); }} onOwn={(sp, nm, ty) => putOwn(null, sp, nm, ty)} /> : null}
      <TimelineRow time={clock(arrive)} dot={['🏁', Brand.Blue, '#EAE8F8']} title={`Arrive in ${text(obj(plan, 'to'), 'name')}`} sub={arrive.toDateString() !== depart.toDateString() ? 'The next day' : 'End of the drive'} last />

      <AlongTheWay cands={Object.values(cands)} used={used} onAdd={(c) => setStops((xs) => [...xs, { cid: text(c, 'cid'), type: text(c, 'type') || 'break', minutes: DEFAULT_MIN[text(c, 'type')] || 30, why: 'Added by you' }])} />
      <Gap h={12} />
      <Field label="Name of this plan" value={title} onChange={(v) => setTitle(v.slice(0, 120))} />
      {err ? <><Gap h={8} /><Notice text={err} tone="bad" /></> : null}
      <Gap h={12} />
      <PrimaryButton text="Add to the trip plan" icon="check" loading={saving} disabled={saving} onPress={save} />
      <Pressable onPress={() => { setPlan(null); setErr(null); }} style={{ alignSelf: 'center', padding: 10 }}><Txt k="labelLarge" color={Brand.Blue}>Start again</Txt></Pressable>
      <Txt k="labelSmall" color={Brand.Muted} center>{text(plan, 'attribution')}. Opening hours can change — check before you go.</Txt>
    </View>
  );
}

/** What is along the road, by kind: restaurants, cafés, bakeries, EV charging and fuel — tap Add to make it a stop. */
const ALONG: [string, string, string, (c: J) => boolean][] = [
  ['Restaurants', 'restaurant', '#E12435', (c) => kinds(c).includes('meal') || /restaurant|meals?|dhaba|biryani|food|mess|hotel/i.test(arr<string>(c, 'cats').join(' ') + ' ' + text(c, 'info'))],
  ['Cafés', 'local-cafe', '#9C6239', (c) => /caf|coffee|\btea\b|chai/i.test(arr<string>(c, 'cats').join(' ') + ' ' + text(c, 'name') + ' ' + text(c, 'info'))],
  ['Bakeries', 'bakery-dining', '#C26A00', (c) => /bak|cake|sweet|dessert/i.test(arr<string>(c, 'cats').join(' ') + ' ' + text(c, 'name') + ' ' + text(c, 'info'))],
  ['EV charging', 'ev-station', '#0E8A5F', (c) => kinds(c).includes('ev')],
  ['Fuel', 'local-gas-station', '#0B6BD6', (c) => kinds(c).includes('fuel')],
];
export function AlongTheWay({ cands, used, onAdd }: { cands: J[]; used: Set<string>; onAdd: (c: J) => void }) {
  const [k, setK] = useState(0);
  const counts = ALONG.map(([, , , f]) => cands.filter(f).length);
  const list = cands.filter(ALONG[k][3]).sort((a, b) => (num(a, 'km') || 0) - (num(b, 'km') || 0)).slice(0, 25);
  if (!cands.length) return null;
  const [, icon, col] = ALONG[k];
  return (
    <View style={{ marginTop: 18 }}>
      <View style={[st.row, { gap: 10, marginBottom: 2 }]}>
        <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: '#FFF1F2', alignItems: 'center', justifyContent: 'center' }}><Icon name="route" size={20} color="#C81E2B" /></View>
        <View style={{ flex: 1 }}>
          <Txt k="titleLarge" bold>Along the way</Txt>
          <Txt k="bodySmall" color={Brand.Muted}>Real places on your road, nearest first — add any as a stop</Txt>
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 12 }}>
        {ALONG.map(([label, ic, c], i) => {
          const on = k === i;
          return (
            <Pressable key={label} onPress={() => setK(i)} accessibilityRole="button" accessibilityState={{ selected: on }}
              style={[st.row, { borderRadius: 50, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: on ? c : '#FFFFFF', borderWidth: 1, borderColor: on ? c : '#DCE1E8' }]}>
              <Icon name={ic} size={16} color={on ? '#fff' : c} />
              <Txt k="labelLarge" bold={on} color={on ? '#fff' : Brand.Ink} style={{ marginLeft: 5 }}>{label}</Txt>
              <View style={{ marginLeft: 6, minWidth: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: on ? 'rgba(255,255,255,0.25)' : '#F1F4F8', alignItems: 'center' }}><Txt k="labelSmall" bold color={on ? '#fff' : Brand.Muted}>{counts[i]}</Txt></View>
            </Pressable>
          );
        })}
      </ScrollView>
      {!list.length ? <View style={{ borderRadius: 18, backgroundColor: '#fff', borderWidth: 1, borderColor: '#E2E8F0', padding: 16 }}><Txt k="bodySmall" color={Brand.Muted}>None found along this road.</Txt></View> : (
        <View style={{ gap: 10 }}>
          {list.map((c) => {
            const added = used.has(text(c, 'cid'));
            const off = num(c, 'off_km') || 0;
            const photo = str(c, 'photo');
            const sid = int(c, 'service_id');
            return (
              <View key={text(c, 'cid')} style={{ flexDirection: 'row', borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: added ? '#86EFAC' : '#E2E8F0', overflow: 'hidden',
                shadowColor: '#0B1C30', shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 1 }}>
                <Pressable onPress={() => (sid ? Nav.navigate(`service/${sid}`) : openGroupUrl(text(c, 'directions_url')))} accessibilityRole="button" accessibilityLabel={`Open ${text(c, 'name')}`} style={{ width: 104 }}>
                  {photo ? <Photo url={photo} corner={0} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
                    : <LinearGradient colors={[col + 'CC', col]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={34} color="rgba(255,255,255,0.9)" /></LinearGradient>}
                  <View style={{ position: 'absolute', left: 6, bottom: 6, borderRadius: 999, backgroundColor: 'rgba(11,28,48,0.82)', paddingHorizontal: 7, paddingVertical: 2 }}><Txt k="labelSmall" bold color="#fff">km {Math.round(num(c, 'km') || 0)}</Txt></View>
                </Pressable>
                <View style={{ flex: 1, padding: 11, gap: 3 }}>
                  <View style={[st.row, { gap: 6 }]}>
                    <Txt k="titleSmall" bold numberOfLines={2} style={{ flex: 1 }}>{text(c, 'name')}</Txt>
                    {bool(c, 'sponsored') ? <SponsoredTag /> : null}
                  </View>
                  <Txt k="labelSmall" color={Brand.Muted} numberOfLines={1}>{off > 0.5 ? `${off} km off the road` : 'On the road'}{bool(c, 'triparro') ? ' · TripArro' : ''}</Txt>
                  {str(c, 'hours') ? <Txt k="labelSmall" color={Brand.InkSoft} numberOfLines={1}>🕒 {str(c, 'hours')}</Txt> : arr<string>(c, 'cats').length ? <Txt k="labelSmall" color={Brand.InkSoft} numberOfLines={1}>{arr<string>(c, 'cats').slice(0, 3).join(' · ')}</Txt> : null}
                  <View style={[st.row, { gap: 8, marginTop: 4 }]}>
                    {added ? <View style={[st.row, { gap: 4 }]}><Icon name="check-circle" size={18} color="#13945A" /><Txt k="labelMedium" bold color="#13945A">In your plan</Txt></View> : <AddPill onPress={() => onAdd(c)} />}
                    <Pressable onPress={() => openGroupUrl(text(c, 'directions_url'))} accessibilityRole="link" hitSlop={6} style={[st.row, { gap: 3 }]}><Icon name="directions" size={16} color={Brand.Link} /><Txt k="labelMedium" bold color={Brand.Link}>Map</Txt></Pressable>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

function SmallBtn({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [st.row, { borderRadius: 50, backgroundColor: pressed ? '#E3E8FC' : '#E7EEF9', paddingHorizontal: 10, paddingVertical: 6 }]}>
      <Icon name={icon} size={15} color={Brand.InkSoft} /><Txt k="labelMedium" color={Brand.InkSoft} style={{ marginLeft: 3 }}>{label}</Txt>
    </Pressable>
  );
}

function AddHere({ onPress, open }: { onPress: () => void; open: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 36 }}>
      <View style={{ width: 64 }} />
      <View style={{ width: 36, alignSelf: 'stretch', alignItems: 'center' }}><View style={{ width: 2, flex: 1, backgroundColor: '#E6E4FB' }} /></View>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Add a stop here" style={[st.row, { alignSelf: 'center', marginLeft: 6, marginVertical: 4, borderRadius: 50, borderWidth: 1, borderStyle: 'dashed', borderColor: '#E6E4FB', paddingHorizontal: 10, paddingVertical: 4 }]}>
        <Icon name={open ? 'close' : 'add'} size={14} color="#6A3FE0" /><Txt k="labelMedium" color="#6A3FE0" style={{ marginLeft: 3 }}>{open ? 'Close' : 'Add a stop here'}</Txt>
      </Pressable>
    </View>
  );
}

/** The traveller's own place: found by name or where they are, with a name and the kind of stop it is. */
function OwnPlaceForm({ initial, type: t0, button, onDone }: { initial?: Spot | null; type?: string; button: string; onDone: (s: Spot, name: string, type: string) => void }) {
  const [spot, setSpot] = useState<Spot | null>(initial || null);
  const [name, setName] = useState(initial?.name || '');
  const [type, setType] = useState(t0 && ['own', 'break', 'meal', 'sight'].includes(t0) ? t0 : 'own');
  return (
    <View style={{ marginTop: 8, borderRadius: 16, backgroundColor: '#E3F1FD', padding: 10, gap: 8 }}>
      <SpotPicker label="Place" value={spot} onPick={(sp) => { setSpot(sp); if (!name.trim() || name === spot?.name) setName(sp.name); }} />
      <Field label="Name of the stop" value={name} onChange={(v) => setName(v.slice(0, 120))} placeholder="e.g. Aunt's house, our favourite tea stall" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {(['own', 'break', 'meal', 'sight'] as const).map((k) => <Chip key={k} label={`${TYPES[k][1]} ${TYPES[k][0]}`} on={type === k} color={TYPES[k][2]} onPress={() => setType(k)} />)}
      </View>
      <PrimaryButton text={button} icon="add-location-alt" disabled={!spot || !name.trim()} onPress={() => spot && onDone(spot, name.trim(), type)} />
    </View>
  );
}

function AddPicker({ type, setType, list, onPick, onOwn }: { type: string; setType: (t: string) => void; list: J[]; onPick: (c: J) => void; onOwn: (s: Spot, name: string, type: string) => void }) {
  return (
    <View style={{ marginLeft: 70, marginBottom: 8, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', padding: 10 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {Object.entries(TYPES).map(([k, [l, e, col]]) => <Chip key={k} label={`${e} ${l}`} on={type === k} color={col} onPress={() => setType(k)} />)}
      </ScrollView>
      <Gap h={6} />
      {type === 'own' ? <OwnPlaceForm button="Add my stop" onDone={onOwn} /> : list.map((c) => (
        <Pressable key={text(c, 'cid')} onPress={() => onPick(c)} style={({ pressed }) => [st.row, { paddingVertical: 8, paddingHorizontal: 4, borderRadius: 12, backgroundColor: pressed ? '#E3E8FC' : 'transparent' }]}>
          <View style={{ flex: 1 }}><Txt k="titleSmall" numberOfLines={1}>{text(c, 'name')}</Txt><Txt k="labelSmall" color={bool(c, 'triparro') ? Brand.Blue : Brand.Muted} numberOfLines={1}>km {Math.round(num(c, 'km') || 0)}{(num(c, 'off_km') || 0) > 0.5 ? ` · ${num(c, 'off_km')} km off the road` : ''}{bool(c, 'triparro') ? ' · TripArro · ' + (arr<string>(c, 'cats').join(', ') || str(c, 'info') || '') : str(c, 'info') ? ' · ' + str(c, 'info') : ''}</Txt></View>
          <Icon name="add-circle" size={22} color="#6A3FE0" />
        </Pressable>
      ))}
      {type !== 'own' && !list.length ? <Txt k="bodySmall" color={Brand.Muted} style={{ padding: 4 }}>No TripArro service of this kind along the road — add your own place with 📍 My stop.</Txt> : null}
    </View>
  );
}

function TimelineRow({ time, dot, title, sub, badge, why, last, children }: { time: string; dot: [string, string, string]; title: string; sub: string; badge?: string; why?: string; last: boolean; children?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      <View style={{ width: 64, paddingTop: 8 }}><Txt k="labelLarge" bold color={Brand.Ink}>{time}</Txt></View>
      <View style={{ width: 36, alignItems: 'center' }}>
        <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: dot[2], borderWidth: 2, borderColor: dot[1], alignItems: 'center', justifyContent: 'center', zIndex: 1 }}><Txt style={{ fontSize: 15, lineHeight: 20 }}>{dot[0]}</Txt></View>
        {!last ? <View style={{ position: 'absolute', top: 34, bottom: 0, width: 2, backgroundColor: '#E6E4FB' }} /> : null}
      </View>
      <View style={{ flex: 1, marginLeft: 6, marginBottom: 4, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', padding: 12 }}>
        <View style={st.row}>
          <Txt k="titleSmall" style={{ flex: 1 }} numberOfLines={2}>{title}</Txt>
          {badge?.startsWith('Sponsored') ? <SponsoredTag style={{ marginLeft: 6 }} /> : badge ? <View style={{ borderRadius: 50, backgroundColor: '#EAE8F8', paddingHorizontal: 8, paddingVertical: 2, marginLeft: 6 }}><Txt k="labelSmall" bold color={Brand.Blue}>{badge}</Txt></View> : null}
        </View>
        <Txt k="labelSmall" color={Brand.Muted}>{sub}</Txt>
        {why ? <Txt k="bodySmall" color="#B3122B" style={{ marginTop: 4 }}>✨ {why}</Txt> : null}
        {children}
      </View>
    </View>
  );
}

/** A kept day plan, shown in the trip's Plan: the clock and each stop (read-only; the person who made it can make a new one). */
export function DaySchedule({ schedule }: { schedule: J }) {
  const stops = objs(schedule, 'stops');
  const d0 = new Date(text(schedule, 'depart')); const d1 = new Date(text(schedule, 'arrive'));
  const ok = !isNaN(d0.getTime());
  return (
    <View style={{ marginTop: 6, borderRadius: 18, backgroundColor: '#E3E8FC', borderWidth: 1, borderColor: '#E2E8F0', padding: 10 }}>
      <View style={st.row}>
        <Txt k="labelMedium" bold color="#B3122B" style={{ flex: 1 }}>{text(schedule, 'source') === 'ai' ? '✨ Day plan by TripArro AI' : '🧭 Day plan'}</Txt>
        {ok ? <Txt k="labelSmall" color={Brand.InkSoft}>{clock(d0)} → {isNaN(d1.getTime()) ? '' : clock(d1)}</Txt> : null}
      </View>
      {stops.map((s, i) => {
        const t = new Date(text(s, 'arrive'));
        return (
          <View key={i}>
          <Pressable onPress={() => openGroupUrl(text(s, 'directions_url'))} style={[st.row, { marginTop: 6 }]}>
            <Txt k="labelSmall" bold color={Brand.Ink} style={{ width: 62 }}>{isNaN(t.getTime()) ? '' : clock(t)}</Txt>
            <Txt style={{ fontSize: 14, width: 22 }}>{text(s, 'emoji') || '📍'}</Txt>
            <Txt k="bodySmall" numberOfLines={1} style={{ flex: 1 }}>{text(s, 'label') ? <Txt k="bodySmall" bold>{text(s, 'label')} · </Txt> : null}{text(s, 'name')}</Txt>
            <Txt k="labelSmall" color={Brand.Muted}>{int(s, 'minutes')} min</Txt>
          </Pressable>
          {obj(s, 'open_at_arrival') && text(obj(s, 'open_at_arrival'), 'state') !== 'open' ? <View style={{ marginLeft: 84 }}><ServiceBadges s={{ hours_now: obj(s, 'open_at_arrival') } as unknown as J} /></View> : null}
          </View>
        );
      })}
      {!stops.length ? <Txt k="bodySmall" color={Brand.InkSoft} style={{ marginTop: 4 }}>Straight through — no stops.</Txt> : null}
    </View>
  );
}
