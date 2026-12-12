/**
 * Yoga asana library.
 *
 * Every asana in the graph, with its level, what it builds on, whether it is
 * available, and — for the poses that are not — the sentence that says why. The
 * preview-only positions are shown here too, plainly marked: it is more honest
 * to describe what the app will not teach than to pretend it does not exist.
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { PoseStage } from '@/components/movement/PoseStage';
import { exerciseById, getIllustration } from '@/content/catalog';
import {
  BackButton,
  Card,
  Chip,
  Reveal,
  Screen,
  ScreenHeader,
  SectionHeading,
  Text,
} from '@/components/ui';
import { AsanaRow, LockReason, PendingVisual } from '@/components/yoga';
import { yogaAsanaById, yogaExerciseById, yogaProgramById } from '@/content/yoga';
import type { YogaProgramId } from '@/domain/yoga';
import { asanaLibrary, type AsanaLibraryEntry } from '@/services/yogaService';
import { useYogaStore } from '@/stores/yogaStore';
import { createStyles, colors, layout, spacing } from '@/theme';

type Filter = 'all' | 'available' | 'locked';

export default function YogaAsanaLibraryScreen() {
  const params = useLocalSearchParams<{ programId: string }>();
  const router = useRouter();
  const programId = String(params.programId) as YogaProgramId;
  const program = yogaProgramById.get(programId) ?? null;

  const state = useYogaStore((store) => store.state);
  const open = useYogaStore((store) => store.open);
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState<AsanaLibraryEntry | null>(null);

  useEffect(() => {
    if (program) void open(programId);
  }, [open, program, programId]);

  /**
   * The library reads the *merged* exercise map: the shipping catalog plus the
   * preview-only entries. Without them the screen would claim to describe the
   * positions the app will not teach and then silently omit all five, which is
   * the opposite of honest.
   */
  const exercises = useMemo(() => yogaExerciseById(exerciseById), []);

  const entries = useMemo(() => asanaLibrary(state, exercises), [state, exercises]);

  const filtered = entries.filter((entry) => {
    if (filter === 'available') return entry.lock.unlocked;
    if (filter === 'locked') return !entry.lock.unlocked;
    return true;
  });

  const available = entries.filter((entry) => entry.lock.unlocked).length;

  if (!program) {
    return (
      <Screen>
        <BackButton label="Yoga" />
        <Text variant="displayL">Program not found</Text>
      </Screen>
    );
  }

  const selectedExercise = selected ? exercises.get(selected.node.id) ?? null : null;
  const selectedIllustration = selectedExercise
    ? getIllustration(selectedExercise.illustrationId)
    : null;

  return (
    <Screen>
      <BackButton label={program.title} />
      <ScreenHeader
        overline={`${available} of ${entries.length} available`}
        title="Asana library"
        lede="Every pose the three programs use, with what it builds on and what it teaches. A pose becomes available by practising the days that lead to it — never by waiting."
      />

      <View style={styles.chipWrap}>
        <Chip label="All" selected={filter === 'all'} onPress={() => setFilter('all')} />
        <Chip
          label="Available"
          selected={filter === 'available'}
          onPress={() => setFilter('available')}
          trailing={String(available)}
        />
        <Chip
          label="Locked"
          selected={filter === 'locked'}
          onPress={() => setFilter('locked')}
          trailing={String(entries.length - available)}
        />
      </View>

      <SectionHeading title={`${filtered.length} pose${filtered.length === 1 ? '' : 's'}`} />
      <Card variant="flat" padding={spacing[4]}>
        {filtered.map((entry, index) => (
          <AsanaRow
            key={entry.node.id}
            entry={entry}
            last={index === filtered.length - 1}
            onPress={() => setSelected(entry)}
          />
        ))}
      </Card>

      {selected && selectedExercise ? (
        <Reveal>
          <SectionHeading title={selectedExercise.title} />
          <Card>
            <View style={styles.detail}>
              {selectedIllustration ? (
                <PoseStage
                  illustration={selectedIllustration}
                  position={selectedExercise.position}
                  width={110}
                  animate={false}
                  accessibilityLabel={selectedIllustration.altText}
                />
              ) : (
                <PendingVisual width={110} height={110} />
              )}
              <View style={styles.detailText}>
                <Text variant="overline">
                  {selected.node.sanskrit ?? selectedExercise.position} · level {selected.node.level}
                </Text>
                <Text variant="bodyS" style={styles.detailLine}>
                  {selected.node.baseExpression}
                </Text>
                {selected.node.advancedExpression ? (
                  <Text variant="bodyS" color={colors.inkMuted} style={styles.detailLine}>
                    Advanced: {selected.node.advancedExpression}
                  </Text>
                ) : null}
              </View>
            </View>

            <LockReason lock={selected.lock} />

            <Text variant="overline" style={styles.detailBlock}>
              Safer option
            </Text>
            <Text variant="bodyS" color={colors.inkMuted}>
              {selected.node.supportedModification}
            </Text>

            {selected.node.cautionTags.length > 0 ? (
              <>
                <Text variant="overline" color={colors.warmClay} style={styles.detailBlock}>
                  Cautions
                </Text>
                <Text variant="bodyS" color={colors.warmClay}>
                  {selected.node.cautionTags.join(', ').replace(/-/g, ' ')}
                </Text>
              </>
            ) : null}

            <Text variant="overline" style={styles.detailBlock}>
              Prerequisites
            </Text>
            <Text variant="bodyS" color={colors.inkMuted}>
              {selected.node.prerequisiteAsanaIds.length === 0
                ? 'Nothing — this is a starting pose.'
                : selected.node.prerequisiteAsanaIds
                    .map((id) => yogaAsanaById.get(id)?.id ?? id)
                    .join(', ')}
            </Text>
          </Card>
        </Reveal>
      ) : null}

      <Text variant="caption" color={colors.inkFaint} style={styles.footnote}>
        Guidance for these poses is written for a general, healthy adult and still needs review by a
        qualified teacher or clinician before release. The app makes no therapeutic claim.
      </Text>
    </Screen>
  );
}

const styles = createStyles((c) => ({
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
    marginTop: spacing[4],
  },
  detail: {
    flexDirection: 'row',
    gap: spacing[4],
    marginBottom: spacing[3],
  },
  detailText: {
    flex: 1,
    gap: spacing[1],
  },
  detailLine: {
    marginTop: spacing[2],
  },
  detailBlock: {
    marginTop: spacing[4],
  },
  footnote: {
    marginTop: spacing[6],
    borderTopWidth: layout.hairline,
    borderTopColor: c.line,
    paddingTop: spacing[3],
  },
}));
