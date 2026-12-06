import { useState, useMemo } from 'react';
import { Draggable } from '@hello-pangea/dnd';
import { format } from 'date-fns';
import { vi } from 'date-fns/locale';
import {
  Clock,
  User as UserIcon,
  Check,
  GripVertical,
  ChevronRight,
  ChevronDown,
} from 'lucide-react';
import { useProjectPermissions } from '@/hooks/useProjectPermissions';
import { StatusBadge } from '@/components/ui/StatusBadge';
import TaskTypeBadge from '@/components/ui/TaskTypeBadge';

// ── Priority dot config ────────────────────────────────────────────────
const PRIORITY_DOT = {
  high: 'bg-[color:var(--color-destructive)]',
  medium: 'bg-[color:var(--color-warning)]',
  low: 'bg-[color:var(--color-success)]',
};

// Left-border accent for subtask rows (mirrors parent priority)
const PRIORITY_ACCENT = {
  high: 'border-l-2 border-l-[color:var(--color-destructive)]/50',
  medium: 'border-l-2 border-l-[color:var(--color-warning)]/50',
  low: 'border-l-2 border-l-[color:var(--color-success)]/50',
};

// ── Compact task row ───────────────────────────────────────────────────
// Column layout (all shrink-0 except title):
//   [drag 3.5] [toggle/chevron/spacer 3.5] [dot 2] [title flex-1] [deadline 16] [who 6] [status 20]
function TaskRow({
  task,
  index,
  membersMap,
  isSubtask = false,
  hasChildren = false,
  isChildrenCollapsed = false,
  onToggleCollapse,
  onOpen,
  parentPriority,
  isSelected = false,
  onToggleSelect,
  t,
}) {
  const assignee = membersMap?.[task.assignee_id];
  const assigneeName = assignee?.full_name || assignee?.email;
  const isOverdue = task.deadline && new Date(task.deadline) < new Date() && task.status !== 'done';
  // cached per project, so every row shares one request
  const canEdit = useProjectPermissions(task.project_id).can('task.update');

  const _handleClick = (e) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      e.stopPropagation();
      onToggleSelect?.();
    } else if (!e.currentTarget.closest('[data-drag-handle]')) {
      // normal click — open detail
    }
  };

  return (
    <Draggable draggableId={task.id} index={index} isDragDisabled={!canEdit}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          onClick={(e) => {
            if ((e.ctrlKey || e.metaKey) && canEdit) {
              e.preventDefault();
              onToggleSelect?.();
            } else if (!snapshot.isDragging) {
              onOpen?.(task);
            }
          }}
          className={`flex items-center gap-2 px-3 cursor-pointer select-none transition-colors
            ${
              isSubtask
                ? `py-2 border-t border-border/40 hover:bg-muted/50
                 ${isSelected ? 'bg-[color:var(--color-ai)]/10' : 'bg-muted/30'}
                 ${PRIORITY_ACCENT[parentPriority] ?? 'border-l-2 border-l-border/30'}`
                : `py-3 hover:bg-muted/20 ${isSelected ? 'bg-[color:var(--color-ai)]/8' : 'bg-transparent'}`
            }
            ${snapshot.isDragging ? 'shadow-xl ring-1 ring-[color:var(--color-ai)] rounded-xl bg-card z-50' : ''}
          `}
        >
          {/* Drag handle / selection indicator */}
          <div
            {...provided.dragHandleProps}
            onClick={(e) => e.stopPropagation()}
            className={`shrink-0 cursor-grab active:cursor-grabbing transition-colors
              ${isSelected ? 'text-[color:var(--color-ai)]' : 'text-muted-foreground/25 hover:text-muted-foreground'}
            `}
          >
            {isSelected ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <GripVertical className="w-3.5 h-3.5" />
            )}
          </div>

          {/* Collapse toggle | subtask chevron | leaf spacer */}
          {hasChildren ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onToggleCollapse?.();
              }}
              className="shrink-0 w-3.5 h-3.5 flex items-center justify-center text-muted-foreground/50 hover:text-muted-foreground transition-colors"
            >
              {isChildrenCollapsed ? (
                <ChevronRight className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          ) : isSubtask ? (
            <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/30 shrink-0" />
          ) : (
            <div className="w-3.5 shrink-0" />
          )}

          {/* Priority dot */}
          <div
            className={`w-2 h-2 rounded-full shrink-0 ${PRIORITY_DOT[task.priority] || 'bg-muted-foreground/30'}`}
          />

          {/* Title */}
          <span
            className={`flex-1 min-w-0 truncate
            ${isSubtask ? 'text-[11px] font-normal text-muted-foreground' : 'text-[12px] font-medium text-foreground'}
            ${task.status === 'done' ? 'line-through opacity-40' : ''}
          `}
          >
            <TaskTypeBadge type={task.type} className="mr-1.5 align-middle" />
            {task.title}
          </span>

          {/* Deadline */}
          <span
            className={`shrink-0 w-16 text-right text-[10px] font-mono flex items-center justify-end gap-1
            ${!task.deadline ? 'invisible' : isOverdue ? 'text-[color:var(--color-destructive)]' : 'text-muted-foreground/60'}
          `}
          >
            <Clock className="w-3 h-3" />
            {task.deadline ? format(new Date(task.deadline), 'dd/MM', { locale: vi }) : '—'}
          </span>

          {/* Assignee */}
          {assigneeName ? (
            <div
              className="w-6 h-6 rounded-full bg-gradient-to-tr from-primary to-ai text-[9px] font-bold text-white flex items-center justify-center shadow-sm shrink-0"
              title={assigneeName}
            >
              {assigneeName.charAt(0).toUpperCase()}
            </div>
          ) : (
            <div
              className="w-6 h-6 rounded-full bg-background border border-dashed border-border flex items-center justify-center shrink-0"
              title={t('sprintBoard.unassigned')}
            >
              <UserIcon className="w-3 h-3 text-muted-foreground/30" />
            </div>
          )}

          {/* Status */}
          <StatusBadge
            type="task"
            status={task.status}
            className="w-20 justify-center border-none"
          />
        </div>
      )}
    </Draggable>
  );
}

