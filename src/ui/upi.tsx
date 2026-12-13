/*
 * Pay by UPI from this phone: the UPI apps that are really installed (Google Pay, PhonePe, Paytm, BHIM, bank apps…)
 * with their own icons — one tap opens that app with the UPI ID, name and amount filled in. "Other UPI app" opens
 * Android's "Pay with" chooser. On an older app build (no native helper) it falls back to each app's own link.
 * The money goes from the UPI app straight to the person — TripArro never holds it.
 */
import React, { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { Brand } from '../theme';
import { Icon, Txt, st } from './kit';

type UpiApp = { package: string; name: string; icon: string };
const Native = requireOptionalNativeModule<{ upiApps?(link: string): Promise<UpiApp[]>; openUpi?(link: string, pkg: string): boolean }>('FirebaseInit');

/** The best-known UPI apps first, in the order most people in India use them. */
const KNOWN: { pkg: string; name: string; scheme: string; color: string }[] = [
  { pkg: 'com.google.android.apps.nbu.paisa.user', name: 'Google Pay', scheme: 'tez://upi/pay', color: '#1A73E8' },
  { pkg: 'com.phonepe.app', name: 'PhonePe', scheme: 'phonepe://pay', color: '#AB7BE0' },
  { pkg: 'net.one97.paytm', name: 'Paytm', scheme: 'paytmmp://pay', color: '#00BAF2' },
  { pkg: 'in.org.npci.upiapp', name: 'BHIM', scheme: 'upi://pay', color: '#F47920' },
  { pkg: 'in.amazon.mShop.android.shopping', name: 'Amazon Pay', scheme: 'upi://pay', color: '#FF9900' },
  { pkg: 'com.dreamplug.androidapp', name: 'CRED', scheme: 'upi://pay', color: '#EDEDED' },
];
const rank = (pkg: string) => { const i = KNOWN.findIndex((k) => k.pkg === pkg); return i < 0 ? 99 : i; };
const query = (link: string) => link.slice(link.indexOf('?'));

export function UpiAppPicker({ link, onOpened, onFail }: { link: string; onOpened?: () => void; onFail: (msg: string) => void }) {
  const [apps, setApps] = useState<UpiApp[] | null>(null);
  const native = Platform.OS === 'android' && !!Native?.upiApps && !!Native?.openUpi;
  useEffect(() => {
    let live = true;
    if (!native || !link) { setApps(null); return; }
    Native!.upiApps!(link).then((a) => { if (live) setApps([...(a || [])].sort((x, y) => rank(x.package) - rank(y.package) || x.name.localeCompare(y.name))); }).catch(() => live && setApps([]));
    return () => { live = false; };
  }, [link, native]);

  const open = async (pkg: string, scheme?: string) => {
    if (native) {
      if (Native!.openUpi!(link, pkg)) { onOpened?.(); return; }
      onFail('That app could not open the payment. Try another app below, or copy the UPI ID.'); return;
    }
    try { await Linking.openURL(scheme ? scheme + query(link) : link); onOpened?.(); }
    catch { onFail(pkg ? 'That app is not on this phone. Try another app, or copy the UPI ID.' : 'No UPI app was found on this phone. Install Google Pay, PhonePe, Paytm or your bank\'s UPI app — or copy the UPI ID.'); }
  };

  const tiles: { key: string; name: string; icon?: string; color?: string; onPress: () => void }[] = native
    ? (apps || []).map((a) => ({ key: a.package, name: a.name, icon: a.icon, color: KNOWN.find((k) => k.pkg === a.package)?.color, onPress: () => open(a.package) }))
    : KNOWN.slice(0, 3).map((k) => ({ key: k.pkg, name: k.name, color: k.color, onPress: () => open(k.pkg, k.scheme) }));

  return (
    <View>
      <Txt k="labelLarge" bold style={{ marginBottom: 8 }}>Pay with</Txt>
      {native && apps && !apps.length ? (
        <Txt k="bodySmall" color={Brand.InkSoft}>No UPI app was found on this phone. Install Google Pay, PhonePe, Paytm or your bank's UPI app — or copy the UPI ID below.</Txt>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {tiles.map((t) => (
          <Pressable key={t.key} onPress={t.onPress} accessibilityRole="button" accessibilityLabel={'Pay with ' + t.name}
            style={({ pressed }) => [{ width: 86, alignItems: 'center', borderRadius: 18, borderWidth: 1, borderColor: pressed ? '#295E5D' : '#22395C', backgroundColor: pressed ? '#122C39' : '#0F2038', paddingVertical: 10, paddingHorizontal: 4, transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
            {t.icon ? <Image source={{ uri: 'data:image/png;base64,' + t.icon }} style={{ width: 40, height: 40, borderRadius: 10 }} contentFit="contain" />
              : <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.color || Brand.Blue, alignItems: 'center', justifyContent: 'center' }}><Txt k="titleSmall" bold color="#fff">{t.name.slice(0, 1)}</Txt></View>}
            <Txt k="labelSmall" center numberOfLines={2} style={{ marginTop: 6 }}>{t.name}</Txt>
          </Pressable>
        ))}
        <Pressable onPress={() => open('')} accessibilityRole="button" accessibilityLabel="Pay with another UPI app"
          style={({ pressed }) => [{ width: 86, alignItems: 'center', borderRadius: 18, borderWidth: 1, borderColor: 'rgba(148,163,184,0.16)', backgroundColor: pressed ? '#1C2434' : '#0F2038', paddingVertical: 10, paddingHorizontal: 4, transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#2C2C31', alignItems: 'center', justifyContent: 'center' }}><Icon name="apps" size={22} color={Brand.InkSoft} /></View>
          <Txt k="labelSmall" center numberOfLines={2} style={{ marginTop: 6 }}>{native ? 'Choose app' : 'Other UPI app'}</Txt>
        </Pressable>
      </View>
      <View style={[st.row, { marginTop: 8 }]}>
        <Icon name="info-outline" size={14} color={Brand.Muted} />
        <Txt k="labelSmall" color={Brand.Muted} style={{ marginLeft: 4, flex: 1 }}>If an app says the payment can't be done, try another app or pay to the copied UPI ID.</Txt>
      </View>
    </View>
  );
}
