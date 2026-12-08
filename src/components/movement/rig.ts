/**
 * The anatomical rig.
 *
 * One reusable figure — `adult-neutral-v1` — pose-composed from segments. Every
 * exercise supplies a *keyframe spec* of joint angles, never artwork.
 *
 * Angle semantics (what content authors type):
 *   neck / spineUpper / spineLower / pelvisTilt
 *     positive = the segment curls toward the body's front
 *   shoulder / hip
 *     positive = the limb swings toward the body's front
 *   elbow          positive = flexion (forearm folds toward the biceps)
 *   knee           positive = flexion (shin folds behind the knee)
 *   ankle          positive = plantarflexion (toes point away from the shin)
 *   head           positive = chin toward the chest
 *
 * In `front` view, left/right limbs are mirrored so "positive = away from the
 * midline" for both sides. In `side` view no mirroring is needed: positive is
 * simply "forward", which is what a side-on camera shows.
 *
 * Everything here is pure arithmetic with no React Native or Reanimated import,
 * so the same code renders in the app, in tests, and in `npm run art:preview`.
 */
import type { JointName, Keyframe } from '@/domain/content';

/* -------------------------------------------------------------------------- */
/* Metrics                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * Portrait canvas, SVG coordinates with y growing downward.
 *
 * The ground line sits above the bottom edge so a foot or a folded shin can
 * hang below it without being clipped. Positions are anchored to that line by
 * `scene.ts`, so no pose spec needs to encode it.
 */
export const VIEW_BOX = { width: 240, height: 300, ground: 250 } as const;

export const FIGURE = {
  headRadius: 15,
  neckLength: 13,
  spineUpper: 32,
  spineLower: 36,
  pelvisHalfWidth: 13,
  hipHalfWidth: 10,
  shoulderHalfWidth: 20,
  upperArm: 34,
  foreArm: 32,
  handLength: 8,
  thigh: 46,
  shin: 44,
  foot: 17,
  chestHalfWidth: 18,
  /** Pelvis anchor for a standing figure: feet land on the ground line. */
  standingRootX: 120,
  standingRootY: 146,
} as const;

/** Root anchors that keep common positions inside the canvas. */
export const ROOT = {
  standing: [FIGURE.standingRootX, FIGURE.standingRootY, 0] as const,
  kneeling: [FIGURE.standingRootX, 150, 0] as const,
  seated: [FIGURE.standingRootX, 168, 0] as const,
  supine: [120, 208, 90] as const,
  prone: [120, 208, -90] as const,
  side: [120, 208, 90] as const,
  inverted: [120, 196, 90] as const,
} as const;

export type View = 'front' | 'side';

export type JointAngles = Record<JointName, number>;

export const BASE_JOINTS: JointAngles = {
  head: 0,
  neck: 0,
  spineUpper: 0,
  spineLower: 0,
  pelvisTilt: 0,
  shoulderL: 0,
  shoulderR: 0,
  elbowL: 0,
  elbowR: 0,
  wristL: 0,
  wristR: 0,
  hipL: 0,
  hipR: 0,
  kneeL: 0,
  kneeR: 0,
  ankleL: 0,
  ankleR: 0,
};

export type Root = readonly [number, number, number];

export type Point = { x: number; y: number };

export type ResolvedFigure = {
  pelvis: Point;
  chest: Point;
  neckBase: Point;
  headCenter: Point;
  headAngle: number;
  hipL: Point;
  hipR: Point;
  kneeL: Point;
  kneeR: Point;
  ankleL: Point;
  ankleR: Point;
  footL: Point;
  footR: Point;
  shoulderL: Point;
  shoulderR: Point;
  elbowL: Point;
  elbowR: Point;
  wristL: Point;
  wristR: Point;
  torso: [Point, Point, Point, Point];
  /** Screen-space angle (degrees, y-up) of the pelvis→chest axis. */
  torsoAngle: number;
  view: View;
};

/* -------------------------------------------------------------------------- */
/* Forward kinematics                                                         */
/* -------------------------------------------------------------------------- */

const DEG = Math.PI / 180;

/** Polar step in y-up local space, converted to SVG space on emission. */
function step(from: Point, length: number, angleDeg: number): Point {
  'worklet';
  const r = angleDeg * DEG;
  return { x: from.x + length * Math.cos(r), y: from.y + length * Math.sin(r) };
}