// ── Column header (mirrors TaskRow column widths exactly) ──────────────
export function TaskListHeader({ t }) {
  return (
    <div className="flex items-center gap-2 px-4 py-1 mb-1.5">
      <div className="w-3.5 shrink-0" />
      <div className="w-3.5 shrink-0" />
      <div className="w-2 shrink-0" />
      <span className="flex-1 text-[10px] font-mono text-muted-foreground uppercase tracking-widest">
        {t('sprintBoard.headers.task')}
      </span>
      <span className="w-16 text-right text-[10px] font-mono text-muted-foreground uppercase tracking-widest hidden sm:block">
        {t('sprintBoard.headers.deadline')}
      </span>
      <span className="w-6 text-center text-[10px] font-mono text-muted-foreground uppercase tracking-widest">
        {t('sprintBoard.headers.who')}
      </span>
      <span className="w-20 text-center text-[10px] font-mono text-muted-foreground uppercase tracking-widest">
        {t('sprintBoard.headers.status')}
      </span>
    </div>
  );
}

// ── Task list: parents grouped with their subtasks ─────────────────────
// Visual: parent = full row; subtasks = smaller rows inside a card border,
// with a left accent bar matching the parent's priority color.
// DnD: flat sequential indices are preserved via indexMap.
export function SprintTaskList({
  tasks,
  allTasks,
  membersMap,
  onOpen,
  selectedIds,
  onToggleSelect,
  t,
}) {
  const [collapsed, setCollapsed] = useState({});

  const parents = useMemo(() => tasks.filter((t) => !t.parent_task_id), [tasks]);

  const childrenMap = useMemo(() => {
    const map = {};
    tasks
      .filter((t) => t.parent_task_id)
      .forEach((t) => {
        if (!map[t.parent_task_id]) map[t.parent_task_id] = [];
        map[t.parent_task_id].push(t);
      });
    return map;
  }, [tasks]);

  const parentIds = useMemo(() => new Set(parents.map((p) => p.id)), [parents]);
  const orphaned = useMemo(
    () => tasks.filter((t) => t.parent_task_id && !parentIds.has(t.parent_task_id)),
    [tasks, parentIds]
  );

  const orphanedGroups = useMemo(() => {
    const groups = [];
    const map = {};
    orphaned.forEach((t) => {
      if (!map[t.parent_task_id]) {
        map[t.parent_task_id] = [];
        groups.push({ parentId: t.parent_task_id, children: map[t.parent_task_id] });
      }
      map[t.parent_task_id].push(t);
    });
    return groups;
  }, [orphaned]);

  // Flat id-list → index map for DnD (must be sequential 0,1,2…)
  const indexMap = useMemo(() => {
    const ids = [];
    parents.forEach((p) => {
      ids.push(p.id);
      if (!collapsed[p.id]) (childrenMap[p.id] || []).forEach((c) => ids.push(c.id));
    });
    orphanedGroups.forEach((g) => {
      g.children.forEach((c) => ids.push(c.id));
    });
    const map = {};
    ids.forEach((id, i) => {
      map[id] = i;
    });
    return map;
  }, [parents, childrenMap, orphanedGroups, collapsed]);

  return (
    <>
      {parents.map((parent) => {
        const children = childrenMap[parent.id] || [];
        const hasChildren = children.length > 0;
        const isCollapsed = !!collapsed[parent.id];
        const visibleChildren = isCollapsed ? [] : children;

        return (
          // Group card: A distinct bounded box for parent + its subtasks
          <div
            key={parent.id}
            className="mb-2.5 rounded-xl overflow-hidden border border-border/60 shadow-sm bg-card hover:shadow-md transition-shadow"
          >
            {/* Parent row */}
            <TaskRow
              task={parent}
              index={indexMap[parent.id]}
              membersMap={membersMap}
              isSubtask={false}
              hasChildren={hasChildren}
              isChildrenCollapsed={isCollapsed}
              onToggleCollapse={() => setCollapsed((c) => ({ ...c, [parent.id]: !c[parent.id] }))}
              onOpen={onOpen}
              isSelected={selectedIds?.has(parent.id)}
              onToggleSelect={() => onToggleSelect?.(parent.id)}
              t={t}
            />

            {/* Collapsed hint */}
            {hasChildren && isCollapsed && (
              <div className="px-10 py-1 bg-muted/20 border-t border-border/30">
                <span className="text-[10px] font-mono text-muted-foreground/50">
                  {t('sprintBoard.hidden_subtasks', { count: children.length })}
                </span>
              </div>
            )}

            {/* Subtask rows — visually nested inside the group card */}
            {visibleChildren.map((child) => (
              <TaskRow
                key={child.id}
                task={child}
                index={indexMap[child.id]}
                membersMap={membersMap}
                isSubtask={true}
                hasChildren={false}
                onOpen={onOpen}
                parentPriority={parent.priority}
                isSelected={selectedIds?.has(child.id)}
                onToggleSelect={() => onToggleSelect?.(child.id)}
                t={t}
              />
            ))}
          </div>
        );
      })}

      {/* Orphaned subtasks: parent is in another sprint/backlog */}
      {orphanedGroups.map((group) => {
        const parentTask = allTasks?.find((t) => t.id === group.parentId);
        return (
          <div
            key={`orphaned-group-${group.parentId}`}
            className="mb-2.5 rounded-xl overflow-hidden border border-border/60 shadow-sm bg-card hover:shadow-md transition-shadow"
          >
            {parentTask && (
              <div className="bg-muted/30 border-b border-border/40 px-3 py-1 flex items-center">
                <span className="text-[10px] font-semibold text-muted-foreground truncate w-full">
                  {parentTask.title}
                </span>
              </div>
            )}
            {group.children.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                index={indexMap[task.id]}
                membersMap={membersMap}
                isSubtask={true}
                parentPriority={parentTask?.priority}
                hasChildren={false}
                onOpen={onOpen}
                isSelected={selectedIds?.has(task.id)}
                onToggleSelect={() => onToggleSelect?.(task.id)}
                t={t}
              />
            ))}
          </div>
        );
      })}
    </>
  );
}
