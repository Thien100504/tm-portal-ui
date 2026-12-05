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

  it('notifications: paged by cursor; the filter becomes unread_only or entity_type', async () => {
    await notificationService.list({ filter: 'unread', limit: 20, cursor: 'c2' });
    expect(api.get).toHaveBeenLastCalledWith('/notifications', {
      params: { limit: 20, cursor: 'c2', unread_only: true },
    });
    await notificationService.list({ filter: 'task' });
    expect(api.get).toHaveBeenLastCalledWith('/notifications', {
      params: { limit: 20, entity_type: 'task' },
    });
    await notificationService.list();
    expect(api.get).toHaveBeenLastCalledWith('/notifications', { params: { limit: 20 } });
  });

  it('projects: workspace, tab, search and page on the collection itself', async () => {
    await projectService.getProjects({
      workspaceId: 'w1',
      status: 'archived',
      q: '  shop ',
      limit: 12,
      offset: 12,
    });
    expect(api.get).toHaveBeenLastCalledWith('/projects', {
      params: { workspace_id: 'w1', status: 'archived', q: 'shop', limit: 12, offset: 12 },
    });
  });

  it('members: the search is sent only when typed', async () => {
    await workspaceService.getMembers('w1', { q: '', limit: 20, offset: 0 });
    expect(api.get).toHaveBeenLastCalledWith('/workspaces/w1/members', {
      params: { limit: 20, offset: 0 },
    });
    await projectService.getMembers('p1', { q: 'lan', offset: 20 });
    expect(api.get).toHaveBeenLastCalledWith('/projects/p1/members', {
      params: { q: 'lan', limit: 20, offset: 20 },
    });
  });

  it('listAll fetches pages of 100 until the total is reached', async () => {
    const rows = (from, n) => Array.from({ length: n }, (_, i) => ({ user_id: from + i }));
    api.get
      .mockResolvedValueOnce({ data: { items: rows(0, 100), total: 230 } })
      .mockResolvedValueOnce({ data: { items: rows(100, 100), total: 230 } })
      .mockResolvedValueOnce({ data: { items: rows(200, 30), total: 230 } });
    const all = await projectService.listAllMembers('p1');
    expect(all).toHaveLength(230);
    expect(api.get.mock.calls.map((c) => c[1].params.offset)).toEqual([0, 100, 200]);
    expect(api.get.mock.calls.every((c) => c[1].params.limit === 100)).toBe(true);
  });
});
