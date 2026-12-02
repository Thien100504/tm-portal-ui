import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence } from 'framer-motion';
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
/** 'YYYY-MM-DD' or an ISO datetime -> whole days since the epoch (UTC). */
function dayOf(value) {
  if (!value) return null;
  const [y, m, d] = String(value).slice(0, 10).split('-').map(Number);
  return Date.UTC(y, m - 1, d) / DAY;
}
const todayDay = () => Math.floor(Date.now() / DAY);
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

/** A timestamp as its local 'YYYY-MM-DD', so it lines up with the planned dates. */
function localIso(value) {
  const d = new Date(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * The planned bar (start_date to end_date, filled with the task progress) and,
 * under it, a thin bar for when the phase really ran (started_at to
 * completed_at, or to today while it runs): green when it finished on time,
 * red when late, amber while it runs past its planned end.
 */
function Bar({ phase, range, t }) {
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
    left: `${((from - range.from) / range.days) * 100}%`,
    width: `${Math.max(((to - from + 1) / range.days) * 100, 0.8)}%`,
  });
  const lastDay = Math.max(end ?? -Infinity, actualEnd ?? -Infinity);
  const progress = phase.task_count ? (phase.done_count / phase.task_count) * 100 : 0;
  const title = [
    `${t('planActual.legend.plan')}: ${phase.start_date || '?'} → ${phase.end_date || '?'}`,
    phase.started_at &&
      `${t('planActual.legend.actual')}: ${localIso(phase.started_at)} → ${
        phase.completed_at ? localIso(phase.completed_at) : '…'
      }`,
    label,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div title={title}>
      {start != null && (
        <div
          className={`absolute top-2 h-4 rounded-md overflow-hidden ${BAR_STYLE[phase.status]}`}
          style={span(start, end)}
        >
          <div className={`h-full ${FILL_STYLE[phase.status]}`} style={{ width: `${progress}%` }} />
        </div>
      )}
      {actualStart != null && (
        <div
          className={`absolute top-[28px] h-1.5 rounded-full ${
            state ? SCHEDULE_TONE[state.kind].bar : 'bg-foreground/35'
          }`}
          style={span(actualStart, actualEnd)}
        />
      )}
      {label && state.kind !== 'done_on_time' && (
        <span
          className={`absolute top-1.5 ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-medium whitespace-nowrap ${SCHEDULE_TONE[state.kind].badge}`}
          style={{ left: `${((lastDay + 1 - range.from) / range.days) * 100}%` }}
        >
          {label}
        </span>
      )}
    </div>
  );
}

