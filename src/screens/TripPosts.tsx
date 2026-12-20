/*
 * Trip feed (Plan tab): travel updates in a feed, Facebook style — each post is where someone is right now
 * ("On the way · RS Puram, Coimbatore") with a short travel status and an optional line; things added to the plan show
 * as cards too. No names, likes, comments or photos. No phone numbers, emails or links (the website checks too).
 * The person who posted, or the person who made the trip, can delete a post.
 */
import React, { useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, Share, TextInput, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Api, errorText } from '../core/api';
import { useLoader } from '../core/state';
import * as Loc from '../core/location';
import { townOf } from './RoutePick';
import { J, arr, bool, int, num, obj, objs, str, text } from '../core/json';
import { Brand, Fonts } from '../theme';
import { Gap, Icon, Notice, Txt, parseIso, st, MONTHS, LIST_PERF } from '../ui/kit';
import { Nav } from '../nav';
import { Dialog, Sheet } from '../ui/sheets';
import { ServiceBadges } from './Service';
import { DaySchedule } from './TripAiPlan';
import { openGroupUrl } from './Groups';


/** The same check as the website, so the person sees why before sending. */
export function contactProblem(t: string): string | null {
  const digits = t.replace(/(?<=\d)[\s\-().\/]+(?=\d)/g, '');
  if (/\+?\d{10,}/.test(digits)) return "Posts can't include phone numbers — to keep the trip safe, share them in person.";
  if (/[A-Z0-9._%+\-]+\s*(@|\(at\)|\[at\]|\s+at\s+)\s*[A-Z0-9\-]+\s*(\.|\(dot\)|\[dot\]|\s+dot\s+)\s*[A-Z]{2,}/i.test(t)) return "Posts can't include email addresses.";
  if (/(https?:\/\/|www\.|wa\.me|t\.me|bit\.ly|\b[a-z0-9][a-z0-9\-]{1,62}\s*\.\s*(com|in|net|org|co|io|me|ly|app|info|biz|xyz|site|online|link|shop|store|club|live|tv|us|uk|page|dev)\b)/i.test(t)) return "Posts can't include website links.";
  return null;
}

