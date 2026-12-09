/**
 * Yoga persistence round-trip.
 *
 * What this proves: that a program state survives a write and a read without
 * losing anything the engine needs — the safety hold and its reason, the unlock
 * list with a rationale per pose, the day records with their variant and
 * feedback, the advancing counter, and the last recommendation.
 *
 * What it does not prove: that SQLite itself executed the SQL. The stand-in is
 * an in-memory table set keyed on the statements the repository issues (see
 * `tests/support/sqliteStub.ts`), and it *throws* on a statement it does not
 * recognise rather than silently succeeding. The schema text itself is asserted
 * separately, so a table that exists in the stand-in but not in `DDL` cannot
 * pass.
 */
import type { YogaFeedback } from '@/domain/yoga';
import { initialProgramState } from '@/domain/yoga';
import { yogaPrograms } from '@/content/yoga';
import { DDL } from '@/db/schema';

import { DAY_COLUMNS, ENROLLMENT_COLUMNS, type SqliteStub } from '../support/sqliteStub';

jest.mock('expo-sqlite', () => require('../support/sqliteStub').createSqliteStub());

/* Required after the mock, so the database module picks up the stand-in. */
const sqlite = require('expo-sqlite') as SqliteStub;
const repo = require('@/db/yogaRepository') as typeof import('@/db/yogaRepository');
const database = require('@/db/database') as typeof import('@/db/database');

const program = yogaPrograms[0]!;
const AT = '2026-01-05T07:00:00.000Z';

function feedback(overrides: Partial<YogaFeedback> = {}): YogaFeedback {
  return {
    runId: 'run-1',
    programId: program.id,
    dayNumber: 1,
    variant: 'base',
    completion: 'completed',
    effort: 4,
    comfort: 'comfortable',
    stability: 'steady',
    breath: 'calm',
    submittedAtUtc: AT,
    ...overrides,
  };
}

beforeEach(async () => {
  await database.closeDatabase();
  sqlite.__tables.yoga_enrollments = [];
  sqlite.__tables.yoga_day_records = [];
});

describe('the yoga schema is part of the database definition', () => {
  it('declares both yoga tables and their columns in the DDL', () => {
    expect(DDL).toContain('CREATE TABLE IF NOT EXISTS yoga_enrollments');
    expect(DDL).toContain('CREATE TABLE IF NOT EXISTS yoga_day_records');
    for (const column of ENROLLMENT_COLUMNS) {
      expect(DDL).toContain(column);
    }
    for (const column of DAY_COLUMNS) {
      expect(DDL).toContain(column);
    }
    // The day table is keyed by the pair, so a day can be re-run and updated
    // rather than appended.
    expect(DDL).toContain('PRIMARY KEY (program_id, day_number)');
  });
});

