/*
 * Chat between guests and hosts, WhatsApp-style: bubbles with the time, ✓ sent, ✓✓ delivered and blue ✓✓ once the other
 * person has read it. New messages arrive every few seconds while open.
 */
import { LoginGate } from '../ui/gate';
import React, { ReactNode, useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, Pattern, Rect } from 'react-native-svg';
import { Api, errorText } from '../core/api';
import { useLoader } from '../core/state';
import { J, bool, int, obj, objs, str, text } from '../core/json';
import * as Notifier from '../core/notifier';
import { Brand, Fonts } from '../theme';
import { Appear, EmptyBox, ErrorBox, Icon, Loading, Notice, Photo, Press, Txt, ColorHeader, clock, initialsOf, parseIso, st , HeadButton, TopBar, LIST_PERF } from '../ui/kit';
import { Pulse, RED_GRAD, SUN_GRAD } from '../ui/cards';
import { Nav, intParam, useParams } from '../nav';

export const Wallpaper = '#F4F6FA';   // glass: the app's backdrop shows through the chat
const MineBubble = '#F8F5E7';
const ReadBlue = '#34B7F1';
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return d; };
export const timeOf = (at?: string | null) => { const d = parseIso(at); return d ? clock(d) : ''; };
export function dayLabel(at?: string | null) {
  const d = parseIso(at); if (!d) return '';
  if (sameDay(d, new Date())) return 'Today';
  if (sameDay(d, yesterday())) return 'Yesterday';
  return `${DAY[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}`;
}
/** Short time for a list: "4:05 pm", "Yesterday", "12 Oct". */
export function listTime(at?: string | null) {
  const d = parseIso(at); if (!d) return '';
  if (sameDay(d, new Date())) return clock(d);
  if (sameDay(d, yesterday())) return 'Yesterday';
  return `${d.getDate()} ${MON[d.getMonth()]}`;
}

/** A faint pattern of dots behind the messages (the chat "wallpaper"). */
export function WallpaperBg() {
  return (
    <Svg style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} width="100%" height="100%">
      <Defs>
        <Pattern id="dots" width={46} height={92} patternUnits="userSpaceOnUse">
          <Circle cx={0} cy={0} r={2.4} fill="#C8102E" fillOpacity={0.05} /><Circle cx={46} cy={0} r={2.4} fill="#B81D2B" fillOpacity={0.08} />
          <Circle cx={23} cy={46} r={2.4} fill="#B81D2B" fillOpacity={0.08} />
          <Circle cx={0} cy={92} r={2.4} fill="#B81D2B" fillOpacity={0.08} /><Circle cx={46} cy={92} r={2.4} fill="#B81D2B" fillOpacity={0.08} />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={Wallpaper} />
      <Rect width="100%" height="100%" fill="url(#dots)" />
    </Svg>
  );
}

