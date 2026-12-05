import axios from 'axios';
import i18n from './i18n';
import { SESSION_KEY, sessionUser, useAuthStore } from '@/store/authStore';
import { tokenSubject } from './jwt';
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

// The access token is kept in memory only (the auth store), the refresh token is
// an HttpOnly cookie the server sets: page scripts (and so an XSS) can read
// neither from storage. A reloaded page gets a new access token with the cookie.
// REFRESH_TOKEN_KEY is the old storage, read once to move a signed-in user onto
// the cookie, then removed.
const REFRESH_TOKEN_KEY = 'refresh_token';
const REFRESH_LOCK = 'tm-auth-refresh';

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

export { tokenSubject };

export function getAccessToken() {
  return useAuthStore.getState().accessToken;
}

/** The refresh token of the old storage, if any (sessions from before the cookie). */
function takeLegacyRefreshToken() {
  const token = localStorage.getItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  return token;
}

/**
 * Run fn while no other tab of this site refreshes. A refresh token works once
 * and the cookie is shared by every tab: two tabs refreshing at the same moment
 * would send the same token and one would be signed out. In turn, the second
 * tab sends the cookie the first one already renewed.
 */
function oneTabAtATime(fn) {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  return locks?.request ? locks.request(REFRESH_LOCK, fn) : fn();
}

let refreshing = null;

// The session this tab is in (the user id the marker named when it was read);
// none once it signs out, however that happens
let knownSession = typeof window !== 'undefined' ? sessionUser() : null;
useAuthStore.subscribe((state) => {
  if (!state.isAuthenticated) knownSession = null;
});

/** Ask the server for new tokens: the browser sends the refresh cookie itself.
 * Requests of this tab that need one at the same time share it. */
export function refreshTokens() {
  refreshing ??= oneTabAtATime(async () => {
    const legacy = takeLegacyRefreshToken();
    const { data } = await axios.post(
      `${API_BASE_URL}/auth/refresh`,
      legacy ? { refresh_token: legacy } : {},
      { withCredentials: true }
    );
    setTokens(data.access_token);
    return data;
  }).finally(() => {
    refreshing = null;
  });
  return refreshing;
}

/** The access token, fetched with the cookie when this page has none yet (a
 * reload): null when there is no session. */
export async function ensureAccessToken() {
  const token = getAccessToken();
  if (token || !sessionUser()) return token;
  try {
    return (await refreshTokens()).access_token;
  } catch (err) {
    // the server refused the cookie: the session is over (a network error is not)
    if (err?.response?.status === 401 || err?.response?.status === 403) clearTokens();
    return null;
  }
}

export function setTokens(accessToken) {
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  const sub = tokenSubject(accessToken);
  if (sub) localStorage.setItem(SESSION_KEY, sub);
  knownSession = sessionUser();
  // The store is where the token lives; its consumers (e.g. the WebSocket hook)
  // pick up the new one from there
  useAuthStore.setState({ accessToken, isAuthenticated: true });
}

export function clearTokens() {
  useAuthStore.getState().clearAuth();
  knownSession = null;
}

// When another tab signs out, or signs in as someone else, this tab still holds
// the previous account's data in memory (AI chats, tasks...): reload it, so it
// never shows one account's data with another account's session. Each tab keeps
// its own access token: another tab's refresh changes nothing here.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    // key null = the whole storage was cleared
    if (event.key !== SESSION_KEY && event.key !== null) return;
    if (sessionUser() !== knownSession) reloadPage();
  });
}

// Removed trailing slash interceptor because backend no longer uses trailing slashes

// ============================================================
// Request interceptor - attach JWT
// ============================================================

const isAuthCall = (url = '') => /\/auth\/(login|refresh|google|register)/.test(url);

api.interceptors.request.use(
  async (config) => {
    // a reloaded page has no access token yet: get one with the cookie first
    const token = isAuthCall(config.url) ? getAccessToken() : await ensureAccessToken();
    // the session is over: the 401 this request gets is final (no second refresh)
    if (!token && !isAuthCall(config.url)) config._retry = true;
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

      try {
        const data = await refreshTokens();
        processQueue(null, data.access_token);

        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${data.access_token}`;
        }
        return api(originalRequest);
      } catch (refreshError) {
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
