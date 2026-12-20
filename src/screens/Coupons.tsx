/**
 * Coupon codes — hosts (their stays), resort owners (their resorts) and the admin.
 * The admin makes a code for one host (that host pays the discount) or a TripArro code for every stay and resort:
 * TripArro pays it, the host's payout does not change, and it is never more than TripArro earns on the booking.
 * Server: api/host/coupons (the same rules as the website's Coupon codes page).
 */
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Switch, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Api, errorText } from '../core/api';
import { useLoader } from '../core/state';
import { J, bool, int, num, obj, objs, str, text } from '../core/json';
import { Brand } from '../theme';
import { ColorHeader, EmptyBox, ErrorBox, Gap, Icon, Loading, Notice, PrimaryButton, Txt, money, plural, shareLink, shortDate, st } from '../ui/kit';
import { Choice, Field, Segmented } from '../ui/inputs';
import { Sheet, copyText } from '../ui/sheets';
import { Nav } from '../nav';
import { DOCK_SPACE } from '../ui/dock';

const RED = ['#C8102E', '#E12435', '#FF5A4E'] as const;
const NAVY = ['#0B1D38', '#14305E'] as const;
const card = { backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E9EDF3', shadowColor: '#0B1D38', shadowOpacity: 0.07, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 2 } as const;
const TONE: Record<string, [string, string]> = { on: ['#E7F6EC', '#13723A'], soon: ['#FFF4E0', '#9A5B00'], off: ['#EEF1F5', '#5D6A78'] };

type Form = Record<string, string | number>;
const asForm = (j: J | null): Form => {
  const f: Form = {};
  Object.entries((j || {}) as Record<string, unknown>).forEach(([k, v]) => { f[k] = typeof v === 'number' ? v : v == null ? '' : String(v); });
  return f;
};

export function CouponsScreen() {
  const l = useLoader(() => Api.get('host/coupons'), []);
  const d = l.data;
  const isAdmin = bool(d, 'is_admin');
  const [items, setItems] = useState<J[] | null>(null);
  const list = items ?? objs(d, 'items');
  const [edit, setEdit] = useState<Form | null>(null);
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState('');

  const reload = async () => { try { const r = await Api.get('host/coupons'); setItems(objs(r, 'items')); } catch { /* keep the list */ } };
  const change = async (c: J, act: 'toggle' | 'delete') => {
    setBusy(act + int(c, 'id')); setMsg(null);
    try { const r = await Api.post(`host/coupons/${int(c, 'id')}/${act}`, {}); setMsg({ t: text(r, 'message'), ok: true }); await reload(); }
    catch (e) { setMsg({ t: errorText(e), ok: false }); }
    finally { setBusy(''); }
  };
  const openEdit = async (c: J | null) => {
    if (!c) { setEdit(asForm(obj(d, 'defaults'))); return; }
    try { const r = await Api.get(`host/coupons/${int(c, 'id')}`); setEdit(asForm(obj(r, 'form'))); }
    catch (e) { setMsg({ t: errorText(e), ok: false }); }
  };
  const live = list.filter((c) => text(c, 'tone') !== 'off').length;

  return (
    <View style={{ flex: 1, backgroundColor: '#F6F8FB' }}>
      <ColorHeader title="Coupon codes" sub={isAdmin ? 'Codes for hosts, and TripArro codes for every stay' : 'Offer codes for your guests'} onBack={Nav.back} />
      {!d && l.loading ? <Loading /> : !d ? <ErrorBox message={l.error || 'Could not load your coupon codes.'} onRetry={l.reload} /> : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: DOCK_SPACE + 70 }}>
          <View style={[card, st.row, { padding: 14, gap: 12 }]}>
            <LinearGradient colors={RED} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}><Icon name="local-offer" color="#FFFFFF" /></LinearGradient>
            <View style={{ flex: 1 }}>
              <Txt k="titleSmall">{plural(live, 'live code')} · {plural(list.length, 'code')} in all</Txt>
              <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 2 }}>{isAdmin
                ? 'TripArro codes are paid by TripArro (never from the host’s payout, and never more than TripArro earns on the booking). Host codes come out of that host’s payout.'
                : 'Guests type the code when they book. You give the offer, so it comes out of your payout.'}</Txt>
            </View>
          </View>
          <Gap h={12} />
          {msg ? <><Notice text={msg.t} tone={msg.ok ? 'ok' : 'bad'} /><Gap h={10} /></> : null}
          {!list.length ? <EmptyBox icon="local-offer" title="No coupon codes yet" text="Make a code and share it with guests on WhatsApp." action="New coupon code" onAction={() => openEdit(null)} /> : null}
          {list.map((c) => <Ticket key={int(c, 'id')} c={c} admin={isAdmin} busy={busy} onEdit={() => openEdit(c)} onChange={(a) => change(c, a)} />)}
        </ScrollView>
      )}
      {d ? (
        <Pressable onPress={() => openEdit(null)} accessibilityRole="button" accessibilityLabel="New coupon code"
          style={{ position: 'absolute', right: 18, bottom: DOCK_SPACE - 40, borderRadius: 30, overflow: 'hidden', shadowColor: '#C8102E', shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 6 }}>
          <LinearGradient colors={RED} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[st.row, { paddingHorizontal: 20, paddingVertical: 14, gap: 8 }]}>
            <Icon name="add" color="#FFFFFF" /><Txt k="labelLarge" bold color="#FFFFFF">New coupon code</Txt>
          </LinearGradient>
        </Pressable>
      ) : null}
      {edit && d ? <EditSheet d={d} start={edit} onClose={() => setEdit(null)} onSaved={(m) => { setEdit(null); setMsg({ t: m, ok: true }); reload(); }} /> : null}
    </View>
  );
}

