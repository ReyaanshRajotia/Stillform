/**
 * Progress — gentle, non-competitive.
 *
 * Weekly minutes, a last-practised line, a body-area mix drawn as quiet bars,
 * and recent sessions. There is no streak counter and no missed-day language.
 */
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  Image,
  Pressable,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';

import {
  Button,
  Card,
  Divider,
  ListRow,
  Reveal,
  Screen,
  ScreenHeader,
  SectionHeading,
  StatTile,
  Text,
} from '@/components/ui';
import type { BodyArea } from '@/domain/content';
import type { ProgressPhoto, WeightEntry } from '@/db/healthRepository';
import { formatDurationHuman } from '@/domain/plan';
import {
  addProgressPhoto,
  formatEntryDate,
  loadPhotos,
  loadWeights,
  logWeight,
  progressPhotoUri,
  removeProgressPhoto,
} from '@/services/healthService';
import {
  lastPracticedLabel,
  loadProgress,
  type ProgressSummary,
} from '@/services/progressService';
import {
  createStyles,
  colors,
  fontFamily,
  layout,
  radius,
  spacing,
  useThemeScheme,
} from '@/theme';

const AREA_LABELS: Partial<Record<BodyArea, string>> = {
  hips: 'Hips',
  spine: 'Spine',
  hamstrings: 'Hamstrings',
  quads: 'Quads',
  glutes: 'Glutes',
  'hip-flexors': 'Hip flexors',
  adductors: 'Inner thighs',
  calves: 'Calves',
  shoulders: 'Shoulders',
  'upper-back': 'Upper back',
  'side-body': 'Side body',
  breath: 'Breath',
};

