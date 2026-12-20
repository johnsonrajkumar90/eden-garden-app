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

/** One trip in "Your trips": a frosted-glass card — the trip photo with when it is, then the name, place and dates, and who is going. */
export function TripCard({ g, onOpen, onShare, onRemove }: { g: J; onOpen: () => void; onShare: () => void; onRemove?: () => void }) {
  const w = tripWhen(text(g, 'start_date'), text(g, 'end_date'));
  const people = arr<string>(g, 'people').map(String);
  const going = int(g, 'members');
  return (
    <Appear style={{ marginBottom: 16 }}>
      <Press card onPress={onOpen} scaleTo={0.98} style={{ borderRadius: 20, backgroundColor: '#FFFFFF', overflow: 'hidden', borderWidth: 1, borderColor: '#E6E9EF', elevation: 6, shadowColor: '#1E2A44', shadowOpacity: 0.12, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } }} accessibilityLabel={`Open ${text(g, 'title')}`}>
        <View style={{ height: 190, overflow: 'hidden' }}>
          <TripCover cover={str(g, 'cover')} name={text(g, 'title') + ' ' + text(g, 'destination')} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
          <LinearGradient pointerEvents="none" colors={['#00000040', '#00000000', '#00000000', '#0B1C30CC']} locations={[0, 0.35, 0.55, 1]} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
          <View pointerEvents="none" style={{ position: 'absolute', left: 14, right: 90, bottom: 12 }}>
            <Txt k="titleLarge" bold color="#fff" numberOfLines={2} style={{ fontSize: 20, lineHeight: 25 }}>{text(g, 'title')}</Txt>
            {text(g, 'destination') ? <View style={[st.row, { marginTop: 2 }]}><Icon name="place" size={14} color="#FFC21A" /><Txt k="bodySmall" color="rgba(255,255,255,0.92)" numberOfLines={1}> {text(g, 'destination')}</Txt></View> : null}
          </View>
          <View style={{ position: 'absolute', top: 10, left: 10, flexDirection: 'row', gap: 6 }}>
            {bool(g, 'ended') ? <View style={{ borderRadius: 50, backgroundColor: '#0F2038EE', paddingHorizontal: 10, paddingVertical: 5 }}><Txt k="labelMedium" bold>Trip ended</Txt></View> : null}
            {w && !bool(g, 'ended') ? <View style={[st.row, { borderRadius: 50, backgroundColor: w === 'On now' ? '#7CE0A3' : Brand.Sun, paddingHorizontal: 10, paddingVertical: 5 }]}><Icon name={w === 'On now' ? 'flight-takeoff' : 'event'} size={14} color={Brand.Ink} /><Txt k="labelMedium" bold> {w}</Txt></View> : null}
            {text(g, 'role') === 'owner' ? <View style={{ borderRadius: 50, backgroundColor: Brand.Blue, paddingHorizontal: 10, paddingVertical: 5 }}><Txt k="labelMedium" bold color="#fff">Your trip</Txt></View> : null}
          </View>
          <View style={{ position: 'absolute', top: 8, right: 8, flexDirection: 'row', gap: 8 }}>
            {onRemove ? (
              <Pressable onPress={onRemove} hitSlop={6} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.88)', alignItems: 'center', justifyContent: 'center' }}
                accessibilityLabel={text(g, 'role') === 'owner' ? "Delete this trip" : 'Leave this trip'}>
                <Icon name={text(g, 'role') === 'owner' ? 'delete-outline' : 'logout'} size={20} color={Brand.Danger} />
              </Pressable>
            ) : null}
            <Pressable onPress={onShare} hitSlop={6} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.88)', alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Share this trip's link">
              <Icon name="share" size={19} color={Brand.Blue} />
            </Pressable>
          </View>
          {int(g, 'items') > 0 ? <View style={{ position: 'absolute', bottom: 10, right: 10, borderRadius: 50, backgroundColor: 'rgba(255,255,255,0.9)', paddingHorizontal: 9, paddingVertical: 4 }}><Txt k="labelSmall" bold>{int(g, 'items')} in the plan</Txt></View> : null}
        </View>
        <View style={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 14 }}>
          {text(g, 'dates') || text(g, 'created') ? <View style={[st.row, { alignSelf: 'flex-start', borderRadius: 8, backgroundColor: '#EAF2FF', paddingHorizontal: 8, paddingVertical: 4 }]}><Icon name="event" size={14} color="#0B6BD6" /><Txt k="labelMedium" semi color="#0B4FA0"> {text(g, 'dates') || text(g, 'created')}</Txt></View> : null}
          <View style={[st.row, { marginTop: 10 }]}>
            <View style={{ width: people.length ? 32 + (Math.min(4, people.length) - 1) * 21 : 32, height: 32 }}>
              {people.slice(0, 4).map((n, i) => (
                <View key={i} style={{ position: 'absolute', left: i * 21, width: 32, height: 32, borderRadius: 16, backgroundColor: '#FFFFFF', padding: 2 }}>
                  <View style={{ flex: 1, borderRadius: 14, backgroundColor: AvatarColors[i % 4], alignItems: 'center', justifyContent: 'center' }}><Txt k="labelMedium" bold>{n.slice(0, 1)}</Txt></View>
                </View>
              ))}
            </View>
            <Txt k="labelLarge" color={Brand.InkSoft} style={{ flex: 1 }}>  {going <= 1 ? 'Just you so far' : `${going} going`}</Txt>
            <LinearGradient colors={['#C8102E', '#FF5A4E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.row, { height: 38, borderRadius: 19, paddingHorizontal: 14, gap: 4 }]}><Txt k="labelMedium" bold color="#fff">OPEN</Txt><Icon name="arrow-forward" size={16} color="#fff" /></LinearGradient>
          </View>
        </View>
      </Press>
    </Appear>
  );
}

