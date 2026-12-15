/*
 * How group trips work — a short guide inside the app for group travellers: start a trip, invite people, add to the plan
 * (FROM → TO and the services on the way), plan the drive with AI, follow the map, chat and share costs.
 * Shown once on the first visit to Group trips (a card that can be closed), and any time from the "How it works" button.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Pressable, ScrollView, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { Brand } from '../theme';
import { BackBar, GradButton, Icon, Press, Txt, st } from '../ui/kit';
import { Nav } from '../nav';
import { DOCK_SPACE } from '../ui/dock';

type Step = { icon: string; color: string; bg: string; title: string; text: string; tips: string[] };
const STEPS: Step[] = [
  { icon: 'flag', color: '#E12435', bg: '#FFEDEE', title: 'Start a trip', text: 'Give the trip a name and the place you are going. The trip gets its own page, cover photo and code.',
    tips: ['Group → “Name your trip…” → Start', 'Pick an idea chip like “Ooty with family” to start faster'] },
  { icon: 'person-add-alt', color: '#C26A00', bg: '#FFF4E0', title: 'Invite family and friends', text: 'Share the trip link or its code. Everyone who joins sees the same plan, map, chat and costs.',
    tips: ['Tap INVITE on the trip page', 'Friends with a code: Group → “Got a code from a friend?”'] },
  { icon: 'add-circle-outline', color: '#0B6BD6', bg: '#EAF2FF', title: 'Add to the plan', text: 'Choose FROM (your current location or any place) and TO (type it — Google suggests places). If a stay or resort is booked, TO is already set to it.',
    tips: ['See the categories on the way and how many services each has', 'Tap the red Add on a service — it goes to Places for everyone', 'Add your booking, to-dos, notes and trip plans too'] },
  { icon: 'auto-awesome', color: '#6D4AD6', bg: '#F1ECFF', title: 'Plan the drive with AI', text: 'From where you are to your stay: TripArro AI plans the breaks and shows restaurants, cafés, bakeries, EV charging and fuel along the road.',
    tips: ['Swap FROM and TO with the ⇅ button for the trip back', 'Add any place on the way as a stop, then save the plan', 'Start the trip — it runs right on the plan page, stop by stop'] },
  { icon: 'map', color: '#14917C', bg: '#E6F6F3', title: 'Follow it on the map', text: 'Every place and trip plan on one Google map. Pick a plan to see only its road, get directions to each stop, and tap “I’ve finished” as you go so the others can follow.',
    tips: ['All your trip plans are listed at the top of Map', 'Only the trip’s owner can take places off the map'] },
  { icon: 'place', color: '#E0245E', bg: '#FCE8F1', title: 'Places and your wish list', text: 'Saved places and services show their area and how far they are from you. The map pin puts a place on the trip map; the heart keeps it in your own wish list.',
    tips: ['Allow location to see the km from you', 'Services show how many people visited and how many groups added them'] },
  { icon: 'forum', color: '#13945A', bg: '#E8F7EF', title: 'Chat and share costs', text: 'Talk in the trip chat (signed-in members only) and add expenses — TripArro splits them and shows who owes whom.',
    tips: ['Scan a receipt to fill the amount', 'Settle up with UPI from Trip expenses'] },
];

const SEEN_KEY = 'group_guide_seen';
export async function guideSeen() { try { return (await AsyncStorage.getItem(SEEN_KEY)) === '1'; } catch { return true; } }
export async function markGuideSeen() { try { await AsyncStorage.setItem(SEEN_KEY, '1'); } catch {} }

/** The full guide: one step at a time, swipe or tap Next. */
export function GroupGuideScreen() {
  const w = Dimensions.get('window').width;
  const [i, setI] = useState(0);
  const ref = useRef<any>(null);
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => { markGuideSeen(); }, []);
  useEffect(() => { fade.setValue(0); Animated.timing(fade, { toValue: 1, duration: 280, useNativeDriver: true }).start(); }, [i]);
  const go = (n: number) => { const k = Math.max(0, Math.min(STEPS.length - 1, n)); setI(k); ref.current?.scrollTo({ x: k * w, animated: true }); };
  const last = i === STEPS.length - 1;
  return (
    <View style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <BackBar title="How group trips work" onBack={Nav.back} />
      <ScrollView ref={ref} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / w))} style={{ flex: 1 }}>
        {STEPS.map((s, k) => (
          <ScrollView key={s.title} style={{ width: w }} contentContainerStyle={{ padding: 20, paddingBottom: 30 }}>
            <Animated.View style={{ opacity: k === i ? fade : 1 }}>
              <LinearGradient colors={['#0B1D38', '#14305E', '#8E1230', '#E12435']} locations={[0, 0.45, 0.82, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={{ borderRadius: 22, padding: 22, alignItems: 'center', overflow: 'hidden', elevation: 6, shadowColor: '#8E1230', shadowOpacity: 0.25, shadowRadius: 16, shadowOffset: { width: 0, height: 8 } }}>
                <View pointerEvents="none" style={{ position: 'absolute', right: -40, top: -50, width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(255,255,255,0.08)' }} />
                <View style={{ width: 86, height: 86, borderRadius: 26, backgroundColor: s.bg, alignItems: 'center', justifyContent: 'center' }}><Icon name={s.icon} size={46} color={s.color} /></View>
                <Txt k="labelMedium" bold color="#FFC21A" style={{ marginTop: 14 }}>Step {k + 1} of {STEPS.length}</Txt>
                <Txt k="headlineSmall" bold color="#fff" center style={{ marginTop: 4 }}>{s.title}</Txt>
              </LinearGradient>
              <Txt k="bodyLarge" color={Brand.Ink} style={{ marginTop: 18, lineHeight: 24 }}>{s.text}</Txt>
              <View style={[st.card8, { marginTop: 16, padding: 14 }]}>
                <Txt k="titleSmall" bold style={{ marginBottom: 6 }}>How to do it</Txt>
                {s.tips.map((tip) => (
                  <View key={tip} style={[st.row, { alignItems: 'flex-start', paddingVertical: 5 }]}>
                    <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: s.bg, alignItems: 'center', justifyContent: 'center', marginTop: 1 }}><Icon name="check" size={14} color={s.color} /></View>
                    <Txt color={Brand.InkSoft} style={{ flex: 1, marginLeft: 10 }}>{tip}</Txt>
                  </View>
                ))}
              </View>
            </Animated.View>
          </ScrollView>
        ))}
      </ScrollView>
      {/* dots and buttons */}
      <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: DOCK_SPACE - 40, borderTopWidth: 1, borderTopColor: '#EEF1F5' }}>
        <View style={[st.row, { justifyContent: 'center', gap: 6, marginBottom: 12 }]}>
          {STEPS.map((s, k) => <Pressable key={s.title} onPress={() => go(k)} hitSlop={6} accessibilityLabel={`Step ${k + 1}`} style={{ width: k === i ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: k === i ? '#E12435' : '#DCE1E8' }} />)}
        </View>
        <View style={[st.row, { gap: 10 }]}>
          {i > 0 ? <Press onPress={() => go(i - 1)} style={{ borderRadius: 50, borderWidth: 1.5, borderColor: '#DCE1E8', paddingHorizontal: 20, paddingVertical: 14 }}><Txt k="labelLarge" bold color={Brand.InkSoft}>Back</Txt></Press> : null}
          <GradButton label={last ? 'Start planning' : 'Next'} icon={last ? 'groups' : 'arrow-forward'} onPress={() => (last ? Nav.navigate('groups') : go(i + 1))} style={{ flex: 1 }} />
        </View>
      </View>
    </View>
  );
}

