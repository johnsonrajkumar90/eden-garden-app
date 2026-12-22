/*
 * Group trips: make a trip, invite friends and family with a link or code, and plan it together —
 * bookings each person chooses to share, saved trip plans, places on a Google map, notes, a to-do list and a chat.
 */
import { Spot, townOf } from './RoutePick';
import * as Loc from '../core/location';
import { GuideCard } from './GroupGuide';
import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Constants from 'expo-constants';
import MapView, { Marker, PROVIDER_GOOGLE, PROVIDER_DEFAULT, Callout } from 'react-native-maps';
import { Api, ApiError, Upload, errorText } from '../core/api';
import { Image } from 'expo-image';
import { Picked, pickPhoto, uploadOf } from '../core/files';
import { AppState, useAppState, useLoader, useSession } from '../core/state';
import { J, arr, bool, int, num, obj, objs, str, text } from '../core/json';
import { Brand } from '../theme';
import { LightCard, BackBar, TopBar, Card, EmptyBox, ErrorBox, Gap, Icon, LinkButton, Loading, Notice, OutlineButton, Photo, PrimaryButton, Txt, prettyDate, shareLink, shortDate, st, DAYS, MONTHS, parseIso, Press } from '../ui/kit';
import { DateRangeSheet, Field } from '../ui/inputs';
import { Dialog, copyText } from '../ui/sheets';
import { MakeTripCard, TripCard, TripCover } from './GroupsUi';
import { BoardingPass, kindIcon } from './Tickets';
import { LiveSpot, PlaceSource, ServicesFinder } from './TripExtras';
import { KIND_LOOK, TabHero } from './TripUi';
import { Nav, useParams } from '../nav';
import { WebMap } from '../ui/webmap';
import { DOCK_SPACE } from '../ui/dock';

/** Opens a link from a trip: TripArro's own pages (a service, a stay, a place) open in the app; anything else in its own app. */
export const openGroupUrl = (u?: string | null) => {
  if (!u) return;
  try {
    const x = new URL(u); const site = new URL(Api.url('/'));
    if (x.host === site.host && /^\/(services|stays|resorts|places?)\/\d+/.test(x.pathname)) { Nav.openLink(u); return; }
  } catch { /* not a full address: open as it is */ }
  Linking.openURL(u).catch(() => {});
};
const prettyDay = (iso?: string | null) => { const d = parseIso(iso); return d ? `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}` : iso || ''; };
const prettyRange = (a: string, b: string) => (!b || b === a ? prettyDay(a) : prettyDay(a) + '  →  ' + prettyDay(b));

/** The list in My trips → Group trips: your group trips, make a new one, or join with a code. */
export function GroupTripsList() {
  const tick = useAppState('refreshTick');
  const session = useSession();
  const l = useLoader(() => Api.get('trip-groups'), [tick]);
  const [creating, setCreating] = useState(false);
  const [newIdea, setNewIdea] = useState('');
  const [joining, setJoining] = useState(false);
  const [sharing, setSharing] = useState<J | null>(null);
  const [made, setMade] = useState<J | null>(null);
  const [removing, setRemoving] = useState<J | null>(null);   // a trip you are deleting (you made it) or leaving
  const [removeErr, setRemoveErr] = useState<string | null>(null);
  const data = l.data;
  const remove = async () => {
    if (!removing) return;
    const id = int(removing, 'id'), mine = text(removing, 'role') === 'owner';
    try { await Api.post(mine ? `trip-groups/${id}/delete` : `trip-groups/${id}/leave`); setRemoving(null); AppState.bump(); }
    catch (e) { setRemoveErr(errorText(e)); }
  };
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: DOCK_SPACE }}>
      <GuideCard />
      <MakeTripCard onNew={(idea) => { setNewIdea(idea); setCreating(true); }} onJoin={() => setJoining(true)} />
      <Gap />
      <HowGroupTrips />
      <Gap />
      {objs(data, 'invites').map((inv) => (
        <InvitationCard key={int(inv, 'id')} inv={inv} onJoin={() => Nav.navigate(`groupjoin/${text(inv, 'code')}`)}
          onDecline={() => Api.post(`trip-groups/invites/${int(inv, 'id')}/decline`).then(() => AppState.bump()).catch(() => {})} />
      ))}
      {!session?.user ? <EmptyBox title="Sign in to plan trips together" text="Make a trip, invite family and friends, and plan it together." action="Sign in" icon="groups" onAction={() => Nav.navigate('login')} />
        : !data && l.loading ? <Loading /> : !data ? <ErrorBox message={l.error || 'Could not load your group trips.'} onRetry={l.reload} />
        : !objs(data, 'items').length ? <Txt color={Brand.Muted} style={{ padding: 8 }}>No trips yet. Name one above — or tap an idea — and share its link with family and friends.</Txt>
        : (
          <>
            <View style={[st.row, { paddingLeft: 4, paddingBottom: 12 }]}>
              <Txt k="titleLarge" bold>Your trips</Txt>
              <View style={{ marginLeft: 8, minWidth: 22, height: 22, borderRadius: 11, backgroundColor: '#C8102E', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}><Txt k="labelSmall" mono color="#FFFFFF">{objs(data, 'items').length}</Txt></View>
              <View style={{ flex: 1 }} />
              <Pressable onPress={() => setJoining(true)} style={[st.row, { gap: 4, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 12, paddingVertical: 6 }]} accessibilityLabel="Join a trip with a code"><Icon name="vpn-key" size={15} color="#1D4ED8" /><Txt k="labelMedium" bold color="#1D4ED8">Join with code</Txt></Pressable>
            </View>
            {objs(data, 'items').map((g) => <TripCard key={int(g, 'id')} g={g} onOpen={() => Nav.navigate(`group/${int(g, 'id')}`)} onShare={() => setSharing(g)} onRemove={() => { setRemoveErr(null); setRemoving(g); }} />)}
          </>
        )}
      {creating ? <NewGroupDialog idea={newIdea} onClose={() => setCreating(false)} onMade={(g) => { setCreating(false); AppState.bump(); setMade(g); }} /> : null}
      {made ? <ShareTripDialog g={made} justMade onClose={() => { const id = int(made, 'id'); setMade(null); Nav.navigate(`group/${id}`); }} /> : null}
      {sharing ? <ShareTripDialog g={sharing} justMade={false} onClose={() => setSharing(null)} /> : null}
      {removing ? (() => {
        const mine = text(removing, 'role') === 'owner', others = int(removing, 'members') - 1;
        return (
          <Dialog open onClose={() => setRemoving(null)} title={mine ? `Delete “${text(removing, 'title')}”?` : `Leave “${text(removing, 'title')}”?`}
            text={mine
              ? (others > 0 ? `The plan, posts, photos, expenses and chat are deleted for everyone — ${others} other ${others === 1 ? 'person is' : 'people are'} told. This cannot be undone.` : 'The plan, posts, photos, expenses and chat are deleted. This cannot be undone.')
              : 'The trip leaves your list and you stop getting its updates. You can join again later with its code.'}
            actions={[['Cancel', () => setRemoving(null)], [mine ? 'Delete trip' : 'Leave trip', remove, Brand.Danger]]}>
            {removeErr ? <><Gap h={8} /><Notice tone="bad" text={removeErr} /></> : null}
          </Dialog>
        );
      })() : null}
      {joining ? <JoinCodeDialog onClose={() => setJoining(false)} onCode={(c) => { setJoining(false); Nav.navigate(`groupjoin/${c}`); }} /> : null}
    </ScrollView>
  );
}

