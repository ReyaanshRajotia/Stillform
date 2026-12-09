/**
 * Safety domain.
 *
 * Warning copy lives here as data, consumed by the renderer — never hard-coded
 * into components, so the content review workflow can retune it. The app makes
 * no diagnostic or therapeutic claims and never stores a diagnosis field.
 */
import type { Contraindication, SafetyNote } from './content';
import type { BuiltSessionPlan } from './plan';

/** Shown once, on first launch, and always reachable from Profile → Safety. */
export const FIRST_USE_DISCLOSURE: readonly string[] = [
  'Stop immediately if you feel sharp pain, numbness, tingling, dizziness, or any new symptom.',
  'Stillform offers general movement guidance, not medical advice.',
  'Speak with a qualified clinician before starting if you are pregnant, injured, managing a medical condition, or have persistent pain.',
  'Never push a stretch to the point of joint pain. Discomfort at the edge of a controlled range is the aim.',
] as const;

export const SAFETY_FOOTNOTE =
  'You can leave a position at any time. Slow is the point.';

export type ContraindicationInfo = {
  id: Contraindication;
  label: string;
  detail: string;
};

export const CONTRAINDICATIONS: Record<Contraindication, ContraindicationInfo> = {
  'deep-hip-flexion': {
    id: 'deep-hip-flexion',
    label: 'Deep hip flexion',
    detail:
      'Positions like frog, pigeon, and deep squat fold the hip a long way. Shorten the fold, or choose the on-your-back alternative.',
  },
  kneeling: {
    id: 'kneeling',
    label: 'Kneeling',
    detail: 'Pad the knees or take the seated or standing alternative.',
  },
  'spinal-extension': {
    id: 'spinal-extension',
    label: 'Spinal extension',
    detail: 'Backbends appear here. Keep the range small and the ribs gently contained.',
  },
  inversion: {
    id: 'inversion',
    label: 'Legs above the heart',
    detail:
      'Legs-up and supported legs-overhead rest inversion the body. Come out slowly, and skip it if it has been advised against for you.',
  },
  'loaded-end-range': {
    id: 'loaded-end-range',
    label: 'Controlled end range',
    detail: 'Some movements visit the end of your range deliberately. Stay within control.',
  },
  'long-duration-hold': {
    id: 'long-duration-hold',
    label: 'Holds of two minutes or more',
    detail: 'Come out sooner if you feel numbness, tingling, or a joint pinching.',
  },
  'neck-load': {
    id: 'neck-load',
    label: 'Neck loading',
    detail: 'Keep the neck long and rest the forehead rather than pressing into it.',
  },
  'wrist-load': {
    id: 'wrist-load',
    label: 'Wrist loading',
    detail: 'Spread the fingers wide, make soft fists, or move onto the forearms.',
  },
  balance: {
    id: 'balance',
    label: 'Balance',
    detail: 'Keep a wall or chair within reach and use it freely.',
  },
};

export type SafetyReview = {
  /** The one-time disclosure, echoed in the pre-session sheet. */
  disclosure: readonly string[];
  /** Unique cautions aggregated from every exercise in the session. */
  cautions: SafetyNote[];
  /** Session-level flags, resolved to copy. */
  contraindications: ContraindicationInfo[];
  /** Cautions alone do not block starting; the user acknowledges and continues. */
  requiresAcknowledge: boolean;
};

export function buildSafetyReview(built: BuiltSessionPlan): SafetyReview {
  const cautions = built.cautions;
  const contraindications = built.contraindications.map((id) => CONTRAINDICATIONS[id]);
  return {
    disclosure: FIRST_USE_DISCLOSURE,
    cautions,
    contraindications,
    requiresAcknowledge: cautions.length > 0 || contraindications.length > 0,
  };
}

/** Cautions for a single exercise, used on the detail screen. */
export function exerciseCautions(exercise: {
  safetyNotes?: SafetyNote[];
  modification?: string;
}): SafetyNote[] {
  const notes = [...(exercise.safetyNotes ?? [])];
  if (exercise.modification && !notes.some((n) => n.severity === 'caution')) {
    notes.push({
      severity: 'caution',
      text: `Modify: ${exercise.modification}`,
    });
  }
  return notes;
}

/* -------------------------------------------------------------------------- */
/* Content linting                                                           */
/* -------------------------------------------------------------------------- */

/**
 * Wording that must never ship as a product claim. Enforced by
 * `tests/unit/content.test.ts`, not by a runtime branch.
 */
export const PROHIBITED_CLAIM_PATTERNS: readonly RegExp[] = [
  /\bheight\s+increase/i,
  /\bincrease(s)?\s+(your\s+)?height/i,
  /\bgrow\s+(taller|your\s+height)/i,
  /\bget\s+taller\b/i,
  /\btaller\s+(after|from)\b/i,
  /\bcures?\b/i,
  /\bdiagnos(e|is|ing)\b/i,
  /\btreats?\s+(pain|injury|condition)/i,
  /\bheals?\b/i,
  /\bpermanent(ly)?\s+(height|growth)/i,
];

/** Fields whose text is linted for prohibited claims. */
export function claimLintedStrings(input: {
  title?: string;
  description?: string;
  legacyAliases?: string[];
  aliases?: string[];
  sensationCue?: string;
  setup?: string[];
  avoid?: string[];
  modification?: string;
  safetyText?: string[];
}): string[] {
  return [
    input.title,
    input.description,
    ...(input.legacyAliases ?? []),
    ...(input.aliases ?? []),
    input.sensationCue,
    ...(input.setup ?? []),
    ...(input.avoid ?? []),
    input.modification,
    ...(input.safetyText ?? []),
  ].filter((value): value is string => typeof value === 'string');
}

export function findProhibitedClaims(strings: readonly string[]): string[] {
  const hits: string[] = [];
  for (const value of strings) {
    for (const pattern of PROHIBITED_CLAIM_PATTERNS) {
      if (pattern.test(value)) {
        hits.push(value);
        break;
      }
    }
  }
  return hits;
}
