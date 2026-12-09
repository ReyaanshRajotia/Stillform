/**
 * Stillform design tokens.
 *
 * Sober-luxury warm paper + botanical greens. No gradients, no glassmorphism.
 * Two layers:
 *  1. Ramps (`paper`, `sage`, `ink`, `clay`, `spruce`) — raw editorial material.
 *  2. Semantic aliases (`colors.*`) — everything components are allowed to use.
 *
 * Components read semantic tokens. Ramps exist so illustrations, progress
 * geometry and quiet states can be tuned without inventing new colors.
 */

/* -------------------------------------------------------------------------- */
/* Ramps                                                                      */
/* -------------------------------------------------------------------------- */

/** Warm paper / beige. The room the app lives in. */
export const paper = {
  0: '#FDFBF6',
  1: '#FCFAF5',
  2: '#F8F4EB',
  3: '#F4F0E7',
  4: '#EEE8DB',
  5: '#E8E2D4',
  6: '#DFD8C7',
  7: '#D6D0C2',
  8: '#C4BCA9',
  9: '#A99F8B',
  10: '#8A8171',
} as const;

/** Botanical green. Primary accent family. */
export const sage = {
  0: '#F2F5F0',
  1: '#E5EDE1',
  2: '#DDE6D8',
  3: '#CBDAC5',
  4: '#B0C4AC',
  5: '#93AC92',
  6: '#78927A',
  7: '#5F7A64',
  8: '#4A6650',
  9: '#395342',
  10: '#2C4133',
  11: '#1F2E24',
} as const;

/** Cool green-grey. Secondary botanical accent, side markers, quiet chips. */
export const spruce = {
  1: '#E4EAE4',
  2: '#CFD9CF',
  3: '#AFBEAE',
  4: '#8C9E8B',
  5: '#6E816D',
  6: '#546554',
  7: '#3F4C3F',
} as const;

/** Mossy ink. Text and linework. */
export const ink = {
  3: '#8C948A',
  5: '#687168',
  7: '#3D4941',
  9: '#26322A',
  10: '#1A231D',
} as const;

/** Warm clay. Caution, modification cues, side-right geometry. Never alarming. */
export const clay = {
  1: '#F3E4DA',
  2: '#E7CBBB',
  3: '#D3A88F',
  4: '#C08D6F',
  5: '#B7795E',
  6: '#9C6047',
  7: '#7E4C38',
} as const;

/* -------------------------------------------------------------------------- */
/* Semantic colors                                                            */
/* -------------------------------------------------------------------------- */

export const colors = {
  /** Page background. Warm beige. */
  canvas: paper[3],
  /** Raised cards and sheets. */
  surface: paper[1],
  /** Highest surface — modals, player sheet. */
  surfaceRaised: paper[0],
  /** Secondary panel / inactive progress. */
  surfaceMuted: paper[5],
  /** Inset wells, unselected tracks, illustration backplates. */
  surfaceSunken: paper[4],
  /** Dark surface for inverted blocks (rare, e.g. summary ribbon). */
  surfaceInverse: sage[9],

  /** Rules and dividers. */
  line: paper[7],
  lineStrong: paper[8],

  /** Primary accent + active state. */
  sage: sage[6],
  sageDeep: sage[9],
  /** Pale selection fills. */
  sagePale: sage[2],
  sageTint: sage[1],
  sageWash: sage[0],

  /** Main text. */
  ink: ink[9],
  inkMuted: ink[5],
  inkFaint: ink[3],
  inkOnDark: paper[1],

  /** Caution / modification only. */
  warmClay: clay[5],
} as const;

