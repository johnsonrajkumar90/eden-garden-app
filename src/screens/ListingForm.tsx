/*
 * Add / edit a stay, a service or a pet boarding listing — step by step (basics, photos, rooms, prices, rules…).
 * The form comes from the website (GET hostapp/forms/{kind}), so the app asks exactly what the website asks and the
 * website's rules check the answers. Photos are picked from the phone (album or camera) and uploaded one by one.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import * as Location from 'expo-location';
import { Api, ApiError, errorText } from '../core/api';
import { AppState } from '../core/state';
import { J, bool, int, obj, objs, str, text } from '../core/json';
import { pickPhoto, pickPhotos, uploadOf } from '../core/files';
import { contactMessage, photoContact } from '../core/photoGuard';
import { Brand } from '../theme';
import { BackBar, ErrorBox, Gap, Icon, Loading, Notice, OutlineButton, Photo, PrimaryButton, Txt, plural, st } from '../ui/kit';
import { CheckRow, Choice, Field, Stepper } from '../ui/inputs';
import { Sheet } from '../ui/sheets';
import { Nav, useParams } from '../nav';

type V = Record<string, string>;
type Pic = { path: string; url: string; busy?: boolean; failed?: string };

const abs = (p: string) => (/^https?:/i.test(p) ? p : Api.url(p.replace(/^\//, '')));

const label12 = (hhmm: string) => { if (!hhmm) return 'Not set'; const h = +hhmm.slice(0, 2), m = hhmm.slice(3, 5); return `${((h + 11) % 12) + 1}:${m} ${h < 12 ? 'AM' : 'PM'}`; };

/** A time picker: tap to open, then hour, minutes and AM / PM (or a quick time). */
function TimePick({ label, value, onChange, quick }: { label: string; value: string; onChange: (v: string) => void; quick: string[] }) {
  const [open, setOpen] = useState(false);
  const h0 = value ? +value.slice(0, 2) : 9; const m0 = value ? +value.slice(3, 5) : 0;
  const [h12, setH12] = useState(((h0 + 11) % 12) + 1); const [min, setMin] = useState(m0 - (m0 % 15)); const [pm, setPm] = useState(h0 >= 12);
  useEffect(() => { if (open) { const h = value ? +value.slice(0, 2) : 9; setH12(((h + 11) % 12) + 1); setMin(value ? +value.slice(3, 5) - (+value.slice(3, 5) % 15) : 0); setPm(h >= 12); } }, [open]);
  const pick = (hh: number, mm: number, p: boolean) => `${String((hh % 12) + (p ? 12 : 0)).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  const chip = (on: boolean, t: string, press: () => void, wide?: boolean) => (
    <Pressable key={t} onPress={press} accessibilityRole="button" accessibilityState={{ selected: on }}
      style={({ pressed }) => [{ minWidth: wide ? 64 : 48, paddingVertical: 11, paddingHorizontal: 10, borderRadius: 14, alignItems: 'center', borderWidth: 1.2,
        borderColor: on ? '#C8102E' : Brand.Line, backgroundColor: on ? '#C8102E' : '#FFFFFF', transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
      <Txt k="labelLarge" bold color={on ? '#FFFFFF' : Brand.Ink}>{t}</Txt>
    </Pressable>
  );
  return (
    <View>
      <Txt k="labelMedium" color={Brand.InkSoft}>{label}</Txt>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`${label}: ${label12(value)}. Change`}
        style={[st.row, { marginTop: 6, borderRadius: 14, borderWidth: 1.2, borderColor: Brand.Line, backgroundColor: '#FFFFFF', paddingHorizontal: 14, paddingVertical: 13, gap: 10 }]}>
        <Icon name="schedule" size={20} color="#C8102E" />
        <Txt k="titleMedium" bold mono style={{ flex: 1 }} color={value ? Brand.Ink : Brand.Muted}>{label12(value)}</Txt>
        <Txt k="labelMedium" bold color="#1D4ED8">{value ? 'Change' : 'Pick'}</Txt>
      </Pressable>
      <Sheet open={open} onClose={() => setOpen(false)} title={label}>
        <Txt k="headlineMedium" bold mono style={{ textAlign: 'center', marginVertical: 6 }}>{label12(pick(h12, min, pm))}</Txt>
        <Txt k="labelMedium" color={Brand.Muted} style={{ marginTop: 8 }}>Hour</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>{Array.from({ length: 12 }, (_, i) => i + 1).map((hh) => chip(h12 === hh, String(hh), () => setH12(hh)))}</View>
        <Txt k="labelMedium" color={Brand.Muted} style={{ marginTop: 12 }}>Minutes</Txt>
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>{[0, 15, 30, 45].map((mm) => chip(min === mm, ':' + String(mm).padStart(2, '0'), () => setMin(mm), true))}</View>
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 12 }}>{chip(!pm, 'AM', () => setPm(false), true)}{chip(pm, 'PM', () => setPm(true), true)}</View>
        <Txt k="labelMedium" color={Brand.Muted} style={{ marginTop: 14 }}>Quick times</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
          {quick.map((q) => chip(value === q, label12(q), () => { onChange(q); setOpen(false); }, true))}
        </View>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
          <OutlineButton text="Clear" onPress={() => { onChange(''); setOpen(false); }} style={{ flex: 1 }} />
          <PrimaryButton text="Done" onPress={() => { onChange(pick(h12, min, pm)); setOpen(false); }} style={{ flex: 2 }} />
        </View>
      </Sheet>
    </View>
  );
}

/** Does a field show (the website's "only when…" rules)? */
function shows(f: J, v: V): boolean {
  const c = obj(f, 'show_if');
  if (!c) return true;
  return Object.entries(c).every(([k, ok]) => (ok as string[]).includes(v[k] ?? ''));
}

export default function ListingFormScreen() {
  const prm = useParams();
  const kind = prm.kind === 'pet' ? 'pet' : prm.kind === 'service' ? 'service' : prm.kind === 'pg' ? 'pg' : 'stay';
  const [id, setId] = useState(int(prm, 'id'));
  const [form, setForm] = useState<J | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [v, setV] = useState<V>({});
  const [pics, setPics] = useState<Pic[]>([]);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<[string, string] | null>(null);
  const [ai, setAi] = useState<{ busy: boolean; note: string; ok: boolean }>({ busy: false, note: '', ok: true });
  const [saving, setSaving] = useState(false);

  const load = async (theId = id) => {
    setLoadErr(null);
    try {
      const f = await Api.get(`hostapp/forms/${kind}`, { id: theId || null });
      setForm(f); setV({ ...(f.values || {}) }); setPics(objs(f, 'photos').map((p) => ({ path: text(p, 'path'), url: text(p, 'url') })));
    } catch (e) { setLoadErr(errorText(e)); }
  };
  useEffect(() => { load(); }, []);

  // the steps: the form's sections, with the photos second
  const steps = useMemo(() => {
    if (!form) return [] as { title: string; note: string; fields: J[]; photos?: boolean }[];
    const s = objs(form, 'sections').map((x) => ({ title: text(x, 'title'), note: text(x, 'note'), fields: objs(x, 'fields') }));
    s.splice(1, 0, { title: 'Photos', note: '', fields: [], photos: true } as any);
    return s as { title: string; note: string; fields: J[]; photos?: boolean }[];
  }, [form]);

  if (!form) return <View style={{ flex: 1 }}><BackBar title={kind === 'pet' ? 'Pet boarding' : kind === 'service' ? 'Service' : kind === 'pg' ? 'PG or hostel' : 'Stay'} onBack={Nav.back} />{loadErr ? <ErrorBox message={loadErr} onRetry={() => load()} /> : <Loading />}</View>;

  // "Fill with TripArro AI" (services): the About text, what's included, duration, and — when empty — the category and food type,
  // written only from what is already on the form (name, category, town, address, Google Maps details). Nothing is saved until Save.
  const aiFill = async (replace: boolean) => {
    setAi({ busy: true, note: 'TripArro AI is filling the form…', ok: true });
    try {
      const r = await Api.post('hostapp/forms/service-ai', { fill_all: 1, title: v.title || '', category: (v.category || '').split(',').filter(Boolean).join(', '),
        location: [v.town, v.city, v.state].filter(Boolean).join(', '), address: v.address || '', duration: v.duration || '', includes: v.includes || '', description: replace ? '' : v.description || '' });
      const filled: string[] = [];
      const put = (k: string, val: string, name: string, always = false) => { if (val && (always || !(v[k] || '').trim())) { set(k, val); filled.push(name); } };
      put('description', str(r, 'description') || '', 'About the service', true);
      put('includes', ((r as any).includes || []).join(', '), "What's included");
      put('duration', str(r, 'duration') || '', 'Duration');
      put('category', str(r, 'category') || '', 'Category');
      put('food_type', str(r, 'food_type') || '', 'Food served');
      setAi({ busy: false, note: `${text(r, 'message', 'Filled by TripArro AI.')} ${filled.length ? 'Filled: ' + filled.join(', ') + '.' : ''}`, ok: true });
    } catch (e) { setAi({ busy: false, note: errorText(e), ok: false }); }
  };
  const askAi = () => {
    if ((v.description || '').trim().length > 40) Alert.alert('Fill with TripArro AI', 'Replace the About text with TripArro AI\'s version? Your other entries are kept.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Replace', onPress: () => aiFill(true) }]);
    else aiFill(false);
  };
  const set = (k: string, val: string) => { setV((o) => ({ ...o, [k]: val })); if (errors[k]) setErrors((e) => { const c = { ...e }; delete c[k]; return c; }); };
  const cur = steps[step];
  const minPhotos = int(form, 'min_photos', 1);
  const photosLocked = str(form, 'photos_locked');   // a new service provider: photos open after approval

  /** Required fields of a step that are still empty. */
  const missingIn = (i: number): Record<string, string> => {
    const out: Record<string, string> = {};
    const s = steps[i];
    if (s.photos) { if (!photosLocked && pics.filter((p) => p.path).length < 1) out.photos = 'Add at least one photo.'; return out; }
    s.fields.forEach((f) => {
      if (!bool(f, 'required') || !shows(f, v)) return;
      const n = text(f, 'name');
      if (text(f, 'type') === 'location') { if (!(v.city || '').trim()) out.location = 'Enter the city or town.'; return; }
      if (!(v[n] || '').trim()) out[n] = `${text(f, 'label')} is needed.`;
    });
    return out;
  };
  const next = () => {
    const m = missingIn(step);
    if (Object.keys(m).length) { setErrors((e) => ({ ...e, ...m })); setMsg(['Please fill in the highlighted fields.', 'bad']); return; }
    setMsg(null); setStep(step + 1);
  };

  const save = async () => {
    for (let i = 0; i < steps.length; i++) { const m = missingIn(i); if (Object.keys(m).length) { setErrors(m); setStep(i); setMsg(['Please fill in the highlighted fields.', 'bad']); return; } }
    if (pics.some((p) => p.busy)) { setMsg(['Wait for the photos to finish uploading.', 'info']); return; }
    setSaving(true); setMsg(null);
    try {
      const r = await Api.post(`hostapp/forms/${kind}` + (id ? `?id=${id}` : ''), { values: v, photos: pics.filter((p) => p.path).map((p) => p.path) });
      AppState.bump();
      const newId = int(r, 'id');
      setMsg([text(r, 'message', 'Saved.'), 'ok']);
      if (kind === 'pet') { setId(newId); await load(newId); setStep(0); }
      else setTimeout(() => Nav.back(), 900);
    } catch (e) {
      const errs = e instanceof ApiError ? e.errors : {};
      setErrors(errs);
      // go to the first step with a problem
      const at = steps.findIndex((s) => (s.photos && errs.photos) || s.fields.some((f) => errs[text(f, 'name')] || (text(f, 'type') === 'location' && errs.location)));
      if (at >= 0) setStep(at);
      setMsg([errorText(e), 'bad']);
    }
    setSaving(false);
  };

  const submitPet = async () => {
    setSaving(true);
    try { const r = await Api.post(`hostapp/forms/pet/${id}/submit`); setMsg([text(r, 'message', 'Sent.'), 'ok']); AppState.bump(); await load(id); } catch (e) { setMsg([errorText(e), 'bad']); }
    setSaving(false);
  };

  /* ---------- photos ---------- */
  const upload = async (list: Awaited<ReturnType<typeof pickPhotos>>) => {
    const max = int(form, 'max_photos', 30);
    const room = Math.max(0, max - pics.length);
    const take = list.slice(0, room);
    if (list.length > room) setMsg([`Up to ${max} photos — the first ${room} were added.`, 'info']);
    const keys = take.map((p, i) => 'up-' + Date.now() + '-' + i);
    setPics((o) => [...o, ...take.map((p, i) => ({ path: '', url: p.uri, busy: true, key: keys[i] } as any))]);
    for (let i = 0; i < take.length; i++) {
      try {
        const up = await uploadOf('photo', take[i], 'listing', 1800);
        // no phone numbers, emails or links on listing photos: read on the phone before it is sent
        const hit = await photoContact(up.uri);
        if (hit) {
          setPics((o) => o.map((p: any) => (p.key === keys[i] ? { ...p, busy: false, failed: 'Shows ' + hit.reason + ' — not uploaded' } : p)));
          setMsg([contactMessage(hit), 'bad']);
          continue;
        }
        const r = await Api.postMultipart(`hostapp/forms/${kind}/photo`, [['id', String(id || 0)]], [up]);
        const path = str(r, 'path') || str(r, 'url') || '';
        if (!path) throw new Error(text(r, 'error', 'Upload failed'));
        setPics((o) => o.map((p: any) => (p.key === keys[i] ? { path, url: str(r, 'url') && /^https?:/.test(str(r, 'url')!) ? str(r, 'url')! : abs(path) } : p)));
      } catch (e) {
        setPics((o) => o.map((p: any) => (p.key === keys[i] ? { ...p, busy: false, failed: errorText(e) } : p)));
      }
    }
  };
  const addFromAlbum = async () => { const l = await pickPhotos(20); if (l.length) upload(l); };
  const addFromCamera = async () => { const p = await pickPhoto('camera'); if (p) upload([p]); };

  /* ---------- "Fetch from Google Maps": fill the empty boxes, the map position and Google's photos ---------- */
  const fromGoogle = (j: J): string => {
    const filled: string[] = [];
    const fresh = !id;   // a new listing: the place's own address replaces the profile's
    const next: V = { ...v };
    const put = (k: string, val: string | null | undefined, label: string, always = false) => {
      if (val == null || String(val).trim() === '') return;
      if (always || !(next[k] || '').trim()) { next[k] = String(val); filled.push(label); }
    };
    put('title', str(j, 'name'), 'name');
    put('description', str(j, 'summary'), 'about text');
    if (kind === 'pet') {
      put('address', str(j, 'address'), 'address', fresh); put('area', str(j, 'area'), 'area', fresh); put('city', str(j, 'town'), 'city', fresh);
      put('state', str(j, 'state'), 'state', fresh); put('pin', str(j, 'pin'), 'PIN code', fresh);
    } else {
      if (kind === 'service' || kind === 'pg') { put('city', str(j, 'town'), 'city', fresh); put('state', str(j, 'state'), 'state', fresh); }
      else put('location', str(j, 'town'), 'town');
      put('address', str(j, 'address'), 'address'); put('phone', str(j, 'phone'), 'phone');
      put('website', str(j, 'website'), 'website'); put('hours', str(j, 'hours'), 'working hours'); put('google_place_id', str(j, 'place_id'), '');
      const hl = ((j as any).highlights || []) as string[];
      if (hl.length) put('includes', hl.join(', '), "what's included");
      // the category closest to what Google calls the place
      const catField = steps.flatMap((x) => x.fields).find((f) => text(f, 'name') === 'category');
      if (catField && !(next.category || '').trim()) {
        let words = ' ' + [str(j, 'type') || '', ...(((j as any).types || []) as string[])].join(' ').toLowerCase().replace(/_/g, ' ') + ' ';
        ([[/cafe|bakery|food|meal|restaurant|bar\b/, ' restaurant food '], [/taxi|car rental|transit|bus|travel agency|bike/, ' transport cab taxi '], [/spa|massage|yoga|wellness|beauty|ayurved/, ' wellness spa '],
          [/tour|tourist|guide|trek/, ' tours guide '], [/photo/, ' photography photographer '], [/caterer|catering|chef/, ' chef catering ']] as [RegExp, string][]).forEach(([re, add]) => { if (re.test(words)) words += add; });
        const norm = (t: string) => t.toLowerCase().replace(/[^a-z ]+/g, ' ').trim();
        const opt = objs(catField, 'options').find((o) => text(o, 'value') && norm(text(o, 'label')).split(/\s+/).some((w) => w.length > 2 && words.includes(' ' + w.replace(/s$/, ''))));
        if (opt) { next.category = text(opt, 'value'); filled.push('category'); }
      }
    }
    const lat = (j as any).lat, lng = (j as any).lng;
    if (lat != null && lng != null) { next.latitude = String(lat); next.longitude = String(lng); filled.push('map position'); }
    setV(next);
    // Google's photos of the place join the photos (shown from Google; remove any you don't want on the Photos step)
    const max = int(form, 'max_photos', 30);
    const have = new Set(pics.map((p) => p.path));
    const add = objs(j, 'photos').map((p) => text(p, 'url')).filter((u) => u && !have.has(u)).slice(0, Math.max(0, max - pics.length));
    if (add.length) setPics((o) => [...o, ...add.map((u) => ({ path: u, url: u }))]);
    return [text(j, 'message'), filled.filter(Boolean).length ? 'Filled: ' + filled.filter(Boolean).join(', ') + '.' : 'Your own entries were kept.', add.length ? `${add.length} photo${add.length === 1 ? '' : 's'} added to Photos.` : ''].filter(Boolean).join(' ');
  };

  /* ---------- fields ---------- */
  const fieldView = (f: J) => {
    const n = text(f, 'name'), t = text(f, 'type'), label = text(f, 'label') + (bool(f, 'required') ? ' *' : '');
    const err = errors[n] || (t === 'location' ? errors.location : undefined);
    const help = t === 'location' ? null : str(f, 'help');
    const foot = <>{help ? <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 3 }}>{help}</Txt> : null}{err ? <Txt k="bodySmall" color={Brand.Danger} style={{ marginTop: 3 }}>{err}</Txt> : null}</>;
    let input: React.ReactNode;
    if (t === 'select') {
      const opts = objs(f, 'options').map((o) => [text(o, 'value'), text(o, 'label')] as [string, string]);
      input = <Choice label={label} value={v[n] ?? ''} options={opts} onChange={(x) => set(n, x)} />;
    } else if (t === 'checkbox') {
      input = <CheckRow text={text(f, 'label')} checked={!!v[n] && v[n] !== '0'} onChange={(c) => set(n, c ? '1' : '')} />;
    } else if (t === 'time') {
      input = <TimePick label={label} value={(v[n] || '').slice(0, 5)} onChange={(x) => set(n, x)} quick={n === 'closes_at' || n === 'checkout_time' ? ['13:00', '18:00', '20:00', '22:00', '23:00', '23:59'] : ['06:00', '07:00', '08:00', '09:00', '10:00', '11:00']} />;
    } else if (t === 'multi') {
      const on = (v[n] || '').split(',').filter(Boolean);
      input = (
        <View>
          <Txt k="labelMedium" color={Brand.InkSoft}>{label}</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
            {objs(f, 'options').map((o) => { const val = text(o, 'value'); const sel = on.includes(val); return (
              <Pressable key={val} onPress={() => set(n, (sel ? on.filter((x) => x !== val) : [...on, val]).join(','))} style={{ borderRadius: 50, borderWidth: 1.2, borderColor: sel ? '#E12435' : Brand.Line, backgroundColor: sel ? '#E12435' : '#FFFFFF', paddingHorizontal: 12, paddingVertical: 7 }}>
                <Txt k="labelMedium" color={sel ? '#FFFFFF' : Brand.InkSoft}>{text(o, 'label')}</Txt>
              </Pressable>
            ); })}
          </View>
        </View>
      );
    } else if (t === 'gmaps') {
      input = <GmapsInput label={text(f, 'label')} value={v[n] ?? ''} onChange={(x) => set(n, x)} onFound={fromGoogle} />;
    } else if (t === 'location') {
      input = <LocationInput v={v} set={set} noArea={bool(f, 'no_area')} follow={bool(f, 'follow_pin')} split={bool(f, 'split_town')} />;
    } else if (t === 'pin') {
      input = <PinInput v={v} set={set} label={text(f, 'label')} />;
    } else if (t === 'beds') {
      input = <BedsInput v={v} set={set} types={objs(f, 'bed_types')} />;
    } else if (t === 'extras') {
      input = <ExtrasInput value={v[n] || '[]'} onChange={(x) => set(n, x)} label={text(f, 'label')} />;
    } else {
      const numeric = t === 'number' || t === 'decimal';
      input = <Field label={label} value={v[n] ?? ''} onChange={(x) => set(n, numeric ? x.replace(t === 'number' ? /[^0-9]/g : /[^0-9.]/g, '') : x)} keyboard={numeric ? 'numeric' as any : undefined} lines={t === 'textarea' ? 4 : 1} />;
      if (n === 'amenities' && arrOf(f, 'suggest').length) {
        const have = (v[n] || '').split(',').map((x) => x.trim()).filter(Boolean);
        input = <>{input}<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
          {arrOf(f, 'suggest').map((a) => { const sel = have.some((h) => h.toLowerCase() === a.toLowerCase()); return (
            <Pressable key={a} onPress={() => set(n, (sel ? have.filter((h) => h.toLowerCase() !== a.toLowerCase()) : [...have, a]).join(', '))} style={{ borderRadius: 50, borderWidth: 1, borderColor: sel ? Brand.Blue : Brand.Line, backgroundColor: sel ? '#EBE7F8' : '#FFFFFF', paddingHorizontal: 10, paddingVertical: 5 }}>
              <Txt k="labelSmall" color={sel ? Brand.BlueDark : Brand.InkSoft}>{sel ? '✓ ' : '+ '}{a}</Txt>
            </Pressable>
          ); })}
        </View></>;
      }
    }
    if (kind === 'service' && n === 'description') {
      input = <>
        <Pressable onPress={askAi} disabled={ai.busy} accessibilityRole="button" accessibilityLabel="Fill the form with TripArro AI"
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 16, padding: 12, marginBottom: 10, backgroundColor: '#F5F3FF', borderWidth: 1, borderColor: '#DDD6FE', opacity: ai.busy ? 0.7 : 1 }}>
          <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: '#7C3AED', alignItems: 'center', justifyContent: 'center' }}><Icon name="auto-awesome" size={20} color="#FFFFFF" /></View>
          <View style={{ flex: 1 }}>
            <Txt k="titleSmall" bold color="#4C1D95">{ai.busy ? 'TripArro AI is filling…' : '✨ Fill with TripArro AI'}</Txt>
            <Txt k="bodySmall" color="#6D28D9">Writes About, What's included and Duration, and picks the category — from the name, place and Google Maps details.</Txt>
          </View>
        </Pressable>
        {ai.note ? <Txt k="bodySmall" color={ai.ok ? Brand.TealDark : Brand.Danger} style={{ marginBottom: 8 }}>{ai.note}</Txt> : null}
        {input}
      </>;
    }
    return <View key={n} style={{ marginBottom: 12 }}>{input}{foot}</View>;
  };

  const last = step === steps.length - 1;
  return (
    <View style={{ flex: 1 }}>
      <BackBar title={text(form, 'title')} onBack={() => (step ? setStep(step - 1) : Nav.back())} />
      {/* the steps */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0, minHeight: 50 }} contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 8, gap: 6, alignItems: 'center' }}>
        {steps.map((s, i) => (
          <Pressable key={i} onPress={() => setStep(i)} style={{ borderRadius: 50, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: i === step ? '#E12435' : i < step ? '#EBE7F8' : '#FFFFFF', borderWidth: 1, borderColor: i === step ? '#E12435' : Brand.Line }}>
            <Txt k="labelMedium" color={i === step ? '#FFFFFF' : Brand.InkSoft}>{i + 1}. {s.title}</Txt>
          </Pressable>
        ))}
      </ScrollView>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 140 }} keyboardShouldPersistTaps="handled">
        {kind === 'pet' && id ? (
          <View style={{ marginBottom: 12 }}>
            <Notice text={`Status: ${text(form, 'status_label')}${objs(form, 'missing').length || (form as any).missing?.length ? ' · Still needed: ' + ((form as any).missing as string[]).join(', ') : ''}`} tone={text(form, 'status') === 'approved' ? 'ok' : 'info'} />
            {bool(form, 'can_submit') ? <><Gap h={8} /><OutlineButton text="Send for review" icon="send" onPress={submitPet} disabled={saving} /></> : null}
          </View>
        ) : null}
        {msg ? <><Notice text={msg[0]} tone={msg[1]} /><Gap h={10} /></> : null}
        <Txt k="titleLarge">{cur.title}</Txt>
        {cur.note ? <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 2 }}>{cur.note}</Txt> : null}
        <Gap h={10} />
        {cur.photos && photosLocked ? (
          <View style={{ borderRadius: 16, backgroundColor: '#FFF7E6', borderWidth: 1, borderColor: '#FCE3B0', padding: 14, flexDirection: 'row', gap: 10 }}>
            <Icon name="lock" size={20} color="#B45309" />
            <Txt color="#7A4A05" style={{ flex: 1 }}>{photosLocked}</Txt>
          </View>
        ) : cur.photos ? (
          <View>
            <Txt color={Brand.InkSoft}>The first photo is the cover. {minPhotos > 1 ? `Add at least ${minPhotos}. ` : ''}Bright daytime photos of every room work best.</Txt>
            <Gap h={10} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {pics.map((p, i) => (
                <View key={(p as any).key || p.path || i} style={{ width: '31.5%', aspectRatio: 1 }}>
                  <Photo url={p.url} style={{ width: '100%', height: '100%' }} corner={14} />
                  {p.busy ? <View style={{ position: 'absolute', inset: 0, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' } as any}><Txt k="labelSmall" color="#fff">Uploading…</Txt></View> : null}
                  {p.failed ? <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, borderBottomLeftRadius: 14, borderBottomRightRadius: 14, backgroundColor: 'rgba(163,20,29,0.85)', padding: 4 }}><Txt k="labelSmall" color="#fff" numberOfLines={2}>{p.failed}</Txt></View> : null}
                  {i === 0 && !p.busy ? <View style={{ position: 'absolute', left: 6, top: 6, borderRadius: 8, backgroundColor: Brand.Sun, paddingHorizontal: 6, paddingVertical: 2 }}><Txt k="labelSmall" bold color="#826217">Cover</Txt></View> : null}
                  <Pressable onPress={() => setPics((o) => o.filter((_, j) => j !== i))} hitSlop={6} accessibilityLabel="Remove photo" style={{ position: 'absolute', right: 4, top: 4, width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={16} color="#fff" /></Pressable>
                  {i > 0 && !p.busy && p.path ? <Pressable onPress={() => setPics((o) => [o[i], ...o.filter((_, j) => j !== i)])} accessibilityLabel="Make cover photo" style={{ position: 'absolute', left: 4, bottom: 4, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.9)', paddingHorizontal: 6, paddingVertical: 2 }}><Txt k="labelSmall" color={Brand.Ink}>Make cover</Txt></Pressable> : null}
                </View>
              ))}
            </View>
            <Gap h={12} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <OutlineButton text="From gallery" icon="photo-library" onPress={addFromAlbum} style={{ flex: 1 }} />
              <OutlineButton text="Camera" icon="photo-camera" onPress={addFromCamera} style={{ flex: 1 }} />
            </View>
            {errors.photos ? <Txt k="bodySmall" color={Brand.Danger} style={{ marginTop: 6 }}>{errors.photos}</Txt> : null}
          </View>
        ) : cur.fields.filter((f) => shows(f, v)).map(fieldView)}
      </ScrollView>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: Brand.Line, padding: 12, paddingBottom: 18, flexDirection: 'row', gap: 10 }}>
        {step > 0 ? <View style={{ flex: 1 }}><OutlineButton text="Back" onPress={() => setStep(step - 1)} /></View> : null}
        <View style={{ flex: 2 }}>{last ? <PrimaryButton text={id ? 'Save changes' : kind === 'pet' ? 'Save listing' : 'Add listing'} onPress={save} loading={saving} />
          : <PrimaryButton text="Next" onPress={next} />}</View>
        {!last && id ? <View style={{ flex: 1 }}><OutlineButton text="Save" onPress={save} disabled={saving} /></View> : null}
      </View>
    </View>
  );
}

const arrOf = (o: J, k: string): string[] => (Array.isArray((o as any)?.[k]) ? (o as any)[k] : []);

/** The Google Maps link with a "Fetch" button: the place's details, position and photos fill the form. */
function GmapsInput({ label, value, onChange, onFound }: { label: string; value: string; onChange: (x: string) => void; onFound: (j: J) => string }) {
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ ok: boolean; text: string; j?: J } | null>(null);
  const fetchIt = async (u = value) => {
    if (!u.trim()) { setRes({ ok: false, text: 'Paste the Google Maps link first (in Google Maps: Share → Copy link).' }); return; }
    setBusy(true); setRes(null);
    try { const j = await Api.post('hostapp/forms/gmaps', { url: u.trim() }); setRes({ ok: true, text: onFound(j), j }); }
    catch (e) { setRes({ ok: false, text: errorText(e) }); }
    setBusy(false);
  };
  const j = res?.j;
  return (
    <View style={{ borderRadius: 20, backgroundColor: '#E8E9F7', borderWidth: 1, borderColor: '#E2E8F0', padding: 12 }}>
      <View style={[st.row, { marginBottom: 8 }]}>
        <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: Brand.Blue, alignItems: 'center', justifyContent: 'center' }}><Icon name="place" size={18} color="#fff" /></View>
        <Txt k="titleSmall" style={{ marginLeft: 8, flex: 1 }}>{label}</Txt>
      </View>
      <Field label="Google Maps link" value={value} onChange={(x) => { onChange(x); if (/^https:\/\/\S+$/.test(x.trim()) && x.length - value.length > 15) fetchIt(x); }} keyboard={'url' as any} autoCapitalize="none" placeholder="https://maps.app.goo.gl/…" />
      <Gap h={8} />
      <PrimaryButton text={busy ? 'Reading Google Maps…' : 'Fetch details & photos'} icon="travel-explore" onPress={() => fetchIt()} loading={busy} disabled={busy} />
      {res ? <Txt k="bodySmall" color={res.ok ? Brand.TealDark : Brand.Danger} style={{ marginTop: 8 }}>{res.text}</Txt> : null}
      {j && ((j as any).lat != null || str(j, 'name')) ? (
        <View style={{ marginTop: 8, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', padding: 10 }}>
          {str(j, 'name') ? <Txt k="titleSmall">{str(j, 'name')}{str(j, 'type') ? '  ·  ' + str(j, 'type') : ''}</Txt> : null}
          {(j as any).rating ? <Txt k="bodySmall" color={Brand.InkSoft}>★ {(j as any).rating}{(j as any).rating_count ? ` (${(j as any).rating_count} on Google)` : ''}</Txt> : null}
          {str(j, 'closed') ? <Txt k="bodySmall" bold color={Brand.Danger}>Google lists this place as {str(j, 'closed') === 'CLOSED_PERMANENTLY' ? 'permanently' : 'temporarily'} closed.</Txt> : null}
          {(j as any).lat != null ? <Txt k="bodySmall" color={Brand.InkSoft}>📍 {Number((j as any).lat).toFixed(6)}, {Number((j as any).lng).toFixed(6)}</Txt> : null}
          {objs(j, 'photos').length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }} contentContainerStyle={{ gap: 6 }}>
              {objs(j, 'photos').map((p, i) => <Photo key={i} url={text(p, 'url')} corner={10} style={{ width: 84, height: 64 }} />)}
            </ScrollView>
          ) : null}
        </View>
      ) : null}
      <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 6 }}>Only empty boxes are filled — check everything before saving.</Txt>
    </View>
  );
}

/** Country / state / city / place, and the map position from the phone's GPS. */
function LocationInput({ v, set, noArea = false, follow = false, split = false }: { v: V; set: (k: string, x: string) => void; noArea?: boolean; follow?: boolean; split?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const here = async () => {
    setBusy(true); setNote('');
    try {
      const p = await Location.requestForegroundPermissionsAsync();
      if (!p.granted) { setNote('Allow location to pin the place on the map.'); setBusy(false); return; }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      set('latitude', pos.coords.latitude.toFixed(7)); set('longitude', pos.coords.longitude.toFixed(7));
      try {
        const a = (await Location.reverseGeocodeAsync({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }))[0];
        if (a) {
          // services: State and City always follow the pin (as on the website); stays: only fill what is empty
          if ((follow || !v.state) && a.region) set('state', a.region);
          if (split) {
            // services: City = the city when the spot is a part of it (Podanur → Coimbatore), else the district's name; Town = the part / the town or village
            const dist = (a.subregion || '').replace(/\s+(district|taluk)$/i, '');
            const city = a.city && a.district ? a.city : dist || a.city || '';
            const town = a.city && a.district ? a.district : a.city && a.city !== city ? a.city : a.district || '';
            if (city) set('city', city);
            set('town', town && town !== city ? town : '');
          } else if ((follow || !v.city) && (a.city || a.subregion)) set('city', (a.city || a.subregion)!);
          if (!noArea && !split && !v.area && (a.district || a.name)) set('area', (a.district || a.name)!);
          if ((follow || !v.country) && a.country) set('country', a.country);
        }
      } catch {}
      setNote('Pinned on the map here.');
    } catch { setNote('Could not read your location — try again outdoors.'); }
    setBusy(false);
  };
  return (
    <View>
      <Txt k="labelMedium" color={Brand.InkSoft}>Where is it? *</Txt>
      <Gap h={6} />
      <Field label="Country" value={v.country ?? 'India'} onChange={(x) => set('country', x)} />
      <Gap h={6} />
      <Field label="State" value={v.state ?? ''} onChange={(x) => set('state', x)} />
      <Gap h={6} />
      <Field label={split ? 'City *' : 'City / town *'} value={v.city ?? ''} onChange={(x) => set('city', x)} />
      <Gap h={6} />
      {split ? <><Field label="Town (town, village or area)" value={v.town ?? ''} onChange={(x) => set('town', x)} /><Gap h={6} /></> : null}
      {noArea || split ? null : <><Field label="Place (area or village)" value={v.area ?? ''} onChange={(x) => set('area', x)} /><Gap h={8} /></>}
      <PinRow v={v} busy={busy} onPress={here} note={note} />
    </View>
  );
}

function PinRow({ v, busy, onPress, note }: { v: V; busy: boolean; onPress: () => void; note: string }) {
  const has = !!v.latitude && !!v.longitude;
  return (
    <View>
      <OutlineButton text={busy ? 'Finding you…' : has ? 'Pin again at my location' : 'Use my location for the map'} icon="my-location" onPress={onPress} disabled={busy} />
      <Txt k="bodySmall" color={has ? Brand.TealDark : Brand.Muted} style={{ marginTop: 4 }}>{note || (has ? `📍 On the map at ${Number(v.latitude).toFixed(4)}, ${Number(v.longitude).toFixed(4)}` : 'Stand at the place and press the button, so guests see it on the map.')}</Txt>
    </View>
  );
}

/** Just the map position (pet listings). */
function PinInput({ v, set, label }: { v: V; set: (k: string, x: string) => void; label: string }) {
  const [busy, setBusy] = useState(false); const [note, setNote] = useState('');
  const here = async () => {
    setBusy(true); setNote('');
    try {
      const p = await Location.requestForegroundPermissionsAsync();
      if (!p.granted) { setNote('Allow location to pin the place on the map.'); setBusy(false); return; }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      set('latitude', pos.coords.latitude.toFixed(7)); set('longitude', pos.coords.longitude.toFixed(7)); setNote('Pinned on the map here.');
    } catch { setNote('Could not read your location — try again outdoors.'); }
    setBusy(false);
  };
  return (
    <View>
      <Txt k="labelMedium" color={Brand.InkSoft}>{label}</Txt><Gap h={6} /><PinRow v={v} busy={busy} onPress={here} note={note} />
      {(v.google_maps_url || '').trim() ? <Txt k="labelSmall" color={Brand.Muted} style={{ marginTop: 4 }}>You added a Google Maps link — the service page shows the place from the link. Your location is used only when there is no link.</Txt> : null}
    </View>
  );
}

/** Bedrooms (beds in each, attached bathroom) and common bathrooms — keeps bedrooms / bathrooms in step. */
function BedsInput({ v, set, types }: { v: V; set: (k: string, x: string) => void; types: J[] }) {
  const rooms: Record<string, number>[] = useMemo(() => { try { return (JSON.parse(v.bed_layout || '[]') as any[]).map((r) => (r && !Array.isArray(r) ? r : {})); } catch { return []; } }, [v.bed_layout]);
  const common = parseInt(v.common_baths || '0', 10) || 0;
  const put = (list: Record<string, number>[], c = common) => {
    set('bed_layout', JSON.stringify(list)); set('common_baths', String(c));
    set('bedrooms', String(list.length)); set('bathrooms', String(list.filter((r) => r.bath).length + c));
  };
  const bedText = (r: Record<string, number>) => { const p = types.filter((t) => r[text(t, 'type')] > 0).map((t) => `${r[text(t, 'type')]} ${text(t, 'label').toLowerCase()}${r[text(t, 'type')] > 1 ? (text(t, 'type') === 'mattress' ? 'es' : 's') : ''}`); return p.length > 1 ? p.slice(0, -1).join(', ') + ' & ' + p[p.length - 1] : p[0] || 'No beds chosen yet'; };
  return (
    <View>
      <Txt k="labelMedium" color={Brand.InkSoft}>Bedrooms & bathrooms</Txt>
      {rooms.map((r, i) => (
        <View key={i} style={{ marginTop: 10, borderRadius: 18, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#E9EBF7', padding: 12 }}>
          <View style={st.row}>
            <Txt k="titleSmall" bold style={{ flex: 1 }}>Bedroom {i + 1}</Txt>
            <Pressable onPress={() => put(rooms.filter((_, j) => j !== i))} hitSlop={8} accessibilityLabel={`Remove bedroom ${i + 1}`}><Icon name="close" size={20} color={Brand.Muted} /></Pressable>
          </View>
          <Txt k="labelSmall" color={Brand.Muted}>{bedText(r)}</Txt>
          {types.map((t) => { const k = text(t, 'type'); return (
            <Stepper key={k} label={`${text(t, 'icon')} ${text(t, 'label')}`} value={r[k] || 0} min={0} max={10}
              onChange={(n) => put(rooms.map((x, j) => { if (j !== i) return x; const y = { ...x, [k]: n }; if (!n) delete y[k]; return y; }))} />
          ); })}
          <Pressable onPress={() => put(rooms.map((x, j) => { if (j !== i) return x; const y = { ...x }; if (y.bath) delete y.bath; else y.bath = 1; return y; }))}
            style={[st.row, { marginTop: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#E2E8F0' }]} accessibilityRole="checkbox" accessibilityState={{ checked: !!r.bath }}>
            <Icon name={r.bath ? 'check-box' : 'check-box-outline-blank'} size={22} color={r.bath ? Brand.Blue : Brand.Muted} />
            <Txt k="titleSmall" style={{ marginLeft: 8 }}>🚿 Attached bathroom</Txt>
          </Pressable>
        </View>
      ))}
      <Gap h={10} />
      <OutlineButton text="＋ Add a bedroom" onPress={() => rooms.length < 50 && put([...rooms, {}])} />
      <Gap h={6} />
      <Stepper label="🚿 Common bathrooms" note="Shared, not inside a bedroom" value={common} min={0} max={20} onChange={(c) => put(rooms, c)} />
      <Txt k="labelSmall" color={Brand.Muted}>{plural(rooms.length, 'bedroom')} · {plural(rooms.filter((r) => r.bath).length + common, 'bathroom')} in all</Txt>
    </View>
  );
}

/** Extra services with a price (pet listings): name, ₹, per stay / night / pet. */
function ExtrasInput({ value, onChange, label }: { value: string; onChange: (x: string) => void; label: string }) {
  let rows: { name: string; price: number | string; per: string }[] = [];
  try { rows = JSON.parse(value) || []; } catch {}
  const put = (r: typeof rows) => onChange(JSON.stringify(r));
  return (
    <View>
      <Txt k="labelMedium" color={Brand.InkSoft}>{label}</Txt>
      {rows.map((x, i) => (
        <View key={i} style={{ marginTop: 8, borderRadius: 14, borderWidth: 1, borderColor: Brand.Line, padding: 10 }}>
          <View style={st.row}>
            <View style={{ flex: 1 }}><Field label="Service" value={String(x.name ?? '')} onChange={(t) => put(rows.map((y, j) => (j === i ? { ...y, name: t } : y)))} /></View>
            <Pressable onPress={() => put(rows.filter((_, j) => j !== i))} hitSlop={8} style={{ paddingLeft: 8 }} accessibilityLabel="Remove"><Icon name="delete-outline" size={22} color={Brand.Muted} /></Pressable>
          </View>
          <Gap h={6} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}><Field label="Price (₹)" value={String(x.price ?? '')} keyboard={'numeric' as any} onChange={(t) => put(rows.map((y, j) => (j === i ? { ...y, price: t.replace(/[^0-9.]/g, '') } : y)))} /></View>
            <Choice label="Charged" value={x.per || 'stay'} options={[['stay', 'per stay'], ['night', 'per night'], ['pet', 'per pet']]} onChange={(t) => put(rows.map((y, j) => (j === i ? { ...y, per: t } : y)))} style={{ flex: 1 }} />
          </View>
        </View>
      ))}
      <Gap h={8} />
      <OutlineButton text="＋ Add an extra service" onPress={() => put([...rows, { name: '', price: '', per: 'stay' }])} />
    </View>
  );
}