/** Converts a y-up local point into SVG space after the root rotation. */
function place(p: Point, root: Root): Point {
  'worklet';
  const r = root[2] * DEG;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  return {
    x: root[0] + (p.x * cos - p.y * sin),
    y: root[1] - (p.x * sin + p.y * cos),
  };
}

/**
 * Vertical pan applied to a composition so no limb is clipped.
 *
 * Poses are authored in absolute coordinates and a lying figure with long arms
 * can reach past the bottom of the canvas. Rather than re-tuning every anchor
 * when a pose is edited, the whole scene — figure, overlays and ground line —
 * shifts up by the overflow, like a camera pan.
 */
export function fitOffsetY(
  bounds: { minY: number; maxY: number },
  margin = 4,
  maxShift = 64,
): number {
  'worklet';
  const overflow = bounds.maxY + margin - VIEW_BOX.height;
  if (overflow > 0) return -Math.min(overflow, maxShift);
  const headroom = margin - bounds.minY;
  if (headroom > 0) return Math.min(headroom, maxShift);
  return 0;
}

/** Union of several keyframe bounds, so a pan never clips mid-loop. */
export function unionBounds(
  bounds: readonly { minX: number; minY: number; maxX: number; maxY: number }[],
): { minX: number; minY: number; maxX: number; maxY: number } {
  'worklet';
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const box of bounds) {
    if (box.minX < minX) minX = box.minX;
    if (box.minY < minY) minY = box.minY;
    if (box.maxX > maxX) maxX = box.maxX;
    if (box.maxY > maxY) maxY = box.maxY;
  }
  return { minX, minY, maxX, maxY };
}

/**
 * Resolves the rig into SVG points.
 *
 * The chain is computed in a y-up local frame (origin at the pelvis, torso
 * pointing "up"), then rotated by the root rotation and placed. That keeps the
 * authoring angles independent of whether the figure is standing or lying down.
 */
