/*
 * Battery saver. The app saves battery all the time by stopping every live refresh (chats, lists, live searches) while
 * it is in the background, and running one refresh when it comes back. On top of that, Battery saver mode:
 *   - "auto" (default): on whenever the phone's own Battery saver / Low Power Mode is on
 *   - "on" / "off": the person's own choice (Account → Battery saver)
 * In Battery saver mode live refreshes run 3× less often and banners stop sliding by themselves.
 */
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Battery from 'expo-battery';

export type SaverPref = 'auto' | 'on' | 'off';
const KEY = 'battery_saver';
let pref: SaverPref = 'auto';
let phoneSaver = false;
const subs = new Set<(on: boolean) => void>();

export const saverOn = () => pref === 'on' || (pref === 'auto' && phoneSaver);
export const saverPref = () => pref;
const tell = () => { const on = saverOn(); subs.forEach((f) => f(on)); };

let started = false;
/** Called once at app start: reads the choice and follows the phone's power mode. */
export function startPower() {
  if (started) return; started = true;
  AsyncStorage.getItem(KEY).then((v) => { if (v === 'on' || v === 'off' || v === 'auto') { pref = v; tell(); } }).catch(() => {});
  Battery.isLowPowerModeEnabledAsync().then((v) => { phoneSaver = !!v; tell(); }).catch(() => {});
  try { Battery.addLowPowerModeListener(({ lowPowerMode }) => { phoneSaver = !!lowPowerMode; tell(); }); } catch { /* not on this phone */ }
}

export function setSaverPref(p: SaverPref) {
  pref = p; tell();
  AsyncStorage.setItem(KEY, p).catch(() => {});
}

/** Is Battery saver mode on right now (updates when it changes). */
export function useSaver(): boolean {
  const [on, setOn] = useState(saverOn());
  useEffect(() => { subs.add(setOn); setOn(saverOn()); return () => { subs.delete(setOn); }; }, []);
  return on;
}

/**
 * Runs [fn] every [ms] while the app is on screen — never in the background (one catch-up run when it comes back),
 * and 3× less often in Battery saver mode (unless [fast]). [enabled] false stops it.
 */
export function useEvery(fn: () => void, ms: number, enabled = true, fast = false) {
  const saver = useSaver();
  const cb = useRef(fn); cb.current = fn;
  useEffect(() => {
    if (!enabled) return;
    let t: ReturnType<typeof setInterval> | null = null;
    const every = saver && !fast ? ms * 3 : ms;   // [fast]: someone is waiting on it live (e.g. a host answering a Force search)
    const run = () => { if (!t) t = setInterval(() => cb.current(), every); };
    const stop = () => { if (t) { clearInterval(t); t = null; } };
    if (AppState.currentState === 'active') run();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') { cb.current(); run(); } else stop();
    });
    return () => { stop(); sub.remove(); };
  }, [ms, saver, enabled, fast]);
}
