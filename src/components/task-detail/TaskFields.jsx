import { useQuery } from '@tanstack/react-query';
import { format, formatDistanceToNow } from 'date-fns';
import { vi, enUS } from 'date-fns/locale';
import { AnimatePresence, motion } from 'framer-motion';
import { AlignLeft, Calendar, Flag, Settings2, Shapes, User as UserIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import DatePicker from '@/components/ui/DatePicker';
import PriorityBadge from '@/components/ui/PriorityBadge';
import TaskTypeBadge from '@/components/ui/TaskTypeBadge';
import CustomSelect from '@/components/ui/CustomSelect';
import AvatarFace from '@/components/ui/AvatarFace';
import { Switch } from '@/components/ui/Switch';
import { TASK_TYPES } from '@/lib/taskTypes';
import { deadlineHint, deadlineState, formatDeadline } from '@/lib/deadline';
import projectService from '@/services/projectService';
import { useProjectWorkspace } from '@/hooks/useProjectWorkspace';
import { useProjectPermissions } from '@/hooks/useProjectPermissions';
import DependenciesSection from './DependenciesSection';
import EstimateFields from './EstimateFields';
import HierarchyFields from './HierarchyFields';
import { Empty, PropertyRow, Section } from './PropertyRow';
import AfterProjectEndHint from './AfterProjectEndHint';

const textBox = 'w-full px-3 py-2 rounded-lg text-[13px] leading-relaxed border transition-colors';

/**
 * The Details tab: the task's properties one per row, then its description,
 * dependencies and options. Read-only, or editable with the same layout
 * (`isEditing`, edits go to `draftTask`). Auto-start is the one field that
 * saves at once outside edit mode.
 */
export default function TaskFields({
  task,
  projectId,
  taskDetail,
  isEditing,
  draftTask,
  setDraftTask,
  priorityOptions,
  updateTaskMutation,
  ai,
}) {
  const { t, i18n } = useTranslation();
  const dateFnsLocale = i18n.language === 'vi' ? vi : enUS;
  const { isOn } = useProjectWorkspace(projectId);
  const { can } = useProjectPermissions(projectId);

  const { data: members = [] } = useQuery({
    queryKey: ['members', projectId],
    queryFn: () => projectService.listAllMembers(projectId),
    enabled: !!projectId,
  });
  const memberById = (id) => members.find((m) => m.user_id === id)?.user;

  const set = (key) => (value) => setDraftTask({ ...draftTask, [key]: value });
  const due = deadlineState(taskDetail?.deadline, taskDetail?.status);
  const late = due?.kind === 'overdue';
  const assignee = memberById(taskDetail?.assignee_id);
  const creator = memberById(taskDetail?.created_by);
  const autoStart = isEditing ? draftTask.auto_start : taskDetail?.auto_start;

  return (
    <>
      <div>
        {isOn('enable_members') && (
          <PropertyRow
            icon={UserIcon}
            label={t('taskDetail.assignee')}
            editing={isEditing}
            view={
              assignee ? (
                <>
                  <span className="w-6 h-6 rounded-full bg-[color:var(--color-ai)]/15 text-[color:var(--color-ai)] text-[11px] font-semibold flex items-center justify-center overflow-hidden shrink-0">
                    <AvatarFace name={assignee.full_name} src={assignee.avatar_url} />
                  </span>
                  <span className="truncate font-medium">
                    {assignee.full_name || assignee.email}
                  </span>
                </>
              ) : (
                <Empty>{t('taskDetail.unassigned')}</Empty>
              )
            }
            edit={
              <CustomSelect
                options={[
                  { value: '', label: t('taskDetail.unassigned') },
                  ...members.map((m) => ({
                    value: m.user_id,
                    label: m.user?.full_name || m.user?.email,
                  })),
                ]}
                value={draftTask.assignee_id || ''}
                onChange={(val) => set('assignee_id')(val || null)}
              />
            }
          />
        )}

        <PropertyRow
          icon={Calendar}
          label={t('taskDetail.deadline')}
          danger={late}
          editing={isEditing}
          view={
            taskDetail?.deadline ? (
              <>
                <span
                  className={`font-mono font-medium ${late ? 'text-[color:var(--color-destructive)]' : ''}`}
                >
                  {formatDeadline(taskDetail.deadline, dateFnsLocale)}
                </span>
                {deadlineHint(due, t) && (
                  <span
                    className={`text-[11px] px-1.5 py-0.5 rounded-md ${
                      late
                        ? 'bg-[color:var(--color-destructive)]/10 text-[color:var(--color-destructive)]'
                        : due.kind === 'today'
                          ? 'bg-[color:var(--color-warning)]/10 text-[color:var(--color-warning)]'
                          : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {deadlineHint(due, t)}
                  </span>
                )}
              </>
            ) : (
              <Empty>{t('taskDetail.not_set')}</Empty>
            )
          }
          edit={
            <DatePicker
              value={draftTask.deadline ? format(new Date(draftTask.deadline), 'yyyy-MM-dd') : ''}
              onChange={(e) => {
                const val = e.target.value;
                if (!val) return set('deadline')(null);
                const d = new Date(`${val}T23:59:59`);
                if (!isNaN(d.getTime())) set('deadline')(d.toISOString());
              }}
            />
          }
          after={
            <AfterProjectEndHint
              projectId={projectId}
              deadline={isEditing ? draftTask?.deadline : taskDetail?.deadline}
            />
          }
        />

        <PropertyRow
          icon={Flag}
          label={t('taskDetail.priority')}
          editing={isEditing}
          view={<PriorityBadge priority={taskDetail?.priority} />}
          edit={
            <CustomSelect
              options={priorityOptions}
              value={draftTask.priority || 'medium'}
              onChange={set('priority')}
            />
          }
        />

        <PropertyRow
          icon={Shapes}
          label={t('taskType.label')}
          editing={isEditing}
          view={<TaskTypeBadge type={taskDetail?.type} showLabel />}
          edit={
            <CustomSelect
              options={TASK_TYPES.filter(
                (type) => type !== 'story' || !draftTask.parent_task_id
              ).map((value) => ({ value, label: t(`taskType.${value}`) }))}
              value={draftTask.type || 'task'}
              onChange={set('type')}
            />
          }
        />

        <EstimateFields
          isOn={isOn}
          taskDetail={taskDetail}
          isEditing={isEditing}
          draftTask={draftTask}
          setDraftTask={setDraftTask}
          canUpdate={can('task.update')}
          ai={ai}
        />

        <HierarchyFields
          task={task}
          projectId={projectId}
          taskDetail={taskDetail}
          isEditing={isEditing}
          draftTask={draftTask}
          setDraftTask={setDraftTask}
        />
      </div>

      <Section icon={AlignLeft} title={t('taskDetail.description')}>
        <AnimatePresence mode="wait" initial={false}>
          {isEditing ? (
            <motion.textarea
              key="edit"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={`${textBox} block min-h-[96px] resize-y bg-muted/30 border-border/60 text-foreground focus:bg-background focus:outline-none focus:ring-1 focus:ring-[color:var(--color-ai)]`}
              placeholder={t('taskDetail.no_description')}
              value={draftTask.description || ''}
              onChange={(e) => set('description')(e.target.value)}
            />
          ) : (
            <motion.div
              key="view"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={`${textBox} border-transparent text-foreground whitespace-pre-wrap`}
            >
              {taskDetail?.description || (
                <span className="text-muted-foreground italic">
                  {t('taskDetail.no_description')}
                </span>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </Section>

      <DependenciesSection
        task={task}
        projectId={projectId}
        taskDetail={taskDetail}
        isEditing={isEditing}
      />

      <Section icon={Settings2} title={t('taskDetail.options')}>
        <div className="flex items-center justify-between gap-4 px-3">
          <div>
            <p className="text-[12px] font-medium text-foreground">{t('taskDetail.auto_start')}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {t('taskDetail.auto_start_desc')}
            </p>
          </div>
          <Switch
            checked={!!autoStart}
            disabled={!can('task.update')}
            aria-label={t('taskDetail.auto_start')}
            onCheckedChange={(next) => {
              if (isEditing) set('auto_start')(next);
              else updateTaskMutation.mutate({ auto_start: next });
            }}
          />
        </div>
      </Section>

      {taskDetail?.created_at && (
        <p className="mt-6 px-3 text-[11px] text-muted-foreground leading-relaxed">
          {t('taskDetail.created_meta', {
            name: creator?.full_name || creator?.email || t('taskDetail.someone'),
            date: format(new Date(taskDetail.created_at), 'dd/MM/yyyy', {
              locale: dateFnsLocale,
            }),
          })}
          {taskDetail.updated_at && (
            <>
              {' · '}
              {t('taskDetail.updated_meta', {
                time: formatDistanceToNow(new Date(taskDetail.updated_at), {
                  addSuffix: true,
                  locale: dateFnsLocale,
                }),
              })}
            </>
          )}
          {taskDetail.status === 'done' && taskDetail.completed_at && (
            <>
              {' · '}
              <span className="text-[color:var(--color-success)]">
                {t('taskDetail.completed_meta', {
                  date: format(new Date(taskDetail.completed_at), 'dd/MM/yyyy HH:mm', {
                    locale: dateFnsLocale,
                  }),
                })}
              </span>
            </>
          )}
        </p>
      )}
    </>
  );
}