/** The small card on Group trips for first-time travellers (closes for good with ✕ or after opening the guide). */
export function GuideCard() {
  const [show, setShow] = useState(false);
  useEffect(() => { guideSeen().then((s) => setShow(!s)); }, []);
  if (!show) return null;
  return (
    <View style={[st.row, st.card8, { marginBottom: 12, padding: 12, backgroundColor: '#F5F9FF', borderColor: '#D6E4FA' }]}>
      <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: '#EAF2FF', alignItems: 'center', justifyContent: 'center' }}><Icon name="school" size={22} color="#0B6BD6" /></View>
      <View style={{ flex: 1, marginHorizontal: 10 }}>
        <Txt k="titleSmall" bold>New to group trips?</Txt>
        <Txt k="labelSmall" color={Brand.InkSoft}>7 quick steps: invite, plan the route, the map, chat and costs.</Txt>
      </View>
      <Press onPress={() => { setShow(false); Nav.navigate('groupguide'); }} style={{ borderRadius: 50, backgroundColor: '#0B6BD6', paddingHorizontal: 12, paddingVertical: 8 }}><Txt k="labelMedium" bold color="#fff">Show me</Txt></Press>
      <Pressable onPress={() => { setShow(false); markGuideSeen(); }} hitSlop={8} accessibilityLabel="Close" style={{ marginLeft: 6 }}><Icon name="close" size={18} color={Brand.Muted} /></Pressable>
    </View>
  );
}
