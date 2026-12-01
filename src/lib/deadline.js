import { differenceInCalendarDays, format } from 'date-fns';

/**
 * How a task stands against its deadline, counted in calendar days:
 * null (no deadline), 'done', 'upcoming' (days left), 'today' or 'overdue' (days late).
 */
export function deadlineState(deadline, status, now = new Date()) {
  if (!deadline) return null;
  if (status === 'done') return { kind: 'done' };
  const due = new Date(deadline);
  const days = differenceInCalendarDays(due, now);
  if (days > 0) return { kind: 'upcoming', days };
  if (days < 0) return { kind: 'overdue', days: -days };
  return due < now ? { kind: 'overdue', days: 0 } : { kind: 'today' };
}

/** The deadline as a date; with its time only when one was set (pickers use 23:59). */
export function formatDeadline(deadline, locale) {
  const due = new Date(deadline);
  const endOfDay = due.getHours() === 23 && due.getMinutes() === 59;
  return format(due, endOfDay ? 'dd/MM/yyyy' : 'dd/MM/yyyy HH:mm', { locale });
}

/** The short text next to a deadline: "3 days left", "2 days late"... */
export function deadlineHint(state, t) {
  if (!state || state.kind === 'done') return '';
  if (state.kind === 'upcoming') return t('taskDetail.due_in', { count: state.days });
  if (state.kind === 'today') return t('taskDetail.due_today');
  return state.days > 0
    ? t('taskDetail.overdue_by', { count: state.days })
    : t('taskDetail.overdue');
}
