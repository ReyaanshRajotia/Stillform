/**
 * Persistent app chrome.
 *
 * `AppTopBar` carries the brand on the left and the menu control on the right.
 * `SideMenu` is the drawer behind that control: every tab in one place, plus
 * Settings. Both sit above the tab navigator, so the bar and the menu read as
 * one surface no matter which tab is open.
 */
import { usePathname, useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState, type ComponentType } from 'react';
import {
  Animated,
  Easing,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui';
import { IconClose, IconMenu, IconSettings, tabIcons, type IconProps } from '@/components/ui/icons';
import {
  colors,
  createStyles,
  duration,
  fontFamily,
  layout,
  radius,
  spacing,
  useThemeScheme,
} from '@/theme';

type MenuItem = {
  label: string;
  href: Href;
  icon: ComponentType<IconProps>;
};

const TAB_ITEMS: readonly MenuItem[] = [
  { label: 'Today', href: '/', icon: tabIcons.index },
  { label: 'Sessions', href: '/sessions', icon: tabIcons.sessions },
  { label: 'Workout', href: '/workouts', icon: tabIcons.workouts },
  { label: 'Progress', href: '/progress', icon: tabIcons.progress },
  { label: 'Profile', href: '/profile', icon: tabIcons.profile },
] as const;

const LOGO = require('../../../assets/logo-mark.png');

function isActive(pathname: string, href: Href): boolean {
  const path = String(href);
  if (path === '/') return pathname === '/';
  return pathname === path || pathname.startsWith(`${path}/`);
}

export function AppTopBar({ onOpenMenu }: { onOpenMenu: () => void }) {
  // The bar lives outside the screens, so it subscribes to the palette itself.
  useThemeScheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <View style={[styles.topBar, { paddingTop: insets.top }]}>
      <View style={styles.topRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Relax, go to Today"
          onPress={() => router.navigate('/')}
          style={({ pressed }) => [styles.brand, pressed ? { opacity: 0.75 } : null]}
        >
          <Image source={LOGO} style={styles.brandMark} resizeMode="contain" />
          <Text variant="displayS" style={styles.brandWord}>
            Relax
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open menu"
          accessibilityHint="Shows every tab and Settings"
          onPress={onOpenMenu}
          hitSlop={6}
          style={({ pressed }) => [styles.menuButton, pressed ? { opacity: 0.7 } : null]}
        >
          <IconMenu size={22} color={colors.ink} />
        </Pressable>
      </View>
    </View>
  );
}

export function SideMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  useThemeScheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const router = useRouter();
  const pathname = usePathname();
  const panelWidth = Math.min(width * 0.84, 340);

  const progress = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(open);

  useEffect(() => {
    if (open) setMounted(true);
  }, [open]);

  useEffect(() => {
    if (!mounted) return;
    const animation = Animated.timing(progress, {
      toValue: open ? 1 : 0,
      duration: open ? duration.calm : duration.quick,
      easing: Easing.bezier(0.32, 0.72, 0, 1),
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished && !open) {
        setMounted(false);
        progress.setValue(0);
      }
    });
    return () => animation.stop();
  }, [open, mounted, progress]);

  if (!mounted) return null;

  const go = (href: Href) => {
    onClose();
    router.push(href);
  };

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-panelWidth, 0],
  });
  const scrimOpacity = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 0.34],
  });

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.scrim, { opacity: scrimOpacity }]}
        />
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityRole="button"
          accessibilityLabel="Close menu"
          onPress={onClose}
        />

        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.panel,
            { width: panelWidth, paddingTop: insets.top + spacing[3], transform: [{ translateX }] },
          ]}
        >
          <View style={styles.panelHeader}>
            <View style={styles.panelBrand}>
              <Image source={LOGO} style={styles.panelMark} resizeMode="contain" />
              <Text variant="displayS">Relax</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close menu"
              onPress={onClose}
              hitSlop={8}
              style={({ pressed }) => [styles.closeButton, pressed ? { opacity: 0.7 } : null]}
            >
              <IconClose size={20} color={colors.inkMuted} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.panelScroll}
            contentContainerStyle={[styles.panelContent, { paddingBottom: insets.bottom + spacing[8] }]}
            showsVerticalScrollIndicator={false}
          >
            <Text variant="overline" style={styles.groupLabel}>
              Go to
            </Text>
            {TAB_ITEMS.map((item) => (
              <MenuRow
                key={item.label}
                item={item}
                active={isActive(pathname, item.href)}
                onPress={() => go(item.href)}
              />
            ))}

            <View style={styles.divider} />

            <Text variant="overline" style={styles.groupLabel}>
              App
            </Text>
            <MenuRow
              item={{ label: 'Settings', href: '/settings', icon: IconSettings }}
              active={isActive(pathname, '/settings')}
              onPress={() => go('/settings')}
            />

            <Text variant="caption" color={colors.inkFaint} style={styles.footerNote}>
              Move gently. Every day.
            </Text>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

function MenuRow({
  item,
  active,
  onPress,
}: {
  item: MenuItem;
  active: boolean;
  onPress: () => void;
}) {
  const Icon = item.icon;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        active ? styles.rowActive : null,
        pressed ? { opacity: 0.8 } : null,
      ]}
    >
      <Icon
        size={21}
        color={active ? colors.sageDeep : colors.inkMuted}
        weight={active ? 2 : 1.5}
      />
      <Text variant="label" color={active ? colors.sageDeep : colors.ink}>
        {item.label}
      </Text>
    </Pressable>
  );
}

const styles = createStyles((c) => ({
  topBar: {
    backgroundColor: c.surface,
    borderBottomWidth: layout.hairline,
    borderBottomColor: c.line,
  },
  topRow: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: layout.screenPadding,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    minHeight: layout.minTouchTarget,
    paddingRight: spacing[2],
  },
  brandMark: {
    width: 28,
    height: 28,
  },
  brandWord: {
    fontSize: 21,
    lineHeight: 26,
  },
  menuButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -spacing[2],
  },
  overlay: {
    flex: 1,
  },
  scrim: {
    backgroundColor: '#000000',
  },
  panel: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: c.surfaceRaised,
    borderRightWidth: layout.hairline,
    borderRightColor: c.line,
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 8, height: 0 },
    elevation: 16,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing[5],
    paddingBottom: spacing[4],
  },
  panelBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  panelMark: {
    width: 34,
    height: 34,
  },
  closeButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -spacing[2],
  },
  panelScroll: {
    flex: 1,
  },
  panelContent: {
    paddingHorizontal: spacing[4],
  },
  groupLabel: {
    paddingHorizontal: spacing[2],
    paddingBottom: spacing[2],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    minHeight: 50,
    paddingHorizontal: spacing[3],
    marginBottom: spacing[1],
    borderRadius: radius.small,
  },
  rowActive: {
    backgroundColor: c.sagePale,
  },
  divider: {
    height: layout.hairline,
    backgroundColor: c.line,
    marginVertical: spacing[4],
    marginHorizontal: spacing[2],
  },
  footerNote: {
    marginTop: spacing[8],
    paddingHorizontal: spacing[2],
    fontFamily: fontFamily.displayItalic,
  },
}));
