// Board logic without React: filters, columns, and where a dragged card lands.

/** The tasks that match the board filters (search, type, priority, assignee, overdue, sprint). */
export function filterTasks(tasks, filters) {
  return tasks.filter((task) => {
    let matches = true;
    if (filters.search) {
      const query = filters.search.toLowerCase();
      matches = matches && task.title.toLowerCase().includes(query);
    }
    if (filters.types?.length > 0) {
      matches = matches && filters.types.includes(task.type || 'task');
    }
    if (filters.priorities?.length > 0) {
      matches = matches && filters.priorities.includes(task.priority);
    }
    if (filters.assignees?.length > 0) {
      if (filters.assignees.includes('unassigned')) {
        const assigneeMatch = !task.assignee_id || filters.assignees.includes(task.assignee_id);
        matches = matches && assigneeMatch;
      } else {
        matches = matches && filters.assignees.includes(task.assignee_id);
      }
    }
    if (filters.isOverdue) {
      const isOverdue =
        task.deadline && new Date(task.deadline) < new Date() && task.status !== 'done';
      matches = matches && isOverdue;
    }
    // Sprint filter
    if (filters.sprint === '__backlog__') {
      matches = matches && !task.sprint_id;
    } else if (filters.sprint) {
      matches = matches && task.sprint_id === filters.sprint;
    }
    return matches;
  });
}

/**
 * The cards of each column: every parent task followed by its subtasks of the
 * same column (oldest first), then the subtasks whose parent is elsewhere.
 */
export function groupByColumn(tasks, columns) {
  return columns.reduce((acc, col) => {
    const colTasks = tasks.filter((t) => t.status === col.id);

    const result = [];
    const parents = colTasks.filter((t) => !t.parent_task_id);
    const children = colTasks.filter((t) => t.parent_task_id);

    parents.forEach((p) => {
      result.push(p);

      // Find children belonging to this parent that are in the SAME column
      // And sort them by created_at ascending (oldest first)
      const parentChildren = children.filter((c) => c.parent_task_id === p.id);
      parentChildren.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

      result.push(...parentChildren);
    });

    const orphaned = children.filter((c) => !parents.find((p) => p.id === c.parent_task_id));
    result.push(...orphaned);

    acc[col.id] = result;
    return acc;
  }, {});
}

/**
 * The parent task right before the drop position, or null for the top of the
 * column. Subtasks are skipped: the API only orders parent tasks.
 */
export function insertAfterIdFor(destColTasks, source, destination) {
  // Clone array to find correct insertAfterId
  const tasksInDest = Array.from(destColTasks);
  if (source.droppableId === destination.droppableId) {
    tasksInDest.splice(source.index, 1); // Remove from old position
  }

  for (let i = destination.index - 1; i >= 0; i--) {
    if (!tasksInDest[i].parent_task_id) {
      return tasksInDest[i].id;
    }
  }
  return null;
}

/**
 * The task list after moving one task, shown before the API answers so the card
 * does not snap back: new status, the subtask cascade (in progress / review),
 * the parents' nested `subtasks` arrays, and the new position. Returns null
 * when the task is not in the list. The input list is not changed.
 */
export function moveTask(tasks, draggableId, newStatus, insertAfterId) {
  // Clone to avoid mutating the cache before setQueryData
  const optimisticTasks = tasks.map((t) => ({ ...t }));
  const taskIdx = optimisticTasks.findIndex((t) => t.id === draggableId);
  if (taskIdx === -1) return null;

  const [draggedTask] = optimisticTasks.splice(taskIdx, 1);
  draggedTask.status = newStatus;

  // Case 1: subtask dragged → update the parent task's nested subtasks array
  // (shallow copy {…t} doesn't clone nested arrays, so progress bar reads stale data)
  if (draggedTask.parent_task_id) {
    const parentTask = optimisticTasks.find((t) => t.id === draggedTask.parent_task_id);
    if (parentTask && Array.isArray(parentTask.subtasks)) {
      parentTask.subtasks = parentTask.subtasks.map((sub) =>
        sub.id === draggedTask.id ? { ...sub, status: newStatus } : sub
      );
    }
  }

  // Optimistic cascade for subtasks (flat list)
  if (newStatus === 'in_progress' || newStatus === 'review') {
    optimisticTasks.forEach((t) => {
      if (t.parent_task_id === draggedTask.id) {
        if (newStatus === 'in_progress' && t.status === 'todo') {
          t.status = 'in_progress';
        } else if (newStatus === 'review' && ['todo', 'in_progress'].includes(t.status)) {
          t.status = 'review';
        }
      }
    });

    // Case 2: parent dragged with cascade → also update draggedTask's own nested subtasks array
    if (Array.isArray(draggedTask.subtasks)) {
      draggedTask.subtasks = draggedTask.subtasks.map((sub) => {
        if (newStatus === 'in_progress' && sub.status === 'todo') {
          return { ...sub, status: 'in_progress' };
        } else if (newStatus === 'review' && ['todo', 'in_progress'].includes(sub.status)) {
          return { ...sub, status: 'review' };
        }
        return sub;
      });
    }
  }

  let insertIdx = 0;
  if (insertAfterId) {
    insertIdx = optimisticTasks.findIndex((t) => t.id === insertAfterId) + 1;
  } else {
    // Find first parent task in the new column
    const firstInCol = optimisticTasks.findIndex(
      (t) => t.status === newStatus && !t.parent_task_id
    );
    insertIdx = firstInCol !== -1 ? firstInCol : 0;
  }
  optimisticTasks.splice(insertIdx, 0, draggedTask);
  return optimisticTasks;
}
