/*
 * Sign in and sign up inside the app (no web pages): email + password, a 6-digit code by email (or SMS), new accounts
 * with the emailed confirmation code, and "forgot password". Google sign-in uses the website's Google page.
 */
import React, { useEffect, useRef, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { AccessibilityInfo, Animated, BackHandler, Easing, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import * as WebBrowser from 'expo-web-browser';
import Svg, { Path } from 'react-native-svg';
import { Api, ApiError, errorText } from '../core/api';
import { AppState } from '../core/state';
import { str, text } from '../core/json';
import { Brand, Fonts, RedBar } from '../theme';
import { AccentButton, Gap, Icon, LinkButton, Notice, OutlineButton, PrimaryButton, Press, Txt, st, Appear } from '../ui/kit';
import { Nav, useParams } from '../nav';
import { handleIncomingLink } from '../links';
import { RouteLine } from './Welcome';

type Step = 'SignIn' | 'SignUp' | 'Code' | 'AskCode' | 'CheckEmail' | 'Forgot' | 'ForgotSent';

export default function AuthScreen({ startSignUp }: { startSignUp?: boolean }) {
  const p = useParams();
  const [step, setStep] = useState<Step>(startSignUp || p.signup ? 'SignUp' : 'SignIn');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [codeTarget, setCodeTarget] = useState('');
  const [codePurpose, setCodePurpose] = useState('login');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({});

  const go = (s: Step) => { setStep(s); setErr(null); setInfo(null); setFieldErr({}); };
  useEffect(() => { const m = AppState.get().authMessage; if (m) { setErr(m); AppState.set({ authMessage: null }); } }, []);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (step === 'SignIn' || step === 'SignUp') return false; go('SignIn'); return true; });
    return () => sub.remove();
  }, [step]);

  const done = () => Nav.back();
  /** An older website without the app sign-in answers: say so (the app never opens web pages). */
  const webFallback = (e: unknown, title: string) => {
    if (e instanceof ApiError && (e.code === 'not_json' || e.code === 'login_required' || e.status === 404 || e.status === 405)) {
      setErr(`${title} isn't available in the app right now — please try again later or sign in with your password.`); return true;
    }
    return false;
  };
  const run = async (block: () => Promise<void>) => {
    setBusy(true); setErr(null); setInfo(null);
    try { await block(); } catch (e) { setErr(errorText(e)); if (e instanceof ApiError) setFieldErr(e.errors); }
    setBusy(false);
  };
  const codeSent = (r: any, fallback: string, purpose: string, msg: (shown: string) => string) => {
    setCodeTarget(text(r, 'target', text(r, 'email', fallback))); setCodePurpose(purpose); setCode('');
    go('Code'); setInfo(msg(text(r, 'shown', fallback)));
  };
  const sendCode = (target: string) => run(async () => {
    try { const r = await Api.postSite('login/code', { id: target.trim() }); codeSent(r, target.trim(), 'login', (s) => `We sent a 6-digit code to ${s}.`); }
    catch (e) { if (!webFallback(e, 'Sign in')) throw e; }
  });
  const signIn = () => run(async () => {
    try { await Api.signIn(email, password); done(); } catch (e) {
      if (e instanceof ApiError && e.code === 'unconfirmed') {   // signed up but not confirmed yet: confirm with a code instead
        const r = await Api.postSite('login/code', { id: email.trim() });
        codeSent(r, email.trim(), 'login', (s) => `Please confirm your email first — we sent a 6-digit code to ${s}.`);
      } else throw e;
    }
  });
  const signUp = () => run(async () => {
    try {
      const r = await Api.postSite('signup', { name: name.trim(), email: email.trim(), phone: phone.trim(), password });
      if (r.user) { await Api.refreshSession(); done(); }
      else if (text(r, 'verify') === 'code') {
        const ph = str(r, 'phone_shown');
        codeSent({ target: text(r, 'email', email.trim()), shown: text(r, 'shown', email.trim()) }, email.trim(), 'signup', (s) => `Account created. Enter the 6-digit code we sent to ${s}${ph ? ' and ' + ph : ''}.`);
      } else go('CheckEmail');
    } catch (e) { if (!webFallback(e, 'Sign up')) throw e; }
  });
  const verify = (c = code) => run(async () => {
    await Api.postSite('login/code/verify', { purpose: codePurpose, target: codeTarget, code: c });
    await Api.refreshSession(); done();
  });
  const forgot = () => run(async () => {
    try { const r = await Api.postSite('forgot-password', { email: email.trim() }); go('ForgotSent'); setInfo(text(r, 'message')); }
    catch (e) { if (!webFallback(e, 'Forgot password')) throw e; }
  });
  const google = async () => { const e = await startGoogleSignIn(); if (e) setErr(e); };

  const [title, sub] = ({
    SignIn: ['Welcome back', "Sign in to book, see your trips and look after your pets' stays."],
    SignUp: ['Guest sign up', 'Book verified stays, resorts and pet services — in a minute.'],
    Code: ['Enter your code', 'Check your email (and SMS) for a 6-digit code.'],
    AskCode: ['Sign in with a code', "No password needed — we'll send you a one-time code."],
    CheckEmail: ['Confirm your email', 'One last step to switch your account on.'],
    Forgot: ['Forgot your password?', "We'll email you a link to choose a new one."],
    ForgotSent: ['Forgot your password?', "We'll email you a link to choose a new one."],
  } as Record<Step, [string, string]>)[step];

  const tabbed = step === 'SignIn' || step === 'SignUp';
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: '#FFFFFF' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
        {/* TripArro red with the dashed route and the little plane, as on the welcome screen */}
        <LinearGradient colors={['#0B1D38', '#14305E', '#8E1230', '#E12435']} locations={[0, 0.4, 0.75, 1]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }}
          style={{ paddingHorizontal: 18, paddingTop: 10, paddingBottom: 56, overflow: 'hidden' }}>
          <AuthRoute />
          <View style={st.row}>
            <Pressable onPress={() => (tabbed ? Nav.back() : go('SignIn'))} hitSlop={8} accessibilityRole="button" accessibilityLabel="Back"
              style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="arrow-back" color="#fff" />
            </Pressable>
            <View style={{ flex: 1 }} />
            <Image source={require('../../assets/logo_white.png')} style={{ height: 32, width: 120 }} contentFit="contain" contentPosition="right" accessibilityLabel="TripArro" />
          </View>
          <View style={{ paddingTop: 54 }}>
            <Txt k="displaySmall" color="#fff" style={{ maxWidth: 300 }} accessibilityRole="header">{title}</Txt>
            <Txt color="rgba(255,255,255,0.88)" style={{ marginTop: 6, maxWidth: 320 }}>{sub}</Txt>
          </View>
        </LinearGradient>

        <View key={tabbed ? 'tabs' : step} style={{ flex: 1, marginTop: -32, borderTopLeftRadius: 32, borderTopRightRadius: 32, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 20, paddingTop: 22 }}>
          {step === 'SignIn' || step === 'SignUp' ? (
            <>
              <View style={{ flexDirection: 'row', borderRadius: 50, backgroundColor: '#F2F4F7', borderWidth: 1, borderColor: '#CBD5E1', padding: 4 }} accessibilityRole="tablist">
                {([['SignIn', 'Sign in'], ['SignUp', 'Create account']] as [Step, string][]).map(([s, l]) => (
                  <Pressable key={s} onPress={() => go(s)} accessibilityRole="tab" accessibilityState={{ selected: step === s }}
                    style={{ flex: 1, borderRadius: 50, backgroundColor: step === s ? Brand.Sun : 'transparent', paddingVertical: 11 }}>
                    <Txt k="labelLarge" bold={step === s} center color={step === s ? '#061121' : Brand.InkSoft}>{l}</Txt>
                  </Pressable>
                ))}
              </View>
              <Gap h={18} />
            </>
          ) : null}
          {info ? <><Notice text={info} tone="ok" /><Gap /></> : null}
          {err ? <><Shake key={err}><Notice text={err} tone="bad" /></Shake><Gap /></> : null}

          {step === 'SignIn' ? (
            <>
              <Appear index={1}><GoogleButton label="Continue with Google" onPress={google} /></Appear>
              <OrDivider text="or with your email" />
              <Appear index={2}><AuthField icon="mail-outline" label="Email" value={email} onChange={setEmail} keyboard="email-address" autoCapitalize="none" error={fieldErr.email} valid={/^\S+@\S+\.\S+$/.test(email.trim())} /></Appear>
              <Gap />
              <Appear index={3}><AuthField icon="lock-outline" label="Password" value={password} onChange={setPassword} password onSubmit={() => email.includes('@') && password && signIn()} error={fieldErr.password} /></Appear>
              <Pressable onPress={() => go('Forgot')} style={{ alignSelf: 'flex-end', padding: 6, marginTop: 8 }}><Txt k="titleSmall" bold color={Brand.Sun}>Forgot password?</Txt></Pressable>
              <Gap h={8} />
              <Appear index={4}><PrimaryButton text="Sign in" onPress={signIn} disabled={!email.includes('@') || !password} loading={busy} /></Appear>
              <Gap h={10} />
              <AccentButton text="Sign in with a code instead" icon="password" onPress={() => go('AskCode')} />
              <Gap h={14} />
              <View style={[st.row, { justifyContent: 'center' }]}>
                <Txt color={Brand.InkSoft}>New to TripArro? </Txt>
                <Txt k="titleSmall" bold color={Brand.Sun} onPress={() => go('SignUp')}>Create an account</Txt>
              </View>
            </>
          ) : step === 'SignUp' ? (
            <>
              {/* guests and hosts sign up separately: this form is for guests; hosts have their own sign-up */}
              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
                <View style={{ flex: 1, borderRadius: 18, borderWidth: 2, borderColor: Brand.Blue, backgroundColor: '#EAE7F8', padding: 12 }}>
                  <Icon name="luggage" color={Brand.Blue} />
                  <Txt k="titleSmall" style={{ marginTop: 4 }}>Guest</Txt>
                  <Txt k="labelSmall" color={Brand.Muted}>Book stays & pet services</Txt>
                </View>
                <Press onPress={() => Nav.replace('become-host')} style={{ flex: 1, borderRadius: 18, borderWidth: 1.5, borderColor: Brand.Line, backgroundColor: '#FFFFFF', padding: 12 }} accessibilityLabel="Host sign up">
                  <Icon name="home-work" color={Brand.SunDark} />
                  <Txt k="titleSmall" style={{ marginTop: 4 }}>Host</Txt>
                  <Txt k="labelSmall" color={Brand.Muted}>List your property →</Txt>
                </Press>
              </View>
              <Appear index={1}><GoogleButton label="Sign up with Google" onPress={google} /></Appear>
              <OrDivider text="or with your email" />
              <Appear index={2}><AuthField icon="person-outline" label="Full name" value={name} onChange={setName} autoCapitalize="words" error={fieldErr.name} valid={name.trim().length > 1} /></Appear>
              <Gap />
              <Appear index={3}><AuthField icon="mail-outline" label="Email" value={email} onChange={setEmail} keyboard="email-address" autoCapitalize="none" error={fieldErr.email} valid={/^\S+@\S+\.\S+$/.test(email.trim())} /></Appear>
              <Gap />
              <Appear index={4}><AuthField icon="phone-iphone" label="Mobile number (optional)" value={phone} onChange={setPhone} keyboard="phone-pad" error={fieldErr.phone} /></Appear>
              <Gap />
              <Appear index={5}><AuthField icon="lock-outline" label="Password" value={password} onChange={setPassword} password error={fieldErr.password} hint={password && password.length < 8 ? `${8 - password.length} more character${password.length === 7 ? '' : 's'}` : undefined} valid={password.length >= 8} onSubmit={signUp} /></Appear>
              <Gap h={16} />
              <PrimaryButton text="Create account" onPress={signUp} disabled={!name.trim() || !email.includes('@') || password.length < 8} loading={busy} />
              <Gap />
              <Txt k="bodySmall" color={Brand.Muted} center>By creating an account you agree to TripArro's privacy and cancellation policies.</Txt>
              <View style={[st.row, { justifyContent: 'center' }]}>
                <LinkButton text="Privacy policy" onPress={() => Nav.navigate('page/privacy')} />
                <LinkButton text="Cancellation policy" onPress={() => Nav.navigate('page/cancellation')} />
              </View>
              <View style={[st.row, { justifyContent: 'center' }]}>
                <Txt color={Brand.InkSoft}>Already have an account? </Txt>
                <Txt k="titleSmall" bold color={Brand.Sun} onPress={() => go('SignIn')}>Sign in</Txt>
              </View>
            </>
          ) : step === 'AskCode' ? (
            <>
              <Appear index={1}><AuthField icon="alternate-email" label="Email or mobile number" value={email} onChange={setEmail} keyboard="email-address" autoCapitalize="none" onSubmit={() => email.trim() && sendCode(email)} /></Appear>
              <Gap h={16} />
              <PrimaryButton text="Send my code" onPress={() => sendCode(email)} disabled={!email.trim()} loading={busy} />
              <Gap h={6} />
              <LinkButton text="Use my password instead" onPress={() => go('SignIn')} />
            </>
          ) : step === 'Code' ? (
            <>
              <CodeBoxes code={code} onChange={(c) => { const v = c.replace(/\D/g, '').slice(0, 6); setCode(v); if (v.length === 6 && !busy) verify(v); }} />
              <Gap h={18} />
              <PrimaryButton text={codePurpose === 'signup' ? 'Confirm and continue' : 'Sign in'} onPress={() => verify()} disabled={code.length !== 6} loading={busy} />
              <Gap h={6} />
              <View style={[st.row, { justifyContent: 'center' }]}>
                <Txt color={Brand.InkSoft}>Didn't get it? </Txt>
                <LinkButton text="Send a new code" onPress={() => sendCode(codeTarget)} disabled={busy} />
              </View>
              <Txt k="bodySmall" color={Brand.Muted} center>Codes work for 10 minutes. Check your spam folder too.</Txt>
            </>
          ) : step === 'CheckEmail' ? (
            <>
              <View style={{ alignSelf: 'center', width: 64, height: 64, borderRadius: 32, backgroundColor: Brand.Sky, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="mark-email-read" color={Brand.Blue} size={30} />
              </View>
              <Gap />
              <Txt center color={Brand.InkSoft}>We emailed a link to {email.trim()}. Open it to switch your account on, then sign in here.</Txt>
              <Gap h={16} />
              <PrimaryButton text="Open my email app" onPress={() => Linking.openURL(Platform.OS === 'ios' ? 'message://' : 'mailto:').catch(() => {})} />
              <Gap h={8} />
              <OutlineButton text="I've confirmed — sign in" onPress={() => go('SignIn')} />
            </>
          ) : step === 'Forgot' ? (
            <>
              <Appear index={1}><AuthField icon="mail-outline" label="Email" value={email} onChange={setEmail} keyboard="email-address" autoCapitalize="none" valid={/^\S+@\S+\.\S+$/.test(email.trim())} onSubmit={() => email.includes('@') && forgot()} /></Appear>
              <Gap h={16} />
              <PrimaryButton text="Email me a reset link" onPress={forgot} disabled={!email.includes('@')} loading={busy} />
              <Gap h={6} />
              <LinkButton text="Back to sign in" onPress={() => go('SignIn')} />
            </>
          ) : (
            <>
              <Txt color={Brand.InkSoft}>Open the link in the email to choose a new password, then sign in here with it.</Txt>
              <Gap h={16} />
              <PrimaryButton text="Back to sign in" onPress={() => go('SignIn')} />
            </>
          )}
          <View style={[st.row, { justifyContent: 'center', marginTop: 22, marginBottom: 24, paddingHorizontal: 8 }]}>
            <Icon name="lock-outline" size={14} color={Brand.Muted} />
            <Txt k="bodySmall" color={Brand.Muted} center style={{ marginLeft: 4, flexShrink: 1 }}>Guests, hosts, resort owners, pet hosts and partners use the same sign-in.</Txt>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** The welcome screen's dashed route and flying plane, behind the red header (still when the phone asks for less motion). */
function AuthRoute() {
  const { width } = useWindowDimensions();
  const fly = useRef(new Animated.Value(0)).current;
  const [calm, setCalm] = useState(false);
  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then(setCalm).catch(() => {}); }, []);
  useEffect(() => {
    if (calm) return;
    const l = Animated.loop(Animated.timing(fly, { toValue: 1, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }));
    l.start(); return () => l.stop();
  }, [calm]);
  return <RouteLine width={width} top={58} fly={fly} calm={calm} />;
}

