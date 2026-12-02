import { describe, expect, it } from 'vitest';
import { place } from './Tooltip';

// a 40x20 trigger at (100, 200)
const rect = { left: 100, top: 200, right: 140, bottom: 220, width: 40, height: 20 };

describe('Tooltip place', () => {
  it('puts the bubble 8px off the side asked for, centred on the trigger', () => {
    expect(place(rect, 'top')).toEqual({ left: 120, top: 192, x: '-50%', y: '-100%' });
    expect(place(rect, 'bottom')).toEqual({ left: 120, top: 228, x: '-50%', y: 0 });
    expect(place(rect, 'left')).toEqual({ left: 92, top: 210, x: '-100%', y: '-50%' });
    expect(place(rect, 'right')).toEqual({ left: 148, top: 210, x: 0, y: '-50%' });
  });

  it('defaults to above', () => {
    expect(place(rect, undefined)).toEqual(place(rect, 'top'));
  });
});
