/**
 * Settings — appearance, session guidance and motion.
 *
 * Reached from the side menu or from Profile. The controls are the same
 * components Profile used before, now shared so the two screens cannot drift.
 */
import { BackButton, Screen, ScreenHeader, Text } from '@/components/ui';
import {
  AppearanceSection,
  GuidanceSection,
  MotionSection,
} from '@/components/preferences/PreferenceSections';
import { colors, createStyles, spacing } from '@/theme';

export default function SettingsScreen() {
  return (
    <Screen>
      <BackButton />
      <ScreenHeader
        overline="Preferences"
        title="Settings"
        lede="Appearance and session guidance are stored on this device."
        style={styles.header}
      />
      <AppearanceSection />
      <GuidanceSection />
      <MotionSection />
      <Text variant="caption" color={colors.inkFaint} style={styles.note}>
        Safety information and your data controls live in Profile.
      </Text>
    </Screen>
  );
}

const styles = createStyles(() => ({
  header: {
    marginTop: spacing[2],
  },
  note: {
    marginTop: spacing[6],
  },
}));
