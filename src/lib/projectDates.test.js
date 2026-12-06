import { describe, expect, it } from 'vitest';
import { afterProjectEnd, endsBeforeStart, timeProgress } from './projectDates';

describe('project dates', () => {
  it('an end before the start is refused; the same day or a missing date is fine', () => {
    expect(endsBeforeStart('2026-12-10', '2026-12-01')).toBe(true);
    expect(endsBeforeStart('2026-12-01', '2026-12-01')).toBe(false);
    expect(endsBeforeStart('', '2026-12-01')).toBe(false);
    expect(endsBeforeStart('2026-12-01', null)).toBe(false);
  });

  it('progress of a one-day project is a number, never NaN', () => {
    const day = '2026-12-06';
    const at = new Date(day).getTime();
    expect(timeProgress(day, day, at - 1).pct).toBe(0);
    expect(timeProgress(day, day, at).pct).toBe(100);
    expect(timeProgress('2026-12-01', '2026-12-11', new Date('2026-12-06').getTime()).pct).toBe(50);
    expect(timeProgress(null, '2026-12-11')).toEqual({ pct: 100, isOverdue: false });
  });

  it('a deadline after the project end is noticed, the last day itself is not', () => {
    expect(afterProjectEnd('2026-12-21', '2026-12-20')).toBe(true);
    expect(afterProjectEnd('2026-12-20', '2026-12-20')).toBe(false);
    expect(afterProjectEnd(new Date(2026, 11, 20, 23, 59).toISOString(), '2026-12-20')).toBe(false);
    expect(afterProjectEnd(null, '2026-12-20')).toBe(false);
    expect(afterProjectEnd('2026-12-21', null)).toBe(false);
  });
});
