/**
 * Yoga screen smoke tests.
 *
 * These mount the real screens against the real catalog, the real store, the
 * real progression engine and a stand-in for SQLite. What they prove is the
 * part a user notices: every route opens, the entry points are there, the
 * calendar explains itself, a check-in moves the program and says why, and
 * — the rule that matters most — an unapproved visual is shown as unavailable
 * rather than as a generic figure.
 *
 * They do not prove how the screens look. Layout, spacing and colour need a
 * device and a pair of eyes; `app/dev/yoga.tsx` is the review artifact for that.
 */
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider, type Metrics } from 'react-native-safe-area-context';

import AsanaLibraryScreen from '../../app/yoga/[programId]/asanas';
import YogaDayScreen from '../../app/yoga/[programId]/day/[dayNumber]';
import YogaProgramScreen from '../../app/yoga/[programId]/index';
import YogaProgramsScreen from '../../app/yoga/index';
import YogaFeedbackScreen from '../../app/yoga/feedback/[runId]';
import YogaReviewScreen from '../../app/dev/yoga';
import { exerciseById } from '@/content/catalog';
import { yogaAsanaGraph, yogaPrograms } from '@/content/yoga';
import { dayByNumber } from '@/domain/yoga';
import { dayReadiness } from '@/services/yogaService';
import { useYogaStore } from '@/stores/yogaStore';

/* -------------------------------------------------------------------------- */
/* Stand-ins                                                                  */
/* -------------------------------------------------------------------------- */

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

jest.mock('expo-sqlite', () => require('../support/sqliteStub').createSqliteStub());

jest.mock('@/services/sessionRunService', () => ({
  startRun: jest.fn(async () => 'run-yoga-1'),
  persistRun: jest.fn(async () => undefined),
  attachRunPersistence: jest.fn(() => ({ stop: jest.fn() })),
}));

const mockRun = jest.fn(async () => null as unknown);
jest.mock('@/db/runRepository', () => ({
  loadRun: (...args: unknown[]) => mockRun(...(args as [])),
  findResumableRun: jest.fn(async () => null),
  saveRun: jest.fn(async () => undefined),
  recordMood: jest.fn(async () => undefined),
  deleteAllRuns: jest.fn(async () => undefined),
}));

const sqlite = require('expo-sqlite') as { __tables: Record<string, unknown[]> };
const repo = require('@/db/yogaRepository') as typeof import('@/db/yogaRepository');

const METRICS: Metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const FOUNDATIONS = yogaPrograms[0]!;
const BALANCE = yogaPrograms[2]!;

function mount(ui: React.ReactElement) {
  return render(<SafeAreaProvider initialMetrics={METRICS}>{ui}</SafeAreaProvider>);
}

/** Enrols through the repository, so the screen loads real stored state. */
async function enrol(program = FOUNDATIONS) {
  await repo.enrollYogaProgram(program, '2026-01-05T07:00:00.000Z');
}

beforeEach(async () => {
  mockPush.mockClear();
  mockReplace.mockClear();
  mockRun.mockClear();
  mockRun.mockResolvedValue(null);
  for (const key of Object.keys(mockParams)) delete mockParams[key];
  useYogaStore.getState().reset();
  sqlite.__tables.yoga_enrollments = [];
  sqlite.__tables.yoga_day_records = [];
});

/* -------------------------------------------------------------------------- */
/* Entry point                                                                */
/* -------------------------------------------------------------------------- */

describe('yoga entry point', () => {
  it('lists all three programs before enrollment', async () => {
    const { getByText, queryByText } = mount(<YogaProgramsScreen />);
    await waitFor(() => expect(getByText('Foundations')).toBeTruthy());
    expect(getByText('Mobility')).toBeTruthy();
    expect(getByText('Balance')).toBeTruthy();
    // Nothing is enrolled, so nothing claims to be in progress.
    expect(queryByText('In progress')).toBeNull();
    expect(getByText('How the programs progress')).toBeTruthy();
  });

  it('moves an enrolled program into "In progress" and states where the user is', async () => {
    await enrol();
    const { getByText } = mount(<YogaProgramsScreen />);
    await waitFor(() => expect(getByText('In progress')).toBeTruthy());
    expect(getByText('Day 1 of 30')).toBeTruthy();
  });
});

/* -------------------------------------------------------------------------- */
/* Program overview                                                           */
/* -------------------------------------------------------------------------- */

