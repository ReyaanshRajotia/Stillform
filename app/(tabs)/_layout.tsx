import { Tabs } from 'expo-router';
import { StyleSheet } from 'react-native';

import { IconLeaf, tabIcons } from '@/components/ui/icons';
import { colors, fontFamily, layout } from '@/theme';

type TabName = keyof typeof tabIcons;

/**
 * Bottom navigation: Today, Sessions, Mobility, Progress, Profile.
 *
 * Icons are drawn from the same path set as the pose illustrations rather than
 * pulled from an icon font, so the bar belongs to the app instead of to a
 * generic fitness kit. Labels stay visible: an icon alone would be a guess.
 */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.sageDeep,
        tabBarInactiveTintColor: colors.inkFaint,
        tabBarStyle: styles.bar,
        tabBarLabelStyle: styles.label,
        tabBarItemStyle: styles.item,
        tabBarIcon: ({ color, focused }) => {
          const Icon = tabIcons[route.name as TabName] ?? IconLeaf;
          // Weight, not just colour, marks the active tab.
          return <Icon size={22} color={color} weight={focused ? 2 : 1.5} />;
        },
        sceneStyle: { backgroundColor: colors.canvas },
      })}
    >
      <Tabs.Screen name="index" options={{ title: 'Today' }} />
      <Tabs.Screen name="sessions" options={{ title: 'Sessions' }} />
      <Tabs.Screen name="mobility" options={{ title: 'Mobility' }} />
      <Tabs.Screen name="progress" options={{ title: 'Progress' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.surface,
    borderTopColor: colors.line,
    borderTopWidth: layout.hairline,
    paddingTop: 8,
  },
  label: {
    fontFamily: fontFamily.sansMedium,
    fontSize: 10.5,
    letterSpacing: 0.3,
    marginTop: 2,
  },
  item: {
    minHeight: layout.minTouchTarget,
  },
});
