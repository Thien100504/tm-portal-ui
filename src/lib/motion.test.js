import { describe, expect, it } from 'vitest';
import { springAt } from './motion';

describe('springAt', () => {
  it('bounces more and lasts longer as the setting goes up', () => {
    const low = springAt(0);
    const high = springAt(100);
    expect(low.bounce).toBe(0);
    expect(high.bounce).toBeGreaterThan(0.5);
    expect(high.duration).toBeGreaterThan(low.duration);
    expect(springAt(50).bounce).toBeGreaterThan(low.bounce);
  });

  it('keeps out-of-range values in range', () => {
    expect(springAt(-20)).toEqual(springAt(0));
    expect(springAt(500)).toEqual(springAt(100));
    expect(springAt('x')).toEqual(springAt(0));
  });
});