/** Top of the Trips list: start a trip (or from an idea), or join one with a code. */
export function MakeTripCard({ onNew, onJoin }: { onNew: (idea: string) => void; onJoin: () => void }) {
  return (
    <Appear style={{ borderRadius: 22, overflow: 'hidden', elevation: 6, shadowColor: '#8E1230', shadowOpacity: 0.25, shadowRadius: 16, shadowOffset: { width: 0, height: 8 } }}>
      <LinearGradient colors={['#0B1D38', '#14305E', '#8E1230', '#E12435']} locations={[0, 0.4, 0.78, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 18 }}>
        <View pointerEvents="none" style={{ position: 'absolute', right: -40, top: -50, width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(255,255,255,0.07)' }} />
        <View pointerEvents="none" style={{ position: 'absolute', right: 30, bottom: -60, width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(255,194,26,0.12)' }} />
        <View style={st.row}>
          <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}><Icon name="groups" size={22} color="#FFC21A" /></View>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Txt k="titleLarge" bold color="#fff">Start a group trip</Txt>
            <Txt k="bodySmall" color="rgba(255,255,255,0.85)">Name a trip, share its link — everyone who joins plans it with you.</Txt>
          </View>
        </View>
        <Press onPress={() => onNew('')} style={[st.row, { marginTop: 14, height: 54, borderRadius: 27, backgroundColor: '#FFFFFF', paddingLeft: 16, paddingRight: 5 }]} accessibilityRole="button" accessibilityLabel="Start a new trip">
          <Icon name="edit" size={18} color={Brand.Muted} />
          <Txt k="bodyLarge" color={Brand.Muted} style={{ flex: 1, marginLeft: 8 }}>Name your trip…</Txt>
          <LinearGradient colors={['#C8102E', '#E12435', '#FF5A4E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.4 }} style={[st.row, { height: 44, borderRadius: 22, paddingHorizontal: 16, gap: 4 }]}>
            <Icon name="add" size={18} color="#fff" /><Txt k="labelLarge" bold color="#fff" style={{ letterSpacing: 0.5 }}>START</Txt>
          </LinearGradient>
        </Press>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 12 }}>
          {['Ooty with family', 'Goa with friends', 'Munnar weekend', 'Tirupati darshan'].map((idea) => {
            const th = tripTheme(idea);
            return (
              <Pressable key={idea} onPress={() => onNew(idea)} style={[st.row, { borderRadius: 50, backgroundColor: 'rgba(255,255,255,0.14)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', paddingHorizontal: 12, paddingVertical: 7 }]}>
                <Icon name={th.icon} size={15} color="#FFC21A" /><Txt k="labelLarge" color="#fff"> {idea}</Txt>
              </Pressable>
            );
          })}
        </ScrollView>
        <Pressable onPress={onJoin} style={[st.row, { marginTop: 12, paddingVertical: 4 }]} accessibilityRole="button">
          <Icon name="vpn-key" size={16} color="#FFC21A" /><Txt k="labelLarge" bold color="#fff" style={{ marginLeft: 6, textDecorationLine: 'underline' }}>Got a code from a friend? Join their trip</Txt>
        </Pressable>
      </LinearGradient>
    </Appear>
  );
}
