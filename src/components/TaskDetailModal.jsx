import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { X, CheckSquare, MessageSquare, Loader2, Trash2, Edit3 } from 'lucide-react';
import taskService from '@/services/taskService';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/contexts/useTheme';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import CustomSelect from '@/components/ui/CustomSelect';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import { useProjectPermissions } from '@/hooks/useProjectPermissions';
import { useProjectPhases } from '@/hooks/useProjectPhases';
import { getApiError } from '@/lib/apiError';
import CommentsTab from '@/components/task-detail/CommentsTab';
import SubtasksTab from '@/components/task-detail/SubtasksTab';
import TaskFields from '@/components/task-detail/TaskFields';
import { priorityOptions, statusOptions } from '@/components/task-detail/options';
import { useTaskAi } from '@/components/task-detail/useTaskAi';

// The side panel of a task: Details (read or edit), Subtasks and Comments tabs.
// The status changes at once from the header; the other fields are edited
// together and saved from the bar at the bottom. The tabs and field groups are
// in components/task-detail.

// same box for the title and its field, so it does not move when editing starts
const titleBox =
  'mt-3 block w-[calc(100%+1rem)] -mx-2 px-2 py-1 rounded-md border text-lg font-bold leading-tight tracking-tight text-foreground transition-colors';

const tabMotion = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 },
  transition: { duration: 0.2 },
};

