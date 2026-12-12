/**
 * Profile — preferences, accessibility, safety and data controls.
 *
 * No account, no sign-in, no analytics SDK. Progress lives on the device and can
 * be exported or deleted outright.
 */
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';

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
import { allExercises, allIllustrations, allSessions } from '@/content/catalog';
import { FIRST_USE_DISCLOSURE } from '@/domain/safety';
import { deleteAllRuns } from '@/db/runRepository';
import { createStyles, colors, spacing } from '@/theme';

export default function ProfileScreen() {
  const router = useRouter();
  const [dataNote, setDataNote] = useState<string | null>(null);

  return (
    <Screen>
      <Reveal>
        <ScreenHeader
          overline="Preferences"
          title="Profile"
          lede="Your history, photos and settings stay on this device. There is no account and nothing to sign into."
        />
      </Reveal>

      <SectionHeading title="Safety" />
      <Card>
        {FIRST_USE_DISCLOSURE.map((line) => (
          <Text key={line} variant="bodyS" color={colors.inkMuted} style={styles.safetyLine}>
            {line}
          </Text>
        ))}
        <Divider />
        <Text variant="caption" color={colors.inkFaint}>
          Relax offers general movement guidance, not medical advice, and never claims to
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
              Linking.openURL('https://example.com/relax/privacy').catch(() => undefined);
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

const styles = createStyles(() => ({
  lede: {
    marginTop: spacing[2],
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
}));
