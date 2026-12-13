// TripArro "Editorial Bento" look (Stitch design): a deep midnight-navy page, frosted navy glass cards, crimson-red actions and amber-yellow highlights.
import { TextStyle } from 'react-native';

export const Brand = {
  Blue: '#E12435', BlueDark: '#BB0022', Navy: '#0D2B52', Matte: '#F1F5F9',
  Sun: '#FBBC0E', SunDark: '#E0A100', SunSoft: '#3B2C06', SunInk: '#061121',
  Teal: '#10B981', TealDark: '#34D399', TealSoft: '#0B3B2B',
  Coral: '#FF5A66', CoralDark: '#E12435',
  Page: '#061121', Sky: '#142A4A', Ink: '#F1F5F9', InkSoft: '#CBD5E1', Muted: '#94A3B8', Line: 'rgba(148,163,184,0.18)',
  Card: '#0F2038', Field: '#142845', Glass: 'rgba(15,32,56,0.82)', GlassLine: 'rgba(148,163,184,0.16)',
  Warn: '#FBBC0E', WarnSoft: '#3B2C06', Danger: '#FF6B6B', DangerSoft: '#3A1220', Star: '#FBBC0E',
  Night: '#040B16', NightPlum: '#0D2B52',
};

/** The crimson brand bar, for the few brand moments (sign-in, AI, group trip covers). */
export const RedBar = ['#BB0022', '#E12435', '#FF4D5A'] as const;
/** The navy hero behind headers (with a faint crimson and amber glow). */
export const HeroBar = ['#0D2B52', '#0A1C36', '#061121'] as const;

// Plus Jakarta Sans (bold) for titles, destination names and hero prices; DM Sans for labels, pills and text; JetBrains Mono for codes and IDs.
// Numbers are tabular and lining in the font files themselves (assets/fonts, names = file names), so prices, dates and counts line up everywhere.
const P = { m: 'jakarta_bold', s: 'jakarta_bold', b: 'jakarta_extrabold' };
const I = { r: 'dmsans_regular', m: 'dmsans_medium', s: 'dmsans_semibold', b: 'dmsans_bold' };
export const Mono = 'jetbrains_semibold';

export const T: Record<string, TextStyle> = {
  displaySmall: { fontFamily: P.s, fontSize: 28, lineHeight: 34, letterSpacing: -0.25, color: Brand.Ink },
  headlineMedium: { fontFamily: P.s, fontSize: 24, lineHeight: 30, letterSpacing: -0.25, color: Brand.Ink },
  headlineSmall: { fontFamily: P.s, fontSize: 20, lineHeight: 26, letterSpacing: -0.2, color: Brand.Ink },
  titleLarge: { fontFamily: P.s, fontSize: 17.5, lineHeight: 23, letterSpacing: -0.1, color: Brand.Ink },
  titleMedium: { fontFamily: I.s, fontSize: 15, lineHeight: 21, color: Brand.Ink },
  titleSmall: { fontFamily: I.s, fontSize: 13.5, lineHeight: 19, color: Brand.Ink },
  bodyLarge: { fontFamily: I.r, fontSize: 14.5, lineHeight: 21, color: Brand.Ink },
  bodyMedium: { fontFamily: I.r, fontSize: 13, lineHeight: 18.5, color: Brand.Ink },
  bodySmall: { fontFamily: I.m, fontSize: 11.5, lineHeight: 16, color: Brand.Ink },
  labelLarge: { fontFamily: I.s, fontSize: 13.5, letterSpacing: 0.1, color: Brand.Ink },
  labelMedium: { fontFamily: I.s, fontSize: 12, lineHeight: 16, letterSpacing: 0.2, color: Brand.Ink },
  labelSmall: { fontFamily: I.s, fontSize: 11, lineHeight: 14, letterSpacing: 0.25, color: Brand.Ink },
};
export const Fonts = { ...P, ...I, bold: I.b, semi: I.s, medium: I.m, regular: I.r };
