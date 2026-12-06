import { describe, expect, it } from 'vitest';
import { bgEffectOf } from './themeConstants';

describe('bgEffectOf', () => {
  it('keeps a saved choice', () => {
    expect(bgEffectOf({ bgEffect: 'glow' })).toBe('glow');
    expect(bgEffectOf({ bgEffect: 'none', bubbles: true })).toBe('none');
  });

  it('bubbles for a new user', () => {
    expect(bgEffectOf({})).toBe('bubbles');
    expect(bgEffectOf()).toBe('bubbles');
  });

  it('reads the two old switches: bubbles win, then the cursor glow', () => {
    expect(bgEffectOf({ mouseGlow: true, bubbles: true })).toBe('bubbles');
    expect(bgEffectOf({ mouseGlow: true, bubbles: false })).toBe('glow');
    expect(bgEffectOf({ mouseGlow: false, bubbles: false })).toBe('none');
  });

  it('an unknown value falls back like a missing one', () => {
    expect(bgEffectOf({ bgEffect: 'sparkles', bubbles: false })).toBe('glow');
  });
});
