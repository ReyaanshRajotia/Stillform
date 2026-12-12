/**
 * The active player.
 *
 * Screen-level state subscription only: the timer lives in the store, motion
 * lives in the artwork, and this screen decides what the user sees and hears.
 * Every phase change is announced once, and the countdown is never the only
 * indication of anything.
 */
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { PoseStage } from '@/components/movement/PoseStage';
import {
  CuePanel,
  EndSessionPrompt,
  NextUp,
  PlayerControls,
  TimerDial,
} from '@/components/player';
import { CompletionSummary } from '@/components/session';
import { Button, Screen, Text } from '@/components/ui';
import { getIllustration } from '@/content/catalog';
import {
  activeInterval,
  currentInterval,
  isActive,
  nextInterval,
  remainingMs,
  sessionProgress,
  summarize,
} from '@/domain/player';
import { loadRun, recordMood } from '@/db/runRepository';
import { cue } from '@/services/cueService';
import { isYogaSessionId } from '@/services/yogaService';
import {
  cancelNotification,
  schedulePhaseEndNotification,
} from '@/services/notificationService';
import {
  attachRunPersistence,
  persistRun,
  reconstructPlayer,
} from '@/services/sessionRunService';
import { startTicker } from '@/services/timerService';
import { readPreferences, usePreferencesStore } from '@/stores/preferencesStore';
import { usePlayerStore } from '@/stores/playerStore';
import { createStyles, colors, spacing } from '@/theme';

const MOODS = ['Calmer', 'Looser', 'Same', 'Sore'] as const;

const PHASE_LABEL: Record<string, string> = {
  idle: 'Ready',
  preparing: 'Get into position',
  running: 'Hold',
  transitioning: 'Next position',
  paused: 'Paused',
  completed: 'Complete',
  abandoned: 'Ended',
};

