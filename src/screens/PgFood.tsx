/*
 * PG food. The owner plans dishes, the weekly menu, what each room's rent includes and prices in Triparro Co host;
 * TripArro shows it and takes orders. Rules (the server checks them all again):
 *  - Anyone sees "Food available" on a PG with a menu. The menu itself only for students whose My PG is that PG.
 *  - Each dish says "In your rent" (no price) or its price, for that student's food plan.
 *  - No payment through TripArro: on the PG's rent bill, or the student pays the PG by UPI / cash.
 */
import React, { useMemo, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Api, errorText } from '../core/api';
import { useLoader, useSession } from '../core/state';
import { J, bool, int, num, obj, objs, str, text } from '../core/json';
import { Brand } from '../theme';
import { ColorHeader, EmptyBox, ErrorBox, Icon, Loading, Notice, Photo, Press, PrimaryButton, Txt, money, st } from '../ui/kit';
import { copyText } from '../ui/sheets';
import { Nav, useParams } from '../nav';
import { DOCK_SPACE } from '../ui/dock';

const INDIGO = '#3730A3';
/** str() that never gives null */
const sv = (o: J | null | undefined, k: string): string => str(o, k) ?? '';
const card = { backgroundColor: '#fff', borderRadius: 20, padding: 14, marginBottom: 12 } as const;
const MEALS: [string, string][] = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['snacks', 'Snacks']];
const CHIP: Record<string, [string, string]> = {
  placed: ['#EEF2FF', INDIGO], accepted: ['#E0F2FE', '#075985'], ready: ['#FEF3C7', '#92400E'], delivered: ['#DCFCE7', '#166534'], cancelled: ['#F1F5F9', '#475569'], rejected: ['#FEE2E2', '#991B1B'],
};
const inr = (v: number) => money(v);

/** Veg / egg / non-veg mark, as on food apps (shape, not only colour). */
export function DietDot({ diet }: { diet: string }) {
  const c = diet === 'nonveg' ? '#991B1B' : diet === 'egg' ? '#B45309' : '#15803D';
  return (
    <View accessibilityLabel={diet === 'nonveg' ? 'Non-veg' : diet === 'egg' ? 'Egg' : 'Veg'} style={{ width: 13, height: 13, borderWidth: 1.5, borderColor: c, borderRadius: 3, alignItems: 'center', justifyContent: 'center' }}>
      {diet === 'nonveg'
        ? <View style={{ width: 0, height: 0, borderLeftWidth: 3.5, borderRightWidth: 3.5, borderBottomWidth: 6, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: '#B91C1C' }} />
        : <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: diet === 'egg' ? '#D97706' : c }} />}
    </View>
  );
}

function DishPhoto({ url, size = 52 }: { url: string; size?: number }) {
  return url ? <Photo url={url} corner={14} style={{ width: size, height: size }} />
    : <View style={{ width: size, height: size, borderRadius: 14, backgroundColor: '#FEF3C7', alignItems: 'center', justifyContent: 'center' }}><Icon name="restaurant" size={size * 0.42} color="#B45309" /></View>;
}

/** "Food available" line with an icon (listing cards, PG screen). Not a highlight. */
export function FoodAvailable({ small }: { small?: boolean }) {
  return (
    <View style={[st.row, { gap: 4 }]} accessibilityLabel="Food available">
      <Icon name="restaurant" size={small ? 13 : 16} color="#B45309" />
      <Txt k={small ? 'labelSmall' : 'labelMedium'} bold color={Brand.InkSoft}>Food available</Txt>
    </View>
  );
}

