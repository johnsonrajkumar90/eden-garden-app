// Group trips look: the hub's tabs, trip cards and trip pictures that match the trip's name.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { J, arr, bool, int, str, text } from '../core/json';
import { Brand } from '../theme';
import { Appear, Icon, Press, Txt, parseIso, st , HeadButton } from '../ui/kit';

const Red1 = '#BB0022', Red2 = '#FF5A5A';

/** The three parts of Group trips, as a sliding switch on the red band under the title. */
export function HubTabs({ tab, onTab }: { tab: string; onTab: (t: string) => void }) {
  const tabs: [string, string, string][] = [['trips', 'Trips', 'groups'], ['tickets', 'Tickets', 'confirmation-number']];
  const i = Math.max(0, tabs.findIndex((t) => t[0] === tab));
  const [w, setW] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.spring(x, { toValue: (w / tabs.length) * i, useNativeDriver: true, friction: 8, tension: 90 }).start(); }, [i, w]);
  return (
    <View style={{ paddingTop: 12 }}>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width - 8)} style={{ height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.14)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', padding: 4, flexDirection: 'row' }}>
        {w > 0 ? <Animated.View style={{ position: 'absolute', top: 4, bottom: 4, left: 4, width: w / tabs.length, borderRadius: 20, backgroundColor: '#FFFFFF', transform: [{ translateX: x }] }} /> : null}
        {tabs.map(([v, t, ic]) => {
          const on = v === tab;
          return (
            <Pressable key={v} onPress={() => onTab(v)} style={[st.row, { flex: 1, justifyContent: 'center' }]} accessibilityRole="tab" accessibilityState={{ selected: on }}>
              <Icon name={ic} size={18} color={on ? '#C8102E' : 'rgba(255,255,255,0.9)'} /><Txt k="labelLarge" bold={on} semi={!on} numberOfLines={1} color={on ? '#C8102E' : 'rgba(255,255,255,0.9)'}> {t}</Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** A picture for a trip without a photo, chosen from the words in its name: beach, hills, snow, temples, backwaters, forest, city. */
export function tripTheme(name: string): { colors: string[]; icon: string } {
  const s = name.toLowerCase(); const has = (...w: string[]) => w.some((x) => s.includes(x));
  if (has('goa', 'beach', 'kovalam', 'varkala', 'gokarna', 'andaman', 'pondicherry', 'puducherry', 'lakshadweep', 'maldives', 'bali', 'phuket', 'sea', 'coast', 'island')) return { colors: ['#E0F1FF', '#1597B8', '#6FD6C8'], icon: 'beach-access' };
  if (has('kashmir', 'ladakh', 'leh', 'manali', 'shimla', 'snow', 'gulmarg', 'sikkim', 'spiti', 'auli', 'himalaya', 'switzerland')) return { colors: ['#E6EAFA', '#5B79C2', '#E2EDFD'], icon: 'ac-unit' };
  if (has('ooty', 'munnar', 'kodai', 'coorg', 'wayanad', 'yercaud', 'hill', 'valparai', 'trek', 'mountain', 'darjeeling', 'nilgiri', 'chikmagalur')) return { colors: ['#E4FCEF', '#2E8B57', '#A8D672'], icon: 'landscape' };
  if (has('alleppey', 'alappuzha', 'kumarakom', 'backwater', 'houseboat', 'cruise', 'boat', 'lake', 'kerala')) return { colors: ['#E1FCFE', '#2A9D8F', '#E9C46A'], icon: 'directions-boat' };
  if (has('temple', 'tirupati', 'madurai', 'rameswaram', 'varanasi', 'kashi', 'sabarimala', 'pilgrim', 'palani', 'shirdi', 'velankanni', 'darshan', 'kanchipuram', 'thanjavur', 'puri')) return { colors: ['#FFE9E0', '#D9741A', '#FFC94A'], icon: 'temple-hindu' };
  if (has('forest', 'jungle', 'safari', 'wildlife', 'bandipur', 'mudumalai', 'thekkady', 'jim corbett', 'kabini', 'camp')) return { colors: ['#E9FAE6', '#EFFBE4', '#C9B458'], icon: 'forest' };
  if (has('chennai', 'bangalore', 'bengaluru', 'mumbai', 'delhi', 'hyderabad', 'kolkata', 'city', 'dubai', 'singapore', 'london', 'paris')) return { colors: ['#ECE5FB', '#6A3FA0', '#F08AB4'], icon: 'location-city' };
  return { colors: ['#E12435', '#E12435', '#FF4D5A'], icon: 'luggage' };
}

/** The trip's picture: its photo, else a matching coloured picture. */
export function TripCover({ cover, name, style, iconSize = 120 }: { cover?: string | null; name: string; style?: any; iconSize?: number }) {
  const th = tripTheme(name);
  return (
    <LinearGradient colors={th.colors as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[{ alignItems: 'flex-end', justifyContent: 'center', overflow: 'hidden' }, style]}>
      <Icon name={th.icon} size={iconSize} color="#FFFFFF2E" style={{ marginRight: 18, transform: [{ rotate: '-12deg' }] }} />
      {cover ? <Image source={{ uri: cover }} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} contentFit="cover" transition={200} /> : null}
    </LinearGradient>
  );
}

/** "In 12 days", "On now", "Tomorrow" — from the trip's dates. */
export function tripWhen(start: string, end: string): string | null {
  const a = parseIso(start); if (!a) return null;
  const b = parseIso(end) || a;
  const now = new Date(); now.setHours(0, 0, 0, 0);
  const d = Math.round((a.getTime() - now.getTime()) / 86400000);
  if (now > b) return 'Done';
  if (now >= a) return 'On now';
  if (d === 1) return 'Tomorrow';
  if (d < 60) return `In ${d} days`;
  return null;
}

const AvatarColors = ['#FFC72C', '#FF8A7A', '#8C9BF2', '#5CC29A'];

/** One trip in "Your trips": the trip photo under a dark scrim (name, place, crimson plan count), then who is going and a yellow Open. */
export function TripCard({ g, onOpen, onShare, onRemove }: { g: J; onOpen: () => void; onShare: () => void; onRemove?: () => void }) {
  const w = tripWhen(text(g, 'start_date'), text(g, 'end_date'));
  const people = arr<string>(g, 'people').map(String);
  const going = int(g, 'members');
  const round = { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center' as const, justifyContent: 'center' as const };
  return (
    <Appear style={{ marginBottom: 16 }}>
      <Press card onPress={onOpen} scaleTo={0.98} accessibilityLabel={`Open ${text(g, 'title')}`}
        style={{ borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.92)', overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(203,213,225,0.8)', elevation: 5, shadowColor: '#1E3A5F', shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } }}>
        <View style={{ height: 200, overflow: 'hidden', backgroundColor: '#1E293B' }}>
          <TripCover cover={str(g, 'cover')} name={text(g, 'title') + ' ' + text(g, 'destination')} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
          <LinearGradient pointerEvents="none" colors={['rgba(15,23,42,0.35)', 'rgba(15,23,42,0)', 'rgba(15,23,42,0.70)', 'rgba(15,23,42,0.95)']} locations={[0, 0.3, 0.66, 1]} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
          <View style={{ position: 'absolute', top: 12, left: 12, flexDirection: 'row', gap: 6 }}>
            {bool(g, 'ended') ? <View style={{ borderRadius: 999, backgroundColor: 'rgba(15,23,42,0.85)', paddingHorizontal: 10, paddingVertical: 5 }}><Txt k="labelSmall" bold color="#FFFFFF">Trip ended</Txt></View> : null}
            {text(g, 'role') === 'owner' ? <View style={[st.row, { gap: 4, borderRadius: 999, backgroundColor: '#DCFCE7', paddingHorizontal: 10, paddingVertical: 5 }]}><Icon name="verified" size={13} color="#166534" /><Txt k="labelSmall" bold color="#166534">Your trip</Txt></View> : null}
            {w && !bool(g, 'ended') ? (w === 'On now'
              ? <LinearGradient colors={['#9E0F26', '#C8102E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[st.row, { gap: 4, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 }]}><View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFFFFF' }} /><Txt k="labelSmall" bold color="#FFFFFF">LIVE</Txt></LinearGradient>
              : <View style={[st.row, { gap: 4, borderRadius: 999, backgroundColor: '#FFF4D6', paddingHorizontal: 10, paddingVertical: 5 }]}><Icon name="event" size={13} color="#9A5B00" /><Txt k="labelSmall" bold color="#9A5B00">{w}</Txt></View>) : null}
          </View>
          <View style={{ position: 'absolute', top: 10, right: 10, flexDirection: 'row', gap: 8 }}>
            {onRemove ? (
              <Pressable onPress={onRemove} hitSlop={6} style={round} accessibilityLabel={text(g, 'role') === 'owner' ? 'Delete this trip' : 'Leave this trip'}>
                <Icon name={text(g, 'role') === 'owner' ? 'delete-outline' : 'logout'} size={20} color="#B3122B" />
              </Pressable>
            ) : null}
            <Pressable onPress={onShare} hitSlop={6} style={round} accessibilityLabel="Share this trip's link"><Icon name="share" size={19} color="#1D4ED8" /></Pressable>
          </View>
          <View pointerEvents="none" style={{ position: 'absolute', left: 14, right: 14, bottom: 12, flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Txt k="titleLarge" bold color="#FFFFFF" numberOfLines={2} style={{ fontSize: 21, lineHeight: 26, textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 6 }}>{text(g, 'title')}</Txt>
              {text(g, 'destination') ? <View style={[st.row, { marginTop: 2 }]}><Icon name="location-on" size={14} color="#FCD34D" /><Txt k="bodySmall" color="#E2E8F0" numberOfLines={1}> {text(g, 'destination')}</Txt></View> : null}
            </View>
            {int(g, 'items') > 0 ? <LinearGradient colors={['#9E0F26', '#C8102E', '#E12435']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 }}><Txt k="labelSmall" mono color="#FFFFFF">{int(g, 'items')} in the plan</Txt></LinearGradient> : null}
          </View>
        </View>
        <View style={[st.row, { paddingHorizontal: 14, paddingVertical: 12 }]}>
          <View style={{ width: people.length ? 32 + (Math.min(4, people.length) - 1) * 21 : 32, height: 32 }}>
            {(people.length ? people : ['Y']).slice(0, 4).map((n, i) => (
              <View key={i} style={{ position: 'absolute', left: i * 21, width: 32, height: 32, borderRadius: 16, backgroundColor: '#FFFFFF', padding: 2 }}>
                <View style={{ flex: 1, borderRadius: 14, backgroundColor: AvatarColors[i % 4], alignItems: 'center', justifyContent: 'center' }}><Txt k="labelMedium" bold color="#1A1300">{n.slice(0, 1)}</Txt></View>
              </View>
            ))}
          </View>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Txt k="labelLarge" color="#334155">{going <= 1 ? 'Just you so far' : `${going} going`}</Txt>
            {text(g, 'dates') || text(g, 'created') ? <Txt k="labelSmall" color="#64748B">{text(g, 'dates') || text(g, 'created')}</Txt> : null}
          </View>
          <LinearGradient colors={['#FFD84D', '#FFC21A', '#F7AE0A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.6 }} style={[st.row, { height: 40, borderRadius: 20, paddingHorizontal: 16, gap: 4, shadowColor: '#F0A800', shadowOpacity: 0.45, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 3 }]}>
            <Txt k="labelLarge" bold color="#1A1300">Open</Txt><Icon name="arrow-forward" size={16} color="#1A1300" />
          </LinearGradient>
        </View>
      </Press>
    </Appear>
  );
}

/** Top of the Trips list: a frosted glass card to start a trip (name it, or tap an idea), and join one with a code. */
export function MakeTripCard({ onNew, onJoin }: { onNew: (idea: string) => void; onJoin: () => void }) {
  return (
    <Appear style={{ borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.92)', borderWidth: 1, borderColor: 'rgba(203,213,225,0.8)', padding: 16, elevation: 4, shadowColor: '#1E3A5F', shadowOpacity: 0.12, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } }}>
      <View style={st.row}>
        <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: '#FFF4D6', borderWidth: 1, borderColor: '#F5C451', alignItems: 'center', justifyContent: 'center' }}><Icon name="groups" size={24} color="#B45309" /></View>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Txt k="titleLarge" bold>Start a group trip</Txt>
          <Txt k="bodySmall" color="#475569">Name a trip, share its link — everyone who joins plans it with you.</Txt>
        </View>
      </View>
      <Press onPress={() => onNew('')} style={[st.row, { marginTop: 14, height: 54, borderRadius: 27, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1', paddingLeft: 16, paddingRight: 6 }]} accessibilityRole="button" accessibilityLabel="Start a new trip">
        <Icon name="edit" size={18} color="#B45309" />
        <Txt k="bodyLarge" color="#64748B" style={{ flex: 1, marginLeft: 8 }}>Name your trip…</Txt>
        <LinearGradient colors={['#FFD84D', '#FFC21A', '#F7AE0A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.6 }} style={[st.row, { height: 42, borderRadius: 21, paddingHorizontal: 16, gap: 4, shadowColor: '#F0A800', shadowOpacity: 0.45, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 3 }]}>
          <Icon name="add" size={18} color="#1A1300" /><Txt k="labelLarge" bold color="#1A1300">Start</Txt>
        </LinearGradient>
      </Press>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 12 }}>
        {['Ooty with family', 'Goa with friends', 'Munnar weekend', 'Tirupati darshan'].map((idea) => {
          const th = tripTheme(idea);
          return (
            <Pressable key={idea} onPress={() => onNew(idea)} style={[st.row, { borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 12, paddingVertical: 7 }]}>
              <Icon name={th.icon} size={15} color="#B45309" /><Txt k="labelLarge" bold color="#0F172A"> {idea}</Txt>
            </Pressable>
          );
        })}
      </ScrollView>
      <Pressable onPress={onJoin} style={[st.row, { marginTop: 12, paddingVertical: 4 }]} accessibilityRole="button">
        <Icon name="vpn-key" size={16} color="#1D4ED8" /><Txt k="labelLarge" bold color="#1D4ED8" style={{ marginLeft: 6 }}>Got a code from a friend? Join their trip</Txt>
      </Pressable>
    </Appear>
  );
}
