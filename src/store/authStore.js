import { create } from 'zustand';
import { useWorkspaceStore } from '@/store/workspaceStore';
import { tokenSubject } from '@/lib/jwt';

/**
 * The access token lives only in memory (this store): a script injected into
 * the page could read it from localStorage. localStorage keeps only SESSION_KEY,
 * the signed-in user's id, which is no credential: it tells a reloaded page to
 * get an access token with the HttpOnly refresh cookie, and tells other tabs
 * when this one signs out or signs in as someone else.
 */
export const SESSION_KEY = 'tm-session';
const LEGACY_KEYS = ['access_token', 'refresh_token'];

/** The session of an earlier version (token in localStorage) becomes a marker. */
function initialSession() {
  const legacy = localStorage.getItem('access_token');
  if (legacy && !localStorage.getItem(SESSION_KEY)) {
    const sub = tokenSubject(legacy);
    if (sub) localStorage.setItem(SESSION_KEY, sub);
  }
  localStorage.removeItem('access_token');
  return localStorage.getItem(SESSION_KEY);
}

export function sessionUser() {
  return localStorage.getItem(SESSION_KEY);
}

export const useAuthStore = create((set) => ({
  user: null,
  isAuthenticated: !!initialSession(),
  accessToken: null,
  isInitialized: false,

  setAuth: (user, token) => {
    if (user?.id) localStorage.setItem(SESSION_KEY, String(user.id));
    set({
      user,
      accessToken: token,
      isAuthenticated: true,
      isInitialized: true,
    });
  },

  clearAuth: () => {
    localStorage.removeItem(SESSION_KEY);
    LEGACY_KEYS.forEach((key) => localStorage.removeItem(key));
    // The active workspace belongs to the user who is logging out
    useWorkspaceStore.getState().setActiveWorkspaceId('');
    set({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      isInitialized: true,
    });
  },

  setUser: (user) => {
    set({ user, isInitialized: true });
  },

  setInitialized: () => {
    set({ isInitialized: true });
  },
}));