/** PG screen → Food: the menu for residents of this PG; a short note for everyone else. */
export function PgFoodSection({ pgId }: { pgId: number }) {
  const session = useSession();
  const l = useLoader(() => Api.get(`pg/${pgId}/food`), [pgId, session?.user?.id]);
  const [day, setDay] = useState(0);
  const [meal, setMeal] = useState<string | null>(null);
  if (l.loading && !l.data) return null;
  const d = l.data as J | null;
  if (!d || !bool(d, 'available')) return null;
  const head = (
    <View style={[st.row, { gap: 8, marginBottom: 8 }]}>
      <Icon name="restaurant" size={20} color="#B45309" />
      <View style={{ flex: 1 }}>
        <Txt k="titleMedium" bold>{bool(d, 'can_see') ? 'Food menu' : 'Food available'}</Txt>
        {sv(d, 'pg_name') ? <Txt k="bodyMedium" bold color={Brand.Muted} numberOfLines={1}>{sv(d, 'pg_name')}</Txt> : null}
      </View>
    </View>
  );
  if (!bool(d, 'can_see')) {
    return (
      <View style={[card, { borderWidth: 1, borderColor: Brand.Line }]}>
        {head}
        <View style={[st.row, { gap: 10, alignItems: 'flex-start', backgroundColor: '#F8FAFC', borderRadius: 14, padding: 12 }]}>
          <Icon name="lock" size={20} color="#B45309" />
          <View style={{ flex: 1 }}>
            <Txt k="titleSmall" bold>This PG plans its meals every week.</Txt>
            <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 2 }}>The menu with photos, and ordering food, are for residents. Live here? Add this PG as My PG — once the PG accepts, you'll see the menu here.</Txt>
            <Press onPress={() => Nav.navigate(session?.user ? 'mypg' : 'login')} accessibilityRole="link" style={{ marginTop: 8 }}>
              <Txt k="labelLarge" bold color={INDIGO}>{session?.user ? 'Go to My PG' : 'Sign in'}</Txt>
            </Press>
          </View>
        </View>
      </View>
    );
  }
  const m = obj(d, 'menu');
  const days = objs(m, 'days');
  const me = obj(m, 'me');
  const resident = sv(d, 'viewer') === 'resident';
  const cur = days[Math.min(day, days.length - 1)];
  const meals = objs(cur, 'meals');
  const sel = meals.find((x) => sv(x, 'meal') === meal) || meals[0];
  const myMeals = Object.entries((obj(me, 'meals') as any) || {}).filter(([, v]) => v).map(([k]) => k);
  const student = (session?.user?.name || '').trim();
  const allIn = myMeals.length > 0 && myMeals.length >= 3;
  const status = !resident ? null
    : myMeals.length ? { inRent: true, title: allIn ? 'Food is included in your rent' : 'Some meals are in your rent', sub: `Included: ${myMeals.map((x) => x[0].toUpperCase() + x.slice(1)).join(', ')}${sv(me, 'food_plan') === 'veg' ? ' · veg' : sv(me, 'food_plan') === 'nonveg' ? ' · veg + non-veg' : ''}. Anything else is charged.` }
    : { inRent: false, title: 'Food is charged', sub: bool(me, 'known') ? 'Your rent has no food — you pay for what you order.' : "Your PG hasn't set your food plan yet — prices are shown." };
  return (
    <View style={[card, { borderWidth: 1, borderColor: Brand.Line }]}>
      {resident && student ? (
        <View style={[st.row, { gap: 8, marginBottom: 10 }]}>
          <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' }}>
            <Txt k="labelLarge" bold color={INDIGO}>{student[0].toUpperCase()}</Txt>
          </View>
          <Txt k="labelLarge" color={Brand.Muted} style={{ flex: 1 }} numberOfLines={1}>Menu for <Txt k="labelLarge" bold color={Brand.Ink}>{student}</Txt></Txt>
        </View>
      ) : null}
      {head}
      {status ? (
        <View accessibilityRole="summary" style={[st.row, { gap: 10, alignItems: 'flex-start', borderRadius: 14, padding: 12, marginBottom: 6,
          backgroundColor: status.inRent ? '#DCFCE7' : '#FEF3C7', borderWidth: 1, borderColor: status.inRent ? '#86EFAC' : '#FCD34D' }]}>
          <Icon name={status.inRent ? 'check-circle' : 'payments'} size={22} color={status.inRent ? '#15803D' : '#B45309'} />
          <View style={{ flex: 1 }}>
            <Txt k="titleSmall" bold color={status.inRent ? '#14532D' : '#78350F'}>{status.title}</Txt>
            <Txt k="bodySmall" color={status.inRent ? '#166534' : '#92400E'} style={{ marginTop: 2 }}>{status.sub}</Txt>
          </View>
        </View>
      ) : (
        <Txt k="bodySmall" color={INDIGO} style={{ backgroundColor: '#EEF2FF', borderRadius: 10, padding: 8, marginBottom: 6 }}>
          {sv(d, 'viewer') === 'owner' ? 'You own this PG. Students see this once they add it as My PG.' : 'Admin view.'}
        </Txt>
      )}
      {!resident && sv(m, 'plans_text') ? <Txt k="bodySmall" color="#14532D" style={{ backgroundColor: '#ECFDF3', borderRadius: 10, padding: 8 }}>{sv(m, 'plans_text')}</Txt> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10, marginHorizontal: -14 }} contentContainerStyle={{ paddingHorizontal: 14, gap: 8 }}>
        {days.map((x, i) => {
          const on = i === day;
          return (
            <Pressable key={sv(x, 'date')} onPress={() => { setDay(i); setMeal(null); }} accessibilityRole="tab" accessibilityState={{ selected: on }}
              style={{ borderRadius: 14, paddingVertical: 7, paddingHorizontal: 13, backgroundColor: on ? INDIGO : '#F1F5F9', minHeight: 44, justifyContent: 'center' }}>
              <Txt k="labelLarge" bold color={on ? '#fff' : Brand.InkSoft}>{text(x, 'label')}</Txt>
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 4, marginTop: 10, backgroundColor: '#F1F5F9', borderRadius: 14, padding: 4 }} accessibilityRole="tablist">
        {meals.map((x) => {
          const on = x === sel;
          return (
            <Pressable key={sv(x, 'meal')} onPress={() => setMeal(sv(x, 'meal'))} accessibilityRole="tab" accessibilityState={{ selected: on }}
              style={{ flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 11, backgroundColor: on ? '#fff' : 'transparent' }}>
              <Txt k="labelMedium" bold color={on ? '#1E1B4B' : '#475569'}>{text(x, 'label')}</Txt>
            </Pressable>
          );
        })}
      </View>
      {sel && sv(sel, 'serve') ? <Txt k="labelSmall" color={Brand.Muted} style={{ marginTop: 8 }}>Served {sv(sel, 'serve')}</Txt> : null}
      {objs(sel, 'items').map((it) => {
        const rent = bool(it, 'in_rent') || sv(it, 'label') === 'In food plan';
        return (
          <View key={int(it, 'id')} style={[st.row, { gap: 11, paddingVertical: 7 }]}>
            <DishPhoto url={sv(it, 'photo_url')} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={[st.row, { gap: 6 }]}><DietDot diet={sv(it, 'diet')} /><Txt k="titleSmall" bold numberOfLines={1} style={{ flexShrink: 1 }}>{text(it, 'name')}</Txt></View>
              {sv(it, 'description') ? <Txt k="bodySmall" color={Brand.Muted} numberOfLines={1}>{sv(it, 'description')}</Txt> : null}
            </View>
            {rent ? <View style={{ backgroundColor: '#DCFCE7', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 }}><Txt k="labelSmall" bold color="#166534">{text(it, 'label')}</Txt></View>
              : <Txt k="labelLarge" bold color={sv(it, 'label').startsWith('₹') ? Brand.Ink : Brand.Muted}>{text(it, 'label')}</Txt>}
          </View>
        );
      })}
      {objs(m, 'extras').length ? (
        <>
          <Txt k="titleSmall" bold style={{ marginTop: 10, marginBottom: 6 }}>Extras you can order</Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -14 }} contentContainerStyle={{ paddingHorizontal: 14, gap: 10 }}>
            {objs(m, 'extras').map((x) => (
              <View key={int(x, 'id')} style={{ width: 120, borderRadius: 16, backgroundColor: '#F8FAFF', padding: 8, gap: 6 }}>
                <DishPhoto url={sv(x, 'photo_url')} size={104} />
                <View style={[st.row, { gap: 5 }]}><DietDot diet={sv(x, 'diet')} /><Txt k="labelMedium" bold numberOfLines={1} style={{ flexShrink: 1 }}>{text(x, 'name')}</Txt></View>
                <Txt k="labelLarge" bold>{text(x, 'label')}</Txt>
              </View>
            ))}
          </ScrollView>
        </>
      ) : null}
      {resident && bool(me, 'can_order') ? <PrimaryButton text="Order food" icon="restaurant" onPress={() => Nav.navigate('pgfood')} style={{ marginTop: 14 }} /> : null}
      {resident && !bool(me, 'can_order') ? <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 10 }}>This PG isn't taking food orders online right now.</Txt> : null}
    </View>
  );
}

