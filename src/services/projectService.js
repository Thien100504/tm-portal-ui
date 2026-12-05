import api from '@/lib/axios';
import { fetchAll } from '@/lib/pagination';

// Empty inputs (e.g. a cleared DatePicker) must be null: the API rejects "" for dates
const OPTIONAL_FIELDS = ['start_date', 'end_date', 'telegram_chat_id', 'description'];
function cleanProject(data) {
  const out = { ...data };
  OPTIONAL_FIELDS.forEach((key) => {
    if (out[key] === '') out[key] = null;
  });
  return out;
}

/** limit / offset, plus q when typed. */
function pageParams({ q, limit = 20, offset = 0 } = {}) {
  return { ...(q && q.trim() ? { q: q.trim() } : {}), limit, offset };
}

const projectService = {
  /**
   * A page of the projects the user can see, newest first:
   * { items, total, active_count, archived_count }.
   * status: 'all' | 'active' | 'archived'; q matches the name.
   */
  async getProjects({ workspaceId, status = 'all', q, limit = 20, offset = 0 } = {}) {
    const res = await api.get('/projects', {
      params: {
        ...(workspaceId ? { workspace_id: workspaceId } : {}),
        status,
        ...pageParams({ q, limit, offset }),
      },
    });
    return res.data;
  },

  /** Every project of a workspace (sidebar, pickers), a page after another. */
  async listAllProjects(workspaceId) {
    return fetchAll((page) => projectService.getProjects({ workspaceId, ...page }));
  },

  async getProject(projectId) {
    const res = await api.get(`/projects/${projectId}`);
    return res.data;
  },

  /** A page of the project members by name: { items, total }; q matches name or email. */
  async getMembers(projectId, { q, limit = 20, offset = 0 } = {}) {
    const res = await api.get(`/projects/${projectId}/members`, {
      params: pageParams({ q, limit, offset }),
    });
    return res.data;
  },

  /** Every member of a project (assignee pickers, avatars). */
  async listAllMembers(projectId) {
    return fetchAll((page) => projectService.getMembers(projectId, page));
  },

  async createProject(data) {
    const activeWorkspaceId = localStorage.getItem('active-workspace-id');
    const payload = {
      ...cleanProject(data),
      workspace_id: activeWorkspaceId || undefined,
    };
    const res = await api.post('/projects', payload);
    return res.data;
  },

  async updateProject(projectId, data) {
    const res = await api.put(`/projects/${projectId}`, cleanProject(data));
    return res.data;
  },

  // Move to the trash: restorable for 30 days, then deleted for good
  async deleteProject(projectId) {
    await api.delete(`/projects/${projectId}`);
  },

  // Archived = view only, left out of the dashboard and reminders
  async archiveProject(projectId) {
    const res = await api.post(`/projects/${projectId}/archive`);
    return res.data;
  },

  async unarchiveProject(projectId) {
    const res = await api.post(`/projects/${projectId}/unarchive`);
    return res.data;
  },

  async getTrash(workspaceId) {
    const res = await api.get('/projects/trash', {
      params: workspaceId ? { workspace_id: workspaceId } : {},
    });
    return res.data;
  },

  async restoreProject(projectId) {
    await api.post(`/projects/${projectId}/restore`);
  },

  // Cannot be undone: the project and everything in it
  async deleteProjectForever(projectId, confirmName) {
    await api.delete(`/projects/${projectId}/permanent`, { params: { confirm: confirmName } });
  },

  async addMember(projectId, userId, roleId, projectRole = 'member') {
    const res = await api.post(`/projects/${projectId}/members`, {
      user_id: userId,
      role_id: roleId || undefined,
      project_role: projectRole,
    });
    return res.data;
  },

  async updateMember(projectId, userId, data) {
    const res = await api.put(`/projects/${projectId}/members/${userId}`, data);
    return res.data;
  },

  async removeMember(projectId, userId) {
    await api.delete(`/projects/${projectId}/members/${userId}`);
  },
};

export default projectService;
