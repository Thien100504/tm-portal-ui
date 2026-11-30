import axios, { AxiosError } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./navigation', () => ({ goTo: vi.fn(), reloadPage: vi.fn() }));

import api, { clearTokens, getAccessToken, setTokens, tokenSubject } from './axios';
import i18n from './i18n';
import { goTo, reloadPage } from './navigation';
import { useAuthStore } from '@/store/authStore';

// A fake server for both the api instance and the plain axios used for /auth/refresh.
// `routes` maps "METHOD /path" to a handler (config) => [status, data].
let routes;
let calls;

function adapter(config) {
  const path = config.url.replace(/^\/api\/v1/, '');
  const key = `${config.method.toUpperCase()} ${path}`;
  calls.push({
    key,
    auth: config.headers?.Authorization,
    clientId: config.headers?.['X-Client-Id'],
    withCredentials: config.withCredentials,
    body: config.data ? JSON.parse(config.data) : undefined,
  });
  const handler = routes[key];
  const [status, data] = handler ? handler(config) : [404, { detail: 'not_found' }];
  const response = { status, data, headers: {}, config, statusText: String(status) };
  if (status >= 400) {
    return Promise.reject(
      new AxiosError(`HTTP ${status}`, 'ERR_BAD_RESPONSE', config, null, response)
    );
  }
  return Promise.resolve(response);
}

/** A JWT-looking token whose payload names `sub` (only read, never verified). */
function jwt(sub, n = 0) {
  return `h.${btoa(JSON.stringify({ sub, n }))}.s`;
}

/** /tasks answers 401 until the access token is `valid`, then 200. */
function protectedRoute(valid) {
  return (config) =>
    config.headers.Authorization === `Bearer ${valid}`
      ? [200, { ok: true }]
      : [401, { detail: 'auth.invalid_token' }];
}

const refreshCalls = () => calls.filter((c) => c.key === 'POST /auth/refresh');

