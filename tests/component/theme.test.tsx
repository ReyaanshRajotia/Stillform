import { act, render } from '@testing-library/react-native';
import { SafeAreaProvider, type Metrics } from 'react-native-safe-area-context';

import { Screen, Text } from '@/components/ui';
import { usePreferencesStore } from '@/stores/preferencesStore';
import { ThemeProvider, colors, setActiveScheme, useThemeScheme } from '@/theme';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () => 'dark',
}));

const METRICS: Metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

afterEach(() => {
  setActiveScheme('light');
  usePreferencesStore.getState().reset();
});

describe('ThemeProvider', () => {
  it('paints the night palette when the system is dark', () => {
    const { toJSON } = render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <ThemeProvider>
          <Screen>
            <Text>Night</Text>
          </Screen>
        </ThemeProvider>
      </SafeAreaProvider>,
    );

    expect(colors.canvas).toBe('#141812');
    expect(colors.ink).toBe('#E8EBE2');
    expect(JSON.stringify(toJSON())).toContain('#141812');
  });

  it('lets the in-app preference override the system and repaints in place', () => {
    // Mirrors the root layout: one subscriber above the screens, so the tree
    // re-renders in place instead of remounting (which would drop navigation).
    function Shell() {
      useThemeScheme();
      return (
        <Screen>
          <Text>Day</Text>
        </Screen>
      );
    }

    const { toJSON } = render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <ThemeProvider>
          <Shell />
        </ThemeProvider>
      </SafeAreaProvider>,
    );

    expect(JSON.stringify(toJSON())).toContain('#141812');

    act(() => usePreferencesStore.getState().set('themeMode', 'light'));

    expect(colors.canvas).toBe('#F4F0E7');
    expect(JSON.stringify(toJSON())).toContain('#F4F0E7');
    expect(JSON.stringify(toJSON())).not.toContain('#141812');
  });
});