export default function PlayerScreen() {
  const params = useLocalSearchParams<{ runId: string }>();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const runId = String(params.runId);

  const plan = usePlayerStore((state) => state.plan);
  const player = usePlayerStore((state) => state.player);
  const tick = usePlayerStore((state) => state.tick);
  const storedRunId = usePlayerStore((state) => state.runId);
  const dispatch = usePlayerStore((state) => state.dispatch);
  const refreshTick = usePlayerStore((state) => state.refreshTick);
  const restore = usePlayerStore((state) => state.restore);
  const reset = usePlayerStore((state) => state.reset);
  const keepAwake = usePreferencesStore((state) => state.keepAwake);

  const [confirmEnd, setConfirmEnd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [moodLogged, setMoodLogged] = useState<string | null>(null);
  const notificationRef = useRef<string | null>(null);
  const lastAnnouncement = useRef<string | null>(null);

  /* ---------------------------- keep awake ---------------------------- */
  useEffect(() => {
    if (!keepAwake) return;
    activateKeepAwakeAsync('stillform-session').catch(() => undefined);
    return () => {
      deactivateKeepAwake('stillform-session');
    };
  }, [keepAwake]);

  /* ---------------------------- resume a run --------------------------- */
  useEffect(() => {
    if (storedRunId === runId || plan) return;
    let mounted = true;
    setLoading(true);
    loadRun(runId)
      .then((run) => {
        if (!mounted || !run) return;
        restore({
          runId: run.id,
          plan: run.planSnapshot,
          player: reconstructPlayer(run),
        });
        usePlayerStore.getState().reconcileNow();
      })
      .catch(() => undefined)
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [runId, storedRunId, plan, restore]);

  /* ------------------------- ticker + persistence ---------------------- */
  useEffect(() => {
    if (!plan) return;
    const handle = attachRunPersistence();
    const stop = startTicker({
      framesPerSecond: 8,
      readState: () => usePlayerStore.getState().player,
      onTick: () => refreshTick(),
      onPhaseExpired: () => dispatch({ type: 'PHASE_EXPIRED' }),
    });
    return () => {
      stop();
      handle.stop();
    };
  }, [plan, dispatch, refreshTick]);

  const phase = player.phase;
  const inProgress = useMemo(() => (plan ? activeInterval(player, plan) : null), [player, plan]);
  const preparing = useMemo(() => (plan ? currentInterval(player, plan) : null), [player, plan]);
  const upcoming = useMemo(() => (plan ? nextInterval(player, plan) : null), [player, plan]);

  const shown = phase === 'transitioning' || phase === 'idle' ? preparing : inProgress;

  /* ------------------------------ cues -------------------------------- */
  const announce = useCallback(
    async (text: string, spokenCue: boolean) => {
      AccessibilityInfo.announceForAccessibility(text);
      if (spokenCue) await cue('phase-change', text);
    },
    [],
  );

  useEffect(() => {
    if (!shown) return;
    const key = `${shown.id}:${phase}`;
    if (lastAnnouncement.current === key) return;
    lastAnnouncement.current = key;

    const preferences = readPreferences();
    if (phase === 'running') {
      // Hold for a stretch, work for a dynamic movement, breathe for a rest.
      const word =
        shown.exercise.id === 'workout-rest'
          ? 'Breathe.'
          : shown.exercise.mode === 'static'
            ? 'Hold.'
            : 'Work.';
      void announce(`${shown.label}. ${word}`, preferences.voiceCues);
      void cue('phase-change');
    } else if (phase === 'preparing') {
      void announce(`Get into position for ${shown.label}.`, preferences.voiceCues);
      void cue('side-change');
    } else if (phase === 'transitioning') {
      void announce(`Next: ${preparing?.label ?? 'the next position'}.`, preferences.voiceCues);
      void cue('transition-countdown');
    } else if (phase === 'completed') {
      void cue('complete');
    }
  }, [shown, phase, preparing, announce]);

  /* ------------------- background phase-end notification --------------- */
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      const state = usePlayerStore.getState();
      if (next === 'inactive' || next === 'background') {
        if (!state.plan || !isActive(state.player)) return;
        const interval = activeInterval(state.player, state.plan);
        if (!interval) return;
        const seconds = Math.ceil(remainingMs(state.player, monotonicNow()) / 1000);
        if (seconds <= 0) return;
        schedulePhaseEndNotification({ intervalLabel: interval.label, secondsFromNow: seconds })
          .then((identifier) => {
            notificationRef.current = identifier;
          })
          .catch(() => undefined);
        return;
      }
      if (next === 'active') {
        void cancelNotification(notificationRef.current);
        notificationRef.current = null;
      }
    });
    return () => subscription.remove();
  }, []);

  /* ------------------------------ render ------------------------------ */
  if (!plan) {
    return (
      <Screen scroll={false} style={styles.empty}>
        <Text variant="displayS">{loading ? 'Restoring session…' : 'No session running'}</Text>
        <Button label="Back to Today" variant="secondary" onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  if (phase === 'completed') {
    const summary = summarize(player, plan);
    /**
     * A Yoga day leads straight into its check-in, because the answers are what
     * decide the next day. Everything else keeps the quiet mood check.
     */
    const isYoga = isYogaSessionId(plan.sessionId);
    return (
      <Screen>
        <CompletionSummary
          sessionTitle={plan.title}
          plannedSeconds={summary.plannedSeconds}
          actualSeconds={summary.actualSeconds}
          completedIntervals={summary.completedIntervals}
          totalIntervals={summary.totalIntervals}
          lastLabel={inProgress?.label ?? null}
          illustration={
            inProgress ? getIllustration(inProgress.exercise.illustrationId) : null
          }
          exerciseId={inProgress?.exercise.id ?? null}
          position={inProgress?.exercise.position ?? 'floor'}
          moodOptions={MOODS}
          onMood={(mood) => {
            if (moodLogged) return;
            setMoodLogged(mood);
            recordMood(runId, mood).catch(() => undefined);
          }}
          onDone={() => {
            if (isYoga) {
              reset();
              router.replace(`/yoga/feedback/${encodeURIComponent(runId)}`);
              return;
            }
            reset();
            router.replace('/');
          }}
        />
      </Screen>
    );
  }

  const phaseSeconds = Math.round(player.phaseDurationMs / 1000);
  const sideLabel =
    shown?.laterality === 'left' ? 'Left' : shown?.laterality === 'right' ? 'Right' : null;
  const illustration = shown ? getIllustration(shown.exercise.illustrationId) : null;
  const nextIllustration = upcoming ? getIllustration(upcoming.exercise.illustrationId) : null;
  const positionLabel = shown ? shown.exercise.position : 'floor';
  // A right-side hold reuses the same approved pose, drawn mirrored. The side
  // stays explicit everywhere it matters: the dial label, the announcements,
  // the history row and the content intervals.
  const mirror = shown?.laterality === 'right';
  const stageWidth = Math.min(width - spacing[5] * 2, 296);

  return (
    <Screen style={styles.screen} contentStyle={styles.content}>
      <View style={styles.header}>
        <Text variant="overline">
          {plan.title} · {player.intervalIndex + 1} of {plan.intervals.length}
        </Text>
        <Text variant="caption">
          {phase === 'paused'
            ? 'Paused — the timer is holding your place.'
            : `${formatElapsed(summaryElapsed(player))} held so far`}
        </Text>
      </View>

      {/* The movement itself, moving. A new interval fades the pose in rather
          than cutting to it, so a change of position is never a jolt. */}
      <Animated.View key={shown?.id ?? 'idle'} entering={FadeIn.duration(420)}>
        <PoseStage
          illustration={illustration}
          exerciseId={shown?.exercise.id ?? null}
          position={shown?.exercise.position ?? 'floor'}
          width={stageWidth}
          animate
          mirror={mirror}
          badge={phase === 'running' || phase === 'paused' ? null : PHASE_LABEL[phase]}
          caption={
            phase === 'running' || phase === 'paused'
              ? (shown?.exercise.sensationCue ?? null)
              : null
          }
          corner={
            <Text variant="caption" color={colors.inkFaint}>
              {player.intervalIndex + 1} / {plan.intervals.length}
            </Text>
          }
          style={styles.stage}
          accessibilityLabel={
            shown
              ? `${shown.label}${sideLabel ? `, ${sideLabel.toLowerCase()} side` : ''}. ${illustration?.altText ?? ''}`
              : undefined
          }
        />
      </Animated.View>

      <TimerDial
        label={shown?.label ?? plan.title}
        lateralityLabel={sideLabel}
        phase={phase}
        displaySeconds={tick.displaySeconds}
        phaseSeconds={phaseSeconds}
        sessionFraction={sessionProgress(player, plan, monotonicNow())}
      />

      <PlayerControls
        phase={phase}
        onPause={() => dispatch({ type: 'PAUSE' })}
        onResume={() => dispatch({ type: 'RESUME' })}
        onBack={() => dispatch({ type: 'BACK' })}
        onSkip={() => dispatch({ type: 'SKIP' })}
        onAddTime={() => dispatch({ type: 'ADD_TIME' })}
        onEnd={() => setConfirmEnd(true)}
      />

      <EndSessionPrompt
        visible={confirmEnd}
        onKeepGoing={() => setConfirmEnd(false)}
        onEnd={() => {
          dispatch({ type: 'END' });
          persistRun()
            .catch(() => undefined)
            .finally(() => {
              setConfirmEnd(false);
              reset();
              router.replace('/');
            });
        }}
      />

      {shown ? (
        <CuePanel
          interval={shown}
          positionLabel={positionLabel}
          equipmentLabel={
            shown.exercise.equipment.length === 0 ? 'No equipment' : shown.exercise.equipment.join(' · ')
          }
        />
      ) : null}

      <NextUp next={upcoming} illustration={nextIllustration} label={upcoming?.label ?? ''} />

      <Text variant="caption" color={colors.inkFaint} style={styles.footnote}>
        The countdown is calculated from a monotonic clock, so pausing, backgrounding or a slow frame
        never changes your remaining time.
      </Text>
    </Screen>
  );
}

function monotonicNow(): number {
  const perf = (globalThis as { performance?: { now(): number } }).performance;
  return perf ? perf.now() : Date.now();
}

function summaryElapsed(player: { intervals: { elapsedMs: number }[] }): number {
  return player.intervals.reduce((sum, entry) => sum + entry.elapsedMs, 0);
}

function formatElapsed(ms: number): string {
  const seconds = Math.round(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  return minutes > 0 ? `${minutes}m ${seconds % 60}s` : `${seconds}s`;
}

const styles = createStyles((c) => ({
  screen: {
    paddingHorizontal: spacing[5],
  },
  content: {
    gap: spacing[4],
  },
  empty: {
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing[4],
  },
  header: {
    gap: 2,
  },
  stage: {
    alignSelf: 'center',
  },
  footnote: {
    marginTop: spacing[2],
  },
}));
