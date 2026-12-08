/**
 * Session surfaces: cards, movement rows, the pre-session safety sheet and the
 * quiet completion summary. No scores, no streaks, no celebration.
 *
 * Every session and every movement is presented with its own opening pose, so
 * browsing already teaches what a session is: the artwork carries the meaning
 * and the text confirms it.
 */
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { PoseStage } from '@/components/movement/PoseStage';
import { Button, Card, Divider, Pill, StatTile, Text } from '@/components/ui';
import { IconChevron, IconClock } from '@/components/ui/icons';
import { categoryById, getIllustration } from '@/content/catalog';
import type { Exercise, IllustrationSpec, Position, Session } from '@/domain/content';
import { formatDurationHuman, intervalLabel, type BuiltSessionPlan } from '@/domain/plan';
import { SAFETY_FOOTNOTE, type SafetyReview } from '@/domain/safety';
import { colors, layout, radius, spacing } from '@/theme';

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

/** The pose a session opens with — the one that best telegraphs its intent. */
export function openingPose(built: BuiltSessionPlan): {
  illustration: IllustrationSpec | null;
  exerciseId: string | null;
  position: Position;
  label: string;
} {
  const first = built.plan.intervals[0];
  if (!first) {
    return { illustration: null, exerciseId: null, position: 'floor', label: 'Opening position' };
  }
  return {
    illustration: getIllustration(first.exercise.illustrationId),
    exerciseId: first.exercise.id,
    position: first.exercise.position,
    label: first.exercise.title,
  };
}

/* -------------------------------------------------------------------------- */
/* Cards                                                                      */
/* -------------------------------------------------------------------------- */

export type SessionCardProps = {
  session: Session;
  built: BuiltSessionPlan;
  onPress: () => void;
  /** Optional progress line, e.g. "18 min practised this week". */
  footnote?: string;
};

export function SessionCard({ session, built, onPress, footnote }: SessionCardProps) {
  const pose = openingPose(built);
  const focus = built.categories
    .map((id) => categoryById.get(id)?.title)
    .filter(Boolean)
    .slice(0, 2)
    .join(' · ');
  const equipment = built.equipment.length === 0 ? 'No equipment' : built.equipment.join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${session.title}. ${formatDurationHuman(built.plan.activeSeconds)} of movement, ${
        session.intensity
      }. ${session.description}`}
      accessibilityHint="Opens the session overview"
      onPress={onPress}
      style={({ pressed }) => (pressed ? { opacity: 0.94 } : null)}
    >
      <Card>
        <View style={styles.cardRow}>
          <PoseStage
            illustration={pose.illustration}
            exerciseId={pose.exerciseId}
            position={pose.position}
            width={82}
            accessibilityLabel={pose.illustration?.altText ?? undefined}
          />

          <View style={styles.cardBody}>
            <Text variant="overline">{focus || `${built.plan.intervals.length} positions`}</Text>
            <Text variant="display" style={styles.cardTitle}>
              {session.title}
            </Text>
            <Text variant="bodyS" color={colors.inkMuted}>
              {session.description}
            </Text>
          </View>
        </View>

        <Divider style={styles.cardDivider} />

        <View style={styles.cardMeta}>
          <IconClock />
          <Text variant="caption">
            {formatDurationHuman(built.plan.activeSeconds)} of movement ·{' '}
            {formatDurationHuman(built.plan.wallClockSeconds)} start to finish
          </Text>
        </View>

        <View style={styles.cardFooter}>
          <Pill label={built.intensity} />
          <Pill label={equipment} tone="muted" />
          <View style={styles.grow} />
          <IconChevron />
        </View>

        {footnote ? (
          <Text variant="caption" color={colors.sageDeep} style={styles.cardFootnote}>
            {footnote}
          </Text>
        ) : null}
      </Card>
    </Pressable>
  );
}

/* -------------------------------------------------------------------------- */
/* Movement row                                                               */
/* -------------------------------------------------------------------------- */

/**
 * One movement, with its own illustration.
 *
 * The pose is resolved from the exercise itself rather than passed in, so a row
 * can never fall back to a generic silhouette that belongs to no movement.
 */
export function ExerciseRow({
  exercise,
  onPress,
  trailing,
  compact = false,
  last = false,
}: {
  exercise: Exercise;
  onPress?: () => void;
  trailing?: string;
  compact?: boolean;
  /** Drops the divider on the final row of a group. */
  last?: boolean;
}) {
  const illustration = getIllustration(exercise.illustrationId);

  const content = (
    <View
      style={[
        styles.exerciseRow,
        compact ? styles.exerciseRowCompact : null,
        last ? styles.exerciseRowLast : null,
      ]}
    >
      {compact ? null : (
        <PoseStage
          illustration={illustration}
          exerciseId={exercise.id}
          position={exercise.position}
          width={58}
          tone="plain"
          accessibilityLabel={illustration?.altText ?? undefined}
        />
      )}
      <View style={styles.exerciseRowText}>
        <Text variant="titleS">{exercise.title}</Text>
        <Text variant="caption">
          {exercise.position} · {exercise.bodyAreas.slice(0, 3).join(', ')}
        </Text>
        {trailing ? <Text variant="caption">{trailing}</Text> : null}
      </View>
      {onPress ? <IconChevron /> : null}
    </View>
  );

  if (!onPress) return content;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${exercise.title}, ${exercise.position}`}
      accessibilityHint="Opens the movement"
      onPress={onPress}
      style={({ pressed }) => (pressed ? { opacity: 0.9 } : null)}
    >
      {content}
    </Pressable>
  );
}