/**
 * The sign-in text box: white, with an icon bubble, a label that floats up when you type, a red glow when it has the
 * cursor, a green tick when the value looks right, an eye to show the password, and a little shake on an error.
 */
function AuthField({ icon, label, value, onChange, error, keyboard, password, autoCapitalize, onSubmit, valid, hint }: {
  icon: string; label: string; value: string; onChange: (v: string) => void; error?: string | null; keyboard?: any; password?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words'; onSubmit?: () => void; valid?: boolean; hint?: string;
}) {
  const [focus, setFocus] = useState(false);
  const [show, setShow] = useState(false);
  const up = useRef(new Animated.Value(value ? 1 : 0)).current;      // label: inside the box (0) → floated up (1)
  const glow = useRef(new Animated.Value(0)).current;                 // focus ring
  const shake = useRef(new Animated.Value(0)).current;
  const lifted = focus || !!value;
  useEffect(() => { Animated.spring(up, { toValue: lifted ? 1 : 0, useNativeDriver: true, speed: 18, bounciness: 6 }).start(); }, [lifted]);
  useEffect(() => { Animated.timing(glow, { toValue: focus ? 1 : 0, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: false }).start(); }, [focus]);
  useEffect(() => {
    if (!error) return;
    shake.setValue(0);
    Animated.sequence([10, -9, 7, -5, 3, 0].map((x) => Animated.timing(shake, { toValue: x, duration: 55, useNativeDriver: true }))).start();
  }, [error]);
  const bad = !!error;
  const ok = !bad && !!valid && !!value;
  const ring = bad ? '#D92D20' : ok && !focus ? '#12B76A' : Brand.Blue;
  return (
    <Animated.View style={{ transform: [{ translateX: shake }] }}>
      <Animated.View style={{
        flexDirection: 'row', alignItems: 'center', height: 60, borderRadius: 18, backgroundColor: '#FFFFFF', paddingLeft: 8, paddingRight: 10,
        borderWidth: glow.interpolate({ inputRange: [0, 1], outputRange: [1.2, 2] }),
        borderColor: bad ? '#F04438' : glow.interpolate({ inputRange: [0, 1], outputRange: [ok ? '#1E7B49' : '#F6EAEF', ring] }),
        shadowColor: ring, shadowOpacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.04, 0.22] }) as any, shadowRadius: 12, shadowOffset: { width: 0, height: 4 },
        elevation: glow.interpolate({ inputRange: [0, 1], outputRange: [1, 5] }) as any,
      }}>
        <Animated.View style={{ width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center',
          backgroundColor: glow.interpolate({ inputRange: [0, 1], outputRange: [bad ? '#EBE8F8' : '#E8E8F8', bad ? '#F04438' : Brand.Blue] }) }}>
          <Icon name={icon} size={20} color={focus ? '#fff' : bad ? '#D92D20' : Brand.Blue} />
        </Animated.View>
        <View style={{ flex: 1, marginLeft: 10, height: '100%', justifyContent: 'center' }}>
          <Animated.Text pointerEvents="none" numberOfLines={1}
            style={{ position: 'absolute', left: 0, top: 18, fontFamily: Fonts.regular, fontSize: 16, color: bad ? '#D92D20' : focus ? Brand.Blue : Brand.Muted,
              transform: [{ translateY: up.interpolate({ inputRange: [0, 1], outputRange: [0, -11] }) }, { translateX: up.interpolate({ inputRange: [0, 1], outputRange: [0, -10] }) }, { scale: up.interpolate({ inputRange: [0, 1], outputRange: [1, 0.76] }) }] }}>
            {label}
          </Animated.Text>
          <TextInput value={value} onChangeText={onChange} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} keyboardType={keyboard}
            secureTextEntry={password && !show} autoCapitalize={autoCapitalize} autoCorrect={false} onSubmitEditing={onSubmit} accessibilityLabel={label}
            cursorColor={Brand.Blue} selectionColor="#8B1D0E"
            style={{ fontFamily: Fonts.regular, fontSize: 16, color: Brand.Ink, paddingTop: 18, paddingBottom: 2, height: '100%' }} />
        </View>
        {password && value ? (
          <Pressable onPress={() => setShow((x) => !x)} hitSlop={10} accessibilityRole="button" accessibilityLabel={show ? 'Hide password' : 'Show password'} style={{ padding: 6 }}>
            <Icon name={show ? 'visibility-off' : 'visibility'} size={20} color={Brand.Muted} />
          </Pressable>
        ) : null}
        {ok ? <Pop><Icon name="check-circle" size={20} color="#12B76A" /></Pop> : null}
      </Animated.View>
      {error ? <Txt k="bodySmall" color="#D92D20" style={{ marginTop: 5, marginLeft: 8 }}>{error}</Txt>
        : hint && focus ? <Txt k="bodySmall" color={Brand.Muted} style={{ marginTop: 5, marginLeft: 8 }}>{hint}</Txt> : null}
    </Animated.View>
  );
}

