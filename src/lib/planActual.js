// Plan vs actual of a phase or sprint: its planned end date against when it
// was really finished, counted in calendar days (the viewer's local days).

const DAY = 864e5;

/** 'YYYY-MM-DD' (a planned date) or an ISO timestamp -> a local calendar day number. */
export function localDay(value) {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
    const [y, m, d] = String(value).split('-').map(Number);
    return Math.round(new Date(y, m - 1, d).getTime() / DAY);
  }
  const at = new Date(value);
  return Math.round(new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime() / DAY);
}

/**
 * How a phase or sprint stands against its plan:
 * - done_on_time / done_late (by `days`): finished on or before / after the planned end;
 * - overdue (by `days`): not finished and the planned end has passed;
 * - null: nothing to compare (no planned end, or still within the plan).
 */
export function scheduleState({ endDate, completedAt, finished }, today = new Date()) {
  const end = localDay(endDate);
  if (end == null) return null;
  if (finished && completedAt) {
    const late = localDay(completedAt) - end;
    return late > 0 ? { kind: 'done_late', days: late } : { kind: 'done_on_time', days: 0 };
  }
  const overdue = localDay(today.toISOString()) - end;
  return !finished && overdue > 0 ? { kind: 'overdue', days: overdue } : null;
}

/** The text that goes with a state: "On time", "3 days late", "2 days overdue". */
export function scheduleLabel(state, t) {
  if (!state) return '';
  if (state.kind === 'done_on_time') return t('planActual.on_time');
  if (state.kind === 'done_late') return t('planActual.late_by', { count: state.days });
  return t('planActual.overdue_by', { count: state.days });
}

// Tailwind classes per state: the actual-time bar and the small badge
export const SCHEDULE_TONE = {
  done_on_time: {
    bar: 'bg-[color:var(--color-success)]',
    badge: 'bg-[color:var(--color-success)]/12 text-[color:var(--color-success)]',
  },
  done_late: {
    bar: 'bg-[color:var(--color-destructive)]',
    badge: 'bg-[color:var(--color-destructive)]/12 text-[color:var(--color-destructive)]',
  },
  overdue: {
    bar: 'bg-[color:var(--color-warning)]',
    badge: 'bg-[color:var(--color-warning)]/15 text-[color:var(--color-warning)]',
  },
};
