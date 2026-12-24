/*
 * Host money in the app: what you earned through TripArro, TripArro's commission so far, revenue by month, visitors to
 * your listings, the report by email, paying the commission online (Razorpay) — and advertising a listing.
 */
import { ThisMonthCard } from './Hosting';
import React, { useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Api, errorText } from '../core/api';
import { AppState, useLoader } from '../core/state';
import { J, bool, int, num, obj, objs, str, text } from '../core/json';
import { Brand } from '../theme';
import { Appear, Card, ColorHeader, ErrorBox, Gap, Icon, Loading, Notice, OutlineButton, Press, PrimaryButton, Txt, money, shortDate, st, today } from '../ui/kit';
import { fxShort } from '../core/fx';
import { Field } from '../ui/inputs';
import { Sheet } from '../ui/sheets';
import { Nav, useParams } from '../nav';
import { DOCK_SPACE } from '../ui/dock';

/** Open the payment page for a form the website prepared (Razorpay / PayU). */
export function openPayment(r: J, title: string) {
  AppState.set({ payment: { action: text(r, 'action'), fields: obj(r, 'fields') || {}, title: text(r, 'title', title) } });
  Nav.navigate('pay');
}

const shortMoney = (n: number) => fxShort(n) ?? (n >= 100000 ? '₹' + (n / 100000).toFixed(n % 100000 ? 1 : 0) + 'L' : n >= 1000 ? '₹' + (n / 1000).toFixed(n % 1000 ? 1 : 0) + 'k' : '₹' + Math.round(n));

/** Bars for the months: revenue, your earnings or bookings. */
function MonthBars({ months, byCheckout }: { months: J[]; byCheckout?: boolean }) {
  const [what, setWhat] = useState<'revenue' | 'earn' | 'bookings'>('revenue');
  const thisMonth = today().slice(0, 7);
  const vals = months.map((m) => num(m, what) || 0);
  const max = Math.max(1, ...vals);
  const total = vals.reduce((a, b) => a + b, 0);
  const sc = useRef<any>(null);
  return (
    <Card padding={14}>
      <View style={st.row}>
        <Txt k="titleMedium" style={{ flex: 1 }}>📊 By month</Txt>
        <Txt k="labelMedium" color={Brand.Muted}>{what === 'bookings' ? `${total} bookings` : money(total)}</Txt>
      </View>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}>
        {([['revenue', 'Revenue'], ['earn', 'You earn'], ['bookings', 'Bookings']] as const).map(([k, l]) => (
          <Pressable key={k} onPress={() => setWhat(k)} style={{ borderRadius: 50, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: what === k ? '#E12435' : '#E6EDFA' }}>
            <Txt k="labelMedium" color={what === k ? '#FFFFFF' : Brand.InkSoft}>{l}</Txt>
          </Pressable>
        ))}
      </View>
      <ScrollView ref={sc} horizontal showsHorizontalScrollIndicator={false} onContentSizeChange={() => sc.current?.scrollToEnd({ animated: false })} contentContainerStyle={{ gap: 8, paddingTop: 14, alignItems: 'flex-end' }}>
        {months.map((m, i) => {
          const v = vals[i]; const cur = str(m, 'month') === thisMonth; const future = str(m, 'month')! > thisMonth;
          return (
            <View key={str(m, 'month')} style={{ width: 38, alignItems: 'center' }}>
              <Txt k="labelSmall" color={Brand.Muted} style={{ fontSize: 9 }} numberOfLines={1}>{v ? (what === 'bookings' ? String(v) : shortMoney(v)) : ''}</Txt>
              <View style={{ width: 22, height: 110, justifyContent: 'flex-end', marginTop: 3 }}>
                <View style={{ height: Math.max(3, (v / max) * 110), borderRadius: 7, backgroundColor: future ? '#FAE6E9' : cur ? Brand.Blue : '#F08A7E' }} />
              </View>
              <Txt k="labelSmall" color={cur ? Brand.Blue : Brand.Muted} style={{ marginTop: 4, fontSize: 10 }}>{text(m, 'label')}</Txt>
            </View>
          );
        })}
      </ScrollView>
      <Txt k="labelSmall" color={Brand.Muted} style={{ marginTop: 8 }}>{byCheckout
        ? 'By check-out month · TripArro and OTA bookings · counted after check-out · You earn is after co-host commission and GST on our charges · this month and ahead include stays still to come.'
        : 'By check-in month · confirmed bookings · light bars are booked months ahead.'}</Txt>
    </Card>
  );
}

