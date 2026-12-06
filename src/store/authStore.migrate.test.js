import { describe, expect, it, vi } from 'vitest';

describe('a session of the version that kept the token in localStorage', () => {
  it('becomes a session marker; the token itself is dropped', async () => {
    localStorage.setItem('access_token', `h.${btoa(JSON.stringify({ sub: 'u9' }))}.s`);
    vi.resetModules();
    const { useAuthStore } = await import('./authStore');

    expect(localStorage.getItem('access_token')).toBeNull();
    expect(localStorage.getItem('tm-session')).toBe('u9');
    expect(useAuthStore.getState()).toMatchObject({ isAuthenticated: true, accessToken: null });
  });
});
