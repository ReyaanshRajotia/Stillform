# Stillform

A focused stretching and mobility app: short, guided, timer-led sessions for
recovery, relaxation and range of motion. Calm, precise, quietly premium —
beige paper and botanical greens, original motion studies, offline by default.

## Status

Phases 0–2 of the delivery plan are in place: the app shell and design system,
the full content library, the reliable session player with interruption
recovery, local persistence, and the first pass of original illustration work.

| Area | State |
| --- | --- |
| Expo + TypeScript + Expo Router shell | done |
| Design tokens (expanded beige/sage ramps), typography, motion tokens | done |
| 61 reusable movements + 10 sessions (the 9 required plus Morning Unlock), validated in CI | done |
| Monotonic timer service + player state machine | done, unit-tested |
| SQLite persistence, checkpoints, resume after relaunch | done |
| Illustration rig + one distinct pose per movement | done |
| Every keyframe checked for anatomical plausibility in CI | done |
| Morning Unlock session (a tenth session, added by request) | done |
| Screens: Today, Sessions, Mobility, Progress, Profile, overview, player, detail | done |
| UI system: drawn icon set, shared header, framed pose stages, staggered entrances | done |
| Movement artwork animated in the player and on every detail screen | done |
| Worklet closure guard (the bug behind the crash on opening a movement) | done, unit-tested |
| **Yoga**: 3 × 30-day programs, 22 new asanas + 5 preview-only, unlock graph, progression engine, feedback check-in | done |
| Device QA, physio content review, store assets | not started |

## Commands

```bash
npm install
npm start                 # Expo dev server
npm run android           # or: npm run ios
npm run typecheck         # tsc --noEmit, strict
npm test                  # jest: content, state machine, timer, rig geometry
npm run art:preview       # renders every pose to art-preview/index.html
npm run art:inspect -- frog-stretch   # where a pose's contact points sit
```

`npm run validate:content` runs the content gate on its own.

## How it is put together

- **Timing.** A phase writes a deadline once, from a monotonic clock, and
  remaining time is always derived from it. The UI renders at 4–10 fps and can
  be as late as it likes; the countdown cannot drift. `src/services/timerService.ts`
  and `src/domain/player.ts` are pure and clock-injected, so backgrounding,
  delayed ticks and process restarts are ordinary unit tests.
- **Content is data.** Movements, session plans, safety notes and illustration
  specs are version-controlled TypeScript under `src/content/**`, validated
  against Zod schemas (`src/domain/content.ts`) by `tests/unit/content.test.ts`.
  A side-specific movement is authored as two sequential intervals.
- **Artwork is data too.** `src/components/movement/rig.ts` is one reusable
  anatomical figure resolved by forward kinematics; every exercise supplies
  joint deltas in degrees. No video, no per-exercise artwork files, and Reduce
  Motion simply draws the final keyframe. `scene.ts` anchors each composition to
  the floor line (or centres it, for a pose seen from above), so a pose spec
  never encodes where the figure sits on the canvas. The figure itself is a
  clothed trainer — fitted top, shorts, skin limbs, shoes, hair — derived from
  the resolved pose points so the clothing cannot drift from the geometry it
  dresses. A right-side hold reuses the same approved pose through an explicit
  mirror transform; the side stays explicit in the timer, the labels, the
  announcements and the content intervals. A missing visual renders an explicit
  "Visual in preparation" frame — never a generic silhouette.
- **Uniqueness is executable.** `src/domain/visualSignature.ts` hashes the
  canonical pose text, scene, loop and quantized keyframes of every spec; the
  content validator fails two unrelated exercises that share a signature, a
  dynamic movement whose keyframes are identical, a draft visual, and a wall
  pose drawn without its wall. `startRun` re-checks the same rule at the screen
  boundary, so a session with an unapproved visual cannot begin.
- **The artwork is verified, not assumed.** `tests/unit/anatomy.test.ts`
  replays every keyframe of every pose and fails on a joint outside its range, a
  contact point floating above or sinking through the floor line, a body drawn
  upright while labelled supine, or a figure clipped by the canvas. Those checks
  caught real errors while the library was authored — a floating knee in child's
  pose, a hyperextended elbow in the crab reach, and a frog stretch built from a
  view that could not show its fold. The same tests prove the checker can fail,
  by pointing it at deliberately broken poses.
- **Open a movement and the app must not close.** Pose paths are built on the
  UI thread, so any function a worklet *captures* has to be a worklet too.
  `round()` in `rig.ts` was a plain function, which meant the first animated
  illustration called it on the UI runtime and took the process with it —
  invisible to tests that render a static pose, and to every list screen, which
  passed no illustration at all. `tests/unit/worklets.test.ts` now walks the
  compiled `__closure` metadata and fails with the name of the culprit.
