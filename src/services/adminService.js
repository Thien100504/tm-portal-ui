import api from '@/lib/axios';

const adminService = {
  async listUsers() {
    const res = await api.get('/admin/users');
    return res.data;
  },

  async updateUserRole(userId, role) {
    const res = await api.put(`/admin/users/${userId}/role`, { role });
    return res.data;
  },

  async updateUserStatus(userId, isActive) {
    const res = await api.put(`/admin/users/${userId}/status`, { is_active: isActive });
    return res.data;
  },

  async listWorkspaces() {
    const res = await api.get('/admin/workspaces');
    return res.data;
  },

  async updateUserProfile(userId, data) {
    const res = await api.put(`/admin/users/${userId}/profile`, data);
    return res.data;
  },

  async resetPassword(userId, newPassword) {
    const res = await api.put(`/admin/users/${userId}/reset-password`, {
      new_password: newPassword,
    });
    return res.data;
  },

  async getOverview() {
    const res = await api.get('/admin/overview');
    return res.data;
  },

  async getWorkspace(id) {
    const res = await api.get(`/admin/workspaces/${id}`);
    return res.data;
  },

  async archiveWorkspace(id) {
    const res = await api.post(`/admin/workspaces/${id}/archive`);
    return res.data;
  },

  async unarchiveWorkspace(id) {
    const res = await api.post(`/admin/workspaces/${id}/unarchive`);
    return res.data;
  },

  async transferWorkspace(id, userId) {
    const res = await api.post(`/admin/workspaces/${id}/transfer`, { user_id: userId });
    return res.data;
  },

  async deleteWorkspace(id) {
    await api.delete(`/admin/workspaces/${id}`);
  },

  async listProjects() {
    const res = await api.get('/admin/projects');
    return res.data;
  },

  async archiveProject(id) {
    const res = await api.post(`/admin/projects/${id}/archive`);
    return res.data;
  },

  async unarchiveProject(id) {
    const res = await api.post(`/admin/projects/${id}/unarchive`);
    return res.data;
  },

  async listAuditLogs({ action, limit = 50, offset = 0 } = {}) {
    const res = await api.get('/admin/audit-logs', {
      params: { limit, offset, ...(action ? { action } : {}) },
    });
    return res.data;
  },
};

export default adminService;
