import api, { setTokens, clearTokens, getRefreshToken } from '@/lib/axios';

/**
 * Authentication API service
 */
const authService = {
  /**
   * Login with email and password
   */
  async login(data) {
    // Backend OAuth2 expects application/x-www-form-urlencoded with username and password
    const formData = new URLSearchParams();
    formData.append('username', data.email);
    formData.append('password', data.password);

    const response = await api.post('/auth/login', formData, {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    });
    const tokens = response.data;
    setTokens(tokens.access_token, tokens.refresh_token);
    return tokens;
  },

  /**
   * Sign in (mode 'signin') or sign up ('signup') with the ID token Google gave the page
   */
  async loginWithGoogle(credential, mode = 'signin') {
    const response = await api.post('/auth/google', { credential, mode });
    const tokens = response.data;
    setTokens(tokens.access_token, tokens.refresh_token);
    return tokens;
  },

  /**
   * Ask for a reset link by email. The answer is the same whether or not the
   * email has an account.
   */
  async forgotPassword(email, lang) {
    const response = await api.post('/auth/forgot-password', { email, lang });
    return response.data;
  },

  /**
   * Choose a new password with the token from the email
   */
  async resetPassword(token, password) {
    const response = await api.post('/auth/reset-password', { token, password });
    return response.data;
  },

  /**
   * Sign-in methods the server offers ({ google_client_id } or null)
   */
  async getProviders() {
    const response = await api.get('/auth/providers');
    return response.data;
  },

  /**
   * Register a new user account
   */
  async register(data) {
    const response = await api.post('/auth/register', data);
    return response.data;
  },

  /**
   * Logout - invalidate tokens on server and clear local storage
   */
  async logout() {
    try {
      // Send the refresh token too, so the server revokes it along with the access token
      await api.post('/auth/logout', { refresh_token: getRefreshToken() });
    } finally {
      clearTokens();
    }
  },

  /**
   * Refresh the access token using the stored refresh token
   */
  async refreshToken() {
    const refreshToken = localStorage.getItem('refresh_token');
    const response = await api.post('/auth/refresh', {
      refresh_token: refreshToken,
    });
    const tokens = response.data;
    setTokens(tokens.access_token, tokens.refresh_token);
    return tokens;
  },

  /**
   * Get the currently authenticated user's profile
   */
  async getMe() {
    const response = await api.get('/users/me');
    return response.data;
  },
};

export default authService;
