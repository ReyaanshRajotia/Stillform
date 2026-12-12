/**
 * Typography scale.
 *
 * Display: Instrument Serif (editorial, restrained).
 * UI/body: DM Sans (humanist sans).
 *
 * Dynamic Type: font scaling stays on (RN default). `maxFontSizeMultiplier` is
 * only applied where a fixed-height ornament would break; the timer, controls
 * and cue text must reflow freely up to 200% and beyond.
 */
import type { TextStyle } from 'react-native';

import { activeScheme, paletteFor, type ColorPalette } from './tokens';

export const fontFamily = {
  display: 'InstrumentSerif_400Regular',
  displayItalic: 'InstrumentSerif_400Regular_Italic',
  sans: 'DMSans_400Regular',
  sansLight: 'DMSans_300Light',
  sansMedium: 'DMSans_500Medium',
  sansSemiBold: 'DMSans_600SemiBold',
  sansBold: 'DMSans_700Bold',
} as const;

/** Fallback stacks, used before fonts resolve or if loading fails. */
export const fontFallback = {
  display: 'serif',
  sans: 'sans-serif',
} as const;

export type TypeToken =
  | 'displayXL'
  | 'displayL'
  | 'display'
  | 'displayS'
  | 'timerXL'
  | 'timerL'
  | 'title'
  | 'titleS'
  | 'body'
  | 'bodyS'
  | 'label'
  | 'labelS'
  | 'overline'
  | 'caption';

type TypeStyle = TextStyle;

// Generous but not loose: stillform reads as an editorial page, not a feed.
const letterSpacing = 0;

/**
 * Both palettes are compiled into complete type records; `type` resolves to the
 * active one. Ink is a palette value, so display text turns to pale paper at
 * night without any screen knowing about it.
 */
function buildType(c: ColorPalette): Record<TypeToken, TypeStyle> {
  const base: TypeStyle = { color: c.ink, letterSpacing };
  return {

  /** Marketing-free hero, e.g. "Good evening." */
  displayXL: {
    ...base,
    fontFamily: fontFamily.display,
    fontSize: 40,
    lineHeight: 44,
    color: c.inkStrong,
    letterSpacing: -0.4,
  },
  displayL: {
    ...base,
    fontFamily: fontFamily.display,
    fontSize: 32,
    lineHeight: 37,
    color: c.inkStrong,
    letterSpacing: -0.3,
  },
  /** Session titles. */
  display: {
    ...base,
    fontFamily: fontFamily.display,
    fontSize: 27,
    lineHeight: 32,
    color: c.inkStrong,
  },
  displayS: {
    ...base,
    fontFamily: fontFamily.display,
    fontSize: 22,
    lineHeight: 27,
    color: c.inkStrong,
  },
  /** Player countdown. Monospaced-feeling via tabular figures. */
  timerXL: {
    ...base,
    fontFamily: fontFamily.display,
    fontSize: 76,
    lineHeight: 82,
    color: c.inkStrong,
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  timerL: {
    ...base,
    fontFamily: fontFamily.display,
    fontSize: 52,
    lineHeight: 58,
    color: c.inkStrong,
    fontVariant: ['tabular-nums'],
  },
  title: {
    ...base,
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 19,
    lineHeight: 25,
  },
  titleS: {
    ...base,
    fontFamily: fontFamily.sansMedium,
    fontSize: 16,
    lineHeight: 22,
  },
  body: {
    ...base,
    fontFamily: fontFamily.sans,
    fontSize: 16,
    lineHeight: 25,
  },
  bodyS: {
    ...base,
    fontFamily: fontFamily.sans,
    fontSize: 15,
    lineHeight: 23,
  },
  label: {
    ...base,
    fontFamily: fontFamily.sansMedium,
    fontSize: 15,
    lineHeight: 20,
  },
  labelS: {
    ...base,
    fontFamily: fontFamily.sans,
    fontSize: 13,
    lineHeight: 18,
    color: c.inkMuted,
  },
  overline: {
    ...base,
    fontFamily: fontFamily.sansMedium,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: c.inkMuted,
  },
  caption: {
    ...base,
    fontFamily: fontFamily.sans,
    fontSize: 12,
    lineHeight: 16,
    color: c.inkMuted,
  },
  };
}

const lightType = buildType(paletteFor('light'));
const darkType = buildType(paletteFor('dark'));

/** Resolves to the active palette's type record on every property read. */
export const type = new Proxy({} as Record<TypeToken, TypeStyle>, {
  get: (_target, key) =>
    (activeScheme() === 'dark' ? darkType : lightType)[key as TypeToken],
  has: (_target, key) => key in lightType,
  ownKeys: () => Reflect.ownKeys(lightType),
  getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
});

/** Text that sits on the accent surface. */
export const onDark = new Proxy({} as TypeStyle, {
  get: () => ({ color: paletteFor(activeScheme()).inkOnDark }),
});

export const typography = { fontFamily, fontFallback, type, onDark } as const;
