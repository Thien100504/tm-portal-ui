import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

import { useCommands } from './useCommands';

const state = vi.hoisted(() => ({ user: {}, workspace: null }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k) => k }) }));
// it sets up i18n itself
vi.mock('@/lib/switchLanguage', () => ({ switchLanguage: vi.fn() }));
vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: state.user, logout: vi.fn() }) }));
vi.mock('@/hooks/useActiveWorkspace', () => ({
  useActiveWorkspace: () => ({ activeWorkspace: state.workspace }),
}));
vi.mock('@/contexts/useTheme', () => ({
  useTheme: () => ({ toggleTheme: vi.fn(), motion: true }),
}));
vi.mock('@/store/assistantStore', () => ({
  useAssistantStore: (pick) => pick({ toggle: vi.fn() }),
}));

const ids = () => renderHook(() => useCommands()).result.current.map((c) => c.id);

describe('useCommands', () => {
  it('shows Admin to system admins only', () => {
    state.user = { system_role: 'user' };
    expect(ids()).not.toContain('admin');
    state.user = { system_role: 'admin' };
    expect(ids()).toContain('admin');
  });

  it('shows Reports when the workspace has them, workspace settings in a team workspace', () => {
    state.user = { system_role: 'user' };
    state.workspace = { type: 'personal', settings: {} };
    expect(ids()).not.toContain('reports');
    expect(ids()).not.toContain('workspace_settings');
    state.workspace = { type: 'team', settings: { enable_reports: true } };
    expect(ids()).toEqual(expect.arrayContaining(['reports', 'workspace_settings']));
  });

  it('gives every command a title, keywords and something to run', () => {
    state.user = { system_role: 'admin' };
    state.workspace = { type: 'team', settings: { enable_reports: true } };
    for (const c of renderHook(() => useCommands()).result.current) {
      expect(c.title).toBe(`search.cmd.${c.id}`);
      expect(c.keywords.length).toBeGreaterThan(0);
      expect(typeof c.run).toBe('function');
    }
  });
});
