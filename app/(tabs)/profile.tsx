/**
 * Profile — preferences, accessibility, safety and data controls.
 *
 * No account, no sign-in, no analytics SDK. Progress lives on the device and can
 * be exported or deleted outright.
 */
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Switch, View } from 'react-native';

import {
  Button,
  Card,
  Divider,
  Pill,
  Reveal,
  Screen,
  ScreenHeader,
  SectionHeading,
  Text,
} from '@/components/ui';
import { IconCheck } from '@/components/ui/icons';
import { allExercises, allIllustrations, allSessions } from '@/content/catalog';
import { FIRST_USE_DISCLOSURE } from '@/domain/safety';
import { deleteAllRuns } from '@/db/runRepository';
import { savePreferences } from '@/services/preferenceService';
import {
  usePreferencesStore,
  type MotionPreference,
  type Preferences,
} from '@/stores/preferencesStore';
import { colors, layout, radius, spacing } from '@/theme';

export default function ProfileScreen() {
  const preferences = usePreferencesStore();
  const router = useRouter();
  const [dataNote, setDataNote] = useState<string | null>(null);

  const update = <K extends keyof Preferences>(key: K, value: Preferences[K]) => {
    preferences.set(key, value);
    savePreferences().catch(() => undefined);
  };

  return (
    <Screen>
      <Reveal>
        <ScreenHeader
          overline="Preferences"
          title="Profile"
          lede="Preferences are stored on this device. There is no account and nothing to sign into."
        />
      </Reveal>

      <SectionHeading title="Guidance during a session" />
      <Card padding={0}>
        <ToggleRow
          label="Keep the screen awake"
          hint="Prevents the display sleeping while a session runs."
          value={preferences.keepAwake}
          onChange={(next) => update('keepAwake', next)}
        />
        <ToggleRow
          label="Haptics"
          hint="A discreet tap at transitions, side changes and completion."
          value={preferences.haptics}
          onChange={(next) => update('haptics', next)}
        />
        <ToggleRow
          label="Voice cues"
          hint="Spoken announcements at transitions. Off by default."
          value={preferences.voiceCues}
          onChange={(next) => update('voiceCues', next)}
        />
        <ToggleRow
          label="Spoken countdown"
          hint="Speaks the seconds remaining. Screen reader users usually prefer this off."
          value={preferences.spokenCountdown}
          onChange={(next) => update('spokenCountdown', next)}
          last
        />
      </Card>

      <SectionHeading title="Motion" />
      <Card>
        <Text variant="bodyS" color={colors.inkMuted}>
          Illustrations animate gently by default. Reduce Motion replaces every loop with a still
          pose and the written guidance.
        </Text>
        <View style={styles.chipRow}>
          {(['system', 'on', 'off'] as MotionPreference[]).map((option) => (
            <Pressable
              key={option}
              accessibilityRole="button"
              accessibilityState={{ selected: preferences.reduceMotion === option }}
              accessibilityLabel={
                option === 'system' ? 'Follow the system setting' : option === 'on' ? 'Always reduce motion' : 'Always allow motion'
              }
              onPress={() => update('reduceMotion', option)}
              style={({ pressed }) => [
                styles.motionChip,
                preferences.reduceMotion === option ? styles.motionChipSelected : null,
                pressed ? { opacity: 0.85 } : null,
              ]}
            >
              {preferences.reduceMotion === option ? (
                <View style={styles.chipMark}>
                  <IconCheck size={14} />
                </View>
              ) : null}
              <Text variant="labelS">
                {option === 'system'
                  ? 'System'
                  : option === 'on'
                    ? 'Always static'
                    : 'Always animate'}
              </Text>
            </Pressable>
          ))}
        </View>
      </Card>

      <SectionHeading title="Safety" />
      <Card>
        {FIRST_USE_DISCLOSURE.map((line) => (
          <Text key={line} variant="bodyS" color={colors.inkMuted} style={styles.safetyLine}>
            {line}
          </Text>
        ))}
        <Divider />
        <Text variant="caption" color={colors.inkFaint}>
          Stillform offers general movement guidance, not medical advice, and never claims to
          diagnose, treat, or permanently change your body.
        </Text>
      </Card>

      <SectionHeading title="Content" />
      <Card>
        <View style={styles.metaRow}>
          <Text variant="bodyS">Sessions</Text>
          <Text variant="labelS">{allSessions.length}</Text>
        </View>
        <View style={styles.metaRow}>
          <Text variant="bodyS">Movements</Text>
          <Text variant="labelS">{allExercises.length}</Text>
        </View>
        <View style={styles.metaRow}>
          <Text variant="bodyS">Original illustrations</Text>
          <Text variant="labelS">{allIllustrations.length}</Text>
        </View>
        <View style={styles.metaRow}>
          <Text variant="bodyS">Works offline</Text>
          <Pill label="Always" />
        </View>
      </Card>

      <SectionHeading title="Your data" />
      <Card>
        <Text variant="bodyS" color={colors.inkMuted}>
          Session history is stored locally in a database on this device. No health data or movement
          identifiers leave it.
        </Text>
        <View style={styles.dataActions}>
          <Button
            label="Delete all history"
            variant="secondary"
            onPress={() => {
              deleteAllRuns()
                .then(() => setDataNote('All local history deleted.'))
                .catch(() => setDataNote('Could not reach the local database.'));
            }}
          />
          <Button
            label="Open privacy policy"
            variant="ghost"
            onPress={() => {
              Linking.openURL('https://example.com/stillform/privacy').catch(() => undefined);
            }}
          />
        </View>
        {dataNote ? (
          <Text variant="caption" color={colors.sageDeep} style={styles.dataNote}>
            {dataNote}
          </Text>
        ) : null}
      </Card>

      <SectionHeading title="Developer" />
      <Card>
        <Text variant="bodyS" color={colors.inkMuted}>
          Review every pose illustration at full size.
        </Text>
        <View style={styles.dataActions}>
          <Button
            label="Open pose gallery"
            variant="ghost"
            onPress={() => router.push('/dev/poses')}
          />
          <Button
            label="Open Yoga review"
            variant="ghost"
            onPress={() => router.push('/dev/yoga')}
            accessibilityHint="Every Yoga asana with its start and end frames, anchoring and review status, plus all ninety authored days"
          />
        </View>
      </Card>
    </Screen>
  );
}

