/*
 * Host money in the app: what you earned through TripArro, TripArro's commission so far, revenue by month, visitors to
 * your listings, the report by email, paying the commission online (Razorpay) — and advertising a listing.
 */
import React, { useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Api, errorText } from '../core/api';
import { AppState, useLoader } from '../core/state';
import { J, bool, int, num, obj, objs, str, text } from '../core/json';
import { Brand } from '../theme';
import { Appear, Card, ColorHeader, ErrorBox, Gap, Icon, Loading, Notice, OutlineButton, Press, PrimaryButton, Txt, money, shortDate, st, today } from '../ui/kit';
import { Field } from '../ui/inputs';
import { Nav, useParams } from '../nav';
import { DOCK_SPACE } from '../ui/dock';

/** Open the payment page for a form the website prepared (Razorpay / PayU). */
export function openPayment(r: J, title: string) {
  AppState.set({ payment: { action: text(r, 'action'), fields: obj(r, 'fields') || {}, title: text(r, 'title', title) } });
  Nav.navigate('pay');
}

const shortMoney = (n: number) => (n >= 100000 ? '₹' + (n / 100000).toFixed(n % 100000 ? 1 : 0) + 'L' : n >= 1000 ? '₹' + (n / 1000).toFixed(n % 1000 ? 1 : 0) + 'k' : '₹' + Math.round(n));

/** Bars for the months: revenue, your earnings or bookings. */
function MonthBars({ months }: { months: J[] }) {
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
          <Pressable key={k} onPress={() => setWhat(k)} style={{ borderRadius: 50, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: what === k ? Brand.Blue : '#F6F1EF' }}>
            <Txt k="labelMedium" color={what === k ? '#fff' : Brand.InkSoft}>{l}</Txt>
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
                <View style={{ height: Math.max(3, (v / max) * 110), borderRadius: 7, backgroundColor: future ? '#F6C9C4' : cur ? Brand.Blue : '#F08A7E' }} />
              </View>
              <Txt k="labelSmall" color={cur ? Brand.Blue : Brand.Muted} style={{ marginTop: 4, fontSize: 10 }}>{text(m, 'label')}</Txt>
            </View>
          );
        })}
      </ScrollView>
      <Txt k="labelSmall" color={Brand.Muted} style={{ marginTop: 8 }}>By check-in month · confirmed bookings · light bars are booked months ahead.</Txt>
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
        {days.map((d) => <View key={str(d, 'day')} style={{ flex: 1, height: Math.max(2, (int(d, 'visitors') / max) * 54), borderRadius: 3, backgroundColor: int(d, 'visitors') ? '#7BC8A4' : '#EEE7E4' }} />)}
      </View>
      {objs(v, 'top').length ? <>
        <Gap h={10} />
        {objs(v, 'top').slice(0, 5).map((t, i) => (
          <View key={i} style={[st.row, { paddingVertical: 6, borderTopWidth: i ? 1 : 0, borderTopColor: '#F3E9E5' }]}>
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
          <Pressable key={k} onPress={() => setPeriod(k)} style={{ borderRadius: 50, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: period === k ? Brand.Blue : '#F6F1EF' }}>
            <Txt k="labelMedium" color={period === k ? '#fff' : Brand.InkSoft}>{l}</Txt>
          </Pressable>
        ))}
      </View>
      <Gap h={10} />
      <PrimaryButton text="Make & email the report" icon="mail" loading={busy} onPress={send} />
      {msg ? <Notice text={msg[0]} tone={msg[1] ? 'ok' : 'bad'} style={{ marginTop: 8 }} /> : null}
    </Card>
  );
}

