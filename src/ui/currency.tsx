// Currency for prices: the sheet to choose one, and the small chip on the home screen that opens it.
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Api } from '../core/api';
import { fxCanCharge, fxCurrency, fxList } from '../core/fx';
import { Brand } from '../theme';
import { Icon, Txt, st } from './kit';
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


/** "£ GBP ▾" on the home screen's top bar: the currency prices are shown in; tap to change. */
export function CurrencyChip() {
  const [open, setOpen] = useState(false);
  const c = fxList().find((x) => x.code === fxCurrency());
  if (fxList().length < 2) return null;
  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`Currency: ${c?.name || 'Indian rupee'}. Change`}
        style={[st.row, { borderRadius: 50, backgroundColor: 'rgba(255,255,255,0.2)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.45)', paddingLeft: 10, paddingRight: 4, height: 34, marginRight: 6 }]}>
        <Txt k="labelLarge" bold color="#fff">{(c?.symbol || '₹').trim()} {c?.code || 'INR'}</Txt>
        <Icon name="arrow-drop-down" size={20} color="#fff" />
      </Pressable>
      <CurrencySheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
