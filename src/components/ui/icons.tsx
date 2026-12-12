/**
 * Icons.
 *
 * Drawn in-house on a 24×24 grid with a single stroke weight and round joins —
 * the same linework language as the pose illustrations, so navigation, controls
 * and artwork read as one system. No generic fitness glyph grid, no icon font:
 * adding an icon is adding a path here.
 *
 * Every icon takes an explicit `color`; nothing hard-codes a token, so the same
 * path can be drawn in sage on paper or in paper on sage.
 */
import type { ColorValue } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { colors } from '@/theme';

export type IconProps = {
  size?: number;
  /** Accepts a token or a platform colour, so navigation can pass its own. */
  color?: ColorValue;
  /** Stroke weight. Fills ignore it. */
  weight?: number;
};

const STROKE = 1.6;

/* -------------------------------------------------------------------------- */
/* Navigation                                                                 */
/* -------------------------------------------------------------------------- */

/** Today — a sun clearing the horizon. */
export function IconToday({ size = 24, color = colors.ink, weight = STROKE }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 18.2H21"
        stroke={color}
        strokeWidth={weight}
        strokeLinecap="round"
      />
      <Path
        d="M6.6 18.2a5.4 5.4 0 0 1 10.8 0"
        stroke={color}
        strokeWidth={weight}
        strokeLinecap="round"
      />
      <Path
        d="M12 4.2v2.4M5.9 8.6l1.7 1.7M18.1 8.6l-1.7 1.7"
        stroke={color}
        strokeWidth={weight}
        strokeLinecap="round"
      />
    </Svg>
  );
}

/** Sessions — a queue of intervals, longest to shortest. */
export function IconSessions({ size = 24, color = colors.ink, weight = STROKE }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="4.4" width="18" height="4.4" rx="2.2" stroke={color} strokeWidth={weight} />
      <Rect x="3" y="11.1" width="12.4" height="4.4" rx="2.2" stroke={color} strokeWidth={weight} />
      <Rect x="3" y="17.8" width="7.6" height="4" rx="2" stroke={color} strokeWidth={weight} />
    </Svg>
  );
}

/** Mobility — a body folding toward the floor. */
export function IconMobility({ size = 24, color = colors.ink, weight = STROKE }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="16.4" cy="6.2" r="2.5" stroke={color} strokeWidth={weight} />
      <Path
        d="M15.6 9.1c-3.6 1.4-6.4 4-7.6 8.3"
        stroke={color}
        strokeWidth={weight}
        strokeLinecap="round"
      />
      <Path d="M3.4 20.4h17.2" stroke={color} strokeWidth={weight} strokeLinecap="round" />
    </Svg>
  );
}

/** Progress — a gentle ascent, not a scoreboard. */
export function IconProgress({ size = 24, color = colors.ink, weight = STROKE }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3.6 17.6 9 12.4l4.4 3 7-8.2"
        stroke={color}
        strokeWidth={weight}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx="3.6" cy="17.6" r="1.3" fill={color} />
      <Circle cx="20.4" cy="7.2" r="1.7" fill={color} />
    </Svg>
  );
}

/** Profile — a person. */
export function IconProfile({ size = 24, color = colors.ink, weight = STROKE }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="8" r="3.4" stroke={color} strokeWidth={weight} />
      <Path
        d="M4.6 20.6c.7-4.7 3.7-6.5 7.4-6.5s6.7 1.8 7.4 6.5"
        stroke={color}
        strokeWidth={weight}
        strokeLinecap="round"
      />
    </Svg>
  );
}

/* -------------------------------------------------------------------------- */
/* Marks and controls                                                         */
/* -------------------------------------------------------------------------- */

/** The brand mark: a leaf, still. */
export function IconLeaf({ size = 24, color = colors.sageDeep, weight = STROKE }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3.4c6.4 3.4 8.4 9.8 0 17.2-8.4-7.4-6.4-13.8 0-17.2Z"
        stroke={color}
        strokeWidth={weight}
        strokeLinejoin="round"
      />
      <Path
        d="M12 7v13.6M12 12.4 8.7 10M12 16.2l3.3-2.4"
        stroke={color}
        strokeWidth={weight}
        strokeLinecap="round"
      />
    </Svg>
  );
}

