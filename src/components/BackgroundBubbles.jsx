import { useEffect, useRef, useState } from 'react';

import { useTheme } from '@/contexts/useTheme';
import { baseSpeed, createBubbles, pushBubbles, stepBubbles } from '@/lib/bubbles';

// soft fill per tone: the theme's primary, AI and accent colours
const TONES = ['var(--color-primary)', 'var(--color-ai)', 'var(--color-ai-soft)'];

const fill = (tone) =>
  [
    // a faint highlight up and to the left, so it reads as a bubble, not a blob
    'radial-gradient(circle at 32% 28%, color-mix(in oklab, white 35%, transparent), transparent 32%)',
    `radial-gradient(circle, color-mix(in oklab, ${TONES[tone]} 30%, transparent) 0%, color-mix(in oklab, ${TONES[tone]} 12%, transparent) 45%, transparent 70%)`,
  ].join(', ');

const place = (el, b) => {
  const scale = 1 + 0.22 * b.pulse;
  el.style.transform = `translate3d(${b.x - b.r}px, ${b.y - b.r}px, 0) scale(${scale})`;
};

const osReducedMotion = () =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Soft bubbles drifting under the page. A click anywhere pushes the nearby ones
 * away and makes them swell; they lean away from the cursor too. They never
 * take a click themselves (pointer-events: none). With Motion off, or reduced
 * motion asked by the system, they stay still; the Bounce setting sets their
 * speed.
 */
export default function BackgroundBubbles() {
  const { bubbles: enabled = true, motion = true, motionLevel = 70 } = useTheme();
  const nodes = useRef([]);
  const [items] = useState(() =>
    createBubbles(
      typeof window === 'undefined' ? 1280 : window.innerWidth,
      typeof window === 'undefined' ? 800 : window.innerHeight
    )
  );
  const still = !motion || osReducedMotion();

  useEffect(() => {
    if (!enabled) return undefined;
    items.forEach((b, i) => nodes.current[i] && place(nodes.current[i], b));
    if (still) return undefined;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let pointer = null;
    let last = performance.now();
    let frame = 0;
    const speed = baseSpeed(motionLevel);

    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); // a hidden tab must not jump
      last = now;
      stepBubbles(items, dt, width, height, { speed, pointer, time: now / 1000 });
      items.forEach((b, i) => nodes.current[i] && place(nodes.current[i], b));
      frame = requestAnimationFrame(tick);
    };
    const onDown = (e) => pushBubbles(items, e.clientX, e.clientY);
    const onMove = (e) => {
      pointer = { x: e.clientX, y: e.clientY };
    };
    const onLeave = () => {
      pointer = null;
    };
    const onResize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
    };

    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    window.addEventListener('resize', onResize);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('resize', onResize);
    };
  }, [enabled, still, motionLevel, items]);

  if (!enabled) return null;
  return (
    <div
      aria-hidden="true"
      data-testid="background-bubbles"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden opacity-80 dark:opacity-60 print:hidden"
    >
      {items.map((b, i) => (
        <div
          key={b.id}
          ref={(el) => {
            nodes.current[i] = el;
          }}
          className="absolute left-0 top-0 rounded-full will-change-transform"
          style={{ width: b.r * 2, height: b.r * 2, background: fill(b.tone) }}
        />
      ))}
    </div>
  );
}
