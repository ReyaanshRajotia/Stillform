/**
 * PoseStage — the framed presentation of a movement.
 *
 * One component decides how an illustration is presented everywhere: an inset
 * beige plate with a hairline border, optional corner ticks, an optional state
 * badge (a side, a phase) and an optional caption. Lists, the movement detail
 * and the session player all use it, so the artwork cannot drift between
 * surfaces — and so a screen never hand-rolls a width and a margin.
 */
import type { ReactNode } from 'react';
import {
  Image,
  StyleSheet,
  View,
  type StyleProp,
  type ImageSourcePropType,
  type ViewStyle,
} from 'react-native';

import type { IllustrationSpec, Position } from '@/domain/content';
import { exerciseImageFor } from '@/content/illustrationImages';
import { colors, layout, radius, spacing } from '@/theme';

import { PoseCanvas } from './PoseCanvas';
import { Text } from '../ui';

export type PoseStageProps = {
  illustration: IllustrationSpec | null;
  /** Used to prefer the exercise's detailed guide image over the vector rig. */
  exerciseId?: string | null;
  position?: Position;
  width: number;
  /** Loops the movement. Lists keep this off: one still pose per row. */
  animate?: boolean;
  /** Small state label inside the plate, e.g. "Left" or "Get into position". */
  badge?: string | null;
  /** Supporting line under the plate. */
  caption?: string | null;
  /** Rendered over the plate's top-right corner — a count, a phase. */
  corner?: ReactNode;
  /** Flips the pose horizontally (right-side intervals reuse the left pose). */
  mirror?: boolean;
  accessibilityLabel?: string;
  /** `plain` drops the plate for use inside an existing surface. */
  tone?: 'plate' | 'plain';
  style?: StyleProp<ViewStyle>;
};

export function PoseStage({
  illustration,
  exerciseId,
  position = 'floor',
  width,
  animate = false,
  badge,
  caption,
  corner,
  mirror = false,
  accessibilityLabel,
  tone = 'plate',
  style,
}: PoseStageProps) {
  const guideImage: ImageSourcePropType | null = exerciseImageFor(exerciseId);

  return (
    <View style={[{ width }, style]}>
      <View
        style={[
          styles.plate,
          tone === 'plain' ? styles.platePlain : null,
        ]}
      >
        {guideImage ? (
          <Image
            source={guideImage}
            style={{ width, height: Math.round(width * 1.25) }}
            resizeMode="cover"
            accessible
            accessibilityRole="image"
            accessibilityLabel={
              accessibilityLabel ?? illustration?.altText ?? 'Exercise guide illustration'
            }
          />
        ) : (
          <PoseCanvas
            illustration={illustration}
            position={position}
            width={width}
            animate={animate}
            plate={false}
            mirror={mirror}
            accessibilityLabel={accessibilityLabel}
          />
        )}

        {badge ? (
          <View style={styles.badge}>
            <Text variant="overline" color={colors.sageDeep} numberOfLines={1}>
              {badge}
            </Text>
          </View>
        ) : null}

        {corner ? <View style={styles.corner}>{corner}</View> : null}
      </View>

      {caption ? (
        <Text variant="caption" color={colors.inkFaint} style={styles.caption} align="center">
          {caption}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  plate: {
    borderRadius: radius.card,
    backgroundColor: colors.surfaceSunken,
    borderWidth: layout.hairline,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  platePlain: {
    backgroundColor: 'transparent',
    borderWidth: 0,
  },
  badge: {
    position: 'absolute',
    left: spacing[3],
    bottom: spacing[2],
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[1],
    borderRadius: radius.pill,
    backgroundColor: colors.sagePale,
  },
  corner: {
    position: 'absolute',
    right: spacing[3],
    top: spacing[3],
  },
  caption: {
    marginTop: spacing[2],
  },
});