/** How group trips work: five steps, open by default until the person has a trip. */
const HOW_STEPS: [string, string, string][] = [
  ['🧳', 'Make a trip', 'Tap an idea or name your trip ("Ooty with family"), add where and when. You are the organiser.'],
  ['📨', 'Invite family & friends', 'Share the link or the 6-letter code on WhatsApp. They join from the app — no account needed to look.'],
  ['🗓️', 'Plan together', 'Add stays, places to visit, trip plans and a checklist. Everyone sees the same plan and the map.'],
  ['💬', 'Talk in the trip chat', 'One chat for the whole group, so plans don\'t get lost in other groups.'],
  ['💸', 'Share the costs', 'Add what each person spends. The app works out everyone\'s share; they pay the organiser by UPI (QR code) — TripArro never holds the money.'],
];
function HowGroupTrips() {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ borderRadius: 22, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', overflow: 'hidden' }}>
      <Pressable onPress={() => setOpen(!open)} style={[st.row, { padding: 14, gap: 10 }]} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#F9F7E6', alignItems: 'center', justifyContent: 'center' }}><Txt style={{ fontSize: 20 }}>💡</Txt></View>
        <View style={{ flex: 1 }}><Txt k="titleSmall">How group trips work</Txt><Txt k="bodySmall" color={Brand.Muted}>Plan, chat and split costs with your travel group</Txt></View>
        <Icon name={open ? 'expand-less' : 'expand-more'} color={Brand.Muted} />
      </Pressable>
      {open ? (
        <View style={{ paddingHorizontal: 14, paddingBottom: 14 }}>
          {HOW_STEPS.map(([e, t, d], i) => (
            <View key={t} style={{ flexDirection: 'row', gap: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#E2E8F0' }}>
              <View style={{ alignItems: 'center' }}>
                <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: Brand.Blue, alignItems: 'center', justifyContent: 'center' }}><Txt k="labelLarge" bold color="#fff">{i + 1}</Txt></View>
              </View>
              <View style={{ flex: 1 }}><Txt k="titleSmall">{e} {t}</Txt><Txt k="bodySmall" color={Brand.InkSoft} style={{ marginTop: 2 }}>{d}</Txt></View>
            </View>
          ))}
          <Txt k="labelSmall" color={Brand.Muted} style={{ marginTop: 6 }}>Only the organiser can delete the trip or end it; anyone can leave it.</Txt>
        </View>
      ) : null}
    </View>
  );
}