/** A tick that pops in. */
function Pop({ children }: { children: React.ReactNode }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.spring(a, { toValue: 1, useNativeDriver: true, speed: 16, bounciness: 14 }).start(); }, []);
  return <Animated.View style={{ marginLeft: 4, transform: [{ scale: a }] }}>{children}</Animated.View>;
}

/** Shakes its content once when it appears (error messages). */
function Shake({ children }: { children: React.ReactNode }) {
  const x = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.sequence([8, -7, 5, -3, 0].map((v) => Animated.timing(x, { toValue: v, duration: 60, useNativeDriver: true }))).start(); }, []);
  return <Animated.View style={{ transform: [{ translateX: x }] }}>{children}</Animated.View>;
}

function OrDivider({ text: label = 'or' }: { text?: string }) {
  return (
    <View style={[st.row, { paddingVertical: 16 }]}>
      <View style={{ flex: 1, height: 1, backgroundColor: Brand.Line }} />
      <Txt k="bodySmall" color={Brand.Muted}>  {label}  </Txt>
      <View style={{ flex: 1, height: 1, backgroundColor: Brand.Line }} />
    </View>
  );
}

/** Six boxes for the one-time code (one hidden text field underneath). */
function CodeBoxes({ code, onChange }: { code: string; onChange: (c: string) => void }) {
  const ref = useRef<any>(null);
  useEffect(() => { setTimeout(() => ref.current?.focus(), 300); }, []);
  return (
    <Pressable onPress={() => ref.current?.focus()}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {Array.from({ length: 6 }, (_, i) => {
          const ch = code[i] || ''; const active = i === code.length;
          return (
            <View key={i} style={{ flex: 1, height: 56, borderRadius: 14, backgroundColor: ch ? Brand.Sky : Brand.Page, borderWidth: active ? 2 : 1, borderColor: active ? Brand.Blue : Brand.Line, alignItems: 'center', justifyContent: 'center' }}>
              <Txt k="headlineSmall">{ch}</Txt>
            </View>
          );
        })}
      </View>
      <TextInput ref={ref} value={code} onChangeText={onChange} keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" textContentType="oneTimeCode"
        style={{ position: 'absolute', opacity: 0.01, width: '100%', height: 56, fontFamily: Fonts.regular }} caretHidden accessibilityLabel="6-digit code" />
    </Pressable>
  );
}

