// TripArro "Bright Sunlit Glass" look: a sunlit pastel page (sky → cream → peach), frosted white glass cards, crimson-red highlights
// (live, alerts, active chips), sun-yellow main actions with dark ink, blue links and the open tab, green for verified / distances.
import { TextStyle } from 'react-native';

export const Brand = {
  Blue: '#E12435', BlueDark: '#BB0022', Navy: '#0E223B', Matte: '#C8102E',
  Sun: '#FFC21A', SunDark: '#F0A800', SunSoft: '#FFEDE3', SunInk: '#061121',
  Teal: '#0E9F6E', TealDark: '#076D2E', TealSoft: '#E3F6E7',
  Coral: '#FF5A66', CoralDark: '#E12435',
  Page: '#FFFFFF', Sky: '#EFF4FF', Ink: '#0B1C30', InkSoft: '#334155', Muted: '#64748B', Line: '#E2E8F0',
  Card: '#FFFFFF', Field: '#F8FAFC', Glass: 'rgba(255,255,255,0.86)', GlassLine: '#E2E8F0',
  Warn: '#FFC21A', WarnSoft: '#FFEDE3', Danger: '#FF7A7A', DangerSoft: '#FFEDEB', Star: '#FFC21A',
  Night: '#061527', NightPlum: '#0E223B',
  Link: '#1D4ED8', LinkSoft: '#E6EEFF', Crimson: '#B3122B', Forest: '#166534', Mint: '#DCFCE7', Emerald: '#047857', Amber: '#B45309', AmberSoft: '#FFF4D6',
  CtaInk: '#1A1300',
};

/** Main actions (Book, Invite, Open, + Add, Build plan): sun yellow with dark ink and a warm glow. */
export const SunBtn = ['#FFD84D', '#FFC21A', '#F7AE0A'] as const;
/** Crimson highlight (active chips, LIVE, SOS, banners): always white text on it. */
export const CrimsonGrad = ['#9E0F26', '#C8102E', '#E12435'] as const;
/** The page behind the glass: soft sky blue at the top, warm cream in the middle, soft peach at the bottom. */
export const Sunlit = ['#D9EAFF', '#EEF5FF', '#FFF8EC', '#FFEFE2'] as const;

/** The crimson brand bar, for the few brand moments (sign-in, AI, group trip covers). */
export const RedBar = ['#BB0022', '#E12435', '#FF4D5A'] as const;
/** The navy hero behind headers (with a faint crimson and amber glow). */
export const HeroBar = ['#FFFFFF', '#FFFFFF', '#FFFFFF'] as const;

// Plus Jakarta Sans for headings and titles; Inter for text, labels and pills; JetBrains Mono for times, codes, counts and money.
// Numbers are tabular and lining in the font files themselves (assets/fonts, names = file names), so prices, dates and counts line up everywhere.
const P = { m: 'jakarta_semibold', s: 'jakarta_bold', b: 'jakarta_extrabold' };
const I = { r: 'inter_regular', m: 'inter_medium', s: 'inter_semibold', b: 'inter_bold' };
export const Mono = 'jetbrains_semibold';

export const T: Record<string, TextStyle> = {
  displaySmall: { fontFamily: P.s, fontSize: 28, lineHeight: 34, letterSpacing: -0.25, color: Brand.Ink },
  headlineMedium: { fontFamily: P.s, fontSize: 24, lineHeight: 30, letterSpacing: -0.25, color: Brand.Ink },
  headlineSmall: { fontFamily: P.s, fontSize: 20, lineHeight: 26, letterSpacing: -0.2, color: Brand.Ink },
  titleLarge: { fontFamily: P.s, fontSize: 17.5, lineHeight: 23, letterSpacing: -0.1, color: Brand.Ink },
  titleMedium: { fontFamily: I.s, fontSize: 16, lineHeight: 22, color: Brand.Ink },
  titleSmall: { fontFamily: I.s, fontSize: 14.5, lineHeight: 20, color: Brand.Ink },
  bodyLarge: { fontFamily: I.r, fontSize: 15, lineHeight: 22, color: Brand.Ink },
  bodyMedium: { fontFamily: I.r, fontSize: 14, lineHeight: 20, color: Brand.Ink },
  bodySmall: { fontFamily: I.m, fontSize: 12.5, lineHeight: 17, color: Brand.Ink },
  labelLarge: { fontFamily: I.s, fontSize: 13.5, letterSpacing: 0.1, color: Brand.Ink },
  labelMedium: { fontFamily: I.s, fontSize: 12.5, lineHeight: 17, letterSpacing: 0.2, color: Brand.Ink },
  labelSmall: { fontFamily: I.s, fontSize: 11.5, lineHeight: 15, letterSpacing: 0.25, color: Brand.Ink },
};
export const Fonts = { ...P, ...I, bold: I.b, semi: I.s, medium: I.m, regular: I.r };
