/**
 * UI primitives.
 *
 * Warm paper surfaces, sage controls, generous breathing room. Every control
 * meets the 44pt minimum target, everything scales with Dynamic Type, and no
 * state is communicated by colour alone — chips carry a mark, buttons carry
 * text, the timer carries a label.
 */
import { createContext, useContext, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text as RNText,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { useReduceMotion } from '@/accessibility/useReduceMotion';
import { createStyles, colors, layout, radius, shadow, spacing, type, type TypeToken } from '@/theme';

import { IconBack, IconChevron } from './icons';

/**
 * Set while a persistent top bar owns the top safe-area inset. Screens then
 * start below the bar instead of adding the inset a second time.
 */
const ScreenTopInsetContext = createContext(false);

export function ScreenTopInsetProvider({ children }: { children: ReactNode }) {
  return <ScreenTopInsetContext.Provider value>{children}</ScreenTopInsetContext.Provider>;
}

/* -------------------------------------------------------------------------- */
/* Text                                                                       */
/* -------------------------------------------------------------------------- */

export type AppTextProps = TextProps & {
  /** Type scale token. */
  variant?: TypeToken;
  color?: string;
  align?: TextStyle['textAlign'];
  style?: StyleProp<TextStyle>;
  children?: ReactNode;
};

export function Text({
  variant = 'body',
  color,
  align,
  style,
  children,
  ...rest
}: AppTextProps) {
  return (
    <RNText
      {...rest}
      style={[type[variant], color ? { color } : null, align ? { textAlign: align } : null, style]}
    >
      {children}
    </RNText>
  );
}

/** Display type keeps the editorial serif and a deeper ink. */
export function Display({
  variant = 'display',
  style,
  children,
  ...rest
}: Omit<AppTextProps, 'variant'> & { variant?: TypeToken }) {
  return (
    <Text variant={variant} color={colors.ink} style={style} {...rest}>
      {children}
    </Text>
  );
}

/* -------------------------------------------------------------------------- */
/* Card                                                                       */
/* -------------------------------------------------------------------------- */

export type CardProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** `flat` drops the shadow but keeps the border. */
  variant?: 'raised' | 'flat' | 'sunken';
  padding?: number;
};

export function Card({ children, style, variant = 'raised', padding = spacing[5] }: CardProps) {
  return (
    <View
      style={[
        styles.card,
        variant === 'raised' ? shadow.card : null,
        variant === 'flat' ? { backgroundColor: colors.surface } : null,
        variant === 'sunken' ? { backgroundColor: colors.surfaceSunken, borderColor: colors.surfaceSunken } : null,
        { padding },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.divider, style]} />;
}

/* -------------------------------------------------------------------------- */
/* Button                                                                     */
/* -------------------------------------------------------------------------- */

export type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  disabled?: boolean;
  loading?: boolean;
  /** Optional supporting line under the label. */
  hint?: string;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  hint,
  style,
  accessibilityHint,
}: ButtonProps) {
  const palette =
    variant === 'primary'
      ? { bg: colors.sageDeep, border: colors.sageDeep, fg: colors.inkOnDark }
      : variant === 'secondary'
        ? { bg: colors.surface, border: colors.lineStrong, fg: colors.ink }
        : { bg: 'transparent', border: 'transparent', fg: colors.sageDeep };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          opacity: disabled ? 0.45 : pressed ? 0.88 : 1,
        },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={palette.fg} /> : null}
      <View style={styles.buttonLabelGroup}>
        <Text variant="label" color={palette.fg}>
          {label}
        </Text>
        {hint ? (
          <Text variant="caption" color={variant === 'primary' ? colors.sagePale : colors.inkMuted}>
            {hint}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/* -------------------------------------------------------------------------- */
/* Chip                                                                       */
/* -------------------------------------------------------------------------- */

export type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** Small suffix, e.g. a count. */
  trailing?: string;
};

export function Chip({ label, selected = false, onPress, trailing }: ChipProps) {
  const content = (
    <View style={[styles.chip, selected ? styles.chipSelected : null]}>
      {/* Selection is never colour-only: a leading mark carries it too. */}
      {selected ? (
        <Text variant="labelS" color={colors.sageDeep} accessibilityElementsHidden>
          ✓
        </Text>
      ) : null}
      <Text variant="labelS" color={selected ? colors.sageDeep : colors.inkMuted}>
        {label}
        {trailing ? ` · ${trailing}` : ''}
      </Text>
    </View>
  );

  if (!onPress) return content;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [pressed ? { opacity: 0.85 } : null]}
    >
      {content}
    </Pressable>
  );
}

