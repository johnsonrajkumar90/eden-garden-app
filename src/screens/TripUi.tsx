/*
 * Shared pieces of the trip screens (Plan, Places, Map and the sheets): the coloured header card, its round buttons,
 * the day heading, and the colours of each kind of thing on the plan.
 */
import React, { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Brand } from '../theme';
import { Icon, Txt, st } from '../ui/kit';

/** Each kind on the plan: emoji, short name, colour and soft background. */
export const KIND_LOOK: Record<string, [string, string, string, string]> = {
  booking: ['🏡', 'Stay', '#12A150', '#174355'], ticket: ['🎫', 'Ticket', '#7B4DFF', '#19265F'], plan: ['🧭', 'Trip plan', '#1A8BD6', '#0F2641'],
  place: ['📍', 'Place', '#E2453C', '#2E2A47'], todo: ['✅', 'To-do', '#E58A00', '#2D3A47'], note: ['📝', 'Note', '#D63C7B', '#2E2550'],
};

/** The coloured card at the top of the Plan, Places and Map tabs: an emoji badge, the title, one line of summary, its buttons. */
export function TabHero({ colors, emoji, title, sub, actions, children }: { colors: [string, string, string]; emoji: string; title: string; sub: string; actions?: ReactNode; children?: ReactNode }) {
  return (
    <LinearGradient colors={['#1E406E', '#173561']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 20, padding: 16, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(180,198,222,0.26)' }}>
      <View pointerEvents="none" style={{ position: 'absolute', right: -50, top: -60, width: 170, height: 170, borderRadius: 85, backgroundColor: colors[1], opacity: 0.18 }} />
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, backgroundColor: colors[1] }} />
      <View style={st.row}>
        <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: '#26467A', alignItems: 'center', justifyContent: 'center' }}><Txt style={{ fontSize: 24, lineHeight: 30 }}>{emoji}</Txt></View>
        <View style={{ flex: 1, marginLeft: 12, marginRight: 6 }}>
          <Txt k="titleLarge" color="#fff">{title}</Txt>
          <Txt k="bodySmall" color={Brand.Sun} numberOfLines={2}>{sub}</Txt>
        </View>
        {actions}
      </View>
      {children}
    </LinearGradient>
  );
}

/** A round white button on a TabHero. */
export function HeroButton({ icon, label, color, onPress }: { icon: string; label: string; color: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={4}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, marginLeft: 8, backgroundColor: '#173561', alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.92 : 1 }],
        shadowColor: '#000', shadowOpacity: 0.16, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 3 })}>
      <Icon name={icon} size={23} color={color} />
    </Pressable>
  );
}

/** A day heading in the Plan and Map lists: "Day 2" pill (counted from the trip's first day), the weekday and date, how many things. */
export function DayHeader({ day, n, start, count, anyText = 'No day set', color = Brand.Blue }: { day: string | null; n: number | null; start?: string | null; count: string; anyText?: string; color?: string }) {
  const t = day ? new Date(day + 'T00:00:00') : null;
  const ok = t && !isNaN(t.getTime());
  const s0 = start ? new Date(start + 'T00:00:00') : null;
  if (ok && s0 && !isNaN(s0.getTime()) && t! >= s0) n = Math.round((t!.getTime() - s0.getTime()) / 86400000) + 1;
  return (
    <View style={[st.row, { marginTop: 6, marginBottom: 10 }]}>
      <View style={{ borderRadius: 50, backgroundColor: ok ? color : Brand.InkSoft, paddingHorizontal: 12, paddingVertical: 5 }}>
        <Txt k="labelMedium" bold color="#fff">{ok && n ? `Day ${n}` : 'Any day'}</Txt>
      </View>
      <Txt k="titleSmall" style={{ marginLeft: 10, flex: 1 }} numberOfLines={1}>{ok ? t!.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' }) : anyText}</Txt>
      <Txt k="labelMedium" color={Brand.Muted}>{count}</Txt>
    </View>
  );
}