export default function ProgressScreen() {
  const router = useRouter();
  // Repaint on a theme change while the tab is mounted but not focused.
  useThemeScheme();
  const [summary, setSummary] = useState<ProgressSummary | null>(null);
  const [weights, setWeights] = useState<WeightEntry[]>([]);
  const [photos, setPhotos] = useState<ProgressPhoto[]>([]);
  const [draftWeight, setDraftWeight] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [weightNote, setWeightNote] = useState<string | null>(null);
  const [photoNote, setPhotoNote] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let mounted = true;
      loadProgress()
        .then((next) => {
          if (mounted) setSummary(next);
        })
        .catch(() => undefined);
      loadWeights()
        .then((next) => {
          if (mounted) setWeights(next);
        })
        .catch(() => undefined);
      loadPhotos()
        .then((next) => {
          if (mounted) setPhotos(next);
        })
        .catch(() => undefined);
      return () => {
        mounted = false;
      };
    }, []),
  );

  const handleLogWeight = async () => {
    const parsed = Number(draftWeight.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed < 20 || parsed > 400) {
      setWeightNote('Enter a weight between 20 and 400 kg.');
      return;
    }
    try {
      await logWeight(parsed);
      setDraftWeight('');
      setWeights(await loadWeights());
      setWeightNote('Today\u2019s weight saved.');
    } catch {
      setWeightNote('Could not save that weight.');
    }
  };

  const handleAddPhoto = async () => {
    if (photoBusy) return;
    setPhotoBusy(true);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setPhotoNote('Allow photo access to add a picture.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
      });
      const asset = result.canceled ? null : result.assets[0];
      if (!asset) return;
      await addProgressPhoto(asset.uri, asset.mimeType);
      setPhotos(await loadPhotos());
      setPhotoNote('Photo saved on this device.');
    } catch {
      setPhotoNote('Could not add that photo.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleRemovePhoto = async (photo: ProgressPhoto) => {
    try {
      await removeProgressPhoto(photo);
      setPhotos(await loadPhotos());
    } catch {
      setPhotoNote('Could not remove that photo.');
    }
  };

  if (!summary) {
    return (
      <Screen>
        <ScreenHeader title="Progress" lede="Your history stays on this device." />
      </Screen>
    );
  }

  const thisWeek = summary.recent.filter((run) => isThisWeek(run.startedAtUtc));
  const areas = Object.entries(summary.bodyAreaSeconds)
    .filter(([, seconds]) => (seconds ?? 0) > 0)
    .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
    .slice(0, 6);
  const maxArea = Math.max(1, ...areas.map(([, seconds]) => seconds ?? 0));

  return (
    <Screen>
      <ScreenHeader
        overline="All time"
        title="Progress"
        lede={lastPracticedLabel(summary.lastPracticedUtc)}
      />

      <Reveal>
        <SectionHeading title="This week" />
        <View style={styles.tileRow}>
          <StatTile value={`${Math.round(summary.weekSeconds / 60)} min`} label="Moved" />
          <StatTile
            value={String(thisWeek.length)}
            label={thisWeek.length === 1 ? 'Session' : 'Sessions'}
          />
          <StatTile value={String(summary.sessionsCompleted)} label="Completed" />
        </View>
        <Text variant="caption" color={colors.inkFaint} style={styles.caption}>
          {formatDurationHuman(summary.totalSeconds)} practised all time. Stored on this device only.
        </Text>
      </Reveal>

      <Reveal index={2}>
        <SectionHeading
          title="Morning weight"
          action={
            weights.length === 0
              ? undefined
              : weights.length === 1
                ? '1 day'
                : `${weights.length} days`
          }
        />
        <Card>
          <WeightChart entries={weights} />
          <View style={styles.weightForm}>
            <TextInput
              value={draftWeight}
              onChangeText={setDraftWeight}
              placeholder="e.g. 72.4"
              placeholderTextColor={colors.inkFaint}
              keyboardType="decimal-pad"
              returnKeyType="done"
              onSubmitEditing={handleLogWeight}
              accessibilityLabel="Today's weight in kilograms"
              style={styles.weightInput}
            />
            <Text variant="labelS" color={colors.inkMuted}>
              kg
            </Text>
            <Button label="Log today" onPress={handleLogWeight} />
          </View>
          <Text variant="caption" color={colors.inkFaint} style={styles.caption}>
            One entry a day. Logging again today replaces this morning&apos;s number.
          </Text>
          {weights.length > 0 ? (
            <View style={styles.weightRecent}>
              {weights.slice(-5).reverse().map((entry) => (
                <View key={entry.date} style={styles.weightRow}>
                  <Text variant="labelS">{formatEntryDate(entry.date)}</Text>
                  <Text variant="labelS" color={colors.sageDeep}>
                    {entry.weightKg.toFixed(1)} kg
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
          {weightNote ? (
            <Text variant="caption" color={colors.sageDeep} style={styles.caption}>
              {weightNote}
            </Text>
          ) : null}
        </Card>
      </Reveal>

      <Reveal index={3}>
        <SectionHeading title="Where the work went" />
        <Card>
          {areas.length === 0 ? (
            <Text variant="bodyS" color={colors.inkMuted}>
              Complete a session and the mix appears here.
            </Text>
          ) : (
            areas.map(([area, seconds]) => (
              <View key={area} style={styles.areaRow}>
                <Text variant="labelS" style={styles.areaLabel}>
                  {AREA_LABELS[area as BodyArea] ?? area}
                </Text>
                <View style={styles.areaTrack} accessibilityElementsHidden>
                  <View
                    style={[
                      styles.areaFill,
                      { width: `${Math.round(((seconds ?? 0) / maxArea) * 100)}%` },
                    ]}
                  />
                </View>
                <Text variant="caption">{Math.round((seconds ?? 0) / 60)}m</Text>
              </View>
            ))
          )}
        </Card>
      </Reveal>

      <Reveal index={4}>
        <SectionHeading
          title="Physique gallery"
          action={photos.length === 0 ? undefined : `${photos.length} photos`}
        />
        <Card>
          <Text variant="bodyS" color={colors.inkMuted}>
            Same light, same spot, once a week. A quiet visual record of the work, kept only on
            this device.
          </Text>
          <Button
            label={photoBusy ? 'Adding photo…' : 'Add photo'}
            variant="secondary"
            onPress={handleAddPhoto}
            disabled={photoBusy}
            style={styles.photoAction}
          />
          {photoNote ? (
            <Text variant="caption" color={colors.sageDeep} style={styles.caption}>
              {photoNote}
            </Text>
          ) : null}
          {photos.length === 0 ? (
            <Text variant="caption" color={colors.inkFaint} style={styles.caption}>
              No photos yet.
            </Text>
          ) : (
            <View style={styles.photoGrid}>
              {photos.map((photo) => (
                <View key={photo.id} style={styles.photoCell}>
                  <Image
                    source={{ uri: progressPhotoUri(photo) }}
                    style={styles.photo}
                    resizeMode="cover"
                    accessible
                    accessibilityLabel={`Progress photo from ${formatEntryDate(photo.takenOn)}`}
                  />
                  <Text variant="caption" color={colors.inkFaint} style={styles.photoDate}>
                    {formatEntryDate(photo.takenOn)}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove photo from ${formatEntryDate(photo.takenOn)}`}
                    hitSlop={10}
                    onPress={() => handleRemovePhoto(photo)}
                    style={({ pressed }) => [
                      styles.photoRemove,
                      pressed ? { opacity: 0.7 } : null,
                    ]}
                  >
                    <Text variant="labelS" color="#F4F6EE">
                      ×
                    </Text>
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </Card>
      </Reveal>

      <Reveal index={5}>
        <SectionHeading title="Recent" />
      </Reveal>
      {summary.recent.length === 0 ? (
        <Text variant="bodyS" color={colors.inkMuted}>
          Finished sessions will be listed here, with the time you actually spent.
        </Text>
      ) : (
        <Reveal index={6}>
          <Card padding={spacing[5]}>
            {summary.recent.slice(0, 8).map((run, index, all) => (
              <ListRow
                key={run.id}
                title={run.sessionId.replace(/-/g, ' ')}
                caption={`${new Date(run.startedAtUtc).toLocaleDateString()} · ${
                  run.completedIntervals
                }/${run.totalIntervals} positions${run.mood ? ` · felt ${run.mood}` : ''}`}
                trailing={formatDurationHuman(run.actualSeconds)}
                last={index === all.length - 1}
                accessibilityLabel={`${run.sessionId.replace(/-/g, ' ')}, ${formatDurationHuman(
                  run.actualSeconds,
                )}`}
                onPress={() => router.push(`/session/${run.sessionId}`)}
              />
            ))}
          </Card>
        </Reveal>
      )}

      <Divider />
      <Text variant="caption" color={colors.inkFaint}>
        No streaks, no scores. Consistency is judged by you, not by the app.
      </Text>
    </Screen>
  );
}

/**
 * A quiet line chart: one dot per logged morning, no axes furniture. It stays
 * readable with a single entry and grows into a trend without a chart library.
 */
function WeightChart({ entries }: { entries: WeightEntry[] }) {
  const window = useWindowDimensions();
  const chartWidth = Math.max(
    180,
    Math.min(window.width - 2 * layout.screenPadding, layout.maxContentWidth) - 2 * spacing[5],
  );
  const chartHeight = 132;
  const recent = entries.slice(-30);

  if (recent.length === 0) {
    return (
      <Text variant="bodyS" color={colors.inkMuted}>
        Log your weight after waking and the line begins here. No goal weight, no judgement —
        just the number you choose to watch.
      </Text>
    );
  }

  const latest = recent[recent.length - 1]!;
  const first = recent[0]!;
  const values = recent.map((entry) => entry.weightKg);
  const minimum = Math.min(...values);
  const maximum = Math.max(...values);
  const padding = Math.max(0.5, (maximum - minimum) * 0.15);
  const low = minimum - padding;
  const high = maximum + padding;
  const top = 10;
  const bottom = chartHeight - 10;
  const times = recent.map((entry) => new Date(`${entry.date}T12:00:00`).getTime());
  const firstTime = times[0]!;
  const lastTime = times[times.length - 1]!;
  const xAt = (index: number) =>
    recent.length === 1
      ? chartWidth / 2
      : 6 + ((times[index]! - firstTime) / (lastTime - firstTime || 1)) * (chartWidth - 12);
  const yAt = (value: number) => top + (1 - (value - low) / (high - low || 1)) * (bottom - top);
  const delta = latest.weightKg - first.weightKg;
  const deltaLabel = `${delta >= 0 ? '+' : '\u2212'}${Math.abs(delta).toFixed(1)} kg`;

  return (
    <View
      accessible
      accessibilityLabel={`Weight chart. Latest ${latest.weightKg.toFixed(1)} kilograms on ${formatEntryDate(
        latest.date,
      )}. ${recent.length} ${recent.length === 1 ? 'entry' : 'entries'}.`}
    >
      <View style={styles.chartHead}>
        <View>
          <Text variant="title">{latest.weightKg.toFixed(1)} kg</Text>
          <Text variant="caption" color={colors.inkMuted}>
            {formatEntryDate(latest.date)}
          </Text>
        </View>
        {recent.length > 1 ? (
          <Text variant="caption" color={colors.inkMuted}>
            {deltaLabel} since {formatEntryDate(first.date)}
          </Text>
        ) : null}
      </View>

      <Svg width={chartWidth} height={chartHeight} accessibilityElementsHidden>
        {[0.25, 0.5, 0.75].map((fraction) => (
          <Line
            key={fraction}
            x1={0}
            x2={chartWidth}
            y1={top + fraction * (bottom - top)}
            y2={top + fraction * (bottom - top)}
            stroke={colors.line}
            strokeWidth={1}
          />
        ))}
        {recent.length > 1 ? (
          <Polyline
            points={recent
              .map((entry, index) => `${xAt(index)},${yAt(entry.weightKg)}`)
              .join(' ')}
            fill="none"
            stroke={colors.sage}
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ) : null}
        {recent.map((entry, index) => (
          <Circle
            key={entry.date}
            cx={xAt(index)}
            cy={yAt(entry.weightKg)}
            r={recent.length === 1 ? 5 : 3.5}
            fill={colors.sageDeep}
          />
        ))}
      </Svg>

      <View style={styles.chartLabels}>
        <Text variant="caption" color={colors.inkFaint}>
          {minimum.toFixed(1)} kg
        </Text>
        <Text variant="caption" color={colors.inkFaint}>
          {maximum.toFixed(1)} kg
        </Text>
      </View>
    </View>
  );
}

function isThisWeek(iso: string): boolean {
  return Date.now() - new Date(iso).getTime() <= 7 * 24 * 60 * 60 * 1000;
}

const styles = createStyles((c) => ({
  tileRow: {
    flexDirection: 'row',
    gap: spacing[3],
  },
  caption: {
    marginTop: spacing[3],
  },
  areaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingVertical: spacing[2],
  },
  areaLabel: {
    width: 96,
  },
  areaTrack: {
    flex: 1,
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: c.surfaceMuted,
    overflow: 'hidden',
  },
  areaFill: {
    height: 6,
    backgroundColor: c.sage,
  },
  chartHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing[3],
    marginBottom: spacing[3],
  },
  chartLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing[1],
  },
  weightForm: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    marginTop: spacing[4],
  },
  weightInput: {
    flex: 1,
    minHeight: layout.minTouchTarget,
    borderRadius: radius.pill,
    borderWidth: layout.hairline,
    borderColor: c.line,
    backgroundColor: c.surface,
    paddingHorizontal: spacing[4],
    color: c.ink,
    fontFamily: fontFamily.sans,
    fontSize: 16,
  },
  weightRecent: {
    marginTop: spacing[4],
    borderTopWidth: layout.hairline,
    borderTopColor: c.line,
  },
  weightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing[2],
  },
  photoAction: {
    marginTop: spacing[4],
    alignSelf: 'flex-start',
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
    marginTop: spacing[4],
  },
  photoCell: {
    width: '31%',
    gap: 2,
  },
  photo: {
    width: '100%',
    aspectRatio: 3 / 4,
    borderRadius: radius.small,
    backgroundColor: c.surfaceMuted,
  },
  photoDate: {
    marginTop: 2,
  },
  photoRemove: {
    position: 'absolute',
    top: spacing[1],
    right: spacing[1],
    width: 28,
    height: 28,
    borderRadius: radius.circle,
    backgroundColor: 'rgba(20, 24, 18, 0.62)',
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