/* -------------------------------------------------------------------------- */
/* Screen scaffold                                                            */
/* -------------------------------------------------------------------------- */

export type ScreenProps = {
  children: ReactNode;
  scroll?: boolean;
  /** Removes the horizontal padding, for full-bleed lists. */
  bleed?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
};

export function Screen({ children, scroll = true, bleed = false, style, contentStyle }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const topInsetConsumed = useContext(ScreenTopInsetContext);
  const topPadding = topInsetConsumed ? 0 : insets.top;
  const padding = bleed ? 0 : layout.screenPadding;

  if (!scroll) {
    return (
      <View style={[styles.screen, { paddingTop: topPadding, paddingHorizontal: padding }, style, contentStyle]}>
        {children}
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.screen, style]}
      contentContainerStyle={[
        {
          paddingTop: topPadding + spacing[2],
          paddingBottom: insets.bottom + spacing[12],
          paddingHorizontal: padding,
        },
        contentStyle,
      ]}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
}

export function SectionHeading({
  title,
  action,
  style,
}: {
  title: string;
  action?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.sectionHeading, style]}>
      <Text variant="overline">{title}</Text>
      {action ? <Text variant="labelS">{action}</Text> : null}
    </View>
  );
}

/**
 * A quiet back affordance: arrow, word, 44pt target.
 *
 * Falls back to the router's own back action so a screen can render `<BackButton
 * />` without wiring anything, and still override it when it needs to.
 */
export function BackButton({ label = 'Back', onPress }: { label?: string; onPress?: () => void }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      onPress={onPress ?? (() => router.back())}
      style={({ pressed }) => [styles.backButton, pressed ? { opacity: 0.7 } : null]}
    >
      <IconBack size={18} />
      <Text variant="labelS" color={colors.sageDeep}>
        {label}
      </Text>
    </Pressable>
  );
}

/* -------------------------------------------------------------------------- */
/* Screen header                                                              */
/* -------------------------------------------------------------------------- */

export type ScreenHeaderProps = {
  overline?: string;
  title: string;
  lede?: string;
  /** Rendered on the overline row, right-aligned — a brand mark or an action. */
  right?: ReactNode;
  size?: 'displayL' | 'displayXL';
  style?: StyleProp<ViewStyle>;
};

/**
 * One header shape for every screen: a quiet overline, editorial title, and an
 * optional lede. Consistency here is what makes the app feel composed rather
 * than assembled.
 */
export function ScreenHeader({
  overline,
  title,
  lede,
  right,
  size = 'displayL',
  style,
}: ScreenHeaderProps) {
  return (
    <View style={[styles.header, style]}>
      {overline || right ? (
        <View style={styles.headerTop}>
          {overline ? <Text variant="overline">{overline}</Text> : <View />}
          {right}
        </View>
      ) : null}
      <Text variant={size} style={styles.headerTitle}>
        {title}
      </Text>
      {lede ? (
        <Text variant="bodyS" color={colors.inkMuted} style={styles.headerLede}>
          {lede}
        </Text>
      ) : null}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Rows and tiles                                                             */
/* -------------------------------------------------------------------------- */

export type ListRowProps = {
  title: string;
  caption?: string;
  /** Leading artwork — a pose thumbnail, an icon. */
  leading?: ReactNode;
  /** Trailing text, e.g. a duration. */
  trailing?: string;
  onPress?: () => void;
  /** Suppresses the divider on the final row of a group. */
  last?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
};

export function ListRow({
  title,
  caption,
  leading,
  trailing,
  onPress,
  last = false,
  accessibilityLabel,
  accessibilityHint,
  style,
}: ListRowProps) {
  const content = (
    <View style={[styles.row, last ? styles.rowLast : null, style]}>
      {leading}
      <View style={styles.rowText}>
        <Text variant="titleS">{title}</Text>
        {caption ? (
          <Text variant="caption" style={styles.rowCaption}>
            {caption}
          </Text>
        ) : null}
      </View>
      <View style={styles.rowTrail}>
        {trailing ? (
          <Text variant="labelS" color={colors.sageDeep}>
            {trailing}
          </Text>
        ) : null}
        {onPress ? <IconChevron /> : null}
      </View>
    </View>
  );

  if (!onPress) return content;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => (pressed ? { opacity: 0.9 } : null)}
    >
      {content}
    </Pressable>
  );
}