export function resolveFigure(root: Root, joints: JointAngles, view: View): ResolvedFigure {
  'worklet';
  // Flexion tips a body segment toward the figure's front, which in this y-up
  // local frame is a decrease in angle (front = local +x).
  const body = (value: number) => -value;
  // Limbs mirror in front view so positive is "away from the midline" both sides.
  const limb = (value: number, side: 'L' | 'R') =>
    view === 'front' && side === 'L' ? -value : value;

  const pelvis: Point = { x: 0, y: 0 };
  const pelvisAngle = 90 + body(joints.pelvisTilt);

  const chest = step(pelvis, FIGURE.spineLower, pelvisAngle + body(joints.spineLower));
  const chestAngle = pelvisAngle + body(joints.spineLower);
  const neckBase = step(chest, FIGURE.spineUpper, chestAngle + body(joints.spineUpper));
  const neckAngle = chestAngle + body(joints.spineUpper);
  const headAngleLocal = neckAngle + body(joints.neck);
  const headCenterLocal = step(neckBase, FIGURE.neckLength + FIGURE.headRadius, headAngleLocal);
  const headTiltLocal = headAngleLocal + body(joints.head);

  /**
   * Foreshortening for side-on figures.
   *
   * A lateral offset (shoulder to shoulder, hip to hip) projects to almost
   * nothing when the body is horizontal and seen from the side: a lying or
   * all-fours figure must not have its limbs fanned apart vertically. A small
   * floor keeps the near and far limb separable as a depth cue.
   */
  const lateral = (segmentAngle: number) => {
    'worklet';
    if (view !== 'side') return 1;
    return Math.max(0.22, Math.abs(Math.sin(segmentAngle * DEG)));
  };

  const shoulderAngleL = -90 + limb(joints.shoulderL, 'L');
  const shoulderAngleR = -90 + limb(joints.shoulderR, 'R');
  const shoulderSpread = FIGURE.shoulderHalfWidth * lateral(chestAngle);
  const shoulderL = step(chest, shoulderSpread, chestAngle + 90);
  const shoulderR = step(chest, shoulderSpread, chestAngle - 90);
  const elbowL = step(shoulderL, FIGURE.upperArm, shoulderAngleL);
  const elbowR = step(shoulderR, FIGURE.upperArm, shoulderAngleR);
  const wristL = step(
    elbowL,
    FIGURE.foreArm,
    shoulderAngleL + limb(joints.elbowL, 'L') + limb(joints.wristL, 'L') * 0.4,
  );
  const wristR = step(
    elbowR,
    FIGURE.foreArm,
    shoulderAngleR + limb(joints.elbowR, 'R') + limb(joints.wristR, 'R') * 0.4,
  );

  const hipAngleL = -90 + limb(joints.hipL, 'L');
  const hipAngleR = -90 + limb(joints.hipR, 'R');
  const hipSpread = FIGURE.hipHalfWidth * lateral(pelvisAngle);
  const hipL = step(pelvis, hipSpread, pelvisAngle + 90);
  const hipR = step(pelvis, hipSpread, pelvisAngle - 90);
  const kneeL = step(hipL, FIGURE.thigh, hipAngleL);
  const kneeR = step(hipR, FIGURE.thigh, hipAngleR);
  // Flexion folds the shin back behind the knee, whichever side or view.
  const shinAngleL = hipAngleL - joints.kneeL;
  const shinAngleR = hipAngleR - joints.kneeR;
  const ankleL = step(kneeL, FIGURE.shin, shinAngleL);
  const ankleR = step(kneeR, FIGURE.shin, shinAngleR);

  // Foot: perpendicular to the shin, toes forward (side view) or outward
  // (front view). Plantarflexion rotates the toes away from the shin.
  const footAngleL =
    view === 'side'
      ? shinAngleL + 90 - joints.ankleL * 0.7
      : shinAngleL - 90 + joints.ankleL * 0.7;
  const footAngleR =
    view === 'side'
      ? shinAngleR + 90 - joints.ankleR * 0.7
      : shinAngleR + 90 - joints.ankleR * 0.7;
  const footL = step(ankleL, FIGURE.foot, footAngleL);
  const footR = step(ankleR, FIGURE.foot, footAngleR);

  // Torso outline: a tapered quad from pelvis to chest.
  const leftShoulderEdge = step(chest, FIGURE.chestHalfWidth, chestAngle + 90);
  const rightShoulderEdge = step(chest, FIGURE.chestHalfWidth, chestAngle - 90);
  const leftHipEdge = step(pelvis, FIGURE.pelvisHalfWidth, pelvisAngle + 90);
  const rightHipEdge = step(pelvis, FIGURE.pelvisHalfWidth, pelvisAngle - 90);

  return {
    pelvis: place(pelvis, root),
    chest: place(chest, root),
    neckBase: place(neckBase, root),
    headCenter: place(headCenterLocal, root),
    // Screen-space face direction (degrees, counter-clockwise from +x). In the
    // front view the face looks at the viewer, so no direction mark is drawn.
    headAngle: view === 'side' ? headTiltLocal - 90 + root[2] : -90,
    hipL: place(hipL, root),
    hipR: place(hipR, root),
    kneeL: place(kneeL, root),
    kneeR: place(kneeR, root),
    ankleL: place(ankleL, root),
    ankleR: place(ankleR, root),
    footL: place(footL, root),
    footR: place(footR, root),
    shoulderL: place(shoulderL, root),
    shoulderR: place(shoulderR, root),
    elbowL: place(elbowL, root),
    elbowR: place(elbowR, root),
    wristL: place(wristL, root),
    wristR: place(wristR, root),
    torso: [
      place(leftHipEdge, root),
      place(leftShoulderEdge, root),
      place(rightShoulderEdge, root),
      place(rightHipEdge, root),
    ],
    torsoAngle: pelvisAngle + root[2],
    view,
  };
}

/* -------------------------------------------------------------------------- */
/* Path emission                                                              */
/* -------------------------------------------------------------------------- */

/**
 * One decimal is enough for a 240-unit canvas and keeps the emitted path short.
 *
 * The `'worklet'` directive is load-bearing: `line` and `figurePaths` are
 * worklets and capture this function in their closure, so a plain function here
 * would be called on the UI runtime and crash the app the moment a real
 * illustration animated. `tests/unit/worklets.test.ts` fails if it goes away.
 */
const round = (value: number) => {
  'worklet';
  return Math.round(value * 10) / 10;
};

