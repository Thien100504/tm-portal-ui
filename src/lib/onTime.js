import { format, subDays } from 'date-fns';

// The periods the on-time report offers, in days ending today
export const ON_TIME_PERIODS = [7, 30, 90];

/** The API's date_from/date_to for the last `days` days, today included. */
export function periodRange(days, today = new Date()) {
  return {
    dateFrom: format(subDays(today, days - 1), 'yyyy-MM-dd'),
    dateTo: format(today, 'yyyy-MM-dd'),
  };
}

/** good / fair / poor for an on-time rate in %, or null when nothing was judged. */
export function rateTone(rate) {
  if (rate === null || rate === undefined) return null;
  if (rate >= 80) return 'good';
  if (rate >= 50) return 'fair';
  return 'poor';
}

/** The whole team's numbers, with the rate over the tasks that had a deadline. */
export function teamTotals(members = []) {
  const sum = (key) => members.reduce((n, m) => n + (m[key] || 0), 0);
  const onTime = sum('on_time');
  const late = sum('late');
  const judged = onTime + late;
  return {
    done: sum('done'),
    onTime,
    late,
    overdueNow: sum('overdue_now'),
    rate: judged ? Math.round((onTime * 1000) / judged) / 10 : null,
  };
}
