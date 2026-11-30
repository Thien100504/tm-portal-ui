import React from 'react';
import { Draggable } from '@hello-pangea/dnd';
import { motion } from 'framer-motion';
import { AlertCircle, Check, Clock, User as UserIcon } from 'lucide-react';
import { format } from 'date-fns';
import { vi } from 'date-fns/locale';
import { useTranslation } from 'react-i18next';
import PriorityBadge from '@/components/ui/PriorityBadge';
import TaskTypeBadge from '@/components/ui/TaskTypeBadge';
import EpicChip from '@/components/ui/EpicChip';

// membersMap: { user_id → user } pre-computed in KanbanPage to avoid an O(n) find per card
// parentTask: computed in the column render loop, so allTasks is not passed
const TaskCard = React.memo(function TaskCard({
  task,
  index,
  onOpen,
  isRollingBack,
  membersMap,
  showAssignee = true,
  parentTask,
  isSelected,
  onToggleSelect,
  isGlass,
  canEdit = true,
  epic,
  groupCount = 0, // > 1 on the card being dragged with the rest of its selection
  isGroupFollower = false, // selected, carried along by another card's drag
}) {
  const { t } = useTranslation();

  const isOverdue = task.deadline && new Date(task.deadline) < new Date() && task.status !== 'done';

  const cardBgStyle = isGlass
    ? {
        high: 'bg-[color:var(--color-destructive)]/5 border-l-4 border-l-[color:var(--color-destructive)]/70 border-y-border border-r-border',
        medium:
          'bg-[color:var(--color-warning)]/5 border-l-4 border-l-[color:var(--color-warning)]/70 border-y-border border-r-border',
        low: 'bg-[color:var(--color-success)]/5 border-l-4 border-l-[color:var(--color-success)]/70 border-y-border border-r-border',
      }[task.priority] || 'bg-card border border-border'
    : {
        high: 'bg-card border-l-4 border-l-[color:var(--color-destructive)]/70 border-y-border border-r-border',
        medium:
          'bg-card border-l-4 border-l-[color:var(--color-warning)]/70 border-y-border border-r-border',
        low: 'bg-card border-l-4 border-l-[color:var(--color-success)]/70 border-y-border border-r-border',
      }[task.priority] || 'bg-card border border-border';

  const isSubtask = !!task.parent_task_id;
  const isOrphaned = isSubtask && (!parentTask || parentTask.status !== task.status);

  const handleClick = (e) => {
    if ((e.ctrlKey || e.metaKey) && canEdit) {
      e.preventDefault();
      e.stopPropagation();
      onToggleSelect?.();
    } else {
      onOpen(task);
    }
  };

  return (
    <Draggable draggableId={task.id} index={index} isDragDisabled={!canEdit}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          style={provided.draggableProps.style}
          onClick={handleClick}
          className={`relative z-0 transition-opacity duration-200 ${isGroupFollower ? 'opacity-35' : ''} ${isSubtask ? (isOrphaned ? 'w-full mb-2' : 'w-[94%] ml-auto mb-2') : 'mb-2'}`}
        >
          {/* Dragging a multi-selection: the other cards stack behind this one, with the count */}
          {snapshot.isDragging && groupCount > 1 && (
            <>
              <div
                aria-hidden
                className="absolute inset-0 rounded-lg bg-card border border-border shadow-lg translate-x-4 translate-y-3 rotate-[7deg] opacity-70"
              />
              <div
                aria-hidden
                className="absolute inset-0 rounded-lg bg-card border border-border shadow-lg translate-x-2 translate-y-1.5 rotate-[4deg] opacity-90"
              />
              <span className="absolute -top-3 -right-3 z-[60] min-w-6 h-6 px-1.5 rounded-full bg-[color:var(--color-ai)] text-white text-[11px] font-bold flex items-center justify-center shadow-lg ring-2 ring-card">
                {groupCount}
              </span>
            </>
          )}
          {/* Selection indicator — top-left badge */}
          {isSelected && (
            <div className="absolute -top-1.5 -left-1.5 z-30 w-5 h-5 rounded-full bg-[color:var(--color-ai)] flex items-center justify-center shadow-md ring-2 ring-card">
              <Check className="w-3 h-3 text-white" />
            </div>
          )}

          <motion.div
            animate={
              isRollingBack
                ? {
                    y: [-40, 0, -20, 0, -10, 0],
                    x: [-10, 10, -5, 5, 0],
                    rotate: [-5, 5, -2, 2, 0],
                    scale: [1.05, 1],
                    boxShadow: ['0px 10px 30px rgba(255,0,0,0.5)', '0px 1px 2px rgba(0,0,0,0.05)'],
                    borderColor: ['var(--color-destructive)', 'var(--color-border)'],
                  }
                : {}
            }
            transition={{ duration: 0.8, type: 'spring', bounce: 0.6 }}
            className={`${cardBgStyle} rounded-lg p-2.5 cursor-pointer select-none transition-all duration-200 relative z-10
              ${isSelected ? 'ring-2 ring-[color:var(--color-ai)]/70 ring-offset-1 brightness-95' : ''}
              ${
                snapshot.isDragging
                  ? 'shadow-2xl rotate-2 ring-1 ring-[color:var(--color-ai)] scale-105 relative z-50'
                  : 'shadow-sm hover:shadow hover:brightness-95'
              }`}
          >
            {/* Parent Task Context for Orphaned Subtasks */}
            {/* Where the task sits: epic, and the story when it is not shown right above */}
            {(epic || (isOrphaned && parentTask)) && (
              <div className="flex items-center gap-1.5 mb-1.5 min-w-0">
                {epic && (!isSubtask || isOrphaned) && <EpicChip epic={epic} size="sm" />}
                {isOrphaned && parentTask && (
                  <span className="text-[10px] font-medium text-muted-foreground truncate flex items-center gap-1 min-w-0">
                    <span className="w-1 h-1 rounded-full bg-muted-foreground/40 shrink-0" />
                    <span className="truncate">{parentTask.title}</span>
                  </span>
                )}
              </div>
            )}

            {/* Priority + Overdue */}
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-1.5">
                <TaskTypeBadge type={task.type} />
                <PriorityBadge priority={task.priority} size="sm" />
                {task.story_points != null && (
                  <span
                    className="text-[9px] font-mono font-bold bg-muted text-muted-foreground px-1.5 py-0.5 rounded-sm shadow-sm"
                    title="Story Points"
                  >
                    {task.story_points}
                  </span>
                )}
                {task.estimated_hours != null && (
                  <span
                    className="text-[9px] font-mono font-medium text-muted-foreground bg-muted/50 px-1.5 py-0.5 rounded-sm border border-border/50"
                    title={t('kanban.card.estimated_hours')}
                  >
                    {task.estimated_hours}h
                  </span>
                )}
              </div>
              {isOverdue && (
                <span className="text-[10px] text-[color:var(--color-destructive)] flex items-center gap-0.5 font-medium">
                  <AlertCircle className="w-2.5 h-2.5" /> {t('kanban.card.overdue')}
                </span>
              )}
            </div>

            {/* Title */}
            <h3 className="text-[12px] font-medium text-card-foreground leading-snug mb-2 line-clamp-2">
              {task.title}
            </h3>

            {/* Sub-tasks progress */}
            {!isSubtask &&
              task.subtasks?.length > 0 &&
              (() => {
                // Computed once to avoid calling filter() twice for the same result
                const doneCount = task.subtasks.filter((s) => s.status === 'done').length;
                const totalCount = task.subtasks.length;
                const pct = (doneCount / totalCount) * 100;
                return (
                  <div className="mb-2">
                    <div className="flex justify-between text-[9px] text-muted-foreground font-mono uppercase tracking-widest mb-1">
                      <span>{t('kanban.card.subtasks')}</span>
                      <span>
                        {doneCount}/{totalCount}
                      </span>
                    </div>
                    <div className="h-1 bg-muted rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        className="h-full bg-[color:var(--color-ai)] rounded-full"
                      />
                    </div>
                  </div>
                );
              })()}

            {/* Footer */}
            <div className="flex items-center justify-between mt-auto">
              {/* Assignee (not in a personal workspace: every task is the owner's) */}
              {showAssignee && (
                <div className="flex items-center gap-1.5">
                  {task.assignee_id ? (
                    (() => {
                      // O(1) lookup through membersMap instead of an O(n) find()
                      const assignee = membersMap?.[task.assignee_id];
                      const name = assignee?.full_name || assignee?.email || 'U';
                      const initial = name.charAt(0).toUpperCase();
                      return (
                        <>
                          <div
                            className="w-5 h-5 rounded-full bg-gradient-to-tr from-primary to-ai text-[9px] font-bold text-white flex items-center justify-center shadow-sm"
                            title={name}
                          >
                            {initial}
                          </div>
                          <span
                            className="text-[10px] text-muted-foreground truncate max-w-[80px]"
                            title={name}
                          >
                            {name}
                          </span>
                        </>
                      );
                    })()
                  ) : (
                    <>
                      <div className="w-5 h-5 rounded-full bg-background border border-border border-dashed flex items-center justify-center">
                        <UserIcon className="w-3 h-3 text-muted-foreground/50" />
                      </div>
                      <span className="text-[10px] text-muted-foreground truncate max-w-[80px]">
                        {t('kanban.card.unassigned')}
                      </span>
                    </>
                  )}
                </div>
              )}

              {/* Deadline */}
              {task.deadline && (
                <span
                  className={`text-[10px] flex items-center gap-1 font-mono ${isOverdue ? 'text-[color:var(--color-destructive)]' : 'text-muted-foreground'}`}
                >
                  <Clock className="w-3 h-3" />
                  {format(new Date(task.deadline), 'dd/MM', { locale: vi })}
                </span>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </Draggable>
  );
});

export default TaskCard;
