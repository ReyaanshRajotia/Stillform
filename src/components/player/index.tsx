/**
 * Player surfaces.
 *
 * The dial displays time; it never owns it. Progress is derived from the phase
 * deadline in the store, and the ring is smoothed with a single linear
 * animation per visible second rather than a render loop. Controls use the same
 * linework icons as navigation, so every action is a shape before it is a word.
 */
import { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { PoseStage } from '@/components/movement/PoseStage';
import { Button, Card, Divider, Pill, Text } from '@/components/ui';
import {
  IconClose,
  IconPause,
  IconPlay,
  IconPlus,
  IconSkipBack,
  IconSkipForward,
} from '@/components/ui/icons';
import type { IllustrationSpec } from '@/domain/content';
import { formatClock, formatClockSpoken, type RunInterval } from '@/domain/plan';
import type { PlayerPhase } from '@/domain/player';
import { colors, layout, radius, spacing } from '@/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const DIAL = 244;
const RING = 3.5;

const PHASE_LABEL: Record<PlayerPhase, string> = {
  idle: 'Ready',
  preparing: 'Get into position',
  running: 'Hold',
  transitioning: 'Next position',
  paused: 'Paused',
  completed: 'Complete',
  abandoned: 'Ended',
};

/* -------------------------------------------------------------------------- */
/* TimerDial                                                                  */
/* -------------------------------------------------------------------------- */

export type TimerDialProps = {
  label: string;
  lateralityLabel: string | null;
  phase: PlayerPhase;
  displaySeconds: number;
  /** Full length of the current phase, in seconds. */
  phaseSeconds: number;
  /** 0..1 through the whole session. */
  sessionFraction: number;
  compact?: boolean;
};

export function TimerDial({
  label,
  lateralityLabel,
  phase,
  displaySeconds,
  phaseSeconds,
  sessionFraction,
}: TimerDialProps) {
  const fraction = phaseSeconds > 0 ? Math.min(1, Math.max(0, displaySeconds / phaseSeconds)) : 0;
  const progress = useSharedValue(fraction);

  useEffect(() => {
    progress.value = withTiming(fraction, { duration: 850, easing: Easing.linear });
  }, [fraction, progress]);

  const radiusPx = DIAL / 2 - RING;
  const circumference = 2 * Math.PI * radiusPx;

  const ringProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - progress.value),
  }));

  const spoken = `${label}. ${formatClockSpoken(displaySeconds)} remaining.`;

  return (
    <View
      style={styles.dialWrap}
      accessible
      accessibilityRole="timer"
      accessibilityLabel={spoken}
      accessibilityLiveRegion={phase === 'transitioning' ? 'polite' : 'none'}
    >
      <Svg width={DIAL} height={DIAL} viewBox={`0 0 ${DIAL} ${DIAL}`}>
        <Circle
          cx={DIAL / 2}
          cy={DIAL / 2}
          r={radiusPx}
          fill="none"
          stroke={colors.surfaceMuted}
          strokeWidth={RING}
        />
        <Circle
          cx={DIAL / 2}
          cy={DIAL / 2}
          r={radiusPx - 10}
          fill="none"
          stroke={colors.line}
          strokeWidth={1}
          opacity={0.7}
        />
        <AnimatedCircle
          cx={DIAL / 2}
          cy={DIAL / 2}
          r={radiusPx}
          fill="none"
          stroke={phase === 'paused' ? colors.lineStrong : colors.sageDeep}
          strokeWidth={RING}
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          animatedProps={ringProps}
          transform={`rotate(-90 ${DIAL / 2} ${DIAL / 2})`}
        />
      </Svg>

      <View style={styles.dialCenter} pointerEvents="none">
        <Text variant="overline">{PHASE_LABEL[phase]}</Text>
        <Text variant="timerXL" style={styles.dialTime}>
          {formatClock(displaySeconds)}
        </Text>
        <Text variant="titleS" align="center" style={styles.dialLabel}>
          {label}
        </Text>
        {lateralityLabel ? (
          <View style={styles.sideMarker}>
            {/* Side is text first; the shape is a supporting cue only. */}
            <View
              style={[
                styles.sideDot,
                { backgroundColor: lateralityLabel === 'Left' ? colors.sage : colors.inkMuted },
              ]}
            />
            <Text variant="overline" color={colors.sageDeep}>
              {lateralityLabel}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.sessionTrack} accessibilityElementsHidden>
        <View style={[styles.sessionFill, { width: `${Math.round(sessionFraction * 100)}%` }]} />
      </View>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Controls                                                                  */
/* -------------------------------------------------------------------------- */

export type PlayerControlsProps = {
  phase: PlayerPhase;
  onPause: () => void;
  onResume: () => void;
  onBack: () => void;
  onSkip: () => void;
  onAddTime: () => void;
  onEnd: () => void;
};

export function PlayerControls({
  phase,
  onPause,
  onResume,
  onBack,
  onSkip,
  onAddTime,
  onEnd,
}: PlayerControlsProps) {
  const paused = phase === 'paused';
  const primaryLabel = paused ? 'Resume session' : 'Pause session';

  return (
    <View style={styles.controls}>
      <View style={styles.controlRow}>
        <SecondaryControl
          label="Back"
          icon={<IconSkipBack size={22} color={colors.ink} />}
          onPress={onBack}
          accessibilityHint="Reopens the previous position from its start"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={primaryLabel}
          onPress={paused ? onResume : onPause}
          style={({ pressed }) => [styles.primaryControl, pressed ? { opacity: 0.9 } : null]}
        >
          {paused ? <IconPlay size={28} /> : <IconPause size={28} />}
        </Pressable>
        <SecondaryControl
          label="Skip"
          icon={<IconSkipForward size={22} color={colors.ink} />}
          onPress={onSkip}
          accessibilityHint="Moves to the next position"
        />
      </View>

      <View style={styles.controlRowSecondary}>
        <GhostControl
          label="+15 seconds"
          icon={<IconPlus size={17} color={colors.ink} />}
          onPress={onAddTime}
          accessibilityHint="Extends the current position"
        />
        <GhostControl
          label="End session"
          icon={<IconClose size={17} color={colors.inkMuted} />}
          onPress={onEnd}
          accessibilityHint="Asks for confirmation before ending"
        />
      </View>
    </View>
  );
}

function SecondaryControl({
  label,
  icon,
  onPress,
  accessibilityHint,
}: {
  label: string;
  icon: React.ReactNode;
  onPress: () => void;
  accessibilityHint: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [styles.secondaryControl, pressed ? { opacity: 0.85 } : null]}
    >
      {icon}
      <Text variant="caption" accessibilityElementsHidden>
        {label}
      </Text>
    </Pressable>
  );
}

function GhostControl({
  label,
  icon,
  onPress,
  accessibilityHint,
}: {
  label: string;
  icon: React.ReactNode;
  onPress: () => void;
  accessibilityHint: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [styles.ghostControl, pressed ? { opacity: 0.85 } : null]}
    >
      {icon}
      <Text variant="labelS">{label}</Text>
    </Pressable>
  );
}

