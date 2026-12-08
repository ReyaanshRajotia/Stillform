/**
 * Jest setup.
 *
 * Only native modules that unit tests touch are mocked. Domain, content and
 * timer modules are pure TypeScript and run unmocked.
 */
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(async () => undefined),
  notificationAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success' },
}));

jest.mock('expo-speech', () => ({
  speak: jest.fn(),
  stop: jest.fn(async () => undefined),
}));

jest.mock('expo-keep-awake', () => ({
  useKeepAwake: jest.fn(),
  activateKeepAwakeAsync: jest.fn(async () => undefined),
  deactivateKeepAwake: jest.fn(),
}));

/**
 * Reanimated needs its native worklets runtime to exist; component tests render
 * against the library's own mock instead. This does not weaken the timing or
 * worklet guarantees — those are covered by the pure domain tests and by
 * `tests/unit/worklets.test.ts`, which inspects the real compiled worklets.
 */
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
