/**
 * Yoga day detail.
 *
 * Shows what the day asks for, which variant is recommended and why, and every
 * movement in it with its own guidance one tap away. Starting the day hands the
 * interval queue to the shipping session player, so pausing, skipping, going
 * back, the locked-screen behaviour and interruption recovery are all the same
 * code path as every other session in the app.
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { PoseStage } from '@/components/movement/PoseStage';
import {
  BackButton,
  Button,
  Card,
  Pill,
  Reveal,
  Screen,
  ScreenHeader,
  SectionHeading,
  Text,
} from '@/components/ui';
import { PendingVisual, SafetyPanel, VariantRow } from '@/components/yoga';
import { exerciseById, getIllustration } from '@/content/catalog';
import type { Exercise } from '@/domain/content';
import { yogaAsanaById, yogaProgramById } from '@/content/yoga';
import { dayByNumber, yogaDayActiveSeconds, yogaDaySteps, type YogaProgramId, type YogaVariant } from '@/domain/yoga';
import { exerciseCautions } from '@/domain/safety';
import { currentRecommendation, dayReadiness, startYogaDay } from '@/services/yogaService';
import { useYogaStore } from '@/stores/yogaStore';
import { createStyles, colors, layout, spacing } from '@/theme';

export default function YogaDayScreen() {
  const params = useLocalSearchParams<{ programId: string; dayNumber: string }>();
  const router = useRouter();
  const programId = String(params.programId) as YogaProgramId;
  const dayNumber = Number(params.dayNumber);
  const program = yogaProgramById.get(programId) ?? null;
  const day = program ? dayByNumber(program, dayNumber) : null;

  const state = useYogaStore((store) => store.state);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<YogaVariant | null>(null);

  const recommendation = useMemo(
    () => (state && state.programId === programId ? currentRecommendation(state) : null),
    [state, programId],
  );

  /**
   * Variants are de-duplicated by their movement sequence: a review day's
   * "recovery" path *is* its ease path, and offering the same session twice
   * under two names would be a lie about the choice on offer.
   */
  const variants = useMemo(() => {
    if (!day) return [];
    const seen = new Set<string>();
    const order: YogaVariant[] = [];
    const push = (variant: YogaVariant) => {
      if (variant === 'advance' && !day.advance) return;
      const signature = yogaDaySteps(day, variant)
        .map((step) => `${step.asana}:${step.seconds}`)
        .join('|');
      if (seen.has(signature)) return;
      seen.add(signature);
      order.push(variant);
    };
    const preferred: YogaVariant[] =
      recommendation && recommendation.dayNumber === dayNumber ? [recommendation.variant] : [];
    for (const variant of preferred) push(variant);
    push('base');
    push('repeat');
    push('advance');
    return order;
  }, [day, recommendation, dayNumber]);

  const active = selected ?? variants[0] ?? 'base';

  if (!program || !day) {
    return (
      <Screen>
        <BackButton label="Yoga" />
        <Text variant="displayL">Day not found</Text>
      </Screen>
    );
  }

  const steps = yogaDaySteps(day, active);
  const curated = [...new Set(steps.map((step) => step.asana))]
    .map((id) => yogaAsanaById.get(id))
    .filter((node): node is NonNullable<typeof node> => Boolean(node));

  const cautionNotes = curated
    .map((node) => exerciseById.get(node.id))
    .filter((exercise): exercise is Exercise => Boolean(exercise))
    .flatMap((exercise) => exerciseCautions(exercise));
  const cautions = [...new Map(cautionNotes.map((note) => [note.text, note])).values()];

  return (
    <Screen>
      <BackButton label={`Day ${day.dayNumber - 1 <= 0 ? program.title : `Day ${day.dayNumber - 1}`}`} />
      <ScreenHeader
        overline={`${program.title} · day ${day.dayNumber} of ${program.days.length}`}
        title={day.title}
        lede={day.objective}
        right={<Pill label={day.kind === 'recovery' ? 'Review day' : day.intensity} tone={day.kind === 'recovery' ? 'sage' : 'muted'} />}
      />

      <View style={styles.pillRow}>
        <Pill label={`${Math.round(yogaDayActiveSeconds(day, active) / 60)} min active`} tone="muted" />
        <Pill label={`${curated.length} movements`} tone="muted" />
        <Pill label={program.equipment.join(' · ') || 'No equipment'} tone="muted" />
      </View>

      <SectionHeading title="Choose the path" />
      <Card variant="flat">
        {variants.map((variant) => (
          <VariantRow
            key={variant}
            variant={variant}
            readiness={dayReadiness(day, variant)}
            recommended={recommendation?.dayNumber === day.dayNumber && recommendation.variant === variant}
            onPress={() => setSelected(variant)}
          />
        ))}
        {!day.advance && day.noAdvanceReason ? (
          <Text variant="caption" color={colors.inkMuted} style={styles.paragraph}>
            {day.noAdvanceReason}
          </Text>
        ) : null}
      </Card>

      <Button
        label={`Begin Day ${day.dayNumber}`}
        loading={busy}
        disabled={!dayReadiness(day, active).canStart}
        hint={
          dayReadiness(day, active).canStart
            ? `${dayReadiness(day, active).formattedDuration} of movement`
            : 'This day cannot start until its artwork is approved'
        }
        onPress={async () => {
          setBusy(true);
          try {
            const { runId } = await startYogaDay(programId, day.dayNumber, active);
            router.push(`/player/${runId}`);
          } finally {
            setBusy(false);
          }
        }}
        style={styles.begin}
        accessibilityHint={`Starts day ${day.dayNumber}. There is a three second preparation before the first position.`}
      />

      <SectionHeading title="The sequence" action={`${steps.length} intervals`} />
      <View style={styles.stack}>
        {curated.map((node, index) => {
          const exercise = exerciseById.get(node.id);
          if (!exercise) return null;
          const illustration = getIllustration(exercise.illustrationId);
          const held = steps
            .filter((step) => step.asana === node.id)
            .reduce((sum, step) => sum + step.seconds * (step.perSide ? 2 : 1), 0);
          const stageWidth = 96;
          return (
            <Reveal key={node.id} index={index}>
              <Card padding={spacing[4]}>
                <View style={styles.movement}>
                  {illustration ? (
                    <PoseStage
                      illustration={illustration}
                      position={exercise.position}
                      width={stageWidth}
                      animate={false}
                      accessibilityLabel={illustration.altText}
                    />
                  ) : (
                    <PendingVisual width={stageWidth} height={stageWidth} />
                  )}
                  <View style={styles.movementText}>
                    <Text variant="titleS">{exercise.title}</Text>
                    <Text variant="caption" color={colors.inkMuted} style={styles.movementMeta}>
                      {node.sanskrit ? `${node.sanskrit} · ` : ''}
                      {Math.round(held / 15) * 15}s total
                      {steps.some((step) => step.asana === node.id && step.perSide) ? ' · each side' : ''}
                    </Text>
                    <Text variant="bodyS" style={styles.movementCue}>
                      {exercise.sensationCue}
                    </Text>
                    <Button
                      label="How to do it"
                      variant="ghost"
                      onPress={() => router.push(`/exercise/${exercise.id}`)}
                      accessibilityHint={`Opens setup, sensation, avoid and modification guidance for ${exercise.title}`}
                    />
                  </View>
                </View>
              </Card>
            </Reveal>
          );
        })}
      </View>

      <SafetyPanel
        day={day}
        cautions={cautions
          .filter((note) => note.severity === 'caution')
          .map((note) => note.text)}
      />

      <Text variant="caption" color={colors.inkFaint} style={styles.footnote}>
        A three-second preparation and a five-second transition are added around each position, so
        the wall-clock time is a little longer than the active total.
      </Text>
    </Screen>
  );
}

const styles = createStyles((c) => ({
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
    marginTop: spacing[3],
  },
  paragraph: {
    marginTop: spacing[3],
  },
  begin: {
    marginTop: spacing[4],
    alignSelf: 'flex-start',
  },
  stack: {
    gap: spacing[3],
  },
  movement: {
    flexDirection: 'row',
    gap: spacing[4],
  },
  movementText: {
    flex: 1,
    gap: spacing[1],
  },
  movementMeta: {
    marginTop: 1,
  },
  movementCue: {
    marginTop: spacing[2],
  },
  footnote: {
    marginTop: spacing[5],
    borderTopWidth: layout.hairline,
    borderTopColor: c.line,
    paddingTop: spacing[3],
  },
}));