- **One icon language.** `src/components/ui/icons.tsx` draws the tab bar and the
  player controls from the same 24-unit stroke grid as the figures, rather than
  borrowing an icon font. `PoseStage` is the single framed presentation of a
  movement, so a screen never hand-rolls a plate, a border and a width.- **Yoga is progression, not a session folder.** Three 30-day programs
  (`yoga-foundations-30`, `yoga-mobility-30`, `yoga-balance-30`) are authored as
  90 distinct days under `src/content/yoga/**` — recovery/review days at 7, 14
  and 21, base/repeat/advance variants per day, and an advance variant capped at
  +10% on exactly one variable by the content validator. The progression engine
  (`src/domain/yoga.ts`) is pure and deterministic: unlocks require practised
  prerequisites, an open-hold-free state and an approved asset — never a
  calendar day, a streak or a session count. Pain opens a safety hold that only
  an explicit resume clears. A Yoga day is converted to an ordinary `Session`
  and handed to the *existing* player, timer and plan snapshot — there is no
  second timer. `tests/unit/yogaJourney.test.ts` replays the whole journey —
  enrol, advance, deload, pain, relaunch — against the real content and the
  real SQLite repository.
- **Offline and private.** The catalog is bundled, history is a local SQLite
  database, there is no account and no analytics SDK.

## Reviewing the artwork

`npm run art:preview` writes a contact sheet of all 83 poses to
`art-preview/index.html` (plus one SVG each). The same review surface is in the
app at Profile → Developer → Open pose gallery, now with filters for review
status, movement mode, body position and detected problems, and per-pose
metadata: visual id, review status, scene furniture, loop mode, keyframe count,
alt text, form-focus note and visual signature.

The sheet renders the figure through the same tokens the app uses — the plate,
body fill, far-limb colour and stroke weights all match `PoseCanvas` — and shows
every keyframe, so the range of a movement is visible rather than implied.

Poses were authored numerically: geometry, joint ranges and floor contact are
verified automatically, but whether a pose *reads* as the movement it names
needs your eyes. Expect to adjust joint values in
`src/content/illustrations/` — that is a numbers edit, not a redraw. Use
`npm run art:inspect -- <exercise-id>` to see exactly where a pose's contact
points, hips, knees, ankles and hands sit relative to the floor line.

## Content decisions still open

Both are recorded in code so they stay visible rather than silently resolved —
see `src/content/README.md` for detail.

1. The PRD's "approx. active duration" column disagrees with the per-exercise
   durations listed beside it (Night Reset lists 12:30 but claims 15:30).
   Per-exercise durations win; `PRD_STATED_ACTIVE_SECONDS` keeps the stated
   column and the test reports the deltas.
2. The PRD says sessions run 5–20 minutes, but Cool Down After a Run is 4:30 as
   specified. The validator floor is 4 minutes.

Form and contraindication copy still needs review by a qualified physiotherapist
or mobility coach before public release, and the "legs overhead" variation ships
only as the conservative supported version.

## Added beyond the PRD

**Morning Unlock** (`morning-unlock`, about 14 minutes) is a tenth session: two
new supine movements — knee hugs and knee wipers — followed by cat–cow, the
world's greatest stretch, hip circles, a forward fold, a deep squat pry, side
bends and tadasana. It opens on the floor because the first minutes of the day
have the least range in them, then stands up once the hips and spine have moved.
It is reachable from the Home intent "Just woke up" and from the Dynamic
mobility, Full body and Beginner friendly categories.

## Yoga

A first-class Yoga area added beyond the original PRD, reusing everything the
app already had:

- **Programs** — `yoga-foundations-30` (Steady & Clear), `yoga-mobility-30`
  (Hips & Spine) and `yoga-balance-30` (Strength & Ease, gated on completing a
  Foundations baseline). Ninety authored days with distinct objectives, warm-up,
  main practice and integration sequences.
- **Progression** — deterministic and offline. Feedback (completion, effort,
  comfort, stability, breath) selects base / repeat / recovery / advance;
  three consecutive advances are followed by a recovery session; recovery days
  at 7, 14 and 21 stay recovery regardless. Every recommendation carries a
  plain-language explanation.
- **Asana graph** — 22 new asana exercises with setup, sensation, avoid,
  modify and safety content, plus 5 preview-only high-risk entries (inversions,
  deep backbends) that ship without assets and cannot unlock — 27 nodes in the
  graph. Existing
  movements — cat–cow, down dog, child's pose, pigeon, legs-up-the-wall,
  bridge, cobra — are reused, not duplicated. Each new asana has its own
  illustration spec, subject to the same anatomy checks as the rest of the
  library (83 poses total).
- **Entry points** — a Yoga section in Sessions, a program card on Today while
  enrolled, the 30-day overview with per-day states, a day detail, the asana
  library, and a ~20-second feedback screen after each session. The production
  review route `/dev/yoga` renders every asana and every day with its variants,
  prerequisites and unlock rules for human review — the automated checks cover
  structure and coverage, not whether a pose reads as the movement it names.
