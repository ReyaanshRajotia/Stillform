/**
 * Home intents — "what does the body need right now?".
 *
 * Two taps to a running session: intent → session → Begin.
 */
export type SessionIntent = {
  id: string;
  label: string;
  blurb: string;
  sessionId: string;
};

export const sessionIntents: readonly SessionIntent[] = [
  {
    id: 'after-waking',
    label: 'Just woke up',
    blurb: 'Loosen the back, hips and shoulders before the day.',
    sessionId: 'morning-unlock',
  },
  {
    id: 'before-bed',
    label: 'Before bed',
    blurb: 'Release the lower body and downshift.',
    sessionId: 'night-reset',
  },
  {
    id: 'after-a-run',
    label: 'After a run',
    blurb: 'Calves, quads, glutes, hamstrings, side body.',
    sessionId: 'run-cooldown',
  },
  {
    id: 'open-hips',
    label: 'Open hips',
    blurb: 'The full lower-body restoration.',
    sessionId: 'legs-recovery',
  },
  {
    id: 'move-better',
    label: 'Move better',
    blurb: 'Controlled whole-body range of motion.',
    sessionId: 'daily-mobility',
  },
  {
    id: 'desk-day',
    label: 'After a desk day',
    blurb: 'Neck, shoulders, chest and upper back.',
    sessionId: 'upper-body-unwind',
  },
  {
    id: 'spine-care',
    label: 'Spine care',
    blurb: 'Flexion, extension, rotation and control.',
    sessionId: 'spine-agility',
  },
];

export const intentById = new Map(sessionIntents.map((intent) => [intent.id, intent]));
