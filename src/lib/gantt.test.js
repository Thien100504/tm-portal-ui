import { describe, expect, it } from 'vitest';
import { clampZoom, dragDates, isWeekend, shiftIso, weekday } from './gantt';

describe('dragDates', () => {
  it('moves both ends together', () => {
    expect(dragDates('move', 10, 15, 3)).toEqual({ start: 13, end: 18 });
    expect(dragDates('move', 10, 15, -4)).toEqual({ start: 6, end: 11 });
  });

  it('moves one edge, never past the other', () => {
    expect(dragDates('start', 10, 15, 2)).toEqual({ start: 12, end: 15 });
    expect(dragDates('start', 10, 15, 9)).toEqual({ start: 15, end: 15 });
    expect(dragDates('end', 10, 15, -2)).toEqual({ start: 10, end: 13 });
    expect(dragDates('end', 10, 15, -9)).toEqual({ start: 10, end: 10 });
  });

  it('draws from the anchor in either direction', () => {
    expect(dragDates('draw', 20, 20, 4, 20)).toEqual({ start: 20, end: 24 });
    expect(dragDates('draw', 20, 20, -3, 20)).toEqual({ start: 17, end: 20 });
  });
});

describe('calendar helpers', () => {
  it('knows the weekday of a day number', () => {
    expect(weekday(0)).toBe(4); // 1970-01-01, a Thursday
    expect(weekday(Date.UTC(2026, 11, 5) / 864e5)).toBe(6); // a Saturday
    expect(isWeekend(Date.UTC(2026, 11, 6) / 864e5)).toBe(true); // Sunday
    expect(isWeekend(Date.UTC(2026, 11, 7) / 864e5)).toBe(false); // Monday
  });

  it('shifts a deadline by whole days and keeps its time', () => {
    expect(shiftIso('2026-12-02T16:59:00.000Z', 3)).toBe('2026-12-05T16:59:00.000Z');
    expect(shiftIso('2026-12-02T16:59:00Z', -2)).toBe('2026-11-30T16:59:00.000Z');
  });

  it('keeps the zoom within bounds', () => {
    expect(clampZoom(1)).toBe(2);
    expect(clampZoom(200)).toBe(64);
    expect(clampZoom(12)).toBe(12);
  });
});
