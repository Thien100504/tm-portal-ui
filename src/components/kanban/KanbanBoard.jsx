import { AnimatePresence } from 'framer-motion';
import { DragDropContext, Droppable } from '@hello-pangea/dnd';
import { CheckCircle2, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import TaskCard from './TaskCard';

/** The columns of the board, with drag and drop between and within them. */
export default function KanbanBoard({
  columns: COLUMNS,
  grouped,
  onDragStart,
  onDragEnd,
  can,
  startAdding,
  addingIn,
  isGlass,
  handleOpenTask,
  rollbackTaskId,
  membersMap,
  membersOn,
  tasksById,
  selectedIds,
  toggleSelect,
  epicsById,
  groupDrag,
}) {
  const { t } = useTranslation();

  return (
    <DragDropContext onDragStart={onDragStart} onDragEnd={onDragEnd}>
      <div className="flex-1 flex gap-4 overflow-x-auto overflow-y-hidden pb-2 scrollbar-thin">
        {COLUMNS.map((col) => (
          <div key={col.id} className="flex flex-col min-w-[260px] flex-1 max-w-[450px]">
            {/* Column Header */}
            <div
              className={`flex items-center justify-between mb-2 px-2.5 py-1.5 rounded-md ${col.light} border ${col.border}`}
            >
              <div className="flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${col.color}`} />
                <span className="text-[11px] font-semibold text-foreground uppercase tracking-wide">
                  {col.label}
                </span>
                <Badge
                  variant="secondary"
                  className="px-1.5 py-px rounded-full font-mono text-[10px]"
                >
                  {grouped[col.id]?.length || 0}
                </Badge>
              </div>
              {can('task.create') && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => startAdding(col.id)}
                  className="h-6 w-6 text-muted-foreground hover:text-foreground"
                >
                  <Plus className="w-4 h-4" />
                </Button>
              )}
            </div>
            {/* Droppable Area */}
            <Droppable droppableId={col.id}>
              {(provided, snapshot) => (
                <div
                  ref={provided.innerRef}
                  {...provided.droppableProps}
                  className={`flex-1 rounded-xl p-2 min-h-[150px] overflow-y-auto scrollbar-thin transition-colors border ${isGlass ? (snapshot.isDraggingOver ? 'bg-muted/30 border-[color:var(--color-ai)]/30 backdrop-blur-sm' : 'bg-transparent border-transparent') : snapshot.isDraggingOver ? 'bg-muted border-[color:var(--color-ai)]/30' : 'bg-muted/30 border-transparent'}`}
                >
                  {grouped[col.id]?.map((task, index) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      index={index}
                      onOpen={handleOpenTask}
                      isRollingBack={rollbackTaskId === task.id}
                      membersMap={membersMap}
                      showAssignee={membersOn}
                      parentTask={task.parent_task_id ? tasksById[task.parent_task_id] : null}
                      isSelected={selectedIds.has(task.id)}
                      onToggleSelect={() => toggleSelect(task.id)}
                      isGlass={isGlass}
                      canEdit={can('task.update')}
                      epic={epicsById[task.epic_id]}
                      groupCount={groupDrag?.id === task.id ? groupDrag.count : 0}
                      isGroupFollower={
                        !!groupDrag && groupDrag.id !== task.id && selectedIds.has(task.id)
                      }
                    />
                  ))}
                  {provided.placeholder}
                  {addingIn === col.id && (
                    <div className="mb-2 p-3 bg-card border border-border border-dashed rounded-lg flex flex-col gap-2">
                      <span className="text-xs text-muted-foreground italic text-center animate-pulse">
                        Creating...
                      </span>
                    </div>
                  )}
                  <AnimatePresence>{/* Removed inline form */}</AnimatePresence>

                  {/* Empty state */}
                  {grouped[col.id]?.length === 0 && addingIn !== col.id && (
                    <div className="flex flex-col items-center justify-center py-6 text-muted-foreground/50">
                      <CheckCircle2 className="w-6 h-6 mb-1.5" />
                      <p className="text-[10px]">{t('kanban.noTask')}</p>
                    </div>
                  )}
                </div>
              )}
            </Droppable>
          </div>
        ))}
      </div>
    </DragDropContext>
  );
}
