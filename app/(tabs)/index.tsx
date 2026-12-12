/**
 * Today — the editorial front page of the practice.
 *
 * One suggestion for the hour opens the screen; the enrolled program and any
 * interrupted session sit beside each other beneath it; the seven intents read
 * as illustrated tiles, so the choice is made by looking at a body rather than
 * reading a list. Everything is bundled, so the screen is complete offline.
 */
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Pressable,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { PoseStage } from '@/components/movement/PoseStage';
import { openingPose } from '@/components/session';
import { Button, Reveal, Screen, Text } from '@/components/ui';
import { IconArrowRight, IconBreath, IconChevron, IconLeaf, IconPlay } from '@/components/ui/icons';
import { publishedSessions, sessionById, sessionPlans } from '@/content/catalog';
import { intentById, sessionIntents, type SessionIntent } from '@/content/intents';
import { formatDurationHuman, type BuiltSessionPlan } from '@/domain/plan';
import type { IllustrationSpec, Position } from '@/domain/content';
import { findResumableRun, type PersistedRun } from '@/db/runRepository';
import type { YogaProgramId, YogaProgramState, YogaRecommendation } from '@/domain/yoga';
import { lastPracticedLabel, loadProgress } from '@/services/progressService';
import { loadEnrollments } from '@/services/yogaService';
import {
  colors,
  createStyles,
  illustrationPaper,
  layout,
  radius,
  shadowFor,
  spacing,
  useThemeScheme,
} from '@/theme';

/** The order the intents are laid out in: six tiles, then one wide anchor. */
const INTENT_ORDER = [
  'after-waking',
  'open-hips',
  'desk-day',
  'before-bed',
  'after-a-run',
  'spine-care',
  'move-better',
] as const;

/** The framed art column in the hero. Its height follows the 4:5 plate. */
const HERO_ART_WIDTH = 96;

function greeting(hour: number): string {
  if (hour < 5) return 'Still awake.';
  if (hour < 12) return 'Good morning.';
  if (hour < 18) return 'Good afternoon.';
  return 'Good evening.';
}

/** The intent that fits the hour, so the greeting and the suggestion agree. */
function suggestedIntent(hour: number): SessionIntent | null {
  const id =
    hour < 5
      ? 'before-bed'
      : hour < 12
        ? 'after-waking'
        : hour < 17
          ? 'desk-day'
          : hour < 21
            ? 'move-better'
            : 'before-bed';
  return intentById.get(id) ?? sessionIntents[0] ?? null;
}

type YogaEnrollment = {
  programId: YogaProgramId;
  title: string;
  subtitle: string;
  state: YogaProgramState;
  recommendation: YogaRecommendation;
};

