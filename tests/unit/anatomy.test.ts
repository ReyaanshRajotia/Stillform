/**
 * Anatomical verification.
 *
 * A pose that fits on the canvas can still be nonsense: a kneeling figure whose
 * knees are in the air, a supine body standing upright, a knee bending
 * backwards, one foot floating while the other is planted.
 *
 * Every keyframe of every pose is checked against the joint limits of the human
 * body, the floor contact its named position requires, and the orientation that
 * position implies. Violations are reported together so a cohort can be
 * corrected in one pass.
 */
import { figurePaths, resolveFigure, toPoses, VIEW_BOX, type View } from '@/components/movement/rig';
import { contactGroups, placeScene } from '@/components/movement/scene';
import { allExercises, allIllustrations } from '@/content/catalog';
import { hold } from '@/content/illustrations/kit';
import type { IllustrationSpec, JointName, Position } from '@/domain/content';

const GROUND = VIEW_BOX.ground;

/** Anatomical range for each joint, in the rig's semantic degrees. */
const LIMITS: Record<JointName, [number, number]> = {
  head: [-40, 40],
  neck: [-40, 40],
  spineUpper: [-45, 60],
  spineLower: [-45, 130],
  pelvisTilt: [-50, 65],
  shoulderL: [-45, 210],
  shoulderR: [-45, 210],
  elbowL: [-10, 155],
  elbowR: [-10, 155],
  wristL: [-50, 70],
  wristR: [-50, 70],
  hipL: [-105, 165],
  hipR: [-105, 165],
  kneeL: [-5, 155],
  kneeR: [-5, 155],
  ankleL: [-45, 50],
  ankleR: [-45, 50],
};

const JOINT_NAMES = Object.keys(LIMITS) as JointName[];

/**
 * How far above the floor line a contact point may sit before it is floating.
 * A body part rests *at* the line; joints above it (an ankle over a planted
 * foot, a pelvis on a chair seat) are legitimate, so each position has its own
 * allowance.
 */
const MAX_FLOAT: Record<Position, number> = {
  standing: 14,
  kneeling: 30,
  quadruped: 26,
  seated: 58,
  supine: 30,
  prone: 30,
  inverted: 40,
  floor: 40,
};

/** A contact may dip this far below the line (foot thickness, folded shin). */
const MAX_SINK = 16;

/**
 * Limb levels are deliberately *not* checked. Almost every movement in the
 * library works one side at a time or places its limbs differently on purpose
 * (a step-back lunge, a reach, a threaded arm), and the floor-contact groups
 * already catch a limb that is drawn floating.
 */
function planeOf(spec: IllustrationSpec) {
  return spec.plane ?? 'ground';
}

/**
 * A deliberate full turn is legal: a controlled articular rotation draws a
 * complete circle, so a shoulder value is read modulo a turn.
 */
function withinLimits(value: number, [low, high]: [number, number]): boolean {
  return [value, value - 360, value + 360].some((candidate) => candidate >= low && candidate <= high);
}

type Violation = { id: string; at: number; message: string };

/**
 * The whole check, as a function of the specs, so it can be pointed at a
 * deliberately broken pose as well as at the shipped library. A checker that
 * cannot fail proves nothing.
 */
