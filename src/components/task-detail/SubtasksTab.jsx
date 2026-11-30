import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckSquare, Loader2, Plus, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import taskService from '@/services/taskService';
import { Button } from '@/components/ui/Button';
import { getApiError } from '@/lib/apiError';

/**
 * The subtasks of a task: progress, done / todo checkboxes, AI breakdown and a
 * box to add one. The draft title (`newSubtask`) is kept by the panel.
 */
export default function SubtasksTab({
  task,
  projectId,
  taskDetail,
  isEditing,
  canCreate,
  ai,
  onRegenerate,
  newSubtask,
  setNewSubtask,
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { aiBreakdownMutation, isAiGeneratingSubtasks } = ai;

  const addSubtaskMutation = useMutation({
    onError: (err) =>
      toast.error(t('common.error'), { description: getApiError(err, t('common.error')) }),
    mutationFn: (title) =>
      taskService.createTask({
        title,
        project_id: projectId,
        parent_task_id: task.id,
        sprint_id: taskDetail?.sprint_id || undefined,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['task', task.id] });
      qc.invalidateQueries({ queryKey: ['tasks', projectId] });
      qc.invalidateQueries({ queryKey: ['phases', projectId] });
      setNewSubtask('');
    },
  });

  const toggleSubtask = async (sub) => {
    const newStatus = sub.status === 'done' ? 'todo' : 'done';

    await qc.cancelQueries({ queryKey: ['task', task.id] });
    await qc.cancelQueries({ queryKey: ['tasks', projectId] });

    // Optimistic update for modal
    qc.setQueryData(['task', task.id], (old) => {
      if (!old || !old.subtasks) return old;
      return {
        ...old,
        subtasks: old.subtasks.map((s) => (s.id === sub.id ? { ...s, status: newStatus } : s)),
      };
    });

    // Optimistic update for kanban board
    qc.setQueryData(['tasks', projectId], (old) => {
      if (!old) return old;
      return old.map((t) => {
        let updated = t;
        if (t.id === task.id && t.subtasks) {
          updated = {
            ...t,
            subtasks: t.subtasks.map((s) => (s.id === sub.id ? { ...s, status: newStatus } : s)),
          };
        }
        if (updated.id === sub.id) {
          updated = {
            ...updated,
            status: newStatus,
          };
        }
        return updated;
      });
    });

    // API Call
    taskService
      .updateStatus(sub.id, newStatus)
      .then(() => {
        qc.invalidateQueries({ queryKey: ['task', task.id] });
        qc.invalidateQueries({ queryKey: ['tasks', projectId] });
        qc.invalidateQueries({ queryKey: ['phases', projectId] });
      })
      .catch(() => {
        qc.invalidateQueries({ queryKey: ['task', task.id] });
        qc.invalidateQueries({ queryKey: ['tasks', projectId] });
        qc.invalidateQueries({ queryKey: ['phases', projectId] });
      });
  };

  const subtasks = taskDetail?.subtasks || [];
  const doneCount = subtasks.filter((s) => s.status === 'done').length;

  return (
    <>
      {subtasks.length === 0 ? (
        <div className="text-center py-10 bg-muted/20 border border-border rounded-lg border-dashed">
          <CheckSquare className="w-8 h-8 mx-auto mb-2 text-muted-foreground opacity-50" />
          <p className="text-[12px] text-muted-foreground mb-4">{t('taskDetail.no_subtasks')}</p>
          <Button
            onClick={() => aiBreakdownMutation.mutate()}
            disabled={aiBreakdownMutation.isPending || isAiGeneratingSubtasks}
            className="gap-1.5 text-[12px] bg-[color:var(--color-ai)] hover:bg-[color:var(--color-ai)]/90 h-8"
          >
            {aiBreakdownMutation.isPending || isAiGeneratingSubtasks ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            {isAiGeneratingSubtasks
              ? t('taskDetail.ai_processing', 'AI processing...')
              : t('taskDetail.ai_breakdown_btn', 'AI Breakdown')}
          </Button>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-lg overflow-hidden shadow-sm">
          {/* Progress Header */}
          <div className="px-4 py-3 bg-muted/20 border-b border-border flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {t('taskDetail.subtask_progress', 'Sub-task progress')}
            </span>
            <div className="flex items-center gap-3">
              {!isEditing && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onRegenerate}
                  disabled={aiBreakdownMutation.isPending || isAiGeneratingSubtasks}
                  className="h-6 text-[10px] bg-[color:var(--color-ai)]/10 text-[color:var(--color-ai)] border-[color:var(--color-ai)]/20 hover:bg-[color:var(--color-ai)]/20 hover:text-[color:var(--color-ai)] gap-1 px-2"
                >
                  {aiBreakdownMutation.isPending || isAiGeneratingSubtasks ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {isAiGeneratingSubtasks
                    ? t('taskDetail.ai_thinking', 'AI is thinking...')
                    : t('taskDetail.ai_regen', { defaultValue: 'Regenerate (AI)' })}
                </Button>
              )}
              <span className="text-[12px] font-medium">
                {doneCount} / {subtasks.length}
              </span>
            </div>
          </div>
          <div className="h-1 bg-muted w-full">
            <div
              className="h-full bg-[color:var(--color-success)] transition-all duration-500"
              style={{
                width: `${(doneCount / Math.max(1, subtasks.length)) * 100}%`,
              }}
            />
          </div>
          {/* List */}
          <div className="divide-y divide-border">
            {subtasks.map((sub) => (
              <div
                key={sub.id}
                className="flex items-center gap-3 px-4 py-3 hover:bg-muted/30 transition-colors group"
              >
                <button
                  onClick={() => toggleSubtask(sub)}
                  className={`w-4 h-4 rounded-[3px] border flex items-center justify-center flex-shrink-0 cursor-pointer transition-colors ${
                    sub.status === 'done'
                      ? 'bg-[color:var(--color-success)] border-[color:var(--color-success)] text-white'
                      : 'border-muted-foreground/50 hover:border-[color:var(--color-ai)] bg-background'
                  }`}
                >
                  {sub.status === 'done' && <span className="text-[10px] font-bold">✓</span>}
                </button>
                <p
                  className={`text-[13px] flex-1 font-medium ${sub.status === 'done' ? 'line-through text-muted-foreground' : 'text-foreground'}`}
                >
                  {sub.title}
                </p>
              </div>
            ))}
            {isAiGeneratingSubtasks && (
              <div className="flex items-center gap-3 px-4 py-3 bg-[color:var(--color-ai)]/5 animate-pulse">
                <Loader2 className="w-4 h-4 text-[color:var(--color-ai)] animate-spin flex-shrink-0" />
                <span className="text-[12px] font-medium text-[color:var(--color-ai)]">
                  {t(
                    'taskDetail.ai_breakdown_started',
                    'AI is analyzing and generating sub-tasks...'
                  )}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {canCreate && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (newSubtask.trim()) addSubtaskMutation.mutate(newSubtask.trim());
          }}
          className="mt-4 flex items-center gap-2"
        >
          <div className="flex-1 relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Plus className="w-3.5 h-3.5 text-muted-foreground" />
            </div>
            <input
              value={newSubtask}
              onChange={(e) => setNewSubtask(e.target.value)}
              placeholder={t('taskDetail.add_subtask')}
              className="w-full bg-background border border-border rounded-lg pl-9 pr-3 py-2 text-[12px] focus:outline-none focus:border-[color:var(--color-ai)] focus:ring-1 focus:ring-[color:var(--color-ai)] shadow-sm"
              disabled={addSubtaskMutation.isPending}
            />
          </div>
        </form>
      )}
    </>
  );
}
