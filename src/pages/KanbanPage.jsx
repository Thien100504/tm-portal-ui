import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import TaskListView from '@/components/views/TaskListView';
import TaskCalendarView from '@/components/views/TaskCalendarView';
import { useWorkspaceStore } from '@/store/workspaceStore';
import BulkActionBar from '@/components/BulkActionBar';
import taskService from '@/services/taskService';
import projectService from '@/services/projectService';
import sprintService from '@/services/sprintService';
import { isFeatureOn, sprintsOn } from '@/hooks/useProjectWorkspace';
import workspaceService from '@/services/workspaceService';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import TaskDetailModal from '@/components/TaskDetailModal';
import CreateTaskModal from '@/components/CreateTaskModal';
import ProjectMembersModal from '@/components/ProjectMembersModal';
import EndSprintModal from '@/components/EndSprintModal';
import BurndownChartModal from '@/components/BurndownChartModal';
import { useWebSocket } from '@/hooks/useWebSocket';
import { useProjectPermissions } from '@/hooks/useProjectPermissions';
import { useTaskHierarchy } from '@/hooks/useTaskHierarchy';
import { useTheme } from '@/contexts/useTheme';
import { toast } from 'sonner';
import { getApiError } from '@/lib/apiError';
import KanbanBoard from '@/components/kanban/KanbanBoard';
import KanbanHeader from '@/components/kanban/KanbanHeader';
import SprintContextBar from '@/components/kanban/SprintContextBar';
import { filterTasks, groupByColumn, insertAfterIdFor, moveTask } from '@/components/kanban/board';

// The task board of a project (board, list or calendar view). The cards, columns,
// header and sprint bar are in components/kanban; board.js holds the filter,
// grouping and drag logic.

