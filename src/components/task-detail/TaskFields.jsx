import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { vi, enUS } from 'date-fns/locale';
import { Calendar, Flag, Shapes, User as UserIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import DatePicker from '@/components/ui/DatePicker';
import PriorityBadge from '@/components/ui/PriorityBadge';
import TaskTypeBadge from '@/components/ui/TaskTypeBadge';
import CustomSelect from '@/components/ui/CustomSelect';
import { Badge } from '@/components/ui/Badge';
import { TASK_TYPES } from '@/lib/taskTypes';
import projectService from '@/services/projectService';
import { useProjectWorkspace } from '@/hooks/useProjectWorkspace';
import { useProjectPermissions } from '@/hooks/useProjectPermissions';
import DependenciesSection from './DependenciesSection';
import EstimateFields from './EstimateFields';
import HierarchyFields from './HierarchyFields';

/**
 * The fields of the Details tab, read-only or editable (`isEditing`, edits go to
 * `draftTask`). Auto-start is the one field that saves at once outside edit mode.
 */
export default function TaskFields({
  task,
  projectId,
  taskDetail,
  isEditing,
  draftTask,
  setDraftTask,
  statusOptions,
  priorityOptions,
  currentStatus,
  updateTaskMutation,
  ai,
}) {
  const { t, i18n } = useTranslation();
  const dateFnsLocale = i18n.language === 'vi' ? vi : enUS;
  const { isOn } = useProjectWorkspace(projectId);
  const { can } = useProjectPermissions(projectId);

  const { data: members = [] } = useQuery({
    queryKey: ['members', projectId],
    queryFn: () => projectService.getMembers(projectId),
    enabled: !!projectId,
  });

  const isOverdue =
    taskDetail?.deadline &&
    new Date(taskDetail.deadline) < new Date() &&
    taskDetail.status !== 'done';
  const autoStart = isEditing ? draftTask.auto_start : taskDetail?.auto_start;

  return (
    <>
      <div>
        <label className="text-[10px] font-mono font-semibold text-muted-foreground uppercase tracking-widest">
          {t('taskDetail.description')}
        </label>
        {isEditing ? (
          <textarea
            className="mt-1.5 w-full p-3 rounded-lg bg-muted/30 text-[13px] text-foreground leading-relaxed border border-border/50 focus:bg-background focus:ring-1 focus:ring-[color:var(--color-ai)] outline-none resize-y min-h-[80px]"
            placeholder={t('taskDetail.no_description')}
            value={draftTask.description || ''}
            onChange={(e) => setDraftTask({ ...draftTask, description: e.target.value })}
          />
        ) : (
          <div className="mt-1.5 p-3 rounded-lg bg-muted/30 text-[13px] text-foreground leading-relaxed border border-border/50 whitespace-pre-wrap">
            {taskDetail?.description || (
              <span className="text-muted-foreground italic">{t('taskDetail.no_description')}</span>
            )}
          </div>
        )}
      </div>

      <div>
        <label className="text-[10px] font-mono font-semibold text-muted-foreground uppercase tracking-widest">
          {t('taskDetail.status')}
        </label>
        <div className="mt-2">
          {isEditing ? (
            <CustomSelect
              options={statusOptions.map((opt) => ({
                value: opt.value,
                label: opt.label,
                icon: (
                  <span
                    className={`w-2 h-2 rounded-full inline-block ${opt.color.split(' ')[0]}`}
                  />
                ),
              }))}
              value={draftTask.status || 'todo'}
              onChange={(val) => setDraftTask({ ...draftTask, status: val })}
            />
          ) : (
            <div className="flex gap-2">
              <Badge
                variant="outline"
                className={`px-3 py-1 text-[11px] font-medium border ${currentStatus.color}`}
              >
                {currentStatus.label}
              </Badge>
            </div>
          )}
        </div>
      </div>

      <div className="bg-muted/30 border border-border/60 rounded-lg p-3 flex items-center justify-between">
        <div>
          <p className="text-[12px] font-semibold text-foreground">{t('taskDetail.auto_start')}</p>
          <p className="text-[10px] text-muted-foreground mt-0.5">
            {t('taskDetail.auto_start_desc')}
          </p>
        </div>
        <button
          type="button"
          disabled={!can('task.update')}
          onClick={() => {
            if (isEditing) setDraftTask({ ...draftTask, auto_start: !draftTask.auto_start });
            else updateTaskMutation.mutate({ auto_start: !taskDetail?.auto_start });
          }}
          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[color:var(--color-ai)] focus:ring-offset-2 ${
            autoStart ? 'bg-[color:var(--color-success)]' : 'bg-muted-foreground/30'
          }`}
        >
          <span
            aria-hidden="true"
            className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
              autoStart ? 'translate-x-4' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      <HierarchyFields
        task={task}
        projectId={projectId}
        taskDetail={taskDetail}
        isEditing={isEditing}
        draftTask={draftTask}
        setDraftTask={setDraftTask}
      />

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-muted/30 border border-border/60 rounded-lg p-3">
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-1.5">
            <Shapes className="w-3.5 h-3.5" /> {t('taskType.label')}
          </div>
          {isEditing ? (
            <CustomSelect
              options={TASK_TYPES.filter(
                (type) => type !== 'story' || !draftTask.parent_task_id
              ).map((value) => ({ value, label: t(`taskType.${value}`) }))}
              value={draftTask.type || 'task'}
              onChange={(val) => setDraftTask({ ...draftTask, type: val })}
            />
          ) : (
            <TaskTypeBadge type={taskDetail?.type} showLabel />
          )}
        </div>

        <div className="bg-muted/30 border border-border/60 rounded-lg p-3">
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-1.5">
            <Flag className="w-3.5 h-3.5" /> {t('taskDetail.priority')}
          </div>
          {isEditing ? (
            <CustomSelect
              options={priorityOptions.map((p) => ({
                value: p.value,
                label: p.label,
                icon: (
                  <span className="text-[10px]">
                    {p.value === 'high' ? '🔴' : p.value === 'medium' ? '🟡' : '🟢'}
                  </span>
                ),
              }))}
              value={draftTask.priority || 'medium'}
              onChange={(val) => setDraftTask({ ...draftTask, priority: val })}
            />
          ) : (
            <PriorityBadge priority={taskDetail?.priority} />
          )}
        </div>

        <div
          className={`rounded-lg p-3 border ${isOverdue ? 'bg-[color:var(--color-destructive)]/5 border-[color:var(--color-destructive)]/20' : 'bg-muted/30 border-border/60'}`}
        >
          <div
            className={`flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest mb-1.5 ${isOverdue ? 'text-[color:var(--color-destructive)]' : 'text-muted-foreground'}`}
          >
            <Calendar className="w-3.5 h-3.5" /> {t('taskDetail.deadline')}
          </div>
          {isEditing ? (
            <DatePicker
              size="sm"
              value={draftTask.deadline ? format(new Date(draftTask.deadline), 'yyyy-MM-dd') : ''}
              onChange={(e) => {
                const val = e.target.value;
                if (!val) {
                  setDraftTask({ ...draftTask, deadline: null });
                } else {
                  const d = new Date(`${val}T23:59:59`);
                  if (!isNaN(d.getTime())) {
                    setDraftTask({ ...draftTask, deadline: d.toISOString() });
                  }
                }
              }}
              inputClassName={`bg-transparent font-semibold font-mono ${isOverdue ? 'text-[color:var(--color-destructive)]' : ''}`}
            />
          ) : (
            <p
              className={`text-[13px] font-semibold ${isOverdue ? 'text-[color:var(--color-destructive)]' : 'text-foreground font-mono'}`}
            >
              {taskDetail?.deadline
                ? format(new Date(taskDetail.deadline), 'dd/MM/yyyy HH:mm', {
                    locale: dateFnsLocale,
                  })
                : t('taskDetail.not_set')}
              {isOverdue && ' ⚠️'}
            </p>
          )}
        </div>

        {isOn('enable_members') && (
          <div className="bg-muted/30 border border-border/60 rounded-lg p-3">
            <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-1.5">
              <UserIcon className="w-3.5 h-3.5" /> {t('taskDetail.assignee')}
            </div>
            {isEditing ? (
              <CustomSelect
                options={[
                  { value: '', label: t('taskDetail.unassigned') },
                  ...members.map((m) => ({
                    value: m.user_id,
                    label: m.user?.full_name || m.user?.email,
                  })),
                ]}
                value={draftTask.assignee_id || ''}
                onChange={(val) => setDraftTask({ ...draftTask, assignee_id: val || null })}
              />
            ) : (
              <p className="text-[13px] font-medium text-foreground truncate max-w-[150px]">
                {taskDetail?.assignee_id
                  ? members.find((m) => m.user_id === taskDetail.assignee_id)?.user?.full_name
                  : t('taskDetail.unassigned')}
              </p>
            )}
          </div>
        )}

        <EstimateFields
          isOn={isOn}
          taskDetail={taskDetail}
          isEditing={isEditing}
          draftTask={draftTask}
          setDraftTask={setDraftTask}
          ai={ai}
        />
      </div>

      <DependenciesSection
        task={task}
        projectId={projectId}
        taskDetail={taskDetail}
        isEditing={isEditing}
      />
    </>
  );
}
