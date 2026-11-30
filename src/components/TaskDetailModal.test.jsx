import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MotionGlobalConfig } from 'framer-motion';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/lib/i18n';
import taskService from '@/services/taskService';
import TaskDetailModal from './TaskDetailModal';

vi.mock('@/services/taskService', () => ({
  default: {
    getTask: vi.fn(),
    getComments: vi.fn(),
    updateTask: vi.fn(),
    assignTask: vi.fn(),
    updateStatus: vi.fn(),
    addComment: vi.fn(),
    createTask: vi.fn(),
    deleteTask: vi.fn(),
    addDependency: vi.fn(),
    removeDependency: vi.fn(),
    requestAIBreakdown: vi.fn(),
    requestAIEstimate: vi.fn(),
  },
}));
vi.mock('@/services/projectService', () => ({
  default: { getMembers: vi.fn(async () => []) },
}));
vi.mock('@/services/aiService', () => ({
  default: { getLatestMetric: vi.fn(async () => null), submitFeedback: vi.fn(async () => {}) },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'me' } }) }));
vi.mock('@/contexts/useTheme', () => ({ useTheme: () => ({ themeStyle: 'solid' }) }));
vi.mock('@/hooks/useProjectWorkspace', () => ({
  useProjectWorkspace: () => ({ isOn: () => true }),
}));
vi.mock('@/hooks/useProjectPermissions', () => ({
  useProjectPermissions: () => ({ can: () => true }),
}));
vi.mock('@/hooks/useTaskHierarchy', () => ({
  useTaskHierarchy: () => ({
    epicsById: {},
    tasksById: {},
    epicOptions: [],
    storyOptionsFor: () => [],
  }),
}));
vi.mock('@/hooks/useProjectPhases', () => ({
  useProjectPhases: () => ({ isWaterfall: false, phases: [], phaseOptions: [] }),
}));

const TASK = {
  id: 't1',
  project_id: 'p1',
  title: 'Write the API',
  description: 'Endpoints and tests',
  status: 'in_progress',
  priority: 'high',
  type: 'task',
  sprint_id: 's1',
  epic_id: null,
  parent_task_id: null,
  subtasks: [
    { id: 'st1', title: 'Schema', status: 'done' },
    { id: 'st2', title: 'Router', status: 'todo' },
  ],
  dependencies: [],
};

function renderPanel(task = TASK) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <TaskDetailModal task={task} projectId="p1" onClose={vi.fn()} />
    </QueryClientProvider>
  );
  return client;
}

const startEditing = () =>
  fireEvent.click(screen.getByRole('button', { name: i18n.t('taskDetail.edit') }));
const save = () => fireEvent.click(screen.getByRole('button', { name: i18n.t('taskDetail.save') }));

beforeAll(async () => {
  MotionGlobalConfig.skipAnimations = true;
  await i18n.changeLanguage('en');
});

beforeEach(() => {
  Object.values(taskService).forEach((fn) => fn.mockReset());
  taskService.getTask.mockImplementation(async () => TASK);
  taskService.getComments.mockResolvedValue([]);
  taskService.updateTask.mockImplementation(async (_id, data) => ({ ...TASK, ...data }));
  taskService.updateStatus.mockResolvedValue({});
  taskService.createTask.mockResolvedValue({});
  taskService.addComment.mockResolvedValue({});
});

const tab = (name) => screen.getByRole('button', { name: new RegExp(name, 'i') });