function Stepper({ value, max, onChange, label }: { value: number; max: number; onChange: (n: number) => void; label: string }) {
  return (
    <View style={[st.row, { gap: 2, backgroundColor: '#F1F5F9', borderRadius: 999, padding: 2 }]}>
      <Pressable onPress={() => onChange(Math.max(0, value - 1))} accessibilityRole="button" accessibilityLabel={`One less ${label}`} hitSlop={4}
        style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}><Txt k="titleMedium" bold color={INDIGO}>−</Txt></Pressable>
      <Txt k="titleSmall" bold style={{ minWidth: 24, textAlign: 'center' }} accessibilityLabel={`${value} ${label}`}>{value}</Txt>
      <Pressable onPress={() => onChange(Math.min(max, value + 1))} accessibilityRole="button" accessibilityLabel={`One more ${label}`} hitSlop={4}
        style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: INDIGO, alignItems: 'center', justifyContent: 'center' }}><Txt k="titleMedium" bold color="#fff">+</Txt></Pressable>
    </View>
  );
}

/** My PG → Order food. */
export function PgFoodScreen() {
  const session = useSession();
  const my = useLoader(() => (session?.user ? Api.get('pg/my-pg') : Promise.resolve(null)), [session?.user?.id]);
  const pgId = int(obj(my.data as J, 'pg'), 'pg_id');
  const l = useLoader(() => (pgId ? Api.get(`pg/${pgId}/food`, { days: 7 }) : Promise.resolve(null)), [pgId]);
  const [day, setDay] = useState(0);
  const [meal, setMeal] = useState<string>('');
  const [qty, setQty] = useState<Record<string, number>>({});
  const [guest, setGuest] = useState(0);
  const [book, setBook] = useState(false);
  const [skip, setSkip] = useState(false);
  const [note, setNote] = useState('');
  const [pay, setPay] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const menu = obj(l.data as J, 'menu');
  const s = obj(menu, 'settings');
  const me = obj(menu, 'me');
  const days = objs(menu, 'days');
  const cur = days[Math.min(day, Math.max(0, days.length - 1))];
  const cutoffs = (obj(s, 'cutoffs') as any) || {};
  const isToday = cur && sv(cur, 'label') === 'Today';
  const closedNow = (k: string) => {
    if (!isToday || !cutoffs[k]) return false;
    const [hm, ap] = String(cutoffs[k]).split(' '); let [h, mi] = hm.split(':').map(Number);
    if (ap === 'PM' && h !== 12) h += 12; if (ap === 'AM' && h === 12) h = 0;
    const n = new Date(); return n.getHours() * 60 + n.getMinutes() > h * 60 + mi;
  };
  const mealKey = meal && !closedNow(meal) ? meal : (MEALS.map(([k]) => k).find((k) => !closedNow(k)) || 'dinner');
  const curMeal = objs(cur, 'meals').find((x) => sv(x, 'meal') === mealKey);
  const items = objs(curMeal, 'items');
  const sold = items.filter((i) => bool(i, 'orderable'));
  const soldIds = new Set(sold.map((i) => int(i, 'id')));
  const extras = objs(menu, 'extras').filter((x) => !soldIds.has(int(x, 'id')));
  const inRentMeal = !!((obj(me, 'meals') as any) || {})[mealKey];
  const mealPrice = ((obj(s, 'meal_prices') as any) || {})[mealKey] as number | null;
  const guestPrice = num(s, 'guest_plate_price');
  const payBy = pay || (bool(s, 'pay_bill') ? 'bill' : 'upi');
  const all = [...sold, ...extras];
  const lines = useMemo(() => {
    const out: { name: string; qty: number; amount: number }[] = [];
    if (book && mealPrice) out.push({ name: MEALS.find(([k]) => k === mealKey)?.[1] || 'Meal', qty: 1, amount: mealPrice });
    all.forEach((i) => { const q = qty[String(int(i, 'id'))] || 0; if (q) out.push({ name: text(i, 'name'), qty: q, amount: q * (num(i, 'price') || 0) }); });
    if (guest && guestPrice) out.push({ name: 'Guest meal', qty: guest, amount: guest * guestPrice });
    if (skip) out.push({ name: 'Skip this meal', qty: 1, amount: 0 });
    return out;
  }, [book, mealPrice, qty, guest, guestPrice, skip, mealKey, all.length]);
  const total = lines.reduce((a, b) => a + b.amount, 0);
  const reset = () => { setQty({}); setGuest(0); setBook(false); setSkip(false); setErr(''); };

  const place = async () => {
    setBusy(true); setErr('');
    try {
      const body = {
        for_date: sv(cur, 'date'), meal: mealKey, note, pay_by: total > 0 ? payBy : 'none',
        lines: [
          ...(book ? [{ kind: 'meal', qty: 1 }] : []),
          ...all.filter((i) => qty[String(int(i, 'id'))]).map((i) => ({ kind: 'dish', item_id: int(i, 'id'), qty: qty[String(int(i, 'id'))] })),
          ...(guest ? [{ kind: 'guest', qty: guest }] : []),
          ...(skip ? [{ kind: 'skip', qty: 1 }] : []),
        ],
      };
      const r = await Api.post(`pg/${pgId}/food/orders`, body);
      reset(); setNote('');
      Nav.navigate(`pgfoodorder/${sv(obj(r, 'order'), 'ref')}`);
    } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };

  const header = <ColorHeader title="Order food" sub={text(obj(my.data as J, 'pg'), 'name') || 'My PG'} onBack={Nav.back}
    actions={<Pressable onPress={() => Nav.navigate('pgfoodorders')} accessibilityRole="button" accessibilityLabel="My food orders" style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,.18)', alignItems: 'center', justifyContent: 'center' }}><Icon name="receipt-long" size={20} color="#fff" /></Pressable>} />;
  if (!session?.user) return <View style={{ flex: 1 }}>{header}<View style={{ padding: 16 }}><Notice text="Sign in to order food at your PG." /><PrimaryButton text="Sign in" onPress={() => Nav.navigate('login')} /></View></View>;
  if (my.loading || (pgId && l.loading && !l.data)) return <View style={{ flex: 1 }}>{header}<Loading /></View>;
  if (!pgId) return <View style={{ flex: 1 }}>{header}<View style={{ padding: 16 }}><Notice text="Add the PG you live in as My PG first. Once the PG accepts, you can order food here." /><PrimaryButton text="Go to My PG" onPress={() => Nav.navigate('mypg')} /></View></View>;
  if (l.error) return <View style={{ flex: 1 }}>{header}<ErrorBox message={l.error} onRetry={l.reload} /></View>;
  if (!days.length) return <View style={{ flex: 1 }}>{header}<EmptyBox title="No food menu yet" text="When your PG puts up its menu, you'll see it here." /></View>;
  if (!bool(me, 'can_order')) return <View style={{ flex: 1 }}>{header}<View style={{ padding: 16 }}><Notice text="Your PG isn't taking food orders online right now. You can still see the menu on the PG's page." /><PrimaryButton text="See the menu" onPress={() => Nav.navigate(`pg/${pgId}`)} /></View></View>;

  return (
    <View style={{ flex: 1, backgroundColor: '#F6F8FB' }}>
      {header}
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: DOCK_SPACE + 110 }} keyboardShouldPersistTaps="handled">
        {(session.user.name || '').trim() ? (
          <View style={[st.row, { gap: 8, marginBottom: 10 }]}>
            <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' }}>
              <Txt k="labelLarge" bold color={INDIGO}>{String(session.user.name).trim()[0].toUpperCase()}</Txt>
            </View>
            <Txt k="labelLarge" color={Brand.Muted} style={{ flex: 1 }} numberOfLines={1}>Ordering for <Txt k="labelLarge" bold color={Brand.Ink}>{String(session.user.name).trim()}</Txt></Txt>
          </View>
        ) : null}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }} style={{ marginBottom: 10 }}>
          {days.map((x, i) => {
            const on = i === day;
            return <Pressable key={sv(x, 'date')} onPress={() => { setDay(i); reset(); }} accessibilityRole="button" accessibilityState={{ selected: on }}
              style={{ borderRadius: 12, paddingVertical: 9, paddingHorizontal: 13, minHeight: 44, justifyContent: 'center', backgroundColor: on ? INDIGO : '#fff' }}><Txt k="labelLarge" bold color={on ? '#fff' : Brand.InkSoft}>{text(x, 'label')}</Txt></Pressable>;
          })}
        </ScrollView>
        <View style={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
          {MEALS.map(([k, label]) => {
            const closed = closedNow(k); const on = k === mealKey;
            return (
              <Pressable key={k} disabled={closed} onPress={() => { setMeal(k); reset(); }} accessibilityRole="button" accessibilityState={{ selected: on, disabled: closed }}
                style={{ flex: 1, borderRadius: 12, paddingVertical: 8, alignItems: 'center', backgroundColor: closed ? '#EEF0F4' : on ? '#EEF2FF' : '#fff', borderWidth: on ? 2 : 0, borderColor: '#4F46E5' }}>
                <Txt k="labelMedium" bold color={closed ? '#475569' : on ? '#1E1B4B' : Brand.Ink}>{label}</Txt>
                <Txt k="labelSmall" color={closed ? '#475569' : on ? '#4338CA' : Brand.Muted}>{cutoffs[k] ? `${closed ? 'Closed' : 'By'} ${String(cutoffs[k]).replace(':00', '')}` : 'Open'}</Txt>
              </Pressable>
            );
          })}
        </View>
        {(() => {
          const inc = items.filter((i) => bool(i, 'in_rent')).map((i) => text(i, 'name'));
          const on = inRentMeal || inc.length > 0;
          const ml = (MEALS.find(([k]) => k === mealKey) || ['', 'This meal'])[1];
          return (
            <View style={[st.row, { gap: 10, alignItems: 'flex-start', borderRadius: 14, padding: 12, marginBottom: 12,
              backgroundColor: on ? '#DCFCE7' : '#FEF3C7', borderWidth: 1, borderColor: on ? '#86EFAC' : '#FCD34D' }]}>
              <Icon name={on ? 'check-circle' : 'payments'} size={22} color={on ? '#15803D' : '#B45309'} />
              <View style={{ flex: 1 }}>
                <Txt k="titleSmall" bold color={on ? '#14532D' : '#78350F'}>{on ? `${ml} is included in your rent` : `${ml} is charged`}</Txt>
                <Txt k="bodySmall" color={on ? '#166534' : '#92400E'} style={{ marginTop: 2 }}>{on ? (inc.length ? `In your rent: ${inc.join(', ')}. Extras below are charged.` : 'Extras below are charged.') : 'Not in your rent — you pay for what you order.'}</Txt>
              </View>
            </View>
          );
        })()}

        <View style={card}>
          {!inRentMeal && mealPrice && mealKey !== 'snacks' ? (
            <View style={[st.row, { gap: 10, paddingVertical: 8 }]}>
              <View style={{ flex: 1 }}><Txt k="titleSmall" bold>Book {MEALS.find(([k]) => k === mealKey)?.[1].toLowerCase()}</Txt><Txt k="bodySmall" color={Brand.Muted}>The full meal from the menu</Txt></View>
              <Txt k="titleSmall" bold>{inr(mealPrice)}</Txt>
              <Pressable onPress={() => setBook(!book)} accessibilityRole="switch" accessibilityState={{ checked: book }} accessibilityLabel="Book this meal"
                style={{ width: 48, height: 28, borderRadius: 14, backgroundColor: book ? INDIGO : '#CBD5E1', justifyContent: 'center', paddingHorizontal: 3 }}><View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff', alignSelf: book ? 'flex-end' : 'flex-start' }} /></Pressable>
            </View>
          ) : null}
          {all.map((i) => (
            <View key={int(i, 'id')} style={[st.row, { gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }]}>
              <DishPhoto url={sv(i, 'photo_url')} size={46} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={[st.row, { gap: 6 }]}><DietDot diet={sv(i, 'diet')} /><Txt k="titleSmall" bold numberOfLines={1} style={{ flexShrink: 1 }}>{text(i, 'name')}</Txt></View>
                <Txt k="bodySmall" color={Brand.Muted} numberOfLines={1}>{inr(num(i, 'price') || 0)}{sv(i, 'description') ? ` · ${sv(i, 'description')}` : ''}</Txt>
              </View>
              <Stepper value={qty[String(int(i, 'id'))] || 0} max={10} label={text(i, 'name')} onChange={(n) => setQty({ ...qty, [String(int(i, 'id'))]: n })} />
            </View>
          ))}
          {guestPrice ? (
            <View style={[st.row, { gap: 10, paddingVertical: 8 }]}>
              <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: '#FEF3C7', alignItems: 'center', justifyContent: 'center' }}><Icon name="group" size={22} color="#B45309" /></View>
              <View style={{ flex: 1 }}><Txt k="titleSmall" bold>Guest meal</Txt><Txt k="bodySmall" color={Brand.Muted}>{inr(guestPrice)} a plate · for a visitor</Txt></View>
              <Stepper value={guest} max={5} label="guest plates" onChange={setGuest} />
            </View>
          ) : null}
          {inRentMeal ? (
            <View style={[st.row, { gap: 10, paddingVertical: 10 }]}>
              <View style={{ flex: 1 }}><Txt k="titleSmall" bold>Skip this meal</Txt><Txt k="bodySmall" color={Brand.Muted}>Kitchen cooks one less · free</Txt></View>
              <Pressable onPress={() => setSkip(!skip)} accessibilityRole="switch" accessibilityState={{ checked: skip }} accessibilityLabel="Skip this meal"
                style={{ width: 48, height: 28, borderRadius: 14, backgroundColor: skip ? INDIGO : '#CBD5E1', justifyContent: 'center', paddingHorizontal: 3 }}><View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff', alignSelf: skip ? 'flex-end' : 'flex-start' }} /></Pressable>
            </View>
          ) : null}
        </View>

        <View style={card}>
          <Txt k="titleSmall" bold>How you'll pay</Txt>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            {bool(s, 'pay_bill') ? (
              <Pressable onPress={() => setPay('bill')} accessibilityRole="radio" accessibilityState={{ checked: payBy === 'bill' }} style={{ flex: 1, borderRadius: 14, padding: 10, borderWidth: payBy === 'bill' ? 2 : 1.5, borderColor: payBy === 'bill' ? '#4F46E5' : '#E2E8F0', backgroundColor: payBy === 'bill' ? '#EEF2FF' : '#fff' }}>
                <Txt k="labelLarge" bold>On my rent bill</Txt><Txt k="labelSmall" color={Brand.Muted}>Added to your next bill</Txt></Pressable>
            ) : null}
            {bool(s, 'pay_upi') ? (
              <Pressable onPress={() => setPay('upi')} accessibilityRole="radio" accessibilityState={{ checked: payBy === 'upi' }} style={{ flex: 1, borderRadius: 14, padding: 10, borderWidth: payBy === 'upi' ? 2 : 1.5, borderColor: payBy === 'upi' ? '#4F46E5' : '#E2E8F0', backgroundColor: payBy === 'upi' ? '#EEF2FF' : '#fff' }}>
                <Txt k="labelLarge" bold>UPI or cash</Txt><Txt k="labelSmall" color={Brand.Muted}>Pay the PG</Txt></Pressable>
            ) : null}
          </View>
          <TextInput value={note} onChangeText={setNote} maxLength={300} placeholder="Note for the kitchen (optional)" placeholderTextColor="#64748B" multiline
            style={{ marginTop: 10, backgroundColor: '#F1F5F9', borderRadius: 12, padding: 12, minHeight: 46, color: Brand.Ink, fontSize: 14 }} accessibilityLabel="Note for the kitchen" />
          {sv(s, 'note') ? <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 8 }}>{sv(s, 'note')}</Txt> : null}
        </View>
        {err ? <Notice tone="error" text={err} /> : null}
      </ScrollView>
      <View style={[st.row, { position: 'absolute', left: 10, right: 10, bottom: DOCK_SPACE - 6, padding: 12, paddingLeft: 16, gap: 12, backgroundColor: '#fff', borderRadius: 22, shadowColor: '#0F172A', shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 12 }]}>
        <View style={{ flex: 1 }}>
          <Txt k="labelSmall" color={Brand.Muted}>{lines.length ? `${lines.reduce((a, b) => a + b.qty, 0)} item${lines.length > 1 ? 's' : ''} · ${total > 0 ? (payBy === 'bill' ? 'on your rent bill' : 'pay the PG') : 'nothing to pay'}` : 'Nothing added yet'}</Txt>
          <Txt k="headlineSmall" bold>{inr(total)}</Txt>
        </View>
        <PrimaryButton text="Place order" onPress={place} loading={busy} disabled={!lines.length || busy} style={{ minWidth: 150 }} />
      </View>
    </View>
  );
}

