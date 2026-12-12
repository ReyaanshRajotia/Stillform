/**
 * Workout — the HIIT plans and the custom skipping session.
 *
 * A workout is a structured session rather than a stretch sequence: work and
 * rest intervals in rounds. Each plan opens on its own overview, and the
 * skipping plan opens a setup screen instead because its shape is the user's
 * choice.
 */
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { PoseStage } from '@/components/movement/PoseStage';
import {
  Card,
  Divider,
  Pill,
  Reveal,
  Screen,
  ScreenHeader,
  Text,
} from '@/components/ui';
import { IconChevron } from '@/components/ui/icons';
import { exerciseById, getIllustration, workoutById } from '@/content/catalog';
import { workoutPlans } from '@/content/workouts';
import { formatDurationHuman } from '@/domain/plan';
import { buildWorkoutPlan } from '@/domain/workout';
import { createStyles, colors, spacing, useThemeScheme } from '@/theme';

export default function WorkoutsScreen() {
  const router = useRouter();
  // Repaint on a theme change while the tab is mounted but not focused.
  useThemeScheme();

  return (
    <Screen>
      <ScreenHeader
        overline={`${workoutPlans.length} plans`}
        title="Workout"
        lede="Short, structured sessions: work intervals with real rests, a warm-up that earns the effort, and a cooldown that closes it."
      />

      <View style={styles.stack}>
        {workoutPlans.map((workout, index) => {
          const custom = workout.custom === true;
          const plan = custom ? null : buildWorkoutPlan(workout, exerciseById);
          const first = plan?.intervals[0] ?? null;
          const illustration = first ? getIllustration(first.exercise.illustrationId) : null;
          const total = plan ? formatDurationHuman(plan.wallClockSeconds) : 'You choose';

          return (
            <Reveal key={workout.id} index={index}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${workout.title}. ${workout.subtitle}`}
                accessibilityHint={
                  custom ? 'Opens the skipping setup' : 'Opens the workout overview'
                }
                onPress={() =>
                  custom
                    ? router.push('/workout/skipping')
                    : router.push({
                        pathname: '/workout/[workoutId]',
                        params: { workoutId: workout.id },
                      })
                }
                style={({ pressed }) => (pressed ? { opacity: 0.94 } : null)}
              >
                <Card>
                  <View style={styles.cardRow}>
                    <PoseStage
                      illustration={illustration}
                      exerciseId={first?.exercise.id ?? null}
                      position={first?.exercise.position ?? 'standing'}
                      width={82}
                      accessibilityLabel={illustration?.altText ?? undefined}
                    />
                    <View style={styles.cardBody}>
                      <Text variant="overline">
                        {custom ? 'Build your own sets' : `${workout.blocks.length} blocks`}
                      </Text>
                      <Text variant="display" style={styles.cardTitle}>
                        {workout.title}
                      </Text>
                      <Text variant="bodyS" color={colors.inkMuted}>
                        {workout.description}
                      </Text>
                    </View>
                  </View>

                  <Divider style={styles.cardDivider} />

                  <View style={styles.cardMeta}>
                    <Text variant="caption">
                      {custom ? 'Work, rest and sets you set' : `${total} start to finish`}
                    </Text>
                    <View style={styles.grow} />
                    <Pill label={custom ? 'Custom' : workout.intensity} />
                    <IconChevron />
                  </View>
                </Card>
              </Pressable>
            </Reveal>
          );
        })}
      </View>

      <Text variant="caption" color={colors.inkFaint} style={styles.footnote}>
        Work intervals are timed from a monotonic clock, so pausing or backgrounding the app never
        shortens a set.
      </Text>
    </Screen>
  );
}

const styles = createStyles((c) => ({
  stack: {
    gap: spacing[4],
    marginTop: spacing[4],
  },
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
    marginBottom: spacing[1],
  },
  cardDivider: {
    marginVertical: spacing[4],
  },
  cardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  grow: {
    flex: 1,
  },
  footnote: {
    marginTop: spacing[6],
  },
}));
