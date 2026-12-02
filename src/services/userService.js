import axios from '../lib/axios';

const userService = {
  // workspaceId: only people of that workspace (the ones a project can add)
  searchUsers: async (query, workspaceId) => {
    const response = await axios.get('/users/search', {
      params: { q: query, workspace_id: workspaceId || undefined },
    });
    return response.data;
  },
  updateMe: async (data) => {
    const response = await axios.put('/users/me', data);
    return response.data;
  },
  // link the Google account whose ID token is given, so Google sign-in works
  linkGoogle: async (credential) => {
    const response = await axios.post('/users/me/google', { credential });
    return response.data;
  },
  unlinkGoogle: async () => {
    const response = await axios.delete('/users/me/google');
    return response.data;
  },
};

export default userService;
