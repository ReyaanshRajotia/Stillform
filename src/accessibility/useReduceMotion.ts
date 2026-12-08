/**
 * Reduce Motion, resolved once for the whole app.
 *
 * The library screen mounts sixty-odd poses and rows, each of which asks this
 * question. One OS subscription and one shared value answer all of them,
 * instead of sixty listeners on `AccessibilityInfo`.
 *
 * Precedence: an explicit user override wins; otherwise the OS setting decides.
 * Components consume this hook rather than adding ad hoc platform checks, so
 * "static artwork instead of a loop" stays one decision in one place.
 */
import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';

import { usePreferencesStore } from '@/stores/preferencesStore';

let systemReduceMotion = false;
let started = false;
const subscribers = new Set<() => void>();

function emit(next: boolean): void {
  if (next === systemReduceMotion) return;
  systemReduceMotion = next;
  for (const notify of subscribers) notify();
}

function startListening(): void {
  if (started) return;
  started = true;

  AccessibilityInfo.isReduceMotionEnabled()
    .then(emit)
    .catch(() => {
      // Default to motion on if the platform cannot answer.
    });

  AccessibilityInfo.addEventListener('reduceMotionChanged', emit);
}

function subscribe(listener: () => void): () => void {
  startListening();
  subscribers.add(listener);
  return () => {
    subscribers.delete(listener);
  };
}

function getSnapshot(): boolean {
  return systemReduceMotion;
}

export function useReduceMotion(): boolean {
  const preference = usePreferencesStore((state) => state.reduceMotion);
  const systemReduce = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  if (preference === 'on') return true;
  if (preference === 'off') return false;
  return systemReduce;
}