function NewGroupDialog({ idea, onClose, onMade }: { idea: string; onClose: () => void; onMade: (g: J) => void }) {
  const [title, setTitle] = useState(idea);
  const [cover, setCover] = useState<J | null>(null);   // a photo that matches the name, looked up as you type
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // where the trip is made: the phone's location becomes the trip's place (TO for favourites, the plan and the AI drive)
  const [here, setHere] = useState<{ name: string; lat: number; lng: number } | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      const r = await Loc.current(12000, true);
      if (!alive || r.kind !== 'found') return;
      const name = await townOf(r.lat, r.lng);
      if (alive) setHere({ name: name || 'Trip place', lat: r.lat, lng: r.lng });
    })();
    return () => { alive = false; };
  }, []);
  useEffect(() => {
    if (title.trim().length < 3) { setCover(null); return; }
    let alive = true;
    const t = setTimeout(() => Api.get('trip-groups/cover-suggest', { title: title.trim(), destination: '' }).then((r) => alive && setCover(r)).catch(() => alive && setCover(null)), 650);
    return () => { alive = false; clearTimeout(t); };
  }, [title]);
  const make = async () => {
    setBusy(true); setErr(null);
    try {
      const body: Record<string, any> = { title };
      if (here) { body.destination = here.name; body.lat = here.lat; body.lng = here.lng; }
      if (str(cover, 'photo')) body.cover_photo = str(cover, 'photo');
      onMade(obj(await Api.post('trip-groups', body), 'group') || {});
    } catch (e) { setErr(errorText(e)); }
    setBusy(false);
  };
  const d = new Date();
  const created = `Created ${d.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]} ${d.getFullYear()}`;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(30,6,12,0.62)', justifyContent: 'center', padding: 20 }}>
          <Pressable onPress={() => {}} style={{ borderRadius: 30, backgroundColor: '#FFFFFF', overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 30, shadowOffset: { width: 0, height: 14 }, elevation: 24 }}>
            <ScrollView style={{ maxHeight: 560 }} keyboardShouldPersistTaps="handled" bounces={false}>
              {/* the cover: a photo that matches the name, with the name over it */}
              <View style={{ height: 200 }}>
                <TripCover cover={str(cover, 'photo_url')} name={title} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} iconSize={96} />
                <LinearGradient colors={['rgba(20,4,10,0.25)', 'rgba(20,4,10,0)', 'rgba(20,4,10,0.85)']} locations={[0, 0.35, 1]} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
                <View style={[st.row, { position: 'absolute', top: 14, left: 14, right: 14 }]}>
                  <View style={[st.row, { gap: 5, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.92)', paddingHorizontal: 10, paddingVertical: 5 }]}><Icon name="groups" size={14} color="#B3122B" /><Txt k="labelSmall" bold color="#B3122B">New group trip</Txt></View>
                  <View style={{ flex: 1 }} />
                  <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="Close" style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.35)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)', alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="close" size={20} color="#FFFFFF" />
                  </Pressable>
                </View>
                <View style={{ position: 'absolute', left: 18, right: 18, bottom: 16 }}>
                  <Txt k="headlineSmall" bold color="#FFFFFF" numberOfLines={2} style={{ textShadowColor: 'rgba(0,0,0,0.45)', textShadowRadius: 8 }}>{title || 'Your trip'}</Txt>
                  <Txt k="labelMedium" color="rgba(255,255,255,0.85)">{created}</Txt>
                </View>
              </View>
              <View style={{ padding: 18, gap: 12 }}>
                <Field label="Name the trip" value={title} onChange={(v) => setTitle(v.slice(0, 80))} placeholder="Ooty with family" />
                <View style={[st.row, { gap: 10, borderRadius: 16, backgroundColor: '#FFF4F5', borderWidth: 1, borderColor: '#FBD5DA', padding: 12 }]}>
                  <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}><Icon name="place" size={20} color="#B3122B" /></View>
                  <View style={{ flex: 1 }}>
                    <Txt k="titleSmall" bold>{here ? here.name : 'Finding where you are…'}</Txt>
                    <Txt k="labelSmall" color={Brand.Muted}>{here ? 'Trip place — used as TO when you plan' : 'The trip place is set from your location'}</Txt>
                  </View>
                </View>
                <View style={[st.row, { gap: 8 }]}>
                  {[['📨', 'Invite by link'], ['🗓️', 'Plan together'], ['💸', 'Split costs']].map(([e, t]) => (
                    <View key={t} style={{ flex: 1, alignItems: 'center', borderRadius: 14, backgroundColor: '#F6F8FB', paddingVertical: 10 }}><Txt style={{ fontSize: 18 }}>{e}</Txt><Txt k="labelSmall" bold color="#334155" style={{ marginTop: 2 }}>{t}</Txt></View>
                  ))}
                </View>
                {err ? <Notice text={err} tone="bad" /> : null}
                <Press onPress={() => { if (!busy && title.trim()) make(); }} disabled={busy || !title.trim()} accessibilityRole="button" style={{ borderRadius: 18, overflow: 'hidden', opacity: title.trim() ? 1 : 0.55 }}>
                  <LinearGradient colors={['#FFD84D', '#FFC21A', '#F7AE0A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.6 }} style={[st.row, { height: 54, justifyContent: 'center', gap: 8 }]}>
                    <Icon name="rocket-launch" size={20} color="#1A1300" /><Txt k="titleSmall" bold color="#1A1300">{busy ? 'Making…' : 'Make the trip'}</Txt>
                  </LinearGradient>
                </Press>
                <Pressable onPress={onClose} accessibilityRole="button" style={{ alignSelf: 'center', paddingVertical: 4, paddingHorizontal: 12 }}><Txt k="labelLarge" bold color={Brand.InkSoft}>Cancel</Txt></Pressable>
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** A trip's own link: share it, send it on WhatsApp, copy it — everyone who opens it can join this trip. */
export function ShareTripDialog({ g, justMade, onClose }: { g: J; justMade: boolean; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const link = text(g, 'link'); const t = text(g, 'share_text') || `Join my trip "${text(g, 'title')}" on TripArro:`;
  return (
    <Dialog open onClose={onClose} title={justMade ? `“${text(g, 'title')}” is ready` : `Share “${text(g, 'title')}”`} actions={[[justMade ? 'Open the trip' : 'Done', onClose]]}>
      <ScrollView style={{ maxHeight: 460 }} keyboardShouldPersistTaps="handled">
        <Txt>Send this link to family and friends. Whoever joins sees this trip's plan, expenses, favourites and chat — your other trips stay private.</Txt>
        <View style={[st.row, { marginTop: 12, borderRadius: 14, borderWidth: 1, borderColor: Brand.Line, paddingHorizontal: 12, paddingVertical: 10 }]}>
          <View style={{ flex: 1 }}><Txt k="bodySmall" numberOfLines={1}>{link.replace('https://', '')}</Txt><Txt k="titleSmall" mono>Code {text(g, 'code')}</Txt></View>
          <LinkButton text={copied ? 'Copied' : 'Copy'} onPress={() => { copyText(link); setCopied(true); }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          <PrimaryButton text="Share" icon="share" onPress={() => shareLink(t, link)} style={{ flex: 1 }} />
          <OutlineButton text="WhatsApp" onPress={() => openGroupUrl('https://wa.me/?text=' + encodeURIComponent(`${t} ${link}`))} style={{ flex: 1 }} />
        </View>
        <View style={{ height: 1, backgroundColor: Brand.Line, marginVertical: 12 }} />
        <InviteByEmail g={g} />
      </ScrollView>
    </Dialog>
  );
}

function JoinCodeDialog({ onClose, onCode }: { onClose: () => void; onCode: (c: string) => void }) {
  const [code, setCode] = useState('');
  return (
    <Dialog open onClose={onClose} title="Join a group trip" actions={[['Cancel', onClose, Brand.InkSoft], ['Next', () => { if (code.length === 8) onCode(code); }]]}>
      <Txt k="bodySmall" color={Brand.InkSoft}>Enter the 8-letter code from the invite, or open the invite link on this phone.</Txt>
      <Gap h={8} />
      <Field label="Trip code" value={code} onChange={(v) => setCode(v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))} autoCapitalize="none" />
    </Dialog>
  );
}

/** Search a town or place (the travel planner's search) and pick it — gives the map position. */
export function PlacePicker({ label, chosen, onChoose }: { label: string; chosen: J | null; onChoose: (p: J | null) => void }) {
  const [q, setQ] = useState('');
  const [items, setItems] = useState<J[]>([]);
  useEffect(() => {
    if (q.length < 2) { setItems([]); return; }
    let alive = true;
    const t = setTimeout(() => Api.get('trip/destinations', { q }).then((r) => alive && setItems(objs(r, 'items').filter((x) => num(x, 'lat') !== null))).catch(() => alive && setItems([])), 350);
    return () => { alive = false; clearTimeout(t); };
  }, [q]);
  if (chosen) return (
    <View style={[st.row, { borderRadius: 14, backgroundColor: Brand.Sky, padding: 10 }]}>
      <Icon name="place" color={Brand.Blue} />
      <Txt bold numberOfLines={1} style={{ flex: 1, paddingHorizontal: 8 }}>{text(chosen, 'name')}</Txt>
      <LinkButton text="Change" onPress={() => { onChoose(null); setQ(''); }} />
    </View>
  );
  return (
    <View>
      <Field label={label} value={q} onChange={setQ} placeholder="Town or place" />
      {items.slice(0, 5).map((it, i) => (
        <Pressable key={i} onPress={() => onChoose(it)} style={[st.row, { paddingVertical: 8 }]}>
          <Icon name="place" size={18} color={Brand.Muted} />
          <View style={{ paddingLeft: 8, flex: 1 }}>
            <Txt numberOfLines={1}>{text(it, 'name')}</Txt>
            {text(it, 'sub') ? <Txt k="labelSmall" color={Brand.Muted} numberOfLines={1}>{text(it, 'sub')}</Txt> : null}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

/** An invite link or code opened on the phone: what trip it is, then join (sign in first when needed). */
export function GroupJoinScreen() {
  const code = useParams().code || '';
  const session = useSession();
  const l = useLoader(() => Api.get(`trip-groups/code/${code}`), [code, session?.user?.id]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [relation, setRelation] = useState('');
  const p = l.data;
  useEffect(() => { if (p && bool(p, 'member')) Nav.replace(`group/${int(p, 'id')}`); }, [p]);
  const sub = [text(p, 'destination'), text(p, 'dates') || text(p, 'created')].filter(Boolean).join(' · ');
  return (
    <View style={{ flex: 1 }}>
      <BackBar title="Join a group trip" onBack={Nav.back} />
      {!p && l.loading ? <Loading /> : !p ? <ErrorBox message={l.error || 'This trip was not found.'} onRetry={l.reload} /> : bool(p, 'member') ? <Loading /> : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: DOCK_SPACE }}>
          <Card>
            <Txt k="labelLarge" color={Brand.Coral}>{text(p, 'by')} invited you</Txt>
            <Txt k="headlineSmall" style={{ marginTop: 4 }}>{text(p, 'title')}</Txt>
            {sub ? <Txt color={Brand.InkSoft}>{sub}</Txt> : null}
            <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 6 }}>{int(p, 'members')} already planning · share bookings, places on the map, a to-do list and a chat.</Txt>
            <Txt k="labelMedium" style={{ marginTop: 12 }}>They are your…</Txt>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 6 }}>
              {[['family', 'Family'], ['friend', 'Friends'], ['partner', 'Partner'], ['colleague', 'Colleagues']].map(([v, t]) => (
                <Pressable key={v} onPress={() => setRelation(relation === v ? '' : v)} style={{ borderRadius: 50, backgroundColor: relation === v ? '#E12435' : Brand.Sky, paddingHorizontal: 14, paddingVertical: 8 }}><Txt k="labelLarge" color={relation === v ? '#FFFFFF' : Brand.InkSoft}>{t}</Txt></Pressable>
              ))}
            </ScrollView>
          </Card>
          <Gap />
          {err ? <><Notice text={err} tone="bad" /><Gap h={8} /></> : null}
          {!session?.user ? <PrimaryButton text="Sign in to join" onPress={() => Nav.navigate('login')} /> : (
            <PrimaryButton text="Join this trip" loading={busy} onPress={async () => {
              setBusy(true); setErr(null);
              try { const id = int(await Api.post('trip-groups/join', { code, relation }), 'id'); AppState.bump(); Nav.replace(`group/${id}`); } catch (e) { setErr(errorText(e)); }
              setBusy(false);
            }} />
          )}
        </ScrollView>
      )}
    </View>
  );
}

export function InviteCard({ g, newCode }: { g: J; newCode: () => void }) {
  return (
    <Card>
      <Txt k="titleMedium">Invite friends and family</Txt>
      <Txt k="bodySmall" color={Brand.InkSoft}>Send the link, or tell them the code — they join in the TripArro app or on the website.</Txt>
      <View style={[st.row, { marginTop: 10, borderRadius: 14, borderWidth: 1, borderColor: Brand.Line, padding: 12 }]}>
        <View style={{ flex: 1 }}><Txt k="labelSmall" color={Brand.Muted}>Trip code</Txt><Txt k="headlineSmall" mono>{text(g, 'code')}</Txt></View>
        <Pressable onPress={() => copyText(text(g, 'link'))} style={{ padding: 10 }} accessibilityLabel="Copy the invite link"><Icon name="content-copy" /></Pressable>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        <PrimaryButton text="Share invite" icon="share" onPress={() => shareLink(text(g, 'share_text'), text(g, 'link'))} style={{ flex: 1 }} />
        <OutlineButton text="WhatsApp" onPress={() => openGroupUrl('https://wa.me/?text=' + encodeURIComponent(text(g, 'share_text') + ' ' + text(g, 'link')))} style={{ flex: 1 }} />
      </View>
      {bool(g, 'owner') ? <LinkButton text="Make a new code (the old link stops working)" onPress={newCode} /> : null}
      <View style={{ height: 1, backgroundColor: Brand.Line, marginVertical: 10 }} />
      <InviteByEmail g={g} />
    </Card>
  );
}

/**
 * Invite by email: someone already on TripArro sees the invitation in My trips; anyone else is emailed the trip link
 * (and can be sent it on WhatsApp too). Also: send the link from your own email app.
 */
export function InviteByEmail({ g }: { g: J }) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<[string, string] | null>(null);
  const t = text(g, 'share_text') || `Join my trip "${text(g, 'title')}" on TripArro:`;
  return (
    <View>
      <Txt k="titleSmall">Invite by email</Txt>
      <Txt k="labelSmall" color={Brand.Muted}>Friends already on TripArro get the invitation in their app; others get the link by email.</Txt>
      <View style={[st.row, { marginTop: 6 }]}>
        <Field label="Email address" value={email} onChange={(v) => setEmail(v.trim().slice(0, 190))} keyboard="email-address" autoCapitalize="none" style={{ flex: 1 }} />
        <LinkButton text={busy ? 'Sending…' : 'Invite'} disabled={busy || !email.includes('@')} onPress={async () => {
          setBusy(true); setMsg(null);
          try { const r = await Api.post(`trip-groups/${int(g, 'id')}/invite`, { email }); setMsg([text(r, 'status'), text(r, 'message')]); if (['invited', 'emailed'].includes(text(r, 'status'))) setEmail(''); }
          catch (e) { setMsg(['error', errorText(e)]); }
          setBusy(false);
        }} />
      </View>
      {msg ? (
        <>
          <Notice text={msg[1]} tone={['invited', 'emailed', 'member'].includes(msg[0]) ? 'ok' : 'bad'} style={{ marginTop: 6 }} />
          {msg[0] === 'emailed' || msg[0] === 'not_sent' ? <OutlineButton text="Also send on WhatsApp" onPress={() => openGroupUrl('https://wa.me/?text=' + encodeURIComponent(t + ' ' + text(g, 'link')))} style={{ marginTop: 6 }} /> : null}
        </>
      ) : null}
      <LinkButton text="Or send the link from your email app" onPress={() => openGroupUrl(`mailto:?subject=${encodeURIComponent('Join my trip: ' + text(g, 'title'))}&body=${encodeURIComponent(t + '\n' + text(g, 'link'))}`)} />
    </View>
  );
}

/** An invitation waiting for me: join or say no. */
function InvitationCard({ inv, onJoin, onDecline }: { inv: J; onJoin: () => void; onDecline: () => void }) {
  const sub = [text(inv, 'destination'), text(inv, 'dates')].filter(Boolean).join(' · ');
  return (
    <LightCard colors={['#E5EEFF', '#F1F5F9', '#FFFFFF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ marginBottom: 10, borderRadius: 22, borderWidth: 1, borderColor: '#B81D2B33', padding: 16 }}>
      <Txt k="labelLarge" color={Brand.Blue}>{text(inv, 'by')} invited you</Txt>
      <Txt k="titleLarge">{text(inv, 'trip')}</Txt>
      {sub ? <Txt k="bodySmall" color={Brand.InkSoft}>{sub}</Txt> : null}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        <PrimaryButton text="Join the trip" onPress={onJoin} style={{ flex: 1 }} />
        <OutlineButton text="No thanks" onPress={onDecline} />
      </View>
    </LightCard>
  );
}

/** The trip's places for the map: every pin, or the destination when there are none. */
function mapPins(g: J): J[] {
  const pins = objs(g, 'pins').filter((p) => num(p, 'lat') !== null);
  if (pins.length) return pins;
  const d = arr<number>(g, 'dest');
  return d.length === 2 ? [{ lat: d[0], lng: d[1], label: text(g, 'destination') || text(g, 'title'), kind: 'destination' }] : [];
}
const pinColour = (k: string) => (k === 'destination' ? '#E12435' : k === 'booking' ? '#1F6FEB' : k === 'fav' ? '#E8452F' : '#13945A');
const hasMapsKey = Platform.OS === 'ios';   // Android: the Google map in a web view (the website's Maps key) — the native one needs its own key

/** Google Map of the trip (the destination, places to visit, booked stays) with buttons to open it in Google Maps. */
export function GroupMap({ g, tall }: { g: J; tall: boolean }) {
  const map = obj(g, 'map'); if (!map) return null;
  const pins = mapPins(g);
  const all = objs(g, 'pins');
  const lats = pins.map((p) => num(p, 'lat')!); const lngs = pins.map((p) => num(p, 'lng')!);
  const region = pins.length ? {
    latitude: (Math.min(...lats) + Math.max(...lats)) / 2, longitude: (Math.min(...lngs) + Math.max(...lngs)) / 2,
    latitudeDelta: Math.max(0.05, (Math.max(...lats) - Math.min(...lats)) * 1.6), longitudeDelta: Math.max(0.05, (Math.max(...lngs) - Math.min(...lngs)) * 1.6),
  } : null;
  return (
    <View style={{ backgroundColor: '#FFFFFF' }}>
      <View style={{ height: tall ? 420 : 220 }}>
        {!region ? (
          <View style={{ flex: 1, backgroundColor: '#E6EEF9', alignItems: 'center', justifyContent: 'center' }}><Txt color={Brand.Muted} center style={{ padding: 24 }}>Add places to the plan (or a destination) to see them on the map.</Txt></View>
        ) : hasMapsKey ? (
          <MapView style={{ flex: 1 }} provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : PROVIDER_DEFAULT} initialRegion={region} toolbarEnabled zoomControlEnabled>
            {pins.map((p, i) => (
              <Marker key={i} coordinate={{ latitude: num(p, 'lat')!, longitude: num(p, 'lng')! }} pinColor={pinColour(text(p, 'kind'))} title={text(p, 'label')} description="Tap here for directions"
                onCalloutPress={() => openGroupUrl(`https://www.google.com/maps/dir/?api=1&destination=${num(p, 'lat')},${num(p, 'lng')}`)} />
            ))}
          </MapView>
        ) : (
          // no Android Maps key in this build: the same Google map, drawn with the website's Maps key
          <WebMap height={tall ? 420 : 220} pins={pins.map((pp) => ({ lat: num(pp, 'lat')!, lng: num(pp, 'lng')!, label: text(pp, 'label'), color: pinColour(text(pp, 'kind')) }))} />
        )}
      </View>
      <View style={{ padding: 12 }}>
        {tall ? all.map((p, i) => (
          <Pressable key={i} onPress={() => openGroupUrl(`https://www.google.com/maps/search/?api=1&query=${num(p, 'lat')},${num(p, 'lng')}`)} style={[st.row, { paddingVertical: 6 }]}>
            <Icon name={text(p, 'kind') === 'booking' ? 'hotel' : text(p, 'kind') === 'destination' ? 'map' : 'place'} size={20} color={Brand.Coral} />
            <Txt numberOfLines={1} style={{ paddingLeft: 8, flex: 1 }}>{text(p, 'label')}</Txt>
          </Pressable>
        )) : null}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <OutlineButton text="Google Maps" icon="map" onPress={() => openGroupUrl(text(map, 'open'))} style={{ flex: 1 }} />
          {str(map, 'route') ? <OutlineButton text="Directions" icon="directions" onPress={() => openGroupUrl(str(map, 'route'))} style={{ flex: 1 }} /> : null}
        </View>
      </View>
    </View>
  );
}

/** A traveller opened a place / booking / favourite of the trip: counted so the group sees who has looked. */
export const markSeen = (groupId: number, itemId: number) => { if (groupId && itemId) Api.post(`trip-groups/${groupId}/items/${itemId}/seen`, {}).catch(() => {}); };

/** "Opened by 3 of 5 · You, Priya, Arun" under a place. */
export function SeenLine({ item, members, light }: { item: J; members: number; light?: boolean }) {
  const vs = objs(item, 'seen');
  const names = vs.map((x) => (bool(x, 'you') ? 'You' : text(x, 'name').split(' ')[0]));
  const color = light ? 'rgba(255,255,255,0.85)' : Brand.Muted;
  return (
    <View style={[st.row, { marginTop: 4 }]} accessibilityLabel={vs.length ? `Opened by ${vs.length} of ${members} travellers` : 'No one has opened it yet'}>
      <Icon name="visibility" size={13} color={color} />
      <Txt k="labelSmall" color={color} numberOfLines={1} style={{ marginLeft: 4, flex: 1 }}>
        {vs.length ? `Opened by ${vs.length} of ${Math.max(members, vs.length)} · ${names.join(', ')}` : 'No one has opened it yet'}
      </Txt>
    </View>
  );
}

/** The trip at a glance: who added how many places, and how many travellers have opened them. */
export function TripActivity({ g }: { g: J }) {
  const a = obj(g, 'activity'); if (!a) return null;
  const adders = objs(a, 'adders'); const members = int(a, 'members') || 1; const openers = int(a, 'openers');
  if (!adders.length) return null;
  return (
    <View style={{ borderRadius: 20, backgroundColor: '#E8E9F7', borderWidth: 1, borderColor: '#E2E8F0', padding: 12, marginBottom: 12 }}>
      <View style={st.row}>
        <View style={{ flex: 1 }}>
          <Txt k="titleSmall">{int(a, 'added')} {int(a, 'added') === 1 ? 'place' : 'places'} added by {adders.length} of {members} {members === 1 ? 'traveller' : 'travellers'}</Txt>
          <Txt k="labelSmall" color={Brand.Muted}>{openers ? `${openers} of ${members} opened them · ${int(a, 'opens')} ${int(a, 'opens') === 1 ? 'tap' : 'taps'}` : 'No one has opened them yet'}</Txt>
        </View>
        <Icon name="groups" size={24} color={Brand.Coral} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
        {adders.map((x) => (
          <View key={int(x, 'id')} style={[st.row, { borderRadius: 50, backgroundColor: '#FFFFFF', paddingRight: 10, paddingLeft: 3, paddingVertical: 3, borderWidth: 1, borderColor: '#E2E8F0' }]}>
            <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: bool(x, 'you') ? Brand.Teal : '#F9E6E7', alignItems: 'center', justifyContent: 'center' }}>
              <Txt k="labelSmall" bold color={bool(x, 'you') ? '#fff' : Brand.Blue}>{text(x, 'initial')}</Txt>
            </View>
            <Txt k="labelMedium" style={{ marginLeft: 5 }}>{bool(x, 'you') ? 'You' : text(x, 'name').split(' ')[0]} · {int(x, 'count')}</Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

export function GroupItem({ item, toggle, del, edit, onOpen, members }: { item: J; toggle: () => void; del: () => void; edit?: () => void; onOpen?: () => void; members?: number }) {
  const kind = text(item, 'kind');
  if (kind === 'ticket') {   // a member's travel ticket, as a boarding pass
    const t = obj(item, 'ticket'); if (!t) return null;
    return (
      <BoardingPass t={t}>
        <View style={st.row}>
          <Txt k="labelMedium" color={Brand.Muted} style={{ flex: 1 }}>Shared by {text(item, 'by')}</Txt>
          {bool(item, 'can_delete') ? <LinkButton text={bool(item, 'mine') ? 'Stop sharing' : 'Remove'} color={Brand.Muted} onPress={del} /> : null}
        </View>
      </BoardingPass>
    );
  }
  const b = obj(item, 'booking'); const p = obj(item, 'plan');
  const onPress = () => {
    if (['booking', 'plan', 'place'].includes(kind)) onOpen?.();
    if (kind === 'booking' && b) Nav.navigate(`property/${text(b, 'kind')}/${int(b, 'listing_id')}`);
    else if (kind === 'plan' && p && bool(p, 'owner')) Nav.navigate(`tripplan/${int(p, 'id')}`);
    else if (kind === 'place') { const c = arr<number>(item, 'coords'); if (c.length === 2) openGroupUrl(`https://www.google.com/maps/search/?api=1&query=${c[0]},${c[1]}`); }
    else if (kind === 'todo' && bool(item, 'can_edit')) toggle();
  };
  return (
    <Press card scaleTo={0.98} onPress={onPress} style={[st.row, { marginBottom: 8, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: Brand.Line, padding: 12, overflow: 'hidden' }]}>
      {kind === 'booking' ? <Photo url={str(b, 'image')} corner={12} style={{ width: 64, height: 64 }} />
        : str(item, 'photo') ? <Photo url={str(item, 'photo')} corner={12} style={{ width: 64, height: 64 }} />
        : <Icon name={kind === 'todo' ? (bool(item, 'done') ? 'check-box' : 'check-box-outline-blank') : kind === 'place' ? 'place' : kind === 'plan' ? 'route' : 'description'} color={kind === 'place' ? Brand.Coral : kind === 'note' ? Brand.Muted : Brand.Blue} />}
      <View style={{ flex: 1, paddingLeft: 12 }}>
        {kind === 'booking' && b ? (
          <>
            <Txt k="titleSmall" numberOfLines={2}>{text(b, 'title')}</Txt>
            <Txt k="bodySmall" color={Brand.InkSoft}>{text(b, 'dates')} · {int(b, 'guests')} guests{bool(b, 'cancelled') ? ' · cancelled' : ''}</Txt>
            <Txt k="labelSmall" color={Brand.Muted} numberOfLines={1}>{text(b, 'location')}</Txt>
          </>
        ) : kind === 'plan' && p ? (
          <>
            <Txt k="titleSmall">{text(p, 'title')}</Txt>
            <Txt k="bodySmall" color={Brand.InkSoft}>{text(p, 'from')} → {text(p, 'to')} · {Math.round(num(p, 'km') || 0)} km</Txt>
          </>
        ) : (
          <>
            <Txt k="titleSmall" style={kind === 'todo' && bool(item, 'done') ? { textDecorationLine: 'line-through' } : undefined}>{text(item, 'title')}</Txt>
            {str(item, 'body') ? <Txt k="bodySmall" color={Brand.InkSoft}>{str(item, 'body')}</Txt> : null}
            {str(item, 'address') && kind === 'place' ? <Txt k="labelSmall" color={Brand.Muted} numberOfLines={1}>{str(item, 'address')}</Txt> : null}
            {str(item, 'day') ? <Txt k="labelSmall" color={Brand.Blue}>{prettyDay(str(item, 'day'))}</Txt> : null}
          </>
        )}
        <Txt k="labelSmall" color={Brand.Muted}>by {text(item, 'by')}</Txt>
        {members && ['booking', 'plan', 'place'].includes(kind) ? <SeenLine item={item} members={members} /> : null}
      </View>
      {edit && bool(item, 'can_edit') && ['place', 'note', 'todo'].includes(kind) ? <Pressable onPress={edit} style={{ padding: 8 }} accessibilityLabel="Change"><Icon name="edit" color={Brand.Muted} /></Pressable> : null}
      {bool(item, 'can_delete') ? <Pressable onPress={del} style={{ padding: 8 }} accessibilityLabel="Delete"><Icon name="delete-outline" color={Brand.Muted} /></Pressable> : null}
    </Press>
  );
}

/** Add to the plan: share a booking or a saved trip plan, or add a place, a note or a to-do. */
/**
 * Add to the plan (or change something already in it, when `item` is given): a place (where you are now, or found on the
 * map), a to-do or a note — each with a day from the calendar and a photo if you like; or share one of your bookings or tickets.
 * Whatever is added is posted to the trip's feed by itself.
 */
export function AddToGroup({ id, done, item, dest = [], destName = '', onUpdate, startKind, onAiPlan, stay }: { stay?: Spot | null; id: number; done: (g: J) => void; item?: J | null; dest?: number[]; destName?: string; onUpdate?: (g: J) => void; startKind?: string; onAiPlan?: () => void }) {
  const [svc, setSvc] = useState(!item && !!onUpdate);   // the Services tab (first): TripArro services near a location
  const editing = !!item;
  const [kind, setKind] = useState(item ? text(item, 'kind') : startKind || 'place');
  const [title, setTitle] = useState(item ? text(item, 'title') : '');
  const [body, setBody] = useState(item ? text(item, 'body') : '');
  const [day, setDay] = useState(item ? text(item, 'day') : '');
  const [dayOpen, setDayOpen] = useState(false);
  const coords = item ? arr<number>(item, 'coords') : [];
  const [place, setPlace] = useState<J | null>(coords.length === 2 ? { name: text(item, 'address') || text(item, 'title'), lat: coords[0], lng: coords[1], address: text(item, 'address') } : null);
  const [changePlace, setChangePlace] = useState(!editing);
  const [here, setHere] = useState(true);        // a place: where you are now (live location), or a search
  const [autoName, setAutoName] = useState('');  // the name Google gave, replaced when another place is picked
  const [photo, setPhoto] = useState<Picked | null>(null);
  const [dropPhoto, setDropPhoto] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const share = useLoader(() => (editing ? Promise.resolve({}) : Api.get(`trip-groups/${id}/shareable`)), [id]);
  const post = async (b: Record<string, any>) => { setBusy(true); setErr(null); try { done(await Api.post(`trip-groups/${id}/items`, b)); } catch (e) { setErr(errorText(e)); } setBusy(false); };
  const s = share.data;
  const list = objs(s, kind === 'booking' ? 'bookings' : kind === 'plan' ? 'plans' : 'tickets');
  const oldPhoto = item ? str(item, 'photo') : null;
  /** After a dropped connection: the trip as it is now, if the change was saved after all. */
  const savedAlready = async (): Promise<J | null> => {
    try {
      const g = await Api.get(`trip-groups/${id}`);
      const mine = objs(g, 'items').filter((x) => bool(x, 'mine'));
      if (editing) { const now = mine.find((x) => int(x, 'id') === int(item, 'id')); return now && str(now, 'title') === title.trim() ? g : null; }
      const recent = (x: J) => { const t = Date.parse(String(str(x, 'at') || '').replace(' ', 'T')); return !isFinite(t) || Math.abs(Date.now() - t) < 15 * 60 * 1000; };
      return mine.some((x) => str(x, 'kind') === kind && str(x, 'title') === title.trim() && recent(x)) ? g : null;
    } catch { return null; }
  };
  const save = async () => {
    setBusy(true); setErr(null);
    try {
      const f: [string, string][] = [['kind', kind], ['title', title], ['body', body], ['day', day]];
      if (place && num(place, 'lat') !== null) f.push(['lat', String(num(place, 'lat'))], ['lng', String(num(place, 'lng'))], ['address', text(place, 'address') || text(place, 'name')]);
      else if (editing && kind === 'place' && changePlace) f.push(['lat', ''], ['lng', '']);
      if (dropPhoto && !photo) f.push(['remove_photo', '1']);
      const files: Upload[] = photo ? [await uploadOf('photo', photo, 'plan')] : [];
      const path = editing ? `trip-groups/${id}/items/${int(item, 'id')}/edit` : `trip-groups/${id}/items`;
      try {
        done(await Api.postMultipart(path, f, files));
      } catch (e) {
        // the connection dropped: it may still have been saved — look before saying it failed (and before trying again, so nothing is added twice)
        if (!(e instanceof ApiError) || e.status !== 0) throw e;
        const saved = await savedAlready();
        if (saved) { done(saved); return; }
        if (e.code !== 'no_answer') throw e;
        done(await Api.postMultipart(path, f, files));   // the website is reachable: one more try
      }
    } catch (e) { setErr(errorText(e)); }
    setBusy(false);
  };
  const shownPhoto = photo ? photo.uri : !dropPhoto ? oldPhoto : null;
  return (
    <View>
      <TabHero colors={['#E12435', '#C8102E', '#9E0F26']} emoji={editing ? '✏️' : KIND_LOOK[kind]?.[0] || '➕'}
        title={editing ? 'Change ' + (kind === 'todo' ? 'to-do' : kind) : 'Add to the plan'}
        sub={editing ? 'Everyone in the trip sees the change.' : 'Shared with everyone in the trip, and posted for them.'} />
      {!editing ? (
        <View style={{ paddingTop: 14, paddingBottom: 12 }}>
          {([['Write something', ['place', 'todo', 'note']], ['Share yours', ['booking', 'plan']]] as [string, string[]][]).map(([head, ks]) => (
            <View key={head} style={{ marginBottom: 10 }}>
              <Txt k="labelMedium" color={Brand.InkSoft} style={{ marginBottom: 6, marginLeft: 2 }}>{head}</Txt>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {ks.map((v) => {
                  const on = kind === v; const [e, , ink, soft] = KIND_LOOK[v];
                  const label = v === 'booking' ? 'My booking' : v === 'ticket' ? 'My ticket' : KIND_LOOK[v][1];
                  return (
                    <Pressable key={v} onPress={() => { setKind(v); setErr(null); }} accessibilityRole="button" accessibilityState={{ selected: on }}
                      style={({ pressed }) => ({ flex: 1, alignItems: 'center', borderRadius: 20, paddingVertical: 12, backgroundColor: on ? ink : soft, transform: [{ scale: pressed ? 0.96 : 1 }],
                        shadowColor: ink, shadowOpacity: on ? 0.3 : 0, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: on ? 4 : 0 })}>
                      <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: on ? 'rgba(15,32,56,0.25)' : '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}><Txt style={{ fontSize: 20, lineHeight: 26 }}>{e}</Txt></View>
                      <Txt k="labelMedium" bold color={on ? '#fff' : ink} style={{ marginTop: 6 }}>{label}</Txt>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}
        </View>
      ) : <Gap h={12} />}
      {err ? <><Notice text={err} tone="bad" /><Gap h={8} /></> : null}
      {['booking', 'ticket', 'plan'].includes(kind) ? (
        <>
          {kind === 'plan' && onAiPlan ? (
            <Pressable onPress={onAiPlan} accessibilityRole="button" style={({ pressed }) => [st.row, { marginBottom: 10, borderRadius: 20, backgroundColor: pressed ? '#E3E8FC' : '#E4E8FB', borderWidth: 1.5, borderColor: '#E2E8F0', padding: 12 }]}>
              <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: '#6A3FE0', alignItems: 'center', justifyContent: 'center' }}><Icon name="auto-awesome" color="#fff" /></View>
              <View style={{ flex: 1, marginLeft: 10 }}><Txt k="titleSmall">Plan the drive with TripArro AI</Txt><Txt k="bodySmall" color={Brand.InkSoft}>Breaks, meals, fuel and EV charging, timed along your road.</Txt></View>
              <Icon name="chevron-right" color="#6A3FE0" />
            </Pressable>
          ) : null}
          {!s && share.loading ? <Loading /> : !list.length ? <Txt color={Brand.InkSoft} center style={{ borderRadius: 20, backgroundColor: KIND_LOOK[kind][3], padding: 18 }}>{kind === 'plan' ? 'No saved trip plans yet — make one in the Trip planner, save it, then share it here.' : kind === 'booking' ? 'You have no upcoming stay or resort bookings to share.' : 'No tickets yet — add them in My trips → Tickets (from Gmail or by hand).'}</Txt>
            : list.map((x, i) => (
              <Pressable key={i} disabled={busy} onPress={() => post({ kind, ref: text(x, 'ref') })} style={({ pressed }) => [st.row, { marginVertical: 5, borderRadius: 20, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: pressed ? KIND_LOOK[kind][3] : '#FFFFFF', padding: 12 }]}>
                <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: KIND_LOOK[kind][3], alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={kind === 'booking' ? 'hotel' : kind === 'plan' ? 'route' : kindIcon(text(x, 'kind'))} size={21} color={KIND_LOOK[kind][2]} />
                </View>
                <View style={{ flex: 1, paddingHorizontal: 10 }}><Txt k="titleSmall" numberOfLines={2}>{text(x, 'title')}</Txt>{str(x, 'dates') ? <Txt k="bodySmall" color={Brand.InkSoft}>{str(x, 'dates')}</Txt> : null}</View>
                <View style={[st.row, { borderRadius: 50, backgroundColor: KIND_LOOK[kind][2], paddingHorizontal: 12, paddingVertical: 7 }]}><Icon name="share" size={14} color="#fff" /><Txt k="labelMedium" bold color="#fff" style={{ marginLeft: 4 }}>Share</Txt></View>
              </Pressable>
            ))}
          {kind === 'booking' ? <Txt k="labelSmall" color={Brand.Muted} style={{ marginTop: 8 }}>The group sees the stay, dates and number of guests — not the price or your contact details.</Txt> : null}
        </>
      ) : (
        <>
          {kind === 'place' ? (
            editing && !changePlace ? (
              <View style={[st.row, { borderRadius: 16, backgroundColor: Brand.Field, padding: 12, marginBottom: 10 }]}>
                <Icon name="place" color={Brand.Blue} />
                <Txt style={{ flex: 1, marginLeft: 8 }} numberOfLines={2}>{place ? text(place, 'name') : 'No place on the map'}</Txt>
                <LinkButton text="Change" onPress={() => setChangePlace(true)} />
              </View>
            ) : (
              <>
                <PlaceSource here={here} onHere={(v) => { setHere(v); setPlace(null); if (title === autoName) setTitle(''); setAutoName(''); }}
                  services={svc} onServices={!editing && onUpdate ? setSvc : undefined} />
                <Gap h={10} />
                {svc ? null : here ? <LiveSpot onSpot={(n, la, ln) => { setPlace({ name: n, lat: la, lng: ln }); setTitle((t) => { if (!t || t === autoName) { setAutoName(n); return n; } return t; }); }} />
                  : <PlacePicker label="Find the place on the map" chosen={place} onChoose={(p) => { setPlace(p); if (p && (!title || title === autoName)) { setTitle(text(p, 'name')); setAutoName(text(p, 'name')); } }} />}
                <Gap h={10} />
              </>
            )
          ) : null}
          {kind === 'place' && svc ? <ServicesFinder groupId={id} stay={stay} dest={dest} destName={destName} onAdded={(g) => onUpdate?.(g)} /> : <>
          <View style={{ borderRadius: 24, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', padding: 14 }}>
          <Field label={kind === 'todo' ? 'What needs doing' : kind === 'place' ? 'Place name' : 'Title'} value={title} onChange={(v) => setTitle(v.slice(0, 160))} placeholder={kind === 'place' ? 'e.g. Doddabetta Peak' : ''} />
          <Gap h={8} />
          {kind !== 'todo' ? <><Field label="Details (optional)" value={body} onChange={(v) => setBody(v.slice(0, 2000))} lines={3} /><Gap h={8} /></> : null}
          {/* the day, from a calendar */}
          <Pressable onPress={() => setDayOpen(true)} style={[st.row, { borderRadius: 16, backgroundColor: Brand.Field, paddingHorizontal: 14, paddingVertical: 12 }]} accessibilityRole="button" accessibilityLabel="Choose the day">
            <Icon name="event" color={Brand.Ink} />
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Txt k="labelMedium" color={Brand.Muted}>Day (optional)</Txt>
              <Txt k="bodyLarge">{day ? prettyDay(day) : 'Choose a day'}</Txt>
            </View>
            {day ? <Pressable onPress={() => setDay('')} hitSlop={8} accessibilityLabel="Clear the day"><Icon name="close" color={Brand.Muted} /></Pressable> : <Icon name="keyboard-arrow-down" color={Brand.Muted} />}
          </Pressable>
          <DateRangeSheet open={dayOpen} single allowPast start={day} end={day} title="Which day?" onClose={() => setDayOpen(false)} onPick={(a) => setDay(a)} onDone={() => setDayOpen(false)} />
          <Gap h={8} />
          {/* a photo (optional) */}
          <View style={[st.row, { gap: 10, borderRadius: 20, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#F7E9F1', backgroundColor: '#FFFFFF', padding: 10 }]}>
            {shownPhoto ? (
              <View>
                <Image source={{ uri: shownPhoto }} style={{ width: 72, height: 72, borderRadius: 14 }} contentFit="cover" />
                <Pressable onPress={() => { setPhoto(null); setDropPhoto(true); }} hitSlop={6} style={{ position: 'absolute', top: -6, right: -6, width: 24, height: 24, borderRadius: 12, backgroundColor: Brand.Ink, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Remove the photo"><Icon name="close" size={14} color="#fff" /></Pressable>
              </View>
            ) : null}
            <OutlineButton text={shownPhoto ? 'Change photo' : 'Add a photo (optional)'} icon="add-photo-alternate" style={{ flex: 1 }} onPress={async () => { const p = await pickPhoto('album'); if (p) { setPhoto(p); setDropPhoto(false); } }} />
            <Pressable onPress={async () => { const p = await pickPhoto('camera'); if (p) { setPhoto(p); setDropPhoto(false); } }} style={[st.headBtn]} accessibilityLabel="Take a photo"><Icon name="photo-camera" color={Brand.Ink} /></Pressable>
          </View>
          </View>
          <Gap />
          <PrimaryButton text={editing ? 'Save changes' : 'Add to the plan'} loading={busy} disabled={!title.trim()} onPress={save} />
          {!editing ? <Txt k="labelSmall" color={Brand.Muted} style={{ marginTop: 8 }}>It is posted to the trip for everyone. Only you and the person who made the trip can change or remove it.</Txt> : null}
          </>}
        </>
      )}
    </View>
  );
}

/** Group trips (from the floating button): your trips with family and friends. */
export function GroupsHub() {
  return (
    <View style={{ flex: 1 }}>
      <TopBar style={{ paddingHorizontal: 14, paddingTop: 6, paddingBottom: 14 }}>
        <View style={[st.row, { gap: 10 }]}>
          <View style={{ flex: 1, paddingLeft: 4 }}>
            <Txt k="titleLarge" bold color="#fff" style={{ fontSize: 19 }}>Group trips</Txt>
            <Txt k="bodySmall" color="rgba(255,255,255,0.85)">Plan stays, places and costs with family and friends</Txt>
          </View>
          <Press onPress={() => Nav.navigate('groupguide')} style={[st.row, { borderRadius: 50, backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', paddingHorizontal: 11, paddingVertical: 7 }]} accessibilityLabel="How group trips work">
            <Icon name="help-outline" size={16} color="#fff" /><Txt k="labelMedium" bold color="#fff" style={{ marginLeft: 4 }}>How it works</Txt>
          </Press>
        </View>
      </TopBar>
      <View style={{ height: 12 }} />
      <View style={{ flex: 1 }}><GroupTripsList /></View>
    </View>
  );
}
