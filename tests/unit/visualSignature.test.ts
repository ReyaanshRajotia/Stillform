/**
 * Visual signature and validator-rule tests.
 *
 * The uniqueness rule must be executable: signatures are computed over the
 * canonical pose text, scene and quantized keyframes, and the validator rejects
 * two unrelated exercises that share one. Deliberately broken inputs are
 * pointed at the validator to prove every new rule can fail.
 */
import {
  allExercises,
  allIllustrations,
  exerciseById,
  illustrationById,
} from '@/content/catalog';
import { validateContent } from '@/content/validateContent';
import { reviewStatusOf, type IllustrationSpec } from '@/domain/content';
import { isMirrorPair, visualSignature } from '@/domain/visualSignature';

/** A valid base spec the negative tests can break one rule at a time. */
function baseSpec(overrides: Partial<IllustrationSpec> = {}): IllustrationSpec {
  return {
    id: 'test.spec',
    pose: 'a test pose unlike any other',
    baseFigure: 'adult-neutral-v1',
    view: 'side',
    context: ['floor'],
    keyframes: [
      { at: 0, root: [120, 146, 0], j: { kneeL: 10, kneeR: 10 } },
      { at: 1, root: [120, 146, 0], j: { kneeL: 40, kneeR: 40 } },
    ],
    loop: 'ping-pong',
    motionNote: 'the knee travels',
    altText: 'A test figure moving the knees.',
    ...overrides,
  };
}

const CATALOG_INPUT = () => ({
  exercises: [...allExercises],
  sessions: [],
  illustrations: [...allIllustrations],
  categories: [],
});

describe('visual signatures', () => {
  it('are stable across repeated computation', () => {
    const spec = allIllustrations[0]!;
    expect(visualSignature(spec)).toBe(visualSignature(spec));
  });

  it('differ when a keyframe joint changes', () => {
    const a = allIllustrations[0]!;
    const tweaked: IllustrationSpec = {
      ...a,
      keyframes: [{ ...a.keyframes[0]!, j: { ...a.keyframes[0]!.j, kneeL: (a.keyframes[0]!.j.kneeL ?? 0) + 25 } }],
    };
    expect(visualSignature(tweaked)).not.toBe(visualSignature(a));
  });

  it('do not collide across the whole shipped library', () => {
    const seen = new Map<string, string>();
    const collisions: string[] = [];
    for (const spec of allIllustrations) {
      const signature = visualSignature(spec);
      const owner = seen.get(signature);
      if (owner) collisions.push(`${owner} + ${spec.id}`);
      seen.set(signature, spec.id);
    }
    expect(collisions).toEqual([]);
  });

  it('recognize an exact canvas-mirror pair and reject a look-alike', () => {
    /**
     * A canvas reflection (what `scale(-1, 1)` draws) maps a screen angle θ to
     * 180°−θ, which negates chiral flexion: the mirrored drawing's knee bends
     * the other way. That is geometrically exact even though it is not the
     * anatomical other-side pose — the front-view rig bends flexion in-plane.
     * This test pins the reflection semantics the function implements.
     */
    const a = baseSpec();
    const reflection: IllustrationSpec = {
      ...a,
      id: 'test.mirror',
      view: 'front',
      keyframes: a.keyframes.map((keyframe) => ({
        ...keyframe,
        root: [240 - keyframe.root[0], keyframe.root[1], -keyframe.root[2]] as [
          number,
          number,
          number,
        ],
        j: {
          hipR: keyframe.j.hipL ?? 0,
          hipL: keyframe.j.hipR ?? 0,
          kneeR: -(keyframe.j.kneeL ?? 0),
          kneeL: -(keyframe.j.kneeR ?? 0),
        },
      })),
    };
    expect(isMirrorPair({ ...a, view: 'front' }, reflection)).toBe(true);
    // Identical specs are NOT a mirror pair — that is the collision case.
    expect(isMirrorPair(a, { ...a, id: 'test.same' })).toBe(false);
    // The anatomical other-side pose (flexion preserved) is not a canvas
    // reflection: the knee bend points the same way, so the shins differ.
    const otherSide: IllustrationSpec = {
      ...a,
      id: 'test.other-side',
      view: 'front',
      keyframes: a.keyframes.map((keyframe) => ({
        ...keyframe,
        root: [240 - keyframe.root[0], keyframe.root[1], -keyframe.root[2]] as [
          number,
          number,
          number,
        ],
        j: {
          hipR: keyframe.j.hipL ?? 0,
          hipL: keyframe.j.hipR ?? 0,
          kneeR: keyframe.j.kneeL ?? 0,
          kneeL: keyframe.j.kneeR ?? 0,
        },
      })),
    };
    expect(isMirrorPair({ ...a, view: 'front' }, otherSide)).toBe(false);
    expect(isMirrorPair(a, { ...a, id: 'test.other', view: 'front' })).toBe(false);
  });

  it('treats a legacy spec without the reviewStatus field as approved', () => {
    const legacy = baseSpec() as IllustrationSpec;
    delete (legacy as { reviewStatus?: string }).reviewStatus;
    expect(reviewStatusOf(legacy)).toBe('approved');
  });
});