function collectViolations(
  specs: readonly IllustrationSpec[],
  positionOf: (spec: IllustrationSpec) => Position,
): Violation[] {
  const violations: Violation[] = [];

  for (const spec of specs) {
    const position = positionOf(spec);
    {
      const poses = toPoses(spec.keyframes);
      const figures = poses.map((pose) => resolveFigure(pose.root, pose.joints, spec.view));
      if (figures.length === 0) continue;

      const plane = planeOf(spec);
      const placement = placeScene({ figures, position, plane });
      const offset = placement.offsetY;

      /* ---------------------------- joint limits -------------------------- */
      poses.forEach((pose, index) => {
        for (const name of JOINT_NAMES) {
          const value = pose.joints[name];
          const [low, high] = LIMITS[name];
          if (!withinLimits(value, [low, high])) {
            violations.push({
              id: spec.id,
              at: pose.at,
              message: `${name} = ${value.toFixed(0)}° is outside ${low}…${high}°`,
            });
          }
        }
        void index;
      });

      /* ------------------------------ anchoring --------------------------- */
      if (plane === 'ground') {
        const contacts = figures.flatMap((figure) =>
          contactGroups(figure, position).flatMap((group) => group.points.map((point) => point.y)),
        );
        if (contacts.length > 0) {
          const anchored = Math.max(...contacts) + offset;
          if (Math.abs(anchored - GROUND) > 0.5) {
            violations.push({
              id: spec.id,
              at: poses[0]?.at ?? 0,
              message: `cannot be anchored to the floor line (offset clamped to ${offset.toFixed(
                0,
              )}); the movement is too tall for the canvas`,
            });
          }
        }
      }

      /* ------------------- contact height and symmetry -------------------- */
      figures.forEach((figure, index) => {
        const at = poses[index]?.at ?? 0;
        const height = (point: { y: number }) => point.y + offset;

        if (plane === 'ground') {
          for (const group of contactGroups(figure, position)) {
            const ys = group.points.map((point) => height(point));
            const nearest = Math.min(...ys.map((y) => Math.abs(y - GROUND)));
            if (nearest > MAX_FLOAT[position]) {
              violations.push({
                id: spec.id,
                at,
                message: `the ${group.id} group floats: nearest member is ${nearest.toFixed(
                  0,
                )} away from the floor line, allowed ${MAX_FLOAT[position]}`,
              });
            }
            for (const y of ys) {
              if (y > GROUND + MAX_SINK) {
                violations.push({
                  id: spec.id,
                  at,
                  message: `a ${group.id} point sinks to y=${y.toFixed(0)} (floor is ${GROUND})`,
                });
              }
            }
          }

        }

        /* ---------------------------- orientation -------------------------- */
        if ((position === 'supine' || position === 'prone') && plane === 'ground') {
          // Only a coarse guard against a figure drawn upright: supported prone
          // work (a sphinx, a cobra) legitimately inclines the torso, so the
          // floor contact is what actually proves the body is lying down.
          const torso = Math.abs(Math.sin((figure.torsoAngle * Math.PI) / 180));
          if (spec.view === 'side' && torso > 0.95) {
            violations.push({
              id: spec.id,
              at,
              message: `a ${position} figure is standing rather than lying (torso at ${figure.torsoAngle.toFixed(
                0,
              )}°)`,
            });
          }
          const bodyLine = [figure.pelvis, figure.chest, figure.neckBase].map(height);
          const spread = Math.max(...bodyLine) - Math.min(...bodyLine);
          if (spread > 58) {
            violations.push({
              id: spec.id,
              at,
              message: `the body line is not flat (${spread.toFixed(0)} between its highest and lowest part)`,
            });
          }
        }

        /* ------------------------------ clipping -------------------------- */
        const box = figurePaths(figure).bounds;
        if (box.maxY + offset > VIEW_BOX.height) {
          violations.push({
            id: spec.id,
            at,
            message: `clipped at the bottom (y=${(box.maxY + offset).toFixed(0)} of ${
              VIEW_BOX.height
            })`,
          });
        }
        if (box.minY + offset < 0 || box.minX < -4 || box.maxX > VIEW_BOX.width + 4) {
          violations.push({
            id: spec.id,
            at,
            message: `clipped (x ${box.minX.toFixed(0)}…${box.maxX.toFixed(0)}, y from ${(
              box.minY + offset
            ).toFixed(0)})`,
          });
        }

        if (figure.headCenter.y + offset > GROUND + MAX_SINK) {
          violations.push({
            id: spec.id,
            at,
            message: `the head is below the floor (y=${(figure.headCenter.y + offset).toFixed(0)})`,
          });
        }
      });
    }
  }

  return violations;
}

function reportOf(violations: Violation[]): string {
  return violations.map((violation) => `${violation.id} @${violation.at}: ${violation.message}`).join('\n');
}

function builtSpec(id: string, view: View, keyframes: IllustrationSpec['keyframes']): IllustrationSpec {
  return {
    id,
    pose: 'a deliberately wrong pose used by the checker itself',
    baseFigure: 'adult-neutral-v1',
    view,
    context: ['floor'],
    loop: 'hold-breath',
    motionNote: '',
    altText: '',
    keyframes,
  };
}

function positionsFor(map: Record<string, Position>) {
  return (spec: IllustrationSpec): Position => map[spec.id] ?? 'floor';
}

describe('every pose is anatomically plausible', () => {
  it('reports joint-limit, contact and orientation violations', () => {
    const violations = collectViolations(allIllustrations, (spec) => {
      const exercise = allExercises.find((candidate) => candidate.illustrationId === spec.id);
      return exercise?.position ?? 'floor';
    });

    expect(reportOf(violations)).toBe('');
  });

  it('checks every exercise against a known position', () => {
    const unmapped = allExercises.filter(
      (exercise) => !allIllustrations.some((spec) => spec.id === exercise.illustrationId),
    );
    expect(unmapped.map((exercise) => exercise.id)).toEqual([]);
  });

  it('catches a limb drawn beyond its joint range', () => {
    const spec = builtSpec('test.hyperextension', 'side', [
      ...hold([120, 150, 0], { hipL: 0, hipR: 0, kneeL: -60, kneeR: 0 }),
    ]);

    const violations = collectViolations([spec], positionsFor({ 'test.hyperextension': 'standing' }));
    expect(reportOf(violations)).toMatch(/kneeL = -60° is outside/);
  });

  it('catches an upright figure labelled as lying down', () => {
    // A neutral figure with no root rotation is upright: with a supine label
    // its torso is still vertical and its body line is not flat.
    const spec = builtSpec('test.upright-supine', 'side', [...hold([120, 208, 0], {})]);

    const violations = collectViolations([spec], positionsFor({ 'test.upright-supine': 'supine' }));
    expect(reportOf(violations)).toMatch(/standing rather than lying|body-line group floats/);
  });

  it('catches a kneeling figure whose knees are in the air', () => {
    const spec = builtSpec('test.knees-lifted', 'side', [
      ...hold([120, 120, 0], { hipL: 20, hipR: 20, kneeL: 40, kneeR: 40 }),
    ]);

    const violations = collectViolations([spec], positionsFor({ 'test.knees-lifted': 'kneeling' }));
    expect(reportOf(violations)).toMatch(/knees group floats|cannot be anchored/);
  });
});
