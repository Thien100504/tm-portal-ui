import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import phaseService from '@/services/phaseService';
import taskService from '@/services/taskService';
import { getApiError } from '@/lib/apiError';
import { dayOf, deadlineDay } from '@/lib/gantt';
import { OVERRIDABLE, fmtDay } from '@/components/waterfall/gantt';

/**
 * The Waterfall page's changes: phases (save, template, move, delete, start /
 * complete / reopen) and the dates dragged on the chart (shown at once, rolled
 * back when refused, with an undo in the toast). The page says what to close
 * or open afterwards through the callbacks.
 */
export function useWaterfallMutations(
  projectId,
  { onPhaseSaved, onTemplateCreated, onTransitioned, onNeedsOverride }
) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'vi' ? 'vi-VN' : 'en-US';
  const qc = useQueryClient();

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
      onPhaseSaved();
    },
    onError,
  });
  const templateMutation = useMutation({
    mutationFn: (data) => phaseService.createTemplate(projectId, data),
    onSuccess: () => {
      refresh();
      onTemplateCreated();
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
      onTransitioned();
      toast.success(t(`waterfall.toast_${action}`, { name: data.name }));
    },
    onError: (err, vars) => {
      const detail = err?.response?.data?.detail;
      // the gate: explain, and let a project manager go ahead anyway
      if (OVERRIDABLE[detail] && !vars.force) {
        onNeedsOverride({ phase: vars.phase, action: OVERRIDABLE[detail] });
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

  return {
    refresh,
    saveMutation,
    templateMutation,
    moveMutation,
    deleteMutation,
    transitionMutation,
    datesMutation,
    deadlineMutation,
  };
}
