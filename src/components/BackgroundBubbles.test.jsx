import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const theme = { bgEffect: 'bubbles', motion: true, motionLevel: 70 };
vi.mock('@/contexts/useTheme', () => ({ useTheme: () => theme }));

import BackgroundBubbles from './BackgroundBubbles';

describe('BackgroundBubbles', () => {
  let raf;
  beforeEach(() => {
    Object.assign(theme, { bgEffect: 'bubbles', motion: true });
    window.matchMedia = vi.fn().mockReturnValue({ matches: false });
    raf = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(1);
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it('draws the bubbles under the page, never in the way of a click', () => {
    render(<BackgroundBubbles />);
    const layer = screen.getByTestId('background-bubbles');
    expect(layer.getAttribute('aria-hidden')).toBe('true');
    expect(layer.className).toContain('pointer-events-none');
    expect(layer.children.length).toBeGreaterThan(0);
    expect(layer.children[0].style.transform).toContain('translate3d');
    expect(layer.children[0].firstChild.className).toBe('oil-drop');
    expect(raf).toHaveBeenCalled();
  });

  it('nothing when another background effect is chosen', () => {
    theme.bgEffect = 'glow';
    render(<BackgroundBubbles />);
    expect(screen.queryByTestId('background-bubbles')).toBeNull();
    expect(raf).not.toHaveBeenCalled();
  });

  it('still, with no animation, when Motion is off', () => {
    theme.motion = false;
    render(<BackgroundBubbles />);
    expect(screen.getByTestId('background-bubbles').children.length).toBeGreaterThan(0);
    expect(raf).not.toHaveBeenCalled();
  });

  it('still when the system asks for reduced motion', () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: true });
    render(<BackgroundBubbles />);
    expect(raf).not.toHaveBeenCalled();
  });

  it('stops animating when it goes away', () => {
    const { unmount } = render(<BackgroundBubbles />);
    unmount();
    expect(window.cancelAnimationFrame).toHaveBeenCalled();
  });
});
