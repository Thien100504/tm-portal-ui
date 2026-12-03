import { describe, expect, it } from 'vitest';
import { commonPrefix, revealStep, safeCut } from './smoothText';

describe('revealStep', () => {
  it('reveals a short reply at a steady pace', () => {
    // 90 characters per second: about 1.5 per 16 ms frame
    expect(revealStep(0, 20, 16, true)).toBeCloseTo(1.44, 2);
  });

  it('speeds up when a burst puts it far behind', () => {
    // 400 characters behind: caught up within ~0.4 s, not 4 s
    const step = revealStep(0, 400, 16, true);
    expect(step).toBeGreaterThan(15);
    let pos = 0;
    let frames = 0;
    while (pos < 400 && frames < 1000) {
      pos = revealStep(pos, 400, 16, true);
      frames += 1;
    }
    expect(frames * 16).toBeLessThan(2000);
  });

  it('finishes faster once the whole reply has arrived', () => {
    expect(revealStep(0, 40, 16, false)).toBeGreaterThan(revealStep(0, 40, 16, true));
  });

  it('never goes past the end, even after a long pause', () => {
    expect(revealStep(10, 12, 5000, true)).toBe(12);
    expect(revealStep(30, 20, 16, true)).toBe(20);
    // a background tab: one frame of at most 100 ms
    expect(revealStep(0, 1000, 5000, true)).toBeLessThanOrEqual(250);
  });
});

describe('safeCut', () => {
  it('keeps an emoji whole', () => {
    const text = 'Xong 🎉!';
    expect(safeCut(text, 6)).toBe('Xong 🎉');
    expect(safeCut(text, 5)).toBe('Xong ');
    expect(safeCut(text, 99)).toBe(text);
    expect(safeCut(text, -1)).toBe('');
  });
});

describe('commonPrefix', () => {
  it('measures the unchanged start', () => {
    expect(commonPrefix('Đã tạo [toast', 'Đã tạo task')).toBe(7);
    expect(commonPrefix('', 'abc')).toBe(0);
    expect(commonPrefix('abc', 'abc')).toBe(3);
  });
});
