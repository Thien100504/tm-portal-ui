import api from '@/lib/axios';

// Phases of a Waterfall project (see the API's /projects/{id}/phases)
const phaseService = {
  async getPhases(projectId) {
    const res = await api.get(`/projects/${projectId}/phases`);
    return res.data;
  },

  async createPhase(projectId, data) {
    const res = await api.post(`/projects/${projectId}/phases`, data);
    return res.data;
  },

  /** The standard phases at once: { names, start_date, days_per_phase } */
  async createTemplate(projectId, data) {
    const res = await api.post(`/projects/${projectId}/phases/template`, data);
    return res.data;
  },

  async updatePhase(phaseId, data) {
    const res = await api.put(`/phases/${phaseId}`, data);
    return res.data;
  },

  async deletePhase(phaseId) {
    await api.delete(`/phases/${phaseId}`);
  },

  /** override: start before the earlier phases are done (project managers) */
  async startPhase(phaseId, override = false) {
    const res = await api.post(`/phases/${phaseId}/start`, { override });
    return res.data;
  },

  /** override: complete while some of its tasks are still open (project managers) */
  async completePhase(phaseId, override = false) {
    const res = await api.post(`/phases/${phaseId}/complete`, { override });
    return res.data;
  },

  async reopenPhase(phaseId) {
    const res = await api.post(`/phases/${phaseId}/reopen`);
    return res.data;
  },
};

export default phaseService;
