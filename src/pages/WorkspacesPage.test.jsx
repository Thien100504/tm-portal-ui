import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/lib/i18n';
import workspaceService from '@/services/workspaceService';
import WorkspacesPage from './WorkspacesPage';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'me' } }) }));
vi.mock('@/services/workspaceService', () => ({
  default: {
    getMyWorkspaces: vi.fn(),
    listAllMembers: vi.fn(),
    archiveWorkspace: vi.fn(),
    unarchiveWorkspace: vi.fn(),
    leaveWorkspace: vi.fn(),
    transferWorkspace: vi.fn(),
    updateWorkspace: vi.fn(),
    deleteWorkspace: vi.fn(),
  },
}));

const base = {
  type: 'team',
  owner_name: 'Owner',
  owner_email: 'o@example.com',
  members_count: 3,
  projects_count: 2,
  archived_at: null,
  created_at: '2026-11-01T00:00:00Z',
};
const WORKSPACES = [
  { ...base, id: 'w1', name: 'Mine', owner_id: 'me', my_role: 'owner' },
  { ...base, id: 'w2', name: 'Theirs', owner_id: 'x', my_role: 'Workspace Member' },
  {
    ...base,
    id: 'w3',
    name: 'Old',
    owner_id: 'me',
    my_role: 'owner',
    projects_count: 0,
    archived_at: '2026-12-01T00:00:00Z',
  },
];

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <WorkspacesPage />
      </MemoryRouter>
    </QueryClientProvider>
  );

const card = (name) => screen.getByRole('heading', { name }).closest('.p-5');

describe('WorkspacesPage', () => {
  beforeAll(() => i18n.changeLanguage('en'));
  beforeEach(() => {
    vi.clearAllMocks();
    workspaceService.getMyWorkspaces.mockResolvedValue(WORKSPACES);
  });

  it('lists active workspaces with owner actions for the owner and Leave for a member', async () => {
    show();
    await screen.findByText('Mine');
    expect(screen.queryByText('Old')).toBeNull(); // archived: other tab

    const mine = within(card('Mine'));
    expect(mine.getByRole('button', { name: 'Archive' })).toBeTruthy();
    expect(mine.getByRole('button', { name: 'Hand over' })).toBeTruthy();
    expect(mine.queryByRole('button', { name: 'Leave workspace' })).toBeNull();
    // it still has projects: cannot be deleted yet
    expect(mine.getByRole('button', { name: 'Delete' }).disabled).toBe(true);

    const theirs = within(card('Theirs'));
    expect(theirs.getByRole('button', { name: 'Leave workspace' })).toBeTruthy();
    expect(theirs.queryByRole('button', { name: 'Archive' })).toBeNull();
    expect(theirs.queryByRole('button', { name: 'Delete' })).toBeNull();
  });

  it('keeps the only active personal workspace: no archive, no delete', async () => {
    workspaceService.getMyWorkspaces.mockResolvedValue([
      {
        ...base,
        id: 'p1',
        name: 'Solo',
        type: 'personal',
        owner_id: 'me',
        my_role: 'owner',
        projects_count: 0,
      },
    ]);
    show();
    await screen.findByText('Solo');
    const solo = within(card('Solo'));
    expect(solo.getByRole('button', { name: 'Archive' }).disabled).toBe(true);
    expect(solo.getByRole('button', { name: 'Delete' }).disabled).toBe(true);
  });

  it('restores an archived workspace from the Archived tab', async () => {
    workspaceService.unarchiveWorkspace.mockResolvedValue({});
    show();
    await screen.findByText('Mine');
    fireEvent.click(screen.getByRole('radio', { name: /Archived/ }));
    const old = within(card('Old'));
    expect(old.queryByRole('button', { name: 'Open' })).toBeNull();
    expect(old.getByRole('button', { name: 'Delete' }).disabled).toBe(false);

    fireEvent.click(old.getByRole('button', { name: 'Restore' }));
    await screen.findByText(/become active again/);
    const buttons = screen.getAllByRole('button', { name: 'Restore' });
    fireEvent.click(buttons[buttons.length - 1]); // the dialog's
    await waitFor(() => expect(workspaceService.unarchiveWorkspace).toHaveBeenCalledWith('w3'));
  });

  it('leaves a workspace after confirming', async () => {
    workspaceService.leaveWorkspace.mockResolvedValue();
    show();
    await screen.findByText('Theirs');
    fireEvent.click(within(card('Theirs')).getByRole('button', { name: 'Leave workspace' }));
    const dialog = await screen.findByText(/lose access to all its projects/);
    expect(dialog).toBeTruthy();
    const buttons = screen.getAllByRole('button', { name: 'Leave workspace' });
    fireEvent.click(buttons[buttons.length - 1]);
    await waitFor(() => expect(workspaceService.leaveWorkspace).toHaveBeenCalledWith('w2'));
  });

  it('hands a team workspace to a member, not to the owner', async () => {
    workspaceService.listAllMembers.mockResolvedValue([
      { user_id: 'me', user: { id: 'me', full_name: 'Me', email: 'me@example.com' } },
      { user_id: 'u2', user: { id: 'u2', full_name: 'Lan', email: 'lan@example.com' } },
    ]);
    workspaceService.transferWorkspace.mockResolvedValue({});
    show();
    await screen.findByText('Mine');
    fireEvent.click(within(card('Mine')).getByRole('button', { name: 'Hand over' }));
    const lan = await screen.findByRole('radio', { name: /Lan/ });
    expect(screen.queryByRole('radio', { name: /Me/ })).toBeNull();
    fireEvent.click(lan);
    const buttons = screen.getAllByRole('button', { name: 'Hand over' });
    fireEvent.click(buttons[buttons.length - 1]);
    await waitFor(() =>
      expect(workspaceService.transferWorkspace).toHaveBeenCalledWith('w1', 'u2')
    );
  });
});
