/**
 * The workout plans.
 *
 * Three plans, all built from the shared movement library: a full 36-minute
 * HIIT, a compact 10-minute version of the same circuit, and a skipping session
 * whose work, rest and rounds the user sets before starting.
 *
 * Every duration below is a step duration. The session total is derived by
 * `buildWorkoutPlan`, never written by hand.
 */
import type { WorkoutPlan } from '@/domain/workout';

const WARM_UP_36 = [
  { exerciseId: 'marching-in-place', seconds: 60 },
  { exerciseId: 'jumping-jacks', seconds: 45 },
  { exerciseId: 'arm-circles', seconds: 30 },
  { exerciseId: 'hip-circles', seconds: 30 },
  { exerciseId: 'reverse-lunges', seconds: 60 },
  { exerciseId: 'bodyweight-squats', seconds: 45 },
  { exerciseId: 'inchworm-walkouts', seconds: 45 },
];

const CIRCUIT = [
  { exerciseId: 'jumping-jacks', seconds: 30 },
  { exerciseId: 'bodyweight-squats', seconds: 30 },
  { exerciseId: 'mountain-climbers', seconds: 30 },
  { exerciseId: 'reverse-lunges', seconds: 30 },
  { exerciseId: 'step-back-burpees', seconds: 30 },
  { exerciseId: 'fast-feet', seconds: 30 },
];

export const workoutPlans: WorkoutPlan[] = [
  {
    id: 'hiit-36',
    title: 'Full HIIT',
    subtitle: '36 minutes · warm-up, three circuit rounds, finisher, cooldown',
    description:
      'The complete session: a progressive warm-up, three rounds of six movements, a short finisher and a full cooldown. Built for a day when you have the time.',
    intensity: 'moderate',
    equipment: ['mat'],
    blocks: [
      {
        id: 'warmup',
        title: 'Warm-up',
        format: 'Seven movements, easy pace — no rushing',
        steps: WARM_UP_36,
      },
      {
        id: 'circuit',
        title: 'Main HIIT circuit',
        format: '3 rounds · 30 sec work / 30 sec rest · 90 sec between rounds',
        rounds: 3,
        restSeconds: 30,
        roundRestSeconds: 90,
        steps: CIRCUIT,
      },
      {
        id: 'finisher',
        title: 'Finisher',
        format: '2 rounds · 30 sec work / 15 sec rest',
        rounds: 2,
        restSeconds: 15,
        steps: [
          { exerciseId: 'skater-steps', seconds: 30 },
          { exerciseId: 'marching-in-place', seconds: 30, cue: 'Easy march — recover your breath.' },
          { exerciseId: 'squat-to-calf-raise', seconds: 30 },
          { exerciseId: 'marching-in-place', seconds: 30, cue: 'Easy march.' },
        ],
      },
      {
        id: 'cooldown',
        title: 'Cooldown',
        format: 'Stretch and let the heart rate come down',
        steps: [
          { exerciseId: 'marching-in-place', seconds: 60, cue: 'Slow walking on the spot.' },
          { exerciseId: 'standing-quad-stretch', seconds: 30, laterality: 'left' },
          { exerciseId: 'standing-quad-stretch', seconds: 30, laterality: 'right' },
          { exerciseId: 'standing-hamstring-stretch', seconds: 30, laterality: 'left' },
          { exerciseId: 'standing-hamstring-stretch', seconds: 30, laterality: 'right' },
          { exerciseId: 'calf-wall-stretch', seconds: 30, laterality: 'left' },
          { exerciseId: 'calf-wall-stretch', seconds: 30, laterality: 'right' },
          { exerciseId: 'childs-pose', seconds: 60 },
        ],
      },
    ],
  },
  {
    id: 'hiit-10',
    title: 'Short HIIT',
    subtitle: '2 rounds · 30 sec work / 15 sec rest · short cooldown',
    description:
      'The same six-movement circuit twice, with a short cooldown and no finisher. The compact version for a busy day.',
    intensity: 'moderate',
    equipment: ['mat'],
    blocks: [
      {
        id: 'warmup',
        title: 'Warm-up',
        format: 'Two minutes, straight through',
        steps: [
          { exerciseId: 'marching-in-place', seconds: 30 },
          { exerciseId: 'arm-circles', seconds: 15 },
          { exerciseId: 'bodyweight-squats', seconds: 30 },
          { exerciseId: 'reverse-lunges', seconds: 30 },
          { exerciseId: 'fast-feet', seconds: 15, cue: 'Light jogging on the spot.' },
        ],
      },
      {
        id: 'circuit',
        title: 'Main HIIT circuit',
        format: '2 rounds · 30 sec work / 15 sec rest',
        rounds: 2,
        restSeconds: 15,
        steps: CIRCUIT,
      },
      {
        id: 'cooldown',
        title: 'Cooldown',
        format: 'Two minutes, slowing down',
        steps: [
          { exerciseId: 'marching-in-place', seconds: 30, cue: 'Slow walking on the spot.' },
          { exerciseId: 'standing-quad-stretch', seconds: 20, laterality: 'left' },
          { exerciseId: 'standing-quad-stretch', seconds: 20, laterality: 'right' },
          { exerciseId: 'standing-hamstring-stretch', seconds: 20, laterality: 'left' },
          { exerciseId: 'standing-hamstring-stretch', seconds: 20, laterality: 'right' },
          { exerciseId: 'steady-breathing', seconds: 30 },
        ],
      },
    ],
  },
  {
    id: 'skipping',
    title: 'Skipping',
    subtitle: 'Build your own sets',
    description:
      'Skipping with the work time, rest time and number of sets you choose. Set it up, check the total, and start.',
    intensity: 'moderate',
    equipment: ['none'],
    blocks: [],
    custom: true,
  },
];
