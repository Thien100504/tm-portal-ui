import { describe, expect, it } from 'vitest';
import { deadlineState, formatDeadline } from './deadline';

const NOW = new Date(2026, 11, 1, 10, 0); // 1 Dec 2026, 10:00 local

describe('deadlineState', () => {
  it('has nothing to say without a deadline', () => {
    expect(deadlineState(null, 'todo', NOW)).toBeNull();
  });

  it('counts calendar days, not hours', () => {
    // tomorrow 08:00 is less than 24 h away but still "1 day left"
    expect(deadlineState(new Date(2026, 11, 2, 8, 0), 'todo', NOW)).toEqual({
      kind: 'upcoming',
      days: 1,
    });
    expect(deadlineState(new Date(2026, 10, 28, 23, 59), 'review', NOW)).toEqual({
      kind: 'overdue',
      days: 3,
    });
  });

  it('tells today apart from already late today', () => {
    expect(deadlineState(new Date(2026, 11, 1, 23, 59), 'todo', NOW)).toEqual({ kind: 'today' });
    expect(deadlineState(new Date(2026, 11, 1, 9, 0), 'todo', NOW)).toEqual({
      kind: 'overdue',
      days: 0,
    });
  });

  it('is never late once done', () => {
    expect(deadlineState(new Date(2026, 10, 1), 'done', NOW)).toEqual({ kind: 'done' });
  });
});

describe('formatDeadline', () => {
  it('hides the 23:59 that a date-only pick stores', () => {
    expect(formatDeadline(new Date(2026, 11, 5, 23, 59, 59))).toBe('05/12/2026');
    expect(formatDeadline(new Date(2026, 11, 5, 14, 30))).toBe('05/12/2026 14:30');
  });
});
