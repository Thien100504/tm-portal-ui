import { BookOpen, GanttChart, Layers } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import EpicChip from '@/components/ui/EpicChip';
import CustomSelect from '@/components/ui/CustomSelect';
import { useProjectWorkspace } from '@/hooks/useProjectWorkspace';
import { useTaskHierarchy } from '@/hooks/useTaskHierarchy';
import { useProjectPhases } from '@/hooks/useProjectPhases';
import { Empty, PropertyRow } from './PropertyRow';

/** Where the task sits: its phase (Waterfall), its epic and its story, one row each. */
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
  const epic = epicsById[isEditing ? editParent?.epic_id : taskDetail?.epic_id];
  const phaseName = phases.find((p) => p.id === taskDetail?.phase_id)?.name;
  const storyTitle = tasksById[taskDetail?.parent_task_id]?.title;

  return (
    <>
      {isWaterfall && (
        <PropertyRow
          icon={GanttChart}
          label={t('waterfall.phase')}
          editing={isEditing}
          view={
            phaseName ? (
              <span className="truncate">{phaseName}</span>
            ) : (
              <Empty>{t('waterfall.no_phase_option')}</Empty>
            )
          }
          edit={
            <CustomSelect
              options={[{ value: '', label: t('waterfall.no_phase_option') }, ...phaseOptions]}
              value={draftTask.phase_id || ''}
              onChange={(val) => setDraftTask({ ...draftTask, phase_id: val })}
            />
          }
        />
      )}

      {/* Epic / story belong to the Roadmap: not where epics are off (personal) */}
      {isOn('enable_epics') && (
        <>
          <PropertyRow
            icon={Layers}
            label={t('hierarchy.epic')}
            editing={isEditing && !editParent}
            view={epic ? <EpicChip epic={epic} /> : <Empty>—</Empty>}
            edit={
              <CustomSelect
                options={epicOptions}
                value={draftTask.epic_id || ''}
                onChange={(val) => setDraftTask({ ...draftTask, epic_id: val })}
              />
            }
            hint={isEditing && editParent ? t('hierarchy.follows_story') : null}
          />

          <PropertyRow
            icon={BookOpen}
            label={t('hierarchy.story')}
            editing={isEditing && canMoveUnderStory}
            view={storyTitle ? <span className="truncate">{storyTitle}</span> : <Empty>—</Empty>}
            edit={
              <CustomSelect
                options={storyOptionsFor(taskDetail)}
                value={draftTask.parent_task_id || ''}
                onChange={(val) => setDraftTask({ ...draftTask, parent_task_id: val })}
              />
            }
            hint={
              isEditing && !canMoveUnderStory
                ? draftTask.type === 'story'
                  ? t('hierarchy.story_is_top_level')
                  : t('hierarchy.has_subtasks')
                : null
            }
          />
        </>
      )}
    </>
  );
}
