import { beforeEach, describe, expect, it } from 'vitest';
import { randomId } from '@/lib/clientId';
import { useAuthStore } from './authStore';
import usePomodoroStore from './usePomodoroStore';
import { useWorkspaceStore } from './workspaceStore';

describe('randomId', () => {
  it('makes 32 hex characters without crypto.randomUUID (plain HTTP)', () => {
    const ids = new Set(Array.from({ length: 50 }, randomId));
    expect(ids.size).toBe(50);
    ids.forEach((id) => expect(id).toMatch(/^[0-9a-f]{32}$/));
  });
});

describe('auth store', () => {
  it('setAuth keeps the access token in memory and marks the session', () => {
    useAuthStore.getState().setAuth({ id: 'u1' }, 'tok');
    expect(localStorage.getItem('access_token')).toBeNull();
    expect(localStorage.getItem('tm-session')).toBe('u1');
    expect(useAuthStore.getState()).toMatchObject({
      isAuthenticated: true,
      isInitialized: true,
      accessToken: 'tok',
    });
  });

  it('clearAuth forgets the tokens and the active workspace of the user', () => {
    useAuthStore.getState().setAuth({ id: 'u1' }, 'tok');
    localStorage.setItem('refresh_token', 'old');
    useWorkspaceStore.getState().setActiveWorkspaceId('ws-1');

    useAuthStore.getState().clearAuth();

    expect(localStorage.getItem('tm-session')).toBeNull();
    expect(localStorage.getItem('refresh_token')).toBeNull();
    expect(useWorkspaceStore.getState().activeWorkspaceId).toBe('');
    expect(localStorage.getItem('active-workspace-id')).toBeNull();
    expect(useAuthStore.getState()).toMatchObject({ user: null, isAuthenticated: false });
  });
});

describe('workspace store', () => {
  it('remembers the active workspace across reloads', () => {
    useWorkspaceStore.getState().setActiveWorkspaceId('ws-2');
    expect(localStorage.getItem('active-workspace-id')).toBe('ws-2');
  });
});

describe('pomodoro store', () => {
  beforeEach(() => {
    usePomodoroStore.setState({
      mode: 'focus',
      timeLeft: 25 * 60,
      duration: 25 * 60,
      isRunning: true,
      completedSessions: 0,
    });
  });

  it('counts down one second per tick', () => {
    usePomodoroStore.getState().tick();
    expect(usePomodoroStore.getState().timeLeft).toBe(25 * 60 - 1);
  });

  it('ends a focus session with a paused 5-minute break', () => {
    usePomodoroStore.setState({ timeLeft: 0 });
    usePomodoroStore.getState().tick();
    expect(usePomodoroStore.getState()).toMatchObject({
      mode: 'break',
      completedSessions: 1,
      timeLeft: 5 * 60,
      isRunning: false,
    });
  });

  it('goes back to a 25-minute focus after the break', () => {
    usePomodoroStore.setState({ mode: 'break', timeLeft: 0, completedSessions: 3 });
    usePomodoroStore.getState().tick();
    expect(usePomodoroStore.getState()).toMatchObject({
      mode: 'focus',
      timeLeft: 25 * 60,
      completedSessions: 3,
      isRunning: false,
    });
  });

  it('presets and reset stop the timer', () => {
    usePomodoroStore.getState().handlePresetTime(50);
    expect(usePomodoroStore.getState()).toMatchObject({
      duration: 3000,
      timeLeft: 3000,
      isRunning: false,
    });
    usePomodoroStore.setState({ timeLeft: 10, isRunning: true });
    usePomodoroStore.getState().handleReset();
    expect(usePomodoroStore.getState()).toMatchObject({ timeLeft: 3000, isRunning: false });
  });

  it('persists the session count and settings, not the running timer', () => {
    usePomodoroStore.setState({ completedSessions: 4, volume: 0.2, timeLeft: 7 });
    const saved = JSON.parse(localStorage.getItem('pomodoro-storage')).state;
    expect(saved).toMatchObject({ completedSessions: 4, volume: 0.2 });
    expect(saved).not.toHaveProperty('timeLeft');
    expect(saved).not.toHaveProperty('isRunning');
  });
});
