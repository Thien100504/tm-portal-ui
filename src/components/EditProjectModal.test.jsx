import { beforeAll, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from '@/lib/i18n';
import EditProjectModal from './EditProjectModal';

vi.mock('@/components/TelegramConnect', () => ({ default: () => null }));

const workspace = { id: 'w1', type: 'team', settings: {} };
vi.mock('@/hooks/useProjectWorkspace', async (orig) => ({
  ...(await orig()),
  useProjectWorkspace: () => ({ workspace, isOn: () => false }),
}));

const show = (project) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <EditProjectModal project={project} onClose={() => {}} />
    </QueryClientProvider>
  );

describe('EditProjectModal', () => {
  beforeAll(() => i18n.changeLanguage('en'));

  it('offers Scrum again to a project moved to Kanban', () => {
    show({ id: 'p1', name: 'Shop', methodology: 'kanban', workspace_id: 'w1' });
    expect(screen.getByText('Scrum')).toBeTruthy();
  });

  it('shows the saved start and end dates', () => {
    show({
      id: 'p1',
      name: 'Shop',
      methodology: 'kanban',
      workspace_id: 'w1',
      start_date: '2026-12-01',
      end_date: '2027-01-31',
    });
    expect(screen.getByText('01/12/2026')).toBeTruthy();
    expect(screen.getByText('31/01/2027')).toBeTruthy();
  });
});
