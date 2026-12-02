/**
 * Timeline arithmetic for the Waterfall Gantt chart. Dates are whole days
 * since the epoch (UTC), as WaterfallPage's dayOf() gives them.
 */

// Pixels per day of the zoom presets, and how far Ctrl + wheel may go
export const ZOOM_PRESETS = { month: 4, week: 12, day: 32 };
export const MIN_PX_PER_DAY = 2;
export const MAX_PX_PER_DAY = 64;

export function clampZoom(pxPerDay) {
  return Math.min(MAX_PX_PER_DAY, Math.max(MIN_PX_PER_DAY, pxPerDay));
}

/**
 * The dates of a bar being dragged `delta` days:
 * - move: both ends shift together
 * - start / end: one edge moves, never past the other one
 * - draw: from the day the drag began (`anchor`) to the day under the pointer,
 *   in either direction
 */
export function dragDates(mode, start, end, delta, anchor = start) {
  switch (mode) {
    case 'move':
      return { start: start + delta, end: end + delta };
    case 'start':
      return { start: Math.min(start + delta, end), end };
    case 'end':
      return { start, end: Math.max(end + delta, start) };
    case 'draw': {
      const day = anchor + delta;
      return { start: Math.min(anchor, day), end: Math.max(anchor, day) };
    }
    default:
      return { start, end };
  }
}

/** 0 = Sunday ... 6 = Saturday (day 0, 1970-01-01, was a Thursday). */
export function weekday(day) {
  return (((day + 4) % 7) + 7) % 7;
}

export function isWeekend(day) {
  const d = weekday(day);
  return d === 0 || d === 6;
}

/** The same moment `days` days later (or earlier), as an ISO string. */
export function shiftIso(iso, days) {
  return new Date(Date.parse(iso) + days * 864e5).toISOString();
}

/** 'YYYY-MM-DD' or an ISO datetime -> whole days since the epoch (UTC). */
export function dayOf(value) {
  if (!value) return null;
  const [y, m, d] = String(value).slice(0, 10).split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 864e5;
}

/** A timestamp as its local 'YYYY-MM-DD', so it lines up with the planned dates. */
export function localIso(value) {
  const d = new Date(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The user's today, not UTC's: from 0h to 7h in Vietnam UTC is still yesterday. */
export function todayDay(now = new Date()) {
  return dayOf(localIso(now));
}

/**
 * The local day of a task deadline: a timestamp is read in local time like a
 * phase's start and finish, whatever hour it was saved at.
 */
export function deadlineDay(value) {
  if (!value) return null;
  return String(value).length <= 10 ? dayOf(value) : dayOf(localIso(value));
}