export default function TaskDetailModal({ task, projectId, onClose }) {
  const { user: _user } = useAuth();
  const { t } = useTranslation();
  const { themeStyle } = useTheme();
  const isGlass = themeStyle === 'glass';
  const qc = useQueryClient();
  const { can } = useProjectPermissions(projectId);
  const { isWaterfall } = useProjectPhases(projectId);
  const [comment, setComment] = useState('');
  const [newSubtask, setNewSubtask] = useState('');
  const [activeTab, setActiveTab] = useState('details');
  const [isEditing, setIsEditing] = useState(false);
  const [draftTask, setDraftTask] = useState({});
  // the values when editing started: saving sends only what the user changed
  const [editBase, setEditBase] = useState({});
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showAiRegenConfirm, setShowAiRegenConfirm] = useState(false);

  const STATUS_OPTIONS = statusOptions(t);
  const PRIORITY_OPTIONS = priorityOptions(t);
  const canUpdate = can('task.update');

  const { data: taskDetail } = useQuery({
    queryKey: ['task', task.id],
    queryFn: () => taskService.getTask(task.id),
    initialData: task,
    refetchInterval: 3000,
  });

  const ai = useTaskAi(task, projectId, taskDetail);

  const updateStatusMutation = useMutation({
    mutationFn: ({ status }) => taskService.updateStatus(task.id, status),
    // the header select shows the new status at once; put back if refused
    onMutate: async ({ status }) => {
      await qc.cancelQueries({ queryKey: ['task', task.id] });
      const previousTask = qc.getQueryData(['task', task.id]);
      qc.setQueryData(['task', task.id], (old) => ({ ...old, status }));
      return { previousTask };
    },
    onError: (err, _vars, context) => {
      if (context?.previousTask) qc.setQueryData(['task', task.id], context.previousTask);
      toast.error(t('common.error'), { description: getApiError(err, t('common.error')) });
    },
    onSuccess: (updatedTask) => {
      qc.setQueryData(['task', task.id], (old) => ({ ...old, ...updatedTask }));
      qc.setQueryData(['tasks', projectId], (old) =>
        old?.map((t) => (t.id === task.id ? { ...t, ...updatedTask } : t))
      );
      qc.invalidateQueries({ queryKey: ['tasks', projectId] });
      qc.invalidateQueries({ queryKey: ['phases', projectId] });
      qc.invalidateQueries({ queryKey: ['task', task.id] });
    },
  });

  const updateTaskMutation = useMutation({
    mutationFn: async (data) => {
      const { assignee_id, ...updatePayload } = data;
      if (updatePayload.estimated_hours !== null && updatePayload.estimated_hours !== undefined) {
        updatePayload.estimated_hours = parseFloat(updatePayload.estimated_hours);
      }
      if (updatePayload.story_points !== null && updatePayload.story_points !== undefined) {
        updatePayload.story_points = parseInt(updatePayload.story_points, 10);
      }
      let finalRes = await taskService.updateTask(task.id, updatePayload);

      if (assignee_id !== undefined && assignee_id !== taskDetail?.assignee_id) {
        finalRes = await taskService.assignTask(task.id, assignee_id);
      }
      return finalRes;
    },
    onMutate: async (data) => {
      await qc.cancelQueries({ queryKey: ['task', task.id] });
      await qc.cancelQueries({ queryKey: ['tasks', projectId] });

      const previousTask = qc.getQueryData(['task', task.id]);
      const previousTasks = qc.getQueryData(['tasks', projectId]);

      qc.setQueryData(['task', task.id], (old) => ({ ...old, ...data }));
      qc.setQueryData(['tasks', projectId], (old) =>
        old?.map((t) => (t.id === task.id ? { ...t, ...data } : t))
      );

      return { previousTask, previousTasks };
    },
    onError: (err, variables, context) => {
      if (context?.previousTask) qc.setQueryData(['task', task.id], context.previousTask);
      if (context?.previousTasks) qc.setQueryData(['tasks', projectId], context.previousTasks);
      console.error('Update task error:', err);
      toast.error(t('common.error'), { description: getApiError(err, t('common.error')) });
    },
    onSuccess: (updatedTask) => {
      qc.setQueryData(['task', task.id], (old) => ({ ...old, ...updatedTask }));
      qc.setQueryData(['tasks', projectId], (old) =>
        old?.map((t) => (t.id === task.id ? { ...t, ...updatedTask } : t))
      );
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['task', task.id] });
      qc.invalidateQueries({ queryKey: ['tasks', projectId] });
      qc.invalidateQueries({ queryKey: ['phases', projectId] });
    },
  });

  const handleEditClick = () => {
    const values = {
      title: taskDetail?.title || '',
      description: taskDetail?.description || '',
      type: taskDetail?.type || 'task',
      priority: taskDetail?.priority || 'medium',
      deadline: taskDetail?.deadline ? new Date(taskDetail.deadline).toISOString() : null,
      assignee_id: taskDetail?.assignee_id || null,
      estimated_hours: taskDetail?.estimated_hours || null,
      story_points: taskDetail?.story_points || null,
      auto_start: taskDetail?.auto_start || false,
      epic_id: taskDetail?.epic_id || '',
      parent_task_id: taskDetail?.parent_task_id || '',
      phase_id: taskDetail?.phase_id || '',
    };
    setDraftTask(values);
    setEditBase(values);
    setIsEditing(true);
  };

  // Send only the fields the user changed while editing, compared with the values
  // when editing started (not with the task now: it is refetched every few
  // seconds, and a field someone else changed meanwhile, such as a card dragged
  // to another column, must not be overwritten with the old value)
  const handleSaveClick = () => {
    const changed = (key) => (draftTask[key] || null) !== (editBase[key] || null);
    const { epic_id, parent_task_id, phase_id, ...fields } = draftTask;
    const payload = Object.fromEntries(Object.entries(fields).filter(([key]) => changed(key)));
    if (isWaterfall && changed('phase_id')) {
      payload.phase_id = phase_id || null;
    }
    // a moved task follows its new story's epic
    if (changed('parent_task_id')) {
      payload.parent_task_id = parent_task_id || null;
    } else if (!parent_task_id && changed('epic_id')) {
      payload.epic_id = epic_id || null;
    }
    if (Object.keys(payload).length > 0) {
      updateTaskMutation.mutate(payload);
    }
    setIsEditing(false);
  };

  const deleteMutation = useMutation({
    onError: (err) =>
      toast.error(t('common.error'), { description: getApiError(err, t('common.error')) }),
    mutationFn: () => taskService.deleteTask(task.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks', projectId] });
      qc.invalidateQueries({ queryKey: ['phases', projectId] });
      onClose();
    },
  });

  const currentStatus =
    STATUS_OPTIONS.find((s) => s.value === taskDetail?.status) || STATUS_OPTIONS[0];

  const container = document.getElementById('app-main-area') || document.body;
  const isPortalMain = container.id === 'app-main-area';
  const showSaveBar = isEditing && activeTab === 'details';

  return createPortal(
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className={`${isPortalMain ? 'absolute rounded-[inherit]' : 'fixed'} inset-0 bg-background/60 backdrop-blur-sm z-40`}
      />

      <motion.div
        role="dialog"
        initial={{ opacity: 0, x: 32 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: 32 }}
        transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
        data-side-panel
        className={`${isPortalMain ? 'absolute' : 'fixed'} right-0 sm:right-4 top-0 sm:top-4 bottom-0 sm:bottom-4 w-[100%] sm:w-full max-w-lg ${isGlass ? '' : 'bg-background'} border border-border/50 shadow-2xl shadow-black/40 sm:rounded-2xl z-50 flex flex-col overflow-hidden glass-surface`}
      >
        <div
          className={`px-5 pt-4 pb-3 border-b border-border ${isGlass ? 'bg-transparent' : 'bg-card'}`}
        >
          <div className="flex items-center gap-2">
            {canUpdate ? (
              <div className="w-40" title={t('taskDetail.status')}>
                <CustomSelect
                  options={STATUS_OPTIONS}
                  value={taskDetail?.status || 'todo'}
                  onChange={(status) => {
                    if (status !== taskDetail?.status) updateStatusMutation.mutate({ status });
                  }}
                  disabled={updateStatusMutation.isPending}
                />
              </div>
            ) : (
              <Badge
                variant="glass"
                className={`px-2 py-1 rounded-md text-[11px] ${currentStatus.color}`}
              >
                {currentStatus.label}
              </Badge>
            )}
            <div className="ml-auto flex items-center gap-1">
              <AnimatePresence initial={false}>
                {activeTab === 'details' && !isEditing && canUpdate && (
                  <motion.div
                    key="edit"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.15 }}
                  >
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleEditClick}
                      className="h-7 px-2.5 text-[12px] gap-1.5 bg-[color:var(--color-primary)]/10 text-[color:var(--color-primary)] hover:bg-[color:var(--color-primary)]/20 hover:text-[color:var(--color-primary)]"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> {t('taskDetail.edit')}
                    </Button>
                  </motion.div>
                )}
              </AnimatePresence>
              {can('task.delete') && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="w-7 h-7 text-muted-foreground hover:text-[color:var(--color-destructive)] hover:bg-[color:var(--color-destructive)]/10"
                  title={t('taskDetail.delete_task')}
                >
                  {deleteMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                onClick={onClose}
                className="w-7 h-7 text-muted-foreground hover:text-foreground"
                title={t('taskDetail.close')}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>
          {isEditing ? (
            <input
              type="text"
              autoFocus
              className={`${titleBox} bg-muted/30 border-border/60 focus:bg-background focus:outline-none focus:ring-2 focus:ring-[color:var(--color-ai)]`}
              value={draftTask.title || ''}
              onChange={(e) => setDraftTask({ ...draftTask, title: e.target.value })}
              placeholder={t('createTask.name_placeholder', 'Enter task name...')}
            />
          ) : (
            <h2 className={`${titleBox} border-transparent`}>{taskDetail?.title}</h2>
          )}
        </div>

        <div
          className={`flex border-b border-border px-4 ${isGlass ? 'bg-white/5 dark:bg-white/5' : 'bg-card'}`}
        >
          {[
            { id: 'details', label: t('taskDetail.title'), icon: Edit3 },
            {
              id: 'subtasks',
              label: `${t('taskDetail.subtasks')} (${taskDetail?.subtasks?.length || 0})`,
              icon: CheckSquare,
            },
            { id: 'comments', label: t('taskDetail.comments'), icon: MessageSquare },
          ]
            .filter((tab) => !(tab.id === 'subtasks' && taskDetail?.parent_task_id))
            .map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-2.5 text-[12px] font-medium border-b-2 transition-colors focus:outline-none ${
                  activeTab === tab.id
                    ? 'border-[color:var(--color-ai)] text-[color:var(--color-ai)]'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                <tab.icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            ))}
        </div>

        <div
          className={`flex-1 overflow-y-auto ${showSaveBar ? 'pb-24' : 'pb-16'} ${isGlass ? 'bg-transparent' : 'bg-background'}`}
        >
          <AnimatePresence mode="wait">
            {activeTab === 'details' && (
              <motion.div key="details" {...tabMotion} className="p-5">
                <TaskFields
                  task={task}
                  projectId={projectId}
                  taskDetail={taskDetail}
                  isEditing={isEditing}
                  draftTask={draftTask}
                  setDraftTask={setDraftTask}
                  priorityOptions={PRIORITY_OPTIONS}
                  updateTaskMutation={updateTaskMutation}
                  ai={ai}
                />
              </motion.div>
            )}

            {activeTab === 'subtasks' && (
              <motion.div key="subtasks" {...tabMotion} className="p-5 space-y-4">
                <SubtasksTab
                  task={task}
                  projectId={projectId}
                  taskDetail={taskDetail}
                  isEditing={isEditing}
                  canCreate={can('task.create')}
                  ai={ai}
                  onRegenerate={() => setShowAiRegenConfirm(true)}
                  newSubtask={newSubtask}
                  setNewSubtask={setNewSubtask}
                />
              </motion.div>
            )}

            {activeTab === 'comments' && (
              <motion.div key="comments" {...tabMotion} className="flex flex-col h-full">
                <CommentsTab taskId={task.id} comment={comment} setComment={setComment} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <AnimatePresence>
          {showSaveBar && (
            <motion.div
              key="save-bar"
              initial={{ y: '100%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
              className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-between gap-3 px-5 py-3 border-t border-border bg-card/95 backdrop-blur-md"
            >
              <span className="text-[11px] text-muted-foreground truncate">
                {t('taskDetail.editing_hint')}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditing(false)}
                  className="h-8 text-[12px]"
                >
                  {t('taskDetail.cancel')}
                </Button>
                <Button
                  size="sm"
                  onClick={handleSaveClick}
                  className="h-8 text-[12px] bg-[color:var(--color-ai)] hover:bg-[color:var(--color-ai)]/90"
                >
                  {t('taskDetail.save')}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      <ConfirmDeleteDialog
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={() => {
          deleteMutation.mutate();
          setShowDeleteConfirm(false);
        }}
        title={t('taskDetail.delete_title', { defaultValue: 'Delete Task' })}
        description={t('taskDetail.delete_desc', {
          defaultValue: `Task "{{title}}" and all its subtasks and comments will be permanently deleted.`,
          title: taskDetail?.title,
        })}
        isDeleting={deleteMutation.isPending}
      />

      <ConfirmDeleteDialog
        isOpen={showAiRegenConfirm}
        onClose={() => setShowAiRegenConfirm(false)}
        onConfirm={() => {
          ai.regenerateSubtasks();
          setShowAiRegenConfirm(false);
        }}
        title={t('taskDetail.ai_regen_title', { defaultValue: 'Regenerate Subtasks (AI)' })}
        description={t('taskDetail.ai_regen_desc', {
          defaultValue:
            'This action deletes the current Todo subtasks and creates new ones. Done subtasks are kept.',
        })}
        confirmWord="regen"
        isDeleting={ai.aiBreakdownMutation.isPending}
        confirmLabel={t('taskDetail.ai_regen_confirm_btn', { defaultValue: 'Regenerate' })}
      />
    </>,
    container
  );
}
