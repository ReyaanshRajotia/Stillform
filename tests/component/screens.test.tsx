/**
 * Screen smoke tests.
 *
 * Opening a movement and starting a session are the two paths that must never
 * throw. These mount the real screens — real catalog, real store, real player
 * reducer — with only the router, the database and notifications stubbed, and
 * assert the behaviour a user would notice: the pose and its text are on
 * screen, Begin starts a run, and Pause holds it.
 */
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider, type Metrics } from 'react-native-safe-area-context';

import ExerciseDetailScreen from '../../app/exercise/[exerciseId]';
import PlayerScreen from '../../app/player/[runId]';
import SessionOverviewScreen from '../../app/session/[sessionId]';
import { getIllustration, getSessionPlan } from '@/content/catalog';
import { usePlayerStore } from '@/stores/playerStore';
import { usePreferencesStore } from '@/stores/preferencesStore';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockParams: Record<string, string> = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: mockBack }),
  useLocalSearchParams: () => mockParams,
  useFocusEffect: () => undefined,
  Link: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('@/db/runRepository', () => ({
  loadRun: jest.fn(async () => null),
  findResumableRun: jest.fn(async () => null),
  saveRun: jest.fn(async () => undefined),
  recordMood: jest.fn(async () => undefined),
  deleteAllRuns: jest.fn(async () => undefined),
}));

jest.mock('@/services/sessionRunService', () => ({
  startRun: jest.fn(async () => 'run-1'),
  visualReadinessOfPlan: jest.fn(() => ({ ok: true, blocked: [] })),
  persistRun: jest.fn(async () => undefined),
  attachRunPersistence: jest.fn(() => ({ stop: jest.fn() })),
  reconstructPlayer: jest.fn(),
  resumeInterruptedRun: jest.fn(async () => null),
  createRunId: jest.fn(() => 'run-1'),
  buildCheckpoint: jest.fn(() => null),
}));

jest.mock('@/services/notificationService', () => ({
  installNotificationHandler: jest.fn(),
  ensureNotificationPermission: jest.fn(async () => false),
  schedulePhaseEndNotification: jest.fn(async () => null),
  cancelNotification: jest.fn(async () => undefined),
  cancelAllNotifications: jest.fn(async () => undefined),
}));

const METRICS: Metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

function mount(ui: React.ReactElement) {
  return render(<SafeAreaProvider initialMetrics={METRICS}>{ui}</SafeAreaProvider>);
}

beforeEach(() => {
  mockPush.mockClear();
  mockReplace.mockClear();
  for (const key of Object.keys(mockParams)) delete mockParams[key];
  usePlayerStore.getState().reset();
});

describe('movement detail', () => {
  it('opens a movement, shows its pose and its written guidance', () => {
    mockParams.exerciseId = 'frog-stretch';

    const { getByText, getAllByText, getByLabelText } = mount(<ExerciseDetailScreen />);
    const illustration = getIllustration('ill.frog-stretch');

    expect(getAllByText('Frog stretch').length).toBeGreaterThan(0);
    expect(illustration).toBeDefined();
    if (illustration) expect(getByLabelText(illustration.altText)).toBeTruthy();
    expect(getByText('Set up')).toBeTruthy();
    expect(getByText('Avoid')).toBeTruthy();
  });

  it('renders every movement of a full session without throwing', () => {
    const session = getSessionPlan('legs-recovery');
    expect(session).not.toBeNull();

    const ids = new Set(
      (session?.plan.intervals ?? []).map((interval) => interval.exerciseId),
    );
    expect(ids.size).toBeGreaterThan(3);

    for (const id of ids) {
      mockParams.exerciseId = id;
      const { unmount } = mount(<ExerciseDetailScreen />);
      unmount();
    }
  });
});

describe('session overview', () => {
  it('starts a run from Begin', async () => {
    mockParams.sessionId = 'night-reset';
    usePreferencesStore.getState().set('safetyAcknowledged', true);

    const { getAllByText, getByLabelText } = mount(<SessionOverviewScreen />);

    expect(getAllByText('Night Reset').length).toBeGreaterThan(0);
    fireEvent.press(getByLabelText('Begin Night Reset'));

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/player/run-1'));
  });

  it('blocks Begin and explains why when a visual is unapproved', () => {
    mockParams.sessionId = 'night-reset';
    usePreferencesStore.getState().set('safetyAcknowledged', true);

    const { visualReadinessOfPlan } = require('@/services/sessionRunService');
    visualReadinessOfPlan.mockReturnValueOnce({ ok: false, blocked: ['pigeon-fold'] });

    const { getByText, queryByLabelText } = mount(<SessionOverviewScreen />);

    // The explicit content-error state: no Begin control to press.
    expect(getByText('Not yet startable')).toBeTruthy();
    expect(getByText(/Visuals are still in preparation for: Pigeon fold/)).toBeTruthy();
    expect(queryByLabelText('Begin Night Reset')).toBeNull();
  });
});

describe('player', () => {
  it('runs a started session, holds on pause, and shows the movement', () => {
    const built = getSessionPlan('night-reset');
    expect(built).not.toBeNull();
    if (!built) return;

    mockParams.runId = 'run-1';
    usePlayerStore.getState().start({ runId: 'run-1', plan: built.plan });

    const { getByText, getByLabelText } = mount(<PlayerScreen />);

    // The session, its position count and a real countdown are all on screen.
    expect(getByText(/Night Reset · 1 of \d+/)).toBeTruthy();
    expect(getByText(/^\d{2}:\d{2}$/)).toBeTruthy();

    fireEvent.press(getByLabelText('Pause session'));
    expect(getByText('Paused — the timer is holding your place.')).toBeTruthy();
    expect(getByLabelText('Resume session')).toBeTruthy();
  });
});