/** Arrow — the quiet "open it" mark inside a primary pill. */
export function IconArrowRight({ size = 16, color = colors.ink, weight = 1.8 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 12h14M13 6l6 6-6 6"
        stroke={color}
        strokeWidth={weight}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Breath — one slow exhale, drawn as an undulating line. */
export function IconBreath({ size = 88, color = colors.sage, weight = STROKE }: IconProps) {
  return (
    <Svg width={size} height={Math.round(size * 0.41)} viewBox="0 0 88 36" fill="none">
      <Path
        d="M2 24c12 0 16-16 28-16s16 20 28 20 16-16 28-16"
        stroke={color}
        strokeWidth={weight}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function IconChevron({ size = 20, color = colors.inkFaint, weight = STROKE }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9.6 5.6 16 12l-6.4 6.4"
        stroke={color}
        strokeWidth={weight}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function IconPlay({ size = 24, color = colors.inkOnDark }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M8.4 5.2 19.2 12 8.4 18.8 8.4 5.2Z" fill={color} />
    </Svg>
  );
}

export function IconPause({ size = 24, color = colors.inkOnDark }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="7.6" y="5.4" width="3.2" height="13.2" rx="1.6" fill={color} />
      <Rect x="13.2" y="5.4" width="3.2" height="13.2" rx="1.6" fill={color} />
    </Svg>
  );
}

/** Back — reopen the previous interval. */
export function IconSkipBack({ size = 24, color = colors.ink }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M6.4 5.6v12.8" stroke={color} strokeWidth={STROKE} strokeLinecap="round" />
      <Path d="M18.8 5.4 9.4 12l9.4 6.6V5.4Z" fill={color} />
    </Svg>
  );
}

/** Skip — move to the next interval. */
export function IconSkipForward({ size = 24, color = colors.ink }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M17.6 5.6v12.8" stroke={color} strokeWidth={STROKE} strokeLinecap="round" />
      <Path d="M5.2 5.4 14.6 12l-9.4 6.6V5.4Z" fill={color} />
    </Svg>
  );
}

export function IconPlus({ size = 18, color = colors.ink, weight = STROKE }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="8.6" stroke={color} strokeWidth={weight} />
      <Path
        d="M12 8.2v7.6M8.2 12h7.6"
        stroke={color}
        strokeWidth={weight}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function IconClose({ size = 20, color = colors.inkMuted, weight = STROKE }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M7 7l10 10M17 7 7 17"
        stroke={color}
        strokeWidth={weight}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function IconBack({ size = 20, color = colors.ink, weight = STROKE }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M19 12H5.4M11.4 5.8 5.2 12l6.2 6.2"
        stroke={color}
        strokeWidth={weight}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function IconClock({ size = 16, color = colors.inkFaint, weight = STROKE }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="8.6" stroke={color} strokeWidth={weight} />
      <Path
        d="M12 7.4V12l3.2 2"
        stroke={color}
        strokeWidth={weight}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function IconCheck({ size = 16, color = colors.sageDeep, weight = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5.4 12.8 9.8 17.2 18.6 6.8"
        stroke={color}
        strokeWidth={weight}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Menu — three quiet rules, the width of the wordmark. */
export function IconMenu({ size = 24, color = colors.ink, weight = STROKE }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 7h16M4 12h12M4 17h16"
        stroke={color}
        strokeWidth={weight}
        strokeLinecap="round"
      />
    </Svg>
  );
}

/** Settings — two sliders, tuned rather than toggled. */
export function IconSettings({ size = 24, color = colors.ink, weight = STROKE }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4 8h8M17 8h3M4 16h3M12 16h8" stroke={color} strokeWidth={weight} strokeLinecap="round" />
      <Circle cx={15} cy={8} r={2.2} stroke={color} strokeWidth={weight} />
      <Circle cx={9.5} cy={16} r={2.2} stroke={color} strokeWidth={weight} />
    </Svg>
  );
}

/**
 * Icon geometry keyed by route, so the tab bar and any future navigation
 * surface resolve the same mark from one place.
 */
export const tabIcons = {
  index: IconToday,
  sessions: IconSessions,
  workouts: IconMobility,
  progress: IconProgress,
  profile: IconProfile,
} as const;
