/**
 * Session overview.
 *
 * What it is, how long it takes, what it asks of the body, what to watch for —
 * then one button, placed before the position list so starting stays two taps.
 * The opening movement animates here; every listed movement shows its own pose.
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';

import { PoseStage } from '@/components/movement/PoseStage';
import { ExerciseRow, SafetySheet, openingPose } from '@/components/session';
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
import { categoryById, exerciseById, getIllustration, getSessionPlan } from '@/content/catalog';
import { intentById } from '@/content/intents';
import { formatDurationHuman } from '@/domain/plan';
import { buildSafetyReview } from '@/domain/safety';
import { startRun, visualReadinessOfPlan } from '@/services/sessionRunService';
import { usePreferencesStore } from '@/stores/preferencesStore';
import { createStyles, colors, layout, spacing } from '@/theme';

export default function SessionOverviewScreen() {
  const params = useLocalSearchParams<{ sessionId: string; intent?: string }>();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const sessionId = String(params.sessionId);
  const [showSafety, setShowSafety] = useState(false);
  const [starting, setStarting] = useState(false);
  const safetyAcknowledged = usePreferencesStore((state) => state.safetyAcknowledged);
  const setPreference = usePreferencesStore((state) => state.set);

  const built = useMemo(() => getSessionPlan(sessionId), [sessionId]);
  const review = useMemo(() => (built ? buildSafetyReview(built) : null), [built]);
  const intent = params.intent ? intentById.get(String(params.intent)) ?? null : null;
  const pose = useMemo(() => (built ? openingPose(built) : null), [built]);
  /** A published session with an unapproved visual cannot begin. */
  const readiness = useMemo(
    () => (built ? visualReadinessOfPlan(built.plan, getIllustration) : null),
    [built],
  );
  const startBlocked = readiness !== null && !readiness.ok;

  if (!built || !pose) {
    return (
      <Screen>
        <BackButton />
        <Text variant="displayL">Session not found</Text>
        <Button label="Back" variant="ghost" onPress={() => router.back()} />
      </Screen>
    );
  }

  const movements = built.plan.intervals.filter(
    (interval, index, all) => all.findIndex((other) => other.exerciseId === interval.exerciseId) === index,
  );
  const heroWidth = Math.min(width - layout.screenPadding * 2, 300);

  const begin = async () => {
    setStarting(true);
    try {
      const runId = await startRun(built.plan);
      router.replace(`/player/${encodeURIComponent(runId)}`);
    } finally {
      setStarting(false);
    }
  };

  const onBegin = () => {
    if (review?.requiresAcknowledge && !safetyAcknowledged) {
      setShowSafety(true);
      return;
    }
    void begin();
  };

  return (
    <Screen>
      <BackButton />

      <Reveal>
        <Text variant="overline">
          {intent ? `For ${intent.label.toLowerCase()}` : `${built.plan.intervals.length} positions`}
        </Text>
        <Text variant="displayXL" style={styles.title}>
          {built.plan.title}
        </Text>
        <Text variant="bodyS" color={colors.inkMuted}>
          {built.categories
            .map((id) => categoryById.get(id)?.title)
            .filter(Boolean)
            .join(' · ')}
        </Text>

        <PoseStage
          illustration={pose.illustration}
          exerciseId={pose.exerciseId}
          position={pose.position}
          width={heroWidth}
          animate
          badge={pose.label}
          style={styles.hero}
        />

        <View style={styles.tileRow}>
          <StatTile
            value={formatDurationHuman(built.plan.activeSeconds)}
            label="Of movement"
          />
          <StatTile
            value={formatDurationHuman(built.plan.wallClockSeconds)}
            label="Start to finish"
          />
        </View>

        <View style={styles.pillRow}>
          <Pill label={built.intensity} />
          <Pill label={built.mode} tone="muted" />
          <Pill
            label={built.equipment.length === 0 ? 'No equipment' : built.equipment.join(' · ')}
            tone="muted"
          />
        </View>

        <Text variant="caption" color={colors.inkFaint} style={styles.caption}>
          Includes {formatDurationHuman(built.plan.preparationSeconds)} of preparation and{' '}
          {formatDurationHuman(built.plan.transitionSeconds)} of transitions.
        </Text>

        {startBlocked ? (
          <Card variant="flat" style={styles.begin}>
            <Text variant="titleS" color={colors.warmClay}>
              Not yet startable
            </Text>
            <Text variant="bodyS" color={colors.inkMuted}>
              Visuals are still in preparation for:{' '}
              {readiness!.blocked
                .map((id) => exerciseById.get(id)?.title ?? id)
                .join(', ')}
              . This session opens as soon as its artwork is approved.
            </Text>
          </Card>
        ) : (
          <>
            <Button
              label={`Begin ${built.plan.title}`}
              hint={`${formatDurationHuman(built.plan.wallClockSeconds)} including transitions`}
              loading={starting}
              onPress={onBegin}
              style={styles.begin}
            />
            <Text variant="caption" color={colors.inkFaint}>
              Works offline. You can pause, skip, go back, add 15 seconds or end at any point.
            </Text>
          </>
        )}
      </Reveal>

      {review && review.contraindications.length > 0 ? (
        <Reveal index={1}>
          <SectionHeading title="Worth knowing" />
          <Card variant="flat">
            {review.contraindications.map((info) => (
              <View key={info.id} style={styles.caution}>
                <Text variant="titleS" color={colors.warmClay}>
                  {info.label}
                </Text>
                <Text variant="bodyS" color={colors.inkMuted}>
                  {info.detail}
                </Text>
              </View>
            ))}
          </Card>
        </Reveal>
      ) : null}

      <Reveal index={2}>
        <SectionHeading title="Positions" action={`${movements.length} movements`} />
        <Card variant="flat">
          {movements.map((interval, index, all) => {
            const exercise = exerciseById.get(interval.exerciseId);
            if (!exercise) return null;
            const sides = built.plan.intervals.filter(
              (candidate) => candidate.exerciseId === interval.exerciseId,
            ).length;
            return (
              <ExerciseRow
                key={interval.exerciseId}
                exercise={exercise}
                trailing={
                  sides > 1
                    ? `${interval.setCount ?? sides} ${
                        interval.setCount ? 'sets' : 'intervals'
                      } · ${interval.durationSeconds}s each`
                    : `${interval.durationSeconds}s`
                }
                last={index === all.length - 1}
                onPress={() => router.push(`/exercise/${exercise.id}`)}
              />
            );
          })}
        </Card>
      </Reveal>

      <Divider />

      <SafetySheet
        visible={showSafety}
        sessionTitle={built.plan.title}
        review={review}
        onCancel={() => setShowSafety(false)}
        onAcknowledge={() => {
          setPreference('safetyAcknowledged', true);
          setShowSafety(false);
          void begin();
        }}
      />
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
  caption: {
    marginTop: spacing[3],
  },
  begin: {
    marginTop: spacing[6],
    marginBottom: spacing[3],
  },
  caution: {
    marginBottom: spacing[3],
    gap: 2,
  },
}));
