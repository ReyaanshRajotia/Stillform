/**
 * Today smoke test.
 *
 * The front page composes the whole catalog at once, so it is the screen most
 * likely to throw on a content or layout change. This mounts it with the local
 * database and progress services stubbed and checks the parts a person lands on:
 * the hour's suggestion, the intent grid and the way through to everything else.
 */
import { render, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider, type Metrics } from 'react-native-safe-area-context';

import TodayScreen from '../../app/(tabs)/index';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  useFocusEffect: () => undefined,
  Link: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('@/db/runRepository', () => ({
  findResumableRun: jest.fn(async () => null),
}));

jest.mock('@/services/progressService', () => ({
  loadProgress: jest.fn(async () => ({ lastPracticedUtc: null })),
  lastPracticedLabel: jest.fn(() => 'Not practised yet'),
}));

jest.mock('@/services/yogaService', () => ({
  loadEnrollments: jest.fn(async () => []),
}));

const METRICS: Metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

describe('today', () => {
  it('shows the hour, the intent grid and the way to the full library', async () => {
    const { getByText, getAllByText } = render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <TodayScreen />
      </SafeAreaProvider>,
    );

    expect(getByText('Suggested for the hour')).toBeTruthy();
    expect(getByText('Open')).toBeTruthy();
    expect(getByText('What does the body need?')).toBeTruthy();
    expect(getByText('Move better')).toBeTruthy();
    expect(getByText('Browse all 10 sessions')).toBeTruthy();

    await waitFor(() => expect(getAllByText('Not practised yet').length).toBeGreaterThan(0));
  });
});
