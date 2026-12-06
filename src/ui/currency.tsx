// Currency for prices: the sheet to choose one, and the small chip on the home screen that opens it.
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Api } from '../core/api';
import { fxCanCharge, fxCelebrateNext, fxCurrency, fxList } from '../core/fx';
import { Brand } from '../theme';
import { Txt, st } from './kit';
import { Sheet } from './sheets';

/** Currency for prices: saved on the account (and the device's cookie); the app restarts its screens in it. */
export function CurrencySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const pick = async (code: string) => {
    if (code === fxCurrency()) { onClose(); return; }
    setBusy(code); setErr('');
    try { await Api.post('fx', { currency: code }); fxCelebrateNext(); onClose(); await Api.refreshSession(); }
    catch (e: any) { setErr(e?.message || 'Could not change the currency — try again.'); }
    setBusy(null);
  };
  return (
    <Sheet open={open} onClose={onClose} title="Show prices in">
      <Txt k="bodySmall" color={Brand.Muted} style={{ marginBottom: 8 }}>Prices are kept in Indian rupees and converted at today's rate.</Txt>
      {fxList().map((c) => {
        const on = c.code === fxCurrency();
        return (
          <Pressable key={c.code} onPress={() => pick(c.code)} disabled={!!busy} accessibilityRole="button" accessibilityState={{ selected: on }}
            style={[st.row, { padding: 13, marginVertical: 3, borderRadius: 14, borderWidth: 1, borderColor: on ? '#D7192A' : Brand.Line, backgroundColor: on ? '#FFF1F0' : '#fff' }]}>
            <View style={{ marginRight: 12 }}><CurrencyFlag code={c.code} size={32} /></View>
            <View style={{ flex: 1 }}>
              <Txt k="titleSmall">{c.code} <Txt k="bodyMedium" color={Brand.Muted}>{c.name}</Txt></Txt>
              {c.code !== 'INR' ? <Txt k="labelSmall" color={Brand.Muted}>{fxCanCharge(c.code) ? 'You can pay in it' : 'You pay in INR (₹)'}</Txt> : null}
            </View>
            <Txt k="titleMedium" bold>{busy === c.code ? '…' : c.symbol.trim()}</Txt>
          </Pressable>
        );
      })}
      {err ? <Txt k="bodySmall" color={Brand.Danger} style={{ marginTop: 6 }}>{err}</Txt> : null}
    </Sheet>
  );
}

/**
 * The flag of a currency as a round badge: the flat flag picture (always the same source, whatever the site sends)
 * cut into a circle, with a white ring, a soft shadow, a glossy shine on top and a light shade at the bottom.
 */
export function CurrencyFlag({ code, size = 22 }: { code?: string; size?: number }) {
  const c = fxList().find((x) => x.code === (code || fxCurrency()));
  if (!c?.flag) return null;
  const flat = c.flag.replace(/^\//, '').replace('/3d/', '/');   // the plain rectangle flag
  const ring = Math.max(1.5, size * 0.07);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#fff', padding: ring,
      shadowColor: '#3A0A10', shadowOpacity: 0.35, shadowRadius: size * 0.12, shadowOffset: { width: 0, height: size * 0.06 }, elevation: 4 }}>
      <View style={{ flex: 1, borderRadius: size / 2, overflow: 'hidden', backgroundColor: '#eee' }}>
        <Image source={{ uri: Api.url(flat) }} style={{ position: 'absolute', top: 0, bottom: 0, left: -size * 0.2, right: -size * 0.2 }} contentFit="cover" accessibilityIgnoresInvertColors />
        <LinearGradient pointerEvents="none" colors={['rgba(255,255,255,0.65)', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']} locations={[0, 0.45, 0.55]}
          style={{ position: 'absolute', left: '8%', right: '8%', top: '2%', height: '52%', borderRadius: size }} />
        <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.22)']} start={{ x: 0.3, y: 0.4 }} end={{ x: 0.8, y: 1 }}
          style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
      </View>
    </View>
  );
}

/** The flag of the currency prices are shown in, on the home screen's top bar: tap it to choose another currency. */
export function CurrencyButton() {
  const [open, setOpen] = useState(false);
  const c = fxList().find((x) => x.code === fxCurrency());
  if (fxList().length < 2 || !c) return null;
  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`Currency: ${c.name}. Change currency`} hitSlop={6}
        style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginRight: 4 }}>
        <CurrencyFlag size={36} />
      </Pressable>
      <CurrencySheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
