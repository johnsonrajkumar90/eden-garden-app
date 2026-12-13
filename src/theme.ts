// TripArro "Editorial Bento" look (Stitch design): a deep midnight-navy page, frosted navy glass cards, crimson-red actions and amber-yellow highlights.
import { TextStyle } from 'react-native';

export const Brand = {
  Blue: '#E12435', BlueDark: '#BB0022', Navy: '#1B4580', Matte: '#F1F5F9',
  Sun: '#FFC21A', SunDark: '#F0A800', SunSoft: '#4A3810', SunInk: '#061121',
  Teal: '#22C995', TealDark: '#4ADE9F', TealSoft: '#124A38',
  Coral: '#FF5A66', CoralDark: '#E12435',
  Page: '#0D2645', Sky: '#1E406E', Ink: '#FFFFFF', InkSoft: '#E2E8F0', Muted: '#B4C3D8', Line: 'rgba(180,198,222,0.26)',
  Card: '#173561', Field: '#1E406E', Glass: 'rgba(23,53,97,0.86)', GlassLine: 'rgba(180,198,222,0.24)',
  Warn: '#FFC21A', WarnSoft: '#4A3810', Danger: '#FF7A7A', DangerSoft: '#4A1A2B', Star: '#FFC21A',
  Night: '#071629', NightPlum: '#1B4580',
};

/** The crimson brand bar, for the few brand moments (sign-in, AI, group trip covers). */
export const RedBar = ['#BB0022', '#E12435', '#FF4D5A'] as const;
/** The navy hero behind headers (with a faint crimson and amber glow). */
export const HeroBar = ['#1B4580', '#133766', '#0D2645'] as const;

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