function ago(at: string) {
  const t = parseIso(at); if (!t) return '';
  const m = Math.floor((Date.now() - t.getTime()) / 60000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.floor(m / 60)} h ago`;
  if (m < 10080) return `${Math.floor(m / 1440)} d ago`;
  return `${t.getDate()} ${MONTHS[t.getMonth()]} ${t.getFullYear()}`;
}

/** Travel statuses a post can have (the website accepts only these). */
const STATUS: [string, string, string, string][] = [
  ['on_way', 'On the way', 'directions-car', '#14305E'], ['start', 'Starting the trip', 'flag', '#13945A'], ['break', 'Taking a break', 'local-cafe', '#9C6239'],
  ['food', 'Food stop', 'restaurant', '#F0723D'], ['fuel', 'Fuel / charging stop', 'local-gas-station', '#7C3AED'], ['traffic', 'Stuck in traffic', 'traffic', '#B45309'],
  ['sight', 'Sightseeing', 'photo-camera', '#0891B2'], ['reached', 'Reached', 'where-to-vote', '#C8102E'],
];
const statusOf = (k: string) => STATUS.find((x) => x[0] === k) || STATUS[0];
const card = { marginTop: 12, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E6E9EF', overflow: 'hidden' as const,
  shadowColor: '#0B1D38', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 1 };

const SHARE_KINDS: [string, string, string][] = [['here', 'Where I am', 'my-location'], ['stay', 'Stay', 'home'], ['service', 'Service', 'storefront']];
const SHARE_LOOK: Record<string, [string, string]> = { stay: ['home', '#1F6FEB'], resort: ['pool', '#0891B2'], service: ['storefront', '#7C3AED'] };

export function PostsPanel({ id, g, onData }: { id: number; g: J; onData: (g: J) => void }) {
  const [mode, setMode] = useState('here');
  const [here, setHere] = useState<{ lat: number; lng: number; name: string } | null>(null);
  const [locating, setLocating] = useState(false);
  const [status, setStatus] = useState('on_way');
  const [pick, setPick] = useState<J | null>(null);
  // what can be shared: stays / resorts booked for this trip, services the travellers added (the website checks too)
  const sh = useLoader(() => Api.get(`trip-groups/${id}/shareables`), [id, objs(g, 'items').length]);
  const stays = objs(sh.data, 'stays'); const services = objs(sh.data, 'services');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const problem = contactProblem(body);
  const locate = async () => {
    setLocating(true); setErr(null);
    const r = await Loc.current(15000, true);
    if (r.kind === 'found') { setHere({ lat: r.lat, lng: r.lng, name: '' }); const n = await townOf(r.lat, r.lng); setHere({ lat: r.lat, lng: r.lng, name: n || 'Current location' }); }
    else setErr(r.kind === 'off' ? 'Switch on location on your phone to post where you are.' : r.kind === 'denied' ? 'Allow location for TripArro to post where you are.' : 'Could not find where you are — try again outside.');
    setLocating(false);
  };
  const choose = (m: string) => { setMode(m); setPick(null); };
  const send = async () => {
    setBusy(true); setErr(null);
    try {
      const b = mode === 'here' ? { lat: here!.lat, lng: here!.lng, place: here!.name, status, body: body.trim() } : { share_type: mode, share_id: int(pick, 'id'), body: body.trim() };
      onData(await Api.post(`trip-groups/${id}/posts`, b)); setBody(''); setPick(null);
    } catch (e) { setErr(errorText(e)); }
    setBusy(false);
  };
  const act = async (path: string, b: Record<string, any> = {}) => { try { onData(await Api.post(path, b)); setErr(null); } catch (e) { setErr(errorText(e)); } };
  const posts = objs(g, 'posts').filter((p) => obj(p, 'loc') || obj(p, 'share') || obj(p, 'auto'));   // location, shared bookings / services and plan cards
  const ready = mode === 'here' ? !!here && !locating : !!pick;
  const can = ready && !busy && !problem;
  return (
    <View>
      <View style={[card, { marginTop: 0, padding: 14 }]}>
        {/* what to share */}
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {SHARE_KINDS.filter(([k]) => k !== 'service' || services.length > 0).map(([k, t, ic]) => (
            <Pressable key={k} onPress={() => choose(k)} accessibilityRole="tab" accessibilityState={{ selected: mode === k }}
              style={{ flex: 1, alignItems: 'center', gap: 3, borderRadius: 14, paddingVertical: 9, backgroundColor: mode === k ? '#0B1D38' : '#F4F6FA' }}>
              <Icon name={ic} size={19} color={mode === k ? '#fff' : '#14305E'} /><Txt k="labelSmall" bold color={mode === k ? '#fff' : Brand.InkSoft} numberOfLines={1}>{t}</Txt>
            </Pressable>
          ))}
        </View>
        <Gap h={12} />
        {mode === 'here' ? (
          <>
            <Pressable onPress={locate} accessibilityRole="button" style={[st.row, { gap: 10, borderRadius: 16, backgroundColor: here ? '#FFEAEC' : '#EEF2F8', padding: 12 }]}>
              <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: here ? '#C8102E' : '#14305E', alignItems: 'center', justifyContent: 'center' }}><Icon name="my-location" size={20} color="#fff" /></View>
              <View style={{ flex: 1 }}>
                <Txt k="titleSmall" numberOfLines={1}>{locating ? 'Finding where you are…' : here ? here.name || 'Current location' : 'Share where you are'}</Txt>
                <Txt k="labelSmall" color={Brand.Muted}>{here ? 'Tap to update your location' : 'Tap to find your current location'}</Txt>
              </View>
              {locating ? <ActivityIndicator color="#C8102E" /> : <Icon name={here ? 'refresh' : 'chevron-right'} size={20} color={Brand.Muted} />}
            </Pressable>
            {here ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingTop: 12 }}>
                {STATUS.map(([k, t, ic, c]) => (
                  <Pressable key={k} onPress={() => setStatus(k)} accessibilityRole="button" accessibilityState={{ selected: status === k }}
                    style={[st.row, { gap: 4, borderRadius: 50, paddingHorizontal: 11, paddingVertical: 7, backgroundColor: status === k ? c : '#FFFFFF', borderWidth: 1, borderColor: status === k ? c : '#E2E8F0' }]}>
                    <Icon name={ic} size={15} color={status === k ? '#fff' : c} /><Txt k="labelMedium" bold color={status === k ? '#fff' : Brand.InkSoft}>{t}</Txt>
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}
          </>
        ) : pick ? (
          <ShareCard s={pick} onClear={() => setPick(null)} />
        ) : (
          <View style={{ gap: 6 }}>
            {sh.loading && !sh.data ? <ActivityIndicator color="#C8102E" style={{ marginVertical: 10 }} />
              : mode === 'stay' && !stays.length ? (
                <View style={[st.row, { gap: 10, borderRadius: 14, backgroundColor: '#F4F6FA', padding: 12 }]}>
                  <Icon name="event-busy" size={22} color={Brand.Muted} />
                  <View style={{ flex: 1 }}><Txt k="titleSmall">There is no booking</Txt><Txt k="labelSmall" color={Brand.Muted}>Book a stay or resort and share it in the trip plan — it shows here to post.</Txt></View>
                </View>
              ) : (mode === 'stay' ? stays : services).map((f) => (
                <Pressable key={text(f, 'type') + int(f, 'id')} onPress={() => setPick(f)} style={[st.row, { gap: 10, borderRadius: 16, borderWidth: 1, borderColor: '#E6E9EF', padding: 8, backgroundColor: '#FFFFFF' }]} accessibilityRole="button">
                  <Thumb s={f} size={56} />
                  <View style={{ flex: 1 }}>
                    <Txt k="labelSmall" bold color={(SHARE_LOOK[text(f, 'type')] || SHARE_LOOK.stay)[1]} numberOfLines={1}>{text(f, 'label')}{text(f, 'type') === 'service' && text(f, 'sub').split(' · ')[0] ? ' · ' + text(f, 'sub').split(' · ')[0] : ''}</Txt>
                    <Txt k="titleSmall" numberOfLines={1}>{text(f, 'title')}</Txt>
                    <View style={[st.row, { gap: 3 }]}><Icon name="place" size={13} color={Brand.Muted} /><Txt k="labelSmall" color={Brand.Muted} numberOfLines={1} style={{ flex: 1 }}>{text(f, 'location') || text(f, 'sub')}</Txt></View>
                  </View>
                  <Icon name="add-circle-outline" size={22} color="#C8102E" />
                </Pressable>
              ))}
          </View>
        )}
        {ready ? (
          <>
            <TextInput value={body} onChangeText={(v) => setBody(v.slice(0, 200))} placeholder={mode === 'here' ? 'A line about the journey (optional) — e.g. Road is clear, reaching by 4' : 'Why this one? (optional)'} placeholderTextColor={Brand.Muted} multiline cursorColor={Brand.Matte}
              style={{ marginTop: 10, borderRadius: 14, backgroundColor: '#F4F6FA', paddingHorizontal: 14, paddingVertical: 10, fontFamily: Fonts.regular, fontSize: 15, color: Brand.Ink, maxHeight: 110 }} accessibilityLabel="A line with your post" />
            {problem ? <Txt k="labelMedium" color={Brand.Matte} style={{ marginTop: 6 }}>{problem}</Txt> : null}
            <Pressable disabled={!can} onPress={send} style={{ marginTop: 10, borderRadius: 50, overflow: 'hidden' }} accessibilityRole="button">
              <LinearGradient colors={can ? ['#C8102E', '#E12435', '#FF5A4E'] : ['#F1F5F9', '#F1F5F9']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[st.row, { justifyContent: 'center', gap: 6, paddingVertical: 12 }]}>
                {busy ? <ActivityIndicator size="small" color="#FFFFFF" /> : <><Icon name="send" size={18} color={can ? '#fff' : Brand.Muted} /><Txt bold color={can ? '#fff' : Brand.Muted}>Post</Txt></>}
              </LinearGradient>
            </Pressable>
          </>
        ) : null}
        {err ? <Notice text={err} tone="bad" style={{ marginTop: 10 }} /> : null}
      </View>
      <Txt k="labelSmall" color={Brand.Muted} style={{ marginTop: 6, marginLeft: 4 }}>Only people in this trip see what is shared here.</Txt>
      {!posts.length ? <Txt color={Brand.InkSoft} style={{ paddingVertical: 18, paddingHorizontal: 4 }}>No posts yet — share where you are when you set off.</Txt> : null}
      {posts.map((p) => <PostCard key={int(p, 'id')} id={id} p={p} act={act} />)}
    </View>
  );
}

/** The listing's photo (or its icon when it has none). */
function Thumb({ s, size }: { s: J; size: number }) {
  const [ic, colour] = SHARE_LOOK[text(s, 'type')] || SHARE_LOOK.stay;
  const url = str(s, 'image');
  return url
    ? <Image source={{ uri: url }} style={{ width: size, height: size, borderRadius: 12, backgroundColor: '#EEF1F6' }} contentFit="cover" accessibilityLabel={text(s, 'title')} />
    : <View style={{ width: size, height: size, borderRadius: 12, backgroundColor: colour, alignItems: 'center', justifyContent: 'center' }}><Icon name={ic} size={size / 2.4} color="#fff" /></View>;
}

/** A shared stay, resort or service: opens the listing. */
function ShareCard({ s, onClear }: { s: J; onClear?: () => void }) {
  const [ic, colour] = SHARE_LOOK[text(s, 'type')] || SHARE_LOOK.stay;
  const open = () => Nav.navigate(text(s, 'type') === 'service' ? `service/${int(s, 'id')}` : `property/${text(s, 'type')}/${int(s, 'id')}`);
  return (
    <Pressable onPress={onClear ? undefined : open} disabled={!!onClear} style={[st.row, { gap: 12, borderRadius: 16, backgroundColor: colour + '12', borderWidth: 1, borderColor: colour + '40', padding: 12 }]} accessibilityRole={onClear ? undefined : 'link'}>
      <Thumb s={s} size={64} />
      <View style={{ flex: 1 }}>
        <Txt k="labelSmall" bold color={colour}>{text(s, 'label')} on TripArro</Txt>
        <Txt k="titleSmall" bold numberOfLines={2}>{text(s, 'title')}</Txt>
        {text(s, 'location') || text(s, 'sub') ? <View style={[st.row, { gap: 3 }]}><Icon name="place" size={13} color={Brand.InkSoft} /><Txt k="bodySmall" color={Brand.InkSoft} numberOfLines={1} style={{ flex: 1 }}>{text(s, 'location') || text(s, 'sub')}</Txt></View> : null}
        {text(s, 'type') !== 'service' && text(s, 'sub') ? <Txt k="labelSmall" color={Brand.Muted} numberOfLines={1}>{text(s, 'sub').split(' · ')[0]}</Txt> : null}
      </View>
      {onClear ? <Pressable onPress={onClear} hitSlop={8} accessibilityLabel="Pick another"><Icon name="close" size={20} color={Brand.Muted} /></Pressable> : <Icon name="chevron-right" size={22} color={Brand.Muted} />}
    </Pressable>
  );
}

function PostCard({ id, p, act }: { id: number; p: J; act: (path: string, b?: Record<string, any>) => void }) {
  const [confirm, setConfirm] = useState<[string, string] | null>(null);
  const [showComments, setShowComments] = useState(false);
  const [comment, setComment] = useState('');
  const loc = obj(p, 'loc'); const sh = obj(p, 'share'); const a = obj(p, 'auto');
  const comments = objs(p, 'comments'); const liked = bool(p, 'liked'); const likes = int(p, 'likes');
  const cProblem = contactProblem(comment);
  const [, label, ic, colour] = loc ? statusOf(text(loc, 'status')) : sh ? ['', 'Shared a ' + text(sh, 'label').toLowerCase(), SHARE_LOOK[text(sh, 'type')]?.[0] || 'share', SHARE_LOOK[text(sh, 'type')]?.[1] || '#14305E'] : ['', 'Added to the plan', 'event-note', '#13945A'];
  const lat = loc ? num(loc, 'lat') : a ? arr<number>(a, 'coords')[0] ?? null : null;
  const lng = loc ? num(loc, 'lng') : a ? arr<number>(a, 'coords')[1] ?? null : null;
  const name = loc ? text(loc, 'name') : sh ? text(sh, 'title') : a ? text(a, 'title') : '';
  const share = () => Share.share({ message: [`${label}${name ? ' · ' + name : ''}`, text(p, 'body'), lat !== null ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}` : ''].filter(Boolean).join('\n') }).catch(() => {});
  const btn = [st.row, { flex: 1, justifyContent: 'center' as const, paddingVertical: 10 }];
  return (
    <View style={card}>
      <View style={[st.row, { paddingLeft: 14, paddingRight: 4, paddingTop: 12 }]}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colour, alignItems: 'center', justifyContent: 'center' }}><Icon name={ic} size={21} color="#fff" /></View>
        <View style={{ flex: 1, paddingLeft: 10 }}>
          <Txt k="titleSmall" bold numberOfLines={2}>{loc ? `${label} · ${name}` : label}</Txt>
          <View style={[st.row, { gap: 4 }]}><Txt k="labelSmall" color={Brand.Muted}>{ago(text(p, 'at'))} ·</Txt><Icon name="groups" size={13} color={Brand.Muted} /><Txt k="labelSmall" color={Brand.Muted}>Trip members</Txt></View>
        </View>
        {bool(p, 'can_delete') ? <Pressable onPress={() => setConfirm([`trip-groups/${id}/items/${int(p, 'id')}/delete`, 'Delete this post? Its comments go too.'])} style={{ padding: 10 }} accessibilityLabel="Delete post"><Icon name="more-horiz" size={22} color={Brand.Muted} /></Pressable> : null}
      </View>
      {text(p, 'body') ? <Txt k="bodyLarge" style={{ paddingHorizontal: 14, paddingTop: 8 }}>{text(p, 'body')}</Txt> : null}
      {sh ? <View style={{ marginHorizontal: 14, marginTop: 10 }}><ShareCard s={sh} /></View> : null}
      {a ? <AutoCard a={a} /> : null}
      {loc ? (
        <Pressable onPress={() => openGroupUrl(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`)} accessibilityRole="link"
          style={[st.row, { gap: 10, marginHorizontal: 14, marginTop: 10, borderRadius: 16, backgroundColor: '#F4F6FA', padding: 12 }]}>
          <Icon name="place" size={22} color="#C8102E" />
          <View style={{ flex: 1 }}><Txt k="titleSmall" numberOfLines={1}>{name}</Txt><Txt k="labelSmall" color={Brand.Muted}>Open on Google Maps</Txt></View>
          <Icon name="open-in-new" size={18} color={Brand.Muted} />
        </Pressable>
      ) : null}
      {likes > 0 || comments.length ? (
        <View style={[st.row, { paddingHorizontal: 14, paddingTop: 10 }]}>
          {likes > 0 ? <View style={[st.row, { gap: 5 }]}><View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: '#C8102E', alignItems: 'center', justifyContent: 'center' }}><Icon name="thumb-up" size={11} color="#fff" /></View><Txt k="labelMedium" color={Brand.InkSoft}>{likes}</Txt></View> : null}
          <View style={{ flex: 1 }} />
          {comments.length ? <Txt k="labelMedium" color={Brand.InkSoft} onPress={() => setShowComments(!showComments)}>{comments.length} comment{comments.length === 1 ? '' : 's'}</Txt> : null}
        </View>
      ) : null}
      <View style={{ marginHorizontal: 12, marginTop: 10, height: 1, backgroundColor: '#EEF0F4' }} />
      <View style={{ flexDirection: 'row', paddingHorizontal: 6, paddingVertical: 2 }}>
        <Pressable onPress={() => act(`trip-groups/${id}/posts/${int(p, 'id')}/like`)} style={btn} accessibilityLabel={liked ? 'Unlike' : 'Like'}>
          <Icon name={liked ? 'thumb-up' : 'thumb-up-off-alt'} size={20} color={liked ? '#C8102E' : Brand.InkSoft} /><Txt semi color={liked ? '#C8102E' : Brand.InkSoft}> Like</Txt>
        </Pressable>
        <Pressable onPress={() => setShowComments(!showComments)} style={btn} accessibilityLabel="Comment">
          <Icon name="chat-bubble-outline" size={20} color={Brand.InkSoft} /><Txt semi color={Brand.InkSoft}> Comment</Txt>
        </Pressable>
        <Pressable onPress={share} style={btn} accessibilityLabel="Share">
          <Icon name="share" size={20} color={Brand.InkSoft} /><Txt semi color={Brand.InkSoft}> Share</Txt>
        </Pressable>
      </View>
      {showComments ? (
        <View style={{ paddingHorizontal: 12, paddingBottom: 12 }}>
          {comments.map((c) => (
            <View key={int(c, 'id')} style={[st.row, { marginTop: 8, alignItems: 'flex-start' }]}>
              <View style={{ flex: 1, borderRadius: 16, backgroundColor: '#F4F6FA', paddingHorizontal: 12, paddingVertical: 8 }}>
                <Txt k="labelLarge" bold>{bool(c, 'mine') ? 'You' : text(c, 'by')}</Txt>
                <Txt>{text(c, 'body')}</Txt>
                <Txt k="labelSmall" color={Brand.Muted}>{ago(text(c, 'at'))}</Txt>
              </View>
              {bool(c, 'can_delete') ? <Pressable onPress={() => setConfirm([`trip-groups/${id}/comments/${int(c, 'id')}/delete`, 'Delete this comment?'])} style={{ padding: 8 }} accessibilityLabel="Delete comment"><Icon name="close" size={16} color={Brand.Muted} /></Pressable> : null}
            </View>
          ))}
          <View style={[st.row, { marginTop: 10, gap: 6 }]}>
            <TextInput value={comment} onChangeText={(v) => setComment(v.slice(0, 1000))} placeholder="Write a comment…" placeholderTextColor={Brand.Muted} multiline cursorColor={Brand.Matte}
              style={{ flex: 1, borderRadius: 20, backgroundColor: '#F4F6FA', paddingHorizontal: 14, paddingVertical: 10, fontFamily: Fonts.regular, fontSize: 15, color: Brand.Ink, maxHeight: 110 }} accessibilityLabel="Write a comment" />
            <Pressable disabled={!comment.trim() || !!cProblem} onPress={() => { act(`trip-groups/${id}/posts/${int(p, 'id')}/comments`, { body: comment.trim() }); setComment(''); }} accessibilityLabel="Send comment"
              style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: comment.trim() && !cProblem ? '#C8102E' : '#E2E8F0', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="send" size={18} color="#fff" />
            </Pressable>
          </View>
          {cProblem ? <Txt k="labelSmall" color={Brand.Matte} style={{ marginTop: 4 }}>{cProblem.replace('Posts', 'Comments')}</Txt> : null}
        </View>
      ) : null}
      <Dialog open={!!confirm} onClose={() => setConfirm(null)} title={confirm?.[1]} actions={[['Keep', () => setConfirm(null), Brand.InkSoft], ['Delete', () => { const c = confirm; setConfirm(null); if (c) act(c[0]); }, Brand.Danger]]} />
    </View>
  );
}

/** What was added to the plan, as a card in the post: what kind, its name and details. */
function AutoCard({ a }: { a: J }) {
  const [icon, colour] = ({ place: ['place', '#13945A'], booking: ['hotel', '#1F6FEB'], ticket: ['confirmation-number', '#7C3AED'], plan: ['route', '#B45309'], todo: ['task-alt', '#0891B2'], fav: ['favorite', '#E8452F'] } as Record<string, [string, string]>)[text(a, 'kind')] || ['event-note', '#13945A'];
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`${text(a, 'label')}: ${text(a, 'title')} — show details`}
        style={({ pressed }) => [st.row, { marginHorizontal: 14, marginTop: 10, borderRadius: 16, backgroundColor: colour + (pressed ? '22' : '12'), borderWidth: 1, borderColor: colour + '40', padding: 12 }]}>
        {str(a, 'photo') ? <Image source={{ uri: str(a, 'photo')! }} style={{ width: 52, height: 52, borderRadius: 12 }} contentFit="cover" />
          : <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colour, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={22} color="#fff" /></View>}
        <View style={{ flex: 1, paddingLeft: 12 }}>
          <Txt k="labelSmall" bold color={colour}>{text(a, 'label')}</Txt>
          <Txt k="titleSmall" bold numberOfLines={2}>{text(a, 'title')}</Txt>
          {text(a, 'sub') ? <Txt k="bodySmall" color={Brand.InkSoft} numberOfLines={2}>{text(a, 'sub')}</Txt> : null}
          <ServiceBadges s={a} />
        </View>
        <Icon name="chevron-right" size={22} color={colour} />
      </Pressable>
      {open ? (
        <Sheet open onClose={() => setOpen(false)} title={text(a, 'label')}>
          <View style={{ paddingHorizontal: 16, paddingBottom: 22 }}>
            {str(a, 'photo') ? <Image source={{ uri: str(a, 'photo')! }} style={{ width: '100%', height: 180, borderRadius: 18, marginBottom: 12 }} contentFit="cover" /> : null}
            <View style={[st.row, { gap: 10 }]}>
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: colour, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={24} color="#fff" /></View>
              <View style={{ flex: 1 }}><Txt k="titleMedium" bold>{text(a, 'title')}</Txt>{text(a, 'sub') ? <Txt k="bodySmall" color={Brand.InkSoft}>{text(a, 'sub')}</Txt> : null}</View>
            </View>
            <ServiceBadges s={a} big />
            <View style={{ marginTop: 12, borderRadius: 16, backgroundColor: '#F6F8FB', padding: 12, gap: 10 }}>
              {objs(a, 'details').length ? (arr<unknown>(a, 'details') as [string, string][]).map(([ic, t], i) => (
                <View key={i} style={[st.row, { gap: 10, alignItems: 'flex-start' }]}><Icon name={ic} size={18} color={colour} /><Txt k="bodyMedium" style={{ flex: 1 }}>{t}</Txt></View>
              )) : <Txt k="bodySmall" color={Brand.Muted}>Added to the trip plan.</Txt>}
            </View>
            {obj(a, 'schedule') ? <DaySchedule schedule={obj(a, 'schedule')!} /> : null}
            <View style={[st.row, { gap: 8, marginTop: 14 }]}>
              {str(a, 'maps_url') ? (
                <Pressable onPress={() => openGroupUrl(str(a, 'maps_url')!)} style={({ pressed }) => [st.row, { flex: 1, gap: 6, justifyContent: 'center', borderRadius: 50, paddingVertical: 12, backgroundColor: pressed ? '#E3E8F0' : '#EEF2F8' }]} accessibilityRole="link">
                  <Icon name="directions" size={18} color="#14305E" /><Txt k="labelLarge" bold color="#14305E">Directions</Txt>
                </Pressable>
              ) : null}
              {int(a, 'service_id') ? (
                <Pressable onPress={() => { setOpen(false); Nav.navigate(`service/${int(a, 'service_id')}`); }} style={{ flex: 1, borderRadius: 50, overflow: 'hidden' }} accessibilityRole="button">
                  <LinearGradient colors={['#C8102E', '#E12435', '#FF5A4E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[st.row, { gap: 6, justifyContent: 'center', paddingVertical: 12 }]}>
                    <Icon name="storefront" size={18} color="#fff" /><Txt k="labelLarge" bold color="#fff">Open the service</Txt>
                  </LinearGradient>
                </Pressable>
              ) : null}
            </View>
          </View>
        </Sheet>
      ) : null}
    </>
  );
}

/** Full-screen photos, swipe between them. */
export function PhotoViewer({ urls, start, onClose }: { urls: string[]; start: number; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const [page, setPage] = useState(start);
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: '#000000F2' }}>
        <FlatList {...LIST_PERF} data={urls} horizontal pagingEnabled initialScrollIndex={start} getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })} showsHorizontalScrollIndicator={false}
          keyExtractor={(_, i) => String(i)} onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          renderItem={({ item, index }) => <Image source={{ uri: item }} style={{ width, height }} contentFit="contain" accessibilityLabel={`Photo ${index + 1} of ${urls.length}`} />} />
        {urls.length > 1 ? <Txt color="#FFFFFF" center style={{ position: 'absolute', bottom: 24, left: 0, right: 0 }}>{page + 1} / {urls.length}</Txt> : null}
        <Pressable onPress={onClose} style={{ position: 'absolute', top: 40, right: 12, padding: 12 }} accessibilityLabel="Close"><Icon name="close" size={28} color="#fff" /></Pressable>
      </View>
    </Modal>
  );
}
