// The guest's TripArro wallet (balance, how rewards are earned, refer & earn, history) and notification settings.
import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, ScrollView, Switch, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { LiquidLayer } from '../ui/liquid';
import { Api, errorText } from '../core/api';
import { useLoader } from '../core/state';
import { J, bool, num, obj, objs, str, text } from '../core/json';
import * as Notifier from '../core/notifier';
import { pushProblem, registerPush } from '../core/push';
import { Brand } from '../theme';
import { LightCard, BackBar, ErrorBox, Gap, Icon, Loading, Notice, PrimaryButton, Txt, money, shareLink, st, LIST_PERF } from '../ui/kit';
import { Nav } from '../nav';
import { DOCK_SPACE } from '../ui/dock';

export function WalletScreen() {
  const l = useLoader(() => Api.get('wallet'));
  const w = l.data;
  const r = obj(w, 'rules') || {};
  return (
    <View style={{ flex: 1 }}>
      <BackBar title="My wallet" onBack={Nav.back} />
      {!w && l.loading ? <Loading /> : !w ? <ErrorBox message={l.error || 'Could not load your wallet.'} onRetry={l.reload} /> : (
        <FlatList {...LIST_PERF} data={objs(w, 'items')} keyExtractor={(_, i) => String(i)} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: DOCK_SPACE }}
          ListHeaderComponent={<View style={{ gap: 12, marginBottom: 12 }}>
            <LightCard colors={['#E5EEFF', '#F1F5F9', '#FFFFFF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 24, padding: 20 , overflow: 'hidden' }}>
              <LiquidLayer waves={[{ color: 'rgba(255,255,255,0.11)', h: 0.45, amp: 8, ms: 10000, reverse: true, bob: 3 }, { color: 'rgba(255,199,44,0.12)', h: 0.3, amp: 8, ms: 7000 }, { color: 'rgba(255,255,255,0.08)', h: 0.18, amp: 5, ms: 5000, reverse: true }]} bubbles={4} />
              <View style={st.row}><Icon name="account-balance-wallet" color="#fff" /><Txt bold color="#991700">  TripArro wallet</Txt></View>
              <Txt k="displaySmall" bold color="#fff">{money(num(w, 'balance'))}</Txt>
              <Txt color="#991700">Rewards earned so far: {money(num(w, 'rewards_earned'))}</Txt>
            </LightCard>
            <ReferCard />
            {bool(w, 'on') ? (
              <View style={{ borderRadius: 18, backgroundColor: '#FFFFFF', padding: 16 }}>
                <Txt bold>How you earn</Txt>
                {(num(r, 'signup') || 0) > 0 ? <Txt>🎁 {money(num(r, 'signup'))} when you sign up (after confirming your email)</Txt> : null}
                {(num(r, 'refer') || 0) > 0 ? <Txt>🤝 {money(num(r, 'refer'))} for every friend you invite who completes a stay</Txt> : null}
                {(num(r, 'first_booking') || 0) > 0 ? <Txt>🏡 {money(num(r, 'first_booking'))} after {text(r, 'booking_mode') === 'first' ? 'your first stay' : 'every stay'} — added once you have checked out</Txt> : null}
                <Gap h={6} />
                <Txt k="bodySmall" color={Brand.Muted}>{text(r, 'text')}</Txt>
              </View>
            ) : <Notice text="Wallet rewards are paused right now. Your balance is kept." />}
            <Txt bold>History</Txt>
          </View>}
          ListEmptyComponent={<Txt color={Brand.Muted}>Nothing yet.</Txt>}
          renderItem={({ item: i }) => {
            const amt = num(i, 'amount') || 0;
            return (
              <View style={[st.row, { borderRadius: 16, backgroundColor: '#FFFFFF', padding: 14 }]}>
                <View style={{ flex: 1 }}>
                  <Txt bold>{text(i, 'label')}</Txt>
                  <Txt k="bodySmall" color={Brand.Muted}>{[str(i, 'note'), text(i, 'date').slice(0, 16).replace('T', ' ')].filter(Boolean).join(' · ')}</Txt>
                </View>
                <Txt bold color={amt >= 0 ? Brand.TealDark : Brand.Danger}>{(amt >= 0 ? '+' : '−') + money(Math.abs(amt))}</Txt>
              </View>
            );
          }} />
      )}
    </View>
  );
}

/** Refer & earn in the app: the guest's invite link, a share button, how it works and how many friends joined. */
function ReferCard() {
  const l = useLoader(() => Api.get('refer'));
  const r = l.data;
  if (!r || !bool(r, 'on') || !str(r, 'link')) return null;
  const friendTotal = (num(r, 'signup_reward') || 0) + (num(r, 'friend_gets') || 0);
  return (
    <View style={{ borderRadius: 20, backgroundColor: Brand.SunSoft, padding: 16 }}>
      <Txt k="titleMedium" bold color="#8A4B00">🎁 Refer & earn {money(num(r, 'you_get'))}</Txt>
      <Txt color="#5C3A00">Invite friends with your link. They start with {money(friendTotal)} in their wallet, and you get {money(num(r, 'you_get'))} when they complete their first stay.</Txt>
      <Gap h={8} />
      <Txt bold>Your code: <Txt mono color="#C8102E">{text(r, 'code')}</Txt></Txt>
      <Gap h={8} />
      <PrimaryButton text="Share my invite link" onPress={() => shareLink(text(r, 'share_text'), text(r, 'link'))} />
      <Gap h={8} />
      <Txt k="bodySmall" color={Brand.InkSoft}>1. Share your link  ·  2. Your friend signs up and confirms their email  ·  3. After their first stay (check-out) you get the bonus  ·  Wallet pays up to {Math.round(num(r, 'wallet_max_percent') || 50)}% of a homestay booking</Txt>
      <Gap h={6} />
      <Txt k="labelLarge">{r.invited || 0} invited · {r.stayed || 0} stayed · {money(num(r, 'earned'))} earned</Txt>
    </View>
  );
}

