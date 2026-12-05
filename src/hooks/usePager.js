import { useState } from 'react';

/**
 * Page state for a list fetched a page at a time (see components/ui/Pagination).
 * Goes back to the first page whenever `resetKey` changes (a new search or
 * filter), so the list never shows an empty page past its end.
 */
export function usePager(resetKey, initialSize = 20) {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSizeState] = useState(initialSize);
  const [lastKey, setLastKey] = useState(resetKey);
  if (lastKey !== resetKey) {
    // adjusting state while rendering: no extra render with the old page
    setLastKey(resetKey);
    setPage(0);
  }
  const setPageSize = (size) => {
    setPageSizeState(size);
    setPage(0);
  };
  return { page, setPage, pageSize, setPageSize, offset: page * pageSize };
}

/**
 * A list that is already loaded in full, shown a page at a time.
 * Returns the rows of the current page and the props for <Pagination>.
 * If the list shrinks (e.g. the last row of the last page was archived),
 * the last page that still has rows is shown instead of an empty one.
 */
export function useClientPage(items, resetKey, initialSize = 20) {
  const pager = usePager(resetKey, initialSize);
  const lastPage = Math.max(0, Math.ceil(items.length / pager.pageSize) - 1);
  const page = Math.min(pager.page, lastPage);
  return {
    pageItems: items.slice(page * pager.pageSize, (page + 1) * pager.pageSize),
    pagination: {
      page,
      pageSize: pager.pageSize,
      total: items.length,
      onPageChange: pager.setPage,
      onPageSizeChange: pager.setPageSize,
    },
  };
}