describe('TaskDetailModal', () => {
  it('shows the task with its status, description and tabs', () => {
    renderPanel();
    const panel = screen.getByRole('dialog');
    expect(within(panel).getByText('Write the API')).toBeTruthy();
    expect(within(panel).getByText('Endpoints and tests')).toBeTruthy();
    expect(within(panel).getAllByText(i18n.t('taskDetail.status_in_progress')).length).toBe(2);
    expect(tab(`${i18n.t('taskDetail.subtasks')} \\(2\\)`)).toBeTruthy();
  });

  it('saves only the fields that were edited', async () => {
    renderPanel();
    startEditing();

    fireEvent.change(screen.getByDisplayValue('Write the API'), {
      target: { value: 'Write the REST API' },
    });
    fireEvent.change(screen.getByDisplayValue('Endpoints and tests'), {
      target: { value: 'Endpoints, tests and docs' },
    });
    save();

    await waitFor(() => expect(taskService.updateTask).toHaveBeenCalledTimes(1));
    expect(taskService.updateTask).toHaveBeenCalledWith('t1', {
      title: 'Write the REST API',
      description: 'Endpoints, tests and docs',
    });
    expect(taskService.updateStatus).not.toHaveBeenCalled();
    expect(taskService.assignTask).not.toHaveBeenCalled();
  });

  it('keeps what someone else changed while the form was open', async () => {
    const client = renderPanel();
    startEditing();

    // meanwhile the card is dragged to Review and its priority lowered elsewhere
    const changedElsewhere = { ...TASK, status: 'review', priority: 'low', assignee_id: 'u9' };
    taskService.getTask.mockImplementation(async () => changedElsewhere);
    act(() => client.setQueryData(['task', 't1'], changedElsewhere));

    fireEvent.change(screen.getByDisplayValue('Write the API'), {
      target: { value: 'Write the REST API' },
    });
    save();

    await waitFor(() => expect(taskService.updateTask).toHaveBeenCalledTimes(1));
    expect(taskService.updateTask).toHaveBeenCalledWith('t1', { title: 'Write the REST API' });
    expect(taskService.updateStatus).not.toHaveBeenCalled();
    expect(taskService.assignTask).not.toHaveBeenCalled();
  });

  it('sends nothing when nothing was edited', async () => {
    renderPanel();
    startEditing();
    save();

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(taskService.updateTask).not.toHaveBeenCalled();
    expect(taskService.updateStatus).not.toHaveBeenCalled();
  });

  it('lists subtasks with their progress, ticks one and adds one in the same sprint', async () => {
    renderPanel();
    fireEvent.click(tab(i18n.t('taskDetail.subtasks')));

    expect(await screen.findByText('Router')).toBeTruthy();
    expect(screen.getByText('1 / 2')).toBeTruthy();

    const row = screen.getByText('Router').parentElement;
    fireEvent.click(within(row).getByRole('button'));
    await waitFor(() => expect(taskService.updateStatus).toHaveBeenCalledWith('st2', 'done'));

    const input = screen.getByPlaceholderText(i18n.t('taskDetail.add_subtask'));
    fireEvent.change(input, { target: { value: 'Docs' } });
    fireEvent.submit(input.closest('form'));
    await waitFor(() =>
      expect(taskService.createTask).toHaveBeenCalledWith({
        title: 'Docs',
        project_id: 'p1',
        parent_task_id: 't1',
        sprint_id: 's1',
      })
    );
  });

  it('has no subtasks tab for a subtask', () => {
    taskService.getTask.mockImplementation(async () => ({ ...TASK, parent_task_id: 'x' }));
    renderPanel({ ...TASK, parent_task_id: 'x' });
    expect(screen.queryByRole('button', { name: /\(2\)/ })).toBeNull();
  });

  it('keeps a comment draft across tabs and sends it', async () => {
    renderPanel();
    fireEvent.click(tab(i18n.t('taskDetail.comments')));
    const input = await screen.findByPlaceholderText(i18n.t('taskDetail.add_comment'));
    fireEvent.change(input, { target: { value: 'Looks good' } });

    fireEvent.click(tab(i18n.t('taskDetail.title')));
    await screen.findByText('Endpoints and tests');
    fireEvent.click(tab(i18n.t('taskDetail.comments')));

    const again = await screen.findByPlaceholderText(i18n.t('taskDetail.add_comment'));
    expect(again.value).toBe('Looks good');
    fireEvent.submit(again.closest('form'));
    await waitFor(() => expect(taskService.addComment).toHaveBeenCalledWith('t1', 'Looks good'));
  });
});
