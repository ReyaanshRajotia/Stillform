/**
 * Yoga store.
 *
 * Holds the enrolled program and its durable state so every screen reads the
 * same thing. It performs no progression logic of its own: it calls the
 * service, which calls the engine, and stores what comes back.
 *
 * The store is deliberately *not* the source of truth — SQLite is. Reloading
 * from storage must always reproduce the same state, and
 * `tests/unit/yogaPersistence.test.ts` asserts exactly that.
 */
import { create } from 'zustand';

import {
  isYogaSessionId,
  PROGRAM_LENGTH_DAYS,
  type YogaFeedback,
  type YogaOutcome,
  type YogaProgramId,
  type YogaProgramState,
  type YogaRecommendation,
} from '@/domain/yoga';
import {
  checkEnrollment,
  currentRecommendation,
  enroll,
  loadYogaState,
  submitYogaFeedback,
  type EnrollmentAvailability,
} from '@/services/yogaService';

export type YogaStoreState = {
  programId: YogaProgramId | null;
  state: YogaProgramState | null;
  recommendation: YogaRecommendation | null;
  availability: EnrollmentAvailability | null;
  loading: boolean;
  error: string | null;
  /** Reads the stored enrollment (if any) and opens it. */
  open: (programId: YogaProgramId) => Promise<void>;
  /** Creates the enrollment after checking the declared prerequisite. */
  start: (programId: YogaProgramId) => Promise<{ allowed: boolean; explanation: string }>;
  refresh: () => Promise<void>;
  /** Records a check-in and returns the engine's recommendation. */
  recordFeedback: (
    feedback: YogaFeedback,
    options?: { resumeFromHold?: boolean },
  ) => Promise<YogaOutcome | null>;
  reload: () => Promise<void>;
  reset: () => void;
};

export const useYogaStore = create<YogaStoreState>((set, get) => ({
  programId: null,
  state: null,
  recommendation: null,
  availability: null,
  loading: false,
  error: null,

  open: async (programId) => {
    set({ loading: true, error: null, programId });
    try {
      const [state, availability] = await Promise.all([
        loadYogaState(programId),
        checkEnrollment(programId),
      ]);
      set({
        state,
        availability,
        recommendation: state ? currentRecommendation(state) : null,
        loading: false,
      });
    } catch (error) {
      set({ loading: false, error: error instanceof Error ? error.message : 'Could not open the program.' });
    }
  },

  start: async (programId) => {
    set({ loading: true, error: null });
    try {
      const availability = await checkEnrollment(programId);
      if (!availability.allowed) {
        set({ availability, loading: false });
        return { allowed: false, explanation: availability.explanation };
      }
      const state = await enroll(programId);
      set({
        programId,
        state,
        availability,
        recommendation: currentRecommendation(state),
        loading: false,
      });
      return { allowed: true, explanation: availability.explanation };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not start the program.';
      set({ loading: false, error: message });
      return { allowed: false, explanation: message };
    }
  },

  refresh: async () => {
    const programId = get().programId;
    if (!programId) return;
    const state = await loadYogaState(programId);
    set({
      state,
      recommendation: state ? currentRecommendation(state) : null,
    });
  },

  recordFeedback: async (feedback, options) => {
    const state = get().state;
    if (!state) return null;
    const outcome = await submitYogaFeedback(state, feedback, options);
    set({ state: outcome.state, recommendation: outcome.recommendation });
    return outcome;
  },

  reload: async () => {
    const programId = get().programId;
    if (programId) await get().open(programId);
  },

  reset: () => {
    set({
      programId: null,
      state: null,
      recommendation: null,
      availability: null,
      loading: false,
      error: null,
    });
  },
}));

export function readYogaState(): YogaProgramState | null {
  return useYogaStore.getState().state;
}

export { isYogaSessionId, PROGRAM_LENGTH_DAYS };
