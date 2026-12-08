/**
 * Today — a contextual recommendation surface.
 *
 * Two taps to a running session: pick a context, review, begin. Every row
 * carries the pose its session opens with, so the choice is made by looking at
 * a body rather than reading a list. Everything is bundled, so the screen is
 * complete offline.
 */
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PoseStage } from '@/components/movement/PoseStage';
import { SessionCard, openingPose } from '@/components/session';
import {
  Button,
  Card,
  ListRow,
  Reveal,
  Screen,
  ScreenHeader,
  SectionHeading,
  Text,
} from '@/components/ui';
import { IconLeaf } from '@/components/ui/icons';
import { getIllustration, sessionById, sessionPlans } from '@/content/catalog';
import { sessionIntents } from '@/content/intents';
import { formatDurationHuman } from '@/domain/plan';
import { findResumableRun, type PersistedRun } from '@/db/runRepository';
import { lastPracticedLabel, loadProgress } from '@/services/progressService';
import { loadEnrollments } from '@/services/yogaService';
import type { YogaProgramId, YogaProgramState, YogaRecommendation } from '@/domain/yoga';
import { colors, spacing } from '@/theme';

function greeting(hour: number): string {
  if (hour < 5) return 'Still awake.';
  if (hour < 12) return 'Good morning.';
  if (hour < 18) return 'Good afternoon.';
  return 'Good evening.';
}

type YogaEnrollment = {
  programId: YogaProgramId;
  title: string;
  state: YogaProgramState;
  recommendation: YogaRecommendation;
};

