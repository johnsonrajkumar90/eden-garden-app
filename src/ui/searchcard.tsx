// Home search card: a white "ticket" with the kind of stay as tabs on top, then where / when / who as rows of one
// card, and the red search button. Matches the listing cards (white card, soft coral edges, a light gliding on top).
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleProp, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Brand } from '../theme';
import { Icon, Txt, addDays, shortDate, st } from './kit';
import { DateRangeSheet } from './inputs';
import { useReduceMotion } from './liquid';

const EDGE = '#32292C';
const SOFT = '#211F2F';

/** The card itself. */
export function SearchTicket({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const still = useReduceMotion();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) return;
    const l = Animated.loop(Animated.sequence([
      Animated.delay(1800),
      Animated.timing(v, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
      Animated.delay(5200),
    ]));
    l.start(); return () => l.stop();
  }, [still]);
  return (
    <View style={[{ borderRadius: 30, backgroundColor: '#0F2038', borderWidth: 1, borderColor: EDGE, padding: 10,
      shadowColor: '#7A1E24', shadowOpacity: 0.16, shadowRadius: 22, shadowOffset: { width: 0, height: 12 }, elevation: 8 }, style]}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 90, borderTopLeftRadius: 30, borderTopRightRadius: 30, overflow: 'hidden' }}>
        <LinearGradient colors={['#211F2F', '#0F2038']} style={{ flex: 1 }} />
        {!still ? (
          <Animated.View style={{ position: 'absolute', top: -30, bottom: -30, width: 80, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-140, 520] }) }, { rotate: '18deg' }] }}>
            <LinearGradient colors={['rgba(15,32,56,0)', 'rgba(15,32,56,0.9)', 'rgba(15,32,56,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} />
          </Animated.View>
        ) : null}
      </View>
      {children}
    </View>
  );
}

/** What kind of stay: tabs in a soft track, the chosen one a red pill. */
export function KindTabs({ items, value, onChange }: { items: [string, string, string][]; value: string; onChange: (k: string) => void }) {
  return (
    <View style={{ flexDirection: 'row', borderRadius: 50, backgroundColor: SOFT, padding: 4, gap: 2 }}>
      {items.map(([k, label, icon]) => {
        const on = value === k;
        return (
          <Pressable key={k} onPress={() => onChange(k)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label} style={{ flex: 1, borderRadius: 50, overflow: 'hidden' }}>
            {on ? <LinearGradient colors={['#E12435', '#E12435']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} /> : null}
            <View style={[st.row, { justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 4 }]}>
              <Icon name={icon} size={15} color={on ? '#fff' : Brand.Blue} />
              <Txt k="labelMedium" bold color={on ? '#fff' : Brand.Ink} numberOfLines={1} style={{ marginLeft: 4 }}>{label}</Txt>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The rows of where / when / who share one bordered block, split by thin lines. */
export function TicketRows({ children }: { children: React.ReactNode }) {
  const kids = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={{ marginTop: 10, borderRadius: 22, borderWidth: 1, borderColor: EDGE, backgroundColor: '#0F2038', overflow: 'hidden' }}>
      {kids.map((c, i) => <View key={i} style={i ? { borderTopWidth: 1, borderTopColor: EDGE, borderStyle: 'dashed' } : undefined}>{c}</View>)}
    </View>
  );
}

const Bubble = ({ icon }: { icon: string }) => (
  <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: SOFT, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={19} color={Brand.Blue} /></View>
);

/** One row: icon, small label, then the control. */
export function TicketRow({ icon, label, children }: { icon: string; label: string; children: React.ReactNode }) {
  return (
    <View style={[st.row, { paddingHorizontal: 12, paddingVertical: 9 }]}>
      <Bubble icon={icon} />
      <View style={{ flex: 1, marginLeft: 10 }}>
        <Txt k="labelSmall" color={Brand.Muted}>{label}</Txt>
        {children}
      </View>
    </View>
  );
}

/** Check-in | check-out, side by side; opens the usual calendar sheet. */
export function TicketDates({ checkIn, checkOut, onChange }: { checkIn: string; checkOut: string; onChange: (a: string, b: string) => void }) {
  const [open, setOpen] = useState(false);
  const [a, setA] = useState(checkIn); const [b, setB] = useState(checkOut);
  const nights = checkIn && checkOut && checkOut > checkIn ? Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 86400000) : 0;
  const cell = (icon: string, title: string, value: string, set: boolean) => (
    <View style={[st.row, { flex: 1, paddingHorizontal: 12, paddingVertical: 9 }]}>
      <Bubble icon={icon} />
      <View style={{ marginLeft: 9, flex: 1 }}>
        <Txt k="labelSmall" color={Brand.Muted}>{title}</Txt>
        <Txt k="titleSmall" color={set ? Brand.Ink : '#A59C97'} numberOfLines={1}>{value}</Txt>
      </View>
    </View>
  );
  return (
    <>
      <Pressable onPress={() => { setA(checkIn); setB(checkOut); setOpen(true); }} accessibilityRole="button" accessibilityLabel="Choose dates"
        style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', backgroundColor: pressed ? '#21202F' : '#0F2038' }]}>
        {cell('login', 'Check-in', checkIn ? shortDate(checkIn) : 'Add date', !!checkIn)}
        <View style={{ alignItems: 'center' }}>
          <View style={{ width: 1, height: 14, backgroundColor: EDGE }} />
          {nights ? <View style={{ borderRadius: 50, backgroundColor: Brand.Sun, paddingHorizontal: 6, paddingVertical: 1 }}><Txt k="labelSmall" bold color="#F1DEB1" style={{ fontSize: 10 }}>{nights}n</Txt></View>
            : <Icon name="arrow-forward" size={14} color={Brand.Muted} />}
          <View style={{ width: 1, height: 14, backgroundColor: EDGE }} />
        </View>
        {cell('logout', 'Check-out', checkOut ? shortDate(checkOut) : 'Add date', !!checkOut)}
      </Pressable>
      <DateRangeSheet open={open} start={a} end={b} title="Check-in and check-out" onClose={() => setOpen(false)}
        onPick={(x, y) => { setA(x); setB(y); }} onDone={() => { if (a) onChange(a, b && b > a ? b : addDays(a, 1)); setOpen(false); }} />
    </>
  );
}

/** Guests − n +. */
export function TicketGuests({ value, onChange, min = 1, max = 30 }: { value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  const btn = (icon: string, on: boolean, f: () => void, a: string) => (
    <Pressable onPress={f} disabled={!on} accessibilityLabel={a} hitSlop={6}
      style={({ pressed }) => ({ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: on ? '#22395C' : EDGE, backgroundColor: pressed ? SOFT : '#0F2038' })}>
      <Icon name={icon} size={18} color={on ? Brand.Blue : '#CFC6C1'} />
    </Pressable>
  );
  return (
    <View style={[st.row, { paddingHorizontal: 12, paddingVertical: 9 }]}>
      <Bubble icon="group" />
      <View style={{ flex: 1, marginLeft: 10 }}>
        <Txt k="labelSmall" color={Brand.Muted}>Guests</Txt>
        <Txt k="titleSmall">{value} {value === 1 ? 'guest' : 'guests'}</Txt>
      </View>
      {btn('remove', value > min, () => onChange(value - 1), 'Fewer guests')}
      <Txt k="titleMedium" center style={{ width: 34 }}>{value}</Txt>
      {btn('add', value < max, () => onChange(value + 1), 'More guests')}
    </View>
  );
}