/** The insights at the top of Money (host, resort owner, admin). */
export function MoneyInsights({ owe, role }: { owe: number; role: string }) {
  const l = useLoader(() => Api.get('hostapp/insights'));
  const d = l.data;
  const [paying, setPaying] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const pay = async () => {
    setPaying(true); setErr(null);
    try { openPayment(await Api.post('hostapp/dues/pay', {}), 'Pay commission'); } catch (e) { setErr(errorText(e)); }
    setPaying(false);
  };
  if (!d) return l.loading ? <Loading /> : <ErrorBox message={l.error || 'Could not load your numbers.'} onRetry={l.reload} />;
  const admin = role === 'admin';
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1, borderRadius: 20, backgroundColor: '#E3F5EC', padding: 14 }}>
          <Txt k="labelMedium" color="#0B6B3A">{admin ? 'Paid to hosts' : 'You earned from TripArro'}</Txt>
          <Txt k="headlineSmall" color="#0B6B3A">{money(num(d, 'earn_total') || 0)}</Txt>
          <Txt k="labelSmall" color="#2E7D57">after stays so far{num(d, 'upcoming_payout') ? ` · ${money(num(d, 'upcoming_payout'))} coming` : ''}</Txt>
        </View>
        <View style={{ flex: 1, borderRadius: 20, backgroundColor: '#FFF1EE', padding: 14 }}>
          <Txt k="labelMedium" color={Brand.BlueDark}>{admin ? 'Commission earned' : 'TripArro commission so far'}</Txt>
          <Txt k="headlineSmall" color={Brand.BlueDark}>{money(num(d, 'commission_total') || 0)}</Txt>
          <Txt k="labelSmall" color={Brand.Blue}>{admin ? `+ ${money(num(d, 'fees_total') || 0)} guest fees` : 'on completed stays'}</Txt>
        </View>
      </View>
      {owe > 0 && ['host', 'resort'].includes(role) ? (
        <Card padding={14}>
          <View style={st.row}>
            <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: '#E8F0FF', alignItems: 'center', justifyContent: 'center' }}><Icon name="account-balance-wallet" color="#2B59C3" /></View>
            <View style={{ flex: 1, marginLeft: 10 }}><Txt k="titleSmall">Pay TripArro {money(owe)}</Txt><Txt k="bodySmall" color={Brand.Muted}>Commission & fees from stays guests paid you at the property — UPI, card or net banking.</Txt></View>
          </View>
          <Gap h={10} />
          <PrimaryButton text={`Pay ${money(owe)} securely`} icon="lock" loading={paying} onPress={pay} />
          <Txt k="labelSmall" color={Brand.Muted} center style={{ marginTop: 6 }}>🔒 Secure payment by Razorpay</Txt>
          {err ? <Notice text={err} tone="bad" style={{ marginTop: 8 }} /> : null}
        </Card>
      ) : null}
      <MonthBars months={objs(d, 'months')} />
      <Visitors v={obj(d, 'visitors') || {}} />
      {bool(d, 'can_report') && role !== 'admin' ? <ReportCard email={str(d, 'email')} /> : null}
      {['host', 'resort'].includes(role) ? (
        <Press onPress={() => Nav.navigate('hostads')} style={[st.row, { borderRadius: 20, backgroundColor: '#FFF6D6', padding: 14 }]}>
          <Txt style={{ fontSize: 26 }}>📣</Txt>
          <View style={{ flex: 1, marginLeft: 10 }}><Txt k="titleSmall" color="#4A3400">Advertise a listing</Txt><Txt k="bodySmall" color="#6B5200">Show first in search and on the home page — pay in the app.</Txt></View>
          <Icon name="chevron-right" color="#6B5200" />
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
        <MoneyInsights owe={owe} role={text(l.data, 'role')} />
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
                  <Pressable key={int(x, 'id')} onPress={() => setListing(int(x, 'id'))} style={[st.row, { borderRadius: 14, borderWidth: 1.5, borderColor: pick === int(x, 'id') ? Brand.Blue : Brand.Line, padding: 10, backgroundColor: pick === int(x, 'id') ? '#FFF4F2' : '#fff' }]}>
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
              <View style={[st.row, { marginTop: 10, borderRadius: 14, backgroundColor: '#FFF6D6', padding: 12 }]}>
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
                    <View style={{ borderRadius: 50, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: text(a, 'state') === 'live' ? '#E3F5EC' : text(a, 'state') === 'pending' ? '#FFF6D6' : '#F3EFED' }}>
                      <Txt k="labelSmall" color={text(a, 'state') === 'live' ? '#0B6B3A' : text(a, 'state') === 'pending' ? '#6B5200' : Brand.InkSoft}>{text(a, 'label') || text(a, 'state')}</Txt>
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
