/**
 * Progress — gentle, non-competitive.
 *
 * Weekly minutes, a last-practised line, a body-area mix drawn as quiet bars,
 * and recent sessions. There is no streak counter and no missed-day language.
 */
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  Card,
  Divider,
  ListRow,
  Reveal,
  Screen,
  ScreenHeader,
  SectionHeading,
  StatTile,
  Text,
} from '@/components/ui';
import type { BodyArea } from '@/domain/content';
import { formatDurationHuman } from '@/domain/plan';
import {
  lastPracticedLabel,
  loadProgress,
  type ProgressSummary,
} from '@/services/progressService';
import { colors, radius, spacing } from '@/theme';

const AREA_LABELS: Partial<Record<BodyArea, string>> = {
  hips: 'Hips',
  spine: 'Spine',
  hamstrings: 'Hamstrings',
  quads: 'Quads',
  glutes: 'Glutes',
  'hip-flexors': 'Hip flexors',
  adductors: 'Inner thighs',
  calves: 'Calves',
  shoulders: 'Shoulders',
  'upper-back': 'Upper back',
  'side-body': 'Side body',
  breath: 'Breath',
};

export default function ProgressScreen() {
  const router = useRouter();
  const [summary, setSummary] = useState<ProgressSummary | null>(null);

  useFocusEffect(
    useCallback(() => {
      let mounted = true;
      loadProgress()
        .then((next) => {
          if (mounted) setSummary(next);
        })
        .catch(() => undefined);
      return () => {
        mounted = false;
      };
    }, []),
  );

  if (!summary) {
    return (
      <Screen>
        <ScreenHeader title="Progress" lede="Your history stays on this device." />
      </Screen>
    );
  }

  const thisWeek = summary.recent.filter((run) => isThisWeek(run.startedAtUtc));
  const areas = Object.entries(summary.bodyAreaSeconds)
    .filter(([, seconds]) => (seconds ?? 0) > 0)
    .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
    .slice(0, 6);
  const maxArea = Math.max(1, ...areas.map(([, seconds]) => seconds ?? 0));

  return (
    <Screen>
      <ScreenHeader
        overline="All time"
        title="Progress"
        lede={lastPracticedLabel(summary.lastPracticedUtc)}
      />

      <Reveal>
        <SectionHeading title="This week" />
        <View style={styles.tileRow}>
          <StatTile value={`${Math.round(summary.weekSeconds / 60)} min`} label="Moved" />
          <StatTile
            value={String(thisWeek.length)}
            label={thisWeek.length === 1 ? 'Session' : 'Sessions'}
          />
          <StatTile value={String(summary.sessionsCompleted)} label="Completed" />
        </View>
        <Text variant="caption" color={colors.inkFaint} style={styles.caption}>
          {formatDurationHuman(summary.totalSeconds)} practised all time. Stored on this device only.
        </Text>
      </Reveal>

      <Reveal index={2}>
        <SectionHeading title="Where the work went" />
        <Card>
          {areas.length === 0 ? (
            <Text variant="bodyS" color={colors.inkMuted}>
              Complete a session and the mix appears here.
            </Text>
          ) : (
            areas.map(([area, seconds]) => (
              <View key={area} style={styles.areaRow}>
                <Text variant="labelS" style={styles.areaLabel}>
                  {AREA_LABELS[area as BodyArea] ?? area}
                </Text>
                <View style={styles.areaTrack} accessibilityElementsHidden>
                  <View
                    style={[
                      styles.areaFill,
                      { width: `${Math.round(((seconds ?? 0) / maxArea) * 100)}%` },
                    ]}
                  />
                </View>
                <Text variant="caption">{Math.round((seconds ?? 0) / 60)}m</Text>
              </View>
            ))
          )}
        </Card>
      </Reveal>

      <Reveal index={3}>
        <SectionHeading title="Recent" />
      </Reveal>
      {summary.recent.length === 0 ? (
        <Text variant="bodyS" color={colors.inkMuted}>
          Finished sessions will be listed here, with the time you actually spent.
        </Text>
      ) : (
        <Reveal index={4}>
          <Card padding={spacing[5]}>
            {summary.recent.slice(0, 8).map((run, index, all) => (
              <ListRow
                key={run.id}
                title={run.sessionId.replace(/-/g, ' ')}
                caption={`${new Date(run.startedAtUtc).toLocaleDateString()} · ${
                  run.completedIntervals
                }/${run.totalIntervals} positions${run.mood ? ` · felt ${run.mood}` : ''}`}
                trailing={formatDurationHuman(run.actualSeconds)}
                last={index === all.length - 1}
                accessibilityLabel={`${run.sessionId.replace(/-/g, ' ')}, ${formatDurationHuman(
                  run.actualSeconds,
                )}`}
                onPress={() => router.push(`/session/${run.sessionId}`)}
              />
            ))}
          </Card>
        </Reveal>
      )}

      <Divider />
      <Text variant="caption" color={colors.inkFaint}>
        No streaks, no scores. Consistency is judged by you, not by the app.
      </Text>
    </Screen>
  );
}

function isThisWeek(iso: string): boolean {
  return Date.now() - new Date(iso).getTime() <= 7 * 24 * 60 * 60 * 1000;
}

const styles = StyleSheet.create({
  tileRow: {
    flexDirection: 'row',
    gap: spacing[3],
  },
  caption: {
    marginTop: spacing[3],
  },
  areaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingVertical: spacing[2],
  },
  areaLabel: {
    width: 96,
  },
  areaTrack: {
    flex: 1,
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    overflow: 'hidden',
  },
  areaFill: {
    height: 6,
    backgroundColor: colors.sage,
  },
});
