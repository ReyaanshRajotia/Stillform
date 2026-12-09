/**
 * Authoring kit for illustration specs.
 *
 * Root anchors are the verified rest positions of the rig (feet or contact
 * points on the ground line at y=236), so a spec only has to describe how far
 * it moves from a known-good figure.
 */
import type { JointName, Keyframe } from '@/domain/content';
import { ROOT as RIG_ROOT, type Root } from '@/components/movement/rig';

export const ROOT = {
  /** Standing, feet on the ground. */
  stand: RIG_ROOT.standing as Root,
  /** Kneeling upright, knees on the ground. */
  kneel: RIG_ROOT.kneeling as Root,
  /** Seated, legs forward. */
  sit: RIG_ROOT.seated as Root,
  /** On the back, head to the left. */
  supine: RIG_ROOT.supine as Root,
  /** Face down, head to the right. */
  prone: RIG_ROOT.prone as Root,
  /** All fours: hands and knees on the ground. */
  allFours: [116, 182, 0] as Root,
  /** Lower legs supported on a chair or bolster, on the back. */
  supported: [120, 214, 90] as Root,
} as const;

export type JointDelta = Partial<Record<JointName, number>>;

/**
 * One keyframe. `at` is the position in the loop, 0..1.
 * A static hold is a single keyframe; a movement is two to four.
 */
export function kf(
  at: number,
  root: Root,
  j: JointDelta,
  overlay?: Keyframe['overlay'],
): Keyframe {
  return {
    at,
    root: [root[0], root[1], root[2]],
    j,
    ...(overlay === undefined ? {} : { overlay }),
  };
}

/** Static hold: one pose, optional breath ring. */
export function hold(root: Root, j: JointDelta, breathe = true): Keyframe[] {
  return [kf(0, root, j, breathe ? { breath: true } : undefined)];
}

/** A movement that travels out and back (both directions in one loop). */
export function there(
  root: Root,
  from: JointDelta,
  to: JointDelta,
  overlay?: Keyframe['overlay'],
): Keyframe[] {
  return [kf(0, root, from), kf(1, root, to, overlay)];
}

/** A three-stop movement, e.g. down → through → other side. */
export function through(
  root: Root,
  from: JointDelta,
  middle: JointDelta,
  to: JointDelta,
): Keyframe[] {
  return [kf(0, root, from), kf(0.5, root, middle), kf(1, root, to)];
}
