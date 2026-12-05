import api from '@/lib/axios';
import { fetchAll } from '@/lib/pagination';

/** limit / offset, plus q when typed. */
function pageParams({ q, limit = 20, offset = 0 } = {}) {
  return { ...(q && q.trim() ? { q: q.trim() } : {}), limit, offset };
}

const workspaceService = {
  async getWorkspaces() {
    const res = await api.get('/workspaces');
    return res.data;
  },

  async createWorkspace(data) {
    const res = await api.post('/workspaces', data);
    return res.data;
  },

  async getWorkspace(id) {
    const res = await api.get(`/workspaces/${id}`);
    return res.data;
  },

  async updateWorkspace(id, data) {
    const res = await api.put(`/workspaces/${id}`, data);
    return res.data;
  },

  async deleteWorkspace(id) {
    await api.delete(`/workspaces/${id}`);
  },

  /** A page of the workspace members by name: { items, total }; q matches name or email. */
  async getMembers(workspaceId, { q, limit = 20, offset = 0 } = {}) {
    const res = await api.get(`/workspaces/${workspaceId}/members`, {
      params: pageParams({ q, limit, offset }),
    });
    return res.data;
  },

  /** Every member of a workspace (pickers, the hand-over list). */
  async listAllMembers(workspaceId) {
    return fetchAll((page) => workspaceService.getMembers(workspaceId, page));
  },

  async getInvitations(workspaceId) {
    const res = await api.get(`/workspaces/${workspaceId}/invitations`);
    return res.data;
  },

  async inviteMember(workspaceId, data) {
    const res = await api.post(`/workspaces/${workspaceId}/members/invite`, data);
    return res.data;
  },

  async updateMember(workspaceId, userId, data) {
    const res = await api.put(`/workspaces/${workspaceId}/members/${userId}`, data);
    return res.data;
  },

  async removeMember(workspaceId, userId) {
    await api.delete(`/workspaces/${workspaceId}/members/${userId}`);
  },

  async cancelInvitation(workspaceId, inviteId) {
    await api.delete(`/workspaces/${workspaceId}/invitations/${inviteId}`);
  },

  /** The user's workspaces with their role and counts, archived ones too. */
  async getMyWorkspaces() {
    const res = await api.get('/workspaces/manage');
    return res.data;
  },

  async archiveWorkspace(id) {
    const res = await api.post(`/workspaces/${id}/archive`);
    return res.data;
  },

  async unarchiveWorkspace(id) {
    const res = await api.post(`/workspaces/${id}/unarchive`);
    return res.data;
  },

  async transferWorkspace(id, userId) {
    const res = await api.post(`/workspaces/${id}/transfer`, { user_id: userId });
    return res.data;
  },

  async leaveWorkspace(id) {
    await api.post(`/workspaces/${id}/leave`);
  },
};

export default workspaceService;
