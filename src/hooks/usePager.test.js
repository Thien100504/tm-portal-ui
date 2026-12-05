import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useClientPage } from './usePager';

const rows = (n) => Array.from({ length: n }, (_, i) => i);

describe('useClientPage', () => {
  it('slices the current page and goes to the last page with rows', () => {
    const { result, rerender } = renderHook(({ items }) => useClientPage(items, 'k', 10), {
      initialProps: { items: rows(25) },
    });
    expect(result.current.pageItems).toEqual(rows(10));
    act(() => result.current.pagination.onPageChange(2));
    expect(result.current.pageItems).toEqual([20, 21, 22, 23, 24]);
    // the last page emptied (e.g. its rows were archived)
    rerender({ items: rows(20) });
    expect(result.current.pagination.page).toBe(1);
    expect(result.current.pageItems).toEqual(rows(20).slice(10));
  });

  it('goes back to the first page on a new search', () => {
    const { result, rerender } = renderHook(({ key }) => useClientPage(rows(30), key, 10), {
      initialProps: { key: 'a' },
    });
    act(() => result.current.pagination.onPageChange(2));
    rerender({ key: 'b' });
    expect(result.current.pagination.page).toBe(0);
  });
});
