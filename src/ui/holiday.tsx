/*
 * Holiday themes from the website (Admin → Setup → Holiday themes): around Indian holidays the home screen gets a
 * decorated strip under the top bar, the holiday colours over the bar, a motif, drifting particles and a greeting.
 * The drawings come from the website as small SVGs, so a new theme needs no app update. Still when reduce motion is on.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, View, useWindowDimensions } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { useSession } from '../core/state';
import { J, arr, num, obj, str, text } from '../core/json';
import { useReduceMotion } from './liquid';
import { Txt } from './kit';

/** Pale colours (made for a coloured banner) turned into a soft red / gold so they show on the app's light page. */
const PALE = /#(?:fff|ffffff|fff6d6|fff3bf|ffe29a|fff8e1|fff9db|fff2a8)\b/gi;
export const onLight = (c: string, i = 0) => (c.includes('data-full') ? c : c.replace(PALE, i % 2 ? '#F2B01E' : '#E8837C'));

export function useHoliday(): J | null {
  const s = useSession();
  return (obj(s?.raw, 'holiday') as J | null) || null;
}

/** The holiday colours over the red top bar (keeps the bar readable). */
export function HolidayTint({ h }: { h: J }) {
  const c = arr<string>(h, 'colors').map(String);
  if (c.length < 3) return null;
  return <LinearGradient pointerEvents="none" colors={[c[0] + 'CC', c[1] + '99', c[2] + 'CC'] as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />;
}

/** The decorated strip, repeated across the width; lights twinkle, other strips get a passing shine. */
export function HolidayStrip({ h }: { h: J }) {
  const { width } = useWindowDimensions();
  const still = useReduceMotion();
  const strip = obj(h, 'strip') || {};
  const w = num(strip, 'w') || 40; const ht = num(strip, 'h') || 8; const svg = str(strip, 'svg') || '';
  const n = Math.ceil(width / w) + 1;
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) return;
    const l = Animated.loop(text(h, 'strip_anim') === 'twinkle'
      ? Animated.sequence([Animated.timing(v, { toValue: 1, duration: 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }), Animated.timing(v, { toValue: 0, duration: 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: true })])
      : Animated.sequence([Animated.timing(v, { toValue: 1, duration: 4200, easing: Easing.linear, useNativeDriver: true }), Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true })]));
    l.start(); return () => l.stop();
  }, [still, svg]);
  if (!svg) return null;
  const row = (dx: number) => <View style={{ flexDirection: 'row', position: 'absolute', left: dx, top: 0 }}>{Array.from({ length: n }, (_, i) => <SvgXml key={i} xml={svg} width={w} height={ht} />)}</View>;
  const twinkle = text(h, 'strip_anim') === 'twinkle';
  return (
    <View pointerEvents="none" style={{ height: ht, overflow: 'hidden' }}>
      {row(0)}
      {twinkle ? <Animated.View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0, 0.85] }) }}>{row(-w / 2)}</Animated.View>
        : still ? null : <Animated.View style={{ position: 'absolute', top: 0, bottom: 0, width: 120, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-140, width + 20] }) }] }}>
          <LinearGradient colors={['rgba(15,32,56,0)', 'rgba(15,32,56,0.7)', 'rgba(15,32,56,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} />
        </Animated.View>}
    </View>
  );
}

function Particle({ i, h, height, width }: { i: number; h: J; height: number; width: number }) {
  const v = useRef(new Animated.Value(0)).current;
  const cols = arr<string>(h, 'particles').map(String);
  const effect = text(h, 'effect');
  const size = effect === 'snow' ? 4 + (i % 3) * 2 : effect === 'sparkles' ? 3 + (i % 3) : 6 + (i % 3) * 2;
  const dur = 9000 + (i % 5) * 1600; const start = (i * 1700) % dur;
  useEffect(() => {
    v.setValue(start / dur);
    const first = Animated.timing(v, { toValue: 1, duration: dur - start, easing: Easing.linear, useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }), Animated.timing(v, { toValue: 1, duration: dur, easing: Easing.linear, useNativeDriver: true })]));
    Animated.sequence([first, loop]).start();
    return () => v.stopAnimation();
  }, []);
  const drift = (i % 2 ? 1 : -1) * (12 + (i % 4) * 6);
  const c = onLight(cols[i % Math.max(1, cols.length)] || '#0F2038', i);
  return (
    <Animated.View style={{ position: 'absolute', left: ((i * 61) % 100) / 100 * width, top: -16, width: size, height: effect === 'confetti' ? size / 2.2 : size,
      backgroundColor: c, opacity: effect === 'colours' ? 0.6 : 0.9,
      borderRadius: effect === 'confetti' ? 2 : effect === 'petals' ? size : size / 2, borderTopRightRadius: effect === 'petals' ? 0 : undefined, borderBottomLeftRadius: effect === 'petals' ? 0 : undefined,
      shadowColor: c, shadowOpacity: effect === 'sparkles' ? 0.9 : 0, shadowRadius: 4,
      transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, height + 30] }) }, { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, drift] }) }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '300deg'] }) }] }} />
  );
}

/** Over the greeting area: the motif (floating / turning / twinkling) and particles drifting down. */
export function HolidayLayer({ h, height }: { h: J; height: number }) {
  const { width } = useWindowDimensions();
  const still = useReduceMotion();
  const v = useRef(new Animated.Value(0)).current;
  const anim = text(h, 'motif_anim');
  useEffect(() => {
    if (still) return;
    const l = anim === 'spin' ? Animated.loop(Animated.timing(v, { toValue: 1, duration: 40000, easing: Easing.linear, useNativeDriver: true }))
      : Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 1, duration: anim === 'twinkle' ? 1500 : 3000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }), Animated.timing(v, { toValue: 0, duration: anim === 'twinkle' ? 1500 : 3000, easing: Easing.inOut(Easing.sin), useNativeDriver: true })]));
    l.start(); return () => l.stop();
  }, [still, anim]);
  const tf = anim === 'spin' ? [{ rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }]
    : anim === 'twinkle' ? [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.92] }) }]
    : [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -10] }) }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '4deg'] }) }];
  const op = anim === 'twinkle' ? v.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0.45] }) : 0.85;
  const motif = onLight(str(h, 'motif') || ''); const motif2 = str(h, 'motif2') ? onLight(str(h, 'motif2')!) : '';
  const bits = useMemo(() => Array.from({ length: still || text(h, 'effect') === 'none' ? 0 : 12 }, (_, i) => i), [still, text(h, 'key')]);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height, overflow: 'hidden' }}>
      {motif ? <Animated.View style={{ position: 'absolute', right: -18, top: 2, opacity: op, transform: tf }}><SvgXml xml={motif} width={112} height={112} /></Animated.View> : null}
      {motif2 ? <Animated.View style={{ position: 'absolute', right: 4, top: 112, opacity: op, transform: anim === 'spin' ? [] : tf }}><SvgXml xml={motif2} width={78} height={78} /></Animated.View> : null}
      {bits.map((i) => <Particle key={i} i={i} h={h} height={height} width={width} />)}
    </View>
  );
}

/** The greeting pill. */
export function HolidayGreeting({ h }: { h: J }) {
  return (
    <View style={{ alignSelf: 'flex-start', marginBottom: 8, borderRadius: 50, backgroundColor: '#211F2F', borderWidth: 1, borderColor: 'rgba(148,163,184,0.16)', paddingHorizontal: 12, paddingVertical: 5 }}>
      <Txt k="labelMedium" bold color="#F06B7F">{text(h, 'greeting')}</Txt>
    </View>
  );
}