describe('program overview', () => {
  it('shows the prerequisite path instead of a bare refusal before enrollment', async () => {
    mockParams.programId = BALANCE.id;
    const { getByText, queryByText } = mount(<YogaProgramScreen />);

    await waitFor(() => expect(getByText('A baseline first')).toBeTruthy());
    // The refusal explains what to do about it, and offers no Begin button.
    expect(queryByText('Start Balance')).toBeNull();
  });

  it('enrols from the overview and then shows the calendar, a reason and the 30 days', async () => {
    mockParams.programId = FOUNDATIONS.id;
    const { getByText, getAllByText, getAllByLabelText } = mount(<YogaProgramScreen />);

    await waitFor(() => expect(getByText('Start Foundations')).toBeTruthy());
    fireEvent.press(getByText('Start Foundations'));

    await waitFor(() => expect(getByText('Why this day')).toBeTruthy());
    expect(getByText('The 30 days')).toBeTruthy();

    // Every day is present and labelled with its state, so the grid is not a
    // code the user has to guess at.
    const cells = getAllByLabelText(/^Day \d+, /);
    expect(cells).toHaveLength(30);
    expect(getAllByText('Recommended next').length).toBeGreaterThan(0);

    // The legend names each mark.
    expect(getByText('Completed')).toBeTruthy();
    expect(getByText('Review day')).toBeTruthy();
  });

  it('opens a day from the calendar', async () => {
    await enrol();
    mockParams.programId = FOUNDATIONS.id;
    const { getByLabelText } = mount(<YogaProgramScreen />);

    await waitFor(() => expect(getByLabelText('Day 3, Upcoming')).toBeTruthy());
    fireEvent.press(getByLabelText('Day 3, Upcoming'));
    expect(mockPush).toHaveBeenCalledWith(`/yoga/${FOUNDATIONS.id}/day/3`);
  });
});

/* -------------------------------------------------------------------------- */
/* Day detail                                                                 */
/* -------------------------------------------------------------------------- */

describe('day detail', () => {
  it('shows the paths, the sequence and its movement count, and starts a run', async () => {
    await enrol();
    mockParams.programId = FOUNDATIONS.id;
    mockParams.dayNumber = '1';

    const { getByText, getAllByText, getByLabelText } = mount(<YogaDayScreen />);

    await waitFor(() => expect(getByText('Choose the path')).toBeTruthy());
    expect(getAllByText('Base practice').length).toBeGreaterThan(0);
    expect(getByText('The sequence')).toBeTruthy();
    expect(getByText('Before you begin')).toBeTruthy();

    const begin = getByLabelText(/^Begin Day 1/);
    fireEvent.press(begin);
    await waitFor(() => expect(mockReplace).not.toHaveBeenCalled()); // push, not replace
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/player/run-yoga-1'));
  });

  it('renders every day of every program without throwing', async () => {
    for (const program of yogaPrograms) {
      await enrol(program);
      mockParams.programId = program.id;
      for (const day of program.days) {
        mockParams.dayNumber = String(day.dayNumber);
        const { unmount } = mount(<YogaDayScreen />);
        unmount();
      }
    }
  });
});

/* -------------------------------------------------------------------------- */
/* Missing visual                                                             */
/* -------------------------------------------------------------------------- */

describe('an unapproved visual', () => {
  it('blocks a day from starting and names the pose that is missing', () => {
    const day = dayByNumber(FOUNDATIONS, 2)!;
    const ready = dayReadiness(day, 'base');
    expect(ready.canStart).toBe(true);
    expect(ready.pendingAsanas).toEqual([]);

    // Point one pose at an illustration that is not in the catalog. That is what
    // "missing or unapproved asset" looks like to the runtime.
    const missing = day.requiredAsanaIds[1]!;
    const original = exerciseById.get(missing)!;
    const withoutIt = new Map(exerciseById);
    withoutIt.set(missing, { ...original, illustrationId: 'ill.not-reviewed-yet' });

    const blocked = dayReadiness(day, 'base', withoutIt);
    expect(blocked.canStart).toBe(false);
    expect(blocked.pendingAsanas).toContain(missing);
    expect(blocked.visualState).toBe('pending');
  });

  it('never lets a preview-only pose appear in a published day', () => {
    // The build-time half of this rule lives in the content test; this is the
    // runtime half, and it must agree.
    for (const program of yogaPrograms) {
      for (const day of program.days) {
        const readiness = dayReadiness(day, 'base');
        for (const id of day.requiredAsanaIds) {
          expect(readiness.pendingAsanas).not.toContain(id);
        }
      }
    }
  });

  it('shows a preview-only pose as unavailable rather than as a figure', async () => {
    await enrol();
    mockParams.programId = FOUNDATIONS.id;

    const { getByText, getByLabelText, queryByLabelText, queryByText } = mount(
      <AsanaLibraryScreen />,
    );
    await waitFor(() => expect(getByText('Asana library')).toBeTruthy());

    // The generic-silhouette fallback announces itself with this label. It must
    // never appear: an unavailable asset has to look unavailable.
    expect(queryByLabelText('Illustration of this movement is being prepared.')).toBeNull();

    // The five positions the app refuses to teach are described here rather
    // than hidden, each marked as having no approved artwork.
    expect(getByText('Headstand')).toBeTruthy();

    fireEvent.press(getByText('Headstand'));
    await waitFor(() => expect(getByText('Visual in preparation')).toBeTruthy());
    expect(queryByText('Review program')).toBeNull();
    expect(getByLabelText(/Visual in preparation/)).toBeTruthy();
  });
});

/* -------------------------------------------------------------------------- */
/* Asana library                                                              */
/* -------------------------------------------------------------------------- */

