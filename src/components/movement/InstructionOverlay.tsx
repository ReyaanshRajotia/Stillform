/**
 * Instructional overlays.
 *
 * Motion is only ever added when it teaches the movement: a directional arc, a
 * point of contact, or a breath ring. Everything here is decoration on top of a
 * pose that is already legible without it.
 */
import Animated, { type SharedValue, useAnimatedProps } from 'react-native-reanimated';
import { Circle, Ellipse, G, Path } from 'react-native-svg';

import type { Keyframe } from '@/domain/content';
import { colors, stroke } from '@/theme';

const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);

export type Overlay = NonNullable<Keyframe['overlay']>;

export type BreathRing = { cx: number; cy: number; rx: number; ry: number };

export type InstructionOverlayProps = {
  overlay: Overlay | null;
  /** Breath pulse, 0..1, driven by the canvas. */
  breath: SharedValue<number>;
  breathRing: BreathRing | null;
  emphasis: 'full' | 'muted';
};

/** Quadratic arc from the first point toward the second, bulging to one side. */
export function arcPath(
  from: readonly [number, number],
  to: readonly [number, number],
  bulge = 0.22,
): string {
  const [x1, y1] = from;
  const [x2, y2] = to;
  const midX = (x1 + x2) / 2;
  const midY = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const controlX = midX - dy * bulge;
  const controlY = midY + dx * bulge;
  return `M${x1} ${y1} Q${controlX} ${controlY} ${x2} ${y2}`;
}

/** Arrowhead at the end of the movement arc. */
function arrowHead(from: readonly [number, number], to: readonly [number, number]): string {
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const size = 7;
  const left = [to[0] - size * Math.cos(angle - 0.5), to[1] - size * Math.sin(angle - 0.5)];
  const right = [to[0] - size * Math.cos(angle + 0.5), to[1] - size * Math.sin(angle + 0.5)];
  return `M${left[0]} ${left[1]} L${to[0]} ${to[1]} L${right[0]} ${right[1]}`;
}

export function InstructionOverlay({
  overlay,
  breath,
  breathRing,
  emphasis,
}: InstructionOverlayProps) {
  const animatedRing = useAnimatedProps(() => {
    const scale = 1 + breath.value * 0.06;
    return {
      rx: (breathRing?.rx ?? 0) * scale,
      ry: (breathRing?.ry ?? 0) * scale,
      opacity: 0.18 + breath.value * 0.4,
    };
  }, [breathRing]);

  if (!overlay) return null;

  const muted = emphasis === 'muted';
  const opacity = muted ? 0.5 : 1;
  const arcColor = muted ? colors.line : colors.sage;

  return (
    <G opacity={opacity}>
      {overlay.breath && breathRing ? (
        <AnimatedEllipse
          cx={breathRing.cx}
          cy={breathRing.cy}
          animatedProps={animatedRing}
          fill="none"
          stroke={colors.sage}
          strokeWidth={stroke.hairline}
        />
      ) : null}

      {overlay.arc ? (
        <>
          <Path
            d={arcPath([overlay.arc[0], overlay.arc[1]], [overlay.arc[2], overlay.arc[3]])}
            stroke={arcColor}
            strokeWidth={stroke.guide}
            strokeLinecap="round"
            fill="none"
            strokeDasharray="1 6"
          />
          <Path
            d={arrowHead([overlay.arc[0], overlay.arc[1]], [overlay.arc[2], overlay.arc[3]])}
            stroke={arcColor}
            strokeWidth={stroke.guide}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </>
      ) : null}

      {overlay.contact ? (
        <G>
          <Circle
            cx={overlay.contact[0]}
            cy={overlay.contact[1]}
            r={5}
            fill="none"
            stroke={muted ? colors.line : colors.sage}
            strokeWidth={stroke.guide}
          />
          <Circle
            cx={overlay.contact[0]}
            cy={overlay.contact[1]}
            r={1.6}
            fill={muted ? colors.line : colors.sage}
          />
        </G>
      ) : null}
    </G>
  );
}
