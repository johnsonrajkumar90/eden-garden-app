// Bottom sheets and dialogs, plus small phone helpers (maps, clipboard, dial, long text).
import React, { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, Linking, Modal, PanResponder, PanResponderGestureState, Platform, Pressable, ScrollView, StyleProp, View, ViewStyle } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Brand } from '../theme';
import { LinkButton, OffBar, Txt, st } from './kit';

/**
 * A sheet that slides up from the bottom (white, rounded top), scrolls when long. Swipe it down to close: from the
 * handle at any time, or anywhere on it when its content is scrolled to the top. Tapping outside closes it too.
 */
export function Sheet({ open, onClose, title, children, scroll = true, style }: { open: boolean; onClose: () => void; title?: string; children: ReactNode; scroll?: boolean; style?: StyleProp<ViewStyle> }) {
  const insets = useSafeAreaInsets();
  const y = useRef(new Animated.Value(0)).current;
  const top = useRef(true);          // the content is scrolled to the top
  const h = useRef(600);             // the sheet's height, to slide it all the way out
  const closeRef = useRef(onClose); closeRef.current = onClose;
  // the backdrop fades in while the sheet itself springs up from below (240 ms feel, no jump)
  useEffect(() => {
    if (!open) return;
    top.current = true; y.setValue(Math.max(h.current, 500));
    Animated.spring(y, { toValue: 0, useNativeDriver: true, damping: 26, stiffness: 260, mass: 0.9 }).start();
  }, [open]);
  const pan = useMemo(() => {
    const wants = (_: any, g: PanResponderGestureState) => g.dy > 8 && Math.abs(g.dy) > Math.abs(g.dx) * 1.4 && top.current;
    return PanResponder.create({
      onMoveShouldSetPanResponder: wants,
      onMoveShouldSetPanResponderCapture: wants,
      onPanResponderMove: (_, g) => y.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > Math.min(140, h.current * 0.25) || g.vy > 1.1) {
          Animated.timing(y, { toValue: h.current + 40, duration: 180, useNativeDriver: true }).start(() => closeRef.current());
        } else Animated.spring(y, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
      },
      onPanResponderTerminate: () => Animated.spring(y, { toValue: 0, useNativeDriver: true }).start(),
    });
  }, []);
  // the handle always drags, even when the content below is scrolled down
  const handlePan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 4,
    onPanResponderMove: (_, g) => y.setValue(Math.max(0, g.dy)),
    onPanResponderRelease: (_, g) => {
      if (g.dy > Math.min(120, h.current * 0.2) || g.vy > 1) Animated.timing(y, { toValue: h.current + 40, duration: 180, useNativeDriver: true }).start(() => closeRef.current());
      else Animated.spring(y, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
    },
  }), []);
  const dim = y.interpolate({ inputRange: [0, 400], outputRange: [1, 0.2], extrapolate: 'clamp' });
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent><OffBar>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <Animated.View style={{ flex: 1, opacity: dim }}><BlurView intensity={28} tint="dark" experimentalBlurMethod="dimezisBlurView" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} /><Pressable style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.45)' }} onPress={onClose} accessibilityLabel="Close" /></Animated.View>
        <Animated.View {...pan.panHandlers} onLayout={(e) => { h.current = e.nativeEvent.layout.height; }}
          style={[{ backgroundColor: '#FFFFFF', borderTopLeftRadius: 30, borderTopRightRadius: 30, borderWidth: 1, borderBottomWidth: 0, borderColor: '#E2E8F0', maxHeight: '92%', shadowColor: '#0F172A', shadowOpacity: 0.25, shadowRadius: 24, shadowOffset: { width: 0, height: -6 }, elevation: 24, paddingBottom: insets.bottom + 12, transform: [{ translateY: y }] }, style]}>
          <View {...handlePan.panHandlers} style={{ paddingTop: 10, paddingBottom: 8, alignItems: 'center' }} accessibilityRole="adjustable" accessibilityLabel="Swipe down to close" accessibilityHint="Closes this panel">
            <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: 'rgba(148,163,184,0.45)' }} />
          </View>
          {title ? <Txt k="titleLarge" style={{ paddingHorizontal: 18, paddingBottom: 8 }}>{title}</Txt> : null}
          {scroll ? <ScrollView keyboardShouldPersistTaps="handled" scrollEventThrottle={16} onScroll={(e) => { top.current = e.nativeEvent.contentOffset.y <= 2; }}
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12 }}>{children}</ScrollView> : <View style={{ paddingHorizontal: 16, flexShrink: 1 }}>{children}</View>}
        </Animated.View>
      </KeyboardAvoidingView>
    </OffBar></Modal>
  );
}

