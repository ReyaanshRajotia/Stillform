/**
 * Illustration specs — morning cohort.
 *
 * Supine work, so the figure lies along the floor line with the root rotated a
 * quarter turn. The first of the day sees the least range, and the poses show
 * exactly that: knees drawn in, then tipping a short way side to side.
 */
import type { IllustrationSpec } from '@/domain/content';

import { hold, ROOT, there } from './kit';

export const morningIllustrations: IllustrationSpec[] = [
  {
    id: 'ill.supine-knee-hugs',
    pose: 'Lying on the back with both knees drawn over the chest',
    baseFigure: 'adult-neutral-v1',
    view: 'side',
    context: ['floor', 'mat'],
    loop: 'hold-breath',
    motionNote: 'The knees ease a fraction closer on each exhale; the tailbone stays heavy.',
    altText:
      'A person lies on their back and draws both knees toward the chest, holding behind the thighs, with the lower back resting on the mat.',
    keyframes: hold(ROOT.supine, {
      hipL: 104,
      hipR: 102,
      kneeL: 142,
      kneeR: 140,
      pelvisTilt: -6,
      spineLower: 8,
      spineUpper: 4,
      neck: 4,
      // Hands rest on the shins, between the knee and the ankle, clear of the
      // floor rather than dangling below it.
      shoulderL: 82,
      shoulderR: 78,
      elbowL: 74,
      elbowR: 78,
      ankleL: 12,
      ankleR: 14,
    }),
  },
  {
    id: 'ill.supine-knee-wipers',
    pose: 'On the back with the shins stacked and the knees tipping side to side',
    baseFigure: 'adult-neutral-v1',
    view: 'side',
    context: ['floor', 'mat'],
    loop: 'ping-pong',
    motionNote: 'The knees travel a short way to one side and back through the middle; the shoulders stay down.',
    altText:
      'A person lies on their back with the knees bent over the hips and tips both knees to one side, then back through the middle.',
    // Side view: for a body lying along the floor line the body's lateral axis
    // is the screen's vertical, so "the knees fall to one side" is drawn as the
    // knees descending toward the floor and coming back through the middle.
    keyframes: there(
      ROOT.supine,
      {
        hipL: 96,
        hipR: 96,
        kneeL: 92,
        kneeR: 92,
        spineLower: 4,
        spineUpper: 6,
        neck: 2,
        shoulderL: 26,
        shoulderR: 26,
        elbowL: 62,
        elbowR: 62,
        ankleL: 6,
        ankleR: 6,
      },
      {
        hipL: 48,
        hipR: 48,
        kneeL: 70,
        kneeR: 70,
        spineLower: 4,
        spineUpper: 12,
        neck: 2,
        shoulderL: 30,
        shoulderR: 30,
        elbowL: 62,
        elbowR: 62,
        ankleL: 10,
        ankleR: 10,
      },
    ),
  },
];
