import api from '@/lib/axios';

const notificationService = {
  /**
   * A page of notifications, newest first: { items, next_cursor, total, counts }.
   * Paged by cursor: pass the next_cursor of a page to get the one after it.
   * filter: 'all' | 'unread' | an entity type ('task', 'sprint', 'project').
   */
  async list({ filter = 'all', limit = 20, cursor } = {}) {
    const params = { limit };
    if (cursor) params.cursor = cursor;
    if (filter === 'unread') params.unread_only = true;
    else if (filter !== 'all') params.entity_type = filter;
    const res = await api.get('/notifications', { params });
    return res.data;
  },

  async getUnreadCount() {
    const res = await api.get('/notifications/unread-count');
    return res.data.count;
  },

  async markRead(id) {
    const res = await api.patch(`/notifications/${id}/read`);
    return res.data;
  },

  async markAllRead() {
    const res = await api.patch('/notifications/read-all');
    return res.data;
  },
};

export default notificationService;
