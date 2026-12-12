import { Tabs } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppTopBar, SideMenu } from '@/components/navigation/AppChrome';
import { ScreenTopInsetProvider, Text } from '@/components/ui';
import { IconLeaf, tabIcons } from '@/components/ui/icons';
import { createStyles, colors, fontFamily, layout, useThemeScheme } from '@/theme';

type TabName = keyof typeof tabIcons;

const TAB_TITLES: Record<TabName, string> = {
  index: 'Today',
  sessions: 'Sessions',
  workouts: 'Workout',
  progress: 'Progress',
  profile: 'Profile',
};

/**
 * The tab shell: a persistent top bar, the bottom navigation, and the side
 * menu behind the bar's menu control.
 *
 * Labels are drawn here rather than left to the navigator: each one is a single
 * line at a fixed size, so every label like "Sessions" stays whole on narrow
 * phones and never shrinks with the system font.
 */
export default function TabsLayout() {
  // The bar sits outside the screens, so it needs its own subscription to
  // repaint when the palette changes.
  useThemeScheme();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <View style={styles.shell}>
      <AppTopBar onOpenMenu={() => setMenuOpen(true)} />
      <ScreenTopInsetProvider>
        <View style={styles.navigator}>
          <Tabs
            screenOptions={({ route }) => ({
              headerShown: false,
              tabBarActiveTintColor: colors.sageDeep,
              tabBarInactiveTintColor: colors.inkFaint,
              tabBarStyle: styles.bar,
              tabBarItemStyle: styles.item,
              tabBarLabelPosition: 'below-icon',
              tabBarLabel: ({ color }) => (
                <Text
                  numberOfLines={1}
                  allowFontScaling={false}
                  style={[styles.label, { color }]}
                >
                  {TAB_TITLES[route.name as TabName] ?? route.name}
                </Text>
              ),
              tabBarIcon: ({ color, focused }) => {
                const Icon = tabIcons[route.name as TabName] ?? IconLeaf;
                // Weight, not just colour, marks the active tab.
                return <Icon size={21} color={color} weight={focused ? 2 : 1.5} />;
              },
              sceneStyle: { backgroundColor: colors.canvas },
            })}
          >
            <Tabs.Screen name="index" options={{ title: 'Today' }} />
            <Tabs.Screen name="sessions" options={{ title: 'Sessions' }} />
            <Tabs.Screen name="workouts" options={{ title: 'Workout' }} />
            <Tabs.Screen name="progress" options={{ title: 'Progress' }} />
            <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
          </Tabs>
        </View>
      </ScreenTopInsetProvider>
      <SideMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </View>
  );
}

const styles = createStyles((c) => ({
  shell: {
    flex: 1,
    backgroundColor: c.canvas,
  },
  navigator: {
    flex: 1,
  },
  bar: {
    backgroundColor: c.surface,
    borderTopColor: c.line,
    borderTopWidth: layout.hairline,
    paddingTop: 6,
  },
  label: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 10.5,
    lineHeight: 14,
    letterSpacing: 0,
    textAlign: 'center',
    includeFontPadding: false,
  },
  item: {
    minHeight: layout.minTouchTarget,
    paddingHorizontal: 0,
  },
}));
