import { BookOpen, GanttChart, Layers } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import EpicChip from '@/components/ui/EpicChip';
import CustomSelect from '@/components/ui/CustomSelect';
import { useProjectWorkspace } from '@/hooks/useProjectWorkspace';
import { useTaskHierarchy } from '@/hooks/useTaskHierarchy';
import { useProjectPhases } from '@/hooks/useProjectPhases';

/** Where the task sits: its phase (Waterfall), its epic and its story. */
export default function HierarchyFields({
  task,
  projectId,
  taskDetail,
  isEditing,
  draftTask,
  setDraftTask,
}) {
  const { t } = useTranslation();
  // the project's own workspace (not the active one), with the personal defaults
  const { isOn } = useProjectWorkspace(projectId);
  const { epicsById, tasksById, epicOptions, storyOptionsFor } = useTaskHierarchy(projectId);
  const { isWaterfall, phases, phaseOptions } = useProjectPhases(projectId);

  // Editing the epic/story: a task under a story follows the story's epic;
  // stories and tasks that have subtasks stay top-level (same rules as the API)
  const editParent = draftTask.parent_task_id ? tasksById[draftTask.parent_task_id] : null;
  const hasSubtasks = Object.values(tasksById).some((st) => st.parent_task_id === task.id);
  const canMoveUnderStory = draftTask.type !== 'story' && !hasSubtasks;

  return (
    <>
      {isWaterfall && (
        <div className="bg-muted/30 border border-border/60 rounded-lg p-3 min-w-0">
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-1.5">
            <GanttChart className="w-3.5 h-3.5" /> {t('waterfall.phase')}
          </div>
          {isEditing ? (
            <CustomSelect
              options={[{ value: '', label: t('waterfall.no_phase_option') }, ...phaseOptions]}
              value={draftTask.phase_id || ''}
              onChange={(val) => setDraftTask({ ...draftTask, phase_id: val })}
            />
          ) : (
            <span className="text-[13px]">
              {phases.find((p) => p.id === taskDetail?.phase_id)?.name ||
                t('waterfall.no_phase_option')}
            </span>
          )}
        </div>
      )}

      {/* Epic / story belong to the Roadmap: not where epics are off (personal) */}
      {isOn('enable_epics') && (
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-muted/30 border border-border/60 rounded-lg p-3 min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-1.5">
              <Layers className="w-3.5 h-3.5" /> {t('hierarchy.epic')}
            </div>
            {isEditing && !editParent ? (
              <CustomSelect
                options={epicOptions}
                value={draftTask.epic_id || ''}
                onChange={(val) => setDraftTask({ ...draftTask, epic_id: val })}
              />
            ) : (
              <EpicChip epic={epicsById[isEditing ? editParent?.epic_id : taskDetail?.epic_id]} />
            )}
            {isEditing && editParent && (
              <p className="text-[10px] text-muted-foreground mt-1">
                {t('hierarchy.follows_story')}
              </p>
            )}
          </div>

          <div className="bg-muted/30 border border-border/60 rounded-lg p-3 min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-1.5">
              <BookOpen className="w-3.5 h-3.5" /> {t('hierarchy.story')}
            </div>
            {isEditing && canMoveUnderStory ? (
              <CustomSelect
                options={storyOptionsFor(taskDetail)}
                value={draftTask.parent_task_id || ''}
                onChange={(val) => setDraftTask({ ...draftTask, parent_task_id: val })}
              />
            ) : (
              <p className="text-[12px] text-foreground truncate">
                {tasksById[taskDetail?.parent_task_id]?.title || '—'}
              </p>
            )}
            {isEditing && !canMoveUnderStory && (
              <p className="text-[10px] text-muted-foreground mt-1">
                {draftTask.type === 'story'
                  ? t('hierarchy.story_is_top_level')
                  : t('hierarchy.has_subtasks')}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
