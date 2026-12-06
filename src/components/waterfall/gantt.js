import { clampZoom, isWeekend, weekday } from '@/lib/gantt';

// The standard Waterfall phases (names come from the translations)
export const TEMPLATE = ['requirements', 'design', 'build', 'testing', 'release'];

export const STATUS_STYLE = {
  planned: 'bg-muted text-muted-foreground',
  in_progress: 'bg-[color:var(--color-ai)]/15 text-[color:var(--color-ai)]',
  done: 'bg-[color:var(--color-success)]/15 text-[color:var(--color-success)]',
};

export const BAR_STYLE = {
  planned: 'bg-muted-foreground/25',
  in_progress: 'bg-[color:var(--color-ai)]/35',
  done: 'bg-[color:var(--color-success)]/35',
};

export const FILL_STYLE = {
  planned: 'bg-muted-foreground/40',
  in_progress: 'bg-[color:var(--color-ai)]',
  done: 'bg-[color:var(--color-success)]',
};

// Gate refusals a project manager can override
export const OVERRIDABLE = {
  'phase.error_previous_not_done': 'start',
  'phase.error_tasks_not_done': 'complete',
};

const DAY = 864e5;

export const isoOf = (day) => new Date(day * DAY).toISOString().slice(0, 10);

/** A day number as 'dd/MM' (or 'dd/MM/yyyy'), in the user's language. */
export function fmtDay(day, locale, withYear = false) {
  return new Date(day * DAY).toLocaleDateString(locale === 'vi-VN' ? 'en-GB' : locale, {
    day: '2-digit',
    month: '2-digit',
    ...(withYear ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  });
}

// The name column (w-72) stays put while the timeline scrolls sideways
export const NAME_COL = 288;

export const ZOOM_KEY = 'tm-waterfall-zoom';

export function loadZoom() {
  try {
    const saved = localStorage.getItem(ZOOM_KEY);
    const px = Number(saved);
    return saved && saved !== 'fit' && px ? clampZoom(px) : 'fit';
  } catch {
    return 'fit';
  }
}

/** `days` days as a share of the visible range (positions inside a track). */
export const pct = (days, range) => `${(days / range.days) * 100}%`;

/** The month labels of the timeline header: each month's share of `range`. */
export function monthLabels(range, locale) {
  if (!range) return [];
  const out = [];
  let cursor = new Date(range.from * DAY);
  cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), 1));
  while (cursor.getTime() / DAY <= range.to) {
    const start = Math.max(cursor.getTime() / DAY, range.from);
    const next = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1));
    const end = Math.min(next.getTime() / DAY - 1, range.to);
    out.push({
      key: cursor.toISOString(),
      label: cursor.toLocaleDateString(locale, {
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }),
      left: ((start - range.from) / range.days) * 100,
      width: ((end - start + 1) / range.days) * 100,
    });
    cursor = next;
  }
  return out;
}

/**
 * Zoomed in far enough, a row of days ('day') or of weeks ('week') under the
 * months, and the weekend days to shade.
 */
export function dayTicks(range, tickMode, locale) {
  if (!range || !tickMode) return { ticks: [], weekends: [] };
  const out = [];
  const off = [];
  for (let d = range.from; d <= range.to; d += 1) {
    if (isWeekend(d)) off.push(d);
    if (tickMode === 'day') {
      out.push({ day: d, span: 1, label: new Date(d * DAY).getUTCDate(), off: isWeekend(d) });
    } else if (weekday(d) === 1) {
      out.push({ day: d, span: 7, label: fmtDay(d, locale) });
    }
  }
  return { ticks: out, weekends: off };
}
