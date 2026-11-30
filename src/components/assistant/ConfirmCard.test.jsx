import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/lib/i18n';
import chatService from '@/services/chatService';
import ConfirmCard from './ConfirmCard';

vi.mock('@/services/chatService', () => ({ default: { resolveAction: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { toast } from 'sonner';

function renderCard(action) {
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  render(
    <QueryClientProvider client={client}>
      <ConfirmCard action={{ token: 'tok', ...action }} sessionId="s1" />
    </QueryClientProvider>
  );
  return invalidate;
}

const button = (name) => screen.getByRole('button', { name });

beforeAll(() => i18n.changeLanguage('vi'));
beforeEach(() => {
  chatService.resolveAction.mockReset();
  toast.success.mockClear();
});

describe('ConfirmCard', () => {
  it('asks before deleting tasks, listing them, with a Delete button', async () => {
    chatService.resolveAction.mockResolvedValue({ status: 'done', kind: 'delete_tasks', count: 2 });
    renderCard({ kind: 'delete_tasks', titles: ['A', 'B'] });

    expect(screen.getByText('Xoá 2 task?')).toBeTruthy();
    expect(screen.getByText('A') && screen.getByText('B')).toBeTruthy();
    fireEvent.click(button('Xoá'));

    await waitFor(() => expect(screen.getByText('Đã xoá')).toBeTruthy());
    expect(chatService.resolveAction).toHaveBeenCalledWith('s1', 'tok', {
      confirm: true,
      lang: 'vi',
    });
  });

  it('asks before completing a sprint, then refreshes the sprints and tasks', async () => {
    chatService.resolveAction.mockResolvedValue({
      status: 'done',
      kind: 'complete_sprint',
      count: 1,
      name: 'Sprint 3',
    });
    const invalidate = renderCard({ kind: 'complete_sprint', titles: ['Sprint 3'] });

    expect(screen.getByText(/Kết thúc sprint "Sprint 3"\?/)).toBeTruthy();
    expect(screen.getByText(i18n.t('assistant.confirm.hint_complete'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Xoá' })).toBeNull();
    fireEvent.click(button('Hoàn tất'));

    await waitFor(() => expect(screen.getByText('Đã hoàn tất')).toBeTruthy());
    expect(toast.success).toHaveBeenCalledWith('Đã kết thúc sprint: Sprint 3');
    const keys = invalidate.mock.calls.map(([q]) => q.queryKey[0]);
    expect(keys).toEqual(expect.arrayContaining(['sprints', 'tasks']));
  });

  it('asks before completing a phase', async () => {
    chatService.resolveAction.mockResolvedValue({
      status: 'done',
      kind: 'complete_phase',
      count: 1,
      name: 'Thiết kế',
    });
    const invalidate = renderCard({ kind: 'complete_phase', titles: ['Thiết kế'] });
    expect(screen.getByText('Hoàn thành giai đoạn "Thiết kế"?')).toBeTruthy();
    fireEvent.click(button('Hoàn tất'));
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('Đã hoàn thành giai đoạn: Thiết kế')
    );
    expect(invalidate.mock.calls.map(([q]) => q.queryKey[0])).toContain('phases');
  });

  it('does nothing when cancelled', async () => {
    chatService.resolveAction.mockResolvedValue({ status: 'cancelled' });
    renderCard({ kind: 'complete_sprint', titles: ['Sprint 3'] });
    fireEvent.click(button('Huỷ'));
    await waitFor(() => expect(screen.getByText('Đã huỷ')).toBeTruthy());
    expect(toast.success).not.toHaveBeenCalled();
  });
});