/* -------------------------------------------------------------------------- */
/* Safety sheet                                                               */
/* -------------------------------------------------------------------------- */

export type SafetySheetProps = {
  visible: boolean;
  sessionTitle: string;
  review: SafetyReview | null;
  onAcknowledge: () => void;
  onCancel: () => void;
};

/**
 * Aggregated cautions for the whole session, shown before it starts. The user
 * acknowledges and continues — nothing is blocked behind a modal gate forever.
 */
export function SafetySheet({
  visible,
  sessionTitle,
  review,
  onAcknowledge,
  onCancel,
}: SafetySheetProps) {
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onCancel}>
      <View style={styles.modalBackdrop}>
        <View style={styles.sheet} accessibilityViewIsModal>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sheetContent}>
            <Text variant="overline">Before {sessionTitle}</Text>
            <Text variant="displayS" style={styles.sheetTitle}>
              Move within your range
            </Text>

            {review?.disclosure.map((line) => (
              <Text key={line} variant="bodyS" color={colors.inkMuted} style={styles.sheetLine}>
                {line}
              </Text>
            ))}

            {review && review.contraindications.length > 0 ? (
              <>
                <Divider />
                <Text variant="overline">In this session</Text>
                {review.contraindications.map((info) => (
                  <View key={info.id} style={styles.sheetItem}>
                    <Text variant="titleS">{info.label}</Text>
                    <Text variant="bodyS" color={colors.inkMuted}>
                      {info.detail}
                    </Text>
                  </View>
                ))}
              </>
            ) : null}

            {review && review.cautions.length > 0 ? (
              <>
                <Divider />
                <Text variant="overline">Cautions</Text>
                {review.cautions.map((note) => (
                  <View key={`${note.severity}-${note.text}`} style={styles.sheetItem}>
                    <Text variant="bodyS" color={note.severity === 'caution' ? colors.warmClay : colors.inkMuted}>
                      {note.text}
                    </Text>
                  </View>
                ))}
              </>
            ) : null}

            <Divider />
            <Text variant="caption" color={colors.inkMuted}>
              {SAFETY_FOOTNOTE}
            </Text>
          </ScrollView>

          <View style={styles.sheetActions}>
            <Button label="I understand, begin" onPress={onAcknowledge} style={styles.sheetButton} />
            <Button label="Not now" variant="ghost" onPress={onCancel} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/* Completion summary                                                         */
/* -------------------------------------------------------------------------- */

export type CompletionSummaryProps = {
  sessionTitle: string;
  plannedSeconds: number;
  actualSeconds: number;
  completedIntervals: number;
  totalIntervals: number;
  lastLabel: string | null;
  onMood: (mood: string) => void;
  onDone: () => void;
  moodOptions: readonly string[];
  /** Pose to close on — usually the movement the session finished with. */
  illustration?: IllustrationSpec | null;
  exerciseId?: string | null;
  position?: Position;
};

