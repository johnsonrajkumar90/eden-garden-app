// Firecrackers: a few bright bursts over the whole screen for about two seconds (after choosing a new currency).
import React, { useEffect, useMemo, useRef } from 'react';
import { AccessibilityInfo, Animated, Dimensions, Easing, StyleSheet, View } from 'react-native';

const COLORS = ['#FFD54A', '#FF5A5F', '#FF9F1C', '#2EC4B6', '#FFFFFF', '#FF6AD5', '#7CFF6B', '#5AB8FF'];
const PARTS = 22;

function Burst({ x, y, delay, color2 }: { x: number; y: number; delay: number; color2: number }) {
  const t = useRef(new Animated.Value(0)).current;
  const flash = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.delay(delay),
      Animated.parallel([
        Animated.timing(t, { toValue: 1, duration: 1300, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.sequence([
          Animated.timing(flash, { toValue: 1, duration: 120, useNativeDriver: true }),
          Animated.timing(flash, { toValue: 0, duration: 380, useNativeDriver: true }),
        ]),
      ]),
    ]).start();
  }, [t, flash, delay]);
  const parts = useMemo(() => Array.from({ length: PARTS }, (_, i) => {
    const a = (i / PARTS) * Math.PI * 2 + (i % 2 ? 0.12 : 0);
    const r = 70 + ((i * 37) % 50);
    return { dx: Math.cos(a) * r, dy: Math.sin(a) * r, c: COLORS[(i + color2) % COLORS.length], s: 5 + (i % 3) };
  }), [color2]);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: x, top: y }}>
      <Animated.View style={{ position: 'absolute', left: -40, top: -40, width: 80, height: 80, borderRadius: 40, backgroundColor: '#FFF6C8',
        opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0, 0.55] }), transform: [{ scale: flash.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1.2] }) }] }} />
      {parts.map((p, i) => (
        <Animated.View key={i} style={{ position: 'absolute', width: p.s, height: p.s, borderRadius: p.s / 2, backgroundColor: p.c,
          shadowColor: p.c, shadowOpacity: 0.9, shadowRadius: 4, elevation: 2,
          opacity: t.interpolate({ inputRange: [0, 0.05, 0.7, 1], outputRange: [0, 1, 0.9, 0] }),
          transform: [
            { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, p.dx] }) },
            { translateY: t.interpolate({ inputRange: [0, 0.75, 1], outputRange: [0, p.dy, p.dy + 26] }) },   // a little gravity at the end
            { scale: t.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.4, 1.2, 0.5] }) },
          ] }} />
      ))}
    </View>
  );
}

/** Shows the bursts once, then calls onDone. Nothing is drawn when the phone asks for reduced motion. */
export function Fireworks({ onDone }: { onDone: () => void }) {
  const { width, height } = Dimensions.get('window');
  const bursts = useMemo(() => [
    { x: width * 0.28, y: height * 0.26, delay: 0, c: 0 }, { x: width * 0.72, y: height * 0.2, delay: 220, c: 3 },
    { x: width * 0.5, y: height * 0.42, delay: 450, c: 5 }, { x: width * 0.2, y: height * 0.55, delay: 680, c: 1 },
    { x: width * 0.8, y: height * 0.5, delay: 860, c: 6 },
  ], [width, height]);
  const [skip, setSkip] = React.useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((r) => { if (r) { setSkip(true); onDone(); } }).catch(() => {});
    const id = setTimeout(onDone, 2400);
    return () => clearTimeout(id);
  }, [onDone]);
  if (skip) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 9999, elevation: 30 }]}>
      {bursts.map((b, i) => <Burst key={i} x={b.x} y={b.y} delay={b.delay} color2={b.c} />)}
    </View>
  );
}
