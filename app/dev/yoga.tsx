/**
 * Yoga review route — a human-review artifact, not a test.
 *
 * This screen exists because automated checks can prove *structure*: that every
 * day has thirty entries, that every asana resolves, that an advance moves one
 * variable by no more than ten percent, that a preview-only pose is never used.
 * They cannot prove that a figure looks like the movement it names, that a
 * floor-contact anchor is where a real body would rest, or that a cue reads
 * well to a person. That judgement needs eyes, and this is where those eyes go.
 *
 * Everything here renders through the **shipping** components — the same
 * `PoseStage`, the same `placeScene` anchoring, the same content — so what is
 * reviewed is what ships. A separate review renderer would drift, which is
 * exactly what happened once already in this project.
 *
 * Reachable in a release build from Profile → Yoga review. It reads the catalog
 * and nothing else: no network, no analytics.
 */
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';

import { PoseStage } from '@/components/movement/PoseStage';
import { contactGroups, placeScene } from '@/components/movement/scene';
import { figurePaths, resolveFigure, toPoses, VIEW_BOX } from '@/components/movement/rig';
import {
  BackButton,
  Button,
  Card,
  Chip,
  Divider,
  Screen,
  ScreenHeader,
  SectionHeading,
  Text,
} from '@/components/ui';
import { exerciseById, getIllustration } from '@/content/catalog';
import { yogaAsanaGraph, yogaPrograms } from '@/content/yoga';
import { formatDurationHuman } from '@/domain/plan';
import {
  RECOVERY_DAY_NUMBERS,
  yogaDayActiveSeconds,
  yogaDaySteps,
  yogaStepsToIntervals,
  type YogaAsanaNode,
  type YogaDay,
  type YogaProgram,
  type YogaVariant,
} from '@/domain/yoga';
import { yogaExercises } from '@/content/exercisesYoga';
import { yogaPreviewExercises } from '@/content/yogaPreview';
import { createStyles, colors, layout, spacing } from '@/theme';

type Tab = 'asanas' | 'days' | 'rules';

export default function YogaReviewScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<Tab>('asanas');
  const [animate, setAnimate] = useState(false);

  const stage = Math.min((width - layout.screenPadding * 2 - spacing[3]) / 2, 150);

  return (
    <Screen>
      <BackButton label="Profile" />
      <ScreenHeader
        overline="Human review"
        title="Yoga review"
        lede="Automated checks validate structure and coverage. They cannot certify that a pose looks like the movement it names. That is this screen's job."
      />

      <View style={styles.chipWrap}>
        <Chip label="Asanas" selected={tab === 'asanas'} onPress={() => setTab('asanas')} />
        <Chip label="All 90 days" selected={tab === 'days'} onPress={() => setTab('days')} />
        <Chip label="Unlock rules" selected={tab === 'rules'} onPress={() => setTab('rules')} />
      </View>

      {tab === 'asanas' ? (
        <>
          <View style={styles.row}>
            <Text variant="caption" color={colors.inkMuted}>
              {yogaAsanaGraph.length} nodes · {yogaExercises.length} published exercises ·{' '}
              {yogaPreviewExercises.length} preview-only
            </Text>
            <Button
              label={animate ? 'Motion on' : 'Motion off'}
              variant="secondary"
              onPress={() => setAnimate((value) => !value)}
              accessibilityHint="Toggles the looping animation on every pose on this screen"
            />
          </View>

          {yogaPreviewExercises.map((exercise) => (
            <Card key={exercise.id} variant="sunken" style={styles.card}>
              <Text variant="overline" color={colors.warmClay}>
                Preview only · no approved asset
              </Text>
              <Text variant="title" style={styles.cardTitle}>
                {exercise.title}
              </Text>
              <Text variant="bodyS" color={colors.inkMuted}>
                {exercise.position} · {exercise.bodyAreas.join(' · ')} · declared duration{' '}
                {formatDurationHuman(exercise.defaultDurationSeconds)}
              </Text>
              <Text variant="caption" color={colors.inkMuted} style={styles.cardBody}>
                {exercise.safetyNotes?.[0]?.text ?? ''}
              </Text>
            </Card>
          ))}

          {yogaAsanaGraph.map((node) => (
            <AsanaCard key={node.id} node={node} stage={stage} animate={animate} />
          ))}
        </>
      ) : null}

      {tab === 'days'
        ? yogaPrograms.map((program) => (
            <ProgramSection key={program.id} program={program} stage={stage} />
          ))
        : null}

      {tab === 'rules' ? (
        <>
          {yogaAsanaGraph.map((node) => (
            <Card key={node.id} variant="flat" style={styles.card} padding={spacing[4]}>
              <Text variant="titleS">{node.id}</Text>
              <Text variant="caption" color={colors.inkMuted} style={styles.cardBody}>
                level {node.level} · {node.programs.map((id) => id.replace('yoga-', '')).join(', ')}
                {node.baseline ? ' · baseline' : ''}
                {node.previewOnly ? ' · PREVIEW ONLY' : ''}
              </Text>
              <Divider />
              <Text variant="caption">
                Needs: {node.prerequisiteAsanaIds.join(', ') || 'nothing'}
                {node.prerequisiteFlags.length > 0 ? ` + ${node.prerequisiteFlags.join(', ')}` : ''}
              </Text>
              <Text variant="caption">
                Teaches: {node.grantsFlags.join(', ') || 'nothing new'}
              </Text>
              <Text variant="caption">
                Unlock feedback: effort ≤ {node.unlockFeedback.maxEffort}
                {node.unlockFeedback.requiresSteadyBalance ? ', balance steady' : ''}
                {node.unlockFeedback.requiresCalmBreath ? ', breath calm' : ''}
              </Text>
              <Text variant="caption" color={colors.inkMuted} style={styles.cardBody}>
                Locked: {node.explanationKeys.locked}
              </Text>
              <Text variant="caption" color={colors.inkMuted} style={styles.cardBody}>
                Unlocked: {node.explanationKeys.unlocked}
              </Text>
            </Card>
          ))}
        </>
      ) : null}

      <Text variant="caption" color={colors.inkFaint} style={styles.footnote}>
        Automated gates cover: thirty authored days per program, unique day signatures, review days
        at 7/14/21, one-variable advances capped at ten percent, prerequisite reachability, an
        approved visual for every published asana, and no preview-only pose in any day. They do not
        cover: whether a figure reads as the movement, whether a cue is clear, or whether the
        instructions are clinically appropriate.
      </Text>
    </Screen>
  );
}

