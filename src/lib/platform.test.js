import { describe, expect, it } from 'vitest';
import { detectMac, isModShortcut, keyLabels } from './platform';

describe('detectMac', () => {
  it('prefers userAgentData and falls back to navigator.platform', () => {
    expect(detectMac({ userAgentData: { platform: 'macOS' }, platform: 'Win32' })).toBe(true);
    expect(detectMac({ userAgentData: { platform: 'Windows' } })).toBe(false);
    expect(detectMac({ platform: 'MacIntel' })).toBe(true); // Safari, iPadOS
    expect(detectMac({ platform: 'iPhone' })).toBe(true);
    expect(detectMac({ platform: 'Linux x86_64' })).toBe(false);
    expect(detectMac(undefined)).toBe(false);
  });
});

describe('isModShortcut', () => {
  const key = (k, mods = {}) => ({ key: k, ctrlKey: false, metaKey: false, ...mods });

  it('is ⌘+K on a Mac, leaving Ctrl+K to text editing', () => {
    expect(isModShortcut(key('k', { metaKey: true }), 'k', true)).toBe(true);
    expect(isModShortcut(key('k', { ctrlKey: true }), 'k', true)).toBe(false);
  });

  it('is Ctrl+K elsewhere, not the Windows key', () => {
    expect(isModShortcut(key('K', { ctrlKey: true }), 'k', false)).toBe(true);
    expect(isModShortcut(key('k', { metaKey: true }), 'k', false)).toBe(false);
  });

  it('ignores other keys and extra modifiers', () => {
    expect(isModShortcut(key('j', { ctrlKey: true }), 'k', false)).toBe(false);
    expect(isModShortcut(key('k', { ctrlKey: true, shiftKey: true }), 'k', false)).toBe(false);
  });
});

describe('keyLabels', () => {
  it('names the keys as printed on the keyboard', () => {
    expect(keyLabels(true)).toEqual({ mod: '⌘', enter: '↩ Return' });
    expect(keyLabels(false)).toEqual({ mod: 'Ctrl', enter: 'Enter' });
  });
});
