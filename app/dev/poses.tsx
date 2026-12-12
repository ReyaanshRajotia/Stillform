/**
 * Exercise Visual Review — the production review surface.
 *
 * Renders every published exercise through the *shipping* `PoseCanvas` — the
 * same component the cards, the detail screen and the player use — so what a
 * reviewer approves here is what users see. No parallel renderer exists.
 *
 * Per exercise: the visual (static, or animated on demand), its id, review
 * status, declared body position, scene furniture, mirror eligibility, loop
 * mode, keyframe count, alt text, motion note (the form-focus source) and its
 * deterministic visual signature. Filters cover review status, body position,
 * mode and problems, so a reviewer can isolate exactly the cohort to sign off.
 *
 * Automated validation confirms coverage, data integrity, required anchors,
 * orientation declarations and no missing fallback assets. It cannot determine
 * whether every pose is medically or visually correct — that is what this
 * screen, and a human, are for.
 */
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { PoseCanvas } from '@/components/movement/PoseCanvas';
import { BackButton, Card, Chip, Divider, Screen, Text } from '@/components/ui';
import { allExercises, allIllustrations, illustrationById } from '@/content/catalog';
import { reviewStatusOf } from '@/domain/content';
import { visualSignature } from '@/domain/visualSignature';
import { createStyles, colors, spacing } from '@/theme';

type StatusFilter = 'all' | 'approved' | 'draft';
type ModeFilter = 'all' | 'static' | 'dynamic';
type PositionFilter = 'all' | 'standing' | 'seated' | 'floor-based' | 'lying';
type ProblemFilter = 'all' | 'problems';

type Row = {
  exerciseId: string;
  title: string;
  position: string;
  mode: 'static' | 'dynamic' | 'mixed';
  specId: string | null;
  reviewStatus: 'draft' | 'approved' | 'missing';
  view: string;
  plane: string;
  context: readonly string[];
  loop: string;
  keyframes: number;
  altText: string;
  motionNote: string;
  signature: string;
  problems: string[];
};

const FLOOR_BASED = new Set(['floor', 'kneeling', 'quadruped']);

function buildRows(): Row[] {
  return allExercises.map((exercise) => {
    const spec = illustrationById.get(exercise.illustrationId) ?? null;
    const problems: string[] = [];
    if (!spec) problems.push('no illustration resolves');
    else {
      if (reviewStatusOf(spec) !== 'approved') problems.push('review status is draft');
      if (!spec.altText?.trim()) problems.push('missing alt text');
      if (!spec.motionNote?.trim()) problems.push('missing motion note');
      const ctx = spec.context ?? [];
      if (exercise.equipment.includes('wall') && !ctx.includes('wall'))
        problems.push('needs a wall that the scene does not draw');
      if (exercise.equipment.includes('chair') && !ctx.includes('chair'))
        problems.push('needs a chair that the scene does not draw');
    }
    return {
      exerciseId: exercise.id,
      title: exercise.title,
      position: exercise.position,
      mode: exercise.mode,
      specId: spec?.id ?? null,
      reviewStatus: spec ? reviewStatusOf(spec) : 'missing',
      view: spec?.view ?? '—',
      plane: spec?.plane ?? 'ground',
      context: spec?.context ?? [],
      loop: spec?.loop ?? '—',
      keyframes: spec?.keyframes.length ?? 0,
      altText: spec?.altText ?? '',
      motionNote: spec?.motionNote ?? '',
      signature: spec ? visualSignature(spec, exercise) : '—',
      problems,
    };
  });
}

