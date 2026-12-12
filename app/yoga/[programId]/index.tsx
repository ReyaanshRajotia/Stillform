/**
 * Yoga program overview.
 *
 * The whole 30 days on one screen, with the recommended day obvious, the reason
 * for it stated in plain language, and the calendar marks explained rather than
 * left as a code. Unlocked asanas are listed with the sentence that unlocked
 * them, because "why can I do this now" deserves an answer too.
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { View } from 'react-native';

import {
  BackButton,
  Button,
  Card,
  Reveal,
  Screen,
  ScreenHeader,
  SectionHeading,
  StatTile,
  Text,
} from '@/components/ui';
import {
  CalendarLegend,
  DAY_STATUS_LABEL,
  LockedNotice,
  ProgramCalendar,
  RecommendationCard,
  dayVisualStatus,
} from '@/components/yoga';
import { yogaAsanaById, yogaProgramById } from '@/content/yoga';
import { exerciseById } from '@/content/catalog';
import { dayByNumber, type YogaProgramId } from '@/domain/yoga';
import {
  asanaLibrary,
  buildYogaRun,
  currentRecommendation,
  dayReadiness,
} from '@/services/yogaService';
import { useYogaStore } from '@/stores/yogaStore';
import { createStyles, colors, spacing } from '@/theme';

export default function YogaProgramScreen() {
  const params = useLocalSearchParams<{ programId: string }>();
  const router = useRouter();
  const programId = String(params.programId) as YogaProgramId;
  const program = yogaProgramById.get(programId) ?? null;

  const state = useYogaStore((store) => store.state);
  const availability = useYogaStore((store) => store.availability);
  const open = useYogaStore((store) => store.open);
  const start = useYogaStore((store) => store.start);
  const loading = useYogaStore((store) => store.loading);

  useEffect(() => {
    if (program) void open(programId);
  }, [open, program, programId]);

  const recommendation = useMemo(
    () => (state && state.programId === programId ? currentRecommendation(state) : null),
    [state, programId],
  );

  const currentDay = useMemo(
    () => (state && recommendation ? dayByNumber(program!, recommendation.dayNumber) : null),
    [state, recommendation, program],
  );

  const readiness = useMemo(() => {
    if (!currentDay || !recommendation) return null;
    return dayReadiness(currentDay, recommendation.variant);
  }, [currentDay, recommendation]);

  const unlocked = useMemo(() => {
    if (!state) return [];
    return asanaLibrary(state).filter((entry) => entry.lock.unlocked);
  }, [state]);

  if (!program) {
    return (
      <Screen>
        <BackButton />
        <Text variant="displayL">Program not found</Text>
      </Screen>
    );
  }

  const enrolled = Boolean(state && state.programId === programId);
  const plan = currentDay ? buildYogaRun(programId, currentDay.dayNumber, recommendation?.variant ?? 'base', exerciseById) : null;

  return (
    <Screen>
      <BackButton label="Yoga" />
      <ScreenHeader
        overline={program.subtitle}
        title={program.title}
        lede={program.focus}
        right={<Text variant="caption">{program.days.length} days</Text>}
      />

      {!enrolled ? (
        <Reveal>
          <Card>
            <Text variant="overline">Before you start</Text>
            <Text variant="bodyS" style={styles.paragraph}>
              {availability?.explanation ??
                'This program builds on a baseline, and the app will say what that baseline is.'}
            </Text>
            {availability?.allowed ? (
              <Button
                label={`Start ${program.title}`}
                onPress={async () => {
                  const result = await start(programId);
                  if (result.allowed) await open(programId);
                }}
                loading={loading}
                style={styles.action}
                hint="No account needed. Progress stays on this device."
              />
            ) : (
              <LockedNotice
                title="A baseline first"
                body={availability?.explanation ?? 'Enrolment is not available yet.'}
              />
            )}
          </Card>
        </Reveal>
      ) : null}

      {enrolled && recommendation ? (
        <Reveal index={1}>
          <SectionHeading title="Recommended next" />
          <RecommendationCard recommendation={recommendation} title="Why this day" />
          {currentDay ? (
            <View style={styles.tileRow}>
              <StatTile value={`Day ${currentDay.dayNumber}`} label={DAY_STATUS_LABEL[currentDay.kind === 'recovery' ? 'recovery' : 'current']} />
              <StatTile value={readiness?.formattedDuration ?? '—'} label="Active time" />
              <StatTile value={`${currentDay.requiredAsanaIds.length}`} label="Movements" />
            </View>
          ) : null}
          {plan && readiness ? (
            <Button
              label={readiness.canStart ? `Begin Day ${currentDay?.dayNumber}` : 'Visual pending'}
              disabled={!readiness.canStart}
              onPress={() => router.push(`/yoga/${programId}/day/${currentDay?.dayNumber ?? 1}`)}
              style={styles.action}
              hint={readiness.canStart ? 'Preparation, then the first position' : 'Artwork not approved yet'}
            />
          ) : null}
        </Reveal>
      ) : null}

      {enrolled && state ? (
        <Reveal index={2}>
          <SectionHeading title="The 30 days" />
          <Card variant="flat">
            <ProgramCalendar
              program={program}
              state={state}
              onSelect={(dayNumber) => router.push(`/yoga/${programId}/day/${dayNumber}`)}
            />
            <CalendarLegend />
          </Card>
        </Reveal>
      ) : null}

      {enrolled && state && state.safetyHold.active ? (
        <Reveal index={3}>
          <SectionHeading title="Safety hold" />
          <Card variant="flat">
            <Text variant="overline" color={colors.warmClay}>
              Open since your last check-in
            </Text>
            <Text variant="bodyS" style={styles.paragraph}>
              {state.safetyHold.reason ?? 'A check-in reported pain or a concerning symptom.'}
            </Text>
            <Text variant="bodyS" color={colors.inkMuted} style={styles.paragraph}>
              Nothing new unlocks, and nothing gets longer or harder, while this is open. It clears
              only after a later session completed without pain — and that session does not advance
              the plan either. If a symptom persists or returns, stop and speak to a qualified
              clinician.
            </Text>
          </Card>
        </Reveal>
      ) : null}

      <Reveal index={4}>
        <SectionHeading title="Available poses" action={`${unlocked.length}`} />
        <Card variant="flat">
          {unlocked.length === 0 ? (
            <Text variant="bodyS" color={colors.inkMuted}>
              Poses become available as you practise the days that teach them. Nothing unlocks
              because a date arrived.
            </Text>
          ) : (
            unlocked.slice(0, 6).map((entry, index, all) => (
              <View
                key={entry.node.id}
                style={[styles.unlockRow, index === all.length - 1 ? null : styles.unlockRowBorder]}
              >
                <Text variant="titleS">{entry.exercise.title}</Text>
                <Text variant="caption" color={colors.inkMuted} style={styles.unlockReason}>
                  {entry.lock.reason}
                </Text>
              </View>
            ))
          )}
          <Button
            label="Open the asana library"
            variant="secondary"
            onPress={() => router.push(`/yoga/${programId}/asanas`)}
            style={styles.action}
            hint={`${yogaAsanaById.size} poses including the ones still locked`}
          />
        </Card>
      </Reveal>

      <Reveal index={5}>
        <Button
          label="Equipment and safety"
          variant="ghost"
          onPress={() => router.push(`/yoga/${programId}/asanas`)}
          accessibilityHint="Opens the asana library, which includes safety guidance for every pose"
        />
      </Reveal>
    </Screen>
  );
}

const styles = createStyles((c) => ({
  paragraph: {
    marginTop: spacing[2],
  },
  action: {
    marginTop: spacing[4],
    alignSelf: 'flex-start',
  },
  tileRow: {
    flexDirection: 'row',
    gap: spacing[3],
    marginTop: spacing[3],
  },
  unlockRow: {
    paddingVertical: spacing[3],
  },
  unlockRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  unlockReason: {
    marginTop: spacing[1],
  },
}));

// The calendar cell status helper is exported so the review route and this
// screen can never disagree about what a day looks like.
export { dayVisualStatus };
