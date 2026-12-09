/**
 * PoseCanvas — renders one exercise's original vector composition.
 *
 * The rig is resolved inside a Reanimated worklet on the UI thread, so a loop
 * cannot be disturbed by a busy JS thread and, more importantly, cannot disturb
 * the session timer. With Reduce Motion the final keyframe is rendered as a
 * still pose; nothing is lost because the written guidance stands alone.
 *
 * The figure is a clothed trainer, not a wireframe: a fitted top, shorts, skin
 * limbs, shoes and hair, all derived from the resolved pose points so the
 * clothing can never drift from the geometry it dresses. A left/right interval
 * reuses the same approved pose through an explicit mirror transform — the
 * timer, the labels and the content intervals stay left and right; only the
 * drawing flips.
 *
 * There is deliberately no generic figure here. When no illustration resolves,
 * the canvas renders an explicit "Visual in preparation" frame — never a
 * neutral silhouette pretending to demonstrate a movement.
 */
import { useEffect, useMemo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedProps,
  useAnimatedReaction,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';

import { useReduceMotion } from '@/accessibility/useReduceMotion';
import type { IllustrationSpec, Position } from '@/domain/content';
import { colors, semantic, stroke, theme } from '@/theme';

import { InstructionOverlay } from './InstructionOverlay';
import { placeScene } from './scene';
import { Text } from '../ui';
import {
  FIGURE,
  VIEW_BOX,
  figurePaths,
  resolveFigure,
  samplePose,
  toPoses,
  type FigurePaths,
  type View as RigView,
} from './rig';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedLine = Animated.createAnimatedComponent(Line);

/** Neutral pose used only to initialise shared values; it is never rendered. */
const NEUTRAL_PATHS: FigurePaths = figurePaths(
  resolveFigure([FIGURE.standingRootX, FIGURE.standingRootY, 0], samplePose([], 0, false).joints, 'side'),
);

export type PoseCanvasProps = {
  illustration: IllustrationSpec | null;
  /** Which position the movement is performed in; drives scene anchoring. */
  position?: Position;
  width: number;
  /** `muted` is used in dense lists and previews. */
  emphasis?: 'full' | 'muted';
  /** Turn the loop off for thumbnails even when motion is allowed. */
  animate?: boolean;
  /** Draw the inset backplate. Off when a parent frames the canvas itself. */
  plate?: boolean;
  /**
   * Draws the pose flipped horizontally. Used for right-side intervals so the
   * same approved pose demonstrates both sides. Furniture mirrors with the
   * figure, so a wall pose stays connected to its wall.
   */
  mirror?: boolean;
  /** Overrides the spec's alt text when the surface supplies better wording. */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

const ASPECT = VIEW_BOX.height / VIEW_BOX.width;

export function PoseCanvas({
  illustration,
  position = 'floor',
  width,
  emphasis = 'full',
  animate = true,
  plate = true,
  mirror = false,
  accessibilityLabel,
  style,
}: PoseCanvasProps) {
  const reduceMotion = useReduceMotion();
  const height = Math.round(width * ASPECT);

  const view: RigView = illustration?.view ?? 'side';
  const poses = useMemo(() => toPoses(illustration?.keyframes ?? []), [illustration]);
  const pingPong = illustration?.loop === 'ping-pong';
  const isHold = illustration?.loop === 'hold-breath' || illustration?.loop === 'still';

  const progress = useSharedValue(isHold ? 0 : 1);
  const breath = useSharedValue(0);

  const shouldLoop = Boolean(illustration) && animate && !reduceMotion && !isHold && poses.length > 1;
  const shouldBreathe = Boolean(illustration) && animate && !reduceMotion && isHold;

  useEffect(() => {
    cancelAnimation(progress);
    if (shouldLoop) {
      progress.value = 0;
      progress.value = withRepeat(
        withTiming(1, {
          duration: theme.illustrationMotion.dynamicLoopMs * theme.illustrationMotion.calmFactor,
          easing: Easing.linear,
        }),
        -1,
        false,
      );
    } else {
      progress.value = 1;
    }
  }, [illustration, shouldLoop, progress]);

  useEffect(() => {
    cancelAnimation(breath);
    if (shouldBreathe) {
      breath.value = 0;
      breath.value = withRepeat(
        withTiming(1, {
          duration: theme.illustrationMotion.holdPulseMs / 2,
          easing: Easing.bezier(0.37, 0, 0.63, 1),
        }),
        -1,
        true,
      );
    } else {
      breath.value = 0;
    }
  }, [illustration, shouldBreathe, breath]);

  /**
   * One vertical anchor for the whole movement: the points the position rests on
   * are placed on the ground line, computed across every keyframe so the
   * composition never jumps mid-loop.
   */
  const figures = useMemo(
    () => poses.map((pose) => resolveFigure(pose.root, pose.joints, view)),
    [poses, view],
  );

  const placement = useMemo(
    () => placeScene({ figures, position, plane: illustration?.plane ?? 'ground' }),
    [figures, position, illustration?.plane],
  );
  const panY = placement.offsetY;

  const paths = useSharedValue<FigurePaths>(
    figures.length > 0 ? figurePaths(figures[figures.length - 1]!) : NEUTRAL_PATHS,
  );

  useAnimatedReaction(
    () => progress.value,
    (value) => {
      if (poses.length === 0) return;
      const pose = samplePose(poses, value, pingPong);
      const figure = resolveFigure(pose.root, pose.joints, view);
      paths.value = figurePaths(figure);
    },
    [poses, pingPong, view],
  );

  useEffect(() => {
    if (figures.length > 0) {
      paths.value = figurePaths(figures[figures.length - 1]!);
    }
  }, [figures, paths]);

  const torsoProps = useAnimatedProps(() => ({ d: paths.value.torso }));
  const shortsProps = useAnimatedProps(() => ({ d: paths.value.shorts }));
  const armLProps = useAnimatedProps(() => ({ d: paths.value.armL }));
  const armRProps = useAnimatedProps(() => ({ d: paths.value.armR }));
  const legLProps = useAnimatedProps(() => ({ d: paths.value.legL }));
  const legRProps = useAnimatedProps(() => ({ d: paths.value.legR }));
  const footLProps = useAnimatedProps(() => ({ d: paths.value.footL }));
  const footRProps = useAnimatedProps(() => ({ d: paths.value.footR }));
  const headProps = useAnimatedProps(() => ({
    cx: paths.value.head.cx,
    cy: paths.value.head.cy,
    r: paths.value.head.r,
  }));
  const hairProps = useAnimatedProps(() => ({
    cx: paths.value.hair.cx,
    cy: paths.value.hair.cy,
    r: paths.value.hair.r,
  }));
  const handLProps = useAnimatedProps(() => ({
    cx: paths.value.hands.L.x,
    cy: paths.value.hands.L.y,
  }));
  const handRProps = useAnimatedProps(() => ({
    cx: paths.value.hands.R.x,
    cy: paths.value.hands.R.y,
  }));
  const faceProps = useAnimatedProps(() => {
    const head = paths.value.head;
    const angle = (head.angle * Math.PI) / 180;
    return {
      x1: head.cx + Math.cos(angle) * head.r * 0.35,
      y1: head.cy - Math.sin(angle) * head.r * 0.35,
      x2: head.cx + Math.cos(angle) * head.r * 0.85,
      y2: head.cy - Math.sin(angle) * head.r * 0.85,
    };
  });

  const overlay = useMemo(() => {
    for (let i = illustration?.keyframes.length ?? 0; i > 0; i -= 1) {
      const candidate = illustration?.keyframes[i - 1]?.overlay;
      if (candidate) return candidate;
    }
    return null;
  }, [illustration]);

  const breathRing = useMemo(() => {
    if (!overlay?.breath) return null;
    const figure = figures[figures.length - 1];
    if (!figure) return null;
    const midX = (figure.pelvis.x + figure.neckBase.x) / 2;
    const midY = (figure.pelvis.y + figure.neckBase.y) / 2 + panY;
    const span = Math.hypot(figure.neckBase.x - figure.pelvis.x, figure.neckBase.y - figure.pelvis.y);
    return { cx: midX, cy: midY, rx: span * 0.75, ry: span * 0.95 };
  }, [overlay, figures, panY]);

  const label =
    accessibilityLabel ??
    illustration?.altText ??
    'Visual in preparation for this movement.';

  /* ------------------------- palette ------------------------- */
  const muted = emphasis === 'muted';
  const art = semantic.art;
  const skin = muted ? art.bodyShade : art.skin;
  const skinFar = muted ? art.body : art.skinShade;
  const top = muted ? colors.line : art.top;
  const topFar = muted ? colors.line : art.topShade;
  const shorts = muted ? colors.lineStrong : art.shorts;
  const shoe = muted ? colors.lineStrong : art.shoe;
  const shoeFar = muted ? colors.line : art.shoeShade;
  const hairColor = muted ? colors.inkFaint : art.hair;
  const outline = muted ? colors.lineStrong : art.outline;

  /* --------------------- missing visual ---------------------- */
  if (!illustration) {
    return (
      <View
        style={[styles.container, { width, height }, style]}
        accessible
        accessibilityRole="image"
        accessibilityLabel={label}
      >
        <View style={[styles.pendingFrame, { borderRadius: Math.min(24, width * 0.09) }]}>
          <View style={styles.pendingInner}>
            <Text variant="overline" style={styles.pendingText} numberOfLines={2}>
              Visual in preparation
            </Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View
      style={[styles.container, { width, height }, style]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      importantForAccessibility="yes"
    >
      <Svg width={width} height={height} viewBox={`0 0 ${VIEW_BOX.width} ${VIEW_BOX.height}`}>
        {plate ? (
          <Rect
            x={0}
            y={0}
            width={VIEW_BOX.width}
            height={VIEW_BOX.height}
            rx={16}
            fill={muted ? 'transparent' : colors.surfaceSunken}
          />
        ) : null}
        <G transform={`translate(0, ${panY})`}>
          <G
            transform={
              mirror
                ? `translate(${VIEW_BOX.width}, 0) scale(-1, 1)`
                : undefined
            }
          >
            {placement.onFloor ? (
              <>
                <SceneFurniture context={illustration.context ?? []} muted={muted} />
                <Line
                  x1={18}
                  y1={VIEW_BOX.ground + 2}
                  x2={VIEW_BOX.width - 18}
                  y2={VIEW_BOX.ground + 2}
                  stroke={muted ? colors.line : colors.lineStrong}
                  strokeWidth={stroke.hairline}
                  strokeLinecap="round"
                />
              </>
            ) : null}

            <InstructionOverlay
              overlay={overlay}
              breath={breath}
              breathRing={breathRing}
              emphasis={emphasis}
            />

            <G>
              {/* ------- far limbs: shade tones, never a harder outline ------ */}
              <AnimatedPath
                animatedProps={legRProps}
                stroke={skinFar}
                strokeWidth={stroke.limb}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <AnimatedPath
                animatedProps={footRProps}
                stroke={shoeFar}
                strokeWidth={stroke.limb + 1}
                strokeLinecap="round"
                fill="none"
              />
              <AnimatedPath
                animatedProps={armRProps}
                stroke={skinFar}
                strokeWidth={stroke.limb}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <AnimatedCircle animatedProps={handRProps} r={3.5} fill={skinFar} />
              <FarShoulderCap point={paths.value.shoulders.R} color={topFar} />

              {/* ------------------- neck ------------------- */}
              <Neck paths={paths.value} color={skin} />

              {/* ------------- fitted top and shorts ------------- */}
              <AnimatedPath
                animatedProps={torsoProps}
                fill={top}
                stroke={outline}
                strokeWidth={stroke.strong}
                strokeLinejoin="round"
              />
              <AnimatedPath
                animatedProps={shortsProps}
                fill={shorts}
                stroke={outline}
                strokeWidth={stroke.strong}
                strokeLinejoin="round"
              />

              {/* ---------------- near limbs ---------------- */}
              <AnimatedPath
                animatedProps={legLProps}
                stroke={skin}
                strokeWidth={stroke.limb}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <AnimatedPath
                animatedProps={footLProps}
                stroke={shoe}
                strokeWidth={stroke.limb + 1}
                strokeLinecap="round"
                fill="none"
              />
              <AnimatedPath
                animatedProps={armLProps}
                stroke={skin}
                strokeWidth={stroke.limb}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <AnimatedCircle animatedProps={handLProps} r={3.5} fill={skin} />
              <NearShoulderCap point={paths.value.shoulders.L} color={top} outline={outline} />

              {/* ------------- head and hair ------------- */}
              <AnimatedCircle animatedProps={hairProps} fill={hairColor} />
              <AnimatedCircle
                animatedProps={headProps}
                fill={skin}
                stroke={outline}
                strokeWidth={stroke.strong}
              />
              {view === 'side' && !muted ? (
                <AnimatedLine
                  animatedProps={faceProps}
                  stroke={outline}
                  strokeWidth={stroke.strong}
                  strokeLinecap="round"
                />
              ) : null}
            </G>
          </G>
        </G>
      </Svg>
    </View>
  );
}

/**
 * Sleeve caps and the neck are static per-frame elements: they read their point
 * from the same shared-value driven paths object the animated props read, so
 * they re-render with the pose without needing their own animated props.
 */
function FarShoulderCap({ point, color }: { point: { x: number; y: number }; color: string }) {
  return <Circle cx={point.x} cy={point.y} r={7} fill={color} />;
}

function NearShoulderCap({
  point,
  color,
  outline: line,
}: {
  point: { x: number; y: number };
  color: string;
  outline: string;
}) {
  return <Circle cx={point.x} cy={point.y} r={7} fill={color} stroke={line} strokeWidth={stroke.strong} />;
}

function Neck({ paths, color }: { paths: FigurePaths; color: string }) {
  const head = paths.head;
  const neckBaseY = head.cy + head.r + 6;
  return (
    <Line
      x1={head.cx}
      y1={neckBaseY}
      x2={head.cx}
      y2={head.cy + head.r * 0.4}
      stroke={color}
      strokeWidth={6}
      strokeLinecap="round"
    />
  );
}

/**
 * The furniture a position leans on, drawn behind the figure. Kept as simple
 * linework so it reads as a reference, never as an illustration of its own.
 */
function SceneFurniture({ context, muted }: { context: readonly string[]; muted: boolean }) {
  const line = muted ? colors.line : colors.lineStrong;
  const fill = muted ? 'transparent' : colors.surface;
  const ground = VIEW_BOX.ground;

  return (
    <G>
      {context.includes('mat') ? (
        <Rect x={26} y={ground + 4} width={188} height={7} rx={3.5} fill={fill} stroke={line} strokeWidth={1} />
      ) : null}
      {context.includes('wall') ? (
        <Path
          d={`M226 ${ground - 152} L226 ${ground + 12}`}
          stroke={line}
          strokeWidth={2}
          strokeLinecap="round"
        />
      ) : null}
      {context.includes('chair') ? (
        <G stroke={line} strokeWidth={2} fill="none" strokeLinecap="round">
          <Path d={`M134 ${ground - 46} L214 ${ground - 46}`} />
          <Path d={`M210 ${ground - 46} L210 ${ground - 94}`} />
          <Path d={`M142 ${ground - 46} L142 ${ground + 2}`} />
          <Path d={`M206 ${ground - 46} L206 ${ground + 2}`} />
        </G>
      ) : null}
      {context.includes('block') ? (
        <Rect x={28} y={ground - 18} width={30} height={18} rx={4} fill={fill} stroke={line} strokeWidth={1} />
      ) : null}
      {context.includes('bar') ? (
        <G stroke={line} strokeWidth={2.5} fill="none" strokeLinecap="round">
          <Path d={`M76 ${ground - 196} L164 ${ground - 196}`} />
          <Path d={`M80 ${ground - 196} L80 ${ground - 212}`} />
          <Path d={`M160 ${ground - 196} L160 ${ground - 212}`} />
        </G>
      ) : null}
    </G>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingFrame: {
    flex: 1,
    alignSelf: 'stretch',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.line,
    backgroundColor: colors.surfaceSunken,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingInner: {
    paddingHorizontal: 12,
  },
  pendingText: {
    color: colors.inkFaint,
    textAlign: 'center',
  },
});
