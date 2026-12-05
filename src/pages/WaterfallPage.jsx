import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  GanttChart,
  Plus,
  Play,
  CheckCircle2,
  RotateCcw,
  Pencil,
  Trash2,
  ChevronRight,
  ChevronDown,
  ArrowUp,
  ArrowDown,
  Loader2,
  Sparkles,
  Diamond,
  LocateFixed,
} from 'lucide-react';
import taskService from '@/services/taskService';
import phaseService from '@/services/phaseService';
import projectService from '@/services/projectService';
import { useProjectPhases } from '@/hooks/useProjectPhases';
import { useProjectPermissions } from '@/hooks/useProjectPermissions';
import { getApiError } from '@/lib/apiError';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import DatePicker from '@/components/ui/DatePicker';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import TaskDetailModal from '@/components/TaskDetailModal';
import CreateTaskModal from '@/components/CreateTaskModal';
import EditProjectModal from '@/components/EditProjectModal';
import PlanActualLegend from '@/components/ui/PlanActualLegend';
import { SCHEDULE_TONE, scheduleLabel, scheduleState } from '@/lib/planActual';
import {
  ZOOM_PRESETS,
  clampZoom,
  dayOf,
  deadlineDay,
  dragDates,
  isWeekend,
  localIso,
  shiftIso,
  todayDay,
  weekday,
} from '@/lib/gantt';

// The standard Waterfall phases (names come from the translations)
const TEMPLATE = ['requirements', 'design', 'build', 'testing', 'release'];

const STATUS_STYLE = {
  planned: 'bg-muted text-muted-foreground',
  in_progress: 'bg-[color:var(--color-ai)]/15 text-[color:var(--color-ai)]',
  done: 'bg-[color:var(--color-success)]/15 text-[color:var(--color-success)]',
};
const BAR_STYLE = {
  planned: 'bg-muted-foreground/25',
  in_progress: 'bg-[color:var(--color-ai)]/35',
  done: 'bg-[color:var(--color-success)]/35',
};
const FILL_STYLE = {
  planned: 'bg-muted-foreground/40',
  in_progress: 'bg-[color:var(--color-ai)]',
  done: 'bg-[color:var(--color-success)]',
};

// Gate refusals a project manager can override
const OVERRIDABLE = {
  'phase.error_previous_not_done': 'start',
  'phase.error_tasks_not_done': 'complete',
};

const DAY = 864e5;
const isoOf = (day) => new Date(day * DAY).toISOString().slice(0, 10);

const inputClass =
  'w-full bg-background border border-border rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-[color:var(--color-ai)] focus:ring-1 focus:ring-[color:var(--color-ai)] transition-all';
const labelClass =
  'text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5';

function PhaseFormModal({ phase, onSubmit, onClose, isPending }) {
  const { t } = useTranslation();
  const [form, setForm] = useState({
    name: phase?.name || '',
    description: phase?.description || '',
    start_date: phase?.start_date || '',
    end_date: phase?.end_date || '',
  });
  const submit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onSubmit({
      name: form.name.trim(),
      description: form.description.trim() || null,
      start_date: form.start_date || null,
      end_date: form.end_date || null,
    });
  };
  return (
    <Modal
      title={phase ? t('waterfall.edit_phase') : t('waterfall.add_phase')}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="phase-form" size="sm" disabled={isPending}>
            {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {t('common.save')}
          </Button>
        </div>
      }
    >
      <form id="phase-form" onSubmit={submit} className="p-5 flex flex-col gap-4">
        <div>
          <label className={labelClass}>{t('waterfall.phase_name')}</label>
          <input
            autoFocus
            value={form.name}
            maxLength={100}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className={inputClass}
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>{t('waterfall.start_date')}</label>
            <DatePicker
              value={form.start_date}
              onChange={(e) => setForm({ ...form, start_date: e.target.value })}
            />
          </div>
          <div>
            <label className={labelClass}>{t('waterfall.end_date')}</label>
            <DatePicker
              value={form.end_date}
              min={form.start_date || undefined}
              onChange={(e) => setForm({ ...form, end_date: e.target.value })}
            />
          </div>
        </div>
        <div>
          <label className={labelClass}>{t('waterfall.description')}</label>
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className={`${inputClass} resize-none scrollbar-thin`}
          />
        </div>
      </form>
    </Modal>
  );
}