/** "Continue with Google": white, with Google's four-colour G. */
export function GoogleButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} style={[{ alignSelf: 'stretch', height: 52, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: Brand.Line, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }, st.shadow]} accessibilityRole="button" accessibilityLabel={label}>
      <Svg width={20} height={20} viewBox="0 0 48 48">
        <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </Svg>
      <View style={{ width: 10 }} />
      <Txt k="labelLarge">{label}</Txt>
    </Press>
  );
}

/**
 * Google sign-in: Google's own page in a browser tab; TripArro sends the person back to the app signed in
 * (triparro-app://auth?code=…). Returns an error, or null.
 */
export async function startGoogleSignIn(): Promise<string | null> {
  // a one-time ticket for this app session: if the browser can't hand the sign-in back (Chrome often blocks a page from
  // opening an app), the app picks it up by itself as soon as the person closes the browser page
  let ticket = '';
  try { ticket = str(await Api.post('app-login/ticket'), 'ticket') || ''; } catch { /* older website: the code link still works */ }
  const url = Api.url('auth/google?app=1' + (ticket ? '&ticket=' + ticket : ''));
  try {
    const r = await WebBrowser.openAuthSessionAsync(url, 'triparro-app://auth', { toolbarColor: Brand.Matte, showTitle: true });
    if (r.type === 'success' && r.url) { handleIncomingLink(r.url); return null; }
  } catch {
    try { await Linking.openURL(url); } catch { return 'Could not open Google sign-in on this phone.'; }
  }
  if (!ticket) return null;
  // back in the app without the code: ask the website whether this ticket was signed in (a few tries — the page may still be finishing)
  for (let i = 0; i < 4; i++) {
    if (Api.session?.user) return null;   // the link arrived meanwhile
    try {
      await Api.post('app-login', { ticket });
      await Api.refreshSession();
      Nav.fromHome('account');
      return null;
    } catch (e) {
      if (!(e instanceof ApiError) || e.code !== 'pending') return i === 0 ? null : errorText(e);
    }
    await new Promise((ok) => setTimeout(ok, 1500));
  }
  return null;   // cancelled: nothing to say
}
