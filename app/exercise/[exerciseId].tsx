/**
 * Movement detail.
 *
 * Setup, active range, common compensations and the regression — plus the
 * illustration at full size, moving as it does in a session. Nothing here
 * depends on the animation being understood: the written guidance stands alone.
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { View, useWindowDimensions } from 'react-native';

import { PoseCanvas } from '@/components/movement/PoseCanvas';
import { PoseStage } from '@/components/movement/PoseStage';
import {
  BackButton,
  Button,
  Card,
  Divider,
  ListRow,
  Pill,
  Reveal,
  Screen,
  SectionHeading,
  StatTile,
  Text,
} from '@/components/ui';
import { openingPose } from '@/components/session';
import { allSessions, exerciseById, getIllustration, sessionPlans } from '@/content/catalog';
import { formatDurationHuman } from '@/domain/plan';
import { exerciseCautions } from '@/domain/safety';
import { createStyles, colors, layout, spacing } from '@/theme';

export default function ExerciseDetailScreen() {
  const params = useLocalSearchParams<{ exerciseId: string }>();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const exerciseId = String(params.exerciseId);
  const exercise = useMemo(() => exerciseById.get(exerciseId) ?? null, [exerciseId]);
  const illustration = useMemo(
    () => (exercise ? getIllustration(exercise.illustrationId) : null),
    [exercise],
  );

  const usedIn = useMemo(() => {
    if (!exercise) return [];
    return allSessions
      .map((session) => ({ session, built: sessionPlans.get(session.id) }))
      .filter((entry) =>
        entry.built?.plan.intervals.some((interval) => interval.exerciseId === exercise.id),
      )
      .map((entry) => ({
        session: entry.session,
        seconds: (entry.built?.plan.intervals ?? [])
          .filter((interval) => interval.exerciseId === exercise.id)
          .reduce((sum, interval) => sum + interval.durationSeconds, 0),
        illustration: entry.built ? openingPose(entry.built).illustration : null,
      }));
  }, [exercise]);

  if (!exercise) {
    return (
      <Screen>
        <BackButton />
        <Text variant="displayL">Movement not found</Text>
        <Button label="Back to Mobility" variant="ghost" onPress={() => router.back()} />
      </Screen>
    );
  }

  const cautions = exerciseCautions(exercise);
  const heroWidth = Math.min(width - layout.screenPadding * 2, 320);

  return (
    <Screen>
      <BackButton label="Back" />

      <Reveal>
        <Text variant="overline">{exercise.position}</Text>
        <Text variant="displayXL" style={styles.title}>
          {exercise.title}
        </Text>
        <View style={styles.pillRow}>
          <Pill label={exercise.mode} tone="muted" />
          <Pill label={exercise.bodyAreas.join(' · ')} />
          {exercise.equipment.length === 0 ? (
            <Pill label="No equipment" tone="muted" />
          ) : (
            <Pill label={exercise.equipment.join(' · ')} tone="muted" />
          )}
        </View>

        <PoseStage
          illustration={illustration}
          exerciseId={exercise.id}
          position={exercise.position}
          width={heroWidth}
          animate
          style={styles.hero}
          accessibilityLabel={illustration?.altText ?? undefined}
        />

        <View style={styles.tileRow}>
          <StatTile
            value={formatDurationHuman(exercise.defaultDurationSeconds)}
            label="Default hold"
          />
          <StatTile
            value={String(exercise.setup.length)}
            label={exercise.setup.length === 1 ? 'Setup step' : 'Setup steps'}
          />
        </View>
      </Reveal>

      {illustration ? (
        <Reveal index={1}>
          <SectionHeading title="The movement" />
          <Card variant="sunken">
            <Text variant="overline">Visual description</Text>
            <Text variant="bodyS" color={colors.inkMuted}>
              {illustration.altText}
            </Text>
            <Divider />
            <Text variant="overline">What the motion teaches</Text>
            <Text variant="bodyS" color={colors.inkMuted}>
              {illustration.motionNote}
            </Text>
          </Card>
        </Reveal>
      ) : null}

      <Reveal index={2}>
        <SectionHeading title="Set up" />
        <Card variant="flat">
          {exercise.setup.map((step, index) => (
            <View key={step} style={styles.step}>
              <Text variant="labelS" color={colors.sageDeep}>
                {index + 1}
              </Text>
              <Text variant="bodyS" style={styles.stepText}>
                {step}
              </Text>
            </View>
          ))}
        </Card>
      </Reveal>

      <Reveal index={3}>
        <SectionHeading title="What it should feel like" />
        <Card variant="flat">
          <Text variant="bodyS">{exercise.sensationCue}</Text>
          {exercise.breathCue ? (
            <Text variant="bodyS" color={colors.inkMuted} style={styles.line}>
              {exercise.breathCue}
            </Text>
          ) : null}
          {exercise.cadence ? (
            <Text variant="bodyS" color={colors.inkMuted} style={styles.line}>
              {exercise.cadence}
            </Text>
          ) : null}
        </Card>
      </Reveal>

      <Reveal index={4}>
        <SectionHeading title="Avoid" />
        <Card variant="flat">
          {exercise.avoid.map((note) => (
            <Text key={note} variant="bodyS" color={colors.warmClay} style={styles.line}>
              {note}
            </Text>
          ))}
          {exercise.modification ? (
            <>
              <Divider />
              <Text variant="overline" color={colors.warmClay}>
                Modify
              </Text>
              <Text variant="bodyS" color={colors.warmClay}>
                {exercise.modification}
              </Text>
            </>
          ) : null}
        </Card>
      </Reveal>

      {cautions.length > 0 ? (
        <Reveal index={5}>
          <SectionHeading title="Cautions" />
          <Card variant="flat">
            {cautions.map((note) => (
              <Text
                key={`${note.severity}-${note.text}`}
                variant="bodyS"
                color={note.severity === 'caution' ? colors.warmClay : colors.inkMuted}
                style={styles.line}
              >
                {note.text}
              </Text>
            ))}
          </Card>
        </Reveal>
      ) : null}

      <Reveal index={6}>
        <SectionHeading title="Appears in" />
        <Card variant="flat">
          {usedIn.map(({ session, seconds, illustration: sessionPose }, index, all) => (
            <ListRow
              key={session.id}
              title={session.title}
              caption={`${formatDurationHuman(seconds)} of this movement`}
              last={index === all.length - 1}
              leading={
                <PoseCanvas
                  illustration={sessionPose}
                  width={44}
                  emphasis="muted"
                  animate={false}
                  accessibilityLabel={sessionPose?.altText ?? undefined}
                />
              }
              onPress={() => router.push(`/session/${session.id}`)}
            />
          ))}
        </Card>
      </Reveal>

      <Text variant="caption" color={colors.inkFaint} style={styles.footnote}>
        Default hold: {formatDurationHuman(exercise.defaultDurationSeconds)}. Sessions may set a
        different duration for this movement.
      </Text>
    </Screen>
  );
}

const styles = createStyles((c) => ({
  title: {
    marginTop: spacing[1],
    marginBottom: spacing[3],
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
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
  step: {
    flexDirection: 'row',
    gap: spacing[3],
    marginBottom: spacing[3],
  },
  stepText: {
    flex: 1,
  },
  line: {
    marginTop: spacing[2],
  },
  footnote: {
    marginTop: spacing[5],
  },
}));