/** Visitors to the listings, last 30 days. */
function Visitors({ v }: { v: J }) {
  const days = objs(v, 'days');
  const max = Math.max(1, ...days.map((d) => int(d, 'visitors')));
  const now = int(v, 'visitors'), before = int(v, 'before');
  const change = before ? Math.round(((now - before) / before) * 100) : null;
  return (
    <Card padding={14}>
      <View style={st.row}>
        <Txt k="titleMedium" style={{ flex: 1 }}>👀 Visitors · 30 days</Txt>
        {change !== null ? <Txt k="labelMedium" color={change >= 0 ? Brand.TealDark : Brand.Danger}>{change >= 0 ? '▲' : '▼'} {Math.abs(change)}%</Txt> : null}
      </View>
      <View style={[st.row, { marginTop: 6, gap: 16 }]}>
        <View><Txt k="headlineSmall">{now}</Txt><Txt k="labelSmall" color={Brand.Muted}>people</Txt></View>
        <View><Txt k="headlineSmall">{int(v, 'views')}</Txt><Txt k="labelSmall" color={Brand.Muted}>page views</Txt></View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 54, marginTop: 10 }}>
        {days.map((d) => <View key={str(d, 'day')} style={{ flex: 1, height: Math.max(2, (int(d, 'visitors') / max) * 54), borderRadius: 3, backgroundColor: int(d, 'visitors') ? '#7BC8A4' : '#2D2A31' }} />)}
      </View>
      {objs(v, 'top').length ? <>
        <Gap h={10} />
        {objs(v, 'top').slice(0, 5).map((t, i) => (
          <View key={i} style={[st.row, { paddingVertical: 6, borderTopWidth: i ? 1 : 0, borderTopColor: '#E2E8F0' }]}>
            <Txt k="bodySmall" style={{ flex: 1 }} numberOfLines={1}>{text(t, 'title')}</Txt>
            <Txt k="labelMedium" color={Brand.InkSoft}>{int(t, 'visitors')} 👤</Txt>
          </View>
        ))}
      </> : <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 8 }}>No visitors counted yet.</Txt>}
    </Card>
  );
}

/** The month's / year's report, made and emailed to the registered address. */
function ReportCard({ email }: { email: string | null }) {
  const now = new Date();
  const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  const opts: [string, string][] = [[ym(now), 'This month'], [ym(new Date(now.getFullYear(), now.getMonth() - 1, 1)), 'Last month'], [String(now.getFullYear()), 'This year'], [String(now.getFullYear() - 1), 'Last year']];
  const [period, setPeriod] = useState(opts[1][0]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<[string, boolean] | null>(null);
  const send = async () => {
    setBusy(true); setMsg(null);
    try { const r = await Api.post('hostapp/report', { period }); setMsg([text(r, 'message', 'Sent.'), true]); } catch (e) { setMsg([errorText(e), false]); }
    setBusy(false);
  };
  return (
    <Card padding={14}>
      <Txt k="titleMedium">📄 Report</Txt>
      <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 2 }}>Bookings, nights, occupancy, earnings and commission as a PDF — sent to {email || 'your email'}.</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
        {opts.map(([k, l]) => (
          <Pressable key={k} onPress={() => setPeriod(k)} style={{ borderRadius: 50, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: period === k ? '#E12435' : '#E6EDFA' }}>
            <Txt k="labelMedium" color={period === k ? '#FFFFFF' : Brand.InkSoft}>{l}</Txt>
          </Pressable>
        ))}
      </View>
      <Gap h={10} />
      <PrimaryButton text="Make & email the report" icon="mail" loading={busy} onPress={send} />
      {msg ? <Notice text={msg[0]} tone={msg[1] ? 'ok' : 'bad'} style={{ marginTop: 8 }} /> : null}
    </Card>
  );
}

/**
 * OTA report (separate from the report above): TripArro bookings and every OTA booking (Airbnb, Booking.com…) for a
 * month or a year as a PDF — open it to print or share, or have it emailed. OTA amounts count only where entered.
 */