function Ticket({ c, admin, busy, onEdit, onChange }: { c: J; admin: boolean; busy: string; onEdit: () => void; onChange: (a: 'toggle' | 'delete') => void }) {
  const [bg, fg] = TONE[text(c, 'tone')] || TONE.off;
  const off = text(c, 'tone') === 'off';
  const trip = bool(c, 'triparro');
  const rules = [
    num(c, 'min_total') ? 'Min. ' + money(num(c, 'min_total')) : '',
    str(c, 'starts_on') || str(c, 'ends_on') ? `${str(c, 'starts_on') ? shortDate(str(c, 'starts_on')) : 'Now'} – ${str(c, 'ends_on') ? shortDate(str(c, 'ends_on')) : 'no end'}` : '',
    `${int(c, 'used')}${num(c, 'max_uses') ? ' / ' + int(c, 'max_uses') : ''} used`,
    bool(c, 'once_per_guest') ? 'Once per guest' : '',
  ].filter(Boolean);
  const share = () => shareLink(`🏷️ Use code ${text(c, 'code')} for ${text(c, 'offer')} on TripArro`, str(c, 'share_url') || '');
  return (
    <View style={[card, { flexDirection: 'row', marginBottom: 12, overflow: 'hidden', opacity: off ? 0.72 : 1 }]}>
      <LinearGradient colors={trip ? NAVY : RED} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ width: 88, alignItems: 'center', justifyContent: 'center', paddingVertical: 14 }}>
        <Txt bold color="#FFFFFF" style={{ fontSize: 22, lineHeight: 26 }} numberOfLines={1} adjustsFontSizeToFit>{text(c, 'big')}</Txt>
        <Txt k="labelSmall" color="rgba(255,255,255,0.85)">{text(c, 'big_sub')}</Txt>
        <View style={{ position: 'absolute', right: -7, top: -7, width: 14, height: 14, borderRadius: 7, backgroundColor: '#F6F8FB' }} />
        <View style={{ position: 'absolute', right: -7, bottom: -7, width: 14, height: 14, borderRadius: 7, backgroundColor: '#F6F8FB' }} />
      </LinearGradient>
      <View style={{ flex: 1, padding: 12 }}>
        <View style={[st.row, { gap: 6, flexWrap: 'wrap' }]}>
          <Pressable onPress={() => copyText(text(c, 'code'))} accessibilityLabel={'Copy code ' + text(c, 'code')} style={[st.row, { gap: 4, borderWidth: 1, borderStyle: 'dashed', borderColor: '#B8C2D0', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }]}>
            <Txt k="labelLarge" bold style={{ letterSpacing: 1.2 }}>{text(c, 'code')}</Txt><Icon name="content-copy" size={14} color={Brand.Muted} />
          </Pressable>
          <View style={{ backgroundColor: bg, borderRadius: 20, paddingHorizontal: 8, paddingVertical: 2 }}><Txt k="labelSmall" bold color={fg}>{text(c, 'state')}</Txt></View>
          {admin ? <View style={{ backgroundColor: trip ? '#E8EEF8' : '#FDE8EB', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 2 }}><Txt k="labelSmall" bold color={trip ? '#14305E' : '#A50E26'}>{trip ? 'TripArro pays' : 'Host pays'}</Txt></View> : null}
          {bool(c, 'public') ? <View style={{ backgroundColor: '#FFF4E0', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 2 }}><Txt k="labelSmall" bold color="#9A5B00">Special offer</Txt></View> : null}
        </View>
        <Txt k="bodyMedium" semi style={{ marginTop: 6 }} numberOfLines={2}>{text(c, 'offer')} · {text(c, 'for')}</Txt>
        <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 2 }}>{rules.join('  ·  ')}</Txt>
        {int(c, 'used') > 0 ? <Txt k="bodySmall" color="#13723A" style={{ marginTop: 2 }}>Guests saved {money(num(c, 'saved'))} on {money(num(c, 'revenue'))} of bookings</Txt> : null}
        <View style={[st.row, { gap: 6, marginTop: 10, flexWrap: 'wrap' }]}>
          <Mini icon="share" text="Share" onPress={share} />
          <Mini icon="edit" text="Edit" onPress={onEdit} />
          <Mini icon={bool(c, 'active') ? 'pause-circle-outline' : 'play-circle-outline'} text={bool(c, 'active') ? 'Switch off' : 'Switch on'} busy={busy === 'toggle' + int(c, 'id')} onPress={() => onChange('toggle')} />
          <Mini icon="delete-outline" text="Delete" danger busy={busy === 'delete' + int(c, 'id')} onPress={() => onChange('delete')} />
        </View>
      </View>
    </View>
  );
}