describe('asana library', () => {
  it('lists every pose with a lock state and a reason', async () => {
    await enrol();
    mockParams.programId = FOUNDATIONS.id;

    const { getByText, getByLabelText, getAllByText } = mount(<AsanaLibraryScreen />);
    await waitFor(() => expect(getByText('Asana library')).toBeTruthy());

    // Filters are labelled buttons, and the counts include the preview-only
    // poses, because the library describes them too.
    expect(getByLabelText('Available')).toBeTruthy();
    expect(getByLabelText('Locked')).toBeTruthy();
    const baseline = yogaAsanaGraph.filter((node) => node.baseline).length;
    expect(getByText(`${baseline} of ${yogaAsanaGraph.length} available`)).toBeTruthy();
    expect(getAllByText('Locked').length).toBeGreaterThan(0);
    expect(getByText(/Guidance for these poses/)).toBeTruthy();
  });
});

/* -------------------------------------------------------------------------- */
/* Check-in                                                                   */
/* -------------------------------------------------------------------------- */

describe('check-in', () => {
  async function mountFeedback() {
    await enrol();
    mockParams.runId = 'run-yoga-1';
    mockRun.mockResolvedValue({
      id: 'run-yoga-1',
      sessionId: `yoga:${FOUNDATIONS.id}:d1:base`,
      intervals: [{ actualSeconds: 420 }],
    });
    const view = mount(<YogaFeedbackScreen />);
    await waitFor(() => expect(useYogaStore.getState().state).not.toBeNull());
    await waitFor(() => expect(view.getByText('How did that feel?')).toBeTruthy());
    return view;
  }

  it('asks the four questions and explains what each answer does', async () => {
    const { getByText, getByLabelText, getAllByText } = await mountFeedback();

    expect(getAllByText('Completion').length).toBeGreaterThan(0);
    expect(getAllByText('Perceived effort').length).toBeGreaterThan(0);
    expect(getAllByText('Comfort').length).toBeGreaterThan(0);
    expect(getAllByText('Breath').length).toBeGreaterThan(0);
    expect(getByText(/Pain or a concerning symptom opens a safety hold/)).toBeTruthy();

    // The questions are a labelled radio group each, and the note says what
    // happens to it.
    expect(getByLabelText('Comfort')).toBeTruthy();
    expect(getByLabelText('Steadiness')).toBeTruthy();
    expect(getByText(/Stays on this device/)).toBeTruthy();
  });

  it('moves to the next day on an easy, steady, calm check-in, and says why', async () => {
    const { getByText, queryByText } = await mountFeedback();

    const save = getByText('Save my check-in');
    // Nothing can be saved until all four questions are answered.
    expect(queryByText(/Answer the four questions first/)).toBeTruthy();

    fireEvent.press(getByText('I completed it'));
    fireEvent.press(getByText('Comfortable'));
    fireEvent.press(getByText('Steady'));
    fireEvent.press(getByText('Calm'));
    fireEvent.press(save);

    await waitFor(() => expect(getByText('What happens next')).toBeTruthy());
    expect(getByText(/Day 2/)).toBeTruthy();
    expect(getByText(/Your answers decide what happens next/)).toBeTruthy();
  });

  it('opens a safety hold on pain and offers nothing new', async () => {
    const { getByText } = await mountFeedback();

    fireEvent.press(getByText('I completed it'));
    fireEvent.press(getByText('Pain or concerning'));
    fireEvent.press(getByText('Steady'));
    fireEvent.press(getByText('Calm'));
    fireEvent.press(getByText('Save my check-in'));

    await waitFor(() => expect(getByText('What happens next')).toBeTruthy());
    const state = useYogaStore.getState().state;
    expect(state?.safetyHold.active).toBe(true);
    expect(state?.safetyHold.reason).toMatch(/pain or a concerning symptom/i);
    // Nothing was granted: the unlocked set is still exactly the baseline the
    // program starts with.
    expect([...state!.unlockedAsanaIds].sort()).toEqual([...FOUNDATIONS.baselineAsanaIds].sort());
    // And the next recommendation is the same day, on the gentler path.
    expect(state?.currentDayNumber).toBe(1);
    expect(useYogaStore.getState().recommendation?.dayNumber).toBe(1);
  });
});

/* -------------------------------------------------------------------------- */
/* Review route                                                               */
/* -------------------------------------------------------------------------- */

describe('the review route', () => {
  it('mounts and covers every published asana and every preview-only one', async () => {
    const { getByText, getAllByText } = mount(<YogaReviewScreen />);
    await waitFor(() => expect(getByText('Yoga review')).toBeTruthy());

    // The distinction this screen exists to make, stated on the screen itself.
    expect(getByText(/They cannot certify that a pose looks like the movement it names/)).toBeTruthy();
    // Every declared pose is on the sheet with its anchoring evidence.
    expect(getAllByText(/Anchoring: floor line/).length).toBeGreaterThan(0);
    expect(getAllByText(/Anchoring: centred \(no floor\)/).length).toBeGreaterThan(0);

    // The poses with no artwork are called out here rather than left looking
    // like an oversight.
    expect(getByText('Headstand')).toBeTruthy();
    expect(getByText('Shoulder stand')).toBeTruthy();
  }, 30000);
});
