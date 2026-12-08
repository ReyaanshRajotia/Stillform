/**
 * Renders every illustration spec to a browser-viewable contact sheet.
 *
 *   npm run art:preview
 *
 * Writes `art-preview/index.html` plus one SVG per exercise (all of its
 * keyframes side by side). This is the review surface for the artwork: because
 * poses are data, tuning a movement is editing numbers, not redrawing a figure.
 *
 * It renders through the *same* `placeScene` the app uses, so what is reviewed
 * here is what ships — a pose cannot be anchored one way in the gallery and
 * another way on the device.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  VIEW_BOX,
  figurePaths,
  resolveFigure,
  toPoses,
  unionBounds,
  type ResolvedFigure,
} from '../src/components/movement/rig';
import { placeScene } from '../src/components/movement/scene';
import { allExercises, illustrationById } from '../src/content/catalog';
import { illustrations } from '../src/content/illustrations';
import { colors, paper, semantic, spruce } from '../src/theme/tokens';

const OUT_DIR = join(process.cwd(), 'art-preview');

type Spec = (typeof illustrations)[number];

function figureMarkup(spec: Spec, figure: ResolvedFigure, offsetY: number, ground: boolean) {
  const paths = figurePaths(figure);
  // Mirrors PoseCanvas exactly, so the sheet a reviewer opens is the artwork
  // that ships rather than a near-miss rendition of it.
  const art = semantic.art;
  const strokeColor = colors.sageDeep;
  const skin = art.skin;
  const skinFar = art.skinShade;
  const top = art.top;
  const topFar = art.topShade;
  const shorts = art.shorts;
  const shoe = art.shoe;
  const shoeFar = art.shoeShade;
  const hairColor = art.hair;
  const head = paths.head;
  const angle = (head.angle * Math.PI) / 180;

  return `<g transform="translate(0, ${offsetY.toFixed(1)})">
  ${
    ground
      ? `<line x1="16" y1="${VIEW_BOX.ground + 2}" x2="${VIEW_BOX.width - 16}" y2="${
          VIEW_BOX.ground + 2
        }" stroke="${paper[8]}" stroke-width="1"/>`
      : ''
  }
  <path d="${paths.legR}" fill="none" stroke="${skinFar}" stroke-width="6" stroke-linecap="round"/>
  <path d="${paths.footR}" fill="none" stroke="${shoeFar}" stroke-width="7" stroke-linecap="round"/>
  <path d="${paths.armR}" fill="none" stroke="${skinFar}" stroke-width="6" stroke-linecap="round"/>
  <circle cx="${paths.hands.R.x.toFixed(1)}" cy="${paths.hands.R.y.toFixed(1)}" r="3.5" fill="${skinFar}"/>
  <circle cx="${paths.shoulders.R.x.toFixed(1)}" cy="${paths.shoulders.R.y.toFixed(1)}" r="7" fill="${topFar}"/>
  <line x1="${head.cx.toFixed(1)}" y1="${(head.cy + head.r + 6).toFixed(1)}" x2="${head.cx.toFixed(1)}" y2="${(head.cy + head.r * 0.4).toFixed(1)}" stroke="${skin}" stroke-width="6" stroke-linecap="round"/>
  <path d="${paths.torso}" fill="${top}" stroke="${strokeColor}" stroke-width="3" stroke-linejoin="round"/>
  <path d="${paths.shorts}" fill="${shorts}" stroke="${strokeColor}" stroke-width="3" stroke-linejoin="round"/>
  <path d="${paths.legL}" fill="none" stroke="${skin}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="${paths.footL}" fill="none" stroke="${shoe}" stroke-width="7" stroke-linecap="round"/>
  <path d="${paths.armL}" fill="none" stroke="${skin}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="${paths.hands.L.x.toFixed(1)}" cy="${paths.hands.L.y.toFixed(1)}" r="3.5" fill="${skin}"/>
  <circle cx="${paths.shoulders.L.x.toFixed(1)}" cy="${paths.shoulders.L.y.toFixed(1)}" r="7" fill="${top}" stroke="${strokeColor}" stroke-width="3"/>
  <circle cx="${paths.hair.cx.toFixed(1)}" cy="${paths.hair.cy.toFixed(1)}" r="${paths.hair.r.toFixed(1)}" fill="${hairColor}"/>
  <circle cx="${head.cx}" cy="${head.cy}" r="${head.r}" fill="${skin}" stroke="${strokeColor}" stroke-width="3"/>
  ${
    spec.view === 'side'
      ? `<line x1="${head.cx + Math.cos(angle) * 6}" y1="${head.cy - Math.sin(angle) * 6}" x2="${
          head.cx + Math.cos(angle) * 13
        }" y2="${head.cy - Math.sin(angle) * 13}" stroke="${strokeColor}" stroke-width="3" stroke-linecap="round"/>`
      : ''
  }
</g>`;
}

function overlayMarkup(spec: Spec) {
  return spec.keyframes
    .map((keyframe) => keyframe.overlay?.arc)
    .filter((arc): arc is [number, number, number, number] => Boolean(arc))
    .map(
      ([x1, y1, x2, y2]) =>
        `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${colors.warmClay}" stroke-width="2" stroke-dasharray="2 6" stroke-linecap="round"/>`,
    )
    .join('');
}

function framesSvg(spec: Spec, poses: ReturnType<typeof toPoses>, offsetY: number): string[] {
  const ground = (spec.plane ?? 'ground') === 'ground';
  const overlay = overlayMarkup(spec);
  return poses.map((pose) => {
    const figure = resolveFigure(pose.root, pose.joints, spec.view);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW_BOX.width} ${VIEW_BOX.height}" preserveAspectRatio="xMidYMid meet">
  <rect x="1" y="1" width="${VIEW_BOX.width - 2}" height="${
    VIEW_BOX.height - 2
  }" rx="16" fill="${colors.surfaceSunken}"/>
  <rect x="1" y="1" width="${VIEW_BOX.width - 2}" height="${
    VIEW_BOX.height - 2
  }" fill="none" stroke="${paper[8]}" stroke-width="1" stroke-dasharray="4 4"/>
  ${overlay}
  ${figureMarkup(spec, figure, offsetY, ground)}
</svg>`;
  });
}

function main(): void {
  mkdirSync(OUT_DIR, { recursive: true });

  const cards: string[] = [];
  const outside: string[] = [];

  for (const spec of illustrations) {
    const exercise = allExercises.find((candidate) => candidate.illustrationId === spec.id);
    const position = exercise?.position ?? 'floor';
    const poses = toPoses(spec.keyframes);
    const figures = poses.map((pose) => resolveFigure(pose.root, pose.joints, spec.view));
    const plane = spec.plane ?? 'ground';
    const { offsetY } = placeScene({ figures, position, plane });

    const frames = framesSvg(spec, poses, offsetY);
    writeFileSync(
      join(OUT_DIR, `${spec.id.replace('ill.', '')}.svg`),
      frames.length === 1
        ? frames[0]!
        : frames.join('\n').replace(/\n(?=<svg)/g, '\n'), // one file per exercise
      'utf8',
    );

    /* The same canvas check the test suite runs, on the same placement. */
    const fitted = unionBounds(
      figures.map((figure) => {
        const box = figurePaths(figure).bounds;
        return { ...box, minY: box.minY + offsetY, maxY: box.maxY + offsetY };
      }),
    );
    if (
      fitted.minX < -4 ||
      fitted.minY < -4 ||
      fitted.maxX > VIEW_BOX.width + 4 ||
      fitted.maxY > VIEW_BOX.height + 4
    ) {
      outside.push(
        `${spec.id} [${spec.view}/${plane}] fitted=[${fitted.minX.toFixed(0)},${fitted.minY.toFixed(
          0,
        )},${fitted.maxX.toFixed(0)},${fitted.maxY.toFixed(0)}]`,
      );
    }

    cards.push(`<figure>
  <div class="frames">${frames.join('')}</div>
  <figcaption>
    <strong>${exercise?.title ?? spec.id}</strong>
    <span class="meta">${spec.id} · ${spec.view} view · ${plane} plane · ${spec.loop} · ${
      spec.keyframes.length
    } keyframe${spec.keyframes.length === 1 ? '' : 's'} · ${position}</span>
    <span class="note">${spec.pose}</span>
    <span class="note alt">${spec.altText}</span>
  </figcaption>
</figure>`);
  }

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<title>Stillform art review — ${illustrations.length} poses</title>
<style>
  :root { color-scheme: light; }
  body { margin: 0; padding: 32px; background: ${paper[3]}; color: ${colors.ink};
         font-family: -apple-system, "DM Sans", system-ui, sans-serif; }
  h1 { font-family: Georgia, "Instrument Serif", serif; font-weight: 400; font-size: 34px; margin: 0 0 4px; }
  p.lede { margin: 0 0 28px; color: ${colors.inkMuted}; max-width: 68ch; line-height: 1.5; }
  code { font-size: 12px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 24px; }
  figure { margin: 0; background: ${paper[1]}; border: 1px solid ${paper[7]}; border-radius: 18px; padding: 14px; }
  .frames { display: flex; gap: 6px; align-items: center; }
  .frames svg { flex: 1 1 0; min-width: 0; max-width: ${VIEW_BOX.width}px; }
  figcaption { display: grid; gap: 4px; margin-top: 12px; }
  figcaption strong { font-weight: 500; font-size: 15px; line-height: 1.35; }
  .meta { font-size: 11px; letter-spacing: .04em; text-transform: uppercase; color: ${colors.inkFaint}; }
  .note { font-size: 13px; color: ${colors.inkMuted}; line-height: 1.45; }
  .alt { font-size: 12px; color: ${colors.inkFaint}; border-top: 1px solid ${paper[7]}; padding-top: 6px; }