export function CompletionSummary({
  sessionTitle,
  plannedSeconds,
  actualSeconds,
  completedIntervals,
  totalIntervals,
  lastLabel,
  onMood,
  onDone,
  moodOptions,
  illustration = null,
  exerciseId = null,
  position = 'floor',
}: CompletionSummaryProps) {
  return (
    <ScrollView contentContainerStyle={styles.summary} showsVerticalScrollIndicator={false}>
      <Text variant="overline">Session complete</Text>
      <Text variant="displayL" style={styles.summaryTitle}>
        {sessionTitle}
      </Text>

      {illustration ? (
        <PoseStage
          illustration={illustration}
          exerciseId={exerciseId}
          position={position}
          width={180}
          style={styles.summaryPose}
          accessibilityLabel={illustration.altText}
        />
      ) : null}

      <View style={styles.summaryStats}>
        <StatTile value={formatDurationHuman(actualSeconds)} label="You moved" />
        <StatTile
          value={`${completedIntervals}/${totalIntervals}`}
          label="Positions completed"
        />
      </View>
      <Text variant="caption" color={colors.inkFaint} style={styles.summaryLine}>
        {formatDurationHuman(plannedSeconds)} planned
        {lastLabel ? ` · finished at ${lastLabel}` : ''}
      </Text>

      <Divider />
      <Text variant="overline">How do you feel?</Text>
      <View style={styles.moodRow}>
        {moodOptions.map((mood) => (
          <Pressable
            key={mood}
            accessibilityRole="button"
            accessibilityLabel={mood}
            onPress={() => onMood(mood)}
            style={({ pressed }) => [styles.moodChip, pressed ? { opacity: 0.85 } : null]}
          >
            <Text variant="labelS">{mood}</Text>
          </Pressable>
        ))}
      </View>
      <Text variant="caption" color={colors.inkFaint}>
        Optional, stored on this device only.
      </Text>

      <Button label="Done" onPress={onDone} style={styles.summaryButton} />
    </ScrollView>
  );
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

/** "Pigeon fold, Right" for the next-up card and announcements. */
export function nextUpLabel(title: string, laterality: Parameters<typeof intervalLabel>[1]): string {
  return intervalLabel(title, laterality);
}

const styles = StyleSheet.create({
  cardRow: {
    flexDirection: 'row',
    gap: spacing[4],
    alignItems: 'flex-start',
  },
  cardBody: {
    flex: 1,
    gap: 2,
  },
  cardTitle: {
    marginTop: spacing[1],
    marginBottom: spacing[1],
  },
  cardDivider: {
    marginVertical: spacing[4],
  },
  cardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    marginBottom: spacing[3],
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  grow: {
    flex: 1,
  },
  cardFootnote: {
    marginTop: spacing[3],
  },
  exerciseRow: {
    flexDirection: 'row',
    gap: spacing[3],
    alignItems: 'center',
    paddingVertical: spacing[3],
    borderBottomWidth: layout.hairline,
    borderBottomColor: colors.line,
  },
  exerciseRowCompact: {
    paddingVertical: spacing[2],
  },
  exerciseRowLast: {
    borderBottomWidth: 0,
  },
  exerciseRowText: {
    flex: 1,
    gap: 2,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(38, 50, 42, 0.32)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surfaceRaised,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    maxHeight: '88%',
    paddingBottom: spacing[6],
  },
  sheetContent: {
    padding: spacing[6],
    gap: spacing[2],
  },
  sheetTitle: {
    marginBottom: spacing[2],
  },
  sheetLine: {
    marginBottom: spacing[1],
  },
  sheetItem: {
    marginBottom: spacing[3],
    gap: 2,
  },
  sheetActions: {
    paddingHorizontal: spacing[6],
    gap: spacing[2],
    alignItems: 'center',
  },
  sheetButton: {
    alignSelf: 'stretch',
  },
  summary: {
    padding: spacing[6],
    paddingBottom: spacing[12],
    gap: spacing[2],
    alignItems: 'flex-start',
  },
  summaryTitle: {
    marginBottom: spacing[2],
  },
  summaryPose: {
    alignSelf: 'center',
    marginTop: spacing[4],
    marginBottom: spacing[4],
  },
  summaryStats: {
    flexDirection: 'row',
    gap: spacing[3],
    alignSelf: 'stretch',
    marginTop: spacing[2],
  },
  summaryLine: {
    marginTop: spacing[3],
  },
  moodRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
    marginVertical: spacing[3],
  },
  moodChip: {
    minHeight: layout.minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing[4],
    borderRadius: radius.pill,
    borderWidth: layout.hairline,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  summaryButton: {
    alignSelf: 'stretch',
    marginTop: spacing[4],
  },
});
