/**
 * Worklet closure guard.
 *
 * The pose rig is resolved on the UI thread: `useAnimatedReaction` calls
 * `samplePose` → `resolveFigure` → `figurePaths` from inside a worklet. Any
 * function those worklets *capture* must itself be a worklet, because calling a
 * plain function from the UI runtime is a hard crash — and it only fires when a
 * real illustration actually animates, so a test that renders a static pose
 * never sees it.
 *
 * This test walks the compiled closure metadata the Reanimated Babel plugin
 * attaches (`fn.__closure`) and fails on any captured function without a
 * `__workletHash`.
 */
import { figurePaths, resolveFigure, samplePose } from '@/components/movement/rig';

type WorkletFn = ((...args: unknown[]) => unknown) & {
  __workletHash?: number;
  __closure?: Record<string, unknown>;
};

/** Depth-first walk of a worklet's captured closure. */
function collectViolations(fn: WorkletFn, path: string, seen = new Set<unknown>()): string[] {
  if (seen.has(fn)) return [];
  seen.add(fn);

  const violations: string[] = [];
  const closure = fn.__closure ?? {};

  for (const [key, value] of Object.entries(closure)) {
    const label = `${path}.${key}`;
    if (typeof value !== 'function') continue;

    const captured = value as WorkletFn;
    if (captured.__workletHash === undefined) {
      violations.push(`${label} is captured by a worklet but is not one`);
      continue;
    }
    violations.push(...collectViolations(captured, label, seen));
  }

  return violations;
}

describe('pose worklets', () => {
  it('compiles to worklets at all', () => {
    // If this ever fails, the guard below is vacuous: the Babel plugin is not
    // running, so nothing carries closure metadata to inspect.
    for (const [name, fn] of Object.entries({ samplePose, resolveFigure, figurePaths })) {
      expect(`${name}:${((fn as unknown as WorkletFn).__workletHash ?? 'missing')}`).not.toContain(
        'missing',
      );
    }
  });

  it('captures only worklets and data, never a plain function', () => {
    const violations = [
      ...collectViolations(samplePose as unknown as WorkletFn, 'samplePose'),
      ...collectViolations(resolveFigure as unknown as WorkletFn, 'resolveFigure'),
      ...collectViolations(figurePaths as unknown as WorkletFn, 'figurePaths'),
    ];

    expect(violations).toEqual([]);
  });
});