function OrderCard({ o, onCancel }: { o: J; onCancel?: () => void }) {
  const [bg, fg] = CHIP[sv(o, 'status')] || CHIP.placed;
  return (
    <Press onPress={() => Nav.navigate(`pgfoodorder/${sv(o, 'ref')}`)} style={[card, { marginBottom: 10 }]} accessibilityLabel={`${text(o, 'meal_label')} ${text(o, 'when')}, ${text(o, 'status_label')}`}>
      <View style={[st.row, { justifyContent: 'space-between', gap: 8 }]}>
        <Txt k="titleSmall" bold>{text(o, 'meal_label')} <Txt k="bodySmall" color={Brand.Muted}>· {text(o, 'when')}</Txt></Txt>
        <View style={{ backgroundColor: bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}><Txt k="labelSmall" bold color={fg}>{text(o, 'status_label')}</Txt></View>
      </View>
      <Txt k="bodySmall" color={Brand.InkSoft} style={{ marginTop: 3 }}>{text(o, 'summary')}</Txt>
      {sv(o, 'owner_note') ? <Txt k="bodySmall" style={{ marginTop: 6, backgroundColor: '#F8FAFF', borderRadius: 10, padding: 8 }}><Txt k="bodySmall" bold>PG: </Txt>{sv(o, 'owner_note')}</Txt> : null}
      <View style={[st.row, { justifyContent: 'space-between', marginTop: 6 }]}>
        <Txt k="labelSmall" color={Brand.Muted}>{text(o, 'ref')} · {text(o, 'pay_text')}</Txt>
        <Txt k="titleSmall" bold>{inr(num(o, 'total') || 0)}</Txt>
      </View>
      {onCancel && bool(o, 'can_cancel') ? (
        <Pressable onPress={onCancel} accessibilityRole="button" style={{ marginTop: 10, minHeight: 44, borderRadius: 14, borderWidth: 1.5, borderColor: '#FCA5A5', alignItems: 'center', justifyContent: 'center' }}>
          <Txt k="labelLarge" bold color="#B91C1C">Cancel order</Txt>
        </Pressable>
      ) : null}
    </Press>
  );
}

function confirmCancel(ref: string, done: () => void) {
  Alert.alert('Cancel this order?', 'You can cancel until the PG accepts it.', [
    { text: 'No', style: 'cancel' },
    { text: 'Yes, cancel', style: 'destructive', onPress: async () => { try { await Api.post(`pg/food/orders/${ref}/cancel`, {}); } catch (e) { Alert.alert('Couldn\'t cancel', errorText(e)); } done(); } },
  ]);
}

/** My PG → My food orders. */
export function PgFoodOrdersScreen() {
  const session = useSession();
  const l = useLoader(() => (session?.user ? Api.get('pg/food/orders') : Promise.resolve(null)), [session?.user?.id]);
  const orders = objs(l.data as J, 'orders');
  return (
    <View style={{ flex: 1, backgroundColor: '#F6F8FB' }}>
      <ColorHeader title="My food orders" sub={(orders[0] && sv(orders[0], 'pg_name')) || 'Food at your PG'} onBack={Nav.back} />
      {!session?.user ? <View style={{ padding: 16 }}><Notice text="Sign in to see your food orders." /><PrimaryButton text="Sign in" onPress={() => Nav.navigate('login')} /></View>
        : l.loading && !l.data ? <Loading /> : l.error ? <ErrorBox message={l.error} onRetry={l.reload} />
        : !orders.length ? <View style={{ padding: 16 }}><EmptyBox title="No food orders yet" text="Order extras, a guest meal or skip a meal from Order food." /><PrimaryButton text="Order food" onPress={() => Nav.navigate('pgfood')} /></View>
        : <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: DOCK_SPACE + 20 }}>{orders.map((o) => <OrderCard key={sv(o, 'ref')} o={o} onCancel={() => confirmCancel(sv(o, 'ref'), l.reload)} />)}</ScrollView>}
    </View>
  );
}

