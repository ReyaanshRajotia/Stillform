/**
 * Player store.
 *
 * A thin, explicit wrapper around the pure state machine: it holds the current
 * run, exposes the controls, and knows how to reconcile after the app was away.
 * It never decrements a counter — every phase deadline lives in the machine.
 */
import { create } from 'zustand';

import {
  createInitialPlayerState,
  reducePlayer,
  remainingMs,
  type PlayerEvent,
  type PlayerState,
} from '@/domain/player';
import type { RunPlan } from '@/domain/plan';
import {
  reconcile,
  systemClock,
  type MonotonicClock,
  type ReconcileResult,
} from '@/services/timerService';

let clock: MonotonicClock = systemClock;

/** Test seam: inject a manual clock for a run. */
export function setPlayerClock(next: MonotonicClock): void {
  clock = next;
}

export function currentClock(): MonotonicClock {
  return clock;
}

export function nowUtc(): string {
  return new Date().toISOString();
}

export type TickState = {
  /** Whole seconds remaining in the current phase. */
  displaySeconds: number;
  /** True when the current phase deadline has passed. */
  expired: boolean;
};

export type PlayerStoreState = {
  runId: string | null;
  plan: RunPlan | null;
  player: PlayerState;
  tick: TickState;
  start: (params: { runId: string; plan: RunPlan; startedAtUtc?: string }) => void;
  dispatch: (event: PlayerEvent, atUtc?: string) => void;
  restore: (params: { runId: string; plan: RunPlan; player: PlayerState }) => void;
  /** Advances past any deadline that passed while the app was away. */
  reconcileNow: (atUtc?: string) => ReconcileResult;
  /** Cheap refresh for the ticker; no-ops when the visible second is unchanged. */
  refreshTick: () => void;
  reset: () => void;
};

function tickFor(player: PlayerState): TickState {
  const remaining = remainingMs(player, clock.now());
  return {
    displaySeconds: Math.ceil(remaining / 1000),
    expired: player.phaseEndsAtMonotonicMs !== null && remaining <= 0,
  };
}

const EMPTY_PLAN: RunPlan | null = null;

export const usePlayerStore = create<PlayerStoreState>((set, get) => ({
  runId: null,
  plan: EMPTY_PLAN,
  player: createInitialPlayerState({
    sessionId: '',
    title: '',
    intervals: [],
    activeSeconds: 0,
    preparationSeconds: 0,
    transitionSeconds: 0,
    wallClockSeconds: 0,
  }),
  tick: { displaySeconds: 0, expired: false },

  start: ({ runId, plan, startedAtUtc }) => {
    const initial = createInitialPlayerState(plan);
    const player = reducePlayer(initial, { type: 'START' }, {
      plan,
      nowMs: clock.now(),
      nowUtc: startedAtUtc ?? nowUtc(),
    });
    set({ runId, plan, player, tick: tickFor(player) });
  },

  restore: ({ runId, plan, player }) => {
    set({ runId, plan, player, tick: tickFor(player) });
  },

  dispatch: (event, atUtc) => {
    const { plan, player } = get();
    if (!plan) return;
    const next = reducePlayer(player, event, {
      plan,
      nowMs: clock.now(),
      nowUtc: atUtc ?? nowUtc(),
    });
    set({ player: next, tick: tickFor(next) });
  },

  reconcileNow: (atUtc) => {
    const { plan, player } = get();
    if (!plan) {
      return { state: player, advancedPhases: 0, completedWhileAway: false };
    }
    const result = reconcile(player, plan, clock, atUtc ?? nowUtc());
    set({ player: result.state, tick: tickFor(result.state) });
    return result;
  },

  refreshTick: () => {
    const { player, tick } = get();
    const next = tickFor(player);
    if (next.displaySeconds === tick.displaySeconds && next.expired === tick.expired) return;
    set({ tick: next });
  },

  reset: () => {
    set({
      runId: null,
      plan: null,
      player: createInitialPlayerState({
        sessionId: '',
        title: '',
        intervals: [],
        activeSeconds: 0,
        preparationSeconds: 0,
        transitionSeconds: 0,
        wallClockSeconds: 0,
      }),
      tick: { displaySeconds: 0, expired: false },
    });
  },
}));

/** Non-reactive read used by the ticker and the persistence bridge. */
export function readPlayerState(): PlayerState {
  return usePlayerStore.getState().player;
}
