/**
 * Workout overview.
 *
 * The whole shape of the session before it starts: every block, every
 * movement, the work and rest it asks for, and the total it adds up to. One
 * button starts it.
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { PoseStage } from '@/components/movement/PoseStage';
import {
  BackButton,
  Button,
  Card,
  Divider,
  Pill,
  Reveal,
  Screen,
  SectionHeading,
  StatTile,
  Text,
} from '@/components/ui';
import { exerciseById, getIllustration, workoutById } from '@/content/catalog';
import { formatDurationHuman } from '@/domain/plan';
import { buildWorkoutPlan } from '@/domain/workout';
import { startRun } from '@/services/sessionRunService';
import { createStyles, colors, spacing } from '@/theme';

export default function WorkoutOverviewScreen() {
  const params = useLocalSearchParams<{ workoutId: string }>();
  const router = useRouter();
  const workoutId = String(params.workoutId);
  const [starting, setStarting] = useState(false);

  const workout = workoutById.get(workoutId) ?? null;
  const plan = useMemo(
    () => (workout && !workout.custom ? buildWorkoutPlan(workout, exerciseById) : null),
    [workout],
  );

  if (!workout || !plan) {
    return (
      <Screen>
        <BackButton />
        <Text variant="displayL">Workout not found</Text>
        <Button label="Back" variant="ghost" onPress={() => router.back()} />
      </Screen>
    );
  }

  const opening = plan.intervals[0] ?? null;
  const illustration = opening ? getIllustration(opening.exercise.illustrationId) : null;

  const begin = async () => {
    setStarting(true);
    try {
      const runId = await startRun(plan);
      router.replace(`/player/${encodeURIComponent(runId)}`);
    } finally {
      setStarting(false);
    }
  };

  return (
    <Screen>
      <BackButton />

      <Reveal>
        <Text variant="overline">{workout.subtitle}</Text>
        <Text variant="displayXL" style={styles.title}>
          {workout.title}
        </Text>
        <Text variant="bodyS" color={colors.inkMuted}>
          {workout.description}
        </Text>

        <PoseStage
          illustration={illustration}
          exerciseId={opening?.exercise.id ?? null}
          position={opening?.exercise.position ?? 'standing'}
          width={220}
          animate
          badge={workout.blocks[0]?.title}
          style={styles.hero}
        />

        <View style={styles.tileRow}>
          <StatTile value={formatDurationHuman(plan.wallClockSeconds)} label="Start to finish" />
          <StatTile value={`${workout.blocks.length}`} label="Blocks" />
        </View>

        <View style={styles.pillRow}>
          <Pill label={workout.intensity} />
          <Pill label={`${plan.intervals.length} intervals`} tone="muted" />
          <Pill
            label={workout.equipment.length === 0 ? 'No equipment' : workout.equipment.join(' · ')}
            tone="muted"
          />
        </View>

        <Button
          label={`Begin ${workout.title}`}
          hint={`${formatDurationHuman(plan.wallClockSeconds)} including rests`}
          loading={starting}
          onPress={begin}
          style={styles.begin}
        />
        <Text variant="caption" color={colors.inkFaint}>
          You can pause, skip, go back, add 15 seconds or end at any point.
        </Text>
      </Reveal>

      {workout.blocks.map((block, blockIndex) => (
        <Reveal key={block.id} index={blockIndex + 1}>
          <SectionHeading title={block.title} action={block.format} />
          <Card variant="flat" padding={0}>
            {block.steps.map((step, stepIndex) => {
              const exercise = exerciseById.get(step.exerciseId);
              if (!exercise) return null;
              const label =
                step.laterality === 'left'
                  ? `${exercise.title}, left`
                  : step.laterality === 'right'
                    ? `${exercise.title}, right`
                    : exercise.title;
              return (
                <View
                  key={`${block.id}.${stepIndex}`}
                  style={[
                    styles.stepRow,
                    stepIndex === block.steps.length - 1 ? styles.stepRowLast : null,
                  ]}
                >
                  <Text variant="bodyS" style={styles.stepTitle}>
                    {label}
                  </Text>
                  <Text variant="labelS">
                    {step.seconds}s
                    {block.restSeconds ? ` · ${block.restSeconds}s rest` : ''}
                  </Text>
                </View>
              );
            })}
          </Card>
          {(block.rounds ?? 1) > 1 ? (
            <Text variant="caption" color={colors.inkFaint} style={styles.blockNote}>
              {block.rounds} rounds
              {block.roundRestSeconds ? ` · ${block.roundRestSeconds}s between rounds` : ''}
            </Text>
          ) : null}
        </Reveal>
      ))}

      <Divider />
      <Text variant="caption" color={colors.inkFaint} style={styles.footnote}>
        Work hard enough to breathe heavily, but keep the form you would use for a single perfect
        rep. Stop and rest longer whenever you need to.
      </Text>
    </Screen>
  );
}

const styles = createStyles((c) => ({
  title: {
    marginTop: spacing[1],
    marginBottom: spacing[3],
  },
  hero: {
    alignSelf: 'center',
    marginTop: spacing[5],
  },
  tileRow: {
    flexDirection: 'row',
    gap: spacing[3],
    marginTop: spacing[4],
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
    marginTop: spacing[4],
  },
  begin: {
    marginTop: spacing[6],
    marginBottom: spacing[3],
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[3],
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    minHeight: 44,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  stepRowLast: {
    borderBottomWidth: 0,
  },
  stepTitle: {
    flex: 1,
  },
  blockNote: {
    marginTop: spacing[2],
  },
  footnote: {
    marginTop: spacing[4],
  },
}));
