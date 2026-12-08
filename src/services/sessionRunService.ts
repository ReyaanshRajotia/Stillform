/**
 * Session run lifecycle.
 *
 * Bridges the player store to SQLite. Checkpoints are written on phase change,
 * on every explicit control action, when the app backgrounds, and every 30
 * seconds while a phase is running — never on a render tick.
 */
import { AppState, type AppStateStatus } from 'react-native';

import { CATALOG_VERSION, getIllustration } from '@/content/catalog';
import type { TimedPhase } from '@/domain/player';
import type { RunPlan } from '@/domain/plan';

import { findResumableRun, saveRun, type PersistedRun, type RunCheckpoint } from '@/db/runRepository';
import { usePlayerStore } from '@/stores/playerStore';

import { reconcile, type ReconcileResult } from './timerService';

const CHECKPOINT_INTERVAL_MS = 30_000;

/** Wall-clock mirror of the current phase deadline. */
function phaseEndsAtUtc(phaseEndsAtMonotonicMs: number | null, nowMs: number): string | null {
  if (phaseEndsAtMonotonicMs === null) return null;
  const remaining = Math.max(0, phaseEndsAtMonotonicMs - nowMs);
  return new Date(Date.now() + remaining).toISOString();
}

export function createRunId(sessionId: string, nowIso = new Date().toISOString()): string {
  return `${sessionId}:${nowIso}`;
}

export function buildCheckpoint(): RunCheckpoint | null {
  const state = usePlayerStore.getState();
  const { plan, player, runId } = state;
  if (!plan || !runId) return null;

  const nowMs = Date.now();
  return {
    id: runId,
    sessionId: plan.sessionId,
    phase: player.phase,
    currentIntervalIndex: player.intervalIndex,
    pendingIntervalIndex: player.pendingIntervalIndex,
    phaseEndsAtMonotonicMs: player.phaseEndsAtMonotonicMs,
    phaseEndsAtUtc: phaseEndsAtUtc(player.phaseEndsAtMonotonicMs, performanceNowSafe()),
    phaseDurationMs: player.phaseDurationMs,
    phaseRemainingMsAtPause: player.phaseRemainingMsAtPause,
    resumePhase: player.resumePhase,
    startedAtUtc: player.startedAtUtc ?? new Date(nowMs).toISOString(),
    completedAtUtc: player.phase === 'completed' ? player.endedAtUtc : null,
    endedAtUtc: player.endedAtUtc,
    planSnapshot: plan,
    overrideLogJson: JSON.stringify(player.overrides),
    catalogVersion: CATALOG_VERSION,
    intervals: player.intervals.map((progress) => {
      const interval = plan.intervals.find((i) => i.id === progress.intervalId);
      return {
        intervalId: progress.intervalId,
        exerciseId: interval?.exerciseId ?? '',
        laterality: interval?.laterality ?? 'none',
        plannedSeconds: interval?.durationSeconds ?? 0,
        actualSeconds: Math.round(progress.elapsedMs / 1000),
        status: progress.status,
        completedAtUtc: progress.status === 'completed' ? new Date().toISOString() : null,
      };
    }),
  };
}

function performanceNowSafe(): number {
  const perf = (globalThis as { performance?: { now(): number } }).performance;
  return perf ? perf.now() : Date.now();
}

export async function persistRun(): Promise<void> {
  const checkpoint = buildCheckpoint();
  if (!checkpoint) return;
  await saveRun(checkpoint);
}

/** Starts a run: creates the id, seeds the machine, then persists immediately. */
export type VisualReadiness = {
  ok: boolean;
  /** Exercise ids whose visual is missing, draft or otherwise unpublishable. */
  blocked: string[];
};

/**
 * Build-time rule made runtime: a session whose visuals are not all approved
 * cannot start. The content validator rejects such content at the repo
 * boundary; this guards the same invariant at the screen boundary, in case a
 * bundled catalog and a shipped validator ever disagree.
 */
