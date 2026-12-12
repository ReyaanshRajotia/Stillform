/**
 * Root layout.
 *
 * Loads the editorial type pairing, hydrates preferences from SQLite, installs
 * the notification handler and hands the app to the router. Nothing here blocks
 * on the network: the catalog is bundled and the database is local.
 */
import { DMSans_300Light, DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { InstrumentSerif_400Regular, InstrumentSerif_400Regular_Italic } from '@expo-google-fonts/instrument-serif';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { loadPreferences } from '@/services/preferenceService';
import { installNotificationHandler } from '@/services/notificationService';
import { usePreferencesStore } from '@/stores/preferencesStore';
import { createStyles, ThemeProvider, useThemeScheme } from '@/theme';

export default function RootLayout() {
  return (
    <ThemeProvider>
      <RootShell />
    </ThemeProvider>
  );
}

function RootShell() {
  const hydrate = usePreferencesStore((state) => state.hydrate);
  const scheme = useThemeScheme();

  const [fontsLoaded] = useFonts({
    InstrumentSerif_400Regular,
    InstrumentSerif_400Regular_Italic,
    DMSans_300Light,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
  });

  useEffect(() => {
    installNotificationHandler();
  }, []);

  useEffect(() => {
    loadPreferences()
      .then((preferences) => hydrate(preferences))
      .catch(() => {
        // A database that cannot open still leaves a fully usable app.
        hydrate({});
      });
  }, [hydrate]);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: styles.root.backgroundColor },
            animation: 'fade',
          }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="session/[sessionId]" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="exercise/[exerciseId]" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="library" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="settings" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="workout/[workoutId]" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="workout/skipping" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="player/[runId]" options={{ animation: 'fade', gestureEnabled: false }} />
          {/* Yoga keeps the same presentation language as the rest of the app:
              right-to-left drill-down, and the check-in rises from the bottom
              because it follows a finished session rather than replacing it. */}
          <Stack.Screen name="yoga/index" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="yoga/[programId]/index" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen
            name="yoga/[programId]/day/[dayNumber]"
            options={{ animation: 'slide_from_right' }}
          />
          <Stack.Screen name="yoga/[programId]/asanas" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen
            name="yoga/feedback/[runId]"
            options={{ animation: 'slide_from_bottom', gestureEnabled: false }}
          />
          <Stack.Screen name="dev/poses" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="dev/yoga" options={{ animation: 'slide_from_bottom' }} />
        </Stack>
        {fontsLoaded ? null : null}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = createStyles((c) => ({
  root: {
    flex: 1,
    backgroundColor: c.canvas,
  },
}));
