/**
 * Illustration specs — Yoga asanas.
 *
 * Every asana gets its own pose and at least one instructional detail that no
 * other pose in the library has: a distinct stance width, a distinct fold, a
 * distinct arm line. Nothing here reuses another pose's silhouette.
 *
 * The rig has one camera per spec, and the camera has to be able to *show* the
 * thing being taught:
 *  - a fold is drawn from the side, because a fold seen from the front reads as
 *    a side bend;
 *  - a stance width, a lateral bend and a mirrored arm line are drawn from the
 *    front, because a side camera collapses them;
 *  - floor work keeps the surface it rests on (back, knees, forearm) on the
 *    floor line by way of the shared `placeScene`.
 *
 * Anchors are the verified rest positions from `kit.ts`; a spec only describes
 * how far the movement travels from a known-good figure.
 */
import type { IllustrationSpec } from '@/domain/content';

import { hold, ROOT, there } from './kit';

export const yogaIllustrations: IllustrationSpec[] = [
  /* ---------------------------- Standing basics -------------------------- */
  {
    id: 'ill.yoga-chair',
    pose: 'Seated back with bent knees and the arms lifted overhead',
    baseFigure: 'adult-neutral-v1',
    view: 'side',
    context: ['floor'],
    loop: 'hold-breath',
    motionNote: 'The hips settle back and down a centimetre on the exhale; the arms stay lifted.',
    altText:
      'A person stands with the knees bent and the hips sent back as if sitting into a chair, arms reaching overhead.',
    keyframes: hold([118, 196, 0], {
      hipL: 62,
      hipR: 62,
      kneeL: 104,
      kneeR: 104,
      ankleL: 26,
      ankleR: 26,
      pelvisTilt: -18,
      spineLower: -14,
      spineUpper: -6,
      neck: 6,
      // Arms lifted overhead on nearly straight elbows.
      shoulderL: 162,
      shoulderR: 158,
      elbowL: 16,
      elbowR: 20,
    }),
  },
  {
    id: 'ill.yoga-warrior-one',
    pose: 'Long stance with the back leg straight and the arms overhead',
    baseFigure: 'adult-neutral-v1',
    view: 'side',
    context: ['floor', 'mat'],
    loop: 'hold-breath',
    motionNote: 'The hips settle a centimetre lower on the exhale while the arms stay lifted.',
    altText:
      'A person stands in a long stance with the front knee bent, the back leg straight and both arms reaching overhead.',
    keyframes: hold([110, 190, 0], {
      // Front leg: thigh forward, knee over the ankle.
      hipL: 74,
      kneeL: 88,
      ankleL: 18,
      // Back leg: extended behind, sole down.
      hipR: -44,
      kneeR: 4,
      ankleR: 22,
      pelvisTilt: -10,
      spineLower: -12,
      spineUpper: -4,
      neck: -6,
      shoulderL: 166,
      shoulderR: 162,
      elbowL: 14,
      elbowR: 18,
    }),
  },
  {
    id: 'ill.yoga-warrior-two',
    pose: 'Wide stance with the front knee bent and the arms extended level',
    baseFigure: 'adult-neutral-v1',
    view: 'front',
    context: ['floor', 'mat'],
    loop: 'hold-breath',
    motionNote: 'The arms float a fraction on the inhale and the front knee sinks a little on the exhale.',
    altText:
      'A person stands in a wide stance with the front knee bent, both arms extended level to the sides and the gaze along the front hand.',
    keyframes: hold([120, 176, 0], {
      // Front leg open and bent; back leg long. Both with the sole down.
      hipL: 46,
      kneeL: 74,
      hipR: -22,
      kneeR: 6,
      ankleL: 6,
      ankleR: 10,
      spineLower: 4,
      spineUpper: 2,
      neck: 0,
      // Arms level: abduction of exactly ninety degrees from the sides.
      shoulderL: 92,
      shoulderR: 92,
      elbowL: 6,
      elbowR: 6,
    }),
  },
  {
    id: 'ill.yoga-warrior-three',
    pose: 'Balancing on one leg with the torso and back leg in one long line',
    baseFigure: 'adult-neutral-v1',
    view: 'side',
    context: ['floor'],
    loop: 'hold-breath',
    motionNote: 'The lifted leg and the torso lengthen away from each other; the hips stay level.',
    altText:
      'A person balances on one straight leg with the torso level and the other leg extended straight back, arms reaching forward.',
    keyframes: hold([124, 150, 0], {
      // Standing leg vertical.
      hipL: 0,
      kneeL: 4,
      ankleL: 4,
      // Lifted leg extended straight behind, level with the torso.
      hipR: -92,
      kneeR: 2,
      ankleR: 30,
      // Torso horizontal: pelvis tilt and lower spine add up to a right angle.
      // Each stays inside its own anatomical range rather than one joint
      // carrying the whole hinge.
      pelvisTilt: 60,
      spineLower: 30,
      spineUpper: 2,
      neck: -8,
      shoulderL: 96,
      shoulderR: 96,
      elbowL: 8,
      elbowR: 10,
    }),
  },
  {
    id: 'ill.yoga-triangle',
    pose: 'Wide stance with the torso hinged sideways over the front leg',
    baseFigure: 'adult-neutral-v1',
    view: 'front',
    context: ['floor', 'mat', 'block'],
    loop: 'hold-breath',
    motionNote: 'The top arm lengthens away from the top hip on each exhale.',
    altText:
      'A person stands with the feet wide and hinges over one straight leg, the lower hand on the shin and the top arm reaching up.',
    keyframes: hold([120, 178, 0], {
      hipL: 40,
      hipR: 34,
      kneeL: 6,
      kneeR: 8,
      ankleL: 6,
      ankleR: 6,
      // Side bend toward the figure’s right, held at the waist.
      pelvisTilt: 6,
      spineLower: 34,
      spineUpper: 12,
      neck: 12,
      // Lower arm reaches down the leg; top arm lifts vertically.
      shoulderR: 14,
      elbowR: 6,
      shoulderL: 178,
      elbowL: 6,
    }),
  },
  {
    id: 'ill.yoga-revolved-triangle',
    pose: 'Wide stance, folded over the front leg with one arm lifted in a twist',
    baseFigure: 'adult-neutral-v1',
    view: 'front',
    context: ['floor', 'mat', 'block'],
    loop: 'hold-breath',
    motionNote: 'The chest turns open toward the lifted arm on the exhale; the hips stay square.',
    altText:
      'A person in a short stance folds over the front leg with one hand down by the foot and the other arm lifted straight up.',
    keyframes: hold([120, 184, 0], {
      hipL: 28,
      hipR: 20,
      kneeL: 24,
      kneeR: 10,
      ankleL: 8,
      ankleR: 8,
      // Folded forward and across, with the twist carried in the upper spine.
      pelvisTilt: 44,
      spineLower: 54,
      spineUpper: 16,
      neck: 4,
      shoulderR: 18,
      elbowR: 10,
      shoulderL: 172,
      elbowL: 10,
    }),
  },
  {
    id: 'ill.yoga-tree',
    pose: 'Balancing on one leg with the other foot at the inner thigh and arms overhead',
    baseFigure: 'adult-neutral-v1',
    view: 'front',
    context: ['floor'],
    loop: 'hold-breath',
    motionNote: 'The lifted foot presses lightly into the inner thigh; the pose stays otherwise still.',
    altText:
      'A person balances on one straight leg with the other knee out to the side, the foot resting at the inner thigh, hands overhead.',
    keyframes: hold([120, 148, 0], {
      // Standing leg.
      hipL: -2,
      kneeL: 4,
      ankleL: 4,
      // Lifted leg: knee out to the side, folded, foot to the inner thigh.
      hipR: 58,
      kneeR: 96,
      ankleR: -14,
      spineLower: 0,
      spineUpper: 0,
      neck: 0,
      shoulderL: 172,
      shoulderR: 172,
      elbowL: 14,
      elbowR: 14,
    }),
  },
  {
    id: 'ill.yoga-pyramid',
    pose: 'Hips square over the front leg with the torso folded flat over it',
    baseFigure: 'adult-neutral-v1',
    view: 'side',
    context: ['floor', 'mat', 'block'],
    loop: 'hold-breath',
    motionNote: 'The spine lengthens forward on the inhale and folds a little deeper on the exhale.',
    altText:
      'A person stands with a short stance, both legs straight, and folds the torso flat over the front leg with the hands resting low.',
    keyframes: hold([112, 190, 0], {
      hipL: 86,
      kneeL: 6,
      ankleL: 12,
      // Back leg straight, heel down.
      hipR: -26,
      kneeR: 2,
      ankleR: 18,
      pelvisTilt: 44,
      spineLower: 96,
      spineUpper: 12,
      neck: -6,
      shoulderL: 84,
      shoulderR: 88,
      elbowL: 12,
      elbowR: 10,
    }),
  },
  {
    id: 'ill.yoga-goddess',
    pose: 'Wide turned-out stance with the hips dropped and cactus arms',
    baseFigure: 'adult-neutral-v1',
    view: 'front',
    context: ['floor'],
    loop: 'hold-breath',
    motionNote: 'The hips drop a little further on the exhale; the arms hold their shape.',
    altText:
      'A person stands with the feet wide and turned out, knees bent and hips dropped, elbows bent to ninety degrees at shoulder height.',
    keyframes: hold([120, 180, 0], {
      hipL: 44,
      hipR: 44,
      kneeL: 76,
      kneeR: 76,
      ankleL: 16,
      ankleR: 16,
      spineLower: 4,
      spineUpper: 2,
      neck: 0,
      // Cactus arms: out to the sides, forearms folded up.
      shoulderL: 88,
      shoulderR: 88,
      elbowL: 88,
      elbowR: 88,
    }),
  },
  {
    id: 'ill.yoga-crescent',
    pose: 'High lunge on the ball of the back foot with the arms overhead',
    baseFigure: 'adult-neutral-v1',
    view: 'side',
    context: ['floor', 'mat'],
    loop: 'hold-breath',
    motionNote: 'The back heel lifts a touch higher as the body lengthens on the inhale.',
    altText:
      'A person holds a high lunge with the front knee bent, the back heel lifted and both arms reaching straight overhead.',
    keyframes: hold([110, 194, 0], {
      hipL: 72,
      kneeL: 96,
      ankleL: 16,
      // Back leg long, heel high: the ankle lifts clear of the floor.
      hipR: -30,
      kneeR: 8,
      ankleR: 44,
      pelvisTilt: -12,
      spineLower: -14,
      spineUpper: -4,
      neck: -6,
      shoulderL: 164,
      shoulderR: 160,
      elbowL: 14,
      elbowR: 18,
    }),
  },
  {
    id: 'ill.yoga-wide-legged-fold',
    pose: 'Wide stance folded forward with the hands on the floor',
    baseFigure: 'adult-neutral-v1',
    view: 'side',
    context: ['floor', 'mat'],
    loop: 'hold-breath',
    motionNote: 'The back broadens on the exhale and the head hangs heavier.',
    altText:
      'A person stands with the feet wide and folds forward between the legs, hands reaching to the floor and the head hanging.',
    keyframes: hold([116, 172, 0], {
      // Stance: the lateral offset of both legs is what a side camera can show.
      hipL: 8,
      hipR: 6,
      kneeL: 22,
      kneeR: 20,
      ankleL: 8,
      ankleR: 8,
      pelvisTilt: 52,
      spineLower: 116,
      spineUpper: 14,
      neck: 16,
      shoulderL: 12,
      shoulderR: 14,
      elbowL: 14,
      elbowR: 12,
    }),
  },

  /* ------------------------------ Seated work ---------------------------- */
  {
    id: 'ill.yoga-easy-pose',
    pose: 'Cross-legged seat with an upright spine and the hands on the knees',
    baseFigure: 'adult-neutral-v1',
    view: 'front',
    context: ['floor', 'mat', 'block'],
    loop: 'hold-breath',
    motionNote: 'The ribs widen with the breath; the seat stays completely still.',
    altText:
      'A person sits cross-legged on the mat with an upright spine and the hands resting on the knees.',
    keyframes: hold([120, 190, 0], {
      // Shins crossed: knees wide and low, feet tucked under the opposite thigh.
      hipL: 62,
      hipR: 62,
      kneeL: 104,
      kneeR: 104,
      ankleL: -18,
      ankleR: -18,
      spineLower: -4,
      spineUpper: -2,
      neck: 0,
      shoulderL: 26,
      shoulderR: 26,
      elbowL: 56,
      elbowR: 56,
    }),
  },
  {
    id: 'ill.yoga-staff',
    pose: 'Seated upright with the legs long and the hands pressing beside the hips',
    baseFigure: 'adult-neutral-v1',
    view: 'side',
    context: ['floor', 'mat', 'block'],
    loop: 'hold-breath',
    motionNote: 'The crown reaches up on the inhale; the legs stay heavy on the floor.',
    altText:
      'A person sits with both legs straight out in front, the spine upright and the hands pressing into the floor beside the hips.',
    keyframes: hold([118, 170, 0], {
      hipL: 88,
      hipR: 88,
      kneeL: 4,
      kneeR: 4,
      ankleL: -18,
      ankleR: -18,
      pelvisTilt: 4,
      spineLower: -6,
      spineUpper: -2,
      neck: 0,
      // Hands press down beside the hips: the arms are almost vertical.
      shoulderL: 16,
      shoulderR: 18,
      elbowL: 4,
      elbowR: 6,
    }),
  },
  {
    id: 'ill.yoga-cow-face-arms',
    pose: 'One arm bent overhead and the other bent up the back',
    baseFigure: 'adult-neutral-v1',
    view: 'front',
    context: ['floor', 'mat', 'strap'],
    loop: 'hold-breath',
    motionNote: 'The top elbow drifts toward the head on the exhale while the shoulders stay level.',
    altText:
      'A person sits upright with one arm reaching overhead and the elbow folded behind the head, and the other arm bent up behind the back.',
    keyframes: hold([120, 178, 0], {
      hipL: 58,
      hipR: 58,
      kneeL: 100,
      kneeR: 100,
      ankleL: -16,
      ankleR: -16,
      spineLower: -4,
      spineUpper: -2,
      neck: 2,
      // Top arm: overhead with the forearm folded down behind the head.
      shoulderL: 168,
      elbowL: 146,
      // Bottom arm: hanging down with the forearm folded up the spine.
      shoulderR: 14,
      elbowR: 132,
    }),
  },
  {
    id: 'ill.yoga-boat-prep',
    pose: 'Seated leaning back with the shins lifted parallel to the floor',
    baseFigure: 'adult-neutral-v1',
    view: 'side',
    context: ['floor', 'mat'],
    loop: 'hold-breath',
    motionNote: 'The shins float a fraction higher on the inhale; the spine stays long.',
    altText:
      'A person sits leaning back with the knees bent and the shins lifted parallel to the floor, hands reaching toward the knees.',
    keyframes: hold([112, 198, 0], {
      hipL: 104,
      hipR: 104,
      kneeL: 92,
      kneeR: 92,
      ankleL: 14,
      ankleR: 14,
      // Leaning back from the hips rather than rounding the spine.
      pelvisTilt: -34,
      spineLower: -8,
      spineUpper: -2,
      neck: 8,
      shoulderL: 84,
      shoulderR: 80,
      elbowL: 18,
      elbowR: 22,
    }),
  },
  {
    id: 'ill.yoga-seated-twist',
    pose: 'Seated with one knee raised and the torso turned toward it',
    baseFigure: 'adult-neutral-v1',
    view: 'front',
    context: ['floor', 'mat'],
    loop: 'hold-breath',
    motionNote: 'The chest turns a little further toward the raised knee on the exhale.',
    altText:
      'A person sits with one foot crossed over the opposite thigh and the torso turned toward that raised knee, one hand behind them.',
    keyframes: hold([120, 190, 0], {
      // Raised knee on the right; the other leg folded underneath.
      hipR: 74,
      kneeR: 96,
      ankleR: -10,
      hipL: 30,
      kneeL: 112,
      ankleL: -14,
      // The turn is carried by the upper torso and the shoulder line.
      pelvisTilt: -2,
      spineLower: 4,
      spineUpper: 10,
      neck: 4,
      // Near hand to the raised knee, far hand behind.
      shoulderL: 52,
      elbowL: 78,
      shoulderR: -26,
      elbowR: 46,
    }),
  },

  /* ------------------------------ Floor work ----------------------------- */
  {
    id: 'ill.yoga-happy-baby',
    pose: 'On the back holding the feet with the knees wide',
    baseFigure: 'adult-neutral-v1',
    view: 'front',
    context: ['floor', 'mat'],
    plane: 'plan',
    loop: 'hold-breath',
    motionNote: 'The knees drift wider on each exhale; the lower back stays heavy.',
    altText:
      'A person lies on their back with the knees drawn wide and both hands holding the outsides of the feet.',
    keyframes: hold(ROOT.supine, {
      hipL: 138,
      hipR: 138,
      kneeL: 128,
      kneeR: 128,
      ankleL: 16,
      ankleR: 16,
      pelvisTilt: -4,
      spineLower: 6,
      spineUpper: 2,
      neck: 2,
      // Arms reach up the inside of the legs to the feet.
      shoulderL: 104,
      shoulderR: 104,
      elbowL: 96,
      elbowR: 96,
    }),
  },
  {
    id: 'ill.yoga-lizard',
    pose: 'Kneeling lunge with the forearms down inside the front foot',
    baseFigure: 'adult-neutral-v1',
    view: 'side',
    context: ['floor', 'mat', 'block'],
    loop: 'hold-breath',
    motionNote: 'The hips settle a centimetre on the exhale while the chest stays long.',
    altText:
      'A person kneels in a lunge with the front foot wide, both forearms resting on the floor inside that foot and the chest long.',
    keyframes: hold([108, 196, 0], {
      // Front leg out to the side and forward, foot flat.
      hipL: 62,
      kneeL: 96,
      ankleL: 14,
      // Back knee down with the shin folded underneath.
      hipR: -6,
      kneeR: 138,
      ankleR: 20,
      pelvisTilt: 24,
      spineLower: 46,
      spineUpper: 10,
      neck: -8,
      // Forearms down: the arms reach low and forward.
      shoulderL: 62,
      shoulderR: 66,
      elbowL: 84,
      elbowR: 80,
    }),
  },
  {
    id: 'ill.yoga-bird-dog',
    pose: 'On all fours with the opposite arm and leg reaching out level',
    baseFigure: 'adult-neutral-v1',
    view: 'side',
    context: ['floor', 'mat'],
    loop: 'ping-pong',
    motionNote: 'The arm and the opposite leg reach out level with the torso, then return slowly.',
    altText:
      'A person on all fours reaches one arm forward and the opposite leg straight back until both are level with the torso.',
    keyframes: there(
      ROOT.allFours,
      {
        spineLower: 62,
        spineUpper: 8,
        neck: 8,
        hipL: -8,
        hipR: -8,
        kneeL: 90,
        kneeR: 90,
        shoulderL: 4,
        shoulderR: 4,
        elbowL: 6,
        elbowR: 6,
      },
      {
        // Right leg reaches back level; left arm reaches forward level.
        spineLower: 62,
        spineUpper: 6,
        neck: 6,
        hipR: -86,
        kneeR: 4,
        ankleR: 26,
        shoulderL: 88,
        elbowL: 6,
        // Supporting leg and hand stay exactly where they were.
        hipL: -8,
        kneeL: 90,
        shoulderR: 4,
        elbowR: 6,
      },
    ),
  },
  {
    id: 'ill.yoga-plank-prep',
    pose: 'Kneeling plank with one straight line from knees to shoulders',
    baseFigure: 'adult-neutral-v1',
    view: 'side',
    context: ['floor', 'mat'],
    loop: 'hold-breath',
    motionNote: 'The whole body is held still; the breath moves the ribs only.',
    altText:
      'A person holds a plank from the knees with a straight line from the knees through the hips to the shoulders and straight arms.',
    keyframes: hold([116, 214, 0], {
      // Knees down, shins back; the torso inclines forward over the hands.
      hipL: -34,
      hipR: -34,
      kneeL: 116,
      kneeR: 116,
      ankleL: 24,
      ankleR: 24,
      pelvisTilt: 10,
      spineLower: -34,
      spineUpper: -10,
      neck: -12,
      // Straight arms pressing the floor under the shoulders.
      shoulderL: 6,
      shoulderR: 6,
      elbowL: 6,
      elbowR: 6,
    }),
  },
  {
    id: 'ill.yoga-side-plank-prep',
    pose: 'Side plank from the knees with the hips lifted and one arm up',
    baseFigure: 'adult-neutral-v1',
    view: 'front',
    context: ['floor', 'mat'],
    loop: 'hold-breath',
    motionNote: 'The hips lift a fraction higher on the exhale while the ribs stay stacked.',
    altText:
      'A person supports their weight on one forearm and the side of the knees, hips lifted, with the top arm reaching up.',
    keyframes: hold([98, 200, 0], {
      // Lower body folded: knees bent, feet back, resting on the side of the knees.
      hipL: 8,
      hipR: 8,
      kneeL: 96,
      kneeR: 96,
      ankleL: 10,
      ankleR: 10,
      // The body inclines: the supporting arm is vertical, the top arm lifted.
      pelvisTilt: -22,
      spineLower: -26,
      spineUpper: -6,
      neck: -8,
      shoulderL: 10,
      elbowL: 14,
      shoulderR: 168,
      elbowR: 8,
    }),
  },
  {
    id: 'ill.yoga-puppy',
    pose: 'Kneeling with the hips high and the chest melting toward the floor',
    baseFigure: 'adult-neutral-v1',
    view: 'side',
    context: ['floor', 'mat', 'block'],
    loop: 'hold-breath',
    motionNote: 'The chest sinks a little lower between the arms on each exhale.',
    altText:
      'A person kneels with the hips staying over the knees and the chest and forehead melting down between long arms.',
    keyframes: hold([106, 194, 0], {
      // Hips stay stacked over the knees; the knees stay down.
      hipL: 56,
      hipR: 54,
      kneeL: 134,
      kneeR: 132,
      ankleL: 16,
      ankleR: 16,
      pelvisTilt: 22,
      spineLower: 62,
      spineUpper: 14,
      neck: -14,
      // Arms long and forward, palms down.
      shoulderL: 52,
      shoulderR: 56,
      elbowL: 8,
      elbowR: 6,
    }),
  },
];
