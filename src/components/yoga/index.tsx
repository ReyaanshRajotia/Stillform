/**
 * Yoga surfaces.
 *
 * Everything a Yoga screen needs, built from the same primitives as the rest of
 * the app so the new area reads as part of the product rather than a section
 * bolted on. Two rules are load-bearing here:
 *
 *  1. **No generic silhouette.** When a movement's visual is not approved yet,
 *     `PendingVisual` draws an explicit line-frame state that says so. It never
 *     falls back to a person shape, because a generic figure is exactly what
 *     made an earlier version of this app look like the artwork did not exist.
 *  2. **No state is carried by colour alone.** Every chip, cell and option
 *     carries a word, a mark or a label; the palette only reinforces it.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';

import { PoseStage } from '@/components/movement/PoseStage';
import {
  Button,
  Card,
  Chip,
  Divider,
  ListRow,
  Pill,
  SectionHeading,
  Text,
} from '@/components/ui';
import type { Exercise } from '@/domain/content';
import type {
  YogaBreath,
  YogaComfort,
  YogaCompletion,
  YogaDay,
  YogaDayStatus,
  YogaFeedback,
  YogaProgram,
  YogaProgramState,
  YogaRecommendation,
  YogaStability,
  YogaVariant,
} from '@/domain/yoga';
import { colors, layout, radius, spacing } from '@/theme';

import type { AsanaLibraryEntry } from '@/services/yogaService';
import type { DayReadiness } from '@/services/yogaService';

/* -------------------------------------------------------------------------- */
/* Pending visual                                                             */
/* -------------------------------------------------------------------------- */

/**
 * The explicit "not approved yet" state.
 *
 * A dashed frame on the plate, the movement's own name, and a sentence that
 * says what is happening. Deliberately not a figure: an unavailable asset must
 * look unavailable.
 */
export function PendingVisual({
  width,
  label = 'Visual in preparation',
  height,
  style,
}: {
  width: number;
  label?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${label}. The illustration for this movement is still being reviewed, so it is not shown.`}
      style={[styles.pendingPlate, { width, height: height ?? width * 1.1 }, style]}
    >
      <View style={styles.pendingFrame} />
      <Text variant="caption" color={colors.inkMuted} align="center">
        {label}
      </Text>
      <Text variant="caption" color={colors.inkFaint} align="center" style={styles.pendingHint}>
        Reviewed artwork is required before this movement can be practised.
      </Text>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Day calendar                                                               */
/* -------------------------------------------------------------------------- */

export type DayVisualStatus =
  | 'upcoming'
  | 'current'
  | 'completed'
  | 'repeated'
  | 'recovery'
  | 'stopped'
  | 'hold';

export const DAY_STATUS_LABEL: Record<DayVisualStatus, string> = {
  upcoming: 'Upcoming',
  current: 'Recommended next',
  completed: 'Completed',
  repeated: 'Repeated',
  recovery: 'Review day',
  stopped: 'Stopped early',
  hold: 'Paused for safety',
};

/** A word, not a colour: each state is legible without sight of the palette. */
export const DAY_STATUS_MARK: Record<DayVisualStatus, string> = {
  upcoming: '·',
  current: '→',
  completed: '✓',
  repeated: '↻',
  recovery: '~',
  stopped: '×',
  hold: '!',
};

export function dayVisualStatus(
  day: YogaDay,
  recordStatus: YogaDayStatus | undefined,
  currentDayNumber: number,
  safetyHoldActive: boolean,
): DayVisualStatus {
  if (safetyHoldActive && day.dayNumber === currentDayNumber) return 'hold';
  if (recordStatus === 'completed') return 'completed';
  if (recordStatus === 'repeated') return 'repeated';
  if (recordStatus === 'recovery') return 'recovery';
  if (recordStatus === 'stopped') return 'stopped';
  if (day.dayNumber === currentDayNumber) return 'current';
  if (day.kind === 'recovery') return 'recovery';
  return 'upcoming';
}

export function ProgramCalendar({
  program,
  state,
  onSelect,
}: {
  program: YogaProgram;
  state: YogaProgramState;
  onSelect: (dayNumber: number) => void;
}) {
  return (
    <View style={styles.calendar}>
      {program.days.map((day) => {
        const record = state.days.find((candidate) => candidate.dayNumber === day.dayNumber);
        const status = dayVisualStatus(
          day,
          record?.status,
          state.currentDayNumber,
          state.safetyHold.active,
        );
        return (
          <DayCell
            key={day.dayNumber}
            dayNumber={day.dayNumber}
            status={status}
            onPress={() => onSelect(day.dayNumber)}
          />
        );
      })}
    </View>
  );
}

function DayCell({
  dayNumber,
  status,
  onPress,
}: {
  dayNumber: number;
  status: DayVisualStatus;
  onPress: () => void;
}) {
  const active = status === 'current' || status === 'hold';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Day ${dayNumber}, ${DAY_STATUS_LABEL[status]}`}
      accessibilityHint="Opens this day"
      onPress={onPress}
      style={({ pressed }) => [
        styles.dayCell,
        active ? styles.dayCellActive : null,
        status === 'recovery' ? styles.dayCellReview : null,
        pressed ? { opacity: 0.8 } : null,
      ]}
    >
      <Text variant="labelS" color={active ? colors.inkOnDark : colors.ink}>
        {dayNumber}
      </Text>
      <Text
        variant="caption"
        color={active ? colors.inkOnDark : colors.inkMuted}
        accessibilityElementsHidden
      >
        {DAY_STATUS_MARK[status]}
      </Text>
    </Pressable>
  );
}