function TemplateModal({ defaultStart, onSubmit, onClose, isPending }) {
  const { t } = useTranslation();
  const [start, setStart] = useState(defaultStart || isoOf(todayDay()));
  const [days, setDays] = useState(14);
  return (
    <Modal
      title={t('waterfall.template_title')}
      icon={<Sparkles className="w-4 h-4 text-[color:var(--color-ai)]" />}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            size="sm"
            disabled={isPending}
            onClick={() =>
              onSubmit({
                names: TEMPLATE.map((key) => t(`waterfall.phases.${key}`)),
                start_date: start || null,
                days_per_phase: Math.max(1, Math.min(365, Number(days) || 14)),
              })
            }
          >
            {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {t('waterfall.template_create')}
          </Button>
        </div>
      }
    >
      <div className="p-5 flex flex-col gap-4">
        <ol className="text-[13px] space-y-1 list-decimal list-inside text-muted-foreground">
          {TEMPLATE.map((key) => (
            <li key={key}>{t(`waterfall.phases.${key}`)}</li>
          ))}
        </ol>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>{t('waterfall.start_date')}</label>
            <DatePicker value={start} onChange={(e) => setStart(e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>{t('waterfall.days_per_phase')}</label>
            <input
              type="number"
              min={1}
              max={365}
              value={days}
              onChange={(e) => setDays(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground">{t('waterfall.template_hint')}</p>
      </div>
    </Modal>
  );
}

function OverrideModal({ ctx, onConfirm, onClose, isPending }) {
  const { t } = useTranslation();
  const isStart = ctx.action === 'start';
  return (
    <Modal
      title={isStart ? t('waterfall.gate_start_title') : t('waterfall.gate_complete_title')}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button size="sm" disabled={isPending} onClick={onConfirm}>
            {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {isStart ? t('waterfall.start_anyway') : t('waterfall.complete_anyway')}
          </Button>
        </div>
      }
    >
      <p className="p-5 text-[13px] text-muted-foreground">
        {isStart
          ? t('waterfall.gate_start_body', { name: ctx.phase.name })
          : t('waterfall.gate_complete_body', { name: ctx.phase.name })}
      </p>
    </Modal>
  );
}

/** A day number as 'dd/MM' (or 'dd/MM/yyyy'), in the user's language. */
function fmtDay(day, locale, withYear = false) {
  return new Date(day * DAY).toLocaleDateString(locale === 'vi-VN' ? 'en-GB' : locale, {
    day: '2-digit',
    month: '2-digit',
    ...(withYear ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  });
}

// The name column (w-72) stays put while the timeline scrolls sideways
const NAME_COL = 288;
const ZOOM_KEY = 'tm-waterfall-zoom';

function loadZoom() {
  try {
    const saved = localStorage.getItem(ZOOM_KEY);
    const px = Number(saved);
    return saved && saved !== 'fit' && px ? clampZoom(px) : 'fit';
  } catch {
    return 'fit';
  }
}

/** `days` days as a share of the visible range (positions inside a track). */
const pct = (days, range) => `${(days / range.days) * 100}%`;

/**
 * The planned bar (start_date to end_date, filled with the task progress) and,
 * under it, a thin bar for when the phase really ran (started_at to
 * completed_at, or to today while it runs): green when it finished on time,
 * red when late, amber while it runs past its planned end.
 *
 * For a project manager the planned bar can be dragged to move the phase,
 * its edges to change one date, and a click opens the phase form.
 */
function Bar({ phase, range, t, locale, interactive, dragging, onGrab, onEdit, onNudge, onHover }) {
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
function Milestone({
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

/** Details of the bar or deadline under the pointer. */
function HoverCard({ hover, t, locale, canManage, canEditTasks }) {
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
      transition={{ duration: 0.12 }}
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

export default function WaterfallPage() {
  const { id: projectId } = useParams();
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'vi' ? 'vi-VN' : 'en-US';
  const qc = useQueryClient();
  const { can } = useProjectPermissions(projectId);
  const canManage = can('project.settings');
  const canEditTasks = can('task.update');
  const { project, isWaterfall, phases, isLoading } = useProjectPhases(projectId);

  const { data: tasks = [] } = useQuery({
    queryKey: ['tasks', projectId],
    queryFn: () => taskService.getTasks(projectId),
    enabled: !!projectId,
  });
  const { data: members = [] } = useQuery({
    queryKey: ['members', projectId],
    queryFn: () => projectService.listAllMembers(projectId),
    enabled: !!projectId,
  });

  const [collapsed, setCollapsed] = useState({}); // phase id -> true when folded
  const [showUnphased, setShowUnphased] = useState(false);
  const [phaseForm, setPhaseForm] = useState(null); // {} = new, phase = edit
  const [showTemplate, setShowTemplate] = useState(false);
  const [override, setOverride] = useState(null); // { phase, action }
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [openTask, setOpenTask] = useState(null);
  const [createIn, setCreateIn] = useState(null); // phase id for a new task
  const [editProject, setEditProject] = useState(false);

  const [zoom, setZoom] = useState(loadZoom); // 'fit' or pixels per day, as drawn
  const [zoomGoal, setZoomGoal] = useState(zoom); // where a zoom animation is going
  const [zoomLock, setZoomLock] = useState(null); // the range held while it runs
  const [viewWidth, setViewWidth] = useState(0);
  const [drag, setDrag] = useState(null); // { kind, id, start, end } while dragging
  const [hover, setHover] = useState(null); // { x, top, bottom, phase | task }
  const scrollRef = useRef(null);
  const pxRef = useRef(0);
  const pendingScroll = useRef(null);
  const fitPxRef = useRef(0);
  const zoomFrame = useRef(0);
  const animPx = useRef(0);
  const rangeAtRef = useRef(null);
  const timelineRef = useRef(null);
  const justDragged = useRef(false);
  const stopDrag = useRef(null);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['phases', projectId] });
    qc.invalidateQueries({ queryKey: ['tasks', projectId] });
  };
  const onError = (err) => toast.error(getApiError(err, t('common.error')));

  const saveMutation = useMutation({
    mutationFn: ({ id, data }) =>
      id ? phaseService.updatePhase(id, data) : phaseService.createPhase(projectId, data),
    onSuccess: () => {
      refresh();
      setPhaseForm(null);
    },
    onError,
  });
  const templateMutation = useMutation({
    mutationFn: (data) => phaseService.createTemplate(projectId, data),
    onSuccess: () => {
      refresh();
      setShowTemplate(false);
    },
    onError,
  });
  const moveMutation = useMutation({
    mutationFn: ({ id, position }) => phaseService.updatePhase(id, { position }),
    onSuccess: refresh,
    onError,
  });
  const deleteMutation = useMutation({
    mutationFn: (id) => phaseService.deletePhase(id),
    onSuccess: refresh,
    onError,
  });
  const transitionMutation = useMutation({
    mutationFn: ({ phase, action, force = false }) =>
      action === 'start'
        ? phaseService.startPhase(phase.id, force)
        : action === 'complete'
          ? phaseService.completePhase(phase.id, force)
          : phaseService.reopenPhase(phase.id),
    onSuccess: (data, { action }) => {
      refresh();
      setOverride(null);
      toast.success(t(`waterfall.toast_${action}`, { name: data.name }));
    },
    onError: (err, vars) => {
      const detail = err?.response?.data?.detail;
      // the gate: explain, and let a project manager go ahead anyway
      if (OVERRIDABLE[detail] && !vars.force) {
        setOverride({ phase: vars.phase, action: OVERRIDABLE[detail] });
        return;
      }
      onError(err);
    },
  });

  // A dragged bar or deadline shows its new place at once, goes back if the
  // server refuses, and the toast offers to undo it.
  const optimistic = (key, change) => async (vars) => {
    await qc.cancelQueries({ queryKey: key });
    const previous = qc.getQueryData(key);
    qc.setQueryData(key, (old) => (Array.isArray(old) ? old.map((x) => change(x, vars)) : old));
    return { previous };
  };
  const rollback = (key) => (err, _vars, ctx) => {
    if (ctx?.previous) qc.setQueryData(key, ctx.previous);
    onError(err);
  };
  const phasesKey = ['phases', projectId];
  const tasksKey = ['tasks', projectId];

  const datesMutation = useMutation({
    mutationFn: ({ phase, start_date, end_date }) =>
      phaseService.updatePhase(phase.id, { start_date, end_date }),
    onMutate: optimistic(phasesKey, (p, { phase, start_date, end_date }) =>
      p.id === phase.id ? { ...p, start_date, end_date } : p
    ),
    onError: rollback(phasesKey),
    onSuccess: (_data, { phase, start_date, end_date, undo }) => {
      if (undo) return;
      toast.success(
        t('waterfall.toast_dates', {
          name: phase.name,
          from: fmtDay(dayOf(start_date), locale),
          to: fmtDay(dayOf(end_date), locale),
        }),
        {
          action: {
            label: t('waterfall.undo'),
            onClick: () => {
              // a later drag of the same bar is not undone with this one
              const now = qc.getQueryData(phasesKey)?.find((p) => p.id === phase.id);
              if (now && (now.start_date !== start_date || now.end_date !== end_date)) {
                toast.info(t('waterfall.undo_stale'));
                return;
              }
              datesMutation.mutate({
                phase,
                start_date: phase.start_date,
                end_date: phase.end_date,
                undo: true,
              });
            },
          },
        }
      );
    },
    onSettled: () => qc.invalidateQueries({ queryKey: phasesKey }),
  });
  const deadlineMutation = useMutation({
    mutationFn: ({ task, deadline }) => taskService.updateTask(task.id, { deadline }),
    onMutate: optimistic(tasksKey, (x, { task, deadline }) =>
      x.id === task.id ? { ...x, deadline } : x
    ),
    onError: rollback(tasksKey),
    onSuccess: (_data, { task, deadline, undo }) => {
      if (undo) return;
      toast.success(
        t('waterfall.toast_deadline', {
          name: task.title,
          date: fmtDay(deadlineDay(deadline), locale, true),
        }),
        {
          action: {
            label: t('waterfall.undo'),
            onClick: () => {
              const now = qc.getQueryData(tasksKey)?.find((x) => x.id === task.id);
              if (now && Date.parse(now.deadline) !== Date.parse(deadline)) {
                toast.info(t('waterfall.undo_stale'));
                return;
              }
              deadlineMutation.mutate({ task, deadline: task.deadline, undo: true });
            },
          },
        }
      );
    },
    onSettled: () => qc.invalidateQueries({ queryKey: tasksKey }),
  });

  // keyboard: a focused bar or deadline moves by a day per arrow key
  const nudgePhase = (phase, mode, delta) => {
    const start = dayOf(phase.start_date);
    if (start == null) return;
    const next = dragDates(mode, start, dayOf(phase.end_date) ?? start, delta);
    datesMutation.mutate({ phase, start_date: isoOf(next.start), end_date: isoOf(next.end) });
  };
  const nudgeDeadline = (task, delta) => {
    if (task.deadline) deadlineMutation.mutate({ task, deadline: shiftIso(task.deadline, delta) });
  };

  const tasksByPhase = useMemo(() => {
    const groups = {};
    for (const task of tasks) {
      const key = task.phase_id || 'none';
      (groups[key] = groups[key] || []).push(task);
    }
    for (const list of Object.values(groups)) {
      list.sort((a, b) => (deadlineDay(a.deadline) ?? 1e9) - (deadlineDay(b.deadline) ?? 1e9));
    }
    return groups;
  }, [tasks]);

  // Every phase date and task deadline, plus a margin to drag into
  const dataRange = useMemo(() => {
    const days = [];
    for (const p of phases) days.push(dayOf(p.start_date), dayOf(p.end_date));
    for (const task of tasks) days.push(deadlineDay(task.deadline));
    const known = days.filter((d) => d != null);
    if (!known.length) return null;
    const from = Math.min(...known, todayDay()) - 7;
    const to = Math.max(...known, todayDay()) + 7;
    return { from, to, days: to - from + 1 };
  }, [phases, tasks]);

  // Zoomed in, the timeline is as long as it needs; it still fills the view
  const trackWidth = Math.max(viewWidth, 900) - NAME_COL;
  const rangeAt = useCallback(
    (px) => {
      if (!dataRange) return null;
      const need = Math.ceil(trackWidth / px);
      return dataRange.days >= need
        ? dataRange
        : { ...dataRange, to: dataRange.from + need - 1, days: need };
    },
    [dataRange, trackWidth]
  );
  rangeAtRef.current = rangeAt;
  const computedRange = useMemo(
    () => (zoom === 'fit' ? dataRange : rangeAt(zoom)),
    [zoom, dataRange, rangeAt]
  );
  const range = zoomLock ?? computedRange;
  const pxPerDay = dataRange ? (zoom === 'fit' ? trackWidth / dataRange.days : zoom) : 0;
  pxRef.current = pxPerDay;
  fitPxRef.current = dataRange ? trackWidth / dataRange.days : 0;

  // Month labels for the header
  const months = useMemo(() => {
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
  }, [range, locale]);

  // Zoomed in far enough: a row of days (or of weeks) and the weekends shaded
  const tickMode = pxPerDay >= 18 ? 'day' : pxPerDay >= 6 ? 'week' : null;
  const { ticks, weekends } = useMemo(() => {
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
  }, [range, tickMode, locale]);

  const todayLeft = range ? ((todayDay() - range.from + 0.5) / range.days) * 100 : null;
  const overall = phases.reduce(
    (acc, p) => ({ total: acc.total + p.task_count, done: acc.done + p.done_count }),
    { total: 0, done: 0 }
  );
  const hasChart = !isLoading && phases.length > 0;

  /** Zoom to `next`, keeping the day under `anchorX` (px from the view's left) in place. */
  const zoomTo = useCallback((next, anchorX) => {
    cancelAnimationFrame(zoomFrame.current);
    const el = scrollRef.current;
    const current = pxRef.current;
    if (el && current) {
      const x = Math.max(anchorX ?? (NAME_COL + el.clientWidth) / 2, NAME_COL);
      const dayAt = (el.scrollLeft + x - NAME_COL) / current;
      pendingScroll.current = (px) => {
        el.scrollLeft = dayAt * px + NAME_COL - x;
      };
    }
    setZoom(next);
    setZoomGoal(next);
  }, []);

  /**
   * The zoom buttons: glide from the current scale to the new one (about a
   * quarter of a second, the day in the middle of the view staying there)
   * instead of jumping. "Fit" also slides back to the start.
   *
   * Bars, months and the today line are placed in % of the timeline, so the
   * frames only change its width and the scroll position, without React: the
   * page renders once to hold a range long enough for both scales, and once
   * more at the end.
   */
  const animateZoom = useCallback(
    (target) => {
      cancelAnimationFrame(zoomFrame.current);
      const el = scrollRef.current;
      const from = pxRef.current;
      const to = target === 'fit' ? fitPxRef.current : target;
      const reduced =
        document.documentElement.classList.contains('motion-reduced') ||
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const held = rangeAtRef.current?.(Math.min(from, to));
      if (!el || !held || !from || !to || reduced || Math.abs(from - to) < 0.01) {
        setZoomLock(null);
        zoomTo(target);
        return;
      }
      // the held range only reaches further right: the days keep their places
      animPx.current = from;
      setZoomLock(held);
      setZoomGoal(target);
      const x = (NAME_COL + el.clientWidth) / 2;
      const dayAt = (el.scrollLeft + x - NAME_COL) / from;
      const scrollAt = (px, eased) => {
        const kept = dayAt * px + NAME_COL - x;
        return target === 'fit' ? kept * (1 - eased) : kept;
      };
      const t0 = performance.now();
      const step = (now) => {
        const k = Math.min(1, (now - t0) / 260);
        const eased = 1 - (1 - k) ** 3;
        if (k < 1) {
          // geometric, so each frame zooms by the same factor
          const px = from * (to / from) ** eased;
          animPx.current = px;
          if (timelineRef.current) {
            timelineRef.current.style.width = `${NAME_COL + held.days * px}px`;
          }
          el.scrollLeft = scrollAt(px, eased);
          zoomFrame.current = requestAnimationFrame(step);
        } else {
          pendingScroll.current = (px) => {
            el.scrollLeft = scrollAt(px, 1);
          };
          setZoomLock(null);
          setZoom(target);
        }
      };
      zoomFrame.current = requestAnimationFrame(step);
    },
    [zoomTo]
  );
  useEffect(() => () => cancelAnimationFrame(zoomFrame.current), []);

  const scrollToToday = useCallback(
    (behavior = 'smooth') => {
      const el = scrollRef.current;
      if (!el || !range) return;
      const x = NAME_COL + (todayDay() - range.from + 0.5) * pxPerDay;
      el.scrollTo({ left: x - (NAME_COL + el.clientWidth) / 2, behavior });
    },
    [range, pxPerDay]
  );

  useLayoutEffect(() => {
    if (pendingScroll.current) {
      pendingScroll.current(pxPerDay);
      pendingScroll.current = null;
    }
  });

  // When the range grows to the left, keep the same days in view
  const shownFrom = useRef(null);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    const from = range?.from ?? null;
    if (el && from != null && shownFrom.current != null && from !== shownFrom.current) {
      el.scrollLeft += (shownFrom.current - from) * pxPerDay;
    }
    shownFrom.current = from;
  }, [range?.from, pxPerDay]);

  // Opened zoomed in: start at today
  const startedAtToday = useRef(false);
  useEffect(() => {
    if (!range || !viewWidth || startedAtToday.current) return;
    startedAtToday.current = true;
    if (zoom !== 'fit') scrollToToday('auto');
  }, [range, viewWidth, zoom, scrollToToday]);

  useEffect(() => {
    try {
      localStorage.setItem(ZOOM_KEY, String(zoomGoal));
    } catch {
      // private mode: the zoom just isn't remembered
    }
  }, [zoomGoal]);

  // The view's width, and Ctrl/⌘ + wheel (or a trackpad pinch) to zoom
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;
    const observer = new ResizeObserver(() => setViewWidth(el.clientWidth));
    observer.observe(el);
    setViewWidth(el.clientWidth);
    const onWheel = (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      const delta = Math.max(-100, Math.min(100, e.deltaY));
      zoomTo(
        clampZoom(pxRef.current * Math.exp(-delta * 0.002)),
        e.clientX - el.getBoundingClientRect().left
      );
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      observer.disconnect();
      el.removeEventListener('wheel', onWheel);
    };
  }, [hasChart, zoomTo]);

  useEffect(() => () => stopDrag.current?.(false), []);

  const onHover = useCallback(
    (e, item) => {
      if (!e || drag) {
        setHover(null);
        return;
      }
      const r = e.currentTarget.getBoundingClientRect();
      setHover({
        ...item,
        x: Math.min(Math.max(e.clientX, 150), window.innerWidth - 150),
        top: r.top,
        bottom: r.bottom,
      });
    },
    [drag]
  );

  /**
   * Drag a phase bar (target.phase with mode move/start/end/draw) or a task's
   * deadline (target.task) by whole days. A press without moving is a click;
   * Esc puts it back.
   */
  const beginDrag = (e, target) => {
    if (e.button !== 0 || !range) return;
    e.stopPropagation();
    const track = e.currentTarget.closest('[data-track]');
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const px = rect.width / range.days;
    const x0 = e.clientX;
    const mode = target.task ? 'move' : target.mode;
    let base;
    if (target.task) {
      const day = deadlineDay(target.task.deadline);
      base = { start: day, end: day };
    } else if (mode === 'draw') {
      const day = range.from + Math.floor((x0 - rect.left) / px);
      base = { start: day, end: day, anchor: day };
    } else {
      const start = dayOf(target.phase.start_date);
      base = { start, end: dayOf(target.phase.end_date) ?? start };
    }
    const kind = target.task ? 'task' : 'phase';
    const id = (target.task || target.phase).id;
    let delta = 0;
    let moved = false;
    let dates = base;

    const onMove = (ev) => {
      if (!moved && Math.abs(ev.clientX - x0) < 4) return;
      if (!moved) {
        moved = true;
        setHover(null);
        document.body.style.cursor = mode === 'start' || mode === 'end' ? 'ew-resize' : 'grabbing';
        document.body.style.userSelect = 'none';
      }
      const next = Math.round((ev.clientX - x0) / px);
      if (next === delta && dates !== base) return;
      delta = next;
      dates = dragDates(mode, base.start, base.end, delta, base.anchor);
      setDrag({ kind, id, ...dates });
    };
    const stop = (commit) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKey);
      stopDrag.current = null;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      setDrag(null);
      if (!moved) return;
      // the click that ends a drag is not a click on the bar
      justDragged.current = true;
      setTimeout(() => {
        justDragged.current = false;
      }, 0);
      if (!commit) return;
      if (kind === 'task') {
        if (delta) {
          deadlineMutation.mutate({
            task: target.task,
            deadline: shiftIso(target.task.deadline, delta),
          });
        }
      } else if (mode === 'draw' || dates.start !== base.start || dates.end !== base.end) {
        datesMutation.mutate({
          phase: target.phase,
          start_date: isoOf(dates.start),
          end_date: isoOf(dates.end),
        });
      }
    };
    const onUp = () => stop(true);
    const onCancel = () => stop(false);
    const onKey = (ev) => {
      if (ev.key === 'Escape') stop(false);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('keydown', onKey);
    stopDrag.current = stop;
  };

  // Drag the month header to scroll through time
  const beginPan = (e) => {
    const el = scrollRef.current;
    if (e.button !== 0 || !el) return;
    const x0 = e.clientX;
    const left0 = el.scrollLeft;
    const onMove = (ev) => {
      el.scrollLeft = left0 - (ev.clientX - x0);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const editPhase = (phase) => {
    if (!justDragged.current) setPhaseForm(phase);
  };
  const openTaskDetail = (task) => {
    if (!justDragged.current) setOpenTask(task);
  };

  const taskRow = (task, indent = false) => (
    <div
      key={task.id}
      className="group flex items-center border-b border-border/40 hover:bg-muted/30"
    >
      <button
        type="button"
        onClick={() => setOpenTask(task)}
        className={`wf-name sticky left-0 z-10 w-72 shrink-0 self-stretch text-left px-3 py-1.5 text-[12px] truncate group-hover:bg-linear-to-r group-hover:from-muted/30 group-hover:to-muted/30 ${
          indent ? 'pl-10' : 'pl-8'
        } ${task.status === 'done' ? 'text-muted-foreground line-through' : ''}`}
        title={task.title}
      >
        {task.title}
      </button>
      <div data-track className="relative flex-1 h-8">
        {range && (
          <Milestone
            task={task}
            day={
              drag?.kind === 'task' && drag.id === task.id ? drag.start : deadlineDay(task.deadline)
            }
            range={range}
            t={t}
            locale={locale}
            canDrag={canEditTasks}
            dragging={drag?.kind === 'task' && drag.id === task.id}
            onGrab={beginDrag}
            onNudge={nudgeDeadline}
            onOpen={openTaskDetail}
            onHover={onHover}
          />
        )}
      </div>
    </div>
  );

  if (project && !isWaterfall) {
    return (
      <div className="max-w-xl mx-auto mt-16 text-center bg-card border border-border rounded-xl p-8">
        <GanttChart className="w-10 h-10 mx-auto text-[color:var(--color-ai)] mb-3" />
        <h1 className="text-lg font-semibold">{t('waterfall.not_waterfall_title')}</h1>
        <p className="text-[13px] text-muted-foreground mt-2">
          {t('waterfall.not_waterfall_body')}
        </p>
        {canManage && (
          <Button className="mt-5" size="sm" onClick={() => setEditProject(true)}>
            {t('waterfall.switch_methodology')}
          </Button>
        )}
        <AnimatePresence>
          {editProject && (
            <EditProjectModal
              key="edit-project"
              project={project}
              onClose={() => setEditProject(false)}
            />
          )}
        </AnimatePresence>
      </div>
    );
  }

  const zoomOptions = [
    ['fit', 'fit'],
    ['month', ZOOM_PRESETS.month],
    ['week', ZOOM_PRESETS.week],
    ['day', ZOOM_PRESETS.day],
  ];

  return (
    <div className="flex flex-col h-[calc(100vh-var(--layout-offset))]">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-[color:var(--color-ai)]/10 border border-[color:var(--color-ai)]/20 text-[color:var(--color-ai)]">
            <GanttChart className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground tracking-tight">
              {t('waterfall.title')}
            </h1>
            <p className="text-[12px] text-muted-foreground mt-0.5">
              {phases.length
                ? t('waterfall.summary', {
                    phases: phases.length,
                    done: overall.done,
                    total: overall.total,
                  })
                : t('waterfall.subtitle')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {hasChart && (
            <>
              <div
                role="group"
                aria-label={t('waterfall.zoom.label')}
                title={t('waterfall.zoom.hint')}
                className="flex items-center p-0.5 rounded-lg border border-border bg-card"
              >
                {zoomOptions.map(([key, value]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={zoomGoal === value}
                    onClick={() => animateZoom(value)}
                    className={`relative px-2.5 py-1 rounded-md text-[12px] font-medium transition-colors ${
                      zoomGoal === value
                        ? 'text-[color:var(--color-ai)]'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {zoomGoal === value && (
                      <motion.span
                        layoutId="waterfall-zoom"
                        transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
                        className="absolute inset-0 rounded-md bg-[color:var(--color-ai)]/15"
                      />
                    )}
                    <span className="relative">{t(`waterfall.zoom.${key}`)}</span>
                  </button>
                ))}
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => scrollToToday()}
                className="flex items-center gap-1.5"
              >
                <LocateFixed className="w-3.5 h-3.5" /> {t('waterfall.today')}
              </Button>
            </>
          )}
          {canManage && phases.length > 0 && (
            <Button
              onClick={() => setPhaseForm({})}
              className="flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" /> {t('waterfall.add_phase')}
            </Button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-6 h-6 animate-spin text-[color:var(--color-ai)]" />
        </div>
      ) : phases.length === 0 ? (
        <div className="max-w-lg mx-auto mt-10 text-center bg-card border border-border rounded-xl p-8">
          <GanttChart className="w-10 h-10 mx-auto text-muted-foreground/50 mb-3" />
          <p className="text-[13px] text-muted-foreground">{t('waterfall.empty')}</p>
          {canManage && (
            <div className="flex justify-center gap-2 mt-5">
              <Button size="sm" onClick={() => setShowTemplate(true)}>
                <Sparkles className="w-3.5 h-3.5" /> {t('waterfall.use_template')}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setPhaseForm({})}>
                <Plus className="w-3.5 h-3.5" /> {t('waterfall.add_phase')}
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div
          ref={scrollRef}
          className="flex-1 min-h-0 overflow-auto scrollbar-thin bg-card border border-border rounded-xl"
        >
          <div
            ref={timelineRef}
            style={{
              width: range
                ? NAME_COL + range.days * (zoomLock ? animPx.current : pxPerDay)
                : '100%',
              minWidth: '100%',
            }}
          >
            {/* header: months, and days or weeks when zoomed in */}
            <div className="sticky top-0 z-20 flex bg-card border-b border-border">
              <div className="wf-name sticky left-0 z-10 w-72 shrink-0 px-3 py-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                {t('waterfall.phase')}
                <PlanActualLegend className="mt-1" />
              </div>
              <div
                onPointerDown={beginPan}
                className="relative flex-1 flex flex-col cursor-grab active:cursor-grabbing select-none"
              >
                <div className="relative flex-1 min-h-8">
                  {months.map((m) => (
                    <div
                      key={m.key}
                      className="absolute top-0 h-full border-l border-border/60 px-1.5 text-[10px] text-muted-foreground flex items-center"
                      style={{ left: `${m.left}%`, width: `${m.width}%` }}
                    >
                      <span className="truncate">{m.label}</span>
                    </div>
                  ))}
                </div>
                {ticks.length > 0 && (
                  <div
                    className={`relative h-5 border-t border-border/40 transition-opacity duration-150 ${
                      zoomLock ? 'opacity-0' : ''
                    }`}
                  >
                    {ticks.map((tick) => (
                      <div
                        key={tick.day}
                        className={`absolute top-0 h-full flex items-center text-[10px] tabular-nums ${
                          tickMode === 'day'
                            ? `justify-center ${tick.off ? 'text-muted-foreground/50' : 'text-muted-foreground'}`
                            : 'pl-1 border-l border-border/40 text-muted-foreground'
                        } ${tick.day === todayDay() ? 'text-[color:var(--color-destructive)] font-semibold' : ''}`}
                        style={{
                          left: pct(tick.day - range.from, range),
                          width: pct(tick.span, range),
                        }}
                      >
                        {tick.label}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="relative">
              {/* weekends and month lines behind the rows */}
              {range && (
                <div aria-hidden className="absolute inset-y-0 left-72 right-0 pointer-events-none">
                  {weekends.map((d) => (
                    <div
                      key={d}
                      className={`absolute inset-y-0 bg-muted/40 transition-opacity duration-150 ${
                        zoomLock ? 'opacity-0' : ''
                      }`}
                      style={{ left: pct(d - range.from, range), width: pct(1, range) }}
                    />
                  ))}
                  {months.slice(1).map((m) => (
                    <div
                      key={m.key}
                      className="absolute inset-y-0 border-l border-border/40"
                      style={{ left: `${m.left}%` }}
                    />
                  ))}
                </div>
              )}
              {todayLeft != null && (
                <div
                  className="absolute top-0 bottom-0 w-px bg-[color:var(--color-destructive)]/60 z-0 pointer-events-none"
                  style={{ left: `calc(18rem + (100% - 18rem) * ${todayLeft / 100})` }}
                  title={t('waterfall.today')}
                />
              )}

              {phases.map((phase, index) => {
                const open = !collapsed[phase.id];
                const list = tasksByPhase[phase.id] || [];
                const dragging = drag?.kind === 'phase' && drag.id === phase.id;
                const shown = dragging
                  ? { ...phase, start_date: isoOf(drag.start), end_date: isoOf(drag.end) }
                  : phase;
                const canDraw = canManage && !phase.start_date;
                return (
                  <div key={phase.id}>
                    <div className="flex items-center border-b border-border/60 bg-muted/20">
                      <div className="wf-name sticky left-0 z-10 w-72 shrink-0 self-stretch px-2 py-2 flex items-center gap-1.5 min-w-0 bg-linear-to-r from-muted/20 to-muted/20">
                        <button
                          type="button"
                          onClick={() => setCollapsed({ ...collapsed, [phase.id]: open })}
                          className="p-0.5 rounded hover:bg-muted"
                          aria-label={open ? t('waterfall.collapse') : t('waterfall.expand')}
                        >
                          {open ? (
                            <ChevronDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[13px] font-semibold truncate" title={phase.name}>
                              {index + 1}. {phase.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded ${STATUS_STYLE[phase.status]}`}
                            >
                              {t(`waterfall.status.${phase.status}`)}
                            </span>
                            <span className="text-[10px] text-muted-foreground">
                              {phase.done_count}/{phase.task_count}
                            </span>
                          </div>
                        </div>
                        {canManage && (
                          <div className="flex items-center shrink-0">
                            {phase.status === 'planned' && (
                              <button
                                type="button"
                                title={t('waterfall.start')}
                                onClick={() =>
                                  transitionMutation.mutate({ phase, action: 'start' })
                                }
                                className="p-1 rounded hover:bg-muted text-[color:var(--color-ai)]"
                              >
                                <Play className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {phase.status === 'in_progress' && (
                              <button
                                type="button"
                                title={t('waterfall.complete')}
                                onClick={() =>
                                  transitionMutation.mutate({ phase, action: 'complete' })
                                }
                                className="p-1 rounded hover:bg-muted text-[color:var(--color-success)]"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {phase.status === 'done' && (
                              <button
                                type="button"
                                title={t('waterfall.reopen')}
                                onClick={() =>
                                  transitionMutation.mutate({ phase, action: 'reopen' })
                                }
                                className="p-1 rounded hover:bg-muted"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              title={t('waterfall.move_up')}
                              disabled={index === 0}
                              onClick={() =>
                                moveMutation.mutate({ id: phase.id, position: index - 1 })
                              }
                              className="p-1 rounded hover:bg-muted disabled:opacity-30"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title={t('waterfall.move_down')}
                              disabled={index === phases.length - 1}
                              onClick={() =>
                                moveMutation.mutate({ id: phase.id, position: index + 1 })
                              }
                              className="p-1 rounded hover:bg-muted disabled:opacity-30"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title={t('waterfall.edit_phase')}
                              onClick={() => setPhaseForm(phase)}
                              className="p-1 rounded hover:bg-muted"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title={t('waterfall.delete_phase')}
                              onClick={() => setDeleteTarget(phase)}
                              className="p-1 rounded hover:bg-muted text-[color:var(--color-destructive)]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                      <div
                        data-track
                        onPointerDown={
                          canDraw ? (e) => beginDrag(e, { phase, mode: 'draw' }) : undefined
                        }
                        className={`relative flex-1 h-12 ${canDraw ? 'cursor-crosshair touch-none' : ''}`}
                      >
                        {range && (
                          <Bar
                            phase={shown}
                            range={range}
                            t={t}
                            locale={locale}
                            interactive={canManage}
                            dragging={dragging}
                            onGrab={beginDrag}
                            onEdit={editPhase}
                            onNudge={nudgePhase}
                            onHover={onHover}
                          />
                        )}
                        {!shown.start_date && (
                          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] text-muted-foreground italic pointer-events-none">
                            {canDraw ? t('waterfall.draw_dates') : t('waterfall.no_dates')}
                          </span>
                        )}
                      </div>
                    </div>
                    {open && (
                      <>
                        {list.map((task) => taskRow(task, !!task.parent_task_id))}
                        <button
                          type="button"
                          onClick={() => setCreateIn(phase.id)}
                          className="sticky left-0 w-72 text-left pl-8 py-1.5 text-[11px] text-muted-foreground hover:text-foreground flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3" /> {t('waterfall.add_task')}
                        </button>
                      </>
                    )}
                  </div>
                );
              })}

              {(tasksByPhase.none || []).length > 0 && (
                <div>
                  <div className="border-b border-border/60">
                    <button
                      type="button"
                      onClick={() => setShowUnphased(!showUnphased)}
                      className="sticky left-0 w-72 flex items-center gap-1.5 px-2 py-2 text-[12px] font-semibold text-muted-foreground"
                    >
                      {showUnphased ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                      {t('waterfall.no_phase', { count: tasksByPhase.none.length })}
                    </button>
                  </div>
                  {showUnphased && tasksByPhase.none.map((task) => taskRow(task))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {hover && !drag && (
        <HoverCard
          hover={hover}
          t={t}
          locale={locale}
          canManage={canManage}
          canEditTasks={canEditTasks}
        />
      )}

      <AnimatePresence>
        {phaseForm && (
          <PhaseFormModal
            key="phase-form"
            phase={phaseForm.id ? phaseForm : null}
            isPending={saveMutation.isPending}
            onClose={() => setPhaseForm(null)}
            onSubmit={(data) => saveMutation.mutate({ id: phaseForm.id, data })}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showTemplate && (
          <TemplateModal
            key="phase-template"
            defaultStart={project?.start_date}
            isPending={templateMutation.isPending}
            onClose={() => setShowTemplate(false)}
            onSubmit={(data) => templateMutation.mutate(data)}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {override && (
          <OverrideModal
            key="phase-override"
            ctx={override}
            isPending={transitionMutation.isPending}
            onClose={() => setOverride(null)}
            onConfirm={() =>
              transitionMutation.mutate({
                phase: override.phase,
                action: override.action,
                force: true,
              })
            }
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {openTask && (
          <TaskDetailModal
            key="waterfall-task-detail"
            task={openTask}
            projectId={projectId}
            onClose={() => setOpenTask(null)}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {createIn && (
          <CreateTaskModal
            key="waterfall-create-task"
            projectId={projectId}
            members={members}
            defaultPhaseId={createIn}
            onClose={() => {
              setCreateIn(null);
              refresh();
            }}
          />
        )}
      </AnimatePresence>
      <ConfirmDeleteDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          deleteMutation.mutate(deleteTarget.id);
          setDeleteTarget(null);
        }}
        title={t('waterfall.delete_phase')}
        description={t('waterfall.delete_phase_body', { name: deleteTarget?.name || '' })}
        isDeleting={deleteMutation.isPending}
      />
    </div>
  );
}
