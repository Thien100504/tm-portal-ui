import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/lib/i18n';
import adminService from '@/services/adminService';
import AdminOverview from './AdminOverview';
import AdminProjects from './AdminProjects';
import AdminAuditLog from './AdminAuditLog';
import { AUDIT_ACTIONS, describeDetails } from '@/lib/adminAudit';

vi.mock('@/services/adminService', () => ({
  default: {
    getOverview: vi.fn(),
    listProjects: vi.fn(),
    archiveProject: vi.fn(),
    unarchiveProject: vi.fn(),
    listAuditLogs: vi.fn(),
  },
}));

const show = (ui) =>
  render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

const project = (over) => ({
  id: 'p1',
  name: 'Shop',
  status: 'active',
  methodology: 'kanban',
  workspace_id: 'w1',
  workspace_name: 'Team',
  workspace_archived: false,
  owner_name: 'Owner',
  owner_email: 'o@example.com',
  tasks_done: 1,
  tasks_count: 4,
  created_at: '2026-11-01T00:00:00Z',
  ...over,
});

describe('admin tabs', () => {
  beforeAll(() => i18n.changeLanguage('en'));
  beforeEach(() => vi.clearAllMocks());

  it('overview shows the system figures', async () => {
    adminService.getOverview.mockResolvedValue({
      users: { total: 10, active: 9, blocked: 1, admins: 2, new_7d: 3, active_7d: 4 },
      workspaces: { total: 5, team: 2, personal: 3, archived: 1 },
      projects: { total: 6, archived: 2 },
      tasks: { total: 20, done: 5, overdue: 2, created_7d: 7 },
      recent_users: [
        { id: 'u1', full_name: 'Lan', email: 'lan@example.com', created_at: '2026-12-01' },
      ],
    });
    show(<AdminOverview />);
    expect(await screen.findByText('5 done (25%)')).toBeTruthy();
    expect(screen.getByText('4 active')).toBeTruthy(); // 6 projects - 2 archived
    expect(screen.getByText('4 / 10 (40%)')).toBeTruthy(); // active in 7 days
    expect(screen.getByText('lan@example.com')).toBeTruthy();
  });

  it('projects: archives one, and a project of an archived workspace cannot be restored alone', async () => {
    adminService.listProjects.mockResolvedValue({
      total: 2,
      items: [
        project(),
        project({ id: 'p2', name: 'Blog', status: 'archived', workspace_archived: true }),
      ],
    });
    adminService.archiveProject.mockResolvedValue({});
    show(<AdminProjects />);
    await screen.findByText('Shop');
    const restore = screen.getByText('Restore').closest('button');
    expect(restore.disabled).toBe(true);

    fireEvent.click(screen.getByText('Archive').closest('button'));
    const buttons = await screen.findAllByRole('button', { name: 'Archive' });
    fireEvent.click(buttons[buttons.length - 1]);
    await waitFor(() => expect(adminService.archiveProject).toHaveBeenCalledWith('p1'));

    // the search goes to the API (debounced), from the first page
    fireEvent.change(screen.getByLabelText('Search project, workspace, owner...'), {
      target: { value: 'blog' },
    });
    await waitFor(() =>
      expect(adminService.listProjects).toHaveBeenLastCalledWith({
        q: 'blog',
        status: 'all',
        limit: 20,
        offset: 0,
      })
    );
  });

  it('audit log lists entries in words', async () => {
    adminService.listAuditLogs.mockResolvedValue({
      total: 1,
      items: [
        {
          id: 'a1',
          actor_email: 'admin@example.com',
          action: 'user.role',
          target_type: 'user',
          target_label: 'lan@example.com',
          details: { before: 'user', after: 'admin' },
          created_at: '2026-12-05T09:30:00Z',
        },
      ],
    });
    show(<AdminAuditLog />);
    expect(await screen.findByText('Change system role')).toBeTruthy();
    expect(screen.getByText('user → admin')).toBeTruthy();
    expect(adminService.listAuditLogs).toHaveBeenCalledWith({ action: '', limit: 25, offset: 0 });
  });

  it('every audit action has a label in both languages', async () => {
    for (const lng of ['en', 'vi']) {
      await i18n.changeLanguage(lng);
      for (const a of AUDIT_ACTIONS) {
        expect(i18n.exists(`admin.audit_action.${a}`)).toBe(true);
      }
    }
    await i18n.changeLanguage('en');
    const t = i18n.t.bind(i18n);
    expect(describeDetails(t, { action: 'user.status', details: { after: 'blocked' } })).toBe(
      'Blocked'
    );
    expect(describeDetails(t, { action: 'user.profile', details: { full_name: 'Lan B' } })).toBe(
      'Full Name: Lan B'
    );
  });
});