function Mini({ icon, text: t, onPress, danger, busy }: { icon: string; text: string; onPress: () => void; danger?: boolean; busy?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={busy} accessibilityRole="button" accessibilityLabel={t}
      style={({ pressed }) => [st.row, { gap: 4, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: pressed ? '#E9EDF3' : '#F3F5F9', opacity: busy ? 0.5 : 1 }]}>
      <Icon name={icon} size={16} color={danger ? '#B42318' : Brand.InkSoft} /><Txt k="labelMedium" color={danger ? '#B42318' : Brand.InkSoft}>{t}</Txt>
    </Pressable>
  );
}

function EditSheet({ d, start, onClose, onSaved }: { d: J; start: Form; onClose: () => void; onSaved: (m: string) => void }) {
  const isAdmin = bool(d, 'is_admin');
  const [f, setF] = useState<Form>(start);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = (k: string, v: string | number) => setF((o) => ({ ...o, [k]: v }));
  const trip = isAdmin && f.funded_by === 'triparro';
  const hosts = objs(d, 'hosts');
  const hostId = Number(f.host_id || 0);
  const hostTypes = (hosts.find((h) => int(h, 'id') === hostId) as { types?: string[] } | undefined)?.types || [];
  const forOptions: [string, string][] = useMemo(() => {
    if (trip) return objs(d, 'platform_targets').map((t) => [text(t, 'value'), text(t, 'label')] as [string, string]);
    return objs(d, 'targets').filter((t) => {
      if (!isAdmin) return true;
      const owner = (t as Record<string, unknown>).owner;
      return owner == null ? hostTypes.includes(text(t, 'type')) : Number(owner) === hostId;
    }).map((t) => [text(t, 'value'), (text(t, 'type') === 'resort' && num(t, 'owner') ? '🌴 ' : num(t, 'owner') ? '🏡 ' : '') + text(t, 'label')] as [string, string]);
  }, [trip, hostId, d]);
  const target = String(f.target || '');
  const oneStay = !trip && /^s\d+$/.test(target);
  const kind = String(f.kind || 'percent');
  const kinds: [string, string][] = [['percent', '% off'], ['fixed', '₹ off'], ...(oneStay ? [['night', 'Price / night'] as [string, string]] : [])];
  const tPrice = num(objs(d, 'targets').find((t) => text(t, 'value') === target) || null, 'price') || 0;
  const v = parseFloat(String(f.value || '0'));
  const preview = tPrice > 0 && v > 0
    ? kind === 'percent' ? `Normal ${money(tPrice)} → offer ${money(Math.round(tPrice * (1 - Math.min(v, 90) / 100)))} a night`
      : kind === 'night' ? (v >= tPrice ? `Must be below the normal price (${money(tPrice)} a night)` : `Guests save ${money(tPrice - v)} a night`) : `${money(v)} off the whole booking`
    : '';

  const pickFund = (x: string) => setF((o) => ({ ...o, funded_by: x, target: x === 'triparro' ? 'all-any' : 'all-stay', kind: o.kind === 'night' ? 'percent' : o.kind }));
  const pickHost = (x: string) => setF((o) => ({ ...o, host_id: Number(x), target: 'all-' + ((hosts.find((h) => int(h, 'id') === Number(x)) as { types?: string[] } | undefined)?.types?.[0] || 'stay') }));
  const save = async () => {
    setSaving(true); setErrs({});
    try {
      const body: Record<string, unknown> = { ...f, kind: kinds.some(([k]) => k === kind) ? kind : 'percent' };
      const r = await Api.post('host/coupons', body);
      onSaved(text(r, 'message'));
    } catch (e) {
      const ex = e as { data?: J };
      const er = (ex?.data && (ex.data as Record<string, unknown>).errors) as Record<string, string> | undefined;
      setErrs(er || { code: errorText(e) });
    } finally { setSaving(false); }
  };

  return (
    <Sheet open onClose={onClose} title={Number(f.id) ? 'Edit coupon ' + String(f.code) : 'New coupon code'}>
      <View style={{ paddingHorizontal: 16, paddingBottom: 24, gap: 12 }}>
        {isAdmin ? (
          <View>
            <Txt k="labelLarge" style={{ marginBottom: 6 }}>Who pays the discount?</Txt>
            <Segmented options={[['triparro', 'TripArro pays'], ['host', 'The host pays']]} value={String(f.funded_by || 'triparro')} onChange={pickFund} />
            <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 6 }}>{trip
              ? 'Works on every stay and resort guests book on TripArro. The host still gets their full payout; the discount is never more than TripArro earns on the booking.'
              : 'For one host’s stays or resorts. It comes out of that host’s payout, like their own codes.'}</Txt>
          </View>
        ) : null}
        {isAdmin && !trip ? <Choice label="Host / resort owner" value={String(hostId)} options={hosts.map((h) => [String(int(h, 'id')), text(h, 'name')] as [string, string])} onChange={pickHost} /> : null}
        <Choice label="For" value={target} options={forOptions} onChange={(x) => setF((o) => ({ ...o, target: x, kind: !/^s\d+$/.test(x) && o.kind === 'night' ? 'percent' : o.kind }))} />
        {errs.target || errs.host_id ? <Txt k="bodySmall" color="#B42318">{errs.target || errs.host_id}</Txt> : null}
        <Field label="Code (made for you if empty)" value={String(f.code || '')} onChange={(x) => set('code', x.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))} maxLength={20} autoCapitalize="none" placeholder="e.g. MONSOON15" error={errs.code} />
        {errs.code ? <Txt k="bodySmall" color="#B42318">{errs.code}</Txt> : null}
        <Segmented options={kinds} value={kinds.some(([k]) => k === kind) ? kind : 'percent'} onChange={(x) => set('kind', x)} />
        <View style={[st.row, { gap: 10 }]}>
          <Field style={{ flex: 1 }} label={kind === 'percent' ? 'Percent off' : kind === 'night' ? 'Offer price a night (₹)' : 'Amount off (₹)'} value={String(f.value || '')} onChange={(x) => set('value', x.replace(/[^0-9.]/g, ''))} keyboard="decimal-pad" error={errs.value} />
          {kind === 'percent' ? <Field style={{ flex: 1 }} label="Up to ₹ (optional)" value={String(f.max_discount || '')} onChange={(x) => set('max_discount', x.replace(/[^0-9.]/g, ''))} keyboard="number-pad" placeholder="No limit" /> : null}
        </View>
        {errs.value ? <Txt k="bodySmall" color="#B42318">{errs.value}</Txt> : preview ? <Txt k="bodySmall" color={Brand.InkSoft}>{preview}</Txt> : null}
        <View style={[st.row, { gap: 10 }]}>
          <Field style={{ flex: 1 }} label="First day" value={String(f.starts_on || '')} onChange={(x) => set('starts_on', x)} placeholder="YYYY-MM-DD" maxLength={10} keyboard="numbers-and-punctuation" error={errs.starts_on} />
          <Field style={{ flex: 1 }} label="Last day" value={String(f.ends_on || '')} onChange={(x) => set('ends_on', x)} placeholder="YYYY-MM-DD" maxLength={10} keyboard="numbers-and-punctuation" error={errs.ends_on} />
        </View>
        {errs.starts_on || errs.ends_on ? <Txt k="bodySmall" color="#B42318">{errs.starts_on || errs.ends_on}</Txt> : null}
        <View style={[st.row, { gap: 10 }]}>
          <Field style={{ flex: 1 }} label="Min. booking ₹" value={String(f.min_total || '')} onChange={(x) => set('min_total', x.replace(/[^0-9.]/g, ''))} keyboard="number-pad" error={errs.min_total} />
          <Field style={{ flex: 1 }} label="How many bookings" value={String(f.max_uses || '')} onChange={(x) => set('max_uses', x.replace(/\D/g, ''))} keyboard="number-pad" placeholder="No limit" error={errs.max_uses} />
        </View>
        <Toggle text="Once per guest" sub="A guest can use it on one booking only" value={Number(f.once_per_guest) === 1} onChange={(b) => set('once_per_guest', b ? 1 : 0)} />
        <Toggle text="Show as a special offer" sub="Guests see the offer on the listing and the code is added at checkout" value={Number(f.is_public) === 1} onChange={(b) => set('is_public', b ? 1 : 0)} />
        <Field label="Note for you (optional)" value={String(f.note || '')} onChange={(x) => set('note', x)} maxLength={160} />
        <PrimaryButton text={Number(f.id) ? 'Save coupon' : 'Create coupon'} icon="local-offer" loading={saving} onPress={save} />
      </View>
    </Sheet>
  );
}

function Toggle({ text: t, sub, value, onChange }: { text: string; sub: string; value: boolean; onChange: (b: boolean) => void }) {
  return (
    <Pressable onPress={() => onChange(!value)} style={[st.row, { gap: 10, backgroundColor: '#F6F8FB', borderRadius: 14, padding: 12 }]} accessibilityRole="switch" accessibilityState={{ checked: value }}>
      <View style={{ flex: 1 }}><Txt k="labelLarge">{t}</Txt><Txt k="bodySmall" color={Brand.Muted}>{sub}</Txt></View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: '#E12435', false: '#CBD5E1' }} thumbColor="#FFFFFF" />
    </Pressable>
  );
}
