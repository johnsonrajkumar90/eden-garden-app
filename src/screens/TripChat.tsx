/*
 * Trip chat, laid out like WhatsApp: everyone who joined the trip, bubbles with the sender's name in their own colour,
 * time and a sent tick, day dividers, a doodle wallpaper and a round send button. New messages show up every few seconds.
 * Long-press your own message to delete it; ⋮ → Clear chat.
 */
import { LoginGate } from '../ui/gate';
import React, { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, TextInput, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { Api, errorText } from '../core/api';
import { J, bool, int, objs, str, text } from '../core/json';
import { Brand, Fonts } from '../theme';
import { ErrorBox, Icon, Loading, Txt, clock, parseIso, st, MONTHS , HeadButton, TopBar, LIST_PERF } from '../ui/kit';
import { Dialog } from '../ui/sheets';
import { TripCover } from './GroupsUi';
import { Nav, intParam, useParams } from '../nav';
import { useEvery } from '../core/power';

const Wallpaper = '#F4F6FA', Mine = '#C8102E', WaGreen = '#E12435', TimeGrey = '#64748B', Ink = '#0F172A';   // light chat: my messages in crimson with white text, others white with dark text
const NameColors = ['#1F7AEC', '#D62976', '#0E8A5F', '#B45309', '#7C3AED', '#DC2626', '#0891B2', '#65A30D'];
const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const FULL_MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function dayLabel(at: string) {
  const d = parseIso(at); if (!d) return '';
  const t = new Date(); t.setHours(0, 0, 0, 0);
  const x = new Date(d); x.setHours(0, 0, 0, 0);
  const diff = Math.round((t.getTime() - x.getTime()) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff < 6) return WEEK[d.getDay()];
  return `${d.getDate()} ${FULL_MON[d.getMonth()]} ${d.getFullYear()}`;
}
const timeOf = (at: string) => { const d = parseIso(at); return d ? clock(d) : ''; };

type Row = { day: string } | { m: J; first: boolean; pending?: boolean };

/** WhatsApp-style doodle wallpaper: faint travel icons in a loose grid. */
function Doodles() {
  const { width, height } = useWindowDimensions();
  const icons = ['flight', 'place', 'luggage', 'beach-access', 'camera-alt', 'hotel'];
  const step = 62; const out: React.ReactElement[] = [];
  for (let row = 0, y = 0; y < height + step; row++, y += step)
    for (let col = 0, x = row % 2 === 0 ? 0 : step / 2; x < width + step; col++, x += step)
      out.push(<MaterialIcons key={`${row}-${col}`} name={icons[(row * 3 + col) % icons.length] as any} size={22} color="#C8102E0D" style={{ position: 'absolute', left: x, top: y }} />);
  return <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: Wallpaper }}>{out}</View>;
}

