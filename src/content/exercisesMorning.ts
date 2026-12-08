/**
 * Exercise library — morning cohort.
 *
 * Movements that make waking up easier: the body has been still for hours, so
 * these are low-load and take the lower back and hips through the first range
 * of the day before anything else asks for it.
 *
 * Same content rules as every other cohort: reusable data, one illustration
 * each, and always an easier version.
 */
import type { Exercise } from '@/domain/content';

export const morningExercises = [
  {
    id: 'supine-knee-hugs',
    title: 'Knee hugs',
    aliases: ['knees to chest', 'reclined knee hug', 'lower back release', 'wind removing pose'],
    mode: 'static',
    position: 'supine',
    bodyAreas: ['spine', 'glutes', 'hips'],
    equipment: ['mat'],
    defaultDurationSeconds: 45,
    setup: [
      'Lie on your back with the knees bent and the feet on the mat.',
      'Draw both knees toward the chest and hold behind the thighs.',
      'Keep the tailbone heavy so the lower back widens into the floor.',
    ],
    sensationCue: 'A gentle lengthening across the lower back and glutes — nothing pinching at the front of the hip.',
    breathCue: 'Inhale into the back ribs, then exhale and let the knees come a centimetre closer.',
    avoid: ['Pulling on the knees', 'Lifting the tailbone off the mat'],
    modification:
      'Hug one knee at a time, or hold behind the thighs rather than the shins if the knees are sensitive.',
    safetyNotes: [
      { severity: 'informational', text: 'If the neck strains, rest the head on a folded towel.' },
    ],
    illustrationId: 'ill.supine-knee-hugs',
  },
  {
    id: 'supine-knee-wipers',
    title: 'Knee wipers',
    aliases: ['windshield wipers', 'supine knee drops', 'lower back windshield'],
    mode: 'dynamic',
    position: 'supine',
    bodyAreas: ['spine', 'hips', 'glutes'],
    equipment: ['mat'],
    defaultDurationSeconds: 60,
    cadence: 'One slow pass every two breaths — 5–6 passes each way, no bouncing at the ends.',
    setup: [
      'Lie on your back with the knees bent, the feet wide and the shins stacked over the hips.',
      'Let the arms rest out to the sides with the palms up.',
      'Tip both knees a short way to one side, then draw them back through the middle.',
    ],
    sensationCue: 'Rotation in the lower back and outer hip — a stretch, never a twist you hold your breath through.',
    breathCue: 'Exhale as the knees travel down, inhale as they come back through the middle.',
    avoid: ['Letting the knees drop further than the shoulder stays down', 'Moving quickly between the two sides'],
    modification:
      'Keep the feet on the mat and let the knees fall only a few centimetres, or support them on a bolster.',
    safetyNotes: [
      {
        severity: 'caution',
        text: 'Rotation of the spine. Keep the range small, and stop if you feel nerve-like pain into a leg.',
      },
    ],
    illustrationId: 'ill.supine-knee-wipers',
  },
] satisfies Exercise[];