export default function TodayScreen() {
  const router = useRouter();
  const [resumable, setResumable] = useState<PersistedRun | null>(null);
  const [lastPractised, setLastPractised] = useState<string | null>(null);
  const [yoga, setYoga] = useState<YogaEnrollment | null>(null);

  useEffect(() => {
    let mounted = true;
    findResumableRun()
      .then((run) => {
        if (mounted) setResumable(run);
      })
      .catch(() => undefined);
    loadProgress()
      .then((progress) => {
        if (mounted) setLastPractised(lastPracticedLabel(progress.lastPracticedUtc));
      })
      .catch(() => undefined);
    // The enrolled program is the one persistent card on Today, because a
    // sequence is the whole point of it: the next day should be waiting.
    loadEnrollments()
      .then((rows) => {
        const first = rows[0];
        if (mounted && first) {
          setYoga({
            programId: first.program.id,
            title: first.program.title,
            state: first.state,
            recommendation: first.recommendation,
          });
        }
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, []);

  const primaryIntent = sessionIntents[0];
  const primaryPlan = primaryIntent ? sessionPlans.get(primaryIntent.sessionId) : undefined;
  const primarySession = primaryIntent ? sessionById.get(primaryIntent.sessionId) : undefined;

  const others = [...sessionPlans.values()].filter(
    (built) => built.plan.sessionId !== primaryIntent?.sessionId,
  );

  return (
    <Screen>
      <Reveal>
        <ScreenHeader
          overline={new Date().toDateString()}
          title={greeting(new Date().getHours())}
          lede={lastPractised ?? 'Choose what the body needs right now.'}
          size="displayXL"
          right={<IconLeaf size={26} />}
        />
      </Reveal>

      {yoga ? (
        <Reveal index={1}>
          <SectionHeading title="Your program" action={`Day ${yoga.state.currentDayNumber} of 30`} />
          <Card>
            <Text variant="overline">{yoga.title}</Text>
            <Text variant="title" style={styles.yogaTitle}>
              Day {yoga.recommendation.dayNumber}
            </Text>
            <Text variant="bodyS" style={styles.yogaBody}>
              {yoga.recommendation.explanation}
            </Text>
            <Button
              label={`Continue Day ${yoga.recommendation.dayNumber}`}
              onPress={() => router.push(`/yoga/${yoga.programId}`)}
              style={styles.yogaAction}
              hint={yoga.recommendation.variant.replace('-', ' ')}
              accessibilityHint={yoga.recommendation.explanation}
            />
          </Card>
        </Reveal>
      ) : null}

      {resumable ? (
        <Reveal index={resumable ? 2 : 1}>
          <SectionHeading title="Continue" />
          <ResumeCard
            run={resumable}
            onPress={() => router.push(`/player/${encodeURIComponent(resumable.id)}`)}
          />
        </Reveal>
      ) : null}

      <Reveal index={2}>
        <SectionHeading title="What does the body need?" />
      </Reveal>
      <View>
        {sessionIntents.map((intent, index) => {
          const built = sessionPlans.get(intent.sessionId);
          if (!built) return null;
          const pose = openingPose(built);
          return (
            <Reveal key={intent.id} index={index + 3}>
              <ListRow
                title={intent.label}
                caption={intent.blurb}
                trailing={formatDurationHuman(built.plan.activeSeconds)}
                leading={
                  <PoseStage
                    illustration={pose.illustration}
                    exerciseId={pose.exerciseId}
                    position={pose.position}
                    width={54}
                    tone="plain"
                    accessibilityLabel={pose.illustration?.altText ?? undefined}
                  />
                }
                onPress={() =>
                  router.push(`/session/${built.plan.sessionId}?intent=${intent.id}`)
                }
                last={index === sessionIntents.length - 1}
              />
            </Reveal>
          );
        })}
      </View>

      {primaryIntent && primarySession && primaryPlan ? (
        <Reveal index={4}>
          <SectionHeading title="Suggested now" action="Built for the hour" />
          <SessionCard
            session={primarySession}
            built={primaryPlan}
            onPress={() => router.push(`/session/${primaryIntent.sessionId}`)}
          />
        </Reveal>
      ) : null}

      <Reveal index={5}>
        <SectionHeading title="Also worth doing" />
      </Reveal>
      <View style={styles.stack}>
        {others.slice(0, 3).map((built, index) => {
          const session = sessionById.get(built.plan.sessionId);
          if (!session) return null;
          return (
            <Reveal key={built.plan.sessionId} index={index + 6}>
              <SessionCard
                session={session}
                built={built}
                onPress={() => router.push(`/session/${built.plan.sessionId}`)}
              />
            </Reveal>
          );
        })}
      </View>

      <Reveal index={9}>
        <Button
          label="Browse all sessions"
          variant="secondary"
          onPress={() => router.push('/sessions')}
          style={styles.browse}
        />
        <Text variant="caption" color={colors.inkFaint}>
          Everything here works without a network connection.
        </Text>
      </Reveal>
    </Screen>
  );
}

/** An interrupted session, offered back with its pose and remaining time. */
function ResumeCard({ run, onPress }: { run: PersistedRun; onPress: () => void }) {
  const interval = run.planSnapshot.intervals[run.currentIntervalIndex];
  const illustration = interval ? getIllustration(interval.exercise.illustrationId) : null;
  const remaining = Math.round(
    Math.max(0, run.phaseRemainingMsAtPause ?? run.phaseDurationMs) / 1000,
  );

  return (
    <Card>
      <View style={styles.resumeRow}>
        <PoseStage
          illustration={illustration}
          exerciseId={interval?.exercise.id ?? null}
          position={interval?.exercise.position ?? 'floor'}
          width={86}
          accessibilityLabel={illustration?.altText ?? undefined}
        />
        <View style={styles.resumeBody}>
          <Text variant="overline">In progress</Text>
          <Text variant="display" style={styles.resumeTitle}>
            {run.planSnapshot.title}
          </Text>
          <Text variant="bodyS" color={colors.inkMuted}>
            {interval ? interval.label : 'Paused'} · {remaining}s remaining
          </Text>
          <Button label="Resume" onPress={onPress} style={styles.resumeButton} />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: spacing[4],
  },
  yogaTitle: {
    marginTop: spacing[2],
  },
  yogaBody: {
    marginTop: spacing[2],
  },
  yogaAction: {
    marginTop: spacing[4],
    alignSelf: 'flex-start',
  },
  browse: {
    marginTop: spacing[8],
    marginBottom: spacing[3],
  },
  resumeRow: {
    flexDirection: 'row',
    gap: spacing[4],
    alignItems: 'flex-start',
  },
  resumeBody: {
    flex: 1,
  },
  resumeTitle: {
    marginTop: spacing[1],
    marginBottom: spacing[3],
  },
  resumeButton: {
    marginTop: spacing[4],
    alignSelf: 'flex-start',
  },
});