export default function TripChatScreen() {
  return <LoginGate title="Trip chat" what="chat with your group"><TripChat /></LoginGate>;
}
function TripChat() {
  const id = intParam(useParams().id);
  const [g, setG] = useState<J | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [body, setBody] = useState('');
  const [pending, setPending] = useState<string[]>([]);
  const [deleting, setDeleting] = useState<J | null>(null);
  const [menu, setMenu] = useState(false);
  const [clearing, setClearing] = useState(false);
  const list = useRef<FlatList<Row>>(null);
  // load, then keep it fresh while the chat is open
  const alive = useRef(true);
  const load = () => Api.get(`trip-groups/${id}`).then((j) => { if (alive.current) { setG(j); setErr(null); } }).catch((e) => { if (alive.current) setErr((x) => x || errorText(e)); });
  useEffect(() => { alive.current = true; load(); return () => { alive.current = false; }; }, [id]);
  useEvery(load, 5000);   // paused in the background, slower in Battery saver mode
  const send = async () => {
    const msg = body.trim(); if (!msg) return;
    setBody(''); setPending((p) => [...p, msg]);
    try { setG(await Api.post(`trip-groups/${id}/items`, { kind: 'message', body: msg })); } catch (e) { setErr(errorText(e)); setBody(msg); }
    setPending((p) => p.filter((x) => x !== msg));
  };
  const clear = async (forAll: boolean) => { setClearing(false); try { setG(await Api.post(`trip-groups/${id}/chat/clear`, forAll ? { for: 'all' } : {})); } catch (e) { setErr(errorText(e)); } };

  const msgs = objs(g, 'messages');
  const colorOf: Record<number, string> = {};
  objs(g, 'members').filter((m) => !bool(m, 'you')).forEach((m, i) => { colorOf[int(m, 'id')] = NameColors[i % NameColors.length]; });
  const rows: Row[] = [];
  let lastDay = ''; let lastUid = -1;
  msgs.forEach((m) => {
    const day = dayLabel(text(m, 'at'));
    if (day !== lastDay) { rows.push({ day }); lastDay = day; lastUid = -1; }
    rows.push({ m, first: int(m, 'uid') !== lastUid }); lastUid = int(m, 'uid');
  });
  pending.forEach((p) => { rows.push({ m: { body: p, mine: true, at: '' }, first: lastUid !== -2, pending: true }); lastUid = -2; });
  useEffect(() => { if (rows.length) setTimeout(() => list.current?.scrollToEnd({ animated: true }), 80); }, [rows.length]);
  const names = objs(g, 'members').sort((a, b) => Number(bool(a, 'you')) - Number(bool(b, 'you'))).map((m) => (bool(m, 'you') ? 'You' : text(m, 'name').split(' ')[0]));
  const owner = bool(g, 'owner');

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: Wallpaper }} behavior="padding">
      <TopBar style={st.row}>
        <HeadButton icon="arrow-back" label="Back" onPress={Nav.back} />
        <View style={{ width: 42, height: 42, borderRadius: 21, overflow: 'hidden', marginLeft: 10 }}><TripCover cover={str(g, 'cover')} name={text(g, 'title') + ' ' + text(g, 'destination')} style={{ flex: 1 }} iconSize={26} /></View>
        <View style={{ flex: 1, paddingLeft: 10 }}>
          <Txt k="titleMedium" semi color="#fff" numberOfLines={1}>{text(g, 'title') || 'Trip chat'}</Txt>
          <Txt k="bodySmall" color="rgba(255,255,255,0.85)" numberOfLines={1}>{names.join(', ') || 'Everyone in the trip'}</Txt>
        </View>
        <HeadButton icon="more-vert" label="More" onPress={() => setMenu(true)} />
      </TopBar>
      <View style={{ flex: 1 }}>
        <Doodles />
        {!g && !err ? <Loading /> : !g ? <ErrorBox message={err || 'Could not open the chat.'} /> : (
          <FlatList {...LIST_PERF} ref={list} data={rows} keyExtractor={(r, i) => ('day' in r ? 'd' + r.day : 'm' + (int(r.m, 'id') || 'p' + i))} contentContainerStyle={{ paddingHorizontal: 10, paddingVertical: 10 }}
            onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
            ListHeaderComponent={<>
              <View style={[st.row, { alignSelf: 'center', gap: 6, marginHorizontal: 24, marginVertical: 8, borderRadius: 14, backgroundColor: '#FFF7E6', borderWidth: 1, borderColor: '#FDE7B0', paddingHorizontal: 12, paddingVertical: 8 }]}><Icon name="lock" size={14} color="#92400E" /><Txt k="labelMedium" color="#92400E" style={{ flexShrink: 1 }}>Only the people in this trip see these messages.</Txt></View>
              {!msgs.length && !pending.length ? <Txt k="bodyLarge" center color="#334155" style={{ padding: 24 }}>Say hello 👋 — plan who brings what, where to meet and when to leave.</Txt> : null}
            </>}
            renderItem={({ item: r }) => {
              if ('day' in r) return <View style={{ alignItems: 'center', paddingVertical: 8 }}><View style={[st.shadow, { borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.95)', borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 14, paddingVertical: 5, elevation: 1 }]}><Txt k="labelMedium" semi color="#475569">{r.day}</Txt></View></View>;
              const m = r.m; const mine = bool(m, 'mine');
              return (
                <View style={{ flexDirection: 'row', justifyContent: mine ? 'flex-end' : 'flex-start', marginTop: r.first ? 10 : 3, paddingHorizontal: 4 }}>
                  <Pressable onLongPress={() => { if (mine && !r.pending && bool(m, 'can_delete')) setDeleting(m); }} delayLongPress={350}
                    style={{ minWidth: 84, maxWidth: '80%', backgroundColor: mine ? Mine : '#FFFFFF', borderRadius: 20, borderTopLeftRadius: !mine && r.first ? 6 : 20, borderTopRightRadius: mine && r.first ? 6 : 20,
                      borderWidth: mine ? 0 : 1, borderColor: '#E8ECF2', paddingHorizontal: 14, paddingTop: 9, paddingBottom: 7,
                      elevation: 2, shadowColor: mine ? '#C8102E' : '#1E293B', shadowOpacity: mine ? 0.22 : 0.07, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } }}>
                    {!mine && r.first ? <Txt k="labelLarge" semi color={colorOf[int(m, 'uid')] || NameColors[0]} style={{ marginBottom: 2 }}>{text(m, 'by')}</Txt> : null}
                    <Txt style={{ fontFamily: Fonts.regular, fontSize: 15.5, lineHeight: 22, color: mine ? '#FFFFFF' : Ink }}>{text(m, 'body')}</Txt>
                    <View style={[st.row, { alignSelf: 'flex-end', marginTop: 3, gap: 3 }]}>
                      <Txt style={{ fontFamily: Fonts.medium, fontSize: 11, color: mine ? 'rgba(255,255,255,0.8)' : TimeGrey }}>{r.pending ? 'Sending…' : timeOf(text(m, 'at'))}</Txt>
                      {mine ? <Icon name={r.pending ? 'access-time' : 'done'} size={14} color="rgba(255,255,255,0.85)" /> : null}
                    </View>
                  </Pressable>
                </View>
              );
            }} />
        )}
      </View>
      {/* the message box sits right on top of the keyboard */}
      <View style={[st.row, { backgroundColor: 'rgba(255,255,255,0.96)', paddingHorizontal: 10, paddingTop: 8, paddingBottom: 10, alignItems: 'flex-end', borderTopWidth: 1, borderTopColor: '#EEF1F5',
        shadowColor: '#1E293B', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: -3 }, elevation: 8 }]}>
        <TextInput value={body} onChangeText={(v) => setBody(v.slice(0, 2000))} placeholder="Message the group" placeholderTextColor="#94A3B8" multiline cursorColor="#C8102E"
          style={{ flex: 1, maxHeight: 130, borderRadius: 24, backgroundColor: '#F4F6FA', borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 16, paddingTop: 11, paddingBottom: 11, fontFamily: Fonts.regular, fontSize: 16, color: Ink }} accessibilityLabel="Message" />
        <Pressable onPress={send} disabled={!body.trim()} style={{ marginLeft: 8, width: 46, height: 46, borderRadius: 23, overflow: 'hidden' }} accessibilityRole="button" accessibilityLabel="Send">
          <LinearGradient colors={body.trim() ? ['#C8102E', '#E12435', '#FF5A4E'] : ['#E6E9EF', '#E6E9EF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="send" size={21} color={body.trim() ? '#fff' : '#94A3B8'} style={{ marginLeft: 2 }} />
          </LinearGradient>
        </Pressable>
      </View>
      <Modal visible={menu} transparent animationType="fade" onRequestClose={() => setMenu(false)}>
        <Pressable style={{ flex: 1 }} onPress={() => setMenu(false)}>
          <View style={[st.shadow, { position: 'absolute', top: 60, right: 10, backgroundColor: '#FFFFFF', borderRadius: 8, paddingVertical: 6, minWidth: 180 }]}>
            <Pressable onPress={() => { setMenu(false); setClearing(true); }} style={[st.row, { paddingHorizontal: 16, paddingVertical: 12 }]}><Icon name="delete-sweep" /><Txt>  Clear chat</Txt></Pressable>
          </View>
        </Pressable>
      </Modal>
      <Dialog open={clearing} onClose={() => setClearing(false)} title="Clear this chat?"
        text={owner ? 'Clear it just for you — or, as the person who made the trip, delete all messages for everyone.' : 'The messages are cleared just for you. Others in the trip still see them.'}
        actions={[['Cancel', () => setClearing(false), Brand.InkSoft], ['Clear for me', () => clear(false)], ...(owner ? [['Clear for everyone', () => clear(true), '#E12435'] as [string, () => void, string]] : [])]} />
      <Dialog open={!!deleting} onClose={() => setDeleting(null)} title="Delete message?" text="It is removed for everyone in the trip."
        actions={[['Cancel', () => setDeleting(null), Brand.InkSoft], ['Delete', async () => { const m = deleting; setDeleting(null); if (m) { try { setG(await Api.post(`trip-groups/${id}/items/${int(m, 'id')}/delete`)); } catch (e) { setErr(errorText(e)); } } }, Brand.Danger]]} />
    </KeyboardAvoidingView>
  );
}
