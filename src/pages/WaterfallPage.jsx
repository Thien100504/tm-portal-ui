import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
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
  LocateFixed,
} from 'lucide-react';
import taskService from '@/services/taskService';
import projectService from '@/services/projectService';
import { useProjectPhases } from '@/hooks/useProjectPhases';
import { useProjectPermissions } from '@/hooks/useProjectPermissions';
import { Button } from '@/components/ui/Button';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import TaskDetailModal from '@/components/TaskDetailModal';
import CreateTaskModal from '@/components/CreateTaskModal';
import EditProjectModal from '@/components/EditProjectModal';
import PlanActualLegend from '@/components/ui/PlanActualLegend';
import {
  ZOOM_PRESETS,
  clampZoom,
  dayOf,
  deadlineDay,
  dragDates,
  shiftIso,
  todayDay,
} from '@/lib/gantt';

import { Bar, Milestone } from '@/components/waterfall/GanttBars';
import { HoverCard } from '@/components/waterfall/GanttHoverCard';
import { OverrideModal, PhaseFormModal, TemplateModal } from '@/components/waterfall/PhaseModals';
import {
  NAME_COL,
  STATUS_STYLE,
  ZOOM_KEY,
  isoOf,
  loadZoom,
  pct,
  dayTicks,
  monthLabels,
} from '@/components/waterfall/gantt';
import { useWaterfallMutations } from '@/components/waterfall/useWaterfallMutations';
export default function WaterfallPage() {
  const { id: projectId } = useParams();
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'vi' ? 'vi-VN' : 'en-US';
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

  const {
    refresh,
    saveMutation,
    templateMutation,
    moveMutation,
    deleteMutation,
    transitionMutation,
    datesMutation,
    deadlineMutation,
  } = useWaterfallMutations(projectId, {
    onPhaseSaved: () => setPhaseForm(null),
    onTemplateCreated: () => setShowTemplate(false),
    onTransitioned: () => setOverride(null),
    onNeedsOverride: setOverride,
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
  const months = useMemo(() => monthLabels(range, locale), [range, locale]);

  // Zoomed in far enough: a row of days (or of weeks) and the weekends shaded
  const tickMode = pxPerDay >= 18 ? 'day' : pxPerDay >= 6 ? 'week' : null;
  const { ticks, weekends } = useMemo(
    () => dayTicks(range, tickMode, locale),
    [range, tickMode, locale]
  );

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
