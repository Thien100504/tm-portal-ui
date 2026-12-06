import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';

import { SCHEDULE_TONE, scheduleLabel, scheduleState } from '@/lib/planActual';
import { dayOf, deadlineDay, localIso } from '@/lib/gantt';

import { STATUS_STYLE, fmtDay } from '@/components/waterfall/gantt';

/** Details of the bar or deadline under the pointer. */
export function HoverCard({ hover, t, locale, canManage, canEditTasks }) {
  const { phase, task, part } = hover;
  const above = hover.top > 200;
  const row = (term, value) => (
    <>
      <dt className="text-muted-foreground">{term}</dt>
      <dd className="text-foreground">{value}</dd>
    </>
  );

  let body;
  if (phase) {
    const start = dayOf(phase.start_date);
    const end = dayOf(phase.end_date) ?? start;
    const state = scheduleState({
      endDate: phase.end_date,
      completedAt: phase.completed_at,
      finished: phase.status === 'done',
    });
    const label = scheduleLabel(state, t);
    const percent = phase.task_count ? Math.round((phase.done_count / phase.task_count) * 100) : 0;
    body = (
      <>
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-semibold truncate">{phase.name}</span>
          <span
            className={`shrink-0 text-[10px] px-1.5 py-0.5 rounded ${STATUS_STYLE[phase.status]}`}
          >
            {t(`waterfall.status.${phase.status}`)}
          </span>
        </div>
        <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
          {start != null &&
            row(
              t('planActual.legend.plan'),
              `${fmtDay(start, locale, true)} → ${fmtDay(end, locale, true)} · ${t(
                'waterfall.days_count',
                { count: end - start + 1 }
              )}`
            )}
          {phase.started_at &&
            row(
              t('planActual.legend.actual'),
              `${fmtDay(dayOf(localIso(phase.started_at)), locale, true)} → ${
                phase.completed_at ? fmtDay(dayOf(localIso(phase.completed_at)), locale, true) : '…'
              }`
            )}
          {row(
            t('waterfall.progress'),
            t('waterfall.progress_value', {
              done: phase.done_count,
              total: phase.task_count,
              percent,
            })
          )}
        </dl>
        {label && (
          <span
            className={`mt-1.5 inline-block text-[10px] px-1.5 py-0.5 rounded ${SCHEDULE_TONE[state.kind].badge}`}
          >
            {label}
          </span>
        )}
        {canManage && part === 'plan' && (
          <p className="mt-1.5 text-[10px] text-muted-foreground">{t('waterfall.bar_hint')}</p>
        )}
      </>
    );
  } else {
    body = (
      <>
        <p className="font-semibold truncate">{task.title}</p>
        <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
          {row(t('waterfall.deadline'), fmtDay(deadlineDay(task.deadline), locale, true))}
        </dl>
        {canEditTasks && (
          <p className="mt-1.5 text-[10px] text-muted-foreground">{t('waterfall.deadline_hint')}</p>
        )}
      </>
    );
  }

  return createPortal(
    <motion.div
      role="tooltip"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{
        position: 'fixed',
        left: hover.x,
        top: above ? hover.top - 8 : hover.bottom + 8,
        transform: `translate(-50%, ${above ? '-100%' : '0'})`,
      }}
      className="z-[10001] pointer-events-none w-max max-w-[280px] px-3 py-2 text-[11px] rounded-lg bg-popover text-popover-foreground border border-border shadow-lg"
    >
      {body}
    </motion.div>,
    document.body
  );
}
