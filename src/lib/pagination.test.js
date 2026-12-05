import { describe, expect, it } from 'vitest';
import { pageWindow } from './pagination';

describe('pageWindow', () => {
  it('shows every page when there are few', () => {
    expect(pageWindow(0, 3)).toEqual([0, 1, 2]);
  });
  it('keeps the first, last and neighbours, with gaps', () => {
    expect(pageWindow(5, 10)).toEqual([0, null, 4, 5, 6, null, 9]);
    expect(pageWindow(0, 10)).toEqual([0, 1, null, 9]);
    expect(pageWindow(9, 10)).toEqual([0, null, 8, 9]);
  });
});
