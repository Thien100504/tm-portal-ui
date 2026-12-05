import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import notificationService from '@/services/notificationService';

/**
 * Mark notifications read, shown at once in every cached list (bell and
 * Notifications page) and in the unread count; the server confirms after.
 *
 * @param {(unreadLeft: number) => void} [onCount] - told the new unread count
 *   (the bell uses it to tell its own change from a new notification)
 */
export function useMarkNotificationsRead(onCount) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  const showRead = async (match, unreadLeft) => {
    // a list or count fetch already on its way would land after this update
    // and bring back the unread state
    await Promise.all([
      queryClient.cancelQueries({ queryKey: ['notifications'] }),
      queryClient.cancelQueries({ queryKey: ['notifications-count'] }),
    ]);
    queryClient.setQueriesData({ queryKey: ['notifications'] }, (old) => {
      const mark = (list) => list.map((n) => (match(n) ? { ...n, is_read: true } : n));
      if (Array.isArray(old)) return mark(old);
      if (Array.isArray(old?.items)) return { ...old, items: mark(old.items) };
      return old;
    });
    const left =
      typeof unreadLeft === 'function'
        ? unreadLeft(queryClient.getQueryData(['notifications-count']))
        : unreadLeft;
    onCount?.(left);
    queryClient.setQueryData(['notifications-count'], left);
  };

  const write = async (request) => {
    try {
      await request();
    } catch (err) {
      toast.error(t('common.error'), {
        description: t(err?.response?.data?.detail || 'server.notification_unavailable'),
      });
    }
    // after the write: the refetch shows the saved state (and drops a
    // notification that no longer exists)
    queryClient.invalidateQueries({ queryKey: ['notifications-count'] });
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  const markRead = async (id) => {
    await showRead(
      (n) => n.id === id,
      (c = 0) => Math.max(0, c - 1)
    );
    await write(() => notificationService.markRead(id));
  };

  const markAllRead = async () => {
    await showRead(() => true, 0);
    await write(() => notificationService.markAllRead());
  };

  return { markRead, markAllRead };
}
