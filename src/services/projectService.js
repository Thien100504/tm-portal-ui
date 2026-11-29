import api from '@/lib/axios';

// Empty inputs (e.g. a cleared DatePicker) must be null: the API rejects "" for dates
const OPTIONAL_FIELDS = ['start_date', 'end_date', 'telegram_chat_id', 'description'];
function cleanProject(data) {
  const out = { ...data };
  OPTIONAL_FIELDS.forEach((key) => {
    if (out[key] === '') out[key] = null;
  });
  return out;
}

const projectService = {
  async getProjects(workspaceId) {
    const res = await api.get('/projects', {
      params: workspaceId ? { workspace_id: workspaceId } : {},
    });
    return res.data;
  },

  async getProject(projectId) {
    const res = await api.get(`/projects/${projectId}`);
    return res.data;
  },

  async getMembers(projectId) {
    const res = await api.get(`/projects/${projectId}/members`);
    return res.data;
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