export function visualReadinessOfPlan(
  plan: RunPlan,
  lookup: (illustrationId: string) => { reviewStatus?: 'draft' | 'approved' } | null,
): VisualReadiness {
  const blocked = new Set<string>();
  for (const interval of plan.intervals) {
    const spec = lookup(interval.exercise.illustrationId);
    if (!spec || (spec.reviewStatus ?? 'approved') !== 'approved') {
      blocked.add(interval.exercise.id);
    }
  }
  return { ok: blocked.size === 0, blocked: [...blocked] };
}

export async function startRun(plan: RunPlan): Promise<string> {
  // Visual gate: a run never starts on a missing or draft visual. The content
  // validator enforces this at the repo boundary; this is the screen boundary.
  const readiness = visualReadinessOfPlan(plan, getIllustration);
  if (!readiness.ok) {
    throw new Error(
      `Cannot start "${plan.title}": visual in preparation for ${readiness.blocked.join(', ')}`,
    );
  }
  const runId = createRunId(plan.sessionId);
  usePlayerStore.getState().start({ runId, plan });
  await persistRun();
  return runId;
}

export function reconstructPlayer(run: PersistedRun) {
  // The monotonic clock resets with the process, so the deadline is rebuilt
  // from the durable wall-clock mirror. A deadline in the past is handled by
  // reconciliation, which advances through the phases that already elapsed.
  const remainingFromUtc = run.phaseEndsAtUtc
    ? new Date(run.phaseEndsAtUtc).getTime() - Date.now()
    : run.phaseRemainingMsAtPause ?? 0;

  return {
    phase: run.phase,
    intervalIndex: run.currentIntervalIndex,
    pendingIntervalIndex: run.pendingIntervalIndex,
    phaseEndsAtMonotonicMs: run.phaseEndsAtUtc === null ? null : performanceNowSafe() + remainingFromUtc,
    phaseDurationMs: run.phaseDurationMs,
    phaseRemainingMsAtPause: run.phaseRemainingMsAtPause,
    resumePhase: run.resumePhase as TimedPhase | null,
    startedAtUtc: run.startedAtUtc,
    endedAtUtc: run.endedAtUtc,
    intervals: run.intervals.map((interval) => ({
      intervalId: interval.intervalId,
      status: interval.status,
      elapsedMs: interval.actualSeconds * 1000,
    })),
    overrides: [],
  };
}

export type ResumeOutcome = {
  run: PersistedRun;
  reconciled: ReconcileResult;
};

/** Restores the most recent resumable run, if any, and reconciles its clock. */
export async function resumeInterruptedRun(): Promise<ResumeOutcome | null> {
  const run = await findResumableRun();
  if (!run) return null;

  const store = usePlayerStore.getState();
  store.restore({
    runId: run.id,
    plan: run.planSnapshot,
    player: reconstructPlayer(run),
  });

  const reconciled = usePlayerStore.getState().reconcileNow();
  await persistRun();
  return { run, reconciled };
}

export type PersistenceHandle = { stop: () => void };

/**
 * Attaches the store, app lifecycle and 30-second checkpoint timer.
 * Call from the player screen only — a run that is not on screen must not keep
 * writing.
 */
export function attachRunPersistence(): PersistenceHandle {
  let lastPhase = usePlayerStore.getState().player.phase;
  let lastOverrideCount = usePlayerStore.getState().player.overrides.length;

  const write = () => {
    persistRun().catch(() => undefined);
  };

  const interval = setInterval(write, CHECKPOINT_INTERVAL_MS);

  const unsubscribe = usePlayerStore.subscribe((state) => {
    const phaseChanged = state.player.phase !== lastPhase;
    const controlUsed = state.player.overrides.length !== lastOverrideCount;
    lastPhase = state.player.phase;
    lastOverrideCount = state.player.overrides.length;
    if (phaseChanged || controlUsed) write();
  });

  const appStateSubscription = AppState.addEventListener('change', (next: AppStateStatus) => {
    if (next === 'inactive' || next === 'background') write();
    if (next === 'active') {
      const result = usePlayerStore.getState().reconcileNow();
      if (result.advancedPhases > 0) write();
    }
  });

  return {
    stop: () => {
      clearInterval(interval);
      unsubscribe();
      appStateSubscription.remove();
    },
  };
}
