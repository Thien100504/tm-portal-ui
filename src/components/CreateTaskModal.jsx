import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlignLeft,
  BookOpen,
  Calendar,
  CircleDot,
  Clock,
  Flag,
  Gauge,
  GanttChart,
  Layers,
  Loader2,
  Shapes,
  User as UserIcon,
} from 'lucide-react';
import DatePicker from '@/components/ui/DatePicker';
import { useTranslation } from 'react-i18next';
import taskService from '@/services/taskService';
import CustomSelect from '@/components/ui/CustomSelect';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { toast } from 'sonner';
import { useProjectWorkspace } from '@/hooks/useProjectWorkspace';
import { getApiError } from '@/lib/apiError';
import { TASK_TYPES } from '@/lib/taskTypes';
import { useTaskHierarchy } from '@/hooks/useTaskHierarchy';
import { useProjectPhases } from '@/hooks/useProjectPhases';
import { priorityOptions, statusOptions } from '@/components/task-detail/options';
import AfterProjectEndHint from '@/components/task-detail/AfterProjectEndHint';

const inputClass =
  'w-full bg-background border border-border rounded-lg px-3 py-2 text-[13px] focus:outline-none focus:border-[color:var(--color-ai)] focus:ring-1 focus:ring-[color:var(--color-ai)] transition-all';

/** A labelled field of the form; the labels and icons match the task panel's rows. */
function Field({ icon: Icon, label, required, hint, className = '', children }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <label className="text-[12px] font-medium text-muted-foreground flex items-center gap-1.5 mb-1.5">
        {Icon && <Icon className="w-3.5 h-3.5" />} {label}
        {required && <span className="text-[color:var(--color-destructive)]">*</span>}
      </label>
      {children}
      {hint && <p className="text-[10px] text-muted-foreground mt-1">{hint}</p>}
    </div>
  );
}

/**
 * The new-task form, in the order of the task panel: who and when first, then
 * where it sits (phase, epic, story), then the description.
 */