function OtaReportCard({ email }: { email: string | null }) {
  const now = new Date();
  const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  const opts: [string, string][] = [[ym(now), 'This month'], [ym(new Date(now.getFullYear(), now.getMonth() - 1, 1)), 'Last month'], [String(now.getFullYear()), 'This year'], [String(now.getFullYear() - 1), 'Last year']];
  const [period, setPeriod] = useState(opts[0][0]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<[string, boolean] | null>(null);
  const label = opts.find(([k]) => k === period)?.[1] || period;
  const send = async () => {
    setBusy(true); setMsg(null);
    try { const r = await Api.post('hostapp/ota-report', { period }); setMsg([text(r, 'message', 'Sent.'), true]); } catch (e) { setMsg([errorText(e), false]); }
    setBusy(false);
  };
  return (
    <Card padding={14}>
      <Txt k="titleMedium">🔗 OTA report</Txt>
      <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 2 }}>TripArro bookings and all your OTA bookings (Airbnb, Booking.com, MakeMyTrip…) in one PDF — print it, share it, or get it by email at {email || 'your email'}.</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
        {opts.map(([k, l]) => (
          <Pressable key={k} onPress={() => setPeriod(k)} style={{ borderRadius: 50, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: period === k ? '#E12435' : '#E6EDFA' }}>
            <Txt k="labelMedium" color={period === k ? '#FFFFFF' : Brand.InkSoft}>{l}</Txt>
          </Pressable>
        ))}
      </View>
      <Gap h={10} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><OutlineButton text="Open · print" icon="print" onPress={() => Nav.openPdf(`api/hostapp/ota-report?pdf=1&period=${period}`, `OTA report · ${label}`)} /></View>
        <View style={{ flex: 1 }}><PrimaryButton text="Email it" icon="mail" loading={busy} onPress={send} /></View>
      </View>
      {msg ? <Notice text={msg[0]} tone={msg[1] ? 'ok' : 'bad'} style={{ marginTop: 8 }} /> : null}
    </Card>
  );
}

