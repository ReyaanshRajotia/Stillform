/**
 * Yoga check-in.
 *
 * Four questions and an optional note — about twenty seconds. The answers are
 * the only thing that can move the program forward, so the screen says plainly
 * what each answer will do, and then shows the decision it produced rather than
 * leaving the user to work it out.
 *
 * The note is local. It is never sent anywhere and never interpreted as medical
 * information; the screen says so next to the field.
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import {
  BackButton,
  Button,
  Card,
  Screen,
  ScreenHeader,
  SectionHeading,
  Text,
} from '@/components/ui';
import {
  EMPTY_FEEDBACK_DRAFT,
  EffortStepper,
  NoteField,
  OptionGroup,
  RecommendationCard,
  buildFeedback,
  draftIsComplete,
  type FeedbackDraft,
} from '@/components/yoga';
import { loadRun } from '@/db/runRepository';
import { parseYogaSessionId } from '@/services/yogaService';
import { yogaAsanaById, yogaProgramById } from '@/content/yoga';
import { dayByNumber, type YogaOutcome, type YogaProgramId, type YogaVariant } from '@/domain/yoga';
import { useYogaStore } from '@/stores/yogaStore';
import { createStyles, colors, layout, spacing } from '@/theme';

export default function YogaFeedbackScreen() {
  const params = useLocalSearchParams<{ runId: string }>();
  const router = useRouter();
  const runId = String(params.runId);

  const storeState = useYogaStore((store) => store.state);
  const open = useYogaStore((store) => store.open);
  const recordFeedback = useYogaStore((store) => store.recordFeedback);

  const [draft, setDraft] = useState<FeedbackDraft>(EMPTY_FEEDBACK_DRAFT);
  const [outcome, setOutcome] = useState<YogaOutcome | null>(null);
  const [busy, setBusy] = useState(false);
  const [base, setBase] = useState<{
    programId: YogaProgramId;
    dayNumber: number;
    variant: YogaVariant;
    actualSeconds: number;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const run = await loadRun(runId);
      if (!run || cancelled) return;
      const parsed = parseYogaSessionId(run.sessionId);
      if (!parsed) return;
      const programId = parsed.dayId.split(':')[0] as YogaProgramId;
      const dayNumber = Number(parsed.dayId.split(':').at(-1)?.replace('d', '') ?? '1');
      setBase({
        programId,
        dayNumber,
        variant: parsed.variant,
        actualSeconds: run.intervals.reduce((sum, interval) => sum + interval.actualSeconds, 0),
      });
      await open(programId);
    })();
    return () => {
      cancelled = true;
    };
  }, [open, runId]);

  const day = useMemo(() => {
    if (!base) return null;
    const program = yogaProgramById.get(base.programId);
    return program ? dayByNumber(program, base.dayNumber) : null;
  }, [base]);

  if (!base) {
    return (
      <Screen>
        <BackButton label="Today" />
        <Text variant="displayL">Check-in</Text>
        <Text variant="bodyS" color={colors.inkMuted}>
          {`Looking for the session that just finished…`}
        </Text>
      </Screen>
    );
  }

  const program = yogaProgramById.get(base.programId);
  const complete = draftIsComplete(draft);
  const holdOpen = storeState?.safetyHold.active ?? false;

  if (outcome) {
    const unlocked = outcome.unlockedAsanaId ? yogaAsanaById.get(outcome.unlockedAsanaId) : null;
    return (
      <Screen>
        <BackButton label="Today" />
        <ScreenHeader
          overline={`Day ${base.dayNumber} recorded`}
          title="Thank you"
          lede="Your answers decide what happens next. Nothing else does."
        />
        <RecommendationCard recommendation={outcome.recommendation} title="What happens next" />
        {unlocked ? (
          <Card style={styles.block}>
            <Text variant="overline">Newly available</Text>
            <Text variant="bodyS" style={styles.blockText}>
              {unlocked.explanationKeys.unlocked}
            </Text>
          </Card>
        ) : null}
        <Button
          label="Back to the program"
          onPress={() => router.replace(`/yoga/${base.programId}`)}
          style={styles.action}
        />
        <Button
          label="Go to Today"
          variant="ghost"
          onPress={() => router.replace('/')}
          accessibilityHint="Returns to the home screen"
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <BackButton label="Today" />
      <ScreenHeader
        overline={`${program?.title ?? 'Yoga'} · ${base.actualSeconds > 0 ? `${Math.round(base.actualSeconds / 60)} min practised · ` : ''}day ${base.dayNumber}`}
        title="How did that feel?"
        lede={
          day?.kind === 'recovery'
            ? 'Four short questions. Today was a review day, so nothing is added whatever the answers.'
            : 'Four short questions, then the app tells you exactly what it will do next and why.'
        }
      />

      <OptionGroup
        label="Completion"
        options={[
          { value: 'completed', label: 'I completed it' },
          { value: 'partly-completed', label: 'Partly' },
          { value: 'stopped', label: 'I stopped' },
        ]}
        value={draft.completion}
        onChange={(completion) => setDraft((current) => ({ ...current, completion }))}
      />

      <EffortStepper
        value={draft.effort}
        onChange={(effort) => setDraft((current) => ({ ...current, effort }))}
      />

      <OptionGroup
        label="Comfort"
        help="Pain or a concerning symptom opens a safety hold. Nothing unlocks and nothing gets harder until a later session is clear."
        options={[
          { value: 'comfortable', label: 'Comfortable' },
          { value: 'mild-discomfort', label: 'Mild discomfort' },
          { value: 'pain-or-concerning', label: 'Pain or concerning' },
        ]}
        value={draft.comfort}
        onChange={(comfort) => setDraft((current) => ({ ...current, comfort }))}
      />

      <OptionGroup
        label="Steadiness"
        options={[
          { value: 'not-steady', label: 'Not steady' },
          { value: 'mostly-steady', label: 'Mostly steady' },
          { value: 'steady', label: 'Steady' },
        ]}
        value={draft.stability}
        onChange={(stability) => setDraft((current) => ({ ...current, stability }))}
      />

      <OptionGroup
        label="Breath"
        options={[
          { value: 'strained', label: 'Strained' },
          { value: 'mostly-calm', label: 'Mostly calm' },
          { value: 'calm', label: 'Calm' },
        ]}
        value={draft.breath}
        onChange={(breath) => setDraft((current) => ({ ...current, breath }))}
      />

      <NoteField value={draft.note} onChange={(note) => setDraft((current) => ({ ...current, note }))} />

      {draft.comfort === 'pain-or-concerning' ? (
        <Card variant="sunken" style={styles.block}>
          <Text variant="overline" color={colors.warmClay}>
            Please read this
          </Text>
          <Text variant="bodyS" color={colors.warmClay} style={styles.blockText}>
            Stop the practice for now. A safety hold will open and stay open until a later session is
            completed without pain. If the symptom persists, worsens, or comes with numbness,
            weakness or dizziness, speak to a qualified clinician rather than working through it.
          </Text>
        </Card>
      ) : null}

      {holdOpen ? (
        <Card variant="sunken" style={styles.block}>
          <Text variant="overline">A safety hold is open</Text>
          <Text variant="bodyS" color={colors.inkMuted} style={styles.blockText}>
            If this session was completed without pain, submitting it is what releases the hold. The
            session itself does not advance the plan — the one after it does.
          </Text>
        </Card>
      ) : null}

      <Button
        label="Save my check-in"
        disabled={!complete}
        loading={busy}
        hint={complete ? undefined : 'Answer the four questions first'}
        onPress={async () => {
          setBusy(true);
          try {
            const feedback = buildFeedback(draft, {
              runId,
              programId: base.programId,
              dayNumber: base.dayNumber,
              variant: base.variant,
            });
            const result = await recordFeedback(feedback, { resumeFromHold: holdOpen });
            setOutcome(result);
          } finally {
            setBusy(false);
          }
        }}
        style={styles.action}
      />

      <Text variant="caption" color={colors.inkFaint} style={styles.footnote}>
        This check-in is stored on this device only. It is not a diagnosis and the app does not give
        medical advice.
      </Text>
    </Screen>
  );
}

const styles = createStyles((c) => ({
  action: {
    marginTop: spacing[6],
    alignSelf: 'flex-start',
  },
  block: {
    marginTop: spacing[5],
  },
  blockText: {
    marginTop: spacing[2],
  },
  footnote: {
    marginTop: spacing[5],
    borderTopWidth: layout.hairline,
    borderTopColor: c.line,
    paddingTop: spacing[3],
  },
}));