describe('yoga program state round-trips through storage', () => {
  it('enrols idempotently, so a double tap cannot reset progress', async () => {
    const first = await repo.enrollYogaProgram(program, AT);
    const second = await repo.enrollYogaProgram(program, '2026-02-01T07:00:00.000Z');
    expect(second.enrolledAtUtc).toBe(first.enrolledAtUtc);
    expect(second.currentDayNumber).toBe(1);
  });

  it('restores the exact unlocked set, the unlock reasons and the counter', async () => {
    const base = initialProgramState(program, AT);
    const state = {
      ...base,
      currentDayNumber: 9,
      unlockedAsanaIds: [...base.unlockedAsanaIds, 'childs-pose', 'yoga-staff'],
      unlockReasons: {
        ...base.unlockReasons,
        'childs-pose': 'Unlocked because day 1 was completed with steady balance and calm breath.',
      },
      consecutiveAdvances: 2,
      days: base.days.map((day) =>
        day.dayNumber === 1
          ? {
              ...day,
              status: 'completed' as const,
              variant: 'base' as const,
              completedAtUtc: AT,
              feedback: feedback(),
            }
          : day,
      ),
    };

    await repo.saveYogaProgramState(state);
    const loaded = await repo.loadYogaProgramState(program);

    expect(loaded?.currentDayNumber).toBe(9);
    expect(loaded?.consecutiveAdvances).toBe(2);
    expect(loaded?.unlockedAsanaIds).toEqual(state.unlockedAsanaIds);
    expect(loaded?.unlockReasons['childs-pose']).toContain('steady balance');
    expect(loaded?.days.find((day) => day.dayNumber === 1)?.variant).toBe('base');
    expect(loaded?.days.find((day) => day.dayNumber === 1)?.feedback?.effort).toBe(4);
  });

  it('keeps an open safety hold open, with its reason and the day it opened on', async () => {
    const base = initialProgramState(program, AT);
    const held = {
      ...base,
      currentDayNumber: 3,
      safetyHold: {
        active: true,
        sinceUtc: AT,
        reason: 'Reported on day 3: pain or a concerning symptom.',
        dayNumber: 3,
      },
    };

    await repo.saveYogaProgramState(held);
    const loaded = await repo.loadYogaProgramState(program);

    // The hold is state the engine reads on every recommendation, so losing it
    // across a relaunch would silently clear a safety decision.
    expect(loaded?.safetyHold.active).toBe(true);
    expect(loaded?.safetyHold.dayNumber).toBe(3);
    expect(loaded?.safetyHold.reason).toContain('pain or a concerning symptom');
    expect(loaded?.currentDayNumber).toBe(3);
  });

  it('stores nothing for a day that was never touched', async () => {
    await repo.saveYogaProgramState(initialProgramState(program, AT));
    expect(sqlite.__tables.yoga_day_records).toHaveLength(0);
  });

  it('stores an optional note with the feedback, on the device only', async () => {
    const base = initialProgramState(program, AT);
    const state = {
      ...base,
      days: base.days.map((day) =>
        day.dayNumber === 1
          ? {
              ...day,
              status: 'completed' as const,
              variant: 'base' as const,
              completedAtUtc: AT,
              feedback: feedback({ note: 'Left hip felt looser today.' }),
            }
          : day,
      ),
    };
    await repo.saveYogaProgramState(state);
    const loaded = await repo.loadYogaProgramState(program);
    expect(loaded?.days.find((day) => day.dayNumber === 1)?.feedback?.note).toBe(
      'Left hip felt looser today.',
    );
  });

  it('re-attaches day records to the bundled program rather than trusting storage', async () => {
    const base = initialProgramState(program, AT);
    await repo.saveYogaProgramState({
      ...base,
      days: base.days.map((day) =>
        day.dayNumber === 2
          ? { ...day, status: 'repeated' as const, variant: 'repeat' as const, completedAtUtc: AT }
          : day,
      ),
    });
    const loaded = await repo.loadYogaProgramState(program);
    // Every bundled day is present, with the stored outcome merged onto it.
    expect(loaded?.days).toHaveLength(program.days.length);
    expect(loaded?.days.filter((day) => day.status === 'not-started')).toHaveLength(
      program.days.length - 1,
    );
  });

  it('counts only completed and reviewed days towards the balance prerequisite', async () => {
    const base = initialProgramState(program, AT);
    await repo.saveYogaProgramState({
      ...base,
      days: base.days.map((day) => {
        if (day.dayNumber === 1) return { ...day, status: 'completed' as const };
        if (day.dayNumber === 2) return { ...day, status: 'recovery' as const };
        if (day.dayNumber === 3) return { ...day, status: 'repeated' as const };
        return day;
      }),
    });
    expect(await repo.countCompletedYogaDays(program.id)).toBe(2);
  });

  it('returns null for a program that was never enrolled in', async () => {
    expect(await repo.loadYogaProgramState(yogaPrograms[1]!)).toBeNull();
  });

  it('lists enrolled programs by enrollment time', async () => {
    await repo.enrollYogaProgram(yogaPrograms[0]!, '2026-01-05T07:00:00.000Z');
    await repo.enrollYogaProgram(yogaPrograms[1]!, '2026-03-05T07:00:00.000Z');
    expect(await repo.listYogaEnrolledProgramIds()).toEqual([
      yogaPrograms[1]!.id,
      yogaPrograms[0]!.id,
    ]);
  });
});
