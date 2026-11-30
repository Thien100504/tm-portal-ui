import axios from 'axios';
import i18n from './i18n';
import { useAuthStore } from '@/store/authStore';
import { CLIENT_ID } from './clientId';
import { goTo, reloadPage } from './navigation';

const API_BASE_URL = '/api/v1';

// ── i18n error translation helper (used inside interceptor) ──────────────────
function translateDetail(detail) {
  if (!detail) return null;
  if (typeof detail === 'string') {
    const t = i18n.t(detail, { defaultValue: '' });
    return t || detail;
  }
  if (Array.isArray(detail)) {
    return detail
      .map((d) => {
        const raw = (d.msg ?? '').replace(/^Value error,\s*/i, '');
        return i18n.t(raw, { defaultValue: '' }) || raw || '';
      })
      .filter(Boolean)
      .join(' · ');
  }
  return null;
}

// Keys for localStorage. Only the access token (15 minutes) is stored here: the
// refresh token is an HttpOnly cookie the server sets, which page scripts (and so
// an XSS) cannot read. REFRESH_TOKEN_KEY is the old storage, read once to move a
// signed-in user onto the cookie, then removed.
const ACCESS_TOKEN_KEY = 'access_token';
const REFRESH_TOKEN_KEY = 'refresh_token';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

// ============================================================
// Token helpers
// ============================================================

export function getAccessToken() {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

/** The refresh token of the old storage, if any (sessions from before the cookie). */
function takeLegacyRefreshToken() {
  const token = localStorage.getItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  return token;
}

/** Ask the server for new tokens: the browser sends the refresh cookie itself. */
export async function refreshTokens() {
  const legacy = takeLegacyRefreshToken();
  const { data } = await axios.post(
    `${API_BASE_URL}/auth/refresh`,
    legacy ? { refresh_token: legacy } : {},
    { withCredentials: true }
  );
  setTokens(data.access_token);
  return data;
}

export function setTokens(accessToken) {
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  // Keep the store in sync so token consumers (e.g. the WebSocket hook) pick up the new token
  useAuthStore.setState({ accessToken });
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

/** The user id (`sub`) inside a JWT, or null. Only read, never trusted for access. */
export function tokenSubject(token) {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload)).sub ?? null;
  } catch {
    return null;
  }
}

// Tabs share localStorage. When another tab refreshes the token of the same
// user, this tab just takes the new token (the WebSocket hook reconnects on it).
// When another tab signs out, or signs in as someone else, this tab still holds
// the previous account's data in memory (AI chats, tasks...): reload it, so it
// never shows one account's data with another account's token.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    // key null = the whole storage was cleared
    if (event.key !== ACCESS_TOKEN_KEY && event.key !== null) return;
    const current = tokenSubject(useAuthStore.getState().accessToken);
    const next = tokenSubject(localStorage.getItem(ACCESS_TOKEN_KEY));
    if (current && next === current) {
      useAuthStore.setState({ accessToken: localStorage.getItem(ACCESS_TOKEN_KEY) });
    } else if (current !== next) {
      reloadPage();
    }
  });
}

// Removed trailing slash interceptor because backend no longer uses trailing slashes

// ============================================================
// Request interceptor - attach JWT
// ============================================================

api.interceptors.request.use(
  (config) => {
    const token = getAccessToken();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (config.headers) {
      config.headers['X-Client-Id'] = CLIENT_ID;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ============================================================
// Response interceptor - handle 401 & token refresh
// ============================================================

let isRefreshing = false;
let failedQueue = [];

function processQueue(error, token = null) {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else if (token) {
      prom.resolve(token);
    }
  });
  failedQueue = [];
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // ── Attach translated message to every error ──────────────────────────
    // Components can use:  err.translatedMessage  OR  getApiError(err) from apiError.js
    const detail = error?.response?.data?.detail;
    if (detail) {
      error.translatedMessage = translateDetail(detail) || undefined;
    }

    // An admin disabled this account while it was signed in: sign out and say why
    // on the login page, instead of every page failing with 403
    if (
      error.response?.status === 403 &&
      detail === 'auth.inactive_user' &&
      !originalRequest?.url?.includes('/auth/login')
    ) {
      clearTokens();
      goTo('/login?reason=disabled');
      return Promise.reject(error);
    }

    // Only attempt refresh on 401, and not on the refresh/login endpoint itself
    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/refresh') &&
      !originalRequest.url?.includes('/auth/login')
    ) {
      if (isRefreshing) {
        // Queue this request until refresh completes
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${token}`;
            }
            return api(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;
      const accessBefore = getAccessToken();

      try {
        const data = await refreshTokens();
        processQueue(null, data.access_token);

        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${data.access_token}`;
        }
        return api(originalRequest);
      } catch (refreshError) {
        // Refresh tokens are one-time and the cookie is shared by every tab: if
        // another tab rotated it at the same moment, it also saved a new access
        // token. Give it a moment before deciding to log out.
        let latestAccessToken = getAccessToken();
        if (latestAccessToken === accessBefore) {
          await new Promise((resolve) => setTimeout(resolve, 500));
          latestAccessToken = getAccessToken();
        }
        if (latestAccessToken && latestAccessToken !== accessBefore) {
          useAuthStore.setState({ accessToken: latestAccessToken });
          processQueue(null, latestAccessToken);
          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${latestAccessToken}`;
          }
          return api(originalRequest);
        }
        processQueue(refreshError, null);
        clearTokens();
        // the refresh is refused for a disabled account too: tell the user why
        const disabled = refreshError?.response?.data?.detail === 'auth.user_inactive';
        goTo(disabled ? '/login?reason=disabled' : '/login');
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default api;