/* -------------------------------------------------------------------------- */
/* Cues                                                                      */
/* -------------------------------------------------------------------------- */

export type CuePanelProps = {
  interval: RunInterval;
  /** Position label, e.g. "Kneeling". */
  positionLabel: string;
  equipmentLabel: string;
};

export function CuePanel({ interval, positionLabel, equipmentLabel }: CuePanelProps) {
  const exercise = interval.exercise;

  return (
    <Card variant="flat">
      <View style={styles.cueHeader}>
        <Pill label={positionLabel} tone="muted" />
        <Pill label={equipmentLabel} tone="muted" />
      </View>

      {interval.cue ? (
        <Text variant="body" color={colors.sageDeep} style={styles.cueLead}>
          {interval.cue}
        </Text>
      ) : null}

      {exercise.cadence ? <CueBlock title="Cadence" lines={[exercise.cadence]} /> : null}

      <CueBlock title="Set up" lines={exercise.setup} />
      <CueBlock title="What it should feel like" lines={[exercise.sensationCue]} />

      {exercise.breathCue ? <CueBlock title="Breath" lines={[exercise.breathCue]} /> : null}

      <CueBlock title="Avoid" lines={exercise.avoid} tone="caution" />

      {exercise.modification ? (
        <CueBlock title="Modify" lines={[exercise.modification]} tone="caution" />
      ) : null}
    </Card>
  );
}

