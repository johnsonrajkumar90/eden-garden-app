/*
 * One group trip, as a dark glass dashboard: the trip photos sliding by, dates and name, trip readiness, chat and
 * travellers, an invite strip, four shortcuts (add to the plan, trip docs, expenses, checklist), then posts, the plan,
 * favourites and the map. Sheets: add, people, docs, checklist, readiness, expenses (with receipt scan), favourites, photo.
 */
import React, { ReactNode, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, FlatList, Linking, Modal, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { LiquidLayer } from '../ui/liquid';
import { QrCode } from '../ui/qr';
import { BlurView } from 'expo-blur';
import Svg, { Circle as SvgCircle } from 'react-native-svg';
import { Api, Upload, errorText } from '../core/api';
import { AppState, useLoader } from '../core/state';
import { J, arr, bool, int, num, obj, objs, str, strings, text } from '../core/json';
import { Picked, pickPhoto, shrinkPhoto, uploadOf } from '../core/files';
import { readLines, rows as textRows } from '../core/reader';
import { Brand, Fonts } from '../theme';
import { Appear, ErrorBox, Gap, Icon, Photo, LinkButton, Loading, Notice, OutlineButton, Press, PrimaryButton, Txt, money, parseIso, shareLink, st, DAYS, MONTHS , HeadButton, TopBar, LIST_PERF, GlassBlur } from '../ui/kit';
import { Field } from '../ui/inputs';
import { Dialog, Sheet, copyText } from '../ui/sheets';
import { AddToGroup, GroupItem, GroupMap, InviteCard, SeenLine, ShareTripDialog, TripActivity, markSeen, openGroupUrl } from './Groups';
import { TripCover } from './GroupsUi';
import { PostsPanel } from './TripPosts';
import { SosBar, SosSheet } from './TripSos';
import { AlbumsPanel } from './TripAlbums';
import { CoverSheet, LiveSpot, PlaceSource, ServicesFinder } from './TripExtras';
import { kmBetween, kmText, tripSpot } from './RoutePick';
import { ServiceBadges } from './Service';
import * as Loc from '../core/location';
import { UpiAppPicker } from '../ui/upi';
import { TripMapPanel } from './TripMap';
import { DayHeader, HeroButton, KIND_LOOK, TabHero } from './TripUi';
import { AiDayPlanner, DaySchedule } from './TripAiPlan';
import { Nav, intParam, useParams } from '../nav';
import { DOCK_SPACE } from '../ui/dock';
import { useSaver } from '../core/power';

// light glass (white, red and sun-yellow): frosted white panels over the app's glowing backdrop
const Frost = '#FFEDEE', FrostLine = 'rgba(255,255,255,0.95)', Soft = Brand.InkSoft;
const niceDay = (iso?: string | null) => { const d = parseIso(iso); return d ? `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}` : ''; };
const darkGlass = { borderRadius: 26, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#E2E8F0', shadowColor: '#E12435', shadowOpacity: 0.12, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 4 };

export default function GroupTripScreen() {
  const id = intParam(useParams().id);
  const [data, setData] = useState<J | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [tab, setTab] = useState('plan');
  const [sheet, setSheet] = useState('');   // add, docs, expenses, checklist, people, readiness, fav
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [coverMenu, setCoverMenu] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState<J | null>(null);   // a plan item being changed
  const load = () => { setLoading(true); Api.get(`trip-groups/${id}`).then((j) => { setData(j); setLoadErr(null); }).catch((e) => setLoadErr(errorText(e))).finally(() => setLoading(false)); };
  useEffect(load, [id]);
  const act = async (path: string, body: Record<string, any> = {}) => { try { setData(await Api.post(path, body)); setErr(null); } catch (e) { setErr(errorText(e)); } };
  const actOk = async (path: string, body: Record<string, any> = {}) => { try { setData(await Api.post(path, body)); setErr(null); return true; } catch (e) { setErr(errorText(e)); return false; } };
  const upload = async (path: string, fields: [string, string][], photo: Picked | null, after?: () => void) => {
    setBusy(true);
    try { const files: Upload[] = photo ? [await uploadOf('photo', photo, 'tg')] : []; setData(await Api.postMultipart(path, fields, files)); setErr(null); after?.(); }
    catch (e) { setErr(errorText(e)); }
    setBusy(false);
  };
  const g = data;
  if (!g) return (
    <View style={{ flex: 1 }}>
      <TopRow g={null} onCamera={() => {}} />
      {loading ? <Loading /> : <View style={{ backgroundColor: '#FFFFFF', margin: 16, borderRadius: 20 }}><ErrorBox message={loadErr || 'This trip was not found.'} onRetry={load} /></View>}
    </View>
  );
  const r = obj(g, 'readiness') || {};
  const msgs = objs(g, 'messages'); const last = msgs[msgs.length - 1];
  const members = objs(g, 'members');
  const items = objs(g, 'items');
  const docs = items.filter((x) => ['booking', 'ticket'].includes(text(x, 'kind'))).length;
  const todos = items.filter((x) => text(x, 'kind') === 'todo');
  const ex = obj(g, 'expenses') || {};
  const d1 = niceDay(str(g, 'start_date')); const d2 = niceDay(str(g, 'end_date'));
  const dest = arr<number>(g, 'dest');

  return (
    <View style={{ flex: 1 }}>
      <TopRow g={g} onCamera={() => setCoverMenu(true)} />
      <ScrollView contentContainerStyle={{ paddingBottom: DOCK_SPACE }} keyboardShouldPersistTaps="handled">
        {/* hero: the trip photo under a dark scrim — crimson ACTIVE TRIP pill, the full name, place, Track spending */}
        <View style={{ height: 250, marginHorizontal: 16, marginTop: 14, borderRadius: 26, overflow: 'hidden', backgroundColor: '#1E293B',
          shadowColor: '#1E3A5F', shadowOpacity: 0.22, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 6 }}>
          <TripSlider g={g} />
          <LinearGradient pointerEvents="none" colors={['rgba(15,23,42,0.45)', 'rgba(15,23,42,0)', 'rgba(15,23,42,0.70)', 'rgba(15,23,42,0.95)']} locations={[0, 0.3, 0.62, 1]} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
          <LinearGradient colors={['#9E0F26', '#C8102E', '#E12435']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[st.row, { position: 'absolute', left: 14, top: 14, gap: 6, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 }]}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#FFFFFF' }} />
            <Txt k="labelSmall" bold color="#FFFFFF" style={{ letterSpacing: 0.8 }}>{bool(g, 'ended') ? 'TRIP ENDED' : 'ACTIVE TRIP'}</Txt>
          </LinearGradient>
          <View style={{ position: 'absolute', left: 16, right: 16, bottom: 14 }}>
            <Txt k="headlineMedium" bold color="#FFFFFF" style={{ fontSize: 26, lineHeight: 31, textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 8 }}>{text(g, 'title')}</Txt>
            <View style={[st.row, { marginTop: 6, gap: 8 }]}>
              <Txt k="labelMedium" bold color="#BAE6FD" numberOfLines={1} style={{ flex: 1, letterSpacing: 0.6 }}>
                {[text(g, 'destination').toUpperCase(), d1 ? (d2 && d2 !== d1 ? `${d1} → ${d2}` : d1).toUpperCase() : (text(g, 'created') || '').toUpperCase()].filter(Boolean).join(' · ')}
              </Txt>
              <Pressable onPress={() => setSheet('expenses')} accessibilityRole="button" style={[st.row, { gap: 2, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.45)', paddingLeft: 11, paddingRight: 6, paddingVertical: 5 }]}>
                <Txt k="labelMedium" bold color="#FFFFFF">Track spending</Txt><Icon name="chevron-right" size={16} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>
        </View>
        <View style={{ paddingHorizontal: 16 }}>
          {/* trip readiness: its own frosted card with a progress bar */}
          <Pressable onPress={() => setSheet('readiness')} accessibilityRole="button" style={[st.glass, { borderRadius: 20, padding: 14, marginTop: 12 }]}>
            <GlassBlur radius={20} />
            <View style={st.row}>
              <LinearGradient colors={['#9E0F26', '#C8102E']} style={{ borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}><Txt k="labelSmall" mono color="#FFFFFF">{int(r, 'percent')}%</Txt></LinearGradient>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Txt k="titleSmall" bold>Trip readiness</Txt>
                <Txt k="bodySmall" color="#475569">{int(r, 'left') === 0 ? 'All set — have a great trip!' : int(r, 'left') === 1 ? 'One thing left to sort' : 'A few things left to sort'}</Txt>
              </View>
              <Icon name="checklist" size={22} color="#475569" />
            </View>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: '#E2E8F0', marginTop: 12, overflow: 'hidden' }}>
              <LinearGradient colors={['#E12435', '#F97316', '#FFC21A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${Math.max(4, Math.min(100, int(r, 'percent')))}%`, height: 8, borderRadius: 4 }} />
            </View>
          </Pressable>
          {err ? <Notice text={err} tone="bad" style={{ marginTop: 10 }} /> : null}
          {bool(g, 'ended') ? <Notice text={bool(g, 'owner') ? 'You ended this trip. The plan and expenses are closed. Open it again in Who\'s going.' : 'This trip has ended. The plan and expenses stay for everyone to look back on.'} tone="ok" style={{ marginTop: 10 }} /> : null}
          {/* trip chat and travellers, side by side */}
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>
            <Pressable onPress={() => Nav.navigate(`groupchat/${id}`)} accessibilityRole="button" style={[st.glass, { flex: 1, borderRadius: 20, padding: 14 }]}>
              <GlassBlur radius={20} />
              <View style={st.row}>
                <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#E6EEFF', alignItems: 'center', justifyContent: 'center' }}><Icon name="chat-bubble-outline" size={20} color="#1D4ED8" /></View>
                <View style={{ flex: 1 }} />
                <View style={[st.row, { gap: 4, borderRadius: 999, backgroundColor: '#FDE8EB', paddingHorizontal: 8, paddingVertical: 3 }]}><View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#C8102E' }} /><Txt k="labelSmall" bold color="#B3122B">Live</Txt></View>
              </View>
              <Txt k="titleSmall" bold style={{ marginTop: 10 }}>Trip chat</Txt>
              <Txt k="bodySmall" color="#475569" numberOfLines={1}>{last ? (bool(last, 'mine') ? 'You' : text(last, 'by').split(' ')[0]) + ': ' + text(last, 'body') : 'Say hello'}</Txt>
            </Pressable>
            <Pressable onPress={() => setSheet('people')} accessibilityRole="button" style={[st.glass, { flex: 1, borderRadius: 20, padding: 14 }]}>
              <GlassBlur radius={20} />
              <View style={st.row}>
                <Avatars initials={members.map((m) => text(m, 'initial'))} size={34} />
                <View style={{ flex: 1 }} />
                <Txt k="labelMedium" bold color="#1D4ED8">See all</Txt>
              </View>
              <Txt k="titleSmall" bold style={{ marginTop: 10 }}>{members.length} traveller{members.length === 1 ? '' : 's'}</Txt>
              <Txt k="bodySmall" color="#475569">{members.length < 2 ? 'Just you so far' : 'Planning together'}</Txt>
            </Pressable>
          </View>
          {/* invite: the code in blue mono, a yellow INVITE */}
          <Press onPress={() => setInviting(true)} style={[st.glass, st.row, { borderRadius: 20, paddingLeft: 14, paddingRight: 10, paddingVertical: 12, marginTop: 12 }]} accessibilityRole="button">
            <GlassBlur radius={20} />
            <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: '#FFF4D6', borderWidth: 1, borderColor: '#F5C451', alignItems: 'center', justifyContent: 'center' }}><Icon name="person-add-alt" color="#B45309" /></View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Txt k="titleSmall" bold>{members.length < 2 ? 'Invite family & friends' : 'Invite more people'}</Txt>
              <View style={[st.row, { gap: 6, marginTop: 3 }]}><Txt k="labelSmall" color="#475569">Code</Txt><View style={{ borderRadius: 6, borderWidth: 1, borderColor: '#93B4F5', backgroundColor: '#E6EEFF', paddingHorizontal: 7, paddingVertical: 1 }}><Txt k="labelSmall" mono color="#1D4ED8">{text(g, 'code')}</Txt></View></View>
            </View>
            <LinearGradient colors={['#FFD84D', '#FFC21A', '#F7AE0A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.6 }} style={[st.row, { borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10, shadowColor: '#F0A800', shadowOpacity: 0.45, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 3 }]}>
              <Txt k="labelMedium" bold color="#1A1300" style={{ letterSpacing: 0.6 }}>INVITE</Txt>
            </LinearGradient>
          </Press>
          <Gap h={12} />
          <SosBar onPress={() => setSheet('sos')} />
          <Gap h={12} />
          <Appear style={[st.glass, { borderRadius: 22, flexDirection: 'row', gap: 6, paddingVertical: 14, paddingHorizontal: 6 }]}>
            <GlassBlur radius={22} />
            <Shortcut icon="add-circle-outline" ball={['#FFF4D6']} tint="#B45309" label={'Add to\nthe plan'} onPress={() => setSheet('add')} />
            <Shortcut icon="folder-open" ball={['#E6EEFF']} tint="#1D4ED8" label={'Trip\ndocs'} badge={docs > 0 ? String(docs) : null} onPress={() => setSheet('docs')} />
            <Shortcut icon="account-balance-wallet" ball={['#DCFCE7']} tint="#166534" label={'Trip\nexpenses'} badge={(num(ex, 'total') || 0) > 0 ? money(num(ex, 'total')) : null} onPress={() => setSheet('expenses')} />
            <Shortcut icon="checklist" ball={['#FDE8EB']} tint="#B3122B" label={'Trip\nchecklist'} badge={todos.length ? `${todos.filter((t) => bool(t, 'done')).length}/${todos.length}` : null} onPress={() => setSheet('checklist')} />
          </Appear>
          <Gap h={18} />
          <View style={[st.glass, { flexDirection: 'row', borderRadius: 999, padding: 5 }]}>
            <GlassBlur radius={999} />
            {[['plan', 'Plan', 'event-note'], ['fav', 'Places', 'location-on'], ['map', 'Map', 'map']].map(([v, t, ic]) => (
              <Pressable key={v} onPress={() => setTab(v)} style={[st.row, { flex: 1, justifyContent: 'center', gap: 5, borderRadius: 999, backgroundColor: tab === v ? '#C8102E' : 'transparent', paddingVertical: 10,
                shadowColor: '#C8102E', shadowOpacity: tab === v ? 0.3 : 0, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: tab === v ? 3 : 0 }]} accessibilityRole="tab" accessibilityState={{ selected: tab === v }}>
                <Icon name={ic} size={17} color={tab === v ? '#FFFFFF' : '#475569'} /><Txt k="labelLarge" bold numberOfLines={1} color={tab === v ? '#FFFFFF' : '#334155'}>{t}</Txt>
              </Pressable>
            ))}
          </View>
          <Gap h={14} />
        </View>
        {tab === 'map' ? <TripMapPanel g={g} onAdd={() => setSheet('addmap')} visit={(iid) => act(`trip-groups/${id}/items/${iid}/visit`)} unmap={(iid) => act(`trip-groups/${id}/items/${iid}/toggle`)} /> : (
          <View style={{ marginHorizontal: 16 }}>
            {tab === 'fav' ? (
              <FavouritesPanel g={g} onWish={bool(g, 'owner') ? () => setSheet('wish') : undefined} onAdd={() => setSheet('fav')} wish={(iid) => act(`trip-groups/${id}/items/${iid}/wish`)} toggle={(iid) => act(`trip-groups/${id}/items/${iid}/toggle`)} del={(iid) => act(`trip-groups/${id}/items/${iid}/delete`)} />
            ) : (
              <PlanPanel id={id} g={g} onAdd={() => setSheet('add')} onAi={() => setSheet('ai')} act={act} onEdit={(it) => { setEditing(it); setSheet('edit'); }}
                feed={<PostsPanel id={id} g={g} onData={setData} />} />
            )}
          </View>
        )}
      </ScrollView>

      {inviting ? <ShareTripDialog g={g} justMade={false} onClose={() => setInviting(false)} /> : null}
      <Sheet open={coverMenu} onClose={() => setCoverMenu(false)} style={{ backgroundColor: 'rgba(255,255,255,0.98)' }}>
        {err ? <Notice text={err} tone="bad" style={{ marginBottom: 8 }} /> : null}
        {coverMenu ? <CoverSheet id={id} g={g} busy={busy}
          onAlbum={async () => { const p = await pickPhoto('album'); if (p) upload(`trip-groups/${id}/cover`, [], p); }}
          onCamera={async () => { const p = await pickPhoto('camera'); if (p) upload(`trip-groups/${id}/cover`, [], p); }}
          onDesign={async (key) => { setBusy(true); try { setData(await Api.post(`trip-groups/${id}/cover`, { design: key })); setErr(null); } catch (e) { setErr(errorText(e)); } setBusy(false); }}
          onWeb={async (photo) => { setBusy(true); try { setData(await Api.post(`trip-groups/${id}/cover`, photo ? { google_photo: photo } : { auto: 1 })); setErr(null); } catch (e) { setErr(errorText(e)); } setBusy(false); }} /> : null}
      </Sheet>
      <Sheet open={!!sheet} onClose={() => { setSheet(''); setErr(null); }} style={{ backgroundColor: 'rgba(255,255,255,0.98)' }}>
        {/* what went wrong shows here, on the sheet — not hidden behind it */}
        {err ? <Notice text={err} tone="bad" style={{ marginBottom: 8 }} /> : null}
        {sheet === 'add' ? <AddToGroup id={id} stay={tripSpot(g)} dest={dest} destName={text(g, 'destination')} onAiPlan={() => setSheet('ai')} onUpdate={(nd) => setData(nd)} done={(nd) => { setData(nd); setSheet(''); setTab('plan'); }} />
          : sheet === 'addmap' ? <AddToGroup id={id} stay={tripSpot(g)} startKind="plan" onAiPlan={() => setSheet('ai')} dest={dest} destName={text(g, 'destination')} onUpdate={(nd) => setData(nd)} done={(nd) => { setData(nd); setSheet(''); setTab('map'); }} />
          : sheet === 'edit' && editing ? <AddToGroup id={id} item={editing} done={(nd) => { setData(nd); setSheet(''); setEditing(null); }} />
          : sheet === 'sos' ? <SosSheet id={id} onData={setData} />
          : sheet === 'people' ? <PeopleSheet g={g} newCode={() => act(`trip-groups/${id}/code`)} remove={(uid) => act(`trip-groups/${id}/members/${uid}/remove`)}
            leave={async (how) => { setSheet(''); try { await Api.post(how === 'delete' ? `trip-groups/${id}/delete` : `trip-groups/${id}/leave`); AppState.bump(); Nav.back(); } catch (e) { setErr(errorText(e)); } }}
            cancelInvite={(inv) => act(`trip-groups/${id}/invites/${inv}/cancel`)} end={(ended) => { act(`trip-groups/${id}/end`, { ended: ended ? 1 : 0 }); AppState.bump(); }} />
          : sheet === 'docs' ? (
            <SheetList title="Trip docs" sub="Stays and travel tickets the group has shared.">
              {!docs ? <Txt color={Brand.Muted}>Nothing yet — share your booking or ticket with “Add to the plan”.</Txt> : null}
              {items.filter((x) => ['booking', 'ticket'].includes(text(x, 'kind'))).map((it) => <GroupItem key={int(it, 'id')} item={it} toggle={() => {}} del={() => act(`trip-groups/${id}/items/${int(it, 'id')}/delete`)} />)}
            </SheetList>
          ) : sheet === 'checklist' ? <ChecklistSheet g={g} add={(t) => act(`trip-groups/${id}/items`, { kind: 'todo', title: t })} toggle={(iid) => act(`trip-groups/${id}/items/${iid}/toggle`)} del={(iid) => act(`trip-groups/${id}/items/${iid}/delete`)} />
          : sheet === 'readiness' ? (
            <SheetList title="Trip readiness" sub={`${int(r, 'percent')}% ready`}>
              {objs(r, 'steps').map((s, i) => (
                <View key={i} style={[st.row, { paddingVertical: 8 }]}>
                  <Icon name={bool(s, 'done') ? 'task-alt' : 'add'} color={bool(s, 'done') ? Brand.Teal : Brand.Muted} />
                  <Txt k="bodyLarge" color={bool(s, 'done') ? Brand.Ink : Brand.InkSoft} style={{ marginLeft: 10 }}>{text(s, 'label')}</Txt>
                </View>
              ))}
            </SheetList>
          ) : sheet === 'expenses' ? <ExpensesSheet id={id} g={g} add={(b) => act(`trip-groups/${id}/expenses`, b)} del={(eid) => act(`trip-groups/${id}/expenses/${eid}/delete`)} act={act} />
          : sheet === 'ai' ? <AiDayPlanner g={g} onSaved={(nd) => { setData(nd); setSheet(''); setTab('plan'); }} />
          : sheet === 'wish' ? <WishListSheet groupId={id} g={g} add={(body) => actOk(`trip-groups/${id}/items`, body)} />
          : sheet === 'fav' ? <AddFavourite g={g} busy={busy} onAdded={(nd) => setData(nd)} save={(fields, photo) => upload(`trip-groups/${id}/items`, fields, photo, () => { setSheet(''); setTab('fav'); })} />
          : null}
      </Sheet>
    </View>
  );
}

function TopRow({ g, onCamera }: { g: J | null; onCamera: () => void }) {
  // the red bar every screen has: back, the trip's name, invite, change photo
  return (
    <TopBar style={[st.row, { gap: 6 }]}>
      <HeadButton icon="arrow-back" label="Back" onPress={Nav.back} />
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Txt k="titleMedium" bold numberOfLines={1}>{text(g, 'title') || 'Your trip'}</Txt>
        <Txt k="labelSmall" color={Brand.Muted}>{bool(g, 'ended') ? 'Group trip · ended' : 'Active group trip'}</Txt>
      </View>
      {g ? (
        <>
          <HeadButton icon="share" label="Invite" onPress={() => shareLink(text(g, 'share_text'), text(g, 'link'))} />

        </>
      ) : null}
    </TopBar>
  );
}

/** The readiness ring: a white disc with the percent, the arc filling in. */
function Ring({ percent }: { percent: number }) {
  const R = 26; const C = 2 * Math.PI * R;
  return (
    <View style={{ width: 58, height: 58, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={58} height={58} style={{ position: 'absolute' }}>
        <SvgCircle cx={29} cy={29} r={23} fill="#FFFFFF" />
        <SvgCircle cx={29} cy={29} r={R} stroke="#E2E8F0" strokeWidth={3} fill="none" />
        <SvgCircle cx={29} cy={29} r={R} stroke={Brand.Blue} strokeWidth={3} fill="none" strokeDasharray={`${(C * percent) / 100},${C}`} strokeLinecap="round" transform="rotate(-90 29 29)" />
      </Svg>
      <Text style={{ color: Brand.Ink, fontFamily: Fonts.bold, fontSize: 15 }}>{percent}%</Text>
    </View>
  );
}

function DarkTile({ onPress, children }: { onPress: () => void; children: ReactNode }) {
  return <Appear style={{ flex: 1 }}><Press onPress={onPress} style={[st.row, st.card8, { padding: 12 }]}>{children}</Press></Appear>;
}

function Avatars({ initials, size }: { initials: string[]; size: number }) {
  const shown = initials.slice(0, 3); const colors = ['#FFC72C', '#FF8A7A', '#8C9BF2', '#5CC29A'];
  return (
    <View style={{ width: size + size * 0.55 * Math.max(0, shown.length - 1), height: size }}>
      {shown.map((t, i) => <View key={i} style={{ position: 'absolute', left: size * 0.55 * i, width: size, height: size, borderRadius: size / 2, backgroundColor: colors[i % 4], borderWidth: 2, borderColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: Fonts.bold, fontSize: 14, color: Brand.Ink }}>{t}</Text></View>)}
    </View>
  );
}

function Shortcut({ icon, ball, tint, label, badge, onPress }: { icon: string; ball: string[]; tint: string; label: string; badge?: string | null; onPress: () => void }) {
  return (
    <View style={{ flex: 1 }}>
      <Press onPress={onPress} style={{ paddingVertical: 4, alignItems: 'center' }} accessibilityLabel={label.replace('\n', ' ')}>
        <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: ball[0], alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={26} color={tint} /></View>
        <Txt k="labelMedium" semi color={Brand.Ink} center style={{ marginTop: 8, lineHeight: 15 }}>{label}</Txt>
      </Press>
      {badge ? <View style={{ position: 'absolute', top: -6, right: 2, borderRadius: 50, backgroundColor: '#E12435', borderWidth: 1.5, borderColor: '#FFFFFF', paddingHorizontal: 6, paddingVertical: 1 }}><Txt k="labelSmall" bold color="#fff" numberOfLines={1} style={{ fontSize: 10 }}>{badge}</Txt></View> : null}
    </View>
  );
}

/** The top of the trip: its photo, then recent photos from posts, favourites and stays — sliding every few seconds (or swipe). */
function TripSlider({ g }: { g: J }) {
  const { width } = useWindowDimensions();
  const slides = arr<string>(g, 'slides').map(String).filter(Boolean);
  const [page, setPage] = useState(0);
  const list = useRef<FlatList<string>>(null);
  const dragging = useRef(false);
  const saver = useSaver();   // Battery saver: no automatic sliding
  useEffect(() => {
    if (slides.length <= 1 || saver) return;
    const t = setInterval(() => { if (!dragging.current) setPage((p) => { const n = (p + 1) % slides.length; list.current?.scrollToOffset({ offset: n * width, animated: true }); return n; }); }, 4500);
    return () => clearInterval(t);
  }, [slides.length, width, saver]);
  if (slides.length <= 1) return <TripCover cover={slides[0] || str(g, 'cover')} name={text(g, 'title') + ' ' + text(g, 'destination')} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} iconSize={200} />;
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <FlatList {...LIST_PERF} ref={list} data={slides} horizontal pagingEnabled showsHorizontalScrollIndicator={false} keyExtractor={(u, i) => u + i}
        onScrollBeginDrag={() => { dragging.current = true; }} onMomentumScrollEnd={(e) => { dragging.current = false; setPage(Math.round(e.nativeEvent.contentOffset.x / width)); }}
        renderItem={({ item, index }) => <Image source={{ uri: item }} style={{ width, height: 360, backgroundColor: '#F6E9EF' }} contentFit="cover" accessibilityLabel={`Trip photo ${index + 1} of ${slides.length}`} />} />
      <View pointerEvents="none" style={{ position: 'absolute', top: 14, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
        {slides.map((_, i) => <View key={i} style={{ height: 6, width: i === page ? 18 : 6, borderRadius: 3, backgroundColor: i === page ? '#FFFFFF' : '#0F203888' }} />)}
      </View>
    </View>
  );
}

/** The organiser's wish list (their own saved favourite places, from the Trip planner): "+" puts one into this trip's favourite places. */
const WISH_CAT: Record<string, string> = { food: 'restaurant', coffee: 'cafe', viewpoint: 'place', nature: 'place', temple: 'place', beach: 'place', shopping: 'shop', stay: 'stay', ev: 'service' };
function WishListSheet({ groupId, g, add }: { groupId: number; g: J; add: (body: Record<string, any>) => Promise<boolean> }) {
  const wl = useLoader(() => Api.get('places/mine'), [groupId]);
  const [busy, setBusy] = useState<number | null>(null);
  const [added, setAdded] = useState<number[]>([]);
  const have = new Set(objs(g, 'items').filter((x) => text(x, 'kind') === 'fav').map((x) => text(x, 'title').toLowerCase()));
  const list = wl.data ? objs(wl.data, 'items').filter((x) => !bool(x, 'hidden')) : [];
  return (
    <View>
      <View style={st.row}>
        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#EBE7F8', alignItems: 'center', justifyContent: 'center' }}><Icon name="favorite" color="#E0245E" /></View>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Txt k="titleLarge">My wish list</Txt>
          <Txt k="bodySmall" color={Brand.Muted}>Your saved places. Tap + to add one to this trip's favourite places.</Txt>
        </View>
      </View>
      <Gap h={12} />
      {wl.loading && !wl.data ? <Loading /> : wl.error ? <ErrorBox message={String(wl.error)} onRetry={wl.reload} /> : !list.length ? (
        <View style={{ borderRadius: 18, backgroundColor: '#EBE7F8', padding: 16, alignItems: 'center' }}>
          <Txt style={{ fontSize: 28 }}>💗</Txt>
          <Txt center color={Brand.InkSoft} style={{ marginTop: 4 }}>No saved places yet. Save places you love in the Trip planner (Favourite places) — they show here for every trip you organise.</Txt>
        </View>
      ) : list.map((x) => {
        const wid = int(x, 'id');
        const inTrip = added.includes(wid) || have.has(text(x, 'name').toLowerCase());
        return (
          <View key={wid} style={[st.row, { marginBottom: 8, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', padding: 8 }]}>
            <Photo url={strings(x, 'photos')[0] || null} style={{ width: 56, height: 56 }} corner={14} />
            <View style={{ flex: 1, marginLeft: 10, minWidth: 0 }}>
              <Txt k="titleSmall" numberOfLines={1}>{text(x, 'name')}</Txt>
              <Txt k="labelSmall" color="#E0245E">{text(x, 'category_label')}</Txt>
              {str(x, 'address') ? <Txt k="bodySmall" color={Brand.Muted} numberOfLines={1}>{str(x, 'address')}</Txt> : null}
            </View>
            <Pressable disabled={inTrip || busy !== null} accessibilityRole="button" accessibilityLabel={inTrip ? `${text(x, 'name')} is in this trip` : `Add ${text(x, 'name')} to this trip`}
              onPress={async () => {
                setBusy(wid);
                const ok = await add({ kind: 'fav', title: text(x, 'name'), category: WISH_CAT[text(x, 'category')] || 'other', lat: num(x, 'lat'), lng: num(x, 'lng'), address: str(x, 'address') || '', body: str(x, 'details') || '', wish_id: wid });
                if (ok) setAdded((a) => [...a, wid]);
                setBusy(null);
              }}
              style={({ pressed }) => ({ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: inTrip ? '#E3F4FC' : pressed ? '#C81E52' : '#E0245E' })}>
              {busy === wid ? <ActivityIndicator color="#FFFFFF" /> : <Icon name={inTrip ? 'check' : 'add'} size={22} color={inTrip ? '#21784E' : '#fff'} />}
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

function SheetList({ title, sub, children }: { title: string; sub?: string | null; children: ReactNode }) {
  return <View><Txt k="titleLarge">{title}</Txt>{sub ? <Txt k="bodySmall" color={Brand.Muted} style={{ marginBottom: 10 }}>{sub}</Txt> : null}{children}</View>;
}

/** The plan's sections: emoji, title, gradient and soft background. */
const PLAN_KINDS: [string, string, string, [string, string], string, string][] = [
  ['booking', '🏡', 'Stays booked', ['#16A865', '#0B7246'], '#E8F7EF', '#0B7246'],
  ['ticket', '🎫', 'Travel tickets', ['#A16BFF', '#6E45D8'], '#E4E8FB', '#5A35B8'],
  ['plan', '🧭', 'Trip plans', ['#2FA4E7', '#1A6FC4'], '#EAF2FF', '#0B5CC2'],
  ['place', '📍', 'Places to visit', ['#FF7A59', '#E2453C'], '#E8E8F7', '#B23A1F'],
  ['todo', '✅', 'To-do & packing', ['#FFB238', '#F07C00'], '#FFF4E0', '#B45309'],
  ['note', '📝', 'Notes', ['#FF6FA5', '#D63C7B'], '#EAE7F9', '#A3245E'],
];


/** The way into the AI day planner, for a plan with nothing in it yet. */
function AiPlanCard({ onPress }: { onPress: () => void }) {
  return (
    <Press onPress={onPress} style={[st.row, { marginTop: 12, borderRadius: 22, backgroundColor: '#E4E8FB', borderWidth: 1.5, borderColor: '#E2E8F0', padding: 14 }]}>
      <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: '#6A3FE0', alignItems: 'center', justifyContent: 'center' }}><Icon name="auto-awesome" color="#fff" /></View>
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Txt k="titleSmall">Plan the drive with TripArro AI</Txt>
        <Txt k="bodySmall" color={Brand.InkSoft}>Breaks, meals, fuel and EV charging along your road — you can change it all.</Txt>
      </View>
      <Icon name="chevron-right" color="#6A3FE0" />
    </Press>
  );
}

/**
 * The trip's plan: a red summary card (how many days and things, the kinds, the checklist), day chips to show one
 * day, then each day with its things on a rail in the kind's colour (things without a day last, under "Any day").
 */
function PlanPanel({ id, g, onAdd, onAi, act, onEdit, feed }: { id: number; g: J; onAdd: () => void; onAi: () => void; act: (p: string) => void; onEdit: (it: J) => void; feed?: ReactNode }) {
  const [only, setOnly] = useState<string | null>(null);   // one day picked from the chips, or all days
  const items = objs(g, 'items').filter((x) => text(x, 'kind') !== 'fav' && KIND_LOOK[text(x, 'kind')]);
  const todos = items.filter((x) => text(x, 'kind') === 'todo');
  const doneTodos = todos.filter((t) => bool(t, 'done')).length;
  if (!items.length) return (
    <View>
      <TabHero colors={['#E12435', '#C8102E', '#9E0F26']} emoji="🗓️" title="Start planning together" sub="Everything you add is shared with everyone in the trip." actions={<><HeroButton icon="auto-awesome" label="Plan the drive with AI" color="#6A3FE0" onPress={onAi} /><HeroButton icon="add" label="Add to the plan" color={Brand.Blue} onPress={onAdd} /></>} />
      <AiPlanCard onPress={onAi} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
        {PLAN_KINDS.map(([k, e, t, , soft, ink]) => (
          <Pressable key={k} onPress={onAdd} accessibilityRole="button" accessibilityLabel={'Add ' + t}
            style={({ pressed }) => ({ width: '31.5%', borderRadius: 18, backgroundColor: soft, paddingVertical: 14, alignItems: 'center', transform: [{ scale: pressed ? 0.96 : 1 }] })}>
            <Txt style={{ fontSize: 24 }}>{e}</Txt>
            <Txt k="labelMedium" bold color={ink} center style={{ marginTop: 4 }} numberOfLines={2}>{t}</Txt>
          </Pressable>
        ))}
      </View>
      {/* inside the trip plan: what travellers share — where they are, the booked stay, services added to the trip */}
      <View style={[st.row, { gap: 8, marginTop: 14, marginBottom: 8 }]}>
        <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: '#FFEAEC', alignItems: 'center', justifyContent: 'center' }}><Icon name="campaign" size={19} color="#C8102E" /></View>
        <View style={{ flex: 1 }}><Txt k="titleSmall" bold>Share with the trip</Txt><Txt k="labelSmall" color={Brand.Muted}>Where you are, your booked stay, or a service</Txt></View>
      </View>
      {feed}
    </View>
  );
  // days in order, then "Any day"
  const dayKeys = Array.from(new Set(items.map((x) => str(x, 'day') || ''))).sort((x, y) => (x === '' ? 1 : y === '' ? -1 : x.localeCompare(y)));
  const dated = dayKeys.filter(Boolean);
  const shownDays = only !== null && dayKeys.includes(only) ? [only] : dayKeys;
  const kinds = Object.keys(KIND_LOOK).filter((k) => items.some((x) => text(x, 'kind') === k));
  return (
    <View>
      <TabHero colors={['#E12435', '#C8102E', '#9E0F26']} emoji="🗓️" title="Itinerary"
        sub={`${dated.length ? `${dated.length} ${dated.length === 1 ? 'day' : 'days'} · ` : ''}${items.length} ${items.length === 1 ? 'thing' : 'things'} planned`}
        actions={<><HeroButton icon="auto-awesome" label="Plan the drive with AI" color="#6A3FE0" onPress={onAi} /><HeroButton icon="add" label="Add to the plan" color={Brand.Blue} onPress={onAdd} /></>}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 14 }}>
          {kinds.map((k) => {
            const [e, label] = KIND_LOOK[k]; const n = items.filter((x) => text(x, 'kind') === k).length;
            return (
              <View key={k} style={[st.row, { borderRadius: 50, backgroundColor: 'rgba(15,32,56,0.2)', paddingHorizontal: 10, paddingVertical: 5 }]}>
                <Txt k="labelMedium">{e}</Txt><Txt k="labelMedium" bold color="#fff" style={{ marginLeft: 4 }}>{n} {label}{n === 1 || label.endsWith('s') ? '' : 's'}</Txt>
              </View>
            );
          })}
        </View>
        {todos.length ? (
          <View style={[st.row, { marginTop: 14 }]}>
            <Txt k="labelMedium" bold color="#fff">Checklist {doneTodos}/{todos.length}</Txt>
            <View style={{ flex: 1, marginLeft: 10, height: 8, borderRadius: 4, backgroundColor: 'rgba(15,32,56,0.28)', overflow: 'hidden' }}>
              <View style={{ width: `${Math.round((doneTodos / todos.length) * 100)}%`, height: 8, borderRadius: 4, backgroundColor: '#FFD54A' }} />
            </View>
          </View>
        ) : null}
      </TabHero>

      {/* day chips */}
      {dayKeys.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 14 }}>
          {[null, ...dayKeys].map((k) => {
            const on = only === k || (k === null && (only === null || !dayKeys.includes(only)));
            const d = k ? parseIso(k) : null;
            const n = k === null ? items.length : items.filter((x) => (str(x, 'day') || '') === k).length;
            return (
              <Pressable key={k ?? 'all'} onPress={() => setOnly(k)} accessibilityRole="tab" accessibilityState={{ selected: on }}
                style={[st.row, { borderRadius: 50, paddingLeft: 14, paddingRight: 6, paddingVertical: 6, backgroundColor: on ? '#E12435' : '#FFFFFF', borderWidth: 1, borderColor: on ? '#E12435' : '#E2E8F0' }]}>
                <Txt k="labelLarge" color={on ? '#FFFFFF' : Brand.Ink}>{k === null ? 'All days' : d ? `${DAYS[d.getDay()]} ${d.getDate()}` : 'Any day'}</Txt>
                <View style={{ minWidth: 22, height: 22, borderRadius: 11, marginLeft: 6, paddingHorizontal: 5, backgroundColor: on ? 'rgba(15,32,56,0.2)' : '#E8E8F8', alignItems: 'center', justifyContent: 'center' }}>
                  <Txt k="labelSmall" bold color={on ? '#FFFFFF' : Brand.Blue}>{n}</Txt>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : <Gap h={14} />}

      {/* the plan, day by day */}
      {shownDays.map((k) => {
        const list = items.filter((x) => (str(x, 'day') || '') === k);
        return (
          <View key={k || 'any'} style={{ marginBottom: 8 }}>
            <DayHeader day={k || null} n={k ? dated.indexOf(k) + 1 : null} start={str(g, 'start_date')} anyText="Whenever suits" count={`${list.length} ${list.length === 1 ? 'thing' : 'things'}`} />
            {list.map((it, i) => {
              const [e, label, ink, soft] = KIND_LOOK[text(it, 'kind')];
              const last = i === list.length - 1;
              return (
                <View key={int(it, 'id')} style={{ flexDirection: 'row' }}>
                  <View style={{ width: 36, alignItems: 'center' }}>
                    <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: soft, alignItems: 'center', justifyContent: 'center', zIndex: 1 }}><Txt style={{ fontSize: 16, lineHeight: 20 }}>{e}</Txt></View>
                    {!last ? <View style={{ position: 'absolute', top: 38, bottom: 4, width: 2, borderRadius: 1, backgroundColor: '#F6E9ED' }} /> : null}
                  </View>
                  <View style={{ flex: 1, marginLeft: 10, marginBottom: 6 }}>
                    <Txt k="labelMedium" bold color={ink} style={{ marginTop: 8, marginBottom: 4 }}>{label}</Txt>
                    <GroupItem item={it} members={objs(g, 'members').length} onOpen={() => markSeen(id, int(it, 'id'))} toggle={() => act(`trip-groups/${id}/items/${int(it, 'id')}/toggle`)} del={() => act(`trip-groups/${id}/items/${int(it, 'id')}/delete`)} edit={() => onEdit(it)} />
                    {obj(obj(it, 'plan'), 'schedule') ? <DaySchedule schedule={obj(obj(it, 'plan'), 'schedule')!} /> : null}
                  </View>
                </View>
              );
            })}
          </View>
        );
      })}
      {/* inside the trip plan: what travellers share — where they are, the booked stay, services added to the trip */}
      <View style={[st.row, { gap: 8, marginTop: 14, marginBottom: 8 }]}>
        <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: '#FFEAEC', alignItems: 'center', justifyContent: 'center' }}><Icon name="campaign" size={19} color="#C8102E" /></View>
        <View style={{ flex: 1 }}><Txt k="titleSmall" bold>Share with the trip</Txt><Txt k="labelSmall" color={Brand.Muted}>Where you are, your booked stay, or a service</Txt></View>
      </View>
      {feed}
      <Txt k="labelSmall" color={Brand.Muted} center style={{ marginTop: 10, marginBottom: 6 }}>Only the person who added something, or who made the trip, can change it.</Txt>
    </View>
  );
}

const CAT_LOOK: Record<string, [string, [string, string]]> = {
  restaurant: ['🍽️', ['#FFB36B', '#F0723D']], cafe: ['☕', ['#D9A47A', '#9C6239']], place: ['🏞️', ['#7CC8F2', '#3B8BD9']], shop: ['🛍️', ['#8D0C40', '#D94C8A']],
  stay: ['🏡', ['#8FD9A8', '#2FA866']], service: ['🧭', ['#E5E3FC', '#7B4DFF']], other: ['📍', ['#FAE5EA', '#E2453C']],
};

/** Favourite places: a rose card (counts, who added, the wish list and Add), filters, then photo cards with the tick (map) and the heart (my wish list). */
function FavouritesPanel({ g, onAdd, wish, toggle, del, onWish }: { g: J; onAdd: () => void; wish: (id: number) => void; toggle: (id: number) => void; del: (id: number) => void; onWish?: () => void }) {
  const [show, setShow] = useState<'all' | 'map' | 'wish'>('all');
  const favs = objs(g, 'items').filter((x) => text(x, 'kind') === 'fav');
  const onMap = favs.filter((f) => bool(obj(f, 'fav'), 'visited')).length;
  const wished = favs.filter((f) => bool(obj(f, 'fav'), 'wished')).length;
  const shown = favs.filter((f) => show === 'all' || (show === 'map' ? bool(obj(f, 'fav'), 'visited') : bool(obj(f, 'fav'), 'wished')));
  // where you are (no permission prompt here): each place shows how far it is from you
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(Loc.lastFix);
  useEffect(() => { let alive = true; Loc.current(10000, false).then((r) => { if (alive && r.kind === 'found') setMe({ lat: r.lat, lng: r.lng }); }); return () => { alive = false; }; }, []);
  const act = obj(g, 'activity') || {};
  const adders = objs(act, 'adders');
  return (
    <View>
      <TabHero colors={['#F0567E', '#D6336C', '#A61E4D']} emoji="📍" title="Favourite places"
        sub={favs.length ? `${favs.length} saved · ${onMap} on the map · ${wished} in your wish list` : 'Save TripArro services and places you love — the whole trip sees them.'}
        actions={<>
          {onWish ? <HeroButton icon="favorite" label="My wish list — add my saved places to this trip" color="#E0245E" onPress={onWish} /> : null}
          <HeroButton icon="add" label="Add a favourite place" color="#ED6EA0" onPress={onAdd} />
        </>}>
        {adders.length ? (
          <View style={[st.row, { marginTop: 14, borderRadius: 18, backgroundColor: 'rgba(15,32,56,0.18)', padding: 8 }]}>
            <View style={{ flexDirection: 'row' }}>
              {adders.slice(0, 4).map((x, i) => (
                <View key={i} style={{ width: 28, height: 28, borderRadius: 14, marginLeft: i ? -8 : 0, backgroundColor: bool(x, 'you') ? '#E0FFF5' : '#FFFFFF', borderWidth: 2, borderColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center' }}>
                  <Txt k="labelSmall" bold color={bool(x, 'you') ? '#fff' : '#ED6EA0'}>{text(x, 'initial')}</Txt>
                </View>
              ))}
            </View>
            <View style={{ flex: 1, marginLeft: 8 }}>
              <Txt k="labelMedium" bold color="#fff" numberOfLines={1}>Added by {adders.map((x) => `${bool(x, 'you') ? 'you' : text(x, 'name').split(' ')[0]} ${int(x, 'count')}`).join(' · ')}</Txt>
              <Txt k="labelSmall" color="rgba(255,255,255,0.88)" numberOfLines={1}>{int(act, 'openers') ? `${int(act, 'openers')} of ${int(act, 'members')} travellers opened them` : 'No one has opened them yet'}</Txt>
            </View>
          </View>
        ) : null}
      </TabHero>

      {favs.length ? (
        <View style={{ flexDirection: 'row', gap: 8, paddingVertical: 14 }}>
          {([['all', 'All', favs.length], ['map', 'On the map', onMap], ['wish', 'My wish list', wished]] as [typeof show, string, number][]).map(([v, l, n]) => {
            const on = show === v;
            return (
              <Pressable key={v} onPress={() => setShow(v)} accessibilityRole="tab" accessibilityState={{ selected: on }}
                style={[st.row, { borderRadius: 50, paddingLeft: 13, paddingRight: 6, paddingVertical: 6, backgroundColor: on ? '#E12435' : '#FFFFFF', borderWidth: 1, borderColor: on ? '#E12435' : '#E2E8F0' }]}>
                <Txt k="labelLarge" color={on ? '#FFFFFF' : Brand.Ink}>{l}</Txt>
                <View style={{ minWidth: 22, height: 22, borderRadius: 11, marginLeft: 6, paddingHorizontal: 5, backgroundColor: on ? 'rgba(15,32,56,0.2)' : '#EBE7F8', alignItems: 'center', justifyContent: 'center' }}>
                  <Txt k="labelSmall" bold color={on ? '#FFFFFF' : '#ED6EA0'}>{n}</Txt>
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : <Gap h={14} />}

      {!favs.length ? (
        <Pressable onPress={onAdd} style={{ borderRadius: 24, borderWidth: 2, borderStyle: 'dashed', borderColor: '#F9E6F4', backgroundColor: '#EBE7F8', alignItems: 'center', padding: 24 }}>
          <Txt style={{ fontSize: 30 }}>🏞️</Txt>
          <Txt k="titleSmall" style={{ marginTop: 6 }}>No favourite places yet</Txt>
          <Txt k="bodySmall" color={Brand.InkSoft} center style={{ marginTop: 2 }}>Add TripArro services near your trip, or the place you're at right now.</Txt>
        </Pressable>
      ) : !shown.length ? (
        <Txt color={Brand.InkSoft} center style={{ marginVertical: 18 }}>{show === 'map' ? 'Nothing on the map yet — tick ✔️ a place to put it there.' : 'None in your wish list yet — tap 🤍 on a place to keep it.'}</Txt>
      ) : null}
      {shown.map((it) => <FavCard key={int(it, 'id')} me={me} item={it} members={objs(g, 'members').length} onOpen={() => markSeen(int(g, 'id'), int(it, 'id'))} wish={() => wish(int(it, 'id'))} toggle={() => toggle(int(it, 'id'))} del={() => del(int(it, 'id'))} />)}
      {favs.length ? <Txt k="labelSmall" color={Brand.Muted} center style={{ marginTop: 2, marginBottom: 6 }}>The map pin puts a place on the trip map · the heart keeps it in your own wish list</Txt> : null}
    </View>
  );
}

function FavCard({ item, toggle, del, wish, onOpen, members, me }: { item: J; toggle: () => void; del: () => void; wish: () => void; onOpen: () => void; members: number; me: { lat: number; lng: number } | null }) {
  const f = obj(item, 'fav') || {};
  const [confirm, setConfirm] = useState(false);
  const coords = arr<number>(item, 'coords');
  const visited = bool(f, 'visited');
  const wished = bool(f, 'wished');
  const canTick = bool(item, 'can_edit');
  const [emoji, grad] = CAT_LOOK[text(f, 'category')] || CAT_LOOK.other;
  const seen = objs(item, 'seen').length;
  const km = me && coords.length === 2 ? kmBetween(me, { lat: coords[0], lng: coords[1] }) : null;
  const place = text(f, 'address');
  return (
    <Appear>
      <Press card scaleTo={0.98} onPress={() => { onOpen(); if (str(f, 'maps_url')) openGroupUrl(str(f, 'maps_url')); else if (coords.length === 2) openGroupUrl(`https://www.google.com/maps/search/?api=1&query=${coords[0]},${coords[1]}`); }}
        style={[st.row, st.card8, { padding: 8, marginBottom: 10, alignItems: 'stretch', borderColor: visited ? '#9AD9B8' : '#E6E9EF', borderWidth: visited ? 1.5 : 1 }]}>
        {/* the photo */}
        <View style={{ width: 92, borderRadius: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', minHeight: 92 }}>
          {str(f, 'photo') ? <Image source={{ uri: str(f, 'photo')! }} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} contentFit="cover" accessibilityLabel={text(item, 'title')} />
            : <LinearGradient colors={grad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}><Txt style={{ fontSize: 30 }}>{emoji}</Txt></LinearGradient>}
          {visited ? <View style={{ position: 'absolute', left: 6, top: 6, borderRadius: 50, backgroundColor: '#13945A', paddingHorizontal: 6, paddingVertical: 2 }}><Txt k="labelSmall" bold color="#fff" style={{ fontSize: 10 }}>ON MAP</Txt></View> : null}
        </View>
        {/* name, category, the place and how far it is from you */}
        <View style={{ flex: 1, marginLeft: 10, justifyContent: 'space-between' }}>
          <View>
            <View style={st.row}>
              <View style={{ borderRadius: 6, backgroundColor: '#FFEDEE', paddingHorizontal: 6, paddingVertical: 2 }}><Txt k="labelSmall" bold color="#C8102E" style={{ fontSize: 10 }}>{text(f, 'category_label').toUpperCase()}</Txt></View>
              {int(f, 'stars') ? <View style={[st.row, { marginLeft: 6 }]}><Icon name="star" size={13} color="#F5A700" /><Txt k="labelSmall" bold style={{ marginLeft: 1 }}>{int(f, 'stars')}</Txt></View> : null}
              {num(f, 'google_rating') !== null ? <Txt k="labelSmall" color={Brand.Muted} style={{ marginLeft: 6 }}>Google {num(f, 'google_rating')}</Txt> : null}
            </View>
            <ServiceBadges s={f as J} />
            <Txt k="titleSmall" bold numberOfLines={2} style={{ marginTop: 3 }}>{text(item, 'title')}</Txt>
            <View style={[st.row, { marginTop: 3 }]}>
              <Icon name="place" size={13} color={Brand.Muted} />
              <Txt k="labelSmall" color={Brand.InkSoft} numberOfLines={1} style={{ flexShrink: 1, marginLeft: 2 }}>{place || 'No address'}</Txt>
            </View>
            {km !== null ? (
              <View style={[st.row, { alignSelf: 'flex-start', marginTop: 4, borderRadius: 50, backgroundColor: '#E8F7EF', paddingHorizontal: 7, paddingVertical: 2 }]}>
                <Icon name="near-me" size={12} color="#0B7246" /><Txt k="labelSmall" bold color="#0B7246" style={{ marginLeft: 3 }}>{kmText(km)} from you</Txt>
              </View>
            ) : null}
          </View>
          <View style={[st.row, { marginTop: 6 }]}>
            <Txt k="labelSmall" color={Brand.Muted} numberOfLines={1} style={{ flex: 1 }}>{bool(item, 'mine') ? 'Added by you' : 'Added by ' + text(item, 'by').split(' ')[0]}{seen ? ` · seen ${seen}/${members}` : ''}</Txt>
            {canTick || visited ? (
              <Pressable onPress={canTick ? toggle : undefined} disabled={!canTick} hitSlop={6} accessibilityRole="checkbox" accessibilityState={{ checked: visited }} accessibilityLabel={visited ? 'On the map' : 'Put it on the map'}
                style={{ width: 30, height: 30, borderRadius: 15, marginLeft: 4, backgroundColor: visited ? '#13945A' : '#F3F5F9', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={visited ? 'check' : 'add-location-alt'} size={16} color={visited ? '#fff' : Brand.InkSoft} />
              </Pressable>
            ) : null}
            <Pressable onPress={wish} hitSlop={6} accessibilityRole="button" accessibilityState={{ selected: wished }} accessibilityLabel={wished ? 'In your wish list' : 'Keep in your wish list'}
              style={{ width: 30, height: 30, borderRadius: 15, marginLeft: 4, backgroundColor: wished ? '#E0245E' : '#FCE8F1', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={wished ? 'favorite' : 'favorite-border'} size={16} color={wished ? '#fff' : '#E0245E'} />
            </Pressable>
            {bool(item, 'can_delete') ? <Pressable onPress={() => setConfirm(true)} hitSlop={6} style={{ width: 30, height: 30, borderRadius: 15, marginLeft: 4, backgroundColor: '#F3F5F9', alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={'Remove ' + text(item, 'title')}><Icon name="delete-outline" size={16} color={Brand.Muted} /></Pressable> : null}
          </View>
        </View>
      </Press>
      <Dialog open={confirm} onClose={() => setConfirm(false)} title={`Remove ${text(item, 'title')}?`} actions={[['Keep', () => setConfirm(false), Brand.InkSoft], ['Remove', () => { setConfirm(false); del(); }]]} />
    </Appear>
  );
}

/** Save a favourite place: a TripArro service near a location (searched by place), or where you are now — with your stars, a note and a photo. */
function AddFavourite({ g, busy, save, onAdded }: { g: J; busy: boolean; save: (fields: [string, string][], photo: Picked | null) => void; onAdded: (g: J) => void }) {
  const [svc, setSvc] = useState(true);
  const [name, setName] = useState('');
  const [cat, setCat] = useState('restaurant');
  const [stars, setStars] = useState(0);
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<Picked | null>(null);
  const [spot, setSpot] = useState<[string, number, number] | null>(null);
  return (
    <View>
      <Txt k="titleLarge">Save a favourite place</Txt>
      <Txt k="bodySmall" color={Brand.Muted}>The whole group sees the list. Tick a place to put it on the trip's map.</Txt>
      <Gap h={10} />
      <PlaceSource here={!svc} onHere={() => setSvc(false)} services={svc} onServices={setSvc} />
      <Gap h={10} />
      {svc ? <ServicesFinder groupId={int(g, 'id')} dest={arr<number>(g, 'dest')} destName={text(g, 'destination')} stay={tripSpot(g)} onAdded={onAdded} /> : (
        <>
          <LiveSpot onSpot={(n, la, ln) => { setSpot([n, la, ln]); if (n) setName(n); }} />
          <Gap h={10} />
          <Field label="Name" value={name} onChange={(v) => setName(v.slice(0, 160))} />
          <Gap h={8} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {objs(g, 'fav_categories').map((c) => <Pressable key={text(c, 'value')} onPress={() => setCat(text(c, 'value'))} style={{ borderRadius: 50, backgroundColor: cat === text(c, 'value') ? Brand.Blue : Brand.Sky, paddingHorizontal: 12, paddingVertical: 7 }}><Txt k="labelLarge" color={cat === text(c, 'value') ? '#fff' : Brand.InkSoft}>{text(c, 'label')}</Txt></Pressable>)}
          </ScrollView>
          <Gap h={10} />
          <Txt k="labelMedium">Your stars</Txt>
          <View style={{ flexDirection: 'row' }}>{[1, 2, 3, 4, 5].map((n) => <Pressable key={n} onPress={() => setStars(stars === n ? 0 : n)} style={{ padding: 8 }} accessibilityLabel={`${n} stars`}><Icon name={n <= stars ? 'star' : 'star-border'} color="#F2B01E" /></Pressable>)}</View>
          <Field label="Note (what to order, best time…)" value={note} onChange={(v) => setNote(v.slice(0, 600))} lines={2} />
          <Gap h={10} />
          <View style={st.row}>
            <View style={{ width: 84, height: 84, borderRadius: 16, backgroundColor: Brand.Sky, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
              {photo ? <Image source={{ uri: photo.uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" accessibilityLabel="Photo" /> : <Icon name="photo-camera" color={Brand.Blue} />}
            </View>
            <View style={{ flex: 1, paddingLeft: 10, gap: 6 }}>
              <OutlineButton text="Take a photo" icon="photo-camera" onPress={async () => { const p = await pickPhoto('camera'); if (p) setPhoto(p); }} />
              <OutlineButton text="From gallery" icon="add-photo-alternate" onPress={async () => { const p = await pickPhoto('album'); if (p) setPhoto(p); }} />
            </View>
          </View>
          <Gap h={14} />
          <PrimaryButton text="Save to favourites" loading={busy} disabled={!name.trim() || busy} onPress={() => {
            const f: [string, string][] = [['kind', 'fav'], ['title', name], ['category', cat], ['stars', String(stars)], ['body', note]];
            if (spot) f.push(['lat', String(spot[1])], ['lng', String(spot[2])]);   // pinned where you are
            save(f, photo);
          }} />
          {!name.trim() ? <Txt k="labelSmall" color={Brand.Muted} style={{ marginTop: 6 }}>Add the place's name to save it.</Txt> : null}
        </>
      )}
    </View>
  );
}

/** Travel expenses: total and per person, by category, who paid, settle-up, and the list — add what you spend. */
function ExpensesSheet({ id, g, add, del, act }: { id: number; g: J; add: (b: Record<string, any>) => void; del: (id: number) => void; act: (path: string, body?: Record<string, any>) => void }) {
  const ex = obj(g, 'expenses') || {};
  const owner = bool(g, 'owner');
  const pay = obj(ex, 'pay');
  const [upi, setUpi] = useState(str(ex, 'upi') || '');
  const [editUpi, setEditUpi] = useState(false);
  const [paidAsk, setPaidAsk] = useState<'upi' | 'cash' | null>(null);
  const [upiMsg, setUpiMsg] = useState<string | null>(null);
  const [delAsk, setDelAsk] = useState<number | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [cat, setCat] = useState('food');
  // a scanned receipt: its photo (kept with the expense), the shop, the day and the items read from it
  const [scan, setScan] = useState<J | null>(null);
  const [lines, setLines] = useState<[string, number][]>([]);
  const [scanning, setScanning] = useState(false);
  const [scanMsg, setScanMsg] = useState<string | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [payer, setPayer] = useState(int(objs(g, 'members').find((m) => bool(m, 'you')), 'id'));
  const readReceipt = async (p: Picked) => {
    setScanning(true); setScanMsg(null);
    try {
      const small = await shrinkPhoto(p, 2000);
      const ls = await readLines(small.uri);
      const txt = ls ? textRows(ls) : '';
      const r = await Api.postMultipart(`trip-groups/${id}/expenses/receipt`, [['text', txt]], [{ field: 'photo', uri: small.uri, name: `receipt-${Date.now()}.jpg`, type: 'image/jpeg' }]);
      setScan(r);
      setLines(objs(r, 'items').map((x) => [text(x, 'name'), num(x, 'amount') || 0]));
      const a = num(r, 'amount');
      if (a !== null && a > 0) setAmount(a % 1 === 0 ? String(a) : a.toFixed(2));
      if (str(r, 'merchant')) setNote((n) => n || str(r, 'merchant')!);
      if (str(r, 'category') && str(r, 'category') !== 'other') setCat(str(r, 'category')!);
      setScanMsg(bool(r, 'not_receipt') ? "This doesn't look like a bill — type the amount yourself." : a === null ? "Couldn't find the total on this receipt — type the amount. The photo is kept with the expense."
        : text(r, 'how') === 'ai' ? 'Read by TripArro AI — check the amount before adding.' : 'Read from the receipt — check the amount before adding.');
    } catch (e) { setScanMsg(errorText(e)); }
    setScanning(false);
  };
  const cats = objs(ex, 'by_category');
  const settle = objs(ex, 'settle');
  const members = objs(g, 'members');
  const people = objs(ex, 'people');
  const list = objs(ex, 'items');
  const amt = parseFloat(amount) || 0;
  const catLook = (v: string): [string, string] => EXP_LOOK[v] || EXP_LOOK.other;
  const section = (title: string, sub?: string) => (
    <View style={{ marginTop: 18, marginBottom: 8 }}>
      <Txt k="titleMedium">{title}</Txt>
      {sub ? <Txt k="bodySmall" color={Brand.InkSoft}>{sub}</Txt> : null}
    </View>
  );
  return (
    <View>
      {/* the total */}
      <TabHero colors={['#22B573', '#13945A', '#0B7246']} emoji="💸" title="Trip expenses" sub={`${int(ex, 'count')} ${int(ex, 'count') === 1 ? 'expense' : 'expenses'} · split equally between ${members.length}`}>
        <View style={[st.row, { marginTop: 14, alignItems: 'flex-end' }]}>
          <View style={{ flex: 1 }}>
            <Txt k="labelMedium" color="rgba(255,255,255,0.88)">Spent so far</Txt>
            <Text style={{ color: '#fff', fontSize: 32, lineHeight: 38, fontFamily: Fonts.b }}>{money(num(ex, 'total') || 0)}</Text>
          </View>
          <View style={{ borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.18)', paddingHorizontal: 12, paddingVertical: 8, alignItems: 'flex-end' }}>
            <Txt k="labelSmall" color="rgba(255,255,255,0.9)">Each person</Txt>
            <Text style={{ color: '#fff', fontSize: 18, lineHeight: 24, fontFamily: Fonts.b }}>{money(num(ex, 'per_person') || 0)}</Text>
          </View>
        </View>
        {cats.length ? (
          <View style={{ flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', marginTop: 14, backgroundColor: 'rgba(15,32,56,0.25)' }}>
            {cats.map((c, i) => (int(c, 'pct') > 0 ? <View key={i} style={{ flex: int(c, 'pct'), backgroundColor: catLook(text(c, 'category'))[1], borderRightWidth: 2, borderRightColor: '#E0FFF1' }} /> : null))}
          </View>
        ) : null}
      </TabHero>
      {cats.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {cats.map((c, i) => (
            <View key={i} style={[st.row, { width: '48.5%', borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', padding: 10 }]}>
              <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: catLook(text(c, 'category'))[1] + '22', alignItems: 'center', justifyContent: 'center' }}><Txt style={{ fontSize: 17, lineHeight: 22 }}>{catLook(text(c, 'category'))[0]}</Txt></View>
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Txt k="labelMedium" color={Brand.InkSoft} numberOfLines={1}>{text(c, 'label')} · {int(c, 'pct')}%</Txt>
                <Txt k="titleSmall">{money(num(c, 'amount'))}</Txt>
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {/* add an expense */}
      {section('Add an expense')}
      <View style={[st.card8, { padding: 14 }]}>
        {/* scan a receipt: the amount, shop and items fill in by themselves */}
        <View style={[st.row, { borderRadius: 14, backgroundColor: '#E8F7EF', borderWidth: 1, borderColor: '#CDEBDC', padding: 10 }]}>
          <Pressable disabled={scanning || !str(scan, 'receipt_url')} onPress={() => setViewing(str(scan, 'receipt_url'))} style={{ width: 48, height: 48, borderRadius: 14, overflow: 'hidden' }}>
            <LinearGradient colors={['#22B573', '#0B7246']} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              {str(scan, 'receipt_url') ? <Image source={{ uri: str(scan, 'receipt_url')! }} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} contentFit="cover" accessibilityLabel="Receipt" /> : <Icon name="receipt-long" color="#fff" />}
              {scanning ? <ActivityIndicator color="#FFFFFF" /> : null}
            </LinearGradient>
          </Pressable>
          <View style={{ flex: 1, paddingLeft: 10 }}>
            <Txt k="titleSmall">{scanning ? 'Reading the receipt…' : scan ? 'Receipt added' : 'Scan a receipt'}</Txt>
            <Txt k="labelSmall" color={Brand.InkSoft}>{scan ? 'Change anything below before adding.' : 'Amount, shop and items fill in by themselves.'}</Txt>
          </View>
          <Pressable disabled={scanning} onPress={async () => { const p = await pickPhoto('camera'); if (p) readReceipt(p); }} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Scan with the camera"><Icon name="photo-camera" size={20} color="#207955" /></Pressable>
          <Pressable disabled={scanning} onPress={async () => { const p = await pickPhoto('album'); if (p) readReceipt(p); }} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', marginLeft: 6 }} accessibilityLabel="Choose a receipt photo"><Icon name="add-photo-alternate" size={20} color="#207955" /></Pressable>
        </View>
        {scanMsg ? <Txt k="labelSmall" color={scan ? Brand.InkSoft : '#B45309'} style={{ marginTop: 6 }}>{scanMsg}</Txt> : null}
        {lines.length ? (
          <View style={{ marginTop: 8, borderRadius: 16, backgroundColor: '#E6ECF9', paddingHorizontal: 12, paddingVertical: 6 }}>
            <Txt k="labelMedium" color={Brand.InkSoft} style={{ paddingVertical: 4 }}>Items on the receipt</Txt>
            {lines.map(([n, a2], i) => (
              <View key={i} style={st.row}>
                <Txt numberOfLines={1} style={{ flex: 1 }}>{n}</Txt><Txt>{money(a2)}</Txt>
                <Pressable onPress={() => setLines((x) => x.filter((_, j) => j !== i))} style={{ padding: 6 }} accessibilityLabel={`Remove ${n}`}><Icon name="close" size={16} color={Brand.Muted} /></Pressable>
              </View>
            ))}
          </View>
        ) : null}
        <Gap h={10} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Field label="Amount (₹)" value={amount} onChange={(v) => setAmount(v.replace(/[^\d.]/g, '').slice(0, 10))} keyboard="decimal-pad" style={{ flex: 1 }} />
          <Field label="For what" value={note} onChange={(v) => setNote(v.slice(0, 160))} style={{ flex: 1.4 }} />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingTop: 10 }}>
          {objs(ex, 'categories').map((c) => {
            const on = cat === text(c, 'value'); const [e2, col] = catLook(text(c, 'value'));
            return <Pressable key={text(c, 'value')} onPress={() => setCat(text(c, 'value'))} style={[st.row, { borderRadius: 50, backgroundColor: on ? col : '#FFFFFF', borderWidth: 1, borderColor: on ? col : '#DCE1E8', paddingHorizontal: 11, paddingVertical: 7 }]}><Txt k="labelLarge">{e2}</Txt><Txt k="labelLarge" color={on ? '#fff' : Brand.InkSoft} style={{ marginLeft: 4 }}>{text(c, 'label')}</Txt></Pressable>;
          })}
        </ScrollView>
        {members.length > 1 ? (
          <>
            <Txt k="labelMedium" color={Brand.InkSoft} style={{ marginTop: 12 }}>Paid by</Txt>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingTop: 6 }}>
              {members.map((m) => {
                const on = payer === int(m, 'id');
                return (
                  <Pressable key={int(m, 'id')} onPress={() => setPayer(int(m, 'id'))} style={[st.row, { borderRadius: 50, backgroundColor: on ? '#FFEDEE' : '#FFFFFF', borderWidth: 1, borderColor: on ? Brand.Blue : '#DCE1E8', paddingLeft: 4, paddingRight: 12, paddingVertical: 4 }]}>
                    <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: on ? Brand.Blue : '#EFF4FF', alignItems: 'center', justifyContent: 'center' }}><Txt k="labelSmall" bold color={on ? '#fff' : Brand.Ink}>{text(m, 'initial')}</Txt></View>
                    <Txt k="labelLarge" bold={on} color={on ? Brand.Blue : Brand.InkSoft} style={{ marginLeft: 6 }}>{bool(m, 'you') ? 'You' : text(m, 'name').split(' ')[0]}</Txt>
                  </Pressable>
                );
              })}
            </ScrollView>
          </>
        ) : null}
        <Gap h={12} />
        <PrimaryButton text={amt > 0 ? `Add ${money(amt)}` : 'Add expense'} icon="add" disabled={amt <= 0} onPress={() => {
          const b: Record<string, any> = { amount: amt, category: cat, note, paid_by: payer };
          if (scan) { b.receipt = text(scan, 'receipt'); if (str(scan, 'merchant')) b.merchant = str(scan, 'merchant'); if (str(scan, 'date')) b.day = str(scan, 'date'); b.items = JSON.stringify(lines.map(([n, x]) => ({ name: n, amount: x }))); }
          add(b); setAmount(''); setNote(''); setScan(null); setLines([]); setScanMsg(null);
        }} />
      </View>

      {/* who paid what, and who pays whom */}
      {people.length > 1 && (num(ex, 'total') || 0) > 0 ? (
        <>
          {section('Balances', 'What each person paid against their share.')}
          <View style={{ borderRadius: 24, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 14, paddingVertical: 6 }}>
            {people.map((pp, i) => {
              const bal = num(pp, 'balance') || 0;
              return (
                <View key={int(pp, 'id')} style={[st.row, { paddingVertical: 9, borderTopWidth: i ? 1 : 0, borderTopColor: '#E2E8F0' }]}>
                  <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: bool(pp, 'you') ? '#E0FFF5' : '#F9E6E7', alignItems: 'center', justifyContent: 'center' }}><Txt k="labelMedium" bold color={bool(pp, 'you') ? '#fff' : Brand.Blue}>{text(pp, 'name').charAt(0)}</Txt></View>
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Txt k="titleSmall">{bool(pp, 'you') ? 'You' : text(pp, 'name')}</Txt>
                    <Txt k="labelSmall" color={Brand.Muted}>Paid {money(num(pp, 'paid') || 0)}</Txt>
                  </View>
                  <View style={{ borderRadius: 50, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: Math.abs(bal) < 1 ? '#F1F5F9' : bal > 0 ? '#E5FBF7' : '#EAE8F8' }}>
                    <Txt k="labelMedium" bold color={Math.abs(bal) < 1 ? Brand.InkSoft : bal > 0 ? '#207953' : Brand.Danger}>{Math.abs(bal) < 1 ? 'Settled' : bal > 0 ? `Gets ${money(bal)}` : `Owes ${money(-bal)}`}</Txt>
                  </View>
                </View>
              );
            })}
          </View>
        </>
      ) : null}
      {settle.length ? (
        <>
          {section('Settle up', str(ex, 'upi') ? 'Everyone pays the person who made the trip, who pays back anyone owed.' : 'Everyone\'s share is the same; pay each other however you like (UPI, cash).')}
          {settle.map((x, i) => (
            <View key={i} style={[st.row, { borderRadius: 18, backgroundColor: bool(x, 'you_pay') ? '#EAE8F8' : '#E4F3FB', borderWidth: 1, borderColor: bool(x, 'you_pay') ? '#E2E8F0' : '#E2E8F0', padding: 12, marginBottom: 8 }]}>
              <Txt k="titleSmall" style={{ flex: 1 }} numberOfLines={1}>{bool(x, 'you_pay') ? 'You' : text(x, 'from').split(' ')[0]}</Txt>
              <Icon name="arrow-forward" size={18} color={Brand.Muted} />
              <Txt k="titleSmall" style={{ flex: 1, marginLeft: 8 }} numberOfLines={1}>{bool(x, 'you_get') ? 'You' : text(x, 'to').split(' ')[0]}</Txt>
              <Txt k="titleSmall" color={bool(x, 'you_pay') ? Brand.Danger : '#207953'}>{money(num(x, 'amount'))}</Txt>
            </View>
          ))}
        </>
      ) : null}

      {/* UPI: only the person who made the trip collects — everyone else sees their UPI ID and QR code and pays them */}
      {section('Pay by UPI', owner ? 'You collect for this trip.' : `Pay ${text(ex, 'organiser', 'the organiser')}, who made the trip.`)}
      <View style={{ borderRadius: 24, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', padding: 14 }}>
        {str(ex, 'upi') && !(owner && editUpi) ? (
          <>
            <View style={st.row}>
              <View style={{ borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 6, backgroundColor: '#FFFFFF' }}>
                <QrCode value={pay ? text(pay, 'link') : text(ex, 'upi_link')} size={128} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Txt k="labelSmall" color={Brand.Muted}>UPI ID</Txt>
                <Txt k="titleSmall" selectable numberOfLines={2}>{str(ex, 'upi')}</Txt>
                <Txt k="labelSmall" color={Brand.InkSoft} style={{ marginTop: 4 }}>{pay ? `Scan to pay ${money(num(pay, 'amount'))} with any UPI app` : owner ? 'Travellers scan this to pay you their share' : 'Scan with any UPI app to pay the organiser'}</Txt>
                <Pressable onPress={() => { copyText(str(ex, 'upi') || ''); setUpiMsg('UPI ID copied — paste it in any UPI app.'); }} style={[st.row, { marginTop: 6, alignSelf: 'flex-start', borderRadius: 50, backgroundColor: '#E3F4FC', paddingHorizontal: 10, paddingVertical: 6 }]} accessibilityRole="button">
                  <Icon name="content-copy" size={15} color="#207955" /><Txt k="labelMedium" bold color="#207955" style={{ marginLeft: 4 }}>Copy UPI ID</Txt>
                </Pressable>
              </View>
            </View>
            {!owner && !pay ? (
              <View style={{ marginTop: 12 }}>
                {/* on this same phone a QR can't be scanned: open the UPI app straight away, with the organiser's UPI ID (and the amount) filled in */}
                <UpiAppPicker link={text(ex, 'upi_link')} onFail={setUpiMsg} />
              </View>
            ) : null}
            {pay ? (
              <View style={{ marginTop: 12, borderRadius: 18, backgroundColor: '#F9F7E6', padding: 12 }}>
                <Txt k="titleSmall">You owe {text(pay, 'to')} {money(num(pay, 'amount'))}</Txt>
                <Gap h={8} />
                <UpiAppPicker link={text(pay, 'link')} onOpened={() => { setUpiMsg(null); setTimeout(() => setPaidAsk('upi'), 1200); }} onFail={(m) => { setPaidAsk(null); setUpiMsg(m); }} />
                <Pressable onPress={() => setPaidAsk('cash')} style={{ alignSelf: 'center', padding: 8, marginTop: 2 }}><Txt k="labelLarge" color={Brand.Blue}>I paid in cash</Txt></Pressable>
              </View>
            ) : !owner ? <Txt k="bodySmall" color={Brand.TealDark} center style={{ marginTop: 10 }}>✓ You don't owe anything right now.</Txt> : null}
            {upiMsg ? <Txt k="labelSmall" color={Brand.InkSoft} center style={{ marginTop: 6 }}>{upiMsg}</Txt> : null}
            {owner ? <Pressable onPress={() => { setUpi(str(ex, 'upi') || ''); setEditUpi(true); }} style={{ alignSelf: 'center', padding: 8, marginTop: 4 }}><Txt k="labelLarge" color={Brand.Blue}>Change my UPI ID</Txt></Pressable> : null}
            <Txt k="labelSmall" color={Brand.Muted} center style={{ marginTop: 4 }}>The money goes straight from the UPI app to {owner ? 'you' : text(ex, 'organiser', 'the organiser')} — TripArro never holds it.</Txt>
          </>
        ) : owner ? (
          <>
            <Txt k="titleSmall">Add your UPI ID</Txt>
            <Txt k="bodySmall" color={Brand.InkSoft}>Only you (you made the trip) add a UPI ID. Everyone else sees it with a QR code and pays you their share.</Txt>
            <Gap h={8} />
            <Field label="Your UPI ID" value={upi} onChange={(v) => setUpi(v.trim().slice(0, 80))} placeholder="name@okicici" autoCapitalize="none" />
            <Gap h={8} />
            <PrimaryButton text="Save UPI ID" onPress={() => { act(`trip-groups/${id}`, { upi_id: upi }); setEditUpi(false); }} />
          </>
        ) : (
          <Txt k="bodySmall" color={Brand.InkSoft}>{text(ex, 'organiser', 'The organiser')} hasn't added a UPI ID yet. When they do, a QR code shows here to pay your share.</Txt>
        )}
      </View>
      {objs(ex, 'payments').length ? (
        <>
          {section('Payments made')}
          {objs(ex, 'payments').map((p) => (
            <View key={int(p, 'id')} style={[st.row, { borderRadius: 16, backgroundColor: '#E4F3FB', padding: 10, marginBottom: 6 }]}>
              <Icon name="check-circle" size={20} color={Brand.Teal} />
              <Txt style={{ flex: 1, marginLeft: 8 }}>{text(p, 'from')} paid {text(p, 'to')} <Txt bold>{money(num(p, 'amount'))}</Txt> · {text(p, 'method')}</Txt>
              {bool(p, 'can_delete') ? <Pressable onPress={() => act(`trip-groups/${id}/settlements/${int(p, 'id')}/delete`)} style={{ padding: 6 }} accessibilityLabel="Remove this payment"><Icon name="close" size={18} color={Brand.Muted} /></Pressable> : null}
            </View>
          ))}
        </>
      ) : null}
      <Dialog open={!!paidAsk} onClose={() => setPaidAsk(null)} title={paidAsk === 'cash' ? `Paid ${text(pay, 'to')} in cash?` : 'Did the payment go through?'}
        text={`Mark ${money(num(pay, 'amount'))} as paid to ${text(pay, 'to')}. They are told and can remove it if the money did not reach them.`}
        actions={[['Not yet', () => setPaidAsk(null)], ['Yes, mark paid', () => { const m = paidAsk; setPaidAsk(null); act(`trip-groups/${id}/settle`, { amount: num(pay, 'amount'), method: m }); }]]} />
      <Dialog open={delAsk !== null} onClose={() => setDelAsk(null)} title="Delete this expense?" text="It is removed for everyone and the shares are worked out again."
        actions={[['Cancel', () => setDelAsk(null)], ['Delete', () => { const e = delAsk!; setDelAsk(null); del(e); }, Brand.Danger]]} />

      {/* every expense */}
      {list.length ? (
        <>
          {section('All expenses', !owner ? 'Only the person who made the trip can delete expenses.' : undefined)}
          {list.map((e) => {
            const el = objs(e, 'lines'); const eid = int(e, 'id'); const [e2, col] = catLook(text(e, 'category'));
            return (
              <Pressable key={eid} disabled={!el.length} onPress={() => setOpen(open === eid ? null : eid)} style={{ marginBottom: 8, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', padding: 12 }}>
                <View style={st.row}>
                  {str(e, 'receipt') ? <Pressable onPress={() => setViewing(str(e, 'receipt'))}><Image source={{ uri: str(e, 'receipt')! }} style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: Brand.Sky }} contentFit="cover" accessibilityLabel="Receipt" /></Pressable>
                    : <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: col + '22', alignItems: 'center', justifyContent: 'center' }}><Txt style={{ fontSize: 19, lineHeight: 24 }}>{e2}</Txt></View>}
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Txt k="titleSmall" numberOfLines={1}>{text(e, 'note') || str(e, 'merchant') || text(e, 'category_label')}</Txt>
                    <Txt k="labelSmall" color={Brand.Muted} numberOfLines={1}>{niceDay(str(e, 'day'))} · paid by {text(e, 'paid_by')}{el.length ? ` · ${el.length} items ${open === eid ? '▴' : '▾'}` : ''}</Txt>
                  </View>
                  <Txt k="titleSmall">{money(num(e, 'amount'))}</Txt>
                  {bool(e, 'can_delete') ? <Pressable onPress={() => setDelAsk(eid)} style={{ padding: 6, marginLeft: 2 }} accessibilityLabel="Delete"><Icon name="delete-outline" size={18} color={Brand.Muted} /></Pressable> : null}
                </View>
                {open === eid ? <View style={{ marginTop: 8, marginLeft: 52, borderRadius: 12, backgroundColor: '#E6ECF9', padding: 8 }}>{el.map((l, i) => <View key={i} style={st.row}><Txt k="bodySmall" color={Brand.InkSoft} style={{ flex: 1 }}>{text(l, 'name')}</Txt><Txt k="bodySmall" color={Brand.InkSoft}>{money(num(l, 'amount'))}</Txt></View>)}</View> : null}
              </Pressable>
            );
          })}
        </>
      ) : null}
      <Modal visible={!!viewing} transparent animationType="fade" onRequestClose={() => setViewing(null)}>
        <Pressable style={{ flex: 1, backgroundColor: '#000000F0' }} onPress={() => setViewing(null)}>
          {viewing ? <Image source={{ uri: viewing }} style={{ flex: 1, margin: 12 }} contentFit="contain" accessibilityLabel="Receipt" /> : null}
          <View style={{ position: 'absolute', top: 40, right: 20 }}><Icon name="close" size={28} color="#fff" /></View>
        </Pressable>
      </Modal>
    </View>
  );
}

/** Each expense category: emoji and colour. */
const EXP_LOOK: Record<string, [string, string]> = {
  stay: ['🏡', '#0E8A5F'], travel: ['🚆', '#1A8BD6'], food: ['🍽️', '#F0723D'], tickets: ['🎟️', '#7B4DFF'], shopping: ['🛍️', '#D94C8A'], fun: ['🎉', '#E5A100'], other: ['💼', '#8A7F7A'],
};

function ChecklistSheet({ g, add, toggle, del }: { g: J; add: (t: string) => void; toggle: (id: number) => void; del: (id: number) => void }) {
  const [t, setT] = useState('');
  const todos = objs(g, 'items').filter((x) => text(x, 'kind') === 'todo');
  const done = todos.filter((x) => bool(x, 'done'));
  const left = todos.filter((x) => !bool(x, 'done'));
  const pct = todos.length ? Math.round((done.length / todos.length) * 100) : 0;
  const submit = () => { if (t.trim()) { add(t.trim()); setT(''); } };
  const row = (it: J) => {
    const on = bool(it, 'done');
    return (
      <Pressable key={int(it, 'id')} onPress={() => toggle(int(it, 'id'))} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
        style={({ pressed }) => [st.row, { borderRadius: 18, backgroundColor: on ? '#E7EDF8' : pressed ? '#E8F0F7' : '#FFFFFF', borderWidth: 1, borderColor: on ? '#E2E8F0' : '#E2E8F0', padding: 12, marginBottom: 8 }]}>
        <View style={{ width: 28, height: 28, borderRadius: 10, borderWidth: 2, borderColor: on ? '#E58A00' : '#F7F2E8', backgroundColor: on ? '#E58A00' : '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
          {on ? <Icon name="check" size={18} color="#FFFFFF" /> : null}
        </View>
        <View style={{ flex: 1, paddingLeft: 12 }}>
          <Txt k="bodyLarge" color={on ? Brand.Muted : Brand.Ink} style={on ? { textDecorationLine: 'line-through' } : undefined}>{text(it, 'title')}</Txt>
          <Txt k="labelSmall" color={Brand.Muted}>{bool(it, 'mine') ? 'You' : text(it, 'by')}{str(it, 'day') ? ' · ' + niceDay(str(it, 'day')) : ''}</Txt>
        </View>
        {bool(it, 'can_delete') ? <Pressable onPress={() => del(int(it, 'id'))} hitSlop={6} style={{ padding: 6 }} accessibilityLabel={'Delete ' + text(it, 'title')}><Icon name="delete-outline" size={20} color={Brand.Muted} /></Pressable> : null}
      </Pressable>
    );
  };
  return (
    <View>
      <TabHero colors={['#FFC24A', '#F29A12', '#D97706']} emoji="✅" title="Trip checklist" sub={todos.length ? `${done.length} of ${todos.length} done · everyone in the trip can tick things off` : 'What needs doing before and during the trip.'}>
        {todos.length ? (
          <View style={[st.row, { marginTop: 14 }]}>
            <View style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: 'rgba(15,32,56,0.32)', overflow: 'hidden' }}>
              <View style={{ width: `${pct}%`, height: 10, borderRadius: 5, backgroundColor: '#FFFFFF' }} />
            </View>
            <Txt k="labelLarge" bold color="#fff" style={{ marginLeft: 10 }}>{pct}%</Txt>
          </View>
        ) : null}
      </TabHero>
      <View style={[st.row, { marginTop: 14, marginBottom: 6 }]}>
        <Field label="Add to the checklist" value={t} onChange={(v) => setT(v.slice(0, 160))} placeholder="Pack sweaters, book a cab…" style={{ flex: 1 }} onSubmit={submit} />
        <Pressable onPress={submit} disabled={!t.trim()} accessibilityRole="button" accessibilityLabel="Add"
          style={{ width: 50, height: 50, borderRadius: 25, marginLeft: 8, backgroundColor: t.trim() ? '#E58A00' : '#F7F3E9', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="add" size={26} color="#fff" />
        </Pressable>
      </View>
      {left.length ? <Txt k="labelLarge" color={Brand.InkSoft} style={{ marginTop: 10, marginBottom: 8 }}>To do · {left.length}</Txt> : null}
      {left.map(row)}
      {done.length ? <Txt k="labelLarge" color={Brand.InkSoft} style={{ marginTop: 10, marginBottom: 8 }}>Done · {done.length}</Txt> : null}
      {done.map(row)}
      {!todos.length ? <Txt color={Brand.InkSoft} center style={{ marginTop: 12 }}>Nothing on the list yet — add the first thing above.</Txt> : null}
    </View>
  );
}

function PeopleSheet({ g, newCode, remove, leave, cancelInvite, end }: { g: J; newCode: () => void; remove: (uid: number) => void; leave: (how: string) => void; cancelInvite: (inv: number) => void; end: (ended: boolean) => void }) {
  const [removing, setRemoving] = useState<J | null>(null);
  const [code, setCode] = useState('');
  const [confirm, setConfirm] = useState<'leave' | 'delete' | 'end' | null>(null);
  const members = objs(g, 'members');
  const del = bool(g, 'owner') && members.length === 1;   // alone in the trip: deleting is the way out
  const inv = objs(g, 'invited');
  return (
    <SheetList title="Who's going" sub={`${members.length} joined`}>
      {members.map((m) => (
        <View key={int(m, 'id')} style={[st.row, { paddingVertical: 8 }]}>
          <Avatars initials={[text(m, 'initial')]} size={42} />
          <View style={{ flex: 1, paddingLeft: 12 }}>
            <Txt k="titleSmall">{text(m, 'name')}{bool(m, 'you') ? ' (you)' : ''}</Txt>
            <Txt k="labelSmall" color={Brand.Muted}>{[text(m, 'role') === 'owner' ? 'Made the trip' : 'Joined ' + text(m, 'joined'), text(m, 'relation').replace(/^./, (c) => c.toUpperCase())].filter(Boolean).join(' · ')}</Txt>
          </View>
          {bool(g, 'owner') && !bool(m, 'you') ? <Pressable onPress={() => setRemoving(m)} style={[st.row, { borderRadius: 50, borderWidth: 1, borderColor: '#F9E6EE', paddingHorizontal: 10, paddingVertical: 6 }]} accessibilityLabel={`Remove ${text(m, 'name')}`}><Icon name="person-remove" size={16} color={Brand.Danger} /><Txt k="labelMedium" color={Brand.Danger}> Remove</Txt></Pressable> : null}
        </View>
      ))}
      {inv.length ? (
        <>
          <Txt k="titleSmall" style={{ marginTop: 8 }}>Invited</Txt>
          {inv.map((i, k) => (
            <View key={k} style={[st.row, { paddingVertical: 6 }]}>
              <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: Brand.Sky, alignItems: 'center', justifyContent: 'center' }}><Icon name="person-add-alt" color={Brand.Blue} /></View>
              <View style={{ paddingLeft: 12, flex: 1 }}><Txt k="titleSmall">{text(i, 'who')}</Txt><Txt k="labelSmall" color={Brand.Muted}>{bool(i, 'on_triparro') ? 'Invited in the app — not joined yet' : 'Link sent by email — not joined yet'}</Txt></View>
              {bool(g, 'owner') ? <Pressable onPress={() => cancelInvite(int(i, 'id'))} style={{ padding: 8 }} accessibilityLabel="Delete this invitation"><Icon name="delete-outline" color={Brand.Danger} /></Pressable> : null}
            </View>
          ))}
        </>
      ) : null}
      <Gap />
      <InviteCard g={g} newCode={newCode} />
      <Gap />
      {/* anyone can leave (unfollow) the trip; only the person who made it can delete it */}
      {/* join another trip with a code from a friend */}
      <View style={{ borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: Brand.Line, padding: 12 }}>
        <Txt k="titleSmall">Got a code for another trip?</Txt>
        <View style={[st.row, { marginTop: 8, gap: 8 }]}>
          <Field label="Trip code" value={code} onChange={(v) => setCode(v.replace(/[^A-Za-z0-9]/g, '').slice(0, 8))} placeholder="8 letters and numbers" autoCapitalize="none" style={{ flex: 1 }} />
          <PrimaryButton text="Join" disabled={code.length !== 8} onPress={() => Nav.navigate(`groupjoin/${code}`)} style={{ minHeight: 50 }} />
        </View>
      </View>
      <Gap />
      {bool(g, 'owner') ? (
        <>
          <OutlineButton text={bool(g, 'ended') ? 'Open the trip again' : 'End the trip'} icon={bool(g, 'ended') ? 'replay' : 'flag'} color={Brand.Blue} onPress={() => (bool(g, 'ended') ? end(false) : setConfirm('end'))} />
          <Gap h={8} />
        </>
      ) : null}
      {!del ? <OutlineButton text={bool(g, 'owner') ? 'Leave this trip' : 'Leave (unfollow) this trip'} icon="logout" color={Brand.Danger} onPress={() => setConfirm('leave')} /> : null}
      {bool(g, 'owner') ? <><Gap h={8} /><OutlineButton text="Delete this trip" icon="delete-outline" color={Brand.Danger} onPress={() => setConfirm('delete')} /></> : null}
      <Txt k="labelSmall" color={Brand.Muted} style={{ marginTop: 8 }}>{bool(g, 'owner')
        ? (members.length > 1 ? 'If you leave, the trip passes to the person who joined first. Only you can delete the trip.' : 'Only you can delete this trip.')
        : 'Leaving stops the trip\'s notifications. Only the person who made the trip can delete it.'}</Txt>
      <Dialog open={!!confirm} onClose={() => setConfirm(null)} title={confirm === 'delete' ? 'Delete this trip?' : confirm === 'end' ? 'End this trip?' : 'Leave this trip?'}
        text={confirm === 'delete' ? 'The plan, posts, albums, favourites, expenses and chat are deleted for everyone. Everyone in the trip is told.'
          : confirm === 'end' ? 'Everyone is told the trip is over. The plan and expenses close; everyone can still look back on them.'
          : 'You stop getting its updates. You can join again with the invite code.'}
        actions={[['Cancel', () => setConfirm(null), Brand.InkSoft], [confirm === 'delete' ? 'Delete' : confirm === 'end' ? 'End trip' : 'Leave', () => { const c = confirm!; setConfirm(null); if (c === 'end') end(true); else leave(c); }, confirm === 'end' ? Brand.Blue : Brand.Danger]]} />
      <Dialog open={!!removing} onClose={() => setRemoving(null)} title={`Remove ${text(removing, 'name')} from the trip?`} text="They stop seeing the trip. Bookings and tickets they shared leave with them."
        actions={[['Cancel', () => setRemoving(null)], ['Remove', () => { const m = removing!; setRemoving(null); remove(int(m, 'id')); }, Brand.Danger]]} />
    </SheetList>
  );
}
