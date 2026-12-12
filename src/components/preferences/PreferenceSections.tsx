/**
 * Preference controls, shared by Settings and Profile.
 *
 * The write path lives here so every control saves through the same service:
 * the store updates at once and SQLite catches up in the background.
 */
import { Pressable, Switch, View } from 'react-native';

import { Card, SectionHeading, Text } from '@/components/ui';
import { IconCheck } from '@/components/ui/icons';
import { savePreferences } from '@/services/preferenceService';
import {
  usePreferencesStore,
  type MotionPreference,
  type Preferences,
  type ThemePreference,
} from '@/stores/preferencesStore';
import { colors, createStyles, layout, radius, spacing } from '@/theme';

const THEME_OPTIONS: { mode: ThemePreference; label: string }[] = [
  { mode: 'system', label: 'System' },
  { mode: 'light', label: 'Day' },
  { mode: 'dark', label: 'Night' },
];

function usePreferenceUpdate() {
  const preferences = usePreferencesStore();
  const update = <K extends keyof Preferences>(key: K, value: Preferences[K]) => {
    preferences.set(key, value);
    savePreferences().catch(() => undefined);
  };
  return { preferences, update };
}

export function AppearanceSection() {
  const { preferences, update } = usePreferenceUpdate();
  return (
    <>
      <SectionHeading title="Appearance" />
      <Card>
        <Text variant="bodyS" color={colors.inkMuted}>
          System follows the device. Night uses the same room, after dark.
        </Text>
        <View style={styles.chipRow}>
          {THEME_OPTIONS.map((option) => (
            <Pressable
              key={option.mode}
              accessibilityRole="radio"
              accessibilityState={{ selected: preferences.themeMode === option.mode }}
              accessibilityLabel={option.label}
              onPress={() => update('themeMode', option.mode)}
              style={({ pressed }) => [
                styles.chip,
                preferences.themeMode === option.mode ? styles.chipSelected : null,
                pressed ? { opacity: 0.85 } : null,
              ]}
            >
              {preferences.themeMode === option.mode ? (
                <View style={styles.chipMark}>
                  <IconCheck size={14} />
                </View>
              ) : null}
              <Text variant="labelS">{option.label}</Text>
            </Pressable>
          ))}
        </View>
      </Card>
    </>
  );
}

export function MotionSection() {
  const { preferences, update } = usePreferenceUpdate();
  return (
    <>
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
                option === 'system'
                  ? 'Follow the system setting'
                  : option === 'on'
                    ? 'Always reduce motion'
                    : 'Always allow motion'
              }
              onPress={() => update('reduceMotion', option)}
              style={({ pressed }) => [
                styles.chip,
                preferences.reduceMotion === option ? styles.chipSelected : null,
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
    </>
  );
}

export function GuidanceSection() {
  const { preferences, update } = usePreferenceUpdate();
  return (
    <>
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
    </>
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

const styles = createStyles((c) => ({
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[4],
    paddingHorizontal: spacing[5],
    paddingVertical: spacing[4],
    minHeight: layout.minTouchTarget,
    borderBottomWidth: layout.hairline,
    borderBottomColor: c.line,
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
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    minHeight: layout.minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing[4],
    borderRadius: radius.pill,
    borderWidth: layout.hairline,
    borderColor: c.line,
    backgroundColor: c.surface,
  },
  chipSelected: {
    backgroundColor: c.sagePale,
    borderColor: c.sage,
  },
  chipMark: {
    marginLeft: -spacing[1],
  },
}));
