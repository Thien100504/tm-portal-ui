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
