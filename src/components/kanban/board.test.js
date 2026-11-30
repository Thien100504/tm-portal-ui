import { describe, expect, it } from 'vitest';
import { filterTasks, groupByColumn, insertAfterIdFor, moveTask } from './board';

const COLUMNS = ['todo', 'in_progress', 'review', 'done'].map((id) => ({ id }));
const past = new Date(Date.now() - 86400000).toISOString();
const future = new Date(Date.now() + 86400000).toISOString();

const NO_FILTER = { search: '', types: [], priorities: [], assignees: [], isOverdue: false };
const ids = (tasks) => tasks.map((t) => t.id);

describe('filterTasks', () => {
  const tasks = [
    {
      id: 'a',
      title: 'Write API',
      type: 'story',
      priority: 'high',
      assignee_id: 'u1',
      sprint_id: 's1',
    },
    {
      id: 'b',
      title: 'Fix login bug',
      type: 'bug',
      priority: 'low',
      assignee_id: null,
      deadline: past,
      status: 'todo',
    },
    {
      id: 'c',
      title: 'Old task',
      priority: 'low',
      assignee_id: 'u2',
      deadline: past,
      status: 'done',
    },
    {
      id: 'd',
      title: 'Plan',
      priority: 'medium',
      assignee_id: 'u1',
      deadline: future,
      status: 'todo',
    },
  ];

  it('keeps everything without filters', () => {
    expect(ids(filterTasks(tasks, NO_FILTER))).toEqual(['a', 'b', 'c', 'd']);
  });

  it('searches titles without case', () => {
    expect(ids(filterTasks(tasks, { ...NO_FILTER, search: 'API' }))).toEqual(['a']);
  });

  it('treats a task without type as "task"', () => {
    expect(ids(filterTasks(tasks, { ...NO_FILTER, types: ['task'] }))).toEqual(['c', 'd']);
  });

  it('filters by priority and assignee, "unassigned" included', () => {
    expect(ids(filterTasks(tasks, { ...NO_FILTER, priorities: ['low'] }))).toEqual(['b', 'c']);
    expect(ids(filterTasks(tasks, { ...NO_FILTER, assignees: ['u1'] }))).toEqual(['a', 'd']);
    expect(ids(filterTasks(tasks, { ...NO_FILTER, assignees: ['unassigned', 'u2'] }))).toEqual([
      'b',
      'c',
    ]);
  });

  it('shows overdue tasks that are not done', () => {
    expect(ids(filterTasks(tasks, { ...NO_FILTER, isOverdue: true }))).toEqual(['b']);
  });

  it('filters by sprint or backlog', () => {
    expect(ids(filterTasks(tasks, { ...NO_FILTER, sprint: 's1' }))).toEqual(['a']);
    expect(ids(filterTasks(tasks, { ...NO_FILTER, sprint: '__backlog__' }))).toEqual([
      'b',
      'c',
      'd',
    ]);
  });
});

describe('groupByColumn', () => {
  it('puts subtasks under their parent (oldest first), and lone subtasks last', () => {
    const tasks = [
      { id: 'p1', status: 'todo' },
      { id: 'c2', status: 'todo', parent_task_id: 'p1', created_at: '2026-01-02' },
      { id: 'x', status: 'todo', parent_task_id: 'p-elsewhere', created_at: '2026-01-01' },
      { id: 'c1', status: 'todo', parent_task_id: 'p1', created_at: '2026-01-01' },
      { id: 'p2', status: 'todo' },
      { id: 'd', status: 'done' },
    ];
    const grouped = groupByColumn(tasks, COLUMNS);
    expect(ids(grouped.todo)).toEqual(['p1', 'c1', 'c2', 'p2', 'x']);
    expect(ids(grouped.done)).toEqual(['d']);
    expect(grouped.in_progress).toEqual([]);
  });
});

describe('insertAfterIdFor', () => {
  const column = [{ id: 'p1' }, { id: 'c1', parent_task_id: 'p1' }, { id: 'p2' }, { id: 'p3' }];

  it('is null at the top of a column', () => {
    const src = { droppableId: 'todo', index: 0 };
    expect(insertAfterIdFor(column, src, { droppableId: 'review', index: 0 })).toBeNull();
  });

  it('skips subtasks to find the parent before the drop', () => {
    const src = { droppableId: 'todo', index: 0 };
    expect(insertAfterIdFor(column, src, { droppableId: 'review', index: 2 })).toBe('p1');
  });

  it('ignores the dragged card itself when moving within a column', () => {
    // p1 moved from the top to after p2
    const src = { droppableId: 'todo', index: 0 };
    expect(insertAfterIdFor(column, src, { droppableId: 'todo', index: 2 })).toBe('p2');
  });
});

describe('moveTask', () => {
  const base = () => [
    {
      id: 'p1',
      status: 'todo',
      subtasks: [
        { id: 'c1', status: 'todo' },
        { id: 'c2', status: 'done' },
      ],
    },
    { id: 'c1', status: 'todo', parent_task_id: 'p1' },
    { id: 'c2', status: 'done', parent_task_id: 'p1' },
    { id: 'p2', status: 'in_progress' },
    { id: 'p3', status: 'in_progress' },
  ];

  it('starts the subtasks still to do when a parent goes in progress', () => {
    const out = moveTask(base(), 'p1', 'in_progress', null);
    const byId = Object.fromEntries(out.map((t) => [t.id, t]));
    expect(byId.p1.status).toBe('in_progress');
    expect(byId.c1.status).toBe('in_progress');
    expect(byId.c2.status).toBe('done');
    expect(byId.p1.subtasks).toEqual([
      { id: 'c1', status: 'in_progress' },
      { id: 'c2', status: 'done' },
    ]);
  });

  it('sends unfinished subtasks to review with their parent, but never cascades to done', () => {
    const toReview = Object.fromEntries(
      moveTask(base(), 'p1', 'review', null).map((t) => [t.id, t])
    );
    expect(toReview.c1.status).toBe('review');
    const toDone = Object.fromEntries(moveTask(base(), 'p1', 'done', null).map((t) => [t.id, t]));
    expect(toDone.c1.status).toBe('todo');
  });

  it("updates the parent's progress when a subtask moves", () => {
    const out = moveTask(base(), 'c1', 'done', null);
    expect(out.find((t) => t.id === 'p1').subtasks[0]).toEqual({ id: 'c1', status: 'done' });
  });

  it('places the task after the given parent, or first in its new column', () => {
    expect(ids(moveTask(base(), 'p1', 'in_progress', 'p2'))).toEqual([
      'c1',
      'c2',
      'p2',
      'p1',
      'p3',
    ]);
    expect(ids(moveTask(base(), 'p1', 'in_progress', null))).toEqual([
      'c1',
      'c2',
      'p1',
      'p2',
      'p3',
    ]);
  });

  it('leaves the cached list untouched and ignores unknown tasks', () => {
    const tasks = base();
    const snapshot = JSON.stringify(tasks);
    moveTask(tasks, 'p1', 'review', null);
    expect(JSON.stringify(tasks)).toBe(snapshot);
    expect(moveTask(tasks, 'nope', 'done', null)).toBeNull();
  });
});
