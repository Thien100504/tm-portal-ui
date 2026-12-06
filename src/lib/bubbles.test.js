import { describe, expect, it } from 'vitest';
import {
  PUSH_RADIUS,
  baseSpeed,
  bubbleCount,
  createBubbles,
  pushBubbles,
  stepBubbles,
} from './bubbles';

// the same "random" numbers every run
const seeded = () => {
  let s = 7;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
};
const one = (over) => ({
  id: 0,
  x: 500,
  y: 400,
  r: 100,
  dx: 1,
  dy: 0,
  kx: 0,
  ky: 0,
  pulse: 0,
  phase: 0,
  tone: 0,
  ...over,
});

describe('bubbles', () => {
  it('fewer bubbles on small screens', () => {
    expect(bubbleCount(390)).toBeLessThan(bubbleCount(1440));
    expect(createBubbles(1440, 900, undefined, seeded())).toHaveLength(bubbleCount(1440));
  });

  it('start on the screen, with a size and a drift', () => {
    for (const b of createBubbles(1200, 800, 7, seeded())) {
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x).toBeLessThanOrEqual(1200);
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.y).toBeLessThanOrEqual(800);
      expect(b.r).toBeGreaterThan(0);
      expect(Math.hypot(b.dx, b.dy)).toBeGreaterThan(0);
    }
  });

  it('drift with time, faster with more Bounce', () => {
    const slow = [one()];
    const fast = [one()];
    stepBubbles(slow, 1, 2000, 2000, { speed: baseSpeed(0) });
    stepBubbles(fast, 1, 2000, 2000, { speed: baseSpeed(100) });
    expect(slow[0].x).toBeGreaterThan(500);
    expect(fast[0].x - 500).toBeGreaterThan(slow[0].x - 500);
  });

  it('a bubble leaving one side comes back on the other, out of sight', () => {
    const [b] = stepBubbles([one({ x: 1300, r: 100, kx: 200 })], 0.1, 1200, 800);
    expect(b.x).toBe(-100);
  });

  it('a click pushes nearby bubbles away and makes them swell, far ones stay', () => {
    const near = one({ x: 600, y: 400 });
    const far = one({ x: 600 + PUSH_RADIUS * 3, y: 400 });
    expect(pushBubbles([near, far], 500, 400)).toBe(1);
    expect(near.kx).toBeGreaterThan(0); // away from the click, which was on its left
    expect(near.pulse).toBeGreaterThan(0);
    expect(far.kx).toBe(0);
  });

  it('a click right on a bubble still sends it somewhere', () => {
    const b = one({ x: 500, y: 400, phase: Math.PI / 2 });
    pushBubbles([b], 500, 400);
    expect(Math.hypot(b.kx, b.ky)).toBeGreaterThan(0);
  });

  it('the push fades back to the plain drift', () => {
    const b = one({ dx: 0, dy: 0 });
    pushBubbles([b], 400, 400);
    const kick = b.kx;
    for (let i = 0; i < 60; i += 1) stepBubbles([b], 0.05, 4000, 4000, { speed: 0 });
    expect(Math.abs(b.kx)).toBeLessThan(kick * 0.1);
    expect(b.pulse).toBeLessThan(0.1);
  });

  it('lean away from the cursor when it comes close', () => {
    const b = one({ dx: 0, dy: 0, x: 550, y: 400 });
    stepBubbles([b], 0.1, 2000, 2000, { speed: 20, pointer: { x: 500, y: 400 } });
    expect(b.x).toBeGreaterThan(550);
  });
});
