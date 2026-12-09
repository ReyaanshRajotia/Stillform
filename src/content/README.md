# Content authoring

Content is typed source under `src/content/**`, validated against the Zod
schemas in `src/domain/content.ts` by `npm run validate:content`. Invalid
content fails CI; nothing here is defended against at runtime.

## Rules

1. **One exercise, one record.** Sessions reference exercises by id. Never
   duplicate a movement into a session.
2. **A side is an interval.** A movement held per side becomes two sequential
   intervals, `left` then `right`, each with the stated duration.
3. **Durations are per exercise.** Session totals are derived by
   `buildSessionPlan`; the numbers in `sessions.ts` are the source of truth.
4. **Dynamic movements carry cadence.** `cadence` is required when
   `mode === 'dynamic'`.
5. **Every exercise has a way out.** At least one `avoid` note or a
   `modification`.
6. **Every exercise has one illustration.** `illustrationId` must resolve to
   exactly one spec in `src/content/illustrations/`, with unique pose text and
   unique alt text. No orphan specs. Every keyframe must also survive the
   anatomical checks below.
7. **Every visual is unique, and provably so.**
   `src/domain/visualSignature.ts` computes a deterministic signature over the
   pose description, scene, loop and quantized keyframes. The validator fails:
   two unrelated exercises sharing a signature (a declared canvas-mirror pair
   is the only permitted overlap), a dynamic exercise whose keyframes are
   numerically identical, a hold carrying more than one keyframe, an animated
   loop with fewer than two keyframes, wall/chair equipment whose scene draws
   no wall/chair, a supine or prone exercise drawn from the front on the ground
   plane, and any visual whose `reviewStatus` is `draft`. `startRun` re-checks
   approval at the screen boundary and refuses to start such a session.
8. **No claims.** Therapeutic, diagnostic and permanent height-increase wording
   is rejected by the claim lint in `src/domain/safety.ts`.

New specs must declare `reviewStatus: 'approved'` explicitly; legacy specs omit
the field and are approved by the fact of shipping (see `reviewStatusOf`). A
draft visual blocks its session from starting, both in the validator and at
runtime.

## Open conflicts against the PRD

Both are recorded in code so they stay visible rather than being quietly
resolved:

| Conflict | Resolution |
| --- | --- |
| The PRD's "approx. active duration" column disagrees with the per-exercise durations listed beside it in the same table (e.g. Night Reset lists 12:30 of movement but claims 15:30). | Per-exercise durations win. `PRD_STATED_ACTIVE_SECONDS` in `sessions.ts` keeps the stated column, and `tests/unit/content.test.ts` reports the deltas without failing. |
| The PRD says sessions run 5–20 minutes, but Cool Down After a Run is 4:30 when its per-side movements are authored as two intervals each. | The validator floor is 4 minutes, documented at the constant. |
## Anatomy checks

`tests/unit/anatomy.test.ts` replays every keyframe of every pose through the
real rig and fails on:

- a joint outside its anatomical range (a knee bending backwards, an elbow in
  hyperextension). A deliberate full turn is read modulo 360, so a controlled
  articular rotation may draw a complete circle.
- a floor-contact group floating above, or sinking through, the floor line. A
  position contributes *groups* rather than single points: a kneeling pose puts
  the knees down **and** the lower legs down, an all-fours pose puts the knees
  down **and** the hands down. Requiring one member of each group to touch the
  floor catches a floating figure without demanding symmetry the movement does
  not have.
- a figure drawn upright while labelled `supine` or `prone`, or a body line that
  is not flat.
- a composition clipped by the canvas, or a head below the floor.

The three negative tests at the end of that file point the same checker at
deliberately broken poses, so the checks cannot quietly stop working.

## Adding an illustration

Pose specs are joint deltas in degrees against the neutral figure. See
`src/components/movement/rig.ts` for the angle semantics and
`src/content/illustrations/kit.ts` for the `hold` / `there` / `through`
helpers. Preview everything with the in-app route `/dev/poses` (or
`npm run art:preview` for a browser contact sheet) before committing.

Two things to get right before typing joint numbers:

**Pick the view from the plane the movement happens in.** The rig is flat, so a
view can only show motion in its own plane. A forward fold in a `front` view
rotates the spine within the picture frame and reads as a side bend, so folds are
always `side`. Lateral work — a side reach, knees wide, a side bend — is `front`.
For a body lying along the floor line the body's lateral axis is the screen's
vertical, which is why the supine knee wipers are drawn from the side as the
knees travelling toward the floor and back.

**Let `scene.ts` place the figure; never encode the floor in a spec.** Contact
points are anchored to the floor line automatically. A pose seen from above (a
supine twist, a supported butterfly) sets `plane: 'plan'` and is centred in the
canvas instead, with no floor line drawn.

While authoring, `npm run art:inspect -- <exercise-id>` prints, per keyframe, the
height of the pelvis, hips, knees, ankles, feet, hands and head relative to the
floor line, plus each contact group's distance from it.

## Yoga content

Yoga lives in `src/content/yoga/**` and is validated by
`tests/unit/yogaContent.test.ts` on top of the rules above:

- **Asanas are exercises.** `exercisesYoga.ts` authors 22 of them under the
  same `Exercise` schema — setup, sensation, avoid, modify, safety notes, one
  illustration spec each. Existing movements are referenced by id, never
  duplicated. High-risk content (inversions, deep backbends) is authored as
  5 preview-only entries in `yoga/asanas.ts` **without** assets: the validator
  confirms they can never appear in a published day or unlock.
- **The unlock graph is data.** `yoga/asanas.ts` declares prerequisites,
  capability flags, feedback thresholds and lock reasons per asana. UI reads
  `asanaLockState()` and renders the reason it returns; no component decides
  availability.
- **Programs are 30 distinct days.** Each day declares objective, warm-up,
  main practice, integration, base/repeat/advance variants (or an explicit
  `noAdvanceReason`), required asana ids and caution metadata. Recovery/review
  days at 7, 14 and 21 lower load. The validator fails on two days sharing a
  main-practice signature, on a missing recovery day, on an advance variant
  increasing more than one variable or more than `MAX_ADVANCE_INCREASE` (10%),
  and on any published day referencing a missing or unapproved visual.
- **A day is not a catalog `Session`.** Yoga days keep their own schema with a
  lower duration floor (recovery days are deliberately short); a day becomes a
  `Session` at run time via `src/content/yoga/build.ts`, which is what lets it
  reuse the existing player, timer and plan snapshot unchanged.
