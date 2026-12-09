/**
 * Preview-only asanas.
 *
 * These five are visible in the Yoga library, fully described, and permanently
 * locked. They are **not** part of `allExercises` and they have **no approved
 * illustration**, which is exactly how the app knows to show the explicit
 * "visual in preparation" state instead of drawing a generic silhouette.
 *
 * `illustrationId` therefore points at an id the catalog does not contain. The
 * Yoga validator asserts that no published day references a preview asana, so a
 * session can never be started on content without a reviewed visual.
 */
import type { Exercise } from '@/domain/content';

export const yogaPreviewExercises = [
  {
    id: 'yoga-preview-headstand',
    title: 'Headstand',
    aliases: ['sirsasana', 'supported head balance'],
    mode: 'static',
    position: 'inverted',
    bodyAreas: ['neck', 'shoulders', 'spine', 'breath'],
    equipment: ['mat', 'wall'],
    defaultDurationSeconds: 30,
    setup: [
      'This position is not taught by the app. It is here so you can see what it is.',
      'It is learned in person, with a teacher who can see you and a wall behind you.',
      'The supported legs-up-the-wall position gives much of the rest without any neck load.',
    ],
    sensationCue: 'No app guidance is offered for this position, because sensation warnings are not enough for the neck.',
    breathCue: 'Not applicable — the app does not sequence this position.',
    avoid: ['Learning this from an app', 'Any weight through the neck without supervision'],
    modification: 'Use the supported legs-up-the-wall position instead.',
    safetyNotes: [
      { severity: 'caution', text: 'Weight through the head and neck. This app does not teach or sequence it.' },
    ],
    illustrationId: 'pending:ill.yoga-preview-headstand',
  },
  {
    id: 'yoga-preview-handstand',
    title: 'Handstand',
    aliases: ['adho mukha vrksasana', 'hand balance'],
    mode: 'static',
    position: 'inverted',
    bodyAreas: ['shoulders', 'wrists', 'full-body'],
    equipment: ['mat', 'wall'],
    defaultDurationSeconds: 30,
    setup: [
      'This position is not taught by the app.',
      'It has a real fall risk and is learned against a wall with a teacher present.',
      'Wall-supported plank work builds the same strength without the fall risk.',
    ],
    sensationCue: 'No app guidance is offered for this position.',
    breathCue: 'Not applicable — the app does not sequence this position.',
    avoid: ['Attempting it without a clear space and a spotter', 'Any load through the wrists beyond comfort'],
    modification: 'Build strength with wall-supported plank work and hollow holds instead.',
    safetyNotes: [
      { severity: 'caution', text: 'Fall risk. The app does not teach or sequence handbalancing.' },
    ],
    illustrationId: 'pending:ill.yoga-preview-handstand',
  },
  {
    id: 'yoga-preview-wheel',
    title: 'Wheel',
    aliases: ['urdhva dhanurasana', 'full backbend'],
    mode: 'static',
    position: 'supine',
    bodyAreas: ['spine', 'chest', 'shoulders'],
    equipment: ['mat'],
    defaultDurationSeconds: 30,
    setup: [
      'This position is not taught by the app.',
      'A full backbend from the floor needs individual guidance for your shoulders and spine.',
      'A supported bridge with the hips on a block gives most of the opening.',
    ],
    sensationCue: 'No app guidance is offered for this position.',
    breathCue: 'Not applicable — the app does not sequence this position.',
    avoid: ['Pushing into the end of the range unsupervised', 'Holding the breath to stay up'],
    modification: 'Take a supported bridge with the hips resting on a block instead.',
    safetyNotes: [
      { severity: 'caution', text: 'Deep spinal extension. The app does not teach or sequence it.' },
    ],
    illustrationId: 'pending:ill.yoga-preview-wheel',
  },
  {
    id: 'yoga-preview-crow',
    title: 'Crow',
    aliases: ['bakasana', 'crow pose'],
    mode: 'static',
    position: 'floor',
    bodyAreas: ['wrists', 'shoulders', 'full-body'],
    equipment: ['mat', 'block'],
    defaultDurationSeconds: 30,
    setup: [
      'This position is not taught by the app.',
      'Arm balances need hands-on teaching and a clear, padded surface.',
      'A low squat with a block under the feet builds the same lean and wrist tolerance.',
    ],
    sensationCue: 'No app guidance is offered for this position.',
    breathCue: 'Not applicable — the app does not sequence this position.',
    avoid: ['Leaning the whole weight onto the wrists without preparation', 'Attempting it on a hard surface'],
    modification: 'Practise the low squat with a block under the feet and lean forward only slightly.',
    safetyNotes: [
      { severity: 'caution', text: 'Wrist and shoulder load with a fall risk. The app does not teach or sequence it.' },
    ],
    illustrationId: 'pending:ill.yoga-preview-crow',
  },
  {
    id: 'yoga-preview-shoulderstand',
    title: 'Shoulder stand',
    aliases: ['sarvangasana', 'shoulder balance'],
    mode: 'static',
    position: 'inverted',
    bodyAreas: ['neck', 'shoulders', 'breath'],
    equipment: ['mat'],
    defaultDurationSeconds: 30,
    setup: [
      'This position is not taught by the app.',
      'Even the supported versions put load through the neck, which a timer cannot supervise.',
      'The supported legs-up-the-wall position gives the same rest with no neck load.',
    ],
    sensationCue: 'No app guidance is offered for this position.',
    breathCue: 'Not applicable — the app does not sequence this position.',
    avoid: ['Turning the head once the weight is on the shoulders', 'Doing it without a teacher to check the setup'],
    modification: 'Use the supported legs-up-the-wall position instead.',
    safetyNotes: [
      { severity: 'caution', text: 'Weight through the neck. The app does not teach or sequence it.' },
    ],
    illustrationId: 'pending:ill.yoga-preview-shoulderstand',
  },
] satisfies Exercise[];
