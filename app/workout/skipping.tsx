/**
 * Skipping setup.
 *
 * The skipping session has no fixed shape: the user sets the work time, the rest
 * between sets and how many sets, sees the exact total that adds up to, and then
 * starts. The same numbers are what the builder and the preview use, so what is
 * shown is what runs.
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  BackButton,
  Button,
  Card,
  Screen,
  SectionHeading,
  Text,
} from '@/components/ui';
import { exerciseById } from '@/content/catalog';
import { formatClock, formatDurationHuman } from '@/domain/plan';
import {
  DEFAULT_SKIPPING,
  SKIPPING_LIMITS,
  buildSkippingPlan,
  skippingSeconds,
  type SkippingSettings,
} from '@/domain/workout';
import { startRun } from '@/services/sessionRunService';
import { createStyles, colors, layout, radius, spacing } from '@/theme';

export default function SkippingSetupScreen() {
  const router = useRouter();
  // Entering from the player's completion screen passes the previous settings
  // back so a repeat session does not have to be rebuilt from scratch.
  const params = useLocalSearchParams<{
    work?: string;
    rest?: string;
    rounds?: string;
  }>();
  const [settings, setSettings] = useState<SkippingSettings>(() => ({
    workSeconds: clamp(Number(params.work) || DEFAULT_SKIPPING.workSeconds, SKIPPING_LIMITS.workSeconds),
    restSeconds: clamp(Number(params.rest) || DEFAULT_SKIPPING.restSeconds, {
      ...SKIPPING_LIMITS.restSeconds,
      min: 0,
    }),
    rounds: clamp(Number(params.rounds) || DEFAULT_SKIPPING.rounds, SKIPPING_LIMITS.rounds),
  }));
  const [starting, setStarting] = useState(false);

  const totalSeconds = skippingSeconds(settings);
  const workSeconds = settings.rounds * settings.workSeconds;

  const begin = async () => {
    setStarting(true);
    try {
      const plan = buildSkippingPlan(settings, exerciseById);
      const runId = await startRun(plan);
      router.replace(`/player/${encodeURIComponent(runId)}`);
    } finally {
      setStarting(false);
    }
  };

  return (
    <Screen>
      <BackButton />

      <Text variant="overline">Build your own sets</Text>
      <Text variant="displayXL" style={styles.title}>
        Skipping
      </Text>
      <Text variant="bodyS" color={colors.inkMuted}>
        Set the work time, the rest between sets and how many sets you want. The session queues them
        exactly as chosen.
      </Text>

      <SectionHeading title="Your session" />
      <Card padding={0}>
        <Stepper
          label="Work"
          hint="Each skipping set"
          value={settings.workSeconds}
          suffix="sec"
          limits={SKIPPING_LIMITS.workSeconds}
          onChange={(workSeconds) => setSettings((current) => ({ ...current, workSeconds }))}
        />
        <Stepper
          label="Rest"
          hint="Between sets — set this to zero for continuous skipping"
          value={settings.restSeconds}
          suffix="sec"
          limits={{ ...SKIPPING_LIMITS.restSeconds, min: 0 }}
          onChange={(restSeconds) => setSettings((current) => ({ ...current, restSeconds }))}
        />
        <Stepper
          label="Sets"
          hint="How many work sets to complete"
          value={settings.rounds}
          suffix=""
          limits={SKIPPING_LIMITS.rounds}
          onChange={(rounds) => setSettings((current) => ({ ...current, rounds }))}
          last
        />
      </Card>

      <SectionHeading title="What that makes" />
      <Card variant="flat">
        <View style={styles.summaryRow}>
          <Text variant="bodyS">Total time</Text>
          <Text variant="titleS">{formatClock(totalSeconds)}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text variant="bodyS">Time skipping</Text>
          <Text variant="labelS">{formatDurationHuman(workSeconds)}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text variant="bodyS">Sets</Text>
          <Text variant="labelS">
            {settings.rounds} × {settings.workSeconds}s
            {settings.restSeconds > 0 ? ` with ${settings.restSeconds}s rest` : ', no rest'}
          </Text>
        </View>
        <Text variant="caption" color={colors.inkFaint} style={styles.note}>
          {settings.restSeconds > 0
            ? 'No rest is added after the final set.'
            : 'Continuous skipping: the next set begins straight away.'}
        </Text>
      </Card>

      <Button
        label="Begin skipping"
        hint={`${formatDurationHuman(totalSeconds)} including rests`}
        loading={starting}
        onPress={begin}
        style={styles.begin}
      />
      <Text variant="caption" color={colors.inkFaint}>
        You can pause, skip, add 15 seconds or end at any point.
      </Text>
    </Screen>
  );
}

function clamp(
  value: number,
  limits: { min: number; max: number; step: number },
): number {
  if (!Number.isFinite(value)) return limits.min;
  const stepped = Math.round(value / limits.step) * limits.step;
  return Math.min(limits.max, Math.max(limits.min, stepped));
}

function Stepper({
  label,
  hint,
  value,
  suffix,
  limits,
  onChange,
  last = false,
}: {
  label: string;
  hint: string;
  value: number;
  suffix: string;
  limits: { min: number; max: number; step: number };
  onChange: (next: number) => void;
  last?: boolean;
}) {
  const change = (delta: number) => onChange(clamp(value + delta, limits));
  const canDecrease = value > limits.min;
  const canIncrease = value < limits.max;

  return (
    <View style={[styles.stepRow, last ? styles.stepRowLast : null]}>
      <View style={styles.stepText}>
        <Text variant="titleS">{label}</Text>
        <Text variant="caption">{hint}</Text>
      </View>
      <View style={styles.counterRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${label.toLowerCase()}`}
          accessibilityState={{ disabled: !canDecrease }}
          disabled={!canDecrease}
          onPress={() => change(-limits.step)}
          style={({ pressed }) => [
            styles.counterButton,
            !canDecrease ? styles.counterDisabled : null,
            pressed ? { opacity: 0.7 } : null,
          ]}
        >
          <Text variant="titleS">−</Text>
        </Pressable>
        <View style={styles.counterValue}>
          <Text variant="titleS">{`${value}${suffix ? ` ${suffix}` : ''}`}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Increase ${label.toLowerCase()}`}
          accessibilityState={{ disabled: !canIncrease }}
          disabled={!canIncrease}
          onPress={() => change(limits.step)}
          style={({ pressed }) => [
            styles.counterButton,
            !canIncrease ? styles.counterDisabled : null,
            pressed ? { opacity: 0.7 } : null,
          ]}
        >
          <Text variant="titleS">+</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = createStyles((c) => ({
  title: {
    marginTop: spacing[1],
    marginBottom: spacing[3],
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[4],
    paddingHorizontal: spacing[5],
    paddingVertical: spacing[4],
    minHeight: layout.minTouchTarget,
    borderBottomWidth: layout.hairline,
    borderBottomColor: c.line,
  },
  stepRowLast: {
    borderBottomWidth: 0,
  },
  stepText: {
    flex: 1,
    gap: 2,
  },
  counterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  counterButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.circle,
    borderWidth: layout.hairline,
    borderColor: c.line,
    backgroundColor: c.surface,
  },
  counterDisabled: {
    opacity: 0.35,
  },
  counterValue: {
    minWidth: 68,
    alignItems: 'center',
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[3],
    paddingVertical: spacing[2],
  },
  note: {
    marginTop: spacing[2],
  },
  begin: {
    marginTop: spacing[6],
    marginBottom: spacing[3],
  },
}));