beforeEach(() => {
  routes = {};
  calls = [];
  api.defaults.adapter = adapter;
  axios.defaults.adapter = adapter;
  useAuthStore.setState({ accessToken: null });
  vi.mocked(goTo).mockClear();
  vi.mocked(reloadPage).mockClear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('token storage', () => {
  it('keeps only the access token, and drops a refresh token left by an older version', () => {
    localStorage.setItem('refresh_token', 'old-refresh');
    setTokens('access-1');

    expect(getAccessToken()).toBe('access-1');
    expect(localStorage.getItem('refresh_token')).toBeNull();
    expect(useAuthStore.getState().accessToken).toBe('access-1');
  });

  it('clearTokens removes both keys', () => {
    localStorage.setItem('access_token', 'a');
    localStorage.setItem('refresh_token', 'r');
    clearTokens();
    expect(localStorage.length).toBe(0);
  });

  it('tokenSubject reads the user id of a token and never throws', () => {
    expect(tokenSubject(jwt('user-1'))).toBe('user-1');
    expect(tokenSubject('not-a-jwt')).toBeNull();
    expect(tokenSubject(null)).toBeNull();
  });
});

describe('requests', () => {
  it('send the access token and the tab id', async () => {
    setTokens('access-1');
    routes['GET /me'] = () => [200, {}];

    await api.get('/me');

    expect(calls[0].auth).toBe('Bearer access-1');
    expect(calls[0].clientId).toMatch(/^[0-9a-f]{32}$/);
  });

  it('attach the translated message of an API error', async () => {
    await i18n.changeLanguage('en');
    routes['GET /tasks/1'] = () => [404, { detail: 'auth.inactive_user' }];

    const error = await api.get('/tasks/1').catch((e) => e);

    expect(error.translatedMessage).toBe('Your account has been deactivated.');
  });
});

describe('refresh on 401', () => {
  it('refreshes with the cookie only (no token in the body) and retries the request', async () => {
    setTokens('expired');
    routes['GET /tasks'] = protectedRoute('fresh');
    routes['POST /auth/refresh'] = () => [200, { access_token: 'fresh' }];

    const res = await api.get('/tasks');

    expect(res.data).toEqual({ ok: true });
    const [refresh] = refreshCalls();
    expect(refresh.withCredentials).toBe(true);
    expect(refresh.body).toEqual({});
    expect(getAccessToken()).toBe('fresh');
    expect(useAuthStore.getState().accessToken).toBe('fresh');
  });

  it('sends a refresh token left in localStorage once, then relies on the cookie', async () => {
    setTokens('expired');
    localStorage.setItem('refresh_token', 'legacy-refresh');
    routes['GET /tasks'] = protectedRoute('fresh');
    routes['POST /auth/refresh'] = () => [200, { access_token: 'fresh' }];

    await api.get('/tasks');

    expect(refreshCalls()[0].body).toEqual({ refresh_token: 'legacy-refresh' });
    expect(localStorage.getItem('refresh_token')).toBeNull();
  });

  it('refreshes once for several requests that fail together', async () => {
    setTokens('expired');
    routes['GET /tasks'] = protectedRoute('fresh');
    routes['GET /projects'] = protectedRoute('fresh');
    let release;
    const gate = new Promise((resolve) => (release = resolve));
    routes['POST /auth/refresh'] = () => [200, { access_token: 'fresh' }];
    const slowAdapter = async (config) => {
      if (config.url.endsWith('/auth/refresh')) await gate;
      return adapter(config);
    };
    api.defaults.adapter = slowAdapter;
    axios.defaults.adapter = slowAdapter;

    const both = Promise.all([api.get('/tasks'), api.get('/projects')]);
    await vi.waitFor(() =>
      expect(calls.filter((c) => c.auth === 'Bearer expired')).toHaveLength(2)
    );
    release();
    const [a, b] = await both;

    expect(a.data.ok && b.data.ok).toBe(true);
    expect(refreshCalls()).toHaveLength(1);
  });

  it('signs out when the refresh is refused and no other tab has a new token', async () => {
    vi.useFakeTimers();
    setTokens('expired');
    routes['GET /tasks'] = protectedRoute('never');
    routes['POST /auth/refresh'] = () => [401, { detail: 'auth.invalid_token' }];

    const pending = api.get('/tasks').catch((e) => e);
    await vi.advanceTimersByTimeAsync(600);
    const error = await pending;

    expect(error.response.status).toBe(401);
    expect(getAccessToken()).toBeNull();
    expect(goTo).toHaveBeenCalledWith('/login');
  });

  it('says why when the account was disabled', async () => {
    vi.useFakeTimers();
    setTokens('expired');
    routes['GET /tasks'] = protectedRoute('never');
    routes['POST /auth/refresh'] = () => [401, { detail: 'auth.user_inactive' }];

    const pending = api.get('/tasks').catch((e) => e);
    await vi.advanceTimersByTimeAsync(600);
    await pending;

    expect(goTo).toHaveBeenCalledWith('/login?reason=disabled');
  });

  it('uses the token another tab saved when both refreshed at the same moment', async () => {
    vi.useFakeTimers();
    setTokens('expired');
    routes['GET /tasks'] = protectedRoute('from-other-tab');
    // the cookie was already rotated by the other tab: ours is refused...
    routes['POST /auth/refresh'] = () => [401, { detail: 'auth.invalid_token' }];

    const pending = api.get('/tasks');
    await vi.advanceTimersByTimeAsync(100);
    // ...and the other tab stores its new access token a moment later
    localStorage.setItem('access_token', 'from-other-tab');
    await vi.advanceTimersByTimeAsync(500);
    const res = await pending;

    expect(res.data).toEqual({ ok: true });
    expect(goTo).not.toHaveBeenCalled();
    expect(useAuthStore.getState().accessToken).toBe('from-other-tab');
  });

  it('does not refresh when signing in fails', async () => {
    routes['POST /auth/login'] = () => [401, { detail: 'auth.invalid_credentials' }];

    await api.post('/auth/login', {}).catch(() => {});

    expect(refreshCalls()).toHaveLength(0);
    expect(goTo).not.toHaveBeenCalled();
  });

  it('does not retry a request twice', async () => {
    setTokens('expired');
    routes['GET /tasks'] = () => [401, { detail: 'auth.invalid_token' }];
    routes['POST /auth/refresh'] = () => [200, { access_token: 'fresh' }];

    const error = await api.get('/tasks').catch((e) => e);

    expect(error.response.status).toBe(401);
    expect(refreshCalls()).toHaveLength(1);
    expect(calls.filter((c) => c.key === 'GET /tasks')).toHaveLength(2);
  });
});

describe('disabled account (403)', () => {
  it('signs out and says why', async () => {
    setTokens('a');
    routes['GET /tasks'] = () => [403, { detail: 'auth.inactive_user' }];

    await api.get('/tasks').catch(() => {});

    expect(getAccessToken()).toBeNull();
    expect(goTo).toHaveBeenCalledWith('/login?reason=disabled');
  });

  it('leaves other 403s (missing permission) to the page', async () => {
    setTokens('a');
    routes['GET /tasks'] = () => [403, { detail: 'project.missing_permission' }];

    await api.get('/tasks').catch(() => {});

    expect(getAccessToken()).toBe('a');
    expect(goTo).not.toHaveBeenCalled();
  });
});

describe('other tabs', () => {
  function otherTabWrites(value) {
    if (value === null) localStorage.removeItem('access_token');
    else localStorage.setItem('access_token', value);
    window.dispatchEvent(new StorageEvent('storage', { key: 'access_token' }));
  }

  it('take the new token of the same user without reloading', () => {
    setTokens(jwt('u1', 1));
    otherTabWrites(jwt('u1', 2));

    expect(useAuthStore.getState().accessToken).toBe(jwt('u1', 2));
    expect(reloadPage).not.toHaveBeenCalled();
  });

  it('reload when another tab signs out or signs in as someone else', () => {
    setTokens(jwt('u1'));
    otherTabWrites(jwt('u2'));
    expect(reloadPage).toHaveBeenCalledTimes(1);

    setTokens(jwt('u1'));
    otherTabWrites(null);
    expect(reloadPage).toHaveBeenCalledTimes(2);
  });

  it('ignore changes to other keys', () => {
    setTokens(jwt('u1'));
    window.dispatchEvent(new StorageEvent('storage', { key: 'tm-theme-v1' }));
    expect(reloadPage).not.toHaveBeenCalled();
  });
});
