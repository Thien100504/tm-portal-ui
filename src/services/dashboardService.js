import api from '@/lib/axios';

const dashboardService = {
  async getPersonalStats(workspaceId = null) {
    const params = workspaceId ? { workspace_id: workspaceId } : {};
    const res = await api.get('/dashboard/stats', { params });
    return res.data;
  },

  // On-time report per member: { date_from, date_to, scope: 'team'|'me', members }
  async getOnTime({ workspaceId = null, projectId = null, dateFrom, dateTo } = {}) {
    const params = { date_from: dateFrom, date_to: dateTo };
    if (workspaceId) params.workspace_id = workspaceId;
    if (projectId) params.project_id = projectId;
    const res = await api.get('/dashboard/on-time', { params });
    return res.data;
  },

  // AI analysis of the report period against the one before it (kept 15 min by the API;
  // refresh analyses again)
  async getReportInsights({ workspaceId = null, dateFrom, dateTo, lang, refresh = false } = {}) {
    const params = { date_from: dateFrom, date_to: dateTo, lang };
    if (workspaceId) params.workspace_id = workspaceId;
    if (refresh) params.refresh = true;
    const res = await api.get('/dashboard/report-insights', { params });
    return res.data;
  },

  async getAdminStats() {
    const res = await api.get('/dashboard/admin-stats');
    return res.data;
  },
};

export default dashboardService;
