import { format } from 'date-fns';

/** A project's end is before its start (the API refuses it too). */
export function endsBeforeStart(start, end) {
  return Boolean(start && end && String(end).slice(0, 10) < String(start).slice(0, 10));
}

/**
 * How far through its dates a project is, in percent (0-100), and whether its
 * end has passed. A project that starts and ends on the same day is 0% before
 * it and 100% from it (the span is 0: dividing by it gave NaN%).
 */
export function timeProgress(start, end, now = Date.now()) {
  if (!start || !end) return { pct: 100, isOverdue: false };
  const from = new Date(start).getTime();
  const to = new Date(end).getTime();
  const span = to - from;
  const pct = span > 0 ? ((now - from) / span) * 100 : now >= from ? 100 : 0;
  return { pct: Math.min(100, Math.max(0, pct)), isOverdue: now > to };
}

/** The task's deadline (ISO time or yyyy-MM-dd) falls after the project's last
 * day, compared as the user's calendar dates. */
export function afterProjectEnd(deadline, projectEnd) {
  if (!deadline || !projectEnd) return false;
  const day = /^\d{4}-\d{2}-\d{2}$/.test(deadline)
    ? deadline
    : format(new Date(deadline), 'yyyy-MM-dd');
  return day > String(projectEnd).slice(0, 10);
}