export default function PoseGalleryScreen() {
  const router = useRouter();
  const [animate, setAnimate] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [modeFilter, setModeFilter] = useState<ModeFilter>('all');
  const [positionFilter, setPositionFilter] = useState<PositionFilter>('all');
  const [problemFilter, setProblemFilter] = useState<ProblemFilter>('all');

  const rows = useMemo(buildRows, []);

  const filtered = useMemo(
    () =>
      rows.filter((row) => {
        if (statusFilter === 'approved' && row.reviewStatus !== 'approved') return false;
        if (statusFilter === 'draft' && row.reviewStatus === 'approved') return false;
        if (modeFilter === 'static' && row.mode !== 'static') return false;
        if (modeFilter === 'dynamic' && row.mode === 'static') return false;
        if (positionFilter === 'standing' && row.position !== 'standing') return false;
        if (positionFilter === 'seated' && row.position !== 'seated') return false;
        if (positionFilter === 'floor-based' && !FLOOR_BASED.has(row.position)) return false;
        if (positionFilter === 'lying' && row.position !== 'supine' && row.position !== 'prone')
          return false;
        if (problemFilter === 'problems' && row.problems.length === 0) return false;
        return true;
      }),
    [rows, statusFilter, modeFilter, positionFilter, problemFilter],
  );

  const problemCount = useMemo(
    () => rows.filter((row) => row.problems.length > 0).length,
    [rows],
  );

  return (
    <Screen>
      <BackButton label="Close review" onPress={() => router.back()} />
      <Text variant="displayL">Exercise visual review</Text>
      <Text variant="bodyS" color={colors.inkMuted} style={styles.lede}>
        All {rows.length} published movements, each through the same component the app ships.
        Static holds show one stable pose with an optional breath pulse; dynamic movements loop
        through their keyframes when animated. Automated checks cover coverage, anchors,
        orientation and integrity — they cannot certify that a pose reads correctly. That is
        decided here, by a person.
      </Text>

      <View style={styles.filterBlock}>
        <Text variant="overline">Review status</Text>
        <View style={styles.chipRow}>
          {(['all', 'approved', 'draft'] as const).map((value) => (
            <Chip
              key={value}
              label={value}
              selected={statusFilter === value}
              onPress={() => setStatusFilter(value)}
            />
          ))}
        </View>

        <Text variant="overline">Movement mode</Text>
        <View style={styles.chipRow}>
          {(['all', 'static', 'dynamic'] as const).map((value) => (
            <Chip
              key={value}
              label={value}
              selected={modeFilter === value}
              onPress={() => setModeFilter(value)}
            />
          ))}
        </View>

        <Text variant="overline">Body position</Text>
        <View style={styles.chipRow}>
          {(['all', 'standing', 'seated', 'floor-based', 'lying'] as const).map((value) => (
            <Chip
              key={value}
              label={value}
              selected={positionFilter === value}
              onPress={() => setPositionFilter(value)}
            />
          ))}
        </View>

        <View style={styles.chipRow}>
          <Chip
            label={problemFilter === 'problems' ? 'problems only' : 'all rows ok'}
            selected={problemFilter === 'problems'}
            onPress={() => setProblemFilter(problemFilter === 'problems' ? 'all' : 'problems')}
          />
          {problemCount > 0 ? (
            <Text variant="caption" color={colors.warmClay}>
              {problemCount} with problems
            </Text>
          ) : null}
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.toggleWrap}>
        <View style={styles.toggle}>
          <Chip label="Still poses" selected={!animate} onPress={() => setAnimate(false)} />
          <Chip label="Animate all" selected={animate} onPress={() => setAnimate(true)} />
        </View>
      </ScrollView>

      <View>
        {filtered.map((row) => {
          const spec = row.specId ? illustrationById.get(row.specId) ?? null : null;
          return (
            <Card key={row.exerciseId} style={styles.card}>
              <View style={styles.headerRow}>
                <View style={styles.headerText}>
                  <Text variant="titleS">{row.title}</Text>
                  <Text variant="caption" color={colors.inkMuted}>
                    {row.exerciseId} · {row.position} · {row.mode} · {row.view} view ·{' '}
                    {row.plane} plane
                  </Text>
                </View>
                <Text
                  variant="caption"
                  color={
                    row.reviewStatus === 'approved'
                      ? colors.sageDeep
                      : colors.warmClay
                  }
                >
                  {row.reviewStatus}
                </Text>
              </View>

              <Divider />

              <PoseCanvas
                illustration={spec}
                position={row.position as never}
                width={200}
                emphasis="muted"
                animate={animate}
              />

              <Divider />

              <Text variant="caption" color={colors.inkMuted}>
                visual {row.specId ?? 'none'} · {row.loop} · {row.keyframes} keyframe
                {row.keyframes === 1 ? '' : 's'}
              </Text>
              <Text variant="caption" color={colors.inkMuted}>
                scene: {row.context.length > 0 ? row.context.join(', ') : 'bare floor'} ·
                signature {row.signature}
              </Text>
              <Text variant="caption" color={colors.inkMuted}>
                alt: {row.altText || '—'}
              </Text>
              <Text variant="caption" color={colors.inkMuted}>
                form focus: {row.motionNote || '—'}
              </Text>

              {row.problems.length > 0 ? (
                <View style={styles.problems}>
                  {row.problems.map((problem) => (
                    <Text key={problem} variant="caption" color={colors.warmClay}>
                      ⚠ {problem}
                    </Text>
                  ))}
                </View>
              ) : null}
            </Card>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = createStyles((c) => ({
  lede: {
    marginTop: spacing[2],
    marginBottom: spacing[5],
  },
  filterBlock: {
    gap: spacing[2],
    marginBottom: spacing[4],
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
    alignItems: 'center',
  },
  toggleWrap: {
    marginBottom: spacing[4],
    flexGrow: 0,
  },
  toggle: {
    flexDirection: 'row',
    gap: spacing[2],
  },
  card: {
    width: 260,
    marginBottom: spacing[4],
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing[2],
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  problems: {
    marginTop: spacing[2],
    gap: 2,
  },
}));