/** Finance statement: month by month or year by year; a month opens its bookings. Same figures as Finance on the website. */
function Statement() {
  const l = useLoader(() => Api.get('hostapp/statement'));
  const d = l.data;
  const [view, setView] = useState<'months' | 'years'>('months');
  const [year, setYear] = useState<string | null>(null);
  const [month, setMonth] = useState<J | null>(null);
  const m = useLoader(() => (month ? Api.get('hostapp/statement', { month: str(month, 'month') }) : Promise.resolve(null)), [month ? str(month, 'month') : '']);
  const amounts = (x: J) => (
    <View style={{ alignItems: 'flex-end' }}>
      {(num(x, 'owed') || 0) > 0 ? <Txt k="labelMedium" bold color={(num(x, 'owed_unpaid') || 0) > 0 ? Brand.Danger : Brand.InkSoft}>You owe {money(num(x, 'owed'))}</Txt> : null}
      {(num(x, 'get') || 0) > 0 ? <Txt k="labelMedium" bold color={Brand.TealDark}>We pay you {money(num(x, 'get'))}</Txt> : null}
      {!(num(x, 'owed') || 0) && !(num(x, 'get') || 0) ? <Txt k="labelSmall" color={Brand.Muted}>{int(x, 'upcoming') ? 'After check-out' : 'Nothing due'}</Txt> : null}
    </View>
  );
  if (!d) return l.loading ? <Loading /> : <ErrorBox message={l.error || 'Could not load the statement.'} onRetry={l.reload} />;
  const months = objs(d, 'months').filter((x) => !year || str(x, 'year') === year);
  return (
    <Card padding={14}>
      <View style={st.row}>
        <Txt k="titleMedium" style={{ flex: 1 }}>🧾 Statement</Txt>
        <View style={{ flexDirection: 'row', borderRadius: 50, backgroundColor: '#E6EDFA', padding: 3 }}>
          {([['months', 'Months'], ['years', 'Years']] as const).map(([k, t]) => (
            <Pressable key={k} onPress={() => { setView(k); if (k === 'years') setYear(null); }} style={{ borderRadius: 50, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: view === k ? '#E12435' : 'transparent' }}>
              <Txt k="labelMedium" color={view === k ? '#FFFFFF' : Brand.InkSoft}>{t}</Txt>
            </Pressable>
          ))}
        </View>
      </View>
      {year && view === 'months' ? (
        <Pressable onPress={() => setYear(null)} style={[st.row, { alignSelf: 'flex-start', marginTop: 8, borderRadius: 50, backgroundColor: '#EAE8F8', paddingHorizontal: 10, paddingVertical: 4 }]}>
          <Txt k="labelMedium" color={Brand.Blue}>{year} ✕</Txt>
        </Pressable>
      ) : null}
      <Gap h={6} />
      {view === 'years' ? (
        !objs(d, 'years').length ? <Txt color={Brand.Muted}>No bookings yet.</Txt> : objs(d, 'years').map((y, i) => (
          <Pressable key={str(y, 'year')} onPress={() => { setYear(str(y, 'year')); setView('months'); }} style={({ pressed }) => [st.row, { paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: '#E2E8F0', backgroundColor: pressed ? '#E8E8F8' : 'transparent' }]}>
            <View style={{ width: 54, height: 40, borderRadius: 12, backgroundColor: '#EAE8F8', alignItems: 'center', justifyContent: 'center' }}><Txt k="titleSmall" color={Brand.Blue}>{str(y, 'year')}</Txt></View>
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Txt k="titleSmall">{money(num(y, 'gross') || 0)}</Txt>
              <Txt k="labelSmall" color={Brand.Muted}>{int(y, 'bookings')} booking{int(y, 'bookings') === 1 ? '' : 's'} · {int(y, 'months')} month{int(y, 'months') === 1 ? '' : 's'} · fees {money((num(y, 'fee') || 0) + (num(y, 'commission') || 0) + (num(y, 'other') || 0))}</Txt>
            </View>
            {amounts(y)}
            <Icon name="chevron-right" size={18} color={Brand.Muted} />
          </Pressable>
        ))
      ) : !months.length ? <Txt color={Brand.Muted}>No bookings yet.</Txt> : months.map((x, i) => (
        <Pressable key={str(x, 'month')} onPress={() => setMonth(x)} style={({ pressed }) => [st.row, { paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderTopColor: '#E2E8F0', backgroundColor: pressed ? '#E8E8F8' : 'transparent' }]}>
          <View style={{ width: 54, alignItems: 'center' }}><Txt k="titleSmall">{text(x, 'label').split(' ')[0]}</Txt><Txt k="labelSmall" color={Brand.Muted}>{str(x, 'year')}</Txt></View>
          <View style={{ flex: 1, marginLeft: 6 }}>
            <Txt k="titleSmall">{money(num(x, 'gross') || 0)}</Txt>
            <Txt k="labelSmall" color={Brand.Muted}>{int(x, 'bookings')} booking{int(x, 'bookings') === 1 ? '' : 's'}{int(x, 'upcoming') ? ` · ${int(x, 'upcoming')} not checked out` : ''}</Txt>
          </View>
          {amounts(x)}
          <Icon name="chevron-right" size={18} color={Brand.Muted} />
        </Pressable>
      ))}
      <Txt k="labelSmall" color={Brand.Muted} style={{ marginTop: 8 }}>{text(d, 'note')}</Txt>
      <Sheet open={!!month} onClose={() => setMonth(null)} title={month ? `Statement · ${text(month, 'label')}` : ''}>
        {!m.data ? <Loading /> : (
          <View>
            {(() => { const sm = obj(m.data, 'sum') || {}; const line = (lb: string, v: number | null | undefined, bold?: boolean, color?: string) => (
              <View style={[st.row, { paddingVertical: 5 }]}><Txt k="bodyMedium" color={Brand.InkSoft} style={{ flex: 1 }}>{lb}</Txt><Txt k="bodyMedium" bold={bold} color={color}>{money(v || 0)}</Txt></View>
            ); return (
              <View style={{ borderRadius: 18, backgroundColor: '#E8E8F8', padding: 12 }}>
                {line('Booking value', num(sm, 'gross'), true)}
                {line('Paid online (to TripArro)', num(sm, 'online'))}
                {line('Collected by you', num(sm, 'you_got'))}
                {line('Service fee', num(sm, 'fee'))}
                {line('Commission', num(sm, 'commission'))}
                {(num(sm, 'other') || 0) > 0 ? line('GST & agent', num(sm, 'other')) : null}
                {(num(sm, 'owed') || 0) > 0 ? line(`You owe TripArro${(num(sm, 'owed_paid') || 0) > 0 ? ` (paid ${money(num(sm, 'owed_paid'))})` : ''}`, num(sm, 'owed'), true, (num(sm, 'owed_unpaid') || 0) > 0 ? Brand.Danger : undefined) : null}
                {(num(sm, 'get') || 0) > 0 ? line('TripArro pays you', num(sm, 'get'), true, Brand.TealDark) : null}
              </View>
            ); })()}
            <Gap h={10} />
            {objs(m.data, 'rows').map((b, i) => (
              <View key={text(b, 'ref') + i} style={{ paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: '#E2E8F0' }}>
                <View style={st.row}>
                  <Txt k="titleSmall" style={{ flex: 1 }} numberOfLines={1}>{text(b, 'guest')}{bool(b, 'cancelled') ? ' · cancelled' : ''}</Txt>
                  <Txt k="titleSmall">{money(num(b, 'total') || 0)}</Txt>
                </View>
                <Txt k="labelSmall" color={Brand.Muted} numberOfLines={1}>{text(b, 'ref')} · {text(b, 'listing')} · {shortDate(str(b, 'check_in'))} → {shortDate(str(b, 'check_out'))}</Txt>
                <View style={[st.row, { marginTop: 4, gap: 8, flexWrap: 'wrap' }]}>
                  <Txt k="labelSmall" color={Brand.InkSoft}>Online {money(num(b, 'online') || 0)} · you got {money(num(b, 'you_got') || 0)} · fees {money((num(b, 'fee') || 0) + (num(b, 'commission') || 0) + (num(b, 'other') || 0))}</Txt>
                  <View style={{ borderRadius: 50, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: /overdue|unpaid/i.test(text(b, 'label')) ? '#EAE7F8' : /paid|payout/i.test(text(b, 'label')) ? '#E5FAF8' : '#E7EDF9' }}>
                    <Txt k="labelSmall" color={/overdue|unpaid/i.test(text(b, 'label')) ? Brand.Danger : /paid|payout/i.test(text(b, 'label')) ? '#21784D' : Brand.InkSoft}>{text(b, 'label')}</Txt>
                  </View>
                </View>
              </View>
            ))}
            {!objs(m.data, 'rows').length ? <Txt color={Brand.Muted}>No bookings this month.</Txt> : null}
          </View>
        )}
      </Sheet>
    </Card>
  );
}

