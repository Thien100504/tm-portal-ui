import { Diamond } from 'lucide-react';
import { SCHEDULE_TONE, scheduleLabel, scheduleState } from '@/lib/planActual';
import { dayOf, localIso, todayDay } from '@/lib/gantt';

import { BAR_STYLE, FILL_STYLE, fmtDay, pct } from '@/components/waterfall/gantt';

/**
 * The planned bar (start_date to end_date, filled with the task progress) and,
 * under it, a thin bar for when the phase really ran (started_at to
 * completed_at, or to today while it runs): green when it finished on time,
 * red when late, amber while it runs past its planned end.
 *
 * For a project manager the planned bar can be dragged to move the phase,
 * its edges to change one date, and a click opens the phase form.
 */
export function Bar({
  phase,
  range,
  t,
  locale,
  interactive,
  dragging,
  onGrab,
  onEdit,
  onNudge,
  onHover,
}) {
  const start = dayOf(phase.start_date);
  const end = dayOf(phase.end_date) ?? start;
  const actualStart = phase.started_at ? dayOf(localIso(phase.started_at)) : null;
  const actualEnd = phase.completed_at
    ? dayOf(localIso(phase.completed_at))
    : actualStart != null
      ? dayOf(localIso(new Date()))
      : null;
  if (start == null && actualStart == null) return null;

  const state = scheduleState({
    endDate: phase.end_date,
    completedAt: phase.completed_at,
    finished: phase.status === 'done',
  });
  const label = scheduleLabel(state, t);
  const span = (from, to) => ({
    left: pct(from - range.from, range),
    width: `max(${pct(to - from + 1, range)}, 6px)`,
  });
  const lastDay = Math.max(end ?? -Infinity, actualEnd ?? -Infinity);
  const progress = phase.task_count ? (phase.done_count / phase.task_count) * 100 : 0;
  const hover = (part) => ({
    onMouseEnter: (e) => onHover(e, { phase, part }),
    onMouseLeave: () => onHover(null),
  });
  const edge = (mode, side) => (
    <span
      onPointerDown={(e) => onGrab(e, { phase, mode })}
      // at most a quarter of the bar each, so a short bar can still be moved
      className={`absolute inset-y-0 ${side} w-[min(8px,25%)] flex items-center justify-center cursor-ew-resize`}
    >
      <span className="w-0.5 h-2.5 rounded-full bg-foreground/50 opacity-0 group-hover/bar:opacity-100 transition-opacity" />
    </span>
  );

  return (
    <>
      {start != null && (
        <div
          {...hover('plan')}
          role={interactive ? 'button' : undefined}
          tabIndex={interactive ? 0 : undefined}
          aria-label={interactive ? `${t('waterfall.edit_phase')}: ${phase.name}` : undefined}
          onPointerDown={interactive ? (e) => onGrab(e, { phase, mode: 'move' }) : undefined}
          onClick={interactive ? () => onEdit(phase) : undefined}
          onKeyDown={
            interactive
              ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onEdit(phase);
                  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                    // a day earlier or later; with Shift only the end moves
                    e.preventDefault();
                    onNudge(phase, e.shiftKey ? 'end' : 'move', e.key === 'ArrowRight' ? 1 : -1);
                  }
                }
              : undefined
          }
          className={`group/bar absolute top-2 h-4 rounded-md overflow-hidden ${BAR_STYLE[phase.status]} ${
            interactive
              ? `touch-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-ai)] ${
                  dragging
                    ? 'cursor-grabbing ring-2 ring-[color:var(--color-ai)]/70 shadow-md'
                    : 'cursor-grab hover:ring-2 hover:ring-[color:var(--color-ai)]/40'
                }`
              : ''
          }`}
          style={span(start, end)}
        >
          <div className={`h-full ${FILL_STYLE[phase.status]}`} style={{ width: `${progress}%` }} />
          {interactive && (
            <>
              {edge('start', 'left-0')}
              {edge('end', 'right-0')}
            </>
          )}
        </div>
      )}
      {actualStart != null && (
        <div
          {...hover('actual')}
          className={`absolute top-[28px] h-1.5 rounded-full ${
            state ? SCHEDULE_TONE[state.kind].bar : 'bg-foreground/35'
          }`}
          style={span(actualStart, actualEnd)}
        />
      )}
      {dragging && start != null ? (
        // the dates it will get, while it is dragged
        <span
          className="absolute top-1.5 ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap bg-foreground text-background shadow-sm pointer-events-none"
          style={{ left: pct(end + 1 - range.from, range) }}
        >
          {fmtDay(start, locale)} → {fmtDay(end, locale)} ·{' '}
          {t('waterfall.days_count', { count: end - start + 1 })}
        </span>
      ) : (
        label &&
        state.kind !== 'done_on_time' && (
          <span
            className={`absolute top-1.5 ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-medium whitespace-nowrap pointer-events-none ${SCHEDULE_TONE[state.kind].badge}`}
            style={{ left: pct(lastDay + 1 - range.from, range) }}
          >
            {label}
          </span>
        )
      )}
    </>
  );
}

/** A task's deadline; whoever may edit tasks can drag it to another day. */
export function Milestone({
  task,
  day,
  range,
  t,
  locale,
  canDrag,
  dragging,
  onGrab,
  onNudge,
  onOpen,
  onHover,
}) {
  if (day == null) return null;
  const done = task.status === 'done';
  return (
    <button
      type="button"
      aria-label={`${t('waterfall.deadline')}: ${task.title}`}
      onPointerDown={canDrag ? (e) => onGrab(e, { task }) : undefined}
      onClick={() => onOpen(task)}
      onKeyDown={
        canDrag
          ? (e) => {
              if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
              e.preventDefault();
              onNudge(task, e.key === 'ArrowRight' ? 1 : -1);
            }
          : undefined
      }
      onMouseEnter={(e) => onHover(e, { task })}
      onMouseLeave={() => onHover(null)}
      className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 p-1 rounded transition-transform hover:scale-125 focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-ai)] ${
        canDrag ? `touch-none ${dragging ? 'cursor-grabbing scale-125' : 'cursor-grab'}` : ''
      }`}
      style={{ left: pct(day - range.from + 0.5, range) }}
    >
      <Diamond
        className={`w-3 h-3 fill-current ${
          done
            ? 'text-[color:var(--color-success)]'
            : day < todayDay()
              ? 'text-[color:var(--color-destructive)]'
              : 'text-[color:var(--color-ai)]'
        }`}
      />
      {dragging && (
        <span className="absolute left-full top-1/2 -translate-y-1/2 ml-1 px-1.5 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap bg-foreground text-background shadow-sm pointer-events-none">
          {fmtDay(day, locale, true)}
        </span>
      )}
    </button>
  );
}
