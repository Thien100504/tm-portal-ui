import api from '@/lib/axios';

const telegramService = {
  /** { configured, username } of the server's bot */
  async getBot() {
    const res = await api.get('/telegram/bot');
    return res.data;
  },

  /** A one-time code to send in the group: kind 'group' or 'topic' */
  async createLink(kind, projectId) {
    const res = await api.post('/telegram/links', { kind, project_id: projectId || null });
    return res.data;
  },

  /** { status: 'pending' | 'linked', chat_id, chat_title, topic } */
  async getLink(code) {
    const res = await api.get(`/telegram/links/${encodeURIComponent(code)}`);
    return res.data;
  },
};

export default telegramService;
