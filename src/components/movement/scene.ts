/**
 * Scene placement.
 *
 * Root positions in a pose spec describe the *shape* of a movement; they are not
 * responsible for where the figure ends up on the canvas. This module decides
 * that:
 *
 *  - `ground` scenes are anchored so the points the position rests on sit on the
 *    floor line. A kneeling movement can therefore never be drawn floating.
 *  - `plan` scenes are views from above — a supine twist, a supported butterfly.
 *    A floor line is meaningless there, so they are centred in the canvas
 *    instead and drawn without one.
 *
 * Both the app and the test suite use this one function, so what ships and what
 * is verified cannot drift apart.
 */
import type { Position } from '@/domain/content';

import { figurePaths, unionBounds, VIEW_BOX, type Point, type ResolvedFigure } from './rig';

export type ScenePlane = 'ground' | 'plan';

const MARGIN = 4;

/**
 * A set of points where at least one member must rest on the floor.
 *
 * Grouping matters because positions are rarely symmetric: a standing quad
 * stretch has one planted foot and one heel drawn up to the glute, and a
 * kneeling lunge has a front foot and a back shin. Requiring *a* member of each
 * group to touch the floor catches a floating figure without demanding a
 * symmetry the movement does not have.
 */
export type ContactGroup = {
  id: string;
  points: Point[];
};

export function contactGroups(figure: ResolvedFigure, position: Position): ContactGroup[] {
  const { pelvis, chest, neckBase, headCenter } = figure;
  switch (position) {
    case 'standing':
      return [{ id: 'feet', points: [figure.ankleL, figure.ankleR] }];
    case 'kneeling':
      return [
        { id: 'knees', points: [figure.kneeL, figure.kneeR] },
        { id: 'lower-leg', points: [figure.ankleL, figure.ankleR, figure.footL, figure.footR] },
      ];
    case 'quadruped':
      return [
        { id: 'knees', points: [figure.kneeL, figure.kneeR] },
        { id: 'hands', points: [figure.wristL, figure.wristR] },
      ];
    case 'seated':
      // Sitting bones on the floor, or the feet when sitting on a chair.
      return [
        {
          id: 'seat-or-feet',
          points: [pelvis, figure.ankleL, figure.ankleR, figure.footL, figure.footR],
        },
      ];
    case 'supine':
    case 'prone':
      // The back line rests, however the limbs are arranged.
      return [{ id: 'body-line', points: [pelvis, chest, neckBase, headCenter] }];
    case 'inverted':
      return [
        { id: 'support', points: [pelvis, chest, neckBase, figure.shoulderL, figure.shoulderR] },
      ];
    case 'floor':
    default:
      // Ground-based work: whatever part of the legs is lowest rests.
      return [
        {
          id: 'ground',
          points: [
            figure.kneeL,
            figure.kneeR,
            figure.ankleL,
            figure.ankleR,
            figure.footL,
            figure.footR,
            pelvis,
          ],
        },
      ];
  }
}

/** Every point that participates in floor contact. */
export function contactPoints(figure: ResolvedFigure, position: Position): Point[] {
  return contactGroups(figure, position).flatMap((group) => group.points);
}

/** Shifts a resolved figure vertically, for offsetting a whole composition. */
export function shiftFigure(figure: ResolvedFigure, dy: number): ResolvedFigure {
  const move = (point: Point): Point => ({ x: point.x, y: point.y + dy });
  return {
    ...figure,
    pelvis: move(figure.pelvis),
    chest: move(figure.chest),
    neckBase: move(figure.neckBase),
    headCenter: move(figure.headCenter),
    hipL: move(figure.hipL),
    hipR: move(figure.hipR),
    kneeL: move(figure.kneeL),
    kneeR: move(figure.kneeR),
    ankleL: move(figure.ankleL),
    ankleR: move(figure.ankleR),
    footL: move(figure.footL),
    footR: move(figure.footR),
    shoulderL: move(figure.shoulderL),
    shoulderR: move(figure.shoulderR),
    elbowL: move(figure.elbowL),
    elbowR: move(figure.elbowR),
    wristL: move(figure.wristL),
    wristR: move(figure.wristR),
    torso: figure.torso.map(move) as [Point, Point, Point, Point],
  };
}

export type ScenePlacement = {
  /** Vertical offset applied to the whole composition. */
  offsetY: number;
  /** True when the composition sits on the floor line rather than centred. */
  onFloor: boolean;
  /** Union of every keyframe's bounds, before the offset. */
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
};

export type SceneInput = {
  figures: readonly ResolvedFigure[];
  position: Position;
  plane: ScenePlane;
};

export function placeScene({ figures, position, plane }: SceneInput): ScenePlacement {
  if (figures.length === 0) {
    return { offsetY: 0, onFloor: plane === 'ground', bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 } };
  }

  const bounds = unionBounds(figures.map((figure) => figurePaths(figure).bounds));
  const contactYs = figures.flatMap((figure) =>
    contactPoints(figure, position).map((point) => point.y),
  );

  if (plane === 'plan') {
    const centre = (bounds.minY + bounds.maxY) / 2;
    const offset = VIEW_BOX.height / 2 - centre;
    return { offsetY: clampOffset(offset, bounds), onFloor: false, bounds };
  }

  const target = contactYs.length > 0 ? Math.max(...contactYs) : bounds.maxY;
  return {
    offsetY: clampOffset(VIEW_BOX.ground - target, bounds),
    onFloor: true,
    bounds,
  };
}

/** Keeps a composition inside the canvas even when the anchor says otherwise. */
function clampOffset(offset: number, bounds: { minY: number; maxY: number }): number {
  let next = offset;
  if (bounds.maxY + next > VIEW_BOX.height - MARGIN) {
    next = VIEW_BOX.height - MARGIN - bounds.maxY;
  }
  if (bounds.minY + next < MARGIN) {
    next = MARGIN - bounds.minY;
  }
  return next;
}

/** True when the composition ended up anchored to the floor line. */
export function isAnchored(placement: ScenePlacement): boolean {
  return placement.onFloor;
}
