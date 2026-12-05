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
