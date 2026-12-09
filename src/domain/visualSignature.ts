/**
 * Deterministic visual signatures.
 *
 * "Every movement has a unique visual" is executable here: a signature is
 * computed over the canonical pose description, scene (view/plane/furniture)
 * and each keyframe's normalized root and joint values, quantized so 0.5° of
 * authoring noise hashes alike but a genuine retune of several joints does not.
 *
 * Two unrelated exercises may not share a signature — that is the validator's
 * uniqueness check. A declared mirror pair may share one, because mirroring a
 * genuinely symmetrical movement is the same drawing seen from the other side;
 * `isMirrorPair` recognizes exactly that case.
 */
import { VIEW_BOX, resolveFigure, toPoses } from '../components/movement/rig';
import type { Exercise, IllustrationSpec, JointName } from './content';

const QUANTUM = 0.5; // degrees; authoring noise, not a new pose

/** Stable, deterministic FNV-1a hash of an ordered list of strings. */
function fnv1a(values: readonly string[]): string {
  const text = values.join('|');
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    value ^= text.charCodeAt(i);
    value =
      (value +
        (value << 1) +
        (value << 4) +
        (value << 7) +
        (value << 8) +
        (value << 24)) >>>
      0;
  }
  return value.toString(16).padStart(8, '0');
}

/** Quantizes a degree value so near-identical poses hash alike. */
function q(degrees: number): string {
  return String(Math.round(degrees / QUANTUM));
}

function quantizedJoints(joints: Partial<Record<JointName, number>>): string {
  return Object.entries(joints)
    .filter(([, value]) => (value ?? 0) !== 0) // omitted and 0 resolve identically
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, value]) => `${name}:${q(value ?? 0)}`)
    .join(',');
}

/** The signature inputs, in a fixed, content-defined order. */
export function visualSignature(spec: IllustrationSpec, _exercise?: Exercise): string {
  const parts: string[] = [];

  // Canonical pose description — part of what makes a visual that visual.
  parts.push(spec.pose.trim().toLowerCase().replace(/\s+/g, ' '));

  // Scene: camera view, plane, furniture.
  parts.push(spec.view);
  parts.push(spec.plane ?? 'ground');
  parts.push((spec.context ?? []).slice().sort().join(','));

  // Loop mode and each keyframe: position, root, joints.
  parts.push(spec.loop);
  for (const keyframe of spec.keyframes) {
    parts.push(String(keyframe.at));
    parts.push(keyframe.root.map((v) => q(v)).join(','));
    parts.push(quantizedJoints(keyframe.j));
  }

  return fnv1a(parts);
}

/**
 * True when two illustrations are a canvas-mirror pair: the same pose, scene
 * and loop, with B's resolved geometry equal to A's reflected horizontally
 * (x → width − x, left/right limbs exchanging).
 *
 * The comparison is point-wise on the *resolved* figure rather than on joint
 * dictionaries, because mirror semantics differ per camera view — a side view
 * keeps flexion sense under a canvas flip, a front view swaps the lateral
 * joints. Resolved points are view-agnostic and cannot be fooled by either.
 *
 * A byte-identical spec is deliberately NOT a mirror pair: two unrelated
 * exercises shipping the exact same drawing is the collision the validator
 * exists to catch, mirrored or not.
 */
export function isMirrorPair(a: IllustrationSpec, b: IllustrationSpec): boolean {
  if (a.pose.trim().toLowerCase() !== b.pose.trim().toLowerCase()) return false;
  if (a.view !== b.view || (a.plane ?? 'ground') !== (b.plane ?? 'ground')) return false;
  if (a.loop !== b.loop) return false;
  if (a.keyframes.length !== b.keyframes.length) return false;

  const width = VIEW_BOX.width;
  const EPSILON = 1.5;

  for (let i = 0; i < a.keyframes.length; i += 1) {
    const poseA = toPoses([a.keyframes[i]!])[0];
    const poseB = toPoses([b.keyframes[i]!])[0];
    if (!poseA || !poseB) return false;
    const figureA = resolveFigure(poseA.root, poseA.joints, a.view);
    const figureB = resolveFigure(poseB.root, poseB.joints, b.view);

    const mirrored = (p: { x: number; y: number }) => ({ x: width - p.x, y: p.y });
    const close = (p: { x: number; y: number }, q: { x: number; y: number }) =>
      Math.abs(p.x - q.x) <= EPSILON && Math.abs(p.y - q.y) <= EPSILON;

    const pairs: [typeof figureA.pelvis, typeof figureB.pelvis][] = [
      [mirrored(figureA.pelvis), figureB.pelvis],
      [mirrored(figureA.chest), figureB.chest],
      [mirrored(figureA.headCenter), figureB.headCenter],
      [mirrored(figureA.hipL), figureB.hipR],
      [mirrored(figureA.hipR), figureB.hipL],
      [mirrored(figureA.kneeL), figureB.kneeR],
      [mirrored(figureA.kneeR), figureB.kneeL],
      [mirrored(figureA.ankleL), figureB.ankleR],
      [mirrored(figureA.ankleR), figureB.ankleL],
      [mirrored(figureA.footL), figureB.footR],
      [mirrored(figureA.footR), figureB.footL],
      [mirrored(figureA.shoulderL), figureB.shoulderR],
      [mirrored(figureA.shoulderR), figureB.shoulderL],
      [mirrored(figureA.elbowL), figureB.elbowR],
      [mirrored(figureA.elbowR), figureB.elbowL],
      [mirrored(figureA.wristL), figureB.wristR],
      [mirrored(figureA.wristR), figureB.wristL],
    ];
    for (const [pa, pb] of pairs) {
      if (!close(pa, pb)) return false;
    }
  }
  return true;
}