function CueBlock({
  title,
  lines,
  tone = 'neutral',
}: {
  title: string;
  lines: string[];
  tone?: 'neutral' | 'caution';
}) {
  return (
    <View style={styles.cueBlock}>
      <Text variant="overline" color={tone === 'caution' ? colors.warmClay : colors.inkMuted}>
        {title}
      </Text>
      {lines.map((line) => (
        <Text
          key={line}
          variant="bodyS"
          color={tone === 'caution' ? colors.warmClay : colors.ink}
        >
          {line}
        </Text>
      ))}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Next up                                                                    */
/* -------------------------------------------------------------------------- */

export type NextUpProps = {
  next: RunInterval | null;
  illustration: IllustrationSpec | null;
  label: string;
};

export function NextUp({ next, illustration, label }: NextUpProps) {
  if (!next) {
    return (
      <Card variant="flat">
        <Text variant="overline">Next up</Text>
        <Text variant="bodyS" color={colors.inkMuted}>
          This is the last position. Finish gently.
        </Text>
      </Card>
    );
  }

  return (
    <Card variant="flat">
      <Text variant="overline">Next up</Text>
      <Divider style={styles.nextDivider} />
      <View style={styles.nextRow}>
        <PoseStage
          illustration={illustration}
          exerciseId={next.exercise.id}
          position={next.exercise.position}
          width={58}
          tone="plain"
          accessibilityLabel={illustration?.altText ?? 'Next position'}
        />
        <View style={styles.nextText}>
          <Text variant="titleS">{next.exercise.title}</Text>
          <Text variant="caption">
            {label} · {formatClock(next.durationSeconds)}
          </Text>
        </View>
      </View>
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/* End confirmation                                                           */
/* -------------------------------------------------------------------------- */

export function EndSessionPrompt({
  visible,
  onKeepGoing,
  onEnd,
}: {
  visible: boolean;
  onKeepGoing: () => void;
  onEnd: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onKeepGoing}>
      <View style={styles.endBackdrop}>
        <View style={styles.endSheet} accessibilityViewIsModal>
          <Text variant="overline">End session?</Text>
          <Text variant="displayS" style={styles.endTitle}>
            Everything you have done is kept
          </Text>
          <Text variant="bodyS" color={colors.inkMuted}>
            Your completed positions are saved to history. You can pick this session up again from
            Today.
          </Text>
          <View style={styles.endActions}>
            <Button label="Keep going" onPress={onKeepGoing} style={styles.endKeepGoing} />
            <Button label="End session" variant="ghost" onPress={onEnd} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  dialWrap: {
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing[4],
  },
  dialCenter: {
    position: 'absolute',
    alignItems: 'center',
    paddingHorizontal: spacing[10],
  },
  dialTime: {
    marginVertical: spacing[1],
  },
  dialLabel: {
    maxWidth: 170,
  },
  sideMarker: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    marginTop: spacing[2],
  },
  sideDot: {
    width: 8,
    height: 8,
    borderRadius: radius.circle,
  },
  sessionTrack: {
    position: 'absolute',
    bottom: 0,
    height: 2,
    width: DIAL - 40,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  sessionFill: {
    height: 2,
    backgroundColor: colors.sage,
  },
  controls: {
    gap: spacing[2],
    alignItems: 'center',
  },
  controlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[8],
  },
  controlRowSecondary: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing[3],
    marginTop: spacing[2],
  },
  primaryControl: {
    width: layout.primaryTouchTarget,
    height: layout.primaryTouchTarget,
    borderRadius: radius.circle,
    backgroundColor: colors.sageDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryControl: {
    minWidth: layout.minTouchTarget,
    minHeight: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  ghostControl: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    minHeight: layout.minTouchTarget,
    minWidth: layout.minTouchTarget,
    paddingHorizontal: spacing[4],
    borderRadius: radius.pill,
    borderWidth: layout.hairline,
    borderColor: colors.line,
  },
  cueHeader: {
    flexDirection: 'row',
    gap: spacing[2],
    marginBottom: spacing[3],
  },
  cueLead: {
    marginBottom: spacing[3],
  },
  cueBlock: {
    marginBottom: spacing[4],
    gap: 2,
  },
  nextDivider: {
    marginVertical: spacing[3],
  },
  nextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[4],
  },
  nextText: {
    flex: 1,
    gap: 2,
  },
  endBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(38, 50, 42, 0.32)',
    justifyContent: 'flex-end',
  },
  endSheet: {
    backgroundColor: colors.surfaceRaised,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    padding: spacing[6],
    paddingBottom: spacing[8],
    gap: spacing[2],
  },
  endTitle: {
    marginTop: spacing[1],
    marginBottom: spacing[1],
  },
  endActions: {
    marginTop: spacing[4],
    gap: spacing[2],
    alignItems: 'center',
  },
  endKeepGoing: {
    alignSelf: 'stretch',
  },
});
