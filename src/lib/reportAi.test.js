import { describe, expect, it } from 'vitest';
import { aiNotice, change } from './reportAi';

describe('change', () => {
  it('is signed and needs both periods', () => {
    expect(change(80, 60)).toBe(20);
    expect(change(33.3, 83.3)).toBe(-50);
    expect(change(5, null)).toBeNull();
    expect(change(undefined, 5)).toBeNull();
  });
});

describe('aiNotice', () => {
  it('says why only the rule signals are shown', () => {
    expect(aiNotice({ ai_powered: true })).toBeNull();
    expect(aiNotice({ ai_powered: false, has_data: false, ai_enabled: true })).toBe(
      'reports.ai.no_data'
    );
    expect(aiNotice({ ai_powered: false, ai_enabled: false })).toBe('reports.ai.off_workspace');
    expect(aiNotice({ ai_powered: false, ai_enabled: true, ai_limited: true })).toBe(
      'reports.ai.limited'
    );
    expect(aiNotice({ ai_powered: false, ai_enabled: true, ai_configured: false })).toBe(
      'reports.ai.off_server'
    );
    expect(aiNotice({ ai_powered: false, ai_enabled: true, ai_configured: true })).toBe(
      'reports.ai.no_reply'
    );
  });
});