/** One order: lines, status, how to pay (UPI ID with Copy and Open UPI app), cancel while placed. */
export function PgFoodOrderScreen() {
  const ref = String(useParams().ref || '').toUpperCase();
  const l = useLoader(() => Api.get(`pg/food/orders/${ref}`), [ref]);
  const o = obj(l.data as J, 'order');
  const status = sv(o, 'status');
  const step = ({ placed: 1, accepted: 2, ready: 3, delivered: 4 } as Record<string, number>)[status] || 0;
  const [copied, setCopied] = useState(false);
  return (
    <View style={{ flex: 1, backgroundColor: '#F6F8FB' }}>
      <ColorHeader title={`Order ${ref}`} sub={text(o, 'pg_name') || 'Food at your PG'} onBack={Nav.back} />
      {l.loading && !l.data ? <Loading /> : l.error ? <ErrorBox message={l.error} onRetry={l.reload} /> : (
        <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: DOCK_SPACE + 20 }}>
          <View style={[card, { alignItems: 'center' }]}>
            <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: (CHIP[status] || CHIP.placed)[0], alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={status === 'rejected' || status === 'cancelled' ? 'close' : status === 'delivered' ? 'done-all' : 'check'} size={26} color={(CHIP[status] || CHIP.placed)[1]} />
            </View>
            <Txt k="headlineSmall" bold style={{ marginTop: 8 }}>{status === 'placed' ? 'Order placed' : text(o, 'status_label')}</Txt>
            <Txt k="bodyMedium" color={Brand.Muted}>{text(o, 'meal_label')} · {text(o, 'when')}</Txt>
            {step ? <View style={{ flexDirection: 'row', gap: 5, alignSelf: 'stretch', marginTop: 12 }}>{[1, 2, 3, 4].map((n) => <View key={n} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: n <= step ? INDIGO : '#E2E8F0' }} />)}</View> : null}
            {status === 'placed' ? <Txt k="labelMedium" bold color="#4338CA" style={{ marginTop: 8 }}>Waiting for the PG to accept · we'll let you know</Txt> : null}
          </View>
          {sv(o, 'owner_note') ? <Notice text={`PG: ${sv(o, 'owner_note')}`} /> : null}
          <View style={card}>
            {objs(o, 'lines').map((ln, i) => (
              <View key={i} style={[st.row, { justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: '#F1F5F9' }]}>
                <Txt k="bodyMedium">{text(ln, 'name')}{int(ln, 'qty') > 1 ? <Txt k="bodyMedium" color={Brand.Muted}> × {int(ln, 'qty')}</Txt> : null}</Txt>
                <Txt k="titleSmall" bold>{inr(num(ln, 'amount') || 0)}</Txt>
              </View>
            ))}
            <View style={[st.row, { justifyContent: 'space-between', paddingTop: 10, marginTop: 4, borderTopWidth: 1, borderTopColor: '#CBD5E1', borderStyle: 'dashed' }]}>
              <Txt k="titleMedium" bold>Total</Txt><Txt k="titleMedium" bold>{inr(num(o, 'total') || 0)}</Txt>
            </View>
            <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 8 }}>{text(o, 'pay_text')}{sv(o, 'note') ? ` · Your note: ${sv(o, 'note')}` : ''}</Txt>
          </View>
          {sv(o, 'upi_id') && sv(o, 'upi_link') ? (
            <View style={card}>
              <Txt k="titleSmall" bold>Pay the PG by UPI</Txt>
              <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 2 }}>Paid straight to the PG. TripArro doesn't take this payment.</Txt>
              <View style={[st.row, { gap: 8, marginTop: 10, backgroundColor: '#F1F5F9', borderRadius: 14, paddingLeft: 14, padding: 6 }]}>
                <Txt k="titleSmall" bold style={{ flex: 1 }}>{sv(o, 'upi_id')}</Txt>
                <Pressable onPress={() => { copyText(sv(o, 'upi_id')); setCopied(true); }} accessibilityRole="button" style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 12, backgroundColor: '#fff', justifyContent: 'center' }}>
                  <Txt k="labelLarge" bold color={INDIGO}>{copied ? 'Copied' : 'Copy'}</Txt></Pressable>
              </View>
              <Pressable onPress={() => Linking.openURL(sv(o, 'upi_link')).catch(() => Alert.alert('No UPI app found', 'Copy the UPI ID and pay from any UPI app.'))} accessibilityRole="button"
                style={{ marginTop: 10, minHeight: 50, borderRadius: 16, backgroundColor: Brand.Sun, alignItems: 'center', justifyContent: 'center' }}>
                <Txt k="titleSmall" bold color={Brand.CtaInk}>Open UPI app · {inr(num(o, 'total') || 0)}</Txt></Pressable>
              <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 8 }}>Or pay cash at the office. The PG marks it paid.</Txt>
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable onPress={() => Nav.navigate('pgfoodorders')} accessibilityRole="button" style={{ flex: 1, minHeight: 48, borderRadius: 16, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' }}>
              <Txt k="labelLarge" bold color={INDIGO}>My food orders</Txt></Pressable>
            {bool(o, 'can_cancel') ? (
              <Pressable onPress={() => confirmCancel(ref, l.reload)} accessibilityRole="button" style={{ flex: 1, minHeight: 48, borderRadius: 16, borderWidth: 1.5, borderColor: '#FCA5A5', backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
                <Txt k="labelLarge" bold color="#B91C1C">Cancel order</Txt></Pressable>
            ) : null}
          </View>
        </ScrollView>
      )}
    </View>
  );
}