/** One message bubble with its time and, on my own messages, the ticks. Mine in crimson, theirs white, TripArro AI's in soft blue. */
function Bubble({ m, mine, seenUpTo, sending, otherName }: { m: J; mine: boolean; seenUpTo: number; sending: boolean; otherName: string }) {
  const from = text(m, 'from');
  if (from === 'system') return (
    <View style={{ alignItems: 'center', paddingHorizontal: 24, paddingVertical: 4 }}>
      <View style={[st.row, { gap: 6, borderRadius: 14, backgroundColor: '#FFF7E6', borderWidth: 1, borderColor: '#FDE7B0', paddingHorizontal: 12, paddingVertical: 8 }]}>
        <Icon name="info-outline" size={14} color="#92400E" /><Txt k="labelMedium" color="#92400E" style={{ flexShrink: 1 }}>{text(m, 'body')}</Txt>
      </View>
    </View>
  );
  const o = obj(m, 'offer');
  const ai = !mine && from === 'ai';
  const ink = mine ? '#FFFFFF' : '#0F172A'; const sub = mine ? 'rgba(255,255,255,0.8)' : '#64748B';
  return (
    <View style={{ flexDirection: 'row', justifyContent: mine ? 'flex-end' : 'flex-start', paddingHorizontal: 4 }}>
      <View style={{ maxWidth: '82%', backgroundColor: mine ? '#C8102E' : ai ? '#EEF4FF' : '#FFFFFF', borderRadius: 20, borderTopRightRadius: mine ? 6 : 20, borderTopLeftRadius: mine ? 20 : 6,
        borderWidth: mine ? 0 : 1, borderColor: ai ? '#D6E4FF' : '#E8ECF2', paddingHorizontal: 14, paddingTop: 9, paddingBottom: 7,
        elevation: 2, shadowColor: mine ? '#C8102E' : '#1E293B', shadowOpacity: mine ? 0.22 : 0.07, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } }}>
        {ai ? <View style={[st.row, { gap: 4, marginBottom: 3 }]}><Icon name="auto-awesome" size={14} color="#1D4ED8" /><Txt k="labelMedium" semi color="#1D4ED8">TripArro AI</Txt></View>
          : !mine && from === 'host' ? <Txt k="labelMedium" semi color="#B45309" style={{ marginBottom: 2 }}>{otherName}</Txt> : null}
        <Txt style={{ fontFamily: Fonts.regular, fontSize: 15.5, lineHeight: 22, color: ink }}>{text(m, 'body')}</Txt>
        {o ? <View style={[st.row, { gap: 5, marginTop: 6, alignSelf: 'flex-start', borderRadius: 10, backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#A7F3D0', paddingHorizontal: 9, paddingVertical: 5 }]}>
          <Icon name="local-offer" size={14} color="#047857" /><Txt k="labelMedium" bold color="#047857">{text(o, 'percent').replace(/\.0$/, '')}% off · code {text(o, 'code')}</Txt></View> : null}
        <View style={[st.row, { alignSelf: 'flex-end', marginTop: 3, gap: 3 }]}>
          <Txt style={{ fontFamily: Fonts.medium, fontSize: 11, color: sub }}>{sending ? 'Sending…' : timeOf(str(m, 'at'))}</Txt>
          {mine ? (sending ? <Icon name="schedule" size={14} color={sub} />
            : <Icon name="done-all" size={16} color={int(m, 'id') <= seenUpTo ? '#BFE6FF' : sub} />) : null}
        </View>
      </View>
    </View>
  );
}

/** The chat window used by guests and hosts. [load] fetches messages after an id (and marks them read); [send] posts one. */
function ChatWindow({ title, sub, avatar, me, otherName, start, load, send, footer }: {
  title: string; sub: string; avatar: string; me: string; otherName: string;
  start: () => Promise<J>; load: (after: number) => Promise<J>; send: (body: string, after: number) => Promise<J>;
  footer?: (info: J | null, take: (j: J) => void) => ReactNode;
}) {
  const [msgs, setMsgs] = useState<J[]>([]);
  const [info, setInfo] = useState<J | null>(null);
  const [seen, setSeen] = useState(0);
  const [body, setBody] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const list = useRef<FlatList<J>>(null);
  const state = useRef({ loaded: false, ids: new Set<number>(), max: 0 }).current;
  const take = (j: J) => {
    setInfo(j);
    setSeen((s) => Math.max(s, int(j, 'seen_by_other')));
    const fresh = objs(j, 'messages').filter((m) => !state.ids.has(int(m, 'id')));
    fresh.forEach((m) => { state.ids.add(int(m, 'id')); state.max = Math.max(state.max, int(m, 'id')); });
    if (fresh.length) setMsgs((x) => [...x, ...fresh]);
    // a reply from the other side while the chat is open: the phone's notification sound (the person can turn it off)
    if (state.loaded && fresh.some((m) => text(m, 'from') !== me && text(m, 'from') !== 'system')) Notifier.chime();
    state.loaded = true; setLoaded(true);
  };
  useEffect(() => {
    let alive = true;
    start().then((j) => alive && take(j)).catch((e) => { if (alive) { setErr(errorText(e)); setLoaded(true); state.loaded = true; } });
    const t = setInterval(() => { load(state.max).then((j) => alive && take(j)).catch(() => {}); }, 4000);   // new messages and read ticks while open
    return () => { alive = false; clearInterval(t); };
  }, []);
  useEffect(() => { setTimeout(() => list.current?.scrollToEnd({ animated: true }), 80); }, [msgs.length, pending]);
  const doSend = async () => {
    const b = body.trim(); if (!b || pending) return;
    setPending(b); setBody(''); setErr(null);
    try { take(await send(b, state.max)); } catch (e) { setErr(errorText(e)); setBody(b); }
    setPending(null);
  };
  const rows = pending ? [...msgs, { id: Number.MAX_SAFE_INTEGER, from: me, body: pending, at: new Date().toISOString(), _pending: true }] : msgs;
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <TopBar style={[st.row, { paddingTop: 8, paddingBottom: 10 }]}>
        <HeadButton icon="arrow-back" label="Back" onPress={Nav.back} />
        <View style={{ width: 42, height: 42, borderRadius: 21, marginLeft: 10, backgroundColor: Brand.Sun, alignItems: 'center', justifyContent: 'center' }}><Txt k="titleSmall" color={Brand.Ink}>{avatar}</Txt></View>
        <View style={{ flex: 1, paddingLeft: 10 }}>
          <Txt k="titleMedium" color="#fff" numberOfLines={1}>{title}</Txt>
          <Txt k="labelMedium" color="rgba(255,255,255,0.85)" numberOfLines={1}>{sub}</Txt>
        </View>
      </TopBar>
      <View style={{ flex: 1 }}>
        <WallpaperBg />
        {!loaded ? <Loading /> : null}
        <FlatList {...LIST_PERF} ref={list} data={rows} keyExtractor={(m) => String(int(m, 'id'))} contentContainerStyle={{ paddingHorizontal: 8, paddingVertical: 12, gap: 8 }}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
          renderItem={({ item: m, index: i }) => {
            const day = dayLabel(str(m, 'at'));
            const showDay = !m._pending && day && (i === 0 || dayLabel(str(rows[i - 1], 'at')) !== day);
            return (
              <View>
                {showDay ? <View style={{ alignItems: 'center', paddingVertical: 8 }}><View style={{ borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.95)', borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 14, paddingVertical: 5 }}><Txt k="labelMedium" semi color="#475569">{day}</Txt></View></View> : null}
                <Appear><Bubble m={m} mine={text(m, 'from') === me} seenUpTo={seen} sending={!!m._pending} otherName={otherName} /></Appear>
              </View>
            );
          }} />
      </View>
      {err ? <Notice text={err} tone="bad" style={{ margin: 8 }} /> : null}
      {footer?.(info, take)}
      {/* the message box sits right on top of the keyboard */}
      <View style={[st.row, { backgroundColor: 'rgba(255,255,255,0.96)', paddingHorizontal: 10, paddingTop: 8, paddingBottom: 10, alignItems: 'flex-end', borderTopWidth: 1, borderTopColor: '#EEF1F5',
        shadowColor: '#1E293B', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: -3 }, elevation: 8 }]}>
        <TextInput value={body} onChangeText={setBody} placeholder="Type a message" placeholderTextColor="#94A3B8" multiline cursorColor="#C8102E"
          style={{ flex: 1, maxHeight: 120, backgroundColor: '#F4F6FA', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 24, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 11, fontFamily: Fonts.regular, fontSize: 16, color: Brand.Ink }} accessibilityLabel="Message" />
        <Press onPress={doSend} disabled={!body.trim() || !!pending} style={{ marginLeft: 8, width: 46, height: 46, borderRadius: 23, overflow: 'hidden' }} accessibilityLabel="Send">
          <LinearGradient colors={body.trim() ? ['#C8102E', '#E12435', '#FF5A4E'] : ['#E6E9EF', '#E6E9EF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Icon name="send" size={21} color={body.trim() ? '#fff' : '#94A3B8'} /></LinearGradient>
        </Press>
      </View>
    </KeyboardAvoidingView>
  );
}

/** Guest: chat about a stay or resort (TripArro AI first when it is on, the host any time). */
export function ChatScreen() {
  const p = useParams();
  return <LoginGate title="Chat with the host" what="chat with the host"><GuestChat start={() => Api.post('chat/start', { kind: p.kind || 'stay', id: intParam(p.id) })} /></LoginGate>;
}
/** Guest: an existing chat from Messages. */
export function ChatTokenScreen() {
  const token = useParams().token || '';
  return <LoginGate><GuestChat start={() => Api.get(`chat/${token}`)} /></LoginGate>;
}

function GuestChat({ start }: { start: () => Promise<J> }) {
  const tok = useRef<string>('');
  const [head, setHead] = useState<J | null>(null);
  const host = head ? text(head, 'host_name', 'the host') : 'the host';
  return (
    <ChatWindow title={head ? text(obj(head, 'listing'), 'title', 'Chat') : 'Chat'} sub={text(head, 'mode') === 'ai' ? `TripArro AI answers now · ${host} can join` : `Chat with ${host}`}
      avatar={initialsOf(host)} me="guest" otherName={host}
      start={async () => { const j = await start(); tok.current = text(j, 'token'); setHead(j); return j; }}
      load={async (after) => { const j = await Api.get(`chat/${tok.current}`, { after }); setHead(j); return j; }}
      send={async (body, after) => { const j = await Api.post(`chat/${tok.current}/message`, { body, after }); setHead(j); return j; }}
      footer={(info, take) => info && text(info, 'mode') === 'ai' ? (
        <View style={{ backgroundColor: Wallpaper, paddingHorizontal: 12, alignItems: 'center' }}>
          <Press onPress={() => { if (tok.current) Api.post(`chat/${tok.current}/human`, {}).then(take).catch(() => {}); }}
            style={[st.row, { gap: 6, marginBottom: 6, borderRadius: 50, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#F3C7CE', paddingHorizontal: 16, paddingVertical: 9,
              shadowColor: '#C8102E', shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 }]}>
            <Icon name="support-agent" size={18} color="#C8102E" /><Txt k="labelLarge" semi color="#C8102E">Talk to the host</Txt>
          </Press>
        </View>
      ) : null} />
  );
}

/** Host: a guest's chat about one of my listings, with this stay's "TripArro AI answers guests" switch. */
export function HostChatScreen() {
  const id = intParam(useParams().id);
  const [head, setHead] = useState<J | null>(null);
  const guest = head ? text(head, 'guest', 'Guest') : 'Guest';
  return (
    <ChatWindow title={guest} sub={text(obj(head, 'listing'), 'title')} avatar={initialsOf(guest)} me="host" otherName="You"
      start={async () => { const j = await Api.get(`hostapp/chats/${id}`); setHead(j); return j; }}
      load={async (after) => { const j = await Api.get(`hostapp/chats/${id}`, { after }); setHead(j); return j; }}
      send={(body, after) => Api.post(`hostapp/chats/${id}`, { body, after })}
      footer={(info, take) => <AiSwitch id={id} info={info || head} take={(j) => { setHead(j); take(j); }} />} />
  );
}

/** The host's switch for this stay or resort: TripArro AI answers guests straight away, or only the host answers. */
function AiSwitch({ id, info, take }: { id: number; info: J | null; take: (j: J) => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (!info || !obj(info, 'listing')) return null;
  const on = bool(info, 'ai_answers') && bool(info, 'ai_ok');
  const flip = async () => {
    setBusy(true); setMsg(null);
    try { take(await Api.post(`hostapp/chats/${id}`, { ai_answers: on ? '0' : '1' })); } catch (e) { setMsg(errorText(e)); }
    setBusy(false);
  };
  return (
    <View style={{ paddingHorizontal: 12, paddingBottom: 6, backgroundColor: Wallpaper }}>
      <Press onPress={flip} disabled={busy} accessibilityRole="switch" accessibilityState={{ checked: on }}
        style={[st.row, { gap: 10, borderRadius: 16, backgroundColor: on ? '#EEF4FF' : '#FFFFFF', borderWidth: 1, borderColor: on ? '#C7D8FF' : '#E2E8F0', paddingHorizontal: 12, paddingVertical: 9 }]}>
        <Icon name="auto-awesome" size={18} color={on ? '#1D4ED8' : '#94A3B8'} />
        <View style={{ flex: 1 }}>
          <Txt k="labelLarge" semi color="#0F172A">TripArro AI answers guests</Txt>
          <Txt k="labelSmall" color="#64748B" numberOfLines={2}>{on ? 'On for this stay · it answers from your listing; reply any time to take over' : 'Off for this stay · only you answer'}</Txt>
        </View>
        <View style={{ width: 46, height: 28, borderRadius: 14, padding: 3, backgroundColor: on ? '#C8102E' : '#CBD5E1', alignItems: on ? 'flex-end' : 'flex-start' }}>
          <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#FFFFFF' }} />
        </View>
      </Press>
      {msg ? <Txt k="labelSmall" color="#B91C1C" style={{ marginTop: 4 }}>{msg}</Txt> : null}
    </View>
  );
}

/** A list of chats (guest's Messages, or the host's guest chats). */
export function ChatList({ chats, host, open }: { chats: J[]; host: boolean; open: (c: J) => void }) {
  if (!chats.length) return <EmptyBox title={host ? 'No guest chats yet' : 'No messages yet'} text={host ? 'When a guest asks about your listing, the chat shows up here.' : 'Ask a host a question from any stay or resort page — the chat shows up here.'} icon="chat-bubble-outline" />;
  return (
    <View>
      {chats.map((c, i) => {
        const name = host ? text(c, 'guest', 'Guest') : text(c, 'listing');
        const unread = int(c, 'unread');
        const mineLast = text(c, 'last_from') === (host ? 'host' : 'guest');
        return (
          <Appear key={i} index={i}>
            <Press onPress={() => open(c)} scaleTo={0.98} style={[st.row, { paddingHorizontal: 16, paddingVertical: 10 }]}>
              <View style={{ width: 52, height: 52 }}>
                {str(c, 'image') && !host ? <Photo url={str(c, 'image')} corner={26} style={{ width: 52, height: 52 }} />
                  : <LinearGradient colors={SUN_GRAD as any} style={{ flex: 1, borderRadius: 26, alignItems: 'center', justifyContent: 'center' }}><Txt k="titleMedium" color={Brand.SunInk}>{initialsOf(name)}</Txt></LinearGradient>}
              </View>
              <View style={{ flex: 1, paddingLeft: 12 }}>
                <View style={st.row}>
                  <Txt k="titleSmall" numberOfLines={1} style={{ flex: 1 }}>{name}</Txt>
                  <Txt k="labelSmall" color={unread > 0 ? Brand.Blue : Brand.Muted}>{listTime(str(c, 'at'))}</Txt>
                </View>
                <View style={[st.row, { marginTop: 2 }]}>
                  {mineLast ? <Icon name="done-all" size={15} color={Brand.Muted} style={{ marginRight: 3 }} /> : null}
                  <Txt k="bodySmall" color={Brand.InkSoft} numberOfLines={1} style={{ flex: 1 }}>{(host ? text(c, 'listing') + ' · ' : `${text(c, 'host')}: `) + text(c, 'last')}</Txt>
                  {unread > 0 ? <Pulse><View style={{ marginLeft: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: Brand.Blue, alignItems: 'center', justifyContent: 'center' }}><Txt k="labelSmall" color="#fff">{unread > 9 ? '9+' : unread}</Txt></View></Pulse> : null}
                </View>
              </View>
            </Press>
          </Appear>
        );
      })}
    </View>
  );
}

/** Guest: Messages — every chat with hosts. */
export function MessagesScreen() {
  return <LoginGate title="Messages" what="see your messages"><MessagesList /></LoginGate>;
}
function MessagesList() {
  const l = useLoader(() => Api.get('chat/mine'));
  useEffect(() => { const t = setInterval(l.reload, 15000); return () => clearInterval(t); }, []);
  const d = l.data;
  return (
    <View style={{ flex: 1 }}>
      <ColorHeader title="Messages" sub="Your chats with hosts" onBack={Nav.back} />
      {!d && l.loading ? <Loading /> : !d ? <ErrorBox message={l.error || 'Could not load your messages.'} onRetry={l.reload} /> : (
        <FlatList {...LIST_PERF} data={[0]} keyExtractor={() => 'x'} renderItem={() => <ChatList chats={objs(d, 'chats')} host={false} open={(c) => Nav.navigate(`chatt/${text(c, 'token')}`)} />} />
      )}
    </View>
  );
}