/* -------------------------------------------------------------------------- */
/* One asana, both ends of its motion                                         */
/* -------------------------------------------------------------------------- */

function AsanaCard({
  node,
  stage,
  animate,
}: {
  node: YogaAsanaNode;
  stage: number;
  animate: boolean;
}) {
  const exercise = exerciseById.get(node.id) ?? null;
  const illustration = exercise ? getIllustration(exercise.illustrationId) : null;
  const position = exercise?.position ?? 'floor';

  /**
   * The static start and end frames, taken from the shipping keyframes and
   * rendered through the shipping canvas. If a movement is not legible from
   * these two stills, its animation is doing work the writing cannot support.
   */
  const frames = useMemo(() => {
    if (!illustration) return null;
    const first = { ...illustration, keyframes: [illustration.keyframes[0]!], loop: 'still' as const };
    const last = {
      ...illustration,
      keyframes: [illustration.keyframes[illustration.keyframes.length - 1]!],
      loop: 'still' as const,
    };
    return { first, last };
  }, [illustration]);

  /** The floor contact the shared scene layer actually anchors on. */
  const anchor = useMemo(() => {
    if (!illustration) return null;
    const poses = toPoses(illustration.keyframes);
    const figures = poses.map((pose) => resolveFigure(pose.root, pose.joints, illustration.view));
    const placement = placeScene({
      figures,
      position,
      plane: illustration.plane ?? 'ground',
    });
    const groups = figures[0] ? contactGroups(figures[0], position) : [];
    const lowest = Math.max(
      ...figures.flatMap((figure) =>
        figurePaths(figure).bounds
          ? [figurePaths(figure).bounds.maxY]
          : [0],
      ),
    );
    return {
      plane: illustration.plane ?? 'ground',
      onFloor: placement.onFloor,
      offsetY: placement.offsetY,
      groups: groups.map((group) => group.id),
      lowest: lowest + placement.offsetY,
      ground: VIEW_BOX.ground,
    };
  }, [illustration, position]);

  return (
    <Card style={styles.card}>
      <Text variant="overline">
        {node.baseline ? 'Baseline' : `Level ${node.level}`}
        {node.previewOnly ? ' · preview only' : ''} · {node.reviewStatus}
      </Text>
      <Text variant="title" style={styles.cardTitle}>
        {exercise?.title ?? node.id}
      </Text>
      <Text variant="caption" color={colors.inkMuted}>
        {node.sanskrit ?? node.id} · {position}
        {illustration ? ` · view ${illustration.view} · plane ${illustration.plane ?? 'ground'}` : ''}
        {illustration ? ` · ${illustration.loop}` : ''}
      </Text>

      {frames ? (
        <View style={styles.frameRow}>
          <PoseStage illustration={frames.first} position={position} width={stage} animate={animate} caption="Start frame" />
          <PoseStage illustration={frames.last} position={position} width={stage} animate={animate} caption="End frame" />
        </View>
      ) : (
        <Text variant="bodyS" color={colors.warmClay} style={styles.cardBody}>
          No approved illustration. This pose must not appear in a published day, and the session
          readiness check would block one that tried.
        </Text>
      )}

      <Text variant="caption" color={colors.inkMuted} style={styles.cardBody}>
        {illustration?.altText ?? 'No alt text.'}
      </Text>
      {illustration ? (
        <Text variant="caption" color={colors.inkMuted} style={styles.cardBody}>
          Teaches: {illustration.motionNote}
        </Text>
      ) : null}
      {anchor ? (
        <Text variant="caption" color={colors.inkMuted} style={styles.cardBody}>
          Anchoring: {anchor.onFloor ? 'floor line' : 'centred (no floor)'} · contacts{' '}
          {anchor.groups.join(' + ') || 'none'} · offset {anchor.offsetY.toFixed(0)} · lowest point{' '}
          {anchor.lowest.toFixed(0)} of {anchor.ground}
        </Text>
      ) : null}
      {illustration?.context && illustration.context.length > 0 ? (
        <Text variant="caption" color={colors.inkMuted} style={styles.cardBody}>
          Context drawn: {illustration.context.join(', ')}
        </Text>
      ) : null}
      <Text variant="caption" color={colors.inkMuted} style={styles.cardBody}>
        Safer option: {node.supportedModification}
      </Text>
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/* One program, every day and every variant                                   */
/* -------------------------------------------------------------------------- */

function ProgramSection({ program, stage }: { program: YogaProgram; stage: number }) {
  return (
    <>
      <SectionHeading title={program.title} action={`${program.days.length} days`} />
      <Card variant="flat">
        <Text variant="bodyS">{program.focus}</Text>
        <Text variant="caption" color={colors.inkMuted} style={styles.cardBody}>
          For: {program.audience}
        </Text>
        <Text variant="caption" color={colors.inkMuted} style={styles.cardBody}>
          Equipment: {program.equipment.join(', ') || 'none'} · review status {program.reviewStatus}
        </Text>
        {program.requiresCompletionOf ? (
          <Text variant="caption" color={colors.inkMuted} style={styles.cardBody}>
            Requires {program.requiresCompletionOf.minCompletedDays} completed days of{' '}
            {program.requiresCompletionOf.programId}: {program.requiresCompletionOf.pathExplanation}
          </Text>
        ) : null}
      </Card>
      {program.days.map((day) => (
        <DayCard key={day.id} day={day} stage={stage} />
      ))}
    </>
  );
}

function DayCard({ day, stage }: { day: YogaDay; stage: number }) {
  const variants: YogaVariant[] = ['base', 'repeat'];
  if (day.advance) variants.push('advance');

  return (
    <Card variant="flat" style={styles.card} padding={spacing[4]}>
      <Text variant="overline">
        Day {day.dayNumber} · {day.kind}
        {RECOVERY_DAY_NUMBERS.includes(day.dayNumber) ? ' (scheduled review)' : ''} · {day.intensity}
      </Text>
      <Text variant="titleS" style={styles.cardTitle}>
        {day.title}
      </Text>
      <Text variant="bodyS" color={colors.inkMuted}>
        {day.objective}
      </Text>

      <Divider />

      <Text variant="caption">
        Unlocks: {day.unlockCandidateIds.join(', ') || 'nothing'}
      </Text>
      <Text variant="caption">
        Assumes: {day.requiredCapabilities.join(', ') || 'nothing'}
      </Text>
      <Text variant="caption">
        Cautions: {day.cautionTags.join(', ') || 'none'}
      </Text>
      <Text variant="caption" color={colors.inkMuted} style={styles.cardBody}>
        {day.noAdvanceReason ?? 'Has an authored advance variation.'}
      </Text>

      {variants.map((variant) => {
        const steps = yogaDaySteps(day, variant);
        const intervals = yogaStepsToIntervals(steps);
        return (
          <View key={variant} style={styles.variantBlock}>
            <Text variant="overline">
              {variant} · {formatDurationHuman(yogaDayActiveSeconds(day, variant))} active ·{' '}
              {intervals.length} intervals
            </Text>
            {steps.map((step, index) => (
              <Text key={`${step.asana}-${index}`} variant="caption" color={colors.inkMuted}>
                {String(index + 1).padStart(2, ' ')}. {step.asana} — {step.seconds}s
                {step.perSide ? ' each side' : ''}
              </Text>
            ))}
          </View>
        );
      })}

      <View style={styles.frameRow}>
        {[...new Set(day.requiredAsanaIds)]
          .map((id) => exerciseById.get(id) ?? null)
          .filter((exercise): exercise is NonNullable<typeof exercise> => Boolean(exercise))
          .slice(0, 4)
          .map((exercise) => (
            <PoseStage
              key={exercise.id}
              illustration={getIllustration(exercise.illustrationId)}
              position={exercise.position}
              width={stage}
              animate={false}
              caption={exercise.title}
            />
          ))}
      </View>
    </Card>
  );
}

const styles = createStyles((c) => ({
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
    marginTop: spacing[4],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[3],
    marginTop: spacing[5],
  },
  card: {
    marginTop: spacing[4],
  },
  cardTitle: {
    marginTop: spacing[1],
  },
  cardBody: {
    marginTop: spacing[2],
  },
  frameRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[3],
    marginTop: spacing[3],
  },
  variantBlock: {
    marginTop: spacing[3],
  },
  footnote: {
    marginTop: spacing[8],
    borderTopWidth: layout.hairline,
    borderTopColor: c.line,
    paddingTop: spacing[4],
  },
}));