export default function CreateTaskModal({
  projectId,
  sprintId,
  defaultStatus,
  initialDeadline,
  defaultType,
  defaultEpicId,
  defaultParentId,
  defaultPhaseId,
  members = [],
  onClose,
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  // the project's own workspace (not the active one), with the personal defaults
  const { isOn } = useProjectWorkspace(projectId);
  const { epicOptions, storyOptionsFor, tasksById } = useTaskHierarchy(projectId);
  const { isWaterfall, phaseOptions } = useProjectPhases(projectId);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    type: defaultType || 'task',
    epic_id: defaultEpicId || '',
    parent_task_id: defaultParentId || '',
    phase_id: defaultPhaseId || '',
    priority: 'medium',
    assignee_id: '',
    deadline: initialDeadline || '',
    status: defaultStatus || 'todo',
    story_points: '',
    estimated_hours: '',
  });
  const set = (key) => (value) => setFormData({ ...formData, [key]: value });

  const TYPE_OPTIONS = TASK_TYPES.filter(
    (type) => type !== 'story' || !formData.parent_task_id
  ).map((value) => ({ value, label: t(`taskType.${value}`) }));

  // A task under a story lives in the story's epic
  const parentStory = formData.parent_task_id ? tasksById[formData.parent_task_id] : null;
  const shownEpicId = parentStory ? parentStory.epic_id || '' : formData.epic_id;

  const MEMBER_OPTIONS = [
    { value: '', label: t('taskDetail.unassigned') },
    ...members.map((m) => ({ value: m.user_id, label: m.user?.full_name || m.user?.email })),
  ];

  const mutation = useMutation({
    mutationFn: (data) => taskService.createTask(data),
    onSuccess: (_newTask) => {
      qc.invalidateQueries({ queryKey: ['tasks', projectId] });
      toast.success(t('common.success'), { description: t('createTask.success', 'Task created.') });
      onClose();
    },
    onError: (err) => {
      console.error('Create task error:', err);
      const errorMsg = getApiError(err, t('common.error'));
      toast.error(t('common.error'), { description: errorMsg });
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      toast.error(t('common.error'), {
        description: t('createTask.name_required', 'Please enter a task name.'),
      });
      return;
    }

    const payload = {
      project_id: projectId,
      title: formData.title.trim(),
      description: formData.description.trim() || undefined,
      type: formData.type,
      priority: formData.priority,
      status: formData.status,
    };

    if (formData.story_points) {
      payload.story_points = parseInt(formData.story_points, 10);
    }
    if (formData.estimated_hours) {
      payload.estimated_hours = parseFloat(formData.estimated_hours);
    }

    if (sprintId) payload.sprint_id = sprintId;
    if (formData.parent_task_id && formData.type !== 'story') {
      payload.parent_task_id = formData.parent_task_id;
    } else if (formData.epic_id) {
      payload.epic_id = formData.epic_id;
    }
    if (formData.assignee_id) payload.assignee_id = formData.assignee_id;
    if (isWaterfall && formData.phase_id) payload.phase_id = formData.phase_id;
    if (formData.deadline) {
      const d = new Date(`${formData.deadline}T23:59:59`);
      payload.deadline = d.toISOString();
    }

    mutation.mutate(payload);
  };

  const showPhase = isWaterfall && phaseOptions.length > 0;
  const showEpics = isOn('enable_epics');

  return (
    <Modal
      title={t('createTask.title', 'Create new task')}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            {t('common.cancel', 'Cancel')}
          </Button>
          <Button type="submit" form="create-task-form" disabled={mutation.isPending} size="sm">
            {mutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {t('createTask.submit', 'Create task')}
          </Button>
        </div>
      }
    >
      <form id="create-task-form" onSubmit={handleSubmit} className="p-5 flex flex-col gap-5">
        <Field label={t('createTask.name_label', 'Task name')} required>
          <input
            autoFocus
            type="text"
            value={formData.title}
            onChange={(e) => set('title')(e.target.value)}
            placeholder={t('createTask.name_placeholder', 'Enter task name...')}
            className={`${inputClass} text-[14px] font-medium`}
          />
        </Field>

        <div className="grid grid-cols-2 gap-x-4 gap-y-3">
          {isOn('enable_members') && (
            <Field icon={UserIcon} label={t('taskDetail.assignee')}>
              <CustomSelect
                options={MEMBER_OPTIONS}
                value={formData.assignee_id}
                onChange={set('assignee_id')}
                placeholder={t('createTask.assignee_placeholder', 'Choose an assignee')}
              />
            </Field>
          )}
          <Field icon={Calendar} label={t('taskDetail.deadline')}>
            <DatePicker
              value={formData.deadline}
              onChange={(e) => set('deadline')(e.target.value)}
            />
            <AfterProjectEndHint projectId={projectId} deadline={formData.deadline} />
          </Field>
          <Field icon={Flag} label={t('taskDetail.priority')}>
            <CustomSelect
              options={priorityOptions(t)}
              value={formData.priority}
              onChange={set('priority')}
            />
          </Field>
          <Field icon={Shapes} label={t('taskType.label')}>
            <CustomSelect options={TYPE_OPTIONS} value={formData.type} onChange={set('type')} />
          </Field>
          <Field icon={CircleDot} label={t('taskDetail.status')}>
            <CustomSelect
              options={statusOptions(t)}
              value={formData.status}
              onChange={set('status')}
            />
          </Field>
          {isOn('enable_story_points') && (
            <Field icon={Gauge} label={t('taskDetail.story_points')}>
              <input
                type="number"
                min="0"
                step="1"
                value={formData.story_points}
                onChange={(e) => set('story_points')(e.target.value)}
                placeholder={t('taskDetail.story_points_placeholder')}
                className={`${inputClass} font-mono`}
              />
            </Field>
          )}
          {isOn('enable_time_tracking') && (
            <Field icon={Clock} label={t('taskDetail.estimated_hours')}>
              <input
                type="number"
                min="0"
                step="0.5"
                value={formData.estimated_hours}
                onChange={(e) => set('estimated_hours')(e.target.value)}
                placeholder={t('taskDetail.hours_placeholder')}
                className={`${inputClass} font-mono`}
              />
            </Field>
          )}
        </div>

        {(showPhase || showEpics) && (
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 pt-4 border-t border-border/60">
            {showPhase && (
              <Field icon={GanttChart} label={t('waterfall.phase')} className="col-span-2">
                <CustomSelect
                  options={[{ value: '', label: t('waterfall.no_phase_option') }, ...phaseOptions]}
                  value={formData.phase_id}
                  onChange={set('phase_id')}
                />
              </Field>
            )}
            {/* Epic / story belong to the Roadmap: not where epics are off (personal) */}
            {showEpics && (
              <Field
                icon={Layers}
                label={t('hierarchy.epic')}
                hint={parentStory ? t('hierarchy.follows_story') : null}
              >
                <CustomSelect
                  options={epicOptions}
                  value={shownEpicId}
                  disabled={!!parentStory}
                  onChange={set('epic_id')}
                />
              </Field>
            )}
            {showEpics && formData.type !== 'story' && (
              <Field icon={BookOpen} label={t('hierarchy.story')}>
                <CustomSelect
                  options={storyOptionsFor(null)}
                  value={formData.parent_task_id}
                  onChange={set('parent_task_id')}
                />
              </Field>
            )}
          </div>
        )}

        <Field icon={AlignLeft} label={t('createTask.desc_label', 'Description')}>
          <textarea
            value={formData.description}
            onChange={(e) => set('description')(e.target.value)}
            placeholder={t('createTask.desc_placeholder', 'Detailed description...')}
            rows={4}
            className={`${inputClass} resize-y scrollbar-thin`}
          />
        </Field>
      </form>
    </Modal>
  );
}