/** Which notifications reach the phone: guests arriving today / tomorrow, messages, bookings… (saved on the website). */
export function NotifyPrefsScreen() {
  const l = useLoader(async () => objs(await Api.get('notify-prefs'), 'topics'));
  const [topics, setTopics] = useState<J[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [allowed, setAllowed] = useState(true);
  const [snd, setSnd] = useState(true);
  const [push, setPush] = useState<[boolean, string | null] | null>(null);   // closed-app notifications (Firebase) on this phone
  const checkPush = async () => { setPush(null); const ok = await registerPush(); setPush([ok, ok ? null : await pushProblem()]); };
  // TripArro Co host alerts (co-hosts, PG owners on a plan, staff, residents): Co host skips this person when switched off
  const [co, setCo] = useState<boolean | null>(null);
  useEffect(() => { Notifier.canPost().then(setAllowed); Notifier.soundOn().then(setSnd); checkPush(); Api.get('push/cohost').then((r) => setCo(bool(r, 'on'))).catch(() => setCo(null)); }, []);
  const list = topics || l.data;
  return (
    <View style={{ flex: 1 }}>
      <BackBar title="Notification settings" onBack={Nav.back} />
      {!list && l.loading ? <Loading /> : !list ? <ErrorBox message={l.error || 'Could not load your settings.'} onRetry={l.reload} /> : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: DOCK_SPACE }}>
          {!allowed ? <Notice tone="warn" text="Notifications are switched off for TripArro on this phone — allow them in the phone's settings to get these." /> : null}
          <View style={{ borderRadius: 18, backgroundColor: '#FFFFFF', paddingHorizontal: 16, paddingVertical: 12 }}>
            <Txt semi>Notifications when the app is closed</Txt>
            <Txt k="labelSmall" color={!push ? Brand.Muted : push[0] ? Brand.TealDark : Brand.Warn}>{!push ? 'Checking…' : push[0] ? '✓ This phone is registered — notifications arrive even when TripArro is closed.' : (push[1] || 'Not working on this phone yet.')}</Txt>
            {push && !push[0] ? <Pressable onPress={checkPush} style={{ marginTop: 6 }}><Txt k="labelLarge" color={Brand.Blue}>Try again</Txt></Pressable> : null}
          </View>
          <Txt k="bodySmall" color={Brand.Muted}>Choose what reaches your phone. Everything still shows in Notifications in the app.</Txt>
          <View style={[st.row, { borderRadius: 18, backgroundColor: '#FFFFFF', paddingHorizontal: 16, paddingVertical: 10 }]}>
            <View style={{ flex: 1 }}><Txt semi>Sound</Txt><Txt k="labelSmall" color={Brand.Muted}>Play a sound for new messages and updates</Txt></View>
            <Switch value={snd} onValueChange={async (v) => { setSnd(v); await Notifier.setSound(v); if (v) Notifier.chime(); }} trackColor={{ true: Brand.Teal }} />
          </View>
          {co !== null ? (
            <View style={[st.row, { borderRadius: 18, backgroundColor: '#FFFFFF', paddingHorizontal: 16, paddingVertical: 10 }]}>
              <View style={{ flex: 1 }}><Txt semi>Co host alerts</Txt><Txt k="labelSmall" color={Brand.Muted}>From TripArro Co host — co-hosted bookings, PG visits, bills and notices</Txt></View>
              <Switch value={co} trackColor={{ true: Brand.Teal }} onValueChange={async (on) => { setCo(on); try { setCo(bool(await Api.post('push/cohost', { on }), 'on')); } catch (e) { setCo(!on); setErr(errorText(e)); } }} />
            </View>
          ) : null}
          <View style={{ borderRadius: 18, backgroundColor: '#FFFFFF' }}>
            {list.map((t, i) => (
              <View key={text(t, 'key')}>
                {i > 0 ? <View style={{ height: 1, backgroundColor: Brand.Line }} /> : null}
                <View style={[st.row, { paddingHorizontal: 16, paddingVertical: 10 }]}>
                  <Txt semi style={{ flex: 1 }}>{text(t, 'label')}</Txt>
                  <Switch value={bool(t, 'on')} trackColor={{ true: Brand.Teal }} onValueChange={async (on) => {
                    const key = text(t, 'key');
                    setTopics(list.map((x) => (text(x, 'key') === key ? { ...x, on } : x)));
                    try { setTopics(objs(await Api.post('notify-prefs', { [key]: on }), 'topics')); setErr(null); } catch (e) { setErr(errorText(e)); }
                  }} />
                </View>
              </View>
            ))}
          </View>
          {err ? <Notice text={err} tone="bad" /> : null}
          <Txt k="labelSmall" color={Brand.Muted}>Guests arriving today and tomorrow are sent in the morning (Admin → Notifications sets the hour). The app checks about every 15 minutes.</Txt>
        </ScrollView>
      )}
    </View>
  );
}