function Milestone({ deadline, done, range }) {
  const day = dayOf(deadline);
  if (day == null) return null;
  const left = ((day - range.from + 0.5) / range.days) * 100;
  return (
    <Diamond
      className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 ${
        done
          ? 'text-[color:var(--color-success)] fill-current'
          : day < todayDay()
            ? 'text-[color:var(--color-destructive)] fill-current'
            : 'text-[color:var(--color-ai)] fill-current'
      }`}
      style={{ left: `${left}%` }}
    />
  );
}

export default function WaterfallPage() {
  const { id: projectId } = useParams();
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const { can } = useProjectPermissions(projectId);
  const canManage = can('project.settings');
  const { project, isWaterfall, phases, isLoading } = useProjectPhases(projectId);

  const { data: tasks = [] } = useQuery({
    queryKey: ['tasks', projectId],
    queryFn: () => taskService.getTasks(projectId),
    enabled: !!projectId,
  });
  const { data: members = [] } = useQuery({
    queryKey: ['members', projectId],
    queryFn: () => projectService.getMembers(projectId),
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

  const tasksByPhase = useMemo(() => {
    const groups = {};
    for (const task of tasks) {
      const key = task.phase_id || 'none';
      (groups[key] = groups[key] || []).push(task);
    }
    for (const list of Object.values(groups)) {
      list.sort((a, b) => (dayOf(a.deadline) ?? 1e9) - (dayOf(b.deadline) ?? 1e9));
    }
    return groups;
  }, [tasks]);

  // Visible date range: every phase date and task deadline, plus a margin
  const range = useMemo(() => {
    const days = [];
    for (const p of phases) days.push(dayOf(p.start_date), dayOf(p.end_date));
    for (const task of tasks) days.push(dayOf(task.deadline));
    const known = days.filter((d) => d != null);
    if (!known.length) return null;
    const from = Math.min(...known, todayDay()) - 3;
    const to = Math.max(...known, todayDay()) + 3;
    return { from, to, days: to - from + 1 };
  }, [phases, tasks]);

  // Month labels for the header
  const months = useMemo(() => {
    if (!range) return [];
    const out = [];
    const locale = i18n.language === 'vi' ? 'vi-VN' : 'en-US';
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
  }, [range, i18n.language]);

  const todayLeft = range ? ((todayDay() - range.from + 0.5) / range.days) * 100 : null;
  const overall = phases.reduce(
    (acc, p) => ({ total: acc.total + p.task_count, done: acc.done + p.done_count }),
    { total: 0, done: 0 }
  );

  const taskRow = (task, indent = false) => (
    <div key={task.id} className="flex items-center border-b border-border/40 hover:bg-muted/30">
      <button
        type="button"
        onClick={() => setOpenTask(task)}
        className={`w-72 shrink-0 text-left px-3 py-1.5 text-[12px] truncate ${
          indent ? 'pl-10' : 'pl-8'
        } ${task.status === 'done' ? 'text-muted-foreground line-through' : ''}`}
        title={task.title}
      >
        {task.title}
      </button>
      <div className="relative flex-1 h-8">
        {range && (
          <Milestone deadline={task.deadline} done={task.status === 'done'} range={range} />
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

  return (
    <div className="flex flex-col h-[calc(100vh-var(--layout-offset))]">
      <div className="flex items-center justify-between pb-4 shrink-0">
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
        {canManage && phases.length > 0 && (
          <Button onClick={() => setPhaseForm({})} className="flex items-center gap-1.5 shadow-sm">
            <Plus className="w-3.5 h-3.5" /> {t('waterfall.add_phase')}
          </Button>
        )}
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
        <div className="flex-1 min-h-0 overflow-auto scrollbar-thin bg-card border border-border rounded-xl">
          <div className="min-w-[900px]">
            {/* header: months */}
            <div className="sticky top-0 z-10 flex bg-card border-b border-border">
              <div className="w-72 shrink-0 px-3 py-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                {t('waterfall.phase')}
                <PlanActualLegend className="mt-1" />
              </div>
              <div className="relative flex-1 h-8">
                {months.map((m) => (
                  <div
                    key={m.key}
                    className="absolute top-0 h-full border-l border-border/60 px-1.5 text-[10px] text-muted-foreground flex items-center"
                    style={{ left: `${m.left}%`, width: `${m.width}%` }}
                  >
                    {m.label}
                  </div>
                ))}
              </div>
            </div>

            <div className="relative">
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
                return (
                  <div key={phase.id}>
                    <div className="flex items-center border-b border-border/60 bg-muted/20">
                      <div className="w-72 shrink-0 px-2 py-2 flex items-center gap-1.5 min-w-0">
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
                      <div className="relative flex-1 h-12">
                        {range && <Bar phase={phase} range={range} t={t} />}
                        {!phase.start_date && (
                          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] text-muted-foreground italic">
                            {t('waterfall.no_dates')}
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
                          className="w-72 text-left pl-8 py-1.5 text-[11px] text-muted-foreground hover:text-foreground flex items-center gap-1"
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
                  <button
                    type="button"
                    onClick={() => setShowUnphased(!showUnphased)}
                    className="w-full flex items-center gap-1.5 px-2 py-2 border-b border-border/60 text-[12px] font-semibold text-muted-foreground"
                  >
                    {showUnphased ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                    {t('waterfall.no_phase', { count: tasksByPhase.none.length })}
                  </button>
                  {showUnphased && tasksByPhase.none.map((task) => taskRow(task))}
                </div>
              )}
            </div>
          </div>
        </div>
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
