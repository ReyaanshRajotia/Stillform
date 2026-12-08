/**
 * Cues: haptics and voice.
 *
 * Both are optional and independently controlled, and neither is ever the only
 * indication of a change — the screen and the accessibility announcements
 * always carry the state.
 */
import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';

import { readPreferences } from '@/stores/preferencesStore';

export type CueKind = 'phase-change' | 'side-change' | 'transition-countdown' | 'complete';

async function hapticFor(kind: CueKind): Promise<void> {
  switch (kind) {
    case 'transition-countdown':
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      return;
    case 'phase-change':
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      return;
    case 'side-change':
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      return;
    case 'complete':
      // One discreet confirmation. No celebration.
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      return;
  }
}

export async function cue(kind: CueKind, spoken?: string): Promise<void> {
  const preferences = readPreferences();
  const tasks: Promise<unknown>[] = [];

  if (preferences.haptics) {
    tasks.push(hapticFor(kind).catch(() => undefined));
  }

  if (preferences.voiceCues && spoken) {
    tasks.push(
      Speech.stop()
        .then(() =>
          Speech.speak(spoken, { rate: 0.9, pitch: 1, language: 'en-US' }),
        )
        .catch(() => undefined),
    );
  }

  await Promise.all(tasks);
}

export async function stopSpeaking(): Promise<void> {
  await Speech.stop().catch(() => undefined);
}

/** Haptics at 3 seconds before a changeover, and at the changeover itself. */
export const TRANSITION_WARNING_SECONDS = 3;