/** Unit vector from `to` back toward `from`, or zero when they coincide. */
function normalize(from: Point, to: Point): Point {
  'worklet';
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length < 0.0001) return { x: 0, y: 0 };
  return { x: dx / length, y: dy / length };
}

function line(points: Point[]): string {
  'worklet';
  let d = '';
  for (let i = 0; i < points.length; i += 1) {
    const point = points[i];
    if (!point) continue;
    d += `${i === 0 ? 'M' : 'L'}${round(point.x)} ${round(point.y)} `;
  }
  return d.trim();
}

export type FigurePaths = {
  torso: string;
  spine: string;
  armL: string;
  armR: string;
  legL: string;
  legR: string;
  footL: string;
  footR: string;
  head: { cx: number; cy: number; r: number; angle: number };
  /** Shorts/leggings hem: a band over the lower torso and the thigh tops. */
  shorts: string;
  /** Hair mass, offset to the back/top of the head. */
  hair: { cx: number; cy: number; r: number };
  /** Hand centres, so the renderer draws a small rounded hand at each wrist. */
  hands: { L: Point; R: Point };
  /** Short-sleeve cuffs, drawn at the elbows over the upper arm. */
  sleeves: { L: Point; R: Point };
  shoulders: { L: Point; R: Point };
  /** Ankle→toe segments for the shoes. */
  shoes: { L: [Point, Point]; R: [Point, Point] };
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
};

const lerp = (a: Point, b: Point, t: number): Point => {
  'worklet';
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
};

/** A small circle path, used for the hair mass. */
const circlePath = (cx: number, cy: number, r: number): string => {
  'worklet';
  return `M${round(cx - r)} ${round(cy)} A${round(r)} ${round(r)} 0 1 1 ${round(cx + r)} ${round(
    cy,
  )} A${round(r)} ${round(r)} 0 1 1 ${round(cx - r)} ${round(cy)} Z`;
};

export function figurePaths(figure: ResolvedFigure): FigurePaths {
  'worklet';
  const torso = `${line([figure.torso[0], figure.torso[1]])} L${round(figure.torso[2].x)} ${round(
    figure.torso[2].y,
  )} L${round(figure.torso[3].x)} ${round(figure.torso[3].y)} Z`;

  const all: Point[] = [
    figure.headCenter,
    figure.neckBase,
    figure.wristL,
    figure.wristR,
    figure.elbowL,
    figure.elbowR,
    figure.footL,
    figure.footR,
    figure.kneeL,
    figure.kneeR,
    figure.pelvis,
  ];

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const point of all) {
    if (point.x < minX) minX = point.x;
    if (point.y < minY) minY = point.y;
    if (point.x > maxX) maxX = point.x;
    if (point.y > maxY) maxY = point.y;
  }

  const view = figure.view;
  // Clothing and features, derived from the resolved points so they can never
  // drift from the pose they dress.
  const shortsTopL = lerp(figure.torso[0], figure.torso[1], 0.3);
  const shortsTopR = lerp(figure.torso[3], figure.torso[2], 0.3);
  const shorts = `${line([shortsTopL, shortsTopR])} L${round(figure.torso[3].x)} ${round(
    figure.torso[3].y,
  )} L${round(figure.torso[0].x)} ${round(figure.torso[0].y)} Z`;

  const faceAngle = view === 'side' ? figure.headAngle : -90;
  const faceDx = Math.cos((faceAngle * Math.PI) / 180);
  const faceDy = -Math.sin((faceAngle * Math.PI) / 180);
  const hairR = figure.headCenter.x * 0 + FIGURE.headRadius * 1.06;
  const hairCx =
    view === 'front'
      ? figure.headCenter.x
      : figure.headCenter.x - faceDx * FIGURE.headRadius * 0.22;
  const hairCy =
    view === 'front'
      ? figure.headCenter.y - FIGURE.headRadius * 0.16
      : figure.headCenter.y - faceDy * FIGURE.headRadius * 0.22;

  const handDirL = normalize(figure.wristL, figure.elbowL);
  const handDirR = normalize(figure.wristR, figure.elbowR);
  const handL = {
    x: figure.wristL.x + handDirL.x * FIGURE.handLength * 0.8,
    y: figure.wristL.y + handDirL.y * FIGURE.handLength * 0.8,
  };
  const handR = {
    x: figure.wristR.x + handDirR.x * FIGURE.handLength * 0.8,
    y: figure.wristR.y + handDirR.y * FIGURE.handLength * 0.8,
  };

  return {
    torso,
    spine: line([figure.pelvis, figure.chest, figure.neckBase]),
    armL: line([figure.shoulderL, figure.elbowL, figure.wristL]),
    armR: line([figure.shoulderR, figure.elbowR, figure.wristR]),
    legL: line([figure.hipL, figure.kneeL, figure.ankleL]),
    legR: line([figure.hipR, figure.kneeR, figure.ankleR]),
    footL: line([figure.ankleL, figure.footL]),
    footR: line([figure.ankleR, figure.footR]),
    head: {
      cx: figure.headCenter.x,
      cy: figure.headCenter.y,
      r: FIGURE.headRadius,
      angle: figure.headAngle,
    },
    shorts,
    hair: { cx: hairCx, cy: hairCy, r: hairR },
    hands: { L: handL, R: handR },
    sleeves: { L: figure.elbowL, R: figure.elbowR },
    shoulders: { L: figure.shoulderL, R: figure.shoulderR },
    shoes: {
      L: [figure.ankleL, figure.footL],
      R: [figure.ankleR, figure.footR],
    },
    bounds: { minX, minY, maxX, maxY },
  };
}

