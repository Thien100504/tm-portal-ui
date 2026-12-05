/**
 * The pages to show: the first, the last, and the ones around the current
 * page, with null where pages are skipped. 0-based.
 * e.g. pageWindow(5, 10) -> [0, null, 4, 5, 6, null, 9]
 */
export function pageWindow(page, pageCount, around = 1) {
  const pages = [];
  for (let i = 0; i < pageCount; i++) {
    if (i === 0 || i === pageCount - 1 || Math.abs(i - page) <= around) {
      pages.push(i);
    } else if (pages[pages.length - 1] !== null) {
      pages.push(null);
    }
  }
  return pages;
}

/** Largest page the API serves (limit is 1-100). */
export const MAX_PAGE_SIZE = 100;

/**
 * Every row of a paged list, for the few places that need all of them (a
 * picker, the sidebar): pages of MAX_PAGE_SIZE are fetched one after another
 * until `total` is reached. Each request stays bounded on the server.
 *
 * @param {(page: {limit: number, offset: number}) => Promise<{items: any[], total: number}>} fetchPage
 */
export async function fetchAll(fetchPage) {
  const all = [];
  for (;;) {
    const { items, total } = await fetchPage({ limit: MAX_PAGE_SIZE, offset: all.length });
    all.push(...items);
    if (!items.length || all.length >= total) return all;
  }
}
