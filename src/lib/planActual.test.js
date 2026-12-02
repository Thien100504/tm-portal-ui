import { describe, expect, it } from 'vitest';
import { localDay, scheduleState } from './planActual';

const TODAY = new Date(2026, 11, 10, 9, 0); // 10 Dec 2026, local

describe('scheduleState', () => {
  it('compares the finish day with the planned end day', () => {
    const finishedAt = (d, h) => new Date(2026, 11, d, h).toISOString();
    expect(
      scheduleState({ endDate: '2026-12-05', completedAt: finishedAt(5, 22), finished: true })
    ).toEqual({ kind: 'done_on_time', days: 0 });
    expect(
      scheduleState({ endDate: '2026-12-05', completedAt: finishedAt(8, 1), finished: true })
    ).toEqual({ kind: 'done_late', days: 3 });
  });

  it('calls an unfinished one overdue only once its end day has passed', () => {
    expect(scheduleState({ endDate: '2026-12-07', finished: false }, TODAY)).toEqual({
      kind: 'overdue',
      days: 3,
    });
    expect(scheduleState({ endDate: '2026-12-10', finished: false }, TODAY)).toBeNull();
  });

  it('has nothing to say without a planned end', () => {
    expect(
      scheduleState({ endDate: null, completedAt: TODAY.toISOString(), finished: true })
    ).toBeNull();
  });
});

describe('localDay', () => {
  it('reads a planned date and a timestamp of the same local day alike', () => {
    expect(localDay('2026-12-05')).toBe(localDay(new Date(2026, 11, 5, 23, 30).toISOString()));
  });
});
