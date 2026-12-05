import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { useMarkNotificationsRead } from './useMarkNotificationsRead';
import notificationService from '@/services/notificationService';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k) => k }) }));
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));
vi.mock('@/services/notificationService', () => ({
  default: { markRead: vi.fn(), markAllRead: vi.fn() },
}));

const PAGE = ['notifications', 'list', 'page', 'all', 20, null];
const BELL = ['notifications', 'list', 8];

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const rows = [
    { id: 'a', is_read: false },
    { id: 'b', is_read: false },
  ];
  qc.setQueryData(PAGE, { items: rows, next_cursor: null, total: 2, counts: {} });
  qc.setQueryData(BELL, { items: rows });
  qc.setQueryData(['notifications-count'], 2);
  const wrapper = ({ children }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  const onCount = vi.fn();
  const { result } = renderHook(() => useMarkNotificationsRead(onCount), { wrapper });
  return { qc, result, onCount };
}

const readOf = (qc, key) =>
  Object.fromEntries(qc.getQueryData(key).items.map((n) => [n.id, n.is_read]));

describe('useMarkNotificationsRead', () => {
  it('shows a notification read on the page and in the bell before the server answers', async () => {
    let answer;
    notificationService.markRead.mockReturnValue(new Promise((r) => (answer = r)));
    const { qc, result, onCount } = setup();

    let done;
    act(() => {
      done = result.current.markRead('a');
    });
    await vi.waitFor(() => expect(notificationService.markRead).toHaveBeenCalledWith('a'));

    // the server has not answered yet
    expect(readOf(qc, PAGE)).toEqual({ a: true, b: false });
    expect(readOf(qc, BELL)).toEqual({ a: true, b: false });
    expect(qc.getQueryData(['notifications-count'])).toBe(1);
    expect(onCount).toHaveBeenCalledWith(1);

    await act(async () => {
      answer();
      await done;
    });
  });

  it('marks all read at once and still refetches when the write fails', async () => {
    notificationService.markAllRead.mockRejectedValue(new Error('down'));
    const { qc, result } = setup();
    const refetch = vi.spyOn(qc, 'invalidateQueries');

    await act(() => result.current.markAllRead());

    expect(readOf(qc, PAGE)).toEqual({ a: true, b: true });
    expect(qc.getQueryData(['notifications-count'])).toBe(0);
    expect(refetch).toHaveBeenCalledWith({ queryKey: ['notifications'] });
  });
});