/* -------------------------------------------------------------------------- */
/* Pose sampling                                                              */
/* -------------------------------------------------------------------------- */

export type Pose = { root: Root; joints: JointAngles };

export function jointsFromKeyframe(keyframe: Keyframe): JointAngles {
  'worklet';
  const joints: JointAngles = { ...BASE_JOINTS };
  for (const name of Object.keys(keyframe.j) as JointName[]) {
    const value = keyframe.j[name];
    if (typeof value === 'number') joints[name] = value;
  }
  return joints;
}

export type KeyframePose = { at: number; root: Root; joints: JointAngles };

export function toPoses(keyframes: readonly Keyframe[]): KeyframePose[] {
  return keyframes.map((keyframe) => ({
    at: keyframe.at,
    root: keyframe.root,
    joints: jointsFromKeyframe(keyframe),
  }));
}

function easeInOut(t: number): number {
  'worklet';
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

/**
 * Samples a pose at loop position `t` (0..1).
 *
 * Uses a symmetric in-out ease between adjacent keyframes so a movement never
 * reads as ballistic, and so the loop boundary is smooth for ping-pong loops.
 */
export function samplePose(
  poses: readonly KeyframePose[],
  t: number,
  pingPong: boolean,
): Pose {
  'worklet';
  if (poses.length === 0) {
    return { root: [FIGURE.standingRootX, FIGURE.standingRootY, 0], joints: { ...BASE_JOINTS } };
  }
  const first = poses[0] as KeyframePose;
  if (poses.length === 1) {
    return { root: first.root, joints: first.joints };
  }

  const position = Math.min(1, Math.max(0, t));
  const cursor = pingPong
    ? position <= 0.5
      ? position * 2
      : (1 - position) * 2
    : position;

  let index = 0;
  for (let i = 0; i < poses.length - 1; i += 1) {
    const current = poses[i] as KeyframePose;
    const next = poses[i + 1] as KeyframePose;
    if (cursor >= current.at && cursor <= next.at) {
      index = i;
      break;
    }
    index = i;
  }

  const from = poses[index] as KeyframePose;
  const to = (poses[index + 1] ?? from) as KeyframePose;
  const span = to.at - from.at;
  const local = span <= 0 ? 0 : (cursor - from.at) / span;
  const eased = easeInOut(Math.min(1, Math.max(0, local)));

  const joints: JointAngles = { ...BASE_JOINTS };
  for (const name of Object.keys(BASE_JOINTS) as JointName[]) {
    const a = from.joints[name];
    const b = to.joints[name];
    joints[name] = a + (b - a) * eased;
  }

  const root: Root = [
    from.root[0] + (to.root[0] - from.root[0]) * eased,
    from.root[1] + (to.root[1] - from.root[1]) * eased,
    from.root[2] + (to.root[2] - from.root[2]) * eased,
  ];

  return { root, joints };
}