export default function KanbanPage() {
  const activeWsId = useWorkspaceStore((state) => state.activeWorkspaceId);
  const { data: workspaces = [] } = useQuery({
    queryKey: ['workspaces'],
    queryFn: workspaceService.getWorkspaces,
  });
  const activeWorkspace = workspaces.find((w) => w.id === activeWsId) || workspaces[0];

  const { t } = useTranslation();
  const { id: projectId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  // Fetch the project to resolve its own workspace (may differ from active workspace)
  const { data: projectData } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectService.getProject(projectId),
    enabled: !!projectId,
    staleTime: 30_000,
  });
  const projectWorkspace =
    workspaces.find((w) => w.id === projectData?.workspace_id) || activeWorkspace;

  const viewParam = searchParams.get('view');
  let activeView = viewParam || (projectWorkspace?.type === 'personal' ? 'list' : 'board');
  const wsSettings = projectWorkspace?.settings || {};
  // Decide from the project's own workspace only: until the project loads,
  // projectWorkspace falls back to the active one, which may have sprints on
  const ownWorkspace = workspaces.find((w) => w.id === projectData?.workspace_id);
  const isWaterfall = projectData?.methodology === 'waterfall';
  // only a Scrum project runs on sprints (Kanban: the board alone, Waterfall: phases)
  const sprintOn = !!ownWorkspace && sprintsOn(ownWorkspace, projectData);
  const membersOn = !!ownWorkspace && isFeatureOn(ownWorkspace, 'enable_members');
  if (activeView === 'calendar' && wsSettings.enable_calendar === false) activeView = 'board';
  if (activeView === 'list' && wsSettings.enable_list_view === false) activeView = 'board';

  const handleViewChange = useCallback(
    (v) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set('view', v);
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const qc = useQueryClient();
  const { can } = useProjectPermissions(projectId);
  const { epicsById } = useTaskHierarchy(projectId);
  const { themeStyle } = useTheme();
  const isGlass = themeStyle === 'glass';
  const [addingIn, setAddingIn] = useState(null);
  // an archived project can only be viewed: say so instead of opening the form
  const startAdding = (status) => {
    if (projectData?.status === 'archived') {
      toast.info(t('project.archive.banner'));
      return;
    }
    setAddingIn(status);
  };
  const [initialDeadline, setInitialDeadline] = useState(null);
  const [rollbackTaskId, setRollbackTaskId] = useState(null);
  const [isMembersModalOpen, setIsMembersModalOpen] = useState(false);
  const [filters, setFilters] = useState({
    search: '',
    types: [],
    priorities: [],
    assignees: [],
    isOverdue: false,
    sprint: null,
  });
  const hasAutoSetSprint = useRef(false);
  const [endingSprintId, setEndingSprintId] = useState(null);
  const [chartSprint, setChartSprint] = useState(null);
  const [selectedIds, setSelectedIds] = useState(new Set());

  const handleOpenTask = useCallback(
    (task) => {
      const newParams = new URLSearchParams(searchParams);
      newParams.set('taskId', task.id);
      setSearchParams(newParams, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const handleCloseTask = useCallback(() => {
    const newParams = new URLSearchParams(searchParams);
    newParams.delete('taskId');
    setSearchParams(newParams, { replace: true });
  }, [searchParams, setSearchParams]);

  const toggleSelect = useCallback((id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }, []);

  const clearSelection = useCallback(() => setSelectedIds(new Set()), []);

  // Escape → clear selection
  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'Escape') clearSelection();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [clearSelection]);

  const [isDragging, setIsDragging] = useState(false);
  // { id, count } while a multi-selection is being dragged
  const [groupDrag, setGroupDrag] = useState(null);

  // Custom WebSocket hook
  const { isConnected } = useWebSocket(projectId);

  const { data: members = [] } = useQuery({
    queryKey: ['members', projectId],
    queryFn: () => projectService.listAllMembers(projectId),
    enabled: !!projectId,
  });

  const { data: sprints = [] } = useQuery({
    queryKey: ['sprints', projectId],
    queryFn: () => sprintService.getSprints(projectId),
    // the API refuses it (403) when the workspace has sprints off
    enabled: !!projectId && sprintOn,
    staleTime: 60_000,
  });

  // Auto-select the active sprint on first load (once; never overrides a manual choice)
  useEffect(() => {
    if (sprints.length === 0 || hasAutoSetSprint.current) return;
    hasAutoSetSprint.current = true;
    const active = sprints.find((s) => s.status === 'active');
    if (active) {
      setFilters((f) => ({ ...f, sprint: active.id }));
    }
  }, [sprints]);

  // Pre-compute O(1) lookup map: { user_id → user object }
  // Stable reference: recomputed only when members change (rare)
  const membersMap = useMemo(
    () => Object.fromEntries(members.map((m) => [m.user_id, m.user])),
    [members]
  );

  const COLUMNS = useMemo(
    () => [
      {
        id: 'todo',
        label: t('kanban.columns.todo'),
        color: 'bg-[color:var(--color-muted-foreground)]',
        light: 'bg-muted',
        border: 'border-border',
      },
      {
        id: 'in_progress',
        label: t('kanban.columns.in_progress'),
        color: 'bg-[color:var(--color-ai)]',
        light: 'bg-[color:var(--color-ai)]/10',
        border: 'border-[color:var(--color-ai)]/20',
      },
      {
        id: 'review',
        label: t('kanban.columns.review'),
        color: 'bg-[color:var(--color-warning)]',
        light: 'bg-[color:var(--color-warning)]/10',
        border: 'border-[color:var(--color-warning)]/20',
      },
      {
        id: 'done',
        label: t('kanban.columns.done'),
        color: 'bg-[color:var(--color-success)]',
        light: 'bg-[color:var(--color-success)]/10',
        border: 'border-[color:var(--color-success)]/20',
      },
    ],
    [t]
  );

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ['tasks', projectId],
    queryFn: () => taskService.getTasks(projectId),
    enabled: !!projectId,
    refetchInterval: isDragging || isConnected ? false : 5000,
  });

  // Pre-compute O(1) tasks lookup map: { task_id → task }
  // Must come AFTER the tasks useQuery because it depends on `tasks`
  const tasksById = useMemo(() => Object.fromEntries(tasks.map((t) => [t.id, t])), [tasks]);

  // Derive selectedTask directly from URL
  const selectedTask = useMemo(() => {
    const taskIdFromUrl = searchParams.get('taskId');
    if (taskIdFromUrl && tasksById[taskIdFromUrl]) {
      return tasksById[taskIdFromUrl];
    }
    return null;
  }, [searchParams, tasksById]);

  // ── Sprint context banner ────────────────────────────────────────────
  // Show whichever sprint the user has filtered to; fall back to the active sprint.
  const currentSprint = useMemo(() => {
    if (filters.sprint && filters.sprint !== '__backlog__') {
      return sprints.find((s) => s.id === filters.sprint) ?? null;
    }
    return sprints.find((s) => s.status === 'active') ?? null;
  }, [filters.sprint, sprints]);

  const sprintStats = useMemo(() => {
    if (!currentSprint) return null;
    const sprintTasks = tasks.filter((t) => t.sprint_id === currentSprint.id);
    const total = sprintTasks.length;
    const done = sprintTasks.filter((t) => t.status === 'done').length;
    return { total, done, pct: total > 0 ? Math.round((done / total) * 100) : 0 };
  }, [currentSprint, tasks]);

  const bulkDeleteMutation = useMutation({
    mutationFn: (ids) => Promise.all([...ids].map((id) => taskService.deleteTask(id))),
    onMutate: async (ids) => {
      await qc.cancelQueries({ queryKey: ['tasks', projectId] });
      const previous = qc.getQueryData(['tasks', projectId]);
      qc.setQueryData(['tasks', projectId], (old = []) => old.filter((t) => !ids.has(t.id)));
      return { previous };
    },
    onError: (_, __, context) => {
      if (context?.previous) qc.setQueryData(['tasks', projectId], context.previous);
      toast.error(t('common.error'), {
        description: t(
          'sprintBoard.delete_tasks_failed',
          'Some tasks could not be deleted. Changes were reverted.'
        ),
      });
    },
    onSuccess: () => {
      toast.success(
        t('sprintBoard.delete_tasks_success', {
          count: selectedIds.size,
          defaultValue: 'Deleted {{count}} tasks',
        })
      );
      clearSelection();
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['tasks', projectId] }),
  });

  // Multi-select drag: every selected task moves at once (one request), and the
  // ones the rules refuse go back to their column with the reason.
  const bulkMoveMutation = useMutation({
    mutationFn: ({ ids, status }) => taskService.bulkUpdateStatus(ids, status),
    onMutate: async ({ ids, status }) => {
      await qc.cancelQueries({ queryKey: ['tasks', projectId] });
      const previousTasks = qc.getQueryData(['tasks', projectId]);
      if (previousTasks) {
        const moving = new Set(ids);
        qc.setQueryData(
          ['tasks', projectId],
          previousTasks.map((task) => (moving.has(task.id) ? { ...task, status } : task))
        );
      }
      return { previousTasks };
    },
    onSuccess: (res, _vars, context) => {
      if (!res?.failed?.length) return;
      const before = new Map((context?.previousTasks || []).map((task) => [task.id, task]));
      const failedIds = new Set(res.failed.map((f) => f.id));
      qc.setQueryData(['tasks', projectId], (old = []) =>
        old.map((task) =>
          failedIds.has(task.id) && before.has(task.id)
            ? { ...task, status: before.get(task.id).status }
            : task
        )
      );
      toast.error(t('kanban.bulkMovePartial', { count: res.failed.length }), {
        description: res.failed
          .map(
            (f) => `${before.get(f.id)?.title ?? ''}: ${t(f.detail, { defaultValue: f.detail })}`
          )
          .join('\n'),
      });
    },
    onError: (err, _vars, context) => {
      if (context?.previousTasks) qc.setQueryData(['tasks', projectId], context.previousTasks);
      toast.error(t('common.error'), { description: getApiError(err, t('kanban.updateError')) });
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['tasks', projectId] }),
  });

  const updatePositionMutation = useMutation({
    mutationFn: ({ taskId, status, insertAfterId }) =>
      taskService.updatePosition(taskId, status, insertAfterId),
    onSettled: () => qc.invalidateQueries({ queryKey: ['tasks', projectId] }),
    onMutate: async ({ previousTasks, taskId }) => {
      await qc.cancelQueries({ queryKey: ['tasks', projectId] });
      return { previousTasks, taskId };
    },
    onError: (err, variables, context) => {
      const errorMsg = getApiError(err, t('kanban.updateError'));
      toast.error(t('common.error'), { description: errorMsg });
      if (context?.previousTasks) {
        qc.setQueryData(['tasks', projectId], context.previousTasks);
        setRollbackTaskId(context.taskId);
        setTimeout(() => setRollbackTaskId(null), 1000);
      }
    },
  });

  const updateDeadlineMutation = useMutation({
    mutationFn: ({ taskId, deadline }) => taskService.updateTask(taskId, { deadline }),
    onMutate: async ({ taskId, deadline }) => {
      await qc.cancelQueries({ queryKey: ['tasks', projectId] });
      const previousTasks = qc.getQueryData(['tasks', projectId]);
      if (previousTasks) {
        qc.setQueryData(['tasks', projectId], (old) =>
          old.map((t) => (t.id === taskId ? { ...t, deadline } : t))
        );
      }
      return { previousTasks };
    },
    onError: (err, variables, context) => {
      if (context?.previousTasks) {
        qc.setQueryData(['tasks', projectId], context.previousTasks);
      }
      toast.error(t('common.error'), { description: err.translatedMessage || '' });
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['tasks', projectId] });
    },
  });

  const filteredTasks = useMemo(() => filterTasks(tasks, filters), [tasks, filters]);

  const grouped = useMemo(() => groupByColumn(filteredTasks, COLUMNS), [filteredTasks, COLUMNS]);

  const onDragStart = (start) => {
    setIsDragging(true);
    if (selectedIds.has(start.draggableId) && selectedIds.size > 1) {
      setGroupDrag({ id: start.draggableId, count: selectedIds.size });
    }
  };

  const onDragEnd = (result) => {
    setIsDragging(false);
    setGroupDrag(null);
    const { destination, source, draggableId } = result;
    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index)
      return;

    const newStatus = destination.droppableId;

    if (selectedIds?.has(draggableId) && selectedIds.size > 1) {
      if (source.droppableId !== destination.droppableId) {
        // The whole selection moves to the new column in one request
        bulkMoveMutation.mutate({ ids: [...selectedIds], status: newStatus });
      }
      clearSelection();
      return;
    }

    const insertAfterId = insertAfterIdFor(grouped[newStatus] || [], source, destination);

    // OPTIMISTIC UPDATE: applied synchronously so the card does not snap back
    // (hello-pangea/dnd); previousTasks is kept to roll back on error
    const previousTasks = qc.getQueryData(['tasks', projectId]);
    if (previousTasks) {
      const optimisticTasks = moveTask(previousTasks, draggableId, newStatus, insertAfterId);
      if (optimisticTasks) qc.setQueryData(['tasks', projectId], optimisticTasks);
    }

    updatePositionMutation.mutate({
      taskId: draggableId,
      status: newStatus,
      insertAfterId,
      previousTasks,
    });
  };

  if (!projectId) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
        <p>{t('kanban.selectProject')}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-var(--layout-offset))]">
      <KanbanHeader
        projectId={projectId}
        projectWorkspace={projectWorkspace}
        wsSettings={wsSettings}
        activeView={activeView}
        handleViewChange={handleViewChange}
        membersOn={membersOn}
        members={members}
        onOpenMembers={() => setIsMembersModalOpen(true)}
        filters={filters}
        setFilters={setFilters}
        sprints={sprints}
        isWaterfall={isWaterfall}
        sprintOn={sprintOn}
      />

      {/* Sprint Context Bar */}
      {currentSprint && (
        <SprintContextBar
          projectId={projectId}
          currentSprint={currentSprint}
          sprintStats={sprintStats}
          onShowChart={setChartSprint}
          onEnd={setEndingSprintId}
        />
      )}

      <AnimatePresence mode="wait">
        {/* Board */}
        {activeView === 'board' && (
          <motion.div
            key="board"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="flex-1 flex flex-col min-h-0"
          >
            {isLoading ? (
              <div className="flex-1 flex items-center justify-center">
                <Loader2 className="w-6 h-6 text-[color:var(--color-ai)] animate-spin" />
              </div>
            ) : (
              <KanbanBoard
                columns={COLUMNS}
                grouped={grouped}
                onDragStart={onDragStart}
                onDragEnd={onDragEnd}
                can={can}
                startAdding={startAdding}
                addingIn={addingIn}
                isGlass={isGlass}
                handleOpenTask={handleOpenTask}
                rollbackTaskId={rollbackTaskId}
                membersMap={membersMap}
                membersOn={membersOn}
                tasksById={tasksById}
                selectedIds={selectedIds}
                toggleSelect={toggleSelect}
                epicsById={epicsById}
                groupDrag={groupDrag}
              />
            )}
          </motion.div>
        )}

        {/* List View */}
        {activeView === 'list' && (
          <motion.div
            key="list"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="flex-1 flex flex-col min-h-0 pt-2"
          >
            {isLoading ? (
              <div className="flex items-center justify-center h-full">
                <Loader2 className="w-6 h-6 text-[color:var(--color-ai)] animate-spin" />
              </div>
            ) : (
              <TaskListView
                tasks={filteredTasks}
                membersMap={membersMap}
                showAssignee={membersOn}
                onTaskClick={handleOpenTask}
              />
            )}
          </motion.div>
        )}

        {/* Calendar View */}
        {activeView === 'calendar' && (
          <motion.div
            key="calendar"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="flex-1 flex flex-col min-h-0 pt-2"
          >
            {isLoading ? (
              <div className="flex items-center justify-center h-full">
                <Loader2 className="w-6 h-6 text-[color:var(--color-ai)] animate-spin" />
              </div>
            ) : (
              <TaskCalendarView
                events={filteredTasks.map((t) => ({
                  id: t.id,
                  title: t.title,
                  start: t.deadline ? new Date(t.deadline) : null,
                  priority: t.priority,
                  rawData: t,
                }))}
                onEventClick={handleOpenTask}
                canEdit={can('task.update')}
                onTaskCreate={
                  can('task.create')
                    ? (date) => {
                        setInitialDeadline(format(date, 'yyyy-MM-dd'));
                        startAdding('todo');
                      }
                    : undefined
                }
                onTaskUpdateDeadline={(taskId, date) => {
                  updateDeadlineMutation.mutate({
                    taskId,
                    deadline: date ? format(date, 'yyyy-MM-dd') : null,
                  });
                }}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bulk action bar */}
      <AnimatePresence>
        {selectedIds.size > 0 && (
          <motion.div
            key="bulk-action-wrapper"
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <BulkActionBar
              count={selectedIds.size}
              isDeleting={bulkDeleteMutation.isPending}
              onDelete={
                can('task.delete') ? () => bulkDeleteMutation.mutate(selectedIds) : undefined
              }
              onClear={clearSelection}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Task Detail Modal */}
      <AnimatePresence>
        {selectedTask && (
          <TaskDetailModal
            key="task-detail-modal"
            task={selectedTask}
            projectId={projectId}
            onClose={handleCloseTask}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isMembersModalOpen && (
          <ProjectMembersModal
            key="members-modal"
            project={{ id: projectId }}
            onClose={() => setIsMembersModalOpen(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {addingIn && (
          <CreateTaskModal
            key="create-task-modal"
            projectId={projectId}
            sprintId={
              filters.sprint && filters.sprint !== '__backlog__' ? filters.sprint : undefined
            }
            defaultStatus={addingIn}
            members={members}
            initialDeadline={initialDeadline}
            onClose={() => {
              setAddingIn(null);
              setInitialDeadline(null);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {chartSprint && (
          <BurndownChartModal
            key="chart-modal"
            sprint={chartSprint}
            onClose={() => setChartSprint(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {endingSprintId &&
          (() => {
            const endingSprint = sprints.find((s) => s.id === endingSprintId);
            return endingSprint ? (
              <EndSprintModal
                key="end-sprint-modal"
                sprint={endingSprint}
                allSprints={sprints}
                projectId={projectId}
                onClose={() => setEndingSprintId(null)}
              />
            ) : null;
          })()}
      </AnimatePresence>
    </div>
  );
}