function ToggleRow({
  label,
  hint,
  value,
  onChange,
  last = false,
}: {
  label: string;
  hint: string;
  value: boolean;
  onChange: (next: boolean) => void;
  last?: boolean;
}) {
  return (
    <View style={[styles.toggleRow, last ? styles.toggleRowLast : null]}>
      <View style={styles.toggleText}>
        <Text variant="titleS">{label}</Text>
        <Text variant="caption">{hint}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        accessibilityHint={hint}
        trackColor={{ false: colors.surfaceMuted, true: colors.sage }}
        thumbColor={colors.surfaceRaised}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  lede: {
    marginTop: spacing[2],
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[4],
    paddingHorizontal: spacing[5],
    paddingVertical: spacing[4],
    minHeight: layout.minTouchTarget,
    borderBottomWidth: layout.hairline,
    borderBottomColor: colors.line,
  },
  toggleRowLast: {
    borderBottomWidth: 0,
  },
  toggleText: {
    flex: 1,
    gap: 2,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
    marginTop: spacing[4],
  },
  motionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    minHeight: layout.minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing[4],
    borderRadius: radius.pill,
    borderWidth: layout.hairline,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  chipMark: {
    marginLeft: -spacing[1],
  },
  motionChipSelected: {
    backgroundColor: colors.sagePale,
    borderColor: colors.sage,
  },
  safetyLine: {
    marginBottom: spacing[2],
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing[2],
  },
  dataActions: {
    marginTop: spacing[4],
    gap: spacing[2],
    alignItems: 'flex-start',
  },
  dataNote: {
    marginTop: spacing[3],
  },
});
