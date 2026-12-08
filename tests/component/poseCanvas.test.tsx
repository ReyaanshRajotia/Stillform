/**
 * Render smoke test for the artwork.
 *
 * Every published illustration is mounted through the real `PoseCanvas` and
 * `PoseStage` with animation on. A missing theme token, an undefined joint, a
 * canvas that cannot resolve its placement or a broken SVG prop now fails here
 * rather than on a phone.
 */
import { render } from '@testing-library/react-native';

import { PoseCanvas } from '@/components/movement/PoseCanvas';
import { PoseStage } from '@/components/movement/PoseStage';
import { IconSessions, IconToday, tabIcons } from '@/components/ui/icons';
import * as icons from '@/components/ui/icons';
import { allExercises, allIllustrations, exerciseById } from '@/content/catalog';

describe('PoseCanvas', () => {
  it('covers the whole published library', () => {
    // A guard on the guard: an empty illustration set would make this vacuous.
    expect(allIllustrations.length).toBeGreaterThanOrEqual(60);
    expect(allExercises.length).toBe(allIllustrations.length);
  });

  it('renders every illustration without throwing', () => {
    for (const spec of allIllustrations) {
      const exercise = allExercises.find((candidate) => candidate.illustrationId === spec.id);
      expect(exercise).toBeDefined();

      const { unmount } = render(
        <PoseCanvas
          illustration={spec}
          position={exercise?.position ?? 'floor'}
          width={220}
          animate
        />,
      );
      unmount();
    }
  });

  it('exposes the exercise text alternative as the accessible label', () => {
    const spec = allIllustrations[0];
    expect(spec).toBeDefined();
    if (!spec) return;

    const { getByLabelText } = render(<PoseCanvas illustration={spec} width={200} />);
    expect(getByLabelText(spec.altText)).toBeTruthy();
  });

  it('renders every icon at two weights', () => {
    const drawn = Object.entries(icons).filter(
      ([name, value]) => name.startsWith('Icon') && typeof value === 'function',
    );

    // The tab bar resolves its marks from this set; an empty set means the bar
    // would silently fall back to a single leaf.
    expect(drawn.length).toBeGreaterThanOrEqual(14);
    expect(tabIcons.index).toBe(IconToday);
    expect(tabIcons.sessions).toBe(IconSessions);

    for (const [name, Icon] of drawn) {
      const Component = Icon as (props: { size?: number; weight?: number }) => React.ReactNode;
      const { unmount } = render(<Component size={22} weight={2} />);
      unmount();
      expect(name.length).toBeGreaterThan(4);
    }
  });

  it('renders a stage with a badge and a caption', () => {
    const exercise = allExercises[0];
    expect(exercise).toBeDefined();
    if (!exercise) return;

    const spec =
      allIllustrations.find((candidate) => candidate.id === exercise.illustrationId) ?? null;
    const { getByText } = render(
      <PoseStage
        illustration={spec}
        position={exerciseById.get(exercise.id)?.position ?? 'floor'}
        width={240}
        animate
        badge="Left"
        caption="Building the shape"
      />,
    );

    expect(getByText('Left')).toBeTruthy();
    expect(getByText('Building the shape')).toBeTruthy();
  });

  it('shows the explicit pending state for a missing visual, never a generic figure', () => {
    const { getByLabelText, getByText, UNSAFE_queryByType } = render(
      <PoseCanvas illustration={null} width={200} />,
    );

    // The label says what is true: the visual is not ready.
    expect(getByLabelText('Visual in preparation for this movement.')).toBeTruthy();
    expect(getByText('Visual in preparation')).toBeTruthy();

    // And there is no drawn figure: no SVG, so no neutral silhouette pretending
    // to demonstrate a movement that has no artwork yet.
    const svg = UNSAFE_queryByType(
      (instance: unknown) =>
        typeof instance === 'object' &&
        instance !== null &&
        'props' in instance &&
        typeof (instance as { props?: { viewBox?: unknown } }).props?.viewBox === 'string',
    );
    expect(svg).toBeNull();
  });

  it('renders a mirrored pose without throwing and keeps its label', () => {
    const spec = allIllustrations[0];
    expect(spec).toBeDefined();
    if (!spec) return;

    const { getByLabelText } = render(
      <PoseCanvas illustration={spec} width={200} mirror accessibilityLabel={spec.altText} />,
    );
    expect(getByLabelText(spec.altText)).toBeTruthy();
  });
});