</style>
</head>
<body>
  <h1>Stillform art review</h1>
  <p class="lede">${illustrations.length} poses, one per exercise, rendered from the same rig and the
  same scene placement the app uses. Every keyframe is shown left to right, so the movement's range is
  visible at a glance. The dashed border is the canvas; the faint rule is the floor line, drawn only
  for poses that actually sit on it. <strong>Check that each pose is recognisable as the movement it
  names, and that it does not imply more range than the written guidance.</strong> If a pose reads
  wrong, tune the joint deltas in <code>src/content/illustrations/</code> and run
  <code>npm run art:preview</code> again; <code>npm run art:inspect -- &lt;exercise-id&gt;</code> reports
  where its contact points and joints sit relative to the floor.</p>
  <div class="grid">${cards.join('\n')}</div>
</body>
</html>`;

  writeFileSync(join(OUT_DIR, 'index.html'), html, 'utf8');

  console.log(`Rendered ${illustrations.length} poses (${illustrationById.size} specs) to ${OUT_DIR}`);
  const unmapped = illustrations.filter((spec) => !allExercises.some((e) => e.illustrationId === spec.id));
  if (unmapped.length > 0) {
    console.log(`\n${unmapped.length} spec(s) not referenced by any exercise: ${unmapped.map((s) => s.id).join(', ')}`);
  }
  if (outside.length > 0) {
    console.log(`\n${outside.length} keyframe(s) exceed the ${VIEW_BOX.width}x${VIEW_BOX.height} canvas:`);
    for (const line of outside) console.log(`  - ${line}`);
  } else {
    console.log('Every keyframe stays inside the canvas.');
  }
}

main();
