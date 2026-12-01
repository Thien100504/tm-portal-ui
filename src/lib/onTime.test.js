import { describe, expect, it } from 'vitest';
import { periodRange, rateTone, teamTotals } from './onTime';

describe('periodRange', () => {
  it('ends today and counts today as one of the days', () => {
    expect(periodRange(7, new Date(2026, 11, 2))).toEqual({
      dateFrom: '2026-11-26',
      dateTo: '2026-12-02',
    });
  });
});

describe('rateTone', () => {
  it('grades the rate and has nothing to say without one', () => {
    expect(rateTone(80)).toBe('good');
    expect(rateTone(79.9)).toBe('fair');
    expect(rateTone(49)).toBe('poor');
    expect(rateTone(null)).toBeNull();
  });
});

describe('teamTotals', () => {
  it('rates the team over the tasks that had a deadline', () => {
    const totals = teamTotals([
      { done: 5, on_time: 3, late: 1, overdue_now: 0 },
      { done: 2, on_time: 0, late: 2, overdue_now: 3 },
      { done: 1, on_time: 0, late: 0, overdue_now: 0 }, // no deadline
    ]);
    expect(totals).toEqual({ done: 8, onTime: 3, late: 3, overdueNow: 3, rate: 50 });
  });

  it('has no rate when no task had a deadline', () => {
    expect(teamTotals([]).rate).toBeNull();
  });
});
