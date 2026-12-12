/**
 * Yoga — the entry point.
 *
 * Three 30-day programs, each shown with what it teaches and where the user is
 * in it. Nothing here is gated behind a paywall, a streak or a countdown: the
 * only thing that unlocks content is practice.
 */
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { BackButton, Card, Reveal, Screen, ScreenHeader, SectionHeading, Text } from '@/components/ui';
import { ProgramCard } from '@/components/yoga';
import { yogaPrograms } from '@/content/yoga';
import type { YogaProgramId, YogaProgramState, YogaRecommendation } from '@/domain/yoga';
import { loadEnrollments } from '@/services/yogaService';
import { createStyles, colors, spacing } from '@/theme';

type Enrollment = {
  state: YogaProgramState;
  recommendation: YogaRecommendation;
};

export default function YogaProgramsScreen() {
  const router = useRouter();
  const [enrollments, setEnrollments] = useState<Partial<Record<YogaProgramId, Enrollment>>>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const rows = await loadEnrollments();
      const map: Partial<Record<YogaProgramId, Enrollment>> = {};
      for (const row of rows) {
        map[row.program.id] = { state: row.state, recommendation: row.recommendation };
      }
      setEnrollments(map);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const enrolled = yogaPrograms.filter((program) => enrollments[program.id]);

  return (
    <Screen>
      <BackButton label="Back" />
      <ScreenHeader
        overline="30-day programs"
        title="Yoga"
        lede="Three sequenced programs that build on each other. One variable moves at a time, nothing unlocks because a calendar day arrived, and nothing gets harder while a safety hold is open."
      />

      {enrolled.length > 0 ? (
        <>
          <SectionHeading title={loading ? 'Your programs' : 'In progress'} />
          <View style={styles.stack}>
            {enrolled.map((program, index) => {
              const entry = enrollments[program.id];
              if (!entry) return null;
              return (
                <Reveal key={program.id} index={index}>
                  <ProgramCard
                    program={program}
                    state={entry.state}
                    recommendation={entry.recommendation}
                    onPress={() => router.push(`/yoga/${program.id}`)}
                    footnote={`Day ${entry.state.currentDayNumber} of ${program.days.length}`}
                  />
                </Reveal>
              );
            })}
          </View>
        </>
      ) : null}

      <SectionHeading title={enrolled.length > 0 ? 'All programs' : 'Programs'} />
      <View style={styles.stack}>
        {yogaPrograms.map((program, index) => {
          const entry = enrollments[program.id];
          if (entry) return null;
          return (
            <Reveal key={program.id} index={index}>
              <ProgramCard
                program={program}
                onPress={() => router.push(`/yoga/${program.id}`)}
                footnote={program.requiresCompletionOf ? 'Prerequisite path shown inside' : undefined}
              />
            </Reveal>
          );
        })}
      </View>

      <SectionHeading title="How the programs progress" />
      <Card variant="flat">
        <Text variant="bodyS">
          Days 1–6 establish the vocabulary. Days 7, 14 and 21 are review days: the load drops and
          you revisit control and breath instead of adding anything.
        </Text>
        <Text variant="bodyS" color={colors.inkMuted} style={styles.paragraph}>
          An advance moves a single variable — a longer hold, or one pose swapped — and never by more
          than ten percent. Skipped days are never punished, and a skipped day is not a debt.
        </Text>
      </Card>
    </Screen>
  );
}

const styles = createStyles((c) => ({
  stack: {
    gap: spacing[4],
  },
  paragraph: {
    marginTop: spacing[3],
  },
}));