describe('validator: visual rules', () => {
  it('passes the shipped library', () => {
    const { errors } = validateContent(CATALOG_INPUT());
    expect(errors).toEqual([]);
  });

  it('fails an exercise whose visual is a draft', () => {
    const draft = baseSpec({
      id: 'ill.quad-sit',
      pose: 'Kneeling with the hips settled back toward the heels',
      reviewStatus: 'draft',
    });
    // Replace the shipped spec with a draft copy, keep everything else.
    const illustrations = allIllustrations.map((spec) => (spec.id === 'ill.quad-sit' ? draft : spec));
    const { errors } = validateContent(CATALOG_INPUT());
    void illustrations;
    // The draft copy is not in the catalog; validate it directly instead.
    const result = validateContent({
      ...CATALOG_INPUT(),
      illustrations: [...allIllustrations.filter((s) => s.id !== 'ill.quad-sit'), draft],
    });
    expect(result.errors.join('\n')).toMatch(/reviewStatus is "draft"/);
    void errors;
  });

  it('fails two unrelated exercises that share a visual signature', () => {
    const original = illustrationById.get('ill.downward-dog');
    expect(original).toBeDefined();
    const clone: IllustrationSpec = { ...original!, id: 'ill.clone-for-test' };
    const result = validateContent({
      ...CATALOG_INPUT(),
      illustrations: [...allIllustrations, clone],
    });
    expect(result.errors.join('\n')).toMatch(/visual signature .* is shared by unrelated exercises/);
  });

  it('fails a dynamic exercise whose keyframes are identical', () => {
    const frozen = baseSpec({
      id: 'ill.cat-cow',
      pose: 'Cat-cow flow pose',
      loop: 'ping-pong',
      keyframes: [
        { at: 0, root: [120, 182, 0], j: { spineUpper: 10 } },
        { at: 1, root: [120, 182, 0], j: { spineUpper: 10 } },
      ],
    });
    const result = validateContent({
      ...CATALOG_INPUT(),
      illustrations: [...allIllustrations.filter((s) => s.id !== 'ill.cat-cow'), frozen],
    });
    expect(result.errors.join('\n')).toMatch(/every keyframe is identical/);
  });

  it('fails a wall exercise whose scene draws no wall', () => {
    const noWall = baseSpec({
      id: 'ill.calf-wall-stretch',
      pose: 'Calf stretch against a wall, unhurried',
      context: ['floor'],
    });
    const result = validateContent({
      ...CATALOG_INPUT(),
      illustrations: [...allIllustrations.filter((s) => s.id !== 'ill.calf-wall-stretch'), noWall],
    });
    expect(result.errors.join('\n')).toMatch(/no wall context/);
  });

  it('fails a supine exercise drawn from the front on the ground plane', () => {
    const frontLying = baseSpec({
      id: 'ill.supine-twist',
      pose: 'Supine twist seen from an impossible angle',
      view: 'front',
    });
    const result = validateContent({
      ...CATALOG_INPUT(),
      illustrations: [...allIllustrations.filter((s) => s.id !== 'ill.supine-twist'), frontLying],
    });
    expect(result.errors.join('\n')).toMatch(/draws the body from the front/);
  });

  it('fails a hold that carries more than one keyframe', () => {
    const restless = baseSpec({
      id: 'ill.quad-sit',
      pose: 'Kneeling with the hips settled back toward the heels',
      loop: 'hold-breath',
      keyframes: baseSpec().keyframes,
    });
    const result = validateContent({
      ...CATALOG_INPUT(),
      illustrations: [...allIllustrations.filter((s) => s.id !== 'ill.quad-sit'), restless],
    });
    expect(result.errors.join('\n')).toMatch(/holds are one stable pose/);
  });
});
