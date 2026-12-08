/**
 * Pose inspector.
 *
 * Prints, for one illustration spec, where every floor-contact group sits
 * relative to the floor line. Used while authoring to fix a floating knee
 * rather than guessing at joint angles.
 *
 *   npm run art:inspect -- frog-stretch
 */
import { figurePaths, resolveFigure, toPoses, VIEW_BOX } from '@/components/movement/rig';
import { contactGroups, placeScene } from '@/components/movement/scene';
import { allExercises, allIllustrations } from '@/content/catalog';

const query = process.argv[2];
if (!query) {
  console.error('usage: npm run art:inspect -- <exercise-id | ill.id>');
  process.exit(1);
}

const specs = allIllustrations.filter(
  (spec) => spec.id === query || spec.id === `ill.${query}` || spec.id.includes(query),
);
if (specs.length === 0) {
  console.error(`no spec matched "${query}"`);
  process.exit(1);
}

for (const spec of specs) {
  const exercise = allExercises.find((candidate) => candidate.illustrationId === spec.id);
  const position = exercise?.position ?? 'floor';
  const poses = toPoses(spec.keyframes);
  const figures = poses.map((pose) => resolveFigure(pose.root, pose.joints, spec.view));
  const plane = spec.plane ?? 'ground';
  const { offsetY } = placeScene({ figures, position, plane });

  console.log(`\n${spec.id}  [${spec.view}/${plane}] position=${position} offsetY=${offsetY.toFixed(1)}`);
  poses.forEach((pose, index) => {
    const figure = figures[index];
    if (!figure) return;
    const box = figurePaths(figure).bounds;
    console.log(
      `  kf@${pose.at}  root=[${pose.root.map((n) => Math.round(n)).join(', ')}]  ` +
        `x ${box.minX.toFixed(0)}…${box.maxX.toFixed(0)}  y ${(box.minY + offsetY).toFixed(0)}…${(
          box.maxY + offsetY
        ).toFixed(0)}  torso=${figure.torsoAngle.toFixed(0)}°`,
    );
    for (const group of contactGroups(figure, position)) {
      const ys = group.points.map((point) => point.y + offsetY);
      const nearest = Math.min(...ys.map((y) => Math.abs(y - VIEW_BOX.ground)));
      console.log(
        `    ${group.id.padEnd(14)} nearest ${nearest.toFixed(0).padStart(4)}  ` +
          `ys ${ys.map((y) => y.toFixed(0)).join(', ')}`,
      );
    }
    const at = (point: { x: number; y: number }) =>
      `${(point.y + offsetY).toFixed(0)}`;
    console.log(
      `    hips ${at(figure.hipL)}/${at(figure.hipR)}  knees ${at(figure.kneeL)}/${at(figure.kneeR)}  ` +
        `ankles ${at(figure.ankleL)}/${at(figure.ankleR)}  feet ${at(figure.footL)}/${at(figure.footR)}  ` +
        `wrists ${at(figure.wristL)}/${at(figure.wristR)}  head ${at(figure.headCenter)}`,
    );
  });
}

console.log(`\ncanvas ${VIEW_BOX.width}×${VIEW_BOX.height}, floor line y=${VIEW_BOX.ground}`);
