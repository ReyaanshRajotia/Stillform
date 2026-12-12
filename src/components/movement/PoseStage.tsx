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
  View,
  type StyleProp,
  type ImageSourcePropType,
  type ViewStyle,
} from 'react-native';

import type { IllustrationSpec, Position } from '@/domain/content';
import { exerciseImageFor } from '@/content/illustrationImages';
import {
  createStyles,
  colors,
  illustrationPaper,
  layout,
  radius,
  spacing,
  useThemeScheme,
} from '@/theme';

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
  /** Frame proportion. Guide art is contained, so nothing is ever cropped. */
  aspect?: number;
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
  aspect = 4 / 5,
  style,
}: PoseStageProps) {
  const guideImage: ImageSourcePropType | null = exerciseImageFor(exerciseId);
  // Guide images are drawn on warm paper. The mat behind a contained image is
  // painted the same paper, so letterboxing is invisible. At night the whole
  // frame takes one scrim — image and mat together — so they never diverge.
  const night = useThemeScheme() === 'dark';

  return (
    <View style={[{ width }, style]}>
      <View
        style={[
          styles.plate,
          { aspectRatio: aspect },
          tone === 'plain' ? styles.platePlain : null,
          guideImage ? styles.plateIllustration : null,
        ]}
      >
        {guideImage ? (
          <View style={styles.imageFrame}>
            <Image
              source={guideImage}
              style={styles.image}
              resizeMode="contain"
              accessible
              accessibilityRole="image"
              accessibilityLabel={
                accessibilityLabel ?? illustration?.altText ?? 'Exercise guide illustration'
              }
            />
            {night ? <View style={styles.scrim} pointerEvents="none" /> : null}
          </View>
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

const styles = createStyles((c) => ({
  plate: {
    width: '100%',
    aspectRatio: 4 / 5,
    borderRadius: radius.card,
    backgroundColor: c.surfaceSunken,
    borderWidth: layout.hairline,
    borderColor: c.line,
    overflow: 'hidden',
  },
  platePlain: {
    backgroundColor: 'transparent',
    borderWidth: 0,
  },
  plateIllustration: {
    backgroundColor: illustrationPaper,
  },
  imageFrame: {
    width: '100%',
    height: '100%',
    backgroundColor: illustrationPaper,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  scrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(14, 18, 13, 0.16)',
  },
  badge: {
    position: 'absolute',
    left: spacing[3],
    bottom: spacing[2],
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[1],
    borderRadius: radius.pill,
    backgroundColor: c.sagePale,
  },
  corner: {
    position: 'absolute',
    right: spacing[3],
    top: spacing[3],
  },
  caption: {
    marginTop: spacing[2],
  },
}));