/** The legend, so the marks in the grid are never a code the user must guess. */
export function CalendarLegend() {
  const shown: DayVisualStatus[] = ['current', 'completed', 'repeated', 'recovery', 'upcoming'];
  return (
    <View style={styles.legend}>
      {shown.map((status) => (
        <View key={status} style={styles.legendItem}>
          <Text variant="caption" color={colors.inkMuted} accessibilityElementsHidden>
            {DAY_STATUS_MARK[status]}
          </Text>
          <Text variant="caption" color={colors.inkMuted}>
            {DAY_STATUS_LABEL[status]}
          </Text>
        </View>
      ))}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Program card                                                               */
/* -------------------------------------------------------------------------- */

export function ProgramCard({
  program,
  state,
  recommendation,
  onPress,
  footnote,
}: {
  program: YogaProgram;
  state?: YogaProgramState | null;
  recommendation?: YogaRecommendation | null;
  onPress: () => void;
  footnote?: string;
}) {
  const enrolled = Boolean(state);
  return (
    <Card>
      <View style={styles.cardTop}>
        <View style={styles.cardHeading}>
          <Text variant="overline">{program.subtitle}</Text>
          <Text variant="title">{program.title}</Text>
        </View>
        <Pill label={enrolled ? 'Enrolled' : '30 days'} />
      </View>

      <Text variant="bodyS" color={colors.inkMuted} style={styles.cardBody}>
        {program.focus}
      </Text>

      {state ? (
        <Text variant="caption" color={colors.inkMuted} style={styles.cardMeta}>
          Day {Math.min(state.currentDayNumber, program.days.length)} of {program.days.length}
          {recommendation ? ` · ${recommendation.variant.replace('-', ' ')}` : ''}
        </Text>
      ) : null}

      {recommendation ? (
        <Text variant="bodyS" style={styles.cardBody}>
          {recommendation.explanation}
        </Text>
      ) : null}

      <Button
        label={enrolled ? 'Open program' : 'Review program'}
        onPress={onPress}
        variant={enrolled ? 'primary' : 'secondary'}
        hint={footnote}
        style={styles.cardAction}
        accessibilityHint={program.focus}
      />
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/* Variants                                                                   */
/* -------------------------------------------------------------------------- */

const VARIANT_TITLE: Record<YogaVariant, string> = {
  base: 'Base practice',
  repeat: 'Repeat, supported',
  recovery: 'Review & recovery',
  advance: 'Advance variation',
};

const VARIANT_HINT: Record<YogaVariant, string> = {
  base: 'The day as authored.',
  repeat: 'The same movements at a lower load.',
  recovery: 'Lower load, revisiting control and breath.',
  advance: 'One variable moved up: a longer hold, or one pose swapped.',
};

export function VariantRow({
  variant,
  readiness,
  recommended,
  onPress,
}: {
  variant: YogaVariant;
  readiness: DayReadiness;
  recommended: boolean;
  onPress?: () => void;
}) {
  return (
    <View style={styles.variantRow}>
      <View style={styles.variantText}>
        <View style={styles.variantTitleRow}>
          <Text variant="titleS">{VARIANT_TITLE[variant]}</Text>
          {recommended ? <Pill label="Recommended" /> : null}
          {!readiness.canStart ? <Pill label="Visual pending" tone="clay" /> : null}
        </View>
        <Text variant="caption" style={styles.variantHint}>
          {VARIANT_HINT[variant]} · {readiness.formattedDuration}
        </Text>
        {!readiness.canStart ? (
          <Text variant="caption" color={colors.warmClay} style={styles.variantHint}>
            This session cannot start until its artwork is approved.
          </Text>
        ) : null}
      </View>
      {onPress ? (
        <Button
          label="Begin"
          variant={recommended ? 'primary' : 'secondary'}
          disabled={!readiness.canStart}
          onPress={onPress}
          accessibilityHint={`${readiness.formattedDuration}. ${VARIANT_HINT[variant]}`}
        />
      ) : null}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Asana rows                                                                 */
/* -------------------------------------------------------------------------- */

export function AsanaRow({
  entry,
  onPress,
  last,
}: {
  entry: AsanaLibraryEntry;
  onPress: () => void;
  last?: boolean;
}) {
  const { exercise, node, lock } = entry;
  const levelLabel = `Level ${node.level}`;
  return (
    <ListRow
      title={exercise.title}
      caption={[
        node.sanskrit,
        levelLabel,
        lock.unlocked ? 'Available' : 'Locked',
      ]
        .filter(Boolean)
        .join(' · ')}
      trailing={lock.unlocked ? undefined : 'Locked'}
      onPress={onPress}
      last={last}
      accessibilityLabel={`${exercise.title}, ${levelLabel}, ${lock.unlocked ? 'available' : 'locked'}. ${lock.reason}`}
      accessibilityHint="Opens the movement"
    />
  );
}

/** The reason a pose is locked, or how it was earned. Never empty. */
export function LockReason({ lock }: { lock: AsanaLibraryEntry['lock'] }) {
  return (
    <View style={styles.lockBox}>
      <Text variant="overline">{lock.unlocked ? 'Unlocked' : 'Locked'}</Text>
      <Text variant="bodyS" style={styles.lockText}>
        {lock.reason}
      </Text>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Feedback                                                                   */
/* -------------------------------------------------------------------------- */

export type FeedbackDraft = {
  completion: YogaCompletion | null;
  effort: number;
  comfort: YogaComfort | null;
  stability: YogaStability | null;
  breath: YogaBreath | null;
  note: string;
};

export const EMPTY_FEEDBACK_DRAFT: FeedbackDraft = {
  completion: null,
  effort: 5,
  comfort: null,
  stability: null,
  breath: null,
  note: '',
};

export function draftIsComplete(draft: FeedbackDraft): boolean {
  return Boolean(draft.completion && draft.comfort && draft.stability && draft.breath);
}

/**
 * A radio group that works for a screen reader: each option announces its own
 * state, and the group has a label. Selection is marked with a word as well as
 * the palette.
 */
export function OptionGroup<T extends string>({
  label,
  help,
  options,
  value,
  onChange,
}: {
  label: string;
  help?: string;
  options: { value: T; label: string; hint?: string }[];
  value: T | null;
  onChange: (next: T) => void;
}) {
  return (
    <View style={styles.field} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Text variant="overline">{label}</Text>
      {help ? (
        <Text variant="caption" color={colors.inkMuted} style={styles.fieldHelp}>
          {help}
        </Text>
      ) : null}
      <View style={styles.optionWrap}>
        {options.map((option) => {
          const selected = value === option.value;
          return (
            <Chip
              key={option.value}
              label={option.label}
              selected={selected}
              onPress={() => onChange(option.value)}
            />
          );
        })}
      </View>
    </View>
  );
}

/**
 * Effort 1–10 as a stepper.
 *
 * Ten chips would be ten undersized targets; two 44pt buttons and a large value
 * are easier to hit and easier to hear.
 */
export function EffortStepper({ value, onChange }: { value: number; onChange: (next: number) => void }) {
  const clamp = (next: number) => Math.min(10, Math.max(1, next));
  const band = value <= 2 ? 'very easy' : value <= 5 ? 'easy' : value <= 7 ? 'moderate' : 'demanding';
  return (
    <View style={styles.field}>
      <Text variant="overline">Perceived effort</Text>
      <Text variant="caption" color={colors.inkMuted} style={styles.fieldHelp}>
        1 is almost nothing, 10 is as hard as it gets. There is no right answer.
      </Text>
      <View style={styles.stepper}>
        <Button
          label="−"
          variant="secondary"
          onPress={() => onChange(clamp(value - 1))}
          disabled={value <= 1}
          style={styles.stepperButton}
          accessibilityHint="Lower the effort rating by one"
        />
        <View style={styles.stepperValue} accessibilityRole="adjustable" accessibilityValue={{ min: 1, max: 10, now: value }}>
          <Text variant="displayL">{String(value)}</Text>
          <Text variant="caption" color={colors.inkMuted}>
            {band}
          </Text>
        </View>
        <Button
          label="+"
          variant="secondary"
          onPress={() => onChange(clamp(value + 1))}
          disabled={value >= 10}
          style={styles.stepperButton}
          accessibilityHint="Raise the effort rating by one"
        />
      </View>
    </View>
  );
}

/** The optional note. Local only — never interpreted, never sent anywhere. */
export function NoteField({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text variant="overline">A note for yourself (optional)</Text>
      <Text variant="caption" color={colors.inkMuted} style={styles.fieldHelp}>
        Stays on this device. It is not analysed, not sent anywhere, and never treated as medical
        information.
      </Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        multiline
        numberOfLines={3}
        placeholder="What did you notice?"
        placeholderTextColor={colors.inkFaint}
        accessibilityLabel="A note for yourself, optional"
        style={[styles.noteInput, focused ? styles.noteInputFocused : null]}
      />
    </View>
  );
}

export function buildFeedback(
  draft: FeedbackDraft,
  base: { runId: string; programId: YogaFeedback['programId']; dayNumber: number; variant: YogaVariant },
  atUtc = new Date().toISOString(),
): YogaFeedback {
  if (!draft.completion || !draft.comfort || !draft.stability || !draft.breath) {
    throw new Error('Feedback is incomplete');
  }
  return {
    runId: base.runId,
    programId: base.programId,
    dayNumber: base.dayNumber,
    variant: base.variant,
    completion: draft.completion,
    effort: draft.effort,
    comfort: draft.comfort,
    stability: draft.stability,
    breath: draft.breath,
    ...(draft.note.trim() ? { note: draft.note.trim() } : {}),
    submittedAtUtc: atUtc,
  };
}

/* -------------------------------------------------------------------------- */
/* Explanation surfaces                                                       */
/* -------------------------------------------------------------------------- */

/** What happens next, and why — the inspectable half of the engine. */
export function RecommendationCard({
  recommendation,
  title = 'What is next',
}: {
  recommendation: YogaRecommendation;
  title?: string;
}) {
  return (
    <Card>
      <Text variant="overline">{title}</Text>
      <Text variant="title" style={styles.recommendationTitle}>
        Day {recommendation.dayNumber} · {VARIANT_TITLE[recommendation.variant]}
      </Text>
      <Text variant="bodyS" style={styles.recommendationBody}>
        {recommendation.explanation}
      </Text>
      {recommendation.unlockExplanation ? (
        <Text variant="caption" color={colors.sageDeep} style={styles.recommendationBody}>
          {recommendation.unlockExplanation}
        </Text>
      ) : null}
      {recommendation.safetyHoldActive ? (
        <Text variant="caption" color={colors.warmClay} style={styles.recommendationBody}>
          A safety hold is open. Nothing new unlocks, and nothing gets longer or harder, until an
          explicit later check-in without pain. If a symptom persists, stop and speak to a qualified
          clinician.
        </Text>
      ) : null}
    </Card>
  );
}

/** Safety first, as a full-width panel rather than a footnote. */
export function SafetyPanel({ cautions, day }: { cautions: string[]; day?: YogaDay }) {
  return (
    <View style={styles.safety}>
      <Text variant="overline" color={colors.warmClay}>
        Before you begin
      </Text>
      <Text variant="bodyS" style={styles.safetyText}>
        Stop for sharp pain, numbness, dizziness or any new symptom. Speak to a qualified clinician
        about injuries, medical conditions, pregnancy or pain that persists.
      </Text>
      {day && day.cautionTags.length > 0 ? (
        <Text variant="caption" color={colors.inkMuted} style={styles.safetyText}>
          This day includes: {day.cautionTags.join(', ').replace(/-/g, ' ')}.
        </Text>
      ) : null}
      {cautions.map((caution) => (
        <Text key={caution} variant="caption" color={colors.inkMuted} style={styles.safetyText}>
          · {caution}
        </Text>
      ))}
    </View>
  );
}

/*
 * Note: there is deliberately no `AsanaPreview` helper here.
 *
 * Supplying a movement without its own illustration is what renders the rig's
 * default standing figure — the generic silhouette that once made every row in
 * this app look like the artwork was missing. A caller must therefore pass a
 * resolved illustration, or render `PendingVisual`; there is no third option a
 * screen can reach for.
 */

export function LockedNotice({ title, body }: { title: string; body: string }) {
  return (
    <View style={styles.lockedNotice}>
      <Text variant="overline">{title}</Text>
      <Text variant="bodyS" style={styles.lockText}>
        {body}
      </Text>
    </View>
  );
}

export { Divider, SectionHeading };

const styles = StyleSheet.create({
  pendingPlate: {
    borderRadius: radius.card,
    borderWidth: layout.hairline,
    borderColor: colors.line,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[2],
    paddingHorizontal: spacing[5],
  },
  pendingFrame: {
    width: '58%',
    height: 46,
    borderWidth: layout.hairline,
    borderStyle: 'dashed',
    borderColor: colors.lineStrong,
    borderRadius: radius.small,
    marginBottom: spacing[1],
  },
  pendingHint: {
    marginTop: spacing[1],
  },
  calendar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
  },
  dayCell: {
    width: 46,
    height: 46,
    borderRadius: radius.small,
    borderWidth: layout.hairline,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellActive: {
    backgroundColor: colors.sageDeep,
    borderColor: colors.sageDeep,
  },
  dayCellReview: {
    backgroundColor: colors.sagePale,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[3],
    marginTop: spacing[3],
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing[3],
  },
  cardHeading: {
    flex: 1,
  },
  cardBody: {
    marginTop: spacing[3],
  },
  cardMeta: {
    marginTop: spacing[2],
  },
  cardAction: {
    marginTop: spacing[4],
    alignSelf: 'flex-start',
  },
  variantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[4],
    paddingVertical: spacing[3],
    borderBottomWidth: layout.hairline,
    borderBottomColor: colors.line,
  },
  variantText: {
    flex: 1,
    gap: 2,
  },
  variantTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    flexWrap: 'wrap',
  },
  variantHint: {
    marginTop: 1,
  },
  lockBox: {
    marginTop: spacing[3],
    padding: spacing[4],
    borderRadius: radius.small,
    backgroundColor: colors.surfaceMuted,
    gap: spacing[1],
  },
  lockText: {
    marginTop: spacing[1],
  },
  field: {
    marginTop: spacing[6],
    gap: spacing[2],
  },
  fieldHelp: {
    marginTop: 1,
  },
  optionWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
    marginTop: spacing[1],
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[4],
    marginTop: spacing[2],
  },
  stepperButton: {
    width: 64,
    paddingHorizontal: 0,
  },
  stepperValue: {
    alignItems: 'center',
    minWidth: 72,
  },
  noteInput: {
    marginTop: spacing[2],
    minHeight: 96,
    borderRadius: radius.small,
    borderWidth: layout.hairline,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    padding: spacing[4],
    color: colors.ink,
    textAlignVertical: 'top',
  },
  noteInputFocused: {
    borderColor: colors.sage,
  },
  recommendationTitle: {
    marginTop: spacing[2],
  },
  recommendationBody: {
    marginTop: spacing[2],
  },
  safety: {
    marginTop: spacing[5],
    padding: spacing[5],
    borderRadius: radius.card,
    backgroundColor: colors.surfaceMuted,
    borderWidth: layout.hairline,
    borderColor: colors.line,
  },
  safetyText: {
    marginTop: spacing[2],
  },
  lockedNotice: {
    marginTop: spacing[4],
    padding: spacing[4],
    borderRadius: radius.small,
    backgroundColor: colors.surfaceMuted,
  },
});
