import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/axios', () => ({ default: { get: vi.fn() } }));

import api from '@/lib/axios';
import notificationService from './notificationService';
import projectService from './projectService';
import workspaceService from './workspaceService';

describe('paged list calls', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.get.mockResolvedValue({ data: { items: [], total: 0 } });
  });

  it('notifications: the filter becomes unread_only or entity_type', async () => {
    await notificationService.getPage({ filter: 'unread', limit: 20, offset: 40 });
    expect(api.get).toHaveBeenLastCalledWith('/notifications/page', {
      params: { limit: 20, offset: 40, unread_only: true },
    });
    await notificationService.getPage({ filter: 'task' });
    expect(api.get).toHaveBeenLastCalledWith('/notifications/page', {
      params: { limit: 20, offset: 0, entity_type: 'task' },
    });
    await notificationService.getPage();
    expect(api.get).toHaveBeenLastCalledWith('/notifications/page', {
      params: { limit: 20, offset: 0 },
    });
  });

  it('projects: workspace, tab, search and page', async () => {
    await projectService.getProjectsPage({
      workspaceId: 'w1',
      status: 'archived',
      q: '  shop ',
      limit: 12,
      offset: 12,
    });
    expect(api.get).toHaveBeenLastCalledWith('/projects/page', {
      params: { workspace_id: 'w1', status: 'archived', q: 'shop', limit: 12, offset: 12 },
    });
  });

  it('members: the search is sent only when typed', async () => {
    await workspaceService.getMembersPage('w1', { q: '', limit: 20, offset: 0 });
    expect(api.get).toHaveBeenLastCalledWith('/workspaces/w1/members/page', {
      params: { limit: 20, offset: 0 },
    });
    await projectService.getMembersPage('p1', { q: 'lan', offset: 20 });
    expect(api.get).toHaveBeenLastCalledWith('/projects/p1/members/page', {
      params: { q: 'lan', limit: 20, offset: 20 },
    });
  });
});
