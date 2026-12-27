/*
 * PG students' registers (students whose My PG is a TripArro PG):
 *  - Leave: the days they are away (going home, a trip), where to and why — the owner sees it and marks it OK.
 *  - In / out: "Going out" (where, back by) and "I'm back" — the owner sees who is out and who is late.
 * The owner's side: PgOwnerRegisterScreen (My PGs → Students register). Owners on a PG plan use TripArro Co host.
 */
import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Api, errorText } from '../core/api';
import { useLoader, useSession } from '../core/state';
import { J, bool, int, obj, objs, str, text } from '../core/json';
import { Brand } from '../theme';
import { ColorHeader, EmptyBox, ErrorBox, Icon, Loading, Notice, Press, PrimaryButton, Txt, shortDate, st } from '../ui/kit';
import { DateRangeSheet, Field } from '../ui/inputs';
import { Nav } from '../nav';

const INDIGO = '#3730A3';
const card = { backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: Brand.Line, padding: 14, marginBottom: 12 } as const;
const STATE: Record<string, [string, string, string]> = {
  upcoming: ['Coming up', '#EEF2FF', INDIGO], away: ['Away now', '#FEF3C7', '#92400E'], over: ['Back', '#F1F5F9', '#475569'], cancelled: ['Cancelled', '#F1F5F9', '#94A3B8'],
};
const TIMES = ['18:00', '19:00', '20:00', '21:00', '22:00'];
const ampm = (t: string) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'am' : 'pm'}`; };

function Pill({ label, bg, fg }: { label: string; bg: string; fg: string }) {
  return <View style={{ borderRadius: 999, backgroundColor: bg, paddingHorizontal: 9, paddingVertical: 3 }}><Txt k="labelSmall" bold color={fg}>{label}</Txt></View>;
}

/** Student: My PG → Register. */
export function PgRegisterScreen() {
  const session = useSession();
  const l = useLoader(() => Api.get('pg/register'), [session?.user?.id]);
  const [data, setData] = useState<J | null>(null);
  const d = data || l.data;
  const pg = obj(d, 'pg'); const out = obj(d, 'out');
  const [busy, setBusy] = useState(''); const [err, setErr] = useState<string | null>(null);
  // leave form
  const [open, setOpen] = useState(false); const [pick, setPick] = useState(false);
  const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const [going, setGoing] = useState(''); const [reason, setReason] = useState(''); const [contact, setContact] = useState('');
  // going out form
  const [outOpen, setOutOpen] = useState(false); const [where, setWhere] = useState(''); const [backBy, setBackBy] = useState('');

  const post = async (k: string, path: string, body: Record<string, any>, done?: () => void) => {
    setBusy(k); setErr(null);
    try { const r = await Api.post(path, body); setData(r); done?.(); if (str(r, 'message')) Alert.alert('Register', str(r, 'message')!); }
    catch (e) { setErr(errorText(e)); } finally { setBusy(''); }
  };

  if (!session?.user) return <View style={{ flex: 1 }}><ColorHeader title="Register" onBack={Nav.back} /><View style={{ padding: 16 }}><Notice text="Sign in to use your PG's register." /><PrimaryButton text="Sign in" onPress={() => Nav.navigate('login')} /></View></View>;
  return (
    <View style={{ flex: 1, backgroundColor: '#F6F8FB' }}>
      <ColorHeader title="Register" sub={pg ? text(pg, 'title') : 'Leave and in / out'} onBack={Nav.back} />
      {l.loading && !d ? <Loading /> : l.error && !d ? <ErrorBox message={l.error} onRetry={l.reload} /> : !pg ? (
        <View style={{ padding: 16 }}>
          <EmptyBox icon="night-shelter" title="Link your PG first" text="The register is for students living in a PG listed on TripArro. Open My PG and pick your PG — the owner accepts it, then you can use the register." action="Open My PG" onAction={() => Nav.navigate('mypg')} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          {err ? <Notice text={err} tone="error" /> : null}

          {/* In / out */}
          <View style={[card, { padding: 0, overflow: 'hidden' }]}>
            <LinearGradient colors={out ? ['#92400E', '#B45309'] : ['#065F46', '#047857']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 16 }}>
              <Txt k="labelMedium" color="rgba(255,255,255,0.85)">In / out</Txt>
              <Txt k="headlineSmall" bold color="#fff" style={{ marginTop: 2 }}>{out ? 'You are out' : 'You are in'}</Txt>
              {out ? <Txt k="bodySmall" color="rgba(255,255,255,0.9)">{str(out, 'going_to') ? `${str(out, 'going_to')} · ` : ''}{text(out, 'label')}</Txt> : <Txt k="bodySmall" color="rgba(255,255,255,0.9)">Tap "Going out" when you leave the PG — your owner sees it.</Txt>}
            </LinearGradient>
            <View style={{ padding: 14 }}>
              {out ? (
                <Press onPress={() => post('back', 'pg/register/back', {})} accessibilityRole="button" style={{ height: 50, borderRadius: 14, backgroundColor: '#047857', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 }}>
                  <Icon name="login" size={20} color="#fff" /><Txt k="titleSmall" bold color="#fff">{busy === 'back' ? 'Saving…' : "I'm back"}</Txt>
                </Press>
              ) : !outOpen ? (
                <Press onPress={() => setOutOpen(true)} accessibilityRole="button" style={{ height: 50, borderRadius: 14, backgroundColor: '#B45309', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 }}>
                  <Icon name="logout" size={20} color="#fff" /><Txt k="titleSmall" bold color="#fff">Going out</Txt>
                </Press>
              ) : (
                <View style={{ gap: 10 }}>
                  <Field label="Where to? (optional)" value={where} onChange={setWhere} placeholder="e.g. Library, home, market" maxLength={160} />
                  <Txt k="labelLarge" bold>Back by</Txt>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {['', ...TIMES].map((t) => (
                      <Pressable key={t || 'none'} onPress={() => setBackBy(t)} accessibilityRole="button" accessibilityState={{ selected: backBy === t }}
                        style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1.5, borderColor: backBy === t ? INDIGO : Brand.Line, backgroundColor: backBy === t ? '#EEF2FF' : '#fff' }}>
                        <Txt k="labelMedium" bold color={backBy === t ? INDIGO : Brand.Ink}>{t ? ampm(t) : 'Not sure'}</Txt>
                      </Pressable>
                    ))}
                  </View>
                  <View style={[st.row, { gap: 10 }]}>
                    <Press onPress={() => setOutOpen(false)} style={{ flex: 1, height: 46, borderRadius: 12, borderWidth: 1.5, borderColor: Brand.Line, alignItems: 'center', justifyContent: 'center' }}><Txt bold>Cancel</Txt></Press>
                    <Press onPress={() => post('out', 'pg/register/out', { going_to: where, back_by: backBy }, () => { setOutOpen(false); setWhere(''); setBackBy(''); })}
                      style={{ flex: 2, height: 46, borderRadius: 12, backgroundColor: '#B45309', alignItems: 'center', justifyContent: 'center' }}><Txt bold color="#fff">{busy === 'out' ? 'Saving…' : 'Mark me out'}</Txt></Press>
                  </View>
                </View>
              )}
            </View>
          </View>

          {/* Leave */}
          <View style={card}>
            <View style={[st.row, { justifyContent: 'space-between' }]}>
              <View style={{ flex: 1 }}><Txt k="titleMedium" bold>Leave</Txt><Txt k="bodySmall" color={Brand.Muted}>Going home or away for a few days? Tell your owner here.</Txt></View>
              {!open ? <Press onPress={() => setOpen(true)} accessibilityRole="button" style={{ borderRadius: 999, backgroundColor: INDIGO, paddingHorizontal: 14, paddingVertical: 9 }}><Txt k="labelLarge" bold color="#fff">+ Apply</Txt></Press> : null}
            </View>
            {open ? (
              <View style={{ gap: 10, marginTop: 12 }}>
                <Pressable onPress={() => setPick(true)} accessibilityRole="button" style={{ borderRadius: 14, backgroundColor: '#F1F4F8', padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Icon name="event" size={20} color={INDIGO} />
                  <View style={{ flex: 1 }}><Txt k="labelSmall" color={Brand.Muted}>Leaving → coming back</Txt><Txt k="titleSmall" bold>{from ? `${shortDate(from)} → ${to ? shortDate(to) : '?'}` : 'Choose the days'}</Txt></View>
                </Pressable>
                <Field label="Going to" value={going} onChange={setGoing} placeholder="e.g. Home, Madurai" maxLength={160} />
                <Field label="Reason (optional)" value={reason} onChange={setReason} placeholder="e.g. Pongal holidays" maxLength={300} />
                <Field label="Phone while away (optional)" value={contact} onChange={setContact} keyboard="phone-pad" maxLength={20} />
                <View style={[st.row, { gap: 10 }]}>
                  <Press onPress={() => setOpen(false)} style={{ flex: 1, height: 46, borderRadius: 12, borderWidth: 1.5, borderColor: Brand.Line, alignItems: 'center', justifyContent: 'center' }}><Txt bold>Cancel</Txt></Press>
                  <Press onPress={() => post('leave', 'pg/register/leave', { from, to, going_to: going, reason, contact }, () => { setOpen(false); setFrom(''); setTo(''); setGoing(''); setReason(''); setContact(''); })}
                    style={{ flex: 2, height: 46, borderRadius: 12, backgroundColor: INDIGO, alignItems: 'center', justifyContent: 'center' }}><Txt bold color="#fff">{busy === 'leave' ? 'Sending…' : 'Send to my owner'}</Txt></Press>
                </View>
                <DateRangeSheet open={pick} start={from} end={to} title="Leaving and coming back" onClose={() => setPick(false)} onPick={(a, b) => { setFrom(a); setTo(b); }} onDone={() => setPick(false)} />
              </View>
            ) : null}
            {objs(d, 'leaves').length ? <View style={{ marginTop: 12, gap: 8 }}>
              {objs(d, 'leaves').map((x) => {
                const [lb, bg, fg] = STATE[text(x, 'state')] || STATE.upcoming;
                return (
                  <View key={int(x, 'id')} style={{ borderRadius: 14, borderWidth: 1, borderColor: Brand.Line, padding: 12, opacity: text(x, 'state') === 'cancelled' ? 0.6 : 1 }}>
                    <View style={[st.row, { justifyContent: 'space-between', gap: 8 }]}>
                      <Txt k="titleSmall" bold style={{ flex: 1 }}>{text(x, 'label')}</Txt>
                      <View style={[st.row, { gap: 6 }]}>{text(x, 'status') === 'ok' ? <Pill label="Owner: OK" bg="#DCFCE7" fg="#166534" /> : text(x, 'state') !== 'cancelled' ? <Pill label="Sent" bg="#F1F5F9" fg="#475569" /> : null}<Pill label={lb} bg={bg} fg={fg} /></View>
                    </View>
                    <Txt k="bodySmall" color={Brand.Muted}>{text(x, 'going_to')}{str(x, 'reason') ? ` · ${str(x, 'reason')}` : ''}</Txt>
                    {str(x, 'owner_note') ? <Txt k="bodySmall" color={INDIGO} style={{ marginTop: 4 }}>Owner: {str(x, 'owner_note')}</Txt> : null}
                    {bool(x, 'can_cancel') ? <Pressable onPress={() => Alert.alert('Cancel this leave?', text(x, 'label'), [{ text: 'No' }, { text: 'Yes, cancel', style: 'destructive', onPress: () => post('c' + int(x, 'id'), `pg/register/leave/${int(x, 'id')}/cancel`, {}) }])} accessibilityRole="button" style={{ marginTop: 6 }}><Txt k="labelMedium" bold color="#B42318">{busy === 'c' + int(x, 'id') ? 'Cancelling…' : 'Cancel leave'}</Txt></Pressable> : null}
                  </View>
                );
              })}
            </View> : !open ? <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 10 }}>No leave yet.</Txt> : null}
          </View>

          {/* recent in / out */}
          {objs(d, 'moves').filter((m) => !bool(m, 'out')).length ? (
            <View style={card}>
              <Txt k="titleMedium" bold style={{ marginBottom: 6 }}>Recent in / out</Txt>
              {objs(d, 'moves').filter((m) => !bool(m, 'out')).slice(0, 10).map((m) => (
                <View key={int(m, 'id')} style={[st.row, { gap: 10, paddingVertical: 7 }]}>
                  <Icon name="swap-vert" size={18} color={Brand.Muted} />
                  <Txt k="bodySmall" style={{ flex: 1 }}>{str(m, 'going_to') ? `${str(m, 'going_to')} · ` : ''}{text(m, 'label')}</Txt>
                </View>
              ))}
            </View>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

/** Owner: My PGs → Students register (leave and who is out). */
export function PgOwnerRegisterScreen() {
  const l = useLoader(() => Api.get('hostapp/pgs/register'), []);
  const [data, setData] = useState<J | null>(null);
  const d = data || l.data;
  const [busy, setBusy] = useState(0);
  const cohost = obj(d, 'cohost');
  const mark = async (id: number) => {
    setBusy(id);
    try { setData(await Api.post(`hostapp/pgs/register/leave/${id}`, { status: 'ok' })); } catch (e) { Alert.alert('Register', errorText(e)); } finally { setBusy(0); }
  };
  const out = objs(d, 'out'); const leaves = objs(d, 'leaves'); const many = objs(d, 'pgs').length > 1;
  return (
    <View style={{ flex: 1, backgroundColor: '#F6F8FB' }}>
      <ColorHeader title="Students register" sub="Leave and in / out" onBack={Nav.back} />
      {l.loading && !d ? <Loading /> : l.error && !d ? <ErrorBox message={l.error} onRetry={l.reload} /> : cohost ? (
        <View style={{ padding: 16 }}><Notice text={`${text(cohost, 'title')}. Your students' register is in TripArro Co host with your residents.`} /><PrimaryButton text={text(cohost, 'button', 'Open TripArro Co host')} onPress={() => Nav.openLink(text(cohost, 'url'))} /></View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          <View style={[st.row, { gap: 10, marginBottom: 12 }]}>
            {[[objs(d, 'residents').length, 'students linked', Brand.Ink], [out.length, 'out now', '#B45309'], [out.filter((m) => bool(m, 'late')).length, 'late', '#B42318']].map(([n, lb, c]) => (
              <View key={String(lb)} style={[card, { flex: 1, marginBottom: 0, alignItems: 'center' }]}><Txt style={{ fontSize: 26, lineHeight: 30 }} bold color={String(c)}>{String(n)}</Txt><Txt k="labelSmall" color={Brand.Muted}>{String(lb)}</Txt></View>
            ))}
          </View>
          <View style={card}>
            <Txt k="titleMedium" bold style={{ marginBottom: 6 }}>Out right now</Txt>
            {out.length ? out.map((m) => (
              <View key={int(m, 'id')} style={[st.row, { gap: 10, paddingVertical: 8 }]}>
                <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' }}><Txt bold color={INDIGO}>{text(m, 'student').slice(0, 1).toUpperCase()}</Txt></View>
                <View style={{ flex: 1 }}><Txt k="titleSmall" bold>{text(m, 'student')}</Txt><Txt k="bodySmall" color={Brand.Muted}>{str(m, 'going_to') ? `${str(m, 'going_to')} · ` : ''}{text(m, 'label')}{many ? ` · ${text(m, 'pg')}` : ''}</Txt></View>
                {bool(m, 'late') ? <Pill label="Late" bg="#FEE2E2" fg="#B42318" /> : <Pill label="Out" bg="#FEF3C7" fg="#92400E" />}
              </View>
            )) : <Txt k="bodySmall" color={Brand.Muted}>Everyone is in.</Txt>}
          </View>
          <View style={card}>
            <Txt k="titleMedium" bold style={{ marginBottom: 6 }}>Leave</Txt>
            {leaves.length ? leaves.map((x) => {
              const [lb, bg, fg] = STATE[text(x, 'state')] || STATE.upcoming;
              return (
                <View key={int(x, 'id')} style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: '#F1F2F6', opacity: text(x, 'state') === 'over' ? 0.6 : 1 }}>
                  <View style={[st.row, { justifyContent: 'space-between', gap: 8 }]}><Txt k="titleSmall" bold style={{ flex: 1 }}>{text(x, 'student')}</Txt><Pill label={lb} bg={bg} fg={fg} /></View>
                  <Txt k="bodySmall" color={Brand.Muted}>{text(x, 'label')} · {text(x, 'going_to')}{str(x, 'reason') ? ` · ${str(x, 'reason')}` : ''}{str(x, 'contact') ? ` · 📞 ${str(x, 'contact')}` : ''}{many ? ` · ${text(x, 'pg')}` : ''}</Txt>
                  {text(x, 'status') === 'ok' ? <Txt k="labelMedium" bold color="#166534" style={{ marginTop: 4 }}>✓ You marked it OK</Txt>
                    : text(x, 'state') !== 'over' ? <Press onPress={() => mark(int(x, 'id'))} accessibilityRole="button" style={{ alignSelf: 'flex-start', marginTop: 6, borderRadius: 999, backgroundColor: INDIGO, paddingHorizontal: 14, paddingVertical: 7 }}><Txt k="labelMedium" bold color="#fff">{busy === int(x, 'id') ? 'Saving…' : 'OK'}</Txt></Press> : null}
                </View>
              );
            }) : <Txt k="bodySmall" color={Brand.Muted}>No leave in the last 30 days or coming up.</Txt>}
          </View>
          <Txt k="bodySmall" color={Brand.Muted} center>Students fill this in from the app: My PG → Register.</Txt>
        </ScrollView>
      )}
    </View>
  );
}