export default function TodayScreen() {
  const router = useRouter();
  // Subscribe to the active scheme so this screen repaints when the user
  // changes theme, even while it sits mounted behind another tab.
  useThemeScheme();
  const [resumable, setResumable] = useState<PersistedRun | null>(null);
  const [lastPractised, setLastPractised] = useState<string | null>(null);
  const [yoga, setYoga] = useState<YogaEnrollment | null>(null);

  useEffect(() => {
    let mounted = true;
    findResumableRun()
      .then((run) => {
        if (mounted) setResumable(run);
      })
      .catch(() => undefined);
    loadProgress()
      .then((progress) => {
        if (mounted) setLastPractised(lastPracticedLabel(progress.lastPracticedUtc));
      })
      .catch(() => undefined);
    // The enrolled program is the one persistent card on Today, because a
    // sequence is the whole point of it: the next day should be waiting.
    loadEnrollments()
      .then((rows) => {
        const first = rows[0];
        if (mounted && first) {
          setYoga({
            programId: first.program.id,
            title: first.program.title,
            subtitle: first.program.subtitle,
            state: first.state,
            recommendation: first.recommendation,
          });
        }
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, []);

  const hour = new Date().getHours();
  const suggestion = suggestedIntent(hour);
  const suggestionPlan = suggestion ? sessionPlans.get(suggestion.sessionId) : undefined;
  const suggestionSession = suggestion ? sessionById.get(suggestion.sessionId) : undefined;

  const orderedIntents = INTENT_ORDER.map((id) =>
    sessionIntents.find((intent) => intent.id === id),
  ).filter((intent): intent is SessionIntent => Boolean(intent));
  const featuredIntent = orderedIntents[orderedIntents.length - 1] ?? null;
  const gridIntents = orderedIntents.slice(0, -1);
  const intentRows: SessionIntent[][] = [];
  for (let i = 0; i < gridIntents.length; i += 2) {
    intentRows.push(gridIntents.slice(i, i + 2));
  }

  const downshift = sessionPlans.get('deep-exhale');
  const dateLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  return (
    <Screen contentStyle={styles.content}>
      <Reveal>
        <View style={styles.topBar}>
          <View style={styles.topBarLeft}>
            <IconLeaf size={20} />
            <Text variant="overline">{dateLabel}</Text>
          </View>
          {lastPractised ? (
            <Text
              variant="caption"
              color={colors.inkMuted}
              numberOfLines={1}
              style={styles.topBarNote}
            >
              {lastPractised}
            </Text>
          ) : null}
        </View>
      </Reveal>

      {suggestion && suggestionPlan && suggestionSession ? (
        <Reveal index={1}>
          <HeroCard
            built={suggestionPlan}
            title={suggestionSession.title}
            blurb={suggestion.blurb}
            greeting={greeting(hour)}
            onPress={() => router.push(`/session/${suggestion.sessionId}`)}
          />
        </Reveal>
      ) : null}

      {yoga || resumable ? (
        <Reveal index={2}>
          <View style={styles.bento}>
            {yoga ? (
              <ProgramTile
                enrollment={yoga}
                onPress={() => router.push(`/yoga/${yoga.programId}`)}
              />
            ) : null}
            {resumable ? (
              <ResumeTile
                run={resumable}
                onPress={() => router.push(`/player/${encodeURIComponent(resumable.id)}`)}
              />
            ) : null}
          </View>
        </Reveal>
      ) : null}

      <Reveal index={3}>
        <Text variant="overline" style={styles.sectionHeading}>
          What does the body need?
        </Text>
      </Reveal>

      {intentRows.map((row, rowIndex) => (
        <Reveal key={row[0]?.id ?? rowIndex} index={4 + rowIndex}>
          <View style={styles.intentRow}>
            {row.map((intent) => (
              <IntentTile key={intent.id} intent={intent} />
            ))}
          </View>
        </Reveal>
      ))}

      {featuredIntent ? (
        <Reveal index={7}>
          <FeaturedIntent intent={featuredIntent} />
        </Reveal>
      ) : null}

      {downshift ? (
        <Reveal index={8}>
          <BreathStrip built={downshift} />
        </Reveal>
      ) : null}

      <Reveal index={9}>
        <View style={styles.footer}>
          <Button
            label={`Browse all ${publishedSessions.length} sessions`}
            variant="secondary"
            onPress={() => router.push('/sessions')}
          />
          <Text variant="caption" color={colors.inkMuted} align="center">
            Offline by default. No account, no streaks, no telemetry.
          </Text>
        </View>
      </Reveal>
    </Screen>
  );
}

/* -------------------------------------------------------------------------- */
/* Artwork                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * The guide illustration inside a 4:5 frame. `PoseStage` already knows how to
 * present a movement, so this only supplies the measured width — the artwork
 * itself is always contained, never cropped.
 */
function Artwork({
  exerciseId,
  illustration,
  position,
  label,
  style,
  aspect = 1,
}: {
  exerciseId: string | null;
  illustration: IllustrationSpec | null;
  position: Position;
  label?: string;
  style?: StyleProp<ViewStyle>;
  aspect?: number;
}) {
  const [width, setWidth] = useState(0);

  return (
    <View
      style={[styles.artwork, { aspectRatio: aspect }, style]}
      onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))}
    >
      {width > 0 ? (
        <PoseStage
          illustration={illustration}
          exerciseId={exerciseId}
          position={position}
          width={width}
          tone="plain"
          aspect={aspect}
          accessibilityLabel={label}
        />
      ) : null}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Hero                                                                       */
/* -------------------------------------------------------------------------- */

function HeroCard({
  built,
  title,
  blurb,
  greeting: salutation,
  onPress,
}: {
  built: BuiltSessionPlan;
  title: string;
  blurb: string;
  greeting: string;
  onPress: () => void;
}) {
  const pose = openingPose(built);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${title}`}
      accessibilityHint={blurb}
      onPress={onPress}
      style={({ pressed }) => [styles.heroCard, pressed ? styles.pressed : null]}
    >
      <View style={styles.heroMain}>
        <View style={styles.heroText}>
          <Text variant="overline" color={colors.sageDeep}>
            Suggested for the hour
          </Text>
          <Text variant="display" numberOfLines={2}>
            {salutation}
          </Text>
          <Text variant="bodyS" color={colors.inkMuted} numberOfLines={3}>
            {blurb}
          </Text>
        </View>

        <View style={styles.heroArt}>
          <PoseStage
            illustration={pose.illustration}
            exerciseId={pose.exerciseId}
            position={pose.position}
            width={HERO_ART_WIDTH}
            tone="plain"
            accessibilityLabel={pose.illustration?.altText ?? title}
          />
        </View>
      </View>

      <View style={styles.heroFooter}>
        <View style={styles.heroMeta}>
          <Text variant="titleS" numberOfLines={1}>
            {title}
          </Text>
          <Text variant="caption" color={colors.inkMuted} style={styles.numeric}>
            {formatDurationHuman(built.plan.wallClockSeconds)}
          </Text>
        </View>
        <View style={styles.openPill} pointerEvents="none">
          <Text variant="label" color={colors.inkOnDark} numberOfLines={1}>
            Open
          </Text>
          <IconArrowRight size={16} color={colors.inkOnDark} />
        </View>
      </View>
    </Pressable>
  );
}

/* -------------------------------------------------------------------------- */
/* Bento: enrolled program + interrupted session                              */
/* -------------------------------------------------------------------------- */

function ProgramTile({
  enrollment,
  onPress,
}: {
  enrollment: YogaEnrollment;
  onPress: () => void;
}) {
  const day = enrollment.recommendation.dayNumber;
  const progress = `${Math.min(100, Math.round((day / 30) * 100))}%` as const;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Continue ${enrollment.title}, day ${day} of 30`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        styles.programTile,
        pressed ? styles.pressed : null,
      ]}
    >
      <View>
        <Text variant="overline" color={colors.sageDeep} numberOfLines={1}>
          Day {day} of 30
        </Text>
        <Text variant="displayS" style={styles.tileTitle} numberOfLines={2}>
          {enrollment.title}
        </Text>
      </View>

      <View style={styles.tileBottom}>
        <View style={styles.progressTrack} accessibilityElementsHidden>
          <View style={[styles.progressFill, { width: progress }]} />
        </View>
        <View style={styles.tileButton} pointerEvents="none">
          <Text variant="labelS" color={colors.inkOnDark} numberOfLines={1}>
            Continue
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

function ResumeTile({ run, onPress }: { run: PersistedRun; onPress: () => void }) {
  const interval = run.planSnapshot.intervals[run.currentIntervalIndex];
  const remaining = Math.round(
    Math.max(0, run.phaseRemainingMsAtPause ?? run.phaseDurationMs) / 1000,
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Resume ${run.planSnapshot.title}`}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, styles.resumeTile, pressed ? styles.pressed : null]}
    >
      <View>
        <Text variant="overline" numberOfLines={1}>
          In progress
        </Text>
        <Text variant="displayS" style={styles.tileTitle} numberOfLines={2}>
          {run.planSnapshot.title}
        </Text>
        <Text
          variant="caption"
          color={colors.inkMuted}
          numberOfLines={1}
          style={[styles.numeric, styles.resumeMeta]}
        >
          {remaining}s left
        </Text>
      </View>

      <View style={styles.resumeBottom}>
        <Text variant="labelS" color={colors.sageDeep} numberOfLines={1}>
          Resume
        </Text>
        <View style={styles.playButton} pointerEvents="none">
          <IconPlay size={14} color={colors.sageDeep} />
        </View>
      </View>
    </Pressable>
  );
}

/* -------------------------------------------------------------------------- */
/* Intents                                                                    */
/* -------------------------------------------------------------------------- */

function IntentTile({ intent }: { intent: SessionIntent }) {
  const router = useRouter();
  const built = sessionPlans.get(intent.sessionId);
  if (!built) return null;
  const pose = openingPose(built);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={intent.label}
      accessibilityHint={intent.blurb}
      onPress={() => router.push(`/session/${intent.sessionId}?intent=${intent.id}`)}
      style={({ pressed }) => [styles.intentTile, pressed ? styles.pressed : null]}
    >
      <Artwork
        exerciseId={pose.exerciseId}
        illustration={pose.illustration}
        position={pose.position}
        label={pose.illustration?.altText ?? intent.label}
      />
      <View style={styles.intentText}>
        <Text variant="titleS" numberOfLines={1}>
          {intent.label}
        </Text>
        <Text variant="caption" color={colors.inkMuted} numberOfLines={1} style={styles.numeric}>
          {formatDurationHuman(built.plan.wallClockSeconds)}
        </Text>
      </View>
    </Pressable>
  );
}

/** The seventh intent, laid wide so the grid closes on a full-width anchor. */
function FeaturedIntent({ intent }: { intent: SessionIntent }) {
  const router = useRouter();
  const built = sessionPlans.get(intent.sessionId);
  if (!built) return null;
  const pose = openingPose(built);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={intent.label}
      accessibilityHint={intent.blurb}
      onPress={() => router.push(`/session/${intent.sessionId}?intent=${intent.id}`)}
      style={({ pressed }) => [styles.featured, pressed ? styles.pressed : null]}
    >
      <Artwork
        exerciseId={pose.exerciseId}
        illustration={pose.illustration}
        position={pose.position}
        label={pose.illustration?.altText ?? intent.label}
        style={styles.featuredArt}
      />
      <View style={styles.featuredText}>
        <Text variant="titleS" numberOfLines={1}>
          {intent.label}
        </Text>
      </View>
      <View style={styles.featuredMeta}>
        <Text variant="caption" color={colors.sageDeep} style={styles.numeric}>
          {formatDurationHuman(built.plan.wallClockSeconds)}
        </Text>
        <IconChevron size={18} color={colors.inkFaint} />
      </View>
    </Pressable>
  );
}

/* -------------------------------------------------------------------------- */
/* Breath strip                                                               */
/* -------------------------------------------------------------------------- */

function BreathStrip({ built }: { built: BuiltSessionPlan }) {
  const router = useRouter();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${built.plan.title}`}
      onPress={() => router.push(`/session/${built.plan.sessionId}`)}
      style={({ pressed }) => [styles.breath, pressed ? styles.pressed : null]}
    >
      <View style={styles.breathText}>
        <Text variant="overline" numberOfLines={1}>
          Quiet downshift
        </Text>
        <Text variant="displayS" style={styles.breathTitle} numberOfLines={2}>
          {built.plan.title}
        </Text>
        <Text variant="caption" color={colors.inkMuted} style={styles.numeric}>
          {formatDurationHuman(built.plan.wallClockSeconds)}
        </Text>
      </View>
      <IconBreath size={72} color={colors.sage} />
    </Pressable>
  );
}