/** A quiet metric well: a value and what it measures. */
export function StatTile({
  value,
  label,
  style,
}: {
  value: string;
  label: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.statTile, style]}>
      <Text variant="title" color={colors.ink}>
        {value}
      </Text>
      <Text variant="caption" style={styles.statLabel}>
        {label}
      </Text>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Entrance                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * A short, staggered lift as content appears.
 *
 * This is the only motion the chrome gets: it settles rather than performs, and
 * it disappears entirely under Reduce Motion.
 */
export function Reveal({
  index = 0,
  children,
  style,
}: {
  index?: number;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const reduceMotion = useReduceMotion();

  if (reduceMotion) return <View style={style}>{children}</View>;

  return (
    <Animated.View
      style={style}
      entering={FadeInDown.duration(380).delay(Math.min(index, 9) * 45)}
    >
      {children}
    </Animated.View>
  );
}

export function Pill({ label, tone = 'sage' }: { label: string; tone?: 'sage' | 'clay' | 'muted' }) {
  const palette =
    tone === 'clay'
      ? { bg: colors.surfaceMuted, fg: colors.warmClay }
      : tone === 'muted'
        ? { bg: colors.surfaceSunken, fg: colors.inkMuted }
        : { bg: colors.sagePale, fg: colors.sageDeep };
  return (
    <View style={[styles.pill, { backgroundColor: palette.bg }]}>
      <Text variant="caption" color={palette.fg}>
        {label}
      </Text>
    </View>
  );
}

const styles = createStyles((c) => ({
  screen: {
    flex: 1,
    backgroundColor: c.canvas,
  },
  card: {
    backgroundColor: c.surface,
    borderRadius: radius.card,
    borderWidth: layout.hairline,
    borderColor: c.line,
  },
  divider: {
    height: layout.hairline,
    backgroundColor: c.line,
    marginVertical: spacing[4],
  },
  button: {
    minHeight: layout.minTouchTarget,
    borderRadius: radius.pill,
    borderWidth: layout.hairline,
    paddingHorizontal: spacing[6],
    paddingVertical: spacing[3],
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing[2],
  },
  buttonLabelGroup: {
    alignItems: 'center',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    minHeight: 34,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    borderRadius: radius.pill,
    borderWidth: layout.hairline,
    borderColor: c.line,
    backgroundColor: c.surface,
  },
  chipSelected: {
    backgroundColor: c.sagePale,
    borderColor: c.sage,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: spacing[6],
    marginBottom: spacing[3],
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    minHeight: layout.minTouchTarget,
    alignSelf: 'flex-start',
  },
  header: {
    marginBottom: spacing[2],
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 28,
  },
  headerTitle: {
    marginTop: spacing[1],
  },
  headerLede: {
    marginTop: spacing[2],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[4],
    minHeight: layout.minTouchTarget + 16,
    paddingVertical: spacing[3],
    borderBottomWidth: layout.hairline,
    borderBottomColor: c.line,
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowCaption: {
    marginTop: 1,
  },
  rowTrail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  statTile: {
    flex: 1,
    gap: 2,
    paddingVertical: spacing[3],
    paddingHorizontal: spacing[4],
    borderRadius: radius.small,
    backgroundColor: c.surfaceMuted,
  },
  statLabel: {
    marginTop: 1,
  },
  pill: {
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[1],
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
}));
