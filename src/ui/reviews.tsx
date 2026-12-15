/**
 * Reviews on stays, resorts and local services.
 * - ReviewsCard: TripArro's own reviews (published by guests in the app or website).
 * - WriteServiceReview: a signed-in account writes (or changes) its review of a service.
 * - GoogleReviewsCard: the listing's Google rating and latest Google reviews, live from Google (only when the listing is
 *   linked to its Google place). Shown as Google gave them, with each reviewer's name and "Reviews from Google".
 * - PostOnGoogle: apps cannot post a review to Google for someone, so after a TripArro review we copy the words and open
 *   Google's own "Write a review" page for that place; the guest pastes and taps Post there.
 */
import React, { ReactNode, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { Api, errorText } from '../core/api';
import { useLoader, useSession } from '../core/state';
import { J, int, num, obj, objs, str, text } from '../core/json';
import { Brand } from '../theme';
import { Avatar, Gap, Icon, Notice, OutlineButton, PrimaryButton, StarPicker, Txt, st } from './kit';
import { Field } from './inputs';
import { copyText } from './sheets';
import { Nav } from '../nav';

const card = { backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E9EDF3', padding: 14, shadowColor: '#0B1D38', shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 } as const;
const open = (u: string | null | undefined) => { if (u) Linking.openURL(u).catch(() => {}); };
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';

function StarRow({ n, size = 15 }: { n: number; size?: number }) {
  return <View style={st.row}>{[1, 2, 3, 4, 5].map((i) => <Icon key={i} name={i <= Math.round(n) ? 'star' : 'star-border'} size={size} color="#F2B01E" />)}</View>;
}

/** The four-colour "G" for Google, drawn in text. */
function GoogleG({ size = 18 }: { size?: number }) {
  return (
    <View style={{ width: size + 10, height: size + 10, borderRadius: (size + 10) / 2, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3E7EE', alignItems: 'center', justifyContent: 'center' }}>
      <Txt bold style={{ fontSize: size, lineHeight: size + 2, color: '#4285F4' }}>G</Txt>
    </View>
  );
}

/** TripArro reviews: the average, then each review (newest first) with the host's answer. */
export function ReviewsCard({ r, empty }: { r: J | null; empty?: string }) {
  const items = objs(r, 'items');
  if (!items.length) return empty ? <Txt color={Brand.Muted}>{empty}</Txt> : null;
  return (
    <View style={{ gap: 10 }}>
      <View style={[st.row, { gap: 12 }]}>
        <Txt style={{ fontSize: 34, lineHeight: 38 }} bold>{(num(r, 'average') || 0).toFixed(1)}</Txt>
        <View><StarRow n={num(r, 'average') || 0} /><Txt k="bodySmall" color={Brand.Muted}>{int(r, 'count')} review{int(r, 'count') === 1 ? '' : 's'} on TripArro</Txt></View>
      </View>
      {items.map((x, i) => (
        <View key={i} style={card}>
          <View style={st.row}>
            <Avatar initials={initials(text(x, 'name'))} size={34} color="#C8102E" />
            <View style={{ flex: 1, paddingLeft: 10 }}><Txt k="titleSmall">{text(x, 'name')}</Txt><Txt k="labelSmall" color={Brand.Muted}>{text(x, 'date')}</Txt></View>
            <StarRow n={int(x, 'rating')} size={14} />
          </View>
          <Txt color={Brand.InkSoft} style={{ marginTop: 8, lineHeight: 21 }}>{text(x, 'body')}</Txt>
          {obj(x, 'reply') ? (
            <View style={{ marginTop: 8, backgroundColor: '#F4F6FA', borderRadius: 12, padding: 10 }}>
              <Txt k="labelSmall" bold color="#0B1D38">Answer from the host</Txt>
              <Txt k="bodySmall" color={Brand.InkSoft} style={{ marginTop: 2 }}>{text(obj(x, 'reply'), 'body')}</Txt>
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
}

/** After a TripArro review: copy the words and open Google's "Write a review" page for the place. */
export function PostOnGoogle({ url, body }: { url: string; body: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <View style={[card, { borderColor: '#D7E3FB', backgroundColor: '#F6F9FF' }]}>
      <View style={[st.row, { gap: 10 }]}>
        <GoogleG />
        <View style={{ flex: 1 }}>
          <Txt k="titleSmall">Post it on Google too</Txt>
          <Txt k="bodySmall" color={Brand.InkSoft}>Google lets only you post your review. We copy your words; on Google, pick the stars, paste and tap Post.</Txt>
        </View>
      </View>
      <Gap h={10} />
      <PrimaryButton text={copied ? 'Copied — opening Google…' : 'Copy and open Google'} icon="open-in-new" onPress={async () => { if (body) await copyText(body); setCopied(true); open(url); }} />
    </View>
  );
}

/** Write or change your review of a service (signed-in accounts; one review each). */
export function WriteServiceReview({ id, mine, onSaved }: { id: number; mine: J | null; onSaved: () => void }) {
  const session = useSession();
  const [rating, setRating] = useState(int(mine, 'rating'));
  const [body, setBody] = useState(text(mine, 'body'));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [google, setGoogle] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  if (!session?.user) {
    return (
      <View style={card}>
        <Txt k="titleSmall">Used this service?</Txt>
        <Txt k="bodySmall" color={Brand.InkSoft} style={{ marginTop: 2 }}>Sign in to rate it and help other travellers.</Txt>
        <Gap h={10} /><OutlineButton text="Sign in to write a review" icon="login" onPress={() => Nav.navigate('login')} />
      </View>
    );
  }
  if (done) {
    return (
      <View style={{ gap: 10 }}>
        <Notice text="Thank you — your review is on TripArro now." tone="ok" />
        {google ? <PostOnGoogle url={google} body={body} /> : null}
        <Pressable onPress={() => setDone(false)}><Txt k="labelMedium" semi color="#C8102E">Change your review</Txt></Pressable>
      </View>
    );
  }
  return (
    <View style={card}>
      <Txt k="titleSmall">{mine ? 'Your review' : 'Write a review'}</Txt>
      <StarPicker label="Your rating" value={rating} onChange={setRating} />
      <Field label="What was it like? (at least 20 characters)" value={body} onChange={setBody} lines={3} />
      {err ? <><Gap h={6} /><Notice text={err} tone="bad" /></> : null}
      <Gap h={8} />
      <PrimaryButton text={mine ? 'Save changes' : 'Publish review'} disabled={!rating || body.trim().length < 20} loading={busy} onPress={async () => {
        setBusy(true); setErr('');
        try { const r = await Api.post(`services/${id}/review`, { rating, body }); setGoogle(str(r, 'google_write_url')); setDone(true); onSaved(); }
        catch (e) { setErr(errorText(e)); }
        finally { setBusy(false); }
      }} />
    </View>
  );
}

/** Google rating and the latest Google reviews of a stay, resort or service (nothing when it isn't linked to Google). */
export function GoogleReviewsCard({ type, id, wrap = (c) => c }: { type: 'stay' | 'resort' | 'service'; id: number; wrap?: (c: ReactNode) => ReactNode }) {
  const l = useLoader(() => Api.get(`google-reviews/${type}/${id}`), [type, id]);
  const g = obj(l.data, 'google');
  if (!g || (!num(g, 'rating') && !objs(g, 'reviews').length)) return null;
  return <>{wrap(
    <View style={{ gap: 10 }}>
      <View style={[card, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
        <GoogleG size={20} />
        <View style={{ flex: 1 }}>
          <View style={[st.row, { gap: 8 }]}><Txt style={{ fontSize: 26, lineHeight: 30 }} bold>{(num(g, 'rating') || 0).toFixed(1)}</Txt><StarRow n={num(g, 'rating') || 0} size={16} /></View>
          <Txt k="bodySmall" color={Brand.Muted}>{int(g, 'count').toLocaleString('en-IN')} ratings on Google</Txt>
        </View>
      </View>
      {objs(g, 'reviews').map((x, i) => (
        <View key={i} style={card}>
          <Pressable onPress={() => open(str(x, 'author_url'))} style={st.row} accessibilityRole="link">
            {str(x, 'photo') ? <Image source={{ uri: str(x, 'photo')! }} style={{ width: 34, height: 34, borderRadius: 17 }} /> : <Avatar initials={initials(text(x, 'author'))} size={34} color="#4285F4" />}
            <View style={{ flex: 1, paddingLeft: 10 }}><Txt k="titleSmall" numberOfLines={1}>{text(x, 'author')}</Txt><Txt k="labelSmall" color={Brand.Muted}>{text(x, 'when')}</Txt></View>
            <StarRow n={int(x, 'rating')} size={14} />
          </Pressable>
          {str(x, 'text') ? <Txt color={Brand.InkSoft} numberOfLines={6} style={{ marginTop: 8, lineHeight: 21 }}>{text(x, 'text')}</Txt> : null}
        </View>
      ))}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <OutlineButton text="All on Google" icon="open-in-new" onPress={() => open(str(g, 'url'))} style={{ flex: 1 }} />
        <OutlineButton text="Rate on Google" icon="rate-review" onPress={() => open(str(g, 'write_url'))} style={{ flex: 1 }} />
      </View>
      <Txt k="labelSmall" color={Brand.Muted}>Reviews from Google</Txt>
    </View>
  )}</>;
}