/** The insights at the top of Money (host, resort owner, admin). */
/**
 * TripArro commission, unpaid only, month by month — from stays that have checked out. Each month is due by its last day
 * (the website's rule): after that it is overdue, Pay on Property turns off, and some days later the listings are hidden.
 */
export function CommissionDue({ c, onPaid }: { c: J | null; onPaid?: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!c) return null;
  const owed = num(c, 'owed') || 0; const overdue = num(c, 'overdue') || 0;
  const level = text(c, 'level'); const months = objs(c, 'months');
  const pay = async () => {
    setPaying(true); setErr(null);
    try { openPayment(await Api.post('hostapp/dues/pay', {}), 'Pay commission'); onPaid?.(); } catch (e) { setErr(errorText(e)); }
    setPaying(false);
  };
  const bad = level === 'warn' || level === 'suspend';
  const head = bad ? ['#8E1230', '#C8102E', '#FF3B3B'] : owed > 0 ? ['#0B1D38', '#14305E', '#8E1230'] : ['#0E7A4F', '#13945A', '#2BB673'];
  return (
    <View style={{ borderRadius: 22, overflow: 'hidden', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E6E9EF', shadowColor: '#0B1D38', shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 3 }}>
      <LinearGradient colors={head as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 16 }}>
        <View style={st.row}>
          <Icon name={bad ? 'warning' : owed > 0 ? 'receipt-long' : 'verified'} size={20} color="#FFFFFF" />
          <Txt k="labelLarge" bold color="#FFFFFF" style={{ marginLeft: 6, flex: 1 }}>TripArro commission{owed > 0 ? ' · unpaid' : ''}</Txt>
        </View>
        <Txt k="headlineMedium" bold color="#FFFFFF" style={{ marginTop: 6 }}>{owed > 0 ? money(owed) : 'All paid'}</Txt>
        <Txt k="bodySmall" color="rgba(255,255,255,0.88)">
          {level === 'suspend' ? `Overdue since ${shortDate(str(c, 'since'))} — your listings are hidden until it is paid.`
            : level === 'warn' ? `${money(overdue)} overdue since ${shortDate(str(c, 'since'))}. Pay by ${shortDate(str(c, 'suspend_on'))} or your listings are hidden.`
            : owed > 0 ? `Due by ${shortDate(str(c, 'month_end'))} — for stays that checked out this month.`
            : 'Nothing to pay. Commission shows here month by month after each stay checks out.'}
        </Txt>
        {str(c, 'locked_online') ? <Txt k="labelSmall" bold color="#FFE3E6" style={{ marginTop: 4 }}>Pay on Property is off until it is paid (at least until {shortDate(str(c, 'locked_online'))}).</Txt> : null}
      </LinearGradient>
      {months.length ? (
        <View style={{ paddingHorizontal: 14, paddingTop: 6 }}>
          {months.map((m) => {
            const isOpen = open === text(m, 'ym'); const late = bool(m, 'overdue');
            return (
              <View key={text(m, 'ym')} style={{ borderBottomWidth: 1, borderBottomColor: '#EEF0F4' }}>
                <Pressable onPress={() => setOpen(isOpen ? null : text(m, 'ym'))} accessibilityRole="button" accessibilityState={{ expanded: isOpen }} style={[st.row, { paddingVertical: 12 }]}>
                  <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: late ? '#FFE5E8' : '#EEF2F8', alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name={late ? 'event-busy' : 'event'} size={20} color={late ? '#C8102E' : '#14305E'} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Txt k="titleSmall">{text(m, 'label')}</Txt>
                    <Txt k="labelSmall" color={late ? '#C8102E' : Brand.Muted} bold={late}>{late ? `Overdue · was due ${shortDate(str(m, 'due_on'))}` : `Due by ${shortDate(str(m, 'due_on'))}`} · {int(m, 'bookings')} stay{int(m, 'bookings') === 1 ? '' : 's'}</Txt>
                  </View>
                  <Txt k="titleMedium" bold color={late ? '#C8102E' : Brand.Ink}>{money(num(m, 'owed') || 0)}</Txt>
                  <Icon name={isOpen ? 'expand-less' : 'expand-more'} size={20} color={Brand.Muted} />
                </Pressable>
                {isOpen ? (
                  <View style={{ paddingBottom: 10, gap: 6 }}>
                    {objs(m, 'lines').map((b, i) => (
                      <View key={i} style={{ borderRadius: 12, backgroundColor: '#F7F8FB', padding: 10 }}>
                        <View style={st.row}>
                          <Txt k="labelLarge" bold style={{ flex: 1 }} numberOfLines={1}>{text(b, 'title') || 'Booking'}</Txt>
                          <Txt k="labelLarge" bold>{money(num(b, 'owed') || 0)}</Txt>
                        </View>
                        <Txt k="labelSmall" color={Brand.Muted}>{text(b, 'ref')} · checked out {shortDate(str(b, 'check_out'))}</Txt>
                        <Txt k="labelSmall" color={Brand.InkSoft}>Commission {money(num(b, 'commission') || 0)} · service fee {money(num(b, 'fee') || 0)}{(num(b, 'gst') || 0) > 0 ? ` · GST ${money(num(b, 'gst') || 0)}` : ''}{(num(b, 'online') || 0) > 0 ? ` − paid online ${money(num(b, 'online') || 0)}` : ''}</Txt>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}
      {owed > 0 ? (
        <View style={{ padding: 14 }}>
          <PrimaryButton text={`Pay ${money(owed)} now`} icon="lock" loading={paying} onPress={pay} />
          <Txt k="labelSmall" color={Brand.Muted} center style={{ marginTop: 6 }}>🔒 UPI, card or net banking · a settlement invoice is emailed to you</Txt>
          {err ? <Notice text={err} tone="bad" style={{ marginTop: 8 }} /> : null}
        </View>
      ) : null}
    </View>
  );
}

export function MoneyInsights({ owe, role, commission }: { owe: number; role: string; commission?: J | null }) {
  const l = useLoader(() => Api.get('hostapp/insights'));
  const d = l.data;
  if (!d) return l.loading ? <Loading /> : <ErrorBox message={l.error || 'Could not load your numbers.'} onRetry={l.reload} />;
  const admin = role === 'admin';
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1, borderRadius: 20, backgroundColor: '#E8F7EF', borderWidth: 1, borderColor: '#CDEBDC', padding: 14 }}>
          <Txt k="labelMedium" color="#21784D">{admin ? 'Paid to hosts' : (num(d, 'ota_earn') || 0) > 0 ? 'You earned (TripArro + OTA)' : 'You earned from TripArro'}</Txt>
          <Txt k="headlineSmall" color="#21784D">{money(num(d, 'earn_total') || 0)}</Txt>
          <Txt k="labelSmall" color="#3F7F5E">after stays so far{num(d, 'upcoming_payout') ? ` · ${money(num(d, 'upcoming_payout'))} coming` : ''}</Txt>
          {(num(d, 'cohost_total') || 0) > 0 ? <Txt k="labelSmall" color="#3F7F5E" style={{ marginTop: 4 }}>after {money(num(d, 'cohost_total'))} co-host commission</Txt> : null}
          {(num(d, 'ota_earn') || 0) > 0 || (int(d, 'ota_missing') || 0) > 0 ? (
            <Txt k="labelSmall" color="#3F7F5E" style={{ marginTop: 4 }}>
              {(num(d, 'ota_earn') || 0) > 0 ? `incl. ${money(num(d, 'ota_earn'))} from OTA bookings` : 'OTA bookings: no amounts entered yet'}
              {(int(d, 'ota_missing') || 0) > 0 ? ` · ${int(d, 'ota_missing')} without amount (not counted)` : ''}
            </Txt>
          ) : null}
        </View>
        <View style={{ flex: 1, borderRadius: 20, backgroundColor: '#EAE8F8', padding: 14 }}>
          <Txt k="labelMedium" color={Brand.Coral}>{admin ? 'Commission earned' : 'TripArro commission so far'}</Txt>
          <Txt k="headlineSmall" color={Brand.BlueDark}>{money(num(d, 'commission_total') || 0)}</Txt>
          <Txt k="labelSmall" color={Brand.Blue}>{admin ? `+ ${money(num(d, 'fees_total') || 0)} guest fees` : 'on completed stays'}</Txt>
        </View>
      </View>
      {['host', 'resort'].includes(role) ? <CommissionDue c={commission ?? null} /> : null}
      {['host', 'resort'].includes(role) ? <Statement /> : null}
      <MonthBars months={objs(d, 'months')} byCheckout={bool(d, 'by_checkout')} />
      <Visitors v={obj(d, 'visitors') || {}} />
      {bool(d, 'can_report') && role !== 'admin' ? <ReportCard email={str(d, 'email')} /> : null}
      {bool(d, 'can_report') && ['host', 'admin'].includes(role) ? <OtaReportCard email={str(d, 'email')} /> : null}
      {['host', 'resort'].includes(role) ? (
        <Press onPress={() => Nav.navigate('hostads')} style={[st.row, { borderRadius: 20, backgroundColor: '#F9F7E6', padding: 14 }]}>
          <Txt style={{ fontSize: 26 }}>📣</Txt>
          <View style={{ flex: 1, marginLeft: 10 }}><Txt k="titleSmall" color="#826217">Advertise a listing</Txt><Txt k="bodySmall" color="#826917">Show first in search and on the home page — pay in the app.</Txt></View>
          <Icon name="chevron-right" color="#826917" />
        </Press>
      ) : null}
    </View>
  );
}

/** "hostmoney": Money on its own (where the payment page comes back to). */
export function HostMoneyScreen() {
  const p = useParams();
  const l = useLoader(() => Api.get('hostapp/money'));
  const owe = num((objs(l.data, 'cards').find((c) => /owe TripArro/i.test(text(c, 'label'))) || {}) as J, 'amount') || 0;
  return (
    <View style={{ flex: 1 }}>
      <ColorHeader title="Money" sub="Earnings, commission and reports" onBack={Nav.back} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: DOCK_SPACE }}>
        {p.paid ? <><Notice tone="ok" text={`Thank you — payment ${p.paid} is being confirmed. It shows here once the bank confirms it.`} /><Gap /></> : null}
        <ThisMonthCard />
        <MoneyInsights owe={owe} role={text(l.data, 'role')} commission={obj(l.data, 'commission')} />
      </ScrollView>
    </View>
  );
}

/** "hostads": advertise a listing (Sponsored) and pay for it in the app. */
export function HostAdsScreen() {
  const p = useParams();
  const [tick, setTick] = useState(0);
  const l = useLoader(() => Api.get('hostapp/ads'), [tick]);
  const d = l.data;
  const [listing, setListing] = useState(0);
  const [days, setDays] = useState('7');
  const [start, setStart] = useState(today());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<[string, boolean] | null>(null);
  const ls = objs(d, 'listings');
  const pick = listing || int(ls[0], 'id');
  const n = Math.max(0, Math.min(int(d, 'max_days', 30), parseInt(days, 10) || 0));
  const total = n * (num(d, 'rate') || 0);
  const go = async () => {
    setBusy(true); setMsg(null);
    try {
      const r = await Api.post('hostapp/ads', { listing: pick, days: n, start });
      if (bool(r, 'live')) { setMsg([text(r, 'message', 'Your ad is live.'), true]); setTick((t) => t + 1); }
      else openPayment(r, 'Pay for your ad');
    } catch (e) { setMsg([errorText(e), false]); }
    setBusy(false);
  };
  return (
    <View style={{ flex: 1 }}>
      <ColorHeader title="Advertise" sub="Sponsored: first in search and on the home page" onBack={Nav.back} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: DOCK_SPACE }}>
        {p.ad ? <><Notice tone="info" text={`Ad ${p.ad}: the payment is being confirmed — it goes live as soon as it is.`} /><Gap /></> : null}
        {!d && l.loading ? <Loading /> : !d ? <ErrorBox message={l.error || 'Could not load advertising.'} onRetry={l.reload} /> : !bool(d, 'enabled') ? <Notice text="Advertising is switched off at the moment." /> : (
          <>
            <Card padding={14}>
              <Txt k="titleMedium">📣 New ad</Txt>
              <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 2 }}>{text(d, 'about')}</Txt>
              <Gap h={10} />
              <Txt k="labelLarge">Listing</Txt>
              <View style={{ gap: 6, marginTop: 6 }}>
                {ls.map((x) => (
                  <Pressable key={int(x, 'id')} onPress={() => setListing(int(x, 'id'))} style={[st.row, { borderRadius: 14, borderWidth: 1.5, borderColor: pick === int(x, 'id') ? Brand.Blue : Brand.Line, padding: 10, backgroundColor: pick === int(x, 'id') ? '#EAE8F8' : '#FFFFFF' }]}>
                    <Icon name={pick === int(x, 'id') ? 'radio-button-checked' : 'radio-button-unchecked'} size={20} color={pick === int(x, 'id') ? Brand.Blue : Brand.Muted} />
                    <Txt k="bodyMedium" style={{ flex: 1, marginLeft: 8 }} numberOfLines={1}>{text(x, 'title')}</Txt>
                  </Pressable>
                ))}
              </View>
              <Gap h={10} />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}><Field label={`Days (1–${int(d, 'max_days', 30)})`} value={days} onChange={(v) => setDays(v.replace(/\D/g, '').slice(0, 3))} keyboard="number-pad" /></View>
                <View style={{ flex: 1 }}><Field label="Starts (YYYY-MM-DD)" value={start} onChange={(v) => setStart(v.replace(/[^\d-]/g, '').slice(0, 10))} /></View>
              </View>
              <View style={[st.row, { marginTop: 10, borderRadius: 14, backgroundColor: '#F9F7E6', padding: 12 }]}>
                <Txt k="bodyMedium" style={{ flex: 1 }}>{n} day{n === 1 ? '' : 's'} × {money(num(d, 'rate') || 0)}</Txt>
                <Txt k="titleMedium">{money(total)}</Txt>
              </View>
              <Gap h={10} />
              <PrimaryButton text={total > 0 ? `Pay ${money(total)} & go live` : 'Start the ad'} icon="campaign" loading={busy} disabled={!pick || n < 1} onPress={go} />
              <Txt k="labelSmall" color={Brand.Muted} center style={{ marginTop: 6 }}>🔒 Secure payment by Razorpay · UPI, cards, net banking</Txt>
              {msg ? <Notice text={msg[0]} tone={msg[1] ? 'ok' : 'bad'} style={{ marginTop: 8 }} /> : null}
            </Card>
            <Gap />
            <Txt k="titleMedium">Your ads</Txt>
            <Gap h={6} />
            {!objs(d, 'ads').length ? <Txt color={Brand.Muted}>No ads yet.</Txt> : objs(d, 'ads').map((a, i) => (
              <Appear key={text(a, 'ref')} index={i} style={{ marginBottom: 8 }}>
                <Card padding={12}>
                  <View style={st.row}>
                    <View style={{ flex: 1 }}><Txt k="titleSmall" numberOfLines={1}>{text(a, 'title')}</Txt><Txt k="labelSmall" color={Brand.Muted}>{text(a, 'ref')} · {shortDate(str(a, 'start'))} → {shortDate(str(a, 'end'))} · {money(num(a, 'amount') || 0)}</Txt></View>
                    <View style={{ borderRadius: 50, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: text(a, 'state') === 'live' ? '#E5FAF8' : text(a, 'state') === 'pending' ? '#F9F7E6' : '#E7EDF9' }}>
                      <Txt k="labelSmall" color={text(a, 'state') === 'live' ? '#21784D' : text(a, 'state') === 'pending' ? '#826917' : Brand.InkSoft}>{text(a, 'label') || text(a, 'state')}</Txt>
                    </View>
                  </View>
                </Card>
              </Appear>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}
