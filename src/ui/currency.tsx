// Currency for prices: the sheet to choose one, and the small chip on the home screen that opens it.
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { Api } from '../core/api';
import { fxCanCharge, fxCurrency, fxList } from '../core/fx';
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
    try { await Api.post('fx', { currency: code }); await Api.refreshSession(); onClose(); }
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
            {c.flag ? <Image source={{ uri: Api.url(c.flag.replace(/^\//, '')) }} style={{ width: 28, height: 21, borderRadius: 3, marginRight: 12 }} contentFit="cover" accessibilityIgnoresInvertColors /> : null}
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

/** The flag of a currency (small, for list rows). */
export function CurrencyFlag({ code, size = 22 }: { code?: string; size?: number }) {
  const c = fxList().find((x) => x.code === (code || fxCurrency()));
  if (!c?.flag) return null;
  return <Image source={{ uri: Api.url(c.flag.replace(/^\//, '')) }} style={{ width: size, height: size * 0.75, borderRadius: 3 }} contentFit="cover" />;
}

/** The flag of the currency prices are shown in, on the home screen's top bar: tap it to choose another currency. */
export function CurrencyButton() {
  const [open, setOpen] = useState(false);
  const c = fxList().find((x) => x.code === fxCurrency());
  if (fxList().length < 2 || !c) return null;
  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`Currency: ${c.name}. Change currency`} hitSlop={6}
        style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', marginRight: 6,
          shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2 }}>
        <CurrencyFlag size={24} />
      </Pressable>
      <CurrencySheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