/** Purpose-named aliases so screens never hard-code a ramp step. */
export const semantic = {
  bg: {
    canvas: paper[3],
    surface: paper[1],
    raised: paper[0],
    muted: paper[5],
    sunken: paper[4],
    inverse: sage[9],
    selected: sage[2],
    selectedSoft: sage[1],
    caution: clay[1],
  },
  text: {
    primary: ink[9],
    secondary: ink[5],
    tertiary: ink[3],
    display: ink[10],
    onAccent: paper[1],
    accent: sage[9],
    accentSoft: sage[7],
    caution: clay[6],
    inverse: paper[1],
  },
  border: {
    subtle: paper[7],
    strong: paper[8],
    accent: sage[6],
    selected: sage[7],
    caution: clay[3],
    focus: sage[8],
  },
  action: {
    primary: sage[9],
    primaryPressed: sage[10],
    primaryDisabled: paper[8],
    secondary: paper[1],
    secondaryBorder: paper[8],
    ghost: 'transparent',
  },
  state: {
    running: sage[6],
    runningSoft: sage[1],
    paused: paper[8],
    pausedSoft: paper[5],
    pausedText: ink[7],
    transitioning: sage[4],
    transitioningSoft: sage[0],
    preparing: clay[4],
    preparingSoft: clay[1],
    completed: sage[8],
    warning: clay[5],
    warningBg: clay[1],
  },
  /** Side markers are hue-differentiated *and* always labelled in text. */
  side: {
    left: sage[7],
    leftSoft: sage[1],
    right: spruce[5],
    rightSoft: spruce[1],
  },
  /** Progress geometry: quiet, ordered, never a "heat" scale. */
  chart: [sage[9], sage[8], sage[7], sage[6], sage[5], sage[4]] as const,
  /** Illustration-only palette (artwork, not chrome). */
  art: {
    body: paper[5],
    bodyShade: paper[6],
    bodyHighlight: paper[2],
    limb: paper[1],
    outline: sage[9],
    outlineSoft: spruce[4],
    joint: sage[7],
    ground: paper[8],
    pathHint: clay[4],
    breathRing: sage[6],
    breathRingSoft: sage[2],
    contact: clay[5],
    backplate: paper[2],
    /**
     * The clothed trainer. Muted, warm and sober: skin reads as clay-tinted
     * paper, the top is sage-tinted deep teal, the shorts charcoal. Far limbs
     * use the shade steps so front/back separation is tonal, never outlined
     * harder.
     */
    skin: '#D9A986',
    skinShade: '#C08D6F',
    hair: '#33291F',
    top: '#446A6E',
    topShade: '#38585C',
    shorts: '#3A423E',
    shortsShade: '#2F3632',
    shoe: '#4A5A50',
    shoeShade: '#39463D',
    sock: paper[1],
  },
} as const;

export type ColorToken = keyof typeof colors;

/* -------------------------------------------------------------------------- */
/* Spacing, radius, layout                                                    */
/* -------------------------------------------------------------------------- */

/** 4px scale. */
export const spacing = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  7: 28,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
  20: 80,
} as const;

export const radius = {
  xsmall: 8,
  small: 12,
  card: 18,
  large: 24,
  sheet: 28,
  /** Pills only. */
  pill: 999,
  circle: 9999,
} as const;

export const layout = {
  /** Minimum touch target. */
  minTouchTarget: 44,
  /** Minimum touch target for the primary player control. */
  primaryTouchTarget: 72,
  screenPadding: 20,
  /** Keeps editorial line length readable on tablets. */
  maxContentWidth: 560,
  tabBarHeight: 56,
  hairline: 1,
} as const;

/** Warm-tinted shadows. Depth is a whisper, never a drop shadow. */
export const shadow = {
  none: {},
  card: {
    shadowColor: ink[9],
    shadowOpacity: 0.05,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  sheet: {
    shadowColor: ink[9],
    shadowOpacity: 0.08,
    shadowRadius: 32,
    shadowOffset: { width: 0, height: -6 },
    elevation: 8,
  },
  raised: {
    shadowColor: ink[9],
    shadowOpacity: 0.07,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 5,
  },
} as const;

export const opacity = {
  disabled: 0.4,
  muted: 0.6,
  quiet: 0.72,
  overlay: 0.32,
  breathMin: 0.35,
} as const;

export const stroke = {
  hairline: 1,
  guide: 2,
  limb: 6,
  pose: 7,
  torso: 9,
  strong: 3,
} as const;

/* -------------------------------------------------------------------------- */
/* Motion                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Durations are guidance for *instructions*, never for timing correctness.
 * The session timer never reads from this file.
 */
export const duration = {
  instant: 100,
  quick: 180,
  base: 300,
  calm: 480,
  slow: 720,
  /** Transition buffer between intervals — mirrors interval.transitionSeconds. */
  transition: 5000,
  /** "Get into position" preparation — mirrors interval.preparationSeconds. */
  preparation: 3000,
} as const;

/** Bezier control points; converted to `Easing.bezier(...)` at the call site. */
export const easing = {
  /** Default for UI state change. */
  standard: [0.32, 0.72, 0, 1],
  /** Symmetric, for pose loops. */
  inOut: [0.42, 0, 0.58, 1],
  /** Slow drift, for breath pulses. */
  breath: [0.37, 0, 0.63, 1],
  /** Settles without overshoot. */
  decelerate: [0.16, 1, 0.3, 1],
} as const;

export const illustrationMotion = {
  /** Static holds: barely-there breath pulse. */
  holdPulseMs: 5600,
  holdPulseScale: 0.012,
  /** Dynamic movements: readable, non-ballistic keyframe loop. */
  dynamicLoopMs: 6400,
  /** Slowest allowed loop so a movement never reads as bouncing. */
  minLoopMs: 3000,
  maxLoopMs: 8000,
  /** Increase this to make every loop calmer globally. */
  calmFactor: 1,
} as const;

export const theme = {
  paper,
  sage,
  spruce,
  ink,
  clay,
  colors,
  semantic,
  spacing,
  radius,
  layout,
  shadow,
  opacity,
  stroke,
  duration,
  easing,
  illustrationMotion,
} as const;

export type Theme = typeof theme;
