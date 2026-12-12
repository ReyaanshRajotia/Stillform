/**
 * Sessions — the curated collection, filtered by focus, body region and length.
 *
 * Exact active duration and the transition-inclusive wall-clock estimate are
 * both shown, because "how long will this take" is two different questions.
 */
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { SessionCard } from '@/components/session';
import { Button, Card, Chip, Reveal, Screen, ScreenHeader, SectionHeading, Text } from '@/components/ui';
import { allExercises, publishedSessions, sessionById, sessionPlans } from '@/content/catalog';
import { sessionCategories } from '@/content/categories';
import { yogaPrograms } from '@/content/yoga';
import { formatDurationHuman } from '@/domain/plan';
import { loadEnrollments } from '@/services/yogaService';
import { createStyles, colors, spacing, useThemeScheme } from '@/theme';

type DurationBand = 'any' | 'short' | 'medium' | 'long';

const BANDS: { id: DurationBand; label: string }[] = [
  { id: 'any', label: 'Any length' },
  { id: 'short', label: 'Under 8 min' },
  { id: 'medium', label: '8–12 min' },
  { id: 'long', label: 'Over 12 min' },
];

export default function SessionsScreen() {
  const router = useRouter();
  // Repaint on a theme change while the tab is mounted but not focused.
  useThemeScheme();
  const [category, setCategory] = useState<string | null>(null);
  const [band, setBand] = useState<DurationBand>('any');
  const [yogaEnrolled, setYogaEnrolled] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    loadEnrollments()
      .then((rows) => {
        if (mounted && rows[0]) setYogaEnrolled(rows[0].program.title);
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, []);

  const sessions = useMemo(() => {
    return publishedSessions.filter((session) => {
      if (category && !session.categoryIds.includes(category)) return false;
      const built = sessionPlans.get(session.id);
      const seconds = built?.plan.activeSeconds ?? 0;
      if (band === 'short' && seconds >= 8 * 60) return false;
      if (band === 'medium' && (seconds < 8 * 60 || seconds > 12 * 60)) return false;
      if (band === 'long' && seconds <= 12 * 60) return false;
      return true;
    });
  }, [category, band]);

  return (
    <Screen>
      <ScreenHeader
        overline={`${publishedSessions.length} sessions`}
        title="Sessions"
        lede="Each session is composed from one shared movement library. Nothing is needed beyond a wall, a chair and the floor."
      />

      {/* Yoga is a first-class area of the collection rather than a separate
          app: it lives here, and it opens into its own program screens. */}
      <SectionHeading title="Yoga" action={`${yogaPrograms.length} programs`} />
      <Card>
        <Text variant="bodyS" color={colors.inkMuted}>
          Three 30-day programs that build on each other: foundations, hips and spine, and balance.
          One variable moves at a time and nothing unlocks because a date arrived.
        </Text>
        <Button
          label="Open Yoga"
          variant="primary"
          onPress={() => router.push('/yoga')}
          style={styles.yogaAction}
          hint={yogaEnrolled ? `In progress: ${yogaEnrolled}` : 'Foundations · Mobility · Balance'}
          accessibilityHint="Opens the Yoga programs"
        />
      </Card>

      {/* The movement library is a reference, not a place to train from, so it
          sits inside Sessions rather than taking a tab of its own. */}
      <SectionHeading title="Movement library" action={`${allExercises.length} movements`} />
      <Card>
        <Text variant="bodyS" color={colors.inkMuted}>
          Every movement the app can ask you to do, with its setup, sensation cue, modification and
          its own illustration.
        </Text>
        <Button
          label="Open movement library"
          variant="secondary"
          onPress={() => router.push('/library')}
          style={styles.yogaAction}
          accessibilityHint="Opens the searchable movement library"
        />
      </Card>

      <SectionHeading title="Focus" />
      <View style={styles.chipWrap}>
        <Chip label="All" selected={category === null} onPress={() => setCategory(null)} />
        {sessionCategories.map((entry) => (
          <Chip
            key={entry.id}
            label={entry.title}
            selected={category === entry.id}
            onPress={() => setCategory(entry.id)}
            trailing={String(
              publishedSessions.filter((session) => session.categoryIds.includes(entry.id)).length,
            )}
          />
        ))}
      </View>

      <SectionHeading title="Length" />
      <View style={styles.chipWrap}>
        {BANDS.map((entry) => (
          <Chip
            key={entry.id}
            label={entry.label}
            selected={band === entry.id}
            onPress={() => setBand(entry.id)}
          />
        ))}
      </View>

      <SectionHeading title={`${sessions.length} session${sessions.length === 1 ? '' : 's'}`} />
      <View style={styles.stack}>
        {sessions.map((session, index) => {
          const built = sessionPlans.get(session.id);
          const source = sessionById.get(session.id);
          if (!built || !source) return null;
          return (
            <Reveal key={session.id} index={index}>
              <SessionCard
                session={source}
                built={built}
                onPress={() => router.push(`/session/${session.id}`)}
                footnote={`${formatDurationHuman(built.plan.wallClockSeconds)} start to finish`}
              />
            </Reveal>
          );
        })}
      </View>

      {sessions.length === 0 ? (
        <Text variant="bodyS" color={colors.inkMuted}>
          Nothing matches that combination yet. Try a wider length.
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = createStyles((c) => ({
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
  },
  stack: {
    gap: spacing[4],
  },
  yogaAction: {
    marginTop: spacing[4],
    alignSelf: 'flex-start',
  },
}));
