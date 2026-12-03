import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from './ThemeProvider';
import { useTheme } from './useTheme';

const SHARED = 'vitepress-theme-appearance';

function mockDevice(dark) {
  window.matchMedia = vi.fn().mockReturnValue({
    matches: dark,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
}

function Probe() {
  const { theme, resolvedTheme, toggleTheme } = useTheme();
  return (
    <button onClick={toggleTheme}>
      {theme}/{resolvedTheme}
    </button>
  );
}

const show = () =>
  render(
    <ThemeProvider>
      <Probe />
    </ThemeProvider>
  );

describe('ThemeProvider', () => {
  beforeEach(() => mockDevice(true));
  afterEach(() => {
    delete window.matchMedia;
    document.documentElement.className = '';
  });

  it('follows the device until the user picks', () => {
    show();
    expect(screen.getByRole('button').textContent).toBe('system/dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem(SHARED)).toBe('auto');
  });

  it('a click switches away from what is shown, even from system', () => {
    show();
    // the device is dark: the first click must give light, not "dark" again
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('button').textContent).toBe('light/light');
    expect(localStorage.getItem(SHARED)).toBe('light');
  });

  it('takes the choice made in the user guide', () => {
    localStorage.setItem('tm-theme-v1', JSON.stringify({ mode: 'dark' }));
    localStorage.setItem(SHARED, 'light');
    show();
    expect(screen.getByRole('button').textContent).toBe('light/light');
  });

  it('follows the guide changed in another tab', () => {
    show();
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: SHARED, newValue: 'light' }));
    });
    expect(screen.getByRole('button').textContent).toBe('light/light');
  });
});
