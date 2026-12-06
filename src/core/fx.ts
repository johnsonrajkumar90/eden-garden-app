// Currencies: every price comes from the server in INR; the person sees it in their currency (chosen in Account,
// else set by the server from their country). Rates and the choice arrive with the session (`fx`).
import AsyncStorage from '@react-native-async-storage/async-storage';

export type FxCur = { code: string; symbol: string; name: string; decimals: number; rate: number; flag: string };
type Fx = { currency: string; list: FxCur[]; charge: string[] };

let fx: Fx = { currency: 'INR', list: [], charge: [] };
let version = 0;
const subs = new Set<() => void>();
const KEY = 'fx.v1';

/** The device's country (from its language / region setting), sent to the server so it can pick the currency. */
export function deviceCountry(): string | null {
  try {
    const loc = Intl.DateTimeFormat().resolvedOptions().locale || '';
    const m = /[-_]([A-Z]{2})\b/.exec(loc);
    return m ? m[1] : null;
  } catch { return null; }
}

/** Take the session's `fx` (rates + this person's currency). */
export function setFx(j: any) {
  if (!j || !Array.isArray(j.list)) return;
  const next: Fx = {
    currency: String(j.currency || 'INR'),
    list: j.list.map((c: any) => ({ code: String(c.code), symbol: String(c.symbol), name: String(c.name), decimals: Number(c.decimals) || 0, rate: Number(c.rate) || 0, flag: String(c.flag || '') })).filter((c: FxCur) => c.rate > 0),
    charge: Array.isArray(j.charge) ? j.charge.map(String) : [],
  };
  const changed = next.currency !== fx.currency;
  fx = next;
  AsyncStorage.setItem(KEY, JSON.stringify(j)).catch(() => {});
  if (changed) { version++; subs.forEach((f) => f()); }
}

/** At start: the last known currency, until the session answers. */
export async function loadFx() {
  try { const s = await AsyncStorage.getItem(KEY); if (s) setFx(JSON.parse(s)); } catch {}
}

export const fxCurrency = () => fx.currency;
export const fxList = () => fx.list;
export const fxVersion = () => version;
export const fxCanCharge = (code = fx.currency) => fx.charge.includes(code);
export function onFx(f: () => void) { subs.add(f); return () => { subs.delete(f); }; }

/** The person just chose a currency: the next change is celebrated (firecrackers). */
let celebrate = false;
export function fxCelebrateNext() { celebrate = true; }
export function fxTakeCelebrate() { const c = celebrate; celebrate = false; return c; }

/** INR → the person's currency as text, or null to keep rupees. */
export function fxFormat(inr: number): string | null {
  if (fx.currency === 'INR') return null;
  const c = fx.list.find((x) => x.code === fx.currency);
  if (!c) return null;
  const v = inr * c.rate;
  const d = c.decimals > 0 && Math.abs(v) < 1000 ? c.decimals : 0;
  const n = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  return (v < 0 ? '−' : '') + c.symbol + n;
}

/** Short form for charts: "$1.2k". */
export function fxShort(inr: number): string | null {
  if (fx.currency === 'INR') return null;
  const c = fx.list.find((x) => x.code === fx.currency);
  if (!c) return null;
  const v = Math.abs(inr * c.rate);
  const t = v >= 1e6 ? (v / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : v >= 1e4 ? (v / 1e3).toFixed(1).replace(/\.0$/, '') + 'k' : Math.round(v).toLocaleString('en-US');
  return c.symbol + t;
}