const styles = createStyles((c, scheme) => ({
  content: {
    gap: spacing[6],
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[3],
    minHeight: 28,
  },
  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    flexShrink: 0,
  },
  topBarNote: {
    flexShrink: 1,
    textAlign: 'right',
  },
  pressed: {
    opacity: 0.94,
  },
  numeric: {
    fontVariant: ['tabular-nums'],
  },

  /* Hero */
  heroCard: {
    backgroundColor: c.surface,
    borderRadius: radius.card,
    borderWidth: layout.hairline,
    borderColor: c.line,
    padding: spacing[5],
    gap: spacing[4],
    ...shadowFor(scheme).card,
  },
  heroMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[4],
  },
  heroText: {
    flex: 1,
    minWidth: 0,
    gap: spacing[1],
  },
  heroArt: {
    width: HERO_ART_WIDTH,
    flexShrink: 0,
  },
  heroFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingTop: spacing[4],
    borderTopWidth: layout.hairline,
    borderTopColor: c.line,
  },
  heroMeta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  openPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    gap: spacing[2],
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing[4],
    borderRadius: radius.pill,
    backgroundColor: c.sageDeep,
  },

  /* Bento */
  bento: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: spacing[3],
  },
  tile: {
    flex: 1,
    minHeight: 152,
    borderRadius: radius.card,
    borderWidth: layout.hairline,
    padding: spacing[4],
    justifyContent: 'space-between',
    gap: spacing[3],
  },
  programTile: {
    backgroundColor: c.sageTint,
    borderColor: c.sage,
  },
  resumeTile: {
    backgroundColor: c.surfaceSunken,
    borderColor: c.line,
  },
  tileTitle: {
    marginTop: spacing[1],
  },
  tileBottom: {
    gap: spacing[2],
  },
  progressTrack: {
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: c.surface,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: c.sageDeep,
  },
  tileButton: {
    minHeight: 36,
    borderRadius: radius.pill,
    backgroundColor: c.sageDeep,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[3],
  },
  resumeMeta: {
    marginTop: spacing[1],
  },
  resumeBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[2],
  },
  playButton: {
    width: 36,
    height: 36,
    borderRadius: radius.circle,
    backgroundColor: c.surface,
    borderWidth: layout.hairline,
    borderColor: c.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Intents */
  sectionHeading: {
    marginTop: spacing[2],
  },
  intentRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: spacing[3],
  },
  intentTile: {
    flex: 1,
    backgroundColor: c.surface,
    borderRadius: radius.card,
    borderWidth: layout.hairline,
    borderColor: c.line,
    padding: spacing[3],
    gap: spacing[2],
  },
  artwork: {
    width: '100%',
    borderRadius: radius.small,
    overflow: 'hidden',
    backgroundColor: illustrationPaper,
  },
  intentText: {
    gap: 2,
    paddingHorizontal: spacing[1],
  },

  /* Featured */
  featured: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    backgroundColor: c.surface,
    borderRadius: radius.card,
    borderWidth: layout.hairline,
    borderColor: c.line,
    padding: spacing[4],
  },
  featuredArt: {
    width: 52,
    flexShrink: 0,
  },
  featuredText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  featuredMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    flexShrink: 0,
  },

  /* Breath */
  breath: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[4],
    backgroundColor: c.surface,
    borderRadius: radius.card,
    borderWidth: layout.hairline,
    borderColor: c.line,
    padding: spacing[4],
  },
  breathText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  breathTitle: {
    marginTop: spacing[1],
  },

  footer: {
    alignItems: 'stretch',
    gap: spacing[3],
    paddingTop: spacing[1],
  },
}));
