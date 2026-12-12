/**
 * The movement library.
 *
 * Reached from Sessions: it is a reference for every movement the app can ask
 * you to do, not a place to train from. Searchable by name, alias and body
 * area, and browsed by shape — every row shows its own pose.
 */
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';

import { ExerciseRow } from '@/components/session';
import {
  BackButton,
  Chip,
  Reveal,
  Screen,
  ScreenHeader,
  SectionHeading,
  Text,
} from '@/components/ui';
import { allExercises, searchExercises } from '@/content/catalog';
import type { MovementMode } from '@/domain/content';
import { createStyles, colors, fontFamily, layout, radius, spacing } from '@/theme';

const MODES: { id: MovementMode | 'any'; label: string }[] = [
  { id: 'any', label: 'All movement' },
  { id: 'static', label: 'Holds' },
  { id: 'dynamic', label: 'Moving' },
  { id: 'mixed', label: 'Mixed' },
];

export default function LibraryScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<MovementMode | 'any'>('any');

  const results = useMemo(() => {
    const found = searchExercises(query);
    return mode === 'any' ? found : found.filter((exercise) => exercise.mode === mode);
  }, [query, mode]);

  return (
    <Screen>
      <BackButton />
      <ScreenHeader
        overline={`${allExercises.length} movements`}
        title="Movement library"
        lede="Every movement in the library, with setup, sensation, modification and its own illustration."
      />

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search movements or body areas"
        placeholderTextColor={colors.inkFaint}
        accessibilityLabel="Search movements"
        returnKeyType="search"
        style={styles.input}
      />

      <View style={styles.chipWrap}>
        {MODES.map((entry) => (
          <Chip
            key={entry.id}
            label={entry.label}
            selected={mode === entry.id}
            onPress={() => setMode(entry.id)}
          />
        ))}
      </View>

      <SectionHeading
        title={`${results.length} movement${results.length === 1 ? '' : 's'}`}
        action={query ? `for “${query}”` : undefined}
      />

      <View>
        {results.map((exercise, index) => (
          <Reveal key={exercise.id} index={index}>
            <ExerciseRow
              exercise={exercise}
              trailing={`${exercise.setup.length} setup step${exercise.setup.length === 1 ? '' : 's'}`}
              last={index === results.length - 1}
              onPress={() => router.push(`/exercise/${exercise.id}`)}
            />
          </Reveal>
        ))}
        {results.length === 0 ? (
          <Text variant="bodyS" color={colors.inkMuted}>
            Nothing matches that yet. Try a body area like “hips” or a shape like “pigeon”.
          </Text>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = createStyles((c) => ({
  input: {
    minHeight: layout.minTouchTarget,
    marginTop: spacing[4],
    borderRadius: radius.pill,
    borderWidth: layout.hairline,
    borderColor: c.line,
    backgroundColor: c.surface,
    paddingHorizontal: spacing[5],
    fontFamily: fontFamily.sans,
    fontSize: 16,
    color: c.ink,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
    marginTop: spacing[4],
  },
}));
