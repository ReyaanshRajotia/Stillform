/**
 * Illustration acceptance checks.
 *
 * The spec says every exercise must be recognisable from its static frame, that
 * no pose may imply range beyond the written guidance, and that a motion loop
 * must have no visible jump at its boundary. These are the machine-checkable
 * parts of that.
 */
import { allExercises, allIllustrations } from '@/content/catalog';
import { BASE_JOINTS, VIEW_BOX, resolveFigure } from '@/components/movement/rig';
import type { JointName } from '@/domain/content';
import { figurePaths, fitOffsetY, samplePose, toPoses, unionBounds } from '@/components/movement/rig';

function poseSignature(spec: (typeof allIllustrations)[number]): string {
  const poses = toPoses(spec.keyframes);
  const last = poses[poses.length - 1];
  if (!last) return '';
  const joints = (Object.keys(BASE_JOINTS) as JointName[])
    .map((name) => `${name}:${Math.round(last.joints[name])}`)
    .join(',');
  return `${last.root.map((value) => Math.round(value)).join('/')}|${joints}`;
}

describe('illustration geometry', () => {
  it('renders one spec per published exercise', () => {
    const illustrationIds = new Set(allIllustrations.map((spec) => spec.id));
    for (const exercise of allExercises) {
      expect(illustrationIds.has(exercise.illustrationId)).toBe(true);
    }
  });

  it('keeps every keyframe of every pose inside the canvas', () => {
    for (const spec of allIllustrations) {
      const panY = fitOffsetY(
        unionBounds(
          toPoses(spec.keyframes).map(
            (pose) => figurePaths(resolveFigure(pose.root, pose.joints, spec.view)).bounds,
          ),
        ),
      );
      for (const pose of toPoses(spec.keyframes)) {
        const bounds = figurePaths(resolveFigure(pose.root, pose.joints, spec.view)).bounds;
        expect({
          spec: spec.id,
          minX: bounds.minX >= -1,
          minY: bounds.minY + panY >= -1,
          maxX: bounds.maxX <= VIEW_BOX.width + 1,
          maxY: bounds.maxY + panY <= VIEW_BOX.height + 1,
        }).toEqual({ spec: spec.id, minX: true, minY: true, maxX: true, maxY: true });
      }
    }
  });

  it('gives every exercise a visually distinct final pose', () => {
    const signatures = allIllustrations.map((spec) => ({ id: spec.id, key: poseSignature(spec) }));
    const seen = new Map<string, string>();
    for (const entry of signatures) {
      const clash = seen.get(entry.key);
      expect(`${entry.id} vs ${clash ?? 'nothing'}`).toBe(`${entry.id} vs nothing`);
      seen.set(entry.key, entry.id);
    }
  });

  it('never places a sampled frame outside the authored range', () => {
    // Interpolation must stay *between* keyframes: a movement may never travel
    // further than the position the written guidance describes.
    for (const spec of allIllustrations) {
      const poses = toPoses(spec.keyframes);
      if (poses.length < 2) continue;
      const names = Object.keys(BASE_JOINTS) as JointName[];
      for (let step = 0; step <= 10; step += 1) {
        const sample = samplePose(poses, step / 10, spec.loop === 'ping-pong');
        for (const name of names) {
          const values = poses.map((pose) => pose.joints[name]);
          const low = Math.min(...values);
          const high = Math.max(...values);
          expect(sample.joints[name]).toBeGreaterThanOrEqual(low - 0.001);
          expect(sample.joints[name]).toBeLessThanOrEqual(high + 0.001);
        }
      }
    }
  });
});

describe('motion loops', () => {
  it('returns a one-way loop to its own starting pose', () => {
    for (const spec of allIllustrations.filter((candidate) => candidate.loop === 'one-way')) {
      const first = spec.keyframes[0];
      const last = spec.keyframes[spec.keyframes.length - 1];
      expect(first).toBeDefined();
      expect(last).toBeDefined();
      for (const [name, value] of Object.entries(last?.j ?? {})) {
        const startValue = (first?.j ?? {})[name as JointName];
        if (startValue === undefined) continue;
        // Equal once drawn: a full turn apart is the same pose.
        const delta = Math.abs((value as number) - startValue) % 360;
        expect(Math.min(delta, 360 - delta)).toBeLessThan(0.001);
      }
    }
  });

  it('actually moves on every dynamic exercise', () => {
    for (const spec of allIllustrations.filter((candidate) => candidate.loop === 'ping-pong')) {
      const poses = toPoses(spec.keyframes);
      expect(poses.length).toBeGreaterThanOrEqual(2);
      const names = Object.keys(BASE_JOINTS) as JointName[];
      const travelled = names.some((name) => {
        const values = poses.map((pose) => pose.joints[name]);
        return Math.max(...values) - Math.min(...values) > 4;
      });
      expect({ spec: spec.id, travelled }).toEqual({ spec: spec.id, travelled: true });
    }
  });

  it('holds still on every static exercise', () => {
    for (const spec of allIllustrations.filter((candidate) => candidate.loop === 'hold-breath')) {
      expect(spec.keyframes).toHaveLength(1);
    }
  });
});