/** A centred dialog with a title, text and buttons ("Delete", "Cancel"). */
export function Dialog({ open, onClose, title, text, children, actions }: { open: boolean; onClose: () => void; title?: string; text?: string; children?: ReactNode; actions?: [string, () => void, string?][] }) {
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent><OffBar>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <BlurView intensity={28} tint="dark" experimentalBlurMethod="dimezisBlurView" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.40)', justifyContent: 'center', padding: 24 }} onPress={onClose}>
          <Pressable style={{ backgroundColor: '#FFFFFF', borderRadius: 28, padding: 22, shadowColor: '#0F172A', shadowOpacity: 0.3, shadowRadius: 28, shadowOffset: { width: 0, height: 12 }, elevation: 24 }} onPress={() => {}}>
            {title ? <Txt k="titleLarge" style={{ marginBottom: 8 }}>{title}</Txt> : null}
            {text ? <Txt color={Brand.InkSoft}>{text}</Txt> : null}
            {children}
            {actions ? (
              <View style={[st.row, { justifyContent: 'flex-end', marginTop: 12, flexWrap: 'wrap' }]}>
                {actions.map(([l, f, c], i) => i === actions.length - 1
                  ? <Pressable key={i} onPress={f} accessibilityRole="button" style={{ marginLeft: 6, borderRadius: 50, backgroundColor: c || Brand.Blue, paddingHorizontal: 18, paddingVertical: 11 }}><Txt k="labelLarge" color="#fff">{l}</Txt></Pressable>
                  : <LinkButton key={i} text={l} onPress={f} color={c || Brand.InkSoft} />)}
              </View>
            ) : null}
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </OffBar></Modal>
  );
}

/** Long text shortened to a few lines, with "Read more". */
export function ExpandText({ text, lines = 5 }: { text: string; lines?: number }) {
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Txt k="bodyLarge" color={Brand.InkSoft} numberOfLines={open ? undefined : lines}>
        {/* **bold** written by hosts shows as bold, not with the stars */}
        {text.split(/(\*\*[^*\n]+\*\*)/g).map((part, i) => /^\*\*[^*\n]+\*\*$/.test(part)
          ? <Txt key={i} k="bodyLarge" bold color={Brand.Ink}>{part.slice(2, -2)}</Txt> : part.replace(/^#{1,4}\s+/gm, ''))}
      </Txt>
      {text.length > 220 ? <Txt k="titleSmall" color={Brand.Blue} style={{ marginTop: 6 }} onPress={() => setOpen(!open)}>{open ? 'Show less' : 'Read more'}</Txt> : null}
    </View>
  );
}

/** Directions in the phone's maps app (not a website). */
export function openMaps(lat: number, lng: number, label: string) {
  const q = encodeURIComponent(label);
  const url = Platform.OS === 'ios' ? `maps:0,0?q=${q}&ll=${lat},${lng}` : `geo:${lat},${lng}?q=${lat},${lng}(${q})`;
  Linking.openURL(url).catch(() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`).catch(() => {}));
}
export const copyText = (t: string) => Clipboard.setStringAsync(t).catch(() => {});
export const dial = (phone: string) => Linking.openURL('tel:' + phone.replace(/[^\d+]/g, '')).catch(() => {});
export const whatsapp = (phone: string, msg = '') => Linking.openURL(`https://wa.me/${phone.replace(/\D/g, '')}${msg ? '?text=' + encodeURIComponent(msg) : ''}`).catch(() => {});
